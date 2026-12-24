"""Skema Pydantic v2 sesuai kontrak web/contracts/openapi.yaml."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=256)]
Money = Annotated[str, StringConstraints(pattern=r"^-?\d{1,16}(?:\.\d{1,2})?$")]


class LoginRequest(StrictModel):
    username: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    password: str = Field(min_length=6, max_length=128)


class CorrectionItem(StrictModel):
    account: Text
    party: Text
    source: Money
    effective: Money
    value: Money
    reason: Text
    evidence: Text


class FindingCandidate(StrictModel):
    selected: bool = False
    priority: Literal["Tinggi", "Sedang", "Pantau"] = "Pantau"
    topic: str = Field("", max_length=60)
    finding: str = Field("", max_length=260)
    recommendation: str = Field("", max_length=240)
    pic_target: str = Field("", max_length=60)
    evidence: str = Field("", max_length=128)


class UnitAssumptions(StrictModel):
    scope: str = Field(max_length=7, pattern=r"^(\d{4}-(0[1-9]|1[0-2])|YTD|Q[1-4]|FY)$")
    harga_pct: float = Field(0, ge=-100)
    volume_pct: float = Field(0, ge=-100)
    hpp_pct: float = Field(0, ge=-100)
    opex_pct: float = Field(0, ge=-100)


class PortfolioAssumptions(StrictModel):
    scope: str = Field(pattern=r"^(Q[1-4]|FY)/[0-9]{2}$")
    talangan_idr: Annotated[str, StringConstraints(pattern=r"^\d{1,16}(?:\.\d{1,2})?$")] = "0"
    omzet_top_pct: float = Field(0, ge=-100)
    efisiensi_opex_pct: float = Field(0, ge=0, le=100)
    lantai_hari: int = Field(14, ge=14)


def scenario_for_scope(values: dict[str, Any], *, group: bool) -> UnitAssumptions | PortfolioAssumptions:
    model = PortfolioAssumptions if group else UnitAssumptions
    try:
        return model.model_validate(values)
    except ValueError:
        raise ValueError("Asumsi simulasi tidak sesuai dengan cakupan atau batas nilai.") from None


class DraftPayload(StrictModel):
    notes: str = Field("", max_length=5000)
    row_notes: dict[str, dict[Text, Annotated[str, StringConstraints(max_length=600)]]] = Field(
        default_factory=dict, max_length=6
    )
    findings: dict[str, list[FindingCandidate]] = Field(default_factory=dict, max_length=6)
    corrections: list[CorrectionItem] = Field(default_factory=list, max_length=100)
    simulation: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_draft(self) -> DraftPayload:
        keys = [(c.account, c.party) for c in self.corrections]
        if len(set(keys)) != len(keys):
            raise ValueError("Satu baris akun hanya boleh muncul sekali dalam paket koreksi.")
        sections = {"Laba_Rugi", "Arus_Kas", "Proyeksi_Kas", "Neraca", "Pajak", "Ringkasan_Grup"}
        if set(self.row_notes) - sections or any(len(items) > 160 for items in self.row_notes.values()):
            raise ValueError("Bagian atau jumlah baris catatan tidak sah.")
        for key, candidates in self.findings.items():
            if key not in sections or len(candidates) > 4:
                raise ValueError("Kunci laporan atau jumlah kandidat tidak sah.")
        return self


class VersionedRequest(StrictModel):
    expected_revision: int = Field(ge=0)
    source_stamp: str | None = None


class SaveDraftRequest(VersionedRequest):
    draft: DraftPayload


class ApproveRequest(VersionedRequest):
    pass


class RunRequest(VersionedRequest):
    pdf: bool


class PublishRequest(StrictModel):
    expected_revision: int = Field(ge=0)
    run_id: Text


class SimulationRequest(StrictModel):
    assumptions: UnitAssumptions | PortfolioAssumptions


class ProfitFlowStep(StrictModel):
    key: Text
    label: Text
    value: Money | None = None
    kind: Literal["total", "delta"] = "total"


class GroupMatrixRow(StrictModel):
    row_key: Text
    label: Text
    row_type: Literal["unit", "elimination", "total"]
    revenue_idr: Money | None = None
    revenue_share_pct: Annotated[str, StringConstraints(pattern=r"^-?\d{1,5}(?:\.\d{1,2})?$")] | None = None
    net_income_idr: Money | None = None
    net_margin_pct: Annotated[str, StringConstraints(pattern=r"^-?\d{1,5}(?:\.\d{1,2})?$")] | None = None
    ending_cash_idr: Money | None = None


class Neraca3P(BaseModel):
    model_config = ConfigDict(extra="allow", allow_inf_nan=False)

    period_ids: list[str]
    rows: dict[str, list[Money | None]]
    row_labels: dict[str, str] = Field(default_factory=dict)


class PeriodProgress(StrictModel):
    is_open: bool
    mode: Literal["FINAL", "MTD", "QTD", "YTD"]
    as_of: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    period_start: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    period_end: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    elapsed_days: int = Field(ge=0)
    total_days: int = Field(ge=1)
    progress_ratio: Annotated[str, StringConstraints(pattern=r"^\d+\.\d{4}$")]
    publish_blocked: bool
    message: str = ""


class ReportRow(BaseModel):
    model_config = ConfigDict(extra="allow", allow_inf_nan=False)

    key: Text
    label: Text
    unit: str
    higher_is_better: bool = True
    value: Money | None = None
    prior: Money | None = None
    budget: Money | None = None
    delta: Money | None = None
    prorata_budget: Money | None = None
    prorata_bva: Money | None = None
    prorata_bva_pct: Money | None = None
    prorata_forecast: Money | None = None
    prorata_fva: Money | None = None
    prorata_fva_pct: Money | None = None
    eac: Money | None = None
    is_provisional_accrual: bool | None = None


class AnalyzeFindingsRequest(StrictModel):
    section: Literal[
        "Ringkasan_Grup",
        "Laba_Rugi",
        "Arus_Kas",
        "Proyeksi_Kas",
        "Neraca",
        "Pajak",
    ] | None = None


PeriodId = Annotated[str, StringConstraints(pattern=r"^[1-9]\d{3}-(0[1-9]|1[0-2])$")]
PctNumber = Annotated[str, StringConstraints(pattern=r"^-?\d{1,4}(?:\.\d{1,2})?$")]
RatioNumber = Annotated[str, StringConstraints(pattern=r"^0(?:\.\d{1,4})?$|^1(?:\.0{1,4})?$")]
DaysNumber = Annotated[str, StringConstraints(pattern=r"^\d{1,3}(?:\.\d{1,2})?$")]
SignedDaysNumber = Annotated[str, StringConstraints(pattern=r"^-?\d{1,3}(?:\.\d{1,2})?$")]
GroupAccountCode = Annotated[str, StringConstraints(pattern=r"^GRP-[A-Z0-9-]{2,20}$")]


class PlanningDriversInput(StrictModel):
    revenue_growth_pct: PctNumber | None = None
    cogs_ratio_pct: PctNumber | None = None
    opex_change_pct: PctNumber | None = None
    working_capital_days: SignedDaysNumber | None = None
    volume: Money | None = None
    price: Money | None = None
    volume_growth_pct: PctNumber | None = None
    price_growth_pct: PctNumber | None = None
    variable_cost_ratio: RatioNumber | None = None
    fixed_cost_growth_pct: PctNumber | None = None
    tax_rate_pct: PctNumber | None = None
    ar_days: DaysNumber | None = None
    ap_days: DaysNumber | None = None
    seasonal_uplift_pct: PctNumber | None = None
    cash_floor_days: Annotated[str, StringConstraints(pattern=r"^\d{1,3}$")] | None = None

    @field_validator("*", mode="before")
    @classmethod
    def coerce_numeric_to_str(cls, val: Any) -> Any:
        if isinstance(val, (int, float)) and not isinstance(val, bool):
            return str(val)
        return val


class PlanningMonthOverride(StrictModel):
    revenue_idr: Money | None = None
    cogs_idr: Money | None = None
    opex_idr: Money | None = None
    tax_idr: Money | None = None
    capex_idr: Money | None = None


PlanningMethodKey = Literal[
    "driver_based",
    "incremental",
    "zero_based",
    "flexible",
    "hybrid",
    "holt_winters",
    "linear_trend",
    "moving_average_3m",
    "historical_growth",
]


class ZbbPackageInput(StrictModel):
    key: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=48)]
    label: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None = None
    coa_code: GroupAccountCode | None = None
    monthly_idr: Money = "0.00"
    justification: str = Field("", max_length=180)


class FlexibleConfigInput(StrictModel):
    fixed_opex_monthly_idr: Money | None = None
    variable_opex_pct: PctNumber | None = None


class IncrementalConfigInput(StrictModel):
    revenue_uplift_pct: PctNumber | None = None
    opex_inflation_pct: PctNumber | None = None


class PlanningMethodConfigInput(StrictModel):
    budget_method: Literal["driver_based", "incremental", "zero_based", "flexible"] | None = None
    forecast_method: (
        Literal["driver_based", "holt_winters", "hybrid", "linear_trend", "moving_average_3m"] | None
    ) = None
    zbb_packages: list[ZbbPackageInput] | None = Field(default=None, max_length=8)
    flexible: FlexibleConfigInput | None = None
    incremental: IncrementalConfigInput | None = None


class SavePlanningScenarioRequest(StrictModel):
    fiscal_year: int = Field(2026, ge=2020, le=2100)
    cutoff_period: PeriodId | None = None
    plan_mode: Literal["budget", "forecast"] = "forecast"
    cadence: Literal["monthly", "quarterly"] = "monthly"
    scenario_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)] | None = None
    method: PlanningMethodKey = "hybrid"
    drivers: PlanningDriversInput = Field(default_factory=PlanningDriversInput)
    method_config: PlanningMethodConfigInput | None = None
    overrides: dict[PeriodId, PlanningMonthOverride] = Field(default_factory=dict, max_length=12)


class AutoFillScenarioRequest(StrictModel):
    fiscal_year: int = Field(2026, ge=2020, le=2100)
    cutoff_period: PeriodId | None = None
    plan_mode: Literal["budget", "forecast"] = "forecast"
    cadence: Literal["monthly", "quarterly"] = "monthly"
    strategy: Literal[
        "historical_trend",
        "holt_winters",
        "target_growth",
        "driver_based",
        "incremental",
        "zero_based",
        "flexible",
        "hybrid",
        "linear_trend",
        "moving_average_3m",
    ] = "historical_trend"
    growth_pct: PctNumber = "5.00"
    opex_growth_pct: PctNumber = "2.00"
    drivers: PlanningDriversInput | None = None
    method_config: PlanningMethodConfigInput | None = None
    preserve_overrides: bool = False


class CommitPlanningRequest(StrictModel):
    fiscal_year: int = Field(2026, ge=2020, le=2100)
    cutoff_period: PeriodId | None = None
    basis_type: Literal["budget", "forecast"]
    note: str = Field("", max_length=240)


class CoaMappingOverrideInput(StrictModel):
    local_account_code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
    local_account_name: str = Field("", max_length=160)
    group_account_code: GroupAccountCode
    statement_category: Literal["laba_rugi", "arus_kas", "proyeksi_kas", "neraca", "pajak"] = "laba_rugi"
    normal_sign: Literal["debit", "credit", "positive", "negative"] = "debit"


class UpdateSourceModeRequest(StrictModel):
    source_type: Literal[
        "dummy_seeded",
        "spreadsheet_upload",
        "google_sheets_live",
        "local_folder_sync",
        "accurate_online",
        "mekari_jurnal",
    ]
    profile_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)] | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    coa_overrides: list[CoaMappingOverrideInput] = Field(default_factory=list, max_length=200)
    service_account_json: str | None = Field(default=None, max_length=16_000)


class LiveSourceSyncRequest(StrictModel):
    source_type: Literal["google_sheets_live", "local_folder_sync"] | None = None
    test_only: bool = False


class UploadPreviewRequest(StrictModel):
    filename: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)]
    source_format: Literal["auto", "spreadsheet", "accurate", "jurnal"] = "auto"
    default_period_id: PeriodId | None = None
    content_text: str | None = Field(default=None, max_length=6_000_000)
    content_base64: str | None = Field(default=None, max_length=8_000_000)

    @model_validator(mode="after")
    def validate_content_present(self) -> UploadPreviewRequest:
        if not (self.content_text or self.content_base64):
            raise ValueError("Sertakan isi berkas pada content_text atau content_base64.")
        return self


class CommitUploadRequest(StrictModel):
    allow_partial: bool = False


class ErpSyncRequest(StrictModel):
    source_type: Literal["accurate_online", "mekari_jurnal"] | None = None
    period_id: PeriodId = "2026-09"
    action: Literal["check_connection", "fetch_coa", "fetch_trial_balance"] = "check_connection"


class BotInvoiceDraftRequest(StrictModel):
    company_id: Text
    entity_id: Text
    invoice_number: Text
    supplier_name: Text
    item_name: Text
    item_category: str = Field("Bahan Baku", max_length=80)
    purchase_date: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    term_days: int = Field(14, ge=0, le=365)
    due_date: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")] | None = None
    amount_idr: Money
    confidence: float = Field(0.0, ge=0.0, le=1.0)
    source_channel: str = Field("whatsapp_ocr", max_length=48)
    delivery_key: str | None = Field(default=None, max_length=160)


class InvoiceDraftDecisionRequest(StrictModel):
    action: Literal["approve", "reject"]
    note: str = Field("", max_length=240)


class PublicationWaNotifyRequest(StrictModel):
    wa_distribution_approved: bool = False
    dry_run: bool = True
    recipient_phone: str | None = Field(default=None, max_length=40)


class DemoLoginRequest(StrictModel):
    role: Literal["cfo", "analyst"] = "cfo"


class AdminScopeGrantInput(StrictModel):
    entity_id: Text
    is_group_scope: bool = False
    permissions: list[Literal["read", "edit", "approve", "run", "publish"]] = Field(min_length=1, max_length=5)


class AdminCreateUserRequest(StrictModel):
    username: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    password: str = Field(min_length=6, max_length=128)
    scopes: list[AdminScopeGrantInput] = Field(min_length=1, max_length=20)


class AdminUpdateUserRequest(StrictModel):
    full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)] | None = None
    password: str | None = Field(default=None, min_length=6, max_length=128)
    is_active: bool | None = None
    scopes: list[AdminScopeGrantInput] | None = Field(default=None, min_length=1, max_length=20)


AdminEntitySector = Literal[
    "fnb_hospitality",
    "retail_trading",
    "services_b2b",
    "logistics_distribution",
    "property_leasing",
    "manufacturing_light",
    "agriculture_processing",
    "digital_commerce",
    "healthcare_clinic",
    "other_sector",
]


class AdminUpsertEntityRequest(StrictModel):
    entity_id: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-z][a-z0-9_]{2,63}$")]
    entity_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    sector: AdminEntitySector
    min_cash_floor_days: int = Field(14, ge=14, le=180)
    entity_level: Literal["unit", "branch"] = "unit"
    parent_entity_id: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-z][a-z0-9_]{2,63}$")] | None = None
    reporting_scope: Literal["full_5_fat", "pnl_cash_only"] = "full_5_fat"
    wa_aliases: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=64)]] = Field(
        default_factory=list, max_length=20
    )
    erp_branch_code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)] | None = None
    is_active: bool = True


class AdminUpdateEntityRequest(StrictModel):
    entity_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)] | None = None
    sector: AdminEntitySector | None = None
    min_cash_floor_days: int | None = Field(default=None, ge=14, le=180)
    entity_level: Literal["unit", "branch"] | None = None
    parent_entity_id: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-z][a-z0-9_]{2,63}$")] | None = None
    reporting_scope: Literal["full_5_fat", "pnl_cash_only"] | None = None
    wa_aliases: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=64)]] | None = Field(
        default=None, max_length=20
    )
    erp_branch_code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)] | None = None
    is_active: bool | None = None


class AdminWhatsappTestRequest(StrictModel):
    note: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)] | None = None


class AdminCreateLlmProfileRequest(StrictModel):
    profile_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    provider: Literal["gemini", "ollama", "deterministic"]
    model_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)] | None = None
    api_key: str | None = Field(default=None, max_length=256)
    base_url: str = Field("", max_length=256)
    timeout_sec: int = Field(15, ge=3, le=120)
    max_daily_calls: int = Field(250, ge=0, le=100000)
    role: Literal["primary", "fallback", "standby"] = "standby"


class AdminUpdateLlmProfileRequest(StrictModel):
    profile_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)] | None = None
    provider: Literal["gemini", "ollama", "deterministic"] | None = None
    model_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)] | None = None
    api_key: str | None = Field(default=None, max_length=256)
    clear_api_key: bool = False
    base_url: str | None = Field(default=None, max_length=256)
    timeout_sec: int | None = Field(default=None, ge=3, le=120)
    max_daily_calls: int | None = Field(default=None, ge=0, le=100000)
    role: Literal["primary", "fallback", "standby"] | None = None


class AlertRulesCloneRequest(StrictModel):
    target_entity_ids: list[Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-z][a-z0-9_]{2,63}$")]] = Field(
        min_length=1, max_length=30
    )


class OnboardingEntityInput(StrictModel):
    entity_id: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-z][a-z0-9_]{2,63}$")]
    entity_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    sector: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=60)] = "other_sector"
    min_cash_floor_days: int = Field(14, ge=14, le=180)
    entity_level: Literal["unit", "branch"] = "unit"
    parent_entity_id: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-z][a-z0-9_]{2,63}$")] | None = None
    reporting_scope: Literal["full_5_fat", "pnl_cash_only"] = "full_5_fat"
    wa_aliases: list[Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=64)]] = Field(
        default_factory=list, max_length=20
    )
    erp_branch_code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)] | None = None


class OnboardingBootstrapRequest(StrictModel):
    company_id: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-z][a-z0-9_]{2,63}$")]
    company_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    currency_code: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[A-Z]{3}$")] = "IDR"
    fiscal_year_start_month: int = Field(1, ge=1, le=12)
    admin_username: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    admin_full_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    admin_password: str = Field(min_length=6, max_length=128)
    entities: list[OnboardingEntityInput] = Field(min_length=1, max_length=50)


class OAuthStartRequest(StrictModel):
    mode: Literal["live", "sandbox"] = "sandbox"
    redirect_uri: str = Field("http://127.0.0.1:8770/oauth/callback", max_length=300)


class OAuthCompleteRequest(StrictModel):
    state: Text
    code: str = Field("sandbox-code", max_length=256)
    redirect_uri: str = Field("http://127.0.0.1:8770/oauth/callback", max_length=300)


class ArInvoiceUpsertRequest(StrictModel):
    invoice_id: Text
    customer_name: Text
    invoice_date: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    due_date: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")]
    amount_idr: Money
    paid_idr: Money = "0.00"


class BankStatementImportRequest(StrictModel):
    source_format: Literal["auto", "csv", "mt940"] = "auto"
    content_text: str = Field(min_length=10, max_length=2_000_000)


class BankReconMatchRequest(StrictModel):
    statement_line_id: Text
    target_type: Literal["ar", "ap", "manual"] = "manual"
    target_ref: str = Field("", max_length=120)
    status: Literal["confirmed", "unmatched"] = "confirmed"


class CloseChecklistStepRequest(StrictModel):
    status: Literal["pending", "done", "blocked"]
    note: str = Field("", max_length=240)


class NotificationActionRequest(StrictModel):
    action: Literal["mark_read", "resolve", "snooze"]
    snooze_hours: int = Field(24, ge=1, le=168)


class AlertRuleItemInput(StrictModel):
    rule_key: Literal[
        "ap_due_urgent",
        "ar_due_urgent",
        "cash_floor_warning",
        "spend_price_spike",
        "daily_digest",
    ]
    enabled: bool = True
    schedule_wib: Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")] = "08:00"
    threshold_days: int | None = Field(default=None, ge=0, le=90)
    threshold_pct: PctNumber | None = None
    channels: list[Literal["web", "whatsapp"]] = Field(default_factory=lambda: ["web", "whatsapp"], min_length=1, max_length=2)


class AlertRulesUpdateRequest(StrictModel):
    rules: list[AlertRuleItemInput] = Field(min_length=1, max_length=10)


class AlertEvaluateRequest(StrictModel):
    dispatch_date: Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}$")] | None = None
    send_whatsapp: bool = False
    dry_run: bool = True


WaRecipientRoleProfile = Literal["auto", "executive", "unit_manager", "branch_head"]


class WhatsappBindingRequest(StrictModel):
    whatsapp_e164: Annotated[str, StringConstraints(strip_whitespace=True, min_length=9, max_length=24)]


class AdminWhatsappBindingRequest(WhatsappBindingRequest):
    recipient_role_profile: WaRecipientRoleProfile | None = None
    digest_daily_cash: bool | None = None
    digest_urgent_bills: bool | None = None
    digest_weekly_cash: bool | None = None
    digest_monthly_report: bool | None = None


class AdminWhatsappPreferencesRequest(StrictModel):
    recipient_role_profile: WaRecipientRoleProfile | None = None
    digest_daily_cash: bool | None = None
    digest_urgent_bills: bool | None = None
    digest_weekly_cash: bool | None = None
    digest_monthly_report: bool | None = None

    @model_validator(mode="after")
    def validate_non_empty(self) -> AdminWhatsappPreferencesRequest:
        if (
            self.recipient_role_profile is None
            and self.digest_daily_cash is None
            and self.digest_urgent_bills is None
            and self.digest_weekly_cash is None
            and self.digest_monthly_report is None
        ):
            raise ValueError("Sertakan minimal satu preferensi WhatsApp untuk diperbarui.")
        return self


class WhatsappIncomingRequest(StrictModel):
    sender_phone: Annotated[str, StringConstraints(strip_whitespace=True, min_length=9, max_length=24)]
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)] | None = None
    audio_base64: str | None = Field(default=None, max_length=14_000_000)
    audio_transcript_stub: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)] | None = None
    entity_id: str | None = Field(default=None, max_length=96)
    period_id: PeriodId | None = None

    @model_validator(mode="after")
    def validate_message_or_audio(self) -> WhatsappIncomingRequest:
        if not (self.message or self.audio_base64 or self.audio_transcript_stub):
            raise ValueError("Sertakan message, audio_base64, atau audio_transcript_stub.")
        return self


class AdminSyncNowRequest(StrictModel):
    entity_id: str | None = Field(default=None, max_length=96)


class AdminLlmConfigRequest(StrictModel):
    provider: Literal["gemini", "ollama", "deterministic"]
    model_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)] | None = None
    api_key: str | None = Field(default=None, max_length=256)
    clear_api_key: bool = False
    base_url: str = Field("", max_length=256)
    timeout_sec: int = Field(15, ge=3, le=120)
    max_daily_calls: int = Field(250, ge=0, le=100000)


class AdminLlmTestRequest(StrictModel):
    provider: Literal["gemini", "ollama", "deterministic"] | None = None
    model_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)] | None = None
    api_key: str | None = Field(default=None, max_length=256)
    base_url: str | None = Field(default=None, max_length=256)
    timeout_sec: int | None = Field(default=None, ge=3, le=60)


class AdminSchedulerSettingsRequest(StrictModel):
    enabled: bool = True
    send_whatsapp_live: bool = True
    sync_interval_minutes: int = Field(30, ge=15, le=60)
    weekly_enabled: bool = True
    weekly_day_of_week: int = Field(1, ge=1, le=7)
    weekly_time_wib: Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")] = "08:00"
    monthly_enabled: bool = True
    monthly_day_of_month: int = Field(1, ge=1, le=28)
    monthly_time_wib: Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")] = "08:30"


class AdminSchedulerRunNowRequest(StrictModel):
    job_type: Literal["sync", "daily_alerts", "weekly_digest", "monthly_digest"]
    entity_id: str | None = Field(default=None, max_length=96)
    dry_run: bool = True


CompanyContextCategory = Literal["company_profile", "policy", "glossary", "business_rule"]
EntityContextNoteType = Literal["operational", "variance", "policy", "event"]


class CompanyContextEntryCreateRequest(StrictModel):
    category: CompanyContextCategory
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    sort_order: int = Field(100, ge=0, le=10000)
    is_active: bool = True


class CompanyContextEntryUpdateRequest(StrictModel):
    category: CompanyContextCategory | None = None
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)] | None = None
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)] | None = None
    sort_order: int | None = Field(default=None, ge=0, le=10000)
    is_active: bool | None = None

    @model_validator(mode="after")
    def validate_non_empty(self) -> CompanyContextEntryUpdateRequest:
        if (
            self.category is None
            and self.title is None
            and self.content is None
            and self.sort_order is None
            and self.is_active is None
        ):
            raise ValueError("Sertakan minimal satu kolom konteks perusahaan untuk diperbarui.")
        return self


class EntityContextNoteCreateRequest(StrictModel):
    note_type: EntityContextNoteType
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    period_id: PeriodId | None = None
    is_active: bool = True


class EntityContextNoteUpdateRequest(StrictModel):
    note_type: EntityContextNoteType | None = None
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)] | None = None
    period_id: PeriodId | None = None
    is_active: bool | None = None

    @model_validator(mode="after")
    def validate_non_empty(self) -> EntityContextNoteUpdateRequest:
        if not (self.model_fields_set & {"note_type", "content", "period_id", "is_active"}):
            raise ValueError("Sertakan minimal satu kolom catatan unit untuk diperbarui.")
        if (
            "note_type" in self.model_fields_set
            and self.note_type is None
            and "content" not in self.model_fields_set
            and "period_id" not in self.model_fields_set
            and "is_active" not in self.model_fields_set
        ):
            raise ValueError("Jenis catatan unit tidak boleh kosong.")
        return self


class AssistantChatRequest(StrictModel):
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    company_id: Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")]
    entity_id: Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")]
    cycle: Literal["monthly", "quarterly", "annual"]
    period_id: PeriodId
    reset_thread: bool = False


class AnalysisInvestigateRequest(StrictModel):
    company_id: Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")]
    entity_id: Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")]
    cycle: Literal["monthly", "quarterly", "annual"]
    period_id: PeriodId
    question: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] | None = None
    focus_metric: Annotated[str, StringConstraints(strip_whitespace=True, max_length=96)] | None = None


ApprovalActionType = Literal["approve_correction", "publish_report"]
ApprovalDecisionType = Literal["approve", "reject"]
ApprovalStatusFilter = Literal["pending", "approved", "rejected", "stale_cancelled", "expired", "all"]


class ApprovalSubmitRequest(StrictModel):
    company_id: Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")]
    entity_id: Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")]
    cycle: Literal["monthly", "quarterly", "annual"]
    period_id: PeriodId
    action_type: ApprovalActionType
    expected_revision: int = Field(ge=0)
    run_id: str | None = Field(default=None, max_length=128)
    note: str = Field(default="", max_length=500)


class ApprovalDecisionRequest(StrictModel):
    decision: ApprovalDecisionType
    note: str = Field(default="", max_length=500)


KnowledgeDocType = Literal["sop", "policy", "kpi_target", "meeting_note", "contract"]


class KnowledgeDocCreateRequest(StrictModel):
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
    doc_type: KnowledgeDocType
    entity_id: Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$")] | None = None
    source_ref: Annotated[str, StringConstraints(strip_whitespace=True, max_length=240)] = ""
    content: Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=50000)]
