// The World: what comes over whoever stops time, and goes when time moves again. It is not seen: it is felt.
//
// As time is called the gold burns up round them, their arms crossed before their face; on the word they throw them
// wide, and time stops. With Time in hand the right button (a pad's left trigger) and its fists go from before them, out
// of their hands and their chest, along the way they look, for as long as it is held, too fast to be seen but as cones
// of gold: whatever they reach is struck when time moves, all of it at once (a stone thrown at them, hanging in the
// air, is struck back the way it came: mahoraga.js). As time moves again, it is gone.
//
// Round them, as it comes, hang the marks a page of it is drawn with: ゴゴゴ. They are drawn here, stroke by stroke.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** How long it is let strike for in one stop, at most, before its blows are no heavier (s); how far its fists reach (m); blows a second. */
const MOST = 4, REACH = 3.4, RATE = 16;

export function createStand({ fx, ruin, entities, scene, camera, walker, heard }) {
  const rnd = fx.rnd;
  // (drawn a few frames where nobody sees as the game loads, so that the card has built all of it before it is wanted)
  let warm = 3;
  const whenReady = Promise.resolve();

  // ---- what burns round them: tongues of gold, flat and hard-edged as a cel's are, behind whoever calls it ----
  const auraMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uOn: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: 'varying vec2 vC; void main() { vC = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uOn; uniform float uT; uniform float uSeed; varying vec2 vC;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 q = vC; q.y += 0.18;
        // (it rises: what it is made of runs up it, drawn out, and is torn into tongues toward its edge)
        vec2 w = vec2(q.x * 2.6 + uSeed, q.y * 1.15 - uT * 1.9);
        float f = n(w * 1.6) * 0.55 + n(w * vec2(3.9, 2.8) + 7.0) * 0.3 + n(w * vec2(8.0, 5.0) - 3.0) * 0.15;
        float r = length(q * vec2(1.0 + 0.5 * smoothstep(-0.2, 1.0, q.y), 0.86));
        float m = 1.02 - r - (f - 0.32) * 1.05;
        float a = smoothstep(0.0, 0.035, m - (1.0 - uOn) * 1.05);
        if (a < 0.01) discard;
        float core = smoothstep(0.2, 0.24, m), hot = smoothstep(0.42, 0.45, m + (f - 0.5) * 0.35), hole = smoothstep(0.62, 0.66, n(w * 2.1 + 19.0) * 0.7 + r * 0.32);
        vec3 c = mix(vec3(0.5, 0.2, 0.015), vec3(1.0, 0.58, 0.06), core); c = mix(c, vec3(1.35, 1.05, 0.42), hot * 0.85);
        c = mix(c, vec3(0.055, 0.02, 0.012), hole * (1.0 - hot));
        gl_FragColor = vec4(c, 1.0) * a * (0.9 - 0.35 * smoothstep(0.75, 1.0, r));
      }`,
  });
  const aura = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), auraMat);
  aura.visible = false; aura.frustumCulled = false; aura.renderOrder = 4; scene.add(aura);

  // ---- ゴ: drawn with a brush, heavy and leaning, violet-black with a pale edge ----
  const kana = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const strokes = [[[26, 40], [58, 36], [88, 32]], [[86, 32], [84, 62], [80, 96]], [[22, 98], [54, 95], [90, 91]], [[94, 10], [100, 18], [105, 27]], [[110, 4], [116, 12], [121, 21]]];
    const draw = (w, style) => { g.lineJoin = 'miter'; g.lineCap = 'butt'; g.strokeStyle = style; strokes.forEach((s, i) => { g.lineWidth = w + (i < 3 ? 13 : 5); g.beginPath(); s.forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); }); };
    draw(9, '#e9d8ff'); draw(0, '#2a0a3e');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const MARKS = 10, marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: kana, transparent: true, depthWrite: false, alphaTest: 0.02, side: THREE.DoubleSide, opacity: 0 }), MARKS);
  marks.frustumCulled = false; marks.visible = false; marks.renderOrder = 12; scene.add(marks);
  const markAt = Array.from({ length: MARKS }, () => ({ p: V(), s: 1, r: 0, t: 0 }));

  // ---- its fists, when they go too fast to be seen: cones of light drawn along the way each goes ----
  const BLOWS = 26, blowGeo = new THREE.CylinderGeometry(0.02, 0.16, 1, 10, 4, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const blowMat = new THREE.ShaderMaterial({
    // (light added to the picture, and as much taken out of its alpha: in stopped time they are gold, in the grey, page.js `zown`)
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uOn: { value: 1 } },
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute float aAge; varying vec2 vUv; varying float vAge; void main() { vUv = uv; vAge = aAge; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vUv; varying float vAge; void main() { float f = max(1.0 - vAge, 0.0), s = 0.5 + 0.5 * sin(vUv.x * 44.0 + vAge * 9.0), end = pow(vUv.y, 2.0); vec3 c = mix(vec3(1.3, 0.7, 0.1), vec3(1.6, 1.4, 1.0), end) * end * f * f * (0.35 + 0.65 * s); gl_FragColor = vec4(c, clamp(dot(c, vec3(0.5)) * 1.6, 0.0, 0.95)); }',
  });
  const blows = new THREE.InstancedMesh(blowGeo, blowMat, BLOWS), blowAge = new THREE.InstancedBufferAttribute(new Float32Array(BLOWS).fill(9), 1);
  blowGeo.setAttribute('aAge', blowAge);
  blows.frustumCulled = false; blows.visible = false; blows.renderOrder = 10; scene.add(blows);
  let blowN = 0, nextBlow = 0;
  const hid = new THREE.Matrix4().makeScale(0, 0, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S1 = V(), P1 = V(), fwd = V(), left = V(), look = V(), up = V(), side = V(), SC = V();
  for (let i = 0; i < BLOWS; i++) blows.setMatrixAt(i, hid);

  // gone; rise (as time is called); there; leave (as time moves again)
  let phase = 'gone', t = 0, clock = 0, auraK = 0, strike = 0, strikeFor = 0, marksFor = 0, alt = false, quick = false;
  // (what its fists have reached, held until time moves: where, how often)
  const owed = [];
  function owe(p, n = 1, way = fwd) { for (const o of owed) if (o.p.distanceToSquared(p) < 2.2) { o.n += n; o.p.lerp(p, 0.1); return; } owed.push({ p: p.clone(), n, way: way.clone().setY(0).normalize() }); }

  function rise(isQuick) {
    phase = 'rise'; t = 0; quick = isQuick; marksFor = 2.6; strikeFor = 0;
    for (const m of markAt) { const a = walker.yaw + Math.PI + (Math.random() - 0.5) * 3.4, r = 1.6 + 1.5 * Math.random(); m.p.set(walker.feet.x + Math.sin(a) * r, walker.feet.y + 0.8 + 2.6 * Math.random(), walker.feet.z + Math.cos(a) * r); m.s = 0.34 + 0.34 * Math.random(); m.r = rnd(0.35); m.t = Math.random(); }
  }

  const api = {
    get phase() { return phase; }, get ready() { return true; }, whenReady,
    /** How far whoever calls it is in the stance of it: their arms crossed (0 to 1), then thrown wide (1 to 2). */
    get sign() { return phase !== 'rise' ? 0 : t < 0.02 ? 0 : 1; }, get signT() { return quick ? t * 2.2 : t; },
    get striking() { return strike > 0.5; },
    /** How many blows wait for time to move. */
    get owed() { return owed.reduce((n, o) => n + o.n, 0); },
    rise,
    /** Whoever calls it has cast something (nothing more is shown of it than of them). */
    cast() {},
    /** Time moves again: what it struck is struck. */
    land() {
      for (const o of owed) {
        const big = Math.min(1, o.n / 30);
        ruin?.blast(o.p, 1.6 + 2.4 * big, 1 + 2.6 * big);
        entities?.harm({ kind: 'impact', at: o.p, r: 2.2, amount: 16 * o.n, push: 6 + 26 * big, lift: 3 + 6 * big, dir: o.way.clone(), from: 'player', falloff: false });
        for (let i = 0; i < 24 + 40 * big; i++) fx.spawn({ kind: 1, x: o.p.x, y: o.p.y, z: o.p.z, vx: o.way.x * 10 + rnd(12), vy: rnd(9) + 2, vz: o.way.z * 10 + rnd(12), life: 0.4 + 0.4 * Math.random(), size: [0.09, 0.02], colour: [1, 0.86, 0.4], drag: 2, grav: -6 });
        fx.spawn({ kind: 6, x: o.p.x, y: o.p.y, z: o.p.z, life: 0.22, size: [2, 6 + 5 * big], colour: [1, 0.85, 0.5], alpha: 0.7 });
        heard?.('world', { what: 'land', big, p: o.p.clone() });
      }
      owed.length = 0; strikeFor = 0;
    },
    leave() { if (phase === 'there' || phase === 'rise') { phase = 'leave'; t = 0; } strikeFor = 0; },
    clear() { phase = 'gone'; auraK = 0; owed.length = 0; strikeFor = 0; marksFor = 0; strike = 0; aura.visible = marks.visible = blows.visible = false; },
    /** Time is wound back: the blows it owes were struck in what is now undone. */
    dropOwed() { owed.length = 0; },
    /** time: the spell; strikeDown: it is bid to strike; seen: whether whoever plays is seen (else its fists go from before their eye). */
    update(dt, { time, strikeDown = false, seen = true, cine = 0 }) {
      if (warm > 0) { warm--; aura.visible = marks.visible = blows.visible = warm > 0 || phase !== 'gone'; }
      if (phase === 'gone' && auraK <= 0.002 && strike <= 0.002) { if (marksFor > 0 && warm <= 0) { marksFor = 0; marks.visible = false; } if (!blows.visible) return; }
      t += dt; clock += dt; marksFor -= dt;
      // (what it struck in a stretch now wound back was never struck)
      if (time.back > 0 && owed.length) owed.length = 0;
      fwd.set(Math.sin(walker.yaw), 0, Math.cos(walker.yaw)); left.set(Math.cos(walker.yaw), 0, -Math.sin(walker.yaw));
      const f = walker.feet;
      const wantStrike = strikeDown && phase === 'there' && time.stopped && time.back <= 0 ? 1 : 0;
      strike += (wantStrike - strike) * Math.min(1, dt * 14);
      // (how long it has struck this stop, all of it: let go and taken up again, it is no fresher)
      if (wantStrike) strikeFor += dt;
      if (phase === 'rise') { if (time.stopped && time.stillFor > 1.25) { phase = 'there'; t = 0; } else if (!time.stopped && time.called < 0) api.leave(); }
      else if (phase === 'leave' && t > 0.85) phase = 'gone';
      // (its fists going: out of their hands and their chest, along the way they look, too fast to follow)
      if (strike > 0.3) {
        camera.getWorldDirection(look);
        side.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
        nextBlow -= dt;
        while (nextBlow <= 0) {
          nextBlow += 1 / (RATE * 1.6); alt = !alt;
          const i = blowN = (blowN + 1) % BLOWS, s1 = (alt ? 1 : -1) * (0.08 + 0.34 * Math.random());
          if (seen) {
            // (from before them: their fists, at their chest and shoulders, as they face)
            P1.copy(f).addScaledVector(fwd, 0.45).addScaledVector(left, s1 * 0.9); P1.y += 1.05 + 0.55 * Math.random();
            SC.copy(look).setY(look.y * 0.6 + rnd(0.1)).addScaledVector(fwd, 0.6).addScaledVector(left, rnd(0.16) - s1 * 0.25);
          } else {
            // (through their own eyes: out from below the eye, either hand, along the way it looks)
            P1.copy(camera.position).addScaledVector(look, 0.55).addScaledVector(side, -s1 * 0.75).addScaledVector(up, -0.32 - 0.18 * Math.random());
            SC.copy(look).addScaledVector(side, rnd(0.1) + s1 * 0.12).addScaledVector(up, rnd(0.08));
          }
          S1.copy(SC).normalize();
          Q.setFromUnitVectors(SC.set(0, 0, 1), S1); blows.setMatrixAt(i, M.compose(P1, Q, SC.set(1.1 + Math.random(), 1.1 + Math.random(), 1.3 + 1.0 * Math.random()))); blows.instanceMatrix.needsUpdate = true; blowAge.array[i] = 0;
          heard?.('world', { what: 'fist', n: strikeFor });
          // what it reaches: whoever is before it, what is thrown at them and hangs in the air, or what is built
          const reached = entities?.ray(P1, S1, REACH, { faction: 'player', alive: true }), wall = ruin?.ray(P1, S1, reached ?? REACH) ?? null, d = wall ?? reached;
          if (d !== null && d !== undefined && strikeFor < MOST) { P1.addScaledVector(S1, d); owe(P1, 1, S1); for (let q = 0; q < 3; q++) fx.spawn({ kind: 1, x: P1.x, y: P1.y, z: P1.z, vx: -S1.x * 4 + rnd(6), vy: rnd(5) + 1, vz: -S1.z * 4 + rnd(6), life: 0.3, size: [0.06, 0.02], colour: [1, 0.85, 0.4] }); }
        }
      }
      let anyBlow = false;
      for (let i = 0; i < BLOWS; i++) if (blowAge.array[i] < 1) { blowAge.array[i] += dt * 7.5; anyBlow = true; }
      blows.visible = anyBlow || warm > 0; if (anyBlow) blowAge.needsUpdate = true;
      const wantAura = phase === 'rise' ? (time.stopped ? 1 - ease((time.stillFor - 0.1) / 0.5) : ease(t / 0.35)) : 0;
      auraK += (wantAura - auraK) * Math.min(1, dt * 10);
      aura.visible = auraK > 0.01 || warm > 0;
      if (aura.visible) {
        auraMat.uniforms.uOn.value = auraK; auraMat.uniforms.uT.value = clock;
        P1.copy(f).setY(f.y + 1.75); S1.subVectors(camera.position, P1).normalize();
        // (behind them both, as the eye sees it)
        const back = 1.15; aura.position.copy(P1).addScaledVector(S1, -back); aura.quaternion.copy(camera.quaternion); aura.scale.set(5.4, 6.2, 1);
        const n = 60 * dt * auraK;
        for (let i = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i > 0; i--) { const a = Math.random() * 6.283, r = 0.4 + 1.1 * Math.random(); fx.spawn({ kind: 1, x: f.x + Math.cos(a) * r, y: f.y + 0.1 + Math.random() * 1.5, z: f.z + Math.sin(a) * r, vx: rnd(0.4), vy: 2.4 + 3 * Math.random(), vz: rnd(0.4), life: 0.5 + 0.5 * Math.random(), size: [0.035, 0.01], colour: [1, 0.72, 0.2] }); }
      }
      marks.visible = marksFor > 0 || warm > 0;
      if (marks.visible) {
        marks.material.opacity = 0.92 * clamp(marksFor / 0.5, 0, 1) * ease((2.6 - marksFor) / 0.25) * (1 - 0.85 * cine);
        markAt.forEach((m, i) => { const j = Math.floor(clock * 14 + m.t * 9); P1.copy(m.p); P1.x += 0.025 * Math.sin(j * 12.9 + i); P1.y += 0.1 * (2.6 - marksFor) + 0.025 * Math.sin(j * 78.2 + i * 3); Q.setFromAxisAngle(S1.set(0, 0, 1), m.r); Q.premultiply(camera.quaternion); marks.setMatrixAt(i, M.compose(P1, Q, V(m.s, m.s, m.s))); });
        marks.instanceMatrix.needsUpdate = true;
      }
    },
  };
  return api;
}
