// Decodifica as malhas de local/ para o planifica.py. uso: node malhas.cjs <pasta>
const fs=require('fs'),path=require('path');const S=process.argv[2],W=".";
const D=require("meshoptimizer/meshopt_decoder.js");
(async()=>{await D.ready;for(const k of [...Array(14).keys()]){const m=JSON.parse(fs.readFileSync(`${W}/local/five${k}.json`));
const V=[],I=[];let base=0;for(const o of m.meshes){const b=new Uint8Array(o.count*16),i=new Uint8Array(o.len*4);
D.decodeVertexBuffer(b,o.count,16,Uint8Array.from(Buffer.from(o.v,'base64')));D.decodeIndexBuffer(i,o.len,4,Uint8Array.from(Buffer.from(o.i,'base64')));
V.push(Buffer.from(b));const u=new Uint32Array(i.buffer).map(x=>x+base);I.push(Buffer.from(u.buffer));base+=o.count}
fs.writeFileSync(`${S}/v${k}.bin`,Buffer.concat(V));fs.writeFileSync(`${S}/i${k}.bin`,Buffer.concat(I));}})()
