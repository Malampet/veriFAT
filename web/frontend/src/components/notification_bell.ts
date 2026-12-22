import type {
  ApprovalActionType,
  ApprovalDecision,
  ApprovalTicketItem,
  NotificationActionRequest,
  NotificationFilterCategory,
  NotificationFilterStatus,
} from "../api/types";
import type { AppState } from "../state";
import { esc, fmtCycleLabel, fmtCyclePeriodLabel, fmtDateId, fmtMoney, parseNumeric } from "../utils/format";
import { renderCardBlockSkeleton } from "./skeleton";

export interface NotificationHandlers {
  onToggleNotifDrawer: (open: boolean) => void;
  onChangeNotifFilter: (status: NotificationFilterStatus, category: NotificationFilterCategory) => Promise<void>;
  onActNotification: (notificationId: string, payload: NotificationActionRequest) => Promise<void>;
  onEvaluateAlerts: () => Promise<void>;
  onDecideApproval: (ticketCode: string, decision: ApprovalDecision, note: string) => Promise<void>;
}

function approvalActionLabel(actionType: ApprovalActionType): string {
  return actionType === "publish_report" ? "Penerbitan Laporan Resmi" : "Pengesahan Koreksi";
}

function fmtApprovalExpiry(iso: string | null | undefined): string {
  if (!iso) return "n.a.";
  const datePart = fmtDateId(iso);
  const timeMatch = /T(\d{2}:\d{2})/.exec(iso);
  return timeMatch ? `${datePart} ${timeMatch[1]}` : datePart;
}

function resolveScopeEntityName(state: AppState, entityId: string): string {
  const matched = state.session?.scopes.find((s) => s.entity_id === entityId);
  return matched?.entity_name ?? entityId;
}

const CATEGORY_LABELS: Record<string, string> = {
  ap_due: "Utang Pemasok (AP)",
  ar_due: "Piutang Klien (AR)",
  cash_floor: "Batas Aman Kas 14 Hari",
  cost_spike: "Lonjakan Biaya >5%",
  consolidation: "Selisih Eliminasi Grup",
  daily_digest: "Ringkasan Harian",
  weekly_digest: "Ringkasan Mingguan",
  monthly_digest: "Ringkasan Bulanan",
  sync_warning: "Peringatan Sinkronisasi Data",
};

export function renderNotificationBellButtonHtml(state: AppState): string {
  const unread = Math.max(0, state.notifUnreadCount);
  const pendingCount = state.pendingApprovals.length;
  const totalBadge = unread + pendingCount;
  const badgeLabel = totalBadge > 99 ? "99+" : String(totalBadge);
  return `
    <button
      type="button"
      class="bell-btn no-print"
      id="btn-notif-bell"
      aria-expanded="${state.notifDrawerOpen}"
      aria-haspopup="dialog"
      aria-controls="notif-drawer"
      aria-label="Kotak masuk notifikasi (${unread} belum dibaca, ${pendingCount} menunggu persetujuan)"
      title="Kotak Masuk Notifikasi"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
      </svg>
      <span class="bell-badge ${totalBadge === 0 ? "is-zero" : ""}" id="bell-badge-count">${esc(badgeLabel)}</span>
    </button>
  `;
}

export function syncNotificationDrawerDom(open: boolean): void {
  const trigger = document.getElementById("btn-notif-bell");
  const backdrop = document.getElementById("notif-backdrop");
  const drawer = document.getElementById("notif-drawer");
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

export function renderNotificationDrawerHtml(state: AppState): string {
  const isDemo = Boolean(state.session?.is_demo);
  const openCls = state.notifDrawerOpen ? "is-open" : "";
  const statuses: Array<{ key: NotificationFilterStatus; label: string }> = [
    { key: "unread", label: "Belum Dibaca" },
    { key: "all", label: "Semua" },
    { key: "snoozed", label: "Ditunda" },
    { key: "resolved", label: "Selesai" },
  ];

  const renderApprovalCardHtml = (ticket: ApprovalTicketItem): string => {
    const isBusy = state.approvalBusyCode === ticket.ticket_code;
    const isDisabled = isDemo || !ticket.can_decide || isBusy;
    const safeId = ticket.ticket_code.replace(/[^a-zA-Z0-9_-]/g, "-");
    const entityLabel = resolveScopeEntityName(state, ticket.entity_id);
    const reasonText = isDemo
      ? "Mode Demo baca-saja"
      : !ticket.can_decide
        ? ticket.cannot_decide_reason || "Anda tidak dapat memutuskan tiket ini."
        : "";

    return `
      <article class="notif-approval-card" data-approval-card="${esc(ticket.ticket_code)}">
        <div class="notif-item-top">
          <span class="notif-approval-code tabular">${esc(ticket.ticket_code)}</span>
          <span class="badge is-accent">${esc(approvalActionLabel(ticket.action_type))}</span>
        </div>
        <div class="notif-title">${esc(ticket.summary_label)}</div>
        <div class="notif-approval-meta">
          <span><strong>Entitas:</strong> ${esc(entityLabel)} (${esc(fmtCycleLabel(ticket.cycle))} ${esc(fmtCyclePeriodLabel(ticket.period_id, ticket.cycle))})</span>
          <span><strong>Pengaju:</strong> ${esc(ticket.requested_by)}</span>
          <span><strong>Batas waktu:</strong> <span class="tabular">${esc(fmtApprovalExpiry(ticket.expires_at))}</span></span>
        </div>
        ${reasonText ? `<p class="notif-approval-reason" role="note">${esc(reasonText)}</p>` : ""}
        <div class="field notif-approval-note-field">
          <label for="apr-note-${esc(safeId)}">Catatan Keputusan (Opsional)</label>
          <input
            id="apr-note-${esc(safeId)}"
            type="text"
            maxlength="500"
            placeholder="Tambahkan catatan persetujuan atau penolakan..."
            data-approval-note="${esc(ticket.ticket_code)}"
            ${isDisabled ? "disabled" : ""}
          >
        </div>
        <div class="notif-actions">
          <button
            type="button"
            class="btn btn-primary"
            data-approval-decision="approve"
            data-ticket-code="${esc(ticket.ticket_code)}"
            ${isDisabled ? "disabled" : ""}
            ${isBusy ? 'aria-busy="true"' : ""}
          >${isBusy ? "Memproses..." : "Setujui"}</button>
          <button
            type="button"
            class="btn admin-btn-danger"
            data-approval-decision="reject"
            data-ticket-code="${esc(ticket.ticket_code)}"
            ${isDisabled ? "disabled" : ""}
            ${isBusy ? 'aria-busy="true"' : ""}
          >${isBusy ? "Memproses..." : "Tolak"}</button>
        </div>
      </article>
    `;
  };

  const approvalsSectionHtml =
    state.pendingApprovals.length > 0
      ? `<section class="notif-approval-section" id="notif-approval-section" aria-labelledby="notif-approval-heading">
          <div class="notif-approval-section-head">
            <h3 id="notif-approval-heading" class="notif-approval-heading">Menunggu Persetujuan</h3>
            <span class="badge is-warn tabular">${state.pendingApprovals.length} tiket</span>
          </div>
          ${state.pendingApprovals.map(renderApprovalCardHtml).join("")}
        </section>`
      : "";

  const itemsHtml = (state.notifLoading || state.approvalsLoading) && state.notifItems.length === 0 && state.pendingApprovals.length === 0
    ? renderCardBlockSkeleton(4, "Memuat daftar notifikasi...")
    : state.notifItems.length === 0
      ? `<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>`
      : state.notifItems
          .map((item) => {
            const sevBadge =
              item.severity === "high"
                ? `<span class="badge is-danger">Prioritas Tinggi</span>`
                : item.severity === "medium"
                  ? `<span class="badge is-warn">Perlu Tindak Lanjut</span>`
                  : `<span class="badge is-ok">Informasi</span>`;
            const statusText =
              item.status === "unread"
                ? "Belum Dibaca"
                : item.status === "snoozed"
                  ? `Ditunda${item.snoozed_until ? ` hingga ${item.snoozed_until.slice(0, 16).replace("T", " ")}` : ""}`
                  : item.status === "resolved"
                    ? "Selesai"
                    : "Sudah Dibaca";
            const amtNum = parseNumeric(item.amount_idr ?? null);
            const amtHtml = amtNum !== null ? `<strong>${esc(fmtMoney(item.amount_idr ?? null))}</strong>` : "";
            const dueHtml = item.due_date ? `<span>Jatuh tempo: ${esc(item.due_date)}</span>` : "";

            return `
              <article class="notif-item ${item.status === "unread" ? "is-unread" : ""} ${item.status === "resolved" ? "is-resolved" : ""}" data-notif-id="${esc(item.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${esc(CATEGORY_LABELS[item.category] ?? item.category)}</span>
                  ${sevBadge}
                </div>
                <div class="notif-title">${esc(item.title)}</div>
                <p class="notif-summary">${esc(item.summary)}</p>
                ${
                  amtHtml || dueHtml
                    ? `<div class="notif-meta">${amtHtml}${dueHtml}</div>`
                    : ""
                }
                <div class="subline" style="margin:0; font-size:0.74rem;">Status: ${esc(statusText)}</div>
                <div class="notif-actions">
                  ${
                    item.status === "unread"
                      ? `<button type="button" class="btn" data-notif-act="mark_read" data-nid="${esc(item.id)}" ${isDemo ? "disabled" : ""}>Tandai Dibaca</button>`
                      : ""
                  }
                  ${
                    item.status !== "resolved"
                      ? `<button type="button" class="btn btn-primary" data-notif-act="resolve" data-nid="${esc(item.id)}" ${isDemo ? "disabled" : ""}>Tandai Selesai</button>
                         <button type="button" class="btn btn-soft" data-notif-act="snooze" data-nid="${esc(item.id)}" ${isDemo ? "disabled" : ""}>Tunda 24 Jam</button>`
                      : ""
                  }
                </div>
              </article>
            `;
          })
          .join("");

  return `
    <div class="drawer-backdrop no-print ${openCls}" id="notif-backdrop" aria-hidden="${!state.notifDrawerOpen}"></div>
    <aside
      class="notif-drawer no-print ${openCls}"
      id="notif-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-drawer-title"
      aria-hidden="${!state.notifDrawerOpen}"
    >
      <div class="notif-drawer-head">
        <div>
          <h2 id="notif-drawer-title" style="font-size:1rem; margin:0;">Kotak Masuk Notifikasi</h2>
          <p class="subline" style="margin:2px 0 0; font-size:0.76rem;">Pengingat AP, AR, kas, lonjakan biaya, dan eliminasi grup.</p>
        </div>
        <button type="button" class="btn" id="btn-close-notif">Tutup</button>
      </div>

      <div class="notif-filter-bar">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="tablist" aria-label="Filter status notifikasi">
            ${statuses
              .map(
                (st) =>
                  `<button type="button" role="tab" class="seg-btn" data-notif-status="${st.key}" aria-selected="${state.notifStatusFilter === st.key}">${esc(st.label)}</button>`,
              )
              .join("")}
          </div>
        </div>

        <div style="display:flex; gap:8px; align-items:flex-end; flex-wrap:wrap;">
          <div class="field" style="flex:1; min-width:180px;">
            <label for="sel-notif-category">Kategori Pengingat</label>
            <select id="sel-notif-category">
              <option value="all" ${state.notifCategoryFilter === "all" ? "selected" : ""}>Semua Kategori</option>
              <option value="ap_due" ${state.notifCategoryFilter === "ap_due" ? "selected" : ""}>Utang Pemasok (AP)</option>
              <option value="ar_due" ${state.notifCategoryFilter === "ar_due" ? "selected" : ""}>Piutang Klien (AR)</option>
              <option value="cash_floor" ${state.notifCategoryFilter === "cash_floor" ? "selected" : ""}>Batas Aman Kas 14 Hari</option>
              <option value="cost_spike" ${state.notifCategoryFilter === "cost_spike" ? "selected" : ""}>Lonjakan Biaya &gt;5%</option>
              <option value="consolidation" ${state.notifCategoryFilter === "consolidation" ? "selected" : ""}>Selisih Eliminasi Grup</option>
              <option value="daily_digest" ${state.notifCategoryFilter === "daily_digest" ? "selected" : ""}>Ringkasan Harian</option>
              <option value="weekly_digest" ${state.notifCategoryFilter === "weekly_digest" ? "selected" : ""}>Ringkasan Mingguan</option>
              <option value="monthly_digest" ${state.notifCategoryFilter === "monthly_digest" ? "selected" : ""}>Ringkasan Bulanan</option>
              <option value="sync_warning" ${state.notifCategoryFilter === "sync_warning" ? "selected" : ""}>Peringatan Sinkronisasi</option>
            </select>
          </div>
          <button type="button" class="btn btn-soft" id="btn-eval-alerts" ${isDemo || state.notifEvaluating ? "disabled" : ""}>
            ${state.notifEvaluating ? "Memeriksa..." : "Perbarui Pengingat"}
          </button>
        </div>
      </div>

      <div class="notif-list-body">
        ${approvalsSectionHtml}
        ${itemsHtml}
      </div>
    </aside>
  `;
}

export function bindNotificationDrawer(
  container: HTMLElement,
  state: AppState,
  handlers: NotificationHandlers,
): void {
  container.querySelector("#btn-notif-bell")?.addEventListener("click", (e) => {
    e.stopPropagation();
    handlers.onToggleNotifDrawer(!state.notifDrawerOpen);
  });

  container.querySelector("#btn-close-notif")?.addEventListener("click", () => {
    handlers.onToggleNotifDrawer(false);
  });

  container.querySelector("#notif-backdrop")?.addEventListener("click", () => {
    handlers.onToggleNotifDrawer(false);
  });

  container.querySelectorAll<HTMLButtonElement>("[data-notif-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextStatus = btn.dataset.notifStatus as NotificationFilterStatus;
      if (nextStatus) void handlers.onChangeNotifFilter(nextStatus, state.notifCategoryFilter);
    });
  });

  container.querySelector<HTMLSelectElement>("#sel-notif-category")?.addEventListener("change", (e) => {
    const nextCat = (e.target as HTMLSelectElement).value as NotificationFilterCategory;
    void handlers.onChangeNotifFilter(state.notifStatusFilter, nextCat);
  });

  container.querySelector("#btn-eval-alerts")?.addEventListener("click", () => {
    void handlers.onEvaluateAlerts();
  });

  container.querySelectorAll<HTMLButtonElement>("[data-notif-act]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nid = btn.dataset.nid;
      const act = btn.dataset.notifAct as "mark_read" | "resolve" | "snooze";
      if (!nid || !act) return;
      void handlers.onActNotification(nid, act === "snooze" ? { action: "snooze", snooze_hours: 24 } : { action: act });
    });
  });

  container.querySelectorAll<HTMLButtonElement>("[data-approval-decision]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ticketCode = btn.dataset.ticketCode;
      const decision = btn.dataset.approvalDecision as ApprovalDecision;
      if (!ticketCode || (decision !== "approve" && decision !== "reject")) return;
      const card = btn.closest("[data-approval-card]");
      const noteInput = card?.querySelector<HTMLInputElement>("[data-approval-note]");
      const note = noteInput?.value.trim() ?? "";
      void handlers.onDecideApproval(ticketCode, decision, note);
    });
  });
}
