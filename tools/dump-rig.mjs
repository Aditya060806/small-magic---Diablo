// Orvane's rig and skinned body, as the game builds them, dumped for Blender (tools/blender/*.py builds an armature and
// a mesh from it, so that his clips are authored on his exact skeleton):
//   node tools/dump-rig.mjs <out-dir>   -> rig.json (bones: name, parent, head (units, y up), scale) + body.bin/body.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
globalThis.window ??= globalThis; globalThis.location ??= { search: '' };
const out = resolve(process.argv[2] ?? 'shots/rig'); mkdirSync(out, { recursive: true });
const B = await import('../src/king-body.js');
const bones = B.ORDER.map((n) => ({ name: n, parent: B.PARENT[n], head: [B.REST[n].x, B.REST[n].y, B.REST[n].z] }));
writeFileSync(resolve(out, 'rig.json'), JSON.stringify({ scale: B.SCALE, unit: 'rig units (x his left, y up, z before him); world m = units * scale', bones }, null, 1));
const d = B.buildGeometry();
const parts = {};
let off = 0; const bufs = [];
for (const [k, a] of Object.entries(d.skin)) { parts[k] = { type: a.constructor.name, count: a.length, offset: off }; bufs.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); off += a.byteLength; }
writeFileSync(resolve(out, 'body.bin'), Buffer.concat(bufs));
writeFileSync(resolve(out, 'body.json'), JSON.stringify(parts, null, 1));
console.log(`bones ${bones.length}, verts ${d.skin.position.length / 3}, tris ${d.skin.index.length / 3}, ${(off / 1e6).toFixed(1)} MB in ${d.ms.toFixed(0)} ms`);
