// Glyphwake: the hero's body and armour. Every piece is shaped geometry tagged with
// its own glyph set, so mail renders as rings, plate as banded strokes, scale as v-rows.
(function () {
  'use strict';
  const GW = window.GW, ID = GW.ID;
  const K = GW.Knight = {};

  K.GEAR = {
    helm: {
      greathelm: { name: 'Knight\'s Great Helm', set: ID.PLATE, color: 0xb0b6c2, armor: 4, desc: 'Barrel helm with a cross-braced visor and a crimson plume.' },
      sallet: { name: 'Iron Sallet', set: ID.PLATE, color: 0x8a909c, armor: 3, crit: 0.04, desc: 'Swept-back sallet. Better sight: +4% crit.' },
      coif: { name: 'Mail Coif', set: ID.MAIL, color: 0xb8bcc8, armor: 2, hp: 10, desc: 'Riveted rings over a padded cap. +10 health.' },
      hood: { name: 'Ranger\'s Hood', set: ID.LEATHER, color: 0x4f5e3c, armor: 1, crit: 0.07, desc: 'Oiled leather hood. +7% crit.' },
      circlet: { name: 'Electrum Circlet', set: ID.PLATE, color: 0xf0e0a0, armor: 2, focus: 0.25, crit: 0.03, look: 'coif', crafted: true, desc: 'A band of folded electrum over mail. +25% focus regen, +3% crit.' },
      horned: { name: 'Warden-bone Helm', set: ID.BONEPLATE, color: 0xd8d0b8, armor: 5, hp: 20, desc: 'Carved from the Warden\'s crown. +20 health.' },
    },
    chest: {
      knightplate: { name: 'Knight\'s Plate', set: ID.PLATE, color: 0xb0b6c2, armor: 7, move: -0.04, desc: 'Full harness over a crimson tabard. Heavy: -4% move speed.' },
      hauberk: { name: 'Mail Hauberk', set: ID.MAIL, color: 0xb0b4c0, armor: 4, stam: 0.2, desc: 'Knee-length mail. +20% stamina regen.' },
      leather: { name: 'Leather Jerkin', set: ID.LEATHER, color: 0x6a4a2e, armor: 2, move: 0.1, desc: 'Light and quiet. +10% move speed.' },
      scale: { name: 'Wyrmscale Coat', set: ID.SCALE, color: 0x4a8a72, armor: 5, focus: 0.2, desc: 'Overlapping green scales. +20% focus regen.' },
      mithrilmail: { name: 'Mithril Mail', set: ID.MAIL, color: 0xd8f0f0, armor: 6, move: 0.04, look: 'hauberk', crafted: true, desc: 'Rings of mithril, light as linen. +4% move speed.' },
      blackplate: { name: 'Blacksteel Harness', set: ID.PLATE, color: 0x4a4a6a, armor: 9, hp: 20, move: -0.05, look: 'knightplate', crafted: true, desc: 'Plate quenched in duskglass. +20 health, -5% move speed.' },
    },
    shoulders: {
      none: { name: 'Bare shoulders', set: ID.CLOTH, color: 0, armor: 0, desc: 'Nothing over the shoulders.' },
      pads: { name: 'Leather Shoulder Pads', set: ID.LEATHER, color: 0x6a4a2e, armor: 1, stam: 0.05, desc: 'Boiled leather over the shoulders. +5% stamina regen.' },
      mantle: { name: 'Mail Mantle', set: ID.MAIL, color: 0xb0b4c0, armor: 2, hp: 5, desc: 'A short cape of rings. +5 health.' },
      pauldrons: { name: 'Plate Pauldrons', set: ID.PLATE, color: 0xb0b6c2, armor: 3, desc: 'Layered lames over the shoulders.' },
      bonespaulders: { name: 'Bone Spaulders', set: ID.BONEPLATE, color: 0xd8d0b8, armor: 3, crit: 0.02, desc: 'Shaped from great ribs. +2% crit.' },
    },
    gloves: {
      none: { name: 'Bare hands', set: ID.BODY, color: 0, armor: 0, desc: 'Nothing on your hands.' },
      wraps: { name: 'Leather Wraps', set: ID.LEATHER, color: 0x5a3c24, armor: 1, crit: 0.02, desc: 'Grip-wrapped hands. +2% crit.' },
      mitts: { name: 'Mail Mitts', set: ID.MAIL, color: 0xb0b4c0, armor: 1, hp: 5, desc: 'Ringed mittens. +5 health.' },
      gauntlets: { name: 'Plate Gauntlets', set: ID.PLATE, color: 0xb0b6c2, armor: 2, desc: 'Articulated steel fingers.' },
    },
    legs: {
      none: { name: 'Breeches', set: ID.CLOTH, color: 0, armor: 0, desc: 'Plain wool breeches.' },
      trousers: { name: 'Leather Trousers', set: ID.LEATHER, color: 0x5a3c24, armor: 1, move: 0.03, desc: 'Light and supple. +3% move speed.' },
      chausses: { name: 'Mail Chausses', set: ID.MAIL, color: 0xb0b4c0, armor: 2, hp: 5, desc: 'Ringed leggings. +5 health.' },
      greaves: { name: 'Dark Greaves', set: ID.PLATE, color: 0x7a808c, armor: 3, move: -0.02, desc: 'Plate over shin and thigh. -2% move speed.' },
    },
    boots: {
      none: { name: 'Bare feet', set: ID.BODY, color: 0, armor: 0, desc: 'Nothing on your feet.' },
      shoes: { name: 'Leather Boots', set: ID.LEATHER, color: 0x4a3220, armor: 1, move: 0.02, desc: 'Worn travelling boots. +2% move speed.' },
      mailboots: { name: 'Mail Boots', set: ID.MAIL, color: 0xb0b4c0, armor: 1, stam: 0.05, desc: 'Mail over leather. +5% stamina regen.' },
      sabatons: { name: 'Plate Sabatons', set: ID.PLATE, color: 0xb0b6c2, armor: 2, desc: 'Pointed steel shoes.' },
    },
    cloak: {
      crimson: { name: 'Shadow Cloak', set: ID.CLOTH, color: 0x3c414c, armor: 0, desc: 'A knight\'s cloak, wool-heavy, dark as the vale.' },
      night: { name: 'Nightweave Mantle', set: ID.SILK, color: 0x30307a, armor: 0, focus: 0.25, desc: 'Woven at dusk. +25% focus regen.' },
      ember: { name: 'Emberlined Cloak', set: ID.SILK, color: 0xd0601e, armor: 1, hp: 15, desc: 'Lined with warm ash-silk. +15 health.' },
      none: { name: 'No cloak', set: ID.CLOTH, color: 0, armor: 0, desc: 'Nothing on your back.' },
      furcloak: { name: 'Wolfpelt Mantle', set: ID.LEATHER, color: 0x7a6a5a, armor: 1, stam: 0.15, crafted: true, desc: 'Stitched from thornwolf hides. +15% stamina regen.' },
    },
  };
  // tiers for drops: 0 = what you start with (never dropped), 1 common, 2 fine, 3 rare; boss: only that foe gives it
  const TIERS = { pads: 1, wraps: 0, trousers: 1, shoes: 0, mantle: 2, mitts: 1, chausses: 2, mailboots: 1, pauldrons: 2, gauntlets: 2, greaves: 2, sabatons: 2, bonespaulders: 3, furcloak: 1, circlet: 3, mithrilmail: 3, blackplate: 4, greathelm: 0, knightplate: 0, crimson: 0, none: 0, hood: 1, leather: 1, coif: 1, sallet: 2, hauberk: 2, scale: 3, night: 3, ember: 3 };
  for (const sl in K.GEAR) for (const k in K.GEAR[sl]) K.GEAR[sl][k].tier = TIERS[k] !== undefined ? TIERS[k] : 3;
  K.GEAR.helm.horned.boss = 'the Mire Warden';
  K.dropArmor = (maxT, owned) => Object.keys(K.GEAR).flatMap(sl => Object.keys(K.GEAR[sl]).filter(k => { const g = K.GEAR[sl][k]; return g.tier >= 1 && g.tier <= maxT && !g.boss && !g.crafted && !(owned && owned[k]); }));
  // armour crafting at the anvil: what each piece takes (ingots, hides, shards)
  K.RECIPES = {
    hood: { hide: 3, shards: 30 }, leather: { hide: 5, shards: 50 }, furcloak: { hide: 6, shards: 60 },
    coif: { iron: 3, shards: 60 }, hauberk: { iron: 4, steel: 1, shards: 120 }, sallet: { steel: 2, shards: 100 },
    scale: { hide: 4, bogiron: 2, shards: 200 }, night: { duskglass: 2, hide: 3, shards: 220 }, ember: { emberite: 2, hide: 3, shards: 200 },
    pads: { hide: 3, shards: 30 }, trousers: { hide: 4, shards: 40 }, mitts: { iron: 2, shards: 40 }, mailboots: { iron: 2, shards: 40 },
    mantle: { iron: 3, shards: 70 }, chausses: { iron: 3, shards: 70 }, pauldrons: { steel: 2, shards: 110 }, gauntlets: { steel: 1, iron: 1, shards: 90 },
    greaves: { steel: 2, shards: 110 }, sabatons: { steel: 1, iron: 1, shards: 90 },
    circlet: { electrum: 2, shards: 240 }, mithrilmail: { mithril: 3, shards: 300 }, blackplate: { blacksteel: 4, steel: 2, shards: 420 },
  };
  K.SLOTS = ['helm', 'shoulders', 'chest', 'gloves', 'legs', 'boots', 'cloak'];
  K.SLOT_NAME = { helm: 'Helm', shoulders: 'Shoulders', chest: 'Chest', gloves: 'Gloves', legs: 'Legs', boots: 'Boots', cloak: 'Cloak' };
  K.DEFAULT = { helm: 'greathelm', shoulders: 'none', chest: 'knightplate', gloves: 'wraps', legs: 'none', boots: 'shoes', cloak: 'crimson' };
  K.STARTER = { greathelm: 1, knightplate: 1, crimson: 1, wraps: 1, shoes: 1 };
  // ---- forging armour: each piece of plate, mail or bone takes a metal (armour and a trait); every piece takes runes ----
  K.forgeable = it => it && (it.set === ID.PLATE || it.set === ID.MAIL || it.set === ID.BONEPLATE || it.set === ID.SCALE);
  K.socketsFor = it => !it || it.armor === 0 && !it.hp ? 0 : it.set === ID.PLATE || it.set === ID.BONEPLATE ? 2 : 1;
  K.pieceForge = function (P, key) { const F = (P.inv.aforge = P.inv.aforge || {}); const it = K.item(key); return F[key] || (F[key] = { metal: K.forgeable(it) ? 'iron' : null, runes: new Array(K.socketsFor(it)).fill(null) }); };
  K.item = key => { for (const sl in K.GEAR) if (K.GEAR[sl][key]) return K.GEAR[sl][key]; return null; };
  K.slotOf = key => K.SLOTS.find(sl => K.GEAR[sl][key]);
  // the metal's bite turned into protection: heavier metals guard more
  K.METAL_ARMOR = m => { const M = GW.Forge.METALS[m]; return M ? GW.clamp(1 + (M.dmg - 14) * 0.045, 0.9, 1.9) : 1; };
  K.METAL_TRAIT = { steel: ['Tempered', 'armour +10%', { armorK: 0.1 }], silver: ['Hallowed', '-8% damage from undead', { undeadRes: 0.08 }], gold: ['Gilded', '+5% xp', { xp: 0.05 }],
    bronze: ['Supple', '+3% move speed', { move: 0.03 }], emberite: ['Ashguard', 'burn on you lasts half as long', { burnRes: 0.5 }], rimesteel: ['Frostward', 'chill on you lasts half as long', { slowRes: 0.5 }],
    bogiron: ['Mireward', 'poison on you lasts half as long', { poisonRes: 0.5 }], saltglass: ['Glassed', '+2% crit', { crit: 0.02 }], duskglass: ['Inked', '+8% focus regen', { focus: 0.08 }],
    mithril: ['Featherlight', '+4% move speed', { move: 0.04 }], electrum: ['Bright', '+5 health, +3% xp', { hp: 5, xp: 0.03 }], blacksteel: ['Nightforged', 'armour +15%', { armorK: 0.15 }],
    starfall: ['Starlit', '+3% crit, +5 health', { crit: 0.03, hp: 5 }] };
  // runes in armour: guarding effects, and the elemental ones strike back at whoever hits you
  K.ARMOR_RUNE = { vigor: ['+10 health', { hp: 10 }], ward: ['-3% damage taken', { ward: 0.03 }], keen: ['+2% crit', { crit: 0.02 }], swift: ['+3% move speed', { move: 0.03 }],
    thirst: ['heal 2% of your health when hit (once a second)', { thirstHit: 0.02 }], ember: ['burns whoever strikes you', { thornBurn: 1 }], frost: ['chills whoever strikes you', { thornChill: 1 }],
    venom: ['poisons whoever strikes you', { thornPoison: 1 }], storm: ['15% chance to arc lightning at whoever strikes you', { thornStorm: 0.15 }] };
  K.pieceStats = function (P, key) {
    const it = K.item(key), f = K.pieceForge(P, key), o = { armor: it.armor || 0, hp: it.hp || 0, crit: it.crit || 0, move: it.move || 0, stam: it.stam || 0, focus: it.focus || 0, xp: 0, ward: 0, armorK: 0 };
    if (f.metal) { o.armor *= K.METAL_ARMOR(f.metal); const tr = K.METAL_TRAIT[f.metal]; if (tr) for (const k in tr[2]) o[k] = (o[k] || 0) + tr[2][k]; }
    for (const r of f.runes) if (r && K.ARMOR_RUNE[r]) { const a = K.ARMOR_RUNE[r][1]; for (const k in a) o[k] = (o[k] || 0) + a[k]; }
    o.armor = Math.round(o.armor * (1 + o.armorK) * 10) / 10; return o;
  };
  K.pieceName = function (P, key) { const it = K.item(key), f = K.pieceForge(P, key); if (!f.metal || f.metal === 'iron' || !K.forgeable(it)) return it.name; return GW.Forge.METALS[f.metal].name + ' ' + it.name.replace(/^(Iron|Plate|Mail|Dark|Knight's) /, ''); };
  K.pattern = function (set) { return { [ID.PLATE]: '=#H#', [ID.MAIL]: 'o0O8', [ID.LEATHER]: ';x%&', [ID.SCALE]: 'vVwW', [ID.SILK]: '~^*&', [ID.BONEPLATE]: '!|IX', [ID.CLOTH]: ':ox%' }[set] || '##'; };

  K.stats = function (gear, P) {
    const s = { armor: 0, hp: 0, crit: 0, move: 0, stam: 0, focus: 0, xp: 0, ward: 0 }, fl = {};
    for (const slot of K.SLOTS) { const key = gear[slot], g = K.GEAR[slot][key]; if (!g) continue;
      const o = P ? K.pieceStats(P, key) : g; for (const k in s) s[k] += o[k] || 0;
      if (P) for (const k of ['undeadRes', 'burnRes', 'slowRes', 'poisonRes', 'thirstHit', 'thornBurn', 'thornChill', 'thornPoison', 'thornStorm']) if (o[k]) fl[k] = (fl[k] || 0) + o[k]; }
    s.armor = Math.round(s.armor * 10) / 10;
    s.reduce = Math.min(0.6, s.armor * 0.02 + s.ward);   // seven pieces: each point of armour is worth a little less
    s.flags = fl;
    return s;
  };

  // ---------- geometry helpers ----------
  const V2 = THREE.Vector2;
  function lathe(prof, segs, sz) { const g = new THREE.LatheGeometry(prof.map(p => new V2(p[0], p[1])), segs || 14); if (sz) g.scale(1, 1, sz); g.computeVertexNormals(); return g; }
  function mesh(parent, geom, mat, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(geom, mat); m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(m); return m;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const dome = (r, frac) => new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI * (frac || 0.5));

  // ---------- shared prop builders (also used by Hollows) ----------
  K.buildSword = function (sm, scale) {
    const sword = new THREE.Group();
    mesh(sword, box(0.04, 0.04, 0.22), sm.hilt, 0, 0, -0.01);
    mesh(sword, new THREE.OctahedronGeometry(0.035, 0), sm.guard, 0, 0, -0.14);
    mesh(sword, box(0.3, 0.035, 0.05), sm.guard, 0, 0, 0.11);
    const L = 1.0 * (scale || 1);
    const bg = new THREE.BoxGeometry(0.07, 0.02, L, 1, 1, 8); const bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) { const k = (bp.getZ(i) + L / 2) / L; if (k > 0.86) bp.setX(i, bp.getX(i) * Math.max(0, (1 - k) / 0.14)); }
    bg.computeVertexNormals();
    const blade = mesh(sword, bg, sm.blade, 0, 0, 0.14 + L / 2);
    const tip = new THREE.Object3D(); tip.position.set(0, 0, 0.14 + L); sword.add(tip);
    const base = new THREE.Object3D(); base.position.set(0, 0, 0.24); sword.add(base);
    return { sword, blade, tip, base };
  };
  // transform that puts a prop's +z along the fist's blade axis, origin in the grip
  K.gripPlace = function (rig, side) {
    const s = side || 'R';
    const ix = rig.boneModel('Index2.' + s), pk = rig.boneModel('Pinky2.' + s), wr = rig.boneModel('Wrist.' + s), md = rig.boneModel('Middle2.' + s);
    const z = ix.clone().sub(pk).normalize();
    const f = md.clone().sub(wr).normalize();
    const x = new THREE.Vector3().crossVectors(f, z).normalize();
    const y = new THREE.Vector3().crossVectors(z, x).normalize();
    const grip = ix.clone().add(pk).multiplyScalar(0.5).lerp(wr, 0.3);
    return new THREE.Matrix4().makeBasis(x, y, z).setPosition(grip);
  };
  K.bindPose = function (rig) { rig.restPose(); };

  // ---------- dress the player (rigged knight) ----------
  K.dress = function (P) {
    // crafted pieces borrow an existing piece's shape (look) and keep their own colour and set
    const gear = {}; for (const sl of K.SLOTS) { const g = K.GEAR[sl][P.gear[sl]]; gear[sl] = g && g.look ? g.look : P.gear[sl]; }
    const real = P.gear;
    if (!P.rig) {
      P.rig = new GW.Rig(GW.Assets.gltf.knight_hd ? 'knight_hd' : 'monarch', 1.05, () => ({}));   // the generated, Blender-bound body when it loaded
      P.body.add(P.rig.root);
    }
    const rig = P.rig;
    (P.attachments || []).forEach(o => o && o.parent && o.parent.remove(o));
    P.attachments = [];
    const H = K.GEAR.helm[real.helm], C = K.GEAR.chest[real.chest], CL = K.GEAR.cloak[real.cloak];
    const closed = gear.helm === 'greathelm' || gear.helm === 'sallet' || gear.helm === 'horned';
    const spec = {
      knightplate: [{ id: ID.PLATE, color: 0xf2f4f8, rim: 0.25, spec: 2.6, fill: 0.14 }, { id: ID.MAIL, color: 0x6c717c, rim: 0.1, fill: 0.08 }],
      hauberk: [{ id: ID.MAIL, color: 0xb4b8c4, rim: 0.6 }, { id: ID.MAIL, color: 0x868a96, rim: 0.5 }],
      leather: [{ id: ID.LEATHER, color: 0x7a5434, rim: 0.4 }, { id: ID.LEATHER, color: 0x4a3220, rim: 0.3 }],
      scale: [{ id: ID.SCALE, color: 0x4a8a72, rim: 0.6 }, { id: ID.SCALE, color: 0x2e5a4a, rim: 0.5 }],
    }[gear.chest];
    if (spec && C && C.crafted) spec.forEach((m, i) => { m.color = new THREE.Color(C.color).multiplyScalar(i ? 0.6 : 1).getHex(); });
    rig.remap((mn, o) => {
      const head = /head/i.test(o.name) || /head/i.test((o.parent && o.parent.name) || '');
      if (head && (closed || mn === 'Gold' || mn === 'Hair_White')) return null;
      if (o.userData.srcMap) return { id: ID.CLOTH, color: 0xffffff, map: o.userData.srcMap, rim: 0.3, fill: 0.06, hide: !!o.isSkinnedMesh };   // painted body
      switch (mn) {
        case 'Metal': return spec[0];
        case 'Metal_Dark': return spec[1];
        case 'Blue': return { id: ID.TABARD, color: 0x2c3240, rim: 0.4 };
        case 'DarkBrown': return { id: ID.LEATHER, color: 0x4a3020, rim: 0.3 };
        case 'Beige': return { id: ID.CLOTH, color: 0x2e2a28, rim: 0.3 };
        case 'Skin': return { id: ID.BODY, color: 0xd0b8a0, rim: 0.4 };
        case 'Hair_White': return { id: ID.BODY, color: 0x9a9a9a };
        case 'Eye': return { id: ID.BODY, color: 0x151515 };
        case 'Gold': return { id: ID.METAL, color: 0xc8a050, rim: 0.7 };
        default: return { id: ID.CLOTH, color: 0x777777 };
      }
    });
    const M = (o) => { const m = GW.mat(Object.assign({ rim: 0.5, side: THREE.DoubleSide }, o)); mats.push(m); return m; };
    const mats = [];
    const brass = M({ id: ID.METAL, color: 0xc8a050, rim: 0.7 });
    const slit = GW.mat({ id: ID.VOID, color: 0x000000, unlit: true, side: THREE.DoubleSide });
    const dots = true;   // the head is drawn in the woven strokes, as in the source
    const helmM = M({ id: dots ? ID.MAIL : H.set, color: H.color, rim: 0.9 });
    const skin = M({ id: ID.BODY, color: 0xd0b8a0, rim: 0.4 });

    // the painted body hides what worn armour covers, so it never pokes through the pieces (each vertex by its main bone)
    { const hideB = new Set();
      if (closed) ['Head', 'Neck'].forEach(b => hideB.add(b));
      ['Hips', 'Abdomen', 'Torso', 'Chest'].forEach(b => hideB.add(b));
      const on = sl => real[sl] && real[sl] !== 'none';
      for (const sd of ['L', 'R']) {
        if (on('shoulders')) hideB.add('UpperArm.' + sd);
        if (on('gloves')) { hideB.add('LowerArm.' + sd); hideB.add('Wrist.' + sd); }
        if (on('legs')) { hideB.add('UpperLeg.' + sd); hideB.add('LowerLeg.' + sd); }
        if (on('boots')) hideB.add('Foot.' + sd);
      }
      for (const o of rig.parts) { if (!o.isSkinnedMesh || !o.userData.srcMap) continue;
        const g = o.geometry, n = g.attributes.position.count;
        if (!o.userData.dom) { const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = o.skeleton.bones, dom = new Array(n);
          for (let i = 0; i < n; i++) { let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } } dom[i] = bones[bi] ? bones[bi].name : ''; }
          o.userData.dom = dom; }
        const san = THREE.PropertyBinding.sanitizeNodeName; [...hideB].forEach(b => hideB.add(san(b)));
        const arr = new Float32Array(n); for (let i = 0; i < n; i++) arr[i] = hideB.has(o.userData.dom[i]) ? 1 : 0;
        g.setAttribute('aHide', new THREE.BufferAttribute(arr, 1)); } }
    K.bindPose(rig);
    // ---- Blender-built armour (tools/blender/build_armor.py), fitted to the rig in model space ----
    const pieceMat = key => { const it = K.item(key); if (!it || !it.armor && it.set === ID.BODY) return null; const f = (P.inv.aforge || {})[key], c = new THREE.Color(it.color);
      if (f && f.metal && f.metal !== 'iron' && K.forgeable(it)) c.lerp(new THREE.Color(GW.Forge.METALS[f.metal].color), 0.65);
      return M({ id: it.set, color: c.getHex(), rim: it.set === ID.PLATE ? 0.6 : 0.4, spec: it.set === ID.PLATE ? 1.6 : 0, fill: 0.06 }); };
    const AR = GW.Assets.gltf.armor;
    // which Blender pieces to show: each is tagged with the gear key it belongs to (crafted pieces show their look's shape)
    const shows = key => key === 'cloak' ? gear.cloak !== 'none' : (K.slotOf(key) && gear[K.slotOf(key)] === key);
    const bSlots = {}; let useHelm = false;
    if (AR) {
      AR.scene.updateMatrixWorld(true);
      const am = {
        plate: M({ id: ID.PLATE, color: 0x9ea4ae, rim: 0.15, spec: 1.6, fill: 0.04 }),
        plateDark: M({ id: ID.PLATE, color: 0x5a5e68, rim: 0.15, spec: 1.2, fill: 0.04 }),
        trim: M({ id: ID.METAL, color: 0xc8a050, rim: 0.3, spec: 1.8, fill: 0.1 }),
        leather: M({ id: ID.LEATHER, color: 0x5a3c24, fill: 0.08 }),
        cloth: M({ id: ID.TABARD, color: 0x2c3240, fill: 0.08 }),
        cloak: M({ id: CL.set, color: CL.color, fill: 0.08 }),
        void: GW.mat({ id: ID.VOID, color: 0, unlit: true, side: THREE.DoubleSide }),
      };
      AR.scene.traverse(o => {
        if (!o.isMesh) return;
        const nm = (o.name.startsWith('arm__') ? o.name : (o.parent && o.parent.name) || '').split('__');
        if (nm[0] !== 'arm' || !nm[3]) return;
        const key = nm[3].replace(/[._]\d+$/, '');
        if (!shows(key)) return;
        const bone = nm[1].replace(/_([LR])$/, '.$1'), slot = key === 'cloak' ? 'cloak' : K.slotOf(key);
        bSlots[slot] = true; if (slot === 'helm') useHelm = true;
        const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
        const mn = (o.material.name || '').replace(/\.\d+$/, ''), own = mn === 'main' || mn === 'plate' || mn === 'plateDark';
        const mat = slot === 'cloak' && key === 'cloak' ? am.cloak : own ? (slot === 'helm' ? helmM : (bSlots['m_' + slot] || (bSlots['m_' + slot] = pieceMat(real[slot]) || am.plate))) : am[mn] || am.plate;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.frustumCulled = false;
        if (slot === 'cloak') P.cloak = null;
        P.attachments.push(rig.attach(bone, mesh, new THREE.Matrix4()));
      });
    }
    const headB = rig.boneModel('Head');
    const headC = headB.clone().add(new THREE.Vector3(0, 0.1, 0.01));
    // ---- helm on the head bone ----
    const head = new THREE.Group(); head.scale.setScalar(0.95);
    if (gear.helm === 'greathelm') {
      mesh(head, lathe([[0.0, 0.215], [0.07, 0.21], [0.12, 0.19], [0.14, 0.14], [0.145, 0.0], [0.142, -0.1], [0.13, -0.13]], 16, 1.05), helmM);
      mesh(head, box(0.22, 0.02, 0.05), slit, 0, 0.04, 0.135);
      mesh(head, box(0.03, 0.27, 0.03), brass, 0, 0.02, 0.145);
      mesh(head, box(0.2, 0.03, 0.025), brass, 0, 0.09, 0.14);
      for (let k = 0; k < 4; k++) mesh(head, box(0.012, 0.012, 0.02), slit, 0.05 + (k % 2) * 0.025, -0.04 - Math.floor(k / 2) * 0.025, 0.142);
      const plume = M({ id: ID.SILK, color: 0x8a8e98, rim: 0.4 });
      P.plume = new THREE.Group(); P.plume.position.set(0, 0.21, -0.01); head.add(P.plume);
      for (let k = 0; k < 6; k++) mesh(P.plume, new THREE.ConeGeometry(0.028, 0.3, 5), plume, (k - 2.5) * 0.008, 0.08 + k * 0.012, -0.06 - k * 0.04, -1.0 - k * 0.12);
    } else {
      P.plume = null;
      if (gear.helm === 'sallet') {
        mesh(head, lathe([[0.0, 0.17], [0.09, 0.16], [0.135, 0.1], [0.145, 0.0], [0.15, -0.06]], 14, 1.05), helmM);
        mesh(head, new THREE.ConeGeometry(0.17, 0.14, 12, 1, true), helmM, 0, -0.06, -0.06, -0.5);
        mesh(head, box(0.2, 0.02, 0.04), slit, 0, 0.02, 0.135);
        mesh(head, lathe([[0.13, -0.02], [0.12, -0.14], [0.05, -0.17]], 12, 0.9), helmM, 0, 0, 0.02);
      } else if (gear.helm === 'coif') {
        mesh(head, new THREE.SphereGeometry(0.128, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.62), helmM, 0, 0.0, -0.01).scale.set(1, 1.1, 1.05);
        mesh(head, lathe([[0.12, 0.0], [0.15, -0.12], [0.2, -0.17]], 14, 0.8), helmM, 0, -0.06, 0);
      } else if (gear.helm === 'hood') {
        mesh(head, new THREE.ConeGeometry(0.17, 0.42, 10, 1, true), helmM, 0, 0.08, -0.04, -0.35);
        mesh(head, lathe([[0.13, 0.0], [0.17, -0.12], [0.22, -0.16]], 12, 0.8), helmM, 0, -0.06, 0);
      } else if (gear.helm === 'horned') {
        mesh(head, lathe([[0.0, 0.19], [0.1, 0.17], [0.145, 0.08], [0.15, -0.06], [0.13, -0.12]], 14, 1.05), helmM);
        mesh(head, box(0.2, 0.025, 0.05), slit, 0, 0.03, 0.135);
        for (const sx of [1, -1]) {
          const h = new THREE.Group(); h.position.set(sx * 0.13, 0.1, 0); h.rotation.z = -sx * 1.0; head.add(h);
          mesh(h, new THREE.ConeGeometry(0.04, 0.22, 6), helmM, 0, 0.11, 0);
          mesh(h, new THREE.ConeGeometry(0.025, 0.16, 6), helmM, 0, 0.27, -0.03, -0.5, 0, sx * 0.6);
        }
      }
    }
    if (useHelm) head.children.forEach(c => { if (c !== P.plume) c.visible = false; });   // Blender helm replaces it; keep the plume
    P.attachments.push(rig.attach('Head', head, new THREE.Matrix4().makeTranslation(headC.x, headC.y, headC.z)));
    // ---- cloak from the shoulders, on the chest bone ----
    P.cloak = null;
    if (gear.cloak !== 'none' && !bSlots.cloak) {
      const cm = M({ id: CL.set, color: CL.color, rim: 0.4 });
      const sh = rig.boneModel('Shoulder.L');
      const g = new THREE.CylinderGeometry(0.17, 0.36, 1.05, 12, 5, true, Math.PI * 0.55, Math.PI * 0.9); g.translate(0, -0.52, 0);
      const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), x = pos.getX(i); pos.setZ(i, pos.getZ(i) + Math.sin(x * 14) * 0.02 * (-y)); }
      g.computeVertexNormals();
      const holder = new THREE.Group();
      P.cloak = mesh(holder, g, cm);
      P.attachments.push(rig.attach('Chest', holder, new THREE.Matrix4().makeTranslation(0, sh.y + 0.04, -0.08)));
    }
    // ---- shoulders, gloves, legs, boots: shaped pieces fitted between the rig's bones, tinted by their forged metal ----
    const up = new THREE.Vector3(0, 1, 0);
    const limb = (bA, bB, f0, f1, r0, r1, mat, attachTo) => { const A = rig.boneModel(bA), B = rig.boneModel(bB), d = B.clone().sub(A), L = d.length(); if (L < 1e-3) return;
      const g = new THREE.CylinderGeometry(r1, r0, L * (f1 - f0), 10, 2, false); const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
      const mid = A.clone().addScaledVector(d, (f0 + f1) / 2), q = new THREE.Quaternion().setFromUnitVectors(up, d.normalize());
      P.attachments.push(rig.attach(attachTo || bA, m, new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)))); return m; };
    const blob = (bA, toward, geo, mat, off, attachTo) => { const A = rig.boneModel(bA), T = toward ? rig.boneModel(toward) : A.clone().add(up), d = T.clone().sub(A).normalize();
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; const q = new THREE.Quaternion().setFromUnitVectors(up, d);
      P.attachments.push(rig.attach(attachTo || bA, m, new THREE.Matrix4().compose(A.clone().addScaledVector(d, off || 0), q, new THREE.Vector3(1, 1, 1)))); return m; };
    const shK = bSlots.shoulders ? null : real.shoulders, gK = bSlots.gloves ? null : real.gloves, lK = bSlots.legs ? null : real.legs, bK = bSlots.boots ? null : real.boots;
    { const mt = shK && shK !== 'none' ? pieceMat(shK) : null; if (mt) for (const sd of ['L', 'R']) {
      const big = shK === 'pauldrons' || shK === 'bonespaulders', r = shK === 'pads' ? 0.085 : shK === 'mantle' ? 0.11 : 0.12;
      const cap = new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55); cap.scale(1.15, 0.85, 1.05);
      blob('UpperArm.' + sd, 'LowerArm.' + sd, cap, mt, -0.02, 'UpperArm.' + sd).rotation.x += 0;
      if (big) for (let k = 1; k <= 2; k++) { const lame = new THREE.CylinderGeometry(r * (1.02 - k * 0.08), r * (1.1 - k * 0.08), 0.035, 12, 1, true); limb('UpperArm.' + sd, 'LowerArm.' + sd, 0.04 + k * 0.09, 0.07 + k * 0.09, r * 0.95, r * 0.95, mt).geometry = lame; }
      if (shK === 'bonespaulders') blob('UpperArm.' + sd, null, new THREE.ConeGeometry(0.03, 0.14, 6), mt, 0.1, 'UpperArm.' + sd); } }
    { const mt = gK && gK !== 'none' ? pieceMat(gK) : null; if (mt) for (const sd of ['L', 'R']) {
      const cuff = gK === 'gauntlets' ? 0.058 : 0.05;
      limb('LowerArm.' + sd, 'Wrist.' + sd, gK === 'wraps' ? 0.55 : 0.4, 1.02, cuff * 0.85, cuff, mt);
      const hand = new THREE.BoxGeometry(0.085, 0.1, 0.045); blob('Wrist.' + sd, 'Middle1.' + sd, hand, mt, 0.05, 'Wrist.' + sd); } }
    { const mt = lK && lK !== 'none' ? pieceMat(lK) : null; if (mt) for (const sd of ['L', 'R']) {
      limb('UpperLeg.' + sd, 'LowerLeg.' + sd, 0.05, 0.95, lK === 'trousers' ? 0.085 : 0.095, 0.08, mt);
      limb('LowerLeg.' + sd, 'Foot.' + sd, 0.02, lK === 'greaves' ? 0.85 : 0.7, 0.066, 0.058, mt);
      if (lK === 'greaves') blob('LowerLeg.' + sd, 'Foot.' + sd, new THREE.SphereGeometry(0.058, 10, 6), mt, 0.0, 'LowerLeg.' + sd); } }
    { const mt = bK && bK !== 'none' ? pieceMat(bK) : null; if (mt) for (const sd of ['L', 'R']) {
      limb('LowerLeg.' + sd, 'Foot.' + sd, bK === 'shoes' ? 0.72 : 0.62, 1.02, 0.062, 0.068, mt);
      // a short shoe laid forward from the ankle (PT.* is an IK pole target, not the toe: never measure to it)
      const F0 = rig.boneModel('Foot.' + sd), len = 0.24, shoe = new THREE.BoxGeometry(0.1, 0.075, len); shoe.translate(0, 0, len * 0.3);
      if (bK === 'sabatons') { const pz = shoe.attributes.position; for (let i = 0; i < pz.count; i++) if (pz.getZ(i) > len * 0.35) pz.setX(i, pz.getX(i) * 0.5); shoe.computeVertexNormals(); }
      const m = new THREE.Mesh(shoe, mt); m.frustumCulled = false; P.attachments.push(rig.attach('Foot.' + sd, m, new THREE.Matrix4().makeTranslation(F0.x, Math.max(0.04, F0.y - 0.05), F0.z))); } }
    // ---- sword in the right fist ----
    // weapon: the active form from arms.js (sword+shield, greatsword, spear, twin daggers, bow)
    const sw = GW.Arms.build(P.swordMats, GW.Arms.curKey(P));
    P.sword = sw.right; P.tipObj = sw.tip; P.baseObj = sw.base; P.leftProp = sw.left || null;
    P.attachments.push(rig.attach('Wrist.R', sw.right, K.gripPlace(rig, 'R')));
    if (sw.left) { try { P.attachments.push(rig.attach('Wrist.L', sw.left, K.gripPlace(rig, 'L'))); } catch (err) { /* no left hand bones */ } }
    P.mats = rig.mats.concat(mats, [P.swordMats.blade]);
    if (P.slashPeak === undefined) P.slashPeak = rig.peakFraction('Sword_Slash', 'Wrist.R');
    rig.play('Idle_Sword', { fade: 0 }); rig.update(0);
  };

  // ---------- gear screen ----------
  const $ = id => document.getElementById(id);
  const U = K.UI = { ang: 0.4, open: false };
  U.toggle = function (G, on) {
    U.G = G; U.open = on;
    $('gear').classList.toggle('hidden', !on);
    if (on) { U.ang = G.player.visYaw + 0.5; U.render(); GWAudio.sfx('ui'); }
  };
  U.render = function () {
    const P = U.G.player, gs = K.stats(P.gear, P);
    const lists = $('g-lists'); lists.innerHTML = '';
    for (const slot of K.SLOTS) {
      const h = document.createElement('div'); h.className = 'f-sec'; h.textContent = K.SLOT_NAME[slot]; lists.appendChild(h);
      const row = document.createElement('div'); row.className = 'f-row';
      for (const key of Object.keys(K.GEAR[slot])) {
        const it = K.GEAR[slot][key], owned = key === 'none' || P.inv.armor[key];
        if (!owned) continue;
        const b = document.createElement('button'); b.className = 'chip' + (P.gear[slot] === key ? ' sel' : '');
        const col = '#' + (it.color || 0x6b7385).toString(16).padStart(6, '0');
        b.innerHTML = `<span style="color:${col}">${K.pattern(it.set)}</span> ${key === 'none' ? it.name : K.pieceName(P, key)}`;
        b.onclick = () => { P.gear[slot] = key; K.dress(P); P.recalc(); GWAudio.sfx(slot === 'cloak' ? 'roll' : 'block'); U.render(); U.G.save(); };
        b.title = it.desc;
        row.appendChild(b);
      }
      const unknown = Object.keys(K.GEAR[slot]).filter(k => k !== 'none' && !P.inv.armor[k]).length;
      if (unknown) { const d = document.createElement('span'); d.className = 'chip off'; d.textContent = '? ×' + unknown; row.appendChild(d); }
      lists.appendChild(row);
    }
    const lines = [`Armour <b>${gs.armor}</b>  (−${Math.round(gs.reduce * 100)}% damage taken)`];
    if (gs.hp) lines.push('Health +' + gs.hp);
    if (gs.crit) lines.push('Critical +' + Math.round(gs.crit * 100) + '%');
    if (gs.move) lines.push('Move speed ' + (gs.move > 0 ? '+' : '') + Math.round(gs.move * 100) + '%');
    if (gs.stam) lines.push('Stamina regen +' + Math.round(gs.stam * 100) + '%');
    if (gs.focus) lines.push('Focus regen +' + Math.round(gs.focus * 100) + '%');
    for (const slot of K.SLOTS) { const it = K.GEAR[slot][P.gear[slot]]; if (P.gear[slot] !== 'none') lines.push(`<span style="color:#6b7385">${K.pieceName(P, P.gear[slot])}:</span> ${it.desc}`); }
    lines.push('<span style="color:#6b7385">Forge metals and runes into each piece at an anvil.</span>');
    $('g-stats').innerHTML = lines.join('\n');
  };
  U.freeRect = function () {
    const W = window.innerWidth, H = window.innerHeight, side = $('g-side').getBoundingClientRect();
    if (W <= 640) return { cx: W / 2, cy: (40 + side.top) / 2 };
    return { cx: side.left / 2, cy: H / 2 };
  };
  U.init = function (G) {
    $('g-close').onclick = () => G.closeGear();
    let last = null;
    const cv = $('gl');
    cv.addEventListener('pointerdown', e => { if (U.open) { last = e.clientX; U.drag = true; } });
    window.addEventListener('pointermove', e => { if (U.open && last !== null) { U.ang -= (e.clientX - last) * 0.012; last = e.clientX; } });
    window.addEventListener('pointerup', () => { last = null; U.drag = false; });
  };
})();
