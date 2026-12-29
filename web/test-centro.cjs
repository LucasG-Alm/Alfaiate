// R-PNL-001: gola e barra no eixo da camisa, frente e costas, nos 14 modelos.
const fs = require("node:fs"), assert = require("node:assert/strict");
const { MeshoptDecoder } = require("meshoptimizer");
const moldes = require("./moldes.json"), ti = require("./meia-volta.json"), config = require("./placement.json");
const medidas = JSON.parse(fs.readFileSync("local/medidas.json"));
(async () => {
  await MeshoptDecoder.ready;
  let falhas = [];
  for (let k = 0; k < 14; k++) {
    const m = JSON.parse(fs.readFileSync(`local/five${k}.json`)), p = fs.readFileSync(`local/p${k}.bin`);
    const c = moldes[k], cm = 51 / ti[k], yb = medidas[k].barra + 0.025;
    const alvos = [["gola", c.gola[0], c.gola[1], 0], ["barra F", c.barraF, yb, 0], ["barra C", c.barraC, yb, 1]].filter((a) => a[1] !== null);
    const perto = alvos.map(() => []);
    let base = 0;
    for (const o of m.meshes) {
      const b = new Uint8Array(o.count * 16);
      MeshoptDecoder.decodeVertexBuffer(b, o.count, 16, Buffer.from(o.v, "base64"));
      const d = new DataView(b.buffer);
      for (let j = 0; j < o.count; j++) {
        const x = d.getInt16(j * 16, true) / 32000, y = d.getInt16(j * 16 + 2, true) / 32000, i = (base + j) * 20;
        alvos.forEach(([, ax, ay, n], q) => {
          const r = Math.hypot(x - ax, y - ay);
          if (r < 0.006 && p[i + 16 + n] > 127) perto[q].push([r, (p.readInt16LE(i + 4 * n) / 40000) * cm]);
        });
      }
      base += o.count;
    }
    const us = perto.map((l) => l.sort((a, b) => a[0] - b[0]).slice(0, 8)).map((l) => l.reduce((s, v) => s + v[1], 0) / l.length);
    console.log(String(k).padStart(2), alvos.map((a, q) => `${a[0]} ${us[q].toFixed(2)}`).join("  "));
    us.forEach((u, q) => { if (!(Math.abs(u) <= 1)) falhas.push(`${k} ${alvos[q][0]} ${u}`); });
  }
  assert.deepEqual(falhas, []);
  console.log("R-PNL-001 OK");
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
