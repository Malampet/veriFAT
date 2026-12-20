import type { BotChatEntry } from "../api/types";
import type { AppState } from "../state";
import { activeScope } from "../state";
import { esc } from "../utils/format";

export interface BotDrawerHandlers {
  onToggleBotDrawer: (open: boolean) => void;
  onSendBotCommand: (message: string) => Promise<void>;
}

const QUICK_COMMANDS: ReadonlyArray<{ label: string; command: string }> = [
  { label: "Status sumber data", command: "status sumber data" },
  { label: "Progres tutup buku", command: "progres tutup buku" },
  { label: "Ringkasan laba rugi", command: "ringkasan laba rugi" },
  { label: "Tarik data sekarang", command: "sinkronisasi data" },
];

export function renderBotTriggerButtonHtml(state: AppState): string {
  const isDemo = Boolean(state.session?.is_demo);
  if (isDemo) return "";
  return `
    <button
      type="button"
      class="bot-trigger-btn no-print"
      id="btn-bot-drawer"
      aria-expanded="${state.botDrawerOpen}"
      aria-haspopup="dialog"
      aria-controls="bot-drawer"
      aria-label="Buka panel Asisten Bot"
      title="Asisten Bot Terpandu"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <span>Asisten Bot</span>
    </button>
  `;
}

export function syncBotDrawerDom(open: boolean): void {
  const trigger = document.getElementById("btn-bot-drawer");
  const backdrop = document.getElementById("bot-backdrop");
  const drawer = document.getElementById("bot-drawer");
  if (trigger) trigger.setAttribute("aria-expanded", String(open));
  if (backdrop) {
    backdrop.classList.toggle("is-open", open);
    backdrop.setAttribute("aria-hidden", String(!open));
  }
  if (drawer) {
    drawer.classList.toggle("is-open", open);
    drawer.setAttribute("aria-hidden", String(!open));
  }
}

function renderBotMessagesHtml(history: BotChatEntry[]): string {
  if (history.length === 0) {
    return `
      <div class="state-box" style="margin:0;">
        <p style="margin:0;">Ketik perintah operasional untuk memeriksa status sumber data, progres tutup buku, ringkasan laporan, atau memicu sinkronisasi pratinjau.</p>
      </div>
    `;
  }
  return history
    .map((entry) => {
      const cls = entry.role === "user" ? "bot-msg bot-msg-user" : `bot-msg bot-msg-reply${entry.blocked ? " is-blocked" : ""}`;
      const metaParts: string[] = [];
      if (entry.role === "bot" && entry.intent) metaParts.push(entry.intent);
      if (entry.role === "bot" && entry.timestamp) metaParts.push(entry.timestamp.slice(11, 16));
      const metaHtml = metaParts.length > 0 ? `<div class="bot-msg-meta">${esc(metaParts.join(" | "))}</div>` : "";
      return `
        <div class="${cls}">
          <div class="bot-msg-text">${esc(entry.text)}</div>
          ${metaHtml}
        </div>
      `;
    })
    .join("");
}

export function renderBotDrawerHtml(state: AppState): string {
  const isDemo = Boolean(state.session?.is_demo);
  if (isDemo) return "";
  const openCls = state.botDrawerOpen ? "is-open" : "";
  const scope = activeScope(state);
  const entityLabel = scope?.entity_name ?? state.entityId;
  const quickHtml = QUICK_COMMANDS.map(
    (q) =>
      `<button type="button" class="bot-chip" data-bot-quick="${esc(q.command)}" ${state.botSending ? "disabled" : ""}>${esc(q.label)}</button>`,
  ).join("");

  return `
    <div class="sheet-backdrop ${openCls}" id="bot-backdrop" aria-hidden="${!state.botDrawerOpen}"></div>
    <aside
      class="bot-drawer ${openCls}"
      id="bot-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bot-drawer-title"
      aria-hidden="${!state.botDrawerOpen}"
    >
      <div class="bot-drawer-head">
        <div>
          <h2 id="bot-drawer-title" style="margin:0;">Asisten Bot veriFAT</h2>
          <p class="subline" style="margin:2px 0 0;">Konteks aktif: ${esc(entityLabel)} | ${esc(state.period)}</p>
        </div>
        <button type="button" class="btn" id="btn-close-bot">Tutup</button>
      </div>
      <div class="bot-quick-chips" aria-label="Perintah cepat">
        ${quickHtml}
      </div>
      <div class="bot-msg-list" id="bot-msg-list" aria-live="polite">
        ${renderBotMessagesHtml(state.botHistory)}
      </div>
      <form class="bot-form" id="bot-command-form">
        <label class="sr-only" for="bot-command-input">Pesan perintah ke Asisten Bot</label>
        <input
          id="bot-command-input"
          type="text"
          maxlength="2000"
          autocomplete="off"
          placeholder="Contoh: cek status sumber data"
          ${state.botSending ? "disabled" : ""}
        >
        <button type="submit" class="btn btn-primary" id="btn-bot-send" ${state.botSending ? "disabled" : ""}>
          ${state.botSending ? "Mengirim..." : "Kirim"}
        </button>
      </form>
    </aside>
  `;
}

export function bindBotDrawer(
  container: HTMLElement,
  state: AppState,
  handlers: BotDrawerHandlers,
): void {
  container.querySelector("#btn-bot-drawer")?.addEventListener("click", (e) => {
    e.stopPropagation();
    handlers.onToggleBotDrawer(!state.botDrawerOpen);
  });
  container.querySelector("#btn-close-bot")?.addEventListener("click", () => {
    handlers.onToggleBotDrawer(false);
  });
  container.querySelector("#bot-backdrop")?.addEventListener("click", () => {
    handlers.onToggleBotDrawer(false);
  });
  container.querySelectorAll<HTMLButtonElement>("[data-bot-quick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cmd = (btn.dataset.botQuick ?? "").trim();
      if (cmd && !state.botSending) {
        void handlers.onSendBotCommand(cmd);
      }
    });
  });
  const form = container.querySelector<HTMLFormElement>("#bot-command-form");
  const input = container.querySelector<HTMLInputElement>("#bot-command-input");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = (input?.value ?? "").trim();
    if (!text || state.botSending) return;
    if (input) input.value = "";
    void handlers.onSendBotCommand(text);
  });
  const list = container.querySelector<HTMLElement>("#bot-msg-list");
  if (list && state.botDrawerOpen) {
    list.scrollTop = list.scrollHeight;
  }
}
