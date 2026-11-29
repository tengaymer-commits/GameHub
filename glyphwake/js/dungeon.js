// Glyphwake: instanced dungeons. Levels are built far outside the world (x >= 20 km) while the
// overworld is hidden, then torn down when you leave.
//
// Shapes are carved on a 1 m grid, in three looks (after Diablo's halls, caves and ruined abysses):
//   halls   : eroded masonry halls; walls bitten into alcoves, rubble spilling in, sunken pits and galleries
//   caverns : lumpy caves; blob chambers with side lobes, joined by breathing tunnels, pools and stalagmites
//   abyss   : ruined platforms stepping down over a black void, joined by causeways; edges fall away
// Every floor keeps one Skyrim-like structure:
//   entry -> a route of chambers (side rooms branch off it) -> a raised reward chamber.
//   Halfway along, a portcullis bars the way; its lever is in a guarded side room.
//   From the reward chamber a lane loops back to a barred gate by the entrance, lifted from the lane side.
//   A cracked wall hides a vault; one chamber stays quiet; champions lead some packs.
(function () {
  'use strict';
  const GW = window.GW, ID = GW.ID;
  const N = 380, X0 = 20000;                     // 380 x 380 cells of 1 m
  const D = GW.Dungeon = { X0, cur: null, N };
  const STYLE = {
    cave: { wall: { id: ID.ROCK, tex: 6, color: 0x4a4540, fill: 0.12 }, floor: { id: ID.ROCK, tex: 6, color: 0x5c564e, fill: 0.04 }, trim: { id: ID.ROCK, tex: 6, color: 0x7a766e }, torch: 1.0,
      layouts: ['cavern', 'mine', 'flooded'] },
    castle: { wall: { id: ID.MASONRY, tex: 8, color: 0x505258, fill: 0.12 }, floor: { id: ID.MASONRY, tex: 8, color: 0x606268, fill: 0.05 }, trim: { id: ID.MASONRY, tex: 8, color: 0x9a9ca0 }, torch: 1.5,
      layouts: ['pillared', 'chapel', 'pillared'] },
    tomb: { wall: { id: ID.MASONRY, tex: 1, color: 0x3e404c, fill: 0.12 }, floor: { id: ID.MASONRY, tex: 8, color: 0x585a66, fill: 0.05 }, trim: { id: ID.MASONRY, tex: 1, color: 0x80828e }, torch: 1.0,
      layouts: ['crypt', 'chapel', 'descent', 'flooded', 'pillared'] },
  };
  D.LAYOUTS = { crypt: 'CRYPT HALLS', flooded: 'THE FLOODED CISTERN', pillared: 'THE PILLARED HALLS', cavern: 'THE WARREN', descent: 'THE DESCENT', mine: 'THE OLD MINE', chapel: 'THE SUNKEN CHAPEL' };
  const look = (kind, name) => name === 'descent' ? 'abyss' : (name === 'cavern' || name === 'mine' || (name === 'flooded' && kind === 'cave')) ? 'caverns' : 'halls';
  D.look = look;

  function makeNoise(seed) {
    const r = GW.rand(seed), T = new Float32Array(256 * 256); for (let i = 0; i < T.length; i++) T[i] = r();
    const v = (x, z) => T[((x & 255) << 8) | (z & 255)], s = t => t * t * (3 - 2 * t);
    const n = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = s(x - i), fz = s(z - j); return GW.lerp(GW.lerp(v(i, j), v(i + 1, j), fx), GW.lerp(v(i, j + 1), v(i + 1, j + 1), fx), fz); };
    return (x, z) => n(x, z) * 0.6 + n(x * 2.1 + 17, z * 2.1 + 5) * 0.28 + n(x * 4.3 + 3, z * 4.3 + 41) * 0.12;
  }
  const I = (x, z) => z * N + x;

  // ---------------------------------------------------------------- the plan
  function plan(seed, kind, name, noShort) {
    const V = look(kind, name), rnd = GW.rand(seed), nz = makeNoise(seed + 7), nz2 = makeNoise(seed + 99);
    const F = new Uint8Array(N * N), H = new Float32Array(N * N), WA = new Float32Array(N * N).fill(NaN), PR = new Uint8Array(N * N), RC = new Uint8Array(N * N), BL = new Uint8Array(N * N);
    const inb = (x, z) => x > 3 && z > 3 && x < N - 4 && z < N - 4, isF = (x, z) => x >= 0 && z >= 0 && x < N && z < N && F[I(x, z)] > 0;
    const R = (a, b) => a + rnd() * (b - a), Ri = (a, b) => Math.floor(R(a, b + 1));
    const props = [], rooms = [], spawns = [], chests = [], plates = [], barriers = [], levers = [], urns = [], shrines = [];
    const set = (x, z, h) => { if (!inb(x, z)) return; F[I(x, z)] = 1; H[I(x, z)] = h; };
    const eachIn = (cx, cz, r, f) => { for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x >= 0 && z >= 0 && x < N && z < N && Math.hypot(x + 0.5 - cx, z + 0.5 - cz) < r) f(x, z); };
    const disc = (cx, cz, r, h) => eachIn(cx, cz, r, (x, z) => set(x, z, h));
    const fill = (cx, cz, r) => eachIn(cx, cz, r, (x, z) => { if (!PR[I(x, z)]) F[I(x, z)] = 0; });
    const guard = (cx, cz, r, M) => eachIn(cx, cz, r, (x, z) => { (M || PR)[I(x, z)] = 1; });
    // ---- the main route
    const nMain = V === 'caverns' ? Ri(7, 8) : Ri(6, 7);
    let cx = 26, cz = N / 2, h = 0, dir = 0;
    for (let k = 0; k < nMain; k++) {
      const last = k === nMain - 1, big = last || rnd() < 0.35;
      let w = V === 'caverns' ? R(24, big ? 40 : 32) : R(big ? 30 : 22, big ? 40 : 30), d = V === 'caverns' ? w * R(0.72, 1.05) : R(19, big ? 32 : 26);
      if (k === 0) { w = V === 'caverns' ? 22 : 21; d = 18; }
      if (k > 0) { const prev = rooms[rooms.length - 1]; let best = null;
        for (let t = 0; t < 50; t++) { const dd = GW.clamp(dir + R(-1.4, 1.4), -1.5, 1.5), step = (Math.max(prev.w, prev.d) + Math.max(w, d)) / 2 + R(11, 20), nx = prev.x + Math.cos(dd) * step, nzz = prev.z + Math.sin(dd) * step;
          if (nx < w / 2 + 10 || nzz < d / 2 + 10 || nx > N - w / 2 - 10 || nzz > N - d / 2 - 10) continue;
          if (rooms.some(r => Math.abs(r.x - nx) < (r.w + w) / 2 + 6 && Math.abs(r.z - nzz) < (r.d + d) / 2 + 6)) continue; best = [nx, nzz, dd]; break; }
        if (!best) break; cx = best[0]; cz = best[1]; dir = best[2] * 0.6;
        h += V === 'abyss' ? -R(1.2, 2.4) : V === 'caverns' ? R(-1.6, 1.6) : R(-1.4, 1.8); }
      rooms.push({ x: cx, z: cz, w, d, h, type: k === 0 ? 'entry' : 'main', i: rooms.length });
    }
    rooms[rooms.length - 1].type = 'reward';
    const main = rooms.slice(), reward = main[main.length - 1], entry = main[0];
    const gateAt = Math.max(2, Math.floor(main.length / 2));
    // ---- side rooms: the lever room off the rooms before the gate, a hidden vault, a couple more
    const sideRoom = (host, w, d, type) => { for (let t = 0; t < 40; t++) { const a = R(0, Math.PI * 2), dd = (Math.max(host.w, host.d) + Math.max(w, d)) / 2 + R(9, 15), x = host.x + Math.cos(a) * dd, z = host.z + Math.sin(a) * dd;
      if (x < w / 2 + 8 || z < d / 2 + 8 || x > N - w / 2 - 8 || z > N - d / 2 - 8) continue;
      if (rooms.some(r => Math.abs(r.x - x) < (r.w + w) / 2 + 4 && Math.abs(r.z - z) < (r.d + d) / 2 + 4)) continue;
      const r = { x, z, w, d, h: host.h + R(-0.6, 0.6), type, host, i: rooms.length }; rooms.push(r); return r; } return null; };
    const leverRoom = sideRoom(main[Ri(1, gateAt - 1)], R(15, 21), R(14, 19), 'side');
    if (leverRoom) leverRoom.lever = true;
    const vault = sideRoom(main[Ri(1, main.length - 2)], R(11, 14), R(10, 13), 'vault');
    for (let k = 0; k < Ri(1, 2); k++) sideRoom(main[Ri(1, main.length - 2)], R(15, 22), R(14, 20), 'side');
    // a quiet chamber: nothing lives here (a breathing space, a set piece)
    const qc = main.filter(r => r.type === 'main' && r.i !== gateAt && r.i !== gateAt - 1); if (qc.length > 1) qc[Ri(0, qc.length - 1)].quiet = true;
    // ---- carve the chambers
    for (const r of rooms) {
      guard(r.x, r.z, Math.min(r.w, r.d) * 0.3); guard(r.x, r.z, Math.min(r.w, r.d) * 0.36, RC);
      if (V === 'caverns') {
        const rr = r.w / 2, ph = R(0, 9);
        for (let z = Math.floor(r.z - rr * 1.5); z <= r.z + rr * 1.5; z++) for (let x = Math.floor(r.x - rr * 1.5); x <= r.x + rr * 1.5; x++) {
          const dx = x + 0.5 - r.x, dz = (z + 0.5 - r.z) * r.w / r.d, a = Math.atan2(dz, dx), lim = rr * (0.95 + 0.14 * Math.sin(a * 3 + ph) + 0.09 * Math.sin(a * 5 + ph * 2)) + (nz(x * 0.15, z * 0.15) - 0.5) * 8;
          if (Math.hypot(dx, dz) < lim) set(x, z, r.h + (nz2(x * 0.08, z * 0.08) - 0.5) * 3.4); }
        for (let k = 0; k < Ri(2, 3); k++) { const a = R(0, 6.3), lr = rr * R(0.35, 0.55), lx = r.x + Math.cos(a) * rr * 0.85, lz = r.z + Math.sin(a) * rr * 0.85 * r.d / r.w, lh = r.h + R(-1.2, 1.4);
          eachIn(lx, lz, lr * 1.4, (x, z) => { if (Math.hypot(x + 0.5 - lx, z + 0.5 - lz) < lr + (nz(x * 0.2 + 9, z * 0.2) - 0.5) * 6 && !F[I(x, z)]) set(x, z, lh); }); }
      } else {
        for (let z = Math.floor(r.z - r.d / 2); z <= r.z + r.d / 2; z++) for (let x = Math.floor(r.x - r.w / 2); x <= r.x + r.w / 2; x++) set(x, z, r.h);
      }
    }
    // ---- passages: tubes whose width breathes; each keeps its centre line (gates, plates and timber frames go on it)
    const links = [];
    const tube = (pts0, w0, w1, wob, tag, a, b) => {
      const pts = [];
      for (let s = 0; s < pts0.length - 1; s++) { const p = pts0[s], q = pts0[s + 1], L = Math.hypot(q.x - p.x, q.z - p.z), mx = (p.x + q.x) / 2 + R(-1, 1) * wob * L * 0.25, mz = (p.z + q.z) / 2 + R(-1, 1) * wob * L * 0.25;
        for (let t = 0; t <= 1; t += 0.35 / Math.max(1, L)) { const u = 1 - t, x = u * u * p.x + 2 * u * t * mx + t * t * q.x, z = u * u * p.z + 2 * u * t * mz + t * t * q.z;
          const st = t < 0.2 ? 0 : t > 0.8 ? 1 : (t - 0.2) / 0.6, hh = GW.lerp(p.h, q.h, st * st * (3 - 2 * st));
          const w = GW.lerp(w0, w1, 0.5 + 0.5 * Math.sin(t * 9 + p.x)) + (nz(x * 0.2, z * 0.2) - 0.5) * 2.4 * wob;
          disc(x, z, Math.max(1.7, w / 2), hh); guard(x, z, 1.8); pts.push({ x, z, h: hh, w }); } }
      const L = { a, b, pts, tag }; links.push(L); return L;
    };
    const W0 = V === 'caverns' ? [8, 14, 1] : V === 'halls' ? [8, 12, 0.2] : [6, 8, 0.08];
    const join = (a, b, tag) => V === 'halls' ? tube([a, { x: b.x, z: a.z, h: (a.h + b.h) / 2 }, b], W0[0], W0[1], W0[2], tag, a, b) : tube([a, b], W0[0], W0[1], W0[2], tag, a, b);
    for (let k = 1; k < main.length; k++) join(main[k - 1], main[k], 'main');
    for (const r of rooms) if (r.host) join(r.host, r, r.type);
    // ---- the shortcut lane: out of the reward chamber, round the outside, back to the entry
    let lane = null;
    if (!noShort) {
      let zmin = N, zmax = 0; for (const r of rooms) { zmin = Math.min(zmin, r.z - r.d / 2); zmax = Math.max(zmax, r.z + r.d / 2); }
      const lz = zmax + 14 < N - 10 ? zmax + 14 : zmin - 14 > 10 ? zmin - 14 : null;
      if (lz !== null) { const lh = (reward.h + entry.h) / 2;
        lane = tube([reward, { x: reward.x, z: lz, h: reward.h }, { x: entry.x, z: lz, h: lh }, entry], 6, 8, V === 'caverns' ? 0.6 : 0.15, 'short', reward, entry); }
    }
    // ---- erosion: no edge stays straight
    const edges = () => { const eF = [], eW = []; for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { let n = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) n += F[I(x + dx, z + dz)]; if (F[I(x, z)] && n < 4) eF.push([x, z]); else if (!F[I(x, z)] && n > 0) eW.push([x, z]); } return [eF, eW]; };
    { const [eF, eW] = edges(), nearH = (x, z) => { for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (F[I(x + dx, z + dz)]) return H[I(x + dx, z + dz)]; return 0; };
      const bite = V === 'halls' ? [0.6, 0.6, 3.4] : V === 'caverns' ? [0.64, 0.45, 2.6] : [0.62, 0.5, 2.0];
      for (const [x, z] of eW) if (nz(x * 0.31, z * 0.31) > bite[0] && rnd() < bite[1]) disc(x + 0.5, z + 0.5, R(1.2, bite[2]), nearH(x, z));
      for (const [x, z] of eF) if (nz2(x * 0.27, z * 0.27) > (V === 'abyss' ? 0.58 : 0.62) && rnd() < 0.5) { fill(x + 0.5, z + 0.5, R(1.0, V === 'abyss' ? 2.6 : 2.4)); if (V === 'halls' && rnd() < 0.7) props.push({ t: 'rubble', x: x + 0.5, z: z + 0.5, s: R(0.5, 1.1) }); }
      if (V !== 'caverns') for (const r of rooms) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (rnd() < 0.75) { const x = r.x + sx * r.w / 2, z = r.z + sz * r.d / 2; if (rnd() < 0.55) fill(x, z, R(2, 5)); else disc(x, z, R(1.5, 3.2), r.h); } }
    // cellular smoothing
    for (let p = 0; p < (V === 'caverns' ? 3 : 1); p++) { const F2 = F.slice(); for (let z = 2; z < N - 2; z++) for (let x = 2; x < N - 2; x++) { let n = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) n += F[I(x + dx, z + dz)];
      if (n >= 6 && !F[I(x, z)]) { F2[I(x, z)] = 1; let s = 0, c = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (F[I(x + dx, z + dz)]) { s += H[I(x + dx, z + dz)]; c++; } H[I(x, z)] = s / c; } else if (n <= 3 && !PR[I(x, z)]) F2[I(x, z)] = 0; }
      F.set(F2); }
    // ---- depth inside the chambers: sunken pits, raised galleries
    for (const r of rooms) {
      if (r.type === 'entry' || r.type === 'reward') continue;
      if (V === 'halls' && r.w > 19 && rnd() < 0.55) { const pw = r.w * R(0.35, 0.5), pd = r.d * R(0.3, 0.45), dep = R(1.0, 1.6);
        for (let z = Math.floor(r.z - pd / 2); z <= r.z + pd / 2; z++) for (let x = Math.floor(r.x - pw / 2); x <= r.x + pw / 2; x++) if (isF(x, z)) H[I(x, z)] = r.h - dep; r.pit = { w: pw, d: pd, dep }; }
      else if (V === 'halls' && rnd() < 0.45) { const sd = rnd() < 0.5 ? -1 : 1, z0 = r.z + sd * r.d / 2, band = R(3.5, 5);
        for (let z = Math.floor(Math.min(z0, z0 - sd * band)); z <= Math.max(z0, z0 - sd * band); z++) for (let x = Math.floor(r.x - r.w / 2); x <= r.x + r.w / 2; x++) if (isF(x, z) && !RC[I(x, z)]) H[I(x, z)] = r.h + 1.2; r.gallery = sd; }
      else if (V === 'caverns' && rnd() < 0.5) { const a = R(0, 6.3), lx = r.x + Math.cos(a) * r.w * 0.25, lz = r.z + Math.sin(a) * r.d * 0.25; eachIn(lx, lz, R(3, 5), (x, z) => { if (isF(x, z)) H[I(x, z)] += R(1.0, 1.6) * 0.2 + 1.2; }); }
    }
    // the reward chamber: the far end raised into a dais
    { const pv = main[main.length - 2], dx = reward.x - pv.x, dz = reward.z - pv.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, h2 = reward.h + 1.3;
      for (let z = Math.floor(reward.z - reward.d); z <= reward.z + reward.d; z++) for (let x = Math.floor(reward.x - reward.w); x <= reward.x + reward.w; x++) if (isF(x, z) && Math.abs(x - reward.x) < reward.w / 2 + 3 && Math.abs(z - reward.z) < reward.d / 2 + 3 && ((x - reward.x) * ux + (z - reward.z) * uz) > Math.min(reward.w, reward.d) * 0.12) H[I(x, z)] = h2;
      reward.h2 = h2; reward.dais = [reward.x + ux * Math.min(reward.w, reward.d) * 0.3, reward.z + uz * Math.min(reward.w, reward.d) * 0.3]; reward.ux = ux; reward.uz = uz; }
    // ---- barriers: pinch the passage to a throat and mark the cells across it (gate bars, or a cracked wall)
    const barrier = (L, t, id, kindB) => {
      if (!L || L.pts.length < 12) return null;
      const k = GW.clamp(Math.floor(L.pts.length * t), 4, L.pts.length - 5), c = L.pts[k], p0 = L.pts[k - 4], p1 = L.pts[k + 4];
      let dx = p1.x - p0.x, dz = p1.z - p0.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const nx = -dz, nzz = dx, half = 2.6;
      eachIn(c.x, c.z, 18, (x, z) => { const px = x + 0.5 - c.x, pz = z + 0.5 - c.z, al = px * dx + pz * dz, ac = px * nx + pz * nzz;
        if (Math.abs(al) < 2.4 && Math.abs(ac) > half && !RC[I(x, z)]) F[I(x, z)] = 0;
        else if (Math.abs(al) < 0.75 && Math.abs(ac) <= half) { set(x, z, c.h); BL[I(x, z)] = id; } });
      const b = { id, kind: kindB, x: c.x, z: c.z, h: c.h, dx, dz, w: half * 2, k, L }; barriers.push(b); return b;
    };
    const gL = links.find(L => L.tag === 'main' && L.b === main[gateAt]);
    const gate = barrier(gL, 0.5, 1, 'gate');
    const sgate = lane ? barrier(lane, 0.86, 2, 'gate') : null;
    if (sgate) { const lp = lane.pts[Math.max(0, sgate.k - 18)]; sgate.lane = [lp.x, lp.z]; sgate.fromFar = true; }
    const crack = vault ? barrier(links.find(L => L.b === vault), 0.55, 3, 'crack') : null;
    // keep only what joins the entry
    { const seen = new Uint8Array(N * N), st = [[Math.floor(entry.x), Math.floor(entry.z)]]; seen[I(st[0][0], st[0][1])] = 1;
      while (st.length) { const [x, z] = st.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = z + dz; if (isF(a, b) && !seen[I(a, b)]) { seen[I(a, b)] = 1; st.push([a, b]); } } }
      for (let i = 0; i < N * N; i++) if (F[i] && !seen[i]) F[i] = 0; }
    // smooth heights into ramps (barrier cells hold their level)
    for (let p = 0; p < 3; p++) { const H2 = H.slice(); for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { if (!F[I(x, z)] || BL[I(x, z)]) continue; let s = 0, c = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (F[I(x + dx, z + dz)]) { s += H[I(x + dx, z + dz)]; c++; } H2[I(x, z)] = s / c; } H.set(H2); }
    // ---- water
    if (name === 'flooded') {
      if (V === 'halls') for (const r of main) { if (r.type === 'entry' || r.type === 'reward') continue; const along = r.w >= r.d, len = (along ? r.w : r.d) * 0.8;
        for (let s = -len / 2; s <= len / 2; s += 1) { if (Math.abs(((s + len / 2) % 7) - 3.5) < 1) continue;   // a bridge every 7 m
          for (let o = -1.5; o <= 1.5; o += 1) { const x = Math.floor(along ? r.x + s : r.x + o), z = Math.floor(along ? r.z + o : r.z + s); if (isF(x, z) && !BL[I(x, z)]) { WA[I(x, z)] = H[I(x, z)] - 0.45; H[I(x, z)] -= 1.0; } } }
        for (let s = -len / 2 + 2; s < len / 2; s += 5) for (const o of [-3.5, 3.5]) props.push({ t: 'pillar', x: along ? r.x + s : r.x + o, z: along ? r.z + o : r.z + s, big: true }); }
      else for (const r of rooms) if (r.type !== 'entry' && rnd() < 0.75) { const px = r.x + R(-3, 3), pz = r.z + R(-3, 3), pr = R(4, 7); eachIn(px, pz, pr * 1.3, (x, z) => { if (isF(x, z) && !BL[I(x, z)] && Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr * (0.75 + 0.5 * nz(x * 0.3, z * 0.3))) { WA[I(x, z)] = H[I(x, z)] - 0.2; H[I(x, z)] -= 0.55; } }); }
    }
    if (V === 'caverns' && name !== 'flooded') for (const r of rooms) if (r.w > 20 && rnd() < 0.5) { const px = r.x + R(-3, 3), pz = r.z + R(-3, 3), pr = R(2.5, 4.5); eachIn(px, pz, pr * 1.3, (x, z) => { if (isF(x, z) && !BL[I(x, z)] && Math.hypot(x + 0.5 - px, z + 0.5 - pz) < pr * (0.8 + 0.4 * nz(x * 0.4, z * 0.4))) WA[I(x, z)] = H[I(x, z)] + 0.12; }); }
    // ---- dressing and inhabitants
    const inR = (x, z) => isF(Math.floor(x), Math.floor(z)) && !BL[I(Math.floor(x), Math.floor(z))];
    const spot = (r, f) => { for (let t = 0; t < 12; t++) { const x = r.x + R(-r.w * f, r.w * f), z = r.z + R(-r.d * f, r.d * f); if (inR(x, z) && isNaN(WA[I(Math.floor(x), Math.floor(z))])) return [x, z]; } return null; };
    for (const r of rooms) {
      if (V === 'halls') {
        if (r.w > 18 && r.type !== 'vault' && (name === 'pillared' || name === 'chapel' || rnd() < 0.6)) for (let k = -1; k <= 1; k += 2) for (let x = r.x - r.w / 2 + 4; x < r.x + r.w / 2 - 3; x += 5.5) { const z = r.z + k * r.d * 0.3; if (inR(x, z)) props.push({ t: rnd() < 0.2 ? 'brokenpillar' : 'pillar', x, z }); }
        if (name === 'chapel' && r.type === 'main' && !r.pit) { for (let x = r.x - r.w * 0.3; x < r.x + r.w * 0.25; x += 2.2) for (const o of [-2.4, 2.4]) if (rnd() < 0.8 && inR(x, r.z + o)) props.push({ t: 'pew', x, z: r.z + o, ry: (rnd() - 0.5) * 0.3 }); if (inR(r.x + r.w * 0.36, r.z)) props.push({ t: 'altar', x: r.x + r.w * 0.36, z: r.z }); }
        if (name === 'crypt' || r.type === 'side' || r.quiet) for (let k = 0; k < (r.quiet ? 6 : 3); k++) { const p = spot(r, 0.32); if (p) { props.push({ t: 'sarco', x: p[0], z: p[1], ry: rnd() < 0.5 ? 0 : Math.PI / 2 }); if (name === 'crypt' && !r.quiet && rnd() < 0.4) spawns.push({ x: p[0] + 1.4, z: p[1], room: r.i, dormant: true }); } }
        if (r.type !== 'entry') props.push({ t: 'statue', x: r.x, z: r.z - r.d / 2 + 2.2 });
        if (r.quiet) for (let k = 0; k < 8; k++) { const p = spot(r, 0.4); if (p) props.push({ t: 'bonepile', x: p[0], z: p[1] }); }
      } else if (V === 'caverns') {
        for (let k = 0; k < Ri(4, 8); k++) { const p = spot(r, 0.42); if (p) for (let q = 0; q < Ri(1, 3); q++) props.push({ t: 'stalag', x: p[0] + R(-1.2, 1.2), z: p[1] + R(-1.2, 1.2), s: R(0.5, 1.3) }); }
        for (let k = 0; k < (r.quiet ? 8 : 3); k++) { const p = spot(r, 0.38); if (p) props.push({ t: rnd() < 0.55 ? 'mushroom' : 'roots', x: p[0], z: p[1] }); }
        if (name === 'mine') { if (r.type === 'main' && rnd() < 0.7) { const p = spot(r, 0.3); if (p) props.push({ t: 'cart', x: p[0], z: p[1], ry: rnd() * 3 }); } for (let k = 0; k < Ri(1, 2); k++) { const p = spot(r, 0.45); if (p) props.push({ t: 'vein', x: p[0], z: p[1] }); } }
      } else {
        for (let k = 0; k < 4; k++) { const x = r.x + R(-r.w * 0.42, r.w * 0.42), z = r.z + (rnd() < 0.5 ? -1 : 1) * r.d * 0.44; if (inR(x, z)) props.push({ t: 'wallfrag', x, z, len: R(2, 5) }); }
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = r.x + sx * r.w * 0.36, z = r.z + sz * r.d * 0.36; if (inR(x, z)) props.push({ t: rnd() < 0.5 ? 'brokenpillar' : 'pillar', x, z }); }
        if (r.type !== 'entry') props.push({ t: 'statue', x: r.x, z: r.z - r.d * 0.25 });
      }
      for (let k = 0; k < 4; k++) { const p = spot(r, 0.42); if (p) props.push({ t: 'bones', x: p[0], z: p[1] }); }
      for (let k = 0; k < (r.type === 'vault' ? 4 : 2); k++) { const p = spot(r, 0.42); if (p) urns.push({ x: p[0], z: p[1], room: r.i }); }
      if (r.type !== 'vault') { const p = spot(r, 0.15); if (p) props.push({ t: 'brazier', x: p[0], z: p[1] }); }
      if (r.quiet && rnd() < 0.6) { const p = spot(r, 0.1); if (p) shrines.push({ x: p[0], z: p[1] }); }
      // who lives here
      if (r.type === 'main' && !r.quiet) {
        const champ = rnd() < 0.45, n = champ ? Ri(2, 3) : Ri(2, 4), c = spot(r, 0.25) || [r.x, r.z];
        if (champ) spawns.push({ x: c[0], z: c[1], room: r.i, champ: true });
        for (let k = 0; k < n; k++) { const p = champ ? [c[0] + R(-3, 3), c[1] + R(-3, 3)] : spot(r, 0.35); if (p && inR(p[0], p[1])) spawns.push({ x: p[0], z: p[1], room: r.i }); }
      }
      if (r.type === 'side') { const p = spot(r, 0.2); if (p) spawns.push({ x: p[0], z: p[1], room: r.i }); if (!r.lever) { const q = spot(r, 0.2); if (q) chests.push({ x: q[0], z: q[1], elite: false }); } }
      if (r.type === 'vault') chests.push({ x: r.x, z: r.z, elite: false, vault: true });
    }
    // the reward chamber's keeper, hoard and fires
    { const [dx, dz] = reward.dais; chests.push({ x: dx, z: dz, elite: true }); spawns.push({ x: dx - reward.ux * 5, z: dz - reward.uz * 5, room: reward.i, boss: true });
      for (const s of [-1, 1]) props.push({ t: 'brazier', x: dx - reward.uz * 3.5 * s, z: dz + reward.ux * 3.5 * s }); }
    if (leverRoom && gate) levers.push({ x: leverRoom.x, z: leverRoom.z, gate: 'mid' });
    else if (gate) { const r = main[gateAt - 1]; levers.push({ x: r.x - r.w * 0.3, z: r.z, gate: 'mid' }); }
    // plates on the open passages
    for (const L of links) if (L.tag === 'main' && L !== gL && L.pts.length > 40 && rnd() < 0.65) { const p = L.pts[Math.floor(L.pts.length * R(0.35, 0.65))]; if (inR(p.x, p.z)) plates.push({ x: p.x, z: p.z }); }
    // drop props, urns and plates that landed off the floor
    const ok = o => inR(o.x, o.z);
    return { V, F, H, WA, BL, rooms, links, props: props.filter(o => o.t === 'rubble' || o.t === 'wallfrag' ? true : ok(o)), spawns: spawns.filter(ok), chests: chests.filter(ok), plates: plates.filter(ok), barriers, levers: levers.filter(ok), urns: urns.filter(ok), shrines: shrines.filter(ok), main, reward, entry, gateAt, lane, gate, sgate, crack, vault, leverRoom, name };
  }

  // ---------------------------------------------------------------- is the route sound?
  // With every barrier shut the reward must be out of reach while the lever is not; with the gate open, the reward must be reachable.
  function sound(pl) {
    if (!pl.gate || !pl.levers.length) return false;
    const { F, BL } = pl, flood = open => { const seen = new Uint8Array(N * N), e = pl.entry, q = [[Math.floor(e.x), Math.floor(e.z)]]; seen[I(q[0][0], q[0][1])] = 1;
      while (q.length) { const [x, z] = q.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = z + dz, k = I(a, b); if (a < 0 || b < 0 || a >= N || b >= N || seen[k] || !F[k] || (BL[k] && BL[k] !== open)) continue; seen[k] = 1; q.push([a, b]); } }
      return seen; };
    const rw = pl.reward, lv = pl.levers[0], at = (x, z) => I(Math.floor(x), Math.floor(z));
    const shut = flood(0); if (shut[at(rw.x, rw.z)] || !shut[at(lv.x, lv.z)]) return false;
    if (pl.vault && shut[at(pl.vault.x, pl.vault.z)] && pl.crack) return false;
    const open = flood(1); return !!open[at(rw.x, rw.z)];
  }

  // ---------------------------------------------------------------- build the meshes
  D.build = function (scene, seed, kind, slot, layoutName) {
    const W = GW.World, st = STYLE[kind] || STYLE.tomb, r0n = GW.rand(seed);
    const name = layoutName || st.layouts[Math.floor(r0n() * st.layouts.length)];
    let pl = null;
    for (let t = 0; t < 14; t++) { pl = plan(seed + t * 7919, kind, name, t >= 10); if (sound(pl)) break; }
    const { F, H, WA, BL, V } = pl, rnd = GW.rand(seed + 5);
    const ox = X0 + slot * 400, oz = 0, isF = (x, z) => x >= 0 && z >= 0 && x < N && z < N && F[I(x, z)] > 0;
    const lv = { kind, name, look: V, title: D.LAYOUTS[name], rooms: pl.rooms.map(r => Object.assign(r, { cx: r.x, cz: r.z })), meshes: [], cols: [], lights: [], flames: [], inter: [], floor: F, N, ox, oz, gates: [], cracks: [], urns: [],
      plates: pl.plates.map(p => ({ x: ox + p.x, z: oz + p.z, y: 0 })), seen: new Uint8Array((N / 2) * (N / 2)) };
    lv.at = (x, z) => [ox + x, oz + z];
    const add = m => { scene.add(m); lv.meshes.push(m); return m; };
    // heights: walls take the nearest floor's height so edges don't dip
    const Hf = new Float32Array(N * N);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { if (isF(x, z)) { Hf[I(x, z)] = H[I(x, z)]; continue; } let s = 0, n = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (isF(x + dx, z + dz)) { s += H[I(x + dx, z + dz)]; n++; } Hf[I(x, z)] = n ? s / n : 0; }
    const hT = (x, z) => Hf[I(GW.clamp(x, 0, N - 1), GW.clamp(z, 0, N - 1))];
    lv.heightAt = (x, z) => { const fx = x - ox - 0.5, fz = z - oz - 0.5, i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j; return GW.lerp(GW.lerp(hT(i, j), hT(i + 1, j), tx), GW.lerp(hT(i, j + 1), hT(i + 1, j + 1), tx), tz); };
    lv.inWater = (x, z) => { const i = Math.floor(x - ox), j = Math.floor(z - oz); return i >= 0 && j >= 0 && i < N && j < N && !isNaN(WA[I(i, j)]); };
    lv.plates.forEach(p => { p.y = lv.heightAt(p.x, p.z); });
    // ---- floor (shared corner heights so ramps are smooth)
    { const Pp = [], U = [], idx = [], ch = (cx, cz) => { let s = 0, n = 0; for (const [dx, dz] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (isF(cx + dx, cz + dz)) { s += H[I(cx + dx, cz + dz)]; n++; } return n ? s / n : 0; };
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { if (!isF(x, z)) continue; const b = Pp.length / 3; for (const [cx, cz] of [[x, z], [x + 1, z], [x, z + 1], [x + 1, z + 1]]) { Pp.push(ox + cx, ch(cx, cz), oz + cz); U.push(cx * 0.55, cz * 0.55); } idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pp, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeVertexNormals();
      { const na = g.attributes.normal.array; for (let i = 1; i < na.length; i += 3) if (na[i] < 0) { na[i - 1] *= -1; na[i] *= -1; na[i + 1] *= -1; } }
      add(new THREE.Mesh(g, GW.mat(Object.assign({ side: THREE.DoubleSide }, st.floor)))); }
    // ---- instancing helper
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
    const inst = (geo, mat, list) => { if (!list.length) return null; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((o, i) => { e3.set(o.rx || 0, o.ry || 0, o.rz || 0); q4.setFromEuler(e3); m4.compose(v3.set(o.x, o.y, o.z), q4, s3.set(o.sx, o.sy, o.sz)); im.setMatrixAt(i, m4); im.setColorAt(i, col.setScalar(o.c || 1)); }); im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere(); add(im); return im; };
    const trim = GW.mat(st.trim), unitBox = new THREE.BoxGeometry(1, 1, 1);
    // ---- steps: where the floor climbs steeply, treads across the slope so it reads as a stair
    { const tr = [];
      for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { if (!isF(x, z) || !isNaN(WA[I(x, z)]) || (x + z) % 2) continue; if (!isF(x + 1, z) || !isF(x - 1, z) || !isF(x, z + 1) || !isF(x, z - 1)) continue;
        const gx = (H[I(x + 1, z)] - H[I(x - 1, z)]) / 2, gz = (H[I(x, z + 1)] - H[I(x, z - 1)]) / 2, g = Math.hypot(gx, gz); if (g < 0.22) continue;
        tr.push({ x: ox + x + 0.5, y: H[I(x, z)] + 0.03, z: oz + z + 0.5, sx: 1.5, sy: 0.09, sz: 0.22, ry: Math.atan2(gx, gz) + Math.PI / 2, c: 1.15 }); }
      inst(unitBox, trim, tr); }
    // ---- water
    { const Pp = [], idx = []; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const y = WA[I(x, z)]; if (isNaN(y) || !isF(x, z)) continue; const b = Pp.length / 3; Pp.push(ox + x, y, oz + z, ox + x + 1, y, oz + z, ox + x, y, oz + z + 1, ox + x + 1, y, oz + z + 1); idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
      if (idx.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pp, 3)); g.setIndex(idx); g.computeVertexNormals(); add(new THREE.Mesh(g, GW.mat({ id: ID.WATER, color: 0x1e5a66, emissive: 0x08262c, side: THREE.DoubleSide }))); } }
    // ---- borders
    const nearLo = (x, z, r) => { let lo = 99, any = false; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (isF(x + dx, z + dz)) { any = true; lo = Math.min(lo, H[I(x + dx, z + dz)]); } return any ? lo : null; };
    const wallMat = GW.mat(Object.assign({ side: THREE.DoubleSide }, st.wall));
    if (V !== 'abyss') {
      // distance (in cells) from every solid cell to the floor, and the floor height it leans on: the walls are a thick mass
      // of uneven stone out to RIM cells, not a thin line round a black void
      const RIM = 9, DIST = new Uint8Array(N * N).fill(255), LO = new Float32Array(N * N), q = [];
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (F[I(x, z)]) { DIST[I(x, z)] = 0; LO[I(x, z)] = H[I(x, z)]; q.push(I(x, z)); }
      for (let qi = 0; qi < q.length; qi++) { const k = q[qi], x = k % N, z = (k / N) | 0, d = DIST[k]; if (d >= RIM) continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const a2 = x + dx, b2 = z + dz; if (a2 < 0 || b2 < 0 || a2 >= N || b2 >= N) continue; const k2 = I(a2, b2); if (DIST[k2] <= d + 1) continue; DIST[k2] = d + 1; LO[k2] = Math.min(LO[k], d === 0 ? H[k] : LO[k]); q.push(k2); } }
      // camera side: how far south of the floor a cell lies (walls there stay low so they never hide the hero)
      const southOf = (x, z) => { for (let d = 1; d <= 7; d++) for (const dx of [-1, 0, 1]) if (isF(x + dx, z - d)) return d; return 0; };
      const blocks = [];
      for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { const k = I(x, z), ring = DIST[k]; if (ring === 0 || ring > RIM) continue;
        if (ring >= 3 && (x + z) % 2) continue;   // the outer mass in bigger, sparser stones
        const lo2 = LO[k], wx = ox + x + 0.5, wz = oz + z + 0.5, so = isF(x, z + 1) ? 0 : southOf(x, z), cut = so > 0 && so <= Math.max(2, ring + 1);
        const nzv = (Math.sin(x * 0.37 + z * 0.21) + Math.sin(x * 0.13 - z * 0.29)) * 0.5;
        if (V === 'halls') { const broken = ring === 1 && rnd() < 0.14, big = ring >= 3 ? 1.6 + rnd() * 0.6 : 1;
          const hh = cut ? 0.4 + rnd() * 0.8 + Math.min(ring, 4) * 0.12 : broken ? 0.8 + rnd() * 1.6 : ring <= 2 ? 3.6 + rnd() * 2.0 + (ring === 2 ? 1 : 0) : 3.2 + nzv * 1.6 + rnd() * 2.2;
          blocks.push({ x: wx + (rnd() - 0.5) * 0.45, y: lo2 - 1.5 + (hh + 1.5) / 2, z: wz + (rnd() - 0.5) * 0.45, sx: (1.05 + rnd() * 0.35) * big, sy: hh + 1.5, sz: (1.05 + rnd() * 0.35) * big, ry: (rnd() - 0.5) * 0.3, c: ring <= 2 ? 0.6 + rnd() * 0.5 : 0.5 + rnd() * 0.45 }); }
        else { const s = (ring >= 3 ? 1.7 : 1.1) + rnd() * 1.1, sy = cut ? s * (0.45 + rnd() * 0.35) : s * (1.3 + rnd() * 1.6 + nzv * 0.4); blocks.push({ x: wx + (rnd() - 0.5) * 0.6, y: cut ? lo2 - 0.2 : lo2 + s * (0.5 + rnd()), z: wz + (rnd() - 0.5) * 0.6, sx: s, sy, sz: s, rx: rnd() * 3, ry: rnd() * 3, rz: rnd() * 3, c: ring <= 2 ? 0.7 + rnd() * 0.45 : 0.55 + rnd() * 0.4 }); }
        if (ring === 1) lv.cols.push(W.addCollider(wx, wz, 0.75, 'dwall'));
      }
      const geo = V === 'halls' ? unitBox : (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, r2 = GW.rand(seed); for (let i = 0; i < p.count; i++) { const k = 0.78 + r2() * 0.4; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; })();
      const im = inst(geo, wallMat, blocks); if (im) W.occluders.push(im);
    } else {
      // the floor's rim breaks off into cliffs that fall into darkness; a lip of loose stones marks the drop
      const skirt = [], lip = [], deep = [];
      for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) {
        let n = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) n += F[I(x + dx, z + dz)];
        if (F[I(x, z)] && n < 4) { const h = H[I(x, z)], dep = 3 + rnd() * 9; skirt.push({ x: ox + x + 0.5 + (rnd() - 0.5) * 0.3, y: h - dep / 2 - 0.02, z: oz + z + 0.5 + (rnd() - 0.5) * 0.3, sx: 1.05, sy: dep, sz: 1.05, ry: (rnd() - 0.5) * 0.3, c: 0.6 + rnd() * 0.35 }); }
        else if (!F[I(x, z)] && n) { const lo = nearLo(x, z, 1); if (rnd() < 0.2) lip.push({ x: ox + x + 0.5, y: lo + 0.15, z: oz + z + 0.5, sx: 0.5 + rnd() * 0.5, sy: 0.3 + rnd() * 0.4, sz: 0.5 + rnd() * 0.5, ry: rnd() * 3, c: 0.8 }); lv.cols.push(W.addCollider(ox + x + 0.5, oz + z + 0.5, 0.6, 'dwall')); }
      }
      for (let k = 0; k < 60; k++) { const x = 10 + rnd() * (N - 20), z = 10 + rnd() * (N - 20); if (isF(Math.floor(x), Math.floor(z))) continue; const r = 1.5 + rnd() * 2.5; deep.push({ x: ox + x, y: -16 - rnd() * 14 + Math.min(0, pl.reward.h), z: oz + z, sx: r, sy: 18, sz: r, c: 0.35 + rnd() * 0.2 }); }
      inst(unitBox, wallMat, skirt); inst(unitBox, trim, lip); inst(new THREE.CylinderGeometry(1, 1.1, 1, 8), wallMat, deep);
    }
    // ---- props
    const wood = GW.mat({ id: ID.PLANKS, tex: 2, color: 0x5a4030, fill: 0.06 }), bone = GW.mat({ id: ID.BONE, color: 0xd8d0b8 }), iron = GW.mat({ id: ID.METAL, color: 0x4a4e58, rim: 0.4 }), clay = GW.mat({ id: ID.MASONRY, tex: 8, color: 0x8a6a4e, fill: 0.05 }), cloth = GW.mat({ id: ID.CLOTH, color: 0x6a2228, side: THREE.DoubleSide });
    const fireM = GW.mat({ id: ID.FIRE, color: 0, emissive: 0xffa040, unlit: true }), shroom = GW.mat({ id: ID.RUNE, color: 0, emissive: 0x58c8a8, unlit: true }), root = GW.mat({ id: ID.WOOD, color: 0x3e3226 });
    const flame = (x, y, z, s, light) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16 * s, 0.55 * s, 5), fireM); f.position.set(x, y, z); add(f); const fe = { m: f, s: rnd() * 10, base: 1 }; W.flames.push(fe); lv.flames.push(fe); if (light !== false) lv.lights.push(W.lights.add(x, y + 0.4, z, new THREE.Color(1.0, 0.55, 0.22), 13, 0.8)); };
    const kit = (n, x, y, z, s, ry, tint) => { const g = W.kitGroup(n, s, tint); g.position.set(x, y, z); g.rotation.y = ry || 0; add(g); return g; };
    const box = (w, h, d, mat, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry || 0; add(m); return m; };
    for (const p of pl.props) {
      const x = ox + p.x, z = oz + p.z, y = lv.heightAt(x, z);
      if (p.t === 'pillar') { const r = p.big ? 0.8 : 0.6, c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, 7, 10), trim); c.position.set(x, y + 2.5, z); add(c); box(r * 2.7, 0.4, r * 2.7, trim, x, y + 0.2, z); lv.cols.push(W.addCollider(x, z, r + 0.2, 'dwall')); }
      else if (p.t === 'brokenpillar') { const hh = 1 + rnd() * 2, c = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.66, hh, 10), trim); c.position.set(x, y + hh / 2, z); c.rotation.z = (rnd() - 0.5) * 0.2; add(c); box(1.6, 0.4, 1.6, trim, x, y + 0.2, z); const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 2.6, 10), trim); dr.rotation.z = Math.PI / 2; dr.rotation.y = rnd() * 6; dr.position.set(x + 1.6, y + 0.55, z + 0.8); add(dr); lv.cols.push(W.addCollider(x, z, 0.8, 'dwall')); }
      else if (p.t === 'sarco') { kit('kit_crypt', x, y, z, 0.55, p.ry, new THREE.Color(0.7, 0.7, 0.75)); lv.cols.push(W.addCollider(x, z, 0.9, 'dwall')); }
      else if (p.t === 'statue') { box(1.6, 1.0, 1.6, trim, x, y + 0.5, z); kit('kit_grave_obelisk', x, y + 1.0, z, 1.1, 0, new THREE.Color(0.8, 0.8, 0.85)); lv.cols.push(W.addCollider(x, z, 1.0, 'dwall')); }
      else if (p.t === 'rubble') { if (!isF(Math.floor(p.x), Math.floor(p.z))) continue; for (let k = 0; k < 3; k++) kit('kit_rock_a', x + (rnd() - 0.5) * 1.4, y - 0.1, z + (rnd() - 0.5) * 1.4, p.s * (0.4 + rnd() * 0.5), rnd() * 6, new THREE.Color(0.7, 0.7, 0.74)); }
      else if (p.t === 'stalag') { const c = new THREE.Mesh(new THREE.ConeGeometry(0.45 * p.s, 2.6 * p.s, 6), trim); c.position.set(x, y + 1.2 * p.s, z); c.rotation.y = rnd() * 6; add(c); lv.cols.push(W.addCollider(x, z, 0.4 * p.s + 0.2, 'dwall')); }
      else if (p.t === 'mushroom') { for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.12 + rnd() * 0.12, 6, 4, 0, 6.3, 0, 1.6), shroom); m.position.set(x + (rnd() - 0.5), y + 0.12, z + (rnd() - 0.5)); add(m); } lv.lights.push(W.lights.add(x, y + 0.6, z, new THREE.Color(0.25, 0.7, 0.6), 6, 0.2)); }
      else if (p.t === 'roots') { for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 2.4, 4), root); m.position.set(x + (rnd() - 0.5) * 1.5, y + 0.2, z + (rnd() - 0.5) * 1.5); m.rotation.set(Math.PI / 2 - 0.15, rnd() * 6, 0); add(m); } }
      else if (p.t === 'bones') { for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.5 + rnd() * 0.3), bone); m.position.set(x + (rnd() - 0.5) * 0.9, y + 0.04, z + (rnd() - 0.5) * 0.9); m.rotation.y = rnd() * 3; add(m); } const sk = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), bone); sk.position.set(x, y + 0.12, z); add(sk); }
      else if (p.t === 'bonepile') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.9, 7, 5, 0, 6.3, 0, 1.4), bone); m.scale.set(1, 0.5, 1); m.position.set(x, y, z); add(m); for (let k = 0; k < 4; k++) { const sk = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), bone); sk.position.set(x + (rnd() - 0.5) * 1.2, y + 0.35 + rnd() * 0.15, z + (rnd() - 0.5) * 1.2); add(sk); } lv.cols.push(W.addCollider(x, z, 0.8, 'dwall')); }
      else if (p.t === 'brazier') { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 0.9, 8), iron); b.position.set(x, y + 0.45, z); add(b); flame(x, y + 1.15, z, 1.3); lv.cols.push(W.addCollider(x, z, 0.55, 'dwall')); }
      else if (p.t === 'wallfrag') { if (!isF(Math.floor(p.x), Math.floor(p.z))) continue; const n = Math.ceil(p.len); for (let k = 0; k < n; k++) { const hh = 0.6 + rnd() * 2.6, fx = x - n / 2 + k + 0.5; if (!isF(Math.floor(fx - ox), Math.floor(p.z))) continue; box(1, hh, 0.8, trim, fx, lv.heightAt(fx, z) + hh / 2, z, (rnd() - 0.5) * 0.1); lv.cols.push(W.addCollider(fx, z, 0.5, 'dwall')); } }
      else if (p.t === 'pew') { const m = box(0.5, 0.45, 3.0, wood, x, y + 0.22, z, p.ry); void m; lv.cols.push(W.addCollider(x, z - 0.9, 0.4, 'dwall'), W.addCollider(x, z + 0.9, 0.4, 'dwall')); }
      else if (p.t === 'altar') { box(1.4, 1.0, 3.2, trim, x, y + 0.5, z); flame(x, y + 1.25, z - 1.1, 0.5, false); flame(x, y + 1.25, z + 1.1, 0.5); lv.cols.push(W.addCollider(x, z, 1.2, 'dwall')); }
      else if (p.t === 'cart') { kit('kit_cart', x, y, z, 0.9, p.ry); lv.cols.push(W.addCollider(x, z, 1.1, 'dwall')); }
      else if (p.t === 'vein') { const g = new THREE.Group(), cm = GW.mat({ id: ID.RUNE, color: 0, emissive: 0xc89a60, unlit: true }); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), cm); m.position.set(x + (rnd() - 0.5) * 1.2, y + 0.4 + rnd() * 1.0, z + (rnd() - 0.5) * 1.2); g.add(m); } add(g); kit('kit_rock_c', x, y - 0.1, z, 0.7, rnd() * 6, new THREE.Color(0.6, 0.58, 0.55)); lv.cols.push(W.addCollider(x, z, 0.9, 'dwall')); }
    }
    // mine: timber frames along the tunnels
    if (name === 'mine') for (const L of pl.links) for (let k = 8; k < L.pts.length - 8; k += 22) { const p = L.pts[k], q = L.pts[k + 2], a = Math.atan2(q.x - p.x, q.z - p.z), x = ox + p.x, z = oz + p.z, y = lv.heightAt(x, z), hw = Math.min(2.6, p.w / 2);
      const bm = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 0.4, 0.3, 0.3), wood); bm.position.set(x, y + 2.8, z); bm.rotation.y = a; add(bm);
      for (const sd of [-1, 1]) { const po = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.28), wood); po.position.set(x + Math.cos(a) * hw * sd, y + 1.4, z - Math.sin(a) * hw * sd); add(po); } }
    // torches, banners and chains along the walls: walk the rim and drop one every so often
    { let acc = 0;
      for (let z = 2; z < N - 2; z++) for (let x = 2; x < N - 2; x++) { if (!isF(x, z) || BL[I(x, z)]) continue; let wx = 0, wz = 0, n = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!isF(x + dx, z + dz)) { wx += dx; wz += dz; n++; } if (n !== 1 || wz > 0) continue;   // not on the cut-down camera side
        if (((x * 7 + z * 13) % 97) / 97 > (V === 'abyss' ? 0.1 : 0.13)) continue; acc++;
        const px = ox + x + 0.5 + wx * 0.2, pz = oz + z + 0.5 + wz * 0.2, y = H[I(x, z)];
        if (V === 'halls' && acc % 3 === 0) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.2), cloth); b.position.set(px + wx * 0.45, y + 2.6, pz + wz * 0.45); b.rotation.y = Math.atan2(-wx, -wz); add(b); continue; }
        if (V === 'halls' && acc % 5 === 1) { for (let k = 0; k < 2; k++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 4), iron); c.position.set(px + wx * 0.4 + (k - 0.5) * 0.6 * Math.abs(wz), y + 2.6, pz + wz * 0.4 + (k - 0.5) * 0.6 * Math.abs(wx)); add(c); } continue; }
        if (acc % 2) continue;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 5), root); pole.position.set(px, y + 0.9, pz); add(pole); flame(px, y + 2.05, pz, 1);
      } }
    // ---- barriers: portcullises and the cracked wall
    for (const b of pl.barriers) {
      const x = ox + b.x, z = oz + b.z, nx = -b.dz, nz = b.dx, grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = Math.atan2(b.dx, b.dz);
      let lo = 99, hi = -99; for (let a = -b.w / 2; a <= b.w / 2; a += 0.25) if (isF(Math.floor(b.x + nx * a), Math.floor(b.z + nz * a))) { lo = Math.min(lo, a); hi = Math.max(hi, a); }
      if (lo > hi) { lo = -b.w / 2; hi = b.w / 2; }
      const cols = [];
      if (b.kind === 'gate') {
        for (let a = lo; a <= hi + 0.01; a += 0.5) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.4, 0.1), iron); bar.position.set(a, b.h + 1.7, 0); grp.add(bar); }
        for (const yy of [1.1, 2.6]) { const cr = new THREE.Mesh(new THREE.BoxGeometry(hi - lo + 0.3, 0.12, 0.12), iron); cr.position.set((lo + hi) / 2, b.h + yy, 0); grp.add(cr); }
        for (const s of [lo - 0.4, hi + 0.4]) { const po = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.2, 0.6), trim); po.position.set(s, b.h + 2.1, 0); grp.add(po); }
      } else {
        for (let a = lo; a <= hi + 0.01; a += 0.8) for (let yy = 0; yy < 3.6; yy += 0.75) { const st2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.7, 0.7), trim); st2.position.set(a + (rnd() - 0.5) * 0.1, b.h + yy + 0.35, (rnd() - 0.5) * 0.12); st2.rotation.y = (rnd() - 0.5) * 0.15; grp.add(st2); }
        const crackM = GW.mat({ id: ID.RUNE, color: 0, emissive: 0x2a2018, unlit: true }); for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.75), crackM); c.position.set((lo + hi) / 2 + (rnd() - 0.5) * 2, b.h + 0.8 + k * 0.6, 0); c.rotation.z = (rnd() - 0.5) * 1.2; grp.add(c); }
      }
      for (let a = lo; a <= hi + 0.01; a += 0.8) cols.push(W.addCollider(x + nx * a, z + nz * a, 0.55, b.kind === 'gate' ? 'dgate' : 'dwall'));
      add(grp); lv.cols.push(...cols);
      if (b.kind === 'gate') { const g = { id: b.id === 1 ? 'mid' : 'short', mesh: grp, cols, open: false, x, z, fromFar: !!b.fromFar, lane: b.lane ? [ox + b.lane[0], oz + b.lane[1]] : null };
        lv.gates.push(g); lv.inter.push({ type: 'dgate', gate: g, x, z, r: 3.0, label: g.fromFar ? 'A barred gate' : 'A portcullis bars the way' }); }
      else { const c = { mesh: grp, cols, broken: false, x, z }; lv.cracks.push(c); lv.inter.push({ type: 'dcrack', crack: c, x, z, r: 3.0, label: 'A cracked wall: break it' }); }
    }
    for (const lvr of pl.levers) {
      const x = ox + lvr.x, z = oz + lvr.z, y = lv.heightAt(x, z), base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), trim); base.position.set(x, y + 0.3, z); add(base);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 5), iron); arm.position.set(x, y + 0.85, z); arm.rotation.z = 0.6; add(arm);
      lv.inter.push({ type: 'dlever', gate: lvr.gate, arm, x, z, r: 2.0, label: 'Pull the lever' });
    }
    // urns to smash, a shrine to kneel at
    for (const u of pl.urns) { const x = ox + u.x, z = oz + u.z, y = lv.heightAt(x, z), g = new THREE.Group(); for (let k = 0; k < 2 + Math.floor(rnd() * 2); k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.6, 7), clay); m.position.set((rnd() - 0.5) * 0.9, y + 0.3, (rnd() - 0.5) * 0.9); g.add(m); } g.position.set(x, 0, z); add(g); const it = { type: 'durn', mesh: g, x, z, r: 1.5, label: 'Smash the urns' }; lv.urns.push(it); lv.inter.push(it); }
    for (const s of pl.shrines) { const x = ox + s.x, z = oz + s.z, y = lv.heightAt(x, z); box(1.2, 1.1, 1.2, trim, x, y + 0.55, z); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), GW.mat({ id: ID.RUNE, color: 0, emissive: 0xb050ff, unlit: true })); gem.position.set(x, y + 1.6, z); add(gem); W.flames.push({ m: gem, s: 2, base: 1 }); lv.lights.push(W.lights.add(x, y + 1.6, z, new THREE.Color(0.6, 0.3, 0.9), 8, 0.3)); lv.cols.push(W.addCollider(x, z, 0.8, 'dwall')); lv.inter.push({ type: 'dshrine', gem, x, z, r: 2.2, label: 'Kneel at the shrine' }); }
    // ---- the way out: pale steps against the entry chamber's back wall, daylight spilling on the floor
    const e = pl.entry; let ex = Math.floor(e.x); while (ex > 2 && isF(ex - 1, Math.floor(e.z))) ex--;
    { const paleStone = GW.mat({ id: ID.MASONRY, tex: 8, color: 0xb0bcc8, emissive: 0x18222c, fill: 0.08 }), ax = ox + ex, az = oz + Math.floor(e.z) + 0.5, y = H[I(ex, Math.floor(e.z))];
      for (let k = 0; k < 4; k++) box(0.5, 0.3 * (k + 1), 3.4, paleStone, ax + 1.6 - k * 0.5, y + 0.15 * (k + 1), az);
      for (const sd of [-1, 1]) box(0.7, 4.0, 0.7, trim, ax + 0.2, y + 2.0, az + sd * 2.1);
      box(0.9, 0.7, 5.0, trim, ax + 0.2, y + 4.2, az);
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.4), GW.mat({ id: ID.RUNE, color: 0, emissive: 0x3a5a78, unlit: true, side: THREE.DoubleSide })); sky.rotation.x = -Math.PI / 2; sky.position.set(ax + 3.7, y + 0.04, az); add(sky);
      lv.lights.push(W.lights.add(ax + 1.8, y + 2.4, az, new THREE.Color(0.55, 0.72, 0.95), 14, 1.0));
      lv.start = [ax + 3.7, az]; lv.startY = y; }
    const rw = pl.reward; lv.end = [ox + rw.dais[0], oz + rw.dais[1]]; lv.endY = lv.heightAt(lv.end[0], lv.end[1]);
    lv.spawns = pl.spawns.map(s => ({ x: ox + s.x, z: oz + s.z, room: s.room, dormant: !!s.dormant, boss: !!s.boss, champ: !!s.champ }));
    lv.chests = pl.chests.map(c => ({ x: ox + c.x, z: oz + c.z, elite: c.elite, vault: !!c.vault, y: lv.heightAt(ox + c.x, oz + c.z) }));
    lv.pl = pl;
    lv.inter.forEach(it => W.interact.push(it));
    D.cur = lv;
    return lv;
  };
  // open a gate: the bars slide up into the ceiling and stop blocking
  D.openGate = function (lv, id) { const g = lv.gates.find(q => q.id === id); if (!g || g.open) return false; g.open = true; g.cols.forEach(GW.World.removeCollider); g.raise = 0; return g; };
  D.breakCrack = function (lv, c) { if (c.broken) return false; c.broken = true; c.cols.forEach(GW.World.removeCollider); c.fall = 0; return true; };
  D.update = function (lv, dt) { if (!lv) return;
    for (const g of lv.gates) if (g.open && g.raise < 3.4) { g.raise = Math.min(3.4, g.raise + dt * 2.4); g.mesh.position.y = g.raise; }
    for (const c of lv.cracks) if (c.broken && c.fall < 1) { c.fall = Math.min(1, c.fall + dt * 1.5); c.mesh.children.forEach((m, k) => { m.position.y -= dt * (2 + (k % 5)) * (m.position.y > 0.2 ? 1 : 0); m.rotation.x += dt * ((k % 3) - 1); }); if (c.fall >= 1) c.mesh.visible = false; } };
  // explored cells for the map (2 m resolution)
  D.reveal = function (lv, x, z, r) { const S = N / 2, cx = (x - lv.ox) / 2, cz = (z - lv.oz) / 2, rr = r / 2; for (let j = Math.max(0, Math.floor(cz - rr)); j <= Math.min(S - 1, cz + rr); j++) for (let i = Math.max(0, Math.floor(cx - rr)); i <= Math.min(S - 1, cx + rr); i++) if ((i - cx) * (i - cx) + (j - cz) * (j - cz) < rr * rr) lv.seen[j * S + i] = 1; };
  D.cellFloor = (lv, i, j) => { const F = lv.floor; return F[I(i * 2, j * 2)] || F[I(i * 2 + 1, j * 2)] || F[I(i * 2, j * 2 + 1)] || F[I(i * 2 + 1, j * 2 + 1)]; };
  D.destroy = function (scene, lv) {
    const W = GW.World;
    lv.meshes.forEach(m => { scene.remove(m); if (m.isInstancedMesh) m.dispose(); const k = W.occluders.indexOf(m); if (k >= 0) W.occluders.splice(k, 1); });
    lv.cols.forEach(W.removeCollider); lv.lights.forEach(l => W.lights.remove(l));
    W.flames = W.flames.filter(f => !lv.flames.includes(f) && !lv.meshes.includes(f.m));
    W.interact = W.interact.filter(it => !lv.inter.includes(it));
    if (D.cur === lv) D.cur = null;
  };
  D.TILE = 1;
  D._plan = plan; D._sound = sound;
})();
