// Orvane's mantle, as cloth: it hangs from his shoulders and moves as cloth does, of itself, every frame.
//
// The mantle keeps the shape it was sculpted with (king-body.js: its folds, its torn hem, its fall to mid-calf) and is
// carried by his body as it always was; over that, a coarse net of points stands in for its weight (one for every
// fourth point across it, every second down it). The net is simulated (Verlet: each point remembers where it was;
// lengths kept between neighbours, across the diagonals and two apart; a little drawn back toward the shape it would have
// on him at rest, less the further down it hangs; never let further from that than so far) and pushed out of his body
// (capsules round his trunk, thighs, shins and arms) and off the ground. The wind of the meadow lifts it, his own
// movement drags it, a blast throws it. How far each point of the net has gone from where his body alone would carry it
// is laid smoothly over every point of the fine mantle: so the folds stay, and the whole swings.
//
//   createCloth({ data, bones, REST, ORDER, scale, material, ground }) -> { mesh, step(dt, wind), blast(c, k), reset() }
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createCloth({ data, bones, REST, ORDER, scale, material, ground = null, thrift = () => false }) {
  const R = data.rows, C = data.cols, NV = R * C;
  const rest = data.position, si = data.skinIndex, sw = data.skinWeight;
  // ---- the fine mantle, drawn in the world as it is each frame ----
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(NV * 3), nrm = new Float32Array(NV * 3);
  const posA = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), nrmA = new THREE.BufferAttribute(nrm, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posA); geo.setAttribute('normal', nrmA);
  geo.setAttribute('aRest', new THREE.BufferAttribute(rest, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(data.aCol, 3));
  geo.setAttribute('aInfo', new THREE.BufferAttribute(data.aInfo, 4));
  geo.setIndex(new THREE.BufferAttribute(data.index, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;

  // ---- what his body alone would do with each point: skinned here, as the card does it ----
  // (each bone's matrix as it is now, times the inverse of where it stood: a rest bone is only moved, never turned,
  // so the inverse is a shift back by where it stood)
  const NB = ORDER.length, M = new Float32Array(NB * 16);
  const restB = ORDER.map((n) => REST[n]);
  const skinned = new Float32Array(NV * 3);
  function skinAll() {
    for (let b = 0; b < NB; b++) {
      const e = bones[b].matrixWorld.elements, r = restB[b], o = b * 16;
      for (let k = 0; k < 16; k++) M[o + k] = e[k];
      // (the shift folded into the translation: M * T(-rest))
      M[o + 12] = e[12] - (e[0] * r.x + e[4] * r.y + e[8] * r.z);
      M[o + 13] = e[13] - (e[1] * r.x + e[5] * r.y + e[9] * r.z);
      M[o + 14] = e[14] - (e[2] * r.x + e[6] * r.y + e[10] * r.z);
    }
    for (let i = 0; i < NV; i++) {
      const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2];
      let ox = 0, oy = 0, oz = 0;
      for (let k = 0; k < 4; k++) {
        const w = sw[i * 4 + k]; if (w <= 0) continue;
        const o = si[i * 4 + k] * 16;
        ox += w * (M[o] * x + M[o + 4] * y + M[o + 8] * z + M[o + 12]);
        oy += w * (M[o + 1] * x + M[o + 5] * y + M[o + 9] * z + M[o + 13]);
        oz += w * (M[o + 2] * x + M[o + 6] * y + M[o + 10] * z + M[o + 14]);
      }
      skinned[i * 3] = ox; skinned[i * 3 + 1] = oy; skinned[i * 3 + 2] = oz;
    }
  }

  // ---- the net ----
  const SR = [], SC = [];
  for (let r = 0; r < R; r += 2) SR.push(r); if (SR[SR.length - 1] !== R - 1) SR.push(R - 1);
  for (let c = 0; c < C; c += 4) SC.push(c); if (SC[SC.length - 1] !== C - 1) SC.push(C - 1);
  const NR = SR.length, NC = SC.length, NP = NR * NC;
  const P = new Float32Array(NP * 3), Q = new Float32Array(NP * 3), T = new Float32Array(NP * 3);
  const vOf = (i, j) => SR[i] * C + SC[j];
  // (how strongly each row is drawn back to its shape, and how far it may stray from it, m)
  const pull = new Float32Array(NR), stray = new Float32Array(NR), pinned = new Uint8Array(NR);
  for (let i = 0; i < NR; i++) {
    const t = SR[i] / (R - 1);
    pinned[i] = i === 0 ? 1 : 0;
    pull[i] = i === 1 ? 0.45 : 0.1 * Math.pow(1 - t, 2) + 0.012;
    stray[i] = 0.04 + 1.5 * Math.pow(t, 1.15);
  }
  const cons = [];
  const restLen = (a, b) => Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]) * scale;
  const add = (i1, j1, i2, j2, k) => { if (i2 < 0 || i2 >= NR || j2 < 0 || j2 >= NC) return; cons.push([i1 * NC + j1, i2 * NC + j2, restLen(vOf(i1, j1), vOf(i2, j2)), k]); };
  for (let i = 0; i < NR; i++) for (let j = 0; j < NC; j++) {
    add(i, j, i + 1, j, 1); add(i, j, i, j + 1, 0.9);
    add(i, j, i + 1, j + 1, 0.5); add(i, j, i + 1, j - 1, 0.5);
    add(i, j, i + 2, j, 0.35); add(i, j, i, j + 2, 0.25);
  }
  const conA = new Int32Array(cons.length * 2), conL = new Float32Array(cons.length), conK = new Float32Array(cons.length);
  cons.forEach(([a, b, l, k], n) => { conA[n * 2] = a; conA[n * 2 + 1] = b; conL[n] = l; conK[n] = k; });

  // his body, for the net to be kept out of: capsules between bones (radius in his units)
  const BI = Object.fromEntries(ORDER.map((n, i) => [n, i]));
  const CAPS = [['Hips', 'Neck', 0.165], ['Hips', 'Chest', 0.18], ['LUpLeg', 'LLeg', 0.092], ['RUpLeg', 'RLeg', 0.092], ['LLeg', 'LFoot', 0.07], ['RLeg', 'RFoot', 0.07], ['LArm', 'LFore', 0.06], ['RArm', 'RFore', 0.06], ['LFore', 'LHand', 0.048], ['RFore', 'RHand', 0.048]].map(([a, b, r]) => ({ a: BI[a], b: BI[b], r: r * scale, A: new THREE.Vector3(), B: new THREE.Vector3(), d: new THREE.Vector3(), L2: 1 }));
  // (the row of each point of the net, worked out once)
  const rowOf = new Int32Array(NP); for (let n = 0; n < NP; n++) rowOf[n] = Math.floor(n / NC);
  const conPa = new Uint8Array(cons.length), conPb = new Uint8Array(cons.length);
  // (only the lower part of it can reach the ground)
  let lowRow = 0; while (lowRow < NR - 1 && SR[lowRow] / (R - 1) < 0.55) lowRow++;
  for (let n = 0; n < cons.length; n++) { conPa[n] = pinned[rowOf[conA[n * 2]]] ? 0 : 1; conPb[n] = pinned[rowOf[conA[n * 2 + 1]]] ? 0 : 1; }

  let fresh = true, clock = 0;
  const kick = new THREE.Vector3(), kickAt = new THREE.Vector3();
  let kickK = 0;

  function targets() {
    for (let i = 0; i < NR; i++) for (let j = 0; j < NC; j++) { const v = vOf(i, j), p = (i * NC + j) * 3; T[p] = skinned[v * 3]; T[p + 1] = skinned[v * 3 + 1]; T[p + 2] = skinned[v * 3 + 2]; }
  }
  function reset() { targets(); P.set(T); Q.set(T); fresh = false; }

  // (where his body is, read once a frame from the bones as posed: their matrices are already up to date)
  function capsules() {
    for (const c of CAPS) { const a = bones[c.a].matrixWorld.elements, b = bones[c.b].matrixWorld.elements; c.A.set(a[12], a[13], a[14]); c.B.set(b[12], b[13], b[14]); c.d.subVectors(c.B, c.A); c.L2 = c.d.lengthSq() + 1e-9; }
  }
  function collide() {
    for (let n = NC; n < NP; n++) {
      const p = n * 3;
      let x = P[p], y = P[p + 1], z = P[p + 2];
      for (let ci = 0; ci < CAPS.length; ci++) {
        const c = CAPS[ci], ax = c.A.x, ay = c.A.y, az = c.A.z, bx = c.d.x, by = c.d.y, bz = c.d.z;
        let t = ((x - ax) * bx + (y - ay) * by + (z - az) * bz) / c.L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = x - (ax + bx * t), qy = y - (ay + by * t), qz = z - (az + bz * t), d2 = qx * qx + qy * qy + qz * qz, rr = c.r + 0.025;
        if (d2 < rr * rr && d2 > 1e-12) { const k = rr / Math.sqrt(d2); x = ax + bx * t + qx * k; y = ay + by * t + qy * k; z = az + bz * t + qz * k; }
      }
      if (ground && rowOf[n] >= lowRow) { const g = ground(x, z) + 0.03; if (y < g) { y = g; Q[p] = x - (x - Q[p]) * 0.6; Q[p + 2] = z - (z - Q[p + 2]) * 0.6; } }
      P[p] = x; P[p + 1] = y; P[p + 2] = z;
    }
  }

  function simulate(h, wind) {
    const g = -9.8 * h * h, damp = 0.985;
    for (let n = 0; n < NP; n++) {
      const i = rowOf[n], p = n * 3;
      if (pinned[i]) { Q[p] = P[p] = T[p]; Q[p + 1] = P[p + 1] = T[p + 1]; Q[p + 2] = P[p + 2] = T[p + 2]; continue; }
      const t = SR[i] / (R - 1);
      const vx = (P[p] - Q[p]) * damp, vy = (P[p + 1] - Q[p + 1]) * damp, vz = (P[p + 2] - Q[p + 2]) * damp;
      Q[p] = P[p]; Q[p + 1] = P[p + 1]; Q[p + 2] = P[p + 2];
      // (the wind: a steady push, and gusts that go through it, more on the lower, freer part of it)
      const gust = 0.55 + 0.45 * Math.sin(clock * 1.7 + n * 0.37) * Math.sin(clock * 0.63 + n * 0.11);
      const wk = wind.k * gust * (0.3 + t) * h * h;
      let fx = wind.x * wk, fy = 0, fz = wind.z * wk;
      if (kickK > 0) { const dx = P[p] - kickAt.x, dy = P[p + 1] - kickAt.y, dz = P[p + 2] - kickAt.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.3; const kk = kickK * h * (0.4 + t) / d; fx += dx / d * kk + kick.x * kk; fy += dy / d * kk * 0.6 + 0.4 * kk; fz += dz / d * kk + kick.z * kk; }
      P[p] += vx + fx; P[p + 1] += vy + g + fy; P[p + 2] += vz + fz;
    }
    kickK = 0;
    const iters = thrift() ? 2 : 4;
    for (let it = 0; it < iters; it++) {
      for (let n = 0; n < conL.length; n++) {
        const a = conA[n * 2] * 3, b = conA[n * 2 + 1] * 3;
        const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9;
        // (cloth: it does not stretch, but it folds and bunches freely)
        const L = conL[n]; if (d < L * 0.92 && conK[n] < 0.9) continue;
        const ia = conPa[n], ib = conPb[n], w = ia + ib; if (!w) continue;
        const k = ((d - L) / d) * conK[n] / w;
        P[a] += dx * k * ia; P[a + 1] += dy * k * ia; P[a + 2] += dz * k * ia;
        P[b] -= dx * k * ib; P[b + 1] -= dy * k * ib; P[b + 2] -= dz * k * ib;
      }
      // (drawn back toward the shape it has on him, and never further from it than so far)
      for (let n = NC; n < NP; n++) {
        const i = rowOf[n], p = n * 3, k = pull[i] * 0.35;
        let dx = P[p] - T[p], dy = P[p + 1] - T[p + 1], dz = P[p + 2] - T[p + 2];
        dx -= dx * k; dy -= dy * k; dz -= dz * k;
        const d2 = dx * dx + dy * dy + dz * dz, s = stray[i];
        if (d2 > s * s) { const f = s / Math.sqrt(d2); dx *= f; dy *= f; dz *= f; }
        P[p] = T[p] + dx; P[p + 1] = T[p + 1] + dy; P[p + 2] = T[p + 2] + dz;
      }
      if (it % 2 === 1 || it === iters - 1) collide();
    }
  }

  // ---- the fine mantle from the net: its own shape where his body puts it, and the net's swing laid over it ----
  const D = new Float32Array(NP * 3);
  // (for each fine row and column, the net's rows and columns either side of it and how far between)
  const rowA = new Int32Array(R), rowT = new Float32Array(R), colA = new Int32Array(C), colT = new Float32Array(C);
  for (let r = 0; r < R; r++) { let i = 0; while (i < NR - 2 && SR[i + 1] <= r) i++; rowA[r] = i; rowT[r] = clamp((r - SR[i]) / (SR[i + 1] - SR[i]), 0, 1); }
  for (let c = 0; c < C; c++) { let j = 0; while (j < NC - 2 && SC[j + 1] <= c) j++; colA[c] = j; colT[c] = clamp((c - SC[j]) / (SC[j + 1] - SC[j]), 0, 1); }
  let flipN = 1;
  function lay() {
    for (let n = 0; n < NP * 3; n++) D[n] = P[n] - T[n];
    for (let r = 0; r < R; r++) {
      const i = rowA[r], u = rowT[r], su = u * u * (3 - 2 * u);
      for (let c = 0; c < C; c++) {
        const j = colA[c], v = colT[c], sv = v * v * (3 - 2 * v);
        const a = (i * NC + j) * 3, b = (i * NC + j + 1) * 3, cc = ((i + 1) * NC + j) * 3, d = ((i + 1) * NC + j + 1) * 3, o = (r * C + c) * 3;
        for (let k = 0; k < 3; k++) {
          const top = D[a + k] + (D[b + k] - D[a + k]) * sv, bot = D[cc + k] + (D[d + k] - D[cc + k]) * sv;
          pos[o + k] = skinned[o + k] + top + (bot - top) * su;
        }
      }
    }
    // normals, from the grid's neighbours
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const o = (r * C + c) * 3, l = (r * C + Math.max(0, c - 1)) * 3, rr = (r * C + Math.min(C - 1, c + 1)) * 3, u = (Math.max(0, r - 1) * C + c) * 3, d = (Math.min(R - 1, r + 1) * C + c) * 3;
      const ax = pos[rr] - pos[l], ay = pos[rr + 1] - pos[l + 1], az = pos[rr + 2] - pos[l + 2], bx = pos[d] - pos[u], by = pos[d + 1] - pos[u + 1], bz = pos[d + 2] - pos[u + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, L = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nrm[o] = nx / L * flipN; nrm[o + 1] = ny / L * flipN; nrm[o + 2] = nz / L * flipN;
    }
    posA.needsUpdate = true; nrmA.needsUpdate = true;
  }
  // (which way round the normals go, to agree with the way its faces are wound: worked out once, at rest)
  {
    const n0 = data.normal;
    if (n0) {
      for (let k = 0; k < NV * 3; k++) pos[k] = rest[k];
      let s = 0;
      for (let r = 1; r < R - 1; r += 4) for (let c = 1; c < C - 1; c += 4) {
        const l = (r * C + c - 1) * 3, rr = (r * C + c + 1) * 3, u = ((r - 1) * C + c) * 3, d = ((r + 1) * C + c) * 3, o = (r * C + c) * 3;
        const ax = pos[rr] - pos[l], ay = pos[rr + 1] - pos[l + 1], az = pos[rr + 2] - pos[l + 2], bx = pos[d] - pos[u], by = pos[d + 1] - pos[u + 1], bz = pos[d + 2] - pos[u + 2];
        s += (ay * bz - az * by) * n0[o] + (az * bx - ax * bz) * n0[o + 1] + (ax * by - ay * bx) * n0[o + 2];
      }
      flipN = s < 0 ? -1 : 1;
    }
  }

  const last = new THREE.Vector3(-1e9, 0, 0), now = new THREE.Vector3();
  let acc = 0;
  return {
    mesh,
    /** A frame of it, after his body has been posed: `wind` { x, z (a way), k (how strong, m/s²) }. dt 0: held still. */
    step(dt, wind = { x: 0, z: 0, k: 0 }) {
      skinAll();
      targets();
      // (carried off at once, as when he is called up somewhere: it starts again from his body there)
      now.set(T[0], T[1], T[2]);
      if (fresh || now.distanceTo(last) > 3) reset();
      last.copy(now);
      if (dt > 0) {
        capsules();
        acc = Math.min(acc + dt, 1 / 20);
        const h = 1 / 60;
        while (acc >= h) { clock += h; simulate(h, wind); acc -= h; }
      }
      lay();
    },
    /** A blast: thrown out from `c`, so hard (m/s, about), and along `way` if given. */
    blast(c, k, way = null) { kickAt.copy(c); kickK += k * 0.012; if (way) kick.copy(way).multiplyScalar(0.5); else kick.set(0, 0, 0); },
    reset() { fresh = true; },
  };
}
