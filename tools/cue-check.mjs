// Checks, by reading the code and running nothing, that every sound asked for by name (sound.cue, and what is handed
// to it: `heard`, `hear`, the duel's `tell`) is one that sound.js has: a name it does not know is silence, and no error
// says so. (As when the sandbox's figure became the Warden, and 'shadowStep' became 'wardenStep'.)
//   node tools/cue-check.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = resolve(fileURLToPath(import.meta.url), '..', '..'), src = join(here, 'src');
const files = [];
const walk = (dir) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } };
walk(src);

// what sound.js's `cue` answers to: `what === 'name'` (and not `o.what`, which is how a cue is told what of it)
const sound = readFileSync(join(src, 'sound.js'), 'utf8');
const body = sound.slice(sound.indexOf('function cue(what, o)'));
const known = new Set([...body.matchAll(/(?<![.\w])what === '(\w+)'/g)].map((m) => m[1]));

// every call that names one: the names in its first argument, as far as its first comma or closing bracket
const asked = /(?:\bsound\??\.cue|\bheard\?\.|\bhear\?\.|\bcue|\btell)\(/g;
let bad = 0, n = 0;
for (const file of files) {
  if (file.endsWith('sound.js')) continue;
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(asked)) {
    let i = m.index + m[0].length, depth = 0, arg = '';
    for (; i < text.length; i++) { const c = text[i]; if (c === '(' || c === '[' || c === '{') depth++; else if (c === ')' || c === ']' || c === '}') { if (depth === 0) break; depth--; } else if (c === ',' && depth === 0) break; arg += c; }
    const names = [...arg.matchAll(/'(\w+)'/g)].map((x) => x[1]);
    if (!names.length) continue;
    const line = text.slice(0, m.index).split('\n').length;
    for (const name of names) {
      n++;
      if (!known.has(name)) { bad++; console.log(`FAIL  ${relative(here, file)}:${line} asks for '${name}', which sound.js does not have`); }
    }
  }
}
console.log(`${n} sounds asked for by name; sound.js has ${known.size} names`);
console.log(bad ? `${bad} failed` : 'all pass');
process.exit(bad ? 1 : 0);
