import type {
  ApprovalActionType,
  ApprovalDecision,
  ApprovalTicketItem,
  AssistantCitationItem,
  AssistantMessageItem,
  AssistantThreadEntry,
} from "../api/types";
import type { AppState } from "../state";
import { activeScope } from "../state";
import { esc, fmtCycleLabel, fmtCyclePeriodLabel } from "../utils/format";

export interface AssistantHandlers {
  onToggleAssistant: (open: boolean) => void;
  onSendAssistantMessage: (message: string) => Promise<void>;
  onResetAssistantThread: () => Promise<void>;
  onToggleAssistantCitation: (msgId: string) => void;
  onDecideApproval: (ticketCode: string, decision: ApprovalDecision, note: string) => Promise<void>;
}

function approvalActionLabel(actionType: ApprovalActionType): string {
  return actionType === "publish_report" ? "Penerbitan Laporan Resmi" : "Pengesahan Koreksi";
}

export const ASSISTANT_LOADING_STEPS = [
  "Membaca laporan Decimal",
  "Mengecek varians dan catatan unit",
  "Memverifikasi audit angka",
];

const QUICK_PROMPTS = [
  { label: "Ringkas varians BvA", text: "Ringkas varians BvA laba usaha pada periode aktif." },
  { label: "Cek lantai kas 14 hari", text: "Periksa status kas likuid dan batas aman kas 14 hari unit ini." },
  { label: "Delta beban terbesar", text: "Sebutkan pos beban dengan selisih terbesar terhadap anggaran." },
];

export const TOOL_LABELS: Record<string, string> = {
  get_financial_statement_summary: "Ringkasan 5 Laporan",
  get_variance_findings: "Temuan Varians",
  get_account_drilldown_lines: "Rincian Jurnal Akun",
  get_cash_and_payables_status: "Kas & Utang Pemasok",
  get_ar_and_bank_recon_status: "Piutang & Rekonsiliasi Bank",
  get_entity_context_packet: "Konteks Entitas",
  compute_financial_metrics: "Kalkulator Metrik Decimal",
  compare_entities_metrics: "Bandingkan Antarunit",
  get_multi_period_trend: "Tren Multi-Periode",
  search_company_knowledge: "Pengetahuan Perusahaan",
};

function toolLabel(raw: string): string {
  return TOOL_LABELS[raw] ?? raw.replace(/_/g, " ");
}

function renderMultilineSafe(text: string): string {
  return esc(text).replace(/\n/g, "<br>");
}

function renderCitationsHtml(
  msgId: string,
  citations: AssistantCitationItem[] | undefined,
  isExpanded: boolean,
): string {
  if (!citations || citations.length === 0) return "";
  const safeId = msgId.replace(/[^a-zA-Z0-9_-]/g, "-");
  const panelHtml = isExpanded
    ? `<div class="assistant-citation-panel" id="ast-cite-panel-${esc(safeId)}" role="region" aria-label="Rincian sumber bukti">
        ${citations
          .map((c) => {
            const shaShort = c.source_sha256 ? c.source_sha256.slice(0, 8) : "";
            return `
              <div class="assistant-citation-item">
                <div class="assistant-citation-item-top">
                  <span class="assistant-citation-tool">${esc(toolLabel(c.tool))}</span>
                  ${shaShort ? `<span class="assistant-citation-sha tabular">SHA-256: ${esc(shaShort)}</span>` : ""}
                </div>
                <div class="assistant-citation-meta tabular">${esc(c.entity_id)} | ${esc(c.period_id)}</div>
                <div class="assistant-citation-label">${esc(c.label)}</div>
              </div>
            `;
          })
          .join("")}
      </div>`
    : "";

  return `
    <div class="assistant-citations-bar">
      <button
        type="button"
        class="assistant-citation-toggle"
        data-citation-toggle="${esc(msgId)}"
        aria-expanded="${isExpanded}"
        aria-controls="ast-cite-panel-${esc(safeId)}"
      >Bukti (${citations.length})</button>
    </div>
    ${panelHtml}
  `;
}

function renderMessageRowHtml(msg: AssistantMessageItem, citationExpanded: boolean): string {
  if (msg.role === "user") {
    return `
      <div class="assistant-msg is-user">
        <div class="assistant-bubble">${renderMultilineSafe(msg.text)}</div>
        <span class="assistant-msg-time">${esc(msg.timestamp)}</span>
      </div>
    `;
  }

  const verifiedBadge =
    msg.audit_status === "verified"
      ? `<span class="assistant-audit-badge">Teraudit Decimal</span>`
      : msg.blocked
        ? `<span class="assistant-blocked-badge">Dibatasi Keamanan</span>`
        : "";

  const toolsHtml =
    msg.graph_used === "investigation_graph" && msg.tools_called && msg.tools_called.length > 0
      ? `<div class="assistant-tools-row" aria-label="Alat penelusuran yang dipanggil">${msg.tools_called
          .map((t) => `<span class="assistant-tool-chip">${esc(toolLabel(t))}</span>`)
          .join("")}</div>`
      : "";

  const metaParts: string[] = [];
  if (msg.llm_mode) metaParts.push(`Mode: ${msg.llm_mode}`);
  if (msg.source_sha256) metaParts.push(`SHA-256: ${msg.source_sha256.slice(0, 8)}`);
  if (msg.security_category) metaParts.push(`Kategori: ${msg.security_category}`);
  const footnote = metaParts.length
    ? `<div class="assistant-msg-footnote tabular">${esc(metaParts.join(" | "))}</div>`
    : "";

  return `
    <div class="assistant-msg is-bot">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Asisten veriFAT</span>
          ${verifiedBadge}
        </div>
        <div class="assistant-msg-copy tabular">${renderMultilineSafe(msg.text)}</div>
        ${toolsHtml}
        ${renderCitationsHtml(msg.id, msg.citations, citationExpanded)}
        ${footnote}
      </div>
      <span class="assistant-msg-time">${esc(msg.timestamp)}</span>
    </div>
  `;
}

function renderLoadingStepTrackerHtml(activeIndex: number): string {
  const checkSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const rows = ASSISTANT_LOADING_STEPS.map((label, idx) => {
    const isDone = idx < activeIndex;
    const isActive = idx === activeIndex;
    const cls = isDone ? "is-done" : isActive ? "is-active" : "";
    const mark = isDone ? checkSvg : String(idx + 1);
    return `
      <div class="assistant-step-item ${cls}" data-ast-step="${idx}">
        <span class="assistant-step-mark" aria-hidden="true">${mark}</span>
        <span>${idx + 1}. ${esc(label)}</span>
      </div>
    `;
  }).join("");

  return `
    <div class="assistant-msg is-bot" id="assistant-loading-card" role="status" aria-live="polite">
      <div class="assistant-bubble assistant-loading-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Memproses Jawaban</span>
        </div>
        <div class="assistant-step-tracker">${rows}</div>
        <div class="assistant-skel-stack" aria-hidden="true">
          <div class="skel-dark-line w-85"></div>
          <div class="skel-dark-line w-65"></div>
          <div class="skel-dark-line h-block"></div>
        </div>
      </div>
    </div>
  `;
}

function renderApprovalStripHtml(state: AppState): string {
  const isDemo = Boolean(state.session?.is_demo);
  const items = state.pendingApprovals.filter((t) => t.entity_id === state.entityId);
  if (items.length === 0) return "";

  const cardsHtml = items
    .map((ticket: ApprovalTicketItem) => {
      const isBusy = state.approvalBusyCode === ticket.ticket_code;
      const isDisabled = isDemo || !ticket.can_decide || isBusy;
      const reasonText = isDemo
        ? "Mode Demo baca-saja"
        : !ticket.can_decide
          ? ticket.cannot_decide_reason || "Anda tidak dapat memutuskan tiket ini."
          : "";
      return `
        <div class="assistant-approval-card" data-dock-approval-card="${esc(ticket.ticket_code)}">
          <div class="assistant-approval-top">
            <span class="assistant-approval-code tabular">${esc(ticket.ticket_code)}</span>
            <span class="assistant-approval-type">${esc(approvalActionLabel(ticket.action_type))}</span>
          </div>
          <p class="assistant-approval-summary">${esc(ticket.summary_label)}</p>
          ${reasonText ? `<p class="assistant-approval-reason">${esc(reasonText)}</p>` : ""}
          <div class="assistant-approval-actions">
            <button
              type="button"
              class="assistant-apr-btn is-approve"
              data-dock-approval-decision="approve"
              data-ticket-code="${esc(ticket.ticket_code)}"
              ${isDisabled ? "disabled" : ""}
              ${isBusy ? 'aria-busy="true"' : ""}
            >${isBusy ? "Memproses..." : "Setujui"}</button>
            <button
              type="button"
              class="assistant-apr-btn is-reject"
              data-dock-approval-decision="reject"
              data-ticket-code="${esc(ticket.ticket_code)}"
              ${isDisabled ? "disabled" : ""}
              ${isBusy ? 'aria-busy="true"' : ""}
            >${isBusy ? "Memproses..." : "Tolak"}</button>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <div class="assistant-approval-strip" id="assistant-approval-strip" role="region" aria-label="Persetujuan tertunda unit aktif">
      <div class="assistant-approval-head">
        <span class="assistant-approval-heading">Persetujuan Tertunda</span>
        <span class="assistant-approval-count tabular">${items.length}</span>
      </div>
      ${cardsHtml}
    </div>
  `;
}

function renderThreadEntryHtml(entry: AssistantThreadEntry, expandedCitationMsgId: string | null): string {
  if (entry.kind === "context_switch") {
    return `
      <div class="assistant-context-divider" role="separator" data-ctx-switch="${esc(entry.id)}">
        <span>Konteks layar beralih ke: <strong>${esc(entry.entity_name)}</strong> | <span class="tabular">${esc(entry.period_label)}</span></span>
      </div>
    `;
  }
  return renderMessageRowHtml(entry, expandedCitationMsgId === entry.id);
}

function renderMessagesInnerHtml(state: AppState): string {
  const entityName = activeScope(state)?.entity_name ?? state.entityId;
  const periodLabel = fmtCyclePeriodLabel(state.period, state.cycle);

  const welcomeHtml = `
    <div class="assistant-msg is-bot assistant-welcome">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Asisten veriFAT</span>
          <span class="assistant-context-pill">Konteks Aktif</span>
        </div>
        <p class="assistant-msg-copy">Tanyakan varians anggaran, posisi kas likuid, tagihan jatuh tempo, atau catatan konteks untuk <strong>${esc(entityName)}</strong> pada periode <strong>${esc(periodLabel)}</strong>.</p>
      </div>
    </div>
  `;

  const msgsHtml = state.assistantThread
    .map((entry) => renderThreadEntryHtml(entry, state.assistantExpandedCitationMsgId))
    .join("");
  const loadingHtml = state.assistantSending ? renderLoadingStepTrackerHtml(state.assistantStepIndex) : "";
  const errHtml = state.assistantError
    ? `<div class="assistant-error-box" role="alert">${esc(state.assistantError)}</div>`
    : "";

  return `${welcomeHtml}${msgsHtml}${loadingHtml}${errHtml}`;
}

export function renderAssistantDockHtml(state: AppState): string {
  if (!state.session) return "";

  const scope = activeScope(state);
  const entityName = scope?.entity_name ?? state.entityId;
  const cycleLabel = fmtCycleLabel(state.cycle);
  const periodLabel = fmtCyclePeriodLabel(state.period, state.cycle);
  const isOpen = state.assistantOpen;
  const isClosing = state.assistantClosing;
  const isSending = state.assistantSending;

  const panelClass = isOpen
    ? "assistant-panel is-open"
    : isClosing
      ? "assistant-panel is-closing"
      : "assistant-panel";

  const hintText = isSending
    ? "Jawaban sedang diproses. Pengiriman pesan berikutnya dibuka setelah selesai."
    : "Enter untuk kirim, Shift+Enter baris baru, Escape untuk menutup.";

  return `
    <div class="assistant-dock-root no-print" id="assistant-dock-root">
      <button
        type="button"
        class="assistant-launcher ${isOpen ? "is-hidden" : ""}"
        id="assistant-launcher"
        aria-expanded="${isOpen}"
        aria-controls="assistant-panel"
        aria-label="Buka Asisten veriFAT"
      >
        <span class="assistant-launcher-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
        </span>
        <span>Asisten veriFAT</span>
      </button>

      <aside
        class="${panelClass}"
        id="assistant-panel"
        role="dialog"
        aria-modal="false"
        aria-labelledby="assistant-title"
        aria-hidden="${!isOpen}"
      >
        <div class="assistant-header assistant-stagger-1">
          <div class="assistant-head-left">
            <div class="assistant-avatar" aria-hidden="true">vF</div>
            <div class="assistant-title-wrap">
              <h2 class="assistant-title" id="assistant-title">Asisten veriFAT</h2>
              <p class="assistant-subtitle" id="assistant-subtitle">Analisis teraudit untuk unit aktif</p>
            </div>
          </div>
          <div class="assistant-head-actions">
            <button
              type="button"
              class="assistant-new-thread-btn"
              id="btn-assistant-new-thread"
              aria-label="Mulai percakapan baru"
              ${isSending ? 'disabled aria-busy="true"' : ""}
            >Percakapan Baru</button>
            <button
              type="button"
              class="assistant-close-btn"
              id="btn-assistant-close"
              aria-label="Tutup panel asisten"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </div>

        <div class="assistant-context-bar assistant-stagger-2" id="assistant-context-bar" aria-label="Konteks laporan aktif">
          <span class="assistant-ctx-chip">${esc(entityName)}</span>
          <span class="assistant-ctx-chip">${esc(cycleLabel)}</span>
          <span class="assistant-ctx-chip tabular">${esc(periodLabel)}</span>
        </div>

        <div class="assistant-approval-slot" id="assistant-approval-slot">${renderApprovalStripHtml(state)}</div>

        <div
          class="assistant-messages assistant-stagger-3"
          id="assistant-messages"
          role="log"
          aria-live="polite"
          aria-label="Riwayat percakapan asisten"
        >
          ${renderMessagesInnerHtml(state)}
        </div>

        <div class="assistant-quick-chips assistant-stagger-4" aria-label="Pertanyaan cepat">
          ${QUICK_PROMPTS.map(
            (q) =>
              `<button type="button" class="assistant-chip" data-assistant-prompt="${esc(q.text)}" ${isSending ? 'disabled aria-busy="true"' : ""}>${esc(q.label)}</button>`,
          ).join("")}
        </div>

        <div class="assistant-composer assistant-stagger-4">
          <form class="assistant-composer-form" id="assistant-form" novalidate>
            <label for="assistant-input" class="sr-only">Tulis pertanyaan keuangan</label>
            <textarea
              id="assistant-input"
              class="assistant-input"
              rows="1"
              maxlength="1000"
              placeholder="Tanyakan varians, kas, atau akun..."
              aria-describedby="assistant-composer-hint"
              ${isSending ? 'disabled aria-busy="true"' : ""}
            ></textarea>
            <button
              type="submit"
              class="assistant-send-btn"
              id="assistant-send-btn"
              aria-label="${isSending ? "Memproses pertanyaan" : "Kirim pertanyaan"}"
              ${isSending ? 'disabled aria-busy="true"' : ""}
            >${isSending ? "Memproses..." : "Kirim"}</button>
          </form>
          <p class="assistant-composer-hint ${isSending ? "is-busy" : ""}" id="assistant-composer-hint" role="status" aria-live="polite">${esc(hintText)}</p>
        </div>
      </aside>
    </div>
  `;
}

export function syncAssistantDockDom(
  state: AppState,
  options?: { scrollBottom?: boolean },
): boolean {
  const root = document.getElementById("assistant-dock-root");
  const launcher = document.getElementById("assistant-launcher") as HTMLButtonElement | null;
  const panel = document.getElementById("assistant-panel") as HTMLElement | null;
  const ctxBar = document.getElementById("assistant-context-bar");
  const msgs = document.getElementById("assistant-messages");
  const input = document.getElementById("assistant-input") as HTMLTextAreaElement | null;
  const sendBtn = document.getElementById("assistant-send-btn") as HTMLButtonElement | null;
  const newThreadBtn = document.getElementById("btn-assistant-new-thread") as HTMLButtonElement | null;
  const hint = document.getElementById("assistant-composer-hint");
  if (!root || !launcher || !panel || !msgs || !input || !sendBtn || !hint) return false;

  const isOpen = state.assistantOpen;
  const isClosing = state.assistantClosing;
  const isSending = state.assistantSending;

  launcher.classList.toggle("is-hidden", isOpen);
  launcher.setAttribute("aria-expanded", String(isOpen));

  panel.classList.toggle("is-open", isOpen);
  panel.classList.toggle("is-closing", !isOpen && isClosing);
  panel.setAttribute("aria-hidden", String(!isOpen));

  if (ctxBar) {
    const scope = activeScope(state);
    const entityName = scope?.entity_name ?? state.entityId;
    const cycleLabel = fmtCycleLabel(state.cycle);
    const periodLabel = fmtCyclePeriodLabel(state.period, state.cycle);
    ctxBar.innerHTML = `
      <span class="assistant-ctx-chip">${esc(entityName)}</span>
      <span class="assistant-ctx-chip">${esc(cycleLabel)}</span>
      <span class="assistant-ctx-chip tabular">${esc(periodLabel)}</span>
    `;
  }

  const approvalSlot = document.getElementById("assistant-approval-slot");
  if (approvalSlot) {
    approvalSlot.innerHTML = renderApprovalStripHtml(state);
  }

  msgs.innerHTML = renderMessagesInnerHtml(state);
  if (options?.scrollBottom !== false) {
    msgs.scrollTop = msgs.scrollHeight;
  }

  input.disabled = isSending;
  sendBtn.disabled = isSending;
  if (newThreadBtn) {
    newThreadBtn.disabled = isSending;
    if (isSending) {
      newThreadBtn.setAttribute("aria-busy", "true");
    } else {
      newThreadBtn.removeAttribute("aria-busy");
    }
  }
  sendBtn.textContent = isSending ? "Memproses..." : "Kirim";
  sendBtn.setAttribute("aria-label", isSending ? "Memproses pertanyaan" : "Kirim pertanyaan");

  if (isSending) {
    input.setAttribute("aria-busy", "true");
    sendBtn.setAttribute("aria-busy", "true");
  } else {
    input.removeAttribute("aria-busy");
    sendBtn.removeAttribute("aria-busy");
  }

  root.querySelectorAll<HTMLButtonElement>(".assistant-chip").forEach((chip) => {
    chip.disabled = isSending;
    if (isSending) {
      chip.setAttribute("aria-busy", "true");
    } else {
      chip.removeAttribute("aria-busy");
    }
  });

  hint.textContent = isSending
    ? "Jawaban sedang diproses. Pengiriman pesan berikutnya dibuka setelah selesai."
    : "Enter untuk kirim, Shift+Enter baris baru, Escape untuk menutup.";
  hint.classList.toggle("is-busy", isSending);

  return true;
}

export function bindAssistantDock(
  container: HTMLElement,
  state: AppState,
  handlers: AssistantHandlers,
): void {
  const launcher = container.querySelector<HTMLButtonElement>("#assistant-launcher");
  const closeBtn = container.querySelector<HTMLButtonElement>("#btn-assistant-close");
  const newThreadBtn = container.querySelector<HTMLButtonElement>("#btn-assistant-new-thread");
  const form = container.querySelector<HTMLFormElement>("#assistant-form");
  const input = container.querySelector<HTMLTextAreaElement>("#assistant-input");

  launcher?.addEventListener("click", () => {
    handlers.onToggleAssistant(true);
  });

  closeBtn?.addEventListener("click", () => {
    handlers.onToggleAssistant(false);
  });

  newThreadBtn?.addEventListener("click", () => {
    if (state.assistantSending) return;
    void handlers.onResetAssistantThread();
  });

  const submitCurrent = () => {
    if (state.assistantSending) return;
    const text = input?.value.trim() ?? "";
    if (!text) {
      input?.focus();
      return;
    }
    if (input) input.value = "";
    void handlers.onSendAssistantMessage(text);
  };

  form?.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (state.assistantSending) return;
    submitCurrent();
  });

  input?.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && !ev.shiftKey) {
      ev.preventDefault();
      if (state.assistantSending) return;
      submitCurrent();
    }
  });

  container.querySelectorAll<HTMLButtonElement>(".assistant-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (state.assistantSending) return;
      const prompt = chip.dataset.assistantPrompt?.trim() ?? "";
      if (!prompt) return;
      void handlers.onSendAssistantMessage(prompt);
    });
  });

  const approvalSlot = container.querySelector<HTMLElement>("#assistant-approval-slot");
  approvalSlot?.addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-dock-approval-decision]");
    if (!btn || btn.disabled) return;
    const ticketCode = btn.dataset.ticketCode;
    const decision = btn.dataset.dockApprovalDecision as ApprovalDecision;
    if (!ticketCode || (decision !== "approve" && decision !== "reject")) return;
    void handlers.onDecideApproval(ticketCode, decision, "");
  });

  const msgs = container.querySelector<HTMLElement>("#assistant-messages");
  msgs?.addEventListener("click", (ev) => {
    const toggleBtn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-citation-toggle]");
    if (!toggleBtn) return;
    const msgId = toggleBtn.dataset.citationToggle;
    if (!msgId) return;
    handlers.onToggleAssistantCitation(msgId);
  });
  if (msgs) {
    msgs.scrollTop = msgs.scrollHeight;
  }
}
