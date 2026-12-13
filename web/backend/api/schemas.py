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
    source_type: Literal["dummy_seeded", "spreadsheet_upload", "accurate_online", "mekari_jurnal"]
    profile_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)] | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)
    coa_overrides: list[CoaMappingOverrideInput] = Field(default_factory=list, max_length=200)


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
