var ci=Object.defineProperty;var ui=(e,a,t)=>a in e?ci(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var Qa=(e,a,t)=>ui(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))n(s);new MutationObserver(s=>{for(const r of s)if(r.type==="childList")for(const o of r.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&n(o)}).observe(document,{childList:!0,subtree:!0});function t(s){const r={};return s.integrity&&(r.integrity=s.integrity),s.referrerPolicy&&(r.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?r.credentials="include":s.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function n(s){if(s.ep)return;s.ep=!0;const r=t(s);fetch(s.href,r)}})();class Ye extends Error{constructor(t,n){super(n);Qa(this,"status");Qa(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const ct="/api/v1";let aa=null;const wa=new Map,Za=new Set;function va(e){aa=e,e||wa.clear()}function pi(e){const a=wa.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return wa.set(e,t),t}function mi(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===429?"Permintaan sebelumnya masih diproses. Mohon tunggu hingga selesai.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function z(e,a={}){const{method:t="GET",body:n,auth:s=!0,idempotencySlot:r,lockKey:o}=a;if(o){if(Za.has(o))throw new Ye(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");Za.add(o)}try{const d={Accept:"application/json"};n!==void 0&&(d["Content-Type"]="application/json"),s&&aa&&(d.Authorization=`Bearer ${aa}`),r&&(d["Idempotency-Key"]=pi(r));let c;try{c=await fetch(`${ct}${e}`,{method:t,headers:d,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Ye(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let m=null;try{m=await c.json()}catch{m=null}if(!c.ok){const p=m&&typeof m=="object"&&"detail"in m&&typeof m.detail=="string"?m.detail:mi(c.status);throw r&&c.status!==503&&c.status<500&&wa.delete(r),new Ye(c.status,p)}return r&&wa.delete(r),m}finally{o&&Za.delete(o)}}function Ae(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}function Bt(e){const a=new URLSearchParams;return a.set("company_id",e.company_id),a.set("entity_id",e.entity_id),a.set("cycle",e.cycle),e.period_id&&a.set("period_id",e.period_id),a.set("range_months",String(e.range_months??6)),a.set("metric",e.metric??"revenue"),a.set("bridge_mode",e.bridge_mode??"span"),a.toString()}const H={async login(e){const a=await z("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return va(a.access_token),a},async logout(){try{return await z("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{va(null)}},getSession(){return z("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const s=n.toString()?`?${n.toString()}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${s}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const s=n.toString()?`?${n.toString()}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${s}`)},getWorkspace(e,a,t,n){return z(Ae(e,a,t,n))},saveDraft(e,a,t,n,s){return z(`${Ae(e,a,t,n)}/draft`,{method:"PUT",body:s,lockKey:"work:draft"})},approveCorrections(e,a,t,n,s){const r=`approve:${e}:${a}:${t}:${n}:${s.expected_revision}`;return z(`${Ae(e,a,t,n)}/approve`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:approve"})},simulate(e,a,t,n,s){return z(`${Ae(e,a,t,n)}/simulate`,{method:"POST",body:s,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,s){const r=s?{section:s}:{};return z(`${Ae(e,a,t,n)}/analyze-findings`,{method:"POST",body:r,lockKey:s?`work:analyze:${s}`:"work:analyze:all"})},runChecks(e,a,t,n,s){const r=`run:${e}:${a}:${t}:${n}:${s.expected_revision}:${s.pdf}`;return z(`${Ae(e,a,t,n)}/runs`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:run"})},publish(e,a,t,n,s){const r=`publish:${e}:${a}:${t}:${n}:${s.run_id}`;return z(`${Ae(e,a,t,n)}/publish`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:publish"})},getPublication(e,a,t,n,s){return z(`${Ae(e,a,t,n)}/publications/${encodeURIComponent(s)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const s=n.toString()?`?${n.toString()}`:"";return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},savePlanningScenario(e,a,t,n){return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const s=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:s,lockKey:`planning:commit:${t}`})},getSources(e,a){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const s=`sources:commit:${e}:${a}:${t}`;return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:s,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})},syncLiveSource(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/live-sync`,{method:"POST",body:t??{},lockKey:"sources:live-sync"})},getMonitoringInvoiceDrafts(e,a,t="all"){const n=t==="all"?"":`?status=${encodeURIComponent(t)}`;return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts${n}`)},decideMonitoringInvoiceDraft(e,a,t,n){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts/${encodeURIComponent(t)}/decision`,{method:"POST",body:{action:n.action,note:n.note??""},lockKey:`mon:draft:${t}`})},notifyPublicationWa(e,a,t,n,s,r){return z(`${Ae(e,a,t,n)}/publications/${encodeURIComponent(s)}/notify-wa`,{method:"POST",body:r,lockKey:`pub:wa:${s}`})},getDemoStatus(){return z("/auth/demo-status",{auth:!1})},getOnboardingStatus(){return z("/onboarding/status",{auth:!1})},async bootstrapOnboarding(e){const a=await z("/onboarding/bootstrap",{method:"POST",body:e,auth:!1,lockKey:"onboarding:bootstrap"});return va(a.access_token),a},async demoLogin(e){const a=await z("/auth/demo-login",{method:"POST",body:{role:e},auth:!1,lockKey:"auth:demo-login"});return va(a.access_token),a},getAdminUsers(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status),e!=null&&e.entity_id&&e.entity_id!=="all"&&a.set("entity_id",e.entity_id);const t=a.toString()?`?${a.toString()}`:"";return z(`/admin/users${t}`)},deleteAdminUser(e){return z(`/admin/users/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-user:${e}`})},createAdminUser(e){return z("/admin/users",{method:"POST",body:e,lockKey:"admin:create-user"})},updateAdminUser(e,a){return z(`/admin/users/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-user:${e}`})},bindAdminUserWhatsapp(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"PUT",body:a,lockKey:`admin:wa-bind:${e}`})},updateAdminUserWhatsappPreferences(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-preferences`,{method:"PATCH",body:a,lockKey:`admin:wa-prefs:${e}`})},unbindAdminUserWhatsapp(e){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"DELETE",lockKey:`admin:wa-unbind:${e}`})},testAdminUserWhatsapp(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-test`,{method:"POST",body:a?{note:a}:{},lockKey:`admin:wa-test:${e}`})},getAdminEntities(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.level&&e.level!=="all"&&a.set("level",e.level),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status);const t=a.toString()?`?${a.toString()}`:"";return z(`/admin/entities${t}`)},updateAdminEntity(e,a){return z(`/admin/entities/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-entity:${e}`})},deleteAdminEntity(e){return z(`/admin/entities/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-entity:${e}`})},upsertAdminEntity(e){return z("/admin/entities",{method:"POST",body:e,lockKey:`admin:entity:${e.entity_id}`})},startErpOAuth(e,a,t,n){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/start`,{method:"POST",body:{mode:n},lockKey:`oauth:start:${t}`})},completeErpOAuth(e,a,t,n,s="sandbox-code"){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/complete`,{method:"POST",body:{state:n,code:s},lockKey:`oauth:complete:${t}`})},disconnectErpOAuth(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}`,{method:"DELETE",lockKey:`oauth:del:${t}`})},getMonitoringAr(e,a,t=""){const n=t?`?search=${encodeURIComponent(t)}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/ar${n}`)},importBankStatements(e,a,t){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-statements/import`,{method:"POST",body:t,lockKey:"mon:bank-import"})},getBankRecon(e,a){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon`)},confirmBankMatch(e,a,t){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon/match`,{method:"POST",body:t,lockKey:`mon:bank-match:${t.statement_line_id}`})},getAccountDrilldown(e,a,t,n,s){return z(`${Ae(e,a,t,n)}/drilldown?account_key=${encodeURIComponent(s)}`)},getCloseChecklist(e,a,t,n){return z(`${Ae(e,a,t,n)}/close-checklist`)},updateCloseChecklistStep(e,a,t,n,s,r,o){return z(`${Ae(e,a,t,n)}/close-checklist/${encodeURIComponent(s)}/${encodeURIComponent(r)}`,{method:"PUT",body:{status:o.status,note:o.note??""},lockKey:`close:${s}:${r}`})},async downloadPublicationXlsx(e,a,t,n,s,r){const o={};aa&&(o.Authorization=`Bearer ${aa}`);const d=await fetch(`${ct}${Ae(e,a,t,n)}/publications/${encodeURIComponent(s)}/export.xlsx`,{headers:o});if(!d.ok)throw new Ye(d.status,"Gagal mengunduh berkas Excel laporan resmi.");const c=await d.blob(),m=URL.createObjectURL(c),p=document.createElement("a");p.href=m,p.download=r,document.body.appendChild(p),p.click(),p.remove(),URL.revokeObjectURL(m)},getNotifications(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.category&&n.set("category",t.category);const s=n.toString()?`?${n.toString()}`:"";return z(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},actOnNotification(e,a,t,n){return z(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,{method:"PATCH",body:n,lockKey:`notif:act:${t}`})},getAlertRules(e,a){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateAlertRules(e,a,t){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"PUT",body:t,lockKey:"alerts:rules:put"})},resetAlertRules(e,a){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"DELETE",lockKey:`alerts:rules:reset:${a}`})},cloneAlertRules(e,a,t){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}/clone`,{method:"POST",body:{target_entity_ids:t},lockKey:`alerts:rules:clone:${a}`})},evaluateAlerts(e,a,t){return z(`/alerts/evaluate/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"POST",body:t??{},lockKey:"alerts:evaluate"})},bindWhatsapp(e){return z("/auth/me/whatsapp-binding",{method:"PUT",body:e,lockKey:"auth:wa-bind"})},unbindWhatsapp(){return z("/auth/me/whatsapp-binding",{method:"DELETE",lockKey:"auth:wa-unbind"})},getContextSummary(e,a,t,n,s){const r=s?`?section_key=${encodeURIComponent(s)}`:"";return z(`${Ae(e,a,t,n)}/context-summary${r}`)},getAdminLlmConfig(){return z("/admin/llm-config")},updateAdminLlmConfig(e){return z("/admin/llm-config",{method:"PUT",body:e,lockKey:"admin:llm-save"})},testAdminLlmConfig(e){return z("/admin/llm-config/test",{method:"POST",body:e??{},lockKey:"admin:llm-test"})},getAdminScheduler(){return z("/admin/scheduler")},updateAdminScheduler(e){return z("/admin/scheduler",{method:"PUT",body:e,lockKey:"admin:scheduler:put"})},runAdminSchedulerNow(e){return z("/admin/scheduler/run-now",{method:"POST",body:e,lockKey:`admin:scheduler:run:${e.job_type}`})},getAdminBotStatus(){return z("/admin/bot-status")},getAdminLlmProfiles(){return z("/admin/llm-profiles")},createAdminLlmProfile(e){return z("/admin/llm-profiles",{method:"POST",body:e,lockKey:"admin:llm-profile:create"})},updateAdminLlmProfile(e,a){return z(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:llm-profile:upd:${e}`})},deleteAdminLlmProfile(e){return z(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:llm-profile:del:${e}`})},testAdminLlmProfile(e){return z(`/admin/llm-profiles/${encodeURIComponent(e)}/test`,{method:"POST",body:{},lockKey:`admin:llm-profile:test:${e}`})},resetAdminLlmProfilesDeterministic(){return z("/admin/llm-profiles/reset-deterministic",{method:"POST",body:{},lockKey:"admin:llm-profile:reset"})},getAdminAuditLogs(e=50){return z(`/admin/audit-logs?limit=${encodeURIComponent(String(e))}`)},sendAssistantChat(e){return z("/assistant/chat",{method:"POST",body:e})},runAnomalyInvestigation(e){return z("/analysis/investigate",{method:"POST",body:e})},listAdminContext(e){const a=new URLSearchParams;e!=null&&e.category&&a.set("category",e.category),(e==null?void 0:e.include_inactive)!==void 0&&a.set("include_inactive",String(e.include_inactive));const t=a.toString();return z(`/admin/context${t?`?${t}`:""}`)},createAdminContext(e){return z("/admin/context",{method:"POST",body:e,lockKey:"admin:context:create"})},updateAdminContext(e,a){return z(`/admin/context/${encodeURIComponent(e)}`,{method:"PUT",body:a,lockKey:`admin:context:upd:${e}`})},deleteAdminContext(e){return z(`/admin/context/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:context:del:${e}`})},listAdminLlmTraces(e=50){return z(`/admin/llm-traces?limit=${encodeURIComponent(String(e))}`)},listEntityContextNotes(e,a,t){const n=new URLSearchParams;t!=null&&t.period_id&&n.set("period_id",t.period_id),(t==null?void 0:t.include_inactive)!==void 0&&n.set("include_inactive",String(t.include_inactive));const s=n.toString();return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes${s?`?${s}`:""}`)},createEntityContextNote(e,a,t){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes`,{method:"POST",body:t,lockKey:`work:note:create:${a}`})},updateEntityContextNote(e,a,t,n){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`work:note:upd:${t}`})},deleteEntityContextNote(e,a,t){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"DELETE",lockKey:`work:note:del:${t}`})},submitApprovalTicket(e){const a=`approval:submit:${e.company_id}:${e.entity_id}:${e.cycle}:${e.period_id}:${e.action_type}:${e.expected_revision}:${e.run_id??""}`;return z("/approvals/submit",{method:"POST",body:e,idempotencySlot:a,lockKey:`approval:submit:${e.action_type}`})},listPendingApprovals(e){const a=new URLSearchParams;return a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("status",(e==null?void 0:e.status)??"pending"),a.set("limit",String((e==null?void 0:e.limit)??50)),z(`/approvals/pending?${a.toString()}`)},decideApprovalTicket(e,a){const t=`approval:decide:${e}:${a.decision}`;return z(`/approvals/${encodeURIComponent(e)}/decision`,{method:"POST",body:a,idempotencySlot:t,lockKey:`approval:decide:${e}`})},listKnowledgeDocs(e){const a=new URLSearchParams;return a.set("doc_type",(e==null?void 0:e.doc_type)??""),a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("include_inactive",e!=null&&e.include_inactive?"true":"false"),z(`/admin/knowledge-docs?${a.toString()}`)},createKnowledgeDoc(e){return z("/admin/knowledge-docs",{method:"POST",body:e,lockKey:"admin:knowledge:create"})},deleteKnowledgeDoc(e){return z(`/admin/knowledge-docs/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:knowledge:del:${e}`})},listSemanticMetrics(){return z("/admin/semantic-metrics")},getTrendsEarningsSupplement(e){return z(`/trends/earnings-supplement?${Bt(e)}`)},async downloadTrendsSupplementXlsx(e,a){const t={};aa&&(t.Authorization=`Bearer ${aa}`);const n=await fetch(`${ct}/trends/earnings-supplement.xlsx?${Bt(e)}`,{headers:t});if(!n.ok){let d="Gagal mengunduh berkas Excel suplemen tren perubahan.";try{const c=await n.json();typeof(c==null?void 0:c.detail)=="string"&&(d=c.detail)}catch{}throw new Ye(n.status,d)}const s=await n.blob(),r=URL.createObjectURL(s),o=document.createElement("a");o.href=r,o.download=a,document.body.appendChild(o),o.click(),o.remove(),URL.revokeObjectURL(r)}},bi=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],on=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function l(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function F(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function Va(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,s]=String(t).split("."),r=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!s||/^0+$/.test(s)?r:`${r},${s.replace(/0+$/,"")}`}function W(e,a=!1){const t=F(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${Va(Math.abs(t),2)}`}function ua(e,a=!1,t="%"){const n=F(e);if(n===null)return"n.a.";const s=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${s}`:`${n<0?"-":a?"+":""}${Va(Math.abs(n),2)}${s}`}function oe(e,a=!1,t="%"){return ua(e,a,t==="poin persentase"?"pp":t)}const It=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function Je(e){return e?typeof e=="string"?!It.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!It.has(e.key):!0}function ut(e,a=!1){const t=F(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${Va(Math.abs(t),1)} hari`}function ue(e,a,t=!1){const n=F(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?W(n,t):a==="%"||a==="poin persentase"?ua(n,t,a):a==="hari"?ut(n,t):`${n<0?"-":t&&n>0?"+":""}${Va(Math.abs(n),2)}`}function re(e,a,t=!0){const n=F(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function dn(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2])-1;return`${a?on[s]:bi[s]} ${n}`}const gi={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function xa(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2]);if(a==="monthly")return dn(e);if(a==="quarterly"){const r=Math.ceil(s/3);return`Q${r} ${n} (${gi[r]})`}return`FY ${n} (Jan s.d. Des ${n})`}function wt(e,a){const t=Array.from(new Set(e)).filter(s=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(s)).sort((s,r)=>r.localeCompare(s));return a==="monthly"?t.map(s=>({value:s,label:dn(s)})):a==="quarterly"?t.filter(r=>{const o=Number(r.slice(5,7));return o===3||o===6||o===9||o===12}).map(r=>({value:r,label:xa(r,"quarterly")})):t.filter(s=>s.endsWith("-12")).map(s=>({value:s,label:xa(s,"annual")}))}function qa(e,a,t){const n=wt(t,a);if(n.length===0||n.some(r=>r.value===e))return e;const s=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(s){const r=s[1],o=Number(s[2]);if(a==="quarterly"){const d=String(Math.ceil(o/3)*3).padStart(2,"0"),c=`${r}-${d}`;if(n.some(m=>m.value===c))return c}else if(a==="annual"){const d=`${r}-12`;if(n.some(c=>c.value===d))return d}}return n[0].value}function ta(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function be(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${on[t]} ${a[1]}`}function Ft(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const pt="verifat_kpi_slots_v1",fi='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',vi='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function yi(){try{const e=window.localStorage.getItem(pt);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,s]of Object.entries(a))if(Array.isArray(s)){const r=s.filter(o=>typeof o=="string"&&o.length>0);r.length>0&&(t[n]=r)}return t}catch{return{}}}function hi(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(pt);return}window.localStorage.setItem(pt,JSON.stringify(e))}catch{}}function xt(e,a,t,n,s=4){const r=new Set(t.map(m=>m.key)),o=Math.min(s,t.length),d=[],c=m=>{d.length<o&&r.has(m)&&!d.includes(m)&&d.push(m)};for(const m of e[a]??[])c(m);for(const m of n)c(m);for(const m of t)c(m.key);return d}function ki(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const s=n[a];if(s===t)return{nextKeys:n,swappedIdx:null};const r=n.indexOf(t);return r>=0?(n[a]=t,n[r]=s,{nextKeys:n,swappedIdx:r}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function cn(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${l(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${l(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${l(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function un(e,a){const t=a[0];return e.map(n=>{const s=n.key===t,r=!s&&a.includes(n.key),o=s?"Aktif":r?"Tukar":"";return`
        <button
          type="button"
          class="kpi-back-opt ${s?"is-active":""}"
          role="option"
          aria-selected="${s}"
          data-kpi-back-pick="${l(n.key)}"
        >
          <span class="kpi-back-opt-top">
            <span class="kpi-back-opt-lbl">${l(n.shortTitle??n.title)}</span>
            ${o?`<span class="kpi-back-opt-tag ${s?"is-active":""}">${o}</span>`:""}
          </span>
          <span class="kpi-back-opt-val">${l(n.valueText)}</span>
        </button>
      `}).join("")}function pn(e){const a=e.shortTitle??e.title;return`
    <div class="kpi-compact-meta">
      <div class="kpi-compact-top">
        <span class="kpi-compact-title">${l(a)}</span>
        ${e.badgeText?`<span class="badge kpi-compact-badge ${e.badgeClass??""}">${l(e.badgeText)}</span>`:""}
      </div>
      <div class="kpi-foot kpi-compact-foot">${e.footHtml}</div>
    </div>
    <div class="kpi-compact-right">
      <div class="kpi-num kpi-compact-val">${l(e.valueText)}</div>
    </div>
  `}function mn(e,a,t){const n=new Map(a.map(d=>[d.key,d])),s=t.map(d=>n.get(d)).filter(d=>!!d);if(s.length===0)return"";const[r,...o]=s;return`
    <div class="kpi-split-60-40" data-kpi-scope="${l(e)}">
      <div class="hero-flip-scene" data-kpi-hero-scene="${l(e)}">
        <div class="hero-flip-inner" data-kpi-hero-inner>
          <div
            class="kpi-hero-card hero-flip-face hero-flip-front"
            role="button"
            tabindex="0"
            aria-expanded="false"
            aria-label="Ubah metrik utama: ${l(r.title)}"
            data-kpi-slot="0"
          >
            ${cn(r)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${un(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${fi}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${vi}</button>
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
                  aria-label="Ubah metrik: ${l(d.shortTitle??d.title)}"
                >
                  ${pn(d)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let ia=null;function bn(e){ia&&(ia(),ia=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(f=>[f.key,f]));let n=[...e.activeKeys],s=null,r=null,o=null;const d=a.querySelector("[data-kpi-hero-inner]"),c=a.querySelector('[data-kpi-slot="0"]'),m=a.querySelector(".kpi-hero-back"),p=a.querySelector("[data-kpi-back-grid]"),h=f=>{f&&(f.classList.remove("is-swapped"),f.offsetWidth,f.classList.add("is-swapped"),window.setTimeout(()=>f.classList.remove("is-swapped"),480))},w=f=>{!d||!c||!m||(d.classList.toggle("is-flipped",f),c.setAttribute("aria-expanded",String(f)),m.setAttribute("aria-hidden",String(!f)))},u=()=>{if(s!==null){const f=a.querySelector(`[data-kpi-slot="${s}"]`);f==null||f.setAttribute("aria-expanded","false")}s=null,r&&(r.remove(),r=null),o&&(o.remove(),o=null)},v=f=>{const y=t.get(n[0]);c&&y&&(c.innerHTML=cn(y),c.setAttribute("aria-label",`Ubah metrik utama: ${y.title}`)),p&&(p.innerHTML=un(e.catalog,n));for(let A=1;A<n.length;A+=1){const x=a.querySelector(`[data-kpi-slot="${A}"]`),j=t.get(n[A]);x&&j&&(x.innerHTML=pn(j),x.setAttribute("aria-label",`Ubah metrik: ${j.shortTitle??j.title}`))}for(const A of f)h(A===0?c:a.querySelector(`[data-kpi-slot="${A}"]`))},k=(f,y,A)=>{const{nextKeys:x,swappedIdx:j}=ki(n,f,y),T=x.some((_,U)=>_!==n[U]);n=x,T&&(e.onChangeSlots(e.scopeKey,[...n]),v(j!==null?[f,j]:[f])),A?w(!1):u()},P=f=>{const y=xt({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=y,e.onChangeSlots(e.scopeKey,null),v(y.map((A,x)=>x)),f?w(!1):u()},S=f=>{if(w(!1),s===f){u();return}u();const y=a.querySelector(`[data-kpi-slot-wrap="${f}"]`),A=a.querySelector(`[data-kpi-slot="${f}"]`);if(!y||!A)return;s=f,A.setAttribute("aria-expanded","true");const x=n[f],j=e.catalog.map(T=>{const _=T.key===x,U=!_&&n.includes(T.key),D=_?"Aktif":U?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${_?"is-active":""}"
            role="option"
            aria-selected="${_}"
            data-kpi-pop-pick="${l(T.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${l(T.shortTitle??T.title)}</span>
              ${D?`<span class="kpi-pop-tag ${_?"is-active":""}">${D}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${l(T.valueText)}</span>
          </button>
        `}).join("");o=document.createElement("div"),o.className="kpi-popover-backdrop",o.addEventListener("click",()=>u()),document.body.appendChild(o),r=document.createElement("div"),r.className="kpi-popover",r.setAttribute("role","dialog"),r.setAttribute("aria-label","Pilih variabel kartu"),r.innerHTML=`
      <div class="kpi-pop-head">
        <span class="kpi-pop-title">Pilih Variabel</span>
        <div class="kpi-pop-head-actions">
          <button type="button" class="kpi-pop-reset" data-kpi-reset="pop">Atur Ulang Bawaan</button>
          <button type="button" class="kpi-pop-close" data-kpi-close="pop" aria-label="Tutup menu variabel">Tutup</button>
        </div>
      </div>
      <div class="kpi-pop-list" role="listbox" aria-label="Daftar variabel cakupan aktif">
        ${j}
      </div>
    `,r.addEventListener("click",T=>{const _=T.target;if(!_)return;const U=_.closest("[data-kpi-pop-pick]");if(U!=null&&U.dataset.kpiPopPick){k(f,U.dataset.kpiPopPick,!1),A.focus();return}if(_.closest('[data-kpi-reset="pop"]')){P(!1),A.focus();return}_.closest('[data-kpi-close="pop"]')&&(u(),A.focus())}),y.appendChild(r)};c==null||c.addEventListener("click",()=>{u(),w(!0)}),c==null||c.addEventListener("keydown",f=>{(f.key==="Enter"||f.key===" ")&&(f.preventDefault(),u(),w(!0))}),m==null||m.addEventListener("click",f=>{const y=f.target;if(!y)return;const A=y.closest("[data-kpi-back-pick]");if(A!=null&&A.dataset.kpiBackPick){k(0,A.dataset.kpiBackPick,!0),c==null||c.focus();return}if(y.closest('[data-kpi-reset="hero"]')){P(!0),c==null||c.focus();return}y.closest('[data-kpi-close="hero"]')&&(w(!1),c==null||c.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(f=>{f.addEventListener("click",()=>{const y=Number(f.dataset.kpiSlot??0);y>=1&&S(y)})});const E=f=>{if(!a.isConnected){L();return}const y=f.target;if(y){if(s!==null&&r&&!r.contains(y)){const A=a.querySelector(`[data-kpi-slot-wrap="${s}"]`);A!=null&&A.contains(y)||u()}d!=null&&d.classList.contains("is-flipped")&&!d.contains(y)&&w(!1)}},b=f=>{var y;if(!a.isConnected){L();return}if(f.key==="Escape")if(s!==null){const A=s;u(),(y=a.querySelector(`[data-kpi-slot="${A}"]`))==null||y.focus()}else d!=null&&d.classList.contains("is-flipped")&&(w(!1),c==null||c.focus())},L=()=>{u(),document.removeEventListener("click",E),document.removeEventListener("keydown",b),ia===L&&(ia=null)};document.addEventListener("click",E),document.addEventListener("keydown",b),ia=L}function gn(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,analystDropdownOpen:!1,mobileSheetOpen:!1,mobileAnalystSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,monInvoiceDrafts:null,monOpsTab:"ap",monArAging:null,monBankRecon:null,planMode:"forecast",planSubView:"budget",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,planLiveSyncResult:null,planLiveSyncBusy:!1,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",openPeriodBasis:"prorata",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,trendsRange:6,trendsMetric:"revenue",trendsMixMode:"rp",trendsBridgeMode:"span",trendsMobSuppView:"cards",trendsMobBridgeView:"chart",trendsFocusedIdx:null,trendsData:null,trendsLoading:!1,trendsError:null,trendsDrawerOpen:!1,trendsDrawerMeta:null,trendsDrilldownLoading:!1,trendsDrilldownData:null,trendsExporting:!1,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:yi(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0,repWaPanelOpen:!1,repWaApproved:!1,repWaPreview:null,demoStatus:null,onboardingStatus:null,onboardingSubmitting:!1,adminTab:"users",adminAlertsSubTab:"rules",adminLlmSubTab:"profiles",adminContextEntries:[],adminContextLoading:!1,adminContextSaving:!1,adminContextError:null,adminContextEditingId:null,adminLlmTraces:null,adminTracesLoading:!1,adminTracesError:null,adminExpandedTraceId:null,adminKnowledgeDocs:[],adminKnowledgeLoading:!1,adminKnowledgeSaving:!1,adminKnowledgeError:null,adminSemanticVersion:"",adminSemanticMetrics:[],adminSemanticLoading:!1,adminSemanticError:null,adminUsers:[],adminEntities:[],adminLoading:!1,adminUserSearch:"",adminUserStatusFilter:"all",adminUserEntityFilter:"all",adminEntitySearch:"",adminEntityLevelFilter:"all",adminEntityStatusFilter:"all",adminLlmConfig:null,adminLlmProfiles:[],adminLlmChain:[],adminLlmProfilesLoading:!1,adminLlmTestingProfileId:null,adminLlmLoading:!1,adminLlmSaving:!1,adminLlmTesting:!1,adminLlmTestResult:null,adminAlertEntityId:"",adminWaSavingUserId:null,adminWaTestingUserId:null,adminUserSavingId:null,adminEditingScopeUserId:null,adminDrawer:null,adminModal:null,adminScheduler:null,adminSchedulerLoading:!1,adminSchedulerSaving:!1,adminSchedulerRunningJob:null,adminSchedulerDryRun:!0,adminBotStatus:null,adminBotStatusLoading:!1,notifDrawerOpen:!1,notifStatusFilter:"unread",notifCategoryFilter:"all",notifUnreadCount:0,notifItems:[],notifLoading:!1,notifEvaluating:!1,alertRulesCanEdit:!1,alertRulesIsCustomized:!1,alertRules:[],alertRulesLoading:!1,alertRulesSaving:!1,waBinding:null,contextSummary:null,contextSummaryLoading:!1,contextSummaryCollapsed:!1,closeChecklistCollapsed:!1,drilldownOpen:!1,drilldownLoading:!1,drilldownData:null,closeChecklist:null,investigatingAnomaly:!1,investigationResult:null,investigationError:null,entityContextNotes:[],entityNotesCollapsed:!0,entityNotesLoading:!1,entityNotesSaving:!1,entityNotesError:null,entityNoteEditingId:null,assistantOpen:!1,assistantClosing:!1,assistantExpanded:!1,assistantQuickPromptsOpen:!1,assistantSending:!1,assistantCycle:"monthly",assistantPeriod:"2026-12",assistantThread:[],assistantExpandedCitationMsgId:null,assistantError:null,pendingApprovals:[],approvalsLoading:!1,approvalBusyCode:null,approvalSubmitting:!1}}function He(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Be(e,a){var n;const t=He(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function $i(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Ya(e){return["monthly","quarterly","annual"]}const _i=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"],jt=`<svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden="true">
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
</svg>`,wi=`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <line x1="18" y1="6" x2="6" y2="18"></line>
  <line x1="6" y1="6" x2="18" y2="18"></line>
</svg>`,xi=["Ringkas kondisi periode ini","Penyimpangan terbesar vs anggaran","Kecukupan kas 14 hari"];function Si(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}const yn={get_financial_statement_summary:"Ringkasan 5 Laporan",get_variance_findings:"Temuan Varians",get_account_drilldown_lines:"Rincian Jurnal Akun",get_cash_and_payables_status:"Kas & Utang Pemasok",get_ar_and_bank_recon_status:"Piutang & Rekonsiliasi Bank",get_entity_context_packet:"Konteks Entitas",compute_financial_metrics:"Kalkulator Metrik Decimal",compare_entities_metrics:"Bandingkan Antarunit",get_multi_period_trend:"Tren Multi-Periode",search_company_knowledge:"Pengetahuan Perusahaan"};function hn(e){return yn[e]??e.replace(/_/g," ")}function Kt(e){return l(e).replace(/\n/g,"<br>")}function mt(e){return e.scrollHeight-e.scrollTop-e.clientHeight<=80}function kn(e){const a=He(e),t=(a==null?void 0:a.entity_name)??e.entityId,n=Ya(),s=n.includes(e.assistantCycle)?e.assistantCycle:n[0],r=a&&a.periods.length>0?a.periods:_i,o=wt(r,s),c=(o.some(p=>p.value===e.assistantPeriod)||!e.assistantPeriod?o:[{value:e.assistantPeriod,label:e.assistantPeriod},...o]).map(p=>`<option value="${l(p.value)}" ${p.value===e.assistantPeriod?"selected":""}>${l(p.label)}</option>`).join(""),m=n.map(p=>`<option value="${l(p)}" ${p===s?"selected":""}>${l(ta(p))}</option>`).join("");return{entityName:t,cycleOptionsHtml:m,periodOptionsHtml:c}}function Ei(e,a,t){if(!a||a.length===0)return"";const n=e.replace(/[^a-zA-Z0-9_-]/g,"-"),s=t?`<div class="assistant-citation-panel" id="ast-cite-panel-${l(n)}" role="region" aria-label="Rincian sumber bukti">
        ${a.map(r=>{const o=r.source_sha256?r.source_sha256.slice(0,8):"";return`
              <div class="assistant-citation-item">
                <div class="assistant-citation-item-top">
                  <span class="assistant-citation-tool">${l(hn(r.tool))}</span>
                  ${o?`<span class="assistant-citation-sha tabular">SHA-256: ${l(o)}</span>`:""}
                </div>
                <div class="assistant-citation-meta tabular">${l(r.entity_id)} | ${l(r.period_id)}</div>
                <div class="assistant-citation-label">${l(r.label)}</div>
              </div>
            `}).join("")}
      </div>`:"";return`
    <div class="assistant-citations-bar">
      <button
        type="button"
        class="assistant-citation-toggle"
        data-citation-toggle="${l(e)}"
        aria-expanded="${t}"
        aria-controls="ast-cite-panel-${l(n)}"
      >Bukti (${a.length})</button>
    </div>
    ${s}
  `}function Ai(e,a){if(e.role==="user")return`
      <div class="assistant-msg is-user">
        <div class="assistant-bubble">${Kt(e.text)}</div>
        <span class="assistant-msg-time">${l(e.timestamp)}</span>
      </div>
    `;const t=e.audit_status==="verified"?'<span class="assistant-audit-badge">Teraudit Decimal</span>':e.blocked?'<span class="assistant-blocked-badge">Dibatasi Keamanan</span>':"",n=e.graph_used==="investigation_graph"&&e.tools_called&&e.tools_called.length>0?`<div class="assistant-tools-row" aria-label="Alat penelusuran yang dipanggil">${e.tools_called.map(o=>`<span class="assistant-tool-chip">${l(hn(o))}</span>`).join("")}</div>`:"",s=[];e.llm_mode&&s.push(`Mode: ${e.llm_mode}`),e.source_sha256&&s.push(`SHA-256: ${e.source_sha256.slice(0,8)}`),e.security_category&&s.push(`Kategori: ${e.security_category}`);const r=s.length?`<div class="assistant-msg-footnote tabular">${l(s.join(" | "))}</div>`:"";return`
    <div class="assistant-msg is-bot">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Fiannce</span>
          ${t}
        </div>
        <div class="assistant-msg-copy tabular">${Kt(e.text)}</div>
        ${n}
        ${Ei(e.id,e.citations,a)}
        ${r}
      </div>
      <span class="assistant-msg-time">${l(e.timestamp)}</span>
    </div>
  `}function Pi(){return`
    <div class="assistant-msg is-bot" id="assistant-typing-card" role="status" aria-live="polite">
      <div class="assistant-typing-bubble">
        <span>Fiannce sedang mengetik</span>
        <span class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
      </div>
    </div>
  `}function $n(e){var s;const a=!!((s=e.session)!=null&&s.is_demo),t=e.pendingApprovals.filter(r=>r.entity_id===e.entityId);if(t.length===0)return"";const n=t.map(r=>{const o=e.approvalBusyCode===r.ticket_code,d=a||!r.can_decide||o,c=a?"Mode Demo baca-saja":r.can_decide?"":r.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
        <div class="assistant-approval-card" data-dock-approval-card="${l(r.ticket_code)}">
          <div class="assistant-approval-top">
            <span class="assistant-approval-code tabular">${l(r.ticket_code)}</span>
            <span class="assistant-approval-type">${l(Si(r.action_type))}</span>
          </div>
          <p class="assistant-approval-summary">${l(r.summary_label)}</p>
          ${c?`<p class="assistant-approval-reason">${l(c)}</p>`:""}
          <div class="assistant-approval-actions">
            <button
              type="button"
              class="assistant-apr-btn is-approve"
              data-dock-approval-decision="approve"
              data-ticket-code="${l(r.ticket_code)}"
              ${d?"disabled":""}
              ${o?'aria-busy="true"':""}
            >${o?"Memproses...":"Setujui"}</button>
            <button
              type="button"
              class="assistant-apr-btn is-reject"
              data-dock-approval-decision="reject"
              data-ticket-code="${l(r.ticket_code)}"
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
  `,t=e.assistantThread.map(r=>Ai(r,e.assistantExpandedCitationMsgId===r.id)).join(""),n=e.assistantSending?Pi():"",s=e.assistantError?`<div class="assistant-error-box" role="alert">${l(e.assistantError)}</div>`:"";return`${a}${t}${n}${s}`}function Li(e){if(!e.session)return"";const a=e.assistantOpen,t=e.assistantClosing,n=e.assistantExpanded,s=e.assistantQuickPromptsOpen,r=e.assistantSending,{entityName:o,cycleOptionsHtml:d,periodOptionsHtml:c}=kn(e),m=["assistant-panel"];a?m.push("is-open"):t&&m.push("is-closing"),n&&m.push("is-expanded");const p=n?"Kecilkan panel Fiannce":"Perbesar panel Fiannce",h=n?"Kecilkan panel":"Perbesar panel";return`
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
              title="${h}"
              aria-label="${p}"
              aria-pressed="${n}"
            >${n?vn:fn}</button>
            <button
              type="button"
              class="assistant-icon-btn"
              id="btn-assistant-close"
              title="Tutup Fiannce"
              aria-label="Tutup panel Fiannce"
            >${wi}</button>
          </div>
        </div>

        <div class="assistant-context-bar" id="assistant-context-bar" aria-label="Konteks pertanyaan Fiannce">
          <span class="assistant-ctx-scope" id="assistant-ctx-scope" title="${l(o)}">${l(o)}</span>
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
            aria-expanded="${s}"
            aria-controls="assistant-qp-drawer"
          >
            <span>Pertanyaan Cepat (Paket Direksi)</span>
            <span class="fd-qp-caret" aria-hidden="true">&#9662;</span>
          </button>
          <div class="fd-qp-drawer ${s?"is-open":""}" id="assistant-qp-drawer" aria-hidden="${!s}">
            <div class="fd-qp-inner">
              <div class="fd-qp-list">
                ${xi.map((w,u)=>`<button type="button" class="fd-qp-btn" data-assistant-prompt="${l(w)}" ${r?'disabled aria-busy="true"':""}>${u+1}. ${l(w)}</button>`).join("")}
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
  `}function Me(e,a){const t=document.getElementById("assistant-dock-root"),n=document.getElementById("assistant-launcher"),s=document.getElementById("assistant-panel"),r=document.getElementById("btn-assistant-expand"),o=document.getElementById("assistant-ctx-scope"),d=document.getElementById("assistant-cycle"),c=document.getElementById("assistant-period"),m=document.getElementById("assistant-messages"),p=document.getElementById("btn-assistant-scroll-bottom"),h=document.getElementById("btn-assistant-qp-toggle"),w=document.getElementById("assistant-qp-drawer"),u=document.getElementById("assistant-input"),v=document.getElementById("assistant-send-btn");if(!t||!n||!s||!m||!u||!v)return!1;const k=e.assistantOpen,P=e.assistantClosing,S=e.assistantExpanded,E=e.assistantQuickPromptsOpen,b=e.assistantSending;n.classList.toggle("is-hidden",k),n.setAttribute("aria-expanded",String(k)),s.classList.toggle("is-open",k),s.classList.toggle("is-closing",!k&&P),s.classList.toggle("is-expanded",S),s.setAttribute("aria-hidden",String(!k)),r&&(r.innerHTML=S?vn:fn,r.setAttribute("aria-pressed",String(S)),r.setAttribute("aria-label",S?"Kecilkan panel Fiannce":"Perbesar panel Fiannce"),r.setAttribute("title",S?"Kecilkan panel":"Perbesar panel"));const{entityName:L,cycleOptionsHtml:f,periodOptionsHtml:y}=kn(e);o&&(o.textContent=L,o.setAttribute("title",L)),d&&(d.innerHTML=f),c&&(c.innerHTML=y);const A=document.getElementById("assistant-approval-slot");A&&(A.innerHTML=$n(e));const x=(a==null?void 0:a.forceScrollBottom)===!0||(a==null?void 0:a.scrollBottom)!==!1&&mt(m);return m.innerHTML=_n(e),x&&(m.scrollTop=m.scrollHeight),p&&p.classList.toggle("is-visible",!mt(m)),h&&h.setAttribute("aria-expanded",String(E)),w&&(w.classList.toggle("is-open",E),w.setAttribute("aria-hidden",String(!E))),u.disabled=b,v.disabled=b,v.textContent=b?"Memproses...":"Kirim",v.setAttribute("aria-label",b?"Memproses pertanyaan":"Kirim pertanyaan"),b?(u.setAttribute("aria-busy","true"),v.setAttribute("aria-busy","true")):(u.removeAttribute("aria-busy"),v.removeAttribute("aria-busy")),t.querySelectorAll(".fd-qp-btn").forEach(j=>{j.disabled=b,b?j.setAttribute("aria-busy","true"):j.removeAttribute("aria-busy")}),!0}function Ti(e,a,t){const n=e.querySelector("#assistant-launcher"),s=e.querySelector("#btn-assistant-expand"),r=e.querySelector("#btn-assistant-close"),o=e.querySelector("#assistant-cycle"),d=e.querySelector("#assistant-period"),c=e.querySelector("#btn-assistant-qp-toggle"),m=e.querySelector("#btn-assistant-scroll-bottom"),p=e.querySelector("#assistant-form"),h=e.querySelector("#assistant-input"),w=e.querySelector("#assistant-messages");n==null||n.addEventListener("click",()=>{t.onToggleAssistant(!0)}),s==null||s.addEventListener("click",()=>{const b=e.querySelector("#assistant-panel");b&&(b.style.height=""),t.onToggleAssistantExpand(!a.assistantExpanded)});const u=e.querySelector("#assistant-panel"),v=e.querySelector("#assistant-panel-resize-handle"),k=e.querySelector("#assistant-input-resize-handle"),P=(b,L,f)=>{if(!b||!L)return;let y=null,A=0,x=0;const j=()=>{var T;if(y!==null){try{b.hasPointerCapture(y)&&b.releasePointerCapture(y)}catch{}y=null,b.classList.remove("is-dragging"),(T=f.onEnd)==null||T.call(f)}};b.addEventListener("pointerdown",T=>{var _;if(!(T.button!==0&&T.pointerType==="mouse")){T.preventDefault(),y=T.pointerId,A=T.clientY,x=L.getBoundingClientRect().height||f.min,b.classList.add("is-dragging"),(_=f.onStart)==null||_.call(f);try{b.setPointerCapture(T.pointerId)}catch{}}}),b.addEventListener("pointermove",T=>{if(y!==T.pointerId)return;const _=Math.max(f.min,Math.min(f.max(),Math.round(x-(T.clientY-A))));L.style.height=`${_}px`}),b.addEventListener("pointerup",j),b.addEventListener("pointercancel",j)};P(k,h,{min:44,max:()=>220}),P(v,u,{min:420,max:()=>Math.max(420,Math.round(window.innerHeight*.88)),onStart:()=>u==null?void 0:u.classList.add("is-resizing"),onEnd:()=>u==null?void 0:u.classList.remove("is-resizing")}),r==null||r.addEventListener("click",()=>{t.onToggleAssistant(!1)}),o==null||o.addEventListener("change",()=>{const b=o.value;b&&t.onChangeAssistantCycle(b)}),d==null||d.addEventListener("change",()=>{const b=d.value;b&&t.onChangeAssistantPeriod(b)}),c==null||c.addEventListener("click",()=>{t.onToggleAssistantQuickPrompts(!a.assistantQuickPromptsOpen)}),e.querySelectorAll(".fd-qp-btn").forEach(b=>{b.addEventListener("click",()=>{var f;if(a.assistantSending)return;const L=((f=b.dataset.assistantPrompt)==null?void 0:f.trim())??"";L&&(t.onToggleAssistantQuickPrompts(!1),t.onSendAssistantMessage(L))})});const S=()=>{if(a.assistantSending)return;const b=(h==null?void 0:h.value.trim())??"";if(!b){h==null||h.focus();return}h&&(h.value=""),t.onSendAssistantMessage(b)};p==null||p.addEventListener("submit",b=>{b.preventDefault(),!a.assistantSending&&S()}),h==null||h.addEventListener("keydown",b=>{if(b.key==="Enter"&&!b.shiftKey){if(b.preventDefault(),a.assistantSending)return;S()}});const E=e.querySelector("#assistant-approval-slot");E==null||E.addEventListener("click",b=>{var A;const L=(A=b.target)==null?void 0:A.closest("[data-dock-approval-decision]");if(!L||L.disabled)return;const f=L.dataset.ticketCode,y=L.dataset.dockApprovalDecision;!f||y!=="approve"&&y!=="reject"||t.onDecideApproval(f,y,"")}),w==null||w.addEventListener("click",b=>{var y;const L=(y=b.target)==null?void 0:y.closest("[data-citation-toggle]");if(!L)return;const f=L.dataset.citationToggle;f&&t.onToggleAssistantCitation(f)}),w==null||w.addEventListener("scroll",()=>{m&&m.classList.toggle("is-visible",!mt(w))}),m==null||m.addEventListener("click",()=>{if(!w)return;const b=typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;typeof w.scrollTo=="function"?w.scrollTo({top:w.scrollHeight,behavior:b?"auto":"smooth"}):w.scrollTop=w.scrollHeight,m.classList.remove("is-visible")}),w&&(w.scrollTop=w.scrollHeight)}function Ci(e,a=[]){return Array.from({length:e},(t,n)=>`<div class="skel skel-line" style="width:${a[n%a.length]??"100%"};"></div>`).join("")}function St(){return`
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
  `}function Oe(e=4,a=4,t="Memuat data tabel..."){const n=Math.max(1,Math.min(12,e)),s=Math.max(2,Math.min(8,a)),r=Array.from({length:n},(o,d)=>{const c=Array.from({length:s},(m,p)=>`<div class="skel skel-line" style="width:${p===0?"78%":(d+p)%2===0?"62%":"48%"};"></div>`).join("");return`<div class="skel-table-row" style="grid-template-columns:repeat(${s}, minmax(0, 1fr));">${c}</div>`}).join("");return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(t)}</span>
      <div class="skel-table">${r}</div>
    </div>
  `}function Ge(e=3,a="Memuat data..."){const t=["54%","92%","78%","86%","64%"];return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(a)}</span>
      <div class="card skel-card-pad">
        ${Ci(Math.max(1,Math.min(8,e)),t)}
      </div>
    </div>
  `}function Mi(){return`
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
  `}function Di(){return`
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
  `}function Ri(){return`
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
  `}function Bi(){return`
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
  `}function Ii(){return`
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
  `}function Fi(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}function ji(e){if(!e)return"n.a.";const a=be(e),t=/T(\d{2}:\d{2})/.exec(e);return t?`${a} ${t[1]}`:a}function Ki(e,a){var n;const t=(n=e.session)==null?void 0:n.scopes.find(s=>s.entity_id===a);return(t==null?void 0:t.entity_name)??a}const Oi={ap_due:"Utang Pemasok (AP)",ar_due:"Piutang Klien (AR)",cash_floor:"Batas Aman Kas 14 Hari",cost_spike:"Lonjakan Biaya >5%",consolidation:"Selisih Eliminasi Grup",daily_digest:"Ringkasan Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan",sync_warning:"Peringatan Sinkronisasi Data"};function Ui(e){const a=Math.max(0,e.notifUnreadCount),t=e.pendingApprovals.length,n=a+t,s=n>99?"99+":String(n);return`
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
      <span class="bell-badge ${n===0?"is-zero":""}" id="bell-badge-count">${l(s)}</span>
    </button>
  `}function Ot(e){const a=document.getElementById("btn-notif-bell"),t=document.getElementById("notif-backdrop"),n=document.getElementById("notif-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function qi(e){var d;const a=!!((d=e.session)!=null&&d.is_demo),t=e.notifDrawerOpen?"is-open":"",n=[{key:"unread",label:"Belum Dibaca"},{key:"all",label:"Semua"},{key:"snoozed",label:"Ditunda"},{key:"resolved",label:"Selesai"}],s=c=>{const m=e.approvalBusyCode===c.ticket_code,p=a||!c.can_decide||m,h=c.ticket_code.replace(/[^a-zA-Z0-9_-]/g,"-"),w=Ki(e,c.entity_id),u=a?"Mode Demo baca-saja":c.can_decide?"":c.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
      <article class="notif-approval-card" data-approval-card="${l(c.ticket_code)}">
        <div class="notif-item-top">
          <span class="notif-approval-code tabular">${l(c.ticket_code)}</span>
          <span class="badge is-accent">${l(Fi(c.action_type))}</span>
        </div>
        <div class="notif-title">${l(c.summary_label)}</div>
        <div class="notif-approval-meta">
          <span><strong>Entitas:</strong> ${l(w)} (${l(ta(c.cycle))} ${l(xa(c.period_id,c.cycle))})</span>
          <span><strong>Pengaju:</strong> ${l(c.requested_by)}</span>
          <span><strong>Batas waktu:</strong> <span class="tabular">${l(ji(c.expires_at))}</span></span>
        </div>
        ${u?`<p class="notif-approval-reason" role="note">${l(u)}</p>`:""}
        <div class="field notif-approval-note-field">
          <label for="apr-note-${l(h)}">Catatan Keputusan (Opsional)</label>
          <input
            id="apr-note-${l(h)}"
            type="text"
            maxlength="500"
            placeholder="Tambahkan catatan persetujuan atau penolakan..."
            data-approval-note="${l(c.ticket_code)}"
            ${p?"disabled":""}
          >
        </div>
        <div class="notif-actions">
          <button
            type="button"
            class="btn btn-primary"
            data-approval-decision="approve"
            data-ticket-code="${l(c.ticket_code)}"
            ${p?"disabled":""}
            ${m?'aria-busy="true"':""}
          >${m?"Memproses...":"Setujui"}</button>
          <button
            type="button"
            class="btn admin-btn-danger"
            data-approval-decision="reject"
            data-ticket-code="${l(c.ticket_code)}"
            ${p?"disabled":""}
            ${m?'aria-busy="true"':""}
          >${m?"Memproses...":"Tolak"}</button>
        </div>
      </article>
    `},r=e.pendingApprovals.length>0?`<section class="notif-approval-section" id="notif-approval-section" aria-labelledby="notif-approval-heading">
          <div class="notif-approval-section-head">
            <h3 id="notif-approval-heading" class="notif-approval-heading">Menunggu Persetujuan</h3>
            <span class="badge is-warn tabular">${e.pendingApprovals.length} tiket</span>
          </div>
          ${e.pendingApprovals.map(s).join("")}
        </section>`:"",o=(e.notifLoading||e.approvalsLoading)&&e.notifItems.length===0&&e.pendingApprovals.length===0?Ge(4,"Memuat daftar notifikasi..."):e.notifItems.length===0?'<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>':e.notifItems.map(c=>{const m=c.severity==="high"?'<span class="badge is-danger">Prioritas Tinggi</span>':c.severity==="medium"?'<span class="badge is-warn">Perlu Tindak Lanjut</span>':'<span class="badge is-ok">Informasi</span>',p=c.status==="unread"?"Belum Dibaca":c.status==="snoozed"?`Ditunda${c.snoozed_until?` hingga ${c.snoozed_until.slice(0,16).replace("T"," ")}`:""}`:c.status==="resolved"?"Selesai":"Sudah Dibaca",w=F(c.amount_idr??null)!==null?`<strong>${l(W(c.amount_idr??null))}</strong>`:"",u=c.due_date?`<span>Jatuh tempo: ${l(c.due_date)}</span>`:"";return`
              <article class="notif-item ${c.status==="unread"?"is-unread":""} ${c.status==="resolved"?"is-resolved":""}" data-notif-id="${l(c.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${l(Oi[c.category]??c.category)}</span>
                  ${m}
                </div>
                <div class="notif-title">${l(c.title)}</div>
                <p class="notif-summary">${l(c.summary)}</p>
                ${w||u?`<div class="notif-meta">${w}${u}</div>`:""}
                <div class="subline" style="margin:0; font-size:0.74rem;">Status: ${l(p)}</div>
                <div class="notif-actions">
                  ${c.status==="unread"?`<button type="button" class="btn" data-notif-act="mark_read" data-nid="${l(c.id)}" ${a?"disabled":""}>Tandai Dibaca</button>`:""}
                  ${c.status!=="resolved"?`<button type="button" class="btn btn-primary" data-notif-act="resolve" data-nid="${l(c.id)}" ${a?"disabled":""}>Tandai Selesai</button>
                         <button type="button" class="btn btn-soft" data-notif-act="snooze" data-nid="${l(c.id)}" ${a?"disabled":""}>Tunda 24 Jam</button>`:""}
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
            ${n.map(c=>`<button type="button" role="tab" class="seg-btn" data-notif-status="${c.key}" aria-selected="${e.notifStatusFilter===c.key}">${l(c.label)}</button>`).join("")}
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
  `}function Ni(e,a,t){var n,s,r,o,d;(n=e.querySelector("#btn-notif-bell"))==null||n.addEventListener("click",c=>{c.stopPropagation(),t.onToggleNotifDrawer(!a.notifDrawerOpen)}),(s=e.querySelector("#btn-close-notif"))==null||s.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),(r=e.querySelector("#notif-backdrop"))==null||r.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),e.querySelectorAll("[data-notif-status]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.notifStatus;m&&t.onChangeNotifFilter(m,a.notifCategoryFilter)})}),(o=e.querySelector("#sel-notif-category"))==null||o.addEventListener("change",c=>{const m=c.target.value;t.onChangeNotifFilter(a.notifStatusFilter,m)}),(d=e.querySelector("#btn-eval-alerts"))==null||d.addEventListener("click",()=>{t.onEvaluateAlerts()}),e.querySelectorAll("[data-notif-act]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.nid,p=c.dataset.notifAct;!m||!p||t.onActNotification(m,p==="snooze"?{action:"snooze",snooze_hours:24}:{action:p})})}),e.querySelectorAll("[data-approval-decision]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.ticketCode,p=c.dataset.approvalDecision;if(!m||p!=="approve"&&p!=="reject")return;const h=c.closest("[data-approval-card]"),w=h==null?void 0:h.querySelector("[data-approval-note]"),u=(w==null?void 0:w.value.trim())??"";t.onDecideApproval(m,p,u)})})}const Hi=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function bt(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function gt(e){const a=document.getElementById("btn-analyst-dropdown"),t=document.getElementById("analyst-dropdown");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function Ut(e){const a=document.getElementById("btn-mob-analyst"),t=document.getElementById("analyst-sheet-backdrop"),n=document.getElementById("mobile-analyst-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function qt(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Gi(e,a,t){var o,d,c,m,p,h;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `;const s=w=>{e.querySelectorAll("[data-wiz-panel]").forEach(u=>{u.style.display=Number(u.dataset.wizPanel)===w?"":"none"}),e.querySelectorAll("[data-wiz-pill]").forEach(u=>{const v=Number(u.dataset.wizPill);u.classList.toggle("is-active",v===w),u.classList.toggle("is-done",v<w)})},r=()=>{const w=[];return e.querySelectorAll("[data-onb-row]").forEach(u=>{const v=f=>{var y;return((y=u.querySelector(`[data-onb-f="${f}"]`))==null?void 0:y.value.trim())??""},k=v("entity_id"),P=v("entity_name");if(!k||!P)return;const S=v("entity_level")==="branch"?"branch":"unit",E=S==="branch"&&v("parent_entity_id")||null,b=v("reporting_scope")==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",L=v("wa_aliases").split(",").map(f=>f.trim().toLowerCase()).filter(Boolean);w.push({entity_id:k,entity_name:P,sector:v("sector")||"other_sector",entity_level:S,parent_entity_id:E,reporting_scope:b,min_cash_floor_days:14,wa_aliases:L,erp_branch_code:v("erp_branch_code")||null})}),w};(o=e.querySelector("#btn-onb-next-1"))==null||o.addEventListener("click",()=>{s(2)}),(d=e.querySelector("#btn-onb-back-2"))==null||d.addEventListener("click",()=>s(1)),(c=e.querySelector("#btn-onb-next-2"))==null||c.addEventListener("click",()=>{var S,E,b;const w=((S=e.querySelector("#onb-company-id"))==null?void 0:S.value.trim())??"",u=((E=e.querySelector("#onb-company-name"))==null?void 0:E.value.trim())??"",v=((b=e.querySelector("#onb-admin-user"))==null?void 0:b.value.trim())??"",k=r(),P=e.querySelector("#onb-review-summary");P&&(P.innerHTML=`
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${l(u)} (${l(w)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${l(v)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${k.length}):</strong> ${k.map(L=>`${l(L.entity_name)} [${L.entity_level==="branch"?"Cabang":"Unit"}]`).join(", ")||"Belum ada entitas"}</p>
      `),s(3)}),(m=e.querySelector("#btn-onb-back-3"))==null||m.addEventListener("click",()=>s(2)),(p=e.querySelector("#btn-onb-add-entity"))==null||p.addEventListener("click",()=>{const w=e.querySelector("#onb-entities-list"),u=w==null?void 0:w.querySelector("[data-onb-row]");if(!w||!u)return;const v=u.cloneNode(!0),k=w.querySelectorAll("[data-onb-row]").length;v.dataset.onbRow=String(k),v.querySelectorAll("[data-onb-f]").forEach(P=>{P.tagName==="INPUT"&&(P.value="")}),w.appendChild(v)}),(h=e.querySelector("#onboarding-form"))==null||h.addEventListener("submit",async w=>{var b,L,f,y,A,x;w.preventDefault();const u=((b=e.querySelector("#onb-company-id"))==null?void 0:b.value.trim())??"",v=((L=e.querySelector("#onb-company-name"))==null?void 0:L.value.trim())??"",k=((f=e.querySelector("#onb-admin-user"))==null?void 0:f.value.trim())??"",P=((y=e.querySelector("#onb-admin-name"))==null?void 0:y.value.trim())??"",S=((A=e.querySelector("#onb-admin-pass"))==null?void 0:A.value)??"",E=r();await((x=t.onBootstrapOnboarding)==null?void 0:x.call(t,{company_id:u,company_name:v,currency_code:"IDR",fiscal_year_start_month:1,admin_username:k,admin_full_name:P,admin_password:S,entities:E}))})}function zi(e,a,t){var r,o,d;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `,(o=e.querySelector("#btn-demo-cfo"))==null||o.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"cfo")}),(d=e.querySelector("#btn-demo-analyst"))==null||d.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"analyst")});const s=e.querySelector("#login-form");s==null||s.addEventListener("submit",async c=>{c.preventDefault();const m=e.querySelector("#inp-username"),p=e.querySelector("#inp-password"),h=e.querySelector("#btn-login-submit"),w=(m==null?void 0:m.value.trim())??"",u=(p==null?void 0:p.value)??"";if(w.length<2||u.length<6){const v=e.querySelector(".feedback-banner");if(v)v.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const k=document.createElement("div");k.className="feedback-banner is-error",k.setAttribute("role","alert"),k.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",s.before(k)}m==null||m.focus();return}h&&(h.disabled=!0,h.textContent="Memverifikasi sesi..."),await t.onLogin(w,u)})}function Wi(e,a,t,n,s=!1){var q,J,V,G,ne,se,K,N,Q,$,R,Y,ee,te,Z,M,I;const r=a.session;if(!r){if(a.onboardingStatus&&!a.onboardingStatus.initialized&&!((q=a.demoStatus)!=null&&q.demo_enabled)){Gi(e,a,t);return}zi(e,a,t);return}const o=He(a),d=Ya(),c=o&&o.periods.length>0?o.periods:Hi,m=wt(c,a.cycle),p=a.activeTab==="monitoring",h=a.activeTab==="planning",w=a.activeTab==="trends",u=a.activeTab==="admin",v=a.activeTab==="analyst"||w,k=((J=a.workspace)==null?void 0:J.report.checks)??[],P=k.filter(O=>O.passed).length,S=(V=a.trendsData)==null?void 0:V.tie_out,E=p?`<span class="badge is-ok">Rentang aktif: ${l(be(a.monStartDate))} s.d. ${l(be(a.monEndDate))}</span>`:h?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:w?S?`<span class="badge ${S.is_balanced?"is-ok":"is-warn"} tabular">Rekonsiliasi ${S.passed_count}/${S.total_count}${S.is_balanced?" Cocok (Rp 0)":""}</span>`:`<span class="badge">${l(ta(a.cycle))}</span>`:k.length>0?`<span class="badge ${(G=a.workspace)!=null&&G.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${P}/${k.length}${(ne=a.workspace)!=null&&ne.report.ready?" Cocok":""}</span>`:`<span class="badge">${l(ta(a.cycle))}</span>`,b=O=>O.is_group||O.entity_level==="group"?"Grup":O.entity_level==="branch"?O.reporting_scope==="pnl_cash_only"?"Cabang | L/R & Kas":"Cabang":O.has_children&&(O.children_count??0)>0?`Unit | ${O.children_count} Cabang`:"Unit",L=r.scopes.map(O=>{const ie=O.company_id===a.companyId&&O.entity_id===a.entityId;return`
        <button type="button" class="unit-opt${O.entity_level==="branch"?" is-branch":""}" role="menuitemradio" data-popover-scope="${l(O.company_id)}::${l(O.entity_id)}" aria-checked="${ie}">
          <span class="unit-opt-name">${l(O.entity_name)}</span>
          <span class="badge ${ie?"is-ok":""}">${l(b(O))}</span>
        </button>
      `}).join(""),f=m.map(O=>`<option value="${l(O.value)}" ${O.value===a.period?"selected":""}>${l(O.label)}</option>`).join(""),y=d.map(O=>`<button type="button" class="seg-btn" data-ctx-cycle="${O}" aria-pressed="${O===a.cycle}">${l(ta(O))}</button>`).join(""),A=w&&a.cycle==="monthly"?`<div class="field">
          <span class="field-label" id="lbl-trends-range">Rentang Periode</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-trends-range">
            ${[3,6,12].map(O=>`<button type="button" class="seg-btn" data-trends-range="${O}" aria-pressed="${a.trendsRange===O}">${O} Bulan</button>`).join("")}
          </div>
        </div>`:"",x=p||h||u?`<div class="ctx-right">${E}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${y}</div>
        </div>
        ${A}
        <div class="field">
          <label for="ctx-period">${w?"Periode Akhir":"Periode"}</label>
          <select id="ctx-period">${f}</select>
        </div>
        <div class="ctx-right">${E}</div>
      </div>
    `,j=u?`Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${r.company_id}`:p?`${(o==null?void 0:o.entity_name)??a.entityId} | Rentang ${be(a.monStartDate)} s.d. ${be(a.monEndDate)}`:h?`${(o==null?void 0:o.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(o==null?void 0:o.entity_name)??a.entityId} | ${xa(a.period,a.cycle)} | Siklus ${ta(a.cycle)}`,T=a.feedback?`is-${a.feedback.tone}`:"",_=a.feedback?`<div class="feedback-banner ${T}" role="status" aria-live="polite" aria-atomic="true"><span>${l(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',U={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",trends:"Tren Perubahan Kinerja",reporting:"Laporan Resmi Direksi",admin:"Pengaturan Admin dan Entitas"},D=r.scopes.map(O=>{const ie=O.company_id===a.companyId&&O.entity_id===a.entityId,de=O.entity_level==="branch";return`<button type="button" class="btn ${ie?"btn-primary":""}${de?" is-branch":""}" style="width:100%; justify-content:space-between;${de?" padding-left:24px;":""}" data-sheet-scope="${l(O.company_id)}::${l(O.entity_id)}"><span>${l(O.entity_name)}</span><span>${l(b(O))}</span></button>`}).join("");e.innerHTML=`
    <div class="app-canvas-shell" id="app-shell">
      <header class="focus-nav" role="banner">
        <div class="focus-nav-inner">
          <div class="focus-brand">
            <div class="brand-mark" aria-hidden="true">vF</div>
            <div class="brand-copy">
              <span class="brand-name">veriFAT</span>
              <span class="brand-sub">${l(r.company_id)}</span>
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
                aria-selected="${v}"
                aria-expanded="${a.analystDropdownOpen}"
                aria-haspopup="menu"
                aria-controls="analyst-dropdown"
              >Ruang Analis <span class="nav-caret" aria-hidden="true">&#9662;</span></button>
              <div class="nav-dropdown ${a.analystDropdownOpen?"is-open":""}" id="analyst-dropdown" role="menu" aria-label="Menu Ruang Analis">
                <button type="button" class="nav-dd-item ${a.activeTab==="analyst"?"is-active":""}" role="menuitem" data-ws="analyst">
                  <strong>Kertas Kerja 5 FAT</strong>
                  <span>Tutup buku, 5 laporan, rekonsiliasi, dan temuan</span>
                </button>
                <button type="button" class="nav-dd-item ${w?"is-active":""}" role="menuitem" data-ws="trends">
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
              title="${l((o==null?void 0:o.entity_name)??a.entityId)}"
            >
              <span>${l((o==null?void 0:o.entity_name)??a.entityId)}</span>
              <span aria-hidden="true">&#9662;</span>
            </button>
            ${Ui(a)}
            <div class="nav-actions">
              <div class="unit-menu-wrap" id="unit-menu-wrap">
                <button
                  type="button"
                  class="unit-trigger"
                  id="btn-unit-popover"
                  aria-expanded="${a.unitPopoverOpen}"
                  aria-haspopup="menu"
                  aria-controls="unit-popover-menu"
                  title="${l((o==null?void 0:o.entity_name)??a.entityId)}"
                >
                  <span class="unit-trigger-text">${l((o==null?void 0:o.entity_name)??a.entityId)}</span>
                  <span class="unit-caret" aria-hidden="true">&#9662;</span>
                </button>
                <div class="unit-popover ${a.unitPopoverOpen?"is-open":""}" id="unit-popover-menu" role="menu" aria-label="Pemilih entitas bisnis">
                  ${L}
                </div>
              </div>
              ${r.is_demo?'<span class="badge is-warn" id="badge-demo-readonly">Mode Demo (Baca Saja)</span>':""}
              <span class="nav-user" title="${l(r.full_name)}">${l(r.full_name)}</span>
              <button type="button" class="btn" id="btn-logout">Keluar</button>
            </div>
          </div>
        </div>
      </header>

      <section class="tonal-band" aria-label="Bilah konteks ruang kerja">
        <div class="tonal-inner">
          <div class="title-bar">
            <h1>${l(U[a.activeTab])}</h1>
            <p class="subline">${l(j)}</p>
          </div>
          ${x}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${_}
        <div id="workspace-slot" class="${s?"ws-enter":""}"></div>
      </main>

      <footer class="foot">
        <span>veriFAT Web | ${l(r.company_id)}</span>
        <span>Warna hijau menunjukkan kinerja membaik, merah menunjukkan penurunan. Tanda "n.a." berarti data pembanding belum tersedia.</span>
      </footer>
    </div>

    <nav class="mobile-bottom-bar" aria-label="Navigasi ponsel">
      <button type="button" class="mob-btn" data-ws="monitoring" aria-selected="${a.activeTab==="monitoring"}">Monitoring</button>
      <button type="button" class="mob-btn" data-ws="planning" aria-selected="${a.activeTab==="planning"}">Anggaran</button>
      <button type="button" class="mob-btn" id="btn-mob-analyst" aria-selected="${v}" aria-expanded="${a.mobileAnalystSheetOpen}" aria-controls="mobile-analyst-sheet">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${a.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Unit</button>
    </nav>

    ${qi(a)}
    ${Li(a)}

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
        <button type="button" class="btn ${w?"btn-primary":""}" style="width:100%; justify-content:space-between;" data-ws="trends">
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
        <span class="subline">${l(r.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `,(se=e.querySelector("#btn-unit-popover"))==null||se.addEventListener("click",O=>{O.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(K=e.querySelector("#btn-analyst-dropdown"))==null||K.addEventListener("click",O=>{O.stopPropagation(),t.onToggleAnalystDropdown(!a.analystDropdownOpen)}),(N=e.querySelector("#btn-logout"))==null||N.addEventListener("click",()=>void t.onLogout()),(Q=e.querySelector("#btn-mob-logout"))==null||Q.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(O=>{O.addEventListener("click",()=>{const ie=O.dataset.ws;t.onSelectTab(ie)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(O=>{O.addEventListener("click",()=>{const ie=O.dataset.popoverScope??O.dataset.sheetScope??"",[de,me]=ie.split("::");de&&me&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(de,me))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(O=>{O.addEventListener("click",()=>{const ie=O.dataset.ctxCycle;ie&&t.onSelectCycle(ie)})}),e.querySelectorAll("[data-trends-range]").forEach(O=>{O.addEventListener("click",()=>{const ie=Number(O.dataset.trendsRange);(ie===3||ie===6||ie===12)&&t.onSelectTrendsRange(ie)})}),($=e.querySelector("#ctx-period"))==null||$.addEventListener("change",O=>{t.onSelectPeriod(O.target.value)}),(R=e.querySelector("#btn-mob-top-unit"))==null||R.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(Y=e.querySelector("#btn-mob-analyst"))==null||Y.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!a.mobileAnalystSheetOpen)}),(ee=e.querySelector("#btn-close-analyst-sheet"))==null||ee.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!1)}),(te=e.querySelector("#analyst-sheet-backdrop"))==null||te.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!1)}),(Z=e.querySelector("#btn-mob-sheet"))==null||Z.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(M=e.querySelector("#btn-close-sheet"))==null||M.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(I=e.querySelector("#sheet-backdrop"))==null||I.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),Ni(e,a,t),Ti(e,a,t);const C=e.querySelector("#workspace-slot");C&&n(C)}const wn=["read","edit","approve","run","publish"],xn={read:"Baca",edit:"Ubah",approve:"Setuju",run:"Cek",publish:"Terbit"},Sn=[{value:"fnb_hospitality",label:"Kuliner & Hospitalitas"},{value:"retail_trading",label:"Ritel & Perdagangan"},{value:"services_b2b",label:"Jasa B2B"},{value:"logistics_distribution",label:"Logistik & Distribusi"},{value:"property_leasing",label:"Properti & Sewa"},{value:"manufacturing_light",label:"Manufaktur Ringan"},{value:"agriculture_processing",label:"Agribisnis & Pengolahan"},{value:"digital_commerce",label:"Niaga Digital"},{value:"healthcare_clinic",label:"Kesehatan & Klinik"},{value:"other_sector",label:"Sektor Lainnya"}],Vi=new Map(Sn.map(e=>[e.value,e.label])),et={primary:"Utama",fallback:"Cadangan",standby:"Siaga"},ft={gemini:"Gemini (AI Studio)",ollama:"Ollama Lokal",deterministic:"Mode Deterministik"},Yi=[{value:"auto",label:"Otomatis (sesuai hak akses)"},{value:"executive",label:"Direktur / Eksekutif (Ringkasan grup)"},{value:"unit_manager",label:"Manajer Unit (Unit dan cabang anak)"},{value:"branch_head",label:"Kepala Cabang (Fokus cabang)"}],Ji={auto:"Otomatis",executive:"Eksekutif",unit_manager:"Manajer Unit",branch_head:"Kepala Cabang"},Et=[{key:"daily_cash",field:"digest_daily_cash",label:"Kas Harian",shortLabel:"Kas Harian"},{key:"urgent_bills",field:"digest_urgent_bills",label:"Tagihan Jatuh Tempo & AP/AR",shortLabel:"Tagihan"},{key:"weekly_cash",field:"digest_weekly_cash",label:"Ringkasan Kas Mingguan",shortLabel:"Mingguan"},{key:"monthly_report",field:"digest_monthly_report",label:"Laporan Tutup Buku Bulanan",shortLabel:"Bulanan"}],En=[{rule_key:"ap_due_urgent",label:"Utang Pemasok Jatuh Tempo (AP)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"ar_due_urgent",label:"Piutang Klien Jatuh Tempo (AR)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"cash_floor_warning",label:"Peringatan Batas Aman Kas 14 Hari",enabled:!0,schedule_wib:"08:00",threshold_days:14,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"spend_price_spike",label:"Lonjakan Biaya Operasional",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:"5.00",channels:["web","whatsapp"]},{rule_key:"daily_digest",label:"Ringkasan Harian Kas dan Tagihan",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:null,channels:["web","whatsapp"]}],Xi=[{value:1,label:"Senin"},{value:2,label:"Selasa"},{value:3,label:"Rabu"},{value:4,label:"Kamis"},{value:5,label:"Jumat"},{value:6,label:"Sabtu"},{value:7,label:"Minggu"}],Nt={sync:"Sinkronisasi Data",daily_alerts:"Pengingat Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan"};function Qi(e){return e==="branch_head"?{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!1}:{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0}}function An(e){if(e.wa_preferences)return e.wa_preferences;const a=e.scopes.some(n=>n.is_group_scope),t=e.scopes.length;return{recipient_role_profile:"auto",digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0,effective_mode:a||t>1?"multi":"single",effective_entity_count:t}}function Pn(e){const a=e.filter(o=>(o.entity_level??"unit")!=="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),t=e.filter(o=>(o.entity_level??"unit")==="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),n=new Map;for(const o of t){const d=o.parent_entity_id??"",c=n.get(d)??[];c.push(o),n.set(d,c)}const s=[],r=new Set;for(const o of a){s.push({entity:o,depth:0}),r.add(o.entity_id);for(const d of n.get(o.entity_id)??[])s.push({entity:d,depth:1}),r.add(d.entity_id)}for(const o of t)r.has(o.entity_id)||s.push({entity:o,depth:1});return s}function Zi(e){const a=new Map(e.map(t=>[t.rule_key,t]));return En.map(t=>{const n=a.get(t.rule_key);return n?{...t,...n}:{...t}})}function Sa(e){if(!e)return"Belum ada";const a=new Date(e);if(Number.isNaN(a.getTime()))return e.slice(0,16);const t=n=>String(n).padStart(2,"0");return`${a.getFullYear()}-${t(a.getMonth()+1)}-${t(a.getDate())} ${t(a.getHours())}:${t(a.getMinutes())}`}function es(e){var h,w;const a=e.adminUsers.filter(u=>u.is_active&&!u.is_demo).length,t=e.adminUsers.filter(u=>!u.is_demo).length,n=e.adminEntities.filter(u=>u.is_active).length,s=e.adminEntities.filter(u=>(u.entity_level??"unit")==="unit").length,r=e.adminEntities.filter(u=>(u.entity_level??"unit")==="branch").length,o=e.adminLlmProfiles.find(u=>u.role==="primary"),d=o?ft[o.provider]:e.adminLlmConfig?ft[e.adminLlmConfig.provider]:"Mode Deterministik",c=(o==null?void 0:o.model_name)??((h=e.adminLlmConfig)==null?void 0:h.model_name)??"deterministic",m=e.adminUsers.filter(u=>!!u.wa_bound&&!u.is_demo).length,p=(w=e.adminBotStatus)!=null&&w.device_connected?"Gateway terhubung":"Gateway belum aktif";return`
    <section class="admin-kpi-strip" aria-label="Ringkasan Administrasi">
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Operator Aktif</span>
        <strong class="admin-kpi-value tabular">${a} / ${t}</strong>
        <span class="admin-kpi-meta">Akun operasional non-demo</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Entitas Aktif</span>
        <strong class="admin-kpi-value tabular">${n}</strong>
        <span class="admin-kpi-meta">${s} unit induk, ${r} cabang</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Penyedia LLM Utama</span>
        <strong class="admin-kpi-value">${l(d)}</strong>
        <span class="admin-kpi-meta">${l(c)}</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Penerima WhatsApp Tertaut</span>
        <strong class="admin-kpi-value tabular">${m}</strong>
        <span class="admin-kpi-meta">${l(p)}</span>
      </div>
    </section>
  `}function as(e,a,t){const n=new Map(t.map(r=>[r.entity_id,r]));return[{id:e,label:`Konsolidasi Grup (${e})`,isGroup:!0,depth:0},...Pn(a).map(({entity:r,depth:o})=>({id:r.entity_id,label:`${o>0?"Cabang: ":""}${r.entity_name}`,isGroup:!1,depth:o}))].map(r=>{const o=n.get(r.id),d=new Set((o==null?void 0:o.permissions)??[]),c=r.depth>0?' style="padding-left:18px;"':"";return`
        <tr data-scope-row="${l(r.id)}" data-is-group="${r.isGroup?"1":"0"}">
          <td${c}>
            <strong>${l(r.label)}</strong>
            <div class="muted" style="font-size:0.71rem;">${l(r.id)}</div>
          </td>
          ${wn.map(m=>{const p=d.has(m)?"checked":"";return`
              <td>
                <input
                  type="checkbox"
                  data-matrix-ent="${l(r.id)}"
                  data-matrix-perm="${m}"
                  data-matrix-group="${r.isGroup?"1":"0"}"
                  ${p}
                  aria-label="${l(xn[m])} untuk ${l(r.label)}"
                />
              </td>
            `}).join("")}
        </tr>
      `}).join("")}function ts(e){const a=new Map;return e.querySelectorAll("input[data-matrix-ent]").forEach(t=>{if(!t.checked)return;const n=t.dataset.matrixEnt??"",s=t.dataset.matrixPerm,r=t.dataset.matrixGroup==="1";if(!n)return;const o=a.get(n)??{isGroup:r,perms:new Set};o.perms.add(s),o.perms.add("read"),a.set(n,o)}),Array.from(a.entries()).map(([t,n])=>({entity_id:t,is_group_scope:n.isGroup,permissions:Array.from(n.perms)}))}function ns(e){const a=e.adminDrawer;if(!a)return"";let t="",n="",s="Simpan",r="admin-drawer-form";if(a.kind==="user_create"||a.kind==="user_edit"){const o=a.kind==="user_edit",d=o?e.adminUsers.find(c=>c.user_id===a.targetId)??null:null;if(o&&!d)return"";t=o?`Ubah Operator: ${d.username}`:"Tambah Operator",s=o?"Simpan Perubahan":"Tambah Operator",r="admin-user-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field">
          <label for="adm-drw-username">Nama Pengguna</label>
          <input id="adm-drw-username" name="username" type="text" required minlength="2" maxlength="80" value="${l((d==null?void 0:d.username)??"")}" ${o?"disabled":""} placeholder="mis. manajer_ritel" />
        </div>
        <div class="admin-form-field">
          <label for="adm-drw-fullname">Nama Lengkap</label>
          <input id="adm-drw-fullname" name="full_name" type="text" required minlength="2" maxlength="120" value="${l((d==null?void 0:d.full_name)??"")}" placeholder="Nama tampilan operator" />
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
              ${wn.map(c=>`<th>${l(xn[c])}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${as(e.companyId,e.adminEntities,(d==null?void 0:d.scopes)??[])}
          </tbody>
        </table>
      </div>
    `}else if(a.kind==="entity_create"||a.kind==="entity_edit"){const o=a.kind==="entity_edit",d=o?e.adminEntities.find(p=>p.entity_id===a.targetId)??null:null;if(o&&!d)return"";const c=(d==null?void 0:d.entity_level)==="branch"?"branch":"unit",m=e.adminEntities.filter(p=>(p.entity_level??"unit")==="unit"&&p.entity_id!==(d==null?void 0:d.entity_id));t=o?`Ubah Entitas: ${d.entity_id}`:"Tambah Entitas",s=o?"Simpan Perubahan":"Tambah Entitas",r="admin-entity-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field">
          <label for="adm-ent-id">Kode Entitas</label>
          <input id="adm-ent-id" name="entity_id" type="text" required pattern="^[a-z][a-z0-9_]{2,63}$" value="${l((d==null?void 0:d.entity_id)??"")}" ${o?"disabled":""} placeholder="mis. bu_05_distribusi" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-name">Nama Entitas</label>
          <input id="adm-ent-name" name="entity_name" type="text" required minlength="2" maxlength="120" value="${l((d==null?void 0:d.entity_name)??"")}" placeholder="Nama bisnis lengkap" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-sector">Sektor Bisnis</label>
          <select id="adm-ent-sector" name="sector" required>
            ${Sn.map(p=>`<option value="${p.value}" ${((d==null?void 0:d.sector)??"retail_trading")===p.value?"selected":""}>${l(p.label)}</option>`).join("")}
          </select>
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-floor">Batas Kas Minimal (Hari)</label>
          <input id="adm-ent-floor" name="min_cash_floor_days" type="number" min="14" max="180" required value="${l(String((d==null?void 0:d.min_cash_floor_days)??14))}" />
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
            ${m.map(p=>`<option value="${l(p.entity_id)}" ${(d==null?void 0:d.parent_entity_id)===p.entity_id?"selected":""}>${l(p.entity_name)} (${l(p.entity_id)})</option>`).join("")}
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
          <input id="adm-ent-erp" name="erp_branch_code" type="text" maxlength="64" value="${l((d==null?void 0:d.erp_branch_code)??"")}" placeholder="mis. CAB-SEL-01" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-ent-aliases">Alias WhatsApp (pisahkan koma)</label>
          <input id="adm-ent-aliases" name="wa_aliases" type="text" value="${l(((d==null?void 0:d.wa_aliases)??[]).join(", "))}" placeholder="mis. distribusi, gudang barat" />
          <p class="admin-form-hint">Digunakan veriFAT-bot untuk mengenali entitas saat operator menyebut nama panggilan di WhatsApp.</p>
        </div>
      </div>
    `}else if(a.kind==="llm_create"||a.kind==="llm_edit"){const o=a.kind==="llm_edit",d=o?e.adminLlmProfiles.find(p=>p.profile_id===a.targetId)??null:null;if(o&&!d)return"";const c=(d==null?void 0:d.provider)??"gemini",m=!!(d!=null&&d.is_system_default);t=o?`Ubah Profil LLM: ${d.profile_name}`:"Tambah Profil LLM",s=o?"Simpan Profil":"Tambah Profil",r="admin-llm-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field is-full">
          <label for="adm-llm-name">Nama Profil</label>
          <input id="adm-llm-name" name="profile_name" type="text" required minlength="2" maxlength="80" value="${l((d==null?void 0:d.profile_name)??"")}" placeholder="mis. Gemini Utama" />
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
          <input id="adm-llm-model" name="model_name" type="text" ${m?"disabled":""} value="${l((d==null?void 0:d.model_name)??"gemini-2.5-flash-lite")}" placeholder="gemini-2.5-flash-lite" />
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-timeout">Batas Waktu (Detik)</label>
          <input id="adm-llm-timeout" name="timeout_sec" type="number" min="3" max="120" value="${l(String((d==null?void 0:d.timeout_sec)??15))}" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-llm-quota">Kuota Panggilan Harian</label>
          <input id="adm-llm-quota" name="max_daily_calls" type="number" min="0" max="100000" value="${l(String((d==null?void 0:d.max_daily_calls)??250))}" />
        </div>
        <div class="admin-form-field is-full" id="adm-llm-url-wrap" ${c==="ollama"?"":'style="display:none;"'}>
          <label for="adm-llm-url">URL Dasar Ollama</label>
          <input id="adm-llm-url" name="base_url" type="url" value="${l((d==null?void 0:d.base_url)??"http://127.0.0.1:11434")}" placeholder="http://127.0.0.1:11434" />
        </div>
        <div class="admin-form-field is-full" id="adm-llm-key-wrap" ${c==="gemini"&&!m?"":'style="display:none;"'}>
          <label for="adm-llm-key">Kunci API (dienkripsi Fernet)</label>
          <input id="adm-llm-key" name="api_key" type="password" autocomplete="new-password" placeholder="${d!=null&&d.has_api_key?`Tersimpan (${d.api_key_masked}). Kosongkan jika tidak diganti.`:"Masukkan kunci API baru"}" />
          ${o&&(d!=null&&d.has_api_key)?'<label class="admin-check-row" style="margin-top:4px;"><input type="checkbox" name="clear_api_key" /> <span>Hapus kunci API tersimpan dari database</span></label>':'<p class="admin-form-hint">Kunci API tidak pernah ditampilkan kembali secara utuh setelah disimpan.</p>'}
        </div>
      </div>
    `}else if(a.kind==="wa_bind"){const o=e.adminUsers.find(c=>c.user_id===a.targetId)??null;if(!o)return"";const d=An(o);t=o.wa_bound?`Ubah Tautan WhatsApp: ${o.username}`:`Tautkan WhatsApp: ${o.username}`,s=o.wa_bound?"Simpan Tautan":"Tautkan WhatsApp",r="admin-wa-drawer-form",n=`
      <div class="admin-form-field">
        <label for="adm-wa-phone">Nomor WhatsApp (Format E.164)</label>
        <input id="adm-wa-phone" name="whatsapp_e164" type="tel" autocomplete="off" ${o.wa_bound?"":"required"} placeholder="${o.wa_bound?`Tersimpan (${o.wa_masked_number}). Isi hanya jika ganti nomor.`:"+6281234567890"}" />
        <p class="admin-form-hint">Nomor dienkripsi Fernet dan hanya ditampilkan tersamarkan pada daftar penerima.</p>
      </div>
      <div class="admin-form-field">
        <label for="adm-wa-profile">Profil Peran Penerima</label>
        <select id="adm-wa-profile" name="recipient_role_profile">
          ${Yi.map(c=>`<option value="${c.value}" ${d.recipient_role_profile===c.value?"selected":""}>${l(c.label)}</option>`).join("")}
        </select>
      </div>
      <div class="admin-form-field">
        <label>Pilihan Laporan Otomatis WhatsApp</label>
        ${Et.map(c=>`
            <label class="admin-clone-item">
              <input type="checkbox" name="${c.field}" ${d[c.field]?"checked":""} />
              <span>${l(c.label)}</span>
            </label>
          `).join("")}
      </div>
    `}return`
    <div class="admin-side-panel-backdrop" id="admin-side-panel-backdrop" role="presentation">
      <aside class="admin-side-panel" role="dialog" aria-modal="true" aria-labelledby="admin-drawer-title">
        <div class="admin-side-panel-head">
          <h3 id="admin-drawer-title">${l(t)}</h3>
          <button class="btn btn-sm" type="button" id="btn-close-admin-drawer" aria-label="Tutup panel samping">Tutup</button>
        </div>
        <form id="${r}" class="admin-side-panel-body" data-target-id="${l(a.targetId??"")}" style="margin:0;">
          ${n}
          <div class="admin-side-panel-foot" style="margin: auto -20px -18px -20px;">
            <button class="btn" type="button" id="btn-cancel-admin-drawer">Batal</button>
            <button class="btn btn-primary" type="submit">${l(s)}</button>
          </div>
        </form>
      </aside>
    </div>
  `}function is(e){const a=e.adminModal;if(!a)return"";let t="",n="Konfirmasi",s=!1,r="";switch(a.kind){case"user_deactivate":t=`Operator ${a.label} tidak dapat masuk ke veriFAT Web sampai diaktifkan kembali. Seluruh sesi aktif akan dicabut.`,n="Nonaktifkan",s=!0;break;case"user_reactivate":t=`Aktifkan kembali akun operator ${a.label} beserta cakupan akses terakhirnya?`,n="Aktifkan";break;case"user_delete":t=`Hapus permanen operator ${a.label}? Tindakan ini hanya tersedia untuk akun tanpa riwayat audit atau transaksi.`,n="Hapus Permanen",s=!0;break;case"entity_archive":t=`Entitas ${a.label} akan diarsipkan dan disembunyikan dari daftar operasional aktif. Data historis tetap terjaga.`,n="Arsipkan",s=!0;break;case"entity_reactivate":t=`Aktifkan kembali entitas ${a.label} pada registri operasional dan konsolidasi grup?`,n="Aktifkan";break;case"entity_delete":t=`Hapus permanen entitas ${a.label}? Tindakan ini akan menghapus konfigurasi disk serta baris dim_entity di DuckDB.`,n="Hapus Permanen",s=!0;break;case"llm_delete":t=`Hapus profil LLM ${a.label}? Tindakan ini tidak dapat dibatalkan.`,n="Hapus Profil",s=!0;break;case"llm_reset":t="Seluruh penyedia LLM eksternal akan dipindahkan ke status Siaga dan sistem kembali memakai Mode Deterministik.",n="Reset ke Deterministik",s=!0;break;case"alert_reset":t=`Kembalikan 5 aturan pengingat entitas ${a.label} ke pengaturan bawaan sistem?`,n="Reset ke Bawaan",s=!0;break;case"alert_clone":{const o=e.adminEntities.filter(d=>d.entity_id!==a.targetId&&d.is_active);t=`Pilih entitas sasaran yang akan menerima salinan 5 aturan pengingat dari ${a.label}.`,n="Salin Aturan",r=o.length?`<div class="admin-clone-list">${o.map(d=>`
                <label class="admin-clone-item">
                  <input type="checkbox" name="clone_target" value="${l(d.entity_id)}" />
                  <span>${l(d.entity_name)} <span class="muted">(${l(d.entity_id)})</span></span>
                </label>
              `).join("")}</div>`:'<p class="admin-form-hint">Tidak ada entitas aktif lain untuk disalin.</p>';break}case"wa_unbind":t=`Cabut tautan nomor WhatsApp dari operator ${a.label}? Operator tidak lagi menerima laporan otomatis atau mengakses bot lewat WhatsApp.`,n="Cabut Tautan",s=!0;break}return`
    <div class="admin-modal-backdrop" id="admin-modal-backdrop" role="presentation">
      <div class="admin-modal" role="alertdialog" aria-modal="true" aria-labelledby="admin-modal-title">
        <div class="admin-modal-head">
          <h3 id="admin-modal-title">${l(a.title)}</h3>
          <button class="btn btn-sm" type="button" id="btn-close-admin-modal" aria-label="Tutup dialog">Tutup</button>
        </div>
        <div class="admin-modal-body">
          <p style="margin:0;">${l(t)}</p>
          ${r}
        </div>
        <div class="admin-modal-foot">
          <button class="btn" type="button" id="btn-cancel-admin-modal">Batal</button>
          <button class="btn ${s?"admin-btn-danger":"btn-primary"}" type="button" id="btn-confirm-admin-modal">${l(n)}</button>
        </div>
      </div>
    </div>
  `}function ss(e){const a=e.adminUserSearch.trim().toLowerCase(),t=e.adminUsers.filter(s=>!(e.adminUserStatusFilter==="active"&&!s.is_active||e.adminUserStatusFilter==="inactive"&&s.is_active||e.adminUserEntityFilter!=="all"&&!s.scopes.some(r=>r.entity_id===e.adminUserEntityFilter||r.entity_id==="*")||a&&!`${s.username} ${s.full_name}`.toLowerCase().includes(a))),n=e.adminLoading?Oe(5,5):t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Tidak ada operator yang sesuai filter.</td></tr>':t.map(s=>{var p;const r=s.user_id===((p=e.session)==null?void 0:p.user_id),o=!s.is_demo&&!s.has_audit_history&&!r,d=s.scopes.length?s.scopes.slice(0,3).map(h=>`<span class="admin-pill-neutral" title="${l(h.permissions.join(", "))}">${l(h.is_group_scope?"Grup":h.entity_id)}</span>`).join(" ")+(s.scopes.length>3?` <span class="muted">+${s.scopes.length-3}</span>`:""):'<span class="muted">Belum ada</span>',c=s.is_demo?'<span class="admin-pill-warn">Demo Baca-Saja</span>':s.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>',m=s.is_demo?'<span class="muted" style="font-size:0.78rem;">Terkunci sistem</span>':`
                <div class="admin-action-group">
                  <button class="btn btn-sm" type="button" id="btn-edit-user-${l(s.user_id)}" data-admin-user-edit="${l(s.user_id)}">Ubah</button>
                  ${r?"":`<button class="btn btn-sm ${s.is_active?"admin-btn-danger":""}" type="button" data-admin-user-toggle="${l(s.user_id)}" data-next-active="${s.is_active?"0":"1"}" data-label="${l(s.username)}">${s.is_active?"Nonaktifkan":"Aktifkan"}</button>`}
                  ${o?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-user-delete="${l(s.user_id)}" data-label="${l(s.username)}">Hapus</button>`:""}
                </div>
              `;return`
              <tr>
                <td>
                  <strong>${l(s.username)}</strong>
                  <div class="muted" style="font-size:0.78rem;">${l(s.full_name)}</div>
                </td>
                <td>${c}</td>
                <td><div class="admin-action-group">${d}</div></td>
                <td>${s.wa_bound?`<span class="admin-pill-active">${l(s.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
                <td>${m}</td>
              </tr>
            `}).join("");return`
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <input id="admin-user-search" type="search" value="${l(e.adminUserSearch)}" placeholder="Cari nama pengguna atau nama lengkap" aria-label="Cari operator" />
          <select id="admin-user-status" aria-label="Filter status operator">
            <option value="all" ${e.adminUserStatusFilter==="all"?"selected":""}>Semua Status</option>
            <option value="active" ${e.adminUserStatusFilter==="active"?"selected":""}>Aktif</option>
            <option value="inactive" ${e.adminUserStatusFilter==="inactive"?"selected":""}>Nonaktif</option>
          </select>
          <select id="admin-user-entity" aria-label="Filter entitas operator">
            <option value="all" ${e.adminUserEntityFilter==="all"?"selected":""}>Semua Entitas</option>
            <option value="${l(e.companyId)}" ${e.adminUserEntityFilter===e.companyId?"selected":""}>Konsolidasi Grup</option>
            ${e.adminEntities.map(s=>`<option value="${l(s.entity_id)}" ${e.adminUserEntityFilter===s.entity_id?"selected":""}>${l(s.entity_name)}</option>`).join("")}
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
  `}function ls(e){const a=e.adminEntitySearch.trim().toLowerCase(),t=e.adminEntities.filter(r=>{const o=r.entity_level??"unit";return!(e.adminEntityLevelFilter!=="all"&&o!==e.adminEntityLevelFilter||e.adminEntityStatusFilter==="active"&&!r.is_active||e.adminEntityStatusFilter==="archived"&&r.is_active||a&&!`${r.entity_id} ${r.entity_name} ${r.sector}`.toLowerCase().includes(a))}),n=Pn(t),s=e.adminLoading?Oe(6,5):n.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Tidak ada entitas bisnis yang sesuai filter.</td></tr>':n.map(({entity:r,depth:o})=>{const d=(r.entity_level??"unit")==="branch"?"Cabang":"Unit Induk",c=Vi.get(r.sector)??r.sector,m=!r.has_children&&!r.has_financial_data,p=r.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Arsip</span>';return`
              <tr>
                <td${o>0?' style="padding-left:24px;"':""}>
                  <strong>${l(r.entity_name)}</strong>
                  <div class="muted" style="font-size:0.76rem;">${l(r.entity_id)}${r.erp_branch_code?` | ERP: ${l(r.erp_branch_code)}`:""}</div>
                </td>
                <td><span class="admin-pill-neutral">${l(d)}</span>${r.parent_entity_id?`<div class="muted" style="font-size:0.72rem;margin-top:2px;">Induk: ${l(r.parent_entity_id)}</div>`:""}</td>
                <td>${l(c)}</td>
                <td class="tabular">${r.min_cash_floor_days} hari</td>
                <td>${p}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" id="btn-edit-entity-${l(r.entity_id)}" data-admin-entity-edit="${l(r.entity_id)}">Ubah</button>
                    <button class="btn btn-sm ${r.is_active?"admin-btn-danger":""}" type="button" data-admin-entity-toggle="${l(r.entity_id)}" data-next-active="${r.is_active?"0":"1"}" data-label="${l(r.entity_name)}">${r.is_active?"Arsipkan":"Aktifkan"}</button>
                    ${m?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-entity-delete="${l(r.entity_id)}" data-label="${l(r.entity_name)}">Hapus</button>`:""}
                  </div>
                </td>
              </tr>
            `}).join("");return`
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <input id="admin-entity-search" type="search" value="${l(e.adminEntitySearch)}" placeholder="Cari kode, nama, atau sektor entitas" aria-label="Cari entitas" />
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
          <tbody>${s}</tbody>
        </table>
      </div>
    </div>
  `}const at={company_profile:"Profil Perusahaan",policy:"Kebijakan Internal",glossary:"Glosarium Istilah",business_rule:"Aturan Bisnis"},tt={sop:"SOP",policy:"Kebijakan",kpi_target:"Target KPI",meeting_note:"Notulen Rapat",contract:"Kontrak"};function rs(e,a){var n;if(!a)return"Grup";const t=e.adminEntities.find(s=>s.entity_id===a)??((n=e.session)==null?void 0:n.scopes.find(s=>s.entity_id===a));return t?t.entity_name:a}function os(e){const a=e.adminLlmProfiles,t=e.adminLlmChain,n=t.length?t.map((r,o)=>{const d=o===0,c=r.role==="primary"?"Utama":r.role==="fallback"?"Cadangan":"Deterministik";return`${o>0?'<span class="admin-llm-chain-arrow">&gt;</span>':""}<span class="admin-llm-chain-step ${d?"is-primary":""}">${l(c)}: ${l(r.profile_name)} (${l(r.model_name)})</span>`}).join(""):'<span class="admin-llm-chain-step is-primary">Deterministik: Mode Deterministik</span>',s=e.adminLlmProfilesLoading?Oe(6,3):a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada profil LLM tersimpan.</td></tr>':a.map(r=>{const o=r.role==="primary"?`<span class="admin-pill-active">${et[r.role]}</span>`:r.role==="fallback"?`<span class="admin-pill-warn">${et[r.role]}</span>`:`<span class="admin-pill-neutral">${et[r.role]}</span>`,d=r.provider==="gemini"?r.has_api_key?`<span>${l(r.api_key_masked)}</span><div class="muted" style="font-size:0.72rem;">Sumber: ${l(r.api_key_source)}</div>`:'<span class="admin-pill-err">Belum diisi</span>':r.provider==="ollama"?`<span class="muted">${l(r.base_url||"http://127.0.0.1:11434")}</span>`:'<span class="muted">Tidak diperlukan</span>',c=r.last_test_ok===!0?`<span class="admin-pill-ok">Berhasil (${r.last_test_latency_ms??0} ms)</span><div class="muted" style="font-size:0.71rem;">${l(Sa(r.last_test_at))}</div>`:r.last_test_ok===!1?`<span class="admin-pill-err">Gagal</span><div class="muted" style="font-size:0.71rem;">${l(Sa(r.last_test_at))}</div>`:'<span class="muted">Belum diuji</span>',m=!r.is_system_default&&r.role!=="primary",p=e.adminLlmTestingProfileId===r.profile_id;return`
              <tr>
                <td>
                  <strong>${l(r.profile_name)}</strong>
                  ${r.is_system_default?'<div class="muted" style="font-size:0.72rem;">Bawaan sistem</div>':""}
                </td>
                <td>
                  <div>${l(ft[r.provider])}</div>
                  <div class="muted" style="font-size:0.74rem;">${l(r.model_name)}</div>
                </td>
                <td>${o}</td>
                <td>${d}</td>
                <td class="tabular">${r.max_daily_calls>0?`${r.calls_today} / ${r.max_daily_calls}`:"Tanpa batas"}</td>
                <td>${c}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" data-admin-llm-test="${l(r.profile_id)}" ${p?"disabled":""}>${p?"Menguji...":"Uji"}</button>
                    <button class="btn btn-sm" type="button" id="btn-edit-llm-${l(r.profile_id)}" data-admin-llm-edit="${l(r.profile_id)}">Ubah</button>
                    ${m?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-llm-delete="${l(r.profile_id)}" data-label="${l(r.profile_name)}">Hapus</button>`:""}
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
          <tbody>${s}</tbody>
        </table>
      </div>
    </div>
  `}function ds(e){const a=e.adminContextEntries,t=e.adminContextEditingId?a.find(s=>s.entry_id===e.adminContextEditingId)??null:null,n=e.adminContextLoading&&a.length===0?Oe(6,3):e.adminContextError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminContextError)}</span><button class="btn" type="button" id="btn-reload-admin-context">Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada entri konteks perusahaan. Tambahkan profil, kebijakan, glosarium, atau aturan bisnis melalui formulir di atas.</td></tr>':a.map(s=>`
                <tr data-admin-ctx-row="${l(s.entry_id)}">
                  <td><span class="admin-pill-active">${l(at[s.category]??s.category)}</span></td>
                  <td>
                    <strong>${l(s.title)}</strong>
                    <div class="muted" style="font-size:0.74rem; margin-top:2px;">Diperbarui oleh ${l(s.updated_by)}</div>
                  </td>
                  <td><div class="admin-context-content-cell">${l(s.content)}</div></td>
                  <td class="num tabular">${l(String(s.sort_order))}</td>
                  <td>${s.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>'}</td>
                  <td>
                    <div class="admin-action-group">
                      <button class="btn" type="button" data-admin-ctx-edit="${l(s.entry_id)}">Ubah</button>
                      <button class="btn admin-btn-danger" type="button" data-admin-ctx-delete="${l(s.entry_id)}">Hapus</button>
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

      <form id="admin-context-form" class="admin-context-form" data-editing-id="${l((t==null?void 0:t.entry_id)??"")}" novalidate>
        <div class="admin-form-grid">
          <div class="admin-form-field">
            <label for="adm-ctx-category">Kategori</label>
            <select id="adm-ctx-category" name="category">
              ${Object.keys(at).map(s=>`<option value="${s}" ${((t==null?void 0:t.category)??"company_profile")===s?"selected":""}>${l(at[s])}</option>`).join("")}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="adm-ctx-sort">Urutan Prioritas</label>
            <input id="adm-ctx-sort" name="sort_order" type="number" min="0" max="10000" value="${l(String((t==null?void 0:t.sort_order)??100))}" />
          </div>
          <div class="admin-form-field" style="grid-column: 1 / -1;">
            <label for="adm-ctx-title">Judul Entri</label>
            <input id="adm-ctx-title" name="title" type="text" maxlength="160" required placeholder="Contoh: Kebijakan Batas Aman Kas Grup" value="${l((t==null?void 0:t.title)??"")}" />
          </div>
          <div class="admin-form-field" style="grid-column: 1 / -1;">
            <label for="adm-ctx-content">Isi Konteks (tanpa PII atau rahasia)</label>
            <textarea id="adm-ctx-content" name="content" maxlength="2000" required placeholder="Tuliskan aturan bisnis, definisi istilah, atau kebijakan perusahaan...">${l((t==null?void 0:t.content)??"")}</textarea>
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
  `}function cs(e){const a=e.adminLlmTraces;if(e.adminTracesLoading&&!a)return`<div class="admin-section-card">${Ge(3,"Memuat kuota dan jejak LLM...")}</div>`;if(e.adminTracesError&&!a)return`
      <div class="admin-section-card">
        <div class="feedback-banner is-error" role="alert">
          <span>${l(e.adminTracesError)}</span>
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
    `;const t=a.quota,n=a.summary,s=t.allowed?'<span class="admin-pill-ok">Kuota Tersedia</span>':'<span class="admin-pill-err">Batas Tercapai</span>',r=a.traces.length===0?'<tr><td colspan="10" class="muted" style="text-align:center;padding:20px;">Belum ada jejak panggilan LLM yang tercatat.</td></tr>':a.traces.slice(0,50).map(o=>{const d=Array.isArray(o.steps)?o.steps:[],c=d.length>0,m=c&&e.adminExpandedTraceId===o.trace_id,h=`trace-steps-${o.trace_id.replace(/[^a-zA-Z0-9_-]/g,"-")}`,w=c?`<button
                type="button"
                class="btn admin-trace-toggle-btn"
                data-toggle-trace="${l(o.trace_id)}"
                aria-expanded="${m?"true":"false"}"
                aria-controls="${l(h)}"
              >Rincian (${l(String(d.length))})</button>`:'<span class="muted">0 langkah</span>',u=m?`<tr class="admin-trace-detail-row" id="${l(h)}" data-trace-detail="${l(o.trace_id)}">
                <td colspan="10">
                  <div class="admin-trace-steps-box" role="region" aria-label="Rincian langkah eksekusi jejak ${l(o.trace_id)}">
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
                        ${d.map(v=>{const k=v.tool_name?yn[v.tool_name]??v.tool_name.replace(/_/g," "):"n.a.",P=String(v.status||"").toLowerCase(),S=P==="ok"||P==="success"||P==="passed"?`<span class="admin-pill-ok">${l(v.status)}</span>`:P==="error"||P==="failed"?`<span class="admin-pill-err">${l(v.status)}</span>`:`<span class="admin-pill-neutral">${l(v.status||"n.a.")}</span>`;return`
                              <tr>
                                <td class="num tabular">${l(String(v.step_index))}</td>
                                <td>${l(v.node||"n.a.")}</td>
                                <td>${l(k)}</td>
                                <td>${l(v.entity_id||"n.a.")}</td>
                                <td class="num tabular">${l(String(v.latency_ms))}</td>
                                <td>${S}</td>
                                <td class="muted">${v.error_code?l(v.error_code):"n.a."}</td>
                              </tr>
                            `}).join("")}
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>`:"";return`
            <tr data-trace-row="${l(o.trace_id)}">
              <td class="tabular" style="white-space:nowrap;">${l(Sa(o.created_at))}</td>
              <td>${l(o.channel)}</td>
              <td>
                <div>${l(o.provider)}</div>
                <div class="muted" style="font-size:0.72rem;">${l(o.model_name)}</div>
              </td>
              <td>${l(o.graph_name)}</td>
              <td class="num tabular">${l(String(o.latency_ms))}</td>
              <td class="num tabular">${l(String(o.prompt_tokens_est))} / ${l(String(o.completion_tokens_est))}</td>
              <td>${o.audit_passed?'<span class="admin-pill-ok">Lolos</span>':'<span class="admin-pill-err">Gagal</span>'}</td>
              <td>${o.fallback_used?'<span class="admin-pill-warn">Ya</span>':'<span class="admin-pill-neutral">Tidak</span>'}</td>
              <td class="muted">${o.error_code?l(o.error_code):"n.a."}</td>
              <td>${w}</td>
            </tr>
            ${u}
          `}).join("");return`
    <div class="admin-section-card" id="admin-traces-panel">
      <div class="admin-toolbar">
        <div>
          <h3 style="margin:0; font-family:var(--font-display); font-weight:500;">Kuota & Jejak LLM (Tanpa PII)</h3>
          <p class="admin-form-hint" style="margin:2px 0 0;">Ringkasan kuota harian (${l(t.timezone)}), rasio lolos audit angka, dan maksimal 50 log panggilan terbaru.</p>
        </div>
        <div class="admin-toolbar-actions">
          ${s}
          <button class="btn" type="button" id="btn-reload-admin-traces" ${e.adminTracesLoading?"disabled":""}>${e.adminTracesLoading?"Memuat...":"Muat Ulang"}</button>
        </div>
      </div>

      <div class="admin-traces-kpi-grid">
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Kuota Harian (${l(t.timezone)})</div>
          <div class="admin-kpi-value tabular">${l(String(t.used_today))} / ${l(String(t.daily_limit))}</div>
          <div class="muted" style="font-size:0.74rem;">Sisa ${l(String(t.remaining))} panggilan</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Rasio Lolos Audit</div>
          <div class="admin-kpi-value tabular">${l(n.audit_pass_rate_pct.toFixed(1).replace(".",","))}%</div>
          <div class="muted" style="font-size:0.74rem;">Dari ${l(String(n.total_traces))} jejak</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Rasio Fallback</div>
          <div class="admin-kpi-value tabular">${l(n.fallback_rate_pct.toFixed(1).replace(".",","))}%</div>
          <div class="muted" style="font-size:0.74rem;">Beralih ke cadangan atau deterministik</div>
        </div>
        <div class="admin-kpi-card">
          <div class="admin-kpi-label">Latensi Rata-rata</div>
          <div class="admin-kpi-value tabular">${l(Math.round(n.avg_latency_ms).toString())} ms</div>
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
  `}function us(e){const a=e.adminKnowledgeDocs,t=e.adminSemanticMetrics,n=e.adminKnowledgeLoading&&a.length===0?Oe(6,3):e.adminKnowledgeError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminKnowledgeError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada dokumen pengetahuan perusahaan. Tambahkan SOP, kebijakan, target KPI, notulen rapat, atau kontrak melalui formulir di atas.</td></tr>':a.map(o=>{const d=rs(e,o.entity_id),c=o.entity_id?"admin-pill-neutral":"admin-pill-ok";return`
                <tr data-admin-kdoc-row="${l(o.doc_id)}">
                  <td><span class="admin-pill-active">${l(tt[o.doc_type]??o.doc_type)}</span></td>
                  <td>
                    <strong>${l(o.title)}</strong>
                    ${o.source_ref?`<div class="muted" style="font-size:0.74rem; margin-top:2px;">Sumber: ${l(o.source_ref)}</div>`:""}
                  </td>
                  <td><span class="${c}">${l(d)}</span></td>
                  <td class="num tabular">${l(String(o.chunk_count))}</td>
                  <td>
                    <div class="tabular" style="font-size:0.78rem; white-space:nowrap;">${l(Sa(o.updated_at))}</div>
                    <div class="muted" style="font-size:0.72rem;">Oleh ${l(o.updated_by)}</div>
                  </td>
                  <td>
                    <button
                      class="btn admin-btn-danger"
                      type="button"
                      data-admin-kdoc-delete="${l(o.doc_id)}"
                      ${e.adminKnowledgeSaving?"disabled":""}
                    >Hapus</button>
                  </td>
                </tr>
              `}).join(""),s=e.adminSemanticLoading&&t.length===0?Oe(5,3):e.adminSemanticError?`<tr><td colspan="5"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminSemanticError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada metrik terdaftar pada kamus metrik resmi.</td></tr>':t.map(o=>{const d=o.group_account_codes.length>0?`<div class="admin-chip-wrap">${o.group_account_codes.map(m=>`<span class="admin-code-chip tabular">${l(m)}</span>`).join("")}</div>`:'<span class="val-na">n.a.</span>',c=o.synonyms.length>0?l(o.synonyms.join(", ")):'<span class="val-na">n.a.</span>';return`
                <tr data-semantic-metric="${l(o.key)}">
                  <td><strong>${l(o.label)}</strong></td>
                  <td class="tabular"><span class="admin-code-chip">${l(o.key)}</span></td>
                  <td>${d}</td>
                  <td><div class="admin-semantic-formula">${l(o.formula)}</div></td>
                  <td><div class="admin-semantic-synonyms">${c}</div></td>
                </tr>
              `}).join(""),r=e.adminEntities.filter(o=>o.is_active).map(o=>`<option value="${l(o.entity_id)}">${l(o.entity_name)}</option>`).join("");return`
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
              ${Object.keys(tt).map(o=>`<option value="${o}">${l(tt[o])}</option>`).join("")}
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
          <p class="admin-form-hint" style="margin:2px 0 0;">Definisi baku metrik keuangan${e.adminSemanticVersion?` versi <strong>${l(e.adminSemanticVersion)}</strong>`:""} yang dipakai asisten saat menghitung dan menjelaskan angka.</p>
        </div>
        <span class="admin-pill-neutral tabular">${l(String(t.length))} metrik</span>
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
          <tbody>${s}</tbody>
        </table>
      </div>
    </div>
  `}function ps(e){const a=e.adminLlmSubTab,t=a==="profiles"?os(e):a==="context"?ds(e):a==="knowledge"?us(e):cs(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan LLM, Konteks, Dokumen, dan Jejak">
      <button class="admin-subtab-btn ${a==="profiles"?"is-active":""}" type="button" role="tab" aria-selected="${a==="profiles"?"true":"false"}" data-admin-llm-subtab="profiles">Profil Penyedia</button>
      <button class="admin-subtab-btn ${a==="context"?"is-active":""}" type="button" role="tab" aria-selected="${a==="context"?"true":"false"}" data-admin-llm-subtab="context">Konteks Perusahaan (Lapis 1)</button>
      <button class="admin-subtab-btn ${a==="traces"?"is-active":""}" type="button" role="tab" aria-selected="${a==="traces"?"true":"false"}" data-admin-llm-subtab="traces">Kuota & Jejak LLM</button>
      <button class="admin-subtab-btn ${a==="knowledge"?"is-active":""}" type="button" role="tab" aria-selected="${a==="knowledge"?"true":"false"}" data-admin-llm-subtab="knowledge">Dokumen & Kamus</button>
    </div>
    ${t}
  `}function ms(e){var s;const a=e.adminAlertEntityId||((s=e.adminEntities[0])==null?void 0:s.entity_id)||e.entityId||e.companyId,t=Zi(e.alertRules),n=e.alertRulesIsCustomized?'<span class="admin-pill-active">Kustom</span>':'<span class="admin-pill-neutral">Bawaan</span>';return`
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <select id="admin-alert-entity-select" aria-label="Pilih entitas aturan pengingat">
            ${e.adminEntities.map(r=>`<option value="${l(r.entity_id)}" ${a===r.entity_id?"selected":""}>${l(r.entity_name)} (${l(r.entity_id)})</option>`).join("")}
          </select>
          ${n}
        </div>
        <div class="admin-toolbar-actions">
          <button class="btn btn-sm" type="button" id="btn-open-clone-alerts" data-source-entity="${l(a)}">Salin ke Unit Lain</button>
          <button class="btn btn-sm admin-btn-danger" type="button" id="btn-open-reset-alerts" data-target-entity="${l(a)}">Reset ke Bawaan</button>
        </div>
      </div>
      ${e.alertRulesLoading?Ge(3):`
            <form id="admin-alert-rules-form" data-entity-id="${l(a)}">
              <div class="admin-rules-grid">
                ${t.map(r=>`
                      <div class="admin-rule-card" data-rule-key="${l(r.rule_key)}">
                        <div class="admin-rule-card-head">
                          <strong>${l(r.label)}</strong>
                          <label class="admin-check-row" style="gap:6px;">
                            <input type="checkbox" name="enabled_${l(r.rule_key)}" ${r.enabled?"checked":""} />
                            <span>Aktif</span>
                          </label>
                        </div>
                        <div class="admin-form-grid">
                          <div class="admin-form-field">
                            <label>Jadwal WIB</label>
                            <input type="time" name="schedule_${l(r.rule_key)}" value="${l(r.schedule_wib)}" required />
                          </div>
                          ${r.threshold_days!==null&&r.threshold_days!==void 0?`<div class="admin-form-field">
                                  <label>Ambang (Hari)</label>
                                  <input type="number" min="0" max="90" name="days_${l(r.rule_key)}" value="${l(String(r.threshold_days))}" />
                                </div>`:r.threshold_pct!==null&&r.threshold_pct!==void 0?`<div class="admin-form-field">
                                    <label>Ambang (%)</label>
                                    <input type="number" min="0" max="100" step="0.5" name="pct_${l(r.rule_key)}" value="${l(String(r.threshold_pct))}" />
                                  </div>`:'<div class="admin-form-field"><label>Ambang</label><input type="text" disabled value="Ringkasan rutin" /></div>'}
                        </div>
                        <div class="admin-check-row">
                          <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" name="ch_web_${l(r.rule_key)}" ${r.channels.includes("web")?"checked":""} /> Web</label>
                          <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" name="ch_wa_${l(r.rule_key)}" ${r.channels.includes("whatsapp")?"checked":""} /> WhatsApp</label>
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
  `}function bs(e){const a=e.adminUsers.filter(n=>!n.is_demo);return`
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
          <tbody>${a.length?a.map(n=>{const s=An(n),r=Et.filter(d=>s[d.field]).map(d=>d.shortLabel).join(", "),o=e.adminWaTestingUserId===n.user_id;return`
            <tr>
              <td>
                <strong>${l(n.username)}</strong>
                <div class="muted" style="font-size:0.76rem;">${l(n.full_name)}</div>
              </td>
              <td>${n.wa_bound?`<span class="admin-pill-active">${l(n.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
              <td>${l(Ji[s.recipient_role_profile])}</td>
              <td>${r?l(r):'<span class="muted">Tidak ada</span>'}</td>
              <td>
                <div class="admin-action-group">
                  <button class="btn btn-sm" type="button" id="btn-wa-bind-${l(n.user_id)}" data-admin-wa-open="${l(n.user_id)}">${n.wa_bound?"Ubah":"Tautkan"}</button>
                  ${n.wa_bound?`<button class="btn btn-sm" type="button" data-admin-wa-test="${l(n.user_id)}" ${o?"disabled":""}>${o?"Mengirim...":"Kirim Uji"}</button>
                         <button class="btn btn-sm admin-btn-danger" type="button" data-admin-wa-unbind="${l(n.user_id)}" data-label="${l(n.username)}">Cabut</button>`:""}
                </div>
              </td>
            </tr>
          `}).join(""):'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada operator operasional.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `}function gs(e){var o;const a=e.adminBotStatus,t=(a==null?void 0:a.status)==="active"?'<span class="admin-pill-ok">Aktif</span>':(a==null?void 0:a.status)==="disconnected"?'<span class="admin-pill-warn">Perangkat Terputus</span>':`<span class="admin-pill-err">${l((a==null?void 0:a.status)??"Belum diperiksa")}</span>`,n=e.adminScheduler,s=n==null?void 0:n.settings,r=(o=n==null?void 0:n.recent_logs)!=null&&o.length?n.recent_logs.slice(0,12).map(d=>`
            <tr>
              <td class="tabular" style="white-space:nowrap;">${l(Sa(d.started_at))}</td>
              <td>${l(Nt[d.job_type]??d.job_type)}</td>
              <td><span class="${d.status==="ok"?"admin-pill-ok":d.status==="error"?"admin-pill-err":"admin-pill-neutral"}">${l(d.status)}</span></td>
              <td>${l(d.summary)}</td>
            </tr>
          `).join(""):'<tr><td colspan="4" class="muted" style="text-align:center;padding:16px;">Belum ada riwayat eksekusi penjadwal.</td></tr>';return`
    <div class="admin-section-card">
      <div class="admin-toolbar" style="margin-bottom:10px;">
        <div>
          <strong>Status Gateway WhatsApp (GoWA)</strong>
          <div class="admin-form-hint">${l((a==null?void 0:a.message)??"Klik Muat Ulang Status untuk memeriksa koneksi gateway.")}</div>
        </div>
        <div class="admin-toolbar-actions">
          ${t}
          <button class="btn btn-sm" type="button" id="btn-reload-bot-status" ${e.adminBotStatusLoading?"disabled":""}>${e.adminBotStatusLoading?"Memeriksa...":"Muat Ulang Status"}</button>
        </div>
      </div>
      ${a?`<div class="admin-action-group" style="font-size:0.8rem;">
              <span class="admin-pill-neutral">Transport: ${l(a.transport)}</span>
              <span class="admin-pill-neutral">Nomor Bot: ${l(a.masked_bot_phone||"Belum tertaut")}</span>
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
      ${s?`
            <form id="admin-scheduler-form">
              <div class="admin-form-grid">
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="enabled" ${s.enabled?"checked":""} /> <span>Penjadwal Otomatis Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="send_whatsapp_live" ${s.send_whatsapp_live?"checked":""} /> <span>Kirim WhatsApp Langsung</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-interval">Interval Sinkronisasi (Menit)</label>
                  <input id="adm-sch-interval" name="sync_interval_minutes" type="number" min="15" max="60" value="${l(String(s.sync_interval_minutes))}" />
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-wtime">Jam Ringkasan Mingguan (WIB)</label>
                  <input id="adm-sch-wtime" name="weekly_time_wib" type="time" value="${l(s.weekly_time_wib)}" />
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="weekly_enabled" ${s.weekly_enabled?"checked":""} /> <span>Ringkasan Mingguan Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-wday">Hari Mingguan</label>
                  <select id="adm-sch-wday" name="weekly_day_of_week">
                    ${Xi.map(d=>`<option value="${d.value}" ${s.weekly_day_of_week===d.value?"selected":""}>${d.label}</option>`).join("")}
                  </select>
                </div>
                <div class="admin-form-field">
                  <label class="admin-check-row"><input type="checkbox" name="monthly_enabled" ${s.monthly_enabled?"checked":""} /> <span>Ringkasan Bulanan Aktif</span></label>
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-mday">Tanggal Bulanan (1-28)</label>
                  <input id="adm-sch-mday" name="monthly_day_of_month" type="number" min="1" max="28" value="${l(String(s.monthly_day_of_month))}" />
                </div>
                <div class="admin-form-field">
                  <label for="adm-sch-mtime">Jam Ringkasan Bulanan (WIB)</label>
                  <input id="adm-sch-mtime" name="monthly_time_wib" type="time" value="${l(s.monthly_time_wib)}" />
                </div>
              </div>
              <div style="display:flex;justify-content:flex-end;margin-top:12px;">
                <button class="btn btn-primary btn-sm" type="submit" ${e.adminSchedulerSaving?"disabled":""}>${e.adminSchedulerSaving?"Menyimpan...":"Simpan Jadwal"}</button>
              </div>
            </form>
          `:Ge(2)}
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
  `}function fs(e){const a=e.adminAlertsSubTab,t=a==="rules"?ms(e):a==="wa_bindings"?bs(e):gs(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan Pengingat dan WhatsApp">
      <button class="admin-subtab-btn ${a==="rules"?"is-active":""}" type="button" role="tab" aria-selected="${a==="rules"?"true":"false"}" data-admin-alert-subtab="rules">Aturan Pengingat</button>
      <button class="admin-subtab-btn ${a==="wa_bindings"?"is-active":""}" type="button" role="tab" aria-selected="${a==="wa_bindings"?"true":"false"}" data-admin-alert-subtab="wa_bindings">Tautan WhatsApp</button>
      <button class="admin-subtab-btn ${a==="gateway_scheduler"?"is-active":""}" type="button" role="tab" aria-selected="${a==="gateway_scheduler"?"true":"false"}" data-admin-alert-subtab="gateway_scheduler">Gateway & Penjadwal</button>
    </div>
    ${t}
  `}function vs(e,a,t){var A,x,j,T,_,U,D,C,q,J,V,G,ne,se,K,N,Q;const n=a.adminTab,s=n==="users"?ss(a):n==="entities"?ls(a):n==="llm"?ps(a):fs(a);e.innerHTML=`
    <div class="admin-page">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-weight:500;">Administrasi & Tata Kelola</h2>
          <p class="admin-form-hint" style="margin-top:2px;">Kelola operator, cakupan RBAC per entitas, registri unit dan cabang, urutan penyedia LLM, pengingat, serta gateway WhatsApp.</p>
        </div>
        <button class="btn btn-sm" type="button" id="btn-reload-admin" ${a.adminLoading?"disabled":""}>${a.adminLoading?"Memuat...":"Muat Ulang"}</button>
      </div>
      ${es(a)}
      <div class="tab-bar" role="tablist" aria-label="Bagian Administrasi" style="margin-bottom:14px;">
        <button class="tab-btn ${n==="users"?"is-active":""}" type="button" role="tab" aria-selected="${n==="users"?"true":"false"}" data-admin-tab="users">Operator & Hak Akses</button>
        <button class="tab-btn ${n==="entities"?"is-active":""}" type="button" role="tab" aria-selected="${n==="entities"?"true":"false"}" data-admin-tab="entities">Entitas Bisnis</button>
        <button class="tab-btn ${n==="llm"?"is-active":""}" type="button" role="tab" aria-selected="${n==="llm"?"true":"false"}" data-admin-tab="llm">Konfigurasi LLM</button>
        <button class="tab-btn ${n==="alerts"?"is-active":""}" type="button" role="tab" aria-selected="${n==="alerts"?"true":"false"}" data-admin-tab="alerts">Pengingat & WA</button>
      </div>
      ${s}
      ${ns(a)}
      ${is(a)}
    </div>
  `,e.querySelectorAll("[data-admin-tab]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.adminTab;t.onSelectAdminTab(R)})}),e.querySelectorAll("[data-admin-alert-subtab]").forEach($=>{$.addEventListener("click",()=>{t.onSelectAdminAlertsSubTab($.dataset.adminAlertSubtab)})}),e.querySelectorAll("[data-admin-llm-subtab]").forEach($=>{$.addEventListener("click",()=>{t.onSelectAdminLlmSubTab($.dataset.adminLlmSubtab)})}),(A=e.querySelector("#btn-reload-admin-context"))==null||A.addEventListener("click",()=>{t.onReloadAdminContext()}),(x=e.querySelector("#btn-cancel-admin-context"))==null||x.addEventListener("click",()=>{t.onStartEditAdminContext(null)}),e.querySelectorAll("[data-admin-ctx-edit]").forEach($=>{$.addEventListener("click",()=>{t.onStartEditAdminContext($.dataset.adminCtxEdit??null)})}),e.querySelectorAll("[data-admin-ctx-delete]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.adminCtxDelete;R&&t.onDeleteAdminContext(R)})});const r=e.querySelector("#admin-context-form");r==null||r.addEventListener("submit",$=>{$.preventDefault();const R=new FormData(r),Y=String(R.get("title")??"").trim(),ee=String(R.get("content")??"").trim();if(!Y||!ee)return;const te=String(R.get("category")??"company_profile"),Z=Math.max(0,Math.min(1e4,Number(R.get("sort_order")??100))),M=R.get("is_active")==="on",I=r.dataset.editingId??"";I?t.onUpdateAdminContext(I,{category:te,title:Y,content:ee,sort_order:Z,is_active:M}):t.onCreateAdminContext({category:te,title:Y,content:ee,sort_order:Z,is_active:M})}),(j=e.querySelector("#btn-reload-admin-traces"))==null||j.addEventListener("click",()=>{t.onReloadAdminTraces()}),e.querySelectorAll("[data-toggle-trace]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.toggleTrace;R&&t.onToggleTraceExpand(R)})}),e.querySelectorAll("[data-reload-admin-knowledge]").forEach($=>{$.addEventListener("click",()=>{t.onReloadAdminKnowledge()})}),e.querySelectorAll("[data-admin-kdoc-delete]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.adminKdocDelete;R&&t.onDeleteKnowledgeDoc(R)})});const o=e.querySelector("#admin-knowledge-form");o==null||o.addEventListener("submit",$=>{$.preventDefault();const R=new FormData(o),Y=String(R.get("title")??"").trim(),ee=String(R.get("content")??"").trim();if(!Y||!ee)return;const te=String(R.get("doc_type")??"sop"),Z=String(R.get("entity_id")??"").trim(),M=String(R.get("source_ref")??"").trim();t.onCreateKnowledgeDoc({title:Y,doc_type:te,entity_id:Z||null,source_ref:M,content:ee})}),(T=e.querySelector("#btn-reload-admin"))==null||T.addEventListener("click",()=>void t.onReloadAdmin());const d=e.querySelector("#admin-user-search");d==null||d.addEventListener("input",()=>t.onFilterUsers({q:d.value}));const c=e.querySelector("#admin-user-status");c==null||c.addEventListener("change",()=>t.onFilterUsers({status:c.value}));const m=e.querySelector("#admin-user-entity");m==null||m.addEventListener("change",()=>t.onFilterUsers({entity_id:m.value}));const p=e.querySelector("#admin-entity-search");p==null||p.addEventListener("input",()=>t.onFilterEntities({q:p.value}));const h=e.querySelector("#admin-entity-level");h==null||h.addEventListener("change",()=>t.onFilterEntities({level:h.value}));const w=e.querySelector("#admin-entity-status");w==null||w.addEventListener("change",()=>t.onFilterEntities({status:w.value})),(_=e.querySelector("#btn-open-create-user"))==null||_.addEventListener("click",()=>t.onOpenDrawer({kind:"user_create",targetId:null},"btn-open-create-user")),e.querySelectorAll("[data-admin-user-edit]").forEach($=>{$.addEventListener("click",()=>t.onOpenDrawer({kind:"user_edit",targetId:$.dataset.adminUserEdit??null},$.id))}),(U=e.querySelector("#btn-open-create-entity"))==null||U.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_create",targetId:null},"btn-open-create-entity")),e.querySelectorAll("[data-admin-entity-edit]").forEach($=>{$.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_edit",targetId:$.dataset.adminEntityEdit??null},$.id))}),(D=e.querySelector("#btn-open-create-llm"))==null||D.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_create",targetId:null},"btn-open-create-llm")),e.querySelectorAll("[data-admin-llm-edit]").forEach($=>{$.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_edit",targetId:$.dataset.adminLlmEdit??null},$.id))}),e.querySelectorAll("[data-admin-wa-open]").forEach($=>{$.addEventListener("click",()=>t.onOpenDrawer({kind:"wa_bind",targetId:$.dataset.adminWaOpen??null},$.id))}),e.querySelectorAll("[data-admin-user-toggle]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.nextActive==="1";t.onOpenModal({kind:R?"user_reactivate":"user_deactivate",targetId:$.dataset.adminUserToggle??"",title:R?"Aktifkan Operator":"Nonaktifkan Operator",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-user-delete]").forEach($=>{$.addEventListener("click",()=>{t.onOpenModal({kind:"user_delete",targetId:$.dataset.adminUserDelete??"",title:"Hapus Operator",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-toggle]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.nextActive==="1";t.onOpenModal({kind:R?"entity_reactivate":"entity_archive",targetId:$.dataset.adminEntityToggle??"",title:R?"Aktifkan Entitas":"Arsipkan Entitas",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-delete]").forEach($=>{$.addEventListener("click",()=>{t.onOpenModal({kind:"entity_delete",targetId:$.dataset.adminEntityDelete??"",title:"Hapus Entitas",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-delete]").forEach($=>{$.addEventListener("click",()=>{t.onOpenModal({kind:"llm_delete",targetId:$.dataset.adminLlmDelete??"",title:"Hapus Profil LLM",label:$.dataset.label??""})})}),(C=e.querySelector("#btn-reset-llm-deterministic"))==null||C.addEventListener("click",()=>{t.onOpenModal({kind:"llm_reset",targetId:"deterministic",title:"Reset ke Deterministik",label:"Mode Deterministik"})}),(q=e.querySelector("#btn-open-clone-alerts"))==null||q.addEventListener("click",$=>{const R=$.currentTarget.dataset.sourceEntity??"";t.onOpenModal({kind:"alert_clone",targetId:R,title:"Salin Aturan ke Unit Lain",label:R})}),(J=e.querySelector("#btn-open-reset-alerts"))==null||J.addEventListener("click",$=>{const R=$.currentTarget.dataset.targetEntity??"";t.onOpenModal({kind:"alert_reset",targetId:R,title:"Reset Aturan ke Bawaan",label:R})}),e.querySelectorAll("[data-admin-wa-unbind]").forEach($=>{$.addEventListener("click",()=>{t.onOpenModal({kind:"wa_unbind",targetId:$.dataset.adminWaUnbind??"",title:"Cabut Tautan WhatsApp",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-test]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.adminLlmTest??"";R&&t.onTestLlmProfile(R)})}),e.querySelectorAll("[data-admin-wa-test]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.adminWaTest??"";R&&t.onTestAdminUserWa(R)})});const u=e.querySelector("#admin-side-panel-backdrop");u==null||u.addEventListener("click",$=>{$.target===u&&t.onCloseDrawer()}),(V=e.querySelector("#btn-close-admin-drawer"))==null||V.addEventListener("click",()=>t.onCloseDrawer()),(G=e.querySelector("#btn-cancel-admin-drawer"))==null||G.addEventListener("click",()=>t.onCloseDrawer());const v=e.querySelector("#admin-modal-backdrop");v==null||v.addEventListener("click",$=>{$.target===v&&t.onCloseModal()}),(ne=e.querySelector("#btn-close-admin-modal"))==null||ne.addEventListener("click",()=>t.onCloseModal()),(se=e.querySelector("#btn-cancel-admin-modal"))==null||se.addEventListener("click",()=>t.onCloseModal()),(K=e.querySelector("#btn-confirm-admin-modal"))==null||K.addEventListener("click",()=>{const $=a.adminModal;if($)if($.kind==="user_deactivate")t.onUpdateUser($.targetId,{is_active:!1});else if($.kind==="user_reactivate")t.onUpdateUser($.targetId,{is_active:!0});else if($.kind==="user_delete")t.onDeleteUser($.targetId);else if($.kind==="entity_archive")t.onUpdateEntity($.targetId,{is_active:!1});else if($.kind==="entity_reactivate")t.onUpdateEntity($.targetId,{is_active:!0});else if($.kind==="entity_delete")t.onDeleteEntity($.targetId);else if($.kind==="llm_delete")t.onDeleteLlmProfile($.targetId);else if($.kind==="llm_reset")t.onResetLlmDeterministic();else if($.kind==="alert_reset")t.onResetAlertRules($.targetId);else if($.kind==="alert_clone"){const R=Array.from(e.querySelectorAll('input[name="clone_target"]:checked')).map(Y=>Y.value);R.length>0&&t.onCloneAlertRules($.targetId,R)}else $.kind==="wa_unbind"&&t.onUnbindAdminUserWa($.targetId)});const k=e.querySelector("#admin-user-drawer-form");k&&(k.querySelectorAll("[data-role-preset]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.rolePreset;k.querySelectorAll("input[data-matrix-ent]").forEach(Y=>{const ee=Y.dataset.matrixGroup==="1",te=Y.dataset.matrixPerm;R==="admin_group"?Y.checked=!0:R==="analyst_unit"?Y.checked=!ee&&(te==="read"||te==="edit"||te==="run"):R==="viewer"?Y.checked=te==="read":Y.checked=!1})})}),k.addEventListener("submit",$=>{$.preventDefault();const R=new FormData(k),Y=ts(k);if(Y.length===0)return;const ee=k.dataset.targetId??"",te=String(R.get("full_name")??"").trim(),Z=String(R.get("password")??"");if(ee){const M={full_name:te,scopes:Y};Z.trim()&&(M.password=Z),t.onUpdateUser(ee,M)}else t.onCreateUser({username:String(R.get("username")??"").trim(),full_name:te,password:Z,scopes:Y})}));const P=e.querySelector("#admin-entity-drawer-form");if(P){const $=P.querySelector("#adm-ent-level"),R=P.querySelector("#adm-ent-parent-wrap");$==null||$.addEventListener("change",()=>{R&&(R.style.display=$.value==="branch"?"":"none")}),P.addEventListener("submit",Y=>{Y.preventDefault();const ee=new FormData(P),te=P.dataset.targetId??"",Z=String(ee.get("entity_level")??"unit")==="branch"?"branch":"unit",M=String(ee.get("wa_aliases")??"").split(",").map(de=>de.trim()).filter(Boolean),I=String(ee.get("erp_branch_code")??"").trim(),O=String(ee.get("parent_entity_id")??"").trim(),ie=Math.max(14,Number(ee.get("min_cash_floor_days")??14));te?t.onUpdateEntity(te,{entity_name:String(ee.get("entity_name")??"").trim(),sector:String(ee.get("sector")??"other_sector"),min_cash_floor_days:ie,entity_level:Z,parent_entity_id:Z==="branch"&&O||null,reporting_scope:String(ee.get("reporting_scope")??"full_5_fat"),wa_aliases:M,erp_branch_code:I||null}):t.onCreateEntity({entity_id:String(ee.get("entity_id")??"").trim(),entity_name:String(ee.get("entity_name")??"").trim(),sector:String(ee.get("sector")??"other_sector"),min_cash_floor_days:ie,entity_level:Z,parent_entity_id:Z==="branch"&&O||null,reporting_scope:String(ee.get("reporting_scope")??"full_5_fat"),wa_aliases:M,erp_branch_code:I||null,is_active:!0})})}const S=e.querySelector("#admin-llm-drawer-form");if(S){const $=S.querySelector("#adm-llm-provider"),R=S.querySelector("#adm-llm-url-wrap"),Y=S.querySelector("#adm-llm-key-wrap"),ee=S.querySelector("#adm-llm-model");$==null||$.addEventListener("change",()=>{const te=$.value;R&&(R.style.display=te==="ollama"?"":"none"),Y&&(Y.style.display=te==="gemini"?"":"none"),ee&&!ee.disabled&&(te==="ollama"?ee.value="qwen2.5:7b":te==="gemini"?ee.value="gemini-2.5-flash-lite":ee.value="deterministic")}),S.addEventListener("submit",te=>{te.preventDefault();const Z=new FormData(S),M=S.dataset.targetId??"",I=M?a.adminLlmProfiles.find(ke=>ke.profile_id===M)??null:null,O=I!=null&&I.is_system_default?"deterministic":String(Z.get("provider")??(I==null?void 0:I.provider)??"gemini"),ie=String(Z.get("api_key")??"").trim(),de=Z.get("clear_api_key")==="on",me=Math.max(3,Math.min(120,Number(Z.get("timeout_sec")??15))),xe=Math.max(0,Number(Z.get("max_daily_calls")??250));if(M){const ke={profile_name:String(Z.get("profile_name")??"").trim(),role:String(Z.get("role")??"standby"),timeout_sec:me,max_daily_calls:xe,clear_api_key:de};I!=null&&I.is_system_default||(ke.provider=O,ke.model_name=String(Z.get("model_name")??"").trim()||void 0,ke.base_url=String(Z.get("base_url")??"").trim()),ie&&(ke.api_key=ie),t.onUpdateLlmProfile(M,ke)}else t.onCreateLlmProfile({profile_name:String(Z.get("profile_name")??"").trim(),provider:O,model_name:String(Z.get("model_name")??"").trim()||null,base_url:String(Z.get("base_url")??"").trim(),api_key:ie||null,timeout_sec:me,max_daily_calls:xe,role:String(Z.get("role")??"standby")})})}const E=e.querySelector("#admin-wa-drawer-form");if(E){const $=E.querySelector("#adm-wa-profile");$==null||$.addEventListener("change",()=>{const R=Qi($.value);for(const Y of Et){const ee=E.querySelector(`input[name="${Y.field}"]`);ee&&(ee.checked=R[Y.field])}}),E.addEventListener("submit",R=>{R.preventDefault();const Y=E.dataset.targetId??"";if(!Y)return;const ee=new FormData(E),te=String(ee.get("whatsapp_e164")??"").trim(),Z={recipient_role_profile:String(ee.get("recipient_role_profile")??"auto"),digest_daily_cash:ee.get("digest_daily_cash")==="on",digest_urgent_bills:ee.get("digest_urgent_bills")==="on",digest_weekly_cash:ee.get("digest_weekly_cash")==="on",digest_monthly_report:ee.get("digest_monthly_report")==="on"};te?t.onBindAdminUserWa(Y,te,Z):t.onUpdateAdminUserWaPrefs(Y,Z)})}const b=e.querySelector("#admin-alert-entity-select");b==null||b.addEventListener("change",()=>void t.onSelectAdminAlertEntity(b.value));const L=e.querySelector("#admin-alert-rules-form");L==null||L.addEventListener("submit",$=>{$.preventDefault();const R=L.dataset.entityId??"";if(!R)return;const Y=new FormData(L),ee=En.map(te=>{const Z=te.rule_key,M=[];Y.get(`ch_web_${Z}`)==="on"&&M.push("web"),Y.get(`ch_wa_${Z}`)==="on"&&M.push("whatsapp"),M.length===0&&M.push("web");const I=Y.get(`days_${Z}`),O=Y.get(`pct_${Z}`);return{rule_key:Z,enabled:Y.get(`enabled_${Z}`)==="on",schedule_wib:String(Y.get(`schedule_${Z}`)??te.schedule_wib),threshold_days:I!==null?Math.max(0,Number(I)):null,threshold_pct:O!==null?(F(String(O))??0).toFixed(2):null,channels:M}});t.onSaveAlertRules(R,ee)}),(N=e.querySelector("#btn-reload-bot-status"))==null||N.addEventListener("click",()=>void t.onReloadBotStatus()),(Q=e.querySelector("#btn-reload-scheduler"))==null||Q.addEventListener("click",()=>void t.onReloadScheduler());const f=e.querySelector("#admin-sched-dry-run");f==null||f.addEventListener("change",()=>t.onToggleSchedulerDryRun(f.checked)),e.querySelectorAll("[data-admin-sched-run]").forEach($=>{$.addEventListener("click",()=>{const R=$.dataset.adminSchedRun;t.onRunSchedulerNow(R,a.adminSchedulerDryRun)})});const y=e.querySelector("#admin-scheduler-form");y==null||y.addEventListener("submit",$=>{$.preventDefault();const R=new FormData(y);t.onSaveScheduler({enabled:R.get("enabled")==="on",send_whatsapp_live:R.get("send_whatsapp_live")==="on",sync_interval_minutes:Math.max(15,Math.min(60,Number(R.get("sync_interval_minutes")??30))),weekly_enabled:R.get("weekly_enabled")==="on",weekly_day_of_week:Math.max(1,Math.min(7,Number(R.get("weekly_day_of_week")??1))),weekly_time_wib:String(R.get("weekly_time_wib")??"08:00"),monthly_enabled:R.get("monthly_enabled")==="on",monthly_day_of_month:Math.max(1,Math.min(28,Number(R.get("monthly_day_of_month")??1))),monthly_time_wib:String(R.get("monthly_time_wib")??"08:30")})})}const Ln='<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Tn(e){const a=e.drilldownOpen,t=e.drilldownLoading,n=e.drilldownData;let s='<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>';if(t)s=Ge(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(n){const r=n.variance_bridge.map(d=>`
      <div class="kv-cell">
        <span>${l(d.label)}</span>
        <strong>${l(W(d.amount_idr))}</strong>
      </div>`).join(""),o=n.lines.map(d=>`
      <tr>
        <td style="white-space:nowrap;">${l(be(d.txn_date))}</td>
        <td>
          <strong>${l(d.doc_ref)}</strong>
          <div class="subline">${l(d.counterparty)} | ${l(d.description)}</div>
        </td>
        <td class="num">${l(W(d.amount_idr))}</td>
      </tr>`).join("");s=`
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong>Akun ${l(n.account_key)} (${l(n.group_codes.join(", "))})</strong>
        <span class="badge ${n.summary.reconciled?"is-ok":"is-danger"}">${n.summary.reconciled?"Rekonsiliasi Rp 0":`Selisih ${l(W(n.summary.reconciliation_diff_idr))}`}</span>
      </div>
      <div class="kv-mini">
        <div class="kv-cell"><span>Aktual Buku Besar</span><strong>${l(W(n.summary.ledger_actual_idr))}</strong></div>
        <div class="kv-cell"><span>Anggaran</span><strong>${l(W(n.summary.budget_idr))}</strong></div>
        <div class="kv-cell"><span>Selisih (BvA)</span><strong>${l(W(n.summary.variance_idr))}</strong></div>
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
        ${s}
      </div>
    </aside>
  `}function Ja(e,a,t){var n,s;e.querySelectorAll("[data-drilldown-key]").forEach(r=>{r.addEventListener("click",o=>{o.stopPropagation();const d=r.dataset.drilldownKey;d&&a&&a(d)})}),(n=e.querySelector("#btn-close-drilldown"))==null||n.addEventListener("click",()=>t==null?void 0:t()),(s=e.querySelector("#drilldown-backdrop"))==null||s.addEventListener("click",()=>t==null?void 0:t())}function ys(e,a,t){var b,L,f,y,A,x,j,T,_,U;const n=a.workspace;if(!n)return;const s=((b=a.lastRun)==null?void 0:b.report.checks)??n.report.checks??[],r=n.dependencies??[],o=((L=a.draft)==null?void 0:L.corrections)??[],d=n.adjustments??[],c=!!((f=a.session)!=null&&f.is_demo),m=Be(a,"edit"),p=Be(a,"approve"),h=Be(a,"run"),w=!c&&(m||h),u=a.draftDirty||!!a.conflict409||a.approvalSubmitting,v=((y=a.lastRun)==null?void 0:y.issues)??[],k=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(D=>D.revision===n.revision&&D.pdf===a.pdfPref&&D.ready))??null,P=s.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':s.map(D=>{const C=re(D.diff_idr,!D.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${l(D.label)}
                  ${D.period_id?`<div class="row-sub">${l(D.entity_id??"")} | ${l(D.period_id)}</div>`:""}
                </th>
                <td class="num">${l(W(D.left_idr))}</td>
                <td class="num">${l(W(D.right_idr))}</td>
                <td class="num ${C}">${l(W(D.diff_idr))}</td>
                <td><span class="badge ${D.passed?"is-ok":"is-danger"}">${D.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),S=r.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${r.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${r.map(D=>`<li><strong>${l(D.title)}</strong> (${l(D.cycle)} | ${l(D.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",E=v.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${v.map(D=>`<li>${l(D)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${E}
    ${S}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Rekonsiliasi Laporan</h2>
          <p class="subline">Pencocokan silang konsistensi angka antar 5 laporan keuangan sebelum penerbitan. Revisi draf: <strong>${n.revision}</strong>${k?` | Lulus: <strong>${l(k.id)}</strong>`:""}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <label class="cur-check" for="chk-allow-pdf" style="font-size:0.84rem; font-weight:600;">
            <input type="checkbox" id="chk-allow-pdf" ${a.pdfPref?"checked":""}>
            <span>Izinkan cetak PDF untuk edisi ini</span>
          </label>
          ${h?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
          ${k&&k.ready&&w?`<button type="button" class="btn btn-soft" id="btn-submit-pub-approval" ${u?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Penerbitan (Web & WA)"}</button>`:""}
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
                    ${o.map(D=>`<tr><td>${l(D.account)} (${l(D.party)})</td><td class="num">${l(W(D.source))}</td><td class="num">${l(W(D.value))}</td><td>${l(D.reason)}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${p?`<button type="button" class="btn btn-primary" id="btn-approve-corr" ${a.draftDirty||a.conflict409?"disabled":""}>Sahkan Paket Koreksi</button>`:""}
                ${w?`<button type="button" class="btn btn-soft" id="btn-submit-corr-approval" ${u?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Persetujuan (Web & WA)"}</button>`:""}
                ${!p&&!w?'<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>':""}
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
                    ${d.map(D=>`<tr><td>${l(D.account)}</td><td class="num">${l(W(D.value))}</td><td>${l(D.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(A=e.querySelector("#chk-allow-pdf"))==null||A.addEventListener("change",D=>{t.onTogglePdf(D.target.checked)}),(x=e.querySelector("#btn-approve-corr"))==null||x.addEventListener("click",()=>void t.onApproveCorrections()),(j=e.querySelector("#btn-submit-corr-approval"))==null||j.addEventListener("click",()=>{t.onSubmitApproval("approve_correction",null)}),(T=e.querySelector("#btn-run-checks"))==null||T.addEventListener("click",()=>void t.onRunChecks()),(_=e.querySelector("#btn-submit-pub-approval"))==null||_.addEventListener("click",()=>{k&&t.onSubmitApproval("publish_report",k.id)}),(U=e.querySelector("#btn-go-reporting"))==null||U.addEventListener("click",()=>t.onOpenReporting())}const nt={operational:"Operasional",variance:"Varians",policy:"Kebijakan Unit",event:"Kejadian Khusus"};function Cn(e){var m;const a=Be(e,"edit")&&!((m=e.session)!=null&&m.is_demo),t=e.entityNotesCollapsed,n=e.entityContextNotes,s=e.entityNoteEditingId?n.find(p=>p.note_id===e.entityNoteEditingId)??null:null,r=/^\d{4}-\d{2}$/.test(e.period)?e.period:"",o=t?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit",d=a?`
      <form class="entity-note-form" id="entity-note-form" data-editing-id="${l((s==null?void 0:s.note_id)??"")}" novalidate>
        <div class="entity-note-form-grid">
          <div class="field">
            <label for="en-note-type">Jenis Catatan</label>
            <select id="en-note-type" name="note_type">
              ${Object.keys(nt).map(p=>`<option value="${p}" ${((s==null?void 0:s.note_type)??"operational")===p?"selected":""}>${l(nt[p])}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="en-period-id">Periode (Kosongkan untuk semua periode)</label>
            <input id="en-period-id" name="period_id" type="text" placeholder="YYYY-MM" pattern="^[1-9]\\d{3}-(0[1-9]|1[0-2])$" value="${l(s?s.period_id??"":r)}">
          </div>
        </div>
        <div class="field" style="margin-top:10px;">
          <label for="en-content">Isi Catatan Konteks Unit</label>
          <textarea id="en-content" name="content" maxlength="2000" required placeholder="Contoh: Renovasi dapur pusat menyebabkan penutupan sementara 3 hari pada minggu kedua.">${l((s==null?void 0:s.content)??"")}</textarea>
        </div>
        <div class="entity-note-form-actions">
          ${s?'<button type="button" class="btn" id="btn-cancel-entity-note">Batal Ubah</button>':""}
          <button type="submit" class="btn btn-primary" id="btn-submit-entity-note" ${e.entityNotesSaving?"disabled":""}>${e.entityNotesSaving?"Menyimpan...":s?"Simpan Perubahan":"Tambah Catatan Unit"}</button>
        </div>
      </form>
    `:'<p class="subline" style="margin:0 0 12px;">Mode baca saja. Catatan konteks operasional hanya dapat ditambah atau diubah oleh operator berwenang di luar Mode Demo.</p>',c=e.entityNotesLoading&&n.length===0?'<div class="skel-stack" aria-busy="true"><div class="skel skel-line w-85"></div><div class="skel skel-line w-65"></div></div>':e.entityNotesError?`<div class="feedback-banner is-error" role="alert"><span>${l(e.entityNotesError)}</span><button type="button" class="btn" id="btn-reload-entity-notes">Muat Ulang</button></div>`:n.length===0?'<div class="state-box"><p>Belum ada catatan konteks unit aktif untuk entitas dan periode ini.</p></div>':`<div class="entity-notes-list">
            ${n.map(p=>`
                  <div class="entity-note-item" data-entity-note-id="${l(p.note_id)}">
                    <div class="entity-note-item-head">
                      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                        <span class="badge is-accent">${l(nt[p.note_type]??p.note_type)}</span>
                        <span class="badge tabular">${p.period_id?l(p.period_id):"Semua Periode"}</span>
                        ${p.is_active?"":'<span class="badge is-warn">Nonaktif</span>'}
                      </div>
                      ${a?`<div class="entity-note-item-actions">
                              <button type="button" class="btn" data-edit-entity-note="${l(p.note_id)}">Ubah</button>
                              <button type="button" class="btn admin-btn-danger" data-delete-entity-note="${l(p.note_id)}">Hapus</button>
                            </div>`:""}
                    </div>
                    <p class="entity-note-content">${l(p.content)}</p>
                    <p class="subline" style="margin:4px 0 0; font-size:0.74rem;">Diperbarui oleh ${l(p.updated_by)}</p>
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
  `}function Mn(e,a,t){var s,r,o;(s=e.querySelector("#btn-toggle-entity-notes"))==null||s.addEventListener("click",()=>{const d=!a.entityNotesCollapsed;t.onToggleEntityNotes?t.onToggleEntityNotes(d):(a.entityNotesCollapsed=d,Dn(d))}),(r=e.querySelector("#btn-reload-entity-notes"))==null||r.addEventListener("click",()=>{var d;(d=t.onReloadEntityNotes)==null||d.call(t)}),(o=e.querySelector("#btn-cancel-entity-note"))==null||o.addEventListener("click",()=>{var d;(d=t.onStartEditEntityNote)==null||d.call(t,null)}),e.querySelectorAll("[data-edit-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var m;const c=d.dataset.editEntityNote??null;(m=t.onStartEditEntityNote)==null||m.call(t,c)})}),e.querySelectorAll("[data-delete-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var m;const c=d.dataset.deleteEntityNote;c&&((m=t.onDeleteEntityNote)==null||m.call(t,c))})});const n=e.querySelector("#entity-note-form");n==null||n.addEventListener("submit",d=>{var v,k;d.preventDefault();const c=new FormData(n),m=String(c.get("content")??"").trim();if(!m)return;const p=String(c.get("note_type")??"operational"),h=String(c.get("period_id")??"").trim(),w=h||null,u=n.dataset.editingId??"";u?(v=t.onUpdateEntityNote)==null||v.call(t,u,{note_type:p,period_id:w,content:m}):(k=t.onCreateEntityNote)==null||k.call(t,{note_type:p,period_id:w,content:m,is_active:!0})})}function Dn(e){const a=document.getElementById("card-entity-notes"),t=document.getElementById("btn-toggle-entity-notes"),n=document.getElementById("entity-notes-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function Ue(e,a){const t=document.getElementById("analyst-entity-notes-slot");return t?(t.innerHTML=Cn(e),Mn(t,e,a),!0):!1}const hs=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"}],ks={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function Na(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(s=>s.key===e);return n!=null&&n.label?n.label:ks[e]??e}function $s(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function _s(e){if(!e||!e.is_open)return"";const a=Math.min(100,Math.max(0,Math.round((Number(e.progress_ratio)||0)*100))),t=be(e.as_of);return`
    <div class="open-period-banner" id="analyst-open-period-banner" role="status">
      <div class="open-period-banner-main">
        <div class="open-period-banner-title">
          <span class="badge is-warn">Sementara (${l(e.mode)})</span>
          <span>Periode Belum Tutup Buku s.d. ${l(t)}</span>
        </div>
        <p class="open-period-banner-sub">${l(e.message||"Aktual berjalan dibandingkan secara adil dengan target pro-rata. Terbitan resmi terkunci hingga tutup buku.")}</p>
      </div>
      <div class="open-period-progress" aria-label="Progres hari periode berjalan">
        <div class="open-period-progress-meta">
          <span>${l(e.mode)} Berjalan</span>
          <span>${e.elapsed_days}/${e.total_days} hari (${a}%)</span>
        </div>
        <div class="open-period-bar">
          <div class="open-period-bar-fill" style="width:${a}%;"></div>
        </div>
      </div>
    </div>
  `}function ws(e,a,t,n,s="prorata"){const r=new Map(e.columns.map(m=>[m.key,m])),o=(m,p)=>{var h;return((h=r.get(m))==null?void 0:h.is_versus)??p},d=!!(n!=null&&n.is_open&&s==="prorata"),c=n!=null&&n.is_open?` (${n.mode})`:"";return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_budget",label:"Anggaran Pro-Rata",isVersus:!1},{key:"prorata_bva",label:"BvA Pro-Rata",isVersus:!0},{key:"prorata_bva_pct",label:"BvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"bva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"budget",label:"Anggaran",isVersus:o("budget",!1)},{key:"delta",label:"BvA",isVersus:o("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:o("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_forecast",label:"Prakiraan Pro-Rata",isVersus:!1},{key:"prorata_fva",label:"FvA Pro-Rata",isVersus:!0},{key:"prorata_fva_pct",label:"FvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"fva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:o("forecast",!1)},{key:"fva",label:"FvA",isVersus:o("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:o("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior",label:t,isVersus:o("prior",!1)},{key:"period_delta",label:"Delta",isVersus:o("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:o("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:o("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:o("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:o("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:o("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:o("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:o("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:o("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:o("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:o("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:o("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:o("fof_pct",!0),isPct:!0}]}function Rn(e,a,t){var m;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const p=e.period_ids,h=p.map(u=>`<th scope="col" class="num">${l(u)}</th>`).join(""),w=e.rows.map(u=>{var b,L,f;const v=a.analystDrawerOpen&&u.key===a.selectedRowKey,k=!!((L=(b=n==null?void 0:n.row_notes)==null?void 0:b[e.key])!=null&&L[u.key]),P=p.map((y,A)=>{var x;return`<td class="num">${l(ue(((x=u.series)==null?void 0:x[A])??null,u.unit))}</td>`}).join(""),S=((f=u.fof_series)==null?void 0:f[0])??null,E=re(S,!0,Je(u));return`
          <tr class="${v?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${l(u.key)}">
                <span class="row-btn-main">
                  <span>${l(u.label)}</span>
                  <span class="row-sub">${l(u.key)}${k?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${P}
            <td class="num ${E}">${l(ue(S,u.unit,!0))}</td>
          </tr>
        `}).join("");return`
      <div class="table-scroll">
        <table aria-label="Tabel Proyeksi Kas 6 Bulan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${h}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>${w}</tbody>
        </table>
      </div>
    `}const s=(m=a.workspace)==null?void 0:m.report.period_progress,r=!!(s!=null&&s.is_open),o=ws(e,a.comparator,t,s,a.openPeriodBasis),d=e.key==="Pajak",c=e.rows.map(p=>{var S,E;const h=a.analystDrawerOpen&&p.key===a.selectedRowKey,w=!!((E=(S=n==null?void 0:n.row_notes)==null?void 0:S[e.key])!=null&&E[p.key]),u=Je(p),v=p.key.endsWith("-NI")||p.key.endsWith("-GP")||p.key.endsWith("-EBITDA")||p.key==="BS-TA"||p.key==="BS-TLE"||p.key==="CF-END"||p.key==="TX-TTC"||p.key==="consolidated_revenue",k=o.map(b=>{const L=p[b.key]??null;let f=p.unit;b.isPct&&(f=(b.pctUnitKey?p[b.pctUnitKey]:void 0)??(p.unit==="%"?"poin persentase":p.unit==="hari"?"hari":"%"));const y=re(L,b.isVersus,u),A=ue(L,f,b.isVersus);return`<td class="num ${y}">${l(A)}</td>`}).join(""),P=d?`<td>${p.filing_status?`<span class="badge">${l(p.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${v?"is-total ":""}${h?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${l(p.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${l(p.label)}</span>
                  <span class="row-sub">${l(p.key)}${w?" | Ada catatan":""}${r&&p.is_provisional_accrual?'<span class="provisional-tag">Estimasi Sementara</span>':""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
              ${e.key==="Laba_Rugi"||e.key==="Arus_Kas"?`<button type="button" class="btn" style="padding:2px 8px; font-size:0.72rem; min-height:24px;" data-drilldown-key="${l(p.key)}">Telusuri</button>`:""}
            </div>
          </th>
          ${k}
          ${P}
        </tr>
      `}).join("");return`
    <div class="table-scroll">
      <table aria-label="Tabel ${l(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${o.map(p=>`<th scope="col" class="num">${l(p.label)}</th>`).join("")}
            ${d?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>${c}</tbody>
      </table>
    </div>
  `}function Bn(e,a){var h,w;const t=a.workspace,n=a.draft;if(!t||!n)return"";const s=Be(a,"edit"),r=e.rows.find(u=>u.key===a.selectedRowKey)??e.rows[0]??null,o=(r==null?void 0:r.key)??"",d=o?((w=(h=n.row_notes)==null?void 0:h[e.key])==null?void 0:w[o])??"":"",c=t.ledger??[],m=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,c.length-1)),p=c[m]??null;return`
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <h2 id="analyst-drawer-title">${l((r==null?void 0:r.label)??"Inspektor Pos Akun")}</h2>
        ${r?`<span class="badge" style="margin-top:4px;">${l(r.key)}</span>`:""}
      </div>
      <button type="button" class="btn" id="btn-close-analyst-drawer">Tutup</button>
    </div>

    ${r?`<div class="kv-mini">
            <div class="kv-cell"><span>Aktual Periode</span><strong>${l(ue(r.value,r.unit))}</strong></div>
            <div class="kv-cell"><span>Anggaran</span><strong>${l(ue(r.budget??null,r.unit))}</strong></div>
          </div>
          <div class="field">
            <label for="inp-row-note">Catatan Akun (${l(r.key)})</label>
            <textarea id="inp-row-note" maxlength="600" placeholder="Catat penjelasan selisih atau bukti audit untuk pos ini..." ${s?"":"disabled"}>${l(d)}</textarea>
          </div>`:'<p class="subline">Pilih baris akun pada tabel untuk memeriksa rincian dan catatan.</p>'}

    <div style="border-top:1px solid var(--border-subtle); padding-top:14px;">
      <h3>Buku Besar Sumber vs Koreksi Resmi</h3>
      ${c.length===0?'<p class="subline">Tidak ada baris buku besar terpetakan pada cakupan ini.</p>':`<div class="field" style="margin-bottom:10px;">
              <label for="sel-ledger-row">Akun dan Pihak Lawan</label>
              <select id="sel-ledger-row">
                ${c.map((u,v)=>`<option value="${v}" ${v===m?"selected":""}>${l(u.label)} (${l(u.account)} | ${l(u.party)})</option>`).join("")}
              </select>
            </div>
            ${p?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${l(W(p.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${l(W(p.effective))}</strong></div>
                  </div>
                  ${s?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${l(p.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((u,v)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${l(u.account)}: <strong>${l(W(u.value))}</strong></span>
                    ${s?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${v}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function In(e,a,t,n){var m,p,h,w,u;const s=a.rows.find(v=>v.key===t.selectedRowKey)??a.rows[0]??null,r=(s==null?void 0:s.key)??"",o=((m=t.workspace)==null?void 0:m.ledger)??[],d=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,o.length-1)),c=o[d]??null;(p=e.querySelector("#btn-close-analyst-drawer"))==null||p.addEventListener("click",()=>n.onCloseAnalystDrawer()),(h=e.querySelector("#inp-row-note"))==null||h.addEventListener("input",v=>{r&&n.onUpdateRowNote(a.key,r,v.target.value)}),(w=e.querySelector("#sel-ledger-row"))==null||w.addEventListener("change",v=>{n.onSelectLedgerIdx(Number(v.target.value))}),(u=e.querySelector("#form-propose-corr"))==null||u.addEventListener("submit",v=>{var E,b,L;if(v.preventDefault(),!c)return;const k=(((E=e.querySelector("#corr-val"))==null?void 0:E.value)??"").trim(),P=(((b=e.querySelector("#corr-reason"))==null?void 0:b.value)??"").trim(),S=(((L=e.querySelector("#corr-evidence"))==null?void 0:L.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(k)||!P||!S||n.onAddCorrection({account:c.account,party:c.party,source:c.source,effective:c.effective,value:k,reason:P,evidence:S})}),e.querySelectorAll("[data-del-corr]").forEach(v=>{v.addEventListener("click",()=>n.onRemoveCorrection(Number(v.dataset.delCorr??0)))})}function ya(e,a,t=!0){const n=document.getElementById("analyst-drawer"),s=document.getElementById("analyst-drawer-backdrop");if(!n||!s)return!1;const r=e.workspace,o=(r==null?void 0:r.report.sections.find(d=>d.key===e.analystSubTab))??(r==null?void 0:r.report.sections[0]);return t&&o&&(n.innerHTML=Bn(o,e),In(n,o,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),s.classList.toggle("is-open",e.analystDrawerOpen),s.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(d=>{const c=d.closest("tr");if(c){const m=e.analystDrawerOpen&&d.dataset.selectRow===e.selectedRowKey;c.classList.toggle("is-selected",m)}}),!0}function Fn(e){const a=document.getElementById("card-close-checklist"),t=document.getElementById("btn-toggle-close-checklist"),n=document.getElementById("close-checklist-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function jn(e,a){e.classList.remove(a),e.offsetWidth,e.classList.add(a)}function vt(e,a){var c,m;const t=document.getElementById("analyst-table-stage"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(p=>p.key===e.analystSubTab)??n.report.sections[0];if(!s)return!1;const r=((c=n.report.comparison)==null?void 0:c.flow_prior_label)??"Periode Lalu";document.querySelectorAll("[data-cmp]").forEach(p=>{p.setAttribute("aria-pressed",String(p.dataset.cmp===e.comparator))});const o=document.getElementById("open-period-basis-wrap");if(o){const p=!!((m=n.report.period_progress)!=null&&m.is_open)&&(e.comparator==="BvA"||e.comparator==="FvA");o.style.display=p?"":"none"}document.querySelectorAll("[data-open-basis]").forEach(p=>{p.setAttribute("aria-pressed",String(p.dataset.openBasis===e.openPeriodBasis))}),t.innerHTML=Rn(s,e,r),jn(t,"is-table-swap"),t.querySelectorAll("[data-select-row]").forEach(p=>{p.addEventListener("click",()=>{const h=p.dataset.selectRow;h&&a.onSelectRow(h)})}),Ja(t,a.onOpenDrilldown,a.onCloseDrilldown);const d=document.querySelector('[data-cmp][aria-pressed="true"]');return d&&typeof d.scrollIntoView=="function"&&d.scrollIntoView({inline:"nearest",block:"nearest"}),!0}function Kn(e,a,t,n=!1){var x,j,T,_,U,D;const s=a.workspace,r=a.draft;if(!s||!r)return;const o=Be(a,"edit");if(n&&jn(e,"is-tab-swap"),a.analystSubTab==="Pemeriksaan"){ys(e,a,t);return}const d=s.report.sections.find(C=>C.key===a.analystSubTab)??s.report.sections[0];if(!d){e.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const c=((x=s.report.comparison)==null?void 0:x.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),m=((j=s.report.comparison)==null?void 0:j.flow_prior_label)??"Periode Lalu",p=d.columns.some(C=>C.key==="fof"),h=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:c},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...p?[{key:"FoF",label:"FoF"}]:[]],w=d.key!=="Proyeksi_Kas"&&d.key!=="Ringkasan_Grup",u=$s((T=r.findings)==null?void 0:T[d.key]),v=u.filter(C=>C.selected).length,k=d.rows.filter(C=>C.value!==null&&C.value!=="n.a.").map(C=>({key:C.key,label:`${C.label} (${ue(C.value,C.unit)})`})),P=a.analyzingFindings||a.analyzingAllFindings,S=s.report.period_progress,E=!!(S!=null&&S.is_open),b=s.report.reporting_scope==="pnl_cash_only"&&(d.key==="Neraca"||d.key==="Pajak"),L=!b&&w&&E&&(a.comparator==="BvA"||a.comparator==="FvA"),f=b?`<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${s.report.parent_entity_name?` (${l(s.report.parent_entity_name)})`:""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${d.key==="Neraca"?"Neraca":"estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`:Rn(d,a,m);e.innerHTML=`
    ${_s(S)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(d.title)}</h2>
          <p class="subline">${b?"Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas.":"Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${w&&!b?`<div class="analyst-cmp-controls">
                ${E?`<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${L?"":"display:none;"}">
                        <button type="button" class="seg-btn" data-open-basis="prorata" aria-pressed="${a.openPeriodBasis==="prorata"}">Pro-Rata Berjalan</button>
                        <button type="button" class="seg-btn" data-open-basis="full" aria-pressed="${a.openPeriodBasis==="full"}">Periode Penuh</button>
                      </div>`:""}
                <div class="seg-scroll-rail">
                  <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                    ${h.map(C=>`<button type="button" class="seg-btn" data-cmp="${C.key}" aria-pressed="${a.comparator===C.key}">${l(C.label)}</button>`).join("")}
                  </div>
                </div>
              </div>`:""}
      </div>
      <div id="analyst-table-stage" class="analyst-table-stage">
        ${f}
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kurasi 4 Kandidat Temuan (${l(d.title)})</h2>
          <p class="subline">Isi empat kandidat temuan lalu pilih 1 sampai 3 temuan yang akan diterbitkan ke Laporan Resmi Direksi.</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <span class="badge ${v>=1&&v<=3?"is-ok":"is-warn"}">${v} dari 4 dipilih</span>
          ${o?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${P?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${P?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${u.map((C,q)=>`
          <div class="cur-card ${C.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${q}" ${C.selected?"checked":""} ${o?"":"disabled"}>
                <span>Kandidat ${q+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${q+1}" data-cand-prio="${q}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${o?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(J=>`<option value="${J}" ${C.priority===J?"selected":""}>${J}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${q}">Topik</label>
              <input id="cand-topic-${q}" type="text" maxlength="60" data-cand-field="${q}:topic" value="${l(C.topic)}" placeholder="Judul singkat temuan" ${o?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${q}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${q}" maxlength="260" data-cand-field="${q}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${o?"":"disabled"}>${l(C.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${q}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${q}" maxlength="240" data-cand-field="${q}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${o?"":"disabled"}>${l(C.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${q}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${q}" type="text" maxlength="60" data-cand-field="${q}:pic_target" value="${l(C.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${o?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${q}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${q}" data-cand-ev="${q}" ${o?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${k.map(J=>`<option value="${l(J.key)}" ${C.evidence===J.key?"selected":""}>${l(J.label)}</option>`).join("")}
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
  `,e.querySelectorAll("[data-cmp]").forEach(C=>{C.addEventListener("click",()=>t.onSelectComparator(C.dataset.cmp))}),e.querySelectorAll("[data-open-basis]").forEach(C=>{C.addEventListener("click",()=>{const q=C.dataset.openBasis;q&&(t.onSelectOpenPeriodBasis?t.onSelectOpenPeriodBasis(q):(a.openPeriodBasis=q,vt(a,t)))})}),Ja(e,t.onOpenDrilldown,t.onCloseDrilldown);const y=e.querySelector('[data-cmp][aria-pressed="true"]');y&&typeof y.scrollIntoView=="function"&&y.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-select-row]").forEach(C=>{C.addEventListener("click",()=>{const q=C.dataset.selectRow;q&&t.onSelectRow(q)})});const A=e.querySelector("#analyst-drawer");A&&In(A,d,a,t),(_=e.querySelector("#analyst-drawer-backdrop"))==null||_.addEventListener("click",()=>t.onCloseAnalystDrawer()),(U=e.querySelector("#btn-analyze-section"))==null||U.addEventListener("click",()=>{t.onAnalyzeFindings(d.key)}),(D=e.querySelector("#btn-analyze-all"))==null||D.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),e.querySelectorAll("[data-cand-sel]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candSel??0),{selected:C.checked})})}),e.querySelectorAll("[data-cand-prio]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candPrio??0),{priority:C.value})})}),e.querySelectorAll("[data-cand-ev]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candEv??0),{evidence:C.value})})}),e.querySelectorAll("[data-cand-field]").forEach(C=>{C.addEventListener("input",()=>{const[q,J]=(C.dataset.candField??"").split(":");t.onUpdateCandidate(d.key,Number(q),{[J]:C.value})})})}function xs(e,a){const t=document.getElementById("analyst-body-slot");if(!t||!e.workspace||!e.draft)return!1;document.querySelectorAll("[data-an-sub]").forEach(r=>{const o=r.dataset.anSub===e.analystSubTab;r.setAttribute("aria-selected",String(o)),o&&typeof r.scrollIntoView=="function"&&r.scrollIntoView({inline:"nearest",block:"nearest"})});const n=e.analystSubTab!=="Pemeriksaan",s=document.getElementById("btn-open-analyst-drawer");return s&&(s.style.display=n?"":"none"),Kn(t,e,a,!0),!0}function Ss(e,a,t){var E,b,L,f,y,A;if(a.workLoading&&!a.workspace){e.innerHTML=Ri();return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(E=e.querySelector("#btn-work-retry"))==null||E.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,s=a.draft;if(!n||!s){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const r=Be(a,"edit"),o=n.report.sections.some(x=>x.key==="Ringkasan_Grup"),d=!!(n.report.has_children&&!o),c=[...o?[{key:"Ringkasan_Grup",label:d?"Kontribusi Cabang":"Ringkasan Grup"}]:[],...hs,{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],m=a.analystSubTab!=="Pemeriksaan",p=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${l(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",h=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',w=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${n.revision}</span>
          ${h}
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
  `,u=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map(x=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${x.key}" aria-selected="${a.analystSubTab===x.key}">${l(x.label)}</button>`).join("")}
      </div>
    </div>
  `,v=(()=>{var U;const x=a.closeChecklist;if(!x||x.units.length===0)return"";const j=Be(a,"approve")&&!((U=a.session)!=null&&U.is_demo),T=a.closeChecklistCollapsed,_=T?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return`
      <article class="card close-checklist-card ${T?"is-collapsed":""}" id="card-close-checklist" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2>Daftar Periksa Tutup Buku (${l(x.period_id)})</h2>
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
              aria-label="${_}"
              title="${_}"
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
                      <td><strong>${l(D.entity_name)}</strong></td>
                      ${D.steps.map(C=>{const q=C.status==="done"?"is-ok":C.status==="blocked"?"is-danger":"is-warn",J=C.status==="done"?"Selesai":C.status==="blocked"?"Tertahan":"Menunggu";if(!C.is_auto&&j){const V=C.status==="done"?"pending":"done";return`<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${l(D.entity_id)}" data-close-step="${l(C.step_key)}" data-close-next="${V}"><span class="badge ${q}" style="border:none; padding:0;">${J}</span></button></td>`}return`<td><span class="badge ${q}">${J}</span></td>`}).join("")}
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </article>
    `})();e.innerHTML=`
    ${p}
    ${v}
    ${w}
    ${u}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    <div id="analyst-entity-notes-slot">${Cn(a)}</div>
    ${Tn(a)}
  `,(b=e.querySelector("#btn-toggle-close-checklist"))==null||b.addEventListener("click",()=>{const x=!a.closeChecklistCollapsed;t.onToggleCloseChecklist?t.onToggleCloseChecklist(x):(a.closeChecklistCollapsed=x,Fn(x))}),e.querySelectorAll("[data-close-ent]").forEach(x=>{x.addEventListener("click",()=>{const j=x.dataset.closeEnt,T=x.dataset.closeStep,_=x.dataset.closeNext;j&&T&&_&&t.onUpdateCloseStep&&t.onUpdateCloseStep(j,T,_)})}),(L=e.querySelector("#btn-save-draft"))==null||L.addEventListener("click",()=>void t.onSaveDraft()),(f=e.querySelector("#btn-reload-work"))==null||f.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(y=e.querySelector("#btn-reload-conflict"))==null||y.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(A=e.querySelector("#btn-open-analyst-drawer"))==null||A.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(x=>{x.addEventListener("click",()=>t.onSelectSubTab(x.dataset.anSub))});const k=e.querySelector("#analyst-entity-notes-slot");k&&Mn(k,a,t);const P=e.querySelector('[data-an-sub][aria-selected="true"]');P&&typeof P.scrollIntoView=="function"&&P.scrollIntoView({inline:"nearest",block:"nearest"});const S=e.querySelector("#analyst-body-slot");S&&(Kn(S,a,t,!1),Ja(e,t.onOpenDrilldown,t.onCloseDrilldown))}function Ea(e){return encodeURIComponent(JSON.stringify(e))}function Es(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function As(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${l(e.badge)}</span>`:"",t=e.rows.map(n=>{const s=n.dot?`<span class="vf-tip-dot" style="background:${l(n.dot)};"></span>`:"",r=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
        <div class="vf-tip-row">
          <span class="vf-tip-lbl">${s}${l(n.label)}</span>
          <strong class="vf-tip-val ${r}">${l(n.value)}</strong>
        </div>
      `}).join("");return`
    <div class="vf-tip-head">
      <span class="vf-tip-title">${l(e.title)}</span>
      ${a}
    </div>
    <div class="vf-tip-rows">${t}</div>
  `}let Ce=null,Ht=!1;function Ps(){Ht||(Ht=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(Ce==null||Ce())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(Ce==null||Ce())}))}function At(e){Ps(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const s=t.querySelector(".vf-crosshair"),r=Array.from(t.querySelectorAll(".vf-chart-col"));if(r.length===0)return;let o=null;const d=()=>{t.classList.remove("has-hover"),r.forEach(p=>p.classList.remove("is-hovered")),s&&s.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),o=null,Ce===d&&(Ce=null)},c=(p,h)=>{const w=a.getBoundingClientRect(),u=p.getBoundingClientRect(),v=n.offsetWidth||220,k=n.offsetHeight||110,P=8,S=u.left+u.width/2-w.left,b=S>w.width*.56?S-v-14:S+14,L=Math.max(P,Math.min(w.width-v-P,b)),f=h!==void 0?h-w.top-k*.55:u.top-w.top+6,y=Math.max(P,Math.min(Math.max(P,w.height-k-P),f));n.style.left=`${Math.round(L)}px`,n.style.top=`${Math.round(y)}px`},m=(p,h)=>{const w=Es(p.dataset.vfTip);if(w){if(Ce&&Ce!==d&&Ce(),Ce=d,o!==p){o=p,t.classList.add("has-hover"),r.forEach(v=>v.classList.toggle("is-hovered",v===p));const u=p.dataset.cx;s&&u&&(s.setAttribute("x1",u),s.setAttribute("x2",u),s.classList.add("is-visible")),n.innerHTML=As(w),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}c(p,h)}};r.forEach(p=>{p.addEventListener("pointerenter",h=>{m(p,h.pointerType==="mouse"?h.clientY:void 0)}),p.addEventListener("pointermove",h=>{h.pointerType==="mouse"&&m(p,h.clientY)}),p.addEventListener("focusin",()=>{m(p)}),p.addEventListener("click",()=>{m(p)})}),t.addEventListener("pointerleave",p=>{p.pointerType==="mouse"&&d()}),a.addEventListener("focusout",p=>{const h=p.relatedTarget;(!h||!a.contains(h))&&d()})})}function Ls(e){const a=F(e.floor14dIdr)??0,t=e.mode==="monthly"?(e.monthly??[]).slice(-12).map(f=>({shortLabel:f.month_label.split(" ")[0]||f.period_id.slice(5),fullLabel:f.month_label||f.period_id,balance:F(f.closing_balance)??0,inflow:F(f.cash_in)??0,outflow:F(f.cash_out)??0,net:F(f.net_cash)??0})):e.mode==="daily"?e.daily.slice(-21).map(f=>({shortLabel:f.date.slice(5),fullLabel:be(f.date),balance:F(f.closing_balance)??0,inflow:F(f.cash_in)??0,outflow:F(f.cash_out)??0,net:F(f.net_cash)??0})):e.weekly.slice(-16).map(f=>({shortLabel:f.week_end_date.slice(5),fullLabel:`${be(f.week_start_date)} s.d. ${be(f.week_end_date)}`,balance:F(f.closing_balance)??0,inflow:F(f.cash_in)??0,outflow:F(f.cash_out)??0,net:F(f.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),s=Math.max(a*1.15,...t.map(f=>f.balance),1)*1.08,r=780,o=215,d=68,c=20,m=18,p=34,h=r-d-c,w=o-m-p,u=h/t.length,v=Math.max(10,Math.min(34,Math.floor(u*.6))),k=m+w-a/s*w;let P=`<svg class="chart-svg" viewBox="0 0 ${r} ${o}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;P+=`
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
  `;for(const f of[0,.5,1]){const y=m+w-f*w,A=Math.round(s*f/1e6);P+=`<line x1="${d}" y1="${y.toFixed(1)}" x2="${r-c}" y2="${y.toFixed(1)}" stroke="#E4E8F2"/>`,P+=`<text x="${d-8}" y="${(y+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${A} jt</text>`}P+=`<line class="vf-crosshair" x1="${d}" y1="${m}" x2="${d}" y2="${m+w}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((f,y)=>{const A=d+(y+.5)*u,x=d+y*u,j=Math.max(3,Math.max(0,f.balance)/s*w),T=m+w-j,_=y===n,U=f.balance<a,D=_?"url(#vf-cf-bar-sel)":U?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",C=f.balance-a,q=Ea({title:f.fullLabel,badge:U?"Di Bawah Batas":"Aman",badgeTone:U?"warn":"ok",rows:[{label:"Kas Masuk",value:W(f.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:W(f.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:W(f.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:W(C,!0),tone:C>=0?"pos":"neg"}]});P+=`<g class="vf-chart-col" data-cf-idx="${y}" data-chart-slot="${y}" data-cx="${A.toFixed(1)}" data-vf-tip="${q}" tabindex="0">`,P+=`<rect class="vf-hit-zone" x="${x.toFixed(1)}" y="${m}" width="${u.toFixed(1)}" height="${w}" fill="transparent"/>`,P+=`<rect class="vf-chart-bar" x="${(A-v/2).toFixed(1)}" y="${T.toFixed(1)}" width="${v}" height="${j.toFixed(1)}" rx="3.5" fill="${D}"/>`,(t.length<=14||y%2===0||y===t.length-1)&&(P+=`<text x="${A.toFixed(1)}" y="${o-10}" text-anchor="middle" font-size="10.5" font-weight="${_?"700":"500"}" fill="#1C1B29">${l(f.shortLabel)}</text>`),P+="</g>"}),a>0&&(P+=`<line x1="${d}" y1="${k.toFixed(1)}" x2="${r-c}" y2="${k.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,P+=`<text x="${r-c}" y="${Math.max(14,k-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),P+="</svg>";const S=t[n],E=S.balance-a,b=re(E,!0),L=(e.mode==="monthly"?t:t.slice(-8)).map(f=>`<tr><td>${l(f.fullLabel)}</td><td class="num">${W(f.inflow)}</td><td class="num">${W(f.outflow)}</td><td class="num">${W(f.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${P}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(S.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${W(S.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${W(S.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${W(S.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${b}">${W(E,!0)}</span></span>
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
  `}function Ha(e,a=0,t=!1){var se;const n=e.map((K,N)=>{const Q=F(K.value),$=K.kind??(N===0||N===e.length-1?"total":"delta");return{key:K.key,label:K.label,val:Q,kind:$}});if(n.map(K=>K.val).filter(K=>K!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let r=0;const o=n.map((K,N)=>{if(K.val===null)return{...K,idx:N,start:null,end:null};if(K.kind==="total")return r=K.val,{...K,idx:N,start:0,end:K.val};const Q=r,$=r+K.val;return r=$,{...K,idx:N,start:Q,end:$}}),d=[0];o.forEach(K=>{K.start!==null&&d.push(K.start),K.end!==null&&d.push(K.end)});const c=Math.max(...d),m=Math.min(...d),p=Math.max(c-m,1),h=t?.22:.16,w=c+p*h,u=m<0?m-p*h:0,v=Math.max(w-u,1),k=560,P=t?248:236,S=t?64:56,E=16,b=t?28:22,L=t?48:42,f=k-S-E,y=P-b-L,A=f/o.length,x=Math.min(54,Math.max(24,A*.56)),j=K=>b+(w-K)/v*y,T=j(0),_=t?"12.5":"10",U=t?"14.5":"10",D=t?"12.5":"10",C=Math.min(Math.max(0,a),o.length-1),q=((se=o[0])==null?void 0:se.val)??null;let J=`<svg class="chart-svg" viewBox="0 0 ${k} ${P}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const V=u<0?[w*.85,0,u*.85]:[w*.85,w*.425,0];for(const K of V){const N=j(K),Q=Math.abs(K)<.001;J+=`<line x1="${S}" y1="${N.toFixed(1)}" x2="${k-E}" y2="${N.toFixed(1)}" stroke="${Q?"#64748B":"#E2E8F0"}" stroke-width="${Q?"1.4":"1"}" ${Q?'stroke-dasharray="4 3"':""}/>`,J+=`<text x="${S-8}" y="${(N+4).toFixed(1)}" text-anchor="end" font-size="${_}" fill="#475569">${Q?"0":`${Math.round(K/1e6)} jt`}</text>`}for(let K=0;K<o.length-1;K++){const N=o[K],Q=o[K+1];if(N.end===null||Q.start===null)continue;const $=S+(K+.5)*A+x/2,R=S+(K+1.5)*A-x/2,Y=j(N.end);J+=`<line class="wf-connector" x1="${$.toFixed(1)}" y1="${Y.toFixed(1)}" x2="${R.toFixed(1)}" y2="${Y.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(J+=`<line class="vf-crosshair" x1="${S}" y1="${b}" x2="${S}" y2="${b+y}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),o.forEach((K,N)=>{const Q=S+(N+.5)*A,$=S+N*A,R=Q-x/2,Y=N===C;if(t)J+=`<g class="wf-bar" data-wf-idx="${N}" style="cursor:pointer;">`;else{const Z=K.val!==null&&q!==null&&Math.abs(q)>.01?Math.abs(K.val)/Math.abs(q)*100:null,M=Ea({title:K.label,badge:K.kind==="total"?"Total":"Dampak",badgeTone:K.kind==="total"?"accent":K.val!==null&&K.val<0?"danger":"ok",rows:[{label:"Nilai",value:W(K.val,K.kind==="delta"),tone:K.kind==="delta"&&K.val!==null?K.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:ua(Z)},{label:"Posisi Berjalan",value:W(K.end),dot:"#9CB4E8"}]});J+=`<g class="wf-bar vf-chart-col" data-wf-idx="${N}" data-chart-slot="${N}" data-cx="${Q.toFixed(1)}" data-vf-tip="${M}" tabindex="0">`,J+=`<rect class="vf-hit-zone" x="${$.toFixed(1)}" y="${b}" width="${A.toFixed(1)}" height="${y}" fill="transparent"/>`}if(K.val===null||K.start===null||K.end===null)J+=`<text x="${Q.toFixed(1)}" y="${(T-10).toFixed(1)}" text-anchor="middle" font-size="${D}" font-style="italic" fill="#475569">n.a.</text>`;else{const Z=j(Math.max(K.start,K.end)),M=j(Math.min(K.start,K.end)),I=K.kind==="delta"&&Math.abs(K.val)<.5,O=I?3:Math.max(4,M-Z),ie=I?Z-1.5:Z;let de=t?"#1E3A5F":"#141D2E";K.kind==="total"?de=N===0?t?"#1E3A5F":"#141D2E":K.val>=0?"#0F6B43":"#B42318":I?de="#64748B":de=K.val<0?"#B42318":"#0F6B43";const me=!t&&Y;J+=`<rect class="${t?"":"vf-chart-bar"}" x="${R.toFixed(1)}" y="${ie.toFixed(1)}" width="${x.toFixed(1)}" height="${O.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${de}" stroke="${me?"#5266EB":"none"}" stroke-width="${me?"2.2":"0"}"/>`;const xe=Math.round(K.val/1e6),ke=K.kind==="delta"&&xe>0?`+${xe} jt`:`${xe} jt`,na=K.val>=0||K.kind==="delta"?Math.max(t?17:13,ie-(t?7:6)):Math.min(b+y+(t?16:12),ie+O+(t?15:12));J+=`<text class="${t?"wf-print-val":""}" x="${Q.toFixed(1)}" y="${na.toFixed(1)}" text-anchor="middle" font-size="${U}" font-weight="${t||Y?"700":"600"}" fill="#0F172A">${l(ke)}</text>`}const ee=K.label.split(" "),te=!t&&Y?"700":t?"500":"400";ee.length>1&&K.label.length>10?(J+=`<text x="${Q.toFixed(1)}" y="${P-(t?24:20)}" text-anchor="middle" font-size="${D}" font-weight="${te}" fill="#334155">${l(ee[0])}</text>`,J+=`<text x="${Q.toFixed(1)}" y="${P-8}" text-anchor="middle" font-size="${D}" font-weight="${te}" fill="#334155">${l(ee.slice(1).join(" "))}</text>`):J+=`<text x="${Q.toFixed(1)}" y="${P-(t?14:12)}" text-anchor="middle" font-size="${D}" font-weight="${te}" fill="#334155">${l(K.label)}</text>`,J+="</g>"}),J+="</svg>";const G=o[C],ne=G.val!==null&&q!==null&&Math.abs(q)>.01?Math.abs(G.val)/Math.abs(q)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?J:`<div class="chart-stage">${J}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(G.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${l(W(G.val,G.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${l(ua(ne))}</strong></span>
      <span>Posisi berjalan: <strong>${l(W(G.end))}</strong></span>
    </div>
  `}function da(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const s=t==="pnl"?e.rev_jt:e.cfo_jt,r=t==="pnl"?e.ni_jt:e.conv_pct,o=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",d=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",c=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",m=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",p=Math.min(Math.max(0,a),e.labels.length-1),h=[...s,...t==="pnl"?r:[]].filter(C=>C!==null&&Number.isFinite(C)),w=Math.max(...h.map(C=>Math.abs(C)),1)*(n?1.28:1.15),u=n?540:480,v=n?225:215,k=n?18:44,P=16,S=n?30:22,E=n?30:34,b=u-k-P,L=v-S-E,f=b/e.labels.length,y=n?24:12,A=n?8:4;let x=`<svg class="chart-svg" viewBox="0 0 ${u} ${v}" role="img" aria-label="Grafik tren ${l(e.title_suffix)}">`;n||(x+=`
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
    `),x+=`<line x1="${k}" y1="${S+L}" x2="${u-P}" y2="${S+L}" stroke="#B6C5D8"/>`,n||(x+=`<line class="vf-crosshair" x1="${k}" y1="${S}" x2="${k}" y2="${S+L}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((C,q)=>{const J=k+(q+.5)*f,V=k+q*f,G=s[q]??null,ne=r[q]??null,se=q===p,K=J-y-A/2,N=J+A/2;if(n)x+=`<g data-trend-idx="${q}" style="cursor:pointer;">`;else{const Q=G===null?"n.a.":`${G.toFixed(1).replace(".",",")} jt`,$=ne===null?"n.a.":t==="pnl"?`${ne.toFixed(1).replace(".",",")} jt`:ua(ne),R=Ea({title:C,badge:e.title_suffix,badgeTone:"accent",rows:[{label:o,value:Q,dot:"#5266EB"},{label:d,value:$,dot:"#9CB4E8"}]});x+=`<g class="vf-chart-col" data-trend-idx="${q}" data-chart-slot="${q}" data-cx="${J.toFixed(1)}" data-vf-tip="${R}" tabindex="0">`,x+=`<rect class="vf-hit-zone" x="${V.toFixed(1)}" y="${S}" width="${f.toFixed(1)}" height="${L}" fill="transparent"/>`}if(G===null&&ne===null)x+=`<text x="${J.toFixed(1)}" y="${(S+L/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(G!==null){const Q=Math.abs(G)<.001?2:Math.max(4,Math.abs(G)/w*L),$=S+L-Q,R=n?"#1E3A5F":se?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(x+=`<rect class="${n?"":"vf-chart-bar"}" x="${K.toFixed(1)}" y="${$.toFixed(1)}" width="${y}" height="${Q.toFixed(1)}" rx="${n?"2":"3"}" fill="${R}"/>`,n){const Y=Math.max(17,$-6);x+=`<text class="trend-print-val" x="${(K+y/2).toFixed(1)}" y="${Y.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(G)}</text>`}}if(ne!==null){const Q=t==="pnl"?Math.abs(ne)/w:Math.min(1,Math.abs(ne)/100),$=Math.abs(ne)<.001?2:Math.max(4,Q*L),R=S+L-$,Y=n?"#2563EB":se?"#141D2E":"#9CB4E8";if(x+=`<rect class="${n?"":"vf-chart-bar"}" x="${N.toFixed(1)}" y="${R.toFixed(1)}" width="${y}" height="${$.toFixed(1)}" rx="${n?"2":"3"}" fill="${Y}"/>`,n){const ee=Math.max(17,R-6),te=t==="pnl"?`${Math.round(ne)}`:`${Math.round(ne)}%`;x+=`<text class="trend-print-val" x="${(N+y/2).toFixed(1)}" y="${ee.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${te}</text>`}}}x+=`<text x="${J.toFixed(1)}" y="${v-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&se?"700":"500"}" fill="#0F172A">${l(C)}</text>`,x+="</g>"}),x+="</svg>";const j=s[p],T=r[p],_=j==null?'<span class="val-na">n.a.</span>':`<strong>${j.toFixed(1).replace(".",",")} jt</strong>`,U=T==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${T.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${ua(T)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${l(c)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${l(m)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?x:`<div class="chart-stage">${x}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(e.labels[p])}</strong></span>
      <span>${l(o)}: ${_}</span>
      <span>${l(d)}: ${U}</span>
    </div>
  `}function On(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const s=a.map(y=>F(y)),r=t.map(y=>F(y)),o=[...s,...r].filter(y=>y!==null);if(!o.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const d=Math.max(...o.map(y=>Math.abs(y)),1)*(n?1.24:1.15),c=640,m=n?228:210,p=n?68:64,h=18,w=n?28:22,u=n?36:34,v=c-p-h,k=m-w-u,P=v/e.length,S=Math.min(48,P*.52),E=n?"12.5":"10.5",b=n?"14.5":"10";let L=`<svg class="chart-svg" viewBox="0 0 ${c} ${m}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(L+=`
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
    `);for(const y of[0,.5,1]){const A=w+k-y*k;L+=`<line x1="${p}" y1="${A.toFixed(1)}" x2="${c-h}" y2="${A.toFixed(1)}" stroke="#D2DCE8"/>`,L+=`<text x="${p-8}" y="${(A+4).toFixed(1)}" text-anchor="end" font-size="${E}" fill="#475569">${Math.round(d*y/1e6)} jt</text>`}n||(L+=`<line class="vf-crosshair" x1="${p}" y1="${w}" x2="${p}" y2="${w+k}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((y,A)=>{const x=p+(A+.5)*P,j=p+A*P,T=s[A],_=r[A],U=T!==null&&_!==null&&T<_;if(!n){const D=T!==null&&_!==null?T-_:null,C=Ea({title:`Proyeksi ${y}`,badge:U?"Di Bawah Batas":"Aman",badgeTone:U?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:W(T),dot:U?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:W(_),dot:"#B42318"},...D!==null?[{label:"Selisih Batas Aman",value:W(D,!0),tone:D>=0?"pos":"neg"}]:[]]});L+=`<g class="vf-chart-col" data-chart-slot="${A}" data-cx="${x.toFixed(1)}" data-vf-tip="${C}" tabindex="0">`,L+=`<rect class="vf-hit-zone" x="${j.toFixed(1)}" y="${w}" width="${P.toFixed(1)}" height="${k}" fill="transparent"/>`}if(T===null)L+=`<text x="${x.toFixed(1)}" y="${(w+k/2).toFixed(1)}" text-anchor="middle" font-size="${E}" font-style="italic" fill="#475569">n.a.</text>`;else{const D=Math.max(4,Math.max(0,T)/d*k),C=w+k-D,q=n?U?"#D97706":"#1E3A5F":U?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";L+=`<rect class="${n?"":"vf-chart-bar"}" x="${(x-S/2).toFixed(1)}" y="${C.toFixed(1)}" width="${S.toFixed(1)}" height="${D.toFixed(1)}" rx="${n?"2":"4"}" fill="${q}"/>`;const J=Math.max(n?17:12,C-(n?7:5));L+=`<text class="${n?"proj-print-val":""}" x="${x.toFixed(1)}" y="${J.toFixed(1)}" text-anchor="middle" font-size="${b}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(T/1e6)} jt</text>`}L+=`<text x="${x.toFixed(1)}" y="${m-10}" text-anchor="middle" font-size="${E}" fill="#475569">${l(y)}</text>`,n||(L+="</g>")});const f=r.find(y=>y!==null&&y>0);if(f){const y=w+k-f/d*k;L+=`<line x1="${p}" y1="${y.toFixed(1)}" x2="${c-h}" y2="${y.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return L+="</svg>",`<div class="chart-wrap">${n?L:`<div class="chart-stage">${L}</div>`}</div>`}function Gt(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),s=new Date(Date.UTC(2026,0,1)),r=new Date(Date.UTC(2026,11,31)),o=n<s?s:n>r?r:n,d=o.getUTCFullYear(),c=String(o.getUTCMonth()+1).padStart(2,"0"),m=String(o.getUTCDate()).padStart(2,"0");return`${d}-${c}-${m}`}function Un(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function qn(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=Un(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${l(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${l(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${l(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${l(W(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${l(be(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${l(be(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${l(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${l(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${l(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${l(be(e.paid_date))}</p>`:""}
  `}function yt(e){var o;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const s=((o=e.monPayables)==null?void 0:o.invoices)??[],r=s.find(d=>d.invoice_id===e.monSelectedInvoiceId)??s[0]??null;return n.innerHTML=qn(r),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(d=>{const c=d.closest("tr");if(c){const m=e.monDrawerOpen&&d.dataset.invId===(r==null?void 0:r.invoice_id);c.classList.toggle("is-selected",m)}}),!0}function Ts(e,a,t){var I,O,ie,de,me,xe,ke,Ie,na,Tt,Ct,Mt,Dt,Rt;if(a.monLoading&&!a.monOverview){e.innerHTML=Bi();return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(I=e.querySelector("#btn-mon-retry"))==null||I.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,s=a.monPayables;if(!n||!s){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(O=e.querySelector("#btn-mon-reload"))==null||O.addEventListener("click",()=>void t.onReload());return}const r=n.summary,o=s.summary,d=Ft(r.cash_band),c=F(r.liquid_cash_idr),m=F(r.cash_floor_14d_idr),p=F(r.buffer_above_floor_idr),h=F(r.peak_daily_burn_idr),w=F(r.period_cash_in_idr),u=F(r.period_cash_out_idr),v=F(r.period_net_cash_idr),k=F(o.total_open_idr),P=F(o.overdue_idr),S=F(o.due_7d_idr),E=F(o.paid_idr),b=c!==null&&m!==null&&m>0?(c-m)/m*100:null,L=re(b,!0,!0),f=b===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${L}">${l(oe(b,!0))}</span> ${b>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,y=k!==null&&c!==null&&c>0?k/c*100:null,A=P!==null&&k!==null?k>0?P/k*100:0:null,x=S!==null&&k!==null?k>0?S/k*100:0:null,j=m!==null&&c!==null&&c>0?m/c*100:null,T=w!==null&&u!==null&&u>0?w/u*100:null,_=u!==null&&w!==null&&w>0?u/w*100:null,U=v!==null&&w!==null&&w>0?v/w*100:null,D=h!==null&&m!==null&&m>0?h/m*100:null,C=(k??0)+(E??0),q=E!==null?C>0?E/C*100:0:null,J=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],V=[{key:"liquid_cash",title:`Total Kas Likuid (per ${be(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${d.text} (${ut(r.runway_days)})`,badgeClass:d.badgeClass,valueText:W(r.liquid_cash_idr),footHtml:f},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${o.total_open_count} faktur`,valueText:W(o.total_open_idr),footHtml:`${l(oe(y))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${o.overdue_count} faktur`,badgeClass:o.overdue_count>0?"is-danger":"is-ok",valueText:W(o.overdue_idr),footHtml:`${l(oe(A))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${o.due_7d_count} faktur`,badgeClass:o.due_7d_count>0?"is-warn":"",valueText:W(o.due_7d_idr),footHtml:`${l(oe(x))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:W(r.cash_floor_14d_idr),footHtml:`${l(oe(j))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(p??0)>=0?"Aman":"Defisit",badgeClass:(p??0)>=0?"is-ok":"is-danger",valueText:W(r.buffer_above_floor_idr),footHtml:f},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:W(r.period_cash_in_idr),footHtml:`${l(oe(T))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:W(r.period_cash_out_idr),footHtml:`${l(oe(_))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(v??0)>=0?"Surplus":"Defisit",badgeClass:(v??0)>=0?"is-ok":"is-warn",valueText:W(r.period_net_cash_idr),footHtml:`${l(oe(U))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:W(r.peak_daily_burn_idr),footHtml:`${l(oe(D))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${o.paid_count} faktur`,badgeClass:"is-ok",valueText:W(o.paid_idr),footHtml:`${l(oe(q))} dari total tagihan`}],G=xt(a.kpiSlots,"monitoring",V,J,4),ne=mn("monitoring",V,G),se=n.units.length>1?n.is_group?'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>':'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>':"",K=n.units.length>1?`${se}<div class="unit-pulse-strip" aria-label="${n.is_group?"Ringkasan likuiditas per unit bisnis":"Ringkasan likuiditas per cabang"}">${n.units.map(ae=>{const le=Ft(ae.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${l(ae.entity_name)}</span>
                  <span class="badge ${le.badgeClass}">${l(le.text)} (${l(ut(ae.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${l(W(ae.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${l(W(ae.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",N=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",$=[{id:"7d",label:"7 Hari",start:Gt(N,-6),end:N},{id:"30d",label:"30 Hari",start:Gt(N,-29),end:N},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(ae=>{const le=a.monStartDate===ae.start&&a.monEndDate===ae.end;return`<button type="button" class="seg-btn" data-date-preset="${ae.id}" data-start="${ae.start}" data-end="${ae.end}" aria-pressed="${le}">${l(ae.label)}</button>`}).join(""),R=a.monChartMode==="monthly"?"Tren Saldo Kas Bulanan":a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",Y=a.monChartMode==="monthly"?"Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari.":a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",ee=Ls({mode:a.monChartMode,monthly:n.monthly_series??[],weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:r.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),te=s.invoices,Z=te.find(ae=>ae.invoice_id===a.monSelectedInvoiceId)??te[0]??null,M=te.length===0?`<div class="state-box">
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
              ${te.map(ae=>{const le=Un(ae.aging_bucket,ae.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(Z==null?void 0:Z.invoice_id)===ae.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${l(ae.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${l(ae.supplier_name)}</span>
                            <span class="row-sub">${l(ae.invoice_id)} | ${l(ae.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${l(ae.entity_name)}</td>
                      <td style="white-space:nowrap;">${l(be(ae.due_date))}</td>
                      <td><span class="badge ${le.cls}">${l(le.label)}</span></td>
                      <td class="num">${l(W(ae.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${K}

    ${ne}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(R)}</h2>
          <p class="subline">${l(Y)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-monthly" aria-pressed="${a.monChartMode==="monthly"}">Bulanan</button>
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${a.monChartMode==="weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${a.monChartMode==="daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${$}
        </div>
      </div>
      ${a.monDateError?`<div class="feedback-banner is-error" role="alert">${l(a.monDateError)}</div>`:""}
      <form class="filter-bar" id="form-date-range">
        <div class="field">
          <label for="mon-start">Tanggal Awal (2026)</label>
          <input id="mon-start" type="date" min="2026-01-01" max="2026-12-31" value="${l(a.monStartDate)}">
        </div>
        <div class="field">
          <label for="mon-end">Tanggal Akhir (2026)</label>
          <input id="mon-end" type="date" min="2026-01-01" max="2026-12-31" value="${l(a.monEndDate)}">
        </div>
        <button type="submit" class="btn btn-primary" ${a.monLoading?"disabled":""}>Terapkan</button>
      </form>
      ${ee}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Operasional Utang, Piutang, dan Rekonsiliasi Bank</h2>
          <p class="subline">Pantau arus kas keluar (AP), umur piutang kas masuk (AR), serta pencocokan rekening koran bank.</p>
        </div>
        <div class="seg-group" role="tablist" aria-label="Sub-tab operasional monitoring">
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${a.monOpsTab==="ap"}">Utang Usaha (${te.length})</button>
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
                <input id="flt-pay-search" type="text" maxlength="100" value="${l(a.monSearch)}" placeholder="Nama pemasok, nomor faktur, atau uraian...">
              </div>
              <button type="submit" class="btn btn-primary" ${a.monLoading?"disabled":""}>Saring</button>
            </form>
            ${M}`:a.monOpsTab==="ar"?(()=>{const ae=a.monArAging;if(!ae)return Oe(4,5,"Memuat data umur Piutang Usaha...");const le=ae.summary.buckets.map(ce=>`
                  <div class="kv-cell">
                    <span>${l(ce.label)} (${ce.count})</span>
                    <strong>${l(W(ce.amount_idr))}</strong>
                  </div>`).join(""),ve=ae.invoices.map(ce=>`
                  <tr>
                    <td><strong>${l(ce.customer_name)}</strong><div class="subline">${l(ce.invoice_id)}</div></td>
                    <td>${l(ce.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(be(ce.due_date))}</td>
                    <td><span class="badge ${ce.days_overdue>30?"is-danger":ce.days_overdue>0?"is-warn":"is-ok"}">${l(ce.aging_label)}</span></td>
                    <td class="num">${l(W(ce.outstanding_idr))}</td>
                  </tr>`).join("");return`
                  <div class="kv-mini" style="margin-bottom:14px;">${le}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${ve||'<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>'}</tbody>
                    </table>
                  </div>`})():(()=>{var Aa;const ae=a.monBankRecon,le=a.companyId===a.entityId,ve=!!((Aa=a.session)!=null&&Aa.is_demo),ce=ae?`<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${l(W(ae.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${ae.summary.bank_balance_idr?l(W(ae.summary.bank_balance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${ae.summary.variance_idr?l(W(ae.summary.variance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${ae.summary.matched_count} / ${ae.summary.unmatched_count}</strong></div>
                     </div>`:"",Pe=!le&&!ve?`<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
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
                     </form>`:`<p class="subline" style="margin-bottom:12px;">${le?"Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank.":"Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`,ye=((ae==null?void 0:ae.lines)??[]).map(_e=>`
                  <tr>
                    <td style="white-space:nowrap;">${l(be(_e.txn_date))}</td>
                    <td><span class="badge ${_e.direction==="credit"?"is-ok":"is-warn"}">${_e.direction==="credit"?"Masuk (AR)":"Keluar (AP)"}</span></td>
                    <td><strong>${l(_e.reference||"-")}</strong><div class="subline">${l(_e.counterparty||"-")}</div></td>
                    <td class="num">${l(W(_e.amount_idr))}</td>
                    <td><span class="badge ${_e.match_status==="unmatched"?"is-warn":"is-ok"}">${_e.match_status==="confirmed"?"Terkonfirmasi":_e.match_status==="auto_matched"?`Cocok (${_e.target_ref})`:"Perlu Tinjauan"}</span></td>
                    <td>${!ve&&_e.match_status!=="confirmed"?`<button type="button" class="btn" data-bank-confirm="${l(_e.id)}" data-bank-ref="${l(_e.target_ref||_e.reference||"MANUAL")}">Konfirmasi</button>`:`<span class="subline">${l(_e.matched_by||"-")}</span>`}</td>
                  </tr>`).join("");return`
                  ${ce}
                  ${Pe}
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Tanggal</th><th>Arah</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th><th>Status</th><th>Aksi</th></tr>
                      </thead>
                      <tbody>${ye||'<tr><td colspan="6">Belum ada baris mutasi bank diimpor untuk cakupan ini.</td></tr>'}</tbody>
                    </table>
                  </div>`})()}
    </article>

    ${(()=>{var ce,Pe;const ae=((ce=a.monInvoiceDrafts)==null?void 0:ce.drafts)??[];if(ae.length===0)return"";const le=((Pe=a.monInvoiceDrafts)==null?void 0:Pe.pending_count)??0,ve=!!(a.session&&a.session.scopes.some(ye=>ye.company_id===a.companyId&&(ye.entity_id===a.entityId||ye.entity_id==="*")&&ye.permissions.includes("approve")));return`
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
            ${ae.map(ye=>{const Aa=ye.status==="approved"?'<span class="badge is-ok">Disetujui</span>':ye.status==="rejected"?'<span class="badge is-danger">Ditolak</span>':'<span class="badge is-warn">Menunggu</span>',_e=ye.status==="pending_review"&&ve?`<div style="display:flex; gap:6px; flex-wrap:wrap;">
                         <button type="button" class="btn btn-primary" data-wa-draft-approve="${l(ye.id)}">Setujui</button>
                         <button type="button" class="btn" data-wa-draft-reject="${l(ye.id)}">Tolak</button>
                       </div>`:`<span class="subline">${l(ye.reviewed_by||"Selesai")}</span>`;return`
                  <tr>
                    <td>
                      <strong>${l(ye.invoice_number)}</strong>
                      <div class="subline">${l(ye.supplier_name)} (${l(ye.item_name)})</div>
                    </td>
                    <td>${l(ye.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(be(ye.due_date))}</td>
                    <td class="num">${l(W(ye.amount_idr))}</td>
                    <td>${Aa}</td>
                    <td>${_e}</td>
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
        ${qn(Z)}
      </div>
    </aside>
  `,bn({root:e,scopeKey:"monitoring",catalog:V,defaultKeys:J,activeKeys:G,onChangeSlots:t.onChangeKpiSlots}),(me=e.querySelector("#btn-mon-retry-inline"))==null||me.addEventListener("click",()=>void t.onReload()),(xe=e.querySelector("#btn-cf-monthly"))==null||xe.addEventListener("click",()=>void t.onChartModeChange("monthly")),(ke=e.querySelector("#btn-cf-weekly"))==null||ke.addEventListener("click",()=>void t.onChartModeChange("weekly")),(Ie=e.querySelector("#btn-cf-daily"))==null||Ie.addEventListener("click",()=>void t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(ae=>{ae.addEventListener("click",()=>{t.onSelectChartIdx(Number(ae.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(ae=>{ae.addEventListener("click",()=>{const le=ae.dataset.start||"2026-01-01",ve=ae.dataset.end||"2026-12-31";t.onDateRangeChange(le,ve)})}),(na=e.querySelector("#form-date-range"))==null||na.addEventListener("submit",ae=>{var ce,Pe;ae.preventDefault();const le=((ce=e.querySelector("#mon-start"))==null?void 0:ce.value)||"2026-01-01",ve=((Pe=e.querySelector("#mon-end"))==null?void 0:Pe.value)||"2026-12-31";if(le>ve){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(le,ve)}),(Tt=e.querySelector("#form-payables-filter"))==null||Tt.addEventListener("submit",ae=>{var ce,Pe;ae.preventDefault();const le=((ce=e.querySelector("#flt-pay-status"))==null?void 0:ce.value)??"all",ve=((Pe=e.querySelector("#flt-pay-search"))==null?void 0:Pe.value.trim())??"";t.onFilterPayables(le,ve)}),(Ct=e.querySelector("#btn-reset-payables"))==null||Ct.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(ae=>{ae.addEventListener("click",()=>{const le=ae.dataset.invId;le&&t.onSelectInvoice(le)})}),(Mt=e.querySelector("#btn-close-mon-drawer"))==null||Mt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(Dt=e.querySelector("#mon-drawer-backdrop"))==null||Dt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),e.querySelectorAll("[data-wa-draft-approve]").forEach(ae=>{ae.addEventListener("click",()=>{const le=ae.dataset.waDraftApprove;le&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(le,"approve","Disetujui melalui Monitoring Harian.")})}),e.querySelectorAll("[data-wa-draft-reject]").forEach(ae=>{ae.addEventListener("click",()=>{const le=ae.dataset.waDraftReject;le&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(le,"reject","Ditolak oleh operator keuangan.")})}),e.querySelectorAll("[data-mon-ops-tab]").forEach(ae=>{ae.addEventListener("click",()=>{const le=ae.dataset.monOpsTab;le&&t.onSelectMonOpsTab&&t.onSelectMonOpsTab(le)})}),(Rt=e.querySelector("#form-bank-import"))==null||Rt.addEventListener("submit",ae=>{var ce,Pe;ae.preventDefault();const le=((ce=e.querySelector("#sel-bank-fmt"))==null?void 0:ce.value)??"auto",ve=((Pe=e.querySelector("#txt-bank-statement"))==null?void 0:Pe.value.trim())??"";ve&&t.onImportBankStatement&&t.onImportBankStatement(ve,le)}),e.querySelectorAll("[data-bank-confirm]").forEach(ae=>{ae.addEventListener("click",()=>{const le=ae.dataset.bankConfirm,ve=ae.dataset.bankRef||"MANUAL";le&&t.onConfirmBankMatch&&t.onConfirmBankMatch(le,"confirmed",ve)})}),At(e)}function Cs(e,a,t){var k,P,S,E,b,L,f;if(a.workLoading&&!a.workspace){e.innerHTML=Ge(4,"Memuat Simulasi What-If dan menyiapkan dasar aktual terbaru.");return}if(a.workError&&!a.workspace){e.innerHTML=`
      <article class="card">
        <div class="state-box" role="alert">
          <p>${l(a.workError)}</p>
          ${t.onReloadWorkspace?'<button type="button" class="btn btn-primary" id="btn-sim-retry">Coba Muat Ulang</button>':""}
        </div>
      </article>
    `,(k=e.querySelector("#btn-sim-retry"))==null||k.addEventListener("click",()=>{var y;(y=t.onReloadWorkspace)==null||y.call(t)});return}const n=a.workspace;if(!n){e.innerHTML=`
      <article class="card">
        <div class="state-box">
          <p>Data dasar periode aktif belum dimuat untuk menjalankan Simulasi What-If.</p>
          ${t.onReloadWorkspace?'<button type="button" class="btn btn-primary" id="btn-sim-retry">Muat Data Dasar</button>':""}
        </div>
      </article>
    `,(P=e.querySelector("#btn-sim-retry"))==null||P.addEventListener("click",()=>{var y;(y=t.onReloadWorkspace)==null||y.call(t)});return}const s=!!((S=a.session)!=null&&S.is_demo),r=a.simLoading||s,o=s?'<div class="feedback-banner is-info" role="status">Mode Demo baca-saja: perhitungan simulasi interaktif memerlukan akun operator.</div>':"",d=n.report.simulation_inputs,c=(d==null?void 0:d.kind)==="portfolio",m=((E=a.draft)==null?void 0:E.simulation)??{},p=(b=d==null?void 0:d.scopes)!=null&&b.length?d.scopes:[a.period],h=String(m.scope??(d==null?void 0:d.default_scope)??p[0]),w=c?(()=>{var _;const y=d,A=String(m.talangan_idr??"0"),x=Number(m.omzet_top_pct??-5),j=Number(m.efisiensi_opex_pct??3),T=Number(m.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${y.recipient?`Penerima talangan: <strong>${l(y.recipient)}</strong> | `:""}
            ${(_=y.contributors)!=null&&_.length?`Kontributor omzet utama: <strong>${l(y.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${p.map(U=>`<option value="${l(U)}" ${U===h?"selected":""}>${l(U)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${l(A)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${x}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${j}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${T}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-portfolio" ${r?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const y=Number(m.harga_pct??0),A=Number(m.volume_pct??0),x=Number(m.hpp_pct??0),j=Number(m.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${p.map(T=>`<option value="${l(T)}" ${T===h?"selected":""}>${l(T)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${y}">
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
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${j}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-unit" ${r?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),u=a.simResult;let v='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(u){const y=(u.projection_scopes??[]).map(T=>`<th scope="col" class="num">${l(T)}</th>`).join(""),A=u.rows.some(T=>!!T.status),x=u.rows.map(T=>{const _=Je(T),U=re(T.delta,!0,_),D=re(T.delta_pct,!0,_),C=T.delta_pct_unit??"%",q=(u.projection_scopes??[]).map((J,V)=>{var G;return`<td class="num">${l(ue(((G=T.projections)==null?void 0:G[V])??null,T.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${l(T.label)}</th>
            <td class="num">${l(ue(T.baseline,T.unit))}</td>
            <td class="num">${l(ue(T.adjusted,T.unit))}</td>
            <td class="num ${U}">${l(ue(T.delta,T.unit,!0))}</td>
            <td class="num ${D}">${l(ue(T.delta_pct??null,C,!0))}</td>
            ${q}
            ${A?`<td><span class="badge ${T.status==="AMAN"?"is-ok":"is-warn"}">${l(T.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let j="";if(u.sensitivity){const T=u.sensitivity;j=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${T.volume_pct.map(_=>`<th scope="col" class="num">Vol ${_>0?`+${_}`:_}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${T.harga_pct.map((_,U)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${_>0?`+${_}`:_}%</th>
                    ${(T.net_income_idr[U]??[]).map(D=>`<td class="num">${l(W(D))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(u.portfolio_sensitivity){const T=u.portfolio_sensitivity;j=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${T.efisiensi_opex_pct.map(_=>`<th scope="col" class="num">Opex -${_}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${T.omzet_top_pct.map((_,U)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${_>0?`+${_}`:_}%</th>
                    ${(T.net_income_idr[U]??[]).map(D=>`<td class="num">${l(W(D))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}v=`
      <div class="table-scroll">
        <table aria-label="${c?"Dampak simulasi portofolio":"Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${l(u.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${y}
              ${A?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${x}</tbody>
        </table>
      </div>
      ${j}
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
      ${a.simError?`<div class="feedback-banner is-error" role="alert">${l(a.simError)}</div>`:""}
      ${w}
      ${v}
    </article>
  `,c?(L=e.querySelector("#form-sim-portfolio"))==null||L.addEventListener("submit",y=>{var x,j,T,_,U;if(y.preventDefault(),r)return;const A={scope:((x=e.querySelector("#sim-scope"))==null?void 0:x.value)??h,talangan_idr:(((j=e.querySelector("#sim-talangan"))==null?void 0:j.value)??"0").trim()||"0",omzet_top_pct:Number(((T=e.querySelector("#sim-omzet-top"))==null?void 0:T.value)??0),efisiensi_opex_pct:Number(((_=e.querySelector("#sim-eff-opex"))==null?void 0:_.value)??0),lantai_hari:Number(((U=e.querySelector("#sim-lantai"))==null?void 0:U.value)??14)};t.onRunSimulation(A)}):(f=e.querySelector("#form-sim-unit"))==null||f.addEventListener("submit",y=>{var x,j,T,_,U;if(y.preventDefault(),r)return;const A={scope:((x=e.querySelector("#sim-scope"))==null?void 0:x.value)??h,harga_pct:Number(((j=e.querySelector("#sim-harga"))==null?void 0:j.value)??0),volume_pct:Number(((T=e.querySelector("#sim-volume"))==null?void 0:T.value)??0),hpp_pct:Number(((_=e.querySelector("#sim-hpp"))==null?void 0:_.value)??0),opex_pct:Number(((U=e.querySelector("#sim-opex"))==null?void 0:U.value)??0)};t.onRunSimulation(A)})}const Nn=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Ms=[2025,2026,2027,2028],zt='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',Ds='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',ht={base:"Dasar",upside:"Optimis",downside:"Konservatif"},Rs=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],Bs=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function Is(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?Rs:Bs}const Fs={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},google_sheets_live:{title:"Google Sheets Privat (Live)",desc:"Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account."},local_folder_sync:{title:"Folder Sinkronisasi Lokal",desc:"Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function ge(e){const a=F(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function kt(e){const a=F(e);return a===null?"0":String(Math.round(a/1e6))}function js(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function Qe(e,a){return ht[e]?ht[e]:a||e}function Hn(e,a,t){var k,P,S,E,b,L,f,y,A,x,j,T,_,U,D,C,q,J,V,G,ne,se,K,N,Q,$,R,Y;const n=e.scored_drivers??t,s=new Map((n??[]).map(ee=>[ee.key,ee])),r=(ee,te)=>{const Z=F(ee);return Z===null?te:Z},o=a.revenue_growth_pct??((k=s.get("revenue_growth_pct"))==null?void 0:k.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",d=a.variable_cost_ratio??e.drivers.variable_cost_ratio,c=d!=null?(r(d,.4)*100).toFixed(1):"40.0",m=a.cogs_ratio_pct??((P=s.get("cogs_ratio_pct"))==null?void 0:P.value)??e.drivers.cogs_ratio_pct??c,p=a.opex_change_pct??((S=s.get("opex_change_pct"))==null?void 0:S.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",h=r(a.ar_days??e.drivers.ar_days,18),w=r(a.ap_days??e.drivers.ap_days,24),u=String(Math.round(h-w)),v=a.working_capital_days??((E=s.get("working_capital_days"))==null?void 0:E.value)??e.drivers.working_capital_days??u;return[{key:"revenue_growth_pct",label:((b=s.get("revenue_growth_pct"))==null?void 0:b.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(r(o,0)).toFixed(1),min:((L=s.get("revenue_growth_pct"))==null?void 0:L.min)??-30,max:((f=s.get("revenue_growth_pct"))==null?void 0:f.max)??50,step:((y=s.get("revenue_growth_pct"))==null?void 0:y.step)??.5,impact_score:((A=s.get("revenue_growth_pct"))==null?void 0:A.impact_score)??35,rationale:((x=s.get("revenue_growth_pct"))==null?void 0:x.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((j=s.get("cogs_ratio_pct"))==null?void 0:j.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(r(m,40)).toFixed(1),min:((T=s.get("cogs_ratio_pct"))==null?void 0:T.min)??10,max:((_=s.get("cogs_ratio_pct"))==null?void 0:_.max)??85,step:((U=s.get("cogs_ratio_pct"))==null?void 0:U.step)??.5,impact_score:((D=s.get("cogs_ratio_pct"))==null?void 0:D.impact_score)??25,rationale:((C=s.get("cogs_ratio_pct"))==null?void 0:C.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((q=s.get("opex_change_pct"))==null?void 0:q.label)??"Perubahan Beban Operasional",unit:"%",value:Number(r(p,2)).toFixed(1),min:((J=s.get("opex_change_pct"))==null?void 0:J.min)??-20,max:((V=s.get("opex_change_pct"))==null?void 0:V.max)??30,step:((G=s.get("opex_change_pct"))==null?void 0:G.step)??.5,impact_score:((ne=s.get("opex_change_pct"))==null?void 0:ne.impact_score)??20,rationale:((se=s.get("opex_change_pct"))==null?void 0:se.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((K=s.get("working_capital_days"))==null?void 0:K.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(r(v,-6))),min:((N=s.get("working_capital_days"))==null?void 0:N.min)??-30,max:((Q=s.get("working_capital_days"))==null?void 0:Q.max)??60,step:(($=s.get("working_capital_days"))==null?void 0:$.step)??1,impact_score:((R=s.get("working_capital_days"))==null?void 0:R.impact_score)??20,rationale:((Y=s.get("working_capital_days"))==null?void 0:Y.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function Ks(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),s=u=>n.reduce((v,k)=>v+(F(u(k))??0),0).toFixed(2),r=n.some(u=>F(u.budget_revenue_idr)!==null),o=s(u=>u.revenue_idr),d=s(u=>u.net_income_idr),c=r?s(u=>u.budget_revenue_idr):null,m=r?s(u=>u.budget_net_income_idr):null,p=c!==null?((F(o)??0)-(F(c)??0)).toFixed(2):null,h=m!==null?((F(d)??0)-(F(m)??0)).toFixed(2):null,w=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(u=>u.period_id),is_locked_actual:n.length>0&&n.every(u=>u.is_locked_actual),revenue_idr:o,cogs_idr:s(u=>u.cogs_idr),gross_profit_idr:s(u=>u.gross_profit_idr),opex_idr:s(u=>u.opex_idr),ebitda_idr:s(u=>u.ebitda_idr),tax_idr:s(u=>u.tax_idr),net_income_idr:d,ending_cash_idr:(w==null?void 0:w.ending_cash_idr)??"0.00",budget_revenue_idr:c,budget_net_income_idr:m,variance_revenue_idr:p,variance_net_income_idr:h})}return a}function Os(e,a){var j,T;if(!e.length)return"";const t=720,n=242,s=58,r=16,o=28,d=34,c=t-s-r,m=n-o-d,p=c/e.length,h=e.map(_=>(F(_.revenue_idr)??0)/1e6),w=e.map(_=>(F(_.ending_cash_idr)??0)/1e6),u=(F((j=e[e.length-1])==null?void 0:j.cash_floor_14d_idr)??0)/1e6,v=Math.max(...h,...w,u,50)*1.18,k=_=>o+m-Math.max(0,_)/v*m,P=o+m,S=a?0:e.filter(_=>_.is_locked_actual).length,E=s+S*p;let b=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;b+=`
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
  `,S>0&&(b+=`<rect x="${s}" y="${o}" width="${(E-s).toFixed(1)}" height="${m}" fill="#F2F4FB" rx="4"/>`,b+=`<text x="${(s+(E-s)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),S<e.length&&(b+=`<rect x="${E.toFixed(1)}" y="${o}" width="${(t-r-E).toFixed(1)}" height="${m}" fill="#F8FAFF" rx="4"/>`,b+=`<text x="${(E+(t-r-E)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const _ of[0,.5,1]){const U=v*_,D=k(U);b+=`<line x1="${s}" y1="${D.toFixed(1)}" x2="${t-r}" y2="${D.toFixed(1)}" stroke="#E4E8F2"/>`,b+=`<text x="${s-8}" y="${(D+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(U)} jt</text>`}S>0&&S<e.length&&(b+=`<line x1="${E.toFixed(1)}" y1="${o}" x2="${E.toFixed(1)}" y2="${P}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const L=s+.5*p,f=s+(e.length-.5)*p,y=w.map((_,U)=>`${U===0?"M":"L"}${(s+(U+.5)*p).toFixed(1)} ${k(_).toFixed(1)}`).join(" "),A=`${y} L${f.toFixed(1)} ${P.toFixed(1)} L${L.toFixed(1)} ${P.toFixed(1)} Z`;if(b+=`<path d="${A}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,b+=`<line class="vf-crosshair" x1="${L.toFixed(1)}" y1="${o}" x2="${L.toFixed(1)}" y2="${P}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,u>0){const _=k(u);b+=`<line x1="${s}" y1="${_.toFixed(1)}" x2="${t-r}" y2="${_.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}b+=`<path d="${y}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const x=Math.min(28,p*.54);return e.forEach((_,U)=>{const D=s+(U+.5)*p,C=s+U*p,q=k(h[U]),J=Math.max(3,P-q),V=k(w[U]),G=!a&&_.is_locked_actual,ne=Nn[(_.month_no-1)%12]??_.period_id.slice(5),se=_.period_id.slice(0,4),K=F(_.cash_buffer_idr)??0,N=Ea({title:`${ne} ${se}`,badge:G?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:G?"ok":"accent",rows:[{label:"Pendapatan",value:W(_.revenue_idr),dot:G?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:W(_.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:W(_.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:W(_.cash_buffer_idr,!0),tone:K>=0?"pos":"neg"}]});b+=`<g class="vf-chart-col" data-chart-slot="${U}" data-cx="${D.toFixed(1)}" data-vf-tip="${N}" tabindex="0">`,b+=`<rect class="vf-hit-zone" x="${C.toFixed(1)}" y="${o}" width="${p.toFixed(1)}" height="${m}" fill="transparent"/>`,b+=`<rect class="vf-chart-bar" x="${(D-x/2).toFixed(1)}" y="${q.toFixed(1)}" width="${x.toFixed(1)}" height="${J.toFixed(1)}" rx="4" fill="url(#${G?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,b+=`<circle class="vf-dot-halo" cx="${D.toFixed(1)}" cy="${V.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,b+=`<circle class="vf-dot-core" cx="${D.toFixed(1)}" cy="${V.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,b+=`<text x="${D.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${G?"500":"700"}" fill="#1C1B29">${l(ne)}</text>`,b+="</g>"}),b+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${l(W(((T=e[e.length-1])==null?void 0:T.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${b}</div></div>
  `}function Us(e,a,t){const n=a.summary,s=F(n.annual_revenue_idr),r=F(n.annual_net_income_idr),o=F(n.ending_cash_idr),d=F(n.cash_floor_14d_idr),c=F(n.annual_ebitda_idr),m=F(t.summary.annual_revenue_idr),p=F(t.summary.annual_net_income_idr),h=a.scenario_key==="base",w=!h&&s!==null&&m&&Math.abs(m)>.01?(s-m)/Math.abs(m)*100:null,u=!h&&r!==null&&p&&Math.abs(p)>.01?(r-p)/Math.abs(p)*100:null,v=o!==null&&d!==null&&d>0?(o-d)/d*100:null,k=c!==null&&s&&Math.abs(s)>.01?c/Math.abs(s)*100:null,P=F(n.budget_revenue_idr)??(a.months.some(x=>F(x.budget_revenue_idr)!==null)?a.months.reduce((x,j)=>x+(F(j.budget_revenue_idr)??0),0):null),S=F(n.fvb_revenue_pct)??(s!==null&&P!==null&&Math.abs(P)>.01?(s-P)/Math.abs(P)*100:null),E=js(n.cash_status),b=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${Qe(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${Qe(a.scenario_key,a.scenario_name)})`,L=e.planMode==="forecast"&&S!==null?`Prakiraan vs Anggaran (FvB) <span class="${re(S,!0)}">${l(oe(S,!0))}</span>`:!h&&w!==null?`Selisih vs Skenario Dasar <span class="${re(w,!0)}">${l(oe(w,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,f=!h&&u!==null?`Selisih vs Dasar <span class="${re(u,!0)}">${l(oe(u,!0))}</span>`:`Margin bersih ${l(oe(n.net_margin_pct))}`,y=v===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${re(v,!0)}">${l(oe(v,!0))}</span> ${v>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,A=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:S===null?"Belum Ada Anggaran":S>=0?"Di Atas Target":"Di Bawah Target",badgeCls:S===null?"":S>=0?"is-ok":"is-warn",val:S===null?"n.a.":oe(S,!0),valCls:re(S,!0),foot:S===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:W(n.annual_ebitda_idr),valCls:"",foot:`${l(oe(k))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${l(b)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${l(W(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${L}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${l(oe(n.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${f}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(W(n.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${e.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${E.cls}">${l(E.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${y}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(W(n.ending_cash_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">${l(A.title)}</span>
              <span class="badge kpi-compact-badge ${A.badgeCls}">${l(A.badge)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${A.foot}</div>
          </div>
          <div class="kpi-num kpi-compact-val ${A.valCls}">${l(A.val)}</div>
        </div>
      </div>
    </div>
  `}function qs(e,a,t,n){const s=e.planMode==="budget",r=e.planMode==="forecast"&&e.planCadence==="quarterly",o=t&&!n&&!r,d=!!e.planCollapsedGroups.rev,c=!!e.planCollapsedGroups.cost;if(r){const b=Ks(a),L=F(a.summary.annual_revenue_idr),f=b.some(_=>F(_.budget_revenue_idr)!==null)?b.reduce((_,U)=>_+(F(U.budget_revenue_idr)??0),0):null,y=L!==null&&f!==null&&Math.abs(f)>.01?(L-f)/Math.abs(f)*100:null,A=F(a.summary.annual_net_income_idr),x=b.some(_=>F(_.budget_net_income_idr)!==null)?b.reduce((_,U)=>_+(F(U.budget_net_income_idr)??0),0):null,j=A!==null&&x!==null&&Math.abs(x)>.01?(A-x)/Math.abs(x)*100:null,T=[{label:"Pendapatan Usaha",values:b.map(_=>ge(_.revenue_idr)),total:ge(a.summary.annual_revenue_idr),fvbPct:y,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:b.map(_=>ge(_.cogs_idr)),total:ge(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:b.map(_=>ge(_.gross_profit_idr)),total:ge(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:b.map(_=>ge(_.opex_idr)),total:ge(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:b.map(_=>ge(_.ebitda_idr)),total:ge(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:b.map(_=>ge(_.tax_idr)),total:ge(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:b.map(_=>ge(_.net_income_idr)),total:ge(a.summary.annual_net_income_idr),fvbPct:j,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:b.map(_=>ge(_.ending_cash_idr)),total:ge(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${b.map(_=>`<th scope="col" class="num ${_.is_locked_actual?"col-locked":"col-edit"}">${_.is_locked_actual?`${zt} `:""}${l(_.label??_.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${T.map(_=>`
              <tr class="${_.cls??""}">
                <th scope="row" class="sticky-col">${l(_.label)}</th>
                ${_.values.map((U,D)=>{var C;return`<td class="num ${(C=b[D])!=null&&C.is_locked_actual?"col-locked":""}">${l(U)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${l(_.total)}</td>
                <td class="num ${re(_.fvbPct,!0,_.higherBetter??!0)}">${l(oe(_.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const m=a.months,p=!s&&m.some(b=>F(b.budget_revenue_idr)!==null),h=p?m.reduce((b,L)=>b+(F(L.budget_revenue_idr)??0),0):null,w=F(a.summary.annual_revenue_idr),u=w!==null&&h!==null&&Math.abs(h)>.01?(w-h)/Math.abs(h)*100:null,v=p?m.reduce((b,L)=>b+(F(L.budget_net_income_idr)??0),0):null,k=F(a.summary.annual_net_income_idr),P=k!==null&&v!==null&&Math.abs(v)>.01?(k-v)/Math.abs(v)*100:null,S=(b,L,f,y,A,x)=>{const j=m.map(T=>{var q;const _=!s&&T.is_locked_actual,U=(q=e.planDraftOverrides[T.period_id])==null?void 0:q[L],D=U??f(T);return _||!o?`<td class="num ${_?"col-locked":""}">${l(ge(D))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${U!=null?"is-modified":""}"
              value="${l(kt(D))}"
              step="1"
              data-plan-period="${l(T.period_id)}"
              data-plan-field="${l(L)}"
              aria-label="${l(`${b} ${T.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${x?"is-child-hidden":""}" data-plan-child="${l(A)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${l(b)}</th>
        ${j}
        <td class="num" style="font-weight:700;">${l(ge(y))}</td>
        ${s?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},E=(b,L,f,y,A,x)=>{const j=x?`<button type="button" class="plan-row-toggle" data-plan-group="${l(x)}" aria-expanded="${!e.planCollapsedGroups[x]}">${Ds}<span>${l(b)}</span></button>`:l(b),T=m.map(U=>`<td class="num ${!s&&U.is_locked_actual?"col-locked":""}">${l(ge(L(U)))}</td>`).join(""),_=s?"":`<td class="num ${re(y,!0,!0)}">${l(oe(y,!0))}</td>`;return`
      <tr class="${A}">
        <th scope="row" class="sticky-col">${j}</th>
        ${T}
        <td class="num">${l(ge(f))}</td>
        ${_}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${m.map(b=>{const L=!s&&b.is_locked_actual,f=Nn[(b.month_no-1)%12]??b.period_id.slice(5),y=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${L?"col-locked":"col-edit"}">${L?`${zt} `:""}${l(f)} '${y}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${s?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${E("Pendapatan Usaha",b=>b.revenue_idr,a.summary.annual_revenue_idr,u,"is-group-row","rev")}
          ${S("Pendapatan Utama Unit","revenue_idr",b=>b.revenue_idr,a.summary.annual_revenue_idr,"rev",d)}
          ${E("HPP dan Beban Operasional",b=>((F(b.cogs_idr)??0)+(F(b.opex_idr)??0)).toFixed(2),((F(a.summary.annual_cogs_idr)??0)+(F(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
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
  `}function Ns(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const s=n.zbb_packages??[],r=s.reduce((o,d)=>o+(F(d.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${l(W(r.toFixed(2)))}/bln</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Isi alokasi bulanan (Rp juta) dan alasan pengajuan untuk setiap pos agar total beban operasional terhitung otomatis.</p>
        <div class="plan-zbb-list">
          ${s.map(o=>`
            <div class="plan-zbb-card" data-zbb-pkg="${l(o.key)}">
              <div class="plan-driver-head">
                <label class="plan-driver-lbl" for="zbb-amt-${l(o.key)}">${l(o.label)}</label>
                <span class="badge">${l(o.coa_code)}</span>
              </div>
              <div class="plan-zbb-row">
                <input
                  id="zbb-amt-${l(o.key)}"
                  type="number"
                  min="0"
                  step="1"
                  class="plan-driver-num"
                  style="width:104px;"
                  value="${l(kt(o.monthly_idr))}"
                  data-zbb-amt="${l(o.key)}"
                  aria-label="Nominal bulanan ${l(o.label)} dalam Rp juta"
                  ${t?"disabled":""}
                >
                <span class="plan-driver-unit">Rp jt/bln</span>
              </div>
              <input
                type="text"
                class="plan-zbb-just"
                maxlength="180"
                value="${l(o.justification)}"
                placeholder="Alasan pengajuan pos ini"
                data-zbb-just="${l(o.key)}"
                aria-label="Alasan ${l(o.label)}"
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
            value="${l(kt(n.flexible.fixed_opex_monthly_idr))}"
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
            value="${l(n.flexible.variable_opex_pct)}"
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
            value="${l(n.incremental.revenue_uplift_pct)}"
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
            value="${l(n.incremental.opex_inflation_pct)}"
            data-inc-field="opex_inflation_pct"
            ${t?"disabled":""}
          >
        </div>
      </div>
    `:""}function Hs(e,a,t,n){var d;const s=Hn(a,e.planDraftDrivers,(d=e.planData)==null?void 0:d.scored_drivers),r=!t||n||e.planSaving;return`
    ${Ns(e,e.planDraftMethod,r)}
    <p class="subline" style="margin-bottom:10px;">Empat indikator pemicu utama berbasis skor dampak (total skor 100) untuk menghitung ulang proyeksi secara proporsional.</p>
    <div class="plan-driver-list">
      ${s.map(c=>`
        <div class="plan-driver-card" data-scored-driver="${l(c.key)}">
          <div class="plan-driver-head">
            <label class="plan-driver-lbl" for="drv-inp-${l(c.key)}">${l(c.label)}</label>
            <span class="badge is-accent">Skor ${c.impact_score}</span>
          </div>
          <div class="plan-driver-controls">
            <input
              type="range"
              class="plan-driver-range"
              min="${c.min??-30}"
              max="${c.max??50}"
              step="${c.step??.5}"
              value="${l(c.value)}"
              data-plan-drv="${l(c.key)}"
              aria-label="${l(c.label)}"
              ${r?"disabled":""}
            >
            <div class="plan-driver-num-wrap">
              <input
                id="drv-inp-${l(c.key)}"
                type="number"
                class="plan-driver-num"
                min="${c.min??-30}"
                max="${c.max??50}"
                step="${c.step??.5}"
                value="${l(c.value)}"
                data-plan-drv="${l(c.key)}"
                ${r?"disabled":""}
              >
              <span class="plan-driver-unit">${l(c.unit)}</span>
            </div>
          </div>
          <p class="plan-driver-why">${l(c.rationale)}</p>
        </div>
      `).join("")}
    </div>
    ${!n&&t?`<div style="margin-top:12px; display:flex; gap:8px;">
            <button type="button" class="btn btn-primary" id="btn-save-plan-drivers" style="width:100%;" ${e.planSaving?"disabled":""}>
              ${e.planSaving?"Menyimpan...":"Simpan dan Hitung Ulang"}
            </button>
          </div>`:""}
  `}function Gs(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return Ge(4,"Memuat status sumber data aktual...");const s=e.planSourceData,r=(s==null?void 0:s.active_source.source_type)??"dummy_seeded",o=["dummy_seeded","spreadsheet_upload","google_sheets_live","local_folder_sync","accurate_online","mekari_jurnal"],d=e.planUploadPreview,c=e.planErpResult,m=e.planLiveSyncResult,p=(s==null?void 0:s.active_source.metadata)??{},h=s==null?void 0:s.active_source.live_credentials,w=o.map(f=>{const y=Fs[f],A=s==null?void 0:s.available_connectors.find(T=>T.source_type===f),x=r===f,j=(A==null?void 0:A.connection_status)==="active"?"Aktif":(A==null?void 0:A.connection_status)==="configured"?"Siap":(A==null?void 0:A.connection_status)==="pending_oauth"?"Perlu Token":x?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${x?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${l(y.title)}</strong>
            <span class="badge ${(A==null?void 0:A.connection_status)==="active"||x?"is-ok":"is-warn"}">${l(j)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${l(y.desc)}</p>
          <button
            type="button"
            class="btn ${x?"btn-primary":""}"
            style="width:100%;"
            data-src-mode="${f}"
            ${!a||n||x?"disabled":""}
          >
            ${x?"Sumber Aktif":"Aktifkan Mode Ini"}
          </button>
        </div>
      `}).join(""),u=!n&&a?`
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
                <p class="subline"><strong>${l(d.filename)}</strong>: ${d.valid_row_count} baris valid, ${d.unmapped_row_count} belum terpetakan, ${d.error_row_count} galat.</p>
                ${d.valid_preview.length>0?`<div class="table-scroll" style="margin-top:6px;">
                        <table>
                          <thead><tr><th>Akun Lokal</th><th>Kode Grup</th><th class="num">Nominal</th></tr></thead>
                          <tbody>
                            ${d.valid_preview.slice(0,6).map(f=>`<tr><td>${l(String(f.local_account_name??f.local_account_code??""))}</td><td>${l(String(f.group_account_code??""))}</td><td class="num">${l(W(String(f.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&d.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${l(d.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",v=(s==null?void 0:s.oauth_connections)??{},k=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${["accurate_online","mekari_jurnal"].map(f=>{const y=v[f],A=f==="accurate_online"?"Accurate Online":"Mekari Jurnal",x=y!=null&&y.connected?`<span class="badge is-ok">${y.mode==="sandbox"?"Sandbox Aktif":"OAuth Aktif"}</span>`:'<span class="badge">Belum Tersambung</span>';return`
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${A}</strong>
                  ${x}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${y!=null&&y.connected?`<button type="button" class="btn btn-primary" data-erp-check="${f}" style="flex:1;">Tarik Neraca Saldo</button>
                         <button type="button" class="btn" data-erp-disconnect="${f}">Putuskan</button>`:`<button type="button" class="btn btn-soft" data-erp-sandbox="${f}" style="flex:1;">Aktifkan Mode Sandbox</button>
                         <button type="button" class="btn" data-erp-check="${f}">Uji Koneksi</button>`}
                </div>
              </div>`}).join("")}
        ${c?`<p class="subline" style="margin-top:8px;"><strong>${l(c.provider??c.source_type)} (${l(c.connection_status)}):</strong> ${l(c.message)}</p>`:""}
      </div>
    `:"",P=s&&s.coa_mappings.length>0?`<div class="plan-source-subbox">
          <h3>Pemetaan COA Aktif (${s.coa_mappings.length} akun)</h3>
          <div class="table-scroll" style="margin-top:6px; max-height:170px; overflow-y:auto;">
            <table>
              <thead><tr><th>Akun Lokal</th><th>Kode GRP</th></tr></thead>
              <tbody>
                ${s.coa_mappings.slice(0,8).map(f=>`<tr><td>${l(f.local_account_code)} ${l(f.local_account_name)}</td><td><strong>${l(f.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"",S=e.planLiveSyncBusy,E=String(p.data_kind??"daily_cash")==="trial_balance"?"trial_balance":"daily_cash",b=!n&&a&&r==="google_sheets_live"?`
      <div class="plan-source-subbox">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <h3 style="margin:0;">Konfigurasi Google Sheets Privat</h3>
          <span class="badge ${h!=null&&h.has_credentials?"is-ok":"is-warn"}">
            ${h!=null&&h.has_credentials?"Kredensial Tersimpan":"Belum Ada Kredensial"}
          </span>
        </div>
        ${h!=null&&h.client_email?`<p class="subline" style="margin:0 0 8px;">Bagikan izin Viewer spreadsheet ke: <strong>${l(h.client_email)}</strong></p>`:'<p class="subline" style="margin:0 0 8px;">Tempel JSON Service Account Google Cloud atau atur env VERIFAT_GSHEETS_SA_JSON_PATH di server.</p>'}
        <form id="form-live-gsheets" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-gsheets-url">Tautan atau ID Google Sheets</label>
            <input id="inp-gsheets-url" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." value="${l(String(p.spreadsheet_url??p.spreadsheet_id??""))}" ${S?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-range">Rentang Tab</label>
            <input id="inp-gsheets-range" type="text" placeholder="KasHarian!A1:F500" value="${l(String(p.sheet_range??"KasHarian!A1:F500"))}" ${S?"disabled":""}>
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
        ${m&&m.source_type==="google_sheets_live"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(m.status)}):</strong> ${l(m.message)}</p>`:""}
      </div>
    `:"",L=!n&&a&&r==="local_folder_sync"?`
      <div class="plan-source-subbox">
        <h3>Konfigurasi Folder Sinkronisasi Lokal</h3>
        <p class="subline" style="margin:0 0 8px;">Arahkan ke subfolder relatif di dalam akar izin server (bawaan state/sync_inbox atau env VERIFAT_ALLOWED_SYNC_ROOTS).</p>
        <form id="form-live-local" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-local-folder">Jalur Folder atau Berkas (.csv / .xlsx)</label>
            <input id="inp-local-folder" type="text" placeholder="bu_01_fnb" value="${l(String(p.folder_path??e.entityId))}" ${S?"disabled":""}>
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
        ${m&&m.source_type==="local_folder_sync"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(m.status)}):</strong> ${l(m.message)}</p>`:""}
      </div>
    `:"";return`
    ${n?'<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>':""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${w}
      ${b}
      ${L}
      ${u}
      ${k}
      ${P}
    </div>
  `}function Wt(e){const a=e.planSubView==="whatif",t=!a&&e.planMode==="budget",n=!a&&e.planMode==="forecast";return`
    <div class="seg-scroll-rail plan-mode-tabs-rail">
      <div class="seg-group" role="tablist" aria-label="Pilih mode perencanaan">
        <button type="button" role="tab" class="seg-btn" id="tab-plan-budget" data-plan-subview="budget" aria-selected="${t}">Anggaran (Budget)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-forecast" data-plan-subview="forecast" aria-selected="${n}">Prakiraan (Forecast)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-whatif" data-plan-subview="whatif" aria-selected="${a}">Simulasi What-If</button>
      </div>
    </div>
  `}function Vt(e,a){e.querySelectorAll("[data-plan-subview]").forEach(t=>{t.addEventListener("click",()=>{const n=t.dataset.planSubview;n&&a.onSelectSubView(n)})})}function zs(e,a,t){var y,A,x,j,T,_,U,D,C,q,J,V,G,ne,se,K,N,Q,$,R,Y,ee,te,Z;if(a.planSubView==="whatif"){const M=((A=(y=a.session)==null?void 0:y.scopes.find(O=>O.company_id===a.companyId&&O.entity_id===a.entityId))==null?void 0:A.entity_name)??a.entityId;e.innerHTML=`
      <div class="tonal-card">
        <div class="plan-top-toolbar">
          ${Wt(a)}
          <div class="plan-top-actions">
            <span class="badge is-sim">Cakupan: ${l(M)} | ${l(a.period)}</span>
            ${t.onReloadWorkspace?'<button type="button" class="btn" id="btn-plan-whatif-reload">Muat Ulang Data</button>':""}
          </div>
        </div>
      </div>
      <div id="plan-whatif-slot"></div>
    `,Vt(e,t),(x=e.querySelector("#btn-plan-whatif-reload"))==null||x.addEventListener("click",()=>{var O;(O=t.onReloadWorkspace)==null||O.call(t)});const I=e.querySelector("#plan-whatif-slot");I&&Cs(I,a,t);return}if(a.planLoading&&!a.planData){e.innerHTML=Ii();return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(j=e.querySelector("#btn-plan-retry"))==null||j.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,(T=e.querySelector("#btn-plan-reload"))==null||T.addEventListener("click",()=>void t.onReload());return}const s=Be(a,"edit"),r=Be(a,"approve"),o=n.is_group,d=a.planMode==="budget",c=n.scenarios.find(M=>M.scenario_key===a.planScenarioKey)??n.scenarios[0],m=n.scenarios.find(M=>M.scenario_key==="base")??c,p=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:Ms,h=Array.from({length:12},(M,I)=>{const O=String(I+1).padStart(2,"0");return`${a.planFiscalYear}-${O}`}),w=n.versions.find(M=>M.basis_type==="budget"),u=n.versions.find(M=>M.basis_type==="forecast"),v=d?w?`Anggaran Resmi V${w.version_no} (${Qe(w.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:u?`Prakiraan Resmi V${u.version_no} (${Qe(u.scenario_key)})`:"Belum Ada Prakiraan Resmi",k=a.planDockTab==="drivers"?Hs(a,c,s,o):Gs(a,s,r,o),P=Is(a),S=P.find(M=>M.key===a.planDraftMethod)??P[0],E=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",b=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",L=d?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",f=d?`Menetapkan skenario ${Qe(c.scenario_key,c.scenario_name)} dengan metode ${S.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${Qe(c.scenario_key,c.scenario_name)} dengan metode ${S.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
    ${a.planError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.planError)}</span></div>`:""}
    ${o?'<div class="feedback-banner is-info">Tampilan Konsolidasi Grup menampilkan agregasi 3 unit bisnis secara baca saja. Pilih salah satu unit bisnis di menu entitas untuk menyunting draf atau menetapkan versi resmi.</div>':""}

    <div class="tonal-card">
      <div class="plan-top-toolbar">
        ${Wt(a)}

        <div class="plan-mode-controls">
          ${d?`<div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-year" style="margin:0;">Tahun Fiskal</label>
                  <select id="sel-plan-year">
                    ${p.map(M=>`<option value="${M}" ${M===a.planFiscalYear?"selected":""}>FY ${M}</option>`).join("")}
                  </select>
                </div>`:`<div class="seg-group" role="group" aria-label="Ritme prakiraan">
                  <button type="button" class="seg-btn" data-plan-cadence="monthly" aria-pressed="${a.planCadence==="monthly"}">Bulanan</button>
                  <button type="button" class="seg-btn" data-plan-cadence="quarterly" aria-pressed="${a.planCadence==="quarterly"}">Triwulanan</button>
                </div>
                <div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-cutoff" style="margin:0;">Batas Aktual</label>
                  <select id="sel-plan-cutoff">
                    ${h.map(M=>`<option value="${M}" ${M===a.planCutoffPeriod?"selected":""}>${M}</option>`).join("")}
                  </select>
                </div>`}
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${["base","upside","downside"].map(M=>`<button type="button" class="seg-btn" data-plan-scen="${M}" aria-pressed="${a.planScenarioKey===M}">${l(ht[M])}</button>`).join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${a.planDockOpen}">
            ${a.planDockOpen?"Tutup Panel":"4 Pendorong & Sumber Data"}
          </button>
          ${!o&&r?`<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${a.planSaving?"disabled":""}>${l(L)}</button>`:""}
        </div>
      </div>
    </div>

    ${Us(a,c,m)}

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
              <span class="badge is-accent" id="badge-plan-method-active">${l(S.label)} (Skor ${S.score})</span>
              <span class="badge">${l(v)}</span>
              ${a.planDirty?'<span class="badge is-warn">Belum tersimpan</span>':""}
            </div>
          </div>

          ${!o&&s&&!(a.planMode==="forecast"&&a.planCadence==="quarterly")?`<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${d?"Metode Anggaran":"Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${P.map(M=>`<option value="${l(M.key)}" ${M.key===S.key?"selected":""}>${l(M.label)} (Skor ${M.score}${M.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${E?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${l(b)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${l(S.summary)}</p>
                </div>`:""}

          ${qs(a,c,s,o)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${l(Qe(c.scenario_key,c.scenario_name))}</span>
          </div>
          ${Os(c.months,d)}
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
        <div id="plan-dock-body">${k}</div>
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
        <h2 id="plan-commit-title">${l(L)}</h2>
        <button type="button" class="btn" id="btn-close-plan-commit">Tutup</button>
      </div>
      <p class="subline" style="margin-bottom:12px;">${l(f)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${a.planFiscalYear}</span><strong>${l(W(c.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${l(W(c.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${l(oe(c.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${l(W(c.summary.ending_cash_idr))}</strong></div>
      </div>
      <form id="form-plan-commit" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="inp-commit-note">Catatan Penetapan (Opsional)</label>
          <input id="inp-commit-note" type="text" maxlength="240" placeholder="Contoh: Disetujui rapat tinjauan manajemen">
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn" id="btn-cancel-plan-commit">Batal</button>
          <button type="submit" class="btn btn-primary" id="btn-confirm-plan-commit" ${a.planSaving?"disabled":""}>
            ${a.planSaving?"Menetapkan...":l(L)}
          </button>
        </div>
      </form>
    </div>
  `,Vt(e,t),(_=e.querySelector("#sel-plan-year"))==null||_.addEventListener("change",M=>{const I=Number(M.target.value);I&&t.onSelectFiscalYear(I)}),(U=e.querySelector("#sel-plan-cutoff"))==null||U.addEventListener("change",M=>{const I=M.target.value;I&&t.onSelectCutoff(I)}),e.querySelectorAll("[data-plan-cadence]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.planCadence;I&&I!==a.planCadence&&t.onSelectCadence(I)})}),e.querySelectorAll("[data-plan-scen]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.planScen;I&&t.onSelectScenario(I)})}),(D=e.querySelector("#btn-toggle-plan-dock"))==null||D.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(C=e.querySelector("#btn-close-plan-dock"))==null||C.addEventListener("click",()=>{t.onToggleDock(!1)}),(q=e.querySelector("#plan-dock-backdrop"))==null||q.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.dockTab;I&&t.onSelectDockTab(I)})}),e.querySelectorAll("[data-plan-group]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.planGroup;I&&t.onToggleGroup(I)})}),e.querySelectorAll("[data-plan-drv]").forEach(M=>{M.addEventListener("input",()=>{const I=M.dataset.planDrv;I&&(e.querySelectorAll(`[data-plan-drv="${I}"]`).forEach(O=>{O!==M&&(O.value=M.value)}),t.onChangeDriver(I,M.value))})}),e.querySelectorAll("[data-plan-period]").forEach(M=>{M.addEventListener("change",()=>{const I=M.dataset.planPeriod,O=M.dataset.planField;I&&O&&t.onChangeCellOverride(I,O,M.value)})}),(J=e.querySelector("#sel-plan-method"))==null||J.addEventListener("change",M=>{const I=M.target.value;I&&t.onSelectMethod(I)}),(V=e.querySelector("#btn-apply-plan-method"))==null||V.addEventListener("click",()=>{var O,ie;const M=((O=e.querySelector("#sel-plan-method"))==null?void 0:O.value)??a.planDraftMethod,I=(ie=a.planDraftMethodConfig)==null?void 0:ie.incremental;t.onAutoFill(M,(I==null?void 0:I.revenue_uplift_pct)??"5.00",(I==null?void 0:I.opex_inflation_pct)??"2.00")}),(G=e.querySelector("#btn-open-method-params"))==null||G.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(M=>{M.addEventListener("input",()=>{var ie;const I=M.dataset.zbbAmt;if(!I)return;t.onChangeZbbPackage(I,"monthly_idr",M.value);const O=e.querySelector("#zbb-total-live");O&&((ie=a.planDraftMethodConfig)!=null&&ie.zbb_total_monthly_idr)&&(O.textContent=`${W(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(M=>{M.addEventListener("input",()=>{const I=M.dataset.zbbJust;I&&t.onChangeZbbPackage(I,"justification",M.value)})}),e.querySelectorAll("[data-flex-field]").forEach(M=>{M.addEventListener("input",()=>{const I=M.dataset.flexField;I&&t.onChangeFlexibleConfig(I,M.value)})}),e.querySelectorAll("[data-inc-field]").forEach(M=>{M.addEventListener("input",()=>{const I=M.dataset.incField;I&&t.onChangeIncrementalConfig(I,M.value)})}),(ne=e.querySelector("#btn-plan-save"))==null||ne.addEventListener("click",()=>void t.onSaveScenario()),(se=e.querySelector("#btn-save-plan-drivers"))==null||se.addEventListener("click",()=>void t.onSaveScenario()),(K=e.querySelector("#btn-open-plan-commit"))==null||K.addEventListener("click",()=>t.onToggleCommitModal(!0)),(N=e.querySelector("#btn-close-plan-commit"))==null||N.addEventListener("click",()=>t.onToggleCommitModal(!1)),(Q=e.querySelector("#btn-cancel-plan-commit"))==null||Q.addEventListener("click",()=>t.onToggleCommitModal(!1)),($=e.querySelector("#plan-commit-backdrop"))==null||$.addEventListener("click",()=>t.onToggleCommitModal(!1)),(R=e.querySelector("#form-plan-commit"))==null||R.addEventListener("submit",M=>{var ie;M.preventDefault();const I=((ie=e.querySelector("#inp-commit-note"))==null?void 0:ie.value.trim())??"",O=d?"budget":"forecast";t.onCommitVersion(O,I)}),e.querySelectorAll("[data-src-mode]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.srcMode;I&&t.onUpdateSourceMode(I)})}),(Y=e.querySelector("#form-live-gsheets"))==null||Y.addEventListener("submit",M=>{var me,xe,ke,Ie;M.preventDefault();const I=((me=e.querySelector("#inp-gsheets-url"))==null?void 0:me.value.trim())??"",O=((xe=e.querySelector("#inp-gsheets-range"))==null?void 0:xe.value.trim())||"KasHarian!A1:F500",ie=((ke=e.querySelector("#inp-gsheets-kind"))==null?void 0:ke.value)||"daily_cash",de=((Ie=e.querySelector("#inp-gsheets-sa"))==null?void 0:Ie.value.trim())||null;t.onUpdateSourceMode("google_sheets_live",{metadata:{spreadsheet_url:I,sheet_range:O,data_kind:ie},service_account_json:de})}),(ee=e.querySelector("#form-live-local"))==null||ee.addEventListener("submit",M=>{var ie,de;M.preventDefault();const I=((ie=e.querySelector("#inp-local-folder"))==null?void 0:ie.value.trim())??"",O=((de=e.querySelector("#inp-local-kind"))==null?void 0:de.value)||"daily_cash";t.onUpdateSourceMode("local_folder_sync",{metadata:{folder_path:I,data_kind:O}})}),e.querySelectorAll("[data-live-sync]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.liveSync,O=M.dataset.liveTest==="1";I&&t.onTriggerLiveSync&&t.onTriggerLiveSync(I,O)})}),(te=e.querySelector("#form-plan-upload"))==null||te.addEventListener("submit",M=>{var xe,ke;M.preventDefault();const I=e.querySelector("#inp-upload-file"),O=((xe=e.querySelector("#inp-upload-format"))==null?void 0:xe.value)??"auto",ie=(ke=I==null?void 0:I.files)==null?void 0:ke[0];if(!ie){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,O,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const de=/\.xlsx?$/i.test(ie.name),me=new FileReader;me.onload=()=>{if(de){const Ie=String(me.result??""),na=Ie.includes(",")?Ie.split(",")[1]:Ie;t.onUploadPreview(ie.name,O,a.planCutoffPeriod,null,na)}else t.onUploadPreview(ie.name,O,a.planCutoffPeriod,String(me.result??""),null)},de?me.readAsDataURL(ie):me.readAsText(ie)}),(Z=e.querySelector("#btn-commit-upload"))==null||Z.addEventListener("click",M=>{const I=M.currentTarget.dataset.batchId;I&&t.onCommitUpload(I)}),e.querySelectorAll("[data-erp-check]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.erpCheck;I&&t.onSyncErp(I)})}),e.querySelectorAll("[data-erp-sandbox]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.erpSandbox;I&&t.onConnectErpSandbox&&t.onConnectErpSandbox(I)})}),e.querySelectorAll("[data-erp-disconnect]").forEach(M=>{M.addEventListener("click",()=>{const I=M.dataset.erpDisconnect;I&&t.onDisconnectErpOAuth&&t.onDisconnectErpOAuth(I)})}),At(e)}const Ws=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Pajak",label:"5. Laporan Pajak"},{key:"Proyeksi_Kas",label:"6. Proyeksi Kas"}],Yt={Tinggi:0,Sedang:1,Pantau:2},Vs={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function fe(e,a){return e.sections.find(t=>t.key===a)}function pe(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function Te(e,a){for(const t of a){const n=pe(e,t);if(n)return n}}function Pt(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function Pa(e){const a=F(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function Ga(e,a){var n,s,r,o,d,c,m;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(p=>p.kind==="total"||p.kind==="delta"))return a.profit_flow;const t=fe(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((s=pe(t,"GRP-4100"))==null?void 0:s.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:Pa((r=pe(t,"GRP-5100"))==null?void 0:r.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:Pa((o=pe(t,"GRP-5900"))==null?void 0:o.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:Pa((d=pe(t,"GRP-6100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:Pa((c=pe(t,"GRP-7100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((m=pe(t,"GRP-NI"))==null?void 0:m.value)??null,kind:"total"}]}function ha(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function it(e){var s;if(!e)return null;const a=F(e.bva_pct);if(a!==null)return a;const t=F(ha(e)),n=F((s=e.fof_series)==null?void 0:s[0]);if(t!==null&&n!==null){const r=t-n;if(Math.abs(r)>.01)return n/Math.abs(r)*100}return null}function he(e,a,t,n="IDR",s){const r=s&&"overrideVal"in s?s.overrideVal:(t==null?void 0:t.value)??null,o=(t==null?void 0:t.unit)??n,d=s&&"overridePct"in s?s.overridePct:(t==null?void 0:t.bva_pct)??null,c=(t==null?void 0:t.bva_pct_unit)??(o==="%"?"pp":"%"),m=Je(t),p=re(d,!0,m),h=(s==null?void 0:s.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:s==null?void 0:s.shortTitle,valueText:ue(r,o),badgeText:s==null?void 0:s.badgeText,badgeClass:s==null?void 0:s.badgeClass,footHtml:`${l(h)} <span class="${p}">${l(oe(d,!0,c))}</span>`}}function Ys(e,a){return`
    <div class="print-kpi-split-60-40">
      <div class="print-kpi-hero">
        <div class="print-kpi-hero-head">
          <span class="print-kpi-hero-title">${l(e.title)}</span>
          ${e.badgeText?`<span class="print-kpi-hero-badge">${l(e.badgeText)}</span>`:""}
        </div>
        <div class="print-kpi-hero-num">${l(e.valueText)}</div>
        <div class="print-kpi-hero-foot">${e.footHtml}</div>
      </div>
      <div class="print-kpi-stack">
        ${a.map(t=>`
          <div class="print-kpi-row-item">
            <div class="print-kpi-item-meta">
              <div class="print-kpi-item-top">
                <span class="print-kpi-item-title">${l(t.shortTitle??t.title)}</span>
                ${t.badgeText?`<span class="print-kpi-item-badge">${l(t.badgeText)}</span>`:""}
              </div>
              <div class="print-kpi-item-foot">${t.footHtml}</div>
            </div>
            <div class="print-kpi-item-val">${l(t.valueText)}</div>
          </div>
        `).join("")}
      </div>
    </div>
  `}function Js(e,a,t){var c,m,p,h,w;const n=(u,v)=>{u.some(k=>k.key===v.key)||u.push(v)};if(e==="Ringkasan"){const u=fe(a,"Laba_Rugi"),v=fe(a,"Arus_Kas"),k=fe(a,"Neraca"),P=fe(a,"Pajak"),S=(c=a.comparison)==null?void 0:c.neraca_3p,E=Te(u,["GRP-NM","GRP-NPM"]),b=E!=null&&E.value&&E.value!=="n.a."?`Margin ${oe(E.value)}`:void 0,L=[];n(L,he("GRP-4100","Pendapatan Usaha",pe(u,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(L,he("GRP-NI","Laba Bersih",pe(u,"GRP-NI"),"IDR",{badgeText:b,badgeClass:"is-ok"})),n(L,he("CF-END","Kas Akhir",pe(v,"CF-END"),"IDR",{badgeText:"Likuid"})),n(L,he("BS-TA","Total Aset",pe(k,"BS-TA"),"IDR",{badgeText:"Neraca"}));const f=[["GRP-GP","Laba Kotor",pe(u,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",pe(u,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",pe(u,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",E,"%"],["CF-CFO","Arus Kas Operasi (CFO)",pe(v,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",Te(k,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",Te(k,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",pe(P,"TX-TTC"),"IDR"]];for(const[y,A,x,j]of f)if(x)n(L,he(y,A,x,j));else if(S&&(y==="BS-TL"||y==="BS-TE")){const T=y==="BS-TL"?"GRP-2000":"GRP-3000",_=S.rows[T];_&&_.length>0&&n(L,he(y,A,void 0,"IDR",{overrideVal:_[_.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:L}}if(e==="Laba_Rugi"){const u=fe(a,"Laba_Rugi"),v=Te(u,["GRP-NM","GRP-NPM"]),k=(v==null?void 0:v.key)??"GRP-NM",P=[];for(const S of(u==null?void 0:u.rows)??[]){const E=S.key==="GRP-4100",b=S.key==="GRP-4100"?"Pendapatan Usaha":S.key==="GRP-EBIT"?"Laba Usaha (EBIT)":S.key==="GRP-NI"?"Laba Bersih":S.key==="GRP-NM"||S.key==="GRP-NPM"?"Margin Laba Bersih":S.label;n(P,he(S.key,b,S,S.unit,{badgeText:E?"Utama":void 0,badgeClass:E?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",k],catalog:P}}if(e==="Arus_Kas"){const u=fe(a,"Arus_Kas"),v=[];for(const k of(u==null?void 0:u.rows)??[]){const P=k.key==="CF-CFO"?"Arus Kas Operasi (CFO)":k.key==="CF-CFI"?"Arus Kas Investasi (CFI)":k.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":k.key==="CF-END"?"Saldo Kas Akhir":k.label;n(v,he(k.key,P,k,k.unit,{badgeText:k.key==="CF-CFO"?"Operasi":void 0,badgeClass:k.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:v}}if(e==="Neraca"){const u=fe(a,"Neraca"),v=(m=a.comparison)==null?void 0:m.neraca_3p,k=F((p=pe(u,"BS-TA"))==null?void 0:p.value),P=F((h=pe(u,"BS-TLE"))==null?void 0:h.value),S=k!==null&&P!==null?k-P:null,E=S!==null&&Math.abs(S)<.01,b=S!==null&&k!==null&&Math.abs(k)>.01?S/Math.abs(k)*100:null,L=[];n(L,he("BS-TA","Total Aset",pe(u,"BS-TA"),"IDR",{badgeText:E?"Seimbang":"Perlu Cek",badgeClass:E?"is-ok":"is-warn"})),n(L,he("BS-TLE","Total Liabilitas dan Ekuitas",pe(u,"BS-TLE"),"IDR"));const f=Te(u,["BS-TE","GRP-3000"]);let y="";if(f)y=f.key,n(L,he(f.key,"Total Ekuitas",f,f.unit));else if((w=v==null?void 0:v.rows["GRP-3000"])!=null&&w.length){y="GRP-3000";const x=v.rows["GRP-3000"];n(L,he("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:x[x.length-1],overridePct:null}))}n(L,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:W(S),badgeText:E?"Cocok":"Selisih",badgeClass:E?"is-ok":"is-warn",footHtml:`${l(oe(b))} dari total aset`});for(const x of(u==null?void 0:u.rows)??[]){const j=Na(x.key,u,v==null?void 0:v.row_labels);n(L,he(x.key,j,x,x.unit))}if(v)for(const[x,j]of Object.entries(v.rows)){if(x==="GRP-1000"||x==="GRP-2300"||x==="BS-TA"||x==="BS-TLE"||x==="GRP-1110"&&L.some(q=>q.key==="BS-CASH"))continue;const T=Na(x,u,v.row_labels),_=j.length>0?j[j.length-1]:null,U=j.length>1?F(j[j.length-2]):null,D=F(_),C=D!==null&&U!==null&&Math.abs(U)>.01?(D-U)/Math.abs(U)*100:null;n(L,he(x,T,void 0,"IDR",{overrideVal:_,overridePct:C,pctPrefix:"Periode"}))}return{defaultKeys:y?["BS-TA","BS-TLE",y,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:L}}if(e==="Proyeksi_Kas"){const u=fe(a,"Proyeksi_Kas"),v=Te(u,["CP-END","CP-CLOSE"])??(u==null?void 0:u.rows.find(x=>/akhir|close|end/i.test(x.key)||/akhir/i.test(x.label))),k=Te(u,["CP-FLR","CP-FLOOR"])??(u==null?void 0:u.rows.find(x=>/floor|flr|lantai|aman/i.test(x.key)||/lantai|batas aman/i.test(x.label))),P=Te(u,["CP-BUF"])??(u==null?void 0:u.rows.find(x=>/buf|penyangga|selisih/i.test(x.key)||/penyangga|selisih/i.test(x.label))),S=ha(v),E=ha(k),b=ha(P),L=F(b)!==null&&F(E)!==null&&(F(E)??0)>0?(F(b)??0)/(F(E)??1)*100:null,f=(F(b)??0)>=0,y=[],A=[];v&&(A.push(v.key),n(y,he(v.key,"Proyeksi Kas Akhir (Bulan +1)",v,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:f?"Aman":"Waspada",badgeClass:f?"is-ok":"is-warn",overrideVal:S,overridePct:it(v),pctPrefix:"FoF"}))),k&&(A.push(k.key),n(y,he(k.key,"Batas Aman Kas 14 Hari",k,"IDR",{overrideVal:E,overridePct:it(k),pctPrefix:"FoF"}))),P&&(A.push(P.key),n(y,he(P.key,"Selisih dari Batas Aman",P,"IDR",{overrideVal:b,overridePct:L,pctPrefix:f?"Di atas batas aman":"Di bawah batas aman"})));for(const x of(u==null?void 0:u.rows)??[]){const j=x.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(y,he(x.key,j,x,x.unit,{overrideVal:ha(x),overridePct:it(x),pctPrefix:"FoF"})),A.length<4&&!A.includes(x.key)&&A.push(x.key)}return{defaultKeys:A,catalog:y}}const s=fe(a,"Pajak"),r=[],o=[],d=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const u of(s==null?void 0:s.rows)??[]){const v=u.key==="TX-TTC"?"Total Kontribusi Pajak":u.key==="TX-PPH"?"Estimasi PPh Badan":u.key==="TX-PPN-NET"?"PPN Neto":u.label;n(r,he(u.key,v,u,u.unit,{badgeText:u.key==="TX-TTC"?"Estimasi Internal":u.filing_status??void 0}))}for(const u of d)r.some(v=>v.key===u)&&o.push(u);for(const u of r)o.length<4&&!o.includes(u.key)&&o.push(u.key);return{defaultKeys:o,catalog:r}}function Gn(e,a,t,n){const{defaultKeys:s,catalog:r}=Js(a,t,n),o=Math.min(4,r.length),d=xt(e.kpiSlots,a,r,s,o),c=new Map(r.map(p=>[p.key,p])),m=d.map(p=>c.get(p)).filter(p=>!!p);return{catalog:r,defaultKeys:s,activeKeys:d,items:m}}function Xs(e){const a=e.row_type??e.kind??"unit";return{row_key:e.row_key??e.key??e.entity_id??e.label,label:e.label,row_type:a,revenue_idr:e.revenue_idr!==void 0?e.revenue_idr:e.revenue??null,revenue_share_pct:e.revenue_share_pct??null,net_income_idr:e.net_income_idr!==void 0?e.net_income_idr:e.net_income??null,net_margin_pct:e.net_margin_pct??null,ending_cash_idr:e.ending_cash_idr!==void 0?e.ending_cash_idr:e.ending_cash??null}}function zn(e){var u,v,k,P,S;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix.map(Xs);const a=fe(e,"Ringkasan_Grup"),t=fe(e,"Laba_Rugi"),n=fe(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const s=new Map;let r=null;for(const E of a.rows){const b=F(E.value);if(/eliminasi/i.test(E.key)||/eliminasi/i.test(E.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(E.key)||/pendapatan/i.test(E.label))&&(r=b!==null?-Math.abs(b):null);continue}if(/consolidated|konsolidasi|total/i.test(E.key))continue;const f=((u=E.label.split(/\s*[-:|]\s*/)[0])==null?void 0:u.trim())||E.label,y=s.get(f)??{label:f,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(E.key)||/pendapatan/i.test(E.label)?y.rev=b:/laba|net|ni/i.test(E.key)||/laba bersih/i.test(E.label)?y.ni=b:(/kas|cash/i.test(E.key)||/kas akhir/i.test(E.label))&&(y.cash=b),s.set(f,y)}const o=Array.from(s.values());if(o.length===0)return[];const d=o.reduce((E,b)=>E+(b.rev??0),0),c=F((v=pe(t,"GRP-4100"))==null?void 0:v.value)??F((k=pe(a,"consolidated_revenue"))==null?void 0:k.value)??d+(r??0),m=F((P=pe(t,"GRP-NI"))==null?void 0:P.value)??o.reduce((E,b)=>E+(b.ni??0),0),p=F((S=pe(n,"CF-END"))==null?void 0:S.value)??o.reduce((E,b)=>E+(b.cash??0),0),h=d>0?d:c>0?c:null,w=o.map((E,b)=>({row_key:`unit_${b+1}`,label:E.label,row_type:"unit",revenue_idr:E.rev!==null?E.rev.toFixed(2):null,revenue_share_pct:E.rev!==null&&h?(E.rev/h*100).toFixed(2):null,net_income_idr:E.ni!==null?E.ni.toFixed(2):null,net_margin_pct:E.ni!==null&&E.rev&&Math.abs(E.rev)>.01?(E.ni/E.rev*100).toFixed(2):null,ending_cash_idr:E.cash!==null?E.cash.toFixed(2):null}));return w.push({row_key:"eliminations",label:"Eliminasi Antarunit",row_type:"elimination",revenue_idr:r!==null?r.toFixed(2):"0.00",revenue_share_pct:null,net_income_idr:"0.00",net_margin_pct:null,ending_cash_idr:"0.00"}),w.push({row_key:"total_consolidated",label:"Total Konsolidasi",row_type:"total",revenue_idr:c.toFixed(2),revenue_share_pct:"100.00",net_income_idr:m.toFixed(2),net_margin_pct:Math.abs(c)>.01?(m/c*100).toFixed(2):null,ending_cash_idr:p.toFixed(2)}),w}function Wn(e,a=!1,t=!0){const n=a?'class="print-table"':"",s=t?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",r=t?"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.":"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh cabang di bawah unit ini.",o=t?"Konsolidasi Grup":"Sub-Konsolidasi Unit",d=t?"Matriks Kontribusi Unit dan Eliminasi":"Matriks Kontribusi Cabang Unit Bisnis",c=t?"Unit / Pos":"Cabang / Pos",m=e.map(h=>{const w=h.row_type==="total"?"is-total":"",u=h.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(oe(h.revenue_share_pct))}</td>`,v=h.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(oe(h.net_margin_pct))}</td>`;return`
        <tr class="${w}">
          <th scope="row" class="${a?"":"sticky-col"}">${l(h.label)}</th>
          <td class="num">${l(W(h.revenue_idr))}</td>
          ${u}
          <td class="num">${l(W(h.net_income_idr))}</td>
          ${v}
          <td class="num">${l(W(h.ending_cash_idr))}</td>
        </tr>
      `}).join(""),p=`
    <table ${n} aria-label="${l(d)}">
      <thead>
        <tr>
          <th scope="col" class="${a?"":"sticky-col"}">${l(c)}</th>
          <th scope="col" class="num">Pendapatan</th>
          <th scope="col" class="num">Porsi (%)</th>
          <th scope="col" class="num">Laba Bersih</th>
          <th scope="col" class="num">Margin (%)</th>
          <th scope="col" class="num">Kas Akhir</th>
        </tr>
      </thead>
      <tbody>${m}</tbody>
    </table>
  `;return a?p:`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(s)}</h2>
          <p class="subline">${l(r)}</p>
        </div>
        <span class="badge">${l(o)}</span>
      </div>
      <div class="table-scroll">${p}</div>
    </article>
  `}function Xe(e,a,t){const n=Pt(e,t),s=new Map(((a==null?void 0:a.rows)??[]).map(r=>[r.key,r]));return n.length===0?`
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
        ${n.map(r=>{const o=s.get(r.evidence),d=o?`${o.label}: ${ue(o.value,o.unit)}`:r.evidence||"Rujukan belum dipilih";return`
              <div class="decision-row">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                  <h3>${l(r.topic||"Temuan")}</h3>
                  <span class="badge ${r.priority==="Tinggi"?"is-danger":r.priority==="Sedang"?"is-warn":""}">${l(r.priority)}</span>
                </div>
                <p class="subline">${l(r.finding)}</p>
                <span class="evidence-chip">Bukti: ${l(d)}</span>
              </div>
            `}).join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <h2 style="margin-bottom:10px;">Rekomendasi tindakan</h2>
        ${n.map(r=>`
            <div class="decision-row">
              <h3>${l(r.pic_target||"Penanggung jawab belum diisi")}</h3>
              <p class="subline">${l(r.recommendation)}</p>
            </div>
          `).join("")}
      </article>
    </div>
  `}function Vn(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Pajak","Proyeksi_Kas"],n=[];for(const s of t){const r=fe(a,s),o=new Map(((r==null?void 0:r.rows)??[]).map(d=>[d.key,d]));for(const d of Pt(e,s)){const c=o.get(d.evidence),m=c?`${c.label}: ${ue(c.value,c.unit)}`:d.evidence||"Rujukan belum dipilih";n.push({sectionKey:s,item:d,evidenceText:m})}}return n.sort((s,r)=>(Yt[s.item.priority]??9)-(Yt[r.item.priority]??9)),n.slice(0,3)}function Jt(e,a,t){const n=Vn(e,a),s=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
      <div class="grid-2">
        <article class="card" style="margin-bottom:0;">
          <h2>${l(s)}</h2>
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
          <h2>${l(s)}</h2>
          <span class="badge">${n.length} poin prioritas</span>
        </div>
        ${n.map(({sectionKey:r,item:o,evidenceText:d})=>`
            <div class="decision-row">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <h3>${l(o.topic||"Temuan")}</h3>
                <div style="display:flex; gap:6px; align-items:center;">
                  <span class="badge">${l(Vs[r])}</span>
                  <span class="badge ${o.priority==="Tinggi"?"is-danger":o.priority==="Sedang"?"is-warn":""}">${l(o.priority)}</span>
                </div>
              </div>
              <p class="subline">${l(o.finding)}</p>
              <span class="evidence-chip">Bukti: ${l(d)}</span>
            </div>
          `).join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <div class="card-head" style="margin-bottom:10px;">
          <h2>Rekomendasi tindakan</h2>
        </div>
        ${n.map(({item:r})=>`
            <div class="decision-row">
              <h3>${l(r.pic_target||"Penanggung jawab belum diisi")}</h3>
              <p class="subline">${l(r.recommendation)}</p>
            </div>
          `).join("")}
      </article>
    </div>
  `}function ba(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
      <div class="table-scroll">
        <table aria-label="Rincian ${l(e.title)}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${n.map(s=>`<th scope="col" class="num">${l(s)}</th>`).join("")}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>
            ${e.rows.map(s=>{var d;const r=((d=s.fof_series)==null?void 0:d[0])??null,o=re(r,!0,Je(s));return`
                  <tr>
                    <th scope="row" class="sticky-col">${l(s.label)}</th>
                    ${n.map((c,m)=>{var p;return`<td class="num">${l(ue(((p=s.series)==null?void 0:p[m])??null,s.unit))}</td>`}).join("")}
                    <td class="num ${o}">${l(ue(r,s.unit,!0))}</td>
                  </tr>
                `}).join("")}
          </tbody>
        </table>
      </div>
    `}const a=e.key==="Pajak",t=e.key==="Ringkasan_Grup";return`
    <div class="table-scroll">
      <table aria-label="Rincian ${l(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Laporan</th>
            <th scope="col" class="num">Aktual</th>
            ${t?"":'<th scope="col" class="num">Anggaran</th><th scope="col" class="num">BvA</th><th scope="col" class="num">BvA (%)</th><th scope="col" class="num">YoY (%)</th>'}
            ${a?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(n=>{const s=Je(n),r=re(n.delta,!0,s),o=re(n.bva_pct,!0,s),d=re(n.yoy_pct,!0,s),c=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
                <tr>
                  <th scope="row" class="sticky-col">${l(n.label)}</th>
                  <td class="num">${l(ue(n.value,n.unit))}</td>
                  ${t?"":`<td class="num">${l(ue(n.budget??null,n.unit))}</td>
                         <td class="num ${r}">${l(ue(n.delta??null,n.unit,!0))}</td>
                         <td class="num ${o}">${l(ue(n.bva_pct??null,c,!0))}</td>
                         <td class="num ${d}">${l(ue(n.yoy_pct??null,c,!0))}</td>`}
                  ${a?`<td>${n.filing_status?`<span class="badge">${l(n.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:""}
                </tr>
              `}).join("")}
        </tbody>
      </table>
    </div>
  `}const Qs=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Zs=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],el=new Set(["CF-CFO","CF-NET","CF-END"]),al=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function tl(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=Qs[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function nl(e){const a=F(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function il(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function st(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const s=(n=a.comparison)==null?void 0:n.neraca_3p;if(s&&s.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${s.labels.map(r=>`<th class="num">${l(r)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(s.rows).map(([r,o])=>`<tr class="${r==="GRP-1000"||r==="GRP-2000"||r==="GRP-3000"||r==="GRP-2300"||r==="BS-TA"||r==="BS-TLE"?"is-total":""}"><th>${l(Na(r,e,s.row_labels))}</th>${o.map(d=>`<td class="num ${d===null?"val-na":""}">${l(W(d))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const s=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${s.map(r=>`<th class="num">${l(tl(r))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(r=>{const o=il(r),d=al.has(r.key)?"is-total":"",c=s.map((m,p)=>{var w;const h=((w=r.series)==null?void 0:w[p])??null;if(r.unit==="IDR"){const u=nl(h);return`<td class="num ${h===null?"val-na":""}">${l(u)}</td>`}return`<td class="num ${h===null?"val-na":""}">${l(ue(h,r.unit))}</td>`}).join("");return`<tr class="${d}"><td>${l(o)}</td>${c}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const s=new Map(e.rows.map(d=>[d.key,d])),r=Zs.map(d=>s.get(d)).filter(d=>!!d);return`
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
          ${(r.length>0?r:e.rows).map(d=>{const c=d.bva_pct_unit??(d.unit==="%"?"pp":"%"),m=re(d.bva_pct??null,!0,Je(d));return`<tr class="${el.has(d.key)?"is-total":""}"><td>${l(d.label)}</td><td class="num">${l(ue(d.value,d.unit))}</td><td class="num">${l(ue(d.budget??null,d.unit))}</td><td class="num ${m}">${l(oe(d.bva_pct??null,!0,c))}</td></tr>`}).join("")}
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
        ${e.rows.map(s=>{const r=s.bva_pct_unit??(s.unit==="%"?"pp":"%"),o=re(s.bva_pct??null,!0,Je(s));return`<tr><td>${l(s.label)}</td><td class="num">${l(ue(s.value,s.unit))}</td><td class="num">${l(ue(s.budget??null,s.unit))}</td><td class="num ${o}">${l(oe(s.bva_pct??null,!0,r))}</td>${t?`<td>${s.filing_status?l(s.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function sl(e,a,t,n,s="all"){var w;const r=He(e),o=a.period_progress,d=n?`Laporan Resmi Direksi (Versi ${n.version})`:o!=null&&o.is_open?`Pratinjau Sementara (${o.mode} s.d. ${be(o.as_of)})`:`Pratinjau Laporan Resmi (Revisi ${((w=e.workspace)==null?void 0:w.revision)??0})`,c=`${(r==null?void 0:r.entity_name)??e.entityId} | ${xa(e.period,e.cycle)} | Siklus ${ta(e.cycle)}`,m=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Pajak",title:"5. Laporan Pajak",key:"Pajak"},{chapter:"Proyeksi_Kas",title:"6. Proyeksi Kas",key:"Proyeksi_Kas"}],p=!!(r!=null&&r.is_group);return(s==="chapter"?m.filter(u=>u.chapter===e.repChapter):m).map(u=>{var y,A,x;const v=Gn(e,u.chapter,a,p),k=v.items.length>0?Ys(v.items[0],v.items.slice(1)):"";if(u.key==="Ringkasan"){const j=!!(a.has_children&&!p),T=Vn(t,a),_=p||j?zn(a):[],U=p?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",D=Ga(a,n),C=(y=a.comparison)==null?void 0:y.trend_series,q=p||j?_.length>0?`<h3 class="print-section-title">${l(U)}</h3>${Wn(_,!0,p)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${Ha(D,e.repWaterfallIdx,!0)}
              </div>
              ${C?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(C.title_suffix)})</h3>${da(C,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${p?"is-compact-chapter":""}" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(u.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${k}
              ${q}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${p?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${T.length?`<ul>${T.map(J=>`<li><strong>${l(J.item.topic)}:</strong> ${l(J.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${T.length?`<ul>${T.map(J=>`<li><strong>${l(J.item.pic_target)}:</strong> ${l(J.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const P=fe(a,u.key),S=Pt(t,u.key);let E="";if(u.key==="Laba_Rugi"){const j=Ga(a,n),T=(A=a.comparison)==null?void 0:A.trend_series;E=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${Ha(j,e.repWaterfallIdx,!0)}
            </div>
            ${T?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(T.title_suffix)})</h3>${da(T,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(u.key==="Arus_Kas"){const j=(x=a.comparison)==null?void 0:x.trend_series;j&&(E=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${l(j.title_suffix)})</h3>${da(j,e.repTrendIdx,"cfo",!0)}</div>`)}else if(u.key==="Proyeksi_Kas"){const j=(P==null?void 0:P.period_ids)??[],T=Te(P,["CP-END","CP-CLOSE"]),_=Te(P,["CP-FLR","CP-FLOOR"]);E=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${On(j,(T==null?void 0:T.series)??[],(_==null?void 0:_.series)??[],!0)}</div>`}const b=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${S.length?`<ul>${S.map(j=>`<li><strong>${l(j.topic)}:</strong> ${l(j.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${S.length?`<ul>${S.map(j=>`<li><strong>${l(j.pic_target)}:</strong> ${l(j.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(u.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(u.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${k}
              <div class="print-projection-body">
                <div class="print-projection-table">${st(P,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${E}</div>
                  <div class="print-projection-findings">${b}</div>
                </div>
              </div>
            </div>
          </section>
        `;const L=E.trim().length>0,f=u.key==="Neraca"||u.key==="Pajak";return L?`
          <section class="print-chapter" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(u.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${k}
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
        <section class="print-chapter ${f?"is-compact-chapter":""}" data-print-chapter="${u.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${l(u.title)}</h2><div class="print-meta">${l(c)}</div></div>
              <div class="print-meta">${l(d)}</div>
            </div>
            ${k}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${st(P,a)}</div>
              <div class="print-col-side">${b}</div>
            </div>
          </div>
        </section>
      `}).join("")}function ll(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const s=e.repSelectedPubId?e.repPublication:null;if(!(s?s.pdf:e.pdfPref))return t.innerHTML="",!1;const o=s?s.report:n.report,d=s?s.draft:e.draft;return t.innerHTML=sl(e,o,d,s,a),!0}function rl(e,a,t){var j,T,_,U,D,C,q,J,V,G,ne,se,K;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML=Di();return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const s=a.repSelectedPubId?a.repPublication:null,r=s?s.report:n.report,o=s?s.draft:a.draft,d=He(a),c=!!(d!=null&&d.is_group),m=!!(r.has_children&&!c),p=r.reporting_scope==="pnl_cash_only",h=Be(a,"publish"),w=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(N=>N.revision===n.revision&&N.pdf===a.pdfPref&&N.ready))??null,u=s?void 0:r.period_progress,v=!!(u!=null&&u.is_open),k=(j=n.report.period_progress)!=null&&j.publish_blocked?n.report.period_progress.message||"Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.":n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":w?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",P=s?s.pdf:a.pdfPref,S=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(N=>`<button type="button" class="seg-btn" data-pub-id="${l(N.id)}" aria-pressed="${a.repSelectedPubId===N.id}">Versi ${N.version}${N.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),E=Ws.map(N=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${N.key}" aria-selected="${a.repChapter===N.key}">${l(N.label)}</button>`).join(""),b=s!=null&&s.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${s.version} diterbitkan pada ${l(be(s.verified_at))}.</div>`:"",L=v&&u?(()=>{const N=Math.min(100,Math.max(0,Math.round((Number(u.progress_ratio)||0)*100)));return`
            <div class="open-period-banner" id="reporting-open-period-banner" role="status">
              <div class="open-period-banner-main">
                <div class="open-period-banner-title">
                  <span class="badge is-warn">Pratinjau Sementara (${l(u.mode)})</span>
                  <span>Laporan Berjalan s.d. ${l(be(u.as_of))}</span>
                </div>
                <p class="open-period-banner-sub">${l(u.message||"Periode berjalan belum tutup buku. Penerbitan versi resmi dikunci hingga akhir periode.")}</p>
              </div>
              <div class="open-period-progress" aria-label="Progres hari periode berjalan">
                <div class="open-period-progress-meta">
                  <span>${l(u.mode)} Berjalan</span>
                  <span>${u.elapsed_days}/${u.total_days} hari (${N}%)</span>
                </div>
                <div class="open-period-bar">
                  <div class="open-period-bar-fill" style="width:${N}%;"></div>
                </div>
              </div>
            </div>
          `})():"",f=P?"":`<div class="feedback-banner is-warn">
        ${s&&!s.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let y="",A=null;if(a.repPubLoading)y=Mi();else if(a.repPubError)y=`<div class="state-box" role="alert"><p>${l(a.repPubError)}</p></div>`;else{const N=Gn(a,a.repChapter,r,c);A={scopeKey:a.repChapter,catalog:N.catalog,defaultKeys:N.defaultKeys,activeKeys:N.activeKeys};const Q=mn(a.repChapter,N.catalog,N.activeKeys);if(a.repChapter==="Ringkasan")if(c||m){const $=zn(r);y=`
          ${Q}
          ${$.length>0?Wn($,!1,c):""}
          ${Jt(o,r,c)}
        `}else{const $=Ga(r,s),R=(T=r.comparison)==null?void 0:T.trend_series;y=`
          ${Q}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${Ha($,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${l((R==null?void 0:R.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${da(R,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${Jt(o,r,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const $=fe(r,"Laba_Rugi"),R=Ga(r,s),Y=(_=r.comparison)==null?void 0:_.trend_series;y=`
        ${Q}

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
                <p class="subline">${l((Y==null?void 0:Y.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${da(Y,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${ba($)}
        </article>

        ${Xe(o,$,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const $=fe(r,"Arus_Kas"),R=(U=r.comparison)==null?void 0:U.trend_series;y=`
        ${Q}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${l((R==null?void 0:R.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${da(R,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${ba($)}
        </article>

        ${Xe(o,$,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const $=fe(r,"Neraca"),R=(D=r.comparison)==null?void 0:D.neraca_3p,Y=!!(R&&R.labels.length>0),ee=Y&&a.repNeracaView==="posisi",te=ee&&R?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${R.labels.map(Z=>`<th scope="col" class="num">${l(Z)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(R.rows).map(([Z,M])=>`
                      <tr class="${Z==="GRP-1000"||Z==="GRP-2000"||Z==="GRP-3000"||Z==="GRP-2300"||Z==="BS-TA"||Z==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${l(Na(Z,$,R.row_labels))}</th>
                        ${M.map(I=>`<td class="num ${I===null?"val-na":""}">${l(W(I))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:ba($);y=p?`
          ${Q}
          <article class="card" id="reporting-neraca-consolidated">
            <div class="card-head">
              <div>
                <h2>Neraca</h2>
                <p class="subline">Dikonsolidasikan pada Unit Induk${r.parent_entity_name?` (${l(r.parent_entity_name)})`:""}.</p>
              </div>
              <span class="badge">Cakupan: Laba Rugi dan Kas</span>
            </div>
            <p class="subline" style="margin:0;">Cabang ini hanya menyajikan Laba Rugi, Arus Kas, dan Proyeksi Kas secara terpisah. Posisi aset, liabilitas, dan ekuitas dicatat di Unit Induk.</p>
          </article>
          ${Xe(o,$,"Neraca")}
        `:`
        ${Q}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${ee?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${Y?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${te}
        </article>

        ${Xe(o,$,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const $=fe(r,"Proyeksi_Kas"),R=($==null?void 0:$.period_ids)??[],Y=Te($,["CP-END","CP-CLOSE"])??($==null?void 0:$.rows.find(te=>/akhir|close|end/i.test(te.key)||/akhir/i.test(te.label))),ee=Te($,["CP-FLR","CP-FLOOR"])??($==null?void 0:$.rows.find(te=>/floor|flr|lantai|aman/i.test(te.key)||/lantai|batas aman/i.test(te.label)));y=`
        ${Q}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${On(R,(Y==null?void 0:Y.series)??[],(ee==null?void 0:ee.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${ba($)}
        </article>

        ${Xe(o,$,"Proyeksi_Kas")}
      `}else{const $=fe(r,"Pajak"),R=(($==null?void 0:$.rows)??[]).filter(Y=>Y.key.startsWith("PAID-"));y=p?`
          ${Q}
          <article class="card" id="reporting-pajak-consolidated">
            <div class="card-head">
              <div>
                <h2>Estimasi Pajak Cabang</h2>
                <p class="subline">Dikonsolidasikan pada Unit Induk${r.parent_entity_name?` (${l(r.parent_entity_name)})`:""}.</p>
              </div>
              <span class="badge">Cakupan: Laba Rugi dan Kas</span>
            </div>
            <p class="subline" style="margin:0;">Perhitungan dan penyetoran pajak cabang ini digabungkan di pembukuan Unit Induk.</p>
          </article>
          ${Xe(o,$,"Pajak")}
        `:`
        ${Q}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${ba($)}
          ${R.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${R.length} jenis pajak).</p>`:""}
        </article>

        ${Xe(o,$,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${S}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${h?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${k?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${P?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${P?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${P?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${P?"":"disabled"}>Cetak Paket 6 Bab</button>
          ${s?'<button type="button" class="btn no-print" id="btn-export-xlsx">Unduh Excel (.xlsx)</button>':""}
          ${h&&s?'<button type="button" class="btn no-print" id="btn-rep-wa-toggle">Ringkasan WA</button>':""}
        </div>
      </div>
      ${h&&k?`<p class="subline" style="margin-top:8px;">${l(k)}</p>`:""}
      ${h&&s&&a.repWaPanelOpen?`<div class="no-print" id="panel-rep-wa" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:10px;">
               <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                 <strong>Notifikasi Ringkasan WhatsApp (Edisi Versi ${s.version})</strong>
                 <div style="display:flex; gap:8px; flex-wrap:wrap;">
                   <button type="button" class="btn" id="btn-rep-wa-preview">Pratinjau Pesan</button>
                   <button type="button" class="btn btn-primary" id="btn-rep-wa-send" ${a.repWaApproved?"":"disabled"}>Kirim ke Direksi</button>
                 </div>
               </div>
               <label style="display:flex; align-items:center; gap:8px; font-size:0.86rem; cursor:pointer;">
                 <input type="checkbox" id="chk-rep-wa-approved" ${a.repWaApproved?"checked":""}>
                 <span>Persetujuan operasional tim keuangan untuk distribusi WhatsApp sudah tersedia.</span>
               </label>
               ${a.repWaPreview?`<pre style="margin:0; padding:12px; border-radius:12px; background:var(--surface-soft); border:1px solid var(--border); font-size:0.82rem; white-space:pre-wrap;">${l(a.repWaPreview.message_preview)}</pre>
                      <p class="subline" style="margin:0;">Status: ${l(a.repWaPreview.mode)} (${l(a.repWaPreview.gateway_status)}) | Tujuan: ${l(a.repWaPreview.recipient_mask)}</p>`:'<p class="subline" style="margin:0;">Klik Pratinjau Pesan untuk memeriksa format vertikal bebas PII sebelum mengirim.</p>'}
             </div>`:""}
    </div>

    ${L}
    ${p?`<div class="feedback-banner is-info" id="reporting-branch-scope-banner" role="status"><strong>Cakupan Cabang: Laba Rugi dan Kas.</strong> Neraca dan estimasi Pajak dikonsolidasikan pada ${l(r.parent_entity_name||"Unit Induk")}.</div>`:""}
    ${b}
    ${f}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${E}
      </div>
    </nav>

    ${y}
    ${Tn(a)}
  `,A&&bn({root:e,scopeKey:A.scopeKey,catalog:A.catalog,defaultKeys:A.defaultKeys,activeKeys:A.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(N=>{N.addEventListener("click",()=>{const Q=N.dataset.pubId||null;t.onSelectPublication(Q)})}),e.querySelectorAll("[data-rep-ch]").forEach(N=>{N.addEventListener("click",()=>{const Q=N.dataset.repCh;Q&&t.onSelectChapter(Q)})}),e.querySelectorAll("[data-neraca-view]").forEach(N=>{N.addEventListener("click",()=>{const Q=N.dataset.neracaView;Q&&t.onSelectNeracaView(Q)})}),e.querySelectorAll("[data-print-orient]").forEach(N=>{N.addEventListener("click",()=>{const Q=N.dataset.printOrient;Q&&P&&t.onSelectPrintOrientation(Q)})});const x=e.querySelector('[data-rep-ch][aria-selected="true"]');x&&typeof x.scrollIntoView=="function"&&x.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(N=>{N.addEventListener("click",()=>{t.onSelectTrendIdx(Number(N.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(N=>{N.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(N.dataset.wfIdx??0))})}),(C=e.querySelector("#btn-publish-report"))==null||C.addEventListener("click",()=>{w&&t.onPublish(w.id)}),(q=e.querySelector("#btn-print-chapter"))==null||q.addEventListener("click",()=>{P&&t.onTriggerPrint("chapter")}),(J=e.querySelector("#btn-print-all"))==null||J.addEventListener("click",()=>{P&&t.onTriggerPrint("all")}),(V=e.querySelector("#btn-rep-wa-toggle"))==null||V.addEventListener("click",()=>{var N;(N=t.onToggleWaPanel)==null||N.call(t)}),(G=e.querySelector("#chk-rep-wa-approved"))==null||G.addEventListener("change",N=>{var Q;(Q=t.onToggleWaApproved)==null||Q.call(t,N.currentTarget.checked)}),(ne=e.querySelector("#btn-rep-wa-preview"))==null||ne.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!0)}),(se=e.querySelector("#btn-rep-wa-send"))==null||se.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!1)}),(K=e.querySelector("#btn-export-xlsx"))==null||K.addEventListener("click",()=>{s&&t.onDownloadXlsx&&t.onDownloadXlsx(s.id,s.version)}),Ja(e,t.onOpenDrilldown,t.onCloseDrilldown),At(e)}const Yn=[{key:"revenue",label:"Pendapatan Bersih"},{key:"ebitda",label:"EBITDA"},{key:"ebit",label:"Laba Usaha"},{key:"ocf",label:"Arus Kas Operasi"}],ol=[{label:"Laba Rugi",items:[{key:"gross_profit",label:"Laba Kotor"},{key:"cogs",label:"Harga Pokok Penjualan"},{key:"opex",label:"Beban Operasional"},{key:"net_income",label:"Laba Bersih"}]},{label:"Arus Kas",items:[{key:"cash",label:"Kas & Setara Kas"},{key:"fcf",label:"Arus Kas Bebas"}]},{label:"Neraca",items:[{key:"total_assets",label:"Total Aset"},{key:"ar",label:"Piutang Usaha (AR)"},{key:"inventory",label:"Persediaan"},{key:"ap",label:"Utang Usaha (AP)"},{key:"total_liabilities",label:"Total Liabilitas"},{key:"total_equity",label:"Total Ekuitas"}]}],dl=new Set(Yn.map(e=>e.key)),Jn={revenue:"GRP-4100",gross_profit:"GRP-GP",cogs:"GRP-5100",opex:"GRP-6100",ebitda:"GRP-EBITDA",ebit:"GRP-EBIT",net_income:"GRP-NI",ocf:"CF-CFO",fcf:"CF-FCF",cash:"GRP-1110",total_assets:"GRP-1000",ar:"GRP-1120",inventory:"GRP-1130",ap:"GRP-2110",total_liabilities:"GRP-2000",total_equity:"GRP-3000"},Xt=["#141D2E","#5266EB","#3E8E7E","#8B95C9","#C27803","#64748B"],cl="#94A3B8";let Oa=null,Qt=!1;function ul(){if(Qt||typeof window>"u"||typeof window.matchMedia!="function")return;Qt=!0;const e=()=>{Oa==null||Oa()},a=window.matchMedia("(max-width: 640px)"),t=window.matchMedia("(max-width: 767px)");a.addEventListener("change",e),t.addEventListener("change",e)}function Xn(){return typeof window<"u"&&window.innerWidth<=640}function pl(){return typeof window<"u"&&window.innerWidth<=767}function pa(e,a){return e.is_elimination?cl:Xt[a%Xt.length]}function $t(e){const a=Math.abs(e),t=e<0?"-":"";return a>=1e12?`${t}${(a/1e12).toFixed(1).replace(".",",")}T`:a>=1e9?`${t}${(a/1e9).toFixed(2).replace(".",",")}M`:a>=1e6?`${t}${Math.round(a/1e6)}jt`:a>=1e3?`${t}${Math.round(a/1e3)}rb`:`${t}${Math.round(a)}`}function Ee(e,a=!1){const t=F(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":W(t,a)}function we(e,a=!0){const t=F(e);return t===null?"n.a.":oe(t,a)}function Qn(e,a,t){return a||t>6?e.replace(" 2026","").replace(" 2025","").replace(" 2024","").replace(" 26","").replace(" 25",""):e}function ml(e,a,t){const n=F(e.totals_idr[a])??0,s=a>0?F(e.totals_idr[a-1]):null;let r="n.a.",o="val-na";if(s!==null&&Math.abs(s)>=.005){const u=(n-s)/Math.abs(s)*100;r=oe(u,!0),o=re(u,!0,e.higher_better??!0)}const d=e.segments.reduce((u,v)=>u+Math.abs(F(v.values_idr[a])??0),0),c=e.segments.some(u=>(F(u.values_idr[a])??0)<0),m=e.segments.map((u,v)=>{const k=F(u.values_idr[a])??0,P=c?d:n,S=Math.abs(P)>=.005?Math.round(Math.abs(k)/Math.abs(P)*100):null,E=S!==null?` (${k<0?"-":""}${S}%)`:"";return`
        <div class="trends-tap-chip">
          <div class="trends-tap-chip-name">
            <span class="trends-legend-swatch" style="background:${pa(u,v)};"></span>
            <span>${l(u.label)}</span>
          </div>
          <div class="trends-tap-chip-val tabular">
            ${l(Ee(k))}
            <span class="trends-tap-share">${l(E)}</span>
          </div>
        </div>
      `}).join(""),p=c&&t==="pct"?'<p class="trends-inline-note">Porsi dihitung terhadap total nilai absolut segmen karena terdapat angka negatif atau eliminasi.</p>':"",h=`
    <div class="trends-tap-strip" id="trends-tap-strip" aria-live="polite">
      <div class="trends-tap-head">
        <span>Periode dipilih: <strong>${l(e.period_labels[a]??e.period_id)}</strong></span>
        <span class="tabular">Total <strong>${l(Ee(n))}</strong> | <span class="${o}">${l(r)}</span> vs lalu</span>
      </div>
      <div class="trends-tap-chips">${m}</div>
      ${p}
    </div>
  `,w=e.segments.map((u,v)=>{const k=F(u.values_idr[a])??0,P=c?d:n,S=Math.abs(P)>=.005?`${k<0?"-":""}${Math.round(Math.abs(k)/Math.abs(P)*100)}%`:"n.a.";return`<span class="trends-legend-item"><i class="trends-legend-swatch" style="background:${pa(u,v)};"></i><strong>${l(u.label)}</strong> <span class="tabular">(${l(S)})</span></span>`}).join("");return{stripHtml:h,legendHtml:w}}function bl(e,a,t){var U;const n=e.period_labels.length,s=Xn(),r=s&&n>6;if(n===0)return{svgHtml:'<div class="state-box"><p>Belum ada data seri periode untuk grafik komposisi ini.</p></div>',needsSwipe:!1,hasNegGlobal:!1};const o=r?580:s?350:620,d=s?236:268,c=s?44:54,m=14,p=26,h=34,w=o-c-m,u=d-p-h;let v=0,k=0,P=!1;for(let D=0;D<n;D++){let C=0,q=0;const J=e.segments.reduce((V,G)=>V+Math.abs(F(G.values_idr[D])??0),0);for(const V of e.segments){const G=F(V.values_idr[D])??0;G<0&&(P=!0);const ne=t==="pct"?J>=.005?Math.abs(G)/J*100:0:G;ne>=0?C+=ne:q+=ne}C>v&&(v=C),q<k&&(k=q)}t==="pct"?(v=100,k=0):(v<=0&&k===0&&(v=100),v=v>0?v*1.15:0,k=k<0?k*1.18:0);const S=Math.max(1,v-k),E=D=>p+(v-D)/S*u,b=E(0),L=w/n,f=Math.min(s?36:48,Math.max(18,L*.56)),y=s?10.5:10,A=n>8?9:10;let x="";for(let D=0;D<=4;D++){const C=v-S*D/4,q=E(C),J=t==="pct"?`${Math.round(C)}%`:$t(C);x+=`<line x1="${c}" y1="${q.toFixed(1)}" x2="${o-m}" y2="${q.toFixed(1)}" stroke="#E4E8F2" stroke-width="1"/><text x="${c-7}" y="${(q+3.5).toFixed(1)}" font-size="${y}" fill="#5B5876" text-anchor="end">${l(J)}</text>`}x+=`<line x1="${c}" y1="${b.toFixed(1)}" x2="${o-m}" y2="${b.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;let j="";for(let D=0;D<n;D++){const C=c+L*D+L/2,q=C-f/2,J=F(e.totals_idr[D])??0,V=e.segments.reduce((te,Z)=>te+Math.abs(F(Z.values_idr[D])??0),0);let G=0,ne=0,se="";for(let te=0;te<e.segments.length;te++){const Z=e.segments[te],M=F(Z.values_idr[D])??0,I=t==="pct"?V>=.005?Math.abs(M)/V*100:0:M;if(Math.abs(I)<1e-4)continue;let O,ie;I>=0?(ie=E(G),G+=I,O=E(G)):(O=E(ne),ne+=I,ie=E(ne));const de=Math.max(1.5,ie-O),me=te===e.segments.length-1&&I>=0?3:0;se+=`<rect x="${q.toFixed(1)}" y="${O.toFixed(1)}" width="${f.toFixed(1)}" height="${de.toFixed(1)}" rx="${me}" fill="${pa(Z,te)}"/>`}const K=E(G),N=t==="pct"?V>=.005?`${Math.round(Math.abs(F((U=e.segments[0])==null?void 0:U.values_idr[D])??0)/V*100)}%`:"n.a.":$t(J),Q=D===a,$=Qn(e.period_labels[D]??"",s,n),R=Math.max(13,K-6),Y=Math.min(p-8,K-12),ee=Math.max(b,E(ne))+4;j+=`<g class="trends-bar-col" data-trends-col="${D}" role="button" tabindex="0" aria-label="Pilih periode ${l(e.period_labels[D])}, total ${l(Ee(J))}"><rect x="${(c+L*D).toFixed(1)}" y="${p-12}" width="${L.toFixed(1)}" height="${u+38}" fill="transparent"/>`+(Q?`<rect x="${(q-4).toFixed(1)}" y="${Y.toFixed(1)}" width="${(f+8).toFixed(1)}" height="${Math.max(16,ee-Y).toFixed(1)}" rx="8" fill="rgba(82,102,235,0.08)" stroke="rgba(82,102,235,0.34)" stroke-dasharray="3,2"/>`:"")+se+`<text x="${C.toFixed(1)}" y="${R.toFixed(1)}" font-size="${A}" font-weight="700" fill="${Q?"#5266EB":"#1C1B29"}" text-anchor="middle">${l(N)}</text><text x="${C.toFixed(1)}" y="${d-10}" font-size="${y}" font-weight="${Q?"700":"500"}" fill="${Q?"#141D2E":"#5B5876"}" text-anchor="middle">${l($)}</text></g>`}return{svgHtml:`<svg class="trends-chart-svg" id="trends-mix-svg" ${r?'style="min-width:580px;"':""} viewBox="0 0 ${o} ${d}" role="img" aria-label="Grafik komposisi ${l(e.metric_label)}">${x}${j}</svg>`,needsSwipe:r,hasNegGlobal:P}}function gl(e){const a=e.bridge,t=F(a.start_idr)??0,n=F(a.end_idr)??0,s=Jn[e.metric],r=[{label:`Awal: ${a.start_label}`,short:a.start_label,type:"base",y0:Math.min(0,t),y1:Math.max(0,t),val:t,detail:`Posisi awal ${a.start_label} pada cakupan ${e.entity_name}.`,entityId:e.entity_id,accountKey:s}];let o=t;for(const d of a.factors){const c=F(d.delta_idr)??0,m=o+c;r.push({label:d.label,short:d.label,type:c>=0?"pos":"neg",y0:Math.min(o,m),y1:Math.max(o,m),val:c,detail:d.detail||`Kontribusi ${d.label} pada jembatan pendorong.`,entityId:d.entity_id||e.entity_id,accountKey:d.drilldown_account_key||s}),o=m}return r.push({label:`Akhir: ${a.end_label}`,short:a.end_label,type:"end",y0:Math.min(0,n),y1:Math.max(0,n),val:n,detail:`Posisi akhir ${a.end_label} pada cakupan ${e.entity_name}.`,entityId:e.entity_id,accountKey:s}),r}function fl(e,a){const t=e.bridge;if(!t.available)return{html:`<div class="state-box trends-unavail-box" role="status"><p>${l(t.unavailable_reason||"Jembatan pendorong belum tersedia untuk cakupan dan basis pembanding ini.")}</p></div>`,nodes:[]};const n=e.higher_better??!0,s=_=>n?_>=0:_<=0,r=gl(e),o=Xn();if(o&&a.trendsMobBridgeView==="list"){const _=Math.max(Math.abs(F(t.start_idr)??0),Math.abs(F(t.end_idr)??0),1),U=Math.max(...t.factors.map(C=>Math.abs(F(C.delta_idr)??0)),1);return{html:`<div class="trends-mob-bridge-list">${r.map((C,q)=>{const J=C.type==="base"||C.type==="end",V=s(C.val),G=Math.max(10,Math.min(100,Math.round(Math.abs(C.val)/(J?_:U)*100))),ne=C.type==="base"?"#475569":C.type==="end"?"#5266EB":V?"#0F6B43":"#B42318",se=J?"":V?"is-versus vs-pos":"is-versus vs-neg",K=Ee(C.val,!J);return`
          <button type="button" class="trends-mob-bridge-row${C.type==="base"?" is-base":C.type==="end"?" is-end":""}" data-trends-bridge-idx="${q}">
            <div class="trends-mob-bridge-top">
              <strong>${l(C.label)}</strong>
              <span class="tabular ${se}" style="font-weight:700;">${l(K)}</span>
            </div>
            <div class="trends-mob-bridge-track">
              <div class="trends-mob-bridge-fill" style="width:${G}%; background:${ne};"></div>
            </div>
            <div class="trends-mob-bridge-detail">${l(C.detail)}</div>
          </button>
        `}).join("")}</div>`,nodes:r}}const d=500,c=268,m=16,p=16,h=32,w=44,u=d-m-p,v=c-h-w,k=Math.min(0,...r.map(_=>_.y0)),P=Math.max(0,...r.map(_=>_.y1)),S=P>0?P*1.16:1,E=k<0?k*1.18:0,b=Math.max(1,S-E),L=_=>h+(S-_)/b*v,f=L(0),y=u/r.length,A=Math.min(54,Math.max(24,y*.62));let x=`<line x1="${m}" y1="${f.toFixed(1)}" x2="${d-p}" y2="${f.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;r.forEach((_,U)=>{const D=m+y*U+y/2,C=D-A/2,q=L(_.y1),J=L(_.y0),V=Math.max(4,J-q),G=s(_.val),ne=_.type==="base"?"#475569":_.type==="end"?"#5266EB":G?"#0F6B43":"#B42318";if(U<r.length-1){const $=(_.type==="base",_.val>=0?_.y1:_.y0),R=L($),Y=m+y*(U+1)+y/2-A/2;x+=`<line x1="${(C+A).toFixed(1)}" y1="${R.toFixed(1)}" x2="${Y.toFixed(1)}" y2="${R.toFixed(1)}" stroke="#94A3B8" stroke-dasharray="3,2" stroke-width="1"/>`}const se=_.type==="base"||_.type==="end",K=`${!se&&_.val>0?"+":""}${$t(_.val)}`,N=se?"#141D2E":G?"#0F6B43":"#B42318",Q=_.short.length>11?`${_.short.slice(0,10)}.`:_.short;x+=`<g class="trends-bridge-bar" data-trends-bridge-idx="${U}" role="button" tabindex="0" aria-label="${l(_.label)} ${l(Ee(_.val,!se))}"><rect x="${C.toFixed(1)}" y="${q.toFixed(1)}" width="${A.toFixed(1)}" height="${V.toFixed(1)}" rx="4" fill="${ne}"/><text x="${D.toFixed(1)}" y="${Math.max(14,q-7).toFixed(1)}" font-size="10" font-weight="700" fill="${N}" text-anchor="middle">${l(K)}</text><text x="${D.toFixed(1)}" y="${c-16}" font-size="9.5" font-weight="${_.type==="end"?"700":"500"}" fill="${_.type==="end"?"#141D2E":"#5B5876"}" text-anchor="middle">${l(Q)}</text></g>`});const j=`<svg class="trends-chart-svg" id="trends-bridge-svg"${o?' style="min-width:480px;"':""} viewBox="0 0 ${d} ${c}" role="img" aria-label="Grafik jembatan pendorong kinerja">${x}</svg>`;return{html:o?`<div class="trends-swipe-cue">Geser grafik jembatan ke samping untuk membaca seluruh faktor.</div><div class="trends-chart-scroll-x">${j}</div>`:j,nodes:r}}function vl(e,a,t){const s=pl()&&a.trendsMobSuppView==="cards",r=Math.max(0,e.period_labels.length-1),o=Math.min(Math.max(0,t),r),d=e.higher_better??!0,c=e.segments.length>1;if(s){const v=e.segments.map((E,b)=>{const L=E.values_idr[o]??null,f=re(E.prior_change_pct,!0,d),y=re(E.yoy_change_pct,!0,d),A=re(E.span_change_pct,!0,d);return`
          <button type="button" class="trends-mob-seg-card" data-trends-seg-idx="${b}" data-trends-period-idx="${o}">
            <div class="trends-mob-seg-top">
              <span class="trends-mob-seg-name">
                <span class="trends-legend-swatch" style="background:${pa(E,b)};"></span>
                <span>${l(E.label)}</span>
              </span>
              <span class="trends-mob-seg-val tabular">${l(Ee(L))}</span>
            </div>
            <div class="trends-mob-seg-metrics">
              <div class="trends-mob-seg-m">
                <small>Overhead</small>
                <strong class="tabular ${E.overhead_ratio_pct===null?"val-na":""}">${l(we(E.overhead_ratio_pct,!1))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>Periode Lalu</small>
                <strong class="tabular ${f}">${l(we(E.prior_change_pct,!0))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>YoY</small>
                <strong class="tabular ${y}">${l(we(E.yoy_change_pct,!0))}</strong>
              </div>
            </div>
            <div class="trends-mob-seg-foot">
              <span>${l(E.tag||e.segment_type_label)} | Tren rentang: <strong class="tabular ${A}">${l(we(E.span_change_pct,!0))}</strong></span>
              <span>Rincian</span>
            </div>
          </button>
        `}).join(""),k=e.totals_row,P=k.values_idr[o]??null,S=c?`
      <div class="trends-mob-seg-card is-total">
        <div class="trends-mob-seg-top">
          <span class="trends-mob-seg-name"><span>${l(k.label)}</span></span>
          <span class="trends-mob-seg-val tabular">${l(Ee(P))}</span>
        </div>
        <div class="trends-mob-seg-metrics">
          <div class="trends-mob-seg-m">
            <small>Overhead</small>
            <strong class="tabular ${k.overhead_ratio_pct===null?"val-na":""}">${l(we(k.overhead_ratio_pct,!1))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>Periode Lalu</small>
            <strong class="tabular ${re(k.prior_change_pct,!0,d)}">${l(we(k.prior_change_pct,!0))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>YoY</small>
            <strong class="tabular ${re(k.yoy_change_pct,!0,d)}">${l(we(k.yoy_change_pct,!0))}</strong>
          </div>
        </div>
        <div class="trends-mob-seg-foot">
          <span>Tren rentang: <strong class="tabular ${re(k.span_change_pct,!0,d)}">${l(we(k.span_change_pct,!0))}</strong></span>
          <span class="tabular">Porsi 100%</span>
        </div>
      </div>
    `:"";return`<div class="trends-mob-seg-cards">${v}${S}</div>`}const m=e.period_labels.map((v,k)=>`<th scope="col" class="num${k===r?" col-focus":""}">${l(Qn(v,!1,e.period_labels.length))}</th>`).join(""),p=e.segments.map((v,k)=>{const P=e.period_labels.map((S,E)=>{const b=v.values_idr[E]??null;return`<td class="num is-clickable-cell${E===r?" col-focus":""}${b===null?" val-na":""}" data-trends-seg-idx="${k}" data-trends-period-idx="${E}" role="button" tabindex="0" title="${l(`Klik untuk membuka rincian jurnal periode ${S}`)}">${l(Ee(b))}</td>`}).join("");return`
        <tr class="is-clickable" data-trends-seg-idx="${k}" data-trends-period-idx="${o}" role="button" tabindex="0">
          <th scope="row" class="trends-sticky-col">
            <div class="trends-row-seg">
              <span class="trends-legend-swatch" style="background:${pa(v,k)};"></span>
              <span>${l(v.label)}</span>
              ${v.tag?`<span class="trends-row-tag">${l(v.tag)}</span>`:""}
            </div>
          </th>
          ${P}
          <td class="num ${v.overhead_ratio_pct===null?"val-na":""}">${l(we(v.overhead_ratio_pct,!1))}</td>
          <td class="num ${re(v.prior_change_pct,!0,d)}">${l(we(v.prior_change_pct,!0))}</td>
          <td class="num ${re(v.yoy_change_pct,!0,d)}">${l(we(v.yoy_change_pct,!0))}</td>
          <td class="num ${re(v.span_change_pct,!0,d)}">${l(we(v.span_change_pct,!0))}</td>
        </tr>
      `}).join(""),h=e.totals_row,w=e.period_labels.map((v,k)=>`<td class="num${k===r?" col-focus":""}">${l(Ee(h.values_idr[k]??null))}</td>`).join(""),u=c?`<tr class="is-total">
        <th scope="row" class="trends-sticky-col">${l(h.label)}</th>
        ${w}
        <td class="num ${h.overhead_ratio_pct===null?"val-na":""}">${l(we(h.overhead_ratio_pct,!1))}</td>
        <td class="num ${re(h.prior_change_pct,!0,d)}">${l(we(h.prior_change_pct,!0))}</td>
        <td class="num ${re(h.yoy_change_pct,!0,d)}">${l(we(h.yoy_change_pct,!0))}</td>
        <td class="num ${re(h.span_change_pct,!0,d)}">${l(we(h.span_change_pct,!0))}</td>
      </tr>`:"";return`
    <div class="table-scroll">
      <table class="trends-fin-table" aria-label="Suplemen kinerja per ${l(e.segment_type_label)}">
        <thead>
          <tr>
            <th scope="col" class="trends-sticky-col">${l(e.segment_type_label)}</th>
            ${m}
            <th scope="col" class="num">Overhead</th>
            <th scope="col" class="num">Periode Lalu</th>
            <th scope="col" class="num">YoY</th>
            <th scope="col" class="num">Tren Rentang</th>
          </tr>
        </thead>
        <tbody>
          ${p}
          ${u}
        </tbody>
      </table>
    </div>
  `}function Zn(e){const a=e.trendsDrawerMeta,t=e.trendsDrilldownData;let n='<p class="subline">Pilih segmen atau batang jembatan pendorong untuk memeriksa rincian jurnal sumber.</p>';if(e.trendsDrilldownLoading)n=Ge(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(t){const s=t.variance_bridge.map(o=>`
        <div class="trends-drawer-stat">
          <small>${l(o.label)}</small>
          <strong class="tabular">${l(W(o.amount_idr))}</strong>
        </div>`).join(""),r=t.lines.map(o=>`
        <tr>
          <td style="white-space:nowrap;">${l(be(o.txn_date))}</td>
          <td>
            <strong>${l(o.doc_ref)}</strong>
            <div class="subline" style="margin:2px 0 0; font-size:0.74rem;">${l(o.counterparty)} | ${l(o.description)}</div>
          </td>
          <td class="num">${l(W(o.amount_idr))}</td>
        </tr>`).join("");n=`
      <div class="trends-tieout-banner ${t.summary.reconciled?"is-ok":"is-warn"}">
        <span>${t.summary.reconciled?"Rekonsiliasi Sumber Cocok (Rp 0)":`Selisih Rekonsiliasi: ${l(W(t.summary.reconciliation_diff_idr))}`}</span>
        <span class="tabular">${l(t.account_key)}</span>
      </div>
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Aktual Buku Besar</small><strong class="tabular">${l(W(t.summary.ledger_actual_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Anggaran</small><strong class="tabular">${l(W(t.summary.budget_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Selisih (BvA)</small><strong class="tabular ${re(t.summary.variance_idr,!0,!0)}">${l(W(t.summary.variance_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Jumlah Jurnal</small><strong class="tabular">${t.summary.line_count} baris</strong></div>
      </div>
      ${a!=null&&a.detail?`<p class="subline" style="margin:0 0 12px;">${l(a.detail)}</p>`:""}
      ${s?`<h4 class="trends-drawer-subhead">Jembatan Varians Akun</h4><div class="trends-drawer-meta">${s}</div>`:""}
      <div class="table-scroll">
        <table class="trends-fin-table" aria-label="Rincian jurnal sumber">
          <thead><tr><th>Tanggal</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th></tr></thead>
          <tbody>${r||'<tr><td colspan="3">Belum ada rincian jurnal untuk akun ini.</td></tr>'}</tbody>
        </table>
      </div>
    `}else a&&(n=`
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Pos Terpilih</small><strong class="tabular">${l(a.accountKey)}</strong></div>
        <div class="trends-drawer-stat"><small>Nilai Ringkasan</small><strong class="tabular">${l(Ee(a.amount))}</strong></div>
      </div>
      <p class="subline" style="margin:0;">${l(a.detail||"Rincian jurnal sumber belum tersedia pada periode ini.")}</p>
    `);return`
    <div class="trends-drawer-head">
      <div style="min-width:0;">
        <h3 id="trends-drawer-title">${l((a==null?void 0:a.title)??"Laci Audit Drill-Down")}</h3>
        <p>${l((a==null?void 0:a.subtitle)??"Verifikasi sumber jurnal Rp 0")}</p>
      </div>
      <button type="button" class="trends-drawer-close" id="btn-close-trends-drawer" aria-label="Tutup laci audit">&times;</button>
    </div>
    <div class="trends-drawer-body">${n}</div>
    <div class="trends-drawer-foot">
      <button type="button" class="btn btn-primary" id="btn-trends-ask-fiannce" ${a?"":"disabled"}>Tanya Fiannce tentang Pos Ini</button>
      <button type="button" class="btn" id="btn-trends-drawer-done">Tutup</button>
    </div>
  `}function za(e,a){const t=document.getElementById("trends-drawer-backdrop"),n=document.getElementById("trends-audit-drawer");return!t||!n?!1:(t.classList.toggle("is-open",e.trendsDrawerOpen),t.setAttribute("aria-hidden",String(!e.trendsDrawerOpen)),n.classList.toggle("is-open",e.trendsDrawerOpen),n.setAttribute("aria-hidden",String(!e.trendsDrawerOpen)),n.innerHTML=Zn(e),ei(n,e,a),!0)}function ei(e,a,t){var n,s,r;(n=e.querySelector("#btn-close-trends-drawer"))==null||n.addEventListener("click",()=>t.onCloseDrilldown()),(s=e.querySelector("#btn-trends-drawer-done"))==null||s.addEventListener("click",()=>t.onCloseDrilldown()),(r=e.querySelector("#btn-trends-ask-fiannce"))==null||r.addEventListener("click",()=>{a.trendsDrawerMeta&&t.onAskFiannce(a.trendsDrawerMeta)})}function yl(e){if(!e)return;const a=document.querySelector(".tonal-band .ctx-right");if(!a)return;const t=e.tie_out;a.innerHTML=`<span class="badge ${t.is_balanced?"is-ok":"is-warn"} tabular">Rekonsiliasi ${t.passed_count}/${t.total_count}${t.is_balanced?" Cocok (Rp 0)":""}</span>`}function ai(e){document.querySelectorAll("[data-trends-range]").forEach(a=>{const t=Number(a.dataset.trendsRange);a.setAttribute("aria-pressed",String(t===e))})}function We(e,a){if(e.activeTab!=="trends")return!1;const t=document.getElementById("workspace-slot");if(!t)return!1;ai(e.trendsRange);const n=t.querySelector("#trends-root");return n&&e.trendsLoading&&e.trendsData?(n.classList.add("is-refreshing"),n.setAttribute("aria-busy","true"),!0):(ti(t,e,a),yl(e.trendsData),!0)}function ti(e,a,t){var U,D,C,q,J;if(ul(),Oa=()=>{a.activeTab==="trends"&&document.getElementById("trends-root")&&We(a,t)},a.trendsLoading&&!a.trendsData){e.innerHTML=`
      <div class="card" aria-busy="true">
        ${Ge(6,"Memuat data tren perubahan dan suplemen kinerja...")}
      </div>
    `;return}if(a.trendsError&&!a.trendsData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.trendsError)}</p>
        <button type="button" class="btn btn-primary" id="btn-trends-retry">Coba Muat Ulang</button>
      </div>
    `,(U=e.querySelector("#btn-trends-retry"))==null||U.addEventListener("click",()=>void t.onReloadTrends());return}const n=a.trendsData;if(!n){e.innerHTML='<div class="state-box"><p>Belum ada data tren perubahan untuk cakupan dan periode ini.</p></div>';return}const s=n.higher_better??!0,r=n.metric_available!==!1,o=dl.has(a.trendsMetric)?"":a.trendsMetric,d=`<option value="" ${o===""?"selected":""}>Pos Lainnya...</option>`+ol.map(V=>`<optgroup label="${l(V.label)}">${V.items.map(G=>`<option value="${l(G.key)}" ${o===G.key?"selected":""}>${l(G.label)}</option>`).join("")}</optgroup>`).join(""),c=n.period_labels.length,m=a.trendsFocusedIdx!==null&&a.trendsFocusedIdx>=0&&a.trendsFocusedIdx<c?a.trendsFocusedIdx:Math.max(0,c-1),p=c>0?n.totals_idr[c-1]:null,h=c>0?n.period_labels[c-1]:n.period_id,w=re(n.span_change_pct??n.span_change_idr,!0,s),u=n.span_change_idr===null&&n.span_change_pct===null?'<span class="val-na">n.a.</span>':`<span class="tabular ${w}">${l(Ee(n.span_change_idr,!0))} (${l(we(n.span_change_pct,!0))})</span>`,v=bl(n,m,a.trendsMixMode),k=ml(n,m,a.trendsMixMode),P=fl(n,a),S=re(n.bridge.net_delta_idr,!0,s),E=n.bridge.available?`Selisih Bersih: ${Ee(n.bridge.net_delta_idr,!0)}`:"Basis belum tersedia",b={span:`Jembatan Pendorong (${n.bridge.start_label} ke ${n.bridge.end_label})`,mom:`Jembatan Periode Terakhir (${n.bridge.start_label} ke ${n.bridge.end_label})`,budget:`Jembatan Deviasi vs Anggaran (${n.bridge.end_label})`},L=n.segment_type_label!=="Pos Akun"?"Suplemen Segmen":n.segments.length>=2?"Rincian Pos Pembentuk":"Ringkasan Per Periode",f=vl(n,a,m),y=r?`<div class="trends-grid">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>Komposisi ${l(n.metric_label)} per ${l(n.segment_type_label)}</h2>
              <p class="subline">Ketuk atau pilih kolom periode untuk meninjau kontribusi rincian.</p>
            </div>
            <div class="seg-group" role="group" aria-label="Mode tampilan komposisi">
              <button type="button" class="seg-btn" data-trends-mix="rp" aria-pressed="${a.trendsMixMode==="rp"}">Nominal (Rp)</button>
              <button type="button" class="seg-btn" data-trends-mix="pct" aria-pressed="${a.trendsMixMode==="pct"}">Porsi (100%)</button>
            </div>
          </div>

          <div class="trends-chart-stage" id="trends-mix-stage">
            <div class="trends-dark-tooltip" id="trends-mix-tooltip" role="tooltip" aria-hidden="true"></div>
            ${v.needsSwipe?`<div class="trends-swipe-cue">Geser grafik ke samping untuk melihat seluruh ${c} periode.</div>`:""}
            <div class="trends-chart-scroll-x">
              ${v.svgHtml}
            </div>
          </div>

          ${k.stripHtml}
          <div class="trends-chart-legend">${k.legendHtml}</div>
        </article>

        <article class="card">
          <div class="card-head">
            <div>
              <h2>${l(b[a.trendsBridgeMode])}</h2>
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
              <span class="tabular">${l(E)}</span>
            </span>
          </div>
        </article>
      </div>`:`<article class="card" style="margin-bottom:18px;">
        <div class="state-box trends-unavail-box" id="trends-metric-unavail" role="status">
          <p><strong>${l(n.metric_label)}</strong> belum tersedia pada cakupan entitas ini.</p>
          <p class="subline" style="margin:6px 0 0;">${l(n.metric_unavailable_reason||"Pilih pos Laba Rugi atau Arus Kas, atau beralih ke Unit Induk untuk melihat data Neraca.")}</p>
        </div>
      </article>`;e.innerHTML=`
    <div id="trends-root" class="trends-root ${a.trendsLoading?"is-refreshing":""}" ${a.trendsLoading?'aria-busy="true"':""}>
      ${a.trendsError?`<div class="feedback-banner is-error" role="alert"><span>${l(a.trendsError)}</span><button type="button" class="btn" id="btn-trends-retry">Muat Ulang</button></div>`:""}

      <div class="trends-toolbar" aria-label="Pemilih pos tren utama">
        <div class="trends-toolbar-left">
          <span class="trends-toolbar-label" id="lbl-trends-metric">Pos Tren Utama</span>
          <div class="trends-metric-controls">
            <div class="seg-group" role="group" aria-labelledby="lbl-trends-metric">
              ${Yn.map(V=>`<button type="button" class="seg-btn" data-trends-metric="${V.key}" aria-pressed="${a.trendsMetric===V.key}">${l(V.label)}</button>`).join("")}
            </div>
            <select id="trends-metric-more" class="trends-metric-select" aria-label="Pilih pos keuangan lainnya">
              ${d}
            </select>
          </div>
        </div>
        <div class="trends-toolbar-right">
          <div class="trends-delta-pill">
            <span>${l(h)}: <strong class="tabular">${r?l(Ee(p)):'<span class="val-na">n.a.</span>'}</strong></span>
            <span>Rentang: ${r?u:'<span class="val-na">n.a.</span>'}</span>
          </div>
          <button
            type="button"
            class="btn btn-soft"
            id="btn-trends-export"
            ${a.trendsExporting?'disabled aria-busy="true"':""}
          >${a.trendsExporting?"Mengekspor...":"Ekspor Suplemen (.xlsx)"}</button>
        </div>
      </div>

      ${y}

      <article class="card">
        <div class="card-head">
          <h2 class="trends-supp-heading">${l(L)}</h2>
          ${r?`<div class="trends-mob-view-switch seg-group" role="group" aria-label="Tampilan suplemen ponsel">
                  <button type="button" class="seg-btn" data-trends-mob-view="cards" aria-pressed="${a.trendsMobSuppView==="cards"}">Kartu Ringkas</button>
                  <button type="button" class="seg-btn" data-trends-mob-view="table" aria-pressed="${a.trendsMobSuppView==="table"}">Tabel Penuh</button>
                </div>`:""}
        </div>
        ${r?f:`<div class="state-box trends-unavail-box" role="status"><p>${l(n.metric_unavailable_reason||"Suplemen segmen belum tersedia untuk pos ini pada cakupan entitas aktif.")}</p></div>`}
        <div class="trends-supplement-foot">
          <span>Warna hijau/merah khusus kolom pembanding versus. Nilai kosong ditampilkan sebagai "n.a.".</span>
          ${n.source_sha256?`<span class="tabular">Sumber SHA-256: ${l(n.source_sha256.slice(0,8))}</span>`:""}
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
  `,(D=e.querySelector("#btn-trends-retry"))==null||D.addEventListener("click",()=>void t.onReloadTrends()),(C=e.querySelector("#btn-trends-export"))==null||C.addEventListener("click",()=>void t.onExportXlsx()),e.querySelectorAll("[data-trends-metric]").forEach(V=>{V.addEventListener("click",()=>{const G=V.dataset.trendsMetric;G&&G!==a.trendsMetric&&t.onSelectMetric(G)})}),(q=e.querySelector("#trends-metric-more"))==null||q.addEventListener("change",V=>{const G=V.target.value;G&&G!==a.trendsMetric&&t.onSelectMetric(G)}),e.querySelectorAll("[data-trends-mix]").forEach(V=>{V.addEventListener("click",()=>{const G=V.dataset.trendsMix;G&&t.onSelectMixMode(G)})}),e.querySelectorAll("[data-trends-bridge]").forEach(V=>{V.addEventListener("click",()=>{const G=V.dataset.trendsBridge;G&&G!==a.trendsBridgeMode&&t.onSelectBridgeMode(G)})}),e.querySelectorAll("[data-trends-mob-bridge]").forEach(V=>{V.addEventListener("click",()=>{const G=V.dataset.trendsMobBridge;G&&G!==a.trendsMobBridgeView&&t.onSelectMobBridgeView(G)})}),e.querySelectorAll("[data-trends-mob-view]").forEach(V=>{V.addEventListener("click",()=>{const G=V.dataset.trendsMobView;G&&t.onSelectMobSuppView(G)})});const A=e.querySelector("#trends-mix-svg"),x=e.querySelector("#trends-mix-tooltip"),j=e.querySelector("#trends-mix-stage"),T=typeof window<"u"&&window.matchMedia("(hover: hover)").matches;A==null||A.querySelectorAll("[data-trends-col]").forEach(V=>{const G=Number(V.dataset.trendsCol??0);T&&x&&j&&(V.addEventListener("mouseenter",()=>{A.classList.add("has-hover"),V.classList.add("is-hovered");const se=F(n.totals_idr[G])??0,K=G>0?F(n.totals_idr[G-1]):null,N=n.segments.reduce((I,O)=>I+Math.abs(F(O.values_idr[G])??0),0);let Q="n.a.",$="#9CB4E8";if(K!==null&&Math.abs(K)>=.005){const I=(se-K)/Math.abs(K)*100;Q=oe(I,!0),$=I>.004?"#86EFAC":I<-.004?"#FCA5A5":"#9CB4E8"}const R=n.segments.map((I,O)=>{const ie=F(I.values_idr[G])??0,de=N>=.005?`${(Math.abs(ie)/N*100).toFixed(1).replace(".",",")}%`:"n.a.";return`
              <div class="trends-tt-row">
                <span><i class="trends-tt-dot" style="background:${pa(I,O)};"></i>${l(I.label)}</span>
                <strong class="tabular">${l(Ee(ie))} (${l(de)})</strong>
              </div>
            `}).join("");x.innerHTML=`<div class="trends-tt-title"><span>${l(n.period_labels[G]??"")}</span><span class="tabular">${l(Ee(se))}</span></div>`+R+`<div class="trends-tt-foot"><span>vs Periode Lalu</span><strong style="color:${$};">${l(Q)}</strong></div>`;const Y=j.getBoundingClientRect(),ee=V.getBoundingClientRect(),te=x.offsetWidth||340,Z=ee.left-Y.left+ee.width/2-te/2,M=Math.max(8,Math.min(Math.max(8,Y.width-te-8),Z));x.style.left=`${M}px`,x.style.top="10px",x.classList.add("is-visible"),x.setAttribute("aria-hidden","false")}),V.addEventListener("mouseleave",()=>{A.classList.remove("has-hover"),V.classList.remove("is-hovered"),x.classList.remove("is-visible"),x.setAttribute("aria-hidden","true")}));const ne=()=>t.onSelectFocusedIdx(G);V.addEventListener("click",ne),V.addEventListener("keydown",se=>{(se.key==="Enter"||se.key===" ")&&(se.preventDefault(),ne())})}),e.querySelectorAll("[data-trends-bridge-idx]").forEach(V=>{const G=()=>{const ne=Number(V.dataset.trendsBridgeIdx??0),se=P.nodes[ne];if(!se)return;const K=Math.max(0,n.period_ids.length-1);t.onOpenDrilldown({title:`Faktor Pendorong: ${se.label}`,subtitle:`${n.metric_label} | ${n.entity_name}`,amount:String(se.val),detail:se.detail,entityId:se.entityId,accountKey:se.accountKey,periodId:n.period_ids[K]||n.period_id})};V.addEventListener("click",G),V.addEventListener("keydown",ne=>{(ne.key==="Enter"||ne.key===" ")&&(ne.preventDefault(),G())})}),e.querySelectorAll("[data-trends-seg-idx]").forEach(V=>{const G=ne=>{ne.stopPropagation();const se=Number(V.dataset.trendsSegIdx??0),K=n.segments[se];if(!K)return;const N=V.dataset.trendsPeriodIdx,Q=N!==void 0&&Number.isFinite(Number(N))?Math.min(Math.max(0,Number(N)),Math.max(0,c-1)):m,$=n.period_labels[Q]??h,R=n.period_ids[Q]??n.period_id,Y=K.values_idr[Q]??null;t.onOpenDrilldown({title:K.label,subtitle:`${n.segment_type_label} | ${n.metric_label} | ${$}`,amount:Y,detail:K.is_elimination?"Baris eliminasi transaksi antarunit untuk menjaga konsolidasi grup seimbang Rp 0.":`Rincian sumber jurnal ${K.label} untuk pos ${n.metric_label} periode ${$}.`,entityId:K.entity_id||n.entity_id,accountKey:K.drilldown_account_key||Jn[n.metric],periodId:R})};V.addEventListener("click",G),V.addEventListener("keydown",ne=>{(ne.key==="Enter"||ne.key===" ")&&(ne.preventDefault(),G(ne))})}),(J=e.querySelector("#trends-drawer-backdrop"))==null||J.addEventListener("click",()=>t.onCloseDrilldown());const _=e.querySelector("#trends-audit-drawer");_&&ei(_,a,t)}const Xa=document.getElementById("app"),i=gn();let La=0,Ta=0,Ca=0,oa=0,Ma=0,Da=0,Ra=0,Ba=0,ga=0,Ia=0,$a=null,_a=null,ca=null,De=null;function ni(){_a!==null&&(window.clearTimeout(_a),_a=null)}function Zt(){try{return new Intl.DateTimeFormat("id-ID",{hour:"2-digit",minute:"2-digit"}).format(new Date)}catch{return""}}function B(e,a){i.feedback={tone:e,text:a}}function _t(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function ii(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function hl(e){const a=document.getElementById("print-report");if(!a)return;ii();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const s=e==="landscape"?193:280,r=s*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(o=>{const d=o.querySelector(".print-chapter-fit");if(!d)return;const c=Math.max(d.scrollHeight,d.getBoundingClientRect().height);if(c>r&&c>0){const m=Math.max(.48,Math.min(1,(r-2)/c));d.style.transform=`scale(${m.toFixed(4)})`,d.style.transformOrigin="top left",d.style.width=`${(100/m).toFixed(3)}%`,o.style.height=`${s}mm`,o.style.overflow="hidden",o.dataset.printScale=m.toFixed(4)}else o.style.maxHeight=`${s}mm`,o.style.overflow="hidden",o.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function en(e,a){a?i.kpiSlots[e]=a:delete i.kpiSlots[e],hi(i.kpiSlots)}function si(){ni(),va(null),Se();const e=i.demoStatus,a=i.onboardingStatus;Object.assign(i,gn()),i.demoStatus=e,i.onboardingStatus=a,ca=null;const t=document.getElementById("print-report");t&&(t.innerHTML="")}function X(e){return e instanceof Ye&&e.status===401?(si(),B("error",e.detail),g(),!0):!1}function Fa(){const e=He(i);if(!e)return;const a=Ya();a.includes(i.cycle)||(i.cycle=a[0]),e.periods.length>0&&(i.period=qa(i.period,i.cycle,e.periods))}async function qe(){var a;if(!i.session||!i.companyId||!i.entityId)return;const e=++La;i.monLoading=!0,i.monError=null,g();try{const[t,n,s,r,o]=await Promise.all([H.getMonitoringOverview(i.companyId,i.entityId,{start_date:i.monStartDate,end_date:i.monEndDate}),H.getMonitoringPayables(i.companyId,i.entityId,{status:i.monStatusFilter,search:i.monSearch||void 0}),H.getMonitoringInvoiceDrafts(i.companyId,i.entityId,"all").catch(()=>null),H.getMonitoringAr(i.companyId,i.entityId).catch(()=>null),H.getBankRecon(i.companyId,i.entityId).catch(()=>null)]);if(e!==La)return;i.monOverview=t,i.monPayables=n,i.monInvoiceDrafts=s,i.monArAging=r,i.monBankRecon=o;const d=i.monChartMode==="monthly"?((a=t.monthly_series)==null?void 0:a.length)??0:i.monChartMode==="daily"?t.daily_series.length:t.weekly_series.length;i.monChartIdx=Math.max(0,d-1),n.invoices.length>0&&!n.invoices.some(c=>c.invoice_id===i.monSelectedInvoiceId)&&(i.monSelectedInvoiceId=n.invoices[0].invoice_id)}catch(t){if(e!==La||X(t))return;i.monError=t instanceof Error?t.message:"Gagal memuat data pemantauan kas."}finally{e===La&&(i.monLoading=!1,g())}}const kl=24,Re=new Map,Wa=new Map;function $l(){return`${i.companyId}|${i.entityId}|${i.cycle}|${i.period}|${i.trendsRange}|${i.trendsMetric}|${i.trendsBridgeMode}`}function ma(){return`${i.companyId}::${i.entityId}::${i.cycle}::${i.period}`}function Se(){Re.clear(),Wa.clear()}function an(e,a){for(Re.has(e)&&Re.delete(e),Re.set(e,a);Re.size>kl;){const t=Re.keys().next().value;if(t===void 0)break;Re.delete(t)}}function tn(e,a){var r,o,d;i.closeChecklist=a,i.workspace=e,$a=ma(),i.draft=$i(e.draft),i.draftDirty=!1,i.conflict409=null,i.simResult=null,i.simError=null,i.lastRun=null,i.repSelectedPubId=null,i.repPublication=null,i.repPubError=null;const t=((o=(r=e.report.comparison)==null?void 0:r.trend_series)==null?void 0:o.labels.length)??0;i.repTrendIdx=Math.max(0,t-1);const n=e.report.sections.some(c=>c.key==="Ringkasan_Grup");i.analystSubTab==="Ringkasan_Grup"&&!n&&(i.analystSubTab="Laba_Rugi");const s=e.report.sections.find(c=>c.key===i.analystSubTab)??e.report.sections[0];i.selectedRowKey=((d=s==null?void 0:s.rows[0])==null?void 0:d.key)??null}async function li(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=ma(),a=Re.get(e);if(!i.closeChecklist)if(a!=null&&a.closeChecklist)i.closeChecklist=a.closeChecklist,g();else{const t=oa;H.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).then(n=>{if(t!==oa||ma()!==e)return;i.closeChecklist=n;const s=Re.get(e);s&&(s.closeChecklist=n),i.activeTab==="analyst"&&g()}).catch(()=>{})}ra()}function Lt(){return i.workspace&&$a===ma()?Promise.resolve():Ke(!0,!1)}async function Ke(e=!1,a=!1){if(!i.session||!i.companyId||!i.entityId)return;i.draftDirty&&!e&&B("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const t=ma(),n=++oa;if(!a){const r=Re.get(t);if(r){i.workLoading=!1,i.workError=null,tn(r.workspace,r.closeChecklist),an(t,r),g(),i.activeTab==="analyst"&&li();return}}i.workLoading=!0,i.workError=null,g();const s=i.activeTab==="analyst";try{const[r,o]=await Promise.all([H.getWorkspace(i.companyId,i.entityId,i.cycle,i.period),s?H.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).catch(()=>null):Promise.resolve(null)]);if(n!==oa)return;an(t,{workspace:r,closeChecklist:o}),tn(r,o)}catch(r){if(n!==oa||X(r))return;i.workError=r instanceof Error?r.message:"Gagal memuat kertas kerja analis."}finally{n===oa&&(i.workLoading=!1,g())}}async function nn(e){var t,n;const a=++Ma;if(i.repSelectedPubId=e,i.repPubError=null,!e){i.repPublication=null,i.repPubLoading=!1,g();return}i.repPubLoading=!0,g();try{const s=await H.getPublication(i.companyId,i.entityId,i.cycle,i.period,e);if(a!==Ma)return;i.repPublication=s;const r=((n=(t=s.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;i.repTrendIdx=Math.max(0,r-1)}catch(s){if(a!==Ma||X(s))return;i.repPubError=s instanceof Error?s.message:"Gagal memuat edisi terbitan."}finally{a===Ma&&(i.repPubLoading=!1,g())}}function ri(e,a,t){const n=e;n[a]=t}function sn(e,a){if(!i.planData)return;const t=i.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?i.planData.scenarios[t]=e:i.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(i.planData.scenario_comparison=a)}function _l(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function ln(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function Ua(){var o,d,c;const e=((o=i.planData)==null?void 0:o.scenarios.find(m=>m.scenario_key===i.planScenarioKey))??((d=i.planData)==null?void 0:d.scenarios[0]);if(!e){i.planDraftDrivers={},i.planDraftMethod=ln(i.planMode),i.planDraftMethodConfig=null,i.planDraftOverrides={},i.planDirty=!1;return}const a=Hn(e,{},(c=i.planData)==null?void 0:c.scored_drivers),t={...e.drivers};for(const m of a)ri(t,m.key,m.value);i.planDraftDrivers=t;const n=_l(e.method_config);i.planDraftMethodConfig=n;const s=e.active_method??(i.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;i.planDraftMethod=ln(i.planMode,s);const r={};for(const[m,p]of Object.entries(e.overrides??{}))r[m]={...p};i.planDraftOverrides=r,i.planDirty=!1}function wl(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=F(i.planDraftDrivers.revenue_growth_pct)??0,n=F(i.planDraftDrivers.cogs_ratio_pct)??40,s=F(i.planDraftDrivers.opex_change_pct)??2,r=Math.round(F(i.planDraftDrivers.working_capital_days)??-6),o={},d=o,c=e.drivers;for(const[p,h]of Object.entries(c))h!==void 0&&(d[p]=h);if(a)o.revenue_growth_pct=t.toFixed(2),o.cogs_ratio_pct=n.toFixed(2),o.opex_change_pct=s.toFixed(2),o.working_capital_days=String(r),"volume_growth_pct"in c&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(o.fixed_cost_growth_pct=s.toFixed(2));else if("volume_growth_pct"in d&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(o.fixed_cost_growth_pct=s.toFixed(2)),"ar_days"in d&&"ap_days"in d){const p=Math.max(0,Math.round(F(o.ap_days)??24)),h=Math.max(0,Math.min(180,p+r));o.ar_days=String(h)}const m={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,method:i.planDraftMethod,drivers:o,overrides:i.planDraftOverrides};if(i.planDraftMethodConfig){const p={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(h=>({key:h.key,label:h.label,coa_code:h.coa_code,monthly_idr:h.monthly_idr,justification:h.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}};m.method_config=p}return a&&(m.plan_mode=i.planMode,m.cadence=i.planCadence),m}async function Fe(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Ta;i.planLoading=!0,i.planError=null,g();try{const a=await H.getPlanning(i.companyId,i.entityId,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:void 0,plan_mode:i.planMode,cadence:i.planCadence});if(e!==Ta)return;if(i.planData=a,a.fiscal_year&&(i.planFiscalYear=a.fiscal_year),i.planMode==="forecast"&&a.cutoff_period&&(i.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===i.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(i.planScenarioKey=t)}Ua()}catch(a){if(e!==Ta||X(a))return;i.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===Ta&&(i.planLoading=!1,g())}}async function Ne(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Ca;i.planSourceLoading=!0,g();try{const a=await H.getSources(i.companyId,i.entityId);if(e!==Ca)return;i.planSourceData=a}catch(a){if(e!==Ca||X(a))return;B("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===Ca&&(i.planSourceLoading=!1,g())}}async function xl(){const[e,a]=await Promise.all([H.getDemoStatus().catch(()=>({demo_enabled:!1,roles:[]})),H.getOnboardingStatus().catch(()=>null)]);i.demoStatus=e,a&&(i.onboardingStatus=a),i.session||g()}async function ze(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Da;i.notifLoading=!0,i.notifDrawerOpen&&g();try{const a=await H.getNotifications(i.companyId,i.entityId,{status:i.notifStatusFilter,category:i.notifCategoryFilter});if(e!==Da)return;i.notifUnreadCount=a.unread_count,i.notifItems=a.items}catch(a){if(e!==Da||X(a))return}finally{e===Da&&(i.notifLoading=!1,g())}}async function Ze(){if(!i.session)return;const e=++Ra;i.approvalsLoading=!0,i.notifDrawerOpen&&i.pendingApprovals.length===0&&g();try{const a=await H.listPendingApprovals({entity_id:"",status:"pending",limit:50});if(e!==Ra)return;i.pendingApprovals=Array.isArray(a.items)?a.items:[]}catch(a){if(e!==Ra||X(a))return}finally{e===Ra&&(i.approvalsLoading=!1,g())}}async function Sl(e,a,t){if(!(!i.session||i.session.is_demo||i.approvalBusyCode)){i.approvalBusyCode=e,g();try{const n=t?{decision:a,note:t}:{decision:a},s=await H.decideApprovalTicket(e,n);B(a==="approve"?"ok":"info",s.message||`Tiket ${e} berhasil ${a==="approve"?"disetujui":"ditolak"}.`),Se(),await Ze(),i.workspace&&await Ke(!0,!0)}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:`Gagal memproses keputusan untuk tiket ${e}.`)}finally{i.approvalBusyCode=null,g()}}}async function lt(e){const a=e||i.adminAlertEntityId||i.entityId||i.companyId;if(!(!i.session||!i.companyId||!a)){i.adminAlertEntityId=a,i.alertRulesLoading=!0,g();try{const t=await H.getAlertRules(i.companyId,a);i.alertRulesCanEdit=t.can_edit,i.alertRulesIsCustomized=!!t.is_customized,i.alertRules=t.rules,i.waBinding=t.wa_binding}catch(t){if(X(t))return}finally{i.alertRulesLoading=!1,g()}}}async function ra(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=++Ba,a=i.companyId,t=i.entityId,n=/^\d{4}-\d{2}$/.test(i.period)?i.period:void 0;i.entityNotesLoading=!0,i.entityNotesError=null,i.activeTab==="analyst"&&Ue(i,$e)||g();try{const s=await H.listEntityContextNotes(a,t,{period_id:n,include_inactive:!1});if(e!==Ba||i.companyId!==a||i.entityId!==t)return;i.entityContextNotes=s.notes}catch(s){if(e!==Ba||X(s))return;i.entityNotesError=s instanceof Error?s.message:"Gagal memuat catatan konteks unit."}finally{e===Ba&&(i.entityNotesLoading=!1,i.activeTab==="analyst"&&Ue(i,$e)||g())}}async function sa(){var e;if((e=i.session)!=null&&e.is_admin){i.adminContextLoading=!0,i.adminContextError=null,g();try{const a=await H.listAdminContext({include_inactive:!0});i.adminContextEntries=a.entries}catch(a){if(X(a))return;i.adminContextError=a instanceof Error?a.message:"Gagal memuat entri konteks perusahaan."}finally{i.adminContextLoading=!1,g()}}}async function rt(){var e;if((e=i.session)!=null&&e.is_admin){i.adminTracesLoading=!0,i.adminTracesError=null,g();try{i.adminLlmTraces=await H.listAdminLlmTraces(50),i.adminExpandedTraceId=null}catch(a){if(X(a))return;i.adminTracesError=a instanceof Error?a.message:"Gagal memuat kuota dan jejak LLM."}finally{i.adminTracesLoading=!1,g()}}}async function fa(){var e;if((e=i.session)!=null&&e.is_admin){i.adminKnowledgeLoading=!0,i.adminSemanticLoading=!0,i.adminKnowledgeError=null,i.adminSemanticError=null,g();try{const[a,t]=await Promise.all([H.listKnowledgeDocs().catch(n=>(X(n)||(i.adminKnowledgeError=n instanceof Error?n.message:"Gagal memuat dokumen pengetahuan perusahaan."),null)),H.listSemanticMetrics().catch(n=>(X(n)||(i.adminSemanticError=n instanceof Error?n.message:"Gagal memuat kamus metrik resmi."),null))]);a&&(i.adminKnowledgeDocs=Array.isArray(a.items)?a.items:[]),t&&(i.adminSemanticVersion=t.version??"",i.adminSemanticMetrics=Array.isArray(t.metrics)?t.metrics:[])}finally{i.adminKnowledgeLoading=!1,i.adminSemanticLoading=!1,g()}}}async function la(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLlmProfilesLoading=!0,g();try{const[a,t]=await Promise.all([H.getAdminLlmProfiles(),H.getAdminLlmConfig().catch(()=>null)]);i.adminLlmProfiles=a.profiles,i.adminLlmChain=a.chain,t&&(i.adminLlmConfig=t)}catch(a){if(X(a))return;B("error",a instanceof Error?a.message:"Gagal memuat profil penyedia LLM.")}finally{i.adminLlmProfilesLoading=!1,g()}}}async function ja(){var e;if((e=i.session)!=null&&e.is_admin){i.adminSchedulerLoading=!0,g();try{i.adminScheduler=await H.getAdminScheduler()}catch(a){if(X(a))return;B("error",a instanceof Error?a.message:"Gagal memuat status penjadwal WIB.")}finally{i.adminSchedulerLoading=!1,g()}}}async function ot(){var e;if((e=i.session)!=null&&e.is_admin){i.adminBotStatusLoading=!0,g();try{i.adminBotStatus=await H.getAdminBotStatus()}catch(a){if(X(a))return;B("error",a instanceof Error?a.message:"Gagal memeriksa status gateway WhatsApp.")}finally{i.adminBotStatusLoading=!1,g()}}}async function ea(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLoading=!0,g();try{const[a,t,n,s,r,o]=await Promise.all([H.getAdminUsers(),H.getAdminEntities(),H.getAdminLlmProfiles().catch(()=>null),H.getAdminLlmConfig().catch(()=>null),H.getAdminScheduler().catch(()=>null),H.getAdminBotStatus().catch(()=>null)]);i.adminUsers=a.users,i.adminEntities=t.entities,n&&(i.adminLlmProfiles=n.profiles,i.adminLlmChain=n.chain),s&&(i.adminLlmConfig=s),r&&(i.adminScheduler=r),o&&(i.adminBotStatus=o)}catch(a){if(X(a))return;B("error",a instanceof Error?a.message:"Gagal memuat data Admin.")}finally{i.adminLoading=!1,g()}}}async function Ve(e=!1){if(!i.session||!i.companyId||!i.entityId)return;const a=$l();if(!e){const n=Wa.get(a);if(n){++ga,i.trendsData=n,i.trendsLoading=!1,i.trendsError=null;const s=n.period_labels.length;s>0&&(i.trendsFocusedIdx===null||i.trendsFocusedIdx>=s)&&(i.trendsFocusedIdx=s-1),We(i,Le)||g();return}}const t=++ga;i.trendsLoading=!0,i.trendsError=null,We(i,Le)||g();try{const n=await H.getTrendsEarningsSupplement({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period||void 0,range_months:i.trendsRange,metric:i.trendsMetric,bridge_mode:i.trendsBridgeMode});if(t!==ga)return;Wa.set(a,n),i.trendsData=n;const s=n.period_labels.length;s>0&&(i.trendsFocusedIdx===null||i.trendsFocusedIdx>=s)&&(i.trendsFocusedIdx=s-1)}catch(n){if(t!==ga||X(n))return;i.trendsError=n instanceof Error?n.message:"Gagal memuat data tren perubahan kinerja."}finally{t===ga&&(i.trendsLoading=!1,We(i,Le)||g())}}async function El(e){var t,n;const a=++Ia;i.trendsDrawerMeta=e,i.trendsDrawerOpen=!0,i.trendsDrilldownLoading=!0,i.trendsDrilldownData=null,za(i,Le)||g(),(t=document.getElementById("workspace-slot"))==null||t.classList.remove("ws-enter"),(n=document.getElementById("btn-close-trends-drawer"))==null||n.focus({preventScroll:!0});try{const s=await H.getAccountDrilldown(i.companyId,e.entityId||i.entityId,i.cycle,e.periodId||i.period,e.accountKey);if(a!==Ia)return;i.trendsDrilldownData=s}catch(s){if(a!==Ia||X(s))return;B("error",s instanceof Error?s.message:"Gagal memuat rincian jurnal sumber.")}finally{a===Ia&&(i.trendsDrilldownLoading=!1,za(i,Le)||g())}}async function Al(){if(!(!i.session||!i.companyId||!i.entityId||i.trendsExporting)){i.trendsExporting=!0,g();try{const e=`veriFAT_Tren_${i.entityId}_${i.period}_${i.trendsMetric}.xlsx`;await H.downloadTrendsSupplementXlsx({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period||void 0,range_months:i.trendsRange,metric:i.trendsMetric,bridge_mode:i.trendsBridgeMode},e),B("ok",`Berkas Excel (${e}) berhasil diunduh.`)}catch(e){if(X(e))return;B("error",e instanceof Error?e.message:"Gagal mengekspor suplemen tren perubahan.")}finally{i.trendsExporting=!1,g()}}}async function Ka(){i.activeTab==="monitoring"?await qe():i.activeTab==="planning"?i.planSubView==="whatif"?await Lt():await Promise.all([Fe(),Ne()]):i.activeTab==="trends"?await Ve():i.activeTab==="admin"?await ea():await Ke(!0)}function rn(){i.draftDirty||(i.draftDirty=!0,Xa.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function oi(){var a;const e=i.monSelectedInvoiceId;if(e){const t=Xa.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function di(){var a;const e=i.selectedRowKey;if(e){const t=Xa.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function dt(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function ka(){const e=He(i);if(!e){i.assistantCycle=i.cycle,i.assistantPeriod=i.period;return}const a=Ya();i.assistantCycle=a.includes(i.cycle)?i.cycle:a[0],i.assistantPeriod=e.periods.length>0?qa(i.period,i.assistantCycle,e.periods):i.period}const je={async onLogin(e,a){i.feedback=null;try{const t=await H.login({username:e,password:a});i.session=t.session;const n=t.session.scopes[0];if(!n){B("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),g();return}i.companyId=n.company_id,i.entityId=n.entity_id,Fa(),ka(),i.activeTab="monitoring",ca=null,B("ok",`Selamat datang, ${t.session.full_name}.`),g(),ze(),Ze(),await Ka()}catch(t){B("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),g()}},async onDemoLogin(e){i.feedback=null;try{const a=await H.demoLogin(e);i.session=a.session;const t=a.session.scopes[0];if(!t){B("warn","Akun demo belum memiliki cakupan entitas."),g();return}i.companyId=t.company_id,i.entityId=t.entity_id,Fa(),ka(),i.activeTab="monitoring",ca=null,B("info",`Masuk dalam Mode Demo (Baca Saja): ${a.session.full_name}.`),g(),ze(),Ze(),await Ka()}catch(a){B("error",a instanceof Error?a.message:"Gagal masuk ke mode demo."),g()}},async onBootstrapOnboarding(e){var a;i.feedback=null,i.onboardingSubmitting=!0,g();try{const t=await H.bootstrapOnboarding(e);i.session=t.session,i.onboardingStatus={initialized:!0,demo_enabled:!!((a=i.demoStatus)!=null&&a.demo_enabled),has_admin_user:!0,company_id:t.session.company_id,company_name:e.company_name};const n=t.session.scopes[0];n&&(i.companyId=n.company_id,i.entityId=n.entity_id,Fa(),ka()),i.activeTab="monitoring",ca=null,B("ok",`Perusahaan ${e.company_name} berhasil diinisialisasi. Selamat datang, ${t.session.full_name}.`),g(),ze(),Ze(),await Ka()}catch(t){B("error",t instanceof Error?t.message:"Gagal melakukan aktivasi perusahaan baru."),g()}finally{i.onboardingSubmitting=!1}},async onLogout(){try{await H.logout()}catch{}si(),B("info","Anda telah keluar dari sesi veriFAT Web."),g()},onSelectTab(e){i.activeTab=e,i.unitPopoverOpen=!1,i.analystDropdownOpen=!1,i.mobileAnalystSheetOpen=!1,i.mobileSheetOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.trendsDrawerOpen=!1,i.planCommitModalOpen=!1,i.feedback=null,g(),e==="monitoring"&&!i.monOverview?qe():e==="planning"?i.planSubView==="whatif"?Lt():(i.planData||Fe(),i.planSourceData||Ne()):e==="trends"?i.trendsData||Ve():e==="admin"?ea():(e==="analyst"||e==="reporting")&&(i.workspace?e==="analyst"&&li():Ke(!0,!1))},onSelectEntity(e,a){e!==i.companyId&&Wa.clear(),i.companyId=e,i.entityId=a,i.unitPopoverOpen=!1,i.analystDropdownOpen=!1,i.mobileAnalystSheetOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.trendsDrawerOpen=!1,i.planCommitModalOpen=!1,Fa(),ka(),i.monOverview=null,i.monPayables=null,i.trendsData=null,i.trendsError=null,i.trendsFocusedIdx=null,i.trendsDrilldownData=null,i.trendsDrawerMeta=null,i.planData=null,i.planSourceData=null,i.planUploadPreview=null,i.planErpResult=null,i.planDirty=!1,i.workspace=null,$a=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.notifItems=[],i.alertRules=[],i.entityContextNotes=[],i.entityNoteEditingId=null,i.entityNotesError=null,i.assistantError=null,i.feedback=null,g(),Me(i,{scrollBottom:!1}),ze(),Ze(),Ka()},onSelectCycle(e){i.cycle=e,i.unitPopoverOpen=!1,i.analystDrawerOpen=!1;const a=He(i);a&&a.periods.length>0&&(i.period=qa(i.period,e,a.periods)),i.workspace=null,$a=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.trendsData=null,i.trendsFocusedIdx=null,i.trendsDrawerOpen=!1,g(),i.activeTab==="trends"?Ve():(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&Ke(!0)},onSelectPeriod(e){i.period=e,i.analystDrawerOpen=!1,i.workspace=null,$a=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.entityNoteEditingId=null,i.trendsData=null,i.trendsFocusedIdx=null,i.trendsDrawerOpen=!1,g(),i.activeTab==="trends"?Ve():(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&Ke(!0)},onSelectTrendsRange(e){i.trendsRange!==e&&(i.trendsRange=e,i.trendsFocusedIdx=null,ai(e),Ve())},onToggleUnitPopover(e){var a;i.unitPopoverOpen=e,e&&(i.analystDropdownOpen=!1,gt(!1)),bt(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleAnalystDropdown(e){var a;i.analystDropdownOpen=e,e&&(i.unitPopoverOpen=!1,bt(!1)),gt(e),e||(a=document.getElementById("btn-analyst-dropdown"))==null||a.focus()},onToggleMobileSheet(e){var a,t;i.mobileSheetOpen=e,e&&(i.mobileAnalystSheetOpen=!1,Ut(!1)),qt(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()},onToggleMobileAnalystSheet(e){var a,t;i.mobileAnalystSheetOpen=e,e&&(i.mobileSheetOpen=!1,qt(!1)),Ut(e),e?(a=document.getElementById("btn-close-analyst-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-analyst"))==null||t.focus()},onToggleNotifDrawer(e){var a,t;i.notifDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1),Ot(e),e?(ze(),Ze(),(a=document.getElementById("btn-close-notif"))==null||a.focus()):(t=document.getElementById("btn-notif-bell"))==null||t.focus()},onToggleAssistant(e){var a;if(ni(),e){i.assistantClosing=!1,i.assistantOpen=!0,i.unitPopoverOpen=!1,i.mobileSheetOpen=!1,i.notifDrawerOpen=!1,Ot(!1),Me(i,{forceScrollBottom:!0})||g(),window.setTimeout(()=>{const t=document.getElementById("assistant-input");t&&!t.disabled&&t.focus()},40);return}i.assistantOpen=!1,i.assistantClosing=!0,Me(i,{scrollBottom:!1})?_a=window.setTimeout(()=>{i.assistantClosing=!1,Me(i,{scrollBottom:!1}),_a=null},220):(i.assistantClosing=!1,g()),(a=document.getElementById("assistant-launcher"))==null||a.focus()},onToggleAssistantExpand(e){i.assistantExpanded=e,Me(i,{scrollBottom:!1})||g()},onToggleAssistantQuickPrompts(e){i.assistantQuickPromptsOpen=e,Me(i,{scrollBottom:!1})||g()},onChangeAssistantCycle(e){const a=He(i);i.assistantCycle=e,a&&a.periods.length>0&&(i.assistantPeriod=qa(i.assistantPeriod,e,a.periods)),Me(i,{scrollBottom:!1})},onChangeAssistantPeriod(e){i.assistantPeriod=e,Me(i,{scrollBottom:!1})},async onSendAssistantMessage(e){if(i.assistantSending||!i.session)return;const a=e.trim();if(!a)return;const t=i.companyId,n=i.entityId,s=i.assistantCycle,r=i.assistantPeriod;i.assistantThread.push({kind:"message",id:`u-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"user",text:a,timestamp:Zt(),entity_id:n,period_id:r}),i.assistantSending=!0,i.assistantError=null,Me(i,{forceScrollBottom:!0})||g();try{const o=await H.sendAssistantChat({message:a,company_id:t,entity_id:n,cycle:s,period_id:r});if(!i.session)return;i.assistantThread.push({kind:"message",id:`b-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"bot",text:o.reply_text,timestamp:Zt(),entity_id:o.entity_id||n,period_id:o.period_id||r,llm_mode:o.llm_mode,graph_used:o.graph_used,tools_called:o.tools_called,citations:Array.isArray(o.citations)?o.citations:[],entities_analyzed:Array.isArray(o.entities_analyzed)?o.entities_analyzed:[],source_sha256:o.source_sha256,audit_status:o.audit_status,blocked:o.blocked,security_category:o.security_category})}catch(o){if(X(o))return;o instanceof Ye&&o.status===429?i.assistantError=o.detail||"Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai.":i.assistantError=o instanceof Error?o.message:"Gagal memperoleh jawaban dari Fiannce."}finally{i.assistantSending=!1,i.session&&(Me(i)||g())}},async onChangeNotifFilter(e,a){i.notifStatusFilter=e,i.notifCategoryFilter=a,await ze()},async onActNotification(e,a){try{await H.actOnNotification(i.companyId,i.entityId,e,a),B("ok",a.action==="resolve"?"Notifikasi ditandai selesai.":a.action==="snooze"?"Notifikasi ditunda selama 24 jam.":"Notifikasi ditandai sudah dibaca."),await ze()}catch(t){if(X(t))return;B("error",t instanceof Error?t.message:"Gagal memperbarui status notifikasi."),g()}},async onEvaluateAlerts(){var e;if(!((e=i.session)!=null&&e.is_demo)){i.notifEvaluating=!0,g();try{const a=await H.evaluateAlerts(i.companyId,i.entityId,{}),t=a.created_notifications??0;B("ok",a.message||`Evaluasi pengingat selesai (${t} notifikasi baru).`),await ze()}catch(a){if(X(a))return;B("error",a instanceof Error?a.message:"Gagal menjalankan evaluasi pengingat.")}finally{i.notifEvaluating=!1,g()}}},onDecideApproval:Sl,onToggleAssistantCitation(e){i.assistantExpandedCitationMsgId=i.assistantExpandedCitationMsgId===e?null:e,Me(i,{scrollBottom:!1})||g()}};async function Pl(e){var a;if(!((a=i.session)!=null&&a.is_demo)){i.simLoading=!0,i.simError=null,g();try{const t=await H.simulate(i.companyId,i.entityId,i.cycle,i.period,{assumptions:e});i.simResult=t,i.draft&&(i.draft.simulation={...e},i.draftDirty=!0),B("ok",`Simulasi untuk cakupan ${t.scope} selesai dihitung.`)}catch(t){if(X(t))return;i.simError=t instanceof Error?t.message:"Gagal menjalankan simulasi."}finally{i.simLoading=!1,g()}}}const $e={onReloadWorkspace:(e=!1)=>((e||!i.draftDirty)&&Se(),Ke(e,!0)),onSelectSubTab(e){var t,n;i.analystSubTab=e,i.analystDrawerOpen=!1;const a=(t=i.workspace)==null?void 0:t.report.sections.find(s=>s.key===e);a&&(i.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),xs(i,$e)||g()},onToggleCloseChecklist(e){i.closeChecklistCollapsed=e,Fn(e)||g()},onToggleEntityNotes(e){i.entityNotesCollapsed=e,Dn(e)||g(),!e&&i.entityContextNotes.length===0&&!i.entityNotesLoading&&ra()},onReloadEntityNotes:ra,onStartEditEntityNote(e){var a;i.entityNoteEditingId=e,Ue(i,$e)||g(),e&&((a=document.getElementById("en-content"))==null||a.focus())},async onCreateEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Ue(i,$e)||g();try{await H.createEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId=null,B("ok","Catatan konteks unit berhasil ditambahkan."),await ra(),g()}catch(a){if(X(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menyimpan catatan konteks unit."}finally{i.entityNotesSaving=!1,Ue(i,$e)||g()}},async onUpdateEntityNote(e,a){i.entityNotesSaving=!0,i.entityNotesError=null,Ue(i,$e)||g();try{await H.updateEntityContextNote(i.companyId,i.entityId,e,a),i.entityNoteEditingId=null,B("ok","Catatan konteks unit berhasil diperbarui."),await ra(),g()}catch(t){if(X(t))return;i.entityNotesError=t instanceof Error?t.message:"Gagal memperbarui catatan konteks unit."}finally{i.entityNotesSaving=!1,Ue(i,$e)||g()}},async onDeleteEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Ue(i,$e)||g();try{await H.deleteEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId===e&&(i.entityNoteEditingId=null),B("ok","Catatan konteks unit berhasil dihapus."),await ra(),g()}catch(a){if(X(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menghapus catatan konteks unit."}finally{i.entityNotesSaving=!1,Ue(i,$e)||g()}},onSelectComparator(e){i.comparator=e,vt(i,$e)||g()},onSelectOpenPeriodBasis(e){i.openPeriodBasis=e,vt(i,$e)||g()},async onOpenDrilldown(e){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,g();try{i.drilldownData=await H.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,e)}catch(a){if(X(a))return;B("error",a instanceof Error?a.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,g()}},onCloseDrilldown(){i.drilldownOpen=!1,g()},async onUpdateCloseStep(e,a,t){try{i.closeChecklist=await H.updateCloseChecklistStep(i.companyId,i.entityId,i.cycle,i.period,e,a,{status:t});const n=Re.get(ma());n&&(n.closeChecklist=i.closeChecklist),B("ok","Status daftar periksa tutup buku diperbarui."),g()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal memperbarui daftar periksa tutup buku."),g()}},onSelectRow(e){var a;i.selectedRowKey=e,i.analystDrawerOpen=!0,ya(i,$e,!0)||g(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;i.analystDrawerOpen=!0,ya(i,$e,!0)||g(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){i.analystDrawerOpen=!1,ya(i,$e,!1)||g(),di()},onSelectLedgerIdx(e){i.selectedLedgerIdx=e,ya(i,$e,!0)||g()},onUpdateRowNote(e,a,t){if(!i.draft)return;const n=i.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,i.draft.row_notes[e]=n,rn()},onAddCorrection(e){if(!i.draft)return;const a=i.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?i.draft.corrections[a]=e:i.draft.corrections.push(e),i.draftDirty=!0,B("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),g()},onRemoveCorrection(e){i.draft&&(i.draft.corrections.splice(e,1),i.draftDirty=!0,g())},onUpdateCandidate(e,a,t){if(!i.draft)return;const n=i.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},i.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(i.draftDirty=!0,g()):rn()},async onAnalyzeFindings(e){if(!(!i.workspace||!i.draft)){e?i.analyzingFindings=!0:i.analyzingAllFindings=!0,g();try{const a=await H.analyzeFindings(i.companyId,i.entityId,i.cycle,i.period,e);let t=0;if(a.findings)for(const[n,s]of Object.entries(a.findings))Array.isArray(s)&&(i.draft.findings[n]=dt(s),t+=1);else a.section&&Array.isArray(a.candidates)?(i.draft.findings[a.section]=dt(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(i.draft.findings[e]=dt(a.candidates),t=1);t>0?(i.draftDirty=!0,B("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):B("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(X(a))return;B("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{i.analyzingFindings=!1,i.analyzingAllFindings=!1,g()}}},async onSaveDraft(){if(!(!i.workspace||!i.draft))try{const e=await H.saveDraft(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp,draft:i.draft});i.workspace.revision=e.revision,i.draftDirty=!1,i.conflict409=null,Se(),B("ok",`Draf revisi ${e.revision} tersimpan.`),g()}catch(e){if(X(e))return;if(e instanceof Ye&&e.status===409){i.conflict409=e.detail,B("error",e.detail),g();return}B("error",e instanceof Error?e.message:"Gagal menyimpan draf."),g()}},onTogglePdf(e){i.pdfPref=e,B("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),g()},async onApproveCorrections(){if(i.workspace)try{const e=await H.approveCorrections(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp});B("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),Se(),await Ke(!0,!0)}catch(e){if(X(e))return;B("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),g()}},async onRunChecks(){if(i.workspace)try{const e=await H.runChecks(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,pdf:i.pdfPref,source_stamp:i.workspace.source_stamp});i.lastRun=e,i.workspace.report=e.report,Se(),B(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),g()}catch(e){if(X(e))return;B("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),g()}},onOpenReporting(){je.onSelectTab("reporting")},async onSubmitApproval(e,a){var t;if(!(!i.workspace||(t=i.session)!=null&&t.is_demo||i.approvalSubmitting)&&!(i.draftDirty||i.conflict409)){i.approvalSubmitting=!0,g();try{const n=await H.submitApprovalTicket({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period,action_type:e,expected_revision:i.workspace.revision,...a?{run_id:a}:{}}),s=e==="publish_report"?"penerbitan laporan resmi":"pengesahan koreksi";B("ok",`Tiket persetujuan ${n.ticket.ticket_code} untuk ${s} berhasil diajukan (${n.wa_notified_count} penerima WhatsApp diberitahu).`),await Ze()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Pengajuan persetujuan gagal dikirim.")}finally{i.approvalSubmitting=!1,g()}}}},Le={onReloadTrends:()=>Ve(!0),async onSelectMetric(e){i.trendsMetric=e,i.trendsFocusedIdx=null,await Ve()},onSelectMixMode(e){i.trendsMixMode=e,We(i,Le)||g()},async onSelectBridgeMode(e){i.trendsBridgeMode=e,await Ve()},onSelectMobSuppView(e){i.trendsMobSuppView=e,We(i,Le)||g()},onSelectMobBridgeView(e){i.trendsMobBridgeView=e,We(i,Le)||g()},onSelectFocusedIdx(e){i.trendsFocusedIdx=e,We(i,Le)||g()},onExportXlsx:Al,onOpenDrilldown:El,onCloseDrilldown(){i.trendsDrawerOpen=!1,za(i,Le)||g()},onAskFiannce(e){i.trendsDrawerOpen=!1,za(i,Le),ka(),je.onToggleAssistant(!0);const a=`Jelaskan rincian dan penyebab perubahan untuk ${e.title} (${e.accountKey}) pada ${e.subtitle}.`;je.onSendAssistantMessage(a)}};function Ll(e){if(i.activeTab==="monitoring"){Ts(e,i,{onReload:qe,async onDateRangeChange(a,t){i.monDateError=null,i.monStartDate=a,i.monEndDate=t,await qe()},onDateValidationError(a){i.monDateError=a,g()},async onChartModeChange(a){var n,s,r,o;if(i.monChartMode=a,a==="monthly"){const d=Date.parse(`${i.monStartDate}T00:00:00Z`),c=Date.parse(`${i.monEndDate}T00:00:00Z`);if((Number.isFinite(d)&&Number.isFinite(c)?(c-d)/864e5:0)<58&&(i.monStartDate!=="2026-01-01"||i.monEndDate!=="2026-12-31")){i.monDateError=null,i.monStartDate="2026-01-01",i.monEndDate="2026-12-31",await qe();return}}const t=a==="monthly"?((s=(n=i.monOverview)==null?void 0:n.monthly_series)==null?void 0:s.length)??0:a==="daily"?((r=i.monOverview)==null?void 0:r.daily_series.length)??0:((o=i.monOverview)==null?void 0:o.weekly_series.length)??0;i.monChartIdx=Math.max(0,t-1),g()},onSelectChartIdx(a){i.monChartIdx=a,g()},async onFilterPayables(a,t){i.monStatusFilter=a,i.monSearch=t,await qe()},onSelectInvoice(a){var t;i.monSelectedInvoiceId=a,i.monDrawerOpen=!0,yt(i)||g(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){i.monDrawerOpen=!1,yt(i)||g(),oi()},onChangeKpiSlots:en,async onDecideInvoiceDraft(a,t,n){try{await H.decideMonitoringInvoiceDraft(i.companyId,i.entityId,a,{action:t,note:n}),B("ok",t==="approve"?"Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan.":"Draf faktur WhatsApp telah ditolak."),await qe()}catch(s){if(X(s))return;B("error",s instanceof Error?s.message:"Gagal memproses keputusan draf faktur."),g()}},onSelectMonOpsTab(a){i.monOpsTab=a,g()},async onImportBankStatement(a,t){try{const n=await H.importBankStatements(i.companyId,i.entityId,{source_format:t,content_text:a});B("ok",`Mutasi ${n.source_format.toUpperCase()}: ${n.inserted_count} baris diimpor, ${n.auto_matched_count} cocok otomatis, ${n.skipped_duplicate_count} duplikat dilewati.`),await qe()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal mengimpor mutasi bank."),g()}},async onConfirmBankMatch(a,t,n){try{await H.confirmBankMatch(i.companyId,i.entityId,{statement_line_id:a,target_type:"manual",target_ref:n,status:t}),B("ok","Status rekonsiliasi mutasi bank berhasil diperbarui."),await qe()}catch(s){if(X(s))return;B("error",s instanceof Error?s.message:"Gagal memperbarui rekonsiliasi bank."),g()}}});return}if(i.activeTab==="admin"){const a=()=>{if(De){const t=document.getElementById(De);De=null,t==null||t.focus()}};vs(e,i,{onSelectAdminTab(t){var n;if(i.adminTab=t,i.adminDrawer=null,i.adminModal=null,g(),t==="llm")i.adminLlmSubTab==="profiles"&&i.adminLlmProfiles.length===0?la():i.adminLlmSubTab==="context"&&i.adminContextEntries.length===0?sa():i.adminLlmSubTab==="traces"&&!i.adminLlmTraces?rt():i.adminLlmSubTab==="knowledge"&&(i.adminKnowledgeDocs.length===0||i.adminSemanticMetrics.length===0)&&fa();else if(t==="alerts"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;lt(s),ja(),ot()}},onSelectAdminLlmSubTab(t){i.adminLlmSubTab=t,i.adminContextEditingId=null,i.adminExpandedTraceId=null,g(),t==="profiles"&&i.adminLlmProfiles.length===0?la():t==="context"&&i.adminContextEntries.length===0?sa():t==="traces"?rt():t==="knowledge"&&fa()},onReloadAdminContext:sa,onStartEditAdminContext(t){var n;i.adminContextEditingId=t,g(),t&&((n=document.getElementById("adm-ctx-title"))==null||n.focus())},async onCreateAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,g();try{await H.createAdminContext(t),i.adminContextEditingId=null,B("ok","Entri konteks perusahaan berhasil ditambahkan."),await sa()}catch(n){if(X(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menambah konteks perusahaan.",B("error",i.adminContextError)}finally{i.adminContextSaving=!1,g()}},async onUpdateAdminContext(t,n){i.adminContextSaving=!0,i.adminContextError=null,g();try{await H.updateAdminContext(t,n),i.adminContextEditingId=null,B("ok","Entri konteks perusahaan berhasil diperbarui."),await sa()}catch(s){if(X(s))return;i.adminContextError=s instanceof Error?s.message:"Gagal memperbarui konteks perusahaan.",B("error",i.adminContextError)}finally{i.adminContextSaving=!1,g()}},async onDeleteAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,g();try{await H.deleteAdminContext(t),i.adminContextEditingId===t&&(i.adminContextEditingId=null),B("ok","Entri konteks perusahaan berhasil dihapus."),await sa()}catch(n){if(X(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menghapus konteks perusahaan.",B("error",i.adminContextError)}finally{i.adminContextSaving=!1,g()}},onReloadAdminTraces:rt,onToggleTraceExpand(t){i.adminExpandedTraceId=i.adminExpandedTraceId===t?null:t,g()},onReloadAdminKnowledge:fa,async onCreateKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,g();try{const n=await H.createKnowledgeDoc(t);B("ok",`Dokumen "${n.doc.title}" berhasil disimpan (${n.chunk_count} potongan terindeks).`),await fa()}catch(n){if(X(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menambah dokumen pengetahuan.",B("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,g()}},async onDeleteKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,g();try{await H.deleteKnowledgeDoc(t),B("ok","Dokumen pengetahuan perusahaan berhasil dihapus."),await fa()}catch(n){if(X(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menghapus dokumen pengetahuan.",B("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,g()}},onSelectAdminAlertsSubTab(t){var n;if(i.adminAlertsSubTab=t,g(),t==="rules"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;i.alertRules.length===0&&lt(s)}else t==="gateway_scheduler"&&(i.adminScheduler||ja(),i.adminBotStatus||ot())},onReloadAdmin:ea,onReloadBotStatus:ot,onFilterUsers(t){const n=document.activeElement,s=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminUserSearch=t.q),t.status!==void 0&&(i.adminUserStatusFilter=t.status),t.entity_id!==void 0&&(i.adminUserEntityFilter=t.entity_id),g(),s){const o=document.getElementById(s);o==null||o.focus(),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onFilterEntities(t){const n=document.activeElement,s=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminEntitySearch=t.q),t.level!==void 0&&(i.adminEntityLevelFilter=t.level),t.status!==void 0&&(i.adminEntityStatusFilter=t.status),g(),s){const o=document.getElementById(s);o==null||o.focus(),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onOpenDrawer(t,n){n&&(De=n),i.adminDrawer=t,g()},onCloseDrawer(){i.adminDrawer=null,g(),a()},onOpenModal(t,n){n&&(De=n),i.adminModal=t,g()},onCloseModal(){i.adminModal=null,g(),a()},async onCreateUser(t){try{await H.createAdminUser(t),i.adminDrawer=null,B("ok",`Operator ${t.username} berhasil ditambahkan.`),await ea()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal menambahkan operator."),g()}},async onUpdateUser(t,n){i.adminUserSavingId=t,g();try{const s=await H.updateAdminUser(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?s.user:r),i.adminDrawer=null,i.adminModal=null,B("ok",`Data operator ${s.user.username} berhasil diperbarui.`)}catch(s){if(X(s))return;B("error",s instanceof Error?s.message:"Gagal memperbarui operator.")}finally{i.adminUserSavingId=null,g()}},async onDeleteUser(t){try{const n=await H.deleteAdminUser(t);i.adminUsers=i.adminUsers.filter(s=>s.user_id!==t),i.adminModal=null,B("ok",`Operator ${n.username} berhasil dihapus permanen.`)}catch(n){if(X(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal menghapus operator.")}finally{g()}},async onCreateEntity(t){try{await H.upsertAdminEntity(t),i.adminDrawer=null,Se();const n=await H.getSession().catch(()=>null);n&&(i.session=n),B("ok",`Entitas ${t.entity_name} berhasil ditambahkan.`),await ea()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal menambahkan entitas."),g()}},async onUpdateEntity(t,n){try{await H.updateAdminEntity(t,n),i.adminDrawer=null,i.adminModal=null,Se();const s=await H.getSession().catch(()=>null);s&&(i.session=s),B("ok",`Entitas ${t} berhasil diperbarui.`),await ea()}catch(s){if(X(s))return;i.adminModal=null,B("error",s instanceof Error?s.message:"Gagal memperbarui entitas."),g()}},async onDeleteEntity(t){try{const n=await H.deleteAdminEntity(t);i.adminModal=null,Se();const s=await H.getSession().catch(()=>null);s&&(i.session=s),B("ok",`Entitas ${n.entity_name} berhasil dihapus permanen.`),await ea()}catch(n){if(X(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal menghapus entitas."),g()}},async onCreateLlmProfile(t){i.adminLlmSaving=!0,g();try{const n=await H.createAdminLlmProfile(t);i.adminDrawer=null,B("ok",`Profil LLM ${n.profile.profile_name} berhasil ditambahkan.`),await la()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal menambahkan profil LLM.")}finally{i.adminLlmSaving=!1,g()}},async onUpdateLlmProfile(t,n){i.adminLlmSaving=!0,g();try{const s=await H.updateAdminLlmProfile(t,n);i.adminDrawer=null,B("ok",`Profil LLM ${s.profile.profile_name} berhasil diperbarui.`),await la()}catch(s){if(X(s))return;B("error",s instanceof Error?s.message:"Gagal memperbarui profil LLM.")}finally{i.adminLlmSaving=!1,g()}},async onDeleteLlmProfile(t){try{await H.deleteAdminLlmProfile(t),i.adminModal=null,B("ok","Profil LLM berhasil dihapus."),await la()}catch(n){if(X(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal menghapus profil LLM."),g()}},async onTestLlmProfile(t){i.adminLlmTestingProfileId=t,g();try{const n=await H.testAdminLlmProfile(t);B(n.ok?"ok":"warn",n.message),await la()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal menguji koneksi profil LLM.")}finally{i.adminLlmTestingProfileId=null,g()}},async onResetLlmDeterministic(){try{const t=await H.resetAdminLlmProfilesDeterministic();i.adminLlmProfiles=t.profiles,i.adminLlmChain=t.chain,i.adminModal=null,B("ok","Penyedia LLM aktif dikembalikan ke Mode Deterministik.")}catch(t){if(X(t))return;i.adminModal=null,B("error",t instanceof Error?t.message:"Gagal mereset penyedia LLM.")}finally{g()}},async onSelectAdminAlertEntity(t){i.adminAlertEntityId=t,await lt(t)},async onSaveAlertRules(t,n){i.alertRulesSaving=!0,g();try{const s=await H.updateAlertRules(i.companyId,t,{rules:n});i.alertRulesCanEdit=s.can_edit??i.alertRulesCanEdit,i.alertRulesIsCustomized=!!(s.is_customized??!0),i.alertRules=s.rules,s.wa_binding&&(i.waBinding=s.wa_binding),B("ok",`Pengaturan 5 aturan pengingat untuk ${t} berhasil disimpan.`)}catch(s){if(X(s))return;B("error",s instanceof Error?s.message:"Gagal menyimpan pengaturan pengingat.")}finally{i.alertRulesSaving=!1,g()}},async onResetAlertRules(t){try{const n=await H.resetAlertRules(i.companyId,t);i.alertRulesIsCustomized=!!(n.is_customized??!1),i.alertRules=n.rules,i.adminModal=null,B("ok",`Aturan pengingat ${t} dikembalikan ke bawaan sistem.`)}catch(n){if(X(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal mereset aturan pengingat.")}finally{g()}},async onCloneAlertRules(t,n){try{const s=await H.cloneAlertRules(i.companyId,t,n);i.adminModal=null,B("ok",`Aturan pengingat berhasil disalin ke ${s.count} entitas.`)}catch(s){if(X(s))return;i.adminModal=null,B("error",s instanceof Error?s.message:"Gagal menyalin aturan pengingat.")}finally{g()}},async onBindAdminUserWa(t,n,s){i.adminWaSavingUserId=t,g();try{const r=await H.bindAdminUserWhatsapp(t,{whatsapp_e164:n,...s??{}});i.adminUsers=i.adminUsers.map(o=>o.user_id===t?{...o,wa_bound:r.bound,wa_masked_number:r.masked_number,wa_preferences:r.wa_preferences??o.wa_preferences}:o),i.adminDrawer=null,B("ok",`Nomor WhatsApp ${r.masked_number??""} berhasil ditautkan untuk operator.`)}catch(r){if(X(r))return;B("error",r instanceof Error?r.message:"Gagal menautkan nomor WhatsApp operator.")}finally{i.adminWaSavingUserId=null,g()}},async onUpdateAdminUserWaPrefs(t,n){i.adminWaSavingUserId=t,g();try{const s=await H.updateAdminUserWhatsappPreferences(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?{...r,wa_bound:s.bound,wa_masked_number:s.masked_number,wa_preferences:s.wa_preferences??r.wa_preferences}:r),i.adminDrawer=null,B("ok","Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.")}catch(s){if(X(s))return;B("error",s instanceof Error?s.message:"Gagal menyimpan preferensi pesan otonom WhatsApp.")}finally{i.adminWaSavingUserId=null,g()}},async onUnbindAdminUserWa(t){i.adminWaSavingUserId=t,g();try{await H.unbindAdminUserWhatsapp(t),i.adminUsers=i.adminUsers.map(n=>n.user_id===t?{...n,wa_bound:!1,wa_masked_number:null}:n),i.adminModal=null,B("info","Tautan nomor WhatsApp operator telah dicabut.")}catch(n){if(X(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal mencabut tautan WhatsApp operator.")}finally{i.adminWaSavingUserId=null,g()}},async onTestAdminUserWa(t){i.adminWaTestingUserId=t,g();try{const n=await H.testAdminUserWhatsapp(t);B(n.ok?"ok":"warn",n.message)}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal mengirim pesan uji WhatsApp.")}finally{i.adminWaTestingUserId=null,g()}},async onSaveScheduler(t){i.adminSchedulerSaving=!0,g();try{i.adminScheduler=await H.updateAdminScheduler(t),B("ok","Pengaturan penjadwal otomatis WIB berhasil disimpan.")}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan penjadwal WIB.")}finally{i.adminSchedulerSaving=!1,g()}},async onRunSchedulerNow(t,n,s){i.adminSchedulerRunningJob=t,g();try{const r=await H.runAdminSchedulerNow({job_type:t,entity_id:s??null,dry_run:n});B(r.status==="ok"?"ok":"warn",r.summary),await ja()}catch(r){if(X(r))return;B("error",r instanceof Error?r.message:"Gagal menjalankan pekerjaan penjadwal.")}finally{i.adminSchedulerRunningJob=null,g()}},onToggleSchedulerDryRun(t){i.adminSchedulerDryRun=t},onReloadScheduler:ja});return}if(i.activeTab==="planning"){zs(e,i,{onReload:async()=>{await Promise.all([Fe(),Ne()])},async onSelectMode(a){i.planMode=a,i.planSubView=a,i.planCommitModalOpen=!1,i.feedback=null,await Fe()},onSelectSubView(a){if(i.planCommitModalOpen=!1,i.feedback=null,a==="whatif"){i.planSubView="whatif",g(),Lt();return}const t=i.planMode!==a;i.planSubView=a,i.planMode=a,t||!i.planData?Fe():g()},onRunSimulation:Pl,onReloadWorkspace:()=>(Se(),Ke(!0,!0)),async onSelectFiscalYear(a){i.planFiscalYear=a;const t=i.planCutoffPeriod.slice(5,7)||"09";i.planCutoffPeriod=`${a}-${t}`,i.planCommitModalOpen=!1,await Fe()},async onSelectCutoff(a){i.planCutoffPeriod=a,await Fe()},async onSelectCadence(a){i.planCadence=a,await Fe()},onSelectScenario(a){i.planScenarioKey=a,Ua(),g()},onToggleDock(a){i.planDockOpen=a,g()},onSelectDockTab(a){i.planDockTab=a,g(),a==="sources"&&!i.planSourceData&&Ne()},onToggleGroup(a){i.planCollapsedGroups[a]=!i.planCollapsedGroups[a],g()},onChangeDriver(a,t){ri(i.planDraftDrivers,a,t),i.planDirty=!0},onSelectMethod(a){i.planDraftMethod=a,i.planDraftMethodConfig&&(i.planMode==="budget"?i.planDraftMethodConfig.budget_method=a:i.planDraftMethodConfig.forecast_method=a),i.planDirty=!0,g()},onChangeZbbPackage(a,t,n){if(!i.planDraftMethodConfig)return;const s=i.planDraftMethodConfig.zbb_packages.find(r=>r.key===a);if(s){if(t==="monthly_idr"){const r=F(n);if(r===null)return;s.monthly_idr=Math.max(0,r*1e6).toFixed(2);const o=i.planDraftMethodConfig.zbb_packages.reduce((d,c)=>d+(F(c.monthly_idr)??0),0);i.planDraftMethodConfig.zbb_total_monthly_idr=o.toFixed(2)}else s.justification=n.slice(0,180);i.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!i.planDraftMethodConfig)return;const n=F(t);n!==null&&(a==="fixed_opex_monthly_idr"?i.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):i.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),i.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!i.planDraftMethodConfig)return;const n=F(t);n!==null&&(i.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),i.planDirty=!0)},onChangeCellOverride(a,t,n){const s=F(n);if(s===null)return;const r=(s*1e6).toFixed(2),o=i.planDraftOverrides[a]??{};i.planDraftOverrides[a]={...o,[t]:r},i.planDirty=!0,g()},async onSaveScenario(){var t,n;const a=((t=i.planData)==null?void 0:t.scenarios.find(s=>s.scenario_key===i.planScenarioKey))??((n=i.planData)==null?void 0:n.scenarios[0]);if(a){i.planSaving=!0,g();try{const s=wl(a),r=await H.savePlanningScenario(i.companyId,i.entityId,i.planScenarioKey,s);sn(r.scenario,r.scenario_comparison),Ua(),B("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(s){if(X(s))return;B("error",s instanceof Error?s.message:"Gagal menyimpan draf perencanaan.")}finally{i.planSaving=!1,g()}}},async onAutoFill(a,t,n){var s,r,o;i.planSaving=!0,g();try{const d=!!((r=(s=i.planData)==null?void 0:s.scored_drivers)!=null&&r.length||(o=i.planData)!=null&&o.plan_mode),c={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};d&&(c.plan_mode=i.planMode,c.cadence=i.planCadence),i.planDraftMethodConfig&&(c.method_config={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(h=>({key:h.key,label:h.label,coa_code:h.coa_code,monthly_idr:h.monthly_idr,justification:h.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}});const m=await H.autoFillPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,c);sn(m.scenario,m.scenario_comparison),Ua();const p=m.scenario.summary.active_forecast_months;B("ok",`Isi cepat (${m.strategy}) selesai diterapkan pada ${p} bulan.`)}catch(d){if(X(d))return;B("error",d instanceof Error?d.message:"Gagal menjalankan isi cepat.")}finally{i.planSaving=!1,g()}},onToggleCommitModal(a){var t;i.planCommitModalOpen=a,g(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus())},async onCommitVersion(a,t){i.planSaving=!0,g();try{const n=await H.commitPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,basis_type:a,note:t||void 0});i.planCommitModalOpen=!1,i.workspace=null,Se(),B("ok",a==="budget"?`Anggaran Resmi FY ${i.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await Fe()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{i.planSaving=!1,g()}},async onUpdateSourceMode(a,t){try{await H.updateSourceMode(i.companyId,i.entityId,{source_type:a,...t??{}}),B("ok",`Pengaturan sumber data (${a}) berhasil disimpan.`),await Ne()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan sumber data."),g()}},async onTriggerLiveSync(a,t){i.planLiveSyncBusy=!0,g();try{const n=await H.syncLiveSource(i.companyId,i.entityId,{source_type:a,test_only:t});i.planLiveSyncResult=n,n.status==="preview_ready"&&n.preview&&(i.planUploadPreview=n.preview),!t&&n.ok&&Se(),B(n.ok?"ok":"warn",n.message),await Ne()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal menjalankan sinkronisasi sumber data live.")}finally{i.planLiveSyncBusy=!1,g()}},async onUploadPreview(a,t,n,s,r){try{const o=await H.uploadSourcePreview(i.companyId,i.entityId,{filename:a,source_format:t,default_period_id:n,content_text:s,content_base64:r});i.planUploadPreview=o,B(o.ready_to_commit?"ok":"warn",`Pratinjau ${o.filename}: ${o.valid_row_count} baris valid, ${o.unmapped_row_count} belum terpetakan.`),g()}catch(o){if(X(o))return;B("error",o instanceof Error?o.message:"Gagal memproses pratinjau berkas."),g()}},async onCommitUpload(a){try{const t=await H.commitSourceUpload(i.companyId,i.entityId,a,{allow_partial:!1});i.planUploadPreview=null,Se();const n=t.rows_written??t.valid_row_count??0;B("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([Ne(),Fe()])}catch(t){if(X(t))return;B("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),g()}},async onSyncErp(a){var t,n;try{const s=(n=(t=i.planSourceData)==null?void 0:t.oauth_connections)==null?void 0:n[a],r=s!=null&&s.connected?"fetch_trial_balance":"check_connection",o=await H.syncErpSource(i.companyId,i.entityId,{source_type:a,action:r,period_id:i.period.length===7?i.period:"2026-09"});i.planErpResult=o,r==="fetch_trial_balance"&&Se(),B("info",o.message),g()}catch(s){if(X(s))return;B("error",s instanceof Error?s.message:"Gagal menguji koneksi ERP."),g()}},async onConnectErpSandbox(a){try{const t=await H.startErpOAuth(i.companyId,i.entityId,a,"sandbox"),n=await H.completeErpOAuth(i.companyId,i.entityId,a,t.state,"sandbox-code");B("ok",n.message),await Ne()}catch(t){if(X(t))return;B("error",t instanceof Error?t.message:"Gagal mengaktifkan Mode Sandbox ERP."),g()}},async onDisconnectErpOAuth(a){try{await H.disconnectErpOAuth(i.companyId,i.entityId,a),B("info","Koneksi OAuth ERP telah diputuskan."),await Ne()}catch(t){if(X(t))return;B("error",t instanceof Error?t.message:"Gagal memutuskan koneksi OAuth ERP."),g()}}});return}if(i.activeTab==="analyst"){Ss(e,i,$e);return}if(i.activeTab==="trends"){ti(e,i,Le);return}rl(e,i,{onSelectChapter(a){i.repChapter=a,g()},onSelectNeracaView(a){i.repNeracaView=a,g()},onSelectPrintOrientation(a){i.printOrientation=a,_t(a),g()},onChangeKpiSlots:en,onSelectPublication:nn,async onPublish(a){if(i.workspace)try{const t=await H.publish(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,run_id:a});Se(),await Ke(!0,!0),await nn(t.id),B("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),g()}catch(t){if(X(t))return;B("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),g()}},onSelectTrendIdx(a){i.repTrendIdx=a,g()},onSelectWaterfallIdx(a){i.repWaterfallIdx=a,g()},onTriggerPrint(a){_t(i.printOrientation),ll(i,a)&&(hl(i.printOrientation),window.print())},onToggleWaPanel(){i.repWaPanelOpen=!i.repWaPanelOpen,g()},onToggleWaApproved(a){i.repWaApproved=a,g()},async onNotifyWa(a,t){try{const n=await H.notifyPublicationWa(i.companyId,i.entityId,i.cycle,i.period,a,{wa_distribution_approved:i.repWaApproved,dry_run:t});i.repWaPreview=n,B(n.mode==="blocked"?"warn":"ok",t?"Pratinjau pesan WhatsApp bebas PII berhasil dibuat.":n.mode==="sent"?"Ringkasan laporan resmi berhasil dikirim via WhatsApp.":`Pengiriman WhatsApp tertahan (${n.gateway_status}).`),g()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal memproses notifikasi WhatsApp."),g()}},async onDownloadXlsx(a,t){try{const n=`veriFAT_${i.entityId}_${i.period}_v${t}.xlsx`;await H.downloadPublicationXlsx(i.companyId,i.entityId,i.cycle,i.period,a,n),B("ok",`Berkas Excel (${n}) berhasil diunduh.`),g()}catch(n){if(X(n))return;B("error",n instanceof Error?n.message:"Gagal mengunduh berkas Excel."),g()}},async onOpenDrilldown(a){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,g();try{i.drilldownData=await H.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,a)}catch(t){if(X(t))return;B("error",t instanceof Error?t.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,g()}},onCloseDrilldown(){i.drilldownOpen=!1,g()}})}function g(){const e=!!i.session&&ca!==i.activeTab;ca=i.session?i.activeTab:null,Wi(Xa,i,je,Ll,e)}document.addEventListener("click",e=>{if(i.unitPopoverOpen){const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(i.unitPopoverOpen=!1,bt(!1))}if(i.analystDropdownOpen){const a=document.getElementById("analyst-menu-wrap");a&&!a.contains(e.target)&&(i.analystDropdownOpen=!1,gt(!1))}});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(i.adminModal){if(i.adminModal=null,g(),De){const n=document.getElementById(De);De=null,n==null||n.focus()}return}if(i.adminDrawer){if(i.adminDrawer=null,g(),De){const n=document.getElementById(De);De=null,n==null||n.focus()}return}if(i.assistantOpen){je.onToggleAssistant(!1);return}if(i.notifDrawerOpen){je.onToggleNotifDrawer(!1);return}if(i.analystDropdownOpen){je.onToggleAnalystDropdown(!1);return}if(i.unitPopoverOpen){je.onToggleUnitPopover(!1);return}if(i.trendsDrawerOpen){Le.onCloseDrilldown();return}if(i.mobileAnalystSheetOpen){je.onToggleMobileAnalystSheet(!1);return}if(i.monDrawerOpen){i.monDrawerOpen=!1,yt(i)||g(),oi();return}if(i.analystDrawerOpen){i.analystDrawerOpen=!1,ya(i,$e,!1)||g(),di();return}if(i.planCommitModalOpen){i.planCommitModalOpen=!1,g(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus();return}if(i.planDockOpen){i.planDockOpen=!1,g(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus();return}if(i.drilldownOpen){i.drilldownOpen=!1,g();return}i.mobileSheetOpen&&je.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{ii()});_t(i.printOrientation);g();xl();
