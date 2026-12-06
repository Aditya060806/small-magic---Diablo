// Films the Warden's feel moves (src/feel/warden-acts.js) frame by frame, headless, into contact sheets.
//   node tools/anim-film.mjs acts [--only slip-left,composure] [--cam side|front|play] [--fps 30]
//       each act played on him where he stands (a slip by a real dash: the displacement is the game's), filmed from
//       a still camera, every frame from the one it starts on
//   node tools/anim-film.mjs drill --only hung [--cam play|side]
//       a drill played by gym-check's scripted player; filmed from the dash before each moment it is about
// Sheets: shots/anim/<name>-<cam>.jpg (frame numbers burnt in, 30 fps unless --fps). Needs CHROME and ffmpeg.
import { mkdirSync, rmSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';
import { openLab } from './king-harness.mjs';

const args = process.argv.slice(2), mode = args[0] ?? 'acts';
const flag = (n, f) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : f; };
const only = flag('only', '').split(',').filter(Boolean), cams = flag('cam', mode === 'drill' ? 'play' : 'side,front').split(','), fps = Number(flag('fps', 30));
const out = resolve('shots/anim'), raw = resolve('shots/anim/raw');
mkdirSync(raw, { recursive: true });

const { page, errors, close } = await openLab({ query: 'q=low&gym', width: 640, height: 400 });
function sheet(name, n, cols = 7) {
  const label = "drawtext=fontfile='C\\:/Windows/Fonts/consola.ttf':text='%{eif\\:n\\:d}':x=6:y=6:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.5";
  execSync(`ffmpeg -y -loglevel error -framerate 30 -i "${raw}/${name}-%03d.jpg" -vf "${label},scale=400:-1,tile=${cols}x${Math.ceil(n / cols)}:padding=2" -frames:v 1 -q:v 3 "${out}/${name}.jpg"`);
  console.log(`shots/anim/${name}.jpg (${n} frames)`);
}
const clean = (name) => { for (const f of readdirSync(raw)) if (f.startsWith(`${name}-`)) rmSync(resolve(raw, f)); };
try {
  await page.evaluate(() => {
    const L = window.lab;
    const inp = { move: { x: 0, y: 0 }, walk: false, sprint: false, strafe: false, jump: false, jumpHeld: false, look: { x: 0, y: 0 }, zoom: 0, device: 'keyboard', dash: false };
    window.INP = inp;
    L.setInput(() => { const o = { ...inp, move: { ...inp.move }, look: { ...inp.look } }; inp.dash = false; return o; });
    for (let i = 0; i < 60 * 5; i++) L.step(1 / 60);
  });
  if (mode === 'acts') {
    const list = only.length ? only : ['slip-away', 'slip-left', 'slip-right', 'slip-forward', 'composure', 'counter', 'set', 'thrust', 'turn', 'ward', 'rise', 'release', 'aftermath', 'hit-front', 'hit-back', 'hit-left', 'hit-right'];
    for (const cam of cams) for (const id of list) {
      const name = id.replace('-', ' '), frames = { composure: 40, counter: 24, set: 16, ward: 16, rise: 30, aftermath: 40, release: 30 }[id] ?? 26;
      clean(`${id}-${cam}`);
      // (a quiet place: the Gym's partner held still and far, the player stood, the view fixed)
      await page.evaluate(({ name, cam }) => {
        const L = window.lab, K = L.kings.first;
        L.gym.update = () => {};
        if (K) { K.passive = true; K.mind?.clear?.(); }
        const f = L.walker.feet, y = L.walker.yaw, fx = Math.sin(y), fz = Math.cos(y), lx = Math.cos(y), lz = -Math.sin(y);
        if (K?.entity) K.entity.pos.set(f.x + fx * 30, K.entity.pos.y, f.z + fz * 30);
        L.director.clear();
        for (let i = 0; i < 40; i++) L.step(1 / 60);
        // (the overlays hidden: only the picture)
        for (const el of document.body.children) if (el.id !== 'view' && !el.contains(L.renderer.domElement)) el.style.visibility = 'hidden';
        // (a camera that keeps him in frame: beside him (his right) or before him (where the foe is), at chest height;
        // it is set before each frame from where he was, so frame 0 shows how far the first frame took him)
        // (and, for the silhouette, the grass put away and a pale card stood behind him)
        const T = L.THREE;
        if (cam !== 'play') L.scene.traverse((o) => { if (o.isMesh && o.geometry?.isInstancedBufferGeometry) o.visible = false; });
        if (!window.CARD) { window.CARD = new T.Mesh(new T.PlaneGeometry(40, 24), new T.MeshBasicMaterial({ color: 0xd9d2c2, fog: false })); L.scene.add(window.CARD); }
        window.CARD.visible = cam !== 'play';
        window.AIM = () => {
          const f = L.walker.feet, far = 2.9; if (cam === 'play') return L.view();
          const e = cam === 'side' ? [f.x - lx * far, f.y + 1.35, f.z - lz * far] : [f.x + fx * far + lx * 0.5, f.y + 1.3, f.z + fz * far + lz * 0.5];
          L.view(e, [f.x, f.y + 0.85, f.z]);
          const d = new T.Vector3(f.x - e[0], 0, f.z - e[2]).normalize();
          window.CARD.position.set(f.x + d.x * 5, f.y + 4, f.z + d.z * 5); window.CARD.lookAt(e[0], f.y + 4, e[2]);
        };
        window.AIM();
        window.FILM = { name, start: { x: f.x, z: f.z } };
      }, { name, cam });
      for (let n = 0; n < frames; n++) {
        await page.evaluate(({ name, n, fps }) => {
          const L = window.lab, A = L.feelAnim, inp = window.INP;
          if (n === 0) {
            if (name.startsWith('slip')) { const w = name.split(' ')[1]; inp.dash = true; inp.move.x = w === 'left' ? -1 : w === 'right' ? 1 : 0; inp.move.y = w === 'forward' ? 1 : w === 'away' ? -1 : 0; }
            else if (name.startsWith('hit')) { const w = name.split(' ')[1], y = L.walker.yaw, fx = Math.sin(y), fz = Math.cos(y), lx = Math.cos(y), lz = -Math.sin(y); const s = { front: [fx, fz], back: [-fx, -fz], left: [lx, lz], right: [-lx, -lz] }[w]; L.feelBus.emit('hurt', { dir: new L.THREE.Vector3(-s[0], 0, -s[1]), amount: 10, at: L.walker.feet.clone(), player: L.walker.feet.clone() }); }
            else L.me.act(A.SPEC[name], { for: 1.2 });
          }
          // (the frame the act starts on is filmed before anything else is stepped: frame 0 is the frame it was asked on)
          window.AIM(); L.step(1 / 60);
          if (n === 0) window.FILM.first = Math.hypot(L.walker.feet.x - window.FILM.start.x, L.walker.feet.z - window.FILM.start.z).toFixed(3);
          if (n === 0) { inp.move.x = inp.move.y = 0; }
          if (n > 0) for (let i = 1; i < 60 / fps; i++) { window.AIM(); L.step(1 / 60); }
        }, { name, n, fps });
        await page.screenshot({ path: `${raw}/${id}-${cam}-${String(n).padStart(3, '0')}.jpg`, quality: 85 });
      }
      const moved = await page.evaluate(() => { const L = window.lab, s = window.FILM.start; return `${Math.hypot(L.walker.feet.x - s.x, L.walker.feet.z - s.z).toFixed(2)} (frame 0: ${window.FILM.first} m)`; });
      console.log(`${id} ${cam}: moved ${moved} m; acts ${JSON.stringify(await page.evaluate(() => window.lab.feelAnim.log.slice(-2)))}`);
      sheet(`${id}-${cam}`, frames);
      // (back where he was)
      await page.evaluate(() => { const L = window.lab, s = window.FILM.start; L.teleport(s.x, s.z, s.x + Math.sin(L.walker.yaw), s.z + Math.cos(L.walker.yaw)); L.step(1 / 60, 50); });
    }
  } else if (mode === 'drill') {
    // gym-check's scripted player, filmed from each dash it makes until 1.2 s after
    const id = only[0] ?? 'hung', cam = cams[0], secs = Number(flag('secs', 9)), want = Number(flag('takes', 2));
    await page.evaluate((id) => {
      const L = window.lab, inp = window.INP;
      while (L.gym.drill.id !== id) L.gym.step(1);
      const B = window.BOT = { t: 0, dashAt: [], cast: null, castCool: 1, film: 0, takes: 0 };
      L.feelBus.on('tell', (p) => { if (p.kind === 'parry' && p.eta != null) B.dashAt.push(B.t + Math.max(0, p.eta - 0.09)); else if (p.kind === 'peril') B.dashAt.push(B.t + Math.max(0, (p.eta ?? 0.5) - 0.25)); });
      B.frame = (dt = 1 / 60) => {
        B.t += dt;
        const K = L.kings.first, f = L.walker.feet;
        if (K?.entity) L.walker.yaw = Math.atan2(K.entity.pos.x - f.x, K.entity.pos.z - f.z);
        while (B.dashAt.length && B.dashAt[0] <= B.t) { B.dashAt.shift(); inp.dash = true; inp.move.y = -1; inp.move.x = Math.random() < 0.5 ? 0.6 : -0.6; B.release = B.t + 0.15; B.film = B.film > 0 ? B.film : 1.3; }
        if (B.release && B.t > B.release) { inp.move.x = inp.move.y = 0; B.release = 0; }
        const d = L.gym.drill;
        B.castCool -= dt;
        if (B.cast) { B.cast.t += dt; if (B.cast.t >= B.cast.hold) { L.spells.release(); B.cast = null; } }
        else if ((B.castCool <= 0 || (L.guard.counter > 0 && L.guard.counter < 1.55)) && K?.phase === 'fight') {
          const key = d.id === 'reaction' ? (K.chill > 0.6 ? 'fire' : 'frost') : d.id === 'impact' ? 'purple' : d.id === 'intercept' ? 'wind' : 'fire';
          const i = L.keyIndex(key); L.spells.select(i); L.spells.press();
          B.cast = { t: 0, hold: key === 'frost' ? 1.1 : key === 'purple' ? 2.0 : key === 'wind' ? 0.4 : 0.1 };
          B.castCool = d.id === 'reaction' ? 0.3 : 1.6;
          if (d.id !== 'hung' && d.id !== 'counter' && d.id !== 'slip') B.film = B.film > 0 ? B.film : (key === 'purple' ? 3.2 : 1.3);
        }
        L.step(dt);
        if (B.film > 0) B.film -= dt;
      };
    }, id);
    let shot = 0, take = 0, was = false;
    for (let s = 0; s < secs * 60 && take < want; s += 2) {
      const filming = await page.evaluate(({ cam }) => {
        const B = window.BOT, L = window.lab; B.frame(); B.frame();
        if (B.film > 0 && cam === 'side') { const f = L.walker.feet, K = L.kings.first.entity.pos, dx = K.x - f.x, dz = K.z - f.z, d = Math.hypot(dx, dz) || 1, mx = (f.x + K.x) / 2, mz = (f.z + K.z) / 2; L.view([mx - dz / d * 9, f.y + 1.6, mz + dx / d * 9], [mx, f.y + 1, mz]); }
        return B.film > 0;
      }, { cam });
      if (filming) { if (!was) { take++; clean(`${id}-${take}-${cam}`); shot = 0; } await page.screenshot({ path: `${raw}/${id}-${take}-${cam}-${String(shot++).padStart(3, '0')}.jpg`, quality: 85 }); }
      else if (was) { sheet(`${id}-${take}-${cam}`, shot); await page.evaluate(() => window.lab.view()); }
      was = filming;
    }
    if (was) sheet(`${id}-${take}-${cam}`, shot);
    console.log('acts', JSON.stringify(await page.evaluate(() => window.lab.feelAnim.log)));
  }
  if (errors.length) console.log('page errors:', errors.slice(0, 4).join(' | '));
} finally { await close(); }
