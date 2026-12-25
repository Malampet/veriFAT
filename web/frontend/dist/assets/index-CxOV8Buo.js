var li=Object.defineProperty;var ri=(e,a,t)=>a in e?li(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var Ja=(e,a,t)=>ri(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))n(s);new MutationObserver(s=>{for(const r of s)if(r.type==="childList")for(const o of r.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&n(o)}).observe(document,{childList:!0,subtree:!0});function t(s){const r={};return s.integrity&&(r.integrity=s.integrity),s.referrerPolicy&&(r.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?r.credentials="include":s.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function n(s){if(s.ep)return;s.ep=!0;const r=t(s);fetch(s.href,r)}})();class We extends Error{constructor(t,n){super(n);Ja(this,"status");Ja(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const ot="/api/v1";let Ze=null;const $a=new Map,Xa=new Set;function ga(e){Ze=e,e||$a.clear()}function oi(e){const a=$a.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return $a.set(e,t),t}function di(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===429?"Permintaan sebelumnya masih diproses. Mohon tunggu hingga selesai.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function H(e,a={}){const{method:t="GET",body:n,auth:s=!0,idempotencySlot:r,lockKey:o}=a;if(o){if(Xa.has(o))throw new We(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");Xa.add(o)}try{const d={Accept:"application/json"};n!==void 0&&(d["Content-Type"]="application/json"),s&&Ze&&(d.Authorization=`Bearer ${Ze}`),r&&(d["Idempotency-Key"]=oi(r));let c;try{c=await fetch(`${ot}${e}`,{method:t,headers:d,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new We(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let m=null;try{m=await c.json()}catch{m=null}if(!c.ok){const p=m&&typeof m=="object"&&"detail"in m&&typeof m.detail=="string"?m.detail:di(c.status);throw r&&c.status!==503&&c.status<500&&$a.delete(r),new We(c.status,p)}return r&&$a.delete(r),m}finally{o&&Xa.delete(o)}}function Ae(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}function Dt(e){const a=new URLSearchParams;return a.set("company_id",e.company_id),a.set("entity_id",e.entity_id),a.set("cycle",e.cycle),e.period_id&&a.set("period_id",e.period_id),a.set("range_months",String(e.range_months??6)),a.set("metric",e.metric??"revenue"),a.set("bridge_mode",e.bridge_mode??"span"),a.toString()}const U={async login(e){const a=await H("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return ga(a.access_token),a},async logout(){try{return await H("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{ga(null)}},getSession(){return H("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const s=n.toString()?`?${n.toString()}`:"";return H(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${s}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const s=n.toString()?`?${n.toString()}`:"";return H(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${s}`)},getWorkspace(e,a,t,n){return H(Ae(e,a,t,n))},saveDraft(e,a,t,n,s){return H(`${Ae(e,a,t,n)}/draft`,{method:"PUT",body:s,lockKey:"work:draft"})},approveCorrections(e,a,t,n,s){const r=`approve:${e}:${a}:${t}:${n}:${s.expected_revision}`;return H(`${Ae(e,a,t,n)}/approve`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:approve"})},simulate(e,a,t,n,s){return H(`${Ae(e,a,t,n)}/simulate`,{method:"POST",body:s,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,s){const r=s?{section:s}:{};return H(`${Ae(e,a,t,n)}/analyze-findings`,{method:"POST",body:r,lockKey:s?`work:analyze:${s}`:"work:analyze:all"})},runChecks(e,a,t,n,s){const r=`run:${e}:${a}:${t}:${n}:${s.expected_revision}:${s.pdf}`;return H(`${Ae(e,a,t,n)}/runs`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:run"})},publish(e,a,t,n,s){const r=`publish:${e}:${a}:${t}:${n}:${s.run_id}`;return H(`${Ae(e,a,t,n)}/publish`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:publish"})},getPublication(e,a,t,n,s){return H(`${Ae(e,a,t,n)}/publications/${encodeURIComponent(s)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const s=n.toString()?`?${n.toString()}`:"";return H(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},savePlanningScenario(e,a,t,n){return H(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return H(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const s=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return H(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:s,lockKey:`planning:commit:${t}`})},getSources(e,a){return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const s=`sources:commit:${e}:${a}:${t}`;return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:s,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})},syncLiveSource(e,a,t){return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/live-sync`,{method:"POST",body:t??{},lockKey:"sources:live-sync"})},getMonitoringInvoiceDrafts(e,a,t="all"){const n=t==="all"?"":`?status=${encodeURIComponent(t)}`;return H(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts${n}`)},decideMonitoringInvoiceDraft(e,a,t,n){return H(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts/${encodeURIComponent(t)}/decision`,{method:"POST",body:{action:n.action,note:n.note??""},lockKey:`mon:draft:${t}`})},notifyPublicationWa(e,a,t,n,s,r){return H(`${Ae(e,a,t,n)}/publications/${encodeURIComponent(s)}/notify-wa`,{method:"POST",body:r,lockKey:`pub:wa:${s}`})},getDemoStatus(){return H("/auth/demo-status",{auth:!1})},getOnboardingStatus(){return H("/onboarding/status",{auth:!1})},async bootstrapOnboarding(e){const a=await H("/onboarding/bootstrap",{method:"POST",body:e,auth:!1,lockKey:"onboarding:bootstrap"});return ga(a.access_token),a},async demoLogin(e){const a=await H("/auth/demo-login",{method:"POST",body:{role:e},auth:!1,lockKey:"auth:demo-login"});return ga(a.access_token),a},getAdminUsers(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status),e!=null&&e.entity_id&&e.entity_id!=="all"&&a.set("entity_id",e.entity_id);const t=a.toString()?`?${a.toString()}`:"";return H(`/admin/users${t}`)},deleteAdminUser(e){return H(`/admin/users/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-user:${e}`})},createAdminUser(e){return H("/admin/users",{method:"POST",body:e,lockKey:"admin:create-user"})},updateAdminUser(e,a){return H(`/admin/users/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-user:${e}`})},bindAdminUserWhatsapp(e,a){return H(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"PUT",body:a,lockKey:`admin:wa-bind:${e}`})},updateAdminUserWhatsappPreferences(e,a){return H(`/admin/users/${encodeURIComponent(e)}/whatsapp-preferences`,{method:"PATCH",body:a,lockKey:`admin:wa-prefs:${e}`})},unbindAdminUserWhatsapp(e){return H(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"DELETE",lockKey:`admin:wa-unbind:${e}`})},testAdminUserWhatsapp(e,a){return H(`/admin/users/${encodeURIComponent(e)}/whatsapp-test`,{method:"POST",body:a?{note:a}:{},lockKey:`admin:wa-test:${e}`})},getAdminEntities(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.level&&e.level!=="all"&&a.set("level",e.level),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status);const t=a.toString()?`?${a.toString()}`:"";return H(`/admin/entities${t}`)},updateAdminEntity(e,a){return H(`/admin/entities/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-entity:${e}`})},deleteAdminEntity(e){return H(`/admin/entities/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-entity:${e}`})},upsertAdminEntity(e){return H("/admin/entities",{method:"POST",body:e,lockKey:`admin:entity:${e.entity_id}`})},startErpOAuth(e,a,t,n){return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/start`,{method:"POST",body:{mode:n},lockKey:`oauth:start:${t}`})},completeErpOAuth(e,a,t,n,s="sandbox-code"){return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/complete`,{method:"POST",body:{state:n,code:s},lockKey:`oauth:complete:${t}`})},disconnectErpOAuth(e,a,t){return H(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}`,{method:"DELETE",lockKey:`oauth:del:${t}`})},getMonitoringAr(e,a,t=""){const n=t?`?search=${encodeURIComponent(t)}`:"";return H(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/ar${n}`)},importBankStatements(e,a,t){return H(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-statements/import`,{method:"POST",body:t,lockKey:"mon:bank-import"})},getBankRecon(e,a){return H(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon`)},confirmBankMatch(e,a,t){return H(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon/match`,{method:"POST",body:t,lockKey:`mon:bank-match:${t.statement_line_id}`})},getAccountDrilldown(e,a,t,n,s){return H(`${Ae(e,a,t,n)}/drilldown?account_key=${encodeURIComponent(s)}`)},getCloseChecklist(e,a,t,n){return H(`${Ae(e,a,t,n)}/close-checklist`)},updateCloseChecklistStep(e,a,t,n,s,r,o){return H(`${Ae(e,a,t,n)}/close-checklist/${encodeURIComponent(s)}/${encodeURIComponent(r)}`,{method:"PUT",body:{status:o.status,note:o.note??""},lockKey:`close:${s}:${r}`})},async downloadPublicationXlsx(e,a,t,n,s,r){const o={};Ze&&(o.Authorization=`Bearer ${Ze}`);const d=await fetch(`${ot}${Ae(e,a,t,n)}/publications/${encodeURIComponent(s)}/export.xlsx`,{headers:o});if(!d.ok)throw new We(d.status,"Gagal mengunduh berkas Excel laporan resmi.");const c=await d.blob(),m=URL.createObjectURL(c),p=document.createElement("a");p.href=m,p.download=r,document.body.appendChild(p),p.click(),p.remove(),URL.revokeObjectURL(m)},getNotifications(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.category&&n.set("category",t.category);const s=n.toString()?`?${n.toString()}`:"";return H(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},actOnNotification(e,a,t,n){return H(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,{method:"PATCH",body:n,lockKey:`notif:act:${t}`})},getAlertRules(e,a){return H(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateAlertRules(e,a,t){return H(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"PUT",body:t,lockKey:"alerts:rules:put"})},resetAlertRules(e,a){return H(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"DELETE",lockKey:`alerts:rules:reset:${a}`})},cloneAlertRules(e,a,t){return H(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}/clone`,{method:"POST",body:{target_entity_ids:t},lockKey:`alerts:rules:clone:${a}`})},evaluateAlerts(e,a,t){return H(`/alerts/evaluate/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"POST",body:t??{},lockKey:"alerts:evaluate"})},bindWhatsapp(e){return H("/auth/me/whatsapp-binding",{method:"PUT",body:e,lockKey:"auth:wa-bind"})},unbindWhatsapp(){return H("/auth/me/whatsapp-binding",{method:"DELETE",lockKey:"auth:wa-unbind"})},getContextSummary(e,a,t,n,s){const r=s?`?section_key=${encodeURIComponent(s)}`:"";return H(`${Ae(e,a,t,n)}/context-summary${r}`)},getAdminLlmConfig(){return H("/admin/llm-config")},updateAdminLlmConfig(e){return H("/admin/llm-config",{method:"PUT",body:e,lockKey:"admin:llm-save"})},testAdminLlmConfig(e){return H("/admin/llm-config/test",{method:"POST",body:e??{},lockKey:"admin:llm-test"})},getAdminScheduler(){return H("/admin/scheduler")},updateAdminScheduler(e){return H("/admin/scheduler",{method:"PUT",body:e,lockKey:"admin:scheduler:put"})},runAdminSchedulerNow(e){return H("/admin/scheduler/run-now",{method:"POST",body:e,lockKey:`admin:scheduler:run:${e.job_type}`})},getAdminBotStatus(){return H("/admin/bot-status")},getAdminLlmProfiles(){return H("/admin/llm-profiles")},createAdminLlmProfile(e){return H("/admin/llm-profiles",{method:"POST",body:e,lockKey:"admin:llm-profile:create"})},updateAdminLlmProfile(e,a){return H(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:llm-profile:upd:${e}`})},deleteAdminLlmProfile(e){return H(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:llm-profile:del:${e}`})},testAdminLlmProfile(e){return H(`/admin/llm-profiles/${encodeURIComponent(e)}/test`,{method:"POST",body:{},lockKey:`admin:llm-profile:test:${e}`})},resetAdminLlmProfilesDeterministic(){return H("/admin/llm-profiles/reset-deterministic",{method:"POST",body:{},lockKey:"admin:llm-profile:reset"})},getAdminAuditLogs(e=50){return H(`/admin/audit-logs?limit=${encodeURIComponent(String(e))}`)},sendAssistantChat(e){return H("/assistant/chat",{method:"POST",body:e})},runAnomalyInvestigation(e){return H("/analysis/investigate",{method:"POST",body:e})},listAdminContext(e){const a=new URLSearchParams;e!=null&&e.category&&a.set("category",e.category),(e==null?void 0:e.include_inactive)!==void 0&&a.set("include_inactive",String(e.include_inactive));const t=a.toString();return H(`/admin/context${t?`?${t}`:""}`)},createAdminContext(e){return H("/admin/context",{method:"POST",body:e,lockKey:"admin:context:create"})},updateAdminContext(e,a){return H(`/admin/context/${encodeURIComponent(e)}`,{method:"PUT",body:a,lockKey:`admin:context:upd:${e}`})},deleteAdminContext(e){return H(`/admin/context/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:context:del:${e}`})},listAdminLlmTraces(e=50){return H(`/admin/llm-traces?limit=${encodeURIComponent(String(e))}`)},listEntityContextNotes(e,a,t){const n=new URLSearchParams;t!=null&&t.period_id&&n.set("period_id",t.period_id),(t==null?void 0:t.include_inactive)!==void 0&&n.set("include_inactive",String(t.include_inactive));const s=n.toString();return H(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes${s?`?${s}`:""}`)},createEntityContextNote(e,a,t){return H(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes`,{method:"POST",body:t,lockKey:`work:note:create:${a}`})},updateEntityContextNote(e,a,t,n){return H(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`work:note:upd:${t}`})},deleteEntityContextNote(e,a,t){return H(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"DELETE",lockKey:`work:note:del:${t}`})},submitApprovalTicket(e){const a=`approval:submit:${e.company_id}:${e.entity_id}:${e.cycle}:${e.period_id}:${e.action_type}:${e.expected_revision}:${e.run_id??""}`;return H("/approvals/submit",{method:"POST",body:e,idempotencySlot:a,lockKey:`approval:submit:${e.action_type}`})},listPendingApprovals(e){const a=new URLSearchParams;return a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("status",(e==null?void 0:e.status)??"pending"),a.set("limit",String((e==null?void 0:e.limit)??50)),H(`/approvals/pending?${a.toString()}`)},decideApprovalTicket(e,a){const t=`approval:decide:${e}:${a.decision}`;return H(`/approvals/${encodeURIComponent(e)}/decision`,{method:"POST",body:a,idempotencySlot:t,lockKey:`approval:decide:${e}`})},listKnowledgeDocs(e){const a=new URLSearchParams;return a.set("doc_type",(e==null?void 0:e.doc_type)??""),a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("include_inactive",e!=null&&e.include_inactive?"true":"false"),H(`/admin/knowledge-docs?${a.toString()}`)},createKnowledgeDoc(e){return H("/admin/knowledge-docs",{method:"POST",body:e,lockKey:"admin:knowledge:create"})},deleteKnowledgeDoc(e){return H(`/admin/knowledge-docs/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:knowledge:del:${e}`})},listSemanticMetrics(){return H("/admin/semantic-metrics")},getTrendsEarningsSupplement(e){return H(`/trends/earnings-supplement?${Dt(e)}`)},async downloadTrendsSupplementXlsx(e,a){const t={};Ze&&(t.Authorization=`Bearer ${Ze}`);const n=await fetch(`${ot}/trends/earnings-supplement.xlsx?${Dt(e)}`,{headers:t});if(!n.ok){let d="Gagal mengunduh berkas Excel suplemen tren perubahan.";try{const c=await n.json();typeof(c==null?void 0:c.detail)=="string"&&(d=c.detail)}catch{}throw new We(n.status,d)}const s=await n.blob(),r=URL.createObjectURL(s),o=document.createElement("a");o.href=r,o.download=a,document.body.appendChild(o),o.click(),o.remove(),URL.revokeObjectURL(r)}},ci=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],ln=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function l(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function B(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function za(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,s]=String(t).split("."),r=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!s||/^0+$/.test(s)?r:`${r},${s.replace(/0+$/,"")}`}function z(e,a=!1){const t=B(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${za(Math.abs(t),2)}`}function da(e,a=!1,t="%"){const n=B(e);if(n===null)return"n.a.";const s=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${s}`:`${n<0?"-":a?"+":""}${za(Math.abs(n),2)}${s}`}function oe(e,a=!1,t="%"){return da(e,a,t==="poin persentase"?"pp":t)}const Rt=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function Ve(e){return e?typeof e=="string"?!Rt.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!Rt.has(e.key):!0}function dt(e,a=!1){const t=B(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${za(Math.abs(t),1)} hari`}function ue(e,a,t=!1){const n=B(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?z(n,t):a==="%"||a==="poin persentase"?da(n,t,a):a==="hari"?dt(n,t):`${n<0?"-":t&&n>0?"+":""}${za(Math.abs(n),2)}`}function le(e,a,t=!0){const n=B(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function rn(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2])-1;return`${a?ln[s]:ci[s]} ${n}`}const ui={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function _a(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2]);if(a==="monthly")return rn(e);if(a==="quarterly"){const r=Math.ceil(s/3);return`Q${r} ${n} (${ui[r]})`}return`FY ${n} (Jan s.d. Des ${n})`}function $t(e,a){const t=Array.from(new Set(e)).filter(s=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(s)).sort((s,r)=>r.localeCompare(s));return a==="monthly"?t.map(s=>({value:s,label:rn(s)})):a==="quarterly"?t.filter(r=>{const o=Number(r.slice(5,7));return o===3||o===6||o===9||o===12}).map(r=>({value:r,label:_a(r,"quarterly")})):t.filter(s=>s.endsWith("-12")).map(s=>({value:s,label:_a(s,"annual")}))}function Ua(e,a,t){const n=$t(t,a);if(n.length===0||n.some(r=>r.value===e))return e;const s=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(s){const r=s[1],o=Number(s[2]);if(a==="quarterly"){const d=String(Math.ceil(o/3)*3).padStart(2,"0"),c=`${r}-${d}`;if(n.some(m=>m.value===c))return c}else if(a==="annual"){const d=`${r}-12`;if(n.some(c=>c.value===d))return d}}return n[0].value}function ea(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function be(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${ln[t]} ${a[1]}`}function Bt(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const ct="verifat_kpi_slots_v1",pi='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',mi='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function bi(){try{const e=window.localStorage.getItem(ct);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,s]of Object.entries(a))if(Array.isArray(s)){const r=s.filter(o=>typeof o=="string"&&o.length>0);r.length>0&&(t[n]=r)}return t}catch{return{}}}function gi(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(ct);return}window.localStorage.setItem(ct,JSON.stringify(e))}catch{}}function _t(e,a,t,n,s=4){const r=new Set(t.map(m=>m.key)),o=Math.min(s,t.length),d=[],c=m=>{d.length<o&&r.has(m)&&!d.includes(m)&&d.push(m)};for(const m of e[a]??[])c(m);for(const m of n)c(m);for(const m of t)c(m.key);return d}function fi(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const s=n[a];if(s===t)return{nextKeys:n,swappedIdx:null};const r=n.indexOf(t);return r>=0?(n[a]=t,n[r]=s,{nextKeys:n,swappedIdx:r}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function on(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${l(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${l(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${l(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function dn(e,a){const t=a[0];return e.map(n=>{const s=n.key===t,r=!s&&a.includes(n.key),o=s?"Aktif":r?"Tukar":"";return`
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
      `}).join("")}function cn(e){const a=e.shortTitle??e.title;return`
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
  `}function un(e,a,t){const n=new Map(a.map(d=>[d.key,d])),s=t.map(d=>n.get(d)).filter(d=>!!d);if(s.length===0)return"";const[r,...o]=s;return`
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
            ${on(r)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${dn(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${pi}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${mi}</button>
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
                  ${cn(d)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let ta=null;function pn(e){ta&&(ta(),ta=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(k=>[k.key,k]));let n=[...e.activeKeys],s=null,r=null,o=null;const d=a.querySelector("[data-kpi-hero-inner]"),c=a.querySelector('[data-kpi-slot="0"]'),m=a.querySelector(".kpi-hero-back"),p=a.querySelector("[data-kpi-back-grid]"),f=k=>{k&&(k.classList.remove("is-swapped"),k.offsetWidth,k.classList.add("is-swapped"),window.setTimeout(()=>k.classList.remove("is-swapped"),480))},h=k=>{!d||!c||!m||(d.classList.toggle("is-flipped",k),c.setAttribute("aria-expanded",String(k)),m.setAttribute("aria-hidden",String(!k)))},u=()=>{if(s!==null){const k=a.querySelector(`[data-kpi-slot="${s}"]`);k==null||k.setAttribute("aria-expanded","false")}s=null,r&&(r.remove(),r=null),o&&(o.remove(),o=null)},v=k=>{const b=t.get(n[0]);c&&b&&(c.innerHTML=on(b),c.setAttribute("aria-label",`Ubah metrik utama: ${b.title}`)),p&&(p.innerHTML=dn(e.catalog,n));for(let L=1;L<n.length;L+=1){const E=a.querySelector(`[data-kpi-slot="${L}"]`),D=t.get(n[L]);E&&D&&(E.innerHTML=cn(D),E.setAttribute("aria-label",`Ubah metrik: ${D.shortTitle??D.title}`))}for(const L of k)f(L===0?c:a.querySelector(`[data-kpi-slot="${L}"]`))},y=(k,b,L)=>{const{nextKeys:E,swappedIdx:D}=fi(n,k,b),P=E.some((w,j)=>w!==n[j]);n=E,P&&(e.onChangeSlots(e.scopeKey,[...n]),v(D!==null?[k,D]:[k])),L?h(!1):u()},A=k=>{const b=_t({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=b,e.onChangeSlots(e.scopeKey,null),v(b.map((L,E)=>E)),k?h(!1):u()},S=k=>{if(h(!1),s===k){u();return}u();const b=a.querySelector(`[data-kpi-slot-wrap="${k}"]`),L=a.querySelector(`[data-kpi-slot="${k}"]`);if(!b||!L)return;s=k,L.setAttribute("aria-expanded","true");const E=n[k],D=e.catalog.map(P=>{const w=P.key===E,j=!w&&n.includes(P.key),T=w?"Aktif":j?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${w?"is-active":""}"
            role="option"
            aria-selected="${w}"
            data-kpi-pop-pick="${l(P.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${l(P.shortTitle??P.title)}</span>
              ${T?`<span class="kpi-pop-tag ${w?"is-active":""}">${T}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${l(P.valueText)}</span>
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
        ${D}
      </div>
    `,r.addEventListener("click",P=>{const w=P.target;if(!w)return;const j=w.closest("[data-kpi-pop-pick]");if(j!=null&&j.dataset.kpiPopPick){y(k,j.dataset.kpiPopPick,!1),L.focus();return}if(w.closest('[data-kpi-reset="pop"]')){A(!1),L.focus();return}w.closest('[data-kpi-close="pop"]')&&(u(),L.focus())}),b.appendChild(r)};c==null||c.addEventListener("click",()=>{u(),h(!0)}),c==null||c.addEventListener("keydown",k=>{(k.key==="Enter"||k.key===" ")&&(k.preventDefault(),u(),h(!0))}),m==null||m.addEventListener("click",k=>{const b=k.target;if(!b)return;const L=b.closest("[data-kpi-back-pick]");if(L!=null&&L.dataset.kpiBackPick){y(0,L.dataset.kpiBackPick,!0),c==null||c.focus();return}if(b.closest('[data-kpi-reset="hero"]')){A(!0),c==null||c.focus();return}b.closest('[data-kpi-close="hero"]')&&(h(!1),c==null||c.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(k=>{k.addEventListener("click",()=>{const b=Number(k.dataset.kpiSlot??0);b>=1&&S(b)})});const x=k=>{if(!a.isConnected){C();return}const b=k.target;if(b){if(s!==null&&r&&!r.contains(b)){const L=a.querySelector(`[data-kpi-slot-wrap="${s}"]`);L!=null&&L.contains(b)||u()}d!=null&&d.classList.contains("is-flipped")&&!d.contains(b)&&h(!1)}},_=k=>{var b;if(!a.isConnected){C();return}if(k.key==="Escape")if(s!==null){const L=s;u(),(b=a.querySelector(`[data-kpi-slot="${L}"]`))==null||b.focus()}else d!=null&&d.classList.contains("is-flipped")&&(h(!1),c==null||c.focus())},C=()=>{u(),document.removeEventListener("click",x),document.removeEventListener("keydown",_),ta===C&&(ta=null)};document.addEventListener("click",x),document.addEventListener("keydown",_),ta=C}function mn(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,analystDropdownOpen:!1,mobileSheetOpen:!1,mobileAnalystSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,monInvoiceDrafts:null,monOpsTab:"ap",monArAging:null,monBankRecon:null,planMode:"forecast",planSubView:"budget",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,planLiveSyncResult:null,planLiveSyncBusy:!1,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",openPeriodBasis:"prorata",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,trendsRange:6,trendsMetric:"revenue",trendsMixMode:"rp",trendsBridgeMode:"span",trendsSuppTab:"segments",trendsMobSuppView:"cards",trendsFocusedIdx:null,trendsData:null,trendsLoading:!1,trendsError:null,trendsDrawerOpen:!1,trendsDrawerMeta:null,trendsDrilldownLoading:!1,trendsDrilldownData:null,trendsExporting:!1,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:bi(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0,repWaPanelOpen:!1,repWaApproved:!1,repWaPreview:null,demoStatus:null,onboardingStatus:null,onboardingSubmitting:!1,adminTab:"users",adminAlertsSubTab:"rules",adminLlmSubTab:"profiles",adminContextEntries:[],adminContextLoading:!1,adminContextSaving:!1,adminContextError:null,adminContextEditingId:null,adminLlmTraces:null,adminTracesLoading:!1,adminTracesError:null,adminExpandedTraceId:null,adminKnowledgeDocs:[],adminKnowledgeLoading:!1,adminKnowledgeSaving:!1,adminKnowledgeError:null,adminSemanticVersion:"",adminSemanticMetrics:[],adminSemanticLoading:!1,adminSemanticError:null,adminUsers:[],adminEntities:[],adminLoading:!1,adminUserSearch:"",adminUserStatusFilter:"all",adminUserEntityFilter:"all",adminEntitySearch:"",adminEntityLevelFilter:"all",adminEntityStatusFilter:"all",adminLlmConfig:null,adminLlmProfiles:[],adminLlmChain:[],adminLlmProfilesLoading:!1,adminLlmTestingProfileId:null,adminLlmLoading:!1,adminLlmSaving:!1,adminLlmTesting:!1,adminLlmTestResult:null,adminAlertEntityId:"",adminWaSavingUserId:null,adminWaTestingUserId:null,adminUserSavingId:null,adminEditingScopeUserId:null,adminDrawer:null,adminModal:null,adminScheduler:null,adminSchedulerLoading:!1,adminSchedulerSaving:!1,adminSchedulerRunningJob:null,adminSchedulerDryRun:!0,adminBotStatus:null,adminBotStatusLoading:!1,notifDrawerOpen:!1,notifStatusFilter:"unread",notifCategoryFilter:"all",notifUnreadCount:0,notifItems:[],notifLoading:!1,notifEvaluating:!1,alertRulesCanEdit:!1,alertRulesIsCustomized:!1,alertRules:[],alertRulesLoading:!1,alertRulesSaving:!1,waBinding:null,contextSummary:null,contextSummaryLoading:!1,contextSummaryCollapsed:!1,closeChecklistCollapsed:!1,drilldownOpen:!1,drilldownLoading:!1,drilldownData:null,closeChecklist:null,investigatingAnomaly:!1,investigationResult:null,investigationError:null,entityContextNotes:[],entityNotesCollapsed:!0,entityNotesLoading:!1,entityNotesSaving:!1,entityNotesError:null,entityNoteEditingId:null,assistantOpen:!1,assistantClosing:!1,assistantExpanded:!1,assistantQuickPromptsOpen:!1,assistantSending:!1,assistantCycle:"monthly",assistantPeriod:"2026-12",assistantThread:[],assistantExpandedCitationMsgId:null,assistantError:null,pendingApprovals:[],approvalsLoading:!1,approvalBusyCode:null,approvalSubmitting:!1}}function Ne(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Re(e,a){var n;const t=Ne(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function vi(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Wa(e){return["monthly","quarterly","annual"]}const yi=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"],It=`<svg width="20" height="20" viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <rect x="6" y="5" width="20" height="4.4" rx="2.2" fill="#FFFFFF"/>
  <rect x="6" y="13.5" width="14.5" height="4.4" rx="2.2" fill="#C7D5FE"/>
  <rect x="6" y="5" width="4.6" height="22" rx="2.3" fill="#FFFFFF"/>
  <circle cx="23.5" cy="23.5" r="3.4" fill="#86EFAC"/>
</svg>`,bn=`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="15 3 21 3 21 9"></polyline>
  <polyline points="9 21 3 21 3 15"></polyline>
  <line x1="21" y1="3" x2="14" y2="10"></line>
  <line x1="3" y1="21" x2="10" y2="14"></line>
</svg>`,gn=`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <polyline points="4 14 10 14 10 20"></polyline>
  <polyline points="20 10 14 10 14 4"></polyline>
  <line x1="14" y1="10" x2="21" y2="3"></line>
  <line x1="3" y1="21" x2="10" y2="14"></line>
</svg>`,hi=`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <line x1="18" y1="6" x2="6" y2="18"></line>
  <line x1="6" y1="6" x2="18" y2="18"></line>
</svg>`,ki=["Ringkas kondisi periode ini","Penyimpangan terbesar vs anggaran","Kecukupan kas 14 hari"];function $i(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}const fn={get_financial_statement_summary:"Ringkasan 5 Laporan",get_variance_findings:"Temuan Varians",get_account_drilldown_lines:"Rincian Jurnal Akun",get_cash_and_payables_status:"Kas & Utang Pemasok",get_ar_and_bank_recon_status:"Piutang & Rekonsiliasi Bank",get_entity_context_packet:"Konteks Entitas",compute_financial_metrics:"Kalkulator Metrik Decimal",compare_entities_metrics:"Bandingkan Antarunit",get_multi_period_trend:"Tren Multi-Periode",search_company_knowledge:"Pengetahuan Perusahaan"};function vn(e){return fn[e]??e.replace(/_/g," ")}function Ft(e){return l(e).replace(/\n/g,"<br>")}function ut(e){return e.scrollHeight-e.scrollTop-e.clientHeight<=80}function yn(e){const a=Ne(e),t=(a==null?void 0:a.entity_name)??e.entityId,n=Wa(),s=n.includes(e.assistantCycle)?e.assistantCycle:n[0],r=a&&a.periods.length>0?a.periods:yi,o=$t(r,s),c=(o.some(p=>p.value===e.assistantPeriod)||!e.assistantPeriod?o:[{value:e.assistantPeriod,label:e.assistantPeriod},...o]).map(p=>`<option value="${l(p.value)}" ${p.value===e.assistantPeriod?"selected":""}>${l(p.label)}</option>`).join(""),m=n.map(p=>`<option value="${l(p)}" ${p===s?"selected":""}>${l(ea(p))}</option>`).join("");return{entityName:t,cycleOptionsHtml:m,periodOptionsHtml:c}}function _i(e,a,t){if(!a||a.length===0)return"";const n=e.replace(/[^a-zA-Z0-9_-]/g,"-"),s=t?`<div class="assistant-citation-panel" id="ast-cite-panel-${l(n)}" role="region" aria-label="Rincian sumber bukti">
        ${a.map(r=>{const o=r.source_sha256?r.source_sha256.slice(0,8):"";return`
              <div class="assistant-citation-item">
                <div class="assistant-citation-item-top">
                  <span class="assistant-citation-tool">${l(vn(r.tool))}</span>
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
  `}function wi(e,a){if(e.role==="user")return`
      <div class="assistant-msg is-user">
        <div class="assistant-bubble">${Ft(e.text)}</div>
        <span class="assistant-msg-time">${l(e.timestamp)}</span>
      </div>
    `;const t=e.audit_status==="verified"?'<span class="assistant-audit-badge">Teraudit Decimal</span>':e.blocked?'<span class="assistant-blocked-badge">Dibatasi Keamanan</span>':"",n=e.graph_used==="investigation_graph"&&e.tools_called&&e.tools_called.length>0?`<div class="assistant-tools-row" aria-label="Alat penelusuran yang dipanggil">${e.tools_called.map(o=>`<span class="assistant-tool-chip">${l(vn(o))}</span>`).join("")}</div>`:"",s=[];e.llm_mode&&s.push(`Mode: ${e.llm_mode}`),e.source_sha256&&s.push(`SHA-256: ${e.source_sha256.slice(0,8)}`),e.security_category&&s.push(`Kategori: ${e.security_category}`);const r=s.length?`<div class="assistant-msg-footnote tabular">${l(s.join(" | "))}</div>`:"";return`
    <div class="assistant-msg is-bot">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Fiannce</span>
          ${t}
        </div>
        <div class="assistant-msg-copy tabular">${Ft(e.text)}</div>
        ${n}
        ${_i(e.id,e.citations,a)}
        ${r}
      </div>
      <span class="assistant-msg-time">${l(e.timestamp)}</span>
    </div>
  `}function Si(){return`
    <div class="assistant-msg is-bot" id="assistant-typing-card" role="status" aria-live="polite">
      <div class="assistant-typing-bubble">
        <span>Fiannce sedang mengetik</span>
        <span class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
      </div>
    </div>
  `}function hn(e){var s;const a=!!((s=e.session)!=null&&s.is_demo),t=e.pendingApprovals.filter(r=>r.entity_id===e.entityId);if(t.length===0)return"";const n=t.map(r=>{const o=e.approvalBusyCode===r.ticket_code,d=a||!r.can_decide||o,c=a?"Mode Demo baca-saja":r.can_decide?"":r.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
        <div class="assistant-approval-card" data-dock-approval-card="${l(r.ticket_code)}">
          <div class="assistant-approval-top">
            <span class="assistant-approval-code tabular">${l(r.ticket_code)}</span>
            <span class="assistant-approval-type">${l($i(r.action_type))}</span>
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
  `}function kn(e){const a=`
    <div class="assistant-welcome-card">
      <strong>Selamat datang di Fiannce</strong>
      <p>Saya siap membantu membedah tren kinerja, penyimpangan anggaran, dan kecukupan kas berdasarkan data teraudit pada layar aktif Anda.</p>
    </div>
  `,t=e.assistantThread.map(r=>wi(r,e.assistantExpandedCitationMsgId===r.id)).join(""),n=e.assistantSending?Si():"",s=e.assistantError?`<div class="assistant-error-box" role="alert">${l(e.assistantError)}</div>`:"";return`${a}${t}${n}${s}`}function xi(e){if(!e.session)return"";const a=e.assistantOpen,t=e.assistantClosing,n=e.assistantExpanded,s=e.assistantQuickPromptsOpen,r=e.assistantSending,{entityName:o,cycleOptionsHtml:d,periodOptionsHtml:c}=yn(e),m=["assistant-panel"];a?m.push("is-open"):t&&m.push("is-closing"),n&&m.push("is-expanded");const p=n?"Kecilkan panel Fiannce":"Perbesar panel Fiannce",f=n?"Kecilkan panel":"Perbesar panel";return`
    <div class="assistant-dock-root no-print" id="assistant-dock-root">
      <button
        type="button"
        class="assistant-launcher ${a?"is-hidden":""}"
        id="assistant-launcher"
        data-tooltip="Fiannce"
        aria-expanded="${a}"
        aria-controls="assistant-panel"
        aria-label="Buka Fiannce"
      >${It}</button>

      <aside
        class="${m.join(" ")}"
        id="assistant-panel"
        role="dialog"
        aria-modal="false"
        aria-labelledby="assistant-title"
        aria-hidden="${!a}"
      >
        <div class="assistant-header">
          <div class="assistant-head-left">
            <div class="assistant-avatar" aria-hidden="true">${It}</div>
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
              title="${f}"
              aria-label="${p}"
              aria-pressed="${n}"
            >${n?gn:bn}</button>
            <button
              type="button"
              class="assistant-icon-btn"
              id="btn-assistant-close"
              title="Tutup Fiannce"
              aria-label="Tutup panel Fiannce"
            >${hi}</button>
          </div>
        </div>

        <div class="assistant-context-bar" id="assistant-context-bar" aria-label="Konteks pertanyaan Fiannce">
          <span class="assistant-ctx-scope" id="assistant-ctx-scope" title="${l(o)}">${l(o)}</span>
          <div class="assistant-ctx-pickers">
            <select id="assistant-cycle" aria-label="Siklus pertanyaan Fiannce">${d}</select>
            <select id="assistant-period" aria-label="Periode pertanyaan Fiannce">${c}</select>
          </div>
        </div>

        <div class="assistant-approval-slot" id="assistant-approval-slot">${hn(e)}</div>

        <div class="assistant-messages-wrap">
          <div
            class="assistant-messages"
            id="assistant-messages"
            role="log"
            aria-live="polite"
            aria-label="Riwayat percakapan Fiannce"
          >
            ${kn(e)}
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
                ${ki.map((h,u)=>`<button type="button" class="fd-qp-btn" data-assistant-prompt="${l(h)}" ${r?'disabled aria-busy="true"':""}>${u+1}. ${l(h)}</button>`).join("")}
              </div>
            </div>
          </div>
        </div>

        <div class="assistant-composer">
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
  `}function Ce(e,a){const t=document.getElementById("assistant-dock-root"),n=document.getElementById("assistant-launcher"),s=document.getElementById("assistant-panel"),r=document.getElementById("btn-assistant-expand"),o=document.getElementById("assistant-ctx-scope"),d=document.getElementById("assistant-cycle"),c=document.getElementById("assistant-period"),m=document.getElementById("assistant-messages"),p=document.getElementById("btn-assistant-scroll-bottom"),f=document.getElementById("btn-assistant-qp-toggle"),h=document.getElementById("assistant-qp-drawer"),u=document.getElementById("assistant-input"),v=document.getElementById("assistant-send-btn");if(!t||!n||!s||!m||!u||!v)return!1;const y=e.assistantOpen,A=e.assistantClosing,S=e.assistantExpanded,x=e.assistantQuickPromptsOpen,_=e.assistantSending;n.classList.toggle("is-hidden",y),n.setAttribute("aria-expanded",String(y)),s.classList.toggle("is-open",y),s.classList.toggle("is-closing",!y&&A),s.classList.toggle("is-expanded",S),s.setAttribute("aria-hidden",String(!y)),r&&(r.innerHTML=S?gn:bn,r.setAttribute("aria-pressed",String(S)),r.setAttribute("aria-label",S?"Kecilkan panel Fiannce":"Perbesar panel Fiannce"),r.setAttribute("title",S?"Kecilkan panel":"Perbesar panel"));const{entityName:C,cycleOptionsHtml:k,periodOptionsHtml:b}=yn(e);o&&(o.textContent=C,o.setAttribute("title",C)),d&&(d.innerHTML=k),c&&(c.innerHTML=b);const L=document.getElementById("assistant-approval-slot");L&&(L.innerHTML=hn(e));const E=(a==null?void 0:a.forceScrollBottom)===!0||(a==null?void 0:a.scrollBottom)!==!1&&ut(m);return m.innerHTML=kn(e),E&&(m.scrollTop=m.scrollHeight),p&&p.classList.toggle("is-visible",!ut(m)),f&&f.setAttribute("aria-expanded",String(x)),h&&(h.classList.toggle("is-open",x),h.setAttribute("aria-hidden",String(!x))),u.disabled=_,v.disabled=_,v.textContent=_?"Memproses...":"Kirim",v.setAttribute("aria-label",_?"Memproses pertanyaan":"Kirim pertanyaan"),_?(u.setAttribute("aria-busy","true"),v.setAttribute("aria-busy","true")):(u.removeAttribute("aria-busy"),v.removeAttribute("aria-busy")),t.querySelectorAll(".fd-qp-btn").forEach(D=>{D.disabled=_,_?D.setAttribute("aria-busy","true"):D.removeAttribute("aria-busy")}),!0}function Ei(e,a,t){const n=e.querySelector("#assistant-launcher"),s=e.querySelector("#btn-assistant-expand"),r=e.querySelector("#btn-assistant-close"),o=e.querySelector("#assistant-cycle"),d=e.querySelector("#assistant-period"),c=e.querySelector("#btn-assistant-qp-toggle"),m=e.querySelector("#btn-assistant-scroll-bottom"),p=e.querySelector("#assistant-form"),f=e.querySelector("#assistant-input"),h=e.querySelector("#assistant-messages");n==null||n.addEventListener("click",()=>{t.onToggleAssistant(!0)}),s==null||s.addEventListener("click",()=>{t.onToggleAssistantExpand(!a.assistantExpanded)}),r==null||r.addEventListener("click",()=>{t.onToggleAssistant(!1)}),o==null||o.addEventListener("change",()=>{const y=o.value;y&&t.onChangeAssistantCycle(y)}),d==null||d.addEventListener("change",()=>{const y=d.value;y&&t.onChangeAssistantPeriod(y)}),c==null||c.addEventListener("click",()=>{t.onToggleAssistantQuickPrompts(!a.assistantQuickPromptsOpen)}),e.querySelectorAll(".fd-qp-btn").forEach(y=>{y.addEventListener("click",()=>{var S;if(a.assistantSending)return;const A=((S=y.dataset.assistantPrompt)==null?void 0:S.trim())??"";A&&(t.onToggleAssistantQuickPrompts(!1),t.onSendAssistantMessage(A))})});const u=()=>{if(a.assistantSending)return;const y=(f==null?void 0:f.value.trim())??"";if(!y){f==null||f.focus();return}f&&(f.value=""),t.onSendAssistantMessage(y)};p==null||p.addEventListener("submit",y=>{y.preventDefault(),!a.assistantSending&&u()}),f==null||f.addEventListener("keydown",y=>{if(y.key==="Enter"&&!y.shiftKey){if(y.preventDefault(),a.assistantSending)return;u()}});const v=e.querySelector("#assistant-approval-slot");v==null||v.addEventListener("click",y=>{var _;const A=(_=y.target)==null?void 0:_.closest("[data-dock-approval-decision]");if(!A||A.disabled)return;const S=A.dataset.ticketCode,x=A.dataset.dockApprovalDecision;!S||x!=="approve"&&x!=="reject"||t.onDecideApproval(S,x,"")}),h==null||h.addEventListener("click",y=>{var x;const A=(x=y.target)==null?void 0:x.closest("[data-citation-toggle]");if(!A)return;const S=A.dataset.citationToggle;S&&t.onToggleAssistantCitation(S)}),h==null||h.addEventListener("scroll",()=>{m&&m.classList.toggle("is-visible",!ut(h))}),m==null||m.addEventListener("click",()=>{if(!h)return;const y=typeof window<"u"&&typeof window.matchMedia=="function"&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;typeof h.scrollTo=="function"?h.scrollTo({top:h.scrollHeight,behavior:y?"auto":"smooth"}):h.scrollTop=h.scrollHeight,m.classList.remove("is-visible")}),h&&(h.scrollTop=h.scrollHeight)}function Ai(e,a=[]){return Array.from({length:e},(t,n)=>`<div class="skel skel-line" style="width:${a[n%a.length]??"100%"};"></div>`).join("")}function wt(){return`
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
  `}function Ke(e=4,a=4,t="Memuat data tabel..."){const n=Math.max(1,Math.min(12,e)),s=Math.max(2,Math.min(8,a)),r=Array.from({length:n},(o,d)=>{const c=Array.from({length:s},(m,p)=>`<div class="skel skel-line" style="width:${p===0?"78%":(d+p)%2===0?"62%":"48%"};"></div>`).join("");return`<div class="skel-table-row" style="grid-template-columns:repeat(${s}, minmax(0, 1fr));">${c}</div>`}).join("");return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(t)}</span>
      <div class="skel-table">${r}</div>
    </div>
  `}function He(e=3,a="Memuat data..."){const t=["54%","92%","78%","86%","64%"];return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(a)}</span>
      <div class="card skel-card-pad">
        ${Ai(Math.max(1,Math.min(8,e)),t)}
      </div>
    </div>
  `}function Pi(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat arsip laporan resmi...</span>
      ${wt()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:18px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:18px; margin-bottom:12px;"></div>
        ${Ke(4,5,"Memuat baris laporan...")}
      </div>
    </div>
  `}function Li(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat paket Laporan Resmi Direksi...</span>
      <div class="skel-tabs">
        ${Array.from({length:6},(e,a)=>`<div class="skel skel-pill" style="width:${a===0?112:96}px;"></div>`).join("")}
      </div>
      ${wt()}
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
  `}function Ti(){return`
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
  `}function Ci(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat data kas likuid dan daftar tagihan pemasok...</span>
      <div class="skel-pulse-grid">
        ${Array.from({length:4},()=>`
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:56%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:20px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
      ${wt()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:16px; margin-bottom:12px;"></div>
        ${Ke(4,5,"Memuat daftar tagihan...")}
      </div>
    </div>
  `}function Mi(){return`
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
        ${Ke(5,6,"Memuat matriks 12 bulan...")}
      </div>
    </div>
  `}function Di(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}function Ri(e){if(!e)return"n.a.";const a=be(e),t=/T(\d{2}:\d{2})/.exec(e);return t?`${a} ${t[1]}`:a}function Bi(e,a){var n;const t=(n=e.session)==null?void 0:n.scopes.find(s=>s.entity_id===a);return(t==null?void 0:t.entity_name)??a}const Ii={ap_due:"Utang Pemasok (AP)",ar_due:"Piutang Klien (AR)",cash_floor:"Batas Aman Kas 14 Hari",cost_spike:"Lonjakan Biaya >5%",consolidation:"Selisih Eliminasi Grup",daily_digest:"Ringkasan Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan",sync_warning:"Peringatan Sinkronisasi Data"};function Fi(e){const a=Math.max(0,e.notifUnreadCount),t=e.pendingApprovals.length,n=a+t,s=n>99?"99+":String(n);return`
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
  `}function jt(e){const a=document.getElementById("btn-notif-bell"),t=document.getElementById("notif-backdrop"),n=document.getElementById("notif-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function ji(e){var d;const a=!!((d=e.session)!=null&&d.is_demo),t=e.notifDrawerOpen?"is-open":"",n=[{key:"unread",label:"Belum Dibaca"},{key:"all",label:"Semua"},{key:"snoozed",label:"Ditunda"},{key:"resolved",label:"Selesai"}],s=c=>{const m=e.approvalBusyCode===c.ticket_code,p=a||!c.can_decide||m,f=c.ticket_code.replace(/[^a-zA-Z0-9_-]/g,"-"),h=Bi(e,c.entity_id),u=a?"Mode Demo baca-saja":c.can_decide?"":c.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
      <article class="notif-approval-card" data-approval-card="${l(c.ticket_code)}">
        <div class="notif-item-top">
          <span class="notif-approval-code tabular">${l(c.ticket_code)}</span>
          <span class="badge is-accent">${l(Di(c.action_type))}</span>
        </div>
        <div class="notif-title">${l(c.summary_label)}</div>
        <div class="notif-approval-meta">
          <span><strong>Entitas:</strong> ${l(h)} (${l(ea(c.cycle))} ${l(_a(c.period_id,c.cycle))})</span>
          <span><strong>Pengaju:</strong> ${l(c.requested_by)}</span>
          <span><strong>Batas waktu:</strong> <span class="tabular">${l(Ri(c.expires_at))}</span></span>
        </div>
        ${u?`<p class="notif-approval-reason" role="note">${l(u)}</p>`:""}
        <div class="field notif-approval-note-field">
          <label for="apr-note-${l(f)}">Catatan Keputusan (Opsional)</label>
          <input
            id="apr-note-${l(f)}"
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
        </section>`:"",o=(e.notifLoading||e.approvalsLoading)&&e.notifItems.length===0&&e.pendingApprovals.length===0?He(4,"Memuat daftar notifikasi..."):e.notifItems.length===0?'<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>':e.notifItems.map(c=>{const m=c.severity==="high"?'<span class="badge is-danger">Prioritas Tinggi</span>':c.severity==="medium"?'<span class="badge is-warn">Perlu Tindak Lanjut</span>':'<span class="badge is-ok">Informasi</span>',p=c.status==="unread"?"Belum Dibaca":c.status==="snoozed"?`Ditunda${c.snoozed_until?` hingga ${c.snoozed_until.slice(0,16).replace("T"," ")}`:""}`:c.status==="resolved"?"Selesai":"Sudah Dibaca",h=B(c.amount_idr??null)!==null?`<strong>${l(z(c.amount_idr??null))}</strong>`:"",u=c.due_date?`<span>Jatuh tempo: ${l(c.due_date)}</span>`:"";return`
              <article class="notif-item ${c.status==="unread"?"is-unread":""} ${c.status==="resolved"?"is-resolved":""}" data-notif-id="${l(c.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${l(Ii[c.category]??c.category)}</span>
                  ${m}
                </div>
                <div class="notif-title">${l(c.title)}</div>
                <p class="notif-summary">${l(c.summary)}</p>
                ${h||u?`<div class="notif-meta">${h}${u}</div>`:""}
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
  `}function Ki(e,a,t){var n,s,r,o,d;(n=e.querySelector("#btn-notif-bell"))==null||n.addEventListener("click",c=>{c.stopPropagation(),t.onToggleNotifDrawer(!a.notifDrawerOpen)}),(s=e.querySelector("#btn-close-notif"))==null||s.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),(r=e.querySelector("#notif-backdrop"))==null||r.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),e.querySelectorAll("[data-notif-status]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.notifStatus;m&&t.onChangeNotifFilter(m,a.notifCategoryFilter)})}),(o=e.querySelector("#sel-notif-category"))==null||o.addEventListener("change",c=>{const m=c.target.value;t.onChangeNotifFilter(a.notifStatusFilter,m)}),(d=e.querySelector("#btn-eval-alerts"))==null||d.addEventListener("click",()=>{t.onEvaluateAlerts()}),e.querySelectorAll("[data-notif-act]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.nid,p=c.dataset.notifAct;!m||!p||t.onActNotification(m,p==="snooze"?{action:"snooze",snooze_hours:24}:{action:p})})}),e.querySelectorAll("[data-approval-decision]").forEach(c=>{c.addEventListener("click",()=>{const m=c.dataset.ticketCode,p=c.dataset.approvalDecision;if(!m||p!=="approve"&&p!=="reject")return;const f=c.closest("[data-approval-card]"),h=f==null?void 0:f.querySelector("[data-approval-note]"),u=(h==null?void 0:h.value.trim())??"";t.onDecideApproval(m,p,u)})})}const Oi=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function pt(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function mt(e){const a=document.getElementById("btn-analyst-dropdown"),t=document.getElementById("analyst-dropdown");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function Kt(e){const a=document.getElementById("btn-mob-analyst"),t=document.getElementById("analyst-sheet-backdrop"),n=document.getElementById("mobile-analyst-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Ot(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Ui(e,a,t){var o,d,c,m,p,f;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `;const s=h=>{e.querySelectorAll("[data-wiz-panel]").forEach(u=>{u.style.display=Number(u.dataset.wizPanel)===h?"":"none"}),e.querySelectorAll("[data-wiz-pill]").forEach(u=>{const v=Number(u.dataset.wizPill);u.classList.toggle("is-active",v===h),u.classList.toggle("is-done",v<h)})},r=()=>{const h=[];return e.querySelectorAll("[data-onb-row]").forEach(u=>{const v=k=>{var b;return((b=u.querySelector(`[data-onb-f="${k}"]`))==null?void 0:b.value.trim())??""},y=v("entity_id"),A=v("entity_name");if(!y||!A)return;const S=v("entity_level")==="branch"?"branch":"unit",x=S==="branch"&&v("parent_entity_id")||null,_=v("reporting_scope")==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",C=v("wa_aliases").split(",").map(k=>k.trim().toLowerCase()).filter(Boolean);h.push({entity_id:y,entity_name:A,sector:v("sector")||"other_sector",entity_level:S,parent_entity_id:x,reporting_scope:_,min_cash_floor_days:14,wa_aliases:C,erp_branch_code:v("erp_branch_code")||null})}),h};(o=e.querySelector("#btn-onb-next-1"))==null||o.addEventListener("click",()=>{s(2)}),(d=e.querySelector("#btn-onb-back-2"))==null||d.addEventListener("click",()=>s(1)),(c=e.querySelector("#btn-onb-next-2"))==null||c.addEventListener("click",()=>{var S,x,_;const h=((S=e.querySelector("#onb-company-id"))==null?void 0:S.value.trim())??"",u=((x=e.querySelector("#onb-company-name"))==null?void 0:x.value.trim())??"",v=((_=e.querySelector("#onb-admin-user"))==null?void 0:_.value.trim())??"",y=r(),A=e.querySelector("#onb-review-summary");A&&(A.innerHTML=`
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${l(u)} (${l(h)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${l(v)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${y.length}):</strong> ${y.map(C=>`${l(C.entity_name)} [${C.entity_level==="branch"?"Cabang":"Unit"}]`).join(", ")||"Belum ada entitas"}</p>
      `),s(3)}),(m=e.querySelector("#btn-onb-back-3"))==null||m.addEventListener("click",()=>s(2)),(p=e.querySelector("#btn-onb-add-entity"))==null||p.addEventListener("click",()=>{const h=e.querySelector("#onb-entities-list"),u=h==null?void 0:h.querySelector("[data-onb-row]");if(!h||!u)return;const v=u.cloneNode(!0),y=h.querySelectorAll("[data-onb-row]").length;v.dataset.onbRow=String(y),v.querySelectorAll("[data-onb-f]").forEach(A=>{A.tagName==="INPUT"&&(A.value="")}),h.appendChild(v)}),(f=e.querySelector("#onboarding-form"))==null||f.addEventListener("submit",async h=>{var _,C,k,b,L,E;h.preventDefault();const u=((_=e.querySelector("#onb-company-id"))==null?void 0:_.value.trim())??"",v=((C=e.querySelector("#onb-company-name"))==null?void 0:C.value.trim())??"",y=((k=e.querySelector("#onb-admin-user"))==null?void 0:k.value.trim())??"",A=((b=e.querySelector("#onb-admin-name"))==null?void 0:b.value.trim())??"",S=((L=e.querySelector("#onb-admin-pass"))==null?void 0:L.value)??"",x=r();await((E=t.onBootstrapOnboarding)==null?void 0:E.call(t,{company_id:u,company_name:v,currency_code:"IDR",fiscal_year_start_month:1,admin_username:y,admin_full_name:A,admin_password:S,entities:x}))})}function qi(e,a,t){var r,o,d;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `,(o=e.querySelector("#btn-demo-cfo"))==null||o.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"cfo")}),(d=e.querySelector("#btn-demo-analyst"))==null||d.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"analyst")});const s=e.querySelector("#login-form");s==null||s.addEventListener("submit",async c=>{c.preventDefault();const m=e.querySelector("#inp-username"),p=e.querySelector("#inp-password"),f=e.querySelector("#btn-login-submit"),h=(m==null?void 0:m.value.trim())??"",u=(p==null?void 0:p.value)??"";if(h.length<2||u.length<6){const v=e.querySelector(".feedback-banner");if(v)v.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const y=document.createElement("div");y.className="feedback-banner is-error",y.setAttribute("role","alert"),y.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",s.before(y)}m==null||m.focus();return}f&&(f.disabled=!0,f.textContent="Memverifikasi sesi..."),await t.onLogin(h,u)})}function Ni(e,a,t,n,s=!1){var q,W,ie,ae,ne,re,N,G,Y,$,F,V,Z,ee,X,M,K;const r=a.session;if(!r){if(a.onboardingStatus&&!a.onboardingStatus.initialized&&!((q=a.demoStatus)!=null&&q.demo_enabled)){Ui(e,a,t);return}qi(e,a,t);return}const o=Ne(a),d=Wa(),c=o&&o.periods.length>0?o.periods:Oi,m=$t(c,a.cycle),p=a.activeTab==="monitoring",f=a.activeTab==="planning",h=a.activeTab==="trends",u=a.activeTab==="admin",v=a.activeTab==="analyst"||h,y=((W=a.workspace)==null?void 0:W.report.checks)??[],A=y.filter(O=>O.passed).length,S=(ie=a.trendsData)==null?void 0:ie.tie_out,x=p?`<span class="badge is-ok">Rentang aktif: ${l(be(a.monStartDate))} s.d. ${l(be(a.monEndDate))}</span>`:f?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:h?S?`<span class="badge ${S.is_balanced?"is-ok":"is-warn"} tabular">Rekonsiliasi ${S.passed_count}/${S.total_count}${S.is_balanced?" Cocok (Rp 0)":""}</span>`:`<span class="badge">${l(ea(a.cycle))}</span>`:y.length>0?`<span class="badge ${(ae=a.workspace)!=null&&ae.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${A}/${y.length}${(ne=a.workspace)!=null&&ne.report.ready?" Cocok":""}</span>`:`<span class="badge">${l(ea(a.cycle))}</span>`,_=O=>O.is_group||O.entity_level==="group"?"Grup":O.entity_level==="branch"?O.reporting_scope==="pnl_cash_only"?"Cabang | L/R & Kas":"Cabang":O.has_children&&(O.children_count??0)>0?`Unit | ${O.children_count} Cabang`:"Unit",C=r.scopes.map(O=>{const te=O.company_id===a.companyId&&O.entity_id===a.entityId;return`
        <button type="button" class="unit-opt${O.entity_level==="branch"?" is-branch":""}" role="menuitemradio" data-popover-scope="${l(O.company_id)}::${l(O.entity_id)}" aria-checked="${te}">
          <span class="unit-opt-name">${l(O.entity_name)}</span>
          <span class="badge ${te?"is-ok":""}">${l(_(O))}</span>
        </button>
      `}).join(""),k=m.map(O=>`<option value="${l(O.value)}" ${O.value===a.period?"selected":""}>${l(O.label)}</option>`).join(""),b=d.map(O=>`<button type="button" class="seg-btn" data-ctx-cycle="${O}" aria-pressed="${O===a.cycle}">${l(ea(O))}</button>`).join(""),L=h&&a.cycle==="monthly"?`<div class="field">
          <span class="field-label" id="lbl-trends-range">Rentang Periode</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-trends-range">
            ${[3,6,12].map(O=>`<button type="button" class="seg-btn" data-trends-range="${O}" aria-pressed="${a.trendsRange===O}">${O} Bulan</button>`).join("")}
          </div>
        </div>`:"",E=p||f||u?`<div class="ctx-right">${x}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${b}</div>
        </div>
        ${L}
        <div class="field">
          <label for="ctx-period">${h?"Periode Akhir":"Periode"}</label>
          <select id="ctx-period">${k}</select>
        </div>
        <div class="ctx-right">${x}</div>
      </div>
    `,D=u?`Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${r.company_id}`:p?`${(o==null?void 0:o.entity_name)??a.entityId} | Rentang ${be(a.monStartDate)} s.d. ${be(a.monEndDate)}`:f?`${(o==null?void 0:o.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(o==null?void 0:o.entity_name)??a.entityId} | ${_a(a.period,a.cycle)} | Siklus ${ea(a.cycle)}`,P=a.feedback?`is-${a.feedback.tone}`:"",w=a.feedback?`<div class="feedback-banner ${P}" role="status" aria-live="polite" aria-atomic="true"><span>${l(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',j={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",trends:"Tren Perubahan Kinerja",reporting:"Laporan Resmi Direksi",admin:"Pengaturan Admin dan Entitas"},T=r.scopes.map(O=>{const te=O.company_id===a.companyId&&O.entity_id===a.entityId,de=O.entity_level==="branch";return`<button type="button" class="btn ${te?"btn-primary":""}${de?" is-branch":""}" style="width:100%; justify-content:space-between;${de?" padding-left:24px;":""}" data-sheet-scope="${l(O.company_id)}::${l(O.entity_id)}"><span>${l(O.entity_name)}</span><span>${l(_(O))}</span></button>`}).join("");e.innerHTML=`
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
                <button type="button" class="nav-dd-item ${h?"is-active":""}" role="menuitem" data-ws="trends">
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
            ${Fi(a)}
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
                  ${C}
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
            <h1>${l(j[a.activeTab])}</h1>
            <p class="subline">${l(D)}</p>
          </div>
          ${E}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${w}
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

    ${ji(a)}
    ${xi(a)}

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
        <button type="button" class="btn ${h?"btn-primary":""}" style="width:100%; justify-content:space-between;" data-ws="trends">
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
        ${T}
      </div>
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span class="subline">${l(r.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `,(re=e.querySelector("#btn-unit-popover"))==null||re.addEventListener("click",O=>{O.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(N=e.querySelector("#btn-analyst-dropdown"))==null||N.addEventListener("click",O=>{O.stopPropagation(),t.onToggleAnalystDropdown(!a.analystDropdownOpen)}),(G=e.querySelector("#btn-logout"))==null||G.addEventListener("click",()=>void t.onLogout()),(Y=e.querySelector("#btn-mob-logout"))==null||Y.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(O=>{O.addEventListener("click",()=>{const te=O.dataset.ws;t.onSelectTab(te)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(O=>{O.addEventListener("click",()=>{const te=O.dataset.popoverScope??O.dataset.sheetScope??"",[de,me]=te.split("::");de&&me&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(de,me))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(O=>{O.addEventListener("click",()=>{const te=O.dataset.ctxCycle;te&&t.onSelectCycle(te)})}),e.querySelectorAll("[data-trends-range]").forEach(O=>{O.addEventListener("click",()=>{const te=Number(O.dataset.trendsRange);(te===3||te===6||te===12)&&t.onSelectTrendsRange(te)})}),($=e.querySelector("#ctx-period"))==null||$.addEventListener("change",O=>{t.onSelectPeriod(O.target.value)}),(F=e.querySelector("#btn-mob-top-unit"))==null||F.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(V=e.querySelector("#btn-mob-analyst"))==null||V.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!a.mobileAnalystSheetOpen)}),(Z=e.querySelector("#btn-close-analyst-sheet"))==null||Z.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!1)}),(ee=e.querySelector("#analyst-sheet-backdrop"))==null||ee.addEventListener("click",()=>{t.onToggleMobileAnalystSheet(!1)}),(X=e.querySelector("#btn-mob-sheet"))==null||X.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(M=e.querySelector("#btn-close-sheet"))==null||M.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(K=e.querySelector("#sheet-backdrop"))==null||K.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),Ki(e,a,t),Ei(e,a,t);const R=e.querySelector("#workspace-slot");R&&n(R)}const $n=["read","edit","approve","run","publish"],_n={read:"Baca",edit:"Ubah",approve:"Setuju",run:"Cek",publish:"Terbit"},wn=[{value:"fnb_hospitality",label:"Kuliner & Hospitalitas"},{value:"retail_trading",label:"Ritel & Perdagangan"},{value:"services_b2b",label:"Jasa B2B"},{value:"logistics_distribution",label:"Logistik & Distribusi"},{value:"property_leasing",label:"Properti & Sewa"},{value:"manufacturing_light",label:"Manufaktur Ringan"},{value:"agriculture_processing",label:"Agribisnis & Pengolahan"},{value:"digital_commerce",label:"Niaga Digital"},{value:"healthcare_clinic",label:"Kesehatan & Klinik"},{value:"other_sector",label:"Sektor Lainnya"}],Hi=new Map(wn.map(e=>[e.value,e.label])),Qa={primary:"Utama",fallback:"Cadangan",standby:"Siaga"},bt={gemini:"Gemini (AI Studio)",ollama:"Ollama Lokal",deterministic:"Mode Deterministik"},Gi=[{value:"auto",label:"Otomatis (sesuai hak akses)"},{value:"executive",label:"Direktur / Eksekutif (Ringkasan grup)"},{value:"unit_manager",label:"Manajer Unit (Unit dan cabang anak)"},{value:"branch_head",label:"Kepala Cabang (Fokus cabang)"}],zi={auto:"Otomatis",executive:"Eksekutif",unit_manager:"Manajer Unit",branch_head:"Kepala Cabang"},St=[{key:"daily_cash",field:"digest_daily_cash",label:"Kas Harian",shortLabel:"Kas Harian"},{key:"urgent_bills",field:"digest_urgent_bills",label:"Tagihan Jatuh Tempo & AP/AR",shortLabel:"Tagihan"},{key:"weekly_cash",field:"digest_weekly_cash",label:"Ringkasan Kas Mingguan",shortLabel:"Mingguan"},{key:"monthly_report",field:"digest_monthly_report",label:"Laporan Tutup Buku Bulanan",shortLabel:"Bulanan"}],Sn=[{rule_key:"ap_due_urgent",label:"Utang Pemasok Jatuh Tempo (AP)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"ar_due_urgent",label:"Piutang Klien Jatuh Tempo (AR)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"cash_floor_warning",label:"Peringatan Batas Aman Kas 14 Hari",enabled:!0,schedule_wib:"08:00",threshold_days:14,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"spend_price_spike",label:"Lonjakan Biaya Operasional",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:"5.00",channels:["web","whatsapp"]},{rule_key:"daily_digest",label:"Ringkasan Harian Kas dan Tagihan",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:null,channels:["web","whatsapp"]}],Wi=[{value:1,label:"Senin"},{value:2,label:"Selasa"},{value:3,label:"Rabu"},{value:4,label:"Kamis"},{value:5,label:"Jumat"},{value:6,label:"Sabtu"},{value:7,label:"Minggu"}],Ut={sync:"Sinkronisasi Data",daily_alerts:"Pengingat Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan"};function Vi(e){return e==="branch_head"?{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!1}:{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0}}function xn(e){if(e.wa_preferences)return e.wa_preferences;const a=e.scopes.some(n=>n.is_group_scope),t=e.scopes.length;return{recipient_role_profile:"auto",digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0,effective_mode:a||t>1?"multi":"single",effective_entity_count:t}}function En(e){const a=e.filter(o=>(o.entity_level??"unit")!=="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),t=e.filter(o=>(o.entity_level??"unit")==="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),n=new Map;for(const o of t){const d=o.parent_entity_id??"",c=n.get(d)??[];c.push(o),n.set(d,c)}const s=[],r=new Set;for(const o of a){s.push({entity:o,depth:0}),r.add(o.entity_id);for(const d of n.get(o.entity_id)??[])s.push({entity:d,depth:1}),r.add(d.entity_id)}for(const o of t)r.has(o.entity_id)||s.push({entity:o,depth:1});return s}function Yi(e){const a=new Map(e.map(t=>[t.rule_key,t]));return Sn.map(t=>{const n=a.get(t.rule_key);return n?{...t,...n}:{...t}})}function wa(e){if(!e)return"Belum ada";const a=new Date(e);if(Number.isNaN(a.getTime()))return e.slice(0,16);const t=n=>String(n).padStart(2,"0");return`${a.getFullYear()}-${t(a.getMonth()+1)}-${t(a.getDate())} ${t(a.getHours())}:${t(a.getMinutes())}`}function Ji(e){var f,h;const a=e.adminUsers.filter(u=>u.is_active&&!u.is_demo).length,t=e.adminUsers.filter(u=>!u.is_demo).length,n=e.adminEntities.filter(u=>u.is_active).length,s=e.adminEntities.filter(u=>(u.entity_level??"unit")==="unit").length,r=e.adminEntities.filter(u=>(u.entity_level??"unit")==="branch").length,o=e.adminLlmProfiles.find(u=>u.role==="primary"),d=o?bt[o.provider]:e.adminLlmConfig?bt[e.adminLlmConfig.provider]:"Mode Deterministik",c=(o==null?void 0:o.model_name)??((f=e.adminLlmConfig)==null?void 0:f.model_name)??"deterministic",m=e.adminUsers.filter(u=>!!u.wa_bound&&!u.is_demo).length,p=(h=e.adminBotStatus)!=null&&h.device_connected?"Gateway terhubung":"Gateway belum aktif";return`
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
  `}function Xi(e,a,t){const n=new Map(t.map(r=>[r.entity_id,r]));return[{id:e,label:`Konsolidasi Grup (${e})`,isGroup:!0,depth:0},...En(a).map(({entity:r,depth:o})=>({id:r.entity_id,label:`${o>0?"Cabang: ":""}${r.entity_name}`,isGroup:!1,depth:o}))].map(r=>{const o=n.get(r.id),d=new Set((o==null?void 0:o.permissions)??[]),c=r.depth>0?' style="padding-left:18px;"':"";return`
        <tr data-scope-row="${l(r.id)}" data-is-group="${r.isGroup?"1":"0"}">
          <td${c}>
            <strong>${l(r.label)}</strong>
            <div class="muted" style="font-size:0.71rem;">${l(r.id)}</div>
          </td>
          ${$n.map(m=>{const p=d.has(m)?"checked":"";return`
              <td>
                <input
                  type="checkbox"
                  data-matrix-ent="${l(r.id)}"
                  data-matrix-perm="${m}"
                  data-matrix-group="${r.isGroup?"1":"0"}"
                  ${p}
                  aria-label="${l(_n[m])} untuk ${l(r.label)}"
                />
              </td>
            `}).join("")}
        </tr>
      `}).join("")}function Qi(e){const a=new Map;return e.querySelectorAll("input[data-matrix-ent]").forEach(t=>{if(!t.checked)return;const n=t.dataset.matrixEnt??"",s=t.dataset.matrixPerm,r=t.dataset.matrixGroup==="1";if(!n)return;const o=a.get(n)??{isGroup:r,perms:new Set};o.perms.add(s),o.perms.add("read"),a.set(n,o)}),Array.from(a.entries()).map(([t,n])=>({entity_id:t,is_group_scope:n.isGroup,permissions:Array.from(n.perms)}))}function Zi(e){const a=e.adminDrawer;if(!a)return"";let t="",n="",s="Simpan",r="admin-drawer-form";if(a.kind==="user_create"||a.kind==="user_edit"){const o=a.kind==="user_edit",d=o?e.adminUsers.find(c=>c.user_id===a.targetId)??null:null;if(o&&!d)return"";t=o?`Ubah Operator: ${d.username}`:"Tambah Operator",s=o?"Simpan Perubahan":"Tambah Operator",r="admin-user-drawer-form",n=`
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
              ${$n.map(c=>`<th>${l(_n[c])}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Xi(e.companyId,e.adminEntities,(d==null?void 0:d.scopes)??[])}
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
            ${wn.map(p=>`<option value="${p.value}" ${((d==null?void 0:d.sector)??"retail_trading")===p.value?"selected":""}>${l(p.label)}</option>`).join("")}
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
    `}else if(a.kind==="wa_bind"){const o=e.adminUsers.find(c=>c.user_id===a.targetId)??null;if(!o)return"";const d=xn(o);t=o.wa_bound?`Ubah Tautan WhatsApp: ${o.username}`:`Tautkan WhatsApp: ${o.username}`,s=o.wa_bound?"Simpan Tautan":"Tautkan WhatsApp",r="admin-wa-drawer-form",n=`
      <div class="admin-form-field">
        <label for="adm-wa-phone">Nomor WhatsApp (Format E.164)</label>
        <input id="adm-wa-phone" name="whatsapp_e164" type="tel" autocomplete="off" ${o.wa_bound?"":"required"} placeholder="${o.wa_bound?`Tersimpan (${o.wa_masked_number}). Isi hanya jika ganti nomor.`:"+6281234567890"}" />
        <p class="admin-form-hint">Nomor dienkripsi Fernet dan hanya ditampilkan tersamarkan pada daftar penerima.</p>
      </div>
      <div class="admin-form-field">
        <label for="adm-wa-profile">Profil Peran Penerima</label>
        <select id="adm-wa-profile" name="recipient_role_profile">
          ${Gi.map(c=>`<option value="${c.value}" ${d.recipient_role_profile===c.value?"selected":""}>${l(c.label)}</option>`).join("")}
        </select>
      </div>
      <div class="admin-form-field">
        <label>Pilihan Laporan Otomatis WhatsApp</label>
        ${St.map(c=>`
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
  `}function es(e){const a=e.adminModal;if(!a)return"";let t="",n="Konfirmasi",s=!1,r="";switch(a.kind){case"user_deactivate":t=`Operator ${a.label} tidak dapat masuk ke veriFAT Web sampai diaktifkan kembali. Seluruh sesi aktif akan dicabut.`,n="Nonaktifkan",s=!0;break;case"user_reactivate":t=`Aktifkan kembali akun operator ${a.label} beserta cakupan akses terakhirnya?`,n="Aktifkan";break;case"user_delete":t=`Hapus permanen operator ${a.label}? Tindakan ini hanya tersedia untuk akun tanpa riwayat audit atau transaksi.`,n="Hapus Permanen",s=!0;break;case"entity_archive":t=`Entitas ${a.label} akan diarsipkan dan disembunyikan dari daftar operasional aktif. Data historis tetap terjaga.`,n="Arsipkan",s=!0;break;case"entity_reactivate":t=`Aktifkan kembali entitas ${a.label} pada registri operasional dan konsolidasi grup?`,n="Aktifkan";break;case"entity_delete":t=`Hapus permanen entitas ${a.label}? Tindakan ini akan menghapus konfigurasi disk serta baris dim_entity di DuckDB.`,n="Hapus Permanen",s=!0;break;case"llm_delete":t=`Hapus profil LLM ${a.label}? Tindakan ini tidak dapat dibatalkan.`,n="Hapus Profil",s=!0;break;case"llm_reset":t="Seluruh penyedia LLM eksternal akan dipindahkan ke status Siaga dan sistem kembali memakai Mode Deterministik.",n="Reset ke Deterministik",s=!0;break;case"alert_reset":t=`Kembalikan 5 aturan pengingat entitas ${a.label} ke pengaturan bawaan sistem?`,n="Reset ke Bawaan",s=!0;break;case"alert_clone":{const o=e.adminEntities.filter(d=>d.entity_id!==a.targetId&&d.is_active);t=`Pilih entitas sasaran yang akan menerima salinan 5 aturan pengingat dari ${a.label}.`,n="Salin Aturan",r=o.length?`<div class="admin-clone-list">${o.map(d=>`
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
  `}function as(e){const a=e.adminUserSearch.trim().toLowerCase(),t=e.adminUsers.filter(s=>!(e.adminUserStatusFilter==="active"&&!s.is_active||e.adminUserStatusFilter==="inactive"&&s.is_active||e.adminUserEntityFilter!=="all"&&!s.scopes.some(r=>r.entity_id===e.adminUserEntityFilter||r.entity_id==="*")||a&&!`${s.username} ${s.full_name}`.toLowerCase().includes(a))),n=e.adminLoading?Ke(5,5):t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Tidak ada operator yang sesuai filter.</td></tr>':t.map(s=>{var p;const r=s.user_id===((p=e.session)==null?void 0:p.user_id),o=!s.is_demo&&!s.has_audit_history&&!r,d=s.scopes.length?s.scopes.slice(0,3).map(f=>`<span class="admin-pill-neutral" title="${l(f.permissions.join(", "))}">${l(f.is_group_scope?"Grup":f.entity_id)}</span>`).join(" ")+(s.scopes.length>3?` <span class="muted">+${s.scopes.length-3}</span>`:""):'<span class="muted">Belum ada</span>',c=s.is_demo?'<span class="admin-pill-warn">Demo Baca-Saja</span>':s.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>',m=s.is_demo?'<span class="muted" style="font-size:0.78rem;">Terkunci sistem</span>':`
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
  `}function ts(e){const a=e.adminEntitySearch.trim().toLowerCase(),t=e.adminEntities.filter(r=>{const o=r.entity_level??"unit";return!(e.adminEntityLevelFilter!=="all"&&o!==e.adminEntityLevelFilter||e.adminEntityStatusFilter==="active"&&!r.is_active||e.adminEntityStatusFilter==="archived"&&r.is_active||a&&!`${r.entity_id} ${r.entity_name} ${r.sector}`.toLowerCase().includes(a))}),n=En(t),s=e.adminLoading?Ke(6,5):n.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Tidak ada entitas bisnis yang sesuai filter.</td></tr>':n.map(({entity:r,depth:o})=>{const d=(r.entity_level??"unit")==="branch"?"Cabang":"Unit Induk",c=Hi.get(r.sector)??r.sector,m=!r.has_children&&!r.has_financial_data,p=r.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Arsip</span>';return`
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
  `}const Za={company_profile:"Profil Perusahaan",policy:"Kebijakan Internal",glossary:"Glosarium Istilah",business_rule:"Aturan Bisnis"},et={sop:"SOP",policy:"Kebijakan",kpi_target:"Target KPI",meeting_note:"Notulen Rapat",contract:"Kontrak"};function ns(e,a){var n;if(!a)return"Grup";const t=e.adminEntities.find(s=>s.entity_id===a)??((n=e.session)==null?void 0:n.scopes.find(s=>s.entity_id===a));return t?t.entity_name:a}function is(e){const a=e.adminLlmProfiles,t=e.adminLlmChain,n=t.length?t.map((r,o)=>{const d=o===0,c=r.role==="primary"?"Utama":r.role==="fallback"?"Cadangan":"Deterministik";return`${o>0?'<span class="admin-llm-chain-arrow">&gt;</span>':""}<span class="admin-llm-chain-step ${d?"is-primary":""}">${l(c)}: ${l(r.profile_name)} (${l(r.model_name)})</span>`}).join(""):'<span class="admin-llm-chain-step is-primary">Deterministik: Mode Deterministik</span>',s=e.adminLlmProfilesLoading?Ke(6,3):a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada profil LLM tersimpan.</td></tr>':a.map(r=>{const o=r.role==="primary"?`<span class="admin-pill-active">${Qa[r.role]}</span>`:r.role==="fallback"?`<span class="admin-pill-warn">${Qa[r.role]}</span>`:`<span class="admin-pill-neutral">${Qa[r.role]}</span>`,d=r.provider==="gemini"?r.has_api_key?`<span>${l(r.api_key_masked)}</span><div class="muted" style="font-size:0.72rem;">Sumber: ${l(r.api_key_source)}</div>`:'<span class="admin-pill-err">Belum diisi</span>':r.provider==="ollama"?`<span class="muted">${l(r.base_url||"http://127.0.0.1:11434")}</span>`:'<span class="muted">Tidak diperlukan</span>',c=r.last_test_ok===!0?`<span class="admin-pill-ok">Berhasil (${r.last_test_latency_ms??0} ms)</span><div class="muted" style="font-size:0.71rem;">${l(wa(r.last_test_at))}</div>`:r.last_test_ok===!1?`<span class="admin-pill-err">Gagal</span><div class="muted" style="font-size:0.71rem;">${l(wa(r.last_test_at))}</div>`:'<span class="muted">Belum diuji</span>',m=!r.is_system_default&&r.role!=="primary",p=e.adminLlmTestingProfileId===r.profile_id;return`
              <tr>
                <td>
                  <strong>${l(r.profile_name)}</strong>
                  ${r.is_system_default?'<div class="muted" style="font-size:0.72rem;">Bawaan sistem</div>':""}
                </td>
                <td>
                  <div>${l(bt[r.provider])}</div>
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
  `}function ss(e){const a=e.adminContextEntries,t=e.adminContextEditingId?a.find(s=>s.entry_id===e.adminContextEditingId)??null:null,n=e.adminContextLoading&&a.length===0?Ke(6,3):e.adminContextError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminContextError)}</span><button class="btn" type="button" id="btn-reload-admin-context">Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada entri konteks perusahaan. Tambahkan profil, kebijakan, glosarium, atau aturan bisnis melalui formulir di atas.</td></tr>':a.map(s=>`
                <tr data-admin-ctx-row="${l(s.entry_id)}">
                  <td><span class="admin-pill-active">${l(Za[s.category]??s.category)}</span></td>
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
              ${Object.keys(Za).map(s=>`<option value="${s}" ${((t==null?void 0:t.category)??"company_profile")===s?"selected":""}>${l(Za[s])}</option>`).join("")}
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
  `}function ls(e){const a=e.adminLlmTraces;if(e.adminTracesLoading&&!a)return`<div class="admin-section-card">${He(3,"Memuat kuota dan jejak LLM...")}</div>`;if(e.adminTracesError&&!a)return`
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
    `;const t=a.quota,n=a.summary,s=t.allowed?'<span class="admin-pill-ok">Kuota Tersedia</span>':'<span class="admin-pill-err">Batas Tercapai</span>',r=a.traces.length===0?'<tr><td colspan="10" class="muted" style="text-align:center;padding:20px;">Belum ada jejak panggilan LLM yang tercatat.</td></tr>':a.traces.slice(0,50).map(o=>{const d=Array.isArray(o.steps)?o.steps:[],c=d.length>0,m=c&&e.adminExpandedTraceId===o.trace_id,f=`trace-steps-${o.trace_id.replace(/[^a-zA-Z0-9_-]/g,"-")}`,h=c?`<button
                type="button"
                class="btn admin-trace-toggle-btn"
                data-toggle-trace="${l(o.trace_id)}"
                aria-expanded="${m?"true":"false"}"
                aria-controls="${l(f)}"
              >Rincian (${l(String(d.length))})</button>`:'<span class="muted">0 langkah</span>',u=m?`<tr class="admin-trace-detail-row" id="${l(f)}" data-trace-detail="${l(o.trace_id)}">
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
                        ${d.map(v=>{const y=v.tool_name?fn[v.tool_name]??v.tool_name.replace(/_/g," "):"n.a.",A=String(v.status||"").toLowerCase(),S=A==="ok"||A==="success"||A==="passed"?`<span class="admin-pill-ok">${l(v.status)}</span>`:A==="error"||A==="failed"?`<span class="admin-pill-err">${l(v.status)}</span>`:`<span class="admin-pill-neutral">${l(v.status||"n.a.")}</span>`;return`
                              <tr>
                                <td class="num tabular">${l(String(v.step_index))}</td>
                                <td>${l(v.node||"n.a.")}</td>
                                <td>${l(y)}</td>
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
              <td class="tabular" style="white-space:nowrap;">${l(wa(o.created_at))}</td>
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
              <td>${h}</td>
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
  `}function rs(e){const a=e.adminKnowledgeDocs,t=e.adminSemanticMetrics,n=e.adminKnowledgeLoading&&a.length===0?Ke(6,3):e.adminKnowledgeError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminKnowledgeError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada dokumen pengetahuan perusahaan. Tambahkan SOP, kebijakan, target KPI, notulen rapat, atau kontrak melalui formulir di atas.</td></tr>':a.map(o=>{const d=ns(e,o.entity_id),c=o.entity_id?"admin-pill-neutral":"admin-pill-ok";return`
                <tr data-admin-kdoc-row="${l(o.doc_id)}">
                  <td><span class="admin-pill-active">${l(et[o.doc_type]??o.doc_type)}</span></td>
                  <td>
                    <strong>${l(o.title)}</strong>
                    ${o.source_ref?`<div class="muted" style="font-size:0.74rem; margin-top:2px;">Sumber: ${l(o.source_ref)}</div>`:""}
                  </td>
                  <td><span class="${c}">${l(d)}</span></td>
                  <td class="num tabular">${l(String(o.chunk_count))}</td>
                  <td>
                    <div class="tabular" style="font-size:0.78rem; white-space:nowrap;">${l(wa(o.updated_at))}</div>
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
              `}).join(""),s=e.adminSemanticLoading&&t.length===0?Ke(5,3):e.adminSemanticError?`<tr><td colspan="5"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminSemanticError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada metrik terdaftar pada kamus metrik resmi.</td></tr>':t.map(o=>{const d=o.group_account_codes.length>0?`<div class="admin-chip-wrap">${o.group_account_codes.map(m=>`<span class="admin-code-chip tabular">${l(m)}</span>`).join("")}</div>`:'<span class="val-na">n.a.</span>',c=o.synonyms.length>0?l(o.synonyms.join(", ")):'<span class="val-na">n.a.</span>';return`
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
              ${Object.keys(et).map(o=>`<option value="${o}">${l(et[o])}</option>`).join("")}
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
  `}function os(e){const a=e.adminLlmSubTab,t=a==="profiles"?is(e):a==="context"?ss(e):a==="knowledge"?rs(e):ls(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan LLM, Konteks, Dokumen, dan Jejak">
      <button class="admin-subtab-btn ${a==="profiles"?"is-active":""}" type="button" role="tab" aria-selected="${a==="profiles"?"true":"false"}" data-admin-llm-subtab="profiles">Profil Penyedia</button>
      <button class="admin-subtab-btn ${a==="context"?"is-active":""}" type="button" role="tab" aria-selected="${a==="context"?"true":"false"}" data-admin-llm-subtab="context">Konteks Perusahaan (Lapis 1)</button>
      <button class="admin-subtab-btn ${a==="traces"?"is-active":""}" type="button" role="tab" aria-selected="${a==="traces"?"true":"false"}" data-admin-llm-subtab="traces">Kuota & Jejak LLM</button>
      <button class="admin-subtab-btn ${a==="knowledge"?"is-active":""}" type="button" role="tab" aria-selected="${a==="knowledge"?"true":"false"}" data-admin-llm-subtab="knowledge">Dokumen & Kamus</button>
    </div>
    ${t}
  `}function ds(e){var s;const a=e.adminAlertEntityId||((s=e.adminEntities[0])==null?void 0:s.entity_id)||e.entityId||e.companyId,t=Yi(e.alertRules),n=e.alertRulesIsCustomized?'<span class="admin-pill-active">Kustom</span>':'<span class="admin-pill-neutral">Bawaan</span>';return`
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
      ${e.alertRulesLoading?He(3):`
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
  `}function cs(e){const a=e.adminUsers.filter(n=>!n.is_demo);return`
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
          <tbody>${a.length?a.map(n=>{const s=xn(n),r=St.filter(d=>s[d.field]).map(d=>d.shortLabel).join(", "),o=e.adminWaTestingUserId===n.user_id;return`
            <tr>
              <td>
                <strong>${l(n.username)}</strong>
                <div class="muted" style="font-size:0.76rem;">${l(n.full_name)}</div>
              </td>
              <td>${n.wa_bound?`<span class="admin-pill-active">${l(n.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
              <td>${l(zi[s.recipient_role_profile])}</td>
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
  `}function us(e){var o;const a=e.adminBotStatus,t=(a==null?void 0:a.status)==="active"?'<span class="admin-pill-ok">Aktif</span>':(a==null?void 0:a.status)==="disconnected"?'<span class="admin-pill-warn">Perangkat Terputus</span>':`<span class="admin-pill-err">${l((a==null?void 0:a.status)??"Belum diperiksa")}</span>`,n=e.adminScheduler,s=n==null?void 0:n.settings,r=(o=n==null?void 0:n.recent_logs)!=null&&o.length?n.recent_logs.slice(0,12).map(d=>`
            <tr>
              <td class="tabular" style="white-space:nowrap;">${l(wa(d.started_at))}</td>
              <td>${l(Ut[d.job_type]??d.job_type)}</td>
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
                ${e.adminSchedulerRunningJob===d?"Menjalankan...":`Jalankan ${Ut[d]}`}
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
                    ${Wi.map(d=>`<option value="${d.value}" ${s.weekly_day_of_week===d.value?"selected":""}>${d.label}</option>`).join("")}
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
          `:He(2)}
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
  `}function ps(e){const a=e.adminAlertsSubTab,t=a==="rules"?ds(e):a==="wa_bindings"?cs(e):us(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan Pengingat dan WhatsApp">
      <button class="admin-subtab-btn ${a==="rules"?"is-active":""}" type="button" role="tab" aria-selected="${a==="rules"?"true":"false"}" data-admin-alert-subtab="rules">Aturan Pengingat</button>
      <button class="admin-subtab-btn ${a==="wa_bindings"?"is-active":""}" type="button" role="tab" aria-selected="${a==="wa_bindings"?"true":"false"}" data-admin-alert-subtab="wa_bindings">Tautan WhatsApp</button>
      <button class="admin-subtab-btn ${a==="gateway_scheduler"?"is-active":""}" type="button" role="tab" aria-selected="${a==="gateway_scheduler"?"true":"false"}" data-admin-alert-subtab="gateway_scheduler">Gateway & Penjadwal</button>
    </div>
    ${t}
  `}function ms(e,a,t){var L,E,D,P,w,j,T,R,q,W,ie,ae,ne,re,N,G,Y;const n=a.adminTab,s=n==="users"?as(a):n==="entities"?ts(a):n==="llm"?os(a):ps(a);e.innerHTML=`
    <div class="admin-page">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-weight:500;">Administrasi & Tata Kelola</h2>
          <p class="admin-form-hint" style="margin-top:2px;">Kelola operator, cakupan RBAC per entitas, registri unit dan cabang, urutan penyedia LLM, pengingat, serta gateway WhatsApp.</p>
        </div>
        <button class="btn btn-sm" type="button" id="btn-reload-admin" ${a.adminLoading?"disabled":""}>${a.adminLoading?"Memuat...":"Muat Ulang"}</button>
      </div>
      ${Ji(a)}
      <div class="tab-bar" role="tablist" aria-label="Bagian Administrasi" style="margin-bottom:14px;">
        <button class="tab-btn ${n==="users"?"is-active":""}" type="button" role="tab" aria-selected="${n==="users"?"true":"false"}" data-admin-tab="users">Operator & Hak Akses</button>
        <button class="tab-btn ${n==="entities"?"is-active":""}" type="button" role="tab" aria-selected="${n==="entities"?"true":"false"}" data-admin-tab="entities">Entitas Bisnis</button>
        <button class="tab-btn ${n==="llm"?"is-active":""}" type="button" role="tab" aria-selected="${n==="llm"?"true":"false"}" data-admin-tab="llm">Konfigurasi LLM</button>
        <button class="tab-btn ${n==="alerts"?"is-active":""}" type="button" role="tab" aria-selected="${n==="alerts"?"true":"false"}" data-admin-tab="alerts">Pengingat & WA</button>
      </div>
      ${s}
      ${Zi(a)}
      ${es(a)}
    </div>
  `,e.querySelectorAll("[data-admin-tab]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.adminTab;t.onSelectAdminTab(F)})}),e.querySelectorAll("[data-admin-alert-subtab]").forEach($=>{$.addEventListener("click",()=>{t.onSelectAdminAlertsSubTab($.dataset.adminAlertSubtab)})}),e.querySelectorAll("[data-admin-llm-subtab]").forEach($=>{$.addEventListener("click",()=>{t.onSelectAdminLlmSubTab($.dataset.adminLlmSubtab)})}),(L=e.querySelector("#btn-reload-admin-context"))==null||L.addEventListener("click",()=>{t.onReloadAdminContext()}),(E=e.querySelector("#btn-cancel-admin-context"))==null||E.addEventListener("click",()=>{t.onStartEditAdminContext(null)}),e.querySelectorAll("[data-admin-ctx-edit]").forEach($=>{$.addEventListener("click",()=>{t.onStartEditAdminContext($.dataset.adminCtxEdit??null)})}),e.querySelectorAll("[data-admin-ctx-delete]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.adminCtxDelete;F&&t.onDeleteAdminContext(F)})});const r=e.querySelector("#admin-context-form");r==null||r.addEventListener("submit",$=>{$.preventDefault();const F=new FormData(r),V=String(F.get("title")??"").trim(),Z=String(F.get("content")??"").trim();if(!V||!Z)return;const ee=String(F.get("category")??"company_profile"),X=Math.max(0,Math.min(1e4,Number(F.get("sort_order")??100))),M=F.get("is_active")==="on",K=r.dataset.editingId??"";K?t.onUpdateAdminContext(K,{category:ee,title:V,content:Z,sort_order:X,is_active:M}):t.onCreateAdminContext({category:ee,title:V,content:Z,sort_order:X,is_active:M})}),(D=e.querySelector("#btn-reload-admin-traces"))==null||D.addEventListener("click",()=>{t.onReloadAdminTraces()}),e.querySelectorAll("[data-toggle-trace]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.toggleTrace;F&&t.onToggleTraceExpand(F)})}),e.querySelectorAll("[data-reload-admin-knowledge]").forEach($=>{$.addEventListener("click",()=>{t.onReloadAdminKnowledge()})}),e.querySelectorAll("[data-admin-kdoc-delete]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.adminKdocDelete;F&&t.onDeleteKnowledgeDoc(F)})});const o=e.querySelector("#admin-knowledge-form");o==null||o.addEventListener("submit",$=>{$.preventDefault();const F=new FormData(o),V=String(F.get("title")??"").trim(),Z=String(F.get("content")??"").trim();if(!V||!Z)return;const ee=String(F.get("doc_type")??"sop"),X=String(F.get("entity_id")??"").trim(),M=String(F.get("source_ref")??"").trim();t.onCreateKnowledgeDoc({title:V,doc_type:ee,entity_id:X||null,source_ref:M,content:Z})}),(P=e.querySelector("#btn-reload-admin"))==null||P.addEventListener("click",()=>void t.onReloadAdmin());const d=e.querySelector("#admin-user-search");d==null||d.addEventListener("input",()=>t.onFilterUsers({q:d.value}));const c=e.querySelector("#admin-user-status");c==null||c.addEventListener("change",()=>t.onFilterUsers({status:c.value}));const m=e.querySelector("#admin-user-entity");m==null||m.addEventListener("change",()=>t.onFilterUsers({entity_id:m.value}));const p=e.querySelector("#admin-entity-search");p==null||p.addEventListener("input",()=>t.onFilterEntities({q:p.value}));const f=e.querySelector("#admin-entity-level");f==null||f.addEventListener("change",()=>t.onFilterEntities({level:f.value}));const h=e.querySelector("#admin-entity-status");h==null||h.addEventListener("change",()=>t.onFilterEntities({status:h.value})),(w=e.querySelector("#btn-open-create-user"))==null||w.addEventListener("click",()=>t.onOpenDrawer({kind:"user_create",targetId:null},"btn-open-create-user")),e.querySelectorAll("[data-admin-user-edit]").forEach($=>{$.addEventListener("click",()=>t.onOpenDrawer({kind:"user_edit",targetId:$.dataset.adminUserEdit??null},$.id))}),(j=e.querySelector("#btn-open-create-entity"))==null||j.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_create",targetId:null},"btn-open-create-entity")),e.querySelectorAll("[data-admin-entity-edit]").forEach($=>{$.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_edit",targetId:$.dataset.adminEntityEdit??null},$.id))}),(T=e.querySelector("#btn-open-create-llm"))==null||T.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_create",targetId:null},"btn-open-create-llm")),e.querySelectorAll("[data-admin-llm-edit]").forEach($=>{$.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_edit",targetId:$.dataset.adminLlmEdit??null},$.id))}),e.querySelectorAll("[data-admin-wa-open]").forEach($=>{$.addEventListener("click",()=>t.onOpenDrawer({kind:"wa_bind",targetId:$.dataset.adminWaOpen??null},$.id))}),e.querySelectorAll("[data-admin-user-toggle]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.nextActive==="1";t.onOpenModal({kind:F?"user_reactivate":"user_deactivate",targetId:$.dataset.adminUserToggle??"",title:F?"Aktifkan Operator":"Nonaktifkan Operator",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-user-delete]").forEach($=>{$.addEventListener("click",()=>{t.onOpenModal({kind:"user_delete",targetId:$.dataset.adminUserDelete??"",title:"Hapus Operator",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-toggle]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.nextActive==="1";t.onOpenModal({kind:F?"entity_reactivate":"entity_archive",targetId:$.dataset.adminEntityToggle??"",title:F?"Aktifkan Entitas":"Arsipkan Entitas",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-delete]").forEach($=>{$.addEventListener("click",()=>{t.onOpenModal({kind:"entity_delete",targetId:$.dataset.adminEntityDelete??"",title:"Hapus Entitas",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-delete]").forEach($=>{$.addEventListener("click",()=>{t.onOpenModal({kind:"llm_delete",targetId:$.dataset.adminLlmDelete??"",title:"Hapus Profil LLM",label:$.dataset.label??""})})}),(R=e.querySelector("#btn-reset-llm-deterministic"))==null||R.addEventListener("click",()=>{t.onOpenModal({kind:"llm_reset",targetId:"deterministic",title:"Reset ke Deterministik",label:"Mode Deterministik"})}),(q=e.querySelector("#btn-open-clone-alerts"))==null||q.addEventListener("click",$=>{const F=$.currentTarget.dataset.sourceEntity??"";t.onOpenModal({kind:"alert_clone",targetId:F,title:"Salin Aturan ke Unit Lain",label:F})}),(W=e.querySelector("#btn-open-reset-alerts"))==null||W.addEventListener("click",$=>{const F=$.currentTarget.dataset.targetEntity??"";t.onOpenModal({kind:"alert_reset",targetId:F,title:"Reset Aturan ke Bawaan",label:F})}),e.querySelectorAll("[data-admin-wa-unbind]").forEach($=>{$.addEventListener("click",()=>{t.onOpenModal({kind:"wa_unbind",targetId:$.dataset.adminWaUnbind??"",title:"Cabut Tautan WhatsApp",label:$.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-test]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.adminLlmTest??"";F&&t.onTestLlmProfile(F)})}),e.querySelectorAll("[data-admin-wa-test]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.adminWaTest??"";F&&t.onTestAdminUserWa(F)})});const u=e.querySelector("#admin-side-panel-backdrop");u==null||u.addEventListener("click",$=>{$.target===u&&t.onCloseDrawer()}),(ie=e.querySelector("#btn-close-admin-drawer"))==null||ie.addEventListener("click",()=>t.onCloseDrawer()),(ae=e.querySelector("#btn-cancel-admin-drawer"))==null||ae.addEventListener("click",()=>t.onCloseDrawer());const v=e.querySelector("#admin-modal-backdrop");v==null||v.addEventListener("click",$=>{$.target===v&&t.onCloseModal()}),(ne=e.querySelector("#btn-close-admin-modal"))==null||ne.addEventListener("click",()=>t.onCloseModal()),(re=e.querySelector("#btn-cancel-admin-modal"))==null||re.addEventListener("click",()=>t.onCloseModal()),(N=e.querySelector("#btn-confirm-admin-modal"))==null||N.addEventListener("click",()=>{const $=a.adminModal;if($)if($.kind==="user_deactivate")t.onUpdateUser($.targetId,{is_active:!1});else if($.kind==="user_reactivate")t.onUpdateUser($.targetId,{is_active:!0});else if($.kind==="user_delete")t.onDeleteUser($.targetId);else if($.kind==="entity_archive")t.onUpdateEntity($.targetId,{is_active:!1});else if($.kind==="entity_reactivate")t.onUpdateEntity($.targetId,{is_active:!0});else if($.kind==="entity_delete")t.onDeleteEntity($.targetId);else if($.kind==="llm_delete")t.onDeleteLlmProfile($.targetId);else if($.kind==="llm_reset")t.onResetLlmDeterministic();else if($.kind==="alert_reset")t.onResetAlertRules($.targetId);else if($.kind==="alert_clone"){const F=Array.from(e.querySelectorAll('input[name="clone_target"]:checked')).map(V=>V.value);F.length>0&&t.onCloneAlertRules($.targetId,F)}else $.kind==="wa_unbind"&&t.onUnbindAdminUserWa($.targetId)});const y=e.querySelector("#admin-user-drawer-form");y&&(y.querySelectorAll("[data-role-preset]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.rolePreset;y.querySelectorAll("input[data-matrix-ent]").forEach(V=>{const Z=V.dataset.matrixGroup==="1",ee=V.dataset.matrixPerm;F==="admin_group"?V.checked=!0:F==="analyst_unit"?V.checked=!Z&&(ee==="read"||ee==="edit"||ee==="run"):F==="viewer"?V.checked=ee==="read":V.checked=!1})})}),y.addEventListener("submit",$=>{$.preventDefault();const F=new FormData(y),V=Qi(y);if(V.length===0)return;const Z=y.dataset.targetId??"",ee=String(F.get("full_name")??"").trim(),X=String(F.get("password")??"");if(Z){const M={full_name:ee,scopes:V};X.trim()&&(M.password=X),t.onUpdateUser(Z,M)}else t.onCreateUser({username:String(F.get("username")??"").trim(),full_name:ee,password:X,scopes:V})}));const A=e.querySelector("#admin-entity-drawer-form");if(A){const $=A.querySelector("#adm-ent-level"),F=A.querySelector("#adm-ent-parent-wrap");$==null||$.addEventListener("change",()=>{F&&(F.style.display=$.value==="branch"?"":"none")}),A.addEventListener("submit",V=>{V.preventDefault();const Z=new FormData(A),ee=A.dataset.targetId??"",X=String(Z.get("entity_level")??"unit")==="branch"?"branch":"unit",M=String(Z.get("wa_aliases")??"").split(",").map(de=>de.trim()).filter(Boolean),K=String(Z.get("erp_branch_code")??"").trim(),O=String(Z.get("parent_entity_id")??"").trim(),te=Math.max(14,Number(Z.get("min_cash_floor_days")??14));ee?t.onUpdateEntity(ee,{entity_name:String(Z.get("entity_name")??"").trim(),sector:String(Z.get("sector")??"other_sector"),min_cash_floor_days:te,entity_level:X,parent_entity_id:X==="branch"&&O||null,reporting_scope:String(Z.get("reporting_scope")??"full_5_fat"),wa_aliases:M,erp_branch_code:K||null}):t.onCreateEntity({entity_id:String(Z.get("entity_id")??"").trim(),entity_name:String(Z.get("entity_name")??"").trim(),sector:String(Z.get("sector")??"other_sector"),min_cash_floor_days:te,entity_level:X,parent_entity_id:X==="branch"&&O||null,reporting_scope:String(Z.get("reporting_scope")??"full_5_fat"),wa_aliases:M,erp_branch_code:K||null,is_active:!0})})}const S=e.querySelector("#admin-llm-drawer-form");if(S){const $=S.querySelector("#adm-llm-provider"),F=S.querySelector("#adm-llm-url-wrap"),V=S.querySelector("#adm-llm-key-wrap"),Z=S.querySelector("#adm-llm-model");$==null||$.addEventListener("change",()=>{const ee=$.value;F&&(F.style.display=ee==="ollama"?"":"none"),V&&(V.style.display=ee==="gemini"?"":"none"),Z&&!Z.disabled&&(ee==="ollama"?Z.value="qwen2.5:7b":ee==="gemini"?Z.value="gemini-2.5-flash-lite":Z.value="deterministic")}),S.addEventListener("submit",ee=>{ee.preventDefault();const X=new FormData(S),M=S.dataset.targetId??"",K=M?a.adminLlmProfiles.find(ke=>ke.profile_id===M)??null:null,O=K!=null&&K.is_system_default?"deterministic":String(X.get("provider")??(K==null?void 0:K.provider)??"gemini"),te=String(X.get("api_key")??"").trim(),de=X.get("clear_api_key")==="on",me=Math.max(3,Math.min(120,Number(X.get("timeout_sec")??15))),Se=Math.max(0,Number(X.get("max_daily_calls")??250));if(M){const ke={profile_name:String(X.get("profile_name")??"").trim(),role:String(X.get("role")??"standby"),timeout_sec:me,max_daily_calls:Se,clear_api_key:de};K!=null&&K.is_system_default||(ke.provider=O,ke.model_name=String(X.get("model_name")??"").trim()||void 0,ke.base_url=String(X.get("base_url")??"").trim()),te&&(ke.api_key=te),t.onUpdateLlmProfile(M,ke)}else t.onCreateLlmProfile({profile_name:String(X.get("profile_name")??"").trim(),provider:O,model_name:String(X.get("model_name")??"").trim()||null,base_url:String(X.get("base_url")??"").trim(),api_key:te||null,timeout_sec:me,max_daily_calls:Se,role:String(X.get("role")??"standby")})})}const x=e.querySelector("#admin-wa-drawer-form");if(x){const $=x.querySelector("#adm-wa-profile");$==null||$.addEventListener("change",()=>{const F=Vi($.value);for(const V of St){const Z=x.querySelector(`input[name="${V.field}"]`);Z&&(Z.checked=F[V.field])}}),x.addEventListener("submit",F=>{F.preventDefault();const V=x.dataset.targetId??"";if(!V)return;const Z=new FormData(x),ee=String(Z.get("whatsapp_e164")??"").trim(),X={recipient_role_profile:String(Z.get("recipient_role_profile")??"auto"),digest_daily_cash:Z.get("digest_daily_cash")==="on",digest_urgent_bills:Z.get("digest_urgent_bills")==="on",digest_weekly_cash:Z.get("digest_weekly_cash")==="on",digest_monthly_report:Z.get("digest_monthly_report")==="on"};ee?t.onBindAdminUserWa(V,ee,X):t.onUpdateAdminUserWaPrefs(V,X)})}const _=e.querySelector("#admin-alert-entity-select");_==null||_.addEventListener("change",()=>void t.onSelectAdminAlertEntity(_.value));const C=e.querySelector("#admin-alert-rules-form");C==null||C.addEventListener("submit",$=>{$.preventDefault();const F=C.dataset.entityId??"";if(!F)return;const V=new FormData(C),Z=Sn.map(ee=>{const X=ee.rule_key,M=[];V.get(`ch_web_${X}`)==="on"&&M.push("web"),V.get(`ch_wa_${X}`)==="on"&&M.push("whatsapp"),M.length===0&&M.push("web");const K=V.get(`days_${X}`),O=V.get(`pct_${X}`);return{rule_key:X,enabled:V.get(`enabled_${X}`)==="on",schedule_wib:String(V.get(`schedule_${X}`)??ee.schedule_wib),threshold_days:K!==null?Math.max(0,Number(K)):null,threshold_pct:O!==null?(B(String(O))??0).toFixed(2):null,channels:M}});t.onSaveAlertRules(F,Z)}),(G=e.querySelector("#btn-reload-bot-status"))==null||G.addEventListener("click",()=>void t.onReloadBotStatus()),(Y=e.querySelector("#btn-reload-scheduler"))==null||Y.addEventListener("click",()=>void t.onReloadScheduler());const k=e.querySelector("#admin-sched-dry-run");k==null||k.addEventListener("change",()=>t.onToggleSchedulerDryRun(k.checked)),e.querySelectorAll("[data-admin-sched-run]").forEach($=>{$.addEventListener("click",()=>{const F=$.dataset.adminSchedRun;t.onRunSchedulerNow(F,a.adminSchedulerDryRun)})});const b=e.querySelector("#admin-scheduler-form");b==null||b.addEventListener("submit",$=>{$.preventDefault();const F=new FormData(b);t.onSaveScheduler({enabled:F.get("enabled")==="on",send_whatsapp_live:F.get("send_whatsapp_live")==="on",sync_interval_minutes:Math.max(15,Math.min(60,Number(F.get("sync_interval_minutes")??30))),weekly_enabled:F.get("weekly_enabled")==="on",weekly_day_of_week:Math.max(1,Math.min(7,Number(F.get("weekly_day_of_week")??1))),weekly_time_wib:String(F.get("weekly_time_wib")??"08:00"),monthly_enabled:F.get("monthly_enabled")==="on",monthly_day_of_month:Math.max(1,Math.min(28,Number(F.get("monthly_day_of_month")??1))),monthly_time_wib:String(F.get("monthly_time_wib")??"08:30")})})}const An='<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Pn(e){const a=e.drilldownOpen,t=e.drilldownLoading,n=e.drilldownData;let s='<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>';if(t)s=He(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(n){const r=n.variance_bridge.map(d=>`
      <div class="kv-cell">
        <span>${l(d.label)}</span>
        <strong>${l(z(d.amount_idr))}</strong>
      </div>`).join(""),o=n.lines.map(d=>`
      <tr>
        <td style="white-space:nowrap;">${l(be(d.txn_date))}</td>
        <td>
          <strong>${l(d.doc_ref)}</strong>
          <div class="subline">${l(d.counterparty)} | ${l(d.description)}</div>
        </td>
        <td class="num">${l(z(d.amount_idr))}</td>
      </tr>`).join("");s=`
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong>Akun ${l(n.account_key)} (${l(n.group_codes.join(", "))})</strong>
        <span class="badge ${n.summary.reconciled?"is-ok":"is-danger"}">${n.summary.reconciled?"Rekonsiliasi Rp 0":`Selisih ${l(z(n.summary.reconciliation_diff_idr))}`}</span>
      </div>
      <div class="kv-mini">
        <div class="kv-cell"><span>Aktual Buku Besar</span><strong>${l(z(n.summary.ledger_actual_idr))}</strong></div>
        <div class="kv-cell"><span>Anggaran</span><strong>${l(z(n.summary.budget_idr))}</strong></div>
        <div class="kv-cell"><span>Selisih (BvA)</span><strong>${l(z(n.summary.variance_idr))}</strong></div>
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
  `}function Va(e,a,t){var n,s;e.querySelectorAll("[data-drilldown-key]").forEach(r=>{r.addEventListener("click",o=>{o.stopPropagation();const d=r.dataset.drilldownKey;d&&a&&a(d)})}),(n=e.querySelector("#btn-close-drilldown"))==null||n.addEventListener("click",()=>t==null?void 0:t()),(s=e.querySelector("#drilldown-backdrop"))==null||s.addEventListener("click",()=>t==null?void 0:t())}function bs(e,a,t){var _,C,k,b,L,E,D,P,w,j;const n=a.workspace;if(!n)return;const s=((_=a.lastRun)==null?void 0:_.report.checks)??n.report.checks??[],r=n.dependencies??[],o=((C=a.draft)==null?void 0:C.corrections)??[],d=n.adjustments??[],c=!!((k=a.session)!=null&&k.is_demo),m=Re(a,"edit"),p=Re(a,"approve"),f=Re(a,"run"),h=!c&&(m||f),u=a.draftDirty||!!a.conflict409||a.approvalSubmitting,v=((b=a.lastRun)==null?void 0:b.issues)??[],y=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(T=>T.revision===n.revision&&T.pdf===a.pdfPref&&T.ready))??null,A=s.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':s.map(T=>{const R=le(T.diff_idr,!T.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${l(T.label)}
                  ${T.period_id?`<div class="row-sub">${l(T.entity_id??"")} | ${l(T.period_id)}</div>`:""}
                </th>
                <td class="num">${l(z(T.left_idr))}</td>
                <td class="num">${l(z(T.right_idr))}</td>
                <td class="num ${R}">${l(z(T.diff_idr))}</td>
                <td><span class="badge ${T.passed?"is-ok":"is-danger"}">${T.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),S=r.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${r.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${r.map(T=>`<li><strong>${l(T.title)}</strong> (${l(T.cycle)} | ${l(T.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",x=v.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${v.map(T=>`<li>${l(T)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${x}
    ${S}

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
          ${f?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
          ${y&&y.ready&&h?`<button type="button" class="btn btn-soft" id="btn-submit-pub-approval" ${u?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Penerbitan (Web & WA)"}</button>`:""}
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
                    ${o.map(T=>`<tr><td>${l(T.account)} (${l(T.party)})</td><td class="num">${l(z(T.source))}</td><td class="num">${l(z(T.value))}</td><td>${l(T.reason)}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${p?`<button type="button" class="btn btn-primary" id="btn-approve-corr" ${a.draftDirty||a.conflict409?"disabled":""}>Sahkan Paket Koreksi</button>`:""}
                ${h?`<button type="button" class="btn btn-soft" id="btn-submit-corr-approval" ${u?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Persetujuan (Web & WA)"}</button>`:""}
                ${!p&&!h?'<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>':""}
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
                    ${d.map(T=>`<tr><td>${l(T.account)}</td><td class="num">${l(z(T.value))}</td><td>${l(T.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(L=e.querySelector("#chk-allow-pdf"))==null||L.addEventListener("change",T=>{t.onTogglePdf(T.target.checked)}),(E=e.querySelector("#btn-approve-corr"))==null||E.addEventListener("click",()=>void t.onApproveCorrections()),(D=e.querySelector("#btn-submit-corr-approval"))==null||D.addEventListener("click",()=>{t.onSubmitApproval("approve_correction",null)}),(P=e.querySelector("#btn-run-checks"))==null||P.addEventListener("click",()=>void t.onRunChecks()),(w=e.querySelector("#btn-submit-pub-approval"))==null||w.addEventListener("click",()=>{y&&t.onSubmitApproval("publish_report",y.id)}),(j=e.querySelector("#btn-go-reporting"))==null||j.addEventListener("click",()=>t.onOpenReporting())}const at={operational:"Operasional",variance:"Varians",policy:"Kebijakan Unit",event:"Kejadian Khusus"};function Ln(e){var m;const a=Re(e,"edit")&&!((m=e.session)!=null&&m.is_demo),t=e.entityNotesCollapsed,n=e.entityContextNotes,s=e.entityNoteEditingId?n.find(p=>p.note_id===e.entityNoteEditingId)??null:null,r=/^\d{4}-\d{2}$/.test(e.period)?e.period:"",o=t?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit",d=a?`
      <form class="entity-note-form" id="entity-note-form" data-editing-id="${l((s==null?void 0:s.note_id)??"")}" novalidate>
        <div class="entity-note-form-grid">
          <div class="field">
            <label for="en-note-type">Jenis Catatan</label>
            <select id="en-note-type" name="note_type">
              ${Object.keys(at).map(p=>`<option value="${p}" ${((s==null?void 0:s.note_type)??"operational")===p?"selected":""}>${l(at[p])}</option>`).join("")}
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
                        <span class="badge is-accent">${l(at[p.note_type]??p.note_type)}</span>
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
          ${An}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="entity-notes-body" aria-hidden="${t}">
        <div class="collapse-panel-inner">
          ${d}
          ${c}
        </div>
      </div>
    </article>
  `}function Tn(e,a,t){var s,r,o;(s=e.querySelector("#btn-toggle-entity-notes"))==null||s.addEventListener("click",()=>{const d=!a.entityNotesCollapsed;t.onToggleEntityNotes?t.onToggleEntityNotes(d):(a.entityNotesCollapsed=d,Cn(d))}),(r=e.querySelector("#btn-reload-entity-notes"))==null||r.addEventListener("click",()=>{var d;(d=t.onReloadEntityNotes)==null||d.call(t)}),(o=e.querySelector("#btn-cancel-entity-note"))==null||o.addEventListener("click",()=>{var d;(d=t.onStartEditEntityNote)==null||d.call(t,null)}),e.querySelectorAll("[data-edit-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var m;const c=d.dataset.editEntityNote??null;(m=t.onStartEditEntityNote)==null||m.call(t,c)})}),e.querySelectorAll("[data-delete-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var m;const c=d.dataset.deleteEntityNote;c&&((m=t.onDeleteEntityNote)==null||m.call(t,c))})});const n=e.querySelector("#entity-note-form");n==null||n.addEventListener("submit",d=>{var v,y;d.preventDefault();const c=new FormData(n),m=String(c.get("content")??"").trim();if(!m)return;const p=String(c.get("note_type")??"operational"),f=String(c.get("period_id")??"").trim(),h=f||null,u=n.dataset.editingId??"";u?(v=t.onUpdateEntityNote)==null||v.call(t,u,{note_type:p,period_id:h,content:m}):(y=t.onCreateEntityNote)==null||y.call(t,{note_type:p,period_id:h,content:m,is_active:!0})})}function Cn(e){const a=document.getElementById("card-entity-notes"),t=document.getElementById("btn-toggle-entity-notes"),n=document.getElementById("entity-notes-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function Oe(e,a){const t=document.getElementById("analyst-entity-notes-slot");return t?(t.innerHTML=Ln(e),Tn(t,e,a),!0):!1}const gs=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"}],fs={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function qa(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(s=>s.key===e);return n!=null&&n.label?n.label:fs[e]??e}function vs(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function ys(e){if(!e||!e.is_open)return"";const a=Math.min(100,Math.max(0,Math.round((Number(e.progress_ratio)||0)*100))),t=be(e.as_of);return`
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
  `}function hs(e,a,t,n,s="prorata"){const r=new Map(e.columns.map(m=>[m.key,m])),o=(m,p)=>{var f;return((f=r.get(m))==null?void 0:f.is_versus)??p},d=!!(n!=null&&n.is_open&&s==="prorata"),c=n!=null&&n.is_open?` (${n.mode})`:"";return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_budget",label:"Anggaran Pro-Rata",isVersus:!1},{key:"prorata_bva",label:"BvA Pro-Rata",isVersus:!0},{key:"prorata_bva_pct",label:"BvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"bva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"budget",label:"Anggaran",isVersus:o("budget",!1)},{key:"delta",label:"BvA",isVersus:o("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:o("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_forecast",label:"Prakiraan Pro-Rata",isVersus:!1},{key:"prorata_fva",label:"FvA Pro-Rata",isVersus:!0},{key:"prorata_fva_pct",label:"FvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"fva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:o("forecast",!1)},{key:"fva",label:"FvA",isVersus:o("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:o("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior",label:t,isVersus:o("prior",!1)},{key:"period_delta",label:"Delta",isVersus:o("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:o("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:o("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:o("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:o("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:o("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:o("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:o("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:o("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:o("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:o("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:o("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:o("fof_pct",!0),isPct:!0}]}function Mn(e,a,t){var m;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const p=e.period_ids,f=p.map(u=>`<th scope="col" class="num">${l(u)}</th>`).join(""),h=e.rows.map(u=>{var _,C,k;const v=a.analystDrawerOpen&&u.key===a.selectedRowKey,y=!!((C=(_=n==null?void 0:n.row_notes)==null?void 0:_[e.key])!=null&&C[u.key]),A=p.map((b,L)=>{var E;return`<td class="num">${l(ue(((E=u.series)==null?void 0:E[L])??null,u.unit))}</td>`}).join(""),S=((k=u.fof_series)==null?void 0:k[0])??null,x=le(S,!0,Ve(u));return`
          <tr class="${v?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${l(u.key)}">
                <span class="row-btn-main">
                  <span>${l(u.label)}</span>
                  <span class="row-sub">${l(u.key)}${y?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${A}
            <td class="num ${x}">${l(ue(S,u.unit,!0))}</td>
          </tr>
        `}).join("");return`
      <div class="table-scroll">
        <table aria-label="Tabel Proyeksi Kas 6 Bulan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${f}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>${h}</tbody>
        </table>
      </div>
    `}const s=(m=a.workspace)==null?void 0:m.report.period_progress,r=!!(s!=null&&s.is_open),o=hs(e,a.comparator,t,s,a.openPeriodBasis),d=e.key==="Pajak",c=e.rows.map(p=>{var S,x;const f=a.analystDrawerOpen&&p.key===a.selectedRowKey,h=!!((x=(S=n==null?void 0:n.row_notes)==null?void 0:S[e.key])!=null&&x[p.key]),u=Ve(p),v=p.key.endsWith("-NI")||p.key.endsWith("-GP")||p.key.endsWith("-EBITDA")||p.key==="BS-TA"||p.key==="BS-TLE"||p.key==="CF-END"||p.key==="TX-TTC"||p.key==="consolidated_revenue",y=o.map(_=>{const C=p[_.key]??null;let k=p.unit;_.isPct&&(k=(_.pctUnitKey?p[_.pctUnitKey]:void 0)??(p.unit==="%"?"poin persentase":p.unit==="hari"?"hari":"%"));const b=le(C,_.isVersus,u),L=ue(C,k,_.isVersus);return`<td class="num ${b}">${l(L)}</td>`}).join(""),A=d?`<td>${p.filing_status?`<span class="badge">${l(p.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${v?"is-total ":""}${f?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${l(p.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${l(p.label)}</span>
                  <span class="row-sub">${l(p.key)}${h?" | Ada catatan":""}${r&&p.is_provisional_accrual?'<span class="provisional-tag">Estimasi Sementara</span>':""}</span>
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
  `}function Dn(e,a){var f,h;const t=a.workspace,n=a.draft;if(!t||!n)return"";const s=Re(a,"edit"),r=e.rows.find(u=>u.key===a.selectedRowKey)??e.rows[0]??null,o=(r==null?void 0:r.key)??"",d=o?((h=(f=n.row_notes)==null?void 0:f[e.key])==null?void 0:h[o])??"":"",c=t.ledger??[],m=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,c.length-1)),p=c[m]??null;return`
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
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${l(z(p.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${l(z(p.effective))}</strong></div>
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
                    <span>${l(u.account)}: <strong>${l(z(u.value))}</strong></span>
                    ${s?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${v}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function Rn(e,a,t,n){var m,p,f,h,u;const s=a.rows.find(v=>v.key===t.selectedRowKey)??a.rows[0]??null,r=(s==null?void 0:s.key)??"",o=((m=t.workspace)==null?void 0:m.ledger)??[],d=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,o.length-1)),c=o[d]??null;(p=e.querySelector("#btn-close-analyst-drawer"))==null||p.addEventListener("click",()=>n.onCloseAnalystDrawer()),(f=e.querySelector("#inp-row-note"))==null||f.addEventListener("input",v=>{r&&n.onUpdateRowNote(a.key,r,v.target.value)}),(h=e.querySelector("#sel-ledger-row"))==null||h.addEventListener("change",v=>{n.onSelectLedgerIdx(Number(v.target.value))}),(u=e.querySelector("#form-propose-corr"))==null||u.addEventListener("submit",v=>{var x,_,C;if(v.preventDefault(),!c)return;const y=(((x=e.querySelector("#corr-val"))==null?void 0:x.value)??"").trim(),A=(((_=e.querySelector("#corr-reason"))==null?void 0:_.value)??"").trim(),S=(((C=e.querySelector("#corr-evidence"))==null?void 0:C.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(y)||!A||!S||n.onAddCorrection({account:c.account,party:c.party,source:c.source,effective:c.effective,value:y,reason:A,evidence:S})}),e.querySelectorAll("[data-del-corr]").forEach(v=>{v.addEventListener("click",()=>n.onRemoveCorrection(Number(v.dataset.delCorr??0)))})}function fa(e,a,t=!0){const n=document.getElementById("analyst-drawer"),s=document.getElementById("analyst-drawer-backdrop");if(!n||!s)return!1;const r=e.workspace,o=(r==null?void 0:r.report.sections.find(d=>d.key===e.analystSubTab))??(r==null?void 0:r.report.sections[0]);return t&&o&&(n.innerHTML=Dn(o,e),Rn(n,o,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),s.classList.toggle("is-open",e.analystDrawerOpen),s.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(d=>{const c=d.closest("tr");if(c){const m=e.analystDrawerOpen&&d.dataset.selectRow===e.selectedRowKey;c.classList.toggle("is-selected",m)}}),!0}function Bn(e){const a=document.getElementById("card-close-checklist"),t=document.getElementById("btn-toggle-close-checklist"),n=document.getElementById("close-checklist-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function In(e,a){e.classList.remove(a),e.offsetWidth,e.classList.add(a)}function gt(e,a){var c,m;const t=document.getElementById("analyst-table-stage"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(p=>p.key===e.analystSubTab)??n.report.sections[0];if(!s)return!1;const r=((c=n.report.comparison)==null?void 0:c.flow_prior_label)??"Periode Lalu";document.querySelectorAll("[data-cmp]").forEach(p=>{p.setAttribute("aria-pressed",String(p.dataset.cmp===e.comparator))});const o=document.getElementById("open-period-basis-wrap");if(o){const p=!!((m=n.report.period_progress)!=null&&m.is_open)&&(e.comparator==="BvA"||e.comparator==="FvA");o.style.display=p?"":"none"}document.querySelectorAll("[data-open-basis]").forEach(p=>{p.setAttribute("aria-pressed",String(p.dataset.openBasis===e.openPeriodBasis))}),t.innerHTML=Mn(s,e,r),In(t,"is-table-swap"),t.querySelectorAll("[data-select-row]").forEach(p=>{p.addEventListener("click",()=>{const f=p.dataset.selectRow;f&&a.onSelectRow(f)})}),Va(t,a.onOpenDrilldown,a.onCloseDrilldown);const d=document.querySelector('[data-cmp][aria-pressed="true"]');return d&&typeof d.scrollIntoView=="function"&&d.scrollIntoView({inline:"nearest",block:"nearest"}),!0}const ks={net_revenue:"Pendapatan Bersih",variable_cost:"Biaya Variabel (HPP)",fixed_operating_cost:"Beban Operasional Tetap",linear_trend:"Tren Linier",ets_damped:"Pemulusan Eksponensial",holt_winters:"Holt-Winters",moving_average:"Rata-rata Bergerak",base:"Dasar",upside:"Optimistis",downside:"Konservatif",matched:"Cocok (Rp 0)",mismatch:"Selisih",fnb_hospitality:"Kuliner & Perhotelan",retail_trading:"Perdagangan Ritel",services_b2b:"Jasa B2B",logistics_distribution:"Logistik & Distribusi",property_leasing:"Properti & Sewa",manufacturing_light:"Manufaktur Ringan",agriculture_processing:"Agribisnis & Olahan",digital_commerce:"Niaga Digital",healthcare_clinic:"Kesehatan & Klinik",other_sector:"Sektor Lainnya"};function $s(e,a,t,n,s){if(e===null||e==="")return"n.a.";const r=ks[e];if(r)return r;const o=n[2]==="Satuan",d=o?s[2]??"":"";if(/\(Rp\)/i.test(a)||o&&d==="Rp"&&t>=3)return z(e);if(/\(%\)|poin persentase/i.test(a))return oe(e);const p=/\(hari\)/i.test(a);if(p||o&&d==="hari"&&t>=3){const f=B(e);if(f!==null){const h=f.toFixed(1).replace(".",",");return p?`${h} hari`:h}}if(a==="R2"){const f=B(e);if(f!==null)return f.toFixed(4).replace(".",",")}return e}function Fn(e,a,t,n=!1){var E,D,P,w,j,T;const s=a.workspace,r=a.draft;if(!s||!r)return;const o=Re(a,"edit");if(n&&In(e,"is-tab-swap"),a.analystSubTab==="Pemeriksaan"){bs(e,a,t);return}const d=s.report.sections.find(R=>R.key===a.analystSubTab)??s.report.sections[0];if(!d){e.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const c=((E=s.report.comparison)==null?void 0:E.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),m=((D=s.report.comparison)==null?void 0:D.flow_prior_label)??"Periode Lalu",p=d.columns.some(R=>R.key==="fof"),f=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:c},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...p?[{key:"FoF",label:"FoF"}]:[]],h=d.key!=="Proyeksi_Kas"&&d.key!=="Ringkasan_Grup",u=vs((P=r.findings)==null?void 0:P[d.key]),v=u.filter(R=>R.selected).length,y=d.rows.filter(R=>R.value!==null&&R.value!=="n.a.").map(R=>({key:R.key,label:`${R.label} (${ue(R.value,R.unit)})`})),A=a.analyzingFindings||a.analyzingAllFindings,S=s.report.period_progress,x=!!(S!=null&&S.is_open),_=s.report.reporting_scope==="pnl_cash_only"&&(d.key==="Neraca"||d.key==="Pajak"),C=!_&&h&&x&&(a.comparator==="BvA"||a.comparator==="FvA"),k=_?`<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${s.report.parent_entity_name?` (${l(s.report.parent_entity_name)})`:""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${d.key==="Neraca"?"Neraca":"estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`:Mn(d,a,m);e.innerHTML=`
    ${ys(S)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(d.title)}</h2>
          <p class="subline">${_?"Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas.":"Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${h&&!_?`<div class="analyst-cmp-controls">
                ${x?`<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${C?"":"display:none;"}">
                        <button type="button" class="seg-btn" data-open-basis="prorata" aria-pressed="${a.openPeriodBasis==="prorata"}">Pro-Rata Berjalan</button>
                        <button type="button" class="seg-btn" data-open-basis="full" aria-pressed="${a.openPeriodBasis==="full"}">Periode Penuh</button>
                      </div>`:""}
                <div class="seg-scroll-rail">
                  <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                    ${f.map(R=>`<button type="button" class="seg-btn" data-cmp="${R.key}" aria-pressed="${a.comparator===R.key}">${l(R.label)}</button>`).join("")}
                  </div>
                </div>
              </div>`:""}
      </div>
      <div id="analyst-table-stage" class="analyst-table-stage">
        ${k}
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
          ${o?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${A?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${A?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${u.map((R,q)=>`
          <div class="cur-card ${R.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${q}" ${R.selected?"checked":""} ${o?"":"disabled"}>
                <span>Kandidat ${q+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${q+1}" data-cand-prio="${q}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${o?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(W=>`<option value="${W}" ${R.priority===W?"selected":""}>${W}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${q}">Topik</label>
              <input id="cand-topic-${q}" type="text" maxlength="60" data-cand-field="${q}:topic" value="${l(R.topic)}" placeholder="Judul singkat temuan" ${o?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${q}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${q}" maxlength="260" data-cand-field="${q}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${o?"":"disabled"}>${l(R.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${q}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${q}" maxlength="240" data-cand-field="${q}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${o?"":"disabled"}>${l(R.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${q}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${q}" type="text" maxlength="60" data-cand-field="${q}:pic_target" value="${l(R.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${o?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${q}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${q}" data-cand-ev="${q}" ${o?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${y.map(W=>`<option value="${l(W.key)}" ${R.evidence===W.key?"selected":""}>${l(W.label)}</option>`).join("")}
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
      ${Dn(d,a)}
    </aside>
  `,e.querySelectorAll("[data-cmp]").forEach(R=>{R.addEventListener("click",()=>t.onSelectComparator(R.dataset.cmp))}),e.querySelectorAll("[data-open-basis]").forEach(R=>{R.addEventListener("click",()=>{const q=R.dataset.openBasis;q&&(t.onSelectOpenPeriodBasis?t.onSelectOpenPeriodBasis(q):(a.openPeriodBasis=q,gt(a,t)))})}),Va(e,t.onOpenDrilldown,t.onCloseDrilldown);const b=e.querySelector('[data-cmp][aria-pressed="true"]');b&&typeof b.scrollIntoView=="function"&&b.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-select-row]").forEach(R=>{R.addEventListener("click",()=>{const q=R.dataset.selectRow;q&&t.onSelectRow(q)})});const L=e.querySelector("#analyst-drawer");L&&Rn(L,d,a,t),(w=e.querySelector("#analyst-drawer-backdrop"))==null||w.addEventListener("click",()=>t.onCloseAnalystDrawer()),(j=e.querySelector("#btn-analyze-section"))==null||j.addEventListener("click",()=>{t.onAnalyzeFindings(d.key)}),(T=e.querySelector("#btn-analyze-all"))==null||T.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),e.querySelectorAll("[data-cand-sel]").forEach(R=>{R.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(R.dataset.candSel??0),{selected:R.checked})})}),e.querySelectorAll("[data-cand-prio]").forEach(R=>{R.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(R.dataset.candPrio??0),{priority:R.value})})}),e.querySelectorAll("[data-cand-ev]").forEach(R=>{R.addEventListener("change",()=>{t.onUpdateCandidate(d.key,Number(R.dataset.candEv??0),{evidence:R.value})})}),e.querySelectorAll("[data-cand-field]").forEach(R=>{R.addEventListener("input",()=>{const[q,W]=(R.dataset.candField??"").split(":");t.onUpdateCandidate(d.key,Number(q),{[W]:R.value})})})}function _s(e,a){const t=document.getElementById("analyst-body-slot");if(!t||!e.workspace||!e.draft)return!1;document.querySelectorAll("[data-an-sub]").forEach(r=>{const o=r.dataset.anSub===e.analystSubTab;r.setAttribute("aria-selected",String(o)),o&&typeof r.scrollIntoView=="function"&&r.scrollIntoView({inline:"nearest",block:"nearest"})});const n=e.analystSubTab!=="Pemeriksaan",s=document.getElementById("btn-open-analyst-drawer");return s&&(s.style.display=n?"":"none"),Fn(t,e,a,!0),!0}function ws(e,a,t){var x,_,C,k,b,L;if(a.workLoading&&!a.workspace){e.innerHTML=Ti();return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(x=e.querySelector("#btn-work-retry"))==null||x.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,s=a.draft;if(!n||!s){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const r=Re(a,"edit"),o=n.report.sections.some(E=>E.key==="Ringkasan_Grup"),d=!!(n.report.has_children&&!o),c=[...o?[{key:"Ringkasan_Grup",label:d?"Kontribusi Cabang":"Ringkasan Grup"}]:[],...gs,{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],m=a.analystSubTab!=="Pemeriksaan",p=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${l(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",f=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',h=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${n.revision}</span>
          ${f}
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
        ${c.map(E=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${E.key}" aria-selected="${a.analystSubTab===E.key}">${l(E.label)}</button>`).join("")}
      </div>
    </div>
  `,v=(()=>{var j;const E=a.closeChecklist;if(!E||E.units.length===0)return"";const D=Re(a,"approve")&&!((j=a.session)!=null&&j.is_demo),P=a.closeChecklistCollapsed,w=P?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return`
      <article class="card close-checklist-card ${P?"is-collapsed":""}" id="card-close-checklist" style="margin-bottom:16px;">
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
              aria-expanded="${!P}"
              aria-controls="close-checklist-body"
              aria-label="${w}"
              title="${w}"
            >
              ${An}
            </button>
          </div>
        </div>
        <div class="collapse-panel-wrap" id="close-checklist-body" aria-hidden="${P}">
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
                  ${E.units.map(T=>`
                    <tr>
                      <td><strong>${l(T.entity_name)}</strong></td>
                      ${T.steps.map(R=>{const q=R.status==="done"?"is-ok":R.status==="blocked"?"is-danger":"is-warn",W=R.status==="done"?"Selesai":R.status==="blocked"?"Tertahan":"Menunggu";if(!R.is_auto&&D){const ie=R.status==="done"?"pending":"done";return`<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${l(T.entity_id)}" data-close-step="${l(R.step_key)}" data-close-next="${ie}"><span class="badge ${q}" style="border:none; padding:0;">${W}</span></button></td>`}return`<td><span class="badge ${q}">${W}</span></td>`}).join("")}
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
    ${h}
    ${u}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    <div id="analyst-entity-notes-slot">${Ln(a)}</div>
    ${Pn(a)}
  `,(_=e.querySelector("#btn-toggle-close-checklist"))==null||_.addEventListener("click",()=>{const E=!a.closeChecklistCollapsed;t.onToggleCloseChecklist?t.onToggleCloseChecklist(E):(a.closeChecklistCollapsed=E,Bn(E))}),e.querySelectorAll("[data-close-ent]").forEach(E=>{E.addEventListener("click",()=>{const D=E.dataset.closeEnt,P=E.dataset.closeStep,w=E.dataset.closeNext;D&&P&&w&&t.onUpdateCloseStep&&t.onUpdateCloseStep(D,P,w)})}),(C=e.querySelector("#btn-save-draft"))==null||C.addEventListener("click",()=>void t.onSaveDraft()),(k=e.querySelector("#btn-reload-work"))==null||k.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(b=e.querySelector("#btn-reload-conflict"))==null||b.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(L=e.querySelector("#btn-open-analyst-drawer"))==null||L.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(E=>{E.addEventListener("click",()=>t.onSelectSubTab(E.dataset.anSub))});const y=e.querySelector("#analyst-entity-notes-slot");y&&Tn(y,a,t);const A=e.querySelector('[data-an-sub][aria-selected="true"]');A&&typeof A.scrollIntoView=="function"&&A.scrollIntoView({inline:"nearest",block:"nearest"});const S=e.querySelector("#analyst-body-slot");S&&(Fn(S,a,t,!1),Va(e,t.onOpenDrilldown,t.onCloseDrilldown))}function Sa(e){return encodeURIComponent(JSON.stringify(e))}function Ss(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function xs(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${l(e.badge)}</span>`:"",t=e.rows.map(n=>{const s=n.dot?`<span class="vf-tip-dot" style="background:${l(n.dot)};"></span>`:"",r=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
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
  `}let Te=null,qt=!1;function Es(){qt||(qt=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(Te==null||Te())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(Te==null||Te())}))}function xt(e){Es(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const s=t.querySelector(".vf-crosshair"),r=Array.from(t.querySelectorAll(".vf-chart-col"));if(r.length===0)return;let o=null;const d=()=>{t.classList.remove("has-hover"),r.forEach(p=>p.classList.remove("is-hovered")),s&&s.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),o=null,Te===d&&(Te=null)},c=(p,f)=>{const h=a.getBoundingClientRect(),u=p.getBoundingClientRect(),v=n.offsetWidth||220,y=n.offsetHeight||110,A=8,S=u.left+u.width/2-h.left,_=S>h.width*.56?S-v-14:S+14,C=Math.max(A,Math.min(h.width-v-A,_)),k=f!==void 0?f-h.top-y*.55:u.top-h.top+6,b=Math.max(A,Math.min(Math.max(A,h.height-y-A),k));n.style.left=`${Math.round(C)}px`,n.style.top=`${Math.round(b)}px`},m=(p,f)=>{const h=Ss(p.dataset.vfTip);if(h){if(Te&&Te!==d&&Te(),Te=d,o!==p){o=p,t.classList.add("has-hover"),r.forEach(v=>v.classList.toggle("is-hovered",v===p));const u=p.dataset.cx;s&&u&&(s.setAttribute("x1",u),s.setAttribute("x2",u),s.classList.add("is-visible")),n.innerHTML=xs(h),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}c(p,f)}};r.forEach(p=>{p.addEventListener("pointerenter",f=>{m(p,f.pointerType==="mouse"?f.clientY:void 0)}),p.addEventListener("pointermove",f=>{f.pointerType==="mouse"&&m(p,f.clientY)}),p.addEventListener("focusin",()=>{m(p)}),p.addEventListener("click",()=>{m(p)})}),t.addEventListener("pointerleave",p=>{p.pointerType==="mouse"&&d()}),a.addEventListener("focusout",p=>{const f=p.relatedTarget;(!f||!a.contains(f))&&d()})})}function As(e){const a=B(e.floor14dIdr)??0,t=e.mode==="monthly"?(e.monthly??[]).slice(-12).map(k=>({shortLabel:k.month_label.split(" ")[0]||k.period_id.slice(5),fullLabel:k.month_label||k.period_id,balance:B(k.closing_balance)??0,inflow:B(k.cash_in)??0,outflow:B(k.cash_out)??0,net:B(k.net_cash)??0})):e.mode==="daily"?e.daily.slice(-21).map(k=>({shortLabel:k.date.slice(5),fullLabel:be(k.date),balance:B(k.closing_balance)??0,inflow:B(k.cash_in)??0,outflow:B(k.cash_out)??0,net:B(k.net_cash)??0})):e.weekly.slice(-16).map(k=>({shortLabel:k.week_end_date.slice(5),fullLabel:`${be(k.week_start_date)} s.d. ${be(k.week_end_date)}`,balance:B(k.closing_balance)??0,inflow:B(k.cash_in)??0,outflow:B(k.cash_out)??0,net:B(k.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),s=Math.max(a*1.15,...t.map(k=>k.balance),1)*1.08,r=780,o=215,d=68,c=20,m=18,p=34,f=r-d-c,h=o-m-p,u=f/t.length,v=Math.max(10,Math.min(34,Math.floor(u*.6))),y=m+h-a/s*h;let A=`<svg class="chart-svg" viewBox="0 0 ${r} ${o}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;A+=`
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
  `;for(const k of[0,.5,1]){const b=m+h-k*h,L=Math.round(s*k/1e6);A+=`<line x1="${d}" y1="${b.toFixed(1)}" x2="${r-c}" y2="${b.toFixed(1)}" stroke="#E4E8F2"/>`,A+=`<text x="${d-8}" y="${(b+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${L} jt</text>`}A+=`<line class="vf-crosshair" x1="${d}" y1="${m}" x2="${d}" y2="${m+h}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((k,b)=>{const L=d+(b+.5)*u,E=d+b*u,D=Math.max(3,Math.max(0,k.balance)/s*h),P=m+h-D,w=b===n,j=k.balance<a,T=w?"url(#vf-cf-bar-sel)":j?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",R=k.balance-a,q=Sa({title:k.fullLabel,badge:j?"Di Bawah Batas":"Aman",badgeTone:j?"warn":"ok",rows:[{label:"Kas Masuk",value:z(k.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:z(k.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:z(k.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:z(R,!0),tone:R>=0?"pos":"neg"}]});A+=`<g class="vf-chart-col" data-cf-idx="${b}" data-chart-slot="${b}" data-cx="${L.toFixed(1)}" data-vf-tip="${q}" tabindex="0">`,A+=`<rect class="vf-hit-zone" x="${E.toFixed(1)}" y="${m}" width="${u.toFixed(1)}" height="${h}" fill="transparent"/>`,A+=`<rect class="vf-chart-bar" x="${(L-v/2).toFixed(1)}" y="${P.toFixed(1)}" width="${v}" height="${D.toFixed(1)}" rx="3.5" fill="${T}"/>`,(t.length<=14||b%2===0||b===t.length-1)&&(A+=`<text x="${L.toFixed(1)}" y="${o-10}" text-anchor="middle" font-size="10.5" font-weight="${w?"700":"500"}" fill="#1C1B29">${l(k.shortLabel)}</text>`),A+="</g>"}),a>0&&(A+=`<line x1="${d}" y1="${y.toFixed(1)}" x2="${r-c}" y2="${y.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,A+=`<text x="${r-c}" y="${Math.max(14,y-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),A+="</svg>";const S=t[n],x=S.balance-a,_=le(x,!0),C=(e.mode==="monthly"?t:t.slice(-8)).map(k=>`<tr><td>${l(k.fullLabel)}</td><td class="num">${z(k.inflow)}</td><td class="num">${z(k.outflow)}</td><td class="num">${z(k.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${A}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(S.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${z(S.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${z(S.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${z(S.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${_}">${z(x,!0)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${C}</tbody>
        </table>
      </div>
    </details>
  `}function Na(e,a=0,t=!1){var re;const n=e.map((N,G)=>{const Y=B(N.value),$=N.kind??(G===0||G===e.length-1?"total":"delta");return{key:N.key,label:N.label,val:Y,kind:$}});if(n.map(N=>N.val).filter(N=>N!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let r=0;const o=n.map((N,G)=>{if(N.val===null)return{...N,idx:G,start:null,end:null};if(N.kind==="total")return r=N.val,{...N,idx:G,start:0,end:N.val};const Y=r,$=r+N.val;return r=$,{...N,idx:G,start:Y,end:$}}),d=[0];o.forEach(N=>{N.start!==null&&d.push(N.start),N.end!==null&&d.push(N.end)});const c=Math.max(...d),m=Math.min(...d),p=Math.max(c-m,1),f=t?.22:.16,h=c+p*f,u=m<0?m-p*f:0,v=Math.max(h-u,1),y=560,A=t?248:236,S=t?64:56,x=16,_=t?28:22,C=t?48:42,k=y-S-x,b=A-_-C,L=k/o.length,E=Math.min(54,Math.max(24,L*.56)),D=N=>_+(h-N)/v*b,P=D(0),w=t?"12.5":"10",j=t?"14.5":"10",T=t?"12.5":"10",R=Math.min(Math.max(0,a),o.length-1),q=((re=o[0])==null?void 0:re.val)??null;let W=`<svg class="chart-svg" viewBox="0 0 ${y} ${A}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const ie=u<0?[h*.85,0,u*.85]:[h*.85,h*.425,0];for(const N of ie){const G=D(N),Y=Math.abs(N)<.001;W+=`<line x1="${S}" y1="${G.toFixed(1)}" x2="${y-x}" y2="${G.toFixed(1)}" stroke="${Y?"#64748B":"#E2E8F0"}" stroke-width="${Y?"1.4":"1"}" ${Y?'stroke-dasharray="4 3"':""}/>`,W+=`<text x="${S-8}" y="${(G+4).toFixed(1)}" text-anchor="end" font-size="${w}" fill="#475569">${Y?"0":`${Math.round(N/1e6)} jt`}</text>`}for(let N=0;N<o.length-1;N++){const G=o[N],Y=o[N+1];if(G.end===null||Y.start===null)continue;const $=S+(N+.5)*L+E/2,F=S+(N+1.5)*L-E/2,V=D(G.end);W+=`<line class="wf-connector" x1="${$.toFixed(1)}" y1="${V.toFixed(1)}" x2="${F.toFixed(1)}" y2="${V.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(W+=`<line class="vf-crosshair" x1="${S}" y1="${_}" x2="${S}" y2="${_+b}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),o.forEach((N,G)=>{const Y=S+(G+.5)*L,$=S+G*L,F=Y-E/2,V=G===R;if(t)W+=`<g class="wf-bar" data-wf-idx="${G}" style="cursor:pointer;">`;else{const X=N.val!==null&&q!==null&&Math.abs(q)>.01?Math.abs(N.val)/Math.abs(q)*100:null,M=Sa({title:N.label,badge:N.kind==="total"?"Total":"Dampak",badgeTone:N.kind==="total"?"accent":N.val!==null&&N.val<0?"danger":"ok",rows:[{label:"Nilai",value:z(N.val,N.kind==="delta"),tone:N.kind==="delta"&&N.val!==null?N.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:da(X)},{label:"Posisi Berjalan",value:z(N.end),dot:"#9CB4E8"}]});W+=`<g class="wf-bar vf-chart-col" data-wf-idx="${G}" data-chart-slot="${G}" data-cx="${Y.toFixed(1)}" data-vf-tip="${M}" tabindex="0">`,W+=`<rect class="vf-hit-zone" x="${$.toFixed(1)}" y="${_}" width="${L.toFixed(1)}" height="${b}" fill="transparent"/>`}if(N.val===null||N.start===null||N.end===null)W+=`<text x="${Y.toFixed(1)}" y="${(P-10).toFixed(1)}" text-anchor="middle" font-size="${T}" font-style="italic" fill="#475569">n.a.</text>`;else{const X=D(Math.max(N.start,N.end)),M=D(Math.min(N.start,N.end)),K=N.kind==="delta"&&Math.abs(N.val)<.5,O=K?3:Math.max(4,M-X),te=K?X-1.5:X;let de=t?"#1E3A5F":"#141D2E";N.kind==="total"?de=G===0?t?"#1E3A5F":"#141D2E":N.val>=0?"#0F6B43":"#B42318":K?de="#64748B":de=N.val<0?"#B42318":"#0F6B43";const me=!t&&V;W+=`<rect class="${t?"":"vf-chart-bar"}" x="${F.toFixed(1)}" y="${te.toFixed(1)}" width="${E.toFixed(1)}" height="${O.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${de}" stroke="${me?"#5266EB":"none"}" stroke-width="${me?"2.2":"0"}"/>`;const Se=Math.round(N.val/1e6),ke=N.kind==="delta"&&Se>0?`+${Se} jt`:`${Se} jt`,aa=N.val>=0||N.kind==="delta"?Math.max(t?17:13,te-(t?7:6)):Math.min(_+b+(t?16:12),te+O+(t?15:12));W+=`<text class="${t?"wf-print-val":""}" x="${Y.toFixed(1)}" y="${aa.toFixed(1)}" text-anchor="middle" font-size="${j}" font-weight="${t||V?"700":"600"}" fill="#0F172A">${l(ke)}</text>`}const Z=N.label.split(" "),ee=!t&&V?"700":t?"500":"400";Z.length>1&&N.label.length>10?(W+=`<text x="${Y.toFixed(1)}" y="${A-(t?24:20)}" text-anchor="middle" font-size="${T}" font-weight="${ee}" fill="#334155">${l(Z[0])}</text>`,W+=`<text x="${Y.toFixed(1)}" y="${A-8}" text-anchor="middle" font-size="${T}" font-weight="${ee}" fill="#334155">${l(Z.slice(1).join(" "))}</text>`):W+=`<text x="${Y.toFixed(1)}" y="${A-(t?14:12)}" text-anchor="middle" font-size="${T}" font-weight="${ee}" fill="#334155">${l(N.label)}</text>`,W+="</g>"}),W+="</svg>";const ae=o[R],ne=ae.val!==null&&q!==null&&Math.abs(q)>.01?Math.abs(ae.val)/Math.abs(q)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?W:`<div class="chart-stage">${W}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(ae.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${l(z(ae.val,ae.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${l(da(ne))}</strong></span>
      <span>Posisi berjalan: <strong>${l(z(ae.end))}</strong></span>
    </div>
  `}function ra(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const s=t==="pnl"?e.rev_jt:e.cfo_jt,r=t==="pnl"?e.ni_jt:e.conv_pct,o=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",d=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",c=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",m=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",p=Math.min(Math.max(0,a),e.labels.length-1),f=[...s,...t==="pnl"?r:[]].filter(R=>R!==null&&Number.isFinite(R)),h=Math.max(...f.map(R=>Math.abs(R)),1)*(n?1.28:1.15),u=n?540:480,v=n?225:215,y=n?18:44,A=16,S=n?30:22,x=n?30:34,_=u-y-A,C=v-S-x,k=_/e.labels.length,b=n?24:12,L=n?8:4;let E=`<svg class="chart-svg" viewBox="0 0 ${u} ${v}" role="img" aria-label="Grafik tren ${l(e.title_suffix)}">`;n||(E+=`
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
    `),E+=`<line x1="${y}" y1="${S+C}" x2="${u-A}" y2="${S+C}" stroke="#B6C5D8"/>`,n||(E+=`<line class="vf-crosshair" x1="${y}" y1="${S}" x2="${y}" y2="${S+C}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((R,q)=>{const W=y+(q+.5)*k,ie=y+q*k,ae=s[q]??null,ne=r[q]??null,re=q===p,N=W-b-L/2,G=W+L/2;if(n)E+=`<g data-trend-idx="${q}" style="cursor:pointer;">`;else{const Y=ae===null?"n.a.":`${ae.toFixed(1).replace(".",",")} jt`,$=ne===null?"n.a.":t==="pnl"?`${ne.toFixed(1).replace(".",",")} jt`:da(ne),F=Sa({title:R,badge:e.title_suffix,badgeTone:"accent",rows:[{label:o,value:Y,dot:"#5266EB"},{label:d,value:$,dot:"#9CB4E8"}]});E+=`<g class="vf-chart-col" data-trend-idx="${q}" data-chart-slot="${q}" data-cx="${W.toFixed(1)}" data-vf-tip="${F}" tabindex="0">`,E+=`<rect class="vf-hit-zone" x="${ie.toFixed(1)}" y="${S}" width="${k.toFixed(1)}" height="${C}" fill="transparent"/>`}if(ae===null&&ne===null)E+=`<text x="${W.toFixed(1)}" y="${(S+C/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(ae!==null){const Y=Math.abs(ae)<.001?2:Math.max(4,Math.abs(ae)/h*C),$=S+C-Y,F=n?"#1E3A5F":re?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(E+=`<rect class="${n?"":"vf-chart-bar"}" x="${N.toFixed(1)}" y="${$.toFixed(1)}" width="${b}" height="${Y.toFixed(1)}" rx="${n?"2":"3"}" fill="${F}"/>`,n){const V=Math.max(17,$-6);E+=`<text class="trend-print-val" x="${(N+b/2).toFixed(1)}" y="${V.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(ae)}</text>`}}if(ne!==null){const Y=t==="pnl"?Math.abs(ne)/h:Math.min(1,Math.abs(ne)/100),$=Math.abs(ne)<.001?2:Math.max(4,Y*C),F=S+C-$,V=n?"#2563EB":re?"#141D2E":"#9CB4E8";if(E+=`<rect class="${n?"":"vf-chart-bar"}" x="${G.toFixed(1)}" y="${F.toFixed(1)}" width="${b}" height="${$.toFixed(1)}" rx="${n?"2":"3"}" fill="${V}"/>`,n){const Z=Math.max(17,F-6),ee=t==="pnl"?`${Math.round(ne)}`:`${Math.round(ne)}%`;E+=`<text class="trend-print-val" x="${(G+b/2).toFixed(1)}" y="${Z.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${ee}</text>`}}}E+=`<text x="${W.toFixed(1)}" y="${v-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&re?"700":"500"}" fill="#0F172A">${l(R)}</text>`,E+="</g>"}),E+="</svg>";const D=s[p],P=r[p],w=D==null?'<span class="val-na">n.a.</span>':`<strong>${D.toFixed(1).replace(".",",")} jt</strong>`,j=P==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${P.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${da(P)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${l(c)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${l(m)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?E:`<div class="chart-stage">${E}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(e.labels[p])}</strong></span>
      <span>${l(o)}: ${w}</span>
      <span>${l(d)}: ${j}</span>
    </div>
  `}function jn(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const s=a.map(b=>B(b)),r=t.map(b=>B(b)),o=[...s,...r].filter(b=>b!==null);if(!o.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const d=Math.max(...o.map(b=>Math.abs(b)),1)*(n?1.24:1.15),c=640,m=n?228:210,p=n?68:64,f=18,h=n?28:22,u=n?36:34,v=c-p-f,y=m-h-u,A=v/e.length,S=Math.min(48,A*.52),x=n?"12.5":"10.5",_=n?"14.5":"10";let C=`<svg class="chart-svg" viewBox="0 0 ${c} ${m}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(C+=`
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
    `);for(const b of[0,.5,1]){const L=h+y-b*y;C+=`<line x1="${p}" y1="${L.toFixed(1)}" x2="${c-f}" y2="${L.toFixed(1)}" stroke="#D2DCE8"/>`,C+=`<text x="${p-8}" y="${(L+4).toFixed(1)}" text-anchor="end" font-size="${x}" fill="#475569">${Math.round(d*b/1e6)} jt</text>`}n||(C+=`<line class="vf-crosshair" x1="${p}" y1="${h}" x2="${p}" y2="${h+y}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((b,L)=>{const E=p+(L+.5)*A,D=p+L*A,P=s[L],w=r[L],j=P!==null&&w!==null&&P<w;if(!n){const T=P!==null&&w!==null?P-w:null,R=Sa({title:`Proyeksi ${b}`,badge:j?"Di Bawah Batas":"Aman",badgeTone:j?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:z(P),dot:j?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:z(w),dot:"#B42318"},...T!==null?[{label:"Selisih Batas Aman",value:z(T,!0),tone:T>=0?"pos":"neg"}]:[]]});C+=`<g class="vf-chart-col" data-chart-slot="${L}" data-cx="${E.toFixed(1)}" data-vf-tip="${R}" tabindex="0">`,C+=`<rect class="vf-hit-zone" x="${D.toFixed(1)}" y="${h}" width="${A.toFixed(1)}" height="${y}" fill="transparent"/>`}if(P===null)C+=`<text x="${E.toFixed(1)}" y="${(h+y/2).toFixed(1)}" text-anchor="middle" font-size="${x}" font-style="italic" fill="#475569">n.a.</text>`;else{const T=Math.max(4,Math.max(0,P)/d*y),R=h+y-T,q=n?j?"#D97706":"#1E3A5F":j?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";C+=`<rect class="${n?"":"vf-chart-bar"}" x="${(E-S/2).toFixed(1)}" y="${R.toFixed(1)}" width="${S.toFixed(1)}" height="${T.toFixed(1)}" rx="${n?"2":"4"}" fill="${q}"/>`;const W=Math.max(n?17:12,R-(n?7:5));C+=`<text class="${n?"proj-print-val":""}" x="${E.toFixed(1)}" y="${W.toFixed(1)}" text-anchor="middle" font-size="${_}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(P/1e6)} jt</text>`}C+=`<text x="${E.toFixed(1)}" y="${m-10}" text-anchor="middle" font-size="${x}" fill="#475569">${l(b)}</text>`,n||(C+="</g>")});const k=r.find(b=>b!==null&&b>0);if(k){const b=h+y-k/d*y;C+=`<line x1="${p}" y1="${b.toFixed(1)}" x2="${c-f}" y2="${b.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return C+="</svg>",`<div class="chart-wrap">${n?C:`<div class="chart-stage">${C}</div>`}</div>`}function Nt(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),s=new Date(Date.UTC(2026,0,1)),r=new Date(Date.UTC(2026,11,31)),o=n<s?s:n>r?r:n,d=o.getUTCFullYear(),c=String(o.getUTCMonth()+1).padStart(2,"0"),m=String(o.getUTCDate()).padStart(2,"0");return`${d}-${c}-${m}`}function Kn(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function On(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=Kn(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${l(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${l(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${l(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${l(z(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${l(be(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${l(be(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${l(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${l(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${l(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${l(be(e.paid_date))}</p>`:""}
  `}function ft(e){var o;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const s=((o=e.monPayables)==null?void 0:o.invoices)??[],r=s.find(d=>d.invoice_id===e.monSelectedInvoiceId)??s[0]??null;return n.innerHTML=On(r),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(d=>{const c=d.closest("tr");if(c){const m=e.monDrawerOpen&&d.dataset.invId===(r==null?void 0:r.invoice_id);c.classList.toggle("is-selected",m)}}),!0}function Ps(e,a,t){var K,O,te,de,me,Se,ke,Be,aa,Pt,Lt,Tt,Ct,Mt;if(a.monLoading&&!a.monOverview){e.innerHTML=Ci();return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(K=e.querySelector("#btn-mon-retry"))==null||K.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,s=a.monPayables;if(!n||!s){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(O=e.querySelector("#btn-mon-reload"))==null||O.addEventListener("click",()=>void t.onReload());return}const r=n.summary,o=s.summary,d=Bt(r.cash_band),c=B(r.liquid_cash_idr),m=B(r.cash_floor_14d_idr),p=B(r.buffer_above_floor_idr),f=B(r.peak_daily_burn_idr),h=B(r.period_cash_in_idr),u=B(r.period_cash_out_idr),v=B(r.period_net_cash_idr),y=B(o.total_open_idr),A=B(o.overdue_idr),S=B(o.due_7d_idr),x=B(o.paid_idr),_=c!==null&&m!==null&&m>0?(c-m)/m*100:null,C=le(_,!0,!0),k=_===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${C}">${l(oe(_,!0))}</span> ${_>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,b=y!==null&&c!==null&&c>0?y/c*100:null,L=A!==null&&y!==null?y>0?A/y*100:0:null,E=S!==null&&y!==null?y>0?S/y*100:0:null,D=m!==null&&c!==null&&c>0?m/c*100:null,P=h!==null&&u!==null&&u>0?h/u*100:null,w=u!==null&&h!==null&&h>0?u/h*100:null,j=v!==null&&h!==null&&h>0?v/h*100:null,T=f!==null&&m!==null&&m>0?f/m*100:null,R=(y??0)+(x??0),q=x!==null?R>0?x/R*100:0:null,W=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],ie=[{key:"liquid_cash",title:`Total Kas Likuid (per ${be(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${d.text} (${dt(r.runway_days)})`,badgeClass:d.badgeClass,valueText:z(r.liquid_cash_idr),footHtml:k},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${o.total_open_count} faktur`,valueText:z(o.total_open_idr),footHtml:`${l(oe(b))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${o.overdue_count} faktur`,badgeClass:o.overdue_count>0?"is-danger":"is-ok",valueText:z(o.overdue_idr),footHtml:`${l(oe(L))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${o.due_7d_count} faktur`,badgeClass:o.due_7d_count>0?"is-warn":"",valueText:z(o.due_7d_idr),footHtml:`${l(oe(E))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:z(r.cash_floor_14d_idr),footHtml:`${l(oe(D))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(p??0)>=0?"Aman":"Defisit",badgeClass:(p??0)>=0?"is-ok":"is-danger",valueText:z(r.buffer_above_floor_idr),footHtml:k},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:z(r.period_cash_in_idr),footHtml:`${l(oe(P))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:z(r.period_cash_out_idr),footHtml:`${l(oe(w))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(v??0)>=0?"Surplus":"Defisit",badgeClass:(v??0)>=0?"is-ok":"is-warn",valueText:z(r.period_net_cash_idr),footHtml:`${l(oe(j))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:z(r.peak_daily_burn_idr),footHtml:`${l(oe(T))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${o.paid_count} faktur`,badgeClass:"is-ok",valueText:z(o.paid_idr),footHtml:`${l(oe(q))} dari total tagihan`}],ae=_t(a.kpiSlots,"monitoring",ie,W,4),ne=un("monitoring",ie,ae),re=n.units.length>1?n.is_group?'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>':'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>':"",N=n.units.length>1?`${re}<div class="unit-pulse-strip" aria-label="${n.is_group?"Ringkasan likuiditas per unit bisnis":"Ringkasan likuiditas per cabang"}">${n.units.map(Q=>{const se=Bt(Q.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${l(Q.entity_name)}</span>
                  <span class="badge ${se.badgeClass}">${l(se.text)} (${l(dt(Q.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${l(z(Q.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${l(z(Q.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",G=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",$=[{id:"7d",label:"7 Hari",start:Nt(G,-6),end:G},{id:"30d",label:"30 Hari",start:Nt(G,-29),end:G},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(Q=>{const se=a.monStartDate===Q.start&&a.monEndDate===Q.end;return`<button type="button" class="seg-btn" data-date-preset="${Q.id}" data-start="${Q.start}" data-end="${Q.end}" aria-pressed="${se}">${l(Q.label)}</button>`}).join(""),F=a.monChartMode==="monthly"?"Tren Saldo Kas Bulanan":a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",V=a.monChartMode==="monthly"?"Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari.":a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",Z=As({mode:a.monChartMode,monthly:n.monthly_series??[],weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:r.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),ee=s.invoices,X=ee.find(Q=>Q.invoice_id===a.monSelectedInvoiceId)??ee[0]??null,M=ee.length===0?`<div class="state-box">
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
              ${ee.map(Q=>{const se=Kn(Q.aging_bucket,Q.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(X==null?void 0:X.invoice_id)===Q.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${l(Q.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${l(Q.supplier_name)}</span>
                            <span class="row-sub">${l(Q.invoice_id)} | ${l(Q.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${l(Q.entity_name)}</td>
                      <td style="white-space:nowrap;">${l(be(Q.due_date))}</td>
                      <td><span class="badge ${se.cls}">${l(se.label)}</span></td>
                      <td class="num">${l(z(Q.amount_idr))}</td>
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
          <p class="subline">${l(V)}</p>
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
      ${Z}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Operasional Utang, Piutang, dan Rekonsiliasi Bank</h2>
          <p class="subline">Pantau arus kas keluar (AP), umur piutang kas masuk (AR), serta pencocokan rekening koran bank.</p>
        </div>
        <div class="seg-group" role="tablist" aria-label="Sub-tab operasional monitoring">
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${a.monOpsTab==="ap"}">Utang Usaha (${ee.length})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ar" aria-selected="${a.monOpsTab==="ar"}">Piutang AR (${((te=a.monArAging)==null?void 0:te.summary.open_count)??0})</button>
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
            ${M}`:a.monOpsTab==="ar"?(()=>{const Q=a.monArAging;if(!Q)return Ke(4,5,"Memuat data umur Piutang Usaha...");const se=Q.summary.buckets.map(ce=>`
                  <div class="kv-cell">
                    <span>${l(ce.label)} (${ce.count})</span>
                    <strong>${l(z(ce.amount_idr))}</strong>
                  </div>`).join(""),ve=Q.invoices.map(ce=>`
                  <tr>
                    <td><strong>${l(ce.customer_name)}</strong><div class="subline">${l(ce.invoice_id)}</div></td>
                    <td>${l(ce.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(be(ce.due_date))}</td>
                    <td><span class="badge ${ce.days_overdue>30?"is-danger":ce.days_overdue>0?"is-warn":"is-ok"}">${l(ce.aging_label)}</span></td>
                    <td class="num">${l(z(ce.outstanding_idr))}</td>
                  </tr>`).join("");return`
                  <div class="kv-mini" style="margin-bottom:14px;">${se}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${ve||'<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>'}</tbody>
                    </table>
                  </div>`})():(()=>{var xa;const Q=a.monBankRecon,se=a.companyId===a.entityId,ve=!!((xa=a.session)!=null&&xa.is_demo),ce=Q?`<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${l(z(Q.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${Q.summary.bank_balance_idr?l(z(Q.summary.bank_balance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${Q.summary.variance_idr?l(z(Q.summary.variance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${Q.summary.matched_count} / ${Q.summary.unmatched_count}</strong></div>
                     </div>`:"",Pe=!se&&!ve?`<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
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
                     </form>`:`<p class="subline" style="margin-bottom:12px;">${se?"Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank.":"Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`,ye=((Q==null?void 0:Q.lines)??[]).map(we=>`
                  <tr>
                    <td style="white-space:nowrap;">${l(be(we.txn_date))}</td>
                    <td><span class="badge ${we.direction==="credit"?"is-ok":"is-warn"}">${we.direction==="credit"?"Masuk (AR)":"Keluar (AP)"}</span></td>
                    <td><strong>${l(we.reference||"-")}</strong><div class="subline">${l(we.counterparty||"-")}</div></td>
                    <td class="num">${l(z(we.amount_idr))}</td>
                    <td><span class="badge ${we.match_status==="unmatched"?"is-warn":"is-ok"}">${we.match_status==="confirmed"?"Terkonfirmasi":we.match_status==="auto_matched"?`Cocok (${we.target_ref})`:"Perlu Tinjauan"}</span></td>
                    <td>${!ve&&we.match_status!=="confirmed"?`<button type="button" class="btn" data-bank-confirm="${l(we.id)}" data-bank-ref="${l(we.target_ref||we.reference||"MANUAL")}">Konfirmasi</button>`:`<span class="subline">${l(we.matched_by||"-")}</span>`}</td>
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

    ${(()=>{var ce,Pe;const Q=((ce=a.monInvoiceDrafts)==null?void 0:ce.drafts)??[];if(Q.length===0)return"";const se=((Pe=a.monInvoiceDrafts)==null?void 0:Pe.pending_count)??0,ve=!!(a.session&&a.session.scopes.some(ye=>ye.company_id===a.companyId&&(ye.entity_id===a.entityId||ye.entity_id==="*")&&ye.permissions.includes("approve")));return`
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
            ${Q.map(ye=>{const xa=ye.status==="approved"?'<span class="badge is-ok">Disetujui</span>':ye.status==="rejected"?'<span class="badge is-danger">Ditolak</span>':'<span class="badge is-warn">Menunggu</span>',we=ye.status==="pending_review"&&ve?`<div style="display:flex; gap:6px; flex-wrap:wrap;">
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
                    <td class="num">${l(z(ye.amount_idr))}</td>
                    <td>${xa}</td>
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
        ${On(X)}
      </div>
    </aside>
  `,pn({root:e,scopeKey:"monitoring",catalog:ie,defaultKeys:W,activeKeys:ae,onChangeSlots:t.onChangeKpiSlots}),(me=e.querySelector("#btn-mon-retry-inline"))==null||me.addEventListener("click",()=>void t.onReload()),(Se=e.querySelector("#btn-cf-monthly"))==null||Se.addEventListener("click",()=>void t.onChartModeChange("monthly")),(ke=e.querySelector("#btn-cf-weekly"))==null||ke.addEventListener("click",()=>void t.onChartModeChange("weekly")),(Be=e.querySelector("#btn-cf-daily"))==null||Be.addEventListener("click",()=>void t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(Q=>{Q.addEventListener("click",()=>{t.onSelectChartIdx(Number(Q.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(Q=>{Q.addEventListener("click",()=>{const se=Q.dataset.start||"2026-01-01",ve=Q.dataset.end||"2026-12-31";t.onDateRangeChange(se,ve)})}),(aa=e.querySelector("#form-date-range"))==null||aa.addEventListener("submit",Q=>{var ce,Pe;Q.preventDefault();const se=((ce=e.querySelector("#mon-start"))==null?void 0:ce.value)||"2026-01-01",ve=((Pe=e.querySelector("#mon-end"))==null?void 0:Pe.value)||"2026-12-31";if(se>ve){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(se,ve)}),(Pt=e.querySelector("#form-payables-filter"))==null||Pt.addEventListener("submit",Q=>{var ce,Pe;Q.preventDefault();const se=((ce=e.querySelector("#flt-pay-status"))==null?void 0:ce.value)??"all",ve=((Pe=e.querySelector("#flt-pay-search"))==null?void 0:Pe.value.trim())??"";t.onFilterPayables(se,ve)}),(Lt=e.querySelector("#btn-reset-payables"))==null||Lt.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(Q=>{Q.addEventListener("click",()=>{const se=Q.dataset.invId;se&&t.onSelectInvoice(se)})}),(Tt=e.querySelector("#btn-close-mon-drawer"))==null||Tt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(Ct=e.querySelector("#mon-drawer-backdrop"))==null||Ct.addEventListener("click",()=>t.onCloseInvoiceDrawer()),e.querySelectorAll("[data-wa-draft-approve]").forEach(Q=>{Q.addEventListener("click",()=>{const se=Q.dataset.waDraftApprove;se&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(se,"approve","Disetujui melalui Monitoring Harian.")})}),e.querySelectorAll("[data-wa-draft-reject]").forEach(Q=>{Q.addEventListener("click",()=>{const se=Q.dataset.waDraftReject;se&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(se,"reject","Ditolak oleh operator keuangan.")})}),e.querySelectorAll("[data-mon-ops-tab]").forEach(Q=>{Q.addEventListener("click",()=>{const se=Q.dataset.monOpsTab;se&&t.onSelectMonOpsTab&&t.onSelectMonOpsTab(se)})}),(Mt=e.querySelector("#form-bank-import"))==null||Mt.addEventListener("submit",Q=>{var ce,Pe;Q.preventDefault();const se=((ce=e.querySelector("#sel-bank-fmt"))==null?void 0:ce.value)??"auto",ve=((Pe=e.querySelector("#txt-bank-statement"))==null?void 0:Pe.value.trim())??"";ve&&t.onImportBankStatement&&t.onImportBankStatement(ve,se)}),e.querySelectorAll("[data-bank-confirm]").forEach(Q=>{Q.addEventListener("click",()=>{const se=Q.dataset.bankConfirm,ve=Q.dataset.bankRef||"MANUAL";se&&t.onConfirmBankMatch&&t.onConfirmBankMatch(se,"confirmed",ve)})}),xt(e)}function Ls(e,a,t){var y,A,S,x,_,C,k;if(a.workLoading&&!a.workspace){e.innerHTML=He(4,"Memuat Simulasi What-If dan menyiapkan dasar aktual terbaru.");return}if(a.workError&&!a.workspace){e.innerHTML=`
      <article class="card">
        <div class="state-box" role="alert">
          <p>${l(a.workError)}</p>
          ${t.onReloadWorkspace?'<button type="button" class="btn btn-primary" id="btn-sim-retry">Coba Muat Ulang</button>':""}
        </div>
      </article>
    `,(y=e.querySelector("#btn-sim-retry"))==null||y.addEventListener("click",()=>{var b;(b=t.onReloadWorkspace)==null||b.call(t)});return}const n=a.workspace;if(!n){e.innerHTML=`
      <article class="card">
        <div class="state-box">
          <p>Data dasar periode aktif belum dimuat untuk menjalankan Simulasi What-If.</p>
          ${t.onReloadWorkspace?'<button type="button" class="btn btn-primary" id="btn-sim-retry">Muat Data Dasar</button>':""}
        </div>
      </article>
    `,(A=e.querySelector("#btn-sim-retry"))==null||A.addEventListener("click",()=>{var b;(b=t.onReloadWorkspace)==null||b.call(t)});return}const s=!!((S=a.session)!=null&&S.is_demo),r=a.simLoading||s,o=s?'<div class="feedback-banner is-info" role="status">Mode Demo baca-saja: perhitungan simulasi interaktif memerlukan akun operator.</div>':"",d=n.report.simulation_inputs,c=(d==null?void 0:d.kind)==="portfolio",m=((x=a.draft)==null?void 0:x.simulation)??{},p=(_=d==null?void 0:d.scopes)!=null&&_.length?d.scopes:[a.period],f=String(m.scope??(d==null?void 0:d.default_scope)??p[0]),h=c?(()=>{var w;const b=d,L=String(m.talangan_idr??"0"),E=Number(m.omzet_top_pct??-5),D=Number(m.efisiensi_opex_pct??3),P=Number(m.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${b.recipient?`Penerima talangan: <strong>${l(b.recipient)}</strong> | `:""}
            ${(w=b.contributors)!=null&&w.length?`Kontributor omzet utama: <strong>${l(b.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${p.map(j=>`<option value="${l(j)}" ${j===f?"selected":""}>${l(j)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${l(L)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${E}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${D}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${P}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-portfolio" ${r?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const b=Number(m.harga_pct??0),L=Number(m.volume_pct??0),E=Number(m.hpp_pct??0),D=Number(m.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${p.map(P=>`<option value="${l(P)}" ${P===f?"selected":""}>${l(P)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${b}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${L}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${E}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${D}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-sim-run-unit" ${r?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),u=a.simResult;let v='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(u){const b=(u.projection_scopes??[]).map(P=>`<th scope="col" class="num">${l(P)}</th>`).join(""),L=u.rows.some(P=>!!P.status),E=u.rows.map(P=>{const w=Ve(P),j=le(P.delta,!0,w),T=le(P.delta_pct,!0,w),R=P.delta_pct_unit??"%",q=(u.projection_scopes??[]).map((W,ie)=>{var ae;return`<td class="num">${l(ue(((ae=P.projections)==null?void 0:ae[ie])??null,P.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${l(P.label)}</th>
            <td class="num">${l(ue(P.baseline,P.unit))}</td>
            <td class="num">${l(ue(P.adjusted,P.unit))}</td>
            <td class="num ${j}">${l(ue(P.delta,P.unit,!0))}</td>
            <td class="num ${T}">${l(ue(P.delta_pct??null,R,!0))}</td>
            ${q}
            ${L?`<td><span class="badge ${P.status==="AMAN"?"is-ok":"is-warn"}">${l(P.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let D="";if(u.sensitivity){const P=u.sensitivity;D=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${P.volume_pct.map(w=>`<th scope="col" class="num">Vol ${w>0?`+${w}`:w}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${P.harga_pct.map((w,j)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${w>0?`+${w}`:w}%</th>
                    ${(P.net_income_idr[j]??[]).map(T=>`<td class="num">${l(z(T))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(u.portfolio_sensitivity){const P=u.portfolio_sensitivity;D=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${P.efisiensi_opex_pct.map(w=>`<th scope="col" class="num">Opex -${w}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${P.omzet_top_pct.map((w,j)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${w>0?`+${w}`:w}%</th>
                    ${(P.net_income_idr[j]??[]).map(T=>`<td class="num">${l(z(T))}</td>`).join("")}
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
              ${b}
              ${L?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${E}</tbody>
        </table>
      </div>
      ${D}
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
      ${h}
      ${v}
    </article>
  `,c?(C=e.querySelector("#form-sim-portfolio"))==null||C.addEventListener("submit",b=>{var E,D,P,w,j;if(b.preventDefault(),r)return;const L={scope:((E=e.querySelector("#sim-scope"))==null?void 0:E.value)??f,talangan_idr:(((D=e.querySelector("#sim-talangan"))==null?void 0:D.value)??"0").trim()||"0",omzet_top_pct:Number(((P=e.querySelector("#sim-omzet-top"))==null?void 0:P.value)??0),efisiensi_opex_pct:Number(((w=e.querySelector("#sim-eff-opex"))==null?void 0:w.value)??0),lantai_hari:Number(((j=e.querySelector("#sim-lantai"))==null?void 0:j.value)??14)};t.onRunSimulation(L)}):(k=e.querySelector("#form-sim-unit"))==null||k.addEventListener("submit",b=>{var E,D,P,w,j;if(b.preventDefault(),r)return;const L={scope:((E=e.querySelector("#sim-scope"))==null?void 0:E.value)??f,harga_pct:Number(((D=e.querySelector("#sim-harga"))==null?void 0:D.value)??0),volume_pct:Number(((P=e.querySelector("#sim-volume"))==null?void 0:P.value)??0),hpp_pct:Number(((w=e.querySelector("#sim-hpp"))==null?void 0:w.value)??0),opex_pct:Number(((j=e.querySelector("#sim-opex"))==null?void 0:j.value)??0)};t.onRunSimulation(L)})}const Un=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Ts=[2025,2026,2027,2028],Ht='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',Cs='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',vt={base:"Dasar",upside:"Optimis",downside:"Konservatif"},Ms=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],Ds=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function Rs(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?Ms:Ds}const Bs={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},google_sheets_live:{title:"Google Sheets Privat (Live)",desc:"Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account."},local_folder_sync:{title:"Folder Sinkronisasi Lokal",desc:"Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function ge(e){const a=B(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function yt(e){const a=B(e);return a===null?"0":String(Math.round(a/1e6))}function Is(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function Je(e,a){return vt[e]?vt[e]:a||e}function qn(e,a,t){var y,A,S,x,_,C,k,b,L,E,D,P,w,j,T,R,q,W,ie,ae,ne,re,N,G,Y,$,F,V;const n=e.scored_drivers??t,s=new Map((n??[]).map(Z=>[Z.key,Z])),r=(Z,ee)=>{const X=B(Z);return X===null?ee:X},o=a.revenue_growth_pct??((y=s.get("revenue_growth_pct"))==null?void 0:y.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",d=a.variable_cost_ratio??e.drivers.variable_cost_ratio,c=d!=null?(r(d,.4)*100).toFixed(1):"40.0",m=a.cogs_ratio_pct??((A=s.get("cogs_ratio_pct"))==null?void 0:A.value)??e.drivers.cogs_ratio_pct??c,p=a.opex_change_pct??((S=s.get("opex_change_pct"))==null?void 0:S.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",f=r(a.ar_days??e.drivers.ar_days,18),h=r(a.ap_days??e.drivers.ap_days,24),u=String(Math.round(f-h)),v=a.working_capital_days??((x=s.get("working_capital_days"))==null?void 0:x.value)??e.drivers.working_capital_days??u;return[{key:"revenue_growth_pct",label:((_=s.get("revenue_growth_pct"))==null?void 0:_.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(r(o,0)).toFixed(1),min:((C=s.get("revenue_growth_pct"))==null?void 0:C.min)??-30,max:((k=s.get("revenue_growth_pct"))==null?void 0:k.max)??50,step:((b=s.get("revenue_growth_pct"))==null?void 0:b.step)??.5,impact_score:((L=s.get("revenue_growth_pct"))==null?void 0:L.impact_score)??35,rationale:((E=s.get("revenue_growth_pct"))==null?void 0:E.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((D=s.get("cogs_ratio_pct"))==null?void 0:D.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(r(m,40)).toFixed(1),min:((P=s.get("cogs_ratio_pct"))==null?void 0:P.min)??10,max:((w=s.get("cogs_ratio_pct"))==null?void 0:w.max)??85,step:((j=s.get("cogs_ratio_pct"))==null?void 0:j.step)??.5,impact_score:((T=s.get("cogs_ratio_pct"))==null?void 0:T.impact_score)??25,rationale:((R=s.get("cogs_ratio_pct"))==null?void 0:R.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((q=s.get("opex_change_pct"))==null?void 0:q.label)??"Perubahan Beban Operasional",unit:"%",value:Number(r(p,2)).toFixed(1),min:((W=s.get("opex_change_pct"))==null?void 0:W.min)??-20,max:((ie=s.get("opex_change_pct"))==null?void 0:ie.max)??30,step:((ae=s.get("opex_change_pct"))==null?void 0:ae.step)??.5,impact_score:((ne=s.get("opex_change_pct"))==null?void 0:ne.impact_score)??20,rationale:((re=s.get("opex_change_pct"))==null?void 0:re.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((N=s.get("working_capital_days"))==null?void 0:N.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(r(v,-6))),min:((G=s.get("working_capital_days"))==null?void 0:G.min)??-30,max:((Y=s.get("working_capital_days"))==null?void 0:Y.max)??60,step:(($=s.get("working_capital_days"))==null?void 0:$.step)??1,impact_score:((F=s.get("working_capital_days"))==null?void 0:F.impact_score)??20,rationale:((V=s.get("working_capital_days"))==null?void 0:V.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function Fs(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),s=u=>n.reduce((v,y)=>v+(B(u(y))??0),0).toFixed(2),r=n.some(u=>B(u.budget_revenue_idr)!==null),o=s(u=>u.revenue_idr),d=s(u=>u.net_income_idr),c=r?s(u=>u.budget_revenue_idr):null,m=r?s(u=>u.budget_net_income_idr):null,p=c!==null?((B(o)??0)-(B(c)??0)).toFixed(2):null,f=m!==null?((B(d)??0)-(B(m)??0)).toFixed(2):null,h=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(u=>u.period_id),is_locked_actual:n.length>0&&n.every(u=>u.is_locked_actual),revenue_idr:o,cogs_idr:s(u=>u.cogs_idr),gross_profit_idr:s(u=>u.gross_profit_idr),opex_idr:s(u=>u.opex_idr),ebitda_idr:s(u=>u.ebitda_idr),tax_idr:s(u=>u.tax_idr),net_income_idr:d,ending_cash_idr:(h==null?void 0:h.ending_cash_idr)??"0.00",budget_revenue_idr:c,budget_net_income_idr:m,variance_revenue_idr:p,variance_net_income_idr:f})}return a}function js(e,a){var D,P;if(!e.length)return"";const t=720,n=242,s=58,r=16,o=28,d=34,c=t-s-r,m=n-o-d,p=c/e.length,f=e.map(w=>(B(w.revenue_idr)??0)/1e6),h=e.map(w=>(B(w.ending_cash_idr)??0)/1e6),u=(B((D=e[e.length-1])==null?void 0:D.cash_floor_14d_idr)??0)/1e6,v=Math.max(...f,...h,u,50)*1.18,y=w=>o+m-Math.max(0,w)/v*m,A=o+m,S=a?0:e.filter(w=>w.is_locked_actual).length,x=s+S*p;let _=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;_+=`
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
  `,S>0&&(_+=`<rect x="${s}" y="${o}" width="${(x-s).toFixed(1)}" height="${m}" fill="#F2F4FB" rx="4"/>`,_+=`<text x="${(s+(x-s)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),S<e.length&&(_+=`<rect x="${x.toFixed(1)}" y="${o}" width="${(t-r-x).toFixed(1)}" height="${m}" fill="#F8FAFF" rx="4"/>`,_+=`<text x="${(x+(t-r-x)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const w of[0,.5,1]){const j=v*w,T=y(j);_+=`<line x1="${s}" y1="${T.toFixed(1)}" x2="${t-r}" y2="${T.toFixed(1)}" stroke="#E4E8F2"/>`,_+=`<text x="${s-8}" y="${(T+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(j)} jt</text>`}S>0&&S<e.length&&(_+=`<line x1="${x.toFixed(1)}" y1="${o}" x2="${x.toFixed(1)}" y2="${A}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const C=s+.5*p,k=s+(e.length-.5)*p,b=h.map((w,j)=>`${j===0?"M":"L"}${(s+(j+.5)*p).toFixed(1)} ${y(w).toFixed(1)}`).join(" "),L=`${b} L${k.toFixed(1)} ${A.toFixed(1)} L${C.toFixed(1)} ${A.toFixed(1)} Z`;if(_+=`<path d="${L}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,_+=`<line class="vf-crosshair" x1="${C.toFixed(1)}" y1="${o}" x2="${C.toFixed(1)}" y2="${A}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,u>0){const w=y(u);_+=`<line x1="${s}" y1="${w.toFixed(1)}" x2="${t-r}" y2="${w.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}_+=`<path d="${b}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const E=Math.min(28,p*.54);return e.forEach((w,j)=>{const T=s+(j+.5)*p,R=s+j*p,q=y(f[j]),W=Math.max(3,A-q),ie=y(h[j]),ae=!a&&w.is_locked_actual,ne=Un[(w.month_no-1)%12]??w.period_id.slice(5),re=w.period_id.slice(0,4),N=B(w.cash_buffer_idr)??0,G=Sa({title:`${ne} ${re}`,badge:ae?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:ae?"ok":"accent",rows:[{label:"Pendapatan",value:z(w.revenue_idr),dot:ae?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:z(w.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:z(w.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:z(w.cash_buffer_idr,!0),tone:N>=0?"pos":"neg"}]});_+=`<g class="vf-chart-col" data-chart-slot="${j}" data-cx="${T.toFixed(1)}" data-vf-tip="${G}" tabindex="0">`,_+=`<rect class="vf-hit-zone" x="${R.toFixed(1)}" y="${o}" width="${p.toFixed(1)}" height="${m}" fill="transparent"/>`,_+=`<rect class="vf-chart-bar" x="${(T-E/2).toFixed(1)}" y="${q.toFixed(1)}" width="${E.toFixed(1)}" height="${W.toFixed(1)}" rx="4" fill="url(#${ae?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,_+=`<circle class="vf-dot-halo" cx="${T.toFixed(1)}" cy="${ie.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,_+=`<circle class="vf-dot-core" cx="${T.toFixed(1)}" cy="${ie.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,_+=`<text x="${T.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${ae?"500":"700"}" fill="#1C1B29">${l(ne)}</text>`,_+="</g>"}),_+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${l(z(((P=e[e.length-1])==null?void 0:P.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${_}</div></div>
  `}function Ks(e,a,t){const n=a.summary,s=B(n.annual_revenue_idr),r=B(n.annual_net_income_idr),o=B(n.ending_cash_idr),d=B(n.cash_floor_14d_idr),c=B(n.annual_ebitda_idr),m=B(t.summary.annual_revenue_idr),p=B(t.summary.annual_net_income_idr),f=a.scenario_key==="base",h=!f&&s!==null&&m&&Math.abs(m)>.01?(s-m)/Math.abs(m)*100:null,u=!f&&r!==null&&p&&Math.abs(p)>.01?(r-p)/Math.abs(p)*100:null,v=o!==null&&d!==null&&d>0?(o-d)/d*100:null,y=c!==null&&s&&Math.abs(s)>.01?c/Math.abs(s)*100:null,A=B(n.budget_revenue_idr)??(a.months.some(E=>B(E.budget_revenue_idr)!==null)?a.months.reduce((E,D)=>E+(B(D.budget_revenue_idr)??0),0):null),S=B(n.fvb_revenue_pct)??(s!==null&&A!==null&&Math.abs(A)>.01?(s-A)/Math.abs(A)*100:null),x=Is(n.cash_status),_=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${Je(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${Je(a.scenario_key,a.scenario_name)})`,C=e.planMode==="forecast"&&S!==null?`Prakiraan vs Anggaran (FvB) <span class="${le(S,!0)}">${l(oe(S,!0))}</span>`:!f&&h!==null?`Selisih vs Skenario Dasar <span class="${le(h,!0)}">${l(oe(h,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,k=!f&&u!==null?`Selisih vs Dasar <span class="${le(u,!0)}">${l(oe(u,!0))}</span>`:`Margin bersih ${l(oe(n.net_margin_pct))}`,b=v===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${le(v,!0)}">${l(oe(v,!0))}</span> ${v>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,L=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:S===null?"Belum Ada Anggaran":S>=0?"Di Atas Target":"Di Bawah Target",badgeCls:S===null?"":S>=0?"is-ok":"is-warn",val:S===null?"n.a.":oe(S,!0),valCls:le(S,!0),foot:S===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:z(n.annual_ebitda_idr),valCls:"",foot:`${l(oe(y))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${l(_)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${l(z(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${C}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${l(oe(n.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${k}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(z(n.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${e.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${x.cls}">${l(x.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${b}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(z(n.ending_cash_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">${l(L.title)}</span>
              <span class="badge kpi-compact-badge ${L.badgeCls}">${l(L.badge)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${L.foot}</div>
          </div>
          <div class="kpi-num kpi-compact-val ${L.valCls}">${l(L.val)}</div>
        </div>
      </div>
    </div>
  `}function Os(e,a,t,n){const s=e.planMode==="budget",r=e.planMode==="forecast"&&e.planCadence==="quarterly",o=t&&!n&&!r,d=!!e.planCollapsedGroups.rev,c=!!e.planCollapsedGroups.cost;if(r){const _=Fs(a),C=B(a.summary.annual_revenue_idr),k=_.some(w=>B(w.budget_revenue_idr)!==null)?_.reduce((w,j)=>w+(B(j.budget_revenue_idr)??0),0):null,b=C!==null&&k!==null&&Math.abs(k)>.01?(C-k)/Math.abs(k)*100:null,L=B(a.summary.annual_net_income_idr),E=_.some(w=>B(w.budget_net_income_idr)!==null)?_.reduce((w,j)=>w+(B(j.budget_net_income_idr)??0),0):null,D=L!==null&&E!==null&&Math.abs(E)>.01?(L-E)/Math.abs(E)*100:null,P=[{label:"Pendapatan Usaha",values:_.map(w=>ge(w.revenue_idr)),total:ge(a.summary.annual_revenue_idr),fvbPct:b,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:_.map(w=>ge(w.cogs_idr)),total:ge(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:_.map(w=>ge(w.gross_profit_idr)),total:ge(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:_.map(w=>ge(w.opex_idr)),total:ge(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:_.map(w=>ge(w.ebitda_idr)),total:ge(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:_.map(w=>ge(w.tax_idr)),total:ge(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:_.map(w=>ge(w.net_income_idr)),total:ge(a.summary.annual_net_income_idr),fvbPct:D,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:_.map(w=>ge(w.ending_cash_idr)),total:ge(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${_.map(w=>`<th scope="col" class="num ${w.is_locked_actual?"col-locked":"col-edit"}">${w.is_locked_actual?`${Ht} `:""}${l(w.label??w.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${P.map(w=>`
              <tr class="${w.cls??""}">
                <th scope="row" class="sticky-col">${l(w.label)}</th>
                ${w.values.map((j,T)=>{var R;return`<td class="num ${(R=_[T])!=null&&R.is_locked_actual?"col-locked":""}">${l(j)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${l(w.total)}</td>
                <td class="num ${le(w.fvbPct,!0,w.higherBetter??!0)}">${l(oe(w.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const m=a.months,p=!s&&m.some(_=>B(_.budget_revenue_idr)!==null),f=p?m.reduce((_,C)=>_+(B(C.budget_revenue_idr)??0),0):null,h=B(a.summary.annual_revenue_idr),u=h!==null&&f!==null&&Math.abs(f)>.01?(h-f)/Math.abs(f)*100:null,v=p?m.reduce((_,C)=>_+(B(C.budget_net_income_idr)??0),0):null,y=B(a.summary.annual_net_income_idr),A=y!==null&&v!==null&&Math.abs(v)>.01?(y-v)/Math.abs(v)*100:null,S=(_,C,k,b,L,E)=>{const D=m.map(P=>{var q;const w=!s&&P.is_locked_actual,j=(q=e.planDraftOverrides[P.period_id])==null?void 0:q[C],T=j??k(P);return w||!o?`<td class="num ${w?"col-locked":""}">${l(ge(T))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${j!=null?"is-modified":""}"
              value="${l(yt(T))}"
              step="1"
              data-plan-period="${l(P.period_id)}"
              data-plan-field="${l(C)}"
              aria-label="${l(`${_} ${P.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${E?"is-child-hidden":""}" data-plan-child="${l(L)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${l(_)}</th>
        ${D}
        <td class="num" style="font-weight:700;">${l(ge(b))}</td>
        ${s?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},x=(_,C,k,b,L,E)=>{const D=E?`<button type="button" class="plan-row-toggle" data-plan-group="${l(E)}" aria-expanded="${!e.planCollapsedGroups[E]}">${Cs}<span>${l(_)}</span></button>`:l(_),P=m.map(j=>`<td class="num ${!s&&j.is_locked_actual?"col-locked":""}">${l(ge(C(j)))}</td>`).join(""),w=s?"":`<td class="num ${le(b,!0,!0)}">${l(oe(b,!0))}</td>`;return`
      <tr class="${L}">
        <th scope="row" class="sticky-col">${D}</th>
        ${P}
        <td class="num">${l(ge(k))}</td>
        ${w}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${m.map(_=>{const C=!s&&_.is_locked_actual,k=Un[(_.month_no-1)%12]??_.period_id.slice(5),b=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${C?"col-locked":"col-edit"}">${C?`${Ht} `:""}${l(k)} '${b}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${s?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${x("Pendapatan Usaha",_=>_.revenue_idr,a.summary.annual_revenue_idr,u,"is-group-row","rev")}
          ${S("Pendapatan Utama Unit","revenue_idr",_=>_.revenue_idr,a.summary.annual_revenue_idr,"rev",d)}
          ${x("HPP dan Beban Operasional",_=>((B(_.cogs_idr)??0)+(B(_.opex_idr)??0)).toFixed(2),((B(a.summary.annual_cogs_idr)??0)+(B(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
          ${S("Harga Pokok Penjualan (HPP)","cogs_idr",_=>_.cogs_idr,a.summary.annual_cogs_idr,"cost",c)}
          ${S("Beban Operasional (OpEx)","opex_idr",_=>_.opex_idr,a.summary.annual_opex_idr,"cost",c)}
          ${x("Laba Kotor",_=>_.gross_profit_idr,a.summary.annual_gross_profit_idr,null,"")}
          ${x("EBITDA",_=>_.ebitda_idr,a.summary.annual_ebitda_idr,null,"")}
          ${x("Estimasi Pajak",_=>_.tax_idr,a.summary.annual_tax_idr,null,"")}
          ${x("Laba Bersih",_=>_.net_income_idr,a.summary.annual_net_income_idr,A,"is-total")}
          ${x("Saldo Kas Akhir",_=>_.ending_cash_idr,a.summary.ending_cash_idr,null,"is-total")}
        </tbody>
      </table>
    </div>
  `}function Us(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const s=n.zbb_packages??[],r=s.reduce((o,d)=>o+(B(d.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${l(z(r.toFixed(2)))}/bln</span>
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
                  value="${l(yt(o.monthly_idr))}"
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
            value="${l(yt(n.flexible.fixed_opex_monthly_idr))}"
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
    `:""}function qs(e,a,t,n){var d;const s=qn(a,e.planDraftDrivers,(d=e.planData)==null?void 0:d.scored_drivers),r=!t||n||e.planSaving;return`
    ${Us(e,e.planDraftMethod,r)}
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
  `}function Ns(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return He(4,"Memuat status sumber data aktual...");const s=e.planSourceData,r=(s==null?void 0:s.active_source.source_type)??"dummy_seeded",o=["dummy_seeded","spreadsheet_upload","google_sheets_live","local_folder_sync","accurate_online","mekari_jurnal"],d=e.planUploadPreview,c=e.planErpResult,m=e.planLiveSyncResult,p=(s==null?void 0:s.active_source.metadata)??{},f=s==null?void 0:s.active_source.live_credentials,h=o.map(k=>{const b=Bs[k],L=s==null?void 0:s.available_connectors.find(P=>P.source_type===k),E=r===k,D=(L==null?void 0:L.connection_status)==="active"?"Aktif":(L==null?void 0:L.connection_status)==="configured"?"Siap":(L==null?void 0:L.connection_status)==="pending_oauth"?"Perlu Token":E?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${E?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${l(b.title)}</strong>
            <span class="badge ${(L==null?void 0:L.connection_status)==="active"||E?"is-ok":"is-warn"}">${l(D)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${l(b.desc)}</p>
          <button
            type="button"
            class="btn ${E?"btn-primary":""}"
            style="width:100%;"
            data-src-mode="${k}"
            ${!a||n||E?"disabled":""}
          >
            ${E?"Sumber Aktif":"Aktifkan Mode Ini"}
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
                            ${d.valid_preview.slice(0,6).map(k=>`<tr><td>${l(String(k.local_account_name??k.local_account_code??""))}</td><td>${l(String(k.group_account_code??""))}</td><td class="num">${l(z(String(k.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&d.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${l(d.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",v=(s==null?void 0:s.oauth_connections)??{},y=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${["accurate_online","mekari_jurnal"].map(k=>{const b=v[k],L=k==="accurate_online"?"Accurate Online":"Mekari Jurnal",E=b!=null&&b.connected?`<span class="badge is-ok">${b.mode==="sandbox"?"Sandbox Aktif":"OAuth Aktif"}</span>`:'<span class="badge">Belum Tersambung</span>';return`
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${L}</strong>
                  ${E}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${b!=null&&b.connected?`<button type="button" class="btn btn-primary" data-erp-check="${k}" style="flex:1;">Tarik Neraca Saldo</button>
                         <button type="button" class="btn" data-erp-disconnect="${k}">Putuskan</button>`:`<button type="button" class="btn btn-soft" data-erp-sandbox="${k}" style="flex:1;">Aktifkan Mode Sandbox</button>
                         <button type="button" class="btn" data-erp-check="${k}">Uji Koneksi</button>`}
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
                ${s.coa_mappings.slice(0,8).map(k=>`<tr><td>${l(k.local_account_code)} ${l(k.local_account_name)}</td><td><strong>${l(k.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"",S=e.planLiveSyncBusy,x=String(p.data_kind??"daily_cash")==="trial_balance"?"trial_balance":"daily_cash",_=!n&&a&&r==="google_sheets_live"?`
      <div class="plan-source-subbox">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <h3 style="margin:0;">Konfigurasi Google Sheets Privat</h3>
          <span class="badge ${f!=null&&f.has_credentials?"is-ok":"is-warn"}">
            ${f!=null&&f.has_credentials?"Kredensial Tersimpan":"Belum Ada Kredensial"}
          </span>
        </div>
        ${f!=null&&f.client_email?`<p class="subline" style="margin:0 0 8px;">Bagikan izin Viewer spreadsheet ke: <strong>${l(f.client_email)}</strong></p>`:'<p class="subline" style="margin:0 0 8px;">Tempel JSON Service Account Google Cloud atau atur env VERIFAT_GSHEETS_SA_JSON_PATH di server.</p>'}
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
              <option value="daily_cash" ${x==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${x==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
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
    `:"",C=!n&&a&&r==="local_folder_sync"?`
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
              <option value="daily_cash" ${x==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${x==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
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
      ${h}
      ${_}
      ${C}
      ${u}
      ${y}
      ${A}
    </div>
  `}function Gt(e){const a=e.planSubView==="whatif",t=!a&&e.planMode==="budget",n=!a&&e.planMode==="forecast";return`
    <div class="seg-scroll-rail plan-mode-tabs-rail">
      <div class="seg-group" role="tablist" aria-label="Pilih mode perencanaan">
        <button type="button" role="tab" class="seg-btn" id="tab-plan-budget" data-plan-subview="budget" aria-selected="${t}">Anggaran (Budget)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-forecast" data-plan-subview="forecast" aria-selected="${n}">Prakiraan (Forecast)</button>
        <button type="button" role="tab" class="seg-btn" id="tab-plan-whatif" data-plan-subview="whatif" aria-selected="${a}">Simulasi What-If</button>
      </div>
    </div>
  `}function zt(e,a){e.querySelectorAll("[data-plan-subview]").forEach(t=>{t.addEventListener("click",()=>{const n=t.dataset.planSubview;n&&a.onSelectSubView(n)})})}function Hs(e,a,t){var b,L,E,D,P,w,j,T,R,q,W,ie,ae,ne,re,N,G,Y,$,F,V,Z,ee,X;if(a.planSubView==="whatif"){const M=((L=(b=a.session)==null?void 0:b.scopes.find(O=>O.company_id===a.companyId&&O.entity_id===a.entityId))==null?void 0:L.entity_name)??a.entityId;e.innerHTML=`
      <div class="tonal-card">
        <div class="plan-top-toolbar">
          ${Gt(a)}
          <div class="plan-top-actions">
            <span class="badge is-sim">Cakupan: ${l(M)} | ${l(a.period)}</span>
            ${t.onReloadWorkspace?'<button type="button" class="btn" id="btn-plan-whatif-reload">Muat Ulang Data</button>':""}
          </div>
        </div>
      </div>
      <div id="plan-whatif-slot"></div>
    `,zt(e,t),(E=e.querySelector("#btn-plan-whatif-reload"))==null||E.addEventListener("click",()=>{var O;(O=t.onReloadWorkspace)==null||O.call(t)});const K=e.querySelector("#plan-whatif-slot");K&&Ls(K,a,t);return}if(a.planLoading&&!a.planData){e.innerHTML=Mi();return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(D=e.querySelector("#btn-plan-retry"))==null||D.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,(P=e.querySelector("#btn-plan-reload"))==null||P.addEventListener("click",()=>void t.onReload());return}const s=Re(a,"edit"),r=Re(a,"approve"),o=n.is_group,d=a.planMode==="budget",c=n.scenarios.find(M=>M.scenario_key===a.planScenarioKey)??n.scenarios[0],m=n.scenarios.find(M=>M.scenario_key==="base")??c,p=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:Ts,f=Array.from({length:12},(M,K)=>{const O=String(K+1).padStart(2,"0");return`${a.planFiscalYear}-${O}`}),h=n.versions.find(M=>M.basis_type==="budget"),u=n.versions.find(M=>M.basis_type==="forecast"),v=d?h?`Anggaran Resmi V${h.version_no} (${Je(h.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:u?`Prakiraan Resmi V${u.version_no} (${Je(u.scenario_key)})`:"Belum Ada Prakiraan Resmi",y=a.planDockTab==="drivers"?qs(a,c,s,o):Ns(a,s,r,o),A=Rs(a),S=A.find(M=>M.key===a.planDraftMethod)??A[0],x=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",_=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",C=d?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",k=d?`Menetapkan skenario ${Je(c.scenario_key,c.scenario_name)} dengan metode ${S.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${Je(c.scenario_key,c.scenario_name)} dengan metode ${S.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
    ${a.planError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.planError)}</span></div>`:""}
    ${o?'<div class="feedback-banner is-info">Tampilan Konsolidasi Grup menampilkan agregasi 3 unit bisnis secara baca saja. Pilih salah satu unit bisnis di menu entitas untuk menyunting draf atau menetapkan versi resmi.</div>':""}

    <div class="tonal-card">
      <div class="plan-top-toolbar">
        ${Gt(a)}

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
                    ${f.map(M=>`<option value="${M}" ${M===a.planCutoffPeriod?"selected":""}>${M}</option>`).join("")}
                  </select>
                </div>`}
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${["base","upside","downside"].map(M=>`<button type="button" class="seg-btn" data-plan-scen="${M}" aria-pressed="${a.planScenarioKey===M}">${l(vt[M])}</button>`).join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${a.planDockOpen}">
            ${a.planDockOpen?"Tutup Panel":"4 Pendorong & Sumber Data"}
          </button>
          ${!o&&r?`<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${a.planSaving?"disabled":""}>${l(C)}</button>`:""}
        </div>
      </div>
    </div>

    ${Ks(a,c,m)}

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
                      ${A.map(M=>`<option value="${l(M.key)}" ${M.key===S.key?"selected":""}>${l(M.label)} (Skor ${M.score}${M.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${x?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${l(_)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${l(S.summary)}</p>
                </div>`:""}

          ${Os(a,c,s,o)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${l(Je(c.scenario_key,c.scenario_name))}</span>
          </div>
          ${js(c.months,d)}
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
        <h2 id="plan-commit-title">${l(C)}</h2>
        <button type="button" class="btn" id="btn-close-plan-commit">Tutup</button>
      </div>
      <p class="subline" style="margin-bottom:12px;">${l(k)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${a.planFiscalYear}</span><strong>${l(z(c.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${l(z(c.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${l(oe(c.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${l(z(c.summary.ending_cash_idr))}</strong></div>
      </div>
      <form id="form-plan-commit" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="inp-commit-note">Catatan Penetapan (Opsional)</label>
          <input id="inp-commit-note" type="text" maxlength="240" placeholder="Contoh: Disetujui rapat tinjauan manajemen">
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn" id="btn-cancel-plan-commit">Batal</button>
          <button type="submit" class="btn btn-primary" id="btn-confirm-plan-commit" ${a.planSaving?"disabled":""}>
            ${a.planSaving?"Menetapkan...":l(C)}
          </button>
        </div>
      </form>
    </div>
  `,zt(e,t),(w=e.querySelector("#sel-plan-year"))==null||w.addEventListener("change",M=>{const K=Number(M.target.value);K&&t.onSelectFiscalYear(K)}),(j=e.querySelector("#sel-plan-cutoff"))==null||j.addEventListener("change",M=>{const K=M.target.value;K&&t.onSelectCutoff(K)}),e.querySelectorAll("[data-plan-cadence]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planCadence;K&&K!==a.planCadence&&t.onSelectCadence(K)})}),e.querySelectorAll("[data-plan-scen]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planScen;K&&t.onSelectScenario(K)})}),(T=e.querySelector("#btn-toggle-plan-dock"))==null||T.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(R=e.querySelector("#btn-close-plan-dock"))==null||R.addEventListener("click",()=>{t.onToggleDock(!1)}),(q=e.querySelector("#plan-dock-backdrop"))==null||q.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.dockTab;K&&t.onSelectDockTab(K)})}),e.querySelectorAll("[data-plan-group]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.planGroup;K&&t.onToggleGroup(K)})}),e.querySelectorAll("[data-plan-drv]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.planDrv;K&&(e.querySelectorAll(`[data-plan-drv="${K}"]`).forEach(O=>{O!==M&&(O.value=M.value)}),t.onChangeDriver(K,M.value))})}),e.querySelectorAll("[data-plan-period]").forEach(M=>{M.addEventListener("change",()=>{const K=M.dataset.planPeriod,O=M.dataset.planField;K&&O&&t.onChangeCellOverride(K,O,M.value)})}),(W=e.querySelector("#sel-plan-method"))==null||W.addEventListener("change",M=>{const K=M.target.value;K&&t.onSelectMethod(K)}),(ie=e.querySelector("#btn-apply-plan-method"))==null||ie.addEventListener("click",()=>{var O,te;const M=((O=e.querySelector("#sel-plan-method"))==null?void 0:O.value)??a.planDraftMethod,K=(te=a.planDraftMethodConfig)==null?void 0:te.incremental;t.onAutoFill(M,(K==null?void 0:K.revenue_uplift_pct)??"5.00",(K==null?void 0:K.opex_inflation_pct)??"2.00")}),(ae=e.querySelector("#btn-open-method-params"))==null||ae.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(M=>{M.addEventListener("input",()=>{var te;const K=M.dataset.zbbAmt;if(!K)return;t.onChangeZbbPackage(K,"monthly_idr",M.value);const O=e.querySelector("#zbb-total-live");O&&((te=a.planDraftMethodConfig)!=null&&te.zbb_total_monthly_idr)&&(O.textContent=`${z(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.zbbJust;K&&t.onChangeZbbPackage(K,"justification",M.value)})}),e.querySelectorAll("[data-flex-field]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.flexField;K&&t.onChangeFlexibleConfig(K,M.value)})}),e.querySelectorAll("[data-inc-field]").forEach(M=>{M.addEventListener("input",()=>{const K=M.dataset.incField;K&&t.onChangeIncrementalConfig(K,M.value)})}),(ne=e.querySelector("#btn-plan-save"))==null||ne.addEventListener("click",()=>void t.onSaveScenario()),(re=e.querySelector("#btn-save-plan-drivers"))==null||re.addEventListener("click",()=>void t.onSaveScenario()),(N=e.querySelector("#btn-open-plan-commit"))==null||N.addEventListener("click",()=>t.onToggleCommitModal(!0)),(G=e.querySelector("#btn-close-plan-commit"))==null||G.addEventListener("click",()=>t.onToggleCommitModal(!1)),(Y=e.querySelector("#btn-cancel-plan-commit"))==null||Y.addEventListener("click",()=>t.onToggleCommitModal(!1)),($=e.querySelector("#plan-commit-backdrop"))==null||$.addEventListener("click",()=>t.onToggleCommitModal(!1)),(F=e.querySelector("#form-plan-commit"))==null||F.addEventListener("submit",M=>{var te;M.preventDefault();const K=((te=e.querySelector("#inp-commit-note"))==null?void 0:te.value.trim())??"",O=d?"budget":"forecast";t.onCommitVersion(O,K)}),e.querySelectorAll("[data-src-mode]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.srcMode;K&&t.onUpdateSourceMode(K)})}),(V=e.querySelector("#form-live-gsheets"))==null||V.addEventListener("submit",M=>{var me,Se,ke,Be;M.preventDefault();const K=((me=e.querySelector("#inp-gsheets-url"))==null?void 0:me.value.trim())??"",O=((Se=e.querySelector("#inp-gsheets-range"))==null?void 0:Se.value.trim())||"KasHarian!A1:F500",te=((ke=e.querySelector("#inp-gsheets-kind"))==null?void 0:ke.value)||"daily_cash",de=((Be=e.querySelector("#inp-gsheets-sa"))==null?void 0:Be.value.trim())||null;t.onUpdateSourceMode("google_sheets_live",{metadata:{spreadsheet_url:K,sheet_range:O,data_kind:te},service_account_json:de})}),(Z=e.querySelector("#form-live-local"))==null||Z.addEventListener("submit",M=>{var te,de;M.preventDefault();const K=((te=e.querySelector("#inp-local-folder"))==null?void 0:te.value.trim())??"",O=((de=e.querySelector("#inp-local-kind"))==null?void 0:de.value)||"daily_cash";t.onUpdateSourceMode("local_folder_sync",{metadata:{folder_path:K,data_kind:O}})}),e.querySelectorAll("[data-live-sync]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.liveSync,O=M.dataset.liveTest==="1";K&&t.onTriggerLiveSync&&t.onTriggerLiveSync(K,O)})}),(ee=e.querySelector("#form-plan-upload"))==null||ee.addEventListener("submit",M=>{var Se,ke;M.preventDefault();const K=e.querySelector("#inp-upload-file"),O=((Se=e.querySelector("#inp-upload-format"))==null?void 0:Se.value)??"auto",te=(ke=K==null?void 0:K.files)==null?void 0:ke[0];if(!te){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,O,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const de=/\.xlsx?$/i.test(te.name),me=new FileReader;me.onload=()=>{if(de){const Be=String(me.result??""),aa=Be.includes(",")?Be.split(",")[1]:Be;t.onUploadPreview(te.name,O,a.planCutoffPeriod,null,aa)}else t.onUploadPreview(te.name,O,a.planCutoffPeriod,String(me.result??""),null)},de?me.readAsDataURL(te):me.readAsText(te)}),(X=e.querySelector("#btn-commit-upload"))==null||X.addEventListener("click",M=>{const K=M.currentTarget.dataset.batchId;K&&t.onCommitUpload(K)}),e.querySelectorAll("[data-erp-check]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpCheck;K&&t.onSyncErp(K)})}),e.querySelectorAll("[data-erp-sandbox]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpSandbox;K&&t.onConnectErpSandbox&&t.onConnectErpSandbox(K)})}),e.querySelectorAll("[data-erp-disconnect]").forEach(M=>{M.addEventListener("click",()=>{const K=M.dataset.erpDisconnect;K&&t.onDisconnectErpOAuth&&t.onDisconnectErpOAuth(K)})}),xt(e)}const Gs=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Pajak",label:"5. Laporan Pajak"},{key:"Proyeksi_Kas",label:"6. Proyeksi Kas"}],Wt={Tinggi:0,Sedang:1,Pantau:2},zs={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function fe(e,a){return e.sections.find(t=>t.key===a)}function pe(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function Le(e,a){for(const t of a){const n=pe(e,t);if(n)return n}}function Et(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function Ea(e){const a=B(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function Ha(e,a){var n,s,r,o,d,c,m;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(p=>p.kind==="total"||p.kind==="delta"))return a.profit_flow;const t=fe(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((s=pe(t,"GRP-4100"))==null?void 0:s.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:Ea((r=pe(t,"GRP-5100"))==null?void 0:r.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:Ea((o=pe(t,"GRP-5900"))==null?void 0:o.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:Ea((d=pe(t,"GRP-6100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:Ea((c=pe(t,"GRP-7100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((m=pe(t,"GRP-NI"))==null?void 0:m.value)??null,kind:"total"}]}function va(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function tt(e){var s;if(!e)return null;const a=B(e.bva_pct);if(a!==null)return a;const t=B(va(e)),n=B((s=e.fof_series)==null?void 0:s[0]);if(t!==null&&n!==null){const r=t-n;if(Math.abs(r)>.01)return n/Math.abs(r)*100}return null}function he(e,a,t,n="IDR",s){const r=s&&"overrideVal"in s?s.overrideVal:(t==null?void 0:t.value)??null,o=(t==null?void 0:t.unit)??n,d=s&&"overridePct"in s?s.overridePct:(t==null?void 0:t.bva_pct)??null,c=(t==null?void 0:t.bva_pct_unit)??(o==="%"?"pp":"%"),m=Ve(t),p=le(d,!0,m),f=(s==null?void 0:s.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:s==null?void 0:s.shortTitle,valueText:ue(r,o),badgeText:s==null?void 0:s.badgeText,badgeClass:s==null?void 0:s.badgeClass,footHtml:`${l(f)} <span class="${p}">${l(oe(d,!0,c))}</span>`}}function Ws(e,a){return`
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
  `}function Vs(e,a,t){var c,m,p,f,h;const n=(u,v)=>{u.some(y=>y.key===v.key)||u.push(v)};if(e==="Ringkasan"){const u=fe(a,"Laba_Rugi"),v=fe(a,"Arus_Kas"),y=fe(a,"Neraca"),A=fe(a,"Pajak"),S=(c=a.comparison)==null?void 0:c.neraca_3p,x=Le(u,["GRP-NM","GRP-NPM"]),_=x!=null&&x.value&&x.value!=="n.a."?`Margin ${oe(x.value)}`:void 0,C=[];n(C,he("GRP-4100","Pendapatan Usaha",pe(u,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(C,he("GRP-NI","Laba Bersih",pe(u,"GRP-NI"),"IDR",{badgeText:_,badgeClass:"is-ok"})),n(C,he("CF-END","Kas Akhir",pe(v,"CF-END"),"IDR",{badgeText:"Likuid"})),n(C,he("BS-TA","Total Aset",pe(y,"BS-TA"),"IDR",{badgeText:"Neraca"}));const k=[["GRP-GP","Laba Kotor",pe(u,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",pe(u,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",pe(u,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",x,"%"],["CF-CFO","Arus Kas Operasi (CFO)",pe(v,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",Le(y,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",Le(y,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",pe(A,"TX-TTC"),"IDR"]];for(const[b,L,E,D]of k)if(E)n(C,he(b,L,E,D));else if(S&&(b==="BS-TL"||b==="BS-TE")){const P=b==="BS-TL"?"GRP-2000":"GRP-3000",w=S.rows[P];w&&w.length>0&&n(C,he(b,L,void 0,"IDR",{overrideVal:w[w.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:C}}if(e==="Laba_Rugi"){const u=fe(a,"Laba_Rugi"),v=Le(u,["GRP-NM","GRP-NPM"]),y=(v==null?void 0:v.key)??"GRP-NM",A=[];for(const S of(u==null?void 0:u.rows)??[]){const x=S.key==="GRP-4100",_=S.key==="GRP-4100"?"Pendapatan Usaha":S.key==="GRP-EBIT"?"Laba Usaha (EBIT)":S.key==="GRP-NI"?"Laba Bersih":S.key==="GRP-NM"||S.key==="GRP-NPM"?"Margin Laba Bersih":S.label;n(A,he(S.key,_,S,S.unit,{badgeText:x?"Utama":void 0,badgeClass:x?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",y],catalog:A}}if(e==="Arus_Kas"){const u=fe(a,"Arus_Kas"),v=[];for(const y of(u==null?void 0:u.rows)??[]){const A=y.key==="CF-CFO"?"Arus Kas Operasi (CFO)":y.key==="CF-CFI"?"Arus Kas Investasi (CFI)":y.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":y.key==="CF-END"?"Saldo Kas Akhir":y.label;n(v,he(y.key,A,y,y.unit,{badgeText:y.key==="CF-CFO"?"Operasi":void 0,badgeClass:y.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:v}}if(e==="Neraca"){const u=fe(a,"Neraca"),v=(m=a.comparison)==null?void 0:m.neraca_3p,y=B((p=pe(u,"BS-TA"))==null?void 0:p.value),A=B((f=pe(u,"BS-TLE"))==null?void 0:f.value),S=y!==null&&A!==null?y-A:null,x=S!==null&&Math.abs(S)<.01,_=S!==null&&y!==null&&Math.abs(y)>.01?S/Math.abs(y)*100:null,C=[];n(C,he("BS-TA","Total Aset",pe(u,"BS-TA"),"IDR",{badgeText:x?"Seimbang":"Perlu Cek",badgeClass:x?"is-ok":"is-warn"})),n(C,he("BS-TLE","Total Liabilitas dan Ekuitas",pe(u,"BS-TLE"),"IDR"));const k=Le(u,["BS-TE","GRP-3000"]);let b="";if(k)b=k.key,n(C,he(k.key,"Total Ekuitas",k,k.unit));else if((h=v==null?void 0:v.rows["GRP-3000"])!=null&&h.length){b="GRP-3000";const E=v.rows["GRP-3000"];n(C,he("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:E[E.length-1],overridePct:null}))}n(C,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:z(S),badgeText:x?"Cocok":"Selisih",badgeClass:x?"is-ok":"is-warn",footHtml:`${l(oe(_))} dari total aset`});for(const E of(u==null?void 0:u.rows)??[]){const D=qa(E.key,u,v==null?void 0:v.row_labels);n(C,he(E.key,D,E,E.unit))}if(v)for(const[E,D]of Object.entries(v.rows)){if(E==="GRP-1000"||E==="GRP-2300"||E==="BS-TA"||E==="BS-TLE"||E==="GRP-1110"&&C.some(q=>q.key==="BS-CASH"))continue;const P=qa(E,u,v.row_labels),w=D.length>0?D[D.length-1]:null,j=D.length>1?B(D[D.length-2]):null,T=B(w),R=T!==null&&j!==null&&Math.abs(j)>.01?(T-j)/Math.abs(j)*100:null;n(C,he(E,P,void 0,"IDR",{overrideVal:w,overridePct:R,pctPrefix:"Periode"}))}return{defaultKeys:b?["BS-TA","BS-TLE",b,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:C}}if(e==="Proyeksi_Kas"){const u=fe(a,"Proyeksi_Kas"),v=Le(u,["CP-END","CP-CLOSE"])??(u==null?void 0:u.rows.find(E=>/akhir|close|end/i.test(E.key)||/akhir/i.test(E.label))),y=Le(u,["CP-FLR","CP-FLOOR"])??(u==null?void 0:u.rows.find(E=>/floor|flr|lantai|aman/i.test(E.key)||/lantai|batas aman/i.test(E.label))),A=Le(u,["CP-BUF"])??(u==null?void 0:u.rows.find(E=>/buf|penyangga|selisih/i.test(E.key)||/penyangga|selisih/i.test(E.label))),S=va(v),x=va(y),_=va(A),C=B(_)!==null&&B(x)!==null&&(B(x)??0)>0?(B(_)??0)/(B(x)??1)*100:null,k=(B(_)??0)>=0,b=[],L=[];v&&(L.push(v.key),n(b,he(v.key,"Proyeksi Kas Akhir (Bulan +1)",v,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:k?"Aman":"Waspada",badgeClass:k?"is-ok":"is-warn",overrideVal:S,overridePct:tt(v),pctPrefix:"FoF"}))),y&&(L.push(y.key),n(b,he(y.key,"Batas Aman Kas 14 Hari",y,"IDR",{overrideVal:x,overridePct:tt(y),pctPrefix:"FoF"}))),A&&(L.push(A.key),n(b,he(A.key,"Selisih dari Batas Aman",A,"IDR",{overrideVal:_,overridePct:C,pctPrefix:k?"Di atas batas aman":"Di bawah batas aman"})));for(const E of(u==null?void 0:u.rows)??[]){const D=E.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(b,he(E.key,D,E,E.unit,{overrideVal:va(E),overridePct:tt(E),pctPrefix:"FoF"})),L.length<4&&!L.includes(E.key)&&L.push(E.key)}return{defaultKeys:L,catalog:b}}const s=fe(a,"Pajak"),r=[],o=[],d=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const u of(s==null?void 0:s.rows)??[]){const v=u.key==="TX-TTC"?"Total Kontribusi Pajak":u.key==="TX-PPH"?"Estimasi PPh Badan":u.key==="TX-PPN-NET"?"PPN Neto":u.label;n(r,he(u.key,v,u,u.unit,{badgeText:u.key==="TX-TTC"?"Estimasi Internal":u.filing_status??void 0}))}for(const u of d)r.some(v=>v.key===u)&&o.push(u);for(const u of r)o.length<4&&!o.includes(u.key)&&o.push(u.key);return{defaultKeys:o,catalog:r}}function Nn(e,a,t,n){const{defaultKeys:s,catalog:r}=Vs(a,t,n),o=Math.min(4,r.length),d=_t(e.kpiSlots,a,r,s,o),c=new Map(r.map(p=>[p.key,p])),m=d.map(p=>c.get(p)).filter(p=>!!p);return{catalog:r,defaultKeys:s,activeKeys:d,items:m}}function Ys(e){const a=e.row_type??e.kind??"unit";return{row_key:e.row_key??e.key??e.entity_id??e.label,label:e.label,row_type:a,revenue_idr:e.revenue_idr!==void 0?e.revenue_idr:e.revenue??null,revenue_share_pct:e.revenue_share_pct??null,net_income_idr:e.net_income_idr!==void 0?e.net_income_idr:e.net_income??null,net_margin_pct:e.net_margin_pct??null,ending_cash_idr:e.ending_cash_idr!==void 0?e.ending_cash_idr:e.ending_cash??null}}function Hn(e){var u,v,y,A,S;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix.map(Ys);const a=fe(e,"Ringkasan_Grup"),t=fe(e,"Laba_Rugi"),n=fe(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const s=new Map;let r=null;for(const x of a.rows){const _=B(x.value);if(/eliminasi/i.test(x.key)||/eliminasi/i.test(x.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(x.key)||/pendapatan/i.test(x.label))&&(r=_!==null?-Math.abs(_):null);continue}if(/consolidated|konsolidasi|total/i.test(x.key))continue;const k=((u=x.label.split(/\s*[-:|]\s*/)[0])==null?void 0:u.trim())||x.label,b=s.get(k)??{label:k,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(x.key)||/pendapatan/i.test(x.label)?b.rev=_:/laba|net|ni/i.test(x.key)||/laba bersih/i.test(x.label)?b.ni=_:(/kas|cash/i.test(x.key)||/kas akhir/i.test(x.label))&&(b.cash=_),s.set(k,b)}const o=Array.from(s.values());if(o.length===0)return[];const d=o.reduce((x,_)=>x+(_.rev??0),0),c=B((v=pe(t,"GRP-4100"))==null?void 0:v.value)??B((y=pe(a,"consolidated_revenue"))==null?void 0:y.value)??d+(r??0),m=B((A=pe(t,"GRP-NI"))==null?void 0:A.value)??o.reduce((x,_)=>x+(_.ni??0),0),p=B((S=pe(n,"CF-END"))==null?void 0:S.value)??o.reduce((x,_)=>x+(_.cash??0),0),f=d>0?d:c>0?c:null,h=o.map((x,_)=>({row_key:`unit_${_+1}`,label:x.label,row_type:"unit",revenue_idr:x.rev!==null?x.rev.toFixed(2):null,revenue_share_pct:x.rev!==null&&f?(x.rev/f*100).toFixed(2):null,net_income_idr:x.ni!==null?x.ni.toFixed(2):null,net_margin_pct:x.ni!==null&&x.rev&&Math.abs(x.rev)>.01?(x.ni/x.rev*100).toFixed(2):null,ending_cash_idr:x.cash!==null?x.cash.toFixed(2):null}));return h.push({row_key:"eliminations",label:"Eliminasi Antarunit",row_type:"elimination",revenue_idr:r!==null?r.toFixed(2):"0.00",revenue_share_pct:null,net_income_idr:"0.00",net_margin_pct:null,ending_cash_idr:"0.00"}),h.push({row_key:"total_consolidated",label:"Total Konsolidasi",row_type:"total",revenue_idr:c.toFixed(2),revenue_share_pct:"100.00",net_income_idr:m.toFixed(2),net_margin_pct:Math.abs(c)>.01?(m/c*100).toFixed(2):null,ending_cash_idr:p.toFixed(2)}),h}function Gn(e,a=!1,t=!0){const n=a?'class="print-table"':"",s=t?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",r=t?"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.":"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh cabang di bawah unit ini.",o=t?"Konsolidasi Grup":"Sub-Konsolidasi Unit",d=t?"Matriks Kontribusi Unit dan Eliminasi":"Matriks Kontribusi Cabang Unit Bisnis",c=t?"Unit / Pos":"Cabang / Pos",m=e.map(f=>{const h=f.row_type==="total"?"is-total":"",u=f.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(oe(f.revenue_share_pct))}</td>`,v=f.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(oe(f.net_margin_pct))}</td>`;return`
        <tr class="${h}">
          <th scope="row" class="${a?"":"sticky-col"}">${l(f.label)}</th>
          <td class="num">${l(z(f.revenue_idr))}</td>
          ${u}
          <td class="num">${l(z(f.net_income_idr))}</td>
          ${v}
          <td class="num">${l(z(f.ending_cash_idr))}</td>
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
  `}function Ye(e,a,t){const n=Et(e,t),s=new Map(((a==null?void 0:a.rows)??[]).map(r=>[r.key,r]));return n.length===0?`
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
  `}function zn(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Pajak","Proyeksi_Kas"],n=[];for(const s of t){const r=fe(a,s),o=new Map(((r==null?void 0:r.rows)??[]).map(d=>[d.key,d]));for(const d of Et(e,s)){const c=o.get(d.evidence),m=c?`${c.label}: ${ue(c.value,c.unit)}`:d.evidence||"Rujukan belum dipilih";n.push({sectionKey:s,item:d,evidenceText:m})}}return n.sort((s,r)=>(Wt[s.item.priority]??9)-(Wt[r.item.priority]??9)),n.slice(0,3)}function Vt(e,a,t){const n=zn(e,a),s=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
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
                  <span class="badge">${l(zs[r])}</span>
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
  `}function ma(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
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
            ${e.rows.map(s=>{var d;const r=((d=s.fof_series)==null?void 0:d[0])??null,o=le(r,!0,Ve(s));return`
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
          ${e.rows.map(n=>{const s=Ve(n),r=le(n.delta,!0,s),o=le(n.bva_pct,!0,s),d=le(n.yoy_pct,!0,s),c=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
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
  `}const Js=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Xs=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],Qs=new Set(["CF-CFO","CF-NET","CF-END"]),Zs=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function el(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=Js[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function al(e){const a=B(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function tl(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function nt(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const s=(n=a.comparison)==null?void 0:n.neraca_3p;if(s&&s.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${s.labels.map(r=>`<th class="num">${l(r)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(s.rows).map(([r,o])=>`<tr class="${r==="GRP-1000"||r==="GRP-2000"||r==="GRP-3000"||r==="GRP-2300"||r==="BS-TA"||r==="BS-TLE"?"is-total":""}"><th>${l(qa(r,e,s.row_labels))}</th>${o.map(d=>`<td class="num ${d===null?"val-na":""}">${l(z(d))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const s=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${s.map(r=>`<th class="num">${l(el(r))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(r=>{const o=tl(r),d=Zs.has(r.key)?"is-total":"",c=s.map((m,p)=>{var h;const f=((h=r.series)==null?void 0:h[p])??null;if(r.unit==="IDR"){const u=al(f);return`<td class="num ${f===null?"val-na":""}">${l(u)}</td>`}return`<td class="num ${f===null?"val-na":""}">${l(ue(f,r.unit))}</td>`}).join("");return`<tr class="${d}"><td>${l(o)}</td>${c}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const s=new Map(e.rows.map(d=>[d.key,d])),r=Xs.map(d=>s.get(d)).filter(d=>!!d);return`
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
          ${(r.length>0?r:e.rows).map(d=>{const c=d.bva_pct_unit??(d.unit==="%"?"pp":"%"),m=le(d.bva_pct??null,!0,Ve(d));return`<tr class="${Qs.has(d.key)?"is-total":""}"><td>${l(d.label)}</td><td class="num">${l(ue(d.value,d.unit))}</td><td class="num">${l(ue(d.budget??null,d.unit))}</td><td class="num ${m}">${l(oe(d.bva_pct??null,!0,c))}</td></tr>`}).join("")}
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
        ${e.rows.map(s=>{const r=s.bva_pct_unit??(s.unit==="%"?"pp":"%"),o=le(s.bva_pct??null,!0,Ve(s));return`<tr><td>${l(s.label)}</td><td class="num">${l(ue(s.value,s.unit))}</td><td class="num">${l(ue(s.budget??null,s.unit))}</td><td class="num ${o}">${l(oe(s.bva_pct??null,!0,r))}</td>${t?`<td>${s.filing_status?l(s.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function nl(e,a,t,n,s="all"){var h;const r=Ne(e),o=a.period_progress,d=n?`Laporan Resmi Direksi (Versi ${n.version})`:o!=null&&o.is_open?`Pratinjau Sementara (${o.mode} s.d. ${be(o.as_of)})`:`Pratinjau Laporan Resmi (Revisi ${((h=e.workspace)==null?void 0:h.revision)??0})`,c=`${(r==null?void 0:r.entity_name)??e.entityId} | ${_a(e.period,e.cycle)} | Siklus ${ea(e.cycle)}`,m=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Pajak",title:"5. Laporan Pajak",key:"Pajak"},{chapter:"Proyeksi_Kas",title:"6. Proyeksi Kas",key:"Proyeksi_Kas"}],p=!!(r!=null&&r.is_group);return(s==="chapter"?m.filter(u=>u.chapter===e.repChapter):m).map(u=>{var b,L,E;const v=Nn(e,u.chapter,a,p),y=v.items.length>0?Ws(v.items[0],v.items.slice(1)):"";if(u.key==="Ringkasan"){const D=!!(a.has_children&&!p),P=zn(t,a),w=p||D?Hn(a):[],j=p?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",T=Ha(a,n),R=(b=a.comparison)==null?void 0:b.trend_series,q=p||D?w.length>0?`<h3 class="print-section-title">${l(j)}</h3>${Gn(w,!0,p)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${Na(T,e.repWaterfallIdx,!0)}
              </div>
              ${R?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(R.title_suffix)})</h3>${ra(R,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${p?"is-compact-chapter":""}" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(u.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${y}
              ${q}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${p?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${P.length?`<ul>${P.map(W=>`<li><strong>${l(W.item.topic)}:</strong> ${l(W.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${P.length?`<ul>${P.map(W=>`<li><strong>${l(W.item.pic_target)}:</strong> ${l(W.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const A=fe(a,u.key),S=Et(t,u.key);let x="";if(u.key==="Laba_Rugi"){const D=Ha(a,n),P=(L=a.comparison)==null?void 0:L.trend_series;x=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${Na(D,e.repWaterfallIdx,!0)}
            </div>
            ${P?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(P.title_suffix)})</h3>${ra(P,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(u.key==="Arus_Kas"){const D=(E=a.comparison)==null?void 0:E.trend_series;D&&(x=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${l(D.title_suffix)})</h3>${ra(D,e.repTrendIdx,"cfo",!0)}</div>`)}else if(u.key==="Proyeksi_Kas"){const D=(A==null?void 0:A.period_ids)??[],P=Le(A,["CP-END","CP-CLOSE"]),w=Le(A,["CP-FLR","CP-FLOOR"]);x=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${jn(D,(P==null?void 0:P.series)??[],(w==null?void 0:w.series)??[],!0)}</div>`}const _=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${S.length?`<ul>${S.map(D=>`<li><strong>${l(D.topic)}:</strong> ${l(D.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${S.length?`<ul>${S.map(D=>`<li><strong>${l(D.pic_target)}:</strong> ${l(D.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(u.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(u.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${y}
              <div class="print-projection-body">
                <div class="print-projection-table">${nt(A,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${x}</div>
                  <div class="print-projection-findings">${_}</div>
                </div>
              </div>
            </div>
          </section>
        `;const C=x.trim().length>0,k=u.key==="Neraca"||u.key==="Pajak";return C?`
          <section class="print-chapter" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(u.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${y}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${nt(A,a)}
                  ${_}
                </div>
                <div class="print-col-side">
                  ${x}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${k?"is-compact-chapter":""}" data-print-chapter="${u.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${l(u.title)}</h2><div class="print-meta">${l(c)}</div></div>
              <div class="print-meta">${l(d)}</div>
            </div>
            ${y}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${nt(A,a)}</div>
              <div class="print-col-side">${_}</div>
            </div>
          </div>
        </section>
      `}).join("")}function il(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const s=e.repSelectedPubId?e.repPublication:null;if(!(s?s.pdf:e.pdfPref))return t.innerHTML="",!1;const o=s?s.report:n.report,d=s?s.draft:e.draft;return t.innerHTML=nl(e,o,d,s,a),!0}function sl(e,a,t){var D,P,w,j,T,R,q,W,ie,ae,ne,re,N;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML=Li();return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const s=a.repSelectedPubId?a.repPublication:null,r=s?s.report:n.report,o=s?s.draft:a.draft,d=Ne(a),c=!!(d!=null&&d.is_group),m=!!(r.has_children&&!c),p=r.reporting_scope==="pnl_cash_only",f=Re(a,"publish"),h=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(G=>G.revision===n.revision&&G.pdf===a.pdfPref&&G.ready))??null,u=s?void 0:r.period_progress,v=!!(u!=null&&u.is_open),y=(D=n.report.period_progress)!=null&&D.publish_blocked?n.report.period_progress.message||"Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.":n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":h?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",A=s?s.pdf:a.pdfPref,S=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(G=>`<button type="button" class="seg-btn" data-pub-id="${l(G.id)}" aria-pressed="${a.repSelectedPubId===G.id}">Versi ${G.version}${G.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),x=Gs.map(G=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${G.key}" aria-selected="${a.repChapter===G.key}">${l(G.label)}</button>`).join(""),_=s!=null&&s.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${s.version} diterbitkan pada ${l(be(s.verified_at))}.</div>`:"",C=v&&u?(()=>{const G=Math.min(100,Math.max(0,Math.round((Number(u.progress_ratio)||0)*100)));return`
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
                  <span>${u.elapsed_days}/${u.total_days} hari (${G}%)</span>
                </div>
                <div class="open-period-bar">
                  <div class="open-period-bar-fill" style="width:${G}%;"></div>
                </div>
              </div>
            </div>
          `})():"",k=A?"":`<div class="feedback-banner is-warn">
        ${s&&!s.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let b="",L=null;if(a.repPubLoading)b=Pi();else if(a.repPubError)b=`<div class="state-box" role="alert"><p>${l(a.repPubError)}</p></div>`;else{const G=Nn(a,a.repChapter,r,c);L={scopeKey:a.repChapter,catalog:G.catalog,defaultKeys:G.defaultKeys,activeKeys:G.activeKeys};const Y=un(a.repChapter,G.catalog,G.activeKeys);if(a.repChapter==="Ringkasan")if(c||m){const $=Hn(r);b=`
          ${Y}
          ${$.length>0?Gn($,!1,c):""}
          ${Vt(o,r,c)}
        `}else{const $=Ha(r,s),F=(P=r.comparison)==null?void 0:P.trend_series;b=`
          ${Y}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${Na($,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${l((F==null?void 0:F.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${ra(F,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${Vt(o,r,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const $=fe(r,"Laba_Rugi"),F=Ha(r,s),V=(w=r.comparison)==null?void 0:w.trend_series;b=`
        ${Y}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${Na(F,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${l((V==null?void 0:V.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${ra(V,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${ma($)}
        </article>

        ${Ye(o,$,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const $=fe(r,"Arus_Kas"),F=(j=r.comparison)==null?void 0:j.trend_series;b=`
        ${Y}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${l((F==null?void 0:F.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${ra(F,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${ma($)}
        </article>

        ${Ye(o,$,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const $=fe(r,"Neraca"),F=(T=r.comparison)==null?void 0:T.neraca_3p,V=!!(F&&F.labels.length>0),Z=V&&a.repNeracaView==="posisi",ee=Z&&F?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${F.labels.map(X=>`<th scope="col" class="num">${l(X)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(F.rows).map(([X,M])=>`
                      <tr class="${X==="GRP-1000"||X==="GRP-2000"||X==="GRP-3000"||X==="GRP-2300"||X==="BS-TA"||X==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${l(qa(X,$,F.row_labels))}</th>
                        ${M.map(K=>`<td class="num ${K===null?"val-na":""}">${l(z(K))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:ma($);b=p?`
          ${Y}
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
          ${Ye(o,$,"Neraca")}
        `:`
        ${Y}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${Z?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${V?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${ee}
        </article>

        ${Ye(o,$,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const $=fe(r,"Proyeksi_Kas"),F=($==null?void 0:$.period_ids)??[],V=Le($,["CP-END","CP-CLOSE"])??($==null?void 0:$.rows.find(ee=>/akhir|close|end/i.test(ee.key)||/akhir/i.test(ee.label))),Z=Le($,["CP-FLR","CP-FLOOR"])??($==null?void 0:$.rows.find(ee=>/floor|flr|lantai|aman/i.test(ee.key)||/lantai|batas aman/i.test(ee.label)));b=`
        ${Y}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${jn(F,(V==null?void 0:V.series)??[],(Z==null?void 0:Z.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${ma($)}
        </article>

        ${Ye(o,$,"Proyeksi_Kas")}
      `}else{const $=fe(r,"Pajak"),F=(($==null?void 0:$.rows)??[]).filter(V=>V.key.startsWith("PAID-"));b=p?`
          ${Y}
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
          ${Ye(o,$,"Pajak")}
        `:`
        ${Y}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${ma($)}
          ${F.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${F.length} jenis pajak).</p>`:""}
        </article>

        ${Ye(o,$,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${S}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${f?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${y?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${A?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${A?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${A?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${A?"":"disabled"}>Cetak Paket 6 Bab</button>
          ${s?'<button type="button" class="btn no-print" id="btn-export-xlsx">Unduh Excel (.xlsx)</button>':""}
          ${f&&s?'<button type="button" class="btn no-print" id="btn-rep-wa-toggle">Ringkasan WA</button>':""}
        </div>
      </div>
      ${f&&y?`<p class="subline" style="margin-top:8px;">${l(y)}</p>`:""}
      ${f&&s&&a.repWaPanelOpen?`<div class="no-print" id="panel-rep-wa" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:10px;">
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

    ${C}
    ${p?`<div class="feedback-banner is-info" id="reporting-branch-scope-banner" role="status"><strong>Cakupan Cabang: Laba Rugi dan Kas.</strong> Neraca dan estimasi Pajak dikonsolidasikan pada ${l(r.parent_entity_name||"Unit Induk")}.</div>`:""}
    ${_}
    ${k}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${x}
      </div>
    </nav>

    ${b}
    ${Pn(a)}
  `,L&&pn({root:e,scopeKey:L.scopeKey,catalog:L.catalog,defaultKeys:L.defaultKeys,activeKeys:L.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(G=>{G.addEventListener("click",()=>{const Y=G.dataset.pubId||null;t.onSelectPublication(Y)})}),e.querySelectorAll("[data-rep-ch]").forEach(G=>{G.addEventListener("click",()=>{const Y=G.dataset.repCh;Y&&t.onSelectChapter(Y)})}),e.querySelectorAll("[data-neraca-view]").forEach(G=>{G.addEventListener("click",()=>{const Y=G.dataset.neracaView;Y&&t.onSelectNeracaView(Y)})}),e.querySelectorAll("[data-print-orient]").forEach(G=>{G.addEventListener("click",()=>{const Y=G.dataset.printOrient;Y&&A&&t.onSelectPrintOrientation(Y)})});const E=e.querySelector('[data-rep-ch][aria-selected="true"]');E&&typeof E.scrollIntoView=="function"&&E.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(G=>{G.addEventListener("click",()=>{t.onSelectTrendIdx(Number(G.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(G=>{G.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(G.dataset.wfIdx??0))})}),(R=e.querySelector("#btn-publish-report"))==null||R.addEventListener("click",()=>{h&&t.onPublish(h.id)}),(q=e.querySelector("#btn-print-chapter"))==null||q.addEventListener("click",()=>{A&&t.onTriggerPrint("chapter")}),(W=e.querySelector("#btn-print-all"))==null||W.addEventListener("click",()=>{A&&t.onTriggerPrint("all")}),(ie=e.querySelector("#btn-rep-wa-toggle"))==null||ie.addEventListener("click",()=>{var G;(G=t.onToggleWaPanel)==null||G.call(t)}),(ae=e.querySelector("#chk-rep-wa-approved"))==null||ae.addEventListener("change",G=>{var Y;(Y=t.onToggleWaApproved)==null||Y.call(t,G.currentTarget.checked)}),(ne=e.querySelector("#btn-rep-wa-preview"))==null||ne.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!0)}),(re=e.querySelector("#btn-rep-wa-send"))==null||re.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!1)}),(N=e.querySelector("#btn-export-xlsx"))==null||N.addEventListener("click",()=>{s&&t.onDownloadXlsx&&t.onDownloadXlsx(s.id,s.version)}),Va(e,t.onOpenDrilldown,t.onCloseDrilldown),xt(e)}const ll=[{key:"revenue",label:"Pendapatan Bersih"},{key:"ebitda",label:"EBITDA"},{key:"ebit",label:"Laba Usaha"},{key:"ocf",label:"Arus Kas Operasi"}],Wn={revenue:"GRP-4100",ebitda:"GRP-EBITDA",ebit:"GRP-EBIT",ocf:"CF-CFO"},Yt=["#141D2E","#5266EB","#3E8E7E","#8B95C9","#C27803","#64748B"],rl="#94A3B8";let Ka=null,Jt=!1;function ol(){if(Jt||typeof window>"u"||typeof window.matchMedia!="function")return;Jt=!0;const e=()=>{Ka==null||Ka()},a=window.matchMedia("(max-width: 640px)"),t=window.matchMedia("(max-width: 767px)");a.addEventListener("change",e),t.addEventListener("change",e)}function Vn(){return typeof window<"u"&&window.innerWidth<=640}function dl(){return typeof window<"u"&&window.innerWidth<=767}function ca(e,a){return e.is_elimination?rl:Yt[a%Yt.length]}function ht(e){const a=Math.abs(e),t=e<0?"-":"";return a>=1e12?`${t}${(a/1e12).toFixed(1).replace(".",",")}T`:a>=1e9?`${t}${(a/1e9).toFixed(2).replace(".",",")}M`:a>=1e6?`${t}${Math.round(a/1e6)}jt`:a>=1e3?`${t}${Math.round(a/1e3)}rb`:`${t}${Math.round(a)}`}function Ee(e,a=!1){const t=B(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":z(t,a)}function $e(e,a=!0){const t=B(e);return t===null?"n.a.":oe(t,a)}function Yn(e,a,t){return a||t>6?e.replace(" 2026","").replace(" 2025","").replace(" 2024","").replace(" 26","").replace(" 25",""):e}function cl(e){return e==="ok"?"is-ok":e==="warn"?"is-warn":e==="danger"?"is-danger":e==="blue"?"is-accent":""}function ul(e,a,t){const n=B(e.totals_idr[a])??0,s=a>0?B(e.totals_idr[a-1]):null;let r="n.a.",o="val-na";if(s!==null&&Math.abs(s)>=.005){const u=(n-s)/Math.abs(s)*100;r=oe(u,!0),o=le(u,!0,!0)}const d=e.segments.reduce((u,v)=>u+Math.abs(B(v.values_idr[a])??0),0),c=e.segments.some(u=>(B(u.values_idr[a])??0)<0),m=e.segments.map((u,v)=>{const y=B(u.values_idr[a])??0,A=c?d:n,S=Math.abs(A)>=.005?Math.round(Math.abs(y)/Math.abs(A)*100):null,x=S!==null?` (${y<0?"-":""}${S}%)`:"";return`
        <div class="trends-tap-chip">
          <div class="trends-tap-chip-name">
            <span class="trends-legend-swatch" style="background:${ca(u,v)};"></span>
            <span>${l(u.label)}</span>
          </div>
          <div class="trends-tap-chip-val tabular">
            ${l(Ee(y))}
            <span class="trends-tap-share">${l(x)}</span>
          </div>
        </div>
      `}).join(""),p=c&&t==="pct"?'<p class="trends-inline-note">Porsi dihitung terhadap total nilai absolut segmen karena terdapat angka negatif atau eliminasi.</p>':"",f=`
    <div class="trends-tap-strip" id="trends-tap-strip" aria-live="polite">
      <div class="trends-tap-head">
        <span>Periode dipilih: <strong>${l(e.period_labels[a]??e.period_id)}</strong></span>
        <span class="tabular">Total <strong>${l(Ee(n))}</strong> | <span class="${o}">${l(r)}</span> vs lalu</span>
      </div>
      <div class="trends-tap-chips">${m}</div>
      ${p}
    </div>
  `,h=e.segments.map((u,v)=>{const y=B(u.values_idr[a])??0,A=c?d:n,S=Math.abs(A)>=.005?`${y<0?"-":""}${Math.round(Math.abs(y)/Math.abs(A)*100)}%`:"n.a.";return`<span class="trends-legend-item"><i class="trends-legend-swatch" style="background:${ca(u,v)};"></i><strong>${l(u.label)}</strong> <span class="tabular">(${l(S)})</span></span>`}).join("");return{stripHtml:f,legendHtml:h}}function pl(e,a,t){var j;const n=e.period_labels.length,s=Vn(),r=s&&n>6;if(n===0)return{svgHtml:'<div class="state-box"><p>Belum ada data seri periode untuk grafik komposisi ini.</p></div>',needsSwipe:!1,hasNegGlobal:!1};const o=r?580:s?350:620,d=s?236:268,c=s?44:54,m=14,p=26,f=34,h=o-c-m,u=d-p-f;let v=0,y=0,A=!1;for(let T=0;T<n;T++){let R=0,q=0;const W=e.segments.reduce((ie,ae)=>ie+Math.abs(B(ae.values_idr[T])??0),0);for(const ie of e.segments){const ae=B(ie.values_idr[T])??0;ae<0&&(A=!0);const ne=t==="pct"?W>=.005?Math.abs(ae)/W*100:0:ae;ne>=0?R+=ne:q+=ne}R>v&&(v=R),q<y&&(y=q)}t==="pct"?(v=100,y=0):(v<=0&&y===0&&(v=100),v=v>0?v*1.15:0,y=y<0?y*1.18:0);const S=Math.max(1,v-y),x=T=>p+(v-T)/S*u,_=x(0),C=h/n,k=Math.min(s?36:48,Math.max(18,C*.56)),b=s?10.5:10,L=n>8?9:10;let E="";for(let T=0;T<=4;T++){const R=v-S*T/4,q=x(R),W=t==="pct"?`${Math.round(R)}%`:ht(R);E+=`<line x1="${c}" y1="${q.toFixed(1)}" x2="${o-m}" y2="${q.toFixed(1)}" stroke="#E4E8F2" stroke-width="1"/><text x="${c-7}" y="${(q+3.5).toFixed(1)}" font-size="${b}" fill="#5B5876" text-anchor="end">${l(W)}</text>`}E+=`<line x1="${c}" y1="${_.toFixed(1)}" x2="${o-m}" y2="${_.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;let D="";for(let T=0;T<n;T++){const R=c+C*T+C/2,q=R-k/2,W=B(e.totals_idr[T])??0,ie=e.segments.reduce((ee,X)=>ee+Math.abs(B(X.values_idr[T])??0),0);let ae=0,ne=0,re="";for(let ee=0;ee<e.segments.length;ee++){const X=e.segments[ee],M=B(X.values_idr[T])??0,K=t==="pct"?ie>=.005?Math.abs(M)/ie*100:0:M;if(Math.abs(K)<1e-4)continue;let O,te;K>=0?(te=x(ae),ae+=K,O=x(ae)):(O=x(ne),ne+=K,te=x(ne));const de=Math.max(1.5,te-O),me=ee===e.segments.length-1&&K>=0?3:0;re+=`<rect x="${q.toFixed(1)}" y="${O.toFixed(1)}" width="${k.toFixed(1)}" height="${de.toFixed(1)}" rx="${me}" fill="${ca(X,ee)}"/>`}const N=x(ae),G=t==="pct"?ie>=.005?`${Math.round(Math.abs(B((j=e.segments[0])==null?void 0:j.values_idr[T])??0)/ie*100)}%`:"n.a.":ht(W),Y=T===a,$=Yn(e.period_labels[T]??"",s,n),F=Math.max(13,N-6),V=Math.min(p-8,N-12),Z=Math.max(_,x(ne))+4;D+=`<g class="trends-bar-col" data-trends-col="${T}" role="button" tabindex="0" aria-label="Pilih periode ${l(e.period_labels[T])}, total ${l(Ee(W))}"><rect x="${(c+C*T).toFixed(1)}" y="${p-12}" width="${C.toFixed(1)}" height="${u+38}" fill="transparent"/>`+(Y?`<rect x="${(q-4).toFixed(1)}" y="${V.toFixed(1)}" width="${(k+8).toFixed(1)}" height="${Math.max(16,Z-V).toFixed(1)}" rx="8" fill="rgba(82,102,235,0.08)" stroke="rgba(82,102,235,0.34)" stroke-dasharray="3,2"/>`:"")+re+`<text x="${R.toFixed(1)}" y="${F.toFixed(1)}" font-size="${L}" font-weight="700" fill="${Y?"#5266EB":"#1C1B29"}" text-anchor="middle">${l(G)}</text><text x="${R.toFixed(1)}" y="${d-10}" font-size="${b}" font-weight="${Y?"700":"500"}" fill="${Y?"#141D2E":"#5B5876"}" text-anchor="middle">${l($)}</text></g>`}return{svgHtml:`<svg class="trends-chart-svg" id="trends-mix-svg" ${r?'style="min-width:580px;"':""} viewBox="0 0 ${o} ${d}" role="img" aria-label="Grafik komposisi ${l(e.metric_label)}">${E}${D}</svg>`,needsSwipe:r,hasNegGlobal:A}}function ml(e){const a=e.bridge,t=B(a.start_idr)??0,n=B(a.end_idr)??0,s=Wn[e.metric],r=[{label:`Awal: ${a.start_label}`,short:a.start_label,type:"base",y0:Math.min(0,t),y1:Math.max(0,t),val:t,detail:`Posisi awal ${a.start_label} pada cakupan ${e.entity_name}.`,entityId:e.entity_id,accountKey:s}];let o=t;for(const d of a.factors){const c=B(d.delta_idr)??0,m=o+c;r.push({label:d.label,short:d.label,type:c>=0?"pos":"neg",y0:Math.min(o,m),y1:Math.max(o,m),val:c,detail:d.detail||`Kontribusi ${d.label} pada jembatan pendorong.`,entityId:d.entity_id||e.entity_id,accountKey:d.drilldown_account_key||s}),o=m}return r.push({label:`Akhir: ${a.end_label}`,short:a.end_label,type:"end",y0:Math.min(0,n),y1:Math.max(0,n),val:n,detail:`Posisi akhir ${a.end_label} pada cakupan ${e.entity_name}.`,entityId:e.entity_id,accountKey:s}),r}function bl(e){const a=e.bridge;if(!a.available)return{html:`<div class="state-box trends-unavail-box" role="status"><p>${l(a.unavailable_reason||"Jembatan pendorong belum tersedia untuk cakupan dan basis pembanding ini.")}</p></div>`,nodes:[]};const t=ml(e);if(Vn()){const b=Math.max(Math.abs(B(a.start_idr)??0),Math.abs(B(a.end_idr)??0),1),L=Math.max(...a.factors.map(D=>Math.abs(B(D.delta_idr)??0)),1);return{html:`<div class="trends-mob-bridge-list">${t.map((D,P)=>{const w=D.type==="base"||D.type==="end",j=Math.max(10,Math.min(100,Math.round(Math.abs(D.val)/(w?b:L)*100))),T=D.type==="base"?"#475569":D.type==="end"?"#5266EB":D.type==="pos"?"#0F6B43":"#B42318",R=D.type==="pos"?"is-versus vs-pos":D.type==="neg"?"is-versus vs-neg":"",q=Ee(D.val,!w);return`
          <button type="button" class="trends-mob-bridge-row${D.type==="base"?" is-base":D.type==="end"?" is-end":""}" data-trends-bridge-idx="${P}">
            <div class="trends-mob-bridge-top">
              <strong>${l(D.label)}</strong>
              <span class="tabular ${R}" style="font-weight:700;">${l(q)}</span>
            </div>
            <div class="trends-mob-bridge-track">
              <div class="trends-mob-bridge-fill" style="width:${j}%; background:${T};"></div>
            </div>
            <div class="trends-mob-bridge-detail">${l(D.detail)}</div>
          </button>
        `}).join("")}</div>`,nodes:t}}const n=500,s=268,r=16,o=16,d=32,c=44,m=n-r-o,p=s-d-c,f=Math.min(0,...t.map(b=>b.y0)),h=Math.max(0,...t.map(b=>b.y1)),u=h>0?h*1.16:1,v=f<0?f*1.18:0,y=Math.max(1,u-v),A=b=>d+(u-b)/y*p,S=A(0),x=m/t.length,_=Math.min(54,Math.max(24,x*.62));let C=`<line x1="${r}" y1="${S.toFixed(1)}" x2="${n-o}" y2="${S.toFixed(1)}" stroke="#141D2E" stroke-width="1.3"/>`;return t.forEach((b,L)=>{const E=r+x*L+x/2,D=E-_/2,P=A(b.y1),w=A(b.y0),j=Math.max(4,w-P),T=b.type==="base"?"#475569":b.type==="end"?"#5266EB":b.type==="pos"?"#0F6B43":"#B42318";if(L<t.length-1){const ae=(b.type==="base",b.val>=0?b.y1:b.y0),ne=A(ae),re=r+x*(L+1)+x/2-_/2;C+=`<line x1="${(D+_).toFixed(1)}" y1="${ne.toFixed(1)}" x2="${re.toFixed(1)}" y2="${ne.toFixed(1)}" stroke="#94A3B8" stroke-dasharray="3,2" stroke-width="1"/>`}const R=b.type==="base"||b.type==="end",q=`${!R&&b.val>0?"+":""}${ht(b.val)}`,W=b.type==="pos"?"#0F6B43":b.type==="neg"?"#B42318":"#141D2E",ie=b.short.length>11?`${b.short.slice(0,10)}.`:b.short;C+=`<g class="trends-bridge-bar" data-trends-bridge-idx="${L}" role="button" tabindex="0" aria-label="${l(b.label)} ${l(Ee(b.val,!R))}"><rect x="${D.toFixed(1)}" y="${P.toFixed(1)}" width="${_.toFixed(1)}" height="${j.toFixed(1)}" rx="4" fill="${T}"/><text x="${E.toFixed(1)}" y="${Math.max(14,P-7).toFixed(1)}" font-size="10" font-weight="700" fill="${W}" text-anchor="middle">${l(q)}</text><text x="${E.toFixed(1)}" y="${s-16}" font-size="9.5" font-weight="${b.type==="end"?"700":"500"}" fill="${b.type==="end"?"#141D2E":"#5B5876"}" text-anchor="middle">${l(ie)}</text></g>`}),{html:`<svg class="trends-chart-svg" viewBox="0 0 ${n} ${s}" role="img" aria-label="Grafik jembatan pendorong kinerja">${C}</svg>`,nodes:t}}function gl(e,a){const n=dl()&&a.trendsMobSuppView==="cards",s=Math.max(0,e.period_labels.length-1);if(n){const m=e.segments.map((u,v)=>{const y=u.values_idr[s]??null,A=le(u.prior_change_pct,!0,!0),S=le(u.yoy_change_pct,!0,!0),x=le(u.span_change_pct,!0,!0);return`
          <button type="button" class="trends-mob-seg-card" data-trends-seg-idx="${v}">
            <div class="trends-mob-seg-top">
              <span class="trends-mob-seg-name">
                <span class="trends-legend-swatch" style="background:${ca(u,v)};"></span>
                <span>${l(u.label)}</span>
              </span>
              <span class="trends-mob-seg-val tabular">${l(Ee(y))}</span>
            </div>
            <div class="trends-mob-seg-metrics">
              <div class="trends-mob-seg-m">
                <small>Overhead</small>
                <strong class="tabular ${u.overhead_ratio_pct===null?"val-na":""}">${l($e(u.overhead_ratio_pct,!1))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>Periode Lalu</small>
                <strong class="tabular ${A}">${l($e(u.prior_change_pct,!0))}</strong>
              </div>
              <div class="trends-mob-seg-m">
                <small>YoY</small>
                <strong class="tabular ${S}">${l($e(u.yoy_change_pct,!0))}</strong>
              </div>
            </div>
            <div class="trends-mob-seg-foot">
              <span>${l(u.tag||e.segment_type_label)} | Tren rentang: <strong class="tabular ${x}">${l($e(u.span_change_pct,!0))}</strong></span>
              <span>Rincian</span>
            </div>
          </button>
        `}).join(""),p=e.totals_row,f=p.values_idr[s]??null,h=`
      <div class="trends-mob-seg-card is-total">
        <div class="trends-mob-seg-top">
          <span class="trends-mob-seg-name"><span>${l(p.label)}</span></span>
          <span class="trends-mob-seg-val tabular">${l(Ee(f))}</span>
        </div>
        <div class="trends-mob-seg-metrics">
          <div class="trends-mob-seg-m">
            <small>Overhead</small>
            <strong class="tabular ${p.overhead_ratio_pct===null?"val-na":""}">${l($e(p.overhead_ratio_pct,!1))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>Periode Lalu</small>
            <strong class="tabular ${le(p.prior_change_pct,!0,!0)}">${l($e(p.prior_change_pct,!0))}</strong>
          </div>
          <div class="trends-mob-seg-m">
            <small>YoY</small>
            <strong class="tabular ${le(p.yoy_change_pct,!0,!0)}">${l($e(p.yoy_change_pct,!0))}</strong>
          </div>
        </div>
        <div class="trends-mob-seg-foot">
          <span>Tren rentang: <strong class="tabular ${le(p.span_change_pct,!0,!0)}">${l($e(p.span_change_pct,!0))}</strong></span>
          <span class="tabular">Porsi 100%</span>
        </div>
      </div>
    `;return`<div class="trends-mob-seg-cards">${m}${h}</div>`}const r=e.period_labels.map((m,p)=>`<th scope="col" class="num${p===s?" col-focus":""}">${l(Yn(m,!1,e.period_labels.length))}</th>`).join(""),o=e.segments.map((m,p)=>{const f=e.period_labels.map((h,u)=>{const v=m.values_idr[u]??null;return`<td class="num${u===s?" col-focus":""}${v===null?" val-na":""}">${l(Ee(v))}</td>`}).join("");return`
        <tr class="is-clickable" data-trends-seg-idx="${p}" role="button" tabindex="0">
          <th scope="row" class="trends-sticky-col">
            <div class="trends-row-seg">
              <span class="trends-legend-swatch" style="background:${ca(m,p)};"></span>
              <span>${l(m.label)}</span>
              ${m.tag?`<span class="trends-row-tag">${l(m.tag)}</span>`:""}
            </div>
          </th>
          ${f}
          <td class="num ${m.overhead_ratio_pct===null?"val-na":""}">${l($e(m.overhead_ratio_pct,!1))}</td>
          <td class="num ${le(m.prior_change_pct,!0,!0)}">${l($e(m.prior_change_pct,!0))}</td>
          <td class="num ${le(m.yoy_change_pct,!0,!0)}">${l($e(m.yoy_change_pct,!0))}</td>
          <td class="num ${le(m.span_change_pct,!0,!0)}">${l($e(m.span_change_pct,!0))}</td>
        </tr>
      `}).join(""),d=e.totals_row,c=e.period_labels.map((m,p)=>`<td class="num${p===s?" col-focus":""}">${l(Ee(d.values_idr[p]??null))}</td>`).join("");return`
    <div class="table-scroll">
      <table class="trends-fin-table" aria-label="Suplemen kinerja per ${l(e.segment_type_label)}">
        <thead>
          <tr>
            <th scope="col" class="trends-sticky-col">${l(e.segment_type_label)}</th>
            ${r}
            <th scope="col" class="num">Overhead</th>
            <th scope="col" class="num">Periode Lalu</th>
            <th scope="col" class="num">YoY</th>
            <th scope="col" class="num">Tren Rentang</th>
          </tr>
        </thead>
        <tbody>
          ${o}
          <tr class="is-total">
            <th scope="row" class="trends-sticky-col">${l(d.label)}</th>
            ${c}
            <td class="num ${d.overhead_ratio_pct===null?"val-na":""}">${l($e(d.overhead_ratio_pct,!1))}</td>
            <td class="num ${le(d.prior_change_pct,!0,!0)}">${l($e(d.prior_change_pct,!0))}</td>
            <td class="num ${le(d.yoy_change_pct,!0,!0)}">${l($e(d.yoy_change_pct,!0))}</td>
            <td class="num ${le(d.span_change_pct,!0,!0)}">${l($e(d.span_change_pct,!0))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  `}function fl(e){const a=e.balance_3p,t=e.liquidity_ratios.map(r=>`
      <div class="trends-ratio-box">
        <div>
          <strong class="trends-ratio-title">${l(r.label)}</strong>
          <small>${l(r.subtitle)}</small>
        </div>
        <div class="trends-ratio-right">
          <strong class="tabular">${l(r.value_display)}</strong>
          <span class="badge ${cl(r.status_tone)}">${l(r.status_label)}</span>
        </div>
      </div>
    `).join(""),n=a.available?`<div class="table-scroll">
        <table class="trends-fin-table" aria-label="Neraca 3 Periode">
          <thead>
            <tr>
              <th scope="col" class="trends-sticky-col">Pos Neraca</th>
              ${a.labels.map(r=>`<th scope="col" class="num">${l(r)}</th>`).join("")}
              <th scope="col" class="num">Perubahan 3P</th>
            </tr>
          </thead>
          <tbody>
            ${a.rows.map(r=>{const o=r.values_idr.map(c=>`<td class="num ${c===null?"val-na":""}">${l(z(c))}</td>`).join(""),d=le(r.delta_3p_pct,!0,r.higher_better);return`
                  <tr class="${r.is_total?"is-total":""}">
                    <th scope="row" class="trends-sticky-col">${l(r.label)}</th>
                    ${o}
                    <td class="num ${d}">${l($e(r.delta_3p_pct,!0))}</td>
                  </tr>
                `}).join("")}
          </tbody>
        </table>
      </div>`:`<div class="state-box trends-unavail-box" role="status"><p>${l(a.unavailable_reason||"Neraca 3 periode tidak tersedia untuk cakupan laporan ini.")}</p></div>`,s=(e.analyst_tables??[]).map(r=>`
      <div class="trends-support-table-block">
        <h3 class="trends-support-title">${l(r.title)}</h3>
        ${r.rows.length===0?'<p class="subline">Belum ada data pada tabel pendukung ini.</p>':`<div class="table-scroll">
                <table class="trends-fin-table" aria-label="${l(r.title)}">
                  <thead>
                    <tr>${r.columns.map((o,d)=>`<th scope="col" class="${d>1?"num":""}">${l(o)}</th>`).join("")}</tr>
                  </thead>
                  <tbody>
                    ${r.rows.map(o=>`<tr>${o.map((d,c)=>{const m=$s(d,r.columns[c]??"",c,r.columns,o);return c===0?`<th scope="row">${l(m)}</th>`:`<td class="${c>1?"num ":""}${m==="n.a."?"val-na":""}">${l(m)}</td>`}).join("")}</tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </div>
    `).join("");return`
    <div class="trends-bs-grid">
      <div>${n}</div>
      <div class="trends-ratio-stack">${t}</div>
    </div>
    ${s?`<div class="trends-support-wrap">${s}</div>`:""}
  `}function Jn(e){const a=e.trendsDrawerMeta,t=e.trendsDrilldownData;let n='<p class="subline">Pilih segmen atau batang jembatan pendorong untuk memeriksa rincian jurnal sumber.</p>';if(e.trendsDrilldownLoading)n=He(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(t){const s=t.variance_bridge.map(o=>`
        <div class="trends-drawer-stat">
          <small>${l(o.label)}</small>
          <strong class="tabular">${l(z(o.amount_idr))}</strong>
        </div>`).join(""),r=t.lines.map(o=>`
        <tr>
          <td style="white-space:nowrap;">${l(be(o.txn_date))}</td>
          <td>
            <strong>${l(o.doc_ref)}</strong>
            <div class="subline" style="margin:2px 0 0; font-size:0.74rem;">${l(o.counterparty)} | ${l(o.description)}</div>
          </td>
          <td class="num">${l(z(o.amount_idr))}</td>
        </tr>`).join("");n=`
      <div class="trends-tieout-banner ${t.summary.reconciled?"is-ok":"is-warn"}">
        <span>${t.summary.reconciled?"Rekonsiliasi Sumber Cocok (Rp 0)":`Selisih Rekonsiliasi: ${l(z(t.summary.reconciliation_diff_idr))}`}</span>
        <span class="tabular">${l(t.account_key)}</span>
      </div>
      <div class="trends-drawer-meta">
        <div class="trends-drawer-stat"><small>Aktual Buku Besar</small><strong class="tabular">${l(z(t.summary.ledger_actual_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Anggaran</small><strong class="tabular">${l(z(t.summary.budget_idr))}</strong></div>
        <div class="trends-drawer-stat"><small>Selisih (BvA)</small><strong class="tabular ${le(t.summary.variance_idr,!0,!0)}">${l(z(t.summary.variance_idr))}</strong></div>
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
  `}function Ga(e,a){const t=document.getElementById("trends-drawer-backdrop"),n=document.getElementById("trends-audit-drawer");return!t||!n?!1:(t.classList.toggle("is-open",e.trendsDrawerOpen),t.setAttribute("aria-hidden",String(!e.trendsDrawerOpen)),n.classList.toggle("is-open",e.trendsDrawerOpen),n.setAttribute("aria-hidden",String(!e.trendsDrawerOpen)),n.innerHTML=Jn(e),Xn(n,e,a),!0)}function Xn(e,a,t){var n,s,r;(n=e.querySelector("#btn-close-trends-drawer"))==null||n.addEventListener("click",()=>t.onCloseDrilldown()),(s=e.querySelector("#btn-trends-drawer-done"))==null||s.addEventListener("click",()=>t.onCloseDrilldown()),(r=e.querySelector("#btn-trends-ask-fiannce"))==null||r.addEventListener("click",()=>{a.trendsDrawerMeta&&t.onAskFiannce(a.trendsDrawerMeta)})}function Qn(e,a,t){var b,L,E,D;if(ol(),Ka=()=>{a.activeTab==="trends"&&document.getElementById("trends-root")&&Qn(e,a,t)},a.trendsLoading&&!a.trendsData){e.innerHTML=`
      <div class="card" aria-busy="true">
        ${He(6,"Memuat data tren perubahan dan suplemen kinerja...")}
      </div>
    `;return}if(a.trendsError&&!a.trendsData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.trendsError)}</p>
        <button type="button" class="btn btn-primary" id="btn-trends-retry">Coba Muat Ulang</button>
      </div>
    `,(b=e.querySelector("#btn-trends-retry"))==null||b.addEventListener("click",()=>void t.onReloadTrends());return}const n=a.trendsData;if(!n){e.innerHTML='<div class="state-box"><p>Belum ada data tren perubahan untuk cakupan dan periode ini.</p></div>';return}const s=n.period_labels.length,r=a.trendsFocusedIdx!==null&&a.trendsFocusedIdx>=0&&a.trendsFocusedIdx<s?a.trendsFocusedIdx:Math.max(0,s-1),o=s>0?n.totals_idr[s-1]:null,d=s>0?n.period_labels[s-1]:n.period_id,c=le(n.span_change_pct??n.span_change_idr,!0,!0),m=n.span_change_idr===null&&n.span_change_pct===null?'<span class="val-na">n.a.</span>':`<span class="tabular ${c}">${l(Ee(n.span_change_idr,!0))} (${l($e(n.span_change_pct,!0))})</span>`,p=pl(n,r,a.trendsMixMode),f=ul(n,r,a.trendsMixMode),h=bl(n),u=le(n.bridge.net_delta_idr,!0,!0),v=n.bridge.available?`Selisih Bersih: ${Ee(n.bridge.net_delta_idr,!0)}`:"Basis belum tersedia",y={span:`Jembatan Pendorong (${n.bridge.start_label} ke ${n.bridge.end_label})`,mom:`Jembatan Periode Terakhir (${n.bridge.start_label} ke ${n.bridge.end_label})`,budget:`Jembatan Deviasi vs Anggaran (${n.bridge.end_label})`},A=a.trendsSuppTab==="segments"?gl(n,a):fl(n);e.innerHTML=`
    <div id="trends-root" class="trends-root ${a.trendsLoading?"is-refreshing":""}">
      ${a.trendsError?`<div class="feedback-banner is-error" role="alert"><span>${l(a.trendsError)}</span><button type="button" class="btn" id="btn-trends-retry">Muat Ulang</button></div>`:""}

      <div class="trends-toolbar" aria-label="Pemilih pos tren utama">
        <div class="trends-toolbar-left">
          <span class="trends-toolbar-label" id="lbl-trends-metric">Pos Tren Utama</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-trends-metric">
            ${ll.map(P=>`<button type="button" class="seg-btn" data-trends-metric="${P.key}" aria-pressed="${a.trendsMetric===P.key}">${l(P.label)}</button>`).join("")}
          </div>
        </div>
        <div class="trends-toolbar-right">
          <div class="trends-delta-pill">
            <span>${l(d)}: <strong class="tabular">${l(Ee(o))}</strong></span>
            <span>Rentang: ${m}</span>
          </div>
          <button
            type="button"
            class="btn btn-soft"
            id="btn-trends-export"
            ${a.trendsExporting?'disabled aria-busy="true"':""}
          >${a.trendsExporting?"Mengekspor...":"Ekspor Suplemen (.xlsx)"}</button>
        </div>
      </div>

      <div class="trends-grid">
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
            ${p.needsSwipe?`<div class="trends-swipe-cue">Geser grafik ke samping untuk melihat seluruh ${s} periode.</div>`:""}
            <div class="trends-chart-scroll-x">
              ${p.svgHtml}
            </div>
          </div>

          ${f.stripHtml}
          <div class="trends-chart-legend">${f.legendHtml}</div>
        </article>

        <article class="card">
          <div class="card-head">
            <div>
              <h2>${l(y[a.trendsBridgeMode])}</h2>
              <p class="subline">Maksimal 5 faktor material utama; selisih kecil dikelompokkan ke Lainnya.</p>
            </div>
            <div class="seg-group" role="group" aria-label="Basis pembanding jembatan">
              <button type="button" class="seg-btn" data-trends-bridge="span" aria-pressed="${a.trendsBridgeMode==="span"}">Rentang</button>
              <button type="button" class="seg-btn" data-trends-bridge="mom" aria-pressed="${a.trendsBridgeMode==="mom"}">MoM</button>
              <button type="button" class="seg-btn" data-trends-bridge="budget" aria-pressed="${a.trendsBridgeMode==="budget"}">vs Anggaran</button>
            </div>
          </div>

          <div class="trends-bridge-slot">${h.html}</div>

          <div class="trends-bridge-hint">
            <span>Klik batang atau baris faktor untuk membuka laci audit jurnal sumber.</span>
            <span class="badge ${n.bridge.available?u.includes("pos")?"is-ok":u.includes("neg")?"is-danger":"":""}">
              <span class="tabular">${l(v)}</span>
            </span>
          </div>
        </article>
      </div>

      <article class="card">
        <div class="card-head">
          <div class="seg-group" role="tablist" aria-label="Tab suplemen kinerja dan neraca">
            <button type="button" role="tab" class="seg-btn" data-trends-supp="segments" aria-selected="${a.trendsSuppTab==="segments"}">Suplemen Segmen</button>
            <button type="button" role="tab" class="seg-btn" data-trends-supp="balance3p" aria-selected="${a.trendsSuppTab==="balance3p"}">Neraca 3 Periode</button>
          </div>
          ${a.trendsSuppTab==="segments"?`<div class="trends-mob-view-switch seg-group" role="group" aria-label="Tampilan suplemen ponsel">
                  <button type="button" class="seg-btn" data-trends-mob-view="cards" aria-pressed="${a.trendsMobSuppView==="cards"}">Kartu Ringkas</button>
                  <button type="button" class="seg-btn" data-trends-mob-view="table" aria-pressed="${a.trendsMobSuppView==="table"}">Tabel Penuh</button>
                </div>`:""}
        </div>
        ${A}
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
        ${Jn(a)}
      </aside>
    </div>
  `,(L=e.querySelector("#btn-trends-retry"))==null||L.addEventListener("click",()=>void t.onReloadTrends()),(E=e.querySelector("#btn-trends-export"))==null||E.addEventListener("click",()=>void t.onExportXlsx()),e.querySelectorAll("[data-trends-metric]").forEach(P=>{P.addEventListener("click",()=>{const w=P.dataset.trendsMetric;w&&w!==a.trendsMetric&&t.onSelectMetric(w)})}),e.querySelectorAll("[data-trends-mix]").forEach(P=>{P.addEventListener("click",()=>{const w=P.dataset.trendsMix;w&&t.onSelectMixMode(w)})}),e.querySelectorAll("[data-trends-bridge]").forEach(P=>{P.addEventListener("click",()=>{const w=P.dataset.trendsBridge;w&&w!==a.trendsBridgeMode&&t.onSelectBridgeMode(w)})}),e.querySelectorAll("[data-trends-supp]").forEach(P=>{P.addEventListener("click",()=>{const w=P.dataset.trendsSupp;w&&t.onSelectSuppTab(w)})}),e.querySelectorAll("[data-trends-mob-view]").forEach(P=>{P.addEventListener("click",()=>{const w=P.dataset.trendsMobView;w&&t.onSelectMobSuppView(w)})});const S=e.querySelector("#trends-mix-svg"),x=e.querySelector("#trends-mix-tooltip"),_=e.querySelector("#trends-mix-stage"),C=typeof window<"u"&&window.matchMedia("(hover: hover)").matches;S==null||S.querySelectorAll("[data-trends-col]").forEach(P=>{const w=Number(P.dataset.trendsCol??0);C&&x&&_&&(P.addEventListener("mouseenter",()=>{S.classList.add("has-hover"),P.classList.add("is-hovered");const T=B(n.totals_idr[w])??0,R=w>0?B(n.totals_idr[w-1]):null,q=n.segments.reduce((Y,$)=>Y+Math.abs(B($.values_idr[w])??0),0);let W="n.a.",ie="#9CB4E8";if(R!==null&&Math.abs(R)>=.005){const Y=(T-R)/Math.abs(R)*100;W=oe(Y,!0),ie=Y>.004?"#86EFAC":Y<-.004?"#FCA5A5":"#9CB4E8"}const ae=n.segments.map((Y,$)=>{const F=B(Y.values_idr[w])??0,V=q>=.005?`${(Math.abs(F)/q*100).toFixed(1).replace(".",",")}%`:"n.a.";return`
              <div class="trends-tt-row">
                <span><i class="trends-tt-dot" style="background:${ca(Y,$)};"></i>${l(Y.label)}</span>
                <strong class="tabular">${l(Ee(F))} (${l(V)})</strong>
              </div>
            `}).join("");x.innerHTML=`<div class="trends-tt-title"><span>${l(n.period_labels[w]??"")}</span><span class="tabular">${l(Ee(T))}</span></div>`+ae+`<div class="trends-tt-foot"><span>vs Periode Lalu</span><strong style="color:${ie};">${l(W)}</strong></div>`;const ne=_.getBoundingClientRect(),re=P.getBoundingClientRect(),N=re.left-ne.left+re.width/2-115,G=Math.max(8,Math.min(Math.max(8,ne.width-240),N));x.style.left=`${G}px`,x.style.top="10px",x.classList.add("is-visible"),x.setAttribute("aria-hidden","false")}),P.addEventListener("mouseleave",()=>{S.classList.remove("has-hover"),P.classList.remove("is-hovered"),x.classList.remove("is-visible"),x.setAttribute("aria-hidden","true")}));const j=()=>t.onSelectFocusedIdx(w);P.addEventListener("click",j),P.addEventListener("keydown",T=>{(T.key==="Enter"||T.key===" ")&&(T.preventDefault(),j())})}),e.querySelectorAll("[data-trends-bridge-idx]").forEach(P=>{const w=()=>{const j=Number(P.dataset.trendsBridgeIdx??0),T=h.nodes[j];T&&t.onOpenDrilldown({title:`Faktor Pendorong: ${T.label}`,subtitle:`${n.metric_label} | ${n.entity_name}`,amount:String(T.val),detail:T.detail,entityId:T.entityId,accountKey:T.accountKey})};P.addEventListener("click",w),P.addEventListener("keydown",j=>{(j.key==="Enter"||j.key===" ")&&(j.preventDefault(),w())})}),e.querySelectorAll("[data-trends-seg-idx]").forEach(P=>{const w=()=>{const j=Number(P.dataset.trendsSegIdx??0),T=n.segments[j];if(!T)return;const R=T.values_idr[Math.max(0,s-1)]??null;t.onOpenDrilldown({title:T.label,subtitle:`${n.segment_type_label} | ${n.metric_label} | ${d}`,amount:R,detail:T.is_elimination?"Baris eliminasi transaksi antarunit untuk menjaga konsolidasi grup seimbang Rp 0.":`Rincian sumber jurnal ${T.label} untuk pos ${n.metric_label} periode ${d}.`,entityId:T.entity_id||n.entity_id,accountKey:T.drilldown_account_key||Wn[n.metric]})};P.addEventListener("click",w),P.addEventListener("keydown",j=>{(j.key==="Enter"||j.key===" ")&&(j.preventDefault(),w())})}),(D=e.querySelector("#trends-drawer-backdrop"))==null||D.addEventListener("click",()=>t.onCloseDrilldown());const k=e.querySelector("#trends-audit-drawer");k&&Xn(k,a,t)}const Ya=document.getElementById("app"),i=mn();let Aa=0,Pa=0,La=0,la=0,Ta=0,Ca=0,Ma=0,Da=0,Ra=0,Ba=0,ha=null,ka=null,oa=null,Me=null;function Zn(){ka!==null&&(window.clearTimeout(ka),ka=null)}function Xt(){try{return new Intl.DateTimeFormat("id-ID",{hour:"2-digit",minute:"2-digit"}).format(new Date)}catch{return""}}function I(e,a){i.feedback={tone:e,text:a}}function kt(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function ei(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function vl(e){const a=document.getElementById("print-report");if(!a)return;ei();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const s=e==="landscape"?193:280,r=s*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(o=>{const d=o.querySelector(".print-chapter-fit");if(!d)return;const c=Math.max(d.scrollHeight,d.getBoundingClientRect().height);if(c>r&&c>0){const m=Math.max(.48,Math.min(1,(r-2)/c));d.style.transform=`scale(${m.toFixed(4)})`,d.style.transformOrigin="top left",d.style.width=`${(100/m).toFixed(3)}%`,o.style.height=`${s}mm`,o.style.overflow="hidden",o.dataset.printScale=m.toFixed(4)}else o.style.maxHeight=`${s}mm`,o.style.overflow="hidden",o.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function Qt(e,a){a?i.kpiSlots[e]=a:delete i.kpiSlots[e],gi(i.kpiSlots)}function ai(){Zn(),ga(null),xe();const e=i.demoStatus,a=i.onboardingStatus;Object.assign(i,mn()),i.demoStatus=e,i.onboardingStatus=a,oa=null;const t=document.getElementById("print-report");t&&(t.innerHTML="")}function J(e){return e instanceof We&&e.status===401?(ai(),I("error",e.detail),g(),!0):!1}function Ia(){const e=Ne(i);if(!e)return;const a=Wa();a.includes(i.cycle)||(i.cycle=a[0]),e.periods.length>0&&(i.period=Ua(i.period,i.cycle,e.periods))}async function Ue(){var a;if(!i.session||!i.companyId||!i.entityId)return;const e=++Aa;i.monLoading=!0,i.monError=null,g();try{const[t,n,s,r,o]=await Promise.all([U.getMonitoringOverview(i.companyId,i.entityId,{start_date:i.monStartDate,end_date:i.monEndDate}),U.getMonitoringPayables(i.companyId,i.entityId,{status:i.monStatusFilter,search:i.monSearch||void 0}),U.getMonitoringInvoiceDrafts(i.companyId,i.entityId,"all").catch(()=>null),U.getMonitoringAr(i.companyId,i.entityId).catch(()=>null),U.getBankRecon(i.companyId,i.entityId).catch(()=>null)]);if(e!==Aa)return;i.monOverview=t,i.monPayables=n,i.monInvoiceDrafts=s,i.monArAging=r,i.monBankRecon=o;const d=i.monChartMode==="monthly"?((a=t.monthly_series)==null?void 0:a.length)??0:i.monChartMode==="daily"?t.daily_series.length:t.weekly_series.length;i.monChartIdx=Math.max(0,d-1),n.invoices.length>0&&!n.invoices.some(c=>c.invoice_id===i.monSelectedInvoiceId)&&(i.monSelectedInvoiceId=n.invoices[0].invoice_id)}catch(t){if(e!==Aa||J(t))return;i.monError=t instanceof Error?t.message:"Gagal memuat data pemantauan kas."}finally{e===Aa&&(i.monLoading=!1,g())}}const yl=24,De=new Map;function ua(){return`${i.companyId}::${i.entityId}::${i.cycle}::${i.period}`}function xe(){De.clear()}function Zt(e,a){for(De.has(e)&&De.delete(e),De.set(e,a);De.size>yl;){const t=De.keys().next().value;if(t===void 0)break;De.delete(t)}}function en(e,a){var r,o,d;i.closeChecklist=a,i.workspace=e,ha=ua(),i.draft=vi(e.draft),i.draftDirty=!1,i.conflict409=null,i.simResult=null,i.simError=null,i.lastRun=null,i.repSelectedPubId=null,i.repPublication=null,i.repPubError=null;const t=((o=(r=e.report.comparison)==null?void 0:r.trend_series)==null?void 0:o.labels.length)??0;i.repTrendIdx=Math.max(0,t-1);const n=e.report.sections.some(c=>c.key==="Ringkasan_Grup");i.analystSubTab==="Ringkasan_Grup"&&!n&&(i.analystSubTab="Laba_Rugi");const s=e.report.sections.find(c=>c.key===i.analystSubTab)??e.report.sections[0];i.selectedRowKey=((d=s==null?void 0:s.rows[0])==null?void 0:d.key)??null}async function ti(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=ua(),a=De.get(e);if(!i.closeChecklist)if(a!=null&&a.closeChecklist)i.closeChecklist=a.closeChecklist,g();else{const t=la;U.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).then(n=>{if(t!==la||ua()!==e)return;i.closeChecklist=n;const s=De.get(e);s&&(s.closeChecklist=n),i.activeTab==="analyst"&&g()}).catch(()=>{})}sa()}function At(){return i.workspace&&ha===ua()?Promise.resolve():je(!0,!1)}async function je(e=!1,a=!1){if(!i.session||!i.companyId||!i.entityId)return;i.draftDirty&&!e&&I("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const t=ua(),n=++la;if(!a){const r=De.get(t);if(r){i.workLoading=!1,i.workError=null,en(r.workspace,r.closeChecklist),Zt(t,r),g(),i.activeTab==="analyst"&&ti();return}}i.workLoading=!0,i.workError=null,g();const s=i.activeTab==="analyst";try{const[r,o]=await Promise.all([U.getWorkspace(i.companyId,i.entityId,i.cycle,i.period),s?U.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).catch(()=>null):Promise.resolve(null)]);if(n!==la)return;Zt(t,{workspace:r,closeChecklist:o}),en(r,o)}catch(r){if(n!==la||J(r))return;i.workError=r instanceof Error?r.message:"Gagal memuat kertas kerja analis."}finally{n===la&&(i.workLoading=!1,g())}}async function an(e){var t,n;const a=++Ta;if(i.repSelectedPubId=e,i.repPubError=null,!e){i.repPublication=null,i.repPubLoading=!1,g();return}i.repPubLoading=!0,g();try{const s=await U.getPublication(i.companyId,i.entityId,i.cycle,i.period,e);if(a!==Ta)return;i.repPublication=s;const r=((n=(t=s.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;i.repTrendIdx=Math.max(0,r-1)}catch(s){if(a!==Ta||J(s))return;i.repPubError=s instanceof Error?s.message:"Gagal memuat edisi terbitan."}finally{a===Ta&&(i.repPubLoading=!1,g())}}function ni(e,a,t){const n=e;n[a]=t}function tn(e,a){if(!i.planData)return;const t=i.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?i.planData.scenarios[t]=e:i.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(i.planData.scenario_comparison=a)}function hl(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function nn(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function Oa(){var o,d,c;const e=((o=i.planData)==null?void 0:o.scenarios.find(m=>m.scenario_key===i.planScenarioKey))??((d=i.planData)==null?void 0:d.scenarios[0]);if(!e){i.planDraftDrivers={},i.planDraftMethod=nn(i.planMode),i.planDraftMethodConfig=null,i.planDraftOverrides={},i.planDirty=!1;return}const a=qn(e,{},(c=i.planData)==null?void 0:c.scored_drivers),t={...e.drivers};for(const m of a)ni(t,m.key,m.value);i.planDraftDrivers=t;const n=hl(e.method_config);i.planDraftMethodConfig=n;const s=e.active_method??(i.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;i.planDraftMethod=nn(i.planMode,s);const r={};for(const[m,p]of Object.entries(e.overrides??{}))r[m]={...p};i.planDraftOverrides=r,i.planDirty=!1}function kl(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=B(i.planDraftDrivers.revenue_growth_pct)??0,n=B(i.planDraftDrivers.cogs_ratio_pct)??40,s=B(i.planDraftDrivers.opex_change_pct)??2,r=Math.round(B(i.planDraftDrivers.working_capital_days)??-6),o={},d=o,c=e.drivers;for(const[p,f]of Object.entries(c))f!==void 0&&(d[p]=f);if(a)o.revenue_growth_pct=t.toFixed(2),o.cogs_ratio_pct=n.toFixed(2),o.opex_change_pct=s.toFixed(2),o.working_capital_days=String(r),"volume_growth_pct"in c&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(o.fixed_cost_growth_pct=s.toFixed(2));else if("volume_growth_pct"in d&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(o.fixed_cost_growth_pct=s.toFixed(2)),"ar_days"in d&&"ap_days"in d){const p=Math.max(0,Math.round(B(o.ap_days)??24)),f=Math.max(0,Math.min(180,p+r));o.ar_days=String(f)}const m={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,method:i.planDraftMethod,drivers:o,overrides:i.planDraftOverrides};if(i.planDraftMethodConfig){const p={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(f=>({key:f.key,label:f.label,coa_code:f.coa_code,monthly_idr:f.monthly_idr,justification:f.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}};m.method_config=p}return a&&(m.plan_mode=i.planMode,m.cadence=i.planCadence),m}async function Ie(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Pa;i.planLoading=!0,i.planError=null,g();try{const a=await U.getPlanning(i.companyId,i.entityId,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:void 0,plan_mode:i.planMode,cadence:i.planCadence});if(e!==Pa)return;if(i.planData=a,a.fiscal_year&&(i.planFiscalYear=a.fiscal_year),i.planMode==="forecast"&&a.cutoff_period&&(i.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===i.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(i.planScenarioKey=t)}Oa()}catch(a){if(e!==Pa||J(a))return;i.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===Pa&&(i.planLoading=!1,g())}}async function qe(){if(!i.session||!i.companyId||!i.entityId)return;const e=++La;i.planSourceLoading=!0,g();try{const a=await U.getSources(i.companyId,i.entityId);if(e!==La)return;i.planSourceData=a}catch(a){if(e!==La||J(a))return;I("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===La&&(i.planSourceLoading=!1,g())}}async function $l(){const[e,a]=await Promise.all([U.getDemoStatus().catch(()=>({demo_enabled:!1,roles:[]})),U.getOnboardingStatus().catch(()=>null)]);i.demoStatus=e,a&&(i.onboardingStatus=a),i.session||g()}async function Ge(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Ca;i.notifLoading=!0,i.notifDrawerOpen&&g();try{const a=await U.getNotifications(i.companyId,i.entityId,{status:i.notifStatusFilter,category:i.notifCategoryFilter});if(e!==Ca)return;i.notifUnreadCount=a.unread_count,i.notifItems=a.items}catch(a){if(e!==Ca||J(a))return}finally{e===Ca&&(i.notifLoading=!1,g())}}async function Xe(){if(!i.session)return;const e=++Ma;i.approvalsLoading=!0,i.notifDrawerOpen&&i.pendingApprovals.length===0&&g();try{const a=await U.listPendingApprovals({entity_id:"",status:"pending",limit:50});if(e!==Ma)return;i.pendingApprovals=Array.isArray(a.items)?a.items:[]}catch(a){if(e!==Ma||J(a))return}finally{e===Ma&&(i.approvalsLoading=!1,g())}}async function _l(e,a,t){if(!(!i.session||i.session.is_demo||i.approvalBusyCode)){i.approvalBusyCode=e,g();try{const n=t?{decision:a,note:t}:{decision:a},s=await U.decideApprovalTicket(e,n);I(a==="approve"?"ok":"info",s.message||`Tiket ${e} berhasil ${a==="approve"?"disetujui":"ditolak"}.`),xe(),await Xe(),i.workspace&&await je(!0,!0)}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:`Gagal memproses keputusan untuk tiket ${e}.`)}finally{i.approvalBusyCode=null,g()}}}async function it(e){const a=e||i.adminAlertEntityId||i.entityId||i.companyId;if(!(!i.session||!i.companyId||!a)){i.adminAlertEntityId=a,i.alertRulesLoading=!0,g();try{const t=await U.getAlertRules(i.companyId,a);i.alertRulesCanEdit=t.can_edit,i.alertRulesIsCustomized=!!t.is_customized,i.alertRules=t.rules,i.waBinding=t.wa_binding}catch(t){if(J(t))return}finally{i.alertRulesLoading=!1,g()}}}async function sa(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=++Da,a=i.companyId,t=i.entityId,n=/^\d{4}-\d{2}$/.test(i.period)?i.period:void 0;i.entityNotesLoading=!0,i.entityNotesError=null,i.activeTab==="analyst"&&Oe(i,_e)||g();try{const s=await U.listEntityContextNotes(a,t,{period_id:n,include_inactive:!1});if(e!==Da||i.companyId!==a||i.entityId!==t)return;i.entityContextNotes=s.notes}catch(s){if(e!==Da||J(s))return;i.entityNotesError=s instanceof Error?s.message:"Gagal memuat catatan konteks unit."}finally{e===Da&&(i.entityNotesLoading=!1,i.activeTab==="analyst"&&Oe(i,_e)||g())}}async function na(){var e;if((e=i.session)!=null&&e.is_admin){i.adminContextLoading=!0,i.adminContextError=null,g();try{const a=await U.listAdminContext({include_inactive:!0});i.adminContextEntries=a.entries}catch(a){if(J(a))return;i.adminContextError=a instanceof Error?a.message:"Gagal memuat entri konteks perusahaan."}finally{i.adminContextLoading=!1,g()}}}async function st(){var e;if((e=i.session)!=null&&e.is_admin){i.adminTracesLoading=!0,i.adminTracesError=null,g();try{i.adminLlmTraces=await U.listAdminLlmTraces(50),i.adminExpandedTraceId=null}catch(a){if(J(a))return;i.adminTracesError=a instanceof Error?a.message:"Gagal memuat kuota dan jejak LLM."}finally{i.adminTracesLoading=!1,g()}}}async function ba(){var e;if((e=i.session)!=null&&e.is_admin){i.adminKnowledgeLoading=!0,i.adminSemanticLoading=!0,i.adminKnowledgeError=null,i.adminSemanticError=null,g();try{const[a,t]=await Promise.all([U.listKnowledgeDocs().catch(n=>(J(n)||(i.adminKnowledgeError=n instanceof Error?n.message:"Gagal memuat dokumen pengetahuan perusahaan."),null)),U.listSemanticMetrics().catch(n=>(J(n)||(i.adminSemanticError=n instanceof Error?n.message:"Gagal memuat kamus metrik resmi."),null))]);a&&(i.adminKnowledgeDocs=Array.isArray(a.items)?a.items:[]),t&&(i.adminSemanticVersion=t.version??"",i.adminSemanticMetrics=Array.isArray(t.metrics)?t.metrics:[])}finally{i.adminKnowledgeLoading=!1,i.adminSemanticLoading=!1,g()}}}async function ia(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLlmProfilesLoading=!0,g();try{const[a,t]=await Promise.all([U.getAdminLlmProfiles(),U.getAdminLlmConfig().catch(()=>null)]);i.adminLlmProfiles=a.profiles,i.adminLlmChain=a.chain,t&&(i.adminLlmConfig=t)}catch(a){if(J(a))return;I("error",a instanceof Error?a.message:"Gagal memuat profil penyedia LLM.")}finally{i.adminLlmProfilesLoading=!1,g()}}}async function Fa(){var e;if((e=i.session)!=null&&e.is_admin){i.adminSchedulerLoading=!0,g();try{i.adminScheduler=await U.getAdminScheduler()}catch(a){if(J(a))return;I("error",a instanceof Error?a.message:"Gagal memuat status penjadwal WIB.")}finally{i.adminSchedulerLoading=!1,g()}}}async function lt(){var e;if((e=i.session)!=null&&e.is_admin){i.adminBotStatusLoading=!0,g();try{i.adminBotStatus=await U.getAdminBotStatus()}catch(a){if(J(a))return;I("error",a instanceof Error?a.message:"Gagal memeriksa status gateway WhatsApp.")}finally{i.adminBotStatusLoading=!1,g()}}}async function Qe(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLoading=!0,g();try{const[a,t,n,s,r,o]=await Promise.all([U.getAdminUsers(),U.getAdminEntities(),U.getAdminLlmProfiles().catch(()=>null),U.getAdminLlmConfig().catch(()=>null),U.getAdminScheduler().catch(()=>null),U.getAdminBotStatus().catch(()=>null)]);i.adminUsers=a.users,i.adminEntities=t.entities,n&&(i.adminLlmProfiles=n.profiles,i.adminLlmChain=n.chain),s&&(i.adminLlmConfig=s),r&&(i.adminScheduler=r),o&&(i.adminBotStatus=o)}catch(a){if(J(a))return;I("error",a instanceof Error?a.message:"Gagal memuat data Admin.")}finally{i.adminLoading=!1,g()}}}async function ze(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Ra;i.trendsLoading=!0,i.trendsError=null,g();try{const a=await U.getTrendsEarningsSupplement({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period||void 0,range_months:i.trendsRange,metric:i.trendsMetric,bridge_mode:i.trendsBridgeMode});if(e!==Ra)return;i.trendsData=a;const t=a.period_labels.length;t>0&&(i.trendsFocusedIdx===null||i.trendsFocusedIdx>=t)&&(i.trendsFocusedIdx=t-1)}catch(a){if(e!==Ra||J(a))return;i.trendsError=a instanceof Error?a.message:"Gagal memuat data tren perubahan kinerja."}finally{e===Ra&&(i.trendsLoading=!1,g())}}async function wl(e){var t;const a=++Ba;i.trendsDrawerMeta=e,i.trendsDrawerOpen=!0,i.trendsDrilldownLoading=!0,i.trendsDrilldownData=null,Ga(i,pa)||g(),(t=document.getElementById("btn-close-trends-drawer"))==null||t.focus();try{const n=await U.getAccountDrilldown(i.companyId,e.entityId||i.entityId,i.cycle,i.period,e.accountKey);if(a!==Ba)return;i.trendsDrilldownData=n}catch(n){if(a!==Ba||J(n))return;I("error",n instanceof Error?n.message:"Gagal memuat rincian jurnal sumber.")}finally{a===Ba&&(i.trendsDrilldownLoading=!1,Ga(i,pa)||g())}}async function Sl(){if(!(!i.session||!i.companyId||!i.entityId||i.trendsExporting)){i.trendsExporting=!0,g();try{const e=`veriFAT_Tren_${i.entityId}_${i.period}_${i.trendsMetric}.xlsx`;await U.downloadTrendsSupplementXlsx({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period||void 0,range_months:i.trendsRange,metric:i.trendsMetric,bridge_mode:i.trendsBridgeMode},e),I("ok",`Berkas Excel (${e}) berhasil diunduh.`)}catch(e){if(J(e))return;I("error",e instanceof Error?e.message:"Gagal mengekspor suplemen tren perubahan.")}finally{i.trendsExporting=!1,g()}}}async function ja(){i.activeTab==="monitoring"?await Ue():i.activeTab==="planning"?i.planSubView==="whatif"?await At():await Promise.all([Ie(),qe()]):i.activeTab==="trends"?await ze():i.activeTab==="admin"?await Qe():await je(!0)}function sn(){i.draftDirty||(i.draftDirty=!0,Ya.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function ii(){var a;const e=i.monSelectedInvoiceId;if(e){const t=Ya.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function si(){var a;const e=i.selectedRowKey;if(e){const t=Ya.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function rt(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function ya(){const e=Ne(i);if(!e){i.assistantCycle=i.cycle,i.assistantPeriod=i.period;return}const a=Wa();i.assistantCycle=a.includes(i.cycle)?i.cycle:a[0],i.assistantPeriod=e.periods.length>0?Ua(i.period,i.assistantCycle,e.periods):i.period}const Fe={async onLogin(e,a){i.feedback=null;try{const t=await U.login({username:e,password:a});i.session=t.session;const n=t.session.scopes[0];if(!n){I("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),g();return}i.companyId=n.company_id,i.entityId=n.entity_id,Ia(),ya(),i.activeTab="monitoring",oa=null,I("ok",`Selamat datang, ${t.session.full_name}.`),g(),Ge(),Xe(),await ja()}catch(t){I("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),g()}},async onDemoLogin(e){i.feedback=null;try{const a=await U.demoLogin(e);i.session=a.session;const t=a.session.scopes[0];if(!t){I("warn","Akun demo belum memiliki cakupan entitas."),g();return}i.companyId=t.company_id,i.entityId=t.entity_id,Ia(),ya(),i.activeTab="monitoring",oa=null,I("info",`Masuk dalam Mode Demo (Baca Saja): ${a.session.full_name}.`),g(),Ge(),Xe(),await ja()}catch(a){I("error",a instanceof Error?a.message:"Gagal masuk ke mode demo."),g()}},async onBootstrapOnboarding(e){var a;i.feedback=null,i.onboardingSubmitting=!0,g();try{const t=await U.bootstrapOnboarding(e);i.session=t.session,i.onboardingStatus={initialized:!0,demo_enabled:!!((a=i.demoStatus)!=null&&a.demo_enabled),has_admin_user:!0,company_id:t.session.company_id,company_name:e.company_name};const n=t.session.scopes[0];n&&(i.companyId=n.company_id,i.entityId=n.entity_id,Ia(),ya()),i.activeTab="monitoring",oa=null,I("ok",`Perusahaan ${e.company_name} berhasil diinisialisasi. Selamat datang, ${t.session.full_name}.`),g(),Ge(),Xe(),await ja()}catch(t){I("error",t instanceof Error?t.message:"Gagal melakukan aktivasi perusahaan baru."),g()}finally{i.onboardingSubmitting=!1}},async onLogout(){try{await U.logout()}catch{}ai(),I("info","Anda telah keluar dari sesi veriFAT Web."),g()},onSelectTab(e){i.activeTab=e,i.unitPopoverOpen=!1,i.analystDropdownOpen=!1,i.mobileAnalystSheetOpen=!1,i.mobileSheetOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.trendsDrawerOpen=!1,i.planCommitModalOpen=!1,i.feedback=null,g(),e==="monitoring"&&!i.monOverview?Ue():e==="planning"?i.planSubView==="whatif"?At():(i.planData||Ie(),i.planSourceData||qe()):e==="trends"?i.trendsData||ze():e==="admin"?Qe():(e==="analyst"||e==="reporting")&&(i.workspace?e==="analyst"&&ti():je(!0,!1))},onSelectEntity(e,a){i.companyId=e,i.entityId=a,i.unitPopoverOpen=!1,i.analystDropdownOpen=!1,i.mobileAnalystSheetOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.trendsDrawerOpen=!1,i.planCommitModalOpen=!1,Ia(),ya(),i.monOverview=null,i.monPayables=null,i.trendsData=null,i.trendsError=null,i.trendsFocusedIdx=null,i.trendsDrilldownData=null,i.trendsDrawerMeta=null,i.planData=null,i.planSourceData=null,i.planUploadPreview=null,i.planErpResult=null,i.planDirty=!1,i.workspace=null,ha=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.notifItems=[],i.alertRules=[],i.entityContextNotes=[],i.entityNoteEditingId=null,i.entityNotesError=null,i.assistantError=null,i.feedback=null,g(),Ce(i,{scrollBottom:!1}),Ge(),Xe(),ja()},onSelectCycle(e){i.cycle=e,i.unitPopoverOpen=!1,i.analystDrawerOpen=!1;const a=Ne(i);a&&a.periods.length>0&&(i.period=Ua(i.period,e,a.periods)),i.workspace=null,ha=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.trendsData=null,i.trendsFocusedIdx=null,i.trendsDrawerOpen=!1,g(),i.activeTab==="trends"?ze():(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&je(!0)},onSelectPeriod(e){i.period=e,i.analystDrawerOpen=!1,i.workspace=null,ha=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.entityNoteEditingId=null,i.trendsData=null,i.trendsFocusedIdx=null,i.trendsDrawerOpen=!1,g(),i.activeTab==="trends"?ze():(i.activeTab==="analyst"||i.activeTab==="reporting"||i.activeTab==="planning"&&i.planSubView==="whatif")&&je(!0)},onSelectTrendsRange(e){i.trendsRange!==e&&(i.trendsRange=e,i.trendsFocusedIdx=null,ze())},onToggleUnitPopover(e){var a;i.unitPopoverOpen=e,e&&(i.analystDropdownOpen=!1,mt(!1)),pt(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleAnalystDropdown(e){var a;i.analystDropdownOpen=e,e&&(i.unitPopoverOpen=!1,pt(!1)),mt(e),e||(a=document.getElementById("btn-analyst-dropdown"))==null||a.focus()},onToggleMobileSheet(e){var a,t;i.mobileSheetOpen=e,e&&(i.mobileAnalystSheetOpen=!1,Kt(!1)),Ot(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()},onToggleMobileAnalystSheet(e){var a,t;i.mobileAnalystSheetOpen=e,e&&(i.mobileSheetOpen=!1,Ot(!1)),Kt(e),e?(a=document.getElementById("btn-close-analyst-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-analyst"))==null||t.focus()},onToggleNotifDrawer(e){var a,t;i.notifDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1),jt(e),e?(Ge(),Xe(),(a=document.getElementById("btn-close-notif"))==null||a.focus()):(t=document.getElementById("btn-notif-bell"))==null||t.focus()},onToggleAssistant(e){var a;if(Zn(),e){i.assistantClosing=!1,i.assistantOpen=!0,i.unitPopoverOpen=!1,i.mobileSheetOpen=!1,i.notifDrawerOpen=!1,jt(!1),Ce(i,{forceScrollBottom:!0})||g(),window.setTimeout(()=>{const t=document.getElementById("assistant-input");t&&!t.disabled&&t.focus()},40);return}i.assistantOpen=!1,i.assistantClosing=!0,Ce(i,{scrollBottom:!1})?ka=window.setTimeout(()=>{i.assistantClosing=!1,Ce(i,{scrollBottom:!1}),ka=null},220):(i.assistantClosing=!1,g()),(a=document.getElementById("assistant-launcher"))==null||a.focus()},onToggleAssistantExpand(e){i.assistantExpanded=e,Ce(i,{scrollBottom:!1})||g()},onToggleAssistantQuickPrompts(e){i.assistantQuickPromptsOpen=e,Ce(i,{scrollBottom:!1})||g()},onChangeAssistantCycle(e){const a=Ne(i);i.assistantCycle=e,a&&a.periods.length>0&&(i.assistantPeriod=Ua(i.assistantPeriod,e,a.periods)),Ce(i,{scrollBottom:!1})},onChangeAssistantPeriod(e){i.assistantPeriod=e,Ce(i,{scrollBottom:!1})},async onSendAssistantMessage(e){if(i.assistantSending||!i.session)return;const a=e.trim();if(!a)return;const t=i.companyId,n=i.entityId,s=i.assistantCycle,r=i.assistantPeriod;i.assistantThread.push({kind:"message",id:`u-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"user",text:a,timestamp:Xt(),entity_id:n,period_id:r}),i.assistantSending=!0,i.assistantError=null,Ce(i,{forceScrollBottom:!0})||g();try{const o=await U.sendAssistantChat({message:a,company_id:t,entity_id:n,cycle:s,period_id:r});if(!i.session)return;i.assistantThread.push({kind:"message",id:`b-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"bot",text:o.reply_text,timestamp:Xt(),entity_id:o.entity_id||n,period_id:o.period_id||r,llm_mode:o.llm_mode,graph_used:o.graph_used,tools_called:o.tools_called,citations:Array.isArray(o.citations)?o.citations:[],entities_analyzed:Array.isArray(o.entities_analyzed)?o.entities_analyzed:[],source_sha256:o.source_sha256,audit_status:o.audit_status,blocked:o.blocked,security_category:o.security_category})}catch(o){if(J(o))return;o instanceof We&&o.status===429?i.assistantError=o.detail||"Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai.":i.assistantError=o instanceof Error?o.message:"Gagal memperoleh jawaban dari Fiannce."}finally{i.assistantSending=!1,i.session&&(Ce(i)||g())}},async onChangeNotifFilter(e,a){i.notifStatusFilter=e,i.notifCategoryFilter=a,await Ge()},async onActNotification(e,a){try{await U.actOnNotification(i.companyId,i.entityId,e,a),I("ok",a.action==="resolve"?"Notifikasi ditandai selesai.":a.action==="snooze"?"Notifikasi ditunda selama 24 jam.":"Notifikasi ditandai sudah dibaca."),await Ge()}catch(t){if(J(t))return;I("error",t instanceof Error?t.message:"Gagal memperbarui status notifikasi."),g()}},async onEvaluateAlerts(){var e;if(!((e=i.session)!=null&&e.is_demo)){i.notifEvaluating=!0,g();try{const a=await U.evaluateAlerts(i.companyId,i.entityId,{}),t=a.created_notifications??0;I("ok",a.message||`Evaluasi pengingat selesai (${t} notifikasi baru).`),await Ge()}catch(a){if(J(a))return;I("error",a instanceof Error?a.message:"Gagal menjalankan evaluasi pengingat.")}finally{i.notifEvaluating=!1,g()}}},onDecideApproval:_l,onToggleAssistantCitation(e){i.assistantExpandedCitationMsgId=i.assistantExpandedCitationMsgId===e?null:e,Ce(i,{scrollBottom:!1})||g()}};async function xl(e){var a;if(!((a=i.session)!=null&&a.is_demo)){i.simLoading=!0,i.simError=null,g();try{const t=await U.simulate(i.companyId,i.entityId,i.cycle,i.period,{assumptions:e});i.simResult=t,i.draft&&(i.draft.simulation={...e},i.draftDirty=!0),I("ok",`Simulasi untuk cakupan ${t.scope} selesai dihitung.`)}catch(t){if(J(t))return;i.simError=t instanceof Error?t.message:"Gagal menjalankan simulasi."}finally{i.simLoading=!1,g()}}}const _e={onReloadWorkspace:(e=!1)=>((e||!i.draftDirty)&&xe(),je(e,!0)),onSelectSubTab(e){var t,n;i.analystSubTab=e,i.analystDrawerOpen=!1;const a=(t=i.workspace)==null?void 0:t.report.sections.find(s=>s.key===e);a&&(i.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),_s(i,_e)||g()},onToggleCloseChecklist(e){i.closeChecklistCollapsed=e,Bn(e)||g()},onToggleEntityNotes(e){i.entityNotesCollapsed=e,Cn(e)||g(),!e&&i.entityContextNotes.length===0&&!i.entityNotesLoading&&sa()},onReloadEntityNotes:sa,onStartEditEntityNote(e){var a;i.entityNoteEditingId=e,Oe(i,_e)||g(),e&&((a=document.getElementById("en-content"))==null||a.focus())},async onCreateEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Oe(i,_e)||g();try{await U.createEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId=null,I("ok","Catatan konteks unit berhasil ditambahkan."),await sa(),g()}catch(a){if(J(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menyimpan catatan konteks unit."}finally{i.entityNotesSaving=!1,Oe(i,_e)||g()}},async onUpdateEntityNote(e,a){i.entityNotesSaving=!0,i.entityNotesError=null,Oe(i,_e)||g();try{await U.updateEntityContextNote(i.companyId,i.entityId,e,a),i.entityNoteEditingId=null,I("ok","Catatan konteks unit berhasil diperbarui."),await sa(),g()}catch(t){if(J(t))return;i.entityNotesError=t instanceof Error?t.message:"Gagal memperbarui catatan konteks unit."}finally{i.entityNotesSaving=!1,Oe(i,_e)||g()}},async onDeleteEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Oe(i,_e)||g();try{await U.deleteEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId===e&&(i.entityNoteEditingId=null),I("ok","Catatan konteks unit berhasil dihapus."),await sa(),g()}catch(a){if(J(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menghapus catatan konteks unit."}finally{i.entityNotesSaving=!1,Oe(i,_e)||g()}},onSelectComparator(e){i.comparator=e,gt(i,_e)||g()},onSelectOpenPeriodBasis(e){i.openPeriodBasis=e,gt(i,_e)||g()},async onOpenDrilldown(e){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,g();try{i.drilldownData=await U.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,e)}catch(a){if(J(a))return;I("error",a instanceof Error?a.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,g()}},onCloseDrilldown(){i.drilldownOpen=!1,g()},async onUpdateCloseStep(e,a,t){try{i.closeChecklist=await U.updateCloseChecklistStep(i.companyId,i.entityId,i.cycle,i.period,e,a,{status:t});const n=De.get(ua());n&&(n.closeChecklist=i.closeChecklist),I("ok","Status daftar periksa tutup buku diperbarui."),g()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal memperbarui daftar periksa tutup buku."),g()}},onSelectRow(e){var a;i.selectedRowKey=e,i.analystDrawerOpen=!0,fa(i,_e,!0)||g(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;i.analystDrawerOpen=!0,fa(i,_e,!0)||g(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){i.analystDrawerOpen=!1,fa(i,_e,!1)||g(),si()},onSelectLedgerIdx(e){i.selectedLedgerIdx=e,fa(i,_e,!0)||g()},onUpdateRowNote(e,a,t){if(!i.draft)return;const n=i.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,i.draft.row_notes[e]=n,sn()},onAddCorrection(e){if(!i.draft)return;const a=i.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?i.draft.corrections[a]=e:i.draft.corrections.push(e),i.draftDirty=!0,I("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),g()},onRemoveCorrection(e){i.draft&&(i.draft.corrections.splice(e,1),i.draftDirty=!0,g())},onUpdateCandidate(e,a,t){if(!i.draft)return;const n=i.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},i.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(i.draftDirty=!0,g()):sn()},async onAnalyzeFindings(e){if(!(!i.workspace||!i.draft)){e?i.analyzingFindings=!0:i.analyzingAllFindings=!0,g();try{const a=await U.analyzeFindings(i.companyId,i.entityId,i.cycle,i.period,e);let t=0;if(a.findings)for(const[n,s]of Object.entries(a.findings))Array.isArray(s)&&(i.draft.findings[n]=rt(s),t+=1);else a.section&&Array.isArray(a.candidates)?(i.draft.findings[a.section]=rt(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(i.draft.findings[e]=rt(a.candidates),t=1);t>0?(i.draftDirty=!0,I("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):I("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(J(a))return;I("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{i.analyzingFindings=!1,i.analyzingAllFindings=!1,g()}}},async onSaveDraft(){if(!(!i.workspace||!i.draft))try{const e=await U.saveDraft(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp,draft:i.draft});i.workspace.revision=e.revision,i.draftDirty=!1,i.conflict409=null,xe(),I("ok",`Draf revisi ${e.revision} tersimpan.`),g()}catch(e){if(J(e))return;if(e instanceof We&&e.status===409){i.conflict409=e.detail,I("error",e.detail),g();return}I("error",e instanceof Error?e.message:"Gagal menyimpan draf."),g()}},onTogglePdf(e){i.pdfPref=e,I("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),g()},async onApproveCorrections(){if(i.workspace)try{const e=await U.approveCorrections(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp});I("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),xe(),await je(!0,!0)}catch(e){if(J(e))return;I("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),g()}},async onRunChecks(){if(i.workspace)try{const e=await U.runChecks(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,pdf:i.pdfPref,source_stamp:i.workspace.source_stamp});i.lastRun=e,i.workspace.report=e.report,xe(),I(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),g()}catch(e){if(J(e))return;I("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),g()}},onOpenReporting(){Fe.onSelectTab("reporting")},async onSubmitApproval(e,a){var t;if(!(!i.workspace||(t=i.session)!=null&&t.is_demo||i.approvalSubmitting)&&!(i.draftDirty||i.conflict409)){i.approvalSubmitting=!0,g();try{const n=await U.submitApprovalTicket({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period,action_type:e,expected_revision:i.workspace.revision,...a?{run_id:a}:{}}),s=e==="publish_report"?"penerbitan laporan resmi":"pengesahan koreksi";I("ok",`Tiket persetujuan ${n.ticket.ticket_code} untuk ${s} berhasil diajukan (${n.wa_notified_count} penerima WhatsApp diberitahu).`),await Xe()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Pengajuan persetujuan gagal dikirim.")}finally{i.approvalSubmitting=!1,g()}}}},pa={onReloadTrends:ze,async onSelectMetric(e){i.trendsMetric=e,i.trendsFocusedIdx=null,await ze()},onSelectMixMode(e){i.trendsMixMode=e,g()},async onSelectBridgeMode(e){i.trendsBridgeMode=e,await ze()},onSelectSuppTab(e){i.trendsSuppTab=e,g()},onSelectMobSuppView(e){i.trendsMobSuppView=e,g()},onSelectFocusedIdx(e){i.trendsFocusedIdx=e,g()},onExportXlsx:Sl,onOpenDrilldown:wl,onCloseDrilldown(){i.trendsDrawerOpen=!1,Ga(i,pa)||g()},onAskFiannce(e){i.trendsDrawerOpen=!1,Ga(i,pa),ya(),Fe.onToggleAssistant(!0);const a=`Jelaskan rincian dan penyebab perubahan untuk ${e.title} (${e.accountKey}) pada ${e.subtitle}.`;Fe.onSendAssistantMessage(a)}};function El(e){if(i.activeTab==="monitoring"){Ps(e,i,{onReload:Ue,async onDateRangeChange(a,t){i.monDateError=null,i.monStartDate=a,i.monEndDate=t,await Ue()},onDateValidationError(a){i.monDateError=a,g()},async onChartModeChange(a){var n,s,r,o;if(i.monChartMode=a,a==="monthly"){const d=Date.parse(`${i.monStartDate}T00:00:00Z`),c=Date.parse(`${i.monEndDate}T00:00:00Z`);if((Number.isFinite(d)&&Number.isFinite(c)?(c-d)/864e5:0)<58&&(i.monStartDate!=="2026-01-01"||i.monEndDate!=="2026-12-31")){i.monDateError=null,i.monStartDate="2026-01-01",i.monEndDate="2026-12-31",await Ue();return}}const t=a==="monthly"?((s=(n=i.monOverview)==null?void 0:n.monthly_series)==null?void 0:s.length)??0:a==="daily"?((r=i.monOverview)==null?void 0:r.daily_series.length)??0:((o=i.monOverview)==null?void 0:o.weekly_series.length)??0;i.monChartIdx=Math.max(0,t-1),g()},onSelectChartIdx(a){i.monChartIdx=a,g()},async onFilterPayables(a,t){i.monStatusFilter=a,i.monSearch=t,await Ue()},onSelectInvoice(a){var t;i.monSelectedInvoiceId=a,i.monDrawerOpen=!0,ft(i)||g(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){i.monDrawerOpen=!1,ft(i)||g(),ii()},onChangeKpiSlots:Qt,async onDecideInvoiceDraft(a,t,n){try{await U.decideMonitoringInvoiceDraft(i.companyId,i.entityId,a,{action:t,note:n}),I("ok",t==="approve"?"Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan.":"Draf faktur WhatsApp telah ditolak."),await Ue()}catch(s){if(J(s))return;I("error",s instanceof Error?s.message:"Gagal memproses keputusan draf faktur."),g()}},onSelectMonOpsTab(a){i.monOpsTab=a,g()},async onImportBankStatement(a,t){try{const n=await U.importBankStatements(i.companyId,i.entityId,{source_format:t,content_text:a});I("ok",`Mutasi ${n.source_format.toUpperCase()}: ${n.inserted_count} baris diimpor, ${n.auto_matched_count} cocok otomatis, ${n.skipped_duplicate_count} duplikat dilewati.`),await Ue()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal mengimpor mutasi bank."),g()}},async onConfirmBankMatch(a,t,n){try{await U.confirmBankMatch(i.companyId,i.entityId,{statement_line_id:a,target_type:"manual",target_ref:n,status:t}),I("ok","Status rekonsiliasi mutasi bank berhasil diperbarui."),await Ue()}catch(s){if(J(s))return;I("error",s instanceof Error?s.message:"Gagal memperbarui rekonsiliasi bank."),g()}}});return}if(i.activeTab==="admin"){const a=()=>{if(Me){const t=document.getElementById(Me);Me=null,t==null||t.focus()}};ms(e,i,{onSelectAdminTab(t){var n;if(i.adminTab=t,i.adminDrawer=null,i.adminModal=null,g(),t==="llm")i.adminLlmSubTab==="profiles"&&i.adminLlmProfiles.length===0?ia():i.adminLlmSubTab==="context"&&i.adminContextEntries.length===0?na():i.adminLlmSubTab==="traces"&&!i.adminLlmTraces?st():i.adminLlmSubTab==="knowledge"&&(i.adminKnowledgeDocs.length===0||i.adminSemanticMetrics.length===0)&&ba();else if(t==="alerts"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;it(s),Fa(),lt()}},onSelectAdminLlmSubTab(t){i.adminLlmSubTab=t,i.adminContextEditingId=null,i.adminExpandedTraceId=null,g(),t==="profiles"&&i.adminLlmProfiles.length===0?ia():t==="context"&&i.adminContextEntries.length===0?na():t==="traces"?st():t==="knowledge"&&ba()},onReloadAdminContext:na,onStartEditAdminContext(t){var n;i.adminContextEditingId=t,g(),t&&((n=document.getElementById("adm-ctx-title"))==null||n.focus())},async onCreateAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,g();try{await U.createAdminContext(t),i.adminContextEditingId=null,I("ok","Entri konteks perusahaan berhasil ditambahkan."),await na()}catch(n){if(J(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menambah konteks perusahaan.",I("error",i.adminContextError)}finally{i.adminContextSaving=!1,g()}},async onUpdateAdminContext(t,n){i.adminContextSaving=!0,i.adminContextError=null,g();try{await U.updateAdminContext(t,n),i.adminContextEditingId=null,I("ok","Entri konteks perusahaan berhasil diperbarui."),await na()}catch(s){if(J(s))return;i.adminContextError=s instanceof Error?s.message:"Gagal memperbarui konteks perusahaan.",I("error",i.adminContextError)}finally{i.adminContextSaving=!1,g()}},async onDeleteAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,g();try{await U.deleteAdminContext(t),i.adminContextEditingId===t&&(i.adminContextEditingId=null),I("ok","Entri konteks perusahaan berhasil dihapus."),await na()}catch(n){if(J(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menghapus konteks perusahaan.",I("error",i.adminContextError)}finally{i.adminContextSaving=!1,g()}},onReloadAdminTraces:st,onToggleTraceExpand(t){i.adminExpandedTraceId=i.adminExpandedTraceId===t?null:t,g()},onReloadAdminKnowledge:ba,async onCreateKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,g();try{const n=await U.createKnowledgeDoc(t);I("ok",`Dokumen "${n.doc.title}" berhasil disimpan (${n.chunk_count} potongan terindeks).`),await ba()}catch(n){if(J(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menambah dokumen pengetahuan.",I("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,g()}},async onDeleteKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,g();try{await U.deleteKnowledgeDoc(t),I("ok","Dokumen pengetahuan perusahaan berhasil dihapus."),await ba()}catch(n){if(J(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menghapus dokumen pengetahuan.",I("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,g()}},onSelectAdminAlertsSubTab(t){var n;if(i.adminAlertsSubTab=t,g(),t==="rules"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;i.alertRules.length===0&&it(s)}else t==="gateway_scheduler"&&(i.adminScheduler||Fa(),i.adminBotStatus||lt())},onReloadAdmin:Qe,onReloadBotStatus:lt,onFilterUsers(t){const n=document.activeElement,s=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminUserSearch=t.q),t.status!==void 0&&(i.adminUserStatusFilter=t.status),t.entity_id!==void 0&&(i.adminUserEntityFilter=t.entity_id),g(),s){const o=document.getElementById(s);o==null||o.focus(),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onFilterEntities(t){const n=document.activeElement,s=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminEntitySearch=t.q),t.level!==void 0&&(i.adminEntityLevelFilter=t.level),t.status!==void 0&&(i.adminEntityStatusFilter=t.status),g(),s){const o=document.getElementById(s);o==null||o.focus(),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onOpenDrawer(t,n){n&&(Me=n),i.adminDrawer=t,g()},onCloseDrawer(){i.adminDrawer=null,g(),a()},onOpenModal(t,n){n&&(Me=n),i.adminModal=t,g()},onCloseModal(){i.adminModal=null,g(),a()},async onCreateUser(t){try{await U.createAdminUser(t),i.adminDrawer=null,I("ok",`Operator ${t.username} berhasil ditambahkan.`),await Qe()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal menambahkan operator."),g()}},async onUpdateUser(t,n){i.adminUserSavingId=t,g();try{const s=await U.updateAdminUser(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?s.user:r),i.adminDrawer=null,i.adminModal=null,I("ok",`Data operator ${s.user.username} berhasil diperbarui.`)}catch(s){if(J(s))return;I("error",s instanceof Error?s.message:"Gagal memperbarui operator.")}finally{i.adminUserSavingId=null,g()}},async onDeleteUser(t){try{const n=await U.deleteAdminUser(t);i.adminUsers=i.adminUsers.filter(s=>s.user_id!==t),i.adminModal=null,I("ok",`Operator ${n.username} berhasil dihapus permanen.`)}catch(n){if(J(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal menghapus operator.")}finally{g()}},async onCreateEntity(t){try{await U.upsertAdminEntity(t),i.adminDrawer=null,xe();const n=await U.getSession().catch(()=>null);n&&(i.session=n),I("ok",`Entitas ${t.entity_name} berhasil ditambahkan.`),await Qe()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal menambahkan entitas."),g()}},async onUpdateEntity(t,n){try{await U.updateAdminEntity(t,n),i.adminDrawer=null,i.adminModal=null,xe();const s=await U.getSession().catch(()=>null);s&&(i.session=s),I("ok",`Entitas ${t} berhasil diperbarui.`),await Qe()}catch(s){if(J(s))return;i.adminModal=null,I("error",s instanceof Error?s.message:"Gagal memperbarui entitas."),g()}},async onDeleteEntity(t){try{const n=await U.deleteAdminEntity(t);i.adminModal=null,xe();const s=await U.getSession().catch(()=>null);s&&(i.session=s),I("ok",`Entitas ${n.entity_name} berhasil dihapus permanen.`),await Qe()}catch(n){if(J(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal menghapus entitas."),g()}},async onCreateLlmProfile(t){i.adminLlmSaving=!0,g();try{const n=await U.createAdminLlmProfile(t);i.adminDrawer=null,I("ok",`Profil LLM ${n.profile.profile_name} berhasil ditambahkan.`),await ia()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal menambahkan profil LLM.")}finally{i.adminLlmSaving=!1,g()}},async onUpdateLlmProfile(t,n){i.adminLlmSaving=!0,g();try{const s=await U.updateAdminLlmProfile(t,n);i.adminDrawer=null,I("ok",`Profil LLM ${s.profile.profile_name} berhasil diperbarui.`),await ia()}catch(s){if(J(s))return;I("error",s instanceof Error?s.message:"Gagal memperbarui profil LLM.")}finally{i.adminLlmSaving=!1,g()}},async onDeleteLlmProfile(t){try{await U.deleteAdminLlmProfile(t),i.adminModal=null,I("ok","Profil LLM berhasil dihapus."),await ia()}catch(n){if(J(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal menghapus profil LLM."),g()}},async onTestLlmProfile(t){i.adminLlmTestingProfileId=t,g();try{const n=await U.testAdminLlmProfile(t);I(n.ok?"ok":"warn",n.message),await ia()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal menguji koneksi profil LLM.")}finally{i.adminLlmTestingProfileId=null,g()}},async onResetLlmDeterministic(){try{const t=await U.resetAdminLlmProfilesDeterministic();i.adminLlmProfiles=t.profiles,i.adminLlmChain=t.chain,i.adminModal=null,I("ok","Penyedia LLM aktif dikembalikan ke Mode Deterministik.")}catch(t){if(J(t))return;i.adminModal=null,I("error",t instanceof Error?t.message:"Gagal mereset penyedia LLM.")}finally{g()}},async onSelectAdminAlertEntity(t){i.adminAlertEntityId=t,await it(t)},async onSaveAlertRules(t,n){i.alertRulesSaving=!0,g();try{const s=await U.updateAlertRules(i.companyId,t,{rules:n});i.alertRulesCanEdit=s.can_edit??i.alertRulesCanEdit,i.alertRulesIsCustomized=!!(s.is_customized??!0),i.alertRules=s.rules,s.wa_binding&&(i.waBinding=s.wa_binding),I("ok",`Pengaturan 5 aturan pengingat untuk ${t} berhasil disimpan.`)}catch(s){if(J(s))return;I("error",s instanceof Error?s.message:"Gagal menyimpan pengaturan pengingat.")}finally{i.alertRulesSaving=!1,g()}},async onResetAlertRules(t){try{const n=await U.resetAlertRules(i.companyId,t);i.alertRulesIsCustomized=!!(n.is_customized??!1),i.alertRules=n.rules,i.adminModal=null,I("ok",`Aturan pengingat ${t} dikembalikan ke bawaan sistem.`)}catch(n){if(J(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal mereset aturan pengingat.")}finally{g()}},async onCloneAlertRules(t,n){try{const s=await U.cloneAlertRules(i.companyId,t,n);i.adminModal=null,I("ok",`Aturan pengingat berhasil disalin ke ${s.count} entitas.`)}catch(s){if(J(s))return;i.adminModal=null,I("error",s instanceof Error?s.message:"Gagal menyalin aturan pengingat.")}finally{g()}},async onBindAdminUserWa(t,n,s){i.adminWaSavingUserId=t,g();try{const r=await U.bindAdminUserWhatsapp(t,{whatsapp_e164:n,...s??{}});i.adminUsers=i.adminUsers.map(o=>o.user_id===t?{...o,wa_bound:r.bound,wa_masked_number:r.masked_number,wa_preferences:r.wa_preferences??o.wa_preferences}:o),i.adminDrawer=null,I("ok",`Nomor WhatsApp ${r.masked_number??""} berhasil ditautkan untuk operator.`)}catch(r){if(J(r))return;I("error",r instanceof Error?r.message:"Gagal menautkan nomor WhatsApp operator.")}finally{i.adminWaSavingUserId=null,g()}},async onUpdateAdminUserWaPrefs(t,n){i.adminWaSavingUserId=t,g();try{const s=await U.updateAdminUserWhatsappPreferences(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?{...r,wa_bound:s.bound,wa_masked_number:s.masked_number,wa_preferences:s.wa_preferences??r.wa_preferences}:r),i.adminDrawer=null,I("ok","Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.")}catch(s){if(J(s))return;I("error",s instanceof Error?s.message:"Gagal menyimpan preferensi pesan otonom WhatsApp.")}finally{i.adminWaSavingUserId=null,g()}},async onUnbindAdminUserWa(t){i.adminWaSavingUserId=t,g();try{await U.unbindAdminUserWhatsapp(t),i.adminUsers=i.adminUsers.map(n=>n.user_id===t?{...n,wa_bound:!1,wa_masked_number:null}:n),i.adminModal=null,I("info","Tautan nomor WhatsApp operator telah dicabut.")}catch(n){if(J(n))return;i.adminModal=null,I("error",n instanceof Error?n.message:"Gagal mencabut tautan WhatsApp operator.")}finally{i.adminWaSavingUserId=null,g()}},async onTestAdminUserWa(t){i.adminWaTestingUserId=t,g();try{const n=await U.testAdminUserWhatsapp(t);I(n.ok?"ok":"warn",n.message)}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal mengirim pesan uji WhatsApp.")}finally{i.adminWaTestingUserId=null,g()}},async onSaveScheduler(t){i.adminSchedulerSaving=!0,g();try{i.adminScheduler=await U.updateAdminScheduler(t),I("ok","Pengaturan penjadwal otomatis WIB berhasil disimpan.")}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan penjadwal WIB.")}finally{i.adminSchedulerSaving=!1,g()}},async onRunSchedulerNow(t,n,s){i.adminSchedulerRunningJob=t,g();try{const r=await U.runAdminSchedulerNow({job_type:t,entity_id:s??null,dry_run:n});I(r.status==="ok"?"ok":"warn",r.summary),await Fa()}catch(r){if(J(r))return;I("error",r instanceof Error?r.message:"Gagal menjalankan pekerjaan penjadwal.")}finally{i.adminSchedulerRunningJob=null,g()}},onToggleSchedulerDryRun(t){i.adminSchedulerDryRun=t},onReloadScheduler:Fa});return}if(i.activeTab==="planning"){Hs(e,i,{onReload:async()=>{await Promise.all([Ie(),qe()])},async onSelectMode(a){i.planMode=a,i.planSubView=a,i.planCommitModalOpen=!1,i.feedback=null,await Ie()},onSelectSubView(a){if(i.planCommitModalOpen=!1,i.feedback=null,a==="whatif"){i.planSubView="whatif",g(),At();return}const t=i.planMode!==a;i.planSubView=a,i.planMode=a,t||!i.planData?Ie():g()},onRunSimulation:xl,onReloadWorkspace:()=>(xe(),je(!0,!0)),async onSelectFiscalYear(a){i.planFiscalYear=a;const t=i.planCutoffPeriod.slice(5,7)||"09";i.planCutoffPeriod=`${a}-${t}`,i.planCommitModalOpen=!1,await Ie()},async onSelectCutoff(a){i.planCutoffPeriod=a,await Ie()},async onSelectCadence(a){i.planCadence=a,await Ie()},onSelectScenario(a){i.planScenarioKey=a,Oa(),g()},onToggleDock(a){i.planDockOpen=a,g()},onSelectDockTab(a){i.planDockTab=a,g(),a==="sources"&&!i.planSourceData&&qe()},onToggleGroup(a){i.planCollapsedGroups[a]=!i.planCollapsedGroups[a],g()},onChangeDriver(a,t){ni(i.planDraftDrivers,a,t),i.planDirty=!0},onSelectMethod(a){i.planDraftMethod=a,i.planDraftMethodConfig&&(i.planMode==="budget"?i.planDraftMethodConfig.budget_method=a:i.planDraftMethodConfig.forecast_method=a),i.planDirty=!0,g()},onChangeZbbPackage(a,t,n){if(!i.planDraftMethodConfig)return;const s=i.planDraftMethodConfig.zbb_packages.find(r=>r.key===a);if(s){if(t==="monthly_idr"){const r=B(n);if(r===null)return;s.monthly_idr=Math.max(0,r*1e6).toFixed(2);const o=i.planDraftMethodConfig.zbb_packages.reduce((d,c)=>d+(B(c.monthly_idr)??0),0);i.planDraftMethodConfig.zbb_total_monthly_idr=o.toFixed(2)}else s.justification=n.slice(0,180);i.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!i.planDraftMethodConfig)return;const n=B(t);n!==null&&(a==="fixed_opex_monthly_idr"?i.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):i.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),i.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!i.planDraftMethodConfig)return;const n=B(t);n!==null&&(i.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),i.planDirty=!0)},onChangeCellOverride(a,t,n){const s=B(n);if(s===null)return;const r=(s*1e6).toFixed(2),o=i.planDraftOverrides[a]??{};i.planDraftOverrides[a]={...o,[t]:r},i.planDirty=!0,g()},async onSaveScenario(){var t,n;const a=((t=i.planData)==null?void 0:t.scenarios.find(s=>s.scenario_key===i.planScenarioKey))??((n=i.planData)==null?void 0:n.scenarios[0]);if(a){i.planSaving=!0,g();try{const s=kl(a),r=await U.savePlanningScenario(i.companyId,i.entityId,i.planScenarioKey,s);tn(r.scenario,r.scenario_comparison),Oa(),I("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(s){if(J(s))return;I("error",s instanceof Error?s.message:"Gagal menyimpan draf perencanaan.")}finally{i.planSaving=!1,g()}}},async onAutoFill(a,t,n){var s,r,o;i.planSaving=!0,g();try{const d=!!((r=(s=i.planData)==null?void 0:s.scored_drivers)!=null&&r.length||(o=i.planData)!=null&&o.plan_mode),c={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};d&&(c.plan_mode=i.planMode,c.cadence=i.planCadence),i.planDraftMethodConfig&&(c.method_config={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(f=>({key:f.key,label:f.label,coa_code:f.coa_code,monthly_idr:f.monthly_idr,justification:f.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}});const m=await U.autoFillPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,c);tn(m.scenario,m.scenario_comparison),Oa();const p=m.scenario.summary.active_forecast_months;I("ok",`Isi cepat (${m.strategy}) selesai diterapkan pada ${p} bulan.`)}catch(d){if(J(d))return;I("error",d instanceof Error?d.message:"Gagal menjalankan isi cepat.")}finally{i.planSaving=!1,g()}},onToggleCommitModal(a){var t;i.planCommitModalOpen=a,g(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus())},async onCommitVersion(a,t){i.planSaving=!0,g();try{const n=await U.commitPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,basis_type:a,note:t||void 0});i.planCommitModalOpen=!1,i.workspace=null,xe(),I("ok",a==="budget"?`Anggaran Resmi FY ${i.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await Ie()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{i.planSaving=!1,g()}},async onUpdateSourceMode(a,t){try{await U.updateSourceMode(i.companyId,i.entityId,{source_type:a,...t??{}}),I("ok",`Pengaturan sumber data (${a}) berhasil disimpan.`),await qe()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan sumber data."),g()}},async onTriggerLiveSync(a,t){i.planLiveSyncBusy=!0,g();try{const n=await U.syncLiveSource(i.companyId,i.entityId,{source_type:a,test_only:t});i.planLiveSyncResult=n,n.status==="preview_ready"&&n.preview&&(i.planUploadPreview=n.preview),!t&&n.ok&&xe(),I(n.ok?"ok":"warn",n.message),await qe()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal menjalankan sinkronisasi sumber data live.")}finally{i.planLiveSyncBusy=!1,g()}},async onUploadPreview(a,t,n,s,r){try{const o=await U.uploadSourcePreview(i.companyId,i.entityId,{filename:a,source_format:t,default_period_id:n,content_text:s,content_base64:r});i.planUploadPreview=o,I(o.ready_to_commit?"ok":"warn",`Pratinjau ${o.filename}: ${o.valid_row_count} baris valid, ${o.unmapped_row_count} belum terpetakan.`),g()}catch(o){if(J(o))return;I("error",o instanceof Error?o.message:"Gagal memproses pratinjau berkas."),g()}},async onCommitUpload(a){try{const t=await U.commitSourceUpload(i.companyId,i.entityId,a,{allow_partial:!1});i.planUploadPreview=null,xe();const n=t.rows_written??t.valid_row_count??0;I("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([qe(),Ie()])}catch(t){if(J(t))return;I("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),g()}},async onSyncErp(a){var t,n;try{const s=(n=(t=i.planSourceData)==null?void 0:t.oauth_connections)==null?void 0:n[a],r=s!=null&&s.connected?"fetch_trial_balance":"check_connection",o=await U.syncErpSource(i.companyId,i.entityId,{source_type:a,action:r,period_id:i.period.length===7?i.period:"2026-09"});i.planErpResult=o,r==="fetch_trial_balance"&&xe(),I("info",o.message),g()}catch(s){if(J(s))return;I("error",s instanceof Error?s.message:"Gagal menguji koneksi ERP."),g()}},async onConnectErpSandbox(a){try{const t=await U.startErpOAuth(i.companyId,i.entityId,a,"sandbox"),n=await U.completeErpOAuth(i.companyId,i.entityId,a,t.state,"sandbox-code");I("ok",n.message),await qe()}catch(t){if(J(t))return;I("error",t instanceof Error?t.message:"Gagal mengaktifkan Mode Sandbox ERP."),g()}},async onDisconnectErpOAuth(a){try{await U.disconnectErpOAuth(i.companyId,i.entityId,a),I("info","Koneksi OAuth ERP telah diputuskan."),await qe()}catch(t){if(J(t))return;I("error",t instanceof Error?t.message:"Gagal memutuskan koneksi OAuth ERP."),g()}}});return}if(i.activeTab==="analyst"){ws(e,i,_e);return}if(i.activeTab==="trends"){Qn(e,i,pa);return}sl(e,i,{onSelectChapter(a){i.repChapter=a,g()},onSelectNeracaView(a){i.repNeracaView=a,g()},onSelectPrintOrientation(a){i.printOrientation=a,kt(a),g()},onChangeKpiSlots:Qt,onSelectPublication:an,async onPublish(a){if(i.workspace)try{const t=await U.publish(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,run_id:a});xe(),await je(!0,!0),await an(t.id),I("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),g()}catch(t){if(J(t))return;I("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),g()}},onSelectTrendIdx(a){i.repTrendIdx=a,g()},onSelectWaterfallIdx(a){i.repWaterfallIdx=a,g()},onTriggerPrint(a){kt(i.printOrientation),il(i,a)&&(vl(i.printOrientation),window.print())},onToggleWaPanel(){i.repWaPanelOpen=!i.repWaPanelOpen,g()},onToggleWaApproved(a){i.repWaApproved=a,g()},async onNotifyWa(a,t){try{const n=await U.notifyPublicationWa(i.companyId,i.entityId,i.cycle,i.period,a,{wa_distribution_approved:i.repWaApproved,dry_run:t});i.repWaPreview=n,I(n.mode==="blocked"?"warn":"ok",t?"Pratinjau pesan WhatsApp bebas PII berhasil dibuat.":n.mode==="sent"?"Ringkasan laporan resmi berhasil dikirim via WhatsApp.":`Pengiriman WhatsApp tertahan (${n.gateway_status}).`),g()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal memproses notifikasi WhatsApp."),g()}},async onDownloadXlsx(a,t){try{const n=`veriFAT_${i.entityId}_${i.period}_v${t}.xlsx`;await U.downloadPublicationXlsx(i.companyId,i.entityId,i.cycle,i.period,a,n),I("ok",`Berkas Excel (${n}) berhasil diunduh.`),g()}catch(n){if(J(n))return;I("error",n instanceof Error?n.message:"Gagal mengunduh berkas Excel."),g()}},async onOpenDrilldown(a){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,g();try{i.drilldownData=await U.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,a)}catch(t){if(J(t))return;I("error",t instanceof Error?t.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,g()}},onCloseDrilldown(){i.drilldownOpen=!1,g()}})}function g(){const e=!!i.session&&oa!==i.activeTab;oa=i.session?i.activeTab:null,Ni(Ya,i,Fe,El,e)}document.addEventListener("click",e=>{if(i.unitPopoverOpen){const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(i.unitPopoverOpen=!1,pt(!1))}if(i.analystDropdownOpen){const a=document.getElementById("analyst-menu-wrap");a&&!a.contains(e.target)&&(i.analystDropdownOpen=!1,mt(!1))}});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(i.adminModal){if(i.adminModal=null,g(),Me){const n=document.getElementById(Me);Me=null,n==null||n.focus()}return}if(i.adminDrawer){if(i.adminDrawer=null,g(),Me){const n=document.getElementById(Me);Me=null,n==null||n.focus()}return}if(i.assistantOpen){Fe.onToggleAssistant(!1);return}if(i.notifDrawerOpen){Fe.onToggleNotifDrawer(!1);return}if(i.analystDropdownOpen){Fe.onToggleAnalystDropdown(!1);return}if(i.unitPopoverOpen){Fe.onToggleUnitPopover(!1);return}if(i.trendsDrawerOpen){pa.onCloseDrilldown();return}if(i.mobileAnalystSheetOpen){Fe.onToggleMobileAnalystSheet(!1);return}if(i.monDrawerOpen){i.monDrawerOpen=!1,ft(i)||g(),ii();return}if(i.analystDrawerOpen){i.analystDrawerOpen=!1,fa(i,_e,!1)||g(),si();return}if(i.planCommitModalOpen){i.planCommitModalOpen=!1,g(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus();return}if(i.planDockOpen){i.planDockOpen=!1,g(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus();return}if(i.drilldownOpen){i.drilldownOpen=!1,g();return}i.mobileSheetOpen&&Fe.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{ei()});kt(i.printOrientation);g();$l();
