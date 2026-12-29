const A = require("node:assert/strict"), path = require("node:path"), url = require("node:url");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    let erro; p.on("pageerror", (e) => (erro = e)); p.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 400)));
    p.setDefaultTimeout(15000);
    await p.goto(url.pathToFileURL(path.resolve("dist/painel.html")).href);
    await p.waitForFunction(() => window.pronto, null, { timeout: 40000 });
    const ok = (s) => console.log("ok", s), ev = (f, a) => p.evaluate(f, a);
    const quieto = () => p.waitForFunction(() => window.pronto && meta === null);
    const tela = (x, y) => ev(([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
    const pos = () => ev(() => { const a = arte(), [x, y] = FOLHA[a.p]; return [x + a.x, y + a.y + PECAS[a.p].o]; });
    const arrasta = async (de, ate, solta = true) => { const a = await tela(...de), c = await tela(...ate); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + c[0]) / 2, (a[1] + c[1]) / 2); await p.mouse.move(...c); if (solta) await p.mouse.up(); };
    const png = (cor) => ev((cor) => { const c = document.createElement("canvas"); c.width = 500; c.height = 300; const g = c.getContext("2d"); g.fillStyle = cor; g.fillRect(100, 50, 300, 200); return c.toDataURL().split(",")[1]; }, cor);
    const carrega = async (cor) => { const n = await ev(() => artes().length); await p.setInputFiles("#file", { name: "t.png", mimeType: "image/png", buffer: Buffer.from(await png(cor), "base64") }); await p.waitForFunction((n) => artes().length === n + 1, n); };
    const sel = () => ev(() => { const { p, x, y, w, r, asp } = arte(); return { p, x, y, w, r, asp }; });

    await carrega("#e03050"); let a = await sel();
    A.equal(a.p, "frente"); A.ok(Math.abs(a.asp - 1.5) < 0.02); ok("R-PNL-013 margem transparente");
    const antes = await ev(() => artes().length);
    await p.setInputFiles("#file", { name: "x.png", mimeType: "image/png", buffer: Buffer.from("nada") });
    await p.waitForFunction(() => /ler essa imagem/.test($("#info").textContent)); A.equal(await ev(() => artes().length), antes); ok("R-PNL-013 inválido");

    for (const [id, v] of [["larg", 12], ["ang", 33], ["dv", 9], ["dc", 5]]) await p.fill("#" + id, String(v));
    a = await sel(); const alt = await ev(() => alturaCaixa(arte()));
    A.equal(a.w, 12); A.equal(a.r, 33); A.equal(a.x, 5); A.ok(Math.abs(a.y - alt / 2 - 9) < 0.01); ok("R-PNL-004");
    await p.fill("#ang", "0");

    let q = await pos(); await arrasta(q, [q[0] - 4.6, q[1] + 6], false);
    A.equal((await sel()).x, 0); A.ok(await p.locator(".guia").count() > 0); await p.mouse.up(); A.equal(await p.locator(".guia").count(), 0); ok("R-PNL-003 encaixe");
    q = await pos(); await p.keyboard.down("Alt"); await arrasta(q, [q[0] + 0.5, q[1]]); await p.keyboard.up("Alt");
    A.ok(Math.abs((await sel()).x - 0.5) < 0.2); ok("R-PNL-003 Alt");

    const alca = async (h) => { const r = await p.locator(`[data-h=${h}]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const puxa = async (h, x, y) => { await p.mouse.move(...(await alca(h))); await p.mouse.down(); await p.mouse.move(x, y); await p.mouse.up(); };
    const w0 = (await sel()).w; let e = await alca("tam"); await puxa("tam", e[0] + 25, e[1] + 17); A.ok((await sel()).w > w0 + 2);
    q = await tela(...(await pos())); await puxa("giro", q[0] + 80, q[1] + 2); A.equal((await sel()).r, 90); await p.fill("#ang", "0"); await p.fill("#larg", String(w0)); ok("R-PNL-015");
    A.equal(await ev(() => { const cx = (n) => n.getBoundingClientRect(), t = [...document.querySelectorAll(".tt")].map(cx); return [...document.querySelectorAll(".regua text")].map(cx).filter((r) => t.some((u) => r.left < u.right && r.right > u.left && r.top < u.bottom && r.bottom > u.top)).length; }), 0, "R-PNL-016 régua sobre o nome"); ok("R-PNL-016");
    A.ok(await p.locator(".regua").count() >= 4); await p.click("#regua"); A.equal(await p.locator(".regua").count(), 0); await p.click("#regua"); ok("R-PNL-005");

    q = await pos(); await arrasta(q, await ev(() => [FOLHA.frente[0] + 32, FOLHA.frente[1] + 18]));
    A.equal((await sel()).p, "mangaE"); A.ok(await p.locator(".eco").count() >= 2); ok("R-PNL-002 e R-PNL-006");

    await quieto(); const nomes = () => ev(() => cards.map((c) => c.k)); let n0 = await nomes(); A.equal(n0.length, 3);
    await p.click("#prox"); await quieto(); const n1 = await nomes(); A.equal(n1.length, 3); A.ok(!n1.some((k) => n0.includes(k)));
    for (let i = 0; i < 3; i++) { await p.click("#mais"); await quieto(); }
    A.equal((await nomes()).length, 6); A.equal(new Set(await nomes()).size, 6); A.ok(await p.locator("#mais").isDisabled());
    await p.screenshot({ path: "dist/painel-6.png" });
    const hs = await ev(() => cards.map((c) => c.art.clientHeight)); A.ok(Math.max(...hs) - Math.min(...hs) <= 1, "R-PNL-017 " + hs); ok("R-PNL-017");
    await p.locator("article .fecha").nth(5).click(); A.equal((await nomes()).length, 5);
    await p.locator("article select").first().selectOption("4"); await quieto(); A.equal((await nomes())[0], 4); ok("R-PNL-007");

    await p.click("#fixa");
    const medida = () => ev(() => cards.map((c) => larguraNo(c, 30)));
    A.ok((await medida()).every((v) => Math.abs(v - 30) < 1e-6));
    await p.click("#prop"); const md = await ev(() => cards.map((c) => [larguraNo(c, 30), 30 * larguras[TAM.indexOf(tamanho(c.k))] / larguras[1]]));
    A.ok(md.every(([x, y]) => Math.abs(x - y) < 1e-6)); A.ok(new Set(md.map((v) => v[1])).size > 1); await p.click("#fixa"); ok("R-PNL-008");

    await p.click("#ppg"); await quieto(); A.deepEqual(await ev(() => cards.map((c) => tamanho(c.k))), ["P", "M", "G", "GG"]); ok("R-PNL-010"); await p.click("#ppg"); await quieto();

    await p.locator(".aba").nth(1).click(); A.equal(await ev(() => artes().length), 0); const fr = await tela(0, 50); await p.mouse.click(...fr); A.equal(await ev(() => alvo), "frente"); await carrega("#20a060");
    await p.click("#cmpArte"); await quieto(); const cp = await ev(() => cards.map((c) => [c.k, c.prop])); A.equal(cp.length, 2); A.equal(cp[0][0], cp[1][0]); A.deepEqual(cp.map((c) => c[1]), [0, 1]);
    const verde = (i) => ev((i) => { desenha3d(); const v = cards[i].cv, c = document.createElement("canvas"); c.width = v.width; c.height = v.height; const g = c.getContext("2d"); g.drawImage(v, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j + 1] > d[j] * 1.6 && d[j + 1] > d[j + 2] * 1.25 && d[j + 3] > 200) n++; return n; }, i);
    await ev(() => { yaw = 0; meta = null; }); A.ok(await verde(1) > 500); A.ok(await verde(0) < 50); await p.screenshot({ path: "dist/painel-artes.png" }); ok("R-PNL-009");

    // salto brusco de brilho entre pixels a 4 px, no miolo da arte verde (a borda suavizada fica fora)
    const manchas = await ev(() => { desenha3d(); const v = cards[1].cv, c = document.createElement("canvas"); c.width = v.width; c.height = v.height; const g = c.getContext("2d"); g.drawImage(v, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, ok = (j) => d[j + 1] > d[j] * 1.6 && d[j + 1] > d[j + 2] * 1.25; let n = 0, m = 0; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width - 4; x++) { const j = (y * c.width + x) * 4, k = j + 16; if ([-24, 0, 16, 40].every((o) => ok(j + o))) { n++; if (Math.abs(d[j + 1] - d[k + 1]) > 0.08 * d[j + 1]) m++; } } return m / n; });
    console.log("saltos", (manchas * 100).toFixed(2) + "%"); A.ok(manchas < 0.01, "R-PNL-014 manchas"); ok("R-PNL-014");

    await p.check("#orig"); await p.waitForTimeout(100); A.ok(await verde(1) > 500); await p.uncheck("#orig"); await p.fill("#cor", "#f2f2ee"); ok("R-PNL-011");
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#save")]); await dl.saveAs("dist/painel-export.png");
    const tam = await ev(async () => ultimaExport); A.ok(tam.w > 600 && tam.creditos.every((c) => /CC BY 4\.0/.test(c)) && tam.creditos.length === 2); ok("R-PNL-012");
    await p.click("#cmpArte"); await quieto();
    if (erro) throw erro;
    console.log("Painel OK");
  } finally { await b.close(); }
})().catch((e) => { console.error(e.message.slice(0, 900), (e.stack.match(/test-painel.cjs:\d+/) || [])[0]); process.exitCode = 1; });
