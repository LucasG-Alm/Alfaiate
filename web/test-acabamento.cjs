// R-PNL-021 em diante
const A = require("node:assert/strict"), path = require("node:path"), url = require("node:url");
const { chromium } = require("playwright");
const pagina = url.pathToFileURL(path.resolve("dist/painel.html")).href;
const ok = (s) => console.log("ok", s);
const abre = async (b, viewport = { width: 1600, height: 900 }) => {
  const p = await (await b.newContext({ viewport })).newPage();
  p.erros = []; p.on("pageerror", (e) => p.erros.push(e)); p.setDefaultTimeout(15000);
  p.avisos = []; p.on("dialog", (d) => { p.avisos.push(d.type()); return d.accept(); });
  await p.goto(pagina); await p.waitForFunction(() => window.pronto && artes().length === 1, null, { timeout: 40000 });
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

const partes = { historico, fechar };
(async () => {
  const b = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
  try {
    const r = await Promise.allSettled(Object.values(partes).map((f) => f(b)));
    for (const x of r) if (x.status === "rejected") { process.exitCode = 1; console.error(x.reason.message.slice(0, 700), (x.reason.stack.match(/test-acabamento.cjs:\d+/g) || []).join(" ")); }
    if (!process.exitCode) console.log("Acabamento OK");
  } finally { await b.close(); }
})();
