import type {
  AnalyzeFindingsRequest,
  AnalyzeFindingsResponse,
  ApproveRequest,
  ApproveResponse,
  AutoFillScenarioRequest,
  AutoFillScenarioResponse,
  CommitPlanningRequest,
  CommitPlanningResponse,
  CommitUploadRequest,
  CommitUploadResponse,
  Cycle,
  ErpSyncRequest,
  ErpSyncResponse,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  MonitoringOverviewResponse,
  MonitoringPayablesResponse,
  PayablesStatusFilter,
  PlanCadence,
  PlanMode,
  PlanningWorkspaceResponse,
  PublicationDetailResponse,
  PublishRequest,
  PublishResponse,
  RevisionResponse,
  RunRequest,
  RunResponse,
  SaveDraftRequest,
  SavePlanningScenarioRequest,
  SavePlanningScenarioResponse,
  SectionKey,
  SessionResponse,
  SimulationRequest,
  SimulationResponse,
  SourceStatusResponse,
  UpdateSourceModeRequest,
  UploadPreviewRequest,
  UploadPreviewResponse,
  WorkspaceResponse,
} from "./types";

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

const API_BASE = "/api/v1";

// Token sesi disimpan eksklusif di memori proses agar tidak bocor ke storage peramban.
let sessionToken: string | null = null;
const pendingKeys = new Map<string, string>();
const inFlight = new Set<string>();

export function setAuthToken(token: string | null): void {
  sessionToken = token;
  if (!token) {
    pendingKeys.clear();
  }
}

export function getAuthToken(): string | null {
  return sessionToken;
}

export function clearIdempotencyKey(actionSlot: string): void {
  pendingKeys.delete(actionSlot);
}

function getOrCreateIdempotencyKey(actionSlot: string): string {
  const existing = pendingKeys.get(actionSlot);
  if (existing) return existing;
  const fresh =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `vf-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  pendingKeys.set(actionSlot, fresh);
  return fresh;
}

function fallbackErrorMessage(status: number): string {
  if (status === 401) return "Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.";
  if (status === 403) return "Anda tidak memiliki izin untuk mengakses tindakan ini.";
  if (status === 404) return "Data yang diminta tidak ditemukan.";
  if (status === 409) return "Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.";
  if (status === 422) return "Masukan belum memenuhi ketentuan validasi atau masih tertahan.";
  if (status === 503) return "Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.";
  return `Permintaan gagal dengan kode status ${status}.`;
}

async function requestJson<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT";
    body?: unknown;
    auth?: boolean;
    idempotencySlot?: string;
    lockKey?: string;
  } = {},
): Promise<T> {
  const { method = "GET", body, auth = true, idempotencySlot, lockKey } = options;

  if (lockKey) {
    if (inFlight.has(lockKey)) {
      throw new ApiError(409, "Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");
    }
    inFlight.add(lockKey);
  }

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    if (auth && sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }
    if (idempotencySlot) {
      headers["Idempotency-Key"] = getOrCreateIdempotencyKey(idempotencySlot);
    }

    let response: Response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError(0, "Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.");
    }

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const detail =
        payload && typeof payload === "object" && "detail" in payload && typeof (payload as { detail: unknown }).detail === "string"
          ? (payload as { detail: string }).detail
          : fallbackErrorMessage(response.status);
      // Hapus kunci idempotency bila ditolak permanen (bukan 503 / gangguan jaringan)
      if (idempotencySlot && response.status !== 503 && response.status < 500) {
        pendingKeys.delete(idempotencySlot);
      }
      throw new ApiError(response.status, detail);
    }

    if (idempotencySlot) {
      pendingKeys.delete(idempotencySlot);
    }
    return payload as T;
  } finally {
    if (lockKey) {
      inFlight.delete(lockKey);
    }
  }
}

function workBase(company: string, entity: string, cycle: Cycle, period: string): string {
  return `/work/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/${encodeURIComponent(cycle)}/${encodeURIComponent(period)}`;
}

export const api = {
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const res = await requestJson<LoginResponse>("/auth/login", {
      method: "POST",
      body: payload,
      auth: false,
      lockKey: "auth:login",
    });
    setAuthToken(res.access_token);
    return res;
  },

  async logout(): Promise<LogoutResponse> {
    try {
      return await requestJson<LogoutResponse>("/auth/logout", {
        method: "POST",
        lockKey: "auth:logout",
      });
    } finally {
      setAuthToken(null);
    }
  },

  getSession(): Promise<SessionResponse> {
    return requestJson<SessionResponse>("/session");
  },

  getMonitoringOverview(
    company: string,
    entity: string,
    params?: { start_date?: string; end_date?: string },
  ): Promise<MonitoringOverviewResponse> {
    const qs = new URLSearchParams();
    if (params?.start_date) qs.set("start_date", params.start_date);
    if (params?.end_date) qs.set("end_date", params.end_date);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<MonitoringOverviewResponse>(
      `/monitoring/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/overview${suffix}`,
    );
  },

  getMonitoringPayables(
    company: string,
    entity: string,
    params?: { status?: PayablesStatusFilter; search?: string },
  ): Promise<MonitoringPayablesResponse> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.search) qs.set("search", params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<MonitoringPayablesResponse>(
      `/monitoring/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/payables${suffix}`,
    );
  },

  getWorkspace(company: string, entity: string, cycle: Cycle, period: string): Promise<WorkspaceResponse> {
    return requestJson<WorkspaceResponse>(workBase(company, entity, cycle, period));
  },

  saveDraft(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    payload: SaveDraftRequest,
  ): Promise<RevisionResponse> {
    return requestJson<RevisionResponse>(`${workBase(company, entity, cycle, period)}/draft`, {
      method: "PUT",
      body: payload,
      lockKey: "work:draft",
    });
  },

  approveCorrections(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    payload: ApproveRequest,
  ): Promise<ApproveResponse> {
    const slot = `approve:${company}:${entity}:${cycle}:${period}:${payload.expected_revision}`;
    return requestJson<ApproveResponse>(`${workBase(company, entity, cycle, period)}/approve`, {
      method: "POST",
      body: payload,
      idempotencySlot: slot,
      lockKey: "work:approve",
    });
  },

  simulate(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    payload: SimulationRequest,
  ): Promise<SimulationResponse> {
    return requestJson<SimulationResponse>(`${workBase(company, entity, cycle, period)}/simulate`, {
      method: "POST",
      body: payload,
      lockKey: "work:simulate",
    });
  },

  analyzeFindings(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    section?: SectionKey | null,
  ): Promise<AnalyzeFindingsResponse> {
    const body: AnalyzeFindingsRequest = section ? { section } : {};
    return requestJson<AnalyzeFindingsResponse>(`${workBase(company, entity, cycle, period)}/analyze-findings`, {
      method: "POST",
      body,
      lockKey: section ? `work:analyze:${section}` : "work:analyze:all",
    });
  },

  runChecks(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    payload: RunRequest,
  ): Promise<RunResponse> {
    const slot = `run:${company}:${entity}:${cycle}:${period}:${payload.expected_revision}:${payload.pdf}`;
    return requestJson<RunResponse>(`${workBase(company, entity, cycle, period)}/runs`, {
      method: "POST",
      body: payload,
      idempotencySlot: slot,
      lockKey: "work:run",
    });
  },

  publish(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    payload: PublishRequest,
  ): Promise<PublishResponse> {
    const slot = `publish:${company}:${entity}:${cycle}:${period}:${payload.run_id}`;
    return requestJson<PublishResponse>(`${workBase(company, entity, cycle, period)}/publish`, {
      method: "POST",
      body: payload,
      idempotencySlot: slot,
      lockKey: "work:publish",
    });
  },

  getPublication(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    pubId: string,
  ): Promise<PublicationDetailResponse> {
    return requestJson<PublicationDetailResponse>(
      `${workBase(company, entity, cycle, period)}/publications/${encodeURIComponent(pubId)}`,
    );
  },

  getPlanning(
    company: string,
    entity: string,
    params?: {
      fiscal_year?: number;
      cutoff_period?: string;
      plan_mode?: PlanMode;
      cadence?: PlanCadence;
    },
  ): Promise<PlanningWorkspaceResponse> {
    const qs = new URLSearchParams();
    if (params?.fiscal_year) qs.set("fiscal_year", String(params.fiscal_year));
    if (params?.cutoff_period) qs.set("cutoff_period", params.cutoff_period);
    if (params?.plan_mode) qs.set("plan_mode", params.plan_mode);
    if (params?.cadence) qs.set("cadence", params.cadence);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<PlanningWorkspaceResponse>(
      `/planning/${encodeURIComponent(company)}/${encodeURIComponent(entity)}${suffix}`,
    );
  },

  savePlanningScenario(
    company: string,
    entity: string,
    scenarioKey: string,
    payload: SavePlanningScenarioRequest,
  ): Promise<SavePlanningScenarioResponse> {
    return requestJson<SavePlanningScenarioResponse>(
      `/planning/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/scenarios/${encodeURIComponent(scenarioKey)}`,
      {
        method: "PUT",
        body: payload,
        lockKey: `planning:save:${scenarioKey}`,
      },
    );
  },

  autoFillPlanningScenario(
    company: string,
    entity: string,
    scenarioKey: string,
    payload: AutoFillScenarioRequest,
  ): Promise<AutoFillScenarioResponse> {
    return requestJson<AutoFillScenarioResponse>(
      `/planning/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/scenarios/${encodeURIComponent(scenarioKey)}/auto-fill`,
      {
        method: "POST",
        body: payload,
        lockKey: `planning:autofill:${scenarioKey}`,
      },
    );
  },

  commitPlanningScenario(
    company: string,
    entity: string,
    scenarioKey: string,
    payload: CommitPlanningRequest,
  ): Promise<CommitPlanningResponse> {
    const slot = `planning:commit:${company}:${entity}:${payload.fiscal_year}:${payload.basis_type}:${scenarioKey}`;
    return requestJson<CommitPlanningResponse>(
      `/planning/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/scenarios/${encodeURIComponent(scenarioKey)}/commit`,
      {
        method: "POST",
        body: payload,
        idempotencySlot: slot,
        lockKey: `planning:commit:${scenarioKey}`,
      },
    );
  },

  getSources(company: string, entity: string): Promise<SourceStatusResponse> {
    return requestJson<SourceStatusResponse>(
      `/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}`,
    );
  },

  updateSourceMode(
    company: string,
    entity: string,
    payload: UpdateSourceModeRequest,
  ): Promise<SourceStatusResponse> {
    return requestJson<SourceStatusResponse>(
      `/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/mode`,
      {
        method: "PUT",
        body: payload,
        lockKey: "sources:mode",
      },
    );
  },

  uploadSourcePreview(
    company: string,
    entity: string,
    payload: UploadPreviewRequest,
  ): Promise<UploadPreviewResponse> {
    return requestJson<UploadPreviewResponse>(
      `/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/upload-preview`,
      {
        method: "POST",
        body: payload,
        lockKey: "sources:preview",
      },
    );
  },

  commitSourceUpload(
    company: string,
    entity: string,
    batchId: string,
    payload?: CommitUploadRequest,
  ): Promise<CommitUploadResponse> {
    const slot = `sources:commit:${company}:${entity}:${batchId}`;
    return requestJson<CommitUploadResponse>(
      `/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/upload-commit/${encodeURIComponent(batchId)}`,
      {
        method: "POST",
        body: payload ?? { allow_partial: false },
        idempotencySlot: slot,
        lockKey: `sources:commit:${batchId}`,
      },
    );
  },

  syncErpSource(
    company: string,
    entity: string,
    payload: ErpSyncRequest,
  ): Promise<ErpSyncResponse> {
    return requestJson<ErpSyncResponse>(
      `/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/erp-sync`,
      {
        method: "POST",
        body: payload,
        lockKey: "sources:erp-sync",
      },
    );
  },
};
