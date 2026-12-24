var qn=Object.defineProperty;var Nn=(e,a,t)=>a in e?qn(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var Na=(e,a,t)=>Nn(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))n(s);new MutationObserver(s=>{for(const o of s)if(o.type==="childList")for(const r of o.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&n(r)}).observe(document,{childList:!0,subtree:!0});function t(s){const o={};return s.integrity&&(o.integrity=s.integrity),s.referrerPolicy&&(o.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?o.credentials="include":s.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function n(s){if(s.ep)return;s.ep=!0;const o=t(s);fetch(s.href,o)}})();class Oe extends Error{constructor(t,n){super(n);Na(this,"status");Na(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const qt="/api/v1";let ua=null;const pa=new Map,Ha=new Set;function oa(e){ua=e,e||pa.clear()}function Hn(e){const a=pa.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return pa.set(e,t),t}function Gn(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===429?"Permintaan sebelumnya masih diproses. Mohon tunggu hingga selesai.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function O(e,a={}){const{method:t="GET",body:n,auth:s=!0,idempotencySlot:o,lockKey:r}=a;if(r){if(Ha.has(r))throw new Oe(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");Ha.add(r)}try{const d={Accept:"application/json"};n!==void 0&&(d["Content-Type"]="application/json"),s&&ua&&(d.Authorization=`Bearer ${ua}`),o&&(d["Idempotency-Key"]=Hn(o));let c;try{c=await fetch(`${qt}${e}`,{method:t,headers:d,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Oe(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let u=null;try{u=await c.json()}catch{u=null}if(!c.ok){const m=u&&typeof u=="object"&&"detail"in u&&typeof u.detail=="string"?u.detail:Gn(c.status);throw o&&c.status!==503&&c.status<500&&pa.delete(o),new Oe(c.status,m)}return o&&pa.delete(o),u}finally{r&&Ha.delete(r)}}function $e(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}const j={async login(e){const a=await O("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return oa(a.access_token),a},async logout(){try{return await O("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{oa(null)}},getSession(){return O("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const s=n.toString()?`?${n.toString()}`:"";return O(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${s}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const s=n.toString()?`?${n.toString()}`:"";return O(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${s}`)},getWorkspace(e,a,t,n){return O($e(e,a,t,n))},saveDraft(e,a,t,n,s){return O(`${$e(e,a,t,n)}/draft`,{method:"PUT",body:s,lockKey:"work:draft"})},approveCorrections(e,a,t,n,s){const o=`approve:${e}:${a}:${t}:${n}:${s.expected_revision}`;return O(`${$e(e,a,t,n)}/approve`,{method:"POST",body:s,idempotencySlot:o,lockKey:"work:approve"})},simulate(e,a,t,n,s){return O(`${$e(e,a,t,n)}/simulate`,{method:"POST",body:s,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,s){const o=s?{section:s}:{};return O(`${$e(e,a,t,n)}/analyze-findings`,{method:"POST",body:o,lockKey:s?`work:analyze:${s}`:"work:analyze:all"})},runChecks(e,a,t,n,s){const o=`run:${e}:${a}:${t}:${n}:${s.expected_revision}:${s.pdf}`;return O(`${$e(e,a,t,n)}/runs`,{method:"POST",body:s,idempotencySlot:o,lockKey:"work:run"})},publish(e,a,t,n,s){const o=`publish:${e}:${a}:${t}:${n}:${s.run_id}`;return O(`${$e(e,a,t,n)}/publish`,{method:"POST",body:s,idempotencySlot:o,lockKey:"work:publish"})},getPublication(e,a,t,n,s){return O(`${$e(e,a,t,n)}/publications/${encodeURIComponent(s)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const s=n.toString()?`?${n.toString()}`:"";return O(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},savePlanningScenario(e,a,t,n){return O(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return O(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const s=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return O(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:s,lockKey:`planning:commit:${t}`})},getSources(e,a){return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const s=`sources:commit:${e}:${a}:${t}`;return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:s,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})},syncLiveSource(e,a,t){return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/live-sync`,{method:"POST",body:t??{},lockKey:"sources:live-sync"})},getMonitoringInvoiceDrafts(e,a,t="all"){const n=t==="all"?"":`?status=${encodeURIComponent(t)}`;return O(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts${n}`)},decideMonitoringInvoiceDraft(e,a,t,n){return O(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts/${encodeURIComponent(t)}/decision`,{method:"POST",body:{action:n.action,note:n.note??""},lockKey:`mon:draft:${t}`})},notifyPublicationWa(e,a,t,n,s,o){return O(`${$e(e,a,t,n)}/publications/${encodeURIComponent(s)}/notify-wa`,{method:"POST",body:o,lockKey:`pub:wa:${s}`})},getDemoStatus(){return O("/auth/demo-status",{auth:!1})},getOnboardingStatus(){return O("/onboarding/status",{auth:!1})},async bootstrapOnboarding(e){const a=await O("/onboarding/bootstrap",{method:"POST",body:e,auth:!1,lockKey:"onboarding:bootstrap"});return oa(a.access_token),a},async demoLogin(e){const a=await O("/auth/demo-login",{method:"POST",body:{role:e},auth:!1,lockKey:"auth:demo-login"});return oa(a.access_token),a},getAdminUsers(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status),e!=null&&e.entity_id&&e.entity_id!=="all"&&a.set("entity_id",e.entity_id);const t=a.toString()?`?${a.toString()}`:"";return O(`/admin/users${t}`)},deleteAdminUser(e){return O(`/admin/users/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-user:${e}`})},createAdminUser(e){return O("/admin/users",{method:"POST",body:e,lockKey:"admin:create-user"})},updateAdminUser(e,a){return O(`/admin/users/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-user:${e}`})},bindAdminUserWhatsapp(e,a){return O(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"PUT",body:a,lockKey:`admin:wa-bind:${e}`})},updateAdminUserWhatsappPreferences(e,a){return O(`/admin/users/${encodeURIComponent(e)}/whatsapp-preferences`,{method:"PATCH",body:a,lockKey:`admin:wa-prefs:${e}`})},unbindAdminUserWhatsapp(e){return O(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"DELETE",lockKey:`admin:wa-unbind:${e}`})},testAdminUserWhatsapp(e,a){return O(`/admin/users/${encodeURIComponent(e)}/whatsapp-test`,{method:"POST",body:a?{note:a}:{},lockKey:`admin:wa-test:${e}`})},getAdminEntities(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.level&&e.level!=="all"&&a.set("level",e.level),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status);const t=a.toString()?`?${a.toString()}`:"";return O(`/admin/entities${t}`)},updateAdminEntity(e,a){return O(`/admin/entities/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-entity:${e}`})},deleteAdminEntity(e){return O(`/admin/entities/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-entity:${e}`})},upsertAdminEntity(e){return O("/admin/entities",{method:"POST",body:e,lockKey:`admin:entity:${e.entity_id}`})},startErpOAuth(e,a,t,n){return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/start`,{method:"POST",body:{mode:n},lockKey:`oauth:start:${t}`})},completeErpOAuth(e,a,t,n,s="sandbox-code"){return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/complete`,{method:"POST",body:{state:n,code:s},lockKey:`oauth:complete:${t}`})},disconnectErpOAuth(e,a,t){return O(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}`,{method:"DELETE",lockKey:`oauth:del:${t}`})},getMonitoringAr(e,a,t=""){const n=t?`?search=${encodeURIComponent(t)}`:"";return O(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/ar${n}`)},importBankStatements(e,a,t){return O(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-statements/import`,{method:"POST",body:t,lockKey:"mon:bank-import"})},getBankRecon(e,a){return O(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon`)},confirmBankMatch(e,a,t){return O(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon/match`,{method:"POST",body:t,lockKey:`mon:bank-match:${t.statement_line_id}`})},getAccountDrilldown(e,a,t,n,s){return O(`${$e(e,a,t,n)}/drilldown?account_key=${encodeURIComponent(s)}`)},getCloseChecklist(e,a,t,n){return O(`${$e(e,a,t,n)}/close-checklist`)},updateCloseChecklistStep(e,a,t,n,s,o,r){return O(`${$e(e,a,t,n)}/close-checklist/${encodeURIComponent(s)}/${encodeURIComponent(o)}`,{method:"PUT",body:{status:r.status,note:r.note??""},lockKey:`close:${s}:${o}`})},async downloadPublicationXlsx(e,a,t,n,s,o){const r={};ua&&(r.Authorization=`Bearer ${ua}`);const d=await fetch(`${qt}${$e(e,a,t,n)}/publications/${encodeURIComponent(s)}/export.xlsx`,{headers:r});if(!d.ok)throw new Oe(d.status,"Gagal mengunduh berkas Excel laporan resmi.");const c=await d.blob(),u=URL.createObjectURL(c),m=document.createElement("a");m.href=u,m.download=o,document.body.appendChild(m),m.click(),m.remove(),URL.revokeObjectURL(u)},getNotifications(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.category&&n.set("category",t.category);const s=n.toString()?`?${n.toString()}`:"";return O(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},actOnNotification(e,a,t,n){return O(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,{method:"PATCH",body:n,lockKey:`notif:act:${t}`})},getAlertRules(e,a){return O(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateAlertRules(e,a,t){return O(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"PUT",body:t,lockKey:"alerts:rules:put"})},resetAlertRules(e,a){return O(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"DELETE",lockKey:`alerts:rules:reset:${a}`})},cloneAlertRules(e,a,t){return O(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}/clone`,{method:"POST",body:{target_entity_ids:t},lockKey:`alerts:rules:clone:${a}`})},evaluateAlerts(e,a,t){return O(`/alerts/evaluate/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"POST",body:t??{},lockKey:"alerts:evaluate"})},bindWhatsapp(e){return O("/auth/me/whatsapp-binding",{method:"PUT",body:e,lockKey:"auth:wa-bind"})},unbindWhatsapp(){return O("/auth/me/whatsapp-binding",{method:"DELETE",lockKey:"auth:wa-unbind"})},getContextSummary(e,a,t,n,s){const o=s?`?section_key=${encodeURIComponent(s)}`:"";return O(`${$e(e,a,t,n)}/context-summary${o}`)},getAdminLlmConfig(){return O("/admin/llm-config")},updateAdminLlmConfig(e){return O("/admin/llm-config",{method:"PUT",body:e,lockKey:"admin:llm-save"})},testAdminLlmConfig(e){return O("/admin/llm-config/test",{method:"POST",body:e??{},lockKey:"admin:llm-test"})},getAdminScheduler(){return O("/admin/scheduler")},updateAdminScheduler(e){return O("/admin/scheduler",{method:"PUT",body:e,lockKey:"admin:scheduler:put"})},runAdminSchedulerNow(e){return O("/admin/scheduler/run-now",{method:"POST",body:e,lockKey:`admin:scheduler:run:${e.job_type}`})},getAdminBotStatus(){return O("/admin/bot-status")},getAdminLlmProfiles(){return O("/admin/llm-profiles")},createAdminLlmProfile(e){return O("/admin/llm-profiles",{method:"POST",body:e,lockKey:"admin:llm-profile:create"})},updateAdminLlmProfile(e,a){return O(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:llm-profile:upd:${e}`})},deleteAdminLlmProfile(e){return O(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:llm-profile:del:${e}`})},testAdminLlmProfile(e){return O(`/admin/llm-profiles/${encodeURIComponent(e)}/test`,{method:"POST",body:{},lockKey:`admin:llm-profile:test:${e}`})},resetAdminLlmProfilesDeterministic(){return O("/admin/llm-profiles/reset-deterministic",{method:"POST",body:{},lockKey:"admin:llm-profile:reset"})},getAdminAuditLogs(e=50){return O(`/admin/audit-logs?limit=${encodeURIComponent(String(e))}`)},sendAssistantChat(e){return O("/assistant/chat",{method:"POST",body:e})},resetAssistantThread(){return O("/assistant/thread/reset",{method:"POST",body:{},lockKey:"assistant:reset"})},runAnomalyInvestigation(e){return O("/analysis/investigate",{method:"POST",body:e})},listAdminContext(e){const a=new URLSearchParams;e!=null&&e.category&&a.set("category",e.category),(e==null?void 0:e.include_inactive)!==void 0&&a.set("include_inactive",String(e.include_inactive));const t=a.toString();return O(`/admin/context${t?`?${t}`:""}`)},createAdminContext(e){return O("/admin/context",{method:"POST",body:e,lockKey:"admin:context:create"})},updateAdminContext(e,a){return O(`/admin/context/${encodeURIComponent(e)}`,{method:"PUT",body:a,lockKey:`admin:context:upd:${e}`})},deleteAdminContext(e){return O(`/admin/context/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:context:del:${e}`})},listAdminLlmTraces(e=50){return O(`/admin/llm-traces?limit=${encodeURIComponent(String(e))}`)},listEntityContextNotes(e,a,t){const n=new URLSearchParams;t!=null&&t.period_id&&n.set("period_id",t.period_id),(t==null?void 0:t.include_inactive)!==void 0&&n.set("include_inactive",String(t.include_inactive));const s=n.toString();return O(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes${s?`?${s}`:""}`)},createEntityContextNote(e,a,t){return O(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes`,{method:"POST",body:t,lockKey:`work:note:create:${a}`})},updateEntityContextNote(e,a,t,n){return O(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`work:note:upd:${t}`})},deleteEntityContextNote(e,a,t){return O(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"DELETE",lockKey:`work:note:del:${t}`})},submitApprovalTicket(e){const a=`approval:submit:${e.company_id}:${e.entity_id}:${e.cycle}:${e.period_id}:${e.action_type}:${e.expected_revision}:${e.run_id??""}`;return O("/approvals/submit",{method:"POST",body:e,idempotencySlot:a,lockKey:`approval:submit:${e.action_type}`})},listPendingApprovals(e){const a=new URLSearchParams;return a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("status",(e==null?void 0:e.status)??"pending"),a.set("limit",String((e==null?void 0:e.limit)??50)),O(`/approvals/pending?${a.toString()}`)},decideApprovalTicket(e,a){const t=`approval:decide:${e}:${a.decision}`;return O(`/approvals/${encodeURIComponent(e)}/decision`,{method:"POST",body:a,idempotencySlot:t,lockKey:`approval:decide:${e}`})},listKnowledgeDocs(e){const a=new URLSearchParams;return a.set("doc_type",(e==null?void 0:e.doc_type)??""),a.set("entity_id",(e==null?void 0:e.entity_id)??""),a.set("include_inactive",e!=null&&e.include_inactive?"true":"false"),O(`/admin/knowledge-docs?${a.toString()}`)},createKnowledgeDoc(e){return O("/admin/knowledge-docs",{method:"POST",body:e,lockKey:"admin:knowledge:create"})},deleteKnowledgeDoc(e){return O(`/admin/knowledge-docs/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:knowledge:del:${e}`})},listSemanticMetrics(){return O("/admin/semantic-metrics")}},zn=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],Nt=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function l(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function I(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function Ka(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,s]=String(t).split("."),o=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!s||/^0+$/.test(s)?o:`${o},${s.replace(/0+$/,"")}`}function G(e,a=!1){const t=I(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${Ka(Math.abs(t),2)}`}function na(e,a=!1,t="%"){const n=I(e);if(n===null)return"n.a.";const s=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${s}`:`${n<0?"-":a?"+":""}${Ka(Math.abs(n),2)}${s}`}function se(e,a=!1,t="%"){return na(e,a,t==="poin persentase"?"pp":t)}const xt=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function Ne(e){return e?typeof e=="string"?!xt.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!xt.has(e.key):!0}function it(e,a=!1){const t=I(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${Ka(Math.abs(t),1)} hari`}function re(e,a,t=!1){const n=I(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?G(n,t):a==="%"||a==="poin persentase"?na(n,t,a):a==="hari"?it(n,t):`${n<0?"-":t&&n>0?"+":""}${Ka(Math.abs(n),2)}`}function ue(e,a,t=!0){const n=I(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function Ht(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2])-1;return`${a?Nt[s]:zn[s]} ${n}`}const Wn={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function Ke(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2]);if(a==="monthly")return Ht(e);if(a==="quarterly"){const o=Math.ceil(s/3);return`Q${o} ${n} (${Wn[o]})`}return`FY ${n} (Jan s.d. Des ${n})`}function Gt(e,a){const t=Array.from(new Set(e)).filter(s=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(s)).sort((s,o)=>o.localeCompare(s));return a==="monthly"?t.map(s=>({value:s,label:Ht(s)})):a==="quarterly"?t.filter(o=>{const r=Number(o.slice(5,7));return r===3||r===6||r===9||r===12}).map(o=>({value:o,label:Ke(o,"quarterly")})):t.filter(s=>s.endsWith("-12")).map(s=>({value:s,label:Ke(s,"annual")}))}function zt(e,a,t){const n=Gt(t,a);if(n.length===0||n.some(o=>o.value===e))return e;const s=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(s){const o=s[1],r=Number(s[2]);if(a==="quarterly"){const d=String(Math.ceil(r/3)*3).padStart(2,"0"),c=`${o}-${d}`;if(n.some(u=>u.value===c))return c}else if(a==="annual"){const d=`${o}-12`;if(n.some(c=>c.value===d))return d}}return n[0].value}function Ve(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function pe(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${Nt[t]} ${a[1]}`}function At(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const st="verifat_kpi_slots_v1",Vn='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',Jn='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Yn(){try{const e=window.localStorage.getItem(st);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,s]of Object.entries(a))if(Array.isArray(s)){const o=s.filter(r=>typeof r=="string"&&r.length>0);o.length>0&&(t[n]=o)}return t}catch{return{}}}function Xn(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(st);return}window.localStorage.setItem(st,JSON.stringify(e))}catch{}}function mt(e,a,t,n,s=4){const o=new Set(t.map(u=>u.key)),r=Math.min(s,t.length),d=[],c=u=>{d.length<r&&o.has(u)&&!d.includes(u)&&d.push(u)};for(const u of e[a]??[])c(u);for(const u of n)c(u);for(const u of t)c(u.key);return d}function Zn(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const s=n[a];if(s===t)return{nextKeys:n,swappedIdx:null};const o=n.indexOf(t);return o>=0?(n[a]=t,n[o]=s,{nextKeys:n,swappedIdx:o}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function Wt(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${l(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${l(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${l(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function Vt(e,a){const t=a[0];return e.map(n=>{const s=n.key===t,o=!s&&a.includes(n.key),r=s?"Aktif":o?"Tukar":"";return`
        <button
          type="button"
          class="kpi-back-opt ${s?"is-active":""}"
          role="option"
          aria-selected="${s}"
          data-kpi-back-pick="${l(n.key)}"
        >
          <span class="kpi-back-opt-top">
            <span class="kpi-back-opt-lbl">${l(n.shortTitle??n.title)}</span>
            ${r?`<span class="kpi-back-opt-tag ${s?"is-active":""}">${r}</span>`:""}
          </span>
          <span class="kpi-back-opt-val">${l(n.valueText)}</span>
        </button>
      `}).join("")}function Jt(e){const a=e.shortTitle??e.title;return`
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
  `}function Yt(e,a,t){const n=new Map(a.map(d=>[d.key,d])),s=t.map(d=>n.get(d)).filter(d=>!!d);if(s.length===0)return"";const[o,...r]=s;return`
    <div class="kpi-split-60-40" data-kpi-scope="${l(e)}">
      <div class="hero-flip-scene" data-kpi-hero-scene="${l(e)}">
        <div class="hero-flip-inner" data-kpi-hero-inner>
          <div
            class="kpi-hero-card hero-flip-face hero-flip-front"
            role="button"
            tabindex="0"
            aria-expanded="false"
            aria-label="Ubah metrik utama: ${l(o.title)}"
            data-kpi-slot="0"
          >
            ${Wt(o)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${Vt(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${Vn}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${Jn}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kpi-compact-stack">
        ${r.map((d,c)=>{const u=c+1;return`
              <div class="kpi-compact-slot" data-kpi-slot-wrap="${u}">
                <button
                  type="button"
                  class="kpi-compact-row"
                  data-kpi-slot="${u}"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Ubah metrik: ${l(d.shortTitle??d.title)}"
                >
                  ${Jt(d)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let Je=null;function Xt(e){Je&&(Je(),Je=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(g=>[g.key,g]));let n=[...e.activeKeys],s=null,o=null,r=null;const d=a.querySelector("[data-kpi-hero-inner]"),c=a.querySelector('[data-kpi-slot="0"]'),u=a.querySelector(".kpi-hero-back"),m=a.querySelector("[data-kpi-back-grid]"),y=g=>{g&&(g.classList.remove("is-swapped"),g.offsetWidth,g.classList.add("is-swapped"),window.setTimeout(()=>g.classList.remove("is-swapped"),480))},$=g=>{!d||!c||!u||(d.classList.toggle("is-flipped",g),c.setAttribute("aria-expanded",String(g)),u.setAttribute("aria-hidden",String(!g)))},p=()=>{if(s!==null){const g=a.querySelector(`[data-kpi-slot="${s}"]`);g==null||g.setAttribute("aria-expanded","false")}s=null,o&&(o.remove(),o=null),r&&(r.remove(),r=null)},f=g=>{const _=t.get(n[0]);c&&_&&(c.innerHTML=Wt(_),c.setAttribute("aria-label",`Ubah metrik utama: ${_.title}`)),m&&(m.innerHTML=Vt(e.catalog,n));for(let P=1;P<n.length;P+=1){const L=a.querySelector(`[data-kpi-slot="${P}"]`),F=t.get(n[P]);L&&F&&(L.innerHTML=Jt(F),L.setAttribute("aria-label",`Ubah metrik: ${F.shortTitle??F.title}`))}for(const P of g)y(P===0?c:a.querySelector(`[data-kpi-slot="${P}"]`))},h=(g,_,P)=>{const{nextKeys:L,swappedIdx:F}=Zn(n,g,_),M=L.some((C,q)=>C!==n[q]);n=L,M&&(e.onChangeSlots(e.scopeKey,[...n]),f(F!==null?[g,F]:[g])),P?$(!1):p()},A=g=>{const _=mt({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=_,e.onChangeSlots(e.scopeKey,null),f(_.map((P,L)=>L)),g?$(!1):p()},w=g=>{if($(!1),s===g){p();return}p();const _=a.querySelector(`[data-kpi-slot-wrap="${g}"]`),P=a.querySelector(`[data-kpi-slot="${g}"]`);if(!_||!P)return;s=g,P.setAttribute("aria-expanded","true");const L=n[g],F=e.catalog.map(M=>{const C=M.key===L,q=!C&&n.includes(M.key),K=C?"Aktif":q?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${C?"is-active":""}"
            role="option"
            aria-selected="${C}"
            data-kpi-pop-pick="${l(M.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${l(M.shortTitle??M.title)}</span>
              ${K?`<span class="kpi-pop-tag ${C?"is-active":""}">${K}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${l(M.valueText)}</span>
          </button>
        `}).join("");r=document.createElement("div"),r.className="kpi-popover-backdrop",r.addEventListener("click",()=>p()),document.body.appendChild(r),o=document.createElement("div"),o.className="kpi-popover",o.setAttribute("role","dialog"),o.setAttribute("aria-label","Pilih variabel kartu"),o.innerHTML=`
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
    `,o.addEventListener("click",M=>{const C=M.target;if(!C)return;const q=C.closest("[data-kpi-pop-pick]");if(q!=null&&q.dataset.kpiPopPick){h(g,q.dataset.kpiPopPick,!1),P.focus();return}if(C.closest('[data-kpi-reset="pop"]')){A(!1),P.focus();return}C.closest('[data-kpi-close="pop"]')&&(p(),P.focus())}),_.appendChild(o)};c==null||c.addEventListener("click",()=>{p(),$(!0)}),c==null||c.addEventListener("keydown",g=>{(g.key==="Enter"||g.key===" ")&&(g.preventDefault(),p(),$(!0))}),u==null||u.addEventListener("click",g=>{const _=g.target;if(!_)return;const P=_.closest("[data-kpi-back-pick]");if(P!=null&&P.dataset.kpiBackPick){h(0,P.dataset.kpiBackPick,!0),c==null||c.focus();return}if(_.closest('[data-kpi-reset="hero"]')){A(!0),c==null||c.focus();return}_.closest('[data-kpi-close="hero"]')&&($(!1),c==null||c.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(g=>{g.addEventListener("click",()=>{const _=Number(g.dataset.kpiSlot??0);_>=1&&w(_)})});const E=g=>{if(!a.isConnected){x();return}const _=g.target;if(_){if(s!==null&&o&&!o.contains(_)){const P=a.querySelector(`[data-kpi-slot-wrap="${s}"]`);P!=null&&P.contains(_)||p()}d!=null&&d.classList.contains("is-flipped")&&!d.contains(_)&&$(!1)}},k=g=>{var _;if(!a.isConnected){x();return}if(g.key==="Escape")if(s!==null){const P=s;p(),(_=a.querySelector(`[data-kpi-slot="${P}"]`))==null||_.focus()}else d!=null&&d.classList.contains("is-flipped")&&($(!1),c==null||c.focus())},x=()=>{p(),document.removeEventListener("click",E),document.removeEventListener("keydown",k),Je===x&&(Je=null)};document.addEventListener("click",E),document.addEventListener("keydown",k),Je=x}function Zt(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,mobileSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,monInvoiceDrafts:null,monOpsTab:"ap",monArAging:null,monBankRecon:null,planMode:"forecast",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,planLiveSyncResult:null,planLiveSyncBusy:!1,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",openPeriodBasis:"prorata",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:Yn(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0,repWaPanelOpen:!1,repWaApproved:!1,repWaPreview:null,demoStatus:null,onboardingStatus:null,onboardingSubmitting:!1,adminTab:"users",adminAlertsSubTab:"rules",adminLlmSubTab:"profiles",adminContextEntries:[],adminContextLoading:!1,adminContextSaving:!1,adminContextError:null,adminContextEditingId:null,adminLlmTraces:null,adminTracesLoading:!1,adminTracesError:null,adminExpandedTraceId:null,adminKnowledgeDocs:[],adminKnowledgeLoading:!1,adminKnowledgeSaving:!1,adminKnowledgeError:null,adminSemanticVersion:"",adminSemanticMetrics:[],adminSemanticLoading:!1,adminSemanticError:null,adminUsers:[],adminEntities:[],adminLoading:!1,adminUserSearch:"",adminUserStatusFilter:"all",adminUserEntityFilter:"all",adminEntitySearch:"",adminEntityLevelFilter:"all",adminEntityStatusFilter:"all",adminLlmConfig:null,adminLlmProfiles:[],adminLlmChain:[],adminLlmProfilesLoading:!1,adminLlmTestingProfileId:null,adminLlmLoading:!1,adminLlmSaving:!1,adminLlmTesting:!1,adminLlmTestResult:null,adminAlertEntityId:"",adminWaSavingUserId:null,adminWaTestingUserId:null,adminUserSavingId:null,adminEditingScopeUserId:null,adminDrawer:null,adminModal:null,adminScheduler:null,adminSchedulerLoading:!1,adminSchedulerSaving:!1,adminSchedulerRunningJob:null,adminSchedulerDryRun:!0,adminBotStatus:null,adminBotStatusLoading:!1,notifDrawerOpen:!1,notifStatusFilter:"unread",notifCategoryFilter:"all",notifUnreadCount:0,notifItems:[],notifLoading:!1,notifEvaluating:!1,alertRulesCanEdit:!1,alertRulesIsCustomized:!1,alertRules:[],alertRulesLoading:!1,alertRulesSaving:!1,waBinding:null,contextSummary:null,contextSummaryLoading:!1,contextSummaryCollapsed:!1,closeChecklistCollapsed:!1,drilldownOpen:!1,drilldownLoading:!1,drilldownData:null,closeChecklist:null,investigatingAnomaly:!1,investigationResult:null,investigationError:null,entityContextNotes:[],entityNotesCollapsed:!0,entityNotesLoading:!1,entityNotesSaving:!1,entityNotesError:null,entityNoteEditingId:null,assistantOpen:!1,assistantClosing:!1,assistantSending:!1,assistantStepIndex:0,assistantThread:[],assistantLastContextKey:null,assistantExpandedCitationMsgId:null,assistantError:null,pendingApprovals:[],approvalsLoading:!1,approvalBusyCode:null,approvalSubmitting:!1}}function Be(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Te(e,a){var n;const t=Be(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function Qn(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Qt(e){return["monthly","quarterly","annual"]}function ei(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}const ai=["Membaca laporan Decimal","Mengecek varians dan catatan unit","Memverifikasi audit angka"],ti=[{label:"Ringkas varians BvA",text:"Ringkas varians BvA laba usaha pada periode aktif."},{label:"Cek lantai kas 14 hari",text:"Periksa status kas likuid dan batas aman kas 14 hari unit ini."},{label:"Delta beban terbesar",text:"Sebutkan pos beban dengan selisih terbesar terhadap anggaran."}],en={get_financial_statement_summary:"Ringkasan 5 Laporan",get_variance_findings:"Temuan Varians",get_account_drilldown_lines:"Rincian Jurnal Akun",get_cash_and_payables_status:"Kas & Utang Pemasok",get_ar_and_bank_recon_status:"Piutang & Rekonsiliasi Bank",get_entity_context_packet:"Konteks Entitas",compute_financial_metrics:"Kalkulator Metrik Decimal",compare_entities_metrics:"Bandingkan Antarunit",get_multi_period_trend:"Tren Multi-Periode",search_company_knowledge:"Pengetahuan Perusahaan"};function an(e){return en[e]??e.replace(/_/g," ")}function Et(e){return l(e).replace(/\n/g,"<br>")}function ni(e,a,t){if(!a||a.length===0)return"";const n=e.replace(/[^a-zA-Z0-9_-]/g,"-"),s=t?`<div class="assistant-citation-panel" id="ast-cite-panel-${l(n)}" role="region" aria-label="Rincian sumber bukti">
        ${a.map(o=>{const r=o.source_sha256?o.source_sha256.slice(0,8):"";return`
              <div class="assistant-citation-item">
                <div class="assistant-citation-item-top">
                  <span class="assistant-citation-tool">${l(an(o.tool))}</span>
                  ${r?`<span class="assistant-citation-sha tabular">SHA-256: ${l(r)}</span>`:""}
                </div>
                <div class="assistant-citation-meta tabular">${l(o.entity_id)} | ${l(o.period_id)}</div>
                <div class="assistant-citation-label">${l(o.label)}</div>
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
  `}function ii(e,a){if(e.role==="user")return`
      <div class="assistant-msg is-user">
        <div class="assistant-bubble">${Et(e.text)}</div>
        <span class="assistant-msg-time">${l(e.timestamp)}</span>
      </div>
    `;const t=e.audit_status==="verified"?'<span class="assistant-audit-badge">Teraudit Decimal</span>':e.blocked?'<span class="assistant-blocked-badge">Dibatasi Keamanan</span>':"",n=e.graph_used==="investigation_graph"&&e.tools_called&&e.tools_called.length>0?`<div class="assistant-tools-row" aria-label="Alat penelusuran yang dipanggil">${e.tools_called.map(r=>`<span class="assistant-tool-chip">${l(an(r))}</span>`).join("")}</div>`:"",s=[];e.llm_mode&&s.push(`Mode: ${e.llm_mode}`),e.source_sha256&&s.push(`SHA-256: ${e.source_sha256.slice(0,8)}`),e.security_category&&s.push(`Kategori: ${e.security_category}`);const o=s.length?`<div class="assistant-msg-footnote tabular">${l(s.join(" | "))}</div>`:"";return`
    <div class="assistant-msg is-bot">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Asisten veriFAT</span>
          ${t}
        </div>
        <div class="assistant-msg-copy tabular">${Et(e.text)}</div>
        ${n}
        ${ni(e.id,e.citations,a)}
        ${o}
      </div>
      <span class="assistant-msg-time">${l(e.timestamp)}</span>
    </div>
  `}function si(e){const a='<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';return`
    <div class="assistant-msg is-bot" id="assistant-loading-card" role="status" aria-live="polite">
      <div class="assistant-bubble assistant-loading-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Memproses Jawaban</span>
        </div>
        <div class="assistant-step-tracker">${ai.map((n,s)=>{const o=s<e,d=o?"is-done":s===e?"is-active":"",c=o?a:String(s+1);return`
      <div class="assistant-step-item ${d}" data-ast-step="${s}">
        <span class="assistant-step-mark" aria-hidden="true">${c}</span>
        <span>${s+1}. ${l(n)}</span>
      </div>
    `}).join("")}</div>
        <div class="assistant-skel-stack" aria-hidden="true">
          <div class="skel-dark-line w-85"></div>
          <div class="skel-dark-line w-65"></div>
          <div class="skel-dark-line h-block"></div>
        </div>
      </div>
    </div>
  `}function tn(e){var s;const a=!!((s=e.session)!=null&&s.is_demo),t=e.pendingApprovals.filter(o=>o.entity_id===e.entityId);if(t.length===0)return"";const n=t.map(o=>{const r=e.approvalBusyCode===o.ticket_code,d=a||!o.can_decide||r,c=a?"Mode Demo baca-saja":o.can_decide?"":o.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
        <div class="assistant-approval-card" data-dock-approval-card="${l(o.ticket_code)}">
          <div class="assistant-approval-top">
            <span class="assistant-approval-code tabular">${l(o.ticket_code)}</span>
            <span class="assistant-approval-type">${l(ei(o.action_type))}</span>
          </div>
          <p class="assistant-approval-summary">${l(o.summary_label)}</p>
          ${c?`<p class="assistant-approval-reason">${l(c)}</p>`:""}
          <div class="assistant-approval-actions">
            <button
              type="button"
              class="assistant-apr-btn is-approve"
              data-dock-approval-decision="approve"
              data-ticket-code="${l(o.ticket_code)}"
              ${d?"disabled":""}
              ${r?'aria-busy="true"':""}
            >${r?"Memproses...":"Setujui"}</button>
            <button
              type="button"
              class="assistant-apr-btn is-reject"
              data-dock-approval-decision="reject"
              data-ticket-code="${l(o.ticket_code)}"
              ${d?"disabled":""}
              ${r?'aria-busy="true"':""}
            >${r?"Memproses...":"Tolak"}</button>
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
  `}function li(e,a){return e.kind==="context_switch"?`
      <div class="assistant-context-divider" role="separator" data-ctx-switch="${l(e.id)}">
        <span>Konteks layar beralih ke: <strong>${l(e.entity_name)}</strong> | <span class="tabular">${l(e.period_label)}</span></span>
      </div>
    `:ii(e,a===e.id)}function nn(e){var d;const a=((d=Be(e))==null?void 0:d.entity_name)??e.entityId,t=Ke(e.period,e.cycle),n=`
    <div class="assistant-msg is-bot assistant-welcome">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Asisten veriFAT</span>
          <span class="assistant-context-pill">Konteks Aktif</span>
        </div>
        <p class="assistant-msg-copy">Tanyakan varians anggaran, posisi kas likuid, tagihan jatuh tempo, atau catatan konteks untuk <strong>${l(a)}</strong> pada periode <strong>${l(t)}</strong>.</p>
      </div>
    </div>
  `,s=e.assistantThread.map(c=>li(c,e.assistantExpandedCitationMsgId)).join(""),o=e.assistantSending?si(e.assistantStepIndex):"",r=e.assistantError?`<div class="assistant-error-box" role="alert">${l(e.assistantError)}</div>`:"";return`${n}${s}${o}${r}`}function oi(e){if(!e.session)return"";const a=Be(e),t=(a==null?void 0:a.entity_name)??e.entityId,n=Ve(e.cycle),s=Ke(e.period,e.cycle),o=e.assistantOpen,r=e.assistantClosing,d=e.assistantSending,c=o?"assistant-panel is-open":r?"assistant-panel is-closing":"assistant-panel",u=d?"Jawaban sedang diproses. Pengiriman pesan berikutnya dibuka setelah selesai.":"Enter untuk kirim, Shift+Enter baris baru, Escape untuk menutup.";return`
    <div class="assistant-dock-root no-print" id="assistant-dock-root">
      <button
        type="button"
        class="assistant-launcher ${o?"is-hidden":""}"
        id="assistant-launcher"
        aria-expanded="${o}"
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
        class="${c}"
        id="assistant-panel"
        role="dialog"
        aria-modal="false"
        aria-labelledby="assistant-title"
        aria-hidden="${!o}"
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
              ${d?'disabled aria-busy="true"':""}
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
          <span class="assistant-ctx-chip">${l(t)}</span>
          <span class="assistant-ctx-chip">${l(n)}</span>
          <span class="assistant-ctx-chip tabular">${l(s)}</span>
        </div>

        <div class="assistant-approval-slot" id="assistant-approval-slot">${tn(e)}</div>

        <div
          class="assistant-messages assistant-stagger-3"
          id="assistant-messages"
          role="log"
          aria-live="polite"
          aria-label="Riwayat percakapan asisten"
        >
          ${nn(e)}
        </div>

        <div class="assistant-quick-chips assistant-stagger-4" aria-label="Pertanyaan cepat">
          ${ti.map(m=>`<button type="button" class="assistant-chip" data-assistant-prompt="${l(m.text)}" ${d?'disabled aria-busy="true"':""}>${l(m.label)}</button>`).join("")}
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
              ${d?'disabled aria-busy="true"':""}
            ></textarea>
            <button
              type="submit"
              class="assistant-send-btn"
              id="assistant-send-btn"
              aria-label="${d?"Memproses pertanyaan":"Kirim pertanyaan"}"
              ${d?'disabled aria-busy="true"':""}
            >${d?"Memproses...":"Kirim"}</button>
          </form>
          <p class="assistant-composer-hint ${d?"is-busy":""}" id="assistant-composer-hint" role="status" aria-live="polite">${l(u)}</p>
        </div>
      </aside>
    </div>
  `}function Re(e,a){const t=document.getElementById("assistant-dock-root"),n=document.getElementById("assistant-launcher"),s=document.getElementById("assistant-panel"),o=document.getElementById("assistant-context-bar"),r=document.getElementById("assistant-messages"),d=document.getElementById("assistant-input"),c=document.getElementById("assistant-send-btn"),u=document.getElementById("btn-assistant-new-thread"),m=document.getElementById("assistant-composer-hint");if(!t||!n||!s||!r||!d||!c||!m)return!1;const y=e.assistantOpen,$=e.assistantClosing,p=e.assistantSending;if(n.classList.toggle("is-hidden",y),n.setAttribute("aria-expanded",String(y)),s.classList.toggle("is-open",y),s.classList.toggle("is-closing",!y&&$),s.setAttribute("aria-hidden",String(!y)),o){const h=Be(e),A=(h==null?void 0:h.entity_name)??e.entityId,w=Ve(e.cycle),E=Ke(e.period,e.cycle);o.innerHTML=`
      <span class="assistant-ctx-chip">${l(A)}</span>
      <span class="assistant-ctx-chip">${l(w)}</span>
      <span class="assistant-ctx-chip tabular">${l(E)}</span>
    `}const f=document.getElementById("assistant-approval-slot");return f&&(f.innerHTML=tn(e)),r.innerHTML=nn(e),(a==null?void 0:a.scrollBottom)!==!1&&(r.scrollTop=r.scrollHeight),d.disabled=p,c.disabled=p,u&&(u.disabled=p,p?u.setAttribute("aria-busy","true"):u.removeAttribute("aria-busy")),c.textContent=p?"Memproses...":"Kirim",c.setAttribute("aria-label",p?"Memproses pertanyaan":"Kirim pertanyaan"),p?(d.setAttribute("aria-busy","true"),c.setAttribute("aria-busy","true")):(d.removeAttribute("aria-busy"),c.removeAttribute("aria-busy")),t.querySelectorAll(".assistant-chip").forEach(h=>{h.disabled=p,p?h.setAttribute("aria-busy","true"):h.removeAttribute("aria-busy")}),m.textContent=p?"Jawaban sedang diproses. Pengiriman pesan berikutnya dibuka setelah selesai.":"Enter untuk kirim, Shift+Enter baris baru, Escape untuk menutup.",m.classList.toggle("is-busy",p),!0}function ri(e,a,t){const n=e.querySelector("#assistant-launcher"),s=e.querySelector("#btn-assistant-close"),o=e.querySelector("#btn-assistant-new-thread"),r=e.querySelector("#assistant-form"),d=e.querySelector("#assistant-input");n==null||n.addEventListener("click",()=>{t.onToggleAssistant(!0)}),s==null||s.addEventListener("click",()=>{t.onToggleAssistant(!1)}),o==null||o.addEventListener("click",()=>{a.assistantSending||t.onResetAssistantThread()});const c=()=>{if(a.assistantSending)return;const y=(d==null?void 0:d.value.trim())??"";if(!y){d==null||d.focus();return}d&&(d.value=""),t.onSendAssistantMessage(y)};r==null||r.addEventListener("submit",y=>{y.preventDefault(),!a.assistantSending&&c()}),d==null||d.addEventListener("keydown",y=>{if(y.key==="Enter"&&!y.shiftKey){if(y.preventDefault(),a.assistantSending)return;c()}}),e.querySelectorAll(".assistant-chip").forEach(y=>{y.addEventListener("click",()=>{var p;if(a.assistantSending)return;const $=((p=y.dataset.assistantPrompt)==null?void 0:p.trim())??"";$&&t.onSendAssistantMessage($)})});const u=e.querySelector("#assistant-approval-slot");u==null||u.addEventListener("click",y=>{var h;const $=(h=y.target)==null?void 0:h.closest("[data-dock-approval-decision]");if(!$||$.disabled)return;const p=$.dataset.ticketCode,f=$.dataset.dockApprovalDecision;!p||f!=="approve"&&f!=="reject"||t.onDecideApproval(p,f,"")});const m=e.querySelector("#assistant-messages");m==null||m.addEventListener("click",y=>{var f;const $=(f=y.target)==null?void 0:f.closest("[data-citation-toggle]");if(!$)return;const p=$.dataset.citationToggle;p&&t.onToggleAssistantCitation(p)}),m&&(m.scrollTop=m.scrollHeight)}function di(e,a=[]){return Array.from({length:e},(t,n)=>`<div class="skel skel-line" style="width:${a[n%a.length]??"100%"};"></div>`).join("")}function bt(){return`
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
  `}function De(e=4,a=4,t="Memuat data tabel..."){const n=Math.max(1,Math.min(12,e)),s=Math.max(2,Math.min(8,a)),o=Array.from({length:n},(r,d)=>{const c=Array.from({length:s},(u,m)=>`<div class="skel skel-line" style="width:${m===0?"78%":(d+m)%2===0?"62%":"48%"};"></div>`).join("");return`<div class="skel-table-row" style="grid-template-columns:repeat(${s}, minmax(0, 1fr));">${c}</div>`}).join("");return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(t)}</span>
      <div class="skel-table">${o}</div>
    </div>
  `}function ia(e=3,a="Memuat data..."){const t=["54%","92%","78%","86%","64%"];return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(a)}</span>
      <div class="card skel-card-pad">
        ${di(Math.max(1,Math.min(8,e)),t)}
      </div>
    </div>
  `}function ci(e="Ringkasan"){return`
    <div class="skel-ctx-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Menyusun ringkasan konteks teraudit untuk ${l(e)}...</span>
      <div class="skel skel-line" style="width:62%; height:14px; margin-bottom:12px;"></div>
      <div class="ctx-summary-grid">
        ${Array.from({length:3},()=>`
          <div class="ctx-summary-item">
            <div class="skel skel-line" style="width:55%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:22px; margin-top:8px;"></div>
            <div class="skel skel-line" style="width:88%; height:11px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
    </div>
  `}function ui(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat arsip laporan resmi...</span>
      ${bt()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:18px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:18px; margin-bottom:12px;"></div>
        ${De(4,5,"Memuat baris laporan...")}
      </div>
    </div>
  `}function pi(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat paket Laporan Resmi Direksi...</span>
      <div class="skel-tabs">
        ${Array.from({length:6},(e,a)=>`<div class="skel skel-pill" style="width:${a===0?112:96}px;"></div>`).join("")}
      </div>
      ${bt()}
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
  `}function mi(){return`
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
  `}function bi(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat data kas likuid dan daftar tagihan pemasok...</span>
      <div class="skel-pulse-grid">
        ${Array.from({length:4},()=>`
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:56%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:20px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
      ${bt()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:16px; margin-bottom:12px;"></div>
        ${De(4,5,"Memuat daftar tagihan...")}
      </div>
    </div>
  `}function gi(){return`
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
        ${De(5,6,"Memuat matriks 12 bulan...")}
      </div>
    </div>
  `}const gt='<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';function sn(e,a){const t=e.contextSummary,n=e.contextSummaryCollapsed;if(!t&&!e.contextSummaryLoading)return"";const s=t!=null&&t.source_sha256?t.source_sha256.slice(0,8):"",o=n?`Buka Ringkasan Konteks (${a})`:`Lipat Ringkasan Konteks (${a})`;let r="";if(e.contextSummaryLoading&&!t)r=ci(a);else if(t){const c=(t.highlights??[]).slice(0,3).map(u=>{const m=I(u.delta_idr??null),y=I(u.delta_pct??null);let $='<span class="val-na">n.a.</span>';if(m!==null||y!==null){const f=ue(m!==null?m:y??0,!0,u.higher_is_better),h=[];if(m!==null){const A=m>0?"+":"";h.push(`${A}${G(u.delta_idr??null)}`)}y!==null&&h.push(`(${se(y,!0)})`),$=`<span class="${f}">${l(h.join(" "))}</span>`}return`
          <div class="ctx-summary-item">
            <div class="ctx-summary-item-top">
              <span class="ctx-summary-lbl">${l(u.label)}</span>
              <span class="badge">${l(u.comparator_basis)}</span>
            </div>
            <div class="ctx-summary-val">${l(G(u.value_idr))}</div>
            <div class="ctx-summary-vs">
              <span>${l(u.comparator_basis)}:</span>
              ${$}
            </div>
            <p class="ctx-summary-exp">${l(u.explanation)}</p>
          </div>
        `}).join("");r=`
      <p class="ctx-summary-headline">${l(t.headline)}</p>
      ${c?`<div class="ctx-summary-grid">${c}</div>`:""}
    `}return`
    <section class="ctx-summary-card no-print ${n?"is-collapsed":""}" id="card-context-summary" aria-labelledby="ctx-summary-title">
      <div class="ctx-summary-head">
        <div class="ctx-summary-title-wrap">
          <span class="ctx-summary-kicker" id="ctx-summary-title">Ringkasan Konteks (${l(a)})</span>
          ${t?`<span class="badge is-ok" title="Hash sumber ${l(t.source_sha256)}">Terverifikasi SHA-256${s?` (${l(s)})`:""}</span>`:""}
        </div>
        <button
          type="button"
          class="btn collapse-chevron-btn"
          id="btn-toggle-ctx-summary"
          aria-expanded="${!n}"
          aria-controls="ctx-summary-body"
          aria-label="${l(o)}"
          title="${l(o)}"
        >
          ${gt}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="ctx-summary-body" aria-hidden="${n}">
        <div class="collapse-panel-inner">${r}</div>
      </div>
    </section>
  `}function fi(e,a=""){const t=document.getElementById("card-context-summary"),n=document.getElementById("btn-toggle-ctx-summary"),s=document.getElementById("ctx-summary-body");if(!t||!n||!s)return!1;t.classList.toggle("is-collapsed",e),n.setAttribute("aria-expanded",String(!e)),s.setAttribute("aria-hidden",String(e));const o=e?`Buka Ringkasan Konteks${a?` (${a})`:""}`:`Lipat Ringkasan Konteks${a?` (${a})`:""}`;return n.setAttribute("aria-label",o),n.setAttribute("title",o),!0}function ln(e,a,t){var n;(n=e.querySelector("#btn-toggle-ctx-summary"))==null||n.addEventListener("click",()=>{t.onToggleContextSummary(!a.contextSummaryCollapsed)})}function vi(e){return e==="publish_report"?"Penerbitan Laporan Resmi":"Pengesahan Koreksi"}function yi(e){if(!e)return"n.a.";const a=pe(e),t=/T(\d{2}:\d{2})/.exec(e);return t?`${a} ${t[1]}`:a}function hi(e,a){var n;const t=(n=e.session)==null?void 0:n.scopes.find(s=>s.entity_id===a);return(t==null?void 0:t.entity_name)??a}const ki={ap_due:"Utang Pemasok (AP)",ar_due:"Piutang Klien (AR)",cash_floor:"Batas Aman Kas 14 Hari",cost_spike:"Lonjakan Biaya >5%",consolidation:"Selisih Eliminasi Grup",daily_digest:"Ringkasan Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan",sync_warning:"Peringatan Sinkronisasi Data"};function _i(e){const a=Math.max(0,e.notifUnreadCount),t=e.pendingApprovals.length,n=a+t,s=n>99?"99+":String(n);return`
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
  `}function Pt(e){const a=document.getElementById("btn-notif-bell"),t=document.getElementById("notif-backdrop"),n=document.getElementById("notif-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function $i(e){var d;const a=!!((d=e.session)!=null&&d.is_demo),t=e.notifDrawerOpen?"is-open":"",n=[{key:"unread",label:"Belum Dibaca"},{key:"all",label:"Semua"},{key:"snoozed",label:"Ditunda"},{key:"resolved",label:"Selesai"}],s=c=>{const u=e.approvalBusyCode===c.ticket_code,m=a||!c.can_decide||u,y=c.ticket_code.replace(/[^a-zA-Z0-9_-]/g,"-"),$=hi(e,c.entity_id),p=a?"Mode Demo baca-saja":c.can_decide?"":c.cannot_decide_reason||"Anda tidak dapat memutuskan tiket ini.";return`
      <article class="notif-approval-card" data-approval-card="${l(c.ticket_code)}">
        <div class="notif-item-top">
          <span class="notif-approval-code tabular">${l(c.ticket_code)}</span>
          <span class="badge is-accent">${l(vi(c.action_type))}</span>
        </div>
        <div class="notif-title">${l(c.summary_label)}</div>
        <div class="notif-approval-meta">
          <span><strong>Entitas:</strong> ${l($)} (${l(Ve(c.cycle))} ${l(Ke(c.period_id,c.cycle))})</span>
          <span><strong>Pengaju:</strong> ${l(c.requested_by)}</span>
          <span><strong>Batas waktu:</strong> <span class="tabular">${l(yi(c.expires_at))}</span></span>
        </div>
        ${p?`<p class="notif-approval-reason" role="note">${l(p)}</p>`:""}
        <div class="field notif-approval-note-field">
          <label for="apr-note-${l(y)}">Catatan Keputusan (Opsional)</label>
          <input
            id="apr-note-${l(y)}"
            type="text"
            maxlength="500"
            placeholder="Tambahkan catatan persetujuan atau penolakan..."
            data-approval-note="${l(c.ticket_code)}"
            ${m?"disabled":""}
          >
        </div>
        <div class="notif-actions">
          <button
            type="button"
            class="btn btn-primary"
            data-approval-decision="approve"
            data-ticket-code="${l(c.ticket_code)}"
            ${m?"disabled":""}
            ${u?'aria-busy="true"':""}
          >${u?"Memproses...":"Setujui"}</button>
          <button
            type="button"
            class="btn admin-btn-danger"
            data-approval-decision="reject"
            data-ticket-code="${l(c.ticket_code)}"
            ${m?"disabled":""}
            ${u?'aria-busy="true"':""}
          >${u?"Memproses...":"Tolak"}</button>
        </div>
      </article>
    `},o=e.pendingApprovals.length>0?`<section class="notif-approval-section" id="notif-approval-section" aria-labelledby="notif-approval-heading">
          <div class="notif-approval-section-head">
            <h3 id="notif-approval-heading" class="notif-approval-heading">Menunggu Persetujuan</h3>
            <span class="badge is-warn tabular">${e.pendingApprovals.length} tiket</span>
          </div>
          ${e.pendingApprovals.map(s).join("")}
        </section>`:"",r=(e.notifLoading||e.approvalsLoading)&&e.notifItems.length===0&&e.pendingApprovals.length===0?ia(4,"Memuat daftar notifikasi..."):e.notifItems.length===0?'<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>':e.notifItems.map(c=>{const u=c.severity==="high"?'<span class="badge is-danger">Prioritas Tinggi</span>':c.severity==="medium"?'<span class="badge is-warn">Perlu Tindak Lanjut</span>':'<span class="badge is-ok">Informasi</span>',m=c.status==="unread"?"Belum Dibaca":c.status==="snoozed"?`Ditunda${c.snoozed_until?` hingga ${c.snoozed_until.slice(0,16).replace("T"," ")}`:""}`:c.status==="resolved"?"Selesai":"Sudah Dibaca",$=I(c.amount_idr??null)!==null?`<strong>${l(G(c.amount_idr??null))}</strong>`:"",p=c.due_date?`<span>Jatuh tempo: ${l(c.due_date)}</span>`:"";return`
              <article class="notif-item ${c.status==="unread"?"is-unread":""} ${c.status==="resolved"?"is-resolved":""}" data-notif-id="${l(c.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${l(ki[c.category]??c.category)}</span>
                  ${u}
                </div>
                <div class="notif-title">${l(c.title)}</div>
                <p class="notif-summary">${l(c.summary)}</p>
                ${$||p?`<div class="notif-meta">${$}${p}</div>`:""}
                <div class="subline" style="margin:0; font-size:0.74rem;">Status: ${l(m)}</div>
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
        ${o}
        ${r}
      </div>
    </aside>
  `}function wi(e,a,t){var n,s,o,r,d;(n=e.querySelector("#btn-notif-bell"))==null||n.addEventListener("click",c=>{c.stopPropagation(),t.onToggleNotifDrawer(!a.notifDrawerOpen)}),(s=e.querySelector("#btn-close-notif"))==null||s.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),(o=e.querySelector("#notif-backdrop"))==null||o.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),e.querySelectorAll("[data-notif-status]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.notifStatus;u&&t.onChangeNotifFilter(u,a.notifCategoryFilter)})}),(r=e.querySelector("#sel-notif-category"))==null||r.addEventListener("change",c=>{const u=c.target.value;t.onChangeNotifFilter(a.notifStatusFilter,u)}),(d=e.querySelector("#btn-eval-alerts"))==null||d.addEventListener("click",()=>{t.onEvaluateAlerts()}),e.querySelectorAll("[data-notif-act]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.nid,m=c.dataset.notifAct;!u||!m||t.onActNotification(u,m==="snooze"?{action:"snooze",snooze_hours:24}:{action:m})})}),e.querySelectorAll("[data-approval-decision]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.ticketCode,m=c.dataset.approvalDecision;if(!u||m!=="approve"&&m!=="reject")return;const y=c.closest("[data-approval-card]"),$=y==null?void 0:y.querySelector("[data-approval-note]"),p=($==null?void 0:$.value.trim())??"";t.onDecideApproval(u,m,p)})})}const Si=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function on(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function xi(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Ai(e,a,t){var r,d,c,u,m,y;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `;const s=$=>{e.querySelectorAll("[data-wiz-panel]").forEach(p=>{p.style.display=Number(p.dataset.wizPanel)===$?"":"none"}),e.querySelectorAll("[data-wiz-pill]").forEach(p=>{const f=Number(p.dataset.wizPill);p.classList.toggle("is-active",f===$),p.classList.toggle("is-done",f<$)})},o=()=>{const $=[];return e.querySelectorAll("[data-onb-row]").forEach(p=>{const f=g=>{var _;return((_=p.querySelector(`[data-onb-f="${g}"]`))==null?void 0:_.value.trim())??""},h=f("entity_id"),A=f("entity_name");if(!h||!A)return;const w=f("entity_level")==="branch"?"branch":"unit",E=w==="branch"&&f("parent_entity_id")||null,k=f("reporting_scope")==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",x=f("wa_aliases").split(",").map(g=>g.trim().toLowerCase()).filter(Boolean);$.push({entity_id:h,entity_name:A,sector:f("sector")||"other_sector",entity_level:w,parent_entity_id:E,reporting_scope:k,min_cash_floor_days:14,wa_aliases:x,erp_branch_code:f("erp_branch_code")||null})}),$};(r=e.querySelector("#btn-onb-next-1"))==null||r.addEventListener("click",()=>{s(2)}),(d=e.querySelector("#btn-onb-back-2"))==null||d.addEventListener("click",()=>s(1)),(c=e.querySelector("#btn-onb-next-2"))==null||c.addEventListener("click",()=>{var w,E,k;const $=((w=e.querySelector("#onb-company-id"))==null?void 0:w.value.trim())??"",p=((E=e.querySelector("#onb-company-name"))==null?void 0:E.value.trim())??"",f=((k=e.querySelector("#onb-admin-user"))==null?void 0:k.value.trim())??"",h=o(),A=e.querySelector("#onb-review-summary");A&&(A.innerHTML=`
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${l(p)} (${l($)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${l(f)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${h.length}):</strong> ${h.map(x=>`${l(x.entity_name)} [${x.entity_level==="branch"?"Cabang":"Unit"}]`).join(", ")||"Belum ada entitas"}</p>
      `),s(3)}),(u=e.querySelector("#btn-onb-back-3"))==null||u.addEventListener("click",()=>s(2)),(m=e.querySelector("#btn-onb-add-entity"))==null||m.addEventListener("click",()=>{const $=e.querySelector("#onb-entities-list"),p=$==null?void 0:$.querySelector("[data-onb-row]");if(!$||!p)return;const f=p.cloneNode(!0),h=$.querySelectorAll("[data-onb-row]").length;f.dataset.onbRow=String(h),f.querySelectorAll("[data-onb-f]").forEach(A=>{A.tagName==="INPUT"&&(A.value="")}),$.appendChild(f)}),(y=e.querySelector("#onboarding-form"))==null||y.addEventListener("submit",async $=>{var k,x,g,_,P,L;$.preventDefault();const p=((k=e.querySelector("#onb-company-id"))==null?void 0:k.value.trim())??"",f=((x=e.querySelector("#onb-company-name"))==null?void 0:x.value.trim())??"",h=((g=e.querySelector("#onb-admin-user"))==null?void 0:g.value.trim())??"",A=((_=e.querySelector("#onb-admin-name"))==null?void 0:_.value.trim())??"",w=((P=e.querySelector("#onb-admin-pass"))==null?void 0:P.value)??"",E=o();await((L=t.onBootstrapOnboarding)==null?void 0:L.call(t,{company_id:p,company_name:f,currency_code:"IDR",fiscal_year_start_month:1,admin_username:h,admin_full_name:A,admin_password:w,entities:E}))})}function Ei(e,a,t){var o,r,d;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
        ${(o=a.demoStatus)!=null&&o.demo_enabled?`<div style="margin-top:18px; padding-top:16px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:8px;">
                 <p class="subline" style="margin:0; font-weight:600; color:var(--ink);">Coba Demo (Baca Saja)</p>
                 <div style="display:flex; gap:8px; flex-wrap:wrap;">
                   <button type="button" class="btn" id="btn-demo-cfo">Direktur Keuangan</button>
                   <button type="button" class="btn" id="btn-demo-analyst">Analis Unit</button>
                 </div>
               </div>`:""}
      </section>
    </main>
  `,(r=e.querySelector("#btn-demo-cfo"))==null||r.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"cfo")}),(d=e.querySelector("#btn-demo-analyst"))==null||d.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"analyst")});const s=e.querySelector("#login-form");s==null||s.addEventListener("submit",async c=>{c.preventDefault();const u=e.querySelector("#inp-username"),m=e.querySelector("#inp-password"),y=e.querySelector("#btn-login-submit"),$=(u==null?void 0:u.value.trim())??"",p=(m==null?void 0:m.value)??"";if($.length<2||p.length<6){const f=e.querySelector(".feedback-banner");if(f)f.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const h=document.createElement("div");h.className="feedback-banner is-error",h.setAttribute("role","alert"),h.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",s.before(h)}u==null||u.focus();return}y&&(y.disabled=!0,y.textContent="Memverifikasi sesi..."),await t.onLogin($,p)})}function Pi(e,a,t,n,s=!1){var C,q,K,Z,Q,X,N,z,ee,ie,U;const o=a.session;if(!o){if(a.onboardingStatus&&!a.onboardingStatus.initialized&&!((C=a.demoStatus)!=null&&C.demo_enabled)){Ai(e,a,t);return}Ei(e,a,t);return}const r=Be(a),d=Qt(),c=r&&r.periods.length>0?r.periods:Si,u=Gt(c,a.cycle),m=a.activeTab==="monitoring",y=a.activeTab==="planning",$=a.activeTab==="admin",p=((q=a.workspace)==null?void 0:q.report.checks)??[],f=p.filter(T=>T.passed).length,h=m?`<span class="badge is-ok">Rentang aktif: ${l(pe(a.monStartDate))} s.d. ${l(pe(a.monEndDate))}</span>`:y?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:p.length>0?`<span class="badge ${(K=a.workspace)!=null&&K.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${f}/${p.length}${(Z=a.workspace)!=null&&Z.report.ready?" Cocok":""}</span>`:`<span class="badge">${l(Ve(a.cycle))}</span>`,A=T=>T.is_group||T.entity_level==="group"?"Grup":T.entity_level==="branch"?T.reporting_scope==="pnl_cash_only"?"Cabang | L/R & Kas":"Cabang":T.has_children&&(T.children_count??0)>0?`Unit | ${T.children_count} Cabang`:"Unit",w=o.scopes.map(T=>{const W=T.company_id===a.companyId&&T.entity_id===a.entityId;return`
        <button type="button" class="unit-opt${T.entity_level==="branch"?" is-branch":""}" role="menuitemradio" data-popover-scope="${l(T.company_id)}::${l(T.entity_id)}" aria-checked="${W}">
          <span class="unit-opt-name">${l(T.entity_name)}</span>
          <span class="badge ${W?"is-ok":""}">${l(A(T))}</span>
        </button>
      `}).join(""),E=u.map(T=>`<option value="${l(T.value)}" ${T.value===a.period?"selected":""}>${l(T.label)}</option>`).join(""),k=d.map(T=>`<button type="button" class="seg-btn" data-ctx-cycle="${T}" aria-pressed="${T===a.cycle}">${l(Ve(T))}</button>`).join(""),x=m||y||$?`<div class="ctx-right">${h}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${k}</div>
        </div>
        <div class="field">
          <label for="ctx-period">Periode</label>
          <select id="ctx-period">${E}</select>
        </div>
        <div class="ctx-right">${h}</div>
      </div>
    `,g=$?`Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${o.company_id}`:m?`${(r==null?void 0:r.entity_name)??a.entityId} | Rentang ${pe(a.monStartDate)} s.d. ${pe(a.monEndDate)}`:y?`${(r==null?void 0:r.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(r==null?void 0:r.entity_name)??a.entityId} | ${Ke(a.period,a.cycle)} | Siklus ${Ve(a.cycle)}`,_=a.feedback?`is-${a.feedback.tone}`:"",P=a.feedback?`<div class="feedback-banner ${_}" role="status" aria-live="polite" aria-atomic="true"><span>${l(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',L={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",reporting:"Laporan Resmi Direksi",admin:"Pengaturan Admin dan Entitas"},F=o.scopes.map(T=>{const W=T.company_id===a.companyId&&T.entity_id===a.entityId,v=T.entity_level==="branch";return`<button type="button" class="btn ${W?"btn-primary":""}${v?" is-branch":""}" style="width:100%; justify-content:space-between;${v?" padding-left:24px;":""}" data-sheet-scope="${l(T.company_id)}::${l(T.entity_id)}"><span>${l(T.entity_name)}</span><span>${l(A(T))}</span></button>`}).join("");e.innerHTML=`
    <div class="app-canvas-shell" id="app-shell">
      <header class="focus-nav" role="banner">
        <div class="focus-nav-inner">
          <div class="focus-brand">
            <div class="brand-mark" aria-hidden="true">vF</div>
            <div>
              <span class="brand-name">veriFAT</span>
              <span class="brand-sub">${l(o.company_id)}</span>
            </div>
          </div>

          <nav class="nav-tabs" role="tablist" aria-label="Ruang kerja utama">
            <button type="button" role="tab" class="nav-tab" data-ws="monitoring" aria-selected="${a.activeTab==="monitoring"}">Monitoring Harian</button>
            <button type="button" role="tab" class="nav-tab" data-ws="planning" aria-selected="${a.activeTab==="planning"}">Anggaran &amp; Prakiraan</button>
            <button type="button" role="tab" class="nav-tab" data-ws="analyst" aria-selected="${a.activeTab==="analyst"}">Ruang Analis</button>
            <button type="button" role="tab" class="nav-tab" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan Resmi</button>
            ${o.is_admin&&!o.is_demo?`<button type="button" role="tab" class="nav-tab" data-ws="admin" aria-selected="${a.activeTab==="admin"}">Admin</button>`:""}
          </nav>

          <div class="nav-right-cluster">
            ${_i(a)}
            <div class="nav-actions">
              <div class="unit-menu-wrap" id="unit-menu-wrap">
                <button
                  type="button"
                  class="unit-trigger"
                  id="btn-unit-popover"
                  aria-expanded="${a.unitPopoverOpen}"
                  aria-haspopup="menu"
                  aria-controls="unit-popover-menu"
                  title="${l((r==null?void 0:r.entity_name)??a.entityId)}"
                >
                  <span class="unit-trigger-text">${l((r==null?void 0:r.entity_name)??a.entityId)}</span>
                  <span class="unit-caret" aria-hidden="true">&#9662;</span>
                </button>
                <div class="unit-popover ${a.unitPopoverOpen?"is-open":""}" id="unit-popover-menu" role="menu" aria-label="Pemilih entitas bisnis">
                  ${w}
                </div>
              </div>
              ${o.is_demo?'<span class="badge is-warn" id="badge-demo-readonly">Mode Demo (Baca Saja)</span>':""}
              <span class="nav-user" title="${l(o.full_name)}">${l(o.full_name)}</span>
              <button type="button" class="btn" id="btn-logout">Keluar</button>
            </div>
          </div>
        </div>
      </header>

      <section class="tonal-band" aria-label="Bilah konteks ruang kerja">
        <div class="tonal-inner">
          <div class="title-bar">
            <h1>${l(L[a.activeTab])}</h1>
            <p class="subline">${l(g)}</p>
          </div>
          ${x}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${P}
        <div id="workspace-slot" class="${s?"ws-enter":""}"></div>
      </main>

      <footer class="foot">
        <span>veriFAT Web | ${l(o.company_id)}</span>
        <span>Warna hijau menunjukkan kinerja membaik, merah menunjukkan penurunan. Tanda "n.a." berarti data pembanding belum tersedia.</span>
      </footer>
    </div>

    <nav class="mobile-bottom-bar" aria-label="Navigasi ponsel">
      <button type="button" class="mob-btn" data-ws="monitoring" aria-selected="${a.activeTab==="monitoring"}">Monitoring</button>
      <button type="button" class="mob-btn" data-ws="planning" aria-selected="${a.activeTab==="planning"}">Anggaran</button>
      <button type="button" class="mob-btn" data-ws="analyst" aria-selected="${a.activeTab==="analyst"}">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${a.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Unit</button>
    </nav>

    ${$i(a)}
    ${oi(a)}

    <div class="sheet-backdrop ${a.mobileSheetOpen?"is-open":""}" id="sheet-backdrop" aria-hidden="${!a.mobileSheetOpen}"></div>
    <div class="mobile-sheet ${a.mobileSheetOpen?"is-open":""}" id="mobile-unit-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-sheet-title" aria-hidden="${!a.mobileSheetOpen}">
      <div class="card-head">
        <h2 id="mob-sheet-title">Pilih Entitas Bisnis</h2>
        <button type="button" class="btn" id="btn-close-sheet">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${F}
      </div>
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span class="subline">${l(o.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `,(Q=e.querySelector("#btn-unit-popover"))==null||Q.addEventListener("click",T=>{T.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(X=e.querySelector("#btn-logout"))==null||X.addEventListener("click",()=>void t.onLogout()),(N=e.querySelector("#btn-mob-logout"))==null||N.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(T=>{T.addEventListener("click",()=>{const W=T.dataset.ws;t.onSelectTab(W)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(T=>{T.addEventListener("click",()=>{const W=T.dataset.popoverScope??T.dataset.sheetScope??"",[v,B]=W.split("::");v&&B&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(v,B))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(T=>{T.addEventListener("click",()=>{const W=T.dataset.ctxCycle;W&&t.onSelectCycle(W)})}),(z=e.querySelector("#ctx-period"))==null||z.addEventListener("change",T=>{t.onSelectPeriod(T.target.value)}),(ee=e.querySelector("#btn-mob-sheet"))==null||ee.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(ie=e.querySelector("#btn-close-sheet"))==null||ie.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(U=e.querySelector("#sheet-backdrop"))==null||U.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),wi(e,a,t),ri(e,a,t);const M=e.querySelector("#workspace-slot");M&&n(M)}const rn=["read","edit","approve","run","publish"],dn={read:"Baca",edit:"Ubah",approve:"Setuju",run:"Cek",publish:"Terbit"},cn=[{value:"fnb_hospitality",label:"Kuliner & Hospitalitas"},{value:"retail_trading",label:"Ritel & Perdagangan"},{value:"services_b2b",label:"Jasa B2B"},{value:"logistics_distribution",label:"Logistik & Distribusi"},{value:"property_leasing",label:"Properti & Sewa"},{value:"manufacturing_light",label:"Manufaktur Ringan"},{value:"agriculture_processing",label:"Agribisnis & Pengolahan"},{value:"digital_commerce",label:"Niaga Digital"},{value:"healthcare_clinic",label:"Kesehatan & Klinik"},{value:"other_sector",label:"Sektor Lainnya"}],Li=new Map(cn.map(e=>[e.value,e.label])),Ga={primary:"Utama",fallback:"Cadangan",standby:"Siaga"},lt={gemini:"Gemini (AI Studio)",ollama:"Ollama Lokal",deterministic:"Mode Deterministik"},Ci=[{value:"auto",label:"Otomatis (sesuai hak akses)"},{value:"executive",label:"Direktur / Eksekutif (Ringkasan grup)"},{value:"unit_manager",label:"Manajer Unit (Unit dan cabang anak)"},{value:"branch_head",label:"Kepala Cabang (Fokus cabang)"}],Ti={auto:"Otomatis",executive:"Eksekutif",unit_manager:"Manajer Unit",branch_head:"Kepala Cabang"},ft=[{key:"daily_cash",field:"digest_daily_cash",label:"Kas Harian",shortLabel:"Kas Harian"},{key:"urgent_bills",field:"digest_urgent_bills",label:"Tagihan Jatuh Tempo & AP/AR",shortLabel:"Tagihan"},{key:"weekly_cash",field:"digest_weekly_cash",label:"Ringkasan Kas Mingguan",shortLabel:"Mingguan"},{key:"monthly_report",field:"digest_monthly_report",label:"Laporan Tutup Buku Bulanan",shortLabel:"Bulanan"}],un=[{rule_key:"ap_due_urgent",label:"Utang Pemasok Jatuh Tempo (AP)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"ar_due_urgent",label:"Piutang Klien Jatuh Tempo (AR)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"cash_floor_warning",label:"Peringatan Batas Aman Kas 14 Hari",enabled:!0,schedule_wib:"08:00",threshold_days:14,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"spend_price_spike",label:"Lonjakan Biaya Operasional",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:"5.00",channels:["web","whatsapp"]},{rule_key:"daily_digest",label:"Ringkasan Harian Kas dan Tagihan",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:null,channels:["web","whatsapp"]}],Ri=[{value:1,label:"Senin"},{value:2,label:"Selasa"},{value:3,label:"Rabu"},{value:4,label:"Kamis"},{value:5,label:"Jumat"},{value:6,label:"Sabtu"},{value:7,label:"Minggu"}],Lt={sync:"Sinkronisasi Data",daily_alerts:"Pengingat Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan"};function Di(e){return e==="branch_head"?{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!1}:{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0}}function pn(e){if(e.wa_preferences)return e.wa_preferences;const a=e.scopes.some(n=>n.is_group_scope),t=e.scopes.length;return{recipient_role_profile:"auto",digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0,effective_mode:a||t>1?"multi":"single",effective_entity_count:t}}function mn(e){const a=e.filter(r=>(r.entity_level??"unit")!=="branch").sort((r,d)=>r.entity_id.localeCompare(d.entity_id)),t=e.filter(r=>(r.entity_level??"unit")==="branch").sort((r,d)=>r.entity_id.localeCompare(d.entity_id)),n=new Map;for(const r of t){const d=r.parent_entity_id??"",c=n.get(d)??[];c.push(r),n.set(d,c)}const s=[],o=new Set;for(const r of a){s.push({entity:r,depth:0}),o.add(r.entity_id);for(const d of n.get(r.entity_id)??[])s.push({entity:d,depth:1}),o.add(d.entity_id)}for(const r of t)o.has(r.entity_id)||s.push({entity:r,depth:1});return s}function Bi(e){const a=new Map(e.map(t=>[t.rule_key,t]));return un.map(t=>{const n=a.get(t.rule_key);return n?{...t,...n}:{...t}})}function ma(e){if(!e)return"Belum ada";const a=new Date(e);if(Number.isNaN(a.getTime()))return e.slice(0,16);const t=n=>String(n).padStart(2,"0");return`${a.getFullYear()}-${t(a.getMonth()+1)}-${t(a.getDate())} ${t(a.getHours())}:${t(a.getMinutes())}`}function Mi(e){var y,$;const a=e.adminUsers.filter(p=>p.is_active&&!p.is_demo).length,t=e.adminUsers.filter(p=>!p.is_demo).length,n=e.adminEntities.filter(p=>p.is_active).length,s=e.adminEntities.filter(p=>(p.entity_level??"unit")==="unit").length,o=e.adminEntities.filter(p=>(p.entity_level??"unit")==="branch").length,r=e.adminLlmProfiles.find(p=>p.role==="primary"),d=r?lt[r.provider]:e.adminLlmConfig?lt[e.adminLlmConfig.provider]:"Mode Deterministik",c=(r==null?void 0:r.model_name)??((y=e.adminLlmConfig)==null?void 0:y.model_name)??"deterministic",u=e.adminUsers.filter(p=>!!p.wa_bound&&!p.is_demo).length,m=($=e.adminBotStatus)!=null&&$.device_connected?"Gateway terhubung":"Gateway belum aktif";return`
    <section class="admin-kpi-strip" aria-label="Ringkasan Administrasi">
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Operator Aktif</span>
        <strong class="admin-kpi-value tabular">${a} / ${t}</strong>
        <span class="admin-kpi-meta">Akun operasional non-demo</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Entitas Aktif</span>
        <strong class="admin-kpi-value tabular">${n}</strong>
        <span class="admin-kpi-meta">${s} unit induk, ${o} cabang</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Penyedia LLM Utama</span>
        <strong class="admin-kpi-value">${l(d)}</strong>
        <span class="admin-kpi-meta">${l(c)}</span>
      </div>
      <div class="admin-kpi-card">
        <span class="admin-kpi-label">Penerima WhatsApp Tertaut</span>
        <strong class="admin-kpi-value tabular">${u}</strong>
        <span class="admin-kpi-meta">${l(m)}</span>
      </div>
    </section>
  `}function Ii(e,a,t){const n=new Map(t.map(o=>[o.entity_id,o]));return[{id:e,label:`Konsolidasi Grup (${e})`,isGroup:!0,depth:0},...mn(a).map(({entity:o,depth:r})=>({id:o.entity_id,label:`${r>0?"Cabang: ":""}${o.entity_name}`,isGroup:!1,depth:r}))].map(o=>{const r=n.get(o.id),d=new Set((r==null?void 0:r.permissions)??[]),c=o.depth>0?' style="padding-left:18px;"':"";return`
        <tr data-scope-row="${l(o.id)}" data-is-group="${o.isGroup?"1":"0"}">
          <td${c}>
            <strong>${l(o.label)}</strong>
            <div class="muted" style="font-size:0.71rem;">${l(o.id)}</div>
          </td>
          ${rn.map(u=>{const m=d.has(u)?"checked":"";return`
              <td>
                <input
                  type="checkbox"
                  data-matrix-ent="${l(o.id)}"
                  data-matrix-perm="${u}"
                  data-matrix-group="${o.isGroup?"1":"0"}"
                  ${m}
                  aria-label="${l(dn[u])} untuk ${l(o.label)}"
                />
              </td>
            `}).join("")}
        </tr>
      `}).join("")}function Fi(e){const a=new Map;return e.querySelectorAll("input[data-matrix-ent]").forEach(t=>{if(!t.checked)return;const n=t.dataset.matrixEnt??"",s=t.dataset.matrixPerm,o=t.dataset.matrixGroup==="1";if(!n)return;const r=a.get(n)??{isGroup:o,perms:new Set};r.perms.add(s),r.perms.add("read"),a.set(n,r)}),Array.from(a.entries()).map(([t,n])=>({entity_id:t,is_group_scope:n.isGroup,permissions:Array.from(n.perms)}))}function ji(e){const a=e.adminDrawer;if(!a)return"";let t="",n="",s="Simpan",o="admin-drawer-form";if(a.kind==="user_create"||a.kind==="user_edit"){const r=a.kind==="user_edit",d=r?e.adminUsers.find(c=>c.user_id===a.targetId)??null:null;if(r&&!d)return"";t=r?`Ubah Operator: ${d.username}`:"Tambah Operator",s=r?"Simpan Perubahan":"Tambah Operator",o="admin-user-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field">
          <label for="adm-drw-username">Nama Pengguna</label>
          <input id="adm-drw-username" name="username" type="text" required minlength="2" maxlength="80" value="${l((d==null?void 0:d.username)??"")}" ${r?"disabled":""} placeholder="mis. manajer_ritel" />
        </div>
        <div class="admin-form-field">
          <label for="adm-drw-fullname">Nama Lengkap</label>
          <input id="adm-drw-fullname" name="full_name" type="text" required minlength="2" maxlength="120" value="${l((d==null?void 0:d.full_name)??"")}" placeholder="Nama tampilan operator" />
        </div>
        <div class="admin-form-field is-full">
          <label for="adm-drw-password">${r?"Reset Kata Sandi (opsional)":"Kata Sandi Awal"}</label>
          <input id="adm-drw-password" name="password" type="password" ${r?"":"required"} minlength="6" maxlength="128" autocomplete="new-password" placeholder="${r?"Kosongkan jika tidak ingin mengganti kata sandi":"Minimal 6 karakter"}" />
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
              ${rn.map(c=>`<th>${l(dn[c])}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Ii(e.companyId,e.adminEntities,(d==null?void 0:d.scopes)??[])}
          </tbody>
        </table>
      </div>
    `}else if(a.kind==="entity_create"||a.kind==="entity_edit"){const r=a.kind==="entity_edit",d=r?e.adminEntities.find(m=>m.entity_id===a.targetId)??null:null;if(r&&!d)return"";const c=(d==null?void 0:d.entity_level)==="branch"?"branch":"unit",u=e.adminEntities.filter(m=>(m.entity_level??"unit")==="unit"&&m.entity_id!==(d==null?void 0:d.entity_id));t=r?`Ubah Entitas: ${d.entity_id}`:"Tambah Entitas",s=r?"Simpan Perubahan":"Tambah Entitas",o="admin-entity-drawer-form",n=`
      <div class="admin-form-grid">
        <div class="admin-form-field">
          <label for="adm-ent-id">Kode Entitas</label>
          <input id="adm-ent-id" name="entity_id" type="text" required pattern="^[a-z][a-z0-9_]{2,63}$" value="${l((d==null?void 0:d.entity_id)??"")}" ${r?"disabled":""} placeholder="mis. bu_05_distribusi" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-name">Nama Entitas</label>
          <input id="adm-ent-name" name="entity_name" type="text" required minlength="2" maxlength="120" value="${l((d==null?void 0:d.entity_name)??"")}" placeholder="Nama bisnis lengkap" />
        </div>
        <div class="admin-form-field">
          <label for="adm-ent-sector">Sektor Bisnis</label>
          <select id="adm-ent-sector" name="sector" required>
            ${cn.map(m=>`<option value="${m.value}" ${((d==null?void 0:d.sector)??"retail_trading")===m.value?"selected":""}>${l(m.label)}</option>`).join("")}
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
            ${u.map(m=>`<option value="${l(m.entity_id)}" ${(d==null?void 0:d.parent_entity_id)===m.entity_id?"selected":""}>${l(m.entity_name)} (${l(m.entity_id)})</option>`).join("")}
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
    `}else if(a.kind==="llm_create"||a.kind==="llm_edit"){const r=a.kind==="llm_edit",d=r?e.adminLlmProfiles.find(m=>m.profile_id===a.targetId)??null:null;if(r&&!d)return"";const c=(d==null?void 0:d.provider)??"gemini",u=!!(d!=null&&d.is_system_default);t=r?`Ubah Profil LLM: ${d.profile_name}`:"Tambah Profil LLM",s=r?"Simpan Profil":"Tambah Profil",o="admin-llm-drawer-form",n=`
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
          ${r&&(d!=null&&d.has_api_key)?'<label class="admin-check-row" style="margin-top:4px;"><input type="checkbox" name="clear_api_key" /> <span>Hapus kunci API tersimpan dari database</span></label>':'<p class="admin-form-hint">Kunci API tidak pernah ditampilkan kembali secara utuh setelah disimpan.</p>'}
        </div>
      </div>
    `}else if(a.kind==="wa_bind"){const r=e.adminUsers.find(c=>c.user_id===a.targetId)??null;if(!r)return"";const d=pn(r);t=r.wa_bound?`Ubah Tautan WhatsApp: ${r.username}`:`Tautkan WhatsApp: ${r.username}`,s=r.wa_bound?"Simpan Tautan":"Tautkan WhatsApp",o="admin-wa-drawer-form",n=`
      <div class="admin-form-field">
        <label for="adm-wa-phone">Nomor WhatsApp (Format E.164)</label>
        <input id="adm-wa-phone" name="whatsapp_e164" type="tel" autocomplete="off" ${r.wa_bound?"":"required"} placeholder="${r.wa_bound?`Tersimpan (${r.wa_masked_number}). Isi hanya jika ganti nomor.`:"+6281234567890"}" />
        <p class="admin-form-hint">Nomor dienkripsi Fernet dan hanya ditampilkan tersamarkan pada daftar penerima.</p>
      </div>
      <div class="admin-form-field">
        <label for="adm-wa-profile">Profil Peran Penerima</label>
        <select id="adm-wa-profile" name="recipient_role_profile">
          ${Ci.map(c=>`<option value="${c.value}" ${d.recipient_role_profile===c.value?"selected":""}>${l(c.label)}</option>`).join("")}
        </select>
      </div>
      <div class="admin-form-field">
        <label>Pilihan Laporan Otomatis WhatsApp</label>
        ${ft.map(c=>`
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
        <form id="${o}" class="admin-side-panel-body" data-target-id="${l(a.targetId??"")}" style="margin:0;">
          ${n}
          <div class="admin-side-panel-foot" style="margin: auto -20px -18px -20px;">
            <button class="btn" type="button" id="btn-cancel-admin-drawer">Batal</button>
            <button class="btn btn-primary" type="submit">${l(s)}</button>
          </div>
        </form>
      </aside>
    </div>
  `}function Ki(e){const a=e.adminModal;if(!a)return"";let t="",n="Konfirmasi",s=!1,o="";switch(a.kind){case"user_deactivate":t=`Operator ${a.label} tidak dapat masuk ke veriFAT Web sampai diaktifkan kembali. Seluruh sesi aktif akan dicabut.`,n="Nonaktifkan",s=!0;break;case"user_reactivate":t=`Aktifkan kembali akun operator ${a.label} beserta cakupan akses terakhirnya?`,n="Aktifkan";break;case"user_delete":t=`Hapus permanen operator ${a.label}? Tindakan ini hanya tersedia untuk akun tanpa riwayat audit atau transaksi.`,n="Hapus Permanen",s=!0;break;case"entity_archive":t=`Entitas ${a.label} akan diarsipkan dan disembunyikan dari daftar operasional aktif. Data historis tetap terjaga.`,n="Arsipkan",s=!0;break;case"entity_reactivate":t=`Aktifkan kembali entitas ${a.label} pada registri operasional dan konsolidasi grup?`,n="Aktifkan";break;case"entity_delete":t=`Hapus permanen entitas ${a.label}? Tindakan ini akan menghapus konfigurasi disk serta baris dim_entity di DuckDB.`,n="Hapus Permanen",s=!0;break;case"llm_delete":t=`Hapus profil LLM ${a.label}? Tindakan ini tidak dapat dibatalkan.`,n="Hapus Profil",s=!0;break;case"llm_reset":t="Seluruh penyedia LLM eksternal akan dipindahkan ke status Siaga dan sistem kembali memakai Mode Deterministik.",n="Reset ke Deterministik",s=!0;break;case"alert_reset":t=`Kembalikan 5 aturan pengingat entitas ${a.label} ke pengaturan bawaan sistem?`,n="Reset ke Bawaan",s=!0;break;case"alert_clone":{const r=e.adminEntities.filter(d=>d.entity_id!==a.targetId&&d.is_active);t=`Pilih entitas sasaran yang akan menerima salinan 5 aturan pengingat dari ${a.label}.`,n="Salin Aturan",o=r.length?`<div class="admin-clone-list">${r.map(d=>`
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
          ${o}
        </div>
        <div class="admin-modal-foot">
          <button class="btn" type="button" id="btn-cancel-admin-modal">Batal</button>
          <button class="btn ${s?"admin-btn-danger":"btn-primary"}" type="button" id="btn-confirm-admin-modal">${l(n)}</button>
        </div>
      </div>
    </div>
  `}function Ui(e){const a=e.adminUserSearch.trim().toLowerCase(),t=e.adminUsers.filter(s=>!(e.adminUserStatusFilter==="active"&&!s.is_active||e.adminUserStatusFilter==="inactive"&&s.is_active||e.adminUserEntityFilter!=="all"&&!s.scopes.some(o=>o.entity_id===e.adminUserEntityFilter||o.entity_id==="*")||a&&!`${s.username} ${s.full_name}`.toLowerCase().includes(a))),n=e.adminLoading?De(5,5):t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Tidak ada operator yang sesuai filter.</td></tr>':t.map(s=>{var m;const o=s.user_id===((m=e.session)==null?void 0:m.user_id),r=!s.is_demo&&!s.has_audit_history&&!o,d=s.scopes.length?s.scopes.slice(0,3).map(y=>`<span class="admin-pill-neutral" title="${l(y.permissions.join(", "))}">${l(y.is_group_scope?"Grup":y.entity_id)}</span>`).join(" ")+(s.scopes.length>3?` <span class="muted">+${s.scopes.length-3}</span>`:""):'<span class="muted">Belum ada</span>',c=s.is_demo?'<span class="admin-pill-warn">Demo Baca-Saja</span>':s.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>',u=s.is_demo?'<span class="muted" style="font-size:0.78rem;">Terkunci sistem</span>':`
                <div class="admin-action-group">
                  <button class="btn btn-sm" type="button" id="btn-edit-user-${l(s.user_id)}" data-admin-user-edit="${l(s.user_id)}">Ubah</button>
                  ${o?"":`<button class="btn btn-sm ${s.is_active?"admin-btn-danger":""}" type="button" data-admin-user-toggle="${l(s.user_id)}" data-next-active="${s.is_active?"0":"1"}" data-label="${l(s.username)}">${s.is_active?"Nonaktifkan":"Aktifkan"}</button>`}
                  ${r?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-user-delete="${l(s.user_id)}" data-label="${l(s.username)}">Hapus</button>`:""}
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
  `}function Oi(e){const a=e.adminEntitySearch.trim().toLowerCase(),t=e.adminEntities.filter(o=>{const r=o.entity_level??"unit";return!(e.adminEntityLevelFilter!=="all"&&r!==e.adminEntityLevelFilter||e.adminEntityStatusFilter==="active"&&!o.is_active||e.adminEntityStatusFilter==="archived"&&o.is_active||a&&!`${o.entity_id} ${o.entity_name} ${o.sector}`.toLowerCase().includes(a))}),n=mn(t),s=e.adminLoading?De(6,5):n.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Tidak ada entitas bisnis yang sesuai filter.</td></tr>':n.map(({entity:o,depth:r})=>{const d=(o.entity_level??"unit")==="branch"?"Cabang":"Unit Induk",c=Li.get(o.sector)??o.sector,u=!o.has_children&&!o.has_financial_data,m=o.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Arsip</span>';return`
              <tr>
                <td${r>0?' style="padding-left:24px;"':""}>
                  <strong>${l(o.entity_name)}</strong>
                  <div class="muted" style="font-size:0.76rem;">${l(o.entity_id)}${o.erp_branch_code?` | ERP: ${l(o.erp_branch_code)}`:""}</div>
                </td>
                <td><span class="admin-pill-neutral">${l(d)}</span>${o.parent_entity_id?`<div class="muted" style="font-size:0.72rem;margin-top:2px;">Induk: ${l(o.parent_entity_id)}</div>`:""}</td>
                <td>${l(c)}</td>
                <td class="tabular">${o.min_cash_floor_days} hari</td>
                <td>${m}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" id="btn-edit-entity-${l(o.entity_id)}" data-admin-entity-edit="${l(o.entity_id)}">Ubah</button>
                    <button class="btn btn-sm ${o.is_active?"admin-btn-danger":""}" type="button" data-admin-entity-toggle="${l(o.entity_id)}" data-next-active="${o.is_active?"0":"1"}" data-label="${l(o.entity_name)}">${o.is_active?"Arsipkan":"Aktifkan"}</button>
                    ${u?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-entity-delete="${l(o.entity_id)}" data-label="${l(o.entity_name)}">Hapus</button>`:""}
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
  `}const za={company_profile:"Profil Perusahaan",policy:"Kebijakan Internal",glossary:"Glosarium Istilah",business_rule:"Aturan Bisnis"},Wa={sop:"SOP",policy:"Kebijakan",kpi_target:"Target KPI",meeting_note:"Notulen Rapat",contract:"Kontrak"};function qi(e,a){var n;if(!a)return"Grup";const t=e.adminEntities.find(s=>s.entity_id===a)??((n=e.session)==null?void 0:n.scopes.find(s=>s.entity_id===a));return t?t.entity_name:a}function Ni(e){const a=e.adminLlmProfiles,t=e.adminLlmChain,n=t.length?t.map((o,r)=>{const d=r===0,c=o.role==="primary"?"Utama":o.role==="fallback"?"Cadangan":"Deterministik";return`${r>0?'<span class="admin-llm-chain-arrow">&gt;</span>':""}<span class="admin-llm-chain-step ${d?"is-primary":""}">${l(c)}: ${l(o.profile_name)} (${l(o.model_name)})</span>`}).join(""):'<span class="admin-llm-chain-step is-primary">Deterministik: Mode Deterministik</span>',s=e.adminLlmProfilesLoading?De(6,3):a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada profil LLM tersimpan.</td></tr>':a.map(o=>{const r=o.role==="primary"?`<span class="admin-pill-active">${Ga[o.role]}</span>`:o.role==="fallback"?`<span class="admin-pill-warn">${Ga[o.role]}</span>`:`<span class="admin-pill-neutral">${Ga[o.role]}</span>`,d=o.provider==="gemini"?o.has_api_key?`<span>${l(o.api_key_masked)}</span><div class="muted" style="font-size:0.72rem;">Sumber: ${l(o.api_key_source)}</div>`:'<span class="admin-pill-err">Belum diisi</span>':o.provider==="ollama"?`<span class="muted">${l(o.base_url||"http://127.0.0.1:11434")}</span>`:'<span class="muted">Tidak diperlukan</span>',c=o.last_test_ok===!0?`<span class="admin-pill-ok">Berhasil (${o.last_test_latency_ms??0} ms)</span><div class="muted" style="font-size:0.71rem;">${l(ma(o.last_test_at))}</div>`:o.last_test_ok===!1?`<span class="admin-pill-err">Gagal</span><div class="muted" style="font-size:0.71rem;">${l(ma(o.last_test_at))}</div>`:'<span class="muted">Belum diuji</span>',u=!o.is_system_default&&o.role!=="primary",m=e.adminLlmTestingProfileId===o.profile_id;return`
              <tr>
                <td>
                  <strong>${l(o.profile_name)}</strong>
                  ${o.is_system_default?'<div class="muted" style="font-size:0.72rem;">Bawaan sistem</div>':""}
                </td>
                <td>
                  <div>${l(lt[o.provider])}</div>
                  <div class="muted" style="font-size:0.74rem;">${l(o.model_name)}</div>
                </td>
                <td>${r}</td>
                <td>${d}</td>
                <td class="tabular">${o.max_daily_calls>0?`${o.calls_today} / ${o.max_daily_calls}`:"Tanpa batas"}</td>
                <td>${c}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" data-admin-llm-test="${l(o.profile_id)}" ${m?"disabled":""}>${m?"Menguji...":"Uji"}</button>
                    <button class="btn btn-sm" type="button" id="btn-edit-llm-${l(o.profile_id)}" data-admin-llm-edit="${l(o.profile_id)}">Ubah</button>
                    ${u?`<button class="btn btn-sm admin-btn-danger" type="button" data-admin-llm-delete="${l(o.profile_id)}" data-label="${l(o.profile_name)}">Hapus</button>`:""}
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
  `}function Hi(e){const a=e.adminContextEntries,t=e.adminContextEditingId?a.find(s=>s.entry_id===e.adminContextEditingId)??null:null,n=e.adminContextLoading&&a.length===0?De(6,3):e.adminContextError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminContextError)}</span><button class="btn" type="button" id="btn-reload-admin-context">Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada entri konteks perusahaan. Tambahkan profil, kebijakan, glosarium, atau aturan bisnis melalui formulir di atas.</td></tr>':a.map(s=>`
                <tr data-admin-ctx-row="${l(s.entry_id)}">
                  <td><span class="admin-pill-active">${l(za[s.category]??s.category)}</span></td>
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
              ${Object.keys(za).map(s=>`<option value="${s}" ${((t==null?void 0:t.category)??"company_profile")===s?"selected":""}>${l(za[s])}</option>`).join("")}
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
  `}function Gi(e){const a=e.adminLlmTraces;if(e.adminTracesLoading&&!a)return`<div class="admin-section-card">${ia(3,"Memuat kuota dan jejak LLM...")}</div>`;if(e.adminTracesError&&!a)return`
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
    `;const t=a.quota,n=a.summary,s=t.allowed?'<span class="admin-pill-ok">Kuota Tersedia</span>':'<span class="admin-pill-err">Batas Tercapai</span>',o=a.traces.length===0?'<tr><td colspan="10" class="muted" style="text-align:center;padding:20px;">Belum ada jejak panggilan LLM yang tercatat.</td></tr>':a.traces.slice(0,50).map(r=>{const d=Array.isArray(r.steps)?r.steps:[],c=d.length>0,u=c&&e.adminExpandedTraceId===r.trace_id,y=`trace-steps-${r.trace_id.replace(/[^a-zA-Z0-9_-]/g,"-")}`,$=c?`<button
                type="button"
                class="btn admin-trace-toggle-btn"
                data-toggle-trace="${l(r.trace_id)}"
                aria-expanded="${u?"true":"false"}"
                aria-controls="${l(y)}"
              >Rincian (${l(String(d.length))})</button>`:'<span class="muted">0 langkah</span>',p=u?`<tr class="admin-trace-detail-row" id="${l(y)}" data-trace-detail="${l(r.trace_id)}">
                <td colspan="10">
                  <div class="admin-trace-steps-box" role="region" aria-label="Rincian langkah eksekusi jejak ${l(r.trace_id)}">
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
                        ${d.map(f=>{const h=f.tool_name?en[f.tool_name]??f.tool_name.replace(/_/g," "):"n.a.",A=String(f.status||"").toLowerCase(),w=A==="ok"||A==="success"||A==="passed"?`<span class="admin-pill-ok">${l(f.status)}</span>`:A==="error"||A==="failed"?`<span class="admin-pill-err">${l(f.status)}</span>`:`<span class="admin-pill-neutral">${l(f.status||"n.a.")}</span>`;return`
                              <tr>
                                <td class="num tabular">${l(String(f.step_index))}</td>
                                <td>${l(f.node||"n.a.")}</td>
                                <td>${l(h)}</td>
                                <td>${l(f.entity_id||"n.a.")}</td>
                                <td class="num tabular">${l(String(f.latency_ms))}</td>
                                <td>${w}</td>
                                <td class="muted">${f.error_code?l(f.error_code):"n.a."}</td>
                              </tr>
                            `}).join("")}
                      </tbody>
                    </table>
                  </div>
                </td>
              </tr>`:"";return`
            <tr data-trace-row="${l(r.trace_id)}">
              <td class="tabular" style="white-space:nowrap;">${l(ma(r.created_at))}</td>
              <td>${l(r.channel)}</td>
              <td>
                <div>${l(r.provider)}</div>
                <div class="muted" style="font-size:0.72rem;">${l(r.model_name)}</div>
              </td>
              <td>${l(r.graph_name)}</td>
              <td class="num tabular">${l(String(r.latency_ms))}</td>
              <td class="num tabular">${l(String(r.prompt_tokens_est))} / ${l(String(r.completion_tokens_est))}</td>
              <td>${r.audit_passed?'<span class="admin-pill-ok">Lolos</span>':'<span class="admin-pill-err">Gagal</span>'}</td>
              <td>${r.fallback_used?'<span class="admin-pill-warn">Ya</span>':'<span class="admin-pill-neutral">Tidak</span>'}</td>
              <td class="muted">${r.error_code?l(r.error_code):"n.a."}</td>
              <td>${$}</td>
            </tr>
            ${p}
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
          <tbody>${o}</tbody>
        </table>
      </div>
    </div>
  `}function zi(e){const a=e.adminKnowledgeDocs,t=e.adminSemanticMetrics,n=e.adminKnowledgeLoading&&a.length===0?De(6,3):e.adminKnowledgeError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminKnowledgeError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada dokumen pengetahuan perusahaan. Tambahkan SOP, kebijakan, target KPI, notulen rapat, atau kontrak melalui formulir di atas.</td></tr>':a.map(r=>{const d=qi(e,r.entity_id),c=r.entity_id?"admin-pill-neutral":"admin-pill-ok";return`
                <tr data-admin-kdoc-row="${l(r.doc_id)}">
                  <td><span class="admin-pill-active">${l(Wa[r.doc_type]??r.doc_type)}</span></td>
                  <td>
                    <strong>${l(r.title)}</strong>
                    ${r.source_ref?`<div class="muted" style="font-size:0.74rem; margin-top:2px;">Sumber: ${l(r.source_ref)}</div>`:""}
                  </td>
                  <td><span class="${c}">${l(d)}</span></td>
                  <td class="num tabular">${l(String(r.chunk_count))}</td>
                  <td>
                    <div class="tabular" style="font-size:0.78rem; white-space:nowrap;">${l(ma(r.updated_at))}</div>
                    <div class="muted" style="font-size:0.72rem;">Oleh ${l(r.updated_by)}</div>
                  </td>
                  <td>
                    <button
                      class="btn admin-btn-danger"
                      type="button"
                      data-admin-kdoc-delete="${l(r.doc_id)}"
                      ${e.adminKnowledgeSaving?"disabled":""}
                    >Hapus</button>
                  </td>
                </tr>
              `}).join(""),s=e.adminSemanticLoading&&t.length===0?De(5,3):e.adminSemanticError?`<tr><td colspan="5"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminSemanticError)}</span><button class="btn" type="button" data-reload-admin-knowledge>Muat Ulang</button></div></td></tr>`:t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada metrik terdaftar pada kamus metrik resmi.</td></tr>':t.map(r=>{const d=r.group_account_codes.length>0?`<div class="admin-chip-wrap">${r.group_account_codes.map(u=>`<span class="admin-code-chip tabular">${l(u)}</span>`).join("")}</div>`:'<span class="val-na">n.a.</span>',c=r.synonyms.length>0?l(r.synonyms.join(", ")):'<span class="val-na">n.a.</span>';return`
                <tr data-semantic-metric="${l(r.key)}">
                  <td><strong>${l(r.label)}</strong></td>
                  <td class="tabular"><span class="admin-code-chip">${l(r.key)}</span></td>
                  <td>${d}</td>
                  <td><div class="admin-semantic-formula">${l(r.formula)}</div></td>
                  <td><div class="admin-semantic-synonyms">${c}</div></td>
                </tr>
              `}).join(""),o=e.adminEntities.filter(r=>r.is_active).map(r=>`<option value="${l(r.entity_id)}">${l(r.entity_name)}</option>`).join("");return`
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
              ${Object.keys(Wa).map(r=>`<option value="${r}">${l(Wa[r])}</option>`).join("")}
            </select>
          </div>
          <div class="admin-form-field">
            <label for="adm-kdoc-entity">Cakupan Entitas</label>
            <select id="adm-kdoc-entity" name="entity_id">
              <option value="">Grup (Seluruh Unit)</option>
              ${o}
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
  `}function Wi(e){const a=e.adminLlmSubTab,t=a==="profiles"?Ni(e):a==="context"?Hi(e):a==="knowledge"?zi(e):Gi(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan LLM, Konteks, Dokumen, dan Jejak">
      <button class="admin-subtab-btn ${a==="profiles"?"is-active":""}" type="button" role="tab" aria-selected="${a==="profiles"?"true":"false"}" data-admin-llm-subtab="profiles">Profil Penyedia</button>
      <button class="admin-subtab-btn ${a==="context"?"is-active":""}" type="button" role="tab" aria-selected="${a==="context"?"true":"false"}" data-admin-llm-subtab="context">Konteks Perusahaan (Lapis 1)</button>
      <button class="admin-subtab-btn ${a==="traces"?"is-active":""}" type="button" role="tab" aria-selected="${a==="traces"?"true":"false"}" data-admin-llm-subtab="traces">Kuota & Jejak LLM</button>
      <button class="admin-subtab-btn ${a==="knowledge"?"is-active":""}" type="button" role="tab" aria-selected="${a==="knowledge"?"true":"false"}" data-admin-llm-subtab="knowledge">Dokumen & Kamus</button>
    </div>
    ${t}
  `}function Vi(e){var s;const a=e.adminAlertEntityId||((s=e.adminEntities[0])==null?void 0:s.entity_id)||e.entityId||e.companyId,t=Bi(e.alertRules),n=e.alertRulesIsCustomized?'<span class="admin-pill-active">Kustom</span>':'<span class="admin-pill-neutral">Bawaan</span>';return`
    <div class="admin-section-card">
      <div class="admin-toolbar">
        <div class="admin-toolbar-filters">
          <select id="admin-alert-entity-select" aria-label="Pilih entitas aturan pengingat">
            ${e.adminEntities.map(o=>`<option value="${l(o.entity_id)}" ${a===o.entity_id?"selected":""}>${l(o.entity_name)} (${l(o.entity_id)})</option>`).join("")}
          </select>
          ${n}
        </div>
        <div class="admin-toolbar-actions">
          <button class="btn btn-sm" type="button" id="btn-open-clone-alerts" data-source-entity="${l(a)}">Salin ke Unit Lain</button>
          <button class="btn btn-sm admin-btn-danger" type="button" id="btn-open-reset-alerts" data-target-entity="${l(a)}">Reset ke Bawaan</button>
        </div>
      </div>
      ${e.alertRulesLoading?ia(3):`
            <form id="admin-alert-rules-form" data-entity-id="${l(a)}">
              <div class="admin-rules-grid">
                ${t.map(o=>`
                      <div class="admin-rule-card" data-rule-key="${l(o.rule_key)}">
                        <div class="admin-rule-card-head">
                          <strong>${l(o.label)}</strong>
                          <label class="admin-check-row" style="gap:6px;">
                            <input type="checkbox" name="enabled_${l(o.rule_key)}" ${o.enabled?"checked":""} />
                            <span>Aktif</span>
                          </label>
                        </div>
                        <div class="admin-form-grid">
                          <div class="admin-form-field">
                            <label>Jadwal WIB</label>
                            <input type="time" name="schedule_${l(o.rule_key)}" value="${l(o.schedule_wib)}" required />
                          </div>
                          ${o.threshold_days!==null&&o.threshold_days!==void 0?`<div class="admin-form-field">
                                  <label>Ambang (Hari)</label>
                                  <input type="number" min="0" max="90" name="days_${l(o.rule_key)}" value="${l(String(o.threshold_days))}" />
                                </div>`:o.threshold_pct!==null&&o.threshold_pct!==void 0?`<div class="admin-form-field">
                                    <label>Ambang (%)</label>
                                    <input type="number" min="0" max="100" step="0.5" name="pct_${l(o.rule_key)}" value="${l(String(o.threshold_pct))}" />
                                  </div>`:'<div class="admin-form-field"><label>Ambang</label><input type="text" disabled value="Ringkasan rutin" /></div>'}
                        </div>
                        <div class="admin-check-row">
                          <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" name="ch_web_${l(o.rule_key)}" ${o.channels.includes("web")?"checked":""} /> Web</label>
                          <label style="display:flex;align-items:center;gap:5px;"><input type="checkbox" name="ch_wa_${l(o.rule_key)}" ${o.channels.includes("whatsapp")?"checked":""} /> WhatsApp</label>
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
  `}function Ji(e){const a=e.adminUsers.filter(n=>!n.is_demo);return`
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
          <tbody>${a.length?a.map(n=>{const s=pn(n),o=ft.filter(d=>s[d.field]).map(d=>d.shortLabel).join(", "),r=e.adminWaTestingUserId===n.user_id;return`
            <tr>
              <td>
                <strong>${l(n.username)}</strong>
                <div class="muted" style="font-size:0.76rem;">${l(n.full_name)}</div>
              </td>
              <td>${n.wa_bound?`<span class="admin-pill-active">${l(n.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
              <td>${l(Ti[s.recipient_role_profile])}</td>
              <td>${o?l(o):'<span class="muted">Tidak ada</span>'}</td>
              <td>
                <div class="admin-action-group">
                  <button class="btn btn-sm" type="button" id="btn-wa-bind-${l(n.user_id)}" data-admin-wa-open="${l(n.user_id)}">${n.wa_bound?"Ubah":"Tautkan"}</button>
                  ${n.wa_bound?`<button class="btn btn-sm" type="button" data-admin-wa-test="${l(n.user_id)}" ${r?"disabled":""}>${r?"Mengirim...":"Kirim Uji"}</button>
                         <button class="btn btn-sm admin-btn-danger" type="button" data-admin-wa-unbind="${l(n.user_id)}" data-label="${l(n.username)}">Cabut</button>`:""}
                </div>
              </td>
            </tr>
          `}).join(""):'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Belum ada operator operasional.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `}function Yi(e){var r;const a=e.adminBotStatus,t=(a==null?void 0:a.status)==="active"?'<span class="admin-pill-ok">Aktif</span>':(a==null?void 0:a.status)==="disconnected"?'<span class="admin-pill-warn">Perangkat Terputus</span>':`<span class="admin-pill-err">${l((a==null?void 0:a.status)??"Belum diperiksa")}</span>`,n=e.adminScheduler,s=n==null?void 0:n.settings,o=(r=n==null?void 0:n.recent_logs)!=null&&r.length?n.recent_logs.slice(0,12).map(d=>`
            <tr>
              <td class="tabular" style="white-space:nowrap;">${l(ma(d.started_at))}</td>
              <td>${l(Lt[d.job_type]??d.job_type)}</td>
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
                ${e.adminSchedulerRunningJob===d?"Menjalankan...":`Jalankan ${Lt[d]}`}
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
                    ${Ri.map(d=>`<option value="${d.value}" ${s.weekly_day_of_week===d.value?"selected":""}>${d.label}</option>`).join("")}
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
          `:ia(2)}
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
          <tbody>${o}</tbody>
        </table>
      </div>
    </div>
  `}function Xi(e){const a=e.adminAlertsSubTab,t=a==="rules"?Vi(e):a==="wa_bindings"?Ji(e):Yi(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan Pengingat dan WhatsApp">
      <button class="admin-subtab-btn ${a==="rules"?"is-active":""}" type="button" role="tab" aria-selected="${a==="rules"?"true":"false"}" data-admin-alert-subtab="rules">Aturan Pengingat</button>
      <button class="admin-subtab-btn ${a==="wa_bindings"?"is-active":""}" type="button" role="tab" aria-selected="${a==="wa_bindings"?"true":"false"}" data-admin-alert-subtab="wa_bindings">Tautan WhatsApp</button>
      <button class="admin-subtab-btn ${a==="gateway_scheduler"?"is-active":""}" type="button" role="tab" aria-selected="${a==="gateway_scheduler"?"true":"false"}" data-admin-alert-subtab="gateway_scheduler">Gateway & Penjadwal</button>
    </div>
    ${t}
  `}function Zi(e,a,t){var P,L,F,M,C,q,K,Z,Q,X,N,z,ee,ie,U,T,W;const n=a.adminTab,s=n==="users"?Ui(a):n==="entities"?Oi(a):n==="llm"?Wi(a):Xi(a);e.innerHTML=`
    <div class="admin-page">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-weight:500;">Administrasi & Tata Kelola</h2>
          <p class="admin-form-hint" style="margin-top:2px;">Kelola operator, cakupan RBAC per entitas, registri unit dan cabang, urutan penyedia LLM, pengingat, serta gateway WhatsApp.</p>
        </div>
        <button class="btn btn-sm" type="button" id="btn-reload-admin" ${a.adminLoading?"disabled":""}>${a.adminLoading?"Memuat...":"Muat Ulang"}</button>
      </div>
      ${Mi(a)}
      <div class="tab-bar" role="tablist" aria-label="Bagian Administrasi" style="margin-bottom:14px;">
        <button class="tab-btn ${n==="users"?"is-active":""}" type="button" role="tab" aria-selected="${n==="users"?"true":"false"}" data-admin-tab="users">Operator & Hak Akses</button>
        <button class="tab-btn ${n==="entities"?"is-active":""}" type="button" role="tab" aria-selected="${n==="entities"?"true":"false"}" data-admin-tab="entities">Entitas Bisnis</button>
        <button class="tab-btn ${n==="llm"?"is-active":""}" type="button" role="tab" aria-selected="${n==="llm"?"true":"false"}" data-admin-tab="llm">Konfigurasi LLM</button>
        <button class="tab-btn ${n==="alerts"?"is-active":""}" type="button" role="tab" aria-selected="${n==="alerts"?"true":"false"}" data-admin-tab="alerts">Pengingat & WA</button>
      </div>
      ${s}
      ${ji(a)}
      ${Ki(a)}
    </div>
  `,e.querySelectorAll("[data-admin-tab]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminTab;t.onSelectAdminTab(B)})}),e.querySelectorAll("[data-admin-alert-subtab]").forEach(v=>{v.addEventListener("click",()=>{t.onSelectAdminAlertsSubTab(v.dataset.adminAlertSubtab)})}),e.querySelectorAll("[data-admin-llm-subtab]").forEach(v=>{v.addEventListener("click",()=>{t.onSelectAdminLlmSubTab(v.dataset.adminLlmSubtab)})}),(P=e.querySelector("#btn-reload-admin-context"))==null||P.addEventListener("click",()=>{t.onReloadAdminContext()}),(L=e.querySelector("#btn-cancel-admin-context"))==null||L.addEventListener("click",()=>{t.onStartEditAdminContext(null)}),e.querySelectorAll("[data-admin-ctx-edit]").forEach(v=>{v.addEventListener("click",()=>{t.onStartEditAdminContext(v.dataset.adminCtxEdit??null)})}),e.querySelectorAll("[data-admin-ctx-delete]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminCtxDelete;B&&t.onDeleteAdminContext(B)})});const o=e.querySelector("#admin-context-form");o==null||o.addEventListener("submit",v=>{v.preventDefault();const B=new FormData(o),Y=String(B.get("title")??"").trim(),S=String(B.get("content")??"").trim();if(!Y||!S)return;const R=String(B.get("category")??"company_profile"),H=Math.max(0,Math.min(1e4,Number(B.get("sort_order")??100))),ae=B.get("is_active")==="on",ne=o.dataset.editingId??"";ne?t.onUpdateAdminContext(ne,{category:R,title:Y,content:S,sort_order:H,is_active:ae}):t.onCreateAdminContext({category:R,title:Y,content:S,sort_order:H,is_active:ae})}),(F=e.querySelector("#btn-reload-admin-traces"))==null||F.addEventListener("click",()=>{t.onReloadAdminTraces()}),e.querySelectorAll("[data-toggle-trace]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.toggleTrace;B&&t.onToggleTraceExpand(B)})}),e.querySelectorAll("[data-reload-admin-knowledge]").forEach(v=>{v.addEventListener("click",()=>{t.onReloadAdminKnowledge()})}),e.querySelectorAll("[data-admin-kdoc-delete]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminKdocDelete;B&&t.onDeleteKnowledgeDoc(B)})});const r=e.querySelector("#admin-knowledge-form");r==null||r.addEventListener("submit",v=>{v.preventDefault();const B=new FormData(r),Y=String(B.get("title")??"").trim(),S=String(B.get("content")??"").trim();if(!Y||!S)return;const R=String(B.get("doc_type")??"sop"),H=String(B.get("entity_id")??"").trim(),ae=String(B.get("source_ref")??"").trim();t.onCreateKnowledgeDoc({title:Y,doc_type:R,entity_id:H||null,source_ref:ae,content:S})}),(M=e.querySelector("#btn-reload-admin"))==null||M.addEventListener("click",()=>void t.onReloadAdmin());const d=e.querySelector("#admin-user-search");d==null||d.addEventListener("input",()=>t.onFilterUsers({q:d.value}));const c=e.querySelector("#admin-user-status");c==null||c.addEventListener("change",()=>t.onFilterUsers({status:c.value}));const u=e.querySelector("#admin-user-entity");u==null||u.addEventListener("change",()=>t.onFilterUsers({entity_id:u.value}));const m=e.querySelector("#admin-entity-search");m==null||m.addEventListener("input",()=>t.onFilterEntities({q:m.value}));const y=e.querySelector("#admin-entity-level");y==null||y.addEventListener("change",()=>t.onFilterEntities({level:y.value}));const $=e.querySelector("#admin-entity-status");$==null||$.addEventListener("change",()=>t.onFilterEntities({status:$.value})),(C=e.querySelector("#btn-open-create-user"))==null||C.addEventListener("click",()=>t.onOpenDrawer({kind:"user_create",targetId:null},"btn-open-create-user")),e.querySelectorAll("[data-admin-user-edit]").forEach(v=>{v.addEventListener("click",()=>t.onOpenDrawer({kind:"user_edit",targetId:v.dataset.adminUserEdit??null},v.id))}),(q=e.querySelector("#btn-open-create-entity"))==null||q.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_create",targetId:null},"btn-open-create-entity")),e.querySelectorAll("[data-admin-entity-edit]").forEach(v=>{v.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_edit",targetId:v.dataset.adminEntityEdit??null},v.id))}),(K=e.querySelector("#btn-open-create-llm"))==null||K.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_create",targetId:null},"btn-open-create-llm")),e.querySelectorAll("[data-admin-llm-edit]").forEach(v=>{v.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_edit",targetId:v.dataset.adminLlmEdit??null},v.id))}),e.querySelectorAll("[data-admin-wa-open]").forEach(v=>{v.addEventListener("click",()=>t.onOpenDrawer({kind:"wa_bind",targetId:v.dataset.adminWaOpen??null},v.id))}),e.querySelectorAll("[data-admin-user-toggle]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.nextActive==="1";t.onOpenModal({kind:B?"user_reactivate":"user_deactivate",targetId:v.dataset.adminUserToggle??"",title:B?"Aktifkan Operator":"Nonaktifkan Operator",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-user-delete]").forEach(v=>{v.addEventListener("click",()=>{t.onOpenModal({kind:"user_delete",targetId:v.dataset.adminUserDelete??"",title:"Hapus Operator",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-toggle]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.nextActive==="1";t.onOpenModal({kind:B?"entity_reactivate":"entity_archive",targetId:v.dataset.adminEntityToggle??"",title:B?"Aktifkan Entitas":"Arsipkan Entitas",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-delete]").forEach(v=>{v.addEventListener("click",()=>{t.onOpenModal({kind:"entity_delete",targetId:v.dataset.adminEntityDelete??"",title:"Hapus Entitas",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-delete]").forEach(v=>{v.addEventListener("click",()=>{t.onOpenModal({kind:"llm_delete",targetId:v.dataset.adminLlmDelete??"",title:"Hapus Profil LLM",label:v.dataset.label??""})})}),(Z=e.querySelector("#btn-reset-llm-deterministic"))==null||Z.addEventListener("click",()=>{t.onOpenModal({kind:"llm_reset",targetId:"deterministic",title:"Reset ke Deterministik",label:"Mode Deterministik"})}),(Q=e.querySelector("#btn-open-clone-alerts"))==null||Q.addEventListener("click",v=>{const B=v.currentTarget.dataset.sourceEntity??"";t.onOpenModal({kind:"alert_clone",targetId:B,title:"Salin Aturan ke Unit Lain",label:B})}),(X=e.querySelector("#btn-open-reset-alerts"))==null||X.addEventListener("click",v=>{const B=v.currentTarget.dataset.targetEntity??"";t.onOpenModal({kind:"alert_reset",targetId:B,title:"Reset Aturan ke Bawaan",label:B})}),e.querySelectorAll("[data-admin-wa-unbind]").forEach(v=>{v.addEventListener("click",()=>{t.onOpenModal({kind:"wa_unbind",targetId:v.dataset.adminWaUnbind??"",title:"Cabut Tautan WhatsApp",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-test]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminLlmTest??"";B&&t.onTestLlmProfile(B)})}),e.querySelectorAll("[data-admin-wa-test]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminWaTest??"";B&&t.onTestAdminUserWa(B)})});const p=e.querySelector("#admin-side-panel-backdrop");p==null||p.addEventListener("click",v=>{v.target===p&&t.onCloseDrawer()}),(N=e.querySelector("#btn-close-admin-drawer"))==null||N.addEventListener("click",()=>t.onCloseDrawer()),(z=e.querySelector("#btn-cancel-admin-drawer"))==null||z.addEventListener("click",()=>t.onCloseDrawer());const f=e.querySelector("#admin-modal-backdrop");f==null||f.addEventListener("click",v=>{v.target===f&&t.onCloseModal()}),(ee=e.querySelector("#btn-close-admin-modal"))==null||ee.addEventListener("click",()=>t.onCloseModal()),(ie=e.querySelector("#btn-cancel-admin-modal"))==null||ie.addEventListener("click",()=>t.onCloseModal()),(U=e.querySelector("#btn-confirm-admin-modal"))==null||U.addEventListener("click",()=>{const v=a.adminModal;if(v)if(v.kind==="user_deactivate")t.onUpdateUser(v.targetId,{is_active:!1});else if(v.kind==="user_reactivate")t.onUpdateUser(v.targetId,{is_active:!0});else if(v.kind==="user_delete")t.onDeleteUser(v.targetId);else if(v.kind==="entity_archive")t.onUpdateEntity(v.targetId,{is_active:!1});else if(v.kind==="entity_reactivate")t.onUpdateEntity(v.targetId,{is_active:!0});else if(v.kind==="entity_delete")t.onDeleteEntity(v.targetId);else if(v.kind==="llm_delete")t.onDeleteLlmProfile(v.targetId);else if(v.kind==="llm_reset")t.onResetLlmDeterministic();else if(v.kind==="alert_reset")t.onResetAlertRules(v.targetId);else if(v.kind==="alert_clone"){const B=Array.from(e.querySelectorAll('input[name="clone_target"]:checked')).map(Y=>Y.value);B.length>0&&t.onCloneAlertRules(v.targetId,B)}else v.kind==="wa_unbind"&&t.onUnbindAdminUserWa(v.targetId)});const h=e.querySelector("#admin-user-drawer-form");h&&(h.querySelectorAll("[data-role-preset]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.rolePreset;h.querySelectorAll("input[data-matrix-ent]").forEach(Y=>{const S=Y.dataset.matrixGroup==="1",R=Y.dataset.matrixPerm;B==="admin_group"?Y.checked=!0:B==="analyst_unit"?Y.checked=!S&&(R==="read"||R==="edit"||R==="run"):B==="viewer"?Y.checked=R==="read":Y.checked=!1})})}),h.addEventListener("submit",v=>{v.preventDefault();const B=new FormData(h),Y=Fi(h);if(Y.length===0)return;const S=h.dataset.targetId??"",R=String(B.get("full_name")??"").trim(),H=String(B.get("password")??"");if(S){const ae={full_name:R,scopes:Y};H.trim()&&(ae.password=H),t.onUpdateUser(S,ae)}else t.onCreateUser({username:String(B.get("username")??"").trim(),full_name:R,password:H,scopes:Y})}));const A=e.querySelector("#admin-entity-drawer-form");if(A){const v=A.querySelector("#adm-ent-level"),B=A.querySelector("#adm-ent-parent-wrap");v==null||v.addEventListener("change",()=>{B&&(B.style.display=v.value==="branch"?"":"none")}),A.addEventListener("submit",Y=>{Y.preventDefault();const S=new FormData(A),R=A.dataset.targetId??"",H=String(S.get("entity_level")??"unit")==="branch"?"branch":"unit",ae=String(S.get("wa_aliases")??"").split(",").map(he=>he.trim()).filter(Boolean),ne=String(S.get("erp_branch_code")??"").trim(),ce=String(S.get("parent_entity_id")??"").trim(),ge=Math.max(14,Number(S.get("min_cash_floor_days")??14));R?t.onUpdateEntity(R,{entity_name:String(S.get("entity_name")??"").trim(),sector:String(S.get("sector")??"other_sector"),min_cash_floor_days:ge,entity_level:H,parent_entity_id:H==="branch"&&ce||null,reporting_scope:String(S.get("reporting_scope")??"full_5_fat"),wa_aliases:ae,erp_branch_code:ne||null}):t.onCreateEntity({entity_id:String(S.get("entity_id")??"").trim(),entity_name:String(S.get("entity_name")??"").trim(),sector:String(S.get("sector")??"other_sector"),min_cash_floor_days:ge,entity_level:H,parent_entity_id:H==="branch"&&ce||null,reporting_scope:String(S.get("reporting_scope")??"full_5_fat"),wa_aliases:ae,erp_branch_code:ne||null,is_active:!0})})}const w=e.querySelector("#admin-llm-drawer-form");if(w){const v=w.querySelector("#adm-llm-provider"),B=w.querySelector("#adm-llm-url-wrap"),Y=w.querySelector("#adm-llm-key-wrap"),S=w.querySelector("#adm-llm-model");v==null||v.addEventListener("change",()=>{const R=v.value;B&&(B.style.display=R==="ollama"?"":"none"),Y&&(Y.style.display=R==="gemini"?"":"none"),S&&!S.disabled&&(R==="ollama"?S.value="qwen2.5:7b":R==="gemini"?S.value="gemini-2.5-flash-lite":S.value="deterministic")}),w.addEventListener("submit",R=>{R.preventDefault();const H=new FormData(w),ae=w.dataset.targetId??"",ne=ae?a.adminLlmProfiles.find(Ae=>Ae.profile_id===ae)??null:null,ce=ne!=null&&ne.is_system_default?"deterministic":String(H.get("provider")??(ne==null?void 0:ne.provider)??"gemini"),ge=String(H.get("api_key")??"").trim(),he=H.get("clear_api_key")==="on",_e=Math.max(3,Math.min(120,Number(H.get("timeout_sec")??15))),Le=Math.max(0,Number(H.get("max_daily_calls")??250));if(ae){const Ae={profile_name:String(H.get("profile_name")??"").trim(),role:String(H.get("role")??"standby"),timeout_sec:_e,max_daily_calls:Le,clear_api_key:he};ne!=null&&ne.is_system_default||(Ae.provider=ce,Ae.model_name=String(H.get("model_name")??"").trim()||void 0,Ae.base_url=String(H.get("base_url")??"").trim()),ge&&(Ae.api_key=ge),t.onUpdateLlmProfile(ae,Ae)}else t.onCreateLlmProfile({profile_name:String(H.get("profile_name")??"").trim(),provider:ce,model_name:String(H.get("model_name")??"").trim()||null,base_url:String(H.get("base_url")??"").trim(),api_key:ge||null,timeout_sec:_e,max_daily_calls:Le,role:String(H.get("role")??"standby")})})}const E=e.querySelector("#admin-wa-drawer-form");if(E){const v=E.querySelector("#adm-wa-profile");v==null||v.addEventListener("change",()=>{const B=Di(v.value);for(const Y of ft){const S=E.querySelector(`input[name="${Y.field}"]`);S&&(S.checked=B[Y.field])}}),E.addEventListener("submit",B=>{B.preventDefault();const Y=E.dataset.targetId??"";if(!Y)return;const S=new FormData(E),R=String(S.get("whatsapp_e164")??"").trim(),H={recipient_role_profile:String(S.get("recipient_role_profile")??"auto"),digest_daily_cash:S.get("digest_daily_cash")==="on",digest_urgent_bills:S.get("digest_urgent_bills")==="on",digest_weekly_cash:S.get("digest_weekly_cash")==="on",digest_monthly_report:S.get("digest_monthly_report")==="on"};R?t.onBindAdminUserWa(Y,R,H):t.onUpdateAdminUserWaPrefs(Y,H)})}const k=e.querySelector("#admin-alert-entity-select");k==null||k.addEventListener("change",()=>void t.onSelectAdminAlertEntity(k.value));const x=e.querySelector("#admin-alert-rules-form");x==null||x.addEventListener("submit",v=>{v.preventDefault();const B=x.dataset.entityId??"";if(!B)return;const Y=new FormData(x),S=un.map(R=>{const H=R.rule_key,ae=[];Y.get(`ch_web_${H}`)==="on"&&ae.push("web"),Y.get(`ch_wa_${H}`)==="on"&&ae.push("whatsapp"),ae.length===0&&ae.push("web");const ne=Y.get(`days_${H}`),ce=Y.get(`pct_${H}`);return{rule_key:H,enabled:Y.get(`enabled_${H}`)==="on",schedule_wib:String(Y.get(`schedule_${H}`)??R.schedule_wib),threshold_days:ne!==null?Math.max(0,Number(ne)):null,threshold_pct:ce!==null?(I(String(ce))??0).toFixed(2):null,channels:ae}});t.onSaveAlertRules(B,S)}),(T=e.querySelector("#btn-reload-bot-status"))==null||T.addEventListener("click",()=>void t.onReloadBotStatus()),(W=e.querySelector("#btn-reload-scheduler"))==null||W.addEventListener("click",()=>void t.onReloadScheduler());const g=e.querySelector("#admin-sched-dry-run");g==null||g.addEventListener("change",()=>t.onToggleSchedulerDryRun(g.checked)),e.querySelectorAll("[data-admin-sched-run]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminSchedRun;t.onRunSchedulerNow(B,a.adminSchedulerDryRun)})});const _=e.querySelector("#admin-scheduler-form");_==null||_.addEventListener("submit",v=>{v.preventDefault();const B=new FormData(_);t.onSaveScheduler({enabled:B.get("enabled")==="on",send_whatsapp_live:B.get("send_whatsapp_live")==="on",sync_interval_minutes:Math.max(15,Math.min(60,Number(B.get("sync_interval_minutes")??30))),weekly_enabled:B.get("weekly_enabled")==="on",weekly_day_of_week:Math.max(1,Math.min(7,Number(B.get("weekly_day_of_week")??1))),weekly_time_wib:String(B.get("weekly_time_wib")??"08:00"),monthly_enabled:B.get("monthly_enabled")==="on",monthly_day_of_month:Math.max(1,Math.min(28,Number(B.get("monthly_day_of_month")??1))),monthly_time_wib:String(B.get("monthly_time_wib")??"08:30")})})}function bn(e){const a=e.drilldownOpen,t=e.drilldownLoading,n=e.drilldownData;let s='<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>';if(t)s=ia(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(n){const o=n.variance_bridge.map(d=>`
      <div class="kv-cell">
        <span>${l(d.label)}</span>
        <strong>${l(G(d.amount_idr))}</strong>
      </div>`).join(""),r=n.lines.map(d=>`
      <tr>
        <td style="white-space:nowrap;">${l(pe(d.txn_date))}</td>
        <td>
          <strong>${l(d.doc_ref)}</strong>
          <div class="subline">${l(d.counterparty)} | ${l(d.description)}</div>
        </td>
        <td class="num">${l(G(d.amount_idr))}</td>
      </tr>`).join("");s=`
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong>Akun ${l(n.account_key)} (${l(n.group_codes.join(", "))})</strong>
        <span class="badge ${n.summary.reconciled?"is-ok":"is-danger"}">${n.summary.reconciled?"Rekonsiliasi Rp 0":`Selisih ${l(G(n.summary.reconciliation_diff_idr))}`}</span>
      </div>
      <div class="kv-mini">
        <div class="kv-cell"><span>Aktual Buku Besar</span><strong>${l(G(n.summary.ledger_actual_idr))}</strong></div>
        <div class="kv-cell"><span>Anggaran</span><strong>${l(G(n.summary.budget_idr))}</strong></div>
        <div class="kv-cell"><span>Selisih (BvA)</span><strong>${l(G(n.summary.variance_idr))}</strong></div>
        <div class="kv-cell"><span>Jumlah Jurnal</span><strong>${n.summary.line_count} baris</strong></div>
      </div>
      <div>
        <h3 style="margin:0 0 8px; font-size:0.86rem;">Jembatan Varians</h3>
        <div class="kv-mini">${o}</div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Tanggal</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th></tr></thead>
          <tbody>${r||'<tr><td colspan="3">Belum ada rincian jurnal untuk akun ini.</td></tr>'}</tbody>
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
  `}function Ua(e,a,t){var n,s;e.querySelectorAll("[data-drilldown-key]").forEach(o=>{o.addEventListener("click",r=>{r.stopPropagation();const d=o.dataset.drilldownKey;d&&a&&a(d)})}),(n=e.querySelector("#btn-close-drilldown"))==null||n.addEventListener("click",()=>t==null?void 0:t()),(s=e.querySelector("#drilldown-backdrop"))==null||s.addEventListener("click",()=>t==null?void 0:t())}function Qi(e,a,t){var k,x,g,_,P,L,F,M,C,q;const n=a.workspace;if(!n)return;const s=((k=a.lastRun)==null?void 0:k.report.checks)??n.report.checks??[],o=n.dependencies??[],r=((x=a.draft)==null?void 0:x.corrections)??[],d=n.adjustments??[],c=!!((g=a.session)!=null&&g.is_demo),u=Te(a,"edit"),m=Te(a,"approve"),y=Te(a,"run"),$=!c&&(u||y),p=a.draftDirty||!!a.conflict409||a.approvalSubmitting,f=((_=a.lastRun)==null?void 0:_.issues)??[],h=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(K=>K.revision===n.revision&&K.pdf===a.pdfPref&&K.ready))??null,A=s.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':s.map(K=>{const Z=ue(K.diff_idr,!K.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${l(K.label)}
                  ${K.period_id?`<div class="row-sub">${l(K.entity_id??"")} | ${l(K.period_id)}</div>`:""}
                </th>
                <td class="num">${l(G(K.left_idr))}</td>
                <td class="num">${l(G(K.right_idr))}</td>
                <td class="num ${Z}">${l(G(K.diff_idr))}</td>
                <td><span class="badge ${K.passed?"is-ok":"is-danger"}">${K.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),w=o.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${o.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${o.map(K=>`<li><strong>${l(K.title)}</strong> (${l(K.cycle)} | ${l(K.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",E=f.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${f.map(K=>`<li>${l(K)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${E}
    ${w}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Rekonsiliasi Laporan</h2>
          <p class="subline">Pencocokan silang konsistensi angka antar 5 laporan keuangan sebelum penerbitan. Revisi draf: <strong>${n.revision}</strong>${h?` | Lulus: <strong>${l(h.id)}</strong>`:""}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <label class="cur-check" for="chk-allow-pdf" style="font-size:0.84rem; font-weight:600;">
            <input type="checkbox" id="chk-allow-pdf" ${a.pdfPref?"checked":""}>
            <span>Izinkan cetak PDF untuk edisi ini</span>
          </label>
          ${y?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
          ${h&&h.ready&&$?`<button type="button" class="btn btn-soft" id="btn-submit-pub-approval" ${p?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Penerbitan (Web & WA)"}</button>`:""}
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
          <span class="badge">${r.length} usulan</span>
        </div>
        ${r.length===0?'<p class="subline">Tidak ada usulan koreksi saldo yang menunggu pengesahan pada revisi ini.</p>':`<div class="table-scroll" style="margin-bottom:12px;">
                <table>
                  <thead><tr><th scope="col">Akun</th><th scope="col" class="num">Sumber</th><th scope="col" class="num">Usulan</th><th scope="col">Alasan</th></tr></thead>
                  <tbody>
                    ${r.map(K=>`<tr><td>${l(K.account)} (${l(K.party)})</td><td class="num">${l(G(K.source))}</td><td class="num">${l(G(K.value))}</td><td>${l(K.reason)}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                ${m?`<button type="button" class="btn btn-primary" id="btn-approve-corr" ${a.draftDirty||a.conflict409?"disabled":""}>Sahkan Paket Koreksi</button>`:""}
                ${$?`<button type="button" class="btn btn-soft" id="btn-submit-corr-approval" ${p?"disabled":""} ${a.approvalSubmitting?'aria-busy="true"':""}>${a.approvalSubmitting?"Mengajukan...":"Ajukan Persetujuan (Web & WA)"}</button>`:""}
                ${!m&&!$?'<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>':""}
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
                    ${d.map(K=>`<tr><td>${l(K.account)}</td><td class="num">${l(G(K.value))}</td><td>${l(K.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(P=e.querySelector("#chk-allow-pdf"))==null||P.addEventListener("change",K=>{t.onTogglePdf(K.target.checked)}),(L=e.querySelector("#btn-approve-corr"))==null||L.addEventListener("click",()=>void t.onApproveCorrections()),(F=e.querySelector("#btn-submit-corr-approval"))==null||F.addEventListener("click",()=>{t.onSubmitApproval("approve_correction",null)}),(M=e.querySelector("#btn-run-checks"))==null||M.addEventListener("click",()=>void t.onRunChecks()),(C=e.querySelector("#btn-submit-pub-approval"))==null||C.addEventListener("click",()=>{h&&t.onSubmitApproval("publish_report",h.id)}),(q=e.querySelector("#btn-go-reporting"))==null||q.addEventListener("click",()=>t.onOpenReporting())}function es(e,a,t){var $,p,f,h;const n=a.workspace;if(!n)return;const s=n.report.simulation_inputs,o=(s==null?void 0:s.kind)==="portfolio",r=(($=a.draft)==null?void 0:$.simulation)??{},d=(p=s==null?void 0:s.scopes)!=null&&p.length?s.scopes:[a.period],c=String(r.scope??(s==null?void 0:s.default_scope)??d[0]),u=o?(()=>{var g;const A=s,w=String(r.talangan_idr??"0"),E=Number(r.omzet_top_pct??-5),k=Number(r.efisiensi_opex_pct??3),x=Number(r.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${A.recipient?`Penerima talangan: <strong>${l(A.recipient)}</strong> · `:""}
            ${(g=A.contributors)!=null&&g.length?`Kontributor omzet utama: <strong>${l(A.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${d.map(_=>`<option value="${l(_)}" ${_===c?"selected":""}>${l(_)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${l(w)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${E}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${k}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${x}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const A=Number(r.harga_pct??0),w=Number(r.volume_pct??0),E=Number(r.hpp_pct??0),k=Number(r.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${d.map(x=>`<option value="${l(x)}" ${x===c?"selected":""}>${l(x)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${A}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${w}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${E}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${k}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),m=a.simResult;let y='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(m){const A=(m.projection_scopes??[]).map(x=>`<th scope="col" class="num">${l(x)}</th>`).join(""),w=m.rows.some(x=>!!x.status),E=m.rows.map(x=>{const g=Ne(x),_=ue(x.delta,!0,g),P=ue(x.delta_pct,!0,g),L=x.delta_pct_unit??"%",F=(m.projection_scopes??[]).map((M,C)=>{var q;return`<td class="num">${l(re(((q=x.projections)==null?void 0:q[C])??null,x.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${l(x.label)}</th>
            <td class="num">${l(re(x.baseline,x.unit))}</td>
            <td class="num">${l(re(x.adjusted,x.unit))}</td>
            <td class="num ${_}">${l(re(x.delta,x.unit,!0))}</td>
            <td class="num ${P}">${l(re(x.delta_pct??null,L,!0))}</td>
            ${F}
            ${w?`<td><span class="badge ${x.status==="AMAN"?"is-ok":"is-warn"}">${l(x.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let k="";if(m.sensitivity){const x=m.sensitivity;k=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${x.volume_pct.map(g=>`<th scope="col" class="num">Vol ${g>0?`+${g}`:g}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${x.harga_pct.map((g,_)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${g>0?`+${g}`:g}%</th>
                    ${(x.net_income_idr[_]??[]).map(P=>`<td class="num">${l(G(P))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(m.portfolio_sensitivity){const x=m.portfolio_sensitivity;k=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${x.efisiensi_opex_pct.map(g=>`<th scope="col" class="num">Opex -${g}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${x.omzet_top_pct.map((g,_)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${g>0?`+${g}`:g}%</th>
                    ${(x.net_income_idr[_]??[]).map(P=>`<td class="num">${l(G(P))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}y=`
      <div class="table-scroll">
        <table aria-label="${o?"Dampak simulasi portofolio":"Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${l(m.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${A}
              ${w?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${E}</tbody>
        </table>
      </div>
      ${k}
    `}e.innerHTML=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${o?"Simulasi Portofolio Grup":"Simulasi What-If Unit Bisnis"}</h2>
          <p class="subline">Hasil perhitungan berlabel Simulasi dan terisolasi sepenuhnya dari buku besar resmi maupun Laporan Direksi.</p>
        </div>
        <span class="badge is-sim">Simulasi</span>
      </div>
      ${a.simError?`<div class="feedback-banner is-error" role="alert">${l(a.simError)}</div>`:""}
      ${u}
      ${y}
    </article>
  `,o?(f=e.querySelector("#form-sim-portfolio"))==null||f.addEventListener("submit",A=>{var E,k,x,g,_;A.preventDefault();const w={scope:((E=e.querySelector("#sim-scope"))==null?void 0:E.value)??c,talangan_idr:(((k=e.querySelector("#sim-talangan"))==null?void 0:k.value)??"0").trim()||"0",omzet_top_pct:Number(((x=e.querySelector("#sim-omzet-top"))==null?void 0:x.value)??0),efisiensi_opex_pct:Number(((g=e.querySelector("#sim-eff-opex"))==null?void 0:g.value)??0),lantai_hari:Number(((_=e.querySelector("#sim-lantai"))==null?void 0:_.value)??14)};t.onRunSimulation(w)}):(h=e.querySelector("#form-sim-unit"))==null||h.addEventListener("submit",A=>{var E,k,x,g,_;A.preventDefault();const w={scope:((E=e.querySelector("#sim-scope"))==null?void 0:E.value)??c,harga_pct:Number(((k=e.querySelector("#sim-harga"))==null?void 0:k.value)??0),volume_pct:Number(((x=e.querySelector("#sim-volume"))==null?void 0:x.value)??0),hpp_pct:Number(((g=e.querySelector("#sim-hpp"))==null?void 0:g.value)??0),opex_pct:Number(((_=e.querySelector("#sim-opex"))==null?void 0:_.value)??0)};t.onRunSimulation(w)})}const Va={operational:"Operasional",variance:"Varians",policy:"Kebijakan Unit",event:"Kejadian Khusus"},as={get_financial_statement_summary:"Ringkasan 5 Laporan",get_variance_findings:"Temuan Varians",get_account_drilldown_lines:"Rincian Jurnal Akun",get_cash_and_payables_status:"Kas & Utang Pemasok",get_ar_and_bank_recon_status:"Piutang & Rekonsiliasi Bank",get_entity_context_packet:"Konteks Entitas",compute_financial_metrics:"Kalkulator Metrik Decimal",compare_entities_metrics:"Bandingkan Antarunit",get_multi_period_trend:"Tren Multi-Periode",search_company_knowledge:"Pengetahuan Perusahaan"};function gn(e){if(!e.investigatingAnomaly&&!e.investigationResult&&!e.investigationError)return"";if(e.investigatingAnomaly)return`
      <article class="card investigation-card no-print" id="card-investigation-result" aria-busy="true" aria-live="polite">
        <div class="card-head">
          <div>
            <h2>Penelusuran Anomali</h2>
            <p class="subline">Membaca laporan Decimal, memeriksa varians utama, dan memverifikasi catatan unit.</p>
          </div>
          <span class="badge">Memproses...</span>
        </div>
        <div class="skel-stack" aria-hidden="true">
          <div class="skel skel-line w-85"></div>
          <div class="skel skel-line w-65"></div>
          <div class="skel skel-block"></div>
        </div>
      </article>
    `;if(e.investigationError)return`
      <article class="card investigation-card is-error no-print" id="card-investigation-result" role="alert">
        <div class="card-head">
          <div>
            <h2>Penelusuran Anomali Gagal</h2>
            <p class="subline">${l(e.investigationError)}</p>
          </div>
          <div class="investigation-actions">
            <button type="button" class="btn btn-primary" id="btn-retry-investigation">Coba Lagi</button>
            <button type="button" class="btn" id="btn-close-investigation">Tutup</button>
          </div>
        </div>
      </article>
    `;const a=e.investigationResult;if(!a)return"";const t=a.audit_status==="verified"?'<span class="badge is-ok">Teraudit Decimal</span>':`<span class="badge is-warn">${l(a.audit_status||"Perlu Tinjauan")}</span>`,n=a.tools_called&&a.tools_called.length>0?`<div class="investigation-tools" aria-label="Alat penelusuran yang dipanggil">
          <span class="investigation-tools-lbl">Alat dipanggil:</span>
          ${a.tools_called.map(r=>`<span class="badge is-accent">${l(as[r]??r.replace(/_/g," "))}</span>`).join("")}
        </div>`:"",s=a.findings_used&&a.findings_used.length>0?`<div class="table-wrap" style="margin-top:10px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bagian & Pos</th>
                <th class="num">Nilai Aktual</th>
                <th class="num">Selisih (Rp)</th>
                <th class="num">Selisih (%)</th>
                <th>Penjelasan</th>
              </tr>
            </thead>
            <tbody>
              ${a.findings_used.map(r=>{const d=I(r.delta_idr),c=I(r.delta_pct),u=d!==null?d:c,m=u!==null?ue(u,!0,!0):"",y=d!==null?`${d>0?"+":""}${G(r.delta_idr)}`:"n.a.",$=c!==null?se(c,!0):"n.a.";return`
                    <tr>
                      <td>
                        <strong>${l(r.label)}</strong>
                        <div class="subline" style="margin:2px 0 0; font-size:0.74rem;">${l(r.section_key.replace(/_/g," "))}</div>
                      </td>
                      <td class="num">${r.value_idr!==null?l(G(r.value_idr)):'<span class="val-na">n.a.</span>'}</td>
                      <td class="num ${d!==null?m:"val-na"}">${l(y)}</td>
                      <td class="num ${c!==null?m:"val-na"}">${l($)}</td>
                      <td>${l(r.explanation)}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`:'<p class="subline" style="margin-top:8px;">Tidak ada anomali signifikan yang tercatat pada periode ini.</p>',o=a.source_sha256?a.source_sha256.slice(0,8):"";return`
    <article class="card investigation-card no-print" id="card-investigation-result" aria-labelledby="inv-result-title">
      <div class="card-head">
        <div>
          <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
            <h2 id="inv-result-title">Hasil Penelusuran Anomali</h2>
            ${t}
            ${o?`<span class="badge tabular" title="Hash sumber ${l(a.source_sha256??"")}">SHA-256: ${l(o)}</span>`:""}
          </div>
          <p class="subline">Periode ${l(a.period_id)} | Mode: ${l(a.llm_mode||"deterministic")}</p>
        </div>
        <div class="investigation-actions">
          <button type="button" class="btn" id="btn-retry-investigation">Muat Ulang</button>
          <button type="button" class="btn" id="btn-close-investigation">Tutup</button>
        </div>
      </div>
      <p class="investigation-summary tabular">${l(a.summary_text)}</p>
      ${n}
      ${s}
    </article>
  `}function fn(e,a){var t,n;(t=e.querySelector("#btn-retry-investigation"))==null||t.addEventListener("click",()=>{var s;(s=a.onInvestigateAnomaly)==null||s.call(a)}),(n=e.querySelector("#btn-close-investigation"))==null||n.addEventListener("click",()=>{var s;(s=a.onCloseInvestigation)==null||s.call(a)})}function Ja(e,a){const t=document.getElementById("analyst-investigation-slot"),n=document.getElementById("btn-investigate-anomaly");return n&&(n.disabled=e.investigatingAnomaly,n.textContent=e.investigatingAnomaly?"Menelusuri...":"Telusuri Anomali"),t?(t.innerHTML=gn(e),fn(t,a),!0):!1}function vn(e){var u;const a=Te(e,"edit")&&!((u=e.session)!=null&&u.is_demo),t=e.entityNotesCollapsed,n=e.entityContextNotes,s=e.entityNoteEditingId?n.find(m=>m.note_id===e.entityNoteEditingId)??null:null,o=/^\d{4}-\d{2}$/.test(e.period)?e.period:"",r=t?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit",d=a?`
      <form class="entity-note-form" id="entity-note-form" data-editing-id="${l((s==null?void 0:s.note_id)??"")}" novalidate>
        <div class="entity-note-form-grid">
          <div class="field">
            <label for="en-note-type">Jenis Catatan</label>
            <select id="en-note-type" name="note_type">
              ${Object.keys(Va).map(m=>`<option value="${m}" ${((s==null?void 0:s.note_type)??"operational")===m?"selected":""}>${l(Va[m])}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="en-period-id">Periode (Kosongkan untuk semua periode)</label>
            <input id="en-period-id" name="period_id" type="text" placeholder="YYYY-MM" pattern="^[1-9]\\d{3}-(0[1-9]|1[0-2])$" value="${l(s?s.period_id??"":o)}">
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
            ${n.map(m=>`
                  <div class="entity-note-item" data-entity-note-id="${l(m.note_id)}">
                    <div class="entity-note-item-head">
                      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                        <span class="badge is-accent">${l(Va[m.note_type]??m.note_type)}</span>
                        <span class="badge tabular">${m.period_id?l(m.period_id):"Semua Periode"}</span>
                        ${m.is_active?"":'<span class="badge is-warn">Nonaktif</span>'}
                      </div>
                      ${a?`<div class="entity-note-item-actions">
                              <button type="button" class="btn" data-edit-entity-note="${l(m.note_id)}">Ubah</button>
                              <button type="button" class="btn admin-btn-danger" data-delete-entity-note="${l(m.note_id)}">Hapus</button>
                            </div>`:""}
                    </div>
                    <p class="entity-note-content">${l(m.content)}</p>
                    <p class="subline" style="margin:4px 0 0; font-size:0.74rem;">Diperbarui oleh ${l(m.updated_by)}</p>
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
          <p class="subline">Catatan operasional dan kejadian khusus untuk memperkaya jawaban Asisten veriFAT dan Penelusuran Anomali.</p>
        </div>
        <button
          type="button"
          class="btn collapse-chevron-btn"
          id="btn-toggle-entity-notes"
          aria-expanded="${!t}"
          aria-controls="entity-notes-body"
          aria-label="${r}"
          title="${r}"
        >
          ${gt}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="entity-notes-body" aria-hidden="${t}">
        <div class="collapse-panel-inner">
          ${d}
          ${c}
        </div>
      </div>
    </article>
  `}function yn(e,a,t){var s,o,r;(s=e.querySelector("#btn-toggle-entity-notes"))==null||s.addEventListener("click",()=>{const d=!a.entityNotesCollapsed;t.onToggleEntityNotes?t.onToggleEntityNotes(d):(a.entityNotesCollapsed=d,hn(d))}),(o=e.querySelector("#btn-reload-entity-notes"))==null||o.addEventListener("click",()=>{var d;(d=t.onReloadEntityNotes)==null||d.call(t)}),(r=e.querySelector("#btn-cancel-entity-note"))==null||r.addEventListener("click",()=>{var d;(d=t.onStartEditEntityNote)==null||d.call(t,null)}),e.querySelectorAll("[data-edit-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var u;const c=d.dataset.editEntityNote??null;(u=t.onStartEditEntityNote)==null||u.call(t,c)})}),e.querySelectorAll("[data-delete-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var u;const c=d.dataset.deleteEntityNote;c&&((u=t.onDeleteEntityNote)==null||u.call(t,c))})});const n=e.querySelector("#entity-note-form");n==null||n.addEventListener("submit",d=>{var f,h;d.preventDefault();const c=new FormData(n),u=String(c.get("content")??"").trim();if(!u)return;const m=String(c.get("note_type")??"operational"),y=String(c.get("period_id")??"").trim(),$=y||null,p=n.dataset.editingId??"";p?(f=t.onUpdateEntityNote)==null||f.call(t,p,{note_type:m,period_id:$,content:u}):(h=t.onCreateEntityNote)==null||h.call(t,{note_type:m,period_id:$,content:u,is_active:!0})})}function hn(e){const a=document.getElementById("card-entity-notes"),t=document.getElementById("btn-toggle-entity-notes"),n=document.getElementById("entity-notes-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function Me(e,a){const t=document.getElementById("analyst-entity-notes-slot");return t?(t.innerHTML=vn(e),yn(t,e,a),!0):!1}const ts=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"}],ns={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function ba(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(s=>s.key===e);return n!=null&&n.label?n.label:ns[e]??e}function is(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function ss(e){if(!e||!e.is_open)return"";const a=Math.min(100,Math.max(0,Math.round((Number(e.progress_ratio)||0)*100))),t=pe(e.as_of);return`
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
  `}function ls(e,a,t,n,s="prorata"){const o=new Map(e.columns.map(u=>[u.key,u])),r=(u,m)=>{var y;return((y=o.get(u))==null?void 0:y.is_versus)??m},d=!!(n!=null&&n.is_open&&s==="prorata"),c=n!=null&&n.is_open?` (${n.mode})`:"";return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:r("value",!1)},{key:"prorata_budget",label:"Anggaran Pro-Rata",isVersus:!1},{key:"prorata_bva",label:"BvA Pro-Rata",isVersus:!0},{key:"prorata_bva_pct",label:"BvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"bva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:r("value",!1)},{key:"budget",label:"Anggaran",isVersus:r("budget",!1)},{key:"delta",label:"BvA",isVersus:r("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:r("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:r("value",!1)},{key:"prorata_forecast",label:"Prakiraan Pro-Rata",isVersus:!1},{key:"prorata_fva",label:"FvA Pro-Rata",isVersus:!0},{key:"prorata_fva_pct",label:"FvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"fva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:r("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:r("forecast",!1)},{key:"fva",label:"FvA",isVersus:r("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:r("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:r("value",!1)},{key:"prior",label:t,isVersus:r("prior",!1)},{key:"period_delta",label:"Delta",isVersus:r("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:r("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:r("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:r("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:r("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:r("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:r("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:r("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:r("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:r("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:r("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:r("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:r("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:r("fof_pct",!0),isPct:!0}]}function kn(e,a,t){var y,$,p;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const f=e.period_ids,h=f.map(w=>`<th scope="col" class="num">${l(w)}</th>`).join(""),A=e.rows.map(w=>{var P,L,F;const E=a.analystDrawerOpen&&w.key===a.selectedRowKey,k=!!((L=(P=n==null?void 0:n.row_notes)==null?void 0:P[e.key])!=null&&L[w.key]),x=f.map((M,C)=>{var q;return`<td class="num">${l(re(((q=w.series)==null?void 0:q[C])??null,w.unit))}</td>`}).join(""),g=((F=w.fof_series)==null?void 0:F[0])??null,_=ue(g,!0,Ne(w));return`
          <tr class="${E?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${l(w.key)}">
                <span class="row-btn-main">
                  <span>${l(w.label)}</span>
                  <span class="row-sub">${l(w.key)}${k?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${x}
            <td class="num ${_}">${l(re(g,w.unit,!0))}</td>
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
          <tbody>${A}</tbody>
        </table>
      </div>
    `}const s=(y=a.workspace)==null?void 0:y.report.period_progress,o=!!(s!=null&&s.is_open),r=ls(e,a.comparator,t,s,a.openPeriodBasis),d=e.key==="Neraca"?(p=($=a.workspace)==null?void 0:$.report.comparison)==null?void 0:p.neraca_3p:void 0,c=e.key==="Pajak",u=e.rows.map(f=>{var g,_;const h=a.analystDrawerOpen&&f.key===a.selectedRowKey,A=!!((_=(g=n==null?void 0:n.row_notes)==null?void 0:g[e.key])!=null&&_[f.key]),w=Ne(f),E=f.key.endsWith("-NI")||f.key.endsWith("-GP")||f.key.endsWith("-EBITDA")||f.key==="BS-TA"||f.key==="BS-TLE"||f.key==="CF-END"||f.key==="TX-TTC"||f.key==="consolidated_revenue",k=r.map(P=>{const L=f[P.key]??null;let F=f.unit;P.isPct&&(F=(P.pctUnitKey?f[P.pctUnitKey]:void 0)??(f.unit==="%"?"poin persentase":f.unit==="hari"?"hari":"%"));const M=ue(L,P.isVersus,w),C=re(L,F,P.isVersus);return`<td class="num ${M}">${l(C)}</td>`}).join(""),x=c?`<td>${f.filing_status?`<span class="badge">${l(f.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${E?"is-total ":""}${h?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${l(f.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${l(f.label)}</span>
                  <span class="row-sub">${l(f.key)}${A?" | Ada catatan":""}${o&&f.is_provisional_accrual?'<span class="provisional-tag">Estimasi Sementara</span>':""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
              ${e.key==="Laba_Rugi"||e.key==="Arus_Kas"?`<button type="button" class="btn" style="padding:2px 8px; font-size:0.72rem; min-height:24px;" data-drilldown-key="${l(f.key)}">Telusuri</button>`:""}
            </div>
          </th>
          ${k}
          ${x}
        </tr>
      `}).join("");let m="";if(d&&d.labels.length>0){const f=Object.entries(d.rows).map(([h,A])=>`
        <tr class="${h==="GRP-1000"||h==="GRP-2000"||h==="GRP-3000"||h==="GRP-2300"||h==="BS-TA"||h==="BS-TLE"?"is-total":""}">
          <th scope="row" class="sticky-col">${l(ba(h,e,d.row_labels))}</th>
          ${A.map(w=>`<td class="num ${w===null?"val-na":""}">${l(G(w))}</td>`).join("")}
        </tr>
      `).join("");m=`
      <div style="margin-top:18px;">
        <h3>Neraca</h3>
        <div class="table-scroll">
          <table aria-label="Neraca">
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Pos Neraca</th>
                ${d.labels.map(h=>`<th scope="col" class="num">${l(h)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>${f}</tbody>
          </table>
        </div>
      </div>
    `}return`
    <div class="table-scroll">
      <table aria-label="Tabel ${l(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${r.map(f=>`<th scope="col" class="num">${l(f.label)}</th>`).join("")}
            ${c?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>${u}</tbody>
      </table>
    </div>
    ${m}
  `}function _n(e,a){var y,$;const t=a.workspace,n=a.draft;if(!t||!n)return"";const s=Te(a,"edit"),o=e.rows.find(p=>p.key===a.selectedRowKey)??e.rows[0]??null,r=(o==null?void 0:o.key)??"",d=r?(($=(y=n.row_notes)==null?void 0:y[e.key])==null?void 0:$[r])??"":"",c=t.ledger??[],u=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,c.length-1)),m=c[u]??null;return`
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <h2 id="analyst-drawer-title">${l((o==null?void 0:o.label)??"Inspektor Pos Akun")}</h2>
        ${o?`<span class="badge" style="margin-top:4px;">${l(o.key)}</span>`:""}
      </div>
      <button type="button" class="btn" id="btn-close-analyst-drawer">Tutup</button>
    </div>

    ${o?`<div class="kv-mini">
            <div class="kv-cell"><span>Aktual Periode</span><strong>${l(re(o.value,o.unit))}</strong></div>
            <div class="kv-cell"><span>Anggaran</span><strong>${l(re(o.budget??null,o.unit))}</strong></div>
          </div>
          <div class="field">
            <label for="inp-row-note">Catatan Akun (${l(o.key)})</label>
            <textarea id="inp-row-note" maxlength="600" placeholder="Catat penjelasan selisih atau bukti audit untuk pos ini..." ${s?"":"disabled"}>${l(d)}</textarea>
          </div>`:'<p class="subline">Pilih baris akun pada tabel untuk memeriksa rincian dan catatan.</p>'}

    <div style="border-top:1px solid var(--border-subtle); padding-top:14px;">
      <h3>Buku Besar Sumber vs Koreksi Resmi</h3>
      ${c.length===0?'<p class="subline">Tidak ada baris buku besar terpetakan pada cakupan ini.</p>':`<div class="field" style="margin-bottom:10px;">
              <label for="sel-ledger-row">Akun dan Pihak Lawan</label>
              <select id="sel-ledger-row">
                ${c.map((p,f)=>`<option value="${f}" ${f===u?"selected":""}>${l(p.label)} (${l(p.account)} | ${l(p.party)})</option>`).join("")}
              </select>
            </div>
            ${m?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${l(G(m.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${l(G(m.effective))}</strong></div>
                  </div>
                  ${s?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${l(m.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((p,f)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${l(p.account)}: <strong>${l(G(p.value))}</strong></span>
                    ${s?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${f}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function $n(e,a,t,n){var u,m,y,$,p;const s=a.rows.find(f=>f.key===t.selectedRowKey)??a.rows[0]??null,o=(s==null?void 0:s.key)??"",r=((u=t.workspace)==null?void 0:u.ledger)??[],d=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,r.length-1)),c=r[d]??null;(m=e.querySelector("#btn-close-analyst-drawer"))==null||m.addEventListener("click",()=>n.onCloseAnalystDrawer()),(y=e.querySelector("#inp-row-note"))==null||y.addEventListener("input",f=>{o&&n.onUpdateRowNote(a.key,o,f.target.value)}),($=e.querySelector("#sel-ledger-row"))==null||$.addEventListener("change",f=>{n.onSelectLedgerIdx(Number(f.target.value))}),(p=e.querySelector("#form-propose-corr"))==null||p.addEventListener("submit",f=>{var E,k,x;if(f.preventDefault(),!c)return;const h=(((E=e.querySelector("#corr-val"))==null?void 0:E.value)??"").trim(),A=(((k=e.querySelector("#corr-reason"))==null?void 0:k.value)??"").trim(),w=(((x=e.querySelector("#corr-evidence"))==null?void 0:x.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(h)||!A||!w||n.onAddCorrection({account:c.account,party:c.party,source:c.source,effective:c.effective,value:h,reason:A,evidence:w})}),e.querySelectorAll("[data-del-corr]").forEach(f=>{f.addEventListener("click",()=>n.onRemoveCorrection(Number(f.dataset.delCorr??0)))})}function ra(e,a,t=!0){const n=document.getElementById("analyst-drawer"),s=document.getElementById("analyst-drawer-backdrop");if(!n||!s)return!1;const o=e.workspace,r=(o==null?void 0:o.report.sections.find(d=>d.key===e.analystSubTab))??(o==null?void 0:o.report.sections[0]);return t&&r&&(n.innerHTML=_n(r,e),$n(n,r,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),s.classList.toggle("is-open",e.analystDrawerOpen),s.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(d=>{const c=d.closest("tr");if(c){const u=e.analystDrawerOpen&&d.dataset.selectRow===e.selectedRowKey;c.classList.toggle("is-selected",u)}}),!0}function wn(e){const a=document.getElementById("card-close-checklist"),t=document.getElementById("btn-toggle-close-checklist"),n=document.getElementById("close-checklist-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function Ra(e,a){const t=document.getElementById("analyst-ctx-summary-slot"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(o=>o.key===e.analystSubTab);return s?(t.innerHTML=sn(e,s.title),ln(t,e,a),!0):!1}function Sn(e,a){e.classList.remove(a),e.offsetWidth,e.classList.add(a)}function ot(e,a){var c,u;const t=document.getElementById("analyst-table-stage"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(m=>m.key===e.analystSubTab)??n.report.sections[0];if(!s)return!1;const o=((c=n.report.comparison)==null?void 0:c.flow_prior_label)??"Periode Lalu";document.querySelectorAll("[data-cmp]").forEach(m=>{m.setAttribute("aria-pressed",String(m.dataset.cmp===e.comparator))});const r=document.getElementById("open-period-basis-wrap");if(r){const m=!!((u=n.report.period_progress)!=null&&u.is_open)&&(e.comparator==="BvA"||e.comparator==="FvA");r.style.display=m?"":"none"}document.querySelectorAll("[data-open-basis]").forEach(m=>{m.setAttribute("aria-pressed",String(m.dataset.openBasis===e.openPeriodBasis))}),t.innerHTML=kn(s,e,o),Sn(t,"is-table-swap"),t.querySelectorAll("[data-select-row]").forEach(m=>{m.addEventListener("click",()=>{const y=m.dataset.selectRow;y&&a.onSelectRow(y)})}),Ua(t,a.onOpenDrilldown,a.onCloseDrilldown);const d=document.querySelector('[data-cmp][aria-pressed="true"]');return d&&typeof d.scrollIntoView=="function"&&d.scrollIntoView({inline:"nearest",block:"nearest"}),!0}function xn(e,a,t,n=!1){var M,C,q,K,Z,Q,X;const s=a.workspace,o=a.draft;if(!s||!o)return;const r=Te(a,"edit");if(n&&Sn(e,"is-tab-swap"),a.analystSubTab==="Simulasi"){es(e,a,t);return}if(a.analystSubTab==="Pemeriksaan"){Qi(e,a,t);return}const d={net_revenue:"Pendapatan Bersih",variable_cost:"Biaya Variabel (HPP)",fixed_operating_cost:"Beban Operasional Tetap",linear_trend:"Tren Linier",ets_damped:"Pemulusan Eksponensial",holt_winters:"Holt-Winters",moving_average:"Rata-rata Bergerak",base:"Dasar",upside:"Optimistis",downside:"Konservatif",matched:"Cocok (Rp 0)",mismatch:"Selisih",fnb_hospitality:"Kuliner & Perhotelan",retail_trading:"Perdagangan Ritel",services_b2b:"Jasa B2B",logistics_distribution:"Logistik & Distribusi",property_leasing:"Properti & Sewa",manufacturing_light:"Manufaktur Ringan",agriculture_processing:"Agribisnis & Olahan",digital_commerce:"Niaga Digital",healthcare_clinic:"Kesehatan & Klinik",other_sector:"Sektor Lainnya"};function c(N,z,ee,ie,U){if(N===null||N==="")return"n.a.";const T=d[N];if(T)return T;const W=ie[2]==="Satuan",v=W?U[2]??"":"";if(/\(Rp\)/i.test(z)||W&&v==="Rp"&&ee>=3)return G(N);if(/\(%\)|poin persentase/i.test(z))return se(N);const S=/\(hari\)/i.test(z);if(S||W&&v==="hari"&&ee>=3){const R=I(N);if(R!==null){const H=R.toFixed(1).replace(".",",");return S?`${H} hari`:H}}if(z==="R2"){const R=I(N);if(R!==null)return R.toFixed(4).replace(".",",")}return N}if(a.analystSubTab==="Analisis_Pendukung"){const N=s.report.analyst_tables??[];if(N.length===0){e.innerHTML='<div class="state-box"><p>Belum ada tabel analisis pendukung pada periode ini.</p></div>';return}e.innerHTML=N.map(z=>`
        <article class="card">
          <div class="card-head"><h2>${l(z.title)}</h2></div>
          ${z.rows.length===0?'<p class="subline">Belum ada data untuk tabel ini.</p>':`<div class="table-scroll">
                  <table aria-label="${l(z.title)}">
                    <thead><tr>${z.columns.map((ee,ie)=>`<th scope="col" class="${ie>1?"num":""}">${l(ee)}</th>`).join("")}</tr></thead>
                    <tbody>
                      ${z.rows.map(ee=>`<tr>${ee.map((ie,U)=>{const T=c(ie,z.columns[U]??"",U,z.columns,ee),W=T==="n.a."?"val-na":"";return U===0?`<th scope="row">${l(T)}</th>`:`<td class="${U>1?"num ":""}${W}">${l(T)}</td>`}).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>`}
        </article>
      `).join("");return}const u=s.report.sections.find(N=>N.key===a.analystSubTab)??s.report.sections[0];if(!u){e.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const m=((M=s.report.comparison)==null?void 0:M.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),y=((C=s.report.comparison)==null?void 0:C.flow_prior_label)??"Periode Lalu",$=u.columns.some(N=>N.key==="fof"),p=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:m},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...$?[{key:"FoF",label:"FoF"}]:[]],f=u.key!=="Proyeksi_Kas"&&u.key!=="Ringkasan_Grup",h=is((q=o.findings)==null?void 0:q[u.key]),A=h.filter(N=>N.selected).length,w=u.rows.filter(N=>N.value!==null&&N.value!=="n.a.").map(N=>({key:N.key,label:`${N.label} (${re(N.value,N.unit)})`})),E=a.analyzingFindings||a.analyzingAllFindings,k=s.report.period_progress,x=!!(k!=null&&k.is_open),g=s.report.reporting_scope==="pnl_cash_only"&&(u.key==="Neraca"||u.key==="Pajak"),_=!g&&f&&x&&(a.comparator==="BvA"||a.comparator==="FvA"),P=g?`<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${s.report.parent_entity_name?` (${l(s.report.parent_entity_name)})`:""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${u.key==="Neraca"?"Neraca":"estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`:kn(u,a,y);e.innerHTML=`
    <div id="analyst-ctx-summary-slot">${sn(a,u.title)}</div>
    ${ss(k)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(u.title)}</h2>
          <p class="subline">${g?"Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas.":"Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${f&&!g?`<div class="analyst-cmp-controls">
                ${x?`<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${_?"":"display:none;"}">
                        <button type="button" class="seg-btn" data-open-basis="prorata" aria-pressed="${a.openPeriodBasis==="prorata"}">Pro-Rata Berjalan</button>
                        <button type="button" class="seg-btn" data-open-basis="full" aria-pressed="${a.openPeriodBasis==="full"}">Periode Penuh</button>
                      </div>`:""}
                <div class="seg-scroll-rail">
                  <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                    ${p.map(N=>`<button type="button" class="seg-btn" data-cmp="${N.key}" aria-pressed="${a.comparator===N.key}">${l(N.label)}</button>`).join("")}
                  </div>
                </div>
              </div>`:""}
      </div>
      <div id="analyst-table-stage" class="analyst-table-stage">
        ${P}
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Catatan Kerja Internal Operator</h2>
          <p class="subline">Catatan kerja internal tersimpan pada draf analis dan tidak ikut terbit ke Laporan Resmi Direksi.</p>
        </div>
      </div>
      <div class="field">
        <label for="inp-general-notes">Catatan Internal Periode</label>
        <textarea id="inp-general-notes" maxlength="5000" placeholder="Catat tindak lanjut, pertanyaan audit, atau dasar koreksi periode ini..." ${r?"":"disabled"}>${l(o.notes)}</textarea>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kurasi 4 Kandidat Temuan (${l(u.title)})</h2>
          <p class="subline">Isi empat kandidat temuan lalu pilih 1 sampai 3 temuan yang akan diterbitkan ke Laporan Resmi Direksi.</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <span class="badge ${A>=1&&A<=3?"is-ok":"is-warn"}">${A} dari 4 dipilih</span>
          ${r?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${E?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${E?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${h.map((N,z)=>`
          <div class="cur-card ${N.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${z}" ${N.selected?"checked":""} ${r?"":"disabled"}>
                <span>Kandidat ${z+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${z+1}" data-cand-prio="${z}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${r?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(ee=>`<option value="${ee}" ${N.priority===ee?"selected":""}>${ee}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${z}">Topik</label>
              <input id="cand-topic-${z}" type="text" maxlength="60" data-cand-field="${z}:topic" value="${l(N.topic)}" placeholder="Judul singkat temuan" ${r?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${z}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${z}" maxlength="260" data-cand-field="${z}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${r?"":"disabled"}>${l(N.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${z}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${z}" maxlength="240" data-cand-field="${z}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${r?"":"disabled"}>${l(N.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${z}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${z}" type="text" maxlength="60" data-cand-field="${z}:pic_target" value="${l(N.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${r?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${z}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${z}" data-cand-ev="${z}" ${r?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${w.map(ee=>`<option value="${l(ee.key)}" ${N.evidence===ee.key?"selected":""}>${l(ee.label)}</option>`).join("")}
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
      ${_n(u,a)}
    </aside>
  `,ln(e,a,t),e.querySelectorAll("[data-cmp]").forEach(N=>{N.addEventListener("click",()=>t.onSelectComparator(N.dataset.cmp))}),e.querySelectorAll("[data-open-basis]").forEach(N=>{N.addEventListener("click",()=>{const z=N.dataset.openBasis;z&&(t.onSelectOpenPeriodBasis?t.onSelectOpenPeriodBasis(z):(a.openPeriodBasis=z,ot(a,t)))})}),Ua(e,t.onOpenDrilldown,t.onCloseDrilldown);const L=e.querySelector('[data-cmp][aria-pressed="true"]');L&&typeof L.scrollIntoView=="function"&&L.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-select-row]").forEach(N=>{N.addEventListener("click",()=>{const z=N.dataset.selectRow;z&&t.onSelectRow(z)})});const F=e.querySelector("#analyst-drawer");F&&$n(F,u,a,t),(K=e.querySelector("#analyst-drawer-backdrop"))==null||K.addEventListener("click",()=>t.onCloseAnalystDrawer()),(Z=e.querySelector("#inp-general-notes"))==null||Z.addEventListener("input",N=>{t.onUpdateGeneralNotes(N.target.value)}),(Q=e.querySelector("#btn-analyze-section"))==null||Q.addEventListener("click",()=>{t.onAnalyzeFindings(u.key)}),(X=e.querySelector("#btn-analyze-all"))==null||X.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),e.querySelectorAll("[data-cand-sel]").forEach(N=>{N.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(N.dataset.candSel??0),{selected:N.checked})})}),e.querySelectorAll("[data-cand-prio]").forEach(N=>{N.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(N.dataset.candPrio??0),{priority:N.value})})}),e.querySelectorAll("[data-cand-ev]").forEach(N=>{N.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(N.dataset.candEv??0),{evidence:N.value})})}),e.querySelectorAll("[data-cand-field]").forEach(N=>{N.addEventListener("input",()=>{const[z,ee]=(N.dataset.candField??"").split(":");t.onUpdateCandidate(u.key,Number(z),{[ee]:N.value})})})}function Ct(e,a){const t=document.getElementById("analyst-body-slot");if(!t||!e.workspace||!e.draft)return!1;document.querySelectorAll("[data-an-sub]").forEach(o=>{const r=o.dataset.anSub===e.analystSubTab;o.setAttribute("aria-selected",String(r)),r&&typeof o.scrollIntoView=="function"&&o.scrollIntoView({inline:"nearest",block:"nearest"})});const n=e.analystSubTab!=="Simulasi"&&e.analystSubTab!=="Pemeriksaan"&&e.analystSubTab!=="Analisis_Pendukung",s=document.getElementById("btn-open-analyst-drawer");return s&&(s.style.display=n?"":"none"),xn(t,e,a,!0),!0}function os(e,a,t){var k,x,g,_,P,L,F;if(a.workLoading&&!a.workspace){e.innerHTML=mi();return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(k=e.querySelector("#btn-work-retry"))==null||k.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,s=a.draft;if(!n||!s){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const o=Te(a,"edit"),r=n.report.sections.some(M=>M.key==="Ringkasan_Grup"),d=!!(n.report.has_children&&!r),c=[...r?[{key:"Ringkasan_Grup",label:d?"Kontribusi Cabang":"Ringkasan Grup"}]:[],...ts,{key:"Analisis_Pendukung",label:"Analisis Pendukung"},{key:"Simulasi",label:"Simulasi What-If"},{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],u=a.analystSubTab!=="Simulasi"&&a.analystSubTab!=="Pemeriksaan"&&a.analystSubTab!=="Analisis_Pendukung",m=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${l(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",y=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',$=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${n.revision}</span>
          ${y}
          ${n.report.reporting_scope==="pnl_cash_only"?'<span class="badge" id="badge-scope-pnl-cash">Cakupan: Laba Rugi dan Kas</span>':""}
          ${n.report.has_children?'<span class="badge is-accent" id="badge-unit-subconsol">Sub-Konsolidasi Unit</span>':""}
          ${a.draftDirty?'<span class="badge is-warn">Belum tersimpan</span>':'<span class="badge">Tersimpan</span>'}
          ${o?"":'<span class="badge">Mode Baca Saja</span>'}
        </div>
        <div class="analyst-toolbar-actions">
          ${o?`<button type="button" class="btn btn-primary" id="btn-save-draft" ${a.conflict409?"disabled":""}>Simpan Draf</button>`:""}
          <button type="button" class="btn btn-soft" id="btn-investigate-anomaly" ${a.investigatingAnomaly?'disabled aria-busy="true"':""}>${a.investigatingAnomaly?"Menelusuri...":"Telusuri Anomali"}</button>
          <button type="button" class="btn" id="btn-open-analyst-drawer" style="${u?"":"display:none;"}">Inspeksi</button>
          <button type="button" class="btn" id="btn-reload-work">Muat Ulang</button>
        </div>
      </div>
    </div>
  `,p=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map(M=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${M.key}" aria-selected="${a.analystSubTab===M.key}">${l(M.label)}</button>`).join("")}
      </div>
    </div>
  `,f=(()=>{var Z;const M=a.closeChecklist;if(!M||M.units.length===0)return"";const C=Te(a,"approve")&&!((Z=a.session)!=null&&Z.is_demo),q=a.closeChecklistCollapsed,K=q?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return`
      <article class="card close-checklist-card ${q?"is-collapsed":""}" id="card-close-checklist" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2>Daftar Periksa Tutup Buku (${l(M.period_id)})</h2>
            <p class="subline">Pantau kesiapan 4 tahap tutup buku seluruh unit sebelum konsolidasi grup.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="badge ${M.group_ready?"is-ok":"is-warn"}">${M.group_ready?"Siap Konsolidasi Grup":`Menunggu ${M.blocking_units.length} Unit`}</span>
            <button
              type="button"
              class="btn collapse-chevron-btn"
              id="btn-toggle-close-checklist"
              aria-expanded="${!q}"
              aria-controls="close-checklist-body"
              aria-label="${K}"
              title="${K}"
            >
              ${gt}
            </button>
          </div>
        </div>
        <div class="collapse-panel-wrap" id="close-checklist-body" aria-hidden="${q}">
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
                  ${M.units.map(Q=>`
                    <tr>
                      <td><strong>${l(Q.entity_name)}</strong></td>
                      ${Q.steps.map(X=>{const N=X.status==="done"?"is-ok":X.status==="blocked"?"is-danger":"is-warn",z=X.status==="done"?"Selesai":X.status==="blocked"?"Tertahan":"Menunggu";if(!X.is_auto&&C){const ee=X.status==="done"?"pending":"done";return`<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${l(Q.entity_id)}" data-close-step="${l(X.step_key)}" data-close-next="${ee}"><span class="badge ${N}" style="border:none; padding:0;">${z}</span></button></td>`}return`<td><span class="badge ${N}">${z}</span></td>`}).join("")}
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </article>
    `})();e.innerHTML=`
    ${m}
    ${f}
    ${$}
    <div id="analyst-investigation-slot">${gn(a)}</div>
    ${p}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    <div id="analyst-entity-notes-slot">${vn(a)}</div>
    ${bn(a)}
  `,(x=e.querySelector("#btn-toggle-close-checklist"))==null||x.addEventListener("click",()=>{const M=!a.closeChecklistCollapsed;t.onToggleCloseChecklist?t.onToggleCloseChecklist(M):(a.closeChecklistCollapsed=M,wn(M))}),e.querySelectorAll("[data-close-ent]").forEach(M=>{M.addEventListener("click",()=>{const C=M.dataset.closeEnt,q=M.dataset.closeStep,K=M.dataset.closeNext;C&&q&&K&&t.onUpdateCloseStep&&t.onUpdateCloseStep(C,q,K)})}),(g=e.querySelector("#btn-save-draft"))==null||g.addEventListener("click",()=>void t.onSaveDraft()),(_=e.querySelector("#btn-investigate-anomaly"))==null||_.addEventListener("click",()=>{var M;a.investigatingAnomaly||(M=t.onInvestigateAnomaly)==null||M.call(t)}),(P=e.querySelector("#btn-reload-work"))==null||P.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(L=e.querySelector("#btn-reload-conflict"))==null||L.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(F=e.querySelector("#btn-open-analyst-drawer"))==null||F.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(M=>{M.addEventListener("click",()=>t.onSelectSubTab(M.dataset.anSub))});const h=e.querySelector("#analyst-investigation-slot");h&&fn(h,t);const A=e.querySelector("#analyst-entity-notes-slot");A&&yn(A,a,t);const w=e.querySelector('[data-an-sub][aria-selected="true"]');w&&typeof w.scrollIntoView=="function"&&w.scrollIntoView({inline:"nearest",block:"nearest"});const E=e.querySelector("#analyst-body-slot");E&&(xn(E,a,t,!1),Ua(e,t.onOpenDrilldown,t.onCloseDrilldown))}function fa(e){return encodeURIComponent(JSON.stringify(e))}function rs(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function ds(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${l(e.badge)}</span>`:"",t=e.rows.map(n=>{const s=n.dot?`<span class="vf-tip-dot" style="background:${l(n.dot)};"></span>`:"",o=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
        <div class="vf-tip-row">
          <span class="vf-tip-lbl">${s}${l(n.label)}</span>
          <strong class="vf-tip-val ${o}">${l(n.value)}</strong>
        </div>
      `}).join("");return`
    <div class="vf-tip-head">
      <span class="vf-tip-title">${l(e.title)}</span>
      ${a}
    </div>
    <div class="vf-tip-rows">${t}</div>
  `}let Pe=null,Tt=!1;function cs(){Tt||(Tt=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(Pe==null||Pe())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(Pe==null||Pe())}))}function vt(e){cs(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const s=t.querySelector(".vf-crosshair"),o=Array.from(t.querySelectorAll(".vf-chart-col"));if(o.length===0)return;let r=null;const d=()=>{t.classList.remove("has-hover"),o.forEach(m=>m.classList.remove("is-hovered")),s&&s.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),r=null,Pe===d&&(Pe=null)},c=(m,y)=>{const $=a.getBoundingClientRect(),p=m.getBoundingClientRect(),f=n.offsetWidth||220,h=n.offsetHeight||110,A=8,w=p.left+p.width/2-$.left,k=w>$.width*.56?w-f-14:w+14,x=Math.max(A,Math.min($.width-f-A,k)),g=y!==void 0?y-$.top-h*.55:p.top-$.top+6,_=Math.max(A,Math.min(Math.max(A,$.height-h-A),g));n.style.left=`${Math.round(x)}px`,n.style.top=`${Math.round(_)}px`},u=(m,y)=>{const $=rs(m.dataset.vfTip);if($){if(Pe&&Pe!==d&&Pe(),Pe=d,r!==m){r=m,t.classList.add("has-hover"),o.forEach(f=>f.classList.toggle("is-hovered",f===m));const p=m.dataset.cx;s&&p&&(s.setAttribute("x1",p),s.setAttribute("x2",p),s.classList.add("is-visible")),n.innerHTML=ds($),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}c(m,y)}};o.forEach(m=>{m.addEventListener("pointerenter",y=>{u(m,y.pointerType==="mouse"?y.clientY:void 0)}),m.addEventListener("pointermove",y=>{y.pointerType==="mouse"&&u(m,y.clientY)}),m.addEventListener("focusin",()=>{u(m)}),m.addEventListener("click",()=>{u(m)})}),t.addEventListener("pointerleave",m=>{m.pointerType==="mouse"&&d()}),a.addEventListener("focusout",m=>{const y=m.relatedTarget;(!y||!a.contains(y))&&d()})})}function us(e){const a=I(e.floor14dIdr)??0,t=e.mode==="monthly"?(e.monthly??[]).slice(-12).map(g=>({shortLabel:g.month_label.split(" ")[0]||g.period_id.slice(5),fullLabel:g.month_label||g.period_id,balance:I(g.closing_balance)??0,inflow:I(g.cash_in)??0,outflow:I(g.cash_out)??0,net:I(g.net_cash)??0})):e.mode==="daily"?e.daily.slice(-21).map(g=>({shortLabel:g.date.slice(5),fullLabel:pe(g.date),balance:I(g.closing_balance)??0,inflow:I(g.cash_in)??0,outflow:I(g.cash_out)??0,net:I(g.net_cash)??0})):e.weekly.slice(-16).map(g=>({shortLabel:g.week_end_date.slice(5),fullLabel:`${pe(g.week_start_date)} s.d. ${pe(g.week_end_date)}`,balance:I(g.closing_balance)??0,inflow:I(g.cash_in)??0,outflow:I(g.cash_out)??0,net:I(g.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),s=Math.max(a*1.15,...t.map(g=>g.balance),1)*1.08,o=780,r=215,d=68,c=20,u=18,m=34,y=o-d-c,$=r-u-m,p=y/t.length,f=Math.max(10,Math.min(34,Math.floor(p*.6))),h=u+$-a/s*$;let A=`<svg class="chart-svg" viewBox="0 0 ${o} ${r}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;A+=`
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
  `;for(const g of[0,.5,1]){const _=u+$-g*$,P=Math.round(s*g/1e6);A+=`<line x1="${d}" y1="${_.toFixed(1)}" x2="${o-c}" y2="${_.toFixed(1)}" stroke="#E4E8F2"/>`,A+=`<text x="${d-8}" y="${(_+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${P} jt</text>`}A+=`<line class="vf-crosshair" x1="${d}" y1="${u}" x2="${d}" y2="${u+$}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((g,_)=>{const P=d+(_+.5)*p,L=d+_*p,F=Math.max(3,Math.max(0,g.balance)/s*$),M=u+$-F,C=_===n,q=g.balance<a,K=C?"url(#vf-cf-bar-sel)":q?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",Z=g.balance-a,Q=fa({title:g.fullLabel,badge:q?"Di Bawah Batas":"Aman",badgeTone:q?"warn":"ok",rows:[{label:"Kas Masuk",value:G(g.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:G(g.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:G(g.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:G(Z,!0),tone:Z>=0?"pos":"neg"}]});A+=`<g class="vf-chart-col" data-cf-idx="${_}" data-chart-slot="${_}" data-cx="${P.toFixed(1)}" data-vf-tip="${Q}" tabindex="0">`,A+=`<rect class="vf-hit-zone" x="${L.toFixed(1)}" y="${u}" width="${p.toFixed(1)}" height="${$}" fill="transparent"/>`,A+=`<rect class="vf-chart-bar" x="${(P-f/2).toFixed(1)}" y="${M.toFixed(1)}" width="${f}" height="${F.toFixed(1)}" rx="3.5" fill="${K}"/>`,(t.length<=14||_%2===0||_===t.length-1)&&(A+=`<text x="${P.toFixed(1)}" y="${r-10}" text-anchor="middle" font-size="10.5" font-weight="${C?"700":"500"}" fill="#1C1B29">${l(g.shortLabel)}</text>`),A+="</g>"}),a>0&&(A+=`<line x1="${d}" y1="${h.toFixed(1)}" x2="${o-c}" y2="${h.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,A+=`<text x="${o-c}" y="${Math.max(14,h-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),A+="</svg>";const w=t[n],E=w.balance-a,k=ue(E,!0),x=(e.mode==="monthly"?t:t.slice(-8)).map(g=>`<tr><td>${l(g.fullLabel)}</td><td class="num">${G(g.inflow)}</td><td class="num">${G(g.outflow)}</td><td class="num">${G(g.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${A}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(w.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${G(w.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${G(w.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${G(w.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${k}">${G(E,!0)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${x}</tbody>
        </table>
      </div>
    </details>
  `}function Ia(e,a=0,t=!1){var ie;const n=e.map((U,T)=>{const W=I(U.value),v=U.kind??(T===0||T===e.length-1?"total":"delta");return{key:U.key,label:U.label,val:W,kind:v}});if(n.map(U=>U.val).filter(U=>U!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let o=0;const r=n.map((U,T)=>{if(U.val===null)return{...U,idx:T,start:null,end:null};if(U.kind==="total")return o=U.val,{...U,idx:T,start:0,end:U.val};const W=o,v=o+U.val;return o=v,{...U,idx:T,start:W,end:v}}),d=[0];r.forEach(U=>{U.start!==null&&d.push(U.start),U.end!==null&&d.push(U.end)});const c=Math.max(...d),u=Math.min(...d),m=Math.max(c-u,1),y=t?.22:.16,$=c+m*y,p=u<0?u-m*y:0,f=Math.max($-p,1),h=560,A=t?248:236,w=t?64:56,E=16,k=t?28:22,x=t?48:42,g=h-w-E,_=A-k-x,P=g/r.length,L=Math.min(54,Math.max(24,P*.56)),F=U=>k+($-U)/f*_,M=F(0),C=t?"12.5":"10",q=t?"14.5":"10",K=t?"12.5":"10",Z=Math.min(Math.max(0,a),r.length-1),Q=((ie=r[0])==null?void 0:ie.val)??null;let X=`<svg class="chart-svg" viewBox="0 0 ${h} ${A}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const N=p<0?[$*.85,0,p*.85]:[$*.85,$*.425,0];for(const U of N){const T=F(U),W=Math.abs(U)<.001;X+=`<line x1="${w}" y1="${T.toFixed(1)}" x2="${h-E}" y2="${T.toFixed(1)}" stroke="${W?"#64748B":"#E2E8F0"}" stroke-width="${W?"1.4":"1"}" ${W?'stroke-dasharray="4 3"':""}/>`,X+=`<text x="${w-8}" y="${(T+4).toFixed(1)}" text-anchor="end" font-size="${C}" fill="#475569">${W?"0":`${Math.round(U/1e6)} jt`}</text>`}for(let U=0;U<r.length-1;U++){const T=r[U],W=r[U+1];if(T.end===null||W.start===null)continue;const v=w+(U+.5)*P+L/2,B=w+(U+1.5)*P-L/2,Y=F(T.end);X+=`<line class="wf-connector" x1="${v.toFixed(1)}" y1="${Y.toFixed(1)}" x2="${B.toFixed(1)}" y2="${Y.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(X+=`<line class="vf-crosshair" x1="${w}" y1="${k}" x2="${w}" y2="${k+_}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),r.forEach((U,T)=>{const W=w+(T+.5)*P,v=w+T*P,B=W-L/2,Y=T===Z;if(t)X+=`<g class="wf-bar" data-wf-idx="${T}" style="cursor:pointer;">`;else{const H=U.val!==null&&Q!==null&&Math.abs(Q)>.01?Math.abs(U.val)/Math.abs(Q)*100:null,ae=fa({title:U.label,badge:U.kind==="total"?"Total":"Dampak",badgeTone:U.kind==="total"?"accent":U.val!==null&&U.val<0?"danger":"ok",rows:[{label:"Nilai",value:G(U.val,U.kind==="delta"),tone:U.kind==="delta"&&U.val!==null?U.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:na(H)},{label:"Posisi Berjalan",value:G(U.end),dot:"#9CB4E8"}]});X+=`<g class="wf-bar vf-chart-col" data-wf-idx="${T}" data-chart-slot="${T}" data-cx="${W.toFixed(1)}" data-vf-tip="${ae}" tabindex="0">`,X+=`<rect class="vf-hit-zone" x="${v.toFixed(1)}" y="${k}" width="${P.toFixed(1)}" height="${_}" fill="transparent"/>`}if(U.val===null||U.start===null||U.end===null)X+=`<text x="${W.toFixed(1)}" y="${(M-10).toFixed(1)}" text-anchor="middle" font-size="${K}" font-style="italic" fill="#475569">n.a.</text>`;else{const H=F(Math.max(U.start,U.end)),ae=F(Math.min(U.start,U.end)),ne=U.kind==="delta"&&Math.abs(U.val)<.5,ce=ne?3:Math.max(4,ae-H),ge=ne?H-1.5:H;let he=t?"#1E3A5F":"#141D2E";U.kind==="total"?he=T===0?t?"#1E3A5F":"#141D2E":U.val>=0?"#0F6B43":"#B42318":ne?he="#64748B":he=U.val<0?"#B42318":"#0F6B43";const _e=!t&&Y;X+=`<rect class="${t?"":"vf-chart-bar"}" x="${B.toFixed(1)}" y="${ge.toFixed(1)}" width="${L.toFixed(1)}" height="${ce.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${he}" stroke="${_e?"#5266EB":"none"}" stroke-width="${_e?"2.2":"0"}"/>`;const Le=Math.round(U.val/1e6),Ae=U.kind==="delta"&&Le>0?`+${Le} jt`:`${Le} jt`,va=U.val>=0||U.kind==="delta"?Math.max(t?17:13,ge-(t?7:6)):Math.min(k+_+(t?16:12),ge+ce+(t?15:12));X+=`<text class="${t?"wf-print-val":""}" x="${W.toFixed(1)}" y="${va.toFixed(1)}" text-anchor="middle" font-size="${q}" font-weight="${t||Y?"700":"600"}" fill="#0F172A">${l(Ae)}</text>`}const S=U.label.split(" "),R=!t&&Y?"700":t?"500":"400";S.length>1&&U.label.length>10?(X+=`<text x="${W.toFixed(1)}" y="${A-(t?24:20)}" text-anchor="middle" font-size="${K}" font-weight="${R}" fill="#334155">${l(S[0])}</text>`,X+=`<text x="${W.toFixed(1)}" y="${A-8}" text-anchor="middle" font-size="${K}" font-weight="${R}" fill="#334155">${l(S.slice(1).join(" "))}</text>`):X+=`<text x="${W.toFixed(1)}" y="${A-(t?14:12)}" text-anchor="middle" font-size="${K}" font-weight="${R}" fill="#334155">${l(U.label)}</text>`,X+="</g>"}),X+="</svg>";const z=r[Z],ee=z.val!==null&&Q!==null&&Math.abs(Q)>.01?Math.abs(z.val)/Math.abs(Q)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?X:`<div class="chart-stage">${X}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(z.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${l(G(z.val,z.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${l(na(ee))}</strong></span>
      <span>Posisi berjalan: <strong>${l(G(z.end))}</strong></span>
    </div>
  `}function aa(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const s=t==="pnl"?e.rev_jt:e.cfo_jt,o=t==="pnl"?e.ni_jt:e.conv_pct,r=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",d=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",c=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",u=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",m=Math.min(Math.max(0,a),e.labels.length-1),y=[...s,...t==="pnl"?o:[]].filter(Z=>Z!==null&&Number.isFinite(Z)),$=Math.max(...y.map(Z=>Math.abs(Z)),1)*(n?1.28:1.15),p=n?540:480,f=n?225:215,h=n?18:44,A=16,w=n?30:22,E=n?30:34,k=p-h-A,x=f-w-E,g=k/e.labels.length,_=n?24:12,P=n?8:4;let L=`<svg class="chart-svg" viewBox="0 0 ${p} ${f}" role="img" aria-label="Grafik tren ${l(e.title_suffix)}">`;n||(L+=`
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
    `),L+=`<line x1="${h}" y1="${w+x}" x2="${p-A}" y2="${w+x}" stroke="#B6C5D8"/>`,n||(L+=`<line class="vf-crosshair" x1="${h}" y1="${w}" x2="${h}" y2="${w+x}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((Z,Q)=>{const X=h+(Q+.5)*g,N=h+Q*g,z=s[Q]??null,ee=o[Q]??null,ie=Q===m,U=X-_-P/2,T=X+P/2;if(n)L+=`<g data-trend-idx="${Q}" style="cursor:pointer;">`;else{const W=z===null?"n.a.":`${z.toFixed(1).replace(".",",")} jt`,v=ee===null?"n.a.":t==="pnl"?`${ee.toFixed(1).replace(".",",")} jt`:na(ee),B=fa({title:Z,badge:e.title_suffix,badgeTone:"accent",rows:[{label:r,value:W,dot:"#5266EB"},{label:d,value:v,dot:"#9CB4E8"}]});L+=`<g class="vf-chart-col" data-trend-idx="${Q}" data-chart-slot="${Q}" data-cx="${X.toFixed(1)}" data-vf-tip="${B}" tabindex="0">`,L+=`<rect class="vf-hit-zone" x="${N.toFixed(1)}" y="${w}" width="${g.toFixed(1)}" height="${x}" fill="transparent"/>`}if(z===null&&ee===null)L+=`<text x="${X.toFixed(1)}" y="${(w+x/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(z!==null){const W=Math.abs(z)<.001?2:Math.max(4,Math.abs(z)/$*x),v=w+x-W,B=n?"#1E3A5F":ie?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(L+=`<rect class="${n?"":"vf-chart-bar"}" x="${U.toFixed(1)}" y="${v.toFixed(1)}" width="${_}" height="${W.toFixed(1)}" rx="${n?"2":"3"}" fill="${B}"/>`,n){const Y=Math.max(17,v-6);L+=`<text class="trend-print-val" x="${(U+_/2).toFixed(1)}" y="${Y.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(z)}</text>`}}if(ee!==null){const W=t==="pnl"?Math.abs(ee)/$:Math.min(1,Math.abs(ee)/100),v=Math.abs(ee)<.001?2:Math.max(4,W*x),B=w+x-v,Y=n?"#2563EB":ie?"#141D2E":"#9CB4E8";if(L+=`<rect class="${n?"":"vf-chart-bar"}" x="${T.toFixed(1)}" y="${B.toFixed(1)}" width="${_}" height="${v.toFixed(1)}" rx="${n?"2":"3"}" fill="${Y}"/>`,n){const S=Math.max(17,B-6),R=t==="pnl"?`${Math.round(ee)}`:`${Math.round(ee)}%`;L+=`<text class="trend-print-val" x="${(T+_/2).toFixed(1)}" y="${S.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${R}</text>`}}}L+=`<text x="${X.toFixed(1)}" y="${f-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&ie?"700":"500"}" fill="#0F172A">${l(Z)}</text>`,L+="</g>"}),L+="</svg>";const F=s[m],M=o[m],C=F==null?'<span class="val-na">n.a.</span>':`<strong>${F.toFixed(1).replace(".",",")} jt</strong>`,q=M==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${M.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${na(M)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${l(c)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${l(u)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?L:`<div class="chart-stage">${L}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(e.labels[m])}</strong></span>
      <span>${l(r)}: ${C}</span>
      <span>${l(d)}: ${q}</span>
    </div>
  `}function An(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const s=a.map(_=>I(_)),o=t.map(_=>I(_)),r=[...s,...o].filter(_=>_!==null);if(!r.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const d=Math.max(...r.map(_=>Math.abs(_)),1)*(n?1.24:1.15),c=640,u=n?228:210,m=n?68:64,y=18,$=n?28:22,p=n?36:34,f=c-m-y,h=u-$-p,A=f/e.length,w=Math.min(48,A*.52),E=n?"12.5":"10.5",k=n?"14.5":"10";let x=`<svg class="chart-svg" viewBox="0 0 ${c} ${u}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(x+=`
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
    `);for(const _ of[0,.5,1]){const P=$+h-_*h;x+=`<line x1="${m}" y1="${P.toFixed(1)}" x2="${c-y}" y2="${P.toFixed(1)}" stroke="#D2DCE8"/>`,x+=`<text x="${m-8}" y="${(P+4).toFixed(1)}" text-anchor="end" font-size="${E}" fill="#475569">${Math.round(d*_/1e6)} jt</text>`}n||(x+=`<line class="vf-crosshair" x1="${m}" y1="${$}" x2="${m}" y2="${$+h}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((_,P)=>{const L=m+(P+.5)*A,F=m+P*A,M=s[P],C=o[P],q=M!==null&&C!==null&&M<C;if(!n){const K=M!==null&&C!==null?M-C:null,Z=fa({title:`Proyeksi ${_}`,badge:q?"Di Bawah Batas":"Aman",badgeTone:q?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:G(M),dot:q?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:G(C),dot:"#B42318"},...K!==null?[{label:"Selisih Batas Aman",value:G(K,!0),tone:K>=0?"pos":"neg"}]:[]]});x+=`<g class="vf-chart-col" data-chart-slot="${P}" data-cx="${L.toFixed(1)}" data-vf-tip="${Z}" tabindex="0">`,x+=`<rect class="vf-hit-zone" x="${F.toFixed(1)}" y="${$}" width="${A.toFixed(1)}" height="${h}" fill="transparent"/>`}if(M===null)x+=`<text x="${L.toFixed(1)}" y="${($+h/2).toFixed(1)}" text-anchor="middle" font-size="${E}" font-style="italic" fill="#475569">n.a.</text>`;else{const K=Math.max(4,Math.max(0,M)/d*h),Z=$+h-K,Q=n?q?"#D97706":"#1E3A5F":q?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";x+=`<rect class="${n?"":"vf-chart-bar"}" x="${(L-w/2).toFixed(1)}" y="${Z.toFixed(1)}" width="${w.toFixed(1)}" height="${K.toFixed(1)}" rx="${n?"2":"4"}" fill="${Q}"/>`;const X=Math.max(n?17:12,Z-(n?7:5));x+=`<text class="${n?"proj-print-val":""}" x="${L.toFixed(1)}" y="${X.toFixed(1)}" text-anchor="middle" font-size="${k}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(M/1e6)} jt</text>`}x+=`<text x="${L.toFixed(1)}" y="${u-10}" text-anchor="middle" font-size="${E}" fill="#475569">${l(_)}</text>`,n||(x+="</g>")});const g=o.find(_=>_!==null&&_>0);if(g){const _=$+h-g/d*h;x+=`<line x1="${m}" y1="${_.toFixed(1)}" x2="${c-y}" y2="${_.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return x+="</svg>",`<div class="chart-wrap">${n?x:`<div class="chart-stage">${x}</div>`}</div>`}function Rt(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),s=new Date(Date.UTC(2026,0,1)),o=new Date(Date.UTC(2026,11,31)),r=n<s?s:n>o?o:n,d=r.getUTCFullYear(),c=String(r.getUTCMonth()+1).padStart(2,"0"),u=String(r.getUTCDate()).padStart(2,"0");return`${d}-${c}-${u}`}function En(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function Pn(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=En(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${l(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${l(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${l(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${l(G(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${l(pe(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${l(pe(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${l(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${l(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${l(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${l(pe(e.paid_date))}</p>`:""}
  `}function rt(e){var r;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const s=((r=e.monPayables)==null?void 0:r.invoices)??[],o=s.find(d=>d.invoice_id===e.monSelectedInvoiceId)??s[0]??null;return n.innerHTML=Pn(o),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(d=>{const c=d.closest("tr");if(c){const u=e.monDrawerOpen&&d.dataset.invId===(o==null?void 0:o.invoice_id);c.classList.toggle("is-selected",u)}}),!0}function ps(e,a,t){var ne,ce,ge,he,_e,Le,Ae,qa,va,kt,_t,$t,wt,St;if(a.monLoading&&!a.monOverview){e.innerHTML=bi();return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(ne=e.querySelector("#btn-mon-retry"))==null||ne.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,s=a.monPayables;if(!n||!s){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(ce=e.querySelector("#btn-mon-reload"))==null||ce.addEventListener("click",()=>void t.onReload());return}const o=n.summary,r=s.summary,d=At(o.cash_band),c=I(o.liquid_cash_idr),u=I(o.cash_floor_14d_idr),m=I(o.buffer_above_floor_idr),y=I(o.peak_daily_burn_idr),$=I(o.period_cash_in_idr),p=I(o.period_cash_out_idr),f=I(o.period_net_cash_idr),h=I(r.total_open_idr),A=I(r.overdue_idr),w=I(r.due_7d_idr),E=I(r.paid_idr),k=c!==null&&u!==null&&u>0?(c-u)/u*100:null,x=ue(k,!0,!0),g=k===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${x}">${l(se(k,!0))}</span> ${k>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,_=h!==null&&c!==null&&c>0?h/c*100:null,P=A!==null&&h!==null?h>0?A/h*100:0:null,L=w!==null&&h!==null?h>0?w/h*100:0:null,F=u!==null&&c!==null&&c>0?u/c*100:null,M=$!==null&&p!==null&&p>0?$/p*100:null,C=p!==null&&$!==null&&$>0?p/$*100:null,q=f!==null&&$!==null&&$>0?f/$*100:null,K=y!==null&&u!==null&&u>0?y/u*100:null,Z=(h??0)+(E??0),Q=E!==null?Z>0?E/Z*100:0:null,X=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],N=[{key:"liquid_cash",title:`Total Kas Likuid (per ${pe(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${d.text} (${it(o.runway_days)})`,badgeClass:d.badgeClass,valueText:G(o.liquid_cash_idr),footHtml:g},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${r.total_open_count} faktur`,valueText:G(r.total_open_idr),footHtml:`${l(se(_))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${r.overdue_count} faktur`,badgeClass:r.overdue_count>0?"is-danger":"is-ok",valueText:G(r.overdue_idr),footHtml:`${l(se(P))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${r.due_7d_count} faktur`,badgeClass:r.due_7d_count>0?"is-warn":"",valueText:G(r.due_7d_idr),footHtml:`${l(se(L))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:G(o.cash_floor_14d_idr),footHtml:`${l(se(F))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(m??0)>=0?"Aman":"Defisit",badgeClass:(m??0)>=0?"is-ok":"is-danger",valueText:G(o.buffer_above_floor_idr),footHtml:g},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:G(o.period_cash_in_idr),footHtml:`${l(se(M))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:G(o.period_cash_out_idr),footHtml:`${l(se(C))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(f??0)>=0?"Surplus":"Defisit",badgeClass:(f??0)>=0?"is-ok":"is-warn",valueText:G(o.period_net_cash_idr),footHtml:`${l(se(q))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:G(o.peak_daily_burn_idr),footHtml:`${l(se(K))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${r.paid_count} faktur`,badgeClass:"is-ok",valueText:G(r.paid_idr),footHtml:`${l(se(Q))} dari total tagihan`}],z=mt(a.kpiSlots,"monitoring",N,X,4),ee=Yt("monitoring",N,z),ie=n.units.length>1?n.is_group?'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>':'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>':"",U=n.units.length>1?`${ie}<div class="unit-pulse-strip" aria-label="${n.is_group?"Ringkasan likuiditas per unit bisnis":"Ringkasan likuiditas per cabang"}">${n.units.map(J=>{const te=At(J.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${l(J.entity_name)}</span>
                  <span class="badge ${te.badgeClass}">${l(te.text)} (${l(it(J.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${l(G(J.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${l(G(J.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",T=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",v=[{id:"7d",label:"7 Hari",start:Rt(T,-6),end:T},{id:"30d",label:"30 Hari",start:Rt(T,-29),end:T},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(J=>{const te=a.monStartDate===J.start&&a.monEndDate===J.end;return`<button type="button" class="seg-btn" data-date-preset="${J.id}" data-start="${J.start}" data-end="${J.end}" aria-pressed="${te}">${l(J.label)}</button>`}).join(""),B=a.monChartMode==="monthly"?"Tren Saldo Kas Bulanan":a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",Y=a.monChartMode==="monthly"?"Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari.":a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",S=us({mode:a.monChartMode,monthly:n.monthly_series??[],weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:o.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),R=s.invoices,H=R.find(J=>J.invoice_id===a.monSelectedInvoiceId)??R[0]??null,ae=R.length===0?`<div class="state-box">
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
              ${R.map(J=>{const te=En(J.aging_bucket,J.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(H==null?void 0:H.invoice_id)===J.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${l(J.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${l(J.supplier_name)}</span>
                            <span class="row-sub">${l(J.invoice_id)} | ${l(J.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${l(J.entity_name)}</td>
                      <td style="white-space:nowrap;">${l(pe(J.due_date))}</td>
                      <td><span class="badge ${te.cls}">${l(te.label)}</span></td>
                      <td class="num">${l(G(J.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${U}

    ${ee}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(B)}</h2>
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
          ${v}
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
      ${S}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Operasional Utang, Piutang, dan Rekonsiliasi Bank</h2>
          <p class="subline">Pantau arus kas keluar (AP), umur piutang kas masuk (AR), serta pencocokan rekening koran bank.</p>
        </div>
        <div class="seg-group" role="tablist" aria-label="Sub-tab operasional monitoring">
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${a.monOpsTab==="ap"}">Utang Usaha (${R.length})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ar" aria-selected="${a.monOpsTab==="ar"}">Piutang AR (${((ge=a.monArAging)==null?void 0:ge.summary.open_count)??0})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="bank" aria-selected="${a.monOpsTab==="bank"}">Rekonsiliasi Bank (${((he=a.monBankRecon)==null?void 0:he.summary.total_lines)??0})</button>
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
            ${ae}`:a.monOpsTab==="ar"?(()=>{const J=a.monArAging;if(!J)return De(4,5,"Memuat data umur Piutang Usaha...");const te=J.summary.buckets.map(le=>`
                  <div class="kv-cell">
                    <span>${l(le.label)} (${le.count})</span>
                    <strong>${l(G(le.amount_idr))}</strong>
                  </div>`).join(""),fe=J.invoices.map(le=>`
                  <tr>
                    <td><strong>${l(le.customer_name)}</strong><div class="subline">${l(le.invoice_id)}</div></td>
                    <td>${l(le.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(pe(le.due_date))}</td>
                    <td><span class="badge ${le.days_overdue>30?"is-danger":le.days_overdue>0?"is-warn":"is-ok"}">${l(le.aging_label)}</span></td>
                    <td class="num">${l(G(le.outstanding_idr))}</td>
                  </tr>`).join("");return`
                  <div class="kv-mini" style="margin-bottom:14px;">${te}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${fe||'<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>'}</tbody>
                    </table>
                  </div>`})():(()=>{var ya;const J=a.monBankRecon,te=a.companyId===a.entityId,fe=!!((ya=a.session)!=null&&ya.is_demo),le=J?`<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${l(G(J.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${J.summary.bank_balance_idr?l(G(J.summary.bank_balance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${J.summary.variance_idr?l(G(J.summary.variance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${J.summary.matched_count} / ${J.summary.unmatched_count}</strong></div>
                     </div>`:"",Se=!te&&!fe?`<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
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
                     </form>`:`<p class="subline" style="margin-bottom:12px;">${te?"Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank.":"Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`,ve=((J==null?void 0:J.lines)??[]).map(ke=>`
                  <tr>
                    <td style="white-space:nowrap;">${l(pe(ke.txn_date))}</td>
                    <td><span class="badge ${ke.direction==="credit"?"is-ok":"is-warn"}">${ke.direction==="credit"?"Masuk (AR)":"Keluar (AP)"}</span></td>
                    <td><strong>${l(ke.reference||"-")}</strong><div class="subline">${l(ke.counterparty||"-")}</div></td>
                    <td class="num">${l(G(ke.amount_idr))}</td>
                    <td><span class="badge ${ke.match_status==="unmatched"?"is-warn":"is-ok"}">${ke.match_status==="confirmed"?"Terkonfirmasi":ke.match_status==="auto_matched"?`Cocok (${ke.target_ref})`:"Perlu Tinjauan"}</span></td>
                    <td>${!fe&&ke.match_status!=="confirmed"?`<button type="button" class="btn" data-bank-confirm="${l(ke.id)}" data-bank-ref="${l(ke.target_ref||ke.reference||"MANUAL")}">Konfirmasi</button>`:`<span class="subline">${l(ke.matched_by||"-")}</span>`}</td>
                  </tr>`).join("");return`
                  ${le}
                  ${Se}
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Tanggal</th><th>Arah</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th><th>Status</th><th>Aksi</th></tr>
                      </thead>
                      <tbody>${ve||'<tr><td colspan="6">Belum ada baris mutasi bank diimpor untuk cakupan ini.</td></tr>'}</tbody>
                    </table>
                  </div>`})()}
    </article>

    ${(()=>{var le,Se;const J=((le=a.monInvoiceDrafts)==null?void 0:le.drafts)??[];if(J.length===0)return"";const te=((Se=a.monInvoiceDrafts)==null?void 0:Se.pending_count)??0,fe=!!(a.session&&a.session.scopes.some(ve=>ve.company_id===a.companyId&&(ve.entity_id===a.entityId||ve.entity_id==="*")&&ve.permissions.includes("approve")));return`
    <article class="card" id="card-wa-ocr-drafts">
      <div class="card-head">
        <div>
          <h2>Antrean Draf Faktur WhatsApp (OCR)</h2>
          <p class="subline">Faktur tempo dari bot WhatsApp yang menunggu persetujuan masuk ke daftar tagihan resmi.</p>
        </div>
        <span class="badge ${te>0?"is-warn":"is-ok"}">${te} menunggu tinjauan</span>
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
            ${J.map(ve=>{const ya=ve.status==="approved"?'<span class="badge is-ok">Disetujui</span>':ve.status==="rejected"?'<span class="badge is-danger">Ditolak</span>':'<span class="badge is-warn">Menunggu</span>',ke=ve.status==="pending_review"&&fe?`<div style="display:flex; gap:6px; flex-wrap:wrap;">
                         <button type="button" class="btn btn-primary" data-wa-draft-approve="${l(ve.id)}">Setujui</button>
                         <button type="button" class="btn" data-wa-draft-reject="${l(ve.id)}">Tolak</button>
                       </div>`:`<span class="subline">${l(ve.reviewed_by||"Selesai")}</span>`;return`
                  <tr>
                    <td>
                      <strong>${l(ve.invoice_number)}</strong>
                      <div class="subline">${l(ve.supplier_name)} (${l(ve.item_name)})</div>
                    </td>
                    <td>${l(ve.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(pe(ve.due_date))}</td>
                    <td class="num">${l(G(ve.amount_idr))}</td>
                    <td>${ya}</td>
                    <td>${ke}</td>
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
        ${Pn(H)}
      </div>
    </aside>
  `,Xt({root:e,scopeKey:"monitoring",catalog:N,defaultKeys:X,activeKeys:z,onChangeSlots:t.onChangeKpiSlots}),(_e=e.querySelector("#btn-mon-retry-inline"))==null||_e.addEventListener("click",()=>void t.onReload()),(Le=e.querySelector("#btn-cf-monthly"))==null||Le.addEventListener("click",()=>void t.onChartModeChange("monthly")),(Ae=e.querySelector("#btn-cf-weekly"))==null||Ae.addEventListener("click",()=>void t.onChartModeChange("weekly")),(qa=e.querySelector("#btn-cf-daily"))==null||qa.addEventListener("click",()=>void t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(J=>{J.addEventListener("click",()=>{t.onSelectChartIdx(Number(J.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(J=>{J.addEventListener("click",()=>{const te=J.dataset.start||"2026-01-01",fe=J.dataset.end||"2026-12-31";t.onDateRangeChange(te,fe)})}),(va=e.querySelector("#form-date-range"))==null||va.addEventListener("submit",J=>{var le,Se;J.preventDefault();const te=((le=e.querySelector("#mon-start"))==null?void 0:le.value)||"2026-01-01",fe=((Se=e.querySelector("#mon-end"))==null?void 0:Se.value)||"2026-12-31";if(te>fe){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(te,fe)}),(kt=e.querySelector("#form-payables-filter"))==null||kt.addEventListener("submit",J=>{var le,Se;J.preventDefault();const te=((le=e.querySelector("#flt-pay-status"))==null?void 0:le.value)??"all",fe=((Se=e.querySelector("#flt-pay-search"))==null?void 0:Se.value.trim())??"";t.onFilterPayables(te,fe)}),(_t=e.querySelector("#btn-reset-payables"))==null||_t.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(J=>{J.addEventListener("click",()=>{const te=J.dataset.invId;te&&t.onSelectInvoice(te)})}),($t=e.querySelector("#btn-close-mon-drawer"))==null||$t.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(wt=e.querySelector("#mon-drawer-backdrop"))==null||wt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),e.querySelectorAll("[data-wa-draft-approve]").forEach(J=>{J.addEventListener("click",()=>{const te=J.dataset.waDraftApprove;te&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(te,"approve","Disetujui melalui Monitoring Harian.")})}),e.querySelectorAll("[data-wa-draft-reject]").forEach(J=>{J.addEventListener("click",()=>{const te=J.dataset.waDraftReject;te&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(te,"reject","Ditolak oleh operator keuangan.")})}),e.querySelectorAll("[data-mon-ops-tab]").forEach(J=>{J.addEventListener("click",()=>{const te=J.dataset.monOpsTab;te&&t.onSelectMonOpsTab&&t.onSelectMonOpsTab(te)})}),(St=e.querySelector("#form-bank-import"))==null||St.addEventListener("submit",J=>{var le,Se;J.preventDefault();const te=((le=e.querySelector("#sel-bank-fmt"))==null?void 0:le.value)??"auto",fe=((Se=e.querySelector("#txt-bank-statement"))==null?void 0:Se.value.trim())??"";fe&&t.onImportBankStatement&&t.onImportBankStatement(fe,te)}),e.querySelectorAll("[data-bank-confirm]").forEach(J=>{J.addEventListener("click",()=>{const te=J.dataset.bankConfirm,fe=J.dataset.bankRef||"MANUAL";te&&t.onConfirmBankMatch&&t.onConfirmBankMatch(te,"confirmed",fe)})}),vt(e)}const Ln=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],ms=[2025,2026,2027,2028],Dt='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',bs='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',dt={base:"Dasar",upside:"Optimis",downside:"Konservatif"},gs=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],fs=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function vs(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?gs:fs}const ys={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},google_sheets_live:{title:"Google Sheets Privat (Live)",desc:"Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account."},local_folder_sync:{title:"Folder Sinkronisasi Lokal",desc:"Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function me(e){const a=I(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function ct(e){const a=I(e);return a===null?"0":String(Math.round(a/1e6))}function hs(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function Ge(e,a){return dt[e]?dt[e]:a||e}function Cn(e,a,t){var h,A,w,E,k,x,g,_,P,L,F,M,C,q,K,Z,Q,X,N,z,ee,ie,U,T,W,v,B,Y;const n=e.scored_drivers??t,s=new Map((n??[]).map(S=>[S.key,S])),o=(S,R)=>{const H=I(S);return H===null?R:H},r=a.revenue_growth_pct??((h=s.get("revenue_growth_pct"))==null?void 0:h.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",d=a.variable_cost_ratio??e.drivers.variable_cost_ratio,c=d!=null?(o(d,.4)*100).toFixed(1):"40.0",u=a.cogs_ratio_pct??((A=s.get("cogs_ratio_pct"))==null?void 0:A.value)??e.drivers.cogs_ratio_pct??c,m=a.opex_change_pct??((w=s.get("opex_change_pct"))==null?void 0:w.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",y=o(a.ar_days??e.drivers.ar_days,18),$=o(a.ap_days??e.drivers.ap_days,24),p=String(Math.round(y-$)),f=a.working_capital_days??((E=s.get("working_capital_days"))==null?void 0:E.value)??e.drivers.working_capital_days??p;return[{key:"revenue_growth_pct",label:((k=s.get("revenue_growth_pct"))==null?void 0:k.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(o(r,0)).toFixed(1),min:((x=s.get("revenue_growth_pct"))==null?void 0:x.min)??-30,max:((g=s.get("revenue_growth_pct"))==null?void 0:g.max)??50,step:((_=s.get("revenue_growth_pct"))==null?void 0:_.step)??.5,impact_score:((P=s.get("revenue_growth_pct"))==null?void 0:P.impact_score)??35,rationale:((L=s.get("revenue_growth_pct"))==null?void 0:L.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((F=s.get("cogs_ratio_pct"))==null?void 0:F.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(o(u,40)).toFixed(1),min:((M=s.get("cogs_ratio_pct"))==null?void 0:M.min)??10,max:((C=s.get("cogs_ratio_pct"))==null?void 0:C.max)??85,step:((q=s.get("cogs_ratio_pct"))==null?void 0:q.step)??.5,impact_score:((K=s.get("cogs_ratio_pct"))==null?void 0:K.impact_score)??25,rationale:((Z=s.get("cogs_ratio_pct"))==null?void 0:Z.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((Q=s.get("opex_change_pct"))==null?void 0:Q.label)??"Perubahan Beban Operasional",unit:"%",value:Number(o(m,2)).toFixed(1),min:((X=s.get("opex_change_pct"))==null?void 0:X.min)??-20,max:((N=s.get("opex_change_pct"))==null?void 0:N.max)??30,step:((z=s.get("opex_change_pct"))==null?void 0:z.step)??.5,impact_score:((ee=s.get("opex_change_pct"))==null?void 0:ee.impact_score)??20,rationale:((ie=s.get("opex_change_pct"))==null?void 0:ie.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((U=s.get("working_capital_days"))==null?void 0:U.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(o(f,-6))),min:((T=s.get("working_capital_days"))==null?void 0:T.min)??-30,max:((W=s.get("working_capital_days"))==null?void 0:W.max)??60,step:((v=s.get("working_capital_days"))==null?void 0:v.step)??1,impact_score:((B=s.get("working_capital_days"))==null?void 0:B.impact_score)??20,rationale:((Y=s.get("working_capital_days"))==null?void 0:Y.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function ks(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),s=p=>n.reduce((f,h)=>f+(I(p(h))??0),0).toFixed(2),o=n.some(p=>I(p.budget_revenue_idr)!==null),r=s(p=>p.revenue_idr),d=s(p=>p.net_income_idr),c=o?s(p=>p.budget_revenue_idr):null,u=o?s(p=>p.budget_net_income_idr):null,m=c!==null?((I(r)??0)-(I(c)??0)).toFixed(2):null,y=u!==null?((I(d)??0)-(I(u)??0)).toFixed(2):null,$=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(p=>p.period_id),is_locked_actual:n.length>0&&n.every(p=>p.is_locked_actual),revenue_idr:r,cogs_idr:s(p=>p.cogs_idr),gross_profit_idr:s(p=>p.gross_profit_idr),opex_idr:s(p=>p.opex_idr),ebitda_idr:s(p=>p.ebitda_idr),tax_idr:s(p=>p.tax_idr),net_income_idr:d,ending_cash_idr:($==null?void 0:$.ending_cash_idr)??"0.00",budget_revenue_idr:c,budget_net_income_idr:u,variance_revenue_idr:m,variance_net_income_idr:y})}return a}function _s(e,a){var F,M;if(!e.length)return"";const t=720,n=242,s=58,o=16,r=28,d=34,c=t-s-o,u=n-r-d,m=c/e.length,y=e.map(C=>(I(C.revenue_idr)??0)/1e6),$=e.map(C=>(I(C.ending_cash_idr)??0)/1e6),p=(I((F=e[e.length-1])==null?void 0:F.cash_floor_14d_idr)??0)/1e6,f=Math.max(...y,...$,p,50)*1.18,h=C=>r+u-Math.max(0,C)/f*u,A=r+u,w=a?0:e.filter(C=>C.is_locked_actual).length,E=s+w*m;let k=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;k+=`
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
  `,w>0&&(k+=`<rect x="${s}" y="${r}" width="${(E-s).toFixed(1)}" height="${u}" fill="#F2F4FB" rx="4"/>`,k+=`<text x="${(s+(E-s)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),w<e.length&&(k+=`<rect x="${E.toFixed(1)}" y="${r}" width="${(t-o-E).toFixed(1)}" height="${u}" fill="#F8FAFF" rx="4"/>`,k+=`<text x="${(E+(t-o-E)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const C of[0,.5,1]){const q=f*C,K=h(q);k+=`<line x1="${s}" y1="${K.toFixed(1)}" x2="${t-o}" y2="${K.toFixed(1)}" stroke="#E4E8F2"/>`,k+=`<text x="${s-8}" y="${(K+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(q)} jt</text>`}w>0&&w<e.length&&(k+=`<line x1="${E.toFixed(1)}" y1="${r}" x2="${E.toFixed(1)}" y2="${A}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const x=s+.5*m,g=s+(e.length-.5)*m,_=$.map((C,q)=>`${q===0?"M":"L"}${(s+(q+.5)*m).toFixed(1)} ${h(C).toFixed(1)}`).join(" "),P=`${_} L${g.toFixed(1)} ${A.toFixed(1)} L${x.toFixed(1)} ${A.toFixed(1)} Z`;if(k+=`<path d="${P}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,k+=`<line class="vf-crosshair" x1="${x.toFixed(1)}" y1="${r}" x2="${x.toFixed(1)}" y2="${A}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,p>0){const C=h(p);k+=`<line x1="${s}" y1="${C.toFixed(1)}" x2="${t-o}" y2="${C.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}k+=`<path d="${_}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const L=Math.min(28,m*.54);return e.forEach((C,q)=>{const K=s+(q+.5)*m,Z=s+q*m,Q=h(y[q]),X=Math.max(3,A-Q),N=h($[q]),z=!a&&C.is_locked_actual,ee=Ln[(C.month_no-1)%12]??C.period_id.slice(5),ie=C.period_id.slice(0,4),U=I(C.cash_buffer_idr)??0,T=fa({title:`${ee} ${ie}`,badge:z?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:z?"ok":"accent",rows:[{label:"Pendapatan",value:G(C.revenue_idr),dot:z?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:G(C.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:G(C.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:G(C.cash_buffer_idr,!0),tone:U>=0?"pos":"neg"}]});k+=`<g class="vf-chart-col" data-chart-slot="${q}" data-cx="${K.toFixed(1)}" data-vf-tip="${T}" tabindex="0">`,k+=`<rect class="vf-hit-zone" x="${Z.toFixed(1)}" y="${r}" width="${m.toFixed(1)}" height="${u}" fill="transparent"/>`,k+=`<rect class="vf-chart-bar" x="${(K-L/2).toFixed(1)}" y="${Q.toFixed(1)}" width="${L.toFixed(1)}" height="${X.toFixed(1)}" rx="4" fill="url(#${z?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,k+=`<circle class="vf-dot-halo" cx="${K.toFixed(1)}" cy="${N.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,k+=`<circle class="vf-dot-core" cx="${K.toFixed(1)}" cy="${N.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,k+=`<text x="${K.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${z?"500":"700"}" fill="#1C1B29">${l(ee)}</text>`,k+="</g>"}),k+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${l(G(((M=e[e.length-1])==null?void 0:M.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${k}</div></div>
  `}function $s(e,a,t){const n=a.summary,s=I(n.annual_revenue_idr),o=I(n.annual_net_income_idr),r=I(n.ending_cash_idr),d=I(n.cash_floor_14d_idr),c=I(n.annual_ebitda_idr),u=I(t.summary.annual_revenue_idr),m=I(t.summary.annual_net_income_idr),y=a.scenario_key==="base",$=!y&&s!==null&&u&&Math.abs(u)>.01?(s-u)/Math.abs(u)*100:null,p=!y&&o!==null&&m&&Math.abs(m)>.01?(o-m)/Math.abs(m)*100:null,f=r!==null&&d!==null&&d>0?(r-d)/d*100:null,h=c!==null&&s&&Math.abs(s)>.01?c/Math.abs(s)*100:null,A=I(n.budget_revenue_idr)??(a.months.some(L=>I(L.budget_revenue_idr)!==null)?a.months.reduce((L,F)=>L+(I(F.budget_revenue_idr)??0),0):null),w=I(n.fvb_revenue_pct)??(s!==null&&A!==null&&Math.abs(A)>.01?(s-A)/Math.abs(A)*100:null),E=hs(n.cash_status),k=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${Ge(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${Ge(a.scenario_key,a.scenario_name)})`,x=e.planMode==="forecast"&&w!==null?`Prakiraan vs Anggaran (FvB) <span class="${ue(w,!0)}">${l(se(w,!0))}</span>`:!y&&$!==null?`Selisih vs Skenario Dasar <span class="${ue($,!0)}">${l(se($,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,g=!y&&p!==null?`Selisih vs Dasar <span class="${ue(p,!0)}">${l(se(p,!0))}</span>`:`Margin bersih ${l(se(n.net_margin_pct))}`,_=f===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${ue(f,!0)}">${l(se(f,!0))}</span> ${f>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,P=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:w===null?"Belum Ada Anggaran":w>=0?"Di Atas Target":"Di Bawah Target",badgeCls:w===null?"":w>=0?"is-ok":"is-warn",val:w===null?"n.a.":se(w,!0),valCls:ue(w,!0),foot:w===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:G(n.annual_ebitda_idr),valCls:"",foot:`${l(se(h))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${l(k)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${l(G(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${x}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${l(se(n.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${g}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(G(n.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${e.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${E.cls}">${l(E.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${_}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(G(n.ending_cash_idr))}</div>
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
  `}function ws(e,a,t,n){const s=e.planMode==="budget",o=e.planMode==="forecast"&&e.planCadence==="quarterly",r=t&&!n&&!o,d=!!e.planCollapsedGroups.rev,c=!!e.planCollapsedGroups.cost;if(o){const k=ks(a),x=I(a.summary.annual_revenue_idr),g=k.some(C=>I(C.budget_revenue_idr)!==null)?k.reduce((C,q)=>C+(I(q.budget_revenue_idr)??0),0):null,_=x!==null&&g!==null&&Math.abs(g)>.01?(x-g)/Math.abs(g)*100:null,P=I(a.summary.annual_net_income_idr),L=k.some(C=>I(C.budget_net_income_idr)!==null)?k.reduce((C,q)=>C+(I(q.budget_net_income_idr)??0),0):null,F=P!==null&&L!==null&&Math.abs(L)>.01?(P-L)/Math.abs(L)*100:null,M=[{label:"Pendapatan Usaha",values:k.map(C=>me(C.revenue_idr)),total:me(a.summary.annual_revenue_idr),fvbPct:_,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:k.map(C=>me(C.cogs_idr)),total:me(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:k.map(C=>me(C.gross_profit_idr)),total:me(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:k.map(C=>me(C.opex_idr)),total:me(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:k.map(C=>me(C.ebitda_idr)),total:me(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:k.map(C=>me(C.tax_idr)),total:me(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:k.map(C=>me(C.net_income_idr)),total:me(a.summary.annual_net_income_idr),fvbPct:F,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:k.map(C=>me(C.ending_cash_idr)),total:me(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${k.map(C=>`<th scope="col" class="num ${C.is_locked_actual?"col-locked":"col-edit"}">${C.is_locked_actual?`${Dt} `:""}${l(C.label??C.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${M.map(C=>`
              <tr class="${C.cls??""}">
                <th scope="row" class="sticky-col">${l(C.label)}</th>
                ${C.values.map((q,K)=>{var Z;return`<td class="num ${(Z=k[K])!=null&&Z.is_locked_actual?"col-locked":""}">${l(q)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${l(C.total)}</td>
                <td class="num ${ue(C.fvbPct,!0,C.higherBetter??!0)}">${l(se(C.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const u=a.months,m=!s&&u.some(k=>I(k.budget_revenue_idr)!==null),y=m?u.reduce((k,x)=>k+(I(x.budget_revenue_idr)??0),0):null,$=I(a.summary.annual_revenue_idr),p=$!==null&&y!==null&&Math.abs(y)>.01?($-y)/Math.abs(y)*100:null,f=m?u.reduce((k,x)=>k+(I(x.budget_net_income_idr)??0),0):null,h=I(a.summary.annual_net_income_idr),A=h!==null&&f!==null&&Math.abs(f)>.01?(h-f)/Math.abs(f)*100:null,w=(k,x,g,_,P,L)=>{const F=u.map(M=>{var Q;const C=!s&&M.is_locked_actual,q=(Q=e.planDraftOverrides[M.period_id])==null?void 0:Q[x],K=q??g(M);return C||!r?`<td class="num ${C?"col-locked":""}">${l(me(K))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${q!=null?"is-modified":""}"
              value="${l(ct(K))}"
              step="1"
              data-plan-period="${l(M.period_id)}"
              data-plan-field="${l(x)}"
              aria-label="${l(`${k} ${M.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${L?"is-child-hidden":""}" data-plan-child="${l(P)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${l(k)}</th>
        ${F}
        <td class="num" style="font-weight:700;">${l(me(_))}</td>
        ${s?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},E=(k,x,g,_,P,L)=>{const F=L?`<button type="button" class="plan-row-toggle" data-plan-group="${l(L)}" aria-expanded="${!e.planCollapsedGroups[L]}">${bs}<span>${l(k)}</span></button>`:l(k),M=u.map(q=>`<td class="num ${!s&&q.is_locked_actual?"col-locked":""}">${l(me(x(q)))}</td>`).join(""),C=s?"":`<td class="num ${ue(_,!0,!0)}">${l(se(_,!0))}</td>`;return`
      <tr class="${P}">
        <th scope="row" class="sticky-col">${F}</th>
        ${M}
        <td class="num">${l(me(g))}</td>
        ${C}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${u.map(k=>{const x=!s&&k.is_locked_actual,g=Ln[(k.month_no-1)%12]??k.period_id.slice(5),_=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${x?"col-locked":"col-edit"}">${x?`${Dt} `:""}${l(g)} '${_}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${s?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${E("Pendapatan Usaha",k=>k.revenue_idr,a.summary.annual_revenue_idr,p,"is-group-row","rev")}
          ${w("Pendapatan Utama Unit","revenue_idr",k=>k.revenue_idr,a.summary.annual_revenue_idr,"rev",d)}
          ${E("HPP dan Beban Operasional",k=>((I(k.cogs_idr)??0)+(I(k.opex_idr)??0)).toFixed(2),((I(a.summary.annual_cogs_idr)??0)+(I(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
          ${w("Harga Pokok Penjualan (HPP)","cogs_idr",k=>k.cogs_idr,a.summary.annual_cogs_idr,"cost",c)}
          ${w("Beban Operasional (OpEx)","opex_idr",k=>k.opex_idr,a.summary.annual_opex_idr,"cost",c)}
          ${E("Laba Kotor",k=>k.gross_profit_idr,a.summary.annual_gross_profit_idr,null,"")}
          ${E("EBITDA",k=>k.ebitda_idr,a.summary.annual_ebitda_idr,null,"")}
          ${E("Estimasi Pajak",k=>k.tax_idr,a.summary.annual_tax_idr,null,"")}
          ${E("Laba Bersih",k=>k.net_income_idr,a.summary.annual_net_income_idr,A,"is-total")}
          ${E("Saldo Kas Akhir",k=>k.ending_cash_idr,a.summary.ending_cash_idr,null,"is-total")}
        </tbody>
      </table>
    </div>
  `}function Ss(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const s=n.zbb_packages??[],o=s.reduce((r,d)=>r+(I(d.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${l(G(o.toFixed(2)))}/bln</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Isi alokasi bulanan (Rp juta) dan alasan pengajuan untuk setiap pos agar total beban operasional terhitung otomatis.</p>
        <div class="plan-zbb-list">
          ${s.map(r=>`
            <div class="plan-zbb-card" data-zbb-pkg="${l(r.key)}">
              <div class="plan-driver-head">
                <label class="plan-driver-lbl" for="zbb-amt-${l(r.key)}">${l(r.label)}</label>
                <span class="badge">${l(r.coa_code)}</span>
              </div>
              <div class="plan-zbb-row">
                <input
                  id="zbb-amt-${l(r.key)}"
                  type="number"
                  min="0"
                  step="1"
                  class="plan-driver-num"
                  style="width:104px;"
                  value="${l(ct(r.monthly_idr))}"
                  data-zbb-amt="${l(r.key)}"
                  aria-label="Nominal bulanan ${l(r.label)} dalam Rp juta"
                  ${t?"disabled":""}
                >
                <span class="plan-driver-unit">Rp jt/bln</span>
              </div>
              <input
                type="text"
                class="plan-zbb-just"
                maxlength="180"
                value="${l(r.justification)}"
                placeholder="Alasan pengajuan pos ini"
                data-zbb-just="${l(r.key)}"
                aria-label="Alasan ${l(r.label)}"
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
            value="${l(ct(n.flexible.fixed_opex_monthly_idr))}"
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
    `:""}function xs(e,a,t,n){var d;const s=Cn(a,e.planDraftDrivers,(d=e.planData)==null?void 0:d.scored_drivers),o=!t||n||e.planSaving;return`
    ${Ss(e,e.planDraftMethod,o)}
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
              ${o?"disabled":""}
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
                ${o?"disabled":""}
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
  `}function As(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return ia(4,"Memuat status sumber data aktual...");const s=e.planSourceData,o=(s==null?void 0:s.active_source.source_type)??"dummy_seeded",r=["dummy_seeded","spreadsheet_upload","google_sheets_live","local_folder_sync","accurate_online","mekari_jurnal"],d=e.planUploadPreview,c=e.planErpResult,u=e.planLiveSyncResult,m=(s==null?void 0:s.active_source.metadata)??{},y=s==null?void 0:s.active_source.live_credentials,$=r.map(g=>{const _=ys[g],P=s==null?void 0:s.available_connectors.find(M=>M.source_type===g),L=o===g,F=(P==null?void 0:P.connection_status)==="active"?"Aktif":(P==null?void 0:P.connection_status)==="configured"?"Siap":(P==null?void 0:P.connection_status)==="pending_oauth"?"Perlu Token":L?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${L?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${l(_.title)}</strong>
            <span class="badge ${(P==null?void 0:P.connection_status)==="active"||L?"is-ok":"is-warn"}">${l(F)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${l(_.desc)}</p>
          <button
            type="button"
            class="btn ${L?"btn-primary":""}"
            style="width:100%;"
            data-src-mode="${g}"
            ${!a||n||L?"disabled":""}
          >
            ${L?"Sumber Aktif":"Aktifkan Mode Ini"}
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
                <p class="subline"><strong>${l(d.filename)}</strong>: ${d.valid_row_count} baris valid, ${d.unmapped_row_count} belum terpetakan, ${d.error_row_count} galat.</p>
                ${d.valid_preview.length>0?`<div class="table-scroll" style="margin-top:6px;">
                        <table>
                          <thead><tr><th>Akun Lokal</th><th>Kode Grup</th><th class="num">Nominal</th></tr></thead>
                          <tbody>
                            ${d.valid_preview.slice(0,6).map(g=>`<tr><td>${l(String(g.local_account_name??g.local_account_code??""))}</td><td>${l(String(g.group_account_code??""))}</td><td class="num">${l(G(String(g.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&d.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${l(d.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",f=(s==null?void 0:s.oauth_connections)??{},h=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${["accurate_online","mekari_jurnal"].map(g=>{const _=f[g],P=g==="accurate_online"?"Accurate Online":"Mekari Jurnal",L=_!=null&&_.connected?`<span class="badge is-ok">${_.mode==="sandbox"?"Sandbox Aktif":"OAuth Aktif"}</span>`:'<span class="badge">Belum Tersambung</span>';return`
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${P}</strong>
                  ${L}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${_!=null&&_.connected?`<button type="button" class="btn btn-primary" data-erp-check="${g}" style="flex:1;">Tarik Neraca Saldo</button>
                         <button type="button" class="btn" data-erp-disconnect="${g}">Putuskan</button>`:`<button type="button" class="btn btn-soft" data-erp-sandbox="${g}" style="flex:1;">Aktifkan Mode Sandbox</button>
                         <button type="button" class="btn" data-erp-check="${g}">Uji Koneksi</button>`}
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
                ${s.coa_mappings.slice(0,8).map(g=>`<tr><td>${l(g.local_account_code)} ${l(g.local_account_name)}</td><td><strong>${l(g.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"",w=e.planLiveSyncBusy,E=String(m.data_kind??"daily_cash")==="trial_balance"?"trial_balance":"daily_cash",k=!n&&a&&o==="google_sheets_live"?`
      <div class="plan-source-subbox">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <h3 style="margin:0;">Konfigurasi Google Sheets Privat</h3>
          <span class="badge ${y!=null&&y.has_credentials?"is-ok":"is-warn"}">
            ${y!=null&&y.has_credentials?"Kredensial Tersimpan":"Belum Ada Kredensial"}
          </span>
        </div>
        ${y!=null&&y.client_email?`<p class="subline" style="margin:0 0 8px;">Bagikan izin Viewer spreadsheet ke: <strong>${l(y.client_email)}</strong></p>`:'<p class="subline" style="margin:0 0 8px;">Tempel JSON Service Account Google Cloud atau atur env VERIFAT_GSHEETS_SA_JSON_PATH di server.</p>'}
        <form id="form-live-gsheets" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-gsheets-url">Tautan atau ID Google Sheets</label>
            <input id="inp-gsheets-url" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." value="${l(String(m.spreadsheet_url??m.spreadsheet_id??""))}" ${w?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-range">Rentang Tab</label>
            <input id="inp-gsheets-range" type="text" placeholder="KasHarian!A1:F500" value="${l(String(m.sheet_range??"KasHarian!A1:F500"))}" ${w?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-kind">Jenis Data</label>
            <select id="inp-gsheets-kind" ${w?"disabled":""}>
              <option value="daily_cash" ${E==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${E==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div class="field">
            <label for="inp-gsheets-sa">JSON Service Account (Opsional, Dienkripsi Fernet)</label>
            <textarea id="inp-gsheets-sa" rows="3" placeholder='{"type":"service_account","client_email":"...","private_key":"..."}' ${w?"disabled":""}></textarea>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${w?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="google_sheets_live" data-live-test="1" ${w?"disabled":""}>Uji Koneksi</button>
            <button type="button" class="btn" data-live-sync="google_sheets_live" data-live-test="0" ${w?"disabled":""}>${w?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${u&&u.source_type==="google_sheets_live"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(u.status)}):</strong> ${l(u.message)}</p>`:""}
      </div>
    `:"",x=!n&&a&&o==="local_folder_sync"?`
      <div class="plan-source-subbox">
        <h3>Konfigurasi Folder Sinkronisasi Lokal</h3>
        <p class="subline" style="margin:0 0 8px;">Arahkan ke subfolder relatif di dalam akar izin server (bawaan state/sync_inbox atau env VERIFAT_ALLOWED_SYNC_ROOTS).</p>
        <form id="form-live-local" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-local-folder">Jalur Folder atau Berkas (.csv / .xlsx)</label>
            <input id="inp-local-folder" type="text" placeholder="bu_01_fnb" value="${l(String(m.folder_path??e.entityId))}" ${w?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-local-kind">Jenis Data</label>
            <select id="inp-local-kind" ${w?"disabled":""}>
              <option value="daily_cash" ${E==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${E==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${w?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="local_folder_sync" data-live-test="1" ${w?"disabled":""}>Uji Jalur</button>
            <button type="button" class="btn" data-live-sync="local_folder_sync" data-live-test="0" ${w?"disabled":""}>${w?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${u&&u.source_type==="local_folder_sync"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(u.status)}):</strong> ${l(u.message)}</p>`:""}
      </div>
    `:"";return`
    ${n?'<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>':""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${$}
      ${k}
      ${x}
      ${p}
      ${h}
      ${A}
    </div>
  `}function Es(e,a,t){var _,P,L,F,M,C,q,K,Z,Q,X,N,z,ee,ie,U,T,W,v,B,Y;if(a.planLoading&&!a.planData){e.innerHTML=gi();return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(_=e.querySelector("#btn-plan-retry"))==null||_.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,(P=e.querySelector("#btn-plan-reload"))==null||P.addEventListener("click",()=>void t.onReload());return}const s=Te(a,"edit"),o=Te(a,"approve"),r=n.is_group,d=a.planMode==="budget",c=n.scenarios.find(S=>S.scenario_key===a.planScenarioKey)??n.scenarios[0],u=n.scenarios.find(S=>S.scenario_key==="base")??c,m=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:ms,y=Array.from({length:12},(S,R)=>{const H=String(R+1).padStart(2,"0");return`${a.planFiscalYear}-${H}`}),$=n.versions.find(S=>S.basis_type==="budget"),p=n.versions.find(S=>S.basis_type==="forecast"),f=d?$?`Anggaran Resmi V${$.version_no} (${Ge($.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:p?`Prakiraan Resmi V${p.version_no} (${Ge(p.scenario_key)})`:"Belum Ada Prakiraan Resmi",h=a.planDockTab==="drivers"?xs(a,c,s,r):As(a,s,o,r),A=vs(a),w=A.find(S=>S.key===a.planDraftMethod)??A[0],E=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",k=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",x=d?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",g=d?`Menetapkan skenario ${Ge(c.scenario_key,c.scenario_name)} dengan metode ${w.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${Ge(c.scenario_key,c.scenario_name)} dengan metode ${w.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
    ${a.planError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.planError)}</span></div>`:""}
    ${r?'<div class="feedback-banner is-info">Tampilan Konsolidasi Grup menampilkan agregasi 3 unit bisnis secara baca saja. Pilih salah satu unit bisnis di menu entitas untuk menyunting draf atau menetapkan versi resmi.</div>':""}

    <div class="tonal-card">
      <div class="plan-top-toolbar">
        <div class="seg-group" role="tablist" aria-label="Pilih mode perencanaan">
          <button type="button" role="tab" class="seg-btn" id="tab-plan-budget" data-plan-mode="budget" aria-selected="${d}">Anggaran (Budget)</button>
          <button type="button" role="tab" class="seg-btn" id="tab-plan-forecast" data-plan-mode="forecast" aria-selected="${!d}">Prakiraan (Forecast)</button>
        </div>

        <div class="plan-mode-controls">
          ${d?`<div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-year" style="margin:0;">Tahun Fiskal</label>
                  <select id="sel-plan-year">
                    ${m.map(S=>`<option value="${S}" ${S===a.planFiscalYear?"selected":""}>FY ${S}</option>`).join("")}
                  </select>
                </div>`:`<div class="seg-group" role="group" aria-label="Ritme prakiraan">
                  <button type="button" class="seg-btn" data-plan-cadence="monthly" aria-pressed="${a.planCadence==="monthly"}">Bulanan</button>
                  <button type="button" class="seg-btn" data-plan-cadence="quarterly" aria-pressed="${a.planCadence==="quarterly"}">Triwulanan</button>
                </div>
                <div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-cutoff" style="margin:0;">Batas Aktual</label>
                  <select id="sel-plan-cutoff">
                    ${y.map(S=>`<option value="${S}" ${S===a.planCutoffPeriod?"selected":""}>${S}</option>`).join("")}
                  </select>
                </div>`}
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${["base","upside","downside"].map(S=>`<button type="button" class="seg-btn" data-plan-scen="${S}" aria-pressed="${a.planScenarioKey===S}">${l(dt[S])}</button>`).join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${a.planDockOpen}">
            ${a.planDockOpen?"Tutup Panel":"4 Pendorong & Sumber Data"}
          </button>
          ${!r&&o?`<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${a.planSaving?"disabled":""}>${l(x)}</button>`:""}
        </div>
      </div>
    </div>

    ${$s(a,c,u)}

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
              <span class="badge is-accent" id="badge-plan-method-active">${l(w.label)} (Skor ${w.score})</span>
              <span class="badge">${l(f)}</span>
              ${a.planDirty?'<span class="badge is-warn">Belum tersimpan</span>':""}
            </div>
          </div>

          ${!r&&s&&!(a.planMode==="forecast"&&a.planCadence==="quarterly")?`<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${d?"Metode Anggaran":"Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${A.map(S=>`<option value="${l(S.key)}" ${S.key===w.key?"selected":""}>${l(S.label)} (Skor ${S.score}${S.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${E?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${l(k)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${l(w.summary)}</p>
                </div>`:""}

          ${ws(a,c,s,r)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${l(Ge(c.scenario_key,c.scenario_name))}</span>
          </div>
          ${_s(c.months,d)}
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
        <div id="plan-dock-body">${h}</div>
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
        <h2 id="plan-commit-title">${l(x)}</h2>
        <button type="button" class="btn" id="btn-close-plan-commit">Tutup</button>
      </div>
      <p class="subline" style="margin-bottom:12px;">${l(g)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${a.planFiscalYear}</span><strong>${l(G(c.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${l(G(c.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${l(se(c.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${l(G(c.summary.ending_cash_idr))}</strong></div>
      </div>
      <form id="form-plan-commit" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="inp-commit-note">Catatan Penetapan (Opsional)</label>
          <input id="inp-commit-note" type="text" maxlength="240" placeholder="Contoh: Disetujui rapat tinjauan manajemen">
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn" id="btn-cancel-plan-commit">Batal</button>
          <button type="submit" class="btn btn-primary" id="btn-confirm-plan-commit" ${a.planSaving?"disabled":""}>
            ${a.planSaving?"Menetapkan...":l(x)}
          </button>
        </div>
      </form>
    </div>
  `,e.querySelectorAll("[data-plan-mode]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.planMode;R&&R!==a.planMode&&t.onSelectMode(R)})}),(L=e.querySelector("#sel-plan-year"))==null||L.addEventListener("change",S=>{const R=Number(S.target.value);R&&t.onSelectFiscalYear(R)}),(F=e.querySelector("#sel-plan-cutoff"))==null||F.addEventListener("change",S=>{const R=S.target.value;R&&t.onSelectCutoff(R)}),e.querySelectorAll("[data-plan-cadence]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.planCadence;R&&R!==a.planCadence&&t.onSelectCadence(R)})}),e.querySelectorAll("[data-plan-scen]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.planScen;R&&t.onSelectScenario(R)})}),(M=e.querySelector("#btn-toggle-plan-dock"))==null||M.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(C=e.querySelector("#btn-close-plan-dock"))==null||C.addEventListener("click",()=>{t.onToggleDock(!1)}),(q=e.querySelector("#plan-dock-backdrop"))==null||q.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.dockTab;R&&t.onSelectDockTab(R)})}),e.querySelectorAll("[data-plan-group]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.planGroup;R&&t.onToggleGroup(R)})}),e.querySelectorAll("[data-plan-drv]").forEach(S=>{S.addEventListener("input",()=>{const R=S.dataset.planDrv;R&&(e.querySelectorAll(`[data-plan-drv="${R}"]`).forEach(H=>{H!==S&&(H.value=S.value)}),t.onChangeDriver(R,S.value))})}),e.querySelectorAll("[data-plan-period]").forEach(S=>{S.addEventListener("change",()=>{const R=S.dataset.planPeriod,H=S.dataset.planField;R&&H&&t.onChangeCellOverride(R,H,S.value)})}),(K=e.querySelector("#sel-plan-method"))==null||K.addEventListener("change",S=>{const R=S.target.value;R&&t.onSelectMethod(R)}),(Z=e.querySelector("#btn-apply-plan-method"))==null||Z.addEventListener("click",()=>{var H,ae;const S=((H=e.querySelector("#sel-plan-method"))==null?void 0:H.value)??a.planDraftMethod,R=(ae=a.planDraftMethodConfig)==null?void 0:ae.incremental;t.onAutoFill(S,(R==null?void 0:R.revenue_uplift_pct)??"5.00",(R==null?void 0:R.opex_inflation_pct)??"2.00")}),(Q=e.querySelector("#btn-open-method-params"))==null||Q.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(S=>{S.addEventListener("input",()=>{var ae;const R=S.dataset.zbbAmt;if(!R)return;t.onChangeZbbPackage(R,"monthly_idr",S.value);const H=e.querySelector("#zbb-total-live");H&&((ae=a.planDraftMethodConfig)!=null&&ae.zbb_total_monthly_idr)&&(H.textContent=`${G(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(S=>{S.addEventListener("input",()=>{const R=S.dataset.zbbJust;R&&t.onChangeZbbPackage(R,"justification",S.value)})}),e.querySelectorAll("[data-flex-field]").forEach(S=>{S.addEventListener("input",()=>{const R=S.dataset.flexField;R&&t.onChangeFlexibleConfig(R,S.value)})}),e.querySelectorAll("[data-inc-field]").forEach(S=>{S.addEventListener("input",()=>{const R=S.dataset.incField;R&&t.onChangeIncrementalConfig(R,S.value)})}),(X=e.querySelector("#btn-plan-save"))==null||X.addEventListener("click",()=>void t.onSaveScenario()),(N=e.querySelector("#btn-save-plan-drivers"))==null||N.addEventListener("click",()=>void t.onSaveScenario()),(z=e.querySelector("#btn-open-plan-commit"))==null||z.addEventListener("click",()=>t.onToggleCommitModal(!0)),(ee=e.querySelector("#btn-close-plan-commit"))==null||ee.addEventListener("click",()=>t.onToggleCommitModal(!1)),(ie=e.querySelector("#btn-cancel-plan-commit"))==null||ie.addEventListener("click",()=>t.onToggleCommitModal(!1)),(U=e.querySelector("#plan-commit-backdrop"))==null||U.addEventListener("click",()=>t.onToggleCommitModal(!1)),(T=e.querySelector("#form-plan-commit"))==null||T.addEventListener("submit",S=>{var ae;S.preventDefault();const R=((ae=e.querySelector("#inp-commit-note"))==null?void 0:ae.value.trim())??"",H=d?"budget":"forecast";t.onCommitVersion(H,R)}),e.querySelectorAll("[data-src-mode]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.srcMode;R&&t.onUpdateSourceMode(R)})}),(W=e.querySelector("#form-live-gsheets"))==null||W.addEventListener("submit",S=>{var ce,ge,he,_e;S.preventDefault();const R=((ce=e.querySelector("#inp-gsheets-url"))==null?void 0:ce.value.trim())??"",H=((ge=e.querySelector("#inp-gsheets-range"))==null?void 0:ge.value.trim())||"KasHarian!A1:F500",ae=((he=e.querySelector("#inp-gsheets-kind"))==null?void 0:he.value)||"daily_cash",ne=((_e=e.querySelector("#inp-gsheets-sa"))==null?void 0:_e.value.trim())||null;t.onUpdateSourceMode("google_sheets_live",{metadata:{spreadsheet_url:R,sheet_range:H,data_kind:ae},service_account_json:ne})}),(v=e.querySelector("#form-live-local"))==null||v.addEventListener("submit",S=>{var ae,ne;S.preventDefault();const R=((ae=e.querySelector("#inp-local-folder"))==null?void 0:ae.value.trim())??"",H=((ne=e.querySelector("#inp-local-kind"))==null?void 0:ne.value)||"daily_cash";t.onUpdateSourceMode("local_folder_sync",{metadata:{folder_path:R,data_kind:H}})}),e.querySelectorAll("[data-live-sync]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.liveSync,H=S.dataset.liveTest==="1";R&&t.onTriggerLiveSync&&t.onTriggerLiveSync(R,H)})}),(B=e.querySelector("#form-plan-upload"))==null||B.addEventListener("submit",S=>{var ge,he;S.preventDefault();const R=e.querySelector("#inp-upload-file"),H=((ge=e.querySelector("#inp-upload-format"))==null?void 0:ge.value)??"auto",ae=(he=R==null?void 0:R.files)==null?void 0:he[0];if(!ae){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,H,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const ne=/\.xlsx?$/i.test(ae.name),ce=new FileReader;ce.onload=()=>{if(ne){const _e=String(ce.result??""),Le=_e.includes(",")?_e.split(",")[1]:_e;t.onUploadPreview(ae.name,H,a.planCutoffPeriod,null,Le)}else t.onUploadPreview(ae.name,H,a.planCutoffPeriod,String(ce.result??""),null)},ne?ce.readAsDataURL(ae):ce.readAsText(ae)}),(Y=e.querySelector("#btn-commit-upload"))==null||Y.addEventListener("click",S=>{const R=S.currentTarget.dataset.batchId;R&&t.onCommitUpload(R)}),e.querySelectorAll("[data-erp-check]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.erpCheck;R&&t.onSyncErp(R)})}),e.querySelectorAll("[data-erp-sandbox]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.erpSandbox;R&&t.onConnectErpSandbox&&t.onConnectErpSandbox(R)})}),e.querySelectorAll("[data-erp-disconnect]").forEach(S=>{S.addEventListener("click",()=>{const R=S.dataset.erpDisconnect;R&&t.onDisconnectErpOAuth&&t.onDisconnectErpOAuth(R)})}),vt(e)}const Ps=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Pajak",label:"5. Laporan Pajak"},{key:"Proyeksi_Kas",label:"6. Proyeksi Kas"}],Bt={Tinggi:0,Sedang:1,Pantau:2},Ls={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function be(e,a){return e.sections.find(t=>t.key===a)}function de(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function Ee(e,a){for(const t of a){const n=de(e,t);if(n)return n}}function yt(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function ha(e){const a=I(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function Fa(e,a){var n,s,o,r,d,c,u;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(m=>m.kind==="total"||m.kind==="delta"))return a.profit_flow;const t=be(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((s=de(t,"GRP-4100"))==null?void 0:s.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:ha((o=de(t,"GRP-5100"))==null?void 0:o.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:ha((r=de(t,"GRP-5900"))==null?void 0:r.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:ha((d=de(t,"GRP-6100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:ha((c=de(t,"GRP-7100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((u=de(t,"GRP-NI"))==null?void 0:u.value)??null,kind:"total"}]}function da(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function Ya(e){var s;if(!e)return null;const a=I(e.bva_pct);if(a!==null)return a;const t=I(da(e)),n=I((s=e.fof_series)==null?void 0:s[0]);if(t!==null&&n!==null){const o=t-n;if(Math.abs(o)>.01)return n/Math.abs(o)*100}return null}function ye(e,a,t,n="IDR",s){const o=s&&"overrideVal"in s?s.overrideVal:(t==null?void 0:t.value)??null,r=(t==null?void 0:t.unit)??n,d=s&&"overridePct"in s?s.overridePct:(t==null?void 0:t.bva_pct)??null,c=(t==null?void 0:t.bva_pct_unit)??(r==="%"?"pp":"%"),u=Ne(t),m=ue(d,!0,u),y=(s==null?void 0:s.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:s==null?void 0:s.shortTitle,valueText:re(o,r),badgeText:s==null?void 0:s.badgeText,badgeClass:s==null?void 0:s.badgeClass,footHtml:`${l(y)} <span class="${m}">${l(se(d,!0,c))}</span>`}}function Cs(e,a){return`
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
  `}function Ts(e,a,t){var c,u,m,y,$;const n=(p,f)=>{p.some(h=>h.key===f.key)||p.push(f)};if(e==="Ringkasan"){const p=be(a,"Laba_Rugi"),f=be(a,"Arus_Kas"),h=be(a,"Neraca"),A=be(a,"Pajak"),w=(c=a.comparison)==null?void 0:c.neraca_3p,E=Ee(p,["GRP-NM","GRP-NPM"]),k=E!=null&&E.value&&E.value!=="n.a."?`Margin ${se(E.value)}`:void 0,x=[];n(x,ye("GRP-4100","Pendapatan Usaha",de(p,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(x,ye("GRP-NI","Laba Bersih",de(p,"GRP-NI"),"IDR",{badgeText:k,badgeClass:"is-ok"})),n(x,ye("CF-END","Kas Akhir",de(f,"CF-END"),"IDR",{badgeText:"Likuid"})),n(x,ye("BS-TA","Total Aset",de(h,"BS-TA"),"IDR",{badgeText:"Neraca"}));const g=[["GRP-GP","Laba Kotor",de(p,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",de(p,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",de(p,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",E,"%"],["CF-CFO","Arus Kas Operasi (CFO)",de(f,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",Ee(h,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",Ee(h,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",de(A,"TX-TTC"),"IDR"]];for(const[_,P,L,F]of g)if(L)n(x,ye(_,P,L,F));else if(w&&(_==="BS-TL"||_==="BS-TE")){const M=_==="BS-TL"?"GRP-2000":"GRP-3000",C=w.rows[M];C&&C.length>0&&n(x,ye(_,P,void 0,"IDR",{overrideVal:C[C.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:x}}if(e==="Laba_Rugi"){const p=be(a,"Laba_Rugi"),f=Ee(p,["GRP-NM","GRP-NPM"]),h=(f==null?void 0:f.key)??"GRP-NM",A=[];for(const w of(p==null?void 0:p.rows)??[]){const E=w.key==="GRP-4100",k=w.key==="GRP-4100"?"Pendapatan Usaha":w.key==="GRP-EBIT"?"Laba Usaha (EBIT)":w.key==="GRP-NI"?"Laba Bersih":w.key==="GRP-NM"||w.key==="GRP-NPM"?"Margin Laba Bersih":w.label;n(A,ye(w.key,k,w,w.unit,{badgeText:E?"Utama":void 0,badgeClass:E?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",h],catalog:A}}if(e==="Arus_Kas"){const p=be(a,"Arus_Kas"),f=[];for(const h of(p==null?void 0:p.rows)??[]){const A=h.key==="CF-CFO"?"Arus Kas Operasi (CFO)":h.key==="CF-CFI"?"Arus Kas Investasi (CFI)":h.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":h.key==="CF-END"?"Saldo Kas Akhir":h.label;n(f,ye(h.key,A,h,h.unit,{badgeText:h.key==="CF-CFO"?"Operasi":void 0,badgeClass:h.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:f}}if(e==="Neraca"){const p=be(a,"Neraca"),f=(u=a.comparison)==null?void 0:u.neraca_3p,h=I((m=de(p,"BS-TA"))==null?void 0:m.value),A=I((y=de(p,"BS-TLE"))==null?void 0:y.value),w=h!==null&&A!==null?h-A:null,E=w!==null&&Math.abs(w)<.01,k=w!==null&&h!==null&&Math.abs(h)>.01?w/Math.abs(h)*100:null,x=[];n(x,ye("BS-TA","Total Aset",de(p,"BS-TA"),"IDR",{badgeText:E?"Seimbang":"Perlu Cek",badgeClass:E?"is-ok":"is-warn"})),n(x,ye("BS-TLE","Total Liabilitas dan Ekuitas",de(p,"BS-TLE"),"IDR"));const g=Ee(p,["BS-TE","GRP-3000"]);let _="";if(g)_=g.key,n(x,ye(g.key,"Total Ekuitas",g,g.unit));else if(($=f==null?void 0:f.rows["GRP-3000"])!=null&&$.length){_="GRP-3000";const L=f.rows["GRP-3000"];n(x,ye("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:L[L.length-1],overridePct:null}))}n(x,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:G(w),badgeText:E?"Cocok":"Selisih",badgeClass:E?"is-ok":"is-warn",footHtml:`${l(se(k))} dari total aset`});for(const L of(p==null?void 0:p.rows)??[]){const F=ba(L.key,p,f==null?void 0:f.row_labels);n(x,ye(L.key,F,L,L.unit))}if(f)for(const[L,F]of Object.entries(f.rows)){if(L==="GRP-1000"||L==="GRP-2300"||L==="BS-TA"||L==="BS-TLE"||L==="GRP-1110"&&x.some(Q=>Q.key==="BS-CASH"))continue;const M=ba(L,p,f.row_labels),C=F.length>0?F[F.length-1]:null,q=F.length>1?I(F[F.length-2]):null,K=I(C),Z=K!==null&&q!==null&&Math.abs(q)>.01?(K-q)/Math.abs(q)*100:null;n(x,ye(L,M,void 0,"IDR",{overrideVal:C,overridePct:Z,pctPrefix:"Periode"}))}return{defaultKeys:_?["BS-TA","BS-TLE",_,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:x}}if(e==="Proyeksi_Kas"){const p=be(a,"Proyeksi_Kas"),f=Ee(p,["CP-END","CP-CLOSE"])??(p==null?void 0:p.rows.find(L=>/akhir|close|end/i.test(L.key)||/akhir/i.test(L.label))),h=Ee(p,["CP-FLR","CP-FLOOR"])??(p==null?void 0:p.rows.find(L=>/floor|flr|lantai|aman/i.test(L.key)||/lantai|batas aman/i.test(L.label))),A=Ee(p,["CP-BUF"])??(p==null?void 0:p.rows.find(L=>/buf|penyangga|selisih/i.test(L.key)||/penyangga|selisih/i.test(L.label))),w=da(f),E=da(h),k=da(A),x=I(k)!==null&&I(E)!==null&&(I(E)??0)>0?(I(k)??0)/(I(E)??1)*100:null,g=(I(k)??0)>=0,_=[],P=[];f&&(P.push(f.key),n(_,ye(f.key,"Proyeksi Kas Akhir (Bulan +1)",f,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:g?"Aman":"Waspada",badgeClass:g?"is-ok":"is-warn",overrideVal:w,overridePct:Ya(f),pctPrefix:"FoF"}))),h&&(P.push(h.key),n(_,ye(h.key,"Batas Aman Kas 14 Hari",h,"IDR",{overrideVal:E,overridePct:Ya(h),pctPrefix:"FoF"}))),A&&(P.push(A.key),n(_,ye(A.key,"Selisih dari Batas Aman",A,"IDR",{overrideVal:k,overridePct:x,pctPrefix:g?"Di atas batas aman":"Di bawah batas aman"})));for(const L of(p==null?void 0:p.rows)??[]){const F=L.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(_,ye(L.key,F,L,L.unit,{overrideVal:da(L),overridePct:Ya(L),pctPrefix:"FoF"})),P.length<4&&!P.includes(L.key)&&P.push(L.key)}return{defaultKeys:P,catalog:_}}const s=be(a,"Pajak"),o=[],r=[],d=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const p of(s==null?void 0:s.rows)??[]){const f=p.key==="TX-TTC"?"Total Kontribusi Pajak":p.key==="TX-PPH"?"Estimasi PPh Badan":p.key==="TX-PPN-NET"?"PPN Neto":p.label;n(o,ye(p.key,f,p,p.unit,{badgeText:p.key==="TX-TTC"?"Estimasi Internal":p.filing_status??void 0}))}for(const p of d)o.some(f=>f.key===p)&&r.push(p);for(const p of o)r.length<4&&!r.includes(p.key)&&r.push(p.key);return{defaultKeys:r,catalog:o}}function Tn(e,a,t,n){const{defaultKeys:s,catalog:o}=Ts(a,t,n),r=Math.min(4,o.length),d=mt(e.kpiSlots,a,o,s,r),c=new Map(o.map(m=>[m.key,m])),u=d.map(m=>c.get(m)).filter(m=>!!m);return{catalog:o,defaultKeys:s,activeKeys:d,items:u}}function Rs(e){const a=e.row_type??e.kind??"unit";return{row_key:e.row_key??e.key??e.entity_id??e.label,label:e.label,row_type:a,revenue_idr:e.revenue_idr!==void 0?e.revenue_idr:e.revenue??null,revenue_share_pct:e.revenue_share_pct??null,net_income_idr:e.net_income_idr!==void 0?e.net_income_idr:e.net_income??null,net_margin_pct:e.net_margin_pct??null,ending_cash_idr:e.ending_cash_idr!==void 0?e.ending_cash_idr:e.ending_cash??null}}function Rn(e){var p,f,h,A,w;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix.map(Rs);const a=be(e,"Ringkasan_Grup"),t=be(e,"Laba_Rugi"),n=be(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const s=new Map;let o=null;for(const E of a.rows){const k=I(E.value);if(/eliminasi/i.test(E.key)||/eliminasi/i.test(E.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(E.key)||/pendapatan/i.test(E.label))&&(o=k!==null?-Math.abs(k):null);continue}if(/consolidated|konsolidasi|total/i.test(E.key))continue;const g=((p=E.label.split(/\s*[-:|]\s*/)[0])==null?void 0:p.trim())||E.label,_=s.get(g)??{label:g,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(E.key)||/pendapatan/i.test(E.label)?_.rev=k:/laba|net|ni/i.test(E.key)||/laba bersih/i.test(E.label)?_.ni=k:(/kas|cash/i.test(E.key)||/kas akhir/i.test(E.label))&&(_.cash=k),s.set(g,_)}const r=Array.from(s.values());if(r.length===0)return[];const d=r.reduce((E,k)=>E+(k.rev??0),0),c=I((f=de(t,"GRP-4100"))==null?void 0:f.value)??I((h=de(a,"consolidated_revenue"))==null?void 0:h.value)??d+(o??0),u=I((A=de(t,"GRP-NI"))==null?void 0:A.value)??r.reduce((E,k)=>E+(k.ni??0),0),m=I((w=de(n,"CF-END"))==null?void 0:w.value)??r.reduce((E,k)=>E+(k.cash??0),0),y=d>0?d:c>0?c:null,$=r.map((E,k)=>({row_key:`unit_${k+1}`,label:E.label,row_type:"unit",revenue_idr:E.rev!==null?E.rev.toFixed(2):null,revenue_share_pct:E.rev!==null&&y?(E.rev/y*100).toFixed(2):null,net_income_idr:E.ni!==null?E.ni.toFixed(2):null,net_margin_pct:E.ni!==null&&E.rev&&Math.abs(E.rev)>.01?(E.ni/E.rev*100).toFixed(2):null,ending_cash_idr:E.cash!==null?E.cash.toFixed(2):null}));return $.push({row_key:"eliminations",label:"Eliminasi Antarunit",row_type:"elimination",revenue_idr:o!==null?o.toFixed(2):"0.00",revenue_share_pct:null,net_income_idr:"0.00",net_margin_pct:null,ending_cash_idr:"0.00"}),$.push({row_key:"total_consolidated",label:"Total Konsolidasi",row_type:"total",revenue_idr:c.toFixed(2),revenue_share_pct:"100.00",net_income_idr:u.toFixed(2),net_margin_pct:Math.abs(c)>.01?(u/c*100).toFixed(2):null,ending_cash_idr:m.toFixed(2)}),$}function Dn(e,a=!1,t=!0){const n=a?'class="print-table"':"",s=t?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",o=t?"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.":"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh cabang di bawah unit ini.",r=t?"Konsolidasi Grup":"Sub-Konsolidasi Unit",d=t?"Matriks Kontribusi Unit dan Eliminasi":"Matriks Kontribusi Cabang Unit Bisnis",c=t?"Unit / Pos":"Cabang / Pos",u=e.map(y=>{const $=y.row_type==="total"?"is-total":"",p=y.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(se(y.revenue_share_pct))}</td>`,f=y.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(se(y.net_margin_pct))}</td>`;return`
        <tr class="${$}">
          <th scope="row" class="${a?"":"sticky-col"}">${l(y.label)}</th>
          <td class="num">${l(G(y.revenue_idr))}</td>
          ${p}
          <td class="num">${l(G(y.net_income_idr))}</td>
          ${f}
          <td class="num">${l(G(y.ending_cash_idr))}</td>
        </tr>
      `}).join(""),m=`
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
  `;return a?m:`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(s)}</h2>
          <p class="subline">${l(o)}</p>
        </div>
        <span class="badge">${l(r)}</span>
      </div>
      <div class="table-scroll">${m}</div>
    </article>
  `}function He(e,a,t){const n=yt(e,t),s=new Map(((a==null?void 0:a.rows)??[]).map(o=>[o.key,o]));return n.length===0?`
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
        ${n.map(o=>{const r=s.get(o.evidence),d=r?`${r.label}: ${re(r.value,r.unit)}`:o.evidence||"Rujukan belum dipilih";return`
              <div class="decision-row">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                  <h3>${l(o.topic||"Temuan")}</h3>
                  <span class="badge ${o.priority==="Tinggi"?"is-danger":o.priority==="Sedang"?"is-warn":""}">${l(o.priority)}</span>
                </div>
                <p class="subline">${l(o.finding)}</p>
                <span class="evidence-chip">Bukti: ${l(d)}</span>
              </div>
            `}).join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <h2 style="margin-bottom:10px;">Rekomendasi tindakan</h2>
        ${n.map(o=>`
            <div class="decision-row">
              <h3>${l(o.pic_target||"Penanggung jawab belum diisi")}</h3>
              <p class="subline">${l(o.recommendation)}</p>
            </div>
          `).join("")}
      </article>
    </div>
  `}function Bn(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Pajak","Proyeksi_Kas"],n=[];for(const s of t){const o=be(a,s),r=new Map(((o==null?void 0:o.rows)??[]).map(d=>[d.key,d]));for(const d of yt(e,s)){const c=r.get(d.evidence),u=c?`${c.label}: ${re(c.value,c.unit)}`:d.evidence||"Rujukan belum dipilih";n.push({sectionKey:s,item:d,evidenceText:u})}}return n.sort((s,o)=>(Bt[s.item.priority]??9)-(Bt[o.item.priority]??9)),n.slice(0,3)}function Mt(e,a,t){const n=Bn(e,a),s=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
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
        ${n.map(({sectionKey:o,item:r,evidenceText:d})=>`
            <div class="decision-row">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <h3>${l(r.topic||"Temuan")}</h3>
                <div style="display:flex; gap:6px; align-items:center;">
                  <span class="badge">${l(Ls[o])}</span>
                  <span class="badge ${r.priority==="Tinggi"?"is-danger":r.priority==="Sedang"?"is-warn":""}">${l(r.priority)}</span>
                </div>
              </div>
              <p class="subline">${l(r.finding)}</p>
              <span class="evidence-chip">Bukti: ${l(d)}</span>
            </div>
          `).join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <div class="card-head" style="margin-bottom:10px;">
          <h2>Rekomendasi tindakan</h2>
        </div>
        ${n.map(({item:o})=>`
            <div class="decision-row">
              <h3>${l(o.pic_target||"Penanggung jawab belum diisi")}</h3>
              <p class="subline">${l(o.recommendation)}</p>
            </div>
          `).join("")}
      </article>
    </div>
  `}function sa(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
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
            ${e.rows.map(s=>{var d;const o=((d=s.fof_series)==null?void 0:d[0])??null,r=ue(o,!0,Ne(s));return`
                  <tr>
                    <th scope="row" class="sticky-col">${l(s.label)}</th>
                    ${n.map((c,u)=>{var m;return`<td class="num">${l(re(((m=s.series)==null?void 0:m[u])??null,s.unit))}</td>`}).join("")}
                    <td class="num ${r}">${l(re(o,s.unit,!0))}</td>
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
          ${e.rows.map(n=>{const s=Ne(n),o=ue(n.delta,!0,s),r=ue(n.bva_pct,!0,s),d=ue(n.yoy_pct,!0,s),c=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
                <tr>
                  <th scope="row" class="sticky-col">${l(n.label)}</th>
                  <td class="num">${l(re(n.value,n.unit))}</td>
                  ${t?"":`<td class="num">${l(re(n.budget??null,n.unit))}</td>
                         <td class="num ${o}">${l(re(n.delta??null,n.unit,!0))}</td>
                         <td class="num ${r}">${l(re(n.bva_pct??null,c,!0))}</td>
                         <td class="num ${d}">${l(re(n.yoy_pct??null,c,!0))}</td>`}
                  ${a?`<td>${n.filing_status?`<span class="badge">${l(n.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:""}
                </tr>
              `}).join("")}
        </tbody>
      </table>
    </div>
  `}const Ds=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Bs=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],Ms=new Set(["CF-CFO","CF-NET","CF-END"]),Is=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function Fs(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=Ds[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function js(e){const a=I(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function Ks(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function Xa(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const s=(n=a.comparison)==null?void 0:n.neraca_3p;if(s&&s.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${s.labels.map(o=>`<th class="num">${l(o)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(s.rows).map(([o,r])=>`<tr class="${o==="GRP-1000"||o==="GRP-2000"||o==="GRP-3000"||o==="GRP-2300"||o==="BS-TA"||o==="BS-TLE"?"is-total":""}"><th>${l(ba(o,e,s.row_labels))}</th>${r.map(d=>`<td class="num ${d===null?"val-na":""}">${l(G(d))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const s=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${s.map(o=>`<th class="num">${l(Fs(o))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(o=>{const r=Ks(o),d=Is.has(o.key)?"is-total":"",c=s.map((u,m)=>{var $;const y=(($=o.series)==null?void 0:$[m])??null;if(o.unit==="IDR"){const p=js(y);return`<td class="num ${y===null?"val-na":""}">${l(p)}</td>`}return`<td class="num ${y===null?"val-na":""}">${l(re(y,o.unit))}</td>`}).join("");return`<tr class="${d}"><td>${l(r)}</td>${c}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const s=new Map(e.rows.map(d=>[d.key,d])),o=Bs.map(d=>s.get(d)).filter(d=>!!d);return`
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
          ${(o.length>0?o:e.rows).map(d=>{const c=d.bva_pct_unit??(d.unit==="%"?"pp":"%"),u=ue(d.bva_pct??null,!0,Ne(d));return`<tr class="${Ms.has(d.key)?"is-total":""}"><td>${l(d.label)}</td><td class="num">${l(re(d.value,d.unit))}</td><td class="num">${l(re(d.budget??null,d.unit))}</td><td class="num ${u}">${l(se(d.bva_pct??null,!0,c))}</td></tr>`}).join("")}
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
        ${e.rows.map(s=>{const o=s.bva_pct_unit??(s.unit==="%"?"pp":"%"),r=ue(s.bva_pct??null,!0,Ne(s));return`<tr><td>${l(s.label)}</td><td class="num">${l(re(s.value,s.unit))}</td><td class="num">${l(re(s.budget??null,s.unit))}</td><td class="num ${r}">${l(se(s.bva_pct??null,!0,o))}</td>${t?`<td>${s.filing_status?l(s.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function Us(e,a,t,n,s="all"){var $;const o=Be(e),r=a.period_progress,d=n?`Laporan Resmi Direksi (Versi ${n.version})`:r!=null&&r.is_open?`Pratinjau Sementara (${r.mode} s.d. ${pe(r.as_of)})`:`Pratinjau Laporan Resmi (Revisi ${(($=e.workspace)==null?void 0:$.revision)??0})`,c=`${(o==null?void 0:o.entity_name)??e.entityId} | ${Ke(e.period,e.cycle)} | Siklus ${Ve(e.cycle)}`,u=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Pajak",title:"5. Laporan Pajak",key:"Pajak"},{chapter:"Proyeksi_Kas",title:"6. Proyeksi Kas",key:"Proyeksi_Kas"}],m=!!(o!=null&&o.is_group);return(s==="chapter"?u.filter(p=>p.chapter===e.repChapter):u).map(p=>{var _,P,L;const f=Tn(e,p.chapter,a,m),h=f.items.length>0?Cs(f.items[0],f.items.slice(1)):"";if(p.key==="Ringkasan"){const F=!!(a.has_children&&!m),M=Bn(t,a),C=m||F?Rn(a):[],q=m?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",K=Fa(a,n),Z=(_=a.comparison)==null?void 0:_.trend_series,Q=m||F?C.length>0?`<h3 class="print-section-title">${l(q)}</h3>${Dn(C,!0,m)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${Ia(K,e.repWaterfallIdx,!0)}
              </div>
              ${Z?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(Z.title_suffix)})</h3>${aa(Z,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${m?"is-compact-chapter":""}" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(p.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${h}
              ${Q}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${m?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${M.length?`<ul>${M.map(X=>`<li><strong>${l(X.item.topic)}:</strong> ${l(X.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${M.length?`<ul>${M.map(X=>`<li><strong>${l(X.item.pic_target)}:</strong> ${l(X.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const A=be(a,p.key),w=yt(t,p.key);let E="";if(p.key==="Laba_Rugi"){const F=Fa(a,n),M=(P=a.comparison)==null?void 0:P.trend_series;E=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${Ia(F,e.repWaterfallIdx,!0)}
            </div>
            ${M?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(M.title_suffix)})</h3>${aa(M,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(p.key==="Arus_Kas"){const F=(L=a.comparison)==null?void 0:L.trend_series;F&&(E=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${l(F.title_suffix)})</h3>${aa(F,e.repTrendIdx,"cfo",!0)}</div>`)}else if(p.key==="Proyeksi_Kas"){const F=(A==null?void 0:A.period_ids)??[],M=Ee(A,["CP-END","CP-CLOSE"]),C=Ee(A,["CP-FLR","CP-FLOOR"]);E=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${An(F,(M==null?void 0:M.series)??[],(C==null?void 0:C.series)??[],!0)}</div>`}const k=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${w.length?`<ul>${w.map(F=>`<li><strong>${l(F.topic)}:</strong> ${l(F.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${w.length?`<ul>${w.map(F=>`<li><strong>${l(F.pic_target)}:</strong> ${l(F.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(p.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(p.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${h}
              <div class="print-projection-body">
                <div class="print-projection-table">${Xa(A,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${E}</div>
                  <div class="print-projection-findings">${k}</div>
                </div>
              </div>
            </div>
          </section>
        `;const x=E.trim().length>0,g=p.key==="Neraca"||p.key==="Pajak";return x?`
          <section class="print-chapter" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(p.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${h}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${Xa(A,a)}
                  ${k}
                </div>
                <div class="print-col-side">
                  ${E}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${g?"is-compact-chapter":""}" data-print-chapter="${p.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${l(p.title)}</h2><div class="print-meta">${l(c)}</div></div>
              <div class="print-meta">${l(d)}</div>
            </div>
            ${h}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${Xa(A,a)}</div>
              <div class="print-col-side">${k}</div>
            </div>
          </div>
        </section>
      `}).join("")}function Os(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const s=e.repSelectedPubId?e.repPublication:null;if(!(s?s.pdf:e.pdfPref))return t.innerHTML="",!1;const r=s?s.report:n.report,d=s?s.draft:e.draft;return t.innerHTML=Us(e,r,d,s,a),!0}function qs(e,a,t){var F,M,C,q,K,Z,Q,X,N,z,ee,ie,U;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML=pi();return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const s=a.repSelectedPubId?a.repPublication:null,o=s?s.report:n.report,r=s?s.draft:a.draft,d=Be(a),c=!!(d!=null&&d.is_group),u=!!(o.has_children&&!c),m=o.reporting_scope==="pnl_cash_only",y=Te(a,"publish"),$=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(T=>T.revision===n.revision&&T.pdf===a.pdfPref&&T.ready))??null,p=s?void 0:o.period_progress,f=!!(p!=null&&p.is_open),h=(F=n.report.period_progress)!=null&&F.publish_blocked?n.report.period_progress.message||"Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.":n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":$?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",A=s?s.pdf:a.pdfPref,w=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(T=>`<button type="button" class="seg-btn" data-pub-id="${l(T.id)}" aria-pressed="${a.repSelectedPubId===T.id}">Versi ${T.version}${T.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),E=Ps.map(T=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${T.key}" aria-selected="${a.repChapter===T.key}">${l(T.label)}</button>`).join(""),k=s!=null&&s.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${s.version} diterbitkan pada ${l(pe(s.verified_at))}.</div>`:"",x=f&&p?(()=>{const T=Math.min(100,Math.max(0,Math.round((Number(p.progress_ratio)||0)*100)));return`
            <div class="open-period-banner" id="reporting-open-period-banner" role="status">
              <div class="open-period-banner-main">
                <div class="open-period-banner-title">
                  <span class="badge is-warn">Pratinjau Sementara (${l(p.mode)})</span>
                  <span>Laporan Berjalan s.d. ${l(pe(p.as_of))}</span>
                </div>
                <p class="open-period-banner-sub">${l(p.message||"Periode berjalan belum tutup buku. Penerbitan versi resmi dikunci hingga akhir periode.")}</p>
              </div>
              <div class="open-period-progress" aria-label="Progres hari periode berjalan">
                <div class="open-period-progress-meta">
                  <span>${l(p.mode)} Berjalan</span>
                  <span>${p.elapsed_days}/${p.total_days} hari (${T}%)</span>
                </div>
                <div class="open-period-bar">
                  <div class="open-period-bar-fill" style="width:${T}%;"></div>
                </div>
              </div>
            </div>
          `})():"",g=A?"":`<div class="feedback-banner is-warn">
        ${s&&!s.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let _="",P=null;if(a.repPubLoading)_=ui();else if(a.repPubError)_=`<div class="state-box" role="alert"><p>${l(a.repPubError)}</p></div>`;else{const T=Tn(a,a.repChapter,o,c);P={scopeKey:a.repChapter,catalog:T.catalog,defaultKeys:T.defaultKeys,activeKeys:T.activeKeys};const W=Yt(a.repChapter,T.catalog,T.activeKeys);if(a.repChapter==="Ringkasan")if(c||u){const v=Rn(o);_=`
          ${W}
          ${v.length>0?Dn(v,!1,c):""}
          ${Mt(r,o,c)}
        `}else{const v=Fa(o,s),B=(M=o.comparison)==null?void 0:M.trend_series;_=`
          ${W}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${Ia(v,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${l((B==null?void 0:B.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${aa(B,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${Mt(r,o,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const v=be(o,"Laba_Rugi"),B=Fa(o,s),Y=(C=o.comparison)==null?void 0:C.trend_series;_=`
        ${W}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${Ia(B,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${l((Y==null?void 0:Y.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${aa(Y,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${sa(v)}
        </article>

        ${He(r,v,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const v=be(o,"Arus_Kas"),B=(q=o.comparison)==null?void 0:q.trend_series;_=`
        ${W}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${l((B==null?void 0:B.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${aa(B,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${sa(v)}
        </article>

        ${He(r,v,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const v=be(o,"Neraca"),B=(K=o.comparison)==null?void 0:K.neraca_3p,Y=!!(B&&B.labels.length>0),S=Y&&a.repNeracaView==="posisi",R=S&&B?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${B.labels.map(H=>`<th scope="col" class="num">${l(H)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(B.rows).map(([H,ae])=>`
                      <tr class="${H==="GRP-1000"||H==="GRP-2000"||H==="GRP-3000"||H==="GRP-2300"||H==="BS-TA"||H==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${l(ba(H,v,B.row_labels))}</th>
                        ${ae.map(ne=>`<td class="num ${ne===null?"val-na":""}">${l(G(ne))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:sa(v);_=m?`
          ${W}
          <article class="card" id="reporting-neraca-consolidated">
            <div class="card-head">
              <div>
                <h2>Neraca</h2>
                <p class="subline">Dikonsolidasikan pada Unit Induk${o.parent_entity_name?` (${l(o.parent_entity_name)})`:""}.</p>
              </div>
              <span class="badge">Cakupan: Laba Rugi dan Kas</span>
            </div>
            <p class="subline" style="margin:0;">Cabang ini hanya menyajikan Laba Rugi, Arus Kas, dan Proyeksi Kas secara terpisah. Posisi aset, liabilitas, dan ekuitas dicatat di Unit Induk.</p>
          </article>
          ${He(r,v,"Neraca")}
        `:`
        ${W}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${S?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${Y?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${R}
        </article>

        ${He(r,v,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const v=be(o,"Proyeksi_Kas"),B=(v==null?void 0:v.period_ids)??[],Y=Ee(v,["CP-END","CP-CLOSE"])??(v==null?void 0:v.rows.find(R=>/akhir|close|end/i.test(R.key)||/akhir/i.test(R.label))),S=Ee(v,["CP-FLR","CP-FLOOR"])??(v==null?void 0:v.rows.find(R=>/floor|flr|lantai|aman/i.test(R.key)||/lantai|batas aman/i.test(R.label)));_=`
        ${W}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${An(B,(Y==null?void 0:Y.series)??[],(S==null?void 0:S.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${sa(v)}
        </article>

        ${He(r,v,"Proyeksi_Kas")}
      `}else{const v=be(o,"Pajak"),B=((v==null?void 0:v.rows)??[]).filter(Y=>Y.key.startsWith("PAID-"));_=m?`
          ${W}
          <article class="card" id="reporting-pajak-consolidated">
            <div class="card-head">
              <div>
                <h2>Estimasi Pajak Cabang</h2>
                <p class="subline">Dikonsolidasikan pada Unit Induk${o.parent_entity_name?` (${l(o.parent_entity_name)})`:""}.</p>
              </div>
              <span class="badge">Cakupan: Laba Rugi dan Kas</span>
            </div>
            <p class="subline" style="margin:0;">Perhitungan dan penyetoran pajak cabang ini digabungkan di pembukuan Unit Induk.</p>
          </article>
          ${He(r,v,"Pajak")}
        `:`
        ${W}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${sa(v)}
          ${B.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${B.length} jenis pajak).</p>`:""}
        </article>

        ${He(r,v,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${w}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${y?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${h?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${A?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${A?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${A?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${A?"":"disabled"}>Cetak Paket 6 Bab</button>
          ${s?'<button type="button" class="btn no-print" id="btn-export-xlsx">Unduh Excel (.xlsx)</button>':""}
          ${y&&s?'<button type="button" class="btn no-print" id="btn-rep-wa-toggle">Ringkasan WA</button>':""}
        </div>
      </div>
      ${y&&h?`<p class="subline" style="margin-top:8px;">${l(h)}</p>`:""}
      ${y&&s&&a.repWaPanelOpen?`<div class="no-print" id="panel-rep-wa" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:10px;">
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

    ${x}
    ${m?`<div class="feedback-banner is-info" id="reporting-branch-scope-banner" role="status"><strong>Cakupan Cabang: Laba Rugi dan Kas.</strong> Neraca dan estimasi Pajak dikonsolidasikan pada ${l(o.parent_entity_name||"Unit Induk")}.</div>`:""}
    ${k}
    ${g}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${E}
      </div>
    </nav>

    ${_}
    ${bn(a)}
  `,P&&Xt({root:e,scopeKey:P.scopeKey,catalog:P.catalog,defaultKeys:P.defaultKeys,activeKeys:P.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(T=>{T.addEventListener("click",()=>{const W=T.dataset.pubId||null;t.onSelectPublication(W)})}),e.querySelectorAll("[data-rep-ch]").forEach(T=>{T.addEventListener("click",()=>{const W=T.dataset.repCh;W&&t.onSelectChapter(W)})}),e.querySelectorAll("[data-neraca-view]").forEach(T=>{T.addEventListener("click",()=>{const W=T.dataset.neracaView;W&&t.onSelectNeracaView(W)})}),e.querySelectorAll("[data-print-orient]").forEach(T=>{T.addEventListener("click",()=>{const W=T.dataset.printOrient;W&&A&&t.onSelectPrintOrientation(W)})});const L=e.querySelector('[data-rep-ch][aria-selected="true"]');L&&typeof L.scrollIntoView=="function"&&L.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(T=>{T.addEventListener("click",()=>{t.onSelectTrendIdx(Number(T.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(T=>{T.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(T.dataset.wfIdx??0))})}),(Z=e.querySelector("#btn-publish-report"))==null||Z.addEventListener("click",()=>{$&&t.onPublish($.id)}),(Q=e.querySelector("#btn-print-chapter"))==null||Q.addEventListener("click",()=>{A&&t.onTriggerPrint("chapter")}),(X=e.querySelector("#btn-print-all"))==null||X.addEventListener("click",()=>{A&&t.onTriggerPrint("all")}),(N=e.querySelector("#btn-rep-wa-toggle"))==null||N.addEventListener("click",()=>{var T;(T=t.onToggleWaPanel)==null||T.call(t)}),(z=e.querySelector("#chk-rep-wa-approved"))==null||z.addEventListener("change",T=>{var W;(W=t.onToggleWaApproved)==null||W.call(t,T.currentTarget.checked)}),(ee=e.querySelector("#btn-rep-wa-preview"))==null||ee.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!0)}),(ie=e.querySelector("#btn-rep-wa-send"))==null||ie.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!1)}),(U=e.querySelector("#btn-export-xlsx"))==null||U.addEventListener("click",()=>{s&&t.onDownloadXlsx&&t.onDownloadXlsx(s.id,s.version)}),Ua(e,t.onOpenDrilldown,t.onCloseDrilldown),vt(e)}const Oa=document.getElementById("app"),i=Zt();let ka=0,_a=0,$a=0,Qe=0,wa=0,Sa=0,xa=0,Aa=0,Ea=0,Pa=0,Da=null,ca=null,ta=null,Ce=null;function Ba(){Da!==null&&(window.clearInterval(Da),Da=null)}function Mn(){ca!==null&&(window.clearTimeout(ca),ca=null)}function ut(){try{return new Intl.DateTimeFormat("id-ID",{hour:"2-digit",minute:"2-digit"}).format(new Date)}catch{return""}}function D(e,a){i.feedback={tone:e,text:a}}function pt(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function In(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function Ns(e){const a=document.getElementById("print-report");if(!a)return;In();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const s=e==="landscape"?193:280,o=s*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(r=>{const d=r.querySelector(".print-chapter-fit");if(!d)return;const c=Math.max(d.scrollHeight,d.getBoundingClientRect().height);if(c>o&&c>0){const u=Math.max(.48,Math.min(1,(o-2)/c));d.style.transform=`scale(${u.toFixed(4)})`,d.style.transformOrigin="top left",d.style.width=`${(100/u).toFixed(3)}%`,r.style.height=`${s}mm`,r.style.overflow="hidden",r.dataset.printScale=u.toFixed(4)}else r.style.maxHeight=`${s}mm`,r.style.overflow="hidden",r.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function It(e,a){a?i.kpiSlots[e]=a:delete i.kpiSlots[e],Xn(i.kpiSlots)}function Fn(){Ba(),Mn(),oa(null),we();const e=i.demoStatus,a=i.onboardingStatus;Object.assign(i,Zt()),i.demoStatus=e,i.onboardingStatus=a,ta=null;const t=document.getElementById("print-report");t&&(t.innerHTML="")}function V(e){return e instanceof Oe&&e.status===401?(Fn(),D("error",e.detail),b(),!0):!1}function La(){const e=Be(i);if(!e)return;const a=Qt();a.includes(i.cycle)||(i.cycle=a[0]),e.periods.length>0&&(i.period=zt(i.period,i.cycle,e.periods))}async function Ie(){var a;if(!i.session||!i.companyId||!i.entityId)return;const e=++ka;i.monLoading=!0,i.monError=null,b();try{const[t,n,s,o,r]=await Promise.all([j.getMonitoringOverview(i.companyId,i.entityId,{start_date:i.monStartDate,end_date:i.monEndDate}),j.getMonitoringPayables(i.companyId,i.entityId,{status:i.monStatusFilter,search:i.monSearch||void 0}),j.getMonitoringInvoiceDrafts(i.companyId,i.entityId,"all").catch(()=>null),j.getMonitoringAr(i.companyId,i.entityId).catch(()=>null),j.getBankRecon(i.companyId,i.entityId).catch(()=>null)]);if(e!==ka)return;i.monOverview=t,i.monPayables=n,i.monInvoiceDrafts=s,i.monArAging=o,i.monBankRecon=r;const d=i.monChartMode==="monthly"?((a=t.monthly_series)==null?void 0:a.length)??0:i.monChartMode==="daily"?t.daily_series.length:t.weekly_series.length;i.monChartIdx=Math.max(0,d-1),n.invoices.length>0&&!n.invoices.some(c=>c.invoice_id===i.monSelectedInvoiceId)&&(i.monSelectedInvoiceId=n.invoices[0].invoice_id)}catch(t){if(e!==ka||V(t))return;i.monError=t instanceof Error?t.message:"Gagal memuat data pemantauan kas."}finally{e===ka&&(i.monLoading=!1,b())}}const Hs=24,xe=new Map;function ga(){return`${i.companyId}::${i.entityId}::${i.cycle}::${i.period}`}function we(){xe.clear()}function Ft(e,a){for(xe.has(e)&&xe.delete(e),xe.set(e,a);xe.size>Hs;){const t=xe.keys().next().value;if(t===void 0)break;xe.delete(t)}}function jt(e,a){var o,r,d;i.closeChecklist=a,i.workspace=e,i.draft=Qn(e.draft),i.draftDirty=!1,i.conflict409=null,i.simResult=null,i.simError=null,i.lastRun=null,i.repSelectedPubId=null,i.repPublication=null,i.repPubError=null;const t=((r=(o=e.report.comparison)==null?void 0:o.trend_series)==null?void 0:r.labels.length)??0;i.repTrendIdx=Math.max(0,t-1);const n=e.report.sections.some(c=>c.key==="Ringkasan_Grup");i.analystSubTab==="Ringkasan_Grup"&&!n&&(i.analystSubTab="Laba_Rugi");const s=e.report.sections.find(c=>c.key===i.analystSubTab)??e.report.sections[0];i.selectedRowKey=((d=s==null?void 0:s.rows[0])==null?void 0:d.key)??null}async function jn(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=ga(),a=xe.get(e);if(!i.closeChecklist)if(a!=null&&a.closeChecklist)i.closeChecklist=a.closeChecklist,b();else{const t=Qe;j.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).then(n=>{if(t!==Qe||ga()!==e)return;i.closeChecklist=n;const s=xe.get(e);s&&(s.closeChecklist=n),i.activeTab==="analyst"&&b()}).catch(()=>{})}if(ja(i.analystSubTab)){const t=a==null?void 0:a.contextSummaries[i.analystSubTab];t?(i.contextSummary=t,i.contextSummaryLoading=!1,i.activeTab==="analyst"&&Ra(i,oe)||b()):ht(i.analystSubTab)}else i.contextSummary=null;Ze()}async function qe(e=!1,a=!1){if(!i.session||!i.companyId||!i.entityId)return;i.draftDirty&&!e&&D("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const t=ga(),n=++Qe;if(!a){const o=xe.get(t);if(o){i.workLoading=!1,i.workError=null,jt(o.workspace,o.closeChecklist),Ft(t,o),i.activeTab==="analyst"?(i.contextSummary=ja(i.analystSubTab)?o.contextSummaries[i.analystSubTab]??null:null,b(),jn()):(i.contextSummary=null,b());return}}i.workLoading=!0,i.workError=null,b();const s=i.activeTab==="analyst";try{const[o,r]=await Promise.all([j.getWorkspace(i.companyId,i.entityId,i.cycle,i.period),s?j.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).catch(()=>null):Promise.resolve(null)]);if(n!==Qe)return;Ft(t,{workspace:o,closeChecklist:r,contextSummaries:{}}),jt(o,r),s&&ja(i.analystSubTab)?ht(i.analystSubTab):i.contextSummary=null}catch(o){if(n!==Qe||V(o))return;i.workError=o instanceof Error?o.message:"Gagal memuat kertas kerja analis."}finally{n===Qe&&(i.workLoading=!1,b())}}async function Kt(e){var t,n;const a=++wa;if(i.repSelectedPubId=e,i.repPubError=null,!e){i.repPublication=null,i.repPubLoading=!1,b();return}i.repPubLoading=!0,b();try{const s=await j.getPublication(i.companyId,i.entityId,i.cycle,i.period,e);if(a!==wa)return;i.repPublication=s;const o=((n=(t=s.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;i.repTrendIdx=Math.max(0,o-1)}catch(s){if(a!==wa||V(s))return;i.repPubError=s instanceof Error?s.message:"Gagal memuat edisi terbitan."}finally{a===wa&&(i.repPubLoading=!1,b())}}function Kn(e,a,t){const n=e;n[a]=t}function Ut(e,a){if(!i.planData)return;const t=i.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?i.planData.scenarios[t]=e:i.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(i.planData.scenario_comparison=a)}function Gs(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function Ot(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function Ma(){var r,d,c;const e=((r=i.planData)==null?void 0:r.scenarios.find(u=>u.scenario_key===i.planScenarioKey))??((d=i.planData)==null?void 0:d.scenarios[0]);if(!e){i.planDraftDrivers={},i.planDraftMethod=Ot(i.planMode),i.planDraftMethodConfig=null,i.planDraftOverrides={},i.planDirty=!1;return}const a=Cn(e,{},(c=i.planData)==null?void 0:c.scored_drivers),t={...e.drivers};for(const u of a)Kn(t,u.key,u.value);i.planDraftDrivers=t;const n=Gs(e.method_config);i.planDraftMethodConfig=n;const s=e.active_method??(i.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;i.planDraftMethod=Ot(i.planMode,s);const o={};for(const[u,m]of Object.entries(e.overrides??{}))o[u]={...m};i.planDraftOverrides=o,i.planDirty=!1}function zs(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=I(i.planDraftDrivers.revenue_growth_pct)??0,n=I(i.planDraftDrivers.cogs_ratio_pct)??40,s=I(i.planDraftDrivers.opex_change_pct)??2,o=Math.round(I(i.planDraftDrivers.working_capital_days)??-6),r={},d=r,c=e.drivers;for(const[m,y]of Object.entries(c))y!==void 0&&(d[m]=y);if(a)r.revenue_growth_pct=t.toFixed(2),r.cogs_ratio_pct=n.toFixed(2),r.opex_change_pct=s.toFixed(2),r.working_capital_days=String(o),"volume_growth_pct"in c&&(r.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(r.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(r.fixed_cost_growth_pct=s.toFixed(2));else if("volume_growth_pct"in d&&(r.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(r.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(r.fixed_cost_growth_pct=s.toFixed(2)),"ar_days"in d&&"ap_days"in d){const m=Math.max(0,Math.round(I(r.ap_days)??24)),y=Math.max(0,Math.min(180,m+o));r.ar_days=String(y)}const u={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,method:i.planDraftMethod,drivers:r,overrides:i.planDraftOverrides};if(i.planDraftMethodConfig){const m={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(y=>({key:y.key,label:y.label,coa_code:y.coa_code,monthly_idr:y.monthly_idr,justification:y.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}};u.method_config=m}return a&&(u.plan_mode=i.planMode,u.cadence=i.planCadence),u}async function Fe(){if(!i.session||!i.companyId||!i.entityId)return;const e=++_a;i.planLoading=!0,i.planError=null,b();try{const a=await j.getPlanning(i.companyId,i.entityId,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:void 0,plan_mode:i.planMode,cadence:i.planCadence});if(e!==_a)return;if(i.planData=a,a.fiscal_year&&(i.planFiscalYear=a.fiscal_year),i.planMode==="forecast"&&a.cutoff_period&&(i.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===i.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(i.planScenarioKey=t)}Ma()}catch(a){if(e!==_a||V(a))return;i.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===_a&&(i.planLoading=!1,b())}}async function je(){if(!i.session||!i.companyId||!i.entityId)return;const e=++$a;i.planSourceLoading=!0,b();try{const a=await j.getSources(i.companyId,i.entityId);if(e!==$a)return;i.planSourceData=a}catch(a){if(e!==$a||V(a))return;D("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===$a&&(i.planSourceLoading=!1,b())}}async function Ws(){const[e,a]=await Promise.all([j.getDemoStatus().catch(()=>({demo_enabled:!1,roles:[]})),j.getOnboardingStatus().catch(()=>null)]);i.demoStatus=e,a&&(i.onboardingStatus=a),i.session||b()}function ja(e){return e==="Laba_Rugi"||e==="Arus_Kas"||e==="Proyeksi_Kas"||e==="Neraca"||e==="Pajak"||e==="Ringkasan_Grup"}async function Ue(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Sa;i.notifLoading=!0,i.notifDrawerOpen&&b();try{const a=await j.getNotifications(i.companyId,i.entityId,{status:i.notifStatusFilter,category:i.notifCategoryFilter});if(e!==Sa)return;i.notifUnreadCount=a.unread_count,i.notifItems=a.items}catch(a){if(e!==Sa||V(a))return}finally{e===Sa&&(i.notifLoading=!1,b())}}async function ze(){if(!i.session)return;const e=++xa;i.approvalsLoading=!0,i.notifDrawerOpen&&i.pendingApprovals.length===0&&b();try{const a=await j.listPendingApprovals({entity_id:"",status:"pending",limit:50});if(e!==xa)return;i.pendingApprovals=Array.isArray(a.items)?a.items:[]}catch(a){if(e!==xa||V(a))return}finally{e===xa&&(i.approvalsLoading=!1,b())}}async function Vs(e,a,t){if(!(!i.session||i.session.is_demo||i.approvalBusyCode)){i.approvalBusyCode=e,b();try{const n=t?{decision:a,note:t}:{decision:a},s=await j.decideApprovalTicket(e,n);D(a==="approve"?"ok":"info",s.message||`Tiket ${e} berhasil ${a==="approve"?"disetujui":"ditolak"}.`),we(),await ze(),i.workspace&&await qe(!0,!0)}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:`Gagal memproses keputusan untuk tiket ${e}.`)}finally{i.approvalBusyCode=null,b()}}}async function Za(e){const a=e||i.adminAlertEntityId||i.entityId||i.companyId;if(!(!i.session||!i.companyId||!a)){i.adminAlertEntityId=a,i.alertRulesLoading=!0,b();try{const t=await j.getAlertRules(i.companyId,a);i.alertRulesCanEdit=t.can_edit,i.alertRulesIsCustomized=!!t.is_customized,i.alertRules=t.rules,i.waBinding=t.wa_binding}catch(t){if(V(t))return}finally{i.alertRulesLoading=!1,b()}}}async function ht(e){var s;if(!i.session||!i.companyId||!i.entityId)return;const a=ga(),t=(s=xe.get(a))==null?void 0:s.contextSummaries[e];if(t){i.contextSummary=t,i.contextSummaryLoading=!1,i.activeTab==="analyst"&&Ra(i,oe)||b();return}const n=++Aa;i.contextSummaryLoading=!0,i.activeTab==="analyst"&&Ra(i,oe)||b();try{const o=await j.getContextSummary(i.companyId,i.entityId,i.cycle,i.period,e);if(n!==Aa)return;i.contextSummary=o;const r=xe.get(a);r&&(r.contextSummaries[e]=o)}catch(o){if(n!==Aa||V(o))return;i.contextSummary=null}finally{n===Aa&&(i.contextSummaryLoading=!1,i.activeTab==="analyst"&&Ra(i,oe)||b())}}async function Ze(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=++Ea,a=i.companyId,t=i.entityId,n=/^\d{4}-\d{2}$/.test(i.period)?i.period:void 0;i.entityNotesLoading=!0,i.entityNotesError=null,i.activeTab==="analyst"&&Me(i,oe)||b();try{const s=await j.listEntityContextNotes(a,t,{period_id:n,include_inactive:!1});if(e!==Ea||i.companyId!==a||i.entityId!==t)return;i.entityContextNotes=s.notes}catch(s){if(e!==Ea||V(s))return;i.entityNotesError=s instanceof Error?s.message:"Gagal memuat catatan konteks unit."}finally{e===Ea&&(i.entityNotesLoading=!1,i.activeTab==="analyst"&&Me(i,oe)||b())}}async function Ye(){var e;if((e=i.session)!=null&&e.is_admin){i.adminContextLoading=!0,i.adminContextError=null,b();try{const a=await j.listAdminContext({include_inactive:!0});i.adminContextEntries=a.entries}catch(a){if(V(a))return;i.adminContextError=a instanceof Error?a.message:"Gagal memuat entri konteks perusahaan."}finally{i.adminContextLoading=!1,b()}}}async function Qa(){var e;if((e=i.session)!=null&&e.is_admin){i.adminTracesLoading=!0,i.adminTracesError=null,b();try{i.adminLlmTraces=await j.listAdminLlmTraces(50),i.adminExpandedTraceId=null}catch(a){if(V(a))return;i.adminTracesError=a instanceof Error?a.message:"Gagal memuat kuota dan jejak LLM."}finally{i.adminTracesLoading=!1,b()}}}async function la(){var e;if((e=i.session)!=null&&e.is_admin){i.adminKnowledgeLoading=!0,i.adminSemanticLoading=!0,i.adminKnowledgeError=null,i.adminSemanticError=null,b();try{const[a,t]=await Promise.all([j.listKnowledgeDocs().catch(n=>(V(n)||(i.adminKnowledgeError=n instanceof Error?n.message:"Gagal memuat dokumen pengetahuan perusahaan."),null)),j.listSemanticMetrics().catch(n=>(V(n)||(i.adminSemanticError=n instanceof Error?n.message:"Gagal memuat kamus metrik resmi."),null))]);a&&(i.adminKnowledgeDocs=Array.isArray(a.items)?a.items:[]),t&&(i.adminSemanticVersion=t.version??"",i.adminSemanticMetrics=Array.isArray(t.metrics)?t.metrics:[])}finally{i.adminKnowledgeLoading=!1,i.adminSemanticLoading=!1,b()}}}async function Xe(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLlmProfilesLoading=!0,b();try{const[a,t]=await Promise.all([j.getAdminLlmProfiles(),j.getAdminLlmConfig().catch(()=>null)]);i.adminLlmProfiles=a.profiles,i.adminLlmChain=a.chain,t&&(i.adminLlmConfig=t)}catch(a){if(V(a))return;D("error",a instanceof Error?a.message:"Gagal memuat profil penyedia LLM.")}finally{i.adminLlmProfilesLoading=!1,b()}}}async function Ca(){var e;if((e=i.session)!=null&&e.is_admin){i.adminSchedulerLoading=!0,b();try{i.adminScheduler=await j.getAdminScheduler()}catch(a){if(V(a))return;D("error",a instanceof Error?a.message:"Gagal memuat status penjadwal WIB.")}finally{i.adminSchedulerLoading=!1,b()}}}async function et(){var e;if((e=i.session)!=null&&e.is_admin){i.adminBotStatusLoading=!0,b();try{i.adminBotStatus=await j.getAdminBotStatus()}catch(a){if(V(a))return;D("error",a instanceof Error?a.message:"Gagal memeriksa status gateway WhatsApp.")}finally{i.adminBotStatusLoading=!1,b()}}}async function We(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLoading=!0,b();try{const[a,t,n,s,o,r]=await Promise.all([j.getAdminUsers(),j.getAdminEntities(),j.getAdminLlmProfiles().catch(()=>null),j.getAdminLlmConfig().catch(()=>null),j.getAdminScheduler().catch(()=>null),j.getAdminBotStatus().catch(()=>null)]);i.adminUsers=a.users,i.adminEntities=t.entities,n&&(i.adminLlmProfiles=n.profiles,i.adminLlmChain=n.chain),s&&(i.adminLlmConfig=s),o&&(i.adminScheduler=o),r&&(i.adminBotStatus=r)}catch(a){if(V(a))return;D("error",a instanceof Error?a.message:"Gagal memuat data Admin.")}finally{i.adminLoading=!1,b()}}}async function Ta(){i.activeTab==="monitoring"?await Ie():i.activeTab==="planning"?await Promise.all([Fe(),je()]):i.activeTab==="admin"?await We():await qe(!0)}function at(){i.draftDirty||(i.draftDirty=!0,Oa.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function Un(){var a;const e=i.monSelectedInvoiceId;if(e){const t=Oa.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function On(){var a;const e=i.selectedRowKey;if(e){const t=Oa.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function tt(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function nt(){var s;const e=i.assistantThread.some(o=>o.kind==="message"),a=`${i.entityId}::${i.period}`;if(!e){i.assistantLastContextKey=a;return}if(i.assistantLastContextKey===a)return;const t=((s=Be(i))==null?void 0:s.entity_name)??i.entityId,n=Ke(i.period,i.cycle);i.assistantThread.push({kind:"context_switch",id:`ctx-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,entity_name:t,entity_id:i.entityId,period_label:n,timestamp:ut()}),i.assistantLastContextKey=a}const ea={async onLogin(e,a){i.feedback=null;try{const t=await j.login({username:e,password:a});i.session=t.session;const n=t.session.scopes[0];if(!n){D("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),b();return}i.companyId=n.company_id,i.entityId=n.entity_id,La(),i.activeTab="monitoring",ta=null,D("ok",`Selamat datang, ${t.session.full_name}.`),b(),Ue(),ze(),await Ta()}catch(t){D("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),b()}},async onDemoLogin(e){i.feedback=null;try{const a=await j.demoLogin(e);i.session=a.session;const t=a.session.scopes[0];if(!t){D("warn","Akun demo belum memiliki cakupan entitas."),b();return}i.companyId=t.company_id,i.entityId=t.entity_id,La(),i.activeTab="monitoring",ta=null,D("info",`Masuk dalam Mode Demo (Baca Saja): ${a.session.full_name}.`),b(),Ue(),ze(),await Ta()}catch(a){D("error",a instanceof Error?a.message:"Gagal masuk ke mode demo."),b()}},async onBootstrapOnboarding(e){var a;i.feedback=null,i.onboardingSubmitting=!0,b();try{const t=await j.bootstrapOnboarding(e);i.session=t.session,i.onboardingStatus={initialized:!0,demo_enabled:!!((a=i.demoStatus)!=null&&a.demo_enabled),has_admin_user:!0,company_id:t.session.company_id,company_name:e.company_name};const n=t.session.scopes[0];n&&(i.companyId=n.company_id,i.entityId=n.entity_id,La()),i.activeTab="monitoring",ta=null,D("ok",`Perusahaan ${e.company_name} berhasil diinisialisasi. Selamat datang, ${t.session.full_name}.`),b(),Ue(),ze(),await Ta()}catch(t){D("error",t instanceof Error?t.message:"Gagal melakukan aktivasi perusahaan baru."),b()}finally{i.onboardingSubmitting=!1}},async onLogout(){try{await j.logout()}catch{}Fn(),D("info","Anda telah keluar dari sesi veriFAT Web."),b()},onSelectTab(e){i.activeTab=e,i.unitPopoverOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.planCommitModalOpen=!1,i.feedback=null,b(),e==="monitoring"&&!i.monOverview?Ie():e==="planning"?(i.planData||Fe(),i.planSourceData||je()):e==="admin"?We():(e==="analyst"||e==="reporting")&&(i.workspace?e==="analyst"&&jn():qe(!0,!1))},onSelectEntity(e,a){i.companyId=e,i.entityId=a,i.unitPopoverOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.planCommitModalOpen=!1,La(),i.monOverview=null,i.monPayables=null,i.planData=null,i.planSourceData=null,i.planUploadPreview=null,i.planErpResult=null,i.planDirty=!1,i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.contextSummary=null,i.notifItems=[],i.alertRules=[],i.investigatingAnomaly=!1,i.investigationResult=null,i.investigationError=null,i.entityContextNotes=[],i.entityNoteEditingId=null,i.entityNotesError=null,i.assistantError=null,i.feedback=null,nt(),b(),Re(i),Ue(),ze(),Ta()},onSelectCycle(e){i.cycle=e,i.unitPopoverOpen=!1,i.analystDrawerOpen=!1;const a=Be(i);a&&a.periods.length>0&&(i.period=zt(i.period,e,a.periods)),i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.investigationResult=null,i.investigationError=null,nt(),b(),(i.activeTab==="analyst"||i.activeTab==="reporting")&&qe(!0)},onSelectPeriod(e){i.period=e,i.analystDrawerOpen=!1,i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.investigationResult=null,i.investigationError=null,i.entityNoteEditingId=null,nt(),b(),(i.activeTab==="analyst"||i.activeTab==="reporting")&&qe(!0)},onToggleUnitPopover(e){var a;i.unitPopoverOpen=e,on(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleMobileSheet(e){var a,t;i.mobileSheetOpen=e,xi(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()},onToggleNotifDrawer(e){var a,t;i.notifDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1),Pt(e),e?(Ue(),ze(),(a=document.getElementById("btn-close-notif"))==null||a.focus()):(t=document.getElementById("btn-notif-bell"))==null||t.focus()},onToggleAssistant(e){var a;if(Mn(),e){i.assistantClosing=!1,i.assistantOpen=!0,i.unitPopoverOpen=!1,i.mobileSheetOpen=!1,i.notifDrawerOpen=!1,Pt(!1),Re(i)||b(),window.setTimeout(()=>{const t=document.getElementById("assistant-input");t&&!t.disabled&&t.focus()},40);return}i.assistantOpen=!1,i.assistantClosing=!0,Re(i)?ca=window.setTimeout(()=>{i.assistantClosing=!1,Re(i),ca=null},200):(i.assistantClosing=!1,b()),(a=document.getElementById("assistant-launcher"))==null||a.focus()},async onSendAssistantMessage(e){if(i.assistantSending||!i.session)return;const a=e.trim();if(!a)return;const t=i.companyId,n=i.entityId,s=i.cycle,o=i.period;i.assistantLastContextKey=`${n}::${o}`,i.assistantThread.push({kind:"message",id:`u-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"user",text:a,timestamp:ut(),entity_id:n,period_id:o}),i.assistantSending=!0,i.assistantStepIndex=0,i.assistantError=null,Re(i)||b(),Ba(),Da=window.setInterval(()=>{if(!i.assistantSending){Ba();return}i.assistantStepIndex<2&&(i.assistantStepIndex+=1,Re(i))},900);try{const r=await j.sendAssistantChat({message:a,company_id:t,entity_id:n,cycle:s,period_id:o});if(!i.session)return;i.assistantThread.push({kind:"message",id:`b-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"bot",text:r.reply_text,timestamp:ut(),entity_id:r.entity_id||n,period_id:r.period_id||o,llm_mode:r.llm_mode,graph_used:r.graph_used,tools_called:r.tools_called,citations:Array.isArray(r.citations)?r.citations:[],entities_analyzed:Array.isArray(r.entities_analyzed)?r.entities_analyzed:[],source_sha256:r.source_sha256,audit_status:r.audit_status,blocked:r.blocked,security_category:r.security_category})}catch(r){if(V(r))return;r instanceof Oe&&r.status===429?i.assistantError=r.detail||"Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai.":i.assistantError=r instanceof Error?r.message:"Gagal memperoleh jawaban dari Asisten veriFAT."}finally{Ba(),i.assistantSending=!1,i.assistantStepIndex=0,i.session&&(Re(i)||b())}},async onChangeNotifFilter(e,a){i.notifStatusFilter=e,i.notifCategoryFilter=a,await Ue()},async onActNotification(e,a){try{await j.actOnNotification(i.companyId,i.entityId,e,a),D("ok",a.action==="resolve"?"Notifikasi ditandai selesai.":a.action==="snooze"?"Notifikasi ditunda selama 24 jam.":"Notifikasi ditandai sudah dibaca."),await Ue()}catch(t){if(V(t))return;D("error",t instanceof Error?t.message:"Gagal memperbarui status notifikasi."),b()}},async onEvaluateAlerts(){var e;if(!((e=i.session)!=null&&e.is_demo)){i.notifEvaluating=!0,b();try{const a=await j.evaluateAlerts(i.companyId,i.entityId,{}),t=a.created_notifications??0;D("ok",a.message||`Evaluasi pengingat selesai (${t} notifikasi baru).`),await Ue()}catch(a){if(V(a))return;D("error",a instanceof Error?a.message:"Gagal menjalankan evaluasi pengingat.")}finally{i.notifEvaluating=!1,b()}}},onDecideApproval:Vs,async onResetAssistantThread(){if(!(i.assistantSending||!i.session))try{await j.resetAssistantThread(),i.assistantThread=[],i.assistantExpandedCitationMsgId=null,i.assistantError=null,i.assistantLastContextKey=`${i.entityId}::${i.period}`,Re(i)||b()}catch(e){if(V(e))return;i.assistantError=e instanceof Error?e.message:"Gagal memulai percakapan baru.",Re(i)||b()}},onToggleAssistantCitation(e){i.assistantExpandedCitationMsgId=i.assistantExpandedCitationMsgId===e?null:e,Re(i,{scrollBottom:!1})||b()}},oe={onReloadWorkspace:(e=!1)=>((e||!i.draftDirty)&&we(),qe(e,!0)),onSelectSubTab(e){var t,n;i.analystSubTab=e,i.analystDrawerOpen=!1;const a=(t=i.workspace)==null?void 0:t.report.sections.find(s=>s.key===e);a&&(i.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),ja(e)?(i.contextSummary=null,i.contextSummaryLoading=!0,Ct(i,oe)||b(),ht(e)):(i.contextSummary=null,i.contextSummaryLoading=!1,Ct(i,oe)||b())},onToggleContextSummary(e){var t;i.contextSummaryCollapsed=e;const a=(t=i.workspace)==null?void 0:t.report.sections.find(n=>n.key===i.analystSubTab);fi(e,(a==null?void 0:a.title)??"")||b()},onToggleCloseChecklist(e){i.closeChecklistCollapsed=e,wn(e)||b()},async onInvestigateAnomaly(){if(i.investigatingAnomaly||!i.session)return;const e=++Pa,a=i.companyId,t=i.entityId,n=i.cycle,s=i.period;i.investigatingAnomaly=!0,i.investigationError=null,Ja(i,oe)||b();try{const o=await j.runAnomalyInvestigation({company_id:a,entity_id:t,cycle:n,period_id:s});if(e!==Pa||i.companyId!==a||i.entityId!==t)return;i.investigationResult=o}catch(o){if(e!==Pa||V(o))return;i.investigationError=o instanceof Oe&&o.status===429?o.detail||"Penelusuran sebelumnya masih diproses. Mohon tunggu hingga selesai.":o instanceof Error?o.message:"Gagal menjalankan penelusuran anomali."}finally{e===Pa&&(i.investigatingAnomaly=!1,Ja(i,oe)||b())}},onCloseInvestigation(){i.investigationResult=null,i.investigationError=null,Ja(i,oe)||b()},onToggleEntityNotes(e){i.entityNotesCollapsed=e,hn(e)||b(),!e&&i.entityContextNotes.length===0&&!i.entityNotesLoading&&Ze()},onReloadEntityNotes:Ze,onStartEditEntityNote(e){var a;i.entityNoteEditingId=e,Me(i,oe)||b(),e&&((a=document.getElementById("en-content"))==null||a.focus())},async onCreateEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Me(i,oe)||b();try{await j.createEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId=null,D("ok","Catatan konteks unit berhasil ditambahkan."),await Ze(),b()}catch(a){if(V(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menyimpan catatan konteks unit."}finally{i.entityNotesSaving=!1,Me(i,oe)||b()}},async onUpdateEntityNote(e,a){i.entityNotesSaving=!0,i.entityNotesError=null,Me(i,oe)||b();try{await j.updateEntityContextNote(i.companyId,i.entityId,e,a),i.entityNoteEditingId=null,D("ok","Catatan konteks unit berhasil diperbarui."),await Ze(),b()}catch(t){if(V(t))return;i.entityNotesError=t instanceof Error?t.message:"Gagal memperbarui catatan konteks unit."}finally{i.entityNotesSaving=!1,Me(i,oe)||b()}},async onDeleteEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Me(i,oe)||b();try{await j.deleteEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId===e&&(i.entityNoteEditingId=null),D("ok","Catatan konteks unit berhasil dihapus."),await Ze(),b()}catch(a){if(V(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menghapus catatan konteks unit."}finally{i.entityNotesSaving=!1,Me(i,oe)||b()}},onSelectComparator(e){i.comparator=e,ot(i,oe)||b()},onSelectOpenPeriodBasis(e){i.openPeriodBasis=e,ot(i,oe)||b()},async onOpenDrilldown(e){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,b();try{i.drilldownData=await j.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,e)}catch(a){if(V(a))return;D("error",a instanceof Error?a.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,b()}},onCloseDrilldown(){i.drilldownOpen=!1,b()},async onUpdateCloseStep(e,a,t){try{i.closeChecklist=await j.updateCloseChecklistStep(i.companyId,i.entityId,i.cycle,i.period,e,a,{status:t});const n=xe.get(ga());n&&(n.closeChecklist=i.closeChecklist),D("ok","Status daftar periksa tutup buku diperbarui."),b()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal memperbarui daftar periksa tutup buku."),b()}},onSelectRow(e){var a;i.selectedRowKey=e,i.analystDrawerOpen=!0,ra(i,oe,!0)||b(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;i.analystDrawerOpen=!0,ra(i,oe,!0)||b(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){i.analystDrawerOpen=!1,ra(i,oe,!1)||b(),On()},onSelectLedgerIdx(e){i.selectedLedgerIdx=e,ra(i,oe,!0)||b()},onUpdateRowNote(e,a,t){if(!i.draft)return;const n=i.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,i.draft.row_notes[e]=n,at()},onUpdateGeneralNotes(e){i.draft&&(i.draft.notes=e,at())},onAddCorrection(e){if(!i.draft)return;const a=i.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?i.draft.corrections[a]=e:i.draft.corrections.push(e),i.draftDirty=!0,D("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),b()},onRemoveCorrection(e){i.draft&&(i.draft.corrections.splice(e,1),i.draftDirty=!0,b())},onUpdateCandidate(e,a,t){if(!i.draft)return;const n=i.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},i.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(i.draftDirty=!0,b()):at()},async onAnalyzeFindings(e){if(!(!i.workspace||!i.draft)){e?i.analyzingFindings=!0:i.analyzingAllFindings=!0,b();try{const a=await j.analyzeFindings(i.companyId,i.entityId,i.cycle,i.period,e);let t=0;if(a.findings)for(const[n,s]of Object.entries(a.findings))Array.isArray(s)&&(i.draft.findings[n]=tt(s),t+=1);else a.section&&Array.isArray(a.candidates)?(i.draft.findings[a.section]=tt(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(i.draft.findings[e]=tt(a.candidates),t=1);t>0?(i.draftDirty=!0,D("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):D("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(V(a))return;D("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{i.analyzingFindings=!1,i.analyzingAllFindings=!1,b()}}},async onSaveDraft(){if(!(!i.workspace||!i.draft))try{const e=await j.saveDraft(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp,draft:i.draft});i.workspace.revision=e.revision,i.draftDirty=!1,i.conflict409=null,we(),D("ok",`Draf revisi ${e.revision} tersimpan.`),b()}catch(e){if(V(e))return;if(e instanceof Oe&&e.status===409){i.conflict409=e.detail,D("error",e.detail),b();return}D("error",e instanceof Error?e.message:"Gagal menyimpan draf."),b()}},async onRunSimulation(e){i.simLoading=!0,i.simError=null,b();try{const a=await j.simulate(i.companyId,i.entityId,i.cycle,i.period,{assumptions:e});i.simResult=a,i.draft&&(i.draft.simulation={...e},i.draftDirty=!0),D("ok",`Simulasi untuk cakupan ${a.scope} selesai dihitung.`)}catch(a){if(V(a))return;i.simError=a instanceof Error?a.message:"Gagal menjalankan simulasi."}finally{i.simLoading=!1,b()}},onTogglePdf(e){i.pdfPref=e,D("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),b()},async onApproveCorrections(){if(i.workspace)try{const e=await j.approveCorrections(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp});D("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),we(),await qe(!0,!0)}catch(e){if(V(e))return;D("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),b()}},async onRunChecks(){if(i.workspace)try{const e=await j.runChecks(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,pdf:i.pdfPref,source_stamp:i.workspace.source_stamp});i.lastRun=e,i.workspace.report=e.report,we(),D(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),b()}catch(e){if(V(e))return;D("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),b()}},onOpenReporting(){ea.onSelectTab("reporting")},async onSubmitApproval(e,a){var t;if(!(!i.workspace||(t=i.session)!=null&&t.is_demo||i.approvalSubmitting)&&!(i.draftDirty||i.conflict409)){i.approvalSubmitting=!0,b();try{const n=await j.submitApprovalTicket({company_id:i.companyId,entity_id:i.entityId,cycle:i.cycle,period_id:i.period,action_type:e,expected_revision:i.workspace.revision,...a?{run_id:a}:{}}),s=e==="publish_report"?"penerbitan laporan resmi":"pengesahan koreksi";D("ok",`Tiket persetujuan ${n.ticket.ticket_code} untuk ${s} berhasil diajukan (${n.wa_notified_count} penerima WhatsApp diberitahu).`),await ze()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Pengajuan persetujuan gagal dikirim.")}finally{i.approvalSubmitting=!1,b()}}}};function Js(e){if(i.activeTab==="monitoring"){ps(e,i,{onReload:Ie,async onDateRangeChange(a,t){i.monDateError=null,i.monStartDate=a,i.monEndDate=t,await Ie()},onDateValidationError(a){i.monDateError=a,b()},async onChartModeChange(a){var n,s,o,r;if(i.monChartMode=a,a==="monthly"){const d=Date.parse(`${i.monStartDate}T00:00:00Z`),c=Date.parse(`${i.monEndDate}T00:00:00Z`);if((Number.isFinite(d)&&Number.isFinite(c)?(c-d)/864e5:0)<58&&(i.monStartDate!=="2026-01-01"||i.monEndDate!=="2026-12-31")){i.monDateError=null,i.monStartDate="2026-01-01",i.monEndDate="2026-12-31",await Ie();return}}const t=a==="monthly"?((s=(n=i.monOverview)==null?void 0:n.monthly_series)==null?void 0:s.length)??0:a==="daily"?((o=i.monOverview)==null?void 0:o.daily_series.length)??0:((r=i.monOverview)==null?void 0:r.weekly_series.length)??0;i.monChartIdx=Math.max(0,t-1),b()},onSelectChartIdx(a){i.monChartIdx=a,b()},async onFilterPayables(a,t){i.monStatusFilter=a,i.monSearch=t,await Ie()},onSelectInvoice(a){var t;i.monSelectedInvoiceId=a,i.monDrawerOpen=!0,rt(i)||b(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){i.monDrawerOpen=!1,rt(i)||b(),Un()},onChangeKpiSlots:It,async onDecideInvoiceDraft(a,t,n){try{await j.decideMonitoringInvoiceDraft(i.companyId,i.entityId,a,{action:t,note:n}),D("ok",t==="approve"?"Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan.":"Draf faktur WhatsApp telah ditolak."),await Ie()}catch(s){if(V(s))return;D("error",s instanceof Error?s.message:"Gagal memproses keputusan draf faktur."),b()}},onSelectMonOpsTab(a){i.monOpsTab=a,b()},async onImportBankStatement(a,t){try{const n=await j.importBankStatements(i.companyId,i.entityId,{source_format:t,content_text:a});D("ok",`Mutasi ${n.source_format.toUpperCase()}: ${n.inserted_count} baris diimpor, ${n.auto_matched_count} cocok otomatis, ${n.skipped_duplicate_count} duplikat dilewati.`),await Ie()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal mengimpor mutasi bank."),b()}},async onConfirmBankMatch(a,t,n){try{await j.confirmBankMatch(i.companyId,i.entityId,{statement_line_id:a,target_type:"manual",target_ref:n,status:t}),D("ok","Status rekonsiliasi mutasi bank berhasil diperbarui."),await Ie()}catch(s){if(V(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui rekonsiliasi bank."),b()}}});return}if(i.activeTab==="admin"){const a=()=>{if(Ce){const t=document.getElementById(Ce);Ce=null,t==null||t.focus()}};Zi(e,i,{onSelectAdminTab(t){var n;if(i.adminTab=t,i.adminDrawer=null,i.adminModal=null,b(),t==="llm")i.adminLlmSubTab==="profiles"&&i.adminLlmProfiles.length===0?Xe():i.adminLlmSubTab==="context"&&i.adminContextEntries.length===0?Ye():i.adminLlmSubTab==="traces"&&!i.adminLlmTraces?Qa():i.adminLlmSubTab==="knowledge"&&(i.adminKnowledgeDocs.length===0||i.adminSemanticMetrics.length===0)&&la();else if(t==="alerts"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;Za(s),Ca(),et()}},onSelectAdminLlmSubTab(t){i.adminLlmSubTab=t,i.adminContextEditingId=null,i.adminExpandedTraceId=null,b(),t==="profiles"&&i.adminLlmProfiles.length===0?Xe():t==="context"&&i.adminContextEntries.length===0?Ye():t==="traces"?Qa():t==="knowledge"&&la()},onReloadAdminContext:Ye,onStartEditAdminContext(t){var n;i.adminContextEditingId=t,b(),t&&((n=document.getElementById("adm-ctx-title"))==null||n.focus())},async onCreateAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,b();try{await j.createAdminContext(t),i.adminContextEditingId=null,D("ok","Entri konteks perusahaan berhasil ditambahkan."),await Ye()}catch(n){if(V(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menambah konteks perusahaan.",D("error",i.adminContextError)}finally{i.adminContextSaving=!1,b()}},async onUpdateAdminContext(t,n){i.adminContextSaving=!0,i.adminContextError=null,b();try{await j.updateAdminContext(t,n),i.adminContextEditingId=null,D("ok","Entri konteks perusahaan berhasil diperbarui."),await Ye()}catch(s){if(V(s))return;i.adminContextError=s instanceof Error?s.message:"Gagal memperbarui konteks perusahaan.",D("error",i.adminContextError)}finally{i.adminContextSaving=!1,b()}},async onDeleteAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,b();try{await j.deleteAdminContext(t),i.adminContextEditingId===t&&(i.adminContextEditingId=null),D("ok","Entri konteks perusahaan berhasil dihapus."),await Ye()}catch(n){if(V(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menghapus konteks perusahaan.",D("error",i.adminContextError)}finally{i.adminContextSaving=!1,b()}},onReloadAdminTraces:Qa,onToggleTraceExpand(t){i.adminExpandedTraceId=i.adminExpandedTraceId===t?null:t,b()},onReloadAdminKnowledge:la,async onCreateKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,b();try{const n=await j.createKnowledgeDoc(t);D("ok",`Dokumen "${n.doc.title}" berhasil disimpan (${n.chunk_count} potongan terindeks).`),await la()}catch(n){if(V(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menambah dokumen pengetahuan.",D("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,b()}},async onDeleteKnowledgeDoc(t){i.adminKnowledgeSaving=!0,i.adminKnowledgeError=null,b();try{await j.deleteKnowledgeDoc(t),D("ok","Dokumen pengetahuan perusahaan berhasil dihapus."),await la()}catch(n){if(V(n))return;i.adminKnowledgeError=n instanceof Error?n.message:"Gagal menghapus dokumen pengetahuan.",D("error",i.adminKnowledgeError)}finally{i.adminKnowledgeSaving=!1,b()}},onSelectAdminAlertsSubTab(t){var n;if(i.adminAlertsSubTab=t,b(),t==="rules"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;i.alertRules.length===0&&Za(s)}else t==="gateway_scheduler"&&(i.adminScheduler||Ca(),i.adminBotStatus||et())},onReloadAdmin:We,onReloadBotStatus:et,onFilterUsers(t){const n=document.activeElement,s=n==null?void 0:n.id,o=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminUserSearch=t.q),t.status!==void 0&&(i.adminUserStatusFilter=t.status),t.entity_id!==void 0&&(i.adminUserEntityFilter=t.entity_id),b(),s){const r=document.getElementById(s);r==null||r.focus(),r&&o!==null&&r.type==="search"&&r.setSelectionRange(o,o)}},onFilterEntities(t){const n=document.activeElement,s=n==null?void 0:n.id,o=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminEntitySearch=t.q),t.level!==void 0&&(i.adminEntityLevelFilter=t.level),t.status!==void 0&&(i.adminEntityStatusFilter=t.status),b(),s){const r=document.getElementById(s);r==null||r.focus(),r&&o!==null&&r.type==="search"&&r.setSelectionRange(o,o)}},onOpenDrawer(t,n){n&&(Ce=n),i.adminDrawer=t,b()},onCloseDrawer(){i.adminDrawer=null,b(),a()},onOpenModal(t,n){n&&(Ce=n),i.adminModal=t,b()},onCloseModal(){i.adminModal=null,b(),a()},async onCreateUser(t){try{await j.createAdminUser(t),i.adminDrawer=null,D("ok",`Operator ${t.username} berhasil ditambahkan.`),await We()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan operator."),b()}},async onUpdateUser(t,n){i.adminUserSavingId=t,b();try{const s=await j.updateAdminUser(t,n);i.adminUsers=i.adminUsers.map(o=>o.user_id===t?s.user:o),i.adminDrawer=null,i.adminModal=null,D("ok",`Data operator ${s.user.username} berhasil diperbarui.`)}catch(s){if(V(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui operator.")}finally{i.adminUserSavingId=null,b()}},async onDeleteUser(t){try{const n=await j.deleteAdminUser(t);i.adminUsers=i.adminUsers.filter(s=>s.user_id!==t),i.adminModal=null,D("ok",`Operator ${n.username} berhasil dihapus permanen.`)}catch(n){if(V(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus operator.")}finally{b()}},async onCreateEntity(t){try{await j.upsertAdminEntity(t),i.adminDrawer=null,we();const n=await j.getSession().catch(()=>null);n&&(i.session=n),D("ok",`Entitas ${t.entity_name} berhasil ditambahkan.`),await We()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan entitas."),b()}},async onUpdateEntity(t,n){try{await j.updateAdminEntity(t,n),i.adminDrawer=null,i.adminModal=null,we();const s=await j.getSession().catch(()=>null);s&&(i.session=s),D("ok",`Entitas ${t} berhasil diperbarui.`),await We()}catch(s){if(V(s))return;i.adminModal=null,D("error",s instanceof Error?s.message:"Gagal memperbarui entitas."),b()}},async onDeleteEntity(t){try{const n=await j.deleteAdminEntity(t);i.adminModal=null,we();const s=await j.getSession().catch(()=>null);s&&(i.session=s),D("ok",`Entitas ${n.entity_name} berhasil dihapus permanen.`),await We()}catch(n){if(V(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus entitas."),b()}},async onCreateLlmProfile(t){i.adminLlmSaving=!0,b();try{const n=await j.createAdminLlmProfile(t);i.adminDrawer=null,D("ok",`Profil LLM ${n.profile.profile_name} berhasil ditambahkan.`),await Xe()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan profil LLM.")}finally{i.adminLlmSaving=!1,b()}},async onUpdateLlmProfile(t,n){i.adminLlmSaving=!0,b();try{const s=await j.updateAdminLlmProfile(t,n);i.adminDrawer=null,D("ok",`Profil LLM ${s.profile.profile_name} berhasil diperbarui.`),await Xe()}catch(s){if(V(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui profil LLM.")}finally{i.adminLlmSaving=!1,b()}},async onDeleteLlmProfile(t){try{await j.deleteAdminLlmProfile(t),i.adminModal=null,D("ok","Profil LLM berhasil dihapus."),await Xe()}catch(n){if(V(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus profil LLM."),b()}},async onTestLlmProfile(t){i.adminLlmTestingProfileId=t,b();try{const n=await j.testAdminLlmProfile(t);D(n.ok?"ok":"warn",n.message),await Xe()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal menguji koneksi profil LLM.")}finally{i.adminLlmTestingProfileId=null,b()}},async onResetLlmDeterministic(){try{const t=await j.resetAdminLlmProfilesDeterministic();i.adminLlmProfiles=t.profiles,i.adminLlmChain=t.chain,i.adminModal=null,D("ok","Penyedia LLM aktif dikembalikan ke Mode Deterministik.")}catch(t){if(V(t))return;i.adminModal=null,D("error",t instanceof Error?t.message:"Gagal mereset penyedia LLM.")}finally{b()}},async onSelectAdminAlertEntity(t){i.adminAlertEntityId=t,await Za(t)},async onSaveAlertRules(t,n){i.alertRulesSaving=!0,b();try{const s=await j.updateAlertRules(i.companyId,t,{rules:n});i.alertRulesCanEdit=s.can_edit??i.alertRulesCanEdit,i.alertRulesIsCustomized=!!(s.is_customized??!0),i.alertRules=s.rules,s.wa_binding&&(i.waBinding=s.wa_binding),D("ok",`Pengaturan 5 aturan pengingat untuk ${t} berhasil disimpan.`)}catch(s){if(V(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan pengaturan pengingat.")}finally{i.alertRulesSaving=!1,b()}},async onResetAlertRules(t){try{const n=await j.resetAlertRules(i.companyId,t);i.alertRulesIsCustomized=!!(n.is_customized??!1),i.alertRules=n.rules,i.adminModal=null,D("ok",`Aturan pengingat ${t} dikembalikan ke bawaan sistem.`)}catch(n){if(V(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal mereset aturan pengingat.")}finally{b()}},async onCloneAlertRules(t,n){try{const s=await j.cloneAlertRules(i.companyId,t,n);i.adminModal=null,D("ok",`Aturan pengingat berhasil disalin ke ${s.count} entitas.`)}catch(s){if(V(s))return;i.adminModal=null,D("error",s instanceof Error?s.message:"Gagal menyalin aturan pengingat.")}finally{b()}},async onBindAdminUserWa(t,n,s){i.adminWaSavingUserId=t,b();try{const o=await j.bindAdminUserWhatsapp(t,{whatsapp_e164:n,...s??{}});i.adminUsers=i.adminUsers.map(r=>r.user_id===t?{...r,wa_bound:o.bound,wa_masked_number:o.masked_number,wa_preferences:o.wa_preferences??r.wa_preferences}:r),i.adminDrawer=null,D("ok",`Nomor WhatsApp ${o.masked_number??""} berhasil ditautkan untuk operator.`)}catch(o){if(V(o))return;D("error",o instanceof Error?o.message:"Gagal menautkan nomor WhatsApp operator.")}finally{i.adminWaSavingUserId=null,b()}},async onUpdateAdminUserWaPrefs(t,n){i.adminWaSavingUserId=t,b();try{const s=await j.updateAdminUserWhatsappPreferences(t,n);i.adminUsers=i.adminUsers.map(o=>o.user_id===t?{...o,wa_bound:s.bound,wa_masked_number:s.masked_number,wa_preferences:s.wa_preferences??o.wa_preferences}:o),i.adminDrawer=null,D("ok","Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.")}catch(s){if(V(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan preferensi pesan otonom WhatsApp.")}finally{i.adminWaSavingUserId=null,b()}},async onUnbindAdminUserWa(t){i.adminWaSavingUserId=t,b();try{await j.unbindAdminUserWhatsapp(t),i.adminUsers=i.adminUsers.map(n=>n.user_id===t?{...n,wa_bound:!1,wa_masked_number:null}:n),i.adminModal=null,D("info","Tautan nomor WhatsApp operator telah dicabut.")}catch(n){if(V(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal mencabut tautan WhatsApp operator.")}finally{i.adminWaSavingUserId=null,b()}},async onTestAdminUserWa(t){i.adminWaTestingUserId=t,b();try{const n=await j.testAdminUserWhatsapp(t);D(n.ok?"ok":"warn",n.message)}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal mengirim pesan uji WhatsApp.")}finally{i.adminWaTestingUserId=null,b()}},async onSaveScheduler(t){i.adminSchedulerSaving=!0,b();try{i.adminScheduler=await j.updateAdminScheduler(t),D("ok","Pengaturan penjadwal otomatis WIB berhasil disimpan.")}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan penjadwal WIB.")}finally{i.adminSchedulerSaving=!1,b()}},async onRunSchedulerNow(t,n,s){i.adminSchedulerRunningJob=t,b();try{const o=await j.runAdminSchedulerNow({job_type:t,entity_id:s??null,dry_run:n});D(o.status==="ok"?"ok":"warn",o.summary),await Ca()}catch(o){if(V(o))return;D("error",o instanceof Error?o.message:"Gagal menjalankan pekerjaan penjadwal.")}finally{i.adminSchedulerRunningJob=null,b()}},onToggleSchedulerDryRun(t){i.adminSchedulerDryRun=t},onReloadScheduler:Ca});return}if(i.activeTab==="planning"){Es(e,i,{onReload:async()=>{await Promise.all([Fe(),je()])},async onSelectMode(a){i.planMode=a,i.planCommitModalOpen=!1,i.feedback=null,await Fe()},async onSelectFiscalYear(a){i.planFiscalYear=a;const t=i.planCutoffPeriod.slice(5,7)||"09";i.planCutoffPeriod=`${a}-${t}`,i.planCommitModalOpen=!1,await Fe()},async onSelectCutoff(a){i.planCutoffPeriod=a,await Fe()},async onSelectCadence(a){i.planCadence=a,await Fe()},onSelectScenario(a){i.planScenarioKey=a,Ma(),b()},onToggleDock(a){i.planDockOpen=a,b()},onSelectDockTab(a){i.planDockTab=a,b(),a==="sources"&&!i.planSourceData&&je()},onToggleGroup(a){i.planCollapsedGroups[a]=!i.planCollapsedGroups[a],b()},onChangeDriver(a,t){Kn(i.planDraftDrivers,a,t),i.planDirty=!0},onSelectMethod(a){i.planDraftMethod=a,i.planDraftMethodConfig&&(i.planMode==="budget"?i.planDraftMethodConfig.budget_method=a:i.planDraftMethodConfig.forecast_method=a),i.planDirty=!0,b()},onChangeZbbPackage(a,t,n){if(!i.planDraftMethodConfig)return;const s=i.planDraftMethodConfig.zbb_packages.find(o=>o.key===a);if(s){if(t==="monthly_idr"){const o=I(n);if(o===null)return;s.monthly_idr=Math.max(0,o*1e6).toFixed(2);const r=i.planDraftMethodConfig.zbb_packages.reduce((d,c)=>d+(I(c.monthly_idr)??0),0);i.planDraftMethodConfig.zbb_total_monthly_idr=r.toFixed(2)}else s.justification=n.slice(0,180);i.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!i.planDraftMethodConfig)return;const n=I(t);n!==null&&(a==="fixed_opex_monthly_idr"?i.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):i.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),i.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!i.planDraftMethodConfig)return;const n=I(t);n!==null&&(i.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),i.planDirty=!0)},onChangeCellOverride(a,t,n){const s=I(n);if(s===null)return;const o=(s*1e6).toFixed(2),r=i.planDraftOverrides[a]??{};i.planDraftOverrides[a]={...r,[t]:o},i.planDirty=!0,b()},async onSaveScenario(){var t,n;const a=((t=i.planData)==null?void 0:t.scenarios.find(s=>s.scenario_key===i.planScenarioKey))??((n=i.planData)==null?void 0:n.scenarios[0]);if(a){i.planSaving=!0,b();try{const s=zs(a),o=await j.savePlanningScenario(i.companyId,i.entityId,i.planScenarioKey,s);Ut(o.scenario,o.scenario_comparison),Ma(),D("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(s){if(V(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan draf perencanaan.")}finally{i.planSaving=!1,b()}}},async onAutoFill(a,t,n){var s,o,r;i.planSaving=!0,b();try{const d=!!((o=(s=i.planData)==null?void 0:s.scored_drivers)!=null&&o.length||(r=i.planData)!=null&&r.plan_mode),c={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};d&&(c.plan_mode=i.planMode,c.cadence=i.planCadence),i.planDraftMethodConfig&&(c.method_config={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(y=>({key:y.key,label:y.label,coa_code:y.coa_code,monthly_idr:y.monthly_idr,justification:y.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}});const u=await j.autoFillPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,c);Ut(u.scenario,u.scenario_comparison),Ma();const m=u.scenario.summary.active_forecast_months;D("ok",`Isi cepat (${u.strategy}) selesai diterapkan pada ${m} bulan.`)}catch(d){if(V(d))return;D("error",d instanceof Error?d.message:"Gagal menjalankan isi cepat.")}finally{i.planSaving=!1,b()}},onToggleCommitModal(a){var t;i.planCommitModalOpen=a,b(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus())},async onCommitVersion(a,t){i.planSaving=!0,b();try{const n=await j.commitPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,basis_type:a,note:t||void 0});i.planCommitModalOpen=!1,i.workspace=null,we(),D("ok",a==="budget"?`Anggaran Resmi FY ${i.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await Fe()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{i.planSaving=!1,b()}},async onUpdateSourceMode(a,t){try{await j.updateSourceMode(i.companyId,i.entityId,{source_type:a,...t??{}}),D("ok",`Pengaturan sumber data (${a}) berhasil disimpan.`),await je()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan sumber data."),b()}},async onTriggerLiveSync(a,t){i.planLiveSyncBusy=!0,b();try{const n=await j.syncLiveSource(i.companyId,i.entityId,{source_type:a,test_only:t});i.planLiveSyncResult=n,n.status==="preview_ready"&&n.preview&&(i.planUploadPreview=n.preview),!t&&n.ok&&we(),D(n.ok?"ok":"warn",n.message),await je()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal menjalankan sinkronisasi sumber data live.")}finally{i.planLiveSyncBusy=!1,b()}},async onUploadPreview(a,t,n,s,o){try{const r=await j.uploadSourcePreview(i.companyId,i.entityId,{filename:a,source_format:t,default_period_id:n,content_text:s,content_base64:o});i.planUploadPreview=r,D(r.ready_to_commit?"ok":"warn",`Pratinjau ${r.filename}: ${r.valid_row_count} baris valid, ${r.unmapped_row_count} belum terpetakan.`),b()}catch(r){if(V(r))return;D("error",r instanceof Error?r.message:"Gagal memproses pratinjau berkas."),b()}},async onCommitUpload(a){try{const t=await j.commitSourceUpload(i.companyId,i.entityId,a,{allow_partial:!1});i.planUploadPreview=null,we();const n=t.rows_written??t.valid_row_count??0;D("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([je(),Fe()])}catch(t){if(V(t))return;D("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),b()}},async onSyncErp(a){var t,n;try{const s=(n=(t=i.planSourceData)==null?void 0:t.oauth_connections)==null?void 0:n[a],o=s!=null&&s.connected?"fetch_trial_balance":"check_connection",r=await j.syncErpSource(i.companyId,i.entityId,{source_type:a,action:o,period_id:i.period.length===7?i.period:"2026-09"});i.planErpResult=r,o==="fetch_trial_balance"&&we(),D("info",r.message),b()}catch(s){if(V(s))return;D("error",s instanceof Error?s.message:"Gagal menguji koneksi ERP."),b()}},async onConnectErpSandbox(a){try{const t=await j.startErpOAuth(i.companyId,i.entityId,a,"sandbox"),n=await j.completeErpOAuth(i.companyId,i.entityId,a,t.state,"sandbox-code");D("ok",n.message),await je()}catch(t){if(V(t))return;D("error",t instanceof Error?t.message:"Gagal mengaktifkan Mode Sandbox ERP."),b()}},async onDisconnectErpOAuth(a){try{await j.disconnectErpOAuth(i.companyId,i.entityId,a),D("info","Koneksi OAuth ERP telah diputuskan."),await je()}catch(t){if(V(t))return;D("error",t instanceof Error?t.message:"Gagal memutuskan koneksi OAuth ERP."),b()}}});return}if(i.activeTab==="analyst"){os(e,i,oe);return}qs(e,i,{onSelectChapter(a){i.repChapter=a,b()},onSelectNeracaView(a){i.repNeracaView=a,b()},onSelectPrintOrientation(a){i.printOrientation=a,pt(a),b()},onChangeKpiSlots:It,onSelectPublication:Kt,async onPublish(a){if(i.workspace)try{const t=await j.publish(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,run_id:a});we(),await qe(!0,!0),await Kt(t.id),D("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),b()}catch(t){if(V(t))return;D("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),b()}},onSelectTrendIdx(a){i.repTrendIdx=a,b()},onSelectWaterfallIdx(a){i.repWaterfallIdx=a,b()},onTriggerPrint(a){pt(i.printOrientation),Os(i,a)&&(Ns(i.printOrientation),window.print())},onToggleWaPanel(){i.repWaPanelOpen=!i.repWaPanelOpen,b()},onToggleWaApproved(a){i.repWaApproved=a,b()},async onNotifyWa(a,t){try{const n=await j.notifyPublicationWa(i.companyId,i.entityId,i.cycle,i.period,a,{wa_distribution_approved:i.repWaApproved,dry_run:t});i.repWaPreview=n,D(n.mode==="blocked"?"warn":"ok",t?"Pratinjau pesan WhatsApp bebas PII berhasil dibuat.":n.mode==="sent"?"Ringkasan laporan resmi berhasil dikirim via WhatsApp.":`Pengiriman WhatsApp tertahan (${n.gateway_status}).`),b()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal memproses notifikasi WhatsApp."),b()}},async onDownloadXlsx(a,t){try{const n=`veriFAT_${i.entityId}_${i.period}_v${t}.xlsx`;await j.downloadPublicationXlsx(i.companyId,i.entityId,i.cycle,i.period,a,n),D("ok",`Berkas Excel (${n}) berhasil diunduh.`),b()}catch(n){if(V(n))return;D("error",n instanceof Error?n.message:"Gagal mengunduh berkas Excel."),b()}},async onOpenDrilldown(a){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,b();try{i.drilldownData=await j.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,a)}catch(t){if(V(t))return;D("error",t instanceof Error?t.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,b()}},onCloseDrilldown(){i.drilldownOpen=!1,b()}})}function b(){const e=!!i.session&&ta!==i.activeTab;ta=i.session?i.activeTab:null,Pi(Oa,i,ea,Js,e)}document.addEventListener("click",e=>{if(!i.unitPopoverOpen)return;const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(i.unitPopoverOpen=!1,on(!1))});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(i.adminModal){if(i.adminModal=null,b(),Ce){const n=document.getElementById(Ce);Ce=null,n==null||n.focus()}return}if(i.adminDrawer){if(i.adminDrawer=null,b(),Ce){const n=document.getElementById(Ce);Ce=null,n==null||n.focus()}return}if(i.assistantOpen){ea.onToggleAssistant(!1);return}if(i.notifDrawerOpen){ea.onToggleNotifDrawer(!1);return}if(i.unitPopoverOpen){ea.onToggleUnitPopover(!1);return}if(i.monDrawerOpen){i.monDrawerOpen=!1,rt(i)||b(),Un();return}if(i.analystDrawerOpen){i.analystDrawerOpen=!1,ra(i,oe,!1)||b(),On();return}if(i.planCommitModalOpen){i.planCommitModalOpen=!1,b(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus();return}if(i.planDockOpen){i.planDockOpen=!1,b(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus();return}if(i.drilldownOpen){i.drilldownOpen=!1,b();return}i.mobileSheetOpen&&ea.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{In()});pt(i.printOrientation);b();Ws();
