var mn=Object.defineProperty;var bn=(e,a,t)=>a in e?mn(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var Ta=(e,a,t)=>bn(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))n(s);new MutationObserver(s=>{for(const r of s)if(r.type==="childList")for(const o of r.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&n(o)}).observe(document,{childList:!0,subtree:!0});function t(s){const r={};return s.integrity&&(r.integrity=s.integrity),s.referrerPolicy&&(r.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?r.credentials="include":s.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function n(s){if(s.ep)return;s.ep=!0;const r=t(s);fetch(s.href,r)}})();class Oe extends Error{constructor(t,n){super(n);Ta(this,"status");Ta(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const $t="/api/v1";let ea=null;const aa=new Map,Ca=new Set;function Xe(e){ea=e,e||aa.clear()}function gn(e){const a=aa.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return aa.set(e,t),t}function fn(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function z(e,a={}){const{method:t="GET",body:n,auth:s=!0,idempotencySlot:r,lockKey:o}=a;if(o){if(Ca.has(o))throw new Oe(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");Ca.add(o)}try{const d={Accept:"application/json"};n!==void 0&&(d["Content-Type"]="application/json"),s&&ea&&(d.Authorization=`Bearer ${ea}`),r&&(d["Idempotency-Key"]=gn(r));let c;try{c=await fetch(`${$t}${e}`,{method:t,headers:d,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Oe(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let u=null;try{u=await c.json()}catch{u=null}if(!c.ok){const m=u&&typeof u=="object"&&"detail"in u&&typeof u.detail=="string"?u.detail:fn(c.status);throw r&&c.status!==503&&c.status<500&&aa.delete(r),new Oe(c.status,m)}return r&&aa.delete(r),u}finally{o&&Ca.delete(o)}}function ye(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}const H={async login(e){const a=await z("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return Xe(a.access_token),a},async logout(){try{return await z("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{Xe(null)}},getSession(){return z("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const s=n.toString()?`?${n.toString()}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${s}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const s=n.toString()?`?${n.toString()}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${s}`)},getWorkspace(e,a,t,n){return z(ye(e,a,t,n))},saveDraft(e,a,t,n,s){return z(`${ye(e,a,t,n)}/draft`,{method:"PUT",body:s,lockKey:"work:draft"})},approveCorrections(e,a,t,n,s){const r=`approve:${e}:${a}:${t}:${n}:${s.expected_revision}`;return z(`${ye(e,a,t,n)}/approve`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:approve"})},simulate(e,a,t,n,s){return z(`${ye(e,a,t,n)}/simulate`,{method:"POST",body:s,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,s){const r=s?{section:s}:{};return z(`${ye(e,a,t,n)}/analyze-findings`,{method:"POST",body:r,lockKey:s?`work:analyze:${s}`:"work:analyze:all"})},runChecks(e,a,t,n,s){const r=`run:${e}:${a}:${t}:${n}:${s.expected_revision}:${s.pdf}`;return z(`${ye(e,a,t,n)}/runs`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:run"})},publish(e,a,t,n,s){const r=`publish:${e}:${a}:${t}:${n}:${s.run_id}`;return z(`${ye(e,a,t,n)}/publish`,{method:"POST",body:s,idempotencySlot:r,lockKey:"work:publish"})},getPublication(e,a,t,n,s){return z(`${ye(e,a,t,n)}/publications/${encodeURIComponent(s)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const s=n.toString()?`?${n.toString()}`:"";return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},savePlanningScenario(e,a,t,n){return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const s=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return z(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:s,lockKey:`planning:commit:${t}`})},getSources(e,a){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const s=`sources:commit:${e}:${a}:${t}`;return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:s,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})},syncLiveSource(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/live-sync`,{method:"POST",body:t??{},lockKey:"sources:live-sync"})},getMonitoringInvoiceDrafts(e,a,t="all"){const n=t==="all"?"":`?status=${encodeURIComponent(t)}`;return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts${n}`)},decideMonitoringInvoiceDraft(e,a,t,n){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts/${encodeURIComponent(t)}/decision`,{method:"POST",body:{action:n.action,note:n.note??""},lockKey:`mon:draft:${t}`})},notifyPublicationWa(e,a,t,n,s,r){return z(`${ye(e,a,t,n)}/publications/${encodeURIComponent(s)}/notify-wa`,{method:"POST",body:r,lockKey:`pub:wa:${s}`})},getDemoStatus(){return z("/auth/demo-status",{auth:!1})},getOnboardingStatus(){return z("/onboarding/status",{auth:!1})},async bootstrapOnboarding(e){const a=await z("/onboarding/bootstrap",{method:"POST",body:e,auth:!1,lockKey:"onboarding:bootstrap"});return Xe(a.access_token),a},async demoLogin(e){const a=await z("/auth/demo-login",{method:"POST",body:{role:e},auth:!1,lockKey:"auth:demo-login"});return Xe(a.access_token),a},getAdminUsers(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status),e!=null&&e.entity_id&&e.entity_id!=="all"&&a.set("entity_id",e.entity_id);const t=a.toString()?`?${a.toString()}`:"";return z(`/admin/users${t}`)},deleteAdminUser(e){return z(`/admin/users/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-user:${e}`})},createAdminUser(e){return z("/admin/users",{method:"POST",body:e,lockKey:"admin:create-user"})},updateAdminUser(e,a){return z(`/admin/users/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-user:${e}`})},bindAdminUserWhatsapp(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"PUT",body:a,lockKey:`admin:wa-bind:${e}`})},updateAdminUserWhatsappPreferences(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-preferences`,{method:"PATCH",body:a,lockKey:`admin:wa-prefs:${e}`})},unbindAdminUserWhatsapp(e){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"DELETE",lockKey:`admin:wa-unbind:${e}`})},testAdminUserWhatsapp(e,a){return z(`/admin/users/${encodeURIComponent(e)}/whatsapp-test`,{method:"POST",body:a?{note:a}:{},lockKey:`admin:wa-test:${e}`})},getAdminEntities(e){const a=new URLSearchParams;e!=null&&e.q&&a.set("q",e.q),e!=null&&e.level&&e.level!=="all"&&a.set("level",e.level),e!=null&&e.status&&e.status!=="all"&&a.set("status",e.status);const t=a.toString()?`?${a.toString()}`:"";return z(`/admin/entities${t}`)},updateAdminEntity(e,a){return z(`/admin/entities/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-entity:${e}`})},deleteAdminEntity(e){return z(`/admin/entities/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:del-entity:${e}`})},upsertAdminEntity(e){return z("/admin/entities",{method:"POST",body:e,lockKey:`admin:entity:${e.entity_id}`})},startErpOAuth(e,a,t,n){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/start`,{method:"POST",body:{mode:n},lockKey:`oauth:start:${t}`})},completeErpOAuth(e,a,t,n,s="sandbox-code"){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/complete`,{method:"POST",body:{state:n,code:s},lockKey:`oauth:complete:${t}`})},disconnectErpOAuth(e,a,t){return z(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}`,{method:"DELETE",lockKey:`oauth:del:${t}`})},getMonitoringAr(e,a,t=""){const n=t?`?search=${encodeURIComponent(t)}`:"";return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/ar${n}`)},importBankStatements(e,a,t){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-statements/import`,{method:"POST",body:t,lockKey:"mon:bank-import"})},getBankRecon(e,a){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon`)},confirmBankMatch(e,a,t){return z(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon/match`,{method:"POST",body:t,lockKey:`mon:bank-match:${t.statement_line_id}`})},getAccountDrilldown(e,a,t,n,s){return z(`${ye(e,a,t,n)}/drilldown?account_key=${encodeURIComponent(s)}`)},getCloseChecklist(e,a,t,n){return z(`${ye(e,a,t,n)}/close-checklist`)},updateCloseChecklistStep(e,a,t,n,s,r,o){return z(`${ye(e,a,t,n)}/close-checklist/${encodeURIComponent(s)}/${encodeURIComponent(r)}`,{method:"PUT",body:{status:o.status,note:o.note??""},lockKey:`close:${s}:${r}`})},async downloadPublicationXlsx(e,a,t,n,s,r){const o={};ea&&(o.Authorization=`Bearer ${ea}`);const d=await fetch(`${$t}${ye(e,a,t,n)}/publications/${encodeURIComponent(s)}/export.xlsx`,{headers:o});if(!d.ok)throw new Oe(d.status,"Gagal mengunduh berkas Excel laporan resmi.");const c=await d.blob(),u=URL.createObjectURL(c),m=document.createElement("a");m.href=u,m.download=r,document.body.appendChild(m),m.click(),m.remove(),URL.revokeObjectURL(u)},getNotifications(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.category&&n.set("category",t.category);const s=n.toString()?`?${n.toString()}`:"";return z(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}${s}`)},actOnNotification(e,a,t,n){return z(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,{method:"PATCH",body:n,lockKey:`notif:act:${t}`})},getAlertRules(e,a){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateAlertRules(e,a,t){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"PUT",body:t,lockKey:"alerts:rules:put"})},resetAlertRules(e,a){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"DELETE",lockKey:`alerts:rules:reset:${a}`})},cloneAlertRules(e,a,t){return z(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}/clone`,{method:"POST",body:{target_entity_ids:t},lockKey:`alerts:rules:clone:${a}`})},evaluateAlerts(e,a,t){return z(`/alerts/evaluate/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"POST",body:t??{},lockKey:"alerts:evaluate"})},bindWhatsapp(e){return z("/auth/me/whatsapp-binding",{method:"PUT",body:e,lockKey:"auth:wa-bind"})},unbindWhatsapp(){return z("/auth/me/whatsapp-binding",{method:"DELETE",lockKey:"auth:wa-unbind"})},sendBotCommand(e){return z("/bot/command",{method:"POST",body:e,lockKey:"bot:command"})},getContextSummary(e,a,t,n,s){const r=s?`?section_key=${encodeURIComponent(s)}`:"";return z(`${ye(e,a,t,n)}/context-summary${r}`)},getAdminLlmConfig(){return z("/admin/llm-config")},updateAdminLlmConfig(e){return z("/admin/llm-config",{method:"PUT",body:e,lockKey:"admin:llm-save"})},testAdminLlmConfig(e){return z("/admin/llm-config/test",{method:"POST",body:e??{},lockKey:"admin:llm-test"})},getAdminScheduler(){return z("/admin/scheduler")},updateAdminScheduler(e){return z("/admin/scheduler",{method:"PUT",body:e,lockKey:"admin:scheduler:put"})},runAdminSchedulerNow(e){return z("/admin/scheduler/run-now",{method:"POST",body:e,lockKey:`admin:scheduler:run:${e.job_type}`})},getAdminBotStatus(){return z("/admin/bot-status")},getAdminLlmProfiles(){return z("/admin/llm-profiles")},createAdminLlmProfile(e){return z("/admin/llm-profiles",{method:"POST",body:e,lockKey:"admin:llm-profile:create"})},updateAdminLlmProfile(e,a){return z(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:llm-profile:upd:${e}`})},deleteAdminLlmProfile(e){return z(`/admin/llm-profiles/${encodeURIComponent(e)}`,{method:"DELETE",lockKey:`admin:llm-profile:del:${e}`})},testAdminLlmProfile(e){return z(`/admin/llm-profiles/${encodeURIComponent(e)}/test`,{method:"POST",body:{},lockKey:`admin:llm-profile:test:${e}`})},resetAdminLlmProfilesDeterministic(){return z("/admin/llm-profiles/reset-deterministic",{method:"POST",body:{},lockKey:"admin:llm-profile:reset"})},getAdminAuditLogs(e=50){return z(`/admin/audit-logs?limit=${encodeURIComponent(String(e))}`)}},vn=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],wt=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function l(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function M(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function Pa(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,s]=String(t).split("."),r=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!s||/^0+$/.test(s)?r:`${r},${s.replace(/0+$/,"")}`}function N(e,a=!1){const t=M(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${Pa(Math.abs(t),2)}`}function Ve(e,a=!1,t="%"){const n=M(e);if(n===null)return"n.a.";const s=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${s}`:`${n<0?"-":a?"+":""}${Pa(Math.abs(n),2)}${s}`}function ie(e,a=!1,t="%"){return Ve(e,a,t==="poin persentase"?"pp":t)}const st=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function Me(e){return e?typeof e=="string"?!st.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!st.has(e.key):!0}function Oa(e,a=!1){const t=M(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${Pa(Math.abs(t),1)} hari`}function le(e,a,t=!1){const n=M(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?N(n,t):a==="%"||a==="poin persentase"?Ve(n,t,a):a==="hari"?Oa(n,t):`${n<0?"-":t&&n>0?"+":""}${Pa(Math.abs(n),2)}`}function de(e,a,t=!0){const n=M(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function St(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2])-1;return`${a?wt[s]:vn[s]} ${n}`}const yn={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function $a(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],s=Number(t[2]);if(a==="monthly")return St(e);if(a==="quarterly"){const r=Math.ceil(s/3);return`Q${r} ${n} (${yn[r]})`}return`FY ${n} (Jan s.d. Des ${n})`}function xt(e,a){const t=Array.from(new Set(e)).filter(s=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(s)).sort((s,r)=>r.localeCompare(s));return a==="monthly"?t.map(s=>({value:s,label:St(s)})):a==="quarterly"?t.filter(r=>{const o=Number(r.slice(5,7));return o===3||o===6||o===9||o===12}).map(r=>({value:r,label:$a(r,"quarterly")})):t.filter(s=>s.endsWith("-12")).map(s=>({value:s,label:$a(s,"annual")}))}function Pt(e,a,t){const n=xt(t,a);if(n.length===0||n.some(r=>r.value===e))return e;const s=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(s){const r=s[1],o=Number(s[2]);if(a==="quarterly"){const d=String(Math.ceil(o/3)*3).padStart(2,"0"),c=`${r}-${d}`;if(n.some(u=>u.value===c))return c}else if(a==="annual"){const d=`${r}-12`;if(n.some(c=>c.value===d))return d}}return n[0].value}function ha(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function me(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${wt[t]} ${a[1]}`}function lt(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const Ua="verifat_kpi_slots_v1",hn='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',kn='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function _n(){try{const e=window.localStorage.getItem(Ua);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,s]of Object.entries(a))if(Array.isArray(s)){const r=s.filter(o=>typeof o=="string"&&o.length>0);r.length>0&&(t[n]=r)}return t}catch{return{}}}function $n(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(Ua);return}window.localStorage.setItem(Ua,JSON.stringify(e))}catch{}}function Va(e,a,t,n,s=4){const r=new Set(t.map(u=>u.key)),o=Math.min(s,t.length),d=[],c=u=>{d.length<o&&r.has(u)&&!d.includes(u)&&d.push(u)};for(const u of e[a]??[])c(u);for(const u of n)c(u);for(const u of t)c(u.key);return d}function wn(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const s=n[a];if(s===t)return{nextKeys:n,swappedIdx:null};const r=n.indexOf(t);return r>=0?(n[a]=t,n[r]=s,{nextKeys:n,swappedIdx:r}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function At(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${l(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${l(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${l(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function Et(e,a){const t=a[0];return e.map(n=>{const s=n.key===t,r=!s&&a.includes(n.key),o=s?"Aktif":r?"Tukar":"";return`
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
      `}).join("")}function Lt(e){const a=e.shortTitle??e.title;return`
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
  `}function Tt(e,a,t){const n=new Map(a.map(d=>[d.key,d])),s=t.map(d=>n.get(d)).filter(d=>!!d);if(s.length===0)return"";const[r,...o]=s;return`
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
            ${At(r)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${Et(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${hn}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${kn}</button>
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
                  ${Lt(d)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let Ne=null;function Ct(e){Ne&&(Ne(),Ne=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(b=>[b.key,b]));let n=[...e.activeKeys],s=null,r=null,o=null;const d=a.querySelector("[data-kpi-hero-inner]"),c=a.querySelector('[data-kpi-slot="0"]'),u=a.querySelector(".kpi-hero-back"),m=a.querySelector("[data-kpi-back-grid]"),S=b=>{b&&(b.classList.remove("is-swapped"),b.offsetWidth,b.classList.add("is-swapped"),window.setTimeout(()=>b.classList.remove("is-swapped"),480))},E=b=>{!d||!c||!u||(d.classList.toggle("is-flipped",b),c.setAttribute("aria-expanded",String(b)),u.setAttribute("aria-hidden",String(!b)))},p=()=>{if(s!==null){const b=a.querySelector(`[data-kpi-slot="${s}"]`);b==null||b.setAttribute("aria-expanded","false")}s=null,r&&(r.remove(),r=null),o&&(o.remove(),o=null)},v=b=>{const g=t.get(n[0]);c&&g&&(c.innerHTML=At(g),c.setAttribute("aria-label",`Ubah metrik utama: ${g.title}`)),m&&(m.innerHTML=Et(e.catalog,n));for(let _=1;_<n.length;_+=1){const L=a.querySelector(`[data-kpi-slot="${_}"]`),F=t.get(n[_]);L&&F&&(L.innerHTML=Lt(F),L.setAttribute("aria-label",`Ubah metrik: ${F.shortTitle??F.title}`))}for(const _ of b)S(_===0?c:a.querySelector(`[data-kpi-slot="${_}"]`))},$=(b,g,_)=>{const{nextKeys:L,swappedIdx:F}=wn(n,b,g),U=L.some((T,K)=>T!==n[K]);n=L,U&&(e.onChangeSlots(e.scopeKey,[...n]),v(F!==null?[b,F]:[b])),_?E(!1):p()},A=b=>{const g=Va({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=g,e.onChangeSlots(e.scopeKey,null),v(g.map((_,L)=>L)),b?E(!1):p()},k=b=>{if(E(!1),s===b){p();return}p();const g=a.querySelector(`[data-kpi-slot-wrap="${b}"]`),_=a.querySelector(`[data-kpi-slot="${b}"]`);if(!g||!_)return;s=b,_.setAttribute("aria-expanded","true");const L=n[b],F=e.catalog.map(U=>{const T=U.key===L,K=!T&&n.includes(U.key),V=T?"Aktif":K?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${T?"is-active":""}"
            role="option"
            aria-selected="${T}"
            data-kpi-pop-pick="${l(U.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${l(U.shortTitle??U.title)}</span>
              ${V?`<span class="kpi-pop-tag ${T?"is-active":""}">${V}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${l(U.valueText)}</span>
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
    `,r.addEventListener("click",U=>{const T=U.target;if(!T)return;const K=T.closest("[data-kpi-pop-pick]");if(K!=null&&K.dataset.kpiPopPick){$(b,K.dataset.kpiPopPick,!1),_.focus();return}if(T.closest('[data-kpi-reset="pop"]')){A(!1),_.focus();return}T.closest('[data-kpi-close="pop"]')&&(p(),_.focus())}),g.appendChild(r)};c==null||c.addEventListener("click",()=>{p(),E(!0)}),c==null||c.addEventListener("keydown",b=>{(b.key==="Enter"||b.key===" ")&&(b.preventDefault(),p(),E(!0))}),u==null||u.addEventListener("click",b=>{const g=b.target;if(!g)return;const _=g.closest("[data-kpi-back-pick]");if(_!=null&&_.dataset.kpiBackPick){$(0,_.dataset.kpiBackPick,!0),c==null||c.focus();return}if(g.closest('[data-kpi-reset="hero"]')){A(!0),c==null||c.focus();return}g.closest('[data-kpi-close="hero"]')&&(E(!1),c==null||c.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(b=>{b.addEventListener("click",()=>{const g=Number(b.dataset.kpiSlot??0);g>=1&&k(g)})});const P=b=>{if(!a.isConnected){w();return}const g=b.target;if(g){if(s!==null&&r&&!r.contains(g)){const _=a.querySelector(`[data-kpi-slot-wrap="${s}"]`);_!=null&&_.contains(g)||p()}d!=null&&d.classList.contains("is-flipped")&&!d.contains(g)&&E(!1)}},f=b=>{var g;if(!a.isConnected){w();return}if(b.key==="Escape")if(s!==null){const _=s;p(),(g=a.querySelector(`[data-kpi-slot="${_}"]`))==null||g.focus()}else d!=null&&d.classList.contains("is-flipped")&&(E(!1),c==null||c.focus())},w=()=>{p(),document.removeEventListener("click",P),document.removeEventListener("keydown",f),Ne===w&&(Ne=null)};document.addEventListener("click",P),document.addEventListener("keydown",f),Ne=w}function Rt(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,mobileSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,monInvoiceDrafts:null,monOpsTab:"ap",monArAging:null,monBankRecon:null,planMode:"forecast",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,planLiveSyncResult:null,planLiveSyncBusy:!1,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",openPeriodBasis:"prorata",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:_n(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0,repWaPanelOpen:!1,repWaApproved:!1,repWaPreview:null,demoStatus:null,onboardingStatus:null,onboardingSubmitting:!1,adminTab:"users",adminAlertsSubTab:"rules",adminUsers:[],adminEntities:[],adminLoading:!1,adminUserSearch:"",adminUserStatusFilter:"all",adminUserEntityFilter:"all",adminEntitySearch:"",adminEntityLevelFilter:"all",adminEntityStatusFilter:"all",adminLlmConfig:null,adminLlmProfiles:[],adminLlmChain:[],adminLlmProfilesLoading:!1,adminLlmTestingProfileId:null,adminLlmLoading:!1,adminLlmSaving:!1,adminLlmTesting:!1,adminLlmTestResult:null,adminAlertEntityId:"",adminWaSavingUserId:null,adminWaTestingUserId:null,adminUserSavingId:null,adminEditingScopeUserId:null,adminDrawer:null,adminModal:null,adminScheduler:null,adminSchedulerLoading:!1,adminSchedulerSaving:!1,adminSchedulerRunningJob:null,adminSchedulerDryRun:!0,adminBotStatus:null,adminBotStatusLoading:!1,notifDrawerOpen:!1,notifStatusFilter:"unread",notifCategoryFilter:"all",notifUnreadCount:0,notifItems:[],notifLoading:!1,notifEvaluating:!1,alertRulesCanEdit:!1,alertRulesIsCustomized:!1,alertRules:[],alertRulesLoading:!1,alertRulesSaving:!1,waBinding:null,botDrawerOpen:!1,botSending:!1,botHistory:[],contextSummary:null,contextSummaryLoading:!1,contextSummaryCollapsed:!1,closeChecklistCollapsed:!1,drilldownOpen:!1,drilldownLoading:!1,drilldownData:null,closeChecklist:null}}function Ke(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Re(e,a){var n;const t=Ke(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function Sn(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Bt(e){return["monthly","quarterly","annual"]}const xn=[{label:"Status sumber data",command:"status sumber data"},{label:"Progres tutup buku",command:"progres tutup buku"},{label:"Ringkasan laba rugi",command:"ringkasan laba rugi"},{label:"Tarik data sekarang",command:"sinkronisasi data"}];function Pn(e){var t;return(t=e.session)!=null&&t.is_demo?"":`
    <button
      type="button"
      class="bot-trigger-btn no-print"
      id="btn-bot-drawer"
      aria-expanded="${e.botDrawerOpen}"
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
  `}function rt(e){const a=document.getElementById("btn-bot-drawer"),t=document.getElementById("bot-backdrop"),n=document.getElementById("bot-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function An(e){return e.length===0?`
      <div class="state-box" style="margin:0;">
        <p style="margin:0;">Ketik perintah operasional untuk memeriksa status sumber data, progres tutup buku, ringkasan laporan, atau memicu sinkronisasi pratinjau.</p>
      </div>
    `:e.map(a=>{const t=a.role==="user"?"bot-msg bot-msg-user":`bot-msg bot-msg-reply${a.blocked?" is-blocked":""}`,n=[];a.role==="bot"&&a.intent&&n.push(a.intent),a.role==="bot"&&a.timestamp&&n.push(a.timestamp.slice(11,16));const s=n.length>0?`<div class="bot-msg-meta">${l(n.join(" | "))}</div>`:"";return`
        <div class="${t}">
          <div class="bot-msg-text">${l(a.text)}</div>
          ${s}
        </div>
      `}).join("")}function En(e){var o;if(!!((o=e.session)!=null&&o.is_demo))return"";const t=e.botDrawerOpen?"is-open":"",n=Ke(e),s=(n==null?void 0:n.entity_name)??e.entityId,r=xn.map(d=>`<button type="button" class="bot-chip" data-bot-quick="${l(d.command)}" ${e.botSending?"disabled":""}>${l(d.label)}</button>`).join("");return`
    <div class="sheet-backdrop ${t}" id="bot-backdrop" aria-hidden="${!e.botDrawerOpen}"></div>
    <aside
      class="bot-drawer ${t}"
      id="bot-drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bot-drawer-title"
      aria-hidden="${!e.botDrawerOpen}"
    >
      <div class="bot-drawer-head">
        <div>
          <h2 id="bot-drawer-title" style="margin:0;">Asisten Bot veriFAT</h2>
          <p class="subline" style="margin:2px 0 0;">Konteks aktif: ${l(s)} | ${l(e.period)}</p>
        </div>
        <button type="button" class="btn" id="btn-close-bot">Tutup</button>
      </div>
      <div class="bot-quick-chips" aria-label="Perintah cepat">
        ${r}
      </div>
      <div class="bot-msg-list" id="bot-msg-list" aria-live="polite">
        ${An(e.botHistory)}
      </div>
      <form class="bot-form" id="bot-command-form">
        <label class="sr-only" for="bot-command-input">Pesan perintah ke Asisten Bot</label>
        <input
          id="bot-command-input"
          type="text"
          maxlength="2000"
          autocomplete="off"
          placeholder="Contoh: cek status sumber data"
          ${e.botSending?"disabled":""}
        >
        <button type="submit" class="btn btn-primary" id="btn-bot-send" ${e.botSending?"disabled":""}>
          ${e.botSending?"Mengirim...":"Kirim"}
        </button>
      </form>
    </aside>
  `}function Ln(e,a,t){var o,d,c;(o=e.querySelector("#btn-bot-drawer"))==null||o.addEventListener("click",u=>{u.stopPropagation(),t.onToggleBotDrawer(!a.botDrawerOpen)}),(d=e.querySelector("#btn-close-bot"))==null||d.addEventListener("click",()=>{t.onToggleBotDrawer(!1)}),(c=e.querySelector("#bot-backdrop"))==null||c.addEventListener("click",()=>{t.onToggleBotDrawer(!1)}),e.querySelectorAll("[data-bot-quick]").forEach(u=>{u.addEventListener("click",()=>{const m=(u.dataset.botQuick??"").trim();m&&!a.botSending&&t.onSendBotCommand(m)})});const n=e.querySelector("#bot-command-form"),s=e.querySelector("#bot-command-input");n==null||n.addEventListener("submit",u=>{u.preventDefault();const m=((s==null?void 0:s.value)??"").trim();!m||a.botSending||(s&&(s.value=""),t.onSendBotCommand(m))});const r=e.querySelector("#bot-msg-list");r&&a.botDrawerOpen&&(r.scrollTop=r.scrollHeight)}function Tn(e,a=[]){return Array.from({length:e},(t,n)=>`<div class="skel skel-line" style="width:${a[n%a.length]??"100%"};"></div>`).join("")}function Ya(){return`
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
  `}function qe(e=4,a=4,t="Memuat data tabel..."){const n=Math.max(1,Math.min(12,e)),s=Math.max(2,Math.min(8,a)),r=Array.from({length:n},(o,d)=>{const c=Array.from({length:s},(u,m)=>`<div class="skel skel-line" style="width:${m===0?"78%":(d+m)%2===0?"62%":"48%"};"></div>`).join("");return`<div class="skel-table-row" style="grid-template-columns:repeat(${s}, minmax(0, 1fr));">${c}</div>`}).join("");return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(t)}</span>
      <div class="skel-table">${r}</div>
    </div>
  `}function ia(e=3,a="Memuat data..."){const t=["54%","92%","78%","86%","64%"];return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${l(a)}</span>
      <div class="card skel-card-pad">
        ${Tn(Math.max(1,Math.min(8,e)),t)}
      </div>
    </div>
  `}function Cn(e="Ringkasan"){return`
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
  `}function Rn(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat arsip laporan resmi...</span>
      ${Ya()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:18px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:18px; margin-bottom:12px;"></div>
        ${qe(4,5,"Memuat baris laporan...")}
      </div>
    </div>
  `}function Bn(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat paket Laporan Resmi Direksi...</span>
      <div class="skel-tabs">
        ${Array.from({length:6},(e,a)=>`<div class="skel skel-pill" style="width:${a===0?112:96}px;"></div>`).join("")}
      </div>
      ${Ya()}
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
  `}function Dn(){return`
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
  `}function Mn(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat data kas likuid dan daftar tagihan pemasok...</span>
      <div class="skel-pulse-grid">
        ${Array.from({length:4},()=>`
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:56%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:20px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
      ${Ya()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:16px; margin-bottom:12px;"></div>
        ${qe(4,5,"Memuat daftar tagihan...")}
      </div>
    </div>
  `}function In(){return`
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
        ${qe(5,6,"Memuat matriks 12 bulan...")}
      </div>
    </div>
  `}const Dt='<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Mt(e,a){const t=e.contextSummary,n=e.contextSummaryCollapsed;if(!t&&!e.contextSummaryLoading)return"";const s=t!=null&&t.source_sha256?t.source_sha256.slice(0,8):"",r=n?`Buka Ringkasan Konteks (${a})`:`Lipat Ringkasan Konteks (${a})`;let o="";if(e.contextSummaryLoading&&!t)o=Cn(a);else if(t){const c=(t.highlights??[]).slice(0,3).map(u=>{const m=M(u.delta_idr??null),S=M(u.delta_pct??null);let E='<span class="val-na">n.a.</span>';if(m!==null||S!==null){const v=de(m!==null?m:S??0,!0,u.higher_is_better),$=[];if(m!==null){const A=m>0?"+":"";$.push(`${A}${N(u.delta_idr??null)}`)}S!==null&&$.push(`(${ie(S,!0)})`),E=`<span class="${v}">${l($.join(" "))}</span>`}return`
          <div class="ctx-summary-item">
            <div class="ctx-summary-item-top">
              <span class="ctx-summary-lbl">${l(u.label)}</span>
              <span class="badge">${l(u.comparator_basis)}</span>
            </div>
            <div class="ctx-summary-val">${l(N(u.value_idr))}</div>
            <div class="ctx-summary-vs">
              <span>${l(u.comparator_basis)}:</span>
              ${E}
            </div>
            <p class="ctx-summary-exp">${l(u.explanation)}</p>
          </div>
        `}).join("");o=`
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
          aria-label="${l(r)}"
          title="${l(r)}"
        >
          ${Dt}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="ctx-summary-body" aria-hidden="${n}">
        <div class="collapse-panel-inner">${o}</div>
      </div>
    </section>
  `}function Fn(e,a=""){const t=document.getElementById("card-context-summary"),n=document.getElementById("btn-toggle-ctx-summary"),s=document.getElementById("ctx-summary-body");if(!t||!n||!s)return!1;t.classList.toggle("is-collapsed",e),n.setAttribute("aria-expanded",String(!e)),s.setAttribute("aria-hidden",String(e));const r=e?`Buka Ringkasan Konteks${a?` (${a})`:""}`:`Lipat Ringkasan Konteks${a?` (${a})`:""}`;return n.setAttribute("aria-label",r),n.setAttribute("title",r),!0}function It(e,a,t){var n;(n=e.querySelector("#btn-toggle-ctx-summary"))==null||n.addEventListener("click",()=>{t.onToggleContextSummary(!a.contextSummaryCollapsed)})}const jn={ap_due:"Utang Pemasok (AP)",ar_due:"Piutang Klien (AR)",cash_floor:"Batas Aman Kas 14 Hari",cost_spike:"Lonjakan Biaya >5%",consolidation:"Selisih Eliminasi Grup",daily_digest:"Ringkasan Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan",sync_warning:"Peringatan Sinkronisasi Data"};function On(e){const a=Math.max(0,e.notifUnreadCount),t=a>99?"99+":String(a);return`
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
  `}function ot(e){const a=document.getElementById("btn-notif-bell"),t=document.getElementById("notif-backdrop"),n=document.getElementById("notif-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Un(e){var r;const a=!!((r=e.session)!=null&&r.is_demo),t=e.notifDrawerOpen?"is-open":"",n=[{key:"unread",label:"Belum Dibaca"},{key:"all",label:"Semua"},{key:"snoozed",label:"Ditunda"},{key:"resolved",label:"Selesai"}],s=e.notifLoading&&e.notifItems.length===0?ia(4,"Memuat daftar notifikasi..."):e.notifItems.length===0?'<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>':e.notifItems.map(o=>{const d=o.severity==="high"?'<span class="badge is-danger">Prioritas Tinggi</span>':o.severity==="medium"?'<span class="badge is-warn">Perlu Tindak Lanjut</span>':'<span class="badge is-ok">Informasi</span>',c=o.status==="unread"?"Belum Dibaca":o.status==="snoozed"?`Ditunda${o.snoozed_until?` hingga ${o.snoozed_until.slice(0,16).replace("T"," ")}`:""}`:o.status==="resolved"?"Selesai":"Sudah Dibaca",m=M(o.amount_idr??null)!==null?`<strong>${l(N(o.amount_idr??null))}</strong>`:"",S=o.due_date?`<span>Jatuh tempo: ${l(o.due_date)}</span>`:"";return`
              <article class="notif-item ${o.status==="unread"?"is-unread":""} ${o.status==="resolved"?"is-resolved":""}" data-notif-id="${l(o.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${l(jn[o.category]??o.category)}</span>
                  ${d}
                </div>
                <div class="notif-title">${l(o.title)}</div>
                <p class="notif-summary">${l(o.summary)}</p>
                ${m||S?`<div class="notif-meta">${m}${S}</div>`:""}
                <div class="subline" style="margin:0; font-size:0.74rem;">Status: ${l(c)}</div>
                <div class="notif-actions">
                  ${o.status==="unread"?`<button type="button" class="btn" data-notif-act="mark_read" data-nid="${l(o.id)}" ${a?"disabled":""}>Tandai Dibaca</button>`:""}
                  ${o.status!=="resolved"?`<button type="button" class="btn btn-primary" data-notif-act="resolve" data-nid="${l(o.id)}" ${a?"disabled":""}>Tandai Selesai</button>
                         <button type="button" class="btn btn-soft" data-notif-act="snooze" data-nid="${l(o.id)}" ${a?"disabled":""}>Tunda 24 Jam</button>`:""}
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
            ${n.map(o=>`<button type="button" role="tab" class="seg-btn" data-notif-status="${o.key}" aria-selected="${e.notifStatusFilter===o.key}">${l(o.label)}</button>`).join("")}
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
  `}function Kn(e,a,t){var n,s,r,o,d;(n=e.querySelector("#btn-notif-bell"))==null||n.addEventListener("click",c=>{c.stopPropagation(),t.onToggleNotifDrawer(!a.notifDrawerOpen)}),(s=e.querySelector("#btn-close-notif"))==null||s.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),(r=e.querySelector("#notif-backdrop"))==null||r.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),e.querySelectorAll("[data-notif-status]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.notifStatus;u&&t.onChangeNotifFilter(u,a.notifCategoryFilter)})}),(o=e.querySelector("#sel-notif-category"))==null||o.addEventListener("change",c=>{const u=c.target.value;t.onChangeNotifFilter(a.notifStatusFilter,u)}),(d=e.querySelector("#btn-eval-alerts"))==null||d.addEventListener("click",()=>{t.onEvaluateAlerts()}),e.querySelectorAll("[data-notif-act]").forEach(c=>{c.addEventListener("click",()=>{const u=c.dataset.nid,m=c.dataset.notifAct;!u||!m||t.onActNotification(u,m==="snooze"?{action:"snooze",snooze_hours:24}:{action:m})})})}const qn=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function Ft(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function Nn(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Hn(e,a,t){var o,d,c,u,m,S;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `;const s=E=>{e.querySelectorAll("[data-wiz-panel]").forEach(p=>{p.style.display=Number(p.dataset.wizPanel)===E?"":"none"}),e.querySelectorAll("[data-wiz-pill]").forEach(p=>{const v=Number(p.dataset.wizPill);p.classList.toggle("is-active",v===E),p.classList.toggle("is-done",v<E)})},r=()=>{const E=[];return e.querySelectorAll("[data-onb-row]").forEach(p=>{const v=b=>{var g;return((g=p.querySelector(`[data-onb-f="${b}"]`))==null?void 0:g.value.trim())??""},$=v("entity_id"),A=v("entity_name");if(!$||!A)return;const k=v("entity_level")==="branch"?"branch":"unit",P=k==="branch"&&v("parent_entity_id")||null,f=v("reporting_scope")==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",w=v("wa_aliases").split(",").map(b=>b.trim().toLowerCase()).filter(Boolean);E.push({entity_id:$,entity_name:A,sector:v("sector")||"other_sector",entity_level:k,parent_entity_id:P,reporting_scope:f,min_cash_floor_days:14,wa_aliases:w,erp_branch_code:v("erp_branch_code")||null})}),E};(o=e.querySelector("#btn-onb-next-1"))==null||o.addEventListener("click",()=>{s(2)}),(d=e.querySelector("#btn-onb-back-2"))==null||d.addEventListener("click",()=>s(1)),(c=e.querySelector("#btn-onb-next-2"))==null||c.addEventListener("click",()=>{var k,P,f;const E=((k=e.querySelector("#onb-company-id"))==null?void 0:k.value.trim())??"",p=((P=e.querySelector("#onb-company-name"))==null?void 0:P.value.trim())??"",v=((f=e.querySelector("#onb-admin-user"))==null?void 0:f.value.trim())??"",$=r(),A=e.querySelector("#onb-review-summary");A&&(A.innerHTML=`
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${l(p)} (${l(E)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${l(v)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${$.length}):</strong> ${$.map(w=>`${l(w.entity_name)} [${w.entity_level==="branch"?"Cabang":"Unit"}]`).join(", ")||"Belum ada entitas"}</p>
      `),s(3)}),(u=e.querySelector("#btn-onb-back-3"))==null||u.addEventListener("click",()=>s(2)),(m=e.querySelector("#btn-onb-add-entity"))==null||m.addEventListener("click",()=>{const E=e.querySelector("#onb-entities-list"),p=E==null?void 0:E.querySelector("[data-onb-row]");if(!E||!p)return;const v=p.cloneNode(!0),$=E.querySelectorAll("[data-onb-row]").length;v.dataset.onbRow=String($),v.querySelectorAll("[data-onb-f]").forEach(A=>{A.tagName==="INPUT"&&(A.value="")}),E.appendChild(v)}),(S=e.querySelector("#onboarding-form"))==null||S.addEventListener("submit",async E=>{var f,w,b,g,_,L;E.preventDefault();const p=((f=e.querySelector("#onb-company-id"))==null?void 0:f.value.trim())??"",v=((w=e.querySelector("#onb-company-name"))==null?void 0:w.value.trim())??"",$=((b=e.querySelector("#onb-admin-user"))==null?void 0:b.value.trim())??"",A=((g=e.querySelector("#onb-admin-name"))==null?void 0:g.value.trim())??"",k=((_=e.querySelector("#onb-admin-pass"))==null?void 0:_.value)??"",P=r();await((L=t.onBootstrapOnboarding)==null?void 0:L.call(t,{company_id:p,company_name:v,currency_code:"IDR",fiscal_year_start_month:1,admin_username:$,admin_full_name:A,admin_password:k,entities:P}))})}function Gn(e,a,t){var r,o,d;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `,(o=e.querySelector("#btn-demo-cfo"))==null||o.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"cfo")}),(d=e.querySelector("#btn-demo-analyst"))==null||d.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"analyst")});const s=e.querySelector("#login-form");s==null||s.addEventListener("submit",async c=>{c.preventDefault();const u=e.querySelector("#inp-username"),m=e.querySelector("#inp-password"),S=e.querySelector("#btn-login-submit"),E=(u==null?void 0:u.value.trim())??"",p=(m==null?void 0:m.value)??"";if(E.length<2||p.length<6){const v=e.querySelector(".feedback-banner");if(v)v.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const $=document.createElement("div");$.className="feedback-banner is-error",$.setAttribute("role","alert"),$.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",s.before($)}u==null||u.focus();return}S&&(S.disabled=!0,S.textContent="Memverifikasi sesi..."),await t.onLogin(E,p)})}function zn(e,a,t,n,s=!1){var T,K,V,Q,ee,X,O,G,x,q,R;const r=a.session;if(!r){if(a.onboardingStatus&&!a.onboardingStatus.initialized&&!((T=a.demoStatus)!=null&&T.demo_enabled)){Hn(e,a,t);return}Gn(e,a,t);return}const o=Ke(a),d=Bt(),c=o&&o.periods.length>0?o.periods:qn,u=xt(c,a.cycle),m=a.activeTab==="monitoring",S=a.activeTab==="planning",E=a.activeTab==="admin",p=((K=a.workspace)==null?void 0:K.report.checks)??[],v=p.filter(h=>h.passed).length,$=m?`<span class="badge is-ok">Rentang aktif: ${l(me(a.monStartDate))} s.d. ${l(me(a.monEndDate))}</span>`:S?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:p.length>0?`<span class="badge ${(V=a.workspace)!=null&&V.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${v}/${p.length}${(Q=a.workspace)!=null&&Q.report.ready?" Cocok":""}</span>`:`<span class="badge">${l(ha(a.cycle))}</span>`,A=h=>h.is_group||h.entity_level==="group"?"Grup":h.entity_level==="branch"?h.reporting_scope==="pnl_cash_only"?"Cabang | L/R & Kas":"Cabang":h.has_children&&(h.children_count??0)>0?`Unit | ${h.children_count} Cabang`:"Unit",k=r.scopes.map(h=>{const j=h.company_id===a.companyId&&h.entity_id===a.entityId;return`
        <button type="button" class="unit-opt${h.entity_level==="branch"?" is-branch":""}" role="menuitemradio" data-popover-scope="${l(h.company_id)}::${l(h.entity_id)}" aria-checked="${j}">
          <span class="unit-opt-name">${l(h.entity_name)}</span>
          <span class="badge ${j?"is-ok":""}">${l(A(h))}</span>
        </button>
      `}).join(""),P=u.map(h=>`<option value="${l(h.value)}" ${h.value===a.period?"selected":""}>${l(h.label)}</option>`).join(""),f=d.map(h=>`<button type="button" class="seg-btn" data-ctx-cycle="${h}" aria-pressed="${h===a.cycle}">${l(ha(h))}</button>`).join(""),w=m||S||E?`<div class="ctx-right">${$}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${f}</div>
        </div>
        <div class="field">
          <label for="ctx-period">Periode</label>
          <select id="ctx-period">${P}</select>
        </div>
        <div class="ctx-right">${$}</div>
      </div>
    `,b=E?`Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${r.company_id}`:m?`${(o==null?void 0:o.entity_name)??a.entityId} | Rentang ${me(a.monStartDate)} s.d. ${me(a.monEndDate)}`:S?`${(o==null?void 0:o.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(o==null?void 0:o.entity_name)??a.entityId} | ${$a(a.period,a.cycle)} | Siklus ${ha(a.cycle)}`,g=a.feedback?`is-${a.feedback.tone}`:"",_=a.feedback?`<div class="feedback-banner ${g}" role="status" aria-live="polite" aria-atomic="true"><span>${l(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',L={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",reporting:"Laporan Resmi Direksi",admin:"Pengaturan Admin dan Entitas"},F=r.scopes.map(h=>{const j=h.company_id===a.companyId&&h.entity_id===a.entityId,I=h.entity_level==="branch";return`<button type="button" class="btn ${j?"btn-primary":""}${I?" is-branch":""}" style="width:100%; justify-content:space-between;${I?" padding-left:24px;":""}" data-sheet-scope="${l(h.company_id)}::${l(h.entity_id)}"><span>${l(h.entity_name)}</span><span>${l(A(h))}</span></button>`}).join("");e.innerHTML=`
    <div class="app-canvas-shell" id="app-shell">
      <header class="focus-nav" role="banner">
        <div class="focus-nav-inner">
          <div class="focus-brand">
            <div class="brand-mark" aria-hidden="true">vF</div>
            <div>
              <span class="brand-name">veriFAT</span>
              <span class="brand-sub">${l(r.company_id)}</span>
            </div>
          </div>

          <nav class="nav-tabs" role="tablist" aria-label="Ruang kerja utama">
            <button type="button" role="tab" class="nav-tab" data-ws="monitoring" aria-selected="${a.activeTab==="monitoring"}">Monitoring Harian</button>
            <button type="button" role="tab" class="nav-tab" data-ws="planning" aria-selected="${a.activeTab==="planning"}">Anggaran &amp; Prakiraan</button>
            <button type="button" role="tab" class="nav-tab" data-ws="analyst" aria-selected="${a.activeTab==="analyst"}">Ruang Analis</button>
            <button type="button" role="tab" class="nav-tab" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan Resmi</button>
            ${r.is_admin&&!r.is_demo?`<button type="button" role="tab" class="nav-tab" data-ws="admin" aria-selected="${a.activeTab==="admin"}">Admin</button>`:""}
          </nav>

          <div class="nav-right-cluster">
            ${Pn(a)}
            ${On(a)}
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
                  ${k}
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
            <h1>${l(L[a.activeTab])}</h1>
            <p class="subline">${l(b)}</p>
          </div>
          ${w}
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
      <button type="button" class="mob-btn" data-ws="analyst" aria-selected="${a.activeTab==="analyst"}">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${a.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Unit</button>
    </nav>

    ${Un(a)}
    ${En(a)}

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
        <span class="subline">${l(r.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `,(ee=e.querySelector("#btn-unit-popover"))==null||ee.addEventListener("click",h=>{h.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(X=e.querySelector("#btn-logout"))==null||X.addEventListener("click",()=>void t.onLogout()),(O=e.querySelector("#btn-mob-logout"))==null||O.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(h=>{h.addEventListener("click",()=>{const j=h.dataset.ws;t.onSelectTab(j)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(h=>{h.addEventListener("click",()=>{const j=h.dataset.popoverScope??h.dataset.sheetScope??"",[I,Y]=j.split("::");I&&Y&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(I,Y))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(h=>{h.addEventListener("click",()=>{const j=h.dataset.ctxCycle;j&&t.onSelectCycle(j)})}),(G=e.querySelector("#ctx-period"))==null||G.addEventListener("change",h=>{t.onSelectPeriod(h.target.value)}),(x=e.querySelector("#btn-mob-sheet"))==null||x.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(q=e.querySelector("#btn-close-sheet"))==null||q.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(R=e.querySelector("#sheet-backdrop"))==null||R.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),Kn(e,a,t),Ln(e,a,t);const U=e.querySelector("#workspace-slot");U&&n(U)}const jt=["read","edit","approve","run","publish"],Ot={read:"Baca",edit:"Ubah",approve:"Setuju",run:"Cek",publish:"Terbit"},Ut=[{value:"fnb_hospitality",label:"Kuliner & Hospitalitas"},{value:"retail_trading",label:"Ritel & Perdagangan"},{value:"services_b2b",label:"Jasa B2B"},{value:"logistics_distribution",label:"Logistik & Distribusi"},{value:"property_leasing",label:"Properti & Sewa"},{value:"manufacturing_light",label:"Manufaktur Ringan"},{value:"agriculture_processing",label:"Agribisnis & Pengolahan"},{value:"digital_commerce",label:"Niaga Digital"},{value:"healthcare_clinic",label:"Kesehatan & Klinik"},{value:"other_sector",label:"Sektor Lainnya"}],Wn=new Map(Ut.map(e=>[e.value,e.label])),Ra={primary:"Utama",fallback:"Cadangan",standby:"Siaga"},Ka={gemini:"Gemini (AI Studio)",ollama:"Ollama Lokal",deterministic:"Mode Deterministik"},Vn=[{value:"auto",label:"Otomatis (sesuai hak akses)"},{value:"executive",label:"Direktur / Eksekutif (Ringkasan grup)"},{value:"unit_manager",label:"Manajer Unit (Unit dan cabang anak)"},{value:"branch_head",label:"Kepala Cabang (Fokus cabang)"}],Yn={auto:"Otomatis",executive:"Eksekutif",unit_manager:"Manajer Unit",branch_head:"Kepala Cabang"},Ja=[{key:"daily_cash",field:"digest_daily_cash",label:"Kas Harian",shortLabel:"Kas Harian"},{key:"urgent_bills",field:"digest_urgent_bills",label:"Tagihan Jatuh Tempo & AP/AR",shortLabel:"Tagihan"},{key:"weekly_cash",field:"digest_weekly_cash",label:"Ringkasan Kas Mingguan",shortLabel:"Mingguan"},{key:"monthly_report",field:"digest_monthly_report",label:"Laporan Tutup Buku Bulanan",shortLabel:"Bulanan"}],Kt=[{rule_key:"ap_due_urgent",label:"Utang Pemasok Jatuh Tempo (AP)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"ar_due_urgent",label:"Piutang Klien Jatuh Tempo (AR)",enabled:!0,schedule_wib:"08:00",threshold_days:7,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"cash_floor_warning",label:"Peringatan Batas Aman Kas 14 Hari",enabled:!0,schedule_wib:"08:00",threshold_days:14,threshold_pct:null,channels:["web","whatsapp"]},{rule_key:"spend_price_spike",label:"Lonjakan Biaya Operasional",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:"5.00",channels:["web","whatsapp"]},{rule_key:"daily_digest",label:"Ringkasan Harian Kas dan Tagihan",enabled:!0,schedule_wib:"17:30",threshold_days:null,threshold_pct:null,channels:["web","whatsapp"]}],Jn=[{value:1,label:"Senin"},{value:2,label:"Selasa"},{value:3,label:"Rabu"},{value:4,label:"Kamis"},{value:5,label:"Jumat"},{value:6,label:"Sabtu"},{value:7,label:"Minggu"}],dt={sync:"Sinkronisasi Data",daily_alerts:"Pengingat Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan"};function Xn(e){return e==="branch_head"?{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!1}:{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0}}function qt(e){if(e.wa_preferences)return e.wa_preferences;const a=e.scopes.some(n=>n.is_group_scope),t=e.scopes.length;return{recipient_role_profile:"auto",digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0,effective_mode:a||t>1?"multi":"single",effective_entity_count:t}}function Nt(e){const a=e.filter(o=>(o.entity_level??"unit")!=="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),t=e.filter(o=>(o.entity_level??"unit")==="branch").sort((o,d)=>o.entity_id.localeCompare(d.entity_id)),n=new Map;for(const o of t){const d=o.parent_entity_id??"",c=n.get(d)??[];c.push(o),n.set(d,c)}const s=[],r=new Set;for(const o of a){s.push({entity:o,depth:0}),r.add(o.entity_id);for(const d of n.get(o.entity_id)??[])s.push({entity:d,depth:1}),r.add(d.entity_id)}for(const o of t)r.has(o.entity_id)||s.push({entity:o,depth:1});return s}function Zn(e){const a=new Map(e.map(t=>[t.rule_key,t]));return Kt.map(t=>{const n=a.get(t.rule_key);return n?{...t,...n}:{...t}})}function qa(e){if(!e)return"Belum ada";const a=new Date(e);if(Number.isNaN(a.getTime()))return e.slice(0,16);const t=n=>String(n).padStart(2,"0");return`${a.getFullYear()}-${t(a.getMonth()+1)}-${t(a.getDate())} ${t(a.getHours())}:${t(a.getMinutes())}`}function Qn(e){var S,E;const a=e.adminUsers.filter(p=>p.is_active&&!p.is_demo).length,t=e.adminUsers.filter(p=>!p.is_demo).length,n=e.adminEntities.filter(p=>p.is_active).length,s=e.adminEntities.filter(p=>(p.entity_level??"unit")==="unit").length,r=e.adminEntities.filter(p=>(p.entity_level??"unit")==="branch").length,o=e.adminLlmProfiles.find(p=>p.role==="primary"),d=o?Ka[o.provider]:e.adminLlmConfig?Ka[e.adminLlmConfig.provider]:"Mode Deterministik",c=(o==null?void 0:o.model_name)??((S=e.adminLlmConfig)==null?void 0:S.model_name)??"deterministic",u=e.adminUsers.filter(p=>!!p.wa_bound&&!p.is_demo).length,m=(E=e.adminBotStatus)!=null&&E.device_connected?"Gateway terhubung":"Gateway belum aktif";return`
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
        <span class="admin-kpi-meta">${l(m)}</span>
      </div>
    </section>
  `}function ei(e,a,t){const n=new Map(t.map(r=>[r.entity_id,r]));return[{id:e,label:`Konsolidasi Grup (${e})`,isGroup:!0,depth:0},...Nt(a).map(({entity:r,depth:o})=>({id:r.entity_id,label:`${o>0?"Cabang: ":""}${r.entity_name}`,isGroup:!1,depth:o}))].map(r=>{const o=n.get(r.id),d=new Set((o==null?void 0:o.permissions)??[]),c=r.depth>0?' style="padding-left:18px;"':"";return`
        <tr data-scope-row="${l(r.id)}" data-is-group="${r.isGroup?"1":"0"}">
          <td${c}>
            <strong>${l(r.label)}</strong>
            <div class="muted" style="font-size:0.71rem;">${l(r.id)}</div>
          </td>
          ${jt.map(u=>{const m=d.has(u)?"checked":"";return`
              <td>
                <input
                  type="checkbox"
                  data-matrix-ent="${l(r.id)}"
                  data-matrix-perm="${u}"
                  data-matrix-group="${r.isGroup?"1":"0"}"
                  ${m}
                  aria-label="${l(Ot[u])} untuk ${l(r.label)}"
                />
              </td>
            `}).join("")}
        </tr>
      `}).join("")}function ai(e){const a=new Map;return e.querySelectorAll("input[data-matrix-ent]").forEach(t=>{if(!t.checked)return;const n=t.dataset.matrixEnt??"",s=t.dataset.matrixPerm,r=t.dataset.matrixGroup==="1";if(!n)return;const o=a.get(n)??{isGroup:r,perms:new Set};o.perms.add(s),o.perms.add("read"),a.set(n,o)}),Array.from(a.entries()).map(([t,n])=>({entity_id:t,is_group_scope:n.isGroup,permissions:Array.from(n.perms)}))}function ti(e){const a=e.adminDrawer;if(!a)return"";let t="",n="",s="Simpan",r="admin-drawer-form";if(a.kind==="user_create"||a.kind==="user_edit"){const o=a.kind==="user_edit",d=o?e.adminUsers.find(c=>c.user_id===a.targetId)??null:null;if(o&&!d)return"";t=o?`Ubah Operator: ${d.username}`:"Tambah Operator",s=o?"Simpan Perubahan":"Tambah Operator",r="admin-user-drawer-form",n=`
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
              ${jt.map(c=>`<th>${l(Ot[c])}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${ei(e.companyId,e.adminEntities,(d==null?void 0:d.scopes)??[])}
          </tbody>
        </table>
      </div>
    `}else if(a.kind==="entity_create"||a.kind==="entity_edit"){const o=a.kind==="entity_edit",d=o?e.adminEntities.find(m=>m.entity_id===a.targetId)??null:null;if(o&&!d)return"";const c=(d==null?void 0:d.entity_level)==="branch"?"branch":"unit",u=e.adminEntities.filter(m=>(m.entity_level??"unit")==="unit"&&m.entity_id!==(d==null?void 0:d.entity_id));t=o?`Ubah Entitas: ${d.entity_id}`:"Tambah Entitas",s=o?"Simpan Perubahan":"Tambah Entitas",r="admin-entity-drawer-form",n=`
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
            ${Ut.map(m=>`<option value="${m.value}" ${((d==null?void 0:d.sector)??"retail_trading")===m.value?"selected":""}>${l(m.label)}</option>`).join("")}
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
    `}else if(a.kind==="llm_create"||a.kind==="llm_edit"){const o=a.kind==="llm_edit",d=o?e.adminLlmProfiles.find(m=>m.profile_id===a.targetId)??null:null;if(o&&!d)return"";const c=(d==null?void 0:d.provider)??"gemini",u=!!(d!=null&&d.is_system_default);t=o?`Ubah Profil LLM: ${d.profile_name}`:"Tambah Profil LLM",s=o?"Simpan Profil":"Tambah Profil",r="admin-llm-drawer-form",n=`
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
    `}else if(a.kind==="wa_bind"){const o=e.adminUsers.find(c=>c.user_id===a.targetId)??null;if(!o)return"";const d=qt(o);t=o.wa_bound?`Ubah Tautan WhatsApp: ${o.username}`:`Tautkan WhatsApp: ${o.username}`,s=o.wa_bound?"Simpan Tautan":"Tautkan WhatsApp",r="admin-wa-drawer-form",n=`
      <div class="admin-form-field">
        <label for="adm-wa-phone">Nomor WhatsApp (Format E.164)</label>
        <input id="adm-wa-phone" name="whatsapp_e164" type="tel" autocomplete="off" ${o.wa_bound?"":"required"} placeholder="${o.wa_bound?`Tersimpan (${o.wa_masked_number}). Isi hanya jika ganti nomor.`:"+6281234567890"}" />
        <p class="admin-form-hint">Nomor dienkripsi Fernet dan hanya ditampilkan tersamarkan pada daftar penerima.</p>
      </div>
      <div class="admin-form-field">
        <label for="adm-wa-profile">Profil Peran Penerima</label>
        <select id="adm-wa-profile" name="recipient_role_profile">
          ${Vn.map(c=>`<option value="${c.value}" ${d.recipient_role_profile===c.value?"selected":""}>${l(c.label)}</option>`).join("")}
        </select>
      </div>
      <div class="admin-form-field">
        <label>Pilihan Laporan Otomatis WhatsApp</label>
        ${Ja.map(c=>`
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
  `}function ni(e){const a=e.adminModal;if(!a)return"";let t="",n="Konfirmasi",s=!1,r="";switch(a.kind){case"user_deactivate":t=`Operator ${a.label} tidak dapat masuk ke veriFAT Web sampai diaktifkan kembali. Seluruh sesi aktif akan dicabut.`,n="Nonaktifkan",s=!0;break;case"user_reactivate":t=`Aktifkan kembali akun operator ${a.label} beserta cakupan akses terakhirnya?`,n="Aktifkan";break;case"user_delete":t=`Hapus permanen operator ${a.label}? Tindakan ini hanya tersedia untuk akun tanpa riwayat audit atau transaksi.`,n="Hapus Permanen",s=!0;break;case"entity_archive":t=`Entitas ${a.label} akan diarsipkan dan disembunyikan dari daftar operasional aktif. Data historis tetap terjaga.`,n="Arsipkan",s=!0;break;case"entity_reactivate":t=`Aktifkan kembali entitas ${a.label} pada registri operasional dan konsolidasi grup?`,n="Aktifkan";break;case"entity_delete":t=`Hapus permanen entitas ${a.label}? Tindakan ini akan menghapus konfigurasi disk serta baris dim_entity di DuckDB.`,n="Hapus Permanen",s=!0;break;case"llm_delete":t=`Hapus profil LLM ${a.label}? Tindakan ini tidak dapat dibatalkan.`,n="Hapus Profil",s=!0;break;case"llm_reset":t="Seluruh penyedia LLM eksternal akan dipindahkan ke status Siaga dan sistem kembali memakai Mode Deterministik.",n="Reset ke Deterministik",s=!0;break;case"alert_reset":t=`Kembalikan 5 aturan pengingat entitas ${a.label} ke pengaturan bawaan sistem?`,n="Reset ke Bawaan",s=!0;break;case"alert_clone":{const o=e.adminEntities.filter(d=>d.entity_id!==a.targetId&&d.is_active);t=`Pilih entitas sasaran yang akan menerima salinan 5 aturan pengingat dari ${a.label}.`,n="Salin Aturan",r=o.length?`<div class="admin-clone-list">${o.map(d=>`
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
  `}function ii(e){const a=e.adminUserSearch.trim().toLowerCase(),t=e.adminUsers.filter(s=>!(e.adminUserStatusFilter==="active"&&!s.is_active||e.adminUserStatusFilter==="inactive"&&s.is_active||e.adminUserEntityFilter!=="all"&&!s.scopes.some(r=>r.entity_id===e.adminUserEntityFilter||r.entity_id==="*")||a&&!`${s.username} ${s.full_name}`.toLowerCase().includes(a))),n=e.adminLoading?qe(5,5):t.length===0?'<tr><td colspan="5" class="muted" style="text-align:center;padding:20px;">Tidak ada operator yang sesuai filter.</td></tr>':t.map(s=>{var m;const r=s.user_id===((m=e.session)==null?void 0:m.user_id),o=!s.is_demo&&!s.has_audit_history&&!r,d=s.scopes.length?s.scopes.slice(0,3).map(S=>`<span class="admin-pill-neutral" title="${l(S.permissions.join(", "))}">${l(S.is_group_scope?"Grup":S.entity_id)}</span>`).join(" ")+(s.scopes.length>3?` <span class="muted">+${s.scopes.length-3}</span>`:""):'<span class="muted">Belum ada</span>',c=s.is_demo?'<span class="admin-pill-warn">Demo Baca-Saja</span>':s.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Nonaktif</span>',u=s.is_demo?'<span class="muted" style="font-size:0.78rem;">Terkunci sistem</span>':`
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
  `}function si(e){const a=e.adminEntitySearch.trim().toLowerCase(),t=e.adminEntities.filter(r=>{const o=r.entity_level??"unit";return!(e.adminEntityLevelFilter!=="all"&&o!==e.adminEntityLevelFilter||e.adminEntityStatusFilter==="active"&&!r.is_active||e.adminEntityStatusFilter==="archived"&&r.is_active||a&&!`${r.entity_id} ${r.entity_name} ${r.sector}`.toLowerCase().includes(a))}),n=Nt(t),s=e.adminLoading?qe(6,5):n.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Tidak ada entitas bisnis yang sesuai filter.</td></tr>':n.map(({entity:r,depth:o})=>{const d=(r.entity_level??"unit")==="branch"?"Cabang":"Unit Induk",c=Wn.get(r.sector)??r.sector,u=!r.has_children&&!r.has_financial_data,m=r.is_active?'<span class="admin-pill-ok">Aktif</span>':'<span class="admin-pill-neutral">Arsip</span>';return`
              <tr>
                <td${o>0?' style="padding-left:24px;"':""}>
                  <strong>${l(r.entity_name)}</strong>
                  <div class="muted" style="font-size:0.76rem;">${l(r.entity_id)}${r.erp_branch_code?` | ERP: ${l(r.erp_branch_code)}`:""}</div>
                </td>
                <td><span class="admin-pill-neutral">${l(d)}</span>${r.parent_entity_id?`<div class="muted" style="font-size:0.72rem;margin-top:2px;">Induk: ${l(r.parent_entity_id)}</div>`:""}</td>
                <td>${l(c)}</td>
                <td class="tabular">${r.min_cash_floor_days} hari</td>
                <td>${m}</td>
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
  `}function li(e){const a=e.adminLlmProfiles,t=e.adminLlmChain,n=t.length?t.map((r,o)=>{const d=o===0,c=r.role==="primary"?"Utama":r.role==="fallback"?"Cadangan":"Deterministik";return`${o>0?'<span class="admin-llm-chain-arrow">&gt;</span>':""}<span class="admin-llm-chain-step ${d?"is-primary":""}">${l(c)}: ${l(r.profile_name)} (${l(r.model_name)})</span>`}).join(""):'<span class="admin-llm-chain-step is-primary">Deterministik: Mode Deterministik</span>',s=e.adminLlmProfilesLoading?qe(6,3):a.length===0?'<tr><td colspan="6" class="muted" style="text-align:center;padding:20px;">Belum ada profil LLM tersimpan.</td></tr>':a.map(r=>{const o=r.role==="primary"?`<span class="admin-pill-active">${Ra[r.role]}</span>`:r.role==="fallback"?`<span class="admin-pill-warn">${Ra[r.role]}</span>`:`<span class="admin-pill-neutral">${Ra[r.role]}</span>`,d=r.provider==="gemini"?r.has_api_key?`<span>${l(r.api_key_masked)}</span><div class="muted" style="font-size:0.72rem;">Sumber: ${l(r.api_key_source)}</div>`:'<span class="admin-pill-err">Belum diisi</span>':r.provider==="ollama"?`<span class="muted">${l(r.base_url||"http://127.0.0.1:11434")}</span>`:'<span class="muted">Tidak diperlukan</span>',c=r.last_test_ok===!0?`<span class="admin-pill-ok">Berhasil (${r.last_test_latency_ms??0} ms)</span><div class="muted" style="font-size:0.71rem;">${l(qa(r.last_test_at))}</div>`:r.last_test_ok===!1?`<span class="admin-pill-err">Gagal</span><div class="muted" style="font-size:0.71rem;">${l(qa(r.last_test_at))}</div>`:'<span class="muted">Belum diuji</span>',u=!r.is_system_default&&r.role!=="primary",m=e.adminLlmTestingProfileId===r.profile_id;return`
              <tr>
                <td>
                  <strong>${l(r.profile_name)}</strong>
                  ${r.is_system_default?'<div class="muted" style="font-size:0.72rem;">Bawaan sistem</div>':""}
                </td>
                <td>
                  <div>${l(Ka[r.provider])}</div>
                  <div class="muted" style="font-size:0.74rem;">${l(r.model_name)}</div>
                </td>
                <td>${o}</td>
                <td>${d}</td>
                <td class="tabular">${r.max_daily_calls>0?`${r.calls_today} / ${r.max_daily_calls}`:"Tanpa batas"}</td>
                <td>${c}</td>
                <td>
                  <div class="admin-action-group">
                    <button class="btn btn-sm" type="button" data-admin-llm-test="${l(r.profile_id)}" ${m?"disabled":""}>${m?"Menguji...":"Uji"}</button>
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
  `}function ri(e){var s;const a=e.adminAlertEntityId||((s=e.adminEntities[0])==null?void 0:s.entity_id)||e.entityId||e.companyId,t=Zn(e.alertRules),n=e.alertRulesIsCustomized?'<span class="admin-pill-active">Kustom</span>':'<span class="admin-pill-neutral">Bawaan</span>';return`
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
      ${e.alertRulesLoading?ia(3):`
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
  `}function oi(e){const a=e.adminUsers.filter(n=>!n.is_demo);return`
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
          <tbody>${a.length?a.map(n=>{const s=qt(n),r=Ja.filter(d=>s[d.field]).map(d=>d.shortLabel).join(", "),o=e.adminWaTestingUserId===n.user_id;return`
            <tr>
              <td>
                <strong>${l(n.username)}</strong>
                <div class="muted" style="font-size:0.76rem;">${l(n.full_name)}</div>
              </td>
              <td>${n.wa_bound?`<span class="admin-pill-active">${l(n.wa_masked_number??"Tertaut")}</span>`:'<span class="muted">Belum tertaut</span>'}</td>
              <td>${l(Yn[s.recipient_role_profile])}</td>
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
  `}function di(e){var o;const a=e.adminBotStatus,t=(a==null?void 0:a.status)==="active"?'<span class="admin-pill-ok">Aktif</span>':(a==null?void 0:a.status)==="disconnected"?'<span class="admin-pill-warn">Perangkat Terputus</span>':`<span class="admin-pill-err">${l((a==null?void 0:a.status)??"Belum diperiksa")}</span>`,n=e.adminScheduler,s=n==null?void 0:n.settings,r=(o=n==null?void 0:n.recent_logs)!=null&&o.length?n.recent_logs.slice(0,12).map(d=>`
            <tr>
              <td class="tabular" style="white-space:nowrap;">${l(qa(d.started_at))}</td>
              <td>${l(dt[d.job_type]??d.job_type)}</td>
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
                ${e.adminSchedulerRunningJob===d?"Menjalankan...":`Jalankan ${dt[d]}`}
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
                    ${Jn.map(d=>`<option value="${d.value}" ${s.weekly_day_of_week===d.value?"selected":""}>${d.label}</option>`).join("")}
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
          <tbody>${r}</tbody>
        </table>
      </div>
    </div>
  `}function ci(e){const a=e.adminAlertsSubTab,t=a==="rules"?ri(e):a==="wa_bindings"?oi(e):di(e);return`
    <div class="admin-subtabs" role="tablist" aria-label="Pengaturan Pengingat dan WhatsApp">
      <button class="admin-subtab-btn ${a==="rules"?"is-active":""}" type="button" role="tab" aria-selected="${a==="rules"?"true":"false"}" data-admin-alert-subtab="rules">Aturan Pengingat</button>
      <button class="admin-subtab-btn ${a==="wa_bindings"?"is-active":""}" type="button" role="tab" aria-selected="${a==="wa_bindings"?"true":"false"}" data-admin-alert-subtab="wa_bindings">Tautan WhatsApp</button>
      <button class="admin-subtab-btn ${a==="gateway_scheduler"?"is-active":""}" type="button" role="tab" aria-selected="${a==="gateway_scheduler"?"true":"false"}" data-admin-alert-subtab="gateway_scheduler">Gateway & Penjadwal</button>
    </div>
    ${t}
  `}function ui(e,a,t){var b,g,_,L,F,U,T,K,V,Q,ee,X,O,G;const n=a.adminTab,s=n==="users"?ii(a):n==="entities"?si(a):n==="llm"?li(a):ci(a);e.innerHTML=`
    <div class="admin-page">
      <div class="admin-toolbar" style="margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-weight:500;">Administrasi & Tata Kelola</h2>
          <p class="admin-form-hint" style="margin-top:2px;">Kelola operator, cakupan RBAC per entitas, registri unit dan cabang, urutan penyedia LLM, pengingat, serta gateway WhatsApp.</p>
        </div>
        <button class="btn btn-sm" type="button" id="btn-reload-admin" ${a.adminLoading?"disabled":""}>${a.adminLoading?"Memuat...":"Muat Ulang"}</button>
      </div>
      ${Qn(a)}
      <div class="tab-bar" role="tablist" aria-label="Bagian Administrasi" style="margin-bottom:14px;">
        <button class="tab-btn ${n==="users"?"is-active":""}" type="button" role="tab" aria-selected="${n==="users"?"true":"false"}" data-admin-tab="users">Operator & Hak Akses</button>
        <button class="tab-btn ${n==="entities"?"is-active":""}" type="button" role="tab" aria-selected="${n==="entities"?"true":"false"}" data-admin-tab="entities">Entitas Bisnis</button>
        <button class="tab-btn ${n==="llm"?"is-active":""}" type="button" role="tab" aria-selected="${n==="llm"?"true":"false"}" data-admin-tab="llm">Konfigurasi LLM</button>
        <button class="tab-btn ${n==="alerts"?"is-active":""}" type="button" role="tab" aria-selected="${n==="alerts"?"true":"false"}" data-admin-tab="alerts">Pengingat & WA</button>
      </div>
      ${s}
      ${ti(a)}
      ${ni(a)}
    </div>
  `,e.querySelectorAll("[data-admin-tab]").forEach(x=>{x.addEventListener("click",()=>{const q=x.dataset.adminTab;t.onSelectAdminTab(q)})}),e.querySelectorAll("[data-admin-alert-subtab]").forEach(x=>{x.addEventListener("click",()=>{t.onSelectAdminAlertsSubTab(x.dataset.adminAlertSubtab)})}),(b=e.querySelector("#btn-reload-admin"))==null||b.addEventListener("click",()=>void t.onReloadAdmin());const r=e.querySelector("#admin-user-search");r==null||r.addEventListener("input",()=>t.onFilterUsers({q:r.value}));const o=e.querySelector("#admin-user-status");o==null||o.addEventListener("change",()=>t.onFilterUsers({status:o.value}));const d=e.querySelector("#admin-user-entity");d==null||d.addEventListener("change",()=>t.onFilterUsers({entity_id:d.value}));const c=e.querySelector("#admin-entity-search");c==null||c.addEventListener("input",()=>t.onFilterEntities({q:c.value}));const u=e.querySelector("#admin-entity-level");u==null||u.addEventListener("change",()=>t.onFilterEntities({level:u.value}));const m=e.querySelector("#admin-entity-status");m==null||m.addEventListener("change",()=>t.onFilterEntities({status:m.value})),(g=e.querySelector("#btn-open-create-user"))==null||g.addEventListener("click",()=>t.onOpenDrawer({kind:"user_create",targetId:null},"btn-open-create-user")),e.querySelectorAll("[data-admin-user-edit]").forEach(x=>{x.addEventListener("click",()=>t.onOpenDrawer({kind:"user_edit",targetId:x.dataset.adminUserEdit??null},x.id))}),(_=e.querySelector("#btn-open-create-entity"))==null||_.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_create",targetId:null},"btn-open-create-entity")),e.querySelectorAll("[data-admin-entity-edit]").forEach(x=>{x.addEventListener("click",()=>t.onOpenDrawer({kind:"entity_edit",targetId:x.dataset.adminEntityEdit??null},x.id))}),(L=e.querySelector("#btn-open-create-llm"))==null||L.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_create",targetId:null},"btn-open-create-llm")),e.querySelectorAll("[data-admin-llm-edit]").forEach(x=>{x.addEventListener("click",()=>t.onOpenDrawer({kind:"llm_edit",targetId:x.dataset.adminLlmEdit??null},x.id))}),e.querySelectorAll("[data-admin-wa-open]").forEach(x=>{x.addEventListener("click",()=>t.onOpenDrawer({kind:"wa_bind",targetId:x.dataset.adminWaOpen??null},x.id))}),e.querySelectorAll("[data-admin-user-toggle]").forEach(x=>{x.addEventListener("click",()=>{const q=x.dataset.nextActive==="1";t.onOpenModal({kind:q?"user_reactivate":"user_deactivate",targetId:x.dataset.adminUserToggle??"",title:q?"Aktifkan Operator":"Nonaktifkan Operator",label:x.dataset.label??""})})}),e.querySelectorAll("[data-admin-user-delete]").forEach(x=>{x.addEventListener("click",()=>{t.onOpenModal({kind:"user_delete",targetId:x.dataset.adminUserDelete??"",title:"Hapus Operator",label:x.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-toggle]").forEach(x=>{x.addEventListener("click",()=>{const q=x.dataset.nextActive==="1";t.onOpenModal({kind:q?"entity_reactivate":"entity_archive",targetId:x.dataset.adminEntityToggle??"",title:q?"Aktifkan Entitas":"Arsipkan Entitas",label:x.dataset.label??""})})}),e.querySelectorAll("[data-admin-entity-delete]").forEach(x=>{x.addEventListener("click",()=>{t.onOpenModal({kind:"entity_delete",targetId:x.dataset.adminEntityDelete??"",title:"Hapus Entitas",label:x.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-delete]").forEach(x=>{x.addEventListener("click",()=>{t.onOpenModal({kind:"llm_delete",targetId:x.dataset.adminLlmDelete??"",title:"Hapus Profil LLM",label:x.dataset.label??""})})}),(F=e.querySelector("#btn-reset-llm-deterministic"))==null||F.addEventListener("click",()=>{t.onOpenModal({kind:"llm_reset",targetId:"deterministic",title:"Reset ke Deterministik",label:"Mode Deterministik"})}),(U=e.querySelector("#btn-open-clone-alerts"))==null||U.addEventListener("click",x=>{const q=x.currentTarget.dataset.sourceEntity??"";t.onOpenModal({kind:"alert_clone",targetId:q,title:"Salin Aturan ke Unit Lain",label:q})}),(T=e.querySelector("#btn-open-reset-alerts"))==null||T.addEventListener("click",x=>{const q=x.currentTarget.dataset.targetEntity??"";t.onOpenModal({kind:"alert_reset",targetId:q,title:"Reset Aturan ke Bawaan",label:q})}),e.querySelectorAll("[data-admin-wa-unbind]").forEach(x=>{x.addEventListener("click",()=>{t.onOpenModal({kind:"wa_unbind",targetId:x.dataset.adminWaUnbind??"",title:"Cabut Tautan WhatsApp",label:x.dataset.label??""})})}),e.querySelectorAll("[data-admin-llm-test]").forEach(x=>{x.addEventListener("click",()=>{const q=x.dataset.adminLlmTest??"";q&&t.onTestLlmProfile(q)})}),e.querySelectorAll("[data-admin-wa-test]").forEach(x=>{x.addEventListener("click",()=>{const q=x.dataset.adminWaTest??"";q&&t.onTestAdminUserWa(q)})});const S=e.querySelector("#admin-side-panel-backdrop");S==null||S.addEventListener("click",x=>{x.target===S&&t.onCloseDrawer()}),(K=e.querySelector("#btn-close-admin-drawer"))==null||K.addEventListener("click",()=>t.onCloseDrawer()),(V=e.querySelector("#btn-cancel-admin-drawer"))==null||V.addEventListener("click",()=>t.onCloseDrawer());const E=e.querySelector("#admin-modal-backdrop");E==null||E.addEventListener("click",x=>{x.target===E&&t.onCloseModal()}),(Q=e.querySelector("#btn-close-admin-modal"))==null||Q.addEventListener("click",()=>t.onCloseModal()),(ee=e.querySelector("#btn-cancel-admin-modal"))==null||ee.addEventListener("click",()=>t.onCloseModal()),(X=e.querySelector("#btn-confirm-admin-modal"))==null||X.addEventListener("click",()=>{const x=a.adminModal;if(x)if(x.kind==="user_deactivate")t.onUpdateUser(x.targetId,{is_active:!1});else if(x.kind==="user_reactivate")t.onUpdateUser(x.targetId,{is_active:!0});else if(x.kind==="user_delete")t.onDeleteUser(x.targetId);else if(x.kind==="entity_archive")t.onUpdateEntity(x.targetId,{is_active:!1});else if(x.kind==="entity_reactivate")t.onUpdateEntity(x.targetId,{is_active:!0});else if(x.kind==="entity_delete")t.onDeleteEntity(x.targetId);else if(x.kind==="llm_delete")t.onDeleteLlmProfile(x.targetId);else if(x.kind==="llm_reset")t.onResetLlmDeterministic();else if(x.kind==="alert_reset")t.onResetAlertRules(x.targetId);else if(x.kind==="alert_clone"){const q=Array.from(e.querySelectorAll('input[name="clone_target"]:checked')).map(R=>R.value);q.length>0&&t.onCloneAlertRules(x.targetId,q)}else x.kind==="wa_unbind"&&t.onUnbindAdminUserWa(x.targetId)});const p=e.querySelector("#admin-user-drawer-form");p&&(p.querySelectorAll("[data-role-preset]").forEach(x=>{x.addEventListener("click",()=>{const q=x.dataset.rolePreset;p.querySelectorAll("input[data-matrix-ent]").forEach(R=>{const h=R.dataset.matrixGroup==="1",j=R.dataset.matrixPerm;q==="admin_group"?R.checked=!0:q==="analyst_unit"?R.checked=!h&&(j==="read"||j==="edit"||j==="run"):q==="viewer"?R.checked=j==="read":R.checked=!1})})}),p.addEventListener("submit",x=>{x.preventDefault();const q=new FormData(p),R=ai(p);if(R.length===0)return;const h=p.dataset.targetId??"",j=String(q.get("full_name")??"").trim(),I=String(q.get("password")??"");if(h){const Y={full_name:j,scopes:R};I.trim()&&(Y.password=I),t.onUpdateUser(h,Y)}else t.onCreateUser({username:String(q.get("username")??"").trim(),full_name:j,password:I,scopes:R})}));const v=e.querySelector("#admin-entity-drawer-form");if(v){const x=v.querySelector("#adm-ent-level"),q=v.querySelector("#adm-ent-parent-wrap");x==null||x.addEventListener("change",()=>{q&&(q.style.display=x.value==="branch"?"":"none")}),v.addEventListener("submit",R=>{R.preventDefault();const h=new FormData(v),j=v.dataset.targetId??"",I=String(h.get("entity_level")??"unit")==="branch"?"branch":"unit",Y=String(h.get("wa_aliases")??"").split(",").map(Z=>Z.trim()).filter(Boolean),ae=String(h.get("erp_branch_code")??"").trim(),C=String(h.get("parent_entity_id")??"").trim(),B=Math.max(14,Number(h.get("min_cash_floor_days")??14));j?t.onUpdateEntity(j,{entity_name:String(h.get("entity_name")??"").trim(),sector:String(h.get("sector")??"other_sector"),min_cash_floor_days:B,entity_level:I,parent_entity_id:I==="branch"&&C||null,reporting_scope:String(h.get("reporting_scope")??"full_5_fat"),wa_aliases:Y,erp_branch_code:ae||null}):t.onCreateEntity({entity_id:String(h.get("entity_id")??"").trim(),entity_name:String(h.get("entity_name")??"").trim(),sector:String(h.get("sector")??"other_sector"),min_cash_floor_days:B,entity_level:I,parent_entity_id:I==="branch"&&C||null,reporting_scope:String(h.get("reporting_scope")??"full_5_fat"),wa_aliases:Y,erp_branch_code:ae||null,is_active:!0})})}const $=e.querySelector("#admin-llm-drawer-form");if($){const x=$.querySelector("#adm-llm-provider"),q=$.querySelector("#adm-llm-url-wrap"),R=$.querySelector("#adm-llm-key-wrap"),h=$.querySelector("#adm-llm-model");x==null||x.addEventListener("change",()=>{const j=x.value;q&&(q.style.display=j==="ollama"?"":"none"),R&&(R.style.display=j==="gemini"?"":"none"),h&&!h.disabled&&(j==="ollama"?h.value="qwen2.5:7b":j==="gemini"?h.value="gemini-2.5-flash-lite":h.value="deterministic")}),$.addEventListener("submit",j=>{j.preventDefault();const I=new FormData($),Y=$.dataset.targetId??"",ae=Y?a.adminLlmProfiles.find(oe=>oe.profile_id===Y)??null:null,C=ae!=null&&ae.is_system_default?"deterministic":String(I.get("provider")??(ae==null?void 0:ae.provider)??"gemini"),B=String(I.get("api_key")??"").trim(),Z=I.get("clear_api_key")==="on",ne=Math.max(3,Math.min(120,Number(I.get("timeout_sec")??15))),ce=Math.max(0,Number(I.get("max_daily_calls")??250));if(Y){const oe={profile_name:String(I.get("profile_name")??"").trim(),role:String(I.get("role")??"standby"),timeout_sec:ne,max_daily_calls:ce,clear_api_key:Z};ae!=null&&ae.is_system_default||(oe.provider=C,oe.model_name=String(I.get("model_name")??"").trim()||void 0,oe.base_url=String(I.get("base_url")??"").trim()),B&&(oe.api_key=B),t.onUpdateLlmProfile(Y,oe)}else t.onCreateLlmProfile({profile_name:String(I.get("profile_name")??"").trim(),provider:C,model_name:String(I.get("model_name")??"").trim()||null,base_url:String(I.get("base_url")??"").trim(),api_key:B||null,timeout_sec:ne,max_daily_calls:ce,role:String(I.get("role")??"standby")})})}const A=e.querySelector("#admin-wa-drawer-form");if(A){const x=A.querySelector("#adm-wa-profile");x==null||x.addEventListener("change",()=>{const q=Xn(x.value);for(const R of Ja){const h=A.querySelector(`input[name="${R.field}"]`);h&&(h.checked=q[R.field])}}),A.addEventListener("submit",q=>{q.preventDefault();const R=A.dataset.targetId??"";if(!R)return;const h=new FormData(A),j=String(h.get("whatsapp_e164")??"").trim(),I={recipient_role_profile:String(h.get("recipient_role_profile")??"auto"),digest_daily_cash:h.get("digest_daily_cash")==="on",digest_urgent_bills:h.get("digest_urgent_bills")==="on",digest_weekly_cash:h.get("digest_weekly_cash")==="on",digest_monthly_report:h.get("digest_monthly_report")==="on"};j?t.onBindAdminUserWa(R,j,I):t.onUpdateAdminUserWaPrefs(R,I)})}const k=e.querySelector("#admin-alert-entity-select");k==null||k.addEventListener("change",()=>void t.onSelectAdminAlertEntity(k.value));const P=e.querySelector("#admin-alert-rules-form");P==null||P.addEventListener("submit",x=>{x.preventDefault();const q=P.dataset.entityId??"";if(!q)return;const R=new FormData(P),h=Kt.map(j=>{const I=j.rule_key,Y=[];R.get(`ch_web_${I}`)==="on"&&Y.push("web"),R.get(`ch_wa_${I}`)==="on"&&Y.push("whatsapp"),Y.length===0&&Y.push("web");const ae=R.get(`days_${I}`),C=R.get(`pct_${I}`);return{rule_key:I,enabled:R.get(`enabled_${I}`)==="on",schedule_wib:String(R.get(`schedule_${I}`)??j.schedule_wib),threshold_days:ae!==null?Math.max(0,Number(ae)):null,threshold_pct:C!==null?(M(String(C))??0).toFixed(2):null,channels:Y}});t.onSaveAlertRules(q,h)}),(O=e.querySelector("#btn-reload-bot-status"))==null||O.addEventListener("click",()=>void t.onReloadBotStatus()),(G=e.querySelector("#btn-reload-scheduler"))==null||G.addEventListener("click",()=>void t.onReloadScheduler());const f=e.querySelector("#admin-sched-dry-run");f==null||f.addEventListener("change",()=>t.onToggleSchedulerDryRun(f.checked)),e.querySelectorAll("[data-admin-sched-run]").forEach(x=>{x.addEventListener("click",()=>{const q=x.dataset.adminSchedRun;t.onRunSchedulerNow(q,a.adminSchedulerDryRun)})});const w=e.querySelector("#admin-scheduler-form");w==null||w.addEventListener("submit",x=>{x.preventDefault();const q=new FormData(w);t.onSaveScheduler({enabled:q.get("enabled")==="on",send_whatsapp_live:q.get("send_whatsapp_live")==="on",sync_interval_minutes:Math.max(15,Math.min(60,Number(q.get("sync_interval_minutes")??30))),weekly_enabled:q.get("weekly_enabled")==="on",weekly_day_of_week:Math.max(1,Math.min(7,Number(q.get("weekly_day_of_week")??1))),weekly_time_wib:String(q.get("weekly_time_wib")??"08:00"),monthly_enabled:q.get("monthly_enabled")==="on",monthly_day_of_month:Math.max(1,Math.min(28,Number(q.get("monthly_day_of_month")??1))),monthly_time_wib:String(q.get("monthly_time_wib")??"08:30")})})}function Ht(e){const a=e.drilldownOpen,t=e.drilldownLoading,n=e.drilldownData;let s='<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>';if(t)s=ia(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(n){const r=n.variance_bridge.map(d=>`
      <div class="kv-cell">
        <span>${l(d.label)}</span>
        <strong>${l(N(d.amount_idr))}</strong>
      </div>`).join(""),o=n.lines.map(d=>`
      <tr>
        <td style="white-space:nowrap;">${l(me(d.txn_date))}</td>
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
  `}function Aa(e,a,t){var n,s;e.querySelectorAll("[data-drilldown-key]").forEach(r=>{r.addEventListener("click",o=>{o.stopPropagation();const d=r.dataset.drilldownKey;d&&a&&a(d)})}),(n=e.querySelector("#btn-close-drilldown"))==null||n.addEventListener("click",()=>t==null?void 0:t()),(s=e.querySelector("#drilldown-backdrop"))==null||s.addEventListener("click",()=>t==null?void 0:t())}function pi(e,a,t){var $,A,k,P,f,w,b;const n=a.workspace;if(!n)return;const s=(($=a.lastRun)==null?void 0:$.report.checks)??n.report.checks??[],r=n.dependencies??[],o=((A=a.draft)==null?void 0:A.corrections)??[],d=n.adjustments??[],c=Re(a,"approve"),u=Re(a,"run"),m=((k=a.lastRun)==null?void 0:k.issues)??[],S=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(g=>g.revision===n.revision&&g.pdf===a.pdfPref&&g.ready))??null,E=s.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':s.map(g=>{const _=de(g.diff_idr,!g.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${l(g.label)}
                  ${g.period_id?`<div class="row-sub">${l(g.entity_id??"")} | ${l(g.period_id)}</div>`:""}
                </th>
                <td class="num">${l(N(g.left_idr))}</td>
                <td class="num">${l(N(g.right_idr))}</td>
                <td class="num ${_}">${l(N(g.diff_idr))}</td>
                <td><span class="badge ${g.passed?"is-ok":"is-danger"}">${g.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),p=r.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${r.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${r.map(g=>`<li><strong>${l(g.title)}</strong> (${l(g.cycle)} | ${l(g.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",v=m.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${m.map(g=>`<li>${l(g)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${v}
    ${p}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Rekonsiliasi Laporan</h2>
          <p class="subline">Pencocokan silang konsistensi angka antar 5 laporan keuangan sebelum penerbitan. Revisi draf: <strong>${n.revision}</strong>${S?` | Lulus: <strong>${l(S.id)}</strong>`:""}</p>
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
          <tbody>${E}</tbody>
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
                    ${o.map(g=>`<tr><td>${l(g.account)} (${l(g.party)})</td><td class="num">${l(N(g.source))}</td><td class="num">${l(N(g.value))}</td><td>${l(g.reason)}</td></tr>`).join("")}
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
  `,(P=e.querySelector("#chk-allow-pdf"))==null||P.addEventListener("change",g=>{t.onTogglePdf(g.target.checked)}),(f=e.querySelector("#btn-approve-corr"))==null||f.addEventListener("click",()=>void t.onApproveCorrections()),(w=e.querySelector("#btn-run-checks"))==null||w.addEventListener("click",()=>void t.onRunChecks()),(b=e.querySelector("#btn-go-reporting"))==null||b.addEventListener("click",()=>t.onOpenReporting())}function mi(e,a,t){var E,p,v,$;const n=a.workspace;if(!n)return;const s=n.report.simulation_inputs,r=(s==null?void 0:s.kind)==="portfolio",o=((E=a.draft)==null?void 0:E.simulation)??{},d=(p=s==null?void 0:s.scopes)!=null&&p.length?s.scopes:[a.period],c=String(o.scope??(s==null?void 0:s.default_scope)??d[0]),u=r?(()=>{var b;const A=s,k=String(o.talangan_idr??"0"),P=Number(o.omzet_top_pct??-5),f=Number(o.efisiensi_opex_pct??3),w=Number(o.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${A.recipient?`Penerima talangan: <strong>${l(A.recipient)}</strong> · `:""}
            ${(b=A.contributors)!=null&&b.length?`Kontributor omzet utama: <strong>${l(A.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${d.map(g=>`<option value="${l(g)}" ${g===c?"selected":""}>${l(g)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${l(k)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${P}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${f}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${w}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const A=Number(o.harga_pct??0),k=Number(o.volume_pct??0),P=Number(o.hpp_pct??0),f=Number(o.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${d.map(w=>`<option value="${l(w)}" ${w===c?"selected":""}>${l(w)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${A}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${k}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${P}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${f}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),m=a.simResult;let S='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(m){const A=(m.projection_scopes??[]).map(w=>`<th scope="col" class="num">${l(w)}</th>`).join(""),k=m.rows.some(w=>!!w.status),P=m.rows.map(w=>{const b=Me(w),g=de(w.delta,!0,b),_=de(w.delta_pct,!0,b),L=w.delta_pct_unit??"%",F=(m.projection_scopes??[]).map((U,T)=>{var K;return`<td class="num">${l(le(((K=w.projections)==null?void 0:K[T])??null,w.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${l(w.label)}</th>
            <td class="num">${l(le(w.baseline,w.unit))}</td>
            <td class="num">${l(le(w.adjusted,w.unit))}</td>
            <td class="num ${g}">${l(le(w.delta,w.unit,!0))}</td>
            <td class="num ${_}">${l(le(w.delta_pct??null,L,!0))}</td>
            ${F}
            ${k?`<td><span class="badge ${w.status==="AMAN"?"is-ok":"is-warn"}">${l(w.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let f="";if(m.sensitivity){const w=m.sensitivity;f=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${w.volume_pct.map(b=>`<th scope="col" class="num">Vol ${b>0?`+${b}`:b}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${w.harga_pct.map((b,g)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${b>0?`+${b}`:b}%</th>
                    ${(w.net_income_idr[g]??[]).map(_=>`<td class="num">${l(N(_))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(m.portfolio_sensitivity){const w=m.portfolio_sensitivity;f=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${w.efisiensi_opex_pct.map(b=>`<th scope="col" class="num">Opex -${b}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${w.omzet_top_pct.map((b,g)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${b>0?`+${b}`:b}%</th>
                    ${(w.net_income_idr[g]??[]).map(_=>`<td class="num">${l(N(_))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}S=`
      <div class="table-scroll">
        <table aria-label="${r?"Dampak simulasi portofolio":"Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${l(m.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${A}
              ${k?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${P}</tbody>
        </table>
      </div>
      ${f}
    `}e.innerHTML=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${r?"Simulasi Portofolio Grup":"Simulasi What-If Unit Bisnis"}</h2>
          <p class="subline">Hasil perhitungan berlabel Simulasi dan terisolasi sepenuhnya dari buku besar resmi maupun Laporan Direksi.</p>
        </div>
        <span class="badge is-sim">Simulasi</span>
      </div>
      ${a.simError?`<div class="feedback-banner is-error" role="alert">${l(a.simError)}</div>`:""}
      ${u}
      ${S}
    </article>
  `,r?(v=e.querySelector("#form-sim-portfolio"))==null||v.addEventListener("submit",A=>{var P,f,w,b,g;A.preventDefault();const k={scope:((P=e.querySelector("#sim-scope"))==null?void 0:P.value)??c,talangan_idr:(((f=e.querySelector("#sim-talangan"))==null?void 0:f.value)??"0").trim()||"0",omzet_top_pct:Number(((w=e.querySelector("#sim-omzet-top"))==null?void 0:w.value)??0),efisiensi_opex_pct:Number(((b=e.querySelector("#sim-eff-opex"))==null?void 0:b.value)??0),lantai_hari:Number(((g=e.querySelector("#sim-lantai"))==null?void 0:g.value)??14)};t.onRunSimulation(k)}):($=e.querySelector("#form-sim-unit"))==null||$.addEventListener("submit",A=>{var P,f,w,b,g;A.preventDefault();const k={scope:((P=e.querySelector("#sim-scope"))==null?void 0:P.value)??c,harga_pct:Number(((f=e.querySelector("#sim-harga"))==null?void 0:f.value)??0),volume_pct:Number(((w=e.querySelector("#sim-volume"))==null?void 0:w.value)??0),hpp_pct:Number(((b=e.querySelector("#sim-hpp"))==null?void 0:b.value)??0),opex_pct:Number(((g=e.querySelector("#sim-opex"))==null?void 0:g.value)??0)};t.onRunSimulation(k)})}const bi=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"}],gi={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function ta(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(s=>s.key===e);return n!=null&&n.label?n.label:gi[e]??e}function fi(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function vi(e){if(!e||!e.is_open)return"";const a=Math.min(100,Math.max(0,Math.round((Number(e.progress_ratio)||0)*100))),t=me(e.as_of);return`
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
  `}function yi(e,a,t,n,s="prorata"){const r=new Map(e.columns.map(u=>[u.key,u])),o=(u,m)=>{var S;return((S=r.get(u))==null?void 0:S.is_versus)??m},d=!!(n!=null&&n.is_open&&s==="prorata"),c=n!=null&&n.is_open?` (${n.mode})`:"";return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_budget",label:"Anggaran Pro-Rata",isVersus:!1},{key:"prorata_bva",label:"BvA Pro-Rata",isVersus:!0},{key:"prorata_bva_pct",label:"BvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"bva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"budget",label:"Anggaran",isVersus:o("budget",!1)},{key:"delta",label:"BvA",isVersus:o("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:o("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_forecast",label:"Prakiraan Pro-Rata",isVersus:!1},{key:"prorata_fva",label:"FvA Pro-Rata",isVersus:!0},{key:"prorata_fva_pct",label:"FvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"fva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:o("forecast",!1)},{key:"fva",label:"FvA",isVersus:o("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:o("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior",label:t,isVersus:o("prior",!1)},{key:"period_delta",label:"Delta",isVersus:o("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:o("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:o("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:o("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:o("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:o("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:o("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:o("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:o("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:o("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:o("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:o("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:o("fof_pct",!0),isPct:!0}]}function Gt(e,a,t){var S,E,p;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const v=e.period_ids,$=v.map(k=>`<th scope="col" class="num">${l(k)}</th>`).join(""),A=e.rows.map(k=>{var _,L,F;const P=a.analystDrawerOpen&&k.key===a.selectedRowKey,f=!!((L=(_=n==null?void 0:n.row_notes)==null?void 0:_[e.key])!=null&&L[k.key]),w=v.map((U,T)=>{var K;return`<td class="num">${l(le(((K=k.series)==null?void 0:K[T])??null,k.unit))}</td>`}).join(""),b=((F=k.fof_series)==null?void 0:F[0])??null,g=de(b,!0,Me(k));return`
          <tr class="${P?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${l(k.key)}">
                <span class="row-btn-main">
                  <span>${l(k.label)}</span>
                  <span class="row-sub">${l(k.key)}${f?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${w}
            <td class="num ${g}">${l(le(b,k.unit,!0))}</td>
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
          <tbody>${A}</tbody>
        </table>
      </div>
    `}const s=(S=a.workspace)==null?void 0:S.report.period_progress,r=!!(s!=null&&s.is_open),o=yi(e,a.comparator,t,s,a.openPeriodBasis),d=e.key==="Neraca"?(p=(E=a.workspace)==null?void 0:E.report.comparison)==null?void 0:p.neraca_3p:void 0,c=e.key==="Pajak",u=e.rows.map(v=>{var b,g;const $=a.analystDrawerOpen&&v.key===a.selectedRowKey,A=!!((g=(b=n==null?void 0:n.row_notes)==null?void 0:b[e.key])!=null&&g[v.key]),k=Me(v),P=v.key.endsWith("-NI")||v.key.endsWith("-GP")||v.key.endsWith("-EBITDA")||v.key==="BS-TA"||v.key==="BS-TLE"||v.key==="CF-END"||v.key==="TX-TTC"||v.key==="consolidated_revenue",f=o.map(_=>{const L=v[_.key]??null;let F=v.unit;_.isPct&&(F=(_.pctUnitKey?v[_.pctUnitKey]:void 0)??(v.unit==="%"?"poin persentase":v.unit==="hari"?"hari":"%"));const U=de(L,_.isVersus,k),T=le(L,F,_.isVersus);return`<td class="num ${U}">${l(T)}</td>`}).join(""),w=c?`<td>${v.filing_status?`<span class="badge">${l(v.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${P?"is-total ":""}${$?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${l(v.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${l(v.label)}</span>
                  <span class="row-sub">${l(v.key)}${A?" | Ada catatan":""}${r&&v.is_provisional_accrual?'<span class="provisional-tag">Estimasi Sementara</span>':""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
              ${e.key==="Laba_Rugi"||e.key==="Arus_Kas"?`<button type="button" class="btn" style="padding:2px 8px; font-size:0.72rem; min-height:24px;" data-drilldown-key="${l(v.key)}">Telusuri</button>`:""}
            </div>
          </th>
          ${f}
          ${w}
        </tr>
      `}).join("");let m="";if(d&&d.labels.length>0){const v=Object.entries(d.rows).map(([$,A])=>`
        <tr class="${$==="GRP-1000"||$==="GRP-2000"||$==="GRP-3000"||$==="GRP-2300"||$==="BS-TA"||$==="BS-TLE"?"is-total":""}">
          <th scope="row" class="sticky-col">${l(ta($,e,d.row_labels))}</th>
          ${A.map(k=>`<td class="num ${k===null?"val-na":""}">${l(N(k))}</td>`).join("")}
        </tr>
      `).join("");m=`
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
            <tbody>${v}</tbody>
          </table>
        </div>
      </div>
    `}return`
    <div class="table-scroll">
      <table aria-label="Tabel ${l(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${o.map(v=>`<th scope="col" class="num">${l(v.label)}</th>`).join("")}
            ${c?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>${u}</tbody>
      </table>
    </div>
    ${m}
  `}function zt(e,a){var S,E;const t=a.workspace,n=a.draft;if(!t||!n)return"";const s=Re(a,"edit"),r=e.rows.find(p=>p.key===a.selectedRowKey)??e.rows[0]??null,o=(r==null?void 0:r.key)??"",d=o?((E=(S=n.row_notes)==null?void 0:S[e.key])==null?void 0:E[o])??"":"",c=t.ledger??[],u=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,c.length-1)),m=c[u]??null;return`
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <h2 id="analyst-drawer-title">${l((r==null?void 0:r.label)??"Inspektor Pos Akun")}</h2>
        ${r?`<span class="badge" style="margin-top:4px;">${l(r.key)}</span>`:""}
      </div>
      <button type="button" class="btn" id="btn-close-analyst-drawer">Tutup</button>
    </div>

    ${r?`<div class="kv-mini">
            <div class="kv-cell"><span>Aktual Periode</span><strong>${l(le(r.value,r.unit))}</strong></div>
            <div class="kv-cell"><span>Anggaran</span><strong>${l(le(r.budget??null,r.unit))}</strong></div>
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
                ${c.map((p,v)=>`<option value="${v}" ${v===u?"selected":""}>${l(p.label)} (${l(p.account)} | ${l(p.party)})</option>`).join("")}
              </select>
            </div>
            ${m?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${l(N(m.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${l(N(m.effective))}</strong></div>
                  </div>
                  ${s?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${l(m.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((p,v)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${l(p.account)}: <strong>${l(N(p.value))}</strong></span>
                    ${s?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${v}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function Wt(e,a,t,n){var u,m,S,E,p;const s=a.rows.find(v=>v.key===t.selectedRowKey)??a.rows[0]??null,r=(s==null?void 0:s.key)??"",o=((u=t.workspace)==null?void 0:u.ledger)??[],d=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,o.length-1)),c=o[d]??null;(m=e.querySelector("#btn-close-analyst-drawer"))==null||m.addEventListener("click",()=>n.onCloseAnalystDrawer()),(S=e.querySelector("#inp-row-note"))==null||S.addEventListener("input",v=>{r&&n.onUpdateRowNote(a.key,r,v.target.value)}),(E=e.querySelector("#sel-ledger-row"))==null||E.addEventListener("change",v=>{n.onSelectLedgerIdx(Number(v.target.value))}),(p=e.querySelector("#form-propose-corr"))==null||p.addEventListener("submit",v=>{var P,f,w;if(v.preventDefault(),!c)return;const $=(((P=e.querySelector("#corr-val"))==null?void 0:P.value)??"").trim(),A=(((f=e.querySelector("#corr-reason"))==null?void 0:f.value)??"").trim(),k=(((w=e.querySelector("#corr-evidence"))==null?void 0:w.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test($)||!A||!k||n.onAddCorrection({account:c.account,party:c.party,source:c.source,effective:c.effective,value:$,reason:A,evidence:k})}),e.querySelectorAll("[data-del-corr]").forEach(v=>{v.addEventListener("click",()=>n.onRemoveCorrection(Number(v.dataset.delCorr??0)))})}function Ze(e,a,t=!0){const n=document.getElementById("analyst-drawer"),s=document.getElementById("analyst-drawer-backdrop");if(!n||!s)return!1;const r=e.workspace,o=(r==null?void 0:r.report.sections.find(d=>d.key===e.analystSubTab))??(r==null?void 0:r.report.sections[0]);return t&&o&&(n.innerHTML=zt(o,e),Wt(n,o,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),s.classList.toggle("is-open",e.analystDrawerOpen),s.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(d=>{const c=d.closest("tr");if(c){const u=e.analystDrawerOpen&&d.dataset.selectRow===e.selectedRowKey;c.classList.toggle("is-selected",u)}}),!0}function Vt(e){const a=document.getElementById("card-close-checklist"),t=document.getElementById("btn-toggle-close-checklist"),n=document.getElementById("close-checklist-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const s=e?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return t.setAttribute("aria-label",s),t.setAttribute("title",s),!0}function ka(e,a){const t=document.getElementById("analyst-ctx-summary-slot"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(r=>r.key===e.analystSubTab);return s?(t.innerHTML=Mt(e,s.title),It(t,e,a),!0):!1}function Yt(e,a){e.classList.remove(a),e.offsetWidth,e.classList.add(a)}function Na(e,a){var c,u;const t=document.getElementById("analyst-table-stage"),n=e.workspace;if(!t||!n)return!1;const s=n.report.sections.find(m=>m.key===e.analystSubTab)??n.report.sections[0];if(!s)return!1;const r=((c=n.report.comparison)==null?void 0:c.flow_prior_label)??"Periode Lalu";document.querySelectorAll("[data-cmp]").forEach(m=>{m.setAttribute("aria-pressed",String(m.dataset.cmp===e.comparator))});const o=document.getElementById("open-period-basis-wrap");if(o){const m=!!((u=n.report.period_progress)!=null&&u.is_open)&&(e.comparator==="BvA"||e.comparator==="FvA");o.style.display=m?"":"none"}document.querySelectorAll("[data-open-basis]").forEach(m=>{m.setAttribute("aria-pressed",String(m.dataset.openBasis===e.openPeriodBasis))}),t.innerHTML=Gt(s,e,r),Yt(t,"is-table-swap"),t.querySelectorAll("[data-select-row]").forEach(m=>{m.addEventListener("click",()=>{const S=m.dataset.selectRow;S&&a.onSelectRow(S)})}),Aa(t,a.onOpenDrilldown,a.onCloseDrilldown);const d=document.querySelector('[data-cmp][aria-pressed="true"]');return d&&typeof d.scrollIntoView=="function"&&d.scrollIntoView({inline:"nearest",block:"nearest"}),!0}function Jt(e,a,t,n=!1){var U,T,K,V,Q,ee,X;const s=a.workspace,r=a.draft;if(!s||!r)return;const o=Re(a,"edit");if(n&&Yt(e,"is-tab-swap"),a.analystSubTab==="Simulasi"){mi(e,a,t);return}if(a.analystSubTab==="Pemeriksaan"){pi(e,a,t);return}const d={net_revenue:"Pendapatan Bersih",variable_cost:"Biaya Variabel (HPP)",fixed_operating_cost:"Beban Operasional Tetap",linear_trend:"Tren Linier",ets_damped:"Pemulusan Eksponensial",holt_winters:"Holt-Winters",moving_average:"Rata-rata Bergerak",base:"Dasar",upside:"Optimistis",downside:"Konservatif",matched:"Cocok (Rp 0)",mismatch:"Selisih",fnb_hospitality:"Kuliner & Perhotelan",retail_trading:"Perdagangan Ritel",services_b2b:"Jasa B2B",logistics_distribution:"Logistik & Distribusi",property_leasing:"Properti & Sewa",manufacturing_light:"Manufaktur Ringan",agriculture_processing:"Agribisnis & Olahan",digital_commerce:"Niaga Digital",healthcare_clinic:"Kesehatan & Klinik",other_sector:"Sektor Lainnya"};function c(O,G,x,q,R){if(O===null||O==="")return"n.a.";const h=d[O];if(h)return h;const j=q[2]==="Satuan",I=j?R[2]??"":"";if(/\(Rp\)/i.test(G)||j&&I==="Rp"&&x>=3)return N(O);if(/\(%\)|poin persentase/i.test(G))return ie(O);const C=/\(hari\)/i.test(G);if(C||j&&I==="hari"&&x>=3){const B=M(O);if(B!==null){const Z=B.toFixed(1).replace(".",",");return C?`${Z} hari`:Z}}if(G==="R2"){const B=M(O);if(B!==null)return B.toFixed(4).replace(".",",")}return O}if(a.analystSubTab==="Analisis_Pendukung"){const O=s.report.analyst_tables??[];if(O.length===0){e.innerHTML='<div class="state-box"><p>Belum ada tabel analisis pendukung pada periode ini.</p></div>';return}e.innerHTML=O.map(G=>`
        <article class="card">
          <div class="card-head"><h2>${l(G.title)}</h2></div>
          ${G.rows.length===0?'<p class="subline">Belum ada data untuk tabel ini.</p>':`<div class="table-scroll">
                  <table aria-label="${l(G.title)}">
                    <thead><tr>${G.columns.map((x,q)=>`<th scope="col" class="${q>1?"num":""}">${l(x)}</th>`).join("")}</tr></thead>
                    <tbody>
                      ${G.rows.map(x=>`<tr>${x.map((q,R)=>{const h=c(q,G.columns[R]??"",R,G.columns,x),j=h==="n.a."?"val-na":"";return R===0?`<th scope="row">${l(h)}</th>`:`<td class="${R>1?"num ":""}${j}">${l(h)}</td>`}).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>`}
        </article>
      `).join("");return}const u=s.report.sections.find(O=>O.key===a.analystSubTab)??s.report.sections[0];if(!u){e.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const m=((U=s.report.comparison)==null?void 0:U.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),S=((T=s.report.comparison)==null?void 0:T.flow_prior_label)??"Periode Lalu",E=u.columns.some(O=>O.key==="fof"),p=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:m},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...E?[{key:"FoF",label:"FoF"}]:[]],v=u.key!=="Proyeksi_Kas"&&u.key!=="Ringkasan_Grup",$=fi((K=r.findings)==null?void 0:K[u.key]),A=$.filter(O=>O.selected).length,k=u.rows.filter(O=>O.value!==null&&O.value!=="n.a.").map(O=>({key:O.key,label:`${O.label} (${le(O.value,O.unit)})`})),P=a.analyzingFindings||a.analyzingAllFindings,f=s.report.period_progress,w=!!(f!=null&&f.is_open),b=s.report.reporting_scope==="pnl_cash_only"&&(u.key==="Neraca"||u.key==="Pajak"),g=!b&&v&&w&&(a.comparator==="BvA"||a.comparator==="FvA"),_=b?`<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${s.report.parent_entity_name?` (${l(s.report.parent_entity_name)})`:""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${u.key==="Neraca"?"Neraca":"estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`:Gt(u,a,S);e.innerHTML=`
    <div id="analyst-ctx-summary-slot">${Mt(a,u.title)}</div>
    ${vi(f)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(u.title)}</h2>
          <p class="subline">${b?"Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas.":"Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${v&&!b?`<div class="analyst-cmp-controls">
                ${w?`<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${g?"":"display:none;"}">
                        <button type="button" class="seg-btn" data-open-basis="prorata" aria-pressed="${a.openPeriodBasis==="prorata"}">Pro-Rata Berjalan</button>
                        <button type="button" class="seg-btn" data-open-basis="full" aria-pressed="${a.openPeriodBasis==="full"}">Periode Penuh</button>
                      </div>`:""}
                <div class="seg-scroll-rail">
                  <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                    ${p.map(O=>`<button type="button" class="seg-btn" data-cmp="${O.key}" aria-pressed="${a.comparator===O.key}">${l(O.label)}</button>`).join("")}
                  </div>
                </div>
              </div>`:""}
      </div>
      <div id="analyst-table-stage" class="analyst-table-stage">
        ${_}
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
        <textarea id="inp-general-notes" maxlength="5000" placeholder="Catat tindak lanjut, pertanyaan audit, atau dasar koreksi periode ini..." ${o?"":"disabled"}>${l(r.notes)}</textarea>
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
          ${o?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${P?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${P?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${$.map((O,G)=>`
          <div class="cur-card ${O.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${G}" ${O.selected?"checked":""} ${o?"":"disabled"}>
                <span>Kandidat ${G+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${G+1}" data-cand-prio="${G}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${o?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(x=>`<option value="${x}" ${O.priority===x?"selected":""}>${x}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${G}">Topik</label>
              <input id="cand-topic-${G}" type="text" maxlength="60" data-cand-field="${G}:topic" value="${l(O.topic)}" placeholder="Judul singkat temuan" ${o?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${G}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${G}" maxlength="260" data-cand-field="${G}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${o?"":"disabled"}>${l(O.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${G}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${G}" maxlength="240" data-cand-field="${G}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${o?"":"disabled"}>${l(O.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${G}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${G}" type="text" maxlength="60" data-cand-field="${G}:pic_target" value="${l(O.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${o?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${G}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${G}" data-cand-ev="${G}" ${o?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${k.map(x=>`<option value="${l(x.key)}" ${O.evidence===x.key?"selected":""}>${l(x.label)}</option>`).join("")}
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
      ${zt(u,a)}
    </aside>
  `,It(e,a,t),e.querySelectorAll("[data-cmp]").forEach(O=>{O.addEventListener("click",()=>t.onSelectComparator(O.dataset.cmp))}),e.querySelectorAll("[data-open-basis]").forEach(O=>{O.addEventListener("click",()=>{const G=O.dataset.openBasis;G&&(t.onSelectOpenPeriodBasis?t.onSelectOpenPeriodBasis(G):(a.openPeriodBasis=G,Na(a,t)))})}),Aa(e,t.onOpenDrilldown,t.onCloseDrilldown);const L=e.querySelector('[data-cmp][aria-pressed="true"]');L&&typeof L.scrollIntoView=="function"&&L.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-select-row]").forEach(O=>{O.addEventListener("click",()=>{const G=O.dataset.selectRow;G&&t.onSelectRow(G)})});const F=e.querySelector("#analyst-drawer");F&&Wt(F,u,a,t),(V=e.querySelector("#analyst-drawer-backdrop"))==null||V.addEventListener("click",()=>t.onCloseAnalystDrawer()),(Q=e.querySelector("#inp-general-notes"))==null||Q.addEventListener("input",O=>{t.onUpdateGeneralNotes(O.target.value)}),(ee=e.querySelector("#btn-analyze-section"))==null||ee.addEventListener("click",()=>{t.onAnalyzeFindings(u.key)}),(X=e.querySelector("#btn-analyze-all"))==null||X.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),e.querySelectorAll("[data-cand-sel]").forEach(O=>{O.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(O.dataset.candSel??0),{selected:O.checked})})}),e.querySelectorAll("[data-cand-prio]").forEach(O=>{O.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(O.dataset.candPrio??0),{priority:O.value})})}),e.querySelectorAll("[data-cand-ev]").forEach(O=>{O.addEventListener("change",()=>{t.onUpdateCandidate(u.key,Number(O.dataset.candEv??0),{evidence:O.value})})}),e.querySelectorAll("[data-cand-field]").forEach(O=>{O.addEventListener("input",()=>{const[G,x]=(O.dataset.candField??"").split(":");t.onUpdateCandidate(u.key,Number(G),{[x]:O.value})})})}function ct(e,a){const t=document.getElementById("analyst-body-slot");if(!t||!e.workspace||!e.draft)return!1;document.querySelectorAll("[data-an-sub]").forEach(r=>{const o=r.dataset.anSub===e.analystSubTab;r.setAttribute("aria-selected",String(o)),o&&typeof r.scrollIntoView=="function"&&r.scrollIntoView({inline:"nearest",block:"nearest"})});const n=e.analystSubTab!=="Simulasi"&&e.analystSubTab!=="Pemeriksaan"&&e.analystSubTab!=="Analisis_Pendukung",s=document.getElementById("btn-open-analyst-drawer");return s&&(s.style.display=n?"":"none"),Jt(t,e,a,!0),!0}function hi(e,a,t){var k,P,f,w,b,g;if(a.workLoading&&!a.workspace){e.innerHTML=Dn();return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(k=e.querySelector("#btn-work-retry"))==null||k.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,s=a.draft;if(!n||!s){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const r=Re(a,"edit"),o=n.report.sections.some(_=>_.key==="Ringkasan_Grup"),d=!!(n.report.has_children&&!o),c=[...o?[{key:"Ringkasan_Grup",label:d?"Kontribusi Cabang":"Ringkasan Grup"}]:[],...bi,{key:"Analisis_Pendukung",label:"Analisis Pendukung"},{key:"Simulasi",label:"Simulasi What-If"},{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],u=a.analystSubTab!=="Simulasi"&&a.analystSubTab!=="Pemeriksaan"&&a.analystSubTab!=="Analisis_Pendukung",m=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${l(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",S=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',E=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${n.revision}</span>
          ${S}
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
  `,p=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map(_=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${_.key}" aria-selected="${a.analystSubTab===_.key}">${l(_.label)}</button>`).join("")}
      </div>
    </div>
  `,v=(()=>{var T;const _=a.closeChecklist;if(!_||_.units.length===0)return"";const L=Re(a,"approve")&&!((T=a.session)!=null&&T.is_demo),F=a.closeChecklistCollapsed,U=F?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return`
      <article class="card close-checklist-card ${F?"is-collapsed":""}" id="card-close-checklist" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2>Daftar Periksa Tutup Buku (${l(_.period_id)})</h2>
            <p class="subline">Pantau kesiapan 4 tahap tutup buku seluruh unit sebelum konsolidasi grup.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="badge ${_.group_ready?"is-ok":"is-warn"}">${_.group_ready?"Siap Konsolidasi Grup":`Menunggu ${_.blocking_units.length} Unit`}</span>
            <button
              type="button"
              class="btn collapse-chevron-btn"
              id="btn-toggle-close-checklist"
              aria-expanded="${!F}"
              aria-controls="close-checklist-body"
              aria-label="${U}"
              title="${U}"
            >
              ${Dt}
            </button>
          </div>
        </div>
        <div class="collapse-panel-wrap" id="close-checklist-body" aria-hidden="${F}">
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
                  ${_.units.map(K=>`
                    <tr>
                      <td><strong>${l(K.entity_name)}</strong></td>
                      ${K.steps.map(V=>{const Q=V.status==="done"?"is-ok":V.status==="blocked"?"is-danger":"is-warn",ee=V.status==="done"?"Selesai":V.status==="blocked"?"Tertahan":"Menunggu";if(!V.is_auto&&L){const X=V.status==="done"?"pending":"done";return`<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${l(K.entity_id)}" data-close-step="${l(V.step_key)}" data-close-next="${X}"><span class="badge ${Q}" style="border:none; padding:0;">${ee}</span></button></td>`}return`<td><span class="badge ${Q}">${ee}</span></td>`}).join("")}
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </article>
    `})();e.innerHTML=`
    ${m}
    ${v}
    ${E}
    ${p}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    ${Ht(a)}
  `,(P=e.querySelector("#btn-toggle-close-checklist"))==null||P.addEventListener("click",()=>{const _=!a.closeChecklistCollapsed;t.onToggleCloseChecklist?t.onToggleCloseChecklist(_):(a.closeChecklistCollapsed=_,Vt(_))}),e.querySelectorAll("[data-close-ent]").forEach(_=>{_.addEventListener("click",()=>{const L=_.dataset.closeEnt,F=_.dataset.closeStep,U=_.dataset.closeNext;L&&F&&U&&t.onUpdateCloseStep&&t.onUpdateCloseStep(L,F,U)})}),(f=e.querySelector("#btn-save-draft"))==null||f.addEventListener("click",()=>void t.onSaveDraft()),(w=e.querySelector("#btn-reload-work"))==null||w.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(b=e.querySelector("#btn-reload-conflict"))==null||b.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(g=e.querySelector("#btn-open-analyst-drawer"))==null||g.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(_=>{_.addEventListener("click",()=>t.onSelectSubTab(_.dataset.anSub))});const $=e.querySelector('[data-an-sub][aria-selected="true"]');$&&typeof $.scrollIntoView=="function"&&$.scrollIntoView({inline:"nearest",block:"nearest"});const A=e.querySelector("#analyst-body-slot");A&&(Jt(A,a,t,!1),Aa(e,t.onOpenDrilldown,t.onCloseDrilldown))}function sa(e){return encodeURIComponent(JSON.stringify(e))}function ki(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function _i(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${l(e.badge)}</span>`:"",t=e.rows.map(n=>{const s=n.dot?`<span class="vf-tip-dot" style="background:${l(n.dot)};"></span>`:"",r=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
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
  `}let Ae=null,ut=!1;function $i(){ut||(ut=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(Ae==null||Ae())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(Ae==null||Ae())}))}function Xa(e){$i(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const s=t.querySelector(".vf-crosshair"),r=Array.from(t.querySelectorAll(".vf-chart-col"));if(r.length===0)return;let o=null;const d=()=>{t.classList.remove("has-hover"),r.forEach(m=>m.classList.remove("is-hovered")),s&&s.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),o=null,Ae===d&&(Ae=null)},c=(m,S)=>{const E=a.getBoundingClientRect(),p=m.getBoundingClientRect(),v=n.offsetWidth||220,$=n.offsetHeight||110,A=8,k=p.left+p.width/2-E.left,f=k>E.width*.56?k-v-14:k+14,w=Math.max(A,Math.min(E.width-v-A,f)),b=S!==void 0?S-E.top-$*.55:p.top-E.top+6,g=Math.max(A,Math.min(Math.max(A,E.height-$-A),b));n.style.left=`${Math.round(w)}px`,n.style.top=`${Math.round(g)}px`},u=(m,S)=>{const E=ki(m.dataset.vfTip);if(E){if(Ae&&Ae!==d&&Ae(),Ae=d,o!==m){o=m,t.classList.add("has-hover"),r.forEach(v=>v.classList.toggle("is-hovered",v===m));const p=m.dataset.cx;s&&p&&(s.setAttribute("x1",p),s.setAttribute("x2",p),s.classList.add("is-visible")),n.innerHTML=_i(E),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}c(m,S)}};r.forEach(m=>{m.addEventListener("pointerenter",S=>{u(m,S.pointerType==="mouse"?S.clientY:void 0)}),m.addEventListener("pointermove",S=>{S.pointerType==="mouse"&&u(m,S.clientY)}),m.addEventListener("focusin",()=>{u(m)}),m.addEventListener("click",()=>{u(m)})}),t.addEventListener("pointerleave",m=>{m.pointerType==="mouse"&&d()}),a.addEventListener("focusout",m=>{const S=m.relatedTarget;(!S||!a.contains(S))&&d()})})}function wi(e){const a=M(e.floor14dIdr)??0,t=e.mode==="monthly"?(e.monthly??[]).slice(-12).map(b=>({shortLabel:b.month_label.split(" ")[0]||b.period_id.slice(5),fullLabel:b.month_label||b.period_id,balance:M(b.closing_balance)??0,inflow:M(b.cash_in)??0,outflow:M(b.cash_out)??0,net:M(b.net_cash)??0})):e.mode==="daily"?e.daily.slice(-21).map(b=>({shortLabel:b.date.slice(5),fullLabel:me(b.date),balance:M(b.closing_balance)??0,inflow:M(b.cash_in)??0,outflow:M(b.cash_out)??0,net:M(b.net_cash)??0})):e.weekly.slice(-16).map(b=>({shortLabel:b.week_end_date.slice(5),fullLabel:`${me(b.week_start_date)} s.d. ${me(b.week_end_date)}`,balance:M(b.closing_balance)??0,inflow:M(b.cash_in)??0,outflow:M(b.cash_out)??0,net:M(b.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),s=Math.max(a*1.15,...t.map(b=>b.balance),1)*1.08,r=780,o=215,d=68,c=20,u=18,m=34,S=r-d-c,E=o-u-m,p=S/t.length,v=Math.max(10,Math.min(34,Math.floor(p*.6))),$=u+E-a/s*E;let A=`<svg class="chart-svg" viewBox="0 0 ${r} ${o}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;A+=`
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
  `;for(const b of[0,.5,1]){const g=u+E-b*E,_=Math.round(s*b/1e6);A+=`<line x1="${d}" y1="${g.toFixed(1)}" x2="${r-c}" y2="${g.toFixed(1)}" stroke="#E4E8F2"/>`,A+=`<text x="${d-8}" y="${(g+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${_} jt</text>`}A+=`<line class="vf-crosshair" x1="${d}" y1="${u}" x2="${d}" y2="${u+E}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((b,g)=>{const _=d+(g+.5)*p,L=d+g*p,F=Math.max(3,Math.max(0,b.balance)/s*E),U=u+E-F,T=g===n,K=b.balance<a,V=T?"url(#vf-cf-bar-sel)":K?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",Q=b.balance-a,ee=sa({title:b.fullLabel,badge:K?"Di Bawah Batas":"Aman",badgeTone:K?"warn":"ok",rows:[{label:"Kas Masuk",value:N(b.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:N(b.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:N(b.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:N(Q,!0),tone:Q>=0?"pos":"neg"}]});A+=`<g class="vf-chart-col" data-cf-idx="${g}" data-chart-slot="${g}" data-cx="${_.toFixed(1)}" data-vf-tip="${ee}" tabindex="0">`,A+=`<rect class="vf-hit-zone" x="${L.toFixed(1)}" y="${u}" width="${p.toFixed(1)}" height="${E}" fill="transparent"/>`,A+=`<rect class="vf-chart-bar" x="${(_-v/2).toFixed(1)}" y="${U.toFixed(1)}" width="${v}" height="${F.toFixed(1)}" rx="3.5" fill="${V}"/>`,(t.length<=14||g%2===0||g===t.length-1)&&(A+=`<text x="${_.toFixed(1)}" y="${o-10}" text-anchor="middle" font-size="10.5" font-weight="${T?"700":"500"}" fill="#1C1B29">${l(b.shortLabel)}</text>`),A+="</g>"}),a>0&&(A+=`<line x1="${d}" y1="${$.toFixed(1)}" x2="${r-c}" y2="${$.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,A+=`<text x="${r-c}" y="${Math.max(14,$-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),A+="</svg>";const k=t[n],P=k.balance-a,f=de(P,!0),w=(e.mode==="monthly"?t:t.slice(-8)).map(b=>`<tr><td>${l(b.fullLabel)}</td><td class="num">${N(b.inflow)}</td><td class="num">${N(b.outflow)}</td><td class="num">${N(b.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${A}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(k.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${N(k.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${N(k.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${N(k.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${f}">${N(P,!0)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${w}</tbody>
        </table>
      </div>
    </details>
  `}function wa(e,a=0,t=!1){var q;const n=e.map((R,h)=>{const j=M(R.value),I=R.kind??(h===0||h===e.length-1?"total":"delta");return{key:R.key,label:R.label,val:j,kind:I}});if(n.map(R=>R.val).filter(R=>R!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let r=0;const o=n.map((R,h)=>{if(R.val===null)return{...R,idx:h,start:null,end:null};if(R.kind==="total")return r=R.val,{...R,idx:h,start:0,end:R.val};const j=r,I=r+R.val;return r=I,{...R,idx:h,start:j,end:I}}),d=[0];o.forEach(R=>{R.start!==null&&d.push(R.start),R.end!==null&&d.push(R.end)});const c=Math.max(...d),u=Math.min(...d),m=Math.max(c-u,1),S=t?.22:.16,E=c+m*S,p=u<0?u-m*S:0,v=Math.max(E-p,1),$=560,A=t?248:236,k=t?64:56,P=16,f=t?28:22,w=t?48:42,b=$-k-P,g=A-f-w,_=b/o.length,L=Math.min(54,Math.max(24,_*.56)),F=R=>f+(E-R)/v*g,U=F(0),T=t?"12.5":"10",K=t?"14.5":"10",V=t?"12.5":"10",Q=Math.min(Math.max(0,a),o.length-1),ee=((q=o[0])==null?void 0:q.val)??null;let X=`<svg class="chart-svg" viewBox="0 0 ${$} ${A}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const O=p<0?[E*.85,0,p*.85]:[E*.85,E*.425,0];for(const R of O){const h=F(R),j=Math.abs(R)<.001;X+=`<line x1="${k}" y1="${h.toFixed(1)}" x2="${$-P}" y2="${h.toFixed(1)}" stroke="${j?"#64748B":"#E2E8F0"}" stroke-width="${j?"1.4":"1"}" ${j?'stroke-dasharray="4 3"':""}/>`,X+=`<text x="${k-8}" y="${(h+4).toFixed(1)}" text-anchor="end" font-size="${T}" fill="#475569">${j?"0":`${Math.round(R/1e6)} jt`}</text>`}for(let R=0;R<o.length-1;R++){const h=o[R],j=o[R+1];if(h.end===null||j.start===null)continue;const I=k+(R+.5)*_+L/2,Y=k+(R+1.5)*_-L/2,ae=F(h.end);X+=`<line class="wf-connector" x1="${I.toFixed(1)}" y1="${ae.toFixed(1)}" x2="${Y.toFixed(1)}" y2="${ae.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(X+=`<line class="vf-crosshair" x1="${k}" y1="${f}" x2="${k}" y2="${f+g}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),o.forEach((R,h)=>{const j=k+(h+.5)*_,I=k+h*_,Y=j-L/2,ae=h===Q;if(t)X+=`<g class="wf-bar" data-wf-idx="${h}" style="cursor:pointer;">`;else{const Z=R.val!==null&&ee!==null&&Math.abs(ee)>.01?Math.abs(R.val)/Math.abs(ee)*100:null,ne=sa({title:R.label,badge:R.kind==="total"?"Total":"Dampak",badgeTone:R.kind==="total"?"accent":R.val!==null&&R.val<0?"danger":"ok",rows:[{label:"Nilai",value:N(R.val,R.kind==="delta"),tone:R.kind==="delta"&&R.val!==null?R.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:Ve(Z)},{label:"Posisi Berjalan",value:N(R.end),dot:"#9CB4E8"}]});X+=`<g class="wf-bar vf-chart-col" data-wf-idx="${h}" data-chart-slot="${h}" data-cx="${j.toFixed(1)}" data-vf-tip="${ne}" tabindex="0">`,X+=`<rect class="vf-hit-zone" x="${I.toFixed(1)}" y="${f}" width="${_.toFixed(1)}" height="${g}" fill="transparent"/>`}if(R.val===null||R.start===null||R.end===null)X+=`<text x="${j.toFixed(1)}" y="${(U-10).toFixed(1)}" text-anchor="middle" font-size="${V}" font-style="italic" fill="#475569">n.a.</text>`;else{const Z=F(Math.max(R.start,R.end)),ne=F(Math.min(R.start,R.end)),ce=R.kind==="delta"&&Math.abs(R.val)<.5,oe=ce?3:Math.max(4,ne-Z),Se=ce?Z-1.5:Z;let ke=t?"#1E3A5F":"#141D2E";R.kind==="total"?ke=h===0?t?"#1E3A5F":"#141D2E":R.val>=0?"#0F6B43":"#B42318":ce?ke="#64748B":ke=R.val<0?"#B42318":"#0F6B43";const xe=!t&&ae;X+=`<rect class="${t?"":"vf-chart-bar"}" x="${Y.toFixed(1)}" y="${Se.toFixed(1)}" width="${L.toFixed(1)}" height="${oe.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${ke}" stroke="${xe?"#5266EB":"none"}" stroke-width="${xe?"2.2":"0"}"/>`;const Be=Math.round(R.val/1e6),la=R.kind==="delta"&&Be>0?`+${Be} jt`:`${Be} jt`,ra=R.val>=0||R.kind==="delta"?Math.max(t?17:13,Se-(t?7:6)):Math.min(f+g+(t?16:12),Se+oe+(t?15:12));X+=`<text class="${t?"wf-print-val":""}" x="${j.toFixed(1)}" y="${ra.toFixed(1)}" text-anchor="middle" font-size="${K}" font-weight="${t||ae?"700":"600"}" fill="#0F172A">${l(la)}</text>`}const C=R.label.split(" "),B=!t&&ae?"700":t?"500":"400";C.length>1&&R.label.length>10?(X+=`<text x="${j.toFixed(1)}" y="${A-(t?24:20)}" text-anchor="middle" font-size="${V}" font-weight="${B}" fill="#334155">${l(C[0])}</text>`,X+=`<text x="${j.toFixed(1)}" y="${A-8}" text-anchor="middle" font-size="${V}" font-weight="${B}" fill="#334155">${l(C.slice(1).join(" "))}</text>`):X+=`<text x="${j.toFixed(1)}" y="${A-(t?14:12)}" text-anchor="middle" font-size="${V}" font-weight="${B}" fill="#334155">${l(R.label)}</text>`,X+="</g>"}),X+="</svg>";const G=o[Q],x=G.val!==null&&ee!==null&&Math.abs(ee)>.01?Math.abs(G.val)/Math.abs(ee)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?X:`<div class="chart-stage">${X}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(G.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${l(N(G.val,G.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${l(Ve(x))}</strong></span>
      <span>Posisi berjalan: <strong>${l(N(G.end))}</strong></span>
    </div>
  `}function ze(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const s=t==="pnl"?e.rev_jt:e.cfo_jt,r=t==="pnl"?e.ni_jt:e.conv_pct,o=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",d=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",c=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",u=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",m=Math.min(Math.max(0,a),e.labels.length-1),S=[...s,...t==="pnl"?r:[]].filter(Q=>Q!==null&&Number.isFinite(Q)),E=Math.max(...S.map(Q=>Math.abs(Q)),1)*(n?1.28:1.15),p=n?540:480,v=n?225:215,$=n?18:44,A=16,k=n?30:22,P=n?30:34,f=p-$-A,w=v-k-P,b=f/e.labels.length,g=n?24:12,_=n?8:4;let L=`<svg class="chart-svg" viewBox="0 0 ${p} ${v}" role="img" aria-label="Grafik tren ${l(e.title_suffix)}">`;n||(L+=`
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
    `),L+=`<line x1="${$}" y1="${k+w}" x2="${p-A}" y2="${k+w}" stroke="#B6C5D8"/>`,n||(L+=`<line class="vf-crosshair" x1="${$}" y1="${k}" x2="${$}" y2="${k+w}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((Q,ee)=>{const X=$+(ee+.5)*b,O=$+ee*b,G=s[ee]??null,x=r[ee]??null,q=ee===m,R=X-g-_/2,h=X+_/2;if(n)L+=`<g data-trend-idx="${ee}" style="cursor:pointer;">`;else{const j=G===null?"n.a.":`${G.toFixed(1).replace(".",",")} jt`,I=x===null?"n.a.":t==="pnl"?`${x.toFixed(1).replace(".",",")} jt`:Ve(x),Y=sa({title:Q,badge:e.title_suffix,badgeTone:"accent",rows:[{label:o,value:j,dot:"#5266EB"},{label:d,value:I,dot:"#9CB4E8"}]});L+=`<g class="vf-chart-col" data-trend-idx="${ee}" data-chart-slot="${ee}" data-cx="${X.toFixed(1)}" data-vf-tip="${Y}" tabindex="0">`,L+=`<rect class="vf-hit-zone" x="${O.toFixed(1)}" y="${k}" width="${b.toFixed(1)}" height="${w}" fill="transparent"/>`}if(G===null&&x===null)L+=`<text x="${X.toFixed(1)}" y="${(k+w/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(G!==null){const j=Math.abs(G)<.001?2:Math.max(4,Math.abs(G)/E*w),I=k+w-j,Y=n?"#1E3A5F":q?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(L+=`<rect class="${n?"":"vf-chart-bar"}" x="${R.toFixed(1)}" y="${I.toFixed(1)}" width="${g}" height="${j.toFixed(1)}" rx="${n?"2":"3"}" fill="${Y}"/>`,n){const ae=Math.max(17,I-6);L+=`<text class="trend-print-val" x="${(R+g/2).toFixed(1)}" y="${ae.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(G)}</text>`}}if(x!==null){const j=t==="pnl"?Math.abs(x)/E:Math.min(1,Math.abs(x)/100),I=Math.abs(x)<.001?2:Math.max(4,j*w),Y=k+w-I,ae=n?"#2563EB":q?"#141D2E":"#9CB4E8";if(L+=`<rect class="${n?"":"vf-chart-bar"}" x="${h.toFixed(1)}" y="${Y.toFixed(1)}" width="${g}" height="${I.toFixed(1)}" rx="${n?"2":"3"}" fill="${ae}"/>`,n){const C=Math.max(17,Y-6),B=t==="pnl"?`${Math.round(x)}`:`${Math.round(x)}%`;L+=`<text class="trend-print-val" x="${(h+g/2).toFixed(1)}" y="${C.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${B}</text>`}}}L+=`<text x="${X.toFixed(1)}" y="${v-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&q?"700":"500"}" fill="#0F172A">${l(Q)}</text>`,L+="</g>"}),L+="</svg>";const F=s[m],U=r[m],T=F==null?'<span class="val-na">n.a.</span>':`<strong>${F.toFixed(1).replace(".",",")} jt</strong>`,K=U==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${U.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${Ve(U)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${l(c)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${l(u)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?L:`<div class="chart-stage">${L}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(e.labels[m])}</strong></span>
      <span>${l(o)}: ${T}</span>
      <span>${l(d)}: ${K}</span>
    </div>
  `}function Xt(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const s=a.map(g=>M(g)),r=t.map(g=>M(g)),o=[...s,...r].filter(g=>g!==null);if(!o.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const d=Math.max(...o.map(g=>Math.abs(g)),1)*(n?1.24:1.15),c=640,u=n?228:210,m=n?68:64,S=18,E=n?28:22,p=n?36:34,v=c-m-S,$=u-E-p,A=v/e.length,k=Math.min(48,A*.52),P=n?"12.5":"10.5",f=n?"14.5":"10";let w=`<svg class="chart-svg" viewBox="0 0 ${c} ${u}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(w+=`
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
    `);for(const g of[0,.5,1]){const _=E+$-g*$;w+=`<line x1="${m}" y1="${_.toFixed(1)}" x2="${c-S}" y2="${_.toFixed(1)}" stroke="#D2DCE8"/>`,w+=`<text x="${m-8}" y="${(_+4).toFixed(1)}" text-anchor="end" font-size="${P}" fill="#475569">${Math.round(d*g/1e6)} jt</text>`}n||(w+=`<line class="vf-crosshair" x1="${m}" y1="${E}" x2="${m}" y2="${E+$}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((g,_)=>{const L=m+(_+.5)*A,F=m+_*A,U=s[_],T=r[_],K=U!==null&&T!==null&&U<T;if(!n){const V=U!==null&&T!==null?U-T:null,Q=sa({title:`Proyeksi ${g}`,badge:K?"Di Bawah Batas":"Aman",badgeTone:K?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:N(U),dot:K?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:N(T),dot:"#B42318"},...V!==null?[{label:"Selisih Batas Aman",value:N(V,!0),tone:V>=0?"pos":"neg"}]:[]]});w+=`<g class="vf-chart-col" data-chart-slot="${_}" data-cx="${L.toFixed(1)}" data-vf-tip="${Q}" tabindex="0">`,w+=`<rect class="vf-hit-zone" x="${F.toFixed(1)}" y="${E}" width="${A.toFixed(1)}" height="${$}" fill="transparent"/>`}if(U===null)w+=`<text x="${L.toFixed(1)}" y="${(E+$/2).toFixed(1)}" text-anchor="middle" font-size="${P}" font-style="italic" fill="#475569">n.a.</text>`;else{const V=Math.max(4,Math.max(0,U)/d*$),Q=E+$-V,ee=n?K?"#D97706":"#1E3A5F":K?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";w+=`<rect class="${n?"":"vf-chart-bar"}" x="${(L-k/2).toFixed(1)}" y="${Q.toFixed(1)}" width="${k.toFixed(1)}" height="${V.toFixed(1)}" rx="${n?"2":"4"}" fill="${ee}"/>`;const X=Math.max(n?17:12,Q-(n?7:5));w+=`<text class="${n?"proj-print-val":""}" x="${L.toFixed(1)}" y="${X.toFixed(1)}" text-anchor="middle" font-size="${f}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(U/1e6)} jt</text>`}w+=`<text x="${L.toFixed(1)}" y="${u-10}" text-anchor="middle" font-size="${P}" fill="#475569">${l(g)}</text>`,n||(w+="</g>")});const b=r.find(g=>g!==null&&g>0);if(b){const g=E+$-b/d*$;w+=`<line x1="${m}" y1="${g.toFixed(1)}" x2="${c-S}" y2="${g.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return w+="</svg>",`<div class="chart-wrap">${n?w:`<div class="chart-stage">${w}</div>`}</div>`}function pt(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),s=new Date(Date.UTC(2026,0,1)),r=new Date(Date.UTC(2026,11,31)),o=n<s?s:n>r?r:n,d=o.getUTCFullYear(),c=String(o.getUTCMonth()+1).padStart(2,"0"),u=String(o.getUTCDate()).padStart(2,"0");return`${d}-${c}-${u}`}function Zt(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function Qt(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=Zt(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${l(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${l(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${l(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${l(N(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${l(me(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${l(me(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${l(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${l(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${l(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${l(me(e.paid_date))}</p>`:""}
  `}function Ha(e){var o;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const s=((o=e.monPayables)==null?void 0:o.invoices)??[],r=s.find(d=>d.invoice_id===e.monSelectedInvoiceId)??s[0]??null;return n.innerHTML=Qt(r),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(d=>{const c=d.closest("tr");if(c){const u=e.monDrawerOpen&&d.dataset.invId===(r==null?void 0:r.invoice_id);c.classList.toggle("is-selected",u)}}),!0}function Si(e,a,t){var ce,oe,Se,ke,xe,Be,la,La,ra,et,at,tt,nt,it;if(a.monLoading&&!a.monOverview){e.innerHTML=Mn();return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(ce=e.querySelector("#btn-mon-retry"))==null||ce.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,s=a.monPayables;if(!n||!s){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(oe=e.querySelector("#btn-mon-reload"))==null||oe.addEventListener("click",()=>void t.onReload());return}const r=n.summary,o=s.summary,d=lt(r.cash_band),c=M(r.liquid_cash_idr),u=M(r.cash_floor_14d_idr),m=M(r.buffer_above_floor_idr),S=M(r.peak_daily_burn_idr),E=M(r.period_cash_in_idr),p=M(r.period_cash_out_idr),v=M(r.period_net_cash_idr),$=M(o.total_open_idr),A=M(o.overdue_idr),k=M(o.due_7d_idr),P=M(o.paid_idr),f=c!==null&&u!==null&&u>0?(c-u)/u*100:null,w=de(f,!0,!0),b=f===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${w}">${l(ie(f,!0))}</span> ${f>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,g=$!==null&&c!==null&&c>0?$/c*100:null,_=A!==null&&$!==null?$>0?A/$*100:0:null,L=k!==null&&$!==null?$>0?k/$*100:0:null,F=u!==null&&c!==null&&c>0?u/c*100:null,U=E!==null&&p!==null&&p>0?E/p*100:null,T=p!==null&&E!==null&&E>0?p/E*100:null,K=v!==null&&E!==null&&E>0?v/E*100:null,V=S!==null&&u!==null&&u>0?S/u*100:null,Q=($??0)+(P??0),ee=P!==null?Q>0?P/Q*100:0:null,X=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],O=[{key:"liquid_cash",title:`Total Kas Likuid (per ${me(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${d.text} (${Oa(r.runway_days)})`,badgeClass:d.badgeClass,valueText:N(r.liquid_cash_idr),footHtml:b},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${o.total_open_count} faktur`,valueText:N(o.total_open_idr),footHtml:`${l(ie(g))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${o.overdue_count} faktur`,badgeClass:o.overdue_count>0?"is-danger":"is-ok",valueText:N(o.overdue_idr),footHtml:`${l(ie(_))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${o.due_7d_count} faktur`,badgeClass:o.due_7d_count>0?"is-warn":"",valueText:N(o.due_7d_idr),footHtml:`${l(ie(L))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:N(r.cash_floor_14d_idr),footHtml:`${l(ie(F))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(m??0)>=0?"Aman":"Defisit",badgeClass:(m??0)>=0?"is-ok":"is-danger",valueText:N(r.buffer_above_floor_idr),footHtml:b},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:N(r.period_cash_in_idr),footHtml:`${l(ie(U))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:N(r.period_cash_out_idr),footHtml:`${l(ie(T))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(v??0)>=0?"Surplus":"Defisit",badgeClass:(v??0)>=0?"is-ok":"is-warn",valueText:N(r.period_net_cash_idr),footHtml:`${l(ie(K))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:N(r.peak_daily_burn_idr),footHtml:`${l(ie(V))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${o.paid_count} faktur`,badgeClass:"is-ok",valueText:N(o.paid_idr),footHtml:`${l(ie(ee))} dari total tagihan`}],G=Va(a.kpiSlots,"monitoring",O,X,4),x=Tt("monitoring",O,G),q=n.units.length>1?n.is_group?'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>':'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>':"",R=n.units.length>1?`${q}<div class="unit-pulse-strip" aria-label="${n.is_group?"Ringkasan likuiditas per unit bisnis":"Ringkasan likuiditas per cabang"}">${n.units.map(W=>{const te=lt(W.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${l(W.entity_name)}</span>
                  <span class="badge ${te.badgeClass}">${l(te.text)} (${l(Oa(W.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${l(N(W.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${l(N(W.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",h=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",I=[{id:"7d",label:"7 Hari",start:pt(h,-6),end:h},{id:"30d",label:"30 Hari",start:pt(h,-29),end:h},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(W=>{const te=a.monStartDate===W.start&&a.monEndDate===W.end;return`<button type="button" class="seg-btn" data-date-preset="${W.id}" data-start="${W.start}" data-end="${W.end}" aria-pressed="${te}">${l(W.label)}</button>`}).join(""),Y=a.monChartMode==="monthly"?"Tren Saldo Kas Bulanan":a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",ae=a.monChartMode==="monthly"?"Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari.":a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",C=wi({mode:a.monChartMode,monthly:n.monthly_series??[],weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:r.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),B=s.invoices,Z=B.find(W=>W.invoice_id===a.monSelectedInvoiceId)??B[0]??null,ne=B.length===0?`<div class="state-box">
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
              ${B.map(W=>{const te=Zt(W.aging_bucket,W.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(Z==null?void 0:Z.invoice_id)===W.invoice_id?"is-selected":""}">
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
                      <td style="white-space:nowrap;">${l(me(W.due_date))}</td>
                      <td><span class="badge ${te.cls}">${l(te.label)}</span></td>
                      <td class="num">${l(N(W.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${R}

    ${x}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(Y)}</h2>
          <p class="subline">${l(ae)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-monthly" aria-pressed="${a.monChartMode==="monthly"}">Bulanan</button>
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${a.monChartMode==="weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${a.monChartMode==="daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${I}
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
      ${C}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Operasional Utang, Piutang, dan Rekonsiliasi Bank</h2>
          <p class="subline">Pantau arus kas keluar (AP), umur piutang kas masuk (AR), serta pencocokan rekening koran bank.</p>
        </div>
        <div class="seg-group" role="tablist" aria-label="Sub-tab operasional monitoring">
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${a.monOpsTab==="ap"}">Utang Usaha (${B.length})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ar" aria-selected="${a.monOpsTab==="ar"}">Piutang AR (${((Se=a.monArAging)==null?void 0:Se.summary.open_count)??0})</button>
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
            ${ne}`:a.monOpsTab==="ar"?(()=>{const W=a.monArAging;if(!W)return qe(4,5,"Memuat data umur Piutang Usaha...");const te=W.summary.buckets.map(se=>`
                  <div class="kv-cell">
                    <span>${l(se.label)} (${se.count})</span>
                    <strong>${l(N(se.amount_idr))}</strong>
                  </div>`).join(""),be=W.invoices.map(se=>`
                  <tr>
                    <td><strong>${l(se.customer_name)}</strong><div class="subline">${l(se.invoice_id)}</div></td>
                    <td>${l(se.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(me(se.due_date))}</td>
                    <td><span class="badge ${se.days_overdue>30?"is-danger":se.days_overdue>0?"is-warn":"is-ok"}">${l(se.aging_label)}</span></td>
                    <td class="num">${l(N(se.outstanding_idr))}</td>
                  </tr>`).join("");return`
                  <div class="kv-mini" style="margin-bottom:14px;">${te}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${be||'<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>'}</tbody>
                    </table>
                  </div>`})():(()=>{var oa;const W=a.monBankRecon,te=a.companyId===a.entityId,be=!!((oa=a.session)!=null&&oa.is_demo),se=W?`<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${l(N(W.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${W.summary.bank_balance_idr?l(N(W.summary.bank_balance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${W.summary.variance_idr?l(N(W.summary.variance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${W.summary.matched_count} / ${W.summary.unmatched_count}</strong></div>
                     </div>`:"",_e=!te&&!be?`<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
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
                     </form>`:`<p class="subline" style="margin-bottom:12px;">${te?"Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank.":"Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`,ge=((W==null?void 0:W.lines)??[]).map(ve=>`
                  <tr>
                    <td style="white-space:nowrap;">${l(me(ve.txn_date))}</td>
                    <td><span class="badge ${ve.direction==="credit"?"is-ok":"is-warn"}">${ve.direction==="credit"?"Masuk (AR)":"Keluar (AP)"}</span></td>
                    <td><strong>${l(ve.reference||"-")}</strong><div class="subline">${l(ve.counterparty||"-")}</div></td>
                    <td class="num">${l(N(ve.amount_idr))}</td>
                    <td><span class="badge ${ve.match_status==="unmatched"?"is-warn":"is-ok"}">${ve.match_status==="confirmed"?"Terkonfirmasi":ve.match_status==="auto_matched"?`Cocok (${ve.target_ref})`:"Perlu Tinjauan"}</span></td>
                    <td>${!be&&ve.match_status!=="confirmed"?`<button type="button" class="btn" data-bank-confirm="${l(ve.id)}" data-bank-ref="${l(ve.target_ref||ve.reference||"MANUAL")}">Konfirmasi</button>`:`<span class="subline">${l(ve.matched_by||"-")}</span>`}</td>
                  </tr>`).join("");return`
                  ${se}
                  ${_e}
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Tanggal</th><th>Arah</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th><th>Status</th><th>Aksi</th></tr>
                      </thead>
                      <tbody>${ge||'<tr><td colspan="6">Belum ada baris mutasi bank diimpor untuk cakupan ini.</td></tr>'}</tbody>
                    </table>
                  </div>`})()}
    </article>

    ${(()=>{var se,_e;const W=((se=a.monInvoiceDrafts)==null?void 0:se.drafts)??[];if(W.length===0)return"";const te=((_e=a.monInvoiceDrafts)==null?void 0:_e.pending_count)??0,be=!!(a.session&&a.session.scopes.some(ge=>ge.company_id===a.companyId&&(ge.entity_id===a.entityId||ge.entity_id==="*")&&ge.permissions.includes("approve")));return`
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
            ${W.map(ge=>{const oa=ge.status==="approved"?'<span class="badge is-ok">Disetujui</span>':ge.status==="rejected"?'<span class="badge is-danger">Ditolak</span>':'<span class="badge is-warn">Menunggu</span>',ve=ge.status==="pending_review"&&be?`<div style="display:flex; gap:6px; flex-wrap:wrap;">
                         <button type="button" class="btn btn-primary" data-wa-draft-approve="${l(ge.id)}">Setujui</button>
                         <button type="button" class="btn" data-wa-draft-reject="${l(ge.id)}">Tolak</button>
                       </div>`:`<span class="subline">${l(ge.reviewed_by||"Selesai")}</span>`;return`
                  <tr>
                    <td>
                      <strong>${l(ge.invoice_number)}</strong>
                      <div class="subline">${l(ge.supplier_name)} (${l(ge.item_name)})</div>
                    </td>
                    <td>${l(ge.entity_name)}</td>
                    <td style="white-space:nowrap;">${l(me(ge.due_date))}</td>
                    <td class="num">${l(N(ge.amount_idr))}</td>
                    <td>${oa}</td>
                    <td>${ve}</td>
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
        ${Qt(Z)}
      </div>
    </aside>
  `,Ct({root:e,scopeKey:"monitoring",catalog:O,defaultKeys:X,activeKeys:G,onChangeSlots:t.onChangeKpiSlots}),(xe=e.querySelector("#btn-mon-retry-inline"))==null||xe.addEventListener("click",()=>void t.onReload()),(Be=e.querySelector("#btn-cf-monthly"))==null||Be.addEventListener("click",()=>void t.onChartModeChange("monthly")),(la=e.querySelector("#btn-cf-weekly"))==null||la.addEventListener("click",()=>void t.onChartModeChange("weekly")),(La=e.querySelector("#btn-cf-daily"))==null||La.addEventListener("click",()=>void t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(W=>{W.addEventListener("click",()=>{t.onSelectChartIdx(Number(W.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.start||"2026-01-01",be=W.dataset.end||"2026-12-31";t.onDateRangeChange(te,be)})}),(ra=e.querySelector("#form-date-range"))==null||ra.addEventListener("submit",W=>{var se,_e;W.preventDefault();const te=((se=e.querySelector("#mon-start"))==null?void 0:se.value)||"2026-01-01",be=((_e=e.querySelector("#mon-end"))==null?void 0:_e.value)||"2026-12-31";if(te>be){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(te,be)}),(et=e.querySelector("#form-payables-filter"))==null||et.addEventListener("submit",W=>{var se,_e;W.preventDefault();const te=((se=e.querySelector("#flt-pay-status"))==null?void 0:se.value)??"all",be=((_e=e.querySelector("#flt-pay-search"))==null?void 0:_e.value.trim())??"";t.onFilterPayables(te,be)}),(at=e.querySelector("#btn-reset-payables"))==null||at.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.invId;te&&t.onSelectInvoice(te)})}),(tt=e.querySelector("#btn-close-mon-drawer"))==null||tt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(nt=e.querySelector("#mon-drawer-backdrop"))==null||nt.addEventListener("click",()=>t.onCloseInvoiceDrawer()),e.querySelectorAll("[data-wa-draft-approve]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.waDraftApprove;te&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(te,"approve","Disetujui melalui Monitoring Harian.")})}),e.querySelectorAll("[data-wa-draft-reject]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.waDraftReject;te&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(te,"reject","Ditolak oleh operator keuangan.")})}),e.querySelectorAll("[data-mon-ops-tab]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.monOpsTab;te&&t.onSelectMonOpsTab&&t.onSelectMonOpsTab(te)})}),(it=e.querySelector("#form-bank-import"))==null||it.addEventListener("submit",W=>{var se,_e;W.preventDefault();const te=((se=e.querySelector("#sel-bank-fmt"))==null?void 0:se.value)??"auto",be=((_e=e.querySelector("#txt-bank-statement"))==null?void 0:_e.value.trim())??"";be&&t.onImportBankStatement&&t.onImportBankStatement(be,te)}),e.querySelectorAll("[data-bank-confirm]").forEach(W=>{W.addEventListener("click",()=>{const te=W.dataset.bankConfirm,be=W.dataset.bankRef||"MANUAL";te&&t.onConfirmBankMatch&&t.onConfirmBankMatch(te,"confirmed",be)})}),Xa(e)}const en=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],xi=[2025,2026,2027,2028],mt='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',Pi='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',Ga={base:"Dasar",upside:"Optimis",downside:"Konservatif"},Ai=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],Ei=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function Li(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?Ai:Ei}const Ti={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},google_sheets_live:{title:"Google Sheets Privat (Live)",desc:"Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account."},local_folder_sync:{title:"Folder Sinkronisasi Lokal",desc:"Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function ue(e){const a=M(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function za(e){const a=M(e);return a===null?"0":String(Math.round(a/1e6))}function Ci(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function Fe(e,a){return Ga[e]?Ga[e]:a||e}function an(e,a,t){var $,A,k,P,f,w,b,g,_,L,F,U,T,K,V,Q,ee,X,O,G,x,q,R,h,j,I,Y,ae;const n=e.scored_drivers??t,s=new Map((n??[]).map(C=>[C.key,C])),r=(C,B)=>{const Z=M(C);return Z===null?B:Z},o=a.revenue_growth_pct??(($=s.get("revenue_growth_pct"))==null?void 0:$.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",d=a.variable_cost_ratio??e.drivers.variable_cost_ratio,c=d!=null?(r(d,.4)*100).toFixed(1):"40.0",u=a.cogs_ratio_pct??((A=s.get("cogs_ratio_pct"))==null?void 0:A.value)??e.drivers.cogs_ratio_pct??c,m=a.opex_change_pct??((k=s.get("opex_change_pct"))==null?void 0:k.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",S=r(a.ar_days??e.drivers.ar_days,18),E=r(a.ap_days??e.drivers.ap_days,24),p=String(Math.round(S-E)),v=a.working_capital_days??((P=s.get("working_capital_days"))==null?void 0:P.value)??e.drivers.working_capital_days??p;return[{key:"revenue_growth_pct",label:((f=s.get("revenue_growth_pct"))==null?void 0:f.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(r(o,0)).toFixed(1),min:((w=s.get("revenue_growth_pct"))==null?void 0:w.min)??-30,max:((b=s.get("revenue_growth_pct"))==null?void 0:b.max)??50,step:((g=s.get("revenue_growth_pct"))==null?void 0:g.step)??.5,impact_score:((_=s.get("revenue_growth_pct"))==null?void 0:_.impact_score)??35,rationale:((L=s.get("revenue_growth_pct"))==null?void 0:L.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((F=s.get("cogs_ratio_pct"))==null?void 0:F.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(r(u,40)).toFixed(1),min:((U=s.get("cogs_ratio_pct"))==null?void 0:U.min)??10,max:((T=s.get("cogs_ratio_pct"))==null?void 0:T.max)??85,step:((K=s.get("cogs_ratio_pct"))==null?void 0:K.step)??.5,impact_score:((V=s.get("cogs_ratio_pct"))==null?void 0:V.impact_score)??25,rationale:((Q=s.get("cogs_ratio_pct"))==null?void 0:Q.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((ee=s.get("opex_change_pct"))==null?void 0:ee.label)??"Perubahan Beban Operasional",unit:"%",value:Number(r(m,2)).toFixed(1),min:((X=s.get("opex_change_pct"))==null?void 0:X.min)??-20,max:((O=s.get("opex_change_pct"))==null?void 0:O.max)??30,step:((G=s.get("opex_change_pct"))==null?void 0:G.step)??.5,impact_score:((x=s.get("opex_change_pct"))==null?void 0:x.impact_score)??20,rationale:((q=s.get("opex_change_pct"))==null?void 0:q.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((R=s.get("working_capital_days"))==null?void 0:R.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(r(v,-6))),min:((h=s.get("working_capital_days"))==null?void 0:h.min)??-30,max:((j=s.get("working_capital_days"))==null?void 0:j.max)??60,step:((I=s.get("working_capital_days"))==null?void 0:I.step)??1,impact_score:((Y=s.get("working_capital_days"))==null?void 0:Y.impact_score)??20,rationale:((ae=s.get("working_capital_days"))==null?void 0:ae.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function Ri(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),s=p=>n.reduce((v,$)=>v+(M(p($))??0),0).toFixed(2),r=n.some(p=>M(p.budget_revenue_idr)!==null),o=s(p=>p.revenue_idr),d=s(p=>p.net_income_idr),c=r?s(p=>p.budget_revenue_idr):null,u=r?s(p=>p.budget_net_income_idr):null,m=c!==null?((M(o)??0)-(M(c)??0)).toFixed(2):null,S=u!==null?((M(d)??0)-(M(u)??0)).toFixed(2):null,E=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(p=>p.period_id),is_locked_actual:n.length>0&&n.every(p=>p.is_locked_actual),revenue_idr:o,cogs_idr:s(p=>p.cogs_idr),gross_profit_idr:s(p=>p.gross_profit_idr),opex_idr:s(p=>p.opex_idr),ebitda_idr:s(p=>p.ebitda_idr),tax_idr:s(p=>p.tax_idr),net_income_idr:d,ending_cash_idr:(E==null?void 0:E.ending_cash_idr)??"0.00",budget_revenue_idr:c,budget_net_income_idr:u,variance_revenue_idr:m,variance_net_income_idr:S})}return a}function Bi(e,a){var F,U;if(!e.length)return"";const t=720,n=242,s=58,r=16,o=28,d=34,c=t-s-r,u=n-o-d,m=c/e.length,S=e.map(T=>(M(T.revenue_idr)??0)/1e6),E=e.map(T=>(M(T.ending_cash_idr)??0)/1e6),p=(M((F=e[e.length-1])==null?void 0:F.cash_floor_14d_idr)??0)/1e6,v=Math.max(...S,...E,p,50)*1.18,$=T=>o+u-Math.max(0,T)/v*u,A=o+u,k=a?0:e.filter(T=>T.is_locked_actual).length,P=s+k*m;let f=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;f+=`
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
  `,k>0&&(f+=`<rect x="${s}" y="${o}" width="${(P-s).toFixed(1)}" height="${u}" fill="#F2F4FB" rx="4"/>`,f+=`<text x="${(s+(P-s)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),k<e.length&&(f+=`<rect x="${P.toFixed(1)}" y="${o}" width="${(t-r-P).toFixed(1)}" height="${u}" fill="#F8FAFF" rx="4"/>`,f+=`<text x="${(P+(t-r-P)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const T of[0,.5,1]){const K=v*T,V=$(K);f+=`<line x1="${s}" y1="${V.toFixed(1)}" x2="${t-r}" y2="${V.toFixed(1)}" stroke="#E4E8F2"/>`,f+=`<text x="${s-8}" y="${(V+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(K)} jt</text>`}k>0&&k<e.length&&(f+=`<line x1="${P.toFixed(1)}" y1="${o}" x2="${P.toFixed(1)}" y2="${A}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const w=s+.5*m,b=s+(e.length-.5)*m,g=E.map((T,K)=>`${K===0?"M":"L"}${(s+(K+.5)*m).toFixed(1)} ${$(T).toFixed(1)}`).join(" "),_=`${g} L${b.toFixed(1)} ${A.toFixed(1)} L${w.toFixed(1)} ${A.toFixed(1)} Z`;if(f+=`<path d="${_}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,f+=`<line class="vf-crosshair" x1="${w.toFixed(1)}" y1="${o}" x2="${w.toFixed(1)}" y2="${A}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,p>0){const T=$(p);f+=`<line x1="${s}" y1="${T.toFixed(1)}" x2="${t-r}" y2="${T.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}f+=`<path d="${g}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const L=Math.min(28,m*.54);return e.forEach((T,K)=>{const V=s+(K+.5)*m,Q=s+K*m,ee=$(S[K]),X=Math.max(3,A-ee),O=$(E[K]),G=!a&&T.is_locked_actual,x=en[(T.month_no-1)%12]??T.period_id.slice(5),q=T.period_id.slice(0,4),R=M(T.cash_buffer_idr)??0,h=sa({title:`${x} ${q}`,badge:G?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:G?"ok":"accent",rows:[{label:"Pendapatan",value:N(T.revenue_idr),dot:G?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:N(T.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:N(T.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:N(T.cash_buffer_idr,!0),tone:R>=0?"pos":"neg"}]});f+=`<g class="vf-chart-col" data-chart-slot="${K}" data-cx="${V.toFixed(1)}" data-vf-tip="${h}" tabindex="0">`,f+=`<rect class="vf-hit-zone" x="${Q.toFixed(1)}" y="${o}" width="${m.toFixed(1)}" height="${u}" fill="transparent"/>`,f+=`<rect class="vf-chart-bar" x="${(V-L/2).toFixed(1)}" y="${ee.toFixed(1)}" width="${L.toFixed(1)}" height="${X.toFixed(1)}" rx="4" fill="url(#${G?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,f+=`<circle class="vf-dot-halo" cx="${V.toFixed(1)}" cy="${O.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,f+=`<circle class="vf-dot-core" cx="${V.toFixed(1)}" cy="${O.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,f+=`<text x="${V.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${G?"500":"700"}" fill="#1C1B29">${l(x)}</text>`,f+="</g>"}),f+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${l(N(((U=e[e.length-1])==null?void 0:U.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${f}</div></div>
  `}function Di(e,a,t){const n=a.summary,s=M(n.annual_revenue_idr),r=M(n.annual_net_income_idr),o=M(n.ending_cash_idr),d=M(n.cash_floor_14d_idr),c=M(n.annual_ebitda_idr),u=M(t.summary.annual_revenue_idr),m=M(t.summary.annual_net_income_idr),S=a.scenario_key==="base",E=!S&&s!==null&&u&&Math.abs(u)>.01?(s-u)/Math.abs(u)*100:null,p=!S&&r!==null&&m&&Math.abs(m)>.01?(r-m)/Math.abs(m)*100:null,v=o!==null&&d!==null&&d>0?(o-d)/d*100:null,$=c!==null&&s&&Math.abs(s)>.01?c/Math.abs(s)*100:null,A=M(n.budget_revenue_idr)??(a.months.some(L=>M(L.budget_revenue_idr)!==null)?a.months.reduce((L,F)=>L+(M(F.budget_revenue_idr)??0),0):null),k=M(n.fvb_revenue_pct)??(s!==null&&A!==null&&Math.abs(A)>.01?(s-A)/Math.abs(A)*100:null),P=Ci(n.cash_status),f=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${Fe(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${Fe(a.scenario_key,a.scenario_name)})`,w=e.planMode==="forecast"&&k!==null?`Prakiraan vs Anggaran (FvB) <span class="${de(k,!0)}">${l(ie(k,!0))}</span>`:!S&&E!==null?`Selisih vs Skenario Dasar <span class="${de(E,!0)}">${l(ie(E,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,b=!S&&p!==null?`Selisih vs Dasar <span class="${de(p,!0)}">${l(ie(p,!0))}</span>`:`Margin bersih ${l(ie(n.net_margin_pct))}`,g=v===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${de(v,!0)}">${l(ie(v,!0))}</span> ${v>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,_=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:k===null?"Belum Ada Anggaran":k>=0?"Di Atas Target":"Di Bawah Target",badgeCls:k===null?"":k>=0?"is-ok":"is-warn",val:k===null?"n.a.":ie(k,!0),valCls:de(k,!0),foot:k===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:N(n.annual_ebitda_idr),valCls:"",foot:`${l(ie($))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${l(f)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${l(N(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${w}</div>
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
              <span class="badge kpi-compact-badge ${P.cls}">${l(P.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${g}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(N(n.ending_cash_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">${l(_.title)}</span>
              <span class="badge kpi-compact-badge ${_.badgeCls}">${l(_.badge)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${_.foot}</div>
          </div>
          <div class="kpi-num kpi-compact-val ${_.valCls}">${l(_.val)}</div>
        </div>
      </div>
    </div>
  `}function Mi(e,a,t,n){const s=e.planMode==="budget",r=e.planMode==="forecast"&&e.planCadence==="quarterly",o=t&&!n&&!r,d=!!e.planCollapsedGroups.rev,c=!!e.planCollapsedGroups.cost;if(r){const f=Ri(a),w=M(a.summary.annual_revenue_idr),b=f.some(T=>M(T.budget_revenue_idr)!==null)?f.reduce((T,K)=>T+(M(K.budget_revenue_idr)??0),0):null,g=w!==null&&b!==null&&Math.abs(b)>.01?(w-b)/Math.abs(b)*100:null,_=M(a.summary.annual_net_income_idr),L=f.some(T=>M(T.budget_net_income_idr)!==null)?f.reduce((T,K)=>T+(M(K.budget_net_income_idr)??0),0):null,F=_!==null&&L!==null&&Math.abs(L)>.01?(_-L)/Math.abs(L)*100:null,U=[{label:"Pendapatan Usaha",values:f.map(T=>ue(T.revenue_idr)),total:ue(a.summary.annual_revenue_idr),fvbPct:g,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:f.map(T=>ue(T.cogs_idr)),total:ue(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:f.map(T=>ue(T.gross_profit_idr)),total:ue(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:f.map(T=>ue(T.opex_idr)),total:ue(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:f.map(T=>ue(T.ebitda_idr)),total:ue(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:f.map(T=>ue(T.tax_idr)),total:ue(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:f.map(T=>ue(T.net_income_idr)),total:ue(a.summary.annual_net_income_idr),fvbPct:F,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:f.map(T=>ue(T.ending_cash_idr)),total:ue(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${f.map(T=>`<th scope="col" class="num ${T.is_locked_actual?"col-locked":"col-edit"}">${T.is_locked_actual?`${mt} `:""}${l(T.label??T.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${U.map(T=>`
              <tr class="${T.cls??""}">
                <th scope="row" class="sticky-col">${l(T.label)}</th>
                ${T.values.map((K,V)=>{var Q;return`<td class="num ${(Q=f[V])!=null&&Q.is_locked_actual?"col-locked":""}">${l(K)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${l(T.total)}</td>
                <td class="num ${de(T.fvbPct,!0,T.higherBetter??!0)}">${l(ie(T.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const u=a.months,m=!s&&u.some(f=>M(f.budget_revenue_idr)!==null),S=m?u.reduce((f,w)=>f+(M(w.budget_revenue_idr)??0),0):null,E=M(a.summary.annual_revenue_idr),p=E!==null&&S!==null&&Math.abs(S)>.01?(E-S)/Math.abs(S)*100:null,v=m?u.reduce((f,w)=>f+(M(w.budget_net_income_idr)??0),0):null,$=M(a.summary.annual_net_income_idr),A=$!==null&&v!==null&&Math.abs(v)>.01?($-v)/Math.abs(v)*100:null,k=(f,w,b,g,_,L)=>{const F=u.map(U=>{var ee;const T=!s&&U.is_locked_actual,K=(ee=e.planDraftOverrides[U.period_id])==null?void 0:ee[w],V=K??b(U);return T||!o?`<td class="num ${T?"col-locked":""}">${l(ue(V))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${K!=null?"is-modified":""}"
              value="${l(za(V))}"
              step="1"
              data-plan-period="${l(U.period_id)}"
              data-plan-field="${l(w)}"
              aria-label="${l(`${f} ${U.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${L?"is-child-hidden":""}" data-plan-child="${l(_)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${l(f)}</th>
        ${F}
        <td class="num" style="font-weight:700;">${l(ue(g))}</td>
        ${s?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},P=(f,w,b,g,_,L)=>{const F=L?`<button type="button" class="plan-row-toggle" data-plan-group="${l(L)}" aria-expanded="${!e.planCollapsedGroups[L]}">${Pi}<span>${l(f)}</span></button>`:l(f),U=u.map(K=>`<td class="num ${!s&&K.is_locked_actual?"col-locked":""}">${l(ue(w(K)))}</td>`).join(""),T=s?"":`<td class="num ${de(g,!0,!0)}">${l(ie(g,!0))}</td>`;return`
      <tr class="${_}">
        <th scope="row" class="sticky-col">${F}</th>
        ${U}
        <td class="num">${l(ue(b))}</td>
        ${T}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${u.map(f=>{const w=!s&&f.is_locked_actual,b=en[(f.month_no-1)%12]??f.period_id.slice(5),g=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${w?"col-locked":"col-edit"}">${w?`${mt} `:""}${l(b)} '${g}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${s?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${P("Pendapatan Usaha",f=>f.revenue_idr,a.summary.annual_revenue_idr,p,"is-group-row","rev")}
          ${k("Pendapatan Utama Unit","revenue_idr",f=>f.revenue_idr,a.summary.annual_revenue_idr,"rev",d)}
          ${P("HPP dan Beban Operasional",f=>((M(f.cogs_idr)??0)+(M(f.opex_idr)??0)).toFixed(2),((M(a.summary.annual_cogs_idr)??0)+(M(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
          ${k("Harga Pokok Penjualan (HPP)","cogs_idr",f=>f.cogs_idr,a.summary.annual_cogs_idr,"cost",c)}
          ${k("Beban Operasional (OpEx)","opex_idr",f=>f.opex_idr,a.summary.annual_opex_idr,"cost",c)}
          ${P("Laba Kotor",f=>f.gross_profit_idr,a.summary.annual_gross_profit_idr,null,"")}
          ${P("EBITDA",f=>f.ebitda_idr,a.summary.annual_ebitda_idr,null,"")}
          ${P("Estimasi Pajak",f=>f.tax_idr,a.summary.annual_tax_idr,null,"")}
          ${P("Laba Bersih",f=>f.net_income_idr,a.summary.annual_net_income_idr,A,"is-total")}
          ${P("Saldo Kas Akhir",f=>f.ending_cash_idr,a.summary.ending_cash_idr,null,"is-total")}
        </tbody>
      </table>
    </div>
  `}function Ii(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const s=n.zbb_packages??[],r=s.reduce((o,d)=>o+(M(d.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${l(N(r.toFixed(2)))}/bln</span>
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
                  value="${l(za(o.monthly_idr))}"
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
            value="${l(za(n.flexible.fixed_opex_monthly_idr))}"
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
    `:""}function Fi(e,a,t,n){var d;const s=an(a,e.planDraftDrivers,(d=e.planData)==null?void 0:d.scored_drivers),r=!t||n||e.planSaving;return`
    ${Ii(e,e.planDraftMethod,r)}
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
  `}function ji(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return ia(4,"Memuat status sumber data aktual...");const s=e.planSourceData,r=(s==null?void 0:s.active_source.source_type)??"dummy_seeded",o=["dummy_seeded","spreadsheet_upload","google_sheets_live","local_folder_sync","accurate_online","mekari_jurnal"],d=e.planUploadPreview,c=e.planErpResult,u=e.planLiveSyncResult,m=(s==null?void 0:s.active_source.metadata)??{},S=s==null?void 0:s.active_source.live_credentials,E=o.map(b=>{const g=Ti[b],_=s==null?void 0:s.available_connectors.find(U=>U.source_type===b),L=r===b,F=(_==null?void 0:_.connection_status)==="active"?"Aktif":(_==null?void 0:_.connection_status)==="configured"?"Siap":(_==null?void 0:_.connection_status)==="pending_oauth"?"Perlu Token":L?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${L?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${l(g.title)}</strong>
            <span class="badge ${(_==null?void 0:_.connection_status)==="active"||L?"is-ok":"is-warn"}">${l(F)}</span>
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
                            ${d.valid_preview.slice(0,6).map(b=>`<tr><td>${l(String(b.local_account_name??b.local_account_code??""))}</td><td>${l(String(b.group_account_code??""))}</td><td class="num">${l(N(String(b.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&d.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${l(d.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",v=(s==null?void 0:s.oauth_connections)??{},$=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${["accurate_online","mekari_jurnal"].map(b=>{const g=v[b],_=b==="accurate_online"?"Accurate Online":"Mekari Jurnal",L=g!=null&&g.connected?`<span class="badge is-ok">${g.mode==="sandbox"?"Sandbox Aktif":"OAuth Aktif"}</span>`:'<span class="badge">Belum Tersambung</span>';return`
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${_}</strong>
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
    `:"",A=s&&s.coa_mappings.length>0?`<div class="plan-source-subbox">
          <h3>Pemetaan COA Aktif (${s.coa_mappings.length} akun)</h3>
          <div class="table-scroll" style="margin-top:6px; max-height:170px; overflow-y:auto;">
            <table>
              <thead><tr><th>Akun Lokal</th><th>Kode GRP</th></tr></thead>
              <tbody>
                ${s.coa_mappings.slice(0,8).map(b=>`<tr><td>${l(b.local_account_code)} ${l(b.local_account_name)}</td><td><strong>${l(b.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"",k=e.planLiveSyncBusy,P=String(m.data_kind??"daily_cash")==="trial_balance"?"trial_balance":"daily_cash",f=!n&&a&&r==="google_sheets_live"?`
      <div class="plan-source-subbox">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <h3 style="margin:0;">Konfigurasi Google Sheets Privat</h3>
          <span class="badge ${S!=null&&S.has_credentials?"is-ok":"is-warn"}">
            ${S!=null&&S.has_credentials?"Kredensial Tersimpan":"Belum Ada Kredensial"}
          </span>
        </div>
        ${S!=null&&S.client_email?`<p class="subline" style="margin:0 0 8px;">Bagikan izin Viewer spreadsheet ke: <strong>${l(S.client_email)}</strong></p>`:'<p class="subline" style="margin:0 0 8px;">Tempel JSON Service Account Google Cloud atau atur env VERIFAT_GSHEETS_SA_JSON_PATH di server.</p>'}
        <form id="form-live-gsheets" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-gsheets-url">Tautan atau ID Google Sheets</label>
            <input id="inp-gsheets-url" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." value="${l(String(m.spreadsheet_url??m.spreadsheet_id??""))}" ${k?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-range">Rentang Tab</label>
            <input id="inp-gsheets-range" type="text" placeholder="KasHarian!A1:F500" value="${l(String(m.sheet_range??"KasHarian!A1:F500"))}" ${k?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-kind">Jenis Data</label>
            <select id="inp-gsheets-kind" ${k?"disabled":""}>
              <option value="daily_cash" ${P==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${P==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div class="field">
            <label for="inp-gsheets-sa">JSON Service Account (Opsional, Dienkripsi Fernet)</label>
            <textarea id="inp-gsheets-sa" rows="3" placeholder='{"type":"service_account","client_email":"...","private_key":"..."}' ${k?"disabled":""}></textarea>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${k?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="google_sheets_live" data-live-test="1" ${k?"disabled":""}>Uji Koneksi</button>
            <button type="button" class="btn" data-live-sync="google_sheets_live" data-live-test="0" ${k?"disabled":""}>${k?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${u&&u.source_type==="google_sheets_live"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(u.status)}):</strong> ${l(u.message)}</p>`:""}
      </div>
    `:"",w=!n&&a&&r==="local_folder_sync"?`
      <div class="plan-source-subbox">
        <h3>Konfigurasi Folder Sinkronisasi Lokal</h3>
        <p class="subline" style="margin:0 0 8px;">Arahkan ke subfolder relatif di dalam akar izin server (bawaan state/sync_inbox atau env VERIFAT_ALLOWED_SYNC_ROOTS).</p>
        <form id="form-live-local" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-local-folder">Jalur Folder atau Berkas (.csv / .xlsx)</label>
            <input id="inp-local-folder" type="text" placeholder="bu_01_fnb" value="${l(String(m.folder_path??e.entityId))}" ${k?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-local-kind">Jenis Data</label>
            <select id="inp-local-kind" ${k?"disabled":""}>
              <option value="daily_cash" ${P==="daily_cash"?"selected":""}>Kas Harian (Khusus Monitoring Kas Harian; otomatis masuk jika 100% valid)</option>
              <option value="trial_balance" ${P==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Mengisi Laba Rugi, Neraca, Arus Kas, &amp; Konsolidasi via Pratinjau)</option>
            </select>
            <span class="subline" style="margin:2px 0 0;">Pilihan Kas Harian hanya memperbarui Monitoring Kas Harian. Pilih Neraca Saldo Bulanan agar data mengisi 5 laporan keuangan bulanan dan konsolidasi grup melalui antrean persetujuan.</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${k?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="local_folder_sync" data-live-test="1" ${k?"disabled":""}>Uji Jalur</button>
            <button type="button" class="btn" data-live-sync="local_folder_sync" data-live-test="0" ${k?"disabled":""}>${k?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${u&&u.source_type==="local_folder_sync"?`<p class="subline" style="margin-top:8px;"><strong>Status (${l(u.status)}):</strong> ${l(u.message)}</p>`:""}
      </div>
    `:"";return`
    ${n?'<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>':""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${E}
      ${f}
      ${w}
      ${p}
      ${$}
      ${A}
    </div>
  `}function Oi(e,a,t){var g,_,L,F,U,T,K,V,Q,ee,X,O,G,x,q,R,h,j,I,Y,ae;if(a.planLoading&&!a.planData){e.innerHTML=In();return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(g=e.querySelector("#btn-plan-retry"))==null||g.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,(_=e.querySelector("#btn-plan-reload"))==null||_.addEventListener("click",()=>void t.onReload());return}const s=Re(a,"edit"),r=Re(a,"approve"),o=n.is_group,d=a.planMode==="budget",c=n.scenarios.find(C=>C.scenario_key===a.planScenarioKey)??n.scenarios[0],u=n.scenarios.find(C=>C.scenario_key==="base")??c,m=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:xi,S=Array.from({length:12},(C,B)=>{const Z=String(B+1).padStart(2,"0");return`${a.planFiscalYear}-${Z}`}),E=n.versions.find(C=>C.basis_type==="budget"),p=n.versions.find(C=>C.basis_type==="forecast"),v=d?E?`Anggaran Resmi V${E.version_no} (${Fe(E.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:p?`Prakiraan Resmi V${p.version_no} (${Fe(p.scenario_key)})`:"Belum Ada Prakiraan Resmi",$=a.planDockTab==="drivers"?Fi(a,c,s,o):ji(a,s,r,o),A=Li(a),k=A.find(C=>C.key===a.planDraftMethod)??A[0],P=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",f=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",w=d?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",b=d?`Menetapkan skenario ${Fe(c.scenario_key,c.scenario_name)} dengan metode ${k.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${Fe(c.scenario_key,c.scenario_name)} dengan metode ${k.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
    ${a.planError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.planError)}</span></div>`:""}
    ${o?'<div class="feedback-banner is-info">Tampilan Konsolidasi Grup menampilkan agregasi 3 unit bisnis secara baca saja. Pilih salah satu unit bisnis di menu entitas untuk menyunting draf atau menetapkan versi resmi.</div>':""}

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
                    ${m.map(C=>`<option value="${C}" ${C===a.planFiscalYear?"selected":""}>FY ${C}</option>`).join("")}
                  </select>
                </div>`:`<div class="seg-group" role="group" aria-label="Ritme prakiraan">
                  <button type="button" class="seg-btn" data-plan-cadence="monthly" aria-pressed="${a.planCadence==="monthly"}">Bulanan</button>
                  <button type="button" class="seg-btn" data-plan-cadence="quarterly" aria-pressed="${a.planCadence==="quarterly"}">Triwulanan</button>
                </div>
                <div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-cutoff" style="margin:0;">Batas Aktual</label>
                  <select id="sel-plan-cutoff">
                    ${S.map(C=>`<option value="${C}" ${C===a.planCutoffPeriod?"selected":""}>${C}</option>`).join("")}
                  </select>
                </div>`}
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${["base","upside","downside"].map(C=>`<button type="button" class="seg-btn" data-plan-scen="${C}" aria-pressed="${a.planScenarioKey===C}">${l(Ga[C])}</button>`).join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${a.planDockOpen}">
            ${a.planDockOpen?"Tutup Panel":"4 Pendorong & Sumber Data"}
          </button>
          ${!o&&r?`<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${a.planSaving?"disabled":""}>${l(w)}</button>`:""}
        </div>
      </div>
    </div>

    ${Di(a,c,u)}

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
              <span class="badge is-accent" id="badge-plan-method-active">${l(k.label)} (Skor ${k.score})</span>
              <span class="badge">${l(v)}</span>
              ${a.planDirty?'<span class="badge is-warn">Belum tersimpan</span>':""}
            </div>
          </div>

          ${!o&&s&&!(a.planMode==="forecast"&&a.planCadence==="quarterly")?`<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${d?"Metode Anggaran":"Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${A.map(C=>`<option value="${l(C.key)}" ${C.key===k.key?"selected":""}>${l(C.label)} (Skor ${C.score}${C.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${P?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${l(f)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${l(k.summary)}</p>
                </div>`:""}

          ${Mi(a,c,s,o)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${l(Fe(c.scenario_key,c.scenario_name))}</span>
          </div>
          ${Bi(c.months,d)}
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
        <h2 id="plan-commit-title">${l(w)}</h2>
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
            ${a.planSaving?"Menetapkan...":l(w)}
          </button>
        </div>
      </form>
    </div>
  `,e.querySelectorAll("[data-plan-mode]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.planMode;B&&B!==a.planMode&&t.onSelectMode(B)})}),(L=e.querySelector("#sel-plan-year"))==null||L.addEventListener("change",C=>{const B=Number(C.target.value);B&&t.onSelectFiscalYear(B)}),(F=e.querySelector("#sel-plan-cutoff"))==null||F.addEventListener("change",C=>{const B=C.target.value;B&&t.onSelectCutoff(B)}),e.querySelectorAll("[data-plan-cadence]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.planCadence;B&&B!==a.planCadence&&t.onSelectCadence(B)})}),e.querySelectorAll("[data-plan-scen]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.planScen;B&&t.onSelectScenario(B)})}),(U=e.querySelector("#btn-toggle-plan-dock"))==null||U.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(T=e.querySelector("#btn-close-plan-dock"))==null||T.addEventListener("click",()=>{t.onToggleDock(!1)}),(K=e.querySelector("#plan-dock-backdrop"))==null||K.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.dockTab;B&&t.onSelectDockTab(B)})}),e.querySelectorAll("[data-plan-group]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.planGroup;B&&t.onToggleGroup(B)})}),e.querySelectorAll("[data-plan-drv]").forEach(C=>{C.addEventListener("input",()=>{const B=C.dataset.planDrv;B&&(e.querySelectorAll(`[data-plan-drv="${B}"]`).forEach(Z=>{Z!==C&&(Z.value=C.value)}),t.onChangeDriver(B,C.value))})}),e.querySelectorAll("[data-plan-period]").forEach(C=>{C.addEventListener("change",()=>{const B=C.dataset.planPeriod,Z=C.dataset.planField;B&&Z&&t.onChangeCellOverride(B,Z,C.value)})}),(V=e.querySelector("#sel-plan-method"))==null||V.addEventListener("change",C=>{const B=C.target.value;B&&t.onSelectMethod(B)}),(Q=e.querySelector("#btn-apply-plan-method"))==null||Q.addEventListener("click",()=>{var Z,ne;const C=((Z=e.querySelector("#sel-plan-method"))==null?void 0:Z.value)??a.planDraftMethod,B=(ne=a.planDraftMethodConfig)==null?void 0:ne.incremental;t.onAutoFill(C,(B==null?void 0:B.revenue_uplift_pct)??"5.00",(B==null?void 0:B.opex_inflation_pct)??"2.00")}),(ee=e.querySelector("#btn-open-method-params"))==null||ee.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(C=>{C.addEventListener("input",()=>{var ne;const B=C.dataset.zbbAmt;if(!B)return;t.onChangeZbbPackage(B,"monthly_idr",C.value);const Z=e.querySelector("#zbb-total-live");Z&&((ne=a.planDraftMethodConfig)!=null&&ne.zbb_total_monthly_idr)&&(Z.textContent=`${N(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(C=>{C.addEventListener("input",()=>{const B=C.dataset.zbbJust;B&&t.onChangeZbbPackage(B,"justification",C.value)})}),e.querySelectorAll("[data-flex-field]").forEach(C=>{C.addEventListener("input",()=>{const B=C.dataset.flexField;B&&t.onChangeFlexibleConfig(B,C.value)})}),e.querySelectorAll("[data-inc-field]").forEach(C=>{C.addEventListener("input",()=>{const B=C.dataset.incField;B&&t.onChangeIncrementalConfig(B,C.value)})}),(X=e.querySelector("#btn-plan-save"))==null||X.addEventListener("click",()=>void t.onSaveScenario()),(O=e.querySelector("#btn-save-plan-drivers"))==null||O.addEventListener("click",()=>void t.onSaveScenario()),(G=e.querySelector("#btn-open-plan-commit"))==null||G.addEventListener("click",()=>t.onToggleCommitModal(!0)),(x=e.querySelector("#btn-close-plan-commit"))==null||x.addEventListener("click",()=>t.onToggleCommitModal(!1)),(q=e.querySelector("#btn-cancel-plan-commit"))==null||q.addEventListener("click",()=>t.onToggleCommitModal(!1)),(R=e.querySelector("#plan-commit-backdrop"))==null||R.addEventListener("click",()=>t.onToggleCommitModal(!1)),(h=e.querySelector("#form-plan-commit"))==null||h.addEventListener("submit",C=>{var ne;C.preventDefault();const B=((ne=e.querySelector("#inp-commit-note"))==null?void 0:ne.value.trim())??"",Z=d?"budget":"forecast";t.onCommitVersion(Z,B)}),e.querySelectorAll("[data-src-mode]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.srcMode;B&&t.onUpdateSourceMode(B)})}),(j=e.querySelector("#form-live-gsheets"))==null||j.addEventListener("submit",C=>{var oe,Se,ke,xe;C.preventDefault();const B=((oe=e.querySelector("#inp-gsheets-url"))==null?void 0:oe.value.trim())??"",Z=((Se=e.querySelector("#inp-gsheets-range"))==null?void 0:Se.value.trim())||"KasHarian!A1:F500",ne=((ke=e.querySelector("#inp-gsheets-kind"))==null?void 0:ke.value)||"daily_cash",ce=((xe=e.querySelector("#inp-gsheets-sa"))==null?void 0:xe.value.trim())||null;t.onUpdateSourceMode("google_sheets_live",{metadata:{spreadsheet_url:B,sheet_range:Z,data_kind:ne},service_account_json:ce})}),(I=e.querySelector("#form-live-local"))==null||I.addEventListener("submit",C=>{var ne,ce;C.preventDefault();const B=((ne=e.querySelector("#inp-local-folder"))==null?void 0:ne.value.trim())??"",Z=((ce=e.querySelector("#inp-local-kind"))==null?void 0:ce.value)||"daily_cash";t.onUpdateSourceMode("local_folder_sync",{metadata:{folder_path:B,data_kind:Z}})}),e.querySelectorAll("[data-live-sync]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.liveSync,Z=C.dataset.liveTest==="1";B&&t.onTriggerLiveSync&&t.onTriggerLiveSync(B,Z)})}),(Y=e.querySelector("#form-plan-upload"))==null||Y.addEventListener("submit",C=>{var Se,ke;C.preventDefault();const B=e.querySelector("#inp-upload-file"),Z=((Se=e.querySelector("#inp-upload-format"))==null?void 0:Se.value)??"auto",ne=(ke=B==null?void 0:B.files)==null?void 0:ke[0];if(!ne){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,Z,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const ce=/\.xlsx?$/i.test(ne.name),oe=new FileReader;oe.onload=()=>{if(ce){const xe=String(oe.result??""),Be=xe.includes(",")?xe.split(",")[1]:xe;t.onUploadPreview(ne.name,Z,a.planCutoffPeriod,null,Be)}else t.onUploadPreview(ne.name,Z,a.planCutoffPeriod,String(oe.result??""),null)},ce?oe.readAsDataURL(ne):oe.readAsText(ne)}),(ae=e.querySelector("#btn-commit-upload"))==null||ae.addEventListener("click",C=>{const B=C.currentTarget.dataset.batchId;B&&t.onCommitUpload(B)}),e.querySelectorAll("[data-erp-check]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.erpCheck;B&&t.onSyncErp(B)})}),e.querySelectorAll("[data-erp-sandbox]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.erpSandbox;B&&t.onConnectErpSandbox&&t.onConnectErpSandbox(B)})}),e.querySelectorAll("[data-erp-disconnect]").forEach(C=>{C.addEventListener("click",()=>{const B=C.dataset.erpDisconnect;B&&t.onDisconnectErpOAuth&&t.onDisconnectErpOAuth(B)})}),Xa(e)}const Ui=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Pajak",label:"5. Laporan Pajak"},{key:"Proyeksi_Kas",label:"6. Proyeksi Kas"}],bt={Tinggi:0,Sedang:1,Pantau:2},Ki={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function pe(e,a){return e.sections.find(t=>t.key===a)}function re(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function Pe(e,a){for(const t of a){const n=re(e,t);if(n)return n}}function Za(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function da(e){const a=M(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function Sa(e,a){var n,s,r,o,d,c,u;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(m=>m.kind==="total"||m.kind==="delta"))return a.profit_flow;const t=pe(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((s=re(t,"GRP-4100"))==null?void 0:s.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:da((r=re(t,"GRP-5100"))==null?void 0:r.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:da((o=re(t,"GRP-5900"))==null?void 0:o.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:da((d=re(t,"GRP-6100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:da((c=re(t,"GRP-7100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((u=re(t,"GRP-NI"))==null?void 0:u.value)??null,kind:"total"}]}function Qe(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function Ba(e){var s;if(!e)return null;const a=M(e.bva_pct);if(a!==null)return a;const t=M(Qe(e)),n=M((s=e.fof_series)==null?void 0:s[0]);if(t!==null&&n!==null){const r=t-n;if(Math.abs(r)>.01)return n/Math.abs(r)*100}return null}function fe(e,a,t,n="IDR",s){const r=s&&"overrideVal"in s?s.overrideVal:(t==null?void 0:t.value)??null,o=(t==null?void 0:t.unit)??n,d=s&&"overridePct"in s?s.overridePct:(t==null?void 0:t.bva_pct)??null,c=(t==null?void 0:t.bva_pct_unit)??(o==="%"?"pp":"%"),u=Me(t),m=de(d,!0,u),S=(s==null?void 0:s.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:s==null?void 0:s.shortTitle,valueText:le(r,o),badgeText:s==null?void 0:s.badgeText,badgeClass:s==null?void 0:s.badgeClass,footHtml:`${l(S)} <span class="${m}">${l(ie(d,!0,c))}</span>`}}function qi(e,a){return`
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
  `}function Ni(e,a,t){var c,u,m,S,E;const n=(p,v)=>{p.some($=>$.key===v.key)||p.push(v)};if(e==="Ringkasan"){const p=pe(a,"Laba_Rugi"),v=pe(a,"Arus_Kas"),$=pe(a,"Neraca"),A=pe(a,"Pajak"),k=(c=a.comparison)==null?void 0:c.neraca_3p,P=Pe(p,["GRP-NM","GRP-NPM"]),f=P!=null&&P.value&&P.value!=="n.a."?`Margin ${ie(P.value)}`:void 0,w=[];n(w,fe("GRP-4100","Pendapatan Usaha",re(p,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(w,fe("GRP-NI","Laba Bersih",re(p,"GRP-NI"),"IDR",{badgeText:f,badgeClass:"is-ok"})),n(w,fe("CF-END","Kas Akhir",re(v,"CF-END"),"IDR",{badgeText:"Likuid"})),n(w,fe("BS-TA","Total Aset",re($,"BS-TA"),"IDR",{badgeText:"Neraca"}));const b=[["GRP-GP","Laba Kotor",re(p,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",re(p,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",re(p,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",P,"%"],["CF-CFO","Arus Kas Operasi (CFO)",re(v,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",Pe($,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",Pe($,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",re(A,"TX-TTC"),"IDR"]];for(const[g,_,L,F]of b)if(L)n(w,fe(g,_,L,F));else if(k&&(g==="BS-TL"||g==="BS-TE")){const U=g==="BS-TL"?"GRP-2000":"GRP-3000",T=k.rows[U];T&&T.length>0&&n(w,fe(g,_,void 0,"IDR",{overrideVal:T[T.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:w}}if(e==="Laba_Rugi"){const p=pe(a,"Laba_Rugi"),v=Pe(p,["GRP-NM","GRP-NPM"]),$=(v==null?void 0:v.key)??"GRP-NM",A=[];for(const k of(p==null?void 0:p.rows)??[]){const P=k.key==="GRP-4100",f=k.key==="GRP-4100"?"Pendapatan Usaha":k.key==="GRP-EBIT"?"Laba Usaha (EBIT)":k.key==="GRP-NI"?"Laba Bersih":k.key==="GRP-NM"||k.key==="GRP-NPM"?"Margin Laba Bersih":k.label;n(A,fe(k.key,f,k,k.unit,{badgeText:P?"Utama":void 0,badgeClass:P?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",$],catalog:A}}if(e==="Arus_Kas"){const p=pe(a,"Arus_Kas"),v=[];for(const $ of(p==null?void 0:p.rows)??[]){const A=$.key==="CF-CFO"?"Arus Kas Operasi (CFO)":$.key==="CF-CFI"?"Arus Kas Investasi (CFI)":$.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":$.key==="CF-END"?"Saldo Kas Akhir":$.label;n(v,fe($.key,A,$,$.unit,{badgeText:$.key==="CF-CFO"?"Operasi":void 0,badgeClass:$.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:v}}if(e==="Neraca"){const p=pe(a,"Neraca"),v=(u=a.comparison)==null?void 0:u.neraca_3p,$=M((m=re(p,"BS-TA"))==null?void 0:m.value),A=M((S=re(p,"BS-TLE"))==null?void 0:S.value),k=$!==null&&A!==null?$-A:null,P=k!==null&&Math.abs(k)<.01,f=k!==null&&$!==null&&Math.abs($)>.01?k/Math.abs($)*100:null,w=[];n(w,fe("BS-TA","Total Aset",re(p,"BS-TA"),"IDR",{badgeText:P?"Seimbang":"Perlu Cek",badgeClass:P?"is-ok":"is-warn"})),n(w,fe("BS-TLE","Total Liabilitas dan Ekuitas",re(p,"BS-TLE"),"IDR"));const b=Pe(p,["BS-TE","GRP-3000"]);let g="";if(b)g=b.key,n(w,fe(b.key,"Total Ekuitas",b,b.unit));else if((E=v==null?void 0:v.rows["GRP-3000"])!=null&&E.length){g="GRP-3000";const L=v.rows["GRP-3000"];n(w,fe("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:L[L.length-1],overridePct:null}))}n(w,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:N(k),badgeText:P?"Cocok":"Selisih",badgeClass:P?"is-ok":"is-warn",footHtml:`${l(ie(f))} dari total aset`});for(const L of(p==null?void 0:p.rows)??[]){const F=ta(L.key,p,v==null?void 0:v.row_labels);n(w,fe(L.key,F,L,L.unit))}if(v)for(const[L,F]of Object.entries(v.rows)){if(L==="GRP-1000"||L==="GRP-2300"||L==="BS-TA"||L==="BS-TLE"||L==="GRP-1110"&&w.some(ee=>ee.key==="BS-CASH"))continue;const U=ta(L,p,v.row_labels),T=F.length>0?F[F.length-1]:null,K=F.length>1?M(F[F.length-2]):null,V=M(T),Q=V!==null&&K!==null&&Math.abs(K)>.01?(V-K)/Math.abs(K)*100:null;n(w,fe(L,U,void 0,"IDR",{overrideVal:T,overridePct:Q,pctPrefix:"Periode"}))}return{defaultKeys:g?["BS-TA","BS-TLE",g,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:w}}if(e==="Proyeksi_Kas"){const p=pe(a,"Proyeksi_Kas"),v=Pe(p,["CP-END","CP-CLOSE"])??(p==null?void 0:p.rows.find(L=>/akhir|close|end/i.test(L.key)||/akhir/i.test(L.label))),$=Pe(p,["CP-FLR","CP-FLOOR"])??(p==null?void 0:p.rows.find(L=>/floor|flr|lantai|aman/i.test(L.key)||/lantai|batas aman/i.test(L.label))),A=Pe(p,["CP-BUF"])??(p==null?void 0:p.rows.find(L=>/buf|penyangga|selisih/i.test(L.key)||/penyangga|selisih/i.test(L.label))),k=Qe(v),P=Qe($),f=Qe(A),w=M(f)!==null&&M(P)!==null&&(M(P)??0)>0?(M(f)??0)/(M(P)??1)*100:null,b=(M(f)??0)>=0,g=[],_=[];v&&(_.push(v.key),n(g,fe(v.key,"Proyeksi Kas Akhir (Bulan +1)",v,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:b?"Aman":"Waspada",badgeClass:b?"is-ok":"is-warn",overrideVal:k,overridePct:Ba(v),pctPrefix:"FoF"}))),$&&(_.push($.key),n(g,fe($.key,"Batas Aman Kas 14 Hari",$,"IDR",{overrideVal:P,overridePct:Ba($),pctPrefix:"FoF"}))),A&&(_.push(A.key),n(g,fe(A.key,"Selisih dari Batas Aman",A,"IDR",{overrideVal:f,overridePct:w,pctPrefix:b?"Di atas batas aman":"Di bawah batas aman"})));for(const L of(p==null?void 0:p.rows)??[]){const F=L.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(g,fe(L.key,F,L,L.unit,{overrideVal:Qe(L),overridePct:Ba(L),pctPrefix:"FoF"})),_.length<4&&!_.includes(L.key)&&_.push(L.key)}return{defaultKeys:_,catalog:g}}const s=pe(a,"Pajak"),r=[],o=[],d=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const p of(s==null?void 0:s.rows)??[]){const v=p.key==="TX-TTC"?"Total Kontribusi Pajak":p.key==="TX-PPH"?"Estimasi PPh Badan":p.key==="TX-PPN-NET"?"PPN Neto":p.label;n(r,fe(p.key,v,p,p.unit,{badgeText:p.key==="TX-TTC"?"Estimasi Internal":p.filing_status??void 0}))}for(const p of d)r.some(v=>v.key===p)&&o.push(p);for(const p of r)o.length<4&&!o.includes(p.key)&&o.push(p.key);return{defaultKeys:o,catalog:r}}function tn(e,a,t,n){const{defaultKeys:s,catalog:r}=Ni(a,t,n),o=Math.min(4,r.length),d=Va(e.kpiSlots,a,r,s,o),c=new Map(r.map(m=>[m.key,m])),u=d.map(m=>c.get(m)).filter(m=>!!m);return{catalog:r,defaultKeys:s,activeKeys:d,items:u}}function Hi(e){const a=e.row_type??e.kind??"unit";return{row_key:e.row_key??e.key??e.entity_id??e.label,label:e.label,row_type:a,revenue_idr:e.revenue_idr!==void 0?e.revenue_idr:e.revenue??null,revenue_share_pct:e.revenue_share_pct??null,net_income_idr:e.net_income_idr!==void 0?e.net_income_idr:e.net_income??null,net_margin_pct:e.net_margin_pct??null,ending_cash_idr:e.ending_cash_idr!==void 0?e.ending_cash_idr:e.ending_cash??null}}function nn(e){var p,v,$,A,k;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix.map(Hi);const a=pe(e,"Ringkasan_Grup"),t=pe(e,"Laba_Rugi"),n=pe(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const s=new Map;let r=null;for(const P of a.rows){const f=M(P.value);if(/eliminasi/i.test(P.key)||/eliminasi/i.test(P.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(P.key)||/pendapatan/i.test(P.label))&&(r=f!==null?-Math.abs(f):null);continue}if(/consolidated|konsolidasi|total/i.test(P.key))continue;const b=((p=P.label.split(/\s*[-:|]\s*/)[0])==null?void 0:p.trim())||P.label,g=s.get(b)??{label:b,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(P.key)||/pendapatan/i.test(P.label)?g.rev=f:/laba|net|ni/i.test(P.key)||/laba bersih/i.test(P.label)?g.ni=f:(/kas|cash/i.test(P.key)||/kas akhir/i.test(P.label))&&(g.cash=f),s.set(b,g)}const o=Array.from(s.values());if(o.length===0)return[];const d=o.reduce((P,f)=>P+(f.rev??0),0),c=M((v=re(t,"GRP-4100"))==null?void 0:v.value)??M(($=re(a,"consolidated_revenue"))==null?void 0:$.value)??d+(r??0),u=M((A=re(t,"GRP-NI"))==null?void 0:A.value)??o.reduce((P,f)=>P+(f.ni??0),0),m=M((k=re(n,"CF-END"))==null?void 0:k.value)??o.reduce((P,f)=>P+(f.cash??0),0),S=d>0?d:c>0?c:null,E=o.map((P,f)=>({row_key:`unit_${f+1}`,label:P.label,row_type:"unit",revenue_idr:P.rev!==null?P.rev.toFixed(2):null,revenue_share_pct:P.rev!==null&&S?(P.rev/S*100).toFixed(2):null,net_income_idr:P.ni!==null?P.ni.toFixed(2):null,net_margin_pct:P.ni!==null&&P.rev&&Math.abs(P.rev)>.01?(P.ni/P.rev*100).toFixed(2):null,ending_cash_idr:P.cash!==null?P.cash.toFixed(2):null}));return E.push({row_key:"eliminations",label:"Eliminasi Antarunit",row_type:"elimination",revenue_idr:r!==null?r.toFixed(2):"0.00",revenue_share_pct:null,net_income_idr:"0.00",net_margin_pct:null,ending_cash_idr:"0.00"}),E.push({row_key:"total_consolidated",label:"Total Konsolidasi",row_type:"total",revenue_idr:c.toFixed(2),revenue_share_pct:"100.00",net_income_idr:u.toFixed(2),net_margin_pct:Math.abs(c)>.01?(u/c*100).toFixed(2):null,ending_cash_idr:m.toFixed(2)}),E}function sn(e,a=!1,t=!0){const n=a?'class="print-table"':"",s=t?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",r=t?"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.":"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh cabang di bawah unit ini.",o=t?"Konsolidasi Grup":"Sub-Konsolidasi Unit",d=t?"Matriks Kontribusi Unit dan Eliminasi":"Matriks Kontribusi Cabang Unit Bisnis",c=t?"Unit / Pos":"Cabang / Pos",u=e.map(S=>{const E=S.row_type==="total"?"is-total":"",p=S.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(ie(S.revenue_share_pct))}</td>`,v=S.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(ie(S.net_margin_pct))}</td>`;return`
        <tr class="${E}">
          <th scope="row" class="${a?"":"sticky-col"}">${l(S.label)}</th>
          <td class="num">${l(N(S.revenue_idr))}</td>
          ${p}
          <td class="num">${l(N(S.net_income_idr))}</td>
          ${v}
          <td class="num">${l(N(S.ending_cash_idr))}</td>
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
          <p class="subline">${l(r)}</p>
        </div>
        <span class="badge">${l(o)}</span>
      </div>
      <div class="table-scroll">${m}</div>
    </article>
  `}function Ie(e,a,t){const n=Za(e,t),s=new Map(((a==null?void 0:a.rows)??[]).map(r=>[r.key,r]));return n.length===0?`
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
        ${n.map(r=>{const o=s.get(r.evidence),d=o?`${o.label}: ${le(o.value,o.unit)}`:r.evidence||"Rujukan belum dipilih";return`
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
  `}function ln(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Pajak","Proyeksi_Kas"],n=[];for(const s of t){const r=pe(a,s),o=new Map(((r==null?void 0:r.rows)??[]).map(d=>[d.key,d]));for(const d of Za(e,s)){const c=o.get(d.evidence),u=c?`${c.label}: ${le(c.value,c.unit)}`:d.evidence||"Rujukan belum dipilih";n.push({sectionKey:s,item:d,evidenceText:u})}}return n.sort((s,r)=>(bt[s.item.priority]??9)-(bt[r.item.priority]??9)),n.slice(0,3)}function gt(e,a,t){const n=ln(e,a),s=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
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
                  <span class="badge">${l(Ki[r])}</span>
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
  `}function Ye(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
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
            ${e.rows.map(s=>{var d;const r=((d=s.fof_series)==null?void 0:d[0])??null,o=de(r,!0,Me(s));return`
                  <tr>
                    <th scope="row" class="sticky-col">${l(s.label)}</th>
                    ${n.map((c,u)=>{var m;return`<td class="num">${l(le(((m=s.series)==null?void 0:m[u])??null,s.unit))}</td>`}).join("")}
                    <td class="num ${o}">${l(le(r,s.unit,!0))}</td>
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
          ${e.rows.map(n=>{const s=Me(n),r=de(n.delta,!0,s),o=de(n.bva_pct,!0,s),d=de(n.yoy_pct,!0,s),c=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
                <tr>
                  <th scope="row" class="sticky-col">${l(n.label)}</th>
                  <td class="num">${l(le(n.value,n.unit))}</td>
                  ${t?"":`<td class="num">${l(le(n.budget??null,n.unit))}</td>
                         <td class="num ${r}">${l(le(n.delta??null,n.unit,!0))}</td>
                         <td class="num ${o}">${l(le(n.bva_pct??null,c,!0))}</td>
                         <td class="num ${d}">${l(le(n.yoy_pct??null,c,!0))}</td>`}
                  ${a?`<td>${n.filing_status?`<span class="badge">${l(n.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:""}
                </tr>
              `}).join("")}
        </tbody>
      </table>
    </div>
  `}const Gi=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],zi=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],Wi=new Set(["CF-CFO","CF-NET","CF-END"]),Vi=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function Yi(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=Gi[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function Ji(e){const a=M(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function Xi(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function Da(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const s=(n=a.comparison)==null?void 0:n.neraca_3p;if(s&&s.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${s.labels.map(r=>`<th class="num">${l(r)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(s.rows).map(([r,o])=>`<tr class="${r==="GRP-1000"||r==="GRP-2000"||r==="GRP-3000"||r==="GRP-2300"||r==="BS-TA"||r==="BS-TLE"?"is-total":""}"><th>${l(ta(r,e,s.row_labels))}</th>${o.map(d=>`<td class="num ${d===null?"val-na":""}">${l(N(d))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const s=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${s.map(r=>`<th class="num">${l(Yi(r))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(r=>{const o=Xi(r),d=Vi.has(r.key)?"is-total":"",c=s.map((u,m)=>{var E;const S=((E=r.series)==null?void 0:E[m])??null;if(r.unit==="IDR"){const p=Ji(S);return`<td class="num ${S===null?"val-na":""}">${l(p)}</td>`}return`<td class="num ${S===null?"val-na":""}">${l(le(S,r.unit))}</td>`}).join("");return`<tr class="${d}"><td>${l(o)}</td>${c}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const s=new Map(e.rows.map(d=>[d.key,d])),r=zi.map(d=>s.get(d)).filter(d=>!!d);return`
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
          ${(r.length>0?r:e.rows).map(d=>{const c=d.bva_pct_unit??(d.unit==="%"?"pp":"%"),u=de(d.bva_pct??null,!0,Me(d));return`<tr class="${Wi.has(d.key)?"is-total":""}"><td>${l(d.label)}</td><td class="num">${l(le(d.value,d.unit))}</td><td class="num">${l(le(d.budget??null,d.unit))}</td><td class="num ${u}">${l(ie(d.bva_pct??null,!0,c))}</td></tr>`}).join("")}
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
        ${e.rows.map(s=>{const r=s.bva_pct_unit??(s.unit==="%"?"pp":"%"),o=de(s.bva_pct??null,!0,Me(s));return`<tr><td>${l(s.label)}</td><td class="num">${l(le(s.value,s.unit))}</td><td class="num">${l(le(s.budget??null,s.unit))}</td><td class="num ${o}">${l(ie(s.bva_pct??null,!0,r))}</td>${t?`<td>${s.filing_status?l(s.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function Zi(e,a,t,n,s="all"){var E;const r=Ke(e),o=a.period_progress,d=n?`Laporan Resmi Direksi (Versi ${n.version})`:o!=null&&o.is_open?`Pratinjau Sementara (${o.mode} s.d. ${me(o.as_of)})`:`Pratinjau Laporan Resmi (Revisi ${((E=e.workspace)==null?void 0:E.revision)??0})`,c=`${(r==null?void 0:r.entity_name)??e.entityId} | ${$a(e.period,e.cycle)} | Siklus ${ha(e.cycle)}`,u=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Pajak",title:"5. Laporan Pajak",key:"Pajak"},{chapter:"Proyeksi_Kas",title:"6. Proyeksi Kas",key:"Proyeksi_Kas"}],m=!!(r!=null&&r.is_group);return(s==="chapter"?u.filter(p=>p.chapter===e.repChapter):u).map(p=>{var g,_,L;const v=tn(e,p.chapter,a,m),$=v.items.length>0?qi(v.items[0],v.items.slice(1)):"";if(p.key==="Ringkasan"){const F=!!(a.has_children&&!m),U=ln(t,a),T=m||F?nn(a):[],K=m?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",V=Sa(a,n),Q=(g=a.comparison)==null?void 0:g.trend_series,ee=m||F?T.length>0?`<h3 class="print-section-title">${l(K)}</h3>${sn(T,!0,m)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${wa(V,e.repWaterfallIdx,!0)}
              </div>
              ${Q?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(Q.title_suffix)})</h3>${ze(Q,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${m?"is-compact-chapter":""}" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(p.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${$}
              ${ee}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${m?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${U.length?`<ul>${U.map(X=>`<li><strong>${l(X.item.topic)}:</strong> ${l(X.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${U.length?`<ul>${U.map(X=>`<li><strong>${l(X.item.pic_target)}:</strong> ${l(X.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const A=pe(a,p.key),k=Za(t,p.key);let P="";if(p.key==="Laba_Rugi"){const F=Sa(a,n),U=(_=a.comparison)==null?void 0:_.trend_series;P=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${wa(F,e.repWaterfallIdx,!0)}
            </div>
            ${U?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(U.title_suffix)})</h3>${ze(U,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(p.key==="Arus_Kas"){const F=(L=a.comparison)==null?void 0:L.trend_series;F&&(P=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${l(F.title_suffix)})</h3>${ze(F,e.repTrendIdx,"cfo",!0)}</div>`)}else if(p.key==="Proyeksi_Kas"){const F=(A==null?void 0:A.period_ids)??[],U=Pe(A,["CP-END","CP-CLOSE"]),T=Pe(A,["CP-FLR","CP-FLOOR"]);P=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${Xt(F,(U==null?void 0:U.series)??[],(T==null?void 0:T.series)??[],!0)}</div>`}const f=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${k.length?`<ul>${k.map(F=>`<li><strong>${l(F.topic)}:</strong> ${l(F.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${k.length?`<ul>${k.map(F=>`<li><strong>${l(F.pic_target)}:</strong> ${l(F.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(p.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(p.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${$}
              <div class="print-projection-body">
                <div class="print-projection-table">${Da(A,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${P}</div>
                  <div class="print-projection-findings">${f}</div>
                </div>
              </div>
            </div>
          </section>
        `;const w=P.trim().length>0,b=p.key==="Neraca"||p.key==="Pajak";return w?`
          <section class="print-chapter" data-print-chapter="${p.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(p.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(d)}</div>
              </div>
              ${$}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${Da(A,a)}
                  ${f}
                </div>
                <div class="print-col-side">
                  ${P}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${b?"is-compact-chapter":""}" data-print-chapter="${p.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${l(p.title)}</h2><div class="print-meta">${l(c)}</div></div>
              <div class="print-meta">${l(d)}</div>
            </div>
            ${$}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${Da(A,a)}</div>
              <div class="print-col-side">${f}</div>
            </div>
          </div>
        </section>
      `}).join("")}function Qi(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const s=e.repSelectedPubId?e.repPublication:null;if(!(s?s.pdf:e.pdfPref))return t.innerHTML="",!1;const o=s?s.report:n.report,d=s?s.draft:e.draft;return t.innerHTML=Zi(e,o,d,s,a),!0}function es(e,a,t){var F,U,T,K,V,Q,ee,X,O,G,x,q,R;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML=Bn();return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const s=a.repSelectedPubId?a.repPublication:null,r=s?s.report:n.report,o=s?s.draft:a.draft,d=Ke(a),c=!!(d!=null&&d.is_group),u=!!(r.has_children&&!c),m=r.reporting_scope==="pnl_cash_only",S=Re(a,"publish"),E=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(h=>h.revision===n.revision&&h.pdf===a.pdfPref&&h.ready))??null,p=s?void 0:r.period_progress,v=!!(p!=null&&p.is_open),$=(F=n.report.period_progress)!=null&&F.publish_blocked?n.report.period_progress.message||"Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.":n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":E?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",A=s?s.pdf:a.pdfPref,k=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(h=>`<button type="button" class="seg-btn" data-pub-id="${l(h.id)}" aria-pressed="${a.repSelectedPubId===h.id}">Versi ${h.version}${h.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),P=Ui.map(h=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${h.key}" aria-selected="${a.repChapter===h.key}">${l(h.label)}</button>`).join(""),f=s!=null&&s.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${s.version} diterbitkan pada ${l(me(s.verified_at))}.</div>`:"",w=v&&p?(()=>{const h=Math.min(100,Math.max(0,Math.round((Number(p.progress_ratio)||0)*100)));return`
            <div class="open-period-banner" id="reporting-open-period-banner" role="status">
              <div class="open-period-banner-main">
                <div class="open-period-banner-title">
                  <span class="badge is-warn">Pratinjau Sementara (${l(p.mode)})</span>
                  <span>Laporan Berjalan s.d. ${l(me(p.as_of))}</span>
                </div>
                <p class="open-period-banner-sub">${l(p.message||"Periode berjalan belum tutup buku. Penerbitan versi resmi dikunci hingga akhir periode.")}</p>
              </div>
              <div class="open-period-progress" aria-label="Progres hari periode berjalan">
                <div class="open-period-progress-meta">
                  <span>${l(p.mode)} Berjalan</span>
                  <span>${p.elapsed_days}/${p.total_days} hari (${h}%)</span>
                </div>
                <div class="open-period-bar">
                  <div class="open-period-bar-fill" style="width:${h}%;"></div>
                </div>
              </div>
            </div>
          `})():"",b=A?"":`<div class="feedback-banner is-warn">
        ${s&&!s.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let g="",_=null;if(a.repPubLoading)g=Rn();else if(a.repPubError)g=`<div class="state-box" role="alert"><p>${l(a.repPubError)}</p></div>`;else{const h=tn(a,a.repChapter,r,c);_={scopeKey:a.repChapter,catalog:h.catalog,defaultKeys:h.defaultKeys,activeKeys:h.activeKeys};const j=Tt(a.repChapter,h.catalog,h.activeKeys);if(a.repChapter==="Ringkasan")if(c||u){const I=nn(r);g=`
          ${j}
          ${I.length>0?sn(I,!1,c):""}
          ${gt(o,r,c)}
        `}else{const I=Sa(r,s),Y=(U=r.comparison)==null?void 0:U.trend_series;g=`
          ${j}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${wa(I,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${l((Y==null?void 0:Y.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${ze(Y,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${gt(o,r,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const I=pe(r,"Laba_Rugi"),Y=Sa(r,s),ae=(T=r.comparison)==null?void 0:T.trend_series;g=`
        ${j}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${wa(Y,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${l((ae==null?void 0:ae.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${ze(ae,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${Ye(I)}
        </article>

        ${Ie(o,I,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const I=pe(r,"Arus_Kas"),Y=(K=r.comparison)==null?void 0:K.trend_series;g=`
        ${j}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${l((Y==null?void 0:Y.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${ze(Y,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${Ye(I)}
        </article>

        ${Ie(o,I,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const I=pe(r,"Neraca"),Y=(V=r.comparison)==null?void 0:V.neraca_3p,ae=!!(Y&&Y.labels.length>0),C=ae&&a.repNeracaView==="posisi",B=C&&Y?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${Y.labels.map(Z=>`<th scope="col" class="num">${l(Z)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(Y.rows).map(([Z,ne])=>`
                      <tr class="${Z==="GRP-1000"||Z==="GRP-2000"||Z==="GRP-3000"||Z==="GRP-2300"||Z==="BS-TA"||Z==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${l(ta(Z,I,Y.row_labels))}</th>
                        ${ne.map(ce=>`<td class="num ${ce===null?"val-na":""}">${l(N(ce))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:Ye(I);g=m?`
          ${j}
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
          ${Ie(o,I,"Neraca")}
        `:`
        ${j}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${C?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${ae?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${B}
        </article>

        ${Ie(o,I,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const I=pe(r,"Proyeksi_Kas"),Y=(I==null?void 0:I.period_ids)??[],ae=Pe(I,["CP-END","CP-CLOSE"])??(I==null?void 0:I.rows.find(B=>/akhir|close|end/i.test(B.key)||/akhir/i.test(B.label))),C=Pe(I,["CP-FLR","CP-FLOOR"])??(I==null?void 0:I.rows.find(B=>/floor|flr|lantai|aman/i.test(B.key)||/lantai|batas aman/i.test(B.label)));g=`
        ${j}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${Xt(Y,(ae==null?void 0:ae.series)??[],(C==null?void 0:C.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${Ye(I)}
        </article>

        ${Ie(o,I,"Proyeksi_Kas")}
      `}else{const I=pe(r,"Pajak"),Y=((I==null?void 0:I.rows)??[]).filter(ae=>ae.key.startsWith("PAID-"));g=m?`
          ${j}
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
          ${Ie(o,I,"Pajak")}
        `:`
        ${j}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${Ye(I)}
          ${Y.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${Y.length} jenis pajak).</p>`:""}
        </article>

        ${Ie(o,I,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${k}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${S?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${$?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${A?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${A?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${A?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${A?"":"disabled"}>Cetak Paket 6 Bab</button>
          ${s?'<button type="button" class="btn no-print" id="btn-export-xlsx">Unduh Excel (.xlsx)</button>':""}
          ${S&&s?'<button type="button" class="btn no-print" id="btn-rep-wa-toggle">Ringkasan WA</button>':""}
        </div>
      </div>
      ${S&&$?`<p class="subline" style="margin-top:8px;">${l($)}</p>`:""}
      ${S&&s&&a.repWaPanelOpen?`<div class="no-print" id="panel-rep-wa" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:10px;">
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

    ${w}
    ${m?`<div class="feedback-banner is-info" id="reporting-branch-scope-banner" role="status"><strong>Cakupan Cabang: Laba Rugi dan Kas.</strong> Neraca dan estimasi Pajak dikonsolidasikan pada ${l(r.parent_entity_name||"Unit Induk")}.</div>`:""}
    ${f}
    ${b}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${P}
      </div>
    </nav>

    ${g}
    ${Ht(a)}
  `,_&&Ct({root:e,scopeKey:_.scopeKey,catalog:_.catalog,defaultKeys:_.defaultKeys,activeKeys:_.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(h=>{h.addEventListener("click",()=>{const j=h.dataset.pubId||null;t.onSelectPublication(j)})}),e.querySelectorAll("[data-rep-ch]").forEach(h=>{h.addEventListener("click",()=>{const j=h.dataset.repCh;j&&t.onSelectChapter(j)})}),e.querySelectorAll("[data-neraca-view]").forEach(h=>{h.addEventListener("click",()=>{const j=h.dataset.neracaView;j&&t.onSelectNeracaView(j)})}),e.querySelectorAll("[data-print-orient]").forEach(h=>{h.addEventListener("click",()=>{const j=h.dataset.printOrient;j&&A&&t.onSelectPrintOrientation(j)})});const L=e.querySelector('[data-rep-ch][aria-selected="true"]');L&&typeof L.scrollIntoView=="function"&&L.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(h=>{h.addEventListener("click",()=>{t.onSelectTrendIdx(Number(h.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(h=>{h.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(h.dataset.wfIdx??0))})}),(Q=e.querySelector("#btn-publish-report"))==null||Q.addEventListener("click",()=>{E&&t.onPublish(E.id)}),(ee=e.querySelector("#btn-print-chapter"))==null||ee.addEventListener("click",()=>{A&&t.onTriggerPrint("chapter")}),(X=e.querySelector("#btn-print-all"))==null||X.addEventListener("click",()=>{A&&t.onTriggerPrint("all")}),(O=e.querySelector("#btn-rep-wa-toggle"))==null||O.addEventListener("click",()=>{var h;(h=t.onToggleWaPanel)==null||h.call(t)}),(G=e.querySelector("#chk-rep-wa-approved"))==null||G.addEventListener("change",h=>{var j;(j=t.onToggleWaApproved)==null||j.call(t,h.currentTarget.checked)}),(x=e.querySelector("#btn-rep-wa-preview"))==null||x.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!0)}),(q=e.querySelector("#btn-rep-wa-send"))==null||q.addEventListener("click",()=>{s&&t.onNotifyWa&&t.onNotifyWa(s.id,!1)}),(R=e.querySelector("#btn-export-xlsx"))==null||R.addEventListener("click",()=>{s&&t.onDownloadXlsx&&t.onDownloadXlsx(s.id,s.version)}),Aa(e,t.onOpenDrilldown,t.onCloseDrilldown),Xa(e)}const Ea=document.getElementById("app"),i=Rt();let ca=0,ua=0,pa=0,He=0,ma=0,ba=0,ga=0,We=null,Ee=null;function D(e,a){i.feedback={tone:e,text:a}}function Wa(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function rn(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function as(e){const a=document.getElementById("print-report");if(!a)return;rn();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const s=e==="landscape"?193:280,r=s*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(o=>{const d=o.querySelector(".print-chapter-fit");if(!d)return;const c=Math.max(d.scrollHeight,d.getBoundingClientRect().height);if(c>r&&c>0){const u=Math.max(.48,Math.min(1,(r-2)/c));d.style.transform=`scale(${u.toFixed(4)})`,d.style.transformOrigin="top left",d.style.width=`${(100/u).toFixed(3)}%`,o.style.height=`${s}mm`,o.style.overflow="hidden",o.dataset.printScale=u.toFixed(4)}else o.style.maxHeight=`${s}mm`,o.style.overflow="hidden",o.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function ft(e,a){a?i.kpiSlots[e]=a:delete i.kpiSlots[e],$n(i.kpiSlots)}function on(){Xe(null),$e();const e=i.demoStatus,a=i.onboardingStatus;Object.assign(i,Rt()),i.demoStatus=e,i.onboardingStatus=a,We=null;const t=document.getElementById("print-report");t&&(t.innerHTML="")}function J(e){return e instanceof Oe&&e.status===401?(on(),D("error",e.detail),y(),!0):!1}function fa(){const e=Ke(i);if(!e)return;const a=Bt();a.includes(i.cycle)||(i.cycle=a[0]),e.periods.length>0&&(i.period=Pt(i.period,i.cycle,e.periods))}async function Le(){var a;if(!i.session||!i.companyId||!i.entityId)return;const e=++ca;i.monLoading=!0,i.monError=null,y();try{const[t,n,s,r,o]=await Promise.all([H.getMonitoringOverview(i.companyId,i.entityId,{start_date:i.monStartDate,end_date:i.monEndDate}),H.getMonitoringPayables(i.companyId,i.entityId,{status:i.monStatusFilter,search:i.monSearch||void 0}),H.getMonitoringInvoiceDrafts(i.companyId,i.entityId,"all").catch(()=>null),H.getMonitoringAr(i.companyId,i.entityId).catch(()=>null),H.getBankRecon(i.companyId,i.entityId).catch(()=>null)]);if(e!==ca)return;i.monOverview=t,i.monPayables=n,i.monInvoiceDrafts=s,i.monArAging=r,i.monBankRecon=o;const d=i.monChartMode==="monthly"?((a=t.monthly_series)==null?void 0:a.length)??0:i.monChartMode==="daily"?t.daily_series.length:t.weekly_series.length;i.monChartIdx=Math.max(0,d-1),n.invoices.length>0&&!n.invoices.some(c=>c.invoice_id===i.monSelectedInvoiceId)&&(i.monSelectedInvoiceId=n.invoices[0].invoice_id)}catch(t){if(e!==ca||J(t))return;i.monError=t instanceof Error?t.message:"Gagal memuat data pemantauan kas."}finally{e===ca&&(i.monLoading=!1,y())}}const ts=24,we=new Map;function na(){return`${i.companyId}::${i.entityId}::${i.cycle}::${i.period}`}function $e(){we.clear()}function vt(e,a){for(we.has(e)&&we.delete(e),we.set(e,a);we.size>ts;){const t=we.keys().next().value;if(t===void 0)break;we.delete(t)}}function yt(e,a){var r,o,d;i.closeChecklist=a,i.workspace=e,i.draft=Sn(e.draft),i.draftDirty=!1,i.conflict409=null,i.simResult=null,i.simError=null,i.lastRun=null,i.repSelectedPubId=null,i.repPublication=null,i.repPubError=null;const t=((o=(r=e.report.comparison)==null?void 0:r.trend_series)==null?void 0:o.labels.length)??0;i.repTrendIdx=Math.max(0,t-1);const n=e.report.sections.some(c=>c.key==="Ringkasan_Grup");i.analystSubTab==="Ringkasan_Grup"&&!n&&(i.analystSubTab="Laba_Rugi");const s=e.report.sections.find(c=>c.key===i.analystSubTab)??e.report.sections[0];i.selectedRowKey=((d=s==null?void 0:s.rows[0])==null?void 0:d.key)??null}async function dn(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=na(),a=we.get(e);if(!i.closeChecklist)if(a!=null&&a.closeChecklist)i.closeChecklist=a.closeChecklist,y();else{const t=He;H.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).then(n=>{if(t!==He||na()!==e)return;i.closeChecklist=n;const s=we.get(e);s&&(s.closeChecklist=n),i.activeTab==="analyst"&&y()}).catch(()=>{})}if(xa(i.analystSubTab)){const t=a==null?void 0:a.contextSummaries[i.analystSubTab];t?(i.contextSummary=t,i.contextSummaryLoading=!1,i.activeTab==="analyst"&&ka(i,he)||y()):Qa(i.analystSubTab)}else i.contextSummary=null}async function Ue(e=!1,a=!1){if(!i.session||!i.companyId||!i.entityId)return;i.draftDirty&&!e&&D("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const t=na(),n=++He;if(!a){const r=we.get(t);if(r){i.workLoading=!1,i.workError=null,yt(r.workspace,r.closeChecklist),vt(t,r),i.activeTab==="analyst"?(i.contextSummary=xa(i.analystSubTab)?r.contextSummaries[i.analystSubTab]??null:null,y(),dn()):(i.contextSummary=null,y());return}}i.workLoading=!0,i.workError=null,y();const s=i.activeTab==="analyst";try{const[r,o]=await Promise.all([H.getWorkspace(i.companyId,i.entityId,i.cycle,i.period),s?H.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).catch(()=>null):Promise.resolve(null)]);if(n!==He)return;vt(t,{workspace:r,closeChecklist:o,contextSummaries:{}}),yt(r,o),s&&xa(i.analystSubTab)?Qa(i.analystSubTab):i.contextSummary=null}catch(r){if(n!==He||J(r))return;i.workError=r instanceof Error?r.message:"Gagal memuat kertas kerja analis."}finally{n===He&&(i.workLoading=!1,y())}}async function ht(e){var t,n;const a=++ma;if(i.repSelectedPubId=e,i.repPubError=null,!e){i.repPublication=null,i.repPubLoading=!1,y();return}i.repPubLoading=!0,y();try{const s=await H.getPublication(i.companyId,i.entityId,i.cycle,i.period,e);if(a!==ma)return;i.repPublication=s;const r=((n=(t=s.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;i.repTrendIdx=Math.max(0,r-1)}catch(s){if(a!==ma||J(s))return;i.repPubError=s instanceof Error?s.message:"Gagal memuat edisi terbitan."}finally{a===ma&&(i.repPubLoading=!1,y())}}function cn(e,a,t){const n=e;n[a]=t}function kt(e,a){if(!i.planData)return;const t=i.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?i.planData.scenarios[t]=e:i.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(i.planData.scenario_comparison=a)}function ns(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function _t(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function _a(){var o,d,c;const e=((o=i.planData)==null?void 0:o.scenarios.find(u=>u.scenario_key===i.planScenarioKey))??((d=i.planData)==null?void 0:d.scenarios[0]);if(!e){i.planDraftDrivers={},i.planDraftMethod=_t(i.planMode),i.planDraftMethodConfig=null,i.planDraftOverrides={},i.planDirty=!1;return}const a=an(e,{},(c=i.planData)==null?void 0:c.scored_drivers),t={...e.drivers};for(const u of a)cn(t,u.key,u.value);i.planDraftDrivers=t;const n=ns(e.method_config);i.planDraftMethodConfig=n;const s=e.active_method??(i.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;i.planDraftMethod=_t(i.planMode,s);const r={};for(const[u,m]of Object.entries(e.overrides??{}))r[u]={...m};i.planDraftOverrides=r,i.planDirty=!1}function is(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=M(i.planDraftDrivers.revenue_growth_pct)??0,n=M(i.planDraftDrivers.cogs_ratio_pct)??40,s=M(i.planDraftDrivers.opex_change_pct)??2,r=Math.round(M(i.planDraftDrivers.working_capital_days)??-6),o={},d=o,c=e.drivers;for(const[m,S]of Object.entries(c))S!==void 0&&(d[m]=S);if(a)o.revenue_growth_pct=t.toFixed(2),o.cogs_ratio_pct=n.toFixed(2),o.opex_change_pct=s.toFixed(2),o.working_capital_days=String(r),"volume_growth_pct"in c&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(o.fixed_cost_growth_pct=s.toFixed(2));else if("volume_growth_pct"in d&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(o.fixed_cost_growth_pct=s.toFixed(2)),"ar_days"in d&&"ap_days"in d){const m=Math.max(0,Math.round(M(o.ap_days)??24)),S=Math.max(0,Math.min(180,m+r));o.ar_days=String(S)}const u={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,method:i.planDraftMethod,drivers:o,overrides:i.planDraftOverrides};if(i.planDraftMethodConfig){const m={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(S=>({key:S.key,label:S.label,coa_code:S.coa_code,monthly_idr:S.monthly_idr,justification:S.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}};u.method_config=m}return a&&(u.plan_mode=i.planMode,u.cadence=i.planCadence),u}async function Te(){if(!i.session||!i.companyId||!i.entityId)return;const e=++ua;i.planLoading=!0,i.planError=null,y();try{const a=await H.getPlanning(i.companyId,i.entityId,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:void 0,plan_mode:i.planMode,cadence:i.planCadence});if(e!==ua)return;if(i.planData=a,a.fiscal_year&&(i.planFiscalYear=a.fiscal_year),i.planMode==="forecast"&&a.cutoff_period&&(i.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===i.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(i.planScenarioKey=t)}_a()}catch(a){if(e!==ua||J(a))return;i.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===ua&&(i.planLoading=!1,y())}}async function Ce(){if(!i.session||!i.companyId||!i.entityId)return;const e=++pa;i.planSourceLoading=!0,y();try{const a=await H.getSources(i.companyId,i.entityId);if(e!==pa)return;i.planSourceData=a}catch(a){if(e!==pa||J(a))return;D("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===pa&&(i.planSourceLoading=!1,y())}}async function ss(){const[e,a]=await Promise.all([H.getDemoStatus().catch(()=>({demo_enabled:!1,roles:[]})),H.getOnboardingStatus().catch(()=>null)]);i.demoStatus=e,a&&(i.onboardingStatus=a),i.session||y()}function xa(e){return e==="Laba_Rugi"||e==="Arus_Kas"||e==="Proyeksi_Kas"||e==="Neraca"||e==="Pajak"||e==="Ringkasan_Grup"}async function De(){if(!i.session||!i.companyId||!i.entityId)return;const e=++ba;i.notifLoading=!0,i.notifDrawerOpen&&y();try{const a=await H.getNotifications(i.companyId,i.entityId,{status:i.notifStatusFilter,category:i.notifCategoryFilter});if(e!==ba)return;i.notifUnreadCount=a.unread_count,i.notifItems=a.items}catch(a){if(e!==ba||J(a))return}finally{e===ba&&(i.notifLoading=!1,y())}}async function Ma(e){const a=e||i.adminAlertEntityId||i.entityId||i.companyId;if(!(!i.session||!i.companyId||!a)){i.adminAlertEntityId=a,i.alertRulesLoading=!0,y();try{const t=await H.getAlertRules(i.companyId,a);i.alertRulesCanEdit=t.can_edit,i.alertRulesIsCustomized=!!t.is_customized,i.alertRules=t.rules,i.waBinding=t.wa_binding}catch(t){if(J(t))return}finally{i.alertRulesLoading=!1,y()}}}async function Qa(e){var s;if(!i.session||!i.companyId||!i.entityId)return;const a=na(),t=(s=we.get(a))==null?void 0:s.contextSummaries[e];if(t){i.contextSummary=t,i.contextSummaryLoading=!1,i.activeTab==="analyst"&&ka(i,he)||y();return}const n=++ga;i.contextSummaryLoading=!0,i.activeTab==="analyst"&&ka(i,he)||y();try{const r=await H.getContextSummary(i.companyId,i.entityId,i.cycle,i.period,e);if(n!==ga)return;i.contextSummary=r;const o=we.get(a);o&&(o.contextSummaries[e]=r)}catch(r){if(n!==ga||J(r))return;i.contextSummary=null}finally{n===ga&&(i.contextSummaryLoading=!1,i.activeTab==="analyst"&&ka(i,he)||y())}}async function Je(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLlmProfilesLoading=!0,y();try{const[a,t]=await Promise.all([H.getAdminLlmProfiles(),H.getAdminLlmConfig().catch(()=>null)]);i.adminLlmProfiles=a.profiles,i.adminLlmChain=a.chain,t&&(i.adminLlmConfig=t)}catch(a){if(J(a))return;D("error",a instanceof Error?a.message:"Gagal memuat profil penyedia LLM.")}finally{i.adminLlmProfilesLoading=!1,y()}}}async function va(){var e;if((e=i.session)!=null&&e.is_admin){i.adminSchedulerLoading=!0,y();try{i.adminScheduler=await H.getAdminScheduler()}catch(a){if(J(a))return;D("error",a instanceof Error?a.message:"Gagal memuat status penjadwal WIB.")}finally{i.adminSchedulerLoading=!1,y()}}}async function Ia(){var e;if((e=i.session)!=null&&e.is_admin){i.adminBotStatusLoading=!0,y();try{i.adminBotStatus=await H.getAdminBotStatus()}catch(a){if(J(a))return;D("error",a instanceof Error?a.message:"Gagal memeriksa status gateway WhatsApp.")}finally{i.adminBotStatusLoading=!1,y()}}}async function je(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLoading=!0,y();try{const[a,t,n,s,r,o]=await Promise.all([H.getAdminUsers(),H.getAdminEntities(),H.getAdminLlmProfiles().catch(()=>null),H.getAdminLlmConfig().catch(()=>null),H.getAdminScheduler().catch(()=>null),H.getAdminBotStatus().catch(()=>null)]);i.adminUsers=a.users,i.adminEntities=t.entities,n&&(i.adminLlmProfiles=n.profiles,i.adminLlmChain=n.chain),s&&(i.adminLlmConfig=s),r&&(i.adminScheduler=r),o&&(i.adminBotStatus=o)}catch(a){if(J(a))return;D("error",a instanceof Error?a.message:"Gagal memuat data Admin.")}finally{i.adminLoading=!1,y()}}}async function ya(){i.activeTab==="monitoring"?await Le():i.activeTab==="planning"?await Promise.all([Te(),Ce()]):i.activeTab==="admin"?await je():await Ue(!0)}function Fa(){i.draftDirty||(i.draftDirty=!0,Ea.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function un(){var a;const e=i.monSelectedInvoiceId;if(e){const t=Ea.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function pn(){var a;const e=i.selectedRowKey;if(e){const t=Ea.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function ja(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}const Ge={async onLogin(e,a){i.feedback=null;try{const t=await H.login({username:e,password:a});i.session=t.session;const n=t.session.scopes[0];if(!n){D("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),y();return}i.companyId=n.company_id,i.entityId=n.entity_id,fa(),i.activeTab="monitoring",We=null,D("ok",`Selamat datang, ${t.session.full_name}.`),y(),De(),await ya()}catch(t){D("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),y()}},async onDemoLogin(e){i.feedback=null;try{const a=await H.demoLogin(e);i.session=a.session;const t=a.session.scopes[0];if(!t){D("warn","Akun demo belum memiliki cakupan entitas."),y();return}i.companyId=t.company_id,i.entityId=t.entity_id,fa(),i.activeTab="monitoring",We=null,D("info",`Masuk dalam Mode Demo (Baca Saja): ${a.session.full_name}.`),y(),De(),await ya()}catch(a){D("error",a instanceof Error?a.message:"Gagal masuk ke mode demo."),y()}},async onBootstrapOnboarding(e){var a;i.feedback=null,i.onboardingSubmitting=!0,y();try{const t=await H.bootstrapOnboarding(e);i.session=t.session,i.onboardingStatus={initialized:!0,demo_enabled:!!((a=i.demoStatus)!=null&&a.demo_enabled),has_admin_user:!0,company_id:t.session.company_id,company_name:e.company_name};const n=t.session.scopes[0];n&&(i.companyId=n.company_id,i.entityId=n.entity_id,fa()),i.activeTab="monitoring",We=null,D("ok",`Perusahaan ${e.company_name} berhasil diinisialisasi. Selamat datang, ${t.session.full_name}.`),y(),De(),await ya()}catch(t){D("error",t instanceof Error?t.message:"Gagal melakukan aktivasi perusahaan baru."),y()}finally{i.onboardingSubmitting=!1}},async onLogout(){try{await H.logout()}catch{}on(),D("info","Anda telah keluar dari sesi veriFAT Web."),y()},onSelectTab(e){i.activeTab=e,i.unitPopoverOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.planCommitModalOpen=!1,i.feedback=null,y(),e==="monitoring"&&!i.monOverview?Le():e==="planning"?(i.planData||Te(),i.planSourceData||Ce()):e==="admin"?je():(e==="analyst"||e==="reporting")&&(i.workspace?e==="analyst"&&dn():Ue(!0,!1))},onSelectEntity(e,a){i.companyId=e,i.entityId=a,i.unitPopoverOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.planCommitModalOpen=!1,fa(),i.monOverview=null,i.monPayables=null,i.planData=null,i.planSourceData=null,i.planUploadPreview=null,i.planErpResult=null,i.planDirty=!1,i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.contextSummary=null,i.notifItems=[],i.alertRules=[],i.feedback=null,y(),De(),ya()},onSelectCycle(e){i.cycle=e,i.unitPopoverOpen=!1,i.analystDrawerOpen=!1;const a=Ke(i);a&&a.periods.length>0&&(i.period=Pt(i.period,e,a.periods)),i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,y(),(i.activeTab==="analyst"||i.activeTab==="reporting")&&Ue(!0)},onSelectPeriod(e){i.period=e,i.analystDrawerOpen=!1,i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,y(),(i.activeTab==="analyst"||i.activeTab==="reporting")&&Ue(!0)},onToggleUnitPopover(e){var a;i.unitPopoverOpen=e,Ft(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleMobileSheet(e){var a,t;i.mobileSheetOpen=e,Nn(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()},onToggleNotifDrawer(e){var a,t;i.notifDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1,i.botDrawerOpen&&(i.botDrawerOpen=!1,rt(!1))),ot(e),e?(De(),(a=document.getElementById("btn-close-notif"))==null||a.focus()):(t=document.getElementById("btn-notif-bell"))==null||t.focus()},onToggleBotDrawer(e){var a,t;i.botDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1,i.notifDrawerOpen&&(i.notifDrawerOpen=!1,ot(!1))),rt(e),e?(a=document.getElementById("bot-command-input"))==null||a.focus():(t=document.getElementById("btn-bot-drawer"))==null||t.focus()},async onSendBotCommand(e){var n,s;const a=e.trim();if(!a||i.botSending)return;const t=new Date().toISOString();i.botHistory.push({id:`u_${Date.now()}_${i.botHistory.length}`,role:"user",text:a,timestamp:t}),i.botSending=!0,y();try{const r=/^\d{4}-\d{2}$/.test(i.period)?i.period:null,o=await H.sendBotCommand({message:a,entity_id:i.entityId||null,period_id:r});i.botHistory.push({id:`b_${Date.now()}_${i.botHistory.length}`,role:"bot",text:o.reply_text||"Tidak ada balasan dari Asisten Bot.",intent:((n=o.canonical_intent)==null?void 0:n.intent)??null,blocked:!!o.blocked,timestamp:new Date().toISOString()})}catch(r){const o=r instanceof Oe?r.message:"Gagal menghubungi Asisten Bot.";i.botHistory.push({id:`b_err_${Date.now()}_${i.botHistory.length}`,role:"bot",text:o,blocked:!0,timestamp:new Date().toISOString()})}finally{i.botSending=!1,y(),(s=document.getElementById("bot-command-input"))==null||s.focus()}},async onChangeNotifFilter(e,a){i.notifStatusFilter=e,i.notifCategoryFilter=a,await De()},async onActNotification(e,a){try{await H.actOnNotification(i.companyId,i.entityId,e,a),D("ok",a.action==="resolve"?"Notifikasi ditandai selesai.":a.action==="snooze"?"Notifikasi ditunda selama 24 jam.":"Notifikasi ditandai sudah dibaca."),await De()}catch(t){if(J(t))return;D("error",t instanceof Error?t.message:"Gagal memperbarui status notifikasi."),y()}},async onEvaluateAlerts(){var e;if(!((e=i.session)!=null&&e.is_demo)){i.notifEvaluating=!0,y();try{const a=await H.evaluateAlerts(i.companyId,i.entityId,{}),t=a.created_notifications??0;D("ok",a.message||`Evaluasi pengingat selesai (${t} notifikasi baru).`),await De()}catch(a){if(J(a))return;D("error",a instanceof Error?a.message:"Gagal menjalankan evaluasi pengingat.")}finally{i.notifEvaluating=!1,y()}}}},he={onReloadWorkspace:(e=!1)=>((e||!i.draftDirty)&&$e(),Ue(e,!0)),onSelectSubTab(e){var t,n;i.analystSubTab=e,i.analystDrawerOpen=!1;const a=(t=i.workspace)==null?void 0:t.report.sections.find(s=>s.key===e);a&&(i.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),xa(e)?(i.contextSummary=null,i.contextSummaryLoading=!0,ct(i,he)||y(),Qa(e)):(i.contextSummary=null,i.contextSummaryLoading=!1,ct(i,he)||y())},onToggleContextSummary(e){var t;i.contextSummaryCollapsed=e;const a=(t=i.workspace)==null?void 0:t.report.sections.find(n=>n.key===i.analystSubTab);Fn(e,(a==null?void 0:a.title)??"")||y()},onToggleCloseChecklist(e){i.closeChecklistCollapsed=e,Vt(e)||y()},onSelectComparator(e){i.comparator=e,Na(i,he)||y()},onSelectOpenPeriodBasis(e){i.openPeriodBasis=e,Na(i,he)||y()},async onOpenDrilldown(e){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,y();try{i.drilldownData=await H.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,e)}catch(a){if(J(a))return;D("error",a instanceof Error?a.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,y()}},onCloseDrilldown(){i.drilldownOpen=!1,y()},async onUpdateCloseStep(e,a,t){try{i.closeChecklist=await H.updateCloseChecklistStep(i.companyId,i.entityId,i.cycle,i.period,e,a,{status:t});const n=we.get(na());n&&(n.closeChecklist=i.closeChecklist),D("ok","Status daftar periksa tutup buku diperbarui."),y()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal memperbarui daftar periksa tutup buku."),y()}},onSelectRow(e){var a;i.selectedRowKey=e,i.analystDrawerOpen=!0,Ze(i,he,!0)||y(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;i.analystDrawerOpen=!0,Ze(i,he,!0)||y(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){i.analystDrawerOpen=!1,Ze(i,he,!1)||y(),pn()},onSelectLedgerIdx(e){i.selectedLedgerIdx=e,Ze(i,he,!0)||y()},onUpdateRowNote(e,a,t){if(!i.draft)return;const n=i.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,i.draft.row_notes[e]=n,Fa()},onUpdateGeneralNotes(e){i.draft&&(i.draft.notes=e,Fa())},onAddCorrection(e){if(!i.draft)return;const a=i.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?i.draft.corrections[a]=e:i.draft.corrections.push(e),i.draftDirty=!0,D("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),y()},onRemoveCorrection(e){i.draft&&(i.draft.corrections.splice(e,1),i.draftDirty=!0,y())},onUpdateCandidate(e,a,t){if(!i.draft)return;const n=i.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},i.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(i.draftDirty=!0,y()):Fa()},async onAnalyzeFindings(e){if(!(!i.workspace||!i.draft)){e?i.analyzingFindings=!0:i.analyzingAllFindings=!0,y();try{const a=await H.analyzeFindings(i.companyId,i.entityId,i.cycle,i.period,e);let t=0;if(a.findings)for(const[n,s]of Object.entries(a.findings))Array.isArray(s)&&(i.draft.findings[n]=ja(s),t+=1);else a.section&&Array.isArray(a.candidates)?(i.draft.findings[a.section]=ja(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(i.draft.findings[e]=ja(a.candidates),t=1);t>0?(i.draftDirty=!0,D("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):D("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(J(a))return;D("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{i.analyzingFindings=!1,i.analyzingAllFindings=!1,y()}}},async onSaveDraft(){if(!(!i.workspace||!i.draft))try{const e=await H.saveDraft(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp,draft:i.draft});i.workspace.revision=e.revision,i.draftDirty=!1,i.conflict409=null,$e(),D("ok",`Draf revisi ${e.revision} tersimpan.`),y()}catch(e){if(J(e))return;if(e instanceof Oe&&e.status===409){i.conflict409=e.detail,D("error",e.detail),y();return}D("error",e instanceof Error?e.message:"Gagal menyimpan draf."),y()}},async onRunSimulation(e){i.simLoading=!0,i.simError=null,y();try{const a=await H.simulate(i.companyId,i.entityId,i.cycle,i.period,{assumptions:e});i.simResult=a,i.draft&&(i.draft.simulation={...e},i.draftDirty=!0),D("ok",`Simulasi untuk cakupan ${a.scope} selesai dihitung.`)}catch(a){if(J(a))return;i.simError=a instanceof Error?a.message:"Gagal menjalankan simulasi."}finally{i.simLoading=!1,y()}},onTogglePdf(e){i.pdfPref=e,D("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),y()},async onApproveCorrections(){if(i.workspace)try{const e=await H.approveCorrections(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp});D("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),$e(),await Ue(!0,!0)}catch(e){if(J(e))return;D("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),y()}},async onRunChecks(){if(i.workspace)try{const e=await H.runChecks(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,pdf:i.pdfPref,source_stamp:i.workspace.source_stamp});i.lastRun=e,i.workspace.report=e.report,$e(),D(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),y()}catch(e){if(J(e))return;D("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),y()}},onOpenReporting(){Ge.onSelectTab("reporting")}};function ls(e){if(i.activeTab==="monitoring"){Si(e,i,{onReload:Le,async onDateRangeChange(a,t){i.monDateError=null,i.monStartDate=a,i.monEndDate=t,await Le()},onDateValidationError(a){i.monDateError=a,y()},async onChartModeChange(a){var n,s,r,o;if(i.monChartMode=a,a==="monthly"){const d=Date.parse(`${i.monStartDate}T00:00:00Z`),c=Date.parse(`${i.monEndDate}T00:00:00Z`);if((Number.isFinite(d)&&Number.isFinite(c)?(c-d)/864e5:0)<58&&(i.monStartDate!=="2026-01-01"||i.monEndDate!=="2026-12-31")){i.monDateError=null,i.monStartDate="2026-01-01",i.monEndDate="2026-12-31",await Le();return}}const t=a==="monthly"?((s=(n=i.monOverview)==null?void 0:n.monthly_series)==null?void 0:s.length)??0:a==="daily"?((r=i.monOverview)==null?void 0:r.daily_series.length)??0:((o=i.monOverview)==null?void 0:o.weekly_series.length)??0;i.monChartIdx=Math.max(0,t-1),y()},onSelectChartIdx(a){i.monChartIdx=a,y()},async onFilterPayables(a,t){i.monStatusFilter=a,i.monSearch=t,await Le()},onSelectInvoice(a){var t;i.monSelectedInvoiceId=a,i.monDrawerOpen=!0,Ha(i)||y(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){i.monDrawerOpen=!1,Ha(i)||y(),un()},onChangeKpiSlots:ft,async onDecideInvoiceDraft(a,t,n){try{await H.decideMonitoringInvoiceDraft(i.companyId,i.entityId,a,{action:t,note:n}),D("ok",t==="approve"?"Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan.":"Draf faktur WhatsApp telah ditolak."),await Le()}catch(s){if(J(s))return;D("error",s instanceof Error?s.message:"Gagal memproses keputusan draf faktur."),y()}},onSelectMonOpsTab(a){i.monOpsTab=a,y()},async onImportBankStatement(a,t){try{const n=await H.importBankStatements(i.companyId,i.entityId,{source_format:t,content_text:a});D("ok",`Mutasi ${n.source_format.toUpperCase()}: ${n.inserted_count} baris diimpor, ${n.auto_matched_count} cocok otomatis, ${n.skipped_duplicate_count} duplikat dilewati.`),await Le()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal mengimpor mutasi bank."),y()}},async onConfirmBankMatch(a,t,n){try{await H.confirmBankMatch(i.companyId,i.entityId,{statement_line_id:a,target_type:"manual",target_ref:n,status:t}),D("ok","Status rekonsiliasi mutasi bank berhasil diperbarui."),await Le()}catch(s){if(J(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui rekonsiliasi bank."),y()}}});return}if(i.activeTab==="admin"){const a=()=>{if(Ee){const t=document.getElementById(Ee);Ee=null,t==null||t.focus()}};ui(e,i,{onSelectAdminTab(t){var n;if(i.adminTab=t,i.adminDrawer=null,i.adminModal=null,y(),t==="llm"&&i.adminLlmProfiles.length===0)Je();else if(t==="alerts"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;Ma(s),va(),Ia()}},onSelectAdminAlertsSubTab(t){var n;if(i.adminAlertsSubTab=t,y(),t==="rules"){const s=i.adminAlertEntityId||((n=i.adminEntities[0])==null?void 0:n.entity_id)||i.entityId||i.companyId;i.alertRules.length===0&&Ma(s)}else t==="gateway_scheduler"&&(i.adminScheduler||va(),i.adminBotStatus||Ia())},onReloadAdmin:je,onReloadBotStatus:Ia,onFilterUsers(t){const n=document.activeElement,s=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminUserSearch=t.q),t.status!==void 0&&(i.adminUserStatusFilter=t.status),t.entity_id!==void 0&&(i.adminUserEntityFilter=t.entity_id),y(),s){const o=document.getElementById(s);o==null||o.focus(),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onFilterEntities(t){const n=document.activeElement,s=n==null?void 0:n.id,r=(n==null?void 0:n.selectionStart)??null;if(t.q!==void 0&&(i.adminEntitySearch=t.q),t.level!==void 0&&(i.adminEntityLevelFilter=t.level),t.status!==void 0&&(i.adminEntityStatusFilter=t.status),y(),s){const o=document.getElementById(s);o==null||o.focus(),o&&r!==null&&o.type==="search"&&o.setSelectionRange(r,r)}},onOpenDrawer(t,n){n&&(Ee=n),i.adminDrawer=t,y()},onCloseDrawer(){i.adminDrawer=null,y(),a()},onOpenModal(t,n){n&&(Ee=n),i.adminModal=t,y()},onCloseModal(){i.adminModal=null,y(),a()},async onCreateUser(t){try{await H.createAdminUser(t),i.adminDrawer=null,D("ok",`Operator ${t.username} berhasil ditambahkan.`),await je()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan operator."),y()}},async onUpdateUser(t,n){i.adminUserSavingId=t,y();try{const s=await H.updateAdminUser(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?s.user:r),i.adminDrawer=null,i.adminModal=null,D("ok",`Data operator ${s.user.username} berhasil diperbarui.`)}catch(s){if(J(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui operator.")}finally{i.adminUserSavingId=null,y()}},async onDeleteUser(t){try{const n=await H.deleteAdminUser(t);i.adminUsers=i.adminUsers.filter(s=>s.user_id!==t),i.adminModal=null,D("ok",`Operator ${n.username} berhasil dihapus permanen.`)}catch(n){if(J(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus operator.")}finally{y()}},async onCreateEntity(t){try{await H.upsertAdminEntity(t),i.adminDrawer=null,$e();const n=await H.getSession().catch(()=>null);n&&(i.session=n),D("ok",`Entitas ${t.entity_name} berhasil ditambahkan.`),await je()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan entitas."),y()}},async onUpdateEntity(t,n){try{await H.updateAdminEntity(t,n),i.adminDrawer=null,i.adminModal=null,$e();const s=await H.getSession().catch(()=>null);s&&(i.session=s),D("ok",`Entitas ${t} berhasil diperbarui.`),await je()}catch(s){if(J(s))return;i.adminModal=null,D("error",s instanceof Error?s.message:"Gagal memperbarui entitas."),y()}},async onDeleteEntity(t){try{const n=await H.deleteAdminEntity(t);i.adminModal=null,$e();const s=await H.getSession().catch(()=>null);s&&(i.session=s),D("ok",`Entitas ${n.entity_name} berhasil dihapus permanen.`),await je()}catch(n){if(J(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus entitas."),y()}},async onCreateLlmProfile(t){i.adminLlmSaving=!0,y();try{const n=await H.createAdminLlmProfile(t);i.adminDrawer=null,D("ok",`Profil LLM ${n.profile.profile_name} berhasil ditambahkan.`),await Je()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal menambahkan profil LLM.")}finally{i.adminLlmSaving=!1,y()}},async onUpdateLlmProfile(t,n){i.adminLlmSaving=!0,y();try{const s=await H.updateAdminLlmProfile(t,n);i.adminDrawer=null,D("ok",`Profil LLM ${s.profile.profile_name} berhasil diperbarui.`),await Je()}catch(s){if(J(s))return;D("error",s instanceof Error?s.message:"Gagal memperbarui profil LLM.")}finally{i.adminLlmSaving=!1,y()}},async onDeleteLlmProfile(t){try{await H.deleteAdminLlmProfile(t),i.adminModal=null,D("ok","Profil LLM berhasil dihapus."),await Je()}catch(n){if(J(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal menghapus profil LLM."),y()}},async onTestLlmProfile(t){i.adminLlmTestingProfileId=t,y();try{const n=await H.testAdminLlmProfile(t);D(n.ok?"ok":"warn",n.message),await Je()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal menguji koneksi profil LLM.")}finally{i.adminLlmTestingProfileId=null,y()}},async onResetLlmDeterministic(){try{const t=await H.resetAdminLlmProfilesDeterministic();i.adminLlmProfiles=t.profiles,i.adminLlmChain=t.chain,i.adminModal=null,D("ok","Penyedia LLM aktif dikembalikan ke Mode Deterministik.")}catch(t){if(J(t))return;i.adminModal=null,D("error",t instanceof Error?t.message:"Gagal mereset penyedia LLM.")}finally{y()}},async onSelectAdminAlertEntity(t){i.adminAlertEntityId=t,await Ma(t)},async onSaveAlertRules(t,n){i.alertRulesSaving=!0,y();try{const s=await H.updateAlertRules(i.companyId,t,{rules:n});i.alertRulesCanEdit=s.can_edit??i.alertRulesCanEdit,i.alertRulesIsCustomized=!!(s.is_customized??!0),i.alertRules=s.rules,s.wa_binding&&(i.waBinding=s.wa_binding),D("ok",`Pengaturan 5 aturan pengingat untuk ${t} berhasil disimpan.`)}catch(s){if(J(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan pengaturan pengingat.")}finally{i.alertRulesSaving=!1,y()}},async onResetAlertRules(t){try{const n=await H.resetAlertRules(i.companyId,t);i.alertRulesIsCustomized=!!(n.is_customized??!1),i.alertRules=n.rules,i.adminModal=null,D("ok",`Aturan pengingat ${t} dikembalikan ke bawaan sistem.`)}catch(n){if(J(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal mereset aturan pengingat.")}finally{y()}},async onCloneAlertRules(t,n){try{const s=await H.cloneAlertRules(i.companyId,t,n);i.adminModal=null,D("ok",`Aturan pengingat berhasil disalin ke ${s.count} entitas.`)}catch(s){if(J(s))return;i.adminModal=null,D("error",s instanceof Error?s.message:"Gagal menyalin aturan pengingat.")}finally{y()}},async onBindAdminUserWa(t,n,s){i.adminWaSavingUserId=t,y();try{const r=await H.bindAdminUserWhatsapp(t,{whatsapp_e164:n,...s??{}});i.adminUsers=i.adminUsers.map(o=>o.user_id===t?{...o,wa_bound:r.bound,wa_masked_number:r.masked_number,wa_preferences:r.wa_preferences??o.wa_preferences}:o),i.adminDrawer=null,D("ok",`Nomor WhatsApp ${r.masked_number??""} berhasil ditautkan untuk operator.`)}catch(r){if(J(r))return;D("error",r instanceof Error?r.message:"Gagal menautkan nomor WhatsApp operator.")}finally{i.adminWaSavingUserId=null,y()}},async onUpdateAdminUserWaPrefs(t,n){i.adminWaSavingUserId=t,y();try{const s=await H.updateAdminUserWhatsappPreferences(t,n);i.adminUsers=i.adminUsers.map(r=>r.user_id===t?{...r,wa_bound:s.bound,wa_masked_number:s.masked_number,wa_preferences:s.wa_preferences??r.wa_preferences}:r),i.adminDrawer=null,D("ok","Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.")}catch(s){if(J(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan preferensi pesan otonom WhatsApp.")}finally{i.adminWaSavingUserId=null,y()}},async onUnbindAdminUserWa(t){i.adminWaSavingUserId=t,y();try{await H.unbindAdminUserWhatsapp(t),i.adminUsers=i.adminUsers.map(n=>n.user_id===t?{...n,wa_bound:!1,wa_masked_number:null}:n),i.adminModal=null,D("info","Tautan nomor WhatsApp operator telah dicabut.")}catch(n){if(J(n))return;i.adminModal=null,D("error",n instanceof Error?n.message:"Gagal mencabut tautan WhatsApp operator.")}finally{i.adminWaSavingUserId=null,y()}},async onTestAdminUserWa(t){i.adminWaTestingUserId=t,y();try{const n=await H.testAdminUserWhatsapp(t);D(n.ok?"ok":"warn",n.message)}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal mengirim pesan uji WhatsApp.")}finally{i.adminWaTestingUserId=null,y()}},async onSaveScheduler(t){i.adminSchedulerSaving=!0,y();try{i.adminScheduler=await H.updateAdminScheduler(t),D("ok","Pengaturan penjadwal otomatis WIB berhasil disimpan.")}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan penjadwal WIB.")}finally{i.adminSchedulerSaving=!1,y()}},async onRunSchedulerNow(t,n,s){i.adminSchedulerRunningJob=t,y();try{const r=await H.runAdminSchedulerNow({job_type:t,entity_id:s??null,dry_run:n});D(r.status==="ok"?"ok":"warn",r.summary),await va()}catch(r){if(J(r))return;D("error",r instanceof Error?r.message:"Gagal menjalankan pekerjaan penjadwal.")}finally{i.adminSchedulerRunningJob=null,y()}},onToggleSchedulerDryRun(t){i.adminSchedulerDryRun=t},onReloadScheduler:va});return}if(i.activeTab==="planning"){Oi(e,i,{onReload:async()=>{await Promise.all([Te(),Ce()])},async onSelectMode(a){i.planMode=a,i.planCommitModalOpen=!1,i.feedback=null,await Te()},async onSelectFiscalYear(a){i.planFiscalYear=a;const t=i.planCutoffPeriod.slice(5,7)||"09";i.planCutoffPeriod=`${a}-${t}`,i.planCommitModalOpen=!1,await Te()},async onSelectCutoff(a){i.planCutoffPeriod=a,await Te()},async onSelectCadence(a){i.planCadence=a,await Te()},onSelectScenario(a){i.planScenarioKey=a,_a(),y()},onToggleDock(a){i.planDockOpen=a,y()},onSelectDockTab(a){i.planDockTab=a,y(),a==="sources"&&!i.planSourceData&&Ce()},onToggleGroup(a){i.planCollapsedGroups[a]=!i.planCollapsedGroups[a],y()},onChangeDriver(a,t){cn(i.planDraftDrivers,a,t),i.planDirty=!0},onSelectMethod(a){i.planDraftMethod=a,i.planDraftMethodConfig&&(i.planMode==="budget"?i.planDraftMethodConfig.budget_method=a:i.planDraftMethodConfig.forecast_method=a),i.planDirty=!0,y()},onChangeZbbPackage(a,t,n){if(!i.planDraftMethodConfig)return;const s=i.planDraftMethodConfig.zbb_packages.find(r=>r.key===a);if(s){if(t==="monthly_idr"){const r=M(n);if(r===null)return;s.monthly_idr=Math.max(0,r*1e6).toFixed(2);const o=i.planDraftMethodConfig.zbb_packages.reduce((d,c)=>d+(M(c.monthly_idr)??0),0);i.planDraftMethodConfig.zbb_total_monthly_idr=o.toFixed(2)}else s.justification=n.slice(0,180);i.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!i.planDraftMethodConfig)return;const n=M(t);n!==null&&(a==="fixed_opex_monthly_idr"?i.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):i.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),i.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!i.planDraftMethodConfig)return;const n=M(t);n!==null&&(i.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),i.planDirty=!0)},onChangeCellOverride(a,t,n){const s=M(n);if(s===null)return;const r=(s*1e6).toFixed(2),o=i.planDraftOverrides[a]??{};i.planDraftOverrides[a]={...o,[t]:r},i.planDirty=!0,y()},async onSaveScenario(){var t,n;const a=((t=i.planData)==null?void 0:t.scenarios.find(s=>s.scenario_key===i.planScenarioKey))??((n=i.planData)==null?void 0:n.scenarios[0]);if(a){i.planSaving=!0,y();try{const s=is(a),r=await H.savePlanningScenario(i.companyId,i.entityId,i.planScenarioKey,s);kt(r.scenario,r.scenario_comparison),_a(),D("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(s){if(J(s))return;D("error",s instanceof Error?s.message:"Gagal menyimpan draf perencanaan.")}finally{i.planSaving=!1,y()}}},async onAutoFill(a,t,n){var s,r,o;i.planSaving=!0,y();try{const d=!!((r=(s=i.planData)==null?void 0:s.scored_drivers)!=null&&r.length||(o=i.planData)!=null&&o.plan_mode),c={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};d&&(c.plan_mode=i.planMode,c.cadence=i.planCadence),i.planDraftMethodConfig&&(c.method_config={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(S=>({key:S.key,label:S.label,coa_code:S.coa_code,monthly_idr:S.monthly_idr,justification:S.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}});const u=await H.autoFillPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,c);kt(u.scenario,u.scenario_comparison),_a();const m=u.scenario.summary.active_forecast_months;D("ok",`Isi cepat (${u.strategy}) selesai diterapkan pada ${m} bulan.`)}catch(d){if(J(d))return;D("error",d instanceof Error?d.message:"Gagal menjalankan isi cepat.")}finally{i.planSaving=!1,y()}},onToggleCommitModal(a){var t;i.planCommitModalOpen=a,y(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus())},async onCommitVersion(a,t){i.planSaving=!0,y();try{const n=await H.commitPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,basis_type:a,note:t||void 0});i.planCommitModalOpen=!1,i.workspace=null,$e(),D("ok",a==="budget"?`Anggaran Resmi FY ${i.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await Te()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{i.planSaving=!1,y()}},async onUpdateSourceMode(a,t){try{await H.updateSourceMode(i.companyId,i.entityId,{source_type:a,...t??{}}),D("ok",`Pengaturan sumber data (${a}) berhasil disimpan.`),await Ce()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan sumber data."),y()}},async onTriggerLiveSync(a,t){i.planLiveSyncBusy=!0,y();try{const n=await H.syncLiveSource(i.companyId,i.entityId,{source_type:a,test_only:t});i.planLiveSyncResult=n,n.status==="preview_ready"&&n.preview&&(i.planUploadPreview=n.preview),!t&&n.ok&&$e(),D(n.ok?"ok":"warn",n.message),await Ce()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal menjalankan sinkronisasi sumber data live.")}finally{i.planLiveSyncBusy=!1,y()}},async onUploadPreview(a,t,n,s,r){try{const o=await H.uploadSourcePreview(i.companyId,i.entityId,{filename:a,source_format:t,default_period_id:n,content_text:s,content_base64:r});i.planUploadPreview=o,D(o.ready_to_commit?"ok":"warn",`Pratinjau ${o.filename}: ${o.valid_row_count} baris valid, ${o.unmapped_row_count} belum terpetakan.`),y()}catch(o){if(J(o))return;D("error",o instanceof Error?o.message:"Gagal memproses pratinjau berkas."),y()}},async onCommitUpload(a){try{const t=await H.commitSourceUpload(i.companyId,i.entityId,a,{allow_partial:!1});i.planUploadPreview=null,$e();const n=t.rows_written??t.valid_row_count??0;D("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([Ce(),Te()])}catch(t){if(J(t))return;D("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),y()}},async onSyncErp(a){var t,n;try{const s=(n=(t=i.planSourceData)==null?void 0:t.oauth_connections)==null?void 0:n[a],r=s!=null&&s.connected?"fetch_trial_balance":"check_connection",o=await H.syncErpSource(i.companyId,i.entityId,{source_type:a,action:r,period_id:i.period.length===7?i.period:"2026-09"});i.planErpResult=o,r==="fetch_trial_balance"&&$e(),D("info",o.message),y()}catch(s){if(J(s))return;D("error",s instanceof Error?s.message:"Gagal menguji koneksi ERP."),y()}},async onConnectErpSandbox(a){try{const t=await H.startErpOAuth(i.companyId,i.entityId,a,"sandbox"),n=await H.completeErpOAuth(i.companyId,i.entityId,a,t.state,"sandbox-code");D("ok",n.message),await Ce()}catch(t){if(J(t))return;D("error",t instanceof Error?t.message:"Gagal mengaktifkan Mode Sandbox ERP."),y()}},async onDisconnectErpOAuth(a){try{await H.disconnectErpOAuth(i.companyId,i.entityId,a),D("info","Koneksi OAuth ERP telah diputuskan."),await Ce()}catch(t){if(J(t))return;D("error",t instanceof Error?t.message:"Gagal memutuskan koneksi OAuth ERP."),y()}}});return}if(i.activeTab==="analyst"){hi(e,i,he);return}es(e,i,{onSelectChapter(a){i.repChapter=a,y()},onSelectNeracaView(a){i.repNeracaView=a,y()},onSelectPrintOrientation(a){i.printOrientation=a,Wa(a),y()},onChangeKpiSlots:ft,onSelectPublication:ht,async onPublish(a){if(i.workspace)try{const t=await H.publish(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,run_id:a});$e(),await Ue(!0,!0),await ht(t.id),D("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),y()}catch(t){if(J(t))return;D("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),y()}},onSelectTrendIdx(a){i.repTrendIdx=a,y()},onSelectWaterfallIdx(a){i.repWaterfallIdx=a,y()},onTriggerPrint(a){Wa(i.printOrientation),Qi(i,a)&&(as(i.printOrientation),window.print())},onToggleWaPanel(){i.repWaPanelOpen=!i.repWaPanelOpen,y()},onToggleWaApproved(a){i.repWaApproved=a,y()},async onNotifyWa(a,t){try{const n=await H.notifyPublicationWa(i.companyId,i.entityId,i.cycle,i.period,a,{wa_distribution_approved:i.repWaApproved,dry_run:t});i.repWaPreview=n,D(n.mode==="blocked"?"warn":"ok",t?"Pratinjau pesan WhatsApp bebas PII berhasil dibuat.":n.mode==="sent"?"Ringkasan laporan resmi berhasil dikirim via WhatsApp.":`Pengiriman WhatsApp tertahan (${n.gateway_status}).`),y()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal memproses notifikasi WhatsApp."),y()}},async onDownloadXlsx(a,t){try{const n=`veriFAT_${i.entityId}_${i.period}_v${t}.xlsx`;await H.downloadPublicationXlsx(i.companyId,i.entityId,i.cycle,i.period,a,n),D("ok",`Berkas Excel (${n}) berhasil diunduh.`),y()}catch(n){if(J(n))return;D("error",n instanceof Error?n.message:"Gagal mengunduh berkas Excel."),y()}},async onOpenDrilldown(a){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,y();try{i.drilldownData=await H.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,a)}catch(t){if(J(t))return;D("error",t instanceof Error?t.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,y()}},onCloseDrilldown(){i.drilldownOpen=!1,y()}})}function y(){const e=!!i.session&&We!==i.activeTab;We=i.session?i.activeTab:null,zn(Ea,i,Ge,ls,e)}document.addEventListener("click",e=>{if(!i.unitPopoverOpen)return;const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(i.unitPopoverOpen=!1,Ft(!1))});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(i.adminModal){if(i.adminModal=null,y(),Ee){const n=document.getElementById(Ee);Ee=null,n==null||n.focus()}return}if(i.adminDrawer){if(i.adminDrawer=null,y(),Ee){const n=document.getElementById(Ee);Ee=null,n==null||n.focus()}return}if(i.botDrawerOpen){Ge.onToggleBotDrawer(!1);return}if(i.notifDrawerOpen){Ge.onToggleNotifDrawer(!1);return}if(i.unitPopoverOpen){Ge.onToggleUnitPopover(!1);return}if(i.monDrawerOpen){i.monDrawerOpen=!1,Ha(i)||y(),un();return}if(i.analystDrawerOpen){i.analystDrawerOpen=!1,Ze(i,he,!1)||y(),pn();return}if(i.planCommitModalOpen){i.planCommitModalOpen=!1,y(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus();return}if(i.planDockOpen){i.planDockOpen=!1,y(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus();return}if(i.drilldownOpen){i.drilldownOpen=!1,y();return}i.mobileSheetOpen&&Ge.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{rn()});Wa(i.printOrientation);y();ss();
