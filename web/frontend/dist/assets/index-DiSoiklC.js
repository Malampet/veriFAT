var pn=Object.defineProperty;var mn=(e,a,t)=>a in e?pn(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var Oa=(e,a,t)=>mn(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const l of document.querySelectorAll('link[rel="modulepreload"]'))n(l);new MutationObserver(l=>{for(const r of l)if(r.type==="childList")for(const o of r.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&n(o)}).observe(document,{childList:!0,subtree:!0});function t(l){const r={};return l.integrity&&(r.integrity=l.integrity),l.referrerPolicy&&(r.referrerPolicy=l.referrerPolicy),l.crossOrigin==="use-credentials"?r.credentials="include":l.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function n(l){if(l.ep)return;l.ep=!0;const r=t(l);fetch(l.href,r)}})();class Ze extends Error{constructor(t,n){super(n);Oa(this,"status");Oa(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const wt="/api/v1";let ga=null;const fa=new Map,Ua=new Set;function ua(e){ga=e,e||fa.clear()}function bn(e){const a=fa.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return fa.set(e,t),t}function gn(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function Q(e,a={}){const{method:t="GET",body:n,auth:l=!0,idempotencySlot:r,lockKey:o}=a;if(o){if(Ua.has(o))throw new Ze(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");Ua.add(o)}try{const d={Accept:"application/json"};n!==void 0&&(d["Content-Type"]="application/json"),l&&ga&&(d.Authorization=`Bearer ${ga}`),r&&(d["Idempotency-Key"]=bn(r));let c;try{c=await fetch(`${wt}${e}`,{method:t,headers:d,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Ze(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let p=null;try{p=await c.json()}catch{p=null}if(!c.ok){const g=p&&typeof p=="object"&&"detail"in p&&typeof p.detail=="string"?p.detail:gn(c.status);throw r&&c.status!==503&&c.status<500&&fa.delete(r),new Ze(c.status,g)}return r&&fa.delete(r),p}finally{o&&Ua.delete(o)}}function Te(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}const V={async login(e){const a=await Q("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return ua(a.access_token),a},async logout(){try{return await Q("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{ua(null)}},getSession(){return Q("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const l=n.toString()?`?${n.toString()}`:"";return Q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${l}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const l=n.toString()?`?${n.toString()}`:"";return Q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${l}`)},getWorkspace(e,a,t,n){return Q(Te(e,a,t,n))},saveDraft(e,a,t,n,l){return Q(`${Te(e,a,t,n)}/draft`,{method:"PUT",body:l,lockKey:"work:draft"})},approveCorrections(e,a,t,n,l){const r=`approve:${e}:${a}:${t}:${n}:${l.expected_revision}`;return Q(`${Te(e,a,t,n)}/approve`,{method:"POST",body:l,idempotencySlot:r,lockKey:"work:approve"})},simulate(e,a,t,n,l){return Q(`${Te(e,a,t,n)}/simulate`,{method:"POST",body:l,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,l){const r=l?{section:l}:{};return Q(`${Te(e,a,t,n)}/analyze-findings`,{method:"POST",body:r,lockKey:l?`work:analyze:${l}`:"work:analyze:all"})},runChecks(e,a,t,n,l){const r=`run:${e}:${a}:${t}:${n}:${l.expected_revision}:${l.pdf}`;return Q(`${Te(e,a,t,n)}/runs`,{method:"POST",body:l,idempotencySlot:r,lockKey:"work:run"})},publish(e,a,t,n,l){const r=`publish:${e}:${a}:${t}:${n}:${l.run_id}`;return Q(`${Te(e,a,t,n)}/publish`,{method:"POST",body:l,idempotencySlot:r,lockKey:"work:publish"})},getPublication(e,a,t,n,l){return Q(`${Te(e,a,t,n)}/publications/${encodeURIComponent(l)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const l=n.toString()?`?${n.toString()}`:"";return Q(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${l}`)},savePlanningScenario(e,a,t,n){return Q(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return Q(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const l=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return Q(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:l,lockKey:`planning:commit:${t}`})},getSources(e,a){return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const l=`sources:commit:${e}:${a}:${t}`;return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:l,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})},syncLiveSource(e,a,t){return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/live-sync`,{method:"POST",body:t??{},lockKey:"sources:live-sync"})},getMonitoringInvoiceDrafts(e,a,t="all"){const n=t==="all"?"":`?status=${encodeURIComponent(t)}`;return Q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts${n}`)},decideMonitoringInvoiceDraft(e,a,t,n){return Q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/invoice-drafts/${encodeURIComponent(t)}/decision`,{method:"POST",body:{action:n.action,note:n.note??""},lockKey:`mon:draft:${t}`})},notifyPublicationWa(e,a,t,n,l,r){return Q(`${Te(e,a,t,n)}/publications/${encodeURIComponent(l)}/notify-wa`,{method:"POST",body:r,lockKey:`pub:wa:${l}`})},getDemoStatus(){return Q("/auth/demo-status",{auth:!1})},getOnboardingStatus(){return Q("/onboarding/status",{auth:!1})},async bootstrapOnboarding(e){const a=await Q("/onboarding/bootstrap",{method:"POST",body:e,auth:!1,lockKey:"onboarding:bootstrap"});return ua(a.access_token),a},async demoLogin(e){const a=await Q("/auth/demo-login",{method:"POST",body:{role:e},auth:!1,lockKey:"auth:demo-login"});return ua(a.access_token),a},getAdminUsers(){return Q("/admin/users")},createAdminUser(e){return Q("/admin/users",{method:"POST",body:e,lockKey:"admin:create-user"})},updateAdminUser(e,a){return Q(`/admin/users/${encodeURIComponent(e)}`,{method:"PATCH",body:a,lockKey:`admin:upd-user:${e}`})},bindAdminUserWhatsapp(e,a){return Q(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"PUT",body:a,lockKey:`admin:wa-bind:${e}`})},updateAdminUserWhatsappPreferences(e,a){return Q(`/admin/users/${encodeURIComponent(e)}/whatsapp-preferences`,{method:"PATCH",body:a,lockKey:`admin:wa-prefs:${e}`})},unbindAdminUserWhatsapp(e){return Q(`/admin/users/${encodeURIComponent(e)}/whatsapp-binding`,{method:"DELETE",lockKey:`admin:wa-unbind:${e}`})},getAdminEntities(){return Q("/admin/entities")},upsertAdminEntity(e){return Q("/admin/entities",{method:"POST",body:e,lockKey:`admin:entity:${e.entity_id}`})},startErpOAuth(e,a,t,n){return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/start`,{method:"POST",body:{mode:n},lockKey:`oauth:start:${t}`})},completeErpOAuth(e,a,t,n,l="sandbox-code"){return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}/complete`,{method:"POST",body:{state:n,code:l},lockKey:`oauth:complete:${t}`})},disconnectErpOAuth(e,a,t){return Q(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/oauth/${t}`,{method:"DELETE",lockKey:`oauth:del:${t}`})},getMonitoringAr(e,a,t=""){const n=t?`?search=${encodeURIComponent(t)}`:"";return Q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/ar${n}`)},importBankStatements(e,a,t){return Q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-statements/import`,{method:"POST",body:t,lockKey:"mon:bank-import"})},getBankRecon(e,a){return Q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon`)},confirmBankMatch(e,a,t){return Q(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/bank-recon/match`,{method:"POST",body:t,lockKey:`mon:bank-match:${t.statement_line_id}`})},getAccountDrilldown(e,a,t,n,l){return Q(`${Te(e,a,t,n)}/drilldown?account_key=${encodeURIComponent(l)}`)},getCloseChecklist(e,a,t,n){return Q(`${Te(e,a,t,n)}/close-checklist`)},updateCloseChecklistStep(e,a,t,n,l,r,o){return Q(`${Te(e,a,t,n)}/close-checklist/${encodeURIComponent(l)}/${encodeURIComponent(r)}`,{method:"PUT",body:{status:o.status,note:o.note??""},lockKey:`close:${l}:${r}`})},async downloadPublicationXlsx(e,a,t,n,l,r){const o={};ga&&(o.Authorization=`Bearer ${ga}`);const d=await fetch(`${wt}${Te(e,a,t,n)}/publications/${encodeURIComponent(l)}/export.xlsx`,{headers:o});if(!d.ok)throw new Ze(d.status,"Gagal mengunduh berkas Excel laporan resmi.");const c=await d.blob(),p=URL.createObjectURL(c),g=document.createElement("a");g.href=p,g.download=r,document.body.appendChild(g),g.click(),g.remove(),URL.revokeObjectURL(p)},getNotifications(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.category&&n.set("category",t.category);const l=n.toString()?`?${n.toString()}`:"";return Q(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}${l}`)},actOnNotification(e,a,t,n){return Q(`/notifications/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,{method:"PATCH",body:n,lockKey:`notif:act:${t}`})},getAlertRules(e,a){return Q(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateAlertRules(e,a,t){return Q(`/alerts/rules/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"PUT",body:t,lockKey:"alerts:rules:put"})},evaluateAlerts(e,a,t){return Q(`/alerts/evaluate/${encodeURIComponent(e)}/${encodeURIComponent(a)}`,{method:"POST",body:t??{},lockKey:"alerts:evaluate"})},bindWhatsapp(e){return Q("/auth/me/whatsapp-binding",{method:"PUT",body:e,lockKey:"auth:wa-bind"})},unbindWhatsapp(){return Q("/auth/me/whatsapp-binding",{method:"DELETE",lockKey:"auth:wa-unbind"})},getContextSummary(e,a,t,n,l){const r=l?`?section_key=${encodeURIComponent(l)}`:"";return Q(`${Te(e,a,t,n)}/context-summary${r}`)},getAdminLlmConfig(){return Q("/admin/llm-config")},updateAdminLlmConfig(e){return Q("/admin/llm-config",{method:"PUT",body:e,lockKey:"admin:llm-save"})},testAdminLlmConfig(e){return Q("/admin/llm-config/test",{method:"POST",body:e??{},lockKey:"admin:llm-test"})},getAdminScheduler(){return Q("/admin/scheduler")},updateAdminScheduler(e){return Q("/admin/scheduler",{method:"PUT",body:e,lockKey:"admin:scheduler:put"})},runAdminSchedulerNow(e){return Q("/admin/scheduler/run-now",{method:"POST",body:e,lockKey:`admin:scheduler:run:${e.job_type}`})},getAdminBotStatus(){return Q("/admin/bot-status")}},fn=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],Pt=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function s(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function M(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function Fa(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,l]=String(t).split("."),r=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!l||/^0+$/.test(l)?r:`${r},${l.replace(/0+$/,"")}`}function q(e,a=!1){const t=M(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${Fa(Math.abs(t),2)}`}function na(e,a=!1,t="%"){const n=M(e);if(n===null)return"n.a.";const l=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${l}`:`${n<0?"-":a?"+":""}${Fa(Math.abs(n),2)}${l}`}function me(e,a=!1,t="%"){return na(e,a,t==="poin persentase"?"pp":t)}const st=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function Ne(e){return e?typeof e=="string"?!st.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!st.has(e.key):!0}function Wa(e,a=!1){const t=M(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${Fa(Math.abs(t),1)} hari`}function be(e,a,t=!1){const n=M(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?q(n,t):a==="%"||a==="poin persentase"?na(n,t,a):a==="hari"?Wa(n,t):`${n<0?"-":t&&n>0?"+":""}${Fa(Math.abs(n),2)}`}function ve(e,a,t=!0){const n=M(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function At(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],l=Number(t[2])-1;return`${a?Pt[l]:fn[l]} ${n}`}const vn={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function Ba(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],l=Number(t[2]);if(a==="monthly")return At(e);if(a==="quarterly"){const r=Math.ceil(l/3);return`Q${r} ${n} (${vn[r]})`}return`FY ${n} (Jan s.d. Des ${n})`}function Tt(e,a){const t=Array.from(new Set(e)).filter(l=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(l)).sort((l,r)=>r.localeCompare(l));return a==="monthly"?t.map(l=>({value:l,label:At(l)})):a==="quarterly"?t.filter(r=>{const o=Number(r.slice(5,7));return o===3||o===6||o===9||o===12}).map(r=>({value:r,label:Ba(r,"quarterly")})):t.filter(l=>l.endsWith("-12")).map(l=>({value:l,label:Ba(l,"annual")}))}function Ct(e,a,t){const n=Tt(t,a);if(n.length===0||n.some(r=>r.value===e))return e;const l=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(l){const r=l[1],o=Number(l[2]);if(a==="quarterly"){const d=String(Math.ceil(o/3)*3).padStart(2,"0"),c=`${r}-${d}`;if(n.some(p=>p.value===c))return c}else if(a==="annual"){const d=`${r}-12`;if(n.some(c=>c.value===d))return d}}return n[0].value}function Ea(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function $e(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${Pt[t]} ${a[1]}`}function lt(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}function yn(e,a=[]){return Array.from({length:e},(t,n)=>`<div class="skel skel-line" style="width:${a[n%a.length]??"100%"};"></div>`).join("")}function et(){return`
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
  `}function ha(e=4,a=4,t="Memuat data tabel..."){const n=Math.max(1,Math.min(12,e)),l=Math.max(2,Math.min(8,a)),r=Array.from({length:n},(o,d)=>{const c=Array.from({length:l},(p,g)=>`<div class="skel skel-line" style="width:${g===0?"78%":(d+g)%2===0?"62%":"48%"};"></div>`).join("");return`<div class="skel-table-row" style="grid-template-columns:repeat(${l}, minmax(0, 1fr));">${c}</div>`}).join("");return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${s(t)}</span>
      <div class="skel-table">${r}</div>
    </div>
  `}function ea(e=3,a="Memuat data..."){const t=["54%","92%","78%","86%","64%"];return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">${s(a)}</span>
      <div class="card skel-card-pad">
        ${yn(Math.max(1,Math.min(8,e)),t)}
      </div>
    </div>
  `}function hn(e="Ringkasan"){return`
    <div class="skel-ctx-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Menyusun ringkasan konteks teraudit untuk ${s(e)}...</span>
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
  `}function kn(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat arsip laporan resmi...</span>
      ${et()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:18px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:18px; margin-bottom:12px;"></div>
        ${ha(4,5,"Memuat baris laporan...")}
      </div>
    </div>
  `}function $n(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat paket Laporan Resmi Direksi...</span>
      <div class="skel-tabs">
        ${Array.from({length:6},(e,a)=>`<div class="skel skel-pill" style="width:${a===0?112:96}px;"></div>`).join("")}
      </div>
      ${et()}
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
  `}function _n(){return`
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
  `}function xn(){return`
    <div class="skel-wrap" role="status" aria-busy="true" aria-live="polite">
      <span class="sr-only">Memuat data kas likuid dan daftar tagihan pemasok...</span>
      <div class="skel-pulse-grid">
        ${Array.from({length:4},()=>`
          <div class="card skel-card-pad">
            <div class="skel skel-line" style="width:56%; height:12px;"></div>
            <div class="skel skel-line" style="width:72%; height:20px; margin-top:8px;"></div>
          </div>`).join("")}
      </div>
      ${et()}
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:36%; height:16px; margin-bottom:12px;"></div>
        <div class="skel skel-chart-box"></div>
      </div>
      <div class="card skel-card-pad">
        <div class="skel skel-line" style="width:32%; height:16px; margin-bottom:12px;"></div>
        ${ha(4,5,"Memuat daftar tagihan...")}
      </div>
    </div>
  `}function Sn(){return`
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
        ${ha(5,6,"Memuat matriks 12 bulan...")}
      </div>
    </div>
  `}const Et='<svg class="collapse-chevron-icon" width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5.5 12.25L10 7.75L14.5 12.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Lt(e,a){const t=e.contextSummary,n=e.contextSummaryCollapsed;if(!t&&!e.contextSummaryLoading)return"";const l=t!=null&&t.source_sha256?t.source_sha256.slice(0,8):"",r=n?`Buka Ringkasan Konteks (${a})`:`Lipat Ringkasan Konteks (${a})`;let o="";if(e.contextSummaryLoading&&!t)o=hn(a);else if(t){const c=(t.highlights??[]).slice(0,3).map(p=>{const g=M(p.delta_idr??null),S=M(p.delta_pct??null);let C='<span class="val-na">n.a.</span>';if(g!==null||S!==null){const v=ve(g!==null?g:S??0,!0,p.higher_is_better),_=[];if(g!==null){const A=g>0?"+":"";_.push(`${A}${q(p.delta_idr??null)}`)}S!==null&&_.push(`(${me(S,!0)})`),C=`<span class="${v}">${s(_.join(" "))}</span>`}return`
          <div class="ctx-summary-item">
            <div class="ctx-summary-item-top">
              <span class="ctx-summary-lbl">${s(p.label)}</span>
              <span class="badge">${s(p.comparator_basis)}</span>
            </div>
            <div class="ctx-summary-val">${s(q(p.value_idr))}</div>
            <div class="ctx-summary-vs">
              <span>${s(p.comparator_basis)}:</span>
              ${C}
            </div>
            <p class="ctx-summary-exp">${s(p.explanation)}</p>
          </div>
        `}).join("");o=`
      <p class="ctx-summary-headline">${s(t.headline)}</p>
      ${c?`<div class="ctx-summary-grid">${c}</div>`:""}
    `}return`
    <section class="ctx-summary-card no-print ${n?"is-collapsed":""}" id="card-context-summary" aria-labelledby="ctx-summary-title">
      <div class="ctx-summary-head">
        <div class="ctx-summary-title-wrap">
          <span class="ctx-summary-kicker" id="ctx-summary-title">Ringkasan Konteks (${s(a)})</span>
          ${t?`<span class="badge is-ok" title="Hash sumber ${s(t.source_sha256)}">Terverifikasi SHA-256${l?` (${s(l)})`:""}</span>`:""}
        </div>
        <button
          type="button"
          class="btn collapse-chevron-btn"
          id="btn-toggle-ctx-summary"
          aria-expanded="${!n}"
          aria-controls="ctx-summary-body"
          aria-label="${s(r)}"
          title="${s(r)}"
        >
          ${Et}
        </button>
      </div>
      <div class="collapse-panel-wrap" id="ctx-summary-body" aria-hidden="${n}">
        <div class="collapse-panel-inner">${o}</div>
      </div>
    </section>
  `}function wn(e,a=""){const t=document.getElementById("card-context-summary"),n=document.getElementById("btn-toggle-ctx-summary"),l=document.getElementById("ctx-summary-body");if(!t||!n||!l)return!1;t.classList.toggle("is-collapsed",e),n.setAttribute("aria-expanded",String(!e)),l.setAttribute("aria-hidden",String(e));const r=e?`Buka Ringkasan Konteks${a?` (${a})`:""}`:`Lipat Ringkasan Konteks${a?` (${a})`:""}`;return n.setAttribute("aria-label",r),n.setAttribute("title",r),!0}function Rt(e,a,t){var n;(n=e.querySelector("#btn-toggle-ctx-summary"))==null||n.addEventListener("click",()=>{t.onToggleContextSummary(!a.contextSummaryCollapsed)})}const Va="verifat_kpi_slots_v1",Pn='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',An='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function Tn(){try{const e=window.localStorage.getItem(Va);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,l]of Object.entries(a))if(Array.isArray(l)){const r=l.filter(o=>typeof o=="string"&&o.length>0);r.length>0&&(t[n]=r)}return t}catch{return{}}}function Cn(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(Va);return}window.localStorage.setItem(Va,JSON.stringify(e))}catch{}}function at(e,a,t,n,l=4){const r=new Set(t.map(p=>p.key)),o=Math.min(l,t.length),d=[],c=p=>{d.length<o&&r.has(p)&&!d.includes(p)&&d.push(p)};for(const p of e[a]??[])c(p);for(const p of n)c(p);for(const p of t)c(p.key);return d}function En(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const l=n[a];if(l===t)return{nextKeys:n,swappedIdx:null};const r=n.indexOf(t);return r>=0?(n[a]=t,n[r]=l,{nextKeys:n,swappedIdx:r}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function Bt(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${s(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${s(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${s(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function Dt(e,a){const t=a[0];return e.map(n=>{const l=n.key===t,r=!l&&a.includes(n.key),o=l?"Aktif":r?"Tukar":"";return`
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
      `}).join("")}function Mt(e){const a=e.shortTitle??e.title;return`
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
  `}function It(e,a,t){const n=new Map(a.map(d=>[d.key,d])),l=t.map(d=>n.get(d)).filter(d=>!!d);if(l.length===0)return"";const[r,...o]=l;return`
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
            ${Bt(r)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${Dt(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${Pn}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${An}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kpi-compact-stack">
        ${o.map((d,c)=>{const p=c+1;return`
              <div class="kpi-compact-slot" data-kpi-slot-wrap="${p}">
                <button
                  type="button"
                  class="kpi-compact-row"
                  data-kpi-slot="${p}"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Ubah metrik: ${s(d.shortTitle??d.title)}"
                >
                  ${Mt(d)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let Je=null;function Ft(e){Je&&(Je(),Je=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(m=>[m.key,m]));let n=[...e.activeKeys],l=null,r=null,o=null;const d=a.querySelector("[data-kpi-hero-inner]"),c=a.querySelector('[data-kpi-slot="0"]'),p=a.querySelector(".kpi-hero-back"),g=a.querySelector("[data-kpi-back-grid]"),S=m=>{m&&(m.classList.remove("is-swapped"),m.offsetWidth,m.classList.add("is-swapped"),window.setTimeout(()=>m.classList.remove("is-swapped"),480))},C=m=>{!d||!c||!p||(d.classList.toggle("is-flipped",m),c.setAttribute("aria-expanded",String(m)),p.setAttribute("aria-hidden",String(!m)))},u=()=>{if(l!==null){const m=a.querySelector(`[data-kpi-slot="${l}"]`);m==null||m.setAttribute("aria-expanded","false")}l=null,r&&(r.remove(),r=null),o&&(o.remove(),o=null)},v=m=>{const b=t.get(n[0]);c&&b&&(c.innerHTML=Bt(b),c.setAttribute("aria-label",`Ubah metrik utama: ${b.title}`)),g&&(g.innerHTML=Dt(e.catalog,n));for(let $=1;$<n.length;$+=1){const P=a.querySelector(`[data-kpi-slot="${$}"]`),I=t.get(n[$]);P&&I&&(P.innerHTML=Mt(I),P.setAttribute("aria-label",`Ubah metrik: ${I.shortTitle??I.title}`))}for(const $ of m)S($===0?c:a.querySelector(`[data-kpi-slot="${$}"]`))},_=(m,b,$)=>{const{nextKeys:P,swappedIdx:I}=En(n,m,b),D=P.some((T,j)=>T!==n[j]);n=P,D&&(e.onChangeSlots(e.scopeKey,[...n]),v(I!==null?[m,I]:[m])),$?C(!1):u()},A=m=>{const b=at({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=b,e.onChangeSlots(e.scopeKey,null),v(b.map(($,P)=>P)),m?C(!1):u()},k=m=>{if(C(!1),l===m){u();return}u();const b=a.querySelector(`[data-kpi-slot-wrap="${m}"]`),$=a.querySelector(`[data-kpi-slot="${m}"]`);if(!b||!$)return;l=m,$.setAttribute("aria-expanded","true");const P=n[m],I=e.catalog.map(D=>{const T=D.key===P,j=!T&&n.includes(D.key),J=T?"Aktif":j?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${T?"is-active":""}"
            role="option"
            aria-selected="${T}"
            data-kpi-pop-pick="${s(D.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${s(D.shortTitle??D.title)}</span>
              ${J?`<span class="kpi-pop-tag ${T?"is-active":""}">${J}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${s(D.valueText)}</span>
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
        ${I}
      </div>
    `,r.addEventListener("click",D=>{const T=D.target;if(!T)return;const j=T.closest("[data-kpi-pop-pick]");if(j!=null&&j.dataset.kpiPopPick){_(m,j.dataset.kpiPopPick,!1),$.focus();return}if(T.closest('[data-kpi-reset="pop"]')){A(!1),$.focus();return}T.closest('[data-kpi-close="pop"]')&&(u(),$.focus())}),b.appendChild(r)};c==null||c.addEventListener("click",()=>{u(),C(!0)}),c==null||c.addEventListener("keydown",m=>{(m.key==="Enter"||m.key===" ")&&(m.preventDefault(),u(),C(!0))}),p==null||p.addEventListener("click",m=>{const b=m.target;if(!b)return;const $=b.closest("[data-kpi-back-pick]");if($!=null&&$.dataset.kpiBackPick){_(0,$.dataset.kpiBackPick,!0),c==null||c.focus();return}if(b.closest('[data-kpi-reset="hero"]')){A(!0),c==null||c.focus();return}b.closest('[data-kpi-close="hero"]')&&(C(!1),c==null||c.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(m=>{m.addEventListener("click",()=>{const b=Number(m.dataset.kpiSlot??0);b>=1&&k(b)})});const w=m=>{if(!a.isConnected){h();return}const b=m.target;if(b){if(l!==null&&r&&!r.contains(b)){const $=a.querySelector(`[data-kpi-slot-wrap="${l}"]`);$!=null&&$.contains(b)||u()}d!=null&&d.classList.contains("is-flipped")&&!d.contains(b)&&C(!1)}},y=m=>{var b;if(!a.isConnected){h();return}if(m.key==="Escape")if(l!==null){const $=l;u(),(b=a.querySelector(`[data-kpi-slot="${$}"]`))==null||b.focus()}else d!=null&&d.classList.contains("is-flipped")&&(C(!1),c==null||c.focus())},h=()=>{u(),document.removeEventListener("click",w),document.removeEventListener("keydown",y),Je===h&&(Je=null)};document.addEventListener("click",w),document.addEventListener("keydown",y),Je=h}const Ln={ap_due:"Utang Pemasok (AP)",ar_due:"Piutang Klien (AR)",cash_floor:"Batas Aman Kas 14 Hari",cost_spike:"Lonjakan Biaya >5%",consolidation:"Selisih Eliminasi Grup",daily_digest:"Ringkasan Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan",sync_warning:"Peringatan Sinkronisasi Data"};function Rn(e){const a=Math.max(0,e.notifUnreadCount),t=a>99?"99+":String(a);return`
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
      <span class="bell-badge ${a===0?"is-zero":""}" id="bell-badge-count">${s(t)}</span>
    </button>
  `}function Bn(e){const a=document.getElementById("btn-notif-bell"),t=document.getElementById("notif-backdrop"),n=document.getElementById("notif-drawer");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Dn(e){var r;const a=!!((r=e.session)!=null&&r.is_demo),t=e.notifDrawerOpen?"is-open":"",n=[{key:"unread",label:"Belum Dibaca"},{key:"all",label:"Semua"},{key:"snoozed",label:"Ditunda"},{key:"resolved",label:"Selesai"}],l=e.notifLoading&&e.notifItems.length===0?ea(4,"Memuat daftar notifikasi..."):e.notifItems.length===0?'<div class="state-box"><p>Tidak ada notifikasi pada penyaring status dan kategori ini.</p></div>':e.notifItems.map(o=>{const d=o.severity==="high"?'<span class="badge is-danger">Prioritas Tinggi</span>':o.severity==="medium"?'<span class="badge is-warn">Perlu Tindak Lanjut</span>':'<span class="badge is-ok">Informasi</span>',c=o.status==="unread"?"Belum Dibaca":o.status==="snoozed"?`Ditunda${o.snoozed_until?` hingga ${o.snoozed_until.slice(0,16).replace("T"," ")}`:""}`:o.status==="resolved"?"Selesai":"Sudah Dibaca",g=M(o.amount_idr??null)!==null?`<strong>${s(q(o.amount_idr??null))}</strong>`:"",S=o.due_date?`<span>Jatuh tempo: ${s(o.due_date)}</span>`:"";return`
              <article class="notif-item ${o.status==="unread"?"is-unread":""} ${o.status==="resolved"?"is-resolved":""}" data-notif-id="${s(o.id)}">
                <div class="notif-item-top">
                  <span class="badge is-accent">${s(Ln[o.category]??o.category)}</span>
                  ${d}
                </div>
                <div class="notif-title">${s(o.title)}</div>
                <p class="notif-summary">${s(o.summary)}</p>
                ${g||S?`<div class="notif-meta">${g}${S}</div>`:""}
                <div class="subline" style="margin:0; font-size:0.74rem;">Status: ${s(c)}</div>
                <div class="notif-actions">
                  ${o.status==="unread"?`<button type="button" class="btn" data-notif-act="mark_read" data-nid="${s(o.id)}" ${a?"disabled":""}>Tandai Dibaca</button>`:""}
                  ${o.status!=="resolved"?`<button type="button" class="btn btn-primary" data-notif-act="resolve" data-nid="${s(o.id)}" ${a?"disabled":""}>Tandai Selesai</button>
                         <button type="button" class="btn btn-soft" data-notif-act="snooze" data-nid="${s(o.id)}" ${a?"disabled":""}>Tunda 24 Jam</button>`:""}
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
            ${n.map(o=>`<button type="button" role="tab" class="seg-btn" data-notif-status="${o.key}" aria-selected="${e.notifStatusFilter===o.key}">${s(o.label)}</button>`).join("")}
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
        ${l}
      </div>
    </aside>
  `}function Mn(e,a,t){var n,l,r,o,d;(n=e.querySelector("#btn-notif-bell"))==null||n.addEventListener("click",c=>{c.stopPropagation(),t.onToggleNotifDrawer(!a.notifDrawerOpen)}),(l=e.querySelector("#btn-close-notif"))==null||l.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),(r=e.querySelector("#notif-backdrop"))==null||r.addEventListener("click",()=>{t.onToggleNotifDrawer(!1)}),e.querySelectorAll("[data-notif-status]").forEach(c=>{c.addEventListener("click",()=>{const p=c.dataset.notifStatus;p&&t.onChangeNotifFilter(p,a.notifCategoryFilter)})}),(o=e.querySelector("#sel-notif-category"))==null||o.addEventListener("change",c=>{const p=c.target.value;t.onChangeNotifFilter(a.notifStatusFilter,p)}),(d=e.querySelector("#btn-eval-alerts"))==null||d.addEventListener("click",()=>{t.onEvaluateAlerts()}),e.querySelectorAll("[data-notif-act]").forEach(c=>{c.addEventListener("click",()=>{const p=c.dataset.nid,g=c.dataset.notifAct;!p||!g||t.onActNotification(p,g==="snooze"?{action:"snooze",snooze_hours:24}:{action:g})})})}function jt(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,mobileSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,monInvoiceDrafts:null,monOpsTab:"ap",monArAging:null,monBankRecon:null,planMode:"forecast",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,planLiveSyncResult:null,planLiveSyncBusy:!1,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",openPeriodBasis:"prorata",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:Tn(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0,repWaPanelOpen:!1,repWaApproved:!1,repWaPreview:null,demoStatus:null,onboardingStatus:null,onboardingSubmitting:!1,adminTab:"users",adminUsers:[],adminEntities:[],adminLoading:!1,adminLlmConfig:null,adminLlmLoading:!1,adminLlmSaving:!1,adminLlmTesting:!1,adminLlmTestResult:null,adminAlertEntityId:"",adminWaSavingUserId:null,adminUserSavingId:null,adminEditingScopeUserId:null,adminScheduler:null,adminSchedulerLoading:!1,adminSchedulerSaving:!1,adminSchedulerRunningJob:null,adminSchedulerDryRun:!0,adminBotStatus:null,adminBotStatusLoading:!1,notifDrawerOpen:!1,notifStatusFilter:"unread",notifCategoryFilter:"all",notifUnreadCount:0,notifItems:[],notifLoading:!1,notifEvaluating:!1,alertRulesCanEdit:!1,alertRules:[],alertRulesLoading:!1,alertRulesSaving:!1,waBinding:null,contextSummary:null,contextSummaryLoading:!1,contextSummaryCollapsed:!1,closeChecklistCollapsed:!1,drilldownOpen:!1,drilldownLoading:!1,drilldownData:null,closeChecklist:null}}function ia(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Ke(e,a){var n;const t=ia(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function In(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Kt(e){return["monthly","quarterly","annual"]}const Fn=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function Ot(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function jn(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Kn(e,a,t){var o,d,c,p,g,S;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${s(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `;const l=C=>{e.querySelectorAll("[data-wiz-panel]").forEach(u=>{u.style.display=Number(u.dataset.wizPanel)===C?"":"none"}),e.querySelectorAll("[data-wiz-pill]").forEach(u=>{const v=Number(u.dataset.wizPill);u.classList.toggle("is-active",v===C),u.classList.toggle("is-done",v<C)})},r=()=>{const C=[];return e.querySelectorAll("[data-onb-row]").forEach(u=>{const v=m=>{var b;return((b=u.querySelector(`[data-onb-f="${m}"]`))==null?void 0:b.value.trim())??""},_=v("entity_id"),A=v("entity_name");if(!_||!A)return;const k=v("entity_level")==="branch"?"branch":"unit",w=k==="branch"&&v("parent_entity_id")||null,y=v("reporting_scope")==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",h=v("wa_aliases").split(",").map(m=>m.trim().toLowerCase()).filter(Boolean);C.push({entity_id:_,entity_name:A,sector:v("sector")||"other_sector",entity_level:k,parent_entity_id:w,reporting_scope:y,min_cash_floor_days:14,wa_aliases:h,erp_branch_code:v("erp_branch_code")||null})}),C};(o=e.querySelector("#btn-onb-next-1"))==null||o.addEventListener("click",()=>{l(2)}),(d=e.querySelector("#btn-onb-back-2"))==null||d.addEventListener("click",()=>l(1)),(c=e.querySelector("#btn-onb-next-2"))==null||c.addEventListener("click",()=>{var k,w,y;const C=((k=e.querySelector("#onb-company-id"))==null?void 0:k.value.trim())??"",u=((w=e.querySelector("#onb-company-name"))==null?void 0:w.value.trim())??"",v=((y=e.querySelector("#onb-admin-user"))==null?void 0:y.value.trim())??"",_=r(),A=e.querySelector("#onb-review-summary");A&&(A.innerHTML=`
        <p style="margin:0 0 6px 0;"><strong>Perusahaan:</strong> ${s(u)} (${s(C)})</p>
        <p style="margin:0 0 6px 0;"><strong>Administrator:</strong> ${s(v)}</p>
        <p style="margin:0;"><strong>Entitas Awal (${_.length}):</strong> ${_.map(h=>`${s(h.entity_name)} [${h.entity_level==="branch"?"Cabang":"Unit"}]`).join(", ")||"Belum ada entitas"}</p>
      `),l(3)}),(p=e.querySelector("#btn-onb-back-3"))==null||p.addEventListener("click",()=>l(2)),(g=e.querySelector("#btn-onb-add-entity"))==null||g.addEventListener("click",()=>{const C=e.querySelector("#onb-entities-list"),u=C==null?void 0:C.querySelector("[data-onb-row]");if(!C||!u)return;const v=u.cloneNode(!0),_=C.querySelectorAll("[data-onb-row]").length;v.dataset.onbRow=String(_),v.querySelectorAll("[data-onb-f]").forEach(A=>{A.tagName==="INPUT"&&(A.value="")}),C.appendChild(v)}),(S=e.querySelector("#onboarding-form"))==null||S.addEventListener("submit",async C=>{var y,h,m,b,$,P;C.preventDefault();const u=((y=e.querySelector("#onb-company-id"))==null?void 0:y.value.trim())??"",v=((h=e.querySelector("#onb-company-name"))==null?void 0:h.value.trim())??"",_=((m=e.querySelector("#onb-admin-user"))==null?void 0:m.value.trim())??"",A=((b=e.querySelector("#onb-admin-name"))==null?void 0:b.value.trim())??"",k=(($=e.querySelector("#onb-admin-pass"))==null?void 0:$.value)??"",w=r();await((P=t.onBootstrapOnboarding)==null?void 0:P.call(t,{company_id:u,company_name:v,currency_code:"IDR",fiscal_year_start_month:1,admin_username:_,admin_full_name:A,admin_password:k,entities:w}))})}function On(e,a,t){var r,o,d;const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${s(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `,(o=e.querySelector("#btn-demo-cfo"))==null||o.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"cfo")}),(d=e.querySelector("#btn-demo-analyst"))==null||d.addEventListener("click",()=>{var c;(c=t.onDemoLogin)==null||c.call(t,"analyst")});const l=e.querySelector("#login-form");l==null||l.addEventListener("submit",async c=>{c.preventDefault();const p=e.querySelector("#inp-username"),g=e.querySelector("#inp-password"),S=e.querySelector("#btn-login-submit"),C=(p==null?void 0:p.value.trim())??"",u=(g==null?void 0:g.value)??"";if(C.length<2||u.length<6){const v=e.querySelector(".feedback-banner");if(v)v.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const _=document.createElement("div");_.className="feedback-banner is-error",_.setAttribute("role","alert"),_.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",l.before(_)}p==null||p.focus();return}S&&(S.disabled=!0,S.textContent="Memverifikasi sesi..."),await t.onLogin(C,u)})}function Un(e,a,t,n,l=!1){var T,j,J,ne,X,te,U,H,le,pe,F;const r=a.session;if(!r){if(a.onboardingStatus&&!a.onboardingStatus.initialized&&!((T=a.demoStatus)!=null&&T.demo_enabled)){Kn(e,a,t);return}On(e,a,t);return}const o=ia(a),d=Kt(),c=o&&o.periods.length>0?o.periods:Fn,p=Tt(c,a.cycle),g=a.activeTab==="monitoring",S=a.activeTab==="planning",C=a.activeTab==="admin",u=((j=a.workspace)==null?void 0:j.report.checks)??[],v=u.filter(E=>E.passed).length,_=g?`<span class="badge is-ok">Rentang aktif: ${s($e(a.monStartDate))} s.d. ${s($e(a.monEndDate))}</span>`:S?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:u.length>0?`<span class="badge ${(J=a.workspace)!=null&&J.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${v}/${u.length}${(ne=a.workspace)!=null&&ne.report.ready?" Cocok":""}</span>`:`<span class="badge">${s(Ea(a.cycle))}</span>`,A=E=>E.is_group||E.entity_level==="group"?"Grup":E.entity_level==="branch"?E.reporting_scope==="pnl_cash_only"?"Cabang | L/R & Kas":"Cabang":E.has_children&&(E.children_count??0)>0?`Unit | ${E.children_count} Cabang`:"Unit",k=r.scopes.map(E=>{const G=E.company_id===a.companyId&&E.entity_id===a.entityId;return`
        <button type="button" class="unit-opt${E.entity_level==="branch"?" is-branch":""}" role="menuitemradio" data-popover-scope="${s(E.company_id)}::${s(E.entity_id)}" aria-checked="${G}">
          <span class="unit-opt-name">${s(E.entity_name)}</span>
          <span class="badge ${G?"is-ok":""}">${s(A(E))}</span>
        </button>
      `}).join(""),w=p.map(E=>`<option value="${s(E.value)}" ${E.value===a.period?"selected":""}>${s(E.label)}</option>`).join(""),y=d.map(E=>`<button type="button" class="seg-btn" data-ctx-cycle="${E}" aria-pressed="${E===a.cycle}">${s(Ea(E))}</button>`).join(""),h=g||S||C?`<div class="ctx-right">${_}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${y}</div>
        </div>
        <div class="field">
          <label for="ctx-period">Periode</label>
          <select id="ctx-period">${w}</select>
        </div>
        <div class="ctx-right">${_}</div>
      </div>
    `,m=C?`Pengaturan Operator, RBAC 5 Tingkat, dan Profil Entitas Bisnis | ${r.company_id}`:g?`${(o==null?void 0:o.entity_name)??a.entityId} | Rentang ${$e(a.monStartDate)} s.d. ${$e(a.monEndDate)}`:S?`${(o==null?void 0:o.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(o==null?void 0:o.entity_name)??a.entityId} | ${Ba(a.period,a.cycle)} | Siklus ${Ea(a.cycle)}`,b=a.feedback?`is-${a.feedback.tone}`:"",$=a.feedback?`<div class="feedback-banner ${b}" role="status" aria-live="polite" aria-atomic="true"><span>${s(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',P={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",reporting:"Laporan Resmi Direksi",admin:"Pengaturan Admin dan Entitas"},I=r.scopes.map(E=>{const G=E.company_id===a.companyId&&E.entity_id===a.entityId,z=E.entity_level==="branch";return`<button type="button" class="btn ${G?"btn-primary":""}${z?" is-branch":""}" style="width:100%; justify-content:space-between;${z?" padding-left:24px;":""}" data-sheet-scope="${s(E.company_id)}::${s(E.entity_id)}"><span>${s(E.entity_name)}</span><span>${s(A(E))}</span></button>`}).join("");e.innerHTML=`
    <div class="app-canvas-shell" id="app-shell">
      <header class="focus-nav" role="banner">
        <div class="focus-nav-inner">
          <div class="focus-brand">
            <div class="brand-mark" aria-hidden="true">vF</div>
            <div>
              <span class="brand-name">veriFAT</span>
              <span class="brand-sub">${s(r.company_id)}</span>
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
            ${Rn(a)}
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
                  ${k}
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
            <h1>${s(P[a.activeTab])}</h1>
            <p class="subline">${s(m)}</p>
          </div>
          ${h}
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
      <button type="button" class="mob-btn" data-ws="analyst" aria-selected="${a.activeTab==="analyst"}">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${a.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Unit</button>
    </nav>

    ${Dn(a)}

    <div class="sheet-backdrop ${a.mobileSheetOpen?"is-open":""}" id="sheet-backdrop" aria-hidden="${!a.mobileSheetOpen}"></div>
    <div class="mobile-sheet ${a.mobileSheetOpen?"is-open":""}" id="mobile-unit-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-sheet-title" aria-hidden="${!a.mobileSheetOpen}">
      <div class="card-head">
        <h2 id="mob-sheet-title">Pilih Entitas Bisnis</h2>
        <button type="button" class="btn" id="btn-close-sheet">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${I}
      </div>
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span class="subline">${s(r.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `,(X=e.querySelector("#btn-unit-popover"))==null||X.addEventListener("click",E=>{E.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(te=e.querySelector("#btn-logout"))==null||te.addEventListener("click",()=>void t.onLogout()),(U=e.querySelector("#btn-mob-logout"))==null||U.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(E=>{E.addEventListener("click",()=>{const G=E.dataset.ws;t.onSelectTab(G)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(E=>{E.addEventListener("click",()=>{const G=E.dataset.popoverScope??E.dataset.sheetScope??"",[z,se]=G.split("::");z&&se&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(z,se))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(E=>{E.addEventListener("click",()=>{const G=E.dataset.ctxCycle;G&&t.onSelectCycle(G)})}),(H=e.querySelector("#ctx-period"))==null||H.addEventListener("change",E=>{t.onSelectPeriod(E.target.value)}),(le=e.querySelector("#btn-mob-sheet"))==null||le.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(pe=e.querySelector("#btn-close-sheet"))==null||pe.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(F=e.querySelector("#sheet-backdrop"))==null||F.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),Mn(e,a,t);const D=e.querySelector("#workspace-slot");D&&n(D)}const rt=["read","edit","approve","run","publish"],qn=[{value:"auto",label:"Otomatis (sesuai hak akses)"},{value:"executive",label:"Direktur / Eksekutif (Selalu ringkasan seluruh entitas)"},{value:"unit_manager",label:"Kepala / Manajer Unit (Unit + cabang anak)"},{value:"branch_head",label:"Kepala Cabang (Fokus operasional cabang)"}],Nn=[{key:"daily_cash",field:"digest_daily_cash",label:"Kas Harian"},{key:"urgent_bills",field:"digest_urgent_bills",label:"Tagihan Jatuh Tempo & AP/AR"},{key:"weekly_cash",field:"digest_weekly_cash",label:"Ringkasan Kas Mingguan"},{key:"monthly_report",field:"digest_monthly_report",label:"Laporan Tutup Buku Bulanan"}];function Hn(e){return e==="branch_head"?{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!1}:{digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0}}function Gn(e){if(e.wa_preferences)return e.wa_preferences;const a=e.scopes.some(n=>n.is_group_scope),t=e.scopes.length;return{recipient_role_profile:"auto",digest_daily_cash:!0,digest_urgent_bills:!0,digest_weekly_cash:!0,digest_monthly_report:!0,effective_mode:a||t>1?"multi":"single",effective_entity_count:t}}function zn(e){const a=e.filter(r=>(r.entity_level??"unit")!=="branch"),t=e.filter(r=>r.entity_level==="branch"),n=[];for(const r of a){n.push({item:r,isBranch:!1});for(const o of t.filter(d=>d.parent_entity_id===r.entity_id))n.push({item:o,isBranch:!0})}const l=new Set(n.map(r=>r.item.entity_id));for(const r of e)l.has(r.entity_id)||n.push({item:r,isBranch:r.entity_level==="branch"});return n}function ot(e){const{companyId:a,sortedEntities:t,inputName:n,selectedIds:l,extraAttr:r=""}=e,o=[`<label class="adm-scope-check is-group">
      <input type="checkbox" name="${s(n)}" value="${s(a)}" data-is-group="1" data-level="group" ${r} ${l.has(a)?"checked":""}>
      <span>Konsolidasi Grup (${s(a)})</span>
    </label>`];for(const{item:d,isBranch:c}of t){const p=d.entity_level??"unit",g=d.parent_entity_id??"";o.push(`<label class="adm-scope-check ${c?"is-branch":""}">
        <input type="checkbox" name="${s(n)}" value="${s(d.entity_id)}" data-level="${s(p)}" data-parent="${s(g)}" ${r} ${l.has(d.entity_id)?"checked":""}>
        <span>${c?"|-- ":""}${s(d.entity_name)} (${s(d.entity_id)})</span>
      </label>`)}return`<div class="adm-scope-picker">${o.join("")}</div>`}const Ut=["ap_due_urgent","ar_due_urgent","cash_floor_warning","spend_price_spike","daily_digest"],Wn={ap_due_urgent:{title:"Pengingat Utang Pemasok (AP)",desc:"Memantau faktur pemasok lewat tempo atau mendekati tanggal jatuh tempo.",thrLabel:"Ambang Jatuh Tempo (Hari)"},ar_due_urgent:{title:"Pengingat Piutang Klien (AR)",desc:"Memantau piutang klien mendekati jatuh tempo atau melewati termin.",thrLabel:"Ambang Penagihan (Hari)"},cash_floor_warning:{title:"Peringatan Batas Aman Kas 14 Hari",desc:"Memicu peringatan bila saldo kas likuid mendekati batas minimum kas.",thrLabel:"Batas Minimum Kas (Hari)"},spend_price_spike:{title:"Deteksi Lonjakan Biaya >5%",desc:"Mendeteksi kenaikan biaya bahan baku atau operasional di atas ambang persen.",isPct:!0,thrLabel:"Ambang Kenaikan (%)"},daily_digest:{title:"Ringkasan Harian & Eliminasi Grup",desc:"Rekap posisi kas harian, jatuh tempo besok, dan status eliminasi grup.",thrLabel:"Jendela Rekap (Hari)"}};function Vn(e){const a=new Map(e.map(t=>[t.rule_key,t]));return Ut.map(t=>{const n=a.get(t);return n||{rule_key:t,enabled:!0,schedule_wib:t==="spend_price_spike"||t==="daily_digest"?"17:30":"08:00",threshold_days:t==="cash_floor_warning"?14:t==="daily_digest"?1:t==="spend_price_spike"?null:7,threshold_pct:t==="spend_price_spike"?"5.00":null,channels:["web","whatsapp"]}})}const Yn=[{value:1,label:"Senin"},{value:2,label:"Selasa"},{value:3,label:"Rabu"},{value:4,label:"Kamis"},{value:5,label:"Jumat"},{value:6,label:"Sabtu"},{value:7,label:"Minggu"}],dt={sync:"Sinkronisasi Data",daily_alerts:"Pengingat Harian",weekly_digest:"Ringkasan Mingguan",monthly_digest:"Ringkasan Bulanan"},Jn={ok:{label:"Selesai",cls:"is-ok"},skipped:{label:"Dilewati",cls:"is-warn"},warning:{label:"Peringatan",cls:"is-warn"},error:{label:"Galat",cls:"is-danger"}};function ct(e){return e?String(e).slice(0,19).replace("T"," "):"n.a."}function Xn(e,a,t){var de,L,B,ee,ce,ye,xe,we,Se,Pe,De,He,Ye,Ge,sa,la;if(!((de=a.session)!=null&&de.is_admin)){e.innerHTML='<div class="state-box" role="alert"><p>Halaman Admin hanya tersedia bagi operator dengan hak persetujuan dan penerbitan tingkat grup.</p></div>';return}const n=a.session.company_id,l=a.adminEntities,r=a.adminUsers,o=zn(l),d=new Map(l.map(f=>[f.entity_id,f])),c=((L=o.find(f=>!f.isBranch&&f.item.is_active))==null?void 0:L.item)??((B=o.find(f=>!f.isBranch))==null?void 0:B.item)??l[0],p=new Set(c?[c.entity_id]:[n]),g=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Operator dan Hak Akses (RBAC)</h2>
          <p class="subline">Kelola akun operator, cakupan multi-entitas (grup, unit, dan cabang), dan izin 5 tingkat secara terpusat.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-reload" ${a.adminLoading?"disabled":""}>Muat Ulang</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Operator</th>
              <th>Cakupan &amp; Izin</th>
              <th>Status</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${r.map(f=>{var Z;const K=f.scopes.map(ue=>{var Ae;const Ee=ue.is_group_scope?"Konsolidasi Grup":((Ae=d.get(ue.entity_id))==null?void 0:Ae.entity_name)||ue.entity_id;return`<div class="adm-scope-line"><strong>${s(Ee)}</strong>: ${s(ue.permissions.join(", "))}</div>`}),Y=f.user_id===((Z=a.session)==null?void 0:Z.user_id),R=!f.is_demo&&a.adminEditingScopeUserId===f.user_id,N=a.adminUserSavingId===f.user_id,ae=f.is_demo?'<span class="badge">Akun Demo</span>':f.is_active?'<span class="badge is-ok">Aktif</span>':'<span class="badge is-danger">Nonaktif</span>',W=f.is_demo?'<span class="subline">Terkunci sistem</span>':`<div class="adm-wa-row-actions">
                      <button type="button" class="btn btn-soft" data-edit-user-scopes="${s(f.user_id)}" aria-label="Atur cakupan untuk ${s(f.full_name)}" ${N?"disabled":""}>${R?"Tutup Cakupan":"Atur Cakupan"}</button>
                      ${Y?'<span class="subline">Akun aktif Anda</span>':`<button type="button" class="btn" data-toggle-user="${s(f.user_id)}" data-next-active="${String(!f.is_active)}" aria-label="${f.is_active?"Nonaktifkan":"Aktifkan"} operator ${s(f.full_name)}" ${N?"disabled":""}>${f.is_active?"Nonaktifkan":"Aktifkan"}</button>`}
                    </div>`,oe=new Set(f.scopes.map(ue=>ue.entity_id)),re=new Set(f.scopes.flatMap(ue=>ue.permissions));re.add("read");const fe=R?`<tr class="adm-scope-editor-row" data-adm-scope-editor="${s(f.user_id)}">
                      <td colspan="4">
                        <div class="adm-scope-editor-box">
                          <div class="adm-scope-editor-head">
                            <div>
                              <strong>Atur Cakupan &amp; Hak Akses: ${s(f.full_name)}</strong>
                              <div class="subline">Pilih konsolidasi grup, unit bisnis, atau cabang yang diizinkan untuk operator ini.</div>
                            </div>
                          </div>
                          ${ot({companyId:n,sortedEntities:o,inputName:`adm-edit-scope-entity-${f.user_id}`,selectedIds:oe,extraAttr:`data-edit-scope-ent="${s(f.user_id)}"`})}
                          <div class="adm-perm-row">
                            <span class="field-label">Izin RBAC:</span>
                            ${rt.map(ue=>`<label class="adm-perm-item"><input type="checkbox" name="adm-edit-scope-perm-${s(f.user_id)}" value="${ue}" ${re.has(ue)?"checked":""} ${ue==="read"?"disabled":""}> <span>${ue}</span></label>`).join("")}
                          </div>
                          ${Y?'<p class="subline" style="margin:6px 0 0;">Perlindungan diri: izin approve dan publish pada Konsolidasi Grup untuk akun Anda sendiri tetap dipertahankan.</p>':""}
                          <div class="adm-wa-row-actions" style="margin-top:10px;">
                            <button type="button" class="btn btn-primary" data-save-user-scopes="${s(f.user_id)}" aria-label="Simpan cakupan untuk ${s(f.full_name)}" ${N?"disabled":""}>${N?"Menyimpan...":"Simpan Cakupan"}</button>
                            <button type="button" class="btn" data-cancel-user-scopes="${s(f.user_id)}" ${N?"disabled":""}>Batal</button>
                          </div>
                        </div>
                      </td>
                    </tr>`:"";return`
                  <tr data-adm-user-row="${s(f.user_id)}">
                    <td>
                      <strong>${s(f.full_name)}</strong>
                      <div class="subline">${s(f.username)}</div>
                    </td>
                    <td style="font-size:0.82rem;">${K.length?K.join(""):"-"}</td>
                    <td>${ae}</td>
                    <td>${W}</td>
                  </tr>
                  ${fe}
                `}).join("")}
          </tbody>
        </table>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Tambah Operator Baru</h2>
          <p class="subline">Sandi minimal 6 karakter dan disimpan menggunakan hashing scrypt. Pilih prasetel tupoksi atau centang entitas secara manual.</p>
        </div>
      </div>
      <form id="form-admin-create-user" class="adm-create-user-form">
        <div class="adm-create-user-top">
          <div class="field">
            <label for="adm-username">Nama Pengguna</label>
            <input id="adm-username" type="text" required minlength="2" maxlength="80" placeholder="contoh: analis_ritel">
          </div>
          <div class="field">
            <label for="adm-fullname">Nama Lengkap</label>
            <input id="adm-fullname" type="text" required minlength="2" maxlength="120" placeholder="Nama operator">
          </div>
          <div class="field">
            <label for="adm-password">Kata Sandi</label>
            <input id="adm-password" type="password" required minlength="6" maxlength="128" placeholder="Minimal 6 karakter">
          </div>
          <div class="field">
            <label for="adm-role-preset">Prasetel Tupoksi</label>
            <select id="adm-role-preset">
              <option value="custom">Atur Manual</option>
              <option value="direksi">Direktur / Eksekutif</option>
              <option value="manajer_unit">Kepala / Manajer Unit</option>
              <option value="kepala_cabang">Kepala Cabang</option>
              <option value="analis">Analis Keuangan</option>
            </select>
          </div>
        </div>
        <div class="field" id="adm-scope-picker-wrap">
          <span class="field-label">Cakupan Entitas &amp; Cabang (Multi-Pilih)</span>
          ${ot({companyId:n,sortedEntities:o,inputName:"adm-scope-entity",selectedIds:p})}
        </div>
        <div class="adm-create-user-foot">
          <div class="field" style="min-width:240px;">
            <span class="field-label">Izin RBAC</span>
            <div class="adm-perm-row">
              ${rt.map(f=>`<label class="adm-perm-item"><input type="checkbox" name="adm-perm" value="${f}" ${f==="read"?"checked disabled":""}> <span>${f}</span></label>`).join("")}
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Simpan Operator</button>
        </div>
      </form>
    </article>
  `,S=l.filter(f=>(f.entity_level??"unit")!=="branch"),C=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Entitas Bisnis (Unit &amp; Cabang)</h2>
          <p class="subline">Setiap perubahan entitas otomatis tersinkron ke berkas konfigurasi, PostgreSQL, dan tabel dim_entity DuckDB.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-reload" ${a.adminLoading?"disabled":""}>Muat Ulang</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Entitas &amp; Jenjang</th>
              <th>Sektor &amp; Cakupan</th>
              <th>Kode ERP &amp; Alias WA</th>
              <th class="num">Lantai Kas (Hari)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${o.map(({item:f,isBranch:K})=>{const Y=f.reporting_scope==="pnl_cash_only"?"Laba Rugi & Kas":"5 Laporan Penuh",R=(f.wa_aliases??[]).join(", ");return`
              <tr>
                <td style="${K?"padding-left:28px;":""}">
                  <strong>${K?"- ":""}${s(f.entity_name)}</strong>
                  <div class="subline">${s(f.entity_id)} | ${K?`Cabang dari ${s(f.parent_entity_id||"-")}`:"Unit Bisnis"}</div>
                </td>
                <td>
                  <span>${s(f.sector)}</span>
                  <div class="subline">${s(Y)}</div>
                </td>
                <td style="font-size:0.8rem;">
                  <div>ERP: <strong>${s(f.erp_branch_code||"-")}</strong></div>
                  <div class="subline">${s(R||"Belum ada alias WA")}</div>
                </td>
                <td class="num">${f.min_cash_floor_days} hari</td>
                <td><span class="badge ${f.is_active?"is-ok":"is-warn"}">${f.is_active?"Aktif":"Nonaktif"}</span></td>
              </tr>
            `}).join("")}
          </tbody>
        </table>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Tambah atau Perbarui Entitas Bisnis</h2>
          <p class="subline">Kelola unit bisnis dan cabang (lengkap 5 Laporan atau Laba Rugi dan Kas) beserta alias Bot WhatsApp.</p>
        </div>
      </div>
      <form id="form-admin-upsert-entity" class="filter-bar" style="align-items:flex-end;">
        <div class="field">
          <label for="adm-ent-id">ID Entitas (huruf kecil &amp; garis bawah)</label>
          <input id="adm-ent-id" type="text" required pattern="[a-z0-9_]{3,64}" placeholder="contoh: bu_04_coffee_barat">
        </div>
        <div class="field">
          <label for="adm-ent-name">Nama Lengkap Entitas</label>
          <input id="adm-ent-name" type="text" required minlength="2" maxlength="120" placeholder="Kedai Kopi Cabang Barat">
        </div>
        <div class="field">
          <label for="adm-ent-sector">Sektor Usaha</label>
          <input id="adm-ent-sector" type="text" required minlength="2" maxlength="60" placeholder="fnb_hospitality / retail_trading">
        </div>
        <div class="field">
          <label for="adm-ent-level">Jenjang</label>
          <select id="adm-ent-level">
            <option value="unit" selected>Unit Bisnis</option>
            <option value="branch">Cabang (di bawah Unit)</option>
          </select>
        </div>
        <div class="field" id="adm-ent-parent-wrap" style="display:none;">
          <label for="adm-ent-parent">Unit Induk</label>
          <select id="adm-ent-parent">
            <option value="">Pilih Unit Induk...</option>
            ${S.map(f=>`<option value="${s(f.entity_id)}">${s(f.entity_name)} (${s(f.entity_id)})</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="adm-ent-scope">Cakupan Laporan</label>
          <select id="adm-ent-scope">
            <option value="full_5_fat" selected>5 Laporan FAT Penuh</option>
            <option value="pnl_cash_only">Laba Rugi &amp; Kas Saja</option>
          </select>
        </div>
        <div class="field">
          <label for="adm-ent-erp-code">Kode Cabang ERP (Opsional)</label>
          <input id="adm-ent-erp-code" type="text" maxlength="64" placeholder="contoh: KOPI-BRT">
        </div>
        <div class="field" style="min-width:220px;">
          <label for="adm-ent-wa-aliases">Alias Bot WA (pisahkan koma)</label>
          <input id="adm-ent-wa-aliases" type="text" maxlength="240" placeholder="kopi barat, cabang barat">
        </div>
        <div class="field">
          <label for="adm-ent-floor">Lantai Kas Aman (Hari)</label>
          <input id="adm-ent-floor" type="number" min="14" max="180" value="14">
        </div>
        <button type="submit" class="btn btn-primary">Simpan Entitas</button>
      </form>
    </article>
  `,u=a.adminLlmConfig,v=(u==null?void 0:u.provider)??"gemini",_=(u==null?void 0:u.model_name)??(v==="gemini"?"gemini-2.5-flash-lite":v==="ollama"?"qwen2.5:7b":"python-decimal-template"),A=(u==null?void 0:u.base_url)??"http://127.0.0.1:11434/v1",k=(u==null?void 0:u.timeout_sec)??15,w=(u==null?void 0:u.max_daily_calls)??250,y=!!(u!=null&&u.has_api_key),h=a.adminLlmTestResult,m=a.adminLlmLoading&&!u?ea(5,"Memuat konfigurasi penyedia LLM..."):`
      <div class="llm-grid">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>Konfigurasi Penyedia LLM Perusahaan</h2>
              <p class="subline">Kunci API dienkripsi Fernet di PostgreSQL dan tidak pernah dikirim ulang dalam bentuk teks polos ke peramban.</p>
            </div>
            <button type="button" class="btn" id="btn-admin-reload" ${a.adminLoading||a.adminLlmLoading?"disabled":""}>Muat Ulang</button>
          </div>

          <form id="form-admin-llm" style="display:flex; flex-direction:column; gap:14px;" novalidate>
            <div class="provider-cards" role="radiogroup" aria-label="Pilih penyedia LLM">
              <label class="provider-card ${v==="gemini"?"is-selected":""}">
                <input type="radio" name="adm-llm-provider" value="gemini" ${v==="gemini"?"checked":""}>
                <div class="provider-card-head">
                  <strong>Gemini Google AI Studio</strong>
                  <span class="badge is-ok">Utama</span>
                </div>
                <span class="subline" style="margin:0; font-size:0.75rem;">API resmi via header x-goog-api-key.</span>
              </label>

              <label class="provider-card ${v==="ollama"?"is-selected":""}">
                <input type="radio" name="adm-llm-provider" value="ollama" ${v==="ollama"?"checked":""}>
                <div class="provider-card-head">
                  <strong>Ollama Lokal</strong>
                  <span class="badge is-accent">Cadangan</span>
                </div>
                <span class="subline" style="margin:0; font-size:0.75rem;">Berjalan privat melalui /v1/chat/completions.</span>
              </label>

              <label class="provider-card ${v==="deterministic"?"is-selected":""}">
                <input type="radio" name="adm-llm-provider" value="deterministic" ${v==="deterministic"?"checked":""}>
                <div class="provider-card-head">
                  <strong>Deterministik Saja</strong>
                  <span class="badge">Tanpa LLM</span>
                </div>
                <span class="subline" style="margin:0; font-size:0.75rem;">Templat Python Decimal murni tanpa API luar.</span>
              </label>
            </div>

            <div class="llm-form-grid">
              <div class="field">
                <label for="adm-llm-model">Nama Model</label>
                <input id="adm-llm-model" type="text" value="${s(_)}" placeholder="gemini-2.5-flash-lite atau qwen2.5:7b" ${v==="deterministic"?"disabled":""}>
              </div>

              <div class="field">
                <label for="adm-llm-baseurl">Base URL Ollama</label>
                <input id="adm-llm-baseurl" type="url" value="${s(A)}" placeholder="http://127.0.0.1:11434/v1" ${v!=="ollama"?"disabled":""}>
              </div>
            </div>

            <div class="field">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                <label for="adm-llm-apikey">Kunci API Penyedia (Opsional untuk mengganti)</label>
                <span class="badge ${y?"is-ok":"is-warn"}">${y?`Tersimpan (${s((u==null?void 0:u.api_key_masked)||"Fernet")})`:"Belum Ada Kunci"}</span>
              </div>
              <input id="adm-llm-apikey" type="password" autocomplete="off" placeholder="${y?"Kosongkan bila tidak ingin mengubah kunci tersimpan":"Masukkan kunci API Google AI Studio"}" ${v!=="gemini"?"disabled":""}>
              ${y?`<label style="display:inline-flex; align-items:center; gap:6px; font-size:0.78rem; margin-top:4px;">
                      <input type="checkbox" id="adm-llm-clear-key">
                      <span>Hapus kunci API tersimpan saat menyimpan konfigurasi</span>
                    </label>`:""}
            </div>

            <div class="llm-form-grid">
              <div class="field">
                <label for="adm-llm-timeout">Batas Waktu (Detik)</label>
                <input id="adm-llm-timeout" type="number" min="3" max="120" value="${k}">
              </div>
              <div class="field">
                <label for="adm-llm-quota">Batas Panggilan Harian</label>
                <input id="adm-llm-quota" type="number" min="0" max="100000" value="${w}">
              </div>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap; padding-top:4px;">
              <button type="button" class="btn btn-soft" id="btn-admin-llm-test" ${a.adminLlmTesting||a.adminLlmSaving?"disabled":""}>
                ${a.adminLlmTesting?"Menguji Koneksi...":"Uji Koneksi LLM"}
              </button>
              <button type="submit" class="btn btn-primary" id="btn-admin-llm-save" ${a.adminLlmSaving?"disabled":""}>
                ${a.adminLlmSaving?"Menyimpan...":"Simpan Konfigurasi LLM"}
              </button>
            </div>
          </form>
        </article>

        <aside class="llm-diag-panel" aria-labelledby="adm-llm-diag-title">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <h3 id="adm-llm-diag-title" style="margin:0; font-size:0.94rem;">Status Diagnostik &amp; Keamanan</h3>
            <span class="badge ${h?h.ok?"is-ok":"is-danger":"is-accent"}">
              ${h?h.ok?"Terhubung":"Perlu Perhatian":"Siap Diuji"}
            </span>
          </div>
          <div class="llm-kv"><span>Penyedia Tersimpan</span><strong>${s(v)}</strong></div>
          <div class="llm-kv"><span>Model Tersimpan</span><strong>${s(_)}</strong></div>
          <div class="llm-kv"><span>Enkripsi Kunci API</span><strong>Fernet (PostgreSQL)</strong></div>
          <div class="llm-kv"><span>Latensi Uji Terakhir</span><strong>${h?`${h.latency_ms} ms`:"n.a."}</strong></div>
          <div class="llm-kv" style="border-bottom:0;"><span>Fallback Deterministik</span><strong>Otomatis Siaga</strong></div>
          <div class="llm-diag-msg" id="adm-llm-test-msg">
            ${s(h?h.message:"Klik tombol Uji Koneksi LLM untuk memeriksa kesiapan penyedia aktif tanpa mengganggu fallback deterministik.")}
          </div>
        </aside>
      </div>
    `,b=a.adminAlertEntityId||((ee=l[0])==null?void 0:ee.entity_id)||a.entityId||n,$=Vn(a.alertRules),P=a.alertRulesCanEdit&&!a.session.is_demo,I=r.filter(f=>!f.is_demo),D=a.adminScheduler,T=D==null?void 0:D.settings,j=a.adminSchedulerSaving||!!a.adminSchedulerRunningJob,J=((D==null?void 0:D.recent_logs)??[]).slice(0,10),ne=`
    <article class="card" style="margin-bottom:16px;">
      <div class="card-head">
        <div>
          <h2>Status Penjadwal Otomatis (WIB)</h2>
          <p class="subline">Kendalikan sinkronisasi transaksi harian serta pengiriman otomatis pengingat harian, mingguan, dan bulanan berbasis zona waktu Asia/Jakarta.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-sched-reload" ${a.adminSchedulerLoading?"disabled":""}>
          ${a.adminSchedulerLoading?"Memuat...":"Segarkan Status"}
        </button>
      </div>

      ${a.adminSchedulerLoading&&!D?ea(4,"Memuat status penjadwal otomatis WIB..."):D&&T?`
              <div class="adm-sched-status-strip">
                <div class="adm-sched-pill">
                  <span class="subline">Penjadwal WIB</span>
                  <span class="badge ${D.scheduler_running&&T.enabled?"is-ok":"is-warn"}">
                    ${D.scheduler_running&&T.enabled?"Aktif Berjalan":T.enabled?"Siap (Latar Nonaktif)":"Nonaktif"}
                  </span>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Pekerja DuckDB</span>
                  <span class="badge ${D.sync_worker.last_status==="error"?"is-danger":"is-ok"}">
                    ${s(D.sync_worker.running?"Aktif":"Siaga")} (${D.sync_worker.interval_minutes} mnt)
                  </span>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Waktu Server WIB</span>
                  <strong class="num" style="font-size:0.84rem;">${s(ct(D.now_wib))}</strong>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">WA Bulanan Direksi</span>
                  <span class="badge ${D.board_delivery_enabled?"is-ok":"is-warn"}">
                    ${D.board_delivery_enabled?"Diizinkan":"Ditahan Env"}
                  </span>
                </div>
              </div>

              <div class="adm-sched-summary-grid">
                <div class="adm-sched-summary-item"><span>Sinkronisasi</span><strong>${s(D.schedule_summary.sync)}</strong></div>
                <div class="adm-sched-summary-item"><span>Harian</span><strong>${s(D.schedule_summary.daily_alerts)}</strong></div>
                <div class="adm-sched-summary-item"><span>Mingguan</span><strong>${s(D.schedule_summary.weekly_digest)}</strong></div>
                <div class="adm-sched-summary-item"><span>Bulanan (Terbit)</span><strong>${s(D.schedule_summary.monthly_digest)}</strong></div>
              </div>

              <form id="form-admin-scheduler" class="adm-sched-form">
                <div class="adm-sched-toggles">
                  <label class="ch-check">
                    <input type="checkbox" id="adm-sched-enabled" ${T.enabled?"checked":""} ${j?"disabled":""}>
                    <span>Aktifkan Penjadwal Otomatis WIB</span>
                  </label>
                  <label class="ch-check">
                    <input type="checkbox" id="adm-sched-wa-live" ${T.send_whatsapp_live?"checked":""} ${j?"disabled":""}>
                    <span>Kirim WhatsApp Nyata saat Jadwal Terpenuhi</span>
                  </label>
                </div>

                <div class="adm-sched-grid">
                  <div class="field">
                    <label for="adm-sched-sync-int">Interval Sinkronisasi (Menit)</label>
                    <input id="adm-sched-sync-int" type="number" min="15" max="60" step="5" value="${T.sync_interval_minutes}" ${j?"disabled":""}>
                  </div>

                  <div class="field">
                    <label for="adm-sched-weekly-day">Hari Ringkasan Mingguan</label>
                    <div style="display:flex; gap:8px; align-items:center;">
                      <input type="checkbox" id="adm-sched-weekly-en" aria-label="Aktifkan Ringkasan Mingguan" ${T.weekly_enabled?"checked":""} ${j?"disabled":""}>
                      <select id="adm-sched-weekly-day" style="flex:1;" ${j?"disabled":""}>
                        ${Yn.map(f=>`<option value="${f.value}" ${f.value===T.weekly_day_of_week?"selected":""}>${s(f.label)}</option>`).join("")}
                      </select>
                      <input id="adm-sched-weekly-time" type="time" value="${s(T.weekly_time_wib||"08:00")}" style="width:118px;" ${j?"disabled":""}>
                    </div>
                  </div>

                  <div class="field">
                    <label for="adm-sched-monthly-day">Tanggal Ringkasan Bulanan (1-28)</label>
                    <div style="display:flex; gap:8px; align-items:center;">
                      <input type="checkbox" id="adm-sched-monthly-en" aria-label="Aktifkan Ringkasan Bulanan" ${T.monthly_enabled?"checked":""} ${j?"disabled":""}>
                      <input id="adm-sched-monthly-day" type="number" min="1" max="28" value="${T.monthly_day_of_month}" style="width:88px;" ${j?"disabled":""}>
                      <input id="adm-sched-monthly-time" type="time" value="${s(T.monthly_time_wib||"08:30")}" style="width:118px;" ${j?"disabled":""}>
                    </div>
                  </div>
                </div>

                <div style="margin-top:12px; display:flex; justify-content:flex-end;">
                  <button type="submit" class="btn btn-primary" id="btn-save-scheduler" ${j?"disabled":""}>
                    ${a.adminSchedulerSaving?"Menyimpan...":"Simpan Jadwal"}
                  </button>
                </div>
              </form>

              <div class="adm-sched-run-bar">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:8px;">
                  <strong style="font-size:0.86rem;">Jalankan Sekarang</strong>
                  <label class="ch-check">
                    <input type="checkbox" id="adm-sched-dry-run" ${a.adminSchedulerDryRun?"checked":""} ${j?"disabled":""}>
                    <span>Mode Uji (Dry-Run, tanpa kirim WhatsApp keluar)</span>
                  </label>
                </div>
                <div class="adm-sched-run-actions">
                  ${["sync","daily_alerts","weekly_digest","monthly_digest"].map(f=>{const K=a.adminSchedulerRunningJob===f;return`<button type="button" class="btn btn-soft" data-adm-run-job="${f}" ${j?"disabled":""}>${K?"Menjalankan...":s(dt[f])}</button>`}).join("")}
                </div>
              </div>

              <div style="margin-top:14px;">
                <h3 style="font-size:0.88rem; margin:0 0 8px;">Riwayat Eksekusi Terakhir</h3>
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Waktu (UTC)</th>
                        <th>Pekerjaan</th>
                        <th>Pemicu</th>
                        <th>Status</th>
                        <th>Ringkasan</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${J.length===0?'<tr><td colspan="5" class="subline">Belum ada riwayat eksekusi penjadwal otomatis.</td></tr>':J.map(f=>{const K=Jn[f.status]??{label:f.status,cls:"is-warn"},Y=f.trigger_mode==="manual"?"Manual":"Terjadwal";return`
                                  <tr>
                                    <td class="num" style="white-space:nowrap;">${s(ct(f.finished_at||f.started_at))}</td>
                                    <td><strong>${s(dt[f.job_type]??f.job_type)}</strong>${f.entity_id?`<div class="subline">${s(f.entity_id)}</div>`:""}</td>
                                    <td>${s(Y)}</td>
                                    <td><span class="badge ${K.cls}">${s(K.label)}</span></td>
                                    <td>${s(f.summary)}</td>
                                  </tr>
                                `}).join("")}
                    </tbody>
                  </table>
                </div>
              </div>
            `:'<div class="state-box"><p>Data penjadwal otomatis belum tersedia. Tekan Segarkan Status untuk memuat ulang.</p></div>'}
    </article>
  `,X=a.adminBotStatus,U=X?{active:{label:"Aktif Terhubung",cls:"is-ok"},disconnected:{label:"Perangkat Terputus",cls:"is-warn"},misconfigured:{label:"Belum Dikonfigurasi",cls:"is-warn"},unreachable:{label:"Tidak Terjangkau",cls:"is-danger"},auth_error:{label:"Autentikasi Gagal",cls:"is-danger"}}[X.status]??{label:X.status,cls:"is-warn"}:null,H=X?`${X.device_name||X.device_id||"n.a."} (${X.masked_bot_phone||"belum tertaut"})`:"n.a.",pe=`
    ${`
    <article class="card" style="margin-bottom:16px;">
      <div class="card-head">
        <div>
          <h2>Status Gateway WhatsApp (veriFAT-bot)</h2>
          <p class="subline">Memastikan server veriFAT Web dan jembatan WhatsApp GoWA selalu aktif bersamaan.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-bot-reload" ${a.adminBotStatusLoading?"disabled":""}>
          ${a.adminBotStatusLoading?"Memeriksa...":"Periksa Koneksi"}
        </button>
      </div>
      ${a.adminBotStatusLoading&&!X?ea(3,"Memeriksa koneksi gateway WhatsApp..."):X&&U?`
              <div class="adm-sched-status-strip">
                <div class="adm-sched-pill">
                  <span class="subline">Status Bot WA</span>
                  <span class="badge ${U.cls}">${s(U.label)}</span>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Perangkat &amp; Nomor Bot</span>
                  <strong style="font-size:0.84rem;">${s(H)}</strong>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Keamanan Webhook</span>
                  <span class="badge ${X.webhook_secret_configured?"is-ok":"is-warn"}">
                    ${X.webhook_secret_configured?"HMAC Aktif":"Belum Diatur"}
                  </span>
                </div>
                <div class="adm-sched-pill">
                  <span class="subline">Alamat &amp; Latensi</span>
                  <strong class="num" style="font-size:0.84rem;">${s(X.endpoint_host||"belum diatur")} (${X.latency_ms} ms)</strong>
                </div>
              </div>
              <div class="llm-diag-msg" style="margin-top:10px;">${s(X.message)}</div>
            `:'<div class="state-box"><p>Status gateway WhatsApp belum dimuat. Tekan Periksa Koneksi untuk memeriksa.</p></div>'}
    </article>
  `}
    ${ne}
    <article class="card" style="margin-bottom:16px;">
      <div class="card-head">
        <div>
          <h2>Bagian 1: Pengaturan 5 Aturan Pengingat per Unit</h2>
          <p class="subline">Atur jadwal WIB, ambang hari atau persen, serta kanal Web dan WhatsApp untuk unit bisnis pilihan.</p>
        </div>
        <div class="field" style="min-width:240px;">
          <label for="adm-alert-entity">Pilih Entitas Aturan</label>
          <select id="adm-alert-entity">
            ${l.map(f=>`<option value="${s(f.entity_id)}" ${f.entity_id===b?"selected":""}>${s(f.entity_name)} (${s(f.entity_id)})</option>`).join("")}
            <option value="${s(n)}" ${n===b?"selected":""}>Konsolidasi Grup (${s(n)})</option>
          </select>
        </div>
      </div>

      ${a.alertRulesLoading&&a.alertRules.length===0?ha(5,4,"Memuat konfigurasi 5 aturan pengingat..."):`
            ${P?"":`<div class="feedback-banner is-warn" role="status" style="margin-bottom:12px;">
                    <span>Mode Baca Saja: Perubahan aturan pengingat memerlukan izin Approve atau Publish pada entitas terkait.</span>
                  </div>`}
            <form id="form-admin-alert-rules">
              <div class="adm-rules-grid">
                ${$.map(f=>{const K=Wn[f.rule_key],Y=f.channels.includes("web"),R=f.channels.includes("whatsapp"),N=K.isPct?String(M(f.threshold_pct??"5")??5):String(f.threshold_days??7);return`
                      <div class="notif-rule-card" data-rule-row="${s(f.rule_key)}">
                        <div class="notif-rule-head">
                          <div style="min-width:0;">
                            <strong class="notif-rule-title">${s(f.label||K.title)}</strong>
                            <div class="subline" style="margin:2px 0 0; font-size:0.76rem;">${s(f.description||K.desc)}</div>
                          </div>
                          <label class="notif-switch-label">
                            <input type="checkbox" class="notif-rule-enabled" data-rkey="${s(f.rule_key)}" ${f.enabled?"checked":""} ${P?"":"disabled"}>
                            <span>Aktif</span>
                          </label>
                        </div>
                        <div class="notif-rule-grid">
                          <div class="field">
                            <label for="adm-ar-time-${s(f.rule_key)}">Jam Kirim (WIB)</label>
                            <input id="adm-ar-time-${s(f.rule_key)}" type="time" value="${s(f.schedule_wib||"08:00")}" data-rtime="${s(f.rule_key)}" ${P?"":"disabled"}>
                          </div>
                          <div class="field">
                            <label for="adm-ar-thr-${s(f.rule_key)}">${s(K.thrLabel)}</label>
                            <input id="adm-ar-thr-${s(f.rule_key)}" type="number" min="1" max="${K.isPct?"100":"90"}" step="${K.isPct?"0.5":"1"}" value="${s(N)}" data-rthr="${s(f.rule_key)}" data-ispct="${K.isPct?"1":"0"}" ${P?"":"disabled"}>
                          </div>
                        </div>
                        <div class="notif-channel-row">
                          <label class="ch-check">
                            <input type="checkbox" data-rch="${s(f.rule_key)}:web" ${Y?"checked":""} ${P?"":"disabled"}>
                            <span>Web</span>
                          </label>
                          <label class="ch-check">
                            <input type="checkbox" data-rch="${s(f.rule_key)}:whatsapp" ${R?"checked":""} ${P?"":"disabled"}>
                            <span>WhatsApp</span>
                          </label>
                        </div>
                      </div>
                    `}).join("")}
              </div>
              <div style="margin-top:14px; display:flex; justify-content:flex-end;">
                <button type="submit" class="btn btn-primary" id="btn-save-alert-rules" ${!P||a.alertRulesSaving?"disabled":""}>
                  ${a.alertRulesSaving?"Menyimpan...":"Simpan Pengaturan"}
                </button>
              </div>
            </form>
          `}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Bagian 2: Manajemen Tautan &amp; Tupoksi WhatsApp Otonom</h2>
          <p class="subline">Tautkan nomor WhatsApp operator terenkripsi Fernet serta atur profil peran dan jenis pesan otonom yang dikirim oleh penjadwal.</p>
        </div>
        <button type="button" class="btn" id="btn-admin-reload" ${a.adminLoading?"disabled":""}>Muat Ulang</button>
      </div>
      <div class="table-wrap">
        <table class="data-table adm-wa-table">
          <thead>
            <tr>
              <th>Operator &amp; Cakupan</th>
              <th>Tautan WhatsApp</th>
              <th>Profil Tupoksi &amp; Pesan Otonom</th>
              <th>Aksi Preferensi</th>
            </tr>
          </thead>
          <tbody>
            ${I.length===0?'<tr><td colspan="4" class="subline">Belum ada operator non-demo terdaftar.</td></tr>':I.map(f=>{const K=!!(f.wa_bound||f.wa_masked_number),Y=a.adminWaSavingUserId===f.user_id,R=Gn(f),N=f.scopes.map(W=>{var oe;return W.is_group_scope?"Konsolidasi Grup":((oe=d.get(W.entity_id))==null?void 0:oe.entity_name)||W.entity_id}),ae=R.effective_mode==="multi"?"Multi-Unit / Direksi (Gaya 1)":"Fokus Unit / Cabang (Pola A)";return`
                        <tr data-adm-wa-row="${s(f.user_id)}">
                          <td>
                            <strong>${s(f.full_name)}</strong>
                            <div class="subline">${s(f.username)}</div>
                            <div class="adm-wa-scope-chips">
                              ${N.length?N.map(W=>`<span class="badge">${s(W)}</span>`).join(""):'<span class="subline">Tanpa cakupan entitas</span>'}
                            </div>
                            <div class="subline" style="margin-top:6px; font-size:0.75rem;" data-adm-wa-mode="${s(f.user_id)}">
                              Mode Efektif: <strong>${s(ae)}</strong> (${R.effective_entity_count} entitas)
                            </div>
                          </td>
                          <td>
                            <div style="margin-bottom:8px;">
                              <span class="badge ${K?"is-ok":"is-warn"}" data-adm-wa-status="${s(f.user_id)}">
                                ${K?`Tertaut: ${s(f.wa_masked_number||"")}`:"Belum Tertaut"}
                              </span>
                            </div>
                            <div class="field" style="min-width:170px; margin-bottom:8px;">
                              <input
                                type="tel"
                                aria-label="Nomor WhatsApp untuk ${s(f.full_name)}"
                                data-adm-wa-inp="${s(f.user_id)}"
                                placeholder="+6281234567890"
                                ${Y?"disabled":""}
                              >
                            </div>
                            <div class="adm-wa-row-actions">
                              <button type="button" class="btn btn-soft" data-adm-wa-bind="${s(f.user_id)}" aria-label="Tautkan WhatsApp untuk ${s(f.full_name)}" ${Y?"disabled":""}>
                                ${Y?"Memproses...":"Tautkan WA"}
                              </button>
                              ${K?`<button type="button" class="btn" data-adm-wa-unbind="${s(f.user_id)}" aria-label="Cabut tautan WhatsApp untuk ${s(f.full_name)}" ${Y?"disabled":""}>Cabut</button>`:""}
                            </div>
                          </td>
                          <td>
                            <div class="adm-wa-prefs-box">
                              <div class="field">
                                <select
                                  aria-label="Profil Tupoksi WA untuk ${s(f.full_name)}"
                                  data-adm-wa-profile="${s(f.user_id)}"
                                  ${Y?"disabled":""}
                                >
                                  ${qn.map(W=>`<option value="${W.value}" ${R.recipient_role_profile===W.value?"selected":""}>${s(W.label)}</option>`).join("")}
                                </select>
                              </div>
                              <div class="adm-wa-digest-grid">
                                ${Nn.map(W=>`
                                    <label class="adm-wa-digest-item">
                                      <input
                                        type="checkbox"
                                        data-adm-wa-digest="${s(f.user_id)}"
                                        data-digest-field="${W.field}"
                                        aria-label="${s(W.label)} untuk ${s(f.full_name)}"
                                        ${R[W.field]?"checked":""}
                                        ${Y?"disabled":""}
                                      >
                                      <span>${s(W.label)}</span>
                                    </label>
                                  `).join("")}
                              </div>
                            </div>
                          </td>
                          <td>
                            <button
                              type="button"
                              class="btn btn-primary"
                              data-adm-wa-save-prefs="${s(f.user_id)}"
                              aria-label="Simpan Preferensi WA untuk ${s(f.full_name)}"
                              ${!K||Y?"disabled":""}
                            >
                              ${Y?"Menyimpan...":"Simpan Preferensi"}
                            </button>
                            ${K?"":'<div class="subline" style="margin-top:6px; font-size:0.74rem;">Tautkan nomor terlebih dahulu</div>'}
                          </td>
                        </tr>
                      `}).join("")}
          </tbody>
        </table>
      </div>
    </article>
  `;e.innerHTML=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Tab Pengaturan Admin">
        <button type="button" role="tab" class="seg-btn" data-admin-tab="users" aria-selected="${a.adminTab==="users"}">Operator &amp; Hak Akses (${r.length})</button>
        <button type="button" role="tab" class="seg-btn" data-admin-tab="entities" aria-selected="${a.adminTab==="entities"}">Entitas Bisnis (${l.length})</button>
        <button type="button" role="tab" class="seg-btn" data-admin-tab="llm" aria-selected="${a.adminTab==="llm"}">Konfigurasi LLM</button>
        <button type="button" role="tab" class="seg-btn" data-admin-tab="alerts" aria-selected="${a.adminTab==="alerts"}">Pengingat &amp; WA</button>
      </div>
    </div>
    ${a.adminTab==="users"?g:a.adminTab==="entities"?C:a.adminTab==="llm"?m:pe}
  `,e.querySelectorAll("[data-admin-tab]").forEach(f=>{f.addEventListener("click",()=>{const K=f.dataset.adminTab;K&&t.onSelectAdminTab(K)})}),(ce=e.querySelector("#btn-admin-reload"))==null||ce.addEventListener("click",()=>{t.onReloadAdmin()}),e.querySelectorAll("[data-toggle-user]").forEach(f=>{f.addEventListener("click",()=>{const K=f.dataset.toggleUser,Y=f.dataset.nextActive==="true";K&&t.onToggleUserActive(K,Y)})}),e.querySelectorAll("[data-edit-user-scopes]").forEach(f=>{f.addEventListener("click",()=>{const K=f.dataset.editUserScopes;K&&t.onToggleEditUserScopes(K)})}),e.querySelectorAll("[data-cancel-user-scopes]").forEach(f=>{f.addEventListener("click",()=>{t.onToggleEditUserScopes(null)})}),e.querySelectorAll("[data-save-user-scopes]").forEach(f=>{f.addEventListener("click",()=>{const K=f.dataset.saveUserScopes;if(!K)return;const Y=Array.from(e.querySelectorAll(`input[name="adm-edit-scope-entity-${CSS.escape(K)}"]:checked`));if(Y.length===0)return;const R=["read"];e.querySelectorAll(`input[name="adm-edit-scope-perm-${CSS.escape(K)}"]:checked`).forEach(ae=>{const W=ae.value;R.includes(W)||R.push(W)});const N=Y.map(ae=>({entity_id:ae.value,is_group_scope:ae.dataset.isGroup==="1"||ae.value===n,permissions:[...R]}));t.onUpdateUserScopes(K,N)})}),(ye=e.querySelector("#adm-role-preset"))==null||ye.addEventListener("change",f=>{var re,fe;const K=f.currentTarget.value;if(K==="custom")return;const Y=Array.from(e.querySelectorAll('input[name="adm-scope-entity"]')),R=Array.from(e.querySelectorAll('input[name="adm-perm"]')),N=((re=Y.find(Z=>Z.dataset.level==="unit"))==null?void 0:re.value)??"",ae=((fe=Y.find(Z=>Z.dataset.level==="branch"))==null?void 0:fe.value)??"",W=new Set;let oe=new Set(["read"]);if(K==="direksi")Y.forEach(Z=>W.add(Z.value)),oe=new Set(["read","approve","run","publish"]);else if(K==="manajer_unit")N&&(W.add(N),Y.filter(Z=>Z.dataset.level==="branch"&&Z.dataset.parent===N).forEach(Z=>W.add(Z.value))),oe=new Set(["read","edit","approve","run"]);else if(K==="kepala_cabang"){const Z=ae||N;Z&&W.add(Z),oe=new Set(["read","edit"])}else K==="analis"&&(N&&W.add(N),oe=new Set(["read","edit","run"]));Y.forEach(Z=>{Z.checked=W.has(Z.value)}),R.forEach(Z=>{Z.value==="read"?Z.checked=!0:Z.checked=oe.has(Z.value)})}),(xe=e.querySelector("#form-admin-create-user"))==null||xe.addEventListener("submit",f=>{var oe,re,fe;f.preventDefault();const K=((oe=e.querySelector("#adm-username"))==null?void 0:oe.value.trim())??"",Y=((re=e.querySelector("#adm-fullname"))==null?void 0:re.value.trim())??"",R=((fe=e.querySelector("#adm-password"))==null?void 0:fe.value)??"",N=Array.from(e.querySelectorAll('input[name="adm-scope-entity"]:checked')),ae=["read"];if(e.querySelectorAll('input[name="adm-perm"]:checked').forEach(Z=>{const ue=Z.value;ae.includes(ue)||ae.push(ue)}),!K||!Y||R.length<6||N.length===0)return;const W=N.map(Z=>({entity_id:Z.value,is_group_scope:Z.dataset.isGroup==="1"||Z.value===n,permissions:[...ae]}));t.onCreateUser({username:K,full_name:Y,password:R,scopes:W})});const F=e.querySelector("#adm-ent-level"),E=e.querySelector("#adm-ent-parent-wrap"),G=()=>{E&&(E.style.display=(F==null?void 0:F.value)==="branch"?"":"none")};G(),F==null||F.addEventListener("change",G),(we=e.querySelector("#form-admin-upsert-entity"))==null||we.addEventListener("submit",f=>{var Z,ue,Ee,Ae,Oe,Ue,ra,oa,da;f.preventDefault();const K=((Z=e.querySelector("#adm-ent-id"))==null?void 0:Z.value.trim())??"",Y=((ue=e.querySelector("#adm-ent-name"))==null?void 0:ue.value.trim())??"",R=((Ee=e.querySelector("#adm-ent-sector"))==null?void 0:Ee.value.trim())??"",N=((Ae=e.querySelector("#adm-ent-level"))==null?void 0:Ae.value)==="branch"?"branch":"unit",ae=((Oe=e.querySelector("#adm-ent-parent"))==null?void 0:Oe.value.trim())??"",W=((Ue=e.querySelector("#adm-ent-scope"))==null?void 0:Ue.value)==="pnl_cash_only"?"pnl_cash_only":"full_5_fat",oe=((ra=e.querySelector("#adm-ent-erp-code"))==null?void 0:ra.value.trim())||null,re=(((oa=e.querySelector("#adm-ent-wa-aliases"))==null?void 0:oa.value)??"").split(",").map(un=>un.trim().toLowerCase()).filter(Boolean),fe=Number(((da=e.querySelector("#adm-ent-floor"))==null?void 0:da.value)??14);!K||!Y||!R||N==="branch"&&!ae||t.onUpsertEntity({entity_id:K,entity_name:Y,sector:R,min_cash_floor_days:Math.max(14,Number.isFinite(fe)?fe:14),entity_level:N,parent_entity_id:N==="branch"?ae:null,reporting_scope:W,wa_aliases:re,erp_branch_code:oe,is_active:!0})});const z=()=>{var oe,re,fe,Z,ue,Ee,Ae;const f=((oe=e.querySelector('input[name="adm-llm-provider"]:checked'))==null?void 0:oe.value)??"gemini",K=((re=e.querySelector("#adm-llm-model"))==null?void 0:re.value.trim())??"",Y=((fe=e.querySelector("#adm-llm-baseurl"))==null?void 0:fe.value.trim())??"",R=((Z=e.querySelector("#adm-llm-apikey"))==null?void 0:Z.value.trim())??"",N=((ue=e.querySelector("#adm-llm-clear-key"))==null?void 0:ue.checked)??!1,ae=Number(((Ee=e.querySelector("#adm-llm-timeout"))==null?void 0:Ee.value)??15),W=Number(((Ae=e.querySelector("#adm-llm-quota"))==null?void 0:Ae.value)??250);return{provider:f,model_name:K||null,api_key:R||null,clear_api_key:N,base_url:Y,timeout_sec:Math.max(3,Math.min(120,Number.isFinite(ae)?Math.round(ae):15)),max_daily_calls:Math.max(0,Math.min(1e5,Number.isFinite(W)?Math.round(W):250))}};e.querySelectorAll('input[name="adm-llm-provider"]').forEach(f=>{f.addEventListener("change",()=>{const K=f.value;e.querySelectorAll(".provider-card").forEach(ae=>{ae.classList.toggle("is-selected",ae.contains(f))});const Y=e.querySelector("#adm-llm-model"),R=e.querySelector("#adm-llm-baseurl"),N=e.querySelector("#adm-llm-apikey");Y&&(Y.disabled=K==="deterministic",K==="gemini"&&(!Y.value||Y.value==="qwen2.5:7b"||Y.value==="python-decimal-template")?Y.value="gemini-2.5-flash-lite":K==="ollama"&&(!Y.value||Y.value==="gemini-2.5-flash-lite"||Y.value==="python-decimal-template")?Y.value="qwen2.5:7b":K==="deterministic"&&(Y.value="python-decimal-template")),R&&(R.disabled=K!=="ollama"),N&&(N.disabled=K!=="gemini")})}),(Se=e.querySelector("#form-admin-llm"))==null||Se.addEventListener("submit",f=>{f.preventDefault(),t.onSaveLlmConfig(z())}),(Pe=e.querySelector("#btn-admin-llm-test"))==null||Pe.addEventListener("click",()=>{const f=z();t.onTestLlmConfig({provider:f.provider,model_name:f.model_name,api_key:f.api_key,base_url:f.base_url||null,timeout_sec:f.timeout_sec})}),(De=e.querySelector("#adm-alert-entity"))==null||De.addEventListener("change",f=>{const K=f.target.value;K&&t.onSelectAdminAlertEntity(K)}),(He=e.querySelector("#form-admin-alert-rules"))==null||He.addEventListener("submit",f=>{f.preventDefault();const K=f.currentTarget,Y=Ut.map(R=>{var Ee,Ae,Oe,Ue;const N=((Ee=K.querySelector(`.notif-rule-enabled[data-rkey="${R}"]`))==null?void 0:Ee.checked)??!0,ae=((Ae=K.querySelector(`[data-rtime="${R}"]`))==null?void 0:Ae.value)||"08:00",W=K.querySelector(`[data-rthr="${R}"]`),oe=(W==null?void 0:W.dataset.ispct)==="1",re=Number((W==null?void 0:W.value)??(oe?5:7)),fe=((Oe=K.querySelector(`[data-rch="${R}:web"]`))==null?void 0:Oe.checked)??!0,Z=((Ue=K.querySelector(`[data-rch="${R}:whatsapp"]`))==null?void 0:Ue.checked)??!1,ue=[];return fe&&ue.push("web"),Z&&ue.push("whatsapp"),ue.length===0&&ue.push("web"),{rule_key:R,enabled:N,schedule_wib:ae,threshold_days:oe?null:Math.max(1,Math.round(Number.isFinite(re)?re:7)),threshold_pct:oe?Math.max(.5,Number.isFinite(re)?re:5).toFixed(2):null,channels:ue}});t.onSaveAlertRules(b,Y)});const se=f=>{const K=e.querySelector(`[data-adm-wa-profile="${CSS.escape(f)}"]`),R={recipient_role_profile:(K==null?void 0:K.value)||"auto"};return e.querySelectorAll(`[data-adm-wa-digest="${CSS.escape(f)}"]`).forEach(N=>{const ae=N.dataset.digestField;ae&&(R[ae]=N.checked)}),R};e.querySelectorAll("[data-adm-wa-profile]").forEach(f=>{f.addEventListener("change",()=>{const K=f.dataset.admWaProfile;if(!K)return;const Y=f.value,R=Hn(Y);e.querySelectorAll(`[data-adm-wa-digest="${CSS.escape(K)}"]`).forEach(N=>{const ae=N.dataset.digestField;ae&&(N.checked=R[ae])})})}),e.querySelectorAll("[data-adm-wa-bind]").forEach(f=>{f.addEventListener("click",()=>{const K=f.dataset.admWaBind;if(!K)return;const Y=e.querySelector(`[data-adm-wa-inp="${CSS.escape(K)}"]`),R=(Y==null?void 0:Y.value.trim())??"";if(!R){Y==null||Y.focus();return}t.onBindAdminUserWa(K,R,se(K))})}),e.querySelectorAll("[data-adm-wa-save-prefs]").forEach(f=>{f.addEventListener("click",()=>{const K=f.dataset.admWaSavePrefs;K&&t.onUpdateAdminUserWaPrefs(K,se(K))})}),e.querySelectorAll("[data-adm-wa-unbind]").forEach(f=>{f.addEventListener("click",()=>{const K=f.dataset.admWaUnbind;K&&t.onUnbindAdminUserWa(K)})}),(Ye=e.querySelector("#btn-admin-bot-reload"))==null||Ye.addEventListener("click",()=>{t.onReloadBotStatus()}),(Ge=e.querySelector("#btn-admin-sched-reload"))==null||Ge.addEventListener("click",()=>{t.onReloadScheduler()}),(sa=e.querySelector("#adm-sched-dry-run"))==null||sa.addEventListener("change",f=>{t.onToggleSchedulerDryRun(f.currentTarget.checked)}),(la=e.querySelector("#form-admin-scheduler"))==null||la.addEventListener("submit",f=>{var Z,ue,Ee,Ae,Oe,Ue,ra,oa,da;f.preventDefault();const K=((Z=e.querySelector("#adm-sched-enabled"))==null?void 0:Z.checked)??!0,Y=((ue=e.querySelector("#adm-sched-wa-live"))==null?void 0:ue.checked)??!0,R=Number(((Ee=e.querySelector("#adm-sched-sync-int"))==null?void 0:Ee.value)??30),N=((Ae=e.querySelector("#adm-sched-weekly-en"))==null?void 0:Ae.checked)??!0,ae=Number(((Oe=e.querySelector("#adm-sched-weekly-day"))==null?void 0:Oe.value)??1),W=((Ue=e.querySelector("#adm-sched-weekly-time"))==null?void 0:Ue.value)||"08:00",oe=((ra=e.querySelector("#adm-sched-monthly-en"))==null?void 0:ra.checked)??!0,re=Number(((oa=e.querySelector("#adm-sched-monthly-day"))==null?void 0:oa.value)??1),fe=((da=e.querySelector("#adm-sched-monthly-time"))==null?void 0:da.value)||"08:30";t.onSaveScheduler({enabled:K,send_whatsapp_live:Y,sync_interval_minutes:Math.max(15,Math.min(60,Number.isFinite(R)?Math.round(R):30)),weekly_enabled:N,weekly_day_of_week:Math.max(1,Math.min(7,Number.isFinite(ae)?Math.round(ae):1)),weekly_time_wib:W,monthly_enabled:oe,monthly_day_of_month:Math.max(1,Math.min(28,Number.isFinite(re)?Math.round(re):1)),monthly_time_wib:fe})}),e.querySelectorAll("[data-adm-run-job]").forEach(f=>{f.addEventListener("click",()=>{var R;const K=f.dataset.admRunJob;if(!K)return;const Y=((R=e.querySelector("#adm-sched-dry-run"))==null?void 0:R.checked)??a.adminSchedulerDryRun;t.onRunSchedulerNow(K,Y,null)})})}function qt(e){const a=e.drilldownOpen,t=e.drilldownLoading,n=e.drilldownData;let l='<p class="subline">Klik tombol Telusuri pada baris akun Laba Rugi atau Arus Kas untuk melihat rincian transaksi dan jembatan varians.</p>';if(t)l=ea(5,"Memuat rincian jurnal sumber dan jembatan varians...");else if(n){const r=n.variance_bridge.map(d=>`
      <div class="kv-cell">
        <span>${s(d.label)}</span>
        <strong>${s(q(d.amount_idr))}</strong>
      </div>`).join(""),o=n.lines.map(d=>`
      <tr>
        <td style="white-space:nowrap;">${s($e(d.txn_date))}</td>
        <td>
          <strong>${s(d.doc_ref)}</strong>
          <div class="subline">${s(d.counterparty)} | ${s(d.description)}</div>
        </td>
        <td class="num">${s(q(d.amount_idr))}</td>
      </tr>`).join("");l=`
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
        <strong>Akun ${s(n.account_key)} (${s(n.group_codes.join(", "))})</strong>
        <span class="badge ${n.summary.reconciled?"is-ok":"is-danger"}">${n.summary.reconciled?"Rekonsiliasi Rp 0":`Selisih ${s(q(n.summary.reconciliation_diff_idr))}`}</span>
      </div>
      <div class="kv-mini">
        <div class="kv-cell"><span>Aktual Buku Besar</span><strong>${s(q(n.summary.ledger_actual_idr))}</strong></div>
        <div class="kv-cell"><span>Anggaran</span><strong>${s(q(n.summary.budget_idr))}</strong></div>
        <div class="kv-cell"><span>Selisih (BvA)</span><strong>${s(q(n.summary.variance_idr))}</strong></div>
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
  `}function ja(e,a,t){var n,l;e.querySelectorAll("[data-drilldown-key]").forEach(r=>{r.addEventListener("click",o=>{o.stopPropagation();const d=r.dataset.drilldownKey;d&&a&&a(d)})}),(n=e.querySelector("#btn-close-drilldown"))==null||n.addEventListener("click",()=>t==null?void 0:t()),(l=e.querySelector("#drilldown-backdrop"))==null||l.addEventListener("click",()=>t==null?void 0:t())}function Qn(e,a,t){var _,A,k,w,y,h,m;const n=a.workspace;if(!n)return;const l=((_=a.lastRun)==null?void 0:_.report.checks)??n.report.checks??[],r=n.dependencies??[],o=((A=a.draft)==null?void 0:A.corrections)??[],d=n.adjustments??[],c=Ke(a,"approve"),p=Ke(a,"run"),g=((k=a.lastRun)==null?void 0:k.issues)??[],S=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(b=>b.revision===n.revision&&b.pdf===a.pdfPref&&b.ready))??null,C=l.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':l.map(b=>{const $=ve(b.diff_idr,!b.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${s(b.label)}
                  ${b.period_id?`<div class="row-sub">${s(b.entity_id??"")} | ${s(b.period_id)}</div>`:""}
                </th>
                <td class="num">${s(q(b.left_idr))}</td>
                <td class="num">${s(q(b.right_idr))}</td>
                <td class="num ${$}">${s(q(b.diff_idr))}</td>
                <td><span class="badge ${b.passed?"is-ok":"is-danger"}">${b.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),u=r.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${r.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${r.map(b=>`<li><strong>${s(b.title)}</strong> (${s(b.cycle)} | ${s(b.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",v=g.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${g.map(b=>`<li>${s(b)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${v}
    ${u}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Rekonsiliasi Laporan</h2>
          <p class="subline">Pencocokan silang konsistensi angka antar 5 laporan keuangan sebelum penerbitan. Revisi draf: <strong>${n.revision}</strong>${S?` | Lulus: <strong>${s(S.id)}</strong>`:""}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <label class="cur-check" for="chk-allow-pdf" style="font-size:0.84rem; font-weight:600;">
            <input type="checkbox" id="chk-allow-pdf" ${a.pdfPref?"checked":""}>
            <span>Izinkan cetak PDF untuk edisi ini</span>
          </label>
          ${p?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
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
          <tbody>${C}</tbody>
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
                    ${o.map(b=>`<tr><td>${s(b.account)} (${s(b.party)})</td><td class="num">${s(q(b.source))}</td><td class="num">${s(q(b.value))}</td><td>${s(b.reason)}</td></tr>`).join("")}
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
                    ${d.map(b=>`<tr><td>${s(b.account)}</td><td class="num">${s(q(b.value))}</td><td>${s(b.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(w=e.querySelector("#chk-allow-pdf"))==null||w.addEventListener("change",b=>{t.onTogglePdf(b.target.checked)}),(y=e.querySelector("#btn-approve-corr"))==null||y.addEventListener("click",()=>void t.onApproveCorrections()),(h=e.querySelector("#btn-run-checks"))==null||h.addEventListener("click",()=>void t.onRunChecks()),(m=e.querySelector("#btn-go-reporting"))==null||m.addEventListener("click",()=>t.onOpenReporting())}function Zn(e,a,t){var C,u,v,_;const n=a.workspace;if(!n)return;const l=n.report.simulation_inputs,r=(l==null?void 0:l.kind)==="portfolio",o=((C=a.draft)==null?void 0:C.simulation)??{},d=(u=l==null?void 0:l.scopes)!=null&&u.length?l.scopes:[a.period],c=String(o.scope??(l==null?void 0:l.default_scope)??d[0]),p=r?(()=>{var m;const A=l,k=String(o.talangan_idr??"0"),w=Number(o.omzet_top_pct??-5),y=Number(o.efisiensi_opex_pct??3),h=Number(o.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${A.recipient?`Penerima talangan: <strong>${s(A.recipient)}</strong> · `:""}
            ${(m=A.contributors)!=null&&m.length?`Kontributor omzet utama: <strong>${s(A.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${d.map(b=>`<option value="${s(b)}" ${b===c?"selected":""}>${s(b)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${s(k)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${w}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${y}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${h}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const A=Number(o.harga_pct??0),k=Number(o.volume_pct??0),w=Number(o.hpp_pct??0),y=Number(o.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${d.map(h=>`<option value="${s(h)}" ${h===c?"selected":""}>${s(h)}</option>`).join("")}</select>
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
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${w}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${y}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),g=a.simResult;let S='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(g){const A=(g.projection_scopes??[]).map(h=>`<th scope="col" class="num">${s(h)}</th>`).join(""),k=g.rows.some(h=>!!h.status),w=g.rows.map(h=>{const m=Ne(h),b=ve(h.delta,!0,m),$=ve(h.delta_pct,!0,m),P=h.delta_pct_unit??"%",I=(g.projection_scopes??[]).map((D,T)=>{var j;return`<td class="num">${s(be(((j=h.projections)==null?void 0:j[T])??null,h.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${s(h.label)}</th>
            <td class="num">${s(be(h.baseline,h.unit))}</td>
            <td class="num">${s(be(h.adjusted,h.unit))}</td>
            <td class="num ${b}">${s(be(h.delta,h.unit,!0))}</td>
            <td class="num ${$}">${s(be(h.delta_pct??null,P,!0))}</td>
            ${I}
            ${k?`<td><span class="badge ${h.status==="AMAN"?"is-ok":"is-warn"}">${s(h.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let y="";if(g.sensitivity){const h=g.sensitivity;y=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${h.volume_pct.map(m=>`<th scope="col" class="num">Vol ${m>0?`+${m}`:m}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${h.harga_pct.map((m,b)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${m>0?`+${m}`:m}%</th>
                    ${(h.net_income_idr[b]??[]).map($=>`<td class="num">${s(q($))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(g.portfolio_sensitivity){const h=g.portfolio_sensitivity;y=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${h.efisiensi_opex_pct.map(m=>`<th scope="col" class="num">Opex -${m}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${h.omzet_top_pct.map((m,b)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${m>0?`+${m}`:m}%</th>
                    ${(h.net_income_idr[b]??[]).map($=>`<td class="num">${s(q($))}</td>`).join("")}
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
              <th scope="col" class="sticky-col">Pos Dampak (${s(g.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${A}
              ${k?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${w}</tbody>
        </table>
      </div>
      ${y}
    `}e.innerHTML=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${r?"Simulasi Portofolio Grup":"Simulasi What-If Unit Bisnis"}</h2>
          <p class="subline">Hasil perhitungan berlabel Simulasi dan terisolasi sepenuhnya dari buku besar resmi maupun Laporan Direksi.</p>
        </div>
        <span class="badge is-sim">Simulasi</span>
      </div>
      ${a.simError?`<div class="feedback-banner is-error" role="alert">${s(a.simError)}</div>`:""}
      ${p}
      ${S}
    </article>
  `,r?(v=e.querySelector("#form-sim-portfolio"))==null||v.addEventListener("submit",A=>{var w,y,h,m,b;A.preventDefault();const k={scope:((w=e.querySelector("#sim-scope"))==null?void 0:w.value)??c,talangan_idr:(((y=e.querySelector("#sim-talangan"))==null?void 0:y.value)??"0").trim()||"0",omzet_top_pct:Number(((h=e.querySelector("#sim-omzet-top"))==null?void 0:h.value)??0),efisiensi_opex_pct:Number(((m=e.querySelector("#sim-eff-opex"))==null?void 0:m.value)??0),lantai_hari:Number(((b=e.querySelector("#sim-lantai"))==null?void 0:b.value)??14)};t.onRunSimulation(k)}):(_=e.querySelector("#form-sim-unit"))==null||_.addEventListener("submit",A=>{var w,y,h,m,b;A.preventDefault();const k={scope:((w=e.querySelector("#sim-scope"))==null?void 0:w.value)??c,harga_pct:Number(((y=e.querySelector("#sim-harga"))==null?void 0:y.value)??0),volume_pct:Number(((h=e.querySelector("#sim-volume"))==null?void 0:h.value)??0),hpp_pct:Number(((m=e.querySelector("#sim-hpp"))==null?void 0:m.value)??0),opex_pct:Number(((b=e.querySelector("#sim-opex"))==null?void 0:b.value)??0)};t.onRunSimulation(k)})}const ei=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"}],ai={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function va(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(l=>l.key===e);return n!=null&&n.label?n.label:ai[e]??e}function ti(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function ni(e){if(!e||!e.is_open)return"";const a=Math.min(100,Math.max(0,Math.round((Number(e.progress_ratio)||0)*100))),t=$e(e.as_of);return`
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
  `}function ii(e,a,t,n,l="prorata"){const r=new Map(e.columns.map(p=>[p.key,p])),o=(p,g)=>{var S;return((S=r.get(p))==null?void 0:S.is_versus)??g},d=!!(n!=null&&n.is_open&&l==="prorata"),c=n!=null&&n.is_open?` (${n.mode})`:"";return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_budget",label:"Anggaran Pro-Rata",isVersus:!1},{key:"prorata_bva",label:"BvA Pro-Rata",isVersus:!0},{key:"prorata_bva_pct",label:"BvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"bva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"budget",label:"Anggaran",isVersus:o("budget",!1)},{key:"delta",label:"BvA",isVersus:o("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:o("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?d?[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"prorata_forecast",label:"Prakiraan Pro-Rata",isVersus:!1},{key:"prorata_fva",label:"FvA Pro-Rata",isVersus:!0},{key:"prorata_fva_pct",label:"FvA (%)",isVersus:!0,isPct:!0,pctUnitKey:"fva_pct_unit"},{key:"eac",label:"Estimasi Akhir (EAC)",isVersus:!1}]:[{key:"value",label:`Aktual${c}`,isVersus:o("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:o("forecast",!1)},{key:"fva",label:"FvA",isVersus:o("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:o("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior",label:t,isVersus:o("prior",!1)},{key:"period_delta",label:"Delta",isVersus:o("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:o("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:o("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:o("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:o("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:o("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:o("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:o("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:o("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:o("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:o("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:o("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:o("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:o("fof_pct",!0),isPct:!0}]}function Nt(e,a,t){var S,C,u;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const v=e.period_ids,_=v.map(k=>`<th scope="col" class="num">${s(k)}</th>`).join(""),A=e.rows.map(k=>{var $,P,I;const w=a.analystDrawerOpen&&k.key===a.selectedRowKey,y=!!((P=($=n==null?void 0:n.row_notes)==null?void 0:$[e.key])!=null&&P[k.key]),h=v.map((D,T)=>{var j;return`<td class="num">${s(be(((j=k.series)==null?void 0:j[T])??null,k.unit))}</td>`}).join(""),m=((I=k.fof_series)==null?void 0:I[0])??null,b=ve(m,!0,Ne(k));return`
          <tr class="${w?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${s(k.key)}">
                <span class="row-btn-main">
                  <span>${s(k.label)}</span>
                  <span class="row-sub">${s(k.key)}${y?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${h}
            <td class="num ${b}">${s(be(m,k.unit,!0))}</td>
          </tr>
        `}).join("");return`
      <div class="table-scroll">
        <table aria-label="Tabel Proyeksi Kas 6 Bulan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${_}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>${A}</tbody>
        </table>
      </div>
    `}const l=(S=a.workspace)==null?void 0:S.report.period_progress,r=!!(l!=null&&l.is_open),o=ii(e,a.comparator,t,l,a.openPeriodBasis),d=e.key==="Neraca"?(u=(C=a.workspace)==null?void 0:C.report.comparison)==null?void 0:u.neraca_3p:void 0,c=e.key==="Pajak",p=e.rows.map(v=>{var m,b;const _=a.analystDrawerOpen&&v.key===a.selectedRowKey,A=!!((b=(m=n==null?void 0:n.row_notes)==null?void 0:m[e.key])!=null&&b[v.key]),k=Ne(v),w=v.key.endsWith("-NI")||v.key.endsWith("-GP")||v.key.endsWith("-EBITDA")||v.key==="BS-TA"||v.key==="BS-TLE"||v.key==="CF-END"||v.key==="TX-TTC"||v.key==="consolidated_revenue",y=o.map($=>{const P=v[$.key]??null;let I=v.unit;$.isPct&&(I=($.pctUnitKey?v[$.pctUnitKey]:void 0)??(v.unit==="%"?"poin persentase":v.unit==="hari"?"hari":"%"));const D=ve(P,$.isVersus,k),T=be(P,I,$.isVersus);return`<td class="num ${D}">${s(T)}</td>`}).join(""),h=c?`<td>${v.filing_status?`<span class="badge">${s(v.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${w?"is-total ":""}${_?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
              <button type="button" class="row-btn" data-select-row="${s(v.key)}" style="flex:1;">
                <span class="row-btn-main">
                  <span>${s(v.label)}</span>
                  <span class="row-sub">${s(v.key)}${A?" | Ada catatan":""}${r&&v.is_provisional_accrual?'<span class="provisional-tag">Estimasi Sementara</span>':""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
              ${e.key==="Laba_Rugi"||e.key==="Arus_Kas"?`<button type="button" class="btn" style="padding:2px 8px; font-size:0.72rem; min-height:24px;" data-drilldown-key="${s(v.key)}">Telusuri</button>`:""}
            </div>
          </th>
          ${y}
          ${h}
        </tr>
      `}).join("");let g="";if(d&&d.labels.length>0){const v=Object.entries(d.rows).map(([_,A])=>`
        <tr class="${_==="GRP-1000"||_==="GRP-2000"||_==="GRP-3000"||_==="GRP-2300"||_==="BS-TA"||_==="BS-TLE"?"is-total":""}">
          <th scope="row" class="sticky-col">${s(va(_,e,d.row_labels))}</th>
          ${A.map(k=>`<td class="num ${k===null?"val-na":""}">${s(q(k))}</td>`).join("")}
        </tr>
      `).join("");g=`
      <div style="margin-top:18px;">
        <h3>Neraca</h3>
        <div class="table-scroll">
          <table aria-label="Neraca">
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Pos Neraca</th>
                ${d.labels.map(_=>`<th scope="col" class="num">${s(_)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>${v}</tbody>
          </table>
        </div>
      </div>
    `}return`
    <div class="table-scroll">
      <table aria-label="Tabel ${s(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${o.map(v=>`<th scope="col" class="num">${s(v.label)}</th>`).join("")}
            ${c?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>${p}</tbody>
      </table>
    </div>
    ${g}
  `}function Ht(e,a){var S,C;const t=a.workspace,n=a.draft;if(!t||!n)return"";const l=Ke(a,"edit"),r=e.rows.find(u=>u.key===a.selectedRowKey)??e.rows[0]??null,o=(r==null?void 0:r.key)??"",d=o?((C=(S=n.row_notes)==null?void 0:S[e.key])==null?void 0:C[o])??"":"",c=t.ledger??[],p=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,c.length-1)),g=c[p]??null;return`
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <h2 id="analyst-drawer-title">${s((r==null?void 0:r.label)??"Inspektor Pos Akun")}</h2>
        ${r?`<span class="badge" style="margin-top:4px;">${s(r.key)}</span>`:""}
      </div>
      <button type="button" class="btn" id="btn-close-analyst-drawer">Tutup</button>
    </div>

    ${r?`<div class="kv-mini">
            <div class="kv-cell"><span>Aktual Periode</span><strong>${s(be(r.value,r.unit))}</strong></div>
            <div class="kv-cell"><span>Anggaran</span><strong>${s(be(r.budget??null,r.unit))}</strong></div>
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
                ${c.map((u,v)=>`<option value="${v}" ${v===p?"selected":""}>${s(u.label)} (${s(u.account)} | ${s(u.party)})</option>`).join("")}
              </select>
            </div>
            ${g?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${s(q(g.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${s(q(g.effective))}</strong></div>
                  </div>
                  ${l?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${s(g.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((u,v)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${s(u.account)}: <strong>${s(q(u.value))}</strong></span>
                    ${l?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${v}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function Gt(e,a,t,n){var p,g,S,C,u;const l=a.rows.find(v=>v.key===t.selectedRowKey)??a.rows[0]??null,r=(l==null?void 0:l.key)??"",o=((p=t.workspace)==null?void 0:p.ledger)??[],d=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,o.length-1)),c=o[d]??null;(g=e.querySelector("#btn-close-analyst-drawer"))==null||g.addEventListener("click",()=>n.onCloseAnalystDrawer()),(S=e.querySelector("#inp-row-note"))==null||S.addEventListener("input",v=>{r&&n.onUpdateRowNote(a.key,r,v.target.value)}),(C=e.querySelector("#sel-ledger-row"))==null||C.addEventListener("change",v=>{n.onSelectLedgerIdx(Number(v.target.value))}),(u=e.querySelector("#form-propose-corr"))==null||u.addEventListener("submit",v=>{var w,y,h;if(v.preventDefault(),!c)return;const _=(((w=e.querySelector("#corr-val"))==null?void 0:w.value)??"").trim(),A=(((y=e.querySelector("#corr-reason"))==null?void 0:y.value)??"").trim(),k=(((h=e.querySelector("#corr-evidence"))==null?void 0:h.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(_)||!A||!k||n.onAddCorrection({account:c.account,party:c.party,source:c.source,effective:c.effective,value:_,reason:A,evidence:k})}),e.querySelectorAll("[data-del-corr]").forEach(v=>{v.addEventListener("click",()=>n.onRemoveCorrection(Number(v.dataset.delCorr??0)))})}function pa(e,a,t=!0){const n=document.getElementById("analyst-drawer"),l=document.getElementById("analyst-drawer-backdrop");if(!n||!l)return!1;const r=e.workspace,o=(r==null?void 0:r.report.sections.find(d=>d.key===e.analystSubTab))??(r==null?void 0:r.report.sections[0]);return t&&o&&(n.innerHTML=Ht(o,e),Gt(n,o,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),l.classList.toggle("is-open",e.analystDrawerOpen),l.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(d=>{const c=d.closest("tr");if(c){const p=e.analystDrawerOpen&&d.dataset.selectRow===e.selectedRowKey;c.classList.toggle("is-selected",p)}}),!0}function zt(e){const a=document.getElementById("card-close-checklist"),t=document.getElementById("btn-toggle-close-checklist"),n=document.getElementById("close-checklist-body");if(!a||!t||!n)return!1;a.classList.toggle("is-collapsed",e),t.setAttribute("aria-expanded",String(!e)),n.setAttribute("aria-hidden",String(e));const l=e?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return t.setAttribute("aria-label",l),t.setAttribute("title",l),!0}function La(e,a){const t=document.getElementById("analyst-ctx-summary-slot"),n=e.workspace;if(!t||!n)return!1;const l=n.report.sections.find(r=>r.key===e.analystSubTab);return l?(t.innerHTML=Lt(e,l.title),Rt(t,e,a),!0):!1}function Wt(e,a){e.classList.remove(a),e.offsetWidth,e.classList.add(a)}function Ya(e,a){var c,p;const t=document.getElementById("analyst-table-stage"),n=e.workspace;if(!t||!n)return!1;const l=n.report.sections.find(g=>g.key===e.analystSubTab)??n.report.sections[0];if(!l)return!1;const r=((c=n.report.comparison)==null?void 0:c.flow_prior_label)??"Periode Lalu";document.querySelectorAll("[data-cmp]").forEach(g=>{g.setAttribute("aria-pressed",String(g.dataset.cmp===e.comparator))});const o=document.getElementById("open-period-basis-wrap");if(o){const g=!!((p=n.report.period_progress)!=null&&p.is_open)&&(e.comparator==="BvA"||e.comparator==="FvA");o.style.display=g?"":"none"}document.querySelectorAll("[data-open-basis]").forEach(g=>{g.setAttribute("aria-pressed",String(g.dataset.openBasis===e.openPeriodBasis))}),t.innerHTML=Nt(l,e,r),Wt(t,"is-table-swap"),t.querySelectorAll("[data-select-row]").forEach(g=>{g.addEventListener("click",()=>{const S=g.dataset.selectRow;S&&a.onSelectRow(S)})}),ja(t,a.onOpenDrilldown,a.onCloseDrilldown);const d=document.querySelector('[data-cmp][aria-pressed="true"]');return d&&typeof d.scrollIntoView=="function"&&d.scrollIntoView({inline:"nearest",block:"nearest"}),!0}function Vt(e,a,t,n=!1){var D,T,j,J,ne,X,te;const l=a.workspace,r=a.draft;if(!l||!r)return;const o=Ke(a,"edit");if(n&&Wt(e,"is-tab-swap"),a.analystSubTab==="Simulasi"){Zn(e,a,t);return}if(a.analystSubTab==="Pemeriksaan"){Qn(e,a,t);return}const d={net_revenue:"Pendapatan Bersih",variable_cost:"Biaya Variabel (HPP)",fixed_operating_cost:"Beban Operasional Tetap",linear_trend:"Tren Linier",ets_damped:"Pemulusan Eksponensial",holt_winters:"Holt-Winters",moving_average:"Rata-rata Bergerak",base:"Dasar",upside:"Optimistis",downside:"Konservatif",matched:"Cocok (Rp 0)",mismatch:"Selisih",fnb_hospitality:"Kuliner & Perhotelan",retail_trading:"Perdagangan Ritel",services_b2b:"Jasa B2B",logistics_distribution:"Logistik & Distribusi",property_leasing:"Properti & Sewa",manufacturing_light:"Manufaktur Ringan",agriculture_processing:"Agribisnis & Olahan",digital_commerce:"Niaga Digital",healthcare_clinic:"Kesehatan & Klinik",other_sector:"Sektor Lainnya"};function c(U,H,le,pe,F){if(U===null||U==="")return"n.a.";const E=d[U];if(E)return E;const G=pe[2]==="Satuan",z=G?F[2]??"":"";if(/\(Rp\)/i.test(H)||G&&z==="Rp"&&le>=3)return q(U);if(/\(%\)|poin persentase/i.test(H))return me(U);const L=/\(hari\)/i.test(H);if(L||G&&z==="hari"&&le>=3){const B=M(U);if(B!==null){const ee=B.toFixed(1).replace(".",",");return L?`${ee} hari`:ee}}if(H==="R2"){const B=M(U);if(B!==null)return B.toFixed(4).replace(".",",")}return U}if(a.analystSubTab==="Analisis_Pendukung"){const U=l.report.analyst_tables??[];if(U.length===0){e.innerHTML='<div class="state-box"><p>Belum ada tabel analisis pendukung pada periode ini.</p></div>';return}e.innerHTML=U.map(H=>`
        <article class="card">
          <div class="card-head"><h2>${s(H.title)}</h2></div>
          ${H.rows.length===0?'<p class="subline">Belum ada data untuk tabel ini.</p>':`<div class="table-scroll">
                  <table aria-label="${s(H.title)}">
                    <thead><tr>${H.columns.map((le,pe)=>`<th scope="col" class="${pe>1?"num":""}">${s(le)}</th>`).join("")}</tr></thead>
                    <tbody>
                      ${H.rows.map(le=>`<tr>${le.map((pe,F)=>{const E=c(pe,H.columns[F]??"",F,H.columns,le),G=E==="n.a."?"val-na":"";return F===0?`<th scope="row">${s(E)}</th>`:`<td class="${F>1?"num ":""}${G}">${s(E)}</td>`}).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>`}
        </article>
      `).join("");return}const p=l.report.sections.find(U=>U.key===a.analystSubTab)??l.report.sections[0];if(!p){e.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const g=((D=l.report.comparison)==null?void 0:D.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),S=((T=l.report.comparison)==null?void 0:T.flow_prior_label)??"Periode Lalu",C=p.columns.some(U=>U.key==="fof"),u=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:g},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...C?[{key:"FoF",label:"FoF"}]:[]],v=p.key!=="Proyeksi_Kas"&&p.key!=="Ringkasan_Grup",_=ti((j=r.findings)==null?void 0:j[p.key]),A=_.filter(U=>U.selected).length,k=p.rows.filter(U=>U.value!==null&&U.value!=="n.a.").map(U=>({key:U.key,label:`${U.label} (${be(U.value,U.unit)})`})),w=a.analyzingFindings||a.analyzingAllFindings,y=l.report.period_progress,h=!!(y!=null&&y.is_open),m=l.report.reporting_scope==="pnl_cash_only"&&(p.key==="Neraca"||p.key==="Pajak"),b=!m&&v&&h&&(a.comparator==="BvA"||a.comparator==="FvA"),$=m?`<div class="state-box" id="analyst-parent-consolidated-box" role="status">
         <p><strong>Dikonsolidasikan pada Unit Induk${l.report.parent_entity_name?` (${s(l.report.parent_entity_name)})`:""}</strong></p>
         <p class="subline" style="margin:6px 0 0 0;">Cabang ini menggunakan cakupan Laba Rugi dan Kas. Posisi ${p.key==="Neraca"?"Neraca":"estimasi Pajak"} dicatat dan dikonsolidasikan secara terpusat pada Unit Induk.</p>
       </div>`:Nt(p,a,S);e.innerHTML=`
    <div id="analyst-ctx-summary-slot">${Lt(a,p.title)}</div>
    ${ni(y)}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${s(p.title)}</h2>
          <p class="subline">${m?"Cakupan laporan cabang ini terfokus pada Laba Rugi dan Kas.":"Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo."}</p>
        </div>
        ${v&&!m?`<div class="analyst-cmp-controls">
                ${h?`<div id="open-period-basis-wrap" class="seg-group open-period-basis-group" role="group" aria-label="Basis perbandingan periode berjalan" style="${b?"":"display:none;"}">
                        <button type="button" class="seg-btn" data-open-basis="prorata" aria-pressed="${a.openPeriodBasis==="prorata"}">Pro-Rata Berjalan</button>
                        <button type="button" class="seg-btn" data-open-basis="full" aria-pressed="${a.openPeriodBasis==="full"}">Periode Penuh</button>
                      </div>`:""}
                <div class="seg-scroll-rail">
                  <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                    ${u.map(U=>`<button type="button" class="seg-btn" data-cmp="${U.key}" aria-pressed="${a.comparator===U.key}">${s(U.label)}</button>`).join("")}
                  </div>
                </div>
              </div>`:""}
      </div>
      <div id="analyst-table-stage" class="analyst-table-stage">
        ${$}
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
        <textarea id="inp-general-notes" maxlength="5000" placeholder="Catat tindak lanjut, pertanyaan audit, atau dasar koreksi periode ini..." ${o?"":"disabled"}>${s(r.notes)}</textarea>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kurasi 4 Kandidat Temuan (${s(p.title)})</h2>
          <p class="subline">Isi empat kandidat temuan lalu pilih 1 sampai 3 temuan yang akan diterbitkan ke Laporan Resmi Direksi.</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <span class="badge ${A>=1&&A<=3?"is-ok":"is-warn"}">${A} dari 4 dipilih</span>
          ${o?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${w?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${w?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${_.map((U,H)=>`
          <div class="cur-card ${U.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${H}" ${U.selected?"checked":""} ${o?"":"disabled"}>
                <span>Kandidat ${H+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${H+1}" data-cand-prio="${H}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${o?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(le=>`<option value="${le}" ${U.priority===le?"selected":""}>${le}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${H}">Topik</label>
              <input id="cand-topic-${H}" type="text" maxlength="60" data-cand-field="${H}:topic" value="${s(U.topic)}" placeholder="Judul singkat temuan" ${o?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${H}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${H}" maxlength="260" data-cand-field="${H}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${o?"":"disabled"}>${s(U.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${H}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${H}" maxlength="240" data-cand-field="${H}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${o?"":"disabled"}>${s(U.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${H}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${H}" type="text" maxlength="60" data-cand-field="${H}:pic_target" value="${s(U.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${o?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${H}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${H}" data-cand-ev="${H}" ${o?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${k.map(le=>`<option value="${s(le.key)}" ${U.evidence===le.key?"selected":""}>${s(le.label)}</option>`).join("")}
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
      ${Ht(p,a)}
    </aside>
  `,Rt(e,a,t),e.querySelectorAll("[data-cmp]").forEach(U=>{U.addEventListener("click",()=>t.onSelectComparator(U.dataset.cmp))}),e.querySelectorAll("[data-open-basis]").forEach(U=>{U.addEventListener("click",()=>{const H=U.dataset.openBasis;H&&(t.onSelectOpenPeriodBasis?t.onSelectOpenPeriodBasis(H):(a.openPeriodBasis=H,Ya(a,t)))})}),ja(e,t.onOpenDrilldown,t.onCloseDrilldown);const P=e.querySelector('[data-cmp][aria-pressed="true"]');P&&typeof P.scrollIntoView=="function"&&P.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-select-row]").forEach(U=>{U.addEventListener("click",()=>{const H=U.dataset.selectRow;H&&t.onSelectRow(H)})});const I=e.querySelector("#analyst-drawer");I&&Gt(I,p,a,t),(J=e.querySelector("#analyst-drawer-backdrop"))==null||J.addEventListener("click",()=>t.onCloseAnalystDrawer()),(ne=e.querySelector("#inp-general-notes"))==null||ne.addEventListener("input",U=>{t.onUpdateGeneralNotes(U.target.value)}),(X=e.querySelector("#btn-analyze-section"))==null||X.addEventListener("click",()=>{t.onAnalyzeFindings(p.key)}),(te=e.querySelector("#btn-analyze-all"))==null||te.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),e.querySelectorAll("[data-cand-sel]").forEach(U=>{U.addEventListener("change",()=>{t.onUpdateCandidate(p.key,Number(U.dataset.candSel??0),{selected:U.checked})})}),e.querySelectorAll("[data-cand-prio]").forEach(U=>{U.addEventListener("change",()=>{t.onUpdateCandidate(p.key,Number(U.dataset.candPrio??0),{priority:U.value})})}),e.querySelectorAll("[data-cand-ev]").forEach(U=>{U.addEventListener("change",()=>{t.onUpdateCandidate(p.key,Number(U.dataset.candEv??0),{evidence:U.value})})}),e.querySelectorAll("[data-cand-field]").forEach(U=>{U.addEventListener("input",()=>{const[H,le]=(U.dataset.candField??"").split(":");t.onUpdateCandidate(p.key,Number(H),{[le]:U.value})})})}function ut(e,a){const t=document.getElementById("analyst-body-slot");if(!t||!e.workspace||!e.draft)return!1;document.querySelectorAll("[data-an-sub]").forEach(r=>{const o=r.dataset.anSub===e.analystSubTab;r.setAttribute("aria-selected",String(o)),o&&typeof r.scrollIntoView=="function"&&r.scrollIntoView({inline:"nearest",block:"nearest"})});const n=e.analystSubTab!=="Simulasi"&&e.analystSubTab!=="Pemeriksaan"&&e.analystSubTab!=="Analisis_Pendukung",l=document.getElementById("btn-open-analyst-drawer");return l&&(l.style.display=n?"":"none"),Vt(t,e,a,!0),!0}function si(e,a,t){var k,w,y,h,m,b;if(a.workLoading&&!a.workspace){e.innerHTML=_n();return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${s(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(k=e.querySelector("#btn-work-retry"))==null||k.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,l=a.draft;if(!n||!l){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const r=Ke(a,"edit"),o=n.report.sections.some($=>$.key==="Ringkasan_Grup"),d=!!(n.report.has_children&&!o),c=[...o?[{key:"Ringkasan_Grup",label:d?"Kontribusi Cabang":"Ringkasan Grup"}]:[],...ei,{key:"Analisis_Pendukung",label:"Analisis Pendukung"},{key:"Simulasi",label:"Simulasi What-If"},{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],p=a.analystSubTab!=="Simulasi"&&a.analystSubTab!=="Pemeriksaan"&&a.analystSubTab!=="Analisis_Pendukung",g=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${s(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",S=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',C=`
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
          <button type="button" class="btn" id="btn-open-analyst-drawer" style="${p?"":"display:none;"}">Inspeksi</button>
          <button type="button" class="btn" id="btn-reload-work">Muat Ulang</button>
        </div>
      </div>
    </div>
  `,u=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map($=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${$.key}" aria-selected="${a.analystSubTab===$.key}">${s($.label)}</button>`).join("")}
      </div>
    </div>
  `,v=(()=>{var T;const $=a.closeChecklist;if(!$||$.units.length===0)return"";const P=Ke(a,"approve")&&!((T=a.session)!=null&&T.is_demo),I=a.closeChecklistCollapsed,D=I?"Buka Daftar Periksa Tutup Buku":"Lipat Daftar Periksa Tutup Buku";return`
      <article class="card close-checklist-card ${I?"is-collapsed":""}" id="card-close-checklist" style="margin-bottom:16px;">
        <div class="card-head">
          <div>
            <h2>Daftar Periksa Tutup Buku (${s($.period_id)})</h2>
            <p class="subline">Pantau kesiapan 4 tahap tutup buku seluruh unit sebelum konsolidasi grup.</p>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="badge ${$.group_ready?"is-ok":"is-warn"}">${$.group_ready?"Siap Konsolidasi Grup":`Menunggu ${$.blocking_units.length} Unit`}</span>
            <button
              type="button"
              class="btn collapse-chevron-btn"
              id="btn-toggle-close-checklist"
              aria-expanded="${!I}"
              aria-controls="close-checklist-body"
              aria-label="${D}"
              title="${D}"
            >
              ${Et}
            </button>
          </div>
        </div>
        <div class="collapse-panel-wrap" id="close-checklist-body" aria-hidden="${I}">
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
                  ${$.units.map(j=>`
                    <tr>
                      <td><strong>${s(j.entity_name)}</strong></td>
                      ${j.steps.map(J=>{const ne=J.status==="done"?"is-ok":J.status==="blocked"?"is-danger":"is-warn",X=J.status==="done"?"Selesai":J.status==="blocked"?"Tertahan":"Menunggu";if(!J.is_auto&&P){const te=J.status==="done"?"pending":"done";return`<td><button type="button" class="btn" style="padding:3px 10px; font-size:0.76rem; min-height:28px;" data-close-ent="${s(j.entity_id)}" data-close-step="${s(J.step_key)}" data-close-next="${te}"><span class="badge ${ne}" style="border:none; padding:0;">${X}</span></button></td>`}return`<td><span class="badge ${ne}">${X}</span></td>`}).join("")}
                    </tr>`).join("")}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </article>
    `})();e.innerHTML=`
    ${g}
    ${v}
    ${C}
    ${u}
    <div id="analyst-body-slot" class="analyst-body-slot"></div>
    ${qt(a)}
  `,(w=e.querySelector("#btn-toggle-close-checklist"))==null||w.addEventListener("click",()=>{const $=!a.closeChecklistCollapsed;t.onToggleCloseChecklist?t.onToggleCloseChecklist($):(a.closeChecklistCollapsed=$,zt($))}),e.querySelectorAll("[data-close-ent]").forEach($=>{$.addEventListener("click",()=>{const P=$.dataset.closeEnt,I=$.dataset.closeStep,D=$.dataset.closeNext;P&&I&&D&&t.onUpdateCloseStep&&t.onUpdateCloseStep(P,I,D)})}),(y=e.querySelector("#btn-save-draft"))==null||y.addEventListener("click",()=>void t.onSaveDraft()),(h=e.querySelector("#btn-reload-work"))==null||h.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(m=e.querySelector("#btn-reload-conflict"))==null||m.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(b=e.querySelector("#btn-open-analyst-drawer"))==null||b.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach($=>{$.addEventListener("click",()=>t.onSelectSubTab($.dataset.anSub))});const _=e.querySelector('[data-an-sub][aria-selected="true"]');_&&typeof _.scrollIntoView=="function"&&_.scrollIntoView({inline:"nearest",block:"nearest"});const A=e.querySelector("#analyst-body-slot");A&&(Vt(A,a,t,!1),ja(e,t.onOpenDrilldown,t.onCloseDrilldown))}function ka(e){return encodeURIComponent(JSON.stringify(e))}function li(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function ri(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${s(e.badge)}</span>`:"",t=e.rows.map(n=>{const l=n.dot?`<span class="vf-tip-dot" style="background:${s(n.dot)};"></span>`:"",r=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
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
  `}let Be=null,pt=!1;function oi(){pt||(pt=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(Be==null||Be())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(Be==null||Be())}))}function tt(e){oi(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const l=t.querySelector(".vf-crosshair"),r=Array.from(t.querySelectorAll(".vf-chart-col"));if(r.length===0)return;let o=null;const d=()=>{t.classList.remove("has-hover"),r.forEach(g=>g.classList.remove("is-hovered")),l&&l.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),o=null,Be===d&&(Be=null)},c=(g,S)=>{const C=a.getBoundingClientRect(),u=g.getBoundingClientRect(),v=n.offsetWidth||220,_=n.offsetHeight||110,A=8,k=u.left+u.width/2-C.left,y=k>C.width*.56?k-v-14:k+14,h=Math.max(A,Math.min(C.width-v-A,y)),m=S!==void 0?S-C.top-_*.55:u.top-C.top+6,b=Math.max(A,Math.min(Math.max(A,C.height-_-A),m));n.style.left=`${Math.round(h)}px`,n.style.top=`${Math.round(b)}px`},p=(g,S)=>{const C=li(g.dataset.vfTip);if(C){if(Be&&Be!==d&&Be(),Be=d,o!==g){o=g,t.classList.add("has-hover"),r.forEach(v=>v.classList.toggle("is-hovered",v===g));const u=g.dataset.cx;l&&u&&(l.setAttribute("x1",u),l.setAttribute("x2",u),l.classList.add("is-visible")),n.innerHTML=ri(C),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}c(g,S)}};r.forEach(g=>{g.addEventListener("pointerenter",S=>{p(g,S.pointerType==="mouse"?S.clientY:void 0)}),g.addEventListener("pointermove",S=>{S.pointerType==="mouse"&&p(g,S.clientY)}),g.addEventListener("focusin",()=>{p(g)}),g.addEventListener("click",()=>{p(g)})}),t.addEventListener("pointerleave",g=>{g.pointerType==="mouse"&&d()}),a.addEventListener("focusout",g=>{const S=g.relatedTarget;(!S||!a.contains(S))&&d()})})}function di(e){const a=M(e.floor14dIdr)??0,t=e.mode==="monthly"?(e.monthly??[]).slice(-12).map(m=>({shortLabel:m.month_label.split(" ")[0]||m.period_id.slice(5),fullLabel:m.month_label||m.period_id,balance:M(m.closing_balance)??0,inflow:M(m.cash_in)??0,outflow:M(m.cash_out)??0,net:M(m.net_cash)??0})):e.mode==="daily"?e.daily.slice(-21).map(m=>({shortLabel:m.date.slice(5),fullLabel:$e(m.date),balance:M(m.closing_balance)??0,inflow:M(m.cash_in)??0,outflow:M(m.cash_out)??0,net:M(m.net_cash)??0})):e.weekly.slice(-16).map(m=>({shortLabel:m.week_end_date.slice(5),fullLabel:`${$e(m.week_start_date)} s.d. ${$e(m.week_end_date)}`,balance:M(m.closing_balance)??0,inflow:M(m.cash_in)??0,outflow:M(m.cash_out)??0,net:M(m.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),l=Math.max(a*1.15,...t.map(m=>m.balance),1)*1.08,r=780,o=215,d=68,c=20,p=18,g=34,S=r-d-c,C=o-p-g,u=S/t.length,v=Math.max(10,Math.min(34,Math.floor(u*.6))),_=p+C-a/l*C;let A=`<svg class="chart-svg" viewBox="0 0 ${r} ${o}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;A+=`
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
  `;for(const m of[0,.5,1]){const b=p+C-m*C,$=Math.round(l*m/1e6);A+=`<line x1="${d}" y1="${b.toFixed(1)}" x2="${r-c}" y2="${b.toFixed(1)}" stroke="#E4E8F2"/>`,A+=`<text x="${d-8}" y="${(b+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${$} jt</text>`}A+=`<line class="vf-crosshair" x1="${d}" y1="${p}" x2="${d}" y2="${p+C}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((m,b)=>{const $=d+(b+.5)*u,P=d+b*u,I=Math.max(3,Math.max(0,m.balance)/l*C),D=p+C-I,T=b===n,j=m.balance<a,J=T?"url(#vf-cf-bar-sel)":j?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",ne=m.balance-a,X=ka({title:m.fullLabel,badge:j?"Di Bawah Batas":"Aman",badgeTone:j?"warn":"ok",rows:[{label:"Kas Masuk",value:q(m.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:q(m.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:q(m.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:q(ne,!0),tone:ne>=0?"pos":"neg"}]});A+=`<g class="vf-chart-col" data-cf-idx="${b}" data-chart-slot="${b}" data-cx="${$.toFixed(1)}" data-vf-tip="${X}" tabindex="0">`,A+=`<rect class="vf-hit-zone" x="${P.toFixed(1)}" y="${p}" width="${u.toFixed(1)}" height="${C}" fill="transparent"/>`,A+=`<rect class="vf-chart-bar" x="${($-v/2).toFixed(1)}" y="${D.toFixed(1)}" width="${v}" height="${I.toFixed(1)}" rx="3.5" fill="${J}"/>`,(t.length<=14||b%2===0||b===t.length-1)&&(A+=`<text x="${$.toFixed(1)}" y="${o-10}" text-anchor="middle" font-size="10.5" font-weight="${T?"700":"500"}" fill="#1C1B29">${s(m.shortLabel)}</text>`),A+="</g>"}),a>0&&(A+=`<line x1="${d}" y1="${_.toFixed(1)}" x2="${r-c}" y2="${_.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,A+=`<text x="${r-c}" y="${Math.max(14,_-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),A+="</svg>";const k=t[n],w=k.balance-a,y=ve(w,!0),h=(e.mode==="monthly"?t:t.slice(-8)).map(m=>`<tr><td>${s(m.fullLabel)}</td><td class="num">${q(m.inflow)}</td><td class="num">${q(m.outflow)}</td><td class="num">${q(m.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${A}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${s(k.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${q(k.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${q(k.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${q(k.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${y}">${q(w,!0)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${h}</tbody>
        </table>
      </div>
    </details>
  `}function Da(e,a=0,t=!1){var pe;const n=e.map((F,E)=>{const G=M(F.value),z=F.kind??(E===0||E===e.length-1?"total":"delta");return{key:F.key,label:F.label,val:G,kind:z}});if(n.map(F=>F.val).filter(F=>F!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let r=0;const o=n.map((F,E)=>{if(F.val===null)return{...F,idx:E,start:null,end:null};if(F.kind==="total")return r=F.val,{...F,idx:E,start:0,end:F.val};const G=r,z=r+F.val;return r=z,{...F,idx:E,start:G,end:z}}),d=[0];o.forEach(F=>{F.start!==null&&d.push(F.start),F.end!==null&&d.push(F.end)});const c=Math.max(...d),p=Math.min(...d),g=Math.max(c-p,1),S=t?.22:.16,C=c+g*S,u=p<0?p-g*S:0,v=Math.max(C-u,1),_=560,A=t?248:236,k=t?64:56,w=16,y=t?28:22,h=t?48:42,m=_-k-w,b=A-y-h,$=m/o.length,P=Math.min(54,Math.max(24,$*.56)),I=F=>y+(C-F)/v*b,D=I(0),T=t?"12.5":"10",j=t?"14.5":"10",J=t?"12.5":"10",ne=Math.min(Math.max(0,a),o.length-1),X=((pe=o[0])==null?void 0:pe.val)??null;let te=`<svg class="chart-svg" viewBox="0 0 ${_} ${A}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const U=u<0?[C*.85,0,u*.85]:[C*.85,C*.425,0];for(const F of U){const E=I(F),G=Math.abs(F)<.001;te+=`<line x1="${k}" y1="${E.toFixed(1)}" x2="${_-w}" y2="${E.toFixed(1)}" stroke="${G?"#64748B":"#E2E8F0"}" stroke-width="${G?"1.4":"1"}" ${G?'stroke-dasharray="4 3"':""}/>`,te+=`<text x="${k-8}" y="${(E+4).toFixed(1)}" text-anchor="end" font-size="${T}" fill="#475569">${G?"0":`${Math.round(F/1e6)} jt`}</text>`}for(let F=0;F<o.length-1;F++){const E=o[F],G=o[F+1];if(E.end===null||G.start===null)continue;const z=k+(F+.5)*$+P/2,se=k+(F+1.5)*$-P/2,de=I(E.end);te+=`<line class="wf-connector" x1="${z.toFixed(1)}" y1="${de.toFixed(1)}" x2="${se.toFixed(1)}" y2="${de.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(te+=`<line class="vf-crosshair" x1="${k}" y1="${y}" x2="${k}" y2="${y+b}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),o.forEach((F,E)=>{const G=k+(E+.5)*$,z=k+E*$,se=G-P/2,de=E===ne;if(t)te+=`<g class="wf-bar" data-wf-idx="${E}" style="cursor:pointer;">`;else{const ee=F.val!==null&&X!==null&&Math.abs(X)>.01?Math.abs(F.val)/Math.abs(X)*100:null,ce=ka({title:F.label,badge:F.kind==="total"?"Total":"Dampak",badgeTone:F.kind==="total"?"accent":F.val!==null&&F.val<0?"danger":"ok",rows:[{label:"Nilai",value:q(F.val,F.kind==="delta"),tone:F.kind==="delta"&&F.val!==null?F.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:na(ee)},{label:"Posisi Berjalan",value:q(F.end),dot:"#9CB4E8"}]});te+=`<g class="wf-bar vf-chart-col" data-wf-idx="${E}" data-chart-slot="${E}" data-cx="${G.toFixed(1)}" data-vf-tip="${ce}" tabindex="0">`,te+=`<rect class="vf-hit-zone" x="${z.toFixed(1)}" y="${y}" width="${$.toFixed(1)}" height="${b}" fill="transparent"/>`}if(F.val===null||F.start===null||F.end===null)te+=`<text x="${G.toFixed(1)}" y="${(D-10).toFixed(1)}" text-anchor="middle" font-size="${J}" font-style="italic" fill="#475569">n.a.</text>`;else{const ee=I(Math.max(F.start,F.end)),ce=I(Math.min(F.start,F.end)),ye=F.kind==="delta"&&Math.abs(F.val)<.5,xe=ye?3:Math.max(4,ce-ee),we=ye?ee-1.5:ee;let Se=t?"#1E3A5F":"#141D2E";F.kind==="total"?Se=E===0?t?"#1E3A5F":"#141D2E":F.val>=0?"#0F6B43":"#B42318":ye?Se="#64748B":Se=F.val<0?"#B42318":"#0F6B43";const Pe=!t&&de;te+=`<rect class="${t?"":"vf-chart-bar"}" x="${se.toFixed(1)}" y="${we.toFixed(1)}" width="${P.toFixed(1)}" height="${xe.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${Se}" stroke="${Pe?"#5266EB":"none"}" stroke-width="${Pe?"2.2":"0"}"/>`;const De=Math.round(F.val/1e6),He=F.kind==="delta"&&De>0?`+${De} jt`:`${De} jt`,Ge=F.val>=0||F.kind==="delta"?Math.max(t?17:13,we-(t?7:6)):Math.min(y+b+(t?16:12),we+xe+(t?15:12));te+=`<text class="${t?"wf-print-val":""}" x="${G.toFixed(1)}" y="${Ge.toFixed(1)}" text-anchor="middle" font-size="${j}" font-weight="${t||de?"700":"600"}" fill="#0F172A">${s(He)}</text>`}const L=F.label.split(" "),B=!t&&de?"700":t?"500":"400";L.length>1&&F.label.length>10?(te+=`<text x="${G.toFixed(1)}" y="${A-(t?24:20)}" text-anchor="middle" font-size="${J}" font-weight="${B}" fill="#334155">${s(L[0])}</text>`,te+=`<text x="${G.toFixed(1)}" y="${A-8}" text-anchor="middle" font-size="${J}" font-weight="${B}" fill="#334155">${s(L.slice(1).join(" "))}</text>`):te+=`<text x="${G.toFixed(1)}" y="${A-(t?14:12)}" text-anchor="middle" font-size="${J}" font-weight="${B}" fill="#334155">${s(F.label)}</text>`,te+="</g>"}),te+="</svg>";const H=o[ne],le=H.val!==null&&X!==null&&Math.abs(X)>.01?Math.abs(H.val)/Math.abs(X)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?te:`<div class="chart-stage">${te}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${s(H.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${s(q(H.val,H.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${s(na(le))}</strong></span>
      <span>Posisi berjalan: <strong>${s(q(H.end))}</strong></span>
    </div>
  `}function aa(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const l=t==="pnl"?e.rev_jt:e.cfo_jt,r=t==="pnl"?e.ni_jt:e.conv_pct,o=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",d=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",c=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",p=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",g=Math.min(Math.max(0,a),e.labels.length-1),S=[...l,...t==="pnl"?r:[]].filter(ne=>ne!==null&&Number.isFinite(ne)),C=Math.max(...S.map(ne=>Math.abs(ne)),1)*(n?1.28:1.15),u=n?540:480,v=n?225:215,_=n?18:44,A=16,k=n?30:22,w=n?30:34,y=u-_-A,h=v-k-w,m=y/e.labels.length,b=n?24:12,$=n?8:4;let P=`<svg class="chart-svg" viewBox="0 0 ${u} ${v}" role="img" aria-label="Grafik tren ${s(e.title_suffix)}">`;n||(P+=`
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
    `),P+=`<line x1="${_}" y1="${k+h}" x2="${u-A}" y2="${k+h}" stroke="#B6C5D8"/>`,n||(P+=`<line class="vf-crosshair" x1="${_}" y1="${k}" x2="${_}" y2="${k+h}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((ne,X)=>{const te=_+(X+.5)*m,U=_+X*m,H=l[X]??null,le=r[X]??null,pe=X===g,F=te-b-$/2,E=te+$/2;if(n)P+=`<g data-trend-idx="${X}" style="cursor:pointer;">`;else{const G=H===null?"n.a.":`${H.toFixed(1).replace(".",",")} jt`,z=le===null?"n.a.":t==="pnl"?`${le.toFixed(1).replace(".",",")} jt`:na(le),se=ka({title:ne,badge:e.title_suffix,badgeTone:"accent",rows:[{label:o,value:G,dot:"#5266EB"},{label:d,value:z,dot:"#9CB4E8"}]});P+=`<g class="vf-chart-col" data-trend-idx="${X}" data-chart-slot="${X}" data-cx="${te.toFixed(1)}" data-vf-tip="${se}" tabindex="0">`,P+=`<rect class="vf-hit-zone" x="${U.toFixed(1)}" y="${k}" width="${m.toFixed(1)}" height="${h}" fill="transparent"/>`}if(H===null&&le===null)P+=`<text x="${te.toFixed(1)}" y="${(k+h/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(H!==null){const G=Math.abs(H)<.001?2:Math.max(4,Math.abs(H)/C*h),z=k+h-G,se=n?"#1E3A5F":pe?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(P+=`<rect class="${n?"":"vf-chart-bar"}" x="${F.toFixed(1)}" y="${z.toFixed(1)}" width="${b}" height="${G.toFixed(1)}" rx="${n?"2":"3"}" fill="${se}"/>`,n){const de=Math.max(17,z-6);P+=`<text class="trend-print-val" x="${(F+b/2).toFixed(1)}" y="${de.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(H)}</text>`}}if(le!==null){const G=t==="pnl"?Math.abs(le)/C:Math.min(1,Math.abs(le)/100),z=Math.abs(le)<.001?2:Math.max(4,G*h),se=k+h-z,de=n?"#2563EB":pe?"#141D2E":"#9CB4E8";if(P+=`<rect class="${n?"":"vf-chart-bar"}" x="${E.toFixed(1)}" y="${se.toFixed(1)}" width="${b}" height="${z.toFixed(1)}" rx="${n?"2":"3"}" fill="${de}"/>`,n){const L=Math.max(17,se-6),B=t==="pnl"?`${Math.round(le)}`:`${Math.round(le)}%`;P+=`<text class="trend-print-val" x="${(E+b/2).toFixed(1)}" y="${L.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${B}</text>`}}}P+=`<text x="${te.toFixed(1)}" y="${v-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&pe?"700":"500"}" fill="#0F172A">${s(ne)}</text>`,P+="</g>"}),P+="</svg>";const I=l[g],D=r[g],T=I==null?'<span class="val-na">n.a.</span>':`<strong>${I.toFixed(1).replace(".",",")} jt</strong>`,j=D==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${D.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${na(D)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${s(c)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${s(p)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?P:`<div class="chart-stage">${P}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${s(e.labels[g])}</strong></span>
      <span>${s(o)}: ${T}</span>
      <span>${s(d)}: ${j}</span>
    </div>
  `}function Yt(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const l=a.map(b=>M(b)),r=t.map(b=>M(b)),o=[...l,...r].filter(b=>b!==null);if(!o.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const d=Math.max(...o.map(b=>Math.abs(b)),1)*(n?1.24:1.15),c=640,p=n?228:210,g=n?68:64,S=18,C=n?28:22,u=n?36:34,v=c-g-S,_=p-C-u,A=v/e.length,k=Math.min(48,A*.52),w=n?"12.5":"10.5",y=n?"14.5":"10";let h=`<svg class="chart-svg" viewBox="0 0 ${c} ${p}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(h+=`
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
    `);for(const b of[0,.5,1]){const $=C+_-b*_;h+=`<line x1="${g}" y1="${$.toFixed(1)}" x2="${c-S}" y2="${$.toFixed(1)}" stroke="#D2DCE8"/>`,h+=`<text x="${g-8}" y="${($+4).toFixed(1)}" text-anchor="end" font-size="${w}" fill="#475569">${Math.round(d*b/1e6)} jt</text>`}n||(h+=`<line class="vf-crosshair" x1="${g}" y1="${C}" x2="${g}" y2="${C+_}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((b,$)=>{const P=g+($+.5)*A,I=g+$*A,D=l[$],T=r[$],j=D!==null&&T!==null&&D<T;if(!n){const J=D!==null&&T!==null?D-T:null,ne=ka({title:`Proyeksi ${b}`,badge:j?"Di Bawah Batas":"Aman",badgeTone:j?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:q(D),dot:j?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:q(T),dot:"#B42318"},...J!==null?[{label:"Selisih Batas Aman",value:q(J,!0),tone:J>=0?"pos":"neg"}]:[]]});h+=`<g class="vf-chart-col" data-chart-slot="${$}" data-cx="${P.toFixed(1)}" data-vf-tip="${ne}" tabindex="0">`,h+=`<rect class="vf-hit-zone" x="${I.toFixed(1)}" y="${C}" width="${A.toFixed(1)}" height="${_}" fill="transparent"/>`}if(D===null)h+=`<text x="${P.toFixed(1)}" y="${(C+_/2).toFixed(1)}" text-anchor="middle" font-size="${w}" font-style="italic" fill="#475569">n.a.</text>`;else{const J=Math.max(4,Math.max(0,D)/d*_),ne=C+_-J,X=n?j?"#D97706":"#1E3A5F":j?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";h+=`<rect class="${n?"":"vf-chart-bar"}" x="${(P-k/2).toFixed(1)}" y="${ne.toFixed(1)}" width="${k.toFixed(1)}" height="${J.toFixed(1)}" rx="${n?"2":"4"}" fill="${X}"/>`;const te=Math.max(n?17:12,ne-(n?7:5));h+=`<text class="${n?"proj-print-val":""}" x="${P.toFixed(1)}" y="${te.toFixed(1)}" text-anchor="middle" font-size="${y}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(D/1e6)} jt</text>`}h+=`<text x="${P.toFixed(1)}" y="${p-10}" text-anchor="middle" font-size="${w}" fill="#475569">${s(b)}</text>`,n||(h+="</g>")});const m=r.find(b=>b!==null&&b>0);if(m){const b=C+_-m/d*_;h+=`<line x1="${g}" y1="${b.toFixed(1)}" x2="${c-S}" y2="${b.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return h+="</svg>",`<div class="chart-wrap">${n?h:`<div class="chart-stage">${h}</div>`}</div>`}function mt(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),l=new Date(Date.UTC(2026,0,1)),r=new Date(Date.UTC(2026,11,31)),o=n<l?l:n>r?r:n,d=o.getUTCFullYear(),c=String(o.getUTCMonth()+1).padStart(2,"0"),p=String(o.getUTCDate()).padStart(2,"0");return`${d}-${c}-${p}`}function Jt(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function Xt(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=Jt(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${s(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${s(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${s(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${s(q(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${s($e(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${s($e(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${s(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${s(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${s(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${s($e(e.paid_date))}</p>`:""}
  `}function Ja(e){var o;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const l=((o=e.monPayables)==null?void 0:o.invoices)??[],r=l.find(d=>d.invoice_id===e.monSelectedInvoiceId)??l[0]??null;return n.innerHTML=Xt(r),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(d=>{const c=d.closest("tr");if(c){const p=e.monDrawerOpen&&d.dataset.invId===(r==null?void 0:r.invoice_id);c.classList.toggle("is-selected",p)}}),!0}function ci(e,a,t){var ye,xe,we,Se,Pe,De,He,Ye,Ge,sa,la,f,K,Y;if(a.monLoading&&!a.monOverview){e.innerHTML=xn();return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${s(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(ye=e.querySelector("#btn-mon-retry"))==null||ye.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,l=a.monPayables;if(!n||!l){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(xe=e.querySelector("#btn-mon-reload"))==null||xe.addEventListener("click",()=>void t.onReload());return}const r=n.summary,o=l.summary,d=lt(r.cash_band),c=M(r.liquid_cash_idr),p=M(r.cash_floor_14d_idr),g=M(r.buffer_above_floor_idr),S=M(r.peak_daily_burn_idr),C=M(r.period_cash_in_idr),u=M(r.period_cash_out_idr),v=M(r.period_net_cash_idr),_=M(o.total_open_idr),A=M(o.overdue_idr),k=M(o.due_7d_idr),w=M(o.paid_idr),y=c!==null&&p!==null&&p>0?(c-p)/p*100:null,h=ve(y,!0,!0),m=y===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${h}">${s(me(y,!0))}</span> ${y>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,b=_!==null&&c!==null&&c>0?_/c*100:null,$=A!==null&&_!==null?_>0?A/_*100:0:null,P=k!==null&&_!==null?_>0?k/_*100:0:null,I=p!==null&&c!==null&&c>0?p/c*100:null,D=C!==null&&u!==null&&u>0?C/u*100:null,T=u!==null&&C!==null&&C>0?u/C*100:null,j=v!==null&&C!==null&&C>0?v/C*100:null,J=S!==null&&p!==null&&p>0?S/p*100:null,ne=(_??0)+(w??0),X=w!==null?ne>0?w/ne*100:0:null,te=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],U=[{key:"liquid_cash",title:`Total Kas Likuid (per ${$e(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${d.text} (${Wa(r.runway_days)})`,badgeClass:d.badgeClass,valueText:q(r.liquid_cash_idr),footHtml:m},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${o.total_open_count} faktur`,valueText:q(o.total_open_idr),footHtml:`${s(me(b))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${o.overdue_count} faktur`,badgeClass:o.overdue_count>0?"is-danger":"is-ok",valueText:q(o.overdue_idr),footHtml:`${s(me($))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${o.due_7d_count} faktur`,badgeClass:o.due_7d_count>0?"is-warn":"",valueText:q(o.due_7d_idr),footHtml:`${s(me(P))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:q(r.cash_floor_14d_idr),footHtml:`${s(me(I))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(g??0)>=0?"Aman":"Defisit",badgeClass:(g??0)>=0?"is-ok":"is-danger",valueText:q(r.buffer_above_floor_idr),footHtml:m},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:q(r.period_cash_in_idr),footHtml:`${s(me(D))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:q(r.period_cash_out_idr),footHtml:`${s(me(T))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(v??0)>=0?"Surplus":"Defisit",badgeClass:(v??0)>=0?"is-ok":"is-warn",valueText:q(r.period_net_cash_idr),footHtml:`${s(me(j))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:q(r.peak_daily_burn_idr),footHtml:`${s(me(J))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${o.paid_count} faktur`,badgeClass:"is-ok",valueText:q(o.paid_idr),footHtml:`${s(me(X))} dari total tagihan`}],H=at(a.kpiSlots,"monitoring",U,te,4),le=It("monitoring",U,H),pe=n.units.length>1?n.is_group?'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Unit Bisnis</h2><p class="subline">Ringkasan saldo kas likuid dan batas aman 14 hari pada setiap unit bisnis.</p></div></div>':'<div class="card-head" style="margin-bottom:10px;"><div><h2 style="margin:0;">Posisi Kas per Cabang</h2><p class="subline">Sub-konsolidasi kas likuid dari masing-masing cabang di bawah unit ini.</p></div></div>':"",F=n.units.length>1?`${pe}<div class="unit-pulse-strip" aria-label="${n.is_group?"Ringkasan likuiditas per unit bisnis":"Ringkasan likuiditas per cabang"}">${n.units.map(R=>{const N=lt(R.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${s(R.entity_name)}</span>
                  <span class="badge ${N.badgeClass}">${s(N.text)} (${s(Wa(R.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${s(q(R.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${s(q(R.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",E=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",z=[{id:"7d",label:"7 Hari",start:mt(E,-6),end:E},{id:"30d",label:"30 Hari",start:mt(E,-29),end:E},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(R=>{const N=a.monStartDate===R.start&&a.monEndDate===R.end;return`<button type="button" class="seg-btn" data-date-preset="${R.id}" data-start="${R.start}" data-end="${R.end}" aria-pressed="${N}">${s(R.label)}</button>`}).join(""),se=a.monChartMode==="monthly"?"Tren Saldo Kas Bulanan":a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",de=a.monChartMode==="monthly"?"Perbandingan saldo kas penutupan akhir bulan terhadap batas aman 14 hari.":a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",L=di({mode:a.monChartMode,monthly:n.monthly_series??[],weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:r.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),B=l.invoices,ee=B.find(R=>R.invoice_id===a.monSelectedInvoiceId)??B[0]??null,ce=B.length===0?`<div class="state-box">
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
              ${B.map(R=>{const N=Jt(R.aging_bucket,R.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(ee==null?void 0:ee.invoice_id)===R.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${s(R.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${s(R.supplier_name)}</span>
                            <span class="row-sub">${s(R.invoice_id)} | ${s(R.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${s(R.entity_name)}</td>
                      <td style="white-space:nowrap;">${s($e(R.due_date))}</td>
                      <td><span class="badge ${N.cls}">${s(N.label)}</span></td>
                      <td class="num">${s(q(R.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${s(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${F}

    ${le}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${s(se)}</h2>
          <p class="subline">${s(de)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-monthly" aria-pressed="${a.monChartMode==="monthly"}">Bulanan</button>
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${a.monChartMode==="weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${a.monChartMode==="daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${z}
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
      ${L}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Operasional Utang, Piutang, dan Rekonsiliasi Bank</h2>
          <p class="subline">Pantau arus kas keluar (AP), umur piutang kas masuk (AR), serta pencocokan rekening koran bank.</p>
        </div>
        <div class="seg-group" role="tablist" aria-label="Sub-tab operasional monitoring">
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ap" aria-selected="${a.monOpsTab==="ap"}">Utang Usaha (${B.length})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="ar" aria-selected="${a.monOpsTab==="ar"}">Piutang AR (${((we=a.monArAging)==null?void 0:we.summary.open_count)??0})</button>
          <button type="button" role="tab" class="seg-btn" data-mon-ops-tab="bank" aria-selected="${a.monOpsTab==="bank"}">Rekonsiliasi Bank (${((Se=a.monBankRecon)==null?void 0:Se.summary.total_lines)??0})</button>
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
            ${ce}`:a.monOpsTab==="ar"?(()=>{const R=a.monArAging;if(!R)return ha(4,5,"Memuat data umur Piutang Usaha...");const N=R.summary.buckets.map(W=>`
                  <div class="kv-cell">
                    <span>${s(W.label)} (${W.count})</span>
                    <strong>${s(q(W.amount_idr))}</strong>
                  </div>`).join(""),ae=R.invoices.map(W=>`
                  <tr>
                    <td><strong>${s(W.customer_name)}</strong><div class="subline">${s(W.invoice_id)}</div></td>
                    <td>${s(W.entity_name)}</td>
                    <td style="white-space:nowrap;">${s($e(W.due_date))}</td>
                    <td><span class="badge ${W.days_overdue>30?"is-danger":W.days_overdue>0?"is-warn":"is-ok"}">${s(W.aging_label)}</span></td>
                    <td class="num">${s(q(W.outstanding_idr))}</td>
                  </tr>`).join("");return`
                  <div class="kv-mini" style="margin-bottom:14px;">${N}</div>
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Pelanggan &amp; Faktur</th><th>Unit</th><th>Jatuh Tempo</th><th>Kelompok Umur</th><th class="num">Sisa Piutang</th></tr>
                      </thead>
                      <tbody>${ae||'<tr><td colspan="5">Belum ada faktur piutang terbuka.</td></tr>'}</tbody>
                    </table>
                  </div>`})():(()=>{var fe;const R=a.monBankRecon,N=a.companyId===a.entityId,ae=!!((fe=a.session)!=null&&fe.is_demo),W=R?`<div class="kv-mini" style="margin-bottom:14px;">
                       <div class="kv-cell"><span>Saldo Buku Kas</span><strong>${s(q(R.summary.book_cash_idr))}</strong></div>
                       <div class="kv-cell"><span>Saldo Rekening Bank</span><strong>${R.summary.bank_balance_idr?s(q(R.summary.bank_balance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Selisih Bank vs Buku</span><strong>${R.summary.variance_idr?s(q(R.summary.variance_idr)):"n.a."}</strong></div>
                       <div class="kv-cell"><span>Baris Cocok / Tinjau</span><strong>${R.summary.matched_count} / ${R.summary.unmatched_count}</strong></div>
                     </div>`:"",oe=!N&&!ae?`<form id="form-bank-import" style="display:flex; flex-direction:column; gap:8px; margin-bottom:14px;">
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
                     </form>`:`<p class="subline" style="margin-bottom:12px;">${N?"Pilih salah satu unit bisnis untuk mengimpor berkas mutasi rekening bank.":"Mode Demo (Baca Saja): impor mutasi bank dinonaktifkan."}</p>`,re=((R==null?void 0:R.lines)??[]).map(Z=>`
                  <tr>
                    <td style="white-space:nowrap;">${s($e(Z.txn_date))}</td>
                    <td><span class="badge ${Z.direction==="credit"?"is-ok":"is-warn"}">${Z.direction==="credit"?"Masuk (AR)":"Keluar (AP)"}</span></td>
                    <td><strong>${s(Z.reference||"-")}</strong><div class="subline">${s(Z.counterparty||"-")}</div></td>
                    <td class="num">${s(q(Z.amount_idr))}</td>
                    <td><span class="badge ${Z.match_status==="unmatched"?"is-warn":"is-ok"}">${Z.match_status==="confirmed"?"Terkonfirmasi":Z.match_status==="auto_matched"?`Cocok (${Z.target_ref})`:"Perlu Tinjauan"}</span></td>
                    <td>${!ae&&Z.match_status!=="confirmed"?`<button type="button" class="btn" data-bank-confirm="${s(Z.id)}" data-bank-ref="${s(Z.target_ref||Z.reference||"MANUAL")}">Konfirmasi</button>`:`<span class="subline">${s(Z.matched_by||"-")}</span>`}</td>
                  </tr>`).join("");return`
                  ${W}
                  ${oe}
                  <div class="table-wrap">
                    <table class="data-table">
                      <thead>
                        <tr><th>Tanggal</th><th>Arah</th><th>Referensi &amp; Uraian</th><th class="num">Nominal</th><th>Status</th><th>Aksi</th></tr>
                      </thead>
                      <tbody>${re||'<tr><td colspan="6">Belum ada baris mutasi bank diimpor untuk cakupan ini.</td></tr>'}</tbody>
                    </table>
                  </div>`})()}
    </article>

    ${(()=>{var W,oe;const R=((W=a.monInvoiceDrafts)==null?void 0:W.drafts)??[];if(R.length===0)return"";const N=((oe=a.monInvoiceDrafts)==null?void 0:oe.pending_count)??0,ae=!!(a.session&&a.session.scopes.some(re=>re.company_id===a.companyId&&(re.entity_id===a.entityId||re.entity_id==="*")&&re.permissions.includes("approve")));return`
    <article class="card" id="card-wa-ocr-drafts">
      <div class="card-head">
        <div>
          <h2>Antrean Draf Faktur WhatsApp (OCR)</h2>
          <p class="subline">Faktur tempo dari bot WhatsApp yang menunggu persetujuan masuk ke daftar tagihan resmi.</p>
        </div>
        <span class="badge ${N>0?"is-warn":"is-ok"}">${N} menunggu tinjauan</span>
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
            ${R.map(re=>{const fe=re.status==="approved"?'<span class="badge is-ok">Disetujui</span>':re.status==="rejected"?'<span class="badge is-danger">Ditolak</span>':'<span class="badge is-warn">Menunggu</span>',Z=re.status==="pending_review"&&ae?`<div style="display:flex; gap:6px; flex-wrap:wrap;">
                         <button type="button" class="btn btn-primary" data-wa-draft-approve="${s(re.id)}">Setujui</button>
                         <button type="button" class="btn" data-wa-draft-reject="${s(re.id)}">Tolak</button>
                       </div>`:`<span class="subline">${s(re.reviewed_by||"Selesai")}</span>`;return`
                  <tr>
                    <td>
                      <strong>${s(re.invoice_number)}</strong>
                      <div class="subline">${s(re.supplier_name)} (${s(re.item_name)})</div>
                    </td>
                    <td>${s(re.entity_name)}</td>
                    <td style="white-space:nowrap;">${s($e(re.due_date))}</td>
                    <td class="num">${s(q(re.amount_idr))}</td>
                    <td>${fe}</td>
                    <td>${Z}</td>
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
        ${Xt(ee)}
      </div>
    </aside>
  `,Ft({root:e,scopeKey:"monitoring",catalog:U,defaultKeys:te,activeKeys:H,onChangeSlots:t.onChangeKpiSlots}),(Pe=e.querySelector("#btn-mon-retry-inline"))==null||Pe.addEventListener("click",()=>void t.onReload()),(De=e.querySelector("#btn-cf-monthly"))==null||De.addEventListener("click",()=>void t.onChartModeChange("monthly")),(He=e.querySelector("#btn-cf-weekly"))==null||He.addEventListener("click",()=>void t.onChartModeChange("weekly")),(Ye=e.querySelector("#btn-cf-daily"))==null||Ye.addEventListener("click",()=>void t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(R=>{R.addEventListener("click",()=>{t.onSelectChartIdx(Number(R.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(R=>{R.addEventListener("click",()=>{const N=R.dataset.start||"2026-01-01",ae=R.dataset.end||"2026-12-31";t.onDateRangeChange(N,ae)})}),(Ge=e.querySelector("#form-date-range"))==null||Ge.addEventListener("submit",R=>{var W,oe;R.preventDefault();const N=((W=e.querySelector("#mon-start"))==null?void 0:W.value)||"2026-01-01",ae=((oe=e.querySelector("#mon-end"))==null?void 0:oe.value)||"2026-12-31";if(N>ae){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(N,ae)}),(sa=e.querySelector("#form-payables-filter"))==null||sa.addEventListener("submit",R=>{var W,oe;R.preventDefault();const N=((W=e.querySelector("#flt-pay-status"))==null?void 0:W.value)??"all",ae=((oe=e.querySelector("#flt-pay-search"))==null?void 0:oe.value.trim())??"";t.onFilterPayables(N,ae)}),(la=e.querySelector("#btn-reset-payables"))==null||la.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(R=>{R.addEventListener("click",()=>{const N=R.dataset.invId;N&&t.onSelectInvoice(N)})}),(f=e.querySelector("#btn-close-mon-drawer"))==null||f.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(K=e.querySelector("#mon-drawer-backdrop"))==null||K.addEventListener("click",()=>t.onCloseInvoiceDrawer()),e.querySelectorAll("[data-wa-draft-approve]").forEach(R=>{R.addEventListener("click",()=>{const N=R.dataset.waDraftApprove;N&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(N,"approve","Disetujui melalui Monitoring Harian.")})}),e.querySelectorAll("[data-wa-draft-reject]").forEach(R=>{R.addEventListener("click",()=>{const N=R.dataset.waDraftReject;N&&t.onDecideInvoiceDraft&&t.onDecideInvoiceDraft(N,"reject","Ditolak oleh operator keuangan.")})}),e.querySelectorAll("[data-mon-ops-tab]").forEach(R=>{R.addEventListener("click",()=>{const N=R.dataset.monOpsTab;N&&t.onSelectMonOpsTab&&t.onSelectMonOpsTab(N)})}),(Y=e.querySelector("#form-bank-import"))==null||Y.addEventListener("submit",R=>{var W,oe;R.preventDefault();const N=((W=e.querySelector("#sel-bank-fmt"))==null?void 0:W.value)??"auto",ae=((oe=e.querySelector("#txt-bank-statement"))==null?void 0:oe.value.trim())??"";ae&&t.onImportBankStatement&&t.onImportBankStatement(ae,N)}),e.querySelectorAll("[data-bank-confirm]").forEach(R=>{R.addEventListener("click",()=>{const N=R.dataset.bankConfirm,ae=R.dataset.bankRef||"MANUAL";N&&t.onConfirmBankMatch&&t.onConfirmBankMatch(N,"confirmed",ae)})}),tt(e)}const Qt=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],ui=[2025,2026,2027,2028],bt='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',pi='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',Xa={base:"Dasar",upside:"Optimis",downside:"Konservatif"},mi=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],bi=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function gi(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?mi:bi}const fi={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},google_sheets_live:{title:"Google Sheets Privat (Live)",desc:"Tarik otomatis transaksi kas harian atau neraca saldo dari tautan Google Sheets privat via Service Account."},local_folder_sync:{title:"Folder Sinkronisasi Lokal",desc:"Pantau berkas .xlsx atau .csv di folder Google Drive Desktop atau OneDrive Sync dengan anti-duplikat SHA-256."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function he(e){const a=M(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function Qa(e){const a=M(e);return a===null?"0":String(Math.round(a/1e6))}function vi(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function We(e,a){return Xa[e]?Xa[e]:a||e}function Zt(e,a,t){var _,A,k,w,y,h,m,b,$,P,I,D,T,j,J,ne,X,te,U,H,le,pe,F,E,G,z,se,de;const n=e.scored_drivers??t,l=new Map((n??[]).map(L=>[L.key,L])),r=(L,B)=>{const ee=M(L);return ee===null?B:ee},o=a.revenue_growth_pct??((_=l.get("revenue_growth_pct"))==null?void 0:_.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",d=a.variable_cost_ratio??e.drivers.variable_cost_ratio,c=d!=null?(r(d,.4)*100).toFixed(1):"40.0",p=a.cogs_ratio_pct??((A=l.get("cogs_ratio_pct"))==null?void 0:A.value)??e.drivers.cogs_ratio_pct??c,g=a.opex_change_pct??((k=l.get("opex_change_pct"))==null?void 0:k.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",S=r(a.ar_days??e.drivers.ar_days,18),C=r(a.ap_days??e.drivers.ap_days,24),u=String(Math.round(S-C)),v=a.working_capital_days??((w=l.get("working_capital_days"))==null?void 0:w.value)??e.drivers.working_capital_days??u;return[{key:"revenue_growth_pct",label:((y=l.get("revenue_growth_pct"))==null?void 0:y.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(r(o,0)).toFixed(1),min:((h=l.get("revenue_growth_pct"))==null?void 0:h.min)??-30,max:((m=l.get("revenue_growth_pct"))==null?void 0:m.max)??50,step:((b=l.get("revenue_growth_pct"))==null?void 0:b.step)??.5,impact_score:(($=l.get("revenue_growth_pct"))==null?void 0:$.impact_score)??35,rationale:((P=l.get("revenue_growth_pct"))==null?void 0:P.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((I=l.get("cogs_ratio_pct"))==null?void 0:I.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(r(p,40)).toFixed(1),min:((D=l.get("cogs_ratio_pct"))==null?void 0:D.min)??10,max:((T=l.get("cogs_ratio_pct"))==null?void 0:T.max)??85,step:((j=l.get("cogs_ratio_pct"))==null?void 0:j.step)??.5,impact_score:((J=l.get("cogs_ratio_pct"))==null?void 0:J.impact_score)??25,rationale:((ne=l.get("cogs_ratio_pct"))==null?void 0:ne.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((X=l.get("opex_change_pct"))==null?void 0:X.label)??"Perubahan Beban Operasional",unit:"%",value:Number(r(g,2)).toFixed(1),min:((te=l.get("opex_change_pct"))==null?void 0:te.min)??-20,max:((U=l.get("opex_change_pct"))==null?void 0:U.max)??30,step:((H=l.get("opex_change_pct"))==null?void 0:H.step)??.5,impact_score:((le=l.get("opex_change_pct"))==null?void 0:le.impact_score)??20,rationale:((pe=l.get("opex_change_pct"))==null?void 0:pe.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((F=l.get("working_capital_days"))==null?void 0:F.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(r(v,-6))),min:((E=l.get("working_capital_days"))==null?void 0:E.min)??-30,max:((G=l.get("working_capital_days"))==null?void 0:G.max)??60,step:((z=l.get("working_capital_days"))==null?void 0:z.step)??1,impact_score:((se=l.get("working_capital_days"))==null?void 0:se.impact_score)??20,rationale:((de=l.get("working_capital_days"))==null?void 0:de.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function yi(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),l=u=>n.reduce((v,_)=>v+(M(u(_))??0),0).toFixed(2),r=n.some(u=>M(u.budget_revenue_idr)!==null),o=l(u=>u.revenue_idr),d=l(u=>u.net_income_idr),c=r?l(u=>u.budget_revenue_idr):null,p=r?l(u=>u.budget_net_income_idr):null,g=c!==null?((M(o)??0)-(M(c)??0)).toFixed(2):null,S=p!==null?((M(d)??0)-(M(p)??0)).toFixed(2):null,C=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(u=>u.period_id),is_locked_actual:n.length>0&&n.every(u=>u.is_locked_actual),revenue_idr:o,cogs_idr:l(u=>u.cogs_idr),gross_profit_idr:l(u=>u.gross_profit_idr),opex_idr:l(u=>u.opex_idr),ebitda_idr:l(u=>u.ebitda_idr),tax_idr:l(u=>u.tax_idr),net_income_idr:d,ending_cash_idr:(C==null?void 0:C.ending_cash_idr)??"0.00",budget_revenue_idr:c,budget_net_income_idr:p,variance_revenue_idr:g,variance_net_income_idr:S})}return a}function hi(e,a){var I,D;if(!e.length)return"";const t=720,n=242,l=58,r=16,o=28,d=34,c=t-l-r,p=n-o-d,g=c/e.length,S=e.map(T=>(M(T.revenue_idr)??0)/1e6),C=e.map(T=>(M(T.ending_cash_idr)??0)/1e6),u=(M((I=e[e.length-1])==null?void 0:I.cash_floor_14d_idr)??0)/1e6,v=Math.max(...S,...C,u,50)*1.18,_=T=>o+p-Math.max(0,T)/v*p,A=o+p,k=a?0:e.filter(T=>T.is_locked_actual).length,w=l+k*g;let y=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;y+=`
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
  `,k>0&&(y+=`<rect x="${l}" y="${o}" width="${(w-l).toFixed(1)}" height="${p}" fill="#F2F4FB" rx="4"/>`,y+=`<text x="${(l+(w-l)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),k<e.length&&(y+=`<rect x="${w.toFixed(1)}" y="${o}" width="${(t-r-w).toFixed(1)}" height="${p}" fill="#F8FAFF" rx="4"/>`,y+=`<text x="${(w+(t-r-w)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const T of[0,.5,1]){const j=v*T,J=_(j);y+=`<line x1="${l}" y1="${J.toFixed(1)}" x2="${t-r}" y2="${J.toFixed(1)}" stroke="#E4E8F2"/>`,y+=`<text x="${l-8}" y="${(J+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(j)} jt</text>`}k>0&&k<e.length&&(y+=`<line x1="${w.toFixed(1)}" y1="${o}" x2="${w.toFixed(1)}" y2="${A}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const h=l+.5*g,m=l+(e.length-.5)*g,b=C.map((T,j)=>`${j===0?"M":"L"}${(l+(j+.5)*g).toFixed(1)} ${_(T).toFixed(1)}`).join(" "),$=`${b} L${m.toFixed(1)} ${A.toFixed(1)} L${h.toFixed(1)} ${A.toFixed(1)} Z`;if(y+=`<path d="${$}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,y+=`<line class="vf-crosshair" x1="${h.toFixed(1)}" y1="${o}" x2="${h.toFixed(1)}" y2="${A}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,u>0){const T=_(u);y+=`<line x1="${l}" y1="${T.toFixed(1)}" x2="${t-r}" y2="${T.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}y+=`<path d="${b}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const P=Math.min(28,g*.54);return e.forEach((T,j)=>{const J=l+(j+.5)*g,ne=l+j*g,X=_(S[j]),te=Math.max(3,A-X),U=_(C[j]),H=!a&&T.is_locked_actual,le=Qt[(T.month_no-1)%12]??T.period_id.slice(5),pe=T.period_id.slice(0,4),F=M(T.cash_buffer_idr)??0,E=ka({title:`${le} ${pe}`,badge:H?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:H?"ok":"accent",rows:[{label:"Pendapatan",value:q(T.revenue_idr),dot:H?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:q(T.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:q(T.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:q(T.cash_buffer_idr,!0),tone:F>=0?"pos":"neg"}]});y+=`<g class="vf-chart-col" data-chart-slot="${j}" data-cx="${J.toFixed(1)}" data-vf-tip="${E}" tabindex="0">`,y+=`<rect class="vf-hit-zone" x="${ne.toFixed(1)}" y="${o}" width="${g.toFixed(1)}" height="${p}" fill="transparent"/>`,y+=`<rect class="vf-chart-bar" x="${(J-P/2).toFixed(1)}" y="${X.toFixed(1)}" width="${P.toFixed(1)}" height="${te.toFixed(1)}" rx="4" fill="url(#${H?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,y+=`<circle class="vf-dot-halo" cx="${J.toFixed(1)}" cy="${U.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,y+=`<circle class="vf-dot-core" cx="${J.toFixed(1)}" cy="${U.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,y+=`<text x="${J.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${H?"500":"700"}" fill="#1C1B29">${s(le)}</text>`,y+="</g>"}),y+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${s(q(((D=e[e.length-1])==null?void 0:D.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${y}</div></div>
  `}function ki(e,a,t){const n=a.summary,l=M(n.annual_revenue_idr),r=M(n.annual_net_income_idr),o=M(n.ending_cash_idr),d=M(n.cash_floor_14d_idr),c=M(n.annual_ebitda_idr),p=M(t.summary.annual_revenue_idr),g=M(t.summary.annual_net_income_idr),S=a.scenario_key==="base",C=!S&&l!==null&&p&&Math.abs(p)>.01?(l-p)/Math.abs(p)*100:null,u=!S&&r!==null&&g&&Math.abs(g)>.01?(r-g)/Math.abs(g)*100:null,v=o!==null&&d!==null&&d>0?(o-d)/d*100:null,_=c!==null&&l&&Math.abs(l)>.01?c/Math.abs(l)*100:null,A=M(n.budget_revenue_idr)??(a.months.some(P=>M(P.budget_revenue_idr)!==null)?a.months.reduce((P,I)=>P+(M(I.budget_revenue_idr)??0),0):null),k=M(n.fvb_revenue_pct)??(l!==null&&A!==null&&Math.abs(A)>.01?(l-A)/Math.abs(A)*100:null),w=vi(n.cash_status),y=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${We(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${We(a.scenario_key,a.scenario_name)})`,h=e.planMode==="forecast"&&k!==null?`Prakiraan vs Anggaran (FvB) <span class="${ve(k,!0)}">${s(me(k,!0))}</span>`:!S&&C!==null?`Selisih vs Skenario Dasar <span class="${ve(C,!0)}">${s(me(C,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,m=!S&&u!==null?`Selisih vs Dasar <span class="${ve(u,!0)}">${s(me(u,!0))}</span>`:`Margin bersih ${s(me(n.net_margin_pct))}`,b=v===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${ve(v,!0)}">${s(me(v,!0))}</span> ${v>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,$=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:k===null?"Belum Ada Anggaran":k>=0?"Di Atas Target":"Di Bawah Target",badgeCls:k===null?"":k>=0?"is-ok":"is-warn",val:k===null?"n.a.":me(k,!0),valCls:ve(k,!0),foot:k===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:q(n.annual_ebitda_idr),valCls:"",foot:`${s(me(_))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${s(y)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${s(q(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${h}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${s(me(n.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${m}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${s(q(n.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${e.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${w.cls}">${s(w.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${b}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${s(q(n.ending_cash_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">${s($.title)}</span>
              <span class="badge kpi-compact-badge ${$.badgeCls}">${s($.badge)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${$.foot}</div>
          </div>
          <div class="kpi-num kpi-compact-val ${$.valCls}">${s($.val)}</div>
        </div>
      </div>
    </div>
  `}function $i(e,a,t,n){const l=e.planMode==="budget",r=e.planMode==="forecast"&&e.planCadence==="quarterly",o=t&&!n&&!r,d=!!e.planCollapsedGroups.rev,c=!!e.planCollapsedGroups.cost;if(r){const y=yi(a),h=M(a.summary.annual_revenue_idr),m=y.some(T=>M(T.budget_revenue_idr)!==null)?y.reduce((T,j)=>T+(M(j.budget_revenue_idr)??0),0):null,b=h!==null&&m!==null&&Math.abs(m)>.01?(h-m)/Math.abs(m)*100:null,$=M(a.summary.annual_net_income_idr),P=y.some(T=>M(T.budget_net_income_idr)!==null)?y.reduce((T,j)=>T+(M(j.budget_net_income_idr)??0),0):null,I=$!==null&&P!==null&&Math.abs(P)>.01?($-P)/Math.abs(P)*100:null,D=[{label:"Pendapatan Usaha",values:y.map(T=>he(T.revenue_idr)),total:he(a.summary.annual_revenue_idr),fvbPct:b,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:y.map(T=>he(T.cogs_idr)),total:he(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:y.map(T=>he(T.gross_profit_idr)),total:he(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:y.map(T=>he(T.opex_idr)),total:he(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:y.map(T=>he(T.ebitda_idr)),total:he(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:y.map(T=>he(T.tax_idr)),total:he(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:y.map(T=>he(T.net_income_idr)),total:he(a.summary.annual_net_income_idr),fvbPct:I,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:y.map(T=>he(T.ending_cash_idr)),total:he(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${y.map(T=>`<th scope="col" class="num ${T.is_locked_actual?"col-locked":"col-edit"}">${T.is_locked_actual?`${bt} `:""}${s(T.label??T.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${D.map(T=>`
              <tr class="${T.cls??""}">
                <th scope="row" class="sticky-col">${s(T.label)}</th>
                ${T.values.map((j,J)=>{var ne;return`<td class="num ${(ne=y[J])!=null&&ne.is_locked_actual?"col-locked":""}">${s(j)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${s(T.total)}</td>
                <td class="num ${ve(T.fvbPct,!0,T.higherBetter??!0)}">${s(me(T.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const p=a.months,g=!l&&p.some(y=>M(y.budget_revenue_idr)!==null),S=g?p.reduce((y,h)=>y+(M(h.budget_revenue_idr)??0),0):null,C=M(a.summary.annual_revenue_idr),u=C!==null&&S!==null&&Math.abs(S)>.01?(C-S)/Math.abs(S)*100:null,v=g?p.reduce((y,h)=>y+(M(h.budget_net_income_idr)??0),0):null,_=M(a.summary.annual_net_income_idr),A=_!==null&&v!==null&&Math.abs(v)>.01?(_-v)/Math.abs(v)*100:null,k=(y,h,m,b,$,P)=>{const I=p.map(D=>{var X;const T=!l&&D.is_locked_actual,j=(X=e.planDraftOverrides[D.period_id])==null?void 0:X[h],J=j??m(D);return T||!o?`<td class="num ${T?"col-locked":""}">${s(he(J))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${j!=null?"is-modified":""}"
              value="${s(Qa(J))}"
              step="1"
              data-plan-period="${s(D.period_id)}"
              data-plan-field="${s(h)}"
              aria-label="${s(`${y} ${D.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${P?"is-child-hidden":""}" data-plan-child="${s($)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${s(y)}</th>
        ${I}
        <td class="num" style="font-weight:700;">${s(he(b))}</td>
        ${l?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},w=(y,h,m,b,$,P)=>{const I=P?`<button type="button" class="plan-row-toggle" data-plan-group="${s(P)}" aria-expanded="${!e.planCollapsedGroups[P]}">${pi}<span>${s(y)}</span></button>`:s(y),D=p.map(j=>`<td class="num ${!l&&j.is_locked_actual?"col-locked":""}">${s(he(h(j)))}</td>`).join(""),T=l?"":`<td class="num ${ve(b,!0,!0)}">${s(me(b,!0))}</td>`;return`
      <tr class="${$}">
        <th scope="row" class="sticky-col">${I}</th>
        ${D}
        <td class="num">${s(he(m))}</td>
        ${T}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${p.map(y=>{const h=!l&&y.is_locked_actual,m=Qt[(y.month_no-1)%12]??y.period_id.slice(5),b=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${h?"col-locked":"col-edit"}">${h?`${bt} `:""}${s(m)} '${b}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${l?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${w("Pendapatan Usaha",y=>y.revenue_idr,a.summary.annual_revenue_idr,u,"is-group-row","rev")}
          ${k("Pendapatan Utama Unit","revenue_idr",y=>y.revenue_idr,a.summary.annual_revenue_idr,"rev",d)}
          ${w("HPP dan Beban Operasional",y=>((M(y.cogs_idr)??0)+(M(y.opex_idr)??0)).toFixed(2),((M(a.summary.annual_cogs_idr)??0)+(M(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
          ${k("Harga Pokok Penjualan (HPP)","cogs_idr",y=>y.cogs_idr,a.summary.annual_cogs_idr,"cost",c)}
          ${k("Beban Operasional (OpEx)","opex_idr",y=>y.opex_idr,a.summary.annual_opex_idr,"cost",c)}
          ${w("Laba Kotor",y=>y.gross_profit_idr,a.summary.annual_gross_profit_idr,null,"")}
          ${w("EBITDA",y=>y.ebitda_idr,a.summary.annual_ebitda_idr,null,"")}
          ${w("Estimasi Pajak",y=>y.tax_idr,a.summary.annual_tax_idr,null,"")}
          ${w("Laba Bersih",y=>y.net_income_idr,a.summary.annual_net_income_idr,A,"is-total")}
          ${w("Saldo Kas Akhir",y=>y.ending_cash_idr,a.summary.ending_cash_idr,null,"is-total")}
        </tbody>
      </table>
    </div>
  `}function _i(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const l=n.zbb_packages??[],r=l.reduce((o,d)=>o+(M(d.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${s(q(r.toFixed(2)))}/bln</span>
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
                  value="${s(Qa(o.monthly_idr))}"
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
            value="${s(Qa(n.flexible.fixed_opex_monthly_idr))}"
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
    `:""}function xi(e,a,t,n){var d;const l=Zt(a,e.planDraftDrivers,(d=e.planData)==null?void 0:d.scored_drivers),r=!t||n||e.planSaving;return`
    ${_i(e,e.planDraftMethod,r)}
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
  `}function Si(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return ea(4,"Memuat status sumber data aktual...");const l=e.planSourceData,r=(l==null?void 0:l.active_source.source_type)??"dummy_seeded",o=["dummy_seeded","spreadsheet_upload","google_sheets_live","local_folder_sync","accurate_online","mekari_jurnal"],d=e.planUploadPreview,c=e.planErpResult,p=e.planLiveSyncResult,g=(l==null?void 0:l.active_source.metadata)??{},S=l==null?void 0:l.active_source.live_credentials,C=o.map(m=>{const b=fi[m],$=l==null?void 0:l.available_connectors.find(D=>D.source_type===m),P=r===m,I=($==null?void 0:$.connection_status)==="active"?"Aktif":($==null?void 0:$.connection_status)==="configured"?"Siap":($==null?void 0:$.connection_status)==="pending_oauth"?"Perlu Token":P?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${P?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${s(b.title)}</strong>
            <span class="badge ${($==null?void 0:$.connection_status)==="active"||P?"is-ok":"is-warn"}">${s(I)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${s(b.desc)}</p>
          <button
            type="button"
            class="btn ${P?"btn-primary":""}"
            style="width:100%;"
            data-src-mode="${m}"
            ${!a||n||P?"disabled":""}
          >
            ${P?"Sumber Aktif":"Aktifkan Mode Ini"}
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
                <p class="subline"><strong>${s(d.filename)}</strong>: ${d.valid_row_count} baris valid, ${d.unmapped_row_count} belum terpetakan, ${d.error_row_count} galat.</p>
                ${d.valid_preview.length>0?`<div class="table-scroll" style="margin-top:6px;">
                        <table>
                          <thead><tr><th>Akun Lokal</th><th>Kode Grup</th><th class="num">Nominal</th></tr></thead>
                          <tbody>
                            ${d.valid_preview.slice(0,6).map(m=>`<tr><td>${s(String(m.local_account_name??m.local_account_code??""))}</td><td>${s(String(m.group_account_code??""))}</td><td class="num">${s(q(String(m.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&d.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${s(d.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",v=(l==null?void 0:l.oauth_connections)??{},_=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP (OAuth 2.0 &amp; Sandbox)</h3>
        ${["accurate_online","mekari_jurnal"].map(m=>{const b=v[m],$=m==="accurate_online"?"Accurate Online":"Mekari Jurnal",P=b!=null&&b.connected?`<span class="badge is-ok">${b.mode==="sandbox"?"Sandbox Aktif":"OAuth Aktif"}</span>`:'<span class="badge">Belum Tersambung</span>';return`
              <div style="margin-top:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--border); display:flex; flex-direction:column; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                  <strong style="font-size:0.84rem;">${$}</strong>
                  ${P}
                </div>
                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                  ${b!=null&&b.connected?`<button type="button" class="btn btn-primary" data-erp-check="${m}" style="flex:1;">Tarik Neraca Saldo</button>
                         <button type="button" class="btn" data-erp-disconnect="${m}">Putuskan</button>`:`<button type="button" class="btn btn-soft" data-erp-sandbox="${m}" style="flex:1;">Aktifkan Mode Sandbox</button>
                         <button type="button" class="btn" data-erp-check="${m}">Uji Koneksi</button>`}
                </div>
              </div>`}).join("")}
        ${c?`<p class="subline" style="margin-top:8px;"><strong>${s(c.provider??c.source_type)} (${s(c.connection_status)}):</strong> ${s(c.message)}</p>`:""}
      </div>
    `:"",A=l&&l.coa_mappings.length>0?`<div class="plan-source-subbox">
          <h3>Pemetaan COA Aktif (${l.coa_mappings.length} akun)</h3>
          <div class="table-scroll" style="margin-top:6px; max-height:170px; overflow-y:auto;">
            <table>
              <thead><tr><th>Akun Lokal</th><th>Kode GRP</th></tr></thead>
              <tbody>
                ${l.coa_mappings.slice(0,8).map(m=>`<tr><td>${s(m.local_account_code)} ${s(m.local_account_name)}</td><td><strong>${s(m.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"",k=e.planLiveSyncBusy,w=String(g.data_kind??"daily_cash")==="trial_balance"?"trial_balance":"daily_cash",y=!n&&a&&r==="google_sheets_live"?`
      <div class="plan-source-subbox">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
          <h3 style="margin:0;">Konfigurasi Google Sheets Privat</h3>
          <span class="badge ${S!=null&&S.has_credentials?"is-ok":"is-warn"}">
            ${S!=null&&S.has_credentials?"Kredensial Tersimpan":"Belum Ada Kredensial"}
          </span>
        </div>
        ${S!=null&&S.client_email?`<p class="subline" style="margin:0 0 8px;">Bagikan izin Viewer spreadsheet ke: <strong>${s(S.client_email)}</strong></p>`:'<p class="subline" style="margin:0 0 8px;">Tempel JSON Service Account Google Cloud atau atur env VERIFAT_GSHEETS_SA_JSON_PATH di server.</p>'}
        <form id="form-live-gsheets" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-gsheets-url">Tautan atau ID Google Sheets</label>
            <input id="inp-gsheets-url" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." value="${s(String(g.spreadsheet_url??g.spreadsheet_id??""))}" ${k?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-range">Rentang Tab</label>
            <input id="inp-gsheets-range" type="text" placeholder="KasHarian!A1:F500" value="${s(String(g.sheet_range??"KasHarian!A1:F500"))}" ${k?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-gsheets-kind">Jenis Data</label>
            <select id="inp-gsheets-kind" ${k?"disabled":""}>
              <option value="daily_cash" ${w==="daily_cash"?"selected":""}>Kas Harian (Otomatis ke DuckDB jika 100% valid)</option>
              <option value="trial_balance" ${w==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Masuk Antrean Pratinjau)</option>
            </select>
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
        ${p&&p.source_type==="google_sheets_live"?`<p class="subline" style="margin-top:8px;"><strong>Status (${s(p.status)}):</strong> ${s(p.message)}</p>`:""}
      </div>
    `:"",h=!n&&a&&r==="local_folder_sync"?`
      <div class="plan-source-subbox">
        <h3>Konfigurasi Folder Sinkronisasi Lokal</h3>
        <p class="subline" style="margin:0 0 8px;">Arahkan ke subfolder relatif di dalam akar izin server (bawaan state/sync_inbox atau env VERIFAT_ALLOWED_SYNC_ROOTS).</p>
        <form id="form-live-local" style="display:flex; flex-direction:column; gap:8px;">
          <div class="field">
            <label for="inp-local-folder">Jalur Folder atau Berkas (.csv / .xlsx)</label>
            <input id="inp-local-folder" type="text" placeholder="bu_01_fnb" value="${s(String(g.folder_path??e.entityId))}" ${k?"disabled":""}>
          </div>
          <div class="field">
            <label for="inp-local-kind">Jenis Data</label>
            <select id="inp-local-kind" ${k?"disabled":""}>
              <option value="daily_cash" ${w==="daily_cash"?"selected":""}>Kas Harian (Otomatis ke DuckDB jika 100% valid)</option>
              <option value="trial_balance" ${w==="trial_balance"?"selected":""}>Neraca Saldo Bulanan (Masuk Antrean Pratinjau)</option>
            </select>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${k?"disabled":""}>Simpan Pengaturan</button>
            <button type="button" class="btn btn-soft" data-live-sync="local_folder_sync" data-live-test="1" ${k?"disabled":""}>Uji Jalur</button>
            <button type="button" class="btn" data-live-sync="local_folder_sync" data-live-test="0" ${k?"disabled":""}>${k?"Menarik...":"Tarik Sekarang"}</button>
          </div>
        </form>
        ${p&&p.source_type==="local_folder_sync"?`<p class="subline" style="margin-top:8px;"><strong>Status (${s(p.status)}):</strong> ${s(p.message)}</p>`:""}
      </div>
    `:"";return`
    ${n?'<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>':""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${C}
      ${y}
      ${h}
      ${u}
      ${_}
      ${A}
    </div>
  `}function wi(e,a,t){var b,$,P,I,D,T,j,J,ne,X,te,U,H,le,pe,F,E,G,z,se,de;if(a.planLoading&&!a.planData){e.innerHTML=Sn();return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${s(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(b=e.querySelector("#btn-plan-retry"))==null||b.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,($=e.querySelector("#btn-plan-reload"))==null||$.addEventListener("click",()=>void t.onReload());return}const l=Ke(a,"edit"),r=Ke(a,"approve"),o=n.is_group,d=a.planMode==="budget",c=n.scenarios.find(L=>L.scenario_key===a.planScenarioKey)??n.scenarios[0],p=n.scenarios.find(L=>L.scenario_key==="base")??c,g=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:ui,S=Array.from({length:12},(L,B)=>{const ee=String(B+1).padStart(2,"0");return`${a.planFiscalYear}-${ee}`}),C=n.versions.find(L=>L.basis_type==="budget"),u=n.versions.find(L=>L.basis_type==="forecast"),v=d?C?`Anggaran Resmi V${C.version_no} (${We(C.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:u?`Prakiraan Resmi V${u.version_no} (${We(u.scenario_key)})`:"Belum Ada Prakiraan Resmi",_=a.planDockTab==="drivers"?xi(a,c,l,o):Si(a,l,r,o),A=gi(a),k=A.find(L=>L.key===a.planDraftMethod)??A[0],w=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",y=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",h=d?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",m=d?`Menetapkan skenario ${We(c.scenario_key,c.scenario_name)} dengan metode ${k.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${We(c.scenario_key,c.scenario_name)} dengan metode ${k.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
    ${a.planError?`<div class="feedback-banner is-warn" role="alert"><span>${s(a.planError)}</span></div>`:""}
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
                    ${g.map(L=>`<option value="${L}" ${L===a.planFiscalYear?"selected":""}>FY ${L}</option>`).join("")}
                  </select>
                </div>`:`<div class="seg-group" role="group" aria-label="Ritme prakiraan">
                  <button type="button" class="seg-btn" data-plan-cadence="monthly" aria-pressed="${a.planCadence==="monthly"}">Bulanan</button>
                  <button type="button" class="seg-btn" data-plan-cadence="quarterly" aria-pressed="${a.planCadence==="quarterly"}">Triwulanan</button>
                </div>
                <div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-cutoff" style="margin:0;">Batas Aktual</label>
                  <select id="sel-plan-cutoff">
                    ${S.map(L=>`<option value="${L}" ${L===a.planCutoffPeriod?"selected":""}>${L}</option>`).join("")}
                  </select>
                </div>`}
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${["base","upside","downside"].map(L=>`<button type="button" class="seg-btn" data-plan-scen="${L}" aria-pressed="${a.planScenarioKey===L}">${s(Xa[L])}</button>`).join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${a.planDockOpen}">
            ${a.planDockOpen?"Tutup Panel":"4 Pendorong & Sumber Data"}
          </button>
          ${!o&&r?`<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${a.planSaving?"disabled":""}>${s(h)}</button>`:""}
        </div>
      </div>
    </div>

    ${ki(a,c,p)}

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
              <span class="badge is-accent" id="badge-plan-method-active">${s(k.label)} (Skor ${k.score})</span>
              <span class="badge">${s(v)}</span>
              ${a.planDirty?'<span class="badge is-warn">Belum tersimpan</span>':""}
            </div>
          </div>

          ${!o&&l&&!(a.planMode==="forecast"&&a.planCadence==="quarterly")?`<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${d?"Metode Anggaran":"Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${A.map(L=>`<option value="${s(L.key)}" ${L.key===k.key?"selected":""}>${s(L.label)} (Skor ${L.score}${L.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${w?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${s(y)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${s(k.summary)}</p>
                </div>`:""}

          ${$i(a,c,l,o)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${s(We(c.scenario_key,c.scenario_name))}</span>
          </div>
          ${hi(c.months,d)}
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
        <div id="plan-dock-body">${_}</div>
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
        <h2 id="plan-commit-title">${s(h)}</h2>
        <button type="button" class="btn" id="btn-close-plan-commit">Tutup</button>
      </div>
      <p class="subline" style="margin-bottom:12px;">${s(m)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${a.planFiscalYear}</span><strong>${s(q(c.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${s(q(c.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${s(me(c.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${s(q(c.summary.ending_cash_idr))}</strong></div>
      </div>
      <form id="form-plan-commit" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="inp-commit-note">Catatan Penetapan (Opsional)</label>
          <input id="inp-commit-note" type="text" maxlength="240" placeholder="Contoh: Disetujui rapat tinjauan manajemen">
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn" id="btn-cancel-plan-commit">Batal</button>
          <button type="submit" class="btn btn-primary" id="btn-confirm-plan-commit" ${a.planSaving?"disabled":""}>
            ${a.planSaving?"Menetapkan...":s(h)}
          </button>
        </div>
      </form>
    </div>
  `,e.querySelectorAll("[data-plan-mode]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.planMode;B&&B!==a.planMode&&t.onSelectMode(B)})}),(P=e.querySelector("#sel-plan-year"))==null||P.addEventListener("change",L=>{const B=Number(L.target.value);B&&t.onSelectFiscalYear(B)}),(I=e.querySelector("#sel-plan-cutoff"))==null||I.addEventListener("change",L=>{const B=L.target.value;B&&t.onSelectCutoff(B)}),e.querySelectorAll("[data-plan-cadence]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.planCadence;B&&B!==a.planCadence&&t.onSelectCadence(B)})}),e.querySelectorAll("[data-plan-scen]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.planScen;B&&t.onSelectScenario(B)})}),(D=e.querySelector("#btn-toggle-plan-dock"))==null||D.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(T=e.querySelector("#btn-close-plan-dock"))==null||T.addEventListener("click",()=>{t.onToggleDock(!1)}),(j=e.querySelector("#plan-dock-backdrop"))==null||j.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.dockTab;B&&t.onSelectDockTab(B)})}),e.querySelectorAll("[data-plan-group]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.planGroup;B&&t.onToggleGroup(B)})}),e.querySelectorAll("[data-plan-drv]").forEach(L=>{L.addEventListener("input",()=>{const B=L.dataset.planDrv;B&&(e.querySelectorAll(`[data-plan-drv="${B}"]`).forEach(ee=>{ee!==L&&(ee.value=L.value)}),t.onChangeDriver(B,L.value))})}),e.querySelectorAll("[data-plan-period]").forEach(L=>{L.addEventListener("change",()=>{const B=L.dataset.planPeriod,ee=L.dataset.planField;B&&ee&&t.onChangeCellOverride(B,ee,L.value)})}),(J=e.querySelector("#sel-plan-method"))==null||J.addEventListener("change",L=>{const B=L.target.value;B&&t.onSelectMethod(B)}),(ne=e.querySelector("#btn-apply-plan-method"))==null||ne.addEventListener("click",()=>{var ee,ce;const L=((ee=e.querySelector("#sel-plan-method"))==null?void 0:ee.value)??a.planDraftMethod,B=(ce=a.planDraftMethodConfig)==null?void 0:ce.incremental;t.onAutoFill(L,(B==null?void 0:B.revenue_uplift_pct)??"5.00",(B==null?void 0:B.opex_inflation_pct)??"2.00")}),(X=e.querySelector("#btn-open-method-params"))==null||X.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(L=>{L.addEventListener("input",()=>{var ce;const B=L.dataset.zbbAmt;if(!B)return;t.onChangeZbbPackage(B,"monthly_idr",L.value);const ee=e.querySelector("#zbb-total-live");ee&&((ce=a.planDraftMethodConfig)!=null&&ce.zbb_total_monthly_idr)&&(ee.textContent=`${q(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(L=>{L.addEventListener("input",()=>{const B=L.dataset.zbbJust;B&&t.onChangeZbbPackage(B,"justification",L.value)})}),e.querySelectorAll("[data-flex-field]").forEach(L=>{L.addEventListener("input",()=>{const B=L.dataset.flexField;B&&t.onChangeFlexibleConfig(B,L.value)})}),e.querySelectorAll("[data-inc-field]").forEach(L=>{L.addEventListener("input",()=>{const B=L.dataset.incField;B&&t.onChangeIncrementalConfig(B,L.value)})}),(te=e.querySelector("#btn-plan-save"))==null||te.addEventListener("click",()=>void t.onSaveScenario()),(U=e.querySelector("#btn-save-plan-drivers"))==null||U.addEventListener("click",()=>void t.onSaveScenario()),(H=e.querySelector("#btn-open-plan-commit"))==null||H.addEventListener("click",()=>t.onToggleCommitModal(!0)),(le=e.querySelector("#btn-close-plan-commit"))==null||le.addEventListener("click",()=>t.onToggleCommitModal(!1)),(pe=e.querySelector("#btn-cancel-plan-commit"))==null||pe.addEventListener("click",()=>t.onToggleCommitModal(!1)),(F=e.querySelector("#plan-commit-backdrop"))==null||F.addEventListener("click",()=>t.onToggleCommitModal(!1)),(E=e.querySelector("#form-plan-commit"))==null||E.addEventListener("submit",L=>{var ce;L.preventDefault();const B=((ce=e.querySelector("#inp-commit-note"))==null?void 0:ce.value.trim())??"",ee=d?"budget":"forecast";t.onCommitVersion(ee,B)}),e.querySelectorAll("[data-src-mode]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.srcMode;B&&t.onUpdateSourceMode(B)})}),(G=e.querySelector("#form-live-gsheets"))==null||G.addEventListener("submit",L=>{var xe,we,Se,Pe;L.preventDefault();const B=((xe=e.querySelector("#inp-gsheets-url"))==null?void 0:xe.value.trim())??"",ee=((we=e.querySelector("#inp-gsheets-range"))==null?void 0:we.value.trim())||"KasHarian!A1:F500",ce=((Se=e.querySelector("#inp-gsheets-kind"))==null?void 0:Se.value)||"daily_cash",ye=((Pe=e.querySelector("#inp-gsheets-sa"))==null?void 0:Pe.value.trim())||null;t.onUpdateSourceMode("google_sheets_live",{metadata:{spreadsheet_url:B,sheet_range:ee,data_kind:ce},service_account_json:ye})}),(z=e.querySelector("#form-live-local"))==null||z.addEventListener("submit",L=>{var ce,ye;L.preventDefault();const B=((ce=e.querySelector("#inp-local-folder"))==null?void 0:ce.value.trim())??"",ee=((ye=e.querySelector("#inp-local-kind"))==null?void 0:ye.value)||"daily_cash";t.onUpdateSourceMode("local_folder_sync",{metadata:{folder_path:B,data_kind:ee}})}),e.querySelectorAll("[data-live-sync]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.liveSync,ee=L.dataset.liveTest==="1";B&&t.onTriggerLiveSync&&t.onTriggerLiveSync(B,ee)})}),(se=e.querySelector("#form-plan-upload"))==null||se.addEventListener("submit",L=>{var we,Se;L.preventDefault();const B=e.querySelector("#inp-upload-file"),ee=((we=e.querySelector("#inp-upload-format"))==null?void 0:we.value)??"auto",ce=(Se=B==null?void 0:B.files)==null?void 0:Se[0];if(!ce){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,ee,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const ye=/\.xlsx?$/i.test(ce.name),xe=new FileReader;xe.onload=()=>{if(ye){const Pe=String(xe.result??""),De=Pe.includes(",")?Pe.split(",")[1]:Pe;t.onUploadPreview(ce.name,ee,a.planCutoffPeriod,null,De)}else t.onUploadPreview(ce.name,ee,a.planCutoffPeriod,String(xe.result??""),null)},ye?xe.readAsDataURL(ce):xe.readAsText(ce)}),(de=e.querySelector("#btn-commit-upload"))==null||de.addEventListener("click",L=>{const B=L.currentTarget.dataset.batchId;B&&t.onCommitUpload(B)}),e.querySelectorAll("[data-erp-check]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.erpCheck;B&&t.onSyncErp(B)})}),e.querySelectorAll("[data-erp-sandbox]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.erpSandbox;B&&t.onConnectErpSandbox&&t.onConnectErpSandbox(B)})}),e.querySelectorAll("[data-erp-disconnect]").forEach(L=>{L.addEventListener("click",()=>{const B=L.dataset.erpDisconnect;B&&t.onDisconnectErpOAuth&&t.onDisconnectErpOAuth(B)})}),tt(e)}const Pi=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Pajak",label:"5. Laporan Pajak"},{key:"Proyeksi_Kas",label:"6. Proyeksi Kas"}],gt={Tinggi:0,Sedang:1,Pantau:2},Ai={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function ke(e,a){return e.sections.find(t=>t.key===a)}function ge(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function Re(e,a){for(const t of a){const n=ge(e,t);if(n)return n}}function nt(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function $a(e){const a=M(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function Ma(e,a){var n,l,r,o,d,c,p;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(g=>g.kind==="total"||g.kind==="delta"))return a.profit_flow;const t=ke(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((l=ge(t,"GRP-4100"))==null?void 0:l.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:$a((r=ge(t,"GRP-5100"))==null?void 0:r.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:$a((o=ge(t,"GRP-5900"))==null?void 0:o.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:$a((d=ge(t,"GRP-6100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:$a((c=ge(t,"GRP-7100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((p=ge(t,"GRP-NI"))==null?void 0:p.value)??null,kind:"total"}]}function ma(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function qa(e){var l;if(!e)return null;const a=M(e.bva_pct);if(a!==null)return a;const t=M(ma(e)),n=M((l=e.fof_series)==null?void 0:l[0]);if(t!==null&&n!==null){const r=t-n;if(Math.abs(r)>.01)return n/Math.abs(r)*100}return null}function _e(e,a,t,n="IDR",l){const r=l&&"overrideVal"in l?l.overrideVal:(t==null?void 0:t.value)??null,o=(t==null?void 0:t.unit)??n,d=l&&"overridePct"in l?l.overridePct:(t==null?void 0:t.bva_pct)??null,c=(t==null?void 0:t.bva_pct_unit)??(o==="%"?"pp":"%"),p=Ne(t),g=ve(d,!0,p),S=(l==null?void 0:l.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:l==null?void 0:l.shortTitle,valueText:be(r,o),badgeText:l==null?void 0:l.badgeText,badgeClass:l==null?void 0:l.badgeClass,footHtml:`${s(S)} <span class="${g}">${s(me(d,!0,c))}</span>`}}function Ti(e,a){return`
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
  `}function Ci(e,a,t){var c,p,g,S,C;const n=(u,v)=>{u.some(_=>_.key===v.key)||u.push(v)};if(e==="Ringkasan"){const u=ke(a,"Laba_Rugi"),v=ke(a,"Arus_Kas"),_=ke(a,"Neraca"),A=ke(a,"Pajak"),k=(c=a.comparison)==null?void 0:c.neraca_3p,w=Re(u,["GRP-NM","GRP-NPM"]),y=w!=null&&w.value&&w.value!=="n.a."?`Margin ${me(w.value)}`:void 0,h=[];n(h,_e("GRP-4100","Pendapatan Usaha",ge(u,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(h,_e("GRP-NI","Laba Bersih",ge(u,"GRP-NI"),"IDR",{badgeText:y,badgeClass:"is-ok"})),n(h,_e("CF-END","Kas Akhir",ge(v,"CF-END"),"IDR",{badgeText:"Likuid"})),n(h,_e("BS-TA","Total Aset",ge(_,"BS-TA"),"IDR",{badgeText:"Neraca"}));const m=[["GRP-GP","Laba Kotor",ge(u,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",ge(u,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",ge(u,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",w,"%"],["CF-CFO","Arus Kas Operasi (CFO)",ge(v,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",Re(_,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",Re(_,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",ge(A,"TX-TTC"),"IDR"]];for(const[b,$,P,I]of m)if(P)n(h,_e(b,$,P,I));else if(k&&(b==="BS-TL"||b==="BS-TE")){const D=b==="BS-TL"?"GRP-2000":"GRP-3000",T=k.rows[D];T&&T.length>0&&n(h,_e(b,$,void 0,"IDR",{overrideVal:T[T.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:h}}if(e==="Laba_Rugi"){const u=ke(a,"Laba_Rugi"),v=Re(u,["GRP-NM","GRP-NPM"]),_=(v==null?void 0:v.key)??"GRP-NM",A=[];for(const k of(u==null?void 0:u.rows)??[]){const w=k.key==="GRP-4100",y=k.key==="GRP-4100"?"Pendapatan Usaha":k.key==="GRP-EBIT"?"Laba Usaha (EBIT)":k.key==="GRP-NI"?"Laba Bersih":k.key==="GRP-NM"||k.key==="GRP-NPM"?"Margin Laba Bersih":k.label;n(A,_e(k.key,y,k,k.unit,{badgeText:w?"Utama":void 0,badgeClass:w?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",_],catalog:A}}if(e==="Arus_Kas"){const u=ke(a,"Arus_Kas"),v=[];for(const _ of(u==null?void 0:u.rows)??[]){const A=_.key==="CF-CFO"?"Arus Kas Operasi (CFO)":_.key==="CF-CFI"?"Arus Kas Investasi (CFI)":_.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":_.key==="CF-END"?"Saldo Kas Akhir":_.label;n(v,_e(_.key,A,_,_.unit,{badgeText:_.key==="CF-CFO"?"Operasi":void 0,badgeClass:_.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:v}}if(e==="Neraca"){const u=ke(a,"Neraca"),v=(p=a.comparison)==null?void 0:p.neraca_3p,_=M((g=ge(u,"BS-TA"))==null?void 0:g.value),A=M((S=ge(u,"BS-TLE"))==null?void 0:S.value),k=_!==null&&A!==null?_-A:null,w=k!==null&&Math.abs(k)<.01,y=k!==null&&_!==null&&Math.abs(_)>.01?k/Math.abs(_)*100:null,h=[];n(h,_e("BS-TA","Total Aset",ge(u,"BS-TA"),"IDR",{badgeText:w?"Seimbang":"Perlu Cek",badgeClass:w?"is-ok":"is-warn"})),n(h,_e("BS-TLE","Total Liabilitas dan Ekuitas",ge(u,"BS-TLE"),"IDR"));const m=Re(u,["BS-TE","GRP-3000"]);let b="";if(m)b=m.key,n(h,_e(m.key,"Total Ekuitas",m,m.unit));else if((C=v==null?void 0:v.rows["GRP-3000"])!=null&&C.length){b="GRP-3000";const P=v.rows["GRP-3000"];n(h,_e("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:P[P.length-1],overridePct:null}))}n(h,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:q(k),badgeText:w?"Cocok":"Selisih",badgeClass:w?"is-ok":"is-warn",footHtml:`${s(me(y))} dari total aset`});for(const P of(u==null?void 0:u.rows)??[]){const I=va(P.key,u,v==null?void 0:v.row_labels);n(h,_e(P.key,I,P,P.unit))}if(v)for(const[P,I]of Object.entries(v.rows)){if(P==="GRP-1000"||P==="GRP-2300"||P==="BS-TA"||P==="BS-TLE"||P==="GRP-1110"&&h.some(X=>X.key==="BS-CASH"))continue;const D=va(P,u,v.row_labels),T=I.length>0?I[I.length-1]:null,j=I.length>1?M(I[I.length-2]):null,J=M(T),ne=J!==null&&j!==null&&Math.abs(j)>.01?(J-j)/Math.abs(j)*100:null;n(h,_e(P,D,void 0,"IDR",{overrideVal:T,overridePct:ne,pctPrefix:"Periode"}))}return{defaultKeys:b?["BS-TA","BS-TLE",b,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:h}}if(e==="Proyeksi_Kas"){const u=ke(a,"Proyeksi_Kas"),v=Re(u,["CP-END","CP-CLOSE"])??(u==null?void 0:u.rows.find(P=>/akhir|close|end/i.test(P.key)||/akhir/i.test(P.label))),_=Re(u,["CP-FLR","CP-FLOOR"])??(u==null?void 0:u.rows.find(P=>/floor|flr|lantai|aman/i.test(P.key)||/lantai|batas aman/i.test(P.label))),A=Re(u,["CP-BUF"])??(u==null?void 0:u.rows.find(P=>/buf|penyangga|selisih/i.test(P.key)||/penyangga|selisih/i.test(P.label))),k=ma(v),w=ma(_),y=ma(A),h=M(y)!==null&&M(w)!==null&&(M(w)??0)>0?(M(y)??0)/(M(w)??1)*100:null,m=(M(y)??0)>=0,b=[],$=[];v&&($.push(v.key),n(b,_e(v.key,"Proyeksi Kas Akhir (Bulan +1)",v,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:m?"Aman":"Waspada",badgeClass:m?"is-ok":"is-warn",overrideVal:k,overridePct:qa(v),pctPrefix:"FoF"}))),_&&($.push(_.key),n(b,_e(_.key,"Batas Aman Kas 14 Hari",_,"IDR",{overrideVal:w,overridePct:qa(_),pctPrefix:"FoF"}))),A&&($.push(A.key),n(b,_e(A.key,"Selisih dari Batas Aman",A,"IDR",{overrideVal:y,overridePct:h,pctPrefix:m?"Di atas batas aman":"Di bawah batas aman"})));for(const P of(u==null?void 0:u.rows)??[]){const I=P.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(b,_e(P.key,I,P,P.unit,{overrideVal:ma(P),overridePct:qa(P),pctPrefix:"FoF"})),$.length<4&&!$.includes(P.key)&&$.push(P.key)}return{defaultKeys:$,catalog:b}}const l=ke(a,"Pajak"),r=[],o=[],d=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const u of(l==null?void 0:l.rows)??[]){const v=u.key==="TX-TTC"?"Total Kontribusi Pajak":u.key==="TX-PPH"?"Estimasi PPh Badan":u.key==="TX-PPN-NET"?"PPN Neto":u.label;n(r,_e(u.key,v,u,u.unit,{badgeText:u.key==="TX-TTC"?"Estimasi Internal":u.filing_status??void 0}))}for(const u of d)r.some(v=>v.key===u)&&o.push(u);for(const u of r)o.length<4&&!o.includes(u.key)&&o.push(u.key);return{defaultKeys:o,catalog:r}}function en(e,a,t,n){const{defaultKeys:l,catalog:r}=Ci(a,t,n),o=Math.min(4,r.length),d=at(e.kpiSlots,a,r,l,o),c=new Map(r.map(g=>[g.key,g])),p=d.map(g=>c.get(g)).filter(g=>!!g);return{catalog:r,defaultKeys:l,activeKeys:d,items:p}}function Ei(e){const a=e.row_type??e.kind??"unit";return{row_key:e.row_key??e.key??e.entity_id??e.label,label:e.label,row_type:a,revenue_idr:e.revenue_idr!==void 0?e.revenue_idr:e.revenue??null,revenue_share_pct:e.revenue_share_pct??null,net_income_idr:e.net_income_idr!==void 0?e.net_income_idr:e.net_income??null,net_margin_pct:e.net_margin_pct??null,ending_cash_idr:e.ending_cash_idr!==void 0?e.ending_cash_idr:e.ending_cash??null}}function an(e){var u,v,_,A,k;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix.map(Ei);const a=ke(e,"Ringkasan_Grup"),t=ke(e,"Laba_Rugi"),n=ke(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const l=new Map;let r=null;for(const w of a.rows){const y=M(w.value);if(/eliminasi/i.test(w.key)||/eliminasi/i.test(w.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(w.key)||/pendapatan/i.test(w.label))&&(r=y!==null?-Math.abs(y):null);continue}if(/consolidated|konsolidasi|total/i.test(w.key))continue;const m=((u=w.label.split(/\s*[-:|]\s*/)[0])==null?void 0:u.trim())||w.label,b=l.get(m)??{label:m,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(w.key)||/pendapatan/i.test(w.label)?b.rev=y:/laba|net|ni/i.test(w.key)||/laba bersih/i.test(w.label)?b.ni=y:(/kas|cash/i.test(w.key)||/kas akhir/i.test(w.label))&&(b.cash=y),l.set(m,b)}const o=Array.from(l.values());if(o.length===0)return[];const d=o.reduce((w,y)=>w+(y.rev??0),0),c=M((v=ge(t,"GRP-4100"))==null?void 0:v.value)??M((_=ge(a,"consolidated_revenue"))==null?void 0:_.value)??d+(r??0),p=M((A=ge(t,"GRP-NI"))==null?void 0:A.value)??o.reduce((w,y)=>w+(y.ni??0),0),g=M((k=ge(n,"CF-END"))==null?void 0:k.value)??o.reduce((w,y)=>w+(y.cash??0),0),S=d>0?d:c>0?c:null,C=o.map((w,y)=>({row_key:`unit_${y+1}`,label:w.label,row_type:"unit",revenue_idr:w.rev!==null?w.rev.toFixed(2):null,revenue_share_pct:w.rev!==null&&S?(w.rev/S*100).toFixed(2):null,net_income_idr:w.ni!==null?w.ni.toFixed(2):null,net_margin_pct:w.ni!==null&&w.rev&&Math.abs(w.rev)>.01?(w.ni/w.rev*100).toFixed(2):null,ending_cash_idr:w.cash!==null?w.cash.toFixed(2):null}));return C.push({row_key:"eliminations",label:"Eliminasi Antarunit",row_type:"elimination",revenue_idr:r!==null?r.toFixed(2):"0.00",revenue_share_pct:null,net_income_idr:"0.00",net_margin_pct:null,ending_cash_idr:"0.00"}),C.push({row_key:"total_consolidated",label:"Total Konsolidasi",row_type:"total",revenue_idr:c.toFixed(2),revenue_share_pct:"100.00",net_income_idr:p.toFixed(2),net_margin_pct:Math.abs(c)>.01?(p/c*100).toFixed(2):null,ending_cash_idr:g.toFixed(2)}),C}function tn(e,a=!1,t=!0){const n=a?'class="print-table"':"",l=t?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",r=t?"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.":"Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh cabang di bawah unit ini.",o=t?"Konsolidasi Grup":"Sub-Konsolidasi Unit",d=t?"Matriks Kontribusi Unit dan Eliminasi":"Matriks Kontribusi Cabang Unit Bisnis",c=t?"Unit / Pos":"Cabang / Pos",p=e.map(S=>{const C=S.row_type==="total"?"is-total":"",u=S.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${s(me(S.revenue_share_pct))}</td>`,v=S.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${s(me(S.net_margin_pct))}</td>`;return`
        <tr class="${C}">
          <th scope="row" class="${a?"":"sticky-col"}">${s(S.label)}</th>
          <td class="num">${s(q(S.revenue_idr))}</td>
          ${u}
          <td class="num">${s(q(S.net_income_idr))}</td>
          ${v}
          <td class="num">${s(q(S.ending_cash_idr))}</td>
        </tr>
      `}).join(""),g=`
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
      <tbody>${p}</tbody>
    </table>
  `;return a?g:`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${s(l)}</h2>
          <p class="subline">${s(r)}</p>
        </div>
        <span class="badge">${s(o)}</span>
      </div>
      <div class="table-scroll">${g}</div>
    </article>
  `}function ze(e,a,t){const n=nt(e,t),l=new Map(((a==null?void 0:a.rows)??[]).map(r=>[r.key,r]));return n.length===0?`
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
        ${n.map(r=>{const o=l.get(r.evidence),d=o?`${o.label}: ${be(o.value,o.unit)}`:r.evidence||"Rujukan belum dipilih";return`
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
  `}function nn(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Pajak","Proyeksi_Kas"],n=[];for(const l of t){const r=ke(a,l),o=new Map(((r==null?void 0:r.rows)??[]).map(d=>[d.key,d]));for(const d of nt(e,l)){const c=o.get(d.evidence),p=c?`${c.label}: ${be(c.value,c.unit)}`:d.evidence||"Rujukan belum dipilih";n.push({sectionKey:l,item:d,evidenceText:p})}}return n.sort((l,r)=>(gt[l.item.priority]??9)-(gt[r.item.priority]??9)),n.slice(0,3)}function ft(e,a,t){const n=nn(e,a),l=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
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
                  <span class="badge">${s(Ai[r])}</span>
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
  `}function ca(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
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
            ${e.rows.map(l=>{var d;const r=((d=l.fof_series)==null?void 0:d[0])??null,o=ve(r,!0,Ne(l));return`
                  <tr>
                    <th scope="row" class="sticky-col">${s(l.label)}</th>
                    ${n.map((c,p)=>{var g;return`<td class="num">${s(be(((g=l.series)==null?void 0:g[p])??null,l.unit))}</td>`}).join("")}
                    <td class="num ${o}">${s(be(r,l.unit,!0))}</td>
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
          ${e.rows.map(n=>{const l=Ne(n),r=ve(n.delta,!0,l),o=ve(n.bva_pct,!0,l),d=ve(n.yoy_pct,!0,l),c=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
                <tr>
                  <th scope="row" class="sticky-col">${s(n.label)}</th>
                  <td class="num">${s(be(n.value,n.unit))}</td>
                  ${t?"":`<td class="num">${s(be(n.budget??null,n.unit))}</td>
                         <td class="num ${r}">${s(be(n.delta??null,n.unit,!0))}</td>
                         <td class="num ${o}">${s(be(n.bva_pct??null,c,!0))}</td>
                         <td class="num ${d}">${s(be(n.yoy_pct??null,c,!0))}</td>`}
                  ${a?`<td>${n.filing_status?`<span class="badge">${s(n.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:""}
                </tr>
              `}).join("")}
        </tbody>
      </table>
    </div>
  `}const Li=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],Ri=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],Bi=new Set(["CF-CFO","CF-NET","CF-END"]),Di=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function Mi(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=Li[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function Ii(e){const a=M(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function Fi(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function Na(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const l=(n=a.comparison)==null?void 0:n.neraca_3p;if(l&&l.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${l.labels.map(r=>`<th class="num">${s(r)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(l.rows).map(([r,o])=>`<tr class="${r==="GRP-1000"||r==="GRP-2000"||r==="GRP-3000"||r==="GRP-2300"||r==="BS-TA"||r==="BS-TLE"?"is-total":""}"><th>${s(va(r,e,l.row_labels))}</th>${o.map(d=>`<td class="num ${d===null?"val-na":""}">${s(q(d))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const l=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${l.map(r=>`<th class="num">${s(Mi(r))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(r=>{const o=Fi(r),d=Di.has(r.key)?"is-total":"",c=l.map((p,g)=>{var C;const S=((C=r.series)==null?void 0:C[g])??null;if(r.unit==="IDR"){const u=Ii(S);return`<td class="num ${S===null?"val-na":""}">${s(u)}</td>`}return`<td class="num ${S===null?"val-na":""}">${s(be(S,r.unit))}</td>`}).join("");return`<tr class="${d}"><td>${s(o)}</td>${c}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const l=new Map(e.rows.map(d=>[d.key,d])),r=Ri.map(d=>l.get(d)).filter(d=>!!d);return`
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
          ${(r.length>0?r:e.rows).map(d=>{const c=d.bva_pct_unit??(d.unit==="%"?"pp":"%"),p=ve(d.bva_pct??null,!0,Ne(d));return`<tr class="${Bi.has(d.key)?"is-total":""}"><td>${s(d.label)}</td><td class="num">${s(be(d.value,d.unit))}</td><td class="num">${s(be(d.budget??null,d.unit))}</td><td class="num ${p}">${s(me(d.bva_pct??null,!0,c))}</td></tr>`}).join("")}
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
        ${e.rows.map(l=>{const r=l.bva_pct_unit??(l.unit==="%"?"pp":"%"),o=ve(l.bva_pct??null,!0,Ne(l));return`<tr><td>${s(l.label)}</td><td class="num">${s(be(l.value,l.unit))}</td><td class="num">${s(be(l.budget??null,l.unit))}</td><td class="num ${o}">${s(me(l.bva_pct??null,!0,r))}</td>${t?`<td>${l.filing_status?s(l.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function ji(e,a,t,n,l="all"){var C;const r=ia(e),o=a.period_progress,d=n?`Laporan Resmi Direksi (Versi ${n.version})`:o!=null&&o.is_open?`Pratinjau Sementara (${o.mode} s.d. ${$e(o.as_of)})`:`Pratinjau Laporan Resmi (Revisi ${((C=e.workspace)==null?void 0:C.revision)??0})`,c=`${(r==null?void 0:r.entity_name)??e.entityId} | ${Ba(e.period,e.cycle)} | Siklus ${Ea(e.cycle)}`,p=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Pajak",title:"5. Laporan Pajak",key:"Pajak"},{chapter:"Proyeksi_Kas",title:"6. Proyeksi Kas",key:"Proyeksi_Kas"}],g=!!(r!=null&&r.is_group);return(l==="chapter"?p.filter(u=>u.chapter===e.repChapter):p).map(u=>{var b,$,P;const v=en(e,u.chapter,a,g),_=v.items.length>0?Ti(v.items[0],v.items.slice(1)):"";if(u.key==="Ringkasan"){const I=!!(a.has_children&&!g),D=nn(t,a),T=g||I?an(a):[],j=g?"Kontribusi Unit Bisnis dan Eliminasi Grup":"Kontribusi Cabang Unit Bisnis",J=Ma(a,n),ne=(b=a.comparison)==null?void 0:b.trend_series,X=g||I?T.length>0?`<h3 class="print-section-title">${s(j)}</h3>${tn(T,!0,g)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${Da(J,e.repWaterfallIdx,!0)}
              </div>
              ${ne?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${s(ne.title_suffix)})</h3>${aa(ne,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${g?"is-compact-chapter":""}" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${s(u.title)}</h2><div class="print-meta">${s(c)}</div></div>
                <div class="print-meta">${s(d)}</div>
              </div>
              ${_}
              ${X}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${g?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${D.length?`<ul>${D.map(te=>`<li><strong>${s(te.item.topic)}:</strong> ${s(te.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${D.length?`<ul>${D.map(te=>`<li><strong>${s(te.item.pic_target)}:</strong> ${s(te.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const A=ke(a,u.key),k=nt(t,u.key);let w="";if(u.key==="Laba_Rugi"){const I=Ma(a,n),D=($=a.comparison)==null?void 0:$.trend_series;w=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${Da(I,e.repWaterfallIdx,!0)}
            </div>
            ${D?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${s(D.title_suffix)})</h3>${aa(D,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(u.key==="Arus_Kas"){const I=(P=a.comparison)==null?void 0:P.trend_series;I&&(w=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${s(I.title_suffix)})</h3>${aa(I,e.repTrendIdx,"cfo",!0)}</div>`)}else if(u.key==="Proyeksi_Kas"){const I=(A==null?void 0:A.period_ids)??[],D=Re(A,["CP-END","CP-CLOSE"]),T=Re(A,["CP-FLR","CP-FLOOR"]);w=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${Yt(I,(D==null?void 0:D.series)??[],(T==null?void 0:T.series)??[],!0)}</div>`}const y=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${k.length?`<ul>${k.map(I=>`<li><strong>${s(I.topic)}:</strong> ${s(I.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${k.length?`<ul>${k.map(I=>`<li><strong>${s(I.pic_target)}:</strong> ${s(I.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(u.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${s(u.title)}</h2><div class="print-meta">${s(c)}</div></div>
                <div class="print-meta">${s(d)}</div>
              </div>
              ${_}
              <div class="print-projection-body">
                <div class="print-projection-table">${Na(A,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${w}</div>
                  <div class="print-projection-findings">${y}</div>
                </div>
              </div>
            </div>
          </section>
        `;const h=w.trim().length>0,m=u.key==="Neraca"||u.key==="Pajak";return h?`
          <section class="print-chapter" data-print-chapter="${u.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${s(u.title)}</h2><div class="print-meta">${s(c)}</div></div>
                <div class="print-meta">${s(d)}</div>
              </div>
              ${_}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${Na(A,a)}
                  ${y}
                </div>
                <div class="print-col-side">
                  ${w}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${m?"is-compact-chapter":""}" data-print-chapter="${u.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${s(u.title)}</h2><div class="print-meta">${s(c)}</div></div>
              <div class="print-meta">${s(d)}</div>
            </div>
            ${_}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${Na(A,a)}</div>
              <div class="print-col-side">${y}</div>
            </div>
          </div>
        </section>
      `}).join("")}function Ki(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const l=e.repSelectedPubId?e.repPublication:null;if(!(l?l.pdf:e.pdfPref))return t.innerHTML="",!1;const o=l?l.report:n.report,d=l?l.draft:e.draft;return t.innerHTML=ji(e,o,d,l,a),!0}function Oi(e,a,t){var I,D,T,j,J,ne,X,te,U,H,le,pe,F;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML=$n();return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const l=a.repSelectedPubId?a.repPublication:null,r=l?l.report:n.report,o=l?l.draft:a.draft,d=ia(a),c=!!(d!=null&&d.is_group),p=!!(r.has_children&&!c),g=r.reporting_scope==="pnl_cash_only",S=Ke(a,"publish"),C=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(E=>E.revision===n.revision&&E.pdf===a.pdfPref&&E.ready))??null,u=l?void 0:r.period_progress,v=!!(u!=null&&u.is_open),_=(I=n.report.period_progress)!=null&&I.publish_blocked?n.report.period_progress.message||"Periode berjalan belum tutup buku dan tidak dapat diterbitkan sebagai Laporan Resmi Final.":n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":C?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",A=l?l.pdf:a.pdfPref,k=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(E=>`<button type="button" class="seg-btn" data-pub-id="${s(E.id)}" aria-pressed="${a.repSelectedPubId===E.id}">Versi ${E.version}${E.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),w=Pi.map(E=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${E.key}" aria-selected="${a.repChapter===E.key}">${s(E.label)}</button>`).join(""),y=l!=null&&l.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${l.version} diterbitkan pada ${s($e(l.verified_at))}.</div>`:"",h=v&&u?(()=>{const E=Math.min(100,Math.max(0,Math.round((Number(u.progress_ratio)||0)*100)));return`
            <div class="open-period-banner" id="reporting-open-period-banner" role="status">
              <div class="open-period-banner-main">
                <div class="open-period-banner-title">
                  <span class="badge is-warn">Pratinjau Sementara (${s(u.mode)})</span>
                  <span>Laporan Berjalan s.d. ${s($e(u.as_of))}</span>
                </div>
                <p class="open-period-banner-sub">${s(u.message||"Periode berjalan belum tutup buku. Penerbitan versi resmi dikunci hingga akhir periode.")}</p>
              </div>
              <div class="open-period-progress" aria-label="Progres hari periode berjalan">
                <div class="open-period-progress-meta">
                  <span>${s(u.mode)} Berjalan</span>
                  <span>${u.elapsed_days}/${u.total_days} hari (${E}%)</span>
                </div>
                <div class="open-period-bar">
                  <div class="open-period-bar-fill" style="width:${E}%;"></div>
                </div>
              </div>
            </div>
          `})():"",m=A?"":`<div class="feedback-banner is-warn">
        ${l&&!l.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let b="",$=null;if(a.repPubLoading)b=kn();else if(a.repPubError)b=`<div class="state-box" role="alert"><p>${s(a.repPubError)}</p></div>`;else{const E=en(a,a.repChapter,r,c);$={scopeKey:a.repChapter,catalog:E.catalog,defaultKeys:E.defaultKeys,activeKeys:E.activeKeys};const G=It(a.repChapter,E.catalog,E.activeKeys);if(a.repChapter==="Ringkasan")if(c||p){const z=an(r);b=`
          ${G}
          ${z.length>0?tn(z,!1,c):""}
          ${ft(o,r,c)}
        `}else{const z=Ma(r,l),se=(D=r.comparison)==null?void 0:D.trend_series;b=`
          ${G}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${Da(z,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${s((se==null?void 0:se.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${aa(se,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${ft(o,r,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const z=ke(r,"Laba_Rugi"),se=Ma(r,l),de=(T=r.comparison)==null?void 0:T.trend_series;b=`
        ${G}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${Da(se,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${s((de==null?void 0:de.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${aa(de,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${ca(z)}
        </article>

        ${ze(o,z,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const z=ke(r,"Arus_Kas"),se=(j=r.comparison)==null?void 0:j.trend_series;b=`
        ${G}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${s((se==null?void 0:se.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${aa(se,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${ca(z)}
        </article>

        ${ze(o,z,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const z=ke(r,"Neraca"),se=(J=r.comparison)==null?void 0:J.neraca_3p,de=!!(se&&se.labels.length>0),L=de&&a.repNeracaView==="posisi",B=L&&se?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${se.labels.map(ee=>`<th scope="col" class="num">${s(ee)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(se.rows).map(([ee,ce])=>`
                      <tr class="${ee==="GRP-1000"||ee==="GRP-2000"||ee==="GRP-3000"||ee==="GRP-2300"||ee==="BS-TA"||ee==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${s(va(ee,z,se.row_labels))}</th>
                        ${ce.map(ye=>`<td class="num ${ye===null?"val-na":""}">${s(q(ye))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:ca(z);b=g?`
          ${G}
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
          ${ze(o,z,"Neraca")}
        `:`
        ${G}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${L?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${de?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${B}
        </article>

        ${ze(o,z,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const z=ke(r,"Proyeksi_Kas"),se=(z==null?void 0:z.period_ids)??[],de=Re(z,["CP-END","CP-CLOSE"])??(z==null?void 0:z.rows.find(B=>/akhir|close|end/i.test(B.key)||/akhir/i.test(B.label))),L=Re(z,["CP-FLR","CP-FLOOR"])??(z==null?void 0:z.rows.find(B=>/floor|flr|lantai|aman/i.test(B.key)||/lantai|batas aman/i.test(B.label)));b=`
        ${G}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${Yt(se,(de==null?void 0:de.series)??[],(L==null?void 0:L.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${ca(z)}
        </article>

        ${ze(o,z,"Proyeksi_Kas")}
      `}else{const z=ke(r,"Pajak"),se=((z==null?void 0:z.rows)??[]).filter(de=>de.key.startsWith("PAID-"));b=g?`
          ${G}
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
          ${ze(o,z,"Pajak")}
        `:`
        ${G}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${ca(z)}
          ${se.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${se.length} jenis pajak).</p>`:""}
        </article>

        ${ze(o,z,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${k}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${S?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${_?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${A?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${A?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${A?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${A?"":"disabled"}>Cetak Paket 6 Bab</button>
          ${l?'<button type="button" class="btn no-print" id="btn-export-xlsx">Unduh Excel (.xlsx)</button>':""}
          ${S&&l?'<button type="button" class="btn no-print" id="btn-rep-wa-toggle">Ringkasan WA</button>':""}
        </div>
      </div>
      ${S&&_?`<p class="subline" style="margin-top:8px;">${s(_)}</p>`:""}
      ${S&&l&&a.repWaPanelOpen?`<div class="no-print" id="panel-rep-wa" style="margin-top:14px; padding-top:14px; border-top:1px solid var(--border); display:flex; flex-direction:column; gap:10px;">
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

    ${h}
    ${g?`<div class="feedback-banner is-info" id="reporting-branch-scope-banner" role="status"><strong>Cakupan Cabang: Laba Rugi dan Kas.</strong> Neraca dan estimasi Pajak dikonsolidasikan pada ${s(r.parent_entity_name||"Unit Induk")}.</div>`:""}
    ${y}
    ${m}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${w}
      </div>
    </nav>

    ${b}
    ${qt(a)}
  `,$&&Ft({root:e,scopeKey:$.scopeKey,catalog:$.catalog,defaultKeys:$.defaultKeys,activeKeys:$.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(E=>{E.addEventListener("click",()=>{const G=E.dataset.pubId||null;t.onSelectPublication(G)})}),e.querySelectorAll("[data-rep-ch]").forEach(E=>{E.addEventListener("click",()=>{const G=E.dataset.repCh;G&&t.onSelectChapter(G)})}),e.querySelectorAll("[data-neraca-view]").forEach(E=>{E.addEventListener("click",()=>{const G=E.dataset.neracaView;G&&t.onSelectNeracaView(G)})}),e.querySelectorAll("[data-print-orient]").forEach(E=>{E.addEventListener("click",()=>{const G=E.dataset.printOrient;G&&A&&t.onSelectPrintOrientation(G)})});const P=e.querySelector('[data-rep-ch][aria-selected="true"]');P&&typeof P.scrollIntoView=="function"&&P.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(E=>{E.addEventListener("click",()=>{t.onSelectTrendIdx(Number(E.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(E=>{E.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(E.dataset.wfIdx??0))})}),(ne=e.querySelector("#btn-publish-report"))==null||ne.addEventListener("click",()=>{C&&t.onPublish(C.id)}),(X=e.querySelector("#btn-print-chapter"))==null||X.addEventListener("click",()=>{A&&t.onTriggerPrint("chapter")}),(te=e.querySelector("#btn-print-all"))==null||te.addEventListener("click",()=>{A&&t.onTriggerPrint("all")}),(U=e.querySelector("#btn-rep-wa-toggle"))==null||U.addEventListener("click",()=>{var E;(E=t.onToggleWaPanel)==null||E.call(t)}),(H=e.querySelector("#chk-rep-wa-approved"))==null||H.addEventListener("change",E=>{var G;(G=t.onToggleWaApproved)==null||G.call(t,E.currentTarget.checked)}),(le=e.querySelector("#btn-rep-wa-preview"))==null||le.addEventListener("click",()=>{l&&t.onNotifyWa&&t.onNotifyWa(l.id,!0)}),(pe=e.querySelector("#btn-rep-wa-send"))==null||pe.addEventListener("click",()=>{l&&t.onNotifyWa&&t.onNotifyWa(l.id,!1)}),(F=e.querySelector("#btn-export-xlsx"))==null||F.addEventListener("click",()=>{l&&t.onDownloadXlsx&&t.onDownloadXlsx(l.id,l.version)}),ja(e,t.onOpenDrilldown,t.onCloseDrilldown),tt(e)}const Ka=document.getElementById("app"),i=jt();let _a=0,xa=0,Sa=0,Xe=0,wa=0,Pa=0,Aa=0,ta=null;function O(e,a){i.feedback={tone:e,text:a}}function Za(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function sn(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function Ui(e){const a=document.getElementById("print-report");if(!a)return;sn();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const l=e==="landscape"?193:280,r=l*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(o=>{const d=o.querySelector(".print-chapter-fit");if(!d)return;const c=Math.max(d.scrollHeight,d.getBoundingClientRect().height);if(c>r&&c>0){const p=Math.max(.48,Math.min(1,(r-2)/c));d.style.transform=`scale(${p.toFixed(4)})`,d.style.transformOrigin="top left",d.style.width=`${(100/p).toFixed(3)}%`,o.style.height=`${l}mm`,o.style.overflow="hidden",o.dataset.printScale=p.toFixed(4)}else o.style.maxHeight=`${l}mm`,o.style.overflow="hidden",o.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function vt(e,a){a?i.kpiSlots[e]=a:delete i.kpiSlots[e],Cn(i.kpiSlots)}function ln(){ua(null),Me();const e=i.demoStatus,a=i.onboardingStatus;Object.assign(i,jt()),i.demoStatus=e,i.onboardingStatus=a,ta=null;const t=document.getElementById("print-report");t&&(t.innerHTML="")}function ie(e){return e instanceof Ze&&e.status===401?(ln(),O("error",e.detail),x(),!0):!1}function Ta(){const e=ia(i);if(!e)return;const a=Kt();a.includes(i.cycle)||(i.cycle=a[0]),e.periods.length>0&&(i.period=Ct(i.period,i.cycle,e.periods))}async function Ie(){var a;if(!i.session||!i.companyId||!i.entityId)return;const e=++_a;i.monLoading=!0,i.monError=null,x();try{const[t,n,l,r,o]=await Promise.all([V.getMonitoringOverview(i.companyId,i.entityId,{start_date:i.monStartDate,end_date:i.monEndDate}),V.getMonitoringPayables(i.companyId,i.entityId,{status:i.monStatusFilter,search:i.monSearch||void 0}),V.getMonitoringInvoiceDrafts(i.companyId,i.entityId,"all").catch(()=>null),V.getMonitoringAr(i.companyId,i.entityId).catch(()=>null),V.getBankRecon(i.companyId,i.entityId).catch(()=>null)]);if(e!==_a)return;i.monOverview=t,i.monPayables=n,i.monInvoiceDrafts=l,i.monArAging=r,i.monBankRecon=o;const d=i.monChartMode==="monthly"?((a=t.monthly_series)==null?void 0:a.length)??0:i.monChartMode==="daily"?t.daily_series.length:t.weekly_series.length;i.monChartIdx=Math.max(0,d-1),n.invoices.length>0&&!n.invoices.some(c=>c.invoice_id===i.monSelectedInvoiceId)&&(i.monSelectedInvoiceId=n.invoices[0].invoice_id)}catch(t){if(e!==_a||ie(t))return;i.monError=t instanceof Error?t.message:"Gagal memuat data pemantauan kas."}finally{e===_a&&(i.monLoading=!1,x())}}const qi=24,Le=new Map;function ya(){return`${i.companyId}::${i.entityId}::${i.cycle}::${i.period}`}function Me(){Le.clear()}function yt(e,a){for(Le.has(e)&&Le.delete(e),Le.set(e,a);Le.size>qi;){const t=Le.keys().next().value;if(t===void 0)break;Le.delete(t)}}function ht(e,a){var r,o,d;i.closeChecklist=a,i.workspace=e,i.draft=In(e.draft),i.draftDirty=!1,i.conflict409=null,i.simResult=null,i.simError=null,i.lastRun=null,i.repSelectedPubId=null,i.repPublication=null,i.repPubError=null;const t=((o=(r=e.report.comparison)==null?void 0:r.trend_series)==null?void 0:o.labels.length)??0;i.repTrendIdx=Math.max(0,t-1);const n=e.report.sections.some(c=>c.key==="Ringkasan_Grup");i.analystSubTab==="Ringkasan_Grup"&&!n&&(i.analystSubTab="Laba_Rugi");const l=e.report.sections.find(c=>c.key===i.analystSubTab)??e.report.sections[0];i.selectedRowKey=((d=l==null?void 0:l.rows[0])==null?void 0:d.key)??null}async function rn(){if(!i.session||!i.companyId||!i.entityId||i.activeTab!=="analyst")return;const e=ya(),a=Le.get(e);if(!i.closeChecklist)if(a!=null&&a.closeChecklist)i.closeChecklist=a.closeChecklist,x();else{const t=Xe;V.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).then(n=>{if(t!==Xe||ya()!==e)return;i.closeChecklist=n;const l=Le.get(e);l&&(l.closeChecklist=n),i.activeTab==="analyst"&&x()}).catch(()=>{})}if(Ia(i.analystSubTab)){const t=a==null?void 0:a.contextSummaries[i.analystSubTab];t?(i.contextSummary=t,i.contextSummaryLoading=!1,i.activeTab==="analyst"&&La(i,Ce)||x()):it(i.analystSubTab)}else i.contextSummary=null}async function Ve(e=!1,a=!1){if(!i.session||!i.companyId||!i.entityId)return;i.draftDirty&&!e&&O("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const t=ya(),n=++Xe;if(!a){const r=Le.get(t);if(r){i.workLoading=!1,i.workError=null,ht(r.workspace,r.closeChecklist),yt(t,r),i.activeTab==="analyst"?(i.contextSummary=Ia(i.analystSubTab)?r.contextSummaries[i.analystSubTab]??null:null,x(),rn()):(i.contextSummary=null,x());return}}i.workLoading=!0,i.workError=null,x();const l=i.activeTab==="analyst";try{const[r,o]=await Promise.all([V.getWorkspace(i.companyId,i.entityId,i.cycle,i.period),l?V.getCloseChecklist(i.companyId,i.entityId,i.cycle,i.period).catch(()=>null):Promise.resolve(null)]);if(n!==Xe)return;yt(t,{workspace:r,closeChecklist:o,contextSummaries:{}}),ht(r,o),l&&Ia(i.analystSubTab)?it(i.analystSubTab):i.contextSummary=null}catch(r){if(n!==Xe||ie(r))return;i.workError=r instanceof Error?r.message:"Gagal memuat kertas kerja analis."}finally{n===Xe&&(i.workLoading=!1,x())}}async function kt(e){var t,n;const a=++wa;if(i.repSelectedPubId=e,i.repPubError=null,!e){i.repPublication=null,i.repPubLoading=!1,x();return}i.repPubLoading=!0,x();try{const l=await V.getPublication(i.companyId,i.entityId,i.cycle,i.period,e);if(a!==wa)return;i.repPublication=l;const r=((n=(t=l.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;i.repTrendIdx=Math.max(0,r-1)}catch(l){if(a!==wa||ie(l))return;i.repPubError=l instanceof Error?l.message:"Gagal memuat edisi terbitan."}finally{a===wa&&(i.repPubLoading=!1,x())}}function on(e,a,t){const n=e;n[a]=t}function $t(e,a){if(!i.planData)return;const t=i.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?i.planData.scenarios[t]=e:i.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(i.planData.scenario_comparison=a)}function Ni(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function _t(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function Ra(){var o,d,c;const e=((o=i.planData)==null?void 0:o.scenarios.find(p=>p.scenario_key===i.planScenarioKey))??((d=i.planData)==null?void 0:d.scenarios[0]);if(!e){i.planDraftDrivers={},i.planDraftMethod=_t(i.planMode),i.planDraftMethodConfig=null,i.planDraftOverrides={},i.planDirty=!1;return}const a=Zt(e,{},(c=i.planData)==null?void 0:c.scored_drivers),t={...e.drivers};for(const p of a)on(t,p.key,p.value);i.planDraftDrivers=t;const n=Ni(e.method_config);i.planDraftMethodConfig=n;const l=e.active_method??(i.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;i.planDraftMethod=_t(i.planMode,l);const r={};for(const[p,g]of Object.entries(e.overrides??{}))r[p]={...g};i.planDraftOverrides=r,i.planDirty=!1}function Hi(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=M(i.planDraftDrivers.revenue_growth_pct)??0,n=M(i.planDraftDrivers.cogs_ratio_pct)??40,l=M(i.planDraftDrivers.opex_change_pct)??2,r=Math.round(M(i.planDraftDrivers.working_capital_days)??-6),o={},d=o,c=e.drivers;for(const[g,S]of Object.entries(c))S!==void 0&&(d[g]=S);if(a)o.revenue_growth_pct=t.toFixed(2),o.cogs_ratio_pct=n.toFixed(2),o.opex_change_pct=l.toFixed(2),o.working_capital_days=String(r),"volume_growth_pct"in c&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(o.fixed_cost_growth_pct=l.toFixed(2));else if("volume_growth_pct"in d&&(o.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(o.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(o.fixed_cost_growth_pct=l.toFixed(2)),"ar_days"in d&&"ap_days"in d){const g=Math.max(0,Math.round(M(o.ap_days)??24)),S=Math.max(0,Math.min(180,g+r));o.ar_days=String(S)}const p={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,method:i.planDraftMethod,drivers:o,overrides:i.planDraftOverrides};if(i.planDraftMethodConfig){const g={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(S=>({key:S.key,label:S.label,coa_code:S.coa_code,monthly_idr:S.monthly_idr,justification:S.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}};p.method_config=g}return a&&(p.plan_mode=i.planMode,p.cadence=i.planCadence),p}async function Fe(){if(!i.session||!i.companyId||!i.entityId)return;const e=++xa;i.planLoading=!0,i.planError=null,x();try{const a=await V.getPlanning(i.companyId,i.entityId,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:void 0,plan_mode:i.planMode,cadence:i.planCadence});if(e!==xa)return;if(i.planData=a,a.fiscal_year&&(i.planFiscalYear=a.fiscal_year),i.planMode==="forecast"&&a.cutoff_period&&(i.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===i.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(i.planScenarioKey=t)}Ra()}catch(a){if(e!==xa||ie(a))return;i.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===xa&&(i.planLoading=!1,x())}}async function je(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Sa;i.planSourceLoading=!0,x();try{const a=await V.getSources(i.companyId,i.entityId);if(e!==Sa)return;i.planSourceData=a}catch(a){if(e!==Sa||ie(a))return;O("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===Sa&&(i.planSourceLoading=!1,x())}}async function Gi(){const[e,a]=await Promise.all([V.getDemoStatus().catch(()=>({demo_enabled:!1,roles:[]})),V.getOnboardingStatus().catch(()=>null)]);i.demoStatus=e,a&&(i.onboardingStatus=a),i.session||x()}function Ia(e){return e==="Laba_Rugi"||e==="Arus_Kas"||e==="Proyeksi_Kas"||e==="Neraca"||e==="Pajak"||e==="Ringkasan_Grup"}async function qe(){if(!i.session||!i.companyId||!i.entityId)return;const e=++Pa;i.notifLoading=!0,i.notifDrawerOpen&&x();try{const a=await V.getNotifications(i.companyId,i.entityId,{status:i.notifStatusFilter,category:i.notifCategoryFilter});if(e!==Pa)return;i.notifUnreadCount=a.unread_count,i.notifItems=a.items}catch(a){if(e!==Pa||ie(a))return}finally{e===Pa&&(i.notifLoading=!1,x())}}async function xt(e){const a=e||i.adminAlertEntityId||i.entityId||i.companyId;if(!(!i.session||!i.companyId||!a)){i.adminAlertEntityId=a,i.alertRulesLoading=!0,x();try{const t=await V.getAlertRules(i.companyId,a);i.alertRulesCanEdit=t.can_edit,i.alertRules=t.rules,i.waBinding=t.wa_binding}catch(t){if(ie(t))return}finally{i.alertRulesLoading=!1,x()}}}async function it(e){var l;if(!i.session||!i.companyId||!i.entityId)return;const a=ya(),t=(l=Le.get(a))==null?void 0:l.contextSummaries[e];if(t){i.contextSummary=t,i.contextSummaryLoading=!1,i.activeTab==="analyst"&&La(i,Ce)||x();return}const n=++Aa;i.contextSummaryLoading=!0,i.activeTab==="analyst"&&La(i,Ce)||x();try{const r=await V.getContextSummary(i.companyId,i.entityId,i.cycle,i.period,e);if(n!==Aa)return;i.contextSummary=r;const o=Le.get(a);o&&(o.contextSummaries[e]=r)}catch(r){if(n!==Aa||ie(r))return;i.contextSummary=null}finally{n===Aa&&(i.contextSummaryLoading=!1,i.activeTab==="analyst"&&La(i,Ce)||x())}}async function zi(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLlmLoading=!0,x();try{i.adminLlmConfig=await V.getAdminLlmConfig()}catch(a){if(ie(a))return;O("error",a instanceof Error?a.message:"Gagal memuat konfigurasi LLM.")}finally{i.adminLlmLoading=!1,x()}}}async function Ha(){var e;if((e=i.session)!=null&&e.is_admin){i.adminSchedulerLoading=!0,x();try{i.adminScheduler=await V.getAdminScheduler()}catch(a){if(ie(a))return;O("error",a instanceof Error?a.message:"Gagal memuat status penjadwal WIB.")}finally{i.adminSchedulerLoading=!1,x()}}}async function St(){var e;if((e=i.session)!=null&&e.is_admin){i.adminBotStatusLoading=!0,x();try{i.adminBotStatus=await V.getAdminBotStatus()}catch(a){if(ie(a))return;O("error",a instanceof Error?a.message:"Gagal memeriksa status gateway WhatsApp.")}finally{i.adminBotStatusLoading=!1,x()}}}async function Qe(){var e;if((e=i.session)!=null&&e.is_admin){i.adminLoading=!0,x();try{const[a,t,n,l,r]=await Promise.all([V.getAdminUsers(),V.getAdminEntities(),V.getAdminLlmConfig().catch(()=>null),V.getAdminScheduler().catch(()=>null),V.getAdminBotStatus().catch(()=>null)]);i.adminUsers=a.users,i.adminEntities=t.entities,n&&(i.adminLlmConfig=n),l&&(i.adminScheduler=l),r&&(i.adminBotStatus=r)}catch(a){if(ie(a))return;O("error",a instanceof Error?a.message:"Gagal memuat data Admin.")}finally{i.adminLoading=!1,x()}}}async function Ca(){i.activeTab==="monitoring"?await Ie():i.activeTab==="planning"?await Promise.all([Fe(),je()]):i.activeTab==="admin"?await Qe():await Ve(!0)}function Ga(){i.draftDirty||(i.draftDirty=!0,Ka.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function dn(){var a;const e=i.monSelectedInvoiceId;if(e){const t=Ka.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function cn(){var a;const e=i.selectedRowKey;if(e){const t=Ka.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function za(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}const ba={async onLogin(e,a){i.feedback=null;try{const t=await V.login({username:e,password:a});i.session=t.session;const n=t.session.scopes[0];if(!n){O("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),x();return}i.companyId=n.company_id,i.entityId=n.entity_id,Ta(),i.activeTab="monitoring",ta=null,O("ok",`Selamat datang, ${t.session.full_name}.`),x(),qe(),await Ca()}catch(t){O("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),x()}},async onDemoLogin(e){i.feedback=null;try{const a=await V.demoLogin(e);i.session=a.session;const t=a.session.scopes[0];if(!t){O("warn","Akun demo belum memiliki cakupan entitas."),x();return}i.companyId=t.company_id,i.entityId=t.entity_id,Ta(),i.activeTab="monitoring",ta=null,O("info",`Masuk dalam Mode Demo (Baca Saja): ${a.session.full_name}.`),x(),qe(),await Ca()}catch(a){O("error",a instanceof Error?a.message:"Gagal masuk ke mode demo."),x()}},async onBootstrapOnboarding(e){var a;i.feedback=null,i.onboardingSubmitting=!0,x();try{const t=await V.bootstrapOnboarding(e);i.session=t.session,i.onboardingStatus={initialized:!0,demo_enabled:!!((a=i.demoStatus)!=null&&a.demo_enabled),has_admin_user:!0,company_id:t.session.company_id,company_name:e.company_name};const n=t.session.scopes[0];n&&(i.companyId=n.company_id,i.entityId=n.entity_id,Ta()),i.activeTab="monitoring",ta=null,O("ok",`Perusahaan ${e.company_name} berhasil diinisialisasi. Selamat datang, ${t.session.full_name}.`),x(),qe(),await Ca()}catch(t){O("error",t instanceof Error?t.message:"Gagal melakukan aktivasi perusahaan baru."),x()}finally{i.onboardingSubmitting=!1}},async onLogout(){try{await V.logout()}catch{}ln(),O("info","Anda telah keluar dari sesi veriFAT Web."),x()},onSelectTab(e){i.activeTab=e,i.unitPopoverOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.planCommitModalOpen=!1,i.feedback=null,x(),e==="monitoring"&&!i.monOverview?Ie():e==="planning"?(i.planData||Fe(),i.planSourceData||je()):e==="admin"?Qe():(e==="analyst"||e==="reporting")&&(i.workspace?e==="analyst"&&rn():Ve(!0,!1))},onSelectEntity(e,a){i.companyId=e,i.entityId=a,i.unitPopoverOpen=!1,i.monDrawerOpen=!1,i.analystDrawerOpen=!1,i.planCommitModalOpen=!1,Ta(),i.monOverview=null,i.monPayables=null,i.planData=null,i.planSourceData=null,i.planUploadPreview=null,i.planErpResult=null,i.planDirty=!1,i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,i.contextSummary=null,i.notifItems=[],i.alertRules=[],i.feedback=null,x(),qe(),Ca()},onSelectCycle(e){i.cycle=e,i.unitPopoverOpen=!1,i.analystDrawerOpen=!1;const a=ia(i);a&&a.periods.length>0&&(i.period=Ct(i.period,e,a.periods)),i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,x(),(i.activeTab==="analyst"||i.activeTab==="reporting")&&Ve(!0)},onSelectPeriod(e){i.period=e,i.analystDrawerOpen=!1,i.workspace=null,i.draft=null,i.repPublication=null,i.repSelectedPubId=null,x(),(i.activeTab==="analyst"||i.activeTab==="reporting")&&Ve(!0)},onToggleUnitPopover(e){var a;i.unitPopoverOpen=e,Ot(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleMobileSheet(e){var a,t;i.mobileSheetOpen=e,jn(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()},onToggleNotifDrawer(e){var a,t;i.notifDrawerOpen=e,e&&(i.unitPopoverOpen=!1,i.mobileSheetOpen=!1),Bn(e),e?(qe(),(a=document.getElementById("btn-close-notif"))==null||a.focus()):(t=document.getElementById("btn-notif-bell"))==null||t.focus()},async onChangeNotifFilter(e,a){i.notifStatusFilter=e,i.notifCategoryFilter=a,await qe()},async onActNotification(e,a){try{await V.actOnNotification(i.companyId,i.entityId,e,a),O("ok",a.action==="resolve"?"Notifikasi ditandai selesai.":a.action==="snooze"?"Notifikasi ditunda selama 24 jam.":"Notifikasi ditandai sudah dibaca."),await qe()}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal memperbarui status notifikasi."),x()}},async onEvaluateAlerts(){var e;if(!((e=i.session)!=null&&e.is_demo)){i.notifEvaluating=!0,x();try{const a=await V.evaluateAlerts(i.companyId,i.entityId,{}),t=a.created_notifications??0;O("ok",a.message||`Evaluasi pengingat selesai (${t} notifikasi baru).`),await qe()}catch(a){if(ie(a))return;O("error",a instanceof Error?a.message:"Gagal menjalankan evaluasi pengingat.")}finally{i.notifEvaluating=!1,x()}}}},Ce={onReloadWorkspace:(e=!1)=>((e||!i.draftDirty)&&Me(),Ve(e,!0)),onSelectSubTab(e){var t,n;i.analystSubTab=e,i.analystDrawerOpen=!1;const a=(t=i.workspace)==null?void 0:t.report.sections.find(l=>l.key===e);a&&(i.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),Ia(e)?(i.contextSummary=null,i.contextSummaryLoading=!0,ut(i,Ce)||x(),it(e)):(i.contextSummary=null,i.contextSummaryLoading=!1,ut(i,Ce)||x())},onToggleContextSummary(e){var t;i.contextSummaryCollapsed=e;const a=(t=i.workspace)==null?void 0:t.report.sections.find(n=>n.key===i.analystSubTab);wn(e,(a==null?void 0:a.title)??"")||x()},onToggleCloseChecklist(e){i.closeChecklistCollapsed=e,zt(e)||x()},onSelectComparator(e){i.comparator=e,Ya(i,Ce)||x()},onSelectOpenPeriodBasis(e){i.openPeriodBasis=e,Ya(i,Ce)||x()},async onOpenDrilldown(e){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,x();try{i.drilldownData=await V.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,e)}catch(a){if(ie(a))return;O("error",a instanceof Error?a.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,x()}},onCloseDrilldown(){i.drilldownOpen=!1,x()},async onUpdateCloseStep(e,a,t){try{i.closeChecklist=await V.updateCloseChecklistStep(i.companyId,i.entityId,i.cycle,i.period,e,a,{status:t});const n=Le.get(ya());n&&(n.closeChecklist=i.closeChecklist),O("ok","Status daftar periksa tutup buku diperbarui."),x()}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal memperbarui daftar periksa tutup buku."),x()}},onSelectRow(e){var a;i.selectedRowKey=e,i.analystDrawerOpen=!0,pa(i,Ce,!0)||x(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;i.analystDrawerOpen=!0,pa(i,Ce,!0)||x(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){i.analystDrawerOpen=!1,pa(i,Ce,!1)||x(),cn()},onSelectLedgerIdx(e){i.selectedLedgerIdx=e,pa(i,Ce,!0)||x()},onUpdateRowNote(e,a,t){if(!i.draft)return;const n=i.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,i.draft.row_notes[e]=n,Ga()},onUpdateGeneralNotes(e){i.draft&&(i.draft.notes=e,Ga())},onAddCorrection(e){if(!i.draft)return;const a=i.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?i.draft.corrections[a]=e:i.draft.corrections.push(e),i.draftDirty=!0,O("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),x()},onRemoveCorrection(e){i.draft&&(i.draft.corrections.splice(e,1),i.draftDirty=!0,x())},onUpdateCandidate(e,a,t){if(!i.draft)return;const n=i.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},i.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(i.draftDirty=!0,x()):Ga()},async onAnalyzeFindings(e){if(!(!i.workspace||!i.draft)){e?i.analyzingFindings=!0:i.analyzingAllFindings=!0,x();try{const a=await V.analyzeFindings(i.companyId,i.entityId,i.cycle,i.period,e);let t=0;if(a.findings)for(const[n,l]of Object.entries(a.findings))Array.isArray(l)&&(i.draft.findings[n]=za(l),t+=1);else a.section&&Array.isArray(a.candidates)?(i.draft.findings[a.section]=za(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(i.draft.findings[e]=za(a.candidates),t=1);t>0?(i.draftDirty=!0,O("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):O("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(ie(a))return;O("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{i.analyzingFindings=!1,i.analyzingAllFindings=!1,x()}}},async onSaveDraft(){if(!(!i.workspace||!i.draft))try{const e=await V.saveDraft(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp,draft:i.draft});i.workspace.revision=e.revision,i.draftDirty=!1,i.conflict409=null,Me(),O("ok",`Draf revisi ${e.revision} tersimpan.`),x()}catch(e){if(ie(e))return;if(e instanceof Ze&&e.status===409){i.conflict409=e.detail,O("error",e.detail),x();return}O("error",e instanceof Error?e.message:"Gagal menyimpan draf."),x()}},async onRunSimulation(e){i.simLoading=!0,i.simError=null,x();try{const a=await V.simulate(i.companyId,i.entityId,i.cycle,i.period,{assumptions:e});i.simResult=a,i.draft&&(i.draft.simulation={...e},i.draftDirty=!0),O("ok",`Simulasi untuk cakupan ${a.scope} selesai dihitung.`)}catch(a){if(ie(a))return;i.simError=a instanceof Error?a.message:"Gagal menjalankan simulasi."}finally{i.simLoading=!1,x()}},onTogglePdf(e){i.pdfPref=e,O("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),x()},async onApproveCorrections(){if(i.workspace)try{const e=await V.approveCorrections(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,source_stamp:i.workspace.source_stamp});O("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),Me(),await Ve(!0,!0)}catch(e){if(ie(e))return;O("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),x()}},async onRunChecks(){if(i.workspace)try{const e=await V.runChecks(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,pdf:i.pdfPref,source_stamp:i.workspace.source_stamp});i.lastRun=e,i.workspace.report=e.report,Me(),O(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),x()}catch(e){if(ie(e))return;O("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),x()}},onOpenReporting(){ba.onSelectTab("reporting")}};function Wi(e){if(i.activeTab==="monitoring"){ci(e,i,{onReload:Ie,async onDateRangeChange(a,t){i.monDateError=null,i.monStartDate=a,i.monEndDate=t,await Ie()},onDateValidationError(a){i.monDateError=a,x()},async onChartModeChange(a){var n,l,r,o;if(i.monChartMode=a,a==="monthly"){const d=Date.parse(`${i.monStartDate}T00:00:00Z`),c=Date.parse(`${i.monEndDate}T00:00:00Z`);if((Number.isFinite(d)&&Number.isFinite(c)?(c-d)/864e5:0)<58&&(i.monStartDate!=="2026-01-01"||i.monEndDate!=="2026-12-31")){i.monDateError=null,i.monStartDate="2026-01-01",i.monEndDate="2026-12-31",await Ie();return}}const t=a==="monthly"?((l=(n=i.monOverview)==null?void 0:n.monthly_series)==null?void 0:l.length)??0:a==="daily"?((r=i.monOverview)==null?void 0:r.daily_series.length)??0:((o=i.monOverview)==null?void 0:o.weekly_series.length)??0;i.monChartIdx=Math.max(0,t-1),x()},onSelectChartIdx(a){i.monChartIdx=a,x()},async onFilterPayables(a,t){i.monStatusFilter=a,i.monSearch=t,await Ie()},onSelectInvoice(a){var t;i.monSelectedInvoiceId=a,i.monDrawerOpen=!0,Ja(i)||x(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){i.monDrawerOpen=!1,Ja(i)||x(),dn()},onChangeKpiSlots:vt,async onDecideInvoiceDraft(a,t,n){try{await V.decideMonitoringInvoiceDraft(i.companyId,i.entityId,a,{action:t,note:n}),O("ok",t==="approve"?"Draf faktur WhatsApp disetujui dan masuk ke daftar tagihan.":"Draf faktur WhatsApp telah ditolak."),await Ie()}catch(l){if(ie(l))return;O("error",l instanceof Error?l.message:"Gagal memproses keputusan draf faktur."),x()}},onSelectMonOpsTab(a){i.monOpsTab=a,x()},async onImportBankStatement(a,t){try{const n=await V.importBankStatements(i.companyId,i.entityId,{source_format:t,content_text:a});O("ok",`Mutasi ${n.source_format.toUpperCase()}: ${n.inserted_count} baris diimpor, ${n.auto_matched_count} cocok otomatis, ${n.skipped_duplicate_count} duplikat dilewati.`),await Ie()}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal mengimpor mutasi bank."),x()}},async onConfirmBankMatch(a,t,n){try{await V.confirmBankMatch(i.companyId,i.entityId,{statement_line_id:a,target_type:"manual",target_ref:n,status:t}),O("ok","Status rekonsiliasi mutasi bank berhasil diperbarui."),await Ie()}catch(l){if(ie(l))return;O("error",l instanceof Error?l.message:"Gagal memperbarui rekonsiliasi bank."),x()}}});return}if(i.activeTab==="admin"){Xn(e,i,{onSelectAdminTab(a){var t;if(i.adminTab=a,x(),a==="llm"&&!i.adminLlmConfig)zi();else if(a==="alerts"){const n=i.adminAlertEntityId||((t=i.adminEntities[0])==null?void 0:t.entity_id)||i.entityId||i.companyId;xt(n),Ha(),St()}},onReloadAdmin:Qe,onReloadBotStatus:St,async onCreateUser(a){try{await V.createAdminUser(a),O("ok",`Operator ${a.username} berhasil ditambahkan.`),await Qe()}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal menambahkan operator."),x()}},async onToggleUserActive(a,t){try{await V.updateAdminUser(a,{is_active:t}),O("ok",t?"Akun operator diaktifkan kembali.":"Akun operator dinonaktifkan."),await Qe()}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal memperbarui status operator."),x()}},onToggleEditUserScopes(a){i.adminEditingScopeUserId=a&&i.adminEditingScopeUserId===a?null:a,x()},async onUpdateUserScopes(a,t){i.adminUserSavingId=a,x();try{const n=await V.updateAdminUser(a,{scopes:t});i.adminUsers=i.adminUsers.map(l=>l.user_id===a?n.user:l),i.adminEditingScopeUserId=null,O("ok","Cakupan unit, cabang, dan hak akses operator berhasil diperbarui.")}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal memperbarui cakupan operator.")}finally{i.adminUserSavingId=null,x()}},async onUpsertEntity(a){try{await V.upsertAdminEntity(a),Me();const t=await V.getSession().catch(()=>null);t&&(i.session=t),O("ok",`Entitas ${a.entity_name} berhasil disimpan.`),await Qe()}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal menyimpan entitas."),x()}},async onSaveLlmConfig(a){i.adminLlmSaving=!0,x();try{const t=await V.updateAdminLlmConfig(a);i.adminLlmConfig=t,O("ok",`Konfigurasi LLM (${t.provider} | ${t.model_name}) berhasil disimpan.`)}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal menyimpan konfigurasi LLM.")}finally{i.adminLlmSaving=!1,x()}},async onTestLlmConfig(a){i.adminLlmTesting=!0,x();try{const t=await V.testAdminLlmConfig(a);i.adminLlmTestResult=t,O(t.ok?"ok":"warn",t.message)}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal menjalankan uji koneksi LLM.")}finally{i.adminLlmTesting=!1,x()}},async onSelectAdminAlertEntity(a){i.adminAlertEntityId=a,await xt(a)},async onSaveAlertRules(a,t){i.alertRulesSaving=!0,x();try{const n=await V.updateAlertRules(i.companyId,a,{rules:t});i.alertRulesCanEdit=n.can_edit,i.alertRules=n.rules,i.waBinding=n.wa_binding,O("ok",`Pengaturan 5 aturan pengingat untuk ${a} berhasil disimpan.`)}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan pengingat.")}finally{i.alertRulesSaving=!1,x()}},async onBindAdminUserWa(a,t,n){i.adminWaSavingUserId=a,x();try{const l=await V.bindAdminUserWhatsapp(a,{whatsapp_e164:t,...n??{}});i.adminUsers=i.adminUsers.map(r=>r.user_id===a?{...r,wa_bound:l.bound,wa_masked_number:l.masked_number,wa_preferences:l.wa_preferences??r.wa_preferences}:r),O("ok",`Nomor WhatsApp ${l.masked_number??""} berhasil ditautkan untuk operator.`)}catch(l){if(ie(l))return;O("error",l instanceof Error?l.message:"Gagal menautkan nomor WhatsApp operator.")}finally{i.adminWaSavingUserId=null,x()}},async onUpdateAdminUserWaPrefs(a,t){i.adminWaSavingUserId=a,x();try{const n=await V.updateAdminUserWhatsappPreferences(a,t);i.adminUsers=i.adminUsers.map(l=>l.user_id===a?{...l,wa_bound:n.bound,wa_masked_number:n.masked_number,wa_preferences:n.wa_preferences??l.wa_preferences}:l),O("ok","Preferensi tupoksi dan pesan otonom WhatsApp berhasil disimpan.")}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal menyimpan preferensi pesan otonom WhatsApp.")}finally{i.adminWaSavingUserId=null,x()}},async onUnbindAdminUserWa(a){i.adminWaSavingUserId=a,x();try{await V.unbindAdminUserWhatsapp(a),i.adminUsers=i.adminUsers.map(t=>t.user_id===a?{...t,wa_bound:!1,wa_masked_number:null}:t),O("info","Tautan nomor WhatsApp operator telah dicabut.")}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal mencabut tautan WhatsApp operator.")}finally{i.adminWaSavingUserId=null,x()}},async onSaveScheduler(a){i.adminSchedulerSaving=!0,x();try{i.adminScheduler=await V.updateAdminScheduler(a),O("ok","Pengaturan penjadwal otomatis WIB berhasil disimpan.")}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal menyimpan pengaturan penjadwal WIB.")}finally{i.adminSchedulerSaving=!1,x()}},async onRunSchedulerNow(a,t,n){i.adminSchedulerRunningJob=a,x();try{const l=await V.runAdminSchedulerNow({job_type:a,entity_id:n??null,dry_run:t});O(l.status==="ok"?"ok":"warn",l.summary),await Ha()}catch(l){if(ie(l))return;O("error",l instanceof Error?l.message:"Gagal menjalankan pekerjaan penjadwal.")}finally{i.adminSchedulerRunningJob=null,x()}},onToggleSchedulerDryRun(a){i.adminSchedulerDryRun=a},onReloadScheduler:Ha});return}if(i.activeTab==="planning"){wi(e,i,{onReload:async()=>{await Promise.all([Fe(),je()])},async onSelectMode(a){i.planMode=a,i.planCommitModalOpen=!1,i.feedback=null,await Fe()},async onSelectFiscalYear(a){i.planFiscalYear=a;const t=i.planCutoffPeriod.slice(5,7)||"09";i.planCutoffPeriod=`${a}-${t}`,i.planCommitModalOpen=!1,await Fe()},async onSelectCutoff(a){i.planCutoffPeriod=a,await Fe()},async onSelectCadence(a){i.planCadence=a,await Fe()},onSelectScenario(a){i.planScenarioKey=a,Ra(),x()},onToggleDock(a){i.planDockOpen=a,x()},onSelectDockTab(a){i.planDockTab=a,x(),a==="sources"&&!i.planSourceData&&je()},onToggleGroup(a){i.planCollapsedGroups[a]=!i.planCollapsedGroups[a],x()},onChangeDriver(a,t){on(i.planDraftDrivers,a,t),i.planDirty=!0},onSelectMethod(a){i.planDraftMethod=a,i.planDraftMethodConfig&&(i.planMode==="budget"?i.planDraftMethodConfig.budget_method=a:i.planDraftMethodConfig.forecast_method=a),i.planDirty=!0,x()},onChangeZbbPackage(a,t,n){if(!i.planDraftMethodConfig)return;const l=i.planDraftMethodConfig.zbb_packages.find(r=>r.key===a);if(l){if(t==="monthly_idr"){const r=M(n);if(r===null)return;l.monthly_idr=Math.max(0,r*1e6).toFixed(2);const o=i.planDraftMethodConfig.zbb_packages.reduce((d,c)=>d+(M(c.monthly_idr)??0),0);i.planDraftMethodConfig.zbb_total_monthly_idr=o.toFixed(2)}else l.justification=n.slice(0,180);i.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!i.planDraftMethodConfig)return;const n=M(t);n!==null&&(a==="fixed_opex_monthly_idr"?i.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):i.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),i.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!i.planDraftMethodConfig)return;const n=M(t);n!==null&&(i.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),i.planDirty=!0)},onChangeCellOverride(a,t,n){const l=M(n);if(l===null)return;const r=(l*1e6).toFixed(2),o=i.planDraftOverrides[a]??{};i.planDraftOverrides[a]={...o,[t]:r},i.planDirty=!0,x()},async onSaveScenario(){var t,n;const a=((t=i.planData)==null?void 0:t.scenarios.find(l=>l.scenario_key===i.planScenarioKey))??((n=i.planData)==null?void 0:n.scenarios[0]);if(a){i.planSaving=!0,x();try{const l=Hi(a),r=await V.savePlanningScenario(i.companyId,i.entityId,i.planScenarioKey,l);$t(r.scenario,r.scenario_comparison),Ra(),O("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(l){if(ie(l))return;O("error",l instanceof Error?l.message:"Gagal menyimpan draf perencanaan.")}finally{i.planSaving=!1,x()}}},async onAutoFill(a,t,n){var l,r,o;i.planSaving=!0,x();try{const d=!!((r=(l=i.planData)==null?void 0:l.scored_drivers)!=null&&r.length||(o=i.planData)!=null&&o.plan_mode),c={fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};d&&(c.plan_mode=i.planMode,c.cadence=i.planCadence),i.planDraftMethodConfig&&(c.method_config={budget_method:i.planDraftMethodConfig.budget_method,forecast_method:i.planDraftMethodConfig.forecast_method,zbb_packages:i.planDraftMethodConfig.zbb_packages.map(S=>({key:S.key,label:S.label,coa_code:S.coa_code,monthly_idr:S.monthly_idr,justification:S.justification})),flexible:{...i.planDraftMethodConfig.flexible},incremental:{...i.planDraftMethodConfig.incremental}});const p=await V.autoFillPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,c);$t(p.scenario,p.scenario_comparison),Ra();const g=p.scenario.summary.active_forecast_months;O("ok",`Isi cepat (${p.strategy}) selesai diterapkan pada ${g} bulan.`)}catch(d){if(ie(d))return;O("error",d instanceof Error?d.message:"Gagal menjalankan isi cepat.")}finally{i.planSaving=!1,x()}},onToggleCommitModal(a){var t;i.planCommitModalOpen=a,x(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus())},async onCommitVersion(a,t){i.planSaving=!0,x();try{const n=await V.commitPlanningScenario(i.companyId,i.entityId,i.planScenarioKey,{fiscal_year:i.planFiscalYear,cutoff_period:i.planMode==="forecast"?i.planCutoffPeriod:`${i.planFiscalYear}-01`,basis_type:a,note:t||void 0});i.planCommitModalOpen=!1,i.workspace=null,Me(),O("ok",a==="budget"?`Anggaran Resmi FY ${i.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await Fe()}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{i.planSaving=!1,x()}},async onUpdateSourceMode(a,t){try{await V.updateSourceMode(i.companyId,i.entityId,{source_type:a,...t??{}}),O("ok",`Pengaturan sumber data (${a}) berhasil disimpan.`),await je()}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal menyimpan pengaturan sumber data."),x()}},async onTriggerLiveSync(a,t){i.planLiveSyncBusy=!0,x();try{const n=await V.syncLiveSource(i.companyId,i.entityId,{source_type:a,test_only:t});i.planLiveSyncResult=n,n.status==="preview_ready"&&n.preview&&(i.planUploadPreview=n.preview),!t&&n.ok&&Me(),O(n.ok?"ok":"warn",n.message),await je()}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal menjalankan sinkronisasi sumber data live.")}finally{i.planLiveSyncBusy=!1,x()}},async onUploadPreview(a,t,n,l,r){try{const o=await V.uploadSourcePreview(i.companyId,i.entityId,{filename:a,source_format:t,default_period_id:n,content_text:l,content_base64:r});i.planUploadPreview=o,O(o.ready_to_commit?"ok":"warn",`Pratinjau ${o.filename}: ${o.valid_row_count} baris valid, ${o.unmapped_row_count} belum terpetakan.`),x()}catch(o){if(ie(o))return;O("error",o instanceof Error?o.message:"Gagal memproses pratinjau berkas."),x()}},async onCommitUpload(a){try{const t=await V.commitSourceUpload(i.companyId,i.entityId,a,{allow_partial:!1});i.planUploadPreview=null,Me();const n=t.rows_written??t.valid_row_count??0;O("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([je(),Fe()])}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),x()}},async onSyncErp(a){var t,n;try{const l=(n=(t=i.planSourceData)==null?void 0:t.oauth_connections)==null?void 0:n[a],r=l!=null&&l.connected?"fetch_trial_balance":"check_connection",o=await V.syncErpSource(i.companyId,i.entityId,{source_type:a,action:r,period_id:i.period.length===7?i.period:"2026-09"});i.planErpResult=o,r==="fetch_trial_balance"&&Me(),O("info",o.message),x()}catch(l){if(ie(l))return;O("error",l instanceof Error?l.message:"Gagal menguji koneksi ERP."),x()}},async onConnectErpSandbox(a){try{const t=await V.startErpOAuth(i.companyId,i.entityId,a,"sandbox"),n=await V.completeErpOAuth(i.companyId,i.entityId,a,t.state,"sandbox-code");O("ok",n.message),await je()}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal mengaktifkan Mode Sandbox ERP."),x()}},async onDisconnectErpOAuth(a){try{await V.disconnectErpOAuth(i.companyId,i.entityId,a),O("info","Koneksi OAuth ERP telah diputuskan."),await je()}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal memutuskan koneksi OAuth ERP."),x()}}});return}if(i.activeTab==="analyst"){si(e,i,Ce);return}Oi(e,i,{onSelectChapter(a){i.repChapter=a,x()},onSelectNeracaView(a){i.repNeracaView=a,x()},onSelectPrintOrientation(a){i.printOrientation=a,Za(a),x()},onChangeKpiSlots:vt,onSelectPublication:kt,async onPublish(a){if(i.workspace)try{const t=await V.publish(i.companyId,i.entityId,i.cycle,i.period,{expected_revision:i.workspace.revision,run_id:a});Me(),await Ve(!0,!0),await kt(t.id),O("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),x()}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),x()}},onSelectTrendIdx(a){i.repTrendIdx=a,x()},onSelectWaterfallIdx(a){i.repWaterfallIdx=a,x()},onTriggerPrint(a){Za(i.printOrientation),Ki(i,a)&&(Ui(i.printOrientation),window.print())},onToggleWaPanel(){i.repWaPanelOpen=!i.repWaPanelOpen,x()},onToggleWaApproved(a){i.repWaApproved=a,x()},async onNotifyWa(a,t){try{const n=await V.notifyPublicationWa(i.companyId,i.entityId,i.cycle,i.period,a,{wa_distribution_approved:i.repWaApproved,dry_run:t});i.repWaPreview=n,O(n.mode==="blocked"?"warn":"ok",t?"Pratinjau pesan WhatsApp bebas PII berhasil dibuat.":n.mode==="sent"?"Ringkasan laporan resmi berhasil dikirim via WhatsApp.":`Pengiriman WhatsApp tertahan (${n.gateway_status}).`),x()}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal memproses notifikasi WhatsApp."),x()}},async onDownloadXlsx(a,t){try{const n=`veriFAT_${i.entityId}_${i.period}_v${t}.xlsx`;await V.downloadPublicationXlsx(i.companyId,i.entityId,i.cycle,i.period,a,n),O("ok",`Berkas Excel (${n}) berhasil diunduh.`),x()}catch(n){if(ie(n))return;O("error",n instanceof Error?n.message:"Gagal mengunduh berkas Excel."),x()}},async onOpenDrilldown(a){i.drilldownOpen=!0,i.drilldownLoading=!0,i.drilldownData=null,x();try{i.drilldownData=await V.getAccountDrilldown(i.companyId,i.entityId,i.cycle,i.period,a)}catch(t){if(ie(t))return;O("error",t instanceof Error?t.message:"Gagal memuat penelusuran varians.")}finally{i.drilldownLoading=!1,x()}},onCloseDrilldown(){i.drilldownOpen=!1,x()}})}function x(){const e=!!i.session&&ta!==i.activeTab;ta=i.session?i.activeTab:null,Un(Ka,i,ba,Wi,e)}document.addEventListener("click",e=>{if(!i.unitPopoverOpen)return;const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(i.unitPopoverOpen=!1,Ot(!1))});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(i.notifDrawerOpen){ba.onToggleNotifDrawer(!1);return}if(i.unitPopoverOpen){ba.onToggleUnitPopover(!1);return}if(i.monDrawerOpen){i.monDrawerOpen=!1,Ja(i)||x(),dn();return}if(i.analystDrawerOpen){i.analystDrawerOpen=!1,pa(i,Ce,!1)||x(),cn();return}if(i.planCommitModalOpen){i.planCommitModalOpen=!1,x(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus();return}if(i.planDockOpen){i.planDockOpen=!1,x(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus();return}if(i.drilldownOpen){i.drilldownOpen=!1,x();return}i.mobileSheetOpen&&ba.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{sn()});Za(i.printOrientation);x();Gi();
