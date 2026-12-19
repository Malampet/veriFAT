"""Agregasi akun unit pada tanggal tutup buku dan rekonsiliasi eliminasi per bulan."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

VERIFAT_ROOT = Path(__file__).resolve().parent.parent
if str(VERIFAT_ROOT) not in sys.path:
    sys.path.insert(0, str(VERIFAT_ROOT))

from auditor.analytics_auditor import validate_curated_findings
from engine import (
    FAT_REPORT_SCOPE,
    ZERO_DECIMAL,
    canonical_sha256,
    format_money,
    resolve_entity_dir,
    resolve_group_dir,
    to_decimal,
)
from engine.duckdb_loader import duckdb
from engine.fat_statements import (
    _derive_12m_series,
    compute_5_fat_unit_statements,
    load_entity_catalog,
)
from engine.group_consolidation_engine import run_group_consolidation
from engine.period_comparison import _fmt_ym, _shift_ym
from engine.unit_financial_sources import (
    BS_KEYS,
    CF_KEYS,
    PL_KEYS,
    PROJECTION,
    TAX_KEYS,
)


def _cycle_group_checks(period_id, is_annual, consolidate):
    year, month = map(int, period_id.split("-"))
    if month not in ((12,) if is_annual else (3, 6, 9, 12)):
        raise ValueError("Periode harus berada pada akhir siklus laporan.")
    start = 1 if is_annual else month - 2
    checks = {pid: consolidate(pid) for pid in
              (f"{year:04d}-{n:02d}" for n in range(start, month + 1))}
    cutoff = dict(checks[period_id])
    issues = [
        {**issue, "reason": f"{pid}: {issue['reason']}"[:240]}
        for pid, bundle in checks.items() for issue in bundle["intercompany_mismatches"]
    ]
    pending = sorted({e for b in checks.values() for e in b["provisional_entities"]})
    if any(b["consolidation_status"] != "final" for b in checks.values()):
        cutoff.update(consolidation_status="blocked_mismatch", intercompany_mismatches=issues,
                      provisional_entities=pending, tie_out_check={**cutoff["tie_out_check"], "passed": False})
        cutoff["bundle_sha256"] = canonical_sha256(cutoff, exclude_key="bundle_sha256")
    return cutoff, checks


def _capex_evidence(st, company_id, eid, period_id):
    bundle = st.get("analytics_bundle", {})
    if (bundle.get("company_id"), bundle.get("entity_id"), bundle.get("period_range", {}).get("end_period_id")) != (company_id, eid, period_id):
        return {}
    return bundle.get("target_criteria_evaluation", {})


NA = "n.a."
RATIOS = {"GRP-GM": ("GRP-GP", "GRP-4100"), "GRP-NM": ("GRP-NI", "GRP-4100"),
          "GRP-EBITDAM": ("GRP-EBITDA", "GRP-4100"), "TX-ETR": ("TX-PPH", "TX-EBT"),
          "CF-CONV": ("CF-CFO", "GRP-NI"), "CF-RUN": ("CF-END", "CF-BURN")}
SERIES = {"rev":"GRP-4100", "cogs_ext":"GRP-5100", "cogs_ic":"GRP-5900", "cogs_tot":"GRP-5000",
          "gp":"GRP-GP", "opex":"GRP-6100", "ebitda":"GRP-EBITDA", "ebit":"GRP-EBIT", "ni":"GRP-NI",
          "tax":"GRP-7100", "gm":"GRP-GM", "nm":"GRP-NM", "ebitdam":"GRP-EBITDAM", "conv":"CF-CONV",
          "cfo":"CF-CFO", "cfi":"CF-CFI", "cff":"CF-CFF", "fcf":"CF-FCF", "net_cf":"CF-NET",
          "cash_beg":"CF-BEGIN", "cash_end":"CF-END", "tax_wc":"CF-TAXWC",
          "bs_cash":"BS-CASH", "bs_ar":"BS-AR", "bs_inv":"BS-INV", "bs_ca":"BS-CA",
          "bs_fa":"BS-FA", "bs_ta":"BS-TA", "bs_ap":"BS-AP", "bs_tax":"BS-TAX", "bs_cl":"BS-CL",
          "bs_ltd":"BS-LTD", "bs_tl":"BS-TL", "bs_eq":"BS-EQ", "bs_tle":"BS-TLE",
          "etr":"TX-ETR", "tax_out":"TX-PPN-OUT", "tax_in":"TX-PPN-IN", "tax_net":"TX-PPN-NET", "ttc":"TX-TTC"}


def _money(value):
    return NA if value is None or value == NA else format_money(value)


def _sum(values):
    vals = list(values)
    if not vals or any(v is None or v == NA for v in vals):
        return None
    return sum((to_decimal(v) for v in vals), ZERO_DECIMAL)


def _pct(num, den):
    return round(float(num / den) * 100, 2) if num is not None and den else NA


def _group_accounts(accounts, eliminations):
    """Jumlahkan pos yang tersedia di semua unit, lalu hapus pasangan antarunit."""
    common = set.intersection(*(set(account) for account in accounts))
    result = {key: _sum(account[key] for account in accounts) for key in common - RATIOS.keys()}
    for e in eliminations:
        value = to_decimal(e["eliminated_amount"])
        if e["elim_type"] == "ar_ap":
            affected = ("GRP-1290", "BS-AR", "BS-CA", "BS-TA", "GRP-2190", "BS-AP", "BS-CL", "BS-TL", "BS-TLE")
        else:
            seller, buyer = e["seller_group_account"], e["buyer_group_account"]
            affected = {seller, buyer}
            if seller.startswith("GRP-4"):
                affected.add("GRP-4100")
                affected.add("GRP-4900" if seller == "GRP-4900" else "REV-EXT")
                if result.get("CF-IN") is not None:
                    result["CF-IN"] -= value
            if buyer.startswith("GRP-5"):
                affected.add("GRP-5000")
                if result.get("CF-HPP") is not None:
                    result["CF-HPP"] += value
            elif buyer.startswith("GRP-6"):
                affected.add("GRP-6100")
                if seller.startswith("GRP-4"):
                    affected.add("GRP-GP")
                if result.get("CF-OPEX") is not None:
                    result["CF-OPEX"] += value
        for key in affected:
            if result.get(key) is not None:
                result[key] -= value
    for key, (num, den) in RATIOS.items():
        if result.get(num) is not None and result.get(den):
            result[key] = result[num] / result[den]
    return {key: value for key, value in result.items() if value is not None}


def _plan_legs(db_path, entity_ids, cutoff, *, conn: Any = None):
    owns_conn = conn is None
    con = duckdb.connect(str(db_path), read_only=True) if owns_conn else conn
    try:
        rows = con.execute("""
            WITH plans AS (
              SELECT * FROM fact_ledger_plan_versions
              WHERE entity_id=ANY(?) AND currency_code='IDR' AND effective_from<=last_day(CAST(? || '-01' AS DATE))
              QUALIFY row_number() OVER (PARTITION BY entity_id,period_id,local_account_code,basis_type,counterparty_entity_id
                                         ORDER BY effective_from DESC)=1
            )
            SELECT basis_type,period_id,entity_id,group_account_code,counterparty_entity_id,
                   SUM(amount_decimal),bool_and(comparator_status='present')
            FROM plans GROUP BY 1,2,3,4,5""", [entity_ids, cutoff]).fetchall()
    finally:
        if owns_conn:
            con.close()
    return {(basis, pid, unit, account, party): amount if present else None
            for basis, pid, unit, account, party, amount, present in rows}


def aggregate_group_5_fat_consolidation(*, db_path: Path, period_id: str = "2026-09",
                                        verifat_root: Path = VERIFAT_ROOT, pdf_export_requested: bool = False,
                                        cycle_mode: str = "quarterly") -> dict[str, Any]:
    if not isinstance(pdf_export_requested, bool):
        raise TypeError("pdf_export_requested harus boolean.")
    if cycle_mode.lower() not in {"quarterly", "triwulanan", "annual", "tahunan", "yearly", "fy"}:
        raise ValueError("Siklus grup harus triwulanan atau tahunan.")
    annual = cycle_mode.lower() in {"annual", "tahunan", "yearly", "fy"}
    year, month = map(int, period_id.split("-"))
    label = f"FY/{str(year)[2:]}" if annual else f"Q{month // 3}/{str(year)[2:]}"
    def read(path):
        return json.loads(path.read_text(encoding="utf-8-sig"))
    rules = read(resolve_group_dir(verifat_root) / "intercompany_rules.json")
    company = rules["company_id"]
    ids = rules["group_scope_entity_ids"]
    profiles = {e: read(resolve_entity_dir(verifat_root, e) / "unit_driver_profile.json") for e in ids}
    coa = {e: read(resolve_entity_dir(verifat_root, e) / "group_coa_map.json") for e in ids}
    active = [r for r in rules["rules"] if r.get("is_active", True)]
    cache = {}
    def consolidate(pid):
        if pid not in cache:
            cache[pid] = run_group_consolidation(pid, rules, profiles, coa_maps=coa, db_path=db_path,
                                                 pdf_export_requested=pdf_export_requested)
        return cache[pid]
    bundle, cycle = _cycle_group_checks(period_id, annual, consolidate)
    checks = {pid: {"status": b["consolidation_status"], **b["tie_out_check"],
                    "provisional_entities": b["provisional_entities"], "issues": b["intercompany_mismatches"]}
              for pid,b in cycle.items()}
    result = {"schema_version": "verifat-group-5-fat-agg/1", "company_id": company, "period_id": period_id,
              "quarter_label": label, "cycle_mode": "annual" if annual else "quarterly", "cycle_checks": checks,
              "group_bundle": bundle, "unit_rows_10": bundle["entity_summaries"], "tie_outs": []}
    if bundle["consolidation_status"] != "final":
        return result
    failures, statements, prior_cash = {}, {}, {}
    tax_records = []
    for pid in cycle:
        for eid in ids:
            st = compute_5_fat_unit_statements(db_path=db_path, entity_id=eid, period_id=pid,
                                               verifat_root=verifat_root, pdf_export_requested=pdf_export_requested)
            tax_records.append(st["pajak"].get("payment_evidence", {}))
            failed = [c["code"] for c in st["tie_outs"] if c["passed"] is not True]
            cash = st["arus_kas"]
            if eid in prior_cash and cash["cash_begin"] != prior_cash[eid]:
                failed.append("Kas awal berbeda dari kas akhir bulan sebelumnya")
            prior_cash[eid] = cash["cash_end"]
            if failed or st["is_provisional"] or not st["tie_outs"]:
                failures.setdefault(pid, {})[eid] = failed or ["Buku belum final"]
            if pid == period_id:
                statements[eid] = st
    if failures:
        result["unit_checks_failed"] = failures
        bundle["consolidation_status"] = "blocked_mismatch"
        bundle["tie_out_check"] = {**bundle["tie_out_check"], "passed": False}
        bundle["bundle_sha256"] = canonical_sha256(bundle, exclude_key="bundle_sha256")
        return result

    histories = [statements[e]["source_periods"] for e in ids]
    plan_legs = _plan_legs(db_path, ids, period_id)
    sources = {}
    for basis in ("actual", "budget", "forecast"):
        source = {}
        periods = set.intersection(*(set(h.get(basis, {})) for h in histories))
        for pid in sorted(periods):
            if basis == "actual":
                month_bundle = consolidate(pid)
                if month_bundle["consolidation_status"] != "final":
                    continue
                elims = month_bundle["intercompany_eliminations"]
            else:
                elims = []
                for rule in active:
                    seller, buyer = rule["seller_entity_id"], rule["buyer_entity_id"]
                    amount = plan_legs.get((basis, pid, seller, rule["seller_group_account"], buyer), 0)
                    other = plan_legs.get((basis, pid, buyer, rule["buyer_group_account"], seller), 0)
                    if amount is None or amount != other:
                        break
                    elims.append({**rule, "eliminated_amount": amount})
                else:
                    source[pid] = _group_accounts([h[basis][pid] for h in histories], elims)
                continue
            source[pid] = _group_accounts([h[basis][pid] for h in histories], elims)
        sources[basis] = source
    history = sources["actual"]
    cur = history[period_id]
    prev_pid = _fmt_ym(*_shift_ym(year,month,-1))
    prev = history.get(prev_pid,{})
    cutoff = cycle[period_id]
    def section(keys):
        return {field:_money(cur.get(account)) for field,account in keys.items()}
    lr, cf, nr, tax = section(PL_KEYS), section(CF_KEYS), section(BS_KEYS), section(TAX_KEYS)
    raw = [st["source_periods"]["actual"][period_id] for st in statements.values()]
    for name, key in (("rev","GRP-4100"),("cogs","GRP-5000"),("opex","GRP-6100")):
        gross = _sum(r.get(key) for r in raw)
        lr[f"sum_10_{name}"] = _money(gross)
        lr[f"elim_{name}"] = _money(gross - cur[key] if gross is not None and key in cur else None)
    lr.update(prev_rev=_money(prev.get("GRP-4100")), prev_net_income=_money(prev.get("GRP-NI")),
              gross_margin_pct=_pct(cur.get("GRP-GP"),cur.get("GRP-4100")), net_margin_pct=_pct(cur.get("GRP-NI"),cur.get("GRP-4100")))
    nr["elim_ar_ap"] = _money(sum((to_decimal(e["eliminated_amount"]) for e in cutoff["intercompany_eliminations"] if e["elim_type"]=="ar_ap"),ZERO_DECIMAL))
    runway = cur.get("CF-RUN")
    cf.update(fcf=_money(cur.get("CF-FCF")), runway_days=float(runway) if runway is not None else NA,
              cash_band=NA if runway is None else "red" if runway < 14 else "amber" if runway < 28 else "green")
    tax["payment_evidence"] = {}
    for tax_key in ("pph_badan", "pph_25", "ppn_keluaran", "ppn_masukan", "pph_potong"):
        proofs = [record.get(tax_key, {}) for record in tax_records]
        evidence = {}
        if all(str(p.get("payment_reference") or "").strip() for p in proofs):
            paid = _sum(p.get("paid_idr") for p in proofs)
            if paid is not None:
                evidence.update(paid_idr=format_money(paid), payment_reference=[p["payment_reference"] for p in proofs])
        if all(str(p.get("filing_reference") or "").strip() and p.get("filing_status") for p in proofs):
            statuses = {str(p["filing_status"]) for p in proofs}
            evidence.update(filing_status=next(iter(statuses)) if len(statuses) == 1 else "Status berbeda antarunit",
                            filing_reference=[p["filing_reference"] for p in proofs])
        tax["payment_evidence"][tax_key] = evidence
    tax["effective_tax_rate_pct"] = _pct(cur.get("TX-PPH"),cur.get("TX-EBT"))
    months = []
    for step in range(1,7):
        pid = _fmt_ym(*_shift_ym(year,month,step))
        fc = sources["forecast"].get(pid,{})
        months.append({"period_id":pid, **{k:_money(fc.get(v)) for k,v in PROJECTION.items()}})
    monthly_ids = [f"{year}-{m:02d}" for m in range(1,13)]
    s12 = {k:[float(history[p][v]) if p in history and v in history[p] else NA for p in monthly_ids] for k,v in SERIES.items()}
    s12["ebitda_m"] = list(s12["ebitdam"])
    for series, key in (("pk_base","ending_cash_idr"), ("pk_inflow","inflow_idr"), ("pk_outflow","outflow_idr"),
                        ("pk_net","net_flow_idr"), ("pk_floor","floor_14d_idr")):
        s12[series] = [float(m[key]) if m[key] != NA else NA for m in months]
    gs = {"schema_version":"verifat-5-fat-statements/1", "company_id":company, "entity_id":company,
          "entity_name":f"Konsolidasi Grup ({len(ids)} Unit Bisnis)", "member_count":len(ids), "sector":"multi_sector_group",
          "sector_label":"Konsolidasi Grup", "period_id":period_id, "prev_period_id":prev_pid,
          "is_provisional":False, "pdf_export_requested":pdf_export_requested,"fat_report_scope":list(FAT_REPORT_SCOPE),
          "laba_rugi":lr,"arus_kas":cf,"neraca":nr,"pajak":tax, "source_periods":{
              b:{p:{k:float(v) for k,v in a.items()} for p,a in periods.items()} for b,periods in sources.items()},
          "proyeksi_kas":{"cash_floor_14d":_money(_sum(st["proyeksi_kas"]["cash_floor_14d"] for st in statements.values())),
                         "model_used":"forecast_ledger", "fallback_applied":False,"months":months}}
    q_months = monthly_ids[month-3:month]
    y_months = monthly_ids[:month]
    def total(pids, key, history_map=history):
        return _sum(history_map.get(p,{}).get(key) for p in pids)
    catalog = {e["entity_id"]:e for e in load_entity_catalog(verifat_root)}
    units, capex_values = [], []
    bands = {"red":0, "amber":0, "green":0, NA:0}
    for eid,st in statements.items():
        unit_hist = st["source_periods"]["actual"]
        unit_cur = unit_hist[period_id]
        cap = _capex_evidence(st,company,eid,period_id)
        capex = cap.get("expansion_capacity",{}).get("max_safe_capex")
        capex_values.append(capex)
        bm = profiles[eid]["healthy_margin_benchmarks"]
        band = st["arus_kas"]["cash_band"]
        bands[band] = bands.get(band,0)+1
        u = {"entity_id":eid,"entity_name":profiles[eid]["entity_name"],"sector":profiles[eid]["sector"],
             "sector_label":catalog[eid]["sector_label"], "is_provisional":False,"rev_sep":st["laba_rugi"]["total_rev"],
             "ni_sep":st["laba_rugi"]["net_income"],"nm_sep_pct":st["laba_rugi"]["net_margin_pct"],
             "sector_net_margin_min_pct":bm["net_margin_min_pct"],"sector_net_margin_target_pct":bm["net_margin_target_pct"],
             "cash_end":st["arus_kas"]["cash_end"], "runway_days":st["arus_kas"]["runway_days"],"cash_health_band":band,
             "cash_floor_passed":cap.get("cash_floor_14d",{}).get("passed"),"max_safe_capex":_money(capex),
             "total_assets":st["neraca"]["total_assets"], "total_equity":st["neraca"]["total_equity"],
             "ttc_sep":st["pajak"]["komitmen_pajak_t1"],"pph_sep":st["pajak"]["pph_badan_est"],"ppn_net_sep":st["pajak"]["ppn_neto"]}
        for scope,pids in (("q3",q_months), ("fy",y_months)):
            rev, ni = total(pids,"GRP-4100",unit_hist),total(pids,"GRP-NI",unit_hist)
            u.update({f"{scope}_rev":_money(rev),f"{scope}_ni":_money(ni),f"{scope}_nm_pct":_pct(ni,rev)})
        for key, code in (("rev","GRP-4100"),("ni","GRP-NI"),("cash","CF-END")):
            u[f"{key}_share_pct"] = _pct(to_decimal(unit_cur[code]) if code in unit_cur else None,cur.get(code))
        u["margin_vs_sector_benchmark_pp"] = round(u["nm_sep_pct"]-bm["net_margin_min_pct"],2) if u["nm_sep_pct"]!=NA else NA
        units.append(u)
    units.sort(key=lambda r: (r["margin_vs_sector_benchmark_pp"]==NA,
                             -r["margin_vs_sector_benchmark_pp"] if r["margin_vs_sector_benchmark_pp"]!=NA else 0,r["entity_id"]))
    for rank,unit in enumerate(units,1):
        unit["rank"] = rank
    money_fields = ("seller_amount","buyer_amount","eliminated_amount","mismatch_amount")
    def matrix(pids):
        rows = []
        for rule in active:
            ps = [pids[-1]] if rule["elim_type"]=="ar_ap" else pids
            entries = [e for pid in ps for e in consolidate(pid)["intercompany_eliminations"] if e["rule_id"]==rule["rule_id"]]
            rows.append({**rule, "seller_name":catalog[rule["seller_entity_id"]]["entity_name"],
                         "buyer_name":catalog[rule["buyer_entity_id"]]["entity_name"],"elim_status":"MATCHED",
                         **{key:format_money(sum((to_decimal(e[key]) for e in entries), ZERO_DECIMAL)) for key in money_fields}})
        return rows
    totals = {}
    for scope,pids in (("q3",q_months),("fy",y_months)):
        ni,cfo = total(pids,"GRP-NI"), total(pids,"CF-CFO")
        gross = _sum(u[f"{scope}_rev"] for u in units)
        official = _sum(consolidate(p)["tie_out_check"]["consolidated_revenue"] if p in history else None for p in pids)
        elim = _sum(consolidate(p)["tie_out_check"]["total_eliminated_revenue"] if p in history else None for p in pids)
        totals[scope] = {f"sum_10_{scope}_rev":_money(gross),f"cons_{scope}_rev":_money(official),
                         f"cons_{scope}_ni":_money(ni),f"cons_{scope}_cfo":_money(cfo),f"cons_{scope}_nm_pct":_pct(ni,official),
                         f"cons_{scope}_conv_pct":_pct(cfo,ni), "sum_max_safe_capex":_money(_sum(capex_values)),
                         ("elim_fy_rev" if scope=="fy" else "elim_q_rev"):_money(elim)}
    totals["q3"].update(quarter_label=f"Q{month//3}/{str(year)[2:]}",ytd_cons_rev=totals["fy"]["cons_fy_rev"])
    totals["fy"]["fy_label"]=f"FY/{str(year)[2:]}"
    checks = []
    def check(label,lhs,rhs):
        diff = to_decimal(lhs) - to_decimal(rhs) if lhs not in (NA,None) and rhs not in (NA,None) else None
        code = f"TO-GRP-{len(checks)+1}"
        checks.append({"id":code, "code":code, "name":label,"lhs":_money(lhs) if lhs!=NA else NA,
                       "rhs":_money(rhs) if rhs!=NA else NA,"diff":_money(diff),"diff_idr":_money(diff),"passed":diff==0})
    check("Omzet bulan tutup buku",cur.get("GRP-4100"),cutoff["tie_out_check"]["consolidated_revenue"])
    scope = "fy" if annual else "q3"
    check("Omzet seluruh bulan dalam siklus",total(list(cycle),"GRP-4100"),totals[scope][f"cons_{scope}_rev"])
    check("Laba bersih siklus",total(list(cycle),"GRP-NI"),totals[scope][f"cons_{scope}_ni"])
    check("Keseimbangan neraca",cur.get("BS-TA"),cur.get("BS-TLE"))
    check("Kas akhir treasury dan neraca",cur.get("CF-END"),cur.get("BS-CASH"))
    check("Kontribusi pajak periode",cur.get("TX-TTC"),_sum([cur.get("TX-PPH"),cur.get("TX-PPN-NET")]))
    gs["tie_outs"]=checks
    gs["statements_sha256"]=canonical_sha256(gs)
    multi = gs["source_periods"]["actual"]
    escalations = []
    for u in units:
        if u["cash_health_band"] not in ("amber","red") and (u["margin_vs_sector_benchmark_pp"]==NA or u["margin_vs_sector_benchmark_pp"]>=0):
            continue
        suffix = f"FY{str(year)[2:]}" if annual else f"Q{month//3}"
        path = verifat_root/"reports"/"unit_findings"/f"curated_findings_{u['entity_id']}_{period_id}_{suffix}.json"
        if path.exists():
            doc = read(path)
            eid = u["entity_id"]
            st = statements[eid]
            validate_curated_findings(doc, statements=st, analytics_bundle=st["analytics_bundle"],
                                      unit_driver_profile=profiles[eid], s12=_derive_12m_series(st, None))
            for tab,items in doc.get("reports",{}).items():
                for it in items:
                    if it.get("priority")=="Tinggi":
                        escalations.append({**it,**{k:u[k] for k in ("entity_id","entity_name","runway_days","cash_health_band")},"report_tab":tab})
    result.update(group_statements=gs,group_s12=s12,group_history=[{"period_id": p, **multi[p], **{key: multi[p].get(code, NA) for key, code in SERIES.items()}} for p in monthly_ids if p in multi],
                  group_multi_year_history=multi,ic_matrix_rows=matrix(list(cycle)),cutoff_ic_matrix_rows=matrix([period_id]),
                  fy_ic_matrix_rows=matrix(list(cycle)) if annual else [],unit_rows_10=units,risk_band_counts=bands,
                  escalation_rows=escalations,q3_totals=totals["q3"],fy_totals=totals["fy"],tie_outs=checks,
                  group_bundle_sha256=bundle["bundle_sha256"])
    result["bundle_sha256"] = canonical_sha256({k:v for k,v in result.items() if k not in {"group_bundle","group_bundle_sha256"}})
    return result
