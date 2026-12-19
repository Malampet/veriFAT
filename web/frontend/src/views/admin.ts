import type {
  AdminEntityItem,
  AdminLlmConfigRequest,
  AdminLlmTestRequest,
  AdminSchedulerSettingsRequest,
  AdminScopeGrantInput,
  AdminUserItem,
  AdminWaPreferences,
  AdminWhatsappPreferencesRequest,
  AlertChannel,
  AlertRuleItem,
  AlertRuleItemInput,
  AlertRuleKey,
  LlmProviderKey,
  Permission,
  ReportingScope,
  SchedulerJobType,
  WaRecipientRoleProfile,
} from "../api/types";
import { renderCardBlockSkeleton, renderTableRowsSkeleton } from "../components/skeleton";
import type { AppState } from "../state";
import { esc, parseNumeric } from "../utils/format";

export interface AdminHandlers {
  onSelectAdminTab: (tab: "users" | "entities" | "llm" | "alerts") => void;
  onReloadAdmin: () => Promise<void>;
  onCreateUser: (payload: {
    username: string;
    full_name: string;
    password: string;
    scopes: AdminScopeGrantInput[];
  }) => Promise<void>;
  onToggleUserActive: (userId: string, nextActive: boolean) => Promise<void>;
  onToggleEditUserScopes: (userId: string | null) => void;
  onUpdateUserScopes: (userId: string, scopes: AdminScopeGrantInput[]) => Promise<void>;
  onUpsertEntity: (payload: {
    entity_id: string;
    entity_name: string;
    sector: string;
    min_cash_floor_days: number;
    entity_level?: "unit" | "branch";
    parent_entity_id?: string | null;
    reporting_scope?: ReportingScope;
    wa_aliases?: string[];
    erp_branch_code?: string | null;
    is_active: boolean;
  }) => Promise<void>;
  onSaveLlmConfig: (payload: AdminLlmConfigRequest) => Promise<void>;
  onTestLlmConfig: (payload: AdminLlmTestRequest) => Promise<void>;
  onSelectAdminAlertEntity: (entityId: string) => Promise<void>;
  onSaveAlertRules: (entityId: string, rules: AlertRuleItemInput[]) => Promise<void>;
  onBindAdminUserWa: (
    userId: string,
    whatsappE164: string,
    prefs?: AdminWhatsappPreferencesRequest,
  ) => Promise<void>;
  onUpdateAdminUserWaPrefs: (userId: string, prefs: AdminWhatsappPreferencesRequest) => Promise<void>;
  onUnbindAdminUserWa: (userId: string) => Promise<void>;
  onSaveScheduler: (payload: AdminSchedulerSettingsRequest) => Promise<void>;
  onRunSchedulerNow: (jobType: SchedulerJobType, dryRun: boolean, entityId?: string | null) => Promise<void>;
  onToggleSchedulerDryRun: (dryRun: boolean) => void;
  onReloadScheduler: () => Promise<void>;
  onReloadBotStatus: () => Promise<void>;
}

const ALL_PERMS: Permission[] = ["read", "edit", "approve", "run", "publish"];

type WaDigestField =
  | "digest_daily_cash"
  | "digest_urgent_bills"
  | "digest_weekly_cash"
  | "digest_monthly_report";

const WA_PROFILE_OPTIONS: Array<{ value: WaRecipientRoleProfile; label: string }> = [
  { value: "auto", label: "Otomatis (sesuai hak akses)" },
  { value: "executive", label: "Direktur / Eksekutif (Selalu ringkasan seluruh entitas)" },
  { value: "unit_manager", label: "Kepala / Manajer Unit (Unit + cabang anak)" },
  { value: "branch_head", label: "Kepala Cabang (Fokus operasional cabang)" },
];

const WA_DIGEST_ITEMS: Array<{ key: string; field: WaDigestField; label: string }> = [
  { key: "daily_cash", field: "digest_daily_cash", label: "Kas Harian" },
  { key: "urgent_bills", field: "digest_urgent_bills", label: "Tagihan Jatuh Tempo & AP/AR" },
  { key: "weekly_cash", field: "digest_weekly_cash", label: "Ringkasan Kas Mingguan" },
  { key: "monthly_report", field: "digest_monthly_report", label: "Laporan Tutup Buku Bulanan" },
];

function presetDigestDefaults(profile: WaRecipientRoleProfile): Record<WaDigestField, boolean> {
  if (profile === "branch_head") {
    return {
      digest_daily_cash: true,
      digest_urgent_bills: true,
      digest_weekly_cash: true,
      digest_monthly_report: false,
    };
  }
  return {
    digest_daily_cash: true,
    digest_urgent_bills: true,
    digest_weekly_cash: true,
    digest_monthly_report: true,
  };
}

function resolveFallbackWaPrefs(user: AdminUserItem): AdminWaPreferences {
  if (user.wa_preferences) return user.wa_preferences;
  const hasGroup = user.scopes.some((s) => s.is_group_scope);
  const count = user.scopes.length;
  return {
    recipient_role_profile: "auto",
    digest_daily_cash: true,
    digest_urgent_bills: true,
    digest_weekly_cash: true,
    digest_monthly_report: true,
    effective_mode: hasGroup || count > 1 ? "multi" : "single",
    effective_entity_count: count,
  };
}

function sortEntitiesHierarchically(
  entities: AdminEntityItem[],
): Array<{ item: AdminEntityItem; isBranch: boolean }> {
  const units = entities.filter((e) => (e.entity_level ?? "unit") !== "branch");
  const branches = entities.filter((e) => e.entity_level === "branch");
  const ordered: Array<{ item: AdminEntityItem; isBranch: boolean }> = [];
  for (const u of units) {
    ordered.push({ item: u, isBranch: false });
    for (const b of branches.filter((br) => br.parent_entity_id === u.entity_id)) {
      ordered.push({ item: b, isBranch: true });
    }
  }
  const placedIds = new Set(ordered.map((x) => x.item.entity_id));
  for (const orphan of entities) {
    if (!placedIds.has(orphan.entity_id)) {
      ordered.push({ item: orphan, isBranch: orphan.entity_level === "branch" });
    }
  }
  return ordered;
}

function renderScopeCheckboxes(opts: {
  companyId: string;
  sortedEntities: Array<{ item: AdminEntityItem; isBranch: boolean }>;
  inputName: string;
  selectedIds: Set<string>;
  extraAttr?: string;
}): string {
  const { companyId, sortedEntities, inputName, selectedIds, extraAttr = "" } = opts;
  const items: string[] = [
    `<label class="adm-scope-check is-group">
      <input type="checkbox" name="${esc(inputName)}" value="${esc(companyId)}" data-is-group="1" data-level="group" ${extraAttr} ${selectedIds.has(companyId) ? "checked" : ""}>
      <span>Konsolidasi Grup (${esc(companyId)})</span>
    </label>`,
  ];
  for (const { item: e, isBranch } of sortedEntities) {
    const level = e.entity_level ?? "unit";
    const parent = e.parent_entity_id ?? "";
    items.push(
      `<label class="adm-scope-check ${isBranch ? "is-branch" : ""}">
        <input type="checkbox" name="${esc(inputName)}" value="${esc(e.entity_id)}" data-level="${esc(level)}" data-parent="${esc(parent)}" ${extraAttr} ${selectedIds.has(e.entity_id) ? "checked" : ""}>
        <span>${isBranch ? "|-- " : ""}${esc(e.entity_name)} (${esc(e.entity_id)})</span>
      </label>`,
    );
  }
  return `<div class="adm-scope-picker">${items.join("")}</div>`;
}

const DEFAULT_RULE_ORDER: AlertRuleKey[] = [
  "ap_due_urgent",
  "ar_due_urgent",
  "cash_floor_warning",
  "spend_price_spike",
  "daily_digest",
];

const RULE_META: Record<AlertRuleKey, { title: string; desc: string; isPct?: boolean; thrLabel: string }> = {
  ap_due_urgent: {
    title: "Pengingat Utang Pemasok (AP)",
    desc: "Memantau faktur pemasok lewat tempo atau mendekati tanggal jatuh tempo.",
    thrLabel: "Ambang Jatuh Tempo (Hari)",
  },
  ar_due_urgent: {
    title: "Pengingat Piutang Klien (AR)",
    desc: "Memantau piutang klien mendekati jatuh tempo atau melewati termin.",
    thrLabel: "Ambang Penagihan (Hari)",
  },
  cash_floor_warning: {
    title: "Peringatan Batas Aman Kas 14 Hari",
    desc: "Memicu peringatan bila saldo kas likuid mendekati batas minimum kas.",
    thrLabel: "Batas Minimum Kas (Hari)",
  },
  spend_price_spike: {
    title: "Deteksi Lonjakan Biaya >5%",
    desc: "Mendeteksi kenaikan biaya bahan baku atau operasional di atas ambang persen.",
    isPct: true,
    thrLabel: "Ambang Kenaikan (%)",
  },
  daily_digest: {
    title: "Ringkasan Harian & Eliminasi Grup",
    desc: "Rekap posisi kas harian, jatuh tempo besok, dan status eliminasi grup.",
    thrLabel: "Jendela Rekap (Hari)",
  },
};

function normalizeAdminRules(rawRules: AlertRuleItem[]): AlertRuleItem[] {
  const byKey = new Map(rawRules.map((r) => [r.rule_key, r]));
  return DEFAULT_RULE_ORDER.map((rk) => {
    const existing = byKey.get(rk);
    if (existing) return existing;
    return {
      rule_key: rk,
      enabled: true,
      schedule_wib: rk === "spend_price_spike" || rk === "daily_digest" ? "17:30" : "08:00",
      threshold_days: rk === "cash_floor_warning" ? 14 : rk === "daily_digest" ? 1 : rk === "spend_price_spike" ? null : 7,
      threshold_pct: rk === "spend_price_spike" ? "5.00" : null,
      channels: ["web", "whatsapp"],
    };
  });
}

const WEEKDAY_LABELS: Array<{ value: number; label: string }> = [
  { value: 1, label: "Senin" },
  { value: 2, label: "Selasa" },
  { value: 3, label: "Rabu" },
  { value: 4, label: "Kamis" },
  { value: 5, label: "Jumat" },
  { value: 6, label: "Sabtu" },
  { value: 7, label: "Minggu" },
];

const JOB_LABELS: Record<string, string> = {
  sync: "Sinkronisasi Data",
  daily_alerts: "Pengingat Harian",
  weekly_digest: "Ringkasan Mingguan",
  monthly_digest: "Ringkasan Bulanan",
};

const LOG_STATUS_META: Record<string, { label: string; cls: string }> = {
  ok: { label: "Selesai", cls: "is-ok" },
  skipped: { label: "Dilewati", cls: "is-warn" },
  warning: { label: "Peringatan", cls: "is-warn" },
  error: { label: "Galat", cls: "is-danger" },
};

function fmtIsoShort(iso: string | null | undefined): string {
  if (!iso) return "n.a.";
  return String(iso).slice(0, 19).replace("T", " ");
}

export function renderAdminView(slot: HTMLElement, state: AppState, handlers: AdminHandlers): void {
  if (!state.session?.is_admin) {
    slot.innerHTML = `<div class="state-box" role="alert"><p>Halaman Admin hanya tersedia bagi operator dengan hak persetujuan dan penerbitan tingkat grup.</p></div>`;
    return;
  }

  const companyId = state.session.company_id;
  const entities = state.adminEntities;
  const users = state.adminUsers;
  const sortedEntities = sortEntitiesHierarchically(entities);
  const entityNameMap = new Map<string, AdminEntityItem>(entities.map((e) => [e.entity_id, e]));
  const firstActiveUnit =
    sortedEntities.find((x) => !x.isBranch && x.item.is_active)?.item ??
    sortedEntities.find((x) => !x.isBranch)?.item ??
    entities[0];
  const defaultCreateSelected = new Set<string>(firstActiveUnit ? [firstActiveUnit.entity_id] : [companyId]);

  const usersSection = `
    <article class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Operator dan Hak Akses (RBAC)</h2>
          <p class="subline">Kelola akun operator, cakupan multi-entitas (grup, unit, dan cabang), dan izin 5 tingkat secara terpusat.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-reload" ${state.adminLoading ? "disabled" : ""}>Muat Ulang</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Operator</th>
              <th>Cakupan &amp; Izin</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${users
              .map((u) => {
                const scopeChips = u.scopes.map((s) => {
                  const entLabel = s.is_group_scope
                    ? "Konsolidasi Grup"
                    : entityNameMap.get(s.entity_id)?.entity_name || s.entity_id;
                  return `<div class="adm-scope-line"><strong>${esc(entLabel)}</strong>: ${esc(s.permissions.join(", "))}</div>`;
                });
                const isSelf = u.user_id === state.session?.user_id;
                const isEditing = !u.is_demo && state.adminEditingScopeUserId === u.user_id;
                const savingUser = state.adminUserSavingId === u.user_id;
                const badge = u.is_demo
                  ? `<span class="badge">Akun Demo</span>`
                  : u.is_active
                    ? `<span class="badge is-ok">Aktif</span>`
                    : `<span class="badge is-danger">Nonaktif</span>`;
                const actionControls = u.is_demo
                  ? `<span class="subline">Terkunci sistem</span>`
                  : `<div class="adm-wa-row-actions">
                      <button type="button" class="btn btn-soft" data-edit-user-scopes="${esc(u.user_id)}" aria-label="Atur cakupan untuk ${esc(u.full_name)}" ${savingUser ? "disabled" : ""}>${isEditing ? "Tutup Cakupan" : "Atur Cakupan"}</button>
                      ${
                        isSelf
                          ? `<span class="subline">Akun aktif Anda</span>`
                          : `<button type="button" class="btn" data-toggle-user="${esc(u.user_id)}" data-next-active="${String(!u.is_active)}" aria-label="${u.is_active ? "Nonaktifkan" : "Aktifkan"} operator ${esc(u.full_name)}" ${savingUser ? "disabled" : ""}>${u.is_active ? "Nonaktifkan" : "Aktifkan"}</button>`
                      }
                    </div>`;
                const selectedScopes = new Set<string>(u.scopes.map((s) => s.entity_id));
                const grantedPerms = new Set<Permission>(u.scopes.flatMap((s) => s.permissions));
                grantedPerms.add("read");
                const editorRow = isEditing
                  ? `<tr class="adm-scope-editor-row" data-adm-scope-editor="${esc(u.user_id)}">
                      <td colspan="4">
                        <div class="adm-scope-editor-box">
                          <div class="adm-scope-editor-head">
                            <div>
                              <strong>Atur Cakupan &amp; Hak Akses: ${esc(u.full_name)}</strong>
                              <div class="subline">Pilih konsolidasi grup, unit bisnis, atau cabang yang diizinkan untuk operator ini.</div>
                            </div>
                          </div>
                          ${renderScopeCheckboxes({
                            companyId,
                            sortedEntities,
                            inputName: `adm-edit-scope-entity-${u.user_id}`,
                            selectedIds: selectedScopes,
                            extraAttr: `data-edit-scope-ent="${esc(u.user_id)}"`,
                          })}
                          <div class="adm-perm-row">
                            <span class="field-label">Izin RBAC:</span>
                            ${ALL_PERMS.map(
                              (p) =>
                                `<label class="adm-perm-item"><input type="checkbox" name="adm-edit-scope-perm-${esc(u.user_id)}" value="${p}" ${grantedPerms.has(p) ? "checked" : ""} ${p === "read" ? "disabled" : ""}> <span>${p}</span></label>`,
                            ).join("")}
                          </div>
                          ${
                            isSelf
                              ? `<p class="subline" style="margin:6px 0 0;">Perlindungan diri: izin approve dan publish pada Konsolidasi Grup untuk akun Anda sendiri tetap dipertahankan.</p>`
                              : ""
                          }
                          <div class="adm-wa-row-actions" style="margin-top:10px;">
                            <button type="button" class="btn btn-primary" data-save-user-scopes="${esc(u.user_id)}" aria-label="Simpan cakupan untuk ${esc(u.full_name)}" ${savingUser ? "disabled" : ""}>${savingUser ? "Menyimpan..." : "Simpan Cakupan"}</button>
                            <button type="button" class="btn" data-cancel-user-scopes="${esc(u.user_id)}" ${savingUser ? "disabled" : ""}>Batal</button>
                          </div>
                        </div>
                      </td>
                    </tr>`
                  : "";
                return `
                  <tr data-adm-user-row="${esc(u.user_id)}">
                    <td>
                      <strong>${esc(u.full_name)}</strong>
                      <div class="subline">${esc(u.username)}</div>
                    </td>
                    <td style="font-size:0.82rem;">${scopeChips.length ? scopeChips.join("") : "-"}</td>
                    <td>${badge}</td>
                    <td>${actionControls}</td>
                  </tr>
                  ${editorRow}
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Tambah Operator Baru</h2>
          <p class="subline">Sandi minimal 6 karakter dan disimpan menggunakan hashing scrypt. Pilih prasetel tupoksi atau centang entitas secara manual.</p>
        </div>
      </div>
      <form id="form-admin-create-user" class="adm-create-user-form">
        <div class="adm-create-user-top">
          <div class="field">
            <label for="adm-username">Nama Pengguna</label>
            <input id="adm-username" type="text" required minlength="2" maxlength="80" placeholder="contoh: analis_ritel">
          </div>
          <div class="field">
            <label for="adm-fullname">Nama Lengkap</label>
            <input id="adm-fullname" type="text" required minlength="2" maxlength="120" placeholder="Nama operator">
          </div>
          <div class="field">
            <label for="adm-password">Kata Sandi</label>
            <input id="adm-password" type="password" required minlength="6" maxlength="128" placeholder="Minimal 6 karakter">
          </div>
          <div class="field">
            <label for="adm-role-preset">Prasetel Tupoksi</label>
            <select id="adm-role-preset">
              <option value="custom">Atur Manual</option>
              <option value="direksi">Direktur / Eksekutif</option>
              <option value="manajer_unit">Kepala / Manajer Unit</option>
              <option value="kepala_cabang">Kepala Cabang</option>
              <option value="analis">Analis Keuangan</option>
            </select>
          </div>
        </div>
        <div class="field" id="adm-scope-picker-wrap">
          <span class="field-label">Cakupan Entitas &amp; Cabang (Multi-Pilih)</span>
          ${renderScopeCheckboxes({
            companyId,
            sortedEntities,
            inputName: "adm-scope-entity",
            selectedIds: defaultCreateSelected,
          })}
        </div>
        <div class="adm-create-user-foot">
          <div class="field" style="min-width:240px;">
            <span class="field-label">Izin RBAC</span>
            <div class="adm-perm-row">
              ${ALL_PERMS.map(
                (p) =>
                  `<label class="adm-perm-item"><input type="checkbox" name="adm-perm" value="${p}" ${p === "read" ? "checked disabled" : ""}> <span>${p}</span></label>`,
              ).join("")}
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Simpan Operator</button>
        </div>
      </form>
    </article>
  `;

  const unitParents = entities.filter((e) => (e.entity_level ?? "unit") !== "branch");

  const entitiesSection = `
    <article class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Entitas Bisnis (Unit &amp; Cabang)</h2>
          <p class="subline">Setiap perubahan entitas otomatis tersinkron ke berkas konfigurasi, PostgreSQL, dan tabel dim_entity DuckDB.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-reload" ${state.adminLoading ? "disabled" : ""}>Muat Ulang</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Entitas &amp; Jenjang</th>
              <th>Sektor &amp; Cakupan</th>
              <th>Kode ERP &amp; Alias WA</th>
              <th class="num">Lantai Kas (Hari)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${sortedEntities
              .map(({ item: e, isBranch }) => {
                const scopeLabel =
                  e.reporting_scope === "pnl_cash_only" ? "Laba Rugi & Kas" : "5 Laporan Penuh";
                const aliases = (e.wa_aliases ?? []).join(", ");
                return `
              <tr>
                <td style="${isBranch ? "padding-left:28px;" : ""}">
                  <strong>${isBranch ? "- " : ""}${esc(e.entity_name)}</strong>
                  <div class="subline">${esc(e.entity_id)} | ${isBranch ? `Cabang dari ${esc(e.parent_entity_id || "-")}` : "Unit Bisnis"}</div>
                </td>
                <td>
                  <span>${esc(e.sector)}</span>
                  <div class="subline">${esc(scopeLabel)}</div>
                </td>
                <td style="font-size:0.8rem;">
                  <div>ERP: <strong>${esc(e.erp_branch_code || "-")}</strong></div>
                  <div class="subline">${esc(aliases || "Belum ada alias WA")}</div>
                </td>
                <td class="num">${e.min_cash_floor_days} hari</td>
                <td><span class="badge ${e.is_active ? "is-ok" : "is-warn"}">${e.is_active ? "Aktif" : "Nonaktif"}</span></td>
              </tr>
            `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Tambah atau Perbarui Entitas Bisnis</h2>
          <p class="subline">Kelola unit bisnis dan cabang (lengkap 5 Laporan atau Laba Rugi dan Kas) beserta alias Bot WhatsApp.</p>
        </div>
      </div>
      <form id="form-admin-upsert-entity" class="filter-bar" style="align-items:flex-end;">
        <div class="field">
          <label for="adm-ent-id">ID Entitas (huruf kecil &amp; garis bawah)</label>
          <input id="adm-ent-id" type="text" required pattern="[a-z0-9_]{3,64}" placeholder="contoh: bu_04_coffee_barat">
        </div>
        <div class="field">
          <label for="adm-ent-name">Nama Lengkap Entitas</label>
          <input id="adm-ent-name" type="text" required minlength="2" maxlength="120" placeholder="Kedai Kopi Cabang Barat">
        </div>
        <div class="field">
          <label for="adm-ent-sector">Sektor Usaha</label>
          <input id="adm-ent-sector" type="text" required minlength="2" maxlength="60" placeholder="fnb_hospitality / retail_trading">
        </div>
        <div class="field">
          <label for="adm-ent-level">Jenjang</label>
          <select id="adm-ent-level">
            <option value="unit" selected>Unit Bisnis</option>
            <option value="branch">Cabang (di bawah Unit)</option>
          </select>
        </div>
        <div class="field" id="adm-ent-parent-wrap" style="display:none;">
          <label for="adm-ent-parent">Unit Induk</label>
          <select id="adm-ent-parent">
            <option value="">Pilih Unit Induk...</option>
            ${unitParents.map((u) => `<option value="${esc(u.entity_id)}">${esc(u.entity_name)} (${esc(u.entity_id)})</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="adm-ent-scope">Cakupan Laporan</label>
          <select id="adm-ent-scope">
            <option value="full_5_fat" selected>5 Laporan FAT Penuh</option>
            <option value="pnl_cash_only">Laba Rugi &amp; Kas Saja</option>
          </select>
        </div>
        <div class="field">
          <label for="adm-ent-erp-code">Kode Cabang ERP (Opsional)</label>
          <input id="adm-ent-erp-code" type="text" maxlength="64" placeholder="contoh: KOPI-BRT">
        </div>
        <div class="field" style="min-width:220px;">
          <label for="adm-ent-wa-aliases">Alias Bot WA (pisahkan koma)</label>
          <input id="adm-ent-wa-aliases" type="text" maxlength="240" placeholder="kopi barat, cabang barat">
        </div>
        <div class="field">
          <label for="adm-ent-floor">Lantai Kas Aman (Hari)</label>
          <input id="adm-ent-floor" type="number" min="14" max="180" value="14">
        </div>
        <button type="submit" class="btn btn-primary">Simpan Entitas</button>
      </form>
    </article>
  `;

  const llmCfg = state.adminLlmConfig;
  const activeProv: LlmProviderKey = llmCfg?.provider ?? "gemini";
  const modelVal =
    llmCfg?.model_name ??
    (activeProv === "gemini" ? "gemini-2.5-flash-lite" : activeProv === "ollama" ? "qwen2.5:7b" : "python-decimal-template");
  const baseUrlVal = llmCfg?.base_url ?? "http://127.0.0.1:11434/v1";
  const timeoutVal = llmCfg?.timeout_sec ?? 15;
  const dailyCallsVal = llmCfg?.max_daily_calls ?? 250;
  const hasKey = Boolean(llmCfg?.has_api_key);
  const testRes = state.adminLlmTestResult;

  const llmSection = state.adminLlmLoading && !llmCfg
    ? renderCardBlockSkeleton(5, "Memuat konfigurasi penyedia LLM...")
    : `
      <div class="llm-grid">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>Konfigurasi Penyedia LLM Perusahaan</h2>
              <p class="subline">Kunci API dienkripsi Fernet di PostgreSQL dan tidak pernah dikirim ulang dalam bentuk teks polos ke peramban.</p>
            </div>
            <button type="button" class="btn" id="btn-admin-reload" ${state.adminLoading || state.adminLlmLoading ? "disabled" : ""}>Muat Ulang</button>
          </div>

          <form id="form-admin-llm" style="display:flex; flex-direction:column; gap:14px;" novalidate>
            <div class="provider-cards" role="radiogroup" aria-label="Pilih penyedia LLM">
              <label class="provider-card ${activeProv === "gemini" ? "is-selected" : ""}">
                <input type="radio" name="adm-llm-provider" value="gemini" ${activeProv === "gemini" ? "checked" : ""}>
                <div class="provider-card-head">
                  <strong>Gemini Google AI Studio</strong>
                  <span class="badge is-ok">Utama</span>
                </div>
                <span class="subline" style="margin:0; font-size:0.75rem;">API resmi via header x-goog-api-key.</span>
              </label>

              <label class="provider-card ${activeProv === "ollama" ? "is-selected" : ""}">
                <input type="radio" name="adm-llm-provider" value="ollama" ${activeProv === "ollama" ? "checked" : ""}>
                <div class="provider-card-head">
                  <strong>Ollama Lokal</strong>
                  <span class="badge is-accent">Cadangan</span>
                </div>
                <span class="subline" style="margin:0; font-size:0.75rem;">Berjalan privat melalui /v1/chat/completions.</span>
              </label>

              <label class="provider-card ${activeProv === "deterministic" ? "is-selected" : ""}">
                <input type="radio" name="adm-llm-provider" value="deterministic" ${activeProv === "deterministic" ? "checked" : ""}>
                <div class="provider-card-head">
                  <strong>Deterministik Saja</strong>
                  <span class="badge">Tanpa LLM</span>
                </div>
                <span class="subline" style="margin:0; font-size:0.75rem;">Templat Python Decimal murni tanpa API luar.</span>
              </label>
            </div>

            <div class="llm-form-grid">
              <div class="field">
                <label for="adm-llm-model">Nama Model</label>
                <input id="adm-llm-model" type="text" value="${esc(modelVal)}" placeholder="gemini-2.5-flash-lite atau qwen2.5:7b" ${activeProv === "deterministic" ? "disabled" : ""}>
              </div>

              <div class="field">
                <label for="adm-llm-baseurl">Base URL Ollama</label>
                <input id="adm-llm-baseurl" type="url" value="${esc(baseUrlVal)}" placeholder="http://127.0.0.1:11434/v1" ${activeProv !== "ollama" ? "disabled" : ""}>
              </div>
            </div>

            <div class="field">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                <label for="adm-llm-apikey">Kunci API Penyedia (Opsional untuk mengganti)</label>
                <span class="badge ${hasKey ? "is-ok" : "is-warn"}">${hasKey ? `Tersimpan (${esc(llmCfg?.api_key_masked || "Fernet")})` : "Belum Ada Kunci"}</span>
              </div>
              <input id="adm-llm-apikey" type="password" autocomplete="off" placeholder="${hasKey ? "Kosongkan bila tidak ingin mengubah kunci tersimpan" : "Masukkan kunci API Google AI Studio"}" ${activeProv !== "gemini" ? "disabled" : ""}>
              ${
                hasKey
                  ? `<label style="display:inline-flex; align-items:center; gap:6px; font-size:0.78rem; margin-top:4px;">
                      <input type="checkbox" id="adm-llm-clear-key">
                      <span>Hapus kunci API tersimpan saat menyimpan konfigurasi</span>
                    </label>`
                  : ""
              }
            </div>

            <div class="llm-form-grid">
              <div class="field">
                <label for="adm-llm-timeout">Batas Waktu (Detik)</label>
                <input id="adm-llm-timeout" type="number" min="3" max="120" value="${timeoutVal}">
              </div>
              <div class="field">
                <label for="adm-llm-quota">Batas Panggilan Harian</label>
                <input id="adm-llm-quota" type="number" min="0" max="100000" value="${dailyCallsVal}">
              </div>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap; padding-top:4px;">
              <button type="button" class="btn btn-soft" id="btn-admin-llm-test" ${state.adminLlmTesting || state.adminLlmSaving ? "disabled" : ""}>
                ${state.adminLlmTesting ? "Menguji Koneksi..." : "Uji Koneksi LLM"}
              </button>
              <button type="submit" class="btn btn-primary" id="btn-admin-llm-save" ${state.adminLlmSaving ? "disabled" : ""}>
                ${state.adminLlmSaving ? "Menyimpan..." : "Simpan Konfigurasi LLM"}
              </button>
            </div>
          </form>
        </article>

        <aside class="llm-diag-panel" aria-labelledby="adm-llm-diag-title">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <h3 id="adm-llm-diag-title" style="margin:0; font-size:0.94rem;">Status Diagnostik &amp; Keamanan</h3>
            <span class="badge ${testRes ? (testRes.ok ? "is-ok" : "is-danger") : "is-accent"}">
              ${testRes ? (testRes.ok ? "Terhubung" : "Perlu Perhatian") : "Siap Diuji"}
            </span>
          </div>
          <div class="llm-kv"><span>Penyedia Tersimpan</span><strong>${esc(activeProv)}</strong></div>
          <div class="llm-kv"><span>Model Tersimpan</span><strong>${esc(modelVal)}</strong></div>
          <div class="llm-kv"><span>Enkripsi Kunci API</span><strong>Fernet (PostgreSQL)</strong></div>
          <div class="llm-kv"><span>Latensi Uji Terakhir</span><strong>${testRes ? `${testRes.latency_ms} ms` : "n.a."}</strong></div>
          <div class="llm-kv" style="border-bottom:0;"><span>Fallback Deterministik</span><strong>Otomatis Siaga</strong></div>
          <div class="llm-diag-msg" id="adm-llm-test-msg">
            ${esc(testRes ? testRes.message : "Klik tombol Uji Koneksi LLM untuk memeriksa kesiapan penyedia aktif tanpa mengganggu fallback deterministik.")}
          </div>
        </aside>
      </div>
    `;

  const selectedAlertEntity =
    state.adminAlertEntityId || entities[0]?.entity_id || state.entityId || companyId;
  const normalizedRules = normalizeAdminRules(state.alertRules);
  const canEditRules = state.alertRulesCanEdit && !state.session.is_demo;
  const nonDemoUsers = users.filter((u) => !u.is_demo);

  const sched = state.adminScheduler;
  const schedSet = sched?.settings;
  const schedBusy = state.adminSchedulerSaving || Boolean(state.adminSchedulerRunningJob);
  const schedLogs = (sched?.recent_logs ?? []).slice(0, 10);
  const schedulerCard = `
    <article class="card" style="margin-bottom:16px;">
      <div class="card-head">
        <div>
          <h2>Status Penjadwal Otomatis (WIB)</h2>
          <p class="subline">Kendalikan sinkronisasi transaksi harian serta pengiriman otomatis pengingat harian, mingguan, dan bulanan berbasis zona waktu Asia/Jakarta.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-sched-reload" ${state.adminSchedulerLoading ? "disabled" : ""}>
          ${state.adminSchedulerLoading ? "Memuat..." : "Segarkan Status"}
        </button>
      </div>

      ${
        state.adminSchedulerLoading && !sched
          ? renderCardBlockSkeleton(4, "Memuat status penjadwal otomatis WIB...")
          : sched && schedSet
            ? `
              <div class="adm-sched-status-strip">
                <div class="adm-sched-pill">
                  <span class="subline">Penjadwal WIB</span>
                  <span class="badge ${sched.scheduler_running && schedSet.enabled ? "is-ok" : "is-warn"}">
                    ${sched.scheduler_running && schedSet.enabled ? "Aktif Berjalan" : schedSet.enabled ? "Siap (Latar Nonaktif)" : "Nonaktif"}
                  </span>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Pekerja DuckDB</span>
                  <span class="badge ${sched.sync_worker.last_status === "error" ? "is-danger" : "is-ok"}">
                    ${esc(sched.sync_worker.running ? "Aktif" : "Siaga")} (${sched.sync_worker.interval_minutes} mnt)
                  </span>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Waktu Server WIB</span>
                  <strong class="num" style="font-size:0.84rem;">${esc(fmtIsoShort(sched.now_wib))}</strong>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">WA Bulanan Direksi</span>
                  <span class="badge ${sched.board_delivery_enabled ? "is-ok" : "is-warn"}">
                    ${sched.board_delivery_enabled ? "Diizinkan" : "Ditahan Env"}
                  </span>
                </div>
              </div>

              <div class="adm-sched-summary-grid">
                <div class="adm-sched-summary-item"><span>Sinkronisasi</span><strong>${esc(sched.schedule_summary.sync)}</strong></div>
                <div class="adm-sched-summary-item"><span>Harian</span><strong>${esc(sched.schedule_summary.daily_alerts)}</strong></div>
                <div class="adm-sched-summary-item"><span>Mingguan</span><strong>${esc(sched.schedule_summary.weekly_digest)}</strong></div>
                <div class="adm-sched-summary-item"><span>Bulanan (Terbit)</span><strong>${esc(sched.schedule_summary.monthly_digest)}</strong></div>
              </div>

              <form id="form-admin-scheduler" class="adm-sched-form">
                <div class="adm-sched-toggles">
                  <label class="ch-check">
                    <input type="checkbox" id="adm-sched-enabled" ${schedSet.enabled ? "checked" : ""} ${schedBusy ? "disabled" : ""}>
                    <span>Aktifkan Penjadwal Otomatis WIB</span>
                  </label>
                  <label class="ch-check">
                    <input type="checkbox" id="adm-sched-wa-live" ${schedSet.send_whatsapp_live ? "checked" : ""} ${schedBusy ? "disabled" : ""}>
                    <span>Kirim WhatsApp Nyata saat Jadwal Terpenuhi</span>
                  </label>
                </div>

                <div class="adm-sched-grid">
                  <div class="field">
                    <label for="adm-sched-sync-int">Interval Sinkronisasi (Menit)</label>
                    <input id="adm-sched-sync-int" type="number" min="15" max="60" step="5" value="${schedSet.sync_interval_minutes}" ${schedBusy ? "disabled" : ""}>
                  </div>

                  <div class="field">
                    <label for="adm-sched-weekly-day">Hari Ringkasan Mingguan</label>
                    <div style="display:flex; gap:8px; align-items:center;">
                      <input type="checkbox" id="adm-sched-weekly-en" aria-label="Aktifkan Ringkasan Mingguan" ${schedSet.weekly_enabled ? "checked" : ""} ${schedBusy ? "disabled" : ""}>
                      <select id="adm-sched-weekly-day" style="flex:1;" ${schedBusy ? "disabled" : ""}>
                        ${WEEKDAY_LABELS.map((d) => `<option value="${d.value}" ${d.value === schedSet.weekly_day_of_week ? "selected" : ""}>${esc(d.label)}</option>`).join("")}
                      </select>
                      <input id="adm-sched-weekly-time" type="time" value="${esc(schedSet.weekly_time_wib || "08:00")}" style="width:118px;" ${schedBusy ? "disabled" : ""}>
                    </div>
                  </div>

                  <div class="field">
                    <label for="adm-sched-monthly-day">Tanggal Ringkasan Bulanan (1-28)</label>
                    <div style="display:flex; gap:8px; align-items:center;">
                      <input type="checkbox" id="adm-sched-monthly-en" aria-label="Aktifkan Ringkasan Bulanan" ${schedSet.monthly_enabled ? "checked" : ""} ${schedBusy ? "disabled" : ""}>
                      <input id="adm-sched-monthly-day" type="number" min="1" max="28" value="${schedSet.monthly_day_of_month}" style="width:88px;" ${schedBusy ? "disabled" : ""}>
                      <input id="adm-sched-monthly-time" type="time" value="${esc(schedSet.monthly_time_wib || "08:30")}" style="width:118px;" ${schedBusy ? "disabled" : ""}>
                    </div>
                  </div>
                </div>

                <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                  <button type="submit" class="btn btn-primary" id="btn-save-scheduler" ${schedBusy ? "disabled" : ""}>
                    ${state.adminSchedulerSaving ? "Menyimpan..." : "Simpan Jadwal"}
                  </button>
                </div>
              </form>

              <div class="adm-sched-run-bar">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
                  <strong style="font-size:0.86rem;">Jalankan Sekarang</strong>
                  <label class="ch-check">
                    <input type="checkbox" id="adm-sched-dry-run" ${state.adminSchedulerDryRun ? "checked" : ""} ${schedBusy ? "disabled" : ""}>
                    <span>Mode Uji (Dry-Run, tanpa kirim WhatsApp keluar)</span>
                  </label>
                </div>
                <div class="adm-sched-run-actions">
                  ${(["sync", "daily_alerts", "weekly_digest", "monthly_digest"] as SchedulerJobType[])
                    .map((jt) => {
                      const isRunningThis = state.adminSchedulerRunningJob === jt;
                      return `<button type="button" class="btn btn-soft" data-adm-run-job="${jt}" ${schedBusy ? "disabled" : ""}>${isRunningThis ? "Menjalankan..." : esc(JOB_LABELS[jt])}</button>`;
                    })
                    .join("")}
                </div>
              </div>

              <div style="margin-top:14px;">
                <h3 style="font-size:0.88rem; margin:0 0 8px;">Riwayat Eksekusi Terakhir</h3>
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Waktu (UTC)</th>
                        <th>Pekerjaan</th>
                        <th>Pemicu</th>
                        <th>Status</th>
                        <th>Ringkasan</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${
                        schedLogs.length === 0
                          ? `<tr><td colspan="5" class="subline">Belum ada riwayat eksekusi penjadwal otomatis.</td></tr>`
                          : schedLogs
                              .map((lg) => {
                                const stMeta = LOG_STATUS_META[lg.status] ?? { label: lg.status, cls: "is-warn" };
                                const trigLabel = lg.trigger_mode === "manual" ? "Manual" : "Terjadwal";
                                return `
                                  <tr>
                                    <td class="num" style="white-space:nowrap;">${esc(fmtIsoShort(lg.finished_at || lg.started_at))}</td>
                                    <td><strong>${esc(JOB_LABELS[lg.job_type] ?? lg.job_type)}</strong>${lg.entity_id ? `<div class="subline">${esc(lg.entity_id)}</div>` : ""}</td>
                                    <td>${esc(trigLabel)}</td>
                                    <td><span class="badge ${stMeta.cls}">${esc(stMeta.label)}</span></td>
                                    <td>${esc(lg.summary)}</td>
                                  </tr>
                                `;
                              })
                              .join("")
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            `
            : `<div class="state-box"><p>Data penjadwal otomatis belum tersedia. Tekan Segarkan Status untuk memuat ulang.</p></div>`
      }
    </article>
  `;

  const bot = state.adminBotStatus;
  const botMetaMap: Record<string, { label: string; cls: string }> = {
    active: { label: "Aktif Terhubung", cls: "is-ok" },
    disconnected: { label: "Perangkat Terputus", cls: "is-warn" },
    misconfigured: { label: "Belum Dikonfigurasi", cls: "is-warn" },
    unreachable: { label: "Tidak Terjangkau", cls: "is-danger" },
    auth_error: { label: "Autentikasi Gagal", cls: "is-danger" },
  };
  const botStatusMeta = bot ? (botMetaMap[bot.status] ?? { label: bot.status, cls: "is-warn" }) : null;
  const botDeviceLabel = bot
    ? `${bot.device_name || bot.device_id || "n.a."} (${bot.masked_bot_phone || "belum tertaut"})`
    : "n.a.";
  const botGatewayCard = `
    <article class="card" style="margin-bottom:16px;">
      <div class="card-head">
        <div>
          <h2>Status Gateway WhatsApp (veriFAT-bot)</h2>
          <p class="subline">Memastikan server veriFAT Web dan jembatan WhatsApp GoWA selalu aktif bersamaan.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-bot-reload" ${state.adminBotStatusLoading ? "disabled" : ""}>
          ${state.adminBotStatusLoading ? "Memeriksa..." : "Periksa Koneksi"}
        </button>
      </div>
      ${
        state.adminBotStatusLoading && !bot
          ? renderCardBlockSkeleton(3, "Memeriksa koneksi gateway WhatsApp...")
          : bot && botStatusMeta
            ? `
              <div class="adm-sched-status-strip">
                <div class="adm-sched-pill">
                  <span class="subline">Status Bot WA</span>
                  <span class="badge ${botStatusMeta.cls}">${esc(botStatusMeta.label)}</span>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Perangkat &amp; Nomor Bot</span>
                  <strong style="font-size:0.84rem;">${esc(botDeviceLabel)}</strong>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Keamanan Webhook</span>
                  <span class="badge ${bot.webhook_secret_configured ? "is-ok" : "is-warn"}">
                    ${bot.webhook_secret_configured ? "HMAC Aktif" : "Belum Diatur"}
                  </span>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Alamat &amp; Latensi</span>
                  <strong class="num" style="font-size:0.84rem;">${esc(bot.endpoint_host || "belum diatur")} (${bot.latency_ms} ms)</strong>
                </div>
              </div>
              <div class="llm-diag-msg" style="margin-top:10px;">${esc(bot.message)}</div>
            `
            : `<div class="state-box"><p>Status gateway WhatsApp belum dimuat. Tekan Periksa Koneksi untuk memeriksa.</p></div>`
      }
    </article>
  `;

  const alertsSection = `
    ${botGatewayCard}
    ${schedulerCard}
    <article class="card" style="margin-bottom:16px;">
      <div class="card-head">
        <div>
          <h2>Bagian 1: Pengaturan 5 Aturan Pengingat per Unit</h2>
          <p class="subline">Atur jadwal WIB, ambang hari atau persen, serta kanal Web dan WhatsApp untuk unit bisnis pilihan.</p>
        </div>
        <div class="field" style="min-width:240px;">
          <label for="adm-alert-entity">Pilih Entitas Aturan</label>
          <select id="adm-alert-entity">
            ${entities
              .map(
                (e) =>
                  `<option value="${esc(e.entity_id)}" ${e.entity_id === selectedAlertEntity ? "selected" : ""}>${esc(e.entity_name)} (${esc(e.entity_id)})</option>`,
              )
              .join("")}
            <option value="${esc(companyId)}" ${companyId === selectedAlertEntity ? "selected" : ""}>Konsolidasi Grup (${esc(companyId)})</option>
          </select>
        </div>
      </div>

      ${
        state.alertRulesLoading && state.alertRules.length === 0
          ? renderTableRowsSkeleton(5, 4, "Memuat konfigurasi 5 aturan pengingat...")
          : `
            ${
              !canEditRules
                ? `<div class="feedback-banner is-warn" role="status" style="margin-bottom:12px;">
                    <span>Mode Baca Saja: Perubahan aturan pengingat memerlukan izin Approve atau Publish pada entitas terkait.</span>
                  </div>`
                : ""
            }
            <form id="form-admin-alert-rules">
              <div class="adm-rules-grid">
                ${normalizedRules
                  .map((r) => {
                    const meta = RULE_META[r.rule_key];
                    const hasWeb = r.channels.includes("web");
                    const hasWa = r.channels.includes("whatsapp");
                    const thrVal = meta.isPct
                      ? String(parseNumeric(r.threshold_pct ?? "5") ?? 5)
                      : String(r.threshold_days ?? 7);
                    return `
                      <div class="notif-rule-card" data-rule-row="${esc(r.rule_key)}">
                        <div class="notif-rule-head">
                          <div style="min-width:0;">
                            <strong class="notif-rule-title">${esc(r.label || meta.title)}</strong>
                            <div class="subline" style="margin:2px 0 0; font-size:0.76rem;">${esc(r.description || meta.desc)}</div>
                          </div>
                          <label class="notif-switch-label">
                            <input type="checkbox" class="notif-rule-enabled" data-rkey="${esc(r.rule_key)}" ${r.enabled ? "checked" : ""} ${!canEditRules ? "disabled" : ""}>
                            <span>Aktif</span>
                          </label>
                        </div>
                        <div class="notif-rule-grid">
                          <div class="field">
                            <label for="adm-ar-time-${esc(r.rule_key)}">Jam Kirim (WIB)</label>
                            <input id="adm-ar-time-${esc(r.rule_key)}" type="time" value="${esc(r.schedule_wib || "08:00")}" data-rtime="${esc(r.rule_key)}" ${!canEditRules ? "disabled" : ""}>
                          </div>
                          <div class="field">
                            <label for="adm-ar-thr-${esc(r.rule_key)}">${esc(meta.thrLabel)}</label>
                            <input id="adm-ar-thr-${esc(r.rule_key)}" type="number" min="1" max="${meta.isPct ? "100" : "90"}" step="${meta.isPct ? "0.5" : "1"}" value="${esc(thrVal)}" data-rthr="${esc(r.rule_key)}" data-ispct="${meta.isPct ? "1" : "0"}" ${!canEditRules ? "disabled" : ""}>
                          </div>
                        </div>
                        <div class="notif-channel-row">
                          <label class="ch-check">
                            <input type="checkbox" data-rch="${esc(r.rule_key)}:web" ${hasWeb ? "checked" : ""} ${!canEditRules ? "disabled" : ""}>
                            <span>Web</span>
                          </label>
                          <label class="ch-check">
                            <input type="checkbox" data-rch="${esc(r.rule_key)}:whatsapp" ${hasWa ? "checked" : ""} ${!canEditRules ? "disabled" : ""}>
                            <span>WhatsApp</span>
                          </label>
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>
              <div style="margin-top:14px; display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary" id="btn-save-alert-rules" ${!canEditRules || state.alertRulesSaving ? "disabled" : ""}>
                  ${state.alertRulesSaving ? "Menyimpan..." : "Simpan Pengaturan"}
                </button>
              </div>
            </form>
          `
      }
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Bagian 2: Manajemen Tautan &amp; Tupoksi WhatsApp Otonom</h2>
          <p class="subline">Tautkan nomor WhatsApp operator terenkripsi Fernet serta atur profil peran dan jenis pesan otonom yang dikirim oleh penjadwal.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-reload" ${state.adminLoading ? "disabled" : ""}>Muat Ulang</button>
      </div>
      <div class="table-wrap">
        <table class="data-table adm-wa-table">
          <thead>
            <tr>
              <th>Operator &amp; Cakupan</th>
              <th>Tautan WhatsApp</th>
              <th>Profil Tupoksi &amp; Pesan Otonom</th>
              <th>Aksi Preferensi</th>
            </tr>
          </thead>
          <tbody>
            ${
              nonDemoUsers.length === 0
                ? `<tr><td colspan="4" class="subline">Belum ada operator non-demo terdaftar.</td></tr>`
                : nonDemoUsers
                    .map((u) => {
                      const bound = Boolean(u.wa_bound || u.wa_masked_number);
                      const busy = state.adminWaSavingUserId === u.user_id;
                      const prefs = resolveFallbackWaPrefs(u);
                      const scopeNames = u.scopes.map((s) =>
                        s.is_group_scope
                          ? "Konsolidasi Grup"
                          : entityNameMap.get(s.entity_id)?.entity_name || s.entity_id,
                      );
                      const modeText =
                        prefs.effective_mode === "multi"
                          ? "Multi-Unit / Direksi (Gaya 1)"
                          : "Fokus Unit / Cabang (Pola A)";
                      return `
                        <tr data-adm-wa-row="${esc(u.user_id)}">
                          <td>
                            <strong>${esc(u.full_name)}</strong>
                            <div class="subline">${esc(u.username)}</div>
                            <div class="adm-wa-scope-chips">
                              ${
                                scopeNames.length
                                  ? scopeNames.map((n) => `<span class="badge">${esc(n)}</span>`).join("")
                                  : `<span class="subline">Tanpa cakupan entitas</span>`
                              }
                            </div>
                            <div class="subline" style="margin-top:6px; font-size:0.75rem;" data-adm-wa-mode="${esc(u.user_id)}">
                              Mode Efektif: <strong>${esc(modeText)}</strong> (${prefs.effective_entity_count} entitas)
                            </div>
                          </td>
                          <td>
                            <div style="margin-bottom:8px;">
                              <span class="badge ${bound ? "is-ok" : "is-warn"}" data-adm-wa-status="${esc(u.user_id)}">
                                ${bound ? `Tertaut: ${esc(u.wa_masked_number || "")}` : "Belum Tertaut"}
                              </span>
                            </div>
                            <div class="field" style="min-width:170px; margin-bottom:8px;">
                              <input
                                type="tel"
                                aria-label="Nomor WhatsApp untuk ${esc(u.full_name)}"
                                data-adm-wa-inp="${esc(u.user_id)}"
                                placeholder="+6281234567890"
                                ${busy ? "disabled" : ""}
                              >
                            </div>
                            <div class="adm-wa-row-actions">
                              <button type="button" class="btn btn-soft" data-adm-wa-bind="${esc(u.user_id)}" aria-label="Tautkan WhatsApp untuk ${esc(u.full_name)}" ${busy ? "disabled" : ""}>
                                ${busy ? "Memproses..." : "Tautkan WA"}
                              </button>
                              ${
                                bound
                                  ? `<button type="button" class="btn" data-adm-wa-unbind="${esc(u.user_id)}" aria-label="Cabut tautan WhatsApp untuk ${esc(u.full_name)}" ${busy ? "disabled" : ""}>Cabut</button>`
                                  : ""
                              }
                            </div>
                          </td>
                          <td>
                            <div class="adm-wa-prefs-box">
                              <div class="field">
                                <select
                                  aria-label="Profil Tupoksi WA untuk ${esc(u.full_name)}"
                                  data-adm-wa-profile="${esc(u.user_id)}"
                                  ${busy ? "disabled" : ""}
                                >
                                  ${WA_PROFILE_OPTIONS.map(
                                    (opt) =>
                                      `<option value="${opt.value}" ${prefs.recipient_role_profile === opt.value ? "selected" : ""}>${esc(opt.label)}</option>`,
                                  ).join("")}
                                </select>
                              </div>
                              <div class="adm-wa-digest-grid">
                                ${WA_DIGEST_ITEMS.map(
                                  (item) => `
                                    <label class="adm-wa-digest-item">
                                      <input
                                        type="checkbox"
                                        data-adm-wa-digest="${esc(u.user_id)}"
                                        data-digest-field="${item.field}"
                                        aria-label="${esc(item.label)} untuk ${esc(u.full_name)}"
                                        ${prefs[item.field] ? "checked" : ""}
                                        ${busy ? "disabled" : ""}
                                      >
                                      <span>${esc(item.label)}</span>
                                    </label>
                                  `,
                                ).join("")}
                              </div>
                            </div>
                          </td>
                          <td>
                            <button
                              type="button"
                              class="btn btn-primary"
                              data-adm-wa-save-prefs="${esc(u.user_id)}"
                              aria-label="Simpan Preferensi WA untuk ${esc(u.full_name)}"
                              ${!bound || busy ? "disabled" : ""}
                            >
                              ${busy ? "Menyimpan..." : "Simpan Preferensi"}
                            </button>
                            ${
                              !bound
                                ? `<div class="subline" style="margin-top:6px; font-size:0.74rem;">Tautkan nomor terlebih dahulu</div>`
                                : ""
                            }
                          </td>
                        </tr>
                      `;
                    })
                    .join("")
            }
          </tbody>
        </table>
      </div>
    </article>
  `;

  slot.innerHTML = `
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Tab Pengaturan Admin">
        <button type="button" role="tab" class="seg-btn" data-admin-tab="users" aria-selected="${state.adminTab === "users"}">Operator &amp; Hak Akses (${users.length})</button>
        <button type="button" role="tab" class="seg-btn" data-admin-tab="entities" aria-selected="${state.adminTab === "entities"}">Entitas Bisnis (${entities.length})</button>
        <button type="button" role="tab" class="seg-btn" data-admin-tab="llm" aria-selected="${state.adminTab === "llm"}">Konfigurasi LLM</button>
        <button type="button" role="tab" class="seg-btn" data-admin-tab="alerts" aria-selected="${state.adminTab === "alerts"}">Pengingat &amp; WA</button>
      </div>
    </div>
    ${
      state.adminTab === "users"
        ? usersSection
        : state.adminTab === "entities"
          ? entitiesSection
          : state.adminTab === "llm"
            ? llmSection
            : alertsSection
    }
  `;

  slot.querySelectorAll<HTMLButtonElement>("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = btn.dataset.adminTab as "users" | "entities" | "llm" | "alerts";
      if (t) handlers.onSelectAdminTab(t);
    });
  });

  slot.querySelector("#btn-admin-reload")?.addEventListener("click", () => {
    void handlers.onReloadAdmin();
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-toggle-user]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uid = btn.dataset.toggleUser;
      const next = btn.dataset.nextActive === "true";
      if (uid) void handlers.onToggleUserActive(uid, next);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-edit-user-scopes]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uid = btn.dataset.editUserScopes;
      if (uid) handlers.onToggleEditUserScopes(uid);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-cancel-user-scopes]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onToggleEditUserScopes(null);
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-save-user-scopes]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uid = btn.dataset.saveUserScopes;
      if (!uid) return;
      const entChks = Array.from(
        slot.querySelectorAll<HTMLInputElement>(`input[name="adm-edit-scope-entity-${CSS.escape(uid)}"]:checked`),
      );
      if (entChks.length === 0) return;
      const perms: Permission[] = ["read"];
      slot
        .querySelectorAll<HTMLInputElement>(`input[name="adm-edit-scope-perm-${CSS.escape(uid)}"]:checked`)
        .forEach((chk) => {
          const val = chk.value as Permission;
          if (!perms.includes(val)) perms.push(val);
        });
      const scopes: AdminScopeGrantInput[] = entChks.map((chk) => ({
        entity_id: chk.value,
        is_group_scope: chk.dataset.isGroup === "1" || chk.value === companyId,
        permissions: [...perms],
      }));
      void handlers.onUpdateUserScopes(uid, scopes);
    });
  });

  slot.querySelector<HTMLSelectElement>("#adm-role-preset")?.addEventListener("change", (e) => {
    const preset = (e.currentTarget as HTMLSelectElement).value;
    if (preset === "custom") return;
    const entityChecks = Array.from(slot.querySelectorAll<HTMLInputElement>('input[name="adm-scope-entity"]'));
    const permChecks = Array.from(slot.querySelectorAll<HTMLInputElement>('input[name="adm-perm"]'));
    const firstUnit = entityChecks.find((c) => c.dataset.level === "unit")?.value ?? "";
    const firstBranch = entityChecks.find((c) => c.dataset.level === "branch")?.value ?? "";

    const desiredEntities = new Set<string>();
    let desiredPerms = new Set<Permission>(["read"]);

    if (preset === "direksi") {
      entityChecks.forEach((c) => desiredEntities.add(c.value));
      desiredPerms = new Set<Permission>(["read", "approve", "run", "publish"]);
    } else if (preset === "manajer_unit") {
      if (firstUnit) {
        desiredEntities.add(firstUnit);
        entityChecks
          .filter((c) => c.dataset.level === "branch" && c.dataset.parent === firstUnit)
          .forEach((c) => desiredEntities.add(c.value));
      }
      desiredPerms = new Set<Permission>(["read", "edit", "approve", "run"]);
    } else if (preset === "kepala_cabang") {
      const target = firstBranch || firstUnit;
      if (target) desiredEntities.add(target);
      desiredPerms = new Set<Permission>(["read", "edit"]);
    } else if (preset === "analis") {
      if (firstUnit) desiredEntities.add(firstUnit);
      desiredPerms = new Set<Permission>(["read", "edit", "run"]);
    }

    entityChecks.forEach((c) => {
      c.checked = desiredEntities.has(c.value);
    });
    permChecks.forEach((c) => {
      if (c.value === "read") {
        c.checked = true;
      } else {
        c.checked = desiredPerms.has(c.value as Permission);
      }
    });
  });

  slot.querySelector<HTMLFormElement>("#form-admin-create-user")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const username = slot.querySelector<HTMLInputElement>("#adm-username")?.value.trim() ?? "";
    const fullName = slot.querySelector<HTMLInputElement>("#adm-fullname")?.value.trim() ?? "";
    const password = slot.querySelector<HTMLInputElement>("#adm-password")?.value ?? "";
    const checkedEntities = Array.from(
      slot.querySelectorAll<HTMLInputElement>('input[name="adm-scope-entity"]:checked'),
    );
    const perms: Permission[] = ["read"];
    slot.querySelectorAll<HTMLInputElement>('input[name="adm-perm"]:checked').forEach((chk) => {
      const val = chk.value as Permission;
      if (!perms.includes(val)) perms.push(val);
    });
    if (!username || !fullName || password.length < 6 || checkedEntities.length === 0) return;
    const scopes: AdminScopeGrantInput[] = checkedEntities.map((chk) => ({
      entity_id: chk.value,
      is_group_scope: chk.dataset.isGroup === "1" || chk.value === companyId,
      permissions: [...perms],
    }));
    void handlers.onCreateUser({
      username,
      full_name: fullName,
      password,
      scopes,
    });
  });

  const levelSelect = slot.querySelector<HTMLSelectElement>("#adm-ent-level");
  const parentWrap = slot.querySelector<HTMLElement>("#adm-ent-parent-wrap");
  const syncParentVisibility = (): void => {
    if (parentWrap) {
      parentWrap.style.display = levelSelect?.value === "branch" ? "" : "none";
    }
  };
  syncParentVisibility();
  levelSelect?.addEventListener("change", syncParentVisibility);

  slot.querySelector<HTMLFormElement>("#form-admin-upsert-entity")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const entityId = slot.querySelector<HTMLInputElement>("#adm-ent-id")?.value.trim() ?? "";
    const entityName = slot.querySelector<HTMLInputElement>("#adm-ent-name")?.value.trim() ?? "";
    const sector = slot.querySelector<HTMLInputElement>("#adm-ent-sector")?.value.trim() ?? "";
    const entityLevel = (slot.querySelector<HTMLSelectElement>("#adm-ent-level")?.value === "branch"
      ? "branch"
      : "unit") as "unit" | "branch";
    const parentIdRaw = slot.querySelector<HTMLSelectElement>("#adm-ent-parent")?.value.trim() ?? "";
    const reportingScope = (slot.querySelector<HTMLSelectElement>("#adm-ent-scope")?.value === "pnl_cash_only"
      ? "pnl_cash_only"
      : "full_5_fat") as ReportingScope;
    const erpBranchCode = slot.querySelector<HTMLInputElement>("#adm-ent-erp-code")?.value.trim() || null;
    const waAliases = (slot.querySelector<HTMLInputElement>("#adm-ent-wa-aliases")?.value ?? "")
      .split(",")
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);
    const floor = Number(slot.querySelector<HTMLInputElement>("#adm-ent-floor")?.value ?? 14);
    if (!entityId || !entityName || !sector) return;
    if (entityLevel === "branch" && !parentIdRaw) return;
    void handlers.onUpsertEntity({
      entity_id: entityId,
      entity_name: entityName,
      sector,
      min_cash_floor_days: Math.max(14, Number.isFinite(floor) ? floor : 14),
      entity_level: entityLevel,
      parent_entity_id: entityLevel === "branch" ? parentIdRaw : null,
      reporting_scope: reportingScope,
      wa_aliases: waAliases,
      erp_branch_code: erpBranchCode,
      is_active: true,
    });
  });

  const readLlmFormValues = (): AdminLlmConfigRequest => {
    const provider = (slot.querySelector<HTMLInputElement>('input[name="adm-llm-provider"]:checked')?.value ??
      "gemini") as LlmProviderKey;
    const modelName = slot.querySelector<HTMLInputElement>("#adm-llm-model")?.value.trim() ?? "";
    const baseUrl = slot.querySelector<HTMLInputElement>("#adm-llm-baseurl")?.value.trim() ?? "";
    const apiKeyRaw = slot.querySelector<HTMLInputElement>("#adm-llm-apikey")?.value.trim() ?? "";
    const clearKey = slot.querySelector<HTMLInputElement>("#adm-llm-clear-key")?.checked ?? false;
    const timeoutSec = Number(slot.querySelector<HTMLInputElement>("#adm-llm-timeout")?.value ?? 15);
    const maxDailyCalls = Number(slot.querySelector<HTMLInputElement>("#adm-llm-quota")?.value ?? 250);
    return {
      provider,
      model_name: modelName || null,
      api_key: apiKeyRaw || null,
      clear_api_key: clearKey,
      base_url: baseUrl,
      timeout_sec: Math.max(3, Math.min(120, Number.isFinite(timeoutSec) ? Math.round(timeoutSec) : 15)),
      max_daily_calls: Math.max(0, Math.min(100000, Number.isFinite(maxDailyCalls) ? Math.round(maxDailyCalls) : 250)),
    };
  };

  slot.querySelectorAll<HTMLInputElement>('input[name="adm-llm-provider"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      const p = radio.value as LlmProviderKey;
      slot.querySelectorAll<HTMLLabelElement>(".provider-card").forEach((lbl) => {
        lbl.classList.toggle("is-selected", lbl.contains(radio));
      });
      const modelInp = slot.querySelector<HTMLInputElement>("#adm-llm-model");
      const urlInp = slot.querySelector<HTMLInputElement>("#adm-llm-baseurl");
      const keyInp = slot.querySelector<HTMLInputElement>("#adm-llm-apikey");
      if (modelInp) {
        modelInp.disabled = p === "deterministic";
        if (p === "gemini" && (!modelInp.value || modelInp.value === "qwen2.5:7b" || modelInp.value === "python-decimal-template")) {
          modelInp.value = "gemini-2.5-flash-lite";
        } else if (p === "ollama" && (!modelInp.value || modelInp.value === "gemini-2.5-flash-lite" || modelInp.value === "python-decimal-template")) {
          modelInp.value = "qwen2.5:7b";
        } else if (p === "deterministic") {
          modelInp.value = "python-decimal-template";
        }
      }
      if (urlInp) urlInp.disabled = p !== "ollama";
      if (keyInp) keyInp.disabled = p !== "gemini";
    });
  });

  slot.querySelector<HTMLFormElement>("#form-admin-llm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    void handlers.onSaveLlmConfig(readLlmFormValues());
  });

  slot.querySelector("#btn-admin-llm-test")?.addEventListener("click", () => {
    const vals = readLlmFormValues();
    void handlers.onTestLlmConfig({
      provider: vals.provider,
      model_name: vals.model_name,
      api_key: vals.api_key,
      base_url: vals.base_url || null,
      timeout_sec: vals.timeout_sec,
    });
  });

  slot.querySelector<HTMLSelectElement>("#adm-alert-entity")?.addEventListener("change", (e) => {
    const entId = (e.target as HTMLSelectElement).value;
    if (entId) void handlers.onSelectAdminAlertEntity(entId);
  });

  slot.querySelector<HTMLFormElement>("#form-admin-alert-rules")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const payloadRules: AlertRuleItemInput[] = DEFAULT_RULE_ORDER.map((rk) => {
      const en = form.querySelector<HTMLInputElement>(`.notif-rule-enabled[data-rkey="${rk}"]`)?.checked ?? true;
      const sched = form.querySelector<HTMLInputElement>(`[data-rtime="${rk}"]`)?.value || "08:00";
      const thrInp = form.querySelector<HTMLInputElement>(`[data-rthr="${rk}"]`);
      const isPct = thrInp?.dataset.ispct === "1";
      const rawThr = Number(thrInp?.value ?? (isPct ? 5 : 7));
      const chWeb = form.querySelector<HTMLInputElement>(`[data-rch="${rk}:web"]`)?.checked ?? true;
      const chWa = form.querySelector<HTMLInputElement>(`[data-rch="${rk}:whatsapp"]`)?.checked ?? false;
      const channels: AlertChannel[] = [];
      if (chWeb) channels.push("web");
      if (chWa) channels.push("whatsapp");
      if (channels.length === 0) channels.push("web");
      return {
        rule_key: rk,
        enabled: en,
        schedule_wib: sched,
        threshold_days: isPct ? null : Math.max(1, Math.round(Number.isFinite(rawThr) ? rawThr : 7)),
        threshold_pct: isPct ? Math.max(0.5, Number.isFinite(rawThr) ? rawThr : 5).toFixed(2) : null,
        channels,
      };
    });
    void handlers.onSaveAlertRules(selectedAlertEntity, payloadRules);
  });

  const readRowWaPrefs = (uid: string): AdminWhatsappPreferencesRequest => {
    const sel = slot.querySelector<HTMLSelectElement>(`[data-adm-wa-profile="${CSS.escape(uid)}"]`);
    const profile = (sel?.value || "auto") as WaRecipientRoleProfile;
    const prefs: AdminWhatsappPreferencesRequest = {
      recipient_role_profile: profile,
    };
    slot.querySelectorAll<HTMLInputElement>(`[data-adm-wa-digest="${CSS.escape(uid)}"]`).forEach((chk) => {
      const field = chk.dataset.digestField as WaDigestField | undefined;
      if (field) {
        prefs[field] = chk.checked;
      }
    });
    return prefs;
  };

  slot.querySelectorAll<HTMLSelectElement>("[data-adm-wa-profile]").forEach((sel) => {
    sel.addEventListener("change", () => {
      const uid = sel.dataset.admWaProfile;
      if (!uid) return;
      const profile = sel.value as WaRecipientRoleProfile;
      const defaults = presetDigestDefaults(profile);
      slot.querySelectorAll<HTMLInputElement>(`[data-adm-wa-digest="${CSS.escape(uid)}"]`).forEach((chk) => {
        const field = chk.dataset.digestField as WaDigestField | undefined;
        if (field) {
          chk.checked = defaults[field];
        }
      });
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-adm-wa-bind]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uid = btn.dataset.admWaBind;
      if (!uid) return;
      const inp = slot.querySelector<HTMLInputElement>(`[data-adm-wa-inp="${CSS.escape(uid)}"]`);
      const val = inp?.value.trim() ?? "";
      if (!val) {
        inp?.focus();
        return;
      }
      void handlers.onBindAdminUserWa(uid, val, readRowWaPrefs(uid));
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-adm-wa-save-prefs]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uid = btn.dataset.admWaSavePrefs;
      if (!uid) return;
      void handlers.onUpdateAdminUserWaPrefs(uid, readRowWaPrefs(uid));
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-adm-wa-unbind]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uid = btn.dataset.admWaUnbind;
      if (uid) void handlers.onUnbindAdminUserWa(uid);
    });
  });

  slot.querySelector("#btn-admin-bot-reload")?.addEventListener("click", () => {
    void handlers.onReloadBotStatus();
  });

  slot.querySelector("#btn-admin-sched-reload")?.addEventListener("click", () => {
    void handlers.onReloadScheduler();
  });

  slot.querySelector<HTMLInputElement>("#adm-sched-dry-run")?.addEventListener("change", (e) => {
    handlers.onToggleSchedulerDryRun((e.currentTarget as HTMLInputElement).checked);
  });

  slot.querySelector<HTMLFormElement>("#form-admin-scheduler")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const enabled = slot.querySelector<HTMLInputElement>("#adm-sched-enabled")?.checked ?? true;
    const sendWa = slot.querySelector<HTMLInputElement>("#adm-sched-wa-live")?.checked ?? true;
    const syncInt = Number(slot.querySelector<HTMLInputElement>("#adm-sched-sync-int")?.value ?? 30);
    const weeklyEn = slot.querySelector<HTMLInputElement>("#adm-sched-weekly-en")?.checked ?? true;
    const weeklyDay = Number(slot.querySelector<HTMLSelectElement>("#adm-sched-weekly-day")?.value ?? 1);
    const weeklyTime = slot.querySelector<HTMLInputElement>("#adm-sched-weekly-time")?.value || "08:00";
    const monthlyEn = slot.querySelector<HTMLInputElement>("#adm-sched-monthly-en")?.checked ?? true;
    const monthlyDay = Number(slot.querySelector<HTMLInputElement>("#adm-sched-monthly-day")?.value ?? 1);
    const monthlyTime = slot.querySelector<HTMLInputElement>("#adm-sched-monthly-time")?.value || "08:30";
    void handlers.onSaveScheduler({
      enabled,
      send_whatsapp_live: sendWa,
      sync_interval_minutes: Math.max(15, Math.min(60, Number.isFinite(syncInt) ? Math.round(syncInt) : 30)),
      weekly_enabled: weeklyEn,
      weekly_day_of_week: Math.max(1, Math.min(7, Number.isFinite(weeklyDay) ? Math.round(weeklyDay) : 1)),
      weekly_time_wib: weeklyTime,
      monthly_enabled: monthlyEn,
      monthly_day_of_month: Math.max(1, Math.min(28, Number.isFinite(monthlyDay) ? Math.round(monthlyDay) : 1)),
      monthly_time_wib: monthlyTime,
    });
  });

  slot.querySelectorAll<HTMLButtonElement>("[data-adm-run-job]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const jt = btn.dataset.admRunJob as SchedulerJobType | undefined;
      if (!jt) return;
      const dryRun = slot.querySelector<HTMLInputElement>("#adm-sched-dry-run")?.checked ?? state.adminSchedulerDryRun;
      void handlers.onRunSchedulerNow(jt, dryRun, null);
    });
  });
}
