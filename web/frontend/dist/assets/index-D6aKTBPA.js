var Va=Object.defineProperty;var za=(e,a,t)=>a in e?Va(e,a,{enumerable:!0,configurable:!0,writable:!0,value:t}):e[a]=t;var Ze=(e,a,t)=>za(e,typeof a!="symbol"?a+"":a,t);(function(){const a=document.createElement("link").relList;if(a&&a.supports&&a.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))n(i);new MutationObserver(i=>{for(const s of i)if(s.type==="childList")for(const o of s.addedNodes)o.tagName==="LINK"&&o.rel==="modulepreload"&&n(o)}).observe(document,{childList:!0,subtree:!0});function t(i){const s={};return i.integrity&&(s.integrity=i.integrity),i.referrerPolicy&&(s.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?s.credentials="include":i.crossOrigin==="anonymous"?s.credentials="omit":s.credentials="same-origin",s}function n(i){if(i.ep)return;i.ep=!0;const s=t(i);fetch(i.href,s)}})();class Ce extends Error{constructor(t,n){super(n);Ze(this,"status");Ze(this,"detail");this.name="ApiError",this.status=t,this.detail=n}}const Wa="/api/v1";let sa=null;const Be=new Map,ea=new Set;function Ge(e){sa=e,e||Be.clear()}function Ya(e){const a=Be.get(e);if(a)return a;const t=typeof crypto<"u"&&typeof crypto.randomUUID=="function"?crypto.randomUUID():`vf-${Date.now()}-${Math.random().toString(36).slice(2,12)}`;return Be.set(e,t),t}function Ja(e){return e===401?"Sesi tidak sah atau sudah kedaluwarsa. Silakan masuk kembali.":e===403?"Anda tidak memiliki izin untuk mengakses tindakan ini.":e===404?"Data yang diminta tidak ditemukan.":e===409?"Terjadi konflik revisi atau sumber data berubah. Periksa sebelum menyimpan.":e===422?"Masukan belum memenuhi ketentuan validasi atau masih tertahan.":e===503?"Sumber data sedang dibaca atau belum siap. Ulangi beberapa saat lagi.":`Permintaan gagal dengan kode status ${e}.`}async function ie(e,a={}){const{method:t="GET",body:n,auth:i=!0,idempotencySlot:s,lockKey:o}=a;if(o){if(ea.has(o))throw new Ce(409,"Permintaan sebelumnya masih diproses. Tunggu hingga selesai.");ea.add(o)}try{const c={Accept:"application/json"};n!==void 0&&(c["Content-Type"]="application/json"),i&&sa&&(c.Authorization=`Bearer ${sa}`),s&&(c["Idempotency-Key"]=Ya(s));let u;try{u=await fetch(`${Wa}${e}`,{method:t,headers:c,body:n!==void 0?JSON.stringify(n):void 0})}catch{throw new Ce(0,"Koneksi ke server veriFAT terputus. Periksa jaringan lalu coba lagi.")}let f=null;try{f=await u.json()}catch{f=null}if(!u.ok){const _=f&&typeof f=="object"&&"detail"in f&&typeof f.detail=="string"?f.detail:Ja(u.status);throw s&&u.status!==503&&u.status<500&&Be.delete(s),new Ce(u.status,_)}return s&&Be.delete(s),f}finally{o&&ea.delete(o)}}function de(e,a,t,n){return`/work/${encodeURIComponent(e)}/${encodeURIComponent(a)}/${encodeURIComponent(t)}/${encodeURIComponent(n)}`}const oe={async login(e){const a=await ie("/auth/login",{method:"POST",body:e,auth:!1,lockKey:"auth:login"});return Ge(a.access_token),a},async logout(){try{return await ie("/auth/logout",{method:"POST",lockKey:"auth:logout"})}finally{Ge(null)}},getSession(){return ie("/session")},getMonitoringOverview(e,a,t){const n=new URLSearchParams;t!=null&&t.start_date&&n.set("start_date",t.start_date),t!=null&&t.end_date&&n.set("end_date",t.end_date);const i=n.toString()?`?${n.toString()}`:"";return ie(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/overview${i}`)},getMonitoringPayables(e,a,t){const n=new URLSearchParams;t!=null&&t.status&&n.set("status",t.status),t!=null&&t.search&&n.set("search",t.search);const i=n.toString()?`?${n.toString()}`:"";return ie(`/monitoring/${encodeURIComponent(e)}/${encodeURIComponent(a)}/payables${i}`)},getWorkspace(e,a,t,n){return ie(de(e,a,t,n))},saveDraft(e,a,t,n,i){return ie(`${de(e,a,t,n)}/draft`,{method:"PUT",body:i,lockKey:"work:draft"})},approveCorrections(e,a,t,n,i){const s=`approve:${e}:${a}:${t}:${n}:${i.expected_revision}`;return ie(`${de(e,a,t,n)}/approve`,{method:"POST",body:i,idempotencySlot:s,lockKey:"work:approve"})},simulate(e,a,t,n,i){return ie(`${de(e,a,t,n)}/simulate`,{method:"POST",body:i,lockKey:"work:simulate"})},analyzeFindings(e,a,t,n,i){const s=i?{section:i}:{};return ie(`${de(e,a,t,n)}/analyze-findings`,{method:"POST",body:s,lockKey:i?`work:analyze:${i}`:"work:analyze:all"})},runChecks(e,a,t,n,i){const s=`run:${e}:${a}:${t}:${n}:${i.expected_revision}:${i.pdf}`;return ie(`${de(e,a,t,n)}/runs`,{method:"POST",body:i,idempotencySlot:s,lockKey:"work:run"})},publish(e,a,t,n,i){const s=`publish:${e}:${a}:${t}:${n}:${i.run_id}`;return ie(`${de(e,a,t,n)}/publish`,{method:"POST",body:i,idempotencySlot:s,lockKey:"work:publish"})},getPublication(e,a,t,n,i){return ie(`${de(e,a,t,n)}/publications/${encodeURIComponent(i)}`)}},Xa=["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"],Sa=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];function l(e){return(e==null?"":String(e)).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;")}function D(e){if(e==null||e===""||e==="n.a.")return null;const a=typeof e=="number"?e:Number(String(e).trim());return Number.isFinite(a)?a:null}function Ye(e,a=2){const t=a===0?Math.round(e):Number(e.toFixed(a)),[n,i]=String(t).split("."),s=n.replace(/\B(?=(\d{3})+(?!\d))/g,".");return!i||/^0+$/.test(i)?s:`${s},${i.replace(/0+$/,"")}`}function K(e,a=!1){const t=D(e);return t===null?"n.a.":Math.abs(t)<.005?"Rp 0":`${t<0?"-Rp ":a?"+Rp ":"Rp "}${Ye(Math.abs(t),2)}`}function Je(e,a=!1,t="%"){const n=D(e);if(n===null)return"n.a.";const i=t==="%"?"%":` ${t}`;return Math.abs(n)<.005?`0${i}`:`${n<0?"-":a?"+":""}${Ye(Math.abs(n),2)}${i}`}function Z(e,a=!1,t="%"){return Je(e,a,t==="poin persentase"?"pp":t)}const ba=new Set(["GRP-5000","GRP-5100","GRP-5900","GRP-6100","OPEX-EXT","GRP-6900","GRP-7100","TX-PPH","TX-TTC","CF-BURN","BS-AP-EXT","BS-TL","BS-LTD","BS-TAX"]);function ue(e){return e?typeof e=="string"?!ba.has(e):typeof e.higher_is_better=="boolean"?e.higher_is_better:!ba.has(e.key):!0}function la(e,a=!1){const t=D(e);return t===null?"n.a.":Math.abs(t)<.05?"0 hari":`${t<0?"-":a?"+":""}${Ye(Math.abs(t),1)} hari`}function G(e,a,t=!1){const n=D(e);return n===null?"n.a.":a==="IDR"||a==="Rp"?K(n,t):a==="%"||a==="poin persentase"?Je(n,t,a):a==="hari"?la(n,t):`${n<0?"-":t&&n>0?"+":""}${Ye(Math.abs(n),2)}`}function ne(e,a,t=!0){const n=D(e);return n===null?"val-na":a?n>.004?t?"is-versus vs-pos":"is-versus vs-neg":n<-.004?t?"is-versus vs-neg":"is-versus vs-pos":"":""}function xa(e,a=!1){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],i=Number(t[2])-1;return`${a?Sa[i]:Xa[i]} ${n}`}const Qa={1:"Jan s.d. Mar",2:"Apr s.d. Jun",3:"Jul s.d. Sep",4:"Okt s.d. Des"};function Ue(e,a){const t=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(!t)return e;const n=t[1],i=Number(t[2]);if(a==="monthly")return xa(e);if(a==="quarterly"){const s=Math.ceil(i/3);return`Q${s} ${n} (${Qa[s]})`}return`FY ${n} (Jan s.d. Des ${n})`}function _a(e,a){const t=Array.from(new Set(e)).filter(i=>/^(\d{4})-(0[1-9]|1[0-2])$/.test(i)).sort((i,s)=>s.localeCompare(i));return a==="monthly"?t.map(i=>({value:i,label:xa(i)})):a==="quarterly"?t.filter(s=>{const o=Number(s.slice(5,7));return o===3||o===6||o===9||o===12}).map(s=>({value:s,label:Ue(s,"quarterly")})):t.filter(i=>i.endsWith("-12")).map(i=>({value:i,label:Ue(i,"annual")}))}function wa(e,a,t){const n=_a(t,a);if(n.length===0||n.some(s=>s.value===e))return e;const i=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(e);if(i){const s=i[1],o=Number(i[2]);if(a==="quarterly"){const c=String(Math.ceil(o/3)*3).padStart(2,"0"),u=`${s}-${c}`;if(n.some(f=>f.value===u))return u}else if(a==="annual"){const c=`${s}-12`;if(n.some(u=>u.value===c))return c}}return n[0].value}function qe(e){return e==="monthly"?"Bulanan":e==="quarterly"?"Triwulanan":"Tahunan"}function se(e){if(!e)return"n.a.";const a=/^(\d{4})-(\d{2})-(\d{2})/.exec(e);if(!a)return e;const t=Number(a[2])-1;return t<0||t>11?e:`${Number(a[3])} ${Sa[t]} ${a[1]}`}function ma(e){return e==="green"?{text:"Aman",badgeClass:"is-ok"}:e==="amber"?{text:"Waspada",badgeClass:"is-warn"}:{text:"Kritis",badgeClass:"is-danger"}}const ra="verifat_kpi_slots_v1",Za='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',et='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 6.5A5 5 0 1 1 4.1 11.2M3.5 3.2V6.5H6.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';function at(){try{const e=window.localStorage.getItem(ra);if(!e)return{};const a=JSON.parse(e);if(!a||typeof a!="object"||Array.isArray(a))return{};const t={};for(const[n,i]of Object.entries(a))if(Array.isArray(i)){const s=i.filter(o=>typeof o=="string"&&o.length>0);s.length>0&&(t[n]=s)}return t}catch{return{}}}function tt(e){try{if(Object.keys(e).length===0){window.localStorage.removeItem(ra);return}window.localStorage.setItem(ra,JSON.stringify(e))}catch{}}function da(e,a,t,n,i=4){const s=new Set(t.map(f=>f.key)),o=Math.min(i,t.length),c=[],u=f=>{c.length<o&&s.has(f)&&!c.includes(f)&&c.push(f)};for(const f of e[a]??[])u(f);for(const f of n)u(f);for(const f of t)u(f.key);return c}function nt(e,a,t){const n=[...e];if(a<0||a>=n.length)return{nextKeys:n,swappedIdx:null};const i=n[a];if(i===t)return{nextKeys:n,swappedIdx:null};const s=n.indexOf(t);return s>=0?(n[a]=t,n[s]=i,{nextKeys:n,swappedIdx:s}):(n[a]=t,{nextKeys:n,swappedIdx:null})}function Pa(e){return`
    <div class="kpi-hero-head">
      <span class="kpi-hero-title">${l(e.title)}</span>
      ${e.badgeText?`<div class="kpi-hero-head-right"><span class="kpi-hero-badge ${e.badgeClass??""}">${l(e.badgeText)}</span></div>`:""}
    </div>
    <div class="kpi-num kpi-hero-num">${l(e.valueText)}</div>
    <div class="kpi-foot kpi-hero-foot">${e.footHtml}</div>
  `}function Ta(e,a){const t=a[0];return e.map(n=>{const i=n.key===t,s=!i&&a.includes(n.key),o=i?"Aktif":s?"Tukar":"";return`
        <button
          type="button"
          class="kpi-back-opt ${i?"is-active":""}"
          role="option"
          aria-selected="${i}"
          data-kpi-back-pick="${l(n.key)}"
        >
          <span class="kpi-back-opt-top">
            <span class="kpi-back-opt-lbl">${l(n.shortTitle??n.title)}</span>
            ${o?`<span class="kpi-back-opt-tag ${i?"is-active":""}">${o}</span>`:""}
          </span>
          <span class="kpi-back-opt-val">${l(n.valueText)}</span>
        </button>
      `}).join("")}function Ra(e){const a=e.shortTitle??e.title;return`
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
  `}function La(e,a,t){const n=new Map(a.map(c=>[c.key,c])),i=t.map(c=>n.get(c)).filter(c=>!!c);if(i.length===0)return"";const[s,...o]=i;return`
    <div class="kpi-split-60-40" data-kpi-scope="${l(e)}">
      <div class="hero-flip-scene" data-kpi-hero-scene="${l(e)}">
        <div class="hero-flip-inner" data-kpi-hero-inner>
          <div
            class="kpi-hero-card hero-flip-face hero-flip-front"
            role="button"
            tabindex="0"
            aria-expanded="false"
            aria-label="Ubah metrik utama: ${l(s.title)}"
            data-kpi-slot="0"
          >
            ${Pa(s)}
          </div>
          <div class="kpi-hero-back hero-flip-face" aria-hidden="true">
            <div class="kpi-back-grid" role="listbox" aria-label="Pilihan metrik kartu utama" data-kpi-back-grid>
              ${Ta(a,t)}
            </div>
            <div class="kpi-back-rail">
              <button type="button" class="kpi-back-icon-btn" data-kpi-close="hero" aria-label="Tutup" title="Tutup">${Za}</button>
              <button type="button" class="kpi-back-icon-btn" data-kpi-reset="hero" aria-label="Atur Ulang Bawaan" title="Atur Ulang Bawaan">${et}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="kpi-compact-stack">
        ${o.map((c,u)=>{const f=u+1;return`
              <div class="kpi-compact-slot" data-kpi-slot-wrap="${f}">
                <button
                  type="button"
                  class="kpi-compact-row"
                  data-kpi-slot="${f}"
                  aria-haspopup="listbox"
                  aria-expanded="false"
                  aria-label="Ubah metrik: ${l(c.shortTitle??c.title)}"
                >
                  ${Ra(c)}
                </button>
              </div>
            `}).join("")}
      </div>
    </div>
  `}let ye=null;function Aa(e){ye&&(ye(),ye=null);const a=e.root.querySelector(`[data-kpi-scope="${CSS.escape(e.scopeKey)}"]`);if(!a)return;const t=new Map(e.catalog.map(p=>[p.key,p]));let n=[...e.activeKeys],i=null,s=null,o=null;const c=a.querySelector("[data-kpi-hero-inner]"),u=a.querySelector('[data-kpi-slot="0"]'),f=a.querySelector(".kpi-hero-back"),_=a.querySelector("[data-kpi-back-grid]"),x=p=>{p&&(p.classList.remove("is-swapped"),p.offsetWidth,p.classList.add("is-swapped"),window.setTimeout(()=>p.classList.remove("is-swapped"),480))},g=p=>{!c||!u||!f||(c.classList.toggle("is-flipped",p),u.setAttribute("aria-expanded",String(p)),f.setAttribute("aria-hidden",String(!p)))},b=()=>{if(i!==null){const p=a.querySelector(`[data-kpi-slot="${i}"]`);p==null||p.setAttribute("aria-expanded","false")}i=null,s&&(s.remove(),s=null),o&&(o.remove(),o=null)},m=p=>{const d=t.get(n[0]);u&&d&&(u.innerHTML=Pa(d),u.setAttribute("aria-label",`Ubah metrik utama: ${d.title}`)),_&&(_.innerHTML=Ta(e.catalog,n));for(let w=1;w<n.length;w+=1){const k=a.querySelector(`[data-kpi-slot="${w}"]`),A=t.get(n[w]);k&&A&&(k.innerHTML=Ra(A),k.setAttribute("aria-label",`Ubah metrik: ${A.shortTitle??A.title}`))}for(const w of p)x(w===0?u:a.querySelector(`[data-kpi-slot="${w}"]`))},h=(p,d,w)=>{const{nextKeys:k,swappedIdx:A}=nt(n,p,d),j=k.some((T,B)=>T!==n[B]);n=k,j&&(e.onChangeSlots(e.scopeKey,[...n]),m(A!==null?[p,A]:[p])),w?g(!1):b()},P=p=>{const d=da({},e.scopeKey,e.catalog,e.defaultKeys,n.length);n=d,e.onChangeSlots(e.scopeKey,null),m(d.map((w,k)=>k)),p?g(!1):b()},$=p=>{if(g(!1),i===p){b();return}b();const d=a.querySelector(`[data-kpi-slot-wrap="${p}"]`),w=a.querySelector(`[data-kpi-slot="${p}"]`);if(!d||!w)return;i=p,w.setAttribute("aria-expanded","true");const k=n[p],A=e.catalog.map(j=>{const T=j.key===k,B=!T&&n.includes(j.key),E=T?"Aktif":B?"Tukar":"";return`
          <button
            type="button"
            class="kpi-pop-opt ${T?"is-active":""}"
            role="option"
            aria-selected="${T}"
            data-kpi-pop-pick="${l(j.key)}"
          >
            <span class="kpi-pop-opt-left">
              <span class="kpi-pop-opt-lbl">${l(j.shortTitle??j.title)}</span>
              ${E?`<span class="kpi-pop-tag ${T?"is-active":""}">${E}</span>`:""}
            </span>
            <span class="kpi-pop-opt-val">${l(j.valueText)}</span>
          </button>
        `}).join("");o=document.createElement("div"),o.className="kpi-popover-backdrop",o.addEventListener("click",()=>b()),document.body.appendChild(o),s=document.createElement("div"),s.className="kpi-popover",s.setAttribute("role","dialog"),s.setAttribute("aria-label","Pilih variabel kartu"),s.innerHTML=`
      <div class="kpi-pop-head">
        <span class="kpi-pop-title">Pilih Variabel</span>
        <div class="kpi-pop-head-actions">
          <button type="button" class="kpi-pop-reset" data-kpi-reset="pop">Atur Ulang Bawaan</button>
          <button type="button" class="kpi-pop-close" data-kpi-close="pop" aria-label="Tutup menu variabel">Tutup</button>
        </div>
      </div>
      <div class="kpi-pop-list" role="listbox" aria-label="Daftar variabel cakupan aktif">
        ${A}
      </div>
    `,s.addEventListener("click",j=>{const T=j.target;if(!T)return;const B=T.closest("[data-kpi-pop-pick]");if(B!=null&&B.dataset.kpiPopPick){h(p,B.dataset.kpiPopPick,!1),w.focus();return}if(T.closest('[data-kpi-reset="pop"]')){P(!1),w.focus();return}T.closest('[data-kpi-close="pop"]')&&(b(),w.focus())}),d.appendChild(s)};u==null||u.addEventListener("click",()=>{b(),g(!0)}),u==null||u.addEventListener("keydown",p=>{(p.key==="Enter"||p.key===" ")&&(p.preventDefault(),b(),g(!0))}),f==null||f.addEventListener("click",p=>{const d=p.target;if(!d)return;const w=d.closest("[data-kpi-back-pick]");if(w!=null&&w.dataset.kpiBackPick){h(0,w.dataset.kpiBackPick,!0),u==null||u.focus();return}if(d.closest('[data-kpi-reset="hero"]')){P(!0),u==null||u.focus();return}d.closest('[data-kpi-close="hero"]')&&(g(!1),u==null||u.focus())}),a.querySelectorAll(".kpi-compact-row[data-kpi-slot]").forEach(p=>{p.addEventListener("click",()=>{const d=Number(p.dataset.kpiSlot??0);d>=1&&$(d)})});const y=p=>{if(!a.isConnected){v();return}const d=p.target;if(d){if(i!==null&&s&&!s.contains(d)){const w=a.querySelector(`[data-kpi-slot-wrap="${i}"]`);w!=null&&w.contains(d)||b()}c!=null&&c.classList.contains("is-flipped")&&!c.contains(d)&&g(!1)}},R=p=>{var d;if(!a.isConnected){v();return}if(p.key==="Escape")if(i!==null){const w=i;b(),(d=a.querySelector(`[data-kpi-slot="${w}"]`))==null||d.focus()}else c!=null&&c.classList.contains("is-flipped")&&(g(!1),u==null||u.focus())},v=()=>{b(),document.removeEventListener("click",y),document.removeEventListener("keydown",R),ye===v&&(ye=null)};document.addEventListener("click",y),document.addEventListener("keydown",R),ye=v}function Ca(){return{session:null,activeTab:"monitoring",unitPopoverOpen:!1,mobileSheetOpen:!1,companyId:"",entityId:"",cycle:"monthly",period:"2026-12",pdfPref:!0,feedback:null,monStartDate:"2026-01-01",monEndDate:"2026-12-31",monChartMode:"weekly",monChartIdx:0,monStatusFilter:"all",monSearch:"",monSelectedInvoiceId:null,monDrawerOpen:!1,monDateError:null,monLoading:!1,monError:null,monOverview:null,monPayables:null,workLoading:!1,workError:null,workspace:null,draft:null,draftDirty:!1,conflict409:null,analystSubTab:"Laba_Rugi",comparator:"BvA",selectedRowKey:null,analystDrawerOpen:!1,selectedLedgerIdx:0,simResult:null,simError:null,simLoading:!1,analyzingFindings:!1,analyzingAllFindings:!1,lastRun:null,repChapter:"Ringkasan",repNeracaView:"posisi",printOrientation:"portrait",kpiSlots:at(),repSelectedPubId:null,repPubLoading:!1,repPubError:null,repPublication:null,repTrendIdx:0,repWaterfallIdx:0}}function $e(e){var a;return(a=e.session)==null?void 0:a.scopes.find(t=>t.company_id===e.companyId&&t.entity_id===e.entityId)}function Fe(e,a){var n;const t=$e(e);return t?t.permissions.includes(a):!!((n=e.session)!=null&&n.permissions.includes(a))}function it(e){return{notes:(e==null?void 0:e.notes)??"",row_notes:JSON.parse(JSON.stringify((e==null?void 0:e.row_notes)??{})),findings:JSON.parse(JSON.stringify((e==null?void 0:e.findings)??{})),corrections:JSON.parse(JSON.stringify((e==null?void 0:e.corrections)??[])),simulation:JSON.parse(JSON.stringify((e==null?void 0:e.simulation)??{}))}}function Ea(e){return e!=null&&e.is_group?["quarterly","annual"]:["monthly","quarterly","annual"]}const st=["2026-12","2026-11","2026-10","2026-09","2026-08","2026-07","2026-06","2026-05","2026-04","2026-03","2026-02","2026-01"];function Ba(e){const a=document.getElementById("btn-unit-popover"),t=document.getElementById("unit-popover-menu");a&&a.setAttribute("aria-expanded",String(e)),t&&t.classList.toggle("is-open",e)}function lt(e){const a=document.getElementById("btn-mob-sheet"),t=document.getElementById("sheet-backdrop"),n=document.getElementById("mobile-unit-sheet");a&&a.setAttribute("aria-expanded",String(e)),t&&(t.classList.toggle("is-open",e),t.setAttribute("aria-hidden",String(!e))),n&&(n.classList.toggle("is-open",e),n.setAttribute("aria-hidden",String(!e)))}function rt(e,a,t){const n=a.feedback?`<div class="feedback-banner is-${a.feedback.tone}" role="alert">${l(a.feedback.text)}</div>`:"";e.innerHTML=`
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
  `;const i=e.querySelector("#login-form");i==null||i.addEventListener("submit",async s=>{s.preventDefault();const o=e.querySelector("#inp-username"),c=e.querySelector("#inp-password"),u=e.querySelector("#btn-login-submit"),f=(o==null?void 0:o.value.trim())??"",_=(c==null?void 0:c.value)??"";if(f.length<2||_.length<6){const x=e.querySelector(".feedback-banner");if(x)x.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.";else{const g=document.createElement("div");g.className="feedback-banner is-error",g.setAttribute("role","alert"),g.textContent="Masukkan nama pengguna minimal 2 karakter dan kata sandi minimal 6 karakter.",i.before(g)}o==null||o.focus();return}u&&(u.disabled=!0,u.textContent="Memverifikasi sesi..."),await t.onLogin(f,_)})}function ot(e,a,t,n,i=!1){var k,A,j,T,B,E,I,H,N,U;const s=a.session;if(!s){rt(e,a,t);return}const o=$e(a),c=Ea(o),u=o&&o.periods.length>0?o.periods:st,f=_a(u,a.cycle),_=a.activeTab==="monitoring",x=((k=a.workspace)==null?void 0:k.report.checks)??[],g=x.filter(C=>C.passed).length,b=_?`<span class="badge is-ok">Rentang aktif: ${l(se(a.monStartDate))} s.d. ${l(se(a.monEndDate))}</span>`:x.length>0?`<span class="badge ${(A=a.workspace)!=null&&A.report.ready?"is-ok":"is-warn"}">Rekonsiliasi ${g}/${x.length}${(j=a.workspace)!=null&&j.report.ready?" Cocok":""}</span>`:`<span class="badge">${l(qe(a.cycle))}</span>`,m=s.scopes.map(C=>{const W=C.company_id===a.companyId&&C.entity_id===a.entityId;return`
        <button type="button" class="unit-opt" role="menuitemradio" data-popover-scope="${l(C.company_id)}::${l(C.entity_id)}" aria-checked="${W}">
          <span>${l(C.entity_name)}</span>
          <span class="badge ${W?"is-ok":""}">${C.is_group?"Grup":"Unit"}</span>
        </button>
      `}).join(""),h=f.map(C=>`<option value="${l(C.value)}" ${C.value===a.period?"selected":""}>${l(C.label)}</option>`).join(""),P=c.map(C=>`<button type="button" class="seg-btn" data-ctx-cycle="${C}" aria-pressed="${C===a.cycle}">${l(qe(C))}</button>`).join(""),$=_?`<div class="ctx-right">${b}</div>`:`
      <div class="ctx-controls">
        <div class="field">
          <span class="field-label" id="lbl-ctx-cycle">Siklus Laporan</span>
          <div class="seg-group" role="group" aria-labelledby="lbl-ctx-cycle">${P}</div>
        </div>
        <div class="field">
          <label for="ctx-period">Periode</label>
          <select id="ctx-period">${h}</select>
        </div>
        <div class="ctx-right">${b}</div>
      </div>
    `,y=_?`${(o==null?void 0:o.entity_name)??a.entityId} | Rentang ${se(a.monStartDate)} s.d. ${se(a.monEndDate)}`:`${(o==null?void 0:o.entity_name)??a.entityId} | ${Ue(a.period,a.cycle)} | Siklus ${qe(a.cycle)}`,R=a.feedback?`is-${a.feedback.tone}`:"",v=a.feedback?`<div class="feedback-banner ${R}" role="status" aria-live="polite" aria-atomic="true"><span>${l(a.feedback.text)}</span></div>`:'<div class="feedback-banner" role="status" aria-live="polite" aria-atomic="true"></div>',p={monitoring:"Ikhtisar dan Monitoring Harian",analyst:"Ruang Analis 5 Laporan FAT",reporting:"Laporan Resmi Direksi"},d=s.scopes.map(C=>`<button type="button" class="btn ${C.company_id===a.companyId&&C.entity_id===a.entityId?"btn-primary":""}" style="width:100%; justify-content:space-between;" data-sheet-scope="${l(C.company_id)}::${l(C.entity_id)}"><span>${l(C.entity_name)}</span><span>${C.is_group?"Grup":"Unit"}</span></button>`).join("");e.innerHTML=`
    <div class="app-canvas-shell" id="app-shell">
      <header class="focus-nav" role="banner">
        <div class="focus-nav-inner">
          <div class="focus-brand">
            <div class="brand-mark" aria-hidden="true">vF</div>
            <div>
              <span class="brand-name">veriFAT</span>
              <span class="brand-sub">${l(s.company_id)}</span>
            </div>
          </div>

          <nav class="nav-tabs" role="tablist" aria-label="Ruang kerja utama">
            <button type="button" role="tab" class="nav-tab" data-ws="monitoring" aria-selected="${a.activeTab==="monitoring"}">Monitoring Harian</button>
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
                title="${l((o==null?void 0:o.entity_name)??a.entityId)}"
              >
                <span class="unit-trigger-text">${l((o==null?void 0:o.entity_name)??a.entityId)}</span>
                <span class="unit-caret" aria-hidden="true">&#9662;</span>
              </button>
              <div class="unit-popover ${a.unitPopoverOpen?"is-open":""}" id="unit-popover-menu" role="menu" aria-label="Pemilih entitas bisnis">
                ${m}
              </div>
            </div>
            <span class="nav-user" title="${l(s.full_name)}">${l(s.full_name)}</span>
            <button type="button" class="btn" id="btn-logout">Keluar</button>
          </div>
        </div>
      </header>

      <section class="tonal-band" aria-label="Bilah konteks ruang kerja">
        <div class="tonal-inner">
          <div class="title-bar">
            <h1>${l(p[a.activeTab])}</h1>
            <p class="subline">${l(y)}</p>
          </div>
          ${$}
        </div>
      </section>

      <main id="konten-utama" tabindex="-1">
        ${v}
        <div id="workspace-slot" class="${i?"ws-enter":""}"></div>
      </main>

      <footer class="foot">
        <span>veriFAT Web | ${l(s.company_id)}</span>
        <span>Warna hijau menunjukkan kinerja membaik, merah menunjukkan penurunan. Tanda "n.a." berarti data pembanding belum tersedia.</span>
      </footer>
    </div>

    <nav class="mobile-bottom-bar" aria-label="Navigasi ponsel">
      <button type="button" class="mob-btn" data-ws="monitoring" aria-selected="${a.activeTab==="monitoring"}">Monitoring</button>
      <button type="button" class="mob-btn" data-ws="analyst" aria-selected="${a.activeTab==="analyst"}">Analis</button>
      <button type="button" class="mob-btn" data-ws="reporting" aria-selected="${a.activeTab==="reporting"}">Laporan</button>
      <button type="button" class="mob-btn" id="btn-mob-sheet" aria-expanded="${a.mobileSheetOpen}" aria-controls="mobile-unit-sheet">Menu Unit</button>
    </nav>

    <div class="sheet-backdrop ${a.mobileSheetOpen?"is-open":""}" id="sheet-backdrop" aria-hidden="${!a.mobileSheetOpen}"></div>
    <div class="mobile-sheet ${a.mobileSheetOpen?"is-open":""}" id="mobile-unit-sheet" role="dialog" aria-modal="true" aria-labelledby="mob-sheet-title" aria-hidden="${!a.mobileSheetOpen}">
      <div class="card-head">
        <h2 id="mob-sheet-title">Pilih Entitas Bisnis</h2>
        <button type="button" class="btn" id="btn-close-sheet">Tutup</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:8px;">
        ${d}
      </div>
      <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <span class="subline">${l(s.full_name)}</span>
        <button type="button" class="btn" id="btn-mob-logout">Keluar</button>
      </div>
    </div>
  `,(T=e.querySelector("#btn-unit-popover"))==null||T.addEventListener("click",C=>{C.stopPropagation(),t.onToggleUnitPopover(!a.unitPopoverOpen)}),(B=e.querySelector("#btn-logout"))==null||B.addEventListener("click",()=>void t.onLogout()),(E=e.querySelector("#btn-mob-logout"))==null||E.addEventListener("click",()=>void t.onLogout()),e.querySelectorAll("[data-ws]").forEach(C=>{C.addEventListener("click",()=>{const W=C.dataset.ws;t.onSelectTab(W)})}),e.querySelectorAll("[data-popover-scope], [data-sheet-scope]").forEach(C=>{C.addEventListener("click",()=>{const W=C.dataset.popoverScope??C.dataset.sheetScope??"",[ee,L]=W.split("::");ee&&L&&(t.onToggleUnitPopover(!1),t.onToggleMobileSheet(!1),t.onSelectEntity(ee,L))})}),e.querySelectorAll("[data-ctx-cycle]").forEach(C=>{C.addEventListener("click",()=>{const W=C.dataset.ctxCycle;W&&t.onSelectCycle(W)})}),(I=e.querySelector("#ctx-period"))==null||I.addEventListener("change",C=>{t.onSelectPeriod(C.target.value)}),(H=e.querySelector("#btn-mob-sheet"))==null||H.addEventListener("click",()=>{t.onToggleMobileSheet(!a.mobileSheetOpen)}),(N=e.querySelector("#btn-close-sheet"))==null||N.addEventListener("click",()=>{t.onToggleMobileSheet(!1)}),(U=e.querySelector("#sheet-backdrop"))==null||U.addEventListener("click",()=>{t.onToggleMobileSheet(!1)});const w=e.querySelector("#workspace-slot");w&&n(w)}function ct(e,a,t){var h,P,$,y,R,v,p;const n=a.workspace;if(!n)return;const i=((h=a.lastRun)==null?void 0:h.report.checks)??n.report.checks??[],s=n.dependencies??[],o=((P=a.draft)==null?void 0:P.corrections)??[],c=n.adjustments??[],u=Fe(a,"approve"),f=Fe(a,"run"),_=(($=a.lastRun)==null?void 0:$.issues)??[],x=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref?a.lastRun:n.latest_runs.find(d=>d.revision===n.revision&&d.pdf===a.pdfPref&&d.ready))??null,g=i.length===0?'<tr><td colspan="5">Belum ada hasil rekonsiliasi laporan pada cakupan ini.</td></tr>':i.map(d=>{const w=ne(d.diff_idr,!d.passed,!0);return`
              <tr>
                <th scope="row" class="sticky-col">
                  ${l(d.label)}
                  ${d.period_id?`<div class="row-sub">${l(d.entity_id??"")} | ${l(d.period_id)}</div>`:""}
                </th>
                <td class="num">${l(K(d.left_idr))}</td>
                <td class="num">${l(K(d.right_idr))}</td>
                <td class="num ${w}">${l(K(d.diff_idr))}</td>
                <td><span class="badge ${d.passed?"is-ok":"is-danger"}">${d.passed?"COCOK":"Belum cocok"}</span></td>
              </tr>
            `}).join(""),b=s.length>0?`<div class="card">
          <div class="card-head">
            <h2>Prasyarat Siklus Belum Terpenuhi</h2>
            <span class="badge is-warn">${s.length} prasyarat</span>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:0.88rem;">
            ${s.map(d=>`<li><strong>${l(d.title)}</strong> (${l(d.cycle)} | ${l(d.period_id)})</li>`).join("")}
          </ul>
        </div>`:"",m=_.length>0?`<div class="feedback-banner is-warn" role="alert">
          <div>
            <strong>Pemeriksaan menemukan hal yang perlu dilengkapi sebelum terbit:</strong>
            <ul style="margin:6px 0 0; padding-left:18px;">
              ${_.map(d=>`<li>${l(d)}</li>`).join("")}
            </ul>
          </div>
        </div>`:"";e.innerHTML=`
    ${m}
    ${b}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Rekonsiliasi Laporan</h2>
          <p class="subline">Pencocokan silang konsistensi angka antar 5 laporan keuangan sebelum penerbitan. Revisi draf: <strong>${n.revision}</strong>${x?` | Lulus: <strong>${l(x.id)}</strong>`:""}</p>
        </div>
        <div style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
          <label class="cur-check" for="chk-allow-pdf" style="font-size:0.84rem; font-weight:600;">
            <input type="checkbox" id="chk-allow-pdf" ${a.pdfPref?"checked":""}>
            <span>Izinkan cetak PDF untuk edisi ini</span>
          </label>
          ${f?`<button type="button" class="btn btn-primary" id="btn-run-checks" ${a.draftDirty||a.conflict409?"disabled":""}>Jalankan Rekonsiliasi</button>`:""}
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
          <tbody>${g}</tbody>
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
                    ${o.map(d=>`<tr><td>${l(d.account)} (${l(d.party)})</td><td class="num">${l(K(d.source))}</td><td class="num">${l(K(d.value))}</td><td>${l(d.reason)}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>
              ${u?`<button type="button" class="btn btn-primary" id="btn-approve-corr" ${a.draftDirty||a.conflict409?"disabled":""}>Sahkan Paket Koreksi</button>`:'<p class="subline">Akun Anda tidak memiliki izin pengesahan koreksi.</p>'}`}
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
                    ${c.map(d=>`<tr><td>${l(d.account)}</td><td class="num">${l(K(d.value))}</td><td>${l(d.approver??"Operator")}</td></tr>`).join("")}
                  </tbody>
                </table>
              </div>`}
      </article>
    </div>
  `,(y=e.querySelector("#chk-allow-pdf"))==null||y.addEventListener("change",d=>{t.onTogglePdf(d.target.checked)}),(R=e.querySelector("#btn-approve-corr"))==null||R.addEventListener("click",()=>void t.onApproveCorrections()),(v=e.querySelector("#btn-run-checks"))==null||v.addEventListener("click",()=>void t.onRunChecks()),(p=e.querySelector("#btn-go-reporting"))==null||p.addEventListener("click",()=>t.onOpenReporting())}function dt(e,a,t){var g,b,m,h;const n=a.workspace;if(!n)return;const i=n.report.simulation_inputs,s=(i==null?void 0:i.kind)==="portfolio",o=((g=a.draft)==null?void 0:g.simulation)??{},c=(b=i==null?void 0:i.scopes)!=null&&b.length?i.scopes:[a.period],u=String(o.scope??(i==null?void 0:i.default_scope)??c[0]),f=s?(()=>{var p;const P=i,$=String(o.talangan_idr??"0"),y=Number(o.omzet_top_pct??-5),R=Number(o.efisiensi_opex_pct??3),v=Number(o.lantai_hari??14);return`
          <div class="subline" style="margin-bottom:12px;">
            ${P.recipient?`Penerima talangan: <strong>${l(P.recipient)}</strong> · `:""}
            ${(p=P.contributors)!=null&&p.length?`Kontributor omzet utama: <strong>${l(P.contributors.join(", "))}</strong>`:""}
          </div>
          <form id="form-sim-portfolio" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Periode simulasi</label>
              <select id="sim-scope">${c.map(d=>`<option value="${l(d)}" ${d===u?"selected":""}>${l(d)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-talangan">Talangan kas (Rp)</label>
              <input id="sim-talangan" type="text" inputmode="decimal" value="${l($)}">
            </div>
            <div class="field">
              <label for="sim-omzet-top">Perubahan omzet kontributor utama (%)</label>
              <input id="sim-omzet-top" type="number" step="0.5" min="-100" value="${y}">
            </div>
            <div class="field">
              <label for="sim-eff-opex">Penghematan beban operasional grup (%)</label>
              <input id="sim-eff-opex" type="number" step="0.5" min="0" max="100" value="${R}">
            </div>
            <div class="field">
              <label for="sim-lantai">Batas ketahanan kas (hari)</label>
              <input id="sim-lantai" type="number" step="1" min="14" value="${v}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})():(()=>{const P=Number(o.harga_pct??0),$=Number(o.volume_pct??0),y=Number(o.hpp_pct??0),R=Number(o.opex_pct??0);return`
          <form id="form-sim-unit" class="grid-3" style="margin-bottom:14px;">
            <div class="field">
              <label for="sim-scope">Cakupan simulasi</label>
              <select id="sim-scope">${c.map(v=>`<option value="${l(v)}" ${v===u?"selected":""}>${l(v)}</option>`).join("")}</select>
            </div>
            <div class="field">
              <label for="sim-harga">Harga jual (%)</label>
              <input id="sim-harga" type="number" step="0.5" min="-100" value="${P}">
            </div>
            <div class="field">
              <label for="sim-volume">Volume penjualan (%)</label>
              <input id="sim-volume" type="number" step="0.5" min="-100" value="${$}">
            </div>
            <div class="field">
              <label for="sim-hpp">Perubahan HPP (%)</label>
              <input id="sim-hpp" type="number" step="0.5" min="-100" value="${y}">
            </div>
            <div class="field">
              <label for="sim-opex">Perubahan beban operasional (%)</label>
              <input id="sim-opex" type="number" step="0.5" min="-100" value="${R}">
            </div>
            <div class="field" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" ${a.simLoading?"disabled":""}>${a.simLoading?"Menghitung...":"Hitung Simulasi"}</button>
            </div>
          </form>
        `})(),_=a.simResult;let x='<div class="state-box"><p>Masukkan asumsi skenario di atas lalu klik <strong>Hitung Simulasi</strong> untuk melihat proyeksi dampak terisolasi.</p></div>';if(_){const P=(_.projection_scopes??[]).map(v=>`<th scope="col" class="num">${l(v)}</th>`).join(""),$=_.rows.some(v=>!!v.status),y=_.rows.map(v=>{const p=ue(v),d=ne(v.delta,!0,p),w=ne(v.delta_pct,!0,p),k=v.delta_pct_unit??"%",A=(_.projection_scopes??[]).map((j,T)=>{var B;return`<td class="num">${l(G(((B=v.projections)==null?void 0:B[T])??null,v.unit))}</td>`}).join("");return`
          <tr>
            <th scope="row" class="sticky-col">${l(v.label)}</th>
            <td class="num">${l(G(v.baseline,v.unit))}</td>
            <td class="num">${l(G(v.adjusted,v.unit))}</td>
            <td class="num ${d}">${l(G(v.delta,v.unit,!0))}</td>
            <td class="num ${w}">${l(G(v.delta_pct??null,k,!0))}</td>
            ${A}
            ${$?`<td><span class="badge ${v.status==="AMAN"?"is-ok":"is-warn"}">${l(v.status??"n.a.")}</span></td>`:""}
          </tr>
        `}).join("");let R="";if(_.sensitivity){const v=_.sensitivity;R=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Laba Bersih (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Harga \\ Volume</th>
                ${v.volume_pct.map(p=>`<th scope="col" class="num">Vol ${p>0?`+${p}`:p}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${v.harga_pct.map((p,d)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Harga ${p>0?`+${p}`:p}%</th>
                    ${(v.net_income_idr[d]??[]).map(w=>`<td class="num">${l(K(w))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}else if(_.portfolio_sensitivity){const v=_.portfolio_sensitivity;R=`
        <h3 style="margin-top:16px;">Matriks Sensitivitas Portofolio Grup (Simulasi)</h3>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Omzet Utama \\ Efisiensi Opex</th>
                ${v.efisiensi_opex_pct.map(p=>`<th scope="col" class="num">Opex -${p}%</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${v.omzet_top_pct.map((p,d)=>`
                  <tr>
                    <th scope="row" class="sticky-col">Omzet ${p>0?`+${p}`:p}%</th>
                    ${(v.net_income_idr[d]??[]).map(w=>`<td class="num">${l(K(w))}</td>`).join("")}
                  </tr>
                `).join("")}
            </tbody>
          </table>
        </div>
      `}x=`
      <div class="table-scroll">
        <table aria-label="${s?"Dampak simulasi portofolio":"Dampak simulasi unit"}">
          <thead>
            <tr>
              <th scope="col" class="sticky-col">Pos Dampak (${l(_.label)})</th>
              <th scope="col" class="num">Dasar Aktual</th>
              <th scope="col" class="num">Hasil Simulasi</th>
              <th scope="col" class="num">Delta</th>
              <th scope="col" class="num">Delta (%)</th>
              ${P}
              ${$?'<th scope="col">Status</th>':""}
            </tr>
          </thead>
          <tbody>${y}</tbody>
        </table>
      </div>
      ${R}
    `}e.innerHTML=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${s?"Simulasi Portofolio Grup":"Simulasi What-If Unit Bisnis"}</h2>
          <p class="subline">Hasil perhitungan berlabel Simulasi dan terisolasi sepenuhnya dari buku besar resmi maupun Laporan Direksi.</p>
        </div>
        <span class="badge is-sim">Simulasi</span>
      </div>
      ${a.simError?`<div class="feedback-banner is-error" role="alert">${l(a.simError)}</div>`:""}
      ${f}
      ${x}
    </article>
  `,s?(m=e.querySelector("#form-sim-portfolio"))==null||m.addEventListener("submit",P=>{var y,R,v,p,d;P.preventDefault();const $={scope:((y=e.querySelector("#sim-scope"))==null?void 0:y.value)??u,talangan_idr:(((R=e.querySelector("#sim-talangan"))==null?void 0:R.value)??"0").trim()||"0",omzet_top_pct:Number(((v=e.querySelector("#sim-omzet-top"))==null?void 0:v.value)??0),efisiensi_opex_pct:Number(((p=e.querySelector("#sim-eff-opex"))==null?void 0:p.value)??0),lantai_hari:Number(((d=e.querySelector("#sim-lantai"))==null?void 0:d.value)??14)};t.onRunSimulation($)}):(h=e.querySelector("#form-sim-unit"))==null||h.addEventListener("submit",P=>{var y,R,v,p,d;P.preventDefault();const $={scope:((y=e.querySelector("#sim-scope"))==null?void 0:y.value)??u,harga_pct:Number(((R=e.querySelector("#sim-harga"))==null?void 0:R.value)??0),volume_pct:Number(((v=e.querySelector("#sim-volume"))==null?void 0:v.value)??0),hpp_pct:Number(((p=e.querySelector("#sim-hpp"))==null?void 0:p.value)??0),opex_pct:Number(((d=e.querySelector("#sim-opex"))==null?void 0:d.value)??0)};t.onRunSimulation($)})}const ut=[{key:"Laba_Rugi",label:"Laba Rugi"},{key:"Arus_Kas",label:"Arus Kas"},{key:"Proyeksi_Kas",label:"Proyeksi Kas"},{key:"Neraca",label:"Neraca"},{key:"Pajak",label:"Pajak"}],pt={"GRP-1110":"Kas dan Setara Kas","GRP-1120":"Piutang Usaha","GRP-1130":"Persediaan","GRP-1100":"Total Aset Lancar","GRP-1200":"Aset Tetap Neto","GRP-1000":"Total Aset","GRP-2110":"Utang Usaha","GRP-2120":"Utang Pajak","GRP-2100":"Total Liabilitas Lancar","GRP-2200":"Utang Jangka Panjang","GRP-2000":"Total Liabilitas","GRP-3000":"Total Ekuitas","GRP-2300":"Total Liabilitas dan Ekuitas","BS-CASH":"Kas dan Setara Kas","BS-AR":"Piutang Usaha","BS-AR-EXT":"Piutang Usaha Eksternal","BS-AR-IC":"Piutang Antarunit","BS-INV":"Persediaan","BS-PREPAID":"Biaya Dibayar di Muka","BS-CA":"Total Aset Lancar","BS-FA":"Aset Tetap Neto","BS-NCA":"Total Aset Tidak Lancar","BS-TA":"Total Aset","BS-AP":"Utang Usaha","BS-AP-EXT":"Utang Usaha Eksternal","BS-AP-IC":"Utang Antarunit","BS-TAX":"Utang Pajak","BS-CL":"Total Liabilitas Lancar","BS-LTD":"Utang Jangka Panjang","BS-TL":"Total Liabilitas","BS-EQ":"Total Ekuitas","BS-RE":"Saldo Laba Ditahan","BS-TLE":"Total Liabilitas dan Ekuitas","GRP-3100":"Modal Disetor","GRP-3200":"Saldo Laba"};function De(e,a,t){if(t!=null&&t[e])return t[e];const n=a==null?void 0:a.rows.find(i=>i.key===e);return n!=null&&n.label?n.label:pt[e]??e}function bt(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:(n==null?void 0:n.selected)??!1,priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}function mt(e,a,t){const n=new Map(e.columns.map(s=>[s.key,s])),i=(s,o)=>{var c;return((c=n.get(s))==null?void 0:c.is_versus)??o};return e.key==="Ringkasan_Grup"?[{key:"value",label:"Nilai (Rp)",isVersus:!1}]:a==="BvA"?[{key:"value",label:"Aktual",isVersus:i("value",!1)},{key:"budget",label:"Anggaran",isVersus:i("budget",!1)},{key:"delta",label:"BvA",isVersus:i("delta",!0)},{key:"bva_pct",label:"BvA (%)",isVersus:i("bva_pct",!0),isPct:!0,pctUnitKey:"bva_pct_unit"}]:a==="FvA"?[{key:"value",label:"Aktual",isVersus:i("value",!1)},{key:"forecast",label:"Prakiraan",isVersus:i("forecast",!1)},{key:"fva",label:"FvA",isVersus:i("fva",!0)},{key:"fva_pct",label:"FvA (%)",isVersus:i("fva_pct",!0),isPct:!0,pctUnitKey:"fva_pct_unit"}]:a==="Periode"?[{key:"value",label:"Aktual",isVersus:i("value",!1)},{key:"prior",label:t,isVersus:i("prior",!1)},{key:"period_delta",label:"Delta",isVersus:i("period_delta",!0)},{key:"period_delta_pct",label:"Delta (%)",isVersus:i("period_delta_pct",!0),isPct:!0}]:a==="YoY"?[{key:"value",label:"Aktual",isVersus:i("value",!1)},{key:"prior_year",label:"Tahun Lalu",isVersus:i("prior_year",!1)},{key:"yoy",label:"YoY",isVersus:i("yoy",!0)},{key:"yoy_pct",label:"YoY (%)",isVersus:i("yoy_pct",!0),isPct:!0}]:a==="YTD"?[{key:"ytd_actual",label:"YTD Aktual",isVersus:i("ytd_actual",!1)},{key:"ytd_budget",label:"YTD Anggaran",isVersus:i("ytd_budget",!1)},{key:"ytd_bva",label:"YTD BvA",isVersus:i("ytd_bva",!0)},{key:"ytd_yoy_pct",label:"YTD YoY (%)",isVersus:i("ytd_yoy_pct",!0),isPct:!0}]:[{key:"fy_estimate",label:"Estimasi FY",isVersus:i("fy_estimate",!1)},{key:"fy_forecast",label:"Prakiraan FY Lalu",isVersus:i("fy_forecast",!1)},{key:"fof",label:"FoF",isVersus:i("fof",!0)},{key:"fof_pct",label:"FoF (%)",isVersus:i("fof_pct",!0),isPct:!0}]}function ft(e,a,t){var f,_;const n=a.draft;if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const x=e.period_ids,g=x.map(m=>`<th scope="col" class="num">${l(m)}</th>`).join(""),b=e.rows.map(m=>{var v,p,d;const h=a.analystDrawerOpen&&m.key===a.selectedRowKey,P=!!((p=(v=n==null?void 0:n.row_notes)==null?void 0:v[e.key])!=null&&p[m.key]),$=x.map((w,k)=>{var A;return`<td class="num">${l(G(((A=m.series)==null?void 0:A[k])??null,m.unit))}</td>`}).join(""),y=((d=m.fof_series)==null?void 0:d[0])??null,R=ne(y,!0,ue(m));return`
          <tr class="${h?"is-selected":""}">
            <th scope="row" class="sticky-col">
              <button type="button" class="row-btn" data-select-row="${l(m.key)}">
                <span class="row-btn-main">
                  <span>${l(m.label)}</span>
                  <span class="row-sub">${l(m.key)}${P?" | Ada catatan":""}</span>
                </span>
                <span class="row-chevron" aria-hidden="true">&#8250;</span>
              </button>
            </th>
            ${$}
            <td class="num ${R}">${l(G(y,m.unit,!0))}</td>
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
          <tbody>${b}</tbody>
        </table>
      </div>
    `}const i=mt(e,a.comparator,t),s=e.key==="Neraca"?(_=(f=a.workspace)==null?void 0:f.report.comparison)==null?void 0:_.neraca_3p:void 0,o=e.key==="Pajak",c=e.rows.map(x=>{var y,R;const g=a.analystDrawerOpen&&x.key===a.selectedRowKey,b=!!((R=(y=n==null?void 0:n.row_notes)==null?void 0:y[e.key])!=null&&R[x.key]),m=ue(x),h=x.key.endsWith("-NI")||x.key.endsWith("-GP")||x.key.endsWith("-EBITDA")||x.key==="BS-TA"||x.key==="BS-TLE"||x.key==="CF-END"||x.key==="TX-TTC"||x.key==="consolidated_revenue",P=i.map(v=>{const p=x[v.key]??null;let d=x.unit;v.isPct&&(d=(v.pctUnitKey?x[v.pctUnitKey]:void 0)??(x.unit==="%"?"poin persentase":x.unit==="hari"?"hari":"%"));const w=ne(p,v.isVersus,m),k=G(p,d,v.isVersus);return`<td class="num ${w}">${l(k)}</td>`}).join(""),$=o?`<td>${x.filing_status?`<span class="badge">${l(x.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:"";return`
        <tr class="${h?"is-total ":""}${g?"is-selected":""}">
          <th scope="row" class="sticky-col">
            <button type="button" class="row-btn" data-select-row="${l(x.key)}">
              <span class="row-btn-main">
                <span>${l(x.label)}</span>
                <span class="row-sub">${l(x.key)}${b?" | Ada catatan":""}</span>
              </span>
              <span class="row-chevron" aria-hidden="true">&#8250;</span>
            </button>
          </th>
          ${P}
          ${$}
        </tr>
      `}).join("");let u="";if(s&&s.labels.length>0){const x=Object.entries(s.rows).map(([g,b])=>`
        <tr class="${g==="GRP-1000"||g==="GRP-2000"||g==="GRP-3000"||g==="GRP-2300"||g==="BS-TA"||g==="BS-TLE"?"is-total":""}">
          <th scope="row" class="sticky-col">${l(De(g,e,s.row_labels))}</th>
          ${b.map(m=>`<td class="num ${m===null?"val-na":""}">${l(K(m))}</td>`).join("")}
        </tr>
      `).join("");u=`
      <div style="margin-top:18px;">
        <h3>Neraca</h3>
        <div class="table-scroll">
          <table aria-label="Neraca">
            <thead>
              <tr>
                <th scope="col" class="sticky-col">Pos Neraca</th>
                ${s.labels.map(g=>`<th scope="col" class="num">${l(g)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>${x}</tbody>
          </table>
        </div>
      </div>
    `}return`
    <div class="table-scroll">
      <table aria-label="Tabel ${l(e.title)}">
        <thead>
          <tr>
            <th scope="col" class="sticky-col">Pos Akun</th>
            ${i.map(x=>`<th scope="col" class="num">${l(x.label)}</th>`).join("")}
            ${o?'<th scope="col">Status SPT</th>':""}
          </tr>
        </thead>
        <tbody>${c}</tbody>
      </table>
    </div>
    ${u}
  `}function Fa(e,a){var x,g;const t=a.workspace,n=a.draft;if(!t||!n)return"";const i=Fe(a,"edit"),s=e.rows.find(b=>b.key===a.selectedRowKey)??e.rows[0]??null,o=(s==null?void 0:s.key)??"",c=o?((g=(x=n.row_notes)==null?void 0:x[e.key])==null?void 0:g[o])??"":"",u=t.ledger??[],f=Math.min(Math.max(0,a.selectedLedgerIdx),Math.max(0,u.length-1)),_=u[f]??null;return`
    <div class="card-head" style="margin-bottom:4px;">
      <div>
        <h2 id="analyst-drawer-title">${l((s==null?void 0:s.label)??"Inspektor Pos Akun")}</h2>
        ${s?`<span class="badge" style="margin-top:4px;">${l(s.key)}</span>`:""}
      </div>
      <button type="button" class="btn" id="btn-close-analyst-drawer">Tutup</button>
    </div>

    ${s?`<div class="kv-mini">
            <div class="kv-cell"><span>Aktual Periode</span><strong>${l(G(s.value,s.unit))}</strong></div>
            <div class="kv-cell"><span>Anggaran</span><strong>${l(G(s.budget??null,s.unit))}</strong></div>
          </div>
          <div class="field">
            <label for="inp-row-note">Catatan Akun (${l(s.key)})</label>
            <textarea id="inp-row-note" maxlength="600" placeholder="Catat penjelasan selisih atau bukti audit untuk pos ini..." ${i?"":"disabled"}>${l(c)}</textarea>
          </div>`:'<p class="subline">Pilih baris akun pada tabel untuk memeriksa rincian dan catatan.</p>'}

    <div style="border-top:1px solid var(--border-subtle); padding-top:14px;">
      <h3>Buku Besar Sumber vs Koreksi Resmi</h3>
      ${u.length===0?'<p class="subline">Tidak ada baris buku besar terpetakan pada cakupan ini.</p>':`<div class="field" style="margin-bottom:10px;">
              <label for="sel-ledger-row">Akun dan Pihak Lawan</label>
              <select id="sel-ledger-row">
                ${u.map((b,m)=>`<option value="${m}" ${m===f?"selected":""}>${l(b.label)} (${l(b.account)} | ${l(b.party)})</option>`).join("")}
              </select>
            </div>
            ${_?`<div class="kv-mini">
                    <div class="kv-cell"><span>Saldo Sumber</span><strong>${l(K(_.source))}</strong></div>
                    <div class="kv-cell"><span>Saldo Efektif</span><strong>${l(K(_.effective))}</strong></div>
                  </div>
                  ${i?`<form id="form-propose-corr" style="display:flex; flex-direction:column; gap:10px; padding:12px; background:var(--surface-tonal); border-radius:8px;">
                          <div class="field"><label for="corr-val">Saldo Usulan Baru (Rp)</label><input id="corr-val" type="text" inputmode="decimal" value="${l(_.effective)}" required></div>
                          <div class="field"><label for="corr-reason">Alasan Koreksi</label><input id="corr-reason" type="text" maxlength="256" placeholder="Contoh: Reklasifikasi sesuai nota retur" required></div>
                          <div class="field"><label for="corr-evidence">Rujukan Bukti</label><input id="corr-evidence" type="text" maxlength="256" placeholder="Contoh: Jurnal penyesuaian #14" required></div>
                          <button type="submit" class="btn btn-primary">Tambah ke Paket Koreksi</button>
                        </form>`:""}`:""}`}
      ${n.corrections.length>0?`<div style="margin-top:12px;">
              <p class="subline" style="margin-bottom:6px;"><strong>Usulan Koreksi di Draf (${n.corrections.length}):</strong></p>
              ${n.corrections.map((b,m)=>`
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; background:var(--surface-tonal); border-radius:6px; margin-bottom:6px; font-size:0.82rem;">
                    <span>${l(b.account)}: <strong>${l(K(b.value))}</strong></span>
                    ${i?`<button type="button" class="btn" style="min-height:44px; padding:0 12px;" data-del-corr="${m}">Hapus</button>`:""}
                  </div>`).join("")}
            </div>`:""}
    </div>
  `}function Da(e,a,t,n){var f,_,x,g,b;const i=a.rows.find(m=>m.key===t.selectedRowKey)??a.rows[0]??null,s=(i==null?void 0:i.key)??"",o=((f=t.workspace)==null?void 0:f.ledger)??[],c=Math.min(Math.max(0,t.selectedLedgerIdx),Math.max(0,o.length-1)),u=o[c]??null;(_=e.querySelector("#btn-close-analyst-drawer"))==null||_.addEventListener("click",()=>n.onCloseAnalystDrawer()),(x=e.querySelector("#inp-row-note"))==null||x.addEventListener("input",m=>{s&&n.onUpdateRowNote(a.key,s,m.target.value)}),(g=e.querySelector("#sel-ledger-row"))==null||g.addEventListener("change",m=>{n.onSelectLedgerIdx(Number(m.target.value))}),(b=e.querySelector("#form-propose-corr"))==null||b.addEventListener("submit",m=>{var y,R,v;if(m.preventDefault(),!u)return;const h=(((y=e.querySelector("#corr-val"))==null?void 0:y.value)??"").trim(),P=(((R=e.querySelector("#corr-reason"))==null?void 0:R.value)??"").trim(),$=(((v=e.querySelector("#corr-evidence"))==null?void 0:v.value)??"").trim();!/^-?\d{1,16}(?:\.\d{1,2})?$/.test(h)||!P||!$||n.onAddCorrection({account:u.account,party:u.party,source:u.source,effective:u.effective,value:h,reason:P,evidence:$})}),e.querySelectorAll("[data-del-corr]").forEach(m=>{m.addEventListener("click",()=>n.onRemoveCorrection(Number(m.dataset.delCorr??0)))})}function Le(e,a,t=!0){const n=document.getElementById("analyst-drawer"),i=document.getElementById("analyst-drawer-backdrop");if(!n||!i)return!1;const s=e.workspace,o=(s==null?void 0:s.report.sections.find(c=>c.key===e.analystSubTab))??(s==null?void 0:s.report.sections[0]);return t&&o&&(n.innerHTML=Fa(o,e),Da(n,o,e,a)),n.classList.toggle("is-open",e.analystDrawerOpen),n.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),i.classList.toggle("is-open",e.analystDrawerOpen),i.setAttribute("aria-hidden",String(!e.analystDrawerOpen)),document.querySelectorAll("[data-select-row]").forEach(c=>{const u=c.closest("tr");if(u){const f=e.analystDrawerOpen&&c.dataset.selectRow===e.selectedRowKey;u.classList.toggle("is-selected",f)}}),!0}function vt(e,a,t){var T,B,E,I,H,N,U,C,W,ee,L,q;if(a.workLoading&&!a.workspace){e.innerHTML='<div class="state-box" role="status"><p>Memuat kertas kerja 5 Laporan FAT, buku besar, dan draf analis...</p></div>';return}if(a.workError&&!a.workspace){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.workError)}</p>
        <button type="button" class="btn btn-primary" id="btn-work-retry">Coba Muat Ulang</button>
      </div>
    `,(T=e.querySelector("#btn-work-retry"))==null||T.addEventListener("click",()=>void t.onReloadWorkspace(!1));return}const n=a.workspace,i=a.draft;if(!n||!i){e.innerHTML='<div class="state-box"><p>Belum ada data ruang kerja untuk periode ini.</p></div>';return}const s=Fe(a,"edit"),c=[...n.report.sections.some(S=>S.key==="Ringkasan_Grup")?[{key:"Ringkasan_Grup",label:"Ringkasan Grup"}]:[],...ut,{key:"Analisis_Pendukung",label:"Analisis Pendukung"},{key:"Simulasi",label:"Simulasi What-If"},{key:"Pemeriksaan",label:"Rekonsiliasi Laporan"}],u=a.analystSubTab!=="Simulasi"&&a.analystSubTab!=="Pemeriksaan"&&a.analystSubTab!=="Analisis_Pendukung",f=a.conflict409?`<div class="feedback-banner is-error" role="alert">
        <span><strong>Konflik Revisi (HTTP 409):</strong> ${l(a.conflict409)} Suntingan Anda di layar tetap dipertahankan.</span>
        <button type="button" class="btn btn-warn" id="btn-reload-conflict">Muat Ulang Revisi Terbaru</button>
      </div>`:"",_=n.report.status==="ready"?'<span class="badge is-ok">Siap</span>':n.report.status==="blocked_mismatch"?'<span class="badge is-danger">Tertahan: Selisih Konsolidasi</span>':'<span class="badge is-warn">Data Belum Lengkap</span>',x=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="analyst-toolbar-meta">
          <span class="badge">Revisi ${n.revision}</span>
          ${_}
          ${a.draftDirty?'<span class="badge is-warn">Belum tersimpan</span>':'<span class="badge">Tersimpan</span>'}
          ${s?"":'<span class="badge">Mode Baca Saja</span>'}
        </div>
        <div class="analyst-toolbar-actions">
          ${s?`<button type="button" class="btn btn-primary" id="btn-save-draft" ${a.conflict409?"disabled":""}>Simpan Draf</button>`:""}
          ${u?'<button type="button" class="btn" id="btn-open-analyst-drawer">Inspeksi</button>':""}
          <button type="button" class="btn" id="btn-reload-work">Muat Ulang</button>
        </div>
      </div>
    </div>
  `,g=`
    <div class="seg-scroll-rail" style="margin-bottom:16px;">
      <div class="seg-group" role="tablist" aria-label="Sub-tab Ruang Analis">
        ${c.map(S=>`<button type="button" role="tab" class="seg-btn" data-an-sub="${S.key}" aria-selected="${a.analystSubTab===S.key}">${l(S.label)}</button>`).join("")}
      </div>
    </div>
  `;e.innerHTML=`
    ${f}
    ${x}
    ${g}
    <div id="analyst-body-slot"></div>
  `,(B=e.querySelector("#btn-save-draft"))==null||B.addEventListener("click",()=>void t.onSaveDraft()),(E=e.querySelector("#btn-reload-work"))==null||E.addEventListener("click",()=>void t.onReloadWorkspace(!1)),(I=e.querySelector("#btn-reload-conflict"))==null||I.addEventListener("click",()=>void t.onReloadWorkspace(!0)),(H=e.querySelector("#btn-open-analyst-drawer"))==null||H.addEventListener("click",()=>t.onOpenAnalystDrawer()),e.querySelectorAll("[data-an-sub]").forEach(S=>{S.addEventListener("click",()=>t.onSelectSubTab(S.dataset.anSub))});const b=e.querySelector('[data-an-sub][aria-selected="true"]');b&&typeof b.scrollIntoView=="function"&&b.scrollIntoView({inline:"nearest",block:"nearest"});const m=e.querySelector("#analyst-body-slot");if(!m)return;if(a.analystSubTab==="Simulasi"){dt(m,a,t);return}if(a.analystSubTab==="Pemeriksaan"){ct(m,a,t);return}if(a.analystSubTab==="Analisis_Pendukung"){const S=n.report.analyst_tables??[];if(S.length===0){m.innerHTML='<div class="state-box"><p>Belum ada tabel analisis pendukung pada periode ini.</p></div>';return}m.innerHTML=S.map(M=>`
        <article class="card">
          <div class="card-head"><h2>${l(M.title)}</h2></div>
          ${M.rows.length===0?'<p class="subline">Belum ada data untuk tabel ini.</p>':`<div class="table-scroll">
                  <table aria-label="${l(M.title)}">
                    <thead><tr>${M.columns.map((V,ae)=>`<th scope="col" class="${ae>1?"num":""}">${l(V)}</th>`).join("")}</tr></thead>
                    <tbody>
                      ${M.rows.map(V=>`<tr>${V.map((ae,te)=>{const le=ae===null||ae===""?"n.a.":ae,Se=le==="n.a."?"val-na":"";return te===0?`<th scope="row">${l(le)}</th>`:`<td class="${te>1?"num ":""}${Se}">${l(le)}</td>`}).join("")}</tr>`).join("")}
                    </tbody>
                  </table>
                </div>`}
        </article>
      `).join("");return}const h=n.report.sections.find(S=>S.key===a.analystSubTab)??n.report.sections[0];if(!h){m.innerHTML='<div class="state-box"><p>Laporan tidak ditemukan pada data periode ini.</p></div>';return}const P=((N=n.report.comparison)==null?void 0:N.flow_prior_short)??(a.cycle==="quarterly"?"QoQ":a.cycle==="annual"?"YoY":"MoM"),$=((U=n.report.comparison)==null?void 0:U.flow_prior_label)??"Periode Lalu",y=h.columns.some(S=>S.key==="fof"),R=[{key:"BvA",label:"BvA"},{key:"FvA",label:"FvA"},{key:"Periode",label:P},{key:"YoY",label:"YoY"},{key:"YTD",label:"YTD"},...y?[{key:"FoF",label:"FoF"}]:[]],v=h.key!=="Proyeksi_Kas"&&h.key!=="Ringkasan_Grup",p=bt((C=i.findings)==null?void 0:C[h.key]),d=p.filter(S=>S.selected).length,w=h.rows.filter(S=>S.value!==null&&S.value!=="n.a.").map(S=>({key:S.key,label:`${S.label} (${G(S.value,S.unit)})`})),k=a.analyzingFindings||a.analyzingAllFindings;m.innerHTML=`
    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(h.title)}</h2>
          <p class="subline">Pilih baris akun untuk menambah catatan penjelasan atau mengusulkan koreksi saldo.</p>
        </div>
        ${v?`<div class="seg-scroll-rail">
                <div class="seg-group" role="group" aria-label="Pemilih kolom pembanding aktif">
                  ${R.map(S=>`<button type="button" class="seg-btn" data-cmp="${S.key}" aria-pressed="${a.comparator===S.key}">${l(S.label)}</button>`).join("")}
                </div>
              </div>`:""}
      </div>
      ${ft(h,a,$)}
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
        <textarea id="inp-general-notes" maxlength="5000" placeholder="Catat tindak lanjut, pertanyaan audit, atau dasar koreksi periode ini..." ${s?"":"disabled"}>${l(i.notes)}</textarea>
      </div>
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Kurasi 4 Kandidat Temuan (${l(h.title)})</h2>
          <p class="subline">Isi empat kandidat temuan lalu pilih 1 sampai 3 temuan yang akan diterbitkan ke Laporan Resmi Direksi.</p>
        </div>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
          <span class="badge ${d>=1&&d<=3?"is-ok":"is-warn"}">${d} dari 4 dipilih</span>
          ${s?`<button type="button" class="btn btn-primary" id="btn-analyze-section" ${k?"disabled":""}>${a.analyzingFindings?"Menyusun 4 Kandidat...":"Buat 4 Kandidat (Analis)"}</button>
                 <button type="button" class="btn" id="btn-analyze-all" ${k?"disabled":""}>${a.analyzingAllFindings?"Menyusun Semua Laporan...":"Isi Semua 5 Laporan"}</button>`:""}
        </div>
      </div>
      <div class="curation-grid">
        ${p.map((S,M)=>`
          <div class="cur-card ${S.selected?"is-picked":""}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <label class="cur-check">
                <input type="checkbox" data-cand-sel="${M}" ${S.selected?"checked":""} ${s?"":"disabled"}>
                <span>Kandidat ${M+1}: Sertakan di Laporan Resmi</span>
              </label>
              <select aria-label="Prioritas kandidat ${M+1}" data-cand-prio="${M}" style="min-height:44px; padding:4px 8px; border:1px solid var(--border-subtle); border-radius:6px; background:#fff;" ${s?"":"disabled"}>
                ${["Tinggi","Sedang","Pantau"].map(V=>`<option value="${V}" ${S.priority===V?"selected":""}>${V}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label for="cand-topic-${M}">Topik</label>
              <input id="cand-topic-${M}" type="text" maxlength="60" data-cand-field="${M}:topic" value="${l(S.topic)}" placeholder="Judul singkat temuan" ${s?"":"disabled"}>
            </div>
            <div class="field">
              <label for="cand-finding-${M}">Temuan (minimal 20 karakter)</label>
              <textarea id="cand-finding-${M}" maxlength="260" data-cand-field="${M}:finding" placeholder="Uraikan temuan berbasis angka terverifikasi..." ${s?"":"disabled"}>${l(S.finding)}</textarea>
            </div>
            <div class="field">
              <label for="cand-rec-${M}">Rekomendasi Tindakan (minimal 20 karakter)</label>
              <textarea id="cand-rec-${M}" maxlength="240" data-cand-field="${M}:recommendation" placeholder="Langkah tindak lanjut yang terukur..." ${s?"":"disabled"}>${l(S.recommendation)}</textarea>
            </div>
            <div class="grid-2" style="margin-bottom:0; gap:10px;">
              <div class="field">
                <label for="cand-pic-${M}">Penanggung Jawab dan Target</label>
                <input id="cand-pic-${M}" type="text" maxlength="60" data-cand-field="${M}:pic_target" value="${l(S.pic_target)}" placeholder="Contoh: Tim Kas | 15 Des" ${s?"":"disabled"}>
              </div>
              <div class="field">
                <label for="cand-ev-${M}">Bukti Angka Terverifikasi</label>
                <select id="cand-ev-${M}" data-cand-ev="${M}" ${s?"":"disabled"}>
                  <option value="">Pilih baris angka...</option>
                  ${w.map(V=>`<option value="${l(V.key)}" ${S.evidence===V.key?"selected":""}>${l(V.label)}</option>`).join("")}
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
      ${Fa(h,a)}
    </aside>
  `,m.querySelectorAll("[data-cmp]").forEach(S=>{S.addEventListener("click",()=>t.onSelectComparator(S.dataset.cmp))});const A=m.querySelector('[data-cmp][aria-pressed="true"]');A&&typeof A.scrollIntoView=="function"&&A.scrollIntoView({inline:"nearest",block:"nearest"}),m.querySelectorAll("[data-select-row]").forEach(S=>{S.addEventListener("click",()=>{const M=S.dataset.selectRow;M&&t.onSelectRow(M)})});const j=m.querySelector("#analyst-drawer");j&&Da(j,h,a,t),(W=m.querySelector("#analyst-drawer-backdrop"))==null||W.addEventListener("click",()=>t.onCloseAnalystDrawer()),(ee=m.querySelector("#inp-general-notes"))==null||ee.addEventListener("input",S=>{t.onUpdateGeneralNotes(S.target.value)}),(L=m.querySelector("#btn-analyze-section"))==null||L.addEventListener("click",()=>{t.onAnalyzeFindings(h.key)}),(q=m.querySelector("#btn-analyze-all"))==null||q.addEventListener("click",()=>{t.onAnalyzeFindings(null)}),m.querySelectorAll("[data-cand-sel]").forEach(S=>{S.addEventListener("change",()=>{t.onUpdateCandidate(h.key,Number(S.dataset.candSel??0),{selected:S.checked})})}),m.querySelectorAll("[data-cand-prio]").forEach(S=>{S.addEventListener("change",()=>{t.onUpdateCandidate(h.key,Number(S.dataset.candPrio??0),{priority:S.value})})}),m.querySelectorAll("[data-cand-ev]").forEach(S=>{S.addEventListener("change",()=>{t.onUpdateCandidate(h.key,Number(S.dataset.candEv??0),{evidence:S.value})})}),m.querySelectorAll("[data-cand-field]").forEach(S=>{S.addEventListener("input",()=>{const[M,V]=(S.dataset.candField??"").split(":");t.onUpdateCandidate(h.key,Number(M),{[V]:S.value})})})}function gt(e){const a=D(e.floor14dIdr)??0,t=e.mode==="daily"?e.daily.slice(-21).map(p=>({shortLabel:p.date.slice(5),fullLabel:se(p.date),balance:D(p.closing_balance)??0,inflow:D(p.cash_in)??0,outflow:D(p.cash_out)??0,net:D(p.net_cash)??0})):e.weekly.slice(-16).map(p=>({shortLabel:p.week_end_date.slice(5),fullLabel:`${se(p.week_start_date)} s.d. ${se(p.week_end_date)}`,balance:D(p.closing_balance)??0,inflow:D(p.cash_in)??0,outflow:D(p.cash_out)??0,net:D(p.net_cash)??0}));if(t.length===0)return'<div class="state-box"><p>Belum ada data deret arus kas pada rentang tanggal ini.</p></div>';const n=Math.min(Math.max(0,e.selectedIdx),t.length-1),i=Math.max(a*1.15,...t.map(p=>p.balance),1)*1.08,s=780,o=215,c=68,u=20,f=18,_=34,x=s-c-u,g=o-f-_,b=x/t.length,m=Math.max(10,Math.min(34,Math.floor(b*.6))),h=f+g-a/i*g;let P=`<svg class="chart-svg" viewBox="0 0 ${s} ${o}" role="img" aria-label="Grafik saldo kas terhadap batas aman kas 14 hari">`;for(const p of[0,.5,1]){const d=f+g-p*g,w=Math.round(i*p/1e6);P+=`<line x1="${c}" y1="${d.toFixed(1)}" x2="${s-u}" y2="${d.toFixed(1)}" stroke="#D2DCE8"/>`,P+=`<text x="${c-8}" y="${(d+4).toFixed(1)}" text-anchor="end" font-size="11" fill="#475569">${w} jt</text>`}t.forEach((p,d)=>{const w=c+(d+.5)*b,k=Math.max(3,Math.max(0,p.balance)/i*g),A=f+g-k,j=d===n,T=j?"#2563EB":p.balance<a?"#D97706":"#64748B";P+=`<g data-cf-idx="${d}" style="cursor:pointer;">`,P+=`<rect x="${(w-m/2).toFixed(1)}" y="${A.toFixed(1)}" width="${m}" height="${k.toFixed(1)}" rx="2" fill="${T}"/>`,(t.length<=14||d%2===0||d===t.length-1)&&(P+=`<text x="${w.toFixed(1)}" y="${o-10}" text-anchor="middle" font-size="10.5" font-weight="${j?"700":"400"}" fill="#0F172A">${l(p.shortLabel)}</text>`),P+="</g>"}),a>0&&(P+=`<line x1="${c}" y1="${h.toFixed(1)}" x2="${s-u}" y2="${h.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4"/>`,P+=`<text x="${s-u}" y="${Math.max(14,h-6).toFixed(1)}" text-anchor="end" font-size="11" font-weight="700" fill="#B42318">Batas Aman 14 Hari (${Math.round(a/1e6)} jt)</text>`),P+="</svg>";const $=t[n],y=$.balance-a,R=ne(y,!0),v=t.slice(-8).map(p=>`<tr><td>${l(p.fullLabel)}</td><td class="num">${K(p.inflow)}</td><td class="num">${K(p.outflow)}</td><td class="num">${K(p.balance)}</td></tr>`).join("");return`
    <div class="chart-wrap">${P}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l($.fullLabel)}</strong> (klik batang untuk periksa rincian)</span>
      <span>Kas Masuk: <strong>${K($.inflow)}</strong></span>
      <span>Kas Keluar: <strong>${K($.outflow)}</strong></span>
      <span>Saldo Akhir: <strong>${K($.balance)}</strong></span>
      <span>Selisih dari Batas Aman: <span class="${R}">${K(y,!0)}</span></span>
    </div>
    <details style="margin-top:10px;">
      <summary class="subline" style="min-height:44px; display:inline-flex; align-items:center; font-weight:600;">Lihat tabel deret arus kas</summary>
      <div class="table-scroll" style="margin-top:6px;">
        <table>
          <thead><tr><th scope="col">Periode</th><th scope="col" class="num">Kas Masuk</th><th scope="col" class="num">Kas Keluar</th><th scope="col" class="num">Saldo Akhir</th></tr></thead>
          <tbody>${v}</tbody>
        </table>
      </div>
    </details>
  `}function Ve(e,a=0,t=!1){var ee;const n=e.map((L,q)=>{const S=D(L.value),M=L.kind??(q===0||q===e.length-1?"total":"delta");return{key:L.key,label:L.label,val:S,kind:M}});if(n.map(L=>L.val).filter(L=>L!==null).length===0)return'<div class="state-box"><p>Data aliran laba belum tersedia pada periode ini.</p></div>';let s=0;const o=n.map((L,q)=>{if(L.val===null)return{...L,idx:q,start:null,end:null};if(L.kind==="total")return s=L.val,{...L,idx:q,start:0,end:L.val};const S=s,M=s+L.val;return s=M,{...L,idx:q,start:S,end:M}}),c=[0];o.forEach(L=>{L.start!==null&&c.push(L.start),L.end!==null&&c.push(L.end)});const u=Math.max(...c),f=Math.min(...c),_=Math.max(u-f,1),x=t?.22:.16,g=u+_*x,b=f<0?f-_*x:0,m=Math.max(g-b,1),h=560,P=t?248:236,$=t?64:56,y=16,R=t?28:22,v=t?48:42,p=h-$-y,d=P-R-v,w=p/o.length,k=Math.min(54,Math.max(24,w*.56)),A=L=>R+(g-L)/m*d,j=A(0),T=t?"12.5":"10",B=t?"14.5":"10",E=t?"12.5":"10",I=Math.min(Math.max(0,a),o.length-1),H=((ee=o[0])==null?void 0:ee.val)??null;let N=`<svg class="chart-svg" viewBox="0 0 ${h} ${P}" role="img" aria-label="Grafik waterfall aliran laba 6 langkah dari penjualan ke laba bersih">`;const U=b<0?[g*.85,0,b*.85]:[g*.85,g*.425,0];for(const L of U){const q=A(L),S=Math.abs(L)<.001;N+=`<line x1="${$}" y1="${q.toFixed(1)}" x2="${h-y}" y2="${q.toFixed(1)}" stroke="${S?"#64748B":"#E2E8F0"}" stroke-width="${S?"1.4":"1"}" ${S?'stroke-dasharray="4 3"':""}/>`,N+=`<text x="${$-8}" y="${(q+4).toFixed(1)}" text-anchor="end" font-size="${T}" fill="#475569">${S?"0":`${Math.round(L/1e6)} jt`}</text>`}for(let L=0;L<o.length-1;L++){const q=o[L],S=o[L+1];if(q.end===null||S.start===null)continue;const M=$+(L+.5)*w+k/2,V=$+(L+1.5)*w-k/2,ae=A(q.end);N+=`<line class="wf-connector" x1="${M.toFixed(1)}" y1="${ae.toFixed(1)}" x2="${V.toFixed(1)}" y2="${ae.toFixed(1)}" stroke="#94A3B8" stroke-width="1.2" stroke-dasharray="3 3"/>`}o.forEach((L,q)=>{const S=$+(q+.5)*w,M=S-k/2,V=q===I;if(N+=`<g class="wf-bar" data-wf-idx="${q}" style="cursor:pointer;">`,L.val===null||L.start===null||L.end===null)N+=`<text x="${S.toFixed(1)}" y="${(j-10).toFixed(1)}" text-anchor="middle" font-size="${E}" font-style="italic" fill="#475569">n.a.</text>`;else{const le=A(Math.max(L.start,L.end)),Se=A(Math.min(L.start,L.end)),fe=L.kind==="delta"&&Math.abs(L.val)<.5,xe=fe?3:Math.max(4,Se-le),ve=fe?le-1.5:le;let pe="#1E3A5F";L.kind==="total"?pe=q===0?"#1E3A5F":L.val>=0?"#0F6B43":"#B42318":fe?pe="#64748B":pe=L.val<0?"#B42318":"#0F6B43";const _e=!t&&V;N+=`<rect x="${M.toFixed(1)}" y="${ve.toFixed(1)}" width="${k.toFixed(1)}" height="${xe.toFixed(1)}" rx="2.5" fill="${pe}" stroke="${_e?"#2563EB":"none"}" stroke-width="${_e?"2.2":"0"}"/>`;const ge=Math.round(L.val/1e6),Me=L.kind==="delta"&&ge>0?`+${ge} jt`:`${ge} jt`,je=L.val>=0||L.kind==="delta"?Math.max(t?17:13,ve-(t?7:6)):Math.min(R+d+(t?16:12),ve+xe+(t?15:12));N+=`<text class="${t?"wf-print-val":""}" x="${S.toFixed(1)}" y="${je.toFixed(1)}" text-anchor="middle" font-size="${B}" font-weight="${t||V?"700":"600"}" fill="#0F172A">${l(Me)}</text>`}const ae=L.label.split(" "),te=!t&&V?"700":t?"500":"400";ae.length>1&&L.label.length>10?(N+=`<text x="${S.toFixed(1)}" y="${P-(t?24:20)}" text-anchor="middle" font-size="${E}" font-weight="${te}" fill="#334155">${l(ae[0])}</text>`,N+=`<text x="${S.toFixed(1)}" y="${P-8}" text-anchor="middle" font-size="${E}" font-weight="${te}" fill="#334155">${l(ae.slice(1).join(" "))}</text>`):N+=`<text x="${S.toFixed(1)}" y="${P-(t?14:12)}" text-anchor="middle" font-size="${E}" font-weight="${te}" fill="#334155">${l(L.label)}</text>`,N+="</g>"}),N+="</svg>";const C=o[I],W=C.val!==null&&H!==null&&Math.abs(H)>.01?Math.abs(C.val)/Math.abs(H)*100:null;return`
    <div class="wf-legend" aria-label="Legenda grafik aliran laba">
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>Total</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#B42318;"></span>Menurunkan laba</span>
      <span class="wf-legend-item"><span class="wf-swatch" style="background:#0F6B43;"></span>Menaikkan laba / Laba bersih</span>
    </div>
    <div class="chart-wrap">${N}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(C.label)}</strong> (klik batang untuk rincian)</span>
      <span>Nilai: <strong>${l(K(C.val,C.kind==="delta"))}</strong></span>
      <span>Porsi terhadap penjualan: <strong>${l(Je(W))}</strong></span>
      <span>Posisi berjalan: <strong>${l(K(C.end))}</strong></span>
    </div>
  `}function ke(e,a,t,n=!1){if(!e||!e.labels.length)return'<div class="state-box"><p>Data tren historis belum tersedia.</p></div>';const i=t==="pnl"?e.rev_jt:e.cfo_jt,s=t==="pnl"?e.ni_jt:e.conv_pct,o=t==="pnl"?"Pendapatan (Rp jt)":"Arus Kas Operasi (Rp jt)",c=t==="pnl"?"Laba Bersih (Rp jt)":"Konversi Kas (%)",u=t==="pnl"?"Pendapatan (Rp juta)":"Arus Kas Operasi (Rp juta)",f=t==="pnl"?"Laba Bersih (Rp juta)":"Konversi Kas (%)",_=Math.min(Math.max(0,a),e.labels.length-1),x=[...i,...t==="pnl"?s:[]].filter(I=>I!==null&&Number.isFinite(I)),g=Math.max(...x.map(I=>Math.abs(I)),1)*(n?1.28:1.15),b=n?540:480,m=n?225:215,h=n?18:44,P=16,$=n?30:22,y=n?30:34,R=b-h-P,v=m-$-y,p=R/e.labels.length,d=n?24:12,w=n?8:4;let k=`<svg class="chart-svg" viewBox="0 0 ${b} ${m}" role="img" aria-label="Grafik tren ${l(e.title_suffix)}">`;k+=`<line x1="${h}" y1="${$+v}" x2="${b-P}" y2="${$+v}" stroke="#B6C5D8"/>`,e.labels.forEach((I,H)=>{const N=h+(H+.5)*p,U=i[H]??null,C=s[H]??null,W=H===_,ee=N-d-w/2,L=N+w/2;if(k+=`<g data-trend-idx="${H}" style="cursor:pointer;">`,U===null&&C===null)k+=`<text x="${N.toFixed(1)}" y="${($+v/2).toFixed(1)}" text-anchor="middle" font-size="${n?"12.5":"11"}" font-style="italic" fill="#475569">n.a.</text>`;else{if(U!==null){const q=Math.abs(U)<.001?2:Math.max(4,Math.abs(U)/g*v),S=$+v-q,M=n?"#1E3A5F":W?"#2563EB":"#64748B";if(k+=`<rect x="${ee.toFixed(1)}" y="${S.toFixed(1)}" width="${d}" height="${q.toFixed(1)}" rx="2" fill="${M}"/>`,n){const V=Math.max(17,S-6);k+=`<text class="trend-print-val" x="${(ee+d/2).toFixed(1)}" y="${V.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#0F172A">${Math.round(U)}</text>`}}if(C!==null){const q=t==="pnl"?Math.abs(C)/g:Math.min(1,Math.abs(C)/100),S=Math.abs(C)<.001?2:Math.max(4,q*v),M=$+v-S,V=n?"#2563EB":W?"#1E3A5F":"#94A3B8";if(k+=`<rect x="${L.toFixed(1)}" y="${M.toFixed(1)}" width="${d}" height="${S.toFixed(1)}" rx="2" fill="${V}"/>`,n){const ae=Math.max(17,M-6),te=t==="pnl"?`${Math.round(C)}`:`${Math.round(C)}%`;k+=`<text class="trend-print-val" x="${(L+d/2).toFixed(1)}" y="${ae.toFixed(1)}" text-anchor="middle" font-size="14.5" font-weight="700" fill="#1E3A5F">${te}</text>`}}}k+=`<text x="${N.toFixed(1)}" y="${m-8}" text-anchor="middle" font-size="${n?"13":"10.5"}" font-weight="${!n&&W?"700":"500"}" fill="#0F172A">${l(I)}</text>`,k+="</g>"}),k+="</svg>";const A=i[_],j=s[_],T=A==null?'<span class="val-na">n.a.</span>':`<strong>${A.toFixed(1).replace(".",",")} jt</strong>`,B=j==null?'<span class="val-na">n.a.</span>':t==="pnl"?`<strong>${j.toFixed(1).replace(".",",")} jt</strong>`:`<strong>${Je(j)}</strong>`;return`
    ${n?`<div class="wf-legend" aria-label="Legenda grafik tren">
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#1E3A5F;"></span>${l(u)}</span>
        <span class="wf-legend-item"><span class="wf-swatch" style="background:#2563EB;"></span>${l(f)}</span>
      </div>`:""}
    <div class="chart-wrap">${k}</div>
    <div class="chart-bar-info" aria-live="polite">
      <span><strong>${l(e.labels[_])}</strong></span>
      <span>${l(o)}: ${T}</span>
      <span>${l(c)}: ${B}</span>
    </div>
  `}function Ia(e,a,t,n=!1){if(!e.length)return'<div class="state-box"><p>Horizon proyeksi kas belum tersedia.</p></div>';const i=a.map(d=>D(d)),s=t.map(d=>D(d)),o=[...i,...s].filter(d=>d!==null);if(!o.length)return'<div class="state-box"><p>Angka proyeksi kas belum tersedia (<span class="val-na">n.a.</span>).</p></div>';const c=Math.max(...o.map(d=>Math.abs(d)),1)*(n?1.24:1.15),u=640,f=n?228:210,_=n?68:64,x=18,g=n?28:22,b=n?36:34,m=u-_-x,h=f-g-b,P=m/e.length,$=Math.min(48,P*.52),y=n?"12.5":"10.5",R=n?"14.5":"10";let v=`<svg class="chart-svg" viewBox="0 0 ${u} ${f}" role="img" aria-label="Grafik proyeksi saldo kas 6 bulan">`;for(const d of[0,.5,1]){const w=g+h-d*h;v+=`<line x1="${_}" y1="${w.toFixed(1)}" x2="${u-x}" y2="${w.toFixed(1)}" stroke="#D2DCE8"/>`,v+=`<text x="${_-8}" y="${(w+4).toFixed(1)}" text-anchor="end" font-size="${y}" fill="#475569">${Math.round(c*d/1e6)} jt</text>`}e.forEach((d,w)=>{const k=_+(w+.5)*P,A=i[w],j=s[w];if(A===null)v+=`<text x="${k.toFixed(1)}" y="${(g+h/2).toFixed(1)}" text-anchor="middle" font-size="${y}" font-style="italic" fill="#475569">n.a.</text>`;else{const T=Math.max(4,Math.max(0,A)/c*h),B=g+h-T,E=j!==null&&A<j;v+=`<rect x="${(k-$/2).toFixed(1)}" y="${B.toFixed(1)}" width="${$.toFixed(1)}" height="${T.toFixed(1)}" rx="2" fill="${E?"#D97706":"#1E3A5F"}"/>`;const I=Math.max(n?17:12,B-(n?7:5));v+=`<text class="${n?"proj-print-val":""}" x="${k.toFixed(1)}" y="${I.toFixed(1)}" text-anchor="middle" font-size="${R}" font-weight="${n?"700":"600"}" fill="#0F172A">${Math.round(A/1e6)} jt</text>`}v+=`<text x="${k.toFixed(1)}" y="${f-10}" text-anchor="middle" font-size="${y}" fill="#475569">${l(d)}</text>`});const p=s.find(d=>d!==null&&d>0);if(p){const d=g+h-p/c*h;v+=`<line x1="${_}" y1="${d.toFixed(1)}" x2="${u-x}" y2="${d.toFixed(1)}" stroke="#B42318" stroke-width="2" stroke-dasharray="5 4"/>`}return v+="</svg>",`<div class="chart-wrap">${v}</div>`}function fa(e,a){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!t)return"2026-01-01";const n=new Date(Date.UTC(Number(t[1]),Number(t[2])-1,Number(t[3])+a)),i=new Date(Date.UTC(2026,0,1)),s=new Date(Date.UTC(2026,11,31)),o=n<i?i:n>s?s:n,c=o.getUTCFullYear(),u=String(o.getUTCMonth()+1).padStart(2,"0"),f=String(o.getUTCDate()).padStart(2,"0");return`${c}-${u}-${f}`}function Ma(e,a){return e==="overdue"?{label:`Lewat Tempo (${a} hari)`,cls:"is-danger"}:e==="due_7d"?{label:"Jatuh Tempo 7 Hari",cls:"is-warn"}:e==="paid"?{label:"Lunas",cls:"is-ok"}:{label:"Terjadwal",cls:""}}function ja(e){if(!e)return'<p class="subline">Pilih salah satu faktur pada tabel untuk melihat detail pemasok dan jadwal tempo.</p>';const a=Ma(e.aging_bucket,e.days_overdue);return`
    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
      <p style="margin:0; font-weight:700; font-size:0.98rem;">${l(e.supplier_name)}</p>
      <span class="badge ${a.cls}">${l(a.label)}</span>
    </div>
    <div class="kv-mini">
      <div class="kv-cell"><span>Nomor Faktur</span><strong>${l(e.invoice_id)}</strong></div>
      <div class="kv-cell"><span>Nominal Tagihan</span><strong>${l(K(e.amount_idr))}</strong></div>
      <div class="kv-cell"><span>Tanggal Beli</span><strong>${l(se(e.purchase_date))}</strong></div>
      <div class="kv-cell"><span>Jatuh Tempo</span><strong>${l(se(e.due_date))}</strong></div>
      <div class="kv-cell"><span>Kategori</span><strong>${l(e.item_category)}</strong></div>
      <div class="kv-cell"><span>Termin</span><strong>${e.term_days} hari</strong></div>
    </div>
    <p class="subline"><strong>Uraian:</strong> ${l(e.item_name)}</p>
    <p class="subline"><strong>Unit Bisnis:</strong> ${l(e.entity_name)}</p>
    ${e.paid_date?`<p class="subline"><strong>Tanggal Bayar:</strong> ${l(se(e.paid_date))}</p>`:""}
  `}function oa(e){var o;const a=document.getElementById("mon-drawer"),t=document.getElementById("mon-drawer-backdrop"),n=document.getElementById("mon-drawer-body");if(!a||!t||!n)return!1;const i=((o=e.monPayables)==null?void 0:o.invoices)??[],s=i.find(c=>c.invoice_id===e.monSelectedInvoiceId)??i[0]??null;return n.innerHTML=ja(s),a.classList.toggle("is-open",e.monDrawerOpen),a.setAttribute("aria-hidden",String(!e.monDrawerOpen)),t.classList.toggle("is-open",e.monDrawerOpen),t.setAttribute("aria-hidden",String(!e.monDrawerOpen)),document.querySelectorAll("[data-inv-id]").forEach(c=>{const u=c.closest("tr");if(u){const f=e.monDrawerOpen&&c.dataset.invId===(s==null?void 0:s.invoice_id);u.classList.toggle("is-selected",f)}}),!0}function yt(e,a,t){var fe,xe,ve,pe,_e,ge,Me,Qe,je,pa;if(a.monLoading&&!a.monOverview){e.innerHTML='<div class="state-box" role="status"><p>Memuat data kas likuid dan daftar tagihan pemasok...</p></div>';return}if(a.monError&&!a.monOverview){e.innerHTML=`
      <div class="state-box" role="alert">
        <p>${l(a.monError)}</p>
        <button type="button" class="btn btn-primary" id="btn-mon-retry">Coba Muat Ulang</button>
      </div>
    `,(fe=e.querySelector("#btn-mon-retry"))==null||fe.addEventListener("click",()=>void t.onReload());return}const n=a.monOverview,i=a.monPayables;if(!n||!i){e.innerHTML=`
      <div class="state-box">
        <p>Belum ada data pemantauan kas pada cakupan entitas ini.</p>
        <button type="button" class="btn btn-primary" id="btn-mon-reload">Muat Data Pemantauan</button>
      </div>
    `,(xe=e.querySelector("#btn-mon-reload"))==null||xe.addEventListener("click",()=>void t.onReload());return}const s=n.summary,o=i.summary,c=ma(s.cash_band),u=D(s.liquid_cash_idr),f=D(s.cash_floor_14d_idr),_=D(s.buffer_above_floor_idr),x=D(s.peak_daily_burn_idr),g=D(s.period_cash_in_idr),b=D(s.period_cash_out_idr),m=D(s.period_net_cash_idr),h=D(o.total_open_idr),P=D(o.overdue_idr),$=D(o.due_7d_idr),y=D(o.paid_idr),R=u!==null&&f!==null&&f>0?(u-f)/f*100:null,v=ne(R,!0,!0),p=R===null?'Selisih dari batas aman kas: <span class="val-na">n.a.</span>':`<span class="${v}">${l(Z(R,!0))}</span> ${R>=0?"di atas batas aman kas":"di bawah batas aman kas"}`,d=h!==null&&u!==null&&u>0?h/u*100:null,w=P!==null&&h!==null?h>0?P/h*100:0:null,k=$!==null&&h!==null?h>0?$/h*100:0:null,A=f!==null&&u!==null&&u>0?f/u*100:null,j=g!==null&&b!==null&&b>0?g/b*100:null,T=b!==null&&g!==null&&g>0?b/g*100:null,B=m!==null&&g!==null&&g>0?m/g*100:null,E=x!==null&&f!==null&&f>0?x/f*100:null,I=(h??0)+(y??0),H=y!==null?I>0?y/I*100:0:null,N=["liquid_cash","open_ap","overdue_ap","due_7d_ap"],U=[{key:"liquid_cash",title:`Total Kas Likuid (per ${se(n.as_of)})`,shortTitle:"Total Kas Likuid",badgeText:`${c.text} (${la(s.runway_days)})`,badgeClass:c.badgeClass,valueText:K(s.liquid_cash_idr),footHtml:p},{key:"open_ap",title:"Tagihan Belum Dibayar",badgeText:`${o.total_open_count} faktur`,valueText:K(o.total_open_idr),footHtml:`${l(Z(d))} dari kas likuid`},{key:"overdue_ap",title:"Tagihan Lewat Tempo",badgeText:`${o.overdue_count} faktur`,badgeClass:o.overdue_count>0?"is-danger":"is-ok",valueText:K(o.overdue_idr),footHtml:`${l(Z(w))} dari total tagihan`},{key:"due_7d_ap",title:"Jatuh Tempo 7 Hari",badgeText:`${o.due_7d_count} faktur`,badgeClass:o.due_7d_count>0?"is-warn":"",valueText:K(o.due_7d_idr),footHtml:`${l(Z(k))} dari total tagihan`},{key:"cash_floor",title:"Batas Aman Kas 14 Hari",badgeText:"14 hari",valueText:K(s.cash_floor_14d_idr),footHtml:`${l(Z(A))} dari kas likuid`},{key:"cash_buffer",title:"Selisih dari Batas Aman",badgeText:(_??0)>=0?"Aman":"Defisit",badgeClass:(_??0)>=0?"is-ok":"is-danger",valueText:K(s.buffer_above_floor_idr),footHtml:p},{key:"period_in",title:"Kas Masuk Periode",badgeText:"Masuk",valueText:K(s.period_cash_in_idr),footHtml:`${l(Z(j))} terhadap kas keluar`},{key:"period_out",title:"Kas Keluar Periode",badgeText:"Keluar",valueText:K(s.period_cash_out_idr),footHtml:`${l(Z(T))} dari kas masuk`},{key:"period_net",title:"Arus Kas Bersih Periode",badgeText:(m??0)>=0?"Surplus":"Defisit",badgeClass:(m??0)>=0?"is-ok":"is-warn",valueText:K(s.period_net_cash_idr),footHtml:`${l(Z(B))} dari kas masuk`},{key:"peak_burn",title:"Pengeluaran Harian Tertinggi",badgeText:"Puncak",valueText:K(s.peak_daily_burn_idr),footHtml:`${l(Z(E))} dari batas aman`},{key:"paid_ap",title:"Tagihan Lunas Periode",badgeText:`${o.paid_count} faktur`,badgeClass:"is-ok",valueText:K(o.paid_idr),footHtml:`${l(Z(H))} dari total tagihan`}],C=da(a.kpiSlots,"monitoring",U,N,4),W=La("monitoring",U,C),ee=n.units.length>1?`<div class="unit-pulse-strip" aria-label="Ringkasan likuiditas per unit bisnis">${n.units.map(O=>{const Q=ma(O.cash_band);return`
              <div class="unit-pulse-card">
                <div class="unit-chip-top">
                  <span>${l(O.entity_name)}</span>
                  <span class="badge ${Q.badgeClass}">${l(Q.text)} (${l(la(O.runway_days))})</span>
                </div>
                <div class="unit-chip-nums">
                  <span>Kas: <strong>${l(K(O.liquid_cash_idr))}</strong></span>
                  <span>Batas Aman: ${l(K(O.cash_floor_14d_idr))}</span>
                </div>
              </div>
            `}).join("")}</div>`:"",L=/^2026-\d{2}-\d{2}$/.test(n.as_of)?n.as_of:"2026-12-31",S=[{id:"7d",label:"7 Hari",start:fa(L,-6),end:L},{id:"30d",label:"30 Hari",start:fa(L,-29),end:L},{id:"q4",label:"Q4 2026",start:"2026-10-01",end:"2026-12-31"},{id:"fy",label:"Setahun 2026",start:"2026-01-01",end:"2026-12-31"}].map(O=>{const Q=a.monStartDate===O.start&&a.monEndDate===O.end;return`<button type="button" class="seg-btn" data-date-preset="${O.id}" data-start="${O.start}" data-end="${O.end}" aria-pressed="${Q}">${l(O.label)}</button>`}).join(""),M=a.monChartMode==="daily"?"Tren Saldo Kas Harian":"Tren Saldo Kas Mingguan",V=a.monChartMode==="daily"?"Perbandingan saldo kas harian terhadap batas aman 14 hari.":"Perbandingan saldo kas akhir pekan terhadap batas aman 14 hari.",ae=gt({mode:a.monChartMode,weekly:n.weekly_series,daily:n.daily_series,floor14dIdr:s.cash_floor_14d_idr,selectedIdx:a.monChartIdx}),te=i.invoices,le=te.find(O=>O.invoice_id===a.monSelectedInvoiceId)??te[0]??null,Se=te.length===0?`<div class="state-box">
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
              ${te.map(O=>{const Q=Ma(O.aging_bucket,O.days_overdue);return`
                    <tr class="${a.monDrawerOpen&&(le==null?void 0:le.invoice_id)===O.invoice_id?"is-selected":""}">
                      <td class="sticky-col">
                        <button type="button" class="row-btn" data-inv-id="${l(O.invoice_id)}">
                          <span class="row-btn-main">
                            <span>${l(O.supplier_name)}</span>
                            <span class="row-sub">${l(O.invoice_id)} | ${l(O.item_name)}</span>
                          </span>
                          <span class="row-chevron" aria-hidden="true">&#8250;</span>
                        </button>
                      </td>
                      <td>${l(O.entity_name)}</td>
                      <td style="white-space:nowrap;">${l(se(O.due_date))}</td>
                      <td><span class="badge ${Q.cls}">${l(Q.label)}</span></td>
                      <td class="num">${l(K(O.amount_idr))}</td>
                    </tr>
                  `}).join("")}
            </tbody>
          </table>
        </div>`;e.innerHTML=`
    ${a.monError?`<div class="feedback-banner is-warn" role="alert"><span>${l(a.monError)}</span><button type="button" class="btn" id="btn-mon-retry-inline">Ulangi</button></div>`:""}
    ${ee}

    ${W}

    <article class="card">
      <div class="card-head">
        <div>
          <h2>${l(M)}</h2>
          <p class="subline">${l(V)}</p>
        </div>
        <div class="seg-group" role="group" aria-label="Mode tampilan arus kas">
          <button type="button" class="seg-btn" id="btn-cf-weekly" aria-pressed="${a.monChartMode==="weekly"}">Mingguan</button>
          <button type="button" class="seg-btn" id="btn-cf-daily" aria-pressed="${a.monChartMode==="daily"}">Harian</button>
        </div>
      </div>
      <div class="preset-row seg-scroll-rail">
        <div class="seg-group" role="group" aria-label="Preset rentang waktu pemantauan">
          ${S}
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
      ${ae}
    </article>

    <article class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Tagihan Belum Dibayar dan Riwayat Pemasok</h2>
          <p class="subline">Pilih nama pemasok untuk melihat rincian faktur dan jadwal jatuh tempo.</p>
        </div>
        <span class="badge">${te.length} faktur ditampilkan</span>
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
      ${Se}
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
        ${ja(le)}
      </div>
    </aside>
  `,Aa({root:e,scopeKey:"monitoring",catalog:U,defaultKeys:N,activeKeys:C,onChangeSlots:t.onChangeKpiSlots}),(ve=e.querySelector("#btn-mon-retry-inline"))==null||ve.addEventListener("click",()=>void t.onReload()),(pe=e.querySelector("#btn-cf-weekly"))==null||pe.addEventListener("click",()=>t.onChartModeChange("weekly")),(_e=e.querySelector("#btn-cf-daily"))==null||_e.addEventListener("click",()=>t.onChartModeChange("daily")),e.querySelectorAll("[data-cf-idx]").forEach(O=>{O.addEventListener("click",()=>{t.onSelectChartIdx(Number(O.dataset.cfIdx??0))})}),e.querySelectorAll("[data-date-preset]").forEach(O=>{O.addEventListener("click",()=>{const Q=O.dataset.start||"2026-01-01",be=O.dataset.end||"2026-12-31";t.onDateRangeChange(Q,be)})}),(ge=e.querySelector("#form-date-range"))==null||ge.addEventListener("submit",O=>{var we,Pe;O.preventDefault();const Q=((we=e.querySelector("#mon-start"))==null?void 0:we.value)||"2026-01-01",be=((Pe=e.querySelector("#mon-end"))==null?void 0:Pe.value)||"2026-12-31";if(Q>be){t.onDateValidationError("Tanggal awal tidak boleh melebihi tanggal akhir.");return}t.onDateRangeChange(Q,be)}),(Me=e.querySelector("#form-payables-filter"))==null||Me.addEventListener("submit",O=>{var we,Pe;O.preventDefault();const Q=((we=e.querySelector("#flt-pay-status"))==null?void 0:we.value)??"all",be=((Pe=e.querySelector("#flt-pay-search"))==null?void 0:Pe.value.trim())??"";t.onFilterPayables(Q,be)}),(Qe=e.querySelector("#btn-reset-payables"))==null||Qe.addEventListener("click",()=>{t.onFilterPayables("all","")}),e.querySelectorAll("[data-inv-id]").forEach(O=>{O.addEventListener("click",()=>{const Q=O.dataset.invId;Q&&t.onSelectInvoice(Q)})}),(je=e.querySelector("#btn-close-mon-drawer"))==null||je.addEventListener("click",()=>t.onCloseInvoiceDrawer()),(pa=e.querySelector("#mon-drawer-backdrop"))==null||pa.addEventListener("click",()=>t.onCloseInvoiceDrawer())}const ht=[{key:"Ringkasan",label:"1. Ringkasan Laporan"},{key:"Laba_Rugi",label:"2. Laporan Laba Rugi"},{key:"Arus_Kas",label:"3. Laporan Arus Kas"},{key:"Neraca",label:"4. Neraca"},{key:"Proyeksi_Kas",label:"5. Proyeksi Kas"},{key:"Pajak",label:"6. Laporan Pajak"}],va={Tinggi:0,Sedang:1,Pantau:2},kt={Ringkasan_Grup:"Konsolidasi Grup",Laba_Rugi:"Laba Rugi",Arus_Kas:"Arus Kas",Neraca:"Neraca",Proyeksi_Kas:"Proyeksi Kas",Pajak:"Pajak"};function J(e,a){return e.sections.find(t=>t.key===a)}function z(e,a){return e==null?void 0:e.rows.find(t=>t.key===a)}function re(e,a){for(const t of a){const n=z(e,t);if(n)return n}}function ua(e,a){var t;return(((t=e.findings)==null?void 0:t[a])??[]).filter(n=>n.selected)}function Ke(e){const a=D(e);return a===null?null:Math.abs(a)<.005?"0.00":(-Math.abs(a)).toFixed(2)}function ze(e,a){var n,i,s,o,c,u,f;if(((n=a==null?void 0:a.profit_flow)==null?void 0:n.length)===6&&a.profit_flow.every(_=>_.kind==="total"||_.kind==="delta"))return a.profit_flow;const t=J(e,"Laba_Rugi");return[{key:"GRP-4100",label:"Penjualan",value:((i=z(t,"GRP-4100"))==null?void 0:i.value)??null,kind:"total"},{key:"GRP-5100",label:"HPP Eksternal",value:Ke((s=z(t,"GRP-5100"))==null?void 0:s.value),kind:"delta"},{key:"GRP-5900",label:"HPP Antarunit",value:Ke((o=z(t,"GRP-5900"))==null?void 0:o.value),kind:"delta"},{key:"GRP-6100",label:"OpEx",value:Ke((c=z(t,"GRP-6100"))==null?void 0:c.value),kind:"delta"},{key:"GRP-7100",label:"Pajak",value:Ke((u=z(t,"GRP-7100"))==null?void 0:u.value),kind:"delta"},{key:"GRP-NI",label:"Laba Bersih",value:((f=z(t,"GRP-NI"))==null?void 0:f.value)??null,kind:"total"}]}function Ae(e){var a;return e?((a=e.series)==null?void 0:a[0])??e.value??null:null}function aa(e){var i;if(!e)return null;const a=D(e.bva_pct);if(a!==null)return a;const t=D(Ae(e)),n=D((i=e.fof_series)==null?void 0:i[0]);if(t!==null&&n!==null){const s=t-n;if(Math.abs(s)>.01)return n/Math.abs(s)*100}return null}function X(e,a,t,n="IDR",i){const s=i&&"overrideVal"in i?i.overrideVal:(t==null?void 0:t.value)??null,o=(t==null?void 0:t.unit)??n,c=i&&"overridePct"in i?i.overridePct:(t==null?void 0:t.bva_pct)??null,u=(t==null?void 0:t.bva_pct_unit)??(o==="%"?"pp":"%"),f=ue(t),_=ne(c,!0,f),x=(i==null?void 0:i.pctPrefix)??"BvA";return{key:e,title:a,shortTitle:i==null?void 0:i.shortTitle,valueText:G(s,o),badgeText:i==null?void 0:i.badgeText,badgeClass:i==null?void 0:i.badgeClass,footHtml:`${l(x)} <span class="${_}">${l(Z(c,!0,u))}</span>`}}function $t(e,a){return`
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
  `}function St(e,a,t){var u,f,_,x,g;const n=(b,m)=>{b.some(h=>h.key===m.key)||b.push(m)};if(e==="Ringkasan"){const b=J(a,"Laba_Rugi"),m=J(a,"Arus_Kas"),h=J(a,"Neraca"),P=J(a,"Pajak"),$=(u=a.comparison)==null?void 0:u.neraca_3p,y=re(b,["GRP-NM","GRP-NPM"]),R=y!=null&&y.value&&y.value!=="n.a."?`Margin ${Z(y.value)}`:void 0,v=[];n(v,X("GRP-4100","Pendapatan Usaha",z(b,"GRP-4100"),"IDR",{badgeText:t?"Konsolidasi":"Utama",badgeClass:"is-ok"})),n(v,X("GRP-NI","Laba Bersih",z(b,"GRP-NI"),"IDR",{badgeText:R,badgeClass:"is-ok"})),n(v,X("CF-END","Kas Akhir",z(m,"CF-END"),"IDR",{badgeText:"Likuid"})),n(v,X("BS-TA","Total Aset",z(h,"BS-TA"),"IDR",{badgeText:"Neraca"}));const p=[["GRP-GP","Laba Kotor",z(b,"GRP-GP"),"IDR"],["GRP-EBITDA","EBITDA",z(b,"GRP-EBITDA"),"IDR"],["GRP-EBIT","Laba Usaha (EBIT)",z(b,"GRP-EBIT"),"IDR"],["GRP-NM","Margin Laba Bersih",y,"%"],["CF-CFO","Arus Kas Operasi (CFO)",z(m,"CF-CFO"),"IDR"],["BS-TL","Total Liabilitas",re(h,["BS-TL","GRP-2000"]),"IDR"],["BS-TE","Total Ekuitas",re(h,["BS-TE","GRP-3000"]),"IDR"],["TX-TTC","Total Kontribusi Pajak",z(P,"TX-TTC"),"IDR"]];for(const[d,w,k,A]of p)if(k)n(v,X(d,w,k,A));else if($&&(d==="BS-TL"||d==="BS-TE")){const j=d==="BS-TL"?"GRP-2000":"GRP-3000",T=$.rows[j];T&&T.length>0&&n(v,X(d,w,void 0,"IDR",{overrideVal:T[T.length-1],overridePct:null}))}return{defaultKeys:["GRP-4100","GRP-NI","CF-END","BS-TA"],catalog:v}}if(e==="Laba_Rugi"){const b=J(a,"Laba_Rugi"),m=re(b,["GRP-NM","GRP-NPM"]),h=(m==null?void 0:m.key)??"GRP-NM",P=[];for(const $ of(b==null?void 0:b.rows)??[]){const y=$.key==="GRP-4100",R=$.key==="GRP-4100"?"Pendapatan Usaha":$.key==="GRP-EBIT"?"Laba Usaha (EBIT)":$.key==="GRP-NI"?"Laba Bersih":$.key==="GRP-NM"||$.key==="GRP-NPM"?"Margin Laba Bersih":$.label;n(P,X($.key,R,$,$.unit,{badgeText:y?"Utama":void 0,badgeClass:y?"is-ok":void 0}))}return{defaultKeys:["GRP-4100","GRP-EBIT","GRP-NI",h],catalog:P}}if(e==="Arus_Kas"){const b=J(a,"Arus_Kas"),m=[];for(const h of(b==null?void 0:b.rows)??[]){const P=h.key==="CF-CFO"?"Arus Kas Operasi (CFO)":h.key==="CF-CFI"?"Arus Kas Investasi (CFI)":h.key==="CF-CFF"?"Arus Kas Pendanaan (CFF)":h.key==="CF-END"?"Saldo Kas Akhir":h.label;n(m,X(h.key,P,h,h.unit,{badgeText:h.key==="CF-CFO"?"Operasi":void 0,badgeClass:h.key==="CF-CFO"?"is-ok":void 0}))}return{defaultKeys:["CF-CFO","CF-CFI","CF-CFF","CF-END"],catalog:m}}if(e==="Neraca"){const b=J(a,"Neraca"),m=(f=a.comparison)==null?void 0:f.neraca_3p,h=D((_=z(b,"BS-TA"))==null?void 0:_.value),P=D((x=z(b,"BS-TLE"))==null?void 0:x.value),$=h!==null&&P!==null?h-P:null,y=$!==null&&Math.abs($)<.01,R=$!==null&&h!==null&&Math.abs(h)>.01?$/Math.abs(h)*100:null,v=[];n(v,X("BS-TA","Total Aset",z(b,"BS-TA"),"IDR",{badgeText:y?"Seimbang":"Perlu Cek",badgeClass:y?"is-ok":"is-warn"})),n(v,X("BS-TLE","Total Liabilitas dan Ekuitas",z(b,"BS-TLE"),"IDR"));const p=re(b,["BS-TE","GRP-3000"]);let d="";if(p)d=p.key,n(v,X(p.key,"Total Ekuitas",p,p.unit));else if((g=m==null?void 0:m.rows["GRP-3000"])!=null&&g.length){d="GRP-3000";const k=m.rows["GRP-3000"];n(v,X("GRP-3000","Total Ekuitas",void 0,"IDR",{overrideVal:k[k.length-1],overridePct:null}))}n(v,{key:"BS-DIFF",title:"Selisih Keseimbangan Neraca",shortTitle:"Selisih Neraca",valueText:K($),badgeText:y?"Cocok":"Selisih",badgeClass:y?"is-ok":"is-warn",footHtml:`${l(Z(R))} dari total aset`});for(const k of(b==null?void 0:b.rows)??[]){const A=De(k.key,b,m==null?void 0:m.row_labels);n(v,X(k.key,A,k,k.unit))}if(m)for(const[k,A]of Object.entries(m.rows)){if(k==="GRP-1000"||k==="GRP-2300"||k==="BS-TA"||k==="BS-TLE"||k==="GRP-1110"&&v.some(H=>H.key==="BS-CASH"))continue;const j=De(k,b,m.row_labels),T=A.length>0?A[A.length-1]:null,B=A.length>1?D(A[A.length-2]):null,E=D(T),I=E!==null&&B!==null&&Math.abs(B)>.01?(E-B)/Math.abs(B)*100:null;n(v,X(k,j,void 0,"IDR",{overrideVal:T,overridePct:I,pctPrefix:"Periode"}))}return{defaultKeys:d?["BS-TA","BS-TLE",d,"BS-DIFF"]:["BS-TA","BS-TLE","BS-DIFF"],catalog:v}}if(e==="Proyeksi_Kas"){const b=J(a,"Proyeksi_Kas"),m=re(b,["CP-END","CP-CLOSE"])??(b==null?void 0:b.rows.find(k=>/akhir|close|end/i.test(k.key)||/akhir/i.test(k.label))),h=re(b,["CP-FLR","CP-FLOOR"])??(b==null?void 0:b.rows.find(k=>/floor|flr|lantai|aman/i.test(k.key)||/lantai|batas aman/i.test(k.label))),P=re(b,["CP-BUF"])??(b==null?void 0:b.rows.find(k=>/buf|penyangga|selisih/i.test(k.key)||/penyangga|selisih/i.test(k.label))),$=Ae(m),y=Ae(h),R=Ae(P),v=D(R)!==null&&D(y)!==null&&(D(y)??0)>0?(D(R)??0)/(D(y)??1)*100:null,p=(D(R)??0)>=0,d=[],w=[];m&&(w.push(m.key),n(d,X(m.key,"Proyeksi Kas Akhir (Bulan +1)",m,"IDR",{shortTitle:"Proyeksi Kas Akhir",badgeText:p?"Aman":"Waspada",badgeClass:p?"is-ok":"is-warn",overrideVal:$,overridePct:aa(m),pctPrefix:"FoF"}))),h&&(w.push(h.key),n(d,X(h.key,"Batas Aman Kas 14 Hari",h,"IDR",{overrideVal:y,overridePct:aa(h),pctPrefix:"FoF"}))),P&&(w.push(P.key),n(d,X(P.key,"Selisih dari Batas Aman",P,"IDR",{overrideVal:R,overridePct:v,pctPrefix:p?"Di atas batas aman":"Di bawah batas aman"})));for(const k of(b==null?void 0:b.rows)??[]){const A=k.label.replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman");n(d,X(k.key,A,k,k.unit,{overrideVal:Ae(k),overridePct:aa(k),pctPrefix:"FoF"})),w.length<4&&!w.includes(k.key)&&w.push(k.key)}return{defaultKeys:w,catalog:d}}const i=J(a,"Pajak"),s=[],o=[],c=["TX-TTC","TX-PPH","TX-PPN-NET"];for(const b of(i==null?void 0:i.rows)??[]){const m=b.key==="TX-TTC"?"Total Kontribusi Pajak":b.key==="TX-PPH"?"Estimasi PPh Badan":b.key==="TX-PPN-NET"?"PPN Neto":b.label;n(s,X(b.key,m,b,b.unit,{badgeText:b.key==="TX-TTC"?"Estimasi Internal":b.filing_status??void 0}))}for(const b of c)s.some(m=>m.key===b)&&o.push(b);for(const b of s)o.length<4&&!o.includes(b.key)&&o.push(b.key);return{defaultKeys:o,catalog:s}}function Ka(e,a,t,n){const{defaultKeys:i,catalog:s}=St(a,t,n),o=Math.min(4,s.length),c=da(e.kpiSlots,a,s,i,o),u=new Map(s.map(_=>[_.key,_])),f=c.map(_=>u.get(_)).filter(_=>!!_);return{catalog:s,defaultKeys:i,activeKeys:c,items:f}}function Oa(e){var b,m,h,P,$;if(e.group_matrix&&e.group_matrix.length>0)return e.group_matrix;const a=J(e,"Ringkasan_Grup"),t=J(e,"Laba_Rugi"),n=J(e,"Arus_Kas");if(!a||a.rows.length===0)return[];const i=new Map;let s=null;for(const y of a.rows){const R=D(y.value);if(/eliminasi/i.test(y.key)||/eliminasi/i.test(y.label)){(/pendapatan|revenue|rev|intercompany_elim/i.test(y.key)||/pendapatan/i.test(y.label))&&(s=R!==null?-Math.abs(R):null);continue}if(/consolidated|konsolidasi|total/i.test(y.key))continue;const p=((b=y.label.split(/\s*[-:|]\s*/)[0])==null?void 0:b.trim())||y.label,d=i.get(p)??{label:p,rev:null,ni:null,cash:null};/pendapatan|revenue|4100/i.test(y.key)||/pendapatan/i.test(y.label)?d.rev=R:/laba|net|ni/i.test(y.key)||/laba bersih/i.test(y.label)?d.ni=R:(/kas|cash/i.test(y.key)||/kas akhir/i.test(y.label))&&(d.cash=R),i.set(p,d)}const o=Array.from(i.values());if(o.length===0)return[];const c=o.reduce((y,R)=>y+(R.rev??0),0),u=D((m=z(t,"GRP-4100"))==null?void 0:m.value)??D((h=z(a,"consolidated_revenue"))==null?void 0:h.value)??c+(s??0),f=D((P=z(t,"GRP-NI"))==null?void 0:P.value)??o.reduce((y,R)=>y+(R.ni??0),0),_=D(($=z(n,"CF-END"))==null?void 0:$.value)??o.reduce((y,R)=>y+(R.cash??0),0),x=c>0?c:u>0?u:null,g=o.map((y,R)=>({key:`unit_${R+1}`,label:y.label,kind:"unit",revenue:y.rev!==null?y.rev.toFixed(2):null,revenue_share_pct:y.rev!==null&&x?(y.rev/x*100).toFixed(2):null,net_income:y.ni!==null?y.ni.toFixed(2):null,net_margin_pct:y.ni!==null&&y.rev&&Math.abs(y.rev)>.01?(y.ni/y.rev*100).toFixed(2):null,ending_cash:y.cash!==null?y.cash.toFixed(2):null}));return g.push({key:"eliminasi",label:"Eliminasi Antarunit",kind:"elimination",revenue:s!==null?s.toFixed(2):"0.00",revenue_share_pct:null,net_income:"0.00",net_margin_pct:null,ending_cash:"0.00"}),g.push({key:"total_konsolidasi",label:"Total Konsolidasi",kind:"total",revenue:u.toFixed(2),revenue_share_pct:"100.00",net_income:f.toFixed(2),net_margin_pct:Math.abs(u)>.01?(f/u*100).toFixed(2):null,ending_cash:_.toFixed(2)}),g}function Na(e,a=!1){const t=a?'class="print-table"':"",n=e.map(s=>{const o=s.kind==="total"?"is-total":"",c=s.revenue_share_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(Z(s.revenue_share_pct))}</td>`,u=s.net_margin_pct===null?'<td class="num val-na">n.a.</td>':`<td class="num">${l(Z(s.net_margin_pct))}</td>`;return`
        <tr class="${o}">
          <th scope="row" class="${a?"":"sticky-col"}">${l(s.label)}</th>
          <td class="num">${l(K(s.revenue))}</td>
          ${c}
          <td class="num">${l(K(s.net_income))}</td>
          ${u}
          <td class="num">${l(K(s.ending_cash))}</td>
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
  `}function Te(e,a,t){const n=ua(e,t),i=new Map(((a==null?void 0:a.rows)??[]).map(s=>[s.key,s]));return n.length===0?`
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
        ${n.map(s=>{const o=i.get(s.evidence),c=o?`${o.label}: ${G(o.value,o.unit)}`:s.evidence||"Rujukan belum dipilih";return`
              <div class="decision-row">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                  <h3>${l(s.topic||"Temuan")}</h3>
                  <span class="badge ${s.priority==="Tinggi"?"is-danger":s.priority==="Sedang"?"is-warn":""}">${l(s.priority)}</span>
                </div>
                <p class="subline">${l(s.finding)}</p>
                <span class="evidence-chip">Bukti: ${l(c)}</span>
              </div>
            `}).join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <h2 style="margin-bottom:10px;">Rekomendasi tindakan</h2>
        ${n.map(s=>`
            <div class="decision-row">
              <h3>${l(s.pic_target||"Penanggung jawab belum diisi")}</h3>
              <p class="subline">${l(s.recommendation)}</p>
            </div>
          `).join("")}
      </article>
    </div>
  `}function Ha(e,a){const t=["Ringkasan_Grup","Laba_Rugi","Arus_Kas","Neraca","Proyeksi_Kas","Pajak"],n=[];for(const i of t){const s=J(a,i),o=new Map(((s==null?void 0:s.rows)??[]).map(c=>[c.key,c]));for(const c of ua(e,i)){const u=o.get(c.evidence),f=u?`${u.label}: ${G(u.value,u.unit)}`:c.evidence||"Rujukan belum dipilih";n.push({sectionKey:i,item:c,evidenceText:f})}}return n.sort((i,s)=>(va[i.item.priority]??9)-(va[s.item.priority]??9)),n.slice(0,3)}function ga(e,a,t){const n=Ha(e,a),i=t?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut";return n.length===0?`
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
        ${n.map(({sectionKey:s,item:o,evidenceText:c})=>`
            <div class="decision-row">
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <h3>${l(o.topic||"Temuan")}</h3>
                <div style="display:flex; gap:6px; align-items:center;">
                  <span class="badge">${l(kt[s])}</span>
                  <span class="badge ${o.priority==="Tinggi"?"is-danger":o.priority==="Sedang"?"is-warn":""}">${l(o.priority)}</span>
                </div>
              </div>
              <p class="subline">${l(o.finding)}</p>
              <span class="evidence-chip">Bukti: ${l(c)}</span>
            </div>
          `).join("")}
      </article>
      <article class="card" style="margin-bottom:0;">
        <div class="card-head" style="margin-bottom:10px;">
          <h2>Rekomendasi tindakan</h2>
        </div>
        ${n.map(({item:s})=>`
            <div class="decision-row">
              <h3>${l(s.pic_target||"Penanggung jawab belum diisi")}</h3>
              <p class="subline">${l(s.recommendation)}</p>
            </div>
          `).join("")}
      </article>
    </div>
  `}function Re(e){if(!e||e.rows.length===0)return'<div class="state-box"><p>Belum ada baris rincian untuk bab laporan ini.</p></div>';if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const n=e.period_ids;return`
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
            ${e.rows.map(i=>{var c;const s=((c=i.fof_series)==null?void 0:c[0])??null,o=ne(s,!0,ue(i));return`
                  <tr>
                    <th scope="row" class="sticky-col">${l(i.label)}</th>
                    ${n.map((u,f)=>{var _;return`<td class="num">${l(G(((_=i.series)==null?void 0:_[f])??null,i.unit))}</td>`}).join("")}
                    <td class="num ${o}">${l(G(s,i.unit,!0))}</td>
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
          ${e.rows.map(n=>{const i=ue(n),s=ne(n.delta,!0,i),o=ne(n.bva_pct,!0,i),c=ne(n.yoy_pct,!0,i),u=n.bva_pct_unit??(n.unit==="%"?"poin persentase":"%");return`
                <tr>
                  <th scope="row" class="sticky-col">${l(n.label)}</th>
                  <td class="num">${l(G(n.value,n.unit))}</td>
                  ${t?"":`<td class="num">${l(G(n.budget??null,n.unit))}</td>
                         <td class="num ${s}">${l(G(n.delta??null,n.unit,!0))}</td>
                         <td class="num ${o}">${l(G(n.bva_pct??null,u,!0))}</td>
                         <td class="num ${c}">${l(G(n.yoy_pct??null,u,!0))}</td>`}
                  ${a?`<td>${n.filing_status?`<span class="badge">${l(n.filing_status)}</span>`:'<span class="val-na">n.a.</span>'}</td>`:""}
                </tr>
              `}).join("")}
        </tbody>
      </table>
    </div>
  `}const xt=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"],_t=["CF-CFO","CF-CFI","CF-CFF","CF-FCF","CF-NET","CF-BEGIN","CF-END"],wt=new Set(["CF-CFO","CF-NET","CF-END"]),Pt=new Set(["CP-NET","CP-END","CP-CLOSE","CP-BUF"]);function Tt(e){const a=/^(\d{4})-(\d{2})$/.exec(e.trim());if(!a)return e;const t=xt[Number(a[2])-1];return t?`${t} '${a[1].slice(2)}`:e}function Rt(e){const a=D(e);if(a===null)return"n.a.";const t=Math.round(a/1e6);return t===0?"0":new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(t)}function Lt(e){return e.key==="CP-FLR"||e.key==="CP-FLOOR"?"Batas Aman Kas 14 Hari":e.key==="CP-BUF"?"Selisih dari Batas Aman 14 Hari":e.label.replace(/lantai kas minimum\s*14h/gi,"Batas Aman Kas 14 Hari").replace(/lantai kas 14 hari/gi,"Batas Aman Kas 14 Hari").replace(/buffer di atas batas minimum\s*14h/gi,"Selisih dari Batas Aman 14 Hari").replace(/penyangga di atas lantai/gi,"Selisih dari Batas Aman 14 Hari")}function ta(e,a){var n;if(!e||e.rows.length===0)return"<p>Belum ada baris rincian untuk bab laporan ini.</p>";if(e.key==="Neraca"){const i=(n=a.comparison)==null?void 0:n.neraca_3p;if(i&&i.labels.length>0)return`
        <table class="print-table">
          <thead>
            <tr>
              <th>Pos Neraca</th>
              ${i.labels.map(s=>`<th class="num">${l(s)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${Object.entries(i.rows).map(([s,o])=>`<tr class="${s==="GRP-1000"||s==="GRP-2000"||s==="GRP-3000"||s==="GRP-2300"||s==="BS-TA"||s==="BS-TLE"?"is-total":""}"><th>${l(De(s,e,i.row_labels))}</th>${o.map(c=>`<td class="num ${c===null?"val-na":""}">${l(K(c))}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
      `}if(e.key==="Proyeksi_Kas"&&e.period_ids&&e.period_ids.length>0){const i=e.period_ids;return`
      <table class="print-table">
        <thead>
          <tr>
            <th>Pos Proyeksi Kas (Rp juta)</th>
            ${i.map(s=>`<th class="num">${l(Tt(s))}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${e.rows.map(s=>{const o=Lt(s),c=Pt.has(s.key)?"is-total":"",u=i.map((f,_)=>{var g;const x=((g=s.series)==null?void 0:g[_])??null;if(s.unit==="IDR"){const b=Rt(x);return`<td class="num ${x===null?"val-na":""}">${l(b)}</td>`}return`<td class="num ${x===null?"val-na":""}">${l(G(x,s.unit))}</td>`}).join("");return`<tr class="${c}"><td>${l(o)}</td>${u}</tr>`}).join("")}
        </tbody>
      </table>
    `}if(e.key==="Arus_Kas"){const i=new Map(e.rows.map(c=>[c.key,c])),s=_t.map(c=>i.get(c)).filter(c=>!!c);return`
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
          ${(s.length>0?s:e.rows).map(c=>{const u=c.bva_pct_unit??(c.unit==="%"?"pp":"%"),f=ne(c.bva_pct??null,!0,ue(c));return`<tr class="${wt.has(c.key)?"is-total":""}"><td>${l(c.label)}</td><td class="num">${l(G(c.value,c.unit))}</td><td class="num">${l(G(c.budget??null,c.unit))}</td><td class="num ${f}">${l(Z(c.bva_pct??null,!0,u))}</td></tr>`}).join("")}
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
        ${e.rows.map(i=>{const s=i.bva_pct_unit??(i.unit==="%"?"pp":"%"),o=ne(i.bva_pct??null,!0,ue(i));return`<tr><td>${l(i.label)}</td><td class="num">${l(G(i.value,i.unit))}</td><td class="num">${l(G(i.budget??null,i.unit))}</td><td class="num ${o}">${l(Z(i.bva_pct??null,!0,s))}</td>${t?`<td>${i.filing_status?l(i.filing_status):'<span class="val-na">n.a.</span>'}</td>`:""}</tr>`}).join("")}
      </tbody>
    </table>
  `}function At(e,a,t,n,i="all"){var x;const s=$e(e),o=n?`Laporan Resmi Direksi (Versi ${n.version})`:`Pratinjau Laporan Resmi (Revisi ${((x=e.workspace)==null?void 0:x.revision)??0})`,c=`${(s==null?void 0:s.entity_name)??e.entityId} | ${Ue(e.period,e.cycle)} | Siklus ${qe(e.cycle)}`,u=[{chapter:"Ringkasan",title:"1. Ringkasan Laporan",key:"Ringkasan"},{chapter:"Laba_Rugi",title:"2. Laporan Laba Rugi",key:"Laba_Rugi"},{chapter:"Arus_Kas",title:"3. Laporan Arus Kas",key:"Arus_Kas"},{chapter:"Neraca",title:"4. Neraca",key:"Neraca"},{chapter:"Proyeksi_Kas",title:"5. Proyeksi Kas",key:"Proyeksi_Kas"},{chapter:"Pajak",title:"6. Laporan Pajak",key:"Pajak"}],f=!!(s!=null&&s.is_group);return(i==="chapter"?u.filter(g=>g.chapter===e.repChapter):u).map(g=>{var p,d,w;const b=Ka(e,g.chapter,a,f),m=b.items.length>0?$t(b.items[0],b.items.slice(1)):"";if(g.key==="Ringkasan"){const k=Ha(t,a),A=f?Oa(a):[],j=ze(a,n),T=(p=a.comparison)==null?void 0:p.trend_series,B=f?A.length>0?`<h3 class="print-section-title">Kontribusi Unit Bisnis dan Eliminasi Grup</h3>${Na(A,!0)}`:"":`<div class="print-charts-grid is-summary-charts">
              <div class="print-chart">
                <h3>Aliran Penjualan ke Laba Bersih</h3>
                ${Ve(j,e.repWaterfallIdx,!0)}
              </div>
              ${T?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(T.title_suffix)})</h3>${ke(T,e.repTrendIdx,"pnl",!0)}</div>`:""}
            </div>`;return`
          <section class="print-chapter ${f?"is-compact-chapter":""}" data-print-chapter="${g.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(g.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(o)}</div>
              </div>
              ${m}
              ${B}
              <div class="print-findings-grid">
                <div class="print-box">
                  <h3>${f?"Temuan Utama dan Tindak Lanjut Grup":"Temuan Utama dan Tindak Lanjut"}</h3>
                  ${k.length?`<ul>${k.map(E=>`<li><strong>${l(E.item.topic)}:</strong> ${l(E.item.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
                </div>
                <div class="print-box">
                  <h3>Rekomendasi tindakan</h3>
                  ${k.length?`<ul>${k.map(E=>`<li><strong>${l(E.item.pic_target)}:</strong> ${l(E.item.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
                </div>
              </div>
            </div>
          </section>
        `}const h=J(a,g.key),P=ua(t,g.key);let $="";if(g.key==="Laba_Rugi"){const k=ze(a,n),A=(d=a.comparison)==null?void 0:d.trend_series;$=`
          <div class="print-charts-grid is-pnl-charts">
            <div class="print-chart">
              <h3>Aliran Penjualan ke Laba Bersih</h3>
              ${Ve(k,e.repWaterfallIdx,!0)}
            </div>
            ${A?`<div class="print-chart"><h3>Tren Pendapatan dan Laba Bersih (${l(A.title_suffix)})</h3>${ke(A,e.repTrendIdx,"pnl",!0)}</div>`:""}
          </div>
        `}else if(g.key==="Arus_Kas"){const k=(w=a.comparison)==null?void 0:w.trend_series;k&&($=`<div class="print-chart is-single-chart"><h3>Tren Arus Kas Operasi dan Konversi Kas (${l(k.title_suffix)})</h3>${ke(k,e.repTrendIdx,"cfo",!0)}</div>`)}else if(g.key==="Proyeksi_Kas"){const k=(h==null?void 0:h.period_ids)??[],A=re(h,["CP-END","CP-CLOSE"]),j=re(h,["CP-FLR","CP-FLOOR"]);$=`<div class="print-chart is-single-chart"><h3>Proyeksi Saldo Kas 6 Bulan</h3>${Ia(k,(A==null?void 0:A.series)??[],(j==null?void 0:j.series)??[],!0)}</div>`}const y=`
        <div class="print-findings-grid">
          <div class="print-box">
            <h3>Temuan utama</h3>
            ${P.length?`<ul>${P.map(k=>`<li><strong>${l(k.topic)}:</strong> ${l(k.finding)}</li>`).join("")}</ul>`:"<p>Belum ada temuan terkurasi.</p>"}
          </div>
          <div class="print-box">
            <h3>Rekomendasi tindakan</h3>
            ${P.length?`<ul>${P.map(k=>`<li><strong>${l(k.pic_target)}:</strong> ${l(k.recommendation)}</li>`).join("")}</ul>`:"<p>Belum ada rekomendasi.</p>"}
          </div>
        </div>
      `;if(g.key==="Proyeksi_Kas")return`
          <section class="print-chapter" data-print-chapter="${g.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(g.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(o)}</div>
              </div>
              ${m}
              <div class="print-projection-body">
                <div class="print-projection-table">${ta(h,a)}</div>
                <div class="print-projection-bottom">
                  <div class="print-projection-chart">${$}</div>
                  <div class="print-projection-findings">${y}</div>
                </div>
              </div>
            </div>
          </section>
        `;const R=$.trim().length>0,v=g.key==="Neraca"||g.key==="Pajak";return R?`
          <section class="print-chapter" data-print-chapter="${g.chapter}">
            <div class="print-chapter-fit">
              <div class="print-head">
                <div><h2>${l(g.title)}</h2><div class="print-meta">${l(c)}</div></div>
                <div class="print-meta">${l(o)}</div>
              </div>
              ${m}
              <div class="print-landscape-body is-with-chart">
                <div class="print-col-table">
                  ${ta(h,a)}
                  ${y}
                </div>
                <div class="print-col-side">
                  ${$}
                </div>
              </div>
            </div>
          </section>
        `:`
        <section class="print-chapter ${v?"is-compact-chapter":""}" data-print-chapter="${g.chapter}">
          <div class="print-chapter-fit">
            <div class="print-head">
              <div><h2>${l(g.title)}</h2><div class="print-meta">${l(c)}</div></div>
              <div class="print-meta">${l(o)}</div>
            </div>
            ${m}
            <div class="print-landscape-body is-table-findings">
              <div class="print-col-table">${ta(h,a)}</div>
              <div class="print-col-side">${y}</div>
            </div>
          </div>
        </section>
      `}).join("")}function Ct(e,a){const t=document.getElementById("print-report"),n=e.workspace;if(!t||!n||!e.draft)return!1;const i=e.repSelectedPubId?e.repPublication:null;if(!(i?i.pdf:e.pdfPref))return t.innerHTML="",!1;const o=i?i.report:n.report,c=i?i.draft:e.draft;return t.innerHTML=At(e,o,c,i,a),!0}function Et(e,a,t){var v,p,d,w,k,A,j;const n=a.workspace;if(a.workLoading&&!n){e.innerHTML='<div class="state-box" role="status"><p>Memuat paket Laporan Resmi Direksi...</p></div>';return}if(!n||!a.draft){e.innerHTML='<div class="state-box"><p>Belum ada data laporan untuk cakupan periode ini.</p></div>';return}const i=a.repSelectedPubId?a.repPublication:null,s=i?i.report:n.report,o=i?i.draft:a.draft,c=$e(a),u=!!(c!=null&&c.is_group),f=Fe(a,"publish"),_=(a.lastRun&&a.lastRun.revision===n.revision&&a.lastRun.pdf===a.pdfPref&&a.lastRun.ready?a.lastRun:n.latest_runs.find(T=>T.revision===n.revision&&T.pdf===a.pdfPref&&T.ready))??null,x=n.report.status==="blocked_mismatch"?"Penerbitan konsolidasi grup tertahan karena terdapat selisih rekonsiliasi antarunit.":a.draftDirty?"Simpan draf dan jalankan rekonsiliasi laporan terlebih dahulu sebelum menerbitkan.":_?null:"Jalankan rekonsiliasi pada tab Rekonsiliasi Laporan agar tombol terbit aktif.",g=i?i.pdf:a.pdfPref,b=[`<button type="button" class="seg-btn" data-pub-id="" aria-pressed="${a.repSelectedPubId===null}">Pratinjau Draf (Rev ${n.revision})</button>`,...n.publications.map(T=>`<button type="button" class="seg-btn" data-pub-id="${l(T.id)}" aria-pressed="${a.repSelectedPubId===T.id}">Versi ${T.version}${T.needs_review?" (Perlu ditinjau ulang)":""}</button>`)].join(""),m=ht.map(T=>`<button type="button" role="tab" class="seg-btn" data-rep-ch="${T.key}" aria-selected="${a.repChapter===T.key}">${l(T.label)}</button>`).join(""),h=i!=null&&i.needs_review?`<div class="feedback-banner is-warn" role="alert"><strong>Perlu ditinjau ulang:</strong> Data sumber atau koreksi resmi telah berubah sejak Versi ${i.version} diterbitkan pada ${l(se(i.verified_at))}.</div>`:"",P=g?"":`<div class="feedback-banner is-warn">
        ${i&&!i.pdf?"Edisi terbit ini dibuat tanpa izin cetak PDF.":"Izin cetak PDF untuk pratinjau ini sedang tidak dicentang. Aktifkan kotak centang izin cetak PDF pada tab Rekonsiliasi Laporan."}
      </div>`;let $="",y=null;if(a.repPubLoading)$='<div class="state-box" role="status"><p>Memuat arsip laporan resmi...</p></div>';else if(a.repPubError)$=`<div class="state-box" role="alert"><p>${l(a.repPubError)}</p></div>`;else{const T=Ka(a,a.repChapter,s,u);y={scopeKey:a.repChapter,catalog:T.catalog,defaultKeys:T.defaultKeys,activeKeys:T.activeKeys};const B=La(a.repChapter,T.catalog,T.activeKeys);if(a.repChapter==="Ringkasan")if(u){const E=Oa(s);$=`
          ${B}
          ${E.length>0?Na(E,!1):""}
          ${ga(o,s,!0)}
        `}else{const E=ze(s,i),I=(v=s.comparison)==null?void 0:v.trend_series;$=`
          ${B}
          <div class="grid-2">
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Aliran Penjualan ke Laba Bersih</h2>
                  <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
                </div>
              </div>
              ${Ve(E,a.repWaterfallIdx)}
            </article>
            <article class="card" style="margin-bottom:0;">
              <div class="card-head">
                <div>
                  <h2>Tren Pendapatan dan Laba Bersih</h2>
                  <p class="subline">${l((I==null?void 0:I.title_suffix)??"Historis")}</p>
                </div>
              </div>
              ${ke(I,a.repTrendIdx,"pnl")}
            </article>
          </div>
          ${ga(o,s,!1)}
        `}else if(a.repChapter==="Laba_Rugi"){const E=J(s,"Laba_Rugi"),I=ze(s,i),H=(p=s.comparison)==null?void 0:p.trend_series;$=`
        ${B}

        <div class="grid-2">
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Aliran Penjualan ke Laba Bersih</h2>
                <p class="subline">Pengurangan HPP, beban operasional, dan pajak hingga laba bersih.</p>
              </div>
            </div>
            ${Ve(I,a.repWaterfallIdx)}
          </article>
          <article class="card" style="margin-bottom:0;">
            <div class="card-head">
              <div>
                <h2>Tren Pendapatan dan Laba Bersih</h2>
                <p class="subline">${l((H==null?void 0:H.title_suffix)??"Historis")}</p>
              </div>
            </div>
            ${ke(H,a.repTrendIdx,"pnl")}
          </article>
        </div>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Laba Rugi</h2></div>
          ${Re(E)}
        </article>

        ${Te(o,E,"Laba_Rugi")}
      `}else if(a.repChapter==="Arus_Kas"){const E=J(s,"Arus_Kas"),I=(d=s.comparison)==null?void 0:d.trend_series;$=`
        ${B}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Tren Arus Kas Operasi dan Konversi Kas</h2>
              <p class="subline">${l((I==null?void 0:I.title_suffix)??"Historis")}</p>
            </div>
          </div>
          ${ke(I,a.repTrendIdx,"cfo")}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Laporan Arus Kas</h2></div>
          ${Re(E)}
        </article>

        ${Te(o,E,"Arus_Kas")}
      `}else if(a.repChapter==="Neraca"){const E=J(s,"Neraca"),I=(w=s.comparison)==null?void 0:w.neraca_3p,H=!!(I&&I.labels.length>0),N=H&&a.repNeracaView==="posisi",U=N&&I?`<div class="table-scroll">
              <table aria-label="Neraca">
                <thead>
                  <tr>
                    <th scope="col" class="sticky-col">Pos Neraca</th>
                    ${I.labels.map(C=>`<th scope="col" class="num">${l(C)}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>
                  ${Object.entries(I.rows).map(([C,W])=>`
                      <tr class="${C==="GRP-1000"||C==="GRP-2000"||C==="GRP-3000"||C==="GRP-2300"||C==="BS-TA"||C==="BS-TLE"?"is-total":""}">
                        <th scope="row" class="sticky-col">${l(De(C,E,I.row_labels))}</th>
                        ${W.map(ee=>`<td class="num ${ee===null?"val-na":""}">${l(K(ee))}</td>`).join("")}
                      </tr>`).join("")}
                </tbody>
              </table>
            </div>`:Re(E);$=`
        ${B}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Neraca</h2>
              <p class="subline">${N?"Posisi aset, liabilitas, dan ekuitas antar periode.":"Perbandingan posisi neraca terhadap anggaran dan tahun lalu."}</p>
            </div>
            ${H?`<div class="seg-group" role="group" aria-label="Mode tampilan Neraca">
                    <button type="button" class="seg-btn" data-neraca-view="posisi" aria-pressed="${a.repNeracaView==="posisi"}">Posisi 3 Periode</button>
                    <button type="button" class="seg-btn" data-neraca-view="anggaran" aria-pressed="${a.repNeracaView==="anggaran"}">Perbandingan Anggaran</button>
                  </div>`:""}
          </div>
          ${U}
        </article>

        ${Te(o,E,"Neraca")}
      `}else if(a.repChapter==="Proyeksi_Kas"){const E=J(s,"Proyeksi_Kas"),I=(E==null?void 0:E.period_ids)??[],H=re(E,["CP-END","CP-CLOSE"])??(E==null?void 0:E.rows.find(U=>/akhir|close|end/i.test(U.key)||/akhir/i.test(U.label))),N=re(E,["CP-FLR","CP-FLOOR"])??(E==null?void 0:E.rows.find(U=>/floor|flr|lantai|aman/i.test(U.key)||/lantai|batas aman/i.test(U.label)));$=`
        ${B}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Proyeksi Saldo Kas 6 Bulan</h2>
              <p class="subline">Perkiraan saldo kas bulanan dibandingkan batas aman 14 hari.</p>
            </div>
          </div>
          ${Ia(I,(H==null?void 0:H.series)??[],(N==null?void 0:N.series)??[])}
        </article>

        <article class="card">
          <div class="card-head"><h2>Rincian Proyeksi Kas 6 Bulan</h2></div>
          ${Re(E)}
        </article>

        ${Te(o,E,"Proyeksi_Kas")}
      `}else{const E=J(s,"Pajak"),I=((E==null?void 0:E.rows)??[]).filter(H=>H.key.startsWith("PAID-"));$=`
        ${B}

        <article class="card">
          <div class="card-head">
            <div>
              <h2>Rincian Estimasi Pajak, Setoran, dan Status SPT</h2>
              <p class="subline">Perkiraan cadangan pajak internal, bukan pelaporan SPT ke kantor pajak.</p>
            </div>
            <span class="badge">Estimasi Pajak Internal</span>
          </div>
          ${Re(E)}
          ${I.length>0?`<p class="subline" style="margin-top:10px;">Status SPT yang ditampilkan berasal dari pencatatan bukti setor internal (${I.length} jenis pajak).</p>`:""}
        </article>

        ${Te(o,E,"Pajak")}
      `}}e.innerHTML=`
    <div class="tonal-card">
      <div class="card-head" style="margin-bottom:0;">
        <div class="seg-scroll-rail">
          <div class="seg-group" role="group" aria-label="Pemilih edisi terbit Laporan Resmi">
            ${b}
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          ${f?`<button type="button" class="btn btn-primary" id="btn-publish-report" ${x?"disabled":""}>Terbitkan Versi Resmi</button>`:""}
          <div class="seg-group no-print" role="group" aria-label="Orientasi cetak PDF">
            <button type="button" class="seg-btn" data-print-orient="portrait" aria-pressed="${a.printOrientation==="portrait"}" ${g?"":"disabled"}>Potret</button>
            <button type="button" class="seg-btn" data-print-orient="landscape" aria-pressed="${a.printOrientation==="landscape"}" ${g?"":"disabled"}>Lanskap</button>
          </div>
          <button type="button" class="btn no-print" id="btn-print-chapter" ${g?"":"disabled"}>Cetak PDF Bab Ini</button>
          <button type="button" class="btn no-print" id="btn-print-all" ${g?"":"disabled"}>Cetak Paket 6 Bab</button>
        </div>
      </div>
      ${f&&x?`<p class="subline" style="margin-top:8px;">${l(x)}</p>`:""}
    </div>

    ${h}
    ${P}

    <nav class="seg-scroll-rail" style="margin-bottom:16px;" aria-label="Daftar bab Laporan Resmi">
      <div class="seg-group" role="tablist">
        ${m}
      </div>
    </nav>

    ${$}
  `,y&&Aa({root:e,scopeKey:y.scopeKey,catalog:y.catalog,defaultKeys:y.defaultKeys,activeKeys:y.activeKeys,onChangeSlots:t.onChangeKpiSlots}),e.querySelectorAll("[data-pub-id]").forEach(T=>{T.addEventListener("click",()=>{const B=T.dataset.pubId||null;t.onSelectPublication(B)})}),e.querySelectorAll("[data-rep-ch]").forEach(T=>{T.addEventListener("click",()=>{const B=T.dataset.repCh;B&&t.onSelectChapter(B)})}),e.querySelectorAll("[data-neraca-view]").forEach(T=>{T.addEventListener("click",()=>{const B=T.dataset.neracaView;B&&t.onSelectNeracaView(B)})}),e.querySelectorAll("[data-print-orient]").forEach(T=>{T.addEventListener("click",()=>{const B=T.dataset.printOrient;B&&g&&t.onSelectPrintOrientation(B)})});const R=e.querySelector('[data-rep-ch][aria-selected="true"]');R&&typeof R.scrollIntoView=="function"&&R.scrollIntoView({inline:"nearest",block:"nearest"}),e.querySelectorAll("[data-trend-idx]").forEach(T=>{T.addEventListener("click",()=>{t.onSelectTrendIdx(Number(T.dataset.trendIdx??0))})}),e.querySelectorAll("[data-wf-idx]").forEach(T=>{T.addEventListener("click",()=>{t.onSelectWaterfallIdx(Number(T.dataset.wfIdx??0))})}),(k=e.querySelector("#btn-publish-report"))==null||k.addEventListener("click",()=>{_&&t.onPublish(_.id)}),(A=e.querySelector("#btn-print-chapter"))==null||A.addEventListener("click",()=>{g&&t.onTriggerPrint("chapter")}),(j=e.querySelector("#btn-print-all"))==null||j.addEventListener("click",()=>{g&&t.onTriggerPrint("all")})}const Xe=document.getElementById("app"),r=Ca();let Oe=0,Ne=0,He=0,Ie=null;function Y(e,a){r.feedback={tone:e,text:a}}function ca(e){document.body.dataset.printOrientation=e;let a=document.getElementById("vf-print-page-style");a||(a=document.createElement("style"),a.id="vf-print-page-style",document.head.appendChild(a)),a.textContent=e==="landscape"?"@media print { @page { size: A4 landscape; margin: 7mm 8mm; } }":"@media print { @page { size: A4 portrait; margin: 7mm 8mm; } }"}function qa(){document.body.classList.remove("is-measuring-print");const e=document.getElementById("print-report");e&&(e.querySelectorAll(".print-chapter").forEach(a=>{a.style.height="",a.style.maxHeight="",a.style.overflow="",delete a.dataset.printScale}),e.querySelectorAll(".print-chapter-fit").forEach(a=>{a.style.transform="",a.style.transformOrigin="",a.style.width=""}))}function Bt(e){const a=document.getElementById("print-report");if(!a)return;qa();const t=document.createElement("div");t.style.position="fixed",t.style.left="-9999px",t.style.top="0",t.style.width="100mm",t.style.height="1px",t.style.visibility="hidden",document.body.appendChild(t);const n=t.getBoundingClientRect().width/100||96/25.4;t.remove();const i=e==="landscape"?193:280,s=i*n;document.body.dataset.printOrientation=e,document.body.classList.add("is-measuring-print");try{a.querySelectorAll(".print-chapter").forEach(o=>{const c=o.querySelector(".print-chapter-fit");if(!c)return;const u=Math.max(c.scrollHeight,c.getBoundingClientRect().height);if(u>s&&u>0){const f=Math.max(.48,Math.min(1,(s-2)/u));c.style.transform=`scale(${f.toFixed(4)})`,c.style.transformOrigin="top left",c.style.width=`${(100/f).toFixed(3)}%`,o.style.height=`${i}mm`,o.style.overflow="hidden",o.dataset.printScale=f.toFixed(4)}else o.style.maxHeight=`${i}mm`,o.style.overflow="hidden",o.dataset.printScale="1.0000"})}finally{document.body.classList.remove("is-measuring-print")}}function ya(e,a){a?r.kpiSlots[e]=a:delete r.kpiSlots[e],tt(r.kpiSlots)}function ce(e){if(e instanceof Ce&&e.status===401){Ge(null),r.session=null,r.workspace=null,r.draft=null,r.monOverview=null,r.monPayables=null,r.repPublication=null,r.unitPopoverOpen=!1,r.monDrawerOpen=!1,r.analystDrawerOpen=!1,Ie=null;const a=document.getElementById("print-report");return a&&(a.innerHTML=""),Y("error",e.detail),F(),!0}return!1}function ha(){const e=$e(r);if(!e)return;const a=Ea(e);a.includes(r.cycle)||(r.cycle=a[0]),e.periods.length>0&&(r.period=wa(r.period,r.cycle,e.periods))}async function Ee(){if(!r.session||!r.companyId||!r.entityId)return;const e=++Oe;r.monLoading=!0,r.monError=null,F();try{const[a,t]=await Promise.all([oe.getMonitoringOverview(r.companyId,r.entityId,{start_date:r.monStartDate,end_date:r.monEndDate}),oe.getMonitoringPayables(r.companyId,r.entityId,{status:r.monStatusFilter,search:r.monSearch||void 0})]);if(e!==Oe)return;r.monOverview=a,r.monPayables=t;const n=r.monChartMode==="daily"?a.daily_series.length:a.weekly_series.length;r.monChartIdx=Math.max(0,n-1),t.invoices.length>0&&!t.invoices.some(i=>i.invoice_id===r.monSelectedInvoiceId)&&(r.monSelectedInvoiceId=t.invoices[0].invoice_id)}catch(a){if(e!==Oe||ce(a))return;r.monError=a instanceof Error?a.message:"Gagal memuat data pemantauan kas."}finally{e===Oe&&(r.monLoading=!1,F())}}async function me(e=!1){var t,n,i;if(!r.session||!r.companyId||!r.entityId)return;r.draftDirty&&!e&&Y("warn","Terdapat perubahan draf yang belum disimpan. Simpan atau klik Muat Ulang kembali.");const a=++Ne;r.workLoading=!0,r.workError=null,F();try{const s=await oe.getWorkspace(r.companyId,r.entityId,r.cycle,r.period);if(a!==Ne)return;r.workspace=s,r.draft=it(s.draft),r.draftDirty=!1,r.conflict409=null,r.simResult=null,r.simError=null,r.lastRun=null,r.repSelectedPubId=null,r.repPublication=null,r.repPubError=null;const o=((n=(t=s.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;r.repTrendIdx=Math.max(0,o-1);const c=s.report.sections.some(f=>f.key==="Ringkasan_Grup");r.analystSubTab==="Ringkasan_Grup"&&!c&&(r.analystSubTab="Laba_Rugi");const u=s.report.sections.find(f=>f.key===r.analystSubTab)??s.report.sections[0];r.selectedRowKey=((i=u==null?void 0:u.rows[0])==null?void 0:i.key)??null}catch(s){if(a!==Ne||ce(s))return;r.workError=s instanceof Error?s.message:"Gagal memuat kertas kerja analis."}finally{a===Ne&&(r.workLoading=!1,F())}}async function ka(e){var t,n;const a=++He;if(r.repSelectedPubId=e,r.repPubError=null,!e){r.repPublication=null,r.repPubLoading=!1,F();return}r.repPubLoading=!0,F();try{const i=await oe.getPublication(r.companyId,r.entityId,r.cycle,r.period,e);if(a!==He)return;r.repPublication=i;const s=((n=(t=i.report.comparison)==null?void 0:t.trend_series)==null?void 0:n.labels.length)??0;r.repTrendIdx=Math.max(0,s-1)}catch(i){if(a!==He||ce(i))return;r.repPubError=i instanceof Error?i.message:"Gagal memuat edisi terbitan."}finally{a===He&&(r.repPubLoading=!1,F())}}async function $a(){r.activeTab==="monitoring"?await Ee():await me(!0)}function na(){r.draftDirty||(r.draftDirty=!0,Xe.querySelectorAll(".badge").forEach(a=>{a.textContent==="Tersimpan"&&(a.textContent="Belum tersimpan",a.classList.add("is-warn"))}))}function Ga(){var a;const e=r.monSelectedInvoiceId;if(e){const t=Xe.querySelector(`[data-inv-id="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("konten-utama"))==null||a.focus()}function Ua(){var a;const e=r.selectedRowKey;if(e){const t=Xe.querySelector(`[data-select-row="${CSS.escape(e)}"]`);if(t){t.focus();return}}(a=document.getElementById("btn-open-analyst-drawer"))==null||a.focus()}function ia(e){const a=[];for(let t=0;t<4;t++){const n=e==null?void 0:e[t];a.push({selected:!!(n!=null&&n.selected),priority:(n==null?void 0:n.priority)??"Pantau",topic:(n==null?void 0:n.topic)??"",finding:(n==null?void 0:n.finding)??"",recommendation:(n==null?void 0:n.recommendation)??"",pic_target:(n==null?void 0:n.pic_target)??"",evidence:(n==null?void 0:n.evidence)??""})}return a}const We={async onLogin(e,a){r.feedback=null;try{const t=await oe.login({username:e,password:a});r.session=t.session;const n=t.session.scopes[0];if(!n){Y("warn","Akun Anda belum memiliki cakupan entitas bisnis. Hubungi administrator."),F();return}r.companyId=n.company_id,r.entityId=n.entity_id,ha(),r.activeTab="monitoring",Ie=null,Y("ok",`Selamat datang, ${t.session.full_name}.`),F(),await $a()}catch(t){Y("error",t instanceof Error?t.message:"Gagal masuk ke sistem."),F()}},async onLogout(){try{await oe.logout()}catch{}Ge(null),Object.assign(r,Ca()),Ie=null;const e=document.getElementById("print-report");e&&(e.innerHTML=""),Y("info","Anda telah keluar dari sesi veriFAT Web."),F()},onSelectTab(e){r.activeTab=e,r.unitPopoverOpen=!1,r.monDrawerOpen=!1,r.analystDrawerOpen=!1,r.feedback=null,F(),e==="monitoring"&&!r.monOverview?Ee():(e==="analyst"||e==="reporting")&&!r.workspace&&me(!0)},onSelectEntity(e,a){r.companyId=e,r.entityId=a,r.unitPopoverOpen=!1,r.monDrawerOpen=!1,r.analystDrawerOpen=!1,ha(),r.monOverview=null,r.monPayables=null,r.workspace=null,r.draft=null,r.repPublication=null,r.repSelectedPubId=null,r.feedback=null,F(),$a()},onSelectCycle(e){r.cycle=e,r.unitPopoverOpen=!1,r.analystDrawerOpen=!1;const a=$e(r);a&&a.periods.length>0&&(r.period=wa(r.period,e,a.periods)),r.workspace=null,r.draft=null,r.repPublication=null,r.repSelectedPubId=null,F(),r.activeTab!=="monitoring"&&me(!0)},onSelectPeriod(e){r.period=e,r.analystDrawerOpen=!1,r.workspace=null,r.draft=null,r.repPublication=null,r.repSelectedPubId=null,F(),r.activeTab!=="monitoring"&&me(!0)},onToggleUnitPopover(e){var a;r.unitPopoverOpen=e,Ba(e),e||(a=document.getElementById("btn-unit-popover"))==null||a.focus()},onToggleMobileSheet(e){var a,t;r.mobileSheetOpen=e,lt(e),e?(a=document.getElementById("btn-close-sheet"))==null||a.focus():(t=document.getElementById("btn-mob-sheet"))==null||t.focus()}},he={onReloadWorkspace:me,onSelectSubTab(e){var t,n;r.analystSubTab=e,r.analystDrawerOpen=!1;const a=(t=r.workspace)==null?void 0:t.report.sections.find(i=>i.key===e);a&&(r.selectedRowKey=((n=a.rows[0])==null?void 0:n.key)??null),F()},onSelectComparator(e){r.comparator=e,F()},onSelectRow(e){var a;r.selectedRowKey=e,r.analystDrawerOpen=!0,Le(r,he,!0)||F(),(a=document.getElementById("btn-close-analyst-drawer"))==null||a.focus()},onOpenAnalystDrawer(){var e;r.analystDrawerOpen=!0,Le(r,he,!0)||F(),(e=document.getElementById("btn-close-analyst-drawer"))==null||e.focus()},onCloseAnalystDrawer(){r.analystDrawerOpen=!1,Le(r,he,!1)||F(),Ua()},onSelectLedgerIdx(e){r.selectedLedgerIdx=e,Le(r,he,!0)||F()},onUpdateRowNote(e,a,t){if(!r.draft)return;const n=r.draft.row_notes[e]??{};t.trim()===""?delete n[a]:n[a]=t,r.draft.row_notes[e]=n,na()},onUpdateGeneralNotes(e){r.draft&&(r.draft.notes=e,na())},onAddCorrection(e){if(!r.draft)return;const a=r.draft.corrections.findIndex(t=>t.account===e.account&&t.party===e.party);a>=0?r.draft.corrections[a]=e:r.draft.corrections.push(e),r.draftDirty=!0,Y("info",`Usulan koreksi akun ${e.account} ditambahkan ke draf.`),F()},onRemoveCorrection(e){r.draft&&(r.draft.corrections.splice(e,1),r.draftDirty=!0,F())},onUpdateCandidate(e,a,t){if(!r.draft)return;const n=r.draft.findings[e]??[];for(;n.length<4;)n.push({selected:!1,priority:"Pantau",topic:"",finding:"",recommendation:"",pic_target:"",evidence:""});n[a]={...n[a],...t},r.draft.findings[e]=n,"selected"in t||"priority"in t||"evidence"in t?(r.draftDirty=!0,F()):na()},async onAnalyzeFindings(e){if(!(!r.workspace||!r.draft)){e?r.analyzingFindings=!0:r.analyzingAllFindings=!0,F();try{const a=await oe.analyzeFindings(r.companyId,r.entityId,r.cycle,r.period,e);let t=0;if(a.findings)for(const[n,i]of Object.entries(a.findings))Array.isArray(i)&&(r.draft.findings[n]=ia(i),t+=1);else a.section&&Array.isArray(a.candidates)?(r.draft.findings[a.section]=ia(a.candidates),t=1):e&&Array.isArray(a.candidates)&&(r.draft.findings[e]=ia(a.candidates),t=1);t>0?(r.draftDirty=!0,Y("ok",e?`4 kandidat temuan untuk ${e.replace("_"," ")} berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`:`Kandidat temuan untuk ${t} laporan berhasil disusun ke draf. Tinjau lalu klik Simpan Draf.`)):Y("warn","Analis tidak mengembalikan kandidat temuan baru untuk periode ini.")}catch(a){if(ce(a))return;Y("error",a instanceof Error?a.message:"Gagal menyusun kandidat temuan otomatis.")}finally{r.analyzingFindings=!1,r.analyzingAllFindings=!1,F()}}},async onSaveDraft(){if(!(!r.workspace||!r.draft))try{const e=await oe.saveDraft(r.companyId,r.entityId,r.cycle,r.period,{expected_revision:r.workspace.revision,source_stamp:r.workspace.source_stamp,draft:r.draft});r.workspace.revision=e.revision,r.draftDirty=!1,r.conflict409=null,Y("ok",`Draf revisi ${e.revision} tersimpan.`),F()}catch(e){if(ce(e))return;if(e instanceof Ce&&e.status===409){r.conflict409=e.detail,Y("error",e.detail),F();return}Y("error",e instanceof Error?e.message:"Gagal menyimpan draf."),F()}},async onRunSimulation(e){r.simLoading=!0,r.simError=null,F();try{const a=await oe.simulate(r.companyId,r.entityId,r.cycle,r.period,{assumptions:e});r.simResult=a,r.draft&&(r.draft.simulation={...e},r.draftDirty=!0),Y("ok",`Simulasi untuk cakupan ${a.scope} selesai dihitung.`)}catch(a){if(ce(a))return;r.simError=a instanceof Error?a.message:"Gagal menjalankan simulasi."}finally{r.simLoading=!1,F()}},onTogglePdf(e){r.pdfPref=e,Y("info",e?"Izin cetak PDF diaktifkan untuk pemeriksaan dan penerbitan edisi ini.":"Izin cetak PDF dimatikan untuk pemeriksaan dan penerbitan edisi ini."),F()},async onApproveCorrections(){if(r.workspace)try{const e=await oe.approveCorrections(r.companyId,r.entityId,r.cycle,r.period,{expected_revision:r.workspace.revision,source_stamp:r.workspace.source_stamp});Y("ok",`Koreksi telah disahkan (${e.approved_count} pos, revisi ${e.revision}).`),await me(!0)}catch(e){if(ce(e))return;Y("error",e instanceof Error?e.message:"Pengesahan paket koreksi gagal."),F()}},async onRunChecks(){if(r.workspace)try{const e=await oe.runChecks(r.companyId,r.entityId,r.cycle,r.period,{expected_revision:r.workspace.revision,pdf:r.pdfPref,source_stamp:r.workspace.source_stamp});r.lastRun=e,r.workspace.report=e.report,Y(e.ready?"ok":"warn",e.ready?`Pemeriksaan ${e.id} lulus. Paket siap diterbitkan pada Ruang Laporan Resmi.`:`Pemeriksaan selesai dengan ${e.issues.length} catatan yang perlu dilengkapi.`),F()}catch(e){if(ce(e))return;Y("error",e instanceof Error?e.message:"Pemeriksaan kesiapan gagal dijalankan."),F()}},onOpenReporting(){We.onSelectTab("reporting")}};function Ft(e){if(r.activeTab==="monitoring"){yt(e,r,{onReload:Ee,async onDateRangeChange(a,t){r.monDateError=null,r.monStartDate=a,r.monEndDate=t,await Ee()},onDateValidationError(a){r.monDateError=a,F()},onChartModeChange(a){var n,i;r.monChartMode=a;const t=a==="daily"?((n=r.monOverview)==null?void 0:n.daily_series.length)??0:((i=r.monOverview)==null?void 0:i.weekly_series.length)??0;r.monChartIdx=Math.max(0,t-1),F()},onSelectChartIdx(a){r.monChartIdx=a,F()},async onFilterPayables(a,t){r.monStatusFilter=a,r.monSearch=t,await Ee()},onSelectInvoice(a){var t;r.monSelectedInvoiceId=a,r.monDrawerOpen=!0,oa(r)||F(),(t=document.getElementById("btn-close-mon-drawer"))==null||t.focus()},onCloseInvoiceDrawer(){r.monDrawerOpen=!1,oa(r)||F(),Ga()},onChangeKpiSlots:ya});return}if(r.activeTab==="analyst"){vt(e,r,he);return}Et(e,r,{onSelectChapter(a){r.repChapter=a,F()},onSelectNeracaView(a){r.repNeracaView=a,F()},onSelectPrintOrientation(a){r.printOrientation=a,ca(a),F()},onChangeKpiSlots:ya,onSelectPublication:ka,async onPublish(a){if(r.workspace)try{const t=await oe.publish(r.companyId,r.entityId,r.cycle,r.period,{expected_revision:r.workspace.revision,run_id:a});await me(!0),await ka(t.id),Y("ok",`Laporan resmi Versi ${t.version} berhasil diterbitkan dan terkunci permanen.`),F()}catch(t){if(ce(t))return;Y("error",t instanceof Error?t.message:"Gagal menerbitkan laporan resmi."),F()}},onSelectTrendIdx(a){r.repTrendIdx=a,F()},onSelectWaterfallIdx(a){r.repWaterfallIdx=a,F()},onTriggerPrint(a){ca(r.printOrientation),Ct(r,a)&&(Bt(r.printOrientation),window.print())}})}function F(){const e=!!r.session&&Ie!==r.activeTab;Ie=r.session?r.activeTab:null,ot(Xe,r,We,Ft,e)}document.addEventListener("click",e=>{if(!r.unitPopoverOpen)return;const a=document.getElementById("unit-menu-wrap");a&&!a.contains(e.target)&&(r.unitPopoverOpen=!1,Ba(!1))});document.addEventListener("keydown",e=>{if(e.key==="Escape"){if(r.unitPopoverOpen){We.onToggleUnitPopover(!1);return}if(r.monDrawerOpen){r.monDrawerOpen=!1,oa(r)||F(),Ga();return}if(r.analystDrawerOpen){r.analystDrawerOpen=!1,Le(r,he,!1)||F(),Ua();return}r.mobileSheetOpen&&We.onToggleMobileSheet(!1)}});window.addEventListener("afterprint",()=>{qa()});ca(r.printOrientation);F();
