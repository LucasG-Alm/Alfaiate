const { MeshoptDecoder } = require("meshoptimizer");

// Coincident vertices may have different UVs in the scan's texture atlas.
// Weld them for the print so its coordinates stay continuous across seams.
function surfaceGraph(meshes, [cx, cy, width, , depth, left, right]) {
  const triangles = [],
    vertices = [],
    lookup = new Map(),
    mappings = [];
  for (const mesh of meshes) {
    const bytes = Buffer.alloc(mesh.count * 16);
    const indices = new Uint32Array(mesh.len);
    MeshoptDecoder.decodeVertexBuffer(
      bytes,
      mesh.count,
      16,
      Buffer.from(mesh.v, "base64"),
    );
    MeshoptDecoder.decodeIndexBuffer(
      new Uint8Array(indices.buffer),
      mesh.len,
      4,
      Buffer.from(mesh.i, "base64"),
    );
    const ids = new Int32Array(mesh.count).fill(-1);
    mappings.push(ids);
    for (let i = 0; i < ids.length; i++) {
      const x = bytes.readInt16LE(i * 16) / 32000;
      const y = bytes.readInt16LE(i * 16 + 2) / 32000;
      const z = bytes.readInt16LE(i * 16 + 4) / 32000;
      if (
        x < cx - left - 0.022 ||
        x > cx + right + 0.022 ||
        Math.abs(y - cy) > width * 0.68 ||
        z < depth - 0.015
      )
        continue;
      const key = x + "," + y + "," + z;
      if (!lookup.has(key)) {
        lookup.set(key, vertices.length);
        vertices.push({ x, y, z, u: x, v: y, edges: [] });
      }
      ids[i] = lookup.get(key);
    }
    for (let i = 0; i < indices.length; i += 3) {
      const a = vertices[ids[indices[i]]],
        b = vertices[ids[indices[i + 1]]],
        c = vertices[ids[indices[i + 2]]];
      if (!a || !b || !c) continue;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        dz = b.z - a.z;
      const ex = c.x - a.x,
        ey = c.y - a.y,
        ez = c.z - a.z;
      const nx = dy * ez - dz * ey,
        ny = dz * ex - dx * ez,
        nz = dx * ey - dy * ex;
      const area = Math.hypot(nx, ny, nz);
      if (area < 1e-12) continue;
      // Use a right-handed frame on the actual triangle. Its orientation
      // stays consistent when a fold curls past the camera tangent.
      const length = Math.hypot(dx, dy, dz);
      const x = (dx * ex + dy * ey + dz * ez) / length;
      const y = area / length;
      const edges = [];
      function edge(start, end, u, v) {
        const weight = Math.min(5, area / (u * u + v * v));
        const forward = { other: end, weight, u: 0, v: 0 };
        const reverse = { other: start, weight, u: 0, v: 0 };
        start.edges.push(forward);
        end.edges.push(reverse);
        edges.push({ start, end, u, v, weight, forward, reverse });
      }
      edge(a, b, length, 0);
      edge(b, c, x - length, y);
      edge(c, a, -x, -y);
      triangles.push(edges);
    }
  }
  return { vertices, mappings, triangles };
}

// Local step of as-rigid-as-possible flattening. Rotate each triangle in
// the print plane to agree with its neighbors without mirroring the artwork.
function align(triangles) {
  for (const edges of triangles) {
    let dot = 0,
      cross = 0;
    for (const e of edges) {
      const x = e.end.u - e.start.u,
        y = e.end.v - e.start.v;
      dot += e.weight * (e.u * x + e.v * y);
      cross += e.weight * (e.u * y - e.v * x);
    }
    const magnitude = Math.hypot(dot, cross);
    if (magnitude < 1e-15) continue;
    const cos = dot / magnitude,
      sin = cross / magnitude;
    for (const e of edges) {
      e.forward.u = cos * e.u - sin * e.v;
      e.forward.v = sin * e.u + cos * e.v;
      e.reverse.u = -e.forward.u;
      e.reverse.v = -e.forward.v;
    }
  }
}

// Minimize disagreement between neighboring flattened triangles. A soft
// constraint near the print center keeps the existing placement controls stable.
function relax(vertices, triangles, [cx, cy, width]) {
  for (const p of vertices) {
    const weight = p.edges.reduce((sum, e) => sum + e.weight, 0);
    const r = Math.hypot(p.x - cx, p.y - cy) / width;
    p.anchor = weight * (0.00019 + 0.028 * Math.exp(-r * r * 170));
    p.sum = weight + p.anchor;
  }
  for (let pass = 0; pass < 160; pass++) {
    if (pass % 10 === 0) align(triangles);
    let movement = 0;
    for (const p of vertices) {
      if (!p.sum) continue;
      let u = p.x * p.anchor,
        v = p.y * p.anchor;
      for (const e of p.edges) {
        u += (e.other.u - e.u) * e.weight;
        v += (e.other.v - e.v) * e.weight;
      }
      const du = 1.68 * (u / p.sum - p.u),
        dv = 1.68 * (v / p.sum - p.v);
      p.u += du;
      p.v += dv;
      movement = Math.max(movement, Math.abs(du), Math.abs(dv));
    }
    if (pass > 60 && movement < 0.000001) break;
  }
}

async function mapPrint(models, config) {
  await MeshoptDecoder.ready;
  for (const [i, model] of models.entries()) {
    const { vertices, mappings, triangles } = surfaceGraph(
      model.meshes,
      config[i],
    );
    relax(vertices, triangles, config[i]);
    if (!vertices.some((p) => Math.hypot(p.u - p.x, p.v - p.y) > 0.001)) {
      throw Error("Sem ajuste de superfície para o modelo " + i);
    }
    for (const [j, mesh] of model.meshes.entries()) {
      const offsets = new Int16Array(mesh.count * 2);
      for (const [index, id] of mappings[j].entries()) {
        if (id < 0) continue;
        const p = vertices[id];
        offsets[index * 2] = Math.round((p.u - p.x) * 100000);
        offsets[index * 2 + 1] = Math.round((p.v - p.y) * 100000);
      }
      mesh.printOffset = Buffer.from(offsets.buffer).toString("base64");
    }
  }
}
module.exports = { mapPrint };
