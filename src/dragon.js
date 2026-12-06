import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import './dragon.css';

export const DRAGON = Object.freeze({ health: 1200, ceiling: 120, charge: 3.5, freeze: 6, scale: 2.5 });
export const arrowDamage = (charge) => 70 + 530 * Math.min(1, Math.max(0, charge)) ** 2;
const V = () => new THREE.Vector3();
const smooth = (t) => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const stages = [
  ['arrival', 3, 'The sky answers'], ['circle', 6, 'The dragon circles'],
  ['volley', 5, 'FIREBALLS · Keep moving'], ['climb', 6, 'Ascending to the sky ceiling'],
  ['diveWarn', 2.5, 'SKYFALL · Leave the marked circle'], ['dive', 2.4, 'SKYFALL'],
  ['recover', 2, 'Exposed · Strike now'], ['land', 3, 'Coming down to fight'],
  ['breathWarn', 2, 'FIRE BREATH · Move to its flank'], ['breath', 4, 'FIRE BREATH'],
  ['stompWarn', 2, 'SHOCKWAVE · Jump or dash away'], ['stomp', 1.6, 'SHOCKWAVE'],
  ['takeoff', 3, 'Taking flight'],
];

/** A real skinned dragon, with all combat clocks driven by world time. Only the stasis
 * neck reaction and the player's lightning charge use the unscaled player clock. */
export async function createDragon({ scene, world, walker, camera, fx, fire, ruin, time, heard }) {
  const gltf = await new GLTFLoader().loadAsync('dragon/fire-dragon.glb');
  const root = new THREE.Group(); root.name = 'Summoned dragon'; root.visible = false;
  const model = gltf.scene; model.scale.setScalar(DRAGON.scale); root.add(model); scene.add(root);
  // The meadow shades its own geometry; ordinary glTF materials need sky fill as well
  // as its shadow-casting sun, otherwise the dragon's shaded side is almost black.
  const skyFill = new THREE.HemisphereLight('#d9e7ff', '#98694b', 2.1); root.add(skyFill);
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });
  bones.Neck = bones.Neck1; bones.LeftWing = bones.Wing_Arm_L;
  bones.RightWing = bones.Wing_Arm_R; bones.Tail = bones.Tail1;
  const mixer = new THREE.AnimationMixer(model), actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  let animation = null;
  function animate(name) {
    if (animation === name || !actions[name]) return;
    const previous = actions[animation]; animation = name;
    actions[name].reset().play(); if (previous) actions[name].crossFadeFrom(previous, 0.4, false);
  }
  animate('Idle');
  const neckBase = new THREE.Quaternion(), neckTurn = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const origin = V(), from = V(), goal = V(), centre = V(), mouth = V(), target = V(), direction = V(), scratch = V();
  const spheres = [new THREE.Sphere(V(), 4.1), new THREE.Sphere(V(), 2.5)];
  const ray = new THREE.Ray(), rayHit = V(), facing = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  const warning = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64), new THREE.MeshBasicMaterial({ color: '#ff703e', side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false }));
  warning.rotation.x = -Math.PI / 2; warning.visible = false; scene.add(warning);
  const chargeOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: '#d1f7ff', transparent: true, opacity: 0.8 }));
  chargeOrb.visible = false; scene.add(chargeOrb);
  const arrowShape = (await new GLTFLoader().loadAsync('spear/spear_A.glb')).scene;
  arrowShape.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive = new THREE.Color('#38a6ff'); o.material.emissiveIntensity = 0.7; } });
  const coils = [];
  for (let k = 0; k < 2; k++) {
    const points = Array.from({ length: 95 }, (_, i) => {
      const y = -1 + i / 94 * 3.1, a = y * 10 + k * Math.PI;
      return new THREE.Vector3(Math.cos(a) * 0.22, y, Math.sin(a) * 0.22);
    });
    const coil = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: k ? '#ffffff' : '#38bfff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    arrowShape.add(coil); coils.push(coil);
  }
  arrowShape.visible = false; scene.add(arrowShape);
  const thrown = [], spearGlow = new THREE.PointLight('#7dcfff', 0, 8); arrowShape.add(spearGlow);
  const upAxis = new THREE.Vector3(0, 1, 0), xAxis = new THREE.Vector3(1, 0, 0), bank = new THREE.Quaternion();
  const arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48 * 3), 3));
  const arc = new THREE.Line(arcGeo, new THREE.LineBasicMaterial({ color: '#b4f3ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  arc.frustumCulled = false; arc.visible = false; scene.add(arc);
  const projectiles = [], orbGeo = new THREE.IcosahedronGeometry(0.65, 1), orbMat = new THREE.MeshBasicMaterial({ color: '#ff9b35' });
  const hud = document.createElement('section'); hud.id = 'dragon-hud'; hud.hidden = true;
  hud.innerHTML = `<div class="dragon-boss"><div class="dragon-heading"><span>THE SUMMONED CALAMITY</span><b>V A H N I</b></div>
    <div class="dragon-health" role="progressbar" aria-label="Dragon health" aria-valuemin="0" aria-valuemax="1200"><i></i></div>
    <div class="dragon-readout"><span class="dragon-hp"></span><span class="dragon-altitude"></span></div>
    <p class="dragon-warning" role="status"></p><p class="dragon-result"></p></div>
    <div class="dragon-player">YOUR VITALITY <strong>100</strong><div><i></i></div></div>
    <div class="dragon-charge" hidden><span></span><div><i></i></div></div>
    <p class="dragon-help">Time buys six seconds. Charge Indra’s Spear, aim, release.<br>Tab · Spellbook &nbsp; Shift · Dodge &nbsp; R · Reset</p>`;
  document.body.appendChild(hud);
  const ui = Object.fromEntries(['health', 'hp', 'altitude', 'warning', 'result', 'player', 'charge'].map((k) => [k, hud.querySelector(`.dragon-${k}`)]));
  let active = false, outcome = '', hp = DRAGON.health, vitality = 100, stage = 0, age = 0, total = 0;
  let skyBase = 0;
  let shot = 0, invulnerable = 0, slow = 0, stagger = 0, frozen = false, freezeAge = 0, neckPose = 0;
  let charge = 0, arrowAge = 0, arrowCool = 0, flash = 0, deadAge = 0, stopLatch = false;
  let wasBlast = '', wasCleave = '', wasZenith = '', wasGather = '', wasDoom = '';
  const hits = { dealt: 0, received: 0, arrows: 0, misses: 0, attacks: {} };
  const floor = (x, z) => Math.max(world.ground(x, z), world.water);
  const phase = () => stages[stage][0];
  function keepInside(p) {
    const dx = p.x - world.home[0], dz = p.z - world.home[1], d = Math.hypot(dx, dz), limit = world.edge - 14;
    if (d > limit) { p.x = world.home[0] + dx / d * limit; p.z = world.home[1] + dz / d * limit; }
    return p;
  }
  function clearProjectiles() { for (const p of projectiles) scene.remove(p.mesh); projectiles.length = 0; }
  function pose() {
    root.updateMatrixWorld(true);
    spheres[0].center.copy(root.position).add(scratch.set(0, 4.6, 0));
    if (bones.Head) bones.Head.getWorldPosition(spheres[1].center); else spheres[1].center.copy(spheres[0].center);
    mouth.copy(spheres[1].center);
  }
  function enter(index) {
    stage = index; age = 0; shot = 0; from.copy(root.position);
    const p = phase();
    if (p === 'climb') goal.set(origin.x, skyBase + DRAGON.ceiling, origin.z);
    if (p === 'diveWarn') { target.copy(walker.feet); keepInside(target); target.y = floor(target.x, target.z); }
    if (p === 'dive') goal.copy(target).add(scratch.set(0, 4, 0));
    if (p === 'land') {
      direction.subVectors(root.position, walker.feet).setY(0).normalize();
      if (direction.lengthSq() < 0.1) direction.set(0, 0, 1);
      goal.copy(walker.feet).addScaledVector(direction, 16); keepInside(goal); goal.y = floor(goal.x, goal.z);
    }
    if (p === 'breathWarn') { target.copy(walker.feet); animate('Roar'); }
    if (p === 'breath') animate('Attack');
    if (p === 'stompWarn') animate('Idle');
    if (p === 'stomp') animate('Attack');
    if (p === 'land') animate('Walk');
    if (p === 'takeoff') { animate('Fly'); goal.copy(root.position); goal.y = Math.max(origin.y + 24, goal.y + 24); }
    if (['arrival', 'circle', 'volley', 'climb', 'diveWarn', 'dive', 'recover'].includes(p)) animate('Fly');
    if (p === 'circle') origin.set(root.position.x, floor(root.position.x, root.position.z), root.position.z);
  }
  function effect(p, colour, count = 35) {
    for (let i = 0; i < count; i++) fx.spawn({ kind: 1, x: p.x, y: p.y, z: p.z, vx: fx.rnd(10), vy: fx.rnd(8) + 3, vz: fx.rnd(10), life: 0.4 + Math.random() * 0.6, size: [0.1, 0.02], colour, drag: 1.3, grav: -3 });
  }
  function damagePlayer(amount, at) {
    if (!active || frozen || invulnerable > 0 || vitality <= 0) return false;
    vitality = Math.max(0, vitality - amount); hits.received += amount; invulnerable = 0.65; flash = 0.7;
    direction.subVectors(walker.feet, at).setY(0).normalize(); walker.shove(direction.x * 2.5, direction.z * 2.5);
    if (!vitality) finish('defeat');
    return true;
  }
  function impact(p, radius, damage) {
    effect(p, [1, 0.45, 0.08], 65); fire.ignite(p.x, p.z, radius * 0.65, 0.8); ruin?.blast(p, radius * 0.6, 1.2);
    heard?.('fireBurst', { p, big: 1 });
    if (walker.feet.distanceTo(p) < radius) damagePlayer(damage, p);
  }
  function finish(result) {
    active = false; outcome = result; charge = 0; chargeOrb.visible = arrowShape.visible = false; warning.visible = false;
    for (const s of thrown) scene.remove(s.mesh); thrown.length = 0;
    clearProjectiles(); time.end(); frozen = false; deadAge = 0;
    ui.result.textContent = result === 'victory' ? 'THE SKY IS YOURS · Dragon defeated' : 'THE DRAGON PREVAILS · You have fallen';
    ui.warning.textContent = 'Cast Dragon Summon to try again, or press R to reset.';
  }
  function damage(amount, type = 'magic') {
    if (!active || hp <= 0 || amount <= 0) return false;
    hp = Math.max(0, hp - amount); hits.dealt += amount;
    if (type === 'frost') slow = Math.max(slow, 2.8);
    if (type === 'wind') stagger = Math.max(stagger, 0.7);
    if (hp === 0) { effect(spheres[0].center, [0.5, 0.85, 1], 100); finish('victory'); }
    return true;
  }
  function rayDistance(start, way, max = 240) {
    if (!active) return null;
    pose(); ray.set(start, way);
    let nearest = Infinity;
    for (const s of spheres) if (ray.intersectSphere(s, rayHit)) nearest = Math.min(nearest, start.distanceTo(rayHit));
    return nearest <= max ? nearest : null;
  }
  function boltLine(a, b, strength = 1) {
    const arr = arcGeo.attributes.position.array;
    for (let i = 0; i < 48; i++) {
      const u = i / 47, jitter = i && i < 47 ? Math.sin(Math.PI * u) * strength : 0;
      arr[i * 3] = THREE.MathUtils.lerp(a.x, b.x, u) + fx.rnd(jitter);
      arr[i * 3 + 1] = THREE.MathUtils.lerp(a.y, b.y, u) + fx.rnd(jitter);
      arr[i * 3 + 2] = THREE.MathUtils.lerp(a.z, b.z, u) + fx.rnd(jitter);
    }
    arcGeo.attributes.position.needsUpdate = true; arc.visible = true; arc.material.opacity = 1;
  }
  function renderHud() {
    ui.health.firstElementChild.style.width = `${hp / DRAGON.health * 100}%`;
    ui.health.setAttribute('aria-valuenow', String(Math.ceil(hp)));
    ui.hp.textContent = `${Math.ceil(hp)} / ${DRAGON.health}`;
    ui.altitude.textContent = `${Math.max(0, Math.round(root.position.y - skyBase))}m / ${DRAGON.ceiling}m`;
    ui.player.querySelector('strong').textContent = String(Math.ceil(vitality));
    ui.player.querySelector('i').style.width = `${vitality}%`;
    if (active) ui.warning.textContent = frozen ? `TIME STOPPED · ${(DRAGON.freeze - freezeAge).toFixed(1)}s · Charge your spear` : stages[stage][2];
    hud.dataset.frozen = String(frozen); hud.style.setProperty('--hit', String(flash));
    ui.charge.hidden = charge <= 0 && arrowCool <= 0;
    ui.charge.querySelector('span').textContent = charge > 0 ? charge >= 1 ? 'INDRA’S SPEAR · READY · Release to throw' : `INDRA’S SPEAR · Charging ${Math.round(charge * 100)}%` : `Lightning recovering · ${arrowCool.toFixed(1)}s`;
    ui.charge.querySelector('i').style.width = `${charge * 100}%`;
  }
  const api = {
    root, model, bones, hits,
    get active() { return active; }, get phase() { return outcome || (active ? phase() : 'idle'); },
    get health() { return hp; }, get vitality() { return vitality; }, get charge() { return charge; },
    get frozen() { return frozen; }, get freezeLeft() { return frozen ? DRAGON.freeze - freezeAge : 0; },
    get projectiles() { return projectiles; }, get ceiling() { return skyBase + DRAGON.ceiling; },
    get centre() { pose(); return spheres[0].center; },
    summon() {
      if (active) return false;
      api.clear(); hp = DRAGON.health; vitality = 100; outcome = ''; active = true; stage = 0;
      origin.copy(walker.feet); origin.y = floor(origin.x, origin.z); skyBase = origin.y;
      camera.getWorldDirection(direction).setY(0).normalize();
      if (direction.lengthSq() < 0.1) direction.set(0, 0, -1);
      root.position.copy(origin).addScaledVector(direction, 46); keepInside(root.position); root.position.y = origin.y + 12;
      root.rotation.set(0, Math.atan2(-direction.x, -direction.z), 0); root.scale.setScalar(1); root.visible = true;
      from.copy(root.position); goal.copy(root.position); goal.y = origin.y + 10;
      animate('Fly'); ui.result.textContent = ''; hud.hidden = false; pose(); renderHud();
      effect(root.position, [1, 0.35, 0.1], 80); return true;
    },
    clear() {
      if (frozen) time.end();
      active = false; outcome = ''; age = total = freezeAge = neckPose = charge = arrowAge = arrowCool = slow = stagger = invulnerable = flash = 0;
      frozen = stopLatch = false; root.visible = warning.visible = chargeOrb.visible = arrowShape.visible = arc.visible = false; hud.hidden = true;
      clearProjectiles(); for (const s of thrown) scene.remove(s.mesh); thrown.length = 0;
      mixer.stopAllAction(); animation = null; animate('Fly');
      wasBlast = wasCleave = wasZenith = wasGather = wasDoom = '';
      hits.dealt = hits.received = hits.arrows = hits.misses = 0; hits.attacks = {};
    },
    damage, rayDistance,
    area(p, radius, amount, type) { if (active && spheres[0].center.distanceTo(p) <= radius + spheres[0].radius) return damage(amount, type); return false; },
    projectile(a, b, amount) {
      direction.subVectors(b, a); const distance = direction.length();
      if (distance < 1e-8) return false;
      const hit = rayDistance(a, direction.divideScalar(distance), distance + 0.6);
      if (hit === null) return false;
      b.copy(a).addScaledVector(direction, hit); return damage(amount, 'fire');
    },
    heal(dt) { if (active) vitality = Math.min(100, vitality + dt * 10); },
    cancelArrow() { charge = 0; chargeOrb.visible = arrowShape.visible = false; if (arrowAge <= 0) arc.visible = false; },
    arrow(down, dt, tip, aim) {
      if (down && arrowCool <= 0 && vitality > 0) {
        charge = Math.min(1, charge + dt / DRAGON.charge); chargeOrb.visible = true;
        // The staff is rendered with its own near camera. Place world-space lightning
        // safely ahead of the player's camera so it cannot cover the target.
        chargeOrb.position.copy(camera.position).addScaledVector(aim, 3.4)
          .addScaledVector(scratch.setFromMatrixColumn(camera.matrixWorld, 0), -0.8)
          .addScaledVector(scratch.setFromMatrixColumn(camera.matrixWorld, 1), -0.45);
        chargeOrb.scale.setScalar(0.025 + charge * 0.035);
        arrowShape.visible = true; arrowShape.position.copy(chargeOrb.position).addScaledVector(aim, 0.35);
        arrowShape.quaternion.copy(camera.quaternion).multiply(bank.setFromAxisAngle(zAxis, -0.55));
        arrowShape.scale.setScalar(0.9 + charge * 0.35);
        spearGlow.intensity = 2 + charge * 8;
        arrowShape.quaternion.multiply(bank.setFromAxisAngle(upAxis, Math.sin(performance.now() * 0.004) * 0.12));
        coils.forEach((coil, i) => { coil.rotation.y = total * (i ? -13 : 16) + performance.now() * 0.008 * (i ? -1 : 1); coil.material.opacity = 0.3 + charge * 0.7; });
        scratch.copy(chargeOrb.position).add(new THREE.Vector3(Math.sin(total * 18) * 0.2, 0.25 + charge * 0.35, Math.cos(total * 18) * 0.2));
        boltLine(scratch, chargeOrb.position, 0.04 + charge * 0.07);
        return;
      }
      if (down || charge <= 0) return;
      const max = 240, ground = world.aim(camera.position, aim, max), block = ruin?.ray(camera.position, aim, ground.dist);
      const limit = Math.min(max, ground.none ? max : ground.dist, block ?? max);
      const hit = rayDistance(camera.position, aim, limit);
      const end = camera.position.clone().addScaledVector(aim, hit ?? limit);
      const mesh = arrowShape.clone(true);
      mesh.position.copy(arrowShape.position); mesh.quaternion.setFromUnitVectors(upAxis, aim); mesh.scale.copy(arrowShape.scale);
      mesh.visible = true; scene.add(mesh);
      thrown.push({ mesh, start: mesh.position.clone(), end, age: 0, life: Math.max(0.12, mesh.position.distanceTo(end) / 95), damage: hit === null ? 0 : arrowDamage(charge) });
      arrowCool = 2.5; heard?.('spark', { p: mesh.position, mine: true });
      charge = 0; chargeOrb.visible = arrowShape.visible = false;
    },
    /** Existing destructive spells retain their own visuals and collision centres. */
    spells(dt, { blast, cleave, zenith, gather, hole, twister, domain, doom }) {
      if (!active) return;
      if (blast.phase === 'boom' && wasBlast !== 'boom') api.area(blast.centre, 38, 260);
      if (zenith?.phase === 'after' && wasZenith !== 'after') api.area(zenith.ground, zenith.reach, 420);
      if (gather?.phase === 'after' && wasGather !== 'after') api.area(gather.ground, gather.radius + 22, 300);
      if (cleave?.phase === 'strike' && wasCleave !== 'strike') {
        if (spheres.some(s => cleave.hitsSphere(s.center, s.radius))) damage(180, 'cleave');
      }
      if (hole.phase === 'open') api.area(hole.centre, hole.reach + 8, dt * 45);
      if (twister.phase === 'live') api.area(twister.base, 20, dt * 32, 'wind');
      if (domain?.phase === 'live') api.area(domain.centre, domain.radius, dt * 60);
      if (doom?.phase === 'in' && wasDoom !== 'in') damage(DRAGON.health, 'doom');
      wasBlast = blast.phase; wasCleave = cleave?.phase; wasZenith = zenith?.phase; wasGather = gather?.phase; wasDoom = doom?.phase;
    },
    update(dt, realDt) {
      arrowCool = Math.max(0, arrowCool - realDt); flash = Math.max(0, flash - realDt * 2);
      for (let i = thrown.length - 1; i >= 0; i--) {
        const s = thrown[i]; s.age += realDt; const u = Math.min(1, s.age / s.life);
        s.mesh.position.lerpVectors(s.start, s.end, u);
        s.mesh.rotation.y += realDt * 21;
        if (Math.random() < 0.85) fx.spawn({ kind: 3, x: s.mesh.position.x + fx.rnd(0.25), y: s.mesh.position.y + fx.rnd(0.25), z: s.mesh.position.z + fx.rnd(0.25), vx: fx.rnd(3), vy: fx.rnd(3), vz: fx.rnd(3), life: 0.16, size: [0.09, 0.02], colour: [0.48, 0.83, 1] });
        if (u >= 1) {
          if (s.damage && active) { hits.arrows++; effect(s.end, [0.6, 0.9, 1], 70); damage(s.damage, 'lightning'); }
          else hits.misses++;
          boltLine(s.start, s.end, 0.8); arrowAge = 0.25;
          heard?.('spark', { p: s.end, mine: true }); scene.remove(s.mesh); if (thrown[i] === s) thrown.splice(i, 1);
        }
      }
      if (arrowAge > 0) { arrowAge -= realDt; arc.material.opacity = Math.max(0, arrowAge / 0.4); if (arrowAge <= 0) arc.visible = false; }
      if (!active) {
        if (outcome) {
          deadAge += dt;
          if (outcome === 'victory') { root.position.y = Math.max(floor(root.position.x, root.position.z), root.position.y - dt * (3 + deadAge * 9)); root.rotation.z = THREE.MathUtils.lerp(root.rotation.z, 1.3, Math.min(1, dt * 2)); if (deadAge > 4) root.visible = false; }
          renderHud();
        }
        return;
      }
      const stopped = time.phase !== 'idle';
      if (stopped && !stopLatch) { freezeAge = 0; neckPose = 0; bones.Neck && neckBase.copy(bones.Neck.quaternion); }
      frozen = stopped; stopLatch = stopped;
      if (frozen) {
        freezeAge += realDt;
        neckPose = smooth(freezeAge / 0.24) * 0.38;
        if (bones.Neck) bones.Neck.quaternion.copy(neckBase).multiply(neckTurn.setFromAxisAngle(zAxis, neckPose));
        if (freezeAge >= DRAGON.freeze) { time.end(); frozen = stopLatch = false; }
        pose(); renderHud(); return;
      }
      invulnerable = Math.max(0, invulnerable - dt); slow = Math.max(0, slow - dt); stagger = Math.max(0, stagger - dt);
      dt *= slow > 0 ? 0.55 : 1; if (stagger > 0) dt *= 0.2;
      const before = age; age += dt; total += dt;
      const p = phase(), duration = stages[stage][1], u = smooth(age / duration);
      if (['arrival', 'climb', 'dive', 'land', 'takeoff'].includes(p)) root.position.lerpVectors(from, goal, u);
      if (p === 'circle' || p === 'volley') {
        const a = total * 0.24;
        goal.set(origin.x + Math.cos(a) * 27, origin.y + 13 + Math.sin(total * 0.9) * 2, origin.z + Math.sin(a) * 27); keepInside(goal);
        root.position.lerp(goal, 1 - Math.exp(-dt * 1.2));
      }
      const groundPhase = ['breathWarn', 'breath', 'stompWarn', 'stomp'].includes(p);
      if (groundPhase) root.position.y = floor(root.position.x, root.position.z);
      // Face the attack target; interpolate quaternion to avoid snapping at phase boundaries.
      centre.copy(p === 'breath' ? target : walker.feet); centre.y = root.position.y;
      matrix.lookAt(centre, root.position, new THREE.Vector3(0, 1, 0)); facing.setFromRotationMatrix(matrix);
      if (p === 'circle' || p === 'volley') facing.multiply(bank.setFromAxisAngle(zAxis, Math.sin(total * 0.24) * 0.18));
      if (p === 'dive') facing.multiply(bank.setFromAxisAngle(xAxis, Math.sin(Math.PI * u) * 0.8));
      root.quaternion.slerp(facing, 1 - Math.exp(-dt * 2));
      mixer.update(dt);
      if (neckPose > 0) { neckPose *= Math.exp(-dt * 9); if (bones.Neck) bones.Neck.quaternion.multiply(neckTurn.setFromAxisAngle(zAxis, neckPose)); }
      const flight = groundPhase || p === 'land' ? 1 - smooth((root.position.y - floor(root.position.x, root.position.z)) / 8) : 0;
      const flap = Math.sin(total * 4.6) * 0.08 * (1 - flight);
      if (bones.LeftWing) bones.LeftWing.rotation.z -= flap;
      if (bones.RightWing) bones.RightWing.rotation.z += flap;
      pose();
      warning.visible = ['diveWarn', 'dive', 'stompWarn', 'stomp', 'breathWarn'].includes(p);
      if (warning.visible) {
        const at = p.startsWith('dive') ? target : root.position;
        warning.position.set(at.x, floor(at.x, at.z) + 0.16, at.z);
        const radius = p === 'stomp' ? 2 + age * 16 : p.startsWith('stomp') ? 22 : p === 'breathWarn' ? 16 : 10;
        warning.scale.setScalar(radius); warning.material.opacity = 0.55 + Math.sin(total * 14) * 0.2;
      }
      if (p === 'volley' && age >= 0.8 + shot * 1.1 && shot < 4) {
        shot++; hits.attacks.volley = (hits.attacks.volley || 0) + 1;
        const mesh = new THREE.Mesh(orbGeo, orbMat); mesh.position.copy(mouth); scene.add(mesh);
        const aim = walker.feet.clone().add(new THREE.Vector3(walker.vel.x * 0.35, 1, walker.vel.z * 0.35));
        projectiles.push({ mesh, velocity: aim.sub(mouth).normalize().multiplyScalar(23), life: 0 });
      }
      if (p === 'dive' && before < duration * 0.94 && age >= duration * 0.94) { impact(target, 10, 42); hits.attacks.dive = (hits.attacks.dive || 0) + 1; }
      if (p === 'breath') {
        direction.subVectors(target, mouth).normalize();
        direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(age * 1.5) * 0.4);
        for (let i = 0; i < Math.ceil(dt * 90); i++) fx.spawn({ kind: 0, x: mouth.x, y: mouth.y, z: mouth.z, vx: direction.x * 28 + fx.rnd(2), vy: direction.y * 28 + fx.rnd(2), vz: direction.z * 28 + fx.rnd(2), life: 0.75, size: [0.4, 2.2], colour: [1, 0.7, 0.15] });
        scratch.copy(walker.feet).add(new THREE.Vector3(0, 1, 0)).sub(mouth);
        const distance = scratch.length(), ahead = scratch.dot(direction);
        if (ahead > 0 && distance < 27 && scratch.normalize().dot(direction) > 0.94) damagePlayer(12, root.position);
        if (before === 0) hits.attacks.breath = (hits.attacks.breath || 0) + 1;
        if (Math.floor(age * 4) !== Math.floor(before * 4)) { scratch.copy(mouth).addScaledVector(direction, 22); fire.ignite(scratch.x, scratch.z, 2.5, 0.6); }
      }
      if (p === 'stomp') {
        const d = Math.hypot(walker.feet.x - root.position.x, walker.feet.z - root.position.z);
        const lo = 2 + before * 16, hi = 2 + age * 16;
        if (d >= lo - 1 && d <= hi + 1 && walker.feet.y - floor(walker.feet.x, walker.feet.z) < 0.8) damagePlayer(28, root.position);
        if (before === 0) { effect(root.position, [1, 0.65, 0.3], 65); hits.attacks.stomp = (hits.attacks.stomp || 0) + 1; }
      }
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const b = projectiles[i], old = b.mesh.position.clone(); b.life += dt; b.mesh.position.addScaledVector(b.velocity, dt);
        const pos = b.mesh.position; scratch.copy(walker.feet).add(new THREE.Vector3(0, 1, 0));
        const line = new THREE.Line3(old, pos); const near = line.closestPointToPoint(scratch, true, V());
        if (near.distanceTo(scratch) < 1.5 || pos.y <= floor(pos.x, pos.z) + 0.4 || ruin?.touches(pos, 0.6)) {
          impact(pos, 4, 20); scene.remove(b.mesh); projectiles.splice(i, 1);
          if (!active) break;
        } else if (b.life > 9) { scene.remove(b.mesh); projectiles.splice(i, 1); }
      }
      if (active && age >= duration) enter((stage + 1) % stages.length || 1);
      renderHud();
    },
  };
  return api;
}
