# three-avbd, vendored

- Source: https://github.com/sbobyn/three-avbd at commit `cd3ce901557aa9cf4f7ede489fac385971d383ea`
  (2026-10-24; the 0.4.0 release candidate). npm `three-avbd` is published up to 0.3.0, so the block pins the
  commit by carrying the copy.
- Copied: `src/lib`, `src/avbd3d`, `src/avbd2d`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `README.md`. Some of it is changed (below).
- MIT, © 2026 Steven Bobyn. Third-party parts (avbd-demo2d/3d ports, MIT © Chris Giles; box2d-lite, MIT © Erin
  Catto; three.js, MIT) are listed in `THIRD_PARTY_NOTICES.md`.
- The demo imports it through Vite aliases (`vite.config.mjs`): `three-avbd` → `src/lib/index.ts`,
  `three-avbd/advanced` → `src/lib/advanced.ts`. The build ships `LICENSE-three-avbd.txt` and
  `THIRD_PARTY_NOTICES.md` beside `index.html`.
- The demo writes weld thresholds into the solver's joint records after settling (`src/physics/structure.ts`,
  through `three-avbd/advanced`'s layout constants), and batches joint releases on a rebuild by catching the
  solver's `releaseJoints`.

## Changed

To offer upstream:

- `src/avbd2d/gpu/wgsl-topology.ts`, `sortAdjacency`: a body's constraint list longer than 32 is heap sorted (O(n log n),
  in place, the same `adjKey` / `keyLess` order) instead of insertion sorted (O(n²)); shorter lists keep the insertion
  sort. Added `siftDown` for it. The sort runs one thread per body, and a body under a heap of rubble, the ground above
  all, can have thousands of contacts, so its insertion sort (millions of steps) holds up the whole step. The order is
  unchanged, so runs stay deterministic. (Patch's Brickfall found and fixed this first.) A list whose end comes before
  its start is left alone: that's a broken scan, and unsigned it would be a sort of billions, which hangs the GPU device.
- `src/avbd3d/gpu/wgsl-solve.ts` `primal` and `dual`, `solver.ts` `colorWorkgroups`: dispatched directly, over the sizes
  last read back (`readCounters`), and the last workgroup goes on over whatever is left; they were indirect. In Chrome on
  D3D12 an indirect dispatch costs the graphics process about 30 microseconds (it is validated by a dispatch of its own),
  and a step made two hundred, or six hundred when a heap had fifty colours. That process also carries out the page's
  WebGL, which waited. A step went from 9 to 27 ms, by the clock, of 4 to 7 ms of the card's work, to the card's work alone.
- `src/avbd2d/gpu/wgsl-topology.ts` `colorCompact`: its order changes each step (`salt`). With one fixed order a body
  that never beat its neighbours never took a lower colour, and a settling heap's colours crept up to fifty (seven now).
- `src/avbd3d/gpu/wgsl-collision.ts`, `layout.ts`, `solver.ts` `uploadStatics`: the broadphase grid has up to four levels
  (it had two), and a body looks only through the cells its own reach covers (it looked through 27 of every level).
- `src/avbd3d/gpu/wgsl-solve.ts` `jointHeld`: a joint neither of whose ends can move is left alone, and keeps what it carries.
- `src/lib/world.ts`: readbacks reuse their staging buffers and are read in place; `decodeJoints = false` looks only for
  which joints have broken; removed joints are let go together at the next step; a body that never had a joint is removed
  without looking through them all; boxes are written through one `Rigid` filled in anew.
