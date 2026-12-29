// Gera dist/painel.html. Antes: node malhas.cjs <tmp> e python planifica.py <tmp>
const fs = require("node:fs");
const { MeshoptEncoder } = require("meshoptimizer");
const ler = (f) => fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "");
(async () => {
  await MeshoptEncoder.ready;
  const config = require("./placement.json"), moldes = require("./moldes.json"), medidas = JSON.parse(ler("local/medidas.json"));
  const modelos = config.map((c, k) => {
    const m = JSON.parse(ler(`local/five${k}.json`)), p = fs.readFileSync(`local/p${k}.bin`);
    let a = 0;
    const meshes = m.meshes.map(({ v, i, count, len }) => {
      const q = Buffer.from(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(p.subarray(a * 20, (a += count) * 20)), count, 20)).toString("base64");
      return { v, i, count, len, p: q };
    });
    return { meta: m.meta, mats: [{ pic: m.mats[0].pic }], meshes, cx: (moldes[k].gola[0] + moldes[k].barraF) / 2, z: c[4], barra: medidas[k].barra,
      shirtMask: "data:image/png;base64," + fs.readFileSync(`local/shirt${k}.png`).toString("base64") };
  });
  const troca = { LICENSE_TXT: ler("node_modules/three/LICENSE") + ler("node_modules/meshoptimizer/LICENSE.md"), THREE_JS: ler("node_modules/three/build/three.min.js"), DECODER_JS: ler("node_modules/meshoptimizer/meshopt_decoder.js"),
    MODELS_DATA: JSON.stringify(modelos).replaceAll("<", "\\u003c"), MEIA_VOLTA: ler("meia-volta.json").trim(), ARTDATA: fs.readFileSync("local/art.jpg").toString("base64") };
  const html = ler("painel.html").replace(/LICENSE_TXT|THREE_JS|DECODER_JS|MODELS_DATA|MEIA_VOLTA|ARTDATA/g, (t) => troca[t]);
  fs.mkdirSync("dist", { recursive: true });
  fs.writeFileSync("dist/painel.html", html);
  console.log((html.length / 1e6).toFixed(1) + " MB");
})().catch((e) => { console.error(e); process.exitCode = 1; });
