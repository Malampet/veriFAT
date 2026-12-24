import type {
  AdminCreateLlmProfileRequest,
  AdminEntityItem,
  AdminEntitySector,
  AdminLlmProfileItem,
  AdminSchedulerSettingsRequest,
  AdminScopeGrantInput,
  AdminUpdateEntityRequest,
  AdminUpdateLlmProfileRequest,
  AdminUserItem,
  AdminWaPreferences,
  AdminWhatsappPreferencesRequest,
  AlertChannel,
  AlertRuleItem,
  AlertRuleItemInput,
  AlertRuleKey,
  CompanyContextCategory,
  CompanyContextEntryCreateRequest,
  CompanyContextEntryUpdateRequest,
  KnowledgeDocCreateRequest,
  KnowledgeDocType,
  LlmProfileRole,
  LlmProviderKey,
  Permission,
  ReportingScope,
  SchedulerJobType,
  WaRecipientRoleProfile,
} from "../api/types";
import { TOOL_LABELS } from "../components/assistant_chatbox";
import { renderCardBlockSkeleton, renderTableRowsSkeleton } from "../components/skeleton";
import type {
  AdminAlertsSubTab,
  AdminDrawerState,
  AdminLlmSubTab,
  AdminModalState,
  AppState,
} from "../state";
import { esc, parseNumeric } from "../utils/format";

export interface AdminHandlers {
  onSelectAdminTab: (tab: "users" | "entities" | "llm" | "alerts") => void;
  onSelectAdminAlertsSubTab: (subTab: AdminAlertsSubTab) => void;
  onSelectAdminLlmSubTab: (subTab: AdminLlmSubTab) => void;
  onReloadAdminContext: () => Promise<void>;
  onStartEditAdminContext: (entryId: string | null) => void;
  onCreateAdminContext: (payload: CompanyContextEntryCreateRequest) => Promise<void>;
  onUpdateAdminContext: (entryId: string, payload: CompanyContextEntryUpdateRequest) => Promise<void>;
  onDeleteAdminContext: (entryId: string) => Promise<void>;
  onReloadAdminTraces: () => Promise<void>;
  onToggleTraceExpand: (traceId: string) => void;
  onReloadAdminKnowledge: () => Promise<void>;
  onCreateKnowledgeDoc: (payload: KnowledgeDocCreateRequest) => Promise<void>;
  onDeleteKnowledgeDoc: (docId: string) => Promise<void>;
  onReloadAdmin: () => Promise<void>;
  onFilterUsers: (patch: {
    q?: string;
    status?: "all" | "active" | "inactive";
    entity_id?: string;
  }) => void;
  onFilterEntities: (patch: {
    q?: string;
    level?: "all" | "unit" | "branch";
    status?: "all" | "active" | "archived";
  }) => void;
  onOpenDrawer: (drawer: AdminDrawerState, triggerId?: string) => void;
  onCloseDrawer: () => void;
  onOpenModal: (modal: AdminModalState, triggerId?: string) => void;
  onCloseModal: () => void;
  onCreateUser: (payload: {
    username: string;
    full_name: string;
    password: string;
    scopes: AdminScopeGrantInput[];
  }) => Promise<void>;
  onUpdateUser: (
    userId: string,
    payload: {
      full_name?: string;
      password?: string;
      is_active?: boolean;
      scopes?: AdminScopeGrantInput[];
    },
  ) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onCreateEntity: (payload: {
    entity_id: string;
    entity_name: string;
    sector: AdminEntitySector;
    min_cash_floor_days: number;
    entity_level: "unit" | "branch";
    parent_entity_id: string | null;
    reporting_scope: ReportingScope;
    wa_aliases: string[];
    erp_branch_code: string | null;
    is_active: boolean;
  }) => Promise<void>;
  onUpdateEntity: (entityId: string, payload: AdminUpdateEntityRequest) => Promise<void>;
  onDeleteEntity: (entityId: string) => Promise<void>;
  onCreateLlmProfile: (payload: AdminCreateLlmProfileRequest) => Promise<void>;
  onUpdateLlmProfile: (profileId: string, payload: AdminUpdateLlmProfileRequest) => Promise<void>;
  onDeleteLlmProfile: (profileId: string) => Promise<void>;
  onTestLlmProfile: (profileId: string) => Promise<void>;
  onResetLlmDeterministic: () => Promise<void>;
  onSelectAdminAlertEntity: (entityId: string) => Promise<void>;
  onSaveAlertRules: (entityId: string, rules: AlertRuleItemInput[]) => Promise<void>;
  onResetAlertRules: (entityId: string) => Promise<void>;
  onCloneAlertRules: (sourceEntityId: string, targetEntityIds: string[]) => Promise<void>;
  onBindAdminUserWa: (
    userId: string,
    whatsappE164: string,
    prefs?: AdminWhatsappPreferencesRequest,
  ) => Promise<void>;
  onUpdateAdminUserWaPrefs: (userId: string, prefs: AdminWhatsappPreferencesRequest) => Promise<void>;
  onUnbindAdminUserWa: (userId: string) => Promise<void>;
  onTestAdminUserWa: (userId: string) => Promise<void>;
  onSaveScheduler: (payload: AdminSchedulerSettingsRequest) => Promise<void>;
  onRunSchedulerNow: (jobType: SchedulerJobType, dryRun: boolean, entityId?: string | null) => Promise<void>;
  onToggleSchedulerDryRun: (dryRun: boolean) => void;
  onReloadScheduler: () => Promise<void>;
  onReloadBotStatus: () => Promise<void>;
}

const ALL_PERMS: Permission[] = ["read", "edit", "approve", "run", "publish"];
const PERM_LABELS: Record<Permission, string> = {
  read: "Baca",
  edit: "Ubah",
  approve: "Setuju",
  run: "Cek",
  publish: "Terbit",
};

const SECTOR_OPTIONS: Array<{ value: AdminEntitySector; label: string }> = [
  { value: "fnb_hospitality", label: "Kuliner & Hospitalitas" },
  { value: "retail_trading", label: "Ritel & Perdagangan" },
  { value: "services_b2b", label: "Jasa B2B" },
  { value: "logistics_distribution", label: "Logistik & Distribusi" },
  { value: "property_leasing", label: "Properti & Sewa" },
  { value: "manufacturing_light", label: "Manufaktur Ringan" },
  { value: "agriculture_processing", label: "Agribisnis & Pengolahan" },
  { value: "digital_commerce", label: "Niaga Digital" },
  { value: "healthcare_clinic", label: "Kesehatan & Klinik" },
  { value: "other_sector", label: "Sektor Lainnya" },
];

const SECTOR_LABEL_MAP = new Map<string, string>(SECTOR_OPTIONS.map((o) => [o.value, o.label]));

const LLM_ROLE_LABELS: Record<LlmProfileRole, string> = {
  primary: "Utama",
  fallback: "Cadangan",
  standby: "Siaga",
};

const PROVIDER_LABELS: Record<LlmProviderKey, string> = {
  gemini: "Gemini (AI Studio)",
  ollama: "Ollama Lokal",
  deterministic: "Mode Deterministik",
};

type WaDigestField =
  | "digest_daily_cash"
  | "digest_urgent_bills"
  | "digest_weekly_cash"
  | "digest_monthly_report";

const WA_PROFILE_OPTIONS: Array<{ value: WaRecipientRoleProfile; label: string }> = [
  { value: "auto", label: "Otomatis (sesuai hak akses)" },
  { value: "executive", label: "Direktur / Eksekutif (Ringkasan grup)" },
  { value: "unit_manager", label: "Manajer Unit (Unit dan cabang anak)" },
  { value: "branch_head", label: "Kepala Cabang (Fokus cabang)" },
];

const WA_PROFILE_SHORT: Record<WaRecipientRoleProfile, string> = {
  auto: "Otomatis",
  executive: "Eksekutif",
  unit_manager: "Manajer Unit",
  branch_head: "Kepala Cabang",
};

const WA_DIGEST_ITEMS: Array<{ key: string; field: WaDigestField; label: string; shortLabel: string }> = [
  { key: "daily_cash", field: "digest_daily_cash", label: "Kas Harian", shortLabel: "Kas Harian" },
  { key: "urgent_bills", field: "digest_urgent_bills", label: "Tagihan Jatuh Tempo & AP/AR", shortLabel: "Tagihan" },
  { key: "weekly_cash", field: "digest_weekly_cash", label: "Ringkasan Kas Mingguan", shortLabel: "Mingguan" },
  { key: "monthly_report", field: "digest_monthly_report", label: "Laporan Tutup Buku Bulanan", shortLabel: "Bulanan" },
];

const DEFAULT_ADMIN_RULES: AlertRuleItem[] = [
  {
    rule_key: "ap_due_urgent",
    label: "Utang Pemasok Jatuh Tempo (AP)",
    enabled: true,
    schedule_wib: "08:00",
    threshold_days: 7,
    threshold_pct: null,
    channels: ["web", "whatsapp"],
  },
  {
    rule_key: "ar_due_urgent",
    label: "Piutang Klien Jatuh Tempo (AR)",
    enabled: true,
    schedule_wib: "08:00",
    threshold_days: 7,
    threshold_pct: null,
    channels: ["web", "whatsapp"],
  },
  {
    rule_key: "cash_floor_warning",
    label: "Peringatan Batas Aman Kas 14 Hari",
    enabled: true,
    schedule_wib: "08:00",
    threshold_days: 14,
    threshold_pct: null,
    channels: ["web", "whatsapp"],
  },
  {
    rule_key: "spend_price_spike",
    label: "Lonjakan Biaya Operasional",
    enabled: true,
    schedule_wib: "17:30",
    threshold_days: null,
    threshold_pct: "5.00",
    channels: ["web", "whatsapp"],
  },
  {
    rule_key: "daily_digest",
    label: "Ringkasan Harian Kas dan Tagihan",
    enabled: true,
    schedule_wib: "17:30",
    threshold_days: null,
    threshold_pct: null,
    channels: ["web", "whatsapp"],
  },
];

const SCHED_DAY_OPTIONS = [
  { value: 1, label: "Senin" },
  { value: 2, label: "Selasa" },
  { value: 3, label: "Rabu" },
  { value: 4, label: "Kamis" },
  { value: 5, label: "Jumat" },
  { value: 6, label: "Sabtu" },
  { value: 7, label: "Minggu" },
];

const SCHED_JOB_LABELS: Record<string, string> = {
  sync: "Sinkronisasi Data",
  daily_alerts: "Pengingat Harian",
  weekly_digest: "Ringkasan Mingguan",
  monthly_digest: "Ringkasan Bulanan",
};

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

function sortEntitiesHierarchically(entities: AdminEntityItem[]): Array<{ entity: AdminEntityItem; depth: number }> {
  const units = entities
    .filter((e) => (e.entity_level ?? "unit") !== "branch")
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id));
  const branches = entities
    .filter((e) => (e.entity_level ?? "unit") === "branch")
    .sort((a, b) => a.entity_id.localeCompare(b.entity_id));
  const byParent = new Map<string, AdminEntityItem[]>();
  for (const br of branches) {
    const pid = br.parent_entity_id ?? "";
    const list = byParent.get(pid) ?? [];
    list.push(br);
    byParent.set(pid, list);
  }
  const ordered: Array<{ entity: AdminEntityItem; depth: number }> = [];
  const used = new Set<string>();
  for (const unit of units) {
    ordered.push({ entity: unit, depth: 0 });
    used.add(unit.entity_id);
    for (const br of byParent.get(unit.entity_id) ?? []) {
      ordered.push({ entity: br, depth: 1 });
      used.add(br.entity_id);
    }
  }
  for (const br of branches) {
    if (!used.has(br.entity_id)) ordered.push({ entity: br, depth: 1 });
  }
  return ordered;
}

function normalizeAdminRules(raw: AlertRuleItem[]): AlertRuleItem[] {
  const byKey = new Map(raw.map((r) => [r.rule_key, r]));
  return DEFAULT_ADMIN_RULES.map((def) => {
    const found = byKey.get(def.rule_key);
    return found ? { ...def, ...found } : { ...def };
  });
}

function fmtIsoShort(iso?: string | null): string {
  if (!iso) return "Belum ada";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function renderKpiStrip(state: AppState): string {
  const activeUsers = state.adminUsers.filter((u) => u.is_active && !u.is_demo).length;
  const totalRealUsers = state.adminUsers.filter((u) => !u.is_demo).length;
  const activeEntities = state.adminEntities.filter((e) => e.is_active).length;
  const unitCount = state.adminEntities.filter((e) => (e.entity_level ?? "unit") === "unit").length;
  const branchCount = state.adminEntities.filter((e) => (e.entity_level ?? "unit") === "branch").length;
  const primaryProfile = state.adminLlmProfiles.find((p) => p.role === "primary");
  const primaryLabel = primaryProfile
    ? PROVIDER_LABELS[primaryProfile.provider]
    : state.adminLlmConfig
      ? PROVIDER_LABELS[state.adminLlmConfig.provider]
      : "Mode Deterministik";
  const primaryModel = primaryProfile?.model_name ?? state.adminLlmConfig?.model_name ?? "deterministic";
  const waBoundCount = state.adminUsers.filter((u) => Boolean(u.wa_bound) && !u.is_demo).length;
  const botConnected = state.adminBotStatus?.device_connected ? "Gateway terhubung" : "Gateway belum aktif";

  return `
    <section class="admin-kpi-strip" aria-label="Ringkasan Administrasi">
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Operator Aktif</span>
        <strong class="admin-kpi-value tabular">${activeUsers} / ${totalRealUsers}</strong>
        <span class="admin-kpi-meta">Akun operasional non-demo</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Entitas Aktif</span>
        <strong class="admin-kpi-value tabular">${activeEntities}</strong>
        <span class="admin-kpi-meta">${unitCount} unit induk, ${branchCount} cabang</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Penyedia LLM Utama</span>
        <strong class="admin-kpi-value">${esc(primaryLabel)}</strong>
        <span class="admin-kpi-meta">${esc(primaryModel)}</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Penerima WhatsApp Tertaut</span>
        <strong class="admin-kpi-value tabular">${waBoundCount}</strong>
        <span class="admin-kpi-meta">${esc(botConnected)}</span>
      </div>
    </section>
  `;
}

function renderScopeMatrixRows(
  companyId: string,
  entities: AdminEntityItem[],
  initialScopes: AdminScopeGrantInput[],
): string {
  const byEnt = new Map(initialScopes.map((s) => [s.entity_id, s]));
  const rows: Array<{ id: string; label: string; isGroup: boolean; depth: number }> = [
    { id: companyId, label: `Konsolidasi Grup (${companyId})`, isGroup: true, depth: 0 },
    ...sortEntitiesHierarchically(entities).map(({ entity, depth }) => ({
      id: entity.entity_id,
      label: `${depth > 0 ? "Cabang: " : ""}${entity.entity_name}`,
      isGroup: false,
      depth,
    })),
  ];
  return rows
    .map((r) => {
      const existing = byEnt.get(r.id);
      const granted = new Set<Permission>(existing?.permissions ?? []);
      const indent = r.depth > 0 ? ' style="padding-left:18px;"' : "";
      return `
        <tr data-scope-row="${esc(r.id)}" data-is-group="${r.isGroup ? "1" : "0"}">
          <td${indent}>
            <strong>${esc(r.label)}</strong>
            <div class="muted" style="font-size:0.71rem;">${esc(r.id)}</div>
          </td>
          ${ALL_PERMS.map((perm) => {
            const checked = granted.has(perm) ? "checked" : "";
            return `
              <td>
                <input
                  type="checkbox"
                  data-matrix-ent="${esc(r.id)}"
                  data-matrix-perm="${perm}"
                  data-matrix-group="${r.isGroup ? "1" : "0"}"
                  ${checked}
                  aria-label="${esc(PERM_LABELS[perm])} untuk ${esc(r.label)}"
                />
              </td>
            `;
          }).join("")}
        </tr>
      `;
    })
    .join("");
}

function readScopeMatrixFromForm(form: HTMLFormElement): AdminScopeGrantInput[] {
  const byEnt = new Map<string, { isGroup: boolean; perms: Set<Permission> }>();
  form.querySelectorAll<HTMLInputElement>("input[data-matrix-ent]").forEach((cb) => {
    if (!cb.checked) return;
    const entId = cb.dataset.matrixEnt ?? "";
    const perm = cb.dataset.matrixPerm as Permission;
    const isGroup = cb.dataset.matrixGroup === "1";
    if (!entId) return;
    const entry = byEnt.get(entId) ?? { isGroup, perms: new Set<Permission>() };
    entry.perms.add(perm);
    entry.perms.add("read");
    byEnt.set(entId, entry);
  });
  return Array.from(byEnt.entries()).map(([entity_id, val]) => ({
    entity_id,
    is_group_scope: val.isGroup,
    permissions: Array.from(val.perms),
  }));
}

function renderSidePanel(state: AppState): string {
  const drawer = state.adminDrawer;
  if (!drawer) return "";

  let title = "";
  let body = "";
  let submitLabel = "Simpan";
  let formId = "admin-drawer-form";

  if (drawer.kind === "user_create" || drawer.kind === "user_edit") {
    const isEdit = drawer.kind === "user_edit";
    const user = isEdit ? state.adminUsers.find((u) => u.user_id === drawer.targetId) ?? null : null;
    if (isEdit && !user) return "";
    title = isEdit ? `Ubah Operator: ${user!.username}` : "Tambah Operator";
    submitLabel = isEdit ? "Simpan Perubahan" : "Tambah Operator";
    formId = "admin-user-drawer-form";
    body = `
      <div class="admin-form-grid">
        <div class="admin-form-field">
          <label for="adm-drw-username">Nama Pengguna</label>
          <input id="adm-drw-username" name="username" type="text" required minlength="2" maxlength="80" value="${esc(user?.username ?? "")}" ${isEdit ? "disabled" : ""} placeholder="mis. manajer_ritel" />
        </div>
        <div class="admin-form-field">
          <label for="adm-drw-fullname">Nama Lengkap</label>
          <input id="adm-drw-fullname" name="full_name" type="text" required minlength="2" maxlength="120" value="${esc(user?.full_name ?? "")}" placeholder="Nama tampilan operator" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-drw-password">${isEdit ? "Reset Kata Sandi (opsional)" : "Kata Sandi Awal"}</label>
          <input id="adm-drw-password" name="password" type="password" ${isEdit ? "" : "required"} minlength="6" maxlength="128" autocomplete="new-password" placeholder="${isEdit ? "Kosongkan jika tidak ingin mengganti kata sandi" : "Minimal 6 karakter"}" />
        </div>
      </div>
      <div class="admin-form-field">
        <label>Terapkan Cepat Pola Peran</label>
        <div class="admin-preset-row">
          <button class="btn btn-sm" type="button" data-role-preset="admin_group">Admin Grup</button>
          <button class="btn btn-sm" type="button" data-role-preset="analyst_unit">Analis Unit</button>
          <button class="btn btn-sm" type="button" data-role-preset="viewer">Pembaca</button>
          <button class="btn btn-sm" type="button" data-role-preset="clear">Kosongkan</button>
        </div>
        <p class="admin-form-hint">Setiap entitas memiliki hak akses tersendiri. Centang izin selain Baca otomatis menyertakan izin Baca.</p>
      </div>
      <div class="admin-perm-matrix-wrap">
        <table class="admin-perm-matrix">
          <thead>
            <tr>
              <th>Cakupan Entitas</th>
              ${ALL_PERMS.map((p) => `<th>${esc(PERM_LABELS[p])}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${renderScopeMatrixRows(state.companyId, state.adminEntities, user?.scopes ?? [])}
          </tbody>
        </table>
      </div>
    `;
  } else if (drawer.kind === "entity_create" || drawer.kind === "entity_edit") {
    const isEdit = drawer.kind === "entity_edit";
    const ent = isEdit ? state.adminEntities.find((e) => e.entity_id === drawer.targetId) ?? null : null;
    if (isEdit && !ent) return "";
    const level: "unit" | "branch" = ent?.entity_level === "branch" ? "branch" : "unit";
    const parentUnits = state.adminEntities.filter(
      (e) => (e.entity_level ?? "unit") === "unit" && e.entity_id !== ent?.entity_id,
    );
    title = isEdit ? `Ubah Entitas: ${ent!.entity_id}` : "Tambah Entitas";
    submitLabel = isEdit ? "Simpan Perubahan" : "Tambah Entitas";
    formId = "admin-entity-drawer-form";
    body = `
      <div class="admin-form-grid">
        <div class="admin-form-field">
          <label for="adm-ent-id">Kode Entitas</label>
          <input id="adm-ent-id" name="entity_id" type="text" required pattern="^[a-z][a-z0-9_]{2,63}$" value="${esc(ent?.entity_id ?? "")}" ${isEdit ? "disabled" : ""} placeholder="mis. bu_05_distribusi" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-name">Nama Entitas</label>
          <input id="adm-ent-name" name="entity_name" type="text" required minlength="2" maxlength="120" value="${esc(ent?.entity_name ?? "")}" placeholder="Nama bisnis lengkap" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-sector">Sektor Bisnis</label>
          <select id="adm-ent-sector" name="sector" required>
            ${SECTOR_OPTIONS.map(
              (o) =>
                `<option value="${o.value}" ${(ent?.sector ?? "retail_trading") === o.value ? "selected" : ""}>${esc(o.label)}</option>`,
            ).join("")}
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-floor">Batas Kas Minimal (Hari)</label>
          <input id="adm-ent-floor" name="min_cash_floor_days" type="number" min="14" max="180" required value="${esc(String(ent?.min_cash_floor_days ?? 14))}" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-level">Tingkat Hierarki</label>
          <select id="adm-ent-level" name="entity_level">
            <option value="unit" ${level === "unit" ? "selected" : ""}>Unit Bisnis Induk</option>
            <option value="branch" ${level === "branch" ? "selected" : ""}>Cabang di Bawah Unit</option>
          </select>
        </div>
        <div class="admin-form-field" id="adm-ent-parent-wrap" ${level === "branch" ? "" : 'style="display:none;"'}>
          <label for="adm-ent-parent">Unit Induk</label>
          <select id="adm-ent-parent" name="parent_entity_id">
            <option value="">Pilih unit induk</option>
            ${parentUnits
              .map(
                (u) =>
                  `<option value="${esc(u.entity_id)}" ${ent?.parent_entity_id === u.entity_id ? "selected" : ""}>${esc(u.entity_name)} (${esc(u.entity_id)})</option>`,
              )
              .join("")}
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-scope">Cakupan Laporan</label>
          <select id="adm-ent-scope" name="reporting_scope">
            <option value="full_5_fat" ${(ent?.reporting_scope ?? "full_5_fat") === "full_5_fat" ? "selected" : ""}>5 Laporan Lengkap (FAT)</option>
            <option value="pnl_cash_only" ${ent?.reporting_scope === "pnl_cash_only" ? "selected" : ""}>Laba Rugi & Kas Saja</option>
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-erp">Kode Cabang ERP (opsional)</label>
          <input id="adm-ent-erp" name="erp_branch_code" type="text" maxlength="64" value="${esc(ent?.erp_branch_code ?? "")}" placeholder="mis. CAB-SEL-01" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-ent-aliases">Alias WhatsApp (pisahkan koma)</label>
          <input id="adm-ent-aliases" name="wa_aliases" type="text" value="${esc((ent?.wa_aliases ?? []).join(", "))}" placeholder="mis. distribusi, gudang barat" />
          <p class="admin-form-hint">Digunakan veriFAT-bot untuk mengenali entitas saat operator menyebut nama panggilan di WhatsApp.</p>
        </div>
      </div>
    `;
  } else if (drawer.kind === "llm_create" || drawer.kind === "llm_edit") {
    const isEdit = drawer.kind === "llm_edit";
    const prof = isEdit ? state.adminLlmProfiles.find((p) => p.profile_id === drawer.targetId) ?? null : null;
    if (isEdit && !prof) return "";
    const provider: LlmProviderKey = prof?.provider ?? "gemini";
    const isDefault = Boolean(prof?.is_system_default);
    title = isEdit ? `Ubah Profil LLM: ${prof!.profile_name}` : "Tambah Profil LLM";
    submitLabel = isEdit ? "Simpan Profil" : "Tambah Profil";
    formId = "admin-llm-drawer-form";
    body = `
      <div class="admin-form-grid">
        <div class="admin-form-field is-full">
          <label for="adm-llm-name">Nama Profil</label>
          <input id="adm-llm-name" name="profile_name" type="text" required minlength="2" maxlength="80" value="${esc(prof?.profile_name ?? "")}" placeholder="mis. Gemini Utama" />
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-provider">Penyedia</label>
          <select id="adm-llm-provider" name="provider" ${isDefault ? "disabled" : ""}>
            <option value="gemini" ${provider === "gemini" ? "selected" : ""}>Gemini (Google AI Studio)</option>
            <option value="ollama" ${provider === "ollama" ? "selected" : ""}>Ollama Lokal</option>
            <option value="deterministic" ${provider === "deterministic" ? "selected" : ""}>Mode Deterministik</option>
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-role">Peran dalam Urutan Penyedia</label>
          <select id="adm-llm-role" name="role">
            <option value="primary" ${(prof?.role ?? "standby") === "primary" ? "selected" : ""}>Utama</option>
            <option value="fallback" ${prof?.role === "fallback" ? "selected" : ""}>Cadangan</option>
            <option value="standby" ${(prof?.role ?? "standby") === "standby" ? "selected" : ""}>Siaga</option>
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-model">Nama Model</label>
          <input id="adm-llm-model" name="model_name" type="text" ${isDefault ? "disabled" : ""} value="${esc(prof?.model_name ?? "gemini-2.5-flash-lite")}" placeholder="gemini-2.5-flash-lite" />
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-timeout">Batas Waktu (Detik)</label>
          <input id="adm-llm-timeout" name="timeout_sec" type="number" min="3" max="120" value="${esc(String(prof?.timeout_sec ?? 15))}" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-llm-quota">Kuota Panggilan Harian</label>
          <input id="adm-llm-quota" name="max_daily_calls" type="number" min="0" max="100000" value="${esc(String(prof?.max_daily_calls ?? 250))}" />
        </div>
        <div class="admin-form-field is-full" id="adm-llm-url-wrap" ${provider === "ollama" ? "" : 'style="display:none;"'}>
          <label for="adm-llm-url">URL Dasar Ollama</label>
          <input id="adm-llm-url" name="base_url" type="url" value="${esc(prof?.base_url ?? "http://127.0.0.1:11434")}" placeholder="http://127.0.0.1:11434" />
        </div>
        <div class="admin-form-field is-full" id="adm-llm-key-wrap" ${provider === "gemini" && !isDefault ? "" : 'style="display:none;"'}>
          <label for="adm-llm-key">Kunci API (dienkripsi Fernet)</label>
          <input id="adm-llm-key" name="api_key" type="password" autocomplete="new-password" placeholder="${prof?.has_api_key ? `Tersimpan (${prof.api_key_masked}). Kosongkan jika tidak diganti.` : "Masukkan kunci API baru"}" />
          ${
            isEdit && prof?.has_api_key
              ? `<label class="admin-check-row" style="margin-top:4px;"><input type="checkbox" name="clear_api_key" /> <span>Hapus kunci API tersimpan dari database</span></label>`
              : `<p class="admin-form-hint">Kunci API tidak pernah ditampilkan kembali secara utuh setelah disimpan.</p>`
          }
        </div>
      </div>
    `;
  } else if (drawer.kind === "wa_bind") {
    const user = state.adminUsers.find((u) => u.user_id === drawer.targetId) ?? null;
    if (!user) return "";
    const prefs = resolveFallbackWaPrefs(user);
    title = user.wa_bound ? `Ubah Tautan WhatsApp: ${user.username}` : `Tautkan WhatsApp: ${user.username}`;
    submitLabel = user.wa_bound ? "Simpan Tautan" : "Tautkan WhatsApp";
    formId = "admin-wa-drawer-form";
    body = `
      <div class="admin-form-field">
        <label for="adm-wa-phone">Nomor WhatsApp (Format E.164)</label>
        <input id="adm-wa-phone" name="whatsapp_e164" type="tel" autocomplete="off" ${user.wa_bound ? "" : "required"} placeholder="${user.wa_bound ? `Tersimpan (${user.wa_masked_number}). Isi hanya jika ganti nomor.` : "+6281234567890"}" />
        <p class="admin-form-hint">Nomor dienkripsi Fernet dan hanya ditampilkan tersamarkan pada daftar penerima.</p>
      </div>
      <div class="admin-form-field">
        <label for="adm-wa-profile">Profil Peran Penerima</label>
        <select id="adm-wa-profile" name="recipient_role_profile">
          ${WA_PROFILE_OPTIONS.map(
            (o) => `<option value="${o.value}" ${prefs.recipient_role_profile === o.value ? "selected" : ""}>${esc(o.label)}</option>`,
          ).join("")}
        </select>
      </div>
      <div class="admin-form-field">
        <label>Pilihan Laporan Otomatis WhatsApp</label>
        ${WA_DIGEST_ITEMS.map(
          (item) => `
            <label class="admin-clone-item">
              <input type="checkbox" name="${item.field}" ${prefs[item.field] ? "checked" : ""} />
              <span>${esc(item.label)}</span>
            </label>
          `,
        ).join("")}
      </div>
    `;
  }

  return `
    <div class="admin-side-panel-backdrop" id="admin-side-panel-backdrop" role="presentation">
      <aside class="admin-side-panel" role="dialog" aria-modal="true" aria-labelledby="admin-drawer-title">
        <div class="admin-side-panel-head">
          <h3 id="admin-drawer-title">${esc(title)}</h3>
          <button class="btn btn-sm" type="button" id="btn-close-admin-drawer" aria-label="Tutup panel samping">Tutup</button>
        </div>
        <form id="${formId}" class="admin-side-panel-body" data-target-id="${esc(drawer.targetId ?? "")}" style="margin:0;">
          ${body}
          <div class="admin-side-panel-foot" style="margin: auto -20px -18px -20px;">
            <button class="btn" type="button" id="btn-cancel-admin-drawer">Batal</button>
            <button class="btn btn-primary" type="submit">${esc(submitLabel)}</button>
          </div>
        </form>
      </aside>
    </div>
  `;
}

function renderModal(state: AppState): string {
  const modal = state.adminModal;
  if (!modal) return "";

  let description = "";
  let confirmLabel = "Konfirmasi";
  let danger = false;
  let extraBody = "";

  switch (modal.kind) {
    case "user_deactivate":
      description = `Operator ${modal.label} tidak dapat masuk ke veriFAT Web sampai diaktifkan kembali. Seluruh sesi aktif akan dicabut.`;
      confirmLabel = "Nonaktifkan";
      danger = true;
      break;
    case "user_reactivate":
      description = `Aktifkan kembali akun operator ${modal.label} beserta cakupan akses terakhirnya?`;
      confirmLabel = "Aktifkan";
      break;
    case "user_delete":
      description = `Hapus permanen operator ${modal.label}? Tindakan ini hanya tersedia untuk akun tanpa riwayat audit atau transaksi.`;
      confirmLabel = "Hapus Permanen";
      danger = true;
      break;
    case "entity_archive":
      description = `Entitas ${modal.label} akan diarsipkan dan disembunyikan dari daftar operasional aktif. Data historis tetap terjaga.`;
      confirmLabel = "Arsipkan";
      danger = true;
      break;
    case "entity_reactivate":
      description = `Aktifkan kembali entitas ${modal.label} pada registri operasional dan konsolidasi grup?`;
      confirmLabel = "Aktifkan";
      break;
    case "entity_delete":
      description = `Hapus permanen entitas ${modal.label}? Tindakan ini akan menghapus konfigurasi disk serta baris dim_entity di DuckDB.`;
      confirmLabel = "Hapus Permanen";
      danger = true;
      break;
    case "llm_delete":
      description = `Hapus profil LLM ${modal.label}? Tindakan ini tidak dapat dibatalkan.`;
      confirmLabel = "Hapus Profil";
      danger = true;
      break;
    case "llm_reset":
      description = "Seluruh penyedia LLM eksternal akan dipindahkan ke status Siaga dan sistem kembali memakai Mode Deterministik.";
      confirmLabel = "Reset ke Deterministik";
      danger = true;
      break;
    case "alert_reset":
      description = `Kembalikan 5 aturan pengingat entitas ${modal.label} ke pengaturan bawaan sistem?`;
      confirmLabel = "Reset ke Bawaan";
      danger = true;
      break;
    case "alert_clone": {
      const targets = state.adminEntities.filter((e) => e.entity_id !== modal.targetId && e.is_active);
      description = `Pilih entitas sasaran yang akan menerima salinan 5 aturan pengingat dari ${modal.label}.`;
      confirmLabel = "Salin Aturan";
      extraBody = targets.length
        ? `<div class="admin-clone-list">${targets
            .map(
              (t) => `
                <label class="admin-clone-item">
                  <input type="checkbox" name="clone_target" value="${esc(t.entity_id)}" />
                  <span>${esc(t.entity_name)} <span class="muted">(${esc(t.entity_id)})</span></span>
                </label>
              `,
            )
            .join("")}</div>`
        : `<p class="admin-form-hint">Tidak ada entitas aktif lain untuk disalin.</p>`;
      break;
    }
    case "wa_unbind":
      description = `Cabut tautan nomor WhatsApp dari operator ${modal.label}? Operator tidak lagi menerima laporan otomatis atau mengakses bot lewat WhatsApp.`;
      confirmLabel = "Cabut Tautan";
      danger = true;
      break;
  }

  return `
    <div class="admin-modal-backdrop" id="admin-modal-backdrop" role="presentation">
      <div class="admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="admin-modal-title">
        <div class="admin-modal-head">
          <h3 id="admin-modal-title">${esc(modal.title)}</h3>
          <button class="btn btn-sm" type="button" id="btn-close-admin-modal" aria-label="Tutup dialog">Tutup</button>
        </div>
        <div class="admin-modal-body">
          <p style="margin:0;">${esc(description)}</p>
          ${extraBody}
        </div>
        <div class="admin-modal-foot">
          <button class="btn" type="button" id="btn-cancel-admin-modal">Batal</button>
          <button class="btn ${danger ? "admin-btn-danger" : "btn-primary"}" type="button" id="btn-confirm-admin-modal">${esc(confirmLabel)}</button>
        </div>
      </div>
    </div>
  `;
}

function renderUsersTab(state: AppState): string {
  const q = state.adminUserSearch.trim().toLowerCase();
  const filtered = state.adminUsers.filter((u) => {
    if (state.adminUserStatusFilter === "active" && !u.is_active) return false;
    if (state.adminUserStatusFilter === "inactive" && u.is_active) return false;
    if (
      state.adminUserEntityFilter !== "all" &&
      !u.scopes.some((s) => s.entity_id === state.adminUserEntityFilter || s.entity_id === "*")
    ) {
      return false;
    }
    if (q && !`${u.username} ${u.full_name}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const rowsHtml = state.adminLoading
    ? renderTableRowsSkeleton(5, 5)
    : filtered.length === 0
      ? `<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Tidak ada operator yang sesuai filter.</td></tr>`
      : filtered
          .map((u) => {
            const isSelf = u.user_id === state.session?.user_id;
            const canDelete = !u.is_demo && !u.has_audit_history && !isSelf;
            const scopeSummary = u.scopes.length
              ? u.scopes
                  .slice(0, 3)
                  .map(
                    (s) =>
                      `<span class="admin-pill-neutral" title="${esc(s.permissions.join(", "))}">${esc(
                        s.is_group_scope ? "Grup" : s.entity_id,
                      )}</span>`,
                  )
                  .join(" ") + (u.scopes.length > 3 ? ` <span class="muted">+${u.scopes.length - 3}</span>` : "")
              : `<span class="muted">Belum ada</span>`;
            const statusPill = u.is_demo
              ? `<span class="admin-pill-warn">Demo Baca-Saja</span>`
              : u.is_active
                ? `<span class="admin-pill-ok">Aktif</span>`
                : `<span class="admin-pill-neutral">Nonaktif</span>`;
            const actionsHtml = u.is_demo
              ? `<span class="muted" style="font-size:0.78rem;">Terkunci sistem</span>`
              : `
                <div class="admin-action-group">
                  <button class="btn btn-sm" type="button" id="btn-edit-user-${esc(u.user_id)}" data-admin-user-edit="${esc(u.user_id)}">Ubah</button>
                  ${
                    !isSelf
                      ? `<button class="btn btn-sm ${u.is_active ? "admin-btn-danger" : ""}" type="button" data-admin-user-toggle="${esc(u.user_id)}" data-next-active="${u.is_active ? "0" : "1"}" data-label="${esc(u.username)}">${u.is_active ? "Nonaktifkan" : "Aktifkan"}</button>`
                      : ""
                  }
                  ${
                    canDelete
                      ? `<button class="btn btn-sm admin-btn-danger" type="button" data-admin-user-delete="${esc(u.user_id)}" data-label="${esc(u.username)}">Hapus</button>`
                      : ""
                  }
                </div>
              `;
            return `
              <tr>
                <td>
                  <strong>${esc(u.username)}</strong>
                  <div class="muted" style="font-size:0.78rem;">${esc(u.full_name)}</div>
                </td>
                <td>${statusPill}</td>
                <td><div class="admin-action-group">${scopeSummary}</div></td>
                <td>${u.wa_bound ? `<span class="admin-pill-active">${esc(u.wa_masked_number ?? "Tertaut")}</span>` : `<span class="muted">Belum tertaut</span>`}</td>
                <td>${actionsHtml}</td>
              </tr>
            `;
          })
          .join("");

  return `
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <input id="admin-user-search" type="search" value="${esc(state.adminUserSearch)}" placeholder="Cari nama pengguna atau nama lengkap" aria-label="Cari operator" />
          <select id="admin-user-status" aria-label="Filter status operator">
            <option value="all" ${state.adminUserStatusFilter === "all" ? "selected" : ""}>Semua Status</option>
            <option value="active" ${state.adminUserStatusFilter === "active" ? "selected" : ""}>Aktif</option>
            <option value="inactive" ${state.adminUserStatusFilter === "inactive" ? "selected" : ""}>Nonaktif</option>
          </select>
          <select id="admin-user-entity" aria-label="Filter entitas operator">
            <option value="all" ${state.adminUserEntityFilter === "all" ? "selected" : ""}>Semua Entitas</option>
            <option value="${esc(state.companyId)}" ${state.adminUserEntityFilter === state.companyId ? "selected" : ""}>Konsolidasi Grup</option>
            ${state.adminEntities
              .map(
                (e) =>
                  `<option value="${esc(e.entity_id)}" ${state.adminUserEntityFilter === e.entity_id ? "selected" : ""}>${esc(e.entity_name)}</option>`,
              )
              .join("")}
          </select>
        </div>
        <div class="admin-toolbar-actions">
          <button class="btn btn-primary btn-sm" type="button" id="btn-open-create-user">+ Tambah Operator</button>
        </div>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-inline-table">
          <thead>
            <tr>
              <th>Operator</th>
              <th>Status</th>
              <th>Cakupan RBAC</th>
              <th>WhatsApp</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderEntitiesTab(state: AppState): string {
  const q = state.adminEntitySearch.trim().toLowerCase();
  const filtered = state.adminEntities.filter((e) => {
    const level = e.entity_level ?? "unit";
    if (state.adminEntityLevelFilter !== "all" && level !== state.adminEntityLevelFilter) return false;
    if (state.adminEntityStatusFilter === "active" && !e.is_active) return false;
    if (state.adminEntityStatusFilter === "archived" && e.is_active) return false;
    if (q && !`${e.entity_id} ${e.entity_name} ${e.sector}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const ordered = sortEntitiesHierarchically(filtered);

  const rowsHtml = state.adminLoading
    ? renderTableRowsSkeleton(6, 5)
    : ordered.length === 0
      ? `<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Tidak ada entitas bisnis yang sesuai filter.</td></tr>`
      : ordered
          .map(({ entity: e, depth }) => {
            const levelLabel = (e.entity_level ?? "unit") === "branch" ? "Cabang" : "Unit Induk";
            const sectorLabel = SECTOR_LABEL_MAP.get(e.sector) ?? e.sector;
            const canDelete = !e.has_children && !e.has_financial_data;
            const statusPill = e.is_active
              ? `<span class="admin-pill-ok">Aktif</span>`
              : `<span class="admin-pill-neutral">Arsip</span>`;
            const indent = depth > 0 ? ' style="padding-left:24px;"' : "";
            return `
              <tr>
                <td${indent}>
                  <strong>${esc(e.entity_name)}</strong>
                  <div class="muted" style="font-size:0.76rem;">${esc(e.entity_id)}${e.erp_branch_code ? ` | ERP: ${esc(e.erp_branch_code)}` : ""}</div>
                </td>
                <td><span class="admin-pill-neutral">${esc(levelLabel)}</span>${e.parent_entity_id ? `<div class="muted" style="font-size:0.72rem;margin-top:2px;">Induk: ${esc(e.parent_entity_id)}</div>` : ""}</td>
                <td>${esc(sectorLabel)}</td>
                <td class="tabular">${e.min_cash_floor_days} hari</td>
                <td>${statusPill}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" id="btn-edit-entity-${esc(e.entity_id)}" data-admin-entity-edit="${esc(e.entity_id)}">Ubah</button>
                    <button class="btn btn-sm ${e.is_active ? "admin-btn-danger" : ""}" type="button" data-admin-entity-toggle="${esc(e.entity_id)}" data-next-active="${e.is_active ? "0" : "1"}" data-label="${esc(e.entity_name)}">${e.is_active ? "Arsipkan" : "Aktifkan"}</button>
                    ${
                      canDelete
                        ? `<button class="btn btn-sm admin-btn-danger" type="button" data-admin-entity-delete="${esc(e.entity_id)}" data-label="${esc(e.entity_name)}">Hapus</button>`
                        : ""
                    }
                  </div>
                </td>
              </tr>
            `;
          })
          .join("");

  return `
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <input id="admin-entity-search" type="search" value="${esc(state.adminEntitySearch)}" placeholder="Cari kode, nama, atau sektor entitas" aria-label="Cari entitas" />
          <select id="admin-entity-level" aria-label="Filter tingkat entitas">
            <option value="all" ${state.adminEntityLevelFilter === "all" ? "selected" : ""}>Semua Tingkat</option>
            <option value="unit" ${state.adminEntityLevelFilter === "unit" ? "selected" : ""}>Unit Induk</option>
            <option value="branch" ${state.adminEntityLevelFilter === "branch" ? "selected" : ""}>Cabang</option>
          </select>
          <select id="admin-entity-status" aria-label="Filter status entitas">
            <option value="all" ${state.adminEntityStatusFilter === "all" ? "selected" : ""}>Semua Status</option>
            <option value="active" ${state.adminEntityStatusFilter === "active" ? "selected" : ""}>Aktif</option>
            <option value="archived" ${state.adminEntityStatusFilter === "archived" ? "selected" : ""}>Arsip</option>
          </select>
        </div>
        <div class="admin-toolbar-actions">
          <button class="btn btn-primary btn-sm" type="button" id="btn-open-create-entity">+ Tambah Entitas</button>
        </div>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-inline-table">
          <thead>
            <tr>
              <th>Entitas</th>
              <th>Tingkat</th>
              <th>Sektor</th>
              <th>Kas Minimal</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

const CONTEXT_CATEGORY_LABELS: Record<CompanyContextCategory, string> = {
  company_profile: "Profil Perusahaan",
  policy: "Kebijakan Internal",
  glossary: "Glosarium Istilah",
  business_rule: "Aturan Bisnis",
};

const KNOWLEDGE_DOC_TYPE_LABELS: Record<KnowledgeDocType, string> = {
  sop: "SOP",
  policy: "Kebijakan",
  kpi_target: "Target KPI",
  meeting_note: "Notulen Rapat",
  contract: "Kontrak",
};

function resolveAdminEntityLabel(state: AppState, entityId: string | null): string {
  if (!entityId) return "Grup";
  const matched =
    state.adminEntities.find((e) => e.entity_id === entityId) ??
    state.session?.scopes.find((s) => s.entity_id === entityId);
  return matched ? matched.entity_name : entityId;
}

function renderLlmSubTabProfiles(state: AppState): string {
  const profiles: AdminLlmProfileItem[] = state.adminLlmProfiles;
  const chainSteps = state.adminLlmChain;
  const chainHtml = chainSteps.length
    ? chainSteps
        .map((step, idx) => {
          const isPrimary = idx === 0;
          const roleText =
            step.role === "primary" ? "Utama" : step.role === "fallback" ? "Cadangan" : "Deterministik";
          return `${idx > 0 ? `<span class="admin-llm-chain-arrow">&gt;</span>` : ""}<span class="admin-llm-chain-step ${isPrimary ? "is-primary" : ""}">${esc(roleText)}: ${esc(step.profile_name)} (${esc(step.model_name)})</span>`;
        })
        .join("")
    : `<span class="admin-llm-chain-step is-primary">Deterministik: Mode Deterministik</span>`;

  const rowsHtml = state.adminLlmProfilesLoading
    ? renderTableRowsSkeleton(6, 3)
    : profiles.length === 0
      ? `<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada profil LLM tersimpan.</td></tr>`
      : profiles
          .map((p) => {
            const rolePill =
              p.role === "primary"
                ? `<span class="admin-pill-active">${LLM_ROLE_LABELS[p.role]}</span>`
                : p.role === "fallback"
                  ? `<span class="admin-pill-warn">${LLM_ROLE_LABELS[p.role]}</span>`
                  : `<span class="admin-pill-neutral">${LLM_ROLE_LABELS[p.role]}</span>`;
            const keyInfo =
              p.provider === "gemini"
                ? p.has_api_key
                  ? `<span>${esc(p.api_key_masked)}</span><div class="muted" style="font-size:0.72rem;">Sumber: ${esc(p.api_key_source)}</div>`
                  : `<span class="admin-pill-err">Belum diisi</span>`
                : p.provider === "ollama"
                  ? `<span class="muted">${esc(p.base_url || "http://127.0.0.1:11434")}</span>`
                  : `<span class="muted">Tidak diperlukan</span>`;
            const testInfo =
              p.last_test_ok === true
                ? `<span class="admin-pill-ok">Berhasil (${p.last_test_latency_ms ?? 0} ms)</span><div class="muted" style="font-size:0.71rem;">${esc(fmtIsoShort(p.last_test_at))}</div>`
                : p.last_test_ok === false
                  ? `<span class="admin-pill-err">Gagal</span><div class="muted" style="font-size:0.71rem;">${esc(fmtIsoShort(p.last_test_at))}</div>`
                  : `<span class="muted">Belum diuji</span>`;
            const canDelete = !p.is_system_default && p.role !== "primary";
            const testing = state.adminLlmTestingProfileId === p.profile_id;
            return `
              <tr>
                <td>
                  <strong>${esc(p.profile_name)}</strong>
                  ${p.is_system_default ? `<div class="muted" style="font-size:0.72rem;">Bawaan sistem</div>` : ""}
                </td>
                <td>
                  <div>${esc(PROVIDER_LABELS[p.provider])}</div>
                  <div class="muted" style="font-size:0.74rem;">${esc(p.model_name)}</div>
                </td>
                <td>${rolePill}</td>
                <td>${keyInfo}</td>
                <td class="tabular">${p.max_daily_calls > 0 ? `${p.calls_today} / ${p.max_daily_calls}` : "Tanpa batas"}</td>
                <td>${testInfo}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" data-admin-llm-test="${esc(p.profile_id)}" ${testing ? "disabled" : ""}>${testing ? "Menguji..." : "Uji"}</button>
                    <button class="btn btn-sm" type="button" id="btn-edit-llm-${esc(p.profile_id)}" data-admin-llm-edit="${esc(p.profile_id)}">Ubah</button>
                    ${
                      canDelete
                        ? `<button class="btn btn-sm admin-btn-danger" type="button" data-admin-llm-delete="${esc(p.profile_id)}" data-label="${esc(p.profile_name)}">Hapus</button>`
                        : ""
                    }
                  </div>
                </td>
              </tr>
            `;
          })
          .join("");

  return `
    <div class="admin-section-card">
      <div class="admin-llm-chain" aria-label="Urutan penyedia LLM aktif">
        <span class="admin-llm-chain-label">Urutan Penyedia (Utama, Cadangan, Deterministik):</span>
        ${chainHtml}
      </div>
      <div class="admin-toolbar">
        <p class="admin-form-hint" style="margin:0;">Jika penyedia Utama gagal atau melewati batas waktu, veriFAT otomatis beralih ke Cadangan lalu Mode Deterministik tanpa mengubah angka.</p>
        <div class="admin-toolbar-actions">
          <button class="btn btn-sm admin-btn-danger" type="button" id="btn-reset-llm-deterministic">Reset ke Deterministik</button>
          <button class="btn btn-primary btn-sm" type="button" id="btn-open-create-llm">+ Tambah Profil</button>
        </div>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-inline-table">
          <thead>
            <tr>
              <th>Nama Profil</th>
              <th>Penyedia & Model</th>
              <th>Peran</th>
              <th>Kunci API & Sumber</th>
              <th>Kuota Harian</th>
              <th>Uji Terakhir</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderLlmSubTabContext(state: AppState): string {
  const entries = state.adminContextEntries;
  const editing = state.adminContextEditingId
    ? entries.find((e) => e.entry_id === state.adminContextEditingId) ?? null
    : null;

  const rowsHtml = state.adminContextLoading && entries.length === 0
    ? renderTableRowsSkeleton(6, 3)
    : state.adminContextError
      ? `<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${esc(state.adminContextError)}</span><button class="btn" type="button" id="btn-reload-admin-context">Muat Ulang</button></div></td></tr>`
      : entries.length === 0
        ? `<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada entri konteks perusahaan. Tambahkan profil, kebijakan, glosarium, atau aturan bisnis melalui formulir di atas.</td></tr>`
        : entries
            .map(
              (entry) => `
                <tr data-admin-ctx-row="${esc(entry.entry_id)}">
                  <td><span class="admin-pill-active">${esc(CONTEXT_CATEGORY_LABELS[entry.category] ?? entry.category)}</span></td>
                  <td>
                    <strong>${esc(entry.title)}</strong>
                    <div class="muted" style="font-size:0.74rem; margin-top:2px;">Diperbarui oleh ${esc(entry.updated_by)}</div>
                  </td>
                  <td><div class="admin-context-content-cell">${esc(entry.content)}</div></td>
                  <td class="num tabular">${esc(String(entry.sort_order))}</td>
                  <td>${entry.is_active ? `<span class="admin-pill-ok">Aktif</span>` : `<span class="admin-pill-neutral">Nonaktif</span>`}</td>
                  <td>
                    <div class="admin-action-group">
                      <button class="btn" type="button" data-admin-ctx-edit="${esc(entry.entry_id)}">Ubah</button>
                      <button class="btn admin-btn-danger" type="button" data-admin-ctx-delete="${esc(entry.entry_id)}">Hapus</button>
                    </div>
                  </td>
                </tr>
              `,
            )
            .join("");

  return `
    <div class="admin-section-card" id="admin-context-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Konteks Perusahaan (Lapis 1)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Referensi kebijakan, profil usaha, glosarium, dan aturan bisnis yang berlaku untuk seluruh unit perusahaan.</p>
        </div>
        <button class="btn" type="button" id="btn-reload-admin-context" ${state.adminContextLoading ? "disabled" : ""}>${state.adminContextLoading ? "Memuat..." : "Muat Ulang"}</button>
      </div>

      <form id="admin-context-form" class="admin-context-form" data-editing-id="${esc(editing?.entry_id ?? "")}" novalidate>
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label for="adm-ctx-category">Kategori</label>
            <select id="adm-ctx-category" name="category">
              ${(Object.keys(CONTEXT_CATEGORY_LABELS) as CompanyContextCategory[])
                .map(
                  (cat) =>
                    `<option value="${cat}" ${(editing?.category ?? "company_profile") === cat ? "selected" : ""}>${esc(CONTEXT_CATEGORY_LABELS[cat])}</option>`,
                )
                .join("")}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="adm-ctx-sort">Urutan Prioritas</label>
            <input id="adm-ctx-sort" name="sort_order" type="number" min="0" max="10000" value="${esc(String(editing?.sort_order ?? 100))}" />
          </div>
          <div class="admin-form-field" style="grid-column: 1 / -1;">
            <label for="adm-ctx-title">Judul Entri</label>
            <input id="adm-ctx-title" name="title" type="text" maxlength="160" required placeholder="Contoh: Kebijakan Batas Aman Kas Grup" value="${esc(editing?.title ?? "")}" />
          </div>
          <div class="admin-form-field" style="grid-column: 1 / -1;">
            <label for="adm-ctx-content">Isi Konteks (tanpa PII atau rahasia)</label>
            <textarea id="adm-ctx-content" name="content" maxlength="2000" required placeholder="Tuliskan aturan bisnis, definisi istilah, atau kebijakan perusahaan...">${esc(editing?.content ?? "")}</textarea>
          </div>
        </div>
        <div class="admin-context-form-foot">
          <label class="admin-check-row" style="gap:6px;">
            <input type="checkbox" name="is_active" ${editing ? (editing.is_active ? "checked" : "") : "checked"} />
            <span>Aktif digunakan asisten</span>
          </label>
          <div class="admin-action-group">
            ${editing ? `<button class="btn" type="button" id="btn-cancel-admin-context">Batal Ubah</button>` : ""}
            <button class="btn btn-primary" type="submit" id="btn-submit-admin-context" ${state.adminContextSaving ? "disabled" : ""}>${state.adminContextSaving ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Tambah Konteks"}</button>
          </div>
        </div>
      </form>

      <div class="admin-table-wrap">
        <table class="admin-inline-table">
          <thead>
            <tr>
              <th>Kategori</th>
              <th>Judul</th>
              <th>Isi</th>
              <th class="num">Urutan</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderLlmSubTabTraces(state: AppState): string {
  const data = state.adminLlmTraces;
  if (state.adminTracesLoading && !data) {
    return `<div class="admin-section-card">${renderCardBlockSkeleton(3, "Memuat kuota dan jejak LLM...")}</div>`;
  }
  if (state.adminTracesError && !data) {
    return `
      <div class="admin-section-card">
        <div class="feedback-banner is-error" role="alert">
          <span>${esc(state.adminTracesError)}</span>
          <button class="btn" type="button" id="btn-reload-admin-traces">Muat Ulang</button>
        </div>
      </div>
    `;
  }
  if (!data) {
    return `
      <div class="admin-section-card">
        <div class="state-box">
          <p>Data kuota dan jejak LLM belum dimuat.</p>
          <button class="btn btn-primary" type="button" id="btn-reload-admin-traces">Muat Data Jejak</button>
        </div>
      </div>
    `;
  }

  const q = data.quota;
  const s = data.summary;
  const quotaStatusPill = q.allowed
    ? `<span class="admin-pill-ok">Kuota Tersedia</span>`
    : `<span class="admin-pill-err">Batas Tercapai</span>`;

  const rowsHtml = data.traces.length === 0
    ? `<tr><td colspan="10" class="muted" style="text-align:center;padding:20px;">Belum ada jejak panggilan LLM yang tercatat.</td></tr>`
    : data.traces.slice(0, 50)
        .map((t) => {
          const steps = Array.isArray(t.steps) ? t.steps : [];
          const hasSteps = steps.length > 0;
          const isExpanded = hasSteps && state.adminExpandedTraceId === t.trace_id;
          const safeTraceId = t.trace_id.replace(/[^a-zA-Z0-9_-]/g, "-");
          const detailRowId = `trace-steps-${safeTraceId}`;
          const toggleCell = hasSteps
            ? `<button
                type="button"
                class="btn admin-trace-toggle-btn"
                data-toggle-trace="${esc(t.trace_id)}"
                aria-expanded="${isExpanded ? "true" : "false"}"
                aria-controls="${esc(detailRowId)}"
              >Rincian (${esc(String(steps.length))})</button>`
            : `<span class="muted">0 langkah</span>`;

          const detailRowHtml = isExpanded
            ? `<tr class="admin-trace-detail-row" id="${esc(detailRowId)}" data-trace-detail="${esc(t.trace_id)}">
                <td colspan="10">
                  <div class="admin-trace-steps-box" role="region" aria-label="Rincian langkah eksekusi jejak ${esc(t.trace_id)}">
                    <table class="admin-trace-steps-table">
                      <thead>
                        <tr>
                          <th class="num">#</th>
                          <th>Simpul (Node)</th>
                          <th>Alat</th>
                          <th>Entitas</th>
                          <th class="num">Latensi (ms)</th>
                          <th>Status</th>
                          <th>Kode Galat</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${steps
                          .map((st) => {
                            const toolLabel = st.tool_name
                              ? TOOL_LABELS[st.tool_name] ?? st.tool_name.replace(/_/g, " ")
                              : "n.a.";
                            const statusLower = String(st.status || "").toLowerCase();
                            const statusPill =
                              statusLower === "ok" || statusLower === "success" || statusLower === "passed"
                                ? `<span class="admin-pill-ok">${esc(st.status)}</span>`
                                : statusLower === "error" || statusLower === "failed"
                                  ? `<span class="admin-pill-err">${esc(st.status)}</span>`
                                  : `<span class="admin-pill-neutral">${esc(st.status || "n.a.")}</span>`;
                            return `
                              <tr>
                                <td class="num tabular">${esc(String(st.step_index))}</td>
                                <td>${esc(st.node || "n.a.")}</td>
                                <td>${esc(toolLabel)}</td>
                                <td>${esc(st.entity_id || "n.a.")}</td>
                                <td class="num tabular">${esc(String(st.latency_ms))}</td>
                                <td>${statusPill}</td>
                                <td class="muted">${st.error_code ? esc(st.error_code) : "n.a."}</td>
                              </tr>
                            `;
                          })
                          .join("")}
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>`
            : "";

          return `
            <tr data-trace-row="${esc(t.trace_id)}">
              <td class="tabular" style="white-space:nowrap;">${esc(fmtIsoShort(t.created_at))}</td>
              <td>${esc(t.channel)}</td>
              <td>
                <div>${esc(t.provider)}</div>
                <div class="muted" style="font-size:0.72rem;">${esc(t.model_name)}</div>
              </td>
              <td>${esc(t.graph_name)}</td>
              <td class="num tabular">${esc(String(t.latency_ms))}</td>
              <td class="num tabular">${esc(String(t.prompt_tokens_est))} / ${esc(String(t.completion_tokens_est))}</td>
              <td>${t.audit_passed ? `<span class="admin-pill-ok">Lolos</span>` : `<span class="admin-pill-err">Gagal</span>`}</td>
              <td>${t.fallback_used ? `<span class="admin-pill-warn">Ya</span>` : `<span class="admin-pill-neutral">Tidak</span>`}</td>
              <td class="muted">${t.error_code ? esc(t.error_code) : "n.a."}</td>
              <td>${toggleCell}</td>
            </tr>
            ${detailRowHtml}
          `;
        })
        .join("");

  return `
    <div class="admin-section-card" id="admin-traces-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Kuota & Jejak LLM (Tanpa PII)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Ringkasan kuota harian (${esc(q.timezone)}), rasio lolos audit angka, dan maksimal 50 log panggilan terbaru.</p>
        </div>
        <div class="admin-toolbar-actions">
          ${quotaStatusPill}
          <button class="btn" type="button" id="btn-reload-admin-traces" ${state.adminTracesLoading ? "disabled" : ""}>${state.adminTracesLoading ? "Memuat..." : "Muat Ulang"}</button>
        </div>
      </div>

      <div class="admin-traces-kpi-grid">
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Kuota Harian (${esc(q.timezone)})</div>
          <div class="admin-kpi-value tabular">${esc(String(q.used_today))} / ${esc(String(q.daily_limit))}</div>
          <div class="muted" style="font-size:0.74rem;">Sisa ${esc(String(q.remaining))} panggilan</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Rasio Lolos Audit</div>
          <div class="admin-kpi-value tabular">${esc(s.audit_pass_rate_pct.toFixed(1).replace(".", ","))}%</div>
          <div class="muted" style="font-size:0.74rem;">Dari ${esc(String(s.total_traces))} jejak</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Rasio Fallback</div>
          <div class="admin-kpi-value tabular">${esc(s.fallback_rate_pct.toFixed(1).replace(".", ","))}%</div>
          <div class="muted" style="font-size:0.74rem;">Beralih ke cadangan atau deterministik</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Latensi Rata-rata</div>
          <div class="admin-kpi-value tabular">${esc(Math.round(s.avg_latency_ms).toString())} ms</div>
          <div class="muted" style="font-size:0.74rem;">Waktu respons panggilan</div>
        </div>
      </div>

      <div class="admin-table-wrap">
        <table class="admin-inline-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Kanal</th>
              <th>Penyedia & Model</th>
              <th>Alur Grafik</th>
              <th class="num">Latensi (ms)</th>
              <th class="num">Token (In/Out)</th>
              <th>Audit</th>
              <th>Fallback</th>
              <th>Kode Galat</th>
              <th>Langkah</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderLlmSubTabKnowledge(state: AppState): string {
  const docs = state.adminKnowledgeDocs;
  const metrics = state.adminSemanticMetrics;
  const docRowsHtml = state.adminKnowledgeLoading && docs.length === 0
    ? renderTableRowsSkeleton(6, 3)
    : state.adminKnowledgeError
      ? `<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${esc(state.adminKnowledgeError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`
      : docs.length === 0
        ? `<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada dokumen pengetahuan perusahaan. Tambahkan SOP, kebijakan, target KPI, notulen rapat, atau kontrak melalui formulir di atas.</td></tr>`
        : docs
            .map((doc) => {
              const scopeLabel = resolveAdminEntityLabel(state, doc.entity_id);
              const scopePillClass = doc.entity_id ? "admin-pill-neutral" : "admin-pill-ok";
              return `
                <tr data-admin-kdoc-row="${esc(doc.doc_id)}">
                  <td><span class="admin-pill-active">${esc(KNOWLEDGE_DOC_TYPE_LABELS[doc.doc_type] ?? doc.doc_type)}</span></td>
                  <td>
                    <strong>${esc(doc.title)}</strong>
                    ${doc.source_ref ? `<div class="muted" style="font-size:0.74rem; margin-top:2px;">Sumber: ${esc(doc.source_ref)}</div>` : ""}
                  </td>
                  <td><span class="${scopePillClass}">${esc(scopeLabel)}</span></td>
                  <td class="num tabular">${esc(String(doc.chunk_count))}</td>
                  <td>
                    <div class="tabular" style="font-size:0.78rem; white-space:nowrap;">${esc(fmtIsoShort(doc.updated_at))}</div>
                    <div class="muted" style="font-size:0.72rem;">Oleh ${esc(doc.updated_by)}</div>
                  </td>
                  <td>
                    <button
                      class="btn admin-btn-danger"
                      type="button"
                      data-admin-kdoc-delete="${esc(doc.doc_id)}"
                      ${state.adminKnowledgeSaving ? "disabled" : ""}
                    >Hapus</button>
                  </td>
                </tr>
              `;
            })
            .join("");

  const metricRowsHtml = state.adminSemanticLoading && metrics.length === 0
    ? renderTableRowsSkeleton(5, 3)
    : state.adminSemanticError
      ? `<tr><td colspan="5"><div class="feedback-banner is-error" role="alert"><span>${esc(state.adminSemanticError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`
      : metrics.length === 0
        ? `<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada metrik terdaftar pada kamus metrik resmi.</td></tr>`
        : metrics
            .map((m) => {
              const codesHtml = m.group_account_codes.length > 0
                ? `<div class="admin-chip-wrap">${m.group_account_codes.map((c) => `<span class="admin-code-chip tabular">${esc(c)}</span>`).join("")}</div>`
                : `<span class="val-na">n.a.</span>`;
              const synHtml = m.synonyms.length > 0
                ? esc(m.synonyms.join(", "))
                : `<span class="val-na">n.a.</span>`;
              return `
                <tr data-semantic-metric="${esc(m.key)}">
                  <td><strong>${esc(m.label)}</strong></td>
                  <td class="tabular"><span class="admin-code-chip">${esc(m.key)}</span></td>
                  <td>${codesHtml}</td>
                  <td><div class="admin-semantic-formula">${esc(m.formula)}</div></td>
                  <td><div class="admin-semantic-synonyms">${synHtml}</div></td>
                </tr>
              `;
            })
            .join("");

  const entityOptionsHtml = state.adminEntities
    .filter((e) => e.is_active)
    .map((e) => `<option value="${esc(e.entity_id)}">${esc(e.entity_name)}</option>`)
    .join("");

  return `
    <div class="admin-section-card" id="admin-knowledge-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Dokumen Pengetahuan Perusahaan (Hybrid RAG)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Dokumen rujukan terindeks untuk pencarian Hybrid RAG asisten. Pastikan seluruh isi bebas PII dan kredensial.</p>
        </div>
        <button class="btn" type="button" id="btn-reload-admin-knowledge" data-reload-admin-knowledge ${state.adminKnowledgeLoading || state.adminSemanticLoading ? "disabled" : ""}>${state.adminKnowledgeLoading || state.adminSemanticLoading ? "Memuat..." : "Muat Ulang"}</button>
      </div>

      <form id="admin-knowledge-form" class="admin-context-form" novalidate>
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label for="adm-kdoc-title">Judul Dokumen</label>
            <input id="adm-kdoc-title" name="title" type="text" maxlength="160" required placeholder="Contoh: SOP Tutup Buku Bulanan" />
          </div>
          <div class="admin-form-field">
            <label for="adm-kdoc-type">Jenis Dokumen</label>
            <select id="adm-kdoc-type" name="doc_type">
              ${(Object.keys(KNOWLEDGE_DOC_TYPE_LABELS) as KnowledgeDocType[])
                .map((dt) => `<option value="${dt}">${esc(KNOWLEDGE_DOC_TYPE_LABELS[dt])}</option>`)
                .join("")}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="adm-kdoc-entity">Cakupan Entitas</label>
            <select id="adm-kdoc-entity" name="entity_id">
              <option value="">Grup (Seluruh Unit)</option>
              ${entityOptionsHtml}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="adm-kdoc-source">Referensi Sumber (Opsional)</label>
            <input id="adm-kdoc-source" name="source_ref" type="text" maxlength="200" placeholder="Contoh: SK-FIN-2026-04" />
          </div>
          <div class="admin-form-field" style="grid-column: 1 / -1;">
            <label for="adm-kdoc-content">Isi Dokumen (Bebas PII)</label>
            <textarea id="adm-kdoc-content" name="content" maxlength="20000" required placeholder="Tuliskan SOP, kebijakan, target KPI, notulen rapat, atau ringkasan kontrak tanpa data pribadi..."></textarea>
          </div>
        </div>
        <div class="admin-context-form-foot">
          <span class="admin-form-hint" style="margin:0;">Teks dipecah otomatis menjadi potongan terindeks saat disimpan.</span>
          <div class="admin-action-group">
            <button class="btn btn-primary" type="submit" id="btn-submit-admin-kdoc" ${state.adminKnowledgeSaving ? "disabled" : ""}>${state.adminKnowledgeSaving ? "Menyimpan..." : "Tambah Dokumen"}</button>
          </div>
        </div>
      </form>

      <div class="admin-table-wrap">
        <table class="admin-inline-table" aria-label="Daftar dokumen pengetahuan perusahaan">
          <thead>
            <tr>
              <th>Jenis</th>
              <th>Judul & Sumber</th>
              <th>Cakupan</th>
              <th class="num">Potongan</th>
              <th>Pembaruan</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>${docRowsHtml}</tbody>
        </table>
      </div>
    </div>

    <div class="admin-section-card" id="admin-semantic-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Kamus Metrik Resmi (Baca Saja)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Definisi baku metrik keuangan${state.adminSemanticVersion ? ` versi <strong>${esc(state.adminSemanticVersion)}</strong>` : ""} yang dipakai asisten saat menghitung dan menjelaskan angka.</p>
        </div>
        <span class="admin-pill-neutral tabular">${esc(String(metrics.length))} metrik</span>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-inline-table" aria-label="Kamus metrik resmi">
          <thead>
            <tr>
              <th>Label Metrik</th>
              <th>Kunci</th>
              <th>Kode Akun Grup</th>
              <th>Rumus</th>
              <th>Sinonim</th>
            </tr>
          </thead>
          <tbody>${metricRowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderLlmTab(state: AppState): string {
  const sub = state.adminLlmSubTab;
  const subContent =
    sub === "profiles"
      ? renderLlmSubTabProfiles(state)
      : sub === "context"
        ? renderLlmSubTabContext(state)
        : sub === "knowledge"
          ? renderLlmSubTabKnowledge(state)
          : renderLlmSubTabTraces(state);

  return `
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan LLM, Konteks, Dokumen, dan Jejak">
      <button class="admin-subtab-btn ${sub === "profiles" ? "is-active" : ""}" type="button" role="tab" aria-selected="${sub === "profiles" ? "true" : "false"}" data-admin-llm-subtab="profiles">Profil Penyedia</button>
      <button class="admin-subtab-btn ${sub === "context" ? "is-active" : ""}" type="button" role="tab" aria-selected="${sub === "context" ? "true" : "false"}" data-admin-llm-subtab="context">Konteks Perusahaan (Lapis 1)</button>
      <button class="admin-subtab-btn ${sub === "traces" ? "is-active" : ""}" type="button" role="tab" aria-selected="${sub === "traces" ? "true" : "false"}" data-admin-llm-subtab="traces">Kuota & Jejak LLM</button>
      <button class="admin-subtab-btn ${sub === "knowledge" ? "is-active" : ""}" type="button" role="tab" aria-selected="${sub === "knowledge" ? "true" : "false"}" data-admin-llm-subtab="knowledge">Dokumen & Kamus</button>
    </div>
    ${subContent}
  `;
}

function renderAlertsSubTabRules(state: AppState): string {
  const entId = state.adminAlertEntityId || state.adminEntities[0]?.entity_id || state.entityId || state.companyId;
  const rules = normalizeAdminRules(state.alertRules);
  const badge = state.alertRulesIsCustomized
    ? `<span class="admin-pill-active">Kustom</span>`
    : `<span class="admin-pill-neutral">Bawaan</span>`;

  return `
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <select id="admin-alert-entity-select" aria-label="Pilih entitas aturan pengingat">
            ${state.adminEntities
              .map(
                (e) =>
                  `<option value="${esc(e.entity_id)}" ${entId === e.entity_id ? "selected" : ""}>${esc(e.entity_name)} (${esc(e.entity_id)})</option>`,
              )
              .join("")}
          </select>
          ${badge}
        </div>
        <div class="admin-toolbar-actions">
          <button class="btn btn-sm" type="button" id="btn-open-clone-alerts" data-source-entity="${esc(entId)}">Salin ke Unit Lain</button>
          <button class="btn btn-sm admin-btn-danger" type="button" id="btn-open-reset-alerts" data-target-entity="${esc(entId)}">Reset ke Bawaan</button>
        </div>
      </div>
      ${
        state.alertRulesLoading
          ? renderCardBlockSkeleton(3)
          : `
            <form id="admin-alert-rules-form" data-entity-id="${esc(entId)}">
              <div class="admin-rules-grid">
                ${rules
                  .map(
                    (rule) => `
                      <div class="admin-rule-card" data-rule-key="${esc(rule.rule_key)}">
                        <div class="admin-rule-card-head">
                          <strong>${esc(rule.label)}</strong>
                          <label class="admin-check-row" style="gap:6px;">
                            <input type="checkbox" name="enabled_${esc(rule.rule_key)}" ${rule.enabled ? "checked" : ""} />
                            <span>Aktif</span>
                          </label>
                        </div>
                        <div class="admin-form-grid">
                          <div class="admin-form-field">
                            <label>Jadwal WIB</label>
                            <input type="time" name="schedule_${esc(rule.rule_key)}" value="${esc(rule.schedule_wib)}" required />
                          </div>
                          ${
                            rule.threshold_days !== null && rule.threshold_days !== undefined
                              ? `<div class="admin-form-field">
                                  <label>Ambang (Hari)</label>
                                  <input type="number" min="0" max="90" name="days_${esc(rule.rule_key)}" value="${esc(String(rule.threshold_days))}" />
                                </div>`
                              : rule.threshold_pct !== null && rule.threshold_pct !== undefined
                                ? `<div class="admin-form-field">
                                    <label>Ambang (%)</label>
                                    <input type="number" min="0" max="100" step="0.5" name="pct_${esc(rule.rule_key)}" value="${esc(String(rule.threshold_pct))}" />
                                  </div>`
                                : `<div class="admin-form-field"><label>Ambang</label><input type="text" disabled value="Ringkasan rutin" /></div>`
                          }
                        </div>
                        <div class="admin-check-row">
                          <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" name="ch_web_${esc(rule.rule_key)}" ${rule.channels.includes("web") ? "checked" : ""} /> Web</label>
                          <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" name="ch_wa_${esc(rule.rule_key)}" ${rule.channels.includes("whatsapp") ? "checked" : ""} /> WhatsApp</label>
                        </div>
                      </div>
                    `,
                  )
                  .join("")}
              </div>
              <div style="display:flex;justify-content:flex-end;">
                <button class="btn btn-primary" type="submit" ${state.alertRulesSaving ? "disabled" : ""}>${state.alertRulesSaving ? "Menyimpan..." : "Simpan Aturan"}</button>
              </div>
            </form>
          `
      }
    </div>
  `;
}

function renderAlertsSubTabWaBindings(state: AppState): string {
  const realUsers = state.adminUsers.filter((u) => !u.is_demo);
  const rowsHtml = realUsers.length
    ? realUsers
        .map((u) => {
          const prefs = resolveFallbackWaPrefs(u);
          const activeDigests = WA_DIGEST_ITEMS.filter((item) => prefs[item.field])
            .map((item) => item.shortLabel)
            .join(", ");
          const testing = state.adminWaTestingUserId === u.user_id;
          return `
            <tr>
              <td>
                <strong>${esc(u.username)}</strong>
                <div class="muted" style="font-size:0.76rem;">${esc(u.full_name)}</div>
              </td>
              <td>${u.wa_bound ? `<span class="admin-pill-active">${esc(u.wa_masked_number ?? "Tertaut")}</span>` : `<span class="muted">Belum tertaut</span>`}</td>
              <td>${esc(WA_PROFILE_SHORT[prefs.recipient_role_profile])}</td>
              <td>${activeDigests ? esc(activeDigests) : `<span class="muted">Tidak ada</span>`}</td>
              <td>
                <div class="admin-action-group">
                  <button class="btn btn-sm" type="button" id="btn-wa-bind-${esc(u.user_id)}" data-admin-wa-open="${esc(u.user_id)}">${u.wa_bound ? "Ubah" : "Tautkan"}</button>
                  ${
                    u.wa_bound
                      ? `<button class="btn btn-sm" type="button" data-admin-wa-test="${esc(u.user_id)}" ${testing ? "disabled" : ""}>${testing ? "Mengirim..." : "Kirim Uji"}</button>
                         <button class="btn btn-sm admin-btn-danger" type="button" data-admin-wa-unbind="${esc(u.user_id)}" data-label="${esc(u.username)}">Cabut</button>`
                      : ""
                  }
                </div>
              </td>
            </tr>
          `;
        })
        .join("")
    : `<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada operator operasional.</td></tr>`;

  return `
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <p class="admin-form-hint" style="margin:0;">Kelola nomor WhatsApp terenkripsi Fernet, profil peran penerima, dan 4 jenis laporan otomatis per operator.</p>
      </div>
      <div class="admin-table-wrap">
        <table class="admin-inline-table">
          <thead>
            <tr>
              <th>Operator</th>
              <th>Nomor Tersamarkan</th>
              <th>Profil Peran</th>
              <th>Jenis Pesan</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAlertsSubTabGatewayScheduler(state: AppState): string {
  const bot = state.adminBotStatus;
  const botBadge =
    bot?.status === "active"
      ? `<span class="admin-pill-ok">Aktif</span>`
      : bot?.status === "disconnected"
        ? `<span class="admin-pill-warn">Perangkat Terputus</span>`
        : `<span class="admin-pill-err">${esc(bot?.status ?? "Belum diperiksa")}</span>`;
  const sched = state.adminScheduler;
  const s = sched?.settings;

  const logsHtml = sched?.recent_logs?.length
    ? sched.recent_logs
        .slice(0, 12)
        .map(
          (log) => `
            <tr>
              <td class="tabular" style="white-space:nowrap;">${esc(fmtIsoShort(log.started_at))}</td>
              <td>${esc(SCHED_JOB_LABELS[log.job_type] ?? log.job_type)}</td>
              <td><span class="${log.status === "ok" ? "admin-pill-ok" : log.status === "error" ? "admin-pill-err" : "admin-pill-neutral"}">${esc(log.status)}</span></td>
              <td>${esc(log.summary)}</td>
            </tr>
          `,
        )
        .join("")
    : `<tr><td colspan="4" class="muted" style="text-align:center;padding:16px;">Belum ada riwayat eksekusi penjadwal.</td></tr>`;

  return `
    <div class="admin-section-card">
      <div class="admin-toolbar" style="margin-bottom:10px;">
        <div>
          <strong>Status Gateway WhatsApp (GoWA)</strong>
          <div class="admin-form-hint">${esc(bot?.message ?? "Klik Muat Ulang Status untuk memeriksa koneksi gateway.")}</div>
        </div>
        <div class="admin-toolbar-actions">
          ${botBadge}
          <button class="btn btn-sm" type="button" id="btn-reload-bot-status" ${state.adminBotStatusLoading ? "disabled" : ""}>${state.adminBotStatusLoading ? "Memeriksa..." : "Muat Ulang Status"}</button>
        </div>
      </div>
      ${
        bot
          ? `<div class="admin-action-group" style="font-size:0.8rem;">
              <span class="admin-pill-neutral">Transport: ${esc(bot.transport)}</span>
              <span class="admin-pill-neutral">Nomor Bot: ${esc(bot.masked_bot_phone || "Belum tertaut")}</span>
              <span class="admin-pill-neutral">Latensi: ${bot.latency_ms} ms</span>
            </div>`
          : ""
      }
    </div>

    <div class="admin-section-card">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <strong>Eksekusi Manual Penjadwal WIB</strong>
        <label class="admin-check-row" style="gap:6px;">
          <input type="checkbox" id="admin-sched-dry-run" ${state.adminSchedulerDryRun ? "checked" : ""} />
          <span>Mode Uji (tanpa kirim WhatsApp)</span>
        </label>
      </div>
      <div class="admin-action-group">
        ${(["sync", "daily_alerts", "weekly_digest", "monthly_digest"] as SchedulerJobType[])
          .map(
            (job) => `
              <button class="btn btn-sm" type="button" data-admin-sched-run="${job}" ${state.adminSchedulerRunningJob ? "disabled" : ""}>
                ${state.adminSchedulerRunningJob === job ? "Menjalankan..." : `Jalankan ${SCHED_JOB_LABELS[job]}`}
              </button>
            `,
          )
          .join("")}
      </div>
    </div>

    <div class="admin-section-card">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <strong>Pengaturan Jadwal Otomatis WIB</strong>
        <button class="btn btn-sm" type="button" id="btn-reload-scheduler" ${state.adminSchedulerLoading ? "disabled" : ""}>Muat Ulang</button>
      </div>
      ${
        s
          ? `
            <form id="admin-scheduler-form">
              <div class="admin-form-grid">
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="enabled" ${s.enabled ? "checked" : ""} /> <span>Penjadwal Otomatis Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="send_whatsapp_live" ${s.send_whatsapp_live ? "checked" : ""} /> <span>Kirim WhatsApp Langsung</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-interval">Interval Sinkronisasi (Menit)</label>
                  <input id="adm-sch-interval" name="sync_interval_minutes" type="number" min="15" max="60" value="${esc(String(s.sync_interval_minutes))}" />
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-wtime">Jam Ringkasan Mingguan (WIB)</label>
                  <input id="adm-sch-wtime" name="weekly_time_wib" type="time" value="${esc(s.weekly_time_wib)}" />
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="weekly_enabled" ${s.weekly_enabled ? "checked" : ""} /> <span>Ringkasan Mingguan Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-wday">Hari Mingguan</label>
                  <select id="adm-sch-wday" name="weekly_day_of_week">
                    ${SCHED_DAY_OPTIONS.map((d) => `<option value="${d.value}" ${s.weekly_day_of_week === d.value ? "selected" : ""}>${d.label}</option>`).join("")}
                  </select>
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="monthly_enabled" ${s.monthly_enabled ? "checked" : ""} /> <span>Ringkasan Bulanan Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-mday">Tanggal Bulanan (1-28)</label>
                  <input id="adm-sch-mday" name="monthly_day_of_month" type="number" min="1" max="28" value="${esc(String(s.monthly_day_of_month))}" />
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-mtime">Jam Ringkasan Bulanan (WIB)</label>
                  <input id="adm-sch-mtime" name="monthly_time_wib" type="time" value="${esc(s.monthly_time_wib)}" />
                </div>
              </div>
              <div style="display:flex;justify-content:flex-end;margin-top:12px;">
                <button class="btn btn-primary btn-sm" type="submit" ${state.adminSchedulerSaving ? "disabled" : ""}>${state.adminSchedulerSaving ? "Menyimpan..." : "Simpan Jadwal"}</button>
              </div>
            </form>
          `
          : renderCardBlockSkeleton(2)
      }
    </div>

    <div class="admin-section-card">
      <strong style="display:block;margin-bottom:10px;">Log Eksekusi Penjadwal Terbaru</strong>
      <div class="admin-table-wrap">
        <table class="admin-inline-table">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Pekerjaan</th>
              <th>Status</th>
              <th>Ringkasan</th>
            </tr>
          </thead>
          <tbody>${logsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderAlertsTab(state: AppState): string {
  const sub = state.adminAlertsSubTab;
  const subContent =
    sub === "rules"
      ? renderAlertsSubTabRules(state)
      : sub === "wa_bindings"
        ? renderAlertsSubTabWaBindings(state)
        : renderAlertsSubTabGatewayScheduler(state);

  return `
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan Pengingat dan WhatsApp">
      <button class="admin-subtab-btn ${sub === "rules" ? "is-active" : ""}" type="button" role="tab" aria-selected="${sub === "rules" ? "true" : "false"}" data-admin-alert-subtab="rules">Aturan Pengingat</button>
      <button class="admin-subtab-btn ${sub === "wa_bindings" ? "is-active" : ""}" type="button" role="tab" aria-selected="${sub === "wa_bindings" ? "true" : "false"}" data-admin-alert-subtab="wa_bindings">Tautan WhatsApp</button>
      <button class="admin-subtab-btn ${sub === "gateway_scheduler" ? "is-active" : ""}" type="button" role="tab" aria-selected="${sub === "gateway_scheduler" ? "true" : "false"}" data-admin-alert-subtab="gateway_scheduler">Gateway & Penjadwal</button>
    </div>
    ${subContent}
  `;
}

export function renderAdminView(container: HTMLElement, state: AppState, handlers: AdminHandlers): void {
  const activeTab = state.adminTab;
  const contentHtml =
    activeTab === "users"
      ? renderUsersTab(state)
      : activeTab === "entities"
        ? renderEntitiesTab(state)
        : activeTab === "llm"
          ? renderLlmTab(state)
          : renderAlertsTab(state);

  container.innerHTML = `
    <div class="admin-page">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-weight:500;">Administrasi & Tata Kelola</h2>
          <p class="admin-form-hint" style="margin-top:2px;">Kelola operator, cakupan RBAC per entitas, registri unit dan cabang, urutan penyedia LLM, pengingat, serta gateway WhatsApp.</p>
        </div>
        <button class="btn btn-sm" type="button" id="btn-reload-admin" ${state.adminLoading ? "disabled" : ""}>${state.adminLoading ? "Memuat..." : "Muat Ulang"}</button>
      </div>
      ${renderKpiStrip(state)}
      <div class="tab-bar" role="tablist" aria-label="Bagian Administrasi" style="margin-bottom:14px;">
        <button class="tab-btn ${activeTab === "users" ? "is-active" : ""}" type="button" role="tab" aria-selected="${activeTab === "users" ? "true" : "false"}" data-admin-tab="users">Operator & Hak Akses</button>
        <button class="tab-btn ${activeTab === "entities" ? "is-active" : ""}" type="button" role="tab" aria-selected="${activeTab === "entities" ? "true" : "false"}" data-admin-tab="entities">Entitas Bisnis</button>
        <button class="tab-btn ${activeTab === "llm" ? "is-active" : ""}" type="button" role="tab" aria-selected="${activeTab === "llm" ? "true" : "false"}" data-admin-tab="llm">Konfigurasi LLM</button>
        <button class="tab-btn ${activeTab === "alerts" ? "is-active" : ""}" type="button" role="tab" aria-selected="${activeTab === "alerts" ? "true" : "false"}" data-admin-tab="alerts">Pengingat & WA</button>
      </div>
      ${contentHtml}
      ${renderSidePanel(state)}
      ${renderModal(state)}
    </div>
  `;

  // Navigasi tab utama & sub-tab
  container.querySelectorAll<HTMLButtonElement>("[data-admin-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.adminTab as "users" | "entities" | "llm" | "alerts";
      handlers.onSelectAdminTab(tab);
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-alert-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onSelectAdminAlertsSubTab(btn.dataset.adminAlertSubtab as AdminAlertsSubTab);
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-llm-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onSelectAdminLlmSubTab(btn.dataset.adminLlmSubtab as AdminLlmSubTab);
    });
  });
  container.querySelector("#btn-reload-admin-context")?.addEventListener("click", () => {
    void handlers.onReloadAdminContext();
  });
  container.querySelector("#btn-cancel-admin-context")?.addEventListener("click", () => {
    handlers.onStartEditAdminContext(null);
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-ctx-edit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onStartEditAdminContext(btn.dataset.adminCtxEdit ?? null);
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-ctx-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.adminCtxDelete;
      if (id) void handlers.onDeleteAdminContext(id);
    });
  });
  const ctxForm = container.querySelector<HTMLFormElement>("#admin-context-form");
  ctxForm?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const fd = new FormData(ctxForm);
    const title = String(fd.get("title") ?? "").trim();
    const content = String(fd.get("content") ?? "").trim();
    if (!title || !content) return;
    const category = String(fd.get("category") ?? "company_profile") as CompanyContextCategory;
    const sortOrder = Math.max(0, Math.min(10000, Number(fd.get("sort_order") ?? 100)));
    const isActive = fd.get("is_active") === "on";
    const editingId = ctxForm.dataset.editingId ?? "";
    if (editingId) {
      void handlers.onUpdateAdminContext(editingId, {
        category,
        title,
        content,
        sort_order: sortOrder,
        is_active: isActive,
      });
    } else {
      void handlers.onCreateAdminContext({
        category,
        title,
        content,
        sort_order: sortOrder,
        is_active: isActive,
      });
    }
  });
  container.querySelector("#btn-reload-admin-traces")?.addEventListener("click", () => {
    void handlers.onReloadAdminTraces();
  });
  container.querySelectorAll<HTMLButtonElement>("[data-toggle-trace]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const traceId = btn.dataset.toggleTrace;
      if (traceId) handlers.onToggleTraceExpand(traceId);
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-reload-admin-knowledge]").forEach((btn) => {
    btn.addEventListener("click", () => {
      void handlers.onReloadAdminKnowledge();
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-kdoc-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const docId = btn.dataset.adminKdocDelete;
      if (docId) void handlers.onDeleteKnowledgeDoc(docId);
    });
  });
  const kdocForm = container.querySelector<HTMLFormElement>("#admin-knowledge-form");
  kdocForm?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const fd = new FormData(kdocForm);
    const title = String(fd.get("title") ?? "").trim();
    const content = String(fd.get("content") ?? "").trim();
    if (!title || !content) return;
    const docType = String(fd.get("doc_type") ?? "sop") as KnowledgeDocType;
    const rawEntity = String(fd.get("entity_id") ?? "").trim();
    const sourceRef = String(fd.get("source_ref") ?? "").trim();
    void handlers.onCreateKnowledgeDoc({
      title,
      doc_type: docType,
      entity_id: rawEntity ? rawEntity : null,
      source_ref: sourceRef,
      content,
    });
  });
  container.querySelector("#btn-reload-admin")?.addEventListener("click", () => void handlers.onReloadAdmin());

  // Filter Operator
  const userSearch = container.querySelector<HTMLInputElement>("#admin-user-search");
  userSearch?.addEventListener("input", () => handlers.onFilterUsers({ q: userSearch.value }));
  const userStatus = container.querySelector<HTMLSelectElement>("#admin-user-status");
  userStatus?.addEventListener("change", () =>
    handlers.onFilterUsers({ status: userStatus.value as "all" | "active" | "inactive" }),
  );
  const userEntity = container.querySelector<HTMLSelectElement>("#admin-user-entity");
  userEntity?.addEventListener("change", () => handlers.onFilterUsers({ entity_id: userEntity.value }));

  // Filter Entitas
  const entSearch = container.querySelector<HTMLInputElement>("#admin-entity-search");
  entSearch?.addEventListener("input", () => handlers.onFilterEntities({ q: entSearch.value }));
  const entLevel = container.querySelector<HTMLSelectElement>("#admin-entity-level");
  entLevel?.addEventListener("change", () =>
    handlers.onFilterEntities({ level: entLevel.value as "all" | "unit" | "branch" }),
  );
  const entStatus = container.querySelector<HTMLSelectElement>("#admin-entity-status");
  entStatus?.addEventListener("change", () =>
    handlers.onFilterEntities({ status: entStatus.value as "all" | "active" | "archived" }),
  );

  // Tombol buka Panel Samping
  container.querySelector("#btn-open-create-user")?.addEventListener("click", () =>
    handlers.onOpenDrawer({ kind: "user_create", targetId: null }, "btn-open-create-user"),
  );
  container.querySelectorAll<HTMLButtonElement>("[data-admin-user-edit]").forEach((btn) => {
    btn.addEventListener("click", () =>
      handlers.onOpenDrawer({ kind: "user_edit", targetId: btn.dataset.adminUserEdit ?? null }, btn.id),
    );
  });
  container.querySelector("#btn-open-create-entity")?.addEventListener("click", () =>
    handlers.onOpenDrawer({ kind: "entity_create", targetId: null }, "btn-open-create-entity"),
  );
  container.querySelectorAll<HTMLButtonElement>("[data-admin-entity-edit]").forEach((btn) => {
    btn.addEventListener("click", () =>
      handlers.onOpenDrawer({ kind: "entity_edit", targetId: btn.dataset.adminEntityEdit ?? null }, btn.id),
    );
  });
  container.querySelector("#btn-open-create-llm")?.addEventListener("click", () =>
    handlers.onOpenDrawer({ kind: "llm_create", targetId: null }, "btn-open-create-llm"),
  );
  container.querySelectorAll<HTMLButtonElement>("[data-admin-llm-edit]").forEach((btn) => {
    btn.addEventListener("click", () =>
      handlers.onOpenDrawer({ kind: "llm_edit", targetId: btn.dataset.adminLlmEdit ?? null }, btn.id),
    );
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-wa-open]").forEach((btn) => {
    btn.addEventListener("click", () =>
      handlers.onOpenDrawer({ kind: "wa_bind", targetId: btn.dataset.adminWaOpen ?? null }, btn.id),
    );
  });

  // Tombol buka Modal Konfirmasi
  container.querySelectorAll<HTMLButtonElement>("[data-admin-user-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextActive = btn.dataset.nextActive === "1";
      handlers.onOpenModal({
        kind: nextActive ? "user_reactivate" : "user_deactivate",
        targetId: btn.dataset.adminUserToggle ?? "",
        title: nextActive ? "Aktifkan Operator" : "Nonaktifkan Operator",
        label: btn.dataset.label ?? "",
      });
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-user-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onOpenModal({
        kind: "user_delete",
        targetId: btn.dataset.adminUserDelete ?? "",
        title: "Hapus Operator",
        label: btn.dataset.label ?? "",
      });
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-entity-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextActive = btn.dataset.nextActive === "1";
      handlers.onOpenModal({
        kind: nextActive ? "entity_reactivate" : "entity_archive",
        targetId: btn.dataset.adminEntityToggle ?? "",
        title: nextActive ? "Aktifkan Entitas" : "Arsipkan Entitas",
        label: btn.dataset.label ?? "",
      });
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-entity-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onOpenModal({
        kind: "entity_delete",
        targetId: btn.dataset.adminEntityDelete ?? "",
        title: "Hapus Entitas",
        label: btn.dataset.label ?? "",
      });
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-llm-delete]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onOpenModal({
        kind: "llm_delete",
        targetId: btn.dataset.adminLlmDelete ?? "",
        title: "Hapus Profil LLM",
        label: btn.dataset.label ?? "",
      });
    });
  });
  container.querySelector("#btn-reset-llm-deterministic")?.addEventListener("click", () => {
    handlers.onOpenModal({
      kind: "llm_reset",
      targetId: "deterministic",
      title: "Reset ke Deterministik",
      label: "Mode Deterministik",
    });
  });
  container.querySelector("#btn-open-clone-alerts")?.addEventListener("click", (ev) => {
    const src = (ev.currentTarget as HTMLButtonElement).dataset.sourceEntity ?? "";
    handlers.onOpenModal({
      kind: "alert_clone",
      targetId: src,
      title: "Salin Aturan ke Unit Lain",
      label: src,
    });
  });
  container.querySelector("#btn-open-reset-alerts")?.addEventListener("click", (ev) => {
    const tgt = (ev.currentTarget as HTMLButtonElement).dataset.targetEntity ?? "";
    handlers.onOpenModal({
      kind: "alert_reset",
      targetId: tgt,
      title: "Reset Aturan ke Bawaan",
      label: tgt,
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-wa-unbind]").forEach((btn) => {
    btn.addEventListener("click", () => {
      handlers.onOpenModal({
        kind: "wa_unbind",
        targetId: btn.dataset.adminWaUnbind ?? "",
        title: "Cabut Tautan WhatsApp",
        label: btn.dataset.label ?? "",
      });
    });
  });

  // Aksi langsung non-destruktif
  container.querySelectorAll<HTMLButtonElement>("[data-admin-llm-test]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.adminLlmTest ?? "";
      if (pid) void handlers.onTestLlmProfile(pid);
    });
  });
  container.querySelectorAll<HTMLButtonElement>("[data-admin-wa-test]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const uid = btn.dataset.adminWaTest ?? "";
      if (uid) void handlers.onTestAdminUserWa(uid);
    });
  });

  // Tutup Panel Samping & Modal
  const drawerBackdrop = container.querySelector<HTMLElement>("#admin-side-panel-backdrop");
  drawerBackdrop?.addEventListener("click", (ev) => {
    if (ev.target === drawerBackdrop) handlers.onCloseDrawer();
  });
  container.querySelector("#btn-close-admin-drawer")?.addEventListener("click", () => handlers.onCloseDrawer());
  container.querySelector("#btn-cancel-admin-drawer")?.addEventListener("click", () => handlers.onCloseDrawer());

  const modalBackdrop = container.querySelector<HTMLElement>("#admin-modal-backdrop");
  modalBackdrop?.addEventListener("click", (ev) => {
    if (ev.target === modalBackdrop) handlers.onCloseModal();
  });
  container.querySelector("#btn-close-admin-modal")?.addEventListener("click", () => handlers.onCloseModal());
  container.querySelector("#btn-cancel-admin-modal")?.addEventListener("click", () => handlers.onCloseModal());
  container.querySelector("#btn-confirm-admin-modal")?.addEventListener("click", () => {
    const m = state.adminModal;
    if (!m) return;
    if (m.kind === "user_deactivate") void handlers.onUpdateUser(m.targetId, { is_active: false });
    else if (m.kind === "user_reactivate") void handlers.onUpdateUser(m.targetId, { is_active: true });
    else if (m.kind === "user_delete") void handlers.onDeleteUser(m.targetId);
    else if (m.kind === "entity_archive") void handlers.onUpdateEntity(m.targetId, { is_active: false });
    else if (m.kind === "entity_reactivate") void handlers.onUpdateEntity(m.targetId, { is_active: true });
    else if (m.kind === "entity_delete") void handlers.onDeleteEntity(m.targetId);
    else if (m.kind === "llm_delete") void handlers.onDeleteLlmProfile(m.targetId);
    else if (m.kind === "llm_reset") void handlers.onResetLlmDeterministic();
    else if (m.kind === "alert_reset") void handlers.onResetAlertRules(m.targetId);
    else if (m.kind === "alert_clone") {
      const targets = Array.from(
        container.querySelectorAll<HTMLInputElement>('input[name="clone_target"]:checked'),
      ).map((el) => el.value);
      if (targets.length > 0) void handlers.onCloneAlertRules(m.targetId, targets);
    } else if (m.kind === "wa_unbind") void handlers.onUnbindAdminUserWa(m.targetId);
  });

  // Form Panel Samping: Operator
  const userForm = container.querySelector<HTMLFormElement>("#admin-user-drawer-form");
  if (userForm) {
    userForm.querySelectorAll<HTMLButtonElement>("[data-role-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.dataset.rolePreset;
        userForm.querySelectorAll<HTMLInputElement>("input[data-matrix-ent]").forEach((cb) => {
          const isGroup = cb.dataset.matrixGroup === "1";
          const perm = cb.dataset.matrixPerm as Permission;
          if (preset === "admin_group") cb.checked = true;
          else if (preset === "analyst_unit") cb.checked = !isGroup && (perm === "read" || perm === "edit" || perm === "run");
          else if (preset === "viewer") cb.checked = perm === "read";
          else cb.checked = false;
        });
      });
    });
    userForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const fd = new FormData(userForm);
      const scopes = readScopeMatrixFromForm(userForm);
      if (scopes.length === 0) return;
      const targetId = userForm.dataset.targetId ?? "";
      const fullName = String(fd.get("full_name") ?? "").trim();
      const password = String(fd.get("password") ?? "");
      if (targetId) {
        const payload: { full_name?: string; password?: string; scopes: AdminScopeGrantInput[] } = {
          full_name: fullName,
          scopes,
        };
        if (password.trim()) payload.password = password;
        void handlers.onUpdateUser(targetId, payload);
      } else {
        void handlers.onCreateUser({
          username: String(fd.get("username") ?? "").trim(),
          full_name: fullName,
          password,
          scopes,
        });
      }
    });
  }

  // Form Panel Samping: Entitas
  const entForm = container.querySelector<HTMLFormElement>("#admin-entity-drawer-form");
  if (entForm) {
    const levelSel = entForm.querySelector<HTMLSelectElement>("#adm-ent-level");
    const parentWrap = entForm.querySelector<HTMLElement>("#adm-ent-parent-wrap");
    levelSel?.addEventListener("change", () => {
      if (parentWrap) parentWrap.style.display = levelSel.value === "branch" ? "" : "none";
    });
    entForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const fd = new FormData(entForm);
      const targetId = entForm.dataset.targetId ?? "";
      const level = (String(fd.get("entity_level") ?? "unit") === "branch" ? "branch" : "unit") as "unit" | "branch";
      const aliases = String(fd.get("wa_aliases") ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const erpRaw = String(fd.get("erp_branch_code") ?? "").trim();
      const parentRaw = String(fd.get("parent_entity_id") ?? "").trim();
      const floor = Math.max(14, Number(fd.get("min_cash_floor_days") ?? 14));
      if (targetId) {
        void handlers.onUpdateEntity(targetId, {
          entity_name: String(fd.get("entity_name") ?? "").trim(),
          sector: String(fd.get("sector") ?? "other_sector") as AdminEntitySector,
          min_cash_floor_days: floor,
          entity_level: level,
          parent_entity_id: level === "branch" ? parentRaw || null : null,
          reporting_scope: String(fd.get("reporting_scope") ?? "full_5_fat") as ReportingScope,
          wa_aliases: aliases,
          erp_branch_code: erpRaw || null,
        });
      } else {
        void handlers.onCreateEntity({
          entity_id: String(fd.get("entity_id") ?? "").trim(),
          entity_name: String(fd.get("entity_name") ?? "").trim(),
          sector: String(fd.get("sector") ?? "other_sector") as AdminEntitySector,
          min_cash_floor_days: floor,
          entity_level: level,
          parent_entity_id: level === "branch" ? parentRaw || null : null,
          reporting_scope: String(fd.get("reporting_scope") ?? "full_5_fat") as ReportingScope,
          wa_aliases: aliases,
          erp_branch_code: erpRaw || null,
          is_active: true,
        });
      }
    });
  }

  // Form Panel Samping: LLM
  const llmForm = container.querySelector<HTMLFormElement>("#admin-llm-drawer-form");
  if (llmForm) {
    const provSel = llmForm.querySelector<HTMLSelectElement>("#adm-llm-provider");
    const urlWrap = llmForm.querySelector<HTMLElement>("#adm-llm-url-wrap");
    const keyWrap = llmForm.querySelector<HTMLElement>("#adm-llm-key-wrap");
    const modelInput = llmForm.querySelector<HTMLInputElement>("#adm-llm-model");
    provSel?.addEventListener("change", () => {
      const val = provSel.value as LlmProviderKey;
      if (urlWrap) urlWrap.style.display = val === "ollama" ? "" : "none";
      if (keyWrap) keyWrap.style.display = val === "gemini" ? "" : "none";
      if (modelInput && !modelInput.disabled) {
        if (val === "ollama") modelInput.value = "qwen2.5:7b";
        else if (val === "gemini") modelInput.value = "gemini-2.5-flash-lite";
        else modelInput.value = "deterministic";
      }
    });
    llmForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const fd = new FormData(llmForm);
      const targetId = llmForm.dataset.targetId ?? "";
      const existingProf = targetId
        ? state.adminLlmProfiles.find((p) => p.profile_id === targetId) ?? null
        : null;
      const provider = (existingProf?.is_system_default
        ? "deterministic"
        : String(fd.get("provider") ?? existingProf?.provider ?? "gemini")) as LlmProviderKey;
      const apiKeyRaw = String(fd.get("api_key") ?? "").trim();
      const clearKey = fd.get("clear_api_key") === "on";
      const timeoutSec = Math.max(3, Math.min(120, Number(fd.get("timeout_sec") ?? 15)));
      const maxDaily = Math.max(0, Number(fd.get("max_daily_calls") ?? 250));
      if (targetId) {
        const payload: AdminUpdateLlmProfileRequest = {
          profile_name: String(fd.get("profile_name") ?? "").trim(),
          role: String(fd.get("role") ?? "standby") as LlmProfileRole,
          timeout_sec: timeoutSec,
          max_daily_calls: maxDaily,
          clear_api_key: clearKey,
        };
        if (!existingProf?.is_system_default) {
          payload.provider = provider;
          payload.model_name = String(fd.get("model_name") ?? "").trim() || undefined;
          payload.base_url = String(fd.get("base_url") ?? "").trim();
        }
        if (apiKeyRaw) payload.api_key = apiKeyRaw;
        void handlers.onUpdateLlmProfile(targetId, payload);
      } else {
        void handlers.onCreateLlmProfile({
          profile_name: String(fd.get("profile_name") ?? "").trim(),
          provider,
          model_name: String(fd.get("model_name") ?? "").trim() || null,
          base_url: String(fd.get("base_url") ?? "").trim(),
          api_key: apiKeyRaw || null,
          timeout_sec: timeoutSec,
          max_daily_calls: maxDaily,
          role: String(fd.get("role") ?? "standby") as LlmProfileRole,
        });
      }
    });
  }

  // Form Panel Samping: Tautan WhatsApp
  const waForm = container.querySelector<HTMLFormElement>("#admin-wa-drawer-form");
  if (waForm) {
    const profSel = waForm.querySelector<HTMLSelectElement>("#adm-wa-profile");
    profSel?.addEventListener("change", () => {
      const defaults = presetDigestDefaults(profSel.value as WaRecipientRoleProfile);
      for (const item of WA_DIGEST_ITEMS) {
        const cb = waForm.querySelector<HTMLInputElement>(`input[name="${item.field}"]`);
        if (cb) cb.checked = defaults[item.field];
      }
    });
    waForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const userId = waForm.dataset.targetId ?? "";
      if (!userId) return;
      const fd = new FormData(waForm);
      const phone = String(fd.get("whatsapp_e164") ?? "").trim();
      const prefs: AdminWhatsappPreferencesRequest = {
        recipient_role_profile: String(fd.get("recipient_role_profile") ?? "auto") as WaRecipientRoleProfile,
        digest_daily_cash: fd.get("digest_daily_cash") === "on",
        digest_urgent_bills: fd.get("digest_urgent_bills") === "on",
        digest_weekly_cash: fd.get("digest_weekly_cash") === "on",
        digest_monthly_report: fd.get("digest_monthly_report") === "on",
      };
      if (phone) {
        void handlers.onBindAdminUserWa(userId, phone, prefs);
      } else {
        void handlers.onUpdateAdminUserWaPrefs(userId, prefs);
      }
    });
  }

  // Sub-tab Aturan Pengingat
  const alertEntSel = container.querySelector<HTMLSelectElement>("#admin-alert-entity-select");
  alertEntSel?.addEventListener("change", () => void handlers.onSelectAdminAlertEntity(alertEntSel.value));
  const alertForm = container.querySelector<HTMLFormElement>("#admin-alert-rules-form");
  alertForm?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const entityId = alertForm.dataset.entityId ?? "";
    if (!entityId) return;
    const fd = new FormData(alertForm);
    const items: AlertRuleItemInput[] = DEFAULT_ADMIN_RULES.map((def) => {
      const key = def.rule_key as AlertRuleKey;
      const channels: AlertChannel[] = [];
      if (fd.get(`ch_web_${key}`) === "on") channels.push("web");
      if (fd.get(`ch_wa_${key}`) === "on") channels.push("whatsapp");
      if (channels.length === 0) channels.push("web");
      const rawDays = fd.get(`days_${key}`);
      const rawPct = fd.get(`pct_${key}`);
      return {
        rule_key: key,
        enabled: fd.get(`enabled_${key}`) === "on",
        schedule_wib: String(fd.get(`schedule_${key}`) ?? def.schedule_wib),
        threshold_days: rawDays !== null ? Math.max(0, Number(rawDays)) : null,
        threshold_pct: rawPct !== null ? (parseNumeric(String(rawPct)) ?? 0).toFixed(2) : null,
        channels,
      };
    });
    void handlers.onSaveAlertRules(entityId, items);
  });

  // Sub-tab Gateway & Penjadwal
  container.querySelector("#btn-reload-bot-status")?.addEventListener("click", () => void handlers.onReloadBotStatus());
  container.querySelector("#btn-reload-scheduler")?.addEventListener("click", () => void handlers.onReloadScheduler());
  const dryRunCb = container.querySelector<HTMLInputElement>("#admin-sched-dry-run");
  dryRunCb?.addEventListener("change", () => handlers.onToggleSchedulerDryRun(dryRunCb.checked));
  container.querySelectorAll<HTMLButtonElement>("[data-admin-sched-run]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const job = btn.dataset.adminSchedRun as SchedulerJobType;
      void handlers.onRunSchedulerNow(job, state.adminSchedulerDryRun);
    });
  });
  const schedForm = container.querySelector<HTMLFormElement>("#admin-scheduler-form");
  schedForm?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const fd = new FormData(schedForm);
    void handlers.onSaveScheduler({
      enabled: fd.get("enabled") === "on",
      send_whatsapp_live: fd.get("send_whatsapp_live") === "on",
      sync_interval_minutes: Math.max(15, Math.min(60, Number(fd.get("sync_interval_minutes") ?? 30))),
      weekly_enabled: fd.get("weekly_enabled") === "on",
      weekly_day_of_week: Math.max(1, Math.min(7, Number(fd.get("weekly_day_of_week") ?? 1))),
      weekly_time_wib: String(fd.get("weekly_time_wib") ?? "08:00"),
      monthly_enabled: fd.get("monthly_enabled") === "on",
      monthly_day_of_month: Math.max(1, Math.min(28, Number(fd.get("monthly_day_of_month") ?? 1))),
      monthly_time_wib: String(fd.get("monthly_time_wib") ?? "08:30"),
    });
  });
}
