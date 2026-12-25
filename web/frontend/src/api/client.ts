import type {
  AccountDrilldownResponse,
  AdminAuditLogsResponse,
  AdminBotStatusResponse,
  AdminCreateLlmProfileRequest,
  AdminEntityItem,
  AdminLlmConfigRequest,
  AdminLlmConfigResponse,
  AdminLlmProfileItem,
  AdminLlmProfilesResponse,
  AdminLlmProfileTestResponse,
  AdminLlmTestRequest,
  AdminLlmTestResponse,
  AdminLlmTracesResponse,
  AdminSchedulerResponse,
  AdminSchedulerRunNowRequest,
  AdminSchedulerRunNowResponse,
  AdminSchedulerSettingsRequest,
  AdminScopeGrantInput,
  AdminUpdateEntityRequest,
  AdminUpdateLlmProfileRequest,
  AdminUserItem,
  AdminUserWaBindingResponse,
  AdminUserWaUnbindResponse,
  AdminWhatsappBindingRequest,
  AdminWhatsappPreferencesRequest,
  AdminWhatsappTestResponse,
  AlertEvaluateRequest,
  AlertEvaluateResponse,
  AlertRulesCloneResponse,
  AlertRulesResponse,
  AlertRulesUpdateRequest,
  AnalyzeFindingsRequest,
  AnalyzeFindingsResponse,
  AnomalyInvestigationRequest,
  AnomalyInvestigationResponse,
  ApprovalDecisionRequest,
  ApprovalDecisionResponse,
  ApprovalPendingListResponse,
  ApprovalSubmitRequest,
  ApprovalSubmitResponse,
  ApproveRequest,
  ApproveResponse,
  AssistantChatRequest,
  AssistantChatResponse,
  AssistantResetThreadResponse,
  AutoFillScenarioRequest,
  AutoFillScenarioResponse,
  BotInvoiceDraftItem,
  CloseChecklistResponse,
  CommitPlanningRequest,
  CommitPlanningResponse,
  CommitUploadRequest,
  CommitUploadResponse,
  CompanyContextCategory,
  CompanyContextDeleteResponse,
  CompanyContextEntryCreateRequest,
  CompanyContextEntryResponse,
  CompanyContextEntryUpdateRequest,
  CompanyContextListResponse,
  ContextSummaryResponse,
  Cycle,
  DemoStatusResponse,
  EntityContextNoteCreateRequest,
  EntityContextNoteDeleteResponse,
  EntityContextNoteResponse,
  EntityContextNotesListResponse,
  EntityContextNoteUpdateRequest,
  ErpSyncRequest,
  ErpSyncResponse,
  KnowledgeDocCreateRequest,
  KnowledgeDocCreateResponse,
  KnowledgeDocDeleteResponse,
  KnowledgeDocListResponse,
  LiveSourceSyncRequest,
  LiveSourceSyncResponse,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  MonitoringArAgingResponse,
  MonitoringBankReconResponse,
  MonitoringInvoiceDraftsResponse,
  MonitoringOverviewResponse,
  MonitoringPayablesResponse,
  NotificationActionRequest,
  NotificationActionResponse,
  NotificationListResponse,
  OnboardingBootstrapRequest,
  OnboardingStatusResponse,
  PayablesStatusFilter,
  ReportingScope,
  PlanCadence,
  PlanMode,
  PlanningWorkspaceResponse,
  PublicationDetailResponse,
  PublicationWaNotifyRequest,
  PublicationWaNotifyResponse,
  PublishRequest,
  PublishResponse,
  RevisionResponse,
  RunRequest,
  RunResponse,
  SaveDraftRequest,
  SavePlanningScenarioRequest,
  SavePlanningScenarioResponse,
  SectionKey,
  SemanticMetricsResponse,
  SessionResponse,
  SimulationRequest,
  SimulationResponse,
  SourceStatusResponse,
  TrendsEarningsSupplementResponse,
  TrendsQueryParams,
  UpdateSourceModeRequest,
  UploadPreviewRequest,
  UploadPreviewResponse,
  WhatsappBindingRequest,
  WhatsappBindingResponse,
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
  if (status === 429) return "Permintaan sebelumnya masih diproses. Mohon tunggu hingga selesai.";
  if (status === 503) return "Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.";
  return `Permintaan gagal dengan kode status ${status}.`;
}

async function requestJson<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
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

function buildTrendsQuery(params: TrendsQueryParams): string {
  const qs = new URLSearchParams();
  qs.set("company_id", params.company_id);
  qs.set("entity_id", params.entity_id);
  qs.set("cycle", params.cycle);
  if (params.period_id) qs.set("period_id", params.period_id);
  qs.set("range_months", String(params.range_months ?? 6));
  qs.set("metric", params.metric ?? "revenue");
  qs.set("bridge_mode", params.bridge_mode ?? "span");
  return qs.toString();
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

  syncLiveSource(
    company: string,
    entity: string,
    payload?: LiveSourceSyncRequest,
  ): Promise<LiveSourceSyncResponse> {
    return requestJson<LiveSourceSyncResponse>(
      `/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/live-sync`,
      {
        method: "POST",
        body: payload ?? {},
        lockKey: "sources:live-sync",
      },
    );
  },

  getMonitoringInvoiceDrafts(
    company: string,
    entity: string,
    status: "all" | "pending_review" | "approved" | "rejected" = "all",
  ): Promise<MonitoringInvoiceDraftsResponse> {
    const qs = status === "all" ? "" : `?status=${encodeURIComponent(status)}`;
    return requestJson<MonitoringInvoiceDraftsResponse>(
      `/monitoring/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/invoice-drafts${qs}`,
    );
  },

  decideMonitoringInvoiceDraft(
    company: string,
    entity: string,
    draftId: string,
    payload: { action: "approve" | "reject"; note?: string },
  ): Promise<{ draft: BotInvoiceDraftItem }> {
    return requestJson<{ draft: BotInvoiceDraftItem }>(
      `/monitoring/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/invoice-drafts/${encodeURIComponent(draftId)}/decision`,
      {
        method: "POST",
        body: { action: payload.action, note: payload.note ?? "" },
        lockKey: `mon:draft:${draftId}`,
      },
    );
  },

  notifyPublicationWa(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    pubId: string,
    payload: PublicationWaNotifyRequest,
  ): Promise<PublicationWaNotifyResponse> {
    return requestJson<PublicationWaNotifyResponse>(
      `${workBase(company, entity, cycle, period)}/publications/${encodeURIComponent(pubId)}/notify-wa`,
      {
        method: "POST",
        body: payload,
        lockKey: `pub:wa:${pubId}`,
      },
    );
  },

  getDemoStatus(): Promise<DemoStatusResponse> {
    return requestJson<DemoStatusResponse>("/auth/demo-status", { auth: false });
  },

  getOnboardingStatus(): Promise<OnboardingStatusResponse> {
    return requestJson<OnboardingStatusResponse>("/onboarding/status", { auth: false });
  },

  async bootstrapOnboarding(payload: OnboardingBootstrapRequest): Promise<LoginResponse> {
    const res = await requestJson<LoginResponse>("/onboarding/bootstrap", {
      method: "POST",
      body: payload,
      auth: false,
      lockKey: "onboarding:bootstrap",
    });
    setAuthToken(res.access_token);
    return res;
  },

  async demoLogin(role: "cfo" | "analyst"): Promise<LoginResponse> {
    const res = await requestJson<LoginResponse>("/auth/demo-login", {
      method: "POST",
      body: { role },
      auth: false,
      lockKey: "auth:demo-login",
    });
    setAuthToken(res.access_token);
    return res;
  },

  getAdminUsers(params?: { q?: string; status?: "all" | "active" | "inactive"; entity_id?: string }): Promise<{ company_id: string; users: AdminUserItem[] }> {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.status && params.status !== "all") qs.set("status", params.status);
    if (params?.entity_id && params.entity_id !== "all") qs.set("entity_id", params.entity_id);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<{ company_id: string; users: AdminUserItem[] }>(`/admin/users${suffix}`);
  },

  deleteAdminUser(userId: string): Promise<{ deleted: boolean; user_id: string; username: string }> {
    return requestJson<{ deleted: boolean; user_id: string; username: string }>(
      `/admin/users/${encodeURIComponent(userId)}`,
      {
        method: "DELETE",
        lockKey: `admin:del-user:${userId}`,
      },
    );
  },

  createAdminUser(payload: {
    username: string;
    full_name: string;
    password: string;
    scopes: AdminScopeGrantInput[];
  }): Promise<{ user: AdminUserItem }> {
    return requestJson<{ user: AdminUserItem }>("/admin/users", {
      method: "POST",
      body: payload,
      lockKey: "admin:create-user",
    });
  },

  updateAdminUser(
    userId: string,
    payload: {
      full_name?: string;
      password?: string;
      is_active?: boolean;
      scopes?: AdminScopeGrantInput[];
    },
  ): Promise<{ user: AdminUserItem }> {
    return requestJson<{ user: AdminUserItem }>(`/admin/users/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      body: payload,
      lockKey: `admin:upd-user:${userId}`,
    });
  },

  bindAdminUserWhatsapp(
    userId: string,
    payload: AdminWhatsappBindingRequest,
  ): Promise<AdminUserWaBindingResponse> {
    return requestJson<AdminUserWaBindingResponse>(
      `/admin/users/${encodeURIComponent(userId)}/whatsapp-binding`,
      {
        method: "PUT",
        body: payload,
        lockKey: `admin:wa-bind:${userId}`,
      },
    );
  },

  updateAdminUserWhatsappPreferences(
    userId: string,
    payload: AdminWhatsappPreferencesRequest,
  ): Promise<AdminUserWaBindingResponse> {
    return requestJson<AdminUserWaBindingResponse>(
      `/admin/users/${encodeURIComponent(userId)}/whatsapp-preferences`,
      {
        method: "PATCH",
        body: payload,
        lockKey: `admin:wa-prefs:${userId}`,
      },
    );
  },

  unbindAdminUserWhatsapp(userId: string): Promise<AdminUserWaUnbindResponse> {
    return requestJson<AdminUserWaUnbindResponse>(
      `/admin/users/${encodeURIComponent(userId)}/whatsapp-binding`,
      {
        method: "DELETE",
        lockKey: `admin:wa-unbind:${userId}`,
      },
    );
  },

  testAdminUserWhatsapp(userId: string, note?: string): Promise<AdminWhatsappTestResponse> {
    return requestJson<AdminWhatsappTestResponse>(
      `/admin/users/${encodeURIComponent(userId)}/whatsapp-test`,
      {
        method: "POST",
        body: note ? { note } : {},
        lockKey: `admin:wa-test:${userId}`,
      },
    );
  },

  getAdminEntities(params?: { q?: string; level?: "all" | "unit" | "branch"; status?: "all" | "active" | "archived" }): Promise<{ company_id: string; entities: AdminEntityItem[] }> {
    const qs = new URLSearchParams();
    if (params?.q) qs.set("q", params.q);
    if (params?.level && params.level !== "all") qs.set("level", params.level);
    if (params?.status && params.status !== "all") qs.set("status", params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<{ company_id: string; entities: AdminEntityItem[] }>(`/admin/entities${suffix}`);
  },

  updateAdminEntity(entityId: string, payload: AdminUpdateEntityRequest): Promise<{ entity: AdminEntityItem }> {
    return requestJson<{ entity: AdminEntityItem }>(`/admin/entities/${encodeURIComponent(entityId)}`, {
      method: "PATCH",
      body: payload,
      lockKey: `admin:upd-entity:${entityId}`,
    });
  },

  deleteAdminEntity(entityId: string): Promise<{ deleted: boolean; entity_id: string; entity_name: string }> {
    return requestJson<{ deleted: boolean; entity_id: string; entity_name: string }>(
      `/admin/entities/${encodeURIComponent(entityId)}`,
      {
        method: "DELETE",
        lockKey: `admin:del-entity:${entityId}`,
      },
    );
  },

  upsertAdminEntity(payload: {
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
  }): Promise<{ entity: AdminEntityItem }> {
    return requestJson<{ entity: AdminEntityItem }>("/admin/entities", {
      method: "POST",
      body: payload,
      lockKey: `admin:entity:${payload.entity_id}`,
    });
  },

  startErpOAuth(
    company: string,
    entity: string,
    provider: "accurate_online" | "mekari_jurnal",
    mode: "live" | "sandbox",
  ): Promise<{ provider: string; mode: string; state: string; authorize_url: string | null; message: string }> {
    return requestJson(`/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/oauth/${provider}/start`, {
      method: "POST",
      body: { mode },
      lockKey: `oauth:start:${provider}`,
    });
  },

  completeErpOAuth(
    company: string,
    entity: string,
    provider: "accurate_online" | "mekari_jurnal",
    stateToken: string,
    code = "sandbox-code",
  ): Promise<{ connected: boolean; mode: string; message: string }> {
    return requestJson(`/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/oauth/${provider}/complete`, {
      method: "POST",
      body: { state: stateToken, code },
      lockKey: `oauth:complete:${provider}`,
    });
  },

  disconnectErpOAuth(
    company: string,
    entity: string,
    provider: "accurate_online" | "mekari_jurnal",
  ): Promise<{ provider: string; disconnected: boolean }> {
    return requestJson(`/sources/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/oauth/${provider}`, {
      method: "DELETE",
      lockKey: `oauth:del:${provider}`,
    });
  },

  getMonitoringAr(company: string, entity: string, search = ""): Promise<MonitoringArAgingResponse> {
    const qs = search ? `?search=${encodeURIComponent(search)}` : "";
    return requestJson<MonitoringArAgingResponse>(
      `/monitoring/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/ar${qs}`,
    );
  },

  importBankStatements(
    company: string,
    entity: string,
    payload: { source_format: "auto" | "csv" | "mt940"; content_text: string },
  ): Promise<{ source_format: string; inserted_count: number; skipped_duplicate_count: number; auto_matched_count: number }> {
    return requestJson(`/monitoring/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/bank-statements/import`, {
      method: "POST",
      body: payload,
      lockKey: "mon:bank-import",
    });
  },

  getBankRecon(company: string, entity: string): Promise<MonitoringBankReconResponse> {
    return requestJson<MonitoringBankReconResponse>(
      `/monitoring/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/bank-recon`,
    );
  },

  confirmBankMatch(
    company: string,
    entity: string,
    payload: { statement_line_id: string; target_type: "ar" | "ap" | "manual"; target_ref: string; status: "confirmed" | "unmatched" },
  ): Promise<{ statement_line_id: string; status: string }> {
    return requestJson(`/monitoring/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/bank-recon/match`, {
      method: "POST",
      body: payload,
      lockKey: `mon:bank-match:${payload.statement_line_id}`,
    });
  },

  getAccountDrilldown(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    accountKey: string,
  ): Promise<AccountDrilldownResponse> {
    return requestJson<AccountDrilldownResponse>(
      `${workBase(company, entity, cycle, period)}/drilldown?account_key=${encodeURIComponent(accountKey)}`,
    );
  },

  getCloseChecklist(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
  ): Promise<CloseChecklistResponse> {
    return requestJson<CloseChecklistResponse>(
      `${workBase(company, entity, cycle, period)}/close-checklist`,
    );
  },

  updateCloseChecklistStep(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    targetEntity: string,
    stepKey: string,
    payload: { status: "pending" | "done" | "blocked"; note?: string },
  ): Promise<CloseChecklistResponse> {
    return requestJson<CloseChecklistResponse>(
      `${workBase(company, entity, cycle, period)}/close-checklist/${encodeURIComponent(targetEntity)}/${encodeURIComponent(stepKey)}`,
      {
        method: "PUT",
        body: { status: payload.status, note: payload.note ?? "" },
        lockKey: `close:${targetEntity}:${stepKey}`,
      },
    );
  },

  async downloadPublicationXlsx(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    pubId: string,
    filename: string,
  ): Promise<void> {
    const headers: Record<string, string> = {};
    if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
    const resp = await fetch(
      `${API_BASE}${workBase(company, entity, cycle, period)}/publications/${encodeURIComponent(pubId)}/export.xlsx`,
      { headers },
    );
    if (!resp.ok) {
      throw new ApiError(resp.status, "Gagal mengunduh berkas Excel laporan resmi.");
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  getNotifications(
    company: string,
    entity: string,
    params?: { status?: string; category?: string },
  ): Promise<NotificationListResponse> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set("status", params.status);
    if (params?.category) qs.set("category", params.category);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return requestJson<NotificationListResponse>(
      `/notifications/${encodeURIComponent(company)}/${encodeURIComponent(entity)}${suffix}`,
    );
  },

  actOnNotification(
    company: string,
    entity: string,
    notificationId: string,
    payload: NotificationActionRequest,
  ): Promise<NotificationActionResponse> {
    return requestJson<NotificationActionResponse>(
      `/notifications/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/${encodeURIComponent(notificationId)}`,
      {
        method: "PATCH",
        body: payload,
        lockKey: `notif:act:${notificationId}`,
      },
    );
  },

  getAlertRules(company: string, entity: string): Promise<AlertRulesResponse> {
    return requestJson<AlertRulesResponse>(
      `/alerts/rules/${encodeURIComponent(company)}/${encodeURIComponent(entity)}`,
    );
  },

  updateAlertRules(
    company: string,
    entity: string,
    payload: AlertRulesUpdateRequest,
  ): Promise<AlertRulesResponse> {
    return requestJson<AlertRulesResponse>(
      `/alerts/rules/${encodeURIComponent(company)}/${encodeURIComponent(entity)}`,
      {
        method: "PUT",
        body: payload,
        lockKey: "alerts:rules:put",
      },
    );
  },

  resetAlertRules(company: string, entity: string): Promise<AlertRulesResponse> {
    return requestJson<AlertRulesResponse>(
      `/alerts/rules/${encodeURIComponent(company)}/${encodeURIComponent(entity)}`,
      {
        method: "DELETE",
        lockKey: `alerts:rules:reset:${entity}`,
      },
    );
  },

  cloneAlertRules(
    company: string,
    entity: string,
    targetEntityIds: string[],
  ): Promise<AlertRulesCloneResponse> {
    return requestJson<AlertRulesCloneResponse>(
      `/alerts/rules/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/clone`,
      {
        method: "POST",
        body: { target_entity_ids: targetEntityIds },
        lockKey: `alerts:rules:clone:${entity}`,
      },
    );
  },

  evaluateAlerts(
    company: string,
    entity: string,
    payload?: AlertEvaluateRequest,
  ): Promise<AlertEvaluateResponse> {
    return requestJson<AlertEvaluateResponse>(
      `/alerts/evaluate/${encodeURIComponent(company)}/${encodeURIComponent(entity)}`,
      {
        method: "POST",
        body: payload ?? {},
        lockKey: "alerts:evaluate",
      },
    );
  },

  bindWhatsapp(payload: WhatsappBindingRequest): Promise<WhatsappBindingResponse> {
    return requestJson<WhatsappBindingResponse>("/auth/me/whatsapp-binding", {
      method: "PUT",
      body: payload,
      lockKey: "auth:wa-bind",
    });
  },

  unbindWhatsapp(): Promise<WhatsappBindingResponse> {
    return requestJson<WhatsappBindingResponse>("/auth/me/whatsapp-binding", {
      method: "DELETE",
      lockKey: "auth:wa-unbind",
    });
  },

  getContextSummary(
    company: string,
    entity: string,
    cycle: Cycle,
    period: string,
    sectionKey?: SectionKey,
  ): Promise<ContextSummaryResponse> {
    const qs = sectionKey ? `?section_key=${encodeURIComponent(sectionKey)}` : "";
    return requestJson<ContextSummaryResponse>(
      `${workBase(company, entity, cycle, period)}/context-summary${qs}`,
    );
  },

  getAdminLlmConfig(): Promise<AdminLlmConfigResponse> {
    return requestJson<AdminLlmConfigResponse>("/admin/llm-config");
  },

  updateAdminLlmConfig(payload: AdminLlmConfigRequest): Promise<AdminLlmConfigResponse> {
    return requestJson<AdminLlmConfigResponse>("/admin/llm-config", {
      method: "PUT",
      body: payload,
      lockKey: "admin:llm-save",
    });
  },

  testAdminLlmConfig(payload?: AdminLlmTestRequest): Promise<AdminLlmTestResponse> {
    return requestJson<AdminLlmTestResponse>("/admin/llm-config/test", {
      method: "POST",
      body: payload ?? {},
      lockKey: "admin:llm-test",
    });
  },

  getAdminScheduler(): Promise<AdminSchedulerResponse> {
    return requestJson<AdminSchedulerResponse>("/admin/scheduler");
  },

  updateAdminScheduler(payload: AdminSchedulerSettingsRequest): Promise<AdminSchedulerResponse> {
    return requestJson<AdminSchedulerResponse>("/admin/scheduler", {
      method: "PUT",
      body: payload,
      lockKey: "admin:scheduler:put",
    });
  },

  runAdminSchedulerNow(payload: AdminSchedulerRunNowRequest): Promise<AdminSchedulerRunNowResponse> {
    return requestJson<AdminSchedulerRunNowResponse>("/admin/scheduler/run-now", {
      method: "POST",
      body: payload,
      lockKey: `admin:scheduler:run:${payload.job_type}`,
    });
  },

  getAdminBotStatus(): Promise<AdminBotStatusResponse> {
    return requestJson<AdminBotStatusResponse>("/admin/bot-status");
  },

  getAdminLlmProfiles(): Promise<AdminLlmProfilesResponse> {
    return requestJson<AdminLlmProfilesResponse>("/admin/llm-profiles");
  },

  createAdminLlmProfile(payload: AdminCreateLlmProfileRequest): Promise<{ profile: AdminLlmProfileItem }> {
    return requestJson<{ profile: AdminLlmProfileItem }>("/admin/llm-profiles", {
      method: "POST",
      body: payload,
      lockKey: "admin:llm-profile:create",
    });
  },

  updateAdminLlmProfile(
    profileId: string,
    payload: AdminUpdateLlmProfileRequest,
  ): Promise<{ profile: AdminLlmProfileItem }> {
    return requestJson<{ profile: AdminLlmProfileItem }>(
      `/admin/llm-profiles/${encodeURIComponent(profileId)}`,
      {
        method: "PATCH",
        body: payload,
        lockKey: `admin:llm-profile:upd:${profileId}`,
      },
    );
  },

  deleteAdminLlmProfile(profileId: string): Promise<{ deleted: boolean; profile_id: string }> {
    return requestJson<{ deleted: boolean; profile_id: string }>(
      `/admin/llm-profiles/${encodeURIComponent(profileId)}`,
      {
        method: "DELETE",
        lockKey: `admin:llm-profile:del:${profileId}`,
      },
    );
  },

  testAdminLlmProfile(profileId: string): Promise<AdminLlmProfileTestResponse> {
    return requestJson<AdminLlmProfileTestResponse>(
      `/admin/llm-profiles/${encodeURIComponent(profileId)}/test`,
      {
        method: "POST",
        body: {},
        lockKey: `admin:llm-profile:test:${profileId}`,
      },
    );
  },

  resetAdminLlmProfilesDeterministic(): Promise<AdminLlmProfilesResponse> {
    return requestJson<AdminLlmProfilesResponse>("/admin/llm-profiles/reset-deterministic", {
      method: "POST",
      body: {},
      lockKey: "admin:llm-profile:reset",
    });
  },

  getAdminAuditLogs(limit = 50): Promise<AdminAuditLogsResponse> {
    return requestJson<AdminAuditLogsResponse>(`/admin/audit-logs?limit=${encodeURIComponent(String(limit))}`);
  },

  sendAssistantChat(payload: AssistantChatRequest): Promise<AssistantChatResponse> {
    return requestJson<AssistantChatResponse>("/assistant/chat", {
      method: "POST",
      body: payload,
    });
  },

  resetAssistantThread(): Promise<AssistantResetThreadResponse> {
    return requestJson<AssistantResetThreadResponse>("/assistant/thread/reset", {
      method: "POST",
      body: {},
      lockKey: "assistant:reset",
    });
  },

  runAnomalyInvestigation(payload: AnomalyInvestigationRequest): Promise<AnomalyInvestigationResponse> {
    return requestJson<AnomalyInvestigationResponse>("/analysis/investigate", {
      method: "POST",
      body: payload,
    });
  },

  listAdminContext(params?: { category?: CompanyContextCategory; include_inactive?: boolean }): Promise<CompanyContextListResponse> {
    const q = new URLSearchParams();
    if (params?.category) q.set("category", params.category);
    if (params?.include_inactive !== undefined) q.set("include_inactive", String(params.include_inactive));
    const qs = q.toString();
    return requestJson<CompanyContextListResponse>(`/admin/context${qs ? `?${qs}` : ""}`);
  },

  createAdminContext(payload: CompanyContextEntryCreateRequest): Promise<CompanyContextEntryResponse> {
    return requestJson<CompanyContextEntryResponse>("/admin/context", {
      method: "POST",
      body: payload,
      lockKey: "admin:context:create",
    });
  },

  updateAdminContext(
    entryId: string,
    payload: CompanyContextEntryUpdateRequest,
  ): Promise<CompanyContextEntryResponse> {
    return requestJson<CompanyContextEntryResponse>(`/admin/context/${encodeURIComponent(entryId)}`, {
      method: "PUT",
      body: payload,
      lockKey: `admin:context:upd:${entryId}`,
    });
  },

  deleteAdminContext(entryId: string): Promise<CompanyContextDeleteResponse> {
    return requestJson<CompanyContextDeleteResponse>(`/admin/context/${encodeURIComponent(entryId)}`, {
      method: "DELETE",
      lockKey: `admin:context:del:${entryId}`,
    });
  },

  listAdminLlmTraces(limit = 50): Promise<AdminLlmTracesResponse> {
    return requestJson<AdminLlmTracesResponse>(`/admin/llm-traces?limit=${encodeURIComponent(String(limit))}`);
  },

  listEntityContextNotes(
    company: string,
    entity: string,
    params?: { period_id?: string; include_inactive?: boolean },
  ): Promise<EntityContextNotesListResponse> {
    const q = new URLSearchParams();
    if (params?.period_id) q.set("period_id", params.period_id);
    if (params?.include_inactive !== undefined) q.set("include_inactive", String(params.include_inactive));
    const qs = q.toString();
    return requestJson<EntityContextNotesListResponse>(
      `/work/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/context-notes${qs ? `?${qs}` : ""}`,
    );
  },

  createEntityContextNote(
    company: string,
    entity: string,
    payload: EntityContextNoteCreateRequest,
  ): Promise<EntityContextNoteResponse> {
    return requestJson<EntityContextNoteResponse>(
      `/work/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/context-notes`,
      {
        method: "POST",
        body: payload,
        lockKey: `work:note:create:${entity}`,
      },
    );
  },

  updateEntityContextNote(
    company: string,
    entity: string,
    noteId: string,
    payload: EntityContextNoteUpdateRequest,
  ): Promise<EntityContextNoteResponse> {
    return requestJson<EntityContextNoteResponse>(
      `/work/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/context-notes/${encodeURIComponent(noteId)}`,
      {
        method: "PUT",
        body: payload,
        lockKey: `work:note:upd:${noteId}`,
      },
    );
  },

  deleteEntityContextNote(
    company: string,
    entity: string,
    noteId: string,
  ): Promise<EntityContextNoteDeleteResponse> {
    return requestJson<EntityContextNoteDeleteResponse>(
      `/work/${encodeURIComponent(company)}/${encodeURIComponent(entity)}/context-notes/${encodeURIComponent(noteId)}`,
      {
        method: "DELETE",
        lockKey: `work:note:del:${noteId}`,
      },
    );
  },

  submitApprovalTicket(payload: ApprovalSubmitRequest): Promise<ApprovalSubmitResponse> {
    const slot = `approval:submit:${payload.company_id}:${payload.entity_id}:${payload.cycle}:${payload.period_id}:${payload.action_type}:${payload.expected_revision}:${payload.run_id ?? ""}`;
    return requestJson<ApprovalSubmitResponse>("/approvals/submit", {
      method: "POST",
      body: payload,
      idempotencySlot: slot,
      lockKey: `approval:submit:${payload.action_type}`,
    });
  },

  listPendingApprovals(params?: {
    entity_id?: string;
    status?: string;
    limit?: number;
  }): Promise<ApprovalPendingListResponse> {
    const q = new URLSearchParams();
    q.set("entity_id", params?.entity_id ?? "");
    q.set("status", params?.status ?? "pending");
    q.set("limit", String(params?.limit ?? 50));
    return requestJson<ApprovalPendingListResponse>(`/approvals/pending?${q.toString()}`);
  },

  decideApprovalTicket(
    ticketCode: string,
    payload: ApprovalDecisionRequest,
  ): Promise<ApprovalDecisionResponse> {
    const slot = `approval:decide:${ticketCode}:${payload.decision}`;
    return requestJson<ApprovalDecisionResponse>(
      `/approvals/${encodeURIComponent(ticketCode)}/decision`,
      {
        method: "POST",
        body: payload,
        idempotencySlot: slot,
        lockKey: `approval:decide:${ticketCode}`,
      },
    );
  },

  listKnowledgeDocs(params?: {
    doc_type?: string;
    entity_id?: string;
    include_inactive?: boolean;
  }): Promise<KnowledgeDocListResponse> {
    const q = new URLSearchParams();
    q.set("doc_type", params?.doc_type ?? "");
    q.set("entity_id", params?.entity_id ?? "");
    q.set("include_inactive", params?.include_inactive ? "true" : "false");
    return requestJson<KnowledgeDocListResponse>(`/admin/knowledge-docs?${q.toString()}`);
  },

  createKnowledgeDoc(payload: KnowledgeDocCreateRequest): Promise<KnowledgeDocCreateResponse> {
    return requestJson<KnowledgeDocCreateResponse>("/admin/knowledge-docs", {
      method: "POST",
      body: payload,
      lockKey: "admin:knowledge:create",
    });
  },

  deleteKnowledgeDoc(docId: string): Promise<KnowledgeDocDeleteResponse> {
    return requestJson<KnowledgeDocDeleteResponse>(
      `/admin/knowledge-docs/${encodeURIComponent(docId)}`,
      {
        method: "DELETE",
        lockKey: `admin:knowledge:del:${docId}`,
      },
    );
  },

  listSemanticMetrics(): Promise<SemanticMetricsResponse> {
    return requestJson<SemanticMetricsResponse>("/admin/semantic-metrics");
  },

  getTrendsEarningsSupplement(params: TrendsQueryParams): Promise<TrendsEarningsSupplementResponse> {
    return requestJson<TrendsEarningsSupplementResponse>(
      `/trends/earnings-supplement?${buildTrendsQuery(params)}`,
    );
  },

  async downloadTrendsSupplementXlsx(params: TrendsQueryParams, filename: string): Promise<void> {
    const headers: Record<string, string> = {};
    if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
    const resp = await fetch(
      `${API_BASE}/trends/earnings-supplement.xlsx?${buildTrendsQuery(params)}`,
      { headers },
    );
    if (!resp.ok) {
      let detail = "Gagal mengunduh berkas Excel suplemen tren perubahan.";
      try {
        const errPayload = (await resp.json()) as { detail?: unknown };
        if (typeof errPayload?.detail === "string") detail = errPayload.detail;
      } catch {
        // Gunakan pesan bawaan bila respons gagal bukan JSON.
      }
      throw new ApiError(resp.status, detail);
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
