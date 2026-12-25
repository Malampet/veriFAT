var di=Object.defineProperty;var ci=(e,a,t)=>a in e?di(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var Qa=(e,a,t)=>ci(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const l of document.querySelectorAll('link[rel="modulepreload"]'))n(l);new MutationObserver(l=>{for(const r of l)if(r.type==="childList")for(const o of r.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&n(o)}).observe(document,{childList:!0,subtree:!0});function t(l){const r={};return l.integrity&&(r.integrity=l.integrity),l.referrerPolicy&&(r.referrerPolicy=l.referrerPolicy),l.crossOrigin==="use-credentials"?r.credentials="include":l.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function n(l){if(l.ep)return;l.ep=!0;const r=t(l);fetch(l.href,r)}})();class Ye extends Error{constructor(t,n){super(n);Qa(this,"status");Qa(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const ct="/api/v1";let aa=null;const wa=new Map,Za=new Set;function va(e){aa=e,e||wa.clear()}function ui(e){const a=wa.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return wa.set(e,t),t}function pi(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===429?"Permintaan sebelumnya masih diproses. Mohon tunggu hingga selesai.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function z(e,a={}){const{method:t="GET",body:n,auth:l=!0,idempotencySlot:r,lockKey:o}=a;if(o){if(Za.has(o))throw new Ye(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");Za.add(o)}try{const d={Accept:"application/json"};n!==void 0&&(d["Content-Type"]="application/json"),l&&aa&&(d.Authorization=`Bearer ${aa}`),r&&(d["Idempotency-Key"]=ui(r));let c;try{c=await fetch(`${ct}${e}`,{method:t,headers:d,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Ye(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let m=null;try{m=await c.json()}catch{m=null}if(!c.ok){const u=m&&typeof m=="object"&&"detail"in m&&typeof m.detail=="string"?m.detail:pi(c.status);throw r&&c.status!==503&&c.status<500&&wa.delete(r),new Ye(c.status,u)}return r&&wa.delete(r),m}finally{o&&Za.delete(o)}}function Ae(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}function Bt(e){const a=new URLSearchParams;return a.set("company_id",e.company_id),a.set("entity_id",e.entity_id),a.set("cycle",e.cycle),e.period_id&&a.set("period_id",e.period_id),a.set("range_months",String(e.range_months??6)),a.set("metric",e.metric??"revenue"),a.set("bridge_mode",e.bridge_mode??"span"),a.toString()}const H={async login(e){const a=await z("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return va(a.access_token),a},async logout(){try{return await z("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{va(null)}},getSession(){return z("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const l=n.toString()?`?${n.toString()}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${l}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const l=n.toString()?`?${n.toString()}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${l}`)},getWorkspace(e,a,t,n){return z(Ae(e,a,t,n))},saveDraft(e,a,t,n,l){return z(`${Ae(e,a,t,n)}/draft`,{method:"PUT",body:l,lockKey:"work:draft"})},approveCorrections(e,a,t,n,l){const r=`approve:${e}:${a}:${t}:${n}:${l.expected_revision}`;return z(`${Ae(e,a,t,n)}/approve`,{method:"POST",body:l,idempotencySlot:r,lockKey:"work:approve"})},simulate(e,a,t,n,l){return z(`${Ae(e,a,t,n)}/simulate`,{method:"POST",body:l,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,l){const r=l?{section:l}:{};return z(`${Ae(e,a,t,n)}/analyze-findings`,{method:"POST",body:r,lockKey:l?`work:analyze:${l}`:"work:analyze:all"})},runChecks(e,a,t,n,l){const r=`run:${e}:${a}:${t}:${n}:${l.expected_revision}:${l.pdf}`;return z(`${Ae(e,a,t,n)}/runs`,{method:"POST",body:l,idempotencySlot:r,lockKey:"work:run"})},publish(e,a,t,n,l){const r=`publish:${e}:${a}:${t}:${n}:${l.run_id}`;return z(`${Ae(e,a,t,n)}/publish`,{method:"POST",body:l,idempotencySlot:r,lockKey:"work:publish"})},getPublication(e,a,t,n,l){return z(`${Ae(e,a,t,n)}/publications/${encodeURIComponent(l)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const l=n.toString()?`?${n.toString()}`:"";return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${l}`)},savePlanningScenario(e,a,t,n){return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const l=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:l,lockKey:`planning:commit:${t}`})},getSources(e,a){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const l=`sources:commit:${e}:${a}:${t}`;return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:l,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})},syncLiveSource(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/live-sync`,{method:"POST",body:t??{},lockKey:"sources:live-sync"})},getMonitoringInvoiceDrafts(e,a,t="all"){const n=t==="all"?"":`?status=${encodeURIComponent(t)}`;return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts${n}`)},decideMonitoringInvoiceDraft(e,a,t,n){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts/${encodeURIComponent(t)}/decision`,{method:"POST",body:{action:n.action,note:n.note??""},lockKey:`mon:draft:${t}`})},notifyPublicationWa(e,a,t,n,l,r){return z(`${Ae(e,a,t,n)}/publications/${encodeURIComponent(l)}/notify-wa`,{method:"POST",body:r,lockKey:`pub:wa:${l}`})},getDemoStatus(){return z("/auth/demo-status",{auth:!1})},getOnboardingStatus(){return z("/onboarding/status",{auth:!1})},async bootstrapOnboarding(e){const a=await z("/onboarding/bootstrap",{method:"POST",body:e,auth:!1,lockKey:"onboarding:bootstrap"});return va(a.access_token),a},async demoLogin(e){const a=await z("/auth/demo-login",{method:"POST",body:{role:e},auth:!1,lockKey:"auth:demo-login"});return va(a.access_token),a},getAdminUsers(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status),e!=null&&e.entity_id&&e.entity_id!=="all"&&a.set("entity_id",e.entity_id);const t=a.toString()?`?${a.toString()}`:"";return z(`/admin/users${t}`)},deleteAdminUser(e){return z(`/admin/users/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-user:${e}`})},createAdminUser(e){return z("/admin/users",{method:"POST",body:e,lockKey:"admin:create-user"})},updateAdminUser(e,a){return z(`/admin/users/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-user:${e}`})},bindAdminUserWhatsapp(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"PUT",body:a,lockKey:`admin:wa-bind:${e}`})},updateAdminUserWhatsappPreferences(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-preferences`,{method:"PATCH",body:a,lockKey:`admin:wa-prefs:${e}`})},unbindAdminUserWhatsapp(e){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"DELETE",lockKey:`admin:wa-unbind:${e}`})},testAdminUserWhatsapp(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-test`,{method:"POST",body:a?{note:a}:{},lockKey:`admin:wa-test:${e}`})},getAdminEntities(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.level&&e.level!=="all"&&a.set("level",e.level),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status);const t=a.toString()?`?${a.toString()}`:"";return z(`/admin/entities${t}`)},updateAdminEntity(e,a){return z(`/admin/entities/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-entity:${e}`})},deleteAdminEntity(e){return z(`/admin/entities/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-entity:${e}`})},upsertAdminEntity(e){return z("/admin/entities",{method:"POST",body:e,lockKey:`admin:entity:${e.entity_id}`})},startErpOAuth(e,a,t,n){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/start`,{method:"POST",body:{mode:n},lockKey:`oauth:start:${t}`})},completeErpOAuth(e,a,t,n,l="sandbox-code"){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/complete`,{method:"POST",body:{state:n,code:l},lockKey:`oauth:complete:${t}`})},disconnectErpOAuth(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}`,{method:"DELETE",lockKey:`oauth:del:${t}`})},getMonitoringAr(e,a,t=""){const n=t?`?search=${encodeURIComponent(t)}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/ar${n}`)},importBankStatements(e,a,t){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-statements/import`,{method:"POST",body:t,lockKey:"mon:bank-import"})},getBankRecon(e,a){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon`)},confirmBankMatch(e,a,t){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon/match`,{method:"POST",body:t,lockKey:`mon:bank-match:${t.statement_line_id}`})},getAccountDrilldown(e,a,t,n,l){return z(`${Ae(e,a,t,n)}/drilldown?account_key=${encodeURIComponent(l)}`)},getCloseChecklist(e,a,t,n){return z(`${Ae(e,a,t,n)}/close-checklist`)},updateCloseChecklistStep(e,a,t,n,l,r,o){return z(`${Ae(e,a,t,n)}/close-checklist/${encodeURIComponent(l)}/${encodeURIComponent(r)}`,{method:"PUT",body:{status:o.status,note:o.note??""},lockKey:`close:${l}:${r}`})},async downloadPublicationXlsx(e,a,t,n,l,r){const o={};aa&&(o.Authorization=`Bearer ${aa}`);const d=await fetch(`${ct}${Ae(e,a,t,n)}/publications/${encodeURIComponent(l)}/export.xlsx`,{headers:o});if(!d.ok)throw new Ye(d.status,"Gagal mengunduh berkas Excel laporan resmi.");const c=await d.blob(),m=URL.createObjectURL(c),u=document.createElement("a");u.href=m,u.download=r,document.body.appendChild(u),u.click(),u.remove(),URL.revokeObjectURL(m)},getNotifications(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.category&&n.set("category",t.category);const l=n.toString()?`?${n.toString()}`:"";return z(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}${l}`)},actOnNotification(e,a,t,n){return z(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,{method:"PATCH",body:n,lockKey:`notif:act:${t}`})},getAlertRules(e,a){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateAlertRules(e,a,t){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"PUT",body:t,lockKey:"alerts:rules:put"})},resetAlertRules(e,a){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"DELETE",lockKey:`alerts:rules:reset:${a}`})},cloneAlertRules(e,a,t){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}/clone`,{method:"POST",body:{target_entity_ids:t},lockKey:`alerts:rules:clone:${a}`})},evaluateAlerts(e,a,t){return z(`/alerts/evaluate/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"POST",body:t??{},lockKey:"alerts:evaluate"})},bindWhatsapp(e){return z("/auth/me/whatsapp-binding",{method:"PUT",body:e,lockKey:"auth:wa-bind"})},unbindWhatsapp(){return z("/auth/me/whatsapp-binding",{method:"DELETE",lockKey:"auth:wa-unbind"})},getContextSummary(e,a,t,n,l){const r=l?`?section_key=${encodeURIComponent(l)}`:"";return z(`${Ae(e,a,t,n)}/context-summary${r}`)},getAdminLlmConfig(){return z("/admin/llm-config")},updateAdminLlmConfig(e){return z("/admin/llm-config",{method:"PUT",body:e,lockKey:"admin:llm-save"})},testAdminLlmConfig(e){return z("/admin/llm-config/test",{method:"POST",body:e??{},lockKey:"admin:llm-test"})},getAdminScheduler(){return z("/admin/scheduler")},updateAdminScheduler(e){return z("/admin/scheduler",{method:"PUT",body:e,lockKey:"admin:scheduler:put"})},runAdminSchedulerNow(e){return z("/admin/scheduler/run-now",{method:"POST",body:e,lockKey:`admin:scheduler:run:${e.job_type}`})},getAdminBotStatus(){return z("/admin/bot-status")},getAdminLlmProfiles(){return z("/admin/llm-profiles")},createAdminLlmProfile(e){return z("/admin/llm-profiles",{method:"POST",body:e,lockKey:"admin:llm-profile:create"})},updateAdminLlmProfile(e,a){return z(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:llm-profile:upd:${e}`})},deleteAdminLlmProfile(e){return z(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:llm-profile:del:${e}`})},testAdminLlmProfile(e){return z(`/admin/llm-profiles/${encodeURIComponent(e)}/test`,{method:"POST",body:{},lockKey:`admin:llm-profile:test:${e}`})},resetAdminLlmProfilesDeterministic(){return z("/admin/llm-profiles/reset-deterministic",{method:"POST",body:{},lockKey:"admin:llm-profile:reset"})},getAdminAuditLogs(e=50){return z(`/admin/audit-logs?limit=${encodeURIComponent(String(e))}`)},sendAssistantChat(e){return z("/assistant/chat",{method:"POST",body:e})},runAnomalyInvestigation(e){return z("/analysis/investigate",{method:"POST",body:e})},listAdminContext(e){const a=new URLSearchParams;e!=null&&e.category&&a.set("category",e.category),(e==null?void 0:e.include_inactive)!==void 0&&a.set("include_inactive",String(e.include_inactive));const t=a.toString();return z(`/admin/context${t?`?${t}`:""}`)},createAdminContext(e){return z("/admin/context",{method:"POST",body:e,lockKey:"admin:context:create"})},updateAdminContext(e,a){return z(`/admin/context/${encodeURIComponent(e)}`,{method:"PUT",body:a,lockKey:`admin:context:upd:${e}`})},deleteAdminContext(e){return z(`/admin/context/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:context:del:${e}`})},listAdminLlmTraces(e=50){return z(`/admin/llm-traces?limit=${encodeURIComponent(String(e))}`)},listEntityContextNotes(e,a,t){const n=new URLSearchParams;t!=null&&t.period_id&&n.set("period_id",t.period_id),(t==null?void 0:t.include_inactive)!==void 0&&n.set("include_inactive",String(t.include_inactive));const l=n.toString();return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes${l?`?${l}`:""}`)},createEntityContextNote(e,a,t){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes`,{method:"POST",body:t,lockKey:`work:note:create:${a}`})},updateEntityContextNote(e,a,t,n){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`work:note:upd:${t}`})},deleteEntityContextNote(e,a,t){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"DELETE",lockKey:`work:note:del:${t}`})},submitApprovalTicket(e){const a=`approval:submit:${e.company_id}:${e.entity_id}:${e.cycle}:${e.period_id}:${e.action_type}:${e.expected_revision}:${e.run_id??""}`;return z("/approvals/submit",{method:"POST",body:e,idempotencySlot:a,lockKey:`approval:submit:${e.action_type}`})},listPendingApprovals(e){const a=new URLSearchParams;return a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("status",(e==null?void 0:e.status)??"pending"),a.set("limit",String((e==null?void 0:e.limit)??50)),z(`/approvals/pending?${a.toString()}`)},decideApprovalTicket(e,a){const t=`approval:decide:${e}:${a.decision}`;return z(`/approvals/${encodeURIComponent(e)}/decision`,{method:"POST",body:a,idempotencySlot:t,lockKey:`approval:decide:${e}`})},listKnowledgeDocs(e){const a=new URLSearchParams;return a.set("doc_type",(e==null?void 0:e.doc_type)??""),a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("include_inactive",e!=null&&e.include_inactive?"true":"false"),z(`/admin/knowledge-docs?${a.toString()}`)},createKnowledgeDoc(e){return z("/admin/knowledge-docs",{method:"POST",body:e,lockKey:"admin:knowledge:create"})},deleteKnowledgeDoc(e){return z(`/admin/knowledge-docs/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:knowledge:del:${e}`})},listSemanticMetrics(){return z("/admin/semantic-metrics")},getTrendsEarningsSupplement(e){return z(`/trends/earnings-supplement?${Bt(e)}`)},async downloadTrendsSupplementXlsx(e,a){const t={};aa&&(t.Authorization=`Bearer ${aa}`);const n=await fetch(`${ct}/trends/earnings-supplement.xlsx?${Bt(e)}`,{headers:t});if(!n.ok){let d="Gagal mengunduh berkas Excel suplemen tren perubahan.";try{const c=await n.json();typeof(c==null?void 0:c.detail)=="string"&&(d=c.detail)}catch{}throw new Ye(n.status,d)}const l=await n.blob(),r=URL.createObjectURL(l),o=document.createElement("a");o.href=r,o.download=a,document.body.appendChild(o),o.click(),o.remove(),URL.revokeObjectURL(r)}},mi=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],on=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function s(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function B(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function Wa(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,l]=String(t).split("."),r=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!l||/^0+$/.test(l)?r:`${r},${l.replace(/0+$/,"")}`}function V(e,a=!1){const t=B(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${Wa(Math.abs(t),2)}`}function ua(e,a=!1,t="%"){const n=B(e);if(n===null)return"n.a.";const l=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${l}`:`${n<0?"-":a?"+":""}${Wa(Math.abs(n),2)}${l}`}function oe(e,a=!1,t="%"){return ua(e,a,t==="poin persentase"?"pp":t)}const It=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function Je(e){return e?typeof e=="string"?!It.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!It.has(e.key):!0}function ut(e,a=!1){const t=B(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${Wa(Math.abs(t),1)} hari`}function ue(e,a,t=!1){const n=B(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?V(n,t):a==="%"||a==="poin persentase"?ua(n,t,a):a==="hari"?ut(n,t):`${n<0?"-":t&&n>0?"+":""}${Wa(Math.abs(n),2)}`}function re(e,a,t=!0){const n=B(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function dn(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],l=Number(t[2])-1;return`${a?on[l]:mi[l]} ${n}`}const bi={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function xa(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],l=Number(t[2]);if(a==="monthly")return dn(e);if(a==="quarterly"){const r=Math.ceil(l/3);return`Q${r} ${n} (${bi[r]})`}return`FY ${n} (Jan s.d. Des ${n})`}function wt(e,a){const t=Array.from(new Set(e)).filter(l=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(l)).sort((l,r)=>r.localeCompare(l));return a==="monthly"?t.map(l=>({value:l,label:dn(l)})):a==="quarterly"?t.filter(r=>{const o=Number(r.slice(5,7));return o===3||o===6||o===9||o===12}).map(r=>({value:r,label:xa(r,"quarterly")})):t.filter(l=>l.endsWith("-12")).map(l=>({value:l,label:xa(l,"annual")}))}function qa(e,a,t){const n=wt(t,a);if(n.length===0||n.some(r=>r.value===e))return e;const l=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(l){const r=l[1],o=Number(l[2]);if(a==="quarterly"){const d=String(Math.ceil(o/3)*3).padStart(2,"0"),c=`${r}-${d}`;if(n.some(m=>m.value===c))return c}else if(a==="annual"){const d=`${r}-12`;if(n.some(c=>c.value===d))return d}}return n[0].value}function ta(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function be(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${on[t]} ${a[1]}`}function Ft(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const pt="verifat_kpi_slots_v1",gi='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',fi='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function vi(){try{const e=window.localStorage.getItem(pt);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,l]of Object.entries(a))if(Array.isArray(l)){const r=l.filter(o=>typeof o=="string"&&o.length>0);r.length>0&&(t[n]=r)}return t}catch{return{}}}function yi(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(pt);return}window.localStorage.setItem(pt,JSON.stringify(e))}catch{}}function xt(e,a,t,n,l=4){const r=new Set(t.map(m=>m.key)),o=Math.min(l,t.length),d=[],c=m=>{d.length<o&&r.has(m)&&!d.includes(m)&&d.push(m)};for(const m of e[a]??[])c(m);for(const m of n)c(m);for(const m of t)c(m.key);return d}function hi(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const l=n[a];if(l===t)return{nextKeys:n,swappedIdx:null};const r=n.indexOf(t);return r>=0?(n[a]=t,n[r]=l,{nextKeys:n,swappedIdx:r}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function cn(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${s(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${s(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${s(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function un(e,a){const t=a[0];return e.map(n=>{const l=n.key===t,r=!l&&a.includes(n.key),o=l?"Aktif":r?"Tukar":"";return`
        <button
          type="button"
          class="kpi-back-opt ${l?"is-active":""}"
          role="option"
          aria-selected="${l}"
          data-kpi-back-pick="${s(n.key)}"
        >
          <span class="kpi-back-opt-top">
            <span class="kpi-back-opt-lbl">${s(n.shortTitle??n.title)}</span>
            ${o?`<span class="kpi-back-opt-tag ${l?"is-active":""}">${o}</span>`:""}
          </span>
          <span class="kpi-back-opt-val">${s(n.valueText)}</span>
        </button>
      `}).join("")}function pn(e){const a=e.shortTitle??e.title;return`
    <div class="kpi-compact-meta">
      <div class="kpi-compact-top">
        <span class="kpi-compact-title">${s(a)}</span>
        ${e.badgeText?`<span class="badge kpi-compact-badge ${e.badgeClass??""}">${s(e.badgeText)}</span>`:""}
      </div>
      <div class="kpi-foot kpi-compact-foot">${e.footHtml}</div>
    </div>
    <div class="kpi-compact-right">
      <div class="kpi-num kpi-compact-val">${s(e.valueText)}</div>
    </div>
  `}function mn(e,a,t){const n=new Map(a.map(d=>[d.key,d])),l=t.map(d=>n.get(d)).filter(d=>!!d);if(l.length===0)return"";const[r,...o]=l;return`
    <div class="kpi-split-60-40" data-kpi-scope="${s(e)}">
      <div class="hero-flip-scene" data-kpi-hero-scene="${s(e)}">
        <div class="hero-flip-inner" data-kpi-hero-inner>
          <div
            class="kpi-hero-card hero-flip-face hero-flip-front"
            role="button"
            tabindex="0"
            aria-expanded="false"
            aria-label="Ubah metrik utama: ${s(r.title)}"
            data-kpi-slot="0"
          >
            ${cn(r)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${un(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${gi}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${fi}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kpi-compact-stack">
        ${o.map((d,c)=>{const m=c+1;return`
              <div class="kpi-compact-slot" data-kpi-slot-wrap="${m}">
                <button
                  type="button"
                  class="kpi-compact-row"
                  data-kpi-slot="${m}"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Ubah metrik: ${s(d.shortTitle??d.title)}"
                >
                  ${pn(d)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let ia=null;function bn(e){ia&&(ia(),ia=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(v=>[v.key,v]));let n=[...e.activeKeys],l=null,r=null,o=null;const d=a.querySelector("[data-kpi-hero-inner]"),c=a.querySelector('[data-kpi-slot="0"]'),m=a.querySelector(".kpi-hero-back"),u=a.querySelector("[data-kpi-back-grid]"),g=v=>{v&&(v.classList.remove("is-swapped"),v.offsetWidth,v.classList.add("is-swapped"),window.setTimeout(()=>v.classList.remove("is-swapped"),480))},k=v=>{!d||!c||!m||(d.classList.toggle("is-flipped",v),c.setAttribute("aria-expanded",String(v)),m.setAttribute("aria-hidden",String(!v)))},p=()=>{if(l!==null){const v=a.querySelector(`[data-kpi-slot="${l}"]`);v==null||v.setAttribute("aria-expanded","false")}l=null,r&&(r.remove(),r=null),o&&(o.remove(),o=null)},y=v=>{const h=t.get(n[0]);c&&h&&(c.innerHTML=cn(h),c.setAttribute("aria-label",`Ubah metrik utama: ${h.title}`)),u&&(u.innerHTML=un(e.catalog,n));for(let A=1;A<n.length;A+=1){const x=a.querySelector(`[data-kpi-slot="${A}"]`),F=t.get(n[A]);x&&F&&(x.innerHTML=pn(F),x.setAttribute("aria-label",`Ubah metrik: ${F.shortTitle??F.title}`))}for(const A of v)g(A===0?c:a.querySelector(`[data-kpi-slot="${A}"]`))},w=(v,h,A)=>{const{nextKeys:x,swappedIdx:F}=hi(n,v,h),T=x.some(($,O)=>$!==n[O]);n=x,T&&(e.onChangeSlots(e.scopeKey,[...n]),y(F!==null?[v,F]:[v])),A?k(!1):p()},P=v=>{const h=xt({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=h,e.onChangeSlots(e.scopeKey,null),y(h.map((A,x)=>x)),v?k(!1):p()},S=v=>{if(k(!1),l===v){p();return}p();const h=a.querySelector(`[data-kpi-slot-wrap="${v}"]`),A=a.querySelector(`[data-kpi-slot="${v}"]`);if(!h||!A)return;l=v,A.setAttribute("aria-expanded","true");const x=n[v],F=e.catalog.map(T=>{const $=T.key===x,O=!$&&n.includes(T.key),D=$?"Aktif":O?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${$?"is-active":""}"
            role="option"
            aria-selected="${$}"
            data-kpi-pop-pick="${s(T.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${s(T.shortTitle??T.title)}</span>
              ${D?`<span class="kpi-pop-tag ${$?"is-active":""}">${D}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${s(T.valueText)}</span>
          </button>
        `}).join("");o=document.createElement("div"),o.className="kpi-popover-backdrop",o.addEventListener("click",()=>p()),document.body.appendChild(o),r=document.createElement("div"),r.className="kpi-popover",r.setAttribute("role","dialog"),r.setAttribute("aria-label","Pilih variabel kartu"),r.innerHTML=`
      <div class="kpi-pop-head">
        <span class="kpi-pop-title">Pilih Variabel</span>
        <div class="kpi-pop-head-actions">
          <button type="button" class="kpi-pop-reset" data-kpi-reset="pop">Atur Ulang Bawaan</button>
          <button type="button" class="kpi-pop-close" data-kpi-close="pop" aria-label="Tutup menu variabel">Tutup</button>
        </div>
      </div>
      <div class="kpi-pop-list" role="listbox" aria-label="Daftar variabel cakupan aktif">
        ${F}
      </div>
    `,r.addEventListener("click",T=>{const $=T.target;if(!$)return;const O=$.closest("[data-kpi-pop-pick]");if(O!=null&&O.dataset.kpiPopPick){w(v,O.dataset.kpiPopPick,!1),A.focus();return}if($.closest('[data-kpi-reset="pop"]')){P(!1),A.focus();return}$.closest('[data-kpi-close="pop"]')&&(p(),A.focus())}),h.appendChild(r)};c==null||c.addEventListener("click",()=>{p(),k(!0)}),c==null||c.addEventListener("keydown",v=>{(v.key==="Enter"||v.key===" ")&&(v.preventDefault(),p(),k(!0))}),m==null||m.addEventListener("click",v=>{const h=v.target;if(!h)return;const A=h.closest("[data-kpi-back-pick]");if(A!=null&&A.dataset.kpiBackPick){w(0,A.dataset.kpiBackPick,!0),c==null||c.focus();return}if(h.closest('[data-kpi-reset="hero"]')){P(!0),c==null||c.focus();return}h.closest('[data-kpi-close="hero"]')&&(k(!1),c==null||c.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(v=>{v.addEventListener("click",()=>{const h=Number(v.dataset.kpiSlot??0);h>=1&&S(h)})});const E=v=>{if(!a.isConnected){L();return}const h=v.target;if(h){if(l!==null&&r&&!r.contains(h)){const A=a.querySelector(`[data-kpi-slot-wrap="${l}"]`);A!=null&&A.contains(h)||p()}d!=null&&d.classList.contains("is-flipped")&&!d.contains(h)&&k(!1)}},b=v=>{var h;if(!a.isConnected){L();return}if(v.key==="Escape")if(l!==null){const A=l;p(),(h=a.querySelector(`[data-kpi-slot="${A}"]`))==null||h.focus()}else d!=null&&d.classList.contains("is-flipped")&&(k(!1),c==null||c.focus())},L=()=>{p(),document.removeEventListener("click",E),document.removeEventListener("keydown",b),ia===L&&(ia=null)};document.addEventListener("click",E),document.addEventListener("keydown",b),ia=L}function gn(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,analystDropdownOpen:!1,mobileSheetOpen:!1,mobileAnalystSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,monInvoiceDrafts:null,monOpsTab:"ap",monArAging:null,monBankRecon:null,planMode:"forecast",planSubView:"budget",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,planLiveSyncResult:null,planLiveSyncBusy:!1,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",openPeriodBasis:"prorata",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,trendsRange:6,trendsMetric:"revenue",trendsMixMode:"rp",trendsBridgeMode:"span",trendsSuppTab:"segments",trendsMobSuppView:"cards",trendsMobBridgeView:"chart",trendsFocusedIdx:null,trendsData:null,trendsLoading:!1,trendsError:null,trendsDrawerOpen:!1,trendsDrawerMeta:null,trendsDrilldownLoading:!1,trendsDrilldownData:null,trendsExporting:!1,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:vi(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0,repWaPanelOpen:!1,repWaApproved:!1,repWaPreview:null,demoStatus:null,onboardingStatus:null,onboardingSubmitting:!1,adminTab:"users",adminAlertsSubTab:"rules",adminLlmSubTab:"profiles",adminContextEntries:[],adminContextLoading:!1,adminContextSaving:!1,adminContextError:null,adminContextEditingId:null,adminLlmTraces:null,adminTracesLoading:!1,adminTracesError:null,adminExpandedTraceId:null,adminKnowledgeDocs:[],adminKnowledgeLoading:!1,adminKnowledgeSaving:!1,adminKnowledgeError:null,adminSemanticVersion:"",adminSemanticMetrics:[],adminSemanticLoading:!1,adminSemanticError:null,adminUsers:[],adminEntities:[],adminLoading:!1,adminUserSearch:"",adminUserStatusFilter:"all",adminUserEntityFilter:"all",adminEntitySearch:"",adminEntityLevelFilter:"all",adminEntityStatusFilter:"all",adminLlmConfig:null,adminLlmProfiles:[],adminLlmChain:[],adminLlmProfilesLoading:!1,adminLlmTestingProfileId:null,adminLlmLoading:!1,adminLlmSaving:!1,adminLlmTesting:!1,adminLlmTestResult:null,adminAlertEntityId:"",adminWaSavingUserId:null,adminWaTestingUserId:null,adminUserSavingId:null,adminEditingScopeUserId:null,adminDrawer:null,adminModal:null,adminScheduler:null,adminSchedulerLoading:!1,adminSchedulerSaving:!1,adminSchedulerRunningJob:null,adminSchedulerDryRun:!0,adminBotStatus:null,adminBotStatusLoading:!1,notifDrawerOpen:!1,notifStatusFilter:"unread",notifCategoryFilter:"all",notifUnreadCount:0,notifItems:[],notifLoading:!1,notifEvaluating:!1,alertRulesCanEdit:!1,alertRulesIsCustomized:!1,alertRules:[],alertRulesLoading:!1,alertRulesSaving:!1,waBinding:null,contextSummary:null,contextSummaryLoading:!1,contextSummaryCollapsed:!1,closeChecklistCollapsed:!1,drilldownOpen:!1,drilldownLoading:!1,drilldownData:null,closeChecklist:null,investigatingAnomaly:!1,investigationResult:null,investigationError:null,entityContextNotes:[],entityNotesCollapsed:!0,entityNotesLoading:!1,entityNotesSaving:!1,entityNotesError:null,entityNoteEditingId:null,assistantOpen:!1,assistantClosing:!1,assistantExpanded:!1,assistantQuickPromptsOpen:!1,assistantSending:!1,assistantCycle:"monthly",assistantPeriod:"2026-12",assistantThread:[],assistantExpandedCitationMsgId:null,assistantError:null,pendingApprovals:[],approvalsLoading:!1,approvalBusyCode:null,approvalSubmitting:!1}}function Ge(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Be(e,a){var n;const t=Ge(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function ki(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Ya(e){return["monthly","quarterly","annual"]}const $i=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"],jt=`<svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <rect x="6" y="5" width="20" height="4.4" rx="2.2" fill="#FFFFFF"/>
  <rect x="6" y="13.5" width="14.5" height="4.4" rx="2.2" fill="#C7D5FE"/>
  <rect x="6" y="5" width="4.6" height="22" rx="2.3" fill="#FFFFFF"/>
  <circle cx="23.5" cy="23.5" r="3.4" fill="#86EFAC"/>
</svg>`,fn=`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="15 3 21 3 21 9"></polyline>
  <polyline points="9 21 3 21 3 15"></polyline>
  <line x1="21" y1="3" x2="14" y2="10"></line>
  <line x1="3" y1="21" x2="10" y2="14"></line>
</svg>`,vn=`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="4 14 10 14 10 20"></polyline>
  <polyline points="20 10 14 10 14 4"></polyline>
  <line x1="14" y1="10" x2="21" y2="3"></line>
  <line x1="3" y1="21" x2="10" y2="14"></line>
</svg>`,_i=`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <line x1="18" y1="6" x2="6" y2="18"></line>
  <line x1="6" y1="6" x2="18" y2="18"></line>
</svg>`,wi=["Ringkas kondisi periode ini","Penyimpangan terbesar vs anggaran","Kecukupan kas 14 hari"];function xi(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}const yn={get_financial_statement_summary:"Ringkasan 5 Laporan",get_variance_findings:"Temuan Varians",get_account_drilldown_lines:"Rincian Jurnal Akun",get_cash_and_payables_status:"Kas & Utang Pemasok",get_ar_and_bank_recon_status:"Piutang & Rekonsiliasi Bank",get_entity_context_packet:"Konteks Entitas",compute_financial_metrics:"Kalkulator Metrik Decimal",compare_entities_metrics:"Bandingkan Antarunit",get_multi_period_trend:"Tren Multi-Periode",search_company_knowledge:"Pengetahuan Perusahaan"};function hn(e){return yn[e]??e.replace(/_/g," ")}function Kt(e){return s(e).replace(/\n/g,"<br>")}function mt(e){return e.scrollHeight-e.scrollTop-e.clientHeight<=80}function kn(e){const a=Ge(e),t=(a==null?void 0:a.entity_name)??e.entityId,n=Ya(),l=n.includes(e.assistantCycle)?e.assistantCycle:n[0],r=a&&a.periods.length>0?a.periods:$i,o=wt(r,l),c=(o.some(u=>u.value===e.assistantPeriod)||!e.assistantPeriod?o:[{value:e.assistantPeriod,label:e.assistantPeriod},...o]).map(u=>`<option value="${s(u.value)}" ${u.value===e.assistantPeriod?"selected":""}>${s(u.label)}</option>`).join(""),m=n.map(u=>`<option value="${s(u)}" ${u===l?"selected":""}>${s(ta(u))}</option>`).join("");return{entityName:t,cycleOptionsHtml:m,periodOptionsHtml:c}}function Si(e,a,t){if(!a||a.length===0)return"";const n=e.replace(/[^a-zA-Z0-9_-]/g,"-"),l=t?`<div class="assistant-citation-panel" id="ast-cite-panel-${s(n)}" role="region" aria-label="Rincian sumber bukti">
        ${a.map(r=>{const o=r.source_sha256?r.source_sha256.slice(0,8):"";return`
              <div class="assistant-citation-item">
                <div class="assistant-citation-item-top">
                  <span class="assistant-citation-tool">${s(hn(r.tool))}</span>
                  ${o?`<span class="assistant-citation-sha tabular">SHA-256: ${s(o)}</span>`:""}
                </div>
                <div class="assistant-citation-meta tabular">${s(r.entity_id)} | ${s(r.period_id)}</div>
                <div class="assistant-citation-label">${s(r.label)}</div>
              </div>
            `}).join("")}
      </div>`:"";return`
    <div class="assistant-citations-bar">
      <button
        type="button"
        class="assistant-citation-toggle"
        data-citation-toggle="${s(e)}"
        aria-expanded="${t}"
        aria-controls="ast-cite-panel-${s(n)}"
      >Bukti (${a.length})</button>
    </div>
    ${l}
  `}function Ei(e,a){if(e.role==="user")return`
      <div class="assistant-msg is-user">
        <div class="assistant-bubble">${Kt(e.text)}</div>
        <span class="assistant-msg-time">${s(e.timestamp)}</span>
      </div>
    `;const t=e.audit_status==="verified"?'<span class="assistant-audit-badge">Teraudit Decimal</span>':e.blocked?'<span class="assistant-blocked-badge">Dibatasi Keamanan</span>':"",n=e.graph_used==="investigation_graph"&&e.tools_called&&e.tools_called.length>0?`<div class="assistant-tools-row" aria-label="Alat penelusuran yang dipanggil">${e.tools_called.map(o=>`<span class="assistant-tool-chip">${s(hn(o))}</span>`).join("")}</div>`:"",l=[];e.llm_mode&&l.push(`Mode: ${e.llm_mode}`),e.source_sha256&&l.push(`SHA-256: ${e.source_sha256.slice(0,8)}`),e.security_category&&l.push(`Kategori: ${e.security_category}`);const r=l.length?`<div class="assistant-msg-footnote tabular">${s(l.join(" | "))}</div>`:"";return`
    <div class="assistant-msg is-bot">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Fiannce</span>
          ${t}
        </div>
        <div class="assistant-msg-copy tabular">${Kt(e.text)}</div>
        ${n}
        ${Si(e.id,e.citations,a)}
        ${r}
      </div>
      <span class="assistant-msg-time">${s(e.timestamp)}</span>
    </div>
  `}function Ai(){return`
    <div class="assistant-msg is-bot" id="assistant-typing-card" role="status" aria-live="polite">
      <div class="assistant-typing-bubble">
        <span>Fiannce sedang mengetik</span>
        <span class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
      </div>
    </div>
  `}function $n(e){var l;const a=!!((l=e.session)!=null&&l.is_demo),t=e.pendingApprovals.filter(r=>r.entity_id===e.entityId);if(t.length===0)return"";const n=t.map(r=>{const o=e.approvalBusyCode===r.ticket_code,d=a||!r.can_decide||o,c=a?"Mode Demo baca-saja":r.can_decide?"":r.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
        <div class="assistant-approval-card" data-dock-approval-card="${s(r.ticket_code)}">
          <div class="assistant-approval-top">
            <span class="assistant-approval-code tabular">${s(r.ticket_code)}</span>
            <span class="assistant-approval-type">${s(xi(r.action_type))}</span>
          </div>
          <p class="assistant-approval-summary">${s(r.summary_label)}</p>
          ${c?`<p class="assistant-approval-reason">${s(c)}</p>`:""}
          <div class="assistant-approval-actions">
            <button
              type="button"
              class="assistant-apr-btn is-approve"
              data-dock-approval-decision="approve"
              data-ticket-code="${s(r.ticket_code)}"
              ${d?"disabled":""}
              ${o?'aria-busy="true"':""}
            >${o?"Memproses...":"Setujui"}</button>
            <button
              type="button"
              class="assistant-apr-btn is-reject"
              data-dock-approval-decision="reject"
              data-ticket-code="${s(r.ticket_code)}"
              ${d?"disabled":""}
              ${o?'aria-busy="true"':""}
            >${o?"Memproses...":"Tolak"}</button>
          </div>
        </div>
      `}).join("");return`
    <div class="assistant-approval-strip" id="assistant-approval-strip" role="region" aria-label="Persetujuan tertunda unit aktif">
      <div class="assistant-approval-head">
        <span class="assistant-approval-heading">Persetujuan Tertunda</span>
        <span class="assistant-approval-count tabular">${t.length}</span>
      </div>
      ${n}
    </div>
  `}function _n(e){const a=`
    <div class="assistant-welcome-card">
      <strong>Selamat datang di Fiannce</strong>
      <p>Saya siap membantu membedah tren kinerja, penyimpangan anggaran, dan kecukupan kas berdasarkan data teraudit pada layar aktif Anda.</p>
    </div>
  `,t=e.assistantThread.map(r=>Ei(r,e.assistantExpandedCitationMsgId===r.id)).join(""),n=e.assistantSending?Ai():"",l=e.assistantError?`<div class="assistant-error-box" role="alert">${s(e.assistantError)}</div>`:"";return`${a}${t}${n}${l}`}function Pi(e){if(!e.session)return"";const a=e.assistantOpen,t=e.assistantClosing,n=e.assistantExpanded,l=e.assistantQuickPromptsOpen,r=e.assistantSending,{entityName:o,cycleOptionsHtml:d,periodOptionsHtml:c}=kn(e),m=["assistant-panel"];a?m.push("is-open"):t&&m.push("is-closing"),n&&m.push("is-expanded");const u=n?"Kecilkan panel Fiannce":"Perbesar panel Fiannce",g=n?"Kecilkan panel":"Perbesar panel";return`
    <div class="assistant-dock-root no-print" id="assistant-dock-root">
      <button
        type="button"
        class="assistant-launcher ${a?"is-hidden":""}"
        id="assistant-launcher"
        data-tooltip="Fiannce"
        aria-expanded="${a}"
        aria-controls="assistant-panel"
        aria-label="Buka Fiannce"
      >${jt}</button>

      <aside
        class="${m.join(" ")}"
        id="assistant-panel"
        role="dialog"
        aria-modal="false"
        aria-labelledby="assistant-title"
        aria-hidden="${!a}"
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
            <div class="assistant-avatar" aria-hidden="true">${jt}</div>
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
              title="${g}"
              aria-label="${u}"
              aria-pressed="${n}"
            >${n?vn:fn}</button>
            <button
              type="button"
              class="assistant-icon-btn"
              id="btn-assistant-close"
              title="Tutup Fiannce"
              aria-label="Tutup panel Fiannce"
            >${_i}</button>
          </div>
        </div>

        <div class="assistant-context-bar" id="assistant-context-bar" aria-label="Konteks pertanyaan Fiannce">
          <span class="assistant-ctx-scope" id="assistant-ctx-scope" title="${s(o)}">${s(o)}</span>
          <div class="assistant-ctx-pickers">
            <select id="assistant-cycle" aria-label="Siklus pertanyaan Fiannce">${d}</select>
            <select id="assistant-period" aria-label="Periode pertanyaan Fiannce">${c}</select>
          </div>
        </div>

        <div class="assistant-approval-slot" id="assistant-approval-slot">${$n(e)}</div>

        <div class="assistant-messages-wrap">
          <div
            class="assistant-messages"
            id="assistant-messages"
            role="log"
            aria-live="polite"
            aria-label="Riwayat percakapan Fiannce"
          >
            ${_n(e)}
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
            aria-expanded="${l}"
            aria-controls="assistant-qp-drawer"
          >
            <span>Pertanyaan Cepat (Paket Direksi)</span>
            <span class="fd-qp-caret" aria-hidden="true">&#9662;</span>
          </button>
          <div class="fd-qp-drawer ${l?"is-open":""}" id="assistant-qp-drawer" aria-hidden="${!l}">
            <div class="fd-qp-inner">
              <div class="fd-qp-list">
                ${wi.map((k,p)=>`<button type="button" class="fd-qp-btn" data-assistant-prompt="${s(k)}" ${r?'disabled aria-busy="true"':""}>${p+1}. ${s(k)}</button>`).join("")}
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
              ${r?'disabled aria-busy="true"':""}
            ></textarea>
            <button
              type="submit"
              class="assistant-send-btn"
              id="assistant-send-btn"
              aria-label="${r?"Memproses pertanyaan":"Kirim pertanyaan"}"
              ${r?'disabled aria-busy="true"':""}
            >${r?"Memproses...":"Kirim"}</button>
          </form>
        </div>
      </aside>
    </div>
  `}function Me(e,a){const t=document.getElementById("assistant-dock-root"),n=document.getElementById("assistant-launcher"),l=document.getElementById("assistant-panel"),r=document.getElementById("btn-assistant-expand"),o=document.getElementById("assistant-ctx-scope"),d=document.getElementById("assistant-cycle"),c=document.getElementById("assistant-period"),m=document.getElementById("assistant-messages"),u=document.getElementById("btn-assistant-scroll-bottom"),g=document.getElementById("btn-assistant-qp-toggle"),k=document.getElementById("assistant-qp-drawer"),p=document.getElementById("assistant-input"),y=document.getElementById("assistant-send-btn");if(!t||!n||!l||!m||!p||!y)return!1;const w=e.assistantOpen,P=e.assistantClosing,S=e.assistantExpanded,E=e.assistantQuickPromptsOpen,b=e.assistantSending;n.classList.toggle("is-hidden",w),n.setAttribute("aria-expanded",String(w)),l.classList.toggle("is-open",w),l.classList.toggle("is-closing",!w&&P),l.classList.toggle("is-expanded",S),l.setAttribute("aria-hidden",String(!w)),r&&(r.innerHTML=S?vn:fn,r.setAttribute("aria-pressed",String(S)),r.setAttribute("aria-label",S?"Kecilkan panel Fiannce":"Perbesar panel Fiannce"),r.setAttribute("title",S?"Kecilkan panel":"Perbesar panel"));const{entityName:L,cycleOptionsHtml:v,periodOptionsHtml:h}=kn(e);o&&(o.textContent=L,o.setAttribute("title",L)),d&&(d.innerHTML=v),c&&(c.innerHTML=h);const A=document.getElementById("assistant-approval-slot");A&&(A.innerHTML=$n(e));const x=(a==null?void 0:a.forceScrollBottom)===!0||(a==null?void 0:a.scrollBottom)!==!1&&mt(m);return m.innerHTML=_n(e),x&&(m.scrollTop=m.scrollHeight),u&&u.classList.toggle("is-visible",!mt(m)),g&&g.setAttribute("aria-expanded",String(E)),k&&(k.classList.toggle("is-open",E),k.setAttribute("aria-hidden",String(!E))),p.disabled=b,y.disabled=b,y.textContent=b?"Memproses...":"Kirim",y.setAttribute("aria-label",b?"Memproses pertanyaan":"Kirim pertanyaan"),b?(p.setAttribute("aria-busy","true"),y.setAttribute("aria-busy","true")):(p.removeAttribute("aria-busy"),y.removeAttribute("aria-busy")),t.querySelectorAll(".fd-qp-btn").forEach(F=>{F.disabled=b,b?F.setAttribute("aria-busy","true"):F.removeAttribute("aria-busy")}),!0}function Li(e,a,t){const n=e.querySelector("#assistant-launcher"),l=e.querySelector("#btn-assistant-expand"),r=e.querySelector("#btn-assistant-close"),o=e.querySelector("#assistant-cycle"),d=e.querySelector("#assistant-period"),c=e.querySelector("#btn-assistant-qp-toggle"),m=e.querySelector("#btn-assistant-scroll-bottom"),u=e.querySelector("#assistant-form"),g=e.querySelector("#assistant-input"),k=e.querySelector("#assistant-messages");n==null||n.addEventListener("click",()=>{t.onToggleAssistant(!0)}),l==null||l.addEventListener("click",()=>{const b=e.querySelector("#assistant-panel");b&&(b.style.height=""),t.onToggleAssistantExpand(!a.assistantExpanded)});const p=e.querySelector("#assistant-panel"),y=e.querySelector("#assistant-panel-resize-handle"),w=e.querySelector("#assistant-input-resize-handle"),P=(b,L,v)=>{if(!b||!L)return;let h=null,A=0,x=0;const F=()=>{var T;if(h!==null){try{b.hasPointerCapture(h)&&b.releasePointerCapture(h)}catch{}h=null,b.classList.remove("is-dragging"),(T=v.onEnd)==null||T.call(v)}};b.addEventListener("pointerdown",T=>{var $;if(!(T.button!==0&&T.pointerType==="mouse")){T.preventDefault(),h=T.pointerId,A=T.clientY,x=L.getBoundingClientRect().height||v.min,b.classList.add("is-dragging"),($=v.onStart)==null||$.call(v);try{b.setPointerCapture(T.pointerId)}catch{}}}),b.addEventListener("pointermove",T=>{if(h!==T.pointerId)return;const $=Math.max(v.min,Math.min(v.max(),Math.round(x-(T.clientY-A))));L.style.height=`${$}px`}),b.addEventListener("pointerup",F),b.addEventListener("pointercancel",F)};P(w,g,{min:44,max:()=>220}),P(y,p,{min:420,max:()=>Math.max(420,Math.round(window.innerHeight*.88)),onStart:()=>p==null?void 0:p.classList.add("is-resizing"),onEnd:()=>p==null?void 0:p.classList.remove("is-resizing")}),r==null||r.addEventListener("click",()=>{t.onToggleAssistant(!1)}),o==null||o.addEventListener("change",()=>{const b=o.value;b&&t.onChangeAssistantCycle(b)}),d==null||d.addEventListener("change",()=>{const b=d.value;b&&t.onChangeAssistantPeriod(b)}),c==null||c.addEventListener("click",()=>{t.onToggleAssistantQuickPrompts(!a.assistantQuickPromptsOpen)}),e.querySelectorAll(".fd-qp-btn").forEach(b=>{b.addEventListener("click",()=>{var v;if(a.assistantSending)return;const L=((v=b.dataset.assistantPrompt)==null?void 0:v.trim())??"";L&&(t.onToggleAssistantQuickPrompts(!1),t.onSendAssistantMessage(L))})});const S=()=>{if(a.assistantSending)return;const b=(g==null?void 0:g.value.trim())??"";if(!b){g==null||g.focus();return}g&&(g.value=""),t.onSendAssistantMessage(b)};u==null||u.addEventListener("submit",b=>{b.preventDefault(),!a.assistantSending&&S()}),g==null||g.addEventListener("keydown",b=>{if(b.key==="Enter"&&!b.shiftKey){if(b.preventDefault(),a.assistantSending)return;S()}});const E=e.querySelector("#assistant-approval-slot");E==null||E.addEventListener("click",b=>{var A;const L=(A=b.target)==null?void 0:A.closest("[data-dock-approval-decision]");if(!L||L.disabled)return;const v=L.dataset.ticketCode,h=L.dataset.dockApprovalDecision;!v||h!=="approve"&&h!=="reject"||t.onDecideApproval(v,h,"")}),k==null||k.addEventListener("click",b=>{var h;const L=(h=b.target)==null?void 0:h.closest("[data-citation-toggle]");if(!L)return;const v=L.dataset.citationToggle;v&&t.onToggleAssistantCitation(v)}),k==null||k.addEventListener("scroll",()=>{m&&m.classList.toggle("is-visible",!mt(k))}),m==null||m.addEventListener("click",()=>{if(!k)return;const b=typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;typeof k.scrollTo=="function"?k.scrollTo({top:k.scrollHeight,behavior:b?"auto":"smooth"}):k.scrollTop=k.scrollHeight,m.classList.remove("is-visible")}),k&&(k.scrollTop=k.scrollHeight)}function Ti(e,a=[]){return Array.from({length:e},(t,n)=>`<div class="skel skel-line" style="width:${a[n%a.length]??"100%"};"></div>`).join("")}function St(){return`
    <div class="kpi-split-60-40">
      <div class="skel-hero-card">
        <div class="skel skel-line skel-on-dark" style="width:42%; height:14px;"></div>
        <div class="skel skel-line skel-on-dark" style="width:68%; height:36px; margin-top:12px;"></div>
        <div class="skel skel-line skel-on-dark" style="width:34%; height:12px; margin-top:10px;"></div>
      </div>
      <div class="skel-stack">
        ${Array.from({length:3},()=>`
          <div class="skel-compact-card">
            <div class="skel skel-line" style="width:46%; height:12px;"></div>
            <div class="skel skel-line" style="width:34%; height:18px;"></div>
          </div>`).join("")}
      </div>
    </div>
  `}function Oe(e=4,a=4,t="Memuat data tabel..."){const n=Math.max(1,Math.min(12,e)),l=Math.max(2,Math.min(8,a)),r=Array.from({length:n},(o,d)=>{const c=Array.from({length:l},(m,u)=>`<div class="skel skel-line" style="width:${u===0?"78%":(d+u)%2===0?"62%":"48%"};"></div>`).join("");return`<div class="skel-table-row" style="grid-template-columns:repeat(${l}, minmax(0, 1fr));">${c}</div>`}).join("");return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${s(t)}</span>
      <div class="skel-table">${r}</div>
    </div>
  `}function ze(e=3,a="Memuat data..."){const t=["54%","92%","78%","86%","64%"];return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${s(a)}</span>
      <div class="card skel-card-pad">
        ${Ti(Math.max(1,Math.min(8,e)),t)}
      </div>
    </div>
  `}function Ci(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat arsip laporan resmi...</span>
      ${St()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:18px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:18px; margin-bottom:12px;"></div>
        ${Oe(4,5,"Memuat baris laporan...")}
      </div>
    </div>
  `}function Mi(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat paket Laporan Resmi Direksi...</span>
      <div class="skel-tabs">
        ${Array.from({length:6},(e,a)=>`<div class="skel skel-pill" style="width:${a===0?112:96}px;"></div>`).join("")}
      </div>
      ${St()}
      <div class="skel-grid-2">
        <div class="card skel-card-pad">
          <div class="skel skel-line" style="width:48%; height:16px; margin-bottom:12px;"></div>
          <div class="skel skel-chart-box"></div>
        </div>
        <div class="card skel-card-pad">
          <div class="skel skel-line" style="width:52%; height:16px; margin-bottom:12px;"></div>
          <div class="skel skel-chart-box"></div>
        </div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:34%; height:16px; margin-bottom:12px;"></div>
        <div class="skel-table">
          ${Array.from({length:4},()=>`
            <div class="skel-table-row" style="grid-template-columns:repeat(5, minmax(0, 1fr));">
              <div class="skel skel-line" style="width:82%;"></div>
              <div class="skel skel-line" style="width:62%;"></div>
              <div class="skel skel-line" style="width:48%;"></div>
              <div class="skel skel-line" style="width:58%;"></div>
              <div class="skel skel-line" style="width:64%;"></div>
            </div>`).join("")}
        </div>
      </div>
    </div>
  `}function Di(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat kertas kerja 5 Laporan FAT, buku besar, dan draf analis...</span>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:38%; height:16px;"></div>
        <div class="skel skel-line" style="width:72%; height:12px; margin-top:8px;"></div>
      </div>
      <div class="skel-tabs">
        ${Array.from({length:6},()=>'<div class="skel skel-pill" style="width:104px;"></div>').join("")}
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:54%; height:14px; margin-bottom:12px;"></div>
        <div class="ctx-summary-grid">
          ${Array.from({length:3},()=>`
            <div class="ctx-summary-item">
              <div class="skel skel-line" style="width:50%; height:12px;"></div>
              <div class="skel skel-line" style="width:68%; height:22px; margin-top:8px;"></div>
              <div class="skel skel-line" style="width:84%; height:11px; margin-top:8px;"></div>
            </div>`).join("")}
        </div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:40%; height:16px; margin-bottom:14px;"></div>
        <div class="skel-table">
          ${Array.from({length:6},()=>`
            <div class="skel-table-row" style="grid-template-columns:2fr repeat(4, minmax(0, 1fr));">
              <div class="skel skel-line" style="width:76%;"></div>
              <div class="skel skel-line" style="width:60%;"></div>
              <div class="skel skel-line" style="width:56%;"></div>
              <div class="skel skel-line" style="width:52%;"></div>
              <div class="skel skel-line" style="width:48%;"></div>
            </div>`).join("")}
        </div>
      </div>
    </div>
  `}function Ri(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat data kas likuid dan daftar tagihan pemasok...</span>
      <div class="skel-pulse-grid">
        ${Array.from({length:4},()=>`
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:56%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:20px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
      ${St()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:16px; margin-bottom:12px;"></div>
        ${Oe(4,5,"Memuat daftar tagihan...")}
      </div>
    </div>
  `}function Bi(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat ruang kerja Anggaran dan Prakiraan...</span>
      <div class="card skel-card-pad">
        <div class="skel-tabs" style="margin-bottom:0;">
          ${Array.from({length:4},()=>'<div class="skel skel-pill" style="width:128px; height:38px;"></div>').join("")}
        </div>
      </div>
      <div class="skel-kpi-4">
        ${Array.from({length:4},()=>`
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:52%; height:12px;"></div>
            <div class="skel skel-line" style="width:74%; height:24px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:42%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:38%; height:16px; margin-bottom:12px;"></div>
        ${Oe(5,6,"Memuat matriks 12 bulan...")}
      </div>
    </div>
  `}function Ii(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}function Fi(e){if(!e)return"n.a.";const a=be(e),t=/T(\d{2}:\d{2})/.exec(e);return t?`${a} ${t[1]}`:a}function ji(e,a){var n;const t=(n=e.session)==null?void 0:n.scopes.find(l=>l.entity_id===a);return(t==null?void 0:t.entity_name)??a}const Ki={ap_due:"Utang Pemasok (AP)",ar_due:"Piutang Klien (AR)",cash_floor:"Batas Aman Kas 14 Hari",cost_spike:"Lonjakan Biaya >5%",consolidation:"Selisih Eliminasi Grup",daily_digest:"Ringkasan Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan",sync_warning:"Peringatan Sinkronisasi Data"};function Oi(e){const a=Math.max(0,e.notifUnreadCount),t=e.pendingApprovals.length,n=a+t,l=n>99?"99+":String(n);return`
    <button
      type="button"
      class="bell-btn no-print"
      id="btn-notif-bell"
      aria-expanded="${e.notifDrawerOpen}"
      aria-haspopup="dialog"
      aria-controls="notif-drawer"
      aria-label="Kotak masuk notifikasi (${a} belum dibaca, ${t} menunggu persetujuan)"
      title="Kotak Masuk Notifikasi"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
      </svg>
      <span class="bell-badge ${n===0?"is-zero":""}" id="bell-badge-count">${s(l)}</span>
    </button>
  `}function Ot(e){const a=document.getElementById("btn-notif-bell"),t=document.getElementById("notif-backdrop"),n=document.getElementById("notif-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Ui(e){var d;const a=!!((d=e.session)!=null&&d.is_demo),t=e.notifDrawerOpen?"is-open":"",n=[{key:"unread",label:"Belum Dibaca"},{key:"all",label:"Semua"},{key:"snoozed",label:"Ditunda"},{key:"resolved",label:"Selesai"}],l=c=>{const m=e.approvalBusyCode===c.ticket_code,u=a||!c.can_decide||m,g=c.ticket_code.replace(/[^a-zA-Z0-9_-]/g,"-"),k=ji(e,c.entity_id),p=a?"Mode Demo baca-saja":c.can_decide?"":c.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
      <article class="notif-approval-card" data-approval-card="${s(c.ticket_code)}">
        <div class="notif-item-top">
          <span class="notif-approval-code tabular">${s(c.ticket_code)}</span>
          <span class="badge is-accent">${s(Ii(c.action_type))}</span>
        </div>
        <div class="notif-title">${s(c.summary_label)}</div>
        <div class="notif-approval-meta">
          <span><strong>Entitas:</strong> ${s(k)} (${s(ta(c.cycle))} ${s(xa(c.period_id,c.cycle))})</span>
          <span><strong>Pengaju:</strong> ${s(c.requested_by)}</span>
          <span><strong>Batas waktu:</strong> <span class="tabular">${s(Fi(c.expires_at))}</span></span>
        </div>
        ${p?`<p class="notif-approval-reason" role="note">${s(p)}</p>`:""}
        <div class="field notif-approval-note-field">
          <label for="apr-note-${s(g)}">Catatan Keputusan (Opsional)</label>
          <input
            id="apr-note-${s(g)}"
            type="text"
            maxlength="500"
            placeholder="Tambahkan catatan persetujuan atau penolakan..."
            data-approval-note="${s(c.ticket_code)}"
            ${u?"disabled":""}
          >
        </div>
        <div class="notif-actions">
          <button
            type="button"
            class="btn btn-primary"
            data-approval-decision="approve"
            data-ticket-code="${s(c.ticket_code)}"
            ${u?"disabled":""}
            ${m?'aria-busy="true"':""}
          >${m?"Memproses...":"Setujui"}</button>
          <button
            type="button"
            class="btn admin-btn-danger"
            data-approval-decision="reject"
            data-ticket-code="${s(c.ticket_code)}"
            ${u?"disabled":""}
            ${m?'aria-busy="true"':""}
          >${m?"Memproses...":"Tolak"}</button>
        </div>
      </article>
    `},r=e.pendingApprovals.length>0?`<section class="notif-approval-section" id="notif-approval-section" aria-labelledby="notif-approval-heading">
          <div class="notif-approval-section-head">
            <h3 id="notif-approval-heading" class="notif-approval-heading">Menunggu Persetujuan</h3>
            <span class="badge is-warn tabular">${e.pendingApprovals.length} tiket</span>
          </div>
          ${e.pendingApprovals.map(l).join("")}
        </section>`:"",o=(e.notifLoading||e.approvalsLoading)&&e.notifItems.length===0&&e.pendingApprovals.length===0?ze(4,"Memuat daftar notifikasi..."):e.notifItems.length===0?'<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>':e.notifItems.map(c=>{const m=c.severity==="high"?'<span class="badge is-danger">Prioritas Tinggi</span>':c.severity==="medium"?'<span class="badge is-warn">Perlu Tindak Lanjut</span>':'<span class="badge is-ok">Informasi</span>',u=c.status==="unread"?"Belum Dibaca":c.status==="snoozed"?`Ditunda${c.snoozed_until?` hingga ${c.snoozed_until.slice(0,16).replace("T"," ")}`:""}`:c.status==="resolved"?"Selesai":"Sudah Dibaca",k=B(c.amount_idr??null)!==null?`<strong>${s(V(c.amount_idr??null))}</strong>`:"",p=c.due_date?`<span>Jatuh tempo: ${s(c.due_date)}</span>`:"";return`
              <article class="notif-item ${c.status==="unread"?"is-unread":""} ${c.status==="resolved"?"is-resolved":""}" data-notif-id="${s(c.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${s(Ki[c.category]??c.category)}</span>
                  ${m}
                </div>
                <div class="notif-title">${s(c.title)}</div>
                <p class="notif-summary">${s(c.summary)}</p>
                ${k||p?`<div class="notif-meta">${k}${p}</div>`:""}
                <div class="subline" style="margin:0; font-size:0.74rem;">Status: ${s(u)}</div>
                <div class="notif-actions">
                  ${c.status==="unread"?`<button type="button" class="btn" data-notif-act="mark_read" data-nid="${s(c.id)}" ${a?"disabled":""}>Tandai Dibaca</button>`:""}
                  ${c.status!=="resolved"?`<button type="button" class="btn btn-primary" data-notif-act="resolve" data-nid="${s(c.id)}" ${a?"disabled":""}>Tandai Selesai</button>
                         <button type="button" class="btn btn-soft" data-notif-act="snooze" data-nid="${s(c.id)}" ${a?"disabled":""}>Tunda 24 Jam</button>`:""}
                </div>
              </article>
            `}).join("");return`
    <div class="drawer-backdrop no-print ${t}" id="notif-backdrop" aria-hidden="${!e.notifDrawerOpen}"></div>
    <aside
      class="notif-drawer no-print ${t}"
      id="notif-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-drawer-title"
      aria-hidden="${!e.notifDrawerOpen}"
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
            ${n.map(c=>`<button type="button" role="tab" class="seg-btn" data-notif-status="${c.key}" aria-selected="${e.notifStatusFilter===c.key}">${s(c.label)}</button>`).join("")}
          </div>
        </div>

        <div style="display:flex; gap:8px; align-items:flex-end; flex-wrap:wrap;">
          <div class="field" style="flex:1; min-width:180px;">
            <label for="sel-notif-category">Kategori Pengingat</label>
            <select id="sel-notif-category">
              <option value="all" ${e.notifCategoryFilter==="all"?"selected":""}>Semua Kategori</option>
              <option value="ap_due" ${e.notifCategoryFilter==="ap_due"?"selected":""}>Utang Pemasok (AP)</option>
              <option value="ar_due" ${e.notifCategoryFilter==="ar_due"?"selected":""}>Piutang Klien (AR)</option>
              <option value="cash_floor" ${e.notifCategoryFilter==="cash_floor"?"selected":""}>Batas Aman Kas 14 Hari</option>
              <option value="cost_spike" ${e.notifCategoryFilter==="cost_spike"?"selected":""}>Lonjakan Biaya &gt;5%</option>
              <option value="consolidation" ${e.notifCategoryFilter==="consolidation"?"selected":""}>Selisih Eliminasi Grup</option>
              <option value="daily_digest" ${e.notifCategoryFilter==="daily_digest"?"selected":""}>Ringkasan Harian</option>
              <option value="weekly_digest" ${e.notifCategoryFilter==="weekly_digest"?"selected":""}>Ringkasan Mingguan</option>
              <option value="monthly_digest" ${e.notifCategoryFilter==="monthly_digest"?"selected":""}>Ringkasan Bulanan</option>
              <option value="sync_warning" ${e.notifCategoryFilter==="sync_warning"?"selected":""}>Peringatan Sinkronisasi</option>
            </select>
          </div>
          <button type="button" class="btn btn-soft" id="btn-eval-alerts" ${a||e.notifEvaluating?"disabled":""}>
            ${e.notifEvaluating?"Memeriksa...":"Perbarui Pengingat"}
          </button>
        </div>
      </div>

      <div class="notif-list-body">
        ${r}
        ${o}
      </div>
    </aside>
  `}function qi(e,a,t){var n,l,r,o,d;(n=e.querySelector("#btn-notif-bell"))==null||n.addEventListener("click",c=>{c.stopPropagation(),t.onToggleNotifDrawer(!a.notifDrawerOpen)}),(l=e.querySelector("#btn-close-notif"))==null||l.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),(r=e.querySelector("#notif-backdrop"))==null||r.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),e.querySelectorAll("[data-notif-status]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.notifStatus;m&&t.onChangeNotifFilter(m,a.notifCategoryFilter)})}),(o=e.querySelector("#sel-notif-category"))==null||o.addEventListener("change",c=>{const m=c.target.value;t.onChangeNotifFilter(a.notifStatusFilter,m)}),(d=e.querySelector("#btn-eval-alerts"))==null||d.addEventListener("click",()=>{t.onEvaluateAlerts()}),e.querySelectorAll("[data-notif-act]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.nid,u=c.dataset.notifAct;!m||!u||t.onActNotification(m,u==="snooze"?{action:"snooze",snooze_hours:24}:{action:u})})}),e.querySelectorAll("[data-approval-decision]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.ticketCode,u=c.dataset.approvalDecision;if(!m||u!=="approve"&&u!=="reject")return;const g=c.closest("[data-approval-card]"),k=g==null?void 0:g.querySelector("[data-approval-note]"),p=(k==null?void 0:k.value.trim())??"";t.onDecideApproval(m,u,p)})})}const Ni=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function bt(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function gt(e){const a=document.getElementById("btn-analyst-dropdown"),t=document.getElementById("analyst-dropdown");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function Ut(e){const a=document.getElementById("btn-mob-analyst"),t=document.getElementById("analyst-sheet-backdrop"),n=document.getElementById("mobile-analyst-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function qt(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Hi(e,a,t){var o,d,c,m,u,g;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${s(a.feedback.text)}</div>`:"";e.innerHTML=`
    <main id="konten-utama" class="login-page" tabindex="-1">
      <section class="login-card onboarding-card" id="onboarding-wizard" aria-labelledby="onboarding-title">
        <div class="login-brand">
          <div class="brand-mark" aria-hidden="true">vF</div>
          <div>
            <strong>veriFAT Web</strong>
            <span>Aktivasi Perusahaan Baru (Produksi Bersih)</span>
          </div>
        </div>
        <h1 id="onboarding-title">Inisialisasi Ruang Kerja Perusahaan</h1>
        <p class="subline">Server ini berjalan dalam mode produksi bersih tanpa data contoh. Lengkapi 3 langkah di bawah untuk membuat perusahaan, akun administrator pertama, dan unit/cabang awal.</p>
        <div class="onboarding-steps" role="list">
          <div class="onboarding-step-pill is-active" data-wiz-pill="1" role="listitem">1. Perusahaan &amp; Admin</div>
          <div class="onboarding-step-pill" data-wiz-pill="2" role="listitem">2. Unit &amp; Cabang</div>
          <div class="onboarding-step-pill" data-wiz-pill="3" role="listitem">3. Konfirmasi</div>
        </div>
        ${n}
        <form id="onboarding-form" novalidate>
          <div data-wiz-panel="1">
            <div class="grid-2" style="gap:12px;">
              <div class="field">
                <label for="onb-company-id">Kode Perusahaan (huruf kecil)</label>
                <input id="onb-company-id" type="text" required pattern="[a-z][a-z0-9_]{2,63}" value="pt_grup_utama" placeholder="contoh: pt_grup_utama">
              </div>
              <div class="field">
                <label for="onb-company-name">Nama Perusahaan / Grup</label>
                <input id="onb-company-name" type="text" required minlength="2" maxlength="120" value="PT Grup Utama" placeholder="Nama resmi perusahaan">
              </div>
              <div class="field">
                <label for="onb-admin-user">Nama Pengguna Admin</label>
                <input id="onb-admin-user" type="text" required minlength="2" maxlength="80" placeholder="contoh: admin_keuangan">
              </div>
              <div class="field">
                <label for="onb-admin-name">Nama Lengkap Admin</label>
                <input id="onb-admin-name" type="text" required minlength="2" maxlength="120" placeholder="Nama lengkap administrator">
              </div>
              <div class="field">
                <label for="onb-admin-pass">Kata Sandi Admin (min. 6 karakter)</label>
                <input id="onb-admin-pass" type="password" required minlength="6" maxlength="128" placeholder="Minimal 6 karakter">
              </div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:12px;">
              <button type="button" class="btn btn-primary" id="btn-onb-next-1">Lanjut ke Unit &amp; Cabang</button>
            </div>
          </div>

          <div data-wiz-panel="2" style="display:none;">
            <p class="subline" style="margin-top:0;">Tambahkan unit bisnis dan cabang opsional di bawahnya. Anda dapat menambah atau mengubah unit kapan saja di menu Admin.</p>
            <div id="onb-entities-list">
              <div class="onboarding-entity-row" data-onb-row="0">
                <div class="field">
                  <label>Kode Entitas</label>
                  <input type="text" data-onb-f="entity_id" value="unit_utama" placeholder="contoh: unit_kopi">
                </div>
                <div class="field">
                  <label>Nama Entitas</label>
                  <input type="text" data-onb-f="entity_name" value="Unit Bisnis Utama" placeholder="Nama unit bisnis">
                </div>
                <div class="field">
                  <label>Sektor Usaha</label>
                  <select data-onb-f="sector">
                    <option value="fnb_hospitality">Kuliner &amp; F&amp;B</option>
                    <option value="retail_trading">Perdagangan Ritel</option>
                    <option value="services_b2b">Jasa B2B</option>
                    <option value="logistics_distribution">Logistik &amp; Distribusi</option>
                    <option value="other_sector">Lainnya</option>
                  </select>
                </div>
                <div class="field">
                  <label>Jenjang &amp; Induk</label>
                  <select data-onb-f="entity_level">
                    <option value="unit" selected>Unit Bisnis</option>
                    <option value="branch">Cabang (di bawah Unit)</option>
                  </select>
                </div>
                <div class="field">
                  <label>Unit Induk (jika Cabang)</label>
                  <input type="text" data-onb-f="parent_entity_id" placeholder="Kosongkan bila Unit Bisnis">
                </div>
                <div class="field">
                  <label>Cakupan Laporan</label>
                  <select data-onb-f="reporting_scope">
                    <option value="full_5_fat" selected>5 Laporan FAT Penuh</option>
                    <option value="pnl_cash_only">Laba Rugi &amp; Kas Saja</option>
                  </select>
                </div>
                <div class="field">
                  <label>Kode Cabang ERP (Opsional)</label>
                  <input type="text" data-onb-f="erp_branch_code" placeholder="contoh: OUTLET-01">
                </div>
                <div class="field">
                  <label>Alias Bot WhatsApp (koma)</label>
                  <input type="text" data-onb-f="wa_aliases" placeholder="contoh: utama, unit satu">
                </div>
              </div>
            </div>
            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-top:12px;">
              <button type="button" class="btn" id="btn-onb-add-entity">+ Tambah Baris Entitas</button>
              <div style="display:flex; gap:8px;">
                <button type="button" class="btn" id="btn-onb-back-2">Kembali</button>
                <button type="button" class="btn btn-primary" id="btn-onb-next-2">Tinjau Aktivasi</button>
              </div>
            </div>
          </div>

          <div data-wiz-panel="3" style="display:none;">
            <div class="tonal-card" id="onb-review-summary" style="margin-bottom:12px;"></div>
            <div style="display:flex; justify-content:space-between; gap:8px;">
              <button type="button" class="btn" id="btn-onb-back-3">Kembali</button>
              <button type="submit" class="btn btn-primary" id="btn-onb-submit" ${a.onboardingSubmitting?"disabled":""}>${a.onboardingSubmitting?"Mengaktifkan Perusahaan...":"Aktifkan Perusahaan & Masuk"}</button>
            </div>
          </div>
        </form>
      </section>
    </main>
  `;const l=k=>{e.querySelectorAll("[data-wiz-panel]").forEach(p=>{p.style.display=Number(p.dataset.wizPanel)===k?"":"none"}),e.querySelectorAll("[data-wiz-pill]").forEach(p=>{const y=Number(p.dataset.wizPill);p.classList.toggle("is-active",y===k),p.classList.toggle("is-done",y<k)})},r=()=>{const k=[];return e.querySelectorAll("[data-onb-row]").forEach(p=>{const y=v=>{var h;return((h=p.querySelector(`[data-onb-f="${v}"]`))==null?void 0:h.value.trim())??""},w=y("entity_id"),P=y("entity_name");if(!w||!P)return;const S=y("entity_level")==="branch"?"branch":"unit",E=S==="branch"&&y("parent_entity_id")||null,b=y("reporting_scope")==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",L=y("wa_aliases").split(",").map(v=>v.trim().toLowerCase()).filter(Boolean);k.push({entity_id:w,entity_name:P,sector:y("sector")||"other_sector",entity_level:S,parent_entity_id:E,reporting_scope:b,min_cash_floor_days:14,wa_aliases:L,erp_branch_code:y("erp_branch_code")||null})}),k};(o=e.querySelector("#btn-onb-next-1"))==null||o.addEventListener("click",()=>{l(2)}),(d=e.querySelector("#btn-onb-back-2"))==null||d.addEventListener("click",()=>l(1)),(c=e.querySelector("#btn-onb-next-2"))==null||c.addEventListener("click",()=>{var S,E,b;const k=((S=e.querySelector("#onb-company-id"))==null?void 0:S.value.trim())??"",p=((E=e.querySelector("#onb-company-name"))==null?void 0:E.value.trim())??"",y=((b=e.querySelector("#onb-admin-user"))==null?void 0:b.value.trim())??"",w=r(),P=e.querySelector("#onb-review-summary");P&&(P.innerHTML=`
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${s(p)} (${s(k)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${s(y)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${w.length}):</strong> ${w.map(L=>`${s(L.entity_name)} [${L.entity_level==="branch"?"Cabang":"Unit"}]`).join(", ")||"Belum ada entitas"}</p>
      `),l(3)}),(m=e.querySelector("#btn-onb-back-3"))==null||m.addEventListener("click",()=>l(2)),(u=e.querySelector("#btn-onb-add-entity"))==null||u.addEventListener("click",()=>{const k=e.querySelector("#onb-entities-list"),p=k==null?void 0:k.querySelector("[data-onb-row]");if(!k||!p)return;const y=p.cloneNode(!0),w=k.querySelectorAll("[data-onb-row]").length;y.dataset.onbRow=String(w),y.querySelectorAll("[data-onb-f]").forEach(P=>{P.tagName==="INPUT"&&(P.value="")}),k.appendChild(y)}),(g=e.querySelector("#onboarding-form"))==null||g.addEventListener("submit",async k=>{var b,L,v,h,A,x;k.preventDefault();const p=((b=e.querySelector("#onb-company-id"))==null?void 0:b.value.trim())??"",y=((L=e.querySelector("#onb-company-name"))==null?void 0:L.value.trim())??"",w=((v=e.querySelector("#onb-admin-user"))==null?void 0:v.value.trim())??"",P=((h=e.querySelector("#onb-admin-name"))==null?void 0:h.value.trim())??"",S=((A=e.querySelector("#onb-admin-pass"))==null?void 0:A.value)??"",E=r();await((x=t.onBootstrapOnboarding)==null?void 0:x.call(t,{company_id:p,company_name:y,currency_code:"IDR",fiscal_year_start_month:1,admin_username:w,admin_full_name:P,admin_password:S,entities:E}))})}function Gi(e,a,t){var r,o,d;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${s(a.feedback.text)}</div>`:"";e.innerHTML=`
    <main id="konten-utama" class="login-page" tabindex="-1">
      <section class="login-card" aria-labelledby="login-title">
        <div class="login-brand">
          <div class="brand-mark" aria-hidden="true">vF</div>
          <div>
            <strong>veriFAT Web</strong>
            <span>Ruang Kerja Keuangan Perusahaan</span>
          </div>
        </div>
        <h1 id="login-title">Masuk Ruang Kerja Operator</h1>
        <p class="subline">Gunakan akun operator perusahaan Anda untuk membuka pemantauan kas, kertas kerja 5 FAT, dan Laporan Resmi Direksi.</p>
        ${n}
        <form id="login-form" class="login-form" novalidate>
          <div class="field">
            <label for="inp-username">Nama Pengguna</label>
            <input id="inp-username" name="username" type="text" autocomplete="username" required minlength="2" maxlength="80" placeholder="Contoh: analis_keuangan">
          </div>
          <div class="field">
            <label for="inp-password">Kata Sandi</label>
            <input id="inp-password" name="password" type="password" autocomplete="current-password" required minlength="6" maxlength="128" placeholder="Masukkan kata sandi">
          </div>
          <button type="submit" class="btn btn-primary" id="btn-login-submit">Masuk ke Ruang Kerja</button>
        </form>
        ${(r=a.demoStatus)!=null&&r.demo_enabled?`<div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:8px;">
                 <p class="subline" style="margin:0; font-weight:600; color:var(--ink);">Coba Demo (Baca Saja)</p>
                 <div style="display:flex; gap:8px; flex-wrap:wrap;">
                   <button type="button" class="btn" id="btn-demo-cfo">Direktur Keuangan</button>
                   <button type="button" class="btn" id="btn-demo-analyst">Analis Unit</button>
                 </div>
               </div>`:""}
      </section>
    </main>
  `,(o=e.querySelector("#btn-demo-cfo"))==null||o.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"cfo")}),(d=e.querySelector("#btn-demo-analyst"))==null||d.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"analyst")});const l=e.querySelector("#login-form");l==null||l.addEventListener("submit",async c=>{c.preventDefault();const m=e.querySelector("#inp-username"),u=e.querySelector("#inp-password"),g=e.querySelector("#btn-login-submit"),k=(m==null?void 0:m.value.trim())??"",p=(u==null?void 0:u.value)??"";if(k.length<2||p.length<6){const y=e.querySelector(".feedback-banner");if(y)y.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const w=document.createElement("div");w.className="feedback-banner is-error",w.setAttribute("role","alert"),w.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",l.before(w)}m==null||m.focus();return}g&&(g.disabled=!0,g.textContent="Memverifikasi sesi..."),await t.onLogin(k,p)})}function zi(e,a,t,n,l=!1){var q,j,W,Z,te,se,N,G,ee,_,R,J,ae,ne,Y,M,K;const r=a.session;if(!r){if(a.onboardingStatus&&!a.onboardingStatus.initialized&&!((q=a.demoStatus)!=null&&q.demo_enabled)){Hi(e,a,t);return}Gi(e,a,t);return}const o=Ge(a),d=Ya(),c=o&&o.periods.length>0?o.periods:Ni,m=wt(c,a.cycle),u=a.activeTab==="monitoring",g=a.activeTab==="planning",k=a.activeTab==="trends",p=a.activeTab==="admin",y=a.activeTab==="analyst"||k,w=((j=a.workspace)==null?void 0:j.report.checks)??[],P=w.filter(U=>U.passed).length,S=(W=a.trendsData)==null?void 0:W.tie_out,E=u?`<span class="badge is-ok">Rentang aktif: ${s(be(a.monStartDate))} s.d. ${s(be(a.monEndDate))}</span>`:g?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:k?S?`<span class="badge ${S.is_balanced?"is-ok":"is-warn"} tabular">Rekonsiliasi ${S.passed_count}/${S.total_count}${S.is_balanced?" Cocok (Rp 0)":""}</span>`:`<span class="badge">${s(ta(a.cycle))}</span>`:w.length>0?`<span class="badge ${(Z=a.workspace)!=null&&Z.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${P}/${w.length}${(te=a.workspace)!=null&&te.report.ready?" Cocok":""}</span>`:`<span class="badge">${s(ta(a.cycle))}</span>`,b=U=>U.is_group||U.entity_level==="group"?"Grup":U.entity_level==="branch"?U.reporting_scope==="pnl_cash_only"?"Cabang | L/R & Kas":"Cabang":U.has_children&&(U.children_count??0)>0?`Unit | ${U.children_count} Cabang`:"Unit",L=r.scopes.map(U=>{const ie=U.company_id===a.companyId&&U.entity_id===a.entityId;return`
        <button type="button" class="unit-opt${U.entity_level==="branch"?" is-branch":""}" role="menuitemradio" data-popover-scope="${s(U.company_id)}::${s(U.entity_id)}" aria-checked="${ie}">
          <span class="unit-opt-name">${s(U.entity_name)}</span>
          <span class="badge ${ie?"is-ok":""}">${s(b(U))}</span>
        </button>
      `}).join(""),v=m.map(U=>`<option value="${s(U.value)}" ${U.value===a.period?"selected":""}>${s(U.label)}</option>`).join(""),h=d.map(U=>`<button type="button" class="seg-btn" data-ctx-cycle="${U}" aria-pressed="${U===a.cycle}">${s(ta(U))}</button>`).join(""),A=k&&a.cycle==="monthly"?`<div class="field">
          <span class="field-label" id="lbl-trends-range">Rentang Periode</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-trends-range">
            ${[3,6,12].map(U=>`<button type="button" class="seg-btn" data-trends-range="${U}" aria-pressed="${a.trendsRange===U}">${U} Bulan</button>`).join("")}
          </div>
        </div>`:"",x=u||g||p?`<div class="ctx-right">${E}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${h}</div>
        </div>
        ${A}
        <div class="field">
          <label for="ctx-period">${k?"Periode Akhir":"Periode"}</label>
          <select id="ctx-period">${v}</select>
        </div>
        <div class="ctx-right">${E}</div>
      </div>
    `,F=p?`Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${r.company_id}`:u?`${(o==null?void 0:o.entity_name)??a.entityId} | Rentang ${be(a.monStartDate)} s.d. ${be(a.monEndDate)}`:g?`${(o==null?void 0:o.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(o==null?void 0:o.entity_name)??a.entityId} | ${xa(a.period,a.cycle)} | Siklus ${ta(a.cycle)}`,T=a.feedback?`is-${a.feedback.tone}`:"",$=a.feedback?`<div class="feedback-banner ${T}" role="status" aria-live="polite" aria-atomic="true"><span>${s(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',O={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",trends:"Tren Perubahan Kinerja",reporting:"Laporan Resmi Direksi",admin:"Pengaturan Admin dan Entitas"},D=r.scopes.map(U=>{const ie=U.company_id===a.companyId&&U.entity_id===a.entityId,de=U.entity_level==="branch";return`<button type="button" class="btn ${ie?"btn-primary":""}${de?" is-branch":""}" style="width:100%; justify-content:space-between;${de?" padding-left:24px;":""}" data-sheet-scope="${s(U.company_id)}::${s(U.entity_id)}"><span>${s(U.entity_name)}</span><span>${s(b(U))}</span></button>`}).join("");e.innerHTML=`
    <div class="app-canvas-shell" id="app-shell">
      <header class="focus-nav" role="banner">
        <div class="focus-nav-inner">
          <div class="focus-brand">
            <div class="brand-mark" aria-hidden="true">vF</div>
            <div class="brand-copy">
              <span class="brand-name">veriFAT</span>
              <span class="brand-sub">${s(r.company_id)}</span>
            </div>
          </div>

          <nav class="nav-tabs" role="tablist" aria-label="Ruang kerja utama">
            <button type="button" role="tab" class="nav-tab" data-ws="monitoring" aria-selected="${a.activeTab==="monitoring"}">Monitoring Harian</button>
            <button type="button" role="tab" class="nav-tab" data-ws="planning" aria-selected="${a.activeTab==="planning"}">Anggaran &amp; Prakiraan</button>
            <div class="nav-tab-wrap" id="analyst-menu-wrap">
              <button
                type="button"
                role="tab"
                class="nav-tab"
                id="btn-analyst-dropdown"
                aria-selected="${y}"
                aria-expanded="${a.analystDropdownOpen}"
                aria-haspopup="menu"
                aria-controls="analyst-dropdown"
              >Ruang Analis <span class="nav-caret" aria-hidden="true">&#9662;</span></button>
              <div class="nav-dropdown ${a.analystDropdownOpen?"is-open":""}" id="analyst-dropdown" role="menu" aria-label="Menu Ruang Analis">
                <button type="button" class="nav-dd-item ${a.activeTab==="analyst"?"is-active":""}" role="menuitem" data-ws="analyst">
                  <strong>Kertas Kerja 5 FAT</strong>
                  <span>Tutup buku, 5 laporan, rekonsiliasi, dan temuan</span>
                </button>
                <button type="button" class="nav-dd-item ${k?"is-active":""}" role="menuitem" data-ws="trends">
                  <strong>Tren Perubahan</strong>
                  <span>Komposisi segmen, jembatan pendorong, dan neraca 3 periode</span>
                </button>
              </div>
            </div>
            <button type="button" role="tab" class="nav-tab" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan Resmi</button>
            ${r.is_admin&&!r.is_demo?`<button type="button" role="tab" class="nav-tab" data-ws="admin" aria-selected="${a.activeTab==="admin"}">Admin</button>`:""}
          </nav>

          <div class="nav-right-cluster">
            <button
              type="button"
              class="mob-top-unit-btn"
              id="btn-mob-top-unit"
              aria-expanded="${a.mobileSheetOpen}"
              aria-controls="mobile-unit-sheet"
              title="${s((o==null?void 0:o.entity_name)??a.entityId)}"
            >
              <span>${s((o==null?void 0:o.entity_name)??a.entityId)}</span>
              <span aria-hidden="true">&#9662;</span>
            </button>
            ${Oi(a)}
            <div class="nav-actions">
              <div class="unit-menu-wrap" id="unit-menu-wrap">
                <button
                  type="button"
                  class="unit-trigger"
                  id="btn-unit-popover"
                  aria-expanded="${a.unitPopoverOpen}"
                  aria-haspopup="menu"
                  aria-controls="unit-popover-menu"
                  title="${s((o==null?void 0:o.entity_name)??a.entityId)}"
                >
                  <span class="unit-trigger-text">${s((o==null?void 0:o.entity_name)??a.entityId)}</span>
                  <span class="unit-caret" aria-hidden="true">&#9662;</span>
                </button>
                <div class="unit-popover ${a.unitPopoverOpen?"is-open":""}" id="unit-popover-menu" role="menu" aria-label="Pemilih entitas bisnis">
                  ${L}
                </div>
              </div>
              ${r.is_demo?'<span class="badge is-warn" id="badge-demo-readonly">Mode Demo (Baca Saja)</span>':""}
              <span class="nav-user" title="${s(r.full_name)}">${s(r.full_name)}</span>
              <button type="button" class="btn" id="btn-logout">Keluar</button>
            </div>
          </div>
        </div>
      </header>

      <section class="tonal-band" aria-label="Bilah konteks ruang kerja">
        <div class="tonal-inner">
          <div class="title-bar">
            <h1>${s(O[a.activeTab])}</h1>
            <p class="subline">${s(F)}</p>
          </div>
          ${x}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${$}
        <div id="workspace-slot" class="${l?"ws-enter":""}"></div>
      </main>

      <footer class="foot">
        <span>veriFAT Web | ${s(r.company_id)}</span>
        <span>Warna hijau menunjukkan kinerja membaik, merah menunjukkan penurunan. Tanda "n.a." berarti data pembanding belum tersedia.</span>
      </footer>
    </div>

    <nav class="mobile-bottom-bar" aria-label="Navigasi ponsel">
      <button type="button" class="mob-btn" data-ws="monitoring" aria-selected="${a.activeTab==="monitoring"}">Monitoring</button>
      <button type="button" class="mob-btn" data-ws="planning" aria-selected="${a.activeTab==="planning"}">Anggaran</button>
      <button type="button" class="mob-btn" id="btn-mob-analyst" aria-selected="${y}" aria-expanded="${a.mobileAnalystSheetOpen}" aria-controls="mobile-analyst-sheet">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${a.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Unit</button>
    </nav>

    ${Ui(a)}
    ${Pi(a)}

    <div class="sheet-backdrop ${a.mobileAnalystSheetOpen?"is-open":""}" id="analyst-sheet-backdrop" aria-hidden="${!a.mobileAnalystSheetOpen}"></div>
    <div class="mobile-sheet ${a.mobileAnalystSheetOpen?"is-open":""}" id="mobile-analyst-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-analyst-sheet-title" aria-hidden="${!a.mobileAnalystSheetOpen}">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="card-head">
        <h2 id="mob-analyst-sheet-title">Ruang Analis</h2>
        <button type="button" class="btn" id="btn-close-analyst-sheet">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        <button type="button" class="btn ${a.activeTab==="analyst"?"btn-primary":""}" style="width:100%; justify-content:space-between;" data-ws="analyst">
          <span>Kertas Kerja 5 FAT</span>
          <span>Laporan</span>
        </button>
        <button type="button" class="btn ${k?"btn-primary":""}" style="width:100%; justify-content:space-between;" data-ws="trends">
          <span>Tren Perubahan</span>
          <span>Suplemen</span>
        </button>
      </div>
    </div>

    <div class="sheet-backdrop ${a.mobileSheetOpen?"is-open":""}" id="sheet-backdrop" aria-hidden="${!a.mobileSheetOpen}"></div>
    <div class="mobile-sheet ${a.mobileSheetOpen?"is-open":""}" id="mobile-unit-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-sheet-title" aria-hidden="${!a.mobileSheetOpen}">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="card-head">
        <h2 id="mob-sheet-title">Pilih Entitas Bisnis</h2>
        <button type="button" class="btn" id="btn-close-sheet">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${D}
      </div>
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span class="subline">${s(r.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `,(se=e.querySelector("#btn-unit-popover"))==null||se.addEventListener("click",U=>{U.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(N=e.querySelector("#btn-analyst-dropdown"))==null||N.addEventListener("click",U=>{U.stopPropagation(),t.onToggleAnalystDropdown(!a.analystDropdownOpen)}),(G=e.querySelector("#btn-logout"))==null||G.addEventListener("click",()=>void t.onLogout()),(ee=e.querySelector("#btn-mob-logout"))==null||ee.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(U=>{U.addEventListener("click",()=>{const ie=U.dataset.ws;t.onSelectTab(ie)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(U=>{U.addEventListener("click",()=>{const ie=U.dataset.popoverScope??U.dataset.sheetScope??"",[de,me]=ie.split("::");de&&me&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(de,me))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(U=>{U.addEventListener("click",()=>{const ie=U.dataset.ctxCycle;ie&&t.onSelectCycle(ie)})}),e.querySelectorAll("[data-trends-range]").forEach(U=>{U.addEventListener("click",()=>{const ie=Number(U.dataset.trendsRange);(ie===3||ie===6||ie===12)&&t.onSelectTrendsRange(ie)})}),(_=e.querySelector("#ctx-period"))==null||_.addEventListener("change",U=>{t.onSelectPeriod(U.target.value)}),(R=e.querySelector("#btn-mob-top-unit"))==null||R.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(J=e.querySelector("#btn-mob-analyst"))==null||J.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!a.mobileAnalystSheetOpen)}),(ae=e.querySelector("#btn-close-analyst-sheet"))==null||ae.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!1)}),(ne=e.querySelector("#analyst-sheet-backdrop"))==null||ne.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!1)}),(Y=e.querySelector("#btn-mob-sheet"))==null||Y.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(M=e.querySelector("#btn-close-sheet"))==null||M.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(K=e.querySelector("#sheet-backdrop"))==null||K.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),qi(e,a,t),Li(e,a,t);const C=e.querySelector("#workspace-slot");C&&n(C)}const wn=["read","edit","approve","run","publish"],xn={read:"Baca",edit:"Ubah",approve:"Setuju",run:"Cek",publish:"Terbit"},Sn=[{value:"fnb_hospitality",label:"Kuliner & Hospitalitas"},{value:"retail_trading",label:"Ritel & Perdagangan"},{value:"services_b2b",label:"Jasa B2B"},{value:"logistics_distribution",label:"Logistik & Distribusi"},{value:"property_leasing",label:"Properti & Sewa"},{value:"manufacturing_light",label:"Manufaktur Ringan"},{value:"agriculture_processing",label:"Agribisnis & Pengolahan"},{value:"digital_commerce",label:"Niaga Digital"},{value:"healthcare_clinic",label:"Kesehatan & Klinik"},{value:"other_sector",label:"Sektor Lainnya"}],Vi=new Map(Sn.map(e=>[e.value,e.label])),et={primary:"Utama",fallback:"Cadangan",standby:"Siaga"},ft={gemini:"Gemini (AI Studio)",ollama:"Ollama Lokal",deterministic:"Mode Deterministik"},Wi=[{value:"auto",label:"Otomatis (sesuai hak akses)"},{value:"executive",label:"Direktur / Eksekutif (Ringkasan grup)"},{value:"unit_manager",label:"Manajer Unit (Unit dan cabang anak)"},{value:"branch_head",label:"Kepala Cabang (Fokus cabang)"}],Yi={auto:"Otomatis",executive:"Eksekutif",unit_manager:"Manajer Unit",branch_head:"Kepala Cabang"},Et=[{key:"daily_cash",field:"digest_daily_cash",label:"Kas Harian",shortLabel:"Kas Harian"},{key:"urgent_bills",field:"digest_urgent_bills",label:"Tagihan Jatuh Tempo & AP/AR",shortLabel:"Tagihan"},{key:"weekly_cash",field:"digest_weekly_cash",label:"Ringkasan Kas Mingguan",shortLabel:"Mingguan"},{key:"monthly_report",field:"digest_monthly_report",label:"Laporan Tutup Buku Bulanan",shortLabel:"Bulanan"}],En=[{rule_key:"ap_due_urgent",label:"Utang Pemasok Jatuh Tempo (AP)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"ar_due_urgent",label:"Piutang Klien Jatuh Tempo (AR)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"cash_floor_warning",label:"Peringatan Batas Aman Kas 14 Hari",enabled:!0,schedule_wib:"08:00",threshold_days:14,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"spend_price_spike",label:"Lonjakan Biaya Operasional",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:"5.00",channels:["web","whatsapp"]},{rule_key:"daily_digest",label:"Ringkasan Harian Kas dan Tagihan",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:null,channels:["web","whatsapp"]}],Ji=[{value:1,label:"Senin"},{value:2,label:"Selasa"},{value:3,label:"Rabu"},{value:4,label:"Kamis"},{value:5,label:"Jumat"},{value:6,label:"Sabtu"},{value:7,label:"Minggu"}],Nt={sync:"Sinkronisasi Data",daily_alerts:"Pengingat Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan"};function Xi(e){return e==="branch_head"?{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!1}:{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0}}function An(e){if(e.wa_preferences)return e.wa_preferences;const a=e.scopes.some(n=>n.is_group_scope),t=e.scopes.length;return{recipient_role_profile:"auto",digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0,effective_mode:a||t>1?"multi":"single",effective_entity_count:t}}function Pn(e){const a=e.filter(o=>(o.entity_level??"unit")!=="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),t=e.filter(o=>(o.entity_level??"unit")==="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),n=new Map;for(const o of t){const d=o.parent_entity_id??"",c=n.get(d)??[];c.push(o),n.set(d,c)}const l=[],r=new Set;for(const o of a){l.push({entity:o,depth:0}),r.add(o.entity_id);for(const d of n.get(o.entity_id)??[])l.push({entity:d,depth:1}),r.add(d.entity_id)}for(const o of t)r.has(o.entity_id)||l.push({entity:o,depth:1});return l}function Qi(e){const a=new Map(e.map(t=>[t.rule_key,t]));return En.map(t=>{const n=a.get(t.rule_key);return n?{...t,...n}:{...t}})}function Sa(e){if(!e)return"Belum ada";const a=new Date(e);if(Number.isNaN(a.getTime()))return e.slice(0,16);const t=n=>String(n).padStart(2,"0");return`${a.getFullYear()}-${t(a.getMonth()+1)}-${t(a.getDate())} ${t(a.getHours())}:${t(a.getMinutes())}`}function Zi(e){var g,k;const a=e.adminUsers.filter(p=>p.is_active&&!p.is_demo).length,t=e.adminUsers.filter(p=>!p.is_demo).length,n=e.adminEntities.filter(p=>p.is_active).length,l=e.adminEntities.filter(p=>(p.entity_level??"unit")==="unit").length,r=e.adminEntities.filter(p=>(p.entity_level??"unit")==="branch").length,o=e.adminLlmProfiles.find(p=>p.role==="primary"),d=o?ft[o.provider]:e.adminLlmConfig?ft[e.adminLlmConfig.provider]:"Mode Deterministik",c=(o==null?void 0:o.model_name)??((g=e.adminLlmConfig)==null?void 0:g.model_name)??"deterministic",m=e.adminUsers.filter(p=>!!p.wa_bound&&!p.is_demo).length,u=(k=e.adminBotStatus)!=null&&k.device_connected?"Gateway terhubung":"Gateway belum aktif";return`
    <section class="admin-kpi-strip" aria-label="Ringkasan Administrasi">
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Operator Aktif</span>
        <strong class="admin-kpi-value tabular">${a} / ${t}</strong>
        <span class="admin-kpi-meta">Akun operasional non-demo</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Entitas Aktif</span>
        <strong class="admin-kpi-value tabular">${n}</strong>
        <span class="admin-kpi-meta">${l} unit induk, ${r} cabang</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Penyedia LLM Utama</span>
        <strong class="admin-kpi-value">${s(d)}</strong>
        <span class="admin-kpi-meta">${s(c)}</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Penerima WhatsApp Tertaut</span>
        <strong class="admin-kpi-value tabular">${m}</strong>
        <span class="admin-kpi-meta">${s(u)}</span>
      </div>
    </section>
  `}function es(e,a,t){const n=new Map(t.map(r=>[r.entity_id,r]));return[{id:e,label:`Konsolidasi Grup (${e})`,isGroup:!0,depth:0},...Pn(a).map(({entity:r,depth:o})=>({id:r.entity_id,label:`${o>0?"Cabang: ":""}${r.entity_name}`,isGroup:!1,depth:o}))].map(r=>{const o=n.get(r.id),d=new Set((o==null?void 0:o.permissions)??[]),c=r.depth>0?' style="padding-left:18px;"':"";return`
        <tr data-scope-row="${s(r.id)}" data-is-group="${r.isGroup?"1":"0"}">
          <td${c}>
            <strong>${s(r.label)}</strong>
            <div class="muted" style="font-size:0.71rem;">${s(r.id)}</div>
          </td>
          ${wn.map(m=>{const u=d.has(m)?"checked":"";return`
              <td>
                <input
                  type="checkbox"
                  data-matrix-ent="${s(r.id)}"
                  data-matrix-perm="${m}"
                  data-matrix-group="${r.isGroup?"1":"0"}"
                  ${u}
                  aria-label="${s(xn[m])} untuk ${s(r.label)}"
                />
              </td>
            `}).join("")}
        </tr>
      `}).join("")}function as(e){const a=new Map;return e.querySelectorAll("input[data-matrix-ent]").forEach(t=>{if(!t.checked)return;const n=t.dataset.matrixEnt??"",l=t.dataset.matrixPerm,r=t.dataset.matrixGroup==="1";if(!n)return;const o=a.get(n)??{isGroup:r,perms:new Set};o.perms.add(l),o.perms.add("read"),a.set(n,o)}),Array.from(a.entries()).map(([t,n])=>({entity_id:t,is_group_scope:n.isGroup,permissions:Array.from(n.perms)}))}function ts(e){const a=e.adminDrawer;if(!a)return"";let t="",n="",l="Simpan",r="admin-drawer-form";if(a.kind==="user_create"||a.kind==="user_edit"){const o=a.kind==="user_edit",d=o?e.adminUsers.find(c=>c.user_id===a.targetId)??null:null;if(o&&!d)return"";t=o?`Ubah Operator: ${d.username}`:"Tambah Operator",l=o?"Simpan Perubahan":"Tambah Operator",r="admin-user-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field">
          <label for="adm-drw-username">Nama Pengguna</label>
          <input id="adm-drw-username" name="username" type="text" required minlength="2" maxlength="80" value="${s((d==null?void 0:d.username)??"")}" ${o?"disabled":""} placeholder="mis. manajer_ritel" />
        </div>
        <div class="admin-form-field">
          <label for="adm-drw-fullname">Nama Lengkap</label>
          <input id="adm-drw-fullname" name="full_name" type="text" required minlength="2" maxlength="120" value="${s((d==null?void 0:d.full_name)??"")}" placeholder="Nama tampilan operator" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-drw-password">${o?"Reset Kata Sandi (opsional)":"Kata Sandi Awal"}</label>
          <input id="adm-drw-password" name="password" type="password" ${o?"":"required"} minlength="6" maxlength="128" autocomplete="new-password" placeholder="${o?"Kosongkan jika tidak ingin mengganti kata sandi":"Minimal 6 karakter"}" />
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
              ${wn.map(c=>`<th>${s(xn[c])}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${es(e.companyId,e.adminEntities,(d==null?void 0:d.scopes)??[])}
          </tbody>
        </table>
      </div>
    `}else if(a.kind==="entity_create"||a.kind==="entity_edit"){const o=a.kind==="entity_edit",d=o?e.adminEntities.find(u=>u.entity_id===a.targetId)??null:null;if(o&&!d)return"";const c=(d==null?void 0:d.entity_level)==="branch"?"branch":"unit",m=e.adminEntities.filter(u=>(u.entity_level??"unit")==="unit"&&u.entity_id!==(d==null?void 0:d.entity_id));t=o?`Ubah Entitas: ${d.entity_id}`:"Tambah Entitas",l=o?"Simpan Perubahan":"Tambah Entitas",r="admin-entity-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field">
          <label for="adm-ent-id">Kode Entitas</label>
          <input id="adm-ent-id" name="entity_id" type="text" required pattern="^[a-z][a-z0-9_]{2,63}$" value="${s((d==null?void 0:d.entity_id)??"")}" ${o?"disabled":""} placeholder="mis. bu_05_distribusi" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-name">Nama Entitas</label>
          <input id="adm-ent-name" name="entity_name" type="text" required minlength="2" maxlength="120" value="${s((d==null?void 0:d.entity_name)??"")}" placeholder="Nama bisnis lengkap" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-sector">Sektor Bisnis</label>
          <select id="adm-ent-sector" name="sector" required>
            ${Sn.map(u=>`<option value="${u.value}" ${((d==null?void 0:d.sector)??"retail_trading")===u.value?"selected":""}>${s(u.label)}</option>`).join("")}
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-floor">Batas Kas Minimal (Hari)</label>
          <input id="adm-ent-floor" name="min_cash_floor_days" type="number" min="14" max="180" required value="${s(String((d==null?void 0:d.min_cash_floor_days)??14))}" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-level">Tingkat Hierarki</label>
          <select id="adm-ent-level" name="entity_level">
            <option value="unit" ${c==="unit"?"selected":""}>Unit Bisnis Induk</option>
            <option value="branch" ${c==="branch"?"selected":""}>Cabang di Bawah Unit</option>
          </select>
        </div>
        <div class="admin-form-field" id="adm-ent-parent-wrap" ${c==="branch"?"":'style="display:none;"'}>
          <label for="adm-ent-parent">Unit Induk</label>
          <select id="adm-ent-parent" name="parent_entity_id">
            <option value="">Pilih unit induk</option>
            ${m.map(u=>`<option value="${s(u.entity_id)}" ${(d==null?void 0:d.parent_entity_id)===u.entity_id?"selected":""}>${s(u.entity_name)} (${s(u.entity_id)})</option>`).join("")}
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-scope">Cakupan Laporan</label>
          <select id="adm-ent-scope" name="reporting_scope">
            <option value="full_5_fat" ${((d==null?void 0:d.reporting_scope)??"full_5_fat")==="full_5_fat"?"selected":""}>5 Laporan Lengkap (FAT)</option>
            <option value="pnl_cash_only" ${(d==null?void 0:d.reporting_scope)==="pnl_cash_only"?"selected":""}>Laba Rugi & Kas Saja</option>
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-erp">Kode Cabang ERP (opsional)</label>
          <input id="adm-ent-erp" name="erp_branch_code" type="text" maxlength="64" value="${s((d==null?void 0:d.erp_branch_code)??"")}" placeholder="mis. CAB-SEL-01" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-ent-aliases">Alias WhatsApp (pisahkan koma)</label>
          <input id="adm-ent-aliases" name="wa_aliases" type="text" value="${s(((d==null?void 0:d.wa_aliases)??[]).join(", "))}" placeholder="mis. distribusi, gudang barat" />
          <p class="admin-form-hint">Digunakan veriFAT-bot untuk mengenali entitas saat operator menyebut nama panggilan di WhatsApp.</p>
        </div>
      </div>
    `}else if(a.kind==="llm_create"||a.kind==="llm_edit"){const o=a.kind==="llm_edit",d=o?e.adminLlmProfiles.find(u=>u.profile_id===a.targetId)??null:null;if(o&&!d)return"";const c=(d==null?void 0:d.provider)??"gemini",m=!!(d!=null&&d.is_system_default);t=o?`Ubah Profil LLM: ${d.profile_name}`:"Tambah Profil LLM",l=o?"Simpan Profil":"Tambah Profil",r="admin-llm-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field is-full">
          <label for="adm-llm-name">Nama Profil</label>
          <input id="adm-llm-name" name="profile_name" type="text" required minlength="2" maxlength="80" value="${s((d==null?void 0:d.profile_name)??"")}" placeholder="mis. Gemini Utama" />
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-provider">Penyedia</label>
          <select id="adm-llm-provider" name="provider" ${m?"disabled":""}>
            <option value="gemini" ${c==="gemini"?"selected":""}>Gemini (Google AI Studio)</option>
            <option value="ollama" ${c==="ollama"?"selected":""}>Ollama Lokal</option>
            <option value="deterministic" ${c==="deterministic"?"selected":""}>Mode Deterministik</option>
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-role">Peran dalam Urutan Penyedia</label>
          <select id="adm-llm-role" name="role">
            <option value="primary" ${((d==null?void 0:d.role)??"standby")==="primary"?"selected":""}>Utama</option>
            <option value="fallback" ${(d==null?void 0:d.role)==="fallback"?"selected":""}>Cadangan</option>
            <option value="standby" ${((d==null?void 0:d.role)??"standby")==="standby"?"selected":""}>Siaga</option>
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-model">Nama Model</label>
          <input id="adm-llm-model" name="model_name" type="text" ${m?"disabled":""} value="${s((d==null?void 0:d.model_name)??"gemini-2.5-flash-lite")}" placeholder="gemini-2.5-flash-lite" />
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-timeout">Batas Waktu (Detik)</label>
          <input id="adm-llm-timeout" name="timeout_sec" type="number" min="3" max="120" value="${s(String((d==null?void 0:d.timeout_sec)??15))}" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-llm-quota">Kuota Panggilan Harian</label>
          <input id="adm-llm-quota" name="max_daily_calls" type="number" min="0" max="100000" value="${s(String((d==null?void 0:d.max_daily_calls)??250))}" />
        </div>
        <div class="admin-form-field is-full" id="adm-llm-url-wrap" ${c==="ollama"?"":'style="display:none;"'}>
          <label for="adm-llm-url">URL Dasar Ollama</label>
          <input id="adm-llm-url" name="base_url" type="url" value="${s((d==null?void 0:d.base_url)??"http://127.0.0.1:11434")}" placeholder="http://127.0.0.1:11434" />
        </div>
        <div class="admin-form-field is-full" id="adm-llm-key-wrap" ${c==="gemini"&&!m?"":'style="display:none;"'}>
          <label for="adm-llm-key">Kunci API (dienkripsi Fernet)</label>
          <input id="adm-llm-key" name="api_key" type="password" autocomplete="new-password" placeholder="${d!=null&&d.has_api_key?`Tersimpan (${d.api_key_masked}). Kosongkan jika tidak diganti.`:"Masukkan kunci API baru"}" />
          ${o&&(d!=null&&d.has_api_key)?'<label class="admin-check-row" style="margin-top:4px;"><input type="checkbox" name="clear_api_key" /> <span>Hapus kunci API tersimpan dari database</span></label>':'<p class="admin-form-hint">Kunci API tidak pernah ditampilkan kembali secara utuh setelah disimpan.</p>'}
        </div>
      </div>
    `}else if(a.kind==="wa_bind"){const o=e.adminUsers.find(c=>c.user_id===a.targetId)??null;if(!o)return"";const d=An(o);t=o.wa_bound?`Ubah Tautan WhatsApp: ${o.username}`:`Tautkan WhatsApp: ${o.username}`,l=o.wa_bound?"Simpan Tautan":"Tautkan WhatsApp",r="admin-wa-drawer-form",n=`
      <div class="admin-form-field">
        <label for="adm-wa-phone">Nomor WhatsApp (Format E.164)</label>
        <input id="adm-wa-phone" name="whatsapp_e164" type="tel" autocomplete="off" ${o.wa_bound?"":"required"} placeholder="${o.wa_bound?`Tersimpan (${o.wa_masked_number}). Isi hanya jika ganti nomor.`:"+6281234567890"}" />
        <p class="admin-form-hint">Nomor dienkripsi Fernet dan hanya ditampilkan tersamarkan pada daftar penerima.</p>
      </div>
      <div class="admin-form-field">
        <label for="adm-wa-profile">Profil Peran Penerima</label>
        <select id="adm-wa-profile" name="recipient_role_profile">
          ${Wi.map(c=>`<option value="${c.value}" ${d.recipient_role_profile===c.value?"selected":""}>${s(c.label)}</option>`).join("")}
        </select>
      </div>
      <div class="admin-form-field">
        <label>Pilihan Laporan Otomatis WhatsApp</label>
        ${Et.map(c=>`
            <label class="admin-clone-item">
              <input type="checkbox" name="${c.field}" ${d[c.field]?"checked":""} />
              <span>${s(c.label)}</span>
            </label>
          `).join("")}
      </div>
    `}return`
    <div class="admin-side-panel-backdrop" id="admin-side-panel-backdrop" role="presentation">
      <aside class="admin-side-panel" role="dialog" aria-modal="true" aria-labelledby="admin-drawer-title">
        <div class="admin-side-panel-head">
          <h3 id="admin-drawer-title">${s(t)}</h3>
          <button class="btn btn-sm" type="button" id="btn-close-admin-drawer" aria-label="Tutup panel samping">Tutup</button>
        </div>
        <form id="${r}" class="admin-side-panel-body" data-target-id="${s(a.targetId??"")}" style="margin:0;">
          ${n}
          <div class="admin-side-panel-foot" style="margin: auto -20px -18px -20px;">
            <button class="btn" type="button" id="btn-cancel-admin-drawer">Batal</button>
            <button class="btn btn-primary" type="submit">${s(l)}</button>
          </div>
        </form>
      </aside>
    </div>
  `}function ns(e){const a=e.adminModal;if(!a)return"";let t="",n="Konfirmasi",l=!1,r="";switch(a.kind){case"user_deactivate":t=`Operator ${a.label} tidak dapat masuk ke veriFAT Web sampai diaktifkan kembali. Seluruh sesi aktif akan dicabut.`,n="Nonaktifkan",l=!0;break;case"user_reactivate":t=`Aktifkan kembali akun operator ${a.label} beserta cakupan akses terakhirnya?`,n="Aktifkan";break;case"user_delete":t=`Hapus permanen operator ${a.label}? Tindakan ini hanya tersedia untuk akun tanpa riwayat audit atau transaksi.`,n="Hapus Permanen",l=!0;break;case"entity_archive":t=`Entitas ${a.label} akan diarsipkan dan disembunyikan dari daftar operasional aktif. Data historis tetap terjaga.`,n="Arsipkan",l=!0;break;case"entity_reactivate":t=`Aktifkan kembali entitas ${a.label} pada registri operasional dan konsolidasi grup?`,n="Aktifkan";break;case"entity_delete":t=`Hapus permanen entitas ${a.label}? Tindakan ini akan menghapus konfigurasi disk serta baris dim_entity di DuckDB.`,n="Hapus Permanen",l=!0;break;case"llm_delete":t=`Hapus profil LLM ${a.label}? Tindakan ini tidak dapat dibatalkan.`,n="Hapus Profil",l=!0;break;case"llm_reset":t="Seluruh penyedia LLM eksternal akan dipindahkan ke status Siaga dan sistem kembali memakai Mode Deterministik.",n="Reset ke Deterministik",l=!0;break;case"alert_reset":t=`Kembalikan 5 aturan pengingat entitas ${a.label} ke pengaturan bawaan sistem?`,n="Reset ke Bawaan",l=!0;break;case"alert_clone":{const o=e.adminEntities.filter(d=>d.entity_id!==a.targetId&&d.is_active);t=`Pilih entitas sasaran yang akan menerima salinan 5 aturan pengingat dari ${a.label}.`,n="Salin Aturan",r=o.length?`<div class="admin-clone-list">${o.map(d=>`
                <label class="admin-clone-item">
                  <input type="checkbox" name="clone_target" value="${s(d.entity_id)}" />
                  <span>${s(d.entity_name)} <span class="muted">(${s(d.entity_id)})</span></span>
                </label>
              `).join("")}</div>`:'<p class="admin-form-hint">Tidak ada entitas aktif lain untuk disalin.</p>';break}case"wa_unbind":t=`Cabut tautan nomor WhatsApp dari operator ${a.label}? Operator tidak lagi menerima laporan otomatis atau mengakses bot lewat WhatsApp.`,n="Cabut Tautan",l=!0;break}return`
    <div class="admin-modal-backdrop" id="admin-modal-backdrop" role="presentation">
      <div class="admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="admin-modal-title">
        <div class="admin-modal-head">
          <h3 id="admin-modal-title">${s(a.title)}</h3>
          <button class="btn btn-sm" type="button" id="btn-close-admin-modal" aria-label="Tutup dialog">Tutup</button>
        </div>
        <div class="admin-modal-body">
          <p style="margin:0;">${s(t)}</p>
          ${r}
        </div>
        <div class="admin-modal-foot">
          <button class="btn" type="button" id="btn-cancel-admin-modal">Batal</button>
          <button class="btn ${l?"admin-btn-danger":"btn-primary"}" type="button" id="btn-confirm-admin-modal">${s(n)}</button>
        </div>
      </div>
    </div>
  `}function is(e){const a=e.adminUserSearch.trim().toLowerCase(),t=e.adminUsers.filter(l=>!(e.adminUserStatusFilter==="active"&&!l.is_active||e.adminUserStatusFilter==="inactive"&&l.is_active||e.adminUserEntityFilter!=="all"&&!l.scopes.some(r=>r.entity_id===e.adminUserEntityFilter||r.entity_id==="*")||a&&!`${l.username} ${l.full_name}`.toLowerCase().includes(a))),n=e.adminLoading?Oe(5,5):t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Tidak ada operator yang sesuai filter.</td></tr>':t.map(l=>{var u;const r=l.user_id===((u=e.session)==null?void 0:u.user_id),o=!l.is_demo&&!l.has_audit_history&&!r,d=l.scopes.length?l.scopes.slice(0,3).map(g=>`<span class="admin-pill-neutral" title="${s(g.permissions.join(", "))}">${s(g.is_group_scope?"Grup":g.entity_id)}</span>`).join(" ")+(l.scopes.length>3?` <span class="muted">+${l.scopes.length-3}</span>`:""):'<span class="muted">Belum ada</span>',c=l.is_demo?'<span class="admin-pill-warn">Demo Baca-Saja</span>':l.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>',m=l.is_demo?'<span class="muted" style="font-size:0.78rem;">Terkunci sistem</span>':`
                <div class="admin-action-group">
                  <button class="btn btn-sm" type="button" id="btn-edit-user-${s(l.user_id)}" data-admin-user-edit="${s(l.user_id)}">Ubah</button>
                  ${r?"":`<button class="btn btn-sm ${l.is_active?"admin-btn-danger":""}" type="button" data-admin-user-toggle="${s(l.user_id)}" data-next-active="${l.is_active?"0":"1"}" data-label="${s(l.username)}">${l.is_active?"Nonaktifkan":"Aktifkan"}</button>`}
                  ${o?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-user-delete="${s(l.user_id)}" data-label="${s(l.username)}">Hapus</button>`:""}
                </div>
              `;return`
              <tr>
                <td>
                  <strong>${s(l.username)}</strong>
                  <div class="muted" style="font-size:0.78rem;">${s(l.full_name)}</div>
                </td>
                <td>${c}</td>
                <td><div class="admin-action-group">${d}</div></td>
                <td>${l.wa_bound?`<span class="admin-pill-active">${s(l.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
                <td>${m}</td>
              </tr>
            `}).join("");return`
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <input id="admin-user-search" type="search" value="${s(e.adminUserSearch)}" placeholder="Cari nama pengguna atau nama lengkap" aria-label="Cari operator" />
          <select id="admin-user-status" aria-label="Filter status operator">
            <option value="all" ${e.adminUserStatusFilter==="all"?"selected":""}>Semua Status</option>
            <option value="active" ${e.adminUserStatusFilter==="active"?"selected":""}>Aktif</option>
            <option value="inactive" ${e.adminUserStatusFilter==="inactive"?"selected":""}>Nonaktif</option>
          </select>
          <select id="admin-user-entity" aria-label="Filter entitas operator">
            <option value="all" ${e.adminUserEntityFilter==="all"?"selected":""}>Semua Entitas</option>
            <option value="${s(e.companyId)}" ${e.adminUserEntityFilter===e.companyId?"selected":""}>Konsolidasi Grup</option>
            ${e.adminEntities.map(l=>`<option value="${s(l.entity_id)}" ${e.adminUserEntityFilter===l.entity_id?"selected":""}>${s(l.entity_name)}</option>`).join("")}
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
          <tbody>${n}</tbody>
        </table>
      </div>
    </div>
  `}function ss(e){const a=e.adminEntitySearch.trim().toLowerCase(),t=e.adminEntities.filter(r=>{const o=r.entity_level??"unit";return!(e.adminEntityLevelFilter!=="all"&&o!==e.adminEntityLevelFilter||e.adminEntityStatusFilter==="active"&&!r.is_active||e.adminEntityStatusFilter==="archived"&&r.is_active||a&&!`${r.entity_id} ${r.entity_name} ${r.sector}`.toLowerCase().includes(a))}),n=Pn(t),l=e.adminLoading?Oe(6,5):n.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Tidak ada entitas bisnis yang sesuai filter.</td></tr>':n.map(({entity:r,depth:o})=>{const d=(r.entity_level??"unit")==="branch"?"Cabang":"Unit Induk",c=Vi.get(r.sector)??r.sector,m=!r.has_children&&!r.has_financial_data,u=r.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Arsip</span>';return`
              <tr>
                <td${o>0?' style="padding-left:24px;"':""}>
                  <strong>${s(r.entity_name)}</strong>
                  <div class="muted" style="font-size:0.76rem;">${s(r.entity_id)}${r.erp_branch_code?` | ERP: ${s(r.erp_branch_code)}`:""}</div>
                </td>
                <td><span class="admin-pill-neutral">${s(d)}</span>${r.parent_entity_id?`<div class="muted" style="font-size:0.72rem;margin-top:2px;">Induk: ${s(r.parent_entity_id)}</div>`:""}</td>
                <td>${s(c)}</td>
                <td class="tabular">${r.min_cash_floor_days} hari</td>
                <td>${u}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" id="btn-edit-entity-${s(r.entity_id)}" data-admin-entity-edit="${s(r.entity_id)}">Ubah</button>
                    <button class="btn btn-sm ${r.is_active?"admin-btn-danger":""}" type="button" data-admin-entity-toggle="${s(r.entity_id)}" data-next-active="${r.is_active?"0":"1"}" data-label="${s(r.entity_name)}">${r.is_active?"Arsipkan":"Aktifkan"}</button>
                    ${m?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-entity-delete="${s(r.entity_id)}" data-label="${s(r.entity_name)}">Hapus</button>`:""}
                  </div>
                </td>
              </tr>
            `}).join("");return`
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <input id="admin-entity-search" type="search" value="${s(e.adminEntitySearch)}" placeholder="Cari kode, nama, atau sektor entitas" aria-label="Cari entitas" />
          <select id="admin-entity-level" aria-label="Filter tingkat entitas">
            <option value="all" ${e.adminEntityLevelFilter==="all"?"selected":""}>Semua Tingkat</option>
            <option value="unit" ${e.adminEntityLevelFilter==="unit"?"selected":""}>Unit Induk</option>
            <option value="branch" ${e.adminEntityLevelFilter==="branch"?"selected":""}>Cabang</option>
          </select>
          <select id="admin-entity-status" aria-label="Filter status entitas">
            <option value="all" ${e.adminEntityStatusFilter==="all"?"selected":""}>Semua Status</option>
            <option value="active" ${e.adminEntityStatusFilter==="active"?"selected":""}>Aktif</option>
            <option value="archived" ${e.adminEntityStatusFilter==="archived"?"selected":""}>Arsip</option>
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
          <tbody>${l}</tbody>
        </table>
      </div>
    </div>
  `}const at={company_profile:"Profil Perusahaan",policy:"Kebijakan Internal",glossary:"Glosarium Istilah",business_rule:"Aturan Bisnis"},tt={sop:"SOP",policy:"Kebijakan",kpi_target:"Target KPI",meeting_note:"Notulen Rapat",contract:"Kontrak"};function ls(e,a){var n;if(!a)return"Grup";const t=e.adminEntities.find(l=>l.entity_id===a)??((n=e.session)==null?void 0:n.scopes.find(l=>l.entity_id===a));return t?t.entity_name:a}function rs(e){const a=e.adminLlmProfiles,t=e.adminLlmChain,n=t.length?t.map((r,o)=>{const d=o===0,c=r.role==="primary"?"Utama":r.role==="fallback"?"Cadangan":"Deterministik";return`${o>0?'<span class="admin-llm-chain-arrow">&gt;</span>':""}<span class="admin-llm-chain-step ${d?"is-primary":""}">${s(c)}: ${s(r.profile_name)} (${s(r.model_name)})</span>`}).join(""):'<span class="admin-llm-chain-step is-primary">Deterministik: Mode Deterministik</span>',l=e.adminLlmProfilesLoading?Oe(6,3):a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada profil LLM tersimpan.</td></tr>':a.map(r=>{const o=r.role==="primary"?`<span class="admin-pill-active">${et[r.role]}</span>`:r.role==="fallback"?`<span class="admin-pill-warn">${et[r.role]}</span>`:`<span class="admin-pill-neutral">${et[r.role]}</span>`,d=r.provider==="gemini"?r.has_api_key?`<span>${s(r.api_key_masked)}</span><div class="muted" style="font-size:0.72rem;">Sumber: ${s(r.api_key_source)}</div>`:'<span class="admin-pill-err">Belum diisi</span>':r.provider==="ollama"?`<span class="muted">${s(r.base_url||"http://127.0.0.1:11434")}</span>`:'<span class="muted">Tidak diperlukan</span>',c=r.last_test_ok===!0?`<span class="admin-pill-ok">Berhasil (${r.last_test_latency_ms??0} ms)</span><div class="muted" style="font-size:0.71rem;">${s(Sa(r.last_test_at))}</div>`:r.last_test_ok===!1?`<span class="admin-pill-err">Gagal</span><div class="muted" style="font-size:0.71rem;">${s(Sa(r.last_test_at))}</div>`:'<span class="muted">Belum diuji</span>',m=!r.is_system_default&&r.role!=="primary",u=e.adminLlmTestingProfileId===r.profile_id;return`
              <tr>
                <td>
                  <strong>${s(r.profile_name)}</strong>
                  ${r.is_system_default?'<div class="muted" style="font-size:0.72rem;">Bawaan sistem</div>':""}
                </td>
                <td>
                  <div>${s(ft[r.provider])}</div>
                  <div class="muted" style="font-size:0.74rem;">${s(r.model_name)}</div>
                </td>
                <td>${o}</td>
                <td>${d}</td>
                <td class="tabular">${r.max_daily_calls>0?`${r.calls_today} / ${r.max_daily_calls}`:"Tanpa batas"}</td>
                <td>${c}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" data-admin-llm-test="${s(r.profile_id)}" ${u?"disabled":""}>${u?"Menguji...":"Uji"}</button>
                    <button class="btn btn-sm" type="button" id="btn-edit-llm-${s(r.profile_id)}" data-admin-llm-edit="${s(r.profile_id)}">Ubah</button>
                    ${m?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-llm-delete="${s(r.profile_id)}" data-label="${s(r.profile_name)}">Hapus</button>`:""}
                  </div>
                </td>
              </tr>
            `}).join("");return`
    <div class="admin-section-card">
      <div class="admin-llm-chain" aria-label="Urutan penyedia LLM aktif">
        <span class="admin-llm-chain-label">Urutan Penyedia (Utama, Cadangan, Deterministik):</span>
        ${n}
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
          <tbody>${l}</tbody>
        </table>
      </div>
    </div>
  `}function os(e){const a=e.adminContextEntries,t=e.adminContextEditingId?a.find(l=>l.entry_id===e.adminContextEditingId)??null:null,n=e.adminContextLoading&&a.length===0?Oe(6,3):e.adminContextError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${s(e.adminContextError)}</span><button class="btn" type="button" id="btn-reload-admin-context">Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada entri konteks perusahaan. Tambahkan profil, kebijakan, glosarium, atau aturan bisnis melalui formulir di atas.</td></tr>':a.map(l=>`
                <tr data-admin-ctx-row="${s(l.entry_id)}">
                  <td><span class="admin-pill-active">${s(at[l.category]??l.category)}</span></td>
                  <td>
                    <strong>${s(l.title)}</strong>
                    <div class="muted" style="font-size:0.74rem; margin-top:2px;">Diperbarui oleh ${s(l.updated_by)}</div>
                  </td>
                  <td><div class="admin-context-content-cell">${s(l.content)}</div></td>
                  <td class="num tabular">${s(String(l.sort_order))}</td>
                  <td>${l.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>'}</td>
                  <td>
                    <div class="admin-action-group">
                      <button class="btn" type="button" data-admin-ctx-edit="${s(l.entry_id)}">Ubah</button>
                      <button class="btn admin-btn-danger" type="button" data-admin-ctx-delete="${s(l.entry_id)}">Hapus</button>
                    </div>
                  </td>
                </tr>
              `).join("");return`
    <div class="admin-section-card" id="admin-context-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Konteks Perusahaan (Lapis 1)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Referensi kebijakan, profil usaha, glosarium, dan aturan bisnis yang berlaku untuk seluruh unit perusahaan.</p>
        </div>
        <button class="btn" type="button" id="btn-reload-admin-context" ${e.adminContextLoading?"disabled":""}>${e.adminContextLoading?"Memuat...":"Muat Ulang"}</button>
      </div>

      <form id="admin-context-form" class="admin-context-form" data-editing-id="${s((t==null?void 0:t.entry_id)??"")}" novalidate>
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label for="adm-ctx-category">Kategori</label>
            <select id="adm-ctx-category" name="category">
              ${Object.keys(at).map(l=>`<option value="${l}" ${((t==null?void 0:t.category)??"company_profile")===l?"selected":""}>${s(at[l])}</option>`).join("")}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="adm-ctx-sort">Urutan Prioritas</label>
            <input id="adm-ctx-sort" name="sort_order" type="number" min="0" max="10000" value="${s(String((t==null?void 0:t.sort_order)??100))}" />
          </div>
          <div class="admin-form-field" style="grid-column: 1 / -1;">
            <label for="adm-ctx-title">Judul Entri</label>
            <input id="adm-ctx-title" name="title" type="text" maxlength="160" required placeholder="Contoh: Kebijakan Batas Aman Kas Grup" value="${s((t==null?void 0:t.title)??"")}" />
          </div>
          <div class="admin-form-field" style="grid-column: 1 / -1;">
            <label for="adm-ctx-content">Isi Konteks (tanpa PII atau rahasia)</label>
            <textarea id="adm-ctx-content" name="content" maxlength="2000" required placeholder="Tuliskan aturan bisnis, definisi istilah, atau kebijakan perusahaan...">${s((t==null?void 0:t.content)??"")}</textarea>
          </div>
        </div>
        <div class="admin-context-form-foot">
          <label class="admin-check-row" style="gap:6px;">
            <input type="checkbox" name="is_active" ${t?t.is_active?"checked":"":"checked"} />
            <span>Aktif digunakan asisten</span>
          </label>
          <div class="admin-action-group">
            ${t?'<button class="btn" type="button" id="btn-cancel-admin-context">Batal Ubah</button>':""}
            <button class="btn btn-primary" type="submit" id="btn-submit-admin-context" ${e.adminContextSaving?"disabled":""}>${e.adminContextSaving?"Menyimpan...":t?"Simpan Perubahan":"Tambah Konteks"}</button>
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
          <tbody>${n}</tbody>
        </table>
      </div>
    </div>
  `}function ds(e){const a=e.adminLlmTraces;if(e.adminTracesLoading&&!a)return`<div class="admin-section-card">${ze(3,"Memuat kuota dan jejak LLM...")}</div>`;if(e.adminTracesError&&!a)return`
      <div class="admin-section-card">
        <div class="feedback-banner is-error" role="alert">
          <span>${s(e.adminTracesError)}</span>
          <button class="btn" type="button" id="btn-reload-admin-traces">Muat Ulang</button>
        </div>
      </div>
    `;if(!a)return`
      <div class="admin-section-card">
        <div class="state-box">
          <p>Data kuota dan jejak LLM belum dimuat.</p>
          <button class="btn btn-primary" type="button" id="btn-reload-admin-traces">Muat Data Jejak</button>
        </div>
      </div>
    `;const t=a.quota,n=a.summary,l=t.allowed?'<span class="admin-pill-ok">Kuota Tersedia</span>':'<span class="admin-pill-err">Batas Tercapai</span>',r=a.traces.length===0?'<tr><td colspan="10" class="muted" style="text-align:center;padding:20px;">Belum ada jejak panggilan LLM yang tercatat.</td></tr>':a.traces.slice(0,50).map(o=>{const d=Array.isArray(o.steps)?o.steps:[],c=d.length>0,m=c&&e.adminExpandedTraceId===o.trace_id,g=`trace-steps-${o.trace_id.replace(/[^a-zA-Z0-9_-]/g,"-")}`,k=c?`<button
                type="button"
                class="btn admin-trace-toggle-btn"
                data-toggle-trace="${s(o.trace_id)}"
                aria-expanded="${m?"true":"false"}"
                aria-controls="${s(g)}"
              >Rincian (${s(String(d.length))})</button>`:'<span class="muted">0 langkah</span>',p=m?`<tr class="admin-trace-detail-row" id="${s(g)}" data-trace-detail="${s(o.trace_id)}">
                <td colspan="10">
                  <div class="admin-trace-steps-box" role="region" aria-label="Rincian langkah eksekusi jejak ${s(o.trace_id)}">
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
                        ${d.map(y=>{const w=y.tool_name?yn[y.tool_name]??y.tool_name.replace(/_/g," "):"n.a.",P=String(y.status||"").toLowerCase(),S=P==="ok"||P==="success"||P==="passed"?`<span class="admin-pill-ok">${s(y.status)}</span>`:P==="error"||P==="failed"?`<span class="admin-pill-err">${s(y.status)}</span>`:`<span class="admin-pill-neutral">${s(y.status||"n.a.")}</span>`;return`
                              <tr>
                                <td class="num tabular">${s(String(y.step_index))}</td>
                                <td>${s(y.node||"n.a.")}</td>
                                <td>${s(w)}</td>
                                <td>${s(y.entity_id||"n.a.")}</td>
                                <td class="num tabular">${s(String(y.latency_ms))}</td>
                                <td>${S}</td>
                                <td class="muted">${y.error_code?s(y.error_code):"n.a."}</td>
                              </tr>
                            `}).join("")}
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>`:"";return`
            <tr data-trace-row="${s(o.trace_id)}">
              <td class="tabular" style="white-space:nowrap;">${s(Sa(o.created_at))}</td>
              <td>${s(o.channel)}</td>
              <td>
                <div>${s(o.provider)}</div>
                <div class="muted" style="font-size:0.72rem;">${s(o.model_name)}</div>
              </td>
              <td>${s(o.graph_name)}</td>
              <td class="num tabular">${s(String(o.latency_ms))}</td>
              <td class="num tabular">${s(String(o.prompt_tokens_est))} / ${s(String(o.completion_tokens_est))}</td>
              <td>${o.audit_passed?'<span class="admin-pill-ok">Lolos</span>':'<span class="admin-pill-err">Gagal</span>'}</td>
              <td>${o.fallback_used?'<span class="admin-pill-warn">Ya</span>':'<span class="admin-pill-neutral">Tidak</span>'}</td>
              <td class="muted">${o.error_code?s(o.error_code):"n.a."}</td>
              <td>${k}</td>
            </tr>
            ${p}
          `}).join("");return`
    <div class="admin-section-card" id="admin-traces-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Kuota & Jejak LLM (Tanpa PII)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Ringkasan kuota harian (${s(t.timezone)}), rasio lolos audit angka, dan maksimal 50 log panggilan terbaru.</p>
        </div>
        <div class="admin-toolbar-actions">
          ${l}
          <button class="btn" type="button" id="btn-reload-admin-traces" ${e.adminTracesLoading?"disabled":""}>${e.adminTracesLoading?"Memuat...":"Muat Ulang"}</button>
        </div>
      </div>

      <div class="admin-traces-kpi-grid">
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Kuota Harian (${s(t.timezone)})</div>
          <div class="admin-kpi-value tabular">${s(String(t.used_today))} / ${s(String(t.daily_limit))}</div>
          <div class="muted" style="font-size:0.74rem;">Sisa ${s(String(t.remaining))} panggilan</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Rasio Lolos Audit</div>
          <div class="admin-kpi-value tabular">${s(n.audit_pass_rate_pct.toFixed(1).replace(".",","))}%</div>
          <div class="muted" style="font-size:0.74rem;">Dari ${s(String(n.total_traces))} jejak</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Rasio Fallback</div>
          <div class="admin-kpi-value tabular">${s(n.fallback_rate_pct.toFixed(1).replace(".",","))}%</div>
          <div class="muted" style="font-size:0.74rem;">Beralih ke cadangan atau deterministik</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Latensi Rata-rata</div>
          <div class="admin-kpi-value tabular">${s(Math.round(n.avg_latency_ms).toString())} ms</div>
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
          <tbody>${r}</tbody>
        </table>
      </div>
    </div>
  `}function cs(e){const a=e.adminKnowledgeDocs,t=e.adminSemanticMetrics,n=e.adminKnowledgeLoading&&a.length===0?Oe(6,3):e.adminKnowledgeError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${s(e.adminKnowledgeError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada dokumen pengetahuan perusahaan. Tambahkan SOP, kebijakan, target KPI, notulen rapat, atau kontrak melalui formulir di atas.</td></tr>':a.map(o=>{const d=ls(e,o.entity_id),c=o.entity_id?"admin-pill-neutral":"admin-pill-ok";return`
                <tr data-admin-kdoc-row="${s(o.doc_id)}">
                  <td><span class="admin-pill-active">${s(tt[o.doc_type]??o.doc_type)}</span></td>
                  <td>
                    <strong>${s(o.title)}</strong>
                    ${o.source_ref?`<div class="muted" style="font-size:0.74rem; margin-top:2px;">Sumber: ${s(o.source_ref)}</div>`:""}
                  </td>
                  <td><span class="${c}">${s(d)}</span></td>
                  <td class="num tabular">${s(String(o.chunk_count))}</td>
                  <td>
                    <div class="tabular" style="font-size:0.78rem; white-space:nowrap;">${s(Sa(o.updated_at))}</div>
                    <div class="muted" style="font-size:0.72rem;">Oleh ${s(o.updated_by)}</div>
                  </td>
                  <td>
                    <button
                      class="btn admin-btn-danger"
                      type="button"
                      data-admin-kdoc-delete="${s(o.doc_id)}"
                      ${e.adminKnowledgeSaving?"disabled":""}
                    >Hapus</button>
                  </td>
                </tr>
              `}).join(""),l=e.adminSemanticLoading&&t.length===0?Oe(5,3):e.adminSemanticError?`<tr><td colspan="5"><div class="feedback-banner is-error" role="alert"><span>${s(e.adminSemanticError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada metrik terdaftar pada kamus metrik resmi.</td></tr>':t.map(o=>{const d=o.group_account_codes.length>0?`<div class="admin-chip-wrap">${o.group_account_codes.map(m=>`<span class="admin-code-chip tabular">${s(m)}</span>`).join("")}</div>`:'<span class="val-na">n.a.</span>',c=o.synonyms.length>0?s(o.synonyms.join(", ")):'<span class="val-na">n.a.</span>';return`
                <tr data-semantic-metric="${s(o.key)}">
                  <td><strong>${s(o.label)}</strong></td>
                  <td class="tabular"><span class="admin-code-chip">${s(o.key)}</span></td>
                  <td>${d}</td>
                  <td><div class="admin-semantic-formula">${s(o.formula)}</div></td>
                  <td><div class="admin-semantic-synonyms">${c}</div></td>
                </tr>
              `}).join(""),r=e.adminEntities.filter(o=>o.is_active).map(o=>`<option value="${s(o.entity_id)}">${s(o.entity_name)}</option>`).join("");return`
    <div class="admin-section-card" id="admin-knowledge-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Dokumen Pengetahuan Perusahaan (Hybrid RAG)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Dokumen rujukan terindeks untuk pencarian Hybrid RAG asisten. Pastikan seluruh isi bebas PII dan kredensial.</p>
        </div>
        <button class="btn" type="button" id="btn-reload-admin-knowledge" data-reload-admin-knowledge ${e.adminKnowledgeLoading||e.adminSemanticLoading?"disabled":""}>${e.adminKnowledgeLoading||e.adminSemanticLoading?"Memuat...":"Muat Ulang"}</button>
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
              ${Object.keys(tt).map(o=>`<option value="${o}">${s(tt[o])}</option>`).join("")}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="adm-kdoc-entity">Cakupan Entitas</label>
            <select id="adm-kdoc-entity" name="entity_id">
              <option value="">Grup (Seluruh Unit)</option>
              ${r}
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
            <button class="btn btn-primary" type="submit" id="btn-submit-admin-kdoc" ${e.adminKnowledgeSaving?"disabled":""}>${e.adminKnowledgeSaving?"Menyimpan...":"Tambah Dokumen"}</button>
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
          <tbody>${n}</tbody>
        </table>
      </div>
    </div>

    <div class="admin-section-card" id="admin-semantic-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Kamus Metrik Resmi (Baca Saja)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Definisi baku metrik keuangan${e.adminSemanticVersion?` versi <strong>${s(e.adminSemanticVersion)}</strong>`:""} yang dipakai asisten saat menghitung dan menjelaskan angka.</p>
        </div>
        <span class="admin-pill-neutral tabular">${s(String(t.length))} metrik</span>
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
          <tbody>${l}</tbody>
        </table>
      </div>
    </div>
  `}function us(e){const a=e.adminLlmSubTab,t=a==="profiles"?rs(e):a==="context"?os(e):a==="knowledge"?cs(e):ds(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan LLM, Konteks, Dokumen, dan Jejak">
      <button class="admin-subtab-btn ${a==="profiles"?"is-active":""}" type="button" role="tab" aria-selected="${a==="profiles"?"true":"false"}" data-admin-llm-subtab="profiles">Profil Penyedia</button>
      <button class="admin-subtab-btn ${a==="context"?"is-active":""}" type="button" role="tab" aria-selected="${a==="context"?"true":"false"}" data-admin-llm-subtab="context">Konteks Perusahaan (Lapis 1)</button>
      <button class="admin-subtab-btn ${a==="traces"?"is-active":""}" type="button" role="tab" aria-selected="${a==="traces"?"true":"false"}" data-admin-llm-subtab="traces">Kuota & Jejak LLM</button>
      <button class="admin-subtab-btn ${a==="knowledge"?"is-active":""}" type="button" role="tab" aria-selected="${a==="knowledge"?"true":"false"}" data-admin-llm-subtab="knowledge">Dokumen & Kamus</button>
    </div>
    ${t}
  `}function ps(e){var l;const a=e.adminAlertEntityId||((l=e.adminEntities[0])==null?void 0:l.entity_id)||e.entityId||e.companyId,t=Qi(e.alertRules),n=e.alertRulesIsCustomized?'<span class="admin-pill-active">Kustom</span>':'<span class="admin-pill-neutral">Bawaan</span>';return`
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <select id="admin-alert-entity-select" aria-label="Pilih entitas aturan pengingat">
            ${e.adminEntities.map(r=>`<option value="${s(r.entity_id)}" ${a===r.entity_id?"selected":""}>${s(r.entity_name)} (${s(r.entity_id)})</option>`).join("")}
          </select>
          ${n}
        </div>
        <div class="admin-toolbar-actions">
          <button class="btn btn-sm" type="button" id="btn-open-clone-alerts" data-source-entity="${s(a)}">Salin ke Unit Lain</button>
          <button class="btn btn-sm admin-btn-danger" type="button" id="btn-open-reset-alerts" data-target-entity="${s(a)}">Reset ke Bawaan</button>
        </div>
      </div>
      ${e.alertRulesLoading?ze(3):`
            <form id="admin-alert-rules-form" data-entity-id="${s(a)}">
              <div class="admin-rules-grid">
                ${t.map(r=>`
                      <div class="admin-rule-card" data-rule-key="${s(r.rule_key)}">
                        <div class="admin-rule-card-head">
                          <strong>${s(r.label)}</strong>
                          <label class="admin-check-row" style="gap:6px;">
                            <input type="checkbox" name="enabled_${s(r.rule_key)}" ${r.enabled?"checked":""} />
                            <span>Aktif</span>
                          </label>
                        </div>
                        <div class="admin-form-grid">
                          <div class="admin-form-field">
                            <label>Jadwal WIB</label>
                            <input type="time" name="schedule_${s(r.rule_key)}" value="${s(r.schedule_wib)}" required />
                          </div>
                          ${r.threshold_days!==null&&r.threshold_days!==void 0?`<div class="admin-form-field">
                                  <label>Ambang (Hari)</label>
                                  <input type="number" min="0" max="90" name="days_${s(r.rule_key)}" value="${s(String(r.threshold_days))}" />
                                </div>`:r.threshold_pct!==null&&r.threshold_pct!==void 0?`<div class="admin-form-field">
                                    <label>Ambang (%)</label>
                                    <input type="number" min="0" max="100" step="0.5" name="pct_${s(r.rule_key)}" value="${s(String(r.threshold_pct))}" />
                                  </div>`:'<div class="admin-form-field"><label>Ambang</label><input type="text" disabled value="Ringkasan rutin" /></div>'}
                        </div>
                        <div class="admin-check-row">
                          <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" name="ch_web_${s(r.rule_key)}" ${r.channels.includes("web")?"checked":""} /> Web</label>
                          <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" name="ch_wa_${s(r.rule_key)}" ${r.channels.includes("whatsapp")?"checked":""} /> WhatsApp</label>
                        </div>
                      </div>
                    `).join("")}
              </div>
              <div style="display:flex;justify-content:flex-end;">
                <button class="btn btn-primary" type="submit" ${e.alertRulesSaving?"disabled":""}>${e.alertRulesSaving?"Menyimpan...":"Simpan Aturan"}</button>
              </div>
            </form>
          `}
    </div>
  `}function ms(e){const a=e.adminUsers.filter(n=>!n.is_demo);return`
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
          <tbody>${a.length?a.map(n=>{const l=An(n),r=Et.filter(d=>l[d.field]).map(d=>d.shortLabel).join(", "),o=e.adminWaTestingUserId===n.user_id;return`
            <tr>
              <td>
                <strong>${s(n.username)}</strong>
                <div class="muted" style="font-size:0.76rem;">${s(n.full_name)}</div>
              </td>
              <td>${n.wa_bound?`<span class="admin-pill-active">${s(n.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
              <td>${s(Yi[l.recipient_role_profile])}</td>
              <td>${r?s(r):'<span class="muted">Tidak ada</span>'}</td>
              <td>
                <div class="admin-action-group">
                  <button class="btn btn-sm" type="button" id="btn-wa-bind-${s(n.user_id)}" data-admin-wa-open="${s(n.user_id)}">${n.wa_bound?"Ubah":"Tautkan"}</button>
                  ${n.wa_bound?`<button class="btn btn-sm" type="button" data-admin-wa-test="${s(n.user_id)}" ${o?"disabled":""}>${o?"Mengirim...":"Kirim Uji"}</button>
                         <button class="btn btn-sm admin-btn-danger" type="button" data-admin-wa-unbind="${s(n.user_id)}" data-label="${s(n.username)}">Cabut</button>`:""}
                </div>
              </td>
            </tr>
          `}).join(""):'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada operator operasional.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `}function bs(e){var o;const a=e.adminBotStatus,t=(a==null?void 0:a.status)==="active"?'<span class="admin-pill-ok">Aktif</span>':(a==null?void 0:a.status)==="disconnected"?'<span class="admin-pill-warn">Perangkat Terputus</span>':`<span class="admin-pill-err">${s((a==null?void 0:a.status)??"Belum diperiksa")}</span>`,n=e.adminScheduler,l=n==null?void 0:n.settings,r=(o=n==null?void 0:n.recent_logs)!=null&&o.length?n.recent_logs.slice(0,12).map(d=>`
            <tr>
              <td class="tabular" style="white-space:nowrap;">${s(Sa(d.started_at))}</td>
              <td>${s(Nt[d.job_type]??d.job_type)}</td>
              <td><span class="${d.status==="ok"?"admin-pill-ok":d.status==="error"?"admin-pill-err":"admin-pill-neutral"}">${s(d.status)}</span></td>
              <td>${s(d.summary)}</td>
            </tr>
          `).join(""):'<tr><td colspan="4" class="muted" style="text-align:center;padding:16px;">Belum ada riwayat eksekusi penjadwal.</td></tr>';return`
    <div class="admin-section-card">
      <div class="admin-toolbar" style="margin-bottom:10px;">
        <div>
          <strong>Status Gateway WhatsApp (GoWA)</strong>
          <div class="admin-form-hint">${s((a==null?void 0:a.message)??"Klik Muat Ulang Status untuk memeriksa koneksi gateway.")}</div>
        </div>
        <div class="admin-toolbar-actions">
          ${t}
          <button class="btn btn-sm" type="button" id="btn-reload-bot-status" ${e.adminBotStatusLoading?"disabled":""}>${e.adminBotStatusLoading?"Memeriksa...":"Muat Ulang Status"}</button>
        </div>
      </div>
      ${a?`<div class="admin-action-group" style="font-size:0.8rem;">
              <span class="admin-pill-neutral">Transport: ${s(a.transport)}</span>
              <span class="admin-pill-neutral">Nomor Bot: ${s(a.masked_bot_phone||"Belum tertaut")}</span>
              <span class="admin-pill-neutral">Latensi: ${a.latency_ms} ms</span>
            </div>`:""}
    </div>

    <div class="admin-section-card">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <strong>Eksekusi Manual Penjadwal WIB</strong>
        <label class="admin-check-row" style="gap:6px;">
          <input type="checkbox" id="admin-sched-dry-run" ${e.adminSchedulerDryRun?"checked":""} />
          <span>Mode Uji (tanpa kirim WhatsApp)</span>
        </label>
      </div>
      <div class="admin-action-group">
        ${["sync","daily_alerts","weekly_digest","monthly_digest"].map(d=>`
              <button class="btn btn-sm" type="button" data-admin-sched-run="${d}" ${e.adminSchedulerRunningJob?"disabled":""}>
                ${e.adminSchedulerRunningJob===d?"Menjalankan...":`Jalankan ${Nt[d]}`}
              </button>
            `).join("")}
      </div>
    </div>

    <div class="admin-section-card">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <strong>Pengaturan Jadwal Otomatis WIB</strong>
        <button class="btn btn-sm" type="button" id="btn-reload-scheduler" ${e.adminSchedulerLoading?"disabled":""}>Muat Ulang</button>
      </div>
      ${l?`
            <form id="admin-scheduler-form">
              <div class="admin-form-grid">
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="enabled" ${l.enabled?"checked":""} /> <span>Penjadwal Otomatis Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="send_whatsapp_live" ${l.send_whatsapp_live?"checked":""} /> <span>Kirim WhatsApp Langsung</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-interval">Interval Sinkronisasi (Menit)</label>
                  <input id="adm-sch-interval" name="sync_interval_minutes" type="number" min="15" max="60" value="${s(String(l.sync_interval_minutes))}" />
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-wtime">Jam Ringkasan Mingguan (WIB)</label>
                  <input id="adm-sch-wtime" name="weekly_time_wib" type="time" value="${s(l.weekly_time_wib)}" />
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="weekly_enabled" ${l.weekly_enabled?"checked":""} /> <span>Ringkasan Mingguan Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-wday">Hari Mingguan</label>
                  <select id="adm-sch-wday" name="weekly_day_of_week">
                    ${Ji.map(d=>`<option value="${d.value}" ${l.weekly_day_of_week===d.value?"selected":""}>${d.label}</option>`).join("")}
                  </select>
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="monthly_enabled" ${l.monthly_enabled?"checked":""} /> <span>Ringkasan Bulanan Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-mday">Tanggal Bulanan (1-28)</label>
                  <input id="adm-sch-mday" name="monthly_day_of_month" type="number" min="1" max="28" value="${s(String(l.monthly_day_of_month))}" />
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-mtime">Jam Ringkasan Bulanan (WIB)</label>
                  <input id="adm-sch-mtime" name="monthly_time_wib" type="time" value="${s(l.monthly_time_wib)}" />
                </div>
              </div>
              <div style="display:flex;justify-content:flex-end;margin-top:12px;">
                <button class="btn btn-primary btn-sm" type="submit" ${e.adminSchedulerSaving?"disabled":""}>${e.adminSchedulerSaving?"Menyimpan...":"Simpan Jadwal"}</button>
              </div>
            </form>
          `:ze(2)}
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
          <tbody>${r}</tbody>
        </table>
      </div>
    </div>
  `}function gs(e){const a=e.adminAlertsSubTab,t=a==="rules"?ps(e):a==="wa_bindings"?ms(e):bs(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan Pengingat dan WhatsApp">
      <button class="admin-subtab-btn ${a==="rules"?"is-active":""}" type="button" role="tab" aria-selected="${a==="rules"?"true":"false"}" data-admin-alert-subtab="rules">Aturan Pengingat</button>
      <button class="admin-subtab-btn ${a==="wa_bindings"?"is-active":""}" type="button" role="tab" aria-selected="${a==="wa_bindings"?"true":"false"}" data-admin-alert-subtab="wa_bindings">Tautan WhatsApp</button>
      <button class="admin-subtab-btn ${a==="gateway_scheduler"?"is-active":""}" type="button" role="tab" aria-selected="${a==="gateway_scheduler"?"true":"false"}" data-admin-alert-subtab="gateway_scheduler">Gateway & Penjadwal</button>
    </div>
    ${t}
  `}function fs(e,a,t){var A,x,F,T,$,O,D,C,q,j,W,Z,te,se,N,G,ee;const n=a.adminTab,l=n==="users"?is(a):n==="entities"?ss(a):n==="llm"?us(a):gs(a);e.innerHTML=`
    <div class="admin-page">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-weight:500;">Administrasi & Tata Kelola</h2>
          <p class="admin-form-hint" style="margin-top:2px;">Kelola operator, cakupan RBAC per entitas, registri unit dan cabang, urutan penyedia LLM, pengingat, serta gateway WhatsApp.</p>
        </div>
        <button class="btn btn-sm" type="button" id="btn-reload-admin" ${a.adminLoading?"disabled":""}>${a.adminLoading?"Memuat...":"Muat Ulang"}</button>
      </div>
      ${Zi(a)}
      <div class="tab-bar" role="tablist" aria-label="Bagian Administrasi" style="margin-bottom:14px;">
        <button class="tab-btn ${n==="users"?"is-active":""}" type="button" role="tab" aria-selected="${n==="users"?"true":"false"}" data-admin-tab="users">Operator & Hak Akses</button>
        <button class="tab-btn ${n==="entities"?"is-active":""}" type="button" role="tab" aria-selected="${n==="entities"?"true":"false"}" data-admin-tab="entities">Entitas Bisnis</button>
        <button class="tab-btn ${n==="llm"?"is-active":""}" type="button" role="tab" aria-selected="${n==="llm"?"true":"false"}" data-admin-tab="llm">Konfigurasi LLM</button>
        <button class="tab-btn ${n==="alerts"?"is-active":""}" type="button" role="tab" aria-selected="${n==="alerts"?"true":"false"}" data-admin-tab="alerts">Pengingat & WA</button>
      </div>
      ${l}
      ${ts(a)}
      ${ns(a)}
    </div>
  `,e.querySelectorAll("[data-admin-tab]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.adminTab;t.onSelectAdminTab(R)})}),e.querySelectorAll("[data-admin-alert-subtab]").forEach(_=>{_.addEventListener("click",()=>{t.onSelectAdminAlertsSubTab(_.dataset.adminAlertSubtab)})}),e.querySelectorAll("[data-admin-llm-subtab]").forEach(_=>{_.addEventListener("click",()=>{t.onSelectAdminLlmSubTab(_.dataset.adminLlmSubtab)})}),(A=e.querySelector("#btn-reload-admin-context"))==null||A.addEventListener("click",()=>{t.onReloadAdminContext()}),(x=e.querySelector("#btn-cancel-admin-context"))==null||x.addEventListener("click",()=>{t.onStartEditAdminContext(null)}),e.querySelectorAll("[data-admin-ctx-edit]").forEach(_=>{_.addEventListener("click",()=>{t.onStartEditAdminContext(_.dataset.adminCtxEdit??null)})}),e.querySelectorAll("[data-admin-ctx-delete]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.adminCtxDelete;R&&t.onDeleteAdminContext(R)})});const r=e.querySelector("#admin-context-form");r==null||r.addEventListener("submit",_=>{_.preventDefault();const R=new FormData(r),J=String(R.get("title")??"").trim(),ae=String(R.get("content")??"").trim();if(!J||!ae)return;const ne=String(R.get("category")??"company_profile"),Y=Math.max(0,Math.min(1e4,Number(R.get("sort_order")??100))),M=R.get("is_active")==="on",K=r.dataset.editingId??"";K?t.onUpdateAdminContext(K,{category:ne,title:J,content:ae,sort_order:Y,is_active:M}):t.onCreateAdminContext({category:ne,title:J,content:ae,sort_order:Y,is_active:M})}),(F=e.querySelector("#btn-reload-admin-traces"))==null||F.addEventListener("click",()=>{t.onReloadAdminTraces()}),e.querySelectorAll("[data-toggle-trace]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.toggleTrace;R&&t.onToggleTraceExpand(R)})}),e.querySelectorAll("[data-reload-admin-knowledge]").forEach(_=>{_.addEventListener("click",()=>{t.onReloadAdminKnowledge()})}),e.querySelectorAll("[data-admin-kdoc-delete]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.adminKdocDelete;R&&t.onDeleteKnowledgeDoc(R)})});const o=e.querySelector("#admin-knowledge-form");o==null||o.addEventListener("submit",_=>{_.preventDefault();const R=new FormData(o),J=String(R.get("title")??"").trim(),ae=String(R.get("content")??"").trim();if(!J||!ae)return;const ne=String(R.get("doc_type")??"sop"),Y=String(R.get("entity_id")??"").trim(),M=String(R.get("source_ref")??"").trim();t.onCreateKnowledgeDoc({title:J,doc_type:ne,entity_id:Y||null,source_ref:M,content:ae})}),(T=e.querySelector("#btn-reload-admin"))==null||T.addEventListener("click",()=>void t.onReloadAdmin());const d=e.querySelector("#admin-user-search");d==null||d.addEventListener("input",()=>t.onFilterUsers({q:d.value}));const c=e.querySelector("#admin-user-status");c==null||c.addEventListener("change",()=>t.onFilterUsers({status:c.value}));const m=e.querySelector("#admin-user-entity");m==null||m.addEventListener("change",()=>t.onFilterUsers({entity_id:m.value}));const u=e.querySelector("#admin-entity-search");u==null||u.addEventListener("input",()=>t.onFilterEntities({q:u.value}));const g=e.querySelector("#admin-entity-level");g==null||g.addEventListener("change",()=>t.onFilterEntities({level:g.value}));const k=e.querySelector("#admin-entity-status");k==null||k.addEventListener("change",()=>t.onFilterEntities({status:k.value})),($=e.querySelector("#btn-open-create-user"))==null||$.addEventListener("click",()=>t.onOpenDrawer({kind:"user_create",targetId:null},"btn-open-create-user")),e.querySelectorAll("[data-admin-user-edit]").forEach(_=>{_.addEventListener("click",()=>t.onOpenDrawer({kind:"user_edit",targetId:_.dataset.adminUserEdit??null},_.id))}),(O=e.querySelector("#btn-open-create-entity"))==null||O.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_create",targetId:null},"btn-open-create-entity")),e.querySelectorAll("[data-admin-entity-edit]").forEach(_=>{_.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_edit",targetId:_.dataset.adminEntityEdit??null},_.id))}),(D=e.querySelector("#btn-open-create-llm"))==null||D.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_create",targetId:null},"btn-open-create-llm")),e.querySelectorAll("[data-admin-llm-edit]").forEach(_=>{_.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_edit",targetId:_.dataset.adminLlmEdit??null},_.id))}),e.querySelectorAll("[data-admin-wa-open]").forEach(_=>{_.addEventListener("click",()=>t.onOpenDrawer({kind:"wa_bind",targetId:_.dataset.adminWaOpen??null},_.id))}),e.querySelectorAll("[data-admin-user-toggle]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.nextActive==="1";t.onOpenModal({kind:R?"user_reactivate":"user_deactivate",targetId:_.dataset.adminUserToggle??"",title:R?"Aktifkan Operator":"Nonaktifkan Operator",label:_.dataset.label??""})})}),e.querySelectorAll("[data-admin-user-delete]").forEach(_=>{_.addEventListener("click",()=>{t.onOpenModal({kind:"user_delete",targetId:_.dataset.adminUserDelete??"",title:"Hapus Operator",label:_.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-toggle]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.nextActive==="1";t.onOpenModal({kind:R?"entity_reactivate":"entity_archive",targetId:_.dataset.adminEntityToggle??"",title:R?"Aktifkan Entitas":"Arsipkan Entitas",label:_.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-delete]").forEach(_=>{_.addEventListener("click",()=>{t.onOpenModal({kind:"entity_delete",targetId:_.dataset.adminEntityDelete??"",title:"Hapus Entitas",label:_.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-delete]").forEach(_=>{_.addEventListener("click",()=>{t.onOpenModal({kind:"llm_delete",targetId:_.dataset.adminLlmDelete??"",title:"Hapus Profil LLM",label:_.dataset.label??""})})}),(C=e.querySelector("#btn-reset-llm-deterministic"))==null||C.addEventListener("click",()=>{t.onOpenModal({kind:"llm_reset",targetId:"deterministic",title:"Reset ke Deterministik",label:"Mode Deterministik"})}),(q=e.querySelector("#btn-open-clone-alerts"))==null||q.addEventListener("click",_=>{const R=_.currentTarget.dataset.sourceEntity??"";t.onOpenModal({kind:"alert_clone",targetId:R,title:"Salin Aturan ke Unit Lain",label:R})}),(j=e.querySelector("#btn-open-reset-alerts"))==null||j.addEventListener("click",_=>{const R=_.currentTarget.dataset.targetEntity??"";t.onOpenModal({kind:"alert_reset",targetId:R,title:"Reset Aturan ke Bawaan",label:R})}),e.querySelectorAll("[data-admin-wa-unbind]").forEach(_=>{_.addEventListener("click",()=>{t.onOpenModal({kind:"wa_unbind",targetId:_.dataset.adminWaUnbind??"",title:"Cabut Tautan WhatsApp",label:_.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-test]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.adminLlmTest??"";R&&t.onTestLlmProfile(R)})}),e.querySelectorAll("[data-admin-wa-test]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.adminWaTest??"";R&&t.onTestAdminUserWa(R)})});const p=e.querySelector("#admin-side-panel-backdrop");p==null||p.addEventListener("click",_=>{_.target===p&&t.onCloseDrawer()}),(W=e.querySelector("#btn-close-admin-drawer"))==null||W.addEventListener("click",()=>t.onCloseDrawer()),(Z=e.querySelector("#btn-cancel-admin-drawer"))==null||Z.addEventListener("click",()=>t.onCloseDrawer());const y=e.querySelector("#admin-modal-backdrop");y==null||y.addEventListener("click",_=>{_.target===y&&t.onCloseModal()}),(te=e.querySelector("#btn-close-admin-modal"))==null||te.addEventListener("click",()=>t.onCloseModal()),(se=e.querySelector("#btn-cancel-admin-modal"))==null||se.addEventListener("click",()=>t.onCloseModal()),(N=e.querySelector("#btn-confirm-admin-modal"))==null||N.addEventListener("click",()=>{const _=a.adminModal;if(_)if(_.kind==="user_deactivate")t.onUpdateUser(_.targetId,{is_active:!1});else if(_.kind==="user_reactivate")t.onUpdateUser(_.targetId,{is_active:!0});else if(_.kind==="user_delete")t.onDeleteUser(_.targetId);else if(_.kind==="entity_archive")t.onUpdateEntity(_.targetId,{is_active:!1});else if(_.kind==="entity_reactivate")t.onUpdateEntity(_.targetId,{is_active:!0});else if(_.kind==="entity_delete")t.onDeleteEntity(_.targetId);else if(_.kind==="llm_delete")t.onDeleteLlmProfile(_.targetId);else if(_.kind==="llm_reset")t.onResetLlmDeterministic();else if(_.kind==="alert_reset")t.onResetAlertRules(_.targetId);else if(_.kind==="alert_clone"){const R=Array.from(e.querySelectorAll('input[name="clone_target"]:checked')).map(J=>J.value);R.length>0&&t.onCloneAlertRules(_.targetId,R)}else _.kind==="wa_unbind"&&t.onUnbindAdminUserWa(_.targetId)});const w=e.querySelector("#admin-user-drawer-form");w&&(w.querySelectorAll("[data-role-preset]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.rolePreset;w.querySelectorAll("input[data-matrix-ent]").forEach(J=>{const ae=J.dataset.matrixGroup==="1",ne=J.dataset.matrixPerm;R==="admin_group"?J.checked=!0:R==="analyst_unit"?J.checked=!ae&&(ne==="read"||ne==="edit"||ne==="run"):R==="viewer"?J.checked=ne==="read":J.checked=!1})})}),w.addEventListener("submit",_=>{_.preventDefault();const R=new FormData(w),J=as(w);if(J.length===0)return;const ae=w.dataset.targetId??"",ne=String(R.get("full_name")??"").trim(),Y=String(R.get("password")??"");if(ae){const M={full_name:ne,scopes:J};Y.trim()&&(M.password=Y),t.onUpdateUser(ae,M)}else t.onCreateUser({username:String(R.get("username")??"").trim(),full_name:ne,password:Y,scopes:J})}));const P=e.querySelector("#admin-entity-drawer-form");if(P){const _=P.querySelector("#adm-ent-level"),R=P.querySelector("#adm-ent-parent-wrap");_==null||_.addEventListener("change",()=>{R&&(R.style.display=_.value==="branch"?"":"none")}),P.addEventListener("submit",J=>{J.preventDefault();const ae=new FormData(P),ne=P.dataset.targetId??"",Y=String(ae.get("entity_level")??"unit")==="branch"?"branch":"unit",M=String(ae.get("wa_aliases")??"").split(",").map(de=>de.trim()).filter(Boolean),K=String(ae.get("erp_branch_code")??"").trim(),U=String(ae.get("parent_entity_id")??"").trim(),ie=Math.max(14,Number(ae.get("min_cash_floor_days")??14));ne?t.onUpdateEntity(ne,{entity_name:String(ae.get("entity_name")??"").trim(),sector:String(ae.get("sector")??"other_sector"),min_cash_floor_days:ie,entity_level:Y,parent_entity_id:Y==="branch"&&U||null,reporting_scope:String(ae.get("reporting_scope")??"full_5_fat"),wa_aliases:M,erp_branch_code:K||null}):t.onCreateEntity({entity_id:String(ae.get("entity_id")??"").trim(),entity_name:String(ae.get("entity_name")??"").trim(),sector:String(ae.get("sector")??"other_sector"),min_cash_floor_days:ie,entity_level:Y,parent_entity_id:Y==="branch"&&U||null,reporting_scope:String(ae.get("reporting_scope")??"full_5_fat"),wa_aliases:M,erp_branch_code:K||null,is_active:!0})})}const S=e.querySelector("#admin-llm-drawer-form");if(S){const _=S.querySelector("#adm-llm-provider"),R=S.querySelector("#adm-llm-url-wrap"),J=S.querySelector("#adm-llm-key-wrap"),ae=S.querySelector("#adm-llm-model");_==null||_.addEventListener("change",()=>{const ne=_.value;R&&(R.style.display=ne==="ollama"?"":"none"),J&&(J.style.display=ne==="gemini"?"":"none"),ae&&!ae.disabled&&(ne==="ollama"?ae.value="qwen2.5:7b":ne==="gemini"?ae.value="gemini-2.5-flash-lite":ae.value="deterministic")}),S.addEventListener("submit",ne=>{ne.preventDefault();const Y=new FormData(S),M=S.dataset.targetId??"",K=M?a.adminLlmProfiles.find(ke=>ke.profile_id===M)??null:null,U=K!=null&&K.is_system_default?"deterministic":String(Y.get("provider")??(K==null?void 0:K.provider)??"gemini"),ie=String(Y.get("api_key")??"").trim(),de=Y.get("clear_api_key")==="on",me=Math.max(3,Math.min(120,Number(Y.get("timeout_sec")??15))),xe=Math.max(0,Number(Y.get("max_daily_calls")??250));if(M){const ke={profile_name:String(Y.get("profile_name")??"").trim(),role:String(Y.get("role")??"standby"),timeout_sec:me,max_daily_calls:xe,clear_api_key:de};K!=null&&K.is_system_default||(ke.provider=U,ke.model_name=String(Y.get("model_name")??"").trim()||void 0,ke.base_url=String(Y.get("base_url")??"").trim()),ie&&(ke.api_key=ie),t.onUpdateLlmProfile(M,ke)}else t.onCreateLlmProfile({profile_name:String(Y.get("profile_name")??"").trim(),provider:U,model_name:String(Y.get("model_name")??"").trim()||null,base_url:String(Y.get("base_url")??"").trim(),api_key:ie||null,timeout_sec:me,max_daily_calls:xe,role:String(Y.get("role")??"standby")})})}const E=e.querySelector("#admin-wa-drawer-form");if(E){const _=E.querySelector("#adm-wa-profile");_==null||_.addEventListener("change",()=>{const R=Xi(_.value);for(const J of Et){const ae=E.querySelector(`input[name="${J.field}"]`);ae&&(ae.checked=R[J.field])}}),E.addEventListener("submit",R=>{R.preventDefault();const J=E.dataset.targetId??"";if(!J)return;const ae=new FormData(E),ne=String(ae.get("whatsapp_e164")??"").trim(),Y={recipient_role_profile:String(ae.get("recipient_role_profile")??"auto"),digest_daily_cash:ae.get("digest_daily_cash")==="on",digest_urgent_bills:ae.get("digest_urgent_bills")==="on",digest_weekly_cash:ae.get("digest_weekly_cash")==="on",digest_monthly_report:ae.get("digest_monthly_report")==="on"};ne?t.onBindAdminUserWa(J,ne,Y):t.onUpdateAdminUserWaPrefs(J,Y)})}const b=e.querySelector("#admin-alert-entity-select");b==null||b.addEventListener("change",()=>void t.onSelectAdminAlertEntity(b.value));const L=e.querySelector("#admin-alert-rules-form");L==null||L.addEventListener("submit",_=>{_.preventDefault();const R=L.dataset.entityId??"";if(!R)return;const J=new FormData(L),ae=En.map(ne=>{const Y=ne.rule_key,M=[];J.get(`ch_web_${Y}`)==="on"&&M.push("web"),J.get(`ch_wa_${Y}`)==="on"&&M.push("whatsapp"),M.length===0&&M.push("web");const K=J.get(`days_${Y}`),U=J.get(`pct_${Y}`);return{rule_key:Y,enabled:J.get(`enabled_${Y}`)==="on",schedule_wib:String(J.get(`schedule_${Y}`)??ne.schedule_wib),threshold_days:K!==null?Math.max(0,Number(K)):null,threshold_pct:U!==null?(B(String(U))??0).toFixed(2):null,channels:M}});t.onSaveAlertRules(R,ae)}),(G=e.querySelector("#btn-reload-bot-status"))==null||G.addEventListener("click",()=>void t.onReloadBotStatus()),(ee=e.querySelector("#btn-reload-scheduler"))==null||ee.addEventListener("click",()=>void t.onReloadScheduler());const v=e.querySelector("#admin-sched-dry-run");v==null||v.addEventListener("change",()=>t.onToggleSchedulerDryRun(v.checked)),e.querySelectorAll("[data-admin-sched-run]").forEach(_=>{_.addEventListener("click",()=>{const R=_.dataset.adminSchedRun;t.onRunSchedulerNow(R,a.adminSchedulerDryRun)})});const h=e.querySelector("#admin-scheduler-form");h==null||h.addEventListener("submit",_=>{_.preventDefault();const R=new FormData(h);t.onSaveScheduler({enabled:R.get("enabled")==="on",send_whatsapp_live:R.get("send_whatsapp_live")==="on",sync_interval_minutes:Math.max(15,Math.min(60,Number(R.get("sync_interval_minutes")??30))),weekly_enabled:R.get("weekly_enabled")==="on",weekly_day_of_week:Math.max(1,Math.min(7,Number(R.get("weekly_day_of_week")??1))),weekly_time_wib:String(R.get("weekly_time_wib")??"08:00"),monthly_enabled:R.get("monthly_enabled")==="on",monthly_day_of_month:Math.max(1,Math.min(28,Number(R.get("monthly_day_of_month")??1))),monthly_time_wib:String(R.get("monthly_time_wib")??"08:30")})})}const Ln='<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Tn(e){const a=e.drilldownOpen,t=e.drilldownLoading,n=e.drilldownData;let l='<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>';if(t)l=ze(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(n){const r=n.variance_bridge.map(d=>`
      <div class="kv-cell">
        <span>${s(d.label)}</span>
        <strong>${s(V(d.amount_idr))}</strong>
      </div>`).join(""),o=n.lines.map(d=>`
      <tr>
        <td style="white-space:nowrap;">${s(be(d.txn_date))}</td>
        <td>
          <strong>${s(d.doc_ref)}</strong>
          <div class="subline">${s(d.counterparty)} | ${s(d.description)}</div>
        </td>
        <td class="num">${s(V(d.amount_idr))}</td>
      </tr>`).join("");l=`
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong>Akun ${s(n.account_key)} (${s(n.group_codes.join(", "))})</strong>
        <span class="badge ${n.summary.reconciled?"is-ok":"is-danger"}">${n.summary.reconciled?"Rekonsiliasi Rp 0":`Selisih ${s(V(n.summary.reconciliation_diff_idr))}`}</span>
      </div>
      <div class="kv-mini">
        <div class="kv-cell"><span>Aktual Buku Besar</span><strong>${s(V(n.summary.ledger_actual_idr))}</strong></div>
        <div class="kv-cell"><span>Anggaran</span><strong>${s(V(n.summary.budget_idr))}</strong></div>
        <div class="kv-cell"><span>Selisih (BvA)</span><strong>${s(V(n.summary.variance_idr))}</strong></div>
        <div class="kv-cell"><span>Jumlah Jurnal</span><strong>${n.summary.line_count} baris</strong></div>
      </div>
      <div>
        <h3 style="margin:0 0 8px; font-size:0.86rem;">Jembatan Varians</h3>
        <div class="kv-mini">${r}</div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Tanggal</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th></tr></thead>
          <tbody>${o||'<tr><td colspan="3">Belum ada rincian jurnal untuk akun ini.</td></tr>'}</tbody>
        </table>
      </div>
    `}return`
    <div class="drawer-backdrop no-print ${a?"is-open":""}" id="drilldown-backdrop" aria-hidden="${!a}"></div>
    <aside
      class="drawer-panel no-print ${a?"is-open":""}"
      id="drilldown-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drilldown-title"
      aria-hidden="${!a}"
    >
      <div class="card-head" style="margin-bottom:4px;">
        <h2 id="drilldown-title">Penelusuran Varians (Drill-Down)</h2>
        <button type="button" class="btn" id="btn-close-drilldown">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:12px;">
        ${l}
      </div>
    </aside>
  `}function Ja(e,a,t){var n,l;e.querySelectorAll("[data-drilldown-key]").forEach(r=>{r.addEventListener("click",o=>{o.stopPropagation();const d=r.dataset.drilldownKey;d&&a&&a(d)})}),(n=e.querySelector("#btn-close-drilldown"))==null||n.addEventListener("click",()=>t==null?void 0:t()),(l=e.querySelector("#drilldown-backdrop"))==null||l.addEventListener("click",()=>t==null?void 0:t())}function vs(e,a,t){var b,L,v,h,A,x,F,T,$,O;const n=a.workspace;if(!n)return;const l=((b=a.lastRun)==null?void 0:b.report.checks)??n.report.checks??[],r=n.dependencies??[],o=((L=a.draft)==null?void 0:L.corrections)??[],d=n.adjustments??[],c=!!((v=a.session)!=null&&v.is_demo),m=Be(a,"edit"),u=Be(a,"approve"),g=Be(a,"run"),k=!c&&(m||g),p=a.draftDirty||!!a.conflict409||a.approvalSubmitting,y=((h=a.lastRun)==null?void 0:h.issues)??[],w=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(D=>D.revision===n.revision&&D.pdf===a.pdfPref&&D.ready))??null,P=l.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':l.map(D=>{const C=re(D.diff_idr,!D.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${s(D.label)}
                  ${D.period_id?`<div class="row-sub">${s(D.entity_id??"")} | ${s(D.period_id)}</div>`:""}
                </th>
                <td class="num">${s(V(D.left_idr))}</td>
                <td class="num">${s(V(D.right_idr))}</td>
                <td class="num ${C}">${s(V(D.diff_idr))}</td>
                <td><span class="badge ${D.passed?"is-ok":"is-danger"}">${D.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),S=r.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${r.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${r.map(D=>`<li><strong>${s(D.title)}</strong> (${s(D.cycle)} | ${s(D.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",E=y.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${y.map(D=>`<li>${s(D)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${E}
    ${S}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Rekonsiliasi Laporan</h2>
          <p class="subline">Pencocokan silang konsistensi angka antar 5 laporan keuangan sebelum penerbitan. Revisi draf: <strong>${n.revision}</strong>${w?` | Lulus: <strong>${s(w.id)}</strong>`:""}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <label class="cur-check" for="chk-allow-pdf" style="font-size:0.84rem; font-weight:600;">
            <input type="checkbox" id="chk-allow-pdf" ${a.pdfPref?"checked":""}>
            <span>Izinkan cetak PDF untuk edisi ini</span>
          </label>
          ${g?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
          ${w&&w.ready&&k?`<button type="button" class="btn btn-soft" id="btn-submit-pub-approval" ${p?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Penerbitan (Web & WA)"}</button>`:""}
          <button type="button" class="btn" id="btn-go-reporting">Buka Laporan Resmi</button>
        </div>
      </div>
      ${a.draftDirty?'<div class="feedback-banner is-warn">Simpan perubahan draf terlebih dahulu sebelum menjalankan rekonsiliasi laporan.</div>':""}
      <div class="table-scroll">
        <table aria-label="Rekonsiliasi silang 6 titik laporan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Titik Pemeriksaan</th>
              <th scope="col" class="num">Sisi Kiri (Rp)</th>
              <th scope="col" class="num">Sisi Kanan (Rp)</th>
              <th scope="col" class="num">Selisih (Delta)</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>${P}</tbody>
        </table>
      </div>
    </article>

    <div class="grid-2">
      <article class="card" style="margin-bottom:0;">
        <div class="card-head">
          <h2>Paket Koreksi Menunggu Pengesahan</h2>
          <span class="badge">${o.length} usulan</span>
        </div>
        ${o.length===0?'<p class="subline">Tidak ada usulan koreksi saldo yang menunggu pengesahan pada revisi ini.</p>':`<div class="table-scroll" style="margin-bottom:12px;">
                <table>
                  <thead><tr><th scope="col">Akun</th><th scope="col" class="num">Sumber</th><th scope="col" class="num">Usulan</th><th scope="col">Alasan</th></tr></thead>
                  <tbody>
                    ${o.map(D=>`<tr><td>${s(D.account)} (${s(D.party)})</td><td class="num">${s(V(D.source))}</td><td class="num">${s(V(D.value))}</td><td>${s(D.reason)}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${u?`<button type="button" class="btn btn-primary" id="btn-approve-corr" ${a.draftDirty||a.conflict409?"disabled":""}>Sahkan Paket Koreksi</button>`:""}
                ${k?`<button type="button" class="btn btn-soft" id="btn-submit-corr-approval" ${p?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Persetujuan (Web & WA)"}</button>`:""}
                ${!u&&!k?'<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>':""}
              </div>`}
      </article>

      <article class="card" style="margin-bottom:0;">
        <div class="card-head">
          <h2>Riwayat Koreksi Resmi Disahkan</h2>
          <span class="badge is-ok">${d.length} disahkan</span>
        </div>
        ${d.length===0?'<p class="subline">Belum ada koreksi saldo yang disahkan pada periode ini.</p>':`<div class="table-scroll">
                <table>
                  <thead><tr><th scope="col">Akun</th><th scope="col" class="num">Saldo Resmi</th><th scope="col">Pengesah</th></tr></thead>
                  <tbody>
                    ${d.map(D=>`<tr><td>${s(D.account)}</td><td class="num">${s(V(D.value))}</td><td>${s(D.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(A=e.querySelector("#chk-allow-pdf"))==null||A.addEventListener("change",D=>{t.onTogglePdf(D.target.checked)}),(x=e.querySelector("#btn-approve-corr"))==null||x.addEventListener("click",()=>void t.onApproveCorrections()),(F=e.querySelector("#btn-submit-corr-approval"))==null||F.addEventListener("click",()=>{t.onSubmitApproval("approve_correction",null)}),(T=e.querySelector("#btn-run-checks"))==null||T.addEventListener("click",()=>void t.onRunChecks()),($=e.querySelector("#btn-submit-pub-approval"))==null||$.addEventListener("click",()=>{w&&t.onSubmitApproval("publish_report",w.id)}),(O=e.querySelector("#btn-go-reporting"))==null||O.addEventListener("click",()=>t.onOpenReporting())}const nt={operational:"Operasional",variance:"Varians",policy:"Kebijakan Unit",event:"Kejadian Khusus"};function Cn(e){var m;const a=Be(e,"edit")&&!((m=e.session)!=null&&m.is_demo),t=e.entityNotesCollapsed,n=e.entityContextNotes,l=e.entityNoteEditingId?n.find(u=>u.note_id===e.entityNoteEditingId)??null:null,r=/^\d{4}-\d{2}$/.test(e.period)?e.period:"",o=t?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit",d=a?`
      <form class="entity-note-form" id="entity-note-form" data-editing-id="${s((l==null?void 0:l.note_id)??"")}" novalidate>
        <div class="entity-note-form-grid">
          <div class="field">
            <label for="en-note-type">Jenis Catatan</label>
            <select id="en-note-type" name="note_type">
              ${Object.keys(nt).map(u=>`<option value="${u}" ${((l==null?void 0:l.note_type)??"operational")===u?"selected":""}>${s(nt[u])}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="en-period-id">Periode (Kosongkan untuk semua periode)</label>
            <input id="en-period-id" name="period_id" type="text" placeholder="YYYY-MM" pattern="^[1-9]\\d{3}-(0[1-9]|1[0-2])$" value="${s(l?l.period_id??"":r)}">
          </div>
        </div>
        <div class="field" style="margin-top:10px;">
          <label for="en-content">Isi Catatan Konteks Unit</label>
          <textarea id="en-content" name="content" maxlength="2000" required placeholder="Contoh: Renovasi dapur pusat menyebabkan penutupan sementara 3 hari pada minggu kedua.">${s((l==null?void 0:l.content)??"")}</textarea>
        </div>
        <div class="entity-note-form-actions">
          ${l?'<button type="button" class="btn" id="btn-cancel-entity-note">Batal Ubah</button>':""}
          <button type="submit" class="btn btn-primary" id="btn-submit-entity-note" ${e.entityNotesSaving?"disabled":""}>${e.entityNotesSaving?"Menyimpan...":l?"Simpan Perubahan":"Tambah Catatan Unit"}</button>
        </div>
      </form>
    `:'<p class="subline" style="margin:0 0 12px;">Mode baca saja. Catatan konteks operasional hanya dapat ditambah atau diubah oleh operator berwenang di luar Mode Demo.</p>',c=e.entityNotesLoading&&n.length===0?'<div class="skel-stack" aria-busy="true"><div class="skel skel-line w-85"></div><div class="skel skel-line w-65"></div></div>':e.entityNotesError?`<div class="feedback-banner is-error" role="alert"><span>${s(e.entityNotesError)}</span><button type="button" class="btn" id="btn-reload-entity-notes">Muat Ulang</button></div>`:n.length===0?'<div class="state-box"><p>Belum ada catatan konteks unit aktif untuk entitas dan periode ini.</p></div>':`<div class="entity-notes-list">
            ${n.map(u=>`
                  <div class="entity-note-item" data-entity-note-id="${s(u.note_id)}">
                    <div class="entity-note-item-head">
                      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                        <span class="badge is-accent">${s(nt[u.note_type]??u.note_type)}</span>
                        <span class="badge tabular">${u.period_id?s(u.period_id):"Semua Periode"}</span>
                        ${u.is_active?"":'<span class="badge is-warn">Nonaktif</span>'}
                      </div>
                      ${a?`<div class="entity-note-item-actions">
                              <button type="button" class="btn" data-edit-entity-note="${s(u.note_id)}">Ubah</button>
                              <button type="button" class="btn admin-btn-danger" data-delete-entity-note="${s(u.note_id)}">Hapus</button>
                            </div>`:""}
                    </div>
                    <p class="entity-note-content">${s(u.content)}</p>
                    <p class="subline" style="margin:4px 0 0; font-size:0.74rem;">Diperbarui oleh ${s(u.updated_by)}</p>
                  </div>
                `).join("")}
          </div>`;return`
    <article class="card entity-notes-card no-print ${t?"is-collapsed":""}" id="card-entity-notes" style="margin-top:16px;" aria-labelledby="entity-notes-title">
      <div class="card-head">
        <div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
            <h2 id="entity-notes-title">Catatan Konteks Unit (Lapis 2)</h2>
            <span class="badge tabular">${n.length} catatan</span>
          </div>
          <p class="subline">Catatan operasional dan kejadian khusus untuk memperkaya konteks analisis Fiannce.</p>
        </div>
        <button
          type="button"
          class="btn collapse-chevron-btn"
          id="btn-toggle-entity-notes"
          aria-expanded="${!t}"
          aria-controls="entity-notes-body"
          aria-label="${o}"
          title="${o}"
        >
          ${Ln}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="entity-notes-body" aria-hidden="${t}">
        <div class="collapse-panel-inner">
          ${d}
          ${c}
        </div>
      </div>
    </article>
  `}function Mn(e,a,t){var l,r,o;(l=e.querySelector("#btn-toggle-entity-notes"))==null||l.addEventListener("click",()=>{const d=!a.entityNotesCollapsed;t.onToggleEntityNotes?t.onToggleEntityNotes(d):(a.entityNotesCollapsed=d,Dn(d))}),(r=e.querySelector("#btn-reload-entity-notes"))==null||r.addEventListener("click",()=>{var d;(d=t.onReloadEntityNotes)==null||d.call(t)}),(o=e.querySelector("#btn-cancel-entity-note"))==null||o.addEventListener("click",()=>{var d;(d=t.onStartEditEntityNote)==null||d.call(t,null)}),e.querySelectorAll("[data-edit-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var m;const c=d.dataset.editEntityNote??null;(m=t.onStartEditEntityNote)==null||m.call(t,c)})}),e.querySelectorAll("[data-delete-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var m;const c=d.dataset.deleteEntityNote;c&&((m=t.onDeleteEntityNote)==null||m.call(t,c))})});const n=e.querySelector("#entity-note-form");n==null||n.addEventListener("submit",d=>{var y,w;d.preventDefault();const c=new FormData(n),m=String(c.get("content")??"").trim();if(!m)return;const u=String(c.get("note_type")??"operational"),g=String(c.get("period_id")??"").trim(),k=g||null,p=n.dataset.editingId??"";p?(y=t.onUpdateEntityNote)==null||y.call(t,p,{note_type:u,period_id:k,content:m}):(w=t.onCreateEntityNote)==null||w.call(t,{note_type:u,period_id:k,content:m,is_active:!0})})}function Dn(e){const a=document.getElementById("card-entity-notes"),t=document.getElementById("btn-toggle-entity-notes"),n=document.getElementById("entity-notes-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const l=e?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit";return t.setAttribute("aria-label",l),t.setAttribute("title",l),!0}function Ue(e,a){const t=document.getElementById("analyst-entity-notes-slot");return t?(t.innerHTML=Cn(e),Mn(t,e,a),!0):!1}const ys=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"}],hs={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function Na(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(l=>l.key===e);return n!=null&&n.label?n.label:hs[e]??e}function ks(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function $s(e){if(!e||!e.is_open)return"";const a=Math.min(100,Math.max(0,Math.round((Number(e.progress_ratio)||0)*100))),t=be(e.as_of);return`
    <div class="open-period-banner" id="analyst-open-period-banner" role="status">
      <div class="open-period-banner-main">
        <div class="open-period-banner-title">
          <span class="badge is-warn">Sementara (${s(e.mode)})</span>
          <span>Periode Belum Tutup Buku s.d. ${s(t)}</span>
        </div>
        <p class="open-period-banner-sub">${s(e.message||"Aktual berjalan dibandingkan secara adil dengan target pro-rata. Terbitan resmi terkunci hingga tutup buku.")}</p>
      </div>
      <div class="open-period-progress" aria-label="Progres hari periode berjalan">
        <div class="open-period-progress-meta">
          <span>${s(e.mode)} Berjalan</span>
          <span>${e.elapsed_days}/${e.total_days} hari (${a}%)</span>
        </div>
        <div class="open-period-bar">
          <div class="open-period-bar-fill" style="width:${a}%;"></div>
        </div>
      </div>
    </div>
  `}function _s(e,a,t,n,l="prorata"){const r=new Map(e.columns.map(m=>[m.key,m])),o=(m,u)=>{var g;return((g=r.get(m))==null?void 0:g.is_versus)??u},d=!!(n!=null&&n.is_open&&l==="prorata"),c=n!=null&&n.is_open?` (${n.mode})`:"";return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_budget",label:"Anggaran Pro-Rata",isVersus:!1},{key:"prorata_bva",label:"BvA Pro-Rata",isVersus:!0},{key:"prorata_bva_pct",label:"BvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"bva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"budget",label:"Anggaran",isVersus:o("budget",!1)},{key:"delta",label:"BvA",isVersus:o("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:o("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_forecast",label:"Prakiraan Pro-Rata",isVersus:!1},{key:"prorata_fva",label:"FvA Pro-Rata",isVersus:!0},{key:"prorata_fva_pct",label:"FvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"fva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:o("forecast",!1)},{key:"fva",label:"FvA",isVersus:o("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:o("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior",label:t,isVersus:o("prior",!1)},{key:"period_delta",label:"Delta",isVersus:o("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:o("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:o("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:o("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:o("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:o("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:o("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:o("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:o("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:o("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:o("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:o("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:o("fof_pct",!0),isPct:!0}]}function Rn(e,a,t){var m;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const u=e.period_ids,g=u.map(p=>`<th scope="col" class="num">${s(p)}</th>`).join(""),k=e.rows.map(p=>{var b,L,v;const y=a.analystDrawerOpen&&p.key===a.selectedRowKey,w=!!((L=(b=n==null?void 0:n.row_notes)==null?void 0:b[e.key])!=null&&L[p.key]),P=u.map((h,A)=>{var x;return`<td class="num">${s(ue(((x=p.series)==null?void 0:x[A])??null,p.unit))}</td>`}).join(""),S=((v=p.fof_series)==null?void 0:v[0])??null,E=re(S,!0,Je(p));return`
          <tr class="${y?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${s(p.key)}">
                <span class="row-btn-main">
                  <span>${s(p.label)}</span>
                  <span class="row-sub">${s(p.key)}${w?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${P}
            <td class="num ${E}">${s(ue(S,p.unit,!0))}</td>
          </tr>
        `}).join("");return`
      <div class="table-scroll">
        <table aria-label="Tabel Proyeksi Kas 6 Bulan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${g}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>${k}</tbody>
        </table>
      </div>
    `}const l=(m=a.workspace)==null?void 0:m.report.period_progress,r=!!(l!=null&&l.is_open),o=_s(e,a.comparator,t,l,a.openPeriodBasis),d=e.key==="Pajak",c=e.rows.map(u=>{var S,E;const g=a.analystDrawerOpen&&u.key===a.selectedRowKey,k=!!((E=(S=n==null?void 0:n.row_notes)==null?void 0:S[e.key])!=null&&E[u.key]),p=Je(u),y=u.key.endsWith("-NI")||u.key.endsWith("-GP")||u.key.endsWith("-EBITDA")||u.key==="BS-TA"||u.key==="BS-TLE"||u.key==="CF-END"||u.key==="TX-TTC"||u.key==="consolidated_revenue",w=o.map(b=>{const L=u[b.key]??null;let v=u.unit;b.isPct&&(v=(b.pctUnitKey?u[b.pctUnitKey]:void 0)??(u.unit==="%"?"poin persentase":u.unit==="hari"?"hari":"%"));const h=re(L,b.isVersus,p),A=ue(L,v,b.isVersus);return`<td class="num ${h}">${s(A)}</td>`}).join(""),P=d?`<td>${u.filing_status?`<span class="badge">${s(u.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${y?"is-total ":""}${g?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${s(u.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${s(u.label)}</span>
                  <span class="row-sub">${s(u.key)}${k?" | Ada catatan":""}${r&&u.is_provisional_accrual?'<span class="provisional-tag">Estimasi Sementara</span>':""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
              ${e.key==="Laba_Rugi"||e.key==="Arus_Kas"?`<button type="button" class="btn" style="padding:2px 8px; font-size:0.72rem; min-height:24px;" data-drilldown-key="${s(u.key)}">Telusuri</button>`:""}
            </div>
          </th>
          ${w}
          ${P}
        </tr>
      `}).join("");return`
    <div class="table-scroll">
      <table aria-label="Tabel ${s(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${o.map(u=>`<th scope="col" class="num">${s(u.label)}</th>`).join("")}
            ${d?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>${c}</tbody>
      </table>
    </div>
  `}function Bn(e,a){var g,k;const t=a.workspace,n=a.draft;if(!t||!n)return"";const l=Be(a,"edit"),r=e.rows.find(p=>p.key===a.selectedRowKey)??e.rows[0]??null,o=(r==null?void 0:r.key)??"",d=o?((k=(g=n.row_notes)==null?void 0:g[e.key])==null?void 0:k[o])??"":"",c=t.ledger??[],m=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,c.length-1)),u=c[m]??null;return`
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <h2 id="analyst-drawer-title">${s((r==null?void 0:r.label)??"Inspektor Pos Akun")}</h2>
        ${r?`<span class="badge" style="margin-top:4px;">${s(r.key)}</span>`:""}
      </div>
      <button type="button" class="btn" id="btn-close-analyst-drawer">Tutup</button>
    </div>

    ${r?`<div class="kv-mini">
            <div class="kv-cell"><span>Aktual Periode</span><strong>${s(ue(r.value,r.unit))}</strong></div>
            <div class="kv-cell"><span>Anggaran</span><strong>${s(ue(r.budget??null,r.unit))}</strong></div>
          </div>
          <div class="field">
            <label for="inp-row-note">Catatan Akun (${s(r.key)})</label>
            <textarea id="inp-row-note" maxlength="600" placeholder="Catat penjelasan selisih atau bukti audit untuk pos ini..." ${l?"":"disabled"}>${s(d)}</textarea>
          </div>`:'<p class="subline">Pilih baris akun pada tabel untuk memeriksa rincian dan catatan.</p>'}

    <div style="border-top:1px solid var(--border-subtle); padding-top:14px;">
      <h3>Buku Besar Sumber vs Koreksi Resmi</h3>
      ${c.length===0?'<p class="subline">Tidak ada baris buku besar terpetakan pada cakupan ini.</p>':`<div class="field" style="margin-bottom:10px;">
              <label for="sel-ledger-row">Akun dan Pihak Lawan</label>
              <select id="sel-ledger-row">
                ${c.map((p,y)=>`<option value="${y}" ${y===m?"selected":""}>${s(p.label)} (${s(p.account)} | ${s(p.party)})</option>`).join("")}
              </select>
            </div>
            ${u?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${s(V(u.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${s(V(u.effective))}</strong></div>
                  </div>
                  ${l?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${s(u.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((p,y)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${s(p.account)}: <strong>${s(V(p.value))}</strong></span>
                    ${l?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${y}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function In(e,a,t,n){var m,u,g,k,p;const l=a.rows.find(y=>y.key===t.selectedRowKey)??a.rows[0]??null,r=(l==null?void 0:l.key)??"",o=((m=t.workspace)==null?void 0:m.ledger)??[],d=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,o.length-1)),c=o[d]??null;(u=e.querySelector("#btn-close-analyst-drawer"))==null||u.addEventListener("click",()=>n.onCloseAnalystDrawer()),(g=e.querySelector("#inp-row-note"))==null||g.addEventListener("input",y=>{r&&n.onUpdateRowNote(a.key,r,y.target.value)}),(k=e.querySelector("#sel-ledger-row"))==null||k.addEventListener("change",y=>{n.onSelectLedgerIdx(Number(y.target.value))}),(p=e.querySelector("#form-propose-corr"))==null||p.addEventListener("submit",y=>{var E,b,L;if(y.preventDefault(),!c)return;const w=(((E=e.querySelector("#corr-val"))==null?void 0:E.value)??"").trim(),P=(((b=e.querySelector("#corr-reason"))==null?void 0:b.value)??"").trim(),S=(((L=e.querySelector("#corr-evidence"))==null?void 0:L.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(w)||!P||!S||n.onAddCorrection({account:c.account,party:c.party,source:c.source,effective:c.effective,value:w,reason:P,evidence:S})}),e.querySelectorAll("[data-del-corr]").forEach(y=>{y.addEventListener("click",()=>n.onRemoveCorrection(Number(y.dataset.delCorr??0)))})}function ya(e,a,t=!0){const n=document.getElementById("analyst-drawer"),l=document.getElementById("analyst-drawer-backdrop");if(!n||!l)return!1;const r=e.workspace,o=(r==null?void 0:r.report.sections.find(d=>d.key===e.analystSubTab))??(r==null?void 0:r.report.sections[0]);return t&&o&&(n.innerHTML=Bn(o,e),In(n,o,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),l.classList.toggle("is-open",e.analystDrawerOpen),l.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(d=>{const c=d.closest("tr");if(c){const m=e.analystDrawerOpen&&d.dataset.selectRow===e.selectedRowKey;c.classList.toggle("is-selected",m)}}),!0}function Fn(e){const a=document.getElementById("card-close-checklist"),t=document.getElementById("btn-toggle-close-checklist"),n=document.getElementById("close-checklist-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const l=e?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return t.setAttribute("aria-label",l),t.setAttribute("title",l),!0}function jn(e,a){e.classList.remove(a),e.offsetWidth,e.classList.add(a)}function vt(e,a){var c,m;const t=document.getElementById("analyst-table-stage"),n=e.workspace;if(!t||!n)return!1;const l=n.report.sections.find(u=>u.key===e.analystSubTab)??n.report.sections[0];if(!l)return!1;const r=((c=n.report.comparison)==null?void 0:c.flow_prior_label)??"Periode Lalu";document.querySelectorAll("[data-cmp]").forEach(u=>{u.setAttribute("aria-pressed",String(u.dataset.cmp===e.comparator))});const o=document.getElementById("open-period-basis-wrap");if(o){const u=!!((m=n.report.period_progress)!=null&&m.is_open)&&(e.comparator==="BvA"||e.comparator==="FvA");o.style.display=u?"":"none"}document.querySelectorAll("[data-open-basis]").forEach(u=>{u.setAttribute("aria-pressed",String(u.dataset.openBasis===e.openPeriodBasis))}),t.innerHTML=Rn(l,e,r),jn(t,"is-table-swap"),t.querySelectorAll("[data-select-row]").forEach(u=>{u.addEventListener("click",()=>{const g=u.dataset.selectRow;g&&a.onSelectRow(g)})}),Ja(t,a.onOpenDrilldown,a.onCloseDrilldown);const d=document.querySelector('[data-cmp][aria-pressed="true"]');return d&&typeof d.scrollIntoView=="function"&&d.scrollIntoView({inline:"nearest",block:"nearest"}),!0}const ws={net_revenue:"Pendapatan Bersih",variable_cost:"Biaya Variabel (HPP)",fixed_operating_cost:"Beban Operasional Tetap",linear_trend:"Tren Linier",ets_damped:"Pemulusan Eksponensial",holt_winters:"Holt-Winters",moving_average:"Rata-rata Bergerak",base:"Dasar",upside:"Optimistis",downside:"Konservatif",matched:"Cocok (Rp 0)",mismatch:"Selisih",fnb_hospitality:"Kuliner & Perhotelan",retail_trading:"Perdagangan Ritel",services_b2b:"Jasa B2B",logistics_distribution:"Logistik & Distribusi",property_leasing:"Properti & Sewa",manufacturing_light:"Manufaktur Ringan",agriculture_processing:"Agribisnis & Olahan",digital_commerce:"Niaga Digital",healthcare_clinic:"Kesehatan & Klinik",other_sector:"Sektor Lainnya"};function xs(e,a,t,n,l){if(e===null||e==="")return"n.a.";const r=ws[e];if(r)return r;const o=n[2]==="Satuan",d=o?l[2]??"":"";if(/\(Rp\)/i.test(a)||o&&d==="Rp"&&t>=3)return V(e);if(/\(%\)|poin persentase/i.test(a))return oe(e);const u=/\(hari\)/i.test(a);if(u||o&&d==="hari"&&t>=3){const g=B(e);if(g!==null){const k=g.toFixed(1).replace(".",",");return u?`${k} hari`:k}}if(a==="R2"){const g=B(e);if(g!==null)return g.toFixed(4).replace(".",",")}return e}function Kn(e,a,t,n=!1){var x,F,T,$,O,D;const l=a.workspace,r=a.draft;if(!l||!r)return;const o=Be(a,"edit");if(n&&jn(e,"is-tab-swap"),a.analystSubTab==="Pemeriksaan"){vs(e,a,t);return}const d=l.report.sections.find(C=>C.key===a.analystSubTab)??l.report.sections[0];if(!d){e.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const c=((x=l.report.comparison)==null?void 0:x.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),m=((F=l.report.comparison)==null?void 0:F.flow_prior_label)??"Periode Lalu",u=d.columns.some(C=>C.key==="fof"),g=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:c},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...u?[{key:"FoF",label:"FoF"}]:[]],k=d.key!=="Proyeksi_Kas"&&d.key!=="Ringkasan_Grup",p=ks((T=r.findings)==null?void 0:T[d.key]),y=p.filter(C=>C.selected).length,w=d.rows.filter(C=>C.value!==null&&C.value!=="n.a.").map(C=>({key:C.key,label:`${C.label} (${ue(C.value,C.unit)})`})),P=a.analyzingFindings||a.analyzingAllFindings,S=l.report.period_progress,E=!!(S!=null&&S.is_open),b=l.report.reporting_scope==="pnl_cash_only"&&(d.key==="Neraca"||d.key==="Pajak"),L=!b&&k&&E&&(a.comparator==="BvA"||a.comparator==="FvA"),v=b?`<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${l.report.parent_entity_name?` (${s(l.report.parent_entity_name)})`:""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${d.key==="Neraca"?"Neraca":"estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`:Rn(d,a,m);e.innerHTML=`
    ${$s(S)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${s(d.title)}</h2>
          <p class="subline">${b?"Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas.":"Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${k&&!b?`<div class="analyst-cmp-controls">
                ${E?`<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${L?"":"display:none;"}">
                        <button type="button" class="seg-btn" data-open-basis="prorata" aria-pressed="${a.openPeriodBasis==="prorata"}">Pro-Rata Berjalan</button>
                        <button type="button" class="seg-btn" data-open-basis="full" aria-pressed="${a.openPeriodBasis==="full"}">Periode Penuh</button>
                      </div>`:""}
                <div class="seg-scroll-rail">
                  <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                    ${g.map(C=>`<button type="button" class="seg-btn" data-cmp="${C.key}" aria-pressed="${a.comparator===C.key}">${s(C.label)}</button>`).join("")}
                  </div>
                </div>
              </div>`:""}
      </div>
      <div id="analyst-table-stage" class="analyst-table-stage">
        ${v}
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kurasi 4 Kandidat Temuan (${s(d.title)})</h2>
          <p class="subline">Isi empat kandidat temuan lalu pilih 1 sampai 3 temuan yang akan diterbitkan ke Laporan Resmi Direksi.</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <span class="badge ${y>=1&&y<=3?"is-ok":"is-warn"}">${y} dari 4 dipilih</span>
          ${o?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${P?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${P?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${p.map((C,q)=>`
          <div class="cur-card ${C.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${q}" ${C.selected?"checked":""} ${o?"":"disabled"}>
                <span>Kandidat ${q+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${q+1}" data-cand-prio="${q}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${o?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(j=>`<option value="${j}" ${C.priority===j?"selected":""}>${j}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${q}">Topik</label>
              <input id="cand-topic-${q}" type="text" maxlength="60" data-cand-field="${q}:topic" value="${s(C.topic)}" placeholder="Judul singkat temuan" ${o?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${q}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${q}" maxlength="260" data-cand-field="${q}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${o?"":"disabled"}>${s(C.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${q}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${q}" maxlength="240" data-cand-field="${q}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${o?"":"disabled"}>${s(C.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${q}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${q}" type="text" maxlength="60" data-cand-field="${q}:pic_target" value="${s(C.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${o?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${q}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${q}" data-cand-ev="${q}" ${o?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${w.map(j=>`<option value="${s(j.key)}" ${C.evidence===j.key?"selected":""}>${s(j.label)}</option>`).join("")}
                </select>
              </div>
            </div>
          </div>
        `).join("")}
      </div>
    </article>

    <div class="drawer-backdrop ${a.analystDrawerOpen?"is-open":""}" id="analyst-drawer-backdrop" aria-hidden="${!a.analystDrawerOpen}"></div>
    <aside
      class="drawer-panel ${a.analystDrawerOpen?"is-open":""}"
      id="analyst-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="analyst-drawer-title"
      aria-hidden="${!a.analystDrawerOpen}"
    >
      ${Bn(d,a)}
    </aside>
  `,e.querySelectorAll("[data-cmp]").forEach(C=>{C.addEventListener("click",()=>t.onSelectComparator(C.dataset.cmp))}),e.querySelectorAll("[data-open-basis]").forEach(C=>{C.addEventListener("click",()=>{const q=C.dataset.openBasis;q&&(t.onSelectOpenPeriodBasis?t.onSelectOpenPeriodBasis(q):(a.openPeriodBasis=q,vt(a,t)))})}),Ja(e,t.onOpenDrilldown,t.onCloseDrilldown);const h=e.querySelector('[data-cmp][aria-pressed="true"]');h&&typeof h.scrollIntoView=="function"&&h.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-select-row]").forEach(C=>{C.addEventListener("click",()=>{const q=C.dataset.selectRow;q&&t.onSelectRow(q)})});const A=e.querySelector("#analyst-drawer");A&&In(A,d,a,t),($=e.querySelector("#analyst-drawer-backdrop"))==null||$.addEventListener("click",()=>t.onCloseAnalystDrawer()),(O=e.querySelector("#btn-analyze-section"))==null||O.addEventListener("click",()=>{t.onAnalyzeFindings(d.key)}),(D=e.querySelector("#btn-analyze-all"))==null||D.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),e.querySelectorAll("[data-cand-sel]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candSel??0),{selected:C.checked})})}),e.querySelectorAll("[data-cand-prio]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candPrio??0),{priority:C.value})})}),e.querySelectorAll("[data-cand-ev]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candEv??0),{evidence:C.value})})}),e.querySelectorAll("[data-cand-field]").forEach(C=>{C.addEventListener("input",()=>{const[q,j]=(C.dataset.candField??"").split(":");t.onUpdateCandidate(d.key,Number(q),{[j]:C.value})})})}function Ss(e,a){const t=document.getElementById("analyst-body-slot");if(!t||!e.workspace||!e.draft)return!1;document.querySelectorAll("[data-an-sub]").forEach(r=>{const o=r.dataset.anSub===e.analystSubTab;r.setAttribute("aria-selected",String(o)),o&&typeof r.scrollIntoView=="function"&&r.scrollIntoView({inline:"nearest",block:"nearest"})});const n=e.analystSubTab!=="Pemeriksaan",l=document.getElementById("btn-open-analyst-drawer");return l&&(l.style.display=n?"":"none"),Kn(t,e,a,!0),!0}function Es(e,a,t){var E,b,L,v,h,A;if(a.workLoading&&!a.workspace){e.innerHTML=Di();return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${s(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(E=e.querySelector("#btn-work-retry"))==null||E.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,l=a.draft;if(!n||!l){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const r=Be(a,"edit"),o=n.report.sections.some(x=>x.key==="Ringkasan_Grup"),d=!!(n.report.has_children&&!o),c=[...o?[{key:"Ringkasan_Grup",label:d?"Kontribusi Cabang":"Ringkasan Grup"}]:[],...ys,{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],m=a.analystSubTab!=="Pemeriksaan",u=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${s(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",g=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',k=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${n.revision}</span>
          ${g}
          ${n.report.reporting_scope==="pnl_cash_only"?'<span class="badge" id="badge-scope-pnl-cash">Cakupan: Laba Rugi dan Kas</span>':""}
          ${n.report.has_children?'<span class="badge is-accent" id="badge-unit-subconsol">Sub-Konsolidasi Unit</span>':""}
          ${a.draftDirty?'<span class="badge is-warn">Belum tersimpan</span>':'<span class="badge">Tersimpan</span>'}
          ${r?"":'<span class="badge">Mode Baca Saja</span>'}
        </div>
        <div class="analyst-toolbar-actions">
          ${r?`<button type="button" class="btn btn-primary" id="btn-save-draft" ${a.conflict409?"disabled":""}>Simpan Draf</button>`:""}
          <button type="button" class="btn" id="btn-open-analyst-drawer" style="${m?"":"display:none;"}">Inspeksi</button>
          <button type="button" class="btn" id="btn-reload-work">Muat Ulang</button>
        </div>
      </div>
    </div>
  `,p=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map(x=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${x.key}" aria-selected="${a.analystSubTab===x.key}">${s(x.label)}</button>`).join("")}
      </div>
    </div>
  `,y=(()=>{var O;const x=a.closeChecklist;if(!x||x.units.length===0)return"";const F=Be(a,"approve")&&!((O=a.session)!=null&&O.is_demo),T=a.closeChecklistCollapsed,$=T?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return`
      <article class="card close-checklist-card ${T?"is-collapsed":""}" id="card-close-checklist" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2>Daftar Periksa Tutup Buku (${s(x.period_id)})</h2>
            <p class="subline">Pantau kesiapan 4 tahap tutup buku seluruh unit sebelum konsolidasi grup.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="badge ${x.group_ready?"is-ok":"is-warn"}">${x.group_ready?"Siap Konsolidasi Grup":`Menunggu ${x.blocking_units.length} Unit`}</span>
            <button
              type="button"
              class="btn collapse-chevron-btn"
              id="btn-toggle-close-checklist"
              aria-expanded="${!T}"
              aria-controls="close-checklist-body"
              aria-label="${$}"
              title="${$}"
            >
              ${Ln}
            </button>
          </div>
        </div>
        <div class="collapse-panel-wrap" id="close-checklist-body" aria-hidden="${T}">
          <div class="collapse-panel-inner">
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Unit Bisnis</th>
                    <th>1. Unggah Aktual</th>
                    <th>2. Rekonsiliasi</th>
                    <th>3. Tinjau Analis</th>
                    <th>4. Siap Konsolidasi</th>
                  </tr>
                </thead>
                <tbody>
                  ${x.units.map(D=>`
                    <tr>
                      <td><strong>${s(D.entity_name)}</strong></td>
                      ${D.steps.map(C=>{const q=C.status==="done"?"is-ok":C.status==="blocked"?"is-danger":"is-warn",j=C.status==="done"?"Selesai":C.status==="blocked"?"Tertahan":"Menunggu";if(!C.is_auto&&F){const W=C.status==="done"?"pending":"done";return`<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${s(D.entity_id)}" data-close-step="${s(C.step_key)}" data-close-next="${W}"><span class="badge ${q}" style="border:none; padding:0;">${j}</span></button></td>`}return`<td><span class="badge ${q}">${j}</span></td>`}).join("")}
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </article>
    `})();e.innerHTML=`
    ${u}
    ${y}
    ${k}
    ${p}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    <div id="analyst-entity-notes-slot">${Cn(a)}</div>
    ${Tn(a)}
  `,(b=e.querySelector("#btn-toggle-close-checklist"))==null||b.addEventListener("click",()=>{const x=!a.closeChecklistCollapsed;t.onToggleCloseChecklist?t.onToggleCloseChecklist(x):(a.closeChecklistCollapsed=x,Fn(x))}),e.querySelectorAll("[data-close-ent]").forEach(x=>{x.addEventListener("click",()=>{const F=x.dataset.closeEnt,T=x.dataset.closeStep,$=x.dataset.closeNext;F&&T&&$&&t.onUpdateCloseStep&&t.onUpdateCloseStep(F,T,$)})}),(L=e.querySelector("#btn-save-draft"))==null||L.addEventListener("click",()=>void t.onSaveDraft()),(v=e.querySelector("#btn-reload-work"))==null||v.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(h=e.querySelector("#btn-reload-conflict"))==null||h.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(A=e.querySelector("#btn-open-analyst-drawer"))==null||A.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(x=>{x.addEventListener("click",()=>t.onSelectSubTab(x.dataset.anSub))});const w=e.querySelector("#analyst-entity-notes-slot");w&&Mn(w,a,t);const P=e.querySelector('[data-an-sub][aria-selected="true"]');P&&typeof P.scrollIntoView=="function"&&P.scrollIntoView({inline:"nearest",block:"nearest"});const S=e.querySelector("#analyst-body-slot");S&&(Kn(S,a,t,!1),Ja(e,t.onOpenDrilldown,t.onCloseDrilldown))}function Ea(e){return encodeURIComponent(JSON.stringify(e))}function As(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function Ps(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${s(e.badge)}</span>`:"",t=e.rows.map(n=>{const l=n.dot?`<span class="vf-tip-dot" style="background:${s(n.dot)};"></span>`:"",r=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
        <div class="vf-tip-row">
          <span class="vf-tip-lbl">${l}${s(n.label)}</span>
          <strong class="vf-tip-val ${r}">${s(n.value)}</strong>
        </div>
      `}).join("");return`
    <div class="vf-tip-head">
      <span class="vf-tip-title">${s(e.title)}</span>
      ${a}
    </div>
    <div class="vf-tip-rows">${t}</div>
  `}let Ce=null,Ht=!1;function Ls(){Ht||(Ht=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(Ce==null||Ce())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(Ce==null||Ce())}))}function At(e){Ls(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const l=t.querySelector(".vf-crosshair"),r=Array.from(t.querySelectorAll(".vf-chart-col"));if(r.length===0)return;let o=null;const d=()=>{t.classList.remove("has-hover"),r.forEach(u=>u.classList.remove("is-hovered")),l&&l.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),o=null,Ce===d&&(Ce=null)},c=(u,g)=>{const k=a.getBoundingClientRect(),p=u.getBoundingClientRect(),y=n.offsetWidth||220,w=n.offsetHeight||110,P=8,S=p.left+p.width/2-k.left,b=S>k.width*.56?S-y-14:S+14,L=Math.max(P,Math.min(k.width-y-P,b)),v=g!==void 0?g-k.top-w*.55:p.top-k.top+6,h=Math.max(P,Math.min(Math.max(P,k.height-w-P),v));n.style.left=`${Math.round(L)}px`,n.style.top=`${Math.round(h)}px`},m=(u,g)=>{const k=As(u.dataset.vfTip);if(k){if(Ce&&Ce!==d&&Ce(),Ce=d,o!==u){o=u,t.classList.add("has-hover"),r.forEach(y=>y.classList.toggle("is-hovered",y===u));const p=u.dataset.cx;l&&p&&(l.setAttribute("x1",p),l.setAttribute("x2",p),l.classList.add("is-visible")),n.innerHTML=Ps(k),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}c(u,g)}};r.forEach(u=>{u.addEventListener("pointerenter",g=>{m(u,g.pointerType==="mouse"?g.clientY:void 0)}),u.addEventListener("pointermove",g=>{g.pointerType==="mouse"&&m(u,g.clientY)}),u.addEventListener("focusin",()=>{m(u)}),u.addEventListener("click",()=>{m(u)})}),t.addEventListener("pointerleave",u=>{u.pointerType==="mouse"&&d()}),a.addEventListener("focusout",u=>{const g=u.relatedTarget;(!g||!a.contains(g))&&d()})})}function Ts(e){const a=B(e.floor14dIdr)??0,t=e.mode==="monthly"?(e.monthly??[]).slice(-12).map(v=>({shortLabel:v.month_label.split(" ")[0]||v.period_id.slice(5),fullLabel:v.month_label||v.period_id,balance:B(v.closing_balance)??0,inflow:B(v.cash_in)??0,outflow:B(v.cash_out)??0,net:B(v.net_cash)??0})):e.mode==="daily"?e.daily.slice(-21).map(v=>({shortLabel:v.date.slice(5),fullLabel:be(v.date),balance:B(v.closing_balance)??0,inflow:B(v.cash_in)??0,outflow:B(v.cash_out)??0,net:B(v.net_cash)??0})):e.weekly.slice(-16).map(v=>({shortLabel:v.week_end_date.slice(5),fullLabel:`${be(v.week_start_date)} s.d. ${be(v.week_end_date)}`,balance:B(v.closing_balance)??0,inflow:B(v.cash_in)??0,outflow:B(v.cash_out)??0,net:B(v.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),l=Math.max(a*1.15,...t.map(v=>v.balance),1)*1.08,r=780,o=215,d=68,c=20,m=18,u=34,g=r-d-c,k=o-m-u,p=g/t.length,y=Math.max(10,Math.min(34,Math.floor(p*.6))),w=m+k-a/l*k;let P=`<svg class="chart-svg" viewBox="0 0 ${r} ${o}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;P+=`
    <defs>
      <linearGradient id="vf-cf-bar-sel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#5266EB"/>
        <stop offset="100%" stop-color="#141D2E"/>
      </linearGradient>
      <linearGradient id="vf-cf-bar-std" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#64748B" stop-opacity="0.9"/>
        <stop offset="100%" stop-color="#94A3B8" stop-opacity="0.65"/>
      </linearGradient>
      <linearGradient id="vf-cf-bar-warn" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#D97706"/>
        <stop offset="100%" stop-color="#F59E0B" stop-opacity="0.8"/>
      </linearGradient>
    </defs>
  `;for(const v of[0,.5,1]){const h=m+k-v*k,A=Math.round(l*v/1e6);P+=`<line x1="${d}" y1="${h.toFixed(1)}" x2="${r-c}" y2="${h.toFixed(1)}" stroke="#E4E8F2"/>`,P+=`<text x="${d-8}" y="${(h+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${A} jt</text>`}P+=`<line class="vf-crosshair" x1="${d}" y1="${m}" x2="${d}" y2="${m+k}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((v,h)=>{const A=d+(h+.5)*p,x=d+h*p,F=Math.max(3,Math.max(0,v.balance)/l*k),T=m+k-F,$=h===n,O=v.balance<a,D=$?"url(#vf-cf-bar-sel)":O?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",C=v.balance-a,q=Ea({title:v.fullLabel,badge:O?"Di Bawah Batas":"Aman",badgeTone:O?"warn":"ok",rows:[{label:"Kas Masuk",value:V(v.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:V(v.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:V(v.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:V(C,!0),tone:C>=0?"pos":"neg"}]});P+=`<g class="vf-chart-col" data-cf-idx="${h}" data-chart-slot="${h}" data-cx="${A.toFixed(1)}" data-vf-tip="${q}" tabindex="0">`,P+=`<rect class="vf-hit-zone" x="${x.toFixed(1)}" y="${m}" width="${p.toFixed(1)}" height="${k}" fill="transparent"/>`,P+=`<rect class="vf-chart-bar" x="${(A-y/2).toFixed(1)}" y="${T.toFixed(1)}" width="${y}" height="${F.toFixed(1)}" rx="3.5" fill="${D}"/>`,(t.length<=14||h%2===0||h===t.length-1)&&(P+=`<text x="${A.toFixed(1)}" y="${o-10}" text-anchor="middle" font-size="10.5" font-weight="${$?"700":"500"}" fill="#1C1B29">${s(v.shortLabel)}</text>`),P+="</g>"}),a>0&&(P+=`<line x1="${d}" y1="${w.toFixed(1)}" x2="${r-c}" y2="${w.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,P+=`<text x="${r-c}" y="${Math.max(14,w-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),P+="</svg>";const S=t[n],E=S.balance-a,b=re(E,!0),L=(e.mode==="monthly"?t:t.slice(-8)).map(v=>`<tr><td>${s(v.fullLabel)}</td><td class="num">${V(v.inflow)}</td><td class="num">${V(v.outflow)}</td><td class="num">${V(v.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${P}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${s(S.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${V(S.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${V(S.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${V(S.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${b}">${V(E,!0)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${L}</tbody>
        </table>
      </div>
    </details>
  `}function Ha(e,a=0,t=!1){var se;const n=e.map((N,G)=>{const ee=B(N.value),_=N.kind??(G===0||G===e.length-1?"total":"delta");return{key:N.key,label:N.label,val:ee,kind:_}});if(n.map(N=>N.val).filter(N=>N!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let r=0;const o=n.map((N,G)=>{if(N.val===null)return{...N,idx:G,start:null,end:null};if(N.kind==="total")return r=N.val,{...N,idx:G,start:0,end:N.val};const ee=r,_=r+N.val;return r=_,{...N,idx:G,start:ee,end:_}}),d=[0];o.forEach(N=>{N.start!==null&&d.push(N.start),N.end!==null&&d.push(N.end)});const c=Math.max(...d),m=Math.min(...d),u=Math.max(c-m,1),g=t?.22:.16,k=c+u*g,p=m<0?m-u*g:0,y=Math.max(k-p,1),w=560,P=t?248:236,S=t?64:56,E=16,b=t?28:22,L=t?48:42,v=w-S-E,h=P-b-L,A=v/o.length,x=Math.min(54,Math.max(24,A*.56)),F=N=>b+(k-N)/y*h,T=F(0),$=t?"12.5":"10",O=t?"14.5":"10",D=t?"12.5":"10",C=Math.min(Math.max(0,a),o.length-1),q=((se=o[0])==null?void 0:se.val)??null;let j=`<svg class="chart-svg" viewBox="0 0 ${w} ${P}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const W=p<0?[k*.85,0,p*.85]:[k*.85,k*.425,0];for(const N of W){const G=F(N),ee=Math.abs(N)<.001;j+=`<line x1="${S}" y1="${G.toFixed(1)}" x2="${w-E}" y2="${G.toFixed(1)}" stroke="${ee?"#64748B":"#E2E8F0"}" stroke-width="${ee?"1.4":"1"}" ${ee?'stroke-dasharray="4 3"':""}/>`,j+=`<text x="${S-8}" y="${(G+4).toFixed(1)}" text-anchor="end" font-size="${$}" fill="#475569">${ee?"0":`${Math.round(N/1e6)} jt`}</text>`}for(let N=0;N<o.length-1;N++){const G=o[N],ee=o[N+1];if(G.end===null||ee.start===null)continue;const _=S+(N+.5)*A+x/2,R=S+(N+1.5)*A-x/2,J=F(G.end);j+=`<line class="wf-connector" x1="${_.toFixed(1)}" y1="${J.toFixed(1)}" x2="${R.toFixed(1)}" y2="${J.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(j+=`<line class="vf-crosshair" x1="${S}" y1="${b}" x2="${S}" y2="${b+h}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),o.forEach((N,G)=>{const ee=S+(G+.5)*A,_=S+G*A,R=ee-x/2,J=G===C;if(t)j+=`<g class="wf-bar" data-wf-idx="${G}" style="cursor:pointer;">`;else{const Y=N.val!==null&&q!==null&&Math.abs(q)>.01?Math.abs(N.val)/Math.abs(q)*100:null,M=Ea({title:N.label,badge:N.kind==="total"?"Total":"Dampak",badgeTone:N.kind==="total"?"accent":N.val!==null&&N.val<0?"danger":"ok",rows:[{label:"Nilai",value:V(N.val,N.kind==="delta"),tone:N.kind==="delta"&&N.val!==null?N.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:ua(Y)},{label:"Posisi Berjalan",value:V(N.end),dot:"#9CB4E8"}]});j+=`<g class="wf-bar vf-chart-col" data-wf-idx="${G}" data-chart-slot="${G}" data-cx="${ee.toFixed(1)}" data-vf-tip="${M}" tabindex="0">`,j+=`<rect class="vf-hit-zone" x="${_.toFixed(1)}" y="${b}" width="${A.toFixed(1)}" height="${h}" fill="transparent"/>`}if(N.val===null||N.start===null||N.end===null)j+=`<text x="${ee.toFixed(1)}" y="${(T-10).toFixed(1)}" text-anchor="middle" font-size="${D}" font-style="italic" fill="#475569">n.a.</text>`;else{const Y=F(Math.max(N.start,N.end)),M=F(Math.min(N.start,N.end)),K=N.kind==="delta"&&Math.abs(N.val)<.5,U=K?3:Math.max(4,M-Y),ie=K?Y-1.5:Y;let de=t?"#1E3A5F":"#141D2E";N.kind==="total"?de=G===0?t?"#1E3A5F":"#141D2E":N.val>=0?"#0F6B43":"#B42318":K?de="#64748B":de=N.val<0?"#B42318":"#0F6B43";const me=!t&&J;j+=`<rect class="${t?"":"vf-chart-bar"}" x="${R.toFixed(1)}" y="${ie.toFixed(1)}" width="${x.toFixed(1)}" height="${U.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${de}" stroke="${me?"#5266EB":"none"}" stroke-width="${me?"2.2":"0"}"/>`;const xe=Math.round(N.val/1e6),ke=N.kind==="delta"&&xe>0?`+${xe} jt`:`${xe} jt`,na=N.val>=0||N.kind==="delta"?Math.max(t?17:13,ie-(t?7:6)):Math.min(b+h+(t?16:12),ie+U+(t?15:12));j+=`<text class="${t?"wf-print-val":""}" x="${ee.toFixed(1)}" y="${na.toFixed(1)}" text-anchor="middle" font-size="${O}" font-weight="${t||J?"700":"600"}" fill="#0F172A">${s(ke)}</text>`}const ae=N.label.split(" "),ne=!t&&J?"700":t?"500":"400";ae.length>1&&N.label.length>10?(j+=`<text x="${ee.toFixed(1)}" y="${P-(t?24:20)}" text-anchor="middle" font-size="${D}" font-weight="${ne}" fill="#334155">${s(ae[0])}</text>`,j+=`<text x="${ee.toFixed(1)}" y="${P-8}" text-anchor="middle" font-size="${D}" font-weight="${ne}" fill="#334155">${s(ae.slice(1).join(" "))}</text>`):j+=`<text x="${ee.toFixed(1)}" y="${P-(t?14:12)}" text-anchor="middle" font-size="${D}" font-weight="${ne}" fill="#334155">${s(N.label)}</text>`,j+="</g>"}),j+="</svg>";const Z=o[C],te=Z.val!==null&&q!==null&&Math.abs(q)>.01?Math.abs(Z.val)/Math.abs(q)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?j:`<div class="chart-stage">${j}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${s(Z.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${s(V(Z.val,Z.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${s(ua(te))}</strong></span>
      <span>Posisi berjalan: <strong>${s(V(Z.end))}</strong></span>
    </div>
  `}function da(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const l=t==="pnl"?e.rev_jt:e.cfo_jt,r=t==="pnl"?e.ni_jt:e.conv_pct,o=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",d=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",c=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",m=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",u=Math.min(Math.max(0,a),e.labels.length-1),g=[...l,...t==="pnl"?r:[]].filter(C=>C!==null&&Number.isFinite(C)),k=Math.max(...g.map(C=>Math.abs(C)),1)*(n?1.28:1.15),p=n?540:480,y=n?225:215,w=n?18:44,P=16,S=n?30:22,E=n?30:34,b=p-w-P,L=y-S-E,v=b/e.labels.length,h=n?24:12,A=n?8:4;let x=`<svg class="chart-svg" viewBox="0 0 ${p} ${y}" role="img" aria-label="Grafik tren ${s(e.title_suffix)}">`;n||(x+=`
      <defs>
        <linearGradient id="vf-tr-pri-sel-${t}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5266EB"/>
          <stop offset="100%" stop-color="#141D2E"/>
        </linearGradient>
        <linearGradient id="vf-tr-pri-std-${t}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#64748B" stop-opacity="0.9"/>
          <stop offset="100%" stop-color="#94A3B8" stop-opacity="0.65"/>
        </linearGradient>
      </defs>
    `),x+=`<line x1="${w}" y1="${S+L}" x2="${p-P}" y2="${S+L}" stroke="#B6C5D8"/>`,n||(x+=`<line class="vf-crosshair" x1="${w}" y1="${S}" x2="${w}" y2="${S+L}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((C,q)=>{const j=w+(q+.5)*v,W=w+q*v,Z=l[q]??null,te=r[q]??null,se=q===u,N=j-h-A/2,G=j+A/2;if(n)x+=`<g data-trend-idx="${q}" style="cursor:pointer;">`;else{const ee=Z===null?"n.a.":`${Z.toFixed(1).replace(".",",")} jt`,_=te===null?"n.a.":t==="pnl"?`${te.toFixed(1).replace(".",",")} jt`:ua(te),R=Ea({title:C,badge:e.title_suffix,badgeTone:"accent",rows:[{label:o,value:ee,dot:"#5266EB"},{label:d,value:_,dot:"#9CB4E8"}]});x+=`<g class="vf-chart-col" data-trend-idx="${q}" data-chart-slot="${q}" data-cx="${j.toFixed(1)}" data-vf-tip="${R}" tabindex="0">`,x+=`<rect class="vf-hit-zone" x="${W.toFixed(1)}" y="${S}" width="${v.toFixed(1)}" height="${L}" fill="transparent"/>`}if(Z===null&&te===null)x+=`<text x="${j.toFixed(1)}" y="${(S+L/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(Z!==null){const ee=Math.abs(Z)<.001?2:Math.max(4,Math.abs(Z)/k*L),_=S+L-ee,R=n?"#1E3A5F":se?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(x+=`<rect class="${n?"":"vf-chart-bar"}" x="${N.toFixed(1)}" y="${_.toFixed(1)}" width="${h}" height="${ee.toFixed(1)}" rx="${n?"2":"3"}" fill="${R}"/>`,n){const J=Math.max(17,_-6);x+=`<text class="trend-print-val" x="${(N+h/2).toFixed(1)}" y="${J.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(Z)}</text>`}}if(te!==null){const ee=t==="pnl"?Math.abs(te)/k:Math.min(1,Math.abs(te)/100),_=Math.abs(te)<.001?2:Math.max(4,ee*L),R=S+L-_,J=n?"#2563EB":se?"#141D2E":"#9CB4E8";if(x+=`<rect class="${n?"":"vf-chart-bar"}" x="${G.toFixed(1)}" y="${R.toFixed(1)}" width="${h}" height="${_.toFixed(1)}" rx="${n?"2":"3"}" fill="${J}"/>`,n){const ae=Math.max(17,R-6),ne=t==="pnl"?`${Math.round(te)}`:`${Math.round(te)}%`;x+=`<text class="trend-print-val" x="${(G+h/2).toFixed(1)}" y="${ae.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${ne}</text>`}}}x+=`<text x="${j.toFixed(1)}" y="${y-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&se?"700":"500"}" fill="#0F172A">${s(C)}</text>`,x+="</g>"}),x+="</svg>";const F=l[u],T=r[u],$=F==null?'<span class="val-na">n.a.</span>':`<strong>${F.toFixed(1).replace(".",",")} jt</strong>`,O=T==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${T.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${ua(T)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${s(c)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${s(m)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?x:`<div class="chart-stage">${x}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${s(e.labels[u])}</strong></span>
      <span>${s(o)}: ${$}</span>
      <span>${s(d)}: ${O}</span>
    </div>
  `}function On(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const l=a.map(h=>B(h)),r=t.map(h=>B(h)),o=[...l,...r].filter(h=>h!==null);if(!o.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const d=Math.max(...o.map(h=>Math.abs(h)),1)*(n?1.24:1.15),c=640,m=n?228:210,u=n?68:64,g=18,k=n?28:22,p=n?36:34,y=c-u-g,w=m-k-p,P=y/e.length,S=Math.min(48,P*.52),E=n?"12.5":"10.5",b=n?"14.5":"10";let L=`<svg class="chart-svg" viewBox="0 0 ${c} ${m}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(L+=`
      <defs>
        <linearGradient id="vf-proj-bar-ok" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#5266EB"/>
          <stop offset="100%" stop-color="#141D2E"/>
        </linearGradient>
        <linearGradient id="vf-proj-bar-warn" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#D97706"/>
          <stop offset="100%" stop-color="#F59E0B"/>
        </linearGradient>
      </defs>
    `);for(const h of[0,.5,1]){const A=k+w-h*w;L+=`<line x1="${u}" y1="${A.toFixed(1)}" x2="${c-g}" y2="${A.toFixed(1)}" stroke="#D2DCE8"/>`,L+=`<text x="${u-8}" y="${(A+4).toFixed(1)}" text-anchor="end" font-size="${E}" fill="#475569">${Math.round(d*h/1e6)} jt</text>`}n||(L+=`<line class="vf-crosshair" x1="${u}" y1="${k}" x2="${u}" y2="${k+w}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((h,A)=>{const x=u+(A+.5)*P,F=u+A*P,T=l[A],$=r[A],O=T!==null&&$!==null&&T<$;if(!n){const D=T!==null&&$!==null?T-$:null,C=Ea({title:`Proyeksi ${h}`,badge:O?"Di Bawah Batas":"Aman",badgeTone:O?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:V(T),dot:O?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:V($),dot:"#B42318"},...D!==null?[{label:"Selisih Batas Aman",value:V(D,!0),tone:D>=0?"pos":"neg"}]:[]]});L+=`<g class="vf-chart-col" data-chart-slot="${A}" data-cx="${x.toFixed(1)}" data-vf-tip="${C}" tabindex="0">`,L+=`<rect class="vf-hit-zone" x="${F.toFixed(1)}" y="${k}" width="${P.toFixed(1)}" height="${w}" fill="transparent"/>`}if(T===null)L+=`<text x="${x.toFixed(1)}" y="${(k+w/2).toFixed(1)}" text-anchor="middle" font-size="${E}" font-style="italic" fill="#475569">n.a.</text>`;else{const D=Math.max(4,Math.max(0,T)/d*w),C=k+w-D,q=n?O?"#D97706":"#1E3A5F":O?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";L+=`<rect class="${n?"":"vf-chart-bar"}" x="${(x-S/2).toFixed(1)}" y="${C.toFixed(1)}" width="${S.toFixed(1)}" height="${D.toFixed(1)}" rx="${n?"2":"4"}" fill="${q}"/>`;const j=Math.max(n?17:12,C-(n?7:5));L+=`<text class="${n?"proj-print-val":""}" x="${x.toFixed(1)}" y="${j.toFixed(1)}" text-anchor="middle" font-size="${b}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(T/1e6)} jt</text>`}L+=`<text x="${x.toFixed(1)}" y="${m-10}" text-anchor="middle" font-size="${E}" fill="#475569">${s(h)}</text>`,n||(L+="</g>")});const v=r.find(h=>h!==null&&h>0);if(v){const h=k+w-v/d*w;L+=`<line x1="${u}" y1="${h.toFixed(1)}" x2="${c-g}" y2="${h.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return L+="</svg>",`<div class="chart-wrap">${n?L:`<div class="chart-stage">${L}</div>`}</div>`}function Gt(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),l=new Date(Date.UTC(2026,0,1)),r=new Date(Date.UTC(2026,11,31)),o=n<l?l:n>r?r:n,d=o.getUTCFullYear(),c=String(o.getUTCMonth()+1).padStart(2,"0"),m=String(o.getUTCDate()).padStart(2,"0");return`${d}-${c}-${m}`}function Un(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function qn(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=Un(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${s(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${s(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${s(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${s(V(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${s(be(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${s(be(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${s(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${s(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${s(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${s(be(e.paid_date))}</p>`:""}
  `}function yt(e){var o;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const l=((o=e.monPayables)==null?void 0:o.invoices)??[],r=l.find(d=>d.invoice_id===e.monSelectedInvoiceId)??l[0]??null;return n.innerHTML=qn(r),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(d=>{const c=d.closest("tr");if(c){const m=e.monDrawerOpen&&d.dataset.invId===(r==null?void 0:r.invoice_id);c.classList.toggle("is-selected",m)}}),!0}function Cs(e,a,t){var K,U,ie,de,me,xe,ke,Ie,na,Tt,Ct,Mt,Dt,Rt;if(a.monLoading&&!a.monOverview){e.innerHTML=Ri();return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${s(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(K=e.querySelector("#btn-mon-retry"))==null||K.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,l=a.monPayables;if(!n||!l){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(U=e.querySelector("#btn-mon-reload"))==null||U.addEventListener("click",()=>void t.onReload());return}const r=n.summary,o=l.summary,d=Ft(r.cash_band),c=B(r.liquid_cash_idr),m=B(r.cash_floor_14d_idr),u=B(r.buffer_above_floor_idr),g=B(r.peak_daily_burn_idr),k=B(r.period_cash_in_idr),p=B(r.period_cash_out_idr),y=B(r.period_net_cash_idr),w=B(o.total_open_idr),P=B(o.overdue_idr),S=B(o.due_7d_idr),E=B(o.paid_idr),b=c!==null&&m!==null&&m>0?(c-m)/m*100:null,L=re(b,!0,!0),v=b===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${L}">${s(oe(b,!0))}</span> ${b>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,h=w!==null&&c!==null&&c>0?w/c*100:null,A=P!==null&&w!==null?w>0?P/w*100:0:null,x=S!==null&&w!==null?w>0?S/w*100:0:null,F=m!==null&&c!==null&&c>0?m/c*100:null,T=k!==null&&p!==null&&p>0?k/p*100:null,$=p!==null&&k!==null&&k>0?p/k*100:null,O=y!==null&&k!==null&&k>0?y/k*100:null,D=g!==null&&m!==null&&m>0?g/m*100:null,C=(w??0)+(E??0),q=E!==null?C>0?E/C*100:0:null,j=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],W=[{key:"liquid_cash",title:`Total Kas Likuid (per ${be(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${d.text} (${ut(r.runway_days)})`,badgeClass:d.badgeClass,valueText:V(r.liquid_cash_idr),footHtml:v},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${o.total_open_count} faktur`,valueText:V(o.total_open_idr),footHtml:`${s(oe(h))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${o.overdue_count} faktur`,badgeClass:o.overdue_count>0?"is-danger":"is-ok",valueText:V(o.overdue_idr),footHtml:`${s(oe(A))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${o.due_7d_count} faktur`,badgeClass:o.due_7d_count>0?"is-warn":"",valueText:V(o.due_7d_idr),footHtml:`${s(oe(x))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:V(r.cash_floor_14d_idr),footHtml:`${s(oe(F))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(u??0)>=0?"Aman":"Defisit",badgeClass:(u??0)>=0?"is-ok":"is-danger",valueText:V(r.buffer_above_floor_idr),footHtml:v},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:V(r.period_cash_in_idr),footHtml:`${s(oe(T))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:V(r.period_cash_out_idr),footHtml:`${s(oe($))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(y??0)>=0?"Surplus":"Defisit",badgeClass:(y??0)>=0?"is-ok":"is-warn",valueText:V(r.period_net_cash_idr),footHtml:`${s(oe(O))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:V(r.peak_daily_burn_idr),footHtml:`${s(oe(D))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${o.paid_count} faktur`,badgeClass:"is-ok",valueText:V(o.paid_idr),footHtml:`${s(oe(q))} dari total tagihan`}],Z=xt(a.kpiSlots,"monitoring",W,j,4),te=mn("monitoring",W,Z),se=n.units.length>1?n.is_group?'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>':'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>':"",N=n.units.length>1?`${se}<div class="unit-pulse-strip" aria-label="${n.is_group?"Ringkasan likuiditas per unit bisnis":"Ringkasan likuiditas per cabang"}">${n.units.map(Q=>{const le=Ft(Q.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${s(Q.entity_name)}</span>
                  <span class="badge ${le.badgeClass}">${s(le.text)} (${s(ut(Q.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${s(V(Q.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${s(V(Q.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",G=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",_=[{id:"7d",label:"7 Hari",start:Gt(G,-6),end:G},{id:"30d",label:"30 Hari",start:Gt(G,-29),end:G},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(Q=>{const le=a.monStartDate===Q.start&&a.monEndDate===Q.end;return`<button type="button" class="seg-btn" data-date-preset="${Q.id}" data-start="${Q.start}" data-end="${Q.end}" aria-pressed="${le}">${s(Q.label)}</button>`}).join(""),R=a.monChartMode==="monthly"?"Tren Saldo Kas Bulanan":a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",J=a.monChartMode==="monthly"?"Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari.":a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",ae=Ts({mode:a.monChartMode,monthly:n.monthly_series??[],weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:r.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),ne=l.invoices,Y=ne.find(Q=>Q.invoice_id===a.monSelectedInvoiceId)??ne[0]??null,M=ne.length===0?`<div class="state-box">
          <p>Tidak ada faktur pemasok yang cocok dengan filter status atau kata kunci saat ini.</p>
          <button type="button" class="btn btn-primary" id="btn-reset-payables">Atur Ulang Filter Tagihan</button>
        </div>`:`<div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Pemasok dan Nomor Faktur</th>
                <th scope="col">Unit Bisnis</th>
                <th scope="col">Jatuh Tempo</th>
                <th scope="col">Status</th>
                <th scope="col" class="num">Nominal (Rp)</th>
              </tr>
            </thead>
            <tbody>
              ${ne.map(Q=>{const le=Un(Q.aging_bucket,Q.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(Y==null?void 0:Y.invoice_id)===Q.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${s(Q.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${s(Q.supplier_name)}</span>
                            <span class="row-sub">${s(Q.invoice_id)} | ${s(Q.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${s(Q.entity_name)}</td>
                      <td style="white-space:nowrap;">${s(be(Q.due_date))}</td>
                      <td><span class="badge ${le.cls}">${s(le.label)}</span></td>
                      <td class="num">${s(V(Q.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${s(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${N}

    ${te}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${s(R)}</h2>
          <p class="subline">${s(J)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-monthly" aria-pressed="${a.monChartMode==="monthly"}">Bulanan</button>
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${a.monChartMode==="weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${a.monChartMode==="daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${_}
        </div>
      </div>
      ${a.monDateError?`<div class="feedback-banner is-error" role="alert">${s(a.monDateError)}</div>`:""}
      <form class="filter-bar" id="form-date-range">
        <div class="field">
          <label for="mon-start">Tanggal Awal (2026)</label>
          <input id="mon-start" type="date" min="2026-01-01" max="2026-12-31" value="${s(a.monStartDate)}">
        </div>
        <div class="field">
          <label for="mon-end">Tanggal Akhir (2026)</label>
          <input id="mon-end" type="date" min="2026-01-01" max="2026-12-31" value="${s(a.monEndDate)}">
        </div>
        <button type="submit" class="btn btn-primary" ${a.monLoading?"disabled":""}>Terapkan</button>
      </form>
      ${ae}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Operasional Utang, Piutang, dan Rekonsiliasi Bank</h2>
          <p class="subline">Pantau arus kas keluar (AP), umur piutang kas masuk (AR), serta pencocokan rekening koran bank.</p>
        </div>
        <div class="seg-group" role="tablist" aria-label="Sub-tab operasional monitoring">
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${a.monOpsTab==="ap"}">Utang Usaha (${ne.length})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ar" aria-selected="${a.monOpsTab==="ar"}">Piutang AR (${((ie=a.monArAging)==null?void 0:ie.summary.open_count)??0})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="bank" aria-selected="${a.monOpsTab==="bank"}">Rekonsiliasi Bank (${((de=a.monBankRecon)==null?void 0:de.summary.total_lines)??0})</button>
        </div>
      </div>
      ${a.monOpsTab==="ap"?`<form class="filter-bar" id="form-payables-filter">
              <div class="field">
                <label for="flt-pay-status">Status Tagihan</label>
                <select id="flt-pay-status">
                  <option value="all" ${a.monStatusFilter==="all"?"selected":""}>Semua Status</option>
                  <option value="open" ${a.monStatusFilter==="open"?"selected":""}>Belum Dibayar</option>
                  <option value="overdue" ${a.monStatusFilter==="overdue"?"selected":""}>Lewat Tempo</option>
                  <option value="due_7d" ${a.monStatusFilter==="due_7d"?"selected":""}>Jatuh Tempo 7 Hari</option>
                  <option value="paid" ${a.monStatusFilter==="paid"?"selected":""}>Lunas</option>
                </select>
              </div>
              <div class="field" style="flex:1; min-width:190px;">
                <label for="flt-pay-search">Cari Pemasok atau Faktur</label>
                <input id="flt-pay-search" type="text" maxlength="100" value="${s(a.monSearch)}" placeholder="Nama pemasok, nomor faktur, atau uraian...">
              </div>
              <button type="submit" class="btn btn-primary" ${a.monLoading?"disabled":""}>Saring</button>
            </form>
            ${M}`:a.monOpsTab==="ar"?(()=>{const Q=a.monArAging;if(!Q)return Oe(4,5,"Memuat data umur Piutang Usaha...");const le=Q.summary.buckets.map(ce=>`
                  <div class="kv-cell">
                    <span>${s(ce.label)} (${ce.count})</span>
                    <strong>${s(V(ce.amount_idr))}</strong>
                  </div>`).join(""),ve=Q.invoices.map(ce=>`
                  <tr>
                    <td><strong>${s(ce.customer_name)}</strong><div class="subline">${s(ce.invoice_id)}</div></td>
                    <td>${s(ce.entity_name)}</td>
                    <td style="white-space:nowrap;">${s(be(ce.due_date))}</td>
                    <td><span class="badge ${ce.days_overdue>30?"is-danger":ce.days_overdue>0?"is-warn":"is-ok"}">${s(ce.aging_label)}</span></td>
                    <td class="num">${s(V(ce.outstanding_idr))}</td>
                  </tr>`).join("");return`
                  <div class="kv-mini" style="margin-bottom:14px;">${le}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${ve||'<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>'}</tbody>
                    </table>
                  </div>`})():(()=>{var Aa;const Q=a.monBankRecon,le=a.companyId===a.entityId,ve=!!((Aa=a.session)!=null&&Aa.is_demo),ce=Q?`<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${s(V(Q.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${Q.summary.bank_balance_idr?s(V(Q.summary.bank_balance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${Q.summary.variance_idr?s(V(Q.summary.variance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${Q.summary.matched_count} / ${Q.summary.unmatched_count}</strong></div>
                     </div>`:"",Le=!le&&!ve?`<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
                       <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:flex-end;">
                         <div class="field">
                           <label for="sel-bank-fmt">Format Mutasi</label>
                           <select id="sel-bank-fmt">
                             <option value="auto">Deteksi Otomatis (CSV / MT940)</option>
                             <option value="csv">CSV Bank Lokal</option>
                             <option value="mt940">SWIFT MT940</option>
                           </select>
                         </div>
                         <button type="submit" class="btn btn-primary">Impor &amp; Cocokkan Otomatis</button>
                       </div>
                       <textarea id="txt-bank-statement" rows="3" placeholder="Tempel isi CSV (tanggal,credit,debit,referensi,uraian,saldo) atau blok MT940 (:61: / :86:)..." style="width:100%; border-radius:12px; padding:10px; border:1px solid var(--border); font-family:monospace; font-size:0.8rem;"></textarea>
                     </form>`:`<p class="subline" style="margin-bottom:12px;">${le?"Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank.":"Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`,ye=((Q==null?void 0:Q.lines)??[]).map(we=>`
                  <tr>
                    <td style="white-space:nowrap;">${s(be(we.txn_date))}</td>
                    <td><span class="badge ${we.direction==="credit"?"is-ok":"is-warn"}">${we.direction==="credit"?"Masuk (AR)":"Keluar (AP)"}</span></td>
                    <td><strong>${s(we.reference||"-")}</strong><div class="subline">${s(we.counterparty||"-")}</div></td>
                    <td class="num">${s(V(we.amount_idr))}</td>
                    <td><span class="badge ${we.match_status==="unmatched"?"is-warn":"is-ok"}">${we.match_status==="confirmed"?"Terkonfirmasi":we.match_status==="auto_matched"?`Cocok (${we.target_ref})`:"Perlu Tinjauan"}</span></td>
                    <td>${!ve&&we.match_status!=="confirmed"?`<button type="button" class="btn" data-bank-confirm="${s(we.id)}" data-bank-ref="${s(we.target_ref||we.reference||"MANUAL")}">Konfirmasi</button>`:`<span class="subline">${s(we.matched_by||"-")}</span>`}</td>
                  </tr>`).join("");return`
                  ${ce}
                  ${Le}
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Tanggal</th><th>Arah</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th><th>Status</th><th>Aksi</th></tr>
                      </thead>
                      <tbody>${ye||'<tr><td colspan="6">Belum ada baris mutasi bank diimpor untuk cakupan ini.</td></tr>'}</tbody>
                    </table>
                  </div>`})()}
    </article>

    ${(()=>{var ce,Le;const Q=((ce=a.monInvoiceDrafts)==null?void 0:ce.drafts)??[];if(Q.length===0)return"";const le=((Le=a.monInvoiceDrafts)==null?void 0:Le.pending_count)??0,ve=!!(a.session&&a.session.scopes.some(ye=>ye.company_id===a.companyId&&(ye.entity_id===a.entityId||ye.entity_id==="*")&&ye.permissions.includes("approve")));return`
    <article class="card" id="card-wa-ocr-drafts">
      <div class="card-head">
        <div>
          <h2>Antrean Draf Faktur WhatsApp (OCR)</h2>
          <p class="subline">Faktur tempo dari bot WhatsApp yang menunggu persetujuan masuk ke daftar tagihan resmi.</p>
        </div>
        <span class="badge ${le>0?"is-warn":"is-ok"}">${le} menunggu tinjauan</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Nomor &amp; Pemasok</th>
              <th>Unit</th>
              <th>Jatuh Tempo</th>
              <th class="num">Nominal</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${Q.map(ye=>{const Aa=ye.status==="approved"?'<span class="badge is-ok">Disetujui</span>':ye.status==="rejected"?'<span class="badge is-danger">Ditolak</span>':'<span class="badge is-warn">Menunggu</span>',we=ye.status==="pending_review"&&ve?`<div style="display:flex; gap:6px; flex-wrap:wrap;">
                         <button type="button" class="btn btn-primary" data-wa-draft-approve="${s(ye.id)}">Setujui</button>
                         <button type="button" class="btn" data-wa-draft-reject="${s(ye.id)}">Tolak</button>
                       </div>`:`<span class="subline">${s(ye.reviewed_by||"Selesai")}</span>`;return`
                  <tr>
                    <td>
                      <strong>${s(ye.invoice_number)}</strong>
                      <div class="subline">${s(ye.supplier_name)} (${s(ye.item_name)})</div>
                    </td>
                    <td>${s(ye.entity_name)}</td>
                    <td style="white-space:nowrap;">${s(be(ye.due_date))}</td>
                    <td class="num">${s(V(ye.amount_idr))}</td>
                    <td>${Aa}</td>
                    <td>${we}</td>
                  </tr>
                `}).join("")}
          </tbody>
        </table>
      </div>
    </article>`})()}

    <div class="drawer-backdrop ${a.monDrawerOpen?"is-open":""}" id="mon-drawer-backdrop" aria-hidden="${!a.monDrawerOpen}"></div>
    <aside
      class="drawer-panel ${a.monDrawerOpen?"is-open":""}"
      id="mon-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mon-drawer-title"
      aria-hidden="${!a.monDrawerOpen}"
    >
      <div class="card-head" style="margin-bottom:4px;">
        <h2 id="mon-drawer-title">Rincian Faktur Pemasok</h2>
        <button type="button" class="btn" id="btn-close-mon-drawer">Tutup</button>
      </div>
      <div id="mon-drawer-body" style="display:flex; flex-direction:column; gap:12px;">
        ${qn(Y)}
      </div>
    </aside>
  `,bn({root:e,scopeKey:"monitoring",catalog:W,defaultKeys:j,activeKeys:Z,onChangeSlots:t.onChangeKpiSlots}),(me=e.querySelector("#btn-mon-retry-inline"))==null||me.addEventListener("click",()=>void t.onReload()),(xe=e.querySelector("#btn-cf-monthly"))==null||xe.addEventListener("click",()=>void t.onChartModeChange("monthly")),(ke=e.querySelector("#btn-cf-weekly"))==null||ke.addEventListener("click",()=>void t.onChartModeChange("weekly")),(Ie=e.querySelector("#btn-cf-daily"))==null||Ie.addEventListener("click",()=>void t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(Q=>{Q.addEventListener("click",()=>{t.onSelectChartIdx(Number(Q.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(Q=>{Q.addEventListener("click",()=>{const le=Q.dataset.start||"2026-01-01",ve=Q.dataset.end||"2026-12-31";t.onDateRangeChange(le,ve)})}),(na=e.querySelector("#form-date-range"))==null||na.addEventListener("submit",Q=>{var ce,Le;Q.preventDefault();const le=((ce=e.querySelector("#mon-start"))==null?void 0:ce.value)||"2026-01-01",ve=((Le=e.querySelector("#mon-end"))==null?void 0:Le.value)||"2026-12-31";if(le>ve){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(le,ve)}),(Tt=e.querySelector("#form-payables-filter"))==null||Tt.addEventListener("submit",Q=>{var ce,Le;Q.preventDefault();const le=((ce=e.querySelector("#flt-pay-status"))==null?void 0:ce.value)??"all",ve=((Le=e.querySelector("#flt-pay-search"))==null?void 0:Le.value.trim())??"";t.onFilterPayables(le,ve)}),(Ct=e.querySelector("#btn-reset-payables"))==null||Ct.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(Q=>{Q.addEventListener("click",()=>{const le=Q.dataset.invId;le&&t.onSelectInvoice(le)})}),(Mt=e.querySelector("#btn-close-mon-drawer"))==null||Mt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(Dt=e.querySelector("#mon-drawer-backdrop"))==null||Dt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),e.querySelectorAll("[data-wa-draft-approve]").forEach(Q=>{Q.addEventListener("click",()=>{const le=Q.dataset.waDraftApprove;le&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(le,"approve","Disetujui melalui Monitoring Harian.")})}),e.querySelectorAll("[data-wa-draft-reject]").forEach(Q=>{Q.addEventListener("click",()=>{const le=Q.dataset.waDraftReject;le&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(le,"reject","Ditolak oleh operator keuangan.")})}),e.querySelectorAll("[data-mon-ops-tab]").forEach(Q=>{Q.addEventListener("click",()=>{const le=Q.dataset.monOpsTab;le&&t.onSelectMonOpsTab&&t.onSelectMonOpsTab(le)})}),(Rt=e.querySelector("#form-bank-import"))==null||Rt.addEventListener("submit",Q=>{var ce,Le;Q.preventDefault();const le=((ce=e.querySelector("#sel-bank-fmt"))==null?void 0:ce.value)??"auto",ve=((Le=e.querySelector("#txt-bank-statement"))==null?void 0:Le.value.trim())??"";ve&&t.onImportBankStatement&&t.onImportBankStatement(ve,le)}),e.querySelectorAll("[data-bank-confirm]").forEach(Q=>{Q.addEventListener("click",()=>{const le=Q.dataset.bankConfirm,ve=Q.dataset.bankRef||"MANUAL";le&&t.onConfirmBankMatch&&t.onConfirmBankMatch(le,"confirmed",ve)})}),At(e)}function Ms(e,a,t){var w,P,S,E,b,L,v;if(a.workLoading&&!a.workspace){e.innerHTML=ze(4,"Memuat Simulasi What-If dan menyiapkan dasar aktual terbaru.");return}if(a.workError&&!a.workspace){e.innerHTML=`
      <article class="card">
        <div class="state-box" role="alert">
          <p>${s(a.workError)}</p>
          ${t.onReloadWorkspace?'<button type="button" class="btn btn-primary" id="btn-sim-retry">Coba Muat Ulang</button>':""}
        </div>
      </article>
    `,(w=e.querySelector("#btn-sim-retry"))==null||w.addEventListener("click",()=>{var h;(h=t.onReloadWorkspace)==null||h.call(t)});return}const n=a.workspace;if(!n){e.innerHTML=`
      <article class="card">
        <div class="state-box">
          <p>Data dasar periode aktif belum dimuat untuk menjalankan Simulasi What-If.</p>
          ${t.onReloadWorkspace?'<button type="button" class="btn btn-primary" id="btn-sim-retry">Muat Data Dasar</button>':""}
        </div>
      </article>
    `,(P=e.querySelector("#btn-sim-retry"))==null||P.addEventListener("click",()=>{var h;(h=t.onReloadWorkspace)==null||h.call(t)});return}const l=!!((S=a.session)!=null&&S.is_demo),r=a.simLoading||l,o=l?'<div class="feedback-banner is-info" role="status">Mode Demo baca-saja: perhitungan simulasi interaktif memerlukan akun operator.</div>':"",d=n.report.simulation_inputs,c=(d==null?void 0:d.kind)==="portfolio",m=((E=a.draft)==null?void 0:E.simulation)??{},u=(b=d==null?void 0:d.scopes)!=null&&b.length?d.scopes:[a.period],g=String(m.scope??(d==null?void 0:d.default_scope)??u[0]),k=c?(()=>{var $;const h=d,A=String(m.talangan_idr??"0"),x=Number(m.omzet_top_pct??-5),F=Number(m.efisiensi_opex_pct??3),T=Number(m.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${h.recipient?`Penerima talangan: <strong>${s(h.recipient)}</strong> | `:""}
            ${($=h.contributors)!=null&&$.length?`Kontributor omzet utama: <strong>${s(h.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${u.map(O=>`<option value="${s(O)}" ${O===g?"selected":""}>${s(O)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${s(A)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${x}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${F}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${T}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-portfolio" ${r?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const h=Number(m.harga_pct??0),A=Number(m.volume_pct??0),x=Number(m.hpp_pct??0),F=Number(m.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${u.map(T=>`<option value="${s(T)}" ${T===g?"selected":""}>${s(T)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${h}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${A}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${x}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${F}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-unit" ${r?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),p=a.simResult;let y='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(p){const h=(p.projection_scopes??[]).map(T=>`<th scope="col" class="num">${s(T)}</th>`).join(""),A=p.rows.some(T=>!!T.status),x=p.rows.map(T=>{const $=Je(T),O=re(T.delta,!0,$),D=re(T.delta_pct,!0,$),C=T.delta_pct_unit??"%",q=(p.projection_scopes??[]).map((j,W)=>{var Z;return`<td class="num">${s(ue(((Z=T.projections)==null?void 0:Z[W])??null,T.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${s(T.label)}</th>
            <td class="num">${s(ue(T.baseline,T.unit))}</td>
            <td class="num">${s(ue(T.adjusted,T.unit))}</td>
            <td class="num ${O}">${s(ue(T.delta,T.unit,!0))}</td>
            <td class="num ${D}">${s(ue(T.delta_pct??null,C,!0))}</td>
            ${q}
            ${A?`<td><span class="badge ${T.status==="AMAN"?"is-ok":"is-warn"}">${s(T.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let F="";if(p.sensitivity){const T=p.sensitivity;F=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${T.volume_pct.map($=>`<th scope="col" class="num">Vol ${$>0?`+${$}`:$}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${T.harga_pct.map(($,O)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${$>0?`+${$}`:$}%</th>
                    ${(T.net_income_idr[O]??[]).map(D=>`<td class="num">${s(V(D))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(p.portfolio_sensitivity){const T=p.portfolio_sensitivity;F=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${T.efisiensi_opex_pct.map($=>`<th scope="col" class="num">Opex -${$}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${T.omzet_top_pct.map(($,O)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${$>0?`+${$}`:$}%</th>
                    ${(T.net_income_idr[O]??[]).map(D=>`<td class="num">${s(V(D))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}y=`
      <div class="table-scroll">
        <table aria-label="${c?"Dampak simulasi portofolio":"Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${s(p.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${h}
              ${A?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${x}</tbody>
        </table>
      </div>
      ${F}
    `}e.innerHTML=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${c?"Simulasi Portofolio Grup":"Simulasi What-If Unit Bisnis"}</h2>
          <p class="subline">Hasil perhitungan berlabel Simulasi dan terisolasi sepenuhnya dari buku besar resmi maupun Laporan Direksi.</p>
        </div>
        <span class="badge is-sim">Simulasi</span>
      </div>
      ${o}
      ${a.simError?`<div class="feedback-banner is-error" role="alert">${s(a.simError)}</div>`:""}
      ${k}
      ${y}
    </article>
  `,c?(L=e.querySelector("#form-sim-portfolio"))==null||L.addEventListener("submit",h=>{var x,F,T,$,O;if(h.preventDefault(),r)return;const A={scope:((x=e.querySelector("#sim-scope"))==null?void 0:x.value)??g,talangan_idr:(((F=e.querySelector("#sim-talangan"))==null?void 0:F.value)??"0").trim()||"0",omzet_top_pct:Number(((T=e.querySelector("#sim-omzet-top"))==null?void 0:T.value)??0),efisiensi_opex_pct:Number((($=e.querySelector("#sim-eff-opex"))==null?void 0:$.value)??0),lantai_hari:Number(((O=e.querySelector("#sim-lantai"))==null?void 0:O.value)??14)};t.onRunSimulation(A)}):(v=e.querySelector("#form-sim-unit"))==null||v.addEventListener("submit",h=>{var x,F,T,$,O;if(h.preventDefault(),r)return;const A={scope:((x=e.querySelector("#sim-scope"))==null?void 0:x.value)??g,harga_pct:Number(((F=e.querySelector("#sim-harga"))==null?void 0:F.value)??0),volume_pct:Number(((T=e.querySelector("#sim-volume"))==null?void 0:T.value)??0),hpp_pct:Number((($=e.querySelector("#sim-hpp"))==null?void 0:$.value)??0),opex_pct:Number(((O=e.querySelector("#sim-opex"))==null?void 0:O.value)??0)};t.onRunSimulation(A)})}const Nn=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Ds=[2025,2026,2027,2028],zt='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',Rs='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',ht={base:"Dasar",upside:"Optimis",downside:"Konservatif"},Bs=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],Is=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function Fs(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?Bs:Is}const js={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},google_sheets_live:{title:"Google Sheets Privat (Live)",desc:"Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account."},local_folder_sync:{title:"Folder Sinkronisasi Lokal",desc:"Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function ge(e){const a=B(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function kt(e){const a=B(e);return a===null?"0":String(Math.round(a/1e6))}function Ks(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function Qe(e,a){return ht[e]?ht[e]:a||e}function Hn(e,a,t){var w,P,S,E,b,L,v,h,A,x,F,T,$,O,D,C,q,j,W,Z,te,se,N,G,ee,_,R,J;const n=e.scored_drivers??t,l=new Map((n??[]).map(ae=>[ae.key,ae])),r=(ae,ne)=>{const Y=B(ae);return Y===null?ne:Y},o=a.revenue_growth_pct??((w=l.get("revenue_growth_pct"))==null?void 0:w.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",d=a.variable_cost_ratio??e.drivers.variable_cost_ratio,c=d!=null?(r(d,.4)*100).toFixed(1):"40.0",m=a.cogs_ratio_pct??((P=l.get("cogs_ratio_pct"))==null?void 0:P.value)??e.drivers.cogs_ratio_pct??c,u=a.opex_change_pct??((S=l.get("opex_change_pct"))==null?void 0:S.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",g=r(a.ar_days??e.drivers.ar_days,18),k=r(a.ap_days??e.drivers.ap_days,24),p=String(Math.round(g-k)),y=a.working_capital_days??((E=l.get("working_capital_days"))==null?void 0:E.value)??e.drivers.working_capital_days??p;return[{key:"revenue_growth_pct",label:((b=l.get("revenue_growth_pct"))==null?void 0:b.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(r(o,0)).toFixed(1),min:((L=l.get("revenue_growth_pct"))==null?void 0:L.min)??-30,max:((v=l.get("revenue_growth_pct"))==null?void 0:v.max)??50,step:((h=l.get("revenue_growth_pct"))==null?void 0:h.step)??.5,impact_score:((A=l.get("revenue_growth_pct"))==null?void 0:A.impact_score)??35,rationale:((x=l.get("revenue_growth_pct"))==null?void 0:x.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((F=l.get("cogs_ratio_pct"))==null?void 0:F.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(r(m,40)).toFixed(1),min:((T=l.get("cogs_ratio_pct"))==null?void 0:T.min)??10,max:(($=l.get("cogs_ratio_pct"))==null?void 0:$.max)??85,step:((O=l.get("cogs_ratio_pct"))==null?void 0:O.step)??.5,impact_score:((D=l.get("cogs_ratio_pct"))==null?void 0:D.impact_score)??25,rationale:((C=l.get("cogs_ratio_pct"))==null?void 0:C.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((q=l.get("opex_change_pct"))==null?void 0:q.label)??"Perubahan Beban Operasional",unit:"%",value:Number(r(u,2)).toFixed(1),min:((j=l.get("opex_change_pct"))==null?void 0:j.min)??-20,max:((W=l.get("opex_change_pct"))==null?void 0:W.max)??30,step:((Z=l.get("opex_change_pct"))==null?void 0:Z.step)??.5,impact_score:((te=l.get("opex_change_pct"))==null?void 0:te.impact_score)??20,rationale:((se=l.get("opex_change_pct"))==null?void 0:se.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((N=l.get("working_capital_days"))==null?void 0:N.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(r(y,-6))),min:((G=l.get("working_capital_days"))==null?void 0:G.min)??-30,max:((ee=l.get("working_capital_days"))==null?void 0:ee.max)??60,step:((_=l.get("working_capital_days"))==null?void 0:_.step)??1,impact_score:((R=l.get("working_capital_days"))==null?void 0:R.impact_score)??20,rationale:((J=l.get("working_capital_days"))==null?void 0:J.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function Os(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),l=p=>n.reduce((y,w)=>y+(B(p(w))??0),0).toFixed(2),r=n.some(p=>B(p.budget_revenue_idr)!==null),o=l(p=>p.revenue_idr),d=l(p=>p.net_income_idr),c=r?l(p=>p.budget_revenue_idr):null,m=r?l(p=>p.budget_net_income_idr):null,u=c!==null?((B(o)??0)-(B(c)??0)).toFixed(2):null,g=m!==null?((B(d)??0)-(B(m)??0)).toFixed(2):null,k=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(p=>p.period_id),is_locked_actual:n.length>0&&n.every(p=>p.is_locked_actual),revenue_idr:o,cogs_idr:l(p=>p.cogs_idr),gross_profit_idr:l(p=>p.gross_profit_idr),opex_idr:l(p=>p.opex_idr),ebitda_idr:l(p=>p.ebitda_idr),tax_idr:l(p=>p.tax_idr),net_income_idr:d,ending_cash_idr:(k==null?void 0:k.ending_cash_idr)??"0.00",budget_revenue_idr:c,budget_net_income_idr:m,variance_revenue_idr:u,variance_net_income_idr:g})}return a}function Us(e,a){var F,T;if(!e.length)return"";const t=720,n=242,l=58,r=16,o=28,d=34,c=t-l-r,m=n-o-d,u=c/e.length,g=e.map($=>(B($.revenue_idr)??0)/1e6),k=e.map($=>(B($.ending_cash_idr)??0)/1e6),p=(B((F=e[e.length-1])==null?void 0:F.cash_floor_14d_idr)??0)/1e6,y=Math.max(...g,...k,p,50)*1.18,w=$=>o+m-Math.max(0,$)/y*m,P=o+m,S=a?0:e.filter($=>$.is_locked_actual).length,E=l+S*u;let b=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;b+=`
    <defs>
      <linearGradient id="vf-plan-bar-locked" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#64748B" stop-opacity="0.88"/>
        <stop offset="100%" stop-color="#94A3B8" stop-opacity="0.52"/>
      </linearGradient>
      <linearGradient id="vf-plan-bar-active" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#5266EB" stop-opacity="0.96"/>
        <stop offset="100%" stop-color="#141D2E" stop-opacity="0.88"/>
      </linearGradient>
      <linearGradient id="vf-plan-cash-area" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#5266EB" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#5266EB" stop-opacity="0.00"/>
      </linearGradient>
    </defs>
  `,S>0&&(b+=`<rect x="${l}" y="${o}" width="${(E-l).toFixed(1)}" height="${m}" fill="#F2F4FB" rx="4"/>`,b+=`<text x="${(l+(E-l)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),S<e.length&&(b+=`<rect x="${E.toFixed(1)}" y="${o}" width="${(t-r-E).toFixed(1)}" height="${m}" fill="#F8FAFF" rx="4"/>`,b+=`<text x="${(E+(t-r-E)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const $ of[0,.5,1]){const O=y*$,D=w(O);b+=`<line x1="${l}" y1="${D.toFixed(1)}" x2="${t-r}" y2="${D.toFixed(1)}" stroke="#E4E8F2"/>`,b+=`<text x="${l-8}" y="${(D+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(O)} jt</text>`}S>0&&S<e.length&&(b+=`<line x1="${E.toFixed(1)}" y1="${o}" x2="${E.toFixed(1)}" y2="${P}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const L=l+.5*u,v=l+(e.length-.5)*u,h=k.map(($,O)=>`${O===0?"M":"L"}${(l+(O+.5)*u).toFixed(1)} ${w($).toFixed(1)}`).join(" "),A=`${h} L${v.toFixed(1)} ${P.toFixed(1)} L${L.toFixed(1)} ${P.toFixed(1)} Z`;if(b+=`<path d="${A}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,b+=`<line class="vf-crosshair" x1="${L.toFixed(1)}" y1="${o}" x2="${L.toFixed(1)}" y2="${P}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,p>0){const $=w(p);b+=`<line x1="${l}" y1="${$.toFixed(1)}" x2="${t-r}" y2="${$.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}b+=`<path d="${h}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const x=Math.min(28,u*.54);return e.forEach(($,O)=>{const D=l+(O+.5)*u,C=l+O*u,q=w(g[O]),j=Math.max(3,P-q),W=w(k[O]),Z=!a&&$.is_locked_actual,te=Nn[($.month_no-1)%12]??$.period_id.slice(5),se=$.period_id.slice(0,4),N=B($.cash_buffer_idr)??0,G=Ea({title:`${te} ${se}`,badge:Z?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:Z?"ok":"accent",rows:[{label:"Pendapatan",value:V($.revenue_idr),dot:Z?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:V($.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:V($.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:V($.cash_buffer_idr,!0),tone:N>=0?"pos":"neg"}]});b+=`<g class="vf-chart-col" data-chart-slot="${O}" data-cx="${D.toFixed(1)}" data-vf-tip="${G}" tabindex="0">`,b+=`<rect class="vf-hit-zone" x="${C.toFixed(1)}" y="${o}" width="${u.toFixed(1)}" height="${m}" fill="transparent"/>`,b+=`<rect class="vf-chart-bar" x="${(D-x/2).toFixed(1)}" y="${q.toFixed(1)}" width="${x.toFixed(1)}" height="${j.toFixed(1)}" rx="4" fill="url(#${Z?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,b+=`<circle class="vf-dot-halo" cx="${D.toFixed(1)}" cy="${W.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,b+=`<circle class="vf-dot-core" cx="${D.toFixed(1)}" cy="${W.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,b+=`<text x="${D.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${Z?"500":"700"}" fill="#1C1B29">${s(te)}</text>`,b+="</g>"}),b+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${s(V(((T=e[e.length-1])==null?void 0:T.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${b}</div></div>
  `}function qs(e,a,t){const n=a.summary,l=B(n.annual_revenue_idr),r=B(n.annual_net_income_idr),o=B(n.ending_cash_idr),d=B(n.cash_floor_14d_idr),c=B(n.annual_ebitda_idr),m=B(t.summary.annual_revenue_idr),u=B(t.summary.annual_net_income_idr),g=a.scenario_key==="base",k=!g&&l!==null&&m&&Math.abs(m)>.01?(l-m)/Math.abs(m)*100:null,p=!g&&r!==null&&u&&Math.abs(u)>.01?(r-u)/Math.abs(u)*100:null,y=o!==null&&d!==null&&d>0?(o-d)/d*100:null,w=c!==null&&l&&Math.abs(l)>.01?c/Math.abs(l)*100:null,P=B(n.budget_revenue_idr)??(a.months.some(x=>B(x.budget_revenue_idr)!==null)?a.months.reduce((x,F)=>x+(B(F.budget_revenue_idr)??0),0):null),S=B(n.fvb_revenue_pct)??(l!==null&&P!==null&&Math.abs(P)>.01?(l-P)/Math.abs(P)*100:null),E=Ks(n.cash_status),b=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${Qe(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${Qe(a.scenario_key,a.scenario_name)})`,L=e.planMode==="forecast"&&S!==null?`Prakiraan vs Anggaran (FvB) <span class="${re(S,!0)}">${s(oe(S,!0))}</span>`:!g&&k!==null?`Selisih vs Skenario Dasar <span class="${re(k,!0)}">${s(oe(k,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,v=!g&&p!==null?`Selisih vs Dasar <span class="${re(p,!0)}">${s(oe(p,!0))}</span>`:`Margin bersih ${s(oe(n.net_margin_pct))}`,h=y===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${re(y,!0)}">${s(oe(y,!0))}</span> ${y>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,A=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:S===null?"Belum Ada Anggaran":S>=0?"Di Atas Target":"Di Bawah Target",badgeCls:S===null?"":S>=0?"is-ok":"is-warn",val:S===null?"n.a.":oe(S,!0),valCls:re(S,!0),foot:S===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:V(n.annual_ebitda_idr),valCls:"",foot:`${s(oe(w))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${s(b)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${s(V(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${L}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${s(oe(n.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${v}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${s(V(n.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${e.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${E.cls}">${s(E.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${h}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${s(V(n.ending_cash_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">${s(A.title)}</span>
              <span class="badge kpi-compact-badge ${A.badgeCls}">${s(A.badge)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${A.foot}</div>
          </div>
          <div class="kpi-num kpi-compact-val ${A.valCls}">${s(A.val)}</div>
        </div>
      </div>
    </div>
  `}function Ns(e,a,t,n){const l=e.planMode==="budget",r=e.planMode==="forecast"&&e.planCadence==="quarterly",o=t&&!n&&!r,d=!!e.planCollapsedGroups.rev,c=!!e.planCollapsedGroups.cost;if(r){const b=Os(a),L=B(a.summary.annual_revenue_idr),v=b.some($=>B($.budget_revenue_idr)!==null)?b.reduce(($,O)=>$+(B(O.budget_revenue_idr)??0),0):null,h=L!==null&&v!==null&&Math.abs(v)>.01?(L-v)/Math.abs(v)*100:null,A=B(a.summary.annual_net_income_idr),x=b.some($=>B($.budget_net_income_idr)!==null)?b.reduce(($,O)=>$+(B(O.budget_net_income_idr)??0),0):null,F=A!==null&&x!==null&&Math.abs(x)>.01?(A-x)/Math.abs(x)*100:null,T=[{label:"Pendapatan Usaha",values:b.map($=>ge($.revenue_idr)),total:ge(a.summary.annual_revenue_idr),fvbPct:h,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:b.map($=>ge($.cogs_idr)),total:ge(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:b.map($=>ge($.gross_profit_idr)),total:ge(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:b.map($=>ge($.opex_idr)),total:ge(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:b.map($=>ge($.ebitda_idr)),total:ge(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:b.map($=>ge($.tax_idr)),total:ge(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:b.map($=>ge($.net_income_idr)),total:ge(a.summary.annual_net_income_idr),fvbPct:F,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:b.map($=>ge($.ending_cash_idr)),total:ge(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${b.map($=>`<th scope="col" class="num ${$.is_locked_actual?"col-locked":"col-edit"}">${$.is_locked_actual?`${zt} `:""}${s($.label??$.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${T.map($=>`
              <tr class="${$.cls??""}">
                <th scope="row" class="sticky-col">${s($.label)}</th>
                ${$.values.map((O,D)=>{var C;return`<td class="num ${(C=b[D])!=null&&C.is_locked_actual?"col-locked":""}">${s(O)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${s($.total)}</td>
                <td class="num ${re($.fvbPct,!0,$.higherBetter??!0)}">${s(oe($.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const m=a.months,u=!l&&m.some(b=>B(b.budget_revenue_idr)!==null),g=u?m.reduce((b,L)=>b+(B(L.budget_revenue_idr)??0),0):null,k=B(a.summary.annual_revenue_idr),p=k!==null&&g!==null&&Math.abs(g)>.01?(k-g)/Math.abs(g)*100:null,y=u?m.reduce((b,L)=>b+(B(L.budget_net_income_idr)??0),0):null,w=B(a.summary.annual_net_income_idr),P=w!==null&&y!==null&&Math.abs(y)>.01?(w-y)/Math.abs(y)*100:null,S=(b,L,v,h,A,x)=>{const F=m.map(T=>{var q;const $=!l&&T.is_locked_actual,O=(q=e.planDraftOverrides[T.period_id])==null?void 0:q[L],D=O??v(T);return $||!o?`<td class="num ${$?"col-locked":""}">${s(ge(D))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${O!=null?"is-modified":""}"
              value="${s(kt(D))}"
              step="1"
              data-plan-period="${s(T.period_id)}"
              data-plan-field="${s(L)}"
              aria-label="${s(`${b} ${T.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${x?"is-child-hidden":""}" data-plan-child="${s(A)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${s(b)}</th>
        ${F}
        <td class="num" style="font-weight:700;">${s(ge(h))}</td>
        ${l?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},E=(b,L,v,h,A,x)=>{const F=x?`<button type="button" class="plan-row-toggle" data-plan-group="${s(x)}" aria-expanded="${!e.planCollapsedGroups[x]}">${Rs}<span>${s(b)}</span></button>`:s(b),T=m.map(O=>`<td class="num ${!l&&O.is_locked_actual?"col-locked":""}">${s(ge(L(O)))}</td>`).join(""),$=l?"":`<td class="num ${re(h,!0,!0)}">${s(oe(h,!0))}</td>`;return`
      <tr class="${A}">
        <th scope="row" class="sticky-col">${F}</th>
        ${T}
        <td class="num">${s(ge(v))}</td>
        ${$}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${m.map(b=>{const L=!l&&b.is_locked_actual,v=Nn[(b.month_no-1)%12]??b.period_id.slice(5),h=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${L?"col-locked":"col-edit"}">${L?`${zt} `:""}${s(v)} '${h}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${l?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${E("Pendapatan Usaha",b=>b.revenue_idr,a.summary.annual_revenue_idr,p,"is-group-row","rev")}
          ${S("Pendapatan Utama Unit","revenue_idr",b=>b.revenue_idr,a.summary.annual_revenue_idr,"rev",d)}
          ${E("HPP dan Beban Operasional",b=>((B(b.cogs_idr)??0)+(B(b.opex_idr)??0)).toFixed(2),((B(a.summary.annual_cogs_idr)??0)+(B(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
          ${S("Harga Pokok Penjualan (HPP)","cogs_idr",b=>b.cogs_idr,a.summary.annual_cogs_idr,"cost",c)}
          ${S("Beban Operasional (OpEx)","opex_idr",b=>b.opex_idr,a.summary.annual_opex_idr,"cost",c)}
          ${E("Laba Kotor",b=>b.gross_profit_idr,a.summary.annual_gross_profit_idr,null,"")}
          ${E("EBITDA",b=>b.ebitda_idr,a.summary.annual_ebitda_idr,null,"")}
          ${E("Estimasi Pajak",b=>b.tax_idr,a.summary.annual_tax_idr,null,"")}
          ${E("Laba Bersih",b=>b.net_income_idr,a.summary.annual_net_income_idr,P,"is-total")}
          ${E("Saldo Kas Akhir",b=>b.ending_cash_idr,a.summary.ending_cash_idr,null,"is-total")}
        </tbody>
      </table>
    </div>
  `}function Hs(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const l=n.zbb_packages??[],r=l.reduce((o,d)=>o+(B(d.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${s(V(r.toFixed(2)))}/bln</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Isi alokasi bulanan (Rp juta) dan alasan pengajuan untuk setiap pos agar total beban operasional terhitung otomatis.</p>
        <div class="plan-zbb-list">
          ${l.map(o=>`
            <div class="plan-zbb-card" data-zbb-pkg="${s(o.key)}">
              <div class="plan-driver-head">
                <label class="plan-driver-lbl" for="zbb-amt-${s(o.key)}">${s(o.label)}</label>
                <span class="badge">${s(o.coa_code)}</span>
              </div>
              <div class="plan-zbb-row">
                <input
                  id="zbb-amt-${s(o.key)}"
                  type="number"
                  min="0"
                  step="1"
                  class="plan-driver-num"
                  style="width:104px;"
                  value="${s(kt(o.monthly_idr))}"
                  data-zbb-amt="${s(o.key)}"
                  aria-label="Nominal bulanan ${s(o.label)} dalam Rp juta"
                  ${t?"disabled":""}
                >
                <span class="plan-driver-unit">Rp jt/bln</span>
              </div>
              <input
                type="text"
                class="plan-zbb-just"
                maxlength="180"
                value="${s(o.justification)}"
                placeholder="Alasan pengajuan pos ini"
                data-zbb-just="${s(o.key)}"
                aria-label="Alasan ${s(o.label)}"
                ${t?"disabled":""}
              >
            </div>
          `).join("")}
        </div>
      </div>
    `}return a==="flexible"?`
      <div class="plan-method-box" id="box-method-flexible">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">Struktur Biaya Tetap dan Variabel</strong>
          <span class="badge is-accent">Flexible</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Biaya tetap konstan setiap bulan, sedangkan biaya variabel otomatis menyesuaikan persentase pendapatan berjalan.</p>
        <div class="field" style="margin-bottom:8px;">
          <label for="inp-flex-fixed">Biaya Operasional Tetap per Bulan (Rp juta)</label>
          <input
            id="inp-flex-fixed"
            type="number"
            min="0"
            step="1"
            value="${s(kt(n.flexible.fixed_opex_monthly_idr))}"
            data-flex-field="fixed_opex_monthly_idr"
            ${t?"disabled":""}
          >
        </div>
        <div class="field">
          <label for="inp-flex-var">Beban Operasional Variabel (% Pendapatan)</label>
          <input
            id="inp-flex-var"
            type="number"
            min="0"
            max="75"
            step="0.5"
            value="${s(n.flexible.variable_opex_pct)}"
            data-flex-field="variable_opex_pct"
            ${t?"disabled":""}
          >
        </div>
      </div>
    `:a==="incremental"?`
      <div class="plan-method-box" id="box-method-incremental">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">Penyesuaian Berbasis Realisasi Aktual</strong>
          <span class="badge is-accent">Incremental</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Mengambil realisasi aktual tahun referensi bulan per bulan lalu menerapkan persentase berikut.</p>
        <div class="field" style="margin-bottom:8px;">
          <label for="inp-inc-rev">Kenaikan Pendapatan dari Aktual (%)</label>
          <input
            id="inp-inc-rev"
            type="number"
            min="-50"
            max="100"
            step="0.5"
            value="${s(n.incremental.revenue_uplift_pct)}"
            data-inc-field="revenue_uplift_pct"
            ${t?"disabled":""}
          >
        </div>
        <div class="field">
          <label for="inp-inc-opex">Penyesuaian Inflasi Beban (%)</label>
          <input
            id="inp-inc-opex"
            type="number"
            min="-50"
            max="100"
            step="0.5"
            value="${s(n.incremental.opex_inflation_pct)}"
            data-inc-field="opex_inflation_pct"
            ${t?"disabled":""}
          >
        </div>
      </div>
    `:""}function Gs(e,a,t,n){var d;const l=Hn(a,e.planDraftDrivers,(d=e.planData)==null?void 0:d.scored_drivers),r=!t||n||e.planSaving;return`
    ${Hs(e,e.planDraftMethod,r)}
    <p class="subline" style="margin-bottom:10px;">Empat indikator pemicu utama berbasis skor dampak (total skor 100) untuk menghitung ulang proyeksi secara proporsional.</p>
    <div class="plan-driver-list">
      ${l.map(c=>`
        <div class="plan-driver-card" data-scored-driver="${s(c.key)}">
          <div class="plan-driver-head">
            <label class="plan-driver-lbl" for="drv-inp-${s(c.key)}">${s(c.label)}</label>
            <span class="badge is-accent">Skor ${c.impact_score}</span>
          </div>
          <div class="plan-driver-controls">
            <input
              type="range"
              class="plan-driver-range"
              min="${c.min??-30}"
              max="${c.max??50}"
              step="${c.step??.5}"
              value="${s(c.value)}"
              data-plan-drv="${s(c.key)}"
              aria-label="${s(c.label)}"
              ${r?"disabled":""}
            >
            <div class="plan-driver-num-wrap">
              <input
                id="drv-inp-${s(c.key)}"
                type="number"
                class="plan-driver-num"
                min="${c.min??-30}"
                max="${c.max??50}"
                step="${c.step??.5}"
                value="${s(c.value)}"
                data-plan-drv="${s(c.key)}"
                ${r?"disabled":""}
              >
              <span class="plan-driver-unit">${s(c.unit)}</span>
            </div>
          </div>
          <p class="plan-driver-why">${s(c.rationale)}</p>
        </div>
      `).join("")}
    </div>
    ${!n&&t?`<div style="margin-top:12px; display:flex; gap:8px;">
            <button type="button" class="btn btn-primary" id="btn-save-plan-drivers" style="width:100%;" ${e.planSaving?"disabled":""}>
              ${e.planSaving?"Menyimpan...":"Simpan dan Hitung Ulang"}
            </button>
          </div>`:""}
  `}function zs(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return ze(4,"Memuat status sumber data aktual...");const l=e.planSourceData,r=(l==null?void 0:l.active_source.source_type)??"dummy_seeded",o=["dummy_seeded","spreadsheet_upload","google_sheets_live","local_folder_sync","accurate_online","mekari_jurnal"],d=e.planUploadPreview,c=e.planErpResult,m=e.planLiveSyncResult,u=(l==null?void 0:l.active_source.metadata)??{},g=l==null?void 0:l.active_source.live_credentials,k=o.map(v=>{const h=js[v],A=l==null?void 0:l.available_connectors.find(T=>T.source_type===v),x=r===v,F=(A==null?void 0:A.connection_status)==="active"?"Aktif":(A==null?void 0:A.connection_status)==="configured"?"Siap":(A==null?void 0:A.connection_status)==="pending_oauth"?"Perlu Token":x?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${x?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${s(h.title)}</strong>
            <span class="badge ${(A==null?void 0:A.connection_status)==="active"||x?"is-ok":"is-warn"}">${s(F)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${s(h.desc)}</p>
          <button
            type="button"
            class="btn ${x?"btn-primary":""}"
            style="width:100%;"
            data-src-mode="${v}"
            ${!a||n||x?"disabled":""}
          >
            ${x?"Sumber Aktif":"Aktifkan Mode Ini"}
          </button>
        </div>
      `}).join(""),p=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Unggah Berkas Aktual (CSV / XLSX)</h3>
        <p class="subline" style="margin-bottom:8px;">Pratinjau pemetaan COA lokal ke kode standar GRP-* sebelum disimpan ke basis data.</p>
        <form id="form-plan-upload" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-upload-format">Format Sumber</label>
            <select id="inp-upload-format">
              <option value="auto">Deteksi Otomatis</option>
              <option value="accurate">Ekspor Accurate</option>
              <option value="jurnal">Ekspor Mekari Jurnal</option>
              <option value="spreadsheet">Spreadsheet Umum</option>
            </select>
          </div>
          <div class="field">
            <label for="inp-upload-file">Pilih Berkas (.csv atau .xlsx)</label>
            <input id="inp-upload-file" type="file" accept=".csv,.xlsx,.xls,text/csv" style="min-height:44px; padding:8px;">
          </div>
          <button type="submit" class="btn btn-primary" id="btn-upload-preview">Pratinjau Pemetaan COA</button>
        </form>
        ${d?`<div style="margin-top:10px; padding-top:10px; border-top:1px solid var(--border-subtle);">
                <p class="subline"><strong>${s(d.filename)}</strong>: ${d.valid_row_count} baris valid, ${d.unmapped_row_count} belum terpetakan, ${d.error_row_count} galat.</p>
                ${d.valid_preview.length>0?`<div class="table-scroll" style="margin-top:6px;">
                        <table>
                          <thead><tr><th>Akun Lokal</th><th>Kode Grup</th><th class="num">Nominal</th></tr></thead>
                          <tbody>
                            ${d.valid_preview.slice(0,6).map(v=>`<tr><td>${s(String(v.local_account_name??v.local_account_code??""))}</td><td>${s(String(v.group_account_code??""))}</td><td class="num">${s(V(String(v.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&d.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${s(d.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",y=(l==null?void 0:l.oauth_connections)??{},w=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${["accurate_online","mekari_jurnal"].map(v=>{const h=y[v],A=v==="accurate_online"?"Accurate Online":"Mekari Jurnal",x=h!=null&&h.connected?`<span class="badge is-ok">${h.mode==="sandbox"?"Sandbox Aktif":"OAuth Aktif"}</span>`:'<span class="badge">Belum Tersambung</span>';return`
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${A}</strong>
                  ${x}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${h!=null&&h.connected?`<button type="button" class="btn btn-primary" data-erp-check="${v}" style="flex:1;">Tarik Neraca Saldo</button>
                         <button type="button" class="btn" data-erp-disconnect="${v}">Putuskan</button>`:`<button type="button" class="btn btn-soft" data-erp-sandbox="${v}" style="flex:1;">Aktifkan Mode Sandbox</button>
                         <button type="button" class="btn" data-erp-check="${v}">Uji Koneksi</button>`}
                </div>
              </div>`}).join("")}
        ${c?`<p class="subline" style="margin-top:8px;"><strong>${s(c.provider??c.source_type)} (${s(c.connection_status)}):</strong> ${s(c.message)}</p>`:""}
      </div>
    `:"",P=l&&l.coa_mappings.length>0?`<div class="plan-source-subbox">
          <h3>Pemetaan COA Aktif (${l.coa_mappings.length} akun)</h3>
          <div class="table-scroll" style="margin-top:6px; max-height:170px; overflow-y:auto;">
            <table>
              <thead><tr><th>Akun Lokal</th><th>Kode GRP</th></tr></thead>
              <tbody>
                ${l.coa_mappings.slice(0,8).map(v=>`<tr><td>${s(v.local_account_code)} ${s(v.local_account_name)}</td><td><strong>${s(v.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"",S=e.planLiveSyncBusy,E=String(u.data_kind??"daily_cash")==="trial_balance"?"trial_balance":"daily_cash",b=!n&&a&&r==="google_sheets_live"?`
      <div class="plan-source-subbox">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <h3 style="margin:0;">Konfigurasi Google Sheets Privat</h3>
          <span class="badge ${g!=null&&g.has_credentials?"is-ok":"is-warn"}">
            ${g!=null&&g.has_credentials?"Kredensial Tersimpan":"Belum Ada Kredensial"}
          </span>
        </div>
        ${g!=null&&g.client_email?`<p class="subline" style="margin:0 0 8px;">Bagikan izin Viewer spreadsheet ke: <strong>${s(g.client_email)}</strong></p>`:'<p class="subline" style="margin:0 0 8px;">Tempel JSON Service Account Google Cloud atau atur env VERIFAT_GSHEETS_SA_JSON_PATH di server.</p>'}
        <form id="form-live-gsheets" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-gsheets-url">Tautan atau ID Google Sheets</label>
            <input id="inp-gsheets-url" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." value="${s(String(u.spreadsheet_url??u.spreadsheet_id??""))}" ${S?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-range">Rentang Tab</label>
            <input id="inp-gsheets-range" type="text" placeholder="KasHarian!A1:F500" value="${s(String(u.sheet_range??"KasHarian!A1:F500"))}" ${S?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-kind">Jenis Data</label>
            <select id="inp-gsheets-kind" ${S?"disabled":""}>
              <option value="daily_cash" ${E==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${E==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div class="field">
            <label for="inp-gsheets-sa">JSON Service Account (Opsional, Dienkripsi Fernet)</label>
            <textarea id="inp-gsheets-sa" rows="3" placeholder='{"type":"service_account","client_email":"...","private_key":"..."}' ${S?"disabled":""}></textarea>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${S?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="google_sheets_live" data-live-test="1" ${S?"disabled":""}>Uji Koneksi</button>
            <button type="button" class="btn" data-live-sync="google_sheets_live" data-live-test="0" ${S?"disabled":""}>${S?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${m&&m.source_type==="google_sheets_live"?`<p class="subline" style="margin-top:8px;"><strong>Status (${s(m.status)}):</strong> ${s(m.message)}</p>`:""}
      </div>
    `:"",L=!n&&a&&r==="local_folder_sync"?`
      <div class="plan-source-subbox">
        <h3>Konfigurasi Folder Sinkronisasi Lokal</h3>
        <p class="subline" style="margin:0 0 8px;">Arahkan ke subfolder relatif di dalam akar izin server (bawaan state/sync_inbox atau env VERIFAT_ALLOWED_SYNC_ROOTS).</p>
        <form id="form-live-local" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-local-folder">Jalur Folder atau Berkas (.csv / .xlsx)</label>
            <input id="inp-local-folder" type="text" placeholder="bu_01_fnb" value="${s(String(u.folder_path??e.entityId))}" ${S?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-local-kind">Jenis Data</label>
            <select id="inp-local-kind" ${S?"disabled":""}>
              <option value="daily_cash" ${E==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${E==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${S?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="local_folder_sync" data-live-test="1" ${S?"disabled":""}>Uji Jalur</button>
            <button type="button" class="btn" data-live-sync="local_folder_sync" data-live-test="0" ${S?"disabled":""}>${S?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${m&&m.source_type==="local_folder_sync"?`<p class="subline" style="margin-top:8px;"><strong>Status (${s(m.status)}):</strong> ${s(m.message)}</p>`:""}
      </div>
    `:"";return`
    ${n?'<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>':""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${k}
      ${b}
      ${L}
      ${p}
      ${w}
      ${P}
    </div>
  `}function Vt(e){const a=e.planSubView==="whatif",t=!a&&e.planMode==="budget",n=!a&&e.planMode==="forecast";return`
    <div class="seg-scroll-rail plan-mode-tabs-rail">
      <div class="seg-group" role="tablist" aria-label="Pilih mode perencanaan">
        <button type="button" role="tab" class="seg-btn" id="tab-plan-budget" data-plan-subview="budget" aria-selected="${t}">Anggaran (Budget)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-forecast" data-plan-subview="forecast" aria-selected="${n}">Prakiraan (Forecast)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-whatif" data-plan-subview="whatif" aria-selected="${a}">Simulasi What-If</button>
      </div>
    </div>
  `}function Wt(e,a){e.querySelectorAll("[data-plan-subview]").forEach(t=>{t.addEventListener("click",()=>{const n=t.dataset.planSubview;n&&a.onSelectSubView(n)})})}function Vs(e,a,t){var h,A,x,F,T,$,O,D,C,q,j,W,Z,te,se,N,G,ee,_,R,J,ae,ne,Y;if(a.planSubView==="whatif"){const M=((A=(h=a.session)==null?void 0:h.scopes.find(U=>U.company_id===a.companyId&&U.entity_id===a.entityId))==null?void 0:A.entity_name)??a.entityId;e.innerHTML=`
      <div class="tonal-card">
        <div class="plan-top-toolbar">
          ${Vt(a)}
          <div class="plan-top-actions">
            <span class="badge is-sim">Cakupan: ${s(M)} | ${s(a.period)}</span>
            ${t.onReloadWorkspace?'<button type="button" class="btn" id="btn-plan-whatif-reload">Muat Ulang Data</button>':""}
          </div>
        </div>
      </div>
      <div id="plan-whatif-slot"></div>
    `,Wt(e,t),(x=e.querySelector("#btn-plan-whatif-reload"))==null||x.addEventListener("click",()=>{var U;(U=t.onReloadWorkspace)==null||U.call(t)});const K=e.querySelector("#plan-whatif-slot");K&&Ms(K,a,t);return}if(a.planLoading&&!a.planData){e.innerHTML=Bi();return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${s(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(F=e.querySelector("#btn-plan-retry"))==null||F.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,(T=e.querySelector("#btn-plan-reload"))==null||T.addEventListener("click",()=>void t.onReload());return}const l=Be(a,"edit"),r=Be(a,"approve"),o=n.is_group,d=a.planMode==="budget",c=n.scenarios.find(M=>M.scenario_key===a.planScenarioKey)??n.scenarios[0],m=n.scenarios.find(M=>M.scenario_key==="base")??c,u=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:Ds,g=Array.from({length:12},(M,K)=>{const U=String(K+1).padStart(2,"0");return`${a.planFiscalYear}-${U}`}),k=n.versions.find(M=>M.basis_type==="budget"),p=n.versions.find(M=>M.basis_type==="forecast"),y=d?k?`Anggaran Resmi V${k.version_no} (${Qe(k.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:p?`Prakiraan Resmi V${p.version_no} (${Qe(p.scenario_key)})`:"Belum Ada Prakiraan Resmi",w=a.planDockTab==="drivers"?Gs(a,c,l,o):zs(a,l,r,o),P=Fs(a),S=P.find(M=>M.key===a.planDraftMethod)??P[0],E=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",b=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",L=d?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",v=d?`Menetapkan skenario ${Qe(c.scenario_key,c.scenario_name)} dengan metode ${S.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${Qe(c.scenario_key,c.scenario_name)} dengan metode ${S.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
    ${a.planError?`<div class="feedback-banner is-warn" role="alert"><span>${s(a.planError)}</span></div>`:""}
    ${o?'<div class="feedback-banner is-info">Tampilan Konsolidasi Grup menampilkan agregasi 3 unit bisnis secara baca saja. Pilih salah satu unit bisnis di menu entitas untuk menyunting draf atau menetapkan versi resmi.</div>':""}

    <div class="tonal-card">
      <div class="plan-top-toolbar">
        ${Vt(a)}

        <div class="plan-mode-controls">
          ${d?`<div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-year" style="margin:0;">Tahun Fiskal</label>
                  <select id="sel-plan-year">
                    ${u.map(M=>`<option value="${M}" ${M===a.planFiscalYear?"selected":""}>FY ${M}</option>`).join("")}
                  </select>
                </div>`:`<div class="seg-group" role="group" aria-label="Ritme prakiraan">
                  <button type="button" class="seg-btn" data-plan-cadence="monthly" aria-pressed="${a.planCadence==="monthly"}">Bulanan</button>
                  <button type="button" class="seg-btn" data-plan-cadence="quarterly" aria-pressed="${a.planCadence==="quarterly"}">Triwulanan</button>
                </div>
                <div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-cutoff" style="margin:0;">Batas Aktual</label>
                  <select id="sel-plan-cutoff">
                    ${g.map(M=>`<option value="${M}" ${M===a.planCutoffPeriod?"selected":""}>${M}</option>`).join("")}
                  </select>
                </div>`}
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${["base","upside","downside"].map(M=>`<button type="button" class="seg-btn" data-plan-scen="${M}" aria-pressed="${a.planScenarioKey===M}">${s(ht[M])}</button>`).join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${a.planDockOpen}">
            ${a.planDockOpen?"Tutup Panel":"4 Pendorong & Sumber Data"}
          </button>
          ${!o&&r?`<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${a.planSaving?"disabled":""}>${s(L)}</button>`:""}
        </div>
      </div>
    </div>

    ${qs(a,c,m)}

    <div class="plan-workspace-grid ${a.planDockOpen?"":"is-dock-collapsed"}">
      <div class="plan-main-col">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>${d?`Matriks Anggaran 12 Bulan (FY ${a.planFiscalYear})`:a.planCadence==="quarterly"?`Matriks Prakiraan Triwulanan (FY ${a.planFiscalYear})`:`Matriks Prakiraan Bergulir 12 Bulan (FY ${a.planFiscalYear})`}</h2>
              <p class="subline">
                ${d?"Seluruh 12 bulan dapat disunting dalam satuan Rp juta sebagai target anggaran resmi.":a.planCadence==="quarterly"?"Agregasi 4 kuartal dibandingkan terhadap Anggaran Resmi (FvB).":"Kolom abu-abu terkunci dari realisasi aktual. Kolom biru dapat disunting langsung dalam Rp juta."}
              </p>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
              <span class="badge is-accent" id="badge-plan-method-active">${s(S.label)} (Skor ${S.score})</span>
              <span class="badge">${s(y)}</span>
              ${a.planDirty?'<span class="badge is-warn">Belum tersimpan</span>':""}
            </div>
          </div>

          ${!o&&l&&!(a.planMode==="forecast"&&a.planCadence==="quarterly")?`<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${d?"Metode Anggaran":"Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${P.map(M=>`<option value="${s(M.key)}" ${M.key===S.key?"selected":""}>${s(M.label)} (Skor ${M.score}${M.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${E?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${s(b)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${s(S.summary)}</p>
                </div>`:""}

          ${Ns(a,c,l,o)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${s(Qe(c.scenario_key,c.scenario_name))}</span>
          </div>
          ${Us(c.months,d)}
        </article>
      </div>

      <div class="plan-dock-backdrop ${a.planDockOpen?"is-open":""}" id="plan-dock-backdrop" aria-hidden="${!a.planDockOpen}"></div>
      <aside class="plan-side-dock" id="plan-side-dock" role="dialog" aria-modal="false" aria-label="Panel kontrol perencanaan" aria-hidden="${!a.planDockOpen}">
        <div class="plan-dock-head">
          <strong>Pengaturan Perencanaan</strong>
          <button type="button" class="btn" id="btn-close-plan-dock">Tutup</button>
        </div>
        <div class="seg-group" role="tablist" style="width:100%; margin-bottom:12px;">
          <button type="button" role="tab" class="seg-btn" style="flex:1;" data-dock-tab="drivers" aria-selected="${a.planDockTab==="drivers"}">Metode &amp; 4 Pendorong</button>
          <button type="button" role="tab" class="seg-btn" style="flex:1;" data-dock-tab="sources" aria-selected="${a.planDockTab==="sources"}">Sumber Data</button>
        </div>
        <div id="plan-dock-body">${w}</div>
      </aside>
    </div>

    <div class="drawer-backdrop ${a.planCommitModalOpen?"is-open":""}" id="plan-commit-backdrop" aria-hidden="${!a.planCommitModalOpen}"></div>
    <div
      class="plan-modal ${a.planCommitModalOpen?"is-open":""}"
      id="plan-commit-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-commit-title"
      aria-hidden="${!a.planCommitModalOpen}"
    >
      <div class="card-head">
        <h2 id="plan-commit-title">${s(L)}</h2>
        <button type="button" class="btn" id="btn-close-plan-commit">Tutup</button>
      </div>
      <p class="subline" style="margin-bottom:12px;">${s(v)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${a.planFiscalYear}</span><strong>${s(V(c.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${s(V(c.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${s(oe(c.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${s(V(c.summary.ending_cash_idr))}</strong></div>
      </div>
      <form id="form-plan-commit" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="inp-commit-note">Catatan Penetapan (Opsional)</label>
          <input id="inp-commit-note" type="text" maxlength="240" placeholder="Contoh: Disetujui rapat tinjauan manajemen">
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn" id="btn-cancel-plan-commit">Batal</button>
          <button type="submit" class="btn btn-primary" id="btn-confirm-plan-commit" ${a.planSaving?"disabled":""}>
            ${a.planSaving?"Menetapkan...":s(L)}
          </button>
        </div>
      </form>
    </div>
  `,Wt(e,t),($=e.querySelector("#sel-plan-year"))==null||$.addEventListener("change",M=>{const K=Number(M.target.value);K&&t.onSelectFiscalYear(K)}),(O=e.querySelector("#sel-plan-cutoff"))==null||O.addEventListener("change",M=>{const K=M.target.value;K&&t.onSelectCutoff(K)}),e.querySelectorAll("[data-plan-cadence]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planCadence;K&&K!==a.planCadence&&t.onSelectCadence(K)})}),e.querySelectorAll("[data-plan-scen]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planScen;K&&t.onSelectScenario(K)})}),(D=e.querySelector("#btn-toggle-plan-dock"))==null||D.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(C=e.querySelector("#btn-close-plan-dock"))==null||C.addEventListener("click",()=>{t.onToggleDock(!1)}),(q=e.querySelector("#plan-dock-backdrop"))==null||q.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.dockTab;K&&t.onSelectDockTab(K)})}),e.querySelectorAll("[data-plan-group]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planGroup;K&&t.onToggleGroup(K)})}),e.querySelectorAll("[data-plan-drv]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.planDrv;K&&(e.querySelectorAll(`[data-plan-drv="${K}"]`).forEach(U=>{U!==M&&(U.value=M.value)}),t.onChangeDriver(K,M.value))})}),e.querySelectorAll("[data-plan-period]").forEach(M=>{M.addEventListener("change",()=>{const K=M.dataset.planPeriod,U=M.dataset.planField;K&&U&&t.onChangeCellOverride(K,U,M.value)})}),(j=e.querySelector("#sel-plan-method"))==null||j.addEventListener("change",M=>{const K=M.target.value;K&&t.onSelectMethod(K)}),(W=e.querySelector("#btn-apply-plan-method"))==null||W.addEventListener("click",()=>{var U,ie;const M=((U=e.querySelector("#sel-plan-method"))==null?void 0:U.value)??a.planDraftMethod,K=(ie=a.planDraftMethodConfig)==null?void 0:ie.incremental;t.onAutoFill(M,(K==null?void 0:K.revenue_uplift_pct)??"5.00",(K==null?void 0:K.opex_inflation_pct)??"2.00")}),(Z=e.querySelector("#btn-open-method-params"))==null||Z.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(M=>{M.addEventListener("input",()=>{var ie;const K=M.dataset.zbbAmt;if(!K)return;t.onChangeZbbPackage(K,"monthly_idr",M.value);const U=e.querySelector("#zbb-total-live");U&&((ie=a.planDraftMethodConfig)!=null&&ie.zbb_total_monthly_idr)&&(U.textContent=`${V(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.zbbJust;K&&t.onChangeZbbPackage(K,"justification",M.value)})}),e.querySelectorAll("[data-flex-field]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.flexField;K&&t.onChangeFlexibleConfig(K,M.value)})}),e.querySelectorAll("[data-inc-field]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.incField;K&&t.onChangeIncrementalConfig(K,M.value)})}),(te=e.querySelector("#btn-plan-save"))==null||te.addEventListener("click",()=>void t.onSaveScenario()),(se=e.querySelector("#btn-save-plan-drivers"))==null||se.addEventListener("click",()=>void t.onSaveScenario()),(N=e.querySelector("#btn-open-plan-commit"))==null||N.addEventListener("click",()=>t.onToggleCommitModal(!0)),(G=e.querySelector("#btn-close-plan-commit"))==null||G.addEventListener("click",()=>t.onToggleCommitModal(!1)),(ee=e.querySelector("#btn-cancel-plan-commit"))==null||ee.addEventListener("click",()=>t.onToggleCommitModal(!1)),(_=e.querySelector("#plan-commit-backdrop"))==null||_.addEventListener("click",()=>t.onToggleCommitModal(!1)),(R=e.querySelector("#form-plan-commit"))==null||R.addEventListener("submit",M=>{var ie;M.preventDefault();const K=((ie=e.querySelector("#inp-commit-note"))==null?void 0:ie.value.trim())??"",U=d?"budget":"forecast";t.onCommitVersion(U,K)}),e.querySelectorAll("[data-src-mode]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.srcMode;K&&t.onUpdateSourceMode(K)})}),(J=e.querySelector("#form-live-gsheets"))==null||J.addEventListener("submit",M=>{var me,xe,ke,Ie;M.preventDefault();const K=((me=e.querySelector("#inp-gsheets-url"))==null?void 0:me.value.trim())??"",U=((xe=e.querySelector("#inp-gsheets-range"))==null?void 0:xe.value.trim())||"KasHarian!A1:F500",ie=((ke=e.querySelector("#inp-gsheets-kind"))==null?void 0:ke.value)||"daily_cash",de=((Ie=e.querySelector("#inp-gsheets-sa"))==null?void 0:Ie.value.trim())||null;t.onUpdateSourceMode("google_sheets_live",{metadata:{spreadsheet_url:K,sheet_range:U,data_kind:ie},service_account_json:de})}),(ae=e.querySelector("#form-live-local"))==null||ae.addEventListener("submit",M=>{var ie,de;M.preventDefault();const K=((ie=e.querySelector("#inp-local-folder"))==null?void 0:ie.value.trim())??"",U=((de=e.querySelector("#inp-local-kind"))==null?void 0:de.value)||"daily_cash";t.onUpdateSourceMode("local_folder_sync",{metadata:{folder_path:K,data_kind:U}})}),e.querySelectorAll("[data-live-sync]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.liveSync,U=M.dataset.liveTest==="1";K&&t.onTriggerLiveSync&&t.onTriggerLiveSync(K,U)})}),(ne=e.querySelector("#form-plan-upload"))==null||ne.addEventListener("submit",M=>{var xe,ke;M.preventDefault();const K=e.querySelector("#inp-upload-file"),U=((xe=e.querySelector("#inp-upload-format"))==null?void 0:xe.value)??"auto",ie=(ke=K==null?void 0:K.files)==null?void 0:ke[0];if(!ie){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,U,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const de=/\.xlsx?$/i.test(ie.name),me=new FileReader;me.onload=()=>{if(de){const Ie=String(me.result??""),na=Ie.includes(",")?Ie.split(",")[1]:Ie;t.onUploadPreview(ie.name,U,a.planCutoffPeriod,null,na)}else t.onUploadPreview(ie.name,U,a.planCutoffPeriod,String(me.result??""),null)},de?me.readAsDataURL(ie):me.readAsText(ie)}),(Y=e.querySelector("#btn-commit-upload"))==null||Y.addEventListener("click",M=>{const K=M.currentTarget.dataset.batchId;K&&t.onCommitUpload(K)}),e.querySelectorAll("[data-erp-check]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpCheck;K&&t.onSyncErp(K)})}),e.querySelectorAll("[data-erp-sandbox]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpSandbox;K&&t.onConnectErpSandbox&&t.onConnectErpSandbox(K)})}),e.querySelectorAll("[data-erp-disconnect]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpDisconnect;K&&t.onDisconnectErpOAuth&&t.onDisconnectErpOAuth(K)})}),At(e)}const Ws=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Pajak",label:"5. Laporan Pajak"},{key:"Proyeksi_Kas",label:"6. Proyeksi Kas"}],Yt={Tinggi:0,Sedang:1,Pantau:2},Ys={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function fe(e,a){return e.sections.find(t=>t.key===a)}function pe(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function Te(e,a){for(const t of a){const n=pe(e,t);if(n)return n}}function Pt(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function Pa(e){const a=B(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function Ga(e,a){var n,l,r,o,d,c,m;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(u=>u.kind==="total"||u.kind==="delta"))return a.profit_flow;const t=fe(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((l=pe(t,"GRP-4100"))==null?void 0:l.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:Pa((r=pe(t,"GRP-5100"))==null?void 0:r.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:Pa((o=pe(t,"GRP-5900"))==null?void 0:o.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:Pa((d=pe(t,"GRP-6100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:Pa((c=pe(t,"GRP-7100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((m=pe(t,"GRP-NI"))==null?void 0:m.value)??null,kind:"total"}]}function ha(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function it(e){var l;if(!e)return null;const a=B(e.bva_pct);if(a!==null)return a;const t=B(ha(e)),n=B((l=e.fof_series)==null?void 0:l[0]);if(t!==null&&n!==null){const r=t-n;if(Math.abs(r)>.01)return n/Math.abs(r)*100}return null}function he(e,a,t,n="IDR",l){const r=l&&"overrideVal"in l?l.overrideVal:(t==null?void 0:t.value)??null,o=(t==null?void 0:t.unit)??n,d=l&&"overridePct"in l?l.overridePct:(t==null?void 0:t.bva_pct)??null,c=(t==null?void 0:t.bva_pct_unit)??(o==="%"?"pp":"%"),m=Je(t),u=re(d,!0,m),g=(l==null?void 0:l.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:l==null?void 0:l.shortTitle,valueText:ue(r,o),badgeText:l==null?void 0:l.badgeText,badgeClass:l==null?void 0:l.badgeClass,footHtml:`${s(g)} <span class="${u}">${s(oe(d,!0,c))}</span>`}}function Js(e,a){return`
    <div class="print-kpi-split-60-40">
      <div class="print-kpi-hero">
        <div class="print-kpi-hero-head">
          <span class="print-kpi-hero-title">${s(e.title)}</span>
          ${e.badgeText?`<span class="print-kpi-hero-badge">${s(e.badgeText)}</span>`:""}
        </div>
        <div class="print-kpi-hero-num">${s(e.valueText)}</div>
        <div class="print-kpi-hero-foot">${e.footHtml}</div>
      </div>
      <div class="print-kpi-stack">
        ${a.map(t=>`
          <div class="print-kpi-row-item">
            <div class="print-kpi-item-meta">
              <div class="print-kpi-item-top">
                <span class="print-kpi-item-title">${s(t.shortTitle??t.title)}</span>
                ${t.badgeText?`<span class="print-kpi-item-badge">${s(t.badgeText)}</span>`:""}
              </div>
              <div class="print-kpi-item-foot">${t.footHtml}</div>
            </div>
            <div class="print-kpi-item-val">${s(t.valueText)}</div>
          </div>
        `).join("")}
      </div>
    </div>
  `}function Xs(e,a,t){var c,m,u,g,k;const n=(p,y)=>{p.some(w=>w.key===y.key)||p.push(y)};if(e==="Ringkasan"){const p=fe(a,"Laba_Rugi"),y=fe(a,"Arus_Kas"),w=fe(a,"Neraca"),P=fe(a,"Pajak"),S=(c=a.comparison)==null?void 0:c.neraca_3p,E=Te(p,["GRP-NM","GRP-NPM"]),b=E!=null&&E.value&&E.value!=="n.a."?`Margin ${oe(E.value)}`:void 0,L=[];n(L,he("GRP-4100","Pendapatan Usaha",pe(p,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(L,he("GRP-NI","Laba Bersih",pe(p,"GRP-NI"),"IDR",{badgeText:b,badgeClass:"is-ok"})),n(L,he("CF-END","Kas Akhir",pe(y,"CF-END"),"IDR",{badgeText:"Likuid"})),n(L,he("BS-TA","Total Aset",pe(w,"BS-TA"),"IDR",{badgeText:"Neraca"}));const v=[["GRP-GP","Laba Kotor",pe(p,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",pe(p,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",pe(p,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",E,"%"],["CF-CFO","Arus Kas Operasi (CFO)",pe(y,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",Te(w,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",Te(w,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",pe(P,"TX-TTC"),"IDR"]];for(const[h,A,x,F]of v)if(x)n(L,he(h,A,x,F));else if(S&&(h==="BS-TL"||h==="BS-TE")){const T=h==="BS-TL"?"GRP-2000":"GRP-3000",$=S.rows[T];$&&$.length>0&&n(L,he(h,A,void 0,"IDR",{overrideVal:$[$.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:L}}if(e==="Laba_Rugi"){const p=fe(a,"Laba_Rugi"),y=Te(p,["GRP-NM","GRP-NPM"]),w=(y==null?void 0:y.key)??"GRP-NM",P=[];for(const S of(p==null?void 0:p.rows)??[]){const E=S.key==="GRP-4100",b=S.key==="GRP-4100"?"Pendapatan Usaha":S.key==="GRP-EBIT"?"Laba Usaha (EBIT)":S.key==="GRP-NI"?"Laba Bersih":S.key==="GRP-NM"||S.key==="GRP-NPM"?"Margin Laba Bersih":S.label;n(P,he(S.key,b,S,S.unit,{badgeText:E?"Utama":void 0,badgeClass:E?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",w],catalog:P}}if(e==="Arus_Kas"){const p=fe(a,"Arus_Kas"),y=[];for(const w of(p==null?void 0:p.rows)??[]){const P=w.key==="CF-CFO"?"Arus Kas Operasi (CFO)":w.key==="CF-CFI"?"Arus Kas Investasi (CFI)":w.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":w.key==="CF-END"?"Saldo Kas Akhir":w.label;n(y,he(w.key,P,w,w.unit,{badgeText:w.key==="CF-CFO"?"Operasi":void 0,badgeClass:w.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:y}}if(e==="Neraca"){const p=fe(a,"Neraca"),y=(m=a.comparison)==null?void 0:m.neraca_3p,w=B((u=pe(p,"BS-TA"))==null?void 0:u.value),P=B((g=pe(p,"BS-TLE"))==null?void 0:g.value),S=w!==null&&P!==null?w-P:null,E=S!==null&&Math.abs(S)<.01,b=S!==null&&w!==null&&Math.abs(w)>.01?S/Math.abs(w)*100:null,L=[];n(L,he("BS-TA","Total Aset",pe(p,"BS-TA"),"IDR",{badgeText:E?"Seimbang":"Perlu Cek",badgeClass:E?"is-ok":"is-warn"})),n(L,he("BS-TLE","Total Liabilitas dan Ekuitas",pe(p,"BS-TLE"),"IDR"));const v=Te(p,["BS-TE","GRP-3000"]);let h="";if(v)h=v.key,n(L,he(v.key,"Total Ekuitas",v,v.unit));else if((k=y==null?void 0:y.rows["GRP-3000"])!=null&&k.length){h="GRP-3000";const x=y.rows["GRP-3000"];n(L,he("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:x[x.length-1],overridePct:null}))}n(L,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:V(S),badgeText:E?"Cocok":"Selisih",badgeClass:E?"is-ok":"is-warn",footHtml:`${s(oe(b))} dari total aset`});for(const x of(p==null?void 0:p.rows)??[]){const F=Na(x.key,p,y==null?void 0:y.row_labels);n(L,he(x.key,F,x,x.unit))}if(y)for(const[x,F]of Object.entries(y.rows)){if(x==="GRP-1000"||x==="GRP-2300"||x==="BS-TA"||x==="BS-TLE"||x==="GRP-1110"&&L.some(q=>q.key==="BS-CASH"))continue;const T=Na(x,p,y.row_labels),$=F.length>0?F[F.length-1]:null,O=F.length>1?B(F[F.length-2]):null,D=B($),C=D!==null&&O!==null&&Math.abs(O)>.01?(D-O)/Math.abs(O)*100:null;n(L,he(x,T,void 0,"IDR",{overrideVal:$,overridePct:C,pctPrefix:"Periode"}))}return{defaultKeys:h?["BS-TA","BS-TLE",h,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:L}}if(e==="Proyeksi_Kas"){const p=fe(a,"Proyeksi_Kas"),y=Te(p,["CP-END","CP-CLOSE"])??(p==null?void 0:p.rows.find(x=>/akhir|close|end/i.test(x.key)||/akhir/i.test(x.label))),w=Te(p,["CP-FLR","CP-FLOOR"])??(p==null?void 0:p.rows.find(x=>/floor|flr|lantai|aman/i.test(x.key)||/lantai|batas aman/i.test(x.label))),P=Te(p,["CP-BUF"])??(p==null?void 0:p.rows.find(x=>/buf|penyangga|selisih/i.test(x.key)||/penyangga|selisih/i.test(x.label))),S=ha(y),E=ha(w),b=ha(P),L=B(b)!==null&&B(E)!==null&&(B(E)??0)>0?(B(b)??0)/(B(E)??1)*100:null,v=(B(b)??0)>=0,h=[],A=[];y&&(A.push(y.key),n(h,he(y.key,"Proyeksi Kas Akhir (Bulan +1)",y,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:v?"Aman":"Waspada",badgeClass:v?"is-ok":"is-warn",overrideVal:S,overridePct:it(y),pctPrefix:"FoF"}))),w&&(A.push(w.key),n(h,he(w.key,"Batas Aman Kas 14 Hari",w,"IDR",{overrideVal:E,overridePct:it(w),pctPrefix:"FoF"}))),P&&(A.push(P.key),n(h,he(P.key,"Selisih dari Batas Aman",P,"IDR",{overrideVal:b,overridePct:L,pctPrefix:v?"Di atas batas aman":"Di bawah batas aman"})));for(const x of(p==null?void 0:p.rows)??[]){const F=x.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(h,he(x.key,F,x,x.unit,{overrideVal:ha(x),overridePct:it(x),pctPrefix:"FoF"})),A.length<4&&!A.includes(x.key)&&A.push(x.key)}return{defaultKeys:A,catalog:h}}const l=fe(a,"Pajak"),r=[],o=[],d=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const p of(l==null?void 0:l.rows)??[]){const y=p.key==="TX-TTC"?"Total Kontribusi Pajak":p.key==="TX-PPH"?"Estimasi PPh Badan":p.key==="TX-PPN-NET"?"PPN Neto":p.label;n(r,he(p.key,y,p,p.unit,{badgeText:p.key==="TX-TTC"?"Estimasi Internal":p.filing_status??void 0}))}for(const p of d)r.some(y=>y.key===p)&&o.push(p);for(const p of r)o.length<4&&!o.includes(p.key)&&o.push(p.key);return{defaultKeys:o,catalog:r}}function Gn(e,a,t,n){const{defaultKeys:l,catalog:r}=Xs(a,t,n),o=Math.min(4,r.length),d=xt(e.kpiSlots,a,r,l,o),c=new Map(r.map(u=>[u.key,u])),m=d.map(u=>c.get(u)).filter(u=>!!u);return{catalog:r,defaultKeys:l,activeKeys:d,items:m}}function Qs(e){const a=e.row_type??e.kind??"unit";return{row_key:e.row_key??e.key??e.entity_id??e.label,label:e.label,row_type:a,revenue_idr:e.revenue_idr!==void 0?e.revenue_idr:e.revenue??null,revenue_share_pct:e.revenue_share_pct??null,net_income_idr:e.net_income_idr!==void 0?e.net_income_idr:e.net_income??null,net_margin_pct:e.net_margin_pct??null,ending_cash_idr:e.ending_cash_idr!==void 0?e.ending_cash_idr:e.ending_cash??null}}function zn(e){var p,y,w,P,S;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix.map(Qs);const a=fe(e,"Ringkasan_Grup"),t=fe(e,"Laba_Rugi"),n=fe(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const l=new Map;let r=null;for(const E of a.rows){const b=B(E.value);if(/eliminasi/i.test(E.key)||/eliminasi/i.test(E.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(E.key)||/pendapatan/i.test(E.label))&&(r=b!==null?-Math.abs(b):null);continue}if(/consolidated|konsolidasi|total/i.test(E.key))continue;const v=((p=E.label.split(/\s*[-:|]\s*/)[0])==null?void 0:p.trim())||E.label,h=l.get(v)??{label:v,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(E.key)||/pendapatan/i.test(E.label)?h.rev=b:/laba|net|ni/i.test(E.key)||/laba bersih/i.test(E.label)?h.ni=b:(/kas|cash/i.test(E.key)||/kas akhir/i.test(E.label))&&(h.cash=b),l.set(v,h)}const o=Array.from(l.values());if(o.length===0)return[];const d=o.reduce((E,b)=>E+(b.rev??0),0),c=B((y=pe(t,"GRP-4100"))==null?void 0:y.value)??B((w=pe(a,"consolidated_revenue"))==null?void 0:w.value)??d+(r??0),m=B((P=pe(t,"GRP-NI"))==null?void 0:P.value)??o.reduce((E,b)=>E+(b.ni??0),0),u=B((S=pe(n,"CF-END"))==null?void 0:S.value)??o.reduce((E,b)=>E+(b.cash??0),0),g=d>0?d:c>0?c:null,k=o.map((E,b)=>({row_key:`unit_${b+1}`,label:E.label,row_type:"unit",revenue_idr:E.rev!==null?E.rev.toFixed(2):null,revenue_share_pct:E.rev!==null&&g?(E.rev/g*100).toFixed(2):null,net_income_idr:E.ni!==null?E.ni.toFixed(2):null,net_margin_pct:E.ni!==null&&E.rev&&Math.abs(E.rev)>.01?(E.ni/E.rev*100).toFixed(2):null,ending_cash_idr:E.cash!==null?E.cash.toFixed(2):null}));return k.push({row_key:"eliminations",label:"Eliminasi Antarunit",row_type:"elimination",revenue_idr:r!==null?r.toFixed(2):"0.00",revenue_share_pct:null,net_income_idr:"0.00",net_margin_pct:null,ending_cash_idr:"0.00"}),k.push({row_key:"total_consolidated",label:"Total Konsolidasi",row_type:"total",revenue_idr:c.toFixed(2),revenue_share_pct:"100.00",net_income_idr:m.toFixed(2),net_margin_pct:Math.abs(c)>.01?(m/c*100).toFixed(2):null,ending_cash_idr:u.toFixed(2)}),k}function Vn(e,a=!1,t=!0){const n=a?'class="print-table"':"",l=t?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",r=t?"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.":"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh cabang di bawah unit ini.",o=t?"Konsolidasi Grup":"Sub-Konsolidasi Unit",d=t?"Matriks Kontribusi Unit dan Eliminasi":"Matriks Kontribusi Cabang Unit Bisnis",c=t?"Unit / Pos":"Cabang / Pos",m=e.map(g=>{const k=g.row_type==="total"?"is-total":"",p=g.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${s(oe(g.revenue_share_pct))}</td>`,y=g.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${s(oe(g.net_margin_pct))}</td>`;return`
        <tr class="${k}">
          <th scope="row" class="${a?"":"sticky-col"}">${s(g.label)}</th>
          <td class="num">${s(V(g.revenue_idr))}</td>
          ${p}
          <td class="num">${s(V(g.net_income_idr))}</td>
          ${y}
          <td class="num">${s(V(g.ending_cash_idr))}</td>
        </tr>
      `}).join(""),u=`
    <table ${n} aria-label="${s(d)}">
      <thead>
        <tr>
          <th scope="col" class="${a?"":"sticky-col"}">${s(c)}</th>
          <th scope="col" class="num">Pendapatan</th>
          <th scope="col" class="num">Porsi (%)</th>
          <th scope="col" class="num">Laba Bersih</th>
          <th scope="col" class="num">Margin (%)</th>
          <th scope="col" class="num">Kas Akhir</th>
        </tr>
      </thead>
      <tbody>${m}</tbody>
    </table>
  `;return a?u:`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${s(l)}</h2>
          <p class="subline">${s(r)}</p>
        </div>
        <span class="badge">${s(o)}</span>
      </div>
      <div class="table-scroll">${u}</div>
    </article>
  `}function Xe(e,a,t){const n=Pt(e,t),l=new Map(((a==null?void 0:a.rows)??[]).map(r=>[r.key,r]));return n.length===0?`
      <div class="grid-2">
        <article class="card" style="margin-bottom:0;">
          <h2>Temuan utama</h2>
          <p class="subline" style="margin-top:8px;">Belum ada temuan terkurasi untuk bab ini. Pilih 1 sampai 3 kandidat temuan di Ruang Analis.</p>
        </article>
        <article class="card" style="margin-bottom:0;">
          <h2>Rekomendasi tindakan</h2>
          <p class="subline" style="margin-top:8px;">Rekomendasi tindakan akan tampil sesuai temuan yang dipilih di Ruang Analis.</p>
        </article>
      </div>
    `:`
    <div class="grid-2">
      <article class="card" style="margin-bottom:0;">
        <h2 style="margin-bottom:10px;">Temuan utama</h2>
        ${n.map(r=>{const o=l.get(r.evidence),d=o?`${o.label}: ${ue(o.value,o.unit)}`:r.evidence||"Rujukan belum dipilih";return`
              <div class="decision-row">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                  <h3>${s(r.topic||"Temuan")}</h3>
                  <span class="badge ${r.priority==="Tinggi"?"is-danger":r.priority==="Sedang"?"is-warn":""}">${s(r.priority)}</span>
                </div>
                <p class="subline">${s(r.finding)}</p>
                <span class="evidence-chip">Bukti: ${s(d)}</span>
              </div>
            `}).join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <h2 style="margin-bottom:10px;">Rekomendasi tindakan</h2>
        ${n.map(r=>`
            <div class="decision-row">
              <h3>${s(r.pic_target||"Penanggung jawab belum diisi")}</h3>
              <p class="subline">${s(r.recommendation)}</p>
            </div>
          `).join("")}
      </article>
    </div>
  `}function Wn(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Pajak","Proyeksi_Kas"],n=[];for(const l of t){const r=fe(a,l),o=new Map(((r==null?void 0:r.rows)??[]).map(d=>[d.key,d]));for(const d of Pt(e,l)){const c=o.get(d.evidence),m=c?`${c.label}: ${ue(c.value,c.unit)}`:d.evidence||"Rujukan belum dipilih";n.push({sectionKey:l,item:d,evidenceText:m})}}return n.sort((l,r)=>(Yt[l.item.priority]??9)-(Yt[r.item.priority]??9)),n.slice(0,3)}function Jt(e,a,t){const n=Wn(e,a),l=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
      <div class="grid-2">
        <article class="card" style="margin-bottom:0;">
          <h2>${s(l)}</h2>
          <p class="subline" style="margin-top:8px;">Belum ada temuan terkurasi lintas bab. Pilih 1 sampai 3 kandidat temuan di Ruang Analis.</p>
        </article>
        <article class="card" style="margin-bottom:0;">
          <h2>Rekomendasi tindakan</h2>
          <p class="subline" style="margin-top:8px;">Rekomendasi tindakan tampil otomatis dari temuan prioritas tertinggi lintas laporan.</p>
        </article>
      </div>
    `:`
    <div class="grid-2">
      <article class="card" style="margin-bottom:0;">
        <div class="card-head" style="margin-bottom:10px;">
          <h2>${s(l)}</h2>
          <span class="badge">${n.length} poin prioritas</span>
        </div>
        ${n.map(({sectionKey:r,item:o,evidenceText:d})=>`
            <div class="decision-row">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <h3>${s(o.topic||"Temuan")}</h3>
                <div style="display:flex; gap:6px; align-items:center;">
                  <span class="badge">${s(Ys[r])}</span>
                  <span class="badge ${o.priority==="Tinggi"?"is-danger":o.priority==="Sedang"?"is-warn":""}">${s(o.priority)}</span>
                </div>
              </div>
              <p class="subline">${s(o.finding)}</p>
              <span class="evidence-chip">Bukti: ${s(d)}</span>
            </div>
          `).join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <div class="card-head" style="margin-bottom:10px;">
          <h2>Rekomendasi tindakan</h2>
        </div>
        ${n.map(({item:r})=>`
            <div class="decision-row">
              <h3>${s(r.pic_target||"Penanggung jawab belum diisi")}</h3>
              <p class="subline">${s(r.recommendation)}</p>
            </div>
          `).join("")}
      </article>
    </div>
  `}function ba(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
      <div class="table-scroll">
        <table aria-label="Rincian ${s(e.title)}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${n.map(l=>`<th scope="col" class="num">${s(l)}</th>`).join("")}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>
            ${e.rows.map(l=>{var d;const r=((d=l.fof_series)==null?void 0:d[0])??null,o=re(r,!0,Je(l));return`
                  <tr>
                    <th scope="row" class="sticky-col">${s(l.label)}</th>
                    ${n.map((c,m)=>{var u;return`<td class="num">${s(ue(((u=l.series)==null?void 0:u[m])??null,l.unit))}</td>`}).join("")}
                    <td class="num ${o}">${s(ue(r,l.unit,!0))}</td>
                  </tr>
                `}).join("")}
          </tbody>
        </table>
      </div>
    `}const a=e.key==="Pajak",t=e.key==="Ringkasan_Grup";return`
    <div class="table-scroll">
      <table aria-label="Rincian ${s(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Laporan</th>
            <th scope="col" class="num">Aktual</th>
            ${t?"":'<th scope="col" class="num">Anggaran</th><th scope="col" class="num">BvA</th><th scope="col" class="num">BvA (%)</th><th scope="col" class="num">YoY (%)</th>'}
            ${a?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(n=>{const l=Je(n),r=re(n.delta,!0,l),o=re(n.bva_pct,!0,l),d=re(n.yoy_pct,!0,l),c=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
                <tr>
                  <th scope="row" class="sticky-col">${s(n.label)}</th>
                  <td class="num">${s(ue(n.value,n.unit))}</td>
                  ${t?"":`<td class="num">${s(ue(n.budget??null,n.unit))}</td>
                         <td class="num ${r}">${s(ue(n.delta??null,n.unit,!0))}</td>
                         <td class="num ${o}">${s(ue(n.bva_pct??null,c,!0))}</td>
                         <td class="num ${d}">${s(ue(n.yoy_pct??null,c,!0))}</td>`}
                  ${a?`<td>${n.filing_status?`<span class="badge">${s(n.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:""}
                </tr>
              `}).join("")}
        </tbody>
      </table>
    </div>
  `}const Zs=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],el=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],al=new Set(["CF-CFO","CF-NET","CF-END"]),tl=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function nl(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=Zs[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function il(e){const a=B(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function sl(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function st(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const l=(n=a.comparison)==null?void 0:n.neraca_3p;if(l&&l.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${l.labels.map(r=>`<th class="num">${s(r)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(l.rows).map(([r,o])=>`<tr class="${r==="GRP-1000"||r==="GRP-2000"||r==="GRP-3000"||r==="GRP-2300"||r==="BS-TA"||r==="BS-TLE"?"is-total":""}"><th>${s(Na(r,e,l.row_labels))}</th>${o.map(d=>`<td class="num ${d===null?"val-na":""}">${s(V(d))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const l=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${l.map(r=>`<th class="num">${s(nl(r))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(r=>{const o=sl(r),d=tl.has(r.key)?"is-total":"",c=l.map((m,u)=>{var k;const g=((k=r.series)==null?void 0:k[u])??null;if(r.unit==="IDR"){const p=il(g);return`<td class="num ${g===null?"val-na":""}">${s(p)}</td>`}return`<td class="num ${g===null?"val-na":""}">${s(ue(g,r.unit))}</td>`}).join("");return`<tr class="${d}"><td>${s(o)}</td>${c}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const l=new Map(e.rows.map(d=>[d.key,d])),r=el.map(d=>l.get(d)).filter(d=>!!d);return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Arus Kas</th>
            <th class="num">Aktual</th>
            <th class="num">Anggaran</th>
            <th class="num">BvA (%)</th>
          </tr>
        </thead>
        <tbody>
          ${(r.length>0?r:e.rows).map(d=>{const c=d.bva_pct_unit??(d.unit==="%"?"pp":"%"),m=re(d.bva_pct??null,!0,Je(d));return`<tr class="${al.has(d.key)?"is-total":""}"><td>${s(d.label)}</td><td class="num">${s(ue(d.value,d.unit))}</td><td class="num">${s(ue(d.budget??null,d.unit))}</td><td class="num ${m}">${s(oe(d.bva_pct??null,!0,c))}</td></tr>`}).join("")}
        </tbody>
      </table>
    `}const t=e.key==="Pajak";return`
    <table class="print-table">
      <thead>
        <tr>
          <th>Pos Laporan</th>
          <th class="num">Aktual</th>
          <th class="num">Anggaran</th>
          <th class="num">BvA (%)</th>
          ${t?"<th>Status SPT</th>":""}
        </tr>
      </thead>
      <tbody>
        ${e.rows.map(l=>{const r=l.bva_pct_unit??(l.unit==="%"?"pp":"%"),o=re(l.bva_pct??null,!0,Je(l));return`<tr><td>${s(l.label)}</td><td class="num">${s(ue(l.value,l.unit))}</td><td class="num">${s(ue(l.budget??null,l.unit))}</td><td class="num ${o}">${s(oe(l.bva_pct??null,!0,r))}</td>${t?`<td>${l.filing_status?s(l.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function ll(e,a,t,n,l="all"){var k;const r=Ge(e),o=a.period_progress,d=n?`Laporan Resmi Direksi (Versi ${n.version})`:o!=null&&o.is_open?`Pratinjau Sementara (${o.mode} s.d. ${be(o.as_of)})`:`Pratinjau Laporan Resmi (Revisi ${((k=e.workspace)==null?void 0:k.revision)??0})`,c=`${(r==null?void 0:r.entity_name)??e.entityId} | ${xa(e.period,e.cycle)} | Siklus ${ta(e.cycle)}`,m=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Pajak",title:"5. Laporan Pajak",key:"Pajak"},{chapter:"Proyeksi_Kas",title:"6. Proyeksi Kas",key:"Proyeksi_Kas"}],u=!!(r!=null&&r.is_group);return(l==="chapter"?m.filter(p=>p.chapter===e.repChapter):m).map(p=>{var h,A,x;const y=Gn(e,p.chapter,a,u),w=y.items.length>0?Js(y.items[0],y.items.slice(1)):"";if(p.key==="Ringkasan"){const F=!!(a.has_children&&!u),T=Wn(t,a),$=u||F?zn(a):[],O=u?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",D=Ga(a,n),C=(h=a.comparison)==null?void 0:h.trend_series,q=u||F?$.length>0?`<h3 class="print-section-title">${s(O)}</h3>${Vn($,!0,u)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${Ha(D,e.repWaterfallIdx,!0)}
              </div>
              ${C?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${s(C.title_suffix)})</h3>${da(C,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${u?"is-compact-chapter":""}" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${s(p.title)}</h2><div class="print-meta">${s(c)}</div></div>
                <div class="print-meta">${s(d)}</div>
              </div>
              ${w}
              ${q}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${u?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${T.length?`<ul>${T.map(j=>`<li><strong>${s(j.item.topic)}:</strong> ${s(j.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${T.length?`<ul>${T.map(j=>`<li><strong>${s(j.item.pic_target)}:</strong> ${s(j.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const P=fe(a,p.key),S=Pt(t,p.key);let E="";if(p.key==="Laba_Rugi"){const F=Ga(a,n),T=(A=a.comparison)==null?void 0:A.trend_series;E=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${Ha(F,e.repWaterfallIdx,!0)}
            </div>
            ${T?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${s(T.title_suffix)})</h3>${da(T,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(p.key==="Arus_Kas"){const F=(x=a.comparison)==null?void 0:x.trend_series;F&&(E=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${s(F.title_suffix)})</h3>${da(F,e.repTrendIdx,"cfo",!0)}</div>`)}else if(p.key==="Proyeksi_Kas"){const F=(P==null?void 0:P.period_ids)??[],T=Te(P,["CP-END","CP-CLOSE"]),$=Te(P,["CP-FLR","CP-FLOOR"]);E=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${On(F,(T==null?void 0:T.series)??[],($==null?void 0:$.series)??[],!0)}</div>`}const b=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${S.length?`<ul>${S.map(F=>`<li><strong>${s(F.topic)}:</strong> ${s(F.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${S.length?`<ul>${S.map(F=>`<li><strong>${s(F.pic_target)}:</strong> ${s(F.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(p.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${s(p.title)}</h2><div class="print-meta">${s(c)}</div></div>
                <div class="print-meta">${s(d)}</div>
              </div>
              ${w}
              <div class="print-projection-body">
                <div class="print-projection-table">${st(P,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${E}</div>
                  <div class="print-projection-findings">${b}</div>
                </div>
              </div>
            </div>
          </section>
        `;const L=E.trim().length>0,v=p.key==="Neraca"||p.key==="Pajak";return L?`
          <section class="print-chapter" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${s(p.title)}</h2><div class="print-meta">${s(c)}</div></div>
                <div class="print-meta">${s(d)}</div>
              </div>
              ${w}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${st(P,a)}
                  ${b}
                </div>
                <div class="print-col-side">
                  ${E}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${v?"is-compact-chapter":""}" data-print-chapter="${p.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${s(p.title)}</h2><div class="print-meta">${s(c)}</div></div>
              <div class="print-meta">${s(d)}</div>
            </div>
            ${w}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${st(P,a)}</div>
              <div class="print-col-side">${b}</div>
            </div>
          </div>
        </section>
      `}).join("")}function rl(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const l=e.repSelectedPubId?e.repPublication:null;if(!(l?l.pdf:e.pdfPref))return t.innerHTML="",!1;const o=l?l.report:n.report,d=l?l.draft:e.draft;return t.innerHTML=ll(e,o,d,l,a),!0}function ol(e,a,t){var F,T,$,O,D,C,q,j,W,Z,te,se,N;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML=Mi();return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const l=a.repSelectedPubId?a.repPublication:null,r=l?l.report:n.report,o=l?l.draft:a.draft,d=Ge(a),c=!!(d!=null&&d.is_group),m=!!(r.has_children&&!c),u=r.reporting_scope==="pnl_cash_only",g=Be(a,"publish"),k=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(G=>G.revision===n.revision&&G.pdf===a.pdfPref&&G.ready))??null,p=l?void 0:r.period_progress,y=!!(p!=null&&p.is_open),w=(F=n.report.period_progress)!=null&&F.publish_blocked?n.report.period_progress.message||"Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.":n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":k?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",P=l?l.pdf:a.pdfPref,S=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(G=>`<button type="button" class="seg-btn" data-pub-id="${s(G.id)}" aria-pressed="${a.repSelectedPubId===G.id}">Versi ${G.version}${G.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),E=Ws.map(G=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${G.key}" aria-selected="${a.repChapter===G.key}">${s(G.label)}</button>`).join(""),b=l!=null&&l.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${l.version} diterbitkan pada ${s(be(l.verified_at))}.</div>`:"",L=y&&p?(()=>{const G=Math.min(100,Math.max(0,Math.round((Number(p.progress_ratio)||0)*100)));return`
            <div class="open-period-banner" id="reporting-open-period-banner" role="status">
              <div class="open-period-banner-main">
                <div class="open-period-banner-title">
                  <span class="badge is-warn">Pratinjau Sementara (${s(p.mode)})</span>
                  <span>Laporan Berjalan s.d. ${s(be(p.as_of))}</span>
                </div>
                <p class="open-period-banner-sub">${s(p.message||"Periode berjalan belum tutup buku. Penerbitan versi resmi dikunci hingga akhir periode.")}</p>
              </div>
              <div class="open-period-progress" aria-label="Progres hari periode berjalan">
                <div class="open-period-progress-meta">
                  <span>${s(p.mode)} Berjalan</span>
                  <span>${p.elapsed_days}/${p.total_days} hari (${G}%)</span>
                </div>
                <div class="open-period-bar">
                  <div class="open-period-bar-fill" style="width:${G}%;"></div>
                </div>
              </div>
            </div>
          `})():"",v=P?"":`<div class="feedback-banner is-warn">
        ${l&&!l.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let h="",A=null;if(a.repPubLoading)h=Ci();else if(a.repPubError)h=`<div class="state-box" role="alert"><p>${s(a.repPubError)}</p></div>`;else{const G=Gn(a,a.repChapter,r,c);A={scopeKey:a.repChapter,catalog:G.catalog,defaultKeys:G.defaultKeys,activeKeys:G.activeKeys};const ee=mn(a.repChapter,G.catalog,G.activeKeys);if(a.repChapter==="Ringkasan")if(c||m){const _=zn(r);h=`
          ${ee}
          ${_.length>0?Vn(_,!1,c):""}
          ${Jt(o,r,c)}
        `}else{const _=Ga(r,l),R=(T=r.comparison)==null?void 0:T.trend_series;h=`
          ${ee}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${Ha(_,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${s((R==null?void 0:R.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${da(R,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${Jt(o,r,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const _=fe(r,"Laba_Rugi"),R=Ga(r,l),J=($=r.comparison)==null?void 0:$.trend_series;h=`
        ${ee}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${Ha(R,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${s((J==null?void 0:J.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${da(J,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${ba(_)}
        </article>

        ${Xe(o,_,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const _=fe(r,"Arus_Kas"),R=(O=r.comparison)==null?void 0:O.trend_series;h=`
        ${ee}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${s((R==null?void 0:R.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${da(R,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${ba(_)}
        </article>

        ${Xe(o,_,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const _=fe(r,"Neraca"),R=(D=r.comparison)==null?void 0:D.neraca_3p,J=!!(R&&R.labels.length>0),ae=J&&a.repNeracaView==="posisi",ne=ae&&R?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${R.labels.map(Y=>`<th scope="col" class="num">${s(Y)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(R.rows).map(([Y,M])=>`
                      <tr class="${Y==="GRP-1000"||Y==="GRP-2000"||Y==="GRP-3000"||Y==="GRP-2300"||Y==="BS-TA"||Y==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${s(Na(Y,_,R.row_labels))}</th>
                        ${M.map(K=>`<td class="num ${K===null?"val-na":""}">${s(V(K))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:ba(_);h=u?`
          ${ee}
          <article class="card" id="reporting-neraca-consolidated">
            <div class="card-head">
              <div>
                <h2>Neraca</h2>
                <p class="subline">Dikonsolidasikan pada Unit Induk${r.parent_entity_name?` (${s(r.parent_entity_name)})`:""}.</p>
              </div>
              <span class="badge">Cakupan: Laba Rugi dan Kas</span>
            </div>
            <p class="subline" style="margin:0;">Cabang ini hanya menyajikan Laba Rugi, Arus Kas, dan Proyeksi Kas secara terpisah. Posisi aset, liabilitas, dan ekuitas dicatat di Unit Induk.</p>
          </article>
          ${Xe(o,_,"Neraca")}
        `:`
        ${ee}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${ae?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${J?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${ne}
        </article>

        ${Xe(o,_,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const _=fe(r,"Proyeksi_Kas"),R=(_==null?void 0:_.period_ids)??[],J=Te(_,["CP-END","CP-CLOSE"])??(_==null?void 0:_.rows.find(ne=>/akhir|close|end/i.test(ne.key)||/akhir/i.test(ne.label))),ae=Te(_,["CP-FLR","CP-FLOOR"])??(_==null?void 0:_.rows.find(ne=>/floor|flr|lantai|aman/i.test(ne.key)||/lantai|batas aman/i.test(ne.label)));h=`
        ${ee}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${On(R,(J==null?void 0:J.series)??[],(ae==null?void 0:ae.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${ba(_)}
        </article>

        ${Xe(o,_,"Proyeksi_Kas")}
      `}else{const _=fe(r,"Pajak"),R=((_==null?void 0:_.rows)??[]).filter(J=>J.key.startsWith("PAID-"));h=u?`
          ${ee}
          <article class="card" id="reporting-pajak-consolidated">
            <div class="card-head">
              <div>
                <h2>Estimasi Pajak Cabang</h2>
                <p class="subline">Dikonsolidasikan pada Unit Induk${r.parent_entity_name?` (${s(r.parent_entity_name)})`:""}.</p>
              </div>
              <span class="badge">Cakupan: Laba Rugi dan Kas</span>
            </div>
            <p class="subline" style="margin:0;">Perhitungan dan penyetoran pajak cabang ini digabungkan di pembukuan Unit Induk.</p>
          </article>
          ${Xe(o,_,"Pajak")}
        `:`
        ${ee}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${ba(_)}
          ${R.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${R.length} jenis pajak).</p>`:""}
        </article>

        ${Xe(o,_,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${S}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${g?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${w?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${P?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${P?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${P?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${P?"":"disabled"}>Cetak Paket 6 Bab</button>
          ${l?'<button type="button" class="btn no-print" id="btn-export-xlsx">Unduh Excel (.xlsx)</button>':""}
          ${g&&l?'<button type="button" class="btn no-print" id="btn-rep-wa-toggle">Ringkasan WA</button>':""}
        </div>
      </div>
      ${g&&w?`<p class="subline" style="margin-top:8px;">${s(w)}</p>`:""}
      ${g&&l&&a.repWaPanelOpen?`<div class="no-print" id="panel-rep-wa" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:10px;">
               <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                 <strong>Notifikasi Ringkasan WhatsApp (Edisi Versi ${l.version})</strong>
                 <div style="display:flex; gap:8px; flex-wrap:wrap;">
                   <button type="button" class="btn" id="btn-rep-wa-preview">Pratinjau Pesan</button>
                   <button type="button" class="btn btn-primary" id="btn-rep-wa-send" ${a.repWaApproved?"":"disabled"}>Kirim ke Direksi</button>
                 </div>
               </div>
               <label style="display:flex; align-items:center; gap:8px; font-size:0.86rem; cursor:pointer;">
                 <input type="checkbox" id="chk-rep-wa-approved" ${a.repWaApproved?"checked":""}>
                 <span>Persetujuan operasional tim keuangan untuk distribusi WhatsApp sudah tersedia.</span>
               </label>
               ${a.repWaPreview?`<pre style="margin:0; padding:12px; border-radius:12px; background:var(--surface-soft); border:1px solid var(--border); font-size:0.82rem; white-space:pre-wrap;">${s(a.repWaPreview.message_preview)}</pre>
                      <p class="subline" style="margin:0;">Status: ${s(a.repWaPreview.mode)} (${s(a.repWaPreview.gateway_status)}) | Tujuan: ${s(a.repWaPreview.recipient_mask)}</p>`:'<p class="subline" style="margin:0;">Klik Pratinjau Pesan untuk memeriksa format vertikal bebas PII sebelum mengirim.</p>'}
             </div>`:""}
    </div>

    ${L}
    ${u?`<div class="feedback-banner is-info" id="reporting-branch-scope-banner" role="status"><strong>Cakupan Cabang: Laba Rugi dan Kas.</strong> Neraca dan estimasi Pajak dikonsolidasikan pada ${s(r.parent_entity_name||"Unit Induk")}.</div>`:""}
    ${b}
    ${v}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${E}
      </div>
    </nav>

    ${h}
    ${Tn(a)}
  `,A&&bn({root:e,scopeKey:A.scopeKey,catalog:A.catalog,defaultKeys:A.defaultKeys,activeKeys:A.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(G=>{G.addEventListener("click",()=>{const ee=G.dataset.pubId||null;t.onSelectPublication(ee)})}),e.querySelectorAll("[data-rep-ch]").forEach(G=>{G.addEventListener("click",()=>{const ee=G.dataset.repCh;ee&&t.onSelectChapter(ee)})}),e.querySelectorAll("[data-neraca-view]").forEach(G=>{G.addEventListener("click",()=>{const ee=G.dataset.neracaView;ee&&t.onSelectNeracaView(ee)})}),e.querySelectorAll("[data-print-orient]").forEach(G=>{G.addEventListener("click",()=>{const ee=G.dataset.printOrient;ee&&P&&t.onSelectPrintOrientation(ee)})});const x=e.querySelector('[data-rep-ch][aria-selected="true"]');x&&typeof x.scrollIntoView=="function"&&x.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(G=>{G.addEventListener("click",()=>{t.onSelectTrendIdx(Number(G.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(G=>{G.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(G.dataset.wfIdx??0))})}),(C=e.querySelector("#btn-publish-report"))==null||C.addEventListener("click",()=>{k&&t.onPublish(k.id)}),(q=e.querySelector("#btn-print-chapter"))==null||q.addEventListener("click",()=>{P&&t.onTriggerPrint("chapter")}),(j=e.querySelector("#btn-print-all"))==null||j.addEventListener("click",()=>{P&&t.onTriggerPrint("all")}),(W=e.querySelector("#btn-rep-wa-toggle"))==null||W.addEventListener("click",()=>{var G;(G=t.onToggleWaPanel)==null||G.call(t)}),(Z=e.querySelector("#chk-rep-wa-approved"))==null||Z.addEventListener("change",G=>{var ee;(ee=t.onToggleWaApproved)==null||ee.call(t,G.currentTarget.checked)}),(te=e.querySelector("#btn-rep-wa-preview"))==null||te.addEventListener("click",()=>{l&&t.onNotifyWa&&t.onNotifyWa(l.id,!0)}),(se=e.querySelector("#btn-rep-wa-send"))==null||se.addEventListener("click",()=>{l&&t.onNotifyWa&&t.onNotifyWa(l.id,!1)}),(N=e.querySelector("#btn-export-xlsx"))==null||N.addEventListener("click",()=>{l&&t.onDownloadXlsx&&t.onDownloadXlsx(l.id,l.version)}),Ja(e,t.onOpenDrilldown,t.onCloseDrilldown),At(e)}const Yn=[{key:"revenue",label:"Pendapatan Bersih"},{key:"ebitda",label:"EBITDA"},{key:"ebit",label:"Laba Usaha"},{key:"ocf",label:"Arus Kas Operasi"}],dl=[{label:"Laba Rugi",items:[{key:"gross_profit",label:"Laba Kotor"},{key:"cogs",label:"Harga Pokok Penjualan"},{key:"opex",label:"Beban Operasional"},{key:"net_income",label:"Laba Bersih"}]},{label:"Arus Kas",items:[{key:"cash",label:"Kas & Setara Kas"},{key:"fcf",label:"Arus Kas Bebas"}]},{label:"Neraca",items:[{key:"total_assets",label:"Total Aset"},{key:"ar",label:"Piutang Usaha (AR)"},{key:"inventory",label:"Persediaan"},{key:"ap",label:"Utang Usaha (AP)"},{key:"total_liabilities",label:"Total Liabilitas"},{key:"total_equity",label:"Total Ekuitas"}]}],cl=new Set(Yn.map(e=>e.key)),Jn={revenue:"GRP-4100",gross_profit:"GRP-GP",cogs:"GRP-5100",opex:"GRP-6100",ebitda:"GRP-EBITDA",ebit:"GRP-EBIT",net_income:"GRP-NI",ocf:"CF-CFO",fcf:"CF-FCF",cash:"GRP-1110",total_assets:"GRP-1000",ar:"GRP-1120",inventory:"GRP-1130",ap:"GRP-2110",total_liabilities:"GRP-2000",total_equity:"GRP-3000"},Xt=["#141D2E","#5266EB","#3E8E7E","#8B95C9","#C27803","#64748B"],ul="#94A3B8";let Oa=null,Qt=!1;function pl(){if(Qt||typeof window>"u"||typeof window.matchMedia!="function")return;Qt=!0;const e=()=>{Oa==null||Oa()},a=window.matchMedia("(max-width: 640px)"),t=window.matchMedia("(max-width: 767px)");a.addEventListener("change",e),t.addEventListener("change",e)}function Xn(){return typeof window<"u"&&window.innerWidth<=640}function ml(){return typeof window<"u"&&window.innerWidth<=767}function pa(e,a){return e.is_elimination?ul:Xt[a%Xt.length]}function $t(e){const a=Math.abs(e),t=e<0?"-":"";return a>=1e12?`${t}${(a/1e12).toFixed(1).replace(".",",")}T`:a>=1e9?`${t}${(a/1e9).toFixed(2).replace(".",",")}M`:a>=1e6?`${t}${Math.round(a/1e6)}jt`:a>=1e3?`${t}${Math.round(a/1e3)}rb`:`${t}${Math.round(a)}`}function Ee(e,a=!1){const t=B(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":V(t,a)}function $e(e,a=!0){const t=B(e);return t===null?"n.a.":oe(t,a)}function Qn(e,a,t){return a||t>6?e.replace(" 2026","").replace(" 2025","").replace(" 2024","").replace(" 26","").replace(" 25",""):e}function bl(e){return e==="ok"?"is-ok":e==="warn"?"is-warn":e==="danger"?"is-danger":e==="blue"?"is-accent":""}function gl(e,a,t){const n=B(e.totals_idr[a])??0,l=a>0?B(e.totals_idr[a-1]):null;let r="n.a.",o="val-na";if(l!==null&&Math.abs(l)>=.005){const p=(n-l)/Math.abs(l)*100;r=oe(p,!0),o=re(p,!0,e.higher_better??!0)}const d=e.segments.reduce((p,y)=>p+Math.abs(B(y.values_idr[a])??0),0),c=e.segments.some(p=>(B(p.values_idr[a])??0)<0),m=e.segments.map((p,y)=>{const w=B(p.values_idr[a])??0,P=c?d:n,S=Math.abs(P)>=.005?Math.round(Math.abs(w)/Math.abs(P)*100):null,E=S!==null?` (${w<0?"-":""}${S}%)`:"";return`
        <div class="trends-tap-chip">
          <div class="trends-tap-chip-name">
            <span class="trends-legend-swatch" style="background:${pa(p,y)};"></span>
            <span>${s(p.label)}</span>
          </div>
          <div class="trends-tap-chip-val tabular">
            ${s(Ee(w))}
            <span class="trends-tap-share">${s(E)}</span>
          </div>
        </div>
      `}).join(""),u=c&&t==="pct"?'<p class="trends-inline-note">Porsi dihitung terhadap total nilai absolut segmen karena terdapat angka negatif atau eliminasi.</p>':"",g=`
    <div class="trends-tap-strip" id="trends-tap-strip" aria-live="polite">
      <div class="trends-tap-head">
        <span>Periode dipilih: <strong>${s(e.period_labels[a]??e.period_id)}</strong></span>
        <span class="tabular">Total <strong>${s(Ee(n))}</strong> | <span class="${o}">${s(r)}</span> vs lalu</span>
      </div>
      <div class="trends-tap-chips">${m}</div>
      ${u}
    </div>
  `,k=e.segments.map((p,y)=>{const w=B(p.values_idr[a])??0,P=c?d:n,S=Math.abs(P)>=.005?`${w<0?"-":""}${Math.round(Math.abs(w)/Math.abs(P)*100)}%`:"n.a.";return`<span class="trends-legend-item"><i class="trends-legend-swatch" style="background:${pa(p,y)};"></i><strong>${s(p.label)}</strong> <span class="tabular">(${s(S)})</span></span>`}).join("");return{stripHtml:g,legendHtml:k}}function fl(e,a,t){var O;const n=e.period_labels.length,l=Xn(),r=l&&n>6;if(n===0)return{svgHtml:'<div class="state-box"><p>Belum ada data seri periode untuk grafik komposisi ini.</p></div>',needsSwipe:!1,hasNegGlobal:!1};const o=r?580:l?350:620,d=l?236:268,c=l?44:54,m=14,u=26,g=34,k=o-c-m,p=d-u-g;let y=0,w=0,P=!1;for(let D=0;D<n;D++){let C=0,q=0;const j=e.segments.reduce((W,Z)=>W+Math.abs(B(Z.values_idr[D])??0),0);for(const W of e.segments){const Z=B(W.values_idr[D])??0;Z<0&&(P=!0);const te=t==="pct"?j>=.005?Math.abs(Z)/j*100:0:Z;te>=0?C+=te:q+=te}C>y&&(y=C),q<w&&(w=q)}t==="pct"?(y=100,w=0):(y<=0&&w===0&&(y=100),y=y>0?y*1.15:0,w=w<0?w*1.18:0);const S=Math.max(1,y-w),E=D=>u+(y-D)/S*p,b=E(0),L=k/n,v=Math.min(l?36:48,Math.max(18,L*.56)),h=l?10.5:10,A=n>8?9:10;let x="";for(let D=0;D<=4;D++){const C=y-S*D/4,q=E(C),j=t==="pct"?`${Math.round(C)}%`:$t(C);x+=`<line x1="${c}" y1="${q.toFixed(1)}" x2="${o-m}" y2="${q.toFixed(1)}" stroke="#E4E8F2" stroke-width="1"/><text x="${c-7}" y="${(q+3.5).toFixed(1)}" font-size="${h}" fill="#5B5876" text-anchor="end">${s(j)}</text>`}x+=`<line x1="${c}" y1="${b.toFixed(1)}" x2="${o-m}" y2="${b.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;let F="";for(let D=0;D<n;D++){const C=c+L*D+L/2,q=C-v/2,j=B(e.totals_idr[D])??0,W=e.segments.reduce((ne,Y)=>ne+Math.abs(B(Y.values_idr[D])??0),0);let Z=0,te=0,se="";for(let ne=0;ne<e.segments.length;ne++){const Y=e.segments[ne],M=B(Y.values_idr[D])??0,K=t==="pct"?W>=.005?Math.abs(M)/W*100:0:M;if(Math.abs(K)<1e-4)continue;let U,ie;K>=0?(ie=E(Z),Z+=K,U=E(Z)):(U=E(te),te+=K,ie=E(te));const de=Math.max(1.5,ie-U),me=ne===e.segments.length-1&&K>=0?3:0;se+=`<rect x="${q.toFixed(1)}" y="${U.toFixed(1)}" width="${v.toFixed(1)}" height="${de.toFixed(1)}" rx="${me}" fill="${pa(Y,ne)}"/>`}const N=E(Z),G=t==="pct"?W>=.005?`${Math.round(Math.abs(B((O=e.segments[0])==null?void 0:O.values_idr[D])??0)/W*100)}%`:"n.a.":$t(j),ee=D===a,_=Qn(e.period_labels[D]??"",l,n),R=Math.max(13,N-6),J=Math.min(u-8,N-12),ae=Math.max(b,E(te))+4;F+=`<g class="trends-bar-col" data-trends-col="${D}" role="button" tabindex="0" aria-label="Pilih periode ${s(e.period_labels[D])}, total ${s(Ee(j))}"><rect x="${(c+L*D).toFixed(1)}" y="${u-12}" width="${L.toFixed(1)}" height="${p+38}" fill="transparent"/>`+(ee?`<rect x="${(q-4).toFixed(1)}" y="${J.toFixed(1)}" width="${(v+8).toFixed(1)}" height="${Math.max(16,ae-J).toFixed(1)}" rx="8" fill="rgba(82,102,235,0.08)" stroke="rgba(82,102,235,0.34)" stroke-dasharray="3,2"/>`:"")+se+`<text x="${C.toFixed(1)}" y="${R.toFixed(1)}" font-size="${A}" font-weight="700" fill="${ee?"#5266EB":"#1C1B29"}" text-anchor="middle">${s(G)}</text><text x="${C.toFixed(1)}" y="${d-10}" font-size="${h}" font-weight="${ee?"700":"500"}" fill="${ee?"#141D2E":"#5B5876"}" text-anchor="middle">${s(_)}</text></g>`}return{svgHtml:`<svg class="trends-chart-svg" id="trends-mix-svg" ${r?'style="min-width:580px;"':""} viewBox="0 0 ${o} ${d}" role="img" aria-label="Grafik komposisi ${s(e.metric_label)}">${x}${F}</svg>`,needsSwipe:r,hasNegGlobal:P}}function vl(e){const a=e.bridge,t=B(a.start_idr)??0,n=B(a.end_idr)??0,l=Jn[e.metric],r=[{label:`Awal: ${a.start_label}`,short:a.start_label,type:"base",y0:Math.min(0,t),y1:Math.max(0,t),val:t,detail:`Posisi awal ${a.start_label} pada cakupan ${e.entity_name}.`,entityId:e.entity_id,accountKey:l}];let o=t;for(const d of a.factors){const c=B(d.delta_idr)??0,m=o+c;r.push({label:d.label,short:d.label,type:c>=0?"pos":"neg",y0:Math.min(o,m),y1:Math.max(o,m),val:c,detail:d.detail||`Kontribusi ${d.label} pada jembatan pendorong.`,entityId:d.entity_id||e.entity_id,accountKey:d.drilldown_account_key||l}),o=m}return r.push({label:`Akhir: ${a.end_label}`,short:a.end_label,type:"end",y0:Math.min(0,n),y1:Math.max(0,n),val:n,detail:`Posisi akhir ${a.end_label} pada cakupan ${e.entity_name}.`,entityId:e.entity_id,accountKey:l}),r}function yl(e,a){const t=e.bridge;if(!t.available)return{html:`<div class="state-box trends-unavail-box" role="status"><p>${s(t.unavailable_reason||"Jembatan pendorong belum tersedia untuk cakupan dan basis pembanding ini.")}</p></div>`,nodes:[]};const n=e.higher_better??!0,l=$=>n?$>=0:$<=0,r=vl(e),o=Xn();if(o&&a.trendsMobBridgeView==="list"){const $=Math.max(Math.abs(B(t.start_idr)??0),Math.abs(B(t.end_idr)??0),1),O=Math.max(...t.factors.map(C=>Math.abs(B(C.delta_idr)??0)),1);return{html:`<div class="trends-mob-bridge-list">${r.map((C,q)=>{const j=C.type==="base"||C.type==="end",W=l(C.val),Z=Math.max(10,Math.min(100,Math.round(Math.abs(C.val)/(j?$:O)*100))),te=C.type==="base"?"#475569":C.type==="end"?"#5266EB":W?"#0F6B43":"#B42318",se=j?"":W?"is-versus vs-pos":"is-versus vs-neg",N=Ee(C.val,!j);return`
          <button type="button" class="trends-mob-bridge-row${C.type==="base"?" is-base":C.type==="end"?" is-end":""}" data-trends-bridge-idx="${q}">
            <div class="trends-mob-bridge-top">
              <strong>${s(C.label)}</strong>
              <span class="tabular ${se}" style="font-weight:700;">${s(N)}</span>
            </div>
            <div class="trends-mob-bridge-track">
              <div class="trends-mob-bridge-fill" style="width:${Z}%; background:${te};"></div>
            </div>
            <div class="trends-mob-bridge-detail">${s(C.detail)}</div>
          </button>
        `}).join("")}</div>`,nodes:r}}const d=500,c=268,m=16,u=16,g=32,k=44,p=d-m-u,y=c-g-k,w=Math.min(0,...r.map($=>$.y0)),P=Math.max(0,...r.map($=>$.y1)),S=P>0?P*1.16:1,E=w<0?w*1.18:0,b=Math.max(1,S-E),L=$=>g+(S-$)/b*y,v=L(0),h=p/r.length,A=Math.min(54,Math.max(24,h*.62));let x=`<line x1="${m}" y1="${v.toFixed(1)}" x2="${d-u}" y2="${v.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;r.forEach(($,O)=>{const D=m+h*O+h/2,C=D-A/2,q=L($.y1),j=L($.y0),W=Math.max(4,j-q),Z=l($.val),te=$.type==="base"?"#475569":$.type==="end"?"#5266EB":Z?"#0F6B43":"#B42318";if(O<r.length-1){const _=($.type==="base",$.val>=0?$.y1:$.y0),R=L(_),J=m+h*(O+1)+h/2-A/2;x+=`<line x1="${(C+A).toFixed(1)}" y1="${R.toFixed(1)}" x2="${J.toFixed(1)}" y2="${R.toFixed(1)}" stroke="#94A3B8" stroke-dasharray="3,2" stroke-width="1"/>`}const se=$.type==="base"||$.type==="end",N=`${!se&&$.val>0?"+":""}${$t($.val)}`,G=se?"#141D2E":Z?"#0F6B43":"#B42318",ee=$.short.length>11?`${$.short.slice(0,10)}.`:$.short;x+=`<g class="trends-bridge-bar" data-trends-bridge-idx="${O}" role="button" tabindex="0" aria-label="${s($.label)} ${s(Ee($.val,!se))}"><rect x="${C.toFixed(1)}" y="${q.toFixed(1)}" width="${A.toFixed(1)}" height="${W.toFixed(1)}" rx="4" fill="${te}"/><text x="${D.toFixed(1)}" y="${Math.max(14,q-7).toFixed(1)}" font-size="10" font-weight="700" fill="${G}" text-anchor="middle">${s(N)}</text><text x="${D.toFixed(1)}" y="${c-16}" font-size="9.5" font-weight="${$.type==="end"?"700":"500"}" fill="${$.type==="end"?"#141D2E":"#5B5876"}" text-anchor="middle">${s(ee)}</text></g>`});const F=`<svg class="trends-chart-svg" id="trends-bridge-svg"${o?' style="min-width:480px;"':""} viewBox="0 0 ${d} ${c}" role="img" aria-label="Grafik jembatan pendorong kinerja">${x}</svg>`;return{html:o?`<div class="trends-swipe-cue">Geser grafik jembatan ke samping untuk membaca seluruh faktor.</div><div class="trends-chart-scroll-x">${F}</div>`:F,nodes:r}}function hl(e,a){const n=ml()&&a.trendsMobSuppView==="cards",l=Math.max(0,e.period_labels.length-1),r=e.higher_better??!0;if(n){const u=e.segments.map((y,w)=>{const P=y.values_idr[l]??null,S=re(y.prior_change_pct,!0,r),E=re(y.yoy_change_pct,!0,r),b=re(y.span_change_pct,!0,r);return`
          <button type="button" class="trends-mob-seg-card" data-trends-seg-idx="${w}">
            <div class="trends-mob-seg-top">
              <span class="trends-mob-seg-name">
                <span class="trends-legend-swatch" style="background:${pa(y,w)};"></span>
                <span>${s(y.label)}</span>
              </span>
              <span class="trends-mob-seg-val tabular">${s(Ee(P))}</span>
            </div>
            <div class="trends-mob-seg-metrics">
              <div class="trends-mob-seg-m">
                <small>Overhead</small>
                <strong class="tabular ${y.overhead_ratio_pct===null?"val-na":""}">${s($e(y.overhead_ratio_pct,!1))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>Periode Lalu</small>
                <strong class="tabular ${S}">${s($e(y.prior_change_pct,!0))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>YoY</small>
                <strong class="tabular ${E}">${s($e(y.yoy_change_pct,!0))}</strong>
              </div>
            </div>
            <div class="trends-mob-seg-foot">
              <span>${s(y.tag||e.segment_type_label)} | Tren rentang: <strong class="tabular ${b}">${s($e(y.span_change_pct,!0))}</strong></span>
              <span>Rincian</span>
            </div>
          </button>
        `}).join(""),g=e.totals_row,k=g.values_idr[l]??null,p=`
      <div class="trends-mob-seg-card is-total">
        <div class="trends-mob-seg-top">
          <span class="trends-mob-seg-name"><span>${s(g.label)}</span></span>
          <span class="trends-mob-seg-val tabular">${s(Ee(k))}</span>
        </div>
        <div class="trends-mob-seg-metrics">
          <div class="trends-mob-seg-m">
            <small>Overhead</small>
            <strong class="tabular ${g.overhead_ratio_pct===null?"val-na":""}">${s($e(g.overhead_ratio_pct,!1))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>Periode Lalu</small>
            <strong class="tabular ${re(g.prior_change_pct,!0,r)}">${s($e(g.prior_change_pct,!0))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>YoY</small>
            <strong class="tabular ${re(g.yoy_change_pct,!0,r)}">${s($e(g.yoy_change_pct,!0))}</strong>
          </div>
        </div>
        <div class="trends-mob-seg-foot">
          <span>Tren rentang: <strong class="tabular ${re(g.span_change_pct,!0,r)}">${s($e(g.span_change_pct,!0))}</strong></span>
          <span class="tabular">Porsi 100%</span>
        </div>
      </div>
    `;return`<div class="trends-mob-seg-cards">${u}${p}</div>`}const o=e.period_labels.map((u,g)=>`<th scope="col" class="num${g===l?" col-focus":""}">${s(Qn(u,!1,e.period_labels.length))}</th>`).join(""),d=e.segments.map((u,g)=>{const k=e.period_labels.map((p,y)=>{const w=u.values_idr[y]??null;return`<td class="num${y===l?" col-focus":""}${w===null?" val-na":""}">${s(Ee(w))}</td>`}).join("");return`
        <tr class="is-clickable" data-trends-seg-idx="${g}" role="button" tabindex="0">
          <th scope="row" class="trends-sticky-col">
            <div class="trends-row-seg">
              <span class="trends-legend-swatch" style="background:${pa(u,g)};"></span>
              <span>${s(u.label)}</span>
              ${u.tag?`<span class="trends-row-tag">${s(u.tag)}</span>`:""}
            </div>
          </th>
          ${k}
          <td class="num ${u.overhead_ratio_pct===null?"val-na":""}">${s($e(u.overhead_ratio_pct,!1))}</td>
          <td class="num ${re(u.prior_change_pct,!0,r)}">${s($e(u.prior_change_pct,!0))}</td>
          <td class="num ${re(u.yoy_change_pct,!0,r)}">${s($e(u.yoy_change_pct,!0))}</td>
          <td class="num ${re(u.span_change_pct,!0,r)}">${s($e(u.span_change_pct,!0))}</td>
        </tr>
      `}).join(""),c=e.totals_row,m=e.period_labels.map((u,g)=>`<td class="num${g===l?" col-focus":""}">${s(Ee(c.values_idr[g]??null))}</td>`).join("");return`
    <div class="table-scroll">
      <table class="trends-fin-table" aria-label="Suplemen kinerja per ${s(e.segment_type_label)}">
        <thead>
          <tr>
            <th scope="col" class="trends-sticky-col">${s(e.segment_type_label)}</th>
            ${o}
            <th scope="col" class="num">Overhead</th>
            <th scope="col" class="num">Periode Lalu</th>
            <th scope="col" class="num">YoY</th>
            <th scope="col" class="num">Tren Rentang</th>
          </tr>
        </thead>
        <tbody>
          ${d}
          <tr class="is-total">
            <th scope="row" class="trends-sticky-col">${s(c.label)}</th>
            ${m}
            <td class="num ${c.overhead_ratio_pct===null?"val-na":""}">${s($e(c.overhead_ratio_pct,!1))}</td>
            <td class="num ${re(c.prior_change_pct,!0,r)}">${s($e(c.prior_change_pct,!0))}</td>
            <td class="num ${re(c.yoy_change_pct,!0,r)}">${s($e(c.yoy_change_pct,!0))}</td>
            <td class="num ${re(c.span_change_pct,!0,r)}">${s($e(c.span_change_pct,!0))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `}function kl(e){const a=e.balance_3p,t=e.liquidity_ratios.map(r=>`
      <div class="trends-ratio-box">
        <div>
          <strong class="trends-ratio-title">${s(r.label)}</strong>
          <small>${s(r.subtitle)}</small>
        </div>
        <div class="trends-ratio-right">
          <strong class="tabular">${s(r.value_display)}</strong>
          <span class="badge ${bl(r.status_tone)}">${s(r.status_label)}</span>
        </div>
      </div>
    `).join(""),n=a.available?`<div class="table-scroll">
        <table class="trends-fin-table" aria-label="Neraca 3 Periode">
          <thead>
            <tr>
              <th scope="col" class="trends-sticky-col">Pos Neraca</th>
              ${a.labels.map(r=>`<th scope="col" class="num">${s(r)}</th>`).join("")}
              <th scope="col" class="num">Perubahan 3P</th>
            </tr>
          </thead>
          <tbody>
            ${a.rows.map(r=>{const o=r.values_idr.map(c=>`<td class="num ${c===null?"val-na":""}">${s(V(c))}</td>`).join(""),d=re(r.delta_3p_pct,!0,r.higher_better);return`
                  <tr class="${r.is_total?"is-total":""}">
                    <th scope="row" class="trends-sticky-col">${s(r.label)}</th>
                    ${o}
                    <td class="num ${d}">${s($e(r.delta_3p_pct,!0))}</td>
                  </tr>
                `}).join("")}
          </tbody>
        </table>
      </div>`:`<div class="state-box trends-unavail-box" role="status"><p>${s(a.unavailable_reason||"Neraca 3 periode tidak tersedia untuk cakupan laporan ini.")}</p></div>`,l=(e.analyst_tables??[]).map(r=>`
      <div class="trends-support-table-block">
        <h3 class="trends-support-title">${s(r.title)}</h3>
        ${r.rows.length===0?'<p class="subline">Belum ada data pada tabel pendukung ini.</p>':`<div class="table-scroll">
                <table class="trends-fin-table" aria-label="${s(r.title)}">
                  <thead>
                    <tr>${r.columns.map((o,d)=>`<th scope="col" class="${d>1?"num":""}">${s(o)}</th>`).join("")}</tr>
                  </thead>
                  <tbody>
                    ${r.rows.map(o=>`<tr>${o.map((d,c)=>{const m=xs(d,r.columns[c]??"",c,r.columns,o);return c===0?`<th scope="row">${s(m)}</th>`:`<td class="${c>1?"num ":""}${m==="n.a."?"val-na":""}">${s(m)}</td>`}).join("")}</tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </div>
    `).join("");return`
    <div class="trends-bs-grid">
      <div>${n}</div>
      <div class="trends-ratio-stack">${t}</div>
    </div>
    ${l?`<div class="trends-support-wrap">${l}</div>`:""}
  `}function Zn(e){const a=e.trendsDrawerMeta,t=e.trendsDrilldownData;let n='<p class="subline">Pilih segmen atau batang jembatan pendorong untuk memeriksa rincian jurnal sumber.</p>';if(e.trendsDrilldownLoading)n=ze(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(t){const l=t.variance_bridge.map(o=>`
        <div class="trends-drawer-stat">
          <small>${s(o.label)}</small>
          <strong class="tabular">${s(V(o.amount_idr))}</strong>
        </div>`).join(""),r=t.lines.map(o=>`
        <tr>
          <td style="white-space:nowrap;">${s(be(o.txn_date))}</td>
          <td>
            <strong>${s(o.doc_ref)}</strong>
            <div class="subline" style="margin:2px 0 0; font-size:0.74rem;">${s(o.counterparty)} | ${s(o.description)}</div>
          </td>
          <td class="num">${s(V(o.amount_idr))}</td>
        </tr>`).join("");n=`
      <div class="trends-tieout-banner ${t.summary.reconciled?"is-ok":"is-warn"}">
        <span>${t.summary.reconciled?"Rekonsiliasi Sumber Cocok (Rp 0)":`Selisih Rekonsiliasi: ${s(V(t.summary.reconciliation_diff_idr))}`}</span>
        <span class="tabular">${s(t.account_key)}</span>
      </div>
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Aktual Buku Besar</small><strong class="tabular">${s(V(t.summary.ledger_actual_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Anggaran</small><strong class="tabular">${s(V(t.summary.budget_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Selisih (BvA)</small><strong class="tabular ${re(t.summary.variance_idr,!0,!0)}">${s(V(t.summary.variance_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Jumlah Jurnal</small><strong class="tabular">${t.summary.line_count} baris</strong></div>
      </div>
      ${a!=null&&a.detail?`<p class="subline" style="margin:0 0 12px;">${s(a.detail)}</p>`:""}
      ${l?`<h4 class="trends-drawer-subhead">Jembatan Varians Akun</h4><div class="trends-drawer-meta">${l}</div>`:""}
      <div class="table-scroll">
        <table class="trends-fin-table" aria-label="Rincian jurnal sumber">
          <thead><tr><th>Tanggal</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th></tr></thead>
          <tbody>${r||'<tr><td colspan="3">Belum ada rincian jurnal untuk akun ini.</td></tr>'}</tbody>
        </table>
      </div>
    `}else a&&(n=`
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Pos Terpilih</small><strong class="tabular">${s(a.accountKey)}</strong></div>
        <div class="trends-drawer-stat"><small>Nilai Ringkasan</small><strong class="tabular">${s(Ee(a.amount))}</strong></div>
      </div>
      <p class="subline" style="margin:0;">${s(a.detail||"Rincian jurnal sumber belum tersedia pada periode ini.")}</p>
    `);return`
    <div class="trends-drawer-head">
      <div style="min-width:0;">
        <h3 id="trends-drawer-title">${s((a==null?void 0:a.title)??"Laci Audit Drill-Down")}</h3>
        <p>${s((a==null?void 0:a.subtitle)??"Verifikasi sumber jurnal Rp 0")}</p>
      </div>
      <button type="button" class="trends-drawer-close" id="btn-close-trends-drawer" aria-label="Tutup laci audit">&times;</button>
    </div>
    <div class="trends-drawer-body">${n}</div>
    <div class="trends-drawer-foot">
      <button type="button" class="btn btn-primary" id="btn-trends-ask-fiannce" ${a?"":"disabled"}>Tanya Fiannce tentang Pos Ini</button>
      <button type="button" class="btn" id="btn-trends-drawer-done">Tutup</button>
    </div>
  `}function za(e,a){const t=document.getElementById("trends-drawer-backdrop"),n=document.getElementById("trends-audit-drawer");return!t||!n?!1:(t.classList.toggle("is-open",e.trendsDrawerOpen),t.setAttribute("aria-hidden",String(!e.trendsDrawerOpen)),n.classList.toggle("is-open",e.trendsDrawerOpen),n.setAttribute("aria-hidden",String(!e.trendsDrawerOpen)),n.innerHTML=Zn(e),ei(n,e,a),!0)}function ei(e,a,t){var n,l,r;(n=e.querySelector("#btn-close-trends-drawer"))==null||n.addEventListener("click",()=>t.onCloseDrilldown()),(l=e.querySelector("#btn-trends-drawer-done"))==null||l.addEventListener("click",()=>t.onCloseDrilldown()),(r=e.querySelector("#btn-trends-ask-fiannce"))==null||r.addEventListener("click",()=>{a.trendsDrawerMeta&&t.onAskFiannce(a.trendsDrawerMeta)})}function $l(e){if(!e)return;const a=document.querySelector(".tonal-band .ctx-right");if(!a)return;const t=e.tie_out;a.innerHTML=`<span class="badge ${t.is_balanced?"is-ok":"is-warn"} tabular">Rekonsiliasi ${t.passed_count}/${t.total_count}${t.is_balanced?" Cocok (Rp 0)":""}</span>`}function He(e,a){if(e.activeTab!=="trends")return!1;const t=document.getElementById("workspace-slot");if(!t)return!1;const n=t.querySelector("#trends-root");return n&&e.trendsLoading&&e.trendsData?(n.classList.add("is-refreshing"),n.setAttribute("aria-busy","true"),!0):(ai(t,e,a),$l(e.trendsData),!0)}function ai(e,a,t){var $,O,D,C,q;if(pl(),Oa=()=>{a.activeTab==="trends"&&document.getElementById("trends-root")&&He(a,t)},a.trendsLoading&&!a.trendsData){e.innerHTML=`
      <div class="card" aria-busy="true">
        ${ze(6,"Memuat data tren perubahan dan suplemen kinerja...")}
      </div>
    `;return}if(a.trendsError&&!a.trendsData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${s(a.trendsError)}</p>
        <button type="button" class="btn btn-primary" id="btn-trends-retry">Coba Muat Ulang</button>
      </div>
    `,($=e.querySelector("#btn-trends-retry"))==null||$.addEventListener("click",()=>void t.onReloadTrends());return}const n=a.trendsData;if(!n){e.innerHTML='<div class="state-box"><p>Belum ada data tren perubahan untuk cakupan dan periode ini.</p></div>';return}const l=n.higher_better??!0,r=n.metric_available!==!1,o=cl.has(a.trendsMetric)?"":a.trendsMetric,d=`<option value="" ${o===""?"selected":""}>Pos Lainnya...</option>`+dl.map(j=>`<optgroup label="${s(j.label)}">${j.items.map(W=>`<option value="${s(W.key)}" ${o===W.key?"selected":""}>${s(W.label)}</option>`).join("")}</optgroup>`).join(""),c=n.period_labels.length,m=a.trendsFocusedIdx!==null&&a.trendsFocusedIdx>=0&&a.trendsFocusedIdx<c?a.trendsFocusedIdx:Math.max(0,c-1),u=c>0?n.totals_idr[c-1]:null,g=c>0?n.period_labels[c-1]:n.period_id,k=re(n.span_change_pct??n.span_change_idr,!0,l),p=n.span_change_idr===null&&n.span_change_pct===null?'<span class="val-na">n.a.</span>':`<span class="tabular ${k}">${s(Ee(n.span_change_idr,!0))} (${s($e(n.span_change_pct,!0))})</span>`,y=fl(n,m,a.trendsMixMode),w=gl(n,m,a.trendsMixMode),P=yl(n,a),S=re(n.bridge.net_delta_idr,!0,l),E=n.bridge.available?`Selisih Bersih: ${Ee(n.bridge.net_delta_idr,!0)}`:"Basis belum tersedia",b={span:`Jembatan Pendorong (${n.bridge.start_label} ke ${n.bridge.end_label})`,mom:`Jembatan Periode Terakhir (${n.bridge.start_label} ke ${n.bridge.end_label})`,budget:`Jembatan Deviasi vs Anggaran (${n.bridge.end_label})`},L=a.trendsSuppTab==="segments"?hl(n,a):kl(n),v=r?`<div class="trends-grid">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>Komposisi ${s(n.metric_label)} per ${s(n.segment_type_label)}</h2>
              <p class="subline">Ketuk atau pilih kolom periode untuk meninjau kontribusi rincian.</p>
            </div>
            <div class="seg-group" role="group" aria-label="Mode tampilan komposisi">
              <button type="button" class="seg-btn" data-trends-mix="rp" aria-pressed="${a.trendsMixMode==="rp"}">Nominal (Rp)</button>
              <button type="button" class="seg-btn" data-trends-mix="pct" aria-pressed="${a.trendsMixMode==="pct"}">Porsi (100%)</button>
            </div>
          </div>

          <div class="trends-chart-stage" id="trends-mix-stage">
            <div class="trends-dark-tooltip" id="trends-mix-tooltip" role="tooltip" aria-hidden="true"></div>
            ${y.needsSwipe?`<div class="trends-swipe-cue">Geser grafik ke samping untuk melihat seluruh ${c} periode.</div>`:""}
            <div class="trends-chart-scroll-x">
              ${y.svgHtml}
            </div>
          </div>

          ${w.stripHtml}
          <div class="trends-chart-legend">${w.legendHtml}</div>
        </article>

        <article class="card">
          <div class="card-head">
            <div>
              <h2>${s(b[a.trendsBridgeMode])}</h2>
              <p class="subline">Maksimal 5 faktor material utama; selisih kecil dikelompokkan ke Lainnya.</p>
            </div>
            <div class="trends-bridge-controls">
              <div class="seg-group" role="group" aria-label="Basis pembanding jembatan">
                <button type="button" class="seg-btn" data-trends-bridge="span" aria-pressed="${a.trendsBridgeMode==="span"}">Rentang</button>
                <button type="button" class="seg-btn" data-trends-bridge="mom" aria-pressed="${a.trendsBridgeMode==="mom"}">MoM</button>
                <button type="button" class="seg-btn" data-trends-bridge="budget" aria-pressed="${a.trendsBridgeMode==="budget"}">vs Anggaran</button>
              </div>
              <div class="trends-mob-bridge-switch seg-group" role="group" aria-label="Tampilan jembatan ponsel">
                <button type="button" class="seg-btn" data-trends-mob-bridge="chart" aria-pressed="${a.trendsMobBridgeView==="chart"}">Grafik</button>
                <button type="button" class="seg-btn" data-trends-mob-bridge="list" aria-pressed="${a.trendsMobBridgeView==="list"}">Daftar</button>
              </div>
            </div>
          </div>

          <div class="trends-bridge-slot">${P.html}</div>

          <div class="trends-bridge-hint">
            <span>Klik batang atau baris faktor untuk membuka laci audit jurnal sumber.</span>
            <span class="badge ${n.bridge.available?S.includes("pos")?"is-ok":S.includes("neg")?"is-danger":"":""}">
              <span class="tabular">${s(E)}</span>
            </span>
          </div>
        </article>
      </div>`:`<article class="card" style="margin-bottom:18px;">
        <div class="state-box trends-unavail-box" id="trends-metric-unavail" role="status">
          <p><strong>${s(n.metric_label)}</strong> belum tersedia pada cakupan entitas ini.</p>
          <p class="subline" style="margin:6px 0 0;">${s(n.metric_unavailable_reason||"Pilih pos Laba Rugi atau Arus Kas, atau beralih ke Unit Induk untuk melihat data Neraca.")}</p>
        </div>
      </article>`;e.innerHTML=`
    <div id="trends-root" class="trends-root ${a.trendsLoading?"is-refreshing":""}" ${a.trendsLoading?'aria-busy="true"':""}>
      ${a.trendsError?`<div class="feedback-banner is-error" role="alert"><span>${s(a.trendsError)}</span><button type="button" class="btn" id="btn-trends-retry">Muat Ulang</button></div>`:""}

      <div class="trends-toolbar" aria-label="Pemilih pos tren utama">
        <div class="trends-toolbar-left">
          <span class="trends-toolbar-label" id="lbl-trends-metric">Pos Tren Utama</span>
          <div class="trends-metric-controls">
            <div class="seg-group" role="group" aria-labelledby="lbl-trends-metric">
              ${Yn.map(j=>`<button type="button" class="seg-btn" data-trends-metric="${j.key}" aria-pressed="${a.trendsMetric===j.key}">${s(j.label)}</button>`).join("")}
            </div>
            <select id="trends-metric-more" class="trends-metric-select" aria-label="Pilih pos keuangan lainnya">
              ${d}
            </select>
          </div>
        </div>
        <div class="trends-toolbar-right">
          <div class="trends-delta-pill">
            <span>${s(g)}: <strong class="tabular">${r?s(Ee(u)):'<span class="val-na">n.a.</span>'}</strong></span>
            <span>Rentang: ${r?p:'<span class="val-na">n.a.</span>'}</span>
          </div>
          <button
            type="button"
            class="btn btn-soft"
            id="btn-trends-export"
            ${a.trendsExporting?'disabled aria-busy="true"':""}
          >${a.trendsExporting?"Mengekspor...":"Ekspor Suplemen (.xlsx)"}</button>
        </div>
      </div>

      ${v}

      <article class="card">
        <div class="card-head">
          <div class="seg-group" role="tablist" aria-label="Tab suplemen kinerja dan neraca">
            <button type="button" role="tab" class="seg-btn" data-trends-supp="segments" aria-selected="${a.trendsSuppTab==="segments"}">Suplemen Segmen</button>
            <button type="button" role="tab" class="seg-btn" data-trends-supp="balance3p" aria-selected="${a.trendsSuppTab==="balance3p"}">Neraca 3 Periode</button>
          </div>
          ${a.trendsSuppTab==="segments"&&r?`<div class="trends-mob-view-switch seg-group" role="group" aria-label="Tampilan suplemen ponsel">
                  <button type="button" class="seg-btn" data-trends-mob-view="cards" aria-pressed="${a.trendsMobSuppView==="cards"}">Kartu Ringkas</button>
                  <button type="button" class="seg-btn" data-trends-mob-view="table" aria-pressed="${a.trendsMobSuppView==="table"}">Tabel Penuh</button>
                </div>`:""}
        </div>
        ${a.trendsSuppTab==="segments"&&!r?`<div class="state-box trends-unavail-box" role="status"><p>${s(n.metric_unavailable_reason||"Suplemen segmen belum tersedia untuk pos ini pada cakupan entitas aktif.")}</p></div>`:L}
        <div class="trends-supplement-foot">
          <span>Warna hijau/merah khusus kolom pembanding versus. Nilai kosong ditampilkan sebagai "n.a.".</span>
          ${n.source_sha256?`<span class="tabular">Sumber SHA-256: ${s(n.source_sha256.slice(0,8))}</span>`:""}
        </div>
      </article>

      <div class="drawer-backdrop no-print ${a.trendsDrawerOpen?"is-open":""}" id="trends-drawer-backdrop" aria-hidden="${!a.trendsDrawerOpen}"></div>
      <aside
        class="trends-audit-drawer no-print ${a.trendsDrawerOpen?"is-open":""}"
        id="trends-audit-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="trends-drawer-title"
        aria-hidden="${!a.trendsDrawerOpen}"
      >
        ${Zn(a)}
      </aside>
    </div>
  `,(O=e.querySelector("#btn-trends-retry"))==null||O.addEventListener("click",()=>void t.onReloadTrends()),(D=e.querySelector("#btn-trends-export"))==null||D.addEventListener("click",()=>void t.onExportXlsx()),e.querySelectorAll("[data-trends-metric]").forEach(j=>{j.addEventListener("click",()=>{const W=j.dataset.trendsMetric;W&&W!==a.trendsMetric&&t.onSelectMetric(W)})}),(C=e.querySelector("#trends-metric-more"))==null||C.addEventListener("change",j=>{const W=j.target.value;W&&W!==a.trendsMetric&&t.onSelectMetric(W)}),e.querySelectorAll("[data-trends-mix]").forEach(j=>{j.addEventListener("click",()=>{const W=j.dataset.trendsMix;W&&t.onSelectMixMode(W)})}),e.querySelectorAll("[data-trends-bridge]").forEach(j=>{j.addEventListener("click",()=>{const W=j.dataset.trendsBridge;W&&W!==a.trendsBridgeMode&&t.onSelectBridgeMode(W)})}),e.querySelectorAll("[data-trends-mob-bridge]").forEach(j=>{j.addEventListener("click",()=>{const W=j.dataset.trendsMobBridge;W&&W!==a.trendsMobBridgeView&&t.onSelectMobBridgeView(W)})}),e.querySelectorAll("[data-trends-supp]").forEach(j=>{j.addEventListener("click",()=>{const W=j.dataset.trendsSupp;W&&t.onSelectSuppTab(W)})}),e.querySelectorAll("[data-trends-mob-view]").forEach(j=>{j.addEventListener("click",()=>{const W=j.dataset.trendsMobView;W&&t.onSelectMobSuppView(W)})});const h=e.querySelector("#trends-mix-svg"),A=e.querySelector("#trends-mix-tooltip"),x=e.querySelector("#trends-mix-stage"),F=typeof window<"u"&&window.matchMedia("(hover: hover)").matches;h==null||h.querySelectorAll("[data-trends-col]").forEach(j=>{const W=Number(j.dataset.trendsCol??0);F&&A&&x&&(j.addEventListener("mouseenter",()=>{h.classList.add("has-hover"),j.classList.add("is-hovered");const te=B(n.totals_idr[W])??0,se=W>0?B(n.totals_idr[W-1]):null,N=n.segments.reduce((Y,M)=>Y+Math.abs(B(M.values_idr[W])??0),0);let G="n.a.",ee="#9CB4E8";if(se!==null&&Math.abs(se)>=.005){const Y=(te-se)/Math.abs(se)*100;G=oe(Y,!0),ee=Y>.004?"#86EFAC":Y<-.004?"#FCA5A5":"#9CB4E8"}const _=n.segments.map((Y,M)=>{const K=B(Y.values_idr[W])??0,U=N>=.005?`${(Math.abs(K)/N*100).toFixed(1).replace(".",",")}%`:"n.a.";return`
              <div class="trends-tt-row">
                <span><i class="trends-tt-dot" style="background:${pa(Y,M)};"></i>${s(Y.label)}</span>
                <strong class="tabular">${s(Ee(K))} (${s(U)})</strong>
              </div>
            `}).join("");A.innerHTML=`<div class="trends-tt-title"><span>${s(n.period_labels[W]??"")}</span><span class="tabular">${s(Ee(te))}</span></div>`+_+`<div class="trends-tt-foot"><span>vs Periode Lalu</span><strong style="color:${ee};">${s(G)}</strong></div>`;const R=x.getBoundingClientRect(),J=j.getBoundingClientRect(),ae=J.left-R.left+J.width/2-115,ne=Math.max(8,Math.min(Math.max(8,R.width-240),ae));A.style.left=`${ne}px`,A.style.top="10px",A.classList.add("is-visible"),A.setAttribute("aria-hidden","false")}),j.addEventListener("mouseleave",()=>{h.classList.remove("has-hover"),j.classList.remove("is-hovered"),A.classList.remove("is-visible"),A.setAttribute("aria-hidden","true")}));const Z=()=>t.onSelectFocusedIdx(W);j.addEventListener("click",Z),j.addEventListener("keydown",te=>{(te.key==="Enter"||te.key===" ")&&(te.preventDefault(),Z())})}),e.querySelectorAll("[data-trends-bridge-idx]").forEach(j=>{const W=()=>{const Z=Number(j.dataset.trendsBridgeIdx??0),te=P.nodes[Z];te&&t.onOpenDrilldown({title:`Faktor Pendorong: ${te.label}`,subtitle:`${n.metric_label} | ${n.entity_name}`,amount:String(te.val),detail:te.detail,entityId:te.entityId,accountKey:te.accountKey})};j.addEventListener("click",W),j.addEventListener("keydown",Z=>{(Z.key==="Enter"||Z.key===" ")&&(Z.preventDefault(),W())})}),e.querySelectorAll("[data-trends-seg-idx]").forEach(j=>{const W=()=>{const Z=Number(j.dataset.trendsSegIdx??0),te=n.segments[Z];if(!te)return;const se=te.values_idr[Math.max(0,c-1)]??null;t.onOpenDrilldown({title:te.label,subtitle:`${n.segment_type_label} | ${n.metric_label} | ${g}`,amount:se,detail:te.is_elimination?"Baris eliminasi transaksi antarunit untuk menjaga konsolidasi grup seimbang Rp 0.":`Rincian sumber jurnal ${te.label} untuk pos ${n.metric_label} periode ${g}.`,entityId:te.entity_id||n.entity_id,accountKey:te.drilldown_account_key||Jn[n.metric]})};j.addEventListener("click",W),j.addEventListener("keydown",Z=>{(Z.key==="Enter"||Z.key===" ")&&(Z.preventDefault(),W())})}),(q=e.querySelector("#trends-drawer-backdrop"))==null||q.addEventListener("click",()=>t.onCloseDrilldown());const T=e.querySelector("#trends-audit-drawer");T&&ei(T,a,t)}const Xa=document.getElementById("app"),i=gn();let La=0,Ta=0,Ca=0,oa=0,Ma=0,Da=0,Ra=0,Ba=0,ga=0,Ia=0,$a=null,_a=null,ca=null,De=null;function ti(){_a!==null&&(window.clearTimeout(_a),_a=null)}function Zt(){try{return new Intl.DateTimeFormat("id-ID",{hour:"2-digit",minute:"2-digit"}).format(new Date)}catch{return""}}function I(e,a){i.feedback={tone:e,text:a}}function _t(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function ni(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function _l(e){const a=document.getElementById("print-report");if(!a)return;ni();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const l=e==="landscape"?193:280,r=l*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(o=>{const d=o.querySelector(".print-chapter-fit");if(!d)return;const c=Math.max(d.scrollHeight,d.getBoundingClientRect().height);if(c>r&&c>0){const m=Math.max(.48,Math.min(1,(r-2)/c));d.style.transform=`scale(${m.toFixed(4)})`,d.style.transformOrigin="top left",d.style.width=`${(100/m).toFixed(3)}%`,o.style.height=`${l}mm`,o.style.overflow="hidden",o.dataset.printScale=m.toFixed(4)}else o.style.maxHeight=`${l}mm`,o.style.overflow="hidden",o.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function en(e,a){a?i.kpiSlots[e]=a:delete i.kpiSlots[e],yi(i.kpiSlots)}function ii(){ti(),va(null),Se();const e=i.demoStatus,a=i.onboardingStatus;Object.assign(i,gn()),i.demoStatus=e,i.onboardingStatus=a,ca=null;const t=document.getElementById("print-report");t&&(t.innerHTML="")}function X(e){return e instanceof Ye&&e.status===401?(ii(),I("error",e.detail),f(),!0):!1}function Fa(){const e=Ge(i);if(!e)return;const a=Ya();a.includes(i.cycle)||(i.cycle=a[0]),e.periods.length>0&&(i.period=qa(i.period,i.cycle,e.periods))}async function qe(){var a;if(!i.session||!i.companyId||!i.entityId)return;const e=++La;i.monLoading=!0,i.monError=null,f();try{const[t,n,l,r,o]=await Promise.all([H.getMonitoringOverview(i.companyId,i.entityId,{start_date:i.monStartDate,end_date:i.monEndDate}),H.getMonitoringPayables(i.companyId,i.entityId,{status:i.monStatusFilter,search:i.monSearch||void 0}),H.getMonitoringInvoiceDrafts(i.companyId,i.entityId,"all").catch(()=>null),H.getMonitoringAr(i.companyId,i.entityId).catch(()=>null),H.getBankRecon(i.companyId,i.entityId).catch(()=>null)]);if(e!==La)return;i.monOverview=t,i.monPayables=n,i.monInvoiceDrafts=l,i.monArAging=r,i.monBankRecon=o;const d=i.monChartMode==="monthly"?((a=t.monthly_series)==null?void 0:a.length)??0:i.monChartMode==="daily"?t.daily_series.length:t.weekly_series.length;i.monChartIdx=Math.max(0,d-1),n.invoices.length>0&&!n.invoices.some(c=>c.invoice_id===i.monSelectedInvoiceId)&&(i.monSelectedInvoiceId=n.invoices[0].invoice_id)}catch(t){if(e!==La||X(t))return;i.monError=t instanceof Error?t.message:"Gagal memuat data pemantauan kas."}finally{e===La&&(i.monLoading=!1,f())}}const wl=24,Re=new Map,Va=new Map;function xl(){return`${i.companyId}|${i.entityId}|${i.cycle}|${i.period}|${i.trendsRange}|${i.trendsMetric}|${i.trendsBridgeMode}`}function ma(){return`${i.companyId}::${i.entityId}::${i.cycle}::${i.period}`}function Se(){Re.clear(),Va.clear()}function an(e,a){for(Re.has(e)&&Re.delete(e),Re.set(e,a);Re.size>wl;){const t=Re.keys().next().value;if(t===void 0)break;Re.delete(t)}}function tn(e,a){var r,o,d;i.closeChecklist=a,i.workspace=e,$a=ma(),i.draft=ki(e.draft),i.draftDirty=!1,i.conflict409=null,i.simResult=null,i.simError=null,i.lastRun=null,i.repSelectedPubId=null,i.repPublication=null,i.repPubError=null;const t=((o=(r=e.report.comparison)==null?void 0:r.trend_series)==null?void 0:o.labels.length)??0;i.repTrendIdx=Math.max(0,t-1);const n=e.report.sections.some(c=>c.key==="Ringkasan_Grup");i.analystSubTab==="Ringkasan_Grup"&&!n&&(i.analystSubTab="Laba_Rugi");const l=e.report.sections.find(c=>c.key===i.analystSubTab)??e.report.sections[0];i.selectedRowKey=((d=l==null?void 0:l.rows[0])==null?void 0:d.key)??null}async function si(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=ma(),a=Re.get(e);if(!i.closeChecklist)if(a!=null&&a.closeChecklist)i.closeChecklist=a.closeChecklist,f();else{const t=oa;H.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).then(n=>{if(t!==oa||ma()!==e)return;i.closeChecklist=n;const l=Re.get(e);l&&(l.closeChecklist=n),i.activeTab==="analyst"&&f()}).catch(()=>{})}ra()}function Lt(){return i.workspace&&$a===ma()?Promise.resolve():Ke(!0,!1)}async function Ke(e=!1,a=!1){if(!i.session||!i.companyId||!i.entityId)return;i.draftDirty&&!e&&I("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const t=ma(),n=++oa;if(!a){const r=Re.get(t);if(r){i.workLoading=!1,i.workError=null,tn(r.workspace,r.closeChecklist),an(t,r),f(),i.activeTab==="analyst"&&si();return}}i.workLoading=!0,i.workError=null,f();const l=i.activeTab==="analyst";try{const[r,o]=await Promise.all([H.getWorkspace(i.companyId,i.entityId,i.cycle,i.period),l?H.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).catch(()=>null):Promise.resolve(null)]);if(n!==oa)return;an(t,{workspace:r,closeChecklist:o}),tn(r,o)}catch(r){if(n!==oa||X(r))return;i.workError=r instanceof Error?r.message:"Gagal memuat kertas kerja analis."}finally{n===oa&&(i.workLoading=!1,f())}}async function nn(e){var t,n;const a=++Ma;if(i.repSelectedPubId=e,i.repPubError=null,!e){i.repPublication=null,i.repPubLoading=!1,f();return}i.repPubLoading=!0,f();try{const l=await H.getPublication(i.companyId,i.entityId,i.cycle,i.period,e);if(a!==Ma)return;i.repPublication=l;const r=((n=(t=l.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;i.repTrendIdx=Math.max(0,r-1)}catch(l){if(a!==Ma||X(l))return;i.repPubError=l instanceof Error?l.message:"Gagal memuat edisi terbitan."}finally{a===Ma&&(i.repPubLoading=!1,f())}}function li(e,a,t){const n=e;n[a]=t}function sn(e,a){if(!i.planData)return;const t=i.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?i.planData.scenarios[t]=e:i.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(i.planData.scenario_comparison=a)}function Sl(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function ln(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function Ua(){var o,d,c;const e=((o=i.planData)==null?void 0:o.scenarios.find(m=>m.scenario_key===i.planScenarioKey))??((d=i.planData)==null?void 0:d.scenarios[0]);if(!e){i.planDraftDrivers={},i.planDraftMethod=ln(i.planMode),i.planDraftMethodConfig=null,i.planDraftOverrides={},i.planDirty=!1;return}const a=Hn(e,{},(c=i.planData)==null?void 0:c.scored_drivers),t={...e.drivers};for(const m of a)li(t,m.key,m.value);i.planDraftDrivers=t;const n=Sl(e.method_config);i.planDraftMethodConfig=n;const l=e.active_method??(i.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;i.planDraftMethod=ln(i.planMode,l);const r={};for(const[m,u]of Object.entries(e.overrides??{}))r[m]={...u};i.planDraftOverrides=r,i.planDirty=!1}function El(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=B(i.planDraftDrivers.revenue_growth_pct)??0,n=B(i.planDraftDrivers.cogs_ratio_pct)??40,l=B(i.planDraftDrivers.opex_change_pct)??2,r=Math.round(B(i.planDraftDrivers.working_capital_days)??-6),o={},d=o,c=e.drivers;for(const[u,g]of Object.entries(c))g!==void 0&&(d[u]=g);if(a)o.revenue_growth_pct=t.toFixed(2),o.cogs_ratio_pct=n.toFixed(2),o.opex_change_pct=l.toFixed(2),o.working_capital_days=String(r),"volume_growth_pct"in c&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(o.fixed_cost_growth_pct=l.toFixed(2));else if("volume_growth_pct"in d&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(o.fixed_cost_growth_pct=l.toFixed(2)),"ar_days"in d&&"ap_days"in d){const u=Math.max(0,Math.round(B(o.ap_days)??24)),g=Math.max(0,Math.min(180,u+r));o.ar_days=String(g)}const m={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,method:i.planDraftMethod,drivers:o,overrides:i.planDraftOverrides};if(i.planDraftMethodConfig){const u={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(g=>({key:g.key,label:g.label,coa_code:g.coa_code,monthly_idr:g.monthly_idr,justification:g.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}};m.method_config=u}return a&&(m.plan_mode=i.planMode,m.cadence=i.planCadence),m}async function Fe(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Ta;i.planLoading=!0,i.planError=null,f();try{const a=await H.getPlanning(i.companyId,i.entityId,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:void 0,plan_mode:i.planMode,cadence:i.planCadence});if(e!==Ta)return;if(i.planData=a,a.fiscal_year&&(i.planFiscalYear=a.fiscal_year),i.planMode==="forecast"&&a.cutoff_period&&(i.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===i.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(i.planScenarioKey=t)}Ua()}catch(a){if(e!==Ta||X(a))return;i.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===Ta&&(i.planLoading=!1,f())}}async function Ne(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Ca;i.planSourceLoading=!0,f();try{const a=await H.getSources(i.companyId,i.entityId);if(e!==Ca)return;i.planSourceData=a}catch(a){if(e!==Ca||X(a))return;I("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===Ca&&(i.planSourceLoading=!1,f())}}async function Al(){const[e,a]=await Promise.all([H.getDemoStatus().catch(()=>({demo_enabled:!1,roles:[]})),H.getOnboardingStatus().catch(()=>null)]);i.demoStatus=e,a&&(i.onboardingStatus=a),i.session||f()}async function Ve(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Da;i.notifLoading=!0,i.notifDrawerOpen&&f();try{const a=await H.getNotifications(i.companyId,i.entityId,{status:i.notifStatusFilter,category:i.notifCategoryFilter});if(e!==Da)return;i.notifUnreadCount=a.unread_count,i.notifItems=a.items}catch(a){if(e!==Da||X(a))return}finally{e===Da&&(i.notifLoading=!1,f())}}async function Ze(){if(!i.session)return;const e=++Ra;i.approvalsLoading=!0,i.notifDrawerOpen&&i.pendingApprovals.length===0&&f();try{const a=await H.listPendingApprovals({entity_id:"",status:"pending",limit:50});if(e!==Ra)return;i.pendingApprovals=Array.isArray(a.items)?a.items:[]}catch(a){if(e!==Ra||X(a))return}finally{e===Ra&&(i.approvalsLoading=!1,f())}}async function Pl(e,a,t){if(!(!i.session||i.session.is_demo||i.approvalBusyCode)){i.approvalBusyCode=e,f();try{const n=t?{decision:a,note:t}:{decision:a},l=await H.decideApprovalTicket(e,n);I(a==="approve"?"ok":"info",l.message||`Tiket ${e} berhasil ${a==="approve"?"disetujui":"ditolak"}.`),Se(),await Ze(),i.workspace&&await Ke(!0,!0)}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:`Gagal memproses keputusan untuk tiket ${e}.`)}finally{i.approvalBusyCode=null,f()}}}async function lt(e){const a=e||i.adminAlertEntityId||i.entityId||i.companyId;if(!(!i.session||!i.companyId||!a)){i.adminAlertEntityId=a,i.alertRulesLoading=!0,f();try{const t=await H.getAlertRules(i.companyId,a);i.alertRulesCanEdit=t.can_edit,i.alertRulesIsCustomized=!!t.is_customized,i.alertRules=t.rules,i.waBinding=t.wa_binding}catch(t){if(X(t))return}finally{i.alertRulesLoading=!1,f()}}}async function ra(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=++Ba,a=i.companyId,t=i.entityId,n=/^\d{4}-\d{2}$/.test(i.period)?i.period:void 0;i.entityNotesLoading=!0,i.entityNotesError=null,i.activeTab==="analyst"&&Ue(i,_e)||f();try{const l=await H.listEntityContextNotes(a,t,{period_id:n,include_inactive:!1});if(e!==Ba||i.companyId!==a||i.entityId!==t)return;i.entityContextNotes=l.notes}catch(l){if(e!==Ba||X(l))return;i.entityNotesError=l instanceof Error?l.message:"Gagal memuat catatan konteks unit."}finally{e===Ba&&(i.entityNotesLoading=!1,i.activeTab==="analyst"&&Ue(i,_e)||f())}}async function sa(){var e;if((e=i.session)!=null&&e.is_admin){i.adminContextLoading=!0,i.adminContextError=null,f();try{const a=await H.listAdminContext({include_inactive:!0});i.adminContextEntries=a.entries}catch(a){if(X(a))return;i.adminContextError=a instanceof Error?a.message:"Gagal memuat entri konteks perusahaan."}finally{i.adminContextLoading=!1,f()}}}async function rt(){var e;if((e=i.session)!=null&&e.is_admin){i.adminTracesLoading=!0,i.adminTracesError=null,f();try{i.adminLlmTraces=await H.listAdminLlmTraces(50),i.adminExpandedTraceId=null}catch(a){if(X(a))return;i.adminTracesError=a instanceof Error?a.message:"Gagal memuat kuota dan jejak LLM."}finally{i.adminTracesLoading=!1,f()}}}async function fa(){var e;if((e=i.session)!=null&&e.is_admin){i.adminKnowledgeLoading=!0,i.adminSemanticLoading=!0,i.adminKnowledgeError=null,i.adminSemanticError=null,f();try{const[a,t]=await Promise.all([H.listKnowledgeDocs().catch(n=>(X(n)||(i.adminKnowledgeError=n instanceof Error?n.message:"Gagal memuat dokumen pengetahuan perusahaan."),null)),H.listSemanticMetrics().catch(n=>(X(n)||(i.adminSemanticError=n instanceof Error?n.message:"Gagal memuat kamus metrik resmi."),null))]);a&&(i.adminKnowledgeDocs=Array.isArray(a.items)?a.items:[]),t&&(i.adminSemanticVersion=t.version??"",i.adminSemanticMetrics=Array.isArray(t.metrics)?t.metrics:[])}finally{i.adminKnowledgeLoading=!1,i.adminSemanticLoading=!1,f()}}}async function la(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLlmProfilesLoading=!0,f();try{const[a,t]=await Promise.all([H.getAdminLlmProfiles(),H.getAdminLlmConfig().catch(()=>null)]);i.adminLlmProfiles=a.profiles,i.adminLlmChain=a.chain,t&&(i.adminLlmConfig=t)}catch(a){if(X(a))return;I("error",a instanceof Error?a.message:"Gagal memuat profil penyedia LLM.")}finally{i.adminLlmProfilesLoading=!1,f()}}}async function ja(){var e;if((e=i.session)!=null&&e.is_admin){i.adminSchedulerLoading=!0,f();try{i.adminScheduler=await H.getAdminScheduler()}catch(a){if(X(a))return;I("error",a instanceof Error?a.message:"Gagal memuat status penjadwal WIB.")}finally{i.adminSchedulerLoading=!1,f()}}}async function ot(){var e;if((e=i.session)!=null&&e.is_admin){i.adminBotStatusLoading=!0,f();try{i.adminBotStatus=await H.getAdminBotStatus()}catch(a){if(X(a))return;I("error",a instanceof Error?a.message:"Gagal memeriksa status gateway WhatsApp.")}finally{i.adminBotStatusLoading=!1,f()}}}async function ea(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLoading=!0,f();try{const[a,t,n,l,r,o]=await Promise.all([H.getAdminUsers(),H.getAdminEntities(),H.getAdminLlmProfiles().catch(()=>null),H.getAdminLlmConfig().catch(()=>null),H.getAdminScheduler().catch(()=>null),H.getAdminBotStatus().catch(()=>null)]);i.adminUsers=a.users,i.adminEntities=t.entities,n&&(i.adminLlmProfiles=n.profiles,i.adminLlmChain=n.chain),l&&(i.adminLlmConfig=l),r&&(i.adminScheduler=r),o&&(i.adminBotStatus=o)}catch(a){if(X(a))return;I("error",a instanceof Error?a.message:"Gagal memuat data Admin.")}finally{i.adminLoading=!1,f()}}}async function We(e=!1){if(!i.session||!i.companyId||!i.entityId)return;const a=xl();if(!e){const n=Va.get(a);if(n){++ga,i.trendsData=n,i.trendsLoading=!1,i.trendsError=null;const l=n.period_labels.length;l>0&&(i.trendsFocusedIdx===null||i.trendsFocusedIdx>=l)&&(i.trendsFocusedIdx=l-1),He(i,Pe)||f();return}}const t=++ga;i.trendsLoading=!0,i.trendsError=null,He(i,Pe)||f();try{const n=await H.getTrendsEarningsSupplement({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period||void 0,range_months:i.trendsRange,metric:i.trendsMetric,bridge_mode:i.trendsBridgeMode});if(t!==ga)return;Va.set(a,n),i.trendsData=n;const l=n.period_labels.length;l>0&&(i.trendsFocusedIdx===null||i.trendsFocusedIdx>=l)&&(i.trendsFocusedIdx=l-1)}catch(n){if(t!==ga||X(n))return;i.trendsError=n instanceof Error?n.message:"Gagal memuat data tren perubahan kinerja."}finally{t===ga&&(i.trendsLoading=!1,He(i,Pe)||f())}}async function Ll(e){var t;const a=++Ia;i.trendsDrawerMeta=e,i.trendsDrawerOpen=!0,i.trendsDrilldownLoading=!0,i.trendsDrilldownData=null,za(i,Pe)||f(),(t=document.getElementById("btn-close-trends-drawer"))==null||t.focus();try{const n=await H.getAccountDrilldown(i.companyId,e.entityId||i.entityId,i.cycle,i.period,e.accountKey);if(a!==Ia)return;i.trendsDrilldownData=n}catch(n){if(a!==Ia||X(n))return;I("error",n instanceof Error?n.message:"Gagal memuat rincian jurnal sumber.")}finally{a===Ia&&(i.trendsDrilldownLoading=!1,za(i,Pe)||f())}}async function Tl(){if(!(!i.session||!i.companyId||!i.entityId||i.trendsExporting)){i.trendsExporting=!0,f();try{const e=`veriFAT_Tren_${i.entityId}_${i.period}_${i.trendsMetric}.xlsx`;await H.downloadTrendsSupplementXlsx({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period||void 0,range_months:i.trendsRange,metric:i.trendsMetric,bridge_mode:i.trendsBridgeMode},e),I("ok",`Berkas Excel (${e}) berhasil diunduh.`)}catch(e){if(X(e))return;I("error",e instanceof Error?e.message:"Gagal mengekspor suplemen tren perubahan.")}finally{i.trendsExporting=!1,f()}}}async function Ka(){i.activeTab==="monitoring"?await qe():i.activeTab==="planning"?i.planSubView==="whatif"?await Lt():await Promise.all([Fe(),Ne()]):i.activeTab==="trends"?await We():i.activeTab==="admin"?await ea():await Ke(!0)}function rn(){i.draftDirty||(i.draftDirty=!0,Xa.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function ri(){var a;const e=i.monSelectedInvoiceId;if(e){const t=Xa.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function oi(){var a;const e=i.selectedRowKey;if(e){const t=Xa.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function dt(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function ka(){const e=Ge(i);if(!e){i.assistantCycle=i.cycle,i.assistantPeriod=i.period;return}const a=Ya();i.assistantCycle=a.includes(i.cycle)?i.cycle:a[0],i.assistantPeriod=e.periods.length>0?qa(i.period,i.assistantCycle,e.periods):i.period}const je={async onLogin(e,a){i.feedback=null;try{const t=await H.login({username:e,password:a});i.session=t.session;const n=t.session.scopes[0];if(!n){I("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),f();return}i.companyId=n.company_id,i.entityId=n.entity_id,Fa(),ka(),i.activeTab="monitoring",ca=null,I("ok",`Selamat datang, ${t.session.full_name}.`),f(),Ve(),Ze(),await Ka()}catch(t){I("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),f()}},async onDemoLogin(e){i.feedback=null;try{const a=await H.demoLogin(e);i.session=a.session;const t=a.session.scopes[0];if(!t){I("warn","Akun demo belum memiliki cakupan entitas."),f();return}i.companyId=t.company_id,i.entityId=t.entity_id,Fa(),ka(),i.activeTab="monitoring",ca=null,I("info",`Masuk dalam Mode Demo (Baca Saja): ${a.session.full_name}.`),f(),Ve(),Ze(),await Ka()}catch(a){I("error",a instanceof Error?a.message:"Gagal masuk ke mode demo."),f()}},async onBootstrapOnboarding(e){var a;i.feedback=null,i.onboardingSubmitting=!0,f();try{const t=await H.bootstrapOnboarding(e);i.session=t.session,i.onboardingStatus={initialized:!0,demo_enabled:!!((a=i.demoStatus)!=null&&a.demo_enabled),has_admin_user:!0,company_id:t.session.company_id,company_name:e.company_name};const n=t.session.scopes[0];n&&(i.companyId=n.company_id,i.entityId=n.entity_id,Fa(),ka()),i.activeTab="monitoring",ca=null,I("ok",`Perusahaan ${e.company_name} berhasil diinisialisasi. Selamat datang, ${t.session.full_name}.`),f(),Ve(),Ze(),await Ka()}catch(t){I("error",t instanceof Error?t.message:"Gagal melakukan aktivasi perusahaan baru."),f()}finally{i.onboardingSubmitting=!1}},async onLogout(){try{await H.logout()}catch{}ii(),I("info","Anda telah keluar dari sesi veriFAT Web."),f()},onSelectTab(e){i.activeTab=e,i.unitPopoverOpen=!1,i.analystDropdownOpen=!1,i.mobileAnalystSheetOpen=!1,i.mobileSheetOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.trendsDrawerOpen=!1,i.planCommitModalOpen=!1,i.feedback=null,f(),e==="monitoring"&&!i.monOverview?qe():e==="planning"?i.planSubView==="whatif"?Lt():(i.planData||Fe(),i.planSourceData||Ne()):e==="trends"?i.trendsData||We():e==="admin"?ea():(e==="analyst"||e==="reporting")&&(i.workspace?e==="analyst"&&si():Ke(!0,!1))},onSelectEntity(e,a){e!==i.companyId&&Va.clear(),i.companyId=e,i.entityId=a,i.unitPopoverOpen=!1,i.analystDropdownOpen=!1,i.mobileAnalystSheetOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.trendsDrawerOpen=!1,i.planCommitModalOpen=!1,Fa(),ka(),i.monOverview=null,i.monPayables=null,i.trendsData=null,i.trendsError=null,i.trendsFocusedIdx=null,i.trendsDrilldownData=null,i.trendsDrawerMeta=null,i.planData=null,i.planSourceData=null,i.planUploadPreview=null,i.planErpResult=null,i.planDirty=!1,i.workspace=null,$a=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.notifItems=[],i.alertRules=[],i.entityContextNotes=[],i.entityNoteEditingId=null,i.entityNotesError=null,i.assistantError=null,i.feedback=null,f(),Me(i,{scrollBottom:!1}),Ve(),Ze(),Ka()},onSelectCycle(e){i.cycle=e,i.unitPopoverOpen=!1,i.analystDrawerOpen=!1;const a=Ge(i);a&&a.periods.length>0&&(i.period=qa(i.period,e,a.periods)),i.workspace=null,$a=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.trendsData=null,i.trendsFocusedIdx=null,i.trendsDrawerOpen=!1,f(),i.activeTab==="trends"?We():(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&Ke(!0)},onSelectPeriod(e){i.period=e,i.analystDrawerOpen=!1,i.workspace=null,$a=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.entityNoteEditingId=null,i.trendsData=null,i.trendsFocusedIdx=null,i.trendsDrawerOpen=!1,f(),i.activeTab==="trends"?We():(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&Ke(!0)},onSelectTrendsRange(e){i.trendsRange!==e&&(i.trendsRange=e,i.trendsFocusedIdx=null,We())},onToggleUnitPopover(e){var a;i.unitPopoverOpen=e,e&&(i.analystDropdownOpen=!1,gt(!1)),bt(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleAnalystDropdown(e){var a;i.analystDropdownOpen=e,e&&(i.unitPopoverOpen=!1,bt(!1)),gt(e),e||(a=document.getElementById("btn-analyst-dropdown"))==null||a.focus()},onToggleMobileSheet(e){var a,t;i.mobileSheetOpen=e,e&&(i.mobileAnalystSheetOpen=!1,Ut(!1)),qt(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()},onToggleMobileAnalystSheet(e){var a,t;i.mobileAnalystSheetOpen=e,e&&(i.mobileSheetOpen=!1,qt(!1)),Ut(e),e?(a=document.getElementById("btn-close-analyst-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-analyst"))==null||t.focus()},onToggleNotifDrawer(e){var a,t;i.notifDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1),Ot(e),e?(Ve(),Ze(),(a=document.getElementById("btn-close-notif"))==null||a.focus()):(t=document.getElementById("btn-notif-bell"))==null||t.focus()},onToggleAssistant(e){var a;if(ti(),e){i.assistantClosing=!1,i.assistantOpen=!0,i.unitPopoverOpen=!1,i.mobileSheetOpen=!1,i.notifDrawerOpen=!1,Ot(!1),Me(i,{forceScrollBottom:!0})||f(),window.setTimeout(()=>{const t=document.getElementById("assistant-input");t&&!t.disabled&&t.focus()},40);return}i.assistantOpen=!1,i.assistantClosing=!0,Me(i,{scrollBottom:!1})?_a=window.setTimeout(()=>{i.assistantClosing=!1,Me(i,{scrollBottom:!1}),_a=null},220):(i.assistantClosing=!1,f()),(a=document.getElementById("assistant-launcher"))==null||a.focus()},onToggleAssistantExpand(e){i.assistantExpanded=e,Me(i,{scrollBottom:!1})||f()},onToggleAssistantQuickPrompts(e){i.assistantQuickPromptsOpen=e,Me(i,{scrollBottom:!1})||f()},onChangeAssistantCycle(e){const a=Ge(i);i.assistantCycle=e,a&&a.periods.length>0&&(i.assistantPeriod=qa(i.assistantPeriod,e,a.periods)),Me(i,{scrollBottom:!1})},onChangeAssistantPeriod(e){i.assistantPeriod=e,Me(i,{scrollBottom:!1})},async onSendAssistantMessage(e){if(i.assistantSending||!i.session)return;const a=e.trim();if(!a)return;const t=i.companyId,n=i.entityId,l=i.assistantCycle,r=i.assistantPeriod;i.assistantThread.push({kind:"message",id:`u-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"user",text:a,timestamp:Zt(),entity_id:n,period_id:r}),i.assistantSending=!0,i.assistantError=null,Me(i,{forceScrollBottom:!0})||f();try{const o=await H.sendAssistantChat({message:a,company_id:t,entity_id:n,cycle:l,period_id:r});if(!i.session)return;i.assistantThread.push({kind:"message",id:`b-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"bot",text:o.reply_text,timestamp:Zt(),entity_id:o.entity_id||n,period_id:o.period_id||r,llm_mode:o.llm_mode,graph_used:o.graph_used,tools_called:o.tools_called,citations:Array.isArray(o.citations)?o.citations:[],entities_analyzed:Array.isArray(o.entities_analyzed)?o.entities_analyzed:[],source_sha256:o.source_sha256,audit_status:o.audit_status,blocked:o.blocked,security_category:o.security_category})}catch(o){if(X(o))return;o instanceof Ye&&o.status===429?i.assistantError=o.detail||"Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai.":i.assistantError=o instanceof Error?o.message:"Gagal memperoleh jawaban dari Fiannce."}finally{i.assistantSending=!1,i.session&&(Me(i)||f())}},async onChangeNotifFilter(e,a){i.notifStatusFilter=e,i.notifCategoryFilter=a,await Ve()},async onActNotification(e,a){try{await H.actOnNotification(i.companyId,i.entityId,e,a),I("ok",a.action==="resolve"?"Notifikasi ditandai selesai.":a.action==="snooze"?"Notifikasi ditunda selama 24 jam.":"Notifikasi ditandai sudah dibaca."),await Ve()}catch(t){if(X(t))return;I("error",t instanceof Error?t.message:"Gagal memperbarui status notifikasi."),f()}},async onEvaluateAlerts(){var e;if(!((e=i.session)!=null&&e.is_demo)){i.notifEvaluating=!0,f();try{const a=await H.evaluateAlerts(i.companyId,i.entityId,{}),t=a.created_notifications??0;I("ok",a.message||`Evaluasi pengingat selesai (${t} notifikasi baru).`),await Ve()}catch(a){if(X(a))return;I("error",a instanceof Error?a.message:"Gagal menjalankan evaluasi pengingat.")}finally{i.notifEvaluating=!1,f()}}},onDecideApproval:Pl,onToggleAssistantCitation(e){i.assistantExpandedCitationMsgId=i.assistantExpandedCitationMsgId===e?null:e,Me(i,{scrollBottom:!1})||f()}};async function Cl(e){var a;if(!((a=i.session)!=null&&a.is_demo)){i.simLoading=!0,i.simError=null,f();try{const t=await H.simulate(i.companyId,i.entityId,i.cycle,i.period,{assumptions:e});i.simResult=t,i.draft&&(i.draft.simulation={...e},i.draftDirty=!0),I("ok",`Simulasi untuk cakupan ${t.scope} selesai dihitung.`)}catch(t){if(X(t))return;i.simError=t instanceof Error?t.message:"Gagal menjalankan simulasi."}finally{i.simLoading=!1,f()}}}const _e={onReloadWorkspace:(e=!1)=>((e||!i.draftDirty)&&Se(),Ke(e,!0)),onSelectSubTab(e){var t,n;i.analystSubTab=e,i.analystDrawerOpen=!1;const a=(t=i.workspace)==null?void 0:t.report.sections.find(l=>l.key===e);a&&(i.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),Ss(i,_e)||f()},onToggleCloseChecklist(e){i.closeChecklistCollapsed=e,Fn(e)||f()},onToggleEntityNotes(e){i.entityNotesCollapsed=e,Dn(e)||f(),!e&&i.entityContextNotes.length===0&&!i.entityNotesLoading&&ra()},onReloadEntityNotes:ra,onStartEditEntityNote(e){var a;i.entityNoteEditingId=e,Ue(i,_e)||f(),e&&((a=document.getElementById("en-content"))==null||a.focus())},async onCreateEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Ue(i,_e)||f();try{await H.createEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId=null,I("ok","Catatan konteks unit berhasil ditambahkan."),await ra(),f()}catch(a){if(X(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menyimpan catatan konteks unit."}finally{i.entityNotesSaving=!1,Ue(i,_e)||f()}},async onUpdateEntityNote(e,a){i.entityNotesSaving=!0,i.entityNotesError=null,Ue(i,_e)||f();try{await H.updateEntityContextNote(i.companyId,i.entityId,e,a),i.entityNoteEditingId=null,I("ok","Catatan konteks unit berhasil diperbarui."),await ra(),f()}catch(t){if(X(t))return;i.entityNotesError=t instanceof Error?t.message:"Gagal memperbarui catatan konteks unit."}finally{i.entityNotesSaving=!1,Ue(i,_e)||f()}},async onDeleteEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Ue(i,_e)||f();try{await H.deleteEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId===e&&(i.entityNoteEditingId=null),I("ok","Catatan konteks unit berhasil dihapus."),await ra(),f()}catch(a){if(X(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menghapus catatan konteks unit."}finally{i.entityNotesSaving=!1,Ue(i,_e)||f()}},onSelectComparator(e){i.comparator=e,vt(i,_e)||f()},onSelectOpenPeriodBasis(e){i.openPeriodBasis=e,vt(i,_e)||f()},async onOpenDrilldown(e){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,f();try{i.drilldownData=await H.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,e)}catch(a){if(X(a))return;I("error",a instanceof Error?a.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,f()}},onCloseDrilldown(){i.drilldownOpen=!1,f()},async onUpdateCloseStep(e,a,t){try{i.closeChecklist=await H.updateCloseChecklistStep(i.companyId,i.entityId,i.cycle,i.period,e,a,{status:t});const n=Re.get(ma());n&&(n.closeChecklist=i.closeChecklist),I("ok","Status daftar periksa tutup buku diperbarui."),f()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal memperbarui daftar periksa tutup buku."),f()}},onSelectRow(e){var a;i.selectedRowKey=e,i.analystDrawerOpen=!0,ya(i,_e,!0)||f(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;i.analystDrawerOpen=!0,ya(i,_e,!0)||f(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){i.analystDrawerOpen=!1,ya(i,_e,!1)||f(),oi()},onSelectLedgerIdx(e){i.selectedLedgerIdx=e,ya(i,_e,!0)||f()},onUpdateRowNote(e,a,t){if(!i.draft)return;const n=i.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,i.draft.row_notes[e]=n,rn()},onAddCorrection(e){if(!i.draft)return;const a=i.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?i.draft.corrections[a]=e:i.draft.corrections.push(e),i.draftDirty=!0,I("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),f()},onRemoveCorrection(e){i.draft&&(i.draft.corrections.splice(e,1),i.draftDirty=!0,f())},onUpdateCandidate(e,a,t){if(!i.draft)return;const n=i.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},i.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(i.draftDirty=!0,f()):rn()},async onAnalyzeFindings(e){if(!(!i.workspace||!i.draft)){e?i.analyzingFindings=!0:i.analyzingAllFindings=!0,f();try{const a=await H.analyzeFindings(i.companyId,i.entityId,i.cycle,i.period,e);let t=0;if(a.findings)for(const[n,l]of Object.entries(a.findings))Array.isArray(l)&&(i.draft.findings[n]=dt(l),t+=1);else a.section&&Array.isArray(a.candidates)?(i.draft.findings[a.section]=dt(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(i.draft.findings[e]=dt(a.candidates),t=1);t>0?(i.draftDirty=!0,I("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):I("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(X(a))return;I("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{i.analyzingFindings=!1,i.analyzingAllFindings=!1,f()}}},async onSaveDraft(){if(!(!i.workspace||!i.draft))try{const e=await H.saveDraft(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp,draft:i.draft});i.workspace.revision=e.revision,i.draftDirty=!1,i.conflict409=null,Se(),I("ok",`Draf revisi ${e.revision} tersimpan.`),f()}catch(e){if(X(e))return;if(e instanceof Ye&&e.status===409){i.conflict409=e.detail,I("error",e.detail),f();return}I("error",e instanceof Error?e.message:"Gagal menyimpan draf."),f()}},onTogglePdf(e){i.pdfPref=e,I("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),f()},async onApproveCorrections(){if(i.workspace)try{const e=await H.approveCorrections(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp});I("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),Se(),await Ke(!0,!0)}catch(e){if(X(e))return;I("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),f()}},async onRunChecks(){if(i.workspace)try{const e=await H.runChecks(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,pdf:i.pdfPref,source_stamp:i.workspace.source_stamp});i.lastRun=e,i.workspace.report=e.report,Se(),I(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),f()}catch(e){if(X(e))return;I("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),f()}},onOpenReporting(){je.onSelectTab("reporting")},async onSubmitApproval(e,a){var t;if(!(!i.workspace||(t=i.session)!=null&&t.is_demo||i.approvalSubmitting)&&!(i.draftDirty||i.conflict409)){i.approvalSubmitting=!0,f();try{const n=await H.submitApprovalTicket({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period,action_type:e,expected_revision:i.workspace.revision,...a?{run_id:a}:{}}),l=e==="publish_report"?"penerbitan laporan resmi":"pengesahan koreksi";I("ok",`Tiket persetujuan ${n.ticket.ticket_code} untuk ${l} berhasil diajukan (${n.wa_notified_count} penerima WhatsApp diberitahu).`),await Ze()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Pengajuan persetujuan gagal dikirim.")}finally{i.approvalSubmitting=!1,f()}}}},Pe={onReloadTrends:()=>We(!0),async onSelectMetric(e){i.trendsMetric=e,i.trendsFocusedIdx=null,await We()},onSelectMixMode(e){i.trendsMixMode=e,He(i,Pe)||f()},async onSelectBridgeMode(e){i.trendsBridgeMode=e,await We()},onSelectSuppTab(e){i.trendsSuppTab=e,He(i,Pe)||f()},onSelectMobSuppView(e){i.trendsMobSuppView=e,He(i,Pe)||f()},onSelectMobBridgeView(e){i.trendsMobBridgeView=e,He(i,Pe)||f()},onSelectFocusedIdx(e){i.trendsFocusedIdx=e,He(i,Pe)||f()},onExportXlsx:Tl,onOpenDrilldown:Ll,onCloseDrilldown(){i.trendsDrawerOpen=!1,za(i,Pe)||f()},onAskFiannce(e){i.trendsDrawerOpen=!1,za(i,Pe),ka(),je.onToggleAssistant(!0);const a=`Jelaskan rincian dan penyebab perubahan untuk ${e.title} (${e.accountKey}) pada ${e.subtitle}.`;je.onSendAssistantMessage(a)}};function Ml(e){if(i.activeTab==="monitoring"){Cs(e,i,{onReload:qe,async onDateRangeChange(a,t){i.monDateError=null,i.monStartDate=a,i.monEndDate=t,await qe()},onDateValidationError(a){i.monDateError=a,f()},async onChartModeChange(a){var n,l,r,o;if(i.monChartMode=a,a==="monthly"){const d=Date.parse(`${i.monStartDate}T00:00:00Z`),c=Date.parse(`${i.monEndDate}T00:00:00Z`);if((Number.isFinite(d)&&Number.isFinite(c)?(c-d)/864e5:0)<58&&(i.monStartDate!=="2026-01-01"||i.monEndDate!=="2026-12-31")){i.monDateError=null,i.monStartDate="2026-01-01",i.monEndDate="2026-12-31",await qe();return}}const t=a==="monthly"?((l=(n=i.monOverview)==null?void 0:n.monthly_series)==null?void 0:l.length)??0:a==="daily"?((r=i.monOverview)==null?void 0:r.daily_series.length)??0:((o=i.monOverview)==null?void 0:o.weekly_series.length)??0;i.monChartIdx=Math.max(0,t-1),f()},onSelectChartIdx(a){i.monChartIdx=a,f()},async onFilterPayables(a,t){i.monStatusFilter=a,i.monSearch=t,await qe()},onSelectInvoice(a){var t;i.monSelectedInvoiceId=a,i.monDrawerOpen=!0,yt(i)||f(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){i.monDrawerOpen=!1,yt(i)||f(),ri()},onChangeKpiSlots:en,async onDecideInvoiceDraft(a,t,n){try{await H.decideMonitoringInvoiceDraft(i.companyId,i.entityId,a,{action:t,note:n}),I("ok",t==="approve"?"Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan.":"Draf faktur WhatsApp telah ditolak."),await qe()}catch(l){if(X(l))return;I("error",l instanceof Error?l.message:"Gagal memproses keputusan draf faktur."),f()}},onSelectMonOpsTab(a){i.monOpsTab=a,f()},async onImportBankStatement(a,t){try{const n=await H.importBankStatements(i.companyId,i.entityId,{source_format:t,content_text:a});I("ok",`Mutasi ${n.source_format.toUpperCase()}: ${n.inserted_count} baris diimpor, ${n.auto_matched_count} cocok otomatis, ${n.skipped_duplicate_count} duplikat dilewati.`),await qe()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal mengimpor mutasi bank."),f()}},async onConfirmBankMatch(a,t,n){try{await H.confirmBankMatch(i.companyId,i.entityId,{statement_line_id:a,target_type:"manual",target_ref:n,status:t}),I("ok","Status rekonsiliasi mutasi bank berhasil diperbarui."),await qe()}catch(l){if(X(l))return;I("error",l instanceof Error?l.message:"Gagal memperbarui rekonsiliasi bank."),f()}}});return}if(i.activeTab==="admin"){const a=()=>{if(De){const t=document.getElementById(De);De=null,t==null||t.focus()}};fs(e,i,{onSelectAdminTab(t){var n;if(i.adminTab=t,i.adminDrawer=null,i.adminModal=null,f(),t==="llm")i.adminLlmSubTab==="profiles"&&i.adminLlmProfiles.length===0?la():i.adminLlmSubTab==="context"&&i.adminContextEntries.length===0?sa():i.adminLlmSubTab==="traces"&&!i.adminLlmTraces?rt():i.adminLlmSubTab==="knowledge"&&(i.adminKnowledgeDocs.length===0||i.adminSemanticMetrics.length===0)&&fa();else if(t==="alerts"){const l=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;lt(l),ja(),ot()}},onSelectAdminLlmSubTab(t){i.adminLlmSubTab=t,i.adminContextEditingId=null,i.adminExpandedTraceId=null,f(),t==="profiles"&&i.adminLlmProfiles.length===0?la():t==="context"&&i.adminContextEntries.length===0?sa():t==="traces"?rt():t==="knowledge"&&fa()},onReloadAdminContext:sa,onStartEditAdminContext(t){var n;i.adminContextEditingId=t,f(),t&&((n=document.getElementById("adm-ctx-title"))==null||n.focus())},async onCreateAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,f();try{await H.createAdminContext(t),i.adminContextEditingId=null,I("ok","Entri konteks perusahaan berhasil ditambahkan."),await sa()}catch(n){if(X(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menambah konteks perusahaan.",I("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},async onUpdateAdminContext(t,n){i.adminContextSaving=!0,i.adminContextError=null,f();try{await H.updateAdminContext(t,n),i.adminContextEditingId=null,I("ok","Entri konteks perusahaan berhasil diperbarui."),await sa()}catch(l){if(X(l))return;i.adminContextError=l instanceof Error?l.message:"Gagal memperbarui konteks perusahaan.",I("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},async onDeleteAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,f();try{await H.deleteAdminContext(t),i.adminContextEditingId===t&&(i.adminContextEditingId=null),I("ok","Entri konteks perusahaan berhasil dihapus."),await sa()}catch(n){if(X(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menghapus konteks perusahaan.",I("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},onReloadAdminTraces:rt,onToggleTraceExpand(t){i.adminExpandedTraceId=i.adminExpandedTraceId===t?null:t,f()},onReloadAdminKnowledge:fa,async onCreateKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,f();try{const n=await H.createKnowledgeDoc(t);I("ok",`Dokumen "${n.doc.title}" berhasil disimpan (${n.chunk_count} potongan terindeks).`),await fa()}catch(n){if(X(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menambah dokumen pengetahuan.",I("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,f()}},async onDeleteKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,f();try{await H.deleteKnowledgeDoc(t),I("ok","Dokumen pengetahuan perusahaan berhasil dihapus."),await fa()}catch(n){if(X(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menghapus dokumen pengetahuan.",I("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,f()}},onSelectAdminAlertsSubTab(t){var n;if(i.adminAlertsSubTab=t,f(),t==="rules"){const l=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;i.alertRules.length===0&&lt(l)}else t==="gateway_scheduler"&&(i.adminScheduler||ja(),i.adminBotStatus||ot())},onReloadAdmin:ea,onReloadBotStatus:ot,onFilterUsers(t){const n=document.activeElement,l=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminUserSearch=t.q),t.status!==void 0&&(i.adminUserStatusFilter=t.status),t.entity_id!==void 0&&(i.adminUserEntityFilter=t.entity_id),f(),l){const o=document.getElementById(l);o==null||o.focus(),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onFilterEntities(t){const n=document.activeElement,l=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminEntitySearch=t.q),t.level!==void 0&&(i.adminEntityLevelFilter=t.level),t.status!==void 0&&(i.adminEntityStatusFilter=t.status),f(),l){const o=document.getElementById(l);o==null||o.focus(),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onOpenDrawer(t,n){n&&(De=n),i.adminDrawer=t,f()},onCloseDrawer(){i.adminDrawer=null,f(),a()},onOpenModal(t,n){n&&(De=n),i.adminModal=t,f()},onCloseModal(){i.adminModal=null,f(),a()},async onCreateUser(t){try{await H.createAdminUser(t),i.adminDrawer=null,I("ok",`Operator ${t.username} berhasil ditambahkan.`),await ea()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal menambahkan operator."),f()}},async onUpdateUser(t,n){i.adminUserSavingId=t,f();try{const l=await H.updateAdminUser(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?l.user:r),i.adminDrawer=null,i.adminModal=null,I("ok",`Data operator ${l.user.username} berhasil diperbarui.`)}catch(l){if(X(l))return;I("error",l instanceof Error?l.message:"Gagal memperbarui operator.")}finally{i.adminUserSavingId=null,f()}},async onDeleteUser(t){try{const n=await H.deleteAdminUser(t);i.adminUsers=i.adminUsers.filter(l=>l.user_id!==t),i.adminModal=null,I("ok",`Operator ${n.username} berhasil dihapus permanen.`)}catch(n){if(X(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal menghapus operator.")}finally{f()}},async onCreateEntity(t){try{await H.upsertAdminEntity(t),i.adminDrawer=null,Se();const n=await H.getSession().catch(()=>null);n&&(i.session=n),I("ok",`Entitas ${t.entity_name} berhasil ditambahkan.`),await ea()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal menambahkan entitas."),f()}},async onUpdateEntity(t,n){try{await H.updateAdminEntity(t,n),i.adminDrawer=null,i.adminModal=null,Se();const l=await H.getSession().catch(()=>null);l&&(i.session=l),I("ok",`Entitas ${t} berhasil diperbarui.`),await ea()}catch(l){if(X(l))return;i.adminModal=null,I("error",l instanceof Error?l.message:"Gagal memperbarui entitas."),f()}},async onDeleteEntity(t){try{const n=await H.deleteAdminEntity(t);i.adminModal=null,Se();const l=await H.getSession().catch(()=>null);l&&(i.session=l),I("ok",`Entitas ${n.entity_name} berhasil dihapus permanen.`),await ea()}catch(n){if(X(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal menghapus entitas."),f()}},async onCreateLlmProfile(t){i.adminLlmSaving=!0,f();try{const n=await H.createAdminLlmProfile(t);i.adminDrawer=null,I("ok",`Profil LLM ${n.profile.profile_name} berhasil ditambahkan.`),await la()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal menambahkan profil LLM.")}finally{i.adminLlmSaving=!1,f()}},async onUpdateLlmProfile(t,n){i.adminLlmSaving=!0,f();try{const l=await H.updateAdminLlmProfile(t,n);i.adminDrawer=null,I("ok",`Profil LLM ${l.profile.profile_name} berhasil diperbarui.`),await la()}catch(l){if(X(l))return;I("error",l instanceof Error?l.message:"Gagal memperbarui profil LLM.")}finally{i.adminLlmSaving=!1,f()}},async onDeleteLlmProfile(t){try{await H.deleteAdminLlmProfile(t),i.adminModal=null,I("ok","Profil LLM berhasil dihapus."),await la()}catch(n){if(X(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal menghapus profil LLM."),f()}},async onTestLlmProfile(t){i.adminLlmTestingProfileId=t,f();try{const n=await H.testAdminLlmProfile(t);I(n.ok?"ok":"warn",n.message),await la()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal menguji koneksi profil LLM.")}finally{i.adminLlmTestingProfileId=null,f()}},async onResetLlmDeterministic(){try{const t=await H.resetAdminLlmProfilesDeterministic();i.adminLlmProfiles=t.profiles,i.adminLlmChain=t.chain,i.adminModal=null,I("ok","Penyedia LLM aktif dikembalikan ke Mode Deterministik.")}catch(t){if(X(t))return;i.adminModal=null,I("error",t instanceof Error?t.message:"Gagal mereset penyedia LLM.")}finally{f()}},async onSelectAdminAlertEntity(t){i.adminAlertEntityId=t,await lt(t)},async onSaveAlertRules(t,n){i.alertRulesSaving=!0,f();try{const l=await H.updateAlertRules(i.companyId,t,{rules:n});i.alertRulesCanEdit=l.can_edit??i.alertRulesCanEdit,i.alertRulesIsCustomized=!!(l.is_customized??!0),i.alertRules=l.rules,l.wa_binding&&(i.waBinding=l.wa_binding),I("ok",`Pengaturan 5 aturan pengingat untuk ${t} berhasil disimpan.`)}catch(l){if(X(l))return;I("error",l instanceof Error?l.message:"Gagal menyimpan pengaturan pengingat.")}finally{i.alertRulesSaving=!1,f()}},async onResetAlertRules(t){try{const n=await H.resetAlertRules(i.companyId,t);i.alertRulesIsCustomized=!!(n.is_customized??!1),i.alertRules=n.rules,i.adminModal=null,I("ok",`Aturan pengingat ${t} dikembalikan ke bawaan sistem.`)}catch(n){if(X(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal mereset aturan pengingat.")}finally{f()}},async onCloneAlertRules(t,n){try{const l=await H.cloneAlertRules(i.companyId,t,n);i.adminModal=null,I("ok",`Aturan pengingat berhasil disalin ke ${l.count} entitas.`)}catch(l){if(X(l))return;i.adminModal=null,I("error",l instanceof Error?l.message:"Gagal menyalin aturan pengingat.")}finally{f()}},async onBindAdminUserWa(t,n,l){i.adminWaSavingUserId=t,f();try{const r=await H.bindAdminUserWhatsapp(t,{whatsapp_e164:n,...l??{}});i.adminUsers=i.adminUsers.map(o=>o.user_id===t?{...o,wa_bound:r.bound,wa_masked_number:r.masked_number,wa_preferences:r.wa_preferences??o.wa_preferences}:o),i.adminDrawer=null,I("ok",`Nomor WhatsApp ${r.masked_number??""} berhasil ditautkan untuk operator.`)}catch(r){if(X(r))return;I("error",r instanceof Error?r.message:"Gagal menautkan nomor WhatsApp operator.")}finally{i.adminWaSavingUserId=null,f()}},async onUpdateAdminUserWaPrefs(t,n){i.adminWaSavingUserId=t,f();try{const l=await H.updateAdminUserWhatsappPreferences(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?{...r,wa_bound:l.bound,wa_masked_number:l.masked_number,wa_preferences:l.wa_preferences??r.wa_preferences}:r),i.adminDrawer=null,I("ok","Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.")}catch(l){if(X(l))return;I("error",l instanceof Error?l.message:"Gagal menyimpan preferensi pesan otonom WhatsApp.")}finally{i.adminWaSavingUserId=null,f()}},async onUnbindAdminUserWa(t){i.adminWaSavingUserId=t,f();try{await H.unbindAdminUserWhatsapp(t),i.adminUsers=i.adminUsers.map(n=>n.user_id===t?{...n,wa_bound:!1,wa_masked_number:null}:n),i.adminModal=null,I("info","Tautan nomor WhatsApp operator telah dicabut.")}catch(n){if(X(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal mencabut tautan WhatsApp operator.")}finally{i.adminWaSavingUserId=null,f()}},async onTestAdminUserWa(t){i.adminWaTestingUserId=t,f();try{const n=await H.testAdminUserWhatsapp(t);I(n.ok?"ok":"warn",n.message)}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal mengirim pesan uji WhatsApp.")}finally{i.adminWaTestingUserId=null,f()}},async onSaveScheduler(t){i.adminSchedulerSaving=!0,f();try{i.adminScheduler=await H.updateAdminScheduler(t),I("ok","Pengaturan penjadwal otomatis WIB berhasil disimpan.")}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan penjadwal WIB.")}finally{i.adminSchedulerSaving=!1,f()}},async onRunSchedulerNow(t,n,l){i.adminSchedulerRunningJob=t,f();try{const r=await H.runAdminSchedulerNow({job_type:t,entity_id:l??null,dry_run:n});I(r.status==="ok"?"ok":"warn",r.summary),await ja()}catch(r){if(X(r))return;I("error",r instanceof Error?r.message:"Gagal menjalankan pekerjaan penjadwal.")}finally{i.adminSchedulerRunningJob=null,f()}},onToggleSchedulerDryRun(t){i.adminSchedulerDryRun=t},onReloadScheduler:ja});return}if(i.activeTab==="planning"){Vs(e,i,{onReload:async()=>{await Promise.all([Fe(),Ne()])},async onSelectMode(a){i.planMode=a,i.planSubView=a,i.planCommitModalOpen=!1,i.feedback=null,await Fe()},onSelectSubView(a){if(i.planCommitModalOpen=!1,i.feedback=null,a==="whatif"){i.planSubView="whatif",f(),Lt();return}const t=i.planMode!==a;i.planSubView=a,i.planMode=a,t||!i.planData?Fe():f()},onRunSimulation:Cl,onReloadWorkspace:()=>(Se(),Ke(!0,!0)),async onSelectFiscalYear(a){i.planFiscalYear=a;const t=i.planCutoffPeriod.slice(5,7)||"09";i.planCutoffPeriod=`${a}-${t}`,i.planCommitModalOpen=!1,await Fe()},async onSelectCutoff(a){i.planCutoffPeriod=a,await Fe()},async onSelectCadence(a){i.planCadence=a,await Fe()},onSelectScenario(a){i.planScenarioKey=a,Ua(),f()},onToggleDock(a){i.planDockOpen=a,f()},onSelectDockTab(a){i.planDockTab=a,f(),a==="sources"&&!i.planSourceData&&Ne()},onToggleGroup(a){i.planCollapsedGroups[a]=!i.planCollapsedGroups[a],f()},onChangeDriver(a,t){li(i.planDraftDrivers,a,t),i.planDirty=!0},onSelectMethod(a){i.planDraftMethod=a,i.planDraftMethodConfig&&(i.planMode==="budget"?i.planDraftMethodConfig.budget_method=a:i.planDraftMethodConfig.forecast_method=a),i.planDirty=!0,f()},onChangeZbbPackage(a,t,n){if(!i.planDraftMethodConfig)return;const l=i.planDraftMethodConfig.zbb_packages.find(r=>r.key===a);if(l){if(t==="monthly_idr"){const r=B(n);if(r===null)return;l.monthly_idr=Math.max(0,r*1e6).toFixed(2);const o=i.planDraftMethodConfig.zbb_packages.reduce((d,c)=>d+(B(c.monthly_idr)??0),0);i.planDraftMethodConfig.zbb_total_monthly_idr=o.toFixed(2)}else l.justification=n.slice(0,180);i.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!i.planDraftMethodConfig)return;const n=B(t);n!==null&&(a==="fixed_opex_monthly_idr"?i.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):i.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),i.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!i.planDraftMethodConfig)return;const n=B(t);n!==null&&(i.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),i.planDirty=!0)},onChangeCellOverride(a,t,n){const l=B(n);if(l===null)return;const r=(l*1e6).toFixed(2),o=i.planDraftOverrides[a]??{};i.planDraftOverrides[a]={...o,[t]:r},i.planDirty=!0,f()},async onSaveScenario(){var t,n;const a=((t=i.planData)==null?void 0:t.scenarios.find(l=>l.scenario_key===i.planScenarioKey))??((n=i.planData)==null?void 0:n.scenarios[0]);if(a){i.planSaving=!0,f();try{const l=El(a),r=await H.savePlanningScenario(i.companyId,i.entityId,i.planScenarioKey,l);sn(r.scenario,r.scenario_comparison),Ua(),I("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(l){if(X(l))return;I("error",l instanceof Error?l.message:"Gagal menyimpan draf perencanaan.")}finally{i.planSaving=!1,f()}}},async onAutoFill(a,t,n){var l,r,o;i.planSaving=!0,f();try{const d=!!((r=(l=i.planData)==null?void 0:l.scored_drivers)!=null&&r.length||(o=i.planData)!=null&&o.plan_mode),c={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};d&&(c.plan_mode=i.planMode,c.cadence=i.planCadence),i.planDraftMethodConfig&&(c.method_config={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(g=>({key:g.key,label:g.label,coa_code:g.coa_code,monthly_idr:g.monthly_idr,justification:g.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}});const m=await H.autoFillPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,c);sn(m.scenario,m.scenario_comparison),Ua();const u=m.scenario.summary.active_forecast_months;I("ok",`Isi cepat (${m.strategy}) selesai diterapkan pada ${u} bulan.`)}catch(d){if(X(d))return;I("error",d instanceof Error?d.message:"Gagal menjalankan isi cepat.")}finally{i.planSaving=!1,f()}},onToggleCommitModal(a){var t;i.planCommitModalOpen=a,f(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus())},async onCommitVersion(a,t){i.planSaving=!0,f();try{const n=await H.commitPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,basis_type:a,note:t||void 0});i.planCommitModalOpen=!1,i.workspace=null,Se(),I("ok",a==="budget"?`Anggaran Resmi FY ${i.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await Fe()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{i.planSaving=!1,f()}},async onUpdateSourceMode(a,t){try{await H.updateSourceMode(i.companyId,i.entityId,{source_type:a,...t??{}}),I("ok",`Pengaturan sumber data (${a}) berhasil disimpan.`),await Ne()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan sumber data."),f()}},async onTriggerLiveSync(a,t){i.planLiveSyncBusy=!0,f();try{const n=await H.syncLiveSource(i.companyId,i.entityId,{source_type:a,test_only:t});i.planLiveSyncResult=n,n.status==="preview_ready"&&n.preview&&(i.planUploadPreview=n.preview),!t&&n.ok&&Se(),I(n.ok?"ok":"warn",n.message),await Ne()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal menjalankan sinkronisasi sumber data live.")}finally{i.planLiveSyncBusy=!1,f()}},async onUploadPreview(a,t,n,l,r){try{const o=await H.uploadSourcePreview(i.companyId,i.entityId,{filename:a,source_format:t,default_period_id:n,content_text:l,content_base64:r});i.planUploadPreview=o,I(o.ready_to_commit?"ok":"warn",`Pratinjau ${o.filename}: ${o.valid_row_count} baris valid, ${o.unmapped_row_count} belum terpetakan.`),f()}catch(o){if(X(o))return;I("error",o instanceof Error?o.message:"Gagal memproses pratinjau berkas."),f()}},async onCommitUpload(a){try{const t=await H.commitSourceUpload(i.companyId,i.entityId,a,{allow_partial:!1});i.planUploadPreview=null,Se();const n=t.rows_written??t.valid_row_count??0;I("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([Ne(),Fe()])}catch(t){if(X(t))return;I("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),f()}},async onSyncErp(a){var t,n;try{const l=(n=(t=i.planSourceData)==null?void 0:t.oauth_connections)==null?void 0:n[a],r=l!=null&&l.connected?"fetch_trial_balance":"check_connection",o=await H.syncErpSource(i.companyId,i.entityId,{source_type:a,action:r,period_id:i.period.length===7?i.period:"2026-09"});i.planErpResult=o,r==="fetch_trial_balance"&&Se(),I("info",o.message),f()}catch(l){if(X(l))return;I("error",l instanceof Error?l.message:"Gagal menguji koneksi ERP."),f()}},async onConnectErpSandbox(a){try{const t=await H.startErpOAuth(i.companyId,i.entityId,a,"sandbox"),n=await H.completeErpOAuth(i.companyId,i.entityId,a,t.state,"sandbox-code");I("ok",n.message),await Ne()}catch(t){if(X(t))return;I("error",t instanceof Error?t.message:"Gagal mengaktifkan Mode Sandbox ERP."),f()}},async onDisconnectErpOAuth(a){try{await H.disconnectErpOAuth(i.companyId,i.entityId,a),I("info","Koneksi OAuth ERP telah diputuskan."),await Ne()}catch(t){if(X(t))return;I("error",t instanceof Error?t.message:"Gagal memutuskan koneksi OAuth ERP."),f()}}});return}if(i.activeTab==="analyst"){Es(e,i,_e);return}if(i.activeTab==="trends"){ai(e,i,Pe);return}ol(e,i,{onSelectChapter(a){i.repChapter=a,f()},onSelectNeracaView(a){i.repNeracaView=a,f()},onSelectPrintOrientation(a){i.printOrientation=a,_t(a),f()},onChangeKpiSlots:en,onSelectPublication:nn,async onPublish(a){if(i.workspace)try{const t=await H.publish(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,run_id:a});Se(),await Ke(!0,!0),await nn(t.id),I("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),f()}catch(t){if(X(t))return;I("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),f()}},onSelectTrendIdx(a){i.repTrendIdx=a,f()},onSelectWaterfallIdx(a){i.repWaterfallIdx=a,f()},onTriggerPrint(a){_t(i.printOrientation),rl(i,a)&&(_l(i.printOrientation),window.print())},onToggleWaPanel(){i.repWaPanelOpen=!i.repWaPanelOpen,f()},onToggleWaApproved(a){i.repWaApproved=a,f()},async onNotifyWa(a,t){try{const n=await H.notifyPublicationWa(i.companyId,i.entityId,i.cycle,i.period,a,{wa_distribution_approved:i.repWaApproved,dry_run:t});i.repWaPreview=n,I(n.mode==="blocked"?"warn":"ok",t?"Pratinjau pesan WhatsApp bebas PII berhasil dibuat.":n.mode==="sent"?"Ringkasan laporan resmi berhasil dikirim via WhatsApp.":`Pengiriman WhatsApp tertahan (${n.gateway_status}).`),f()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal memproses notifikasi WhatsApp."),f()}},async onDownloadXlsx(a,t){try{const n=`veriFAT_${i.entityId}_${i.period}_v${t}.xlsx`;await H.downloadPublicationXlsx(i.companyId,i.entityId,i.cycle,i.period,a,n),I("ok",`Berkas Excel (${n}) berhasil diunduh.`),f()}catch(n){if(X(n))return;I("error",n instanceof Error?n.message:"Gagal mengunduh berkas Excel."),f()}},async onOpenDrilldown(a){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,f();try{i.drilldownData=await H.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,a)}catch(t){if(X(t))return;I("error",t instanceof Error?t.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,f()}},onCloseDrilldown(){i.drilldownOpen=!1,f()}})}function f(){const e=!!i.session&&ca!==i.activeTab;ca=i.session?i.activeTab:null,zi(Xa,i,je,Ml,e)}document.addEventListener("click",e=>{if(i.unitPopoverOpen){const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(i.unitPopoverOpen=!1,bt(!1))}if(i.analystDropdownOpen){const a=document.getElementById("analyst-menu-wrap");a&&!a.contains(e.target)&&(i.analystDropdownOpen=!1,gt(!1))}});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(i.adminModal){if(i.adminModal=null,f(),De){const n=document.getElementById(De);De=null,n==null||n.focus()}return}if(i.adminDrawer){if(i.adminDrawer=null,f(),De){const n=document.getElementById(De);De=null,n==null||n.focus()}return}if(i.assistantOpen){je.onToggleAssistant(!1);return}if(i.notifDrawerOpen){je.onToggleNotifDrawer(!1);return}if(i.analystDropdownOpen){je.onToggleAnalystDropdown(!1);return}if(i.unitPopoverOpen){je.onToggleUnitPopover(!1);return}if(i.trendsDrawerOpen){Pe.onCloseDrilldown();return}if(i.mobileAnalystSheetOpen){je.onToggleMobileAnalystSheet(!1);return}if(i.monDrawerOpen){i.monDrawerOpen=!1,yt(i)||f(),ri();return}if(i.analystDrawerOpen){i.analystDrawerOpen=!1,ya(i,_e,!1)||f(),oi();return}if(i.planCommitModalOpen){i.planCommitModalOpen=!1,f(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus();return}if(i.planDockOpen){i.planDockOpen=!1,f(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus();return}if(i.drilldownOpen){i.drilldownOpen=!1,f();return}i.mobileSheetOpen&&je.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{ni()});_t(i.printOrientation);f();Al();
