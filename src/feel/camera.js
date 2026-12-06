// The feel camera: choreography, not shake (AUDIOVISUAL-LANGUAGE.md §3, research/feel/tech/SUMMARY.md "camera rig").
//
// Laid over the eye after the game has placed it for the frame, and never instead of it:
//   - kicks: each its own damped spring (its own frequency f in Hz and damping z), solved in closed form, so a kick is
//     the same at 30, 60 or 144 Hz. A kick has a direction (along the blow, toward the foe), never random. The sum is
//     held under soft caps (1.5 degrees, 8 cm by default) so stacked kicks never throw the view about;
//   - the field of view on a spring: a push in or out goes there with a little give and comes back the same way;
//   - a look-at bias: for a beat (a perfect slip, a break) the view leans a few degrees toward what should be framed
//     (his frozen blow and his body). Any look input from the player lets go of it at once: aim is theirs;
//   - the dash: a lean into the way the dash goes and a small lead of the view toward it, critically damped (no
//     overshoot, no kick: a dodge is tier 0), unlike a perfect slip's framing;
//   - clearance: the eye is never inside the player's own figure (the hood seen from inside at a dash, P-1 film). If it
//     comes too close it is moved back along its own axis at once, and eased forward again after;
//   - (feel/motion2) the HOLD: through the Hung Blow the eye is the stillest it ever is. It stays where it was when time
//     dropped, cut in a little toward what it frames on that one frame, and keeps one fixed point (a little off his
//     chest toward the frozen blow) exactly where it is in the picture; it slides only as much as it must to keep her
//     in the picture, so nothing that matters drifts while she moves through it at full speed, and what was aimed at
//     stays aimed at (the counter lands).
//     Any look input lets go of it at once, and the counter's snap lets go of it in a few frames;
//   - (feel/motion2) the SHOULDER: whenever she stands on the line from the eye to him (she covers his torso), the eye
//     slides sideways, as far as it takes and at most 0.8 m, and turns to keep the point it looked at where it was
//     (an orbit about him: what is aimed at stays aimed at). It comes back when she is off the line.
// Nothing here allocates per frame.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const soft = (x, cap) => (cap > 0 ? cap * Math.tanh(x / cap) : x);

export function createRig() {
  // (pitch, yaw, roll in radians; x, y, z in metres, in the camera's own frame)
  const N = 10;
  const imp = Array.from({ length: N }, () => ({ on: false, t: 0, w: 1, z: 0.5, wd: 1, a: new Float64Array(6) }));
  const sum = new Float64Array(6);
  const fov = { x: 0, v: 0, f: 2.4, z: 0.6 };
  const bias = { on: false, w: 0, t: 0, rise: 0.06, hold: 0.25, fall: 0.3, k: 0.3, cap: 0.1, side: 0, target: new THREE.Vector3(), her: new THREE.Vector3(), hasHer: false, let: false };
  const clear = { push: 0 };
  // (feel/motion2: the hold, and the shoulder)
  const hold = { on: false, w: 0, t: 0, len: 0.45, fall: 0.18, follow: 0.3, dolly: 0, most: 2, near: 2.1, let: false, byLook: false, letNow: false, ending: false, fresh: false, target: new THREE.Vector3(), p0: new THREE.Vector3(), her0: new THREE.Vector3(), mat: new THREE.Matrix4(), q: new THREE.Quaternion(), qi: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) };
  const sh = { x: 0, want: 0, side: 1, dt: 1 / 60, cap: 0.8 };
  const tmp3 = new THREE.Vector3();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), q = new THREE.Quaternion();
  const caps = { rot: 0.026, pos: 0.08 };

  /** One impulse response of a damped spring at t, for a unit start velocity. Exact for any step. */
  function resp(p, t) {
    if (p.z < 1) return (Math.exp(-p.z * p.w * t) * Math.sin(p.wd * t)) / p.wd;
    return t * Math.exp(-p.w * t);
  }

  const api = {
    caps,
    /** A kick, given in the camera's own frame: rot = [pitch, yaw, roll] rad, pos = [x, y, z] m; f Hz, z damping.
     * The numbers are about the peak it reaches. */
    kick(r0, r1, r2, p0, p1, p2, f = 6, z = 0.5) {
      let slot = imp.find((p) => !p.on);
      if (!slot) slot = imp.reduce((a, b) => (a.t > b.t ? a : b)); // (the oldest is let go)
      const w = TAU * Math.max(0.3, f), zz = Math.max(0.05, z);
      Object.assign(slot, { on: true, t: 0, w, z: zz, wd: zz < 1 ? w * Math.sqrt(1 - zz * zz) : w });
      // (a start velocity of A·ω peaks near A for light damping; for critical damping its peak is A/e: scaled up to A)
      const g = w * (zz < 1 ? 1 : Math.E);
      slot.a[0] = r0 * g; slot.a[1] = r1 * g; slot.a[2] = r2 * g; slot.a[3] = p0 * g; slot.a[4] = p1 * g; slot.a[5] = p2 * g;
    },
    /** The field of view's spring: `target` in degrees (0 = as the game has it). */
    fovTo(target, dt) {
      const w = TAU * fov.f;
      for (let s = dt; s > 1e-7; s -= 1 / 480) {
        const h = Math.min(s, 1 / 480);
        fov.v += (-w * w * (fov.x - target) - 2 * fov.z * w * fov.v) * h;
        fov.x += fov.v * h;
      }
      return fov.x;
    },
    get fov() { return fov.x; },
    fovSpring: fov,
    /** Lean the view toward a point for a beat: `k` of the way, at most `cap` rad; let go of on any look input. */
    /** `side` (m): if she stands in front of him on screen, the eye steps that far sideways (away from her) so that
     * he is seen past her. */
    lookAt(target, { k = 0.3, cap = 0.1, rise = 0.06, hold = 0.25, fall = 0.3, side = 0 } = {}) {
      bias.target.copy(target); Object.assign(bias, { on: true, t: 0, k, cap, rise, hold, fall, side, let: false });
    },
    /** Where she is (her chest), each frame, for `side`. */
    her(p) { if (p) { bias.her.set(p.x, p.y + 1.2, p.z); bias.hasHer = true; } else bias.hasHer = false; },
    /** Lets go of the look-at bias (the player moved the view). */
    letGo() { if (bias.on) bias.let = true; },
    get biasW() { return bias.w; },
    /** (feel/motion2) The hold: from the next frame the eye stays put and looks at `target` for `len` s (or until let
     * go of: look input, or `releaseHold` on the counter's snap), then goes back over `fall` s. */
    hold(target, { len = 0.45, fall = 0.18, follow = 0.3, dolly = 0, most = 2 } = {}) {
      hold.target.copy(target); Object.assign(hold, { on: true, t: 0, len, fall, follow, dolly, most, let: false, byLook: false, letNow: false, ending: false, fresh: true });
    },
    releaseHold() { if (hold.on && !hold.let) { hold.let = true; hold.letNow = true; } },
    /** The frame the hold begins to let go (the snap, a look, its time out): true once, with the way it looks
     * (`out`, a Vector3), so the aim can be handed the held view and nothing turns as it goes back. */
    takeLet(out) { if (!hold.letNow) return false; hold.letNow = false; out.set(0, 0, -1).applyQuaternion(hold.q); return true; },
    get holdW() { return hold.w; },
    /** How much of the view's turn the hold has (0 at once on a look input). */
    get holdTurnW() { return hold.on && !hold.byLook ? hold.w : 0; },
    get holding() { return hold.on && !hold.let; },
    get shoulderX() { return sh.x; },
    /** Each frame, by the page's own time. */
    update(dt, look = 0) {
      sum.fill(0);
      for (const p of imp) {
        if (!p.on) continue;
        p.t += dt;
        if (p.t * p.z * p.w > 9 || p.t > 4) { p.on = false; continue; }
        const r = resp(p, p.t);
        for (let j = 0; j < 6; j++) sum[j] += p.a[j] * r;
      }
      // (the look-at bias: rises fast, holds, falls; any look input from the player and it is gone in ~40 ms)
      if (bias.on) {
        bias.t += dt;
        if (look > 0.0015) bias.let = true;
        let want = bias.t < bias.rise ? bias.t / bias.rise : bias.t < bias.rise + bias.hold ? 1 : 1 - (bias.t - bias.rise - bias.hold) / bias.fall;
        want = Math.max(0, want);
        if (bias.let) bias.w *= Math.exp(-dt / 0.04); else bias.w = want * want * (3 - 2 * want);
        if ((bias.let && bias.w < 0.01) || (!bias.let && want <= 0 && bias.t > bias.rise)) { bias.on = false; bias.w = 0; }
      }
      clear.push *= Math.exp(-dt / 0.18);
      // (the hold: on at once, held, let go of over its fall; look input lets go of it in ~40 ms, the snap in ~80 ms)
      sh.dt = dt;
      if (hold.on) {
        hold.t += dt;
        if (look > 0.0015) { if (!hold.let || !hold.byLook) hold.letNow = true; hold.let = true; hold.byLook = true; hold.w *= Math.exp(-dt / 0.04); }
        else if (hold.let) hold.w *= Math.exp(-dt / 0.08);
        else { hold.w = hold.t < hold.len ? 1 : Math.max(0, 1 - (hold.t - hold.len) / hold.fall); if (hold.t >= hold.len && !hold.ending) { hold.ending = true; hold.letNow = true; } }
        if (hold.w < 0.01 && (hold.let || hold.t > hold.len)) { hold.on = false; hold.w = 0; }
      }
    },
    /** Laid over the eye, after it is placed for the frame. */
    apply(camera) {
      const rc = caps.rot, pc = caps.pos;
      // (feel/motion2: the hold: where the eye was when time dropped, following her a little; looking at one point)
      if (hold.on && hold.fresh) {
        // (and, on that one frame, cut in toward the point: `dolly` of the way, at most `most` m)
        hold.p0.copy(camera.position); hold.her0.copy(bias.her); hold.fresh = false;
        const d = hold.p0.distanceTo(hold.target);
        if (hold.dolly > 0 && d > 1) hold.p0.lerp(hold.target, Math.min(hold.dolly, hold.most / d));
        // (its turn is set now, once: the view does not turn at all through the hold, it only slides a little after her)
        hold.mat.lookAt(hold.p0, hold.target, hold.up); hold.q.setFromRotationMatrix(hold.mat);
      }
      if (hold.w > 0.001) {
        // (it slides `follow` of the way after her across the view, and further if she would leave it (kept within
        // ~29 degrees of its middle); along the view it backs off as she comes nearer than 2.1 m, so she never leaves the
        // picture nor comes into the eye: she is SEEN moving at full speed through the stopped world)
        tmp3.copy(hold.p0);
        if (bias.hasHer) {
          hold.qi.copy(hold.q).invert();
          const h = tmp.copy(bias.her).sub(hold.p0).applyQuaternion(hold.qi), h0 = tmp2.copy(hold.her0).sub(hold.p0).applyQuaternion(hold.qi);
          let ox = hold.follow * (h.x - h0.x), oy = hold.follow * (h.y - h0.y);
          const back = Math.max(0, hold.near + h.z), depth = Math.max(0.5, -h.z + back), lim = 0.55 * depth;
          if (h.x - ox > lim) ox = h.x - lim; else if (h.x - ox < -lim) ox = h.x + lim;
          tmp3.add(h.set(ox, oy, back).applyQuaternion(hold.q));
        }
        camera.position.lerp(tmp3, hold.w);
        // (kept looking at its point from where it now is: the point, and so his frozen figure and what is aimed at,
        // stay exactly where they are in the picture; only the ground slides a little behind them)
        if (hold.w > 0.5) { hold.mat.lookAt(camera.position, hold.target, hold.up); hold.q.setFromRotationMatrix(hold.mat); }
        // (its turn: let go of at once by a look: that input is the player's, whole, on its frame)
        if (!hold.byLook) camera.quaternion.slerp(hold.q, hold.w);
      }
      // (feel/motion2: nothing kicks the still eye; kicks come back as it lets go)
      const still = 1 - hold.w;
      const r0 = soft(sum[0], rc) * still, r1 = soft(sum[1], rc) * still, r2 = soft(sum[2], rc * 0.7) * still;
      const p0 = soft(sum[3], pc) * still, p1 = soft(sum[4], pc) * still, p2 = soft(sum[5], pc) * still;
      if (bias.w > 0.001 && hold.w < 0.999) {
        // (the target in the camera's frame; the view turned toward it by k of the angle, never more than cap)
        q.copy(camera.quaternion).invert();
        // (seen past her: if she covers him on screen, a step sideways, away from her, as much as she covers him)
        if (bias.side > 0 && bias.hasHer) {
          tmp.copy(bias.target).sub(camera.position).applyQuaternion(q);
          tmp2.copy(bias.her).sub(camera.position).applyQuaternion(q);
          if (tmp.z < -0.5 && tmp2.z < -0.3) {
            const fx = tmp.x / -tmp.z, hx = tmp2.x / -tmp2.z, over = Math.max(0, 1 - Math.abs(fx - hx) / 0.35);
            if (over > 0) camera.translateX((fx >= hx ? 1 : -1) * bias.side * over * bias.w);
          }
        }
        tmp.copy(bias.target).sub(camera.position).applyQuaternion(q);
        if (tmp.z < -0.5) {
          const yaw = Math.atan2(-tmp.x, -tmp.z), pitch = Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
          const g = bias.w * bias.k;
          camera.rotateY(Math.max(-bias.cap, Math.min(bias.cap, yaw * g)));
          camera.rotateX(Math.max(-bias.cap, Math.min(bias.cap, pitch * g)));
        }
      }
      if (Math.abs(p0) + Math.abs(p1) + Math.abs(p2) > 1e-7) { camera.translateX(p0); camera.translateY(p1); camera.translateZ(p2); }
      if (Math.abs(r0) + Math.abs(r1) + Math.abs(r2) > 1e-7) { camera.rotateX(r0); camera.rotateY(r1); camera.rotateZ(r2); }
    },
    /** (feel/motion2) The shoulder: if she covers him (her chest `her`, his chest `foe`, both Vector3), the eye slides
     * sideways until she does not, at most `cap` m, turning to keep looking at him; eased in and out. Not during the
     * hold (the hold has the eye). Off: `on` false (eases back). */
    shoulder(camera, foe, her, on = true) {
      let want = 0;
      if (on && foe && her && hold.w < 0.5) {
        q.copy(camera.quaternion).invert();
        tmp.copy(foe).sub(camera.position).applyQuaternion(q);
        tmp2.copy(her).sub(camera.position).applyQuaternion(q);
        const zF = -tmp.z, zH = -tmp2.z;
        if (zF > 1 && zH > 0.5 && zH < zF - 0.5) {
          const fx = tmp.x / zF, hx = tmp2.x / zH, gap = fx - hx, need = 0.3 / zH + 0.42 / zF, par = 1 / zH - 1 / zF;
          if (Math.abs(gap) < need && par > 1e-3) {
            // (to the side he already is of her; kept once chosen while she stays near the line, so it never flips)
            if (Math.abs(gap) > 0.03 || sh.x === 0) sh.side = gap >= 0 ? 1 : -1;
            want = sh.side * Math.min(sh.cap, (need - sh.side * gap) / par);
          }
        }
      }
      // (in fast, ~0.2 s; out slower, ~0.6 s)
      const tau = Math.abs(want) > Math.abs(sh.x) ? 0.2 : 0.6;
      sh.x += (want - sh.x) * (1 - Math.exp(-sh.dt / tau));
      if (Math.abs(sh.x) < 1e-4) { sh.x = 0; return 0; }
      // (slid sideways, and turned so that where he was on screen he still is: an orbit about him)
      let zF = 8, x0 = 0;
      if (foe) { q.copy(camera.quaternion).invert(); tmp.copy(foe).sub(camera.position).applyQuaternion(q); zF = Math.max(1, -tmp.z); x0 = tmp.x; }
      camera.translateX(sh.x);
      camera.rotateY(Math.atan2(x0, zF) - Math.atan2(x0 - sh.x, zF));
      return sh.x;
    },
    /** Keeps the eye out of the player's figure: `feet` (Vector3), `tall` m. Moves it back along its own axis. */
    clearBody(camera, feet, tall = 1.9, R = 0.85, others = null) {
      q.copy(camera.quaternion).invert();
      let need = 0;
      // (feel/motion2: and out of any of her afterimages standing near the eye (`others`: their feet), a little tighter)
      const n = 1 + (others?.length ?? 0);
      for (let i = 0; i < n; i++) {
        const f = i === 0 ? feet : others[i - 1], r = i === 0 ? R : R * 0.75;
        if (i > 0 && f.distanceToSquared(camera.position) > 9) continue;
        for (const h of [0.35, 0.9, 1.45, tall]) {
          tmp2.set(f.x, f.y + h, f.z).sub(camera.position).applyQuaternion(q);
          const lat2 = tmp2.x * tmp2.x + tmp2.y * tmp2.y, depth = -tmp2.z;
          if (lat2 >= r * r || (i > 0 && depth < -0.2)) continue;
          need = Math.max(need, Math.sqrt(r * r - lat2) - depth);
        }
      }
      if (need > clear.push) clear.push = need;
      if (clear.push > 0.001) camera.translateZ(clear.push);
      return clear.push;
    },
    get offset() { return sum; },
    clear() { for (const p of imp) p.on = false; sum.fill(0); fov.x = fov.v = 0; bias.on = false; bias.w = 0; clear.push = 0; hold.on = false; hold.w = 0; sh.x = 0; },
  };
  return api;
}
