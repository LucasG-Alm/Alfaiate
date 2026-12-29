// R-PNL-013 (formatos e soltar arquivo), R-PNL-018, R-PNL-019 e R-PNL-020
const A = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), url = require("node:url");
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({ channel: "msedge", args: ["--enable-unsafe-swiftshader"] });
  try {
    const erros = [], ok = (s) => console.log("ok", s);
    // cada chamada é um navegador limpo, como outro computador
    const abre = async () => {
      const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
      p.on("pageerror", (e) => erros.push(e)); p.setDefaultTimeout(15000);
      p.avisos = []; p.aceita = true; p.on("dialog", (d) => { p.avisos.push(d.message()); return p.aceita ? d.accept() : d.dismiss(); });
      await p.goto(url.pathToFileURL(path.resolve("dist/painel.html")).href);
      await p.waitForFunction(() => window.pronto && artes().length === 1, null, { timeout: 40000 });
      return p;
    };
    const imagem = (p, tipo, cor) => p.evaluate(([t, cor]) => { const c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); g.fillStyle = cor; g.fillRect(0, 0, 300, 200); return c.toDataURL(t).split(",")[1]; }, [tipo, cor]);
    const solta = (p, seletor, nome, tipo, base64) => p.evaluate(([s, nome, tipo, d]) => { const t = new DataTransfer(); t.items.add(new File([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], nome, { type: tipo })); document.querySelector(s).dispatchEvent(new DragEvent("drop", { dataTransfer: t, bubbles: true, cancelable: true })); }, [seletor, nome, tipo, base64]);
    const quadros = (p) => p.evaluate(() => { yaw = 0; pitch = 0; meta = null; desenha3d(); return cards.map((c) => c.cv.toDataURL()); });
    const resumo = (p) => p.evaluate(() => JSON.stringify({ props: props.map((q) => q.artes.map(({ p, x, y, w, r, src }) => ({ p, x, y, w, r, src }))), cor, orig: origU.value, proporcional, larguras, medido, manual, ks: cards.map((c) => c.k), ativa }));

    const p = await abre();
    await p.setInputFiles("#file", { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from(await imagem(p, "image/jpeg", "#c03040"), "base64") });
    await p.waitForFunction(() => artes().length === 2);
    await solta(p, '#flat [data-p="costas"]', "b.webp", "image/webp", await imagem(p, "image/webp", "#30a050"));
    await p.waitForFunction(() => artes().length === 3);
    A.equal(await p.evaluate(() => arte().p), "costas"); A.ok(Math.abs((await p.evaluate(() => arte().asp)) - 1.5) < 0.02); ok("R-PNL-013 JPEG, WebP e soltar");

    await p.evaluate(() => { const a = artes()[1]; a.x = 6; a.y = 35; a.w = 14; a.r = 25; tudo(); });
    await p.click("#copia"); await p.fill("#cor", "#d8c060"); await p.click("#prop"); await p.click("#mais"); await p.waitForFunction(() => window.pronto && cards.length === 4);
    await p.evaluate(() => { larguras[2] = 56; medido[2] = true; manual[4] = "G"; desenha(); rotula(); });
    const antes = await resumo(p), fotos = await quadros(p);
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#salvaProva")]);
    await dl.saveAs("dist/teste-prova.json"); const arq = fs.readFileSync("dist/teste-prova.json");
    A.equal(new Set(JSON.parse(arq).imagens).size, 3); // duplicada não repete imagem

    const q = await abre();
    await q.setInputFiles("#fileProva", "dist/teste-prova.json"); await q.waitForFunction(() => window.pronto && cards.length === 4);
    A.equal(await resumo(q), antes); A.deepEqual(await quadros(q), fotos); A.equal(await q.inputValue("#cor"), "#d8c060");
    A.equal(await q.evaluate(() => localStorage.getItem("alfaiate.chest.v1")), null); A.equal(q.avisos.length, 0); ok("R-PNL-018 outro navegador, mesma imagem");

    const boa = JSON.parse(arq), ruins = { texto: "nada", vazio: "null", versao: JSON.stringify({ ...boa, versao: 99 }) };
    const muda = (f) => { const c = JSON.parse(arq); f(c); return JSON.stringify(c); };
    ruins.peca = muda((c) => (c.propostas[0][0].p = "bolso")); ruins.medida = muda((c) => (c.propostas[0][0].w = "9e9")); ruins.externa = muda((c) => (c.imagens[0] = "https://exemplo.invalid/a.png"));
    ruins.imagem = muda((c) => (c.imagens[1] = "data:image/png;base64,AAAA")); ruins.modelo = muda((c) => (c.modelos = [99])); ruins.indice = muda((c) => (c.propostas[0][0].i = 77)); ruins.cor = muda((c) => (c.cor = "url(x)"));
    for (const [nome, txt] of Object.entries(ruins)) {
      await q.evaluate(() => ($("#info").textContent = ""));
      await q.setInputFiles("#fileProva", { name: "x.json", mimeType: "application/json", buffer: Buffer.from(txt) });
      await q.waitForFunction(() => /prova/i.test($("#info").textContent)); A.equal(await resumo(q), antes, nome);
    }
    ok("R-PNL-019");

    await q.evaluate(() => { artes()[0].x = 3; tudo(); }); const mexida = await resumo(q); q.aceita = false;
    await solta(q, "#duo", "p.json", "application/json", arq.toString("base64")); for (let i = 0; i < 50 && !q.avisos.length; i++) await q.waitForTimeout(50);
    A.equal(q.avisos.length, 1); A.equal(await resumo(q), mexida);
    q.aceita = true; await solta(q, "#duo", "p.json", "application/json", arq.toString("base64"));
    await q.waitForFunction(() => artes()[0].x === 0 && window.pronto); A.equal(await resumo(q), antes); A.equal(q.avisos.length, 2); ok("R-PNL-020");
    // arte muito estreita nasce com menos de 1 cm e a prova salva não abriria
    await q.evaluate(async () => { const c = document.createElement("canvas"); c.width = 10; c.height = 400; c.getContext("2d").fillRect(0, 0, 10, 400); await poe(c.toDataURL(), "mangaD"); tudo(); });
    await q.evaluate(() => leProva(estado())); ok("R-PNL-018 arte estreita");
    if (erros.length) throw erros[0];
    console.log("Prova OK");
  } finally { await b.close(); }
})().catch((e) => { console.error(e.message.slice(0, 900), (e.stack.match(/test-prova.cjs:\d+/) || [])[0]); process.exitCode = 1; });
