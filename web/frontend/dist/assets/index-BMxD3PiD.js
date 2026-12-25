var ki=Object.defineProperty;var _i=(e,a,t)=>a in e?ki(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var tt=(e,a,t)=>_i(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))n(s);new MutationObserver(s=>{for(const r of s)if(r.type==="childList")for(const o of r.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&n(o)}).observe(document,{childList:!0,subtree:!0});function t(s){const r={};return s.integrity&&(r.integrity=s.integrity),s.referrerPolicy&&(r.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?r.credentials="include":s.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function n(s){if(s.ep)return;s.ep=!0;const r=t(s);fetch(s.href,r)}})();class Xe extends Error{constructor(t,n){super(n);tt(this,"status");tt(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const bt="/api/v1";let ia=null;const Aa=new Map,nt=new Set;function _a(e){ia=e,e||Aa.clear()}function $i(e){const a=Aa.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return Aa.set(e,t),t}function wi(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===429?"Permintaan sebelumnya masih diproses. Mohon tunggu hingga selesai.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function z(e,a={}){const{method:t="GET",body:n,auth:s=!0,idempotencySlot:r,lockKey:o}=a;if(o){if(nt.has(o))throw new Xe(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");nt.add(o)}try{const d={Accept:"application/json"};n!==void 0&&(d["Content-Type"]="application/json"),s&&ia&&(d.Authorization=`Bearer ${ia}`),r&&(d["Idempotency-Key"]=$i(r));let c;try{c=await fetch(`${bt}${e}`,{method:t,headers:d,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Xe(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let u=null;try{u=await c.json()}catch{u=null}if(!c.ok){const p=u&&typeof u=="object"&&"detail"in u&&typeof u.detail=="string"?u.detail:wi(c.status);throw r&&c.status!==503&&c.status<500&&Aa.delete(r),new Xe(c.status,p)}return r&&Aa.delete(r),u}finally{o&&nt.delete(o)}}function Ee(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}function Kt(e){const a=new URLSearchParams;return a.set("company_id",e.company_id),a.set("entity_id",e.entity_id),a.set("cycle",e.cycle),e.period_id&&a.set("period_id",e.period_id),a.set("range_months",String(e.range_months??6)),a.set("metric",e.metric??"revenue"),a.set("bridge_mode",e.bridge_mode??"span"),a.toString()}const H={async login(e){const a=await z("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return _a(a.access_token),a},async logout(){try{return await z("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{_a(null)}},getSession(){return z("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const s=n.toString()?`?${n.toString()}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${s}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const s=n.toString()?`?${n.toString()}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${s}`)},getWorkspace(e,a,t,n){return z(Ee(e,a,t,n))},saveDraft(e,a,t,n,s){return z(`${Ee(e,a,t,n)}/draft`,{method:"PUT",body:s,lockKey:"work:draft"})},approveCorrections(e,a,t,n,s){const r=`approve:${e}:${a}:${t}:${n}:${s.expected_revision}`;return z(`${Ee(e,a,t,n)}/approve`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:approve"})},simulate(e,a,t,n,s){return z(`${Ee(e,a,t,n)}/simulate`,{method:"POST",body:s,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,s){const r=s?{section:s}:{};return z(`${Ee(e,a,t,n)}/analyze-findings`,{method:"POST",body:r,lockKey:s?`work:analyze:${s}`:"work:analyze:all"})},runChecks(e,a,t,n,s){const r=`run:${e}:${a}:${t}:${n}:${s.expected_revision}:${s.pdf}`;return z(`${Ee(e,a,t,n)}/runs`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:run"})},publish(e,a,t,n,s){const r=`publish:${e}:${a}:${t}:${n}:${s.run_id}`;return z(`${Ee(e,a,t,n)}/publish`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:publish"})},getPublication(e,a,t,n,s){return z(`${Ee(e,a,t,n)}/publications/${encodeURIComponent(s)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const s=n.toString()?`?${n.toString()}`:"";return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},savePlanningScenario(e,a,t,n){return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const s=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:s,lockKey:`planning:commit:${t}`})},getSources(e,a){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const s=`sources:commit:${e}:${a}:${t}`;return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:s,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})},syncLiveSource(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/live-sync`,{method:"POST",body:t??{},lockKey:"sources:live-sync"})},getMonitoringInvoiceDrafts(e,a,t="all"){const n=t==="all"?"":`?status=${encodeURIComponent(t)}`;return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts${n}`)},decideMonitoringInvoiceDraft(e,a,t,n){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts/${encodeURIComponent(t)}/decision`,{method:"POST",body:{action:n.action,note:n.note??""},lockKey:`mon:draft:${t}`})},notifyPublicationWa(e,a,t,n,s,r){return z(`${Ee(e,a,t,n)}/publications/${encodeURIComponent(s)}/notify-wa`,{method:"POST",body:r,lockKey:`pub:wa:${s}`})},getDemoStatus(){return z("/auth/demo-status",{auth:!1})},getOnboardingStatus(){return z("/onboarding/status",{auth:!1})},async bootstrapOnboarding(e){const a=await z("/onboarding/bootstrap",{method:"POST",body:e,auth:!1,lockKey:"onboarding:bootstrap"});return _a(a.access_token),a},async demoLogin(e){const a=await z("/auth/demo-login",{method:"POST",body:{role:e},auth:!1,lockKey:"auth:demo-login"});return _a(a.access_token),a},getAdminUsers(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status),e!=null&&e.entity_id&&e.entity_id!=="all"&&a.set("entity_id",e.entity_id);const t=a.toString()?`?${a.toString()}`:"";return z(`/admin/users${t}`)},deleteAdminUser(e){return z(`/admin/users/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-user:${e}`})},createAdminUser(e){return z("/admin/users",{method:"POST",body:e,lockKey:"admin:create-user"})},updateAdminUser(e,a){return z(`/admin/users/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-user:${e}`})},bindAdminUserWhatsapp(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"PUT",body:a,lockKey:`admin:wa-bind:${e}`})},updateAdminUserWhatsappPreferences(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-preferences`,{method:"PATCH",body:a,lockKey:`admin:wa-prefs:${e}`})},unbindAdminUserWhatsapp(e){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"DELETE",lockKey:`admin:wa-unbind:${e}`})},testAdminUserWhatsapp(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-test`,{method:"POST",body:a?{note:a}:{},lockKey:`admin:wa-test:${e}`})},getAdminEntities(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.level&&e.level!=="all"&&a.set("level",e.level),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status);const t=a.toString()?`?${a.toString()}`:"";return z(`/admin/entities${t}`)},updateAdminEntity(e,a){return z(`/admin/entities/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-entity:${e}`})},deleteAdminEntity(e){return z(`/admin/entities/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-entity:${e}`})},upsertAdminEntity(e){return z("/admin/entities",{method:"POST",body:e,lockKey:`admin:entity:${e.entity_id}`})},startErpOAuth(e,a,t,n){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/start`,{method:"POST",body:{mode:n},lockKey:`oauth:start:${t}`})},completeErpOAuth(e,a,t,n,s="sandbox-code"){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/complete`,{method:"POST",body:{state:n,code:s},lockKey:`oauth:complete:${t}`})},disconnectErpOAuth(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}`,{method:"DELETE",lockKey:`oauth:del:${t}`})},getMonitoringAr(e,a,t=""){const n=t?`?search=${encodeURIComponent(t)}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/ar${n}`)},importBankStatements(e,a,t){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-statements/import`,{method:"POST",body:t,lockKey:"mon:bank-import"})},getBankRecon(e,a){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon`)},confirmBankMatch(e,a,t){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon/match`,{method:"POST",body:t,lockKey:`mon:bank-match:${t.statement_line_id}`})},getAccountDrilldown(e,a,t,n,s){return z(`${Ee(e,a,t,n)}/drilldown?account_key=${encodeURIComponent(s)}`)},getCloseChecklist(e,a,t,n){return z(`${Ee(e,a,t,n)}/close-checklist`)},updateCloseChecklistStep(e,a,t,n,s,r,o){return z(`${Ee(e,a,t,n)}/close-checklist/${encodeURIComponent(s)}/${encodeURIComponent(r)}`,{method:"PUT",body:{status:o.status,note:o.note??""},lockKey:`close:${s}:${r}`})},async downloadPublicationXlsx(e,a,t,n,s,r){const o={};ia&&(o.Authorization=`Bearer ${ia}`);const d=await fetch(`${bt}${Ee(e,a,t,n)}/publications/${encodeURIComponent(s)}/export.xlsx`,{headers:o});if(!d.ok)throw new Xe(d.status,"Gagal mengunduh berkas Excel laporan resmi.");const c=await d.blob(),u=URL.createObjectURL(c),p=document.createElement("a");p.href=u,p.download=r,document.body.appendChild(p),p.click(),p.remove(),URL.revokeObjectURL(u)},getNotifications(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.category&&n.set("category",t.category);const s=n.toString()?`?${n.toString()}`:"";return z(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},actOnNotification(e,a,t,n){return z(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,{method:"PATCH",body:n,lockKey:`notif:act:${t}`})},getAlertRules(e,a){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateAlertRules(e,a,t){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"PUT",body:t,lockKey:"alerts:rules:put"})},resetAlertRules(e,a){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"DELETE",lockKey:`alerts:rules:reset:${a}`})},cloneAlertRules(e,a,t){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}/clone`,{method:"POST",body:{target_entity_ids:t},lockKey:`alerts:rules:clone:${a}`})},evaluateAlerts(e,a,t){return z(`/alerts/evaluate/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"POST",body:t??{},lockKey:"alerts:evaluate"})},bindWhatsapp(e){return z("/auth/me/whatsapp-binding",{method:"PUT",body:e,lockKey:"auth:wa-bind"})},unbindWhatsapp(){return z("/auth/me/whatsapp-binding",{method:"DELETE",lockKey:"auth:wa-unbind"})},getContextSummary(e,a,t,n,s){const r=s?`?section_key=${encodeURIComponent(s)}`:"";return z(`${Ee(e,a,t,n)}/context-summary${r}`)},getAdminLlmConfig(){return z("/admin/llm-config")},updateAdminLlmConfig(e){return z("/admin/llm-config",{method:"PUT",body:e,lockKey:"admin:llm-save"})},testAdminLlmConfig(e){return z("/admin/llm-config/test",{method:"POST",body:e??{},lockKey:"admin:llm-test"})},getAdminScheduler(){return z("/admin/scheduler")},updateAdminScheduler(e){return z("/admin/scheduler",{method:"PUT",body:e,lockKey:"admin:scheduler:put"})},runAdminSchedulerNow(e){return z("/admin/scheduler/run-now",{method:"POST",body:e,lockKey:`admin:scheduler:run:${e.job_type}`})},getAdminBotStatus(){return z("/admin/bot-status")},getAdminLlmProfiles(){return z("/admin/llm-profiles")},createAdminLlmProfile(e){return z("/admin/llm-profiles",{method:"POST",body:e,lockKey:"admin:llm-profile:create"})},updateAdminLlmProfile(e,a){return z(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:llm-profile:upd:${e}`})},deleteAdminLlmProfile(e){return z(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:llm-profile:del:${e}`})},testAdminLlmProfile(e){return z(`/admin/llm-profiles/${encodeURIComponent(e)}/test`,{method:"POST",body:{},lockKey:`admin:llm-profile:test:${e}`})},resetAdminLlmProfilesDeterministic(){return z("/admin/llm-profiles/reset-deterministic",{method:"POST",body:{},lockKey:"admin:llm-profile:reset"})},getAdminAuditLogs(e=50){return z(`/admin/audit-logs?limit=${encodeURIComponent(String(e))}`)},sendAssistantChat(e){return z("/assistant/chat",{method:"POST",body:e})},runAnomalyInvestigation(e){return z("/analysis/investigate",{method:"POST",body:e})},listAdminContext(e){const a=new URLSearchParams;e!=null&&e.category&&a.set("category",e.category),(e==null?void 0:e.include_inactive)!==void 0&&a.set("include_inactive",String(e.include_inactive));const t=a.toString();return z(`/admin/context${t?`?${t}`:""}`)},createAdminContext(e){return z("/admin/context",{method:"POST",body:e,lockKey:"admin:context:create"})},updateAdminContext(e,a){return z(`/admin/context/${encodeURIComponent(e)}`,{method:"PUT",body:a,lockKey:`admin:context:upd:${e}`})},deleteAdminContext(e){return z(`/admin/context/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:context:del:${e}`})},listAdminLlmTraces(e=50){return z(`/admin/llm-traces?limit=${encodeURIComponent(String(e))}`)},listEntityContextNotes(e,a,t){const n=new URLSearchParams;t!=null&&t.period_id&&n.set("period_id",t.period_id),(t==null?void 0:t.include_inactive)!==void 0&&n.set("include_inactive",String(t.include_inactive));const s=n.toString();return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes${s?`?${s}`:""}`)},createEntityContextNote(e,a,t){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes`,{method:"POST",body:t,lockKey:`work:note:create:${a}`})},updateEntityContextNote(e,a,t,n){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`work:note:upd:${t}`})},deleteEntityContextNote(e,a,t){return z(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"DELETE",lockKey:`work:note:del:${t}`})},submitApprovalTicket(e){const a=`approval:submit:${e.company_id}:${e.entity_id}:${e.cycle}:${e.period_id}:${e.action_type}:${e.expected_revision}:${e.run_id??""}`;return z("/approvals/submit",{method:"POST",body:e,idempotencySlot:a,lockKey:`approval:submit:${e.action_type}`})},listPendingApprovals(e){const a=new URLSearchParams;return a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("status",(e==null?void 0:e.status)??"pending"),a.set("limit",String((e==null?void 0:e.limit)??50)),z(`/approvals/pending?${a.toString()}`)},decideApprovalTicket(e,a){const t=`approval:decide:${e}:${a.decision}`;return z(`/approvals/${encodeURIComponent(e)}/decision`,{method:"POST",body:a,idempotencySlot:t,lockKey:`approval:decide:${e}`})},listKnowledgeDocs(e){const a=new URLSearchParams;return a.set("doc_type",(e==null?void 0:e.doc_type)??""),a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("include_inactive",e!=null&&e.include_inactive?"true":"false"),z(`/admin/knowledge-docs?${a.toString()}`)},createKnowledgeDoc(e){return z("/admin/knowledge-docs",{method:"POST",body:e,lockKey:"admin:knowledge:create"})},deleteKnowledgeDoc(e){return z(`/admin/knowledge-docs/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:knowledge:del:${e}`})},listSemanticMetrics(){return z("/admin/semantic-metrics")},getTrendsEarningsSupplement(e){return z(`/trends/earnings-supplement?${Kt(e)}`)},async downloadTrendsSupplementXlsx(e,a){const t={};ia&&(t.Authorization=`Bearer ${ia}`);const n=await fetch(`${bt}/trends/earnings-supplement.xlsx?${Kt(e)}`,{headers:t});if(!n.ok){let d="Gagal mengunduh berkas Excel suplemen tren perubahan.";try{const c=await n.json();typeof(c==null?void 0:c.detail)=="string"&&(d=c.detail)}catch{}throw new Xe(n.status,d)}const s=await n.blob(),r=URL.createObjectURL(s),o=document.createElement("a");o.href=r,o.download=a,document.body.appendChild(o),o.click(),o.remove(),URL.revokeObjectURL(r)}},Si=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],vn=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function l(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function I(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function Za(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,s]=String(t).split("."),r=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!s||/^0+$/.test(s)?r:`${r},${s.replace(/0+$/,"")}`}function V(e,a=!1){const t=I(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${Za(Math.abs(t),2)}`}function fa(e,a=!1,t="%"){const n=I(e);if(n===null)return"n.a.";const s=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${s}`:`${n<0?"-":a?"+":""}${Za(Math.abs(n),2)}${s}`}function oe(e,a=!1,t="%"){return fa(e,a,t==="poin persentase"?"pp":t)}const Ot=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function Qe(e){return e?typeof e=="string"?!Ot.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!Ot.has(e.key):!0}function gt(e,a=!1){const t=I(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${Za(Math.abs(t),1)} hari`}function ue(e,a,t=!1){const n=I(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?V(n,t):a==="%"||a==="poin persentase"?fa(n,t,a):a==="hari"?gt(n,t):`${n<0?"-":t&&n>0?"+":""}${Za(Math.abs(n),2)}`}function re(e,a,t=!0){const n=I(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function yn(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2])-1;return`${a?vn[s]:Si[s]} ${n}`}const xi={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function Pa(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2]);if(a==="monthly")return yn(e);if(a==="quarterly"){const r=Math.ceil(s/3);return`Q${r} ${n} (${xi[r]})`}return`FY ${n} (Jan s.d. Des ${n})`}function At(e,a){const t=Array.from(new Set(e)).filter(s=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(s)).sort((s,r)=>r.localeCompare(s));return a==="monthly"?t.map(s=>({value:s,label:yn(s)})):a==="quarterly"?t.filter(r=>{const o=Number(r.slice(5,7));return o===3||o===6||o===9||o===12}).map(r=>({value:r,label:Pa(r,"quarterly")})):t.filter(s=>s.endsWith("-12")).map(s=>({value:s,label:Pa(s,"annual")}))}function Wa(e,a,t){const n=At(t,a);if(n.length===0||n.some(r=>r.value===e))return e;const s=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(s){const r=s[1],o=Number(s[2]);if(a==="quarterly"){const d=String(Math.ceil(o/3)*3).padStart(2,"0"),c=`${r}-${d}`;if(n.some(u=>u.value===c))return c}else if(a==="annual"){const d=`${r}-12`;if(n.some(c=>c.value===d))return d}}return n[0].value}function sa(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function be(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${vn[t]} ${a[1]}`}function Ut(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const ft="verifat_kpi_slots_v1",Ei='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',Ai='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Pi(){try{const e=window.localStorage.getItem(ft);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,s]of Object.entries(a))if(Array.isArray(s)){const r=s.filter(o=>typeof o=="string"&&o.length>0);r.length>0&&(t[n]=r)}return t}catch{return{}}}function Li(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(ft);return}window.localStorage.setItem(ft,JSON.stringify(e))}catch{}}function Pt(e,a,t,n,s=4){const r=new Set(t.map(u=>u.key)),o=Math.min(s,t.length),d=[],c=u=>{d.length<o&&r.has(u)&&!d.includes(u)&&d.push(u)};for(const u of e[a]??[])c(u);for(const u of n)c(u);for(const u of t)c(u.key);return d}function Ti(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const s=n[a];if(s===t)return{nextKeys:n,swappedIdx:null};const r=n.indexOf(t);return r>=0?(n[a]=t,n[r]=s,{nextKeys:n,swappedIdx:r}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function hn(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${l(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${l(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${l(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function kn(e,a){const t=a[0];return e.map(n=>{const s=n.key===t,r=!s&&a.includes(n.key),o=s?"Aktif":r?"Tukar":"";return`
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
      `}).join("")}function _n(e){const a=e.shortTitle??e.title;return`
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
  `}function $n(e,a,t){const n=new Map(a.map(d=>[d.key,d])),s=t.map(d=>n.get(d)).filter(d=>!!d);if(s.length===0)return"";const[r,...o]=s;return`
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
            ${hn(r)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${kn(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${Ei}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${Ai}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kpi-compact-stack">
        ${o.map((d,c)=>{const u=c+1;return`
              <div class="kpi-compact-slot" data-kpi-slot-wrap="${u}">
                <button
                  type="button"
                  class="kpi-compact-row"
                  data-kpi-slot="${u}"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Ubah metrik: ${l(d.shortTitle??d.title)}"
                >
                  ${_n(d)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let da=null;function wn(e){da&&(da(),da=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(v=>[v.key,v]));let n=[...e.activeKeys],s=null,r=null,o=null;const d=a.querySelector("[data-kpi-hero-inner]"),c=a.querySelector('[data-kpi-slot="0"]'),u=a.querySelector(".kpi-hero-back"),p=a.querySelector("[data-kpi-back-grid]"),h=v=>{v&&(v.classList.remove("is-swapped"),v.offsetWidth,v.classList.add("is-swapped"),window.setTimeout(()=>v.classList.remove("is-swapped"),480))},_=v=>{!d||!c||!u||(d.classList.toggle("is-flipped",v),c.setAttribute("aria-expanded",String(v)),u.setAttribute("aria-hidden",String(!v)))},m=()=>{if(s!==null){const v=a.querySelector(`[data-kpi-slot="${s}"]`);v==null||v.setAttribute("aria-expanded","false")}s=null,r&&(r.remove(),r=null),o&&(o.remove(),o=null)},g=v=>{const k=t.get(n[0]);c&&k&&(c.innerHTML=hn(k),c.setAttribute("aria-label",`Ubah metrik utama: ${k.title}`)),p&&(p.innerHTML=kn(e.catalog,n));for(let P=1;P<n.length;P+=1){const E=a.querySelector(`[data-kpi-slot="${P}"]`),j=t.get(n[P]);E&&j&&(E.innerHTML=_n(j),E.setAttribute("aria-label",`Ubah metrik: ${j.shortTitle??j.title}`))}for(const P of v)h(P===0?c:a.querySelector(`[data-kpi-slot="${P}"]`))},y=(v,k,P)=>{const{nextKeys:E,swappedIdx:j}=Ti(n,v,k),T=E.some(($,U)=>$!==n[U]);n=E,T&&(e.onChangeSlots(e.scopeKey,[...n]),g(j!==null?[v,j]:[v])),P?_(!1):m()},A=v=>{const k=Pt({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=k,e.onChangeSlots(e.scopeKey,null),g(k.map((P,E)=>E)),v?_(!1):m()},x=v=>{if(_(!1),s===v){m();return}m();const k=a.querySelector(`[data-kpi-slot-wrap="${v}"]`),P=a.querySelector(`[data-kpi-slot="${v}"]`);if(!k||!P)return;s=v,P.setAttribute("aria-expanded","true");const E=n[v],j=e.catalog.map(T=>{const $=T.key===E,U=!$&&n.includes(T.key),D=$?"Aktif":U?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${$?"is-active":""}"
            role="option"
            aria-selected="${$}"
            data-kpi-pop-pick="${l(T.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${l(T.shortTitle??T.title)}</span>
              ${D?`<span class="kpi-pop-tag ${$?"is-active":""}">${D}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${l(T.valueText)}</span>
          </button>
        `}).join("");o=document.createElement("div"),o.className="kpi-popover-backdrop",o.addEventListener("click",()=>m()),document.body.appendChild(o),r=document.createElement("div"),r.className="kpi-popover",r.setAttribute("role","dialog"),r.setAttribute("aria-label","Pilih variabel kartu"),r.innerHTML=`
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
    `,r.addEventListener("click",T=>{const $=T.target;if(!$)return;const U=$.closest("[data-kpi-pop-pick]");if(U!=null&&U.dataset.kpiPopPick){y(v,U.dataset.kpiPopPick,!1),P.focus({preventScroll:!0});return}if($.closest('[data-kpi-reset="pop"]')){A(!1),P.focus({preventScroll:!0});return}$.closest('[data-kpi-close="pop"]')&&(m(),P.focus({preventScroll:!0}))}),k.appendChild(r)};c==null||c.addEventListener("click",()=>{m(),_(!0)}),c==null||c.addEventListener("keydown",v=>{(v.key==="Enter"||v.key===" ")&&(v.preventDefault(),m(),_(!0))}),u==null||u.addEventListener("click",v=>{const k=v.target;if(!k)return;const P=k.closest("[data-kpi-back-pick]");if(P!=null&&P.dataset.kpiBackPick){y(0,P.dataset.kpiBackPick,!0),c==null||c.focus({preventScroll:!0});return}if(k.closest('[data-kpi-reset="hero"]')){A(!0),c==null||c.focus({preventScroll:!0});return}k.closest('[data-kpi-close="hero"]')&&(_(!1),c==null||c.focus({preventScroll:!0}))}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(v=>{v.addEventListener("click",()=>{const k=Number(v.dataset.kpiSlot??0);k>=1&&x(k)})});const S=v=>{if(!a.isConnected){L();return}const k=v.target;if(k){if(s!==null&&r&&!r.contains(k)){const P=a.querySelector(`[data-kpi-slot-wrap="${s}"]`);P!=null&&P.contains(k)||m()}d!=null&&d.classList.contains("is-flipped")&&!d.contains(k)&&_(!1)}},b=v=>{var k;if(!a.isConnected){L();return}if(v.key==="Escape")if(s!==null){const P=s;m(),(k=a.querySelector(`[data-kpi-slot="${P}"]`))==null||k.focus({preventScroll:!0})}else d!=null&&d.classList.contains("is-flipped")&&(_(!1),c==null||c.focus({preventScroll:!0}))},L=()=>{m(),document.removeEventListener("click",S),document.removeEventListener("keydown",b),da===L&&(da=null)};document.addEventListener("click",S),document.addEventListener("keydown",b),da=L}function Sn(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,analystDropdownOpen:!1,mobileSheetOpen:!1,mobileAnalystSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,monInvoiceDrafts:null,monOpsTab:"ap",monArAging:null,monBankRecon:null,planMode:"forecast",planSubView:"budget",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,planLiveSyncResult:null,planLiveSyncBusy:!1,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",openPeriodBasis:"prorata",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,trendsRange:6,trendsMetric:"revenue",trendsMixMode:"rp",trendsBridgeMode:"span",trendsMobSuppView:"cards",trendsMobBridgeView:"chart",trendsFocusedIdx:null,trendsData:null,trendsLoading:!1,trendsError:null,trendsDrawerOpen:!1,trendsDrawerMeta:null,trendsDrilldownLoading:!1,trendsDrilldownData:null,trendsExporting:!1,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:Pi(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0,repWaPanelOpen:!1,repWaApproved:!1,repWaPreview:null,demoStatus:null,onboardingStatus:null,onboardingSubmitting:!1,adminTab:"users",adminAlertsSubTab:"rules",adminLlmSubTab:"profiles",adminContextEntries:[],adminContextLoading:!1,adminContextSaving:!1,adminContextError:null,adminContextEditingId:null,adminLlmTraces:null,adminTracesLoading:!1,adminTracesError:null,adminExpandedTraceId:null,adminKnowledgeDocs:[],adminKnowledgeLoading:!1,adminKnowledgeSaving:!1,adminKnowledgeError:null,adminSemanticVersion:"",adminSemanticMetrics:[],adminSemanticLoading:!1,adminSemanticError:null,adminUsers:[],adminEntities:[],adminLoading:!1,adminUserSearch:"",adminUserStatusFilter:"all",adminUserEntityFilter:"all",adminEntitySearch:"",adminEntityLevelFilter:"all",adminEntityStatusFilter:"all",adminLlmConfig:null,adminLlmProfiles:[],adminLlmChain:[],adminLlmProfilesLoading:!1,adminLlmTestingProfileId:null,adminLlmLoading:!1,adminLlmSaving:!1,adminLlmTesting:!1,adminLlmTestResult:null,adminAlertEntityId:"",adminWaSavingUserId:null,adminWaTestingUserId:null,adminUserSavingId:null,adminEditingScopeUserId:null,adminDrawer:null,adminModal:null,adminScheduler:null,adminSchedulerLoading:!1,adminSchedulerSaving:!1,adminSchedulerRunningJob:null,adminSchedulerDryRun:!0,adminBotStatus:null,adminBotStatusLoading:!1,notifDrawerOpen:!1,notifStatusFilter:"unread",notifCategoryFilter:"all",notifUnreadCount:0,notifItems:[],notifLoading:!1,notifEvaluating:!1,alertRulesCanEdit:!1,alertRulesIsCustomized:!1,alertRules:[],alertRulesLoading:!1,alertRulesSaving:!1,waBinding:null,closeChecklistCollapsed:!1,drilldownOpen:!1,drilldownLoading:!1,drilldownData:null,closeChecklist:null,investigatingAnomaly:!1,investigationResult:null,investigationError:null,entityContextNotes:[],entityNotesCollapsed:!0,entityNotesLoading:!1,entityNotesSaving:!1,entityNotesError:null,entityNoteEditingId:null,assistantOpen:!1,assistantClosing:!1,assistantExpanded:!1,assistantQuickPromptsOpen:!1,assistantSending:!1,assistantCycle:"monthly",assistantPeriod:"2026-12",assistantThread:[],assistantExpandedCitationMsgId:null,assistantError:null,pendingApprovals:[],approvalsLoading:!1,approvalBusyCode:null,approvalSubmitting:!1}}function ze(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Fe(e,a){var n;const t=ze(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function Ci(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function et(e){return["monthly","quarterly","annual"]}const Mi=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"],qt=`<svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <rect x="6" y="5" width="20" height="4.4" rx="2.2" fill="#FFFFFF"/>
  <rect x="6" y="13.5" width="14.5" height="4.4" rx="2.2" fill="#C7D5FE"/>
  <rect x="6" y="5" width="4.6" height="22" rx="2.3" fill="#FFFFFF"/>
  <circle cx="23.5" cy="23.5" r="3.4" fill="#86EFAC"/>
</svg>`,xn=`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="15 3 21 3 21 9"></polyline>
  <polyline points="9 21 3 21 3 15"></polyline>
  <line x1="21" y1="3" x2="14" y2="10"></line>
  <line x1="3" y1="21" x2="10" y2="14"></line>
</svg>`,En=`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="4 14 10 14 10 20"></polyline>
  <polyline points="20 10 14 10 14 4"></polyline>
  <line x1="14" y1="10" x2="21" y2="3"></line>
  <line x1="3" y1="21" x2="10" y2="14"></line>
</svg>`,Ri=`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <line x1="18" y1="6" x2="6" y2="18"></line>
  <line x1="6" y1="6" x2="18" y2="18"></line>
</svg>`,Di=["Ringkas kondisi periode ini","Penyimpangan terbesar vs anggaran","Kecukupan kas 14 hari"];function Bi(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}const An={get_financial_statement_summary:"Ringkasan 5 Laporan",get_variance_findings:"Temuan Varians",get_account_drilldown_lines:"Rincian Jurnal Akun",get_cash_and_payables_status:"Kas & Utang Pemasok",get_ar_and_bank_recon_status:"Piutang & Rekonsiliasi Bank",get_entity_context_packet:"Konteks Entitas",compute_financial_metrics:"Kalkulator Metrik Decimal",compare_entities_metrics:"Bandingkan Antarunit",get_multi_period_trend:"Tren Multi-Periode",search_company_knowledge:"Pengetahuan Perusahaan"};function Pn(e){return An[e]??e.replace(/_/g," ")}function Nt(e){return l(e).replace(/\n/g,"<br>")}function vt(e){return e.scrollHeight-e.scrollTop-e.clientHeight<=80}function Ln(e){const a=ze(e),t=(a==null?void 0:a.entity_name)??e.entityId,n=et(),s=n.includes(e.assistantCycle)?e.assistantCycle:n[0],r=a&&a.periods.length>0?a.periods:Mi,o=At(r,s),c=(o.some(p=>p.value===e.assistantPeriod)||!e.assistantPeriod?o:[{value:e.assistantPeriod,label:e.assistantPeriod},...o]).map(p=>`<option value="${l(p.value)}" ${p.value===e.assistantPeriod?"selected":""}>${l(p.label)}</option>`).join(""),u=n.map(p=>`<option value="${l(p)}" ${p===s?"selected":""}>${l(sa(p))}</option>`).join("");return{entityName:t,cycleOptionsHtml:u,periodOptionsHtml:c}}function Ii(e,a,t){if(!a||a.length===0)return"";const n=e.replace(/[^a-zA-Z0-9_-]/g,"-"),s=t?`<div class="assistant-citation-panel" id="ast-cite-panel-${l(n)}" role="region" aria-label="Rincian sumber bukti">
        ${a.map(r=>{const o=r.source_sha256?r.source_sha256.slice(0,8):"";return`
              <div class="assistant-citation-item">
                <div class="assistant-citation-item-top">
                  <span class="assistant-citation-tool">${l(Pn(r.tool))}</span>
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
  `}function Fi(e,a){if(e.role==="user")return`
      <div class="assistant-msg is-user">
        <div class="assistant-bubble">${Nt(e.text)}</div>
        <span class="assistant-msg-time">${l(e.timestamp)}</span>
      </div>
    `;const t=e.audit_status==="verified"?'<span class="assistant-audit-badge">Teraudit Decimal</span>':e.blocked?'<span class="assistant-blocked-badge">Dibatasi Keamanan</span>':"",n=e.graph_used==="investigation_graph"&&e.tools_called&&e.tools_called.length>0?`<div class="assistant-tools-row" aria-label="Alat penelusuran yang dipanggil">${e.tools_called.map(o=>`<span class="assistant-tool-chip">${l(Pn(o))}</span>`).join("")}</div>`:"",s=[];e.llm_mode&&s.push(`Mode: ${e.llm_mode}`),e.source_sha256&&s.push(`SHA-256: ${e.source_sha256.slice(0,8)}`),e.security_category&&s.push(`Kategori: ${e.security_category}`);const r=s.length?`<div class="assistant-msg-footnote tabular">${l(s.join(" | "))}</div>`:"";return`
    <div class="assistant-msg is-bot">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Fiannce</span>
          ${t}
        </div>
        <div class="assistant-msg-copy tabular">${Nt(e.text)}</div>
        ${n}
        ${Ii(e.id,e.citations,a)}
        ${r}
      </div>
      <span class="assistant-msg-time">${l(e.timestamp)}</span>
    </div>
  `}function ji(){return`
    <div class="assistant-msg is-bot" id="assistant-typing-card" role="status" aria-live="polite">
      <div class="assistant-typing-bubble">
        <span>Fiannce sedang mengetik</span>
        <span class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
      </div>
    </div>
  `}function Tn(e){var s;const a=!!((s=e.session)!=null&&s.is_demo),t=e.pendingApprovals.filter(r=>r.entity_id===e.entityId);if(t.length===0)return"";const n=t.map(r=>{const o=e.approvalBusyCode===r.ticket_code,d=a||!r.can_decide||o,c=a?"Mode Demo baca-saja":r.can_decide?"":r.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
        <div class="assistant-approval-card" data-dock-approval-card="${l(r.ticket_code)}">
          <div class="assistant-approval-top">
            <span class="assistant-approval-code tabular">${l(r.ticket_code)}</span>
            <span class="assistant-approval-type">${l(Bi(r.action_type))}</span>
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
  `}function Cn(e){const a=`
    <div class="assistant-welcome-card">
      <strong>Selamat datang di Fiannce</strong>
      <p>Saya siap membantu membedah tren kinerja, penyimpangan anggaran, dan kecukupan kas berdasarkan data teraudit pada layar aktif Anda.</p>
    </div>
  `,t=e.assistantThread.map(r=>Fi(r,e.assistantExpandedCitationMsgId===r.id)).join(""),n=e.assistantSending?ji():"",s=e.assistantError?`<div class="assistant-error-box" role="alert">${l(e.assistantError)}</div>`:"";return`${a}${t}${n}${s}`}function Ki(e){if(!e.session)return"";const a=e.assistantOpen,t=e.assistantClosing,n=e.assistantExpanded,s=e.assistantQuickPromptsOpen,r=e.assistantSending,{entityName:o,cycleOptionsHtml:d,periodOptionsHtml:c}=Ln(e),u=["assistant-panel"];a?u.push("is-open"):t&&u.push("is-closing"),n&&u.push("is-expanded");const p=n?"Kecilkan panel Fiannce":"Perbesar panel Fiannce",h=n?"Kecilkan panel":"Perbesar panel";return`
    <div class="assistant-dock-root no-print" id="assistant-dock-root">
      <button
        type="button"
        class="assistant-launcher ${a?"is-hidden":""}"
        id="assistant-launcher"
        data-tooltip="Fiannce"
        aria-expanded="${a}"
        aria-controls="assistant-panel"
        aria-label="Buka Fiannce"
      >${qt}</button>

      <aside
        class="${u.join(" ")}"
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
            <div class="assistant-avatar" aria-hidden="true">${qt}</div>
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
            >${n?En:xn}</button>
            <button
              type="button"
              class="assistant-icon-btn"
              id="btn-assistant-close"
              title="Tutup Fiannce"
              aria-label="Tutup panel Fiannce"
            >${Ri}</button>
          </div>
        </div>

        <div class="assistant-context-bar" id="assistant-context-bar" aria-label="Konteks pertanyaan Fiannce">
          <span class="assistant-ctx-scope" id="assistant-ctx-scope" title="${l(o)}">${l(o)}</span>
          <div class="assistant-ctx-pickers">
            <select id="assistant-cycle" aria-label="Siklus pertanyaan Fiannce">${d}</select>
            <select id="assistant-period" aria-label="Periode pertanyaan Fiannce">${c}</select>
          </div>
        </div>

        <div class="assistant-approval-slot" id="assistant-approval-slot">${Tn(e)}</div>

        <div class="assistant-messages-wrap">
          <div
            class="assistant-messages"
            id="assistant-messages"
            role="log"
            aria-live="polite"
            aria-label="Riwayat percakapan Fiannce"
          >
            ${Cn(e)}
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
                ${Di.map((_,m)=>`<button type="button" class="fd-qp-btn" data-assistant-prompt="${l(_)}" ${r?'disabled aria-busy="true"':""}>${m+1}. ${l(_)}</button>`).join("")}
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
  `}function Me(e,a){const t=document.getElementById("assistant-dock-root"),n=document.getElementById("assistant-launcher"),s=document.getElementById("assistant-panel"),r=document.getElementById("btn-assistant-expand"),o=document.getElementById("assistant-ctx-scope"),d=document.getElementById("assistant-cycle"),c=document.getElementById("assistant-period"),u=document.getElementById("assistant-messages"),p=document.getElementById("btn-assistant-scroll-bottom"),h=document.getElementById("btn-assistant-qp-toggle"),_=document.getElementById("assistant-qp-drawer"),m=document.getElementById("assistant-input"),g=document.getElementById("assistant-send-btn");if(!t||!n||!s||!u||!m||!g)return!1;const y=e.assistantOpen,A=e.assistantClosing,x=e.assistantExpanded,S=e.assistantQuickPromptsOpen,b=e.assistantSending;n.classList.toggle("is-hidden",y),n.setAttribute("aria-expanded",String(y)),s.classList.toggle("is-open",y),s.classList.toggle("is-closing",!y&&A),s.classList.toggle("is-expanded",x),s.setAttribute("aria-hidden",String(!y)),r&&(r.innerHTML=x?En:xn,r.setAttribute("aria-pressed",String(x)),r.setAttribute("aria-label",x?"Kecilkan panel Fiannce":"Perbesar panel Fiannce"),r.setAttribute("title",x?"Kecilkan panel":"Perbesar panel"));const{entityName:L,cycleOptionsHtml:v,periodOptionsHtml:k}=Ln(e);o&&(o.textContent=L,o.setAttribute("title",L)),d&&(d.innerHTML=v),c&&(c.innerHTML=k);const P=document.getElementById("assistant-approval-slot");P&&(P.innerHTML=Tn(e));const E=(a==null?void 0:a.forceScrollBottom)===!0||(a==null?void 0:a.scrollBottom)!==!1&&vt(u);return u.innerHTML=Cn(e),E&&(u.scrollTop=u.scrollHeight),p&&p.classList.toggle("is-visible",!vt(u)),h&&h.setAttribute("aria-expanded",String(S)),_&&(_.classList.toggle("is-open",S),_.setAttribute("aria-hidden",String(!S))),m.disabled=b,g.disabled=b,g.textContent=b?"Memproses...":"Kirim",g.setAttribute("aria-label",b?"Memproses pertanyaan":"Kirim pertanyaan"),b?(m.setAttribute("aria-busy","true"),g.setAttribute("aria-busy","true")):(m.removeAttribute("aria-busy"),g.removeAttribute("aria-busy")),t.querySelectorAll(".fd-qp-btn").forEach(j=>{j.disabled=b,b?j.setAttribute("aria-busy","true"):j.removeAttribute("aria-busy")}),!0}function Oi(e,a,t){const n=e.querySelector("#assistant-launcher"),s=e.querySelector("#btn-assistant-expand"),r=e.querySelector("#btn-assistant-close"),o=e.querySelector("#assistant-cycle"),d=e.querySelector("#assistant-period"),c=e.querySelector("#btn-assistant-qp-toggle"),u=e.querySelector("#btn-assistant-scroll-bottom"),p=e.querySelector("#assistant-form"),h=e.querySelector("#assistant-input"),_=e.querySelector("#assistant-messages");n==null||n.addEventListener("click",()=>{t.onToggleAssistant(!0)}),s==null||s.addEventListener("click",()=>{const b=e.querySelector("#assistant-panel");b&&(b.style.height=""),t.onToggleAssistantExpand(!a.assistantExpanded)});const m=e.querySelector("#assistant-panel"),g=e.querySelector("#assistant-panel-resize-handle"),y=e.querySelector("#assistant-input-resize-handle"),A=(b,L,v)=>{if(!b||!L)return;let k=null,P=0,E=0;const j=()=>{var T;if(k!==null){try{b.hasPointerCapture(k)&&b.releasePointerCapture(k)}catch{}k=null,b.classList.remove("is-dragging"),(T=v.onEnd)==null||T.call(v)}};b.addEventListener("pointerdown",T=>{var $;if(!(T.button!==0&&T.pointerType==="mouse")){T.preventDefault(),k=T.pointerId,P=T.clientY,E=L.getBoundingClientRect().height||v.min,b.classList.add("is-dragging"),($=v.onStart)==null||$.call(v);try{b.setPointerCapture(T.pointerId)}catch{}}}),b.addEventListener("pointermove",T=>{if(k!==T.pointerId)return;const $=Math.max(v.min,Math.min(v.max(),Math.round(E-(T.clientY-P))));L.style.height=`${$}px`}),b.addEventListener("pointerup",j),b.addEventListener("pointercancel",j)};A(y,h,{min:44,max:()=>220}),A(g,m,{min:420,max:()=>Math.max(420,Math.round(window.innerHeight*.88)),onStart:()=>m==null?void 0:m.classList.add("is-resizing"),onEnd:()=>m==null?void 0:m.classList.remove("is-resizing")}),r==null||r.addEventListener("click",()=>{t.onToggleAssistant(!1)}),o==null||o.addEventListener("change",()=>{const b=o.value;b&&t.onChangeAssistantCycle(b)}),d==null||d.addEventListener("change",()=>{const b=d.value;b&&t.onChangeAssistantPeriod(b)}),c==null||c.addEventListener("click",()=>{t.onToggleAssistantQuickPrompts(!a.assistantQuickPromptsOpen)}),e.querySelectorAll(".fd-qp-btn").forEach(b=>{b.addEventListener("click",()=>{var v;if(a.assistantSending)return;const L=((v=b.dataset.assistantPrompt)==null?void 0:v.trim())??"";L&&(t.onToggleAssistantQuickPrompts(!1),t.onSendAssistantMessage(L))})});const x=()=>{if(a.assistantSending)return;const b=(h==null?void 0:h.value.trim())??"";if(!b){h==null||h.focus();return}h&&(h.value=""),t.onSendAssistantMessage(b)};p==null||p.addEventListener("submit",b=>{b.preventDefault(),!a.assistantSending&&x()}),h==null||h.addEventListener("keydown",b=>{if(b.key==="Enter"&&!b.shiftKey){if(b.preventDefault(),a.assistantSending)return;x()}});const S=e.querySelector("#assistant-approval-slot");S==null||S.addEventListener("click",b=>{var P;const L=(P=b.target)==null?void 0:P.closest("[data-dock-approval-decision]");if(!L||L.disabled)return;const v=L.dataset.ticketCode,k=L.dataset.dockApprovalDecision;!v||k!=="approve"&&k!=="reject"||t.onDecideApproval(v,k,"")}),_==null||_.addEventListener("click",b=>{var k;const L=(k=b.target)==null?void 0:k.closest("[data-citation-toggle]");if(!L)return;const v=L.dataset.citationToggle;v&&t.onToggleAssistantCitation(v)}),_==null||_.addEventListener("scroll",()=>{u&&u.classList.toggle("is-visible",!vt(_))}),u==null||u.addEventListener("click",()=>{if(!_)return;const b=typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;typeof _.scrollTo=="function"?_.scrollTo({top:_.scrollHeight,behavior:b?"auto":"smooth"}):_.scrollTop=_.scrollHeight,u.classList.remove("is-visible")}),_&&(_.scrollTop=_.scrollHeight)}function Ui(e,a=[]){return Array.from({length:e},(t,n)=>`<div class="skel skel-line" style="width:${a[n%a.length]??"100%"};"></div>`).join("")}function Lt(){return`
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
  `}function Ue(e=4,a=4,t="Memuat data tabel..."){const n=Math.max(1,Math.min(12,e)),s=Math.max(2,Math.min(8,a)),r=Array.from({length:n},(o,d)=>{const c=Array.from({length:s},(u,p)=>`<div class="skel skel-line" style="width:${p===0?"78%":(d+p)%2===0?"62%":"48%"};"></div>`).join("");return`<div class="skel-table-row" style="grid-template-columns:repeat(${s}, minmax(0, 1fr));">${c}</div>`}).join("");return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(t)}</span>
      <div class="skel-table">${r}</div>
    </div>
  `}function Ve(e=3,a="Memuat data..."){const t=["54%","92%","78%","86%","64%"];return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(a)}</span>
      <div class="card skel-card-pad">
        ${Ui(Math.max(1,Math.min(8,e)),t)}
      </div>
    </div>
  `}function qi(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat arsip laporan resmi...</span>
      ${Lt()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:18px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:18px; margin-bottom:12px;"></div>
        ${Ue(4,5,"Memuat baris laporan...")}
      </div>
    </div>
  `}function Ni(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat paket Laporan Resmi Direksi...</span>
      <div class="skel-tabs">
        ${Array.from({length:6},(e,a)=>`<div class="skel skel-pill" style="width:${a===0?112:96}px;"></div>`).join("")}
      </div>
      ${Lt()}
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
  `}function Hi(){return`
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
  `}function Gi(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat data kas likuid dan daftar tagihan pemasok...</span>
      <div class="skel-pulse-grid">
        ${Array.from({length:4},()=>`
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:56%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:20px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
      ${Lt()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:16px; margin-bottom:12px;"></div>
        ${Ue(4,5,"Memuat daftar tagihan...")}
      </div>
    </div>
  `}function zi(){return`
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
        ${Ue(5,6,"Memuat matriks 12 bulan...")}
      </div>
    </div>
  `}function Vi(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}function Wi(e){if(!e)return"n.a.";const a=be(e),t=/T(\d{2}:\d{2})/.exec(e);return t?`${a} ${t[1]}`:a}function Yi(e,a){var n;const t=(n=e.session)==null?void 0:n.scopes.find(s=>s.entity_id===a);return(t==null?void 0:t.entity_name)??a}const Ji={ap_due:"Utang Pemasok (AP)",ar_due:"Piutang Klien (AR)",cash_floor:"Batas Aman Kas 14 Hari",cost_spike:"Lonjakan Biaya >5%",consolidation:"Selisih Eliminasi Grup",daily_digest:"Ringkasan Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan",sync_warning:"Peringatan Sinkronisasi Data"};function Xi(e){const a=Math.max(0,e.notifUnreadCount),t=e.pendingApprovals.length,n=a+t,s=n>99?"99+":String(n);return`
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
  `}function Ht(e){const a=document.getElementById("btn-notif-bell"),t=document.getElementById("notif-backdrop"),n=document.getElementById("notif-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Qi(e){var d;const a=!!((d=e.session)!=null&&d.is_demo),t=e.notifDrawerOpen?"is-open":"",n=[{key:"unread",label:"Belum Dibaca"},{key:"all",label:"Semua"},{key:"snoozed",label:"Ditunda"},{key:"resolved",label:"Selesai"}],s=c=>{const u=e.approvalBusyCode===c.ticket_code,p=a||!c.can_decide||u,h=c.ticket_code.replace(/[^a-zA-Z0-9_-]/g,"-"),_=Yi(e,c.entity_id),m=a?"Mode Demo baca-saja":c.can_decide?"":c.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
      <article class="notif-approval-card" data-approval-card="${l(c.ticket_code)}">
        <div class="notif-item-top">
          <span class="notif-approval-code tabular">${l(c.ticket_code)}</span>
          <span class="badge is-accent">${l(Vi(c.action_type))}</span>
        </div>
        <div class="notif-title">${l(c.summary_label)}</div>
        <div class="notif-approval-meta">
          <span><strong>Entitas:</strong> ${l(_)} (${l(sa(c.cycle))} ${l(Pa(c.period_id,c.cycle))})</span>
          <span><strong>Pengaju:</strong> ${l(c.requested_by)}</span>
          <span><strong>Batas waktu:</strong> <span class="tabular">${l(Wi(c.expires_at))}</span></span>
        </div>
        ${m?`<p class="notif-approval-reason" role="note">${l(m)}</p>`:""}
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
            ${u?'aria-busy="true"':""}
          >${u?"Memproses...":"Setujui"}</button>
          <button
            type="button"
            class="btn admin-btn-danger"
            data-approval-decision="reject"
            data-ticket-code="${l(c.ticket_code)}"
            ${p?"disabled":""}
            ${u?'aria-busy="true"':""}
          >${u?"Memproses...":"Tolak"}</button>
        </div>
      </article>
    `},r=e.pendingApprovals.length>0?`<section class="notif-approval-section" id="notif-approval-section" aria-labelledby="notif-approval-heading">
          <div class="notif-approval-section-head">
            <h3 id="notif-approval-heading" class="notif-approval-heading">Menunggu Persetujuan</h3>
            <span class="badge is-warn tabular">${e.pendingApprovals.length} tiket</span>
          </div>
          ${e.pendingApprovals.map(s).join("")}
        </section>`:"",o=(e.notifLoading||e.approvalsLoading)&&e.notifItems.length===0&&e.pendingApprovals.length===0?Ve(4,"Memuat daftar notifikasi..."):e.notifItems.length===0?'<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>':e.notifItems.map(c=>{const u=c.severity==="high"?'<span class="badge is-danger">Prioritas Tinggi</span>':c.severity==="medium"?'<span class="badge is-warn">Perlu Tindak Lanjut</span>':'<span class="badge is-ok">Informasi</span>',p=c.status==="unread"?"Belum Dibaca":c.status==="snoozed"?`Ditunda${c.snoozed_until?` hingga ${c.snoozed_until.slice(0,16).replace("T"," ")}`:""}`:c.status==="resolved"?"Selesai":"Sudah Dibaca",_=I(c.amount_idr??null)!==null?`<strong>${l(V(c.amount_idr??null))}</strong>`:"",m=c.due_date?`<span>Jatuh tempo: ${l(c.due_date)}</span>`:"";return`
              <article class="notif-item ${c.status==="unread"?"is-unread":""} ${c.status==="resolved"?"is-resolved":""}" data-notif-id="${l(c.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${l(Ji[c.category]??c.category)}</span>
                  ${u}
                </div>
                <div class="notif-title">${l(c.title)}</div>
                <p class="notif-summary">${l(c.summary)}</p>
                ${_||m?`<div class="notif-meta">${_}${m}</div>`:""}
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
  `}function Zi(e,a,t){var n,s,r,o,d;(n=e.querySelector("#btn-notif-bell"))==null||n.addEventListener("click",c=>{c.stopPropagation(),t.onToggleNotifDrawer(!a.notifDrawerOpen)}),(s=e.querySelector("#btn-close-notif"))==null||s.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),(r=e.querySelector("#notif-backdrop"))==null||r.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),e.querySelectorAll("[data-notif-status]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.notifStatus;u&&t.onChangeNotifFilter(u,a.notifCategoryFilter)})}),(o=e.querySelector("#sel-notif-category"))==null||o.addEventListener("change",c=>{const u=c.target.value;t.onChangeNotifFilter(a.notifStatusFilter,u)}),(d=e.querySelector("#btn-eval-alerts"))==null||d.addEventListener("click",()=>{t.onEvaluateAlerts()}),e.querySelectorAll("[data-notif-act]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.nid,p=c.dataset.notifAct;!u||!p||t.onActNotification(u,p==="snooze"?{action:"snooze",snooze_hours:24}:{action:p})})}),e.querySelectorAll("[data-approval-decision]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.ticketCode,p=c.dataset.approvalDecision;if(!u||p!=="approve"&&p!=="reject")return;const h=c.closest("[data-approval-card]"),_=h==null?void 0:h.querySelector("[data-approval-note]"),m=(_==null?void 0:_.value.trim())??"";t.onDecideApproval(u,p,m)})})}const es=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function yt(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function ht(e){const a=document.getElementById("btn-analyst-dropdown"),t=document.getElementById("analyst-dropdown");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function Gt(e){const a=document.getElementById("btn-mob-analyst"),t=document.getElementById("analyst-sheet-backdrop"),n=document.getElementById("mobile-analyst-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function zt(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function as(e,a,t){var o,d,c,u,p,h;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `;const s=_=>{e.querySelectorAll("[data-wiz-panel]").forEach(m=>{m.style.display=Number(m.dataset.wizPanel)===_?"":"none"}),e.querySelectorAll("[data-wiz-pill]").forEach(m=>{const g=Number(m.dataset.wizPill);m.classList.toggle("is-active",g===_),m.classList.toggle("is-done",g<_)})},r=()=>{const _=[];return e.querySelectorAll("[data-onb-row]").forEach(m=>{const g=v=>{var k;return((k=m.querySelector(`[data-onb-f="${v}"]`))==null?void 0:k.value.trim())??""},y=g("entity_id"),A=g("entity_name");if(!y||!A)return;const x=g("entity_level")==="branch"?"branch":"unit",S=x==="branch"&&g("parent_entity_id")||null,b=g("reporting_scope")==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",L=g("wa_aliases").split(",").map(v=>v.trim().toLowerCase()).filter(Boolean);_.push({entity_id:y,entity_name:A,sector:g("sector")||"other_sector",entity_level:x,parent_entity_id:S,reporting_scope:b,min_cash_floor_days:14,wa_aliases:L,erp_branch_code:g("erp_branch_code")||null})}),_};(o=e.querySelector("#btn-onb-next-1"))==null||o.addEventListener("click",()=>{s(2)}),(d=e.querySelector("#btn-onb-back-2"))==null||d.addEventListener("click",()=>s(1)),(c=e.querySelector("#btn-onb-next-2"))==null||c.addEventListener("click",()=>{var x,S,b;const _=((x=e.querySelector("#onb-company-id"))==null?void 0:x.value.trim())??"",m=((S=e.querySelector("#onb-company-name"))==null?void 0:S.value.trim())??"",g=((b=e.querySelector("#onb-admin-user"))==null?void 0:b.value.trim())??"",y=r(),A=e.querySelector("#onb-review-summary");A&&(A.innerHTML=`
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${l(m)} (${l(_)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${l(g)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${y.length}):</strong> ${y.map(L=>`${l(L.entity_name)} [${L.entity_level==="branch"?"Cabang":"Unit"}]`).join(", ")||"Belum ada entitas"}</p>
      `),s(3)}),(u=e.querySelector("#btn-onb-back-3"))==null||u.addEventListener("click",()=>s(2)),(p=e.querySelector("#btn-onb-add-entity"))==null||p.addEventListener("click",()=>{const _=e.querySelector("#onb-entities-list"),m=_==null?void 0:_.querySelector("[data-onb-row]");if(!_||!m)return;const g=m.cloneNode(!0),y=_.querySelectorAll("[data-onb-row]").length;g.dataset.onbRow=String(y),g.querySelectorAll("[data-onb-f]").forEach(A=>{A.tagName==="INPUT"&&(A.value="")}),_.appendChild(g)}),(h=e.querySelector("#onboarding-form"))==null||h.addEventListener("submit",async _=>{var b,L,v,k,P,E;_.preventDefault();const m=((b=e.querySelector("#onb-company-id"))==null?void 0:b.value.trim())??"",g=((L=e.querySelector("#onb-company-name"))==null?void 0:L.value.trim())??"",y=((v=e.querySelector("#onb-admin-user"))==null?void 0:v.value.trim())??"",A=((k=e.querySelector("#onb-admin-name"))==null?void 0:k.value.trim())??"",x=((P=e.querySelector("#onb-admin-pass"))==null?void 0:P.value)??"",S=r();await((E=t.onBootstrapOnboarding)==null?void 0:E.call(t,{company_id:m,company_name:g,currency_code:"IDR",fiscal_year_start_month:1,admin_username:y,admin_full_name:A,admin_password:x,entities:S}))})}function ts(e,a,t){var r,o,d;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `,(o=e.querySelector("#btn-demo-cfo"))==null||o.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"cfo")}),(d=e.querySelector("#btn-demo-analyst"))==null||d.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"analyst")});const s=e.querySelector("#login-form");s==null||s.addEventListener("submit",async c=>{c.preventDefault();const u=e.querySelector("#inp-username"),p=e.querySelector("#inp-password"),h=e.querySelector("#btn-login-submit"),_=(u==null?void 0:u.value.trim())??"",m=(p==null?void 0:p.value)??"";if(_.length<2||m.length<6){const g=e.querySelector(".feedback-banner");if(g)g.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const y=document.createElement("div");y.className="feedback-banner is-error",y.setAttribute("role","alert"),y.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",s.before(y)}u==null||u.focus({preventScroll:!0});return}h&&(h.disabled=!0,h.textContent="Memverifikasi sesi..."),await t.onLogin(_,m)})}function Vt(e,a,t,n,s=!1){var R,O,te,Z,ne,le,N,G,Q,w,F,W,ee,ae,J,M,K;const r=a.session;if(!r){if(a.onboardingStatus&&!a.onboardingStatus.initialized&&!((R=a.demoStatus)!=null&&R.demo_enabled)){as(e,a,t);return}ts(e,a,t);return}const o=ze(a),d=et(),c=o&&o.periods.length>0?o.periods:es,u=At(c,a.cycle),p=a.activeTab==="monitoring",h=a.activeTab==="planning",_=a.activeTab==="trends",m=a.activeTab==="admin",g=a.activeTab==="analyst"||_,y=((O=a.workspace)==null?void 0:O.report.checks)??[],A=y.filter(q=>q.passed).length,x=(te=a.trendsData)==null?void 0:te.tie_out,S=p?`<span class="badge is-ok">Rentang aktif: ${l(be(a.monStartDate))} s.d. ${l(be(a.monEndDate))}</span>`:h?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:_?x?`<span class="badge ${x.is_balanced?"is-ok":"is-warn"} tabular">Rekonsiliasi ${x.passed_count}/${x.total_count}${x.is_balanced?" Cocok (Rp 0)":""}</span>`:`<span class="badge">${l(sa(a.cycle))}</span>`:y.length>0?`<span class="badge ${(Z=a.workspace)!=null&&Z.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${A}/${y.length}${(ne=a.workspace)!=null&&ne.report.ready?" Cocok":""}</span>`:`<span class="badge">${l(sa(a.cycle))}</span>`,b=q=>q.is_group||q.entity_level==="group"?"Grup":q.entity_level==="branch"?q.reporting_scope==="pnl_cash_only"?"Cabang | L/R & Kas":"Cabang":q.has_children&&(q.children_count??0)>0?`Unit | ${q.children_count} Cabang`:"Unit",L=r.scopes.map(q=>{const ie=q.company_id===a.companyId&&q.entity_id===a.entityId;return`
        <button type="button" class="unit-opt${q.entity_level==="branch"?" is-branch":""}" role="menuitemradio" data-popover-scope="${l(q.company_id)}::${l(q.entity_id)}" aria-checked="${ie}">
          <span class="unit-opt-name">${l(q.entity_name)}</span>
          <span class="badge ${ie?"is-ok":""}">${l(b(q))}</span>
        </button>
      `}).join(""),v=u.map(q=>`<option value="${l(q.value)}" ${q.value===a.period?"selected":""}>${l(q.label)}</option>`).join(""),k=d.map(q=>`<button type="button" class="seg-btn" data-ctx-cycle="${q}" aria-pressed="${q===a.cycle}">${l(sa(q))}</button>`).join(""),P=_&&a.cycle==="monthly"?`<div class="field">
          <span class="field-label" id="lbl-trends-range">Rentang Periode</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-trends-range">
            ${[3,6,12].map(q=>`<button type="button" class="seg-btn" data-trends-range="${q}" aria-pressed="${a.trendsRange===q}">${q} Bulan</button>`).join("")}
          </div>
        </div>`:"",E=p||h||m?`<div class="ctx-right">${S}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${k}</div>
        </div>
        ${P}
        <div class="field">
          <label for="ctx-period">${_?"Periode Akhir":"Periode"}</label>
          <select id="ctx-period">${v}</select>
        </div>
        <div class="ctx-right">${S}</div>
      </div>
    `,j=m?`Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${r.company_id}`:p?`${(o==null?void 0:o.entity_name)??a.entityId} | Rentang ${be(a.monStartDate)} s.d. ${be(a.monEndDate)}`:h?`${(o==null?void 0:o.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(o==null?void 0:o.entity_name)??a.entityId} | ${Pa(a.period,a.cycle)} | Siklus ${sa(a.cycle)}`,T=a.feedback?`is-${a.feedback.tone}`:"",$=a.feedback?`<div class="feedback-banner ${T}" role="status" aria-live="polite" aria-atomic="true"><span>${l(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',U={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",trends:"Tren Kinerja",reporting:"Laporan Resmi Direksi",admin:"Pengaturan Admin dan Entitas"},D=r.scopes.map(q=>{const ie=q.company_id===a.companyId&&q.entity_id===a.entityId,de=q.entity_level==="branch";return`<button type="button" class="btn ${ie?"btn-primary":""}${de?" is-branch":""}" style="width:100%; justify-content:space-between;${de?" padding-left:24px;":""}" data-sheet-scope="${l(q.company_id)}::${l(q.entity_id)}"><span>${l(q.entity_name)}</span><span>${l(b(q))}</span></button>`}).join("");e.innerHTML=`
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
                aria-selected="${g}"
                aria-expanded="${a.analystDropdownOpen}"
                aria-haspopup="menu"
                aria-controls="analyst-dropdown"
              >Ruang Analis <span class="nav-caret" aria-hidden="true">&#9662;</span></button>
              <div class="nav-dropdown ${a.analystDropdownOpen?"is-open":""}" id="analyst-dropdown" role="menu" aria-label="Menu Ruang Analis">
                <button type="button" class="nav-dd-item ${a.activeTab==="analyst"?"is-active":""}" role="menuitem" data-ws="analyst">
                  <strong>Kertas Kerja 5 FAT</strong>
                  <span>Tutup buku, 5 laporan, rekonsiliasi, dan temuan</span>
                </button>
                <button type="button" class="nav-dd-item ${_?"is-active":""}" role="menuitem" data-ws="trends">
                  <strong>Tren Kinerja</strong>
                  <span>Rincian per unit dan penyebab perubahan kinerja</span>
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
            ${Xi(a)}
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
          ${E}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${$}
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
      <button type="button" class="mob-btn" id="btn-mob-analyst" aria-selected="${g}" aria-expanded="${a.mobileAnalystSheetOpen}" aria-controls="mobile-analyst-sheet">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${a.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Unit</button>
    </nav>

    ${Qi(a)}
    ${Ki(a)}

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
        <button type="button" class="btn ${_?"btn-primary":""}" style="width:100%; justify-content:space-between;" data-ws="trends">
          <span>Tren Kinerja</span>
          <span>Rincian</span>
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
  `,(le=e.querySelector("#btn-unit-popover"))==null||le.addEventListener("click",q=>{q.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(N=e.querySelector("#btn-analyst-dropdown"))==null||N.addEventListener("click",q=>{q.stopPropagation(),t.onToggleAnalystDropdown(!a.analystDropdownOpen)}),(G=e.querySelector("#btn-logout"))==null||G.addEventListener("click",()=>void t.onLogout()),(Q=e.querySelector("#btn-mob-logout"))==null||Q.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(q=>{q.addEventListener("click",()=>{const ie=q.dataset.ws;t.onSelectTab(ie)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(q=>{q.addEventListener("click",()=>{const ie=q.dataset.popoverScope??q.dataset.sheetScope??"",[de,me]=ie.split("::");de&&me&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(de,me))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(q=>{q.addEventListener("click",()=>{const ie=q.dataset.ctxCycle;ie&&t.onSelectCycle(ie)})}),e.querySelectorAll("[data-trends-range]").forEach(q=>{q.addEventListener("click",()=>{const ie=Number(q.dataset.trendsRange);(ie===3||ie===6||ie===12)&&t.onSelectTrendsRange(ie)})}),(w=e.querySelector("#ctx-period"))==null||w.addEventListener("change",q=>{t.onSelectPeriod(q.target.value)}),(F=e.querySelector("#btn-mob-top-unit"))==null||F.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(W=e.querySelector("#btn-mob-analyst"))==null||W.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!a.mobileAnalystSheetOpen)}),(ee=e.querySelector("#btn-close-analyst-sheet"))==null||ee.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!1)}),(ae=e.querySelector("#analyst-sheet-backdrop"))==null||ae.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!1)}),(J=e.querySelector("#btn-mob-sheet"))==null||J.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(M=e.querySelector("#btn-close-sheet"))==null||M.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(K=e.querySelector("#sheet-backdrop"))==null||K.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),Zi(e,a,t),Oi(e,a,t);const C=e.querySelector("#workspace-slot");C&&n(C)}const Mn=["read","edit","approve","run","publish"],Rn={read:"Baca",edit:"Ubah",approve:"Setuju",run:"Cek",publish:"Terbit"},Dn=[{value:"fnb_hospitality",label:"Kuliner & Hospitalitas"},{value:"retail_trading",label:"Ritel & Perdagangan"},{value:"services_b2b",label:"Jasa B2B"},{value:"logistics_distribution",label:"Logistik & Distribusi"},{value:"property_leasing",label:"Properti & Sewa"},{value:"manufacturing_light",label:"Manufaktur Ringan"},{value:"agriculture_processing",label:"Agribisnis & Pengolahan"},{value:"digital_commerce",label:"Niaga Digital"},{value:"healthcare_clinic",label:"Kesehatan & Klinik"},{value:"other_sector",label:"Sektor Lainnya"}],ns=new Map(Dn.map(e=>[e.value,e.label])),it={primary:"Utama",fallback:"Cadangan",standby:"Siaga"},kt={gemini:"Gemini (AI Studio)",ollama:"Ollama Lokal",deterministic:"Mode Deterministik"},is=[{value:"auto",label:"Otomatis (sesuai hak akses)"},{value:"executive",label:"Direktur / Eksekutif (Ringkasan grup)"},{value:"unit_manager",label:"Manajer Unit (Unit dan cabang anak)"},{value:"branch_head",label:"Kepala Cabang (Fokus cabang)"}],ss={auto:"Otomatis",executive:"Eksekutif",unit_manager:"Manajer Unit",branch_head:"Kepala Cabang"},Tt=[{key:"daily_cash",field:"digest_daily_cash",label:"Kas Harian",shortLabel:"Kas Harian"},{key:"urgent_bills",field:"digest_urgent_bills",label:"Tagihan Jatuh Tempo & AP/AR",shortLabel:"Tagihan"},{key:"weekly_cash",field:"digest_weekly_cash",label:"Ringkasan Kas Mingguan",shortLabel:"Mingguan"},{key:"monthly_report",field:"digest_monthly_report",label:"Laporan Tutup Buku Bulanan",shortLabel:"Bulanan"}],Bn=[{rule_key:"ap_due_urgent",label:"Utang Pemasok Jatuh Tempo (AP)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"ar_due_urgent",label:"Piutang Klien Jatuh Tempo (AR)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"cash_floor_warning",label:"Peringatan Batas Aman Kas 14 Hari",enabled:!0,schedule_wib:"08:00",threshold_days:14,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"spend_price_spike",label:"Lonjakan Biaya Operasional",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:"5.00",channels:["web","whatsapp"]},{rule_key:"daily_digest",label:"Ringkasan Harian Kas dan Tagihan",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:null,channels:["web","whatsapp"]}],ls=[{value:1,label:"Senin"},{value:2,label:"Selasa"},{value:3,label:"Rabu"},{value:4,label:"Kamis"},{value:5,label:"Jumat"},{value:6,label:"Sabtu"},{value:7,label:"Minggu"}],Wt={sync:"Sinkronisasi Data",daily_alerts:"Pengingat Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan"};function rs(e){return e==="branch_head"?{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!1}:{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0}}function In(e){if(e.wa_preferences)return e.wa_preferences;const a=e.scopes.some(n=>n.is_group_scope),t=e.scopes.length;return{recipient_role_profile:"auto",digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0,effective_mode:a||t>1?"multi":"single",effective_entity_count:t}}function Fn(e){const a=e.filter(o=>(o.entity_level??"unit")!=="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),t=e.filter(o=>(o.entity_level??"unit")==="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),n=new Map;for(const o of t){const d=o.parent_entity_id??"",c=n.get(d)??[];c.push(o),n.set(d,c)}const s=[],r=new Set;for(const o of a){s.push({entity:o,depth:0}),r.add(o.entity_id);for(const d of n.get(o.entity_id)??[])s.push({entity:d,depth:1}),r.add(d.entity_id)}for(const o of t)r.has(o.entity_id)||s.push({entity:o,depth:1});return s}function os(e){const a=new Map(e.map(t=>[t.rule_key,t]));return Bn.map(t=>{const n=a.get(t.rule_key);return n?{...t,...n}:{...t}})}function La(e){if(!e)return"Belum ada";const a=new Date(e);if(Number.isNaN(a.getTime()))return e.slice(0,16);const t=n=>String(n).padStart(2,"0");return`${a.getFullYear()}-${t(a.getMonth()+1)}-${t(a.getDate())} ${t(a.getHours())}:${t(a.getMinutes())}`}function ds(e){var h,_;const a=e.adminUsers.filter(m=>m.is_active&&!m.is_demo).length,t=e.adminUsers.filter(m=>!m.is_demo).length,n=e.adminEntities.filter(m=>m.is_active).length,s=e.adminEntities.filter(m=>(m.entity_level??"unit")==="unit").length,r=e.adminEntities.filter(m=>(m.entity_level??"unit")==="branch").length,o=e.adminLlmProfiles.find(m=>m.role==="primary"),d=o?kt[o.provider]:e.adminLlmConfig?kt[e.adminLlmConfig.provider]:"Mode Deterministik",c=(o==null?void 0:o.model_name)??((h=e.adminLlmConfig)==null?void 0:h.model_name)??"deterministic",u=e.adminUsers.filter(m=>!!m.wa_bound&&!m.is_demo).length,p=(_=e.adminBotStatus)!=null&&_.device_connected?"Gateway terhubung":"Gateway belum aktif";return`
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
        <strong class="admin-kpi-value tabular">${u}</strong>
        <span class="admin-kpi-meta">${l(p)}</span>
      </div>
    </section>
  `}function cs(e,a,t){const n=new Map(t.map(r=>[r.entity_id,r]));return[{id:e,label:`Konsolidasi Grup (${e})`,isGroup:!0,depth:0},...Fn(a).map(({entity:r,depth:o})=>({id:r.entity_id,label:`${o>0?"Cabang: ":""}${r.entity_name}`,isGroup:!1,depth:o}))].map(r=>{const o=n.get(r.id),d=new Set((o==null?void 0:o.permissions)??[]),c=r.depth>0?' style="padding-left:18px;"':"";return`
        <tr data-scope-row="${l(r.id)}" data-is-group="${r.isGroup?"1":"0"}">
          <td${c}>
            <strong>${l(r.label)}</strong>
            <div class="muted" style="font-size:0.71rem;">${l(r.id)}</div>
          </td>
          ${Mn.map(u=>{const p=d.has(u)?"checked":"";return`
              <td>
                <input
                  type="checkbox"
                  data-matrix-ent="${l(r.id)}"
                  data-matrix-perm="${u}"
                  data-matrix-group="${r.isGroup?"1":"0"}"
                  ${p}
                  aria-label="${l(Rn[u])} untuk ${l(r.label)}"
                />
              </td>
            `}).join("")}
        </tr>
      `}).join("")}function us(e){const a=new Map;return e.querySelectorAll("input[data-matrix-ent]").forEach(t=>{if(!t.checked)return;const n=t.dataset.matrixEnt??"",s=t.dataset.matrixPerm,r=t.dataset.matrixGroup==="1";if(!n)return;const o=a.get(n)??{isGroup:r,perms:new Set};o.perms.add(s),o.perms.add("read"),a.set(n,o)}),Array.from(a.entries()).map(([t,n])=>({entity_id:t,is_group_scope:n.isGroup,permissions:Array.from(n.perms)}))}function ps(e){const a=e.adminDrawer;if(!a)return"";let t="",n="",s="Simpan",r="admin-drawer-form";if(a.kind==="user_create"||a.kind==="user_edit"){const o=a.kind==="user_edit",d=o?e.adminUsers.find(c=>c.user_id===a.targetId)??null:null;if(o&&!d)return"";t=o?`Ubah Operator: ${d.username}`:"Tambah Operator",s=o?"Simpan Perubahan":"Tambah Operator",r="admin-user-drawer-form",n=`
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
              ${Mn.map(c=>`<th>${l(Rn[c])}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${cs(e.companyId,e.adminEntities,(d==null?void 0:d.scopes)??[])}
          </tbody>
        </table>
      </div>
    `}else if(a.kind==="entity_create"||a.kind==="entity_edit"){const o=a.kind==="entity_edit",d=o?e.adminEntities.find(p=>p.entity_id===a.targetId)??null:null;if(o&&!d)return"";const c=(d==null?void 0:d.entity_level)==="branch"?"branch":"unit",u=e.adminEntities.filter(p=>(p.entity_level??"unit")==="unit"&&p.entity_id!==(d==null?void 0:d.entity_id));t=o?`Ubah Entitas: ${d.entity_id}`:"Tambah Entitas",s=o?"Simpan Perubahan":"Tambah Entitas",r="admin-entity-drawer-form",n=`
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
            ${Dn.map(p=>`<option value="${p.value}" ${((d==null?void 0:d.sector)??"retail_trading")===p.value?"selected":""}>${l(p.label)}</option>`).join("")}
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
            ${u.map(p=>`<option value="${l(p.entity_id)}" ${(d==null?void 0:d.parent_entity_id)===p.entity_id?"selected":""}>${l(p.entity_name)} (${l(p.entity_id)})</option>`).join("")}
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
    `}else if(a.kind==="llm_create"||a.kind==="llm_edit"){const o=a.kind==="llm_edit",d=o?e.adminLlmProfiles.find(p=>p.profile_id===a.targetId)??null:null;if(o&&!d)return"";const c=(d==null?void 0:d.provider)??"gemini",u=!!(d!=null&&d.is_system_default);t=o?`Ubah Profil LLM: ${d.profile_name}`:"Tambah Profil LLM",s=o?"Simpan Profil":"Tambah Profil",r="admin-llm-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field is-full">
          <label for="adm-llm-name">Nama Profil</label>
          <input id="adm-llm-name" name="profile_name" type="text" required minlength="2" maxlength="80" value="${l((d==null?void 0:d.profile_name)??"")}" placeholder="mis. Gemini Utama" />
        </div>
        <div class="admin-form-field">
          <label for="adm-llm-provider">Penyedia</label>
          <select id="adm-llm-provider" name="provider" ${u?"disabled":""}>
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
          <input id="adm-llm-model" name="model_name" type="text" ${u?"disabled":""} value="${l((d==null?void 0:d.model_name)??"gemini-2.5-flash-lite")}" placeholder="gemini-2.5-flash-lite" />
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
        <div class="admin-form-field is-full" id="adm-llm-key-wrap" ${c==="gemini"&&!u?"":'style="display:none;"'}>
          <label for="adm-llm-key">Kunci API (dienkripsi Fernet)</label>
          <input id="adm-llm-key" name="api_key" type="password" autocomplete="new-password" placeholder="${d!=null&&d.has_api_key?`Tersimpan (${d.api_key_masked}). Kosongkan jika tidak diganti.`:"Masukkan kunci API baru"}" />
          ${o&&(d!=null&&d.has_api_key)?'<label class="admin-check-row" style="margin-top:4px;"><input type="checkbox" name="clear_api_key" /> <span>Hapus kunci API tersimpan dari database</span></label>':'<p class="admin-form-hint">Kunci API tidak pernah ditampilkan kembali secara utuh setelah disimpan.</p>'}
        </div>
      </div>
    `}else if(a.kind==="wa_bind"){const o=e.adminUsers.find(c=>c.user_id===a.targetId)??null;if(!o)return"";const d=In(o);t=o.wa_bound?`Ubah Tautan WhatsApp: ${o.username}`:`Tautkan WhatsApp: ${o.username}`,s=o.wa_bound?"Simpan Tautan":"Tautkan WhatsApp",r="admin-wa-drawer-form",n=`
      <div class="admin-form-field">
        <label for="adm-wa-phone">Nomor WhatsApp (Format E.164)</label>
        <input id="adm-wa-phone" name="whatsapp_e164" type="tel" autocomplete="off" ${o.wa_bound?"":"required"} placeholder="${o.wa_bound?`Tersimpan (${o.wa_masked_number}). Isi hanya jika ganti nomor.`:"+6281234567890"}" />
        <p class="admin-form-hint">Nomor dienkripsi Fernet dan hanya ditampilkan tersamarkan pada daftar penerima.</p>
      </div>
      <div class="admin-form-field">
        <label for="adm-wa-profile">Profil Peran Penerima</label>
        <select id="adm-wa-profile" name="recipient_role_profile">
          ${is.map(c=>`<option value="${c.value}" ${d.recipient_role_profile===c.value?"selected":""}>${l(c.label)}</option>`).join("")}
        </select>
      </div>
      <div class="admin-form-field">
        <label>Pilihan Laporan Otomatis WhatsApp</label>
        ${Tt.map(c=>`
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
  `}function ms(e){const a=e.adminModal;if(!a)return"";let t="",n="Konfirmasi",s=!1,r="";switch(a.kind){case"user_deactivate":t=`Operator ${a.label} tidak dapat masuk ke veriFAT Web sampai diaktifkan kembali. Seluruh sesi aktif akan dicabut.`,n="Nonaktifkan",s=!0;break;case"user_reactivate":t=`Aktifkan kembali akun operator ${a.label} beserta cakupan akses terakhirnya?`,n="Aktifkan";break;case"user_delete":t=`Hapus permanen operator ${a.label}? Tindakan ini hanya tersedia untuk akun tanpa riwayat audit atau transaksi.`,n="Hapus Permanen",s=!0;break;case"entity_archive":t=`Entitas ${a.label} akan diarsipkan dan disembunyikan dari daftar operasional aktif. Data historis tetap terjaga.`,n="Arsipkan",s=!0;break;case"entity_reactivate":t=`Aktifkan kembali entitas ${a.label} pada registri operasional dan konsolidasi grup?`,n="Aktifkan";break;case"entity_delete":t=`Hapus permanen entitas ${a.label}? Tindakan ini akan menghapus konfigurasi disk serta baris dim_entity di DuckDB.`,n="Hapus Permanen",s=!0;break;case"llm_delete":t=`Hapus profil LLM ${a.label}? Tindakan ini tidak dapat dibatalkan.`,n="Hapus Profil",s=!0;break;case"llm_reset":t="Seluruh penyedia LLM eksternal akan dipindahkan ke status Siaga dan sistem kembali memakai Mode Deterministik.",n="Reset ke Deterministik",s=!0;break;case"alert_reset":t=`Kembalikan 5 aturan pengingat entitas ${a.label} ke pengaturan bawaan sistem?`,n="Reset ke Bawaan",s=!0;break;case"alert_clone":{const o=e.adminEntities.filter(d=>d.entity_id!==a.targetId&&d.is_active);t=`Pilih entitas sasaran yang akan menerima salinan 5 aturan pengingat dari ${a.label}.`,n="Salin Aturan",r=o.length?`<div class="admin-clone-list">${o.map(d=>`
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
  `}function bs(e){const a=e.adminUserSearch.trim().toLowerCase(),t=e.adminUsers.filter(s=>!(e.adminUserStatusFilter==="active"&&!s.is_active||e.adminUserStatusFilter==="inactive"&&s.is_active||e.adminUserEntityFilter!=="all"&&!s.scopes.some(r=>r.entity_id===e.adminUserEntityFilter||r.entity_id==="*")||a&&!`${s.username} ${s.full_name}`.toLowerCase().includes(a))),n=e.adminLoading?Ue(5,5):t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Tidak ada operator yang sesuai filter.</td></tr>':t.map(s=>{var p;const r=s.user_id===((p=e.session)==null?void 0:p.user_id),o=!s.is_demo&&!s.has_audit_history&&!r,d=s.scopes.length?s.scopes.slice(0,3).map(h=>`<span class="admin-pill-neutral" title="${l(h.permissions.join(", "))}">${l(h.is_group_scope?"Grup":h.entity_id)}</span>`).join(" ")+(s.scopes.length>3?` <span class="muted">+${s.scopes.length-3}</span>`:""):'<span class="muted">Belum ada</span>',c=s.is_demo?'<span class="admin-pill-warn">Demo Baca-Saja</span>':s.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>',u=s.is_demo?'<span class="muted" style="font-size:0.78rem;">Terkunci sistem</span>':`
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
                <td>${u}</td>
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
  `}function gs(e){const a=e.adminEntitySearch.trim().toLowerCase(),t=e.adminEntities.filter(r=>{const o=r.entity_level??"unit";return!(e.adminEntityLevelFilter!=="all"&&o!==e.adminEntityLevelFilter||e.adminEntityStatusFilter==="active"&&!r.is_active||e.adminEntityStatusFilter==="archived"&&r.is_active||a&&!`${r.entity_id} ${r.entity_name} ${r.sector}`.toLowerCase().includes(a))}),n=Fn(t),s=e.adminLoading?Ue(6,5):n.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Tidak ada entitas bisnis yang sesuai filter.</td></tr>':n.map(({entity:r,depth:o})=>{const d=(r.entity_level??"unit")==="branch"?"Cabang":"Unit Induk",c=ns.get(r.sector)??r.sector,u=!r.has_children&&!r.has_financial_data,p=r.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Arsip</span>';return`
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
                    ${u?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-entity-delete="${l(r.entity_id)}" data-label="${l(r.entity_name)}">Hapus</button>`:""}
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
  `}const st={company_profile:"Profil Perusahaan",policy:"Kebijakan Internal",glossary:"Glosarium Istilah",business_rule:"Aturan Bisnis"},lt={sop:"SOP",policy:"Kebijakan",kpi_target:"Target KPI",meeting_note:"Notulen Rapat",contract:"Kontrak"};function fs(e,a){var n;if(!a)return"Grup";const t=e.adminEntities.find(s=>s.entity_id===a)??((n=e.session)==null?void 0:n.scopes.find(s=>s.entity_id===a));return t?t.entity_name:a}function vs(e){const a=e.adminLlmProfiles,t=e.adminLlmChain,n=t.length?t.map((r,o)=>{const d=o===0,c=r.role==="primary"?"Utama":r.role==="fallback"?"Cadangan":"Deterministik";return`${o>0?'<span class="admin-llm-chain-arrow">&gt;</span>':""}<span class="admin-llm-chain-step ${d?"is-primary":""}">${l(c)}: ${l(r.profile_name)} (${l(r.model_name)})</span>`}).join(""):'<span class="admin-llm-chain-step is-primary">Deterministik: Mode Deterministik</span>',s=e.adminLlmProfilesLoading?Ue(6,3):a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada profil LLM tersimpan.</td></tr>':a.map(r=>{const o=r.role==="primary"?`<span class="admin-pill-active">${it[r.role]}</span>`:r.role==="fallback"?`<span class="admin-pill-warn">${it[r.role]}</span>`:`<span class="admin-pill-neutral">${it[r.role]}</span>`,d=r.provider==="gemini"?r.has_api_key?`<span>${l(r.api_key_masked)}</span><div class="muted" style="font-size:0.72rem;">Sumber: ${l(r.api_key_source)}</div>`:'<span class="admin-pill-err">Belum diisi</span>':r.provider==="ollama"?`<span class="muted">${l(r.base_url||"http://127.0.0.1:11434")}</span>`:'<span class="muted">Tidak diperlukan</span>',c=r.last_test_ok===!0?`<span class="admin-pill-ok">Berhasil (${r.last_test_latency_ms??0} ms)</span><div class="muted" style="font-size:0.71rem;">${l(La(r.last_test_at))}</div>`:r.last_test_ok===!1?`<span class="admin-pill-err">Gagal</span><div class="muted" style="font-size:0.71rem;">${l(La(r.last_test_at))}</div>`:'<span class="muted">Belum diuji</span>',u=!r.is_system_default&&r.role!=="primary",p=e.adminLlmTestingProfileId===r.profile_id;return`
              <tr>
                <td>
                  <strong>${l(r.profile_name)}</strong>
                  ${r.is_system_default?'<div class="muted" style="font-size:0.72rem;">Bawaan sistem</div>':""}
                </td>
                <td>
                  <div>${l(kt[r.provider])}</div>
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
                    ${u?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-llm-delete="${l(r.profile_id)}" data-label="${l(r.profile_name)}">Hapus</button>`:""}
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
  `}function ys(e){const a=e.adminContextEntries,t=e.adminContextEditingId?a.find(s=>s.entry_id===e.adminContextEditingId)??null:null,n=e.adminContextLoading&&a.length===0?Ue(6,3):e.adminContextError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminContextError)}</span><button class="btn" type="button" id="btn-reload-admin-context">Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada entri konteks perusahaan. Tambahkan profil, kebijakan, glosarium, atau aturan bisnis melalui formulir di atas.</td></tr>':a.map(s=>`
                <tr data-admin-ctx-row="${l(s.entry_id)}">
                  <td><span class="admin-pill-active">${l(st[s.category]??s.category)}</span></td>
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
              ${Object.keys(st).map(s=>`<option value="${s}" ${((t==null?void 0:t.category)??"company_profile")===s?"selected":""}>${l(st[s])}</option>`).join("")}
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
  `}function hs(e){const a=e.adminLlmTraces;if(e.adminTracesLoading&&!a)return`<div class="admin-section-card">${Ve(3,"Memuat kuota dan jejak LLM...")}</div>`;if(e.adminTracesError&&!a)return`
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
    `;const t=a.quota,n=a.summary,s=t.allowed?'<span class="admin-pill-ok">Kuota Tersedia</span>':'<span class="admin-pill-err">Batas Tercapai</span>',r=a.traces.length===0?'<tr><td colspan="10" class="muted" style="text-align:center;padding:20px;">Belum ada jejak panggilan LLM yang tercatat.</td></tr>':a.traces.slice(0,50).map(o=>{const d=Array.isArray(o.steps)?o.steps:[],c=d.length>0,u=c&&e.adminExpandedTraceId===o.trace_id,h=`trace-steps-${o.trace_id.replace(/[^a-zA-Z0-9_-]/g,"-")}`,_=c?`<button
                type="button"
                class="btn admin-trace-toggle-btn"
                data-toggle-trace="${l(o.trace_id)}"
                aria-expanded="${u?"true":"false"}"
                aria-controls="${l(h)}"
              >Rincian (${l(String(d.length))})</button>`:'<span class="muted">0 langkah</span>',m=u?`<tr class="admin-trace-detail-row" id="${l(h)}" data-trace-detail="${l(o.trace_id)}">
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
                        ${d.map(g=>{const y=g.tool_name?An[g.tool_name]??g.tool_name.replace(/_/g," "):"n.a.",A=String(g.status||"").toLowerCase(),x=A==="ok"||A==="success"||A==="passed"?`<span class="admin-pill-ok">${l(g.status)}</span>`:A==="error"||A==="failed"?`<span class="admin-pill-err">${l(g.status)}</span>`:`<span class="admin-pill-neutral">${l(g.status||"n.a.")}</span>`;return`
                              <tr>
                                <td class="num tabular">${l(String(g.step_index))}</td>
                                <td>${l(g.node||"n.a.")}</td>
                                <td>${l(y)}</td>
                                <td>${l(g.entity_id||"n.a.")}</td>
                                <td class="num tabular">${l(String(g.latency_ms))}</td>
                                <td>${x}</td>
                                <td class="muted">${g.error_code?l(g.error_code):"n.a."}</td>
                              </tr>
                            `}).join("")}
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>`:"";return`
            <tr data-trace-row="${l(o.trace_id)}">
              <td class="tabular" style="white-space:nowrap;">${l(La(o.created_at))}</td>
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
              <td>${_}</td>
            </tr>
            ${m}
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
  `}function ks(e){const a=e.adminKnowledgeDocs,t=e.adminSemanticMetrics,n=e.adminKnowledgeLoading&&a.length===0?Ue(6,3):e.adminKnowledgeError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminKnowledgeError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada dokumen pengetahuan perusahaan. Tambahkan SOP, kebijakan, target KPI, notulen rapat, atau kontrak melalui formulir di atas.</td></tr>':a.map(o=>{const d=fs(e,o.entity_id),c=o.entity_id?"admin-pill-neutral":"admin-pill-ok";return`
                <tr data-admin-kdoc-row="${l(o.doc_id)}">
                  <td><span class="admin-pill-active">${l(lt[o.doc_type]??o.doc_type)}</span></td>
                  <td>
                    <strong>${l(o.title)}</strong>
                    ${o.source_ref?`<div class="muted" style="font-size:0.74rem; margin-top:2px;">Sumber: ${l(o.source_ref)}</div>`:""}
                  </td>
                  <td><span class="${c}">${l(d)}</span></td>
                  <td class="num tabular">${l(String(o.chunk_count))}</td>
                  <td>
                    <div class="tabular" style="font-size:0.78rem; white-space:nowrap;">${l(La(o.updated_at))}</div>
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
              `}).join(""),s=e.adminSemanticLoading&&t.length===0?Ue(5,3):e.adminSemanticError?`<tr><td colspan="5"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminSemanticError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada metrik terdaftar pada kamus metrik resmi.</td></tr>':t.map(o=>{const d=o.group_account_codes.length>0?`<div class="admin-chip-wrap">${o.group_account_codes.map(u=>`<span class="admin-code-chip tabular">${l(u)}</span>`).join("")}</div>`:'<span class="val-na">n.a.</span>',c=o.synonyms.length>0?l(o.synonyms.join(", ")):'<span class="val-na">n.a.</span>';return`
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
              ${Object.keys(lt).map(o=>`<option value="${o}">${l(lt[o])}</option>`).join("")}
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
  `}function _s(e){const a=e.adminLlmSubTab,t=a==="profiles"?vs(e):a==="context"?ys(e):a==="knowledge"?ks(e):hs(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan LLM, Konteks, Dokumen, dan Jejak">
      <button class="admin-subtab-btn ${a==="profiles"?"is-active":""}" type="button" role="tab" aria-selected="${a==="profiles"?"true":"false"}" data-admin-llm-subtab="profiles">Profil Penyedia</button>
      <button class="admin-subtab-btn ${a==="context"?"is-active":""}" type="button" role="tab" aria-selected="${a==="context"?"true":"false"}" data-admin-llm-subtab="context">Konteks Perusahaan (Lapis 1)</button>
      <button class="admin-subtab-btn ${a==="traces"?"is-active":""}" type="button" role="tab" aria-selected="${a==="traces"?"true":"false"}" data-admin-llm-subtab="traces">Kuota & Jejak LLM</button>
      <button class="admin-subtab-btn ${a==="knowledge"?"is-active":""}" type="button" role="tab" aria-selected="${a==="knowledge"?"true":"false"}" data-admin-llm-subtab="knowledge">Dokumen & Kamus</button>
    </div>
    ${t}
  `}function $s(e){var s;const a=e.adminAlertEntityId||((s=e.adminEntities[0])==null?void 0:s.entity_id)||e.entityId||e.companyId,t=os(e.alertRules),n=e.alertRulesIsCustomized?'<span class="admin-pill-active">Kustom</span>':'<span class="admin-pill-neutral">Bawaan</span>';return`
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
      ${e.alertRulesLoading?Ve(3):`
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
  `}function ws(e){const a=e.adminUsers.filter(n=>!n.is_demo);return`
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
          <tbody>${a.length?a.map(n=>{const s=In(n),r=Tt.filter(d=>s[d.field]).map(d=>d.shortLabel).join(", "),o=e.adminWaTestingUserId===n.user_id;return`
            <tr>
              <td>
                <strong>${l(n.username)}</strong>
                <div class="muted" style="font-size:0.76rem;">${l(n.full_name)}</div>
              </td>
              <td>${n.wa_bound?`<span class="admin-pill-active">${l(n.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
              <td>${l(ss[s.recipient_role_profile])}</td>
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
  `}function Ss(e){var o;const a=e.adminBotStatus,t=(a==null?void 0:a.status)==="active"?'<span class="admin-pill-ok">Aktif</span>':(a==null?void 0:a.status)==="disconnected"?'<span class="admin-pill-warn">Perangkat Terputus</span>':`<span class="admin-pill-err">${l((a==null?void 0:a.status)??"Belum diperiksa")}</span>`,n=e.adminScheduler,s=n==null?void 0:n.settings,r=(o=n==null?void 0:n.recent_logs)!=null&&o.length?n.recent_logs.slice(0,12).map(d=>`
            <tr>
              <td class="tabular" style="white-space:nowrap;">${l(La(d.started_at))}</td>
              <td>${l(Wt[d.job_type]??d.job_type)}</td>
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
                ${e.adminSchedulerRunningJob===d?"Menjalankan...":`Jalankan ${Wt[d]}`}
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
                    ${ls.map(d=>`<option value="${d.value}" ${s.weekly_day_of_week===d.value?"selected":""}>${d.label}</option>`).join("")}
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
          `:Ve(2)}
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
  `}function xs(e){const a=e.adminAlertsSubTab,t=a==="rules"?$s(e):a==="wa_bindings"?ws(e):Ss(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan Pengingat dan WhatsApp">
      <button class="admin-subtab-btn ${a==="rules"?"is-active":""}" type="button" role="tab" aria-selected="${a==="rules"?"true":"false"}" data-admin-alert-subtab="rules">Aturan Pengingat</button>
      <button class="admin-subtab-btn ${a==="wa_bindings"?"is-active":""}" type="button" role="tab" aria-selected="${a==="wa_bindings"?"true":"false"}" data-admin-alert-subtab="wa_bindings">Tautan WhatsApp</button>
      <button class="admin-subtab-btn ${a==="gateway_scheduler"?"is-active":""}" type="button" role="tab" aria-selected="${a==="gateway_scheduler"?"true":"false"}" data-admin-alert-subtab="gateway_scheduler">Gateway & Penjadwal</button>
    </div>
    ${t}
  `}function Es(e,a,t){var P,E,j,T,$,U,D,C,R,O,te,Z,ne,le,N,G,Q;const n=a.adminTab,s=n==="users"?bs(a):n==="entities"?gs(a):n==="llm"?_s(a):xs(a);e.innerHTML=`
    <div class="admin-page">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-weight:500;">Administrasi & Tata Kelola</h2>
          <p class="admin-form-hint" style="margin-top:2px;">Kelola operator, cakupan RBAC per entitas, registri unit dan cabang, urutan penyedia LLM, pengingat, serta gateway WhatsApp.</p>
        </div>
        <button class="btn btn-sm" type="button" id="btn-reload-admin" ${a.adminLoading?"disabled":""}>${a.adminLoading?"Memuat...":"Muat Ulang"}</button>
      </div>
      ${ds(a)}
      <div class="tab-bar" role="tablist" aria-label="Bagian Administrasi" style="margin-bottom:14px;">
        <button class="tab-btn ${n==="users"?"is-active":""}" type="button" role="tab" aria-selected="${n==="users"?"true":"false"}" data-admin-tab="users">Operator & Hak Akses</button>
        <button class="tab-btn ${n==="entities"?"is-active":""}" type="button" role="tab" aria-selected="${n==="entities"?"true":"false"}" data-admin-tab="entities">Entitas Bisnis</button>
        <button class="tab-btn ${n==="llm"?"is-active":""}" type="button" role="tab" aria-selected="${n==="llm"?"true":"false"}" data-admin-tab="llm">Konfigurasi LLM</button>
        <button class="tab-btn ${n==="alerts"?"is-active":""}" type="button" role="tab" aria-selected="${n==="alerts"?"true":"false"}" data-admin-tab="alerts">Pengingat & WA</button>
      </div>
      ${s}
      ${ps(a)}
      ${ms(a)}
    </div>
  `,e.querySelectorAll("[data-admin-tab]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.adminTab;t.onSelectAdminTab(F)})}),e.querySelectorAll("[data-admin-alert-subtab]").forEach(w=>{w.addEventListener("click",()=>{t.onSelectAdminAlertsSubTab(w.dataset.adminAlertSubtab)})}),e.querySelectorAll("[data-admin-llm-subtab]").forEach(w=>{w.addEventListener("click",()=>{t.onSelectAdminLlmSubTab(w.dataset.adminLlmSubtab)})}),(P=e.querySelector("#btn-reload-admin-context"))==null||P.addEventListener("click",()=>{t.onReloadAdminContext()}),(E=e.querySelector("#btn-cancel-admin-context"))==null||E.addEventListener("click",()=>{t.onStartEditAdminContext(null)}),e.querySelectorAll("[data-admin-ctx-edit]").forEach(w=>{w.addEventListener("click",()=>{t.onStartEditAdminContext(w.dataset.adminCtxEdit??null)})}),e.querySelectorAll("[data-admin-ctx-delete]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.adminCtxDelete;F&&t.onDeleteAdminContext(F)})});const r=e.querySelector("#admin-context-form");r==null||r.addEventListener("submit",w=>{w.preventDefault();const F=new FormData(r),W=String(F.get("title")??"").trim(),ee=String(F.get("content")??"").trim();if(!W||!ee)return;const ae=String(F.get("category")??"company_profile"),J=Math.max(0,Math.min(1e4,Number(F.get("sort_order")??100))),M=F.get("is_active")==="on",K=r.dataset.editingId??"";K?t.onUpdateAdminContext(K,{category:ae,title:W,content:ee,sort_order:J,is_active:M}):t.onCreateAdminContext({category:ae,title:W,content:ee,sort_order:J,is_active:M})}),(j=e.querySelector("#btn-reload-admin-traces"))==null||j.addEventListener("click",()=>{t.onReloadAdminTraces()}),e.querySelectorAll("[data-toggle-trace]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.toggleTrace;F&&t.onToggleTraceExpand(F)})}),e.querySelectorAll("[data-reload-admin-knowledge]").forEach(w=>{w.addEventListener("click",()=>{t.onReloadAdminKnowledge()})}),e.querySelectorAll("[data-admin-kdoc-delete]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.adminKdocDelete;F&&t.onDeleteKnowledgeDoc(F)})});const o=e.querySelector("#admin-knowledge-form");o==null||o.addEventListener("submit",w=>{w.preventDefault();const F=new FormData(o),W=String(F.get("title")??"").trim(),ee=String(F.get("content")??"").trim();if(!W||!ee)return;const ae=String(F.get("doc_type")??"sop"),J=String(F.get("entity_id")??"").trim(),M=String(F.get("source_ref")??"").trim();t.onCreateKnowledgeDoc({title:W,doc_type:ae,entity_id:J||null,source_ref:M,content:ee})}),(T=e.querySelector("#btn-reload-admin"))==null||T.addEventListener("click",()=>void t.onReloadAdmin());const d=e.querySelector("#admin-user-search");d==null||d.addEventListener("input",()=>t.onFilterUsers({q:d.value}));const c=e.querySelector("#admin-user-status");c==null||c.addEventListener("change",()=>t.onFilterUsers({status:c.value}));const u=e.querySelector("#admin-user-entity");u==null||u.addEventListener("change",()=>t.onFilterUsers({entity_id:u.value}));const p=e.querySelector("#admin-entity-search");p==null||p.addEventListener("input",()=>t.onFilterEntities({q:p.value}));const h=e.querySelector("#admin-entity-level");h==null||h.addEventListener("change",()=>t.onFilterEntities({level:h.value}));const _=e.querySelector("#admin-entity-status");_==null||_.addEventListener("change",()=>t.onFilterEntities({status:_.value})),($=e.querySelector("#btn-open-create-user"))==null||$.addEventListener("click",()=>t.onOpenDrawer({kind:"user_create",targetId:null},"btn-open-create-user")),e.querySelectorAll("[data-admin-user-edit]").forEach(w=>{w.addEventListener("click",()=>t.onOpenDrawer({kind:"user_edit",targetId:w.dataset.adminUserEdit??null},w.id))}),(U=e.querySelector("#btn-open-create-entity"))==null||U.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_create",targetId:null},"btn-open-create-entity")),e.querySelectorAll("[data-admin-entity-edit]").forEach(w=>{w.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_edit",targetId:w.dataset.adminEntityEdit??null},w.id))}),(D=e.querySelector("#btn-open-create-llm"))==null||D.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_create",targetId:null},"btn-open-create-llm")),e.querySelectorAll("[data-admin-llm-edit]").forEach(w=>{w.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_edit",targetId:w.dataset.adminLlmEdit??null},w.id))}),e.querySelectorAll("[data-admin-wa-open]").forEach(w=>{w.addEventListener("click",()=>t.onOpenDrawer({kind:"wa_bind",targetId:w.dataset.adminWaOpen??null},w.id))}),e.querySelectorAll("[data-admin-user-toggle]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.nextActive==="1";t.onOpenModal({kind:F?"user_reactivate":"user_deactivate",targetId:w.dataset.adminUserToggle??"",title:F?"Aktifkan Operator":"Nonaktifkan Operator",label:w.dataset.label??""})})}),e.querySelectorAll("[data-admin-user-delete]").forEach(w=>{w.addEventListener("click",()=>{t.onOpenModal({kind:"user_delete",targetId:w.dataset.adminUserDelete??"",title:"Hapus Operator",label:w.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-toggle]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.nextActive==="1";t.onOpenModal({kind:F?"entity_reactivate":"entity_archive",targetId:w.dataset.adminEntityToggle??"",title:F?"Aktifkan Entitas":"Arsipkan Entitas",label:w.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-delete]").forEach(w=>{w.addEventListener("click",()=>{t.onOpenModal({kind:"entity_delete",targetId:w.dataset.adminEntityDelete??"",title:"Hapus Entitas",label:w.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-delete]").forEach(w=>{w.addEventListener("click",()=>{t.onOpenModal({kind:"llm_delete",targetId:w.dataset.adminLlmDelete??"",title:"Hapus Profil LLM",label:w.dataset.label??""})})}),(C=e.querySelector("#btn-reset-llm-deterministic"))==null||C.addEventListener("click",()=>{t.onOpenModal({kind:"llm_reset",targetId:"deterministic",title:"Reset ke Deterministik",label:"Mode Deterministik"})}),(R=e.querySelector("#btn-open-clone-alerts"))==null||R.addEventListener("click",w=>{const F=w.currentTarget.dataset.sourceEntity??"";t.onOpenModal({kind:"alert_clone",targetId:F,title:"Salin Aturan ke Unit Lain",label:F})}),(O=e.querySelector("#btn-open-reset-alerts"))==null||O.addEventListener("click",w=>{const F=w.currentTarget.dataset.targetEntity??"";t.onOpenModal({kind:"alert_reset",targetId:F,title:"Reset Aturan ke Bawaan",label:F})}),e.querySelectorAll("[data-admin-wa-unbind]").forEach(w=>{w.addEventListener("click",()=>{t.onOpenModal({kind:"wa_unbind",targetId:w.dataset.adminWaUnbind??"",title:"Cabut Tautan WhatsApp",label:w.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-test]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.adminLlmTest??"";F&&t.onTestLlmProfile(F)})}),e.querySelectorAll("[data-admin-wa-test]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.adminWaTest??"";F&&t.onTestAdminUserWa(F)})});const m=e.querySelector("#admin-side-panel-backdrop");m==null||m.addEventListener("click",w=>{w.target===m&&t.onCloseDrawer()}),(te=e.querySelector("#btn-close-admin-drawer"))==null||te.addEventListener("click",()=>t.onCloseDrawer()),(Z=e.querySelector("#btn-cancel-admin-drawer"))==null||Z.addEventListener("click",()=>t.onCloseDrawer());const g=e.querySelector("#admin-modal-backdrop");g==null||g.addEventListener("click",w=>{w.target===g&&t.onCloseModal()}),(ne=e.querySelector("#btn-close-admin-modal"))==null||ne.addEventListener("click",()=>t.onCloseModal()),(le=e.querySelector("#btn-cancel-admin-modal"))==null||le.addEventListener("click",()=>t.onCloseModal()),(N=e.querySelector("#btn-confirm-admin-modal"))==null||N.addEventListener("click",()=>{const w=a.adminModal;if(w)if(w.kind==="user_deactivate")t.onUpdateUser(w.targetId,{is_active:!1});else if(w.kind==="user_reactivate")t.onUpdateUser(w.targetId,{is_active:!0});else if(w.kind==="user_delete")t.onDeleteUser(w.targetId);else if(w.kind==="entity_archive")t.onUpdateEntity(w.targetId,{is_active:!1});else if(w.kind==="entity_reactivate")t.onUpdateEntity(w.targetId,{is_active:!0});else if(w.kind==="entity_delete")t.onDeleteEntity(w.targetId);else if(w.kind==="llm_delete")t.onDeleteLlmProfile(w.targetId);else if(w.kind==="llm_reset")t.onResetLlmDeterministic();else if(w.kind==="alert_reset")t.onResetAlertRules(w.targetId);else if(w.kind==="alert_clone"){const F=Array.from(e.querySelectorAll('input[name="clone_target"]:checked')).map(W=>W.value);F.length>0&&t.onCloneAlertRules(w.targetId,F)}else w.kind==="wa_unbind"&&t.onUnbindAdminUserWa(w.targetId)});const y=e.querySelector("#admin-user-drawer-form");y&&(y.querySelectorAll("[data-role-preset]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.rolePreset;y.querySelectorAll("input[data-matrix-ent]").forEach(W=>{const ee=W.dataset.matrixGroup==="1",ae=W.dataset.matrixPerm;F==="admin_group"?W.checked=!0:F==="analyst_unit"?W.checked=!ee&&(ae==="read"||ae==="edit"||ae==="run"):F==="viewer"?W.checked=ae==="read":W.checked=!1})})}),y.addEventListener("submit",w=>{w.preventDefault();const F=new FormData(y),W=us(y);if(W.length===0)return;const ee=y.dataset.targetId??"",ae=String(F.get("full_name")??"").trim(),J=String(F.get("password")??"");if(ee){const M={full_name:ae,scopes:W};J.trim()&&(M.password=J),t.onUpdateUser(ee,M)}else t.onCreateUser({username:String(F.get("username")??"").trim(),full_name:ae,password:J,scopes:W})}));const A=e.querySelector("#admin-entity-drawer-form");if(A){const w=A.querySelector("#adm-ent-level"),F=A.querySelector("#adm-ent-parent-wrap");w==null||w.addEventListener("change",()=>{F&&(F.style.display=w.value==="branch"?"":"none")}),A.addEventListener("submit",W=>{W.preventDefault();const ee=new FormData(A),ae=A.dataset.targetId??"",J=String(ee.get("entity_level")??"unit")==="branch"?"branch":"unit",M=String(ee.get("wa_aliases")??"").split(",").map(de=>de.trim()).filter(Boolean),K=String(ee.get("erp_branch_code")??"").trim(),q=String(ee.get("parent_entity_id")??"").trim(),ie=Math.max(14,Number(ee.get("min_cash_floor_days")??14));ae?t.onUpdateEntity(ae,{entity_name:String(ee.get("entity_name")??"").trim(),sector:String(ee.get("sector")??"other_sector"),min_cash_floor_days:ie,entity_level:J,parent_entity_id:J==="branch"&&q||null,reporting_scope:String(ee.get("reporting_scope")??"full_5_fat"),wa_aliases:M,erp_branch_code:K||null}):t.onCreateEntity({entity_id:String(ee.get("entity_id")??"").trim(),entity_name:String(ee.get("entity_name")??"").trim(),sector:String(ee.get("sector")??"other_sector"),min_cash_floor_days:ie,entity_level:J,parent_entity_id:J==="branch"&&q||null,reporting_scope:String(ee.get("reporting_scope")??"full_5_fat"),wa_aliases:M,erp_branch_code:K||null,is_active:!0})})}const x=e.querySelector("#admin-llm-drawer-form");if(x){const w=x.querySelector("#adm-llm-provider"),F=x.querySelector("#adm-llm-url-wrap"),W=x.querySelector("#adm-llm-key-wrap"),ee=x.querySelector("#adm-llm-model");w==null||w.addEventListener("change",()=>{const ae=w.value;F&&(F.style.display=ae==="ollama"?"":"none"),W&&(W.style.display=ae==="gemini"?"":"none"),ee&&!ee.disabled&&(ae==="ollama"?ee.value="qwen2.5:7b":ae==="gemini"?ee.value="gemini-2.5-flash-lite":ee.value="deterministic")}),x.addEventListener("submit",ae=>{ae.preventDefault();const J=new FormData(x),M=x.dataset.targetId??"",K=M?a.adminLlmProfiles.find(ke=>ke.profile_id===M)??null:null,q=K!=null&&K.is_system_default?"deterministic":String(J.get("provider")??(K==null?void 0:K.provider)??"gemini"),ie=String(J.get("api_key")??"").trim(),de=J.get("clear_api_key")==="on",me=Math.max(3,Math.min(120,Number(J.get("timeout_sec")??15))),Se=Math.max(0,Number(J.get("max_daily_calls")??250));if(M){const ke={profile_name:String(J.get("profile_name")??"").trim(),role:String(J.get("role")??"standby"),timeout_sec:me,max_daily_calls:Se,clear_api_key:de};K!=null&&K.is_system_default||(ke.provider=q,ke.model_name=String(J.get("model_name")??"").trim()||void 0,ke.base_url=String(J.get("base_url")??"").trim()),ie&&(ke.api_key=ie),t.onUpdateLlmProfile(M,ke)}else t.onCreateLlmProfile({profile_name:String(J.get("profile_name")??"").trim(),provider:q,model_name:String(J.get("model_name")??"").trim()||null,base_url:String(J.get("base_url")??"").trim(),api_key:ie||null,timeout_sec:me,max_daily_calls:Se,role:String(J.get("role")??"standby")})})}const S=e.querySelector("#admin-wa-drawer-form");if(S){const w=S.querySelector("#adm-wa-profile");w==null||w.addEventListener("change",()=>{const F=rs(w.value);for(const W of Tt){const ee=S.querySelector(`input[name="${W.field}"]`);ee&&(ee.checked=F[W.field])}}),S.addEventListener("submit",F=>{F.preventDefault();const W=S.dataset.targetId??"";if(!W)return;const ee=new FormData(S),ae=String(ee.get("whatsapp_e164")??"").trim(),J={recipient_role_profile:String(ee.get("recipient_role_profile")??"auto"),digest_daily_cash:ee.get("digest_daily_cash")==="on",digest_urgent_bills:ee.get("digest_urgent_bills")==="on",digest_weekly_cash:ee.get("digest_weekly_cash")==="on",digest_monthly_report:ee.get("digest_monthly_report")==="on"};ae?t.onBindAdminUserWa(W,ae,J):t.onUpdateAdminUserWaPrefs(W,J)})}const b=e.querySelector("#admin-alert-entity-select");b==null||b.addEventListener("change",()=>void t.onSelectAdminAlertEntity(b.value));const L=e.querySelector("#admin-alert-rules-form");L==null||L.addEventListener("submit",w=>{w.preventDefault();const F=L.dataset.entityId??"";if(!F)return;const W=new FormData(L),ee=Bn.map(ae=>{const J=ae.rule_key,M=[];W.get(`ch_web_${J}`)==="on"&&M.push("web"),W.get(`ch_wa_${J}`)==="on"&&M.push("whatsapp"),M.length===0&&M.push("web");const K=W.get(`days_${J}`),q=W.get(`pct_${J}`);return{rule_key:J,enabled:W.get(`enabled_${J}`)==="on",schedule_wib:String(W.get(`schedule_${J}`)??ae.schedule_wib),threshold_days:K!==null?Math.max(0,Number(K)):null,threshold_pct:q!==null?(I(String(q))??0).toFixed(2):null,channels:M}});t.onSaveAlertRules(F,ee)}),(G=e.querySelector("#btn-reload-bot-status"))==null||G.addEventListener("click",()=>void t.onReloadBotStatus()),(Q=e.querySelector("#btn-reload-scheduler"))==null||Q.addEventListener("click",()=>void t.onReloadScheduler());const v=e.querySelector("#admin-sched-dry-run");v==null||v.addEventListener("change",()=>t.onToggleSchedulerDryRun(v.checked)),e.querySelectorAll("[data-admin-sched-run]").forEach(w=>{w.addEventListener("click",()=>{const F=w.dataset.adminSchedRun;t.onRunSchedulerNow(F,a.adminSchedulerDryRun)})});const k=e.querySelector("#admin-scheduler-form");k==null||k.addEventListener("submit",w=>{w.preventDefault();const F=new FormData(k);t.onSaveScheduler({enabled:F.get("enabled")==="on",send_whatsapp_live:F.get("send_whatsapp_live")==="on",sync_interval_minutes:Math.max(15,Math.min(60,Number(F.get("sync_interval_minutes")??30))),weekly_enabled:F.get("weekly_enabled")==="on",weekly_day_of_week:Math.max(1,Math.min(7,Number(F.get("weekly_day_of_week")??1))),weekly_time_wib:String(F.get("weekly_time_wib")??"08:00"),monthly_enabled:F.get("monthly_enabled")==="on",monthly_day_of_month:Math.max(1,Math.min(28,Number(F.get("monthly_day_of_month")??1))),monthly_time_wib:String(F.get("monthly_time_wib")??"08:30")})})}function jn(e){const a=e.drilldownOpen,t=e.drilldownLoading,n=e.drilldownData;let s='<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>';if(t)s=Ve(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(n){const r=n.variance_bridge.map(d=>`
      <div class="kv-cell">
        <span>${l(d.label)}</span>
        <strong>${l(V(d.amount_idr))}</strong>
      </div>`).join(""),o=n.lines.map(d=>`
      <tr>
        <td style="white-space:nowrap;">${l(be(d.txn_date))}</td>
        <td>
          <strong>${l(d.doc_ref)}</strong>
          <div class="subline">${l(d.counterparty)} | ${l(d.description)}</div>
        </td>
        <td class="num">${l(V(d.amount_idr))}</td>
      </tr>`).join("");s=`
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong>Akun ${l(n.account_key)} (${l(n.group_codes.join(", "))})</strong>
        <span class="badge ${n.summary.reconciled?"is-ok":"is-danger"}">${n.summary.reconciled?"Rekonsiliasi Rp 0":`Selisih ${l(V(n.summary.reconciliation_diff_idr))}`}</span>
      </div>
      <div class="kv-mini">
        <div class="kv-cell"><span>Aktual Buku Besar</span><strong>${l(V(n.summary.ledger_actual_idr))}</strong></div>
        <div class="kv-cell"><span>Anggaran</span><strong>${l(V(n.summary.budget_idr))}</strong></div>
        <div class="kv-cell"><span>Selisih (BvA)</span><strong>${l(V(n.summary.variance_idr))}</strong></div>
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
  `}function at(e,a,t){var n,s;e.querySelectorAll("[data-drilldown-key]").forEach(r=>{r.addEventListener("click",o=>{o.stopPropagation();const d=r.dataset.drilldownKey;d&&a&&a(d)})}),(n=e.querySelector("#btn-close-drilldown"))==null||n.addEventListener("click",()=>t==null?void 0:t()),(s=e.querySelector("#drilldown-backdrop"))==null||s.addEventListener("click",()=>t==null?void 0:t())}function As(e,a,t){var b,L,v,k,P,E,j,T,$,U;const n=a.workspace;if(!n)return;const s=((b=a.lastRun)==null?void 0:b.report.checks)??n.report.checks??[],r=n.dependencies??[],o=((L=a.draft)==null?void 0:L.corrections)??[],d=n.adjustments??[],c=!!((v=a.session)!=null&&v.is_demo),u=Fe(a,"edit"),p=Fe(a,"approve"),h=Fe(a,"run"),_=!c&&(u||h),m=a.draftDirty||!!a.conflict409||a.approvalSubmitting,g=((k=a.lastRun)==null?void 0:k.issues)??[],y=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(D=>D.revision===n.revision&&D.pdf===a.pdfPref&&D.ready))??null,A=s.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':s.map(D=>{const C=re(D.diff_idr,!D.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${l(D.label)}
                  ${D.period_id?`<div class="row-sub">${l(D.entity_id??"")} | ${l(D.period_id)}</div>`:""}
                </th>
                <td class="num">${l(V(D.left_idr))}</td>
                <td class="num">${l(V(D.right_idr))}</td>
                <td class="num ${C}">${l(V(D.diff_idr))}</td>
                <td><span class="badge ${D.passed?"is-ok":"is-danger"}">${D.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),x=r.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${r.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${r.map(D=>`<li><strong>${l(D.title)}</strong> (${l(D.cycle)} | ${l(D.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",S=g.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${g.map(D=>`<li>${l(D)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${S}
    ${x}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Rekonsiliasi Laporan</h2>
          <p class="subline">Pencocokan silang konsistensi angka antar 5 laporan keuangan sebelum penerbitan. Revisi draf: <strong>${n.revision}</strong>${y?` | Lulus: <strong>${l(y.id)}</strong>`:""}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <label class="cur-check" for="chk-allow-pdf" style="font-size:0.84rem; font-weight:600;">
            <input type="checkbox" id="chk-allow-pdf" ${a.pdfPref?"checked":""}>
            <span>Izinkan cetak PDF untuk edisi ini</span>
          </label>
          ${h?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
          ${y&&y.ready&&_?`<button type="button" class="btn btn-soft" id="btn-submit-pub-approval" ${m?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Penerbitan (Web & WA)"}</button>`:""}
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
          <tbody>${A}</tbody>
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
                    ${o.map(D=>`<tr><td>${l(D.account)} (${l(D.party)})</td><td class="num">${l(V(D.source))}</td><td class="num">${l(V(D.value))}</td><td>${l(D.reason)}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${p?`<button type="button" class="btn btn-primary" id="btn-approve-corr" ${a.draftDirty||a.conflict409?"disabled":""}>Sahkan Paket Koreksi</button>`:""}
                ${_?`<button type="button" class="btn btn-soft" id="btn-submit-corr-approval" ${m?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Persetujuan (Web & WA)"}</button>`:""}
                ${!p&&!_?'<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>':""}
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
                    ${d.map(D=>`<tr><td>${l(D.account)}</td><td class="num">${l(V(D.value))}</td><td>${l(D.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(P=e.querySelector("#chk-allow-pdf"))==null||P.addEventListener("change",D=>{t.onTogglePdf(D.target.checked)}),(E=e.querySelector("#btn-approve-corr"))==null||E.addEventListener("click",()=>void t.onApproveCorrections()),(j=e.querySelector("#btn-submit-corr-approval"))==null||j.addEventListener("click",()=>{t.onSubmitApproval("approve_correction",null)}),(T=e.querySelector("#btn-run-checks"))==null||T.addEventListener("click",()=>void t.onRunChecks()),($=e.querySelector("#btn-submit-pub-approval"))==null||$.addEventListener("click",()=>{y&&t.onSubmitApproval("publish_report",y.id)}),(U=e.querySelector("#btn-go-reporting"))==null||U.addEventListener("click",()=>t.onOpenReporting())}const Kn='<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',rt={operational:"Operasional",variance:"Varians",policy:"Kebijakan Unit",event:"Kejadian Khusus"};function On(e){var u;const a=Fe(e,"edit")&&!((u=e.session)!=null&&u.is_demo),t=e.entityNotesCollapsed,n=e.entityContextNotes,s=e.entityNoteEditingId?n.find(p=>p.note_id===e.entityNoteEditingId)??null:null,r=/^\d{4}-\d{2}$/.test(e.period)?e.period:"",o=t?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit",d=a?`
      <form class="entity-note-form" id="entity-note-form" data-editing-id="${l((s==null?void 0:s.note_id)??"")}" novalidate>
        <div class="entity-note-form-grid">
          <div class="field">
            <label for="en-note-type">Jenis Catatan</label>
            <select id="en-note-type" name="note_type">
              ${Object.keys(rt).map(p=>`<option value="${p}" ${((s==null?void 0:s.note_type)??"operational")===p?"selected":""}>${l(rt[p])}</option>`).join("")}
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
                        <span class="badge is-accent">${l(rt[p.note_type]??p.note_type)}</span>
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
          ${Kn}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="entity-notes-body" aria-hidden="${t}">
        <div class="collapse-panel-inner">
          ${d}
          ${c}
        </div>
      </div>
    </article>
  `}function Un(e,a,t){var s,r,o;(s=e.querySelector("#btn-toggle-entity-notes"))==null||s.addEventListener("click",()=>{const d=!a.entityNotesCollapsed;t.onToggleEntityNotes?t.onToggleEntityNotes(d):(a.entityNotesCollapsed=d,qn(d))}),(r=e.querySelector("#btn-reload-entity-notes"))==null||r.addEventListener("click",()=>{var d;(d=t.onReloadEntityNotes)==null||d.call(t)}),(o=e.querySelector("#btn-cancel-entity-note"))==null||o.addEventListener("click",()=>{var d;(d=t.onStartEditEntityNote)==null||d.call(t,null)}),e.querySelectorAll("[data-edit-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var u;const c=d.dataset.editEntityNote??null;(u=t.onStartEditEntityNote)==null||u.call(t,c)})}),e.querySelectorAll("[data-delete-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var u;const c=d.dataset.deleteEntityNote;c&&((u=t.onDeleteEntityNote)==null||u.call(t,c))})});const n=e.querySelector("#entity-note-form");n==null||n.addEventListener("submit",d=>{var g,y;d.preventDefault();const c=new FormData(n),u=String(c.get("content")??"").trim();if(!u)return;const p=String(c.get("note_type")??"operational"),h=String(c.get("period_id")??"").trim(),_=h||null,m=n.dataset.editingId??"";m?(g=t.onUpdateEntityNote)==null||g.call(t,m,{note_type:p,period_id:_,content:u}):(y=t.onCreateEntityNote)==null||y.call(t,{note_type:p,period_id:_,content:u,is_active:!0})})}function qn(e){const a=document.getElementById("card-entity-notes"),t=document.getElementById("btn-toggle-entity-notes"),n=document.getElementById("entity-notes-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function qe(e,a){const t=document.getElementById("analyst-entity-notes-slot");return t?(t.innerHTML=On(e),Un(t,e,a),!0):!1}const Ps=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"}],Ls={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function Ya(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(s=>s.key===e);return n!=null&&n.label?n.label:Ls[e]??e}function Ts(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function Cs(e){if(!e||!e.is_open)return"";const a=Math.min(100,Math.max(0,Math.round((Number(e.progress_ratio)||0)*100))),t=be(e.as_of);return`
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
  `}function Ms(e,a,t,n,s="prorata"){const r=new Map(e.columns.map(u=>[u.key,u])),o=(u,p)=>{var h;return((h=r.get(u))==null?void 0:h.is_versus)??p},d=!!(n!=null&&n.is_open&&s==="prorata"),c=n!=null&&n.is_open?` (${n.mode})`:"";return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_budget",label:"Anggaran Pro-Rata",isVersus:!1},{key:"prorata_bva",label:"BvA Pro-Rata",isVersus:!0},{key:"prorata_bva_pct",label:"BvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"bva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"budget",label:"Anggaran",isVersus:o("budget",!1)},{key:"delta",label:"BvA",isVersus:o("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:o("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_forecast",label:"Prakiraan Pro-Rata",isVersus:!1},{key:"prorata_fva",label:"FvA Pro-Rata",isVersus:!0},{key:"prorata_fva_pct",label:"FvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"fva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:o("forecast",!1)},{key:"fva",label:"FvA",isVersus:o("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:o("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior",label:t,isVersus:o("prior",!1)},{key:"period_delta",label:"Delta",isVersus:o("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:o("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:o("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:o("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:o("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:o("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:o("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:o("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:o("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:o("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:o("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:o("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:o("fof_pct",!0),isPct:!0}]}function Nn(e,a,t){var u;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const p=e.period_ids,h=p.map(m=>`<th scope="col" class="num">${l(m)}</th>`).join(""),_=e.rows.map(m=>{var b,L,v;const g=a.analystDrawerOpen&&m.key===a.selectedRowKey,y=!!((L=(b=n==null?void 0:n.row_notes)==null?void 0:b[e.key])!=null&&L[m.key]),A=p.map((k,P)=>{var E;return`<td class="num">${l(ue(((E=m.series)==null?void 0:E[P])??null,m.unit))}</td>`}).join(""),x=((v=m.fof_series)==null?void 0:v[0])??null,S=re(x,!0,Qe(m));return`
          <tr class="${g?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${l(m.key)}">
                <span class="row-btn-main">
                  <span>${l(m.label)}</span>
                  <span class="row-sub">${l(m.key)}${y?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${A}
            <td class="num ${S}">${l(ue(x,m.unit,!0))}</td>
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
          <tbody>${_}</tbody>
        </table>
      </div>
    `}const s=(u=a.workspace)==null?void 0:u.report.period_progress,r=!!(s!=null&&s.is_open),o=Ms(e,a.comparator,t,s,a.openPeriodBasis),d=e.key==="Pajak",c=e.rows.map(p=>{var x,S;const h=a.analystDrawerOpen&&p.key===a.selectedRowKey,_=!!((S=(x=n==null?void 0:n.row_notes)==null?void 0:x[e.key])!=null&&S[p.key]),m=Qe(p),g=p.key.endsWith("-NI")||p.key.endsWith("-GP")||p.key.endsWith("-EBITDA")||p.key==="BS-TA"||p.key==="BS-TLE"||p.key==="CF-END"||p.key==="TX-TTC"||p.key==="consolidated_revenue",y=o.map(b=>{const L=p[b.key]??null;let v=p.unit;b.isPct&&(v=(b.pctUnitKey?p[b.pctUnitKey]:void 0)??(p.unit==="%"?"poin persentase":p.unit==="hari"?"hari":"%"));const k=re(L,b.isVersus,m),P=ue(L,v,b.isVersus);return`<td class="num ${k}">${l(P)}</td>`}).join(""),A=d?`<td>${p.filing_status?`<span class="badge">${l(p.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${g?"is-total ":""}${h?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${l(p.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${l(p.label)}</span>
                  <span class="row-sub">${l(p.key)}${_?" | Ada catatan":""}${r&&p.is_provisional_accrual?'<span class="provisional-tag">Estimasi Sementara</span>':""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
              ${e.key==="Laba_Rugi"||e.key==="Arus_Kas"?`<button type="button" class="btn" style="padding:2px 8px; font-size:0.72rem; min-height:24px;" data-drilldown-key="${l(p.key)}">Telusuri</button>`:""}
            </div>
          </th>
          ${y}
          ${A}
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
  `}function Hn(e,a){var h,_;const t=a.workspace,n=a.draft;if(!t||!n)return"";const s=Fe(a,"edit"),r=e.rows.find(m=>m.key===a.selectedRowKey)??e.rows[0]??null,o=(r==null?void 0:r.key)??"",d=o?((_=(h=n.row_notes)==null?void 0:h[e.key])==null?void 0:_[o])??"":"",c=t.ledger??[],u=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,c.length-1)),p=c[u]??null;return`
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
                ${c.map((m,g)=>`<option value="${g}" ${g===u?"selected":""}>${l(m.label)} (${l(m.account)} | ${l(m.party)})</option>`).join("")}
              </select>
            </div>
            ${p?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${l(V(p.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${l(V(p.effective))}</strong></div>
                  </div>
                  ${s?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${l(p.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((m,g)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${l(m.account)}: <strong>${l(V(m.value))}</strong></span>
                    ${s?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${g}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function Gn(e,a,t,n){var u,p,h,_,m;const s=a.rows.find(g=>g.key===t.selectedRowKey)??a.rows[0]??null,r=(s==null?void 0:s.key)??"",o=((u=t.workspace)==null?void 0:u.ledger)??[],d=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,o.length-1)),c=o[d]??null;(p=e.querySelector("#btn-close-analyst-drawer"))==null||p.addEventListener("click",()=>n.onCloseAnalystDrawer()),(h=e.querySelector("#inp-row-note"))==null||h.addEventListener("input",g=>{r&&n.onUpdateRowNote(a.key,r,g.target.value)}),(_=e.querySelector("#sel-ledger-row"))==null||_.addEventListener("change",g=>{n.onSelectLedgerIdx(Number(g.target.value))}),(m=e.querySelector("#form-propose-corr"))==null||m.addEventListener("submit",g=>{var S,b,L;if(g.preventDefault(),!c)return;const y=(((S=e.querySelector("#corr-val"))==null?void 0:S.value)??"").trim(),A=(((b=e.querySelector("#corr-reason"))==null?void 0:b.value)??"").trim(),x=(((L=e.querySelector("#corr-evidence"))==null?void 0:L.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(y)||!A||!x||n.onAddCorrection({account:c.account,party:c.party,source:c.source,effective:c.effective,value:y,reason:A,evidence:x})}),e.querySelectorAll("[data-del-corr]").forEach(g=>{g.addEventListener("click",()=>n.onRemoveCorrection(Number(g.dataset.delCorr??0)))})}function $a(e,a,t=!0){const n=document.getElementById("analyst-drawer"),s=document.getElementById("analyst-drawer-backdrop");if(!n||!s)return!1;const r=e.workspace,o=(r==null?void 0:r.report.sections.find(d=>d.key===e.analystSubTab))??(r==null?void 0:r.report.sections[0]);return t&&o&&(n.innerHTML=Hn(o,e),Gn(n,o,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),s.classList.toggle("is-open",e.analystDrawerOpen),s.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(d=>{const c=d.closest("tr");if(c){const u=e.analystDrawerOpen&&d.dataset.selectRow===e.selectedRowKey;c.classList.toggle("is-selected",u)}}),!0}function zn(e){const a=document.getElementById("card-close-checklist"),t=document.getElementById("btn-toggle-close-checklist"),n=document.getElementById("close-checklist-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function Vn(e,a){e.classList.remove(a),e.offsetWidth,e.classList.add(a)}function _t(e,a){var c,u;const t=document.getElementById("analyst-table-stage"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(p=>p.key===e.analystSubTab)??n.report.sections[0];if(!s)return!1;const r=((c=n.report.comparison)==null?void 0:c.flow_prior_label)??"Periode Lalu";document.querySelectorAll("[data-cmp]").forEach(p=>{p.setAttribute("aria-pressed",String(p.dataset.cmp===e.comparator))});const o=document.getElementById("open-period-basis-wrap");if(o){const p=!!((u=n.report.period_progress)!=null&&u.is_open)&&(e.comparator==="BvA"||e.comparator==="FvA");o.style.display=p?"":"none"}document.querySelectorAll("[data-open-basis]").forEach(p=>{p.setAttribute("aria-pressed",String(p.dataset.openBasis===e.openPeriodBasis))}),t.innerHTML=Nn(s,e,r),Vn(t,"is-table-swap"),t.querySelectorAll("[data-select-row]").forEach(p=>{p.addEventListener("click",()=>{const h=p.dataset.selectRow;h&&a.onSelectRow(h)})}),at(t,a.onOpenDrilldown,a.onCloseDrilldown);const d=document.querySelector('[data-cmp][aria-pressed="true"]');return d&&typeof d.scrollIntoView=="function"&&d.scrollIntoView({inline:"nearest",block:"nearest"}),!0}function Wn(e,a,t,n=!1){var E,j,T,$,U,D;const s=a.workspace,r=a.draft;if(!s||!r)return;const o=Fe(a,"edit");if(n&&Vn(e,"is-tab-swap"),a.analystSubTab==="Pemeriksaan"){As(e,a,t);return}const d=s.report.sections.find(C=>C.key===a.analystSubTab)??s.report.sections[0];if(!d){e.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const c=((E=s.report.comparison)==null?void 0:E.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),u=((j=s.report.comparison)==null?void 0:j.flow_prior_label)??"Periode Lalu",p=d.columns.some(C=>C.key==="fof"),h=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:c},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...p?[{key:"FoF",label:"FoF"}]:[]],_=d.key!=="Proyeksi_Kas"&&d.key!=="Ringkasan_Grup",m=Ts((T=r.findings)==null?void 0:T[d.key]),g=m.filter(C=>C.selected).length,y=d.rows.filter(C=>C.value!==null&&C.value!=="n.a.").map(C=>({key:C.key,label:`${C.label} (${ue(C.value,C.unit)})`})),A=a.analyzingFindings||a.analyzingAllFindings,x=s.report.period_progress,S=!!(x!=null&&x.is_open),b=s.report.reporting_scope==="pnl_cash_only"&&(d.key==="Neraca"||d.key==="Pajak"),L=!b&&_&&S&&(a.comparator==="BvA"||a.comparator==="FvA"),v=b?`<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${s.report.parent_entity_name?` (${l(s.report.parent_entity_name)})`:""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${d.key==="Neraca"?"Neraca":"estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`:Nn(d,a,u);e.innerHTML=`
    ${Cs(x)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(d.title)}</h2>
          <p class="subline">${b?"Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas.":"Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${_&&!b?`<div class="analyst-cmp-controls">
                ${S?`<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${L?"":"display:none;"}">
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
        ${v}
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kurasi 4 Kandidat Temuan (${l(d.title)})</h2>
          <p class="subline">Isi empat kandidat temuan lalu pilih 1 sampai 3 temuan yang akan diterbitkan ke Laporan Resmi Direksi.</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <span class="badge ${g>=1&&g<=3?"is-ok":"is-warn"}">${g} dari 4 dipilih</span>
          ${o?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${A?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${A?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${m.map((C,R)=>`
          <div class="cur-card ${C.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${R}" ${C.selected?"checked":""} ${o?"":"disabled"}>
                <span>Kandidat ${R+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${R+1}" data-cand-prio="${R}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${o?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(O=>`<option value="${O}" ${C.priority===O?"selected":""}>${O}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${R}">Topik</label>
              <input id="cand-topic-${R}" type="text" maxlength="60" data-cand-field="${R}:topic" value="${l(C.topic)}" placeholder="Judul singkat temuan" ${o?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${R}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${R}" maxlength="260" data-cand-field="${R}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${o?"":"disabled"}>${l(C.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${R}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${R}" maxlength="240" data-cand-field="${R}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${o?"":"disabled"}>${l(C.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${R}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${R}" type="text" maxlength="60" data-cand-field="${R}:pic_target" value="${l(C.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${o?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${R}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${R}" data-cand-ev="${R}" ${o?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${y.map(O=>`<option value="${l(O.key)}" ${C.evidence===O.key?"selected":""}>${l(O.label)}</option>`).join("")}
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
      ${Hn(d,a)}
    </aside>
  `,e.querySelectorAll("[data-cmp]").forEach(C=>{C.addEventListener("click",()=>t.onSelectComparator(C.dataset.cmp))}),e.querySelectorAll("[data-open-basis]").forEach(C=>{C.addEventListener("click",()=>{const R=C.dataset.openBasis;R&&(t.onSelectOpenPeriodBasis?t.onSelectOpenPeriodBasis(R):(a.openPeriodBasis=R,_t(a,t)))})}),at(e,t.onOpenDrilldown,t.onCloseDrilldown);const k=e.querySelector('[data-cmp][aria-pressed="true"]');k&&typeof k.scrollIntoView=="function"&&k.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-select-row]").forEach(C=>{C.addEventListener("click",()=>{const R=C.dataset.selectRow;R&&t.onSelectRow(R)})});const P=e.querySelector("#analyst-drawer");P&&Gn(P,d,a,t),($=e.querySelector("#analyst-drawer-backdrop"))==null||$.addEventListener("click",()=>t.onCloseAnalystDrawer()),(U=e.querySelector("#btn-analyze-section"))==null||U.addEventListener("click",()=>{t.onAnalyzeFindings(d.key)}),(D=e.querySelector("#btn-analyze-all"))==null||D.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),e.querySelectorAll("[data-cand-sel]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candSel??0),{selected:C.checked})})}),e.querySelectorAll("[data-cand-prio]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candPrio??0),{priority:C.value})})}),e.querySelectorAll("[data-cand-ev]").forEach(C=>{C.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(C.dataset.candEv??0),{evidence:C.value})})}),e.querySelectorAll("[data-cand-field]").forEach(C=>{C.addEventListener("input",()=>{const[R,O]=(C.dataset.candField??"").split(":");t.onUpdateCandidate(d.key,Number(R),{[O]:C.value})})})}function Rs(e,a){const t=document.getElementById("analyst-body-slot");if(!t||!e.workspace||!e.draft)return!1;document.querySelectorAll("[data-an-sub]").forEach(r=>{const o=r.dataset.anSub===e.analystSubTab;r.setAttribute("aria-selected",String(o)),o&&typeof r.scrollIntoView=="function"&&r.scrollIntoView({inline:"nearest",block:"nearest"})});const n=e.analystSubTab!=="Pemeriksaan",s=document.getElementById("btn-open-analyst-drawer");return s&&(s.style.display=n?"":"none"),Wn(t,e,a,!0),!0}function Ds(e,a,t){var S,b,L,v,k,P;if(a.workLoading&&!a.workspace){e.innerHTML=Hi();return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(S=e.querySelector("#btn-work-retry"))==null||S.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,s=a.draft;if(!n||!s){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const r=Fe(a,"edit"),o=n.report.sections.some(E=>E.key==="Ringkasan_Grup"),d=!!(n.report.has_children&&!o),c=[...o?[{key:"Ringkasan_Grup",label:d?"Kontribusi Cabang":"Ringkasan Grup"}]:[],...Ps,{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],u=a.analystSubTab!=="Pemeriksaan",p=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${l(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",h=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',_=`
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
          <button type="button" class="btn" id="btn-open-analyst-drawer" style="${u?"":"display:none;"}">Inspeksi</button>
          <button type="button" class="btn" id="btn-reload-work">Muat Ulang</button>
        </div>
      </div>
    </div>
  `,m=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map(E=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${E.key}" aria-selected="${a.analystSubTab===E.key}">${l(E.label)}</button>`).join("")}
      </div>
    </div>
  `,g=(()=>{var U;const E=a.closeChecklist;if(!E||E.units.length===0)return"";const j=Fe(a,"approve")&&!((U=a.session)!=null&&U.is_demo),T=a.closeChecklistCollapsed,$=T?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return`
      <article class="card close-checklist-card ${T?"is-collapsed":""}" id="card-close-checklist" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2>Daftar Periksa Tutup Buku (${l(E.period_id)})</h2>
            <p class="subline">Pantau kesiapan 4 tahap tutup buku seluruh unit sebelum konsolidasi grup.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="badge ${E.group_ready?"is-ok":"is-warn"}">${E.group_ready?"Siap Konsolidasi Grup":`Menunggu ${E.blocking_units.length} Unit`}</span>
            <button
              type="button"
              class="btn collapse-chevron-btn"
              id="btn-toggle-close-checklist"
              aria-expanded="${!T}"
              aria-controls="close-checklist-body"
              aria-label="${$}"
              title="${$}"
            >
              ${Kn}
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
                  ${E.units.map(D=>`
                    <tr>
                      <td><strong>${l(D.entity_name)}</strong></td>
                      ${D.steps.map(C=>{const R=C.status==="done"?"is-ok":C.status==="blocked"?"is-danger":"is-warn",O=C.status==="done"?"Selesai":C.status==="blocked"?"Tertahan":"Menunggu";if(!C.is_auto&&j){const te=C.status==="done"?"pending":"done";return`<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${l(D.entity_id)}" data-close-step="${l(C.step_key)}" data-close-next="${te}"><span class="badge ${R}" style="border:none; padding:0;">${O}</span></button></td>`}return`<td><span class="badge ${R}">${O}</span></td>`}).join("")}
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </article>
    `})();e.innerHTML=`
    ${p}
    ${g}
    ${_}
    ${m}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    <div id="analyst-entity-notes-slot">${On(a)}</div>
    ${jn(a)}
  `,(b=e.querySelector("#btn-toggle-close-checklist"))==null||b.addEventListener("click",()=>{const E=!a.closeChecklistCollapsed;t.onToggleCloseChecklist?t.onToggleCloseChecklist(E):(a.closeChecklistCollapsed=E,zn(E))}),e.querySelectorAll("[data-close-ent]").forEach(E=>{E.addEventListener("click",()=>{const j=E.dataset.closeEnt,T=E.dataset.closeStep,$=E.dataset.closeNext;j&&T&&$&&t.onUpdateCloseStep&&t.onUpdateCloseStep(j,T,$)})}),(L=e.querySelector("#btn-save-draft"))==null||L.addEventListener("click",()=>void t.onSaveDraft()),(v=e.querySelector("#btn-reload-work"))==null||v.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(k=e.querySelector("#btn-reload-conflict"))==null||k.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(P=e.querySelector("#btn-open-analyst-drawer"))==null||P.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(E=>{E.addEventListener("click",()=>t.onSelectSubTab(E.dataset.anSub))});const y=e.querySelector("#analyst-entity-notes-slot");y&&Un(y,a,t);const A=e.querySelector('[data-an-sub][aria-selected="true"]');A&&typeof A.scrollIntoView=="function"&&A.scrollIntoView({inline:"nearest",block:"nearest"});const x=e.querySelector("#analyst-body-slot");x&&(Wn(x,a,t,!1),at(e,t.onOpenDrilldown,t.onCloseDrilldown))}function Ma(e){return encodeURIComponent(JSON.stringify(e))}function Bs(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function Is(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${l(e.badge)}</span>`:"",t=e.rows.map(n=>{const s=n.dot?`<span class="vf-tip-dot" style="background:${l(n.dot)};"></span>`:"",r=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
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
  `}let Ce=null,Yt=!1;function Fs(){Yt||(Yt=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(Ce==null||Ce())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(Ce==null||Ce())}))}function Ct(e){Fs(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const s=t.querySelector(".vf-crosshair"),r=Array.from(t.querySelectorAll(".vf-chart-col"));if(r.length===0)return;let o=null;const d=()=>{t.classList.remove("has-hover"),r.forEach(p=>p.classList.remove("is-hovered")),s&&s.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),o=null,Ce===d&&(Ce=null)},c=(p,h)=>{const _=a.getBoundingClientRect(),m=p.getBoundingClientRect(),g=n.offsetWidth||220,y=n.offsetHeight||110,A=8,x=m.left+m.width/2-_.left,b=x>_.width*.56?x-g-14:x+14,L=Math.max(A,Math.min(_.width-g-A,b)),v=h!==void 0?h-_.top-y*.55:m.top-_.top+6,k=Math.max(A,Math.min(Math.max(A,_.height-y-A),v));n.style.setProperty("--tip-x",`${Math.round(L)}px`),n.style.setProperty("--tip-y",`${Math.round(k)}px`)},u=(p,h)=>{const _=Bs(p.dataset.vfTip);if(_){if(Ce&&Ce!==d&&Ce(),Ce=d,o!==p){o=p,t.classList.add("has-hover"),r.forEach(g=>g.classList.toggle("is-hovered",g===p));const m=p.dataset.cx;s&&m&&(s.setAttribute("x1",m),s.setAttribute("x2",m),s.classList.add("is-visible")),n.innerHTML=Is(_),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}c(p,h)}};r.forEach(p=>{p.addEventListener("pointerenter",h=>{u(p,h.pointerType==="mouse"?h.clientY:void 0)}),p.addEventListener("pointermove",h=>{h.pointerType==="mouse"&&u(p,h.clientY)}),p.addEventListener("focusin",()=>{u(p)}),p.addEventListener("click",()=>{u(p)})}),t.addEventListener("pointerleave",p=>{p.pointerType==="mouse"&&d()}),a.addEventListener("focusout",p=>{const h=p.relatedTarget;(!h||!a.contains(h))&&d()})})}function js(e){const a=I(e.floor14dIdr)??0,t=e.mode==="monthly"?(e.monthly??[]).slice(-12).map(v=>({shortLabel:v.month_label.split(" ")[0]||v.period_id.slice(5),fullLabel:v.month_label||v.period_id,balance:I(v.closing_balance)??0,inflow:I(v.cash_in)??0,outflow:I(v.cash_out)??0,net:I(v.net_cash)??0})):e.mode==="daily"?e.daily.slice(-21).map(v=>({shortLabel:v.date.slice(5),fullLabel:be(v.date),balance:I(v.closing_balance)??0,inflow:I(v.cash_in)??0,outflow:I(v.cash_out)??0,net:I(v.net_cash)??0})):e.weekly.slice(-16).map(v=>({shortLabel:v.week_end_date.slice(5),fullLabel:`${be(v.week_start_date)} s.d. ${be(v.week_end_date)}`,balance:I(v.closing_balance)??0,inflow:I(v.cash_in)??0,outflow:I(v.cash_out)??0,net:I(v.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),s=Math.max(a*1.15,...t.map(v=>v.balance),1)*1.08,r=780,o=215,d=68,c=20,u=18,p=34,h=r-d-c,_=o-u-p,m=h/t.length,g=Math.max(10,Math.min(34,Math.floor(m*.6))),y=u+_-a/s*_;let A=`<svg class="chart-svg" viewBox="0 0 ${r} ${o}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;A+=`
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
  `;for(const v of[0,.5,1]){const k=u+_-v*_,P=Math.round(s*v/1e6);A+=`<line x1="${d}" y1="${k.toFixed(1)}" x2="${r-c}" y2="${k.toFixed(1)}" stroke="#E4E8F2"/>`,A+=`<text x="${d-8}" y="${(k+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${P} jt</text>`}A+=`<line class="vf-crosshair" x1="${d}" y1="${u}" x2="${d}" y2="${u+_}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((v,k)=>{const P=d+(k+.5)*m,E=d+k*m,j=Math.max(3,Math.max(0,v.balance)/s*_),T=u+_-j,$=k===n,U=v.balance<a,D=$?"url(#vf-cf-bar-sel)":U?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",C=v.balance-a,R=Ma({title:v.fullLabel,badge:U?"Di Bawah Batas":"Aman",badgeTone:U?"warn":"ok",rows:[{label:"Kas Masuk",value:V(v.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:V(v.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:V(v.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:V(C,!0),tone:C>=0?"pos":"neg"}]});A+=`<g class="vf-chart-col" data-cf-idx="${k}" data-chart-slot="${k}" data-cx="${P.toFixed(1)}" data-vf-tip="${R}" tabindex="0">`,A+=`<rect class="vf-hit-zone" x="${E.toFixed(1)}" y="${u}" width="${m.toFixed(1)}" height="${_}" fill="transparent"/>`,A+=`<rect class="vf-chart-bar" x="${(P-g/2).toFixed(1)}" y="${T.toFixed(1)}" width="${g}" height="${j.toFixed(1)}" rx="3.5" fill="${D}"/>`,(t.length<=14||k%2===0||k===t.length-1)&&(A+=`<text x="${P.toFixed(1)}" y="${o-10}" text-anchor="middle" font-size="10.5" font-weight="${$?"700":"500"}" fill="#1C1B29">${l(v.shortLabel)}</text>`),A+="</g>"}),a>0&&(A+=`<line x1="${d}" y1="${y.toFixed(1)}" x2="${r-c}" y2="${y.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,A+=`<text x="${r-c}" y="${Math.max(14,y-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),A+="</svg>";const x=t[n],S=x.balance-a,b=re(S,!0),L=(e.mode==="monthly"?t:t.slice(-8)).map(v=>`<tr><td>${l(v.fullLabel)}</td><td class="num">${V(v.inflow)}</td><td class="num">${V(v.outflow)}</td><td class="num">${V(v.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${A}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(x.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${V(x.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${V(x.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${V(x.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${b}">${V(S,!0)}</span></span>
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
  `}function Ja(e,a=0,t=!1){var le;const n=e.map((N,G)=>{const Q=I(N.value),w=N.kind??(G===0||G===e.length-1?"total":"delta");return{key:N.key,label:N.label,val:Q,kind:w}});if(n.map(N=>N.val).filter(N=>N!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let r=0;const o=n.map((N,G)=>{if(N.val===null)return{...N,idx:G,start:null,end:null};if(N.kind==="total")return r=N.val,{...N,idx:G,start:0,end:N.val};const Q=r,w=r+N.val;return r=w,{...N,idx:G,start:Q,end:w}}),d=[0];o.forEach(N=>{N.start!==null&&d.push(N.start),N.end!==null&&d.push(N.end)});const c=Math.max(...d),u=Math.min(...d),p=Math.max(c-u,1),h=t?.22:.16,_=c+p*h,m=u<0?u-p*h:0,g=Math.max(_-m,1),y=560,A=t?248:236,x=t?64:56,S=16,b=t?28:22,L=t?48:42,v=y-x-S,k=A-b-L,P=v/o.length,E=Math.min(54,Math.max(24,P*.56)),j=N=>b+(_-N)/g*k,T=j(0),$=t?"12.5":"10",U=t?"14.5":"10",D=t?"12.5":"10",C=Math.min(Math.max(0,a),o.length-1),R=((le=o[0])==null?void 0:le.val)??null;let O=`<svg class="chart-svg" viewBox="0 0 ${y} ${A}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const te=m<0?[_*.85,0,m*.85]:[_*.85,_*.425,0];for(const N of te){const G=j(N),Q=Math.abs(N)<.001;O+=`<line x1="${x}" y1="${G.toFixed(1)}" x2="${y-S}" y2="${G.toFixed(1)}" stroke="${Q?"#64748B":"#E2E8F0"}" stroke-width="${Q?"1.4":"1"}" ${Q?'stroke-dasharray="4 3"':""}/>`,O+=`<text x="${x-8}" y="${(G+4).toFixed(1)}" text-anchor="end" font-size="${$}" fill="#475569">${Q?"0":`${Math.round(N/1e6)} jt`}</text>`}for(let N=0;N<o.length-1;N++){const G=o[N],Q=o[N+1];if(G.end===null||Q.start===null)continue;const w=x+(N+.5)*P+E/2,F=x+(N+1.5)*P-E/2,W=j(G.end);O+=`<line class="wf-connector" x1="${w.toFixed(1)}" y1="${W.toFixed(1)}" x2="${F.toFixed(1)}" y2="${W.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(O+=`<line class="vf-crosshair" x1="${x}" y1="${b}" x2="${x}" y2="${b+k}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),o.forEach((N,G)=>{const Q=x+(G+.5)*P,w=x+G*P,F=Q-E/2,W=G===C;if(t)O+=`<g class="wf-bar" data-wf-idx="${G}" style="cursor:pointer;">`;else{const J=N.val!==null&&R!==null&&Math.abs(R)>.01?Math.abs(N.val)/Math.abs(R)*100:null,M=Ma({title:N.label,badge:N.kind==="total"?"Total":"Dampak",badgeTone:N.kind==="total"?"accent":N.val!==null&&N.val<0?"danger":"ok",rows:[{label:"Nilai",value:V(N.val,N.kind==="delta"),tone:N.kind==="delta"&&N.val!==null?N.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:fa(J)},{label:"Posisi Berjalan",value:V(N.end),dot:"#9CB4E8"}]});O+=`<g class="wf-bar vf-chart-col" data-wf-idx="${G}" data-chart-slot="${G}" data-cx="${Q.toFixed(1)}" data-vf-tip="${M}" tabindex="0">`,O+=`<rect class="vf-hit-zone" x="${w.toFixed(1)}" y="${b}" width="${P.toFixed(1)}" height="${k}" fill="transparent"/>`}if(N.val===null||N.start===null||N.end===null)O+=`<text x="${Q.toFixed(1)}" y="${(T-10).toFixed(1)}" text-anchor="middle" font-size="${D}" font-style="italic" fill="#475569">n.a.</text>`;else{const J=j(Math.max(N.start,N.end)),M=j(Math.min(N.start,N.end)),K=N.kind==="delta"&&Math.abs(N.val)<.5,q=K?3:Math.max(4,M-J),ie=K?J-1.5:J;let de=t?"#1E3A5F":"#141D2E";N.kind==="total"?de=G===0?t?"#1E3A5F":"#141D2E":N.val>=0?"#0F6B43":"#B42318":K?de="#64748B":de=N.val<0?"#B42318":"#0F6B43";const me=!t&&W;O+=`<rect class="${t?"":"vf-chart-bar"}" x="${F.toFixed(1)}" y="${ie.toFixed(1)}" width="${E.toFixed(1)}" height="${q.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${de}" stroke="${me?"#5266EB":"none"}" stroke-width="${me?"2.2":"0"}"/>`;const Se=Math.round(N.val/1e6),ke=N.kind==="delta"&&Se>0?`+${Se} jt`:`${Se} jt`,oa=N.val>=0||N.kind==="delta"?Math.max(t?17:13,ie-(t?7:6)):Math.min(b+k+(t?16:12),ie+q+(t?15:12));O+=`<text class="${t?"wf-print-val":""}" x="${Q.toFixed(1)}" y="${oa.toFixed(1)}" text-anchor="middle" font-size="${U}" font-weight="${t||W?"700":"600"}" fill="#0F172A">${l(ke)}</text>`}const ee=N.label.split(" "),ae=!t&&W?"700":t?"500":"400";ee.length>1&&N.label.length>10?(O+=`<text x="${Q.toFixed(1)}" y="${A-(t?24:20)}" text-anchor="middle" font-size="${D}" font-weight="${ae}" fill="#334155">${l(ee[0])}</text>`,O+=`<text x="${Q.toFixed(1)}" y="${A-8}" text-anchor="middle" font-size="${D}" font-weight="${ae}" fill="#334155">${l(ee.slice(1).join(" "))}</text>`):O+=`<text x="${Q.toFixed(1)}" y="${A-(t?14:12)}" text-anchor="middle" font-size="${D}" font-weight="${ae}" fill="#334155">${l(N.label)}</text>`,O+="</g>"}),O+="</svg>";const Z=o[C],ne=Z.val!==null&&R!==null&&Math.abs(R)>.01?Math.abs(Z.val)/Math.abs(R)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?O:`<div class="chart-stage">${O}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(Z.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${l(V(Z.val,Z.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${l(fa(ne))}</strong></span>
      <span>Posisi berjalan: <strong>${l(V(Z.end))}</strong></span>
    </div>
  `}function ba(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const s=t==="pnl"?e.rev_jt:e.cfo_jt,r=t==="pnl"?e.ni_jt:e.conv_pct,o=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",d=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",c=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",u=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",p=Math.min(Math.max(0,a),e.labels.length-1),h=[...s,...t==="pnl"?r:[]].filter(C=>C!==null&&Number.isFinite(C)),_=Math.max(...h.map(C=>Math.abs(C)),1)*(n?1.28:1.15),m=n?540:480,g=n?225:215,y=n?18:44,A=16,x=n?30:22,S=n?30:34,b=m-y-A,L=g-x-S,v=b/e.labels.length,k=n?24:12,P=n?8:4;let E=`<svg class="chart-svg" viewBox="0 0 ${m} ${g}" role="img" aria-label="Grafik tren ${l(e.title_suffix)}">`;n||(E+=`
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
    `),E+=`<line x1="${y}" y1="${x+L}" x2="${m-A}" y2="${x+L}" stroke="#B6C5D8"/>`,n||(E+=`<line class="vf-crosshair" x1="${y}" y1="${x}" x2="${y}" y2="${x+L}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((C,R)=>{const O=y+(R+.5)*v,te=y+R*v,Z=s[R]??null,ne=r[R]??null,le=R===p,N=O-k-P/2,G=O+P/2;if(n)E+=`<g data-trend-idx="${R}" style="cursor:pointer;">`;else{const Q=Z===null?"n.a.":`${Z.toFixed(1).replace(".",",")} jt`,w=ne===null?"n.a.":t==="pnl"?`${ne.toFixed(1).replace(".",",")} jt`:fa(ne),F=Ma({title:C,badge:e.title_suffix,badgeTone:"accent",rows:[{label:o,value:Q,dot:"#5266EB"},{label:d,value:w,dot:"#9CB4E8"}]});E+=`<g class="vf-chart-col" data-trend-idx="${R}" data-chart-slot="${R}" data-cx="${O.toFixed(1)}" data-vf-tip="${F}" tabindex="0">`,E+=`<rect class="vf-hit-zone" x="${te.toFixed(1)}" y="${x}" width="${v.toFixed(1)}" height="${L}" fill="transparent"/>`}if(Z===null&&ne===null)E+=`<text x="${O.toFixed(1)}" y="${(x+L/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(Z!==null){const Q=Math.abs(Z)<.001?2:Math.max(4,Math.abs(Z)/_*L),w=x+L-Q,F=n?"#1E3A5F":le?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(E+=`<rect class="${n?"":"vf-chart-bar"}" x="${N.toFixed(1)}" y="${w.toFixed(1)}" width="${k}" height="${Q.toFixed(1)}" rx="${n?"2":"3"}" fill="${F}"/>`,n){const W=Math.max(17,w-6);E+=`<text class="trend-print-val" x="${(N+k/2).toFixed(1)}" y="${W.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(Z)}</text>`}}if(ne!==null){const Q=t==="pnl"?Math.abs(ne)/_:Math.min(1,Math.abs(ne)/100),w=Math.abs(ne)<.001?2:Math.max(4,Q*L),F=x+L-w,W=n?"#2563EB":le?"#141D2E":"#9CB4E8";if(E+=`<rect class="${n?"":"vf-chart-bar"}" x="${G.toFixed(1)}" y="${F.toFixed(1)}" width="${k}" height="${w.toFixed(1)}" rx="${n?"2":"3"}" fill="${W}"/>`,n){const ee=Math.max(17,F-6),ae=t==="pnl"?`${Math.round(ne)}`:`${Math.round(ne)}%`;E+=`<text class="trend-print-val" x="${(G+k/2).toFixed(1)}" y="${ee.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${ae}</text>`}}}E+=`<text x="${O.toFixed(1)}" y="${g-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&le?"700":"500"}" fill="#0F172A">${l(C)}</text>`,E+="</g>"}),E+="</svg>";const j=s[p],T=r[p],$=j==null?'<span class="val-na">n.a.</span>':`<strong>${j.toFixed(1).replace(".",",")} jt</strong>`,U=T==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${T.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${fa(T)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${l(c)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${l(u)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?E:`<div class="chart-stage">${E}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(e.labels[p])}</strong></span>
      <span>${l(o)}: ${$}</span>
      <span>${l(d)}: ${U}</span>
    </div>
  `}function Yn(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const s=a.map(k=>I(k)),r=t.map(k=>I(k)),o=[...s,...r].filter(k=>k!==null);if(!o.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const d=Math.max(...o.map(k=>Math.abs(k)),1)*(n?1.24:1.15),c=640,u=n?228:210,p=n?68:64,h=18,_=n?28:22,m=n?36:34,g=c-p-h,y=u-_-m,A=g/e.length,x=Math.min(48,A*.52),S=n?"12.5":"10.5",b=n?"14.5":"10";let L=`<svg class="chart-svg" viewBox="0 0 ${c} ${u}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(L+=`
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
    `);for(const k of[0,.5,1]){const P=_+y-k*y;L+=`<line x1="${p}" y1="${P.toFixed(1)}" x2="${c-h}" y2="${P.toFixed(1)}" stroke="#D2DCE8"/>`,L+=`<text x="${p-8}" y="${(P+4).toFixed(1)}" text-anchor="end" font-size="${S}" fill="#475569">${Math.round(d*k/1e6)} jt</text>`}n||(L+=`<line class="vf-crosshair" x1="${p}" y1="${_}" x2="${p}" y2="${_+y}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((k,P)=>{const E=p+(P+.5)*A,j=p+P*A,T=s[P],$=r[P],U=T!==null&&$!==null&&T<$;if(!n){const D=T!==null&&$!==null?T-$:null,C=Ma({title:`Proyeksi ${k}`,badge:U?"Di Bawah Batas":"Aman",badgeTone:U?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:V(T),dot:U?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:V($),dot:"#B42318"},...D!==null?[{label:"Selisih Batas Aman",value:V(D,!0),tone:D>=0?"pos":"neg"}]:[]]});L+=`<g class="vf-chart-col" data-chart-slot="${P}" data-cx="${E.toFixed(1)}" data-vf-tip="${C}" tabindex="0">`,L+=`<rect class="vf-hit-zone" x="${j.toFixed(1)}" y="${_}" width="${A.toFixed(1)}" height="${y}" fill="transparent"/>`}if(T===null)L+=`<text x="${E.toFixed(1)}" y="${(_+y/2).toFixed(1)}" text-anchor="middle" font-size="${S}" font-style="italic" fill="#475569">n.a.</text>`;else{const D=Math.max(4,Math.max(0,T)/d*y),C=_+y-D,R=n?U?"#D97706":"#1E3A5F":U?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";L+=`<rect class="${n?"":"vf-chart-bar"}" x="${(E-x/2).toFixed(1)}" y="${C.toFixed(1)}" width="${x.toFixed(1)}" height="${D.toFixed(1)}" rx="${n?"2":"4"}" fill="${R}"/>`;const O=Math.max(n?17:12,C-(n?7:5));L+=`<text class="${n?"proj-print-val":""}" x="${E.toFixed(1)}" y="${O.toFixed(1)}" text-anchor="middle" font-size="${b}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(T/1e6)} jt</text>`}L+=`<text x="${E.toFixed(1)}" y="${u-10}" text-anchor="middle" font-size="${S}" fill="#475569">${l(k)}</text>`,n||(L+="</g>")});const v=r.find(k=>k!==null&&k>0);if(v){const k=_+y-v/d*y;L+=`<line x1="${p}" y1="${k.toFixed(1)}" x2="${c-h}" y2="${k.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return L+="</svg>",`<div class="chart-wrap">${n?L:`<div class="chart-stage">${L}</div>`}</div>`}function Jt(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),s=new Date(Date.UTC(2026,0,1)),r=new Date(Date.UTC(2026,11,31)),o=n<s?s:n>r?r:n,d=o.getUTCFullYear(),c=String(o.getUTCMonth()+1).padStart(2,"0"),u=String(o.getUTCDate()).padStart(2,"0");return`${d}-${c}-${u}`}function Jn(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function Xn(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=Jn(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${l(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${l(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${l(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${l(V(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${l(be(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${l(be(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${l(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${l(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${l(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${l(be(e.paid_date))}</p>`:""}
  `}function $t(e){var o;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const s=((o=e.monPayables)==null?void 0:o.invoices)??[],r=s.find(d=>d.invoice_id===e.monSelectedInvoiceId)??s[0]??null;return n.innerHTML=Xn(r),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(d=>{const c=d.closest("tr");if(c){const u=e.monDrawerOpen&&d.dataset.invId===(r==null?void 0:r.invoice_id);c.classList.toggle("is-selected",u)}}),!0}function Ks(e,a,t){var K,q,ie,de,me,Se,ke,je,oa,Dt,Bt,It,Ft,jt;if(a.monLoading&&!a.monOverview){e.innerHTML=Gi();return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(K=e.querySelector("#btn-mon-retry"))==null||K.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,s=a.monPayables;if(!n||!s){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(q=e.querySelector("#btn-mon-reload"))==null||q.addEventListener("click",()=>void t.onReload());return}const r=n.summary,o=s.summary,d=Ut(r.cash_band),c=I(r.liquid_cash_idr),u=I(r.cash_floor_14d_idr),p=I(r.buffer_above_floor_idr),h=I(r.peak_daily_burn_idr),_=I(r.period_cash_in_idr),m=I(r.period_cash_out_idr),g=I(r.period_net_cash_idr),y=I(o.total_open_idr),A=I(o.overdue_idr),x=I(o.due_7d_idr),S=I(o.paid_idr),b=c!==null&&u!==null&&u>0?(c-u)/u*100:null,L=re(b,!0,!0),v=b===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${L}">${l(oe(b,!0))}</span> ${b>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,k=y!==null&&c!==null&&c>0?y/c*100:null,P=A!==null&&y!==null?y>0?A/y*100:0:null,E=x!==null&&y!==null?y>0?x/y*100:0:null,j=u!==null&&c!==null&&c>0?u/c*100:null,T=_!==null&&m!==null&&m>0?_/m*100:null,$=m!==null&&_!==null&&_>0?m/_*100:null,U=g!==null&&_!==null&&_>0?g/_*100:null,D=h!==null&&u!==null&&u>0?h/u*100:null,C=(y??0)+(S??0),R=S!==null?C>0?S/C*100:0:null,O=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],te=[{key:"liquid_cash",title:`Total Kas Likuid (per ${be(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${d.text} (${gt(r.runway_days)})`,badgeClass:d.badgeClass,valueText:V(r.liquid_cash_idr),footHtml:v},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${o.total_open_count} faktur`,valueText:V(o.total_open_idr),footHtml:`${l(oe(k))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${o.overdue_count} faktur`,badgeClass:o.overdue_count>0?"is-danger":"is-ok",valueText:V(o.overdue_idr),footHtml:`${l(oe(P))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${o.due_7d_count} faktur`,badgeClass:o.due_7d_count>0?"is-warn":"",valueText:V(o.due_7d_idr),footHtml:`${l(oe(E))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:V(r.cash_floor_14d_idr),footHtml:`${l(oe(j))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(p??0)>=0?"Aman":"Defisit",badgeClass:(p??0)>=0?"is-ok":"is-danger",valueText:V(r.buffer_above_floor_idr),footHtml:v},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:V(r.period_cash_in_idr),footHtml:`${l(oe(T))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:V(r.period_cash_out_idr),footHtml:`${l(oe($))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(g??0)>=0?"Surplus":"Defisit",badgeClass:(g??0)>=0?"is-ok":"is-warn",valueText:V(r.period_net_cash_idr),footHtml:`${l(oe(U))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:V(r.peak_daily_burn_idr),footHtml:`${l(oe(D))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${o.paid_count} faktur`,badgeClass:"is-ok",valueText:V(o.paid_idr),footHtml:`${l(oe(R))} dari total tagihan`}],Z=Pt(a.kpiSlots,"monitoring",te,O,4),ne=$n("monitoring",te,Z),le=n.units.length>1?n.is_group?'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>':'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>':"",N=n.units.length>1?`${le}<div class="unit-pulse-strip" aria-label="${n.is_group?"Ringkasan likuiditas per unit bisnis":"Ringkasan likuiditas per cabang"}">${n.units.map(X=>{const se=Ut(X.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${l(X.entity_name)}</span>
                  <span class="badge ${se.badgeClass}">${l(se.text)} (${l(gt(X.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${l(V(X.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${l(V(X.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",G=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",w=[{id:"7d",label:"7 Hari",start:Jt(G,-6),end:G},{id:"30d",label:"30 Hari",start:Jt(G,-29),end:G},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(X=>{const se=a.monStartDate===X.start&&a.monEndDate===X.end;return`<button type="button" class="seg-btn" data-date-preset="${X.id}" data-start="${X.start}" data-end="${X.end}" aria-pressed="${se}">${l(X.label)}</button>`}).join(""),F=a.monChartMode==="monthly"?"Tren Saldo Kas Bulanan":a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",W=a.monChartMode==="monthly"?"Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari.":a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",ee=js({mode:a.monChartMode,monthly:n.monthly_series??[],weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:r.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),ae=s.invoices,J=ae.find(X=>X.invoice_id===a.monSelectedInvoiceId)??ae[0]??null,M=ae.length===0?`<div class="state-box">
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
              ${ae.map(X=>{const se=Jn(X.aging_bucket,X.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(J==null?void 0:J.invoice_id)===X.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${l(X.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${l(X.supplier_name)}</span>
                            <span class="row-sub">${l(X.invoice_id)} | ${l(X.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${l(X.entity_name)}</td>
                      <td style="white-space:nowrap;">${l(be(X.due_date))}</td>
                      <td><span class="badge ${se.cls}">${l(se.label)}</span></td>
                      <td class="num">${l(V(X.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${N}

    ${ne}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(F)}</h2>
          <p class="subline">${l(W)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-monthly" aria-pressed="${a.monChartMode==="monthly"}">Bulanan</button>
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${a.monChartMode==="weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${a.monChartMode==="daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${w}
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
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${a.monOpsTab==="ap"}">Utang Usaha (${ae.length})</button>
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
            ${M}`:a.monOpsTab==="ar"?(()=>{const X=a.monArAging;if(!X)return Ue(4,5,"Memuat data umur Piutang Usaha...");const se=X.summary.buckets.map(ce=>`
                  <div class="kv-cell">
                    <span>${l(ce.label)} (${ce.count})</span>
                    <strong>${l(V(ce.amount_idr))}</strong>
                  </div>`).join(""),ve=X.invoices.map(ce=>`
                  <tr>
                    <td><strong>${l(ce.customer_name)}</strong><div class="subline">${l(ce.invoice_id)}</div></td>
                    <td>${l(ce.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(be(ce.due_date))}</td>
                    <td><span class="badge ${ce.days_overdue>30?"is-danger":ce.days_overdue>0?"is-warn":"is-ok"}">${l(ce.aging_label)}</span></td>
                    <td class="num">${l(V(ce.outstanding_idr))}</td>
                  </tr>`).join("");return`
                  <div class="kv-mini" style="margin-bottom:14px;">${se}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${ve||'<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>'}</tbody>
                    </table>
                  </div>`})():(()=>{var Ra;const X=a.monBankRecon,se=a.companyId===a.entityId,ve=!!((Ra=a.session)!=null&&Ra.is_demo),ce=X?`<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${l(V(X.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${X.summary.bank_balance_idr?l(V(X.summary.bank_balance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${X.summary.variance_idr?l(V(X.summary.variance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${X.summary.matched_count} / ${X.summary.unmatched_count}</strong></div>
                     </div>`:"",Ae=!se&&!ve?`<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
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
                     </form>`:`<p class="subline" style="margin-bottom:12px;">${se?"Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank.":"Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`,ye=((X==null?void 0:X.lines)??[]).map($e=>`
                  <tr>
                    <td style="white-space:nowrap;">${l(be($e.txn_date))}</td>
                    <td><span class="badge ${$e.direction==="credit"?"is-ok":"is-warn"}">${$e.direction==="credit"?"Masuk (AR)":"Keluar (AP)"}</span></td>
                    <td><strong>${l($e.reference||"-")}</strong><div class="subline">${l($e.counterparty||"-")}</div></td>
                    <td class="num">${l(V($e.amount_idr))}</td>
                    <td><span class="badge ${$e.match_status==="unmatched"?"is-warn":"is-ok"}">${$e.match_status==="confirmed"?"Terkonfirmasi":$e.match_status==="auto_matched"?`Cocok (${$e.target_ref})`:"Perlu Tinjauan"}</span></td>
                    <td>${!ve&&$e.match_status!=="confirmed"?`<button type="button" class="btn" data-bank-confirm="${l($e.id)}" data-bank-ref="${l($e.target_ref||$e.reference||"MANUAL")}">Konfirmasi</button>`:`<span class="subline">${l($e.matched_by||"-")}</span>`}</td>
                  </tr>`).join("");return`
                  ${ce}
                  ${Ae}
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Tanggal</th><th>Arah</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th><th>Status</th><th>Aksi</th></tr>
                      </thead>
                      <tbody>${ye||'<tr><td colspan="6">Belum ada baris mutasi bank diimpor untuk cakupan ini.</td></tr>'}</tbody>
                    </table>
                  </div>`})()}
    </article>

    ${(()=>{var ce,Ae;const X=((ce=a.monInvoiceDrafts)==null?void 0:ce.drafts)??[];if(X.length===0)return"";const se=((Ae=a.monInvoiceDrafts)==null?void 0:Ae.pending_count)??0,ve=!!(a.session&&a.session.scopes.some(ye=>ye.company_id===a.companyId&&(ye.entity_id===a.entityId||ye.entity_id==="*")&&ye.permissions.includes("approve")));return`
    <article class="card" id="card-wa-ocr-drafts">
      <div class="card-head">
        <div>
          <h2>Antrean Draf Faktur WhatsApp (OCR)</h2>
          <p class="subline">Faktur tempo dari bot WhatsApp yang menunggu persetujuan masuk ke daftar tagihan resmi.</p>
        </div>
        <span class="badge ${se>0?"is-warn":"is-ok"}">${se} menunggu tinjauan</span>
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
            ${X.map(ye=>{const Ra=ye.status==="approved"?'<span class="badge is-ok">Disetujui</span>':ye.status==="rejected"?'<span class="badge is-danger">Ditolak</span>':'<span class="badge is-warn">Menunggu</span>',$e=ye.status==="pending_review"&&ve?`<div style="display:flex; gap:6px; flex-wrap:wrap;">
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
                    <td class="num">${l(V(ye.amount_idr))}</td>
                    <td>${Ra}</td>
                    <td>${$e}</td>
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
        ${Xn(J)}
      </div>
    </aside>
  `,wn({root:e,scopeKey:"monitoring",catalog:te,defaultKeys:O,activeKeys:Z,onChangeSlots:t.onChangeKpiSlots}),(me=e.querySelector("#btn-mon-retry-inline"))==null||me.addEventListener("click",()=>void t.onReload()),(Se=e.querySelector("#btn-cf-monthly"))==null||Se.addEventListener("click",()=>void t.onChartModeChange("monthly")),(ke=e.querySelector("#btn-cf-weekly"))==null||ke.addEventListener("click",()=>void t.onChartModeChange("weekly")),(je=e.querySelector("#btn-cf-daily"))==null||je.addEventListener("click",()=>void t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(X=>{X.addEventListener("click",()=>{t.onSelectChartIdx(Number(X.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(X=>{X.addEventListener("click",()=>{const se=X.dataset.start||"2026-01-01",ve=X.dataset.end||"2026-12-31";t.onDateRangeChange(se,ve)})}),(oa=e.querySelector("#form-date-range"))==null||oa.addEventListener("submit",X=>{var ce,Ae;X.preventDefault();const se=((ce=e.querySelector("#mon-start"))==null?void 0:ce.value)||"2026-01-01",ve=((Ae=e.querySelector("#mon-end"))==null?void 0:Ae.value)||"2026-12-31";if(se>ve){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(se,ve)}),(Dt=e.querySelector("#form-payables-filter"))==null||Dt.addEventListener("submit",X=>{var ce,Ae;X.preventDefault();const se=((ce=e.querySelector("#flt-pay-status"))==null?void 0:ce.value)??"all",ve=((Ae=e.querySelector("#flt-pay-search"))==null?void 0:Ae.value.trim())??"";t.onFilterPayables(se,ve)}),(Bt=e.querySelector("#btn-reset-payables"))==null||Bt.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(X=>{X.addEventListener("click",()=>{const se=X.dataset.invId;se&&t.onSelectInvoice(se)})}),(It=e.querySelector("#btn-close-mon-drawer"))==null||It.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(Ft=e.querySelector("#mon-drawer-backdrop"))==null||Ft.addEventListener("click",()=>t.onCloseInvoiceDrawer()),e.querySelectorAll("[data-wa-draft-approve]").forEach(X=>{X.addEventListener("click",()=>{const se=X.dataset.waDraftApprove;se&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(se,"approve","Disetujui melalui Monitoring Harian.")})}),e.querySelectorAll("[data-wa-draft-reject]").forEach(X=>{X.addEventListener("click",()=>{const se=X.dataset.waDraftReject;se&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(se,"reject","Ditolak oleh operator keuangan.")})}),e.querySelectorAll("[data-mon-ops-tab]").forEach(X=>{X.addEventListener("click",()=>{const se=X.dataset.monOpsTab;se&&t.onSelectMonOpsTab&&t.onSelectMonOpsTab(se)})}),(jt=e.querySelector("#form-bank-import"))==null||jt.addEventListener("submit",X=>{var ce,Ae;X.preventDefault();const se=((ce=e.querySelector("#sel-bank-fmt"))==null?void 0:ce.value)??"auto",ve=((Ae=e.querySelector("#txt-bank-statement"))==null?void 0:Ae.value.trim())??"";ve&&t.onImportBankStatement&&t.onImportBankStatement(ve,se)}),e.querySelectorAll("[data-bank-confirm]").forEach(X=>{X.addEventListener("click",()=>{const se=X.dataset.bankConfirm,ve=X.dataset.bankRef||"MANUAL";se&&t.onConfirmBankMatch&&t.onConfirmBankMatch(se,"confirmed",ve)})}),Ct(e)}function Os(e,a,t){var y,A,x,S,b,L,v;if(a.workLoading&&!a.workspace){e.innerHTML=Ve(4,"Memuat Simulasi What-If dan menyiapkan dasar aktual terbaru.");return}if(a.workError&&!a.workspace){e.innerHTML=`
      <article class="card">
        <div class="state-box" role="alert">
          <p>${l(a.workError)}</p>
          ${t.onReloadWorkspace?'<button type="button" class="btn btn-primary" id="btn-sim-retry">Coba Muat Ulang</button>':""}
        </div>
      </article>
    `,(y=e.querySelector("#btn-sim-retry"))==null||y.addEventListener("click",()=>{var k;(k=t.onReloadWorkspace)==null||k.call(t)});return}const n=a.workspace;if(!n){e.innerHTML=`
      <article class="card">
        <div class="state-box">
          <p>Data dasar periode aktif belum dimuat untuk menjalankan Simulasi What-If.</p>
          ${t.onReloadWorkspace?'<button type="button" class="btn btn-primary" id="btn-sim-retry">Muat Data Dasar</button>':""}
        </div>
      </article>
    `,(A=e.querySelector("#btn-sim-retry"))==null||A.addEventListener("click",()=>{var k;(k=t.onReloadWorkspace)==null||k.call(t)});return}const s=!!((x=a.session)!=null&&x.is_demo),r=a.simLoading||s,o=s?'<div class="feedback-banner is-info" role="status">Mode Demo baca-saja: perhitungan simulasi interaktif memerlukan akun operator.</div>':"",d=n.report.simulation_inputs,c=(d==null?void 0:d.kind)==="portfolio",u=((S=a.draft)==null?void 0:S.simulation)??{},p=(b=d==null?void 0:d.scopes)!=null&&b.length?d.scopes:[a.period],h=String(u.scope??(d==null?void 0:d.default_scope)??p[0]),_=c?(()=>{var $;const k=d,P=String(u.talangan_idr??"0"),E=Number(u.omzet_top_pct??-5),j=Number(u.efisiensi_opex_pct??3),T=Number(u.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${k.recipient?`Penerima talangan: <strong>${l(k.recipient)}</strong> | `:""}
            ${($=k.contributors)!=null&&$.length?`Kontributor omzet utama: <strong>${l(k.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${p.map(U=>`<option value="${l(U)}" ${U===h?"selected":""}>${l(U)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${l(P)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${E}">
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
        `})():(()=>{const k=Number(u.harga_pct??0),P=Number(u.volume_pct??0),E=Number(u.hpp_pct??0),j=Number(u.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${p.map(T=>`<option value="${l(T)}" ${T===h?"selected":""}>${l(T)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${k}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${P}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${E}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${j}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-unit" ${r?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),m=a.simResult;let g='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(m){const k=(m.projection_scopes??[]).map(T=>`<th scope="col" class="num">${l(T)}</th>`).join(""),P=m.rows.some(T=>!!T.status),E=m.rows.map(T=>{const $=Qe(T),U=re(T.delta,!0,$),D=re(T.delta_pct,!0,$),C=T.delta_pct_unit??"%",R=(m.projection_scopes??[]).map((O,te)=>{var Z;return`<td class="num">${l(ue(((Z=T.projections)==null?void 0:Z[te])??null,T.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${l(T.label)}</th>
            <td class="num">${l(ue(T.baseline,T.unit))}</td>
            <td class="num">${l(ue(T.adjusted,T.unit))}</td>
            <td class="num ${U}">${l(ue(T.delta,T.unit,!0))}</td>
            <td class="num ${D}">${l(ue(T.delta_pct??null,C,!0))}</td>
            ${R}
            ${P?`<td><span class="badge ${T.status==="AMAN"?"is-ok":"is-warn"}">${l(T.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let j="";if(m.sensitivity){const T=m.sensitivity;j=`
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
              ${T.harga_pct.map(($,U)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${$>0?`+${$}`:$}%</th>
                    ${(T.net_income_idr[U]??[]).map(D=>`<td class="num">${l(V(D))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(m.portfolio_sensitivity){const T=m.portfolio_sensitivity;j=`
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
              ${T.omzet_top_pct.map(($,U)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${$>0?`+${$}`:$}%</th>
                    ${(T.net_income_idr[U]??[]).map(D=>`<td class="num">${l(V(D))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}g=`
      <div class="table-scroll">
        <table aria-label="${c?"Dampak simulasi portofolio":"Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${l(m.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${k}
              ${P?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${E}</tbody>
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
      ${_}
      ${g}
    </article>
  `,c?(L=e.querySelector("#form-sim-portfolio"))==null||L.addEventListener("submit",k=>{var E,j,T,$,U;if(k.preventDefault(),r)return;const P={scope:((E=e.querySelector("#sim-scope"))==null?void 0:E.value)??h,talangan_idr:(((j=e.querySelector("#sim-talangan"))==null?void 0:j.value)??"0").trim()||"0",omzet_top_pct:Number(((T=e.querySelector("#sim-omzet-top"))==null?void 0:T.value)??0),efisiensi_opex_pct:Number((($=e.querySelector("#sim-eff-opex"))==null?void 0:$.value)??0),lantai_hari:Number(((U=e.querySelector("#sim-lantai"))==null?void 0:U.value)??14)};t.onRunSimulation(P)}):(v=e.querySelector("#form-sim-unit"))==null||v.addEventListener("submit",k=>{var E,j,T,$,U;if(k.preventDefault(),r)return;const P={scope:((E=e.querySelector("#sim-scope"))==null?void 0:E.value)??h,harga_pct:Number(((j=e.querySelector("#sim-harga"))==null?void 0:j.value)??0),volume_pct:Number(((T=e.querySelector("#sim-volume"))==null?void 0:T.value)??0),hpp_pct:Number((($=e.querySelector("#sim-hpp"))==null?void 0:$.value)??0),opex_pct:Number(((U=e.querySelector("#sim-opex"))==null?void 0:U.value)??0)};t.onRunSimulation(P)})}const Qn=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Us=[2025,2026,2027,2028],Xt='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',qs='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',wt={base:"Dasar",upside:"Optimis",downside:"Konservatif"},Ns=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],Hs=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function Gs(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?Ns:Hs}const zs={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},google_sheets_live:{title:"Google Sheets Privat (Live)",desc:"Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account."},local_folder_sync:{title:"Folder Sinkronisasi Lokal",desc:"Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function ge(e){const a=I(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function St(e){const a=I(e);return a===null?"0":String(Math.round(a/1e6))}function Vs(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function aa(e,a){return wt[e]?wt[e]:a||e}function Zn(e,a,t){var y,A,x,S,b,L,v,k,P,E,j,T,$,U,D,C,R,O,te,Z,ne,le,N,G,Q,w,F,W;const n=e.scored_drivers??t,s=new Map((n??[]).map(ee=>[ee.key,ee])),r=(ee,ae)=>{const J=I(ee);return J===null?ae:J},o=a.revenue_growth_pct??((y=s.get("revenue_growth_pct"))==null?void 0:y.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",d=a.variable_cost_ratio??e.drivers.variable_cost_ratio,c=d!=null?(r(d,.4)*100).toFixed(1):"40.0",u=a.cogs_ratio_pct??((A=s.get("cogs_ratio_pct"))==null?void 0:A.value)??e.drivers.cogs_ratio_pct??c,p=a.opex_change_pct??((x=s.get("opex_change_pct"))==null?void 0:x.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",h=r(a.ar_days??e.drivers.ar_days,18),_=r(a.ap_days??e.drivers.ap_days,24),m=String(Math.round(h-_)),g=a.working_capital_days??((S=s.get("working_capital_days"))==null?void 0:S.value)??e.drivers.working_capital_days??m;return[{key:"revenue_growth_pct",label:((b=s.get("revenue_growth_pct"))==null?void 0:b.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(r(o,0)).toFixed(1),min:((L=s.get("revenue_growth_pct"))==null?void 0:L.min)??-30,max:((v=s.get("revenue_growth_pct"))==null?void 0:v.max)??50,step:((k=s.get("revenue_growth_pct"))==null?void 0:k.step)??.5,impact_score:((P=s.get("revenue_growth_pct"))==null?void 0:P.impact_score)??35,rationale:((E=s.get("revenue_growth_pct"))==null?void 0:E.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((j=s.get("cogs_ratio_pct"))==null?void 0:j.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(r(u,40)).toFixed(1),min:((T=s.get("cogs_ratio_pct"))==null?void 0:T.min)??10,max:(($=s.get("cogs_ratio_pct"))==null?void 0:$.max)??85,step:((U=s.get("cogs_ratio_pct"))==null?void 0:U.step)??.5,impact_score:((D=s.get("cogs_ratio_pct"))==null?void 0:D.impact_score)??25,rationale:((C=s.get("cogs_ratio_pct"))==null?void 0:C.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((R=s.get("opex_change_pct"))==null?void 0:R.label)??"Perubahan Beban Operasional",unit:"%",value:Number(r(p,2)).toFixed(1),min:((O=s.get("opex_change_pct"))==null?void 0:O.min)??-20,max:((te=s.get("opex_change_pct"))==null?void 0:te.max)??30,step:((Z=s.get("opex_change_pct"))==null?void 0:Z.step)??.5,impact_score:((ne=s.get("opex_change_pct"))==null?void 0:ne.impact_score)??20,rationale:((le=s.get("opex_change_pct"))==null?void 0:le.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((N=s.get("working_capital_days"))==null?void 0:N.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(r(g,-6))),min:((G=s.get("working_capital_days"))==null?void 0:G.min)??-30,max:((Q=s.get("working_capital_days"))==null?void 0:Q.max)??60,step:((w=s.get("working_capital_days"))==null?void 0:w.step)??1,impact_score:((F=s.get("working_capital_days"))==null?void 0:F.impact_score)??20,rationale:((W=s.get("working_capital_days"))==null?void 0:W.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function Ws(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),s=m=>n.reduce((g,y)=>g+(I(m(y))??0),0).toFixed(2),r=n.some(m=>I(m.budget_revenue_idr)!==null),o=s(m=>m.revenue_idr),d=s(m=>m.net_income_idr),c=r?s(m=>m.budget_revenue_idr):null,u=r?s(m=>m.budget_net_income_idr):null,p=c!==null?((I(o)??0)-(I(c)??0)).toFixed(2):null,h=u!==null?((I(d)??0)-(I(u)??0)).toFixed(2):null,_=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(m=>m.period_id),is_locked_actual:n.length>0&&n.every(m=>m.is_locked_actual),revenue_idr:o,cogs_idr:s(m=>m.cogs_idr),gross_profit_idr:s(m=>m.gross_profit_idr),opex_idr:s(m=>m.opex_idr),ebitda_idr:s(m=>m.ebitda_idr),tax_idr:s(m=>m.tax_idr),net_income_idr:d,ending_cash_idr:(_==null?void 0:_.ending_cash_idr)??"0.00",budget_revenue_idr:c,budget_net_income_idr:u,variance_revenue_idr:p,variance_net_income_idr:h})}return a}function Ys(e,a){var j,T;if(!e.length)return"";const t=720,n=242,s=58,r=16,o=28,d=34,c=t-s-r,u=n-o-d,p=c/e.length,h=e.map($=>(I($.revenue_idr)??0)/1e6),_=e.map($=>(I($.ending_cash_idr)??0)/1e6),m=(I((j=e[e.length-1])==null?void 0:j.cash_floor_14d_idr)??0)/1e6,g=Math.max(...h,..._,m,50)*1.18,y=$=>o+u-Math.max(0,$)/g*u,A=o+u,x=a?0:e.filter($=>$.is_locked_actual).length,S=s+x*p;let b=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;b+=`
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
  `,x>0&&(b+=`<rect x="${s}" y="${o}" width="${(S-s).toFixed(1)}" height="${u}" fill="#F2F4FB" rx="4"/>`,b+=`<text x="${(s+(S-s)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),x<e.length&&(b+=`<rect x="${S.toFixed(1)}" y="${o}" width="${(t-r-S).toFixed(1)}" height="${u}" fill="#F8FAFF" rx="4"/>`,b+=`<text x="${(S+(t-r-S)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const $ of[0,.5,1]){const U=g*$,D=y(U);b+=`<line x1="${s}" y1="${D.toFixed(1)}" x2="${t-r}" y2="${D.toFixed(1)}" stroke="#E4E8F2"/>`,b+=`<text x="${s-8}" y="${(D+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(U)} jt</text>`}x>0&&x<e.length&&(b+=`<line x1="${S.toFixed(1)}" y1="${o}" x2="${S.toFixed(1)}" y2="${A}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const L=s+.5*p,v=s+(e.length-.5)*p,k=_.map(($,U)=>`${U===0?"M":"L"}${(s+(U+.5)*p).toFixed(1)} ${y($).toFixed(1)}`).join(" "),P=`${k} L${v.toFixed(1)} ${A.toFixed(1)} L${L.toFixed(1)} ${A.toFixed(1)} Z`;if(b+=`<path d="${P}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,b+=`<line class="vf-crosshair" x1="${L.toFixed(1)}" y1="${o}" x2="${L.toFixed(1)}" y2="${A}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,m>0){const $=y(m);b+=`<line x1="${s}" y1="${$.toFixed(1)}" x2="${t-r}" y2="${$.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}b+=`<path d="${k}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const E=Math.min(28,p*.54);return e.forEach(($,U)=>{const D=s+(U+.5)*p,C=s+U*p,R=y(h[U]),O=Math.max(3,A-R),te=y(_[U]),Z=!a&&$.is_locked_actual,ne=Qn[($.month_no-1)%12]??$.period_id.slice(5),le=$.period_id.slice(0,4),N=I($.cash_buffer_idr)??0,G=Ma({title:`${ne} ${le}`,badge:Z?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:Z?"ok":"accent",rows:[{label:"Pendapatan",value:V($.revenue_idr),dot:Z?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:V($.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:V($.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:V($.cash_buffer_idr,!0),tone:N>=0?"pos":"neg"}]});b+=`<g class="vf-chart-col" data-chart-slot="${U}" data-cx="${D.toFixed(1)}" data-vf-tip="${G}" tabindex="0">`,b+=`<rect class="vf-hit-zone" x="${C.toFixed(1)}" y="${o}" width="${p.toFixed(1)}" height="${u}" fill="transparent"/>`,b+=`<rect class="vf-chart-bar" x="${(D-E/2).toFixed(1)}" y="${R.toFixed(1)}" width="${E.toFixed(1)}" height="${O.toFixed(1)}" rx="4" fill="url(#${Z?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,b+=`<circle class="vf-dot-halo" cx="${D.toFixed(1)}" cy="${te.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,b+=`<circle class="vf-dot-core" cx="${D.toFixed(1)}" cy="${te.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,b+=`<text x="${D.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${Z?"500":"700"}" fill="#1C1B29">${l(ne)}</text>`,b+="</g>"}),b+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${l(V(((T=e[e.length-1])==null?void 0:T.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${b}</div></div>
  `}function Js(e,a,t){const n=a.summary,s=I(n.annual_revenue_idr),r=I(n.annual_net_income_idr),o=I(n.ending_cash_idr),d=I(n.cash_floor_14d_idr),c=I(n.annual_ebitda_idr),u=I(t.summary.annual_revenue_idr),p=I(t.summary.annual_net_income_idr),h=a.scenario_key==="base",_=!h&&s!==null&&u&&Math.abs(u)>.01?(s-u)/Math.abs(u)*100:null,m=!h&&r!==null&&p&&Math.abs(p)>.01?(r-p)/Math.abs(p)*100:null,g=o!==null&&d!==null&&d>0?(o-d)/d*100:null,y=c!==null&&s&&Math.abs(s)>.01?c/Math.abs(s)*100:null,A=I(n.budget_revenue_idr)??(a.months.some(E=>I(E.budget_revenue_idr)!==null)?a.months.reduce((E,j)=>E+(I(j.budget_revenue_idr)??0),0):null),x=I(n.fvb_revenue_pct)??(s!==null&&A!==null&&Math.abs(A)>.01?(s-A)/Math.abs(A)*100:null),S=Vs(n.cash_status),b=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${aa(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${aa(a.scenario_key,a.scenario_name)})`,L=e.planMode==="forecast"&&x!==null?`Prakiraan vs Anggaran (FvB) <span class="${re(x,!0)}">${l(oe(x,!0))}</span>`:!h&&_!==null?`Selisih vs Skenario Dasar <span class="${re(_,!0)}">${l(oe(_,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,v=!h&&m!==null?`Selisih vs Dasar <span class="${re(m,!0)}">${l(oe(m,!0))}</span>`:`Margin bersih ${l(oe(n.net_margin_pct))}`,k=g===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${re(g,!0)}">${l(oe(g,!0))}</span> ${g>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,P=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:x===null?"Belum Ada Anggaran":x>=0?"Di Atas Target":"Di Bawah Target",badgeCls:x===null?"":x>=0?"is-ok":"is-warn",val:x===null?"n.a.":oe(x,!0),valCls:re(x,!0),foot:x===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:V(n.annual_ebitda_idr),valCls:"",foot:`${l(oe(y))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${l(b)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${l(V(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${L}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${l(oe(n.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${v}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(V(n.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${e.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${S.cls}">${l(S.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${k}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(V(n.ending_cash_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">${l(P.title)}</span>
              <span class="badge kpi-compact-badge ${P.badgeCls}">${l(P.badge)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${P.foot}</div>
          </div>
          <div class="kpi-num kpi-compact-val ${P.valCls}">${l(P.val)}</div>
        </div>
      </div>
    </div>
  `}function Xs(e,a,t,n){const s=e.planMode==="budget",r=e.planMode==="forecast"&&e.planCadence==="quarterly",o=t&&!n&&!r,d=!!e.planCollapsedGroups.rev,c=!!e.planCollapsedGroups.cost;if(r){const b=Ws(a),L=I(a.summary.annual_revenue_idr),v=b.some($=>I($.budget_revenue_idr)!==null)?b.reduce(($,U)=>$+(I(U.budget_revenue_idr)??0),0):null,k=L!==null&&v!==null&&Math.abs(v)>.01?(L-v)/Math.abs(v)*100:null,P=I(a.summary.annual_net_income_idr),E=b.some($=>I($.budget_net_income_idr)!==null)?b.reduce(($,U)=>$+(I(U.budget_net_income_idr)??0),0):null,j=P!==null&&E!==null&&Math.abs(E)>.01?(P-E)/Math.abs(E)*100:null,T=[{label:"Pendapatan Usaha",values:b.map($=>ge($.revenue_idr)),total:ge(a.summary.annual_revenue_idr),fvbPct:k,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:b.map($=>ge($.cogs_idr)),total:ge(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:b.map($=>ge($.gross_profit_idr)),total:ge(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:b.map($=>ge($.opex_idr)),total:ge(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:b.map($=>ge($.ebitda_idr)),total:ge(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:b.map($=>ge($.tax_idr)),total:ge(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:b.map($=>ge($.net_income_idr)),total:ge(a.summary.annual_net_income_idr),fvbPct:j,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:b.map($=>ge($.ending_cash_idr)),total:ge(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${b.map($=>`<th scope="col" class="num ${$.is_locked_actual?"col-locked":"col-edit"}">${$.is_locked_actual?`${Xt} `:""}${l($.label??$.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${T.map($=>`
              <tr class="${$.cls??""}">
                <th scope="row" class="sticky-col">${l($.label)}</th>
                ${$.values.map((U,D)=>{var C;return`<td class="num ${(C=b[D])!=null&&C.is_locked_actual?"col-locked":""}">${l(U)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${l($.total)}</td>
                <td class="num ${re($.fvbPct,!0,$.higherBetter??!0)}">${l(oe($.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const u=a.months,p=!s&&u.some(b=>I(b.budget_revenue_idr)!==null),h=p?u.reduce((b,L)=>b+(I(L.budget_revenue_idr)??0),0):null,_=I(a.summary.annual_revenue_idr),m=_!==null&&h!==null&&Math.abs(h)>.01?(_-h)/Math.abs(h)*100:null,g=p?u.reduce((b,L)=>b+(I(L.budget_net_income_idr)??0),0):null,y=I(a.summary.annual_net_income_idr),A=y!==null&&g!==null&&Math.abs(g)>.01?(y-g)/Math.abs(g)*100:null,x=(b,L,v,k,P,E)=>{const j=u.map(T=>{var R;const $=!s&&T.is_locked_actual,U=(R=e.planDraftOverrides[T.period_id])==null?void 0:R[L],D=U??v(T);return $||!o?`<td class="num ${$?"col-locked":""}">${l(ge(D))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${U!=null?"is-modified":""}"
              value="${l(St(D))}"
              step="1"
              data-plan-period="${l(T.period_id)}"
              data-plan-field="${l(L)}"
              aria-label="${l(`${b} ${T.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${E?"is-child-hidden":""}" data-plan-child="${l(P)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${l(b)}</th>
        ${j}
        <td class="num" style="font-weight:700;">${l(ge(k))}</td>
        ${s?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},S=(b,L,v,k,P,E)=>{const j=E?`<button type="button" class="plan-row-toggle" data-plan-group="${l(E)}" aria-expanded="${!e.planCollapsedGroups[E]}">${qs}<span>${l(b)}</span></button>`:l(b),T=u.map(U=>`<td class="num ${!s&&U.is_locked_actual?"col-locked":""}">${l(ge(L(U)))}</td>`).join(""),$=s?"":`<td class="num ${re(k,!0,!0)}">${l(oe(k,!0))}</td>`;return`
      <tr class="${P}">
        <th scope="row" class="sticky-col">${j}</th>
        ${T}
        <td class="num">${l(ge(v))}</td>
        ${$}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${u.map(b=>{const L=!s&&b.is_locked_actual,v=Qn[(b.month_no-1)%12]??b.period_id.slice(5),k=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${L?"col-locked":"col-edit"}">${L?`${Xt} `:""}${l(v)} '${k}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${s?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${S("Pendapatan Usaha",b=>b.revenue_idr,a.summary.annual_revenue_idr,m,"is-group-row","rev")}
          ${x("Pendapatan Utama Unit","revenue_idr",b=>b.revenue_idr,a.summary.annual_revenue_idr,"rev",d)}
          ${S("HPP dan Beban Operasional",b=>((I(b.cogs_idr)??0)+(I(b.opex_idr)??0)).toFixed(2),((I(a.summary.annual_cogs_idr)??0)+(I(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
          ${x("Harga Pokok Penjualan (HPP)","cogs_idr",b=>b.cogs_idr,a.summary.annual_cogs_idr,"cost",c)}
          ${x("Beban Operasional (OpEx)","opex_idr",b=>b.opex_idr,a.summary.annual_opex_idr,"cost",c)}
          ${S("Laba Kotor",b=>b.gross_profit_idr,a.summary.annual_gross_profit_idr,null,"")}
          ${S("EBITDA",b=>b.ebitda_idr,a.summary.annual_ebitda_idr,null,"")}
          ${S("Estimasi Pajak",b=>b.tax_idr,a.summary.annual_tax_idr,null,"")}
          ${S("Laba Bersih",b=>b.net_income_idr,a.summary.annual_net_income_idr,A,"is-total")}
          ${S("Saldo Kas Akhir",b=>b.ending_cash_idr,a.summary.ending_cash_idr,null,"is-total")}
        </tbody>
      </table>
    </div>
  `}function Qs(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const s=n.zbb_packages??[],r=s.reduce((o,d)=>o+(I(d.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${l(V(r.toFixed(2)))}/bln</span>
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
                  value="${l(St(o.monthly_idr))}"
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
            value="${l(St(n.flexible.fixed_opex_monthly_idr))}"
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
    `:""}function Zs(e,a,t,n){var d;const s=Zn(a,e.planDraftDrivers,(d=e.planData)==null?void 0:d.scored_drivers),r=!t||n||e.planSaving;return`
    ${Qs(e,e.planDraftMethod,r)}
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
  `}function el(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return Ve(4,"Memuat status sumber data aktual...");const s=e.planSourceData,r=(s==null?void 0:s.active_source.source_type)??"dummy_seeded",o=["dummy_seeded","spreadsheet_upload","google_sheets_live","local_folder_sync","accurate_online","mekari_jurnal"],d=e.planUploadPreview,c=e.planErpResult,u=e.planLiveSyncResult,p=(s==null?void 0:s.active_source.metadata)??{},h=s==null?void 0:s.active_source.live_credentials,_=o.map(v=>{const k=zs[v],P=s==null?void 0:s.available_connectors.find(T=>T.source_type===v),E=r===v,j=(P==null?void 0:P.connection_status)==="active"?"Aktif":(P==null?void 0:P.connection_status)==="configured"?"Siap":(P==null?void 0:P.connection_status)==="pending_oauth"?"Perlu Token":E?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${E?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${l(k.title)}</strong>
            <span class="badge ${(P==null?void 0:P.connection_status)==="active"||E?"is-ok":"is-warn"}">${l(j)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${l(k.desc)}</p>
          <button
            type="button"
            class="btn ${E?"btn-primary":""}"
            style="width:100%;"
            data-src-mode="${v}"
            ${!a||n||E?"disabled":""}
          >
            ${E?"Sumber Aktif":"Aktifkan Mode Ini"}
          </button>
        </div>
      `}).join(""),m=!n&&a?`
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
                            ${d.valid_preview.slice(0,6).map(v=>`<tr><td>${l(String(v.local_account_name??v.local_account_code??""))}</td><td>${l(String(v.group_account_code??""))}</td><td class="num">${l(V(String(v.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&d.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${l(d.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",g=(s==null?void 0:s.oauth_connections)??{},y=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${["accurate_online","mekari_jurnal"].map(v=>{const k=g[v],P=v==="accurate_online"?"Accurate Online":"Mekari Jurnal",E=k!=null&&k.connected?`<span class="badge is-ok">${k.mode==="sandbox"?"Sandbox Aktif":"OAuth Aktif"}</span>`:'<span class="badge">Belum Tersambung</span>';return`
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${P}</strong>
                  ${E}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${k!=null&&k.connected?`<button type="button" class="btn btn-primary" data-erp-check="${v}" style="flex:1;">Tarik Neraca Saldo</button>
                         <button type="button" class="btn" data-erp-disconnect="${v}">Putuskan</button>`:`<button type="button" class="btn btn-soft" data-erp-sandbox="${v}" style="flex:1;">Aktifkan Mode Sandbox</button>
                         <button type="button" class="btn" data-erp-check="${v}">Uji Koneksi</button>`}
                </div>
              </div>`}).join("")}
        ${c?`<p class="subline" style="margin-top:8px;"><strong>${l(c.provider??c.source_type)} (${l(c.connection_status)}):</strong> ${l(c.message)}</p>`:""}
      </div>
    `:"",A=s&&s.coa_mappings.length>0?`<div class="plan-source-subbox">
          <h3>Pemetaan COA Aktif (${s.coa_mappings.length} akun)</h3>
          <div class="table-scroll" style="margin-top:6px; max-height:170px; overflow-y:auto;">
            <table>
              <thead><tr><th>Akun Lokal</th><th>Kode GRP</th></tr></thead>
              <tbody>
                ${s.coa_mappings.slice(0,8).map(v=>`<tr><td>${l(v.local_account_code)} ${l(v.local_account_name)}</td><td><strong>${l(v.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"",x=e.planLiveSyncBusy,S=String(p.data_kind??"daily_cash")==="trial_balance"?"trial_balance":"daily_cash",b=!n&&a&&r==="google_sheets_live"?`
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
            <input id="inp-gsheets-url" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." value="${l(String(p.spreadsheet_url??p.spreadsheet_id??""))}" ${x?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-range">Rentang Tab</label>
            <input id="inp-gsheets-range" type="text" placeholder="KasHarian!A1:F500" value="${l(String(p.sheet_range??"KasHarian!A1:F500"))}" ${x?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-kind">Jenis Data</label>
            <select id="inp-gsheets-kind" ${x?"disabled":""}>
              <option value="daily_cash" ${S==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${S==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div class="field">
            <label for="inp-gsheets-sa">JSON Service Account (Opsional, Dienkripsi Fernet)</label>
            <textarea id="inp-gsheets-sa" rows="3" placeholder='{"type":"service_account","client_email":"...","private_key":"..."}' ${x?"disabled":""}></textarea>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${x?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="google_sheets_live" data-live-test="1" ${x?"disabled":""}>Uji Koneksi</button>
            <button type="button" class="btn" data-live-sync="google_sheets_live" data-live-test="0" ${x?"disabled":""}>${x?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${u&&u.source_type==="google_sheets_live"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(u.status)}):</strong> ${l(u.message)}</p>`:""}
      </div>
    `:"",L=!n&&a&&r==="local_folder_sync"?`
      <div class="plan-source-subbox">
        <h3>Konfigurasi Folder Sinkronisasi Lokal</h3>
        <p class="subline" style="margin:0 0 8px;">Arahkan ke subfolder relatif di dalam akar izin server (bawaan state/sync_inbox atau env VERIFAT_ALLOWED_SYNC_ROOTS).</p>
        <form id="form-live-local" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-local-folder">Jalur Folder atau Berkas (.csv / .xlsx)</label>
            <input id="inp-local-folder" type="text" placeholder="bu_01_fnb" value="${l(String(p.folder_path??e.entityId))}" ${x?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-local-kind">Jenis Data</label>
            <select id="inp-local-kind" ${x?"disabled":""}>
              <option value="daily_cash" ${S==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${S==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${x?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="local_folder_sync" data-live-test="1" ${x?"disabled":""}>Uji Jalur</button>
            <button type="button" class="btn" data-live-sync="local_folder_sync" data-live-test="0" ${x?"disabled":""}>${x?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${u&&u.source_type==="local_folder_sync"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(u.status)}):</strong> ${l(u.message)}</p>`:""}
      </div>
    `:"";return`
    ${n?'<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>':""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${_}
      ${b}
      ${L}
      ${m}
      ${y}
      ${A}
    </div>
  `}function Qt(e){const a=e.planSubView==="whatif",t=!a&&e.planMode==="budget",n=!a&&e.planMode==="forecast";return`
    <div class="seg-scroll-rail plan-mode-tabs-rail">
      <div class="seg-group" role="tablist" aria-label="Pilih mode perencanaan">
        <button type="button" role="tab" class="seg-btn" id="tab-plan-budget" data-plan-subview="budget" aria-selected="${t}">Anggaran (Budget)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-forecast" data-plan-subview="forecast" aria-selected="${n}">Prakiraan (Forecast)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-whatif" data-plan-subview="whatif" aria-selected="${a}">Simulasi What-If</button>
      </div>
    </div>
  `}function Zt(e,a){e.querySelectorAll("[data-plan-subview]").forEach(t=>{t.addEventListener("click",()=>{const n=t.dataset.planSubview;n&&a.onSelectSubView(n)})})}function al(e,a,t){var k,P,E,j,T,$,U,D,C,R,O,te,Z,ne,le,N,G,Q,w,F,W,ee,ae,J;if(a.planSubView==="whatif"){const M=((P=(k=a.session)==null?void 0:k.scopes.find(q=>q.company_id===a.companyId&&q.entity_id===a.entityId))==null?void 0:P.entity_name)??a.entityId;e.innerHTML=`
      <div class="tonal-card">
        <div class="plan-top-toolbar">
          ${Qt(a)}
          <div class="plan-top-actions">
            <span class="badge is-sim">Cakupan: ${l(M)} | ${l(a.period)}</span>
            ${t.onReloadWorkspace?'<button type="button" class="btn" id="btn-plan-whatif-reload">Muat Ulang Data</button>':""}
          </div>
        </div>
      </div>
      <div id="plan-whatif-slot"></div>
    `,Zt(e,t),(E=e.querySelector("#btn-plan-whatif-reload"))==null||E.addEventListener("click",()=>{var q;(q=t.onReloadWorkspace)==null||q.call(t)});const K=e.querySelector("#plan-whatif-slot");K&&Os(K,a,t);return}if(a.planLoading&&!a.planData){e.innerHTML=zi();return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(j=e.querySelector("#btn-plan-retry"))==null||j.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,(T=e.querySelector("#btn-plan-reload"))==null||T.addEventListener("click",()=>void t.onReload());return}const s=Fe(a,"edit"),r=Fe(a,"approve"),o=n.is_group,d=a.planMode==="budget",c=n.scenarios.find(M=>M.scenario_key===a.planScenarioKey)??n.scenarios[0],u=n.scenarios.find(M=>M.scenario_key==="base")??c,p=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:Us,h=Array.from({length:12},(M,K)=>{const q=String(K+1).padStart(2,"0");return`${a.planFiscalYear}-${q}`}),_=n.versions.find(M=>M.basis_type==="budget"),m=n.versions.find(M=>M.basis_type==="forecast"),g=d?_?`Anggaran Resmi V${_.version_no} (${aa(_.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:m?`Prakiraan Resmi V${m.version_no} (${aa(m.scenario_key)})`:"Belum Ada Prakiraan Resmi",y=a.planDockTab==="drivers"?Zs(a,c,s,o):el(a,s,r,o),A=Gs(a),x=A.find(M=>M.key===a.planDraftMethod)??A[0],S=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",b=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",L=d?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",v=d?`Menetapkan skenario ${aa(c.scenario_key,c.scenario_name)} dengan metode ${x.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${aa(c.scenario_key,c.scenario_name)} dengan metode ${x.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
    ${a.planError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.planError)}</span></div>`:""}
    ${o?'<div class="feedback-banner is-info">Tampilan Konsolidasi Grup menampilkan agregasi 3 unit bisnis secara baca saja. Pilih salah satu unit bisnis di menu entitas untuk menyunting draf atau menetapkan versi resmi.</div>':""}

    <div class="tonal-card">
      <div class="plan-top-toolbar">
        ${Qt(a)}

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
            ${["base","upside","downside"].map(M=>`<button type="button" class="seg-btn" data-plan-scen="${M}" aria-pressed="${a.planScenarioKey===M}">${l(wt[M])}</button>`).join("")}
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

    ${Js(a,c,u)}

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
              <span class="badge is-accent" id="badge-plan-method-active">${l(x.label)} (Skor ${x.score})</span>
              <span class="badge">${l(g)}</span>
              ${a.planDirty?'<span class="badge is-warn">Belum tersimpan</span>':""}
            </div>
          </div>

          ${!o&&s&&!(a.planMode==="forecast"&&a.planCadence==="quarterly")?`<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${d?"Metode Anggaran":"Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${A.map(M=>`<option value="${l(M.key)}" ${M.key===x.key?"selected":""}>${l(M.label)} (Skor ${M.score}${M.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${S?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${l(b)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${l(x.summary)}</p>
                </div>`:""}

          ${Xs(a,c,s,o)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${l(aa(c.scenario_key,c.scenario_name))}</span>
          </div>
          ${Ys(c.months,d)}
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
        <div id="plan-dock-body">${y}</div>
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
      <p class="subline" style="margin-bottom:12px;">${l(v)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${a.planFiscalYear}</span><strong>${l(V(c.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${l(V(c.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${l(oe(c.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${l(V(c.summary.ending_cash_idr))}</strong></div>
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
  `,Zt(e,t),($=e.querySelector("#sel-plan-year"))==null||$.addEventListener("change",M=>{const K=Number(M.target.value);K&&t.onSelectFiscalYear(K)}),(U=e.querySelector("#sel-plan-cutoff"))==null||U.addEventListener("change",M=>{const K=M.target.value;K&&t.onSelectCutoff(K)}),e.querySelectorAll("[data-plan-cadence]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planCadence;K&&K!==a.planCadence&&t.onSelectCadence(K)})}),e.querySelectorAll("[data-plan-scen]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planScen;K&&t.onSelectScenario(K)})}),(D=e.querySelector("#btn-toggle-plan-dock"))==null||D.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(C=e.querySelector("#btn-close-plan-dock"))==null||C.addEventListener("click",()=>{t.onToggleDock(!1)}),(R=e.querySelector("#plan-dock-backdrop"))==null||R.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.dockTab;K&&t.onSelectDockTab(K)})}),e.querySelectorAll("[data-plan-group]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planGroup;K&&t.onToggleGroup(K)})}),e.querySelectorAll("[data-plan-drv]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.planDrv;K&&(e.querySelectorAll(`[data-plan-drv="${K}"]`).forEach(q=>{q!==M&&(q.value=M.value)}),t.onChangeDriver(K,M.value))})}),e.querySelectorAll("[data-plan-period]").forEach(M=>{M.addEventListener("change",()=>{const K=M.dataset.planPeriod,q=M.dataset.planField;K&&q&&t.onChangeCellOverride(K,q,M.value)})}),(O=e.querySelector("#sel-plan-method"))==null||O.addEventListener("change",M=>{const K=M.target.value;K&&t.onSelectMethod(K)}),(te=e.querySelector("#btn-apply-plan-method"))==null||te.addEventListener("click",()=>{var q,ie;const M=((q=e.querySelector("#sel-plan-method"))==null?void 0:q.value)??a.planDraftMethod,K=(ie=a.planDraftMethodConfig)==null?void 0:ie.incremental;t.onAutoFill(M,(K==null?void 0:K.revenue_uplift_pct)??"5.00",(K==null?void 0:K.opex_inflation_pct)??"2.00")}),(Z=e.querySelector("#btn-open-method-params"))==null||Z.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(M=>{M.addEventListener("input",()=>{var ie;const K=M.dataset.zbbAmt;if(!K)return;t.onChangeZbbPackage(K,"monthly_idr",M.value);const q=e.querySelector("#zbb-total-live");q&&((ie=a.planDraftMethodConfig)!=null&&ie.zbb_total_monthly_idr)&&(q.textContent=`${V(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.zbbJust;K&&t.onChangeZbbPackage(K,"justification",M.value)})}),e.querySelectorAll("[data-flex-field]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.flexField;K&&t.onChangeFlexibleConfig(K,M.value)})}),e.querySelectorAll("[data-inc-field]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.incField;K&&t.onChangeIncrementalConfig(K,M.value)})}),(ne=e.querySelector("#btn-plan-save"))==null||ne.addEventListener("click",()=>void t.onSaveScenario()),(le=e.querySelector("#btn-save-plan-drivers"))==null||le.addEventListener("click",()=>void t.onSaveScenario()),(N=e.querySelector("#btn-open-plan-commit"))==null||N.addEventListener("click",()=>t.onToggleCommitModal(!0)),(G=e.querySelector("#btn-close-plan-commit"))==null||G.addEventListener("click",()=>t.onToggleCommitModal(!1)),(Q=e.querySelector("#btn-cancel-plan-commit"))==null||Q.addEventListener("click",()=>t.onToggleCommitModal(!1)),(w=e.querySelector("#plan-commit-backdrop"))==null||w.addEventListener("click",()=>t.onToggleCommitModal(!1)),(F=e.querySelector("#form-plan-commit"))==null||F.addEventListener("submit",M=>{var ie;M.preventDefault();const K=((ie=e.querySelector("#inp-commit-note"))==null?void 0:ie.value.trim())??"",q=d?"budget":"forecast";t.onCommitVersion(q,K)}),e.querySelectorAll("[data-src-mode]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.srcMode;K&&t.onUpdateSourceMode(K)})}),(W=e.querySelector("#form-live-gsheets"))==null||W.addEventListener("submit",M=>{var me,Se,ke,je;M.preventDefault();const K=((me=e.querySelector("#inp-gsheets-url"))==null?void 0:me.value.trim())??"",q=((Se=e.querySelector("#inp-gsheets-range"))==null?void 0:Se.value.trim())||"KasHarian!A1:F500",ie=((ke=e.querySelector("#inp-gsheets-kind"))==null?void 0:ke.value)||"daily_cash",de=((je=e.querySelector("#inp-gsheets-sa"))==null?void 0:je.value.trim())||null;t.onUpdateSourceMode("google_sheets_live",{metadata:{spreadsheet_url:K,sheet_range:q,data_kind:ie},service_account_json:de})}),(ee=e.querySelector("#form-live-local"))==null||ee.addEventListener("submit",M=>{var ie,de;M.preventDefault();const K=((ie=e.querySelector("#inp-local-folder"))==null?void 0:ie.value.trim())??"",q=((de=e.querySelector("#inp-local-kind"))==null?void 0:de.value)||"daily_cash";t.onUpdateSourceMode("local_folder_sync",{metadata:{folder_path:K,data_kind:q}})}),e.querySelectorAll("[data-live-sync]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.liveSync,q=M.dataset.liveTest==="1";K&&t.onTriggerLiveSync&&t.onTriggerLiveSync(K,q)})}),(ae=e.querySelector("#form-plan-upload"))==null||ae.addEventListener("submit",M=>{var Se,ke;M.preventDefault();const K=e.querySelector("#inp-upload-file"),q=((Se=e.querySelector("#inp-upload-format"))==null?void 0:Se.value)??"auto",ie=(ke=K==null?void 0:K.files)==null?void 0:ke[0];if(!ie){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,q,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const de=/\.xlsx?$/i.test(ie.name),me=new FileReader;me.onload=()=>{if(de){const je=String(me.result??""),oa=je.includes(",")?je.split(",")[1]:je;t.onUploadPreview(ie.name,q,a.planCutoffPeriod,null,oa)}else t.onUploadPreview(ie.name,q,a.planCutoffPeriod,String(me.result??""),null)},de?me.readAsDataURL(ie):me.readAsText(ie)}),(J=e.querySelector("#btn-commit-upload"))==null||J.addEventListener("click",M=>{const K=M.currentTarget.dataset.batchId;K&&t.onCommitUpload(K)}),e.querySelectorAll("[data-erp-check]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpCheck;K&&t.onSyncErp(K)})}),e.querySelectorAll("[data-erp-sandbox]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpSandbox;K&&t.onConnectErpSandbox&&t.onConnectErpSandbox(K)})}),e.querySelectorAll("[data-erp-disconnect]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpDisconnect;K&&t.onDisconnectErpOAuth&&t.onDisconnectErpOAuth(K)})}),Ct(e)}const tl=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Pajak",label:"5. Laporan Pajak"},{key:"Proyeksi_Kas",label:"6. Proyeksi Kas"}],en={Tinggi:0,Sedang:1,Pantau:2},nl={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function fe(e,a){return e.sections.find(t=>t.key===a)}function pe(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function Te(e,a){for(const t of a){const n=pe(e,t);if(n)return n}}function Mt(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function Da(e){const a=I(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function Xa(e,a){var n,s,r,o,d,c,u;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(p=>p.kind==="total"||p.kind==="delta"))return a.profit_flow;const t=fe(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((s=pe(t,"GRP-4100"))==null?void 0:s.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:Da((r=pe(t,"GRP-5100"))==null?void 0:r.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:Da((o=pe(t,"GRP-5900"))==null?void 0:o.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:Da((d=pe(t,"GRP-6100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:Da((c=pe(t,"GRP-7100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((u=pe(t,"GRP-NI"))==null?void 0:u.value)??null,kind:"total"}]}function wa(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function ot(e){var s;if(!e)return null;const a=I(e.bva_pct);if(a!==null)return a;const t=I(wa(e)),n=I((s=e.fof_series)==null?void 0:s[0]);if(t!==null&&n!==null){const r=t-n;if(Math.abs(r)>.01)return n/Math.abs(r)*100}return null}function he(e,a,t,n="IDR",s){const r=s&&"overrideVal"in s?s.overrideVal:(t==null?void 0:t.value)??null,o=(t==null?void 0:t.unit)??n,d=s&&"overridePct"in s?s.overridePct:(t==null?void 0:t.bva_pct)??null,c=(t==null?void 0:t.bva_pct_unit)??(o==="%"?"pp":"%"),u=Qe(t),p=re(d,!0,u),h=(s==null?void 0:s.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:s==null?void 0:s.shortTitle,valueText:ue(r,o),badgeText:s==null?void 0:s.badgeText,badgeClass:s==null?void 0:s.badgeClass,footHtml:`${l(h)} <span class="${p}">${l(oe(d,!0,c))}</span>`}}function il(e,a){return`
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
  `}function sl(e,a,t){var c,u,p,h,_;const n=(m,g)=>{m.some(y=>y.key===g.key)||m.push(g)};if(e==="Ringkasan"){const m=fe(a,"Laba_Rugi"),g=fe(a,"Arus_Kas"),y=fe(a,"Neraca"),A=fe(a,"Pajak"),x=(c=a.comparison)==null?void 0:c.neraca_3p,S=Te(m,["GRP-NM","GRP-NPM"]),b=S!=null&&S.value&&S.value!=="n.a."?`Margin ${oe(S.value)}`:void 0,L=[];n(L,he("GRP-4100","Pendapatan Usaha",pe(m,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(L,he("GRP-NI","Laba Bersih",pe(m,"GRP-NI"),"IDR",{badgeText:b,badgeClass:"is-ok"})),n(L,he("CF-END","Kas Akhir",pe(g,"CF-END"),"IDR",{badgeText:"Likuid"})),n(L,he("BS-TA","Total Aset",pe(y,"BS-TA"),"IDR",{badgeText:"Neraca"}));const v=[["GRP-GP","Laba Kotor",pe(m,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",pe(m,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",pe(m,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",S,"%"],["CF-CFO","Arus Kas Operasi (CFO)",pe(g,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",Te(y,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",Te(y,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",pe(A,"TX-TTC"),"IDR"]];for(const[k,P,E,j]of v)if(E)n(L,he(k,P,E,j));else if(x&&(k==="BS-TL"||k==="BS-TE")){const T=k==="BS-TL"?"GRP-2000":"GRP-3000",$=x.rows[T];$&&$.length>0&&n(L,he(k,P,void 0,"IDR",{overrideVal:$[$.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:L}}if(e==="Laba_Rugi"){const m=fe(a,"Laba_Rugi"),g=Te(m,["GRP-NM","GRP-NPM"]),y=(g==null?void 0:g.key)??"GRP-NM",A=[];for(const x of(m==null?void 0:m.rows)??[]){const S=x.key==="GRP-4100",b=x.key==="GRP-4100"?"Pendapatan Usaha":x.key==="GRP-EBIT"?"Laba Usaha (EBIT)":x.key==="GRP-NI"?"Laba Bersih":x.key==="GRP-NM"||x.key==="GRP-NPM"?"Margin Laba Bersih":x.label;n(A,he(x.key,b,x,x.unit,{badgeText:S?"Utama":void 0,badgeClass:S?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",y],catalog:A}}if(e==="Arus_Kas"){const m=fe(a,"Arus_Kas"),g=[];for(const y of(m==null?void 0:m.rows)??[]){const A=y.key==="CF-CFO"?"Arus Kas Operasi (CFO)":y.key==="CF-CFI"?"Arus Kas Investasi (CFI)":y.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":y.key==="CF-END"?"Saldo Kas Akhir":y.label;n(g,he(y.key,A,y,y.unit,{badgeText:y.key==="CF-CFO"?"Operasi":void 0,badgeClass:y.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:g}}if(e==="Neraca"){const m=fe(a,"Neraca"),g=(u=a.comparison)==null?void 0:u.neraca_3p,y=I((p=pe(m,"BS-TA"))==null?void 0:p.value),A=I((h=pe(m,"BS-TLE"))==null?void 0:h.value),x=y!==null&&A!==null?y-A:null,S=x!==null&&Math.abs(x)<.01,b=x!==null&&y!==null&&Math.abs(y)>.01?x/Math.abs(y)*100:null,L=[];n(L,he("BS-TA","Total Aset",pe(m,"BS-TA"),"IDR",{badgeText:S?"Seimbang":"Perlu Cek",badgeClass:S?"is-ok":"is-warn"})),n(L,he("BS-TLE","Total Liabilitas dan Ekuitas",pe(m,"BS-TLE"),"IDR"));const v=Te(m,["BS-TE","GRP-3000"]);let k="";if(v)k=v.key,n(L,he(v.key,"Total Ekuitas",v,v.unit));else if((_=g==null?void 0:g.rows["GRP-3000"])!=null&&_.length){k="GRP-3000";const E=g.rows["GRP-3000"];n(L,he("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:E[E.length-1],overridePct:null}))}n(L,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:V(x),badgeText:S?"Cocok":"Selisih",badgeClass:S?"is-ok":"is-warn",footHtml:`${l(oe(b))} dari total aset`});for(const E of(m==null?void 0:m.rows)??[]){const j=Ya(E.key,m,g==null?void 0:g.row_labels);n(L,he(E.key,j,E,E.unit))}if(g)for(const[E,j]of Object.entries(g.rows)){if(E==="GRP-1000"||E==="GRP-2300"||E==="BS-TA"||E==="BS-TLE"||E==="GRP-1110"&&L.some(R=>R.key==="BS-CASH"))continue;const T=Ya(E,m,g.row_labels),$=j.length>0?j[j.length-1]:null,U=j.length>1?I(j[j.length-2]):null,D=I($),C=D!==null&&U!==null&&Math.abs(U)>.01?(D-U)/Math.abs(U)*100:null;n(L,he(E,T,void 0,"IDR",{overrideVal:$,overridePct:C,pctPrefix:"Periode"}))}return{defaultKeys:k?["BS-TA","BS-TLE",k,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:L}}if(e==="Proyeksi_Kas"){const m=fe(a,"Proyeksi_Kas"),g=Te(m,["CP-END","CP-CLOSE"])??(m==null?void 0:m.rows.find(E=>/akhir|close|end/i.test(E.key)||/akhir/i.test(E.label))),y=Te(m,["CP-FLR","CP-FLOOR"])??(m==null?void 0:m.rows.find(E=>/floor|flr|lantai|aman/i.test(E.key)||/lantai|batas aman/i.test(E.label))),A=Te(m,["CP-BUF"])??(m==null?void 0:m.rows.find(E=>/buf|penyangga|selisih/i.test(E.key)||/penyangga|selisih/i.test(E.label))),x=wa(g),S=wa(y),b=wa(A),L=I(b)!==null&&I(S)!==null&&(I(S)??0)>0?(I(b)??0)/(I(S)??1)*100:null,v=(I(b)??0)>=0,k=[],P=[];g&&(P.push(g.key),n(k,he(g.key,"Proyeksi Kas Akhir (Bulan +1)",g,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:v?"Aman":"Waspada",badgeClass:v?"is-ok":"is-warn",overrideVal:x,overridePct:ot(g),pctPrefix:"FoF"}))),y&&(P.push(y.key),n(k,he(y.key,"Batas Aman Kas 14 Hari",y,"IDR",{overrideVal:S,overridePct:ot(y),pctPrefix:"FoF"}))),A&&(P.push(A.key),n(k,he(A.key,"Selisih dari Batas Aman",A,"IDR",{overrideVal:b,overridePct:L,pctPrefix:v?"Di atas batas aman":"Di bawah batas aman"})));for(const E of(m==null?void 0:m.rows)??[]){const j=E.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(k,he(E.key,j,E,E.unit,{overrideVal:wa(E),overridePct:ot(E),pctPrefix:"FoF"})),P.length<4&&!P.includes(E.key)&&P.push(E.key)}return{defaultKeys:P,catalog:k}}const s=fe(a,"Pajak"),r=[],o=[],d=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const m of(s==null?void 0:s.rows)??[]){const g=m.key==="TX-TTC"?"Total Kontribusi Pajak":m.key==="TX-PPH"?"Estimasi PPh Badan":m.key==="TX-PPN-NET"?"PPN Neto":m.label;n(r,he(m.key,g,m,m.unit,{badgeText:m.key==="TX-TTC"?"Estimasi Internal":m.filing_status??void 0}))}for(const m of d)r.some(g=>g.key===m)&&o.push(m);for(const m of r)o.length<4&&!o.includes(m.key)&&o.push(m.key);return{defaultKeys:o,catalog:r}}function ei(e,a,t,n){const{defaultKeys:s,catalog:r}=sl(a,t,n),o=Math.min(4,r.length),d=Pt(e.kpiSlots,a,r,s,o),c=new Map(r.map(p=>[p.key,p])),u=d.map(p=>c.get(p)).filter(p=>!!p);return{catalog:r,defaultKeys:s,activeKeys:d,items:u}}function ll(e){const a=e.row_type??e.kind??"unit";return{row_key:e.row_key??e.key??e.entity_id??e.label,label:e.label,row_type:a,revenue_idr:e.revenue_idr!==void 0?e.revenue_idr:e.revenue??null,revenue_share_pct:e.revenue_share_pct??null,net_income_idr:e.net_income_idr!==void 0?e.net_income_idr:e.net_income??null,net_margin_pct:e.net_margin_pct??null,ending_cash_idr:e.ending_cash_idr!==void 0?e.ending_cash_idr:e.ending_cash??null}}function ai(e){var m,g,y,A,x;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix.map(ll);const a=fe(e,"Ringkasan_Grup"),t=fe(e,"Laba_Rugi"),n=fe(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const s=new Map;let r=null;for(const S of a.rows){const b=I(S.value);if(/eliminasi/i.test(S.key)||/eliminasi/i.test(S.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(S.key)||/pendapatan/i.test(S.label))&&(r=b!==null?-Math.abs(b):null);continue}if(/consolidated|konsolidasi|total/i.test(S.key))continue;const v=((m=S.label.split(/\s*[-:|]\s*/)[0])==null?void 0:m.trim())||S.label,k=s.get(v)??{label:v,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(S.key)||/pendapatan/i.test(S.label)?k.rev=b:/laba|net|ni/i.test(S.key)||/laba bersih/i.test(S.label)?k.ni=b:(/kas|cash/i.test(S.key)||/kas akhir/i.test(S.label))&&(k.cash=b),s.set(v,k)}const o=Array.from(s.values());if(o.length===0)return[];const d=o.reduce((S,b)=>S+(b.rev??0),0),c=I((g=pe(t,"GRP-4100"))==null?void 0:g.value)??I((y=pe(a,"consolidated_revenue"))==null?void 0:y.value)??d+(r??0),u=I((A=pe(t,"GRP-NI"))==null?void 0:A.value)??o.reduce((S,b)=>S+(b.ni??0),0),p=I((x=pe(n,"CF-END"))==null?void 0:x.value)??o.reduce((S,b)=>S+(b.cash??0),0),h=d>0?d:c>0?c:null,_=o.map((S,b)=>({row_key:`unit_${b+1}`,label:S.label,row_type:"unit",revenue_idr:S.rev!==null?S.rev.toFixed(2):null,revenue_share_pct:S.rev!==null&&h?(S.rev/h*100).toFixed(2):null,net_income_idr:S.ni!==null?S.ni.toFixed(2):null,net_margin_pct:S.ni!==null&&S.rev&&Math.abs(S.rev)>.01?(S.ni/S.rev*100).toFixed(2):null,ending_cash_idr:S.cash!==null?S.cash.toFixed(2):null}));return _.push({row_key:"eliminations",label:"Eliminasi Antarunit",row_type:"elimination",revenue_idr:r!==null?r.toFixed(2):"0.00",revenue_share_pct:null,net_income_idr:"0.00",net_margin_pct:null,ending_cash_idr:"0.00"}),_.push({row_key:"total_consolidated",label:"Total Konsolidasi",row_type:"total",revenue_idr:c.toFixed(2),revenue_share_pct:"100.00",net_income_idr:u.toFixed(2),net_margin_pct:Math.abs(c)>.01?(u/c*100).toFixed(2):null,ending_cash_idr:p.toFixed(2)}),_}function ti(e,a=!1,t=!0){const n=a?'class="print-table"':"",s=t?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",r=t?"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.":"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh cabang di bawah unit ini.",o=t?"Konsolidasi Grup":"Sub-Konsolidasi Unit",d=t?"Matriks Kontribusi Unit dan Eliminasi":"Matriks Kontribusi Cabang Unit Bisnis",c=t?"Unit / Pos":"Cabang / Pos",u=e.map(h=>{const _=h.row_type==="total"?"is-total":"",m=h.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(oe(h.revenue_share_pct))}</td>`,g=h.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(oe(h.net_margin_pct))}</td>`;return`
        <tr class="${_}">
          <th scope="row" class="${a?"":"sticky-col"}">${l(h.label)}</th>
          <td class="num">${l(V(h.revenue_idr))}</td>
          ${m}
          <td class="num">${l(V(h.net_income_idr))}</td>
          ${g}
          <td class="num">${l(V(h.ending_cash_idr))}</td>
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
      <tbody>${u}</tbody>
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
  `}function Ze(e,a,t){const n=Mt(e,t),s=new Map(((a==null?void 0:a.rows)??[]).map(r=>[r.key,r]));return n.length===0?`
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
  `}function ni(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Pajak","Proyeksi_Kas"],n=[];for(const s of t){const r=fe(a,s),o=new Map(((r==null?void 0:r.rows)??[]).map(d=>[d.key,d]));for(const d of Mt(e,s)){const c=o.get(d.evidence),u=c?`${c.label}: ${ue(c.value,c.unit)}`:d.evidence||"Rujukan belum dipilih";n.push({sectionKey:s,item:d,evidenceText:u})}}return n.sort((s,r)=>(en[s.item.priority]??9)-(en[r.item.priority]??9)),n.slice(0,3)}function an(e,a,t){const n=ni(e,a),s=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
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
                  <span class="badge">${l(nl[r])}</span>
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
  `}function ya(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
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
            ${e.rows.map(s=>{var d;const r=((d=s.fof_series)==null?void 0:d[0])??null,o=re(r,!0,Qe(s));return`
                  <tr>
                    <th scope="row" class="sticky-col">${l(s.label)}</th>
                    ${n.map((c,u)=>{var p;return`<td class="num">${l(ue(((p=s.series)==null?void 0:p[u])??null,s.unit))}</td>`}).join("")}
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
          ${e.rows.map(n=>{const s=Qe(n),r=re(n.delta,!0,s),o=re(n.bva_pct,!0,s),d=re(n.yoy_pct,!0,s),c=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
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
  `}const rl=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],ol=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],dl=new Set(["CF-CFO","CF-NET","CF-END"]),cl=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function ul(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=rl[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function pl(e){const a=I(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function ml(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function dt(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const s=(n=a.comparison)==null?void 0:n.neraca_3p;if(s&&s.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${s.labels.map(r=>`<th class="num">${l(r)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(s.rows).map(([r,o])=>`<tr class="${r==="GRP-1000"||r==="GRP-2000"||r==="GRP-3000"||r==="GRP-2300"||r==="BS-TA"||r==="BS-TLE"?"is-total":""}"><th>${l(Ya(r,e,s.row_labels))}</th>${o.map(d=>`<td class="num ${d===null?"val-na":""}">${l(V(d))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const s=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${s.map(r=>`<th class="num">${l(ul(r))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(r=>{const o=ml(r),d=cl.has(r.key)?"is-total":"",c=s.map((u,p)=>{var _;const h=((_=r.series)==null?void 0:_[p])??null;if(r.unit==="IDR"){const m=pl(h);return`<td class="num ${h===null?"val-na":""}">${l(m)}</td>`}return`<td class="num ${h===null?"val-na":""}">${l(ue(h,r.unit))}</td>`}).join("");return`<tr class="${d}"><td>${l(o)}</td>${c}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const s=new Map(e.rows.map(d=>[d.key,d])),r=ol.map(d=>s.get(d)).filter(d=>!!d);return`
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
          ${(r.length>0?r:e.rows).map(d=>{const c=d.bva_pct_unit??(d.unit==="%"?"pp":"%"),u=re(d.bva_pct??null,!0,Qe(d));return`<tr class="${dl.has(d.key)?"is-total":""}"><td>${l(d.label)}</td><td class="num">${l(ue(d.value,d.unit))}</td><td class="num">${l(ue(d.budget??null,d.unit))}</td><td class="num ${u}">${l(oe(d.bva_pct??null,!0,c))}</td></tr>`}).join("")}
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
        ${e.rows.map(s=>{const r=s.bva_pct_unit??(s.unit==="%"?"pp":"%"),o=re(s.bva_pct??null,!0,Qe(s));return`<tr><td>${l(s.label)}</td><td class="num">${l(ue(s.value,s.unit))}</td><td class="num">${l(ue(s.budget??null,s.unit))}</td><td class="num ${o}">${l(oe(s.bva_pct??null,!0,r))}</td>${t?`<td>${s.filing_status?l(s.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function bl(e,a,t,n,s="all"){var _;const r=ze(e),o=a.period_progress,d=n?`Laporan Resmi Direksi (Versi ${n.version})`:o!=null&&o.is_open?`Pratinjau Sementara (${o.mode} s.d. ${be(o.as_of)})`:`Pratinjau Laporan Resmi (Revisi ${((_=e.workspace)==null?void 0:_.revision)??0})`,c=`${(r==null?void 0:r.entity_name)??e.entityId} | ${Pa(e.period,e.cycle)} | Siklus ${sa(e.cycle)}`,u=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Pajak",title:"5. Laporan Pajak",key:"Pajak"},{chapter:"Proyeksi_Kas",title:"6. Proyeksi Kas",key:"Proyeksi_Kas"}],p=!!(r!=null&&r.is_group);return(s==="chapter"?u.filter(m=>m.chapter===e.repChapter):u).map(m=>{var k,P,E;const g=ei(e,m.chapter,a,p),y=g.items.length>0?il(g.items[0],g.items.slice(1)):"";if(m.key==="Ringkasan"){const j=!!(a.has_children&&!p),T=ni(t,a),$=p||j?ai(a):[],U=p?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",D=Xa(a,n),C=(k=a.comparison)==null?void 0:k.trend_series,R=p||j?$.length>0?`<h3 class="print-section-title">${l(U)}</h3>${ti($,!0,p)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${Ja(D,e.repWaterfallIdx,!0)}
              </div>
              ${C?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(C.title_suffix)})</h3>${ba(C,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${p?"is-compact-chapter":""}" data-print-chapter="${m.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(m.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${y}
              ${R}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${p?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${T.length?`<ul>${T.map(O=>`<li><strong>${l(O.item.topic)}:</strong> ${l(O.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${T.length?`<ul>${T.map(O=>`<li><strong>${l(O.item.pic_target)}:</strong> ${l(O.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const A=fe(a,m.key),x=Mt(t,m.key);let S="";if(m.key==="Laba_Rugi"){const j=Xa(a,n),T=(P=a.comparison)==null?void 0:P.trend_series;S=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${Ja(j,e.repWaterfallIdx,!0)}
            </div>
            ${T?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(T.title_suffix)})</h3>${ba(T,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(m.key==="Arus_Kas"){const j=(E=a.comparison)==null?void 0:E.trend_series;j&&(S=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${l(j.title_suffix)})</h3>${ba(j,e.repTrendIdx,"cfo",!0)}</div>`)}else if(m.key==="Proyeksi_Kas"){const j=(A==null?void 0:A.period_ids)??[],T=Te(A,["CP-END","CP-CLOSE"]),$=Te(A,["CP-FLR","CP-FLOOR"]);S=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${Yn(j,(T==null?void 0:T.series)??[],($==null?void 0:$.series)??[],!0)}</div>`}const b=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${x.length?`<ul>${x.map(j=>`<li><strong>${l(j.topic)}:</strong> ${l(j.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${x.length?`<ul>${x.map(j=>`<li><strong>${l(j.pic_target)}:</strong> ${l(j.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(m.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${m.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(m.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${y}
              <div class="print-projection-body">
                <div class="print-projection-table">${dt(A,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${S}</div>
                  <div class="print-projection-findings">${b}</div>
                </div>
              </div>
            </div>
          </section>
        `;const L=S.trim().length>0,v=m.key==="Neraca"||m.key==="Pajak";return L?`
          <section class="print-chapter" data-print-chapter="${m.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(m.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${y}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${dt(A,a)}
                  ${b}
                </div>
                <div class="print-col-side">
                  ${S}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${v?"is-compact-chapter":""}" data-print-chapter="${m.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${l(m.title)}</h2><div class="print-meta">${l(c)}</div></div>
              <div class="print-meta">${l(d)}</div>
            </div>
            ${y}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${dt(A,a)}</div>
              <div class="print-col-side">${b}</div>
            </div>
          </div>
        </section>
      `}).join("")}function gl(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const s=e.repSelectedPubId?e.repPublication:null;if(!(s?s.pdf:e.pdfPref))return t.innerHTML="",!1;const o=s?s.report:n.report,d=s?s.draft:e.draft;return t.innerHTML=bl(e,o,d,s,a),!0}function fl(e,a,t){var j,T,$,U,D,C,R,O,te,Z,ne,le,N;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML=Ni();return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const s=a.repSelectedPubId?a.repPublication:null,r=s?s.report:n.report,o=s?s.draft:a.draft,d=ze(a),c=!!(d!=null&&d.is_group),u=!!(r.has_children&&!c),p=r.reporting_scope==="pnl_cash_only",h=Fe(a,"publish"),_=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(G=>G.revision===n.revision&&G.pdf===a.pdfPref&&G.ready))??null,m=s?void 0:r.period_progress,g=!!(m!=null&&m.is_open),y=(j=n.report.period_progress)!=null&&j.publish_blocked?n.report.period_progress.message||"Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.":n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":_?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",A=s?s.pdf:a.pdfPref,x=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(G=>`<button type="button" class="seg-btn" data-pub-id="${l(G.id)}" aria-pressed="${a.repSelectedPubId===G.id}">Versi ${G.version}${G.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),S=tl.map(G=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${G.key}" aria-selected="${a.repChapter===G.key}">${l(G.label)}</button>`).join(""),b=s!=null&&s.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${s.version} diterbitkan pada ${l(be(s.verified_at))}.</div>`:"",L=g&&m?(()=>{const G=Math.min(100,Math.max(0,Math.round((Number(m.progress_ratio)||0)*100)));return`
            <div class="open-period-banner" id="reporting-open-period-banner" role="status">
              <div class="open-period-banner-main">
                <div class="open-period-banner-title">
                  <span class="badge is-warn">Pratinjau Sementara (${l(m.mode)})</span>
                  <span>Laporan Berjalan s.d. ${l(be(m.as_of))}</span>
                </div>
                <p class="open-period-banner-sub">${l(m.message||"Periode berjalan belum tutup buku. Penerbitan versi resmi dikunci hingga akhir periode.")}</p>
              </div>
              <div class="open-period-progress" aria-label="Progres hari periode berjalan">
                <div class="open-period-progress-meta">
                  <span>${l(m.mode)} Berjalan</span>
                  <span>${m.elapsed_days}/${m.total_days} hari (${G}%)</span>
                </div>
                <div class="open-period-bar">
                  <div class="open-period-bar-fill" style="width:${G}%;"></div>
                </div>
              </div>
            </div>
          `})():"",v=A?"":`<div class="feedback-banner is-warn">
        ${s&&!s.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let k="",P=null;if(a.repPubLoading)k=qi();else if(a.repPubError)k=`<div class="state-box" role="alert"><p>${l(a.repPubError)}</p></div>`;else{const G=ei(a,a.repChapter,r,c);P={scopeKey:a.repChapter,catalog:G.catalog,defaultKeys:G.defaultKeys,activeKeys:G.activeKeys};const Q=$n(a.repChapter,G.catalog,G.activeKeys);if(a.repChapter==="Ringkasan")if(c||u){const w=ai(r);k=`
          ${Q}
          ${w.length>0?ti(w,!1,c):""}
          ${an(o,r,c)}
        `}else{const w=Xa(r,s),F=(T=r.comparison)==null?void 0:T.trend_series;k=`
          ${Q}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${Ja(w,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${l((F==null?void 0:F.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${ba(F,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${an(o,r,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const w=fe(r,"Laba_Rugi"),F=Xa(r,s),W=($=r.comparison)==null?void 0:$.trend_series;k=`
        ${Q}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${Ja(F,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${l((W==null?void 0:W.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${ba(W,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${ya(w)}
        </article>

        ${Ze(o,w,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const w=fe(r,"Arus_Kas"),F=(U=r.comparison)==null?void 0:U.trend_series;k=`
        ${Q}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${l((F==null?void 0:F.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${ba(F,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${ya(w)}
        </article>

        ${Ze(o,w,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const w=fe(r,"Neraca"),F=(D=r.comparison)==null?void 0:D.neraca_3p,W=!!(F&&F.labels.length>0),ee=W&&a.repNeracaView==="posisi",ae=ee&&F?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${F.labels.map(J=>`<th scope="col" class="num">${l(J)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(F.rows).map(([J,M])=>`
                      <tr class="${J==="GRP-1000"||J==="GRP-2000"||J==="GRP-3000"||J==="GRP-2300"||J==="BS-TA"||J==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${l(Ya(J,w,F.row_labels))}</th>
                        ${M.map(K=>`<td class="num ${K===null?"val-na":""}">${l(V(K))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:ya(w);k=p?`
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
          ${Ze(o,w,"Neraca")}
        `:`
        ${Q}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${ee?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${W?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${ae}
        </article>

        ${Ze(o,w,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const w=fe(r,"Proyeksi_Kas"),F=(w==null?void 0:w.period_ids)??[],W=Te(w,["CP-END","CP-CLOSE"])??(w==null?void 0:w.rows.find(ae=>/akhir|close|end/i.test(ae.key)||/akhir/i.test(ae.label))),ee=Te(w,["CP-FLR","CP-FLOOR"])??(w==null?void 0:w.rows.find(ae=>/floor|flr|lantai|aman/i.test(ae.key)||/lantai|batas aman/i.test(ae.label)));k=`
        ${Q}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${Yn(F,(W==null?void 0:W.series)??[],(ee==null?void 0:ee.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${ya(w)}
        </article>

        ${Ze(o,w,"Proyeksi_Kas")}
      `}else{const w=fe(r,"Pajak"),F=((w==null?void 0:w.rows)??[]).filter(W=>W.key.startsWith("PAID-"));k=p?`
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
          ${Ze(o,w,"Pajak")}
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
          ${ya(w)}
          ${F.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${F.length} jenis pajak).</p>`:""}
        </article>

        ${Ze(o,w,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${x}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${h?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${y?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${A?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${A?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${A?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${A?"":"disabled"}>Cetak Paket 6 Bab</button>
          ${s?'<button type="button" class="btn no-print" id="btn-export-xlsx">Unduh Excel (.xlsx)</button>':""}
          ${h&&s?'<button type="button" class="btn no-print" id="btn-rep-wa-toggle">Ringkasan WA</button>':""}
        </div>
      </div>
      ${h&&y?`<p class="subline" style="margin-top:8px;">${l(y)}</p>`:""}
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
    ${v}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${S}
      </div>
    </nav>

    ${k}
    ${jn(a)}
  `,P&&wn({root:e,scopeKey:P.scopeKey,catalog:P.catalog,defaultKeys:P.defaultKeys,activeKeys:P.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(G=>{G.addEventListener("click",()=>{const Q=G.dataset.pubId||null;t.onSelectPublication(Q)})}),e.querySelectorAll("[data-rep-ch]").forEach(G=>{G.addEventListener("click",()=>{const Q=G.dataset.repCh;Q&&t.onSelectChapter(Q)})}),e.querySelectorAll("[data-neraca-view]").forEach(G=>{G.addEventListener("click",()=>{const Q=G.dataset.neracaView;Q&&t.onSelectNeracaView(Q)})}),e.querySelectorAll("[data-print-orient]").forEach(G=>{G.addEventListener("click",()=>{const Q=G.dataset.printOrient;Q&&A&&t.onSelectPrintOrientation(Q)})});const E=e.querySelector('[data-rep-ch][aria-selected="true"]');E&&typeof E.scrollIntoView=="function"&&E.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(G=>{G.addEventListener("click",()=>{t.onSelectTrendIdx(Number(G.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(G=>{G.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(G.dataset.wfIdx??0))})}),(C=e.querySelector("#btn-publish-report"))==null||C.addEventListener("click",()=>{_&&t.onPublish(_.id)}),(R=e.querySelector("#btn-print-chapter"))==null||R.addEventListener("click",()=>{A&&t.onTriggerPrint("chapter")}),(O=e.querySelector("#btn-print-all"))==null||O.addEventListener("click",()=>{A&&t.onTriggerPrint("all")}),(te=e.querySelector("#btn-rep-wa-toggle"))==null||te.addEventListener("click",()=>{var G;(G=t.onToggleWaPanel)==null||G.call(t)}),(Z=e.querySelector("#chk-rep-wa-approved"))==null||Z.addEventListener("change",G=>{var Q;(Q=t.onToggleWaApproved)==null||Q.call(t,G.currentTarget.checked)}),(ne=e.querySelector("#btn-rep-wa-preview"))==null||ne.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!0)}),(le=e.querySelector("#btn-rep-wa-send"))==null||le.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!1)}),(N=e.querySelector("#btn-export-xlsx"))==null||N.addEventListener("click",()=>{s&&t.onDownloadXlsx&&t.onDownloadXlsx(s.id,s.version)}),at(e,t.onOpenDrilldown,t.onCloseDrilldown),Ct(e)}const ii=[{key:"revenue",label:"Pendapatan Bersih"},{key:"ebitda",label:"EBITDA"},{key:"ebit",label:"Laba Usaha"},{key:"ocf",label:"Arus Kas Operasi"}],vl=[{label:"Laba Rugi",items:[{key:"gross_profit",label:"Laba Kotor"},{key:"cogs",label:"Harga Pokok Penjualan"},{key:"opex",label:"Beban Operasional"},{key:"net_income",label:"Laba Bersih"}]},{label:"Arus Kas",items:[{key:"cash",label:"Kas & Setara Kas"},{key:"fcf",label:"Arus Kas Bebas"}]},{label:"Neraca",items:[{key:"total_assets",label:"Total Aset"},{key:"ar",label:"Piutang Usaha (AR)"},{key:"inventory",label:"Persediaan"},{key:"ap",label:"Utang Usaha (AP)"},{key:"total_liabilities",label:"Total Liabilitas"},{key:"total_equity",label:"Total Ekuitas"}]}],yl=new Set(ii.map(e=>e.key)),si={revenue:"GRP-4100",gross_profit:"GRP-GP",cogs:"GRP-5100",opex:"GRP-6100",ebitda:"GRP-EBITDA",ebit:"GRP-EBIT",net_income:"GRP-NI",ocf:"CF-CFO",fcf:"CF-FCF",cash:"GRP-1110",total_assets:"GRP-1000",ar:"GRP-1120",inventory:"GRP-1130",ap:"GRP-2110",total_liabilities:"GRP-2000",total_equity:"GRP-3000"},tn=["#141D2E","#5266EB","#3E8E7E","#8B95C9","#C27803","#64748B"],hl="#94A3B8";let za=null,nn=!1;function kl(){if(nn||typeof window>"u"||typeof window.matchMedia!="function")return;nn=!0;const e=()=>{za==null||za()},a=window.matchMedia("(max-width: 640px)"),t=window.matchMedia("(max-width: 767px)");a.addEventListener("change",e),t.addEventListener("change",e)}function li(){return typeof window<"u"&&window.innerWidth<=640}function _l(){return typeof window<"u"&&window.innerWidth<=767}function Ta(e,a){return e.is_elimination?hl:tn[a%tn.length]}function xt(e){const a=Math.abs(e),t=e<0?"-":"";return a>=1e12?`${t}${(a/1e12).toFixed(1).replace(".",",")}T`:a>=1e9?`${t}${(a/1e9).toFixed(2).replace(".",",")}M`:a>=1e6?`${t}${Math.round(a/1e6)}jt`:a>=1e3?`${t}${Math.round(a/1e3)}rb`:`${t}${Math.round(a)}`}function Le(e,a=!1){const t=I(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":V(t,a)}function we(e,a=!0){const t=I(e);return t===null?"n.a.":oe(t,a)}function ri(e,a,t){return a||t>6?e.replace(" 2026","").replace(" 2025","").replace(" 2024","").replace(" 26","").replace(" 25",""):e}function oi(e,a,t,n=!1){const s=I(e.totals_idr[a]),r=a>0?I(e.totals_idr[a-1]):null;let o="n.a.",d="val-na";if(s!==null&&r!==null&&Math.abs(r)>=.005){const g=(s-r)/Math.abs(r)*100;o=oe(g,!0),d=re(g,!0,e.higher_better??!0)}const c=e.segments.reduce((g,y)=>{const A=I(y.values_idr[a]);return g+(A===null?0:Math.abs(A))},0),u=e.segments.some(g=>{const y=I(g.values_idr[a]);return y!==null&&y<0}),p=e.segments.map((g,y)=>{const A=I(g.values_idr[a]),x=A===null?'<span class="val-na">n.a.</span>':l(Le(A)),S=s===null||u?c:s,b=A!==null&&Math.abs(S)>=.005?Math.round(Math.abs(A)/Math.abs(S)*100):null,L=b!==null&&A!==null?` (${A<0?"-":""}${b}%)`:"";return`
        <div class="trends-tap-chip">
          <div class="trends-tap-chip-name">
            <span class="trends-legend-swatch" style="background:${Ta(g,y)};"></span>
            <span>${l(g.label)}</span>
          </div>
          <div class="trends-tap-chip-val tabular">
            ${x}
            <span class="trends-tap-share">${l(L)}</span>
          </div>
        </div>
      `}).join(""),h=u&&t==="pct"?'<p class="trends-inline-note">Persentase dihitung terhadap total nilai absolut karena terdapat angka negatif atau eliminasi.</p>':"",_=s===null?'Total <strong class="val-na">n.a.</strong> (Konsolidasi tertahan) | <span class="val-na">n.a.</span> dibanding periode lalu':`Total <strong>${l(Le(s))}</strong> | <span class="${d}">${l(o)}</span> dibanding periode lalu`;return`
    <div class="trends-tap-head">
      <span>${n?"Menyorot bulan:":"Bulan dipilih:"} <strong>${l(e.period_labels[a]??e.period_id)}</strong></span>
      <span class="tabular">${_}</span>
    </div>
    <div class="trends-tap-chips">${p}</div>
    ${h}
  `}function sn(e,a,t,n,s=!1){const r=e.querySelector("#trends-tap-strip");r&&(r.innerHTML=oi(a,t,n,s))}function $l(e,a,t){const n=I(e.totals_idr[a]),s=e.segments.reduce((c,u)=>{const p=I(u.values_idr[a]);return c+(p===null?0:Math.abs(p))},0),r=e.segments.some(c=>{const u=I(c.values_idr[a]);return u!==null&&u<0}),o=`
    <div class="trends-tap-strip" id="trends-tap-strip" aria-live="polite">
      ${oi(e,a,t,!1)}
    </div>
  `,d=e.segments.map((c,u)=>{const p=I(c.values_idr[a]),h=n===null||r?s:n,_=p!==null&&Math.abs(h)>=.005?`${p<0?"-":""}${Math.round(Math.abs(p)/Math.abs(h)*100)}%`:"n.a.";return`<span class="trends-legend-item"><i class="trends-legend-swatch" style="background:${Ta(c,u)};"></i><strong>${l(c.label)}</strong> <span class="tabular">(${l(_)})</span></span>`}).join("");return{stripHtml:o,legendHtml:d}}function wl(e,a,t){var U;const n=e.period_labels.length,s=li(),r=s&&n>6;if(n===0)return{svgHtml:'<div class="state-box"><p>Belum ada data bulan untuk grafik ini.</p></div>',needsSwipe:!1,hasNegGlobal:!1};const o=r?580:s?350:620,d=s?236:268,c=s?44:54,u=14,p=26,h=34,_=o-c-u,m=d-p-h;let g=0,y=0,A=!1;for(let D=0;D<n;D++){let C=0,R=0;const O=e.segments.reduce((te,Z)=>te+Math.abs(I(Z.values_idr[D])??0),0);for(const te of e.segments){const Z=I(te.values_idr[D])??0;Z<0&&(A=!0);const ne=t==="pct"?O>=.005?Math.abs(Z)/O*100:0:Z;ne>=0?C+=ne:R+=ne}C>g&&(g=C),R<y&&(y=R)}t==="pct"?(g=100,y=0):(g<=0&&y===0&&(g=100),g=g>0?g*1.15:0,y=y<0?y*1.18:0);const x=Math.max(1,g-y),S=D=>p+(g-D)/x*m,b=S(0),L=_/n,v=Math.min(s?36:48,Math.max(18,L*.56)),k=s?10.5:10,P=n>8?9:10;let E="";for(let D=0;D<=4;D++){const C=g-x*D/4,R=S(C),O=t==="pct"?`${Math.round(C)}%`:xt(C);E+=`<line x1="${c}" y1="${R.toFixed(1)}" x2="${o-u}" y2="${R.toFixed(1)}" stroke="#E4E8F2" stroke-width="1"/><text x="${c-7}" y="${(R+3.5).toFixed(1)}" font-size="${k}" fill="#5B5876" text-anchor="end">${l(O)}</text>`}E+=`<line x1="${c}" y1="${b.toFixed(1)}" x2="${o-u}" y2="${b.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;let j="";for(let D=0;D<n;D++){const C=c+L*D+L/2,R=C-v/2,O=I(e.totals_idr[D]),te=e.segments.reduce((ae,J)=>{const M=I(J.values_idr[D]);return ae+(M===null?0:Math.abs(M))},0);let Z=0,ne=0,le="";for(let ae=0;ae<e.segments.length;ae++){const J=e.segments[ae],M=I(J.values_idr[D])??0,K=t==="pct"?te>=.005?Math.abs(M)/te*100:0:M;if(Math.abs(K)<1e-4)continue;let q,ie;K>=0?(ie=S(Z),Z+=K,q=S(Z)):(q=S(ne),ne+=K,ie=S(ne));const de=Math.max(1.5,ie-q),me=ae===e.segments.length-1&&K>=0?3:0;le+=`<rect x="${R.toFixed(1)}" y="${q.toFixed(1)}" width="${v.toFixed(1)}" height="${de.toFixed(1)}" rx="${me}" fill="${Ta(J,ae)}"/>`}const N=S(Z),G=t==="pct"?te>=.005?`${Math.round(Math.abs(I((U=e.segments[0])==null?void 0:U.values_idr[D])??0)/te*100)}%`:"n.a.":O===null?"n.a.":xt(O),Q=D===a,w=ri(e.period_labels[D]??"",s,n),F=Math.max(13,N-6),W=Math.min(p-8,N-12),ee=Math.max(b,S(ne))+4;j+=`<g class="trends-bar-col" data-trends-col="${D}" role="button" tabindex="0" aria-label="Pilih bulan ${l(e.period_labels[D])}, total ${l(O===null?"n.a.":Le(O))}"><rect x="${(c+L*D).toFixed(1)}" y="${p-12}" width="${L.toFixed(1)}" height="${m+38}" fill="transparent"/>`+(Q?`<rect x="${(R-4).toFixed(1)}" y="${W.toFixed(1)}" width="${(v+8).toFixed(1)}" height="${Math.max(16,ee-W).toFixed(1)}" rx="8" fill="rgba(82,102,235,0.08)" stroke="rgba(82,102,235,0.34)" stroke-dasharray="3,2"/>`:"")+le+`<text x="${C.toFixed(1)}" y="${F.toFixed(1)}" font-size="${P}" font-weight="700" fill="${Q?"#5266EB":"#1C1B29"}" text-anchor="middle">${l(G)}</text><text x="${C.toFixed(1)}" y="${d-10}" font-size="${k}" font-weight="${Q?"700":"500"}" fill="${Q?"#141D2E":"#5B5876"}" text-anchor="middle">${l(w)}</text></g>`}return{svgHtml:`<svg class="trends-chart-svg" id="trends-mix-svg" ${r?'style="min-width:580px;"':""} viewBox="0 0 ${o} ${d}" role="img" aria-label="Grafik rincian ${l(e.metric_label)} per ${l(e.segment_type_label)}">${E}${j}</svg>`,needsSwipe:r,hasNegGlobal:A}}function Sl(e){const a=e.bridge,t=I(a.start_idr)??0,n=I(a.end_idr)??0,s=si[e.metric],r=[{label:`Awal: ${a.start_label}`,short:a.start_label,type:"base",y0:Math.min(0,t),y1:Math.max(0,t),val:t,detail:`Posisi awal ${a.start_label} pada cakupan ${e.entity_name}.`,entityId:e.entity_id,accountKey:s}];let o=t;for(const d of a.factors){const c=I(d.delta_idr)??0,u=o+c;r.push({label:d.label,short:d.label,type:c>=0?"pos":"neg",y0:Math.min(o,u),y1:Math.max(o,u),val:c,detail:d.detail||`Kontribusi ${d.label} terhadap perubahan nilai.`,entityId:d.entity_id||e.entity_id,accountKey:d.drilldown_account_key||s}),o=u}return r.push({label:`Akhir: ${a.end_label}`,short:a.end_label,type:"end",y0:Math.min(0,n),y1:Math.max(0,n),val:n,detail:`Posisi akhir ${a.end_label} pada cakupan ${e.entity_name}.`,entityId:e.entity_id,accountKey:s}),r}function xl(e,a){const t=e.bridge;if(!t.available)return{html:`<div class="state-box trends-unavail-box" role="status"><p>${l(t.unavailable_reason||"Rincian penyebab perubahan belum tersedia untuk cakupan dan pembanding ini.")}</p></div>`,nodes:[]};const n=e.higher_better??!0,s=$=>n?$>=0:$<=0,r=Sl(e),o=li();if(o&&a.trendsMobBridgeView==="list"){const $=Math.max(Math.abs(I(t.start_idr)??0),Math.abs(I(t.end_idr)??0),1),U=Math.max(...t.factors.map(C=>Math.abs(I(C.delta_idr)??0)),1);return{html:`<div class="trends-mob-bridge-list">${r.map((C,R)=>{const O=C.type==="base"||C.type==="end",te=s(C.val),Z=Math.max(10,Math.min(100,Math.round(Math.abs(C.val)/(O?$:U)*100))),ne=C.type==="base"?"#475569":C.type==="end"?"#5266EB":te?"#0F6B43":"#B42318",le=O?"":te?"is-versus vs-pos":"is-versus vs-neg",N=Le(C.val,!O);return`
          <button type="button" class="trends-mob-bridge-row${C.type==="base"?" is-base":C.type==="end"?" is-end":""}" data-trends-bridge-idx="${R}">
            <div class="trends-mob-bridge-top">
              <strong>${l(C.label)}</strong>
              <span class="tabular ${le}" style="font-weight:700;">${l(N)}</span>
            </div>
            <div class="trends-mob-bridge-track">
              <div class="trends-mob-bridge-fill" style="width:${Z}%; background:${ne};"></div>
            </div>
            <div class="trends-mob-bridge-detail">${l(C.detail)}</div>
          </button>
        `}).join("")}</div>`,nodes:r}}const d=500,c=268,u=16,p=16,h=32,_=44,m=d-u-p,g=c-h-_,y=Math.min(0,...r.map($=>$.y0)),A=Math.max(0,...r.map($=>$.y1)),x=A>0?A*1.16:1,S=y<0?y*1.18:0,b=Math.max(1,x-S),L=$=>h+(x-$)/b*g,v=L(0),k=m/r.length,P=Math.min(54,Math.max(24,k*.62));let E=`<line x1="${u}" y1="${v.toFixed(1)}" x2="${d-p}" y2="${v.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;r.forEach(($,U)=>{const D=u+k*U+k/2,C=D-P/2,R=L($.y1),O=L($.y0),te=Math.max(4,O-R),Z=s($.val),ne=$.type==="base"?"#475569":$.type==="end"?"#5266EB":Z?"#0F6B43":"#B42318";if(U<r.length-1){const w=($.type==="base",$.val>=0?$.y1:$.y0),F=L(w),W=u+k*(U+1)+k/2-P/2;E+=`<line x1="${(C+P).toFixed(1)}" y1="${F.toFixed(1)}" x2="${W.toFixed(1)}" y2="${F.toFixed(1)}" stroke="#94A3B8" stroke-dasharray="3,2" stroke-width="1"/>`}const le=$.type==="base"||$.type==="end",N=`${!le&&$.val>0?"+":""}${xt($.val)}`,G=le?"#141D2E":Z?"#0F6B43":"#B42318",Q=$.short.length>11?`${$.short.slice(0,10)}.`:$.short;E+=`<g class="trends-bridge-bar" data-trends-bridge-idx="${U}" role="button" tabindex="0" aria-label="${l($.label)} ${l(Le($.val,!le))}"><rect x="${C.toFixed(1)}" y="${R.toFixed(1)}" width="${P.toFixed(1)}" height="${te.toFixed(1)}" rx="4" fill="${ne}"/><text x="${D.toFixed(1)}" y="${Math.max(14,R-7).toFixed(1)}" font-size="10" font-weight="700" fill="${G}" text-anchor="middle">${l(N)}</text><text x="${D.toFixed(1)}" y="${c-16}" font-size="9.5" font-weight="${$.type==="end"?"700":"500"}" fill="${$.type==="end"?"#141D2E":"#5B5876"}" text-anchor="middle">${l(Q)}</text></g>`});const j=`<svg class="trends-chart-svg" id="trends-bridge-svg"${o?' style="min-width:480px;"':""} viewBox="0 0 ${d} ${c}" role="img" aria-label="Grafik penyebab perubahan kinerja">${E}</svg>`;return{html:o?`<div class="trends-swipe-cue">Geser grafik ke samping untuk melihat seluruh penyebab perubahan.</div><div class="trends-chart-scroll-x">${j}</div>`:j,nodes:r}}function El(e,a,t){const s=_l()&&a.trendsMobSuppView==="cards",r=Math.max(0,e.period_labels.length-1),o=Math.min(Math.max(0,t),r),d=e.higher_better??!0,c=e.segments.length>1;if(s){const g=e.segments.map((S,b)=>{const L=S.values_idr[o]??null,v=re(S.prior_change_pct,!0,d),k=re(S.yoy_change_pct,!0,d),P=re(S.span_change_pct,!0,d);return`
          <button type="button" class="trends-mob-seg-card" data-trends-seg-idx="${b}" data-trends-period-idx="${o}">
            <div class="trends-mob-seg-top">
              <span class="trends-mob-seg-name">
                <span class="trends-legend-swatch" style="background:${Ta(S,b)};"></span>
                <span>${l(S.label)}</span>
              </span>
              <span class="trends-mob-seg-val tabular${L===null?" val-na":""}">${l(Le(L))}</span>
            </div>
            <div class="trends-mob-seg-metrics">
              <div class="trends-mob-seg-m">
                <small>Beban Usaha (%)</small>
                <strong class="tabular ${S.overhead_ratio_pct===null?"val-na":""}">${l(we(S.overhead_ratio_pct,!1))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>Periode Lalu</small>
                <strong class="tabular ${v}">${l(we(S.prior_change_pct,!0))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>YoY</small>
                <strong class="tabular ${k}">${l(we(S.yoy_change_pct,!0))}</strong>
              </div>
            </div>
            <div class="trends-mob-seg-foot">
              <span>${l(S.tag||e.segment_type_label)} | Perubahan rentang: <strong class="tabular ${P}">${l(we(S.span_change_pct,!0))}</strong></span>
              <span>Rincian</span>
            </div>
          </button>
        `}).join(""),y=e.totals_row,A=y.values_idr[o]??null,x=c?`
      <div class="trends-mob-seg-card is-total">
        <div class="trends-mob-seg-top">
          <span class="trends-mob-seg-name"><span>${l(y.label)}</span></span>
          <span class="trends-mob-seg-val tabular${A===null?" val-na":""}">${l(Le(A))}</span>
        </div>
        <div class="trends-mob-seg-metrics">
          <div class="trends-mob-seg-m">
            <small>Beban Usaha (%)</small>
            <strong class="tabular ${y.overhead_ratio_pct===null?"val-na":""}">${l(we(y.overhead_ratio_pct,!1))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>Periode Lalu</small>
            <strong class="tabular ${re(y.prior_change_pct,!0,d)}">${l(we(y.prior_change_pct,!0))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>YoY</small>
            <strong class="tabular ${re(y.yoy_change_pct,!0,d)}">${l(we(y.yoy_change_pct,!0))}</strong>
          </div>
        </div>
        <div class="trends-mob-seg-foot">
          <span>Perubahan rentang: <strong class="tabular ${re(y.span_change_pct,!0,d)}">${l(we(y.span_change_pct,!0))}</strong></span>
          <span class="tabular">${A===null?"n.a.":"Porsi 100%"}</span>
        </div>
      </div>
    `:"";return`<div class="trends-mob-seg-cards">${g}${x}</div>`}const u=e.period_labels.map((g,y)=>`<th scope="col" class="num${y===r?" col-focus":""}">${l(ri(g,!1,e.period_labels.length))}</th>`).join(""),p=e.segments.map((g,y)=>{const A=e.period_labels.map((x,S)=>{const b=g.values_idr[S]??null;return`<td class="num is-clickable-cell${S===r?" col-focus":""}${b===null?" val-na":""}" data-trends-seg-idx="${y}" data-trends-period-idx="${S}" role="button" tabindex="0" title="${l(`Klik untuk membuka rincian jurnal periode ${x}`)}">${l(Le(b))}</td>`}).join("");return`
        <tr class="is-clickable" data-trends-seg-idx="${y}" data-trends-period-idx="${o}" role="button" tabindex="0">
          <th scope="row" class="trends-sticky-col">
            <div class="trends-row-seg">
              <span class="trends-legend-swatch" style="background:${Ta(g,y)};"></span>
              <span>${l(g.label)}</span>
              ${g.tag?`<span class="trends-row-tag">${l(g.tag)}</span>`:""}
            </div>
          </th>
          ${A}
          <td class="num ${g.overhead_ratio_pct===null?"val-na":""}">${l(we(g.overhead_ratio_pct,!1))}</td>
          <td class="num ${re(g.prior_change_pct,!0,d)}">${l(we(g.prior_change_pct,!0))}</td>
          <td class="num ${re(g.yoy_change_pct,!0,d)}">${l(we(g.yoy_change_pct,!0))}</td>
          <td class="num ${re(g.span_change_pct,!0,d)}">${l(we(g.span_change_pct,!0))}</td>
        </tr>
      `}).join(""),h=e.totals_row,_=e.period_labels.map((g,y)=>{const A=h.values_idr[y]??null;return`<td class="num${y===r?" col-focus":""}${A===null?" val-na":""}">${l(Le(A))}</td>`}).join(""),m=c?`<tr class="is-total">
        <th scope="row" class="trends-sticky-col">${l(h.label)}</th>
        ${_}
        <td class="num ${h.overhead_ratio_pct===null?"val-na":""}">${l(we(h.overhead_ratio_pct,!1))}</td>
        <td class="num ${re(h.prior_change_pct,!0,d)}">${l(we(h.prior_change_pct,!0))}</td>
        <td class="num ${re(h.yoy_change_pct,!0,d)}">${l(we(h.yoy_change_pct,!0))}</td>
        <td class="num ${re(h.span_change_pct,!0,d)}">${l(we(h.span_change_pct,!0))}</td>
      </tr>`:"";return`
    <div class="table-scroll">
      <table class="trends-fin-table" aria-label="Rincian kinerja per ${l(e.segment_type_label)}">
        <thead>
          <tr>
            <th scope="col" class="trends-sticky-col">${l(e.segment_type_label)}</th>
            ${u}
            <th scope="col" class="num">Beban Usaha (%)</th>
            <th scope="col" class="num">Periode Lalu</th>
            <th scope="col" class="num">YoY</th>
            <th scope="col" class="num">Perubahan Rentang</th>
          </tr>
        </thead>
        <tbody>
          ${p}
          ${m}
        </tbody>
      </table>
    </div>
  `}function di(e){const a=e.trendsDrawerMeta,t=e.trendsDrilldownData;let n='<p class="subline">Pilih baris tabel atau batang grafik untuk melihat rincian jurnal sumber.</p>';if(e.trendsDrilldownLoading)n=Ve(5,"Memuat rincian jurnal sumber...");else if(t){const s=t.variance_bridge.map(o=>`
        <div class="trends-drawer-stat">
          <small>${l(o.label)}</small>
          <strong class="tabular">${l(V(o.amount_idr))}</strong>
        </div>`).join(""),r=t.lines.map(o=>`
        <tr>
          <td style="white-space:nowrap;">${l(be(o.txn_date))}</td>
          <td>
            <strong>${l(o.doc_ref)}</strong>
            <div class="subline" style="margin:2px 0 0; font-size:0.74rem;">${l(o.counterparty)} | ${l(o.description)}</div>
          </td>
          <td class="num">${l(V(o.amount_idr))}</td>
        </tr>`).join("");n=`
      <div class="trends-tieout-banner ${t.summary.reconciled?"is-ok":"is-warn"}">
        <span>${t.summary.reconciled?"Rekonsiliasi Sumber Cocok (Rp 0)":`Selisih Rekonsiliasi: ${l(V(t.summary.reconciliation_diff_idr))}`}</span>
        <span class="tabular">${l(t.account_key)}</span>
      </div>
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Aktual Buku Besar</small><strong class="tabular">${l(V(t.summary.ledger_actual_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Anggaran</small><strong class="tabular">${l(V(t.summary.budget_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Selisih (BvA)</small><strong class="tabular ${re(t.summary.variance_idr,!0,!0)}">${l(V(t.summary.variance_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Jumlah Jurnal</small><strong class="tabular">${t.summary.line_count} baris</strong></div>
      </div>
      ${a!=null&&a.detail?`<p class="subline" style="margin:0 0 12px;">${l(a.detail)}</p>`:""}
      ${s?`<h4 class="trends-drawer-subhead">Rincian Selisih Akun</h4><div class="trends-drawer-meta">${s}</div>`:""}
      <div class="table-scroll">
        <table class="trends-fin-table" aria-label="Rincian jurnal sumber">
          <thead><tr><th>Tanggal</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th></tr></thead>
          <tbody>${r||'<tr><td colspan="3">Belum ada rincian jurnal untuk akun ini.</td></tr>'}</tbody>
        </table>
      </div>
    `}else a&&(n=`
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Pos Terpilih</small><strong class="tabular">${l(a.accountKey)}</strong></div>
        <div class="trends-drawer-stat"><small>Nilai Ringkasan</small><strong class="tabular">${l(Le(a.amount))}</strong></div>
      </div>
      <p class="subline" style="margin:0;">${l(a.detail||"Rincian jurnal sumber belum tersedia pada periode ini.")}</p>
    `);return`
    <div class="trends-drawer-head">
      <div style="min-width:0;">
        <h3 id="trends-drawer-title">${l((a==null?void 0:a.title)??"Rincian Jurnal Sumber")}</h3>
        <p>${l((a==null?void 0:a.subtitle)??"Verifikasi sumber jurnal Rp 0")}</p>
      </div>
      <button type="button" class="trends-drawer-close" id="btn-close-trends-drawer" aria-label="Tutup rincian jurnal sumber">&times;</button>
    </div>
    <div class="trends-drawer-body">${n}</div>
    <div class="trends-drawer-foot">
      <button type="button" class="btn btn-primary" id="btn-trends-ask-fiannce" ${a?"":"disabled"}>Tanya Fiannce tentang Pos Ini</button>
      <button type="button" class="btn" id="btn-trends-drawer-done">Tutup</button>
    </div>
  `}function Qa(e,a){const t=document.getElementById("trends-drawer-backdrop"),n=document.getElementById("trends-audit-drawer");return!t||!n?!1:(t.classList.toggle("is-open",e.trendsDrawerOpen),t.setAttribute("aria-hidden",String(!e.trendsDrawerOpen)),n.classList.toggle("is-open",e.trendsDrawerOpen),n.setAttribute("aria-hidden",String(!e.trendsDrawerOpen)),n.innerHTML=di(e),ci(n,e,a),!0)}function ci(e,a,t){var n,s,r;(n=e.querySelector("#btn-close-trends-drawer"))==null||n.addEventListener("click",()=>t.onCloseDrilldown()),(s=e.querySelector("#btn-trends-drawer-done"))==null||s.addEventListener("click",()=>t.onCloseDrilldown()),(r=e.querySelector("#btn-trends-ask-fiannce"))==null||r.addEventListener("click",()=>{a.trendsDrawerMeta&&t.onAskFiannce(a.trendsDrawerMeta)})}function Al(e){if(!e)return;const a=document.querySelector(".tonal-band .ctx-right");if(!a)return;const t=e.tie_out;a.innerHTML=`<span class="badge ${t.is_balanced?"is-ok":"is-warn"} tabular">Rekonsiliasi ${t.passed_count}/${t.total_count}${t.is_balanced?" Cocok (Rp 0)":""}</span>`}function ui(e){document.querySelectorAll("[data-trends-range]").forEach(a=>{const t=Number(a.dataset.trendsRange);a.setAttribute("aria-pressed",String(t===e))})}function Ye(e,a){if(e.activeTab!=="trends")return!1;const t=document.getElementById("workspace-slot");if(!t)return!1;ui(e.trendsRange);const n=t.querySelector("#trends-root");return n&&e.trendsLoading&&e.trendsData?(n.classList.add("is-refreshing"),n.setAttribute("aria-busy","true"),!0):(pi(t,e,a),Al(e.trendsData),!0)}function pi(e,a,t){var T,$,U,D,C;if(kl(),za=()=>{a.activeTab==="trends"&&document.getElementById("trends-root")&&Ye(a,t)},a.trendsLoading&&!a.trendsData){e.innerHTML=`
      <div class="card" aria-busy="true">
        ${Ve(6,"Memuat data tren kinerja...")}
      </div>
    `;return}if(a.trendsError&&!a.trendsData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.trendsError)}</p>
        <button type="button" class="btn btn-primary" id="btn-trends-retry">Coba Muat Ulang</button>
      </div>
    `,(T=e.querySelector("#btn-trends-retry"))==null||T.addEventListener("click",()=>void t.onReloadTrends());return}const n=a.trendsData;if(!n){e.innerHTML='<div class="state-box"><p>Belum ada data tren kinerja untuk cakupan dan periode ini.</p></div>';return}const s=n.higher_better??!0,r=n.metric_available!==!1,o=yl.has(a.trendsMetric)?"":a.trendsMetric,d=`<option value="" ${o===""?"selected":""}>Pos Lainnya...</option>`+vl.map(R=>`<optgroup label="${l(R.label)}">${R.items.map(O=>`<option value="${l(O.key)}" ${o===O.key?"selected":""}>${l(O.label)}</option>`).join("")}</optgroup>`).join(""),c=n.period_labels.length,u=a.trendsFocusedIdx!==null&&a.trendsFocusedIdx>=0&&a.trendsFocusedIdx<c?a.trendsFocusedIdx:Math.max(0,c-1),p=c>0?n.totals_idr[c-1]:null,h=c>0?n.period_labels[c-1]:n.period_id,_=re(n.span_change_pct??n.span_change_idr,!0,s),m=n.span_change_idr===null&&n.span_change_pct===null?'<span class="val-na">n.a.</span>':`<span class="tabular ${_}">${l(Le(n.span_change_idr,!0))} (${l(we(n.span_change_pct,!0))})</span>`,g=wl(n,u,a.trendsMixMode),y=$l(n,u,a.trendsMixMode),A=xl(n,a),x=re(n.bridge.net_delta_idr,!0,s),S=n.bridge.available?`Selisih Bersih: ${Le(n.bridge.net_delta_idr,!0)}`:"Basis belum tersedia",b={span:`Penyebab Perubahan (${n.bridge.start_label} ke ${n.bridge.end_label})`,mom:`Perubahan dari Bulan Lalu (${n.bridge.start_label} ke ${n.bridge.end_label})`,budget:`Selisih terhadap Anggaran (${n.bridge.end_label})`},L=n.segment_type_label!=="Pos Akun"?`Rincian per ${n.segment_type_label}`:n.segments.length>=2?"Rincian Akun Pembentuk":"Ringkasan per Bulan",v=El(n,a,u),k=r?`<div class="trends-grid">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian ${l(n.metric_label)} per ${l(n.segment_type_label)}</h2>
              <p class="subline">Arahkan kursor atau pilih bulan untuk melihat rincian tiap unit.</p>
            </div>
            <div class="seg-group" role="group" aria-label="Mode tampilan grafik rincian">
              <button type="button" class="seg-btn" data-trends-mix="rp" aria-pressed="${a.trendsMixMode==="rp"}">Nilai (Rp)</button>
              <button type="button" class="seg-btn" data-trends-mix="pct" aria-pressed="${a.trendsMixMode==="pct"}">Persentase (%)</button>
            </div>
          </div>

          <div class="trends-chart-stage" id="trends-mix-stage">
            ${g.needsSwipe?`<div class="trends-swipe-cue">Geser grafik ke samping untuk melihat seluruh ${c} periode.</div>`:""}
            <div class="trends-chart-scroll-x">
              ${g.svgHtml}
            </div>
          </div>

          ${y.stripHtml}
          <div class="trends-chart-legend">${y.legendHtml}</div>
        </article>

        <article class="card">
          <div class="card-head">
            <div>
              <h2>${l(b[a.trendsBridgeMode])}</h2>
              <p class="subline">Menampilkan 5 penyebab terbesar; selisih kecil digabung ke Lainnya.</p>
            </div>
            <div class="trends-bridge-controls">
              <div class="seg-group" role="group" aria-label="Dasar pembanding penyebab perubahan">
                <button type="button" class="seg-btn" data-trends-bridge="span" aria-pressed="${a.trendsBridgeMode==="span"}">Rentang</button>
                <button type="button" class="seg-btn" data-trends-bridge="mom" aria-pressed="${a.trendsBridgeMode==="mom"}">MoM</button>
                <button type="button" class="seg-btn" data-trends-bridge="budget" aria-pressed="${a.trendsBridgeMode==="budget"}">vs Anggaran</button>
              </div>
              <div class="trends-mob-bridge-switch seg-group" role="group" aria-label="Tampilan grafik penyebab perubahan ponsel">
                <button type="button" class="seg-btn" data-trends-mob-bridge="chart" aria-pressed="${a.trendsMobBridgeView==="chart"}">Grafik</button>
                <button type="button" class="seg-btn" data-trends-mob-bridge="list" aria-pressed="${a.trendsMobBridgeView==="list"}">Daftar</button>
              </div>
            </div>
          </div>

          <div class="trends-bridge-slot">${A.html}</div>

          <div class="trends-bridge-hint">
            <span>Klik batang atau baris penyebab untuk membuka rincian jurnal sumber.</span>
            <span class="badge ${n.bridge.available?x.includes("pos")?"is-ok":x.includes("neg")?"is-danger":"":""}">
              <span class="tabular">${l(S)}</span>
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

      <div class="trends-toolbar" aria-label="Pemilih data yang ditampilkan">
        <div class="trends-toolbar-left">
          <span class="trends-toolbar-label" id="lbl-trends-metric">Data yang Ditampilkan</span>
          <div class="trends-metric-controls">
            <div class="seg-group" role="group" aria-labelledby="lbl-trends-metric">
              ${ii.map(R=>`<button type="button" class="seg-btn" data-trends-metric="${R.key}" aria-pressed="${a.trendsMetric===R.key}">${l(R.label)}</button>`).join("")}
            </div>
            <select id="trends-metric-more" class="trends-metric-select" aria-label="Pilih pos keuangan lainnya">
              ${d}
            </select>
          </div>
        </div>
        <div class="trends-toolbar-right">
          <div class="trends-delta-pill">
            <span>${l(h)}: <strong class="tabular${!r||I(p)===null?" val-na":""}">${r?l(Le(p)):"n.a."}</strong></span>
            <span>Rentang: ${r?m:'<span class="val-na">n.a.</span>'}</span>
          </div>
          <button
            type="button"
            class="btn btn-soft"
            id="btn-trends-export"
            ${a.trendsExporting?'disabled aria-busy="true"':""}
          >${a.trendsExporting?"Mengunduh...":"Unduh Excel (.xlsx)"}</button>
        </div>
      </div>

      ${k}

      <article class="card">
        <div class="card-head">
          <h2 class="trends-supp-heading">${l(L)}</h2>
          ${r?`<div class="trends-mob-view-switch seg-group" role="group" aria-label="Tampilan tabel rincian ponsel">
                  <button type="button" class="seg-btn" data-trends-mob-view="cards" aria-pressed="${a.trendsMobSuppView==="cards"}">Kartu Ringkas</button>
                  <button type="button" class="seg-btn" data-trends-mob-view="table" aria-pressed="${a.trendsMobSuppView==="table"}">Tabel Penuh</button>
                </div>`:""}
        </div>
        ${r?v:`<div class="state-box trends-unavail-box" role="status"><p>${l(n.metric_unavailable_reason||"Rincian per unit belum tersedia untuk pos ini pada cakupan entitas aktif.")}</p></div>`}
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
        ${di(a)}
      </aside>
    </div>
  `,($=e.querySelector("#btn-trends-retry"))==null||$.addEventListener("click",()=>void t.onReloadTrends()),(U=e.querySelector("#btn-trends-export"))==null||U.addEventListener("click",()=>void t.onExportXlsx()),e.querySelectorAll("[data-trends-metric]").forEach(R=>{R.addEventListener("click",()=>{const O=R.dataset.trendsMetric;O&&O!==a.trendsMetric&&t.onSelectMetric(O)})}),(D=e.querySelector("#trends-metric-more"))==null||D.addEventListener("change",R=>{const O=R.target.value;O&&O!==a.trendsMetric&&t.onSelectMetric(O)}),e.querySelectorAll("[data-trends-mix]").forEach(R=>{R.addEventListener("click",()=>{const O=R.dataset.trendsMix;O&&t.onSelectMixMode(O)})}),e.querySelectorAll("[data-trends-bridge]").forEach(R=>{R.addEventListener("click",()=>{const O=R.dataset.trendsBridge;O&&O!==a.trendsBridgeMode&&t.onSelectBridgeMode(O)})}),e.querySelectorAll("[data-trends-mob-bridge]").forEach(R=>{R.addEventListener("click",()=>{const O=R.dataset.trendsMobBridge;O&&O!==a.trendsMobBridgeView&&t.onSelectMobBridgeView(O)})}),e.querySelectorAll("[data-trends-mob-view]").forEach(R=>{R.addEventListener("click",()=>{const O=R.dataset.trendsMobView;O&&t.onSelectMobSuppView(O)})});const P=e.querySelector("#trends-mix-svg"),E=typeof window<"u"&&window.matchMedia("(hover: hover)").matches;P==null||P.querySelectorAll("[data-trends-col]").forEach(R=>{const O=Number(R.dataset.trendsCol??0);E&&(R.addEventListener("mouseenter",()=>{P.classList.add("has-hover"),R.classList.add("is-hovered"),sn(e,n,O,a.trendsMixMode,!0)}),R.addEventListener("mouseleave",()=>{P.classList.remove("has-hover"),R.classList.remove("is-hovered"),sn(e,n,u,a.trendsMixMode,!1)}));const te=()=>t.onSelectFocusedIdx(O);R.addEventListener("click",te),R.addEventListener("keydown",Z=>{(Z.key==="Enter"||Z.key===" ")&&(Z.preventDefault(),te())})}),e.querySelectorAll("[data-trends-bridge-idx]").forEach(R=>{const O=()=>{const te=Number(R.dataset.trendsBridgeIdx??0),Z=A.nodes[te];if(!Z)return;const ne=Math.max(0,n.period_ids.length-1);t.onOpenDrilldown({title:`Penyebab Perubahan: ${Z.label}`,subtitle:`${n.metric_label} | ${n.entity_name}`,amount:String(Z.val),detail:Z.detail,entityId:Z.entityId,accountKey:Z.accountKey,periodId:n.period_ids[ne]||n.period_id})};R.addEventListener("click",O),R.addEventListener("keydown",te=>{(te.key==="Enter"||te.key===" ")&&(te.preventDefault(),O())})}),e.querySelectorAll("[data-trends-seg-idx]").forEach(R=>{const O=te=>{te.stopPropagation();const Z=Number(R.dataset.trendsSegIdx??0),ne=n.segments[Z];if(!ne)return;const le=R.dataset.trendsPeriodIdx,N=le!==void 0&&Number.isFinite(Number(le))?Math.min(Math.max(0,Number(le)),Math.max(0,c-1)):u,G=n.period_labels[N]??h,Q=n.period_ids[N]??n.period_id,w=ne.values_idr[N]??null;t.onOpenDrilldown({title:ne.label,subtitle:`${n.segment_type_label} | ${n.metric_label} | ${G}`,amount:w,detail:ne.is_elimination?"Baris eliminasi transaksi antarunit untuk menjaga konsolidasi grup seimbang Rp 0.":`Rincian sumber jurnal ${ne.label} untuk pos ${n.metric_label} periode ${G}.`,entityId:ne.entity_id||n.entity_id,accountKey:ne.drilldown_account_key||si[n.metric],periodId:Q})};R.addEventListener("click",O),R.addEventListener("keydown",te=>{(te.key==="Enter"||te.key===" ")&&(te.preventDefault(),O(te))})}),(C=e.querySelector("#trends-drawer-backdrop"))==null||C.addEventListener("click",()=>t.onCloseDrilldown());const j=e.querySelector("#trends-audit-drawer");j&&ci(j,a,t)}const Ca=document.getElementById("app"),i=Sn();let Ba=0,Ia=0,Fa=0,ma=0,ja=0,Ka=0,Oa=0,Ua=0,ha=0,qa=0,xa=null,Ea=null,ra=null,Re=null,De=null,ea=0,ga=!1,la=!1;window.addEventListener("scroll",()=>{!la&&De!==null&&(ga=!0)},{passive:!0});function Pl(){switch(i.activeTab){case"monitoring":return i.monLoading;case"planning":return i.planLoading||i.planSubView==="whatif"&&(i.workLoading||i.simLoading);case"analyst":return i.workLoading;case"trends":return i.trendsLoading;case"reporting":return i.workLoading||i.repPubLoading;case"admin":return i.adminLoading}}function ln(){const e=document.getElementById("workspace-slot");e&&(e.style.minHeight="");const a=!ga&&De!==null?De:window.scrollY;if(De!==null&&window.scrollY!==a){la=!0;try{window.scrollTo(0,a)}finally{la=!1}}De=null,ea=0,ga=!1}function mi(){Ea!==null&&(window.clearTimeout(Ea),Ea=null)}function rn(){try{return new Intl.DateTimeFormat("id-ID",{hour:"2-digit",minute:"2-digit"}).format(new Date)}catch{return""}}function B(e,a){i.feedback={tone:e,text:a}}function Et(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function bi(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function Ll(e){const a=document.getElementById("print-report");if(!a)return;bi();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const s=e==="landscape"?193:280,r=s*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(o=>{const d=o.querySelector(".print-chapter-fit");if(!d)return;const c=Math.max(d.scrollHeight,d.getBoundingClientRect().height);if(c>r&&c>0){const u=Math.max(.48,Math.min(1,(r-2)/c));d.style.transform=`scale(${u.toFixed(4)})`,d.style.transformOrigin="top left",d.style.width=`${(100/u).toFixed(3)}%`,o.style.height=`${s}mm`,o.style.overflow="hidden",o.dataset.printScale=u.toFixed(4)}else o.style.maxHeight=`${s}mm`,o.style.overflow="hidden",o.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function on(e,a){a?i.kpiSlots[e]=a:delete i.kpiSlots[e],Li(i.kpiSlots)}function gi(){mi(),_a(null),xe();const e=i.demoStatus,a=i.onboardingStatus;Object.assign(i,Sn()),i.demoStatus=e,i.onboardingStatus=a,ra=null;const t=document.getElementById("print-report");t&&(t.innerHTML="")}function Y(e){return e instanceof Xe&&e.status===401?(gi(),B("error",e.detail),f(),!0):!1}function Na(){const e=ze(i);if(!e)return;const a=et();a.includes(i.cycle)||(i.cycle=a[0]),e.periods.length>0&&(i.period=Wa(i.period,i.cycle,e.periods))}async function Ne(){var a;if(!i.session||!i.companyId||!i.entityId)return;const e=++Ba;i.monLoading=!0,i.monError=null,f();try{const[t,n,s,r,o]=await Promise.all([H.getMonitoringOverview(i.companyId,i.entityId,{start_date:i.monStartDate,end_date:i.monEndDate}),H.getMonitoringPayables(i.companyId,i.entityId,{status:i.monStatusFilter,search:i.monSearch||void 0}),H.getMonitoringInvoiceDrafts(i.companyId,i.entityId,"all").catch(()=>null),H.getMonitoringAr(i.companyId,i.entityId).catch(()=>null),H.getBankRecon(i.companyId,i.entityId).catch(()=>null)]);if(e!==Ba)return;i.monOverview=t,i.monPayables=n,i.monInvoiceDrafts=s,i.monArAging=r,i.monBankRecon=o;const d=i.monChartMode==="monthly"?((a=t.monthly_series)==null?void 0:a.length)??0:i.monChartMode==="daily"?t.daily_series.length:t.weekly_series.length;i.monChartIdx=Math.max(0,d-1),n.invoices.length>0&&!n.invoices.some(c=>c.invoice_id===i.monSelectedInvoiceId)&&(i.monSelectedInvoiceId=n.invoices[0].invoice_id)}catch(t){if(e!==Ba||Y(t))return;i.monError=t instanceof Error?t.message:"Gagal memuat data pemantauan kas."}finally{e===Ba&&(i.monLoading=!1,f())}}const Tl=24,Cl=48,Be=new Map,Ge=new Map;function Ml(){return`${i.companyId}|${i.entityId}|${i.cycle}|${i.period}|${i.trendsRange}|${i.trendsMetric}|${i.trendsBridgeMode}`}function va(){return`${i.companyId}::${i.entityId}::${i.cycle}::${i.period}`}function xe(){Be.clear(),Ge.clear()}function dn(e,a){for(Be.has(e)&&Be.delete(e),Be.set(e,a);Be.size>Tl;){const t=Be.keys().next().value;if(t===void 0)break;Be.delete(t)}}function cn(e,a){for(Ge.has(e)&&Ge.delete(e),Ge.set(e,a);Ge.size>Cl;){const t=Ge.keys().next().value;if(t===void 0)break;Ge.delete(t)}}function un(e,a){var r,o,d;i.closeChecklist=a,i.workspace=e,xa=va(),i.draft=Ci(e.draft),i.draftDirty=!1,i.conflict409=null,i.simResult=null,i.simError=null,i.lastRun=null,i.repSelectedPubId=null,i.repPublication=null,i.repPubError=null;const t=((o=(r=e.report.comparison)==null?void 0:r.trend_series)==null?void 0:o.labels.length)??0;i.repTrendIdx=Math.max(0,t-1);const n=e.report.sections.some(c=>c.key==="Ringkasan_Grup");i.analystSubTab==="Ringkasan_Grup"&&!n&&(i.analystSubTab="Laba_Rugi");const s=e.report.sections.find(c=>c.key===i.analystSubTab)??e.report.sections[0];i.selectedRowKey=((d=s==null?void 0:s.rows[0])==null?void 0:d.key)??null}async function fi(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=va(),a=Be.get(e);if(!i.closeChecklist)if(a!=null&&a.closeChecklist)i.closeChecklist=a.closeChecklist,f();else{const t=ma;H.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).then(n=>{if(t!==ma||va()!==e)return;i.closeChecklist=n;const s=Be.get(e);s&&(s.closeChecklist=n),i.activeTab==="analyst"&&f()}).catch(()=>{})}pa()}function Rt(){return i.workspace&&xa===va()?Promise.resolve():Oe(!0,!1)}async function Oe(e=!1,a=!1){if(!i.session||!i.companyId||!i.entityId)return;i.draftDirty&&!e&&B("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const t=va(),n=++ma;if(!a){const r=Be.get(t);if(r){i.workLoading=!1,i.workError=null,un(r.workspace,r.closeChecklist),dn(t,r),f(),i.activeTab==="analyst"&&fi();return}}i.workLoading=!0,i.workError=null,f();const s=i.activeTab==="analyst";try{const[r,o]=await Promise.all([H.getWorkspace(i.companyId,i.entityId,i.cycle,i.period),s?H.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).catch(()=>null):Promise.resolve(null)]);if(n!==ma)return;dn(t,{workspace:r,closeChecklist:o}),un(r,o)}catch(r){if(n!==ma||Y(r))return;i.workError=r instanceof Error?r.message:"Gagal memuat kertas kerja analis."}finally{n===ma&&(i.workLoading=!1,f())}}async function pn(e){var t,n;const a=++ja;if(i.repSelectedPubId=e,i.repPubError=null,!e){i.repPublication=null,i.repPubLoading=!1,f();return}i.repPubLoading=!0,f();try{const s=await H.getPublication(i.companyId,i.entityId,i.cycle,i.period,e);if(a!==ja)return;i.repPublication=s;const r=((n=(t=s.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;i.repTrendIdx=Math.max(0,r-1)}catch(s){if(a!==ja||Y(s))return;i.repPubError=s instanceof Error?s.message:"Gagal memuat edisi terbitan."}finally{a===ja&&(i.repPubLoading=!1,f())}}function vi(e,a,t){const n=e;n[a]=t}function mn(e,a){if(!i.planData)return;const t=i.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?i.planData.scenarios[t]=e:i.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(i.planData.scenario_comparison=a)}function Rl(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function bn(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function Va(){var o,d,c;const e=((o=i.planData)==null?void 0:o.scenarios.find(u=>u.scenario_key===i.planScenarioKey))??((d=i.planData)==null?void 0:d.scenarios[0]);if(!e){i.planDraftDrivers={},i.planDraftMethod=bn(i.planMode),i.planDraftMethodConfig=null,i.planDraftOverrides={},i.planDirty=!1;return}const a=Zn(e,{},(c=i.planData)==null?void 0:c.scored_drivers),t={...e.drivers};for(const u of a)vi(t,u.key,u.value);i.planDraftDrivers=t;const n=Rl(e.method_config);i.planDraftMethodConfig=n;const s=e.active_method??(i.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;i.planDraftMethod=bn(i.planMode,s);const r={};for(const[u,p]of Object.entries(e.overrides??{}))r[u]={...p};i.planDraftOverrides=r,i.planDirty=!1}function Dl(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=I(i.planDraftDrivers.revenue_growth_pct)??0,n=I(i.planDraftDrivers.cogs_ratio_pct)??40,s=I(i.planDraftDrivers.opex_change_pct)??2,r=Math.round(I(i.planDraftDrivers.working_capital_days)??-6),o={},d=o,c=e.drivers;for(const[p,h]of Object.entries(c))h!==void 0&&(d[p]=h);if(a)o.revenue_growth_pct=t.toFixed(2),o.cogs_ratio_pct=n.toFixed(2),o.opex_change_pct=s.toFixed(2),o.working_capital_days=String(r),"volume_growth_pct"in c&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(o.fixed_cost_growth_pct=s.toFixed(2));else if("volume_growth_pct"in d&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(o.fixed_cost_growth_pct=s.toFixed(2)),"ar_days"in d&&"ap_days"in d){const p=Math.max(0,Math.round(I(o.ap_days)??24)),h=Math.max(0,Math.min(180,p+r));o.ar_days=String(h)}const u={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,method:i.planDraftMethod,drivers:o,overrides:i.planDraftOverrides};if(i.planDraftMethodConfig){const p={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(h=>({key:h.key,label:h.label,coa_code:h.coa_code,monthly_idr:h.monthly_idr,justification:h.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}};u.method_config=p}return a&&(u.plan_mode=i.planMode,u.cadence=i.planCadence),u}async function Ke(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Ia;i.planLoading=!0,i.planError=null,f();try{const a=await H.getPlanning(i.companyId,i.entityId,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:void 0,plan_mode:i.planMode,cadence:i.planCadence});if(e!==Ia)return;if(i.planData=a,a.fiscal_year&&(i.planFiscalYear=a.fiscal_year),i.planMode==="forecast"&&a.cutoff_period&&(i.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===i.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(i.planScenarioKey=t)}Va()}catch(a){if(e!==Ia||Y(a))return;i.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===Ia&&(i.planLoading=!1,f())}}async function He(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Fa;i.planSourceLoading=!0,f();try{const a=await H.getSources(i.companyId,i.entityId);if(e!==Fa)return;i.planSourceData=a}catch(a){if(e!==Fa||Y(a))return;B("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===Fa&&(i.planSourceLoading=!1,f())}}async function Bl(){const[e,a]=await Promise.all([H.getDemoStatus().catch(()=>({demo_enabled:!1,roles:[]})),H.getOnboardingStatus().catch(()=>null)]);i.demoStatus=e,a&&(i.onboardingStatus=a),i.session||f()}async function We(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Ka;i.notifLoading=!0,i.notifDrawerOpen&&f();try{const a=await H.getNotifications(i.companyId,i.entityId,{status:i.notifStatusFilter,category:i.notifCategoryFilter});if(e!==Ka)return;i.notifUnreadCount=a.unread_count,i.notifItems=a.items}catch(a){if(e!==Ka||Y(a))return}finally{e===Ka&&(i.notifLoading=!1,f())}}async function ta(){if(!i.session)return;const e=++Oa;i.approvalsLoading=!0,i.notifDrawerOpen&&i.pendingApprovals.length===0&&f();try{const a=await H.listPendingApprovals({entity_id:"",status:"pending",limit:50});if(e!==Oa)return;i.pendingApprovals=Array.isArray(a.items)?a.items:[]}catch(a){if(e!==Oa||Y(a))return}finally{e===Oa&&(i.approvalsLoading=!1,f())}}async function Il(e,a,t){if(!(!i.session||i.session.is_demo||i.approvalBusyCode)){i.approvalBusyCode=e,f();try{const n=t?{decision:a,note:t}:{decision:a},s=await H.decideApprovalTicket(e,n);B(a==="approve"?"ok":"info",s.message||`Tiket ${e} berhasil ${a==="approve"?"disetujui":"ditolak"}.`),xe(),await ta(),i.workspace&&await Oe(!0,!0)}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:`Gagal memproses keputusan untuk tiket ${e}.`)}finally{i.approvalBusyCode=null,f()}}}async function ct(e){const a=e||i.adminAlertEntityId||i.entityId||i.companyId;if(!(!i.session||!i.companyId||!a)){i.adminAlertEntityId=a,i.alertRulesLoading=!0,f();try{const t=await H.getAlertRules(i.companyId,a);i.alertRulesCanEdit=t.can_edit,i.alertRulesIsCustomized=!!t.is_customized,i.alertRules=t.rules,i.waBinding=t.wa_binding}catch(t){if(Y(t))return}finally{i.alertRulesLoading=!1,f()}}}async function pa(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=++Ua,a=i.companyId,t=i.entityId,n=/^\d{4}-\d{2}$/.test(i.period)?i.period:void 0;i.entityNotesLoading=!0,i.entityNotesError=null,i.activeTab==="analyst"&&qe(i,_e)||f();try{const s=await H.listEntityContextNotes(a,t,{period_id:n,include_inactive:!1});if(e!==Ua||i.companyId!==a||i.entityId!==t)return;i.entityContextNotes=s.notes}catch(s){if(e!==Ua||Y(s))return;i.entityNotesError=s instanceof Error?s.message:"Gagal memuat catatan konteks unit."}finally{e===Ua&&(i.entityNotesLoading=!1,i.activeTab==="analyst"&&qe(i,_e)||f())}}async function ca(){var e;if((e=i.session)!=null&&e.is_admin){i.adminContextLoading=!0,i.adminContextError=null,f();try{const a=await H.listAdminContext({include_inactive:!0});i.adminContextEntries=a.entries}catch(a){if(Y(a))return;i.adminContextError=a instanceof Error?a.message:"Gagal memuat entri konteks perusahaan."}finally{i.adminContextLoading=!1,f()}}}async function ut(){var e;if((e=i.session)!=null&&e.is_admin){i.adminTracesLoading=!0,i.adminTracesError=null,f();try{i.adminLlmTraces=await H.listAdminLlmTraces(50),i.adminExpandedTraceId=null}catch(a){if(Y(a))return;i.adminTracesError=a instanceof Error?a.message:"Gagal memuat kuota dan jejak LLM."}finally{i.adminTracesLoading=!1,f()}}}async function ka(){var e;if((e=i.session)!=null&&e.is_admin){i.adminKnowledgeLoading=!0,i.adminSemanticLoading=!0,i.adminKnowledgeError=null,i.adminSemanticError=null,f();try{const[a,t]=await Promise.all([H.listKnowledgeDocs().catch(n=>(Y(n)||(i.adminKnowledgeError=n instanceof Error?n.message:"Gagal memuat dokumen pengetahuan perusahaan."),null)),H.listSemanticMetrics().catch(n=>(Y(n)||(i.adminSemanticError=n instanceof Error?n.message:"Gagal memuat kamus metrik resmi."),null))]);a&&(i.adminKnowledgeDocs=Array.isArray(a.items)?a.items:[]),t&&(i.adminSemanticVersion=t.version??"",i.adminSemanticMetrics=Array.isArray(t.metrics)?t.metrics:[])}finally{i.adminKnowledgeLoading=!1,i.adminSemanticLoading=!1,f()}}}async function ua(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLlmProfilesLoading=!0,f();try{const[a,t]=await Promise.all([H.getAdminLlmProfiles(),H.getAdminLlmConfig().catch(()=>null)]);i.adminLlmProfiles=a.profiles,i.adminLlmChain=a.chain,t&&(i.adminLlmConfig=t)}catch(a){if(Y(a))return;B("error",a instanceof Error?a.message:"Gagal memuat profil penyedia LLM.")}finally{i.adminLlmProfilesLoading=!1,f()}}}async function Ha(){var e;if((e=i.session)!=null&&e.is_admin){i.adminSchedulerLoading=!0,f();try{i.adminScheduler=await H.getAdminScheduler()}catch(a){if(Y(a))return;B("error",a instanceof Error?a.message:"Gagal memuat status penjadwal WIB.")}finally{i.adminSchedulerLoading=!1,f()}}}async function pt(){var e;if((e=i.session)!=null&&e.is_admin){i.adminBotStatusLoading=!0,f();try{i.adminBotStatus=await H.getAdminBotStatus()}catch(a){if(Y(a))return;B("error",a instanceof Error?a.message:"Gagal memeriksa status gateway WhatsApp.")}finally{i.adminBotStatusLoading=!1,f()}}}async function na(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLoading=!0,f();try{const[a,t,n,s,r,o]=await Promise.all([H.getAdminUsers(),H.getAdminEntities(),H.getAdminLlmProfiles().catch(()=>null),H.getAdminLlmConfig().catch(()=>null),H.getAdminScheduler().catch(()=>null),H.getAdminBotStatus().catch(()=>null)]);i.adminUsers=a.users,i.adminEntities=t.entities,n&&(i.adminLlmProfiles=n.profiles,i.adminLlmChain=n.chain),s&&(i.adminLlmConfig=s),r&&(i.adminScheduler=r),o&&(i.adminBotStatus=o)}catch(a){if(Y(a))return;B("error",a instanceof Error?a.message:"Gagal memuat data Admin.")}finally{i.adminLoading=!1,f()}}}async function Je(e=!1){if(!i.session||!i.companyId||!i.entityId)return;const a=Ml();if(!e){const n=Ge.get(a);if(n){cn(a,n),++ha,i.trendsData=n,i.trendsLoading=!1,i.trendsError=null;const s=n.period_labels.length;s>0&&(i.trendsFocusedIdx===null||i.trendsFocusedIdx>=s)&&(i.trendsFocusedIdx=s-1),Ye(i,Pe)?ln():f();return}}const t=++ha;i.trendsLoading=!0,i.trendsError=null,Ye(i,Pe)||f();try{const n=await H.getTrendsEarningsSupplement({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period||void 0,range_months:i.trendsRange,metric:i.trendsMetric,bridge_mode:i.trendsBridgeMode});if(t!==ha)return;cn(a,n),i.trendsData=n;const s=n.period_labels.length;s>0&&(i.trendsFocusedIdx===null||i.trendsFocusedIdx>=s)&&(i.trendsFocusedIdx=s-1)}catch(n){if(t!==ha||Y(n))return;i.trendsError=n instanceof Error?n.message:"Gagal memuat data tren perubahan kinerja."}finally{t===ha&&(i.trendsLoading=!1,Ye(i,Pe)?ln():f())}}async function Fl(e){var t,n;const a=++qa;i.trendsDrawerMeta=e,i.trendsDrawerOpen=!0,i.trendsDrilldownLoading=!0,i.trendsDrilldownData=null,Qa(i,Pe)||f(),(t=document.getElementById("workspace-slot"))==null||t.classList.remove("ws-enter"),(n=document.getElementById("btn-close-trends-drawer"))==null||n.focus({preventScroll:!0});try{const s=await H.getAccountDrilldown(i.companyId,e.entityId||i.entityId,i.cycle,e.periodId||i.period,e.accountKey);if(a!==qa)return;i.trendsDrilldownData=s}catch(s){if(a!==qa||Y(s))return;B("error",s instanceof Error?s.message:"Gagal memuat rincian jurnal sumber.")}finally{a===qa&&(i.trendsDrilldownLoading=!1,Qa(i,Pe)||f())}}async function jl(){if(!(!i.session||!i.companyId||!i.entityId||i.trendsExporting)){i.trendsExporting=!0,f();try{const e=`veriFAT_Tren_${i.entityId}_${i.period}_${i.trendsMetric}.xlsx`;await H.downloadTrendsSupplementXlsx({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period||void 0,range_months:i.trendsRange,metric:i.trendsMetric,bridge_mode:i.trendsBridgeMode},e),B("ok",`Berkas Excel (${e}) berhasil diunduh.`)}catch(e){if(Y(e))return;B("error",e instanceof Error?e.message:"Gagal mengekspor suplemen tren perubahan.")}finally{i.trendsExporting=!1,f()}}}async function Ga(){i.activeTab==="monitoring"?await Ne():i.activeTab==="planning"?i.planSubView==="whatif"?await Rt():await Promise.all([Ke(),He()]):i.activeTab==="trends"?await Je():i.activeTab==="admin"?await na():await Oe(!0)}function gn(){i.draftDirty||(i.draftDirty=!0,Ca.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function yi(){var a;const e=i.monSelectedInvoiceId;if(e){const t=Ca.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus({preventScroll:!0});return}}(a=document.getElementById("konten-utama"))==null||a.focus({preventScroll:!0})}function hi(){var a;const e=i.selectedRowKey;if(e){const t=Ca.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus({preventScroll:!0});return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus({preventScroll:!0})}function mt(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function Sa(){const e=ze(i);if(!e){i.assistantCycle=i.cycle,i.assistantPeriod=i.period;return}const a=et();i.assistantCycle=a.includes(i.cycle)?i.cycle:a[0],i.assistantPeriod=e.periods.length>0?Wa(i.period,i.assistantCycle,e.periods):i.period}const Ie={async onLogin(e,a){i.feedback=null;try{const t=await H.login({username:e,password:a});i.session=t.session;const n=t.session.scopes[0];if(!n){B("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),f();return}i.companyId=n.company_id,i.entityId=n.entity_id,Na(),Sa(),i.activeTab="monitoring",ra=null,B("ok",`Selamat datang, ${t.session.full_name}.`),f(),We(),ta(),await Ga()}catch(t){B("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),f()}},async onDemoLogin(e){i.feedback=null;try{const a=await H.demoLogin(e);i.session=a.session;const t=a.session.scopes[0];if(!t){B("warn","Akun demo belum memiliki cakupan entitas."),f();return}i.companyId=t.company_id,i.entityId=t.entity_id,Na(),Sa(),i.activeTab="monitoring",ra=null,B("info",`Masuk dalam Mode Demo (Baca Saja): ${a.session.full_name}.`),f(),We(),ta(),await Ga()}catch(a){B("error",a instanceof Error?a.message:"Gagal masuk ke mode demo."),f()}},async onBootstrapOnboarding(e){var a;i.feedback=null,i.onboardingSubmitting=!0,f();try{const t=await H.bootstrapOnboarding(e);i.session=t.session,i.onboardingStatus={initialized:!0,demo_enabled:!!((a=i.demoStatus)!=null&&a.demo_enabled),has_admin_user:!0,company_id:t.session.company_id,company_name:e.company_name};const n=t.session.scopes[0];n&&(i.companyId=n.company_id,i.entityId=n.entity_id,Na(),Sa()),i.activeTab="monitoring",ra=null,B("ok",`Perusahaan ${e.company_name} berhasil diinisialisasi. Selamat datang, ${t.session.full_name}.`),f(),We(),ta(),await Ga()}catch(t){B("error",t instanceof Error?t.message:"Gagal melakukan aktivasi perusahaan baru."),f()}finally{i.onboardingSubmitting=!1}},async onLogout(){try{await H.logout()}catch{}gi(),B("info","Anda telah keluar dari sesi veriFAT Web."),f()},onSelectTab(e){i.activeTab=e,i.unitPopoverOpen=!1,i.analystDropdownOpen=!1,i.mobileAnalystSheetOpen=!1,i.mobileSheetOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.trendsDrawerOpen=!1,i.planCommitModalOpen=!1,i.feedback=null,f(),e==="monitoring"&&!i.monOverview?Ne():e==="planning"?i.planSubView==="whatif"?Rt():(i.planData||Ke(),i.planSourceData||He()):e==="trends"?i.trendsData||Je():e==="admin"?na():(e==="analyst"||e==="reporting")&&(i.workspace?e==="analyst"&&fi():Oe(!0,!1))},onSelectEntity(e,a){e!==i.companyId&&Ge.clear(),i.companyId=e,i.entityId=a,i.unitPopoverOpen=!1,i.analystDropdownOpen=!1,i.mobileAnalystSheetOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.trendsDrawerOpen=!1,i.planCommitModalOpen=!1,Na(),Sa(),i.monOverview=null,i.monPayables=null,i.trendsData=null,i.trendsError=null,i.trendsFocusedIdx=null,i.trendsDrilldownData=null,i.trendsDrawerMeta=null,i.planData=null,i.planSourceData=null,i.planUploadPreview=null,i.planErpResult=null,i.planDirty=!1,i.workspace=null,xa=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.notifItems=[],i.alertRules=[],i.entityContextNotes=[],i.entityNoteEditingId=null,i.entityNotesError=null,i.assistantError=null,i.feedback=null,i.activeTab==="monitoring"?i.monLoading=!0:i.activeTab==="planning"?(i.planLoading=!0,i.planSubView==="whatif"&&(i.workLoading=!0)):i.activeTab==="analyst"||i.activeTab==="reporting"?i.workLoading=!0:i.activeTab==="trends"?i.trendsLoading=!0:i.activeTab==="admin"&&(i.adminLoading=!0),f(),Me(i,{scrollBottom:!1}),We(),ta(),Ga()},onSelectCycle(e){i.cycle=e,i.unitPopoverOpen=!1,i.analystDrawerOpen=!1;const a=ze(i);a&&a.periods.length>0&&(i.period=Wa(i.period,e,a.periods)),i.workspace=null,xa=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.trendsData=null,i.trendsFocusedIdx=null,i.trendsDrawerOpen=!1,i.activeTab==="trends"?i.trendsLoading=!0:(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&(i.workLoading=!0),f(),i.activeTab==="trends"?Je():(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&Oe(!0)},onSelectPeriod(e){i.period=e,i.analystDrawerOpen=!1,i.workspace=null,xa=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.entityNoteEditingId=null,i.trendsData=null,i.trendsFocusedIdx=null,i.trendsDrawerOpen=!1,i.activeTab==="trends"?i.trendsLoading=!0:(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&(i.workLoading=!0),f(),i.activeTab==="trends"?Je():(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&Oe(!0)},onSelectTrendsRange(e){i.trendsRange!==e&&(i.trendsRange=e,i.trendsFocusedIdx=null,ui(e),Je())},onToggleUnitPopover(e){var a;i.unitPopoverOpen=e,e&&(i.analystDropdownOpen=!1,ht(!1)),yt(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus({preventScroll:!0})},onToggleAnalystDropdown(e){var a;i.analystDropdownOpen=e,e&&(i.unitPopoverOpen=!1,yt(!1)),ht(e),e||(a=document.getElementById("btn-analyst-dropdown"))==null||a.focus({preventScroll:!0})},onToggleMobileSheet(e){var a,t;i.mobileSheetOpen=e,e&&(i.mobileAnalystSheetOpen=!1,Gt(!1)),zt(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus({preventScroll:!0}):(t=document.getElementById("btn-mob-sheet"))==null||t.focus({preventScroll:!0})},onToggleMobileAnalystSheet(e){var a,t;i.mobileAnalystSheetOpen=e,e&&(i.mobileSheetOpen=!1,zt(!1)),Gt(e),e?(a=document.getElementById("btn-close-analyst-sheet"))==null||a.focus({preventScroll:!0}):(t=document.getElementById("btn-mob-analyst"))==null||t.focus({preventScroll:!0})},onToggleNotifDrawer(e){var a,t;i.notifDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1),Ht(e),e?(We(),ta(),(a=document.getElementById("btn-close-notif"))==null||a.focus({preventScroll:!0})):(t=document.getElementById("btn-notif-bell"))==null||t.focus({preventScroll:!0})},onToggleAssistant(e){var a;if(mi(),e){i.assistantClosing=!1,i.assistantOpen=!0,i.unitPopoverOpen=!1,i.mobileSheetOpen=!1,i.notifDrawerOpen=!1,Ht(!1),Me(i,{forceScrollBottom:!0})||f(),window.setTimeout(()=>{const t=document.getElementById("assistant-input");t&&!t.disabled&&t.focus({preventScroll:!0})},40);return}i.assistantOpen=!1,i.assistantClosing=!0,Me(i,{scrollBottom:!1})?Ea=window.setTimeout(()=>{i.assistantClosing=!1,Me(i,{scrollBottom:!1}),Ea=null},220):(i.assistantClosing=!1,f()),(a=document.getElementById("assistant-launcher"))==null||a.focus({preventScroll:!0})},onToggleAssistantExpand(e){i.assistantExpanded=e,Me(i,{scrollBottom:!1})||f()},onToggleAssistantQuickPrompts(e){i.assistantQuickPromptsOpen=e,Me(i,{scrollBottom:!1})||f()},onChangeAssistantCycle(e){const a=ze(i);i.assistantCycle=e,a&&a.periods.length>0&&(i.assistantPeriod=Wa(i.assistantPeriod,e,a.periods)),Me(i,{scrollBottom:!1})},onChangeAssistantPeriod(e){i.assistantPeriod=e,Me(i,{scrollBottom:!1})},async onSendAssistantMessage(e){if(i.assistantSending||!i.session)return;const a=e.trim();if(!a)return;const t=i.companyId,n=i.entityId,s=i.assistantCycle,r=i.assistantPeriod;i.assistantThread.push({kind:"message",id:`u-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"user",text:a,timestamp:rn(),entity_id:n,period_id:r}),i.assistantSending=!0,i.assistantError=null,Me(i,{forceScrollBottom:!0})||f();try{const o=await H.sendAssistantChat({message:a,company_id:t,entity_id:n,cycle:s,period_id:r});if(!i.session)return;i.assistantThread.push({kind:"message",id:`b-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"bot",text:o.reply_text,timestamp:rn(),entity_id:o.entity_id||n,period_id:o.period_id||r,llm_mode:o.llm_mode,graph_used:o.graph_used,tools_called:o.tools_called,citations:Array.isArray(o.citations)?o.citations:[],entities_analyzed:Array.isArray(o.entities_analyzed)?o.entities_analyzed:[],source_sha256:o.source_sha256,audit_status:o.audit_status,blocked:o.blocked,security_category:o.security_category})}catch(o){if(Y(o))return;o instanceof Xe&&o.status===429?i.assistantError=o.detail||"Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai.":i.assistantError=o instanceof Error?o.message:"Gagal memperoleh jawaban dari Fiannce."}finally{i.assistantSending=!1,i.session&&(Me(i)||f())}},async onChangeNotifFilter(e,a){i.notifStatusFilter=e,i.notifCategoryFilter=a,await We()},async onActNotification(e,a){try{await H.actOnNotification(i.companyId,i.entityId,e,a),B("ok",a.action==="resolve"?"Notifikasi ditandai selesai.":a.action==="snooze"?"Notifikasi ditunda selama 24 jam.":"Notifikasi ditandai sudah dibaca."),await We()}catch(t){if(Y(t))return;B("error",t instanceof Error?t.message:"Gagal memperbarui status notifikasi."),f()}},async onEvaluateAlerts(){var e;if(!((e=i.session)!=null&&e.is_demo)){i.notifEvaluating=!0,f();try{const a=await H.evaluateAlerts(i.companyId,i.entityId,{}),t=a.created_notifications??0;B("ok",a.message||`Evaluasi pengingat selesai (${t} notifikasi baru).`),await We()}catch(a){if(Y(a))return;B("error",a instanceof Error?a.message:"Gagal menjalankan evaluasi pengingat.")}finally{i.notifEvaluating=!1,f()}}},onDecideApproval:Il,onToggleAssistantCitation(e){i.assistantExpandedCitationMsgId=i.assistantExpandedCitationMsgId===e?null:e,Me(i,{scrollBottom:!1})||f()}};async function Kl(e){var a;if(!((a=i.session)!=null&&a.is_demo)){i.simLoading=!0,i.simError=null,f();try{const t=await H.simulate(i.companyId,i.entityId,i.cycle,i.period,{assumptions:e});i.simResult=t,i.draft&&(i.draft.simulation={...e},i.draftDirty=!0),B("ok",`Simulasi untuk cakupan ${t.scope} selesai dihitung.`)}catch(t){if(Y(t))return;i.simError=t instanceof Error?t.message:"Gagal menjalankan simulasi."}finally{i.simLoading=!1,f()}}}const _e={onReloadWorkspace:(e=!1)=>((e||!i.draftDirty)&&xe(),Oe(e,!0)),onSelectSubTab(e){var t,n;i.analystSubTab=e,i.analystDrawerOpen=!1;const a=(t=i.workspace)==null?void 0:t.report.sections.find(s=>s.key===e);a&&(i.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),Rs(i,_e)||f()},onToggleCloseChecklist(e){i.closeChecklistCollapsed=e,zn(e)||f()},onToggleEntityNotes(e){i.entityNotesCollapsed=e,qn(e)||f(),!e&&i.entityContextNotes.length===0&&!i.entityNotesLoading&&pa()},onReloadEntityNotes:pa,onStartEditEntityNote(e){var a;i.entityNoteEditingId=e,qe(i,_e)||f(),e&&((a=document.getElementById("en-content"))==null||a.focus({preventScroll:!0}))},async onCreateEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,qe(i,_e)||f();try{await H.createEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId=null,B("ok","Catatan konteks unit berhasil ditambahkan."),await pa(),f()}catch(a){if(Y(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menyimpan catatan konteks unit."}finally{i.entityNotesSaving=!1,qe(i,_e)||f()}},async onUpdateEntityNote(e,a){i.entityNotesSaving=!0,i.entityNotesError=null,qe(i,_e)||f();try{await H.updateEntityContextNote(i.companyId,i.entityId,e,a),i.entityNoteEditingId=null,B("ok","Catatan konteks unit berhasil diperbarui."),await pa(),f()}catch(t){if(Y(t))return;i.entityNotesError=t instanceof Error?t.message:"Gagal memperbarui catatan konteks unit."}finally{i.entityNotesSaving=!1,qe(i,_e)||f()}},async onDeleteEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,qe(i,_e)||f();try{await H.deleteEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId===e&&(i.entityNoteEditingId=null),B("ok","Catatan konteks unit berhasil dihapus."),await pa(),f()}catch(a){if(Y(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menghapus catatan konteks unit."}finally{i.entityNotesSaving=!1,qe(i,_e)||f()}},onSelectComparator(e){i.comparator=e,_t(i,_e)||f()},onSelectOpenPeriodBasis(e){i.openPeriodBasis=e,_t(i,_e)||f()},async onOpenDrilldown(e){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,f();try{i.drilldownData=await H.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,e)}catch(a){if(Y(a))return;B("error",a instanceof Error?a.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,f()}},onCloseDrilldown(){i.drilldownOpen=!1,f()},async onUpdateCloseStep(e,a,t){try{i.closeChecklist=await H.updateCloseChecklistStep(i.companyId,i.entityId,i.cycle,i.period,e,a,{status:t});const n=Be.get(va());n&&(n.closeChecklist=i.closeChecklist),B("ok","Status daftar periksa tutup buku diperbarui."),f()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal memperbarui daftar periksa tutup buku."),f()}},onSelectRow(e){var a;i.selectedRowKey=e,i.analystDrawerOpen=!0,$a(i,_e,!0)||f(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus({preventScroll:!0})},onOpenAnalystDrawer(){var e;i.analystDrawerOpen=!0,$a(i,_e,!0)||f(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus({preventScroll:!0})},onCloseAnalystDrawer(){i.analystDrawerOpen=!1,$a(i,_e,!1)||f(),hi()},onSelectLedgerIdx(e){i.selectedLedgerIdx=e,$a(i,_e,!0)||f()},onUpdateRowNote(e,a,t){if(!i.draft)return;const n=i.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,i.draft.row_notes[e]=n,gn()},onAddCorrection(e){if(!i.draft)return;const a=i.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?i.draft.corrections[a]=e:i.draft.corrections.push(e),i.draftDirty=!0,B("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),f()},onRemoveCorrection(e){i.draft&&(i.draft.corrections.splice(e,1),i.draftDirty=!0,f())},onUpdateCandidate(e,a,t){if(!i.draft)return;const n=i.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},i.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(i.draftDirty=!0,f()):gn()},async onAnalyzeFindings(e){if(!(!i.workspace||!i.draft)){e?i.analyzingFindings=!0:i.analyzingAllFindings=!0,f();try{const a=await H.analyzeFindings(i.companyId,i.entityId,i.cycle,i.period,e);let t=0;if(a.findings)for(const[n,s]of Object.entries(a.findings))Array.isArray(s)&&(i.draft.findings[n]=mt(s),t+=1);else a.section&&Array.isArray(a.candidates)?(i.draft.findings[a.section]=mt(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(i.draft.findings[e]=mt(a.candidates),t=1);t>0?(i.draftDirty=!0,B("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):B("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(Y(a))return;B("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{i.analyzingFindings=!1,i.analyzingAllFindings=!1,f()}}},async onSaveDraft(){if(!(!i.workspace||!i.draft))try{const e=await H.saveDraft(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp,draft:i.draft});i.workspace.revision=e.revision,i.draftDirty=!1,i.conflict409=null,xe(),B("ok",`Draf revisi ${e.revision} tersimpan.`),f()}catch(e){if(Y(e))return;if(e instanceof Xe&&e.status===409){i.conflict409=e.detail,B("error",e.detail),f();return}B("error",e instanceof Error?e.message:"Gagal menyimpan draf."),f()}},onTogglePdf(e){i.pdfPref=e,B("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),f()},async onApproveCorrections(){if(i.workspace)try{const e=await H.approveCorrections(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp});B("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),xe(),await Oe(!0,!0)}catch(e){if(Y(e))return;B("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),f()}},async onRunChecks(){if(i.workspace)try{const e=await H.runChecks(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,pdf:i.pdfPref,source_stamp:i.workspace.source_stamp});i.lastRun=e,i.workspace.report=e.report,xe(),B(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),f()}catch(e){if(Y(e))return;B("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),f()}},onOpenReporting(){Ie.onSelectTab("reporting")},async onSubmitApproval(e,a){var t;if(!(!i.workspace||(t=i.session)!=null&&t.is_demo||i.approvalSubmitting)&&!(i.draftDirty||i.conflict409)){i.approvalSubmitting=!0,f();try{const n=await H.submitApprovalTicket({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period,action_type:e,expected_revision:i.workspace.revision,...a?{run_id:a}:{}}),s=e==="publish_report"?"penerbitan laporan resmi":"pengesahan koreksi";B("ok",`Tiket persetujuan ${n.ticket.ticket_code} untuk ${s} berhasil diajukan (${n.wa_notified_count} penerima WhatsApp diberitahu).`),await ta()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Pengajuan persetujuan gagal dikirim.")}finally{i.approvalSubmitting=!1,f()}}}},Pe={onReloadTrends:()=>Je(!0),async onSelectMetric(e){i.trendsMetric=e,i.trendsFocusedIdx=null,await Je()},onSelectMixMode(e){i.trendsMixMode=e,Ye(i,Pe)||f()},async onSelectBridgeMode(e){i.trendsBridgeMode=e,await Je()},onSelectMobSuppView(e){i.trendsMobSuppView=e,Ye(i,Pe)||f()},onSelectMobBridgeView(e){i.trendsMobBridgeView=e,Ye(i,Pe)||f()},onSelectFocusedIdx(e){i.trendsFocusedIdx=e,Ye(i,Pe)||f()},onExportXlsx:jl,onOpenDrilldown:Fl,onCloseDrilldown(){i.trendsDrawerOpen=!1,Qa(i,Pe)||f()},onAskFiannce(e){i.trendsDrawerOpen=!1,Qa(i,Pe),Sa(),Ie.onToggleAssistant(!0);const a=`Jelaskan rincian dan penyebab perubahan untuk ${e.title} (${e.accountKey}) pada ${e.subtitle}.`;Ie.onSendAssistantMessage(a)}};function fn(e){if(i.activeTab==="monitoring"){Ks(e,i,{onReload:Ne,async onDateRangeChange(a,t){i.monDateError=null,i.monStartDate=a,i.monEndDate=t,await Ne()},onDateValidationError(a){i.monDateError=a,f()},async onChartModeChange(a){var n,s,r,o;if(i.monChartMode=a,a==="monthly"){const d=Date.parse(`${i.monStartDate}T00:00:00Z`),c=Date.parse(`${i.monEndDate}T00:00:00Z`);if((Number.isFinite(d)&&Number.isFinite(c)?(c-d)/864e5:0)<58&&(i.monStartDate!=="2026-01-01"||i.monEndDate!=="2026-12-31")){i.monDateError=null,i.monStartDate="2026-01-01",i.monEndDate="2026-12-31",await Ne();return}}const t=a==="monthly"?((s=(n=i.monOverview)==null?void 0:n.monthly_series)==null?void 0:s.length)??0:a==="daily"?((r=i.monOverview)==null?void 0:r.daily_series.length)??0:((o=i.monOverview)==null?void 0:o.weekly_series.length)??0;i.monChartIdx=Math.max(0,t-1),f()},onSelectChartIdx(a){i.monChartIdx=a,f()},async onFilterPayables(a,t){i.monStatusFilter=a,i.monSearch=t,await Ne()},onSelectInvoice(a){var t;i.monSelectedInvoiceId=a,i.monDrawerOpen=!0,$t(i)||f(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus({preventScroll:!0})},onCloseInvoiceDrawer(){i.monDrawerOpen=!1,$t(i)||f(),yi()},onChangeKpiSlots:on,async onDecideInvoiceDraft(a,t,n){try{await H.decideMonitoringInvoiceDraft(i.companyId,i.entityId,a,{action:t,note:n}),B("ok",t==="approve"?"Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan.":"Draf faktur WhatsApp telah ditolak."),await Ne()}catch(s){if(Y(s))return;B("error",s instanceof Error?s.message:"Gagal memproses keputusan draf faktur."),f()}},onSelectMonOpsTab(a){i.monOpsTab=a,f()},async onImportBankStatement(a,t){try{const n=await H.importBankStatements(i.companyId,i.entityId,{source_format:t,content_text:a});B("ok",`Mutasi ${n.source_format.toUpperCase()}: ${n.inserted_count} baris diimpor, ${n.auto_matched_count} cocok otomatis, ${n.skipped_duplicate_count} duplikat dilewati.`),await Ne()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal mengimpor mutasi bank."),f()}},async onConfirmBankMatch(a,t,n){try{await H.confirmBankMatch(i.companyId,i.entityId,{statement_line_id:a,target_type:"manual",target_ref:n,status:t}),B("ok","Status rekonsiliasi mutasi bank berhasil diperbarui."),await Ne()}catch(s){if(Y(s))return;B("error",s instanceof Error?s.message:"Gagal memperbarui rekonsiliasi bank."),f()}}});return}if(i.activeTab==="admin"){const a=()=>{if(Re){const t=document.getElementById(Re);Re=null,t==null||t.focus({preventScroll:!0})}};Es(e,i,{onSelectAdminTab(t){var n;if(i.adminTab=t,i.adminDrawer=null,i.adminModal=null,f(),t==="llm")i.adminLlmSubTab==="profiles"&&i.adminLlmProfiles.length===0?ua():i.adminLlmSubTab==="context"&&i.adminContextEntries.length===0?ca():i.adminLlmSubTab==="traces"&&!i.adminLlmTraces?ut():i.adminLlmSubTab==="knowledge"&&(i.adminKnowledgeDocs.length===0||i.adminSemanticMetrics.length===0)&&ka();else if(t==="alerts"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;ct(s),Ha(),pt()}},onSelectAdminLlmSubTab(t){i.adminLlmSubTab=t,i.adminContextEditingId=null,i.adminExpandedTraceId=null,f(),t==="profiles"&&i.adminLlmProfiles.length===0?ua():t==="context"&&i.adminContextEntries.length===0?ca():t==="traces"?ut():t==="knowledge"&&ka()},onReloadAdminContext:ca,onStartEditAdminContext(t){var n;i.adminContextEditingId=t,f(),t&&((n=document.getElementById("adm-ctx-title"))==null||n.focus({preventScroll:!0}))},async onCreateAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,f();try{await H.createAdminContext(t),i.adminContextEditingId=null,B("ok","Entri konteks perusahaan berhasil ditambahkan."),await ca()}catch(n){if(Y(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menambah konteks perusahaan.",B("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},async onUpdateAdminContext(t,n){i.adminContextSaving=!0,i.adminContextError=null,f();try{await H.updateAdminContext(t,n),i.adminContextEditingId=null,B("ok","Entri konteks perusahaan berhasil diperbarui."),await ca()}catch(s){if(Y(s))return;i.adminContextError=s instanceof Error?s.message:"Gagal memperbarui konteks perusahaan.",B("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},async onDeleteAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,f();try{await H.deleteAdminContext(t),i.adminContextEditingId===t&&(i.adminContextEditingId=null),B("ok","Entri konteks perusahaan berhasil dihapus."),await ca()}catch(n){if(Y(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menghapus konteks perusahaan.",B("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},onReloadAdminTraces:ut,onToggleTraceExpand(t){i.adminExpandedTraceId=i.adminExpandedTraceId===t?null:t,f()},onReloadAdminKnowledge:ka,async onCreateKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,f();try{const n=await H.createKnowledgeDoc(t);B("ok",`Dokumen "${n.doc.title}" berhasil disimpan (${n.chunk_count} potongan terindeks).`),await ka()}catch(n){if(Y(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menambah dokumen pengetahuan.",B("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,f()}},async onDeleteKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,f();try{await H.deleteKnowledgeDoc(t),B("ok","Dokumen pengetahuan perusahaan berhasil dihapus."),await ka()}catch(n){if(Y(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menghapus dokumen pengetahuan.",B("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,f()}},onSelectAdminAlertsSubTab(t){var n;if(i.adminAlertsSubTab=t,f(),t==="rules"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;i.alertRules.length===0&&ct(s)}else t==="gateway_scheduler"&&(i.adminScheduler||Ha(),i.adminBotStatus||pt())},onReloadAdmin:na,onReloadBotStatus:pt,onFilterUsers(t){const n=document.activeElement,s=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminUserSearch=t.q),t.status!==void 0&&(i.adminUserStatusFilter=t.status),t.entity_id!==void 0&&(i.adminUserEntityFilter=t.entity_id),f(),s){const o=document.getElementById(s);o==null||o.focus({preventScroll:!0}),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onFilterEntities(t){const n=document.activeElement,s=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminEntitySearch=t.q),t.level!==void 0&&(i.adminEntityLevelFilter=t.level),t.status!==void 0&&(i.adminEntityStatusFilter=t.status),f(),s){const o=document.getElementById(s);o==null||o.focus({preventScroll:!0}),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onOpenDrawer(t,n){n&&(Re=n),i.adminDrawer=t,f()},onCloseDrawer(){i.adminDrawer=null,f(),a()},onOpenModal(t,n){n&&(Re=n),i.adminModal=t,f()},onCloseModal(){i.adminModal=null,f(),a()},async onCreateUser(t){try{await H.createAdminUser(t),i.adminDrawer=null,B("ok",`Operator ${t.username} berhasil ditambahkan.`),await na()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal menambahkan operator."),f()}},async onUpdateUser(t,n){i.adminUserSavingId=t,f();try{const s=await H.updateAdminUser(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?s.user:r),i.adminDrawer=null,i.adminModal=null,B("ok",`Data operator ${s.user.username} berhasil diperbarui.`)}catch(s){if(Y(s))return;B("error",s instanceof Error?s.message:"Gagal memperbarui operator.")}finally{i.adminUserSavingId=null,f()}},async onDeleteUser(t){try{const n=await H.deleteAdminUser(t);i.adminUsers=i.adminUsers.filter(s=>s.user_id!==t),i.adminModal=null,B("ok",`Operator ${n.username} berhasil dihapus permanen.`)}catch(n){if(Y(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal menghapus operator.")}finally{f()}},async onCreateEntity(t){try{await H.upsertAdminEntity(t),i.adminDrawer=null,xe();const n=await H.getSession().catch(()=>null);n&&(i.session=n),B("ok",`Entitas ${t.entity_name} berhasil ditambahkan.`),await na()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal menambahkan entitas."),f()}},async onUpdateEntity(t,n){try{await H.updateAdminEntity(t,n),i.adminDrawer=null,i.adminModal=null,xe();const s=await H.getSession().catch(()=>null);s&&(i.session=s),B("ok",`Entitas ${t} berhasil diperbarui.`),await na()}catch(s){if(Y(s))return;i.adminModal=null,B("error",s instanceof Error?s.message:"Gagal memperbarui entitas."),f()}},async onDeleteEntity(t){try{const n=await H.deleteAdminEntity(t);i.adminModal=null,xe();const s=await H.getSession().catch(()=>null);s&&(i.session=s),B("ok",`Entitas ${n.entity_name} berhasil dihapus permanen.`),await na()}catch(n){if(Y(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal menghapus entitas."),f()}},async onCreateLlmProfile(t){i.adminLlmSaving=!0,f();try{const n=await H.createAdminLlmProfile(t);i.adminDrawer=null,B("ok",`Profil LLM ${n.profile.profile_name} berhasil ditambahkan.`),await ua()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal menambahkan profil LLM.")}finally{i.adminLlmSaving=!1,f()}},async onUpdateLlmProfile(t,n){i.adminLlmSaving=!0,f();try{const s=await H.updateAdminLlmProfile(t,n);i.adminDrawer=null,B("ok",`Profil LLM ${s.profile.profile_name} berhasil diperbarui.`),await ua()}catch(s){if(Y(s))return;B("error",s instanceof Error?s.message:"Gagal memperbarui profil LLM.")}finally{i.adminLlmSaving=!1,f()}},async onDeleteLlmProfile(t){try{await H.deleteAdminLlmProfile(t),i.adminModal=null,B("ok","Profil LLM berhasil dihapus."),await ua()}catch(n){if(Y(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal menghapus profil LLM."),f()}},async onTestLlmProfile(t){i.adminLlmTestingProfileId=t,f();try{const n=await H.testAdminLlmProfile(t);B(n.ok?"ok":"warn",n.message),await ua()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal menguji koneksi profil LLM.")}finally{i.adminLlmTestingProfileId=null,f()}},async onResetLlmDeterministic(){try{const t=await H.resetAdminLlmProfilesDeterministic();i.adminLlmProfiles=t.profiles,i.adminLlmChain=t.chain,i.adminModal=null,B("ok","Penyedia LLM aktif dikembalikan ke Mode Deterministik.")}catch(t){if(Y(t))return;i.adminModal=null,B("error",t instanceof Error?t.message:"Gagal mereset penyedia LLM.")}finally{f()}},async onSelectAdminAlertEntity(t){i.adminAlertEntityId=t,await ct(t)},async onSaveAlertRules(t,n){i.alertRulesSaving=!0,f();try{const s=await H.updateAlertRules(i.companyId,t,{rules:n});i.alertRulesCanEdit=s.can_edit??i.alertRulesCanEdit,i.alertRulesIsCustomized=!!(s.is_customized??!0),i.alertRules=s.rules,s.wa_binding&&(i.waBinding=s.wa_binding),B("ok",`Pengaturan 5 aturan pengingat untuk ${t} berhasil disimpan.`)}catch(s){if(Y(s))return;B("error",s instanceof Error?s.message:"Gagal menyimpan pengaturan pengingat.")}finally{i.alertRulesSaving=!1,f()}},async onResetAlertRules(t){try{const n=await H.resetAlertRules(i.companyId,t);i.alertRulesIsCustomized=!!(n.is_customized??!1),i.alertRules=n.rules,i.adminModal=null,B("ok",`Aturan pengingat ${t} dikembalikan ke bawaan sistem.`)}catch(n){if(Y(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal mereset aturan pengingat.")}finally{f()}},async onCloneAlertRules(t,n){try{const s=await H.cloneAlertRules(i.companyId,t,n);i.adminModal=null,B("ok",`Aturan pengingat berhasil disalin ke ${s.count} entitas.`)}catch(s){if(Y(s))return;i.adminModal=null,B("error",s instanceof Error?s.message:"Gagal menyalin aturan pengingat.")}finally{f()}},async onBindAdminUserWa(t,n,s){i.adminWaSavingUserId=t,f();try{const r=await H.bindAdminUserWhatsapp(t,{whatsapp_e164:n,...s??{}});i.adminUsers=i.adminUsers.map(o=>o.user_id===t?{...o,wa_bound:r.bound,wa_masked_number:r.masked_number,wa_preferences:r.wa_preferences??o.wa_preferences}:o),i.adminDrawer=null,B("ok",`Nomor WhatsApp ${r.masked_number??""} berhasil ditautkan untuk operator.`)}catch(r){if(Y(r))return;B("error",r instanceof Error?r.message:"Gagal menautkan nomor WhatsApp operator.")}finally{i.adminWaSavingUserId=null,f()}},async onUpdateAdminUserWaPrefs(t,n){i.adminWaSavingUserId=t,f();try{const s=await H.updateAdminUserWhatsappPreferences(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?{...r,wa_bound:s.bound,wa_masked_number:s.masked_number,wa_preferences:s.wa_preferences??r.wa_preferences}:r),i.adminDrawer=null,B("ok","Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.")}catch(s){if(Y(s))return;B("error",s instanceof Error?s.message:"Gagal menyimpan preferensi pesan otonom WhatsApp.")}finally{i.adminWaSavingUserId=null,f()}},async onUnbindAdminUserWa(t){i.adminWaSavingUserId=t,f();try{await H.unbindAdminUserWhatsapp(t),i.adminUsers=i.adminUsers.map(n=>n.user_id===t?{...n,wa_bound:!1,wa_masked_number:null}:n),i.adminModal=null,B("info","Tautan nomor WhatsApp operator telah dicabut.")}catch(n){if(Y(n))return;i.adminModal=null,B("error",n instanceof Error?n.message:"Gagal mencabut tautan WhatsApp operator.")}finally{i.adminWaSavingUserId=null,f()}},async onTestAdminUserWa(t){i.adminWaTestingUserId=t,f();try{const n=await H.testAdminUserWhatsapp(t);B(n.ok?"ok":"warn",n.message)}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal mengirim pesan uji WhatsApp.")}finally{i.adminWaTestingUserId=null,f()}},async onSaveScheduler(t){i.adminSchedulerSaving=!0,f();try{i.adminScheduler=await H.updateAdminScheduler(t),B("ok","Pengaturan penjadwal otomatis WIB berhasil disimpan.")}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan penjadwal WIB.")}finally{i.adminSchedulerSaving=!1,f()}},async onRunSchedulerNow(t,n,s){i.adminSchedulerRunningJob=t,f();try{const r=await H.runAdminSchedulerNow({job_type:t,entity_id:s??null,dry_run:n});B(r.status==="ok"?"ok":"warn",r.summary),await Ha()}catch(r){if(Y(r))return;B("error",r instanceof Error?r.message:"Gagal menjalankan pekerjaan penjadwal.")}finally{i.adminSchedulerRunningJob=null,f()}},onToggleSchedulerDryRun(t){i.adminSchedulerDryRun=t},onReloadScheduler:Ha});return}if(i.activeTab==="planning"){al(e,i,{onReload:async()=>{await Promise.all([Ke(),He()])},async onSelectMode(a){i.planMode=a,i.planSubView=a,i.planCommitModalOpen=!1,i.feedback=null,await Ke()},onSelectSubView(a){if(i.planCommitModalOpen=!1,i.feedback=null,a==="whatif"){i.planSubView="whatif",f(),Rt();return}const t=i.planMode!==a;i.planSubView=a,i.planMode=a,t||!i.planData?Ke():f()},onRunSimulation:Kl,onReloadWorkspace:()=>(xe(),Oe(!0,!0)),async onSelectFiscalYear(a){i.planFiscalYear=a;const t=i.planCutoffPeriod.slice(5,7)||"09";i.planCutoffPeriod=`${a}-${t}`,i.planCommitModalOpen=!1,await Ke()},async onSelectCutoff(a){i.planCutoffPeriod=a,await Ke()},async onSelectCadence(a){i.planCadence=a,await Ke()},onSelectScenario(a){i.planScenarioKey=a,Va(),f()},onToggleDock(a){i.planDockOpen=a,f()},onSelectDockTab(a){i.planDockTab=a,f(),a==="sources"&&!i.planSourceData&&He()},onToggleGroup(a){i.planCollapsedGroups[a]=!i.planCollapsedGroups[a],f()},onChangeDriver(a,t){vi(i.planDraftDrivers,a,t),i.planDirty=!0},onSelectMethod(a){i.planDraftMethod=a,i.planDraftMethodConfig&&(i.planMode==="budget"?i.planDraftMethodConfig.budget_method=a:i.planDraftMethodConfig.forecast_method=a),i.planDirty=!0,f()},onChangeZbbPackage(a,t,n){if(!i.planDraftMethodConfig)return;const s=i.planDraftMethodConfig.zbb_packages.find(r=>r.key===a);if(s){if(t==="monthly_idr"){const r=I(n);if(r===null)return;s.monthly_idr=Math.max(0,r*1e6).toFixed(2);const o=i.planDraftMethodConfig.zbb_packages.reduce((d,c)=>d+(I(c.monthly_idr)??0),0);i.planDraftMethodConfig.zbb_total_monthly_idr=o.toFixed(2)}else s.justification=n.slice(0,180);i.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!i.planDraftMethodConfig)return;const n=I(t);n!==null&&(a==="fixed_opex_monthly_idr"?i.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):i.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),i.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!i.planDraftMethodConfig)return;const n=I(t);n!==null&&(i.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),i.planDirty=!0)},onChangeCellOverride(a,t,n){const s=I(n);if(s===null)return;const r=(s*1e6).toFixed(2),o=i.planDraftOverrides[a]??{};i.planDraftOverrides[a]={...o,[t]:r},i.planDirty=!0,f()},async onSaveScenario(){var t,n;const a=((t=i.planData)==null?void 0:t.scenarios.find(s=>s.scenario_key===i.planScenarioKey))??((n=i.planData)==null?void 0:n.scenarios[0]);if(a){i.planSaving=!0,f();try{const s=Dl(a),r=await H.savePlanningScenario(i.companyId,i.entityId,i.planScenarioKey,s);mn(r.scenario,r.scenario_comparison),Va(),B("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(s){if(Y(s))return;B("error",s instanceof Error?s.message:"Gagal menyimpan draf perencanaan.")}finally{i.planSaving=!1,f()}}},async onAutoFill(a,t,n){var s,r,o;i.planSaving=!0,f();try{const d=!!((r=(s=i.planData)==null?void 0:s.scored_drivers)!=null&&r.length||(o=i.planData)!=null&&o.plan_mode),c={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};d&&(c.plan_mode=i.planMode,c.cadence=i.planCadence),i.planDraftMethodConfig&&(c.method_config={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(h=>({key:h.key,label:h.label,coa_code:h.coa_code,monthly_idr:h.monthly_idr,justification:h.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}});const u=await H.autoFillPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,c);mn(u.scenario,u.scenario_comparison),Va();const p=u.scenario.summary.active_forecast_months;B("ok",`Isi cepat (${u.strategy}) selesai diterapkan pada ${p} bulan.`)}catch(d){if(Y(d))return;B("error",d instanceof Error?d.message:"Gagal menjalankan isi cepat.")}finally{i.planSaving=!1,f()}},onToggleCommitModal(a){var t;i.planCommitModalOpen=a,f(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus({preventScroll:!0}))},async onCommitVersion(a,t){i.planSaving=!0,f();try{const n=await H.commitPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,basis_type:a,note:t||void 0});i.planCommitModalOpen=!1,i.workspace=null,xe(),B("ok",a==="budget"?`Anggaran Resmi FY ${i.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await Ke()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{i.planSaving=!1,f()}},async onUpdateSourceMode(a,t){try{await H.updateSourceMode(i.companyId,i.entityId,{source_type:a,...t??{}}),B("ok",`Pengaturan sumber data (${a}) berhasil disimpan.`),await He()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan sumber data."),f()}},async onTriggerLiveSync(a,t){i.planLiveSyncBusy=!0,f();try{const n=await H.syncLiveSource(i.companyId,i.entityId,{source_type:a,test_only:t});i.planLiveSyncResult=n,n.status==="preview_ready"&&n.preview&&(i.planUploadPreview=n.preview),!t&&n.ok&&xe(),B(n.ok?"ok":"warn",n.message),await He()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal menjalankan sinkronisasi sumber data live.")}finally{i.planLiveSyncBusy=!1,f()}},async onUploadPreview(a,t,n,s,r){try{const o=await H.uploadSourcePreview(i.companyId,i.entityId,{filename:a,source_format:t,default_period_id:n,content_text:s,content_base64:r});i.planUploadPreview=o,B(o.ready_to_commit?"ok":"warn",`Pratinjau ${o.filename}: ${o.valid_row_count} baris valid, ${o.unmapped_row_count} belum terpetakan.`),f()}catch(o){if(Y(o))return;B("error",o instanceof Error?o.message:"Gagal memproses pratinjau berkas."),f()}},async onCommitUpload(a){try{const t=await H.commitSourceUpload(i.companyId,i.entityId,a,{allow_partial:!1});i.planUploadPreview=null,xe();const n=t.rows_written??t.valid_row_count??0;B("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([He(),Ke()])}catch(t){if(Y(t))return;B("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),f()}},async onSyncErp(a){var t,n;try{const s=(n=(t=i.planSourceData)==null?void 0:t.oauth_connections)==null?void 0:n[a],r=s!=null&&s.connected?"fetch_trial_balance":"check_connection",o=await H.syncErpSource(i.companyId,i.entityId,{source_type:a,action:r,period_id:i.period.length===7?i.period:"2026-09"});i.planErpResult=o,r==="fetch_trial_balance"&&xe(),B("info",o.message),f()}catch(s){if(Y(s))return;B("error",s instanceof Error?s.message:"Gagal menguji koneksi ERP."),f()}},async onConnectErpSandbox(a){try{const t=await H.startErpOAuth(i.companyId,i.entityId,a,"sandbox"),n=await H.completeErpOAuth(i.companyId,i.entityId,a,t.state,"sandbox-code");B("ok",n.message),await He()}catch(t){if(Y(t))return;B("error",t instanceof Error?t.message:"Gagal mengaktifkan Mode Sandbox ERP."),f()}},async onDisconnectErpOAuth(a){try{await H.disconnectErpOAuth(i.companyId,i.entityId,a),B("info","Koneksi OAuth ERP telah diputuskan."),await He()}catch(t){if(Y(t))return;B("error",t instanceof Error?t.message:"Gagal memutuskan koneksi OAuth ERP."),f()}}});return}if(i.activeTab==="analyst"){Ds(e,i,_e);return}if(i.activeTab==="trends"){pi(e,i,Pe);return}fl(e,i,{onSelectChapter(a){i.repChapter=a,f()},onSelectNeracaView(a){i.repNeracaView=a,f()},onSelectPrintOrientation(a){i.printOrientation=a,Et(a),f()},onChangeKpiSlots:on,onSelectPublication:pn,async onPublish(a){if(i.workspace)try{const t=await H.publish(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,run_id:a});xe(),await Oe(!0,!0),await pn(t.id),B("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),f()}catch(t){if(Y(t))return;B("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),f()}},onSelectTrendIdx(a){i.repTrendIdx=a,f()},onSelectWaterfallIdx(a){i.repWaterfallIdx=a,f()},onTriggerPrint(a){Et(i.printOrientation),gl(i,a)&&(Ll(i.printOrientation),window.print())},onToggleWaPanel(){i.repWaPanelOpen=!i.repWaPanelOpen,f()},onToggleWaApproved(a){i.repWaApproved=a,f()},async onNotifyWa(a,t){try{const n=await H.notifyPublicationWa(i.companyId,i.entityId,i.cycle,i.period,a,{wa_distribution_approved:i.repWaApproved,dry_run:t});i.repWaPreview=n,B(n.mode==="blocked"?"warn":"ok",t?"Pratinjau pesan WhatsApp bebas PII berhasil dibuat.":n.mode==="sent"?"Ringkasan laporan resmi berhasil dikirim via WhatsApp.":`Pengiriman WhatsApp tertahan (${n.gateway_status}).`),f()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal memproses notifikasi WhatsApp."),f()}},async onDownloadXlsx(a,t){try{const n=`veriFAT_${i.entityId}_${i.period}_v${t}.xlsx`;await H.downloadPublicationXlsx(i.companyId,i.entityId,i.cycle,i.period,a,n),B("ok",`Berkas Excel (${n}) berhasil diunduh.`),f()}catch(n){if(Y(n))return;B("error",n instanceof Error?n.message:"Gagal mengunduh berkas Excel."),f()}},async onOpenDrilldown(a){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,f();try{i.drilldownData=await H.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,a)}catch(t){if(Y(t))return;B("error",t instanceof Error?t.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,f()}},onCloseDrilldown(){i.drilldownOpen=!1,f()}})}function f(){var g;const e=!!i.session&&ra===i.activeTab,a=!!i.session&&ra!==i.activeTab;if(ra=i.session?i.activeTab:null,!e){if(De=null,ea=0,ga=!1,Vt(Ca,i,Ie,fn,a),i.session&&window.scrollY>0){la=!0;try{window.scrollTo(0,0)}finally{la=!1}}return}const t=window.scrollY,n=((g=document.getElementById("workspace-slot"))==null?void 0:g.getBoundingClientRect().height)??0,s=Array.from(document.querySelectorAll(".unit-pulse-strip, .table-scroll")).map(y=>y.scrollLeft),r=document.getElementById("assistant-messages"),o=r?r.scrollTop:null,d=r?r.scrollHeight-r.scrollTop-r.clientHeight<=80:!0,c=document.getElementById("assistant-input"),u=c?{value:c.value,start:c.selectionStart,end:c.selectionEnd,focused:document.activeElement===c}:null,p=Pl();p&&(De===null&&(De=t),ea=Math.max(ea,Math.round(n)));const h=!ga&&De!==null?De:t;Vt(Ca,i,Ie,fn,a);const _=document.getElementById("workspace-slot");if(p?_&&ea>0&&(_.style.minHeight=`${ea}px`):(_&&(_.style.minHeight=""),De=null,ea=0,ga=!1),h>0||window.scrollY!==h){la=!0;try{window.scrollTo(0,h)}finally{la=!1}}const m=document.querySelectorAll(".unit-pulse-strip, .table-scroll");if(s.forEach((y,A)=>{const x=m[A];x&&y>0&&(x.scrollLeft=y)}),!d&&o!==null){const y=document.getElementById("assistant-messages");y&&(y.scrollTop=o)}if(u){const y=document.getElementById("assistant-input");if(y&&(y.value!==u.value&&(y.value=u.value),u.focused&&!y.disabled&&(y.focus({preventScroll:!0}),u.start!==null&&u.end!==null)))try{y.setSelectionRange(u.start,u.end)}catch{}}}document.addEventListener("click",e=>{if(i.unitPopoverOpen){const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(i.unitPopoverOpen=!1,yt(!1))}if(i.analystDropdownOpen){const a=document.getElementById("analyst-menu-wrap");a&&!a.contains(e.target)&&(i.analystDropdownOpen=!1,ht(!1))}});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(i.adminModal){if(i.adminModal=null,f(),Re){const n=document.getElementById(Re);Re=null,n==null||n.focus({preventScroll:!0})}return}if(i.adminDrawer){if(i.adminDrawer=null,f(),Re){const n=document.getElementById(Re);Re=null,n==null||n.focus({preventScroll:!0})}return}if(i.assistantOpen){Ie.onToggleAssistant(!1);return}if(i.notifDrawerOpen){Ie.onToggleNotifDrawer(!1);return}if(i.analystDropdownOpen){Ie.onToggleAnalystDropdown(!1);return}if(i.unitPopoverOpen){Ie.onToggleUnitPopover(!1);return}if(i.trendsDrawerOpen){Pe.onCloseDrilldown();return}if(i.mobileAnalystSheetOpen){Ie.onToggleMobileAnalystSheet(!1);return}if(i.monDrawerOpen){i.monDrawerOpen=!1,$t(i)||f(),yi();return}if(i.analystDrawerOpen){i.analystDrawerOpen=!1,$a(i,_e,!1)||f(),hi();return}if(i.planCommitModalOpen){i.planCommitModalOpen=!1,f(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus({preventScroll:!0});return}if(i.planDockOpen){i.planDockOpen=!1,f(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus({preventScroll:!0});return}if(i.drilldownOpen){i.drilldownOpen=!1,f();return}i.mobileSheetOpen&&Ie.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{bi()});Et(i.printOrientation);f();Bl();
