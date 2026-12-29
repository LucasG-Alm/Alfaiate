// R-PNL-021 em diante
const A = require("node:assert/strict"), path = require("node:path"), url = require("node:url");
const { chromium } = require("playwright");
const pagina = url.pathToFileURL(path.resolve("dist/painel.html")).href;
const ok = (s) => console.log("ok", s);
const abre = async (b, viewport = { width: 1600, height: 900 }) => {
  const p = await (await b.newContext({ viewport })).newPage();
  p.erros = []; p.on("pageerror", (e) => p.erros.push(e)); p.setDefaultTimeout(15000);
  p.avisos = []; p.on("dialog", (d) => { p.avisos.push(d.type()); return d.accept(); });
  await p.goto(pagina, { timeout: 40000 }); await p.waitForFunction(() => window.pronto && artes().length === 1, null, { timeout: 40000 });
  return p;
};

async function historico(b) {
  const p = await abre(b), ev = (f, a) => p.evaluate(f, a);
  const tela = (x, y) => ev(([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return [q.x, q.y]; }, [x, y]);
  const e = () => ev(() => JSON.stringify([props.map((q) => q.artes.map(({ p, x, y, w, r }) => [p, x, y, w, r])), cor, origU.value, proporcional]));
  const z = () => p.keyboard.press("Control+z"), y = () => p.keyboard.press("Control+y");
  const passos = [await e()]; A.ok(await p.locator("#desfaz").isDisabled());
  const guarda = async () => { const v = await e(); A.notEqual(v, passos.at(-1), "passo " + passos.length); passos.push(v); };
  // arraste em vários movimentos: um passo só
  const [ax, ay] = await ev(() => { const a = artes()[0]; return [a.x, a.y + PECAS.frente.o]; });
  await p.mouse.move(...(await tela(ax, ay))); await p.mouse.down();
  for (let i = 1; i < 6; i++) await p.mouse.move(...(await tela(ax + 1.5 * i, ay + 2 * i)));
  await p.mouse.up(); await guarda();
  await p.fill("#ang", "20"); await p.keyboard.press("Tab"); await guarda();
  await p.fill("#cor", "#c04040"); await p.locator("#cor").dispatchEvent("change"); await guarda();
  await p.check("#orig"); await guarda();
  await p.click("#prop"); await guarda();
  await p.click("#copia"); await guarda();
  const png = await ev(() => { const c = document.createElement("canvas"); c.width = c.height = 50; c.getContext("2d").fillRect(0, 0, 50, 50); return c.toDataURL().split(",")[1]; });
  await p.setInputFiles("#file", { name: "a.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") }); await p.waitForFunction(() => artes().length === 2); await guarda();
  await p.click("#tira"); await guarda();
  for (let i = passos.length - 2; i >= 0; i--) { await z(); A.equal(await e(), passos[i], "desfaz " + i); }
  await z(); A.equal(await e(), passos[0]); A.ok(await p.locator("#desfaz").isDisabled()); A.equal(await p.inputValue("#cor"), "#252934");
  for (let i = 1; i < passos.length; i++) { await y(); A.equal(await e(), passos[i], "refaz " + i); }
  await p.click("#desfaz"); await p.keyboard.press("Control+Shift+z"); A.equal(await e(), passos.at(-1));
  await p.click("#desfaz"); await p.click("#fixa"); A.ok(await p.locator("#refaz").isDisabled());
  // valor ainda sendo digitado também volta
  await ev(() => { sel = 0; desenha(); }); const antes = await e(); await p.fill("#larg", "17"); A.notEqual(await e(), antes); await z(); A.equal(await e(), antes);
  if (p.erros.length) throw p.erros[0]; ok("R-PNL-021"); await p.context().close();
}

async function fechar(b) {
  const p = await abre(b); await p.click("#prox"); await p.waitForFunction(() => window.pronto);
  await p.close({ runBeforeUnload: true }); await new Promise((r) => setTimeout(r, 600)); A.ok(p.isClosed()); A.equal(p.avisos.length, 0);
  const q = await abre(b); await q.click("#prop"); await q.close({ runBeforeUnload: true });
  await new Promise((r) => setTimeout(r, 600)); A.deepEqual(q.avisos, ["beforeunload"]); ok("R-PNL-022");
}

async function nome(b) {
  const p = await abre(b); await p.fill("#nome", "Culto: jovens/2027"); await p.keyboard.press("Tab");
  const baixa = async (s) => { const [d] = await Promise.all([p.waitForEvent("download"), p.click(s)]); return d; };
  const prova = await baixa("#salvaProva"); A.equal(prova.suggestedFilename(), "Culto jovens 2027.json"); await prova.saveAs("dist/teste-nome.json");
  A.equal((await baixa("#save")).suggestedFilename(), "Culto jovens 2027.png");
  const q = await abre(b); await q.setInputFiles("#fileProva", "dist/teste-nome.json"); await q.waitForFunction(() => $("#nome").value !== ""); A.equal(await q.inputValue("#nome"), "Culto: jovens/2027");
  const velha = JSON.parse(require("node:fs").readFileSync("dist/teste-nome.json")); delete velha.nome;
  await q.setInputFiles("#fileProva", { name: "v.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(velha)) }); await q.waitForFunction(() => $("#nome").value === ""); ok("R-PNL-023");
}

async function telas(b) {
  const p = await abre(b), ev = (f, a) => p.evaluate(f, a);
  await ev(() => { sel = -1; desenha(); }); A.ok(await p.locator("#larg").isHidden()); A.ok(await p.locator("#tira").isHidden()); const y0 = await ev(() => svg.getBoundingClientRect().toJSON());
  await ev(() => { sel = 0; desenha(); }); A.ok(await p.locator("#larg").isVisible()); A.deepEqual(await ev(() => svg.getBoundingClientRect().toJSON()), y0); ok("R-PNL-024");
  for (let i = 0; i < 3; i++) { await p.click("#mais"); await p.waitForFunction(() => window.pronto); }
  A.ok(await ev(() => cards.every((c) => { const v = c.cv.getBoundingClientRect(); return [...c.art.querySelectorAll("select,span,button")].every((e) => e.offsetWidth === 0 || e.getBoundingClientRect().top >= v.bottom - 1); }))); 
  A.ok(await ev(() => cards.every((c) => /^[^·]+ · (P|M|G|GG)( estimado)?$/.test(c.art.querySelector("select").selectedOptions[0].textContent)))); A.equal(new Set(await ev(() => NOMES)).size, 14); ok("R-PNL-025");
  for (const [width, height] of [[1366, 768], [1600, 900], [1920, 1080]]) {
    await p.setViewportSize({ width, height }); await p.waitForTimeout(150);
    const r = await ev(() => ({ rola: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight], fora: [...document.querySelectorAll("button,input,select,label")].filter((e) => e.offsetWidth && !e.closest("dialog")).filter((e) => { const q = e.getBoundingClientRect(); return q.left < 0 || q.top < 0 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2 && e.tagName === "BUTTON"; }).map((e) => e.id || e.textContent), h: svg.clientHeight }));
    A.deepEqual(await ev(() => { const v = svg.getBoundingClientRect(); return [...document.querySelectorAll(".regua text")].filter((t) => { const q = t.getBoundingClientRect(); return q.left < v.left + 2 || q.right > v.right - 2; }).map((t) => t.textContent); }), [], width + " régua cortada");
    await p.screenshot({ path: `dist/tela-${width}.png` });
    A.ok(r.rola[0] <= 0 && r.rola[1] <= 0, width + " rola " + r.rola); A.deepEqual(r.fora, []); A.ok(r.h > height * 0.55, width + " molde " + r.h);
  }
  ok("R-PNL-027"); if (p.erros.length) throw p.erros[0];
}

async function modos(b) {
  const p = await abre(b), ks = () => p.evaluate(() => cards.map((c) => c.k)), pronto = () => p.waitForFunction(() => window.pronto);
  await p.click("#prox"); await pronto(); const antes = await ks(); await p.click("#copia"); await p.locator(".aba").first().click();
  for (const m of ["#ppg", "#cmpArte"]) { await p.click(m); await pronto(); A.ok(await p.locator(m).evaluate((e) => e.classList.contains("on"))); A.equal(await p.locator("#modos .on").count(), 1); }
  await p.screenshot({ path: "dist/tela-artes.png" });
  await p.click("#pessoas"); await pronto(); A.deepEqual(await ks(), antes); A.ok(await p.locator("#pessoas").evaluate((e) => e.classList.contains("on"))); ok("R-PNL-028");
}

async function abertura(b) {
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); p.setDefaultTimeout(40000);
  await p.addInitScript(() => { window.textos = []; new MutationObserver(() => { const t = document.querySelector("#abertura p")?.textContent; if (t && t !== window.textos.at(-1)) window.textos.push(t); }).observe(document, { subtree: true, childList: true, characterData: true }); });
  await p.goto(pagina, { waitUntil: "commit" }); await p.waitForSelector("#abertura", { state: "visible" }); await p.waitForFunction(() => window.pronto && artes().length === 1);
  await p.waitForSelector("#abertura", { state: "hidden" }); const t = await p.evaluate(() => textos.join("|")); for (const n of ["0 de 3", "3 de 3"]) A.ok(t.includes(n), t);
  const q = await (await b.newContext()).newPage(); q.setDefaultTimeout(40000);
  await q.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; });
  await q.goto(pagina); await q.waitForFunction(() => /aceleração/.test(document.querySelector("#abertura p")?.textContent)); A.ok(await q.locator("#abertura").isVisible()); await q.screenshot({ path: "dist/tela-erro.png" }); ok("R-PNL-026");
}

const partes = { historico, fechar, nome, telas, modos, abertura };
(async () => {
  const b = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
  try {
    const r = [], pedidas = process.argv.slice(2), fila = Object.keys(partes).filter((n) => !pedidas.length || pedidas.includes(n)).map((n) => partes[n]); // node test-acabamento.cjs telas modos
    const roda = async () => { for (let f; (f = fila.shift()); ) r.push(...(await Promise.allSettled([f(b)]))); };
    await Promise.all([roda(), roda()]);
    for (const x of r) if (x.status === "rejected") { process.exitCode = 1; console.error(x.reason.message.slice(0, 700), (x.reason.stack.match(/test-acabamento.cjs:\d+/g) || []).join(" ")); }
    if (!process.exitCode) console.log("Acabamento OK");
  } finally { await b.close(); }
})();
