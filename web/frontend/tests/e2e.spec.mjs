import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(FRONTEND_ROOT, "..", "..");
const DIST_DIR = path.join(FRONTEND_ROOT, "dist");
const SOURCE_DUCKDB = path.join(REPO_ROOT, "state", "analytics", "verifat_history.duckdb");

const PYTHON_BIN =
  process.env.VERIFAT_PYTHON || "C:\\Users\\rifqi\\.verifat-web\\Scripts\\python.exe";
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  process.env.VERIFAT_TEST_BROWSER,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
].filter(Boolean);

function findBrowser() {
  for (const p of CHROME_CANDIDATES) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on("error", reject);
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitHttp(url, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Layanan ${url} tidak kunjung siap dalam ${timeoutMs}ms`);
}

async function waitPgReady(containerName, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      execFileSync("docker", ["exec", containerName, "pg_isready", "-U", "verifat", "-d", "verifat_e2e"], {
        stdio: "ignore",
      });
      return;
    } catch {}
    await sleep(400);
  }
  throw new Error(`PostgreSQL container ${containerName} belum siap dalam ${timeoutMs}ms`);
}

class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((res, rej) => {
      this.ws.addEventListener("open", res);
      this.ws.addEventListener("error", rej);
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalJS(body) {
    const r = await this.send("Runtime.evaluate", {
      expression: `(async () => { ${body} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(
        `Browser JS error: ${r.exceptionDetails.text} ${JSON.stringify(r.exceptionDetails.exception)}`,
      );
    }
    return r.result?.value;
  }
  close() {
    this.ws.close();
  }
}

async function waitForSelector(cdp, selector, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await cdp.evalJS(`return Boolean(document.querySelector(${JSON.stringify(selector)}));`);
    if (ok) return;
    await sleep(150);
  }
  const snippet = await cdp.evalJS(`return document.body.innerText.slice(0, 400);`);
  throw new Error(`Selector ${selector} tidak muncul dalam ${timeoutMs}ms. Isi layar: ${snippet}`);
}

async function waitForText(cdp, needle, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ok = await cdp.evalJS(`return document.body.innerText.includes(${JSON.stringify(needle)});`);
    if (ok) return;
    await sleep(150);
  }
  const snippet = await cdp.evalJS(`return document.body.innerText.slice(0, 500);`);
  throw new Error(`Teks "${needle}" tidak muncul dalam ${timeoutMs}ms. Isi layar: ${snippet}`);
}

test("E2E peramban nyata: FastAPI + PostgreSQL Docker + DuckDB 2026 (Monitoring, Analis, 6 Bab Reporting, 1440 & 390)", async () => {
  const chromePath = findBrowser();
  assert.ok(chromePath, "Chrome/Edge tidak ditemukan");
  assert.ok(fs.existsSync(PYTHON_BIN), `Python venv tidak ditemukan di ${PYTHON_BIN}`);
  assert.ok(fs.existsSync(SOURCE_DUCKDB), `DuckDB 2026 tidak ditemukan di ${SOURCE_DUCKDB}`);
  assert.ok(fs.existsSync(path.join(DIST_DIR, "index.html")), "dist/index.html belum dibangun (jalankan npm run build)");

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "verifat-e2e-"));
  const isolatedDb = path.join(tmpDir, "verifat_history.duckdb");
  fs.copyFileSync(SOURCE_DUCKDB, isolatedDb);
  for (const companion of ["daily_transactions_2026_full.csv", "duckdb_snapshot_2026_full.json"]) {
    const src = path.join(path.dirname(SOURCE_DUCKDB), companion);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(tmpDir, companion));
  }

  let pgContainer = null;
  let pgDsn = (process.env.VERIFAT_PG_TEST_DSN || "").trim();
  let uvicornProc = null;
  let chromeProc = null;
  const uvicornLogs = [];

  try {
    if (!pgDsn) {
      const pgPort = await getFreePort();
      pgContainer = `verifat-e2e-pg-${Date.now()}`;
      execFileSync(
        "docker",
        [
          "run",
          "-d",
          "--rm",
          "--name",
          pgContainer,
          "-e",
          "POSTGRES_USER=verifat",
          "-e",
          "POSTGRES_PASSWORD=verifat_e2e_pass",
          "-e",
          "POSTGRES_DB=verifat_e2e",
          "-p",
          `127.0.0.1:${pgPort}:5432`,
          "postgres:16-alpine",
        ],
        { stdio: "pipe" },
      );
      await waitPgReady(pgContainer);
      pgDsn = `postgresql://verifat:verifat_e2e_pass@127.0.0.1:${pgPort}/verifat_e2e`;
    }

    const pyEnv = {
      ...process.env,
      PYTHONPATH: REPO_ROOT,
      VERIFAT_ROOT: REPO_ROOT,
      VERIFAT_CONFIG_PROFILE: "demo",
      VERIFAT_PG_DSN: pgDsn,
      VERIFAT_DUCKDB_PATH: isolatedDb,
    };

    const username = `e2e_op_${Date.now().toString().slice(-5)}`;
    const password = "SandiE2E2026!";

    execFileSync(
      PYTHON_BIN,
      [
        "-m",
        "web.backend.services.auth",
        "create-user",
        "--dsn",
        pgDsn,
        "--username",
        username,
        "--full-name",
        "Operator E2E Penuh",
        "--company",
        "induk_group_01",
        "--password",
        password,
        "--entities",
        "bu_01_fnb",
        "bu_02_retail",
        "bu_03_services",
        "bu_04_coffee",
        "bu_04_coffee_pusat",
        "bu_04_coffee_selatan",
        "--permissions",
        "read",
        "edit",
        "approve",
        "run",
        "publish",
        "--group",
      ],
      { cwd: REPO_ROOT, env: pyEnv, stdio: "pipe" },
    );

    const apiPort = await getFreePort();
    const origin = `http://127.0.0.1:${apiPort}`;

    uvicornProc = spawn(
      PYTHON_BIN,
      ["-m", "uvicorn", "web.backend.app:create_app", "--factory", "--host", "127.0.0.1", "--port", String(apiPort)],
      { cwd: REPO_ROOT, env: pyEnv, stdio: ["ignore", "pipe", "pipe"] },
    );
    uvicornProc.stdout.on("data", (d) => uvicornLogs.push(d.toString()));
    uvicornProc.stderr.on("data", (d) => uvicornLogs.push(d.toString()));

    await waitHttp(`${origin}/`);

    const cdpPort = await getFreePort();
    const chromeData = path.join(tmpDir, "chrome-profile");
    chromeProc = spawn(
      chromePath,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${chromeData}`,
        "about:blank",
      ],
      { stdio: "ignore" },
    );

    let targets;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        if (res.ok) {
          targets = await res.json();
          break;
        }
      } catch {}
      await sleep(150);
    }
    assert.ok(targets && targets.length > 0, "Chrome DevTools target tidak terbuka");
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    const cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    // 1. Buka aplikasi di Desktop 1440x900 dan Login
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send("Page.navigate", { url: `${origin}/` });
    await waitForSelector(cdp, "#login-form");

    await cdp.evalJS(`
      document.getElementById("inp-username").value = ${JSON.stringify(username)};
      document.getElementById("inp-password").value = ${JSON.stringify(password)};
      document.getElementById("btn-login-submit").click();
    `);
    await waitForSelector(cdp, "#btn-unit-popover");
    await waitForText(cdp, "Total Kas Likuid");

    // Pastikan tidak ada sidebar kiri, tidak ada #ctx-entity & kontrol Siklus/Periode/PDF tersembunyi di Ruang 1
    const monHeaderClean = await cdp.evalJS(`
      return document.querySelector("aside.nav-rail") === null &&
             document.getElementById("ctx-entity") === null &&
             document.querySelector("[data-ctx-cycle]") === null &&
             document.getElementById("ctx-period") === null &&
             document.getElementById("btn-pdf-ya") === null;
    `);
    assert.equal(monHeaderClean, true, "Bilah konteks Ruang 1 Opsi 5 tidak boleh memuat sidebar, #ctx-entity, Siklus, Periode, atau Preferensi PDF");

    // Uji preset tanggal cepat Q4 2026 lalu kembali ke Setahun 2026
    await cdp.evalJS(`document.querySelector('[data-date-preset="q4"]').click();`);
    await waitForText(cdp, "1 Okt 2026 s.d. 31 Des 2026");
    await cdp.evalJS(`document.querySelector('[data-date-preset="fy"]').click();`);
    await waitForText(cdp, "1 Jan 2026 s.d. 31 Des 2026");

    // 2. Verifikasi Ruang 1 (Monitoring Harian) pada semua 3 unit + Konsolidasi Grup via popover unit tunggal navbar atas
    const entitiesToCheck = ["bu_01_fnb", "bu_02_retail", "bu_03_services", "induk_group_01"];
    for (const ent of entitiesToCheck) {
      const clickedScope = await cdp.evalJS(`
        document.getElementById("btn-unit-popover").click();
        const el = document.querySelector('[data-popover-scope="induk_group_01::${ent}"]');
        if (!el) return { ok: false, avail: Array.from(document.querySelectorAll('[data-popover-scope]')).map(x => x.dataset.popoverScope) };
        el.click();
        return { ok: true };
      `);
      assert.equal(clickedScope.ok, true, `Scope ${ent} tidak ditemukan di popover: ${JSON.stringify(clickedScope.avail)}`);
      await waitForText(cdp, "Operasional Utang, Piutang, dan Rekonsiliasi Bank");
      const monCheck = await cdp.evalJS(`
        const txt = document.querySelector("main").innerText;
        return {
          hasChart: Boolean(document.querySelector("svg.chart-svg")),
          hasRp: txt.includes("Rp "),
          hasRunway: txt.includes("hari"),
          overflow: document.documentElement.scrollWidth - window.innerWidth
        };
      `);
      assert.equal(monCheck.hasChart, true, `Grafik kas harus tampil pada Monitoring ${ent}`);
      assert.equal(monCheck.hasRp, true, `Angka kas Rp harus tampil pada Monitoring ${ent}`);
      assert.equal(monCheck.hasRunway, true, `Runway hari harus tampil pada Monitoring ${ent}`);
      assert.ok(monCheck.overflow <= 0, `Overflow Monitoring ${ent}: ${monCheck.overflow}`);
    }

    // 3. Verifikasi Ruang 2 (Ruang Analis) pada bu_01_fnb periode 2026-09 (Bulanan) + adaptif Triwulanan/Tahunan
    await cdp.evalJS(`
      document.getElementById("btn-unit-popover").click();
      document.querySelector('[data-popover-scope="induk_group_01::bu_01_fnb"]').click();
    `);
    await sleep(300);
    await cdp.evalJS(`
      document.getElementById("btn-analyst-dropdown")?.click();
      document.querySelector('#analyst-dropdown [data-ws="analyst"]')?.click();
    `);
    await waitForSelector(cdp, "#ctx-period");

    // Cek adaptif Triwulanan -> Q1..Q4 2026 dan Tahunan -> FY 2026
    await cdp.evalJS(`document.querySelector('[data-ctx-cycle="quarterly"]').click();`);
    await waitForSelector(cdp, "#ctx-period");
    const qOptsText = await cdp.evalJS(`return Array.from(document.getElementById("ctx-period").options).map(o => o.text);`);
    assert.ok(qOptsText.every((t) => /^Q[1-4] 2026/.test(t)), `Opsi Triwulanan hanya boleh Q1-Q4 2026, dapat: ${JSON.stringify(qOptsText)}`);

    await cdp.evalJS(`document.querySelector('[data-ctx-cycle="annual"]').click();`);
    await waitForSelector(cdp, "#ctx-period");
    const fyOptsText = await cdp.evalJS(`return Array.from(document.getElementById("ctx-period").options).map(o => o.text);`);
    assert.ok(fyOptsText.every((t) => /^FY 2026/.test(t)), `Opsi Tahunan hanya boleh FY 2026, dapat: ${JSON.stringify(fyOptsText)}`);

    await cdp.evalJS(`document.querySelector('[data-ctx-cycle="monthly"]').click();`);
    await waitForSelector(cdp, "#ctx-period");
    await cdp.evalJS(`
      const per = document.getElementById("ctx-period");
      if (Array.from(per.options).some(o => o.value === "2026-09")) {
        per.value = "2026-09";
        per.dispatchEvent(new Event("change"));
      }
    `);
    await waitForSelector(cdp, "#btn-save-draft");

    // Isi 4 kandidat temuan (1 terpilih) untuk seluruh 5 laporan FAT
    const fatTabs = ["Laba_Rugi", "Arus_Kas", "Proyeksi_Kas", "Neraca", "Pajak"];
    for (const tab of fatTabs) {
      await cdp.evalJS(`document.querySelector('[data-an-sub="${tab}"]').click();`);
      await waitForSelector(cdp, "#cand-topic-0");
      await cdp.evalJS(`
        for (let i = 0; i < 4; i++) {
          const evSel = document.getElementById("cand-ev-" + i);
          const firstValid = Array.from(evSel.options).find(o => o.value);
          if (firstValid) {
            evSel.value = firstValid.value;
            evSel.dispatchEvent(new Event("change"));
          }
          const cb = document.querySelector('[data-cand-sel="' + i + '"]');
          const wantSel = i === 0;
          if (cb.checked !== wantSel) {
            cb.checked = wantSel;
            cb.dispatchEvent(new Event("change"));
          }
        }
        for (let i = 0; i < 4; i++) {
          const t = document.getElementById("cand-topic-" + i);
          t.value = "Tinjauan penutupan buku";
          t.dispatchEvent(new Event("input"));
          const f = document.getElementById("cand-finding-" + i);
          f.value = "Saldo pos utama telah diperiksa terhadap buku periode berjalan.";
          f.dispatchEvent(new Event("input"));
          const r = document.getElementById("cand-rec-" + i);
          r.value = "Cocokkan kembali saldo utama pada penutupan periode berikutnya.";
          r.dispatchEvent(new Event("input"));
          const p = document.getElementById("cand-pic-" + i);
          p.value = "Tim keuangan";
          p.dispatchEvent(new Event("input"));
        }
      `);
    }

    // Simpan draf ke PostgreSQL, muat ulang, pastikan tersimpan
    await cdp.evalJS(`document.getElementById("btn-save-draft").click();`);
    await waitForText(cdp, "revisi 1 tersimpan");

    await cdp.evalJS(`document.getElementById("btn-reload-work").click();`);
    await waitForSelector(cdp, "#cand-topic-0");
    await sleep(300);
    const persistedTopic = await cdp.evalJS(`return document.getElementById("cand-topic-0").value;`);
    assert.equal(
      persistedTopic,
      "Tinjauan penutupan buku",
      "Kandidat temuan draf wajib tersimpan dan dimuat kembali dari PostgreSQL",
    );

    // Jalankan Simulasi What-If di Anggaran & Prakiraan (tampil label Simulasi)
    await cdp.evalJS(`document.querySelector('[data-ws="planning"]').click();`);
    await waitForSelector(cdp, '[data-plan-subview="whatif"]');
    await cdp.evalJS(`document.querySelector('[data-plan-subview="whatif"]').click();`);
    await waitForSelector(cdp, "#form-sim-unit");
    await cdp.evalJS(`
      document.getElementById("sim-harga").value = "5";
      document.querySelector('#form-sim-unit button[type="submit"]').click();
    `);
    await waitForText(cdp, "Matriks Sensitivitas Laba Bersih");

    // Kembali ke Ruang Analis, simpan draf pasca simulasi, lalu jalankan Pemeriksaan 6 Tie-Out (PDF Ya)
    await cdp.evalJS(`
      document.getElementById("btn-analyst-dropdown")?.click();
      document.querySelector('#analyst-dropdown [data-ws="analyst"]')?.click();
    `);
    await waitForSelector(cdp, "#btn-save-draft");
    await cdp.evalJS(`document.getElementById("btn-save-draft").click();`);
    await waitForText(cdp, "revisi 2 tersimpan");

    await cdp.evalJS(`
      document.querySelector('[data-an-sub="Pemeriksaan"]').click();
    `);
    await waitForSelector(cdp, "#btn-run-checks");
    const chkChecked = await cdp.evalJS(`return document.getElementById("chk-allow-pdf")?.checked === true;`);
    assert.equal(chkChecked, true, "Kotak centang Izinkan cetak PDF harus tercentang default sebelum menjalankan pemeriksaan");
    await cdp.evalJS(`document.getElementById("btn-run-checks").click();`);
    await waitForText(cdp, "Paket siap diterbitkan");

    // 4. Verifikasi Ruang 3 (Laporan Resmi): Terbitkan Versi 1, buka edisi terbit, periksa Bab 1 bersih + 6 bab + KPI GRP-NM & CP-END
    await cdp.evalJS(`
      window.print = () => { window.__e2ePrintCalls = (window.__e2ePrintCalls || 0) + 1; };
      document.querySelector('[data-ws="reporting"]').click();
    `);
    await waitForSelector(cdp, "#btn-publish-report");
    await cdp.evalJS(`document.getElementById("btn-publish-report").click();`);
    await waitForText(cdp, "Laporan resmi Versi 1 berhasil diterbitkan dan terkunci permanen");
    await waitForText(cdp, "Temuan Utama dan Tindak Lanjut");

    const bab1Check = await cdp.evalJS(`
      const txt = document.querySelector("main").innerText;
      return {
        noVerificationCard: !txt.includes("Status Verifikasi dan Tie-Out Paket Laporan"),
        noFiveFat: !txt.includes("Ikhtisar 5 Laporan FAT"),
        hasHighlights: txt.includes("Temuan Utama dan Tindak Lanjut"),
        hasWaterfall: document.querySelectorAll("[data-wf-idx]").length === 6,
        noPdfInHeader: document.getElementById("btn-pdf-ya") === null
      };
    `);
    assert.deepEqual(bab1Check, {
      noVerificationCard: true,
      noFiveFat: true,
      hasHighlights: true,
      hasWaterfall: true,
      noPdfInHeader: true,
    });

    const chapters = ["Ringkasan", "Laba_Rugi", "Arus_Kas", "Neraca", "Proyeksi_Kas", "Pajak"];
    for (const ch of chapters) {
      await cdp.evalJS(`document.querySelector('[data-rep-ch="${ch}"]').click();`);
      await sleep(160);
      const chCheck = await cdp.evalJS(`
        const txt = document.querySelector("main").innerText;
        return {
          len: txt.trim().length,
          hasRp: txt.includes("Rp "),
          overflow: document.documentElement.scrollWidth - window.innerWidth
        };
      `);
      assert.ok(chCheck.len > 120, `Bab Reporting ${ch} harus memuat isi laporan nyata`);
      assert.equal(chCheck.hasRp, true, `Bab Reporting ${ch} harus menampilkan angka Rupiah nyata`);
      assert.ok(chCheck.overflow <= 0, `Overflow desktop pada bab ${ch}: ${chCheck.overflow}`);
      if (ch === "Laba_Rugi") {
        const wf = await cdp.evalJS(`
          const bars = document.querySelectorAll("[data-wf-idx]");
          const connectors = document.querySelectorAll("line.wf-connector");
          bars[1]?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
          const info = document.querySelector(".chart-bar-info")?.innerText || "";
          const marginRow = Array.from(document.querySelectorAll(".kpi-hero-card, .kpi-compact-row")).find((el) =>
            (el.innerText || "").includes("Margin Laba Bersih"),
          );
          const margin = marginRow?.querySelector(".kpi-num")?.innerText || "";
          return { barCount: bars.length, connectorCount: connectors.length, info, margin };
        `);
        assert.equal(wf.barCount, 6, "E2E Laba Rugi harus menampilkan 6 batang waterfall SOT");
        assert.equal(wf.connectorCount, 5, "E2E Laba Rugi harus menampilkan 5 garis penghubung waterfall");
        assert.ok(wf.info.includes("HPP Eksternal") && wf.info.includes("Rp "), "Klik batang waterfall E2E harus menampilkan detail HPP Eksternal");
        assert.ok(wf.margin && wf.margin.includes("%") && wf.margin !== "n.a.", `Margin Laba Bersih E2E tidak boleh n.a., dapat: ${wf.margin}`);
      }
      if (ch === "Proyeksi_Kas") {
        const pkKpis = await cdp.evalJS(`return Array.from(document.querySelectorAll(".kpi-num")).map((el) => el.innerText);`);
        assert.ok(pkKpis[0]?.includes("Rp "), `KPI Proyeksi Kas Akhir (CP-END) tidak boleh n.a., dapat: ${JSON.stringify(pkKpis)}`);
      }
    }

    // Verifikasi 2 tombol cetak PDF lazy build: Cetak PDF Bab Ini vs Cetak Paket 6 Bab
    const printCheck = await cdp.evalJS(`
      const emptyBefore = document.getElementById("print-report").innerHTML === "";
      const btnChDisabled = document.getElementById("btn-print-chapter").disabled;
      const btnAllDisabled = document.getElementById("btn-print-all").disabled;
      document.getElementById("btn-print-chapter").click();
      const singleCount = document.querySelectorAll("#print-report .print-chapter").length;
      document.getElementById("btn-print-all").click();
      const printText = document.getElementById("print-report").innerText;
      return {
        emptyBefore,
        btnChDisabled,
        btnAllDisabled,
        singleCount,
        hasAll6: printText.includes("1. Ringkasan Laporan") &&
                 printText.includes("2. Laporan Laba Rugi") &&
                 printText.includes("3. Laporan Arus Kas") &&
                 printText.includes("4. Neraca") &&
                 printText.includes("5. Laporan Pajak") &&
                 printText.includes("6. Proyeksi Kas")
      };
    `);
    assert.deepEqual(printCheck, {
      emptyBefore: true,
      btnChDisabled: false,
      btnAllDisabled: false,
      singleCount: 1,
      hasAll6: true,
    });

    // 5. Verifikasi responsivitas ponsel 390x844 pada seluruh ruang kerja (0 overflow)
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await sleep(200);
    for (const ws of ["monitoring", "planning", "analyst", "trends", "reporting"]) {
      if (ws === "analyst" || ws === "trends") {
        await cdp.evalJS(`
          document.getElementById("btn-mob-analyst")?.click();
          document.querySelector('#mobile-analyst-sheet [data-ws="${ws}"]')?.click();
        `);
      } else {
        await cdp.evalJS(`
          const btns = Array.from(document.querySelectorAll('[data-ws="${ws}"]'));
          const vis = btns.find((b) => b.offsetParent !== null);
          if (vis) vis.click();
        `);
      }
      await sleep(280);
      const ovf = await cdp.evalJS(`return document.documentElement.scrollWidth - window.innerWidth;`);
      assert.ok(ovf <= 0, `Horizontal overflow ponsel 390px pada ${ws}: ${ovf}px`);
    }

    const consoleErrors = cdp.events.filter(
      (e) => e.method === "Runtime.consoleAPICalled" && e.params.type === "error",
    );
    const pageErrors = cdp.events.filter((e) => e.method === "Runtime.exceptionThrown");
    assert.equal(consoleErrors.length, 0, `Console errors E2E: ${JSON.stringify(consoleErrors)}`);
    assert.equal(pageErrors.length, 0, `Page errors E2E: ${JSON.stringify(pageErrors)}`);

    cdp.close();
  } catch (err) {
    if (uvicornLogs.length) {
      console.error("UVICORN LOGS:\n" + uvicornLogs.slice(-25).join(""));
    }
    throw err;
  } finally {
    if (chromeProc) chromeProc.kill();
    if (uvicornProc) uvicornProc.kill();
    if (pgContainer) {
      try {
        execFileSync("docker", ["rm", "-f", pgContainer], { stdio: "ignore" });
      } catch {}
    }
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
});
