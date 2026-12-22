var Dn=Object.defineProperty;var In=(e,a,t)=>a in e?Dn(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var Ka=(e,a,t)=>In(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))n(s);new MutationObserver(s=>{for(const o of s)if(o.type==="childList")for(const r of o.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&n(r)}).observe(document,{childList:!0,subtree:!0});function t(s){const o={};return s.integrity&&(o.integrity=s.integrity),s.referrerPolicy&&(o.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?o.credentials="include":s.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function n(s){if(s.ep)return;s.ep=!0;const o=t(s);fetch(s.href,o)}})();class Fe extends Error{constructor(t,n){super(n);Ka(this,"status");Ka(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const Ft="/api/v1";let ra=null;const da=new Map,Oa=new Set;function ia(e){ra=e,e||da.clear()}function Mn(e){const a=da.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return da.set(e,t),t}function Fn(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===429?"Permintaan sebelumnya masih diproses. Mohon tunggu hingga selesai.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function q(e,a={}){const{method:t="GET",body:n,auth:s=!0,idempotencySlot:o,lockKey:r}=a;if(r){if(Oa.has(r))throw new Fe(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");Oa.add(r)}try{const d={Accept:"application/json"};n!==void 0&&(d["Content-Type"]="application/json"),s&&ra&&(d.Authorization=`Bearer ${ra}`),o&&(d["Idempotency-Key"]=Mn(o));let c;try{c=await fetch(`${Ft}${e}`,{method:t,headers:d,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Fe(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let u=null;try{u=await c.json()}catch{u=null}if(!c.ok){const p=u&&typeof u=="object"&&"detail"in u&&typeof u.detail=="string"?u.detail:Fn(c.status);throw o&&c.status!==503&&c.status<500&&da.delete(o),new Fe(c.status,p)}return o&&da.delete(o),u}finally{r&&Oa.delete(r)}}function Se(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}const O={async login(e){const a=await q("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return ia(a.access_token),a},async logout(){try{return await q("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{ia(null)}},getSession(){return q("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const s=n.toString()?`?${n.toString()}`:"";return q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${s}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const s=n.toString()?`?${n.toString()}`:"";return q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${s}`)},getWorkspace(e,a,t,n){return q(Se(e,a,t,n))},saveDraft(e,a,t,n,s){return q(`${Se(e,a,t,n)}/draft`,{method:"PUT",body:s,lockKey:"work:draft"})},approveCorrections(e,a,t,n,s){const o=`approve:${e}:${a}:${t}:${n}:${s.expected_revision}`;return q(`${Se(e,a,t,n)}/approve`,{method:"POST",body:s,idempotencySlot:o,lockKey:"work:approve"})},simulate(e,a,t,n,s){return q(`${Se(e,a,t,n)}/simulate`,{method:"POST",body:s,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,s){const o=s?{section:s}:{};return q(`${Se(e,a,t,n)}/analyze-findings`,{method:"POST",body:o,lockKey:s?`work:analyze:${s}`:"work:analyze:all"})},runChecks(e,a,t,n,s){const o=`run:${e}:${a}:${t}:${n}:${s.expected_revision}:${s.pdf}`;return q(`${Se(e,a,t,n)}/runs`,{method:"POST",body:s,idempotencySlot:o,lockKey:"work:run"})},publish(e,a,t,n,s){const o=`publish:${e}:${a}:${t}:${n}:${s.run_id}`;return q(`${Se(e,a,t,n)}/publish`,{method:"POST",body:s,idempotencySlot:o,lockKey:"work:publish"})},getPublication(e,a,t,n,s){return q(`${Se(e,a,t,n)}/publications/${encodeURIComponent(s)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const s=n.toString()?`?${n.toString()}`:"";return q(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},savePlanningScenario(e,a,t,n){return q(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return q(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const s=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return q(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:s,lockKey:`planning:commit:${t}`})},getSources(e,a){return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const s=`sources:commit:${e}:${a}:${t}`;return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:s,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})},syncLiveSource(e,a,t){return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/live-sync`,{method:"POST",body:t??{},lockKey:"sources:live-sync"})},getMonitoringInvoiceDrafts(e,a,t="all"){const n=t==="all"?"":`?status=${encodeURIComponent(t)}`;return q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts${n}`)},decideMonitoringInvoiceDraft(e,a,t,n){return q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts/${encodeURIComponent(t)}/decision`,{method:"POST",body:{action:n.action,note:n.note??""},lockKey:`mon:draft:${t}`})},notifyPublicationWa(e,a,t,n,s,o){return q(`${Se(e,a,t,n)}/publications/${encodeURIComponent(s)}/notify-wa`,{method:"POST",body:o,lockKey:`pub:wa:${s}`})},getDemoStatus(){return q("/auth/demo-status",{auth:!1})},getOnboardingStatus(){return q("/onboarding/status",{auth:!1})},async bootstrapOnboarding(e){const a=await q("/onboarding/bootstrap",{method:"POST",body:e,auth:!1,lockKey:"onboarding:bootstrap"});return ia(a.access_token),a},async demoLogin(e){const a=await q("/auth/demo-login",{method:"POST",body:{role:e},auth:!1,lockKey:"auth:demo-login"});return ia(a.access_token),a},getAdminUsers(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status),e!=null&&e.entity_id&&e.entity_id!=="all"&&a.set("entity_id",e.entity_id);const t=a.toString()?`?${a.toString()}`:"";return q(`/admin/users${t}`)},deleteAdminUser(e){return q(`/admin/users/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-user:${e}`})},createAdminUser(e){return q("/admin/users",{method:"POST",body:e,lockKey:"admin:create-user"})},updateAdminUser(e,a){return q(`/admin/users/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-user:${e}`})},bindAdminUserWhatsapp(e,a){return q(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"PUT",body:a,lockKey:`admin:wa-bind:${e}`})},updateAdminUserWhatsappPreferences(e,a){return q(`/admin/users/${encodeURIComponent(e)}/whatsapp-preferences`,{method:"PATCH",body:a,lockKey:`admin:wa-prefs:${e}`})},unbindAdminUserWhatsapp(e){return q(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"DELETE",lockKey:`admin:wa-unbind:${e}`})},testAdminUserWhatsapp(e,a){return q(`/admin/users/${encodeURIComponent(e)}/whatsapp-test`,{method:"POST",body:a?{note:a}:{},lockKey:`admin:wa-test:${e}`})},getAdminEntities(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.level&&e.level!=="all"&&a.set("level",e.level),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status);const t=a.toString()?`?${a.toString()}`:"";return q(`/admin/entities${t}`)},updateAdminEntity(e,a){return q(`/admin/entities/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-entity:${e}`})},deleteAdminEntity(e){return q(`/admin/entities/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-entity:${e}`})},upsertAdminEntity(e){return q("/admin/entities",{method:"POST",body:e,lockKey:`admin:entity:${e.entity_id}`})},startErpOAuth(e,a,t,n){return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/start`,{method:"POST",body:{mode:n},lockKey:`oauth:start:${t}`})},completeErpOAuth(e,a,t,n,s="sandbox-code"){return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/complete`,{method:"POST",body:{state:n,code:s},lockKey:`oauth:complete:${t}`})},disconnectErpOAuth(e,a,t){return q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}`,{method:"DELETE",lockKey:`oauth:del:${t}`})},getMonitoringAr(e,a,t=""){const n=t?`?search=${encodeURIComponent(t)}`:"";return q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/ar${n}`)},importBankStatements(e,a,t){return q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-statements/import`,{method:"POST",body:t,lockKey:"mon:bank-import"})},getBankRecon(e,a){return q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon`)},confirmBankMatch(e,a,t){return q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon/match`,{method:"POST",body:t,lockKey:`mon:bank-match:${t.statement_line_id}`})},getAccountDrilldown(e,a,t,n,s){return q(`${Se(e,a,t,n)}/drilldown?account_key=${encodeURIComponent(s)}`)},getCloseChecklist(e,a,t,n){return q(`${Se(e,a,t,n)}/close-checklist`)},updateCloseChecklistStep(e,a,t,n,s,o,r){return q(`${Se(e,a,t,n)}/close-checklist/${encodeURIComponent(s)}/${encodeURIComponent(o)}`,{method:"PUT",body:{status:r.status,note:r.note??""},lockKey:`close:${s}:${o}`})},async downloadPublicationXlsx(e,a,t,n,s,o){const r={};ra&&(r.Authorization=`Bearer ${ra}`);const d=await fetch(`${Ft}${Se(e,a,t,n)}/publications/${encodeURIComponent(s)}/export.xlsx`,{headers:r});if(!d.ok)throw new Fe(d.status,"Gagal mengunduh berkas Excel laporan resmi.");const c=await d.blob(),u=URL.createObjectURL(c),p=document.createElement("a");p.href=u,p.download=o,document.body.appendChild(p),p.click(),p.remove(),URL.revokeObjectURL(u)},getNotifications(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.category&&n.set("category",t.category);const s=n.toString()?`?${n.toString()}`:"";return q(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},actOnNotification(e,a,t,n){return q(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,{method:"PATCH",body:n,lockKey:`notif:act:${t}`})},getAlertRules(e,a){return q(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateAlertRules(e,a,t){return q(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"PUT",body:t,lockKey:"alerts:rules:put"})},resetAlertRules(e,a){return q(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"DELETE",lockKey:`alerts:rules:reset:${a}`})},cloneAlertRules(e,a,t){return q(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}/clone`,{method:"POST",body:{target_entity_ids:t},lockKey:`alerts:rules:clone:${a}`})},evaluateAlerts(e,a,t){return q(`/alerts/evaluate/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"POST",body:t??{},lockKey:"alerts:evaluate"})},bindWhatsapp(e){return q("/auth/me/whatsapp-binding",{method:"PUT",body:e,lockKey:"auth:wa-bind"})},unbindWhatsapp(){return q("/auth/me/whatsapp-binding",{method:"DELETE",lockKey:"auth:wa-unbind"})},getContextSummary(e,a,t,n,s){const o=s?`?section_key=${encodeURIComponent(s)}`:"";return q(`${Se(e,a,t,n)}/context-summary${o}`)},getAdminLlmConfig(){return q("/admin/llm-config")},updateAdminLlmConfig(e){return q("/admin/llm-config",{method:"PUT",body:e,lockKey:"admin:llm-save"})},testAdminLlmConfig(e){return q("/admin/llm-config/test",{method:"POST",body:e??{},lockKey:"admin:llm-test"})},getAdminScheduler(){return q("/admin/scheduler")},updateAdminScheduler(e){return q("/admin/scheduler",{method:"PUT",body:e,lockKey:"admin:scheduler:put"})},runAdminSchedulerNow(e){return q("/admin/scheduler/run-now",{method:"POST",body:e,lockKey:`admin:scheduler:run:${e.job_type}`})},getAdminBotStatus(){return q("/admin/bot-status")},getAdminLlmProfiles(){return q("/admin/llm-profiles")},createAdminLlmProfile(e){return q("/admin/llm-profiles",{method:"POST",body:e,lockKey:"admin:llm-profile:create"})},updateAdminLlmProfile(e,a){return q(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:llm-profile:upd:${e}`})},deleteAdminLlmProfile(e){return q(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:llm-profile:del:${e}`})},testAdminLlmProfile(e){return q(`/admin/llm-profiles/${encodeURIComponent(e)}/test`,{method:"POST",body:{},lockKey:`admin:llm-profile:test:${e}`})},resetAdminLlmProfilesDeterministic(){return q("/admin/llm-profiles/reset-deterministic",{method:"POST",body:{},lockKey:"admin:llm-profile:reset"})},getAdminAuditLogs(e=50){return q(`/admin/audit-logs?limit=${encodeURIComponent(String(e))}`)},sendAssistantChat(e){return q("/assistant/chat",{method:"POST",body:e})},runAnomalyInvestigation(e){return q("/analysis/investigate",{method:"POST",body:e})},listAdminContext(e){const a=new URLSearchParams;e!=null&&e.category&&a.set("category",e.category),(e==null?void 0:e.include_inactive)!==void 0&&a.set("include_inactive",String(e.include_inactive));const t=a.toString();return q(`/admin/context${t?`?${t}`:""}`)},createAdminContext(e){return q("/admin/context",{method:"POST",body:e,lockKey:"admin:context:create"})},updateAdminContext(e,a){return q(`/admin/context/${encodeURIComponent(e)}`,{method:"PUT",body:a,lockKey:`admin:context:upd:${e}`})},deleteAdminContext(e){return q(`/admin/context/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:context:del:${e}`})},listAdminLlmTraces(e=50){return q(`/admin/llm-traces?limit=${encodeURIComponent(String(e))}`)},listEntityContextNotes(e,a,t){const n=new URLSearchParams;t!=null&&t.period_id&&n.set("period_id",t.period_id),(t==null?void 0:t.include_inactive)!==void 0&&n.set("include_inactive",String(t.include_inactive));const s=n.toString();return q(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes${s?`?${s}`:""}`)},createEntityContextNote(e,a,t){return q(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes`,{method:"POST",body:t,lockKey:`work:note:create:${a}`})},updateEntityContextNote(e,a,t,n){return q(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`work:note:upd:${t}`})},deleteEntityContextNote(e,a,t){return q(`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/context-notes/${encodeURIComponent(t)}`,{method:"DELETE",lockKey:`work:note:del:${t}`})}},jn=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],jt=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function l(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function M(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function Ma(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,s]=String(t).split("."),o=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!s||/^0+$/.test(s)?o:`${o},${s.replace(/0+$/,"")}`}function N(e,a=!1){const t=M(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${Ma(Math.abs(t),2)}`}function aa(e,a=!1,t="%"){const n=M(e);if(n===null)return"n.a.";const s=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${s}`:`${n<0?"-":a?"+":""}${Ma(Math.abs(n),2)}${s}`}function ie(e,a=!1,t="%"){return aa(e,a,t==="poin persentase"?"pp":t)}const ht=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function je(e){return e?typeof e=="string"?!ht.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!ht.has(e.key):!0}function Qa(e,a=!1){const t=M(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${Ma(Math.abs(t),1)} hari`}function re(e,a,t=!1){const n=M(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?N(n,t):a==="%"||a==="poin persentase"?aa(n,t,a):a==="hari"?Qa(n,t):`${n<0?"-":t&&n>0?"+":""}${Ma(Math.abs(n),2)}`}function ce(e,a,t=!0){const n=M(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function Ut(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2])-1;return`${a?jt[s]:jn[s]} ${n}`}const Un={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function Ge(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2]);if(a==="monthly")return Ut(e);if(a==="quarterly"){const o=Math.ceil(s/3);return`Q${o} ${n} (${Un[o]})`}return`FY ${n} (Jan s.d. Des ${n})`}function Kt(e,a){const t=Array.from(new Set(e)).filter(s=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(s)).sort((s,o)=>o.localeCompare(s));return a==="monthly"?t.map(s=>({value:s,label:Ut(s)})):a==="quarterly"?t.filter(o=>{const r=Number(o.slice(5,7));return r===3||r===6||r===9||r===12}).map(o=>({value:o,label:Ge(o,"quarterly")})):t.filter(s=>s.endsWith("-12")).map(s=>({value:s,label:Ge(s,"annual")}))}function Ot(e,a,t){const n=Kt(t,a);if(n.length===0||n.some(o=>o.value===e))return e;const s=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(s){const o=s[1],r=Number(s[2]);if(a==="quarterly"){const d=String(Math.ceil(r/3)*3).padStart(2,"0"),c=`${o}-${d}`;if(n.some(u=>u.value===c))return c}else if(a==="annual"){const d=`${o}-12`;if(n.some(c=>c.value===d))return d}}return n[0].value}function Ze(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function be(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${jt[t]} ${a[1]}`}function kt(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const et="verifat_kpi_slots_v1",Kn='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',On='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function qn(){try{const e=window.localStorage.getItem(et);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,s]of Object.entries(a))if(Array.isArray(s)){const o=s.filter(r=>typeof r=="string"&&r.length>0);o.length>0&&(t[n]=o)}return t}catch{return{}}}function Nn(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(et);return}window.localStorage.setItem(et,JSON.stringify(e))}catch{}}function ot(e,a,t,n,s=4){const o=new Set(t.map(u=>u.key)),r=Math.min(s,t.length),d=[],c=u=>{d.length<r&&o.has(u)&&!d.includes(u)&&d.push(u)};for(const u of e[a]??[])c(u);for(const u of n)c(u);for(const u of t)c(u.key);return d}function Hn(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const s=n[a];if(s===t)return{nextKeys:n,swappedIdx:null};const o=n.indexOf(t);return o>=0?(n[a]=t,n[o]=s,{nextKeys:n,swappedIdx:o}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function qt(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${l(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${l(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${l(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function Nt(e,a){const t=a[0];return e.map(n=>{const s=n.key===t,o=!s&&a.includes(n.key),r=s?"Aktif":o?"Tukar":"";return`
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
      `}).join("")}function Ht(e){const a=e.shortTitle??e.title;return`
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
  `}function Gt(e,a,t){const n=new Map(a.map(d=>[d.key,d])),s=t.map(d=>n.get(d)).filter(d=>!!d);if(s.length===0)return"";const[o,...r]=s;return`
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
            ${qt(o)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${Nt(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${Kn}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${On}</button>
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
                  ${Ht(d)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let ze=null;function zt(e){ze&&(ze(),ze=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(b=>[b.key,b]));let n=[...e.activeKeys],s=null,o=null,r=null;const d=a.querySelector("[data-kpi-hero-inner]"),c=a.querySelector('[data-kpi-slot="0"]'),u=a.querySelector(".kpi-hero-back"),p=a.querySelector("[data-kpi-back-grid]"),k=b=>{b&&(b.classList.remove("is-swapped"),b.offsetWidth,b.classList.add("is-swapped"),window.setTimeout(()=>b.classList.remove("is-swapped"),480))},x=b=>{!d||!c||!u||(d.classList.toggle("is-flipped",b),c.setAttribute("aria-expanded",String(b)),u.setAttribute("aria-hidden",String(!b)))},m=()=>{if(s!==null){const b=a.querySelector(`[data-kpi-slot="${s}"]`);b==null||b.setAttribute("aria-expanded","false")}s=null,o&&(o.remove(),o=null),r&&(r.remove(),r=null)},y=b=>{const g=t.get(n[0]);c&&g&&(c.innerHTML=qt(g),c.setAttribute("aria-label",`Ubah metrik utama: ${g.title}`)),p&&(p.innerHTML=Nt(e.catalog,n));for(let C=1;C<n.length;C+=1){const L=a.querySelector(`[data-kpi-slot="${C}"]`),F=t.get(n[C]);L&&F&&(L.innerHTML=Ht(F),L.setAttribute("aria-label",`Ubah metrik: ${F.shortTitle??F.title}`))}for(const C of b)k(C===0?c:a.querySelector(`[data-kpi-slot="${C}"]`))},$=(b,g,C)=>{const{nextKeys:L,swappedIdx:F}=Hn(n,b,g),I=L.some((R,K)=>R!==n[K]);n=L,I&&(e.onChangeSlots(e.scopeKey,[...n]),y(F!==null?[b,F]:[b])),C?x(!1):m()},E=b=>{const g=ot({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=g,e.onChangeSlots(e.scopeKey,null),y(g.map((C,L)=>L)),b?x(!1):m()},_=b=>{if(x(!1),s===b){m();return}m();const g=a.querySelector(`[data-kpi-slot-wrap="${b}"]`),C=a.querySelector(`[data-kpi-slot="${b}"]`);if(!g||!C)return;s=b,C.setAttribute("aria-expanded","true");const L=n[b],F=e.catalog.map(I=>{const R=I.key===L,K=!R&&n.includes(I.key),J=R?"Aktif":K?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${R?"is-active":""}"
            role="option"
            aria-selected="${R}"
            data-kpi-pop-pick="${l(I.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${l(I.shortTitle??I.title)}</span>
              ${J?`<span class="kpi-pop-tag ${R?"is-active":""}">${J}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${l(I.valueText)}</span>
          </button>
        `}).join("");r=document.createElement("div"),r.className="kpi-popover-backdrop",r.addEventListener("click",()=>m()),document.body.appendChild(r),o=document.createElement("div"),o.className="kpi-popover",o.setAttribute("role","dialog"),o.setAttribute("aria-label","Pilih variabel kartu"),o.innerHTML=`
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
    `,o.addEventListener("click",I=>{const R=I.target;if(!R)return;const K=R.closest("[data-kpi-pop-pick]");if(K!=null&&K.dataset.kpiPopPick){$(b,K.dataset.kpiPopPick,!1),C.focus();return}if(R.closest('[data-kpi-reset="pop"]')){E(!1),C.focus();return}R.closest('[data-kpi-close="pop"]')&&(m(),C.focus())}),g.appendChild(o)};c==null||c.addEventListener("click",()=>{m(),x(!0)}),c==null||c.addEventListener("keydown",b=>{(b.key==="Enter"||b.key===" ")&&(b.preventDefault(),m(),x(!0))}),u==null||u.addEventListener("click",b=>{const g=b.target;if(!g)return;const C=g.closest("[data-kpi-back-pick]");if(C!=null&&C.dataset.kpiBackPick){$(0,C.dataset.kpiBackPick,!0),c==null||c.focus();return}if(g.closest('[data-kpi-reset="hero"]')){E(!0),c==null||c.focus();return}g.closest('[data-kpi-close="hero"]')&&(x(!1),c==null||c.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(b=>{b.addEventListener("click",()=>{const g=Number(b.dataset.kpiSlot??0);g>=1&&_(g)})});const w=b=>{if(!a.isConnected){S();return}const g=b.target;if(g){if(s!==null&&o&&!o.contains(g)){const C=a.querySelector(`[data-kpi-slot-wrap="${s}"]`);C!=null&&C.contains(g)||m()}d!=null&&d.classList.contains("is-flipped")&&!d.contains(g)&&x(!1)}},h=b=>{var g;if(!a.isConnected){S();return}if(b.key==="Escape")if(s!==null){const C=s;m(),(g=a.querySelector(`[data-kpi-slot="${C}"]`))==null||g.focus()}else d!=null&&d.classList.contains("is-flipped")&&(x(!1),c==null||c.focus())},S=()=>{m(),document.removeEventListener("click",w),document.removeEventListener("keydown",h),ze===S&&(ze=null)};document.addEventListener("click",w),document.addEventListener("keydown",h),ze=S}function Wt(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,mobileSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,monInvoiceDrafts:null,monOpsTab:"ap",monArAging:null,monBankRecon:null,planMode:"forecast",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,planLiveSyncResult:null,planLiveSyncBusy:!1,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",openPeriodBasis:"prorata",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:qn(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0,repWaPanelOpen:!1,repWaApproved:!1,repWaPreview:null,demoStatus:null,onboardingStatus:null,onboardingSubmitting:!1,adminTab:"users",adminAlertsSubTab:"rules",adminLlmSubTab:"profiles",adminContextEntries:[],adminContextLoading:!1,adminContextSaving:!1,adminContextError:null,adminContextEditingId:null,adminLlmTraces:null,adminTracesLoading:!1,adminTracesError:null,adminUsers:[],adminEntities:[],adminLoading:!1,adminUserSearch:"",adminUserStatusFilter:"all",adminUserEntityFilter:"all",adminEntitySearch:"",adminEntityLevelFilter:"all",adminEntityStatusFilter:"all",adminLlmConfig:null,adminLlmProfiles:[],adminLlmChain:[],adminLlmProfilesLoading:!1,adminLlmTestingProfileId:null,adminLlmLoading:!1,adminLlmSaving:!1,adminLlmTesting:!1,adminLlmTestResult:null,adminAlertEntityId:"",adminWaSavingUserId:null,adminWaTestingUserId:null,adminUserSavingId:null,adminEditingScopeUserId:null,adminDrawer:null,adminModal:null,adminScheduler:null,adminSchedulerLoading:!1,adminSchedulerSaving:!1,adminSchedulerRunningJob:null,adminSchedulerDryRun:!0,adminBotStatus:null,adminBotStatusLoading:!1,notifDrawerOpen:!1,notifStatusFilter:"unread",notifCategoryFilter:"all",notifUnreadCount:0,notifItems:[],notifLoading:!1,notifEvaluating:!1,alertRulesCanEdit:!1,alertRulesIsCustomized:!1,alertRules:[],alertRulesLoading:!1,alertRulesSaving:!1,waBinding:null,contextSummary:null,contextSummaryLoading:!1,contextSummaryCollapsed:!1,closeChecklistCollapsed:!1,drilldownOpen:!1,drilldownLoading:!1,drilldownData:null,closeChecklist:null,investigatingAnomaly:!1,investigationResult:null,investigationError:null,entityContextNotes:[],entityNotesCollapsed:!0,entityNotesLoading:!1,entityNotesSaving:!1,entityNotesError:null,entityNoteEditingId:null,assistantOpen:!1,assistantClosing:!1,assistantSending:!1,assistantStepIndex:0,assistantHistoryByEntity:{},assistantError:null}}function Ie(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Le(e,a){var n;const t=Ie(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function Gn(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Vt(e){return["monthly","quarterly","annual"]}const zn=["Membaca laporan Decimal","Mengecek varians dan catatan unit","Memverifikasi audit angka"],Wn=[{label:"Ringkas varians BvA",text:"Ringkas varians BvA laba usaha pada periode aktif."},{label:"Cek lantai kas 14 hari",text:"Periksa status kas likuid dan batas aman kas 14 hari unit ini."},{label:"Delta beban terbesar",text:"Sebutkan pos beban dengan selisih terbesar terhadap anggaran."}],Vn={get_pnl_summary:"Ringkasan Laba Rugi",get_cash_status:"Status Kas",get_variance_drivers:"Pemicu Varians",get_entity_notes:"Catatan Unit",get_company_context:"Konteks Perusahaan",get_payables_aging:"Umur Utang",get_receivables_aging:"Umur Piutang",run_audit_check:"Audit Decimal",get_tie_outs:"Cek Rekonsiliasi"};function Yn(e){return Vn[e]??e.replace(/_/g," ")}function _t(e){return l(e).replace(/\n/g,"<br>")}function Jn(e){if(e.role==="user")return`
      <div class="assistant-msg is-user">
        <div class="assistant-bubble">${_t(e.text)}</div>
        <span class="assistant-msg-time">${l(e.timestamp)}</span>
      </div>
    `;const a=e.audit_status==="verified"?'<span class="assistant-audit-badge">Teraudit Decimal</span>':e.blocked?'<span class="assistant-blocked-badge">Dibatasi Keamanan</span>':"",t=e.graph_used==="investigation_graph"&&e.tools_called&&e.tools_called.length>0?`<div class="assistant-tools-row" aria-label="Alat penelusuran yang dipanggil">${e.tools_called.map(o=>`<span class="assistant-tool-chip">${l(Yn(o))}</span>`).join("")}</div>`:"",n=[];e.llm_mode&&n.push(`Mode: ${e.llm_mode}`),e.source_sha256&&n.push(`SHA-256: ${e.source_sha256.slice(0,8)}`),e.security_category&&n.push(`Kategori: ${e.security_category}`);const s=n.length?`<div class="assistant-msg-footnote tabular">${l(n.join(" | "))}</div>`:"";return`
    <div class="assistant-msg is-bot">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Asisten veriFAT</span>
          ${a}
        </div>
        <div class="assistant-msg-copy tabular">${_t(e.text)}</div>
        ${t}
        ${s}
      </div>
      <span class="assistant-msg-time">${l(e.timestamp)}</span>
    </div>
  `}function Xn(e){const a='<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>';return`
    <div class="assistant-msg is-bot" id="assistant-loading-card" role="status" aria-live="polite">
      <div class="assistant-bubble assistant-loading-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Memproses Jawaban</span>
        </div>
        <div class="assistant-step-tracker">${zn.map((n,s)=>{const o=s<e,d=o?"is-done":s===e?"is-active":"",c=o?a:String(s+1);return`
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
  `}function Yt(e){var c;const a=((c=Ie(e))==null?void 0:c.entity_name)??e.entityId,t=Ge(e.period,e.cycle),n=e.assistantHistoryByEntity[e.entityId]??[],s=`
    <div class="assistant-msg is-bot assistant-welcome">
      <div class="assistant-bubble">
        <div class="assistant-bot-head">
          <span class="assistant-sender">Asisten veriFAT</span>
          <span class="assistant-context-pill">Konteks Aktif</span>
        </div>
        <p class="assistant-msg-copy">Tanyakan varians anggaran, posisi kas likuid, tagihan jatuh tempo, atau catatan konteks untuk <strong>${l(a)}</strong> pada periode <strong>${l(t)}</strong>.</p>
      </div>
    </div>
  `,o=n.map(Jn).join(""),r=e.assistantSending?Xn(e.assistantStepIndex):"",d=e.assistantError?`<div class="assistant-error-box" role="alert">${l(e.assistantError)}</div>`:"";return`${s}${o}${r}${d}`}function Zn(e){if(!e.session)return"";const a=Ie(e),t=(a==null?void 0:a.entity_name)??e.entityId,n=Ze(e.cycle),s=Ge(e.period,e.cycle),o=e.assistantOpen,r=e.assistantClosing,d=e.assistantSending,c=o?"assistant-panel is-open":r?"assistant-panel is-closing":"assistant-panel",u=d?"Jawaban sedang diproses. Pengiriman pesan berikutnya dibuka setelah selesai.":"Enter untuk kirim, Shift+Enter baris baru, Escape untuk menutup.";return`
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

        <div class="assistant-context-bar assistant-stagger-2" id="assistant-context-bar" aria-label="Konteks laporan aktif">
          <span class="assistant-ctx-chip">${l(t)}</span>
          <span class="assistant-ctx-chip">${l(n)}</span>
          <span class="assistant-ctx-chip tabular">${l(s)}</span>
        </div>

        <div
          class="assistant-messages assistant-stagger-3"
          id="assistant-messages"
          role="log"
          aria-live="polite"
          aria-label="Riwayat percakapan asisten"
        >
          ${Yt(e)}
        </div>

        <div class="assistant-quick-chips assistant-stagger-4" aria-label="Pertanyaan cepat">
          ${Wn.map(p=>`<button type="button" class="assistant-chip" data-assistant-prompt="${l(p.text)}" ${d?'disabled aria-busy="true"':""}>${l(p.label)}</button>`).join("")}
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
  `}function Ke(e){const a=document.getElementById("assistant-dock-root"),t=document.getElementById("assistant-launcher"),n=document.getElementById("assistant-panel"),s=document.getElementById("assistant-context-bar"),o=document.getElementById("assistant-messages"),r=document.getElementById("assistant-input"),d=document.getElementById("assistant-send-btn"),c=document.getElementById("assistant-composer-hint");if(!a||!t||!n||!o||!r||!d||!c)return!1;const u=e.assistantOpen,p=e.assistantClosing,k=e.assistantSending;if(t.classList.toggle("is-hidden",u),t.setAttribute("aria-expanded",String(u)),n.classList.toggle("is-open",u),n.classList.toggle("is-closing",!u&&p),n.setAttribute("aria-hidden",String(!u)),s){const x=Ie(e),m=(x==null?void 0:x.entity_name)??e.entityId,y=Ze(e.cycle),$=Ge(e.period,e.cycle);s.innerHTML=`
      <span class="assistant-ctx-chip">${l(m)}</span>
      <span class="assistant-ctx-chip">${l(y)}</span>
      <span class="assistant-ctx-chip tabular">${l($)}</span>
    `}return o.innerHTML=Yt(e),o.scrollTop=o.scrollHeight,r.disabled=k,d.disabled=k,d.textContent=k?"Memproses...":"Kirim",d.setAttribute("aria-label",k?"Memproses pertanyaan":"Kirim pertanyaan"),k?(r.setAttribute("aria-busy","true"),d.setAttribute("aria-busy","true")):(r.removeAttribute("aria-busy"),d.removeAttribute("aria-busy")),a.querySelectorAll(".assistant-chip").forEach(x=>{x.disabled=k,k?x.setAttribute("aria-busy","true"):x.removeAttribute("aria-busy")}),c.textContent=k?"Jawaban sedang diproses. Pengiriman pesan berikutnya dibuka setelah selesai.":"Enter untuk kirim, Shift+Enter baris baru, Escape untuk menutup.",c.classList.toggle("is-busy",k),!0}function Qn(e,a,t){const n=e.querySelector("#assistant-launcher"),s=e.querySelector("#btn-assistant-close"),o=e.querySelector("#assistant-form"),r=e.querySelector("#assistant-input");n==null||n.addEventListener("click",()=>{t.onToggleAssistant(!0)}),s==null||s.addEventListener("click",()=>{t.onToggleAssistant(!1)});const d=()=>{if(a.assistantSending)return;const u=(r==null?void 0:r.value.trim())??"";if(!u){r==null||r.focus();return}r&&(r.value=""),t.onSendAssistantMessage(u)};o==null||o.addEventListener("submit",u=>{u.preventDefault(),!a.assistantSending&&d()}),r==null||r.addEventListener("keydown",u=>{if(u.key==="Enter"&&!u.shiftKey){if(u.preventDefault(),a.assistantSending)return;d()}}),e.querySelectorAll(".assistant-chip").forEach(u=>{u.addEventListener("click",()=>{var k;if(a.assistantSending)return;const p=((k=u.dataset.assistantPrompt)==null?void 0:k.trim())??"";p&&t.onSendAssistantMessage(p)})});const c=e.querySelector("#assistant-messages");c&&(c.scrollTop=c.scrollHeight)}function ei(e,a=[]){return Array.from({length:e},(t,n)=>`<div class="skel skel-line" style="width:${a[n%a.length]??"100%"};"></div>`).join("")}function rt(){return`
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
  `}function Ue(e=4,a=4,t="Memuat data tabel..."){const n=Math.max(1,Math.min(12,e)),s=Math.max(2,Math.min(8,a)),o=Array.from({length:n},(r,d)=>{const c=Array.from({length:s},(u,p)=>`<div class="skel skel-line" style="width:${p===0?"78%":(d+p)%2===0?"62%":"48%"};"></div>`).join("");return`<div class="skel-table-row" style="grid-template-columns:repeat(${s}, minmax(0, 1fr));">${c}</div>`}).join("");return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(t)}</span>
      <div class="skel-table">${o}</div>
    </div>
  `}function ta(e=3,a="Memuat data..."){const t=["54%","92%","78%","86%","64%"];return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(a)}</span>
      <div class="card skel-card-pad">
        ${ei(Math.max(1,Math.min(8,e)),t)}
      </div>
    </div>
  `}function ai(e="Ringkasan"){return`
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
  `}function ti(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat arsip laporan resmi...</span>
      ${rt()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:18px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:18px; margin-bottom:12px;"></div>
        ${Ue(4,5,"Memuat baris laporan...")}
      </div>
    </div>
  `}function ni(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat paket Laporan Resmi Direksi...</span>
      <div class="skel-tabs">
        ${Array.from({length:6},(e,a)=>`<div class="skel skel-pill" style="width:${a===0?112:96}px;"></div>`).join("")}
      </div>
      ${rt()}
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
  `}function ii(){return`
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
  `}function si(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat data kas likuid dan daftar tagihan pemasok...</span>
      <div class="skel-pulse-grid">
        ${Array.from({length:4},()=>`
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:56%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:20px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
      ${rt()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:16px; margin-bottom:12px;"></div>
        ${Ue(4,5,"Memuat daftar tagihan...")}
      </div>
    </div>
  `}function li(){return`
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
  `}const dt='<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Jt(e,a){const t=e.contextSummary,n=e.contextSummaryCollapsed;if(!t&&!e.contextSummaryLoading)return"";const s=t!=null&&t.source_sha256?t.source_sha256.slice(0,8):"",o=n?`Buka Ringkasan Konteks (${a})`:`Lipat Ringkasan Konteks (${a})`;let r="";if(e.contextSummaryLoading&&!t)r=ai(a);else if(t){const c=(t.highlights??[]).slice(0,3).map(u=>{const p=M(u.delta_idr??null),k=M(u.delta_pct??null);let x='<span class="val-na">n.a.</span>';if(p!==null||k!==null){const y=ce(p!==null?p:k??0,!0,u.higher_is_better),$=[];if(p!==null){const E=p>0?"+":"";$.push(`${E}${N(u.delta_idr??null)}`)}k!==null&&$.push(`(${ie(k,!0)})`),x=`<span class="${y}">${l($.join(" "))}</span>`}return`
          <div class="ctx-summary-item">
            <div class="ctx-summary-item-top">
              <span class="ctx-summary-lbl">${l(u.label)}</span>
              <span class="badge">${l(u.comparator_basis)}</span>
            </div>
            <div class="ctx-summary-val">${l(N(u.value_idr))}</div>
            <div class="ctx-summary-vs">
              <span>${l(u.comparator_basis)}:</span>
              ${x}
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
          ${dt}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="ctx-summary-body" aria-hidden="${n}">
        <div class="collapse-panel-inner">${r}</div>
      </div>
    </section>
  `}function oi(e,a=""){const t=document.getElementById("card-context-summary"),n=document.getElementById("btn-toggle-ctx-summary"),s=document.getElementById("ctx-summary-body");if(!t||!n||!s)return!1;t.classList.toggle("is-collapsed",e),n.setAttribute("aria-expanded",String(!e)),s.setAttribute("aria-hidden",String(e));const o=e?`Buka Ringkasan Konteks${a?` (${a})`:""}`:`Lipat Ringkasan Konteks${a?` (${a})`:""}`;return n.setAttribute("aria-label",o),n.setAttribute("title",o),!0}function Xt(e,a,t){var n;(n=e.querySelector("#btn-toggle-ctx-summary"))==null||n.addEventListener("click",()=>{t.onToggleContextSummary(!a.contextSummaryCollapsed)})}const ri={ap_due:"Utang Pemasok (AP)",ar_due:"Piutang Klien (AR)",cash_floor:"Batas Aman Kas 14 Hari",cost_spike:"Lonjakan Biaya >5%",consolidation:"Selisih Eliminasi Grup",daily_digest:"Ringkasan Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan",sync_warning:"Peringatan Sinkronisasi Data"};function di(e){const a=Math.max(0,e.notifUnreadCount),t=a>99?"99+":String(a);return`
    <button
      type="button"
      class="bell-btn no-print"
      id="btn-notif-bell"
      aria-expanded="${e.notifDrawerOpen}"
      aria-haspopup="dialog"
      aria-controls="notif-drawer"
      aria-label="Kotak masuk notifikasi (${a} belum dibaca)"
      title="Kotak Masuk Notifikasi"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
      </svg>
      <span class="bell-badge ${a===0?"is-zero":""}" id="bell-badge-count">${l(t)}</span>
    </button>
  `}function $t(e){const a=document.getElementById("btn-notif-bell"),t=document.getElementById("notif-backdrop"),n=document.getElementById("notif-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function ci(e){var o;const a=!!((o=e.session)!=null&&o.is_demo),t=e.notifDrawerOpen?"is-open":"",n=[{key:"unread",label:"Belum Dibaca"},{key:"all",label:"Semua"},{key:"snoozed",label:"Ditunda"},{key:"resolved",label:"Selesai"}],s=e.notifLoading&&e.notifItems.length===0?ta(4,"Memuat daftar notifikasi..."):e.notifItems.length===0?'<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>':e.notifItems.map(r=>{const d=r.severity==="high"?'<span class="badge is-danger">Prioritas Tinggi</span>':r.severity==="medium"?'<span class="badge is-warn">Perlu Tindak Lanjut</span>':'<span class="badge is-ok">Informasi</span>',c=r.status==="unread"?"Belum Dibaca":r.status==="snoozed"?`Ditunda${r.snoozed_until?` hingga ${r.snoozed_until.slice(0,16).replace("T"," ")}`:""}`:r.status==="resolved"?"Selesai":"Sudah Dibaca",p=M(r.amount_idr??null)!==null?`<strong>${l(N(r.amount_idr??null))}</strong>`:"",k=r.due_date?`<span>Jatuh tempo: ${l(r.due_date)}</span>`:"";return`
              <article class="notif-item ${r.status==="unread"?"is-unread":""} ${r.status==="resolved"?"is-resolved":""}" data-notif-id="${l(r.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${l(ri[r.category]??r.category)}</span>
                  ${d}
                </div>
                <div class="notif-title">${l(r.title)}</div>
                <p class="notif-summary">${l(r.summary)}</p>
                ${p||k?`<div class="notif-meta">${p}${k}</div>`:""}
                <div class="subline" style="margin:0; font-size:0.74rem;">Status: ${l(c)}</div>
                <div class="notif-actions">
                  ${r.status==="unread"?`<button type="button" class="btn" data-notif-act="mark_read" data-nid="${l(r.id)}" ${a?"disabled":""}>Tandai Dibaca</button>`:""}
                  ${r.status!=="resolved"?`<button type="button" class="btn btn-primary" data-notif-act="resolve" data-nid="${l(r.id)}" ${a?"disabled":""}>Tandai Selesai</button>
                         <button type="button" class="btn btn-soft" data-notif-act="snooze" data-nid="${l(r.id)}" ${a?"disabled":""}>Tunda 24 Jam</button>`:""}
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
            ${n.map(r=>`<button type="button" role="tab" class="seg-btn" data-notif-status="${r.key}" aria-selected="${e.notifStatusFilter===r.key}">${l(r.label)}</button>`).join("")}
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
        ${s}
      </div>
    </aside>
  `}function ui(e,a,t){var n,s,o,r,d;(n=e.querySelector("#btn-notif-bell"))==null||n.addEventListener("click",c=>{c.stopPropagation(),t.onToggleNotifDrawer(!a.notifDrawerOpen)}),(s=e.querySelector("#btn-close-notif"))==null||s.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),(o=e.querySelector("#notif-backdrop"))==null||o.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),e.querySelectorAll("[data-notif-status]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.notifStatus;u&&t.onChangeNotifFilter(u,a.notifCategoryFilter)})}),(r=e.querySelector("#sel-notif-category"))==null||r.addEventListener("change",c=>{const u=c.target.value;t.onChangeNotifFilter(a.notifStatusFilter,u)}),(d=e.querySelector("#btn-eval-alerts"))==null||d.addEventListener("click",()=>{t.onEvaluateAlerts()}),e.querySelectorAll("[data-notif-act]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.nid,p=c.dataset.notifAct;!u||!p||t.onActNotification(u,p==="snooze"?{action:"snooze",snooze_hours:24}:{action:p})})})}const pi=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function Zt(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function mi(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function bi(e,a,t){var r,d,c,u,p,k;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `;const s=x=>{e.querySelectorAll("[data-wiz-panel]").forEach(m=>{m.style.display=Number(m.dataset.wizPanel)===x?"":"none"}),e.querySelectorAll("[data-wiz-pill]").forEach(m=>{const y=Number(m.dataset.wizPill);m.classList.toggle("is-active",y===x),m.classList.toggle("is-done",y<x)})},o=()=>{const x=[];return e.querySelectorAll("[data-onb-row]").forEach(m=>{const y=b=>{var g;return((g=m.querySelector(`[data-onb-f="${b}"]`))==null?void 0:g.value.trim())??""},$=y("entity_id"),E=y("entity_name");if(!$||!E)return;const _=y("entity_level")==="branch"?"branch":"unit",w=_==="branch"&&y("parent_entity_id")||null,h=y("reporting_scope")==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",S=y("wa_aliases").split(",").map(b=>b.trim().toLowerCase()).filter(Boolean);x.push({entity_id:$,entity_name:E,sector:y("sector")||"other_sector",entity_level:_,parent_entity_id:w,reporting_scope:h,min_cash_floor_days:14,wa_aliases:S,erp_branch_code:y("erp_branch_code")||null})}),x};(r=e.querySelector("#btn-onb-next-1"))==null||r.addEventListener("click",()=>{s(2)}),(d=e.querySelector("#btn-onb-back-2"))==null||d.addEventListener("click",()=>s(1)),(c=e.querySelector("#btn-onb-next-2"))==null||c.addEventListener("click",()=>{var _,w,h;const x=((_=e.querySelector("#onb-company-id"))==null?void 0:_.value.trim())??"",m=((w=e.querySelector("#onb-company-name"))==null?void 0:w.value.trim())??"",y=((h=e.querySelector("#onb-admin-user"))==null?void 0:h.value.trim())??"",$=o(),E=e.querySelector("#onb-review-summary");E&&(E.innerHTML=`
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${l(m)} (${l(x)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${l(y)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${$.length}):</strong> ${$.map(S=>`${l(S.entity_name)} [${S.entity_level==="branch"?"Cabang":"Unit"}]`).join(", ")||"Belum ada entitas"}</p>
      `),s(3)}),(u=e.querySelector("#btn-onb-back-3"))==null||u.addEventListener("click",()=>s(2)),(p=e.querySelector("#btn-onb-add-entity"))==null||p.addEventListener("click",()=>{const x=e.querySelector("#onb-entities-list"),m=x==null?void 0:x.querySelector("[data-onb-row]");if(!x||!m)return;const y=m.cloneNode(!0),$=x.querySelectorAll("[data-onb-row]").length;y.dataset.onbRow=String($),y.querySelectorAll("[data-onb-f]").forEach(E=>{E.tagName==="INPUT"&&(E.value="")}),x.appendChild(y)}),(k=e.querySelector("#onboarding-form"))==null||k.addEventListener("submit",async x=>{var h,S,b,g,C,L;x.preventDefault();const m=((h=e.querySelector("#onb-company-id"))==null?void 0:h.value.trim())??"",y=((S=e.querySelector("#onb-company-name"))==null?void 0:S.value.trim())??"",$=((b=e.querySelector("#onb-admin-user"))==null?void 0:b.value.trim())??"",E=((g=e.querySelector("#onb-admin-name"))==null?void 0:g.value.trim())??"",_=((C=e.querySelector("#onb-admin-pass"))==null?void 0:C.value)??"",w=o();await((L=t.onBootstrapOnboarding)==null?void 0:L.call(t,{company_id:m,company_name:y,currency_code:"IDR",fiscal_year_start_month:1,admin_username:$,admin_full_name:E,admin_password:_,entities:w}))})}function gi(e,a,t){var o,r,d;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `,(r=e.querySelector("#btn-demo-cfo"))==null||r.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"cfo")}),(d=e.querySelector("#btn-demo-analyst"))==null||d.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"analyst")});const s=e.querySelector("#login-form");s==null||s.addEventListener("submit",async c=>{c.preventDefault();const u=e.querySelector("#inp-username"),p=e.querySelector("#inp-password"),k=e.querySelector("#btn-login-submit"),x=(u==null?void 0:u.value.trim())??"",m=(p==null?void 0:p.value)??"";if(x.length<2||m.length<6){const y=e.querySelector(".feedback-banner");if(y)y.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const $=document.createElement("div");$.className="feedback-banner is-error",$.setAttribute("role","alert"),$.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",s.before($)}u==null||u.focus();return}k&&(k.disabled=!0,k.textContent="Memverifikasi sesi..."),await t.onLogin(x,m)})}function fi(e,a,t,n,s=!1){var R,K,J,Z,Q,X,U,H,ee,ne,j;const o=a.session;if(!o){if(a.onboardingStatus&&!a.onboardingStatus.initialized&&!((R=a.demoStatus)!=null&&R.demo_enabled)){bi(e,a,t);return}gi(e,a,t);return}const r=Ie(a),d=Vt(),c=r&&r.periods.length>0?r.periods:pi,u=Kt(c,a.cycle),p=a.activeTab==="monitoring",k=a.activeTab==="planning",x=a.activeTab==="admin",m=((K=a.workspace)==null?void 0:K.report.checks)??[],y=m.filter(T=>T.passed).length,$=p?`<span class="badge is-ok">Rentang aktif: ${l(be(a.monStartDate))} s.d. ${l(be(a.monEndDate))}</span>`:k?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:m.length>0?`<span class="badge ${(J=a.workspace)!=null&&J.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${y}/${m.length}${(Z=a.workspace)!=null&&Z.report.ready?" Cocok":""}</span>`:`<span class="badge">${l(Ze(a.cycle))}</span>`,E=T=>T.is_group||T.entity_level==="group"?"Grup":T.entity_level==="branch"?T.reporting_scope==="pnl_cash_only"?"Cabang | L/R & Kas":"Cabang":T.has_children&&(T.children_count??0)>0?`Unit | ${T.children_count} Cabang`:"Unit",_=o.scopes.map(T=>{const v=T.company_id===a.companyId&&T.entity_id===a.entityId;return`
        <button type="button" class="unit-opt${T.entity_level==="branch"?" is-branch":""}" role="menuitemradio" data-popover-scope="${l(T.company_id)}::${l(T.entity_id)}" aria-checked="${v}">
          <span class="unit-opt-name">${l(T.entity_name)}</span>
          <span class="badge ${v?"is-ok":""}">${l(E(T))}</span>
        </button>
      `}).join(""),w=u.map(T=>`<option value="${l(T.value)}" ${T.value===a.period?"selected":""}>${l(T.label)}</option>`).join(""),h=d.map(T=>`<button type="button" class="seg-btn" data-ctx-cycle="${T}" aria-pressed="${T===a.cycle}">${l(Ze(T))}</button>`).join(""),S=p||k||x?`<div class="ctx-right">${$}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${h}</div>
        </div>
        <div class="field">
          <label for="ctx-period">Periode</label>
          <select id="ctx-period">${w}</select>
        </div>
        <div class="ctx-right">${$}</div>
      </div>
    `,b=x?`Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${o.company_id}`:p?`${(r==null?void 0:r.entity_name)??a.entityId} | Rentang ${be(a.monStartDate)} s.d. ${be(a.monEndDate)}`:k?`${(r==null?void 0:r.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(r==null?void 0:r.entity_name)??a.entityId} | ${Ge(a.period,a.cycle)} | Siklus ${Ze(a.cycle)}`,g=a.feedback?`is-${a.feedback.tone}`:"",C=a.feedback?`<div class="feedback-banner ${g}" role="status" aria-live="polite" aria-atomic="true"><span>${l(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',L={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",reporting:"Laporan Resmi Direksi",admin:"Pengaturan Admin dan Entitas"},F=o.scopes.map(T=>{const v=T.company_id===a.companyId&&T.entity_id===a.entityId,B=T.entity_level==="branch";return`<button type="button" class="btn ${v?"btn-primary":""}${B?" is-branch":""}" style="width:100%; justify-content:space-between;${B?" padding-left:24px;":""}" data-sheet-scope="${l(T.company_id)}::${l(T.entity_id)}"><span>${l(T.entity_name)}</span><span>${l(E(T))}</span></button>`}).join("");e.innerHTML=`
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
            ${di(a)}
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
                  ${_}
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
            <p class="subline">${l(b)}</p>
          </div>
          ${S}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${C}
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

    ${ci(a)}
    ${Zn(a)}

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
  `,(Q=e.querySelector("#btn-unit-popover"))==null||Q.addEventListener("click",T=>{T.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(X=e.querySelector("#btn-logout"))==null||X.addEventListener("click",()=>void t.onLogout()),(U=e.querySelector("#btn-mob-logout"))==null||U.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(T=>{T.addEventListener("click",()=>{const v=T.dataset.ws;t.onSelectTab(v)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(T=>{T.addEventListener("click",()=>{const v=T.dataset.popoverScope??T.dataset.sheetScope??"",[B,G]=v.split("::");B&&G&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(B,G))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(T=>{T.addEventListener("click",()=>{const v=T.dataset.ctxCycle;v&&t.onSelectCycle(v)})}),(H=e.querySelector("#ctx-period"))==null||H.addEventListener("change",T=>{t.onSelectPeriod(T.target.value)}),(ee=e.querySelector("#btn-mob-sheet"))==null||ee.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(ne=e.querySelector("#btn-close-sheet"))==null||ne.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(j=e.querySelector("#sheet-backdrop"))==null||j.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),ui(e,a,t),Qn(e,a,t);const I=e.querySelector("#workspace-slot");I&&n(I)}const Qt=["read","edit","approve","run","publish"],en={read:"Baca",edit:"Ubah",approve:"Setuju",run:"Cek",publish:"Terbit"},an=[{value:"fnb_hospitality",label:"Kuliner & Hospitalitas"},{value:"retail_trading",label:"Ritel & Perdagangan"},{value:"services_b2b",label:"Jasa B2B"},{value:"logistics_distribution",label:"Logistik & Distribusi"},{value:"property_leasing",label:"Properti & Sewa"},{value:"manufacturing_light",label:"Manufaktur Ringan"},{value:"agriculture_processing",label:"Agribisnis & Pengolahan"},{value:"digital_commerce",label:"Niaga Digital"},{value:"healthcare_clinic",label:"Kesehatan & Klinik"},{value:"other_sector",label:"Sektor Lainnya"}],vi=new Map(an.map(e=>[e.value,e.label])),qa={primary:"Utama",fallback:"Cadangan",standby:"Siaga"},at={gemini:"Gemini (AI Studio)",ollama:"Ollama Lokal",deterministic:"Mode Deterministik"},yi=[{value:"auto",label:"Otomatis (sesuai hak akses)"},{value:"executive",label:"Direktur / Eksekutif (Ringkasan grup)"},{value:"unit_manager",label:"Manajer Unit (Unit dan cabang anak)"},{value:"branch_head",label:"Kepala Cabang (Fokus cabang)"}],hi={auto:"Otomatis",executive:"Eksekutif",unit_manager:"Manajer Unit",branch_head:"Kepala Cabang"},ct=[{key:"daily_cash",field:"digest_daily_cash",label:"Kas Harian",shortLabel:"Kas Harian"},{key:"urgent_bills",field:"digest_urgent_bills",label:"Tagihan Jatuh Tempo & AP/AR",shortLabel:"Tagihan"},{key:"weekly_cash",field:"digest_weekly_cash",label:"Ringkasan Kas Mingguan",shortLabel:"Mingguan"},{key:"monthly_report",field:"digest_monthly_report",label:"Laporan Tutup Buku Bulanan",shortLabel:"Bulanan"}],tn=[{rule_key:"ap_due_urgent",label:"Utang Pemasok Jatuh Tempo (AP)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"ar_due_urgent",label:"Piutang Klien Jatuh Tempo (AR)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"cash_floor_warning",label:"Peringatan Batas Aman Kas 14 Hari",enabled:!0,schedule_wib:"08:00",threshold_days:14,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"spend_price_spike",label:"Lonjakan Biaya Operasional",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:"5.00",channels:["web","whatsapp"]},{rule_key:"daily_digest",label:"Ringkasan Harian Kas dan Tagihan",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:null,channels:["web","whatsapp"]}],ki=[{value:1,label:"Senin"},{value:2,label:"Selasa"},{value:3,label:"Rabu"},{value:4,label:"Kamis"},{value:5,label:"Jumat"},{value:6,label:"Sabtu"},{value:7,label:"Minggu"}],St={sync:"Sinkronisasi Data",daily_alerts:"Pengingat Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan"};function _i(e){return e==="branch_head"?{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!1}:{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0}}function nn(e){if(e.wa_preferences)return e.wa_preferences;const a=e.scopes.some(n=>n.is_group_scope),t=e.scopes.length;return{recipient_role_profile:"auto",digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0,effective_mode:a||t>1?"multi":"single",effective_entity_count:t}}function sn(e){const a=e.filter(r=>(r.entity_level??"unit")!=="branch").sort((r,d)=>r.entity_id.localeCompare(d.entity_id)),t=e.filter(r=>(r.entity_level??"unit")==="branch").sort((r,d)=>r.entity_id.localeCompare(d.entity_id)),n=new Map;for(const r of t){const d=r.parent_entity_id??"",c=n.get(d)??[];c.push(r),n.set(d,c)}const s=[],o=new Set;for(const r of a){s.push({entity:r,depth:0}),o.add(r.entity_id);for(const d of n.get(r.entity_id)??[])s.push({entity:d,depth:1}),o.add(d.entity_id)}for(const r of t)o.has(r.entity_id)||s.push({entity:r,depth:1});return s}function $i(e){const a=new Map(e.map(t=>[t.rule_key,t]));return tn.map(t=>{const n=a.get(t.rule_key);return n?{...t,...n}:{...t}})}function Ra(e){if(!e)return"Belum ada";const a=new Date(e);if(Number.isNaN(a.getTime()))return e.slice(0,16);const t=n=>String(n).padStart(2,"0");return`${a.getFullYear()}-${t(a.getMonth()+1)}-${t(a.getDate())} ${t(a.getHours())}:${t(a.getMinutes())}`}function Si(e){var k,x;const a=e.adminUsers.filter(m=>m.is_active&&!m.is_demo).length,t=e.adminUsers.filter(m=>!m.is_demo).length,n=e.adminEntities.filter(m=>m.is_active).length,s=e.adminEntities.filter(m=>(m.entity_level??"unit")==="unit").length,o=e.adminEntities.filter(m=>(m.entity_level??"unit")==="branch").length,r=e.adminLlmProfiles.find(m=>m.role==="primary"),d=r?at[r.provider]:e.adminLlmConfig?at[e.adminLlmConfig.provider]:"Mode Deterministik",c=(r==null?void 0:r.model_name)??((k=e.adminLlmConfig)==null?void 0:k.model_name)??"deterministic",u=e.adminUsers.filter(m=>!!m.wa_bound&&!m.is_demo).length,p=(x=e.adminBotStatus)!=null&&x.device_connected?"Gateway terhubung":"Gateway belum aktif";return`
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
        <span class="admin-kpi-meta">${l(p)}</span>
      </div>
    </section>
  `}function xi(e,a,t){const n=new Map(t.map(o=>[o.entity_id,o]));return[{id:e,label:`Konsolidasi Grup (${e})`,isGroup:!0,depth:0},...sn(a).map(({entity:o,depth:r})=>({id:o.entity_id,label:`${r>0?"Cabang: ":""}${o.entity_name}`,isGroup:!1,depth:r}))].map(o=>{const r=n.get(o.id),d=new Set((r==null?void 0:r.permissions)??[]),c=o.depth>0?' style="padding-left:18px;"':"";return`
        <tr data-scope-row="${l(o.id)}" data-is-group="${o.isGroup?"1":"0"}">
          <td${c}>
            <strong>${l(o.label)}</strong>
            <div class="muted" style="font-size:0.71rem;">${l(o.id)}</div>
          </td>
          ${Qt.map(u=>{const p=d.has(u)?"checked":"";return`
              <td>
                <input
                  type="checkbox"
                  data-matrix-ent="${l(o.id)}"
                  data-matrix-perm="${u}"
                  data-matrix-group="${o.isGroup?"1":"0"}"
                  ${p}
                  aria-label="${l(en[u])} untuk ${l(o.label)}"
                />
              </td>
            `}).join("")}
        </tr>
      `}).join("")}function wi(e){const a=new Map;return e.querySelectorAll("input[data-matrix-ent]").forEach(t=>{if(!t.checked)return;const n=t.dataset.matrixEnt??"",s=t.dataset.matrixPerm,o=t.dataset.matrixGroup==="1";if(!n)return;const r=a.get(n)??{isGroup:o,perms:new Set};r.perms.add(s),r.perms.add("read"),a.set(n,r)}),Array.from(a.entries()).map(([t,n])=>({entity_id:t,is_group_scope:n.isGroup,permissions:Array.from(n.perms)}))}function Ei(e){const a=e.adminDrawer;if(!a)return"";let t="",n="",s="Simpan",o="admin-drawer-form";if(a.kind==="user_create"||a.kind==="user_edit"){const r=a.kind==="user_edit",d=r?e.adminUsers.find(c=>c.user_id===a.targetId)??null:null;if(r&&!d)return"";t=r?`Ubah Operator: ${d.username}`:"Tambah Operator",s=r?"Simpan Perubahan":"Tambah Operator",o="admin-user-drawer-form",n=`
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
              ${Qt.map(c=>`<th>${l(en[c])}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${xi(e.companyId,e.adminEntities,(d==null?void 0:d.scopes)??[])}
          </tbody>
        </table>
      </div>
    `}else if(a.kind==="entity_create"||a.kind==="entity_edit"){const r=a.kind==="entity_edit",d=r?e.adminEntities.find(p=>p.entity_id===a.targetId)??null:null;if(r&&!d)return"";const c=(d==null?void 0:d.entity_level)==="branch"?"branch":"unit",u=e.adminEntities.filter(p=>(p.entity_level??"unit")==="unit"&&p.entity_id!==(d==null?void 0:d.entity_id));t=r?`Ubah Entitas: ${d.entity_id}`:"Tambah Entitas",s=r?"Simpan Perubahan":"Tambah Entitas",o="admin-entity-drawer-form",n=`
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
            ${an.map(p=>`<option value="${p.value}" ${((d==null?void 0:d.sector)??"retail_trading")===p.value?"selected":""}>${l(p.label)}</option>`).join("")}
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
    `}else if(a.kind==="llm_create"||a.kind==="llm_edit"){const r=a.kind==="llm_edit",d=r?e.adminLlmProfiles.find(p=>p.profile_id===a.targetId)??null:null;if(r&&!d)return"";const c=(d==null?void 0:d.provider)??"gemini",u=!!(d!=null&&d.is_system_default);t=r?`Ubah Profil LLM: ${d.profile_name}`:"Tambah Profil LLM",s=r?"Simpan Profil":"Tambah Profil",o="admin-llm-drawer-form",n=`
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
    `}else if(a.kind==="wa_bind"){const r=e.adminUsers.find(c=>c.user_id===a.targetId)??null;if(!r)return"";const d=nn(r);t=r.wa_bound?`Ubah Tautan WhatsApp: ${r.username}`:`Tautkan WhatsApp: ${r.username}`,s=r.wa_bound?"Simpan Tautan":"Tautkan WhatsApp",o="admin-wa-drawer-form",n=`
      <div class="admin-form-field">
        <label for="adm-wa-phone">Nomor WhatsApp (Format E.164)</label>
        <input id="adm-wa-phone" name="whatsapp_e164" type="tel" autocomplete="off" ${r.wa_bound?"":"required"} placeholder="${r.wa_bound?`Tersimpan (${r.wa_masked_number}). Isi hanya jika ganti nomor.`:"+6281234567890"}" />
        <p class="admin-form-hint">Nomor dienkripsi Fernet dan hanya ditampilkan tersamarkan pada daftar penerima.</p>
      </div>
      <div class="admin-form-field">
        <label for="adm-wa-profile">Profil Peran Penerima</label>
        <select id="adm-wa-profile" name="recipient_role_profile">
          ${yi.map(c=>`<option value="${c.value}" ${d.recipient_role_profile===c.value?"selected":""}>${l(c.label)}</option>`).join("")}
        </select>
      </div>
      <div class="admin-form-field">
        <label>Pilihan Laporan Otomatis WhatsApp</label>
        ${ct.map(c=>`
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
  `}function Ai(e){const a=e.adminModal;if(!a)return"";let t="",n="Konfirmasi",s=!1,o="";switch(a.kind){case"user_deactivate":t=`Operator ${a.label} tidak dapat masuk ke veriFAT Web sampai diaktifkan kembali. Seluruh sesi aktif akan dicabut.`,n="Nonaktifkan",s=!0;break;case"user_reactivate":t=`Aktifkan kembali akun operator ${a.label} beserta cakupan akses terakhirnya?`,n="Aktifkan";break;case"user_delete":t=`Hapus permanen operator ${a.label}? Tindakan ini hanya tersedia untuk akun tanpa riwayat audit atau transaksi.`,n="Hapus Permanen",s=!0;break;case"entity_archive":t=`Entitas ${a.label} akan diarsipkan dan disembunyikan dari daftar operasional aktif. Data historis tetap terjaga.`,n="Arsipkan",s=!0;break;case"entity_reactivate":t=`Aktifkan kembali entitas ${a.label} pada registri operasional dan konsolidasi grup?`,n="Aktifkan";break;case"entity_delete":t=`Hapus permanen entitas ${a.label}? Tindakan ini akan menghapus konfigurasi disk serta baris dim_entity di DuckDB.`,n="Hapus Permanen",s=!0;break;case"llm_delete":t=`Hapus profil LLM ${a.label}? Tindakan ini tidak dapat dibatalkan.`,n="Hapus Profil",s=!0;break;case"llm_reset":t="Seluruh penyedia LLM eksternal akan dipindahkan ke status Siaga dan sistem kembali memakai Mode Deterministik.",n="Reset ke Deterministik",s=!0;break;case"alert_reset":t=`Kembalikan 5 aturan pengingat entitas ${a.label} ke pengaturan bawaan sistem?`,n="Reset ke Bawaan",s=!0;break;case"alert_clone":{const r=e.adminEntities.filter(d=>d.entity_id!==a.targetId&&d.is_active);t=`Pilih entitas sasaran yang akan menerima salinan 5 aturan pengingat dari ${a.label}.`,n="Salin Aturan",o=r.length?`<div class="admin-clone-list">${r.map(d=>`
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
  `}function Pi(e){const a=e.adminUserSearch.trim().toLowerCase(),t=e.adminUsers.filter(s=>!(e.adminUserStatusFilter==="active"&&!s.is_active||e.adminUserStatusFilter==="inactive"&&s.is_active||e.adminUserEntityFilter!=="all"&&!s.scopes.some(o=>o.entity_id===e.adminUserEntityFilter||o.entity_id==="*")||a&&!`${s.username} ${s.full_name}`.toLowerCase().includes(a))),n=e.adminLoading?Ue(5,5):t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Tidak ada operator yang sesuai filter.</td></tr>':t.map(s=>{var p;const o=s.user_id===((p=e.session)==null?void 0:p.user_id),r=!s.is_demo&&!s.has_audit_history&&!o,d=s.scopes.length?s.scopes.slice(0,3).map(k=>`<span class="admin-pill-neutral" title="${l(k.permissions.join(", "))}">${l(k.is_group_scope?"Grup":k.entity_id)}</span>`).join(" ")+(s.scopes.length>3?` <span class="muted">+${s.scopes.length-3}</span>`:""):'<span class="muted">Belum ada</span>',c=s.is_demo?'<span class="admin-pill-warn">Demo Baca-Saja</span>':s.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>',u=s.is_demo?'<span class="muted" style="font-size:0.78rem;">Terkunci sistem</span>':`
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
  `}function Ci(e){const a=e.adminEntitySearch.trim().toLowerCase(),t=e.adminEntities.filter(o=>{const r=o.entity_level??"unit";return!(e.adminEntityLevelFilter!=="all"&&r!==e.adminEntityLevelFilter||e.adminEntityStatusFilter==="active"&&!o.is_active||e.adminEntityStatusFilter==="archived"&&o.is_active||a&&!`${o.entity_id} ${o.entity_name} ${o.sector}`.toLowerCase().includes(a))}),n=sn(t),s=e.adminLoading?Ue(6,5):n.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Tidak ada entitas bisnis yang sesuai filter.</td></tr>':n.map(({entity:o,depth:r})=>{const d=(o.entity_level??"unit")==="branch"?"Cabang":"Unit Induk",c=vi.get(o.sector)??o.sector,u=!o.has_children&&!o.has_financial_data,p=o.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Arsip</span>';return`
              <tr>
                <td${r>0?' style="padding-left:24px;"':""}>
                  <strong>${l(o.entity_name)}</strong>
                  <div class="muted" style="font-size:0.76rem;">${l(o.entity_id)}${o.erp_branch_code?` | ERP: ${l(o.erp_branch_code)}`:""}</div>
                </td>
                <td><span class="admin-pill-neutral">${l(d)}</span>${o.parent_entity_id?`<div class="muted" style="font-size:0.72rem;margin-top:2px;">Induk: ${l(o.parent_entity_id)}</div>`:""}</td>
                <td>${l(c)}</td>
                <td class="tabular">${o.min_cash_floor_days} hari</td>
                <td>${p}</td>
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
  `}const Na={company_profile:"Profil Perusahaan",policy:"Kebijakan Internal",glossary:"Glosarium Istilah",business_rule:"Aturan Bisnis"};function Li(e){const a=e.adminLlmProfiles,t=e.adminLlmChain,n=t.length?t.map((o,r)=>{const d=r===0,c=o.role==="primary"?"Utama":o.role==="fallback"?"Cadangan":"Deterministik";return`${r>0?'<span class="admin-llm-chain-arrow">&gt;</span>':""}<span class="admin-llm-chain-step ${d?"is-primary":""}">${l(c)}: ${l(o.profile_name)} (${l(o.model_name)})</span>`}).join(""):'<span class="admin-llm-chain-step is-primary">Deterministik: Mode Deterministik</span>',s=e.adminLlmProfilesLoading?Ue(6,3):a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada profil LLM tersimpan.</td></tr>':a.map(o=>{const r=o.role==="primary"?`<span class="admin-pill-active">${qa[o.role]}</span>`:o.role==="fallback"?`<span class="admin-pill-warn">${qa[o.role]}</span>`:`<span class="admin-pill-neutral">${qa[o.role]}</span>`,d=o.provider==="gemini"?o.has_api_key?`<span>${l(o.api_key_masked)}</span><div class="muted" style="font-size:0.72rem;">Sumber: ${l(o.api_key_source)}</div>`:'<span class="admin-pill-err">Belum diisi</span>':o.provider==="ollama"?`<span class="muted">${l(o.base_url||"http://127.0.0.1:11434")}</span>`:'<span class="muted">Tidak diperlukan</span>',c=o.last_test_ok===!0?`<span class="admin-pill-ok">Berhasil (${o.last_test_latency_ms??0} ms)</span><div class="muted" style="font-size:0.71rem;">${l(Ra(o.last_test_at))}</div>`:o.last_test_ok===!1?`<span class="admin-pill-err">Gagal</span><div class="muted" style="font-size:0.71rem;">${l(Ra(o.last_test_at))}</div>`:'<span class="muted">Belum diuji</span>',u=!o.is_system_default&&o.role!=="primary",p=e.adminLlmTestingProfileId===o.profile_id;return`
              <tr>
                <td>
                  <strong>${l(o.profile_name)}</strong>
                  ${o.is_system_default?'<div class="muted" style="font-size:0.72rem;">Bawaan sistem</div>':""}
                </td>
                <td>
                  <div>${l(at[o.provider])}</div>
                  <div class="muted" style="font-size:0.74rem;">${l(o.model_name)}</div>
                </td>
                <td>${r}</td>
                <td>${d}</td>
                <td class="tabular">${o.max_daily_calls>0?`${o.calls_today} / ${o.max_daily_calls}`:"Tanpa batas"}</td>
                <td>${c}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" data-admin-llm-test="${l(o.profile_id)}" ${p?"disabled":""}>${p?"Menguji...":"Uji"}</button>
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
  `}function Ti(e){const a=e.adminContextEntries,t=e.adminContextEditingId?a.find(s=>s.entry_id===e.adminContextEditingId)??null:null,n=e.adminContextLoading&&a.length===0?Ue(6,3):e.adminContextError?`<tr><td colspan="6"><div class="feedback-banner is-error" role="alert"><span>${l(e.adminContextError)}</span><button class="btn" type="button" id="btn-reload-admin-context">Muat Ulang</button></div></td></tr>`:a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada entri konteks perusahaan. Tambahkan profil, kebijakan, glosarium, atau aturan bisnis melalui formulir di atas.</td></tr>':a.map(s=>`
                <tr data-admin-ctx-row="${l(s.entry_id)}">
                  <td><span class="admin-pill-active">${l(Na[s.category]??s.category)}</span></td>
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
              ${Object.keys(Na).map(s=>`<option value="${s}" ${((t==null?void 0:t.category)??"company_profile")===s?"selected":""}>${l(Na[s])}</option>`).join("")}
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
  `}function Ri(e){const a=e.adminLlmTraces;if(e.adminTracesLoading&&!a)return`<div class="admin-section-card">${ta(3,"Memuat kuota dan jejak LLM...")}</div>`;if(e.adminTracesError&&!a)return`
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
    `;const t=a.quota,n=a.summary,s=t.allowed?'<span class="admin-pill-ok">Kuota Tersedia</span>':'<span class="admin-pill-err">Batas Tercapai</span>',o=a.traces.length===0?'<tr><td colspan="9" class="muted" style="text-align:center;padding:20px;">Belum ada jejak panggilan LLM yang tercatat.</td></tr>':a.traces.slice(0,50).map(r=>`
            <tr>
              <td class="tabular" style="white-space:nowrap;">${l(Ra(r.created_at))}</td>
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
            </tr>
          `).join("");return`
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
            </tr>
          </thead>
          <tbody>${o}</tbody>
        </table>
      </div>
    </div>
  `}function Bi(e){const a=e.adminLlmSubTab,t=a==="profiles"?Li(e):a==="context"?Ti(e):Ri(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan LLM, Konteks, dan Jejak">
      <button class="admin-subtab-btn ${a==="profiles"?"is-active":""}" type="button" role="tab" aria-selected="${a==="profiles"?"true":"false"}" data-admin-llm-subtab="profiles">Profil Penyedia</button>
      <button class="admin-subtab-btn ${a==="context"?"is-active":""}" type="button" role="tab" aria-selected="${a==="context"?"true":"false"}" data-admin-llm-subtab="context">Konteks Perusahaan (Lapis 1)</button>
      <button class="admin-subtab-btn ${a==="traces"?"is-active":""}" type="button" role="tab" aria-selected="${a==="traces"?"true":"false"}" data-admin-llm-subtab="traces">Kuota & Jejak LLM</button>
    </div>
    ${t}
  `}function Di(e){var s;const a=e.adminAlertEntityId||((s=e.adminEntities[0])==null?void 0:s.entity_id)||e.entityId||e.companyId,t=$i(e.alertRules),n=e.alertRulesIsCustomized?'<span class="admin-pill-active">Kustom</span>':'<span class="admin-pill-neutral">Bawaan</span>';return`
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
      ${e.alertRulesLoading?ta(3):`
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
  `}function Ii(e){const a=e.adminUsers.filter(n=>!n.is_demo);return`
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
          <tbody>${a.length?a.map(n=>{const s=nn(n),o=ct.filter(d=>s[d.field]).map(d=>d.shortLabel).join(", "),r=e.adminWaTestingUserId===n.user_id;return`
            <tr>
              <td>
                <strong>${l(n.username)}</strong>
                <div class="muted" style="font-size:0.76rem;">${l(n.full_name)}</div>
              </td>
              <td>${n.wa_bound?`<span class="admin-pill-active">${l(n.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
              <td>${l(hi[s.recipient_role_profile])}</td>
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
  `}function Mi(e){var r;const a=e.adminBotStatus,t=(a==null?void 0:a.status)==="active"?'<span class="admin-pill-ok">Aktif</span>':(a==null?void 0:a.status)==="disconnected"?'<span class="admin-pill-warn">Perangkat Terputus</span>':`<span class="admin-pill-err">${l((a==null?void 0:a.status)??"Belum diperiksa")}</span>`,n=e.adminScheduler,s=n==null?void 0:n.settings,o=(r=n==null?void 0:n.recent_logs)!=null&&r.length?n.recent_logs.slice(0,12).map(d=>`
            <tr>
              <td class="tabular" style="white-space:nowrap;">${l(Ra(d.started_at))}</td>
              <td>${l(St[d.job_type]??d.job_type)}</td>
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
                ${e.adminSchedulerRunningJob===d?"Menjalankan...":`Jalankan ${St[d]}`}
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
                    ${ki.map(d=>`<option value="${d.value}" ${s.weekly_day_of_week===d.value?"selected":""}>${d.label}</option>`).join("")}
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
          `:ta(2)}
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
  `}function Fi(e){const a=e.adminAlertsSubTab,t=a==="rules"?Di(e):a==="wa_bindings"?Ii(e):Mi(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan Pengingat dan WhatsApp">
      <button class="admin-subtab-btn ${a==="rules"?"is-active":""}" type="button" role="tab" aria-selected="${a==="rules"?"true":"false"}" data-admin-alert-subtab="rules">Aturan Pengingat</button>
      <button class="admin-subtab-btn ${a==="wa_bindings"?"is-active":""}" type="button" role="tab" aria-selected="${a==="wa_bindings"?"true":"false"}" data-admin-alert-subtab="wa_bindings">Tautan WhatsApp</button>
      <button class="admin-subtab-btn ${a==="gateway_scheduler"?"is-active":""}" type="button" role="tab" aria-selected="${a==="gateway_scheduler"?"true":"false"}" data-admin-alert-subtab="gateway_scheduler">Gateway & Penjadwal</button>
    </div>
    ${t}
  `}function ji(e,a,t){var g,C,L,F,I,R,K,J,Z,Q,X,U,H,ee,ne,j,T;const n=a.adminTab,s=n==="users"?Pi(a):n==="entities"?Ci(a):n==="llm"?Bi(a):Fi(a);e.innerHTML=`
    <div class="admin-page">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-weight:500;">Administrasi & Tata Kelola</h2>
          <p class="admin-form-hint" style="margin-top:2px;">Kelola operator, cakupan RBAC per entitas, registri unit dan cabang, urutan penyedia LLM, pengingat, serta gateway WhatsApp.</p>
        </div>
        <button class="btn btn-sm" type="button" id="btn-reload-admin" ${a.adminLoading?"disabled":""}>${a.adminLoading?"Memuat...":"Muat Ulang"}</button>
      </div>
      ${Si(a)}
      <div class="tab-bar" role="tablist" aria-label="Bagian Administrasi" style="margin-bottom:14px;">
        <button class="tab-btn ${n==="users"?"is-active":""}" type="button" role="tab" aria-selected="${n==="users"?"true":"false"}" data-admin-tab="users">Operator & Hak Akses</button>
        <button class="tab-btn ${n==="entities"?"is-active":""}" type="button" role="tab" aria-selected="${n==="entities"?"true":"false"}" data-admin-tab="entities">Entitas Bisnis</button>
        <button class="tab-btn ${n==="llm"?"is-active":""}" type="button" role="tab" aria-selected="${n==="llm"?"true":"false"}" data-admin-tab="llm">Konfigurasi LLM</button>
        <button class="tab-btn ${n==="alerts"?"is-active":""}" type="button" role="tab" aria-selected="${n==="alerts"?"true":"false"}" data-admin-tab="alerts">Pengingat & WA</button>
      </div>
      ${s}
      ${Ei(a)}
      ${Ai(a)}
    </div>
  `,e.querySelectorAll("[data-admin-tab]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminTab;t.onSelectAdminTab(B)})}),e.querySelectorAll("[data-admin-alert-subtab]").forEach(v=>{v.addEventListener("click",()=>{t.onSelectAdminAlertsSubTab(v.dataset.adminAlertSubtab)})}),e.querySelectorAll("[data-admin-llm-subtab]").forEach(v=>{v.addEventListener("click",()=>{t.onSelectAdminLlmSubTab(v.dataset.adminLlmSubtab)})}),(g=e.querySelector("#btn-reload-admin-context"))==null||g.addEventListener("click",()=>{t.onReloadAdminContext()}),(C=e.querySelector("#btn-cancel-admin-context"))==null||C.addEventListener("click",()=>{t.onStartEditAdminContext(null)}),e.querySelectorAll("[data-admin-ctx-edit]").forEach(v=>{v.addEventListener("click",()=>{t.onStartEditAdminContext(v.dataset.adminCtxEdit??null)})}),e.querySelectorAll("[data-admin-ctx-delete]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminCtxDelete;B&&t.onDeleteAdminContext(B)})});const o=e.querySelector("#admin-context-form");o==null||o.addEventListener("submit",v=>{v.preventDefault();const B=new FormData(o),G=String(B.get("title")??"").trim(),z=String(B.get("content")??"").trim();if(!G||!z)return;const A=String(B.get("category")??"company_profile"),P=Math.max(0,Math.min(1e4,Number(B.get("sort_order")??100))),V=B.get("is_active")==="on",ae=o.dataset.editingId??"";ae?t.onUpdateAdminContext(ae,{category:A,title:G,content:z,sort_order:P,is_active:V}):t.onCreateAdminContext({category:A,title:G,content:z,sort_order:P,is_active:V})}),(L=e.querySelector("#btn-reload-admin-traces"))==null||L.addEventListener("click",()=>{t.onReloadAdminTraces()}),(F=e.querySelector("#btn-reload-admin"))==null||F.addEventListener("click",()=>void t.onReloadAdmin());const r=e.querySelector("#admin-user-search");r==null||r.addEventListener("input",()=>t.onFilterUsers({q:r.value}));const d=e.querySelector("#admin-user-status");d==null||d.addEventListener("change",()=>t.onFilterUsers({status:d.value}));const c=e.querySelector("#admin-user-entity");c==null||c.addEventListener("change",()=>t.onFilterUsers({entity_id:c.value}));const u=e.querySelector("#admin-entity-search");u==null||u.addEventListener("input",()=>t.onFilterEntities({q:u.value}));const p=e.querySelector("#admin-entity-level");p==null||p.addEventListener("change",()=>t.onFilterEntities({level:p.value}));const k=e.querySelector("#admin-entity-status");k==null||k.addEventListener("change",()=>t.onFilterEntities({status:k.value})),(I=e.querySelector("#btn-open-create-user"))==null||I.addEventListener("click",()=>t.onOpenDrawer({kind:"user_create",targetId:null},"btn-open-create-user")),e.querySelectorAll("[data-admin-user-edit]").forEach(v=>{v.addEventListener("click",()=>t.onOpenDrawer({kind:"user_edit",targetId:v.dataset.adminUserEdit??null},v.id))}),(R=e.querySelector("#btn-open-create-entity"))==null||R.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_create",targetId:null},"btn-open-create-entity")),e.querySelectorAll("[data-admin-entity-edit]").forEach(v=>{v.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_edit",targetId:v.dataset.adminEntityEdit??null},v.id))}),(K=e.querySelector("#btn-open-create-llm"))==null||K.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_create",targetId:null},"btn-open-create-llm")),e.querySelectorAll("[data-admin-llm-edit]").forEach(v=>{v.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_edit",targetId:v.dataset.adminLlmEdit??null},v.id))}),e.querySelectorAll("[data-admin-wa-open]").forEach(v=>{v.addEventListener("click",()=>t.onOpenDrawer({kind:"wa_bind",targetId:v.dataset.adminWaOpen??null},v.id))}),e.querySelectorAll("[data-admin-user-toggle]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.nextActive==="1";t.onOpenModal({kind:B?"user_reactivate":"user_deactivate",targetId:v.dataset.adminUserToggle??"",title:B?"Aktifkan Operator":"Nonaktifkan Operator",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-user-delete]").forEach(v=>{v.addEventListener("click",()=>{t.onOpenModal({kind:"user_delete",targetId:v.dataset.adminUserDelete??"",title:"Hapus Operator",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-toggle]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.nextActive==="1";t.onOpenModal({kind:B?"entity_reactivate":"entity_archive",targetId:v.dataset.adminEntityToggle??"",title:B?"Aktifkan Entitas":"Arsipkan Entitas",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-delete]").forEach(v=>{v.addEventListener("click",()=>{t.onOpenModal({kind:"entity_delete",targetId:v.dataset.adminEntityDelete??"",title:"Hapus Entitas",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-delete]").forEach(v=>{v.addEventListener("click",()=>{t.onOpenModal({kind:"llm_delete",targetId:v.dataset.adminLlmDelete??"",title:"Hapus Profil LLM",label:v.dataset.label??""})})}),(J=e.querySelector("#btn-reset-llm-deterministic"))==null||J.addEventListener("click",()=>{t.onOpenModal({kind:"llm_reset",targetId:"deterministic",title:"Reset ke Deterministik",label:"Mode Deterministik"})}),(Z=e.querySelector("#btn-open-clone-alerts"))==null||Z.addEventListener("click",v=>{const B=v.currentTarget.dataset.sourceEntity??"";t.onOpenModal({kind:"alert_clone",targetId:B,title:"Salin Aturan ke Unit Lain",label:B})}),(Q=e.querySelector("#btn-open-reset-alerts"))==null||Q.addEventListener("click",v=>{const B=v.currentTarget.dataset.targetEntity??"";t.onOpenModal({kind:"alert_reset",targetId:B,title:"Reset Aturan ke Bawaan",label:B})}),e.querySelectorAll("[data-admin-wa-unbind]").forEach(v=>{v.addEventListener("click",()=>{t.onOpenModal({kind:"wa_unbind",targetId:v.dataset.adminWaUnbind??"",title:"Cabut Tautan WhatsApp",label:v.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-test]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminLlmTest??"";B&&t.onTestLlmProfile(B)})}),e.querySelectorAll("[data-admin-wa-test]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminWaTest??"";B&&t.onTestAdminUserWa(B)})});const x=e.querySelector("#admin-side-panel-backdrop");x==null||x.addEventListener("click",v=>{v.target===x&&t.onCloseDrawer()}),(X=e.querySelector("#btn-close-admin-drawer"))==null||X.addEventListener("click",()=>t.onCloseDrawer()),(U=e.querySelector("#btn-cancel-admin-drawer"))==null||U.addEventListener("click",()=>t.onCloseDrawer());const m=e.querySelector("#admin-modal-backdrop");m==null||m.addEventListener("click",v=>{v.target===m&&t.onCloseModal()}),(H=e.querySelector("#btn-close-admin-modal"))==null||H.addEventListener("click",()=>t.onCloseModal()),(ee=e.querySelector("#btn-cancel-admin-modal"))==null||ee.addEventListener("click",()=>t.onCloseModal()),(ne=e.querySelector("#btn-confirm-admin-modal"))==null||ne.addEventListener("click",()=>{const v=a.adminModal;if(v)if(v.kind==="user_deactivate")t.onUpdateUser(v.targetId,{is_active:!1});else if(v.kind==="user_reactivate")t.onUpdateUser(v.targetId,{is_active:!0});else if(v.kind==="user_delete")t.onDeleteUser(v.targetId);else if(v.kind==="entity_archive")t.onUpdateEntity(v.targetId,{is_active:!1});else if(v.kind==="entity_reactivate")t.onUpdateEntity(v.targetId,{is_active:!0});else if(v.kind==="entity_delete")t.onDeleteEntity(v.targetId);else if(v.kind==="llm_delete")t.onDeleteLlmProfile(v.targetId);else if(v.kind==="llm_reset")t.onResetLlmDeterministic();else if(v.kind==="alert_reset")t.onResetAlertRules(v.targetId);else if(v.kind==="alert_clone"){const B=Array.from(e.querySelectorAll('input[name="clone_target"]:checked')).map(G=>G.value);B.length>0&&t.onCloneAlertRules(v.targetId,B)}else v.kind==="wa_unbind"&&t.onUnbindAdminUserWa(v.targetId)});const y=e.querySelector("#admin-user-drawer-form");y&&(y.querySelectorAll("[data-role-preset]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.rolePreset;y.querySelectorAll("input[data-matrix-ent]").forEach(G=>{const z=G.dataset.matrixGroup==="1",A=G.dataset.matrixPerm;B==="admin_group"?G.checked=!0:B==="analyst_unit"?G.checked=!z&&(A==="read"||A==="edit"||A==="run"):B==="viewer"?G.checked=A==="read":G.checked=!1})})}),y.addEventListener("submit",v=>{v.preventDefault();const B=new FormData(y),G=wi(y);if(G.length===0)return;const z=y.dataset.targetId??"",A=String(B.get("full_name")??"").trim(),P=String(B.get("password")??"");if(z){const V={full_name:A,scopes:G};P.trim()&&(V.password=P),t.onUpdateUser(z,V)}else t.onCreateUser({username:String(B.get("username")??"").trim(),full_name:A,password:P,scopes:G})}));const $=e.querySelector("#admin-entity-drawer-form");if($){const v=$.querySelector("#adm-ent-level"),B=$.querySelector("#adm-ent-parent-wrap");v==null||v.addEventListener("change",()=>{B&&(B.style.display=v.value==="branch"?"":"none")}),$.addEventListener("submit",G=>{G.preventDefault();const z=new FormData($),A=$.dataset.targetId??"",P=String(z.get("entity_level")??"unit")==="branch"?"branch":"unit",V=String(z.get("wa_aliases")??"").split(",").map(he=>he.trim()).filter(Boolean),ae=String(z.get("erp_branch_code")??"").trim(),se=String(z.get("parent_entity_id")??"").trim(),ue=Math.max(14,Number(z.get("min_cash_floor_days")??14));A?t.onUpdateEntity(A,{entity_name:String(z.get("entity_name")??"").trim(),sector:String(z.get("sector")??"other_sector"),min_cash_floor_days:ue,entity_level:P,parent_entity_id:P==="branch"&&se||null,reporting_scope:String(z.get("reporting_scope")??"full_5_fat"),wa_aliases:V,erp_branch_code:ae||null}):t.onCreateEntity({entity_id:String(z.get("entity_id")??"").trim(),entity_name:String(z.get("entity_name")??"").trim(),sector:String(z.get("sector")??"other_sector"),min_cash_floor_days:ue,entity_level:P,parent_entity_id:P==="branch"&&se||null,reporting_scope:String(z.get("reporting_scope")??"full_5_fat"),wa_aliases:V,erp_branch_code:ae||null,is_active:!0})})}const E=e.querySelector("#admin-llm-drawer-form");if(E){const v=E.querySelector("#adm-llm-provider"),B=E.querySelector("#adm-llm-url-wrap"),G=E.querySelector("#adm-llm-key-wrap"),z=E.querySelector("#adm-llm-model");v==null||v.addEventListener("change",()=>{const A=v.value;B&&(B.style.display=A==="ollama"?"":"none"),G&&(G.style.display=A==="gemini"?"":"none"),z&&!z.disabled&&(A==="ollama"?z.value="qwen2.5:7b":A==="gemini"?z.value="gemini-2.5-flash-lite":z.value="deterministic")}),E.addEventListener("submit",A=>{A.preventDefault();const P=new FormData(E),V=E.dataset.targetId??"",ae=V?a.adminLlmProfiles.find(_e=>_e.profile_id===V)??null:null,se=ae!=null&&ae.is_system_default?"deterministic":String(P.get("provider")??(ae==null?void 0:ae.provider)??"gemini"),ue=String(P.get("api_key")??"").trim(),he=P.get("clear_api_key")==="on",ke=Math.max(3,Math.min(120,Number(P.get("timeout_sec")??15))),$e=Math.max(0,Number(P.get("max_daily_calls")??250));if(V){const _e={profile_name:String(P.get("profile_name")??"").trim(),role:String(P.get("role")??"standby"),timeout_sec:ke,max_daily_calls:$e,clear_api_key:he};ae!=null&&ae.is_system_default||(_e.provider=se,_e.model_name=String(P.get("model_name")??"").trim()||void 0,_e.base_url=String(P.get("base_url")??"").trim()),ue&&(_e.api_key=ue),t.onUpdateLlmProfile(V,_e)}else t.onCreateLlmProfile({profile_name:String(P.get("profile_name")??"").trim(),provider:se,model_name:String(P.get("model_name")??"").trim()||null,base_url:String(P.get("base_url")??"").trim(),api_key:ue||null,timeout_sec:ke,max_daily_calls:$e,role:String(P.get("role")??"standby")})})}const _=e.querySelector("#admin-wa-drawer-form");if(_){const v=_.querySelector("#adm-wa-profile");v==null||v.addEventListener("change",()=>{const B=_i(v.value);for(const G of ct){const z=_.querySelector(`input[name="${G.field}"]`);z&&(z.checked=B[G.field])}}),_.addEventListener("submit",B=>{B.preventDefault();const G=_.dataset.targetId??"";if(!G)return;const z=new FormData(_),A=String(z.get("whatsapp_e164")??"").trim(),P={recipient_role_profile:String(z.get("recipient_role_profile")??"auto"),digest_daily_cash:z.get("digest_daily_cash")==="on",digest_urgent_bills:z.get("digest_urgent_bills")==="on",digest_weekly_cash:z.get("digest_weekly_cash")==="on",digest_monthly_report:z.get("digest_monthly_report")==="on"};A?t.onBindAdminUserWa(G,A,P):t.onUpdateAdminUserWaPrefs(G,P)})}const w=e.querySelector("#admin-alert-entity-select");w==null||w.addEventListener("change",()=>void t.onSelectAdminAlertEntity(w.value));const h=e.querySelector("#admin-alert-rules-form");h==null||h.addEventListener("submit",v=>{v.preventDefault();const B=h.dataset.entityId??"";if(!B)return;const G=new FormData(h),z=tn.map(A=>{const P=A.rule_key,V=[];G.get(`ch_web_${P}`)==="on"&&V.push("web"),G.get(`ch_wa_${P}`)==="on"&&V.push("whatsapp"),V.length===0&&V.push("web");const ae=G.get(`days_${P}`),se=G.get(`pct_${P}`);return{rule_key:P,enabled:G.get(`enabled_${P}`)==="on",schedule_wib:String(G.get(`schedule_${P}`)??A.schedule_wib),threshold_days:ae!==null?Math.max(0,Number(ae)):null,threshold_pct:se!==null?(M(String(se))??0).toFixed(2):null,channels:V}});t.onSaveAlertRules(B,z)}),(j=e.querySelector("#btn-reload-bot-status"))==null||j.addEventListener("click",()=>void t.onReloadBotStatus()),(T=e.querySelector("#btn-reload-scheduler"))==null||T.addEventListener("click",()=>void t.onReloadScheduler());const S=e.querySelector("#admin-sched-dry-run");S==null||S.addEventListener("change",()=>t.onToggleSchedulerDryRun(S.checked)),e.querySelectorAll("[data-admin-sched-run]").forEach(v=>{v.addEventListener("click",()=>{const B=v.dataset.adminSchedRun;t.onRunSchedulerNow(B,a.adminSchedulerDryRun)})});const b=e.querySelector("#admin-scheduler-form");b==null||b.addEventListener("submit",v=>{v.preventDefault();const B=new FormData(b);t.onSaveScheduler({enabled:B.get("enabled")==="on",send_whatsapp_live:B.get("send_whatsapp_live")==="on",sync_interval_minutes:Math.max(15,Math.min(60,Number(B.get("sync_interval_minutes")??30))),weekly_enabled:B.get("weekly_enabled")==="on",weekly_day_of_week:Math.max(1,Math.min(7,Number(B.get("weekly_day_of_week")??1))),weekly_time_wib:String(B.get("weekly_time_wib")??"08:00"),monthly_enabled:B.get("monthly_enabled")==="on",monthly_day_of_month:Math.max(1,Math.min(28,Number(B.get("monthly_day_of_month")??1))),monthly_time_wib:String(B.get("monthly_time_wib")??"08:30")})})}function ln(e){const a=e.drilldownOpen,t=e.drilldownLoading,n=e.drilldownData;let s='<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>';if(t)s=ta(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(n){const o=n.variance_bridge.map(d=>`
      <div class="kv-cell">
        <span>${l(d.label)}</span>
        <strong>${l(N(d.amount_idr))}</strong>
      </div>`).join(""),r=n.lines.map(d=>`
      <tr>
        <td style="white-space:nowrap;">${l(be(d.txn_date))}</td>
        <td>
          <strong>${l(d.doc_ref)}</strong>
          <div class="subline">${l(d.counterparty)} | ${l(d.description)}</div>
        </td>
        <td class="num">${l(N(d.amount_idr))}</td>
      </tr>`).join("");s=`
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong>Akun ${l(n.account_key)} (${l(n.group_codes.join(", "))})</strong>
        <span class="badge ${n.summary.reconciled?"is-ok":"is-danger"}">${n.summary.reconciled?"Rekonsiliasi Rp 0":`Selisih ${l(N(n.summary.reconciliation_diff_idr))}`}</span>
      </div>
      <div class="kv-mini">
        <div class="kv-cell"><span>Aktual Buku Besar</span><strong>${l(N(n.summary.ledger_actual_idr))}</strong></div>
        <div class="kv-cell"><span>Anggaran</span><strong>${l(N(n.summary.budget_idr))}</strong></div>
        <div class="kv-cell"><span>Selisih (BvA)</span><strong>${l(N(n.summary.variance_idr))}</strong></div>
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
  `}function Fa(e,a,t){var n,s;e.querySelectorAll("[data-drilldown-key]").forEach(o=>{o.addEventListener("click",r=>{r.stopPropagation();const d=o.dataset.drilldownKey;d&&a&&a(d)})}),(n=e.querySelector("#btn-close-drilldown"))==null||n.addEventListener("click",()=>t==null?void 0:t()),(s=e.querySelector("#drilldown-backdrop"))==null||s.addEventListener("click",()=>t==null?void 0:t())}function Ui(e,a,t){var $,E,_,w,h,S,b;const n=a.workspace;if(!n)return;const s=(($=a.lastRun)==null?void 0:$.report.checks)??n.report.checks??[],o=n.dependencies??[],r=((E=a.draft)==null?void 0:E.corrections)??[],d=n.adjustments??[],c=Le(a,"approve"),u=Le(a,"run"),p=((_=a.lastRun)==null?void 0:_.issues)??[],k=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(g=>g.revision===n.revision&&g.pdf===a.pdfPref&&g.ready))??null,x=s.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':s.map(g=>{const C=ce(g.diff_idr,!g.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${l(g.label)}
                  ${g.period_id?`<div class="row-sub">${l(g.entity_id??"")} | ${l(g.period_id)}</div>`:""}
                </th>
                <td class="num">${l(N(g.left_idr))}</td>
                <td class="num">${l(N(g.right_idr))}</td>
                <td class="num ${C}">${l(N(g.diff_idr))}</td>
                <td><span class="badge ${g.passed?"is-ok":"is-danger"}">${g.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),m=o.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${o.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${o.map(g=>`<li><strong>${l(g.title)}</strong> (${l(g.cycle)} | ${l(g.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",y=p.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${p.map(g=>`<li>${l(g)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${y}
    ${m}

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
          ${u?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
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
          <tbody>${x}</tbody>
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
                    ${r.map(g=>`<tr><td>${l(g.account)} (${l(g.party)})</td><td class="num">${l(N(g.source))}</td><td class="num">${l(N(g.value))}</td><td>${l(g.reason)}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>
              ${c?`<button type="button" class="btn btn-primary" id="btn-approve-corr" ${a.draftDirty||a.conflict409?"disabled":""}>Sahkan Paket Koreksi</button>`:'<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>'}`}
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
                    ${d.map(g=>`<tr><td>${l(g.account)}</td><td class="num">${l(N(g.value))}</td><td>${l(g.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(w=e.querySelector("#chk-allow-pdf"))==null||w.addEventListener("change",g=>{t.onTogglePdf(g.target.checked)}),(h=e.querySelector("#btn-approve-corr"))==null||h.addEventListener("click",()=>void t.onApproveCorrections()),(S=e.querySelector("#btn-run-checks"))==null||S.addEventListener("click",()=>void t.onRunChecks()),(b=e.querySelector("#btn-go-reporting"))==null||b.addEventListener("click",()=>t.onOpenReporting())}function Ki(e,a,t){var x,m,y,$;const n=a.workspace;if(!n)return;const s=n.report.simulation_inputs,o=(s==null?void 0:s.kind)==="portfolio",r=((x=a.draft)==null?void 0:x.simulation)??{},d=(m=s==null?void 0:s.scopes)!=null&&m.length?s.scopes:[a.period],c=String(r.scope??(s==null?void 0:s.default_scope)??d[0]),u=o?(()=>{var b;const E=s,_=String(r.talangan_idr??"0"),w=Number(r.omzet_top_pct??-5),h=Number(r.efisiensi_opex_pct??3),S=Number(r.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${E.recipient?`Penerima talangan: <strong>${l(E.recipient)}</strong> · `:""}
            ${(b=E.contributors)!=null&&b.length?`Kontributor omzet utama: <strong>${l(E.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${d.map(g=>`<option value="${l(g)}" ${g===c?"selected":""}>${l(g)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${l(_)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${w}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${h}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${S}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const E=Number(r.harga_pct??0),_=Number(r.volume_pct??0),w=Number(r.hpp_pct??0),h=Number(r.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${d.map(S=>`<option value="${l(S)}" ${S===c?"selected":""}>${l(S)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${E}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${_}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${w}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${h}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),p=a.simResult;let k='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(p){const E=(p.projection_scopes??[]).map(S=>`<th scope="col" class="num">${l(S)}</th>`).join(""),_=p.rows.some(S=>!!S.status),w=p.rows.map(S=>{const b=je(S),g=ce(S.delta,!0,b),C=ce(S.delta_pct,!0,b),L=S.delta_pct_unit??"%",F=(p.projection_scopes??[]).map((I,R)=>{var K;return`<td class="num">${l(re(((K=S.projections)==null?void 0:K[R])??null,S.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${l(S.label)}</th>
            <td class="num">${l(re(S.baseline,S.unit))}</td>
            <td class="num">${l(re(S.adjusted,S.unit))}</td>
            <td class="num ${g}">${l(re(S.delta,S.unit,!0))}</td>
            <td class="num ${C}">${l(re(S.delta_pct??null,L,!0))}</td>
            ${F}
            ${_?`<td><span class="badge ${S.status==="AMAN"?"is-ok":"is-warn"}">${l(S.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let h="";if(p.sensitivity){const S=p.sensitivity;h=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${S.volume_pct.map(b=>`<th scope="col" class="num">Vol ${b>0?`+${b}`:b}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${S.harga_pct.map((b,g)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${b>0?`+${b}`:b}%</th>
                    ${(S.net_income_idr[g]??[]).map(C=>`<td class="num">${l(N(C))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(p.portfolio_sensitivity){const S=p.portfolio_sensitivity;h=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${S.efisiensi_opex_pct.map(b=>`<th scope="col" class="num">Opex -${b}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${S.omzet_top_pct.map((b,g)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${b>0?`+${b}`:b}%</th>
                    ${(S.net_income_idr[g]??[]).map(C=>`<td class="num">${l(N(C))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}k=`
      <div class="table-scroll">
        <table aria-label="${o?"Dampak simulasi portofolio":"Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${l(p.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${E}
              ${_?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${w}</tbody>
        </table>
      </div>
      ${h}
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
      ${k}
    </article>
  `,o?(y=e.querySelector("#form-sim-portfolio"))==null||y.addEventListener("submit",E=>{var w,h,S,b,g;E.preventDefault();const _={scope:((w=e.querySelector("#sim-scope"))==null?void 0:w.value)??c,talangan_idr:(((h=e.querySelector("#sim-talangan"))==null?void 0:h.value)??"0").trim()||"0",omzet_top_pct:Number(((S=e.querySelector("#sim-omzet-top"))==null?void 0:S.value)??0),efisiensi_opex_pct:Number(((b=e.querySelector("#sim-eff-opex"))==null?void 0:b.value)??0),lantai_hari:Number(((g=e.querySelector("#sim-lantai"))==null?void 0:g.value)??14)};t.onRunSimulation(_)}):($=e.querySelector("#form-sim-unit"))==null||$.addEventListener("submit",E=>{var w,h,S,b,g;E.preventDefault();const _={scope:((w=e.querySelector("#sim-scope"))==null?void 0:w.value)??c,harga_pct:Number(((h=e.querySelector("#sim-harga"))==null?void 0:h.value)??0),volume_pct:Number(((S=e.querySelector("#sim-volume"))==null?void 0:S.value)??0),hpp_pct:Number(((b=e.querySelector("#sim-hpp"))==null?void 0:b.value)??0),opex_pct:Number(((g=e.querySelector("#sim-opex"))==null?void 0:g.value)??0)};t.onRunSimulation(_)})}const Ha={operational:"Operasional",variance:"Varians",policy:"Kebijakan Unit",event:"Kejadian Khusus"},Oi={get_pnl_summary:"Ringkasan Laba Rugi",get_cash_status:"Status Kas",get_variance_drivers:"Pemicu Varians",get_entity_notes:"Catatan Unit",get_company_context:"Konteks Perusahaan",get_payables_aging:"Umur Utang",get_receivables_aging:"Umur Piutang",run_audit_check:"Audit Decimal",get_tie_outs:"Cek Rekonsiliasi"};function on(e){if(!e.investigatingAnomaly&&!e.investigationResult&&!e.investigationError)return"";if(e.investigatingAnomaly)return`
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
          ${a.tools_called.map(r=>`<span class="badge is-accent">${l(Oi[r]??r.replace(/_/g," "))}</span>`).join("")}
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
              ${a.findings_used.map(r=>{const d=M(r.delta_idr),c=M(r.delta_pct),u=d!==null?d:c,p=u!==null?ce(u,!0,!0):"",k=d!==null?`${d>0?"+":""}${N(r.delta_idr)}`:"n.a.",x=c!==null?ie(c,!0):"n.a.";return`
                    <tr>
                      <td>
                        <strong>${l(r.label)}</strong>
                        <div class="subline" style="margin:2px 0 0; font-size:0.74rem;">${l(r.section_key.replace(/_/g," "))}</div>
                      </td>
                      <td class="num">${r.value_idr!==null?l(N(r.value_idr)):'<span class="val-na">n.a.</span>'}</td>
                      <td class="num ${d!==null?p:"val-na"}">${l(k)}</td>
                      <td class="num ${c!==null?p:"val-na"}">${l(x)}</td>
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
  `}function rn(e,a){var t,n;(t=e.querySelector("#btn-retry-investigation"))==null||t.addEventListener("click",()=>{var s;(s=a.onInvestigateAnomaly)==null||s.call(a)}),(n=e.querySelector("#btn-close-investigation"))==null||n.addEventListener("click",()=>{var s;(s=a.onCloseInvestigation)==null||s.call(a)})}function Ga(e,a){const t=document.getElementById("analyst-investigation-slot"),n=document.getElementById("btn-investigate-anomaly");return n&&(n.disabled=e.investigatingAnomaly,n.textContent=e.investigatingAnomaly?"Menelusuri...":"Telusuri Anomali"),t?(t.innerHTML=on(e),rn(t,a),!0):!1}function dn(e){var u;const a=Le(e,"edit")&&!((u=e.session)!=null&&u.is_demo),t=e.entityNotesCollapsed,n=e.entityContextNotes,s=e.entityNoteEditingId?n.find(p=>p.note_id===e.entityNoteEditingId)??null:null,o=/^\d{4}-\d{2}$/.test(e.period)?e.period:"",r=t?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit",d=a?`
      <form class="entity-note-form" id="entity-note-form" data-editing-id="${l((s==null?void 0:s.note_id)??"")}" novalidate>
        <div class="entity-note-form-grid">
          <div class="field">
            <label for="en-note-type">Jenis Catatan</label>
            <select id="en-note-type" name="note_type">
              ${Object.keys(Ha).map(p=>`<option value="${p}" ${((s==null?void 0:s.note_type)??"operational")===p?"selected":""}>${l(Ha[p])}</option>`).join("")}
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
            ${n.map(p=>`
                  <div class="entity-note-item" data-entity-note-id="${l(p.note_id)}">
                    <div class="entity-note-item-head">
                      <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                        <span class="badge is-accent">${l(Ha[p.note_type]??p.note_type)}</span>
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
          ${dt}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="entity-notes-body" aria-hidden="${t}">
        <div class="collapse-panel-inner">
          ${d}
          ${c}
        </div>
      </div>
    </article>
  `}function cn(e,a,t){var s,o,r;(s=e.querySelector("#btn-toggle-entity-notes"))==null||s.addEventListener("click",()=>{const d=!a.entityNotesCollapsed;t.onToggleEntityNotes?t.onToggleEntityNotes(d):(a.entityNotesCollapsed=d,un(d))}),(o=e.querySelector("#btn-reload-entity-notes"))==null||o.addEventListener("click",()=>{var d;(d=t.onReloadEntityNotes)==null||d.call(t)}),(r=e.querySelector("#btn-cancel-entity-note"))==null||r.addEventListener("click",()=>{var d;(d=t.onStartEditEntityNote)==null||d.call(t,null)}),e.querySelectorAll("[data-edit-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var u;const c=d.dataset.editEntityNote??null;(u=t.onStartEditEntityNote)==null||u.call(t,c)})}),e.querySelectorAll("[data-delete-entity-note]").forEach(d=>{d.addEventListener("click",()=>{var u;const c=d.dataset.deleteEntityNote;c&&((u=t.onDeleteEntityNote)==null||u.call(t,c))})});const n=e.querySelector("#entity-note-form");n==null||n.addEventListener("submit",d=>{var y,$;d.preventDefault();const c=new FormData(n),u=String(c.get("content")??"").trim();if(!u)return;const p=String(c.get("note_type")??"operational"),k=String(c.get("period_id")??"").trim(),x=k||null,m=n.dataset.editingId??"";m?(y=t.onUpdateEntityNote)==null||y.call(t,m,{note_type:p,period_id:x,content:u}):($=t.onCreateEntityNote)==null||$.call(t,{note_type:p,period_id:x,content:u,is_active:!0})})}function un(e){const a=document.getElementById("card-entity-notes"),t=document.getElementById("btn-toggle-entity-notes"),n=document.getElementById("entity-notes-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Catatan Konteks Unit":"Lipat Catatan Konteks Unit";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function Te(e,a){const t=document.getElementById("analyst-entity-notes-slot");return t?(t.innerHTML=dn(e),cn(t,e,a),!0):!1}const qi=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"}],Ni={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function ca(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(s=>s.key===e);return n!=null&&n.label?n.label:Ni[e]??e}function Hi(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function Gi(e){if(!e||!e.is_open)return"";const a=Math.min(100,Math.max(0,Math.round((Number(e.progress_ratio)||0)*100))),t=be(e.as_of);return`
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
  `}function zi(e,a,t,n,s="prorata"){const o=new Map(e.columns.map(u=>[u.key,u])),r=(u,p)=>{var k;return((k=o.get(u))==null?void 0:k.is_versus)??p},d=!!(n!=null&&n.is_open&&s==="prorata"),c=n!=null&&n.is_open?` (${n.mode})`:"";return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:r("value",!1)},{key:"prorata_budget",label:"Anggaran Pro-Rata",isVersus:!1},{key:"prorata_bva",label:"BvA Pro-Rata",isVersus:!0},{key:"prorata_bva_pct",label:"BvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"bva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:r("value",!1)},{key:"budget",label:"Anggaran",isVersus:r("budget",!1)},{key:"delta",label:"BvA",isVersus:r("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:r("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:r("value",!1)},{key:"prorata_forecast",label:"Prakiraan Pro-Rata",isVersus:!1},{key:"prorata_fva",label:"FvA Pro-Rata",isVersus:!0},{key:"prorata_fva_pct",label:"FvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"fva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:r("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:r("forecast",!1)},{key:"fva",label:"FvA",isVersus:r("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:r("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:r("value",!1)},{key:"prior",label:t,isVersus:r("prior",!1)},{key:"period_delta",label:"Delta",isVersus:r("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:r("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:r("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:r("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:r("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:r("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:r("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:r("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:r("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:r("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:r("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:r("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:r("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:r("fof_pct",!0),isPct:!0}]}function pn(e,a,t){var k,x,m;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const y=e.period_ids,$=y.map(_=>`<th scope="col" class="num">${l(_)}</th>`).join(""),E=e.rows.map(_=>{var C,L,F;const w=a.analystDrawerOpen&&_.key===a.selectedRowKey,h=!!((L=(C=n==null?void 0:n.row_notes)==null?void 0:C[e.key])!=null&&L[_.key]),S=y.map((I,R)=>{var K;return`<td class="num">${l(re(((K=_.series)==null?void 0:K[R])??null,_.unit))}</td>`}).join(""),b=((F=_.fof_series)==null?void 0:F[0])??null,g=ce(b,!0,je(_));return`
          <tr class="${w?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${l(_.key)}">
                <span class="row-btn-main">
                  <span>${l(_.label)}</span>
                  <span class="row-sub">${l(_.key)}${h?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${S}
            <td class="num ${g}">${l(re(b,_.unit,!0))}</td>
          </tr>
        `}).join("");return`
      <div class="table-scroll">
        <table aria-label="Tabel Proyeksi Kas 6 Bulan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${$}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>${E}</tbody>
        </table>
      </div>
    `}const s=(k=a.workspace)==null?void 0:k.report.period_progress,o=!!(s!=null&&s.is_open),r=zi(e,a.comparator,t,s,a.openPeriodBasis),d=e.key==="Neraca"?(m=(x=a.workspace)==null?void 0:x.report.comparison)==null?void 0:m.neraca_3p:void 0,c=e.key==="Pajak",u=e.rows.map(y=>{var b,g;const $=a.analystDrawerOpen&&y.key===a.selectedRowKey,E=!!((g=(b=n==null?void 0:n.row_notes)==null?void 0:b[e.key])!=null&&g[y.key]),_=je(y),w=y.key.endsWith("-NI")||y.key.endsWith("-GP")||y.key.endsWith("-EBITDA")||y.key==="BS-TA"||y.key==="BS-TLE"||y.key==="CF-END"||y.key==="TX-TTC"||y.key==="consolidated_revenue",h=r.map(C=>{const L=y[C.key]??null;let F=y.unit;C.isPct&&(F=(C.pctUnitKey?y[C.pctUnitKey]:void 0)??(y.unit==="%"?"poin persentase":y.unit==="hari"?"hari":"%"));const I=ce(L,C.isVersus,_),R=re(L,F,C.isVersus);return`<td class="num ${I}">${l(R)}</td>`}).join(""),S=c?`<td>${y.filing_status?`<span class="badge">${l(y.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${w?"is-total ":""}${$?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${l(y.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${l(y.label)}</span>
                  <span class="row-sub">${l(y.key)}${E?" | Ada catatan":""}${o&&y.is_provisional_accrual?'<span class="provisional-tag">Estimasi Sementara</span>':""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
              ${e.key==="Laba_Rugi"||e.key==="Arus_Kas"?`<button type="button" class="btn" style="padding:2px 8px; font-size:0.72rem; min-height:24px;" data-drilldown-key="${l(y.key)}">Telusuri</button>`:""}
            </div>
          </th>
          ${h}
          ${S}
        </tr>
      `}).join("");let p="";if(d&&d.labels.length>0){const y=Object.entries(d.rows).map(([$,E])=>`
        <tr class="${$==="GRP-1000"||$==="GRP-2000"||$==="GRP-3000"||$==="GRP-2300"||$==="BS-TA"||$==="BS-TLE"?"is-total":""}">
          <th scope="row" class="sticky-col">${l(ca($,e,d.row_labels))}</th>
          ${E.map(_=>`<td class="num ${_===null?"val-na":""}">${l(N(_))}</td>`).join("")}
        </tr>
      `).join("");p=`
      <div style="margin-top:18px;">
        <h3>Neraca</h3>
        <div class="table-scroll">
          <table aria-label="Neraca">
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Pos Neraca</th>
                ${d.labels.map($=>`<th scope="col" class="num">${l($)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>${y}</tbody>
          </table>
        </div>
      </div>
    `}return`
    <div class="table-scroll">
      <table aria-label="Tabel ${l(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${r.map(y=>`<th scope="col" class="num">${l(y.label)}</th>`).join("")}
            ${c?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>${u}</tbody>
      </table>
    </div>
    ${p}
  `}function mn(e,a){var k,x;const t=a.workspace,n=a.draft;if(!t||!n)return"";const s=Le(a,"edit"),o=e.rows.find(m=>m.key===a.selectedRowKey)??e.rows[0]??null,r=(o==null?void 0:o.key)??"",d=r?((x=(k=n.row_notes)==null?void 0:k[e.key])==null?void 0:x[r])??"":"",c=t.ledger??[],u=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,c.length-1)),p=c[u]??null;return`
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
                ${c.map((m,y)=>`<option value="${y}" ${y===u?"selected":""}>${l(m.label)} (${l(m.account)} | ${l(m.party)})</option>`).join("")}
              </select>
            </div>
            ${p?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${l(N(p.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${l(N(p.effective))}</strong></div>
                  </div>
                  ${s?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${l(p.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((m,y)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${l(m.account)}: <strong>${l(N(m.value))}</strong></span>
                    ${s?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${y}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function bn(e,a,t,n){var u,p,k,x,m;const s=a.rows.find(y=>y.key===t.selectedRowKey)??a.rows[0]??null,o=(s==null?void 0:s.key)??"",r=((u=t.workspace)==null?void 0:u.ledger)??[],d=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,r.length-1)),c=r[d]??null;(p=e.querySelector("#btn-close-analyst-drawer"))==null||p.addEventListener("click",()=>n.onCloseAnalystDrawer()),(k=e.querySelector("#inp-row-note"))==null||k.addEventListener("input",y=>{o&&n.onUpdateRowNote(a.key,o,y.target.value)}),(x=e.querySelector("#sel-ledger-row"))==null||x.addEventListener("change",y=>{n.onSelectLedgerIdx(Number(y.target.value))}),(m=e.querySelector("#form-propose-corr"))==null||m.addEventListener("submit",y=>{var w,h,S;if(y.preventDefault(),!c)return;const $=(((w=e.querySelector("#corr-val"))==null?void 0:w.value)??"").trim(),E=(((h=e.querySelector("#corr-reason"))==null?void 0:h.value)??"").trim(),_=(((S=e.querySelector("#corr-evidence"))==null?void 0:S.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test($)||!E||!_||n.onAddCorrection({account:c.account,party:c.party,source:c.source,effective:c.effective,value:$,reason:E,evidence:_})}),e.querySelectorAll("[data-del-corr]").forEach(y=>{y.addEventListener("click",()=>n.onRemoveCorrection(Number(y.dataset.delCorr??0)))})}function sa(e,a,t=!0){const n=document.getElementById("analyst-drawer"),s=document.getElementById("analyst-drawer-backdrop");if(!n||!s)return!1;const o=e.workspace,r=(o==null?void 0:o.report.sections.find(d=>d.key===e.analystSubTab))??(o==null?void 0:o.report.sections[0]);return t&&r&&(n.innerHTML=mn(r,e),bn(n,r,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),s.classList.toggle("is-open",e.analystDrawerOpen),s.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(d=>{const c=d.closest("tr");if(c){const u=e.analystDrawerOpen&&d.dataset.selectRow===e.selectedRowKey;c.classList.toggle("is-selected",u)}}),!0}function gn(e){const a=document.getElementById("card-close-checklist"),t=document.getElementById("btn-toggle-close-checklist"),n=document.getElementById("close-checklist-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function Pa(e,a){const t=document.getElementById("analyst-ctx-summary-slot"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(o=>o.key===e.analystSubTab);return s?(t.innerHTML=Jt(e,s.title),Xt(t,e,a),!0):!1}function fn(e,a){e.classList.remove(a),e.offsetWidth,e.classList.add(a)}function tt(e,a){var c,u;const t=document.getElementById("analyst-table-stage"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(p=>p.key===e.analystSubTab)??n.report.sections[0];if(!s)return!1;const o=((c=n.report.comparison)==null?void 0:c.flow_prior_label)??"Periode Lalu";document.querySelectorAll("[data-cmp]").forEach(p=>{p.setAttribute("aria-pressed",String(p.dataset.cmp===e.comparator))});const r=document.getElementById("open-period-basis-wrap");if(r){const p=!!((u=n.report.period_progress)!=null&&u.is_open)&&(e.comparator==="BvA"||e.comparator==="FvA");r.style.display=p?"":"none"}document.querySelectorAll("[data-open-basis]").forEach(p=>{p.setAttribute("aria-pressed",String(p.dataset.openBasis===e.openPeriodBasis))}),t.innerHTML=pn(s,e,o),fn(t,"is-table-swap"),t.querySelectorAll("[data-select-row]").forEach(p=>{p.addEventListener("click",()=>{const k=p.dataset.selectRow;k&&a.onSelectRow(k)})}),Fa(t,a.onOpenDrilldown,a.onCloseDrilldown);const d=document.querySelector('[data-cmp][aria-pressed="true"]');return d&&typeof d.scrollIntoView=="function"&&d.scrollIntoView({inline:"nearest",block:"nearest"}),!0}function vn(e,a,t,n=!1){var I,R,K,J,Z,Q,X;const s=a.workspace,o=a.draft;if(!s||!o)return;const r=Le(a,"edit");if(n&&fn(e,"is-tab-swap"),a.analystSubTab==="Simulasi"){Ki(e,a,t);return}if(a.analystSubTab==="Pemeriksaan"){Ui(e,a,t);return}const d={net_revenue:"Pendapatan Bersih",variable_cost:"Biaya Variabel (HPP)",fixed_operating_cost:"Beban Operasional Tetap",linear_trend:"Tren Linier",ets_damped:"Pemulusan Eksponensial",holt_winters:"Holt-Winters",moving_average:"Rata-rata Bergerak",base:"Dasar",upside:"Optimistis",downside:"Konservatif",matched:"Cocok (Rp 0)",mismatch:"Selisih",fnb_hospitality:"Kuliner & Perhotelan",retail_trading:"Perdagangan Ritel",services_b2b:"Jasa B2B",logistics_distribution:"Logistik & Distribusi",property_leasing:"Properti & Sewa",manufacturing_light:"Manufaktur Ringan",agriculture_processing:"Agribisnis & Olahan",digital_commerce:"Niaga Digital",healthcare_clinic:"Kesehatan & Klinik",other_sector:"Sektor Lainnya"};function c(U,H,ee,ne,j){if(U===null||U==="")return"n.a.";const T=d[U];if(T)return T;const v=ne[2]==="Satuan",B=v?j[2]??"":"";if(/\(Rp\)/i.test(H)||v&&B==="Rp"&&ee>=3)return N(U);if(/\(%\)|poin persentase/i.test(H))return ie(U);const A=/\(hari\)/i.test(H);if(A||v&&B==="hari"&&ee>=3){const P=M(U);if(P!==null){const V=P.toFixed(1).replace(".",",");return A?`${V} hari`:V}}if(H==="R2"){const P=M(U);if(P!==null)return P.toFixed(4).replace(".",",")}return U}if(a.analystSubTab==="Analisis_Pendukung"){const U=s.report.analyst_tables??[];if(U.length===0){e.innerHTML='<div class="state-box"><p>Belum ada tabel analisis pendukung pada periode ini.</p></div>';return}e.innerHTML=U.map(H=>`
        <article class="card">
          <div class="card-head"><h2>${l(H.title)}</h2></div>
          ${H.rows.length===0?'<p class="subline">Belum ada data untuk tabel ini.</p>':`<div class="table-scroll">
                  <table aria-label="${l(H.title)}">
                    <thead><tr>${H.columns.map((ee,ne)=>`<th scope="col" class="${ne>1?"num":""}">${l(ee)}</th>`).join("")}</tr></thead>
                    <tbody>
                      ${H.rows.map(ee=>`<tr>${ee.map((ne,j)=>{const T=c(ne,H.columns[j]??"",j,H.columns,ee),v=T==="n.a."?"val-na":"";return j===0?`<th scope="row">${l(T)}</th>`:`<td class="${j>1?"num ":""}${v}">${l(T)}</td>`}).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>`}
        </article>
      `).join("");return}const u=s.report.sections.find(U=>U.key===a.analystSubTab)??s.report.sections[0];if(!u){e.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const p=((I=s.report.comparison)==null?void 0:I.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),k=((R=s.report.comparison)==null?void 0:R.flow_prior_label)??"Periode Lalu",x=u.columns.some(U=>U.key==="fof"),m=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:p},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...x?[{key:"FoF",label:"FoF"}]:[]],y=u.key!=="Proyeksi_Kas"&&u.key!=="Ringkasan_Grup",$=Hi((K=o.findings)==null?void 0:K[u.key]),E=$.filter(U=>U.selected).length,_=u.rows.filter(U=>U.value!==null&&U.value!=="n.a.").map(U=>({key:U.key,label:`${U.label} (${re(U.value,U.unit)})`})),w=a.analyzingFindings||a.analyzingAllFindings,h=s.report.period_progress,S=!!(h!=null&&h.is_open),b=s.report.reporting_scope==="pnl_cash_only"&&(u.key==="Neraca"||u.key==="Pajak"),g=!b&&y&&S&&(a.comparator==="BvA"||a.comparator==="FvA"),C=b?`<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${s.report.parent_entity_name?` (${l(s.report.parent_entity_name)})`:""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${u.key==="Neraca"?"Neraca":"estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`:pn(u,a,k);e.innerHTML=`
    <div id="analyst-ctx-summary-slot">${Jt(a,u.title)}</div>
    ${Gi(h)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(u.title)}</h2>
          <p class="subline">${b?"Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas.":"Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${y&&!b?`<div class="analyst-cmp-controls">
                ${S?`<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${g?"":"display:none;"}">
                        <button type="button" class="seg-btn" data-open-basis="prorata" aria-pressed="${a.openPeriodBasis==="prorata"}">Pro-Rata Berjalan</button>
                        <button type="button" class="seg-btn" data-open-basis="full" aria-pressed="${a.openPeriodBasis==="full"}">Periode Penuh</button>
                      </div>`:""}
                <div class="seg-scroll-rail">
                  <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                    ${m.map(U=>`<button type="button" class="seg-btn" data-cmp="${U.key}" aria-pressed="${a.comparator===U.key}">${l(U.label)}</button>`).join("")}
                  </div>
                </div>
              </div>`:""}
      </div>
      <div id="analyst-table-stage" class="analyst-table-stage">
        ${C}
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
          <span class="badge ${E>=1&&E<=3?"is-ok":"is-warn"}">${E} dari 4 dipilih</span>
          ${r?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${w?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${w?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${$.map((U,H)=>`
          <div class="cur-card ${U.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${H}" ${U.selected?"checked":""} ${r?"":"disabled"}>
                <span>Kandidat ${H+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${H+1}" data-cand-prio="${H}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${r?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(ee=>`<option value="${ee}" ${U.priority===ee?"selected":""}>${ee}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${H}">Topik</label>
              <input id="cand-topic-${H}" type="text" maxlength="60" data-cand-field="${H}:topic" value="${l(U.topic)}" placeholder="Judul singkat temuan" ${r?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${H}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${H}" maxlength="260" data-cand-field="${H}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${r?"":"disabled"}>${l(U.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${H}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${H}" maxlength="240" data-cand-field="${H}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${r?"":"disabled"}>${l(U.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${H}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${H}" type="text" maxlength="60" data-cand-field="${H}:pic_target" value="${l(U.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${r?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${H}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${H}" data-cand-ev="${H}" ${r?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${_.map(ee=>`<option value="${l(ee.key)}" ${U.evidence===ee.key?"selected":""}>${l(ee.label)}</option>`).join("")}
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
      ${mn(u,a)}
    </aside>
  `,Xt(e,a,t),e.querySelectorAll("[data-cmp]").forEach(U=>{U.addEventListener("click",()=>t.onSelectComparator(U.dataset.cmp))}),e.querySelectorAll("[data-open-basis]").forEach(U=>{U.addEventListener("click",()=>{const H=U.dataset.openBasis;H&&(t.onSelectOpenPeriodBasis?t.onSelectOpenPeriodBasis(H):(a.openPeriodBasis=H,tt(a,t)))})}),Fa(e,t.onOpenDrilldown,t.onCloseDrilldown);const L=e.querySelector('[data-cmp][aria-pressed="true"]');L&&typeof L.scrollIntoView=="function"&&L.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-select-row]").forEach(U=>{U.addEventListener("click",()=>{const H=U.dataset.selectRow;H&&t.onSelectRow(H)})});const F=e.querySelector("#analyst-drawer");F&&bn(F,u,a,t),(J=e.querySelector("#analyst-drawer-backdrop"))==null||J.addEventListener("click",()=>t.onCloseAnalystDrawer()),(Z=e.querySelector("#inp-general-notes"))==null||Z.addEventListener("input",U=>{t.onUpdateGeneralNotes(U.target.value)}),(Q=e.querySelector("#btn-analyze-section"))==null||Q.addEventListener("click",()=>{t.onAnalyzeFindings(u.key)}),(X=e.querySelector("#btn-analyze-all"))==null||X.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),e.querySelectorAll("[data-cand-sel]").forEach(U=>{U.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(U.dataset.candSel??0),{selected:U.checked})})}),e.querySelectorAll("[data-cand-prio]").forEach(U=>{U.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(U.dataset.candPrio??0),{priority:U.value})})}),e.querySelectorAll("[data-cand-ev]").forEach(U=>{U.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(U.dataset.candEv??0),{evidence:U.value})})}),e.querySelectorAll("[data-cand-field]").forEach(U=>{U.addEventListener("input",()=>{const[H,ee]=(U.dataset.candField??"").split(":");t.onUpdateCandidate(u.key,Number(H),{[ee]:U.value})})})}function xt(e,a){const t=document.getElementById("analyst-body-slot");if(!t||!e.workspace||!e.draft)return!1;document.querySelectorAll("[data-an-sub]").forEach(o=>{const r=o.dataset.anSub===e.analystSubTab;o.setAttribute("aria-selected",String(r)),r&&typeof o.scrollIntoView=="function"&&o.scrollIntoView({inline:"nearest",block:"nearest"})});const n=e.analystSubTab!=="Simulasi"&&e.analystSubTab!=="Pemeriksaan"&&e.analystSubTab!=="Analisis_Pendukung",s=document.getElementById("btn-open-analyst-drawer");return s&&(s.style.display=n?"":"none"),vn(t,e,a,!0),!0}function Wi(e,a,t){var h,S,b,g,C,L,F;if(a.workLoading&&!a.workspace){e.innerHTML=ii();return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(h=e.querySelector("#btn-work-retry"))==null||h.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,s=a.draft;if(!n||!s){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const o=Le(a,"edit"),r=n.report.sections.some(I=>I.key==="Ringkasan_Grup"),d=!!(n.report.has_children&&!r),c=[...r?[{key:"Ringkasan_Grup",label:d?"Kontribusi Cabang":"Ringkasan Grup"}]:[],...qi,{key:"Analisis_Pendukung",label:"Analisis Pendukung"},{key:"Simulasi",label:"Simulasi What-If"},{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],u=a.analystSubTab!=="Simulasi"&&a.analystSubTab!=="Pemeriksaan"&&a.analystSubTab!=="Analisis_Pendukung",p=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${l(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",k=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',x=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${n.revision}</span>
          ${k}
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
  `,m=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map(I=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${I.key}" aria-selected="${a.analystSubTab===I.key}">${l(I.label)}</button>`).join("")}
      </div>
    </div>
  `,y=(()=>{var Z;const I=a.closeChecklist;if(!I||I.units.length===0)return"";const R=Le(a,"approve")&&!((Z=a.session)!=null&&Z.is_demo),K=a.closeChecklistCollapsed,J=K?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return`
      <article class="card close-checklist-card ${K?"is-collapsed":""}" id="card-close-checklist" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2>Daftar Periksa Tutup Buku (${l(I.period_id)})</h2>
            <p class="subline">Pantau kesiapan 4 tahap tutup buku seluruh unit sebelum konsolidasi grup.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="badge ${I.group_ready?"is-ok":"is-warn"}">${I.group_ready?"Siap Konsolidasi Grup":`Menunggu ${I.blocking_units.length} Unit`}</span>
            <button
              type="button"
              class="btn collapse-chevron-btn"
              id="btn-toggle-close-checklist"
              aria-expanded="${!K}"
              aria-controls="close-checklist-body"
              aria-label="${J}"
              title="${J}"
            >
              ${dt}
            </button>
          </div>
        </div>
        <div class="collapse-panel-wrap" id="close-checklist-body" aria-hidden="${K}">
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
                  ${I.units.map(Q=>`
                    <tr>
                      <td><strong>${l(Q.entity_name)}</strong></td>
                      ${Q.steps.map(X=>{const U=X.status==="done"?"is-ok":X.status==="blocked"?"is-danger":"is-warn",H=X.status==="done"?"Selesai":X.status==="blocked"?"Tertahan":"Menunggu";if(!X.is_auto&&R){const ee=X.status==="done"?"pending":"done";return`<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${l(Q.entity_id)}" data-close-step="${l(X.step_key)}" data-close-next="${ee}"><span class="badge ${U}" style="border:none; padding:0;">${H}</span></button></td>`}return`<td><span class="badge ${U}">${H}</span></td>`}).join("")}
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </article>
    `})();e.innerHTML=`
    ${p}
    ${y}
    ${x}
    <div id="analyst-investigation-slot">${on(a)}</div>
    ${m}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    <div id="analyst-entity-notes-slot">${dn(a)}</div>
    ${ln(a)}
  `,(S=e.querySelector("#btn-toggle-close-checklist"))==null||S.addEventListener("click",()=>{const I=!a.closeChecklistCollapsed;t.onToggleCloseChecklist?t.onToggleCloseChecklist(I):(a.closeChecklistCollapsed=I,gn(I))}),e.querySelectorAll("[data-close-ent]").forEach(I=>{I.addEventListener("click",()=>{const R=I.dataset.closeEnt,K=I.dataset.closeStep,J=I.dataset.closeNext;R&&K&&J&&t.onUpdateCloseStep&&t.onUpdateCloseStep(R,K,J)})}),(b=e.querySelector("#btn-save-draft"))==null||b.addEventListener("click",()=>void t.onSaveDraft()),(g=e.querySelector("#btn-investigate-anomaly"))==null||g.addEventListener("click",()=>{var I;a.investigatingAnomaly||(I=t.onInvestigateAnomaly)==null||I.call(t)}),(C=e.querySelector("#btn-reload-work"))==null||C.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(L=e.querySelector("#btn-reload-conflict"))==null||L.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(F=e.querySelector("#btn-open-analyst-drawer"))==null||F.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(I=>{I.addEventListener("click",()=>t.onSelectSubTab(I.dataset.anSub))});const $=e.querySelector("#analyst-investigation-slot");$&&rn($,t);const E=e.querySelector("#analyst-entity-notes-slot");E&&cn(E,a,t);const _=e.querySelector('[data-an-sub][aria-selected="true"]');_&&typeof _.scrollIntoView=="function"&&_.scrollIntoView({inline:"nearest",block:"nearest"});const w=e.querySelector("#analyst-body-slot");w&&(vn(w,a,t,!1),Fa(e,t.onOpenDrilldown,t.onCloseDrilldown))}function pa(e){return encodeURIComponent(JSON.stringify(e))}function Vi(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function Yi(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${l(e.badge)}</span>`:"",t=e.rows.map(n=>{const s=n.dot?`<span class="vf-tip-dot" style="background:${l(n.dot)};"></span>`:"",o=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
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
  `}let Pe=null,wt=!1;function Ji(){wt||(wt=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(Pe==null||Pe())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(Pe==null||Pe())}))}function ut(e){Ji(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const s=t.querySelector(".vf-crosshair"),o=Array.from(t.querySelectorAll(".vf-chart-col"));if(o.length===0)return;let r=null;const d=()=>{t.classList.remove("has-hover"),o.forEach(p=>p.classList.remove("is-hovered")),s&&s.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),r=null,Pe===d&&(Pe=null)},c=(p,k)=>{const x=a.getBoundingClientRect(),m=p.getBoundingClientRect(),y=n.offsetWidth||220,$=n.offsetHeight||110,E=8,_=m.left+m.width/2-x.left,h=_>x.width*.56?_-y-14:_+14,S=Math.max(E,Math.min(x.width-y-E,h)),b=k!==void 0?k-x.top-$*.55:m.top-x.top+6,g=Math.max(E,Math.min(Math.max(E,x.height-$-E),b));n.style.left=`${Math.round(S)}px`,n.style.top=`${Math.round(g)}px`},u=(p,k)=>{const x=Vi(p.dataset.vfTip);if(x){if(Pe&&Pe!==d&&Pe(),Pe=d,r!==p){r=p,t.classList.add("has-hover"),o.forEach(y=>y.classList.toggle("is-hovered",y===p));const m=p.dataset.cx;s&&m&&(s.setAttribute("x1",m),s.setAttribute("x2",m),s.classList.add("is-visible")),n.innerHTML=Yi(x),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}c(p,k)}};o.forEach(p=>{p.addEventListener("pointerenter",k=>{u(p,k.pointerType==="mouse"?k.clientY:void 0)}),p.addEventListener("pointermove",k=>{k.pointerType==="mouse"&&u(p,k.clientY)}),p.addEventListener("focusin",()=>{u(p)}),p.addEventListener("click",()=>{u(p)})}),t.addEventListener("pointerleave",p=>{p.pointerType==="mouse"&&d()}),a.addEventListener("focusout",p=>{const k=p.relatedTarget;(!k||!a.contains(k))&&d()})})}function Xi(e){const a=M(e.floor14dIdr)??0,t=e.mode==="monthly"?(e.monthly??[]).slice(-12).map(b=>({shortLabel:b.month_label.split(" ")[0]||b.period_id.slice(5),fullLabel:b.month_label||b.period_id,balance:M(b.closing_balance)??0,inflow:M(b.cash_in)??0,outflow:M(b.cash_out)??0,net:M(b.net_cash)??0})):e.mode==="daily"?e.daily.slice(-21).map(b=>({shortLabel:b.date.slice(5),fullLabel:be(b.date),balance:M(b.closing_balance)??0,inflow:M(b.cash_in)??0,outflow:M(b.cash_out)??0,net:M(b.net_cash)??0})):e.weekly.slice(-16).map(b=>({shortLabel:b.week_end_date.slice(5),fullLabel:`${be(b.week_start_date)} s.d. ${be(b.week_end_date)}`,balance:M(b.closing_balance)??0,inflow:M(b.cash_in)??0,outflow:M(b.cash_out)??0,net:M(b.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),s=Math.max(a*1.15,...t.map(b=>b.balance),1)*1.08,o=780,r=215,d=68,c=20,u=18,p=34,k=o-d-c,x=r-u-p,m=k/t.length,y=Math.max(10,Math.min(34,Math.floor(m*.6))),$=u+x-a/s*x;let E=`<svg class="chart-svg" viewBox="0 0 ${o} ${r}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;E+=`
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
  `;for(const b of[0,.5,1]){const g=u+x-b*x,C=Math.round(s*b/1e6);E+=`<line x1="${d}" y1="${g.toFixed(1)}" x2="${o-c}" y2="${g.toFixed(1)}" stroke="#E4E8F2"/>`,E+=`<text x="${d-8}" y="${(g+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${C} jt</text>`}E+=`<line class="vf-crosshair" x1="${d}" y1="${u}" x2="${d}" y2="${u+x}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((b,g)=>{const C=d+(g+.5)*m,L=d+g*m,F=Math.max(3,Math.max(0,b.balance)/s*x),I=u+x-F,R=g===n,K=b.balance<a,J=R?"url(#vf-cf-bar-sel)":K?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",Z=b.balance-a,Q=pa({title:b.fullLabel,badge:K?"Di Bawah Batas":"Aman",badgeTone:K?"warn":"ok",rows:[{label:"Kas Masuk",value:N(b.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:N(b.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:N(b.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:N(Z,!0),tone:Z>=0?"pos":"neg"}]});E+=`<g class="vf-chart-col" data-cf-idx="${g}" data-chart-slot="${g}" data-cx="${C.toFixed(1)}" data-vf-tip="${Q}" tabindex="0">`,E+=`<rect class="vf-hit-zone" x="${L.toFixed(1)}" y="${u}" width="${m.toFixed(1)}" height="${x}" fill="transparent"/>`,E+=`<rect class="vf-chart-bar" x="${(C-y/2).toFixed(1)}" y="${I.toFixed(1)}" width="${y}" height="${F.toFixed(1)}" rx="3.5" fill="${J}"/>`,(t.length<=14||g%2===0||g===t.length-1)&&(E+=`<text x="${C.toFixed(1)}" y="${r-10}" text-anchor="middle" font-size="10.5" font-weight="${R?"700":"500"}" fill="#1C1B29">${l(b.shortLabel)}</text>`),E+="</g>"}),a>0&&(E+=`<line x1="${d}" y1="${$.toFixed(1)}" x2="${o-c}" y2="${$.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,E+=`<text x="${o-c}" y="${Math.max(14,$-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),E+="</svg>";const _=t[n],w=_.balance-a,h=ce(w,!0),S=(e.mode==="monthly"?t:t.slice(-8)).map(b=>`<tr><td>${l(b.fullLabel)}</td><td class="num">${N(b.inflow)}</td><td class="num">${N(b.outflow)}</td><td class="num">${N(b.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${E}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(_.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${N(_.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${N(_.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${N(_.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${h}">${N(w,!0)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${S}</tbody>
        </table>
      </div>
    </details>
  `}function Ba(e,a=0,t=!1){var ne;const n=e.map((j,T)=>{const v=M(j.value),B=j.kind??(T===0||T===e.length-1?"total":"delta");return{key:j.key,label:j.label,val:v,kind:B}});if(n.map(j=>j.val).filter(j=>j!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let o=0;const r=n.map((j,T)=>{if(j.val===null)return{...j,idx:T,start:null,end:null};if(j.kind==="total")return o=j.val,{...j,idx:T,start:0,end:j.val};const v=o,B=o+j.val;return o=B,{...j,idx:T,start:v,end:B}}),d=[0];r.forEach(j=>{j.start!==null&&d.push(j.start),j.end!==null&&d.push(j.end)});const c=Math.max(...d),u=Math.min(...d),p=Math.max(c-u,1),k=t?.22:.16,x=c+p*k,m=u<0?u-p*k:0,y=Math.max(x-m,1),$=560,E=t?248:236,_=t?64:56,w=16,h=t?28:22,S=t?48:42,b=$-_-w,g=E-h-S,C=b/r.length,L=Math.min(54,Math.max(24,C*.56)),F=j=>h+(x-j)/y*g,I=F(0),R=t?"12.5":"10",K=t?"14.5":"10",J=t?"12.5":"10",Z=Math.min(Math.max(0,a),r.length-1),Q=((ne=r[0])==null?void 0:ne.val)??null;let X=`<svg class="chart-svg" viewBox="0 0 ${$} ${E}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const U=m<0?[x*.85,0,m*.85]:[x*.85,x*.425,0];for(const j of U){const T=F(j),v=Math.abs(j)<.001;X+=`<line x1="${_}" y1="${T.toFixed(1)}" x2="${$-w}" y2="${T.toFixed(1)}" stroke="${v?"#64748B":"#E2E8F0"}" stroke-width="${v?"1.4":"1"}" ${v?'stroke-dasharray="4 3"':""}/>`,X+=`<text x="${_-8}" y="${(T+4).toFixed(1)}" text-anchor="end" font-size="${R}" fill="#475569">${v?"0":`${Math.round(j/1e6)} jt`}</text>`}for(let j=0;j<r.length-1;j++){const T=r[j],v=r[j+1];if(T.end===null||v.start===null)continue;const B=_+(j+.5)*C+L/2,G=_+(j+1.5)*C-L/2,z=F(T.end);X+=`<line class="wf-connector" x1="${B.toFixed(1)}" y1="${z.toFixed(1)}" x2="${G.toFixed(1)}" y2="${z.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(X+=`<line class="vf-crosshair" x1="${_}" y1="${h}" x2="${_}" y2="${h+g}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),r.forEach((j,T)=>{const v=_+(T+.5)*C,B=_+T*C,G=v-L/2,z=T===Z;if(t)X+=`<g class="wf-bar" data-wf-idx="${T}" style="cursor:pointer;">`;else{const V=j.val!==null&&Q!==null&&Math.abs(Q)>.01?Math.abs(j.val)/Math.abs(Q)*100:null,ae=pa({title:j.label,badge:j.kind==="total"?"Total":"Dampak",badgeTone:j.kind==="total"?"accent":j.val!==null&&j.val<0?"danger":"ok",rows:[{label:"Nilai",value:N(j.val,j.kind==="delta"),tone:j.kind==="delta"&&j.val!==null?j.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:aa(V)},{label:"Posisi Berjalan",value:N(j.end),dot:"#9CB4E8"}]});X+=`<g class="wf-bar vf-chart-col" data-wf-idx="${T}" data-chart-slot="${T}" data-cx="${v.toFixed(1)}" data-vf-tip="${ae}" tabindex="0">`,X+=`<rect class="vf-hit-zone" x="${B.toFixed(1)}" y="${h}" width="${C.toFixed(1)}" height="${g}" fill="transparent"/>`}if(j.val===null||j.start===null||j.end===null)X+=`<text x="${v.toFixed(1)}" y="${(I-10).toFixed(1)}" text-anchor="middle" font-size="${J}" font-style="italic" fill="#475569">n.a.</text>`;else{const V=F(Math.max(j.start,j.end)),ae=F(Math.min(j.start,j.end)),se=j.kind==="delta"&&Math.abs(j.val)<.5,ue=se?3:Math.max(4,ae-V),he=se?V-1.5:V;let ke=t?"#1E3A5F":"#141D2E";j.kind==="total"?ke=T===0?t?"#1E3A5F":"#141D2E":j.val>=0?"#0F6B43":"#B42318":se?ke="#64748B":ke=j.val<0?"#B42318":"#0F6B43";const $e=!t&&z;X+=`<rect class="${t?"":"vf-chart-bar"}" x="${G.toFixed(1)}" y="${he.toFixed(1)}" width="${L.toFixed(1)}" height="${ue.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${ke}" stroke="${$e?"#5266EB":"none"}" stroke-width="${$e?"2.2":"0"}"/>`;const _e=Math.round(j.val/1e6),ma=j.kind==="delta"&&_e>0?`+${_e} jt`:`${_e} jt`,ba=j.val>=0||j.kind==="delta"?Math.max(t?17:13,he-(t?7:6)):Math.min(h+g+(t?16:12),he+ue+(t?15:12));X+=`<text class="${t?"wf-print-val":""}" x="${v.toFixed(1)}" y="${ba.toFixed(1)}" text-anchor="middle" font-size="${K}" font-weight="${t||z?"700":"600"}" fill="#0F172A">${l(ma)}</text>`}const A=j.label.split(" "),P=!t&&z?"700":t?"500":"400";A.length>1&&j.label.length>10?(X+=`<text x="${v.toFixed(1)}" y="${E-(t?24:20)}" text-anchor="middle" font-size="${J}" font-weight="${P}" fill="#334155">${l(A[0])}</text>`,X+=`<text x="${v.toFixed(1)}" y="${E-8}" text-anchor="middle" font-size="${J}" font-weight="${P}" fill="#334155">${l(A.slice(1).join(" "))}</text>`):X+=`<text x="${v.toFixed(1)}" y="${E-(t?14:12)}" text-anchor="middle" font-size="${J}" font-weight="${P}" fill="#334155">${l(j.label)}</text>`,X+="</g>"}),X+="</svg>";const H=r[Z],ee=H.val!==null&&Q!==null&&Math.abs(Q)>.01?Math.abs(H.val)/Math.abs(Q)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?X:`<div class="chart-stage">${X}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(H.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${l(N(H.val,H.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${l(aa(ee))}</strong></span>
      <span>Posisi berjalan: <strong>${l(N(H.end))}</strong></span>
    </div>
  `}function Qe(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const s=t==="pnl"?e.rev_jt:e.cfo_jt,o=t==="pnl"?e.ni_jt:e.conv_pct,r=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",d=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",c=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",u=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",p=Math.min(Math.max(0,a),e.labels.length-1),k=[...s,...t==="pnl"?o:[]].filter(Z=>Z!==null&&Number.isFinite(Z)),x=Math.max(...k.map(Z=>Math.abs(Z)),1)*(n?1.28:1.15),m=n?540:480,y=n?225:215,$=n?18:44,E=16,_=n?30:22,w=n?30:34,h=m-$-E,S=y-_-w,b=h/e.labels.length,g=n?24:12,C=n?8:4;let L=`<svg class="chart-svg" viewBox="0 0 ${m} ${y}" role="img" aria-label="Grafik tren ${l(e.title_suffix)}">`;n||(L+=`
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
    `),L+=`<line x1="${$}" y1="${_+S}" x2="${m-E}" y2="${_+S}" stroke="#B6C5D8"/>`,n||(L+=`<line class="vf-crosshair" x1="${$}" y1="${_}" x2="${$}" y2="${_+S}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((Z,Q)=>{const X=$+(Q+.5)*b,U=$+Q*b,H=s[Q]??null,ee=o[Q]??null,ne=Q===p,j=X-g-C/2,T=X+C/2;if(n)L+=`<g data-trend-idx="${Q}" style="cursor:pointer;">`;else{const v=H===null?"n.a.":`${H.toFixed(1).replace(".",",")} jt`,B=ee===null?"n.a.":t==="pnl"?`${ee.toFixed(1).replace(".",",")} jt`:aa(ee),G=pa({title:Z,badge:e.title_suffix,badgeTone:"accent",rows:[{label:r,value:v,dot:"#5266EB"},{label:d,value:B,dot:"#9CB4E8"}]});L+=`<g class="vf-chart-col" data-trend-idx="${Q}" data-chart-slot="${Q}" data-cx="${X.toFixed(1)}" data-vf-tip="${G}" tabindex="0">`,L+=`<rect class="vf-hit-zone" x="${U.toFixed(1)}" y="${_}" width="${b.toFixed(1)}" height="${S}" fill="transparent"/>`}if(H===null&&ee===null)L+=`<text x="${X.toFixed(1)}" y="${(_+S/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(H!==null){const v=Math.abs(H)<.001?2:Math.max(4,Math.abs(H)/x*S),B=_+S-v,G=n?"#1E3A5F":ne?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(L+=`<rect class="${n?"":"vf-chart-bar"}" x="${j.toFixed(1)}" y="${B.toFixed(1)}" width="${g}" height="${v.toFixed(1)}" rx="${n?"2":"3"}" fill="${G}"/>`,n){const z=Math.max(17,B-6);L+=`<text class="trend-print-val" x="${(j+g/2).toFixed(1)}" y="${z.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(H)}</text>`}}if(ee!==null){const v=t==="pnl"?Math.abs(ee)/x:Math.min(1,Math.abs(ee)/100),B=Math.abs(ee)<.001?2:Math.max(4,v*S),G=_+S-B,z=n?"#2563EB":ne?"#141D2E":"#9CB4E8";if(L+=`<rect class="${n?"":"vf-chart-bar"}" x="${T.toFixed(1)}" y="${G.toFixed(1)}" width="${g}" height="${B.toFixed(1)}" rx="${n?"2":"3"}" fill="${z}"/>`,n){const A=Math.max(17,G-6),P=t==="pnl"?`${Math.round(ee)}`:`${Math.round(ee)}%`;L+=`<text class="trend-print-val" x="${(T+g/2).toFixed(1)}" y="${A.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${P}</text>`}}}L+=`<text x="${X.toFixed(1)}" y="${y-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&ne?"700":"500"}" fill="#0F172A">${l(Z)}</text>`,L+="</g>"}),L+="</svg>";const F=s[p],I=o[p],R=F==null?'<span class="val-na">n.a.</span>':`<strong>${F.toFixed(1).replace(".",",")} jt</strong>`,K=I==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${I.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${aa(I)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${l(c)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${l(u)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?L:`<div class="chart-stage">${L}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(e.labels[p])}</strong></span>
      <span>${l(r)}: ${R}</span>
      <span>${l(d)}: ${K}</span>
    </div>
  `}function yn(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const s=a.map(g=>M(g)),o=t.map(g=>M(g)),r=[...s,...o].filter(g=>g!==null);if(!r.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const d=Math.max(...r.map(g=>Math.abs(g)),1)*(n?1.24:1.15),c=640,u=n?228:210,p=n?68:64,k=18,x=n?28:22,m=n?36:34,y=c-p-k,$=u-x-m,E=y/e.length,_=Math.min(48,E*.52),w=n?"12.5":"10.5",h=n?"14.5":"10";let S=`<svg class="chart-svg" viewBox="0 0 ${c} ${u}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(S+=`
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
    `);for(const g of[0,.5,1]){const C=x+$-g*$;S+=`<line x1="${p}" y1="${C.toFixed(1)}" x2="${c-k}" y2="${C.toFixed(1)}" stroke="#D2DCE8"/>`,S+=`<text x="${p-8}" y="${(C+4).toFixed(1)}" text-anchor="end" font-size="${w}" fill="#475569">${Math.round(d*g/1e6)} jt</text>`}n||(S+=`<line class="vf-crosshair" x1="${p}" y1="${x}" x2="${p}" y2="${x+$}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((g,C)=>{const L=p+(C+.5)*E,F=p+C*E,I=s[C],R=o[C],K=I!==null&&R!==null&&I<R;if(!n){const J=I!==null&&R!==null?I-R:null,Z=pa({title:`Proyeksi ${g}`,badge:K?"Di Bawah Batas":"Aman",badgeTone:K?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:N(I),dot:K?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:N(R),dot:"#B42318"},...J!==null?[{label:"Selisih Batas Aman",value:N(J,!0),tone:J>=0?"pos":"neg"}]:[]]});S+=`<g class="vf-chart-col" data-chart-slot="${C}" data-cx="${L.toFixed(1)}" data-vf-tip="${Z}" tabindex="0">`,S+=`<rect class="vf-hit-zone" x="${F.toFixed(1)}" y="${x}" width="${E.toFixed(1)}" height="${$}" fill="transparent"/>`}if(I===null)S+=`<text x="${L.toFixed(1)}" y="${(x+$/2).toFixed(1)}" text-anchor="middle" font-size="${w}" font-style="italic" fill="#475569">n.a.</text>`;else{const J=Math.max(4,Math.max(0,I)/d*$),Z=x+$-J,Q=n?K?"#D97706":"#1E3A5F":K?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";S+=`<rect class="${n?"":"vf-chart-bar"}" x="${(L-_/2).toFixed(1)}" y="${Z.toFixed(1)}" width="${_.toFixed(1)}" height="${J.toFixed(1)}" rx="${n?"2":"4"}" fill="${Q}"/>`;const X=Math.max(n?17:12,Z-(n?7:5));S+=`<text class="${n?"proj-print-val":""}" x="${L.toFixed(1)}" y="${X.toFixed(1)}" text-anchor="middle" font-size="${h}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(I/1e6)} jt</text>`}S+=`<text x="${L.toFixed(1)}" y="${u-10}" text-anchor="middle" font-size="${w}" fill="#475569">${l(g)}</text>`,n||(S+="</g>")});const b=o.find(g=>g!==null&&g>0);if(b){const g=x+$-b/d*$;S+=`<line x1="${p}" y1="${g.toFixed(1)}" x2="${c-k}" y2="${g.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return S+="</svg>",`<div class="chart-wrap">${n?S:`<div class="chart-stage">${S}</div>`}</div>`}function Et(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),s=new Date(Date.UTC(2026,0,1)),o=new Date(Date.UTC(2026,11,31)),r=n<s?s:n>o?o:n,d=r.getUTCFullYear(),c=String(r.getUTCMonth()+1).padStart(2,"0"),u=String(r.getUTCDate()).padStart(2,"0");return`${d}-${c}-${u}`}function hn(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function kn(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=hn(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${l(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${l(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${l(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${l(N(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${l(be(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${l(be(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${l(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${l(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${l(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${l(be(e.paid_date))}</p>`:""}
  `}function nt(e){var r;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const s=((r=e.monPayables)==null?void 0:r.invoices)??[],o=s.find(d=>d.invoice_id===e.monSelectedInvoiceId)??s[0]??null;return n.innerHTML=kn(o),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(d=>{const c=d.closest("tr");if(c){const u=e.monDrawerOpen&&d.dataset.invId===(o==null?void 0:o.invoice_id);c.classList.toggle("is-selected",u)}}),!0}function Zi(e,a,t){var se,ue,he,ke,$e,_e,ma,Ua,ba,bt,gt,ft,vt,yt;if(a.monLoading&&!a.monOverview){e.innerHTML=si();return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(se=e.querySelector("#btn-mon-retry"))==null||se.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,s=a.monPayables;if(!n||!s){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(ue=e.querySelector("#btn-mon-reload"))==null||ue.addEventListener("click",()=>void t.onReload());return}const o=n.summary,r=s.summary,d=kt(o.cash_band),c=M(o.liquid_cash_idr),u=M(o.cash_floor_14d_idr),p=M(o.buffer_above_floor_idr),k=M(o.peak_daily_burn_idr),x=M(o.period_cash_in_idr),m=M(o.period_cash_out_idr),y=M(o.period_net_cash_idr),$=M(r.total_open_idr),E=M(r.overdue_idr),_=M(r.due_7d_idr),w=M(r.paid_idr),h=c!==null&&u!==null&&u>0?(c-u)/u*100:null,S=ce(h,!0,!0),b=h===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${S}">${l(ie(h,!0))}</span> ${h>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,g=$!==null&&c!==null&&c>0?$/c*100:null,C=E!==null&&$!==null?$>0?E/$*100:0:null,L=_!==null&&$!==null?$>0?_/$*100:0:null,F=u!==null&&c!==null&&c>0?u/c*100:null,I=x!==null&&m!==null&&m>0?x/m*100:null,R=m!==null&&x!==null&&x>0?m/x*100:null,K=y!==null&&x!==null&&x>0?y/x*100:null,J=k!==null&&u!==null&&u>0?k/u*100:null,Z=($??0)+(w??0),Q=w!==null?Z>0?w/Z*100:0:null,X=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],U=[{key:"liquid_cash",title:`Total Kas Likuid (per ${be(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${d.text} (${Qa(o.runway_days)})`,badgeClass:d.badgeClass,valueText:N(o.liquid_cash_idr),footHtml:b},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${r.total_open_count} faktur`,valueText:N(r.total_open_idr),footHtml:`${l(ie(g))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${r.overdue_count} faktur`,badgeClass:r.overdue_count>0?"is-danger":"is-ok",valueText:N(r.overdue_idr),footHtml:`${l(ie(C))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${r.due_7d_count} faktur`,badgeClass:r.due_7d_count>0?"is-warn":"",valueText:N(r.due_7d_idr),footHtml:`${l(ie(L))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:N(o.cash_floor_14d_idr),footHtml:`${l(ie(F))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(p??0)>=0?"Aman":"Defisit",badgeClass:(p??0)>=0?"is-ok":"is-danger",valueText:N(o.buffer_above_floor_idr),footHtml:b},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:N(o.period_cash_in_idr),footHtml:`${l(ie(I))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:N(o.period_cash_out_idr),footHtml:`${l(ie(R))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(y??0)>=0?"Surplus":"Defisit",badgeClass:(y??0)>=0?"is-ok":"is-warn",valueText:N(o.period_net_cash_idr),footHtml:`${l(ie(K))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:N(o.peak_daily_burn_idr),footHtml:`${l(ie(J))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${r.paid_count} faktur`,badgeClass:"is-ok",valueText:N(r.paid_idr),footHtml:`${l(ie(Q))} dari total tagihan`}],H=ot(a.kpiSlots,"monitoring",U,X,4),ee=Gt("monitoring",U,H),ne=n.units.length>1?n.is_group?'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>':'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>':"",j=n.units.length>1?`${ne}<div class="unit-pulse-strip" aria-label="${n.is_group?"Ringkasan likuiditas per unit bisnis":"Ringkasan likuiditas per cabang"}">${n.units.map(W=>{const te=kt(W.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${l(W.entity_name)}</span>
                  <span class="badge ${te.badgeClass}">${l(te.text)} (${l(Qa(W.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${l(N(W.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${l(N(W.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",T=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",B=[{id:"7d",label:"7 Hari",start:Et(T,-6),end:T},{id:"30d",label:"30 Hari",start:Et(T,-29),end:T},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(W=>{const te=a.monStartDate===W.start&&a.monEndDate===W.end;return`<button type="button" class="seg-btn" data-date-preset="${W.id}" data-start="${W.start}" data-end="${W.end}" aria-pressed="${te}">${l(W.label)}</button>`}).join(""),G=a.monChartMode==="monthly"?"Tren Saldo Kas Bulanan":a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",z=a.monChartMode==="monthly"?"Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari.":a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",A=Xi({mode:a.monChartMode,monthly:n.monthly_series??[],weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:o.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),P=s.invoices,V=P.find(W=>W.invoice_id===a.monSelectedInvoiceId)??P[0]??null,ae=P.length===0?`<div class="state-box">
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
              ${P.map(W=>{const te=hn(W.aging_bucket,W.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(V==null?void 0:V.invoice_id)===W.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${l(W.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${l(W.supplier_name)}</span>
                            <span class="row-sub">${l(W.invoice_id)} | ${l(W.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${l(W.entity_name)}</td>
                      <td style="white-space:nowrap;">${l(be(W.due_date))}</td>
                      <td><span class="badge ${te.cls}">${l(te.label)}</span></td>
                      <td class="num">${l(N(W.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${j}

    ${ee}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(G)}</h2>
          <p class="subline">${l(z)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-monthly" aria-pressed="${a.monChartMode==="monthly"}">Bulanan</button>
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${a.monChartMode==="weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${a.monChartMode==="daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${B}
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
      ${A}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Operasional Utang, Piutang, dan Rekonsiliasi Bank</h2>
          <p class="subline">Pantau arus kas keluar (AP), umur piutang kas masuk (AR), serta pencocokan rekening koran bank.</p>
        </div>
        <div class="seg-group" role="tablist" aria-label="Sub-tab operasional monitoring">
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${a.monOpsTab==="ap"}">Utang Usaha (${P.length})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ar" aria-selected="${a.monOpsTab==="ar"}">Piutang AR (${((he=a.monArAging)==null?void 0:he.summary.open_count)??0})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="bank" aria-selected="${a.monOpsTab==="bank"}">Rekonsiliasi Bank (${((ke=a.monBankRecon)==null?void 0:ke.summary.total_lines)??0})</button>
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
            ${ae}`:a.monOpsTab==="ar"?(()=>{const W=a.monArAging;if(!W)return Ue(4,5,"Memuat data umur Piutang Usaha...");const te=W.summary.buckets.map(le=>`
                  <div class="kv-cell">
                    <span>${l(le.label)} (${le.count})</span>
                    <strong>${l(N(le.amount_idr))}</strong>
                  </div>`).join(""),ge=W.invoices.map(le=>`
                  <tr>
                    <td><strong>${l(le.customer_name)}</strong><div class="subline">${l(le.invoice_id)}</div></td>
                    <td>${l(le.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(be(le.due_date))}</td>
                    <td><span class="badge ${le.days_overdue>30?"is-danger":le.days_overdue>0?"is-warn":"is-ok"}">${l(le.aging_label)}</span></td>
                    <td class="num">${l(N(le.outstanding_idr))}</td>
                  </tr>`).join("");return`
                  <div class="kv-mini" style="margin-bottom:14px;">${te}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${ge||'<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>'}</tbody>
                    </table>
                  </div>`})():(()=>{var ga;const W=a.monBankRecon,te=a.companyId===a.entityId,ge=!!((ga=a.session)!=null&&ga.is_demo),le=W?`<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${l(N(W.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${W.summary.bank_balance_idr?l(N(W.summary.bank_balance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${W.summary.variance_idr?l(N(W.summary.variance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${W.summary.matched_count} / ${W.summary.unmatched_count}</strong></div>
                     </div>`:"",xe=!te&&!ge?`<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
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
                     </form>`:`<p class="subline" style="margin-bottom:12px;">${te?"Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank.":"Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`,fe=((W==null?void 0:W.lines)??[]).map(ye=>`
                  <tr>
                    <td style="white-space:nowrap;">${l(be(ye.txn_date))}</td>
                    <td><span class="badge ${ye.direction==="credit"?"is-ok":"is-warn"}">${ye.direction==="credit"?"Masuk (AR)":"Keluar (AP)"}</span></td>
                    <td><strong>${l(ye.reference||"-")}</strong><div class="subline">${l(ye.counterparty||"-")}</div></td>
                    <td class="num">${l(N(ye.amount_idr))}</td>
                    <td><span class="badge ${ye.match_status==="unmatched"?"is-warn":"is-ok"}">${ye.match_status==="confirmed"?"Terkonfirmasi":ye.match_status==="auto_matched"?`Cocok (${ye.target_ref})`:"Perlu Tinjauan"}</span></td>
                    <td>${!ge&&ye.match_status!=="confirmed"?`<button type="button" class="btn" data-bank-confirm="${l(ye.id)}" data-bank-ref="${l(ye.target_ref||ye.reference||"MANUAL")}">Konfirmasi</button>`:`<span class="subline">${l(ye.matched_by||"-")}</span>`}</td>
                  </tr>`).join("");return`
                  ${le}
                  ${xe}
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Tanggal</th><th>Arah</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th><th>Status</th><th>Aksi</th></tr>
                      </thead>
                      <tbody>${fe||'<tr><td colspan="6">Belum ada baris mutasi bank diimpor untuk cakupan ini.</td></tr>'}</tbody>
                    </table>
                  </div>`})()}
    </article>

    ${(()=>{var le,xe;const W=((le=a.monInvoiceDrafts)==null?void 0:le.drafts)??[];if(W.length===0)return"";const te=((xe=a.monInvoiceDrafts)==null?void 0:xe.pending_count)??0,ge=!!(a.session&&a.session.scopes.some(fe=>fe.company_id===a.companyId&&(fe.entity_id===a.entityId||fe.entity_id==="*")&&fe.permissions.includes("approve")));return`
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
            ${W.map(fe=>{const ga=fe.status==="approved"?'<span class="badge is-ok">Disetujui</span>':fe.status==="rejected"?'<span class="badge is-danger">Ditolak</span>':'<span class="badge is-warn">Menunggu</span>',ye=fe.status==="pending_review"&&ge?`<div style="display:flex; gap:6px; flex-wrap:wrap;">
                         <button type="button" class="btn btn-primary" data-wa-draft-approve="${l(fe.id)}">Setujui</button>
                         <button type="button" class="btn" data-wa-draft-reject="${l(fe.id)}">Tolak</button>
                       </div>`:`<span class="subline">${l(fe.reviewed_by||"Selesai")}</span>`;return`
                  <tr>
                    <td>
                      <strong>${l(fe.invoice_number)}</strong>
                      <div class="subline">${l(fe.supplier_name)} (${l(fe.item_name)})</div>
                    </td>
                    <td>${l(fe.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(be(fe.due_date))}</td>
                    <td class="num">${l(N(fe.amount_idr))}</td>
                    <td>${ga}</td>
                    <td>${ye}</td>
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
        ${kn(V)}
      </div>
    </aside>
  `,zt({root:e,scopeKey:"monitoring",catalog:U,defaultKeys:X,activeKeys:H,onChangeSlots:t.onChangeKpiSlots}),($e=e.querySelector("#btn-mon-retry-inline"))==null||$e.addEventListener("click",()=>void t.onReload()),(_e=e.querySelector("#btn-cf-monthly"))==null||_e.addEventListener("click",()=>void t.onChartModeChange("monthly")),(ma=e.querySelector("#btn-cf-weekly"))==null||ma.addEventListener("click",()=>void t.onChartModeChange("weekly")),(Ua=e.querySelector("#btn-cf-daily"))==null||Ua.addEventListener("click",()=>void t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(W=>{W.addEventListener("click",()=>{t.onSelectChartIdx(Number(W.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.start||"2026-01-01",ge=W.dataset.end||"2026-12-31";t.onDateRangeChange(te,ge)})}),(ba=e.querySelector("#form-date-range"))==null||ba.addEventListener("submit",W=>{var le,xe;W.preventDefault();const te=((le=e.querySelector("#mon-start"))==null?void 0:le.value)||"2026-01-01",ge=((xe=e.querySelector("#mon-end"))==null?void 0:xe.value)||"2026-12-31";if(te>ge){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(te,ge)}),(bt=e.querySelector("#form-payables-filter"))==null||bt.addEventListener("submit",W=>{var le,xe;W.preventDefault();const te=((le=e.querySelector("#flt-pay-status"))==null?void 0:le.value)??"all",ge=((xe=e.querySelector("#flt-pay-search"))==null?void 0:xe.value.trim())??"";t.onFilterPayables(te,ge)}),(gt=e.querySelector("#btn-reset-payables"))==null||gt.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.invId;te&&t.onSelectInvoice(te)})}),(ft=e.querySelector("#btn-close-mon-drawer"))==null||ft.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(vt=e.querySelector("#mon-drawer-backdrop"))==null||vt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),e.querySelectorAll("[data-wa-draft-approve]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.waDraftApprove;te&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(te,"approve","Disetujui melalui Monitoring Harian.")})}),e.querySelectorAll("[data-wa-draft-reject]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.waDraftReject;te&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(te,"reject","Ditolak oleh operator keuangan.")})}),e.querySelectorAll("[data-mon-ops-tab]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.monOpsTab;te&&t.onSelectMonOpsTab&&t.onSelectMonOpsTab(te)})}),(yt=e.querySelector("#form-bank-import"))==null||yt.addEventListener("submit",W=>{var le,xe;W.preventDefault();const te=((le=e.querySelector("#sel-bank-fmt"))==null?void 0:le.value)??"auto",ge=((xe=e.querySelector("#txt-bank-statement"))==null?void 0:xe.value.trim())??"";ge&&t.onImportBankStatement&&t.onImportBankStatement(ge,te)}),e.querySelectorAll("[data-bank-confirm]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.bankConfirm,ge=W.dataset.bankRef||"MANUAL";te&&t.onConfirmBankMatch&&t.onConfirmBankMatch(te,"confirmed",ge)})}),ut(e)}const _n=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Qi=[2025,2026,2027,2028],At='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',es='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',it={base:"Dasar",upside:"Optimis",downside:"Konservatif"},as=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],ts=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function ns(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?as:ts}const is={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},google_sheets_live:{title:"Google Sheets Privat (Live)",desc:"Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account."},local_folder_sync:{title:"Folder Sinkronisasi Lokal",desc:"Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function pe(e){const a=M(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function st(e){const a=M(e);return a===null?"0":String(Math.round(a/1e6))}function ss(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function qe(e,a){return it[e]?it[e]:a||e}function $n(e,a,t){var $,E,_,w,h,S,b,g,C,L,F,I,R,K,J,Z,Q,X,U,H,ee,ne,j,T,v,B,G,z;const n=e.scored_drivers??t,s=new Map((n??[]).map(A=>[A.key,A])),o=(A,P)=>{const V=M(A);return V===null?P:V},r=a.revenue_growth_pct??(($=s.get("revenue_growth_pct"))==null?void 0:$.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",d=a.variable_cost_ratio??e.drivers.variable_cost_ratio,c=d!=null?(o(d,.4)*100).toFixed(1):"40.0",u=a.cogs_ratio_pct??((E=s.get("cogs_ratio_pct"))==null?void 0:E.value)??e.drivers.cogs_ratio_pct??c,p=a.opex_change_pct??((_=s.get("opex_change_pct"))==null?void 0:_.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",k=o(a.ar_days??e.drivers.ar_days,18),x=o(a.ap_days??e.drivers.ap_days,24),m=String(Math.round(k-x)),y=a.working_capital_days??((w=s.get("working_capital_days"))==null?void 0:w.value)??e.drivers.working_capital_days??m;return[{key:"revenue_growth_pct",label:((h=s.get("revenue_growth_pct"))==null?void 0:h.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(o(r,0)).toFixed(1),min:((S=s.get("revenue_growth_pct"))==null?void 0:S.min)??-30,max:((b=s.get("revenue_growth_pct"))==null?void 0:b.max)??50,step:((g=s.get("revenue_growth_pct"))==null?void 0:g.step)??.5,impact_score:((C=s.get("revenue_growth_pct"))==null?void 0:C.impact_score)??35,rationale:((L=s.get("revenue_growth_pct"))==null?void 0:L.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((F=s.get("cogs_ratio_pct"))==null?void 0:F.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(o(u,40)).toFixed(1),min:((I=s.get("cogs_ratio_pct"))==null?void 0:I.min)??10,max:((R=s.get("cogs_ratio_pct"))==null?void 0:R.max)??85,step:((K=s.get("cogs_ratio_pct"))==null?void 0:K.step)??.5,impact_score:((J=s.get("cogs_ratio_pct"))==null?void 0:J.impact_score)??25,rationale:((Z=s.get("cogs_ratio_pct"))==null?void 0:Z.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((Q=s.get("opex_change_pct"))==null?void 0:Q.label)??"Perubahan Beban Operasional",unit:"%",value:Number(o(p,2)).toFixed(1),min:((X=s.get("opex_change_pct"))==null?void 0:X.min)??-20,max:((U=s.get("opex_change_pct"))==null?void 0:U.max)??30,step:((H=s.get("opex_change_pct"))==null?void 0:H.step)??.5,impact_score:((ee=s.get("opex_change_pct"))==null?void 0:ee.impact_score)??20,rationale:((ne=s.get("opex_change_pct"))==null?void 0:ne.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((j=s.get("working_capital_days"))==null?void 0:j.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(o(y,-6))),min:((T=s.get("working_capital_days"))==null?void 0:T.min)??-30,max:((v=s.get("working_capital_days"))==null?void 0:v.max)??60,step:((B=s.get("working_capital_days"))==null?void 0:B.step)??1,impact_score:((G=s.get("working_capital_days"))==null?void 0:G.impact_score)??20,rationale:((z=s.get("working_capital_days"))==null?void 0:z.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function ls(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),s=m=>n.reduce((y,$)=>y+(M(m($))??0),0).toFixed(2),o=n.some(m=>M(m.budget_revenue_idr)!==null),r=s(m=>m.revenue_idr),d=s(m=>m.net_income_idr),c=o?s(m=>m.budget_revenue_idr):null,u=o?s(m=>m.budget_net_income_idr):null,p=c!==null?((M(r)??0)-(M(c)??0)).toFixed(2):null,k=u!==null?((M(d)??0)-(M(u)??0)).toFixed(2):null,x=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(m=>m.period_id),is_locked_actual:n.length>0&&n.every(m=>m.is_locked_actual),revenue_idr:r,cogs_idr:s(m=>m.cogs_idr),gross_profit_idr:s(m=>m.gross_profit_idr),opex_idr:s(m=>m.opex_idr),ebitda_idr:s(m=>m.ebitda_idr),tax_idr:s(m=>m.tax_idr),net_income_idr:d,ending_cash_idr:(x==null?void 0:x.ending_cash_idr)??"0.00",budget_revenue_idr:c,budget_net_income_idr:u,variance_revenue_idr:p,variance_net_income_idr:k})}return a}function os(e,a){var F,I;if(!e.length)return"";const t=720,n=242,s=58,o=16,r=28,d=34,c=t-s-o,u=n-r-d,p=c/e.length,k=e.map(R=>(M(R.revenue_idr)??0)/1e6),x=e.map(R=>(M(R.ending_cash_idr)??0)/1e6),m=(M((F=e[e.length-1])==null?void 0:F.cash_floor_14d_idr)??0)/1e6,y=Math.max(...k,...x,m,50)*1.18,$=R=>r+u-Math.max(0,R)/y*u,E=r+u,_=a?0:e.filter(R=>R.is_locked_actual).length,w=s+_*p;let h=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;h+=`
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
  `,_>0&&(h+=`<rect x="${s}" y="${r}" width="${(w-s).toFixed(1)}" height="${u}" fill="#F2F4FB" rx="4"/>`,h+=`<text x="${(s+(w-s)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),_<e.length&&(h+=`<rect x="${w.toFixed(1)}" y="${r}" width="${(t-o-w).toFixed(1)}" height="${u}" fill="#F8FAFF" rx="4"/>`,h+=`<text x="${(w+(t-o-w)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const R of[0,.5,1]){const K=y*R,J=$(K);h+=`<line x1="${s}" y1="${J.toFixed(1)}" x2="${t-o}" y2="${J.toFixed(1)}" stroke="#E4E8F2"/>`,h+=`<text x="${s-8}" y="${(J+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(K)} jt</text>`}_>0&&_<e.length&&(h+=`<line x1="${w.toFixed(1)}" y1="${r}" x2="${w.toFixed(1)}" y2="${E}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const S=s+.5*p,b=s+(e.length-.5)*p,g=x.map((R,K)=>`${K===0?"M":"L"}${(s+(K+.5)*p).toFixed(1)} ${$(R).toFixed(1)}`).join(" "),C=`${g} L${b.toFixed(1)} ${E.toFixed(1)} L${S.toFixed(1)} ${E.toFixed(1)} Z`;if(h+=`<path d="${C}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,h+=`<line class="vf-crosshair" x1="${S.toFixed(1)}" y1="${r}" x2="${S.toFixed(1)}" y2="${E}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,m>0){const R=$(m);h+=`<line x1="${s}" y1="${R.toFixed(1)}" x2="${t-o}" y2="${R.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}h+=`<path d="${g}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const L=Math.min(28,p*.54);return e.forEach((R,K)=>{const J=s+(K+.5)*p,Z=s+K*p,Q=$(k[K]),X=Math.max(3,E-Q),U=$(x[K]),H=!a&&R.is_locked_actual,ee=_n[(R.month_no-1)%12]??R.period_id.slice(5),ne=R.period_id.slice(0,4),j=M(R.cash_buffer_idr)??0,T=pa({title:`${ee} ${ne}`,badge:H?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:H?"ok":"accent",rows:[{label:"Pendapatan",value:N(R.revenue_idr),dot:H?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:N(R.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:N(R.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:N(R.cash_buffer_idr,!0),tone:j>=0?"pos":"neg"}]});h+=`<g class="vf-chart-col" data-chart-slot="${K}" data-cx="${J.toFixed(1)}" data-vf-tip="${T}" tabindex="0">`,h+=`<rect class="vf-hit-zone" x="${Z.toFixed(1)}" y="${r}" width="${p.toFixed(1)}" height="${u}" fill="transparent"/>`,h+=`<rect class="vf-chart-bar" x="${(J-L/2).toFixed(1)}" y="${Q.toFixed(1)}" width="${L.toFixed(1)}" height="${X.toFixed(1)}" rx="4" fill="url(#${H?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,h+=`<circle class="vf-dot-halo" cx="${J.toFixed(1)}" cy="${U.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,h+=`<circle class="vf-dot-core" cx="${J.toFixed(1)}" cy="${U.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,h+=`<text x="${J.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${H?"500":"700"}" fill="#1C1B29">${l(ee)}</text>`,h+="</g>"}),h+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${l(N(((I=e[e.length-1])==null?void 0:I.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${h}</div></div>
  `}function rs(e,a,t){const n=a.summary,s=M(n.annual_revenue_idr),o=M(n.annual_net_income_idr),r=M(n.ending_cash_idr),d=M(n.cash_floor_14d_idr),c=M(n.annual_ebitda_idr),u=M(t.summary.annual_revenue_idr),p=M(t.summary.annual_net_income_idr),k=a.scenario_key==="base",x=!k&&s!==null&&u&&Math.abs(u)>.01?(s-u)/Math.abs(u)*100:null,m=!k&&o!==null&&p&&Math.abs(p)>.01?(o-p)/Math.abs(p)*100:null,y=r!==null&&d!==null&&d>0?(r-d)/d*100:null,$=c!==null&&s&&Math.abs(s)>.01?c/Math.abs(s)*100:null,E=M(n.budget_revenue_idr)??(a.months.some(L=>M(L.budget_revenue_idr)!==null)?a.months.reduce((L,F)=>L+(M(F.budget_revenue_idr)??0),0):null),_=M(n.fvb_revenue_pct)??(s!==null&&E!==null&&Math.abs(E)>.01?(s-E)/Math.abs(E)*100:null),w=ss(n.cash_status),h=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${qe(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${qe(a.scenario_key,a.scenario_name)})`,S=e.planMode==="forecast"&&_!==null?`Prakiraan vs Anggaran (FvB) <span class="${ce(_,!0)}">${l(ie(_,!0))}</span>`:!k&&x!==null?`Selisih vs Skenario Dasar <span class="${ce(x,!0)}">${l(ie(x,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,b=!k&&m!==null?`Selisih vs Dasar <span class="${ce(m,!0)}">${l(ie(m,!0))}</span>`:`Margin bersih ${l(ie(n.net_margin_pct))}`,g=y===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${ce(y,!0)}">${l(ie(y,!0))}</span> ${y>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,C=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:_===null?"Belum Ada Anggaran":_>=0?"Di Atas Target":"Di Bawah Target",badgeCls:_===null?"":_>=0?"is-ok":"is-warn",val:_===null?"n.a.":ie(_,!0),valCls:ce(_,!0),foot:_===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:N(n.annual_ebitda_idr),valCls:"",foot:`${l(ie($))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${l(h)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${l(N(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${S}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${l(ie(n.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${b}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(N(n.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${e.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${w.cls}">${l(w.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${g}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(N(n.ending_cash_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">${l(C.title)}</span>
              <span class="badge kpi-compact-badge ${C.badgeCls}">${l(C.badge)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${C.foot}</div>
          </div>
          <div class="kpi-num kpi-compact-val ${C.valCls}">${l(C.val)}</div>
        </div>
      </div>
    </div>
  `}function ds(e,a,t,n){const s=e.planMode==="budget",o=e.planMode==="forecast"&&e.planCadence==="quarterly",r=t&&!n&&!o,d=!!e.planCollapsedGroups.rev,c=!!e.planCollapsedGroups.cost;if(o){const h=ls(a),S=M(a.summary.annual_revenue_idr),b=h.some(R=>M(R.budget_revenue_idr)!==null)?h.reduce((R,K)=>R+(M(K.budget_revenue_idr)??0),0):null,g=S!==null&&b!==null&&Math.abs(b)>.01?(S-b)/Math.abs(b)*100:null,C=M(a.summary.annual_net_income_idr),L=h.some(R=>M(R.budget_net_income_idr)!==null)?h.reduce((R,K)=>R+(M(K.budget_net_income_idr)??0),0):null,F=C!==null&&L!==null&&Math.abs(L)>.01?(C-L)/Math.abs(L)*100:null,I=[{label:"Pendapatan Usaha",values:h.map(R=>pe(R.revenue_idr)),total:pe(a.summary.annual_revenue_idr),fvbPct:g,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:h.map(R=>pe(R.cogs_idr)),total:pe(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:h.map(R=>pe(R.gross_profit_idr)),total:pe(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:h.map(R=>pe(R.opex_idr)),total:pe(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:h.map(R=>pe(R.ebitda_idr)),total:pe(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:h.map(R=>pe(R.tax_idr)),total:pe(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:h.map(R=>pe(R.net_income_idr)),total:pe(a.summary.annual_net_income_idr),fvbPct:F,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:h.map(R=>pe(R.ending_cash_idr)),total:pe(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${h.map(R=>`<th scope="col" class="num ${R.is_locked_actual?"col-locked":"col-edit"}">${R.is_locked_actual?`${At} `:""}${l(R.label??R.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${I.map(R=>`
              <tr class="${R.cls??""}">
                <th scope="row" class="sticky-col">${l(R.label)}</th>
                ${R.values.map((K,J)=>{var Z;return`<td class="num ${(Z=h[J])!=null&&Z.is_locked_actual?"col-locked":""}">${l(K)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${l(R.total)}</td>
                <td class="num ${ce(R.fvbPct,!0,R.higherBetter??!0)}">${l(ie(R.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const u=a.months,p=!s&&u.some(h=>M(h.budget_revenue_idr)!==null),k=p?u.reduce((h,S)=>h+(M(S.budget_revenue_idr)??0),0):null,x=M(a.summary.annual_revenue_idr),m=x!==null&&k!==null&&Math.abs(k)>.01?(x-k)/Math.abs(k)*100:null,y=p?u.reduce((h,S)=>h+(M(S.budget_net_income_idr)??0),0):null,$=M(a.summary.annual_net_income_idr),E=$!==null&&y!==null&&Math.abs(y)>.01?($-y)/Math.abs(y)*100:null,_=(h,S,b,g,C,L)=>{const F=u.map(I=>{var Q;const R=!s&&I.is_locked_actual,K=(Q=e.planDraftOverrides[I.period_id])==null?void 0:Q[S],J=K??b(I);return R||!r?`<td class="num ${R?"col-locked":""}">${l(pe(J))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${K!=null?"is-modified":""}"
              value="${l(st(J))}"
              step="1"
              data-plan-period="${l(I.period_id)}"
              data-plan-field="${l(S)}"
              aria-label="${l(`${h} ${I.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${L?"is-child-hidden":""}" data-plan-child="${l(C)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${l(h)}</th>
        ${F}
        <td class="num" style="font-weight:700;">${l(pe(g))}</td>
        ${s?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},w=(h,S,b,g,C,L)=>{const F=L?`<button type="button" class="plan-row-toggle" data-plan-group="${l(L)}" aria-expanded="${!e.planCollapsedGroups[L]}">${es}<span>${l(h)}</span></button>`:l(h),I=u.map(K=>`<td class="num ${!s&&K.is_locked_actual?"col-locked":""}">${l(pe(S(K)))}</td>`).join(""),R=s?"":`<td class="num ${ce(g,!0,!0)}">${l(ie(g,!0))}</td>`;return`
      <tr class="${C}">
        <th scope="row" class="sticky-col">${F}</th>
        ${I}
        <td class="num">${l(pe(b))}</td>
        ${R}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${u.map(h=>{const S=!s&&h.is_locked_actual,b=_n[(h.month_no-1)%12]??h.period_id.slice(5),g=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${S?"col-locked":"col-edit"}">${S?`${At} `:""}${l(b)} '${g}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${s?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${w("Pendapatan Usaha",h=>h.revenue_idr,a.summary.annual_revenue_idr,m,"is-group-row","rev")}
          ${_("Pendapatan Utama Unit","revenue_idr",h=>h.revenue_idr,a.summary.annual_revenue_idr,"rev",d)}
          ${w("HPP dan Beban Operasional",h=>((M(h.cogs_idr)??0)+(M(h.opex_idr)??0)).toFixed(2),((M(a.summary.annual_cogs_idr)??0)+(M(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
          ${_("Harga Pokok Penjualan (HPP)","cogs_idr",h=>h.cogs_idr,a.summary.annual_cogs_idr,"cost",c)}
          ${_("Beban Operasional (OpEx)","opex_idr",h=>h.opex_idr,a.summary.annual_opex_idr,"cost",c)}
          ${w("Laba Kotor",h=>h.gross_profit_idr,a.summary.annual_gross_profit_idr,null,"")}
          ${w("EBITDA",h=>h.ebitda_idr,a.summary.annual_ebitda_idr,null,"")}
          ${w("Estimasi Pajak",h=>h.tax_idr,a.summary.annual_tax_idr,null,"")}
          ${w("Laba Bersih",h=>h.net_income_idr,a.summary.annual_net_income_idr,E,"is-total")}
          ${w("Saldo Kas Akhir",h=>h.ending_cash_idr,a.summary.ending_cash_idr,null,"is-total")}
        </tbody>
      </table>
    </div>
  `}function cs(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const s=n.zbb_packages??[],o=s.reduce((r,d)=>r+(M(d.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${l(N(o.toFixed(2)))}/bln</span>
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
                  value="${l(st(r.monthly_idr))}"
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
            value="${l(st(n.flexible.fixed_opex_monthly_idr))}"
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
    `:""}function us(e,a,t,n){var d;const s=$n(a,e.planDraftDrivers,(d=e.planData)==null?void 0:d.scored_drivers),o=!t||n||e.planSaving;return`
    ${cs(e,e.planDraftMethod,o)}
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
  `}function ps(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return ta(4,"Memuat status sumber data aktual...");const s=e.planSourceData,o=(s==null?void 0:s.active_source.source_type)??"dummy_seeded",r=["dummy_seeded","spreadsheet_upload","google_sheets_live","local_folder_sync","accurate_online","mekari_jurnal"],d=e.planUploadPreview,c=e.planErpResult,u=e.planLiveSyncResult,p=(s==null?void 0:s.active_source.metadata)??{},k=s==null?void 0:s.active_source.live_credentials,x=r.map(b=>{const g=is[b],C=s==null?void 0:s.available_connectors.find(I=>I.source_type===b),L=o===b,F=(C==null?void 0:C.connection_status)==="active"?"Aktif":(C==null?void 0:C.connection_status)==="configured"?"Siap":(C==null?void 0:C.connection_status)==="pending_oauth"?"Perlu Token":L?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${L?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${l(g.title)}</strong>
            <span class="badge ${(C==null?void 0:C.connection_status)==="active"||L?"is-ok":"is-warn"}">${l(F)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${l(g.desc)}</p>
          <button
            type="button"
            class="btn ${L?"btn-primary":""}"
            style="width:100%;"
            data-src-mode="${b}"
            ${!a||n||L?"disabled":""}
          >
            ${L?"Sumber Aktif":"Aktifkan Mode Ini"}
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
                            ${d.valid_preview.slice(0,6).map(b=>`<tr><td>${l(String(b.local_account_name??b.local_account_code??""))}</td><td>${l(String(b.group_account_code??""))}</td><td class="num">${l(N(String(b.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&d.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${l(d.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",y=(s==null?void 0:s.oauth_connections)??{},$=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${["accurate_online","mekari_jurnal"].map(b=>{const g=y[b],C=b==="accurate_online"?"Accurate Online":"Mekari Jurnal",L=g!=null&&g.connected?`<span class="badge is-ok">${g.mode==="sandbox"?"Sandbox Aktif":"OAuth Aktif"}</span>`:'<span class="badge">Belum Tersambung</span>';return`
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${C}</strong>
                  ${L}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${g!=null&&g.connected?`<button type="button" class="btn btn-primary" data-erp-check="${b}" style="flex:1;">Tarik Neraca Saldo</button>
                         <button type="button" class="btn" data-erp-disconnect="${b}">Putuskan</button>`:`<button type="button" class="btn btn-soft" data-erp-sandbox="${b}" style="flex:1;">Aktifkan Mode Sandbox</button>
                         <button type="button" class="btn" data-erp-check="${b}">Uji Koneksi</button>`}
                </div>
              </div>`}).join("")}
        ${c?`<p class="subline" style="margin-top:8px;"><strong>${l(c.provider??c.source_type)} (${l(c.connection_status)}):</strong> ${l(c.message)}</p>`:""}
      </div>
    `:"",E=s&&s.coa_mappings.length>0?`<div class="plan-source-subbox">
          <h3>Pemetaan COA Aktif (${s.coa_mappings.length} akun)</h3>
          <div class="table-scroll" style="margin-top:6px; max-height:170px; overflow-y:auto;">
            <table>
              <thead><tr><th>Akun Lokal</th><th>Kode GRP</th></tr></thead>
              <tbody>
                ${s.coa_mappings.slice(0,8).map(b=>`<tr><td>${l(b.local_account_code)} ${l(b.local_account_name)}</td><td><strong>${l(b.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"",_=e.planLiveSyncBusy,w=String(p.data_kind??"daily_cash")==="trial_balance"?"trial_balance":"daily_cash",h=!n&&a&&o==="google_sheets_live"?`
      <div class="plan-source-subbox">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <h3 style="margin:0;">Konfigurasi Google Sheets Privat</h3>
          <span class="badge ${k!=null&&k.has_credentials?"is-ok":"is-warn"}">
            ${k!=null&&k.has_credentials?"Kredensial Tersimpan":"Belum Ada Kredensial"}
          </span>
        </div>
        ${k!=null&&k.client_email?`<p class="subline" style="margin:0 0 8px;">Bagikan izin Viewer spreadsheet ke: <strong>${l(k.client_email)}</strong></p>`:'<p class="subline" style="margin:0 0 8px;">Tempel JSON Service Account Google Cloud atau atur env VERIFAT_GSHEETS_SA_JSON_PATH di server.</p>'}
        <form id="form-live-gsheets" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-gsheets-url">Tautan atau ID Google Sheets</label>
            <input id="inp-gsheets-url" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." value="${l(String(p.spreadsheet_url??p.spreadsheet_id??""))}" ${_?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-range">Rentang Tab</label>
            <input id="inp-gsheets-range" type="text" placeholder="KasHarian!A1:F500" value="${l(String(p.sheet_range??"KasHarian!A1:F500"))}" ${_?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-kind">Jenis Data</label>
            <select id="inp-gsheets-kind" ${_?"disabled":""}>
              <option value="daily_cash" ${w==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${w==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div class="field">
            <label for="inp-gsheets-sa">JSON Service Account (Opsional, Dienkripsi Fernet)</label>
            <textarea id="inp-gsheets-sa" rows="3" placeholder='{"type":"service_account","client_email":"...","private_key":"..."}' ${_?"disabled":""}></textarea>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${_?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="google_sheets_live" data-live-test="1" ${_?"disabled":""}>Uji Koneksi</button>
            <button type="button" class="btn" data-live-sync="google_sheets_live" data-live-test="0" ${_?"disabled":""}>${_?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${u&&u.source_type==="google_sheets_live"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(u.status)}):</strong> ${l(u.message)}</p>`:""}
      </div>
    `:"",S=!n&&a&&o==="local_folder_sync"?`
      <div class="plan-source-subbox">
        <h3>Konfigurasi Folder Sinkronisasi Lokal</h3>
        <p class="subline" style="margin:0 0 8px;">Arahkan ke subfolder relatif di dalam akar izin server (bawaan state/sync_inbox atau env VERIFAT_ALLOWED_SYNC_ROOTS).</p>
        <form id="form-live-local" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-local-folder">Jalur Folder atau Berkas (.csv / .xlsx)</label>
            <input id="inp-local-folder" type="text" placeholder="bu_01_fnb" value="${l(String(p.folder_path??e.entityId))}" ${_?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-local-kind">Jenis Data</label>
            <select id="inp-local-kind" ${_?"disabled":""}>
              <option value="daily_cash" ${w==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${w==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${_?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="local_folder_sync" data-live-test="1" ${_?"disabled":""}>Uji Jalur</button>
            <button type="button" class="btn" data-live-sync="local_folder_sync" data-live-test="0" ${_?"disabled":""}>${_?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${u&&u.source_type==="local_folder_sync"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(u.status)}):</strong> ${l(u.message)}</p>`:""}
      </div>
    `:"";return`
    ${n?'<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>':""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${x}
      ${h}
      ${S}
      ${m}
      ${$}
      ${E}
    </div>
  `}function ms(e,a,t){var g,C,L,F,I,R,K,J,Z,Q,X,U,H,ee,ne,j,T,v,B,G,z;if(a.planLoading&&!a.planData){e.innerHTML=li();return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(g=e.querySelector("#btn-plan-retry"))==null||g.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,(C=e.querySelector("#btn-plan-reload"))==null||C.addEventListener("click",()=>void t.onReload());return}const s=Le(a,"edit"),o=Le(a,"approve"),r=n.is_group,d=a.planMode==="budget",c=n.scenarios.find(A=>A.scenario_key===a.planScenarioKey)??n.scenarios[0],u=n.scenarios.find(A=>A.scenario_key==="base")??c,p=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:Qi,k=Array.from({length:12},(A,P)=>{const V=String(P+1).padStart(2,"0");return`${a.planFiscalYear}-${V}`}),x=n.versions.find(A=>A.basis_type==="budget"),m=n.versions.find(A=>A.basis_type==="forecast"),y=d?x?`Anggaran Resmi V${x.version_no} (${qe(x.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:m?`Prakiraan Resmi V${m.version_no} (${qe(m.scenario_key)})`:"Belum Ada Prakiraan Resmi",$=a.planDockTab==="drivers"?us(a,c,s,r):ps(a,s,o,r),E=ns(a),_=E.find(A=>A.key===a.planDraftMethod)??E[0],w=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",h=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",S=d?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",b=d?`Menetapkan skenario ${qe(c.scenario_key,c.scenario_name)} dengan metode ${_.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${qe(c.scenario_key,c.scenario_name)} dengan metode ${_.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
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
                    ${p.map(A=>`<option value="${A}" ${A===a.planFiscalYear?"selected":""}>FY ${A}</option>`).join("")}
                  </select>
                </div>`:`<div class="seg-group" role="group" aria-label="Ritme prakiraan">
                  <button type="button" class="seg-btn" data-plan-cadence="monthly" aria-pressed="${a.planCadence==="monthly"}">Bulanan</button>
                  <button type="button" class="seg-btn" data-plan-cadence="quarterly" aria-pressed="${a.planCadence==="quarterly"}">Triwulanan</button>
                </div>
                <div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-cutoff" style="margin:0;">Batas Aktual</label>
                  <select id="sel-plan-cutoff">
                    ${k.map(A=>`<option value="${A}" ${A===a.planCutoffPeriod?"selected":""}>${A}</option>`).join("")}
                  </select>
                </div>`}
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${["base","upside","downside"].map(A=>`<button type="button" class="seg-btn" data-plan-scen="${A}" aria-pressed="${a.planScenarioKey===A}">${l(it[A])}</button>`).join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${a.planDockOpen}">
            ${a.planDockOpen?"Tutup Panel":"4 Pendorong & Sumber Data"}
          </button>
          ${!r&&o?`<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${a.planSaving?"disabled":""}>${l(S)}</button>`:""}
        </div>
      </div>
    </div>

    ${rs(a,c,u)}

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
              <span class="badge is-accent" id="badge-plan-method-active">${l(_.label)} (Skor ${_.score})</span>
              <span class="badge">${l(y)}</span>
              ${a.planDirty?'<span class="badge is-warn">Belum tersimpan</span>':""}
            </div>
          </div>

          ${!r&&s&&!(a.planMode==="forecast"&&a.planCadence==="quarterly")?`<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${d?"Metode Anggaran":"Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${E.map(A=>`<option value="${l(A.key)}" ${A.key===_.key?"selected":""}>${l(A.label)} (Skor ${A.score}${A.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${w?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${l(h)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${l(_.summary)}</p>
                </div>`:""}

          ${ds(a,c,s,r)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${l(qe(c.scenario_key,c.scenario_name))}</span>
          </div>
          ${os(c.months,d)}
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
        <div id="plan-dock-body">${$}</div>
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
        <h2 id="plan-commit-title">${l(S)}</h2>
        <button type="button" class="btn" id="btn-close-plan-commit">Tutup</button>
      </div>
      <p class="subline" style="margin-bottom:12px;">${l(b)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${a.planFiscalYear}</span><strong>${l(N(c.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${l(N(c.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${l(ie(c.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${l(N(c.summary.ending_cash_idr))}</strong></div>
      </div>
      <form id="form-plan-commit" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="inp-commit-note">Catatan Penetapan (Opsional)</label>
          <input id="inp-commit-note" type="text" maxlength="240" placeholder="Contoh: Disetujui rapat tinjauan manajemen">
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn" id="btn-cancel-plan-commit">Batal</button>
          <button type="submit" class="btn btn-primary" id="btn-confirm-plan-commit" ${a.planSaving?"disabled":""}>
            ${a.planSaving?"Menetapkan...":l(S)}
          </button>
        </div>
      </form>
    </div>
  `,e.querySelectorAll("[data-plan-mode]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.planMode;P&&P!==a.planMode&&t.onSelectMode(P)})}),(L=e.querySelector("#sel-plan-year"))==null||L.addEventListener("change",A=>{const P=Number(A.target.value);P&&t.onSelectFiscalYear(P)}),(F=e.querySelector("#sel-plan-cutoff"))==null||F.addEventListener("change",A=>{const P=A.target.value;P&&t.onSelectCutoff(P)}),e.querySelectorAll("[data-plan-cadence]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.planCadence;P&&P!==a.planCadence&&t.onSelectCadence(P)})}),e.querySelectorAll("[data-plan-scen]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.planScen;P&&t.onSelectScenario(P)})}),(I=e.querySelector("#btn-toggle-plan-dock"))==null||I.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(R=e.querySelector("#btn-close-plan-dock"))==null||R.addEventListener("click",()=>{t.onToggleDock(!1)}),(K=e.querySelector("#plan-dock-backdrop"))==null||K.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.dockTab;P&&t.onSelectDockTab(P)})}),e.querySelectorAll("[data-plan-group]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.planGroup;P&&t.onToggleGroup(P)})}),e.querySelectorAll("[data-plan-drv]").forEach(A=>{A.addEventListener("input",()=>{const P=A.dataset.planDrv;P&&(e.querySelectorAll(`[data-plan-drv="${P}"]`).forEach(V=>{V!==A&&(V.value=A.value)}),t.onChangeDriver(P,A.value))})}),e.querySelectorAll("[data-plan-period]").forEach(A=>{A.addEventListener("change",()=>{const P=A.dataset.planPeriod,V=A.dataset.planField;P&&V&&t.onChangeCellOverride(P,V,A.value)})}),(J=e.querySelector("#sel-plan-method"))==null||J.addEventListener("change",A=>{const P=A.target.value;P&&t.onSelectMethod(P)}),(Z=e.querySelector("#btn-apply-plan-method"))==null||Z.addEventListener("click",()=>{var V,ae;const A=((V=e.querySelector("#sel-plan-method"))==null?void 0:V.value)??a.planDraftMethod,P=(ae=a.planDraftMethodConfig)==null?void 0:ae.incremental;t.onAutoFill(A,(P==null?void 0:P.revenue_uplift_pct)??"5.00",(P==null?void 0:P.opex_inflation_pct)??"2.00")}),(Q=e.querySelector("#btn-open-method-params"))==null||Q.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(A=>{A.addEventListener("input",()=>{var ae;const P=A.dataset.zbbAmt;if(!P)return;t.onChangeZbbPackage(P,"monthly_idr",A.value);const V=e.querySelector("#zbb-total-live");V&&((ae=a.planDraftMethodConfig)!=null&&ae.zbb_total_monthly_idr)&&(V.textContent=`${N(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(A=>{A.addEventListener("input",()=>{const P=A.dataset.zbbJust;P&&t.onChangeZbbPackage(P,"justification",A.value)})}),e.querySelectorAll("[data-flex-field]").forEach(A=>{A.addEventListener("input",()=>{const P=A.dataset.flexField;P&&t.onChangeFlexibleConfig(P,A.value)})}),e.querySelectorAll("[data-inc-field]").forEach(A=>{A.addEventListener("input",()=>{const P=A.dataset.incField;P&&t.onChangeIncrementalConfig(P,A.value)})}),(X=e.querySelector("#btn-plan-save"))==null||X.addEventListener("click",()=>void t.onSaveScenario()),(U=e.querySelector("#btn-save-plan-drivers"))==null||U.addEventListener("click",()=>void t.onSaveScenario()),(H=e.querySelector("#btn-open-plan-commit"))==null||H.addEventListener("click",()=>t.onToggleCommitModal(!0)),(ee=e.querySelector("#btn-close-plan-commit"))==null||ee.addEventListener("click",()=>t.onToggleCommitModal(!1)),(ne=e.querySelector("#btn-cancel-plan-commit"))==null||ne.addEventListener("click",()=>t.onToggleCommitModal(!1)),(j=e.querySelector("#plan-commit-backdrop"))==null||j.addEventListener("click",()=>t.onToggleCommitModal(!1)),(T=e.querySelector("#form-plan-commit"))==null||T.addEventListener("submit",A=>{var ae;A.preventDefault();const P=((ae=e.querySelector("#inp-commit-note"))==null?void 0:ae.value.trim())??"",V=d?"budget":"forecast";t.onCommitVersion(V,P)}),e.querySelectorAll("[data-src-mode]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.srcMode;P&&t.onUpdateSourceMode(P)})}),(v=e.querySelector("#form-live-gsheets"))==null||v.addEventListener("submit",A=>{var ue,he,ke,$e;A.preventDefault();const P=((ue=e.querySelector("#inp-gsheets-url"))==null?void 0:ue.value.trim())??"",V=((he=e.querySelector("#inp-gsheets-range"))==null?void 0:he.value.trim())||"KasHarian!A1:F500",ae=((ke=e.querySelector("#inp-gsheets-kind"))==null?void 0:ke.value)||"daily_cash",se=(($e=e.querySelector("#inp-gsheets-sa"))==null?void 0:$e.value.trim())||null;t.onUpdateSourceMode("google_sheets_live",{metadata:{spreadsheet_url:P,sheet_range:V,data_kind:ae},service_account_json:se})}),(B=e.querySelector("#form-live-local"))==null||B.addEventListener("submit",A=>{var ae,se;A.preventDefault();const P=((ae=e.querySelector("#inp-local-folder"))==null?void 0:ae.value.trim())??"",V=((se=e.querySelector("#inp-local-kind"))==null?void 0:se.value)||"daily_cash";t.onUpdateSourceMode("local_folder_sync",{metadata:{folder_path:P,data_kind:V}})}),e.querySelectorAll("[data-live-sync]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.liveSync,V=A.dataset.liveTest==="1";P&&t.onTriggerLiveSync&&t.onTriggerLiveSync(P,V)})}),(G=e.querySelector("#form-plan-upload"))==null||G.addEventListener("submit",A=>{var he,ke;A.preventDefault();const P=e.querySelector("#inp-upload-file"),V=((he=e.querySelector("#inp-upload-format"))==null?void 0:he.value)??"auto",ae=(ke=P==null?void 0:P.files)==null?void 0:ke[0];if(!ae){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,V,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const se=/\.xlsx?$/i.test(ae.name),ue=new FileReader;ue.onload=()=>{if(se){const $e=String(ue.result??""),_e=$e.includes(",")?$e.split(",")[1]:$e;t.onUploadPreview(ae.name,V,a.planCutoffPeriod,null,_e)}else t.onUploadPreview(ae.name,V,a.planCutoffPeriod,String(ue.result??""),null)},se?ue.readAsDataURL(ae):ue.readAsText(ae)}),(z=e.querySelector("#btn-commit-upload"))==null||z.addEventListener("click",A=>{const P=A.currentTarget.dataset.batchId;P&&t.onCommitUpload(P)}),e.querySelectorAll("[data-erp-check]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.erpCheck;P&&t.onSyncErp(P)})}),e.querySelectorAll("[data-erp-sandbox]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.erpSandbox;P&&t.onConnectErpSandbox&&t.onConnectErpSandbox(P)})}),e.querySelectorAll("[data-erp-disconnect]").forEach(A=>{A.addEventListener("click",()=>{const P=A.dataset.erpDisconnect;P&&t.onDisconnectErpOAuth&&t.onDisconnectErpOAuth(P)})}),ut(e)}const bs=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Pajak",label:"5. Laporan Pajak"},{key:"Proyeksi_Kas",label:"6. Proyeksi Kas"}],Pt={Tinggi:0,Sedang:1,Pantau:2},gs={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function me(e,a){return e.sections.find(t=>t.key===a)}function de(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function Ae(e,a){for(const t of a){const n=de(e,t);if(n)return n}}function pt(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function fa(e){const a=M(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function Da(e,a){var n,s,o,r,d,c,u;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(p=>p.kind==="total"||p.kind==="delta"))return a.profit_flow;const t=me(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((s=de(t,"GRP-4100"))==null?void 0:s.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:fa((o=de(t,"GRP-5100"))==null?void 0:o.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:fa((r=de(t,"GRP-5900"))==null?void 0:r.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:fa((d=de(t,"GRP-6100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:fa((c=de(t,"GRP-7100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((u=de(t,"GRP-NI"))==null?void 0:u.value)??null,kind:"total"}]}function la(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function za(e){var s;if(!e)return null;const a=M(e.bva_pct);if(a!==null)return a;const t=M(la(e)),n=M((s=e.fof_series)==null?void 0:s[0]);if(t!==null&&n!==null){const o=t-n;if(Math.abs(o)>.01)return n/Math.abs(o)*100}return null}function ve(e,a,t,n="IDR",s){const o=s&&"overrideVal"in s?s.overrideVal:(t==null?void 0:t.value)??null,r=(t==null?void 0:t.unit)??n,d=s&&"overridePct"in s?s.overridePct:(t==null?void 0:t.bva_pct)??null,c=(t==null?void 0:t.bva_pct_unit)??(r==="%"?"pp":"%"),u=je(t),p=ce(d,!0,u),k=(s==null?void 0:s.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:s==null?void 0:s.shortTitle,valueText:re(o,r),badgeText:s==null?void 0:s.badgeText,badgeClass:s==null?void 0:s.badgeClass,footHtml:`${l(k)} <span class="${p}">${l(ie(d,!0,c))}</span>`}}function fs(e,a){return`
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
  `}function vs(e,a,t){var c,u,p,k,x;const n=(m,y)=>{m.some($=>$.key===y.key)||m.push(y)};if(e==="Ringkasan"){const m=me(a,"Laba_Rugi"),y=me(a,"Arus_Kas"),$=me(a,"Neraca"),E=me(a,"Pajak"),_=(c=a.comparison)==null?void 0:c.neraca_3p,w=Ae(m,["GRP-NM","GRP-NPM"]),h=w!=null&&w.value&&w.value!=="n.a."?`Margin ${ie(w.value)}`:void 0,S=[];n(S,ve("GRP-4100","Pendapatan Usaha",de(m,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(S,ve("GRP-NI","Laba Bersih",de(m,"GRP-NI"),"IDR",{badgeText:h,badgeClass:"is-ok"})),n(S,ve("CF-END","Kas Akhir",de(y,"CF-END"),"IDR",{badgeText:"Likuid"})),n(S,ve("BS-TA","Total Aset",de($,"BS-TA"),"IDR",{badgeText:"Neraca"}));const b=[["GRP-GP","Laba Kotor",de(m,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",de(m,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",de(m,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",w,"%"],["CF-CFO","Arus Kas Operasi (CFO)",de(y,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",Ae($,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",Ae($,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",de(E,"TX-TTC"),"IDR"]];for(const[g,C,L,F]of b)if(L)n(S,ve(g,C,L,F));else if(_&&(g==="BS-TL"||g==="BS-TE")){const I=g==="BS-TL"?"GRP-2000":"GRP-3000",R=_.rows[I];R&&R.length>0&&n(S,ve(g,C,void 0,"IDR",{overrideVal:R[R.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:S}}if(e==="Laba_Rugi"){const m=me(a,"Laba_Rugi"),y=Ae(m,["GRP-NM","GRP-NPM"]),$=(y==null?void 0:y.key)??"GRP-NM",E=[];for(const _ of(m==null?void 0:m.rows)??[]){const w=_.key==="GRP-4100",h=_.key==="GRP-4100"?"Pendapatan Usaha":_.key==="GRP-EBIT"?"Laba Usaha (EBIT)":_.key==="GRP-NI"?"Laba Bersih":_.key==="GRP-NM"||_.key==="GRP-NPM"?"Margin Laba Bersih":_.label;n(E,ve(_.key,h,_,_.unit,{badgeText:w?"Utama":void 0,badgeClass:w?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",$],catalog:E}}if(e==="Arus_Kas"){const m=me(a,"Arus_Kas"),y=[];for(const $ of(m==null?void 0:m.rows)??[]){const E=$.key==="CF-CFO"?"Arus Kas Operasi (CFO)":$.key==="CF-CFI"?"Arus Kas Investasi (CFI)":$.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":$.key==="CF-END"?"Saldo Kas Akhir":$.label;n(y,ve($.key,E,$,$.unit,{badgeText:$.key==="CF-CFO"?"Operasi":void 0,badgeClass:$.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:y}}if(e==="Neraca"){const m=me(a,"Neraca"),y=(u=a.comparison)==null?void 0:u.neraca_3p,$=M((p=de(m,"BS-TA"))==null?void 0:p.value),E=M((k=de(m,"BS-TLE"))==null?void 0:k.value),_=$!==null&&E!==null?$-E:null,w=_!==null&&Math.abs(_)<.01,h=_!==null&&$!==null&&Math.abs($)>.01?_/Math.abs($)*100:null,S=[];n(S,ve("BS-TA","Total Aset",de(m,"BS-TA"),"IDR",{badgeText:w?"Seimbang":"Perlu Cek",badgeClass:w?"is-ok":"is-warn"})),n(S,ve("BS-TLE","Total Liabilitas dan Ekuitas",de(m,"BS-TLE"),"IDR"));const b=Ae(m,["BS-TE","GRP-3000"]);let g="";if(b)g=b.key,n(S,ve(b.key,"Total Ekuitas",b,b.unit));else if((x=y==null?void 0:y.rows["GRP-3000"])!=null&&x.length){g="GRP-3000";const L=y.rows["GRP-3000"];n(S,ve("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:L[L.length-1],overridePct:null}))}n(S,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:N(_),badgeText:w?"Cocok":"Selisih",badgeClass:w?"is-ok":"is-warn",footHtml:`${l(ie(h))} dari total aset`});for(const L of(m==null?void 0:m.rows)??[]){const F=ca(L.key,m,y==null?void 0:y.row_labels);n(S,ve(L.key,F,L,L.unit))}if(y)for(const[L,F]of Object.entries(y.rows)){if(L==="GRP-1000"||L==="GRP-2300"||L==="BS-TA"||L==="BS-TLE"||L==="GRP-1110"&&S.some(Q=>Q.key==="BS-CASH"))continue;const I=ca(L,m,y.row_labels),R=F.length>0?F[F.length-1]:null,K=F.length>1?M(F[F.length-2]):null,J=M(R),Z=J!==null&&K!==null&&Math.abs(K)>.01?(J-K)/Math.abs(K)*100:null;n(S,ve(L,I,void 0,"IDR",{overrideVal:R,overridePct:Z,pctPrefix:"Periode"}))}return{defaultKeys:g?["BS-TA","BS-TLE",g,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:S}}if(e==="Proyeksi_Kas"){const m=me(a,"Proyeksi_Kas"),y=Ae(m,["CP-END","CP-CLOSE"])??(m==null?void 0:m.rows.find(L=>/akhir|close|end/i.test(L.key)||/akhir/i.test(L.label))),$=Ae(m,["CP-FLR","CP-FLOOR"])??(m==null?void 0:m.rows.find(L=>/floor|flr|lantai|aman/i.test(L.key)||/lantai|batas aman/i.test(L.label))),E=Ae(m,["CP-BUF"])??(m==null?void 0:m.rows.find(L=>/buf|penyangga|selisih/i.test(L.key)||/penyangga|selisih/i.test(L.label))),_=la(y),w=la($),h=la(E),S=M(h)!==null&&M(w)!==null&&(M(w)??0)>0?(M(h)??0)/(M(w)??1)*100:null,b=(M(h)??0)>=0,g=[],C=[];y&&(C.push(y.key),n(g,ve(y.key,"Proyeksi Kas Akhir (Bulan +1)",y,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:b?"Aman":"Waspada",badgeClass:b?"is-ok":"is-warn",overrideVal:_,overridePct:za(y),pctPrefix:"FoF"}))),$&&(C.push($.key),n(g,ve($.key,"Batas Aman Kas 14 Hari",$,"IDR",{overrideVal:w,overridePct:za($),pctPrefix:"FoF"}))),E&&(C.push(E.key),n(g,ve(E.key,"Selisih dari Batas Aman",E,"IDR",{overrideVal:h,overridePct:S,pctPrefix:b?"Di atas batas aman":"Di bawah batas aman"})));for(const L of(m==null?void 0:m.rows)??[]){const F=L.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(g,ve(L.key,F,L,L.unit,{overrideVal:la(L),overridePct:za(L),pctPrefix:"FoF"})),C.length<4&&!C.includes(L.key)&&C.push(L.key)}return{defaultKeys:C,catalog:g}}const s=me(a,"Pajak"),o=[],r=[],d=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const m of(s==null?void 0:s.rows)??[]){const y=m.key==="TX-TTC"?"Total Kontribusi Pajak":m.key==="TX-PPH"?"Estimasi PPh Badan":m.key==="TX-PPN-NET"?"PPN Neto":m.label;n(o,ve(m.key,y,m,m.unit,{badgeText:m.key==="TX-TTC"?"Estimasi Internal":m.filing_status??void 0}))}for(const m of d)o.some(y=>y.key===m)&&r.push(m);for(const m of o)r.length<4&&!r.includes(m.key)&&r.push(m.key);return{defaultKeys:r,catalog:o}}function Sn(e,a,t,n){const{defaultKeys:s,catalog:o}=vs(a,t,n),r=Math.min(4,o.length),d=ot(e.kpiSlots,a,o,s,r),c=new Map(o.map(p=>[p.key,p])),u=d.map(p=>c.get(p)).filter(p=>!!p);return{catalog:o,defaultKeys:s,activeKeys:d,items:u}}function ys(e){const a=e.row_type??e.kind??"unit";return{row_key:e.row_key??e.key??e.entity_id??e.label,label:e.label,row_type:a,revenue_idr:e.revenue_idr!==void 0?e.revenue_idr:e.revenue??null,revenue_share_pct:e.revenue_share_pct??null,net_income_idr:e.net_income_idr!==void 0?e.net_income_idr:e.net_income??null,net_margin_pct:e.net_margin_pct??null,ending_cash_idr:e.ending_cash_idr!==void 0?e.ending_cash_idr:e.ending_cash??null}}function xn(e){var m,y,$,E,_;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix.map(ys);const a=me(e,"Ringkasan_Grup"),t=me(e,"Laba_Rugi"),n=me(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const s=new Map;let o=null;for(const w of a.rows){const h=M(w.value);if(/eliminasi/i.test(w.key)||/eliminasi/i.test(w.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(w.key)||/pendapatan/i.test(w.label))&&(o=h!==null?-Math.abs(h):null);continue}if(/consolidated|konsolidasi|total/i.test(w.key))continue;const b=((m=w.label.split(/\s*[-:|]\s*/)[0])==null?void 0:m.trim())||w.label,g=s.get(b)??{label:b,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(w.key)||/pendapatan/i.test(w.label)?g.rev=h:/laba|net|ni/i.test(w.key)||/laba bersih/i.test(w.label)?g.ni=h:(/kas|cash/i.test(w.key)||/kas akhir/i.test(w.label))&&(g.cash=h),s.set(b,g)}const r=Array.from(s.values());if(r.length===0)return[];const d=r.reduce((w,h)=>w+(h.rev??0),0),c=M((y=de(t,"GRP-4100"))==null?void 0:y.value)??M(($=de(a,"consolidated_revenue"))==null?void 0:$.value)??d+(o??0),u=M((E=de(t,"GRP-NI"))==null?void 0:E.value)??r.reduce((w,h)=>w+(h.ni??0),0),p=M((_=de(n,"CF-END"))==null?void 0:_.value)??r.reduce((w,h)=>w+(h.cash??0),0),k=d>0?d:c>0?c:null,x=r.map((w,h)=>({row_key:`unit_${h+1}`,label:w.label,row_type:"unit",revenue_idr:w.rev!==null?w.rev.toFixed(2):null,revenue_share_pct:w.rev!==null&&k?(w.rev/k*100).toFixed(2):null,net_income_idr:w.ni!==null?w.ni.toFixed(2):null,net_margin_pct:w.ni!==null&&w.rev&&Math.abs(w.rev)>.01?(w.ni/w.rev*100).toFixed(2):null,ending_cash_idr:w.cash!==null?w.cash.toFixed(2):null}));return x.push({row_key:"eliminations",label:"Eliminasi Antarunit",row_type:"elimination",revenue_idr:o!==null?o.toFixed(2):"0.00",revenue_share_pct:null,net_income_idr:"0.00",net_margin_pct:null,ending_cash_idr:"0.00"}),x.push({row_key:"total_consolidated",label:"Total Konsolidasi",row_type:"total",revenue_idr:c.toFixed(2),revenue_share_pct:"100.00",net_income_idr:u.toFixed(2),net_margin_pct:Math.abs(c)>.01?(u/c*100).toFixed(2):null,ending_cash_idr:p.toFixed(2)}),x}function wn(e,a=!1,t=!0){const n=a?'class="print-table"':"",s=t?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",o=t?"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.":"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh cabang di bawah unit ini.",r=t?"Konsolidasi Grup":"Sub-Konsolidasi Unit",d=t?"Matriks Kontribusi Unit dan Eliminasi":"Matriks Kontribusi Cabang Unit Bisnis",c=t?"Unit / Pos":"Cabang / Pos",u=e.map(k=>{const x=k.row_type==="total"?"is-total":"",m=k.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(ie(k.revenue_share_pct))}</td>`,y=k.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(ie(k.net_margin_pct))}</td>`;return`
        <tr class="${x}">
          <th scope="row" class="${a?"":"sticky-col"}">${l(k.label)}</th>
          <td class="num">${l(N(k.revenue_idr))}</td>
          ${m}
          <td class="num">${l(N(k.net_income_idr))}</td>
          ${y}
          <td class="num">${l(N(k.ending_cash_idr))}</td>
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
          <p class="subline">${l(o)}</p>
        </div>
        <span class="badge">${l(r)}</span>
      </div>
      <div class="table-scroll">${p}</div>
    </article>
  `}function Oe(e,a,t){const n=pt(e,t),s=new Map(((a==null?void 0:a.rows)??[]).map(o=>[o.key,o]));return n.length===0?`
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
  `}function En(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Pajak","Proyeksi_Kas"],n=[];for(const s of t){const o=me(a,s),r=new Map(((o==null?void 0:o.rows)??[]).map(d=>[d.key,d]));for(const d of pt(e,s)){const c=r.get(d.evidence),u=c?`${c.label}: ${re(c.value,c.unit)}`:d.evidence||"Rujukan belum dipilih";n.push({sectionKey:s,item:d,evidenceText:u})}}return n.sort((s,o)=>(Pt[s.item.priority]??9)-(Pt[o.item.priority]??9)),n.slice(0,3)}function Ct(e,a,t){const n=En(e,a),s=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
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
                  <span class="badge">${l(gs[o])}</span>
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
  `}function na(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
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
            ${e.rows.map(s=>{var d;const o=((d=s.fof_series)==null?void 0:d[0])??null,r=ce(o,!0,je(s));return`
                  <tr>
                    <th scope="row" class="sticky-col">${l(s.label)}</th>
                    ${n.map((c,u)=>{var p;return`<td class="num">${l(re(((p=s.series)==null?void 0:p[u])??null,s.unit))}</td>`}).join("")}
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
          ${e.rows.map(n=>{const s=je(n),o=ce(n.delta,!0,s),r=ce(n.bva_pct,!0,s),d=ce(n.yoy_pct,!0,s),c=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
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
  `}const hs=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],ks=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],_s=new Set(["CF-CFO","CF-NET","CF-END"]),$s=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function Ss(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=hs[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function xs(e){const a=M(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function ws(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function Wa(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const s=(n=a.comparison)==null?void 0:n.neraca_3p;if(s&&s.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${s.labels.map(o=>`<th class="num">${l(o)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(s.rows).map(([o,r])=>`<tr class="${o==="GRP-1000"||o==="GRP-2000"||o==="GRP-3000"||o==="GRP-2300"||o==="BS-TA"||o==="BS-TLE"?"is-total":""}"><th>${l(ca(o,e,s.row_labels))}</th>${r.map(d=>`<td class="num ${d===null?"val-na":""}">${l(N(d))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const s=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${s.map(o=>`<th class="num">${l(Ss(o))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(o=>{const r=ws(o),d=$s.has(o.key)?"is-total":"",c=s.map((u,p)=>{var x;const k=((x=o.series)==null?void 0:x[p])??null;if(o.unit==="IDR"){const m=xs(k);return`<td class="num ${k===null?"val-na":""}">${l(m)}</td>`}return`<td class="num ${k===null?"val-na":""}">${l(re(k,o.unit))}</td>`}).join("");return`<tr class="${d}"><td>${l(r)}</td>${c}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const s=new Map(e.rows.map(d=>[d.key,d])),o=ks.map(d=>s.get(d)).filter(d=>!!d);return`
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
          ${(o.length>0?o:e.rows).map(d=>{const c=d.bva_pct_unit??(d.unit==="%"?"pp":"%"),u=ce(d.bva_pct??null,!0,je(d));return`<tr class="${_s.has(d.key)?"is-total":""}"><td>${l(d.label)}</td><td class="num">${l(re(d.value,d.unit))}</td><td class="num">${l(re(d.budget??null,d.unit))}</td><td class="num ${u}">${l(ie(d.bva_pct??null,!0,c))}</td></tr>`}).join("")}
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
        ${e.rows.map(s=>{const o=s.bva_pct_unit??(s.unit==="%"?"pp":"%"),r=ce(s.bva_pct??null,!0,je(s));return`<tr><td>${l(s.label)}</td><td class="num">${l(re(s.value,s.unit))}</td><td class="num">${l(re(s.budget??null,s.unit))}</td><td class="num ${r}">${l(ie(s.bva_pct??null,!0,o))}</td>${t?`<td>${s.filing_status?l(s.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function Es(e,a,t,n,s="all"){var x;const o=Ie(e),r=a.period_progress,d=n?`Laporan Resmi Direksi (Versi ${n.version})`:r!=null&&r.is_open?`Pratinjau Sementara (${r.mode} s.d. ${be(r.as_of)})`:`Pratinjau Laporan Resmi (Revisi ${((x=e.workspace)==null?void 0:x.revision)??0})`,c=`${(o==null?void 0:o.entity_name)??e.entityId} | ${Ge(e.period,e.cycle)} | Siklus ${Ze(e.cycle)}`,u=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Pajak",title:"5. Laporan Pajak",key:"Pajak"},{chapter:"Proyeksi_Kas",title:"6. Proyeksi Kas",key:"Proyeksi_Kas"}],p=!!(o!=null&&o.is_group);return(s==="chapter"?u.filter(m=>m.chapter===e.repChapter):u).map(m=>{var g,C,L;const y=Sn(e,m.chapter,a,p),$=y.items.length>0?fs(y.items[0],y.items.slice(1)):"";if(m.key==="Ringkasan"){const F=!!(a.has_children&&!p),I=En(t,a),R=p||F?xn(a):[],K=p?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",J=Da(a,n),Z=(g=a.comparison)==null?void 0:g.trend_series,Q=p||F?R.length>0?`<h3 class="print-section-title">${l(K)}</h3>${wn(R,!0,p)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${Ba(J,e.repWaterfallIdx,!0)}
              </div>
              ${Z?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(Z.title_suffix)})</h3>${Qe(Z,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${p?"is-compact-chapter":""}" data-print-chapter="${m.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(m.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${$}
              ${Q}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${p?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${I.length?`<ul>${I.map(X=>`<li><strong>${l(X.item.topic)}:</strong> ${l(X.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${I.length?`<ul>${I.map(X=>`<li><strong>${l(X.item.pic_target)}:</strong> ${l(X.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const E=me(a,m.key),_=pt(t,m.key);let w="";if(m.key==="Laba_Rugi"){const F=Da(a,n),I=(C=a.comparison)==null?void 0:C.trend_series;w=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${Ba(F,e.repWaterfallIdx,!0)}
            </div>
            ${I?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(I.title_suffix)})</h3>${Qe(I,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(m.key==="Arus_Kas"){const F=(L=a.comparison)==null?void 0:L.trend_series;F&&(w=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${l(F.title_suffix)})</h3>${Qe(F,e.repTrendIdx,"cfo",!0)}</div>`)}else if(m.key==="Proyeksi_Kas"){const F=(E==null?void 0:E.period_ids)??[],I=Ae(E,["CP-END","CP-CLOSE"]),R=Ae(E,["CP-FLR","CP-FLOOR"]);w=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${yn(F,(I==null?void 0:I.series)??[],(R==null?void 0:R.series)??[],!0)}</div>`}const h=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${_.length?`<ul>${_.map(F=>`<li><strong>${l(F.topic)}:</strong> ${l(F.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${_.length?`<ul>${_.map(F=>`<li><strong>${l(F.pic_target)}:</strong> ${l(F.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(m.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${m.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(m.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${$}
              <div class="print-projection-body">
                <div class="print-projection-table">${Wa(E,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${w}</div>
                  <div class="print-projection-findings">${h}</div>
                </div>
              </div>
            </div>
          </section>
        `;const S=w.trim().length>0,b=m.key==="Neraca"||m.key==="Pajak";return S?`
          <section class="print-chapter" data-print-chapter="${m.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(m.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${$}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${Wa(E,a)}
                  ${h}
                </div>
                <div class="print-col-side">
                  ${w}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${b?"is-compact-chapter":""}" data-print-chapter="${m.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${l(m.title)}</h2><div class="print-meta">${l(c)}</div></div>
              <div class="print-meta">${l(d)}</div>
            </div>
            ${$}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${Wa(E,a)}</div>
              <div class="print-col-side">${h}</div>
            </div>
          </div>
        </section>
      `}).join("")}function As(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const s=e.repSelectedPubId?e.repPublication:null;if(!(s?s.pdf:e.pdfPref))return t.innerHTML="",!1;const r=s?s.report:n.report,d=s?s.draft:e.draft;return t.innerHTML=Es(e,r,d,s,a),!0}function Ps(e,a,t){var F,I,R,K,J,Z,Q,X,U,H,ee,ne,j;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML=ni();return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const s=a.repSelectedPubId?a.repPublication:null,o=s?s.report:n.report,r=s?s.draft:a.draft,d=Ie(a),c=!!(d!=null&&d.is_group),u=!!(o.has_children&&!c),p=o.reporting_scope==="pnl_cash_only",k=Le(a,"publish"),x=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(T=>T.revision===n.revision&&T.pdf===a.pdfPref&&T.ready))??null,m=s?void 0:o.period_progress,y=!!(m!=null&&m.is_open),$=(F=n.report.period_progress)!=null&&F.publish_blocked?n.report.period_progress.message||"Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.":n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":x?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",E=s?s.pdf:a.pdfPref,_=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(T=>`<button type="button" class="seg-btn" data-pub-id="${l(T.id)}" aria-pressed="${a.repSelectedPubId===T.id}">Versi ${T.version}${T.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),w=bs.map(T=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${T.key}" aria-selected="${a.repChapter===T.key}">${l(T.label)}</button>`).join(""),h=s!=null&&s.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${s.version} diterbitkan pada ${l(be(s.verified_at))}.</div>`:"",S=y&&m?(()=>{const T=Math.min(100,Math.max(0,Math.round((Number(m.progress_ratio)||0)*100)));return`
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
                  <span>${m.elapsed_days}/${m.total_days} hari (${T}%)</span>
                </div>
                <div class="open-period-bar">
                  <div class="open-period-bar-fill" style="width:${T}%;"></div>
                </div>
              </div>
            </div>
          `})():"",b=E?"":`<div class="feedback-banner is-warn">
        ${s&&!s.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let g="",C=null;if(a.repPubLoading)g=ti();else if(a.repPubError)g=`<div class="state-box" role="alert"><p>${l(a.repPubError)}</p></div>`;else{const T=Sn(a,a.repChapter,o,c);C={scopeKey:a.repChapter,catalog:T.catalog,defaultKeys:T.defaultKeys,activeKeys:T.activeKeys};const v=Gt(a.repChapter,T.catalog,T.activeKeys);if(a.repChapter==="Ringkasan")if(c||u){const B=xn(o);g=`
          ${v}
          ${B.length>0?wn(B,!1,c):""}
          ${Ct(r,o,c)}
        `}else{const B=Da(o,s),G=(I=o.comparison)==null?void 0:I.trend_series;g=`
          ${v}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${Ba(B,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${l((G==null?void 0:G.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${Qe(G,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${Ct(r,o,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const B=me(o,"Laba_Rugi"),G=Da(o,s),z=(R=o.comparison)==null?void 0:R.trend_series;g=`
        ${v}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${Ba(G,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${l((z==null?void 0:z.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${Qe(z,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${na(B)}
        </article>

        ${Oe(r,B,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const B=me(o,"Arus_Kas"),G=(K=o.comparison)==null?void 0:K.trend_series;g=`
        ${v}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${l((G==null?void 0:G.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${Qe(G,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${na(B)}
        </article>

        ${Oe(r,B,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const B=me(o,"Neraca"),G=(J=o.comparison)==null?void 0:J.neraca_3p,z=!!(G&&G.labels.length>0),A=z&&a.repNeracaView==="posisi",P=A&&G?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${G.labels.map(V=>`<th scope="col" class="num">${l(V)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(G.rows).map(([V,ae])=>`
                      <tr class="${V==="GRP-1000"||V==="GRP-2000"||V==="GRP-3000"||V==="GRP-2300"||V==="BS-TA"||V==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${l(ca(V,B,G.row_labels))}</th>
                        ${ae.map(se=>`<td class="num ${se===null?"val-na":""}">${l(N(se))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:na(B);g=p?`
          ${v}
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
          ${Oe(r,B,"Neraca")}
        `:`
        ${v}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${A?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${z?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${P}
        </article>

        ${Oe(r,B,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const B=me(o,"Proyeksi_Kas"),G=(B==null?void 0:B.period_ids)??[],z=Ae(B,["CP-END","CP-CLOSE"])??(B==null?void 0:B.rows.find(P=>/akhir|close|end/i.test(P.key)||/akhir/i.test(P.label))),A=Ae(B,["CP-FLR","CP-FLOOR"])??(B==null?void 0:B.rows.find(P=>/floor|flr|lantai|aman/i.test(P.key)||/lantai|batas aman/i.test(P.label)));g=`
        ${v}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${yn(G,(z==null?void 0:z.series)??[],(A==null?void 0:A.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${na(B)}
        </article>

        ${Oe(r,B,"Proyeksi_Kas")}
      `}else{const B=me(o,"Pajak"),G=((B==null?void 0:B.rows)??[]).filter(z=>z.key.startsWith("PAID-"));g=p?`
          ${v}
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
          ${Oe(r,B,"Pajak")}
        `:`
        ${v}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${na(B)}
          ${G.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${G.length} jenis pajak).</p>`:""}
        </article>

        ${Oe(r,B,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${_}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${k?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${$?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${E?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${E?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${E?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${E?"":"disabled"}>Cetak Paket 6 Bab</button>
          ${s?'<button type="button" class="btn no-print" id="btn-export-xlsx">Unduh Excel (.xlsx)</button>':""}
          ${k&&s?'<button type="button" class="btn no-print" id="btn-rep-wa-toggle">Ringkasan WA</button>':""}
        </div>
      </div>
      ${k&&$?`<p class="subline" style="margin-top:8px;">${l($)}</p>`:""}
      ${k&&s&&a.repWaPanelOpen?`<div class="no-print" id="panel-rep-wa" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:10px;">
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

    ${S}
    ${p?`<div class="feedback-banner is-info" id="reporting-branch-scope-banner" role="status"><strong>Cakupan Cabang: Laba Rugi dan Kas.</strong> Neraca dan estimasi Pajak dikonsolidasikan pada ${l(o.parent_entity_name||"Unit Induk")}.</div>`:""}
    ${h}
    ${b}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${w}
      </div>
    </nav>

    ${g}
    ${ln(a)}
  `,C&&zt({root:e,scopeKey:C.scopeKey,catalog:C.catalog,defaultKeys:C.defaultKeys,activeKeys:C.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(T=>{T.addEventListener("click",()=>{const v=T.dataset.pubId||null;t.onSelectPublication(v)})}),e.querySelectorAll("[data-rep-ch]").forEach(T=>{T.addEventListener("click",()=>{const v=T.dataset.repCh;v&&t.onSelectChapter(v)})}),e.querySelectorAll("[data-neraca-view]").forEach(T=>{T.addEventListener("click",()=>{const v=T.dataset.neracaView;v&&t.onSelectNeracaView(v)})}),e.querySelectorAll("[data-print-orient]").forEach(T=>{T.addEventListener("click",()=>{const v=T.dataset.printOrient;v&&E&&t.onSelectPrintOrientation(v)})});const L=e.querySelector('[data-rep-ch][aria-selected="true"]');L&&typeof L.scrollIntoView=="function"&&L.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(T=>{T.addEventListener("click",()=>{t.onSelectTrendIdx(Number(T.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(T=>{T.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(T.dataset.wfIdx??0))})}),(Z=e.querySelector("#btn-publish-report"))==null||Z.addEventListener("click",()=>{x&&t.onPublish(x.id)}),(Q=e.querySelector("#btn-print-chapter"))==null||Q.addEventListener("click",()=>{E&&t.onTriggerPrint("chapter")}),(X=e.querySelector("#btn-print-all"))==null||X.addEventListener("click",()=>{E&&t.onTriggerPrint("all")}),(U=e.querySelector("#btn-rep-wa-toggle"))==null||U.addEventListener("click",()=>{var T;(T=t.onToggleWaPanel)==null||T.call(t)}),(H=e.querySelector("#chk-rep-wa-approved"))==null||H.addEventListener("change",T=>{var v;(v=t.onToggleWaApproved)==null||v.call(t,T.currentTarget.checked)}),(ee=e.querySelector("#btn-rep-wa-preview"))==null||ee.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!0)}),(ne=e.querySelector("#btn-rep-wa-send"))==null||ne.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!1)}),(j=e.querySelector("#btn-export-xlsx"))==null||j.addEventListener("click",()=>{s&&t.onDownloadXlsx&&t.onDownloadXlsx(s.id,s.version)}),Fa(e,t.onOpenDrilldown,t.onCloseDrilldown),ut(e)}const ja=document.getElementById("app"),i=Wt();let va=0,ya=0,ha=0,Je=0,ka=0,_a=0,$a=0,Sa=0,xa=0,Ca=null,oa=null,ea=null,Ce=null;function La(){Ca!==null&&(window.clearInterval(Ca),Ca=null)}function An(){oa!==null&&(window.clearTimeout(oa),oa=null)}function Lt(){try{return new Intl.DateTimeFormat("id-ID",{hour:"2-digit",minute:"2-digit"}).format(new Date)}catch{return""}}function D(e,a){i.feedback={tone:e,text:a}}function lt(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function Pn(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function Cs(e){const a=document.getElementById("print-report");if(!a)return;Pn();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const s=e==="landscape"?193:280,o=s*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(r=>{const d=r.querySelector(".print-chapter-fit");if(!d)return;const c=Math.max(d.scrollHeight,d.getBoundingClientRect().height);if(c>o&&c>0){const u=Math.max(.48,Math.min(1,(o-2)/c));d.style.transform=`scale(${u.toFixed(4)})`,d.style.transformOrigin="top left",d.style.width=`${(100/u).toFixed(3)}%`,r.style.height=`${s}mm`,r.style.overflow="hidden",r.dataset.printScale=u.toFixed(4)}else r.style.maxHeight=`${s}mm`,r.style.overflow="hidden",r.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function Tt(e,a){a?i.kpiSlots[e]=a:delete i.kpiSlots[e],Nn(i.kpiSlots)}function Cn(){La(),An(),ia(null),we();const e=i.demoStatus,a=i.onboardingStatus;Object.assign(i,Wt()),i.demoStatus=e,i.onboardingStatus=a,ea=null;const t=document.getElementById("print-report");t&&(t.innerHTML="")}function Y(e){return e instanceof Fe&&e.status===401?(Cn(),D("error",e.detail),f(),!0):!1}function wa(){const e=Ie(i);if(!e)return;const a=Vt();a.includes(i.cycle)||(i.cycle=a[0]),e.periods.length>0&&(i.period=Ot(i.period,i.cycle,e.periods))}async function Re(){var a;if(!i.session||!i.companyId||!i.entityId)return;const e=++va;i.monLoading=!0,i.monError=null,f();try{const[t,n,s,o,r]=await Promise.all([O.getMonitoringOverview(i.companyId,i.entityId,{start_date:i.monStartDate,end_date:i.monEndDate}),O.getMonitoringPayables(i.companyId,i.entityId,{status:i.monStatusFilter,search:i.monSearch||void 0}),O.getMonitoringInvoiceDrafts(i.companyId,i.entityId,"all").catch(()=>null),O.getMonitoringAr(i.companyId,i.entityId).catch(()=>null),O.getBankRecon(i.companyId,i.entityId).catch(()=>null)]);if(e!==va)return;i.monOverview=t,i.monPayables=n,i.monInvoiceDrafts=s,i.monArAging=o,i.monBankRecon=r;const d=i.monChartMode==="monthly"?((a=t.monthly_series)==null?void 0:a.length)??0:i.monChartMode==="daily"?t.daily_series.length:t.weekly_series.length;i.monChartIdx=Math.max(0,d-1),n.invoices.length>0&&!n.invoices.some(c=>c.invoice_id===i.monSelectedInvoiceId)&&(i.monSelectedInvoiceId=n.invoices[0].invoice_id)}catch(t){if(e!==va||Y(t))return;i.monError=t instanceof Error?t.message:"Gagal memuat data pemantauan kas."}finally{e===va&&(i.monLoading=!1,f())}}const Ls=24,Ee=new Map;function ua(){return`${i.companyId}::${i.entityId}::${i.cycle}::${i.period}`}function we(){Ee.clear()}function Rt(e,a){for(Ee.has(e)&&Ee.delete(e),Ee.set(e,a);Ee.size>Ls;){const t=Ee.keys().next().value;if(t===void 0)break;Ee.delete(t)}}function Bt(e,a){var o,r,d;i.closeChecklist=a,i.workspace=e,i.draft=Gn(e.draft),i.draftDirty=!1,i.conflict409=null,i.simResult=null,i.simError=null,i.lastRun=null,i.repSelectedPubId=null,i.repPublication=null,i.repPubError=null;const t=((r=(o=e.report.comparison)==null?void 0:o.trend_series)==null?void 0:r.labels.length)??0;i.repTrendIdx=Math.max(0,t-1);const n=e.report.sections.some(c=>c.key==="Ringkasan_Grup");i.analystSubTab==="Ringkasan_Grup"&&!n&&(i.analystSubTab="Laba_Rugi");const s=e.report.sections.find(c=>c.key===i.analystSubTab)??e.report.sections[0];i.selectedRowKey=((d=s==null?void 0:s.rows[0])==null?void 0:d.key)??null}async function Ln(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=ua(),a=Ee.get(e);if(!i.closeChecklist)if(a!=null&&a.closeChecklist)i.closeChecklist=a.closeChecklist,f();else{const t=Je;O.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).then(n=>{if(t!==Je||ua()!==e)return;i.closeChecklist=n;const s=Ee.get(e);s&&(s.closeChecklist=n),i.activeTab==="analyst"&&f()}).catch(()=>{})}if(Ia(i.analystSubTab)){const t=a==null?void 0:a.contextSummaries[i.analystSubTab];t?(i.contextSummary=t,i.contextSummaryLoading=!1,i.activeTab==="analyst"&&Pa(i,oe)||f()):mt(i.analystSubTab)}else i.contextSummary=null;Ye()}async function He(e=!1,a=!1){if(!i.session||!i.companyId||!i.entityId)return;i.draftDirty&&!e&&D("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const t=ua(),n=++Je;if(!a){const o=Ee.get(t);if(o){i.workLoading=!1,i.workError=null,Bt(o.workspace,o.closeChecklist),Rt(t,o),i.activeTab==="analyst"?(i.contextSummary=Ia(i.analystSubTab)?o.contextSummaries[i.analystSubTab]??null:null,f(),Ln()):(i.contextSummary=null,f());return}}i.workLoading=!0,i.workError=null,f();const s=i.activeTab==="analyst";try{const[o,r]=await Promise.all([O.getWorkspace(i.companyId,i.entityId,i.cycle,i.period),s?O.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).catch(()=>null):Promise.resolve(null)]);if(n!==Je)return;Rt(t,{workspace:o,closeChecklist:r,contextSummaries:{}}),Bt(o,r),s&&Ia(i.analystSubTab)?mt(i.analystSubTab):i.contextSummary=null}catch(o){if(n!==Je||Y(o))return;i.workError=o instanceof Error?o.message:"Gagal memuat kertas kerja analis."}finally{n===Je&&(i.workLoading=!1,f())}}async function Dt(e){var t,n;const a=++ka;if(i.repSelectedPubId=e,i.repPubError=null,!e){i.repPublication=null,i.repPubLoading=!1,f();return}i.repPubLoading=!0,f();try{const s=await O.getPublication(i.companyId,i.entityId,i.cycle,i.period,e);if(a!==ka)return;i.repPublication=s;const o=((n=(t=s.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;i.repTrendIdx=Math.max(0,o-1)}catch(s){if(a!==ka||Y(s))return;i.repPubError=s instanceof Error?s.message:"Gagal memuat edisi terbitan."}finally{a===ka&&(i.repPubLoading=!1,f())}}function Tn(e,a,t){const n=e;n[a]=t}function It(e,a){if(!i.planData)return;const t=i.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?i.planData.scenarios[t]=e:i.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(i.planData.scenario_comparison=a)}function Ts(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function Mt(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function Ta(){var r,d,c;const e=((r=i.planData)==null?void 0:r.scenarios.find(u=>u.scenario_key===i.planScenarioKey))??((d=i.planData)==null?void 0:d.scenarios[0]);if(!e){i.planDraftDrivers={},i.planDraftMethod=Mt(i.planMode),i.planDraftMethodConfig=null,i.planDraftOverrides={},i.planDirty=!1;return}const a=$n(e,{},(c=i.planData)==null?void 0:c.scored_drivers),t={...e.drivers};for(const u of a)Tn(t,u.key,u.value);i.planDraftDrivers=t;const n=Ts(e.method_config);i.planDraftMethodConfig=n;const s=e.active_method??(i.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;i.planDraftMethod=Mt(i.planMode,s);const o={};for(const[u,p]of Object.entries(e.overrides??{}))o[u]={...p};i.planDraftOverrides=o,i.planDirty=!1}function Rs(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=M(i.planDraftDrivers.revenue_growth_pct)??0,n=M(i.planDraftDrivers.cogs_ratio_pct)??40,s=M(i.planDraftDrivers.opex_change_pct)??2,o=Math.round(M(i.planDraftDrivers.working_capital_days)??-6),r={},d=r,c=e.drivers;for(const[p,k]of Object.entries(c))k!==void 0&&(d[p]=k);if(a)r.revenue_growth_pct=t.toFixed(2),r.cogs_ratio_pct=n.toFixed(2),r.opex_change_pct=s.toFixed(2),r.working_capital_days=String(o),"volume_growth_pct"in c&&(r.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(r.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(r.fixed_cost_growth_pct=s.toFixed(2));else if("volume_growth_pct"in d&&(r.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(r.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(r.fixed_cost_growth_pct=s.toFixed(2)),"ar_days"in d&&"ap_days"in d){const p=Math.max(0,Math.round(M(r.ap_days)??24)),k=Math.max(0,Math.min(180,p+o));r.ar_days=String(k)}const u={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,method:i.planDraftMethod,drivers:r,overrides:i.planDraftOverrides};if(i.planDraftMethodConfig){const p={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(k=>({key:k.key,label:k.label,coa_code:k.coa_code,monthly_idr:k.monthly_idr,justification:k.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}};u.method_config=p}return a&&(u.plan_mode=i.planMode,u.cadence=i.planCadence),u}async function Be(){if(!i.session||!i.companyId||!i.entityId)return;const e=++ya;i.planLoading=!0,i.planError=null,f();try{const a=await O.getPlanning(i.companyId,i.entityId,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:void 0,plan_mode:i.planMode,cadence:i.planCadence});if(e!==ya)return;if(i.planData=a,a.fiscal_year&&(i.planFiscalYear=a.fiscal_year),i.planMode==="forecast"&&a.cutoff_period&&(i.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===i.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(i.planScenarioKey=t)}Ta()}catch(a){if(e!==ya||Y(a))return;i.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===ya&&(i.planLoading=!1,f())}}async function De(){if(!i.session||!i.companyId||!i.entityId)return;const e=++ha;i.planSourceLoading=!0,f();try{const a=await O.getSources(i.companyId,i.entityId);if(e!==ha)return;i.planSourceData=a}catch(a){if(e!==ha||Y(a))return;D("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===ha&&(i.planSourceLoading=!1,f())}}async function Bs(){const[e,a]=await Promise.all([O.getDemoStatus().catch(()=>({demo_enabled:!1,roles:[]})),O.getOnboardingStatus().catch(()=>null)]);i.demoStatus=e,a&&(i.onboardingStatus=a),i.session||f()}function Ia(e){return e==="Laba_Rugi"||e==="Arus_Kas"||e==="Proyeksi_Kas"||e==="Neraca"||e==="Pajak"||e==="Ringkasan_Grup"}async function Me(){if(!i.session||!i.companyId||!i.entityId)return;const e=++_a;i.notifLoading=!0,i.notifDrawerOpen&&f();try{const a=await O.getNotifications(i.companyId,i.entityId,{status:i.notifStatusFilter,category:i.notifCategoryFilter});if(e!==_a)return;i.notifUnreadCount=a.unread_count,i.notifItems=a.items}catch(a){if(e!==_a||Y(a))return}finally{e===_a&&(i.notifLoading=!1,f())}}async function Va(e){const a=e||i.adminAlertEntityId||i.entityId||i.companyId;if(!(!i.session||!i.companyId||!a)){i.adminAlertEntityId=a,i.alertRulesLoading=!0,f();try{const t=await O.getAlertRules(i.companyId,a);i.alertRulesCanEdit=t.can_edit,i.alertRulesIsCustomized=!!t.is_customized,i.alertRules=t.rules,i.waBinding=t.wa_binding}catch(t){if(Y(t))return}finally{i.alertRulesLoading=!1,f()}}}async function mt(e){var s;if(!i.session||!i.companyId||!i.entityId)return;const a=ua(),t=(s=Ee.get(a))==null?void 0:s.contextSummaries[e];if(t){i.contextSummary=t,i.contextSummaryLoading=!1,i.activeTab==="analyst"&&Pa(i,oe)||f();return}const n=++$a;i.contextSummaryLoading=!0,i.activeTab==="analyst"&&Pa(i,oe)||f();try{const o=await O.getContextSummary(i.companyId,i.entityId,i.cycle,i.period,e);if(n!==$a)return;i.contextSummary=o;const r=Ee.get(a);r&&(r.contextSummaries[e]=o)}catch(o){if(n!==$a||Y(o))return;i.contextSummary=null}finally{n===$a&&(i.contextSummaryLoading=!1,i.activeTab==="analyst"&&Pa(i,oe)||f())}}async function Ye(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=++Sa,a=i.companyId,t=i.entityId,n=/^\d{4}-\d{2}$/.test(i.period)?i.period:void 0;i.entityNotesLoading=!0,i.entityNotesError=null,i.activeTab==="analyst"&&Te(i,oe)||f();try{const s=await O.listEntityContextNotes(a,t,{period_id:n,include_inactive:!1});if(e!==Sa||i.companyId!==a||i.entityId!==t)return;i.entityContextNotes=s.notes}catch(s){if(e!==Sa||Y(s))return;i.entityNotesError=s instanceof Error?s.message:"Gagal memuat catatan konteks unit."}finally{e===Sa&&(i.entityNotesLoading=!1,i.activeTab==="analyst"&&Te(i,oe)||f())}}async function We(){var e;if((e=i.session)!=null&&e.is_admin){i.adminContextLoading=!0,i.adminContextError=null,f();try{const a=await O.listAdminContext({include_inactive:!0});i.adminContextEntries=a.entries}catch(a){if(Y(a))return;i.adminContextError=a instanceof Error?a.message:"Gagal memuat entri konteks perusahaan."}finally{i.adminContextLoading=!1,f()}}}async function Ya(){var e;if((e=i.session)!=null&&e.is_admin){i.adminTracesLoading=!0,i.adminTracesError=null,f();try{i.adminLlmTraces=await O.listAdminLlmTraces(50)}catch(a){if(Y(a))return;i.adminTracesError=a instanceof Error?a.message:"Gagal memuat kuota dan jejak LLM."}finally{i.adminTracesLoading=!1,f()}}}async function Ve(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLlmProfilesLoading=!0,f();try{const[a,t]=await Promise.all([O.getAdminLlmProfiles(),O.getAdminLlmConfig().catch(()=>null)]);i.adminLlmProfiles=a.profiles,i.adminLlmChain=a.chain,t&&(i.adminLlmConfig=t)}catch(a){if(Y(a))return;D("error",a instanceof Error?a.message:"Gagal memuat profil penyedia LLM.")}finally{i.adminLlmProfilesLoading=!1,f()}}}async function Ea(){var e;if((e=i.session)!=null&&e.is_admin){i.adminSchedulerLoading=!0,f();try{i.adminScheduler=await O.getAdminScheduler()}catch(a){if(Y(a))return;D("error",a instanceof Error?a.message:"Gagal memuat status penjadwal WIB.")}finally{i.adminSchedulerLoading=!1,f()}}}async function Ja(){var e;if((e=i.session)!=null&&e.is_admin){i.adminBotStatusLoading=!0,f();try{i.adminBotStatus=await O.getAdminBotStatus()}catch(a){if(Y(a))return;D("error",a instanceof Error?a.message:"Gagal memeriksa status gateway WhatsApp.")}finally{i.adminBotStatusLoading=!1,f()}}}async function Ne(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLoading=!0,f();try{const[a,t,n,s,o,r]=await Promise.all([O.getAdminUsers(),O.getAdminEntities(),O.getAdminLlmProfiles().catch(()=>null),O.getAdminLlmConfig().catch(()=>null),O.getAdminScheduler().catch(()=>null),O.getAdminBotStatus().catch(()=>null)]);i.adminUsers=a.users,i.adminEntities=t.entities,n&&(i.adminLlmProfiles=n.profiles,i.adminLlmChain=n.chain),s&&(i.adminLlmConfig=s),o&&(i.adminScheduler=o),r&&(i.adminBotStatus=r)}catch(a){if(Y(a))return;D("error",a instanceof Error?a.message:"Gagal memuat data Admin.")}finally{i.adminLoading=!1,f()}}}async function Aa(){i.activeTab==="monitoring"?await Re():i.activeTab==="planning"?await Promise.all([Be(),De()]):i.activeTab==="admin"?await Ne():await He(!0)}function Xa(){i.draftDirty||(i.draftDirty=!0,ja.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function Rn(){var a;const e=i.monSelectedInvoiceId;if(e){const t=ja.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function Bn(){var a;const e=i.selectedRowKey;if(e){const t=ja.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function Za(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}const Xe={async onLogin(e,a){i.feedback=null;try{const t=await O.login({username:e,password:a});i.session=t.session;const n=t.session.scopes[0];if(!n){D("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),f();return}i.companyId=n.company_id,i.entityId=n.entity_id,wa(),i.activeTab="monitoring",ea=null,D("ok",`Selamat datang, ${t.session.full_name}.`),f(),Me(),await Aa()}catch(t){D("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),f()}},async onDemoLogin(e){i.feedback=null;try{const a=await O.demoLogin(e);i.session=a.session;const t=a.session.scopes[0];if(!t){D("warn","Akun demo belum memiliki cakupan entitas."),f();return}i.companyId=t.company_id,i.entityId=t.entity_id,wa(),i.activeTab="monitoring",ea=null,D("info",`Masuk dalam Mode Demo (Baca Saja): ${a.session.full_name}.`),f(),Me(),await Aa()}catch(a){D("error",a instanceof Error?a.message:"Gagal masuk ke mode demo."),f()}},async onBootstrapOnboarding(e){var a;i.feedback=null,i.onboardingSubmitting=!0,f();try{const t=await O.bootstrapOnboarding(e);i.session=t.session,i.onboardingStatus={initialized:!0,demo_enabled:!!((a=i.demoStatus)!=null&&a.demo_enabled),has_admin_user:!0,company_id:t.session.company_id,company_name:e.company_name};const n=t.session.scopes[0];n&&(i.companyId=n.company_id,i.entityId=n.entity_id,wa()),i.activeTab="monitoring",ea=null,D("ok",`Perusahaan ${e.company_name} berhasil diinisialisasi. Selamat datang, ${t.session.full_name}.`),f(),Me(),await Aa()}catch(t){D("error",t instanceof Error?t.message:"Gagal melakukan aktivasi perusahaan baru."),f()}finally{i.onboardingSubmitting=!1}},async onLogout(){try{await O.logout()}catch{}Cn(),D("info","Anda telah keluar dari sesi veriFAT Web."),f()},onSelectTab(e){i.activeTab=e,i.unitPopoverOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.planCommitModalOpen=!1,i.feedback=null,f(),e==="monitoring"&&!i.monOverview?Re():e==="planning"?(i.planData||Be(),i.planSourceData||De()):e==="admin"?Ne():(e==="analyst"||e==="reporting")&&(i.workspace?e==="analyst"&&Ln():He(!0,!1))},onSelectEntity(e,a){i.companyId=e,i.entityId=a,i.unitPopoverOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.planCommitModalOpen=!1,wa(),i.monOverview=null,i.monPayables=null,i.planData=null,i.planSourceData=null,i.planUploadPreview=null,i.planErpResult=null,i.planDirty=!1,i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.contextSummary=null,i.notifItems=[],i.alertRules=[],i.investigatingAnomaly=!1,i.investigationResult=null,i.investigationError=null,i.entityContextNotes=[],i.entityNoteEditingId=null,i.entityNotesError=null,i.assistantError=null,i.feedback=null,f(),Ke(i),Me(),Aa()},onSelectCycle(e){i.cycle=e,i.unitPopoverOpen=!1,i.analystDrawerOpen=!1;const a=Ie(i);a&&a.periods.length>0&&(i.period=Ot(i.period,e,a.periods)),i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.investigationResult=null,i.investigationError=null,f(),(i.activeTab==="analyst"||i.activeTab==="reporting")&&He(!0)},onSelectPeriod(e){i.period=e,i.analystDrawerOpen=!1,i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.investigationResult=null,i.investigationError=null,i.entityNoteEditingId=null,f(),(i.activeTab==="analyst"||i.activeTab==="reporting")&&He(!0)},onToggleUnitPopover(e){var a;i.unitPopoverOpen=e,Zt(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleMobileSheet(e){var a,t;i.mobileSheetOpen=e,mi(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()},onToggleNotifDrawer(e){var a,t;i.notifDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1),$t(e),e?(Me(),(a=document.getElementById("btn-close-notif"))==null||a.focus()):(t=document.getElementById("btn-notif-bell"))==null||t.focus()},onToggleAssistant(e){var a;if(An(),e){i.assistantClosing=!1,i.assistantOpen=!0,i.unitPopoverOpen=!1,i.mobileSheetOpen=!1,i.notifDrawerOpen=!1,$t(!1),Ke(i)||f(),window.setTimeout(()=>{const t=document.getElementById("assistant-input");t&&!t.disabled&&t.focus()},40);return}i.assistantOpen=!1,i.assistantClosing=!0,Ke(i)?oa=window.setTimeout(()=>{i.assistantClosing=!1,Ke(i),oa=null},200):(i.assistantClosing=!1,f()),(a=document.getElementById("assistant-launcher"))==null||a.focus()},async onSendAssistantMessage(e){if(i.assistantSending||!i.session)return;const a=e.trim();if(!a)return;const t=i.companyId,n=i.entityId,s=i.cycle,o=i.period,r=i.assistantHistoryByEntity[n]??[];r.push({id:`u-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"user",text:a,timestamp:Lt(),entity_id:n,period_id:o}),i.assistantHistoryByEntity[n]=r,i.assistantSending=!0,i.assistantStepIndex=0,i.assistantError=null,Ke(i)||f(),La(),Ca=window.setInterval(()=>{if(!i.assistantSending){La();return}i.assistantStepIndex<2&&(i.assistantStepIndex+=1,Ke(i))},900);try{const d=await O.sendAssistantChat({message:a,company_id:t,entity_id:n,cycle:s,period_id:o});if(!i.session)return;const c=i.assistantHistoryByEntity[n]??[];c.push({id:`b-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,role:"bot",text:d.reply_text,timestamp:Lt(),entity_id:d.entity_id||n,period_id:d.period_id||o,llm_mode:d.llm_mode,graph_used:d.graph_used,tools_called:d.tools_called,source_sha256:d.source_sha256,audit_status:d.audit_status,blocked:d.blocked,security_category:d.security_category}),i.assistantHistoryByEntity[n]=c}catch(d){if(Y(d))return;d instanceof Fe&&d.status===429?i.assistantError=d.detail||"Permintaan sebelumnya masih diproses. Mohon tunggu hingga jawaban selesai.":i.assistantError=d instanceof Error?d.message:"Gagal memperoleh jawaban dari Asisten veriFAT."}finally{La(),i.assistantSending=!1,i.assistantStepIndex=0,i.session&&(Ke(i)||f())}},async onChangeNotifFilter(e,a){i.notifStatusFilter=e,i.notifCategoryFilter=a,await Me()},async onActNotification(e,a){try{await O.actOnNotification(i.companyId,i.entityId,e,a),D("ok",a.action==="resolve"?"Notifikasi ditandai selesai.":a.action==="snooze"?"Notifikasi ditunda selama 24 jam.":"Notifikasi ditandai sudah dibaca."),await Me()}catch(t){if(Y(t))return;D("error",t instanceof Error?t.message:"Gagal memperbarui status notifikasi."),f()}},async onEvaluateAlerts(){var e;if(!((e=i.session)!=null&&e.is_demo)){i.notifEvaluating=!0,f();try{const a=await O.evaluateAlerts(i.companyId,i.entityId,{}),t=a.created_notifications??0;D("ok",a.message||`Evaluasi pengingat selesai (${t} notifikasi baru).`),await Me()}catch(a){if(Y(a))return;D("error",a instanceof Error?a.message:"Gagal menjalankan evaluasi pengingat.")}finally{i.notifEvaluating=!1,f()}}}},oe={onReloadWorkspace:(e=!1)=>((e||!i.draftDirty)&&we(),He(e,!0)),onSelectSubTab(e){var t,n;i.analystSubTab=e,i.analystDrawerOpen=!1;const a=(t=i.workspace)==null?void 0:t.report.sections.find(s=>s.key===e);a&&(i.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),Ia(e)?(i.contextSummary=null,i.contextSummaryLoading=!0,xt(i,oe)||f(),mt(e)):(i.contextSummary=null,i.contextSummaryLoading=!1,xt(i,oe)||f())},onToggleContextSummary(e){var t;i.contextSummaryCollapsed=e;const a=(t=i.workspace)==null?void 0:t.report.sections.find(n=>n.key===i.analystSubTab);oi(e,(a==null?void 0:a.title)??"")||f()},onToggleCloseChecklist(e){i.closeChecklistCollapsed=e,gn(e)||f()},async onInvestigateAnomaly(){if(i.investigatingAnomaly||!i.session)return;const e=++xa,a=i.companyId,t=i.entityId,n=i.cycle,s=i.period;i.investigatingAnomaly=!0,i.investigationError=null,Ga(i,oe)||f();try{const o=await O.runAnomalyInvestigation({company_id:a,entity_id:t,cycle:n,period_id:s});if(e!==xa||i.companyId!==a||i.entityId!==t)return;i.investigationResult=o}catch(o){if(e!==xa||Y(o))return;i.investigationError=o instanceof Fe&&o.status===429?o.detail||"Penelusuran sebelumnya masih diproses. Mohon tunggu hingga selesai.":o instanceof Error?o.message:"Gagal menjalankan penelusuran anomali."}finally{e===xa&&(i.investigatingAnomaly=!1,Ga(i,oe)||f())}},onCloseInvestigation(){i.investigationResult=null,i.investigationError=null,Ga(i,oe)||f()},onToggleEntityNotes(e){i.entityNotesCollapsed=e,un(e)||f(),!e&&i.entityContextNotes.length===0&&!i.entityNotesLoading&&Ye()},onReloadEntityNotes:Ye,onStartEditEntityNote(e){var a;i.entityNoteEditingId=e,Te(i,oe)||f(),e&&((a=document.getElementById("en-content"))==null||a.focus())},async onCreateEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Te(i,oe)||f();try{await O.createEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId=null,D("ok","Catatan konteks unit berhasil ditambahkan."),await Ye(),f()}catch(a){if(Y(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menyimpan catatan konteks unit."}finally{i.entityNotesSaving=!1,Te(i,oe)||f()}},async onUpdateEntityNote(e,a){i.entityNotesSaving=!0,i.entityNotesError=null,Te(i,oe)||f();try{await O.updateEntityContextNote(i.companyId,i.entityId,e,a),i.entityNoteEditingId=null,D("ok","Catatan konteks unit berhasil diperbarui."),await Ye(),f()}catch(t){if(Y(t))return;i.entityNotesError=t instanceof Error?t.message:"Gagal memperbarui catatan konteks unit."}finally{i.entityNotesSaving=!1,Te(i,oe)||f()}},async onDeleteEntityNote(e){i.entityNotesSaving=!0,i.entityNotesError=null,Te(i,oe)||f();try{await O.deleteEntityContextNote(i.companyId,i.entityId,e),i.entityNoteEditingId===e&&(i.entityNoteEditingId=null),D("ok","Catatan konteks unit berhasil dihapus."),await Ye(),f()}catch(a){if(Y(a))return;i.entityNotesError=a instanceof Error?a.message:"Gagal menghapus catatan konteks unit."}finally{i.entityNotesSaving=!1,Te(i,oe)||f()}},onSelectComparator(e){i.comparator=e,tt(i,oe)||f()},onSelectOpenPeriodBasis(e){i.openPeriodBasis=e,tt(i,oe)||f()},async onOpenDrilldown(e){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,f();try{i.drilldownData=await O.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,e)}catch(a){if(Y(a))return;D("error",a instanceof Error?a.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,f()}},onCloseDrilldown(){i.drilldownOpen=!1,f()},async onUpdateCloseStep(e,a,t){try{i.closeChecklist=await O.updateCloseChecklistStep(i.companyId,i.entityId,i.cycle,i.period,e,a,{status:t});const n=Ee.get(ua());n&&(n.closeChecklist=i.closeChecklist),D("ok","Status daftar periksa tutup buku diperbarui."),f()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal memperbarui daftar periksa tutup buku."),f()}},onSelectRow(e){var a;i.selectedRowKey=e,i.analystDrawerOpen=!0,sa(i,oe,!0)||f(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;i.analystDrawerOpen=!0,sa(i,oe,!0)||f(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){i.analystDrawerOpen=!1,sa(i,oe,!1)||f(),Bn()},onSelectLedgerIdx(e){i.selectedLedgerIdx=e,sa(i,oe,!0)||f()},onUpdateRowNote(e,a,t){if(!i.draft)return;const n=i.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,i.draft.row_notes[e]=n,Xa()},onUpdateGeneralNotes(e){i.draft&&(i.draft.notes=e,Xa())},onAddCorrection(e){if(!i.draft)return;const a=i.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?i.draft.corrections[a]=e:i.draft.corrections.push(e),i.draftDirty=!0,D("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),f()},onRemoveCorrection(e){i.draft&&(i.draft.corrections.splice(e,1),i.draftDirty=!0,f())},onUpdateCandidate(e,a,t){if(!i.draft)return;const n=i.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},i.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(i.draftDirty=!0,f()):Xa()},async onAnalyzeFindings(e){if(!(!i.workspace||!i.draft)){e?i.analyzingFindings=!0:i.analyzingAllFindings=!0,f();try{const a=await O.analyzeFindings(i.companyId,i.entityId,i.cycle,i.period,e);let t=0;if(a.findings)for(const[n,s]of Object.entries(a.findings))Array.isArray(s)&&(i.draft.findings[n]=Za(s),t+=1);else a.section&&Array.isArray(a.candidates)?(i.draft.findings[a.section]=Za(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(i.draft.findings[e]=Za(a.candidates),t=1);t>0?(i.draftDirty=!0,D("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):D("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(Y(a))return;D("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{i.analyzingFindings=!1,i.analyzingAllFindings=!1,f()}}},async onSaveDraft(){if(!(!i.workspace||!i.draft))try{const e=await O.saveDraft(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp,draft:i.draft});i.workspace.revision=e.revision,i.draftDirty=!1,i.conflict409=null,we(),D("ok",`Draf revisi ${e.revision} tersimpan.`),f()}catch(e){if(Y(e))return;if(e instanceof Fe&&e.status===409){i.conflict409=e.detail,D("error",e.detail),f();return}D("error",e instanceof Error?e.message:"Gagal menyimpan draf."),f()}},async onRunSimulation(e){i.simLoading=!0,i.simError=null,f();try{const a=await O.simulate(i.companyId,i.entityId,i.cycle,i.period,{assumptions:e});i.simResult=a,i.draft&&(i.draft.simulation={...e},i.draftDirty=!0),D("ok",`Simulasi untuk cakupan ${a.scope} selesai dihitung.`)}catch(a){if(Y(a))return;i.simError=a instanceof Error?a.message:"Gagal menjalankan simulasi."}finally{i.simLoading=!1,f()}},onTogglePdf(e){i.pdfPref=e,D("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),f()},async onApproveCorrections(){if(i.workspace)try{const e=await O.approveCorrections(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp});D("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),we(),await He(!0,!0)}catch(e){if(Y(e))return;D("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),f()}},async onRunChecks(){if(i.workspace)try{const e=await O.runChecks(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,pdf:i.pdfPref,source_stamp:i.workspace.source_stamp});i.lastRun=e,i.workspace.report=e.report,we(),D(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),f()}catch(e){if(Y(e))return;D("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),f()}},onOpenReporting(){Xe.onSelectTab("reporting")}};function Ds(e){if(i.activeTab==="monitoring"){Zi(e,i,{onReload:Re,async onDateRangeChange(a,t){i.monDateError=null,i.monStartDate=a,i.monEndDate=t,await Re()},onDateValidationError(a){i.monDateError=a,f()},async onChartModeChange(a){var n,s,o,r;if(i.monChartMode=a,a==="monthly"){const d=Date.parse(`${i.monStartDate}T00:00:00Z`),c=Date.parse(`${i.monEndDate}T00:00:00Z`);if((Number.isFinite(d)&&Number.isFinite(c)?(c-d)/864e5:0)<58&&(i.monStartDate!=="2026-01-01"||i.monEndDate!=="2026-12-31")){i.monDateError=null,i.monStartDate="2026-01-01",i.monEndDate="2026-12-31",await Re();return}}const t=a==="monthly"?((s=(n=i.monOverview)==null?void 0:n.monthly_series)==null?void 0:s.length)??0:a==="daily"?((o=i.monOverview)==null?void 0:o.daily_series.length)??0:((r=i.monOverview)==null?void 0:r.weekly_series.length)??0;i.monChartIdx=Math.max(0,t-1),f()},onSelectChartIdx(a){i.monChartIdx=a,f()},async onFilterPayables(a,t){i.monStatusFilter=a,i.monSearch=t,await Re()},onSelectInvoice(a){var t;i.monSelectedInvoiceId=a,i.monDrawerOpen=!0,nt(i)||f(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){i.monDrawerOpen=!1,nt(i)||f(),Rn()},onChangeKpiSlots:Tt,async onDecideInvoiceDraft(a,t,n){try{await O.decideMonitoringInvoiceDraft(i.companyId,i.entityId,a,{action:t,note:n}),D("ok",t==="approve"?"Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan.":"Draf faktur WhatsApp telah ditolak."),await Re()}catch(s){if(Y(s))return;D("error",s instanceof Error?s.message:"Gagal memproses keputusan draf faktur."),f()}},onSelectMonOpsTab(a){i.monOpsTab=a,f()},async onImportBankStatement(a,t){try{const n=await O.importBankStatements(i.companyId,i.entityId,{source_format:t,content_text:a});D("ok",`Mutasi ${n.source_format.toUpperCase()}: ${n.inserted_count} baris diimpor, ${n.auto_matched_count} cocok otomatis, ${n.skipped_duplicate_count} duplikat dilewati.`),await Re()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal mengimpor mutasi bank."),f()}},async onConfirmBankMatch(a,t,n){try{await O.confirmBankMatch(i.companyId,i.entityId,{statement_line_id:a,target_type:"manual",target_ref:n,status:t}),D("ok","Status rekonsiliasi mutasi bank berhasil diperbarui."),await Re()}catch(s){if(Y(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui rekonsiliasi bank."),f()}}});return}if(i.activeTab==="admin"){const a=()=>{if(Ce){const t=document.getElementById(Ce);Ce=null,t==null||t.focus()}};ji(e,i,{onSelectAdminTab(t){var n;if(i.adminTab=t,i.adminDrawer=null,i.adminModal=null,f(),t==="llm")i.adminLlmSubTab==="profiles"&&i.adminLlmProfiles.length===0?Ve():i.adminLlmSubTab==="context"&&i.adminContextEntries.length===0?We():i.adminLlmSubTab==="traces"&&!i.adminLlmTraces&&Ya();else if(t==="alerts"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;Va(s),Ea(),Ja()}},onSelectAdminLlmSubTab(t){i.adminLlmSubTab=t,i.adminContextEditingId=null,f(),t==="profiles"&&i.adminLlmProfiles.length===0?Ve():t==="context"&&i.adminContextEntries.length===0?We():t==="traces"&&Ya()},onReloadAdminContext:We,onStartEditAdminContext(t){var n;i.adminContextEditingId=t,f(),t&&((n=document.getElementById("adm-ctx-title"))==null||n.focus())},async onCreateAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,f();try{await O.createAdminContext(t),i.adminContextEditingId=null,D("ok","Entri konteks perusahaan berhasil ditambahkan."),await We()}catch(n){if(Y(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menambah konteks perusahaan.",D("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},async onUpdateAdminContext(t,n){i.adminContextSaving=!0,i.adminContextError=null,f();try{await O.updateAdminContext(t,n),i.adminContextEditingId=null,D("ok","Entri konteks perusahaan berhasil diperbarui."),await We()}catch(s){if(Y(s))return;i.adminContextError=s instanceof Error?s.message:"Gagal memperbarui konteks perusahaan.",D("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},async onDeleteAdminContext(t){i.adminContextSaving=!0,i.adminContextError=null,f();try{await O.deleteAdminContext(t),i.adminContextEditingId===t&&(i.adminContextEditingId=null),D("ok","Entri konteks perusahaan berhasil dihapus."),await We()}catch(n){if(Y(n))return;i.adminContextError=n instanceof Error?n.message:"Gagal menghapus konteks perusahaan.",D("error",i.adminContextError)}finally{i.adminContextSaving=!1,f()}},onReloadAdminTraces:Ya,onSelectAdminAlertsSubTab(t){var n;if(i.adminAlertsSubTab=t,f(),t==="rules"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;i.alertRules.length===0&&Va(s)}else t==="gateway_scheduler"&&(i.adminScheduler||Ea(),i.adminBotStatus||Ja())},onReloadAdmin:Ne,onReloadBotStatus:Ja,onFilterUsers(t){const n=document.activeElement,s=n==null?void 0:n.id,o=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminUserSearch=t.q),t.status!==void 0&&(i.adminUserStatusFilter=t.status),t.entity_id!==void 0&&(i.adminUserEntityFilter=t.entity_id),f(),s){const r=document.getElementById(s);r==null||r.focus(),r&&o!==null&&r.type==="search"&&r.setSelectionRange(o,o)}},onFilterEntities(t){const n=document.activeElement,s=n==null?void 0:n.id,o=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminEntitySearch=t.q),t.level!==void 0&&(i.adminEntityLevelFilter=t.level),t.status!==void 0&&(i.adminEntityStatusFilter=t.status),f(),s){const r=document.getElementById(s);r==null||r.focus(),r&&o!==null&&r.type==="search"&&r.setSelectionRange(o,o)}},onOpenDrawer(t,n){n&&(Ce=n),i.adminDrawer=t,f()},onCloseDrawer(){i.adminDrawer=null,f(),a()},onOpenModal(t,n){n&&(Ce=n),i.adminModal=t,f()},onCloseModal(){i.adminModal=null,f(),a()},async onCreateUser(t){try{await O.createAdminUser(t),i.adminDrawer=null,D("ok",`Operator ${t.username} berhasil ditambahkan.`),await Ne()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan operator."),f()}},async onUpdateUser(t,n){i.adminUserSavingId=t,f();try{const s=await O.updateAdminUser(t,n);i.adminUsers=i.adminUsers.map(o=>o.user_id===t?s.user:o),i.adminDrawer=null,i.adminModal=null,D("ok",`Data operator ${s.user.username} berhasil diperbarui.`)}catch(s){if(Y(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui operator.")}finally{i.adminUserSavingId=null,f()}},async onDeleteUser(t){try{const n=await O.deleteAdminUser(t);i.adminUsers=i.adminUsers.filter(s=>s.user_id!==t),i.adminModal=null,D("ok",`Operator ${n.username} berhasil dihapus permanen.`)}catch(n){if(Y(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus operator.")}finally{f()}},async onCreateEntity(t){try{await O.upsertAdminEntity(t),i.adminDrawer=null,we();const n=await O.getSession().catch(()=>null);n&&(i.session=n),D("ok",`Entitas ${t.entity_name} berhasil ditambahkan.`),await Ne()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan entitas."),f()}},async onUpdateEntity(t,n){try{await O.updateAdminEntity(t,n),i.adminDrawer=null,i.adminModal=null,we();const s=await O.getSession().catch(()=>null);s&&(i.session=s),D("ok",`Entitas ${t} berhasil diperbarui.`),await Ne()}catch(s){if(Y(s))return;i.adminModal=null,D("error",s instanceof Error?s.message:"Gagal memperbarui entitas."),f()}},async onDeleteEntity(t){try{const n=await O.deleteAdminEntity(t);i.adminModal=null,we();const s=await O.getSession().catch(()=>null);s&&(i.session=s),D("ok",`Entitas ${n.entity_name} berhasil dihapus permanen.`),await Ne()}catch(n){if(Y(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus entitas."),f()}},async onCreateLlmProfile(t){i.adminLlmSaving=!0,f();try{const n=await O.createAdminLlmProfile(t);i.adminDrawer=null,D("ok",`Profil LLM ${n.profile.profile_name} berhasil ditambahkan.`),await Ve()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan profil LLM.")}finally{i.adminLlmSaving=!1,f()}},async onUpdateLlmProfile(t,n){i.adminLlmSaving=!0,f();try{const s=await O.updateAdminLlmProfile(t,n);i.adminDrawer=null,D("ok",`Profil LLM ${s.profile.profile_name} berhasil diperbarui.`),await Ve()}catch(s){if(Y(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui profil LLM.")}finally{i.adminLlmSaving=!1,f()}},async onDeleteLlmProfile(t){try{await O.deleteAdminLlmProfile(t),i.adminModal=null,D("ok","Profil LLM berhasil dihapus."),await Ve()}catch(n){if(Y(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus profil LLM."),f()}},async onTestLlmProfile(t){i.adminLlmTestingProfileId=t,f();try{const n=await O.testAdminLlmProfile(t);D(n.ok?"ok":"warn",n.message),await Ve()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal menguji koneksi profil LLM.")}finally{i.adminLlmTestingProfileId=null,f()}},async onResetLlmDeterministic(){try{const t=await O.resetAdminLlmProfilesDeterministic();i.adminLlmProfiles=t.profiles,i.adminLlmChain=t.chain,i.adminModal=null,D("ok","Penyedia LLM aktif dikembalikan ke Mode Deterministik.")}catch(t){if(Y(t))return;i.adminModal=null,D("error",t instanceof Error?t.message:"Gagal mereset penyedia LLM.")}finally{f()}},async onSelectAdminAlertEntity(t){i.adminAlertEntityId=t,await Va(t)},async onSaveAlertRules(t,n){i.alertRulesSaving=!0,f();try{const s=await O.updateAlertRules(i.companyId,t,{rules:n});i.alertRulesCanEdit=s.can_edit??i.alertRulesCanEdit,i.alertRulesIsCustomized=!!(s.is_customized??!0),i.alertRules=s.rules,s.wa_binding&&(i.waBinding=s.wa_binding),D("ok",`Pengaturan 5 aturan pengingat untuk ${t} berhasil disimpan.`)}catch(s){if(Y(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan pengaturan pengingat.")}finally{i.alertRulesSaving=!1,f()}},async onResetAlertRules(t){try{const n=await O.resetAlertRules(i.companyId,t);i.alertRulesIsCustomized=!!(n.is_customized??!1),i.alertRules=n.rules,i.adminModal=null,D("ok",`Aturan pengingat ${t} dikembalikan ke bawaan sistem.`)}catch(n){if(Y(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal mereset aturan pengingat.")}finally{f()}},async onCloneAlertRules(t,n){try{const s=await O.cloneAlertRules(i.companyId,t,n);i.adminModal=null,D("ok",`Aturan pengingat berhasil disalin ke ${s.count} entitas.`)}catch(s){if(Y(s))return;i.adminModal=null,D("error",s instanceof Error?s.message:"Gagal menyalin aturan pengingat.")}finally{f()}},async onBindAdminUserWa(t,n,s){i.adminWaSavingUserId=t,f();try{const o=await O.bindAdminUserWhatsapp(t,{whatsapp_e164:n,...s??{}});i.adminUsers=i.adminUsers.map(r=>r.user_id===t?{...r,wa_bound:o.bound,wa_masked_number:o.masked_number,wa_preferences:o.wa_preferences??r.wa_preferences}:r),i.adminDrawer=null,D("ok",`Nomor WhatsApp ${o.masked_number??""} berhasil ditautkan untuk operator.`)}catch(o){if(Y(o))return;D("error",o instanceof Error?o.message:"Gagal menautkan nomor WhatsApp operator.")}finally{i.adminWaSavingUserId=null,f()}},async onUpdateAdminUserWaPrefs(t,n){i.adminWaSavingUserId=t,f();try{const s=await O.updateAdminUserWhatsappPreferences(t,n);i.adminUsers=i.adminUsers.map(o=>o.user_id===t?{...o,wa_bound:s.bound,wa_masked_number:s.masked_number,wa_preferences:s.wa_preferences??o.wa_preferences}:o),i.adminDrawer=null,D("ok","Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.")}catch(s){if(Y(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan preferensi pesan otonom WhatsApp.")}finally{i.adminWaSavingUserId=null,f()}},async onUnbindAdminUserWa(t){i.adminWaSavingUserId=t,f();try{await O.unbindAdminUserWhatsapp(t),i.adminUsers=i.adminUsers.map(n=>n.user_id===t?{...n,wa_bound:!1,wa_masked_number:null}:n),i.adminModal=null,D("info","Tautan nomor WhatsApp operator telah dicabut.")}catch(n){if(Y(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal mencabut tautan WhatsApp operator.")}finally{i.adminWaSavingUserId=null,f()}},async onTestAdminUserWa(t){i.adminWaTestingUserId=t,f();try{const n=await O.testAdminUserWhatsapp(t);D(n.ok?"ok":"warn",n.message)}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal mengirim pesan uji WhatsApp.")}finally{i.adminWaTestingUserId=null,f()}},async onSaveScheduler(t){i.adminSchedulerSaving=!0,f();try{i.adminScheduler=await O.updateAdminScheduler(t),D("ok","Pengaturan penjadwal otomatis WIB berhasil disimpan.")}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan penjadwal WIB.")}finally{i.adminSchedulerSaving=!1,f()}},async onRunSchedulerNow(t,n,s){i.adminSchedulerRunningJob=t,f();try{const o=await O.runAdminSchedulerNow({job_type:t,entity_id:s??null,dry_run:n});D(o.status==="ok"?"ok":"warn",o.summary),await Ea()}catch(o){if(Y(o))return;D("error",o instanceof Error?o.message:"Gagal menjalankan pekerjaan penjadwal.")}finally{i.adminSchedulerRunningJob=null,f()}},onToggleSchedulerDryRun(t){i.adminSchedulerDryRun=t},onReloadScheduler:Ea});return}if(i.activeTab==="planning"){ms(e,i,{onReload:async()=>{await Promise.all([Be(),De()])},async onSelectMode(a){i.planMode=a,i.planCommitModalOpen=!1,i.feedback=null,await Be()},async onSelectFiscalYear(a){i.planFiscalYear=a;const t=i.planCutoffPeriod.slice(5,7)||"09";i.planCutoffPeriod=`${a}-${t}`,i.planCommitModalOpen=!1,await Be()},async onSelectCutoff(a){i.planCutoffPeriod=a,await Be()},async onSelectCadence(a){i.planCadence=a,await Be()},onSelectScenario(a){i.planScenarioKey=a,Ta(),f()},onToggleDock(a){i.planDockOpen=a,f()},onSelectDockTab(a){i.planDockTab=a,f(),a==="sources"&&!i.planSourceData&&De()},onToggleGroup(a){i.planCollapsedGroups[a]=!i.planCollapsedGroups[a],f()},onChangeDriver(a,t){Tn(i.planDraftDrivers,a,t),i.planDirty=!0},onSelectMethod(a){i.planDraftMethod=a,i.planDraftMethodConfig&&(i.planMode==="budget"?i.planDraftMethodConfig.budget_method=a:i.planDraftMethodConfig.forecast_method=a),i.planDirty=!0,f()},onChangeZbbPackage(a,t,n){if(!i.planDraftMethodConfig)return;const s=i.planDraftMethodConfig.zbb_packages.find(o=>o.key===a);if(s){if(t==="monthly_idr"){const o=M(n);if(o===null)return;s.monthly_idr=Math.max(0,o*1e6).toFixed(2);const r=i.planDraftMethodConfig.zbb_packages.reduce((d,c)=>d+(M(c.monthly_idr)??0),0);i.planDraftMethodConfig.zbb_total_monthly_idr=r.toFixed(2)}else s.justification=n.slice(0,180);i.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!i.planDraftMethodConfig)return;const n=M(t);n!==null&&(a==="fixed_opex_monthly_idr"?i.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):i.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),i.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!i.planDraftMethodConfig)return;const n=M(t);n!==null&&(i.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),i.planDirty=!0)},onChangeCellOverride(a,t,n){const s=M(n);if(s===null)return;const o=(s*1e6).toFixed(2),r=i.planDraftOverrides[a]??{};i.planDraftOverrides[a]={...r,[t]:o},i.planDirty=!0,f()},async onSaveScenario(){var t,n;const a=((t=i.planData)==null?void 0:t.scenarios.find(s=>s.scenario_key===i.planScenarioKey))??((n=i.planData)==null?void 0:n.scenarios[0]);if(a){i.planSaving=!0,f();try{const s=Rs(a),o=await O.savePlanningScenario(i.companyId,i.entityId,i.planScenarioKey,s);It(o.scenario,o.scenario_comparison),Ta(),D("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(s){if(Y(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan draf perencanaan.")}finally{i.planSaving=!1,f()}}},async onAutoFill(a,t,n){var s,o,r;i.planSaving=!0,f();try{const d=!!((o=(s=i.planData)==null?void 0:s.scored_drivers)!=null&&o.length||(r=i.planData)!=null&&r.plan_mode),c={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};d&&(c.plan_mode=i.planMode,c.cadence=i.planCadence),i.planDraftMethodConfig&&(c.method_config={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(k=>({key:k.key,label:k.label,coa_code:k.coa_code,monthly_idr:k.monthly_idr,justification:k.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}});const u=await O.autoFillPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,c);It(u.scenario,u.scenario_comparison),Ta();const p=u.scenario.summary.active_forecast_months;D("ok",`Isi cepat (${u.strategy}) selesai diterapkan pada ${p} bulan.`)}catch(d){if(Y(d))return;D("error",d instanceof Error?d.message:"Gagal menjalankan isi cepat.")}finally{i.planSaving=!1,f()}},onToggleCommitModal(a){var t;i.planCommitModalOpen=a,f(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus())},async onCommitVersion(a,t){i.planSaving=!0,f();try{const n=await O.commitPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,basis_type:a,note:t||void 0});i.planCommitModalOpen=!1,i.workspace=null,we(),D("ok",a==="budget"?`Anggaran Resmi FY ${i.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await Be()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{i.planSaving=!1,f()}},async onUpdateSourceMode(a,t){try{await O.updateSourceMode(i.companyId,i.entityId,{source_type:a,...t??{}}),D("ok",`Pengaturan sumber data (${a}) berhasil disimpan.`),await De()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan sumber data."),f()}},async onTriggerLiveSync(a,t){i.planLiveSyncBusy=!0,f();try{const n=await O.syncLiveSource(i.companyId,i.entityId,{source_type:a,test_only:t});i.planLiveSyncResult=n,n.status==="preview_ready"&&n.preview&&(i.planUploadPreview=n.preview),!t&&n.ok&&we(),D(n.ok?"ok":"warn",n.message),await De()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal menjalankan sinkronisasi sumber data live.")}finally{i.planLiveSyncBusy=!1,f()}},async onUploadPreview(a,t,n,s,o){try{const r=await O.uploadSourcePreview(i.companyId,i.entityId,{filename:a,source_format:t,default_period_id:n,content_text:s,content_base64:o});i.planUploadPreview=r,D(r.ready_to_commit?"ok":"warn",`Pratinjau ${r.filename}: ${r.valid_row_count} baris valid, ${r.unmapped_row_count} belum terpetakan.`),f()}catch(r){if(Y(r))return;D("error",r instanceof Error?r.message:"Gagal memproses pratinjau berkas."),f()}},async onCommitUpload(a){try{const t=await O.commitSourceUpload(i.companyId,i.entityId,a,{allow_partial:!1});i.planUploadPreview=null,we();const n=t.rows_written??t.valid_row_count??0;D("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([De(),Be()])}catch(t){if(Y(t))return;D("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),f()}},async onSyncErp(a){var t,n;try{const s=(n=(t=i.planSourceData)==null?void 0:t.oauth_connections)==null?void 0:n[a],o=s!=null&&s.connected?"fetch_trial_balance":"check_connection",r=await O.syncErpSource(i.companyId,i.entityId,{source_type:a,action:o,period_id:i.period.length===7?i.period:"2026-09"});i.planErpResult=r,o==="fetch_trial_balance"&&we(),D("info",r.message),f()}catch(s){if(Y(s))return;D("error",s instanceof Error?s.message:"Gagal menguji koneksi ERP."),f()}},async onConnectErpSandbox(a){try{const t=await O.startErpOAuth(i.companyId,i.entityId,a,"sandbox"),n=await O.completeErpOAuth(i.companyId,i.entityId,a,t.state,"sandbox-code");D("ok",n.message),await De()}catch(t){if(Y(t))return;D("error",t instanceof Error?t.message:"Gagal mengaktifkan Mode Sandbox ERP."),f()}},async onDisconnectErpOAuth(a){try{await O.disconnectErpOAuth(i.companyId,i.entityId,a),D("info","Koneksi OAuth ERP telah diputuskan."),await De()}catch(t){if(Y(t))return;D("error",t instanceof Error?t.message:"Gagal memutuskan koneksi OAuth ERP."),f()}}});return}if(i.activeTab==="analyst"){Wi(e,i,oe);return}Ps(e,i,{onSelectChapter(a){i.repChapter=a,f()},onSelectNeracaView(a){i.repNeracaView=a,f()},onSelectPrintOrientation(a){i.printOrientation=a,lt(a),f()},onChangeKpiSlots:Tt,onSelectPublication:Dt,async onPublish(a){if(i.workspace)try{const t=await O.publish(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,run_id:a});we(),await He(!0,!0),await Dt(t.id),D("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),f()}catch(t){if(Y(t))return;D("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),f()}},onSelectTrendIdx(a){i.repTrendIdx=a,f()},onSelectWaterfallIdx(a){i.repWaterfallIdx=a,f()},onTriggerPrint(a){lt(i.printOrientation),As(i,a)&&(Cs(i.printOrientation),window.print())},onToggleWaPanel(){i.repWaPanelOpen=!i.repWaPanelOpen,f()},onToggleWaApproved(a){i.repWaApproved=a,f()},async onNotifyWa(a,t){try{const n=await O.notifyPublicationWa(i.companyId,i.entityId,i.cycle,i.period,a,{wa_distribution_approved:i.repWaApproved,dry_run:t});i.repWaPreview=n,D(n.mode==="blocked"?"warn":"ok",t?"Pratinjau pesan WhatsApp bebas PII berhasil dibuat.":n.mode==="sent"?"Ringkasan laporan resmi berhasil dikirim via WhatsApp.":`Pengiriman WhatsApp tertahan (${n.gateway_status}).`),f()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal memproses notifikasi WhatsApp."),f()}},async onDownloadXlsx(a,t){try{const n=`veriFAT_${i.entityId}_${i.period}_v${t}.xlsx`;await O.downloadPublicationXlsx(i.companyId,i.entityId,i.cycle,i.period,a,n),D("ok",`Berkas Excel (${n}) berhasil diunduh.`),f()}catch(n){if(Y(n))return;D("error",n instanceof Error?n.message:"Gagal mengunduh berkas Excel."),f()}},async onOpenDrilldown(a){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,f();try{i.drilldownData=await O.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,a)}catch(t){if(Y(t))return;D("error",t instanceof Error?t.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,f()}},onCloseDrilldown(){i.drilldownOpen=!1,f()}})}function f(){const e=!!i.session&&ea!==i.activeTab;ea=i.session?i.activeTab:null,fi(ja,i,Xe,Ds,e)}document.addEventListener("click",e=>{if(!i.unitPopoverOpen)return;const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(i.unitPopoverOpen=!1,Zt(!1))});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(i.adminModal){if(i.adminModal=null,f(),Ce){const n=document.getElementById(Ce);Ce=null,n==null||n.focus()}return}if(i.adminDrawer){if(i.adminDrawer=null,f(),Ce){const n=document.getElementById(Ce);Ce=null,n==null||n.focus()}return}if(i.assistantOpen){Xe.onToggleAssistant(!1);return}if(i.notifDrawerOpen){Xe.onToggleNotifDrawer(!1);return}if(i.unitPopoverOpen){Xe.onToggleUnitPopover(!1);return}if(i.monDrawerOpen){i.monDrawerOpen=!1,nt(i)||f(),Rn();return}if(i.analystDrawerOpen){i.analystDrawerOpen=!1,sa(i,oe,!1)||f(),Bn();return}if(i.planCommitModalOpen){i.planCommitModalOpen=!1,f(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus();return}if(i.planDockOpen){i.planDockOpen=!1,f(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus();return}if(i.drilldownOpen){i.drilldownOpen=!1,f();return}i.mobileSheetOpen&&Xe.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{Pn()});lt(i.printOrientation);f();Bs();
