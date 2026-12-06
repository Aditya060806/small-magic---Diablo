// Broken and put back, again and again: each round every building is blown apart, the ground is dug under and about
// them (overlapping holes, and holes at the very edge of the map), sods are thrown and trees felled; it is left to
// fall, and then R puts it all back. After each round it is checked that everything is as it was raised, and how much
// is held: bodies in the physics, tiles of dug ground, the page's memory, the card's geometries and textures.
//   node tools/ruin-cycles.mjs [--rounds 10] [--frames 150] [--later 300]
import { openLab } from './serve-lab.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : fallback; };
const opts = { rounds: Number(flag('rounds', 10)), frames: Number(flag('frames', 150)), later: Number(flag('later', 300)) };
const { page, errors, close } = await openLab('?capture&nopad&nomusic');
let bad = 0;
try {
  const rounds = await page.evaluate(async (o) => {
    const L = window.lab, R = L.ruin, W = R.world, Wd = L.world, dt = 1 / 60, V = L.THREE.Vector3;
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const run = async (n) => { for (let i = 0; i < n; i++) { await frame(); L.step(dt); } };
    // (how far the ground is moved anywhere, on a grid over the whole map; and whether any height there is not a number)
    const dug = () => { let sum = 0, nan = 0; for (let x = -128; x <= 128; x += 1) for (let z = -128; z <= 128; z += 1) { const h = Wd.ground(x, z), g = Wd.drawnGround(x, z); if (!Number.isFinite(h) || !Number.isFinite(g)) nan++; sum += Math.abs(Wd.dugAt(x, z)); } return { sum: +sum.toFixed(3), groundNan: nan }; };
    const look = () => {
      // (what is still held, not what is merely not yet swept away)
      window.gc?.();
      let nan = 0; for (const v of R.memory.pos) if (!Number.isFinite(v)) nan++;
      const m = L.renderer.info.memory;
      return { fallen: R.fallen, broken: R.broken, down: R.treesDown, bodies: W.bodies.length, slots: W.solver.bodyCount, tiles: R.tiles, live: R.memory.live, companies: R.memory.companies, nan, heap: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576), geometries: m.geometries, textures: m.textures, contacts: W.solver.contactCapacity, ...dug() };
    };
    await run(5);
    const out = [{ round: 0, ...look() }];
    const sites = [[22.5, 20.9], [-22, 19.9], [-10, 30.3], [27, 42]];
    for (let r = 1; r <= o.rounds; r++) {
      for (const [x, z] of sites) {
        Wd.dig(x + 2, z, 7.2, 2.7); Wd.dig(x - 2, z + 1, 5.2, 2.3);
        R.blast(new V(x, L.ground(x, z) + 2, z), 9, 3);
        R.heave(x + 2, z, 6, { power: 1 });
      }
      // (at the edges of the map, and past them)
      for (const [x, z] of [[127.9, 0], [-128, 60], [0, 127.7], [131, -131]]) Wd.dig(x, z, 7.2, 2.7);
      Wd.gash([[-5, 5], [-2, 8], [1, 10], [4, 11]], 1.5, 1.2);
      for (const [x, z] of [[-5, 10], [5, 30], [15, 5], [-15, 40]]) R.gust(x, z, 1, 0, 14, 1);
      await run(o.frames);
      const broke = look();
      L.reset();
      await run(60);
      out.push({ round: r, broke: { fallen: broke.fallen, broken: broke.broken, tiles: broke.tiles, nan: broke.nan, groundNan: broke.groundNan }, ...look() });
    }
    // (and some seconds after the last time, it all still stands: the welds made again hold)
    await run(o.later);
    out.push({ round: 'later', ...look() });
    return out;
  }, opts);
  for (const r of rounds) console.log(JSON.stringify(r));
  const later = rounds.pop(), first = rounds[0], last = rounds[rounds.length - 1];
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); if (!ok) bad++; };
  check(rounds.slice(1).every((r) => r.broke.fallen > 300), 'each round it is broken');
  check(rounds.every((r) => r.fallen === 0 && r.broken === 0 && r.down === 0), 'and each time put back whole');
  check(later.fallen === 0 && later.broken === 0, `and ${opts.later} frames later it all still stands (${later.fallen} fallen, ${later.broken} broken)`);
  check(rounds.every((r) => r.sum === 0 && r.tiles[0] === 0 && r.tiles[2] === 0), 'the ground filled again, and no tiles of it left in the physics');
  check(rounds.every((r) => r.nan === 0 && r.groundNan === 0 && (!r.broke || (r.broke.nan === 0 && r.broke.groundNan === 0))), 'no piece, and no height of the ground, that is not a number');
  // (its slots are as many as were ever in use at once: the tiles of the first round's holes take some, and are used again after)
  check(last.bodies === first.bodies && last.slots <= rounds[1].slots, `the physics holds no more bodies than at first, nor uses more slots than in the first round (${first.bodies} to ${last.bodies}; ${rounds[1].slots} to ${last.slots})`);
  check(last.geometries === first.geometries && last.textures === first.textures, `the card holds no more geometries or textures (${first.geometries}/${first.textures} to ${last.geometries}/${last.textures})`);
  check(last.heap < first.heap + 60, `memory has not grown much (${first.heap} to ${last.heap} MB)`);
  check(errors.length === 0, `no errors${errors.length ? ': ' + [...new Set(errors)].slice(0, 3).join(' ; ') : ''}`);
} finally {
  await close();
}
console.log(bad ? `${bad} FAILED` : 'all pass');
process.exit(bad ? 1 : 0);
