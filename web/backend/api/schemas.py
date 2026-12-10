"""Skema Pydantic v2 sesuai kontrak web/contracts/openapi.yaml."""

from __future__ import annotations

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator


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
