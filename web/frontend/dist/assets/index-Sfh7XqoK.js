var ut=Object.defineProperty;var pt=(e,a,t)=>a in e?ut(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var ce=(e,a,t)=>pt(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))n(i);new MutationObserver(i=>{for(const o of i)if(o.type==="childList")for(const r of o.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&n(r)}).observe(document,{childList:!0,subtree:!0});function t(i){const o={};return i.integrity&&(o.integrity=i.integrity),i.referrerPolicy&&(o.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?o.credentials="include":i.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function n(i){if(i.ep)return;i.ep=!0;const o=t(i);fetch(i.href,o)}})();class Oa extends Error{constructor(t,n){super(n);ce(this,"status");ce(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const bt="/api/v1";let fe=null;const qa=new Map,de=new Set;function ee(e){fe=e,e||qa.clear()}function mt(e){const a=qa.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return qa.set(e,t),t}function ft(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function ea(e,a={}){const{method:t="GET",body:n,auth:i=!0,idempotencySlot:o,lockKey:r}=a;if(r){if(de.has(r))throw new Oa(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");de.add(r)}try{const c={Accept:"application/json"};n!==void 0&&(c["Content-Type"]="application/json"),i&&fe&&(c.Authorization=`Bearer ${fe}`),o&&(c["Idempotency-Key"]=mt(o));let d;try{d=await fetch(`${bt}${e}`,{method:t,headers:c,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Oa(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let m=null;try{m=await d.json()}catch{m=null}if(!d.ok){const $=m&&typeof m=="object"&&"detail"in m&&typeof m.detail=="string"?m.detail:ft(d.status);throw o&&d.status!==503&&d.status<500&&qa.delete(o),new Oa(d.status,$)}return o&&qa.delete(o),m}finally{r&&de.delete(r)}}function ya(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}const ta={async login(e){const a=await ea("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return ee(a.access_token),a},async logout(){try{return await ea("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{ee(null)}},getSession(){return ea("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const i=n.toString()?`?${n.toString()}`:"";return ea(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${i}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const i=n.toString()?`?${n.toString()}`:"";return ea(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${i}`)},getWorkspace(e,a,t,n){return ea(ya(e,a,t,n))},saveDraft(e,a,t,n,i){return ea(`${ya(e,a,t,n)}/draft`,{method:"PUT",body:i,lockKey:"work:draft"})},approveCorrections(e,a,t,n,i){const o=`approve:${e}:${a}:${t}:${n}:${i.expected_revision}`;return ea(`${ya(e,a,t,n)}/approve`,{method:"POST",body:i,idempotencySlot:o,lockKey:"work:approve"})},simulate(e,a,t,n,i){return ea(`${ya(e,a,t,n)}/simulate`,{method:"POST",body:i,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,i){const o=i?{section:i}:{};return ea(`${ya(e,a,t,n)}/analyze-findings`,{method:"POST",body:o,lockKey:i?`work:analyze:${i}`:"work:analyze:all"})},runChecks(e,a,t,n,i){const o=`run:${e}:${a}:${t}:${n}:${i.expected_revision}:${i.pdf}`;return ea(`${ya(e,a,t,n)}/runs`,{method:"POST",body:i,idempotencySlot:o,lockKey:"work:run"})},publish(e,a,t,n,i){const o=`publish:${e}:${a}:${t}:${n}:${i.run_id}`;return ea(`${ya(e,a,t,n)}/publish`,{method:"POST",body:i,idempotencySlot:o,lockKey:"work:publish"})},getPublication(e,a,t,n,i){return ea(`${ya(e,a,t,n)}/publications/${encodeURIComponent(i)}`)},getPlanning(e,a,t){const n=new URLSearchParams;t!=null&&t.fiscal_year&&n.set("fiscal_year",String(t.fiscal_year)),t!=null&&t.cutoff_period&&n.set("cutoff_period",t.cutoff_period),t!=null&&t.plan_mode&&n.set("plan_mode",t.plan_mode),t!=null&&t.cadence&&n.set("cadence",t.cadence);const i=n.toString()?`?${n.toString()}`:"";return ea(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}${i}`)},savePlanningScenario(e,a,t,n){return ea(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}`,{method:"PUT",body:n,lockKey:`planning:save:${t}`})},autoFillPlanningScenario(e,a,t,n){return ea(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/auto-fill`,{method:"POST",body:n,lockKey:`planning:autofill:${t}`})},commitPlanningScenario(e,a,t,n){const i=`planning:commit:${e}:${a}:${n.fiscal_year}:${n.basis_type}:${t}`;return ea(`/planning/${encodeURIComponent(e)}/${encodeURIComponent(a)}/scenarios/${encodeURIComponent(t)}/commit`,{method:"POST",body:n,idempotencySlot:i,lockKey:`planning:commit:${t}`})},getSources(e,a){return ea(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}`)},updateSourceMode(e,a,t){return ea(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/mode`,{method:"PUT",body:t,lockKey:"sources:mode"})},uploadSourcePreview(e,a,t){return ea(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-preview`,{method:"POST",body:t,lockKey:"sources:preview"})},commitSourceUpload(e,a,t,n){const i=`sources:commit:${e}:${a}:${t}`;return ea(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/upload-commit/${encodeURIComponent(t)}`,{method:"POST",body:n??{allow_partial:!1},idempotencySlot:i,lockKey:`sources:commit:${t}`})},syncErpSource(e,a,t){return ea(`/sources/${encodeURIComponent(e)}/${encodeURIComponent(a)}/erp-sync`,{method:"POST",body:t,lockKey:"sources:erp-sync"})}},gt=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],je=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function l(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function A(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function le(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,i]=String(t).split("."),o=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!i||/^0+$/.test(i)?o:`${o},${i.replace(/0+$/,"")}`}function j(e,a=!1){const t=A(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${le(Math.abs(t),2)}`}function Ea(e,a=!1,t="%"){const n=A(e);if(n===null)return"n.a.";const i=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${i}`:`${n<0?"-":a?"+":""}${le(Math.abs(n),2)}${i}`}function Z(e,a=!1,t="%"){return Ea(e,a,t==="poin persentase"?"pp":t)}const we=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function ka(e){return e?typeof e=="string"?!we.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!we.has(e.key):!0}function ge(e,a=!1){const t=A(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${le(Math.abs(t),1)} hari`}function Q(e,a,t=!1){const n=A(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?j(n,t):a==="%"||a==="poin persentase"?Ea(n,t,a):a==="hari"?ge(n,t):`${n<0?"-":t&&n>0?"+":""}${le(Math.abs(n),2)}`}function na(e,a,t=!0){const n=A(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function Oe(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],i=Number(t[2])-1;return`${a?je[i]:gt[i]} ${n}`}const vt={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function te(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],i=Number(t[2]);if(a==="monthly")return Oe(e);if(a==="quarterly"){const o=Math.ceil(i/3);return`Q${o} ${n} (${vt[o]})`}return`FY ${n} (Jan s.d. Des ${n})`}function Ke(e,a){const t=Array.from(new Set(e)).filter(i=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(i)).sort((i,o)=>o.localeCompare(i));return a==="monthly"?t.map(i=>({value:i,label:Oe(i)})):a==="quarterly"?t.filter(o=>{const r=Number(o.slice(5,7));return r===3||r===6||r===9||r===12}).map(o=>({value:o,label:te(o,"quarterly")})):t.filter(i=>i.endsWith("-12")).map(i=>({value:i,label:te(i,"annual")}))}function qe(e,a,t){const n=Ke(t,a);if(n.length===0||n.some(o=>o.value===e))return e;const i=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(i){const o=i[1],r=Number(i[2]);if(a==="quarterly"){const c=String(Math.ceil(r/3)*3).padStart(2,"0"),d=`${o}-${c}`;if(n.some(m=>m.value===d))return d}else if(a==="annual"){const c=`${o}-12`;if(n.some(d=>d.value===c))return c}}return n[0].value}function Qa(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function da(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${je[t]} ${a[1]}`}function Pe(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const ve="verifat_kpi_slots_v1",ht='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',yt='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function kt(){try{const e=window.localStorage.getItem(ve);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,i]of Object.entries(a))if(Array.isArray(i)){const o=i.filter(r=>typeof r=="string"&&r.length>0);o.length>0&&(t[n]=o)}return t}catch{return{}}}function $t(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(ve);return}window.localStorage.setItem(ve,JSON.stringify(e))}catch{}}function _e(e,a,t,n,i=4){const o=new Set(t.map(m=>m.key)),r=Math.min(i,t.length),c=[],d=m=>{c.length<r&&o.has(m)&&!c.includes(m)&&c.push(m)};for(const m of e[a]??[])d(m);for(const m of n)d(m);for(const m of t)d(m.key);return c}function _t(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const i=n[a];if(i===t)return{nextKeys:n,swappedIdx:null};const o=n.indexOf(t);return o>=0?(n[a]=t,n[o]=i,{nextKeys:n,swappedIdx:o}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function Ne(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${l(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${l(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${l(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function He(e,a){const t=a[0];return e.map(n=>{const i=n.key===t,o=!i&&a.includes(n.key),r=i?"Aktif":o?"Tukar":"";return`
        <button
          type="button"
          class="kpi-back-opt ${i?"is-active":""}"
          role="option"
          aria-selected="${i}"
          data-kpi-back-pick="${l(n.key)}"
        >
          <span class="kpi-back-opt-top">
            <span class="kpi-back-opt-lbl">${l(n.shortTitle??n.title)}</span>
            ${r?`<span class="kpi-back-opt-tag ${i?"is-active":""}">${r}</span>`:""}
          </span>
          <span class="kpi-back-opt-val">${l(n.valueText)}</span>
        </button>
      `}).join("")}function Ge(e){const a=e.shortTitle??e.title;return`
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
  `}function Ue(e,a,t){const n=new Map(a.map(c=>[c.key,c])),i=t.map(c=>n.get(c)).filter(c=>!!c);if(i.length===0)return"";const[o,...r]=i;return`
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
            ${Ne(o)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${He(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${ht}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${yt}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kpi-compact-stack">
        ${r.map((c,d)=>{const m=d+1;return`
              <div class="kpi-compact-slot" data-kpi-slot-wrap="${m}">
                <button
                  type="button"
                  class="kpi-compact-row"
                  data-kpi-slot="${m}"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Ubah metrik: ${l(c.shortTitle??c.title)}"
                >
                  ${Ge(c)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let Pa=null;function Ve(e){Pa&&(Pa(),Pa=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(b=>[b.key,b]));let n=[...e.activeKeys],i=null,o=null,r=null;const c=a.querySelector("[data-kpi-hero-inner]"),d=a.querySelector('[data-kpi-slot="0"]'),m=a.querySelector(".kpi-hero-back"),$=a.querySelector("[data-kpi-back-grid]"),S=b=>{b&&(b.classList.remove("is-swapped"),b.offsetWidth,b.classList.add("is-swapped"),window.setTimeout(()=>b.classList.remove("is-swapped"),480))},v=b=>{!c||!d||!m||(c.classList.toggle("is-flipped",b),d.setAttribute("aria-expanded",String(b)),m.setAttribute("aria-hidden",String(!b)))},u=()=>{if(i!==null){const b=a.querySelector(`[data-kpi-slot="${i}"]`);b==null||b.setAttribute("aria-expanded","false")}i=null,o&&(o.remove(),o=null),r&&(r.remove(),r=null)},h=b=>{const p=t.get(n[0]);d&&p&&(d.innerHTML=Ne(p),d.setAttribute("aria-label",`Ubah metrik utama: ${p.title}`)),$&&($.innerHTML=He(e.catalog,n));for(let C=1;C<n.length;C+=1){const w=a.querySelector(`[data-kpi-slot="${C}"]`),M=t.get(n[C]);w&&M&&(w.innerHTML=Ge(M),w.setAttribute("aria-label",`Ubah metrik: ${M.shortTitle??M.title}`))}for(const C of b)S(C===0?d:a.querySelector(`[data-kpi-slot="${C}"]`))},k=(b,p,C)=>{const{nextKeys:w,swappedIdx:M}=_t(n,b,p),I=w.some((g,R)=>g!==n[R]);n=w,I&&(e.onChangeSlots(e.scopeKey,[...n]),h(M!==null?[b,M]:[b])),C?v(!1):u()},T=b=>{const p=_e({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=p,e.onChangeSlots(e.scopeKey,null),h(p.map((C,w)=>w)),b?v(!1):u()},x=b=>{if(v(!1),i===b){u();return}u();const p=a.querySelector(`[data-kpi-slot-wrap="${b}"]`),C=a.querySelector(`[data-kpi-slot="${b}"]`);if(!p||!C)return;i=b,C.setAttribute("aria-expanded","true");const w=n[b],M=e.catalog.map(I=>{const g=I.key===w,R=!g&&n.includes(I.key),D=g?"Aktif":R?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${g?"is-active":""}"
            role="option"
            aria-selected="${g}"
            data-kpi-pop-pick="${l(I.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${l(I.shortTitle??I.title)}</span>
              ${D?`<span class="kpi-pop-tag ${g?"is-active":""}">${D}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${l(I.valueText)}</span>
          </button>
        `}).join("");r=document.createElement("div"),r.className="kpi-popover-backdrop",r.addEventListener("click",()=>u()),document.body.appendChild(r),o=document.createElement("div"),o.className="kpi-popover",o.setAttribute("role","dialog"),o.setAttribute("aria-label","Pilih variabel kartu"),o.innerHTML=`
      <div class="kpi-pop-head">
        <span class="kpi-pop-title">Pilih Variabel</span>
        <div class="kpi-pop-head-actions">
          <button type="button" class="kpi-pop-reset" data-kpi-reset="pop">Atur Ulang Bawaan</button>
          <button type="button" class="kpi-pop-close" data-kpi-close="pop" aria-label="Tutup menu variabel">Tutup</button>
        </div>
      </div>
      <div class="kpi-pop-list" role="listbox" aria-label="Daftar variabel cakupan aktif">
        ${M}
      </div>
    `,o.addEventListener("click",I=>{const g=I.target;if(!g)return;const R=g.closest("[data-kpi-pop-pick]");if(R!=null&&R.dataset.kpiPopPick){k(b,R.dataset.kpiPopPick,!1),C.focus();return}if(g.closest('[data-kpi-reset="pop"]')){T(!1),C.focus();return}g.closest('[data-kpi-close="pop"]')&&(u(),C.focus())}),p.appendChild(o)};d==null||d.addEventListener("click",()=>{u(),v(!0)}),d==null||d.addEventListener("keydown",b=>{(b.key==="Enter"||b.key===" ")&&(b.preventDefault(),u(),v(!0))}),m==null||m.addEventListener("click",b=>{const p=b.target;if(!p)return;const C=p.closest("[data-kpi-back-pick]");if(C!=null&&C.dataset.kpiBackPick){k(0,C.dataset.kpiBackPick,!0),d==null||d.focus();return}if(p.closest('[data-kpi-reset="hero"]')){T(!0),d==null||d.focus();return}p.closest('[data-kpi-close="hero"]')&&(v(!1),d==null||d.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(b=>{b.addEventListener("click",()=>{const p=Number(b.dataset.kpiSlot??0);p>=1&&x(p)})});const _=b=>{if(!a.isConnected){y();return}const p=b.target;if(p){if(i!==null&&o&&!o.contains(p)){const C=a.querySelector(`[data-kpi-slot-wrap="${i}"]`);C!=null&&C.contains(p)||u()}c!=null&&c.classList.contains("is-flipped")&&!c.contains(p)&&v(!1)}},f=b=>{var p;if(!a.isConnected){y();return}if(b.key==="Escape")if(i!==null){const C=i;u(),(p=a.querySelector(`[data-kpi-slot="${C}"]`))==null||p.focus()}else c!=null&&c.classList.contains("is-flipped")&&(v(!1),d==null||d.focus())},y=()=>{u(),document.removeEventListener("click",_),document.removeEventListener("keydown",f),Pa===y&&(Pa=null)};document.addEventListener("click",_),document.addEventListener("keydown",f),Pa=y}function ze(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,mobileSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,planMode:"forecast",planFiscalYear:2026,planCutoffPeriod:"2026-09",planCadence:"monthly",planScenarioKey:"base",planDockOpen:!1,planDockTab:"drivers",planCollapsedGroups:{},planLoading:!1,planSaving:!1,planError:null,planData:null,planDraftDrivers:{},planDraftMethod:"driver_based",planDraftMethodConfig:null,planDraftOverrides:{},planDirty:!1,planCommitModalOpen:!1,planSourceLoading:!1,planSourceData:null,planUploadPreview:null,planErpResult:null,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:kt(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0}}function Ra(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Sa(e,a){var n;const t=Ra(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function xt(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Ye(e){return e!=null&&e.is_group?["quarterly","annual"]:["monthly","quarterly","annual"]}const St=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function Je(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function wt(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function Pt(e,a,t){const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
      </section>
    </main>
  `;const i=e.querySelector("#login-form");i==null||i.addEventListener("submit",async o=>{o.preventDefault();const r=e.querySelector("#inp-username"),c=e.querySelector("#inp-password"),d=e.querySelector("#btn-login-submit"),m=(r==null?void 0:r.value.trim())??"",$=(c==null?void 0:c.value)??"";if(m.length<2||$.length<6){const S=e.querySelector(".feedback-banner");if(S)S.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const v=document.createElement("div");v.className="feedback-banner is-error",v.setAttribute("role","alert"),v.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",i.before(v)}r==null||r.focus();return}d&&(d.disabled=!0,d.textContent="Memverifikasi sesi..."),await t.onLogin(m,$)})}function Tt(e,a,t,n,i=!1){var M,I,g,R,D,K,q,H,X,G;const o=a.session;if(!o){Pt(e,a,t);return}const r=Ra(a),c=Ye(r),d=r&&r.periods.length>0?r.periods:St,m=Ke(d,a.cycle),$=a.activeTab==="monitoring",S=a.activeTab==="planning",v=((M=a.workspace)==null?void 0:M.report.checks)??[],u=v.filter(O=>O.passed).length,h=$?`<span class="badge is-ok">Rentang aktif: ${l(da(a.monStartDate))} s.d. ${l(da(a.monEndDate))}</span>`:S?`<span class="badge is-ok">FY ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bulanan"}</span>`:v.length>0?`<span class="badge ${(I=a.workspace)!=null&&I.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${u}/${v.length}${(g=a.workspace)!=null&&g.report.ready?" Cocok":""}</span>`:`<span class="badge">${l(Qa(a.cycle))}</span>`,k=o.scopes.map(O=>{const J=O.company_id===a.companyId&&O.entity_id===a.entityId;return`
        <button type="button" class="unit-opt" role="menuitemradio" data-popover-scope="${l(O.company_id)}::${l(O.entity_id)}" aria-checked="${J}">
          <span>${l(O.entity_name)}</span>
          <span class="badge ${J?"is-ok":""}">${O.is_group?"Grup":"Unit"}</span>
        </button>
      `}).join(""),T=m.map(O=>`<option value="${l(O.value)}" ${O.value===a.period?"selected":""}>${l(O.label)}</option>`).join(""),x=c.map(O=>`<button type="button" class="seg-btn" data-ctx-cycle="${O}" aria-pressed="${O===a.cycle}">${l(Qa(O))}</button>`).join(""),_=$||S?`<div class="ctx-right">${h}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${x}</div>
        </div>
        <div class="field">
          <label for="ctx-period">Periode</label>
          <select id="ctx-period">${T}</select>
        </div>
        <div class="ctx-right">${h}</div>
      </div>
    `,f=$?`${(r==null?void 0:r.entity_name)??a.entityId} | Rentang ${da(a.monStartDate)} s.d. ${da(a.monEndDate)}`:S?`${(r==null?void 0:r.entity_name)??a.entityId} | Tahun Fiskal ${a.planFiscalYear} | ${a.planMode==="budget"?"Anggaran 12 Bulan":a.planCadence==="quarterly"?"Prakiraan Triwulanan":"Prakiraan Bergulir Bulanan"}`:`${(r==null?void 0:r.entity_name)??a.entityId} | ${te(a.period,a.cycle)} | Siklus ${Qa(a.cycle)}`,y=a.feedback?`is-${a.feedback.tone}`:"",b=a.feedback?`<div class="feedback-banner ${y}" role="status" aria-live="polite" aria-atomic="true"><span>${l(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',p={monitoring:"Ikhtisar dan Monitoring Harian",planning:"Anggaran dan Prakiraan",analyst:"Ruang Analis 5 Laporan FAT",reporting:"Laporan Resmi Direksi"},C=o.scopes.map(O=>`<button type="button" class="btn ${O.company_id===a.companyId&&O.entity_id===a.entityId?"btn-primary":""}" style="width:100%; justify-content:space-between;" data-sheet-scope="${l(O.company_id)}::${l(O.entity_id)}"><span>${l(O.entity_name)}</span><span>${O.is_group?"Grup":"Unit"}</span></button>`).join("");e.innerHTML=`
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
          </nav>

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
                ${k}
              </div>
            </div>
            <span class="nav-user" title="${l(o.full_name)}">${l(o.full_name)}</span>
            <button type="button" class="btn" id="btn-logout">Keluar</button>
          </div>
        </div>
      </header>

      <section class="tonal-band" aria-label="Bilah konteks ruang kerja">
        <div class="tonal-inner">
          <div class="title-bar">
            <h1>${l(p[a.activeTab])}</h1>
            <p class="subline">${l(f)}</p>
          </div>
          ${_}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${b}
        <div id="workspace-slot" class="${i?"ws-enter":""}"></div>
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

    <div class="sheet-backdrop ${a.mobileSheetOpen?"is-open":""}" id="sheet-backdrop" aria-hidden="${!a.mobileSheetOpen}"></div>
    <div class="mobile-sheet ${a.mobileSheetOpen?"is-open":""}" id="mobile-unit-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-sheet-title" aria-hidden="${!a.mobileSheetOpen}">
      <div class="card-head">
        <h2 id="mob-sheet-title">Pilih Entitas Bisnis</h2>
        <button type="button" class="btn" id="btn-close-sheet">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${C}
      </div>
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span class="subline">${l(o.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `,(R=e.querySelector("#btn-unit-popover"))==null||R.addEventListener("click",O=>{O.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(D=e.querySelector("#btn-logout"))==null||D.addEventListener("click",()=>void t.onLogout()),(K=e.querySelector("#btn-mob-logout"))==null||K.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(O=>{O.addEventListener("click",()=>{const J=O.dataset.ws;t.onSelectTab(J)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(O=>{O.addEventListener("click",()=>{const J=O.dataset.popoverScope??O.dataset.sheetScope??"",[B,U]=J.split("::");B&&U&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(B,U))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(O=>{O.addEventListener("click",()=>{const J=O.dataset.ctxCycle;J&&t.onSelectCycle(J)})}),(q=e.querySelector("#ctx-period"))==null||q.addEventListener("change",O=>{t.onSelectPeriod(O.target.value)}),(H=e.querySelector("#btn-mob-sheet"))==null||H.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(X=e.querySelector("#btn-close-sheet"))==null||X.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(G=e.querySelector("#sheet-backdrop"))==null||G.addEventListener("click",()=>{t.onToggleMobileSheet(!1)});const w=e.querySelector("#workspace-slot");w&&n(w)}function Ct(e,a,t){var k,T,x,_,f,y,b;const n=a.workspace;if(!n)return;const i=((k=a.lastRun)==null?void 0:k.report.checks)??n.report.checks??[],o=n.dependencies??[],r=((T=a.draft)==null?void 0:T.corrections)??[],c=n.adjustments??[],d=Sa(a,"approve"),m=Sa(a,"run"),$=((x=a.lastRun)==null?void 0:x.issues)??[],S=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(p=>p.revision===n.revision&&p.pdf===a.pdfPref&&p.ready))??null,v=i.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':i.map(p=>{const C=na(p.diff_idr,!p.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${l(p.label)}
                  ${p.period_id?`<div class="row-sub">${l(p.entity_id??"")} | ${l(p.period_id)}</div>`:""}
                </th>
                <td class="num">${l(j(p.left_idr))}</td>
                <td class="num">${l(j(p.right_idr))}</td>
                <td class="num ${C}">${l(j(p.diff_idr))}</td>
                <td><span class="badge ${p.passed?"is-ok":"is-danger"}">${p.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),u=o.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${o.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${o.map(p=>`<li><strong>${l(p.title)}</strong> (${l(p.cycle)} | ${l(p.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",h=$.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${$.map(p=>`<li>${l(p)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${h}
    ${u}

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
          ${m?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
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
          <tbody>${v}</tbody>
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
                    ${r.map(p=>`<tr><td>${l(p.account)} (${l(p.party)})</td><td class="num">${l(j(p.source))}</td><td class="num">${l(j(p.value))}</td><td>${l(p.reason)}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>
              ${d?`<button type="button" class="btn btn-primary" id="btn-approve-corr" ${a.draftDirty||a.conflict409?"disabled":""}>Sahkan Paket Koreksi</button>`:'<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>'}`}
      </article>

      <article class="card" style="margin-bottom:0;">
        <div class="card-head">
          <h2>Riwayat Koreksi Resmi Disahkan</h2>
          <span class="badge is-ok">${c.length} disahkan</span>
        </div>
        ${c.length===0?'<p class="subline">Belum ada koreksi saldo yang disahkan pada periode ini.</p>':`<div class="table-scroll">
                <table>
                  <thead><tr><th scope="col">Akun</th><th scope="col" class="num">Saldo Resmi</th><th scope="col">Pengesah</th></tr></thead>
                  <tbody>
                    ${c.map(p=>`<tr><td>${l(p.account)}</td><td class="num">${l(j(p.value))}</td><td>${l(p.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(_=e.querySelector("#chk-allow-pdf"))==null||_.addEventListener("change",p=>{t.onTogglePdf(p.target.checked)}),(f=e.querySelector("#btn-approve-corr"))==null||f.addEventListener("click",()=>void t.onApproveCorrections()),(y=e.querySelector("#btn-run-checks"))==null||y.addEventListener("click",()=>void t.onRunChecks()),(b=e.querySelector("#btn-go-reporting"))==null||b.addEventListener("click",()=>t.onOpenReporting())}function At(e,a,t){var v,u,h,k;const n=a.workspace;if(!n)return;const i=n.report.simulation_inputs,o=(i==null?void 0:i.kind)==="portfolio",r=((v=a.draft)==null?void 0:v.simulation)??{},c=(u=i==null?void 0:i.scopes)!=null&&u.length?i.scopes:[a.period],d=String(r.scope??(i==null?void 0:i.default_scope)??c[0]),m=o?(()=>{var b;const T=i,x=String(r.talangan_idr??"0"),_=Number(r.omzet_top_pct??-5),f=Number(r.efisiensi_opex_pct??3),y=Number(r.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${T.recipient?`Penerima talangan: <strong>${l(T.recipient)}</strong> · `:""}
            ${(b=T.contributors)!=null&&b.length?`Kontributor omzet utama: <strong>${l(T.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${c.map(p=>`<option value="${l(p)}" ${p===d?"selected":""}>${l(p)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${l(x)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${_}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${f}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${y}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const T=Number(r.harga_pct??0),x=Number(r.volume_pct??0),_=Number(r.hpp_pct??0),f=Number(r.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${c.map(y=>`<option value="${l(y)}" ${y===d?"selected":""}>${l(y)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${T}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${x}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${_}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${f}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),$=a.simResult;let S='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if($){const T=($.projection_scopes??[]).map(y=>`<th scope="col" class="num">${l(y)}</th>`).join(""),x=$.rows.some(y=>!!y.status),_=$.rows.map(y=>{const b=ka(y),p=na(y.delta,!0,b),C=na(y.delta_pct,!0,b),w=y.delta_pct_unit??"%",M=($.projection_scopes??[]).map((I,g)=>{var R;return`<td class="num">${l(Q(((R=y.projections)==null?void 0:R[g])??null,y.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${l(y.label)}</th>
            <td class="num">${l(Q(y.baseline,y.unit))}</td>
            <td class="num">${l(Q(y.adjusted,y.unit))}</td>
            <td class="num ${p}">${l(Q(y.delta,y.unit,!0))}</td>
            <td class="num ${C}">${l(Q(y.delta_pct??null,w,!0))}</td>
            ${M}
            ${x?`<td><span class="badge ${y.status==="AMAN"?"is-ok":"is-warn"}">${l(y.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let f="";if($.sensitivity){const y=$.sensitivity;f=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${y.volume_pct.map(b=>`<th scope="col" class="num">Vol ${b>0?`+${b}`:b}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${y.harga_pct.map((b,p)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${b>0?`+${b}`:b}%</th>
                    ${(y.net_income_idr[p]??[]).map(C=>`<td class="num">${l(j(C))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if($.portfolio_sensitivity){const y=$.portfolio_sensitivity;f=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${y.efisiensi_opex_pct.map(b=>`<th scope="col" class="num">Opex -${b}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${y.omzet_top_pct.map((b,p)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${b>0?`+${b}`:b}%</th>
                    ${(y.net_income_idr[p]??[]).map(C=>`<td class="num">${l(j(C))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}S=`
      <div class="table-scroll">
        <table aria-label="${o?"Dampak simulasi portofolio":"Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${l($.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${T}
              ${x?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${_}</tbody>
        </table>
      </div>
      ${f}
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
      ${m}
      ${S}
    </article>
  `,o?(h=e.querySelector("#form-sim-portfolio"))==null||h.addEventListener("submit",T=>{var _,f,y,b,p;T.preventDefault();const x={scope:((_=e.querySelector("#sim-scope"))==null?void 0:_.value)??d,talangan_idr:(((f=e.querySelector("#sim-talangan"))==null?void 0:f.value)??"0").trim()||"0",omzet_top_pct:Number(((y=e.querySelector("#sim-omzet-top"))==null?void 0:y.value)??0),efisiensi_opex_pct:Number(((b=e.querySelector("#sim-eff-opex"))==null?void 0:b.value)??0),lantai_hari:Number(((p=e.querySelector("#sim-lantai"))==null?void 0:p.value)??14)};t.onRunSimulation(x)}):(k=e.querySelector("#form-sim-unit"))==null||k.addEventListener("submit",T=>{var _,f,y,b,p;T.preventDefault();const x={scope:((_=e.querySelector("#sim-scope"))==null?void 0:_.value)??d,harga_pct:Number(((f=e.querySelector("#sim-harga"))==null?void 0:f.value)??0),volume_pct:Number(((y=e.querySelector("#sim-volume"))==null?void 0:y.value)??0),hpp_pct:Number(((b=e.querySelector("#sim-hpp"))==null?void 0:b.value)??0),opex_pct:Number(((p=e.querySelector("#sim-opex"))==null?void 0:p.value)??0)};t.onRunSimulation(x)})}const Et=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"}],Rt={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function Na(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(i=>i.key===e);return n!=null&&n.label?n.label:Rt[e]??e}function Dt(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function Bt(e,a,t){const n=new Map(e.columns.map(o=>[o.key,o])),i=(o,r)=>{var c;return((c=n.get(o))==null?void 0:c.is_versus)??r};return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?[{key:"value",label:"Aktual",isVersus:i("value",!1)},{key:"budget",label:"Anggaran",isVersus:i("budget",!1)},{key:"delta",label:"BvA",isVersus:i("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:i("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?[{key:"value",label:"Aktual",isVersus:i("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:i("forecast",!1)},{key:"fva",label:"FvA",isVersus:i("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:i("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:i("value",!1)},{key:"prior",label:t,isVersus:i("prior",!1)},{key:"period_delta",label:"Delta",isVersus:i("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:i("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:i("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:i("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:i("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:i("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:i("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:i("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:i("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:i("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:i("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:i("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:i("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:i("fof_pct",!0),isPct:!0}]}function Lt(e,a,t){var m,$;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const S=e.period_ids,v=S.map(h=>`<th scope="col" class="num">${l(h)}</th>`).join(""),u=e.rows.map(h=>{var y,b,p;const k=a.analystDrawerOpen&&h.key===a.selectedRowKey,T=!!((b=(y=n==null?void 0:n.row_notes)==null?void 0:y[e.key])!=null&&b[h.key]),x=S.map((C,w)=>{var M;return`<td class="num">${l(Q(((M=h.series)==null?void 0:M[w])??null,h.unit))}</td>`}).join(""),_=((p=h.fof_series)==null?void 0:p[0])??null,f=na(_,!0,ka(h));return`
          <tr class="${k?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${l(h.key)}">
                <span class="row-btn-main">
                  <span>${l(h.label)}</span>
                  <span class="row-sub">${l(h.key)}${T?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${x}
            <td class="num ${f}">${l(Q(_,h.unit,!0))}</td>
          </tr>
        `}).join("");return`
      <div class="table-scroll">
        <table aria-label="Tabel Proyeksi Kas 6 Bulan">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${v}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>${u}</tbody>
        </table>
      </div>
    `}const i=Bt(e,a.comparator,t),o=e.key==="Neraca"?($=(m=a.workspace)==null?void 0:m.report.comparison)==null?void 0:$.neraca_3p:void 0,r=e.key==="Pajak",c=e.rows.map(S=>{var _,f;const v=a.analystDrawerOpen&&S.key===a.selectedRowKey,u=!!((f=(_=n==null?void 0:n.row_notes)==null?void 0:_[e.key])!=null&&f[S.key]),h=ka(S),k=S.key.endsWith("-NI")||S.key.endsWith("-GP")||S.key.endsWith("-EBITDA")||S.key==="BS-TA"||S.key==="BS-TLE"||S.key==="CF-END"||S.key==="TX-TTC"||S.key==="consolidated_revenue",T=i.map(y=>{const b=S[y.key]??null;let p=S.unit;y.isPct&&(p=(y.pctUnitKey?S[y.pctUnitKey]:void 0)??(S.unit==="%"?"poin persentase":S.unit==="hari"?"hari":"%"));const C=na(b,y.isVersus,h),w=Q(b,p,y.isVersus);return`<td class="num ${C}">${l(w)}</td>`}).join(""),x=r?`<td>${S.filing_status?`<span class="badge">${l(S.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${k?"is-total ":""}${v?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <button type="button" class="row-btn" data-select-row="${l(S.key)}">
              <span class="row-btn-main">
                <span>${l(S.label)}</span>
                <span class="row-sub">${l(S.key)}${u?" | Ada catatan":""}</span>
              </span>
              <span class="row-chevron" aria-hidden="true">&#8250;</span>
            </button>
          </th>
          ${T}
          ${x}
        </tr>
      `}).join("");let d="";if(o&&o.labels.length>0){const S=Object.entries(o.rows).map(([v,u])=>`
        <tr class="${v==="GRP-1000"||v==="GRP-2000"||v==="GRP-3000"||v==="GRP-2300"||v==="BS-TA"||v==="BS-TLE"?"is-total":""}">
          <th scope="row" class="sticky-col">${l(Na(v,e,o.row_labels))}</th>
          ${u.map(h=>`<td class="num ${h===null?"val-na":""}">${l(j(h))}</td>`).join("")}
        </tr>
      `).join("");d=`
      <div style="margin-top:18px;">
        <h3>Neraca</h3>
        <div class="table-scroll">
          <table aria-label="Neraca">
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Pos Neraca</th>
                ${o.labels.map(v=>`<th scope="col" class="num">${l(v)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>${S}</tbody>
          </table>
        </div>
      </div>
    `}return`
    <div class="table-scroll">
      <table aria-label="Tabel ${l(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${i.map(S=>`<th scope="col" class="num">${l(S.label)}</th>`).join("")}
            ${r?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>${c}</tbody>
      </table>
    </div>
    ${d}
  `}function We(e,a){var S,v;const t=a.workspace,n=a.draft;if(!t||!n)return"";const i=Sa(a,"edit"),o=e.rows.find(u=>u.key===a.selectedRowKey)??e.rows[0]??null,r=(o==null?void 0:o.key)??"",c=r?((v=(S=n.row_notes)==null?void 0:S[e.key])==null?void 0:v[r])??"":"",d=t.ledger??[],m=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,d.length-1)),$=d[m]??null;return`
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <h2 id="analyst-drawer-title">${l((o==null?void 0:o.label)??"Inspektor Pos Akun")}</h2>
        ${o?`<span class="badge" style="margin-top:4px;">${l(o.key)}</span>`:""}
      </div>
      <button type="button" class="btn" id="btn-close-analyst-drawer">Tutup</button>
    </div>

    ${o?`<div class="kv-mini">
            <div class="kv-cell"><span>Aktual Periode</span><strong>${l(Q(o.value,o.unit))}</strong></div>
            <div class="kv-cell"><span>Anggaran</span><strong>${l(Q(o.budget??null,o.unit))}</strong></div>
          </div>
          <div class="field">
            <label for="inp-row-note">Catatan Akun (${l(o.key)})</label>
            <textarea id="inp-row-note" maxlength="600" placeholder="Catat penjelasan selisih atau bukti audit untuk pos ini..." ${i?"":"disabled"}>${l(c)}</textarea>
          </div>`:'<p class="subline">Pilih baris akun pada tabel untuk memeriksa rincian dan catatan.</p>'}

    <div style="border-top:1px solid var(--border-subtle); padding-top:14px;">
      <h3>Buku Besar Sumber vs Koreksi Resmi</h3>
      ${d.length===0?'<p class="subline">Tidak ada baris buku besar terpetakan pada cakupan ini.</p>':`<div class="field" style="margin-bottom:10px;">
              <label for="sel-ledger-row">Akun dan Pihak Lawan</label>
              <select id="sel-ledger-row">
                ${d.map((u,h)=>`<option value="${h}" ${h===m?"selected":""}>${l(u.label)} (${l(u.account)} | ${l(u.party)})</option>`).join("")}
              </select>
            </div>
            ${$?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${l(j($.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${l(j($.effective))}</strong></div>
                  </div>
                  ${i?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${l($.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((u,h)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${l(u.account)}: <strong>${l(j(u.value))}</strong></span>
                    ${i?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${h}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function Xe(e,a,t,n){var m,$,S,v,u;const i=a.rows.find(h=>h.key===t.selectedRowKey)??a.rows[0]??null,o=(i==null?void 0:i.key)??"",r=((m=t.workspace)==null?void 0:m.ledger)??[],c=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,r.length-1)),d=r[c]??null;($=e.querySelector("#btn-close-analyst-drawer"))==null||$.addEventListener("click",()=>n.onCloseAnalystDrawer()),(S=e.querySelector("#inp-row-note"))==null||S.addEventListener("input",h=>{o&&n.onUpdateRowNote(a.key,o,h.target.value)}),(v=e.querySelector("#sel-ledger-row"))==null||v.addEventListener("change",h=>{n.onSelectLedgerIdx(Number(h.target.value))}),(u=e.querySelector("#form-propose-corr"))==null||u.addEventListener("submit",h=>{var _,f,y;if(h.preventDefault(),!d)return;const k=(((_=e.querySelector("#corr-val"))==null?void 0:_.value)??"").trim(),T=(((f=e.querySelector("#corr-reason"))==null?void 0:f.value)??"").trim(),x=(((y=e.querySelector("#corr-evidence"))==null?void 0:y.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(k)||!T||!x||n.onAddCorrection({account:d.account,party:d.party,source:d.source,effective:d.effective,value:k,reason:T,evidence:x})}),e.querySelectorAll("[data-del-corr]").forEach(h=>{h.addEventListener("click",()=>n.onRemoveCorrection(Number(h.dataset.delCorr??0)))})}function Ia(e,a,t=!0){const n=document.getElementById("analyst-drawer"),i=document.getElementById("analyst-drawer-backdrop");if(!n||!i)return!1;const o=e.workspace,r=(o==null?void 0:o.report.sections.find(c=>c.key===e.analystSubTab))??(o==null?void 0:o.report.sections[0]);return t&&r&&(n.innerHTML=We(r,e),Xe(n,r,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),i.classList.toggle("is-open",e.analystDrawerOpen),i.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(c=>{const d=c.closest("tr");if(d){const m=e.analystDrawerOpen&&c.dataset.selectRow===e.selectedRowKey;d.classList.toggle("is-selected",m)}}),!0}function Mt(e,a,t){var g,R,D,K,q,H,X,G,O,J,B,U;if(a.workLoading&&!a.workspace){e.innerHTML='<div class="state-box" role="status"><p>Memuat kertas kerja 5 Laporan FAT, buku besar, dan draf analis...</p></div>';return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(g=e.querySelector("#btn-work-retry"))==null||g.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,i=a.draft;if(!n||!i){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const o=Sa(a,"edit"),c=[...n.report.sections.some(E=>E.key==="Ringkasan_Grup")?[{key:"Ringkasan_Grup",label:"Ringkasan Grup"}]:[],...Et,{key:"Analisis_Pendukung",label:"Analisis Pendukung"},{key:"Simulasi",label:"Simulasi What-If"},{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],d=a.analystSubTab!=="Simulasi"&&a.analystSubTab!=="Pemeriksaan"&&a.analystSubTab!=="Analisis_Pendukung",m=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${l(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",$=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',S=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${n.revision}</span>
          ${$}
          ${a.draftDirty?'<span class="badge is-warn">Belum tersimpan</span>':'<span class="badge">Tersimpan</span>'}
          ${o?"":'<span class="badge">Mode Baca Saja</span>'}
        </div>
        <div class="analyst-toolbar-actions">
          ${o?`<button type="button" class="btn btn-primary" id="btn-save-draft" ${a.conflict409?"disabled":""}>Simpan Draf</button>`:""}
          ${d?'<button type="button" class="btn" id="btn-open-analyst-drawer">Inspeksi</button>':""}
          <button type="button" class="btn" id="btn-reload-work">Muat Ulang</button>
        </div>
      </div>
    </div>
  `,v=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map(E=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${E.key}" aria-selected="${a.analystSubTab===E.key}">${l(E.label)}</button>`).join("")}
      </div>
    </div>
  `;e.innerHTML=`
    ${m}
    ${S}
    ${v}
    <div id="analyst-body-slot"></div>
  `,(R=e.querySelector("#btn-save-draft"))==null||R.addEventListener("click",()=>void t.onSaveDraft()),(D=e.querySelector("#btn-reload-work"))==null||D.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(K=e.querySelector("#btn-reload-conflict"))==null||K.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(q=e.querySelector("#btn-open-analyst-drawer"))==null||q.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(E=>{E.addEventListener("click",()=>t.onSelectSubTab(E.dataset.anSub))});const u=e.querySelector('[data-an-sub][aria-selected="true"]');u&&typeof u.scrollIntoView=="function"&&u.scrollIntoView({inline:"nearest",block:"nearest"});const h=e.querySelector("#analyst-body-slot");if(!h)return;if(a.analystSubTab==="Simulasi"){At(h,a,t);return}if(a.analystSubTab==="Pemeriksaan"){Ct(h,a,t);return}if(a.analystSubTab==="Analisis_Pendukung"){const E=n.report.analyst_tables??[];if(E.length===0){h.innerHTML='<div class="state-box"><p>Belum ada tabel analisis pendukung pada periode ini.</p></div>';return}h.innerHTML=E.map(N=>`
        <article class="card">
          <div class="card-head"><h2>${l(N.title)}</h2></div>
          ${N.rows.length===0?'<p class="subline">Belum ada data untuk tabel ini.</p>':`<div class="table-scroll">
                  <table aria-label="${l(N.title)}">
                    <thead><tr>${N.columns.map((P,L)=>`<th scope="col" class="${L>1?"num":""}">${l(P)}</th>`).join("")}</tr></thead>
                    <tbody>
                      ${N.rows.map(P=>`<tr>${P.map((L,V)=>{const W=L===null||L===""?"n.a.":L,ca=W==="n.a."?"val-na":"";return V===0?`<th scope="row">${l(W)}</th>`:`<td class="${V>1?"num ":""}${ca}">${l(W)}</td>`}).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>`}
        </article>
      `).join("");return}const k=n.report.sections.find(E=>E.key===a.analystSubTab)??n.report.sections[0];if(!k){h.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const T=((H=n.report.comparison)==null?void 0:H.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),x=((X=n.report.comparison)==null?void 0:X.flow_prior_label)??"Periode Lalu",_=k.columns.some(E=>E.key==="fof"),f=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:T},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},..._?[{key:"FoF",label:"FoF"}]:[]],y=k.key!=="Proyeksi_Kas"&&k.key!=="Ringkasan_Grup",b=Dt((G=i.findings)==null?void 0:G[k.key]),p=b.filter(E=>E.selected).length,C=k.rows.filter(E=>E.value!==null&&E.value!=="n.a.").map(E=>({key:E.key,label:`${E.label} (${Q(E.value,E.unit)})`})),w=a.analyzingFindings||a.analyzingAllFindings;h.innerHTML=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(k.title)}</h2>
          <p class="subline">Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo.</p>
        </div>
        ${y?`<div class="seg-scroll-rail">
                <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                  ${f.map(E=>`<button type="button" class="seg-btn" data-cmp="${E.key}" aria-pressed="${a.comparator===E.key}">${l(E.label)}</button>`).join("")}
                </div>
              </div>`:""}
      </div>
      ${Lt(k,a,x)}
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
        <textarea id="inp-general-notes" maxlength="5000" placeholder="Catat tindak lanjut, pertanyaan audit, atau dasar koreksi periode ini..." ${o?"":"disabled"}>${l(i.notes)}</textarea>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kurasi 4 Kandidat Temuan (${l(k.title)})</h2>
          <p class="subline">Isi empat kandidat temuan lalu pilih 1 sampai 3 temuan yang akan diterbitkan ke Laporan Resmi Direksi.</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <span class="badge ${p>=1&&p<=3?"is-ok":"is-warn"}">${p} dari 4 dipilih</span>
          ${o?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${w?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${w?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${b.map((E,N)=>`
          <div class="cur-card ${E.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${N}" ${E.selected?"checked":""} ${o?"":"disabled"}>
                <span>Kandidat ${N+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${N+1}" data-cand-prio="${N}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${o?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(P=>`<option value="${P}" ${E.priority===P?"selected":""}>${P}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${N}">Topik</label>
              <input id="cand-topic-${N}" type="text" maxlength="60" data-cand-field="${N}:topic" value="${l(E.topic)}" placeholder="Judul singkat temuan" ${o?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${N}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${N}" maxlength="260" data-cand-field="${N}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${o?"":"disabled"}>${l(E.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${N}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${N}" maxlength="240" data-cand-field="${N}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${o?"":"disabled"}>${l(E.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${N}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${N}" type="text" maxlength="60" data-cand-field="${N}:pic_target" value="${l(E.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${o?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${N}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${N}" data-cand-ev="${N}" ${o?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${C.map(P=>`<option value="${l(P.key)}" ${E.evidence===P.key?"selected":""}>${l(P.label)}</option>`).join("")}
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
      ${We(k,a)}
    </aside>
  `,h.querySelectorAll("[data-cmp]").forEach(E=>{E.addEventListener("click",()=>t.onSelectComparator(E.dataset.cmp))});const M=h.querySelector('[data-cmp][aria-pressed="true"]');M&&typeof M.scrollIntoView=="function"&&M.scrollIntoView({inline:"nearest",block:"nearest"}),h.querySelectorAll("[data-select-row]").forEach(E=>{E.addEventListener("click",()=>{const N=E.dataset.selectRow;N&&t.onSelectRow(N)})});const I=h.querySelector("#analyst-drawer");I&&Xe(I,k,a,t),(O=h.querySelector("#analyst-drawer-backdrop"))==null||O.addEventListener("click",()=>t.onCloseAnalystDrawer()),(J=h.querySelector("#inp-general-notes"))==null||J.addEventListener("input",E=>{t.onUpdateGeneralNotes(E.target.value)}),(B=h.querySelector("#btn-analyze-section"))==null||B.addEventListener("click",()=>{t.onAnalyzeFindings(k.key)}),(U=h.querySelector("#btn-analyze-all"))==null||U.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),h.querySelectorAll("[data-cand-sel]").forEach(E=>{E.addEventListener("change",()=>{t.onUpdateCandidate(k.key,Number(E.dataset.candSel??0),{selected:E.checked})})}),h.querySelectorAll("[data-cand-prio]").forEach(E=>{E.addEventListener("change",()=>{t.onUpdateCandidate(k.key,Number(E.dataset.candPrio??0),{priority:E.value})})}),h.querySelectorAll("[data-cand-ev]").forEach(E=>{E.addEventListener("change",()=>{t.onUpdateCandidate(k.key,Number(E.dataset.candEv??0),{evidence:E.value})})}),h.querySelectorAll("[data-cand-field]").forEach(E=>{E.addEventListener("input",()=>{const[N,P]=(E.dataset.candField??"").split(":");t.onUpdateCandidate(k.key,Number(N),{[P]:E.value})})})}function Ga(e){return encodeURIComponent(JSON.stringify(e))}function Ft(e){if(!e)return null;try{return JSON.parse(decodeURIComponent(e))}catch{return null}}function It(e){const a=e.badge?`<span class="vf-tip-badge ${e.badgeTone?`is-${e.badgeTone}`:""}">${l(e.badge)}</span>`:"",t=e.rows.map(n=>{const i=n.dot?`<span class="vf-tip-dot" style="background:${l(n.dot)};"></span>`:"",o=n.tone==="pos"?"is-pos":n.tone==="neg"?"is-neg":"";return`
        <div class="vf-tip-row">
          <span class="vf-tip-lbl">${i}${l(n.label)}</span>
          <strong class="vf-tip-val ${o}">${l(n.value)}</strong>
        </div>
      `}).join("");return`
    <div class="vf-tip-head">
      <span class="vf-tip-title">${l(e.title)}</span>
      ${a}
    </div>
    <div class="vf-tip-rows">${t}</div>
  `}let ba=null,Te=!1;function jt(){Te||(Te=!0,document.addEventListener("pointerdown",e=>{const a=e.target;(!a||!a.closest(".chart-stage"))&&(ba==null||ba())}),document.addEventListener("keydown",e=>{e.key==="Escape"&&(ba==null||ba())}))}function xe(e){jt(),e.querySelectorAll(".chart-stage").forEach(a=>{if(a.closest("#print-report"))return;const t=a.querySelector("svg.chart-svg");if(!t)return;let n=a.querySelector(".vf-chart-tooltip");n||(n=document.createElement("div"),n.className="vf-chart-tooltip",n.setAttribute("role","tooltip"),n.setAttribute("aria-hidden","true"),a.appendChild(n));const i=t.querySelector(".vf-crosshair"),o=Array.from(t.querySelectorAll(".vf-chart-col"));if(o.length===0)return;let r=null;const c=()=>{t.classList.remove("has-hover"),o.forEach($=>$.classList.remove("is-hovered")),i&&i.classList.remove("is-visible"),n.classList.remove("is-visible"),n.setAttribute("aria-hidden","true"),r=null,ba===c&&(ba=null)},d=($,S)=>{const v=a.getBoundingClientRect(),u=$.getBoundingClientRect(),h=n.offsetWidth||220,k=n.offsetHeight||110,T=8,x=u.left+u.width/2-v.left,f=x>v.width*.56?x-h-14:x+14,y=Math.max(T,Math.min(v.width-h-T,f)),b=S!==void 0?S-v.top-k*.55:u.top-v.top+6,p=Math.max(T,Math.min(Math.max(T,v.height-k-T),b));n.style.left=`${Math.round(y)}px`,n.style.top=`${Math.round(p)}px`},m=($,S)=>{const v=Ft($.dataset.vfTip);if(v){if(ba&&ba!==c&&ba(),ba=c,r!==$){r=$,t.classList.add("has-hover"),o.forEach(h=>h.classList.toggle("is-hovered",h===$));const u=$.dataset.cx;i&&u&&(i.setAttribute("x1",u),i.setAttribute("x2",u),i.classList.add("is-visible")),n.innerHTML=It(v),n.classList.add("is-visible"),n.setAttribute("aria-hidden","false")}d($,S)}};o.forEach($=>{$.addEventListener("pointerenter",S=>{m($,S.pointerType==="mouse"?S.clientY:void 0)}),$.addEventListener("pointermove",S=>{S.pointerType==="mouse"&&m($,S.clientY)}),$.addEventListener("focusin",()=>{m($)}),$.addEventListener("click",()=>{m($)})}),t.addEventListener("pointerleave",$=>{$.pointerType==="mouse"&&c()}),a.addEventListener("focusout",$=>{const S=$.relatedTarget;(!S||!a.contains(S))&&c()})})}function Ot(e){const a=A(e.floor14dIdr)??0,t=e.mode==="daily"?e.daily.slice(-21).map(b=>({shortLabel:b.date.slice(5),fullLabel:da(b.date),balance:A(b.closing_balance)??0,inflow:A(b.cash_in)??0,outflow:A(b.cash_out)??0,net:A(b.net_cash)??0})):e.weekly.slice(-16).map(b=>({shortLabel:b.week_end_date.slice(5),fullLabel:`${da(b.week_start_date)} s.d. ${da(b.week_end_date)}`,balance:A(b.closing_balance)??0,inflow:A(b.cash_in)??0,outflow:A(b.cash_out)??0,net:A(b.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),i=Math.max(a*1.15,...t.map(b=>b.balance),1)*1.08,o=780,r=215,c=68,d=20,m=18,$=34,S=o-c-d,v=r-m-$,u=S/t.length,h=Math.max(10,Math.min(34,Math.floor(u*.6))),k=m+v-a/i*v;let T=`<svg class="chart-svg" viewBox="0 0 ${o} ${r}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;T+=`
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
  `;for(const b of[0,.5,1]){const p=m+v-b*v,C=Math.round(i*b/1e6);T+=`<line x1="${c}" y1="${p.toFixed(1)}" x2="${o-d}" y2="${p.toFixed(1)}" stroke="#E4E8F2"/>`,T+=`<text x="${c-8}" y="${(p+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#5B5876">${C} jt</text>`}T+=`<line class="vf-crosshair" x1="${c}" y1="${m}" x2="${c}" y2="${m+v}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,t.forEach((b,p)=>{const C=c+(p+.5)*u,w=c+p*u,M=Math.max(3,Math.max(0,b.balance)/i*v),I=m+v-M,g=p===n,R=b.balance<a,D=g?"url(#vf-cf-bar-sel)":R?"url(#vf-cf-bar-warn)":"url(#vf-cf-bar-std)",K=b.balance-a,q=Ga({title:b.fullLabel,badge:R?"Di Bawah Batas":"Aman",badgeTone:R?"warn":"ok",rows:[{label:"Kas Masuk",value:j(b.inflow),dot:"#0F6B43"},{label:"Kas Keluar",value:j(b.outflow),dot:"#B42318"},{label:"Saldo Akhir",value:j(b.balance),dot:"#5266EB"},{label:"Selisih Batas Aman",value:j(K,!0),tone:K>=0?"pos":"neg"}]});T+=`<g class="vf-chart-col" data-cf-idx="${p}" data-chart-slot="${p}" data-cx="${C.toFixed(1)}" data-vf-tip="${q}" tabindex="0">`,T+=`<rect class="vf-hit-zone" x="${w.toFixed(1)}" y="${m}" width="${u.toFixed(1)}" height="${v}" fill="transparent"/>`,T+=`<rect class="vf-chart-bar" x="${(C-h/2).toFixed(1)}" y="${I.toFixed(1)}" width="${h}" height="${M.toFixed(1)}" rx="3.5" fill="${D}"/>`,(t.length<=14||p%2===0||p===t.length-1)&&(T+=`<text x="${C.toFixed(1)}" y="${r-10}" text-anchor="middle" font-size="10.5" font-weight="${g?"700":"500"}" fill="#1C1B29">${l(b.shortLabel)}</text>`),T+="</g>"}),a>0&&(T+=`<line x1="${c}" y1="${k.toFixed(1)}" x2="${o-d}" y2="${k.toFixed(1)}" stroke="#B42318" stroke-width="1.8" stroke-dasharray="5 4" pointer-events="none"/>`,T+=`<text x="${o-d}" y="${Math.max(14,k-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),T+="</svg>";const x=t[n],_=x.balance-a,f=na(_,!0),y=t.slice(-8).map(b=>`<tr><td>${l(b.fullLabel)}</td><td class="num">${j(b.inflow)}</td><td class="num">${j(b.outflow)}</td><td class="num">${j(b.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap"><div class="chart-stage">${T}</div></div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(x.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${j(x.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${j(x.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${j(x.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${f}">${j(_,!0)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${y}</tbody>
        </table>
      </div>
    </details>
  `}function ne(e,a=0,t=!1){var J;const n=e.map((B,U)=>{const E=A(B.value),N=B.kind??(U===0||U===e.length-1?"total":"delta");return{key:B.key,label:B.label,val:E,kind:N}});if(n.map(B=>B.val).filter(B=>B!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let o=0;const r=n.map((B,U)=>{if(B.val===null)return{...B,idx:U,start:null,end:null};if(B.kind==="total")return o=B.val,{...B,idx:U,start:0,end:B.val};const E=o,N=o+B.val;return o=N,{...B,idx:U,start:E,end:N}}),c=[0];r.forEach(B=>{B.start!==null&&c.push(B.start),B.end!==null&&c.push(B.end)});const d=Math.max(...c),m=Math.min(...c),$=Math.max(d-m,1),S=t?.22:.16,v=d+$*S,u=m<0?m-$*S:0,h=Math.max(v-u,1),k=560,T=t?248:236,x=t?64:56,_=16,f=t?28:22,y=t?48:42,b=k-x-_,p=T-f-y,C=b/r.length,w=Math.min(54,Math.max(24,C*.56)),M=B=>f+(v-B)/h*p,I=M(0),g=t?"12.5":"10",R=t?"14.5":"10",D=t?"12.5":"10",K=Math.min(Math.max(0,a),r.length-1),q=((J=r[0])==null?void 0:J.val)??null;let H=`<svg class="chart-svg" viewBox="0 0 ${k} ${T}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const X=u<0?[v*.85,0,u*.85]:[v*.85,v*.425,0];for(const B of X){const U=M(B),E=Math.abs(B)<.001;H+=`<line x1="${x}" y1="${U.toFixed(1)}" x2="${k-_}" y2="${U.toFixed(1)}" stroke="${E?"#64748B":"#E2E8F0"}" stroke-width="${E?"1.4":"1"}" ${E?'stroke-dasharray="4 3"':""}/>`,H+=`<text x="${x-8}" y="${(U+4).toFixed(1)}" text-anchor="end" font-size="${g}" fill="#475569">${E?"0":`${Math.round(B/1e6)} jt`}</text>`}for(let B=0;B<r.length-1;B++){const U=r[B],E=r[B+1];if(U.end===null||E.start===null)continue;const N=x+(B+.5)*C+w/2,P=x+(B+1.5)*C-w/2,L=M(U.end);H+=`<line class="wf-connector" x1="${N.toFixed(1)}" y1="${L.toFixed(1)}" x2="${P.toFixed(1)}" y2="${L.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}t||(H+=`<line class="vf-crosshair" x1="${x}" y1="${f}" x2="${x}" y2="${f+p}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),r.forEach((B,U)=>{const E=x+(U+.5)*C,N=x+U*C,P=E-w/2,L=U===K;if(t)H+=`<g class="wf-bar" data-wf-idx="${U}" style="cursor:pointer;">`;else{const ca=B.val!==null&&q!==null&&Math.abs(q)>.01?Math.abs(B.val)/Math.abs(q)*100:null,ua=Ga({title:B.label,badge:B.kind==="total"?"Total":"Dampak",badgeTone:B.kind==="total"?"accent":B.val!==null&&B.val<0?"danger":"ok",rows:[{label:"Nilai",value:j(B.val,B.kind==="delta"),tone:B.kind==="delta"&&B.val!==null?B.val>=0?"pos":"neg":"neutral"},{label:"Porsi Penjualan",value:Ea(ca)},{label:"Posisi Berjalan",value:j(B.end),dot:"#9CB4E8"}]});H+=`<g class="wf-bar vf-chart-col" data-wf-idx="${U}" data-chart-slot="${U}" data-cx="${E.toFixed(1)}" data-vf-tip="${ua}" tabindex="0">`,H+=`<rect class="vf-hit-zone" x="${N.toFixed(1)}" y="${f}" width="${C.toFixed(1)}" height="${p}" fill="transparent"/>`}if(B.val===null||B.start===null||B.end===null)H+=`<text x="${E.toFixed(1)}" y="${(I-10).toFixed(1)}" text-anchor="middle" font-size="${D}" font-style="italic" fill="#475569">n.a.</text>`;else{const ca=M(Math.max(B.start,B.end)),ua=M(Math.min(B.start,B.end)),fa=B.kind==="delta"&&Math.abs(B.val)<.5,ha=fa?3:Math.max(4,ua-ca),ma=fa?ca-1.5:ca;let ga=t?"#1E3A5F":"#141D2E";B.kind==="total"?ga=U===0?t?"#1E3A5F":"#141D2E":B.val>=0?"#0F6B43":"#B42318":fa?ga="#64748B":ga=B.val<0?"#B42318":"#0F6B43";const Da=!t&&L;H+=`<rect class="${t?"":"vf-chart-bar"}" x="${P.toFixed(1)}" y="${ma.toFixed(1)}" width="${w.toFixed(1)}" height="${ha.toFixed(1)}" rx="${t?"2.5":"3.5"}" fill="${ga}" stroke="${Da?"#5266EB":"none"}" stroke-width="${Da?"2.2":"0"}"/>`;const wa=Math.round(B.val/1e6),Ua=B.kind==="delta"&&wa>0?`+${wa} jt`:`${wa} jt`,Va=B.val>=0||B.kind==="delta"?Math.max(t?17:13,ma-(t?7:6)):Math.min(f+p+(t?16:12),ma+ha+(t?15:12));H+=`<text class="${t?"wf-print-val":""}" x="${E.toFixed(1)}" y="${Va.toFixed(1)}" text-anchor="middle" font-size="${R}" font-weight="${t||L?"700":"600"}" fill="#0F172A">${l(Ua)}</text>`}const V=B.label.split(" "),W=!t&&L?"700":t?"500":"400";V.length>1&&B.label.length>10?(H+=`<text x="${E.toFixed(1)}" y="${T-(t?24:20)}" text-anchor="middle" font-size="${D}" font-weight="${W}" fill="#334155">${l(V[0])}</text>`,H+=`<text x="${E.toFixed(1)}" y="${T-8}" text-anchor="middle" font-size="${D}" font-weight="${W}" fill="#334155">${l(V.slice(1).join(" "))}</text>`):H+=`<text x="${E.toFixed(1)}" y="${T-(t?14:12)}" text-anchor="middle" font-size="${D}" font-weight="${W}" fill="#334155">${l(B.label)}</text>`,H+="</g>"}),H+="</svg>";const G=r[K],O=G.val!==null&&q!==null&&Math.abs(q)>.01?Math.abs(G.val)/Math.abs(q)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:${t?"#1E3A5F":"#141D2E"};"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${t?H:`<div class="chart-stage">${H}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(G.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${l(j(G.val,G.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${l(Ea(O))}</strong></span>
      <span>Posisi berjalan: <strong>${l(j(G.end))}</strong></span>
    </div>
  `}function Aa(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const i=t==="pnl"?e.rev_jt:e.cfo_jt,o=t==="pnl"?e.ni_jt:e.conv_pct,r=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",c=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",d=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",m=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",$=Math.min(Math.max(0,a),e.labels.length-1),S=[...i,...t==="pnl"?o:[]].filter(K=>K!==null&&Number.isFinite(K)),v=Math.max(...S.map(K=>Math.abs(K)),1)*(n?1.28:1.15),u=n?540:480,h=n?225:215,k=n?18:44,T=16,x=n?30:22,_=n?30:34,f=u-k-T,y=h-x-_,b=f/e.labels.length,p=n?24:12,C=n?8:4;let w=`<svg class="chart-svg" viewBox="0 0 ${u} ${h}" role="img" aria-label="Grafik tren ${l(e.title_suffix)}">`;n||(w+=`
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
    `),w+=`<line x1="${k}" y1="${x+y}" x2="${u-T}" y2="${x+y}" stroke="#B6C5D8"/>`,n||(w+=`<line class="vf-crosshair" x1="${k}" y1="${x}" x2="${k}" y2="${x+y}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.labels.forEach((K,q)=>{const H=k+(q+.5)*b,X=k+q*b,G=i[q]??null,O=o[q]??null,J=q===$,B=H-p-C/2,U=H+C/2;if(n)w+=`<g data-trend-idx="${q}" style="cursor:pointer;">`;else{const E=G===null?"n.a.":`${G.toFixed(1).replace(".",",")} jt`,N=O===null?"n.a.":t==="pnl"?`${O.toFixed(1).replace(".",",")} jt`:Ea(O),P=Ga({title:K,badge:e.title_suffix,badgeTone:"accent",rows:[{label:r,value:E,dot:"#5266EB"},{label:c,value:N,dot:"#9CB4E8"}]});w+=`<g class="vf-chart-col" data-trend-idx="${q}" data-chart-slot="${q}" data-cx="${H.toFixed(1)}" data-vf-tip="${P}" tabindex="0">`,w+=`<rect class="vf-hit-zone" x="${X.toFixed(1)}" y="${x}" width="${b.toFixed(1)}" height="${y}" fill="transparent"/>`}if(G===null&&O===null)w+=`<text x="${H.toFixed(1)}" y="${(x+y/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(G!==null){const E=Math.abs(G)<.001?2:Math.max(4,Math.abs(G)/v*y),N=x+y-E,P=n?"#1E3A5F":J?`url(#vf-tr-pri-sel-${t})`:`url(#vf-tr-pri-std-${t})`;if(w+=`<rect class="${n?"":"vf-chart-bar"}" x="${B.toFixed(1)}" y="${N.toFixed(1)}" width="${p}" height="${E.toFixed(1)}" rx="${n?"2":"3"}" fill="${P}"/>`,n){const L=Math.max(17,N-6);w+=`<text class="trend-print-val" x="${(B+p/2).toFixed(1)}" y="${L.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(G)}</text>`}}if(O!==null){const E=t==="pnl"?Math.abs(O)/v:Math.min(1,Math.abs(O)/100),N=Math.abs(O)<.001?2:Math.max(4,E*y),P=x+y-N,L=n?"#2563EB":J?"#141D2E":"#9CB4E8";if(w+=`<rect class="${n?"":"vf-chart-bar"}" x="${U.toFixed(1)}" y="${P.toFixed(1)}" width="${p}" height="${N.toFixed(1)}" rx="${n?"2":"3"}" fill="${L}"/>`,n){const V=Math.max(17,P-6),W=t==="pnl"?`${Math.round(O)}`:`${Math.round(O)}%`;w+=`<text class="trend-print-val" x="${(U+p/2).toFixed(1)}" y="${V.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${W}</text>`}}}w+=`<text x="${H.toFixed(1)}" y="${h-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&J?"700":"500"}" fill="#0F172A">${l(K)}</text>`,w+="</g>"}),w+="</svg>";const M=i[$],I=o[$],g=M==null?'<span class="val-na">n.a.</span>':`<strong>${M.toFixed(1).replace(".",",")} jt</strong>`,R=I==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${I.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${Ea(I)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${l(d)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${l(m)}</span>
      </div>`:""}
    <div class="chart-wrap">${n?w:`<div class="chart-stage">${w}</div>`}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(e.labels[$])}</strong></span>
      <span>${l(r)}: ${g}</span>
      <span>${l(c)}: ${R}</span>
    </div>
  `}function Ze(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const i=a.map(p=>A(p)),o=t.map(p=>A(p)),r=[...i,...o].filter(p=>p!==null);if(!r.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const c=Math.max(...r.map(p=>Math.abs(p)),1)*(n?1.24:1.15),d=640,m=n?228:210,$=n?68:64,S=18,v=n?28:22,u=n?36:34,h=d-$-S,k=m-v-u,T=h/e.length,x=Math.min(48,T*.52),_=n?"12.5":"10.5",f=n?"14.5":"10";let y=`<svg class="chart-svg" viewBox="0 0 ${d} ${m}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;n||(y+=`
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
    `);for(const p of[0,.5,1]){const C=v+k-p*k;y+=`<line x1="${$}" y1="${C.toFixed(1)}" x2="${d-S}" y2="${C.toFixed(1)}" stroke="#D2DCE8"/>`,y+=`<text x="${$-8}" y="${(C+4).toFixed(1)}" text-anchor="end" font-size="${_}" fill="#475569">${Math.round(c*p/1e6)} jt</text>`}n||(y+=`<line class="vf-crosshair" x1="${$}" y1="${v}" x2="${$}" y2="${v+k}" stroke="#5266EB" stroke-width="1.3" stroke-dasharray="4 3"/>`),e.forEach((p,C)=>{const w=$+(C+.5)*T,M=$+C*T,I=i[C],g=o[C],R=I!==null&&g!==null&&I<g;if(!n){const D=I!==null&&g!==null?I-g:null,K=Ga({title:`Proyeksi ${p}`,badge:R?"Di Bawah Batas":"Aman",badgeTone:R?"warn":"ok",rows:[{label:"Saldo Kas Proyeksi",value:j(I),dot:R?"#D97706":"#5266EB"},{label:"Batas Aman 14 Hari",value:j(g),dot:"#B42318"},...D!==null?[{label:"Selisih Batas Aman",value:j(D,!0),tone:D>=0?"pos":"neg"}]:[]]});y+=`<g class="vf-chart-col" data-chart-slot="${C}" data-cx="${w.toFixed(1)}" data-vf-tip="${K}" tabindex="0">`,y+=`<rect class="vf-hit-zone" x="${M.toFixed(1)}" y="${v}" width="${T.toFixed(1)}" height="${k}" fill="transparent"/>`}if(I===null)y+=`<text x="${w.toFixed(1)}" y="${(v+k/2).toFixed(1)}" text-anchor="middle" font-size="${_}" font-style="italic" fill="#475569">n.a.</text>`;else{const D=Math.max(4,Math.max(0,I)/c*k),K=v+k-D,q=n?R?"#D97706":"#1E3A5F":R?"url(#vf-proj-bar-warn)":"url(#vf-proj-bar-ok)";y+=`<rect class="${n?"":"vf-chart-bar"}" x="${(w-x/2).toFixed(1)}" y="${K.toFixed(1)}" width="${x.toFixed(1)}" height="${D.toFixed(1)}" rx="${n?"2":"4"}" fill="${q}"/>`;const H=Math.max(n?17:12,K-(n?7:5));y+=`<text class="${n?"proj-print-val":""}" x="${w.toFixed(1)}" y="${H.toFixed(1)}" text-anchor="middle" font-size="${f}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(I/1e6)} jt</text>`}y+=`<text x="${w.toFixed(1)}" y="${m-10}" text-anchor="middle" font-size="${_}" fill="#475569">${l(p)}</text>`,n||(y+="</g>")});const b=o.find(p=>p!==null&&p>0);if(b){const p=v+k-b/c*k;y+=`<line x1="${$}" y1="${p.toFixed(1)}" x2="${d-S}" y2="${p.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/>`}return y+="</svg>",`<div class="chart-wrap">${n?y:`<div class="chart-stage">${y}</div>`}</div>`}function Ce(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),i=new Date(Date.UTC(2026,0,1)),o=new Date(Date.UTC(2026,11,31)),r=n<i?i:n>o?o:n,c=r.getUTCFullYear(),d=String(r.getUTCMonth()+1).padStart(2,"0"),m=String(r.getUTCDate()).padStart(2,"0");return`${c}-${d}-${m}`}function Qe(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function at(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=Qe(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${l(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${l(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${l(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${l(j(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${l(da(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${l(da(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${l(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${l(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${l(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${l(da(e.paid_date))}</p>`:""}
  `}function he(e){var r;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const i=((r=e.monPayables)==null?void 0:r.invoices)??[],o=i.find(c=>c.invoice_id===e.monSelectedInvoiceId)??i[0]??null;return n.innerHTML=at(o),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(c=>{const d=c.closest("tr");if(d){const m=e.monDrawerOpen&&c.dataset.invId===(o==null?void 0:o.invoice_id);d.classList.toggle("is-selected",m)}}),!0}function Kt(e,a,t){var ua,fa,ha,ma,ga,Da,wa,Ua,re,Va;if(a.monLoading&&!a.monOverview){e.innerHTML='<div class="state-box" role="status"><p>Memuat data kas likuid dan daftar tagihan pemasok...</p></div>';return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(ua=e.querySelector("#btn-mon-retry"))==null||ua.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,i=a.monPayables;if(!n||!i){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(fa=e.querySelector("#btn-mon-reload"))==null||fa.addEventListener("click",()=>void t.onReload());return}const o=n.summary,r=i.summary,c=Pe(o.cash_band),d=A(o.liquid_cash_idr),m=A(o.cash_floor_14d_idr),$=A(o.buffer_above_floor_idr),S=A(o.peak_daily_burn_idr),v=A(o.period_cash_in_idr),u=A(o.period_cash_out_idr),h=A(o.period_net_cash_idr),k=A(r.total_open_idr),T=A(r.overdue_idr),x=A(r.due_7d_idr),_=A(r.paid_idr),f=d!==null&&m!==null&&m>0?(d-m)/m*100:null,y=na(f,!0,!0),b=f===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${y}">${l(Z(f,!0))}</span> ${f>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,p=k!==null&&d!==null&&d>0?k/d*100:null,C=T!==null&&k!==null?k>0?T/k*100:0:null,w=x!==null&&k!==null?k>0?x/k*100:0:null,M=m!==null&&d!==null&&d>0?m/d*100:null,I=v!==null&&u!==null&&u>0?v/u*100:null,g=u!==null&&v!==null&&v>0?u/v*100:null,R=h!==null&&v!==null&&v>0?h/v*100:null,D=S!==null&&m!==null&&m>0?S/m*100:null,K=(k??0)+(_??0),q=_!==null?K>0?_/K*100:0:null,H=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],X=[{key:"liquid_cash",title:`Total Kas Likuid (per ${da(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${c.text} (${ge(o.runway_days)})`,badgeClass:c.badgeClass,valueText:j(o.liquid_cash_idr),footHtml:b},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${r.total_open_count} faktur`,valueText:j(r.total_open_idr),footHtml:`${l(Z(p))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${r.overdue_count} faktur`,badgeClass:r.overdue_count>0?"is-danger":"is-ok",valueText:j(r.overdue_idr),footHtml:`${l(Z(C))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${r.due_7d_count} faktur`,badgeClass:r.due_7d_count>0?"is-warn":"",valueText:j(r.due_7d_idr),footHtml:`${l(Z(w))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:j(o.cash_floor_14d_idr),footHtml:`${l(Z(M))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:($??0)>=0?"Aman":"Defisit",badgeClass:($??0)>=0?"is-ok":"is-danger",valueText:j(o.buffer_above_floor_idr),footHtml:b},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:j(o.period_cash_in_idr),footHtml:`${l(Z(I))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:j(o.period_cash_out_idr),footHtml:`${l(Z(g))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(h??0)>=0?"Surplus":"Defisit",badgeClass:(h??0)>=0?"is-ok":"is-warn",valueText:j(o.period_net_cash_idr),footHtml:`${l(Z(R))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:j(o.peak_daily_burn_idr),footHtml:`${l(Z(D))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${r.paid_count} faktur`,badgeClass:"is-ok",valueText:j(r.paid_idr),footHtml:`${l(Z(q))} dari total tagihan`}],G=_e(a.kpiSlots,"monitoring",X,H,4),O=Ue("monitoring",X,G),J=n.units.length>1?`<div class="unit-pulse-strip" aria-label="Ringkasan likuiditas per unit bisnis">${n.units.map(z=>{const ra=Pe(z.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${l(z.entity_name)}</span>
                  <span class="badge ${ra.badgeClass}">${l(ra.text)} (${l(ge(z.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${l(j(z.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${l(j(z.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",B=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",E=[{id:"7d",label:"7 Hari",start:Ce(B,-6),end:B},{id:"30d",label:"30 Hari",start:Ce(B,-29),end:B},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(z=>{const ra=a.monStartDate===z.start&&a.monEndDate===z.end;return`<button type="button" class="seg-btn" data-date-preset="${z.id}" data-start="${z.start}" data-end="${z.end}" aria-pressed="${ra}">${l(z.label)}</button>`}).join(""),N=a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",P=a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",L=Ot({mode:a.monChartMode,weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:o.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),V=i.invoices,W=V.find(z=>z.invoice_id===a.monSelectedInvoiceId)??V[0]??null,ca=V.length===0?`<div class="state-box">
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
              ${V.map(z=>{const ra=Qe(z.aging_bucket,z.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(W==null?void 0:W.invoice_id)===z.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${l(z.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${l(z.supplier_name)}</span>
                            <span class="row-sub">${l(z.invoice_id)} | ${l(z.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${l(z.entity_name)}</td>
                      <td style="white-space:nowrap;">${l(da(z.due_date))}</td>
                      <td><span class="badge ${ra.cls}">${l(ra.label)}</span></td>
                      <td class="num">${l(j(z.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${J}

    ${O}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(N)}</h2>
          <p class="subline">${l(P)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${a.monChartMode==="weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${a.monChartMode==="daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${E}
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
      ${L}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Tagihan Belum Dibayar dan Riwayat Pemasok</h2>
          <p class="subline">Pilih nama pemasok untuk melihat rincian faktur dan jadwal jatuh tempo.</p>
        </div>
        <span class="badge">${V.length} faktur ditampilkan</span>
      </div>
      <form class="filter-bar" id="form-payables-filter">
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
      ${ca}
    </article>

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
        ${at(W)}
      </div>
    </aside>
  `,Ve({root:e,scopeKey:"monitoring",catalog:X,defaultKeys:H,activeKeys:G,onChangeSlots:t.onChangeKpiSlots}),(ha=e.querySelector("#btn-mon-retry-inline"))==null||ha.addEventListener("click",()=>void t.onReload()),(ma=e.querySelector("#btn-cf-weekly"))==null||ma.addEventListener("click",()=>t.onChartModeChange("weekly")),(ga=e.querySelector("#btn-cf-daily"))==null||ga.addEventListener("click",()=>t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(z=>{z.addEventListener("click",()=>{t.onSelectChartIdx(Number(z.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(z=>{z.addEventListener("click",()=>{const ra=z.dataset.start||"2026-01-01",$a=z.dataset.end||"2026-12-31";t.onDateRangeChange(ra,$a)})}),(Da=e.querySelector("#form-date-range"))==null||Da.addEventListener("submit",z=>{var Ba,La;z.preventDefault();const ra=((Ba=e.querySelector("#mon-start"))==null?void 0:Ba.value)||"2026-01-01",$a=((La=e.querySelector("#mon-end"))==null?void 0:La.value)||"2026-12-31";if(ra>$a){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(ra,$a)}),(wa=e.querySelector("#form-payables-filter"))==null||wa.addEventListener("submit",z=>{var Ba,La;z.preventDefault();const ra=((Ba=e.querySelector("#flt-pay-status"))==null?void 0:Ba.value)??"all",$a=((La=e.querySelector("#flt-pay-search"))==null?void 0:La.value.trim())??"";t.onFilterPayables(ra,$a)}),(Ua=e.querySelector("#btn-reset-payables"))==null||Ua.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(z=>{z.addEventListener("click",()=>{const ra=z.dataset.invId;ra&&t.onSelectInvoice(ra)})}),(re=e.querySelector("#btn-close-mon-drawer"))==null||re.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(Va=e.querySelector("#mon-drawer-backdrop"))==null||Va.addEventListener("click",()=>t.onCloseInvoiceDrawer()),xe(e)}const et=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],qt=[2025,2026,2027,2028],Ae='<svg width="11" height="11" viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.6" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',Nt='<svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 6l4 4 4-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',ye={base:"Dasar",upside:"Optimis",downside:"Konservatif"},Ht=[{key:"driver_based",label:"Driver-Based Budgeting",score:94,recommended:!0,summary:"Membentuk anggaran 12 bulan langsung dari 4 Pendorong Berskor dan pola musiman usaha."},{key:"incremental",label:"Incremental Budgeting",score:86,recommended:!1,summary:"Mengambil realisasi aktual tahun referensi per bulan lalu menambahkan persentase pertumbuhan dan inflasi."},{key:"zero_based",label:"Zero-Based Budgeting (ZBB)",score:84,recommended:!1,summary:"Memulai seluruh beban operasional dari Rp 0 dengan 4 paket pos biaya terjustifikasi."},{key:"flexible",label:"Flexible Budgeting",score:81,recommended:!1,summary:"Memisahkan biaya tetap bulanan dan biaya variabel (%) yang otomatis menyesuaikan volume penjualan."}],Gt=[{key:"driver_based",label:"Driver-Based Rolling Forecast",score:95,recommended:!0,summary:"Mengunci bulan aktual dan memproyeksikan sisa periode mengikuti 4 Pendorong Berskor."},{key:"holt_winters",label:"Holt-Winters Musiman",score:87,recommended:!1,summary:"Memproyeksikan tren dan lonjakan musiman otomatis dari pola histori aktual."},{key:"hybrid",label:"Hibrida (50% Pendorong + 50% Tren)",score:85,recommended:!1,summary:"Menyeimbangkan proyeksi 4 Pendorong dengan kecenderungan tren aktual historis."},{key:"linear_trend",label:"Regresi Tren Linear",score:82,recommended:!1,summary:"Memproyeksikan garis pertumbuhan lurus berdasarkan kecenderungan realisasi historis."},{key:"moving_average_3m",label:"Rata-Rata Bergerak 3 Bulan",score:79,recommended:!1,summary:"Menggunakan rata-rata 3 bulan aktual terakhir untuk meredam gejolak musiman sesaat."}];function Ut(e){var t;const a=(t=e.planData)==null?void 0:t.available_methods;return a&&a.length>0?a:e.planMode==="budget"?Ht:Gt}const Vt={dummy_seeded:{title:"Data Simulasi 2026",desc:"Basis data aktual bawaan untuk uji perencanaan lintas unit bisnis."},spreadsheet_upload:{title:"Unggah CSV / Excel",desc:"Impor neraca saldo Accurate atau Mekari Jurnal dengan pemetaan COA ke GRP-*."},accurate_online:{title:"Accurate Online",desc:"Penarikan data aktual melalui konektor API OAuth Accurate Online."},mekari_jurnal:{title:"Mekari Jurnal",desc:"Penarikan data aktual melalui konektor API OAuth Mekari Jurnal."}};function ia(e){const a=A(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function ke(e){const a=A(e);return a===null?"0":String(Math.round(a/1e6))}function zt(e){return e==="aman"?{label:"Aman",cls:"is-ok"}:e==="waspada"?{label:"Waspada",cls:"is-warn"}:{label:"Di Bawah Batas",cls:"is-danger"}}function _a(e,a){return ye[e]?ye[e]:a||e}function tt(e,a,t){var k,T,x,_,f,y,b,p,C,w,M,I,g,R,D,K,q,H,X,G,O,J,B,U,E,N,P,L;const n=e.scored_drivers??t,i=new Map((n??[]).map(V=>[V.key,V])),o=(V,W)=>{const ca=A(V);return ca===null?W:ca},r=a.revenue_growth_pct??((k=i.get("revenue_growth_pct"))==null?void 0:k.value)??a.volume_growth_pct??e.drivers.revenue_growth_pct??e.drivers.volume_growth_pct??"0.00",c=a.variable_cost_ratio??e.drivers.variable_cost_ratio,d=c!=null?(o(c,.4)*100).toFixed(1):"40.0",m=a.cogs_ratio_pct??((T=i.get("cogs_ratio_pct"))==null?void 0:T.value)??e.drivers.cogs_ratio_pct??d,$=a.opex_change_pct??((x=i.get("opex_change_pct"))==null?void 0:x.value)??a.fixed_cost_growth_pct??e.drivers.opex_change_pct??e.drivers.fixed_cost_growth_pct??"2.00",S=o(a.ar_days??e.drivers.ar_days,18),v=o(a.ap_days??e.drivers.ap_days,24),u=String(Math.round(S-v)),h=a.working_capital_days??((_=i.get("working_capital_days"))==null?void 0:_.value)??e.drivers.working_capital_days??u;return[{key:"revenue_growth_pct",label:((f=i.get("revenue_growth_pct"))==null?void 0:f.label)??"Pertumbuhan Pendapatan",unit:"%",value:Number(o(r,0)).toFixed(1),min:((y=i.get("revenue_growth_pct"))==null?void 0:y.min)??-30,max:((b=i.get("revenue_growth_pct"))==null?void 0:b.max)??50,step:((p=i.get("revenue_growth_pct"))==null?void 0:p.step)??.5,impact_score:((C=i.get("revenue_growth_pct"))==null?void 0:C.impact_score)??35,rationale:((w=i.get("revenue_growth_pct"))==null?void 0:w.rationale)??"Menggerakkan proyeksi penjualan secara langsung dari gabungan volume dan harga jual."},{key:"cogs_ratio_pct",label:((M=i.get("cogs_ratio_pct"))==null?void 0:M.label)??"Rasio HPP terhadap Pendapatan",unit:"%",value:Number(o(m,40)).toFixed(1),min:((I=i.get("cogs_ratio_pct"))==null?void 0:I.min)??10,max:((g=i.get("cogs_ratio_pct"))==null?void 0:g.max)??85,step:((R=i.get("cogs_ratio_pct"))==null?void 0:R.step)??.5,impact_score:((D=i.get("cogs_ratio_pct"))==null?void 0:D.impact_score)??25,rationale:((K=i.get("cogs_ratio_pct"))==null?void 0:K.rationale)??"Menentukan laba kotor dan ketahanan margin terhadap kenaikan harga bahan baku."},{key:"opex_change_pct",label:((q=i.get("opex_change_pct"))==null?void 0:q.label)??"Perubahan Beban Operasional",unit:"%",value:Number(o($,2)).toFixed(1),min:((H=i.get("opex_change_pct"))==null?void 0:H.min)??-20,max:((X=i.get("opex_change_pct"))==null?void 0:X.max)??30,step:((G=i.get("opex_change_pct"))==null?void 0:G.step)??.5,impact_score:((O=i.get("opex_change_pct"))==null?void 0:O.impact_score)??20,rationale:((J=i.get("opex_change_pct"))==null?void 0:J.rationale)??"Mengendalikan biaya gaji, sewa, utilitas, dan pemasaran penentu EBITDA dan laba bersih."},{key:"working_capital_days",label:((B=i.get("working_capital_days"))==null?void 0:B.label)??"Siklus Kas Bersih",unit:"hari",value:String(Math.round(o(h,-6))),min:((U=i.get("working_capital_days"))==null?void 0:U.min)??-30,max:((E=i.get("working_capital_days"))==null?void 0:E.max)??60,step:((N=i.get("working_capital_days"))==null?void 0:N.step)??1,impact_score:((P=i.get("working_capital_days"))==null?void 0:P.impact_score)??20,rationale:((L=i.get("working_capital_days"))==null?void 0:L.rationale)??"Selisih hari piutang dan termin utang yang menentukan kecukupan kas terhadap batas aman 14 hari."}]}function Yt(e){if(e.quarters&&e.quarters.length===4)return e.quarters;const a=[];for(let t=0;t<4;t+=1){const n=e.months.slice(t*3,t*3+3),i=u=>n.reduce((h,k)=>h+(A(u(k))??0),0).toFixed(2),o=n.some(u=>A(u.budget_revenue_idr)!==null),r=i(u=>u.revenue_idr),c=i(u=>u.net_income_idr),d=o?i(u=>u.budget_revenue_idr):null,m=o?i(u=>u.budget_net_income_idr):null,$=d!==null?((A(r)??0)-(A(d)??0)).toFixed(2):null,S=m!==null?((A(c)??0)-(A(m)??0)).toFixed(2):null,v=n[n.length-1];a.push({quarter:`Q${t+1}`,label:`Q${t+1}`,period_ids:n.map(u=>u.period_id),is_locked_actual:n.length>0&&n.every(u=>u.is_locked_actual),revenue_idr:r,cogs_idr:i(u=>u.cogs_idr),gross_profit_idr:i(u=>u.gross_profit_idr),opex_idr:i(u=>u.opex_idr),ebitda_idr:i(u=>u.ebitda_idr),tax_idr:i(u=>u.tax_idr),net_income_idr:c,ending_cash_idr:(v==null?void 0:v.ending_cash_idr)??"0.00",budget_revenue_idr:d,budget_net_income_idr:m,variance_revenue_idr:$,variance_net_income_idr:S})}return a}function Jt(e,a){var M,I;if(!e.length)return"";const t=720,n=242,i=58,o=16,r=28,c=34,d=t-i-o,m=n-r-c,$=d/e.length,S=e.map(g=>(A(g.revenue_idr)??0)/1e6),v=e.map(g=>(A(g.ending_cash_idr)??0)/1e6),u=(A((M=e[e.length-1])==null?void 0:M.cash_floor_14d_idr)??0)/1e6,h=Math.max(...S,...v,u,50)*1.18,k=g=>r+m-Math.max(0,g)/h*m,T=r+m,x=a?0:e.filter(g=>g.is_locked_actual).length,_=i+x*$;let f=`<svg class="chart-svg" viewBox="0 0 ${t} ${n}" role="img" aria-label="Grafik lintasan pendapatan dan saldo kas 12 bulan">`;f+=`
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
  `,x>0&&(f+=`<rect x="${i}" y="${r}" width="${(_-i).toFixed(1)}" height="${m}" fill="#F2F4FB" rx="4"/>`,f+=`<text x="${(i+(_-i)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#5B5876">AKTUAL TERKUNCI</text>`),x<e.length&&(f+=`<rect x="${_.toFixed(1)}" y="${r}" width="${(t-o-_).toFixed(1)}" height="${m}" fill="#F8FAFF" rx="4"/>`,f+=`<text x="${(_+(t-o-_)/2).toFixed(1)}" y="16" text-anchor="middle" font-size="10" font-weight="700" fill="#141D2E">${a?"TARGET ANGGARAN 12 BULAN":"PROYEKSI KE DEPAN"}</text>`);for(const g of[0,.5,1]){const R=h*g,D=k(R);f+=`<line x1="${i}" y1="${D.toFixed(1)}" x2="${t-o}" y2="${D.toFixed(1)}" stroke="#E4E8F2"/>`,f+=`<text x="${i-8}" y="${(D+4).toFixed(1)}" text-anchor="end" font-size="10" fill="#5B5876">${Math.round(R)} jt</text>`}x>0&&x<e.length&&(f+=`<line x1="${_.toFixed(1)}" y1="${r}" x2="${_.toFixed(1)}" y2="${T}" stroke="#94A3B8" stroke-dasharray="4 3" stroke-width="1.3"/>`);const y=i+.5*$,b=i+(e.length-.5)*$,p=v.map((g,R)=>`${R===0?"M":"L"}${(i+(R+.5)*$).toFixed(1)} ${k(g).toFixed(1)}`).join(" "),C=`${p} L${b.toFixed(1)} ${T.toFixed(1)} L${y.toFixed(1)} ${T.toFixed(1)} Z`;if(f+=`<path d="${C}" fill="url(#vf-plan-cash-area)" pointer-events="none"/>`,f+=`<line class="vf-crosshair" x1="${y.toFixed(1)}" y1="${r}" x2="${y.toFixed(1)}" y2="${T}" stroke="#5266EB" stroke-width="1.4" stroke-dasharray="4 3"/>`,u>0){const g=k(u);f+=`<line x1="${i}" y1="${g.toFixed(1)}" x2="${t-o}" y2="${g.toFixed(1)}" stroke="#B42318" stroke-width="1.6" stroke-dasharray="5 4" pointer-events="none"/>`}f+=`<path d="${p}" fill="none" stroke="#5266EB" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>`;const w=Math.min(28,$*.54);return e.forEach((g,R)=>{const D=i+(R+.5)*$,K=i+R*$,q=k(S[R]),H=Math.max(3,T-q),X=k(v[R]),G=!a&&g.is_locked_actual,O=et[(g.month_no-1)%12]??g.period_id.slice(5),J=g.period_id.slice(0,4),B=A(g.cash_buffer_idr)??0,U=Ga({title:`${O} ${J}`,badge:G?"Aktual Terkunci":a?"Target Anggaran":"Prakiraan",badgeTone:G?"ok":"accent",rows:[{label:"Pendapatan",value:j(g.revenue_idr),dot:G?"#94A3B8":"#5266EB"},{label:"Laba Bersih",value:j(g.net_income_idr),dot:"#0F6B43"},{label:"Saldo Kas Akhir",value:j(g.ending_cash_idr),dot:"#9CB4E8"},{label:"Selisih Batas Aman",value:j(g.cash_buffer_idr,!0),tone:B>=0?"pos":"neg"}]});f+=`<g class="vf-chart-col" data-chart-slot="${R}" data-cx="${D.toFixed(1)}" data-vf-tip="${U}" tabindex="0">`,f+=`<rect class="vf-hit-zone" x="${K.toFixed(1)}" y="${r}" width="${$.toFixed(1)}" height="${m}" fill="transparent"/>`,f+=`<rect class="vf-chart-bar" x="${(D-w/2).toFixed(1)}" y="${q.toFixed(1)}" width="${w.toFixed(1)}" height="${H.toFixed(1)}" rx="4" fill="url(#${G?"vf-plan-bar-locked":"vf-plan-bar-active"})"/>`,f+=`<circle class="vf-dot-halo" cx="${D.toFixed(1)}" cy="${X.toFixed(1)}" r="8.5" fill="rgba(82, 102, 235, 0.24)" pointer-events="none"/>`,f+=`<circle class="vf-dot-core" cx="${D.toFixed(1)}" cy="${X.toFixed(1)}" r="3.6" fill="#FFFFFF" stroke="#5266EB" stroke-width="2.2"/>`,f+=`<text x="${D.toFixed(1)}" y="${n-10}" text-anchor="middle" font-size="10.5" font-weight="${G?"500":"700"}" fill="#1C1B29">${l(O)}</text>`,f+="</g>"}),f+="</svg>",`
    <div class="wf-legend" aria-label="Legenda grafik lintasan 12 bulan">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#64748B;"></span>Pendapatan Aktual</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#5266EB;"></span>Pendapatan ${a?"Anggaran":"Prakiraan"}</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#141D2E;"></span>Saldo Kas Akhir</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Batas Aman Kas 14 Hari (${l(j(((I=e[e.length-1])==null?void 0:I.cash_floor_14d_idr)??null))})</span>
    </div>
    <div class="chart-wrap"><div class="chart-stage">${f}</div></div>
  `}function Wt(e,a,t){const n=a.summary,i=A(n.annual_revenue_idr),o=A(n.annual_net_income_idr),r=A(n.ending_cash_idr),c=A(n.cash_floor_14d_idr),d=A(n.annual_ebitda_idr),m=A(t.summary.annual_revenue_idr),$=A(t.summary.annual_net_income_idr),S=a.scenario_key==="base",v=!S&&i!==null&&m&&Math.abs(m)>.01?(i-m)/Math.abs(m)*100:null,u=!S&&o!==null&&$&&Math.abs($)>.01?(o-$)/Math.abs($)*100:null,h=r!==null&&c!==null&&c>0?(r-c)/c*100:null,k=d!==null&&i&&Math.abs(i)>.01?d/Math.abs(i)*100:null,T=A(n.budget_revenue_idr)??(a.months.some(w=>A(w.budget_revenue_idr)!==null)?a.months.reduce((w,M)=>w+(A(M.budget_revenue_idr)??0),0):null),x=A(n.fvb_revenue_pct)??(i!==null&&T!==null&&Math.abs(T)>.01?(i-T)/Math.abs(T)*100:null),_=zt(n.cash_status),f=e.planMode==="budget"?`Target Pendapatan FY ${e.planFiscalYear} (${_a(a.scenario_key,a.scenario_name)})`:`Proyeksi Pendapatan FY ${e.planFiscalYear} (${_a(a.scenario_key,a.scenario_name)})`,y=e.planMode==="forecast"&&x!==null?`Prakiraan vs Anggaran (FvB) <span class="${na(x,!0)}">${l(Z(x,!0))}</span>`:!S&&v!==null?`Selisih vs Skenario Dasar <span class="${na(v,!0)}">${l(Z(v,!0))}</span>`:`${n.locked_actual_months} bulan aktual dan ${n.active_forecast_months} bulan ${e.planMode==="budget"?"target anggaran":"proyeksi"}`,b=!S&&u!==null?`Selisih vs Dasar <span class="${na(u,!0)}">${l(Z(u,!0))}</span>`:`Margin bersih ${l(Z(n.net_margin_pct))}`,p=h===null?'Batas aman kas 14 hari: <span class="val-na">n.a.</span>':`<span class="${na(h,!0)}">${l(Z(h,!0))}</span> ${h>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,C=e.planMode==="forecast"?{title:"Prakiraan vs Anggaran (FvB)",badge:x===null?"Belum Ada Anggaran":x>=0?"Di Atas Target":"Di Bawah Target",badgeCls:x===null?"":x>=0?"is-ok":"is-warn",val:x===null?"n.a.":Z(x,!0),valCls:na(x,!0),foot:x===null?"Tetapkan Anggaran Resmi terlebih dahulu":"Perbandingan pendapatan tahunan terhadap anggaran"}:{title:"Target EBITDA Tahunan",badge:"Operasi",badgeCls:"",val:j(n.annual_ebitda_idr),valCls:"",foot:`${l(Z(k))} dari target pendapatan`};return`
    <div class="kpi-split-60-40">
      <div class="kpi-hero-card">
        <div class="kpi-hero-head">
          <span class="kpi-hero-title">${l(f)}</span>
          <span class="kpi-hero-badge is-ok">FY ${e.planFiscalYear}</span>
        </div>
        <div class="kpi-num kpi-hero-num">${l(j(n.annual_revenue_idr))}</div>
        <div class="kpi-foot kpi-hero-foot">${y}</div>
      </div>

      <div class="kpi-compact-stack">
        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Laba Bersih Tahunan</span>
              <span class="badge kpi-compact-badge is-ok">Margin ${l(Z(n.net_margin_pct))}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${b}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(j(n.annual_net_income_idr))}</div>
        </div>

        <div class="kpi-compact-row is-static">
          <div class="kpi-compact-meta">
            <div class="kpi-compact-top">
              <span class="kpi-compact-title">Kas Akhir Des ${e.planFiscalYear}</span>
              <span class="badge kpi-compact-badge ${_.cls}">${l(_.label)}</span>
            </div>
            <div class="kpi-foot kpi-compact-foot">${p}</div>
          </div>
          <div class="kpi-num kpi-compact-val">${l(j(n.ending_cash_idr))}</div>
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
  `}function Xt(e,a,t,n){const i=e.planMode==="budget",o=e.planMode==="forecast"&&e.planCadence==="quarterly",r=t&&!n&&!o,c=!!e.planCollapsedGroups.rev,d=!!e.planCollapsedGroups.cost;if(o){const f=Yt(a),y=A(a.summary.annual_revenue_idr),b=f.some(g=>A(g.budget_revenue_idr)!==null)?f.reduce((g,R)=>g+(A(R.budget_revenue_idr)??0),0):null,p=y!==null&&b!==null&&Math.abs(b)>.01?(y-b)/Math.abs(b)*100:null,C=A(a.summary.annual_net_income_idr),w=f.some(g=>A(g.budget_net_income_idr)!==null)?f.reduce((g,R)=>g+(A(R.budget_net_income_idr)??0),0):null,M=C!==null&&w!==null&&Math.abs(w)>.01?(C-w)/Math.abs(w)*100:null,I=[{label:"Pendapatan Usaha",values:f.map(g=>ia(g.revenue_idr)),total:ia(a.summary.annual_revenue_idr),fvbPct:p,higherBetter:!0,cls:"is-group-row"},{label:"Harga Pokok Penjualan (HPP)",values:f.map(g=>ia(g.cogs_idr)),total:ia(a.summary.annual_cogs_idr),fvbPct:null,higherBetter:!1},{label:"Laba Kotor",values:f.map(g=>ia(g.gross_profit_idr)),total:ia(a.summary.annual_gross_profit_idr),fvbPct:null,cls:"is-group-row"},{label:"Beban Operasional (OpEx)",values:f.map(g=>ia(g.opex_idr)),total:ia(a.summary.annual_opex_idr),fvbPct:null,higherBetter:!1},{label:"EBITDA",values:f.map(g=>ia(g.ebitda_idr)),total:ia(a.summary.annual_ebitda_idr),fvbPct:null},{label:"Estimasi Pajak",values:f.map(g=>ia(g.tax_idr)),total:ia(a.summary.annual_tax_idr),fvbPct:null,higherBetter:!1},{label:"Laba Bersih",values:f.map(g=>ia(g.net_income_idr)),total:ia(a.summary.annual_net_income_idr),fvbPct:M,higherBetter:!0,cls:"is-total"},{label:"Saldo Kas Akhir Kuartal",values:f.map(g=>ia(g.ending_cash_idr)),total:ia(a.summary.ending_cash_idr),fvbPct:null,cls:"is-total"}];return`
      <div class="table-scroll">
        <table class="plan-matrix-table" aria-label="Matriks Prakiraan Triwulanan 4 Kuartal dalam Rp juta">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
              ${f.map(g=>`<th scope="col" class="num ${g.is_locked_actual?"col-locked":"col-edit"}">${g.is_locked_actual?`${Ae} `:""}${l(g.label??g.quarter)} ${e.planFiscalYear}</th>`).join("")}
              <th scope="col" class="num">Total FY ${e.planFiscalYear}</th>
              <th scope="col" class="num">Prakiraan vs Anggaran (FvB)</th>
            </tr>
          </thead>
          <tbody>
            ${I.map(g=>`
              <tr class="${g.cls??""}">
                <th scope="row" class="sticky-col">${l(g.label)}</th>
                ${g.values.map((R,D)=>{var K;return`<td class="num ${(K=f[D])!=null&&K.is_locked_actual?"col-locked":""}">${l(R)}</td>`}).join("")}
                <td class="num" style="font-weight:700;">${l(g.total)}</td>
                <td class="num ${na(g.fvbPct,!0,g.higherBetter??!0)}">${l(Z(g.fvbPct,!0))}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
      <p class="subline" style="margin-top:8px;">Tampilan Triwulanan mengagregasi 12 bulan ke dalam 4 kuartal untuk evaluasi direksi. Beralih ke ritme Bulanan bila ingin menyunting angka per bulan.</p>
    `}const m=a.months,$=!i&&m.some(f=>A(f.budget_revenue_idr)!==null),S=$?m.reduce((f,y)=>f+(A(y.budget_revenue_idr)??0),0):null,v=A(a.summary.annual_revenue_idr),u=v!==null&&S!==null&&Math.abs(S)>.01?(v-S)/Math.abs(S)*100:null,h=$?m.reduce((f,y)=>f+(A(y.budget_net_income_idr)??0),0):null,k=A(a.summary.annual_net_income_idr),T=k!==null&&h!==null&&Math.abs(h)>.01?(k-h)/Math.abs(h)*100:null,x=(f,y,b,p,C,w)=>{const M=m.map(I=>{var q;const g=!i&&I.is_locked_actual,R=(q=e.planDraftOverrides[I.period_id])==null?void 0:q[y],D=R??b(I);return g||!r?`<td class="num ${g?"col-locked":""}">${l(ia(D))}</td>`:`
          <td class="num col-edit">
            <input
              type="number"
              class="plan-cell-inp ${R!=null?"is-modified":""}"
              value="${l(ke(D))}"
              step="1"
              data-plan-period="${l(I.period_id)}"
              data-plan-field="${l(y)}"
              aria-label="${l(`${f} ${I.period_id} (Rp juta)`)}"
            >
          </td>
        `}).join("");return`
      <tr class="${w?"is-child-hidden":""}" data-plan-child="${l(C)}">
        <th scope="row" class="sticky-col" style="padding-left:22px; font-weight:500;">${l(f)}</th>
        ${M}
        <td class="num" style="font-weight:700;">${l(ia(p))}</td>
        ${i?"":'<td class="num val-na">n.a.</td>'}
      </tr>
    `},_=(f,y,b,p,C,w)=>{const M=w?`<button type="button" class="plan-row-toggle" data-plan-group="${l(w)}" aria-expanded="${!e.planCollapsedGroups[w]}">${Nt}<span>${l(f)}</span></button>`:l(f),I=m.map(R=>`<td class="num ${!i&&R.is_locked_actual?"col-locked":""}">${l(ia(y(R)))}</td>`).join(""),g=i?"":`<td class="num ${na(p,!0,!0)}">${l(Z(p,!0))}</td>`;return`
      <tr class="${C}">
        <th scope="row" class="sticky-col">${M}</th>
        ${I}
        <td class="num">${l(ia(b))}</td>
        ${g}
      </tr>
    `};return`
    <div class="table-scroll">
      <table class="plan-matrix-table" aria-label="Matriks Anggaran dan Prakiraan 12 Bulan dalam Rp juta">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Keuangan (Rp juta)</th>
            ${m.map(f=>{const y=!i&&f.is_locked_actual,b=et[(f.month_no-1)%12]??f.period_id.slice(5),p=String(e.planFiscalYear).slice(2);return`<th scope="col" class="num ${y?"col-locked":"col-edit"}">${y?`${Ae} `:""}${l(b)} '${p}</th>`}).join("")}
            <th scope="col" class="num">Total FY '${String(e.planFiscalYear).slice(2)}</th>
            ${i?"":'<th scope="col" class="num">FvB (%)</th>'}
          </tr>
        </thead>
        <tbody>
          ${_("Pendapatan Usaha",f=>f.revenue_idr,a.summary.annual_revenue_idr,u,"is-group-row","rev")}
          ${x("Pendapatan Utama Unit","revenue_idr",f=>f.revenue_idr,a.summary.annual_revenue_idr,"rev",c)}
          ${_("HPP dan Beban Operasional",f=>((A(f.cogs_idr)??0)+(A(f.opex_idr)??0)).toFixed(2),((A(a.summary.annual_cogs_idr)??0)+(A(a.summary.annual_opex_idr)??0)).toFixed(2),null,"is-group-row","cost")}
          ${x("Harga Pokok Penjualan (HPP)","cogs_idr",f=>f.cogs_idr,a.summary.annual_cogs_idr,"cost",d)}
          ${x("Beban Operasional (OpEx)","opex_idr",f=>f.opex_idr,a.summary.annual_opex_idr,"cost",d)}
          ${_("Laba Kotor",f=>f.gross_profit_idr,a.summary.annual_gross_profit_idr,null,"")}
          ${_("EBITDA",f=>f.ebitda_idr,a.summary.annual_ebitda_idr,null,"")}
          ${_("Estimasi Pajak",f=>f.tax_idr,a.summary.annual_tax_idr,null,"")}
          ${_("Laba Bersih",f=>f.net_income_idr,a.summary.annual_net_income_idr,T,"is-total")}
          ${_("Saldo Kas Akhir",f=>f.ending_cash_idr,a.summary.ending_cash_idr,null,"is-total")}
        </tbody>
      </table>
    </div>
  `}function Zt(e,a,t){const n=e.planDraftMethodConfig;if(!n)return"";if(a==="zero_based"){const i=n.zbb_packages??[],o=i.reduce((r,c)=>r+(A(c.monthly_idr)??0),0);return`
      <div class="plan-method-box" id="box-method-zbb">
        <div class="plan-driver-head">
          <strong class="plan-driver-lbl">4 Paket Pos Beban ZBB (Mulai dari Rp 0)</strong>
          <span class="badge is-accent" id="zbb-total-live">${l(j(o.toFixed(2)))}/bln</span>
        </div>
        <p class="subline" style="margin:0 0 8px;">Isi alokasi bulanan (Rp juta) dan alasan pengajuan untuk setiap pos agar total beban operasional terhitung otomatis.</p>
        <div class="plan-zbb-list">
          ${i.map(r=>`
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
                  value="${l(ke(r.monthly_idr))}"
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
            value="${l(ke(n.flexible.fixed_opex_monthly_idr))}"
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
    `:""}function Qt(e,a,t,n){var c;const i=tt(a,e.planDraftDrivers,(c=e.planData)==null?void 0:c.scored_drivers),o=!t||n||e.planSaving;return`
    ${Zt(e,e.planDraftMethod,o)}
    <p class="subline" style="margin-bottom:10px;">Empat indikator pemicu utama berbasis skor dampak (total skor 100) untuk menghitung ulang proyeksi secara proporsional.</p>
    <div class="plan-driver-list">
      ${i.map(d=>`
        <div class="plan-driver-card" data-scored-driver="${l(d.key)}">
          <div class="plan-driver-head">
            <label class="plan-driver-lbl" for="drv-inp-${l(d.key)}">${l(d.label)}</label>
            <span class="badge is-accent">Skor ${d.impact_score}</span>
          </div>
          <div class="plan-driver-controls">
            <input
              type="range"
              class="plan-driver-range"
              min="${d.min??-30}"
              max="${d.max??50}"
              step="${d.step??.5}"
              value="${l(d.value)}"
              data-plan-drv="${l(d.key)}"
              aria-label="${l(d.label)}"
              ${o?"disabled":""}
            >
            <div class="plan-driver-num-wrap">
              <input
                id="drv-inp-${l(d.key)}"
                type="number"
                class="plan-driver-num"
                min="${d.min??-30}"
                max="${d.max??50}"
                step="${d.step??.5}"
                value="${l(d.value)}"
                data-plan-drv="${l(d.key)}"
                ${o?"disabled":""}
              >
              <span class="plan-driver-unit">${l(d.unit)}</span>
            </div>
          </div>
          <p class="plan-driver-why">${l(d.rationale)}</p>
        </div>
      `).join("")}
    </div>
    ${!n&&t?`<div style="margin-top:12px; display:flex; gap:8px;">
            <button type="button" class="btn btn-primary" id="btn-save-plan-drivers" style="width:100%;" ${e.planSaving?"disabled":""}>
              ${e.planSaving?"Menyimpan...":"Simpan dan Hitung Ulang"}
            </button>
          </div>`:""}
  `}function an(e,a,t,n){if(e.planSourceLoading&&!e.planSourceData)return'<div class="state-box" role="status"><p>Memuat status sumber data aktual...</p></div>';const i=e.planSourceData,o=(i==null?void 0:i.active_source.source_type)??"dummy_seeded",r=["dummy_seeded","spreadsheet_upload","accurate_online","mekari_jurnal"],c=e.planUploadPreview,d=e.planErpResult,m=r.map(u=>{const h=Vt[u],k=i==null?void 0:i.available_connectors.find(_=>_.source_type===u),T=o===u,x=(k==null?void 0:k.connection_status)==="active"?"Aktif":(k==null?void 0:k.connection_status)==="configured"?"Siap":(k==null?void 0:k.connection_status)==="pending_oauth"?"Perlu Token":T?"Aktif":"Tersedia";return`
        <div class="plan-source-card ${T?"is-active":""}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
            <strong style="font-size:0.84rem;">${l(h.title)}</strong>
            <span class="badge ${(k==null?void 0:k.connection_status)==="active"||T?"is-ok":"is-warn"}">${l(x)}</span>
          </div>
          <p class="subline" style="margin:0 0 8px;">${l(h.desc)}</p>
          <button
            type="button"
            class="btn ${T?"btn-primary":""}"
            style="width:100%;"
            data-src-mode="${u}"
            ${!a||n||T?"disabled":""}
          >
            ${T?"Sumber Aktif":"Aktifkan Mode Ini"}
          </button>
        </div>
      `}).join(""),$=!n&&a?`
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
        ${c?`<div style="margin-top:10px; padding-top:10px; border-top:1px solid var(--border-subtle);">
                <p class="subline"><strong>${l(c.filename)}</strong>: ${c.valid_row_count} baris valid, ${c.unmapped_row_count} belum terpetakan, ${c.error_row_count} galat.</p>
                ${c.valid_preview.length>0?`<div class="table-scroll" style="margin-top:6px;">
                        <table>
                          <thead><tr><th>Akun Lokal</th><th>Kode Grup</th><th class="num">Nominal</th></tr></thead>
                          <tbody>
                            ${c.valid_preview.slice(0,6).map(u=>`<tr><td>${l(String(u.local_account_name??u.local_account_code??""))}</td><td>${l(String(u.group_account_code??""))}</td><td class="num">${l(j(String(u.amount_idr??"0")))}</td></tr>`).join("")}
                          </tbody>
                        </table>
                      </div>`:""}
                ${t&&c.ready_to_commit?`<button type="button" class="btn btn-primary" id="btn-commit-upload" data-batch-id="${l(c.batch_id)}" style="width:100%; margin-top:8px;">Konfirmasi Simpan ke DuckDB</button>`:""}
              </div>`:""}
      </div>
    `:"",S=!n&&a?`
      <div class="plan-source-subbox">
        <h3>Konektor API ERP</h3>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
          <button type="button" class="btn" data-erp-check="accurate_online" style="flex:1;">Uji Accurate Online</button>
          <button type="button" class="btn" data-erp-check="mekari_jurnal" style="flex:1;">Uji Mekari Jurnal</button>
        </div>
        ${d?`<p class="subline" style="margin-top:8px;"><strong>${l(d.provider??d.source_type)} (${l(d.connection_status)}):</strong> ${l(d.message)}</p>`:""}
      </div>
    `:"",v=i&&i.coa_mappings.length>0?`<div class="plan-source-subbox">
          <h3>Pemetaan COA Aktif (${i.coa_mappings.length} akun)</h3>
          <div class="table-scroll" style="margin-top:6px; max-height:170px; overflow-y:auto;">
            <table>
              <thead><tr><th>Akun Lokal</th><th>Kode GRP</th></tr></thead>
              <tbody>
                ${i.coa_mappings.slice(0,8).map(u=>`<tr><td>${l(u.local_account_code)} ${l(u.local_account_name)}</td><td><strong>${l(u.group_account_code)}</strong></td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`:"";return`
    ${n?'<div class="feedback-banner is-info" style="margin-bottom:10px;">Pengaturan sumber data aktual dilakukan pada tingkat unit bisnis.</div>':""}
    <div style="display:flex; flex-direction:column; gap:8px;">
      ${m}
      ${$}
      ${S}
      ${v}
    </div>
  `}function en(e,a,t){var p,C,w,M,I,g,R,D,K,q,H,X,G,O,J,B,U,E,N;if(a.planLoading&&!a.planData){e.innerHTML='<div class="state-box" role="status"><p>Memuat ruang kerja Anggaran dan Prakiraan...</p></div>';return}if(a.planError&&!a.planData){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.planError)}</p>
        <button type="button" class="btn btn-primary" id="btn-plan-retry">Coba Muat Ulang</button>
      </div>
    `,(p=e.querySelector("#btn-plan-retry"))==null||p.addEventListener("click",()=>void t.onReload());return}const n=a.planData;if(!n||n.scenarios.length===0){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data perencanaan untuk cakupan entitas dan tahun fiskal ini.</p>
        <button type="button" class="btn btn-primary" id="btn-plan-reload">Muat Ulang</button>
      </div>
    `,(C=e.querySelector("#btn-plan-reload"))==null||C.addEventListener("click",()=>void t.onReload());return}const i=Sa(a,"edit"),o=Sa(a,"approve"),r=n.is_group,c=a.planMode==="budget",d=n.scenarios.find(P=>P.scenario_key===a.planScenarioKey)??n.scenarios[0],m=n.scenarios.find(P=>P.scenario_key==="base")??d,$=n.available_fiscal_years&&n.available_fiscal_years.length>0?n.available_fiscal_years:qt,S=Array.from({length:12},(P,L)=>{const V=String(L+1).padStart(2,"0");return`${a.planFiscalYear}-${V}`}),v=n.versions.find(P=>P.basis_type==="budget"),u=n.versions.find(P=>P.basis_type==="forecast"),h=c?v?`Anggaran Resmi V${v.version_no} (${_a(v.scenario_key)})`:`Belum Ada Anggaran Resmi ${a.planFiscalYear}`:u?`Prakiraan Resmi V${u.version_no} (${_a(u.scenario_key)})`:"Belum Ada Prakiraan Resmi",k=a.planDockTab==="drivers"?Qt(a,d,i,r):an(a,i,o,r),T=Ut(a),x=T.find(P=>P.key===a.planDraftMethod)??T[0],_=a.planDraftMethod==="zero_based"||a.planDraftMethod==="flexible"||a.planDraftMethod==="incremental",f=a.planDraftMethod==="zero_based"?"Atur 4 Pos ZBB":a.planDraftMethod==="flexible"?"Atur Tetap & Variabel":"Atur Persentase",y=c?`Tetapkan Anggaran Resmi ${a.planFiscalYear}`:"Tetapkan Prakiraan Resmi",b=c?`Menetapkan skenario ${_a(d.scenario_key,d.scenario_name)} dengan metode ${x.label} sebagai Anggaran Resmi tahun ${a.planFiscalYear} untuk pembanding BvA pada Ruang Analis dan Laporan Resmi berikutnya.`:`Menetapkan skenario ${_a(d.scenario_key,d.scenario_name)} dengan metode ${x.label} sebagai Prakiraan Resmi untuk pembanding FvA dan Proyeksi Kas 6 Bulan tanpa mengubah arsip terbitan lama.`;e.innerHTML=`
    ${a.planError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.planError)}</span></div>`:""}
    ${r?'<div class="feedback-banner is-info">Tampilan Konsolidasi Grup menampilkan agregasi 3 unit bisnis secara baca saja. Pilih salah satu unit bisnis di menu entitas untuk menyunting draf atau menetapkan versi resmi.</div>':""}

    <div class="tonal-card">
      <div class="plan-top-toolbar">
        <div class="seg-group" role="tablist" aria-label="Pilih mode perencanaan">
          <button type="button" role="tab" class="seg-btn" id="tab-plan-budget" data-plan-mode="budget" aria-selected="${c}">Anggaran (Budget)</button>
          <button type="button" role="tab" class="seg-btn" id="tab-plan-forecast" data-plan-mode="forecast" aria-selected="${!c}">Prakiraan (Forecast)</button>
        </div>

        <div class="plan-mode-controls">
          ${c?`<div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-year" style="margin:0;">Tahun Fiskal</label>
                  <select id="sel-plan-year">
                    ${$.map(P=>`<option value="${P}" ${P===a.planFiscalYear?"selected":""}>FY ${P}</option>`).join("")}
                  </select>
                </div>`:`<div class="seg-group" role="group" aria-label="Ritme prakiraan">
                  <button type="button" class="seg-btn" data-plan-cadence="monthly" aria-pressed="${a.planCadence==="monthly"}">Bulanan</button>
                  <button type="button" class="seg-btn" data-plan-cadence="quarterly" aria-pressed="${a.planCadence==="quarterly"}">Triwulanan</button>
                </div>
                <div class="field" style="flex-direction:row; align-items:center; gap:8px;">
                  <label for="sel-plan-cutoff" style="margin:0;">Batas Aktual</label>
                  <select id="sel-plan-cutoff">
                    ${S.map(P=>`<option value="${P}" ${P===a.planCutoffPeriod?"selected":""}>${P}</option>`).join("")}
                  </select>
                </div>`}
          <div class="seg-group" role="group" aria-label="Pilih skenario aktif">
            ${["base","upside","downside"].map(P=>`<button type="button" class="seg-btn" data-plan-scen="${P}" aria-pressed="${a.planScenarioKey===P}">${l(ye[P])}</button>`).join("")}
          </div>
        </div>

        <div class="plan-top-actions">
          <button type="button" class="btn" id="btn-toggle-plan-dock" aria-expanded="${a.planDockOpen}">
            ${a.planDockOpen?"Tutup Panel":"4 Pendorong & Sumber Data"}
          </button>
          ${!r&&o?`<button type="button" class="btn btn-primary" id="btn-open-plan-commit" ${a.planSaving?"disabled":""}>${l(y)}</button>`:""}
        </div>
      </div>
    </div>

    ${Wt(a,d,m)}

    <div class="plan-workspace-grid ${a.planDockOpen?"":"is-dock-collapsed"}">
      <div class="plan-main-col">
        <article class="card">
          <div class="card-head">
            <div>
              <h2>${c?`Matriks Anggaran 12 Bulan (FY ${a.planFiscalYear})`:a.planCadence==="quarterly"?`Matriks Prakiraan Triwulanan (FY ${a.planFiscalYear})`:`Matriks Prakiraan Bergulir 12 Bulan (FY ${a.planFiscalYear})`}</h2>
              <p class="subline">
                ${c?"Seluruh 12 bulan dapat disunting dalam satuan Rp juta sebagai target anggaran resmi.":a.planCadence==="quarterly"?"Agregasi 4 kuartal dibandingkan terhadap Anggaran Resmi (FvB).":"Kolom abu-abu terkunci dari realisasi aktual. Kolom biru dapat disunting langsung dalam Rp juta."}
              </p>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
              <span class="badge is-accent" id="badge-plan-method-active">${l(x.label)} (Skor ${x.score})</span>
              <span class="badge">${l(h)}</span>
              ${a.planDirty?'<span class="badge is-warn">Belum tersimpan</span>':""}
            </div>
          </div>

          ${!r&&i&&!(a.planMode==="forecast"&&a.planCadence==="quarterly")?`<div class="plan-matrix-actions">
                  <div class="plan-method-bar-left">
                    <label for="sel-plan-method" class="field-label" style="margin:0;">${c?"Metode Anggaran":"Metode Prakiraan"}</label>
                    <select id="sel-plan-method" aria-label="Pilih metode perencanaan">
                      ${T.map(P=>`<option value="${l(P.key)}" ${P.key===x.key?"selected":""}>${l(P.label)} (Skor ${P.score}${P.recommended?" - Rekomendasi":""})</option>`).join("")}
                    </select>
                    <button type="button" class="btn" id="btn-apply-plan-method" ${a.planSaving?"disabled":""}>Terapkan Metode</button>
                    ${_?`<button type="button" class="btn btn-soft" id="btn-open-method-params">${l(f)}</button>`:""}
                  </div>
                  <button type="button" class="btn btn-soft" id="btn-plan-save" ${a.planSaving?"disabled":""}>
                    ${a.planSaving?"Menyimpan...":"Simpan Draf"}
                  </button>
                  <p class="plan-method-note" id="plan-method-summary">${l(x.summary)}</p>
                </div>`:""}

          ${Xt(a,d,i,r)}
        </article>

        <article class="card" style="margin-bottom:0;">
          <div class="card-head">
            <div>
              <h2>Lintasan Pendapatan dan Saldo Kas 12 Bulan</h2>
              <p class="subline">Perbandingan pendapatan bulanan dan posisi kas akhir terhadap Batas Aman Kas 14 Hari.</p>
            </div>
            <span class="badge">Skenario ${l(_a(d.scenario_key,d.scenario_name))}</span>
          </div>
          ${Jt(d.months,c)}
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
        <h2 id="plan-commit-title">${l(y)}</h2>
        <button type="button" class="btn" id="btn-close-plan-commit">Tutup</button>
      </div>
      <p class="subline" style="margin-bottom:12px;">${l(b)}</p>
      <div class="kv-mini" style="margin-bottom:12px;">
        <div class="kv-cell"><span>Pendapatan FY ${a.planFiscalYear}</span><strong>${l(j(d.summary.annual_revenue_idr))}</strong></div>
        <div class="kv-cell"><span>Laba Bersih</span><strong>${l(j(d.summary.annual_net_income_idr))}</strong></div>
        <div class="kv-cell"><span>Margin Bersih</span><strong>${l(Z(d.summary.net_margin_pct))}</strong></div>
        <div class="kv-cell"><span>Kas Akhir Des</span><strong>${l(j(d.summary.ending_cash_idr))}</strong></div>
      </div>
      <form id="form-plan-commit" style="display:flex; flex-direction:column; gap:10px;">
        <div class="field">
          <label for="inp-commit-note">Catatan Penetapan (Opsional)</label>
          <input id="inp-commit-note" type="text" maxlength="240" placeholder="Contoh: Disetujui rapat tinjauan manajemen">
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button type="button" class="btn" id="btn-cancel-plan-commit">Batal</button>
          <button type="submit" class="btn btn-primary" id="btn-confirm-plan-commit" ${a.planSaving?"disabled":""}>
            ${a.planSaving?"Menetapkan...":l(y)}
          </button>
        </div>
      </form>
    </div>
  `,e.querySelectorAll("[data-plan-mode]").forEach(P=>{P.addEventListener("click",()=>{const L=P.dataset.planMode;L&&L!==a.planMode&&t.onSelectMode(L)})}),(w=e.querySelector("#sel-plan-year"))==null||w.addEventListener("change",P=>{const L=Number(P.target.value);L&&t.onSelectFiscalYear(L)}),(M=e.querySelector("#sel-plan-cutoff"))==null||M.addEventListener("change",P=>{const L=P.target.value;L&&t.onSelectCutoff(L)}),e.querySelectorAll("[data-plan-cadence]").forEach(P=>{P.addEventListener("click",()=>{const L=P.dataset.planCadence;L&&L!==a.planCadence&&t.onSelectCadence(L)})}),e.querySelectorAll("[data-plan-scen]").forEach(P=>{P.addEventListener("click",()=>{const L=P.dataset.planScen;L&&t.onSelectScenario(L)})}),(I=e.querySelector("#btn-toggle-plan-dock"))==null||I.addEventListener("click",()=>{t.onToggleDock(!a.planDockOpen)}),(g=e.querySelector("#btn-close-plan-dock"))==null||g.addEventListener("click",()=>{t.onToggleDock(!1)}),(R=e.querySelector("#plan-dock-backdrop"))==null||R.addEventListener("click",()=>{t.onToggleDock(!1)}),e.querySelectorAll("[data-dock-tab]").forEach(P=>{P.addEventListener("click",()=>{const L=P.dataset.dockTab;L&&t.onSelectDockTab(L)})}),e.querySelectorAll("[data-plan-group]").forEach(P=>{P.addEventListener("click",()=>{const L=P.dataset.planGroup;L&&t.onToggleGroup(L)})}),e.querySelectorAll("[data-plan-drv]").forEach(P=>{P.addEventListener("input",()=>{const L=P.dataset.planDrv;L&&(e.querySelectorAll(`[data-plan-drv="${L}"]`).forEach(V=>{V!==P&&(V.value=P.value)}),t.onChangeDriver(L,P.value))})}),e.querySelectorAll("[data-plan-period]").forEach(P=>{P.addEventListener("change",()=>{const L=P.dataset.planPeriod,V=P.dataset.planField;L&&V&&t.onChangeCellOverride(L,V,P.value)})}),(D=e.querySelector("#sel-plan-method"))==null||D.addEventListener("change",P=>{const L=P.target.value;L&&t.onSelectMethod(L)}),(K=e.querySelector("#btn-apply-plan-method"))==null||K.addEventListener("click",()=>{var V,W;const P=((V=e.querySelector("#sel-plan-method"))==null?void 0:V.value)??a.planDraftMethod,L=(W=a.planDraftMethodConfig)==null?void 0:W.incremental;t.onAutoFill(P,(L==null?void 0:L.revenue_uplift_pct)??"5.00",(L==null?void 0:L.opex_inflation_pct)??"2.00")}),(q=e.querySelector("#btn-open-method-params"))==null||q.addEventListener("click",()=>{t.onSelectDockTab("drivers"),t.onToggleDock(!0)}),e.querySelectorAll("[data-zbb-amt]").forEach(P=>{P.addEventListener("input",()=>{var W;const L=P.dataset.zbbAmt;if(!L)return;t.onChangeZbbPackage(L,"monthly_idr",P.value);const V=e.querySelector("#zbb-total-live");V&&((W=a.planDraftMethodConfig)!=null&&W.zbb_total_monthly_idr)&&(V.textContent=`${j(a.planDraftMethodConfig.zbb_total_monthly_idr)}/bln`)})}),e.querySelectorAll("[data-zbb-just]").forEach(P=>{P.addEventListener("input",()=>{const L=P.dataset.zbbJust;L&&t.onChangeZbbPackage(L,"justification",P.value)})}),e.querySelectorAll("[data-flex-field]").forEach(P=>{P.addEventListener("input",()=>{const L=P.dataset.flexField;L&&t.onChangeFlexibleConfig(L,P.value)})}),e.querySelectorAll("[data-inc-field]").forEach(P=>{P.addEventListener("input",()=>{const L=P.dataset.incField;L&&t.onChangeIncrementalConfig(L,P.value)})}),(H=e.querySelector("#btn-plan-save"))==null||H.addEventListener("click",()=>void t.onSaveScenario()),(X=e.querySelector("#btn-save-plan-drivers"))==null||X.addEventListener("click",()=>void t.onSaveScenario()),(G=e.querySelector("#btn-open-plan-commit"))==null||G.addEventListener("click",()=>t.onToggleCommitModal(!0)),(O=e.querySelector("#btn-close-plan-commit"))==null||O.addEventListener("click",()=>t.onToggleCommitModal(!1)),(J=e.querySelector("#btn-cancel-plan-commit"))==null||J.addEventListener("click",()=>t.onToggleCommitModal(!1)),(B=e.querySelector("#plan-commit-backdrop"))==null||B.addEventListener("click",()=>t.onToggleCommitModal(!1)),(U=e.querySelector("#form-plan-commit"))==null||U.addEventListener("submit",P=>{var W;P.preventDefault();const L=((W=e.querySelector("#inp-commit-note"))==null?void 0:W.value.trim())??"",V=c?"budget":"forecast";t.onCommitVersion(V,L)}),e.querySelectorAll("[data-src-mode]").forEach(P=>{P.addEventListener("click",()=>{const L=P.dataset.srcMode;L&&t.onUpdateSourceMode(L)})}),(E=e.querySelector("#form-plan-upload"))==null||E.addEventListener("submit",P=>{var fa,ha;P.preventDefault();const L=e.querySelector("#inp-upload-file"),V=((fa=e.querySelector("#inp-upload-format"))==null?void 0:fa.value)??"auto",W=(ha=L==null?void 0:L.files)==null?void 0:ha[0];if(!W){t.onUploadPreview(`contoh_neraca_${a.entityId}_${a.planFiscalYear}.csv`,V,a.planCutoffPeriod,`period_id,account_code,account_name,amount_idr
${a.planCutoffPeriod},4100,Pendapatan Usaha,1480000000
`,null);return}const ca=/\.xlsx?$/i.test(W.name),ua=new FileReader;ua.onload=()=>{if(ca){const ma=String(ua.result??""),ga=ma.includes(",")?ma.split(",")[1]:ma;t.onUploadPreview(W.name,V,a.planCutoffPeriod,null,ga)}else t.onUploadPreview(W.name,V,a.planCutoffPeriod,String(ua.result??""),null)},ca?ua.readAsDataURL(W):ua.readAsText(W)}),(N=e.querySelector("#btn-commit-upload"))==null||N.addEventListener("click",P=>{const L=P.currentTarget.dataset.batchId;L&&t.onCommitUpload(L)}),e.querySelectorAll("[data-erp-check]").forEach(P=>{P.addEventListener("click",()=>{const L=P.dataset.erpCheck;L&&t.onSyncErp(L)})}),xe(e)}const tn=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Proyeksi_Kas",label:"5. Proyeksi Kas"},{key:"Pajak",label:"6. Laporan Pajak"}],Ee={Tinggi:0,Sedang:1,Pantau:2},nn={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function sa(e,a){return e.sections.find(t=>t.key===a)}function aa(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function pa(e,a){for(const t of a){const n=aa(e,t);if(n)return n}}function Se(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function za(e){const a=A(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function ie(e,a){var n,i,o,r,c,d,m;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every($=>$.kind==="total"||$.kind==="delta"))return a.profit_flow;const t=sa(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((i=aa(t,"GRP-4100"))==null?void 0:i.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:za((o=aa(t,"GRP-5100"))==null?void 0:o.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:za((r=aa(t,"GRP-5900"))==null?void 0:r.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:za((c=aa(t,"GRP-6100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:za((d=aa(t,"GRP-7100"))==null?void 0:d.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((m=aa(t,"GRP-NI"))==null?void 0:m.value)??null,kind:"total"}]}function ja(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function ue(e){var i;if(!e)return null;const a=A(e.bva_pct);if(a!==null)return a;const t=A(ja(e)),n=A((i=e.fof_series)==null?void 0:i[0]);if(t!==null&&n!==null){const o=t-n;if(Math.abs(o)>.01)return n/Math.abs(o)*100}return null}function la(e,a,t,n="IDR",i){const o=i&&"overrideVal"in i?i.overrideVal:(t==null?void 0:t.value)??null,r=(t==null?void 0:t.unit)??n,c=i&&"overridePct"in i?i.overridePct:(t==null?void 0:t.bva_pct)??null,d=(t==null?void 0:t.bva_pct_unit)??(r==="%"?"pp":"%"),m=ka(t),$=na(c,!0,m),S=(i==null?void 0:i.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:i==null?void 0:i.shortTitle,valueText:Q(o,r),badgeText:i==null?void 0:i.badgeText,badgeClass:i==null?void 0:i.badgeClass,footHtml:`${l(S)} <span class="${$}">${l(Z(c,!0,d))}</span>`}}function sn(e,a){return`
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
  `}function ln(e,a,t){var d,m,$,S,v;const n=(u,h)=>{u.some(k=>k.key===h.key)||u.push(h)};if(e==="Ringkasan"){const u=sa(a,"Laba_Rugi"),h=sa(a,"Arus_Kas"),k=sa(a,"Neraca"),T=sa(a,"Pajak"),x=(d=a.comparison)==null?void 0:d.neraca_3p,_=pa(u,["GRP-NM","GRP-NPM"]),f=_!=null&&_.value&&_.value!=="n.a."?`Margin ${Z(_.value)}`:void 0,y=[];n(y,la("GRP-4100","Pendapatan Usaha",aa(u,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(y,la("GRP-NI","Laba Bersih",aa(u,"GRP-NI"),"IDR",{badgeText:f,badgeClass:"is-ok"})),n(y,la("CF-END","Kas Akhir",aa(h,"CF-END"),"IDR",{badgeText:"Likuid"})),n(y,la("BS-TA","Total Aset",aa(k,"BS-TA"),"IDR",{badgeText:"Neraca"}));const b=[["GRP-GP","Laba Kotor",aa(u,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",aa(u,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",aa(u,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",_,"%"],["CF-CFO","Arus Kas Operasi (CFO)",aa(h,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",pa(k,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",pa(k,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",aa(T,"TX-TTC"),"IDR"]];for(const[p,C,w,M]of b)if(w)n(y,la(p,C,w,M));else if(x&&(p==="BS-TL"||p==="BS-TE")){const I=p==="BS-TL"?"GRP-2000":"GRP-3000",g=x.rows[I];g&&g.length>0&&n(y,la(p,C,void 0,"IDR",{overrideVal:g[g.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:y}}if(e==="Laba_Rugi"){const u=sa(a,"Laba_Rugi"),h=pa(u,["GRP-NM","GRP-NPM"]),k=(h==null?void 0:h.key)??"GRP-NM",T=[];for(const x of(u==null?void 0:u.rows)??[]){const _=x.key==="GRP-4100",f=x.key==="GRP-4100"?"Pendapatan Usaha":x.key==="GRP-EBIT"?"Laba Usaha (EBIT)":x.key==="GRP-NI"?"Laba Bersih":x.key==="GRP-NM"||x.key==="GRP-NPM"?"Margin Laba Bersih":x.label;n(T,la(x.key,f,x,x.unit,{badgeText:_?"Utama":void 0,badgeClass:_?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",k],catalog:T}}if(e==="Arus_Kas"){const u=sa(a,"Arus_Kas"),h=[];for(const k of(u==null?void 0:u.rows)??[]){const T=k.key==="CF-CFO"?"Arus Kas Operasi (CFO)":k.key==="CF-CFI"?"Arus Kas Investasi (CFI)":k.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":k.key==="CF-END"?"Saldo Kas Akhir":k.label;n(h,la(k.key,T,k,k.unit,{badgeText:k.key==="CF-CFO"?"Operasi":void 0,badgeClass:k.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:h}}if(e==="Neraca"){const u=sa(a,"Neraca"),h=(m=a.comparison)==null?void 0:m.neraca_3p,k=A(($=aa(u,"BS-TA"))==null?void 0:$.value),T=A((S=aa(u,"BS-TLE"))==null?void 0:S.value),x=k!==null&&T!==null?k-T:null,_=x!==null&&Math.abs(x)<.01,f=x!==null&&k!==null&&Math.abs(k)>.01?x/Math.abs(k)*100:null,y=[];n(y,la("BS-TA","Total Aset",aa(u,"BS-TA"),"IDR",{badgeText:_?"Seimbang":"Perlu Cek",badgeClass:_?"is-ok":"is-warn"})),n(y,la("BS-TLE","Total Liabilitas dan Ekuitas",aa(u,"BS-TLE"),"IDR"));const b=pa(u,["BS-TE","GRP-3000"]);let p="";if(b)p=b.key,n(y,la(b.key,"Total Ekuitas",b,b.unit));else if((v=h==null?void 0:h.rows["GRP-3000"])!=null&&v.length){p="GRP-3000";const w=h.rows["GRP-3000"];n(y,la("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:w[w.length-1],overridePct:null}))}n(y,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:j(x),badgeText:_?"Cocok":"Selisih",badgeClass:_?"is-ok":"is-warn",footHtml:`${l(Z(f))} dari total aset`});for(const w of(u==null?void 0:u.rows)??[]){const M=Na(w.key,u,h==null?void 0:h.row_labels);n(y,la(w.key,M,w,w.unit))}if(h)for(const[w,M]of Object.entries(h.rows)){if(w==="GRP-1000"||w==="GRP-2300"||w==="BS-TA"||w==="BS-TLE"||w==="GRP-1110"&&y.some(q=>q.key==="BS-CASH"))continue;const I=Na(w,u,h.row_labels),g=M.length>0?M[M.length-1]:null,R=M.length>1?A(M[M.length-2]):null,D=A(g),K=D!==null&&R!==null&&Math.abs(R)>.01?(D-R)/Math.abs(R)*100:null;n(y,la(w,I,void 0,"IDR",{overrideVal:g,overridePct:K,pctPrefix:"Periode"}))}return{defaultKeys:p?["BS-TA","BS-TLE",p,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:y}}if(e==="Proyeksi_Kas"){const u=sa(a,"Proyeksi_Kas"),h=pa(u,["CP-END","CP-CLOSE"])??(u==null?void 0:u.rows.find(w=>/akhir|close|end/i.test(w.key)||/akhir/i.test(w.label))),k=pa(u,["CP-FLR","CP-FLOOR"])??(u==null?void 0:u.rows.find(w=>/floor|flr|lantai|aman/i.test(w.key)||/lantai|batas aman/i.test(w.label))),T=pa(u,["CP-BUF"])??(u==null?void 0:u.rows.find(w=>/buf|penyangga|selisih/i.test(w.key)||/penyangga|selisih/i.test(w.label))),x=ja(h),_=ja(k),f=ja(T),y=A(f)!==null&&A(_)!==null&&(A(_)??0)>0?(A(f)??0)/(A(_)??1)*100:null,b=(A(f)??0)>=0,p=[],C=[];h&&(C.push(h.key),n(p,la(h.key,"Proyeksi Kas Akhir (Bulan +1)",h,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:b?"Aman":"Waspada",badgeClass:b?"is-ok":"is-warn",overrideVal:x,overridePct:ue(h),pctPrefix:"FoF"}))),k&&(C.push(k.key),n(p,la(k.key,"Batas Aman Kas 14 Hari",k,"IDR",{overrideVal:_,overridePct:ue(k),pctPrefix:"FoF"}))),T&&(C.push(T.key),n(p,la(T.key,"Selisih dari Batas Aman",T,"IDR",{overrideVal:f,overridePct:y,pctPrefix:b?"Di atas batas aman":"Di bawah batas aman"})));for(const w of(u==null?void 0:u.rows)??[]){const M=w.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(p,la(w.key,M,w,w.unit,{overrideVal:ja(w),overridePct:ue(w),pctPrefix:"FoF"})),C.length<4&&!C.includes(w.key)&&C.push(w.key)}return{defaultKeys:C,catalog:p}}const i=sa(a,"Pajak"),o=[],r=[],c=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const u of(i==null?void 0:i.rows)??[]){const h=u.key==="TX-TTC"?"Total Kontribusi Pajak":u.key==="TX-PPH"?"Estimasi PPh Badan":u.key==="TX-PPN-NET"?"PPN Neto":u.label;n(o,la(u.key,h,u,u.unit,{badgeText:u.key==="TX-TTC"?"Estimasi Internal":u.filing_status??void 0}))}for(const u of c)o.some(h=>h.key===u)&&r.push(u);for(const u of o)r.length<4&&!r.includes(u.key)&&r.push(u.key);return{defaultKeys:r,catalog:o}}function nt(e,a,t,n){const{defaultKeys:i,catalog:o}=ln(a,t,n),r=Math.min(4,o.length),c=_e(e.kpiSlots,a,o,i,r),d=new Map(o.map($=>[$.key,$])),m=c.map($=>d.get($)).filter($=>!!$);return{catalog:o,defaultKeys:i,activeKeys:c,items:m}}function it(e){var u,h,k,T,x;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix;const a=sa(e,"Ringkasan_Grup"),t=sa(e,"Laba_Rugi"),n=sa(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const i=new Map;let o=null;for(const _ of a.rows){const f=A(_.value);if(/eliminasi/i.test(_.key)||/eliminasi/i.test(_.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(_.key)||/pendapatan/i.test(_.label))&&(o=f!==null?-Math.abs(f):null);continue}if(/consolidated|konsolidasi|total/i.test(_.key))continue;const b=((u=_.label.split(/\s*[-:|]\s*/)[0])==null?void 0:u.trim())||_.label,p=i.get(b)??{label:b,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(_.key)||/pendapatan/i.test(_.label)?p.rev=f:/laba|net|ni/i.test(_.key)||/laba bersih/i.test(_.label)?p.ni=f:(/kas|cash/i.test(_.key)||/kas akhir/i.test(_.label))&&(p.cash=f),i.set(b,p)}const r=Array.from(i.values());if(r.length===0)return[];const c=r.reduce((_,f)=>_+(f.rev??0),0),d=A((h=aa(t,"GRP-4100"))==null?void 0:h.value)??A((k=aa(a,"consolidated_revenue"))==null?void 0:k.value)??c+(o??0),m=A((T=aa(t,"GRP-NI"))==null?void 0:T.value)??r.reduce((_,f)=>_+(f.ni??0),0),$=A((x=aa(n,"CF-END"))==null?void 0:x.value)??r.reduce((_,f)=>_+(f.cash??0),0),S=c>0?c:d>0?d:null,v=r.map((_,f)=>({key:`unit_${f+1}`,label:_.label,kind:"unit",revenue:_.rev!==null?_.rev.toFixed(2):null,revenue_share_pct:_.rev!==null&&S?(_.rev/S*100).toFixed(2):null,net_income:_.ni!==null?_.ni.toFixed(2):null,net_margin_pct:_.ni!==null&&_.rev&&Math.abs(_.rev)>.01?(_.ni/_.rev*100).toFixed(2):null,ending_cash:_.cash!==null?_.cash.toFixed(2):null}));return v.push({key:"eliminasi",label:"Eliminasi Antarunit",kind:"elimination",revenue:o!==null?o.toFixed(2):"0.00",revenue_share_pct:null,net_income:"0.00",net_margin_pct:null,ending_cash:"0.00"}),v.push({key:"total_konsolidasi",label:"Total Konsolidasi",kind:"total",revenue:d.toFixed(2),revenue_share_pct:"100.00",net_income:m.toFixed(2),net_margin_pct:Math.abs(d)>.01?(m/d*100).toFixed(2):null,ending_cash:$.toFixed(2)}),v}function st(e,a=!1){const t=a?'class="print-table"':"",n=e.map(o=>{const r=o.kind==="total"?"is-total":"",c=o.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(Z(o.revenue_share_pct))}</td>`,d=o.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(Z(o.net_margin_pct))}</td>`;return`
        <tr class="${r}">
          <th scope="row" class="${a?"":"sticky-col"}">${l(o.label)}</th>
          <td class="num">${l(j(o.revenue))}</td>
          ${c}
          <td class="num">${l(j(o.net_income))}</td>
          ${d}
          <td class="num">${l(j(o.ending_cash))}</td>
        </tr>
      `}).join(""),i=`
    <table ${t} aria-label="Matriks Kontribusi Unit dan Eliminasi">
      <thead>
        <tr>
          <th scope="col" class="${a?"":"sticky-col"}">Unit / Pos</th>
          <th scope="col" class="num">Pendapatan</th>
          <th scope="col" class="num">Porsi (%)</th>
          <th scope="col" class="num">Laba Bersih</th>
          <th scope="col" class="num">Margin (%)</th>
          <th scope="col" class="num">Kas Akhir</th>
        </tr>
      </thead>
      <tbody>${n}</tbody>
    </table>
  `;return a?i:`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kontribusi Unit Bisnis dan Eliminasi Grup</h2>
          <p class="subline">Perbandingan pendapatan, porsi, laba bersih, margin, dan kas akhir seluruh unit beserta eliminasi antarunit.</p>
        </div>
        <span class="badge">Konsolidasi Grup</span>
      </div>
      <div class="table-scroll">${i}</div>
    </article>
  `}function Ma(e,a,t){const n=Se(e,t),i=new Map(((a==null?void 0:a.rows)??[]).map(o=>[o.key,o]));return n.length===0?`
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
        ${n.map(o=>{const r=i.get(o.evidence),c=r?`${r.label}: ${Q(r.value,r.unit)}`:o.evidence||"Rujukan belum dipilih";return`
              <div class="decision-row">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                  <h3>${l(o.topic||"Temuan")}</h3>
                  <span class="badge ${o.priority==="Tinggi"?"is-danger":o.priority==="Sedang"?"is-warn":""}">${l(o.priority)}</span>
                </div>
                <p class="subline">${l(o.finding)}</p>
                <span class="evidence-chip">Bukti: ${l(c)}</span>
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
  `}function lt(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Proyeksi_Kas","Pajak"],n=[];for(const i of t){const o=sa(a,i),r=new Map(((o==null?void 0:o.rows)??[]).map(c=>[c.key,c]));for(const c of Se(e,i)){const d=r.get(c.evidence),m=d?`${d.label}: ${Q(d.value,d.unit)}`:c.evidence||"Rujukan belum dipilih";n.push({sectionKey:i,item:c,evidenceText:m})}}return n.sort((i,o)=>(Ee[i.item.priority]??9)-(Ee[o.item.priority]??9)),n.slice(0,3)}function Re(e,a,t){const n=lt(e,a),i=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
      <div class="grid-2">
        <article class="card" style="margin-bottom:0;">
          <h2>${l(i)}</h2>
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
          <h2>${l(i)}</h2>
          <span class="badge">${n.length} poin prioritas</span>
        </div>
        ${n.map(({sectionKey:o,item:r,evidenceText:c})=>`
            <div class="decision-row">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <h3>${l(r.topic||"Temuan")}</h3>
                <div style="display:flex; gap:6px; align-items:center;">
                  <span class="badge">${l(nn[o])}</span>
                  <span class="badge ${r.priority==="Tinggi"?"is-danger":r.priority==="Sedang"?"is-warn":""}">${l(r.priority)}</span>
                </div>
              </div>
              <p class="subline">${l(r.finding)}</p>
              <span class="evidence-chip">Bukti: ${l(c)}</span>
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
  `}function Fa(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
      <div class="table-scroll">
        <table aria-label="Rincian ${l(e.title)}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Proyeksi Kas</th>
              ${n.map(i=>`<th scope="col" class="num">${l(i)}</th>`).join("")}
              <th scope="col" class="num">FoF Bulan +1</th>
            </tr>
          </thead>
          <tbody>
            ${e.rows.map(i=>{var c;const o=((c=i.fof_series)==null?void 0:c[0])??null,r=na(o,!0,ka(i));return`
                  <tr>
                    <th scope="row" class="sticky-col">${l(i.label)}</th>
                    ${n.map((d,m)=>{var $;return`<td class="num">${l(Q((($=i.series)==null?void 0:$[m])??null,i.unit))}</td>`}).join("")}
                    <td class="num ${r}">${l(Q(o,i.unit,!0))}</td>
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
          ${e.rows.map(n=>{const i=ka(n),o=na(n.delta,!0,i),r=na(n.bva_pct,!0,i),c=na(n.yoy_pct,!0,i),d=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
                <tr>
                  <th scope="row" class="sticky-col">${l(n.label)}</th>
                  <td class="num">${l(Q(n.value,n.unit))}</td>
                  ${t?"":`<td class="num">${l(Q(n.budget??null,n.unit))}</td>
                         <td class="num ${o}">${l(Q(n.delta??null,n.unit,!0))}</td>
                         <td class="num ${r}">${l(Q(n.bva_pct??null,d,!0))}</td>
                         <td class="num ${c}">${l(Q(n.yoy_pct??null,d,!0))}</td>`}
                  ${a?`<td>${n.filing_status?`<span class="badge">${l(n.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:""}
                </tr>
              `}).join("")}
        </tbody>
      </table>
    </div>
  `}const on=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],rn=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],cn=new Set(["CF-CFO","CF-NET","CF-END"]),dn=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function un(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=on[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function pn(e){const a=A(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function bn(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function pe(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const i=(n=a.comparison)==null?void 0:n.neraca_3p;if(i&&i.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${i.labels.map(o=>`<th class="num">${l(o)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(i.rows).map(([o,r])=>`<tr class="${o==="GRP-1000"||o==="GRP-2000"||o==="GRP-3000"||o==="GRP-2300"||o==="BS-TA"||o==="BS-TLE"?"is-total":""}"><th>${l(Na(o,e,i.row_labels))}</th>${r.map(c=>`<td class="num ${c===null?"val-na":""}">${l(j(c))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const i=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${i.map(o=>`<th class="num">${l(un(o))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(o=>{const r=bn(o),c=dn.has(o.key)?"is-total":"",d=i.map((m,$)=>{var v;const S=((v=o.series)==null?void 0:v[$])??null;if(o.unit==="IDR"){const u=pn(S);return`<td class="num ${S===null?"val-na":""}">${l(u)}</td>`}return`<td class="num ${S===null?"val-na":""}">${l(Q(S,o.unit))}</td>`}).join("");return`<tr class="${c}"><td>${l(r)}</td>${d}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const i=new Map(e.rows.map(c=>[c.key,c])),o=rn.map(c=>i.get(c)).filter(c=>!!c);return`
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
          ${(o.length>0?o:e.rows).map(c=>{const d=c.bva_pct_unit??(c.unit==="%"?"pp":"%"),m=na(c.bva_pct??null,!0,ka(c));return`<tr class="${cn.has(c.key)?"is-total":""}"><td>${l(c.label)}</td><td class="num">${l(Q(c.value,c.unit))}</td><td class="num">${l(Q(c.budget??null,c.unit))}</td><td class="num ${m}">${l(Z(c.bva_pct??null,!0,d))}</td></tr>`}).join("")}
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
        ${e.rows.map(i=>{const o=i.bva_pct_unit??(i.unit==="%"?"pp":"%"),r=na(i.bva_pct??null,!0,ka(i));return`<tr><td>${l(i.label)}</td><td class="num">${l(Q(i.value,i.unit))}</td><td class="num">${l(Q(i.budget??null,i.unit))}</td><td class="num ${r}">${l(Z(i.bva_pct??null,!0,o))}</td>${t?`<td>${i.filing_status?l(i.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function mn(e,a,t,n,i="all"){var S;const o=Ra(e),r=n?`Laporan Resmi Direksi (Versi ${n.version})`:`Pratinjau Laporan Resmi (Revisi ${((S=e.workspace)==null?void 0:S.revision)??0})`,c=`${(o==null?void 0:o.entity_name)??e.entityId} | ${te(e.period,e.cycle)} | Siklus ${Qa(e.cycle)}`,d=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Proyeksi_Kas",title:"5. Proyeksi Kas",key:"Proyeksi_Kas"},{chapter:"Pajak",title:"6. Laporan Pajak",key:"Pajak"}],m=!!(o!=null&&o.is_group);return(i==="chapter"?d.filter(v=>v.chapter===e.repChapter):d).map(v=>{var b,p,C;const u=nt(e,v.chapter,a,m),h=u.items.length>0?sn(u.items[0],u.items.slice(1)):"";if(v.key==="Ringkasan"){const w=lt(t,a),M=m?it(a):[],I=ie(a,n),g=(b=a.comparison)==null?void 0:b.trend_series,R=m?M.length>0?`<h3 class="print-section-title">Kontribusi Unit Bisnis dan Eliminasi Grup</h3>${st(M,!0)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${ne(I,e.repWaterfallIdx,!0)}
              </div>
              ${g?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(g.title_suffix)})</h3>${Aa(g,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${m?"is-compact-chapter":""}" data-print-chapter="${v.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(v.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(r)}</div>
              </div>
              ${h}
              ${R}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${m?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${w.length?`<ul>${w.map(D=>`<li><strong>${l(D.item.topic)}:</strong> ${l(D.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${w.length?`<ul>${w.map(D=>`<li><strong>${l(D.item.pic_target)}:</strong> ${l(D.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const k=sa(a,v.key),T=Se(t,v.key);let x="";if(v.key==="Laba_Rugi"){const w=ie(a,n),M=(p=a.comparison)==null?void 0:p.trend_series;x=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${ne(w,e.repWaterfallIdx,!0)}
            </div>
            ${M?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(M.title_suffix)})</h3>${Aa(M,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(v.key==="Arus_Kas"){const w=(C=a.comparison)==null?void 0:C.trend_series;w&&(x=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${l(w.title_suffix)})</h3>${Aa(w,e.repTrendIdx,"cfo",!0)}</div>`)}else if(v.key==="Proyeksi_Kas"){const w=(k==null?void 0:k.period_ids)??[],M=pa(k,["CP-END","CP-CLOSE"]),I=pa(k,["CP-FLR","CP-FLOOR"]);x=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${Ze(w,(M==null?void 0:M.series)??[],(I==null?void 0:I.series)??[],!0)}</div>`}const _=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${T.length?`<ul>${T.map(w=>`<li><strong>${l(w.topic)}:</strong> ${l(w.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${T.length?`<ul>${T.map(w=>`<li><strong>${l(w.pic_target)}:</strong> ${l(w.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(v.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${v.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(v.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(r)}</div>
              </div>
              ${h}
              <div class="print-projection-body">
                <div class="print-projection-table">${pe(k,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${x}</div>
                  <div class="print-projection-findings">${_}</div>
                </div>
              </div>
            </div>
          </section>
        `;const f=x.trim().length>0,y=v.key==="Neraca"||v.key==="Pajak";return f?`
          <section class="print-chapter" data-print-chapter="${v.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(v.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(r)}</div>
              </div>
              ${h}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${pe(k,a)}
                  ${_}
                </div>
                <div class="print-col-side">
                  ${x}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${y?"is-compact-chapter":""}" data-print-chapter="${v.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${l(v.title)}</h2><div class="print-meta">${l(c)}</div></div>
              <div class="print-meta">${l(r)}</div>
            </div>
            ${h}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${pe(k,a)}</div>
              <div class="print-col-side">${_}</div>
            </div>
          </div>
        </section>
      `}).join("")}function fn(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const i=e.repSelectedPubId?e.repPublication:null;if(!(i?i.pdf:e.pdfPref))return t.innerHTML="",!1;const r=i?i.report:n.report,c=i?i.draft:e.draft;return t.innerHTML=mn(e,r,c,i,a),!0}function gn(e,a,t){var y,b,p,C,w,M,I;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML='<div class="state-box" role="status"><p>Memuat paket Laporan Resmi Direksi...</p></div>';return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const i=a.repSelectedPubId?a.repPublication:null,o=i?i.report:n.report,r=i?i.draft:a.draft,c=Ra(a),d=!!(c!=null&&c.is_group),m=Sa(a,"publish"),$=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(g=>g.revision===n.revision&&g.pdf===a.pdfPref&&g.ready))??null,S=n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":$?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",v=i?i.pdf:a.pdfPref,u=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(g=>`<button type="button" class="seg-btn" data-pub-id="${l(g.id)}" aria-pressed="${a.repSelectedPubId===g.id}">Versi ${g.version}${g.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),h=tn.map(g=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${g.key}" aria-selected="${a.repChapter===g.key}">${l(g.label)}</button>`).join(""),k=i!=null&&i.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${i.version} diterbitkan pada ${l(da(i.verified_at))}.</div>`:"",T=v?"":`<div class="feedback-banner is-warn">
        ${i&&!i.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let x="",_=null;if(a.repPubLoading)x='<div class="state-box" role="status"><p>Memuat arsip laporan resmi...</p></div>';else if(a.repPubError)x=`<div class="state-box" role="alert"><p>${l(a.repPubError)}</p></div>`;else{const g=nt(a,a.repChapter,o,d);_={scopeKey:a.repChapter,catalog:g.catalog,defaultKeys:g.defaultKeys,activeKeys:g.activeKeys};const R=Ue(a.repChapter,g.catalog,g.activeKeys);if(a.repChapter==="Ringkasan")if(d){const D=it(o);x=`
          ${R}
          ${D.length>0?st(D,!1):""}
          ${Re(r,o,!0)}
        `}else{const D=ie(o,i),K=(y=o.comparison)==null?void 0:y.trend_series;x=`
          ${R}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${ne(D,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${l((K==null?void 0:K.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${Aa(K,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${Re(r,o,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const D=sa(o,"Laba_Rugi"),K=ie(o,i),q=(b=o.comparison)==null?void 0:b.trend_series;x=`
        ${R}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${ne(K,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${l((q==null?void 0:q.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${Aa(q,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${Fa(D)}
        </article>

        ${Ma(r,D,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const D=sa(o,"Arus_Kas"),K=(p=o.comparison)==null?void 0:p.trend_series;x=`
        ${R}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${l((K==null?void 0:K.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${Aa(K,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${Fa(D)}
        </article>

        ${Ma(r,D,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const D=sa(o,"Neraca"),K=(C=o.comparison)==null?void 0:C.neraca_3p,q=!!(K&&K.labels.length>0),H=q&&a.repNeracaView==="posisi",X=H&&K?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${K.labels.map(G=>`<th scope="col" class="num">${l(G)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(K.rows).map(([G,O])=>`
                      <tr class="${G==="GRP-1000"||G==="GRP-2000"||G==="GRP-3000"||G==="GRP-2300"||G==="BS-TA"||G==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${l(Na(G,D,K.row_labels))}</th>
                        ${O.map(J=>`<td class="num ${J===null?"val-na":""}">${l(j(J))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:Fa(D);x=`
        ${R}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${H?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${q?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${X}
        </article>

        ${Ma(r,D,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const D=sa(o,"Proyeksi_Kas"),K=(D==null?void 0:D.period_ids)??[],q=pa(D,["CP-END","CP-CLOSE"])??(D==null?void 0:D.rows.find(X=>/akhir|close|end/i.test(X.key)||/akhir/i.test(X.label))),H=pa(D,["CP-FLR","CP-FLOOR"])??(D==null?void 0:D.rows.find(X=>/floor|flr|lantai|aman/i.test(X.key)||/lantai|batas aman/i.test(X.label)));x=`
        ${R}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${Ze(K,(q==null?void 0:q.series)??[],(H==null?void 0:H.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${Fa(D)}
        </article>

        ${Ma(r,D,"Proyeksi_Kas")}
      `}else{const D=sa(o,"Pajak"),K=((D==null?void 0:D.rows)??[]).filter(q=>q.key.startsWith("PAID-"));x=`
        ${R}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${Fa(D)}
          ${K.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${K.length} jenis pajak).</p>`:""}
        </article>

        ${Ma(r,D,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${u}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${m?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${S?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${v?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${v?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${v?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${v?"":"disabled"}>Cetak Paket 6 Bab</button>
        </div>
      </div>
      ${m&&S?`<p class="subline" style="margin-top:8px;">${l(S)}</p>`:""}
    </div>

    ${k}
    ${T}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${h}
      </div>
    </nav>

    ${x}
  `,_&&Ve({root:e,scopeKey:_.scopeKey,catalog:_.catalog,defaultKeys:_.defaultKeys,activeKeys:_.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(g=>{g.addEventListener("click",()=>{const R=g.dataset.pubId||null;t.onSelectPublication(R)})}),e.querySelectorAll("[data-rep-ch]").forEach(g=>{g.addEventListener("click",()=>{const R=g.dataset.repCh;R&&t.onSelectChapter(R)})}),e.querySelectorAll("[data-neraca-view]").forEach(g=>{g.addEventListener("click",()=>{const R=g.dataset.neracaView;R&&t.onSelectNeracaView(R)})}),e.querySelectorAll("[data-print-orient]").forEach(g=>{g.addEventListener("click",()=>{const R=g.dataset.printOrient;R&&v&&t.onSelectPrintOrientation(R)})});const f=e.querySelector('[data-rep-ch][aria-selected="true"]');f&&typeof f.scrollIntoView=="function"&&f.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(g=>{g.addEventListener("click",()=>{t.onSelectTrendIdx(Number(g.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(g=>{g.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(g.dataset.wfIdx??0))})}),(w=e.querySelector("#btn-publish-report"))==null||w.addEventListener("click",()=>{$&&t.onPublish($.id)}),(M=e.querySelector("#btn-print-chapter"))==null||M.addEventListener("click",()=>{v&&t.onTriggerPrint("chapter")}),(I=e.querySelector("#btn-print-all"))==null||I.addEventListener("click",()=>{v&&t.onTriggerPrint("all")}),xe(e)}const oe=document.getElementById("app"),s=ze();let Ya=0,Ja=0,Wa=0,Xa=0,Za=0,Ha=null;function Y(e,a){s.feedback={tone:e,text:a}}function $e(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function ot(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function vn(e){const a=document.getElementById("print-report");if(!a)return;ot();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const i=e==="landscape"?193:280,o=i*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(r=>{const c=r.querySelector(".print-chapter-fit");if(!c)return;const d=Math.max(c.scrollHeight,c.getBoundingClientRect().height);if(d>o&&d>0){const m=Math.max(.48,Math.min(1,(o-2)/d));c.style.transform=`scale(${m.toFixed(4)})`,c.style.transformOrigin="top left",c.style.width=`${(100/m).toFixed(3)}%`,r.style.height=`${i}mm`,r.style.overflow="hidden",r.dataset.printScale=m.toFixed(4)}else r.style.maxHeight=`${i}mm`,r.style.overflow="hidden",r.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function De(e,a){a?s.kpiSlots[e]=a:delete s.kpiSlots[e],$t(s.kpiSlots)}function oa(e){if(e instanceof Oa&&e.status===401){ee(null),s.session=null,s.workspace=null,s.draft=null,s.monOverview=null,s.monPayables=null,s.planData=null,s.planSourceData=null,s.planUploadPreview=null,s.planErpResult=null,s.planCommitModalOpen=!1,s.planDirty=!1,s.repPublication=null,s.unitPopoverOpen=!1,s.monDrawerOpen=!1,s.analystDrawerOpen=!1,Ha=null;const a=document.getElementById("print-report");return a&&(a.innerHTML=""),Y("error",e.detail),F(),!0}return!1}function Be(){const e=Ra(s);if(!e)return;const a=Ye(e);a.includes(s.cycle)||(s.cycle=a[0]),e.periods.length>0&&(s.period=qe(s.period,s.cycle,e.periods))}async function Ka(){if(!s.session||!s.companyId||!s.entityId)return;const e=++Ya;s.monLoading=!0,s.monError=null,F();try{const[a,t]=await Promise.all([ta.getMonitoringOverview(s.companyId,s.entityId,{start_date:s.monStartDate,end_date:s.monEndDate}),ta.getMonitoringPayables(s.companyId,s.entityId,{status:s.monStatusFilter,search:s.monSearch||void 0})]);if(e!==Ya)return;s.monOverview=a,s.monPayables=t;const n=s.monChartMode==="daily"?a.daily_series.length:a.weekly_series.length;s.monChartIdx=Math.max(0,n-1),t.invoices.length>0&&!t.invoices.some(i=>i.invoice_id===s.monSelectedInvoiceId)&&(s.monSelectedInvoiceId=t.invoices[0].invoice_id)}catch(a){if(e!==Ya||oa(a))return;s.monError=a instanceof Error?a.message:"Gagal memuat data pemantauan kas."}finally{e===Ya&&(s.monLoading=!1,F())}}async function xa(e=!1){var t,n,i;if(!s.session||!s.companyId||!s.entityId)return;s.draftDirty&&!e&&Y("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const a=++Xa;s.workLoading=!0,s.workError=null,F();try{const o=await ta.getWorkspace(s.companyId,s.entityId,s.cycle,s.period);if(a!==Xa)return;s.workspace=o,s.draft=xt(o.draft),s.draftDirty=!1,s.conflict409=null,s.simResult=null,s.simError=null,s.lastRun=null,s.repSelectedPubId=null,s.repPublication=null,s.repPubError=null;const r=((n=(t=o.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;s.repTrendIdx=Math.max(0,r-1);const c=o.report.sections.some(m=>m.key==="Ringkasan_Grup");s.analystSubTab==="Ringkasan_Grup"&&!c&&(s.analystSubTab="Laba_Rugi");const d=o.report.sections.find(m=>m.key===s.analystSubTab)??o.report.sections[0];s.selectedRowKey=((i=d==null?void 0:d.rows[0])==null?void 0:i.key)??null}catch(o){if(a!==Xa||oa(o))return;s.workError=o instanceof Error?o.message:"Gagal memuat kertas kerja analis."}finally{a===Xa&&(s.workLoading=!1,F())}}async function Le(e){var t,n;const a=++Za;if(s.repSelectedPubId=e,s.repPubError=null,!e){s.repPublication=null,s.repPubLoading=!1,F();return}s.repPubLoading=!0,F();try{const i=await ta.getPublication(s.companyId,s.entityId,s.cycle,s.period,e);if(a!==Za)return;s.repPublication=i;const o=((n=(t=i.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;s.repTrendIdx=Math.max(0,o-1)}catch(i){if(a!==Za||oa(i))return;s.repPubError=i instanceof Error?i.message:"Gagal memuat edisi terbitan."}finally{a===Za&&(s.repPubLoading=!1,F())}}function rt(e,a,t){const n=e;n[a]=t}function Me(e,a){if(!s.planData)return;const t=s.planData.scenarios.findIndex(n=>n.scenario_key===e.scenario_key);t>=0?s.planData.scenarios[t]=e:s.planData.scenarios.push(e),Array.isArray(a)&&a.length>0&&(s.planData.scenario_comparison=a)}function hn(e){return e?{budget_method:e.budget_method,forecast_method:e.forecast_method,zbb_packages:(e.zbb_packages??[]).map(a=>({...a})),flexible:{...e.flexible??{fixed_opex_monthly_idr:"0.00",variable_opex_pct:"0.00"}},incremental:{...e.incremental??{revenue_uplift_pct:"5.00",opex_inflation_pct:"2.00"}},zbb_total_monthly_idr:e.zbb_total_monthly_idr,zbb_vs_hist_pct:e.zbb_vs_hist_pct}:null}function Fe(e,a){const t=new Set(["driver_based","incremental","zero_based","flexible"]),n=new Set(["driver_based","holt_winters","hybrid","linear_trend","moving_average_3m"]);return e==="budget"?a&&t.has(a)?a:"driver_based":a&&n.has(a)?a:"driver_based"}function ae(){var r,c,d;const e=((r=s.planData)==null?void 0:r.scenarios.find(m=>m.scenario_key===s.planScenarioKey))??((c=s.planData)==null?void 0:c.scenarios[0]);if(!e){s.planDraftDrivers={},s.planDraftMethod=Fe(s.planMode),s.planDraftMethodConfig=null,s.planDraftOverrides={},s.planDirty=!1;return}const a=tt(e,{},(d=s.planData)==null?void 0:d.scored_drivers),t={...e.drivers};for(const m of a)rt(t,m.key,m.value);s.planDraftDrivers=t;const n=hn(e.method_config);s.planDraftMethodConfig=n;const i=e.active_method??(s.planMode==="budget"?n==null?void 0:n.budget_method:n==null?void 0:n.forecast_method)??e.method;s.planDraftMethod=Fe(s.planMode,i);const o={};for(const[m,$]of Object.entries(e.overrides??{}))o[m]={...$};s.planDraftOverrides=o,s.planDirty=!1}function yn(e){const a=!!(e.scored_drivers&&e.scored_drivers.length>0)||"revenue_growth_pct"in e.drivers,t=A(s.planDraftDrivers.revenue_growth_pct)??0,n=A(s.planDraftDrivers.cogs_ratio_pct)??40,i=A(s.planDraftDrivers.opex_change_pct)??2,o=Math.round(A(s.planDraftDrivers.working_capital_days)??-6),r={},c=r,d=e.drivers;for(const[$,S]of Object.entries(d))S!==void 0&&(c[$]=S);if(a)r.revenue_growth_pct=t.toFixed(2),r.cogs_ratio_pct=n.toFixed(2),r.opex_change_pct=i.toFixed(2),r.working_capital_days=String(o),"volume_growth_pct"in d&&(r.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in d&&(r.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in d&&(r.fixed_cost_growth_pct=i.toFixed(2));else if("volume_growth_pct"in c&&(r.volume_growth_pct=t.toFixed(2)),"variable_cost_ratio"in c&&(r.variable_cost_ratio=Math.max(.05,Math.min(.95,n/100)).toFixed(4)),"fixed_cost_growth_pct"in c&&(r.fixed_cost_growth_pct=i.toFixed(2)),"ar_days"in c&&"ap_days"in c){const $=Math.max(0,Math.round(A(r.ap_days)??24)),S=Math.max(0,Math.min(180,$+o));r.ar_days=String(S)}const m={fiscal_year:s.planFiscalYear,cutoff_period:s.planMode==="forecast"?s.planCutoffPeriod:`${s.planFiscalYear}-01`,method:s.planDraftMethod,drivers:r,overrides:s.planDraftOverrides};if(s.planDraftMethodConfig){const $={budget_method:s.planDraftMethodConfig.budget_method,forecast_method:s.planDraftMethodConfig.forecast_method,zbb_packages:s.planDraftMethodConfig.zbb_packages.map(S=>({key:S.key,label:S.label,coa_code:S.coa_code,monthly_idr:S.monthly_idr,justification:S.justification})),flexible:{...s.planDraftMethodConfig.flexible},incremental:{...s.planDraftMethodConfig.incremental}};m.method_config=$}return a&&(m.plan_mode=s.planMode,m.cadence=s.planCadence),m}async function va(){if(!s.session||!s.companyId||!s.entityId)return;const e=++Ja;s.planLoading=!0,s.planError=null,F();try{const a=await ta.getPlanning(s.companyId,s.entityId,{fiscal_year:s.planFiscalYear,cutoff_period:s.planMode==="forecast"?s.planCutoffPeriod:void 0,plan_mode:s.planMode,cadence:s.planCadence});if(e!==Ja)return;if(s.planData=a,a.fiscal_year&&(s.planFiscalYear=a.fiscal_year),s.planMode==="forecast"&&a.cutoff_period&&(s.planCutoffPeriod=a.cutoff_period),!a.scenarios.some(t=>t.scenario_key===s.planScenarioKey)&&a.scenarios[0]){const t=a.scenarios[0].scenario_key;(t==="base"||t==="upside"||t==="downside")&&(s.planScenarioKey=t)}ae()}catch(a){if(e!==Ja||oa(a))return;s.planError=a instanceof Error?a.message:"Gagal memuat ruang kerja Anggaran dan Prakiraan."}finally{e===Ja&&(s.planLoading=!1,F())}}async function Ta(){if(!s.session||!s.companyId||!s.entityId)return;const e=++Wa;s.planSourceLoading=!0,F();try{const a=await ta.getSources(s.companyId,s.entityId);if(e!==Wa)return;s.planSourceData=a}catch(a){if(e!==Wa||oa(a))return;Y("warn",a instanceof Error?a.message:"Gagal memuat status sumber data aktual.")}finally{e===Wa&&(s.planSourceLoading=!1,F())}}async function Ie(){s.activeTab==="monitoring"?await Ka():s.activeTab==="planning"?await Promise.all([va(),Ta()]):await xa(!0)}function be(){s.draftDirty||(s.draftDirty=!0,oe.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function ct(){var a;const e=s.monSelectedInvoiceId;if(e){const t=oe.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function dt(){var a;const e=s.selectedRowKey;if(e){const t=oe.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function me(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}const se={async onLogin(e,a){s.feedback=null;try{const t=await ta.login({username:e,password:a});s.session=t.session;const n=t.session.scopes[0];if(!n){Y("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),F();return}s.companyId=n.company_id,s.entityId=n.entity_id,Be(),s.activeTab="monitoring",Ha=null,Y("ok",`Selamat datang, ${t.session.full_name}.`),F(),await Ie()}catch(t){Y("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),F()}},async onLogout(){try{await ta.logout()}catch{}ee(null),Object.assign(s,ze()),Ha=null;const e=document.getElementById("print-report");e&&(e.innerHTML=""),Y("info","Anda telah keluar dari sesi veriFAT Web."),F()},onSelectTab(e){s.activeTab=e,s.unitPopoverOpen=!1,s.monDrawerOpen=!1,s.analystDrawerOpen=!1,s.planCommitModalOpen=!1,s.feedback=null,F(),e==="monitoring"&&!s.monOverview?Ka():e==="planning"?(s.planData||va(),s.planSourceData||Ta()):(e==="analyst"||e==="reporting")&&!s.workspace&&xa(!0)},onSelectEntity(e,a){s.companyId=e,s.entityId=a,s.unitPopoverOpen=!1,s.monDrawerOpen=!1,s.analystDrawerOpen=!1,s.planCommitModalOpen=!1,Be(),s.monOverview=null,s.monPayables=null,s.planData=null,s.planSourceData=null,s.planUploadPreview=null,s.planErpResult=null,s.planDirty=!1,s.workspace=null,s.draft=null,s.repPublication=null,s.repSelectedPubId=null,s.feedback=null,F(),Ie()},onSelectCycle(e){s.cycle=e,s.unitPopoverOpen=!1,s.analystDrawerOpen=!1;const a=Ra(s);a&&a.periods.length>0&&(s.period=qe(s.period,e,a.periods)),s.workspace=null,s.draft=null,s.repPublication=null,s.repSelectedPubId=null,F(),(s.activeTab==="analyst"||s.activeTab==="reporting")&&xa(!0)},onSelectPeriod(e){s.period=e,s.analystDrawerOpen=!1,s.workspace=null,s.draft=null,s.repPublication=null,s.repSelectedPubId=null,F(),(s.activeTab==="analyst"||s.activeTab==="reporting")&&xa(!0)},onToggleUnitPopover(e){var a;s.unitPopoverOpen=e,Je(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleMobileSheet(e){var a,t;s.mobileSheetOpen=e,wt(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()}},Ca={onReloadWorkspace:xa,onSelectSubTab(e){var t,n;s.analystSubTab=e,s.analystDrawerOpen=!1;const a=(t=s.workspace)==null?void 0:t.report.sections.find(i=>i.key===e);a&&(s.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),F()},onSelectComparator(e){s.comparator=e,F()},onSelectRow(e){var a;s.selectedRowKey=e,s.analystDrawerOpen=!0,Ia(s,Ca,!0)||F(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;s.analystDrawerOpen=!0,Ia(s,Ca,!0)||F(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){s.analystDrawerOpen=!1,Ia(s,Ca,!1)||F(),dt()},onSelectLedgerIdx(e){s.selectedLedgerIdx=e,Ia(s,Ca,!0)||F()},onUpdateRowNote(e,a,t){if(!s.draft)return;const n=s.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,s.draft.row_notes[e]=n,be()},onUpdateGeneralNotes(e){s.draft&&(s.draft.notes=e,be())},onAddCorrection(e){if(!s.draft)return;const a=s.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?s.draft.corrections[a]=e:s.draft.corrections.push(e),s.draftDirty=!0,Y("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),F()},onRemoveCorrection(e){s.draft&&(s.draft.corrections.splice(e,1),s.draftDirty=!0,F())},onUpdateCandidate(e,a,t){if(!s.draft)return;const n=s.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},s.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(s.draftDirty=!0,F()):be()},async onAnalyzeFindings(e){if(!(!s.workspace||!s.draft)){e?s.analyzingFindings=!0:s.analyzingAllFindings=!0,F();try{const a=await ta.analyzeFindings(s.companyId,s.entityId,s.cycle,s.period,e);let t=0;if(a.findings)for(const[n,i]of Object.entries(a.findings))Array.isArray(i)&&(s.draft.findings[n]=me(i),t+=1);else a.section&&Array.isArray(a.candidates)?(s.draft.findings[a.section]=me(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(s.draft.findings[e]=me(a.candidates),t=1);t>0?(s.draftDirty=!0,Y("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):Y("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(oa(a))return;Y("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{s.analyzingFindings=!1,s.analyzingAllFindings=!1,F()}}},async onSaveDraft(){if(!(!s.workspace||!s.draft))try{const e=await ta.saveDraft(s.companyId,s.entityId,s.cycle,s.period,{expected_revision:s.workspace.revision,source_stamp:s.workspace.source_stamp,draft:s.draft});s.workspace.revision=e.revision,s.draftDirty=!1,s.conflict409=null,Y("ok",`Draf revisi ${e.revision} tersimpan.`),F()}catch(e){if(oa(e))return;if(e instanceof Oa&&e.status===409){s.conflict409=e.detail,Y("error",e.detail),F();return}Y("error",e instanceof Error?e.message:"Gagal menyimpan draf."),F()}},async onRunSimulation(e){s.simLoading=!0,s.simError=null,F();try{const a=await ta.simulate(s.companyId,s.entityId,s.cycle,s.period,{assumptions:e});s.simResult=a,s.draft&&(s.draft.simulation={...e},s.draftDirty=!0),Y("ok",`Simulasi untuk cakupan ${a.scope} selesai dihitung.`)}catch(a){if(oa(a))return;s.simError=a instanceof Error?a.message:"Gagal menjalankan simulasi."}finally{s.simLoading=!1,F()}},onTogglePdf(e){s.pdfPref=e,Y("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),F()},async onApproveCorrections(){if(s.workspace)try{const e=await ta.approveCorrections(s.companyId,s.entityId,s.cycle,s.period,{expected_revision:s.workspace.revision,source_stamp:s.workspace.source_stamp});Y("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),await xa(!0)}catch(e){if(oa(e))return;Y("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),F()}},async onRunChecks(){if(s.workspace)try{const e=await ta.runChecks(s.companyId,s.entityId,s.cycle,s.period,{expected_revision:s.workspace.revision,pdf:s.pdfPref,source_stamp:s.workspace.source_stamp});s.lastRun=e,s.workspace.report=e.report,Y(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),F()}catch(e){if(oa(e))return;Y("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),F()}},onOpenReporting(){se.onSelectTab("reporting")}};function kn(e){if(s.activeTab==="monitoring"){Kt(e,s,{onReload:Ka,async onDateRangeChange(a,t){s.monDateError=null,s.monStartDate=a,s.monEndDate=t,await Ka()},onDateValidationError(a){s.monDateError=a,F()},onChartModeChange(a){var n,i;s.monChartMode=a;const t=a==="daily"?((n=s.monOverview)==null?void 0:n.daily_series.length)??0:((i=s.monOverview)==null?void 0:i.weekly_series.length)??0;s.monChartIdx=Math.max(0,t-1),F()},onSelectChartIdx(a){s.monChartIdx=a,F()},async onFilterPayables(a,t){s.monStatusFilter=a,s.monSearch=t,await Ka()},onSelectInvoice(a){var t;s.monSelectedInvoiceId=a,s.monDrawerOpen=!0,he(s)||F(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){s.monDrawerOpen=!1,he(s)||F(),ct()},onChangeKpiSlots:De});return}if(s.activeTab==="planning"){en(e,s,{onReload:async()=>{await Promise.all([va(),Ta()])},async onSelectMode(a){s.planMode=a,s.planCommitModalOpen=!1,s.feedback=null,await va()},async onSelectFiscalYear(a){s.planFiscalYear=a;const t=s.planCutoffPeriod.slice(5,7)||"09";s.planCutoffPeriod=`${a}-${t}`,s.planCommitModalOpen=!1,await va()},async onSelectCutoff(a){s.planCutoffPeriod=a,await va()},async onSelectCadence(a){s.planCadence=a,await va()},onSelectScenario(a){s.planScenarioKey=a,ae(),F()},onToggleDock(a){s.planDockOpen=a,F()},onSelectDockTab(a){s.planDockTab=a,F(),a==="sources"&&!s.planSourceData&&Ta()},onToggleGroup(a){s.planCollapsedGroups[a]=!s.planCollapsedGroups[a],F()},onChangeDriver(a,t){rt(s.planDraftDrivers,a,t),s.planDirty=!0},onSelectMethod(a){s.planDraftMethod=a,s.planDraftMethodConfig&&(s.planMode==="budget"?s.planDraftMethodConfig.budget_method=a:s.planDraftMethodConfig.forecast_method=a),s.planDirty=!0,F()},onChangeZbbPackage(a,t,n){if(!s.planDraftMethodConfig)return;const i=s.planDraftMethodConfig.zbb_packages.find(o=>o.key===a);if(i){if(t==="monthly_idr"){const o=A(n);if(o===null)return;i.monthly_idr=Math.max(0,o*1e6).toFixed(2);const r=s.planDraftMethodConfig.zbb_packages.reduce((c,d)=>c+(A(d.monthly_idr)??0),0);s.planDraftMethodConfig.zbb_total_monthly_idr=r.toFixed(2)}else i.justification=n.slice(0,180);s.planDirty=!0}},onChangeFlexibleConfig(a,t){if(!s.planDraftMethodConfig)return;const n=A(t);n!==null&&(a==="fixed_opex_monthly_idr"?s.planDraftMethodConfig.flexible.fixed_opex_monthly_idr=Math.max(0,n*1e6).toFixed(2):s.planDraftMethodConfig.flexible.variable_opex_pct=Math.max(0,Math.min(75,n)).toFixed(2),s.planDirty=!0)},onChangeIncrementalConfig(a,t){if(!s.planDraftMethodConfig)return;const n=A(t);n!==null&&(s.planDraftMethodConfig.incremental[a]=Math.max(-50,Math.min(100,n)).toFixed(2),s.planDirty=!0)},onChangeCellOverride(a,t,n){const i=A(n);if(i===null)return;const o=(i*1e6).toFixed(2),r=s.planDraftOverrides[a]??{};s.planDraftOverrides[a]={...r,[t]:o},s.planDirty=!0,F()},async onSaveScenario(){var t,n;const a=((t=s.planData)==null?void 0:t.scenarios.find(i=>i.scenario_key===s.planScenarioKey))??((n=s.planData)==null?void 0:n.scenarios[0]);if(a){s.planSaving=!0,F();try{const i=yn(a),o=await ta.savePlanningScenario(s.companyId,s.entityId,s.planScenarioKey,i);Me(o.scenario,o.scenario_comparison),ae(),Y("ok",`Draf skenario ${a.scenario_name} berhasil disimpan dan dihitung ulang.`)}catch(i){if(oa(i))return;Y("error",i instanceof Error?i.message:"Gagal menyimpan draf perencanaan.")}finally{s.planSaving=!1,F()}}},async onAutoFill(a,t,n){var i,o,r;s.planSaving=!0,F();try{const c=!!((o=(i=s.planData)==null?void 0:i.scored_drivers)!=null&&o.length||(r=s.planData)!=null&&r.plan_mode),d={fiscal_year:s.planFiscalYear,cutoff_period:s.planMode==="forecast"?s.planCutoffPeriod:`${s.planFiscalYear}-01`,strategy:a,growth_pct:t,opex_growth_pct:n};c&&(d.plan_mode=s.planMode,d.cadence=s.planCadence),s.planDraftMethodConfig&&(d.method_config={budget_method:s.planDraftMethodConfig.budget_method,forecast_method:s.planDraftMethodConfig.forecast_method,zbb_packages:s.planDraftMethodConfig.zbb_packages.map(S=>({key:S.key,label:S.label,coa_code:S.coa_code,monthly_idr:S.monthly_idr,justification:S.justification})),flexible:{...s.planDraftMethodConfig.flexible},incremental:{...s.planDraftMethodConfig.incremental}});const m=await ta.autoFillPlanningScenario(s.companyId,s.entityId,s.planScenarioKey,d);Me(m.scenario,m.scenario_comparison),ae();const $=m.scenario.summary.active_forecast_months;Y("ok",`Isi cepat (${m.strategy}) selesai diterapkan pada ${$} bulan.`)}catch(c){if(oa(c))return;Y("error",c instanceof Error?c.message:"Gagal menjalankan isi cepat.")}finally{s.planSaving=!1,F()}},onToggleCommitModal(a){var t;s.planCommitModalOpen=a,F(),a&&((t=document.getElementById("inp-commit-note"))==null||t.focus())},async onCommitVersion(a,t){s.planSaving=!0,F();try{const n=await ta.commitPlanningScenario(s.companyId,s.entityId,s.planScenarioKey,{fiscal_year:s.planFiscalYear,cutoff_period:s.planMode==="forecast"?s.planCutoffPeriod:`${s.planFiscalYear}-01`,basis_type:a,note:t||void 0});s.planCommitModalOpen=!1,s.workspace=null,Y("ok",a==="budget"?`Anggaran Resmi FY ${s.planFiscalYear} Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`:`Prakiraan Resmi Versi ${n.version_no} ditetapkan (${n.rows_written} pos).`),await va()}catch(n){if(oa(n))return;Y("error",n instanceof Error?n.message:"Gagal menetapkan versi resmi.")}finally{s.planSaving=!1,F()}},async onUpdateSourceMode(a){try{await ta.updateSourceMode(s.companyId,s.entityId,{source_type:a}),Y("ok",`Mode sumber data aktual diperbarui ke ${a}.`),await Ta()}catch(t){if(oa(t))return;Y("error",t instanceof Error?t.message:"Gagal mengganti mode sumber data."),F()}},async onUploadPreview(a,t,n,i,o){try{const r=await ta.uploadSourcePreview(s.companyId,s.entityId,{filename:a,source_format:t,default_period_id:n,content_text:i,content_base64:o});s.planUploadPreview=r,Y(r.ready_to_commit?"ok":"warn",`Pratinjau ${r.filename}: ${r.valid_row_count} baris valid, ${r.unmapped_row_count} belum terpetakan.`),F()}catch(r){if(oa(r))return;Y("error",r instanceof Error?r.message:"Gagal memproses pratinjau berkas."),F()}},async onCommitUpload(a){try{const t=await ta.commitSourceUpload(s.companyId,s.entityId,a,{allow_partial:!1});s.planUploadPreview=null;const n=t.rows_written??t.valid_row_count??0;Y("ok",`Berkas aktual disimpan (${n} baris ke DuckDB).`),await Promise.all([Ta(),va()])}catch(t){if(oa(t))return;Y("error",t instanceof Error?t.message:"Gagal menyimpan berkas aktual."),F()}},async onSyncErp(a){try{const t=await ta.syncErpSource(s.companyId,s.entityId,{source_type:a,action:"check_connection"});s.planErpResult=t,Y("info",t.message),F()}catch(t){if(oa(t))return;Y("error",t instanceof Error?t.message:"Gagal menguji koneksi ERP."),F()}}});return}if(s.activeTab==="analyst"){Mt(e,s,Ca);return}gn(e,s,{onSelectChapter(a){s.repChapter=a,F()},onSelectNeracaView(a){s.repNeracaView=a,F()},onSelectPrintOrientation(a){s.printOrientation=a,$e(a),F()},onChangeKpiSlots:De,onSelectPublication:Le,async onPublish(a){if(s.workspace)try{const t=await ta.publish(s.companyId,s.entityId,s.cycle,s.period,{expected_revision:s.workspace.revision,run_id:a});await xa(!0),await Le(t.id),Y("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),F()}catch(t){if(oa(t))return;Y("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),F()}},onSelectTrendIdx(a){s.repTrendIdx=a,F()},onSelectWaterfallIdx(a){s.repWaterfallIdx=a,F()},onTriggerPrint(a){$e(s.printOrientation),fn(s,a)&&(vn(s.printOrientation),window.print())}})}function F(){const e=!!s.session&&Ha!==s.activeTab;Ha=s.session?s.activeTab:null,Tt(oe,s,se,kn,e)}document.addEventListener("click",e=>{if(!s.unitPopoverOpen)return;const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(s.unitPopoverOpen=!1,Je(!1))});document.addEventListener("keydown",e=>{var a,t;if(e.key==="Escape"){if(s.unitPopoverOpen){se.onToggleUnitPopover(!1);return}if(s.monDrawerOpen){s.monDrawerOpen=!1,he(s)||F(),ct();return}if(s.analystDrawerOpen){s.analystDrawerOpen=!1,Ia(s,Ca,!1)||F(),dt();return}if(s.planCommitModalOpen){s.planCommitModalOpen=!1,F(),(a=document.getElementById("btn-open-plan-commit"))==null||a.focus();return}if(s.planDockOpen){s.planDockOpen=!1,F(),(t=document.getElementById("btn-toggle-plan-dock"))==null||t.focus();return}s.mobileSheetOpen&&se.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{ot()});$e(s.printOrientation);F();
