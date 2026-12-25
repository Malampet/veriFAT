import type {
  ApprovalActionType,
  ApprovalDecision,
  ApprovalTicketItem,
  AssistantCitationItem,
  AssistantMessageItem,
  AssistantThreadEntry,
  Cycle,
} from "../api/types";
import type { AppState } from "../state";
import { activeScope, allowedCyclesForScope } from "../state";
import { esc, fmtCycleLabel, periodOptionsForCycle } from "../utils/format";

export interface AssistantHandlers {
  onToggleAssistant: (open: boolean) => void;
  onToggleAssistantExpand: (expanded: boolean) => void;
  onToggleAssistantQuickPrompts: (open: boolean) => void;
  onChangeAssistantCycle: (cycle: Cycle) => void;
  onChangeAssistantPeriod: (period: string) => void;
  onSendAssistantMessage: (message: string) => Promise<void>;
  onToggleAssistantCitation: (msgId: string) => void;
  onDecideApproval: (ticketCode: string, decision: ApprovalDecision, note: string) => Promise<void>;
}

const DEFAULT_ASSISTANT_PERIODS = [
  "2026-12",
  "2026-11",
  "2026-10",
  "2026-09",
  "2026-08",
  "2026-07",
  "2026-06",
  "2026-05",
  "2026-04",
  "2026-03",
  "2026-02",
  "2026-01",
];

const FIANCE_MONOGRAM_SVG = `<svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <rect x="6" y="5" width="20" height="4.4" rx="2.2" fill="#FFFFFF"/>
  <rect x="6" y="13.5" width="14.5" height="4.4" rx="2.2" fill="#C7D5FE"/>
  <rect x="6" y="5" width="4.6" height="22" rx="2.3" fill="#FFFFFF"/>
  <circle cx="23.5" cy="23.5" r="3.4" fill="#86EFAC"/>
</svg>`;

const EXPAND_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="15 3 21 3 21 9"></polyline>
  <polyline points="9 21 3 21 3 15"></polyline>
  <line x1="21" y1="3" x2="14" y2="10"></line>
  <line x1="3" y1="21" x2="10" y2="14"></line>
</svg>`;

const COLLAPSE_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="4 14 10 14 10 20"></polyline>
  <polyline points="20 10 14 10 14 4"></polyline>
  <line x1="14" y1="10" x2="21" y2="3"></line>
  <line x1="3" y1="21" x2="10" y2="14"></line>
</svg>`;

const CLOSE_ICON_SVG = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <line x1="18" y1="6" x2="6" y2="18"></line>
  <line x1="6" y1="6" x2="18" y2="18"></line>
</svg>`;

const QUICK_PROMPTS: ReadonlyArray<string> = [
  "Ringkas kondisi periode ini",
  "Penyimpangan terbesar vs anggaran",
  "Kecukupan kas 14 hari",
];

function approvalActionLabel(actionType: ApprovalActionType): string {
  return actionType === "publish_report" ? "Penerbitan Laporan Resmi" : "Pengesahan Koreksi";
}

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

function isNearBottom(el: HTMLElement): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= 80;
}

function renderContextPickersInnerHtml(state: AppState): {
  entityName: string;
  cycleOptionsHtml: string;
  periodOptionsHtml: string;
} {
  const scope = activeScope(state);
  const entityName = scope?.entity_name ?? state.entityId;
  const cycles = allowedCyclesForScope(scope);
  const effectiveCycle = cycles.includes(state.assistantCycle) ? state.assistantCycle : cycles[0];
  const availablePeriods =
    scope && scope.periods.length > 0 ? scope.periods : DEFAULT_ASSISTANT_PERIODS;
  const periodOptions = periodOptionsForCycle(availablePeriods, effectiveCycle);
  const hasActivePeriod = periodOptions.some((o) => o.value === state.assistantPeriod);
  const periodOptionsHtml = (
    hasActivePeriod || !state.assistantPeriod
      ? periodOptions
      : [{ value: state.assistantPeriod, label: state.assistantPeriod }, ...periodOptions]
  )
    .map(
      (opt) =>
        `<option value="${esc(opt.value)}" ${opt.value === state.assistantPeriod ? "selected" : ""}>${esc(opt.label)}</option>`,
    )
    .join("");

  const cycleOptionsHtml = cycles
    .map(
      (c) =>
        `<option value="${esc(c)}" ${c === effectiveCycle ? "selected" : ""}>${esc(fmtCycleLabel(c))}</option>`,
    )
    .join("");

  return { entityName, cycleOptionsHtml, periodOptionsHtml };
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
          <span class="assistant-sender">Fiannce</span>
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

function renderTypingBubbleHtml(): string {
  return `
    <div class="assistant-msg is-bot" id="assistant-typing-card" role="status" aria-live="polite">
      <div class="assistant-typing-bubble">
        <span>Fiannce sedang mengetik</span>
        <span class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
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

function renderMessagesInnerHtml(state: AppState): string {
  const welcomeHtml = `
    <div class="assistant-welcome-card">
      <strong>Selamat datang di Fiannce</strong>
      <p>Saya siap membantu membedah tren kinerja, penyimpangan anggaran, dan kecukupan kas berdasarkan data teraudit pada layar aktif Anda.</p>
    </div>
  `;

  const msgsHtml = state.assistantThread
    .map((entry: AssistantThreadEntry) =>
      renderMessageRowHtml(entry, state.assistantExpandedCitationMsgId === entry.id),
    )
    .join("");
  const loadingHtml = state.assistantSending ? renderTypingBubbleHtml() : "";
  const errHtml = state.assistantError
    ? `<div class="assistant-error-box" role="alert">${esc(state.assistantError)}</div>`
    : "";

  return `${welcomeHtml}${msgsHtml}${loadingHtml}${errHtml}`;
}

export function renderAssistantDockHtml(state: AppState): string {
  if (!state.session) return "";

  const isOpen = state.assistantOpen;
  const isClosing = state.assistantClosing;
  const isExpanded = state.assistantExpanded;
  const isQpOpen = state.assistantQuickPromptsOpen;
  const isSending = state.assistantSending;

  const { entityName, cycleOptionsHtml, periodOptionsHtml } = renderContextPickersInnerHtml(state);

  const panelClasses = ["assistant-panel"];
  if (isOpen) panelClasses.push("is-open");
  else if (isClosing) panelClasses.push("is-closing");
  if (isExpanded) panelClasses.push("is-expanded");

  const expandLabel = isExpanded ? "Kecilkan panel Fiannce" : "Perbesar panel Fiannce";
  const expandTitle = isExpanded ? "Kecilkan panel" : "Perbesar panel";

  return `
    <div class="assistant-dock-root no-print" id="assistant-dock-root">
      <button
        type="button"
        class="assistant-launcher ${isOpen ? "is-hidden" : ""}"
        id="assistant-launcher"
        data-tooltip="Fiannce"
        aria-expanded="${isOpen}"
        aria-controls="assistant-panel"
        aria-label="Buka Fiannce"
      >${FIANCE_MONOGRAM_SVG}</button>

      <aside
        class="${panelClasses.join(" ")}"
        id="assistant-panel"
        role="dialog"
        aria-modal="false"
        aria-labelledby="assistant-title"
        aria-hidden="${!isOpen}"
      >
        <div
          class="assistant-panel-resize-handle"
          id="assistant-panel-resize-handle"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Tarik ke atas untuk mengubah tinggi panel Fiannce"
          title="Tarik ke atas untuk mengubah tinggi panel"
        ><span aria-hidden="true"></span></div>
        <div class="assistant-header">
          <div class="assistant-head-left">
            <div class="assistant-avatar" aria-hidden="true">${FIANCE_MONOGRAM_SVG}</div>
            <div class="assistant-title-wrap">
              <h2 class="assistant-title" id="assistant-title">Fiannce</h2>
              <p class="assistant-subtitle" id="assistant-subtitle">Asisten Analis Keuangan veriFAT</p>
            </div>
          </div>
          <div class="assistant-head-actions">
            <button
              type="button"
              class="assistant-icon-btn"
              id="btn-assistant-expand"
              title="${expandTitle}"
              aria-label="${expandLabel}"
              aria-pressed="${isExpanded}"
            >${isExpanded ? COLLAPSE_ICON_SVG : EXPAND_ICON_SVG}</button>
            <button
              type="button"
              class="assistant-icon-btn"
              id="btn-assistant-close"
              title="Tutup Fiannce"
              aria-label="Tutup panel Fiannce"
            >${CLOSE_ICON_SVG}</button>
          </div>
        </div>

        <div class="assistant-context-bar" id="assistant-context-bar" aria-label="Konteks pertanyaan Fiannce">
          <span class="assistant-ctx-scope" id="assistant-ctx-scope" title="${esc(entityName)}">${esc(entityName)}</span>
          <div class="assistant-ctx-pickers">
            <select id="assistant-cycle" aria-label="Siklus pertanyaan Fiannce">${cycleOptionsHtml}</select>
            <select id="assistant-period" aria-label="Periode pertanyaan Fiannce">${periodOptionsHtml}</select>
          </div>
        </div>

        <div class="assistant-approval-slot" id="assistant-approval-slot">${renderApprovalStripHtml(state)}</div>

        <div class="assistant-messages-wrap">
          <div
            class="assistant-messages"
            id="assistant-messages"
            role="log"
            aria-live="polite"
            aria-label="Riwayat percakapan Fiannce"
          >
            ${renderMessagesInnerHtml(state)}
          </div>
          <button
            type="button"
            class="assistant-scroll-bottom-btn"
            id="btn-assistant-scroll-bottom"
            aria-label="Gulir ke pesan terbaru"
          >Ke Bawah</button>
        </div>

        <div class="fd-qp-wrap">
          <button
            type="button"
            class="fd-qp-toggle"
            id="btn-assistant-qp-toggle"
            aria-expanded="${isQpOpen}"
            aria-controls="assistant-qp-drawer"
          >
            <span>Pertanyaan Cepat (Paket Direksi)</span>
            <span class="fd-qp-caret" aria-hidden="true">&#9662;</span>
          </button>
          <div class="fd-qp-drawer ${isQpOpen ? "is-open" : ""}" id="assistant-qp-drawer" aria-hidden="${!isQpOpen}">
            <div class="fd-qp-inner">
              <div class="fd-qp-list">
                ${QUICK_PROMPTS.map(
                  (prompt, idx) =>
                    `<button type="button" class="fd-qp-btn" data-assistant-prompt="${esc(prompt)}" ${isSending ? 'disabled aria-busy="true"' : ""}>${idx + 1}. ${esc(prompt)}</button>`,
                ).join("")}
              </div>
            </div>
          </div>
        </div>

        <div class="assistant-composer">
          <div
            class="assistant-input-resize-handle"
            id="assistant-input-resize-handle"
            role="separator"
            aria-orientation="horizontal"
            aria-label="Tarik ke atas untuk mempertinggi kotak tulis pesan"
            title="Tarik ke atas untuk mempertinggi kotak tulis pesan"
          ><span aria-hidden="true"></span></div>
          <form class="assistant-composer-form" id="assistant-form" novalidate>
            <label for="assistant-input" class="sr-only">Tulis pertanyaan keuangan untuk Fiannce</label>
            <textarea
              id="assistant-input"
              class="assistant-input"
              rows="1"
              maxlength="1000"
              placeholder="Tanyakan tren, segmen, atau selisih periode..."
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
        </div>
      </aside>
    </div>
  `;
}

export function syncAssistantDockDom(
  state: AppState,
  options?: { scrollBottom?: boolean; forceScrollBottom?: boolean },
): boolean {
  const root = document.getElementById("assistant-dock-root");
  const launcher = document.getElementById("assistant-launcher") as HTMLButtonElement | null;
  const panel = document.getElementById("assistant-panel") as HTMLElement | null;
  const expandBtn = document.getElementById("btn-assistant-expand") as HTMLButtonElement | null;
  const scopeLabel = document.getElementById("assistant-ctx-scope");
  const cycleSel = document.getElementById("assistant-cycle") as HTMLSelectElement | null;
  const periodSel = document.getElementById("assistant-period") as HTMLSelectElement | null;
  const msgs = document.getElementById("assistant-messages");
  const scrollBtn = document.getElementById("btn-assistant-scroll-bottom") as HTMLButtonElement | null;
  const qpToggle = document.getElementById("btn-assistant-qp-toggle") as HTMLButtonElement | null;
  const qpDrawer = document.getElementById("assistant-qp-drawer");
  const input = document.getElementById("assistant-input") as HTMLTextAreaElement | null;
  const sendBtn = document.getElementById("assistant-send-btn") as HTMLButtonElement | null;
  if (!root || !launcher || !panel || !msgs || !input || !sendBtn) return false;

  const isOpen = state.assistantOpen;
  const isClosing = state.assistantClosing;
  const isExpanded = state.assistantExpanded;
  const isQpOpen = state.assistantQuickPromptsOpen;
  const isSending = state.assistantSending;

  launcher.classList.toggle("is-hidden", isOpen);
  launcher.setAttribute("aria-expanded", String(isOpen));

  panel.classList.toggle("is-open", isOpen);
  panel.classList.toggle("is-closing", !isOpen && isClosing);
  panel.classList.toggle("is-expanded", isExpanded);
  panel.setAttribute("aria-hidden", String(!isOpen));

  if (expandBtn) {
    expandBtn.innerHTML = isExpanded ? COLLAPSE_ICON_SVG : EXPAND_ICON_SVG;
    expandBtn.setAttribute("aria-pressed", String(isExpanded));
    expandBtn.setAttribute("aria-label", isExpanded ? "Kecilkan panel Fiannce" : "Perbesar panel Fiannce");
    expandBtn.setAttribute("title", isExpanded ? "Kecilkan panel" : "Perbesar panel");
  }

  const { entityName, cycleOptionsHtml, periodOptionsHtml } = renderContextPickersInnerHtml(state);
  if (scopeLabel) {
    scopeLabel.textContent = entityName;
    scopeLabel.setAttribute("title", entityName);
  }
  if (cycleSel) {
    cycleSel.innerHTML = cycleOptionsHtml;
  }
  if (periodSel) {
    periodSel.innerHTML = periodOptionsHtml;
  }

  const approvalSlot = document.getElementById("assistant-approval-slot");
  if (approvalSlot) {
    approvalSlot.innerHTML = renderApprovalStripHtml(state);
  }

  const shouldAutoScroll =
    options?.forceScrollBottom === true ||
    (options?.scrollBottom !== false && isNearBottom(msgs));

  msgs.innerHTML = renderMessagesInnerHtml(state);
  if (shouldAutoScroll) {
    msgs.scrollTop = msgs.scrollHeight;
  }
  if (scrollBtn) {
    scrollBtn.classList.toggle("is-visible", !isNearBottom(msgs));
  }

  if (qpToggle) {
    qpToggle.setAttribute("aria-expanded", String(isQpOpen));
  }
  if (qpDrawer) {
    qpDrawer.classList.toggle("is-open", isQpOpen);
    qpDrawer.setAttribute("aria-hidden", String(!isQpOpen));
  }

  input.disabled = isSending;
  sendBtn.disabled = isSending;
  sendBtn.textContent = isSending ? "Memproses..." : "Kirim";
  sendBtn.setAttribute("aria-label", isSending ? "Memproses pertanyaan" : "Kirim pertanyaan");

  if (isSending) {
    input.setAttribute("aria-busy", "true");
    sendBtn.setAttribute("aria-busy", "true");
  } else {
    input.removeAttribute("aria-busy");
    sendBtn.removeAttribute("aria-busy");
  }

  root.querySelectorAll<HTMLButtonElement>(".fd-qp-btn").forEach((btn) => {
    btn.disabled = isSending;
    if (isSending) {
      btn.setAttribute("aria-busy", "true");
    } else {
      btn.removeAttribute("aria-busy");
    }
  });

  return true;
}

export function bindAssistantDock(
  container: HTMLElement,
  state: AppState,
  handlers: AssistantHandlers,
): void {
  const launcher = container.querySelector<HTMLButtonElement>("#assistant-launcher");
  const expandBtn = container.querySelector<HTMLButtonElement>("#btn-assistant-expand");
  const closeBtn = container.querySelector<HTMLButtonElement>("#btn-assistant-close");
  const cycleSel = container.querySelector<HTMLSelectElement>("#assistant-cycle");
  const periodSel = container.querySelector<HTMLSelectElement>("#assistant-period");
  const qpToggle = container.querySelector<HTMLButtonElement>("#btn-assistant-qp-toggle");
  const scrollBtn = container.querySelector<HTMLButtonElement>("#btn-assistant-scroll-bottom");
  const form = container.querySelector<HTMLFormElement>("#assistant-form");
  const input = container.querySelector<HTMLTextAreaElement>("#assistant-input");
  const msgs = container.querySelector<HTMLElement>("#assistant-messages");

  launcher?.addEventListener("click", () => {
    handlers.onToggleAssistant(true);
  });

  expandBtn?.addEventListener("click", () => {
    const panel = container.querySelector<HTMLElement>("#assistant-panel");
    if (panel) panel.style.height = "";
    handlers.onToggleAssistantExpand(!state.assistantExpanded);
  });

  const panelEl = container.querySelector<HTMLElement>("#assistant-panel");
  const panelHandle = container.querySelector<HTMLElement>("#assistant-panel-resize-handle");
  const inputHandle = container.querySelector<HTMLElement>("#assistant-input-resize-handle");

  const bindVerticalResize = (
    handle: HTMLElement | null,
    target: HTMLElement | null,
    opts: { min: number; max: () => number; onStart?: () => void; onEnd?: () => void },
  ) => {
    if (!handle || !target) return;
    let activeId: number | null = null;
    let startY = 0;
    let startH = 0;
    const stopDrag = () => {
      if (activeId === null) return;
      try {
        if (handle.hasPointerCapture(activeId)) handle.releasePointerCapture(activeId);
      } catch {}
      activeId = null;
      handle.classList.remove("is-dragging");
      opts.onEnd?.();
    };
    handle.addEventListener("pointerdown", (ev) => {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      ev.preventDefault();
      activeId = ev.pointerId;
      startY = ev.clientY;
      startH = target.getBoundingClientRect().height || opts.min;
      handle.classList.add("is-dragging");
      opts.onStart?.();
      try {
        handle.setPointerCapture(ev.pointerId);
      } catch {}
    });
    handle.addEventListener("pointermove", (ev) => {
      if (activeId !== ev.pointerId) return;
      const nextH = Math.max(opts.min, Math.min(opts.max(), Math.round(startH - (ev.clientY - startY))));
      target.style.height = `${nextH}px`;
    });
    handle.addEventListener("pointerup", stopDrag);
    handle.addEventListener("pointercancel", stopDrag);
  };

  bindVerticalResize(inputHandle, input, {
    min: 44,
    max: () => 220,
  });

  bindVerticalResize(panelHandle, panelEl, {
    min: 420,
    max: () => Math.max(420, Math.round(window.innerHeight * 0.88)),
    onStart: () => panelEl?.classList.add("is-resizing"),
    onEnd: () => panelEl?.classList.remove("is-resizing"),
  });

  closeBtn?.addEventListener("click", () => {
    handlers.onToggleAssistant(false);
  });

  cycleSel?.addEventListener("change", () => {
    const cyc = cycleSel.value as Cycle;
    if (cyc) handlers.onChangeAssistantCycle(cyc);
  });

  periodSel?.addEventListener("change", () => {
    const pid = periodSel.value;
    if (pid) handlers.onChangeAssistantPeriod(pid);
  });

  qpToggle?.addEventListener("click", () => {
    handlers.onToggleAssistantQuickPrompts(!state.assistantQuickPromptsOpen);
  });

  container.querySelectorAll<HTMLButtonElement>(".fd-qp-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.assistantSending) return;
      const prompt = btn.dataset.assistantPrompt?.trim() ?? "";
      if (!prompt) return;
      handlers.onToggleAssistantQuickPrompts(false);
      void handlers.onSendAssistantMessage(prompt);
    });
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

  const approvalSlot = container.querySelector<HTMLElement>("#assistant-approval-slot");
  approvalSlot?.addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-dock-approval-decision]");
    if (!btn || btn.disabled) return;
    const ticketCode = btn.dataset.ticketCode;
    const decision = btn.dataset.dockApprovalDecision as ApprovalDecision;
    if (!ticketCode || (decision !== "approve" && decision !== "reject")) return;
    void handlers.onDecideApproval(ticketCode, decision, "");
  });

  msgs?.addEventListener("click", (ev) => {
    const toggleBtn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-citation-toggle]");
    if (!toggleBtn) return;
    const msgId = toggleBtn.dataset.citationToggle;
    if (!msgId) return;
    handlers.onToggleAssistantCitation(msgId);
  });

  msgs?.addEventListener("scroll", () => {
    if (scrollBtn) {
      scrollBtn.classList.toggle("is-visible", !isNearBottom(msgs));
    }
  });

  scrollBtn?.addEventListener("click", () => {
    if (!msgs) return;
    const reduce =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof msgs.scrollTo === "function") {
      msgs.scrollTo({ top: msgs.scrollHeight, behavior: reduce ? "auto" : "smooth" });
    } else {
      msgs.scrollTop = msgs.scrollHeight;
    }
    scrollBtn.classList.remove("is-visible");
  });

  if (msgs) {
    msgs.scrollTop = msgs.scrollHeight;
  }
}
