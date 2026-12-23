// Glyphwake: metals, runes, weapon stats, and the anvil (3D blade preview + panel).
(function () {
  'use strict';
  const GW = window.GW, ID = GW.ID;

  const METALS = {
    iron: { name: 'Iron', glyph: '#%', color: 0x9aa0a8, glow: 0x6a7080, dmg: 14, desc: 'Honest, heavy, forgiving.' },
    bronze: { name: 'Bronze', glyph: '&o', color: 0xc8884a, glow: 0xff9a4a, dmg: 16, speed: 0.1, desc: '+10% attack speed.' },
    steel: { name: 'Steel', glyph: '@%', color: 0xc8d4e8, glow: 0xa8c8ff, dmg: 18, crit: 0.06, desc: '+6% critical chance.' },
    silver: { name: 'Silver', glyph: '$s', color: 0xf0f0ff, glow: 0xe0e8ff, dmg: 17, undead: 0.45, desc: '+45% damage to Hollows and Wisps.' },
    gold: { name: 'Gold', glyph: '0o', color: 0xffd060, glow: 0xffc040, dmg: 15, xp: 0.3, desc: '+30% experience and drop chance.' },
    duskglass: { name: 'Duskglass', glyph: 'N/', color: 0x6a4aff, glow: 0x8a6aff, dmg: 21, focus: 0.7, desc: '+70% focus regeneration.' },
    starfall: { name: 'Starfall', glyph: '*+', color: 0x9ae8ff, glow: 0x6ae0ff, dmg: 27, crit: 0.08, speed: 0.05, desc: 'Metal from a fallen star. +8% crit, +5% speed.' },
    // region metals: smelted from ores found only in their own lands
    emberite: { name: 'Emberite', glyph: '^%', color: 0xff7a3a, glow: 0xff5a1a, dmg: 20, burn: 0.15, desc: 'Ashen Barrens ore. Hits burn (15% of the hit over 3s).' },
    rimesteel: { name: 'Rimesteel', glyph: '*%', color: 0xa8e0ff, glow: 0x8ad8ff, dmg: 19, slow: 1, desc: 'Frostmere ore. Hits chill: foes slow for 2s.' },
    saltglass: { name: 'Saltglass', glyph: '<>', color: 0xf4ecd8, glow: 0xfff4d0, dmg: 17, crit: 0.12, speed: 0.04, desc: 'Salt Wastes crystal. +12% crit, +4% speed.' },
    bogiron: { name: 'Bog-iron', glyph: '~#', color: 0x7a8a4a, glow: 0x9aff6a, dmg: 18, poison: 0.05, desc: 'Mire ore. Hits poison (stacks).' },
    // alloys: forged from other ingots, never found
    electrum: { name: 'Electrum', glyph: '$0', color: 0xf0e0a0, glow: 0xffe8a0, dmg: 20, undead: 0.25, xp: 0.15, desc: 'Silver and gold, folded. +25% vs undead, +15% experience.' },
    blacksteel: { name: 'Blacksteel', glyph: '@N', color: 0x4a4a6a, glow: 0x8a7aff, dmg: 25, crit: 0.07, focus: 0.3, desc: 'Steel quenched in duskglass. +7% crit, +30% focus regen.' },
    mithril: { name: 'Mithril', glyph: '%%', color: 0xd8f0f0, glow: 0xb0ffff, dmg: 23, speed: 0.1, crit: 0.04, desc: 'Highland deep-ore, light as cloth. +10% speed, +4% crit.' },
    // legendary metals: one from each guardian of the outer lands, each with a power of its own
    cinderheart: { name: 'Cinderheart', glyph: '♨', color: 0xff5a20, glow: 0xff3a10, dmg: 32, burn: 0.25, leg: 'killBurst', legendary: true, desc: "LEGENDARY · the Ash Colossus's heart. Burn 25%, and foes you kill burst into flame." },
    rimefang: { name: 'Rimefang', glyph: '❄', color: 0xc8f0ff, glow: 0x9ae8ff, dmg: 30, slow: 2, crit: 0.06, leg: 'dodgeFreeze', legendary: true, desc: "LEGENDARY · the Rime Knight's tooth. Deep chill, and a perfect dodge freezes every foe around you." },
    mirethorn: { name: 'Mirethorn', glyph: '♣', color: 0x8ad060, glow: 0x9aff6a, dmg: 29, poison: 0.1, leg: 'drainKill', legendary: true, desc: "LEGENDARY · the Mire Hag's thorn. Strong poison, and poisoned foes heal you when they die." },
    cragcrown: { name: 'Cragcrown', glyph: '♛', color: 0xe8d8a0, glow: 0xffe8a0, dmg: 34, crit: 0.1, leg: 'finisherQuake', legendary: true, desc: "LEGENDARY · the Crag Warlord's crown-iron. +10% crit, and finishers send out a shockwave." },
  };
  // metal traits: each metal behaves differently in each weapon form. [short name, description, stat additions, flag]
  const T = (t, d, add, flag) => ({ t, d, add: add || {}, flag });
  const TRAITS = {
    bronze: { sword: T('Quick', '+6% attack speed', { speed: 0.06 }), great: T('Swinging', '+10% attack speed', { speed: 0.1 }), spear: T('Darting', '+8% attack speed', { speed: 0.08 }), daggers: T('Flicker', '+6% attack speed', { speed: 0.06 }), bow: T('Quick draw', '+12% attack speed', { speed: 0.12 }) },
    steel: { sword: T('True', '+4% crit', { crit: 0.04 }), great: T('Sundering', 'guards break 25% faster', {}, 'brk'), spear: T('Keen point', '+4% crit', { crit: 0.04 }), daggers: T('Needle', '+6% crit', { crit: 0.06 }), bow: T('Bodkin', '+4% crit', { crit: 0.04 }) },
    silver: { sword: T('Hallowed', '+15% more vs undead', { undead: 0.15 }), great: T('Hallowed', '+10% more vs undead', { undead: 0.1 }), spear: T('Hallowed', '+15% more vs undead', { undead: 0.15 }), daggers: T('Hallowed', '+20% more vs undead', { undead: 0.2 }), bow: T('Silver-tipped', '+25% more vs undead', { undead: 0.25 }) },
    gold: { sword: T('Lucky', '+10% xp & drops', { xp: 0.1 }), great: T('Lucky', '+10% xp & drops', { xp: 0.1 }), spear: T('Lucky', '+10% xp & drops', { xp: 0.1 }), daggers: T('Cutpurse', '+10% xp & drops, 2% life steal', { xp: 0.1, steal: 0.02 }), bow: T('Lucky', '+10% xp & drops', { xp: 0.1 }) },
    duskglass: { sword: T('Inkwell', '+20% focus regen', { focusRegen: 0.2 }), great: T('Inkwell', '+20% focus regen', { focusRegen: 0.2 }), spear: T('Inkwell', '+20% focus regen', { focusRegen: 0.2 }), daggers: T('Inkwell', '+25% focus regen', { focusRegen: 0.25 }), bow: T('Glyph-string', '+40% focus regen', { focusRegen: 0.4 }) },
    starfall: { sword: T('Starlit', '+5% crit', { crit: 0.05 }), great: T('Meteor', '+10% damage', {}, 'dmg10'), spear: T('Comet', '+5% crit, +0.4 m reach', { crit: 0.05, reach: 0.4 }), daggers: T('Shooting stars', '+7% crit', { crit: 0.07 }), bow: T('Falling star', '+5% crit, arcs on crits', { crit: 0.05 }, 'critArc') },
    emberite: { sword: T('Smouldering', 'burn +10%', { burn: 0.1 }), great: T('Ashfall', 'heavy hits set nearby foes burning', {}, 'emberGround'), spear: T('Firebrand', 'burn +15%', { burn: 0.15 }), daggers: T('Kindling', 'burn +8%, and it stacks', { burn: 0.08 }, 'burnStack'), bow: T('Fire arrows', 'burn +20%', { burn: 0.2 }) },
    rimesteel: { sword: T('Frostbite', 'chill lasts longer', { slow: 0.5 }), great: T('Glacier', 'heavy hits on chilled foes shatter 50% harder', {}, 'shatterK'), spear: T('Icicle', 'thrusts freeze deep (long chill)', { slow: 1.5 }), daggers: T('Cold snap', 'crits chill', {}, 'critChill'), bow: T('Frost arrows', 'arrows chill', { slow: 1 }) },
    saltglass: { sword: T('Glassedge', '+4% crit', { crit: 0.04 }), great: T('Splinter', 'crits break guards twice as fast', {}, 'critBreak'), spear: T('Long glass', '+0.5 m reach', { reach: 0.5 }), daggers: T('Shard', '+8% crit', { crit: 0.08 }), bow: T('Far sight', '+25% damage on shots past 12 m', {}, 'longShot') },
    electrum: { sword: T('Gilded', '+10% vs undead', { undead: 0.1 }), great: T('Bright', '+10% xp', { xp: 0.1 }), spear: T('Gilded', '+10% vs undead', { undead: 0.1 }), daggers: T('Coin-edge', '+8% xp & drops', { xp: 0.08 }), bow: T('Gilded', '+10% vs undead', { undead: 0.1 }) },
    blacksteel: { sword: T('Nightedge', '+5% crit', { crit: 0.05 }), great: T('Eclipse', '+10% damage', {}, 'dmg10'), spear: T('Nightpoint', '+5% crit', { crit: 0.05 }), daggers: T('Shade', '+6% crit', { crit: 0.06 }), bow: T('Black fletch', '+5% crit', { crit: 0.05 }) },
    mithril: { sword: T('Featherweight', '+6% attack speed', { speed: 0.06 }), great: T('Light', '+8% attack speed', { speed: 0.08 }), spear: T('Wind-reach', '+0.3 m reach', { reach: 0.3 }), daggers: T('Blur', '+8% attack speed', { speed: 0.08 }), bow: T('Swift draw', '+8% attack speed', { speed: 0.08 }) },
    bogiron: { sword: T('Rot', 'poison +3%', { poison: 0.03 }), great: T('Miasma', 'heavy hits leave a poison cloud', {}, 'poisonCloud'), spear: T('Barbed', 'poison +5%', { poison: 0.05 }), daggers: T('Venom', 'poison +6%', { poison: 0.06 }), bow: T('Bog arrows', 'poison +8%', { poison: 0.08 }) },
  };
  // ores: mined from veins (each region has its own mix), smelted at an anvil
  const ORES = {
    iron_ore: { name: 'Iron ore', g: '■', color: 0x9aa0a8 },
    copper: { name: 'Copper ore', g: '■', color: 0xd88a4a },
    coal: { name: 'Coal', g: '●', color: 0x4a4a52, fuel: true },
    tin: { name: 'Tin ore', g: '■', color: 0xc8ccc0 },
    mithril_ore: { name: 'Mithril ore', g: '◆', color: 0xd8f0f0 },
    silver_ore: { name: 'Silver ore', g: '■', color: 0xe8ecff },
    gold_ore: { name: 'Gold ore', g: '■', color: 0xffd060 },
    ember: { name: 'Emberite ore', g: '◆', color: 0xff7a3a },
    rime: { name: 'Rimesteel ore', g: '◆', color: 0xa8e0ff },
    saltc: { name: 'Salt crystal', g: '◇', color: 0xf4ecd8 },
    bog: { name: 'Bog-iron', g: '◆', color: 0x9aaa5a },
    dusk: { name: 'Duskglass shard', g: '◇', color: 0x8a6aff },
    star: { name: 'Starfall fragment', g: '✦', color: 0x9ae8ff },
    hide: { name: 'Wolf hide', g: '≈', color: 0x9a7a5a, mat: true },
  };
  // what each region's veins hold (weights) — every region is "the place you go for" something
  const VEINS = {
    vale: { iron_ore: 0.5, copper: 0.25, tin: 0.12, coal: 0.13 },
    high: { iron_ore: 0.3, copper: 0.22, tin: 0.12, silver_ore: 0.12, mithril_ore: 0.06, coal: 0.18 },
    frost: { rime: 0.45, silver_ore: 0.3, iron_ore: 0.18, mithril_ore: 0.07 },
    ash: { coal: 0.45, ember: 0.35, iron_ore: 0.2 },
    salt: { saltc: 0.45, gold_ore: 0.3, copper: 0.15, tin: 0.1 },
    mire: { bog: 0.5, coal: 0.2, iron_ore: 0.3 },
    dusk: { dusk: 0.5, silver_ore: 0.2, iron_ore: 0.3 },
  };
  // smelting: ore (+ coal as fuel) -> ingot; alloys take other ingots (ing)
  const SMELT = [
    { out: 'iron', ore: { iron_ore: 2, coal: 1 } }, { out: 'bronze', ore: { copper: 2, tin: 1, coal: 1 } }, { out: 'steel', ore: { coal: 2 }, ing: { iron: 2 } },
    { out: 'electrum', ore: { coal: 1 }, ing: { silver: 1, gold: 1 } }, { out: 'blacksteel', ore: { coal: 1 }, ing: { steel: 1, duskglass: 1 } }, { out: 'mithril', ore: { mithril_ore: 3, coal: 1 } },
    { out: 'silver', ore: { silver_ore: 2, coal: 1 } }, { out: 'gold', ore: { gold_ore: 2, coal: 1 } },
    { out: 'emberite', ore: { ember: 2, coal: 1 } }, { out: 'rimesteel', ore: { rime: 2, iron_ore: 1, coal: 1 } }, { out: 'saltglass', ore: { saltc: 3 } },
    { out: 'bogiron', ore: { bog: 2, coal: 1 } }, { out: 'duskglass', ore: { dusk: 3 } }, { out: 'starfall', ore: { star: 2, coal: 1 } },
  ];
  const RUNES = {
    ember: { name: 'Ember', g: '^', color: 0xff7a2a, adj: 'Searing', of: 'of Cinders', desc: 'Hits set foes burning (25% of hit over 3s).' },
    frost: { name: 'Frost', g: '*', color: 0x8ae0ff, adj: 'Rimed', of: 'of Ice', desc: 'Hits chill: foes move 40% slower for 2s.' },
    storm: { name: 'Storm', g: '!', color: 0xc08aff, adj: 'Crackling', of: 'of Storms', desc: '22% chance to arc lightning to 2 nearby foes.' },
    venom: { name: 'Venom', g: '~', color: 0x7aff5a, adj: 'Weeping', of: 'of Thorns', desc: 'Stacking poison: 8% of hit per tick for 4s.' },
    keen: { name: 'Keen', g: '/', color: 0xfff0a0, adj: 'Keen', of: 'of Edges', desc: '+10% critical chance.' },
    swift: { name: 'Swift', g: '>', color: 0x5affd0, adj: 'Quick', of: 'of Wind', desc: '+10% attack speed.' },
    ward: { name: 'Ward', g: '0', color: 0x5a8aff, adj: 'Warded', of: 'of the Wall', desc: 'Take 10% less damage.' },
    vigor: { name: 'Vigor', g: '+', color: 0xff6a6a, adj: 'Hale', of: 'of the Heart', desc: '+20 maximum health.' },
    thirst: { name: 'Thirst', g: '&', color: 0xd02040, adj: 'Thirsting', of: 'of the Leech', desc: 'Heal 3% of damage dealt.' },
  };
  const F = GW.Forge = { METALS, RUNES, ORES, VEINS, SMELT };
  F.canSmelt = (P, r) => Object.entries(r.ore).every(([k, n]) => ((P.inv.ores || {})[k] || 0) >= n) && Object.entries(r.ing || {}).every(([k, n]) => ((P.inv.ingots || {})[k] || 0) >= n);
  F.smelt = (P, r) => { if (!F.canSmelt(P, r)) return false; for (const [k, n] of Object.entries(r.ore)) P.inv.ores[k] -= n; for (const [k, n] of Object.entries(r.ing || {})) P.inv.ingots[k] -= n; P.inv.ingots[r.out] = (P.inv.ingots[r.out] || 0) + 1; return true; };
  F.needText = r => Object.entries(r.ore).map(([k, n]) => n + ' ' + ORES[k].name).concat(Object.entries(r.ing || {}).map(([k, n]) => n + ' ' + METALS[k].name + ' ingot')).join(' + ');

  // ---- tiers and where things come from ----
  // tier 1 common · 2 fine · 3 rare (region metals only drop in their own land) · 4 masterwork · 5 legendary (one guardian each)
  F.TIER = { iron: 1, bronze: 1, steel: 2, silver: 2, gold: 2, electrum: 3, emberite: 3, rimesteel: 3, saltglass: 3, bogiron: 3, mithril: 3, duskglass: 4, blacksteel: 4, starfall: 4, cinderheart: 5, rimefang: 5, mirethorn: 5, cragcrown: 5 };
  F.REGION_OF = { emberite: 'ash', rimesteel: 'frost', saltglass: 'salt', bogiron: 'mire', duskglass: 'dusk', mithril: 'high' };
  F.CRAFT_ONLY = { steel: 1, electrum: 1, blacksteel: 1 };            // alloys: made, never found
  F.BOSS_ONLY = { starfall: 'the Mire Warden' };                     // plus the legendaries
  // how good a find can be: by the level of the enemy or place, one step better for elites, vaults and hoards
  F.maxTier = (lvl, bonus) => Math.min(4, (lvl <= 2 ? 1 : lvl <= 4 ? 2 : lvl <= 7 ? 3 : 4) + (bonus || 0));
  F.dropMetals = (lvl, region, bonus) => Object.keys(METALS).filter(k => !METALS[k].legendary && !F.CRAFT_ONLY[k] && !F.BOSS_ONLY[k] && F.TIER[k] <= F.maxTier(lvl, bonus) && (!F.REGION_OF[k] || F.REGION_OF[k] === region));
  F.dropOres = (lvl, region) => { const V = VEINS[region] || VEINS.vale; return Object.keys(V).filter(k => k !== 'mithril_ore' || lvl >= 5); };

  F.TRAITS = TRAITS;
  F.weaponStats = function (w, level) {
    const m = METALS[w.metal];
    const s = { dmg: m.dmg * (1 + 0.08 * (level - 1)) * (1 + 0.08 * (w.up || 0)), crit: 0.05 + (m.crit || 0), speed: 1 + (m.speed || 0), undead: m.undead || 0, xp: m.xp || 0,
      focusRegen: 1 + (m.focus || 0), burn: m.burn || 0, slow: m.slow || 0, chain: 0, poison: m.poison || 0, ward: 0, vigor: 0, steal: 0 };
    const cols = [];
    for (const r of w.runes) {
      if (!r) continue; cols.push(RUNES[r].color);
      if (r === 'ember') s.burn += 0.25; if (r === 'frost') s.slow += 1; if (r === 'storm') s.chain += 0.22; if (r === 'venom') s.poison += 0.08;
      if (r === 'keen') s.crit += 0.1; if (r === 'swift') s.speed += 0.1; if (r === 'ward') s.ward += 0.1; if (r === 'vigor') s.vigor += 20; if (r === 'thirst') s.steal += 0.03;
    }
    const tr = w.cls && TRAITS[w.metal] && TRAITS[w.metal][w.cls];
    s.reach = 0; s.flags = {}; if (m.leg) s.flags[m.leg] = 1;
    if (tr) { for (const k in tr.add) s[k] = (s[k] || 0) + tr.add[k]; if (tr.flag) s.flags[tr.flag] = 1; if (tr.flag === 'dmg10') s.dmg *= 1.1; s.trait = tr; }
    const c = new THREE.Color(m.glow);
    if (cols.length) { c.setRGB(0, 0, 0); cols.forEach(h => c.add(new THREE.Color(h))); c.multiplyScalar(1 / cols.length); }
    s.trail = c.getHex(); s.glow = c.getHex(); s.trailParticles = cols.length > 0;
    return s;
  };
  const NOUN = { sword: 'Blade', great: 'Greatsword', spear: 'Spear', daggers: 'Daggers', bow: 'Bow' };
  F.weaponName = function (w) {
    const rs = w.runes.filter(Boolean), up = w.up ? ' +' + w.up : '';
    const m = METALS[w.metal].name, noun = NOUN[w.cls] || 'Blade';
    if (!rs.length) return 'Plain ' + m + ' ' + noun + up;
    const adj = RUNES[rs[0]].adj;
    const of = rs.length > 1 ? ' ' + RUNES[rs[rs.length - 1]].of : '';
    return adj + ' ' + m + ' ' + noun + up + of;
  };
  // upgrades +1..+5: iron ingots and shards; +4 and +5 also want steel; +3 opens a fourth rune socket
  F.UP_COST = [{ iron: 1, shards: 40 }, { iron: 2, shards: 80 }, { iron: 3, shards: 140 }, { iron: 4, shards: 220, steel: 1 }, { iron: 5, shards: 320, steel: 1 }];
  F.upCost = w => F.UP_COST[w.up || 0] || null;
  F.canUpgrade = (P, w) => { const c = F.upCost(w); if (!c) return false; const g = P.inv.ingots; return (g.iron || 0) >= c.iron && (P.inv.shards || 0) >= c.shards && (!c.steel || (g.steel || 0) >= c.steel); };
  F.upgrade = (P, w) => { if (!F.canUpgrade(P, w)) return false; const c = F.upCost(w), g = P.inv.ingots; g.iron -= c.iron; P.inv.shards -= c.shards; if (c.steel) g.steel -= c.steel; w.up = (w.up || 0) + 1; P.recalc(); return true; };

  // ---------------- 3D preview ----------------
  function View() {
    const sc = this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    this.rotY = 0.6; this.rotX = 0.2; this.zoom = 9.5; this.t = 0;
    const g = this.sword = new THREE.Group(); sc.add(g);
    this.mBlade = GW.mat({ id: ID.METAL, color: 0xc0c8d0, rim: 1.2 });
    this.mEdge = GW.mat({ id: ID.METAL, color: 0xffffff, rim: 1.5 });
    const mGrip = GW.mat({ id: ID.WOOD, color: 0x4a2a18, rim: 0.3 });
    this.mGuard = GW.mat({ id: ID.METAL, color: 0x8a7040, rim: 0.8 });
    // tapered blade
    const bg = new THREE.BoxGeometry(0.34, 3.2, 0.07, 1, 16, 1);
    const p = bg.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = (y + 1.6) / 3.2; let w = 1 - Math.pow(k, 3) * 0.95; p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * (1 - k * 0.5)); if (k > 0.98) p.setX(i, 0); }
    bg.computeVertexNormals(); bg.translate(0, 1.9, 0);
    this.blade = new THREE.Mesh(bg, this.mBlade); g.add(this.blade);
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.09), this.mEdge); fuller.position.y = 1.45; g.add(fuller);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 0.18), this.mGuard); guard.position.y = 0.3; g.add(guard);
    for (const sx of [-1, 1]) { const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), this.mGuard); tip.position.set(sx * 0.58, 0.3, 0); g.add(tip); }
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.8, 8), mGrip); grip.position.y = -0.15; g.add(grip);
    const pommel = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), this.mGuard); pommel.position.y = -0.62; g.add(pommel);
    g.position.y = -1.1;
    // orbiting rune glyphs
    this.orbit = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.06, 0), GW.mat({ id: ID.RUNE, color: 0xffffff, unlit: true }), 90);
    this.orbit.frustumCulled = false; sc.add(this.orbit);
    // backdrop: anvil glow floor
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 32).rotateX(-Math.PI / 2), GW.mat({ id: ID.GROUND, color: 0x3a2a20 }));
    floor.position.y = -2.0; sc.add(floor); this.floorM = floor;
    this.lights = [
      { p: new THREE.Vector4(2.5, 1.5, 3, 12), c: new THREE.Color(1.0, 0.55, 0.25).multiplyScalar(1.4) },
      { p: new THREE.Vector4(-3, 3, -1, 12), c: new THREE.Color(0.35, 0.45, 0.8) },
      { p: new THREE.Vector4(0, -1.5, 1.5, 6), c: new THREE.Color(1.0, 0.35, 0.1) },
    ];
    this.runes = []; this.metal = 'iron';
  }
  // ---- armour pieces for the preview: shaped so the source-style bands read (rings round helms, stripes down limbs) ----
  let PM = new THREE.MeshBasicMaterial();   // set to the piece's own material before each build
  const LA = (pts, seg) => new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg || 28);
  const add = (g, geo, x, y, z, rx, ry, rz, sx, sy, sz) => { const m = new THREE.Mesh(geo, PM); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); if (sx) m.scale.set(sx, sy || sx, sz || sx); g.add(m); return m; };
  // the Blender pieces actually worn for this gear (armor.glb, tagged arm__<Bone>__<piece>__<key>), centred and scaled to fill the view
  const FIXED = {};
  function fixedMat(mn) { return FIXED[mn] || (FIXED[mn] = mn === 'trim' ? GW.mat({ id: ID.METAL, color: 0xc8a050, rim: 0.6, side: THREE.DoubleSide })
    : mn === 'leather' ? GW.mat({ id: ID.LEATHER, color: 0x5a3c24, side: THREE.DoubleSide }) : mn === 'cloth' ? GW.mat({ id: ID.TABARD, color: 0x2c3240, side: THREE.DoubleSide })
    : GW.mat({ id: ID.VOID, color: 0, unlit: true, side: THREE.DoubleSide })); }
  function blenderPiece(slot, key) {
    const AR = GW.Assets.gltf.armor; if (!AR) return null;
    const it = GW.Knight.item(key), look = (it && it.look) || key, want = slot === 'cloak' ? ['cloak', look] : [look];
    const g = new THREE.Group(); AR.scene.updateMatrixWorld(true);
    AR.scene.traverse(o => { if (!o.isMesh) return;
      const nm = (o.name.startsWith('arm__') ? o.name : (o.parent && o.parent.name) || '').split('__');
      if (nm[0] !== 'arm' || !nm[3] || !want.includes(nm[3].replace(/[._]\d+$/, ''))) return;
      const mn = (o.material.name || '').replace(/\.\d+$/, ''), own = mn === 'main' || mn === 'plate' || mn === 'plateDark';
      const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); g.add(new THREE.Mesh(geo, own ? PM : fixedMat(mn))); });
    if (!g.children.length) return null;
    const box = new THREE.Box3().setFromObject(g), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = 3.6 / Math.max(sz.x, sz.y, sz.z, 0.05);
    g.children.forEach(m => { m.geometry.translate(-c.x, -c.y, -c.z); m.geometry.scale(k, k, k); });
    return g;
  }
  function buildPiece(slot, key) {
    const bp = blenderPiece(slot, key); if (bp) return bp;
    const g = new THREE.Group();
    if (slot === 'helm') {
      if (key === 'coif' || key === 'circlet') { add(g, LA([[0, 1.55], [0.45, 1.5], [0.78, 1.25], [0.9, 0.85], [0.92, 0.3], [0.88, -0.1]])); add(g, LA([[0.86, -0.05], [1.2, -0.6], [1.7, -1.3], [1.85, -1.45]]));
        if (key === 'circlet') add(g, new THREE.TorusGeometry(0.93, 0.07, 8, 32), 0, 0.45, 0, Math.PI / 2); }
      else if (key === 'hood') { add(g, new THREE.ConeGeometry(0.95, 2.4, 28, 8, true), 0, 0.9, -0.2, -0.3); add(g, LA([[0.85, -0.2], [1.3, -0.8], [1.6, -1.2]])); }
      else { const top = key === 'greathelm' ? 1.35 : 1.15; add(g, LA([[0, top], [0.5, top - 0.03], [0.85, top - 0.2], [0.98, top - 0.55], [1.0, 0], [0.97, -0.7], [0.88, -0.95]]));
        if (key === 'sallet') add(g, new THREE.ConeGeometry(1.05, 0.9, 28, 3, true), 0, -0.4, -0.35, -0.5);
        add(g, new THREE.BoxGeometry(1.4, 0.12, 0.2), 0, 0.25, 0.95);
        if (key === 'horned') for (const sx of [1, -1]) add(g, new THREE.ConeGeometry(0.25, 1.4, 12, 4), sx * 1.05, 1.0, 0, 0, 0, -sx * 0.9); }
    } else if (slot === 'shoulders') {
      for (const sx of [1, -1]) { const cap = new THREE.SphereGeometry(0.9, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55); add(g, cap, sx * 1.15, 0.3, 0, 0, 0, sx * 0.35, 1.1, 0.85, 1.0);
        for (let k = 1; k <= 3; k++) add(g, new THREE.CylinderGeometry(0.92 - k * 0.04, 0.98 - k * 0.04, 0.22, 28, 1, true), sx * (1.15 + k * 0.08), 0.15 - k * 0.27, 0, 0, 0, sx * 0.35);
        if (key === 'bonespaulders') add(g, new THREE.ConeGeometry(0.16, 0.9, 10), sx * 1.15, 1.2, 0, 0, 0, -sx * 0.4); }
    } else if (slot === 'chest') {
      const skirt = key === 'hauberk' || key === 'mithrilmail' ? -2.1 : key === 'leather' ? -1.3 : -1.6;
      add(g, LA([[0.55, 1.7], [1.05, 1.55], [1.25, 1.1], [1.2, 0.3], [1.0, -0.4], [1.05, -0.9], [1.15, skirt]]), 0, 0, 0, 0, 0, 0, 1, 1, 0.72);
      for (const sx of [1, -1]) add(g, new THREE.CylinderGeometry(0.34, 0.4, 0.9, 20, 3, true), sx * 1.25, 1.15, 0, 0, 0, sx * 0.6);
    } else if (slot === 'gloves') {
      for (const sx of [1, -1]) { const h = new THREE.Group(); h.position.x = sx * 0.85; h.rotation.z = sx * 0.12; g.add(h);
        add(h, LA([[0.42, 1.4], [0.46, 0.9], [0.4, 0.3], [0.34, 0.0]], 24));
        add(h, new THREE.BoxGeometry(0.7, 0.75, 0.32, 3, 4, 2), 0, -0.4, 0);
        for (let f = 0; f < 4; f++) add(h, new THREE.CylinderGeometry(0.075, 0.08, 0.55, 10, 3), -0.25 + f * 0.165, -1.05, 0);
        add(h, new THREE.CylinderGeometry(0.08, 0.09, 0.45, 10, 3), sx * 0.42, -0.45, 0.05, 0, 0, sx * 0.8); }
    } else if (slot === 'legs') {
      add(g, LA([[0.95, 1.9], [1.05, 1.5], [1.1, 1.2]], 28), 0, 0, 0, 0, 0, 0, 1, 1, 0.7);
      for (const sx of [1, -1]) { add(g, LA([[0.5, 1.3], [0.48, 0.6], [0.4, 0.0], [0.36, -0.15]], 22), sx * 0.52, 0, 0);
        add(g, LA([[0.36, -0.2], [0.37, -0.8], [0.3, -1.5], [0.27, -1.9]], 22), sx * 0.52, 0, 0);
        if (key === 'greaves') add(g, new THREE.SphereGeometry(0.33, 18, 10), sx * 0.52, -0.12, 0.12); }
    } else if (slot === 'boots') {
      for (const sx of [1, -1]) { add(g, LA([[0.36, 1.1], [0.37, 0.5], [0.4, -0.2]], 22), sx * 0.6, 0, 0);
        const foot = new THREE.BoxGeometry(0.62, 0.45, 1.5, 3, 2, 6); if (key === 'sabatons') { const p = foot.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.4) p.setX(i, p.getX(i) * (1 - (p.getZ(i) - 0.4) * 0.8)); foot.computeVertexNormals(); }
        add(g, foot, sx * 0.6, -0.42, 0.45); }
    } else if (slot === 'cloak') {
      const c = new THREE.CylinderGeometry(0.9, 1.7, 3.4, 32, 10, true, Math.PI * 0.6, Math.PI * 0.8); const p = c.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + Math.sin(p.getX(i) * 4) * 0.12 * (1.7 - y) / 3.4); } c.computeVertexNormals(); add(g, c, 0, 0, 0);
      add(g, new THREE.TorusGeometry(0.85, 0.12, 8, 24, Math.PI), 0, 1.7, 0, Math.PI / 2, 0, Math.PI);
    }
    return g;
  }
  // the weapon actually in hand, built from the same parts as in play, stood upright and scaled to fill the view
  View.prototype.setWeapon = function (cls, metal) {
    const key = cls + ':' + metal; if (this._wk === key) return; this._wk = key;
    if (this.wpn) { this.sword.remove(this.wpn); this.wpn = null; }
    const M = METALS[metal] || METALS.iron, sm = { blade: GW.mat({ id: ID.METAL, color: M.color, rim: 1.0 }), hilt: GW.mat({ id: ID.LEATHER, color: 0x4a3020 }), guard: GW.mat({ id: ID.METAL, color: 0xc8a050, rim: 0.6 }), shield: GW.mat({ id: ID.PLATE, color: 0x8a909c }), shieldRim: GW.mat({ id: ID.METAL, color: 0xc8a050 }) };
    sm.edge = sm.blade;
    let b; try { b = GW.Arms.build(sm, cls || 'sword'); } catch (err) { return; }
    const g = new THREE.Group(); if (b.right) { b.right.rotation.x = -Math.PI / 2; g.add(b.right); }
    if (b.left) { b.left.rotation.x = -Math.PI / 2; b.left.position.x = cls === 'bow' ? 0 : 0.55; if (cls === 'bow') { if (b.right) b.right.visible = false; } g.add(b.left); }
    const box = new THREE.Box3().setFromObject(g), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = 3.4 / Math.max(sz.y, sz.x, 0.3);
    g.scale.setScalar(k); g.position.set(-c.x * k, -c.y * k + 1.7, -c.z * k);
    this.sword.children.forEach(ch => { if (ch !== g) ch.visible = false; }); this.sword.add(g); this.wpn = g;
  };
  View.prototype.setPiece = function (slot, key) {
    if (this.piece) { this.scene.remove(this.piece); this.piece = null; }
    this.mode = slot || 'weapon'; this.sword.visible = !slot;
    if (slot && key && key !== 'none') { { const it = GW.Knight.item(key), f = (G.player.inv.aforge || {})[key], c = new THREE.Color(it.color || 0x888888); if (f && f.metal && f.metal !== 'iron' && GW.Knight.forgeable(it)) c.lerp(new THREE.Color(METALS[f.metal].color), 0.65);
      PM = GW.mat({ id: it.set === ID.BODY ? ID.LEATHER : it.set, color: c.getHex(), rim: 0.6, spec: it.set === ID.PLATE ? 1.4 : 0, side: THREE.DoubleSide }); }
      this.piece = buildPiece(slot, key); this.piece.scale.setScalar(0.7); this.piece.position.y = 0.55; this.scene.add(this.piece); }
  };
  View.prototype.set = function (metal, runes) {
    this.metal = metal; this.runes = runes.filter(Boolean);
    const m = METALS[metal];
    this.mBlade.uniforms.uColor.value.set(m.color);
    const s = F.weaponStats({ metal, runes }, 1);
    this.glow = new THREE.Color(s.glow);
    this.mBlade.uniforms.uEmissive.value.copy(this.glow).multiplyScalar(this.runes.length ? 0.18 : 0.04);
    this.mEdge.uniforms.uEmissive.value.copy(this.glow).multiplyScalar(this.runes.length ? 0.6 : 0.1);
  };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
  View.prototype.update = function (dt, w, h, rect) {
    this.t += dt;
    if (!this.dragging) this.rotY += dt * 0.35;
    this.sword.rotation.set(this.rotX, this.rotY, 0.35, 'XYZ'); if (this.piece) this.piece.rotation.set(this.rotX * 0.6, this.rotY, 0, 'XYZ');
    this.floorM && (this.floorM.visible = false);
    this.cam.aspect = w / h; this.cam.fov = w < h ? 48 : 35; this.cam.updateProjectionMatrix();
    this.cam.position.set(0, 0.6, this.zoom); this.cam.lookAt(0, 0.6, 0);
    if (rect) this.cam.setViewOffset(w, h, w / 2 - rect.cx, h / 2 - rect.cy, w, h); else this.cam.clearViewOffset();
    // orbiting glyphs: rune count * 30
    const n = this.runes.length * 30;
    for (let i = 0; i < 90; i++) {
      if (i >= n) { _m.makeScale(0, 0, 0); this.orbit.setMatrixAt(i, _m); continue; }
      const r = this.runes[Math.floor(i / 30)], k = i % 30;
      const yy = -0.4 + (k / 30) * 3.6, a = this.t * (1.6 + (i % 3) * 0.3) + k * 2.4 + Math.floor(i / 30) * 2.1;
      const rad = 0.42 + 0.12 * Math.sin(k * 1.7 + this.t);
      _v.set(Math.cos(a) * rad, yy, Math.sin(a) * rad).applyEuler(this.sword.rotation).add(this.sword.position);
      _m.compose(_v, _q, _s.setScalar(0.9 + 0.6 * Math.sin(this.t * 4 + k)));
      this.orbit.setMatrixAt(i, _m); this.orbit.setColorAt(i, _c.set(RUNES[r].color));
    }
    this.orbit.instanceMatrix.needsUpdate = true; if (this.orbit.instanceColor) this.orbit.instanceColor.needsUpdate = true;
    // lights into the shared uniforms
    const LU = GW.LU;
    this.lights.forEach((l, i) => { LU.uLP.value[i].copy(l.p); LU.uLC.value[i].copy(l.c); });
    let n2 = this.lights.length;
    if (this.runes.length) { LU.uLP.value[n2].set(0, 0.6, 0.8, 5); LU.uLC.value[n2].copy(this.glow).multiplyScalar(0.8 + 0.3 * Math.sin(this.t * 3)); n2++; }
    LU.uLN.value = n2;
  };

  // ---------------- forge panel ----------------
  const UIF = F.UI = {};
  let G = null, view = null, sel = null;
  UIF.open = function (game) {
    G = game; view = view || new View();
    sel = G.player.weapon.metal;
    document.getElementById('forge').classList.remove('hidden');
    F.render();
    GWAudio.sfx('anvil');
  };
  UIF.close = function () { document.getElementById('forge').classList.add('hidden'); if (G) G.closeForge(); };
  UIF.view = () => view;
  UIF.isOpen = () => !document.getElementById('forge').classList.contains('hidden');
  F.freeRect = function () {
    const W = window.innerWidth, H = window.innerHeight;
    const side = document.getElementById('f-side').getBoundingClientRect();
    const top = document.getElementById('f-metals').getBoundingClientRect().bottom;
    if (W <= 640) return { cx: W / 2, cy: (top + side.top) / 2 };
    return { cx: side.left / 2, cy: (top + H - 26) / 2 };
  };

  const K = () => GW.Knight;
  let asel = null;
  function armorPanel(slot) {
    const P = G.player, Kn = K(), key = P.gear[slot], it = Kn.GEAR[slot][key], none = key === 'none', f = none ? null : Kn.pieceForge(P, key);
    const hex = c => '#' + c.toString(16).padStart(6, '0');
    document.getElementById('f-name').textContent = 'CRAFT · ' + (none ? it.name : Kn.pieceName(P, key));
    // runes into the piece
    const rr = document.getElementById('f-runes'); rr.innerHTML = '';
    Object.keys(RUNES).forEach(k => { const Rn = RUNES[k], n = P.inv.runes[k] || 0, ar = Kn.ARMOR_RUNE[k];
      const b = document.createElement('button'); b.className = 'chip rune' + (n && f && f.runes.length ? '' : ' off');
      b.innerHTML = `<span style="color:${hex(Rn.color)}">${Rn.g}</span>` + (n ? `<span class="n">${n}</span>` : '');
      b.onclick = () => { if (!f || !f.runes.length) { G.ui.toast(none ? 'Wear a piece first' : 'This piece takes no runes', 1.4); return; } if (!n) { G.ui.toast('You have no ' + Rn.name + ' rune yet', 1.2); return; }
        const i = f.runes.indexOf(null); if (i < 0) { G.ui.toast('All slots are full: tap a slot to free it', 1.4); return; }
        f.runes[i] = k; P.inv.runes[k]--; GWAudio.sfx('socket'); P.recalc(); G.save(); F.render(); };
      tip(b, Rn.name + ' rune in armour\n' + (ar ? ar[0] : '') + '\nowned: ' + n); rr.appendChild(b); });
    // metals
    const mm = document.getElementById('f-metals'); mm.innerHTML = '';
    if (!f || !Kn.forgeable(it)) { const d = document.createElement('span'); d.className = 'chip off'; d.textContent = none ? 'nothing worn' : 'leather and cloth take no metal'; mm.appendChild(d); }
    else { if (!asel || asel.key !== key) asel = { key, m: f.metal };
      Object.keys(METALS).forEach(k => { const M = METALS[k]; if (M.legendary) return; const n = k === 'iron' ? '∞' : (P.inv.ingots[k] || 0), owned = k === 'iron' || n >= 2 || k === f.metal;
        const b = document.createElement('button'); b.className = 'chip' + (k === asel.m ? ' sel' : '') + (owned ? '' : ' off');
        b.innerHTML = `<span style="color:${hex(M.color)}">${M.glyph}</span> ${k === f.metal ? 'as forged' : M.name}` + (k !== f.metal && k !== 'iron' ? `<span class="n">${n}</span>` : '');
        b.onclick = () => { asel.m = k; GWAudio.sfx('ui'); F.render(); };
        const tr = Kn.METAL_TRAIT[k]; tip(b, M.name + ' armour\nprotection ×' + Kn.METAL_ARMOR(k).toFixed(2) + (tr ? '\n◈ ' + tr[0] + ': ' + tr[1] : '')); mm.appendChild(b); }); }
    // the pieces you own for this slot
    const fa = document.getElementById('f-arms'); fa.innerHTML = '';
    for (const k of Object.keys(Kn.GEAR[slot])) { if (k !== 'none' && !P.inv.armor[k]) continue; const g2 = Kn.GEAR[slot][k];
      const b = document.createElement('button'); b.className = 'chip' + (k === key ? ' sel' : ''); b.innerHTML = `<span style="color:${hex(g2.color || 0x6b7385)}">${Kn.pattern(g2.set)}</span> ${k === 'none' ? g2.name : Kn.pieceName(P, k)}`;
      b.onclick = () => { P.gear[slot] = k; Kn.dress(P); P.recalc(); GWAudio.sfx('block'); G.save(); F.render(); }; fa.appendChild(b); }
    // sockets
    const ss = document.getElementById('f-slots'); ss.innerHTML = '';
    (f ? f.runes : []).forEach((r, i) => { const d = document.createElement('div'); d.className = 'slot' + (r ? ' full' : '');
      if (r) { d.textContent = RUNES[r].g; d.style.color = hex(RUNES[r].color); d.style.borderColor = d.style.color; } else d.textContent = '+';
      d.onclick = () => { if (!r) return; P.inv.runes[r] = (P.inv.runes[r] || 0) + 1; f.runes[i] = null; GWAudio.sfx('ui'); P.recalc(); G.save(); F.render(); };
      if (r) tip(d, RUNES[r].name + ': ' + (Kn.ARMOR_RUNE[r] || [''])[0] + '\ntap: take out'); ss.appendChild(d); });
    // stats, as forged and as it would be in the chosen metal
    const lines = [];
    if (none) lines.push(it.desc);
    else { const now = Kn.pieceStats(P, key), want = asel && f.metal !== asel.m ? (() => { const o = f.metal; f.metal = asel.m; const s2 = Kn.pieceStats(P, key); f.metal = o; return s2; })() : null;
      lines.push(`Metal: <b>${f.metal ? METALS[f.metal].name : '—'}</b>   tier ${it.tier}`);
      lines.push(`Armour: <b>${now.armor}</b>` + (want ? (want.armor > now.armor ? ` <span style="color:#7fcf6a">▲${(want.armor - now.armor).toFixed(1)}</span>` : ` <span style="color:#e0484a">▼${(now.armor - want.armor).toFixed(1)}</span>`) : ''));
      if (now.hp) lines.push('Health +' + now.hp); if (now.crit) lines.push('Critical +' + Math.round(now.crit * 100) + '%'); if (now.move) lines.push('Move speed ' + (now.move > 0 ? '+' : '') + Math.round(now.move * 100) + '%');
      if (now.stam) lines.push('Stamina regen +' + Math.round(now.stam * 100) + '%'); if (now.focus) lines.push('Focus regen +' + Math.round(now.focus * 100) + '%'); if (now.ward) lines.push('Damage taken -' + Math.round(now.ward * 100) + '%');
      const tr = f.metal && Kn.METAL_TRAIT[f.metal]; if (tr) lines.push(`<span style="color:#ffd88a">◈ ${tr[0]}</span> <span style="color:#b8b0a0">${tr[1]}</span>`);
      for (const r of f.runes) if (r) lines.push(`<span style="color:${hex(RUNES[r].color)}">${RUNES[r].g}</span> ${Kn.ARMOR_RUNE[r][0]}`);
      lines.push(`<span style="color:#8a90a0">${it.desc}</span>`);
      lines.push(`Sockets: ${f.runes.filter(Boolean).length} / ${f.runes.length}`); }
    document.getElementById('f-stats').innerHTML = lines.join('\n');
    const tb = document.getElementById('f-temper'), can = f && asel && asel.m !== f.metal && (asel.m === 'iron' || (P.inv.ingots[asel.m] || 0) >= 2) && (P.inv.shards || 0) >= 30;
    tb.disabled = !can; tb.textContent = f && Kn.forgeable(it) ? (asel && asel.m !== f.metal ? 'Reforge in ' + METALS[asel.m].name : 'Pick a metal to reforge') : 'Nothing to reforge';
  }
  F.armorTemper = function () { const P = G.player, Kn = K(), slot = F.tab, key = P.gear[slot]; if (!asel || key === 'none') return false; const f = Kn.pieceForge(P, key);
    if (asel.m === f.metal || (P.inv.shards || 0) < 30) return false; if (asel.m !== 'iron') { if ((P.inv.ingots[asel.m] || 0) < 2) return false; P.inv.ingots[asel.m] -= 2; }
    P.inv.shards -= 30; f.metal = asel.m; Kn.dress(P); P.recalc(); G.save(); return true; };
  F.render = function () {
    const T = F.tab || 'weapon', P = G.player;
    document.querySelectorAll('#f-tabs .bt').forEach(b => b.classList.toggle('on', b.dataset.t === T));
    document.getElementById('f-up').style.display = T === 'weapon' ? '' : 'none';
    document.getElementById('f-msec').textContent = T === 'weapon' ? 'Blade metal: 1 ingot to reforge' : 'Metal of the armour: 2 ingots + 30 ◈ to reforge';
    document.getElementById('f-asec').textContent = T === 'weapon' ? 'On the anvil' : K().SLOT_NAME[T] + ' you own (tap to wear)';
    if (view) { view.setPiece(T === 'weapon' ? null : T, T === 'weapon' ? null : G.player.gear[T]); if (T === 'weapon') view.setWeapon(G.player.weapon.cls || GW.Arms.curKey(G.player), sel || G.player.weapon.metal); }
    if (T !== 'weapon') armorPanel(T);
    else {
    const w = P.weapon; document.getElementById('f-temper').textContent = 'Temper blade';
    document.getElementById('f-name').textContent = (GW.Arms.cur(P).name + ' · ') + F.weaponName({ metal: sel, runes: w.runes, up: w.up, cls: w.cls });
    // runes
    const rr = document.getElementById('f-runes'); rr.innerHTML = '';
    Object.keys(RUNES).forEach(k => {
      const R = RUNES[k], n = P.inv.runes[k] || 0;
      const b = document.createElement('button'); b.className = 'chip rune' + (n ? '' : ' off');
      b.innerHTML = `<span style="color:#${R.color.toString(16).padStart(6, '0')}">${R.g}</span>` + (n ? `<span class="n">${n}</span>` : '');
      b.onclick = () => { if (!n) { G.ui.toast('You have no ' + R.name + ' rune yet', 1.2); return; } const i = w.runes.indexOf(null); if (i < 0) { G.ui.toast('All slots are full: tap a slot to free it', 1.4); return; }
        w.runes[i] = k; P.inv.runes[k]--; GWAudio.sfx('socket'); P.recalc(); G.onSocket(); F.render(); };
      tip(b, R.name + ' rune  ' + R.g + '\n' + R.desc + '\nowned: ' + n);
      rr.appendChild(b);
    });
    // metals
    const mm = document.getElementById('f-metals'); mm.innerHTML = '';
    Object.keys(METALS).forEach(k => {
      const M = METALS[k], n = k === 'iron' ? '∞' : (P.inv.ingots[k] || 0);
      if (M.legendary && !n && k !== w.metal) return;   // legendaries only appear once a guardian has given you one
      const owned = k === 'iron' || n > 0 || k === w.metal;
      const b = document.createElement('button'); b.className = 'chip' + (k === sel ? ' sel' : '') + (owned ? '' : ' off');
      b.innerHTML = `<span style="color:#${M.color.toString(16).padStart(6, '0')}">${M.glyph}</span> ${k === w.metal ? 'as forged' : M.name}` + (k !== w.metal && k !== 'iron' ? `<span class="n">${n}</span>` : '');
      b.onclick = () => { sel = k; GWAudio.sfx('ui'); F.render(); };
      { const tr = TRAITS[k] && TRAITS[k][w.cls]; tip(b, M.name + '\nbase damage ' + M.dmg + '\n' + M.desc + (tr ? '\nin your ' + (NOUN[w.cls] || 'blade').toLowerCase() + ': ' + tr.t + ' · ' + tr.d : '') + (k === 'iron' ? '' : '\ningots: ' + n)); }
      mm.appendChild(b);
    });
    // slots
    const ss = document.getElementById('f-slots'); ss.innerHTML = '';
    w.runes.forEach((r, i) => {
      const d = document.createElement('div'); d.className = 'slot' + (r ? ' full' : '');
      if (r) { d.textContent = RUNES[r].g; d.style.color = '#' + RUNES[r].color.toString(16).padStart(6, '0'); d.style.borderColor = d.style.color; }
      else d.textContent = '+';
      d.onclick = () => { if (!r) return; P.inv.runes[r] = (P.inv.runes[r] || 0) + 1; w.runes[i] = null; GWAudio.sfx('ui'); P.recalc(); F.render(); };
      if (r) tip(d, RUNES[r].name + '\n' + RUNES[r].desc + '\ntap: take out');
      ss.appendChild(d);
    });
    // stats
    const s = F.weaponStats({ metal: sel, runes: w.runes, up: w.up, cls: w.cls }, P.level), cur = F.weaponStats(w, P.level);
    const diff = (a, b, f) => a === b ? '' : (a > b ? ` <span style="color:#7fcf6a">▲${f(a - b)}</span>` : ` <span style="color:#e0484a">▼${f(b - a)}</span>`);
    const pct = v => Math.round(v * 100) + '%';
    const lines = [
      `Metal: <b>${METALS[sel].name}</b>`,
      `Damage: <b>${s.dmg.toFixed(1)}</b>${diff(+s.dmg.toFixed(1), +cur.dmg.toFixed(1), v => v.toFixed(1))}`,
      `Critical: <b>${pct(s.crit)}</b>   Speed: <b>${pct(s.speed)}</b>`,
      `Runes: ${w.runes.filter(Boolean).length} / ${w.runes.length}   Upgrade: +${w.up || 0}`,
    ];
    if (s.burn) lines.push('Burn ' + pct(s.burn) + ' of each hit over 3s');
    if (s.slow) lines.push('Chill: slows 40% for 2s');
    if (s.chain) lines.push('Arc lightning ' + pct(s.chain) + ' chance');
    if (s.poison) lines.push('Poison ' + pct(s.poison) + ' per tick, stacks');
    if (s.ward) lines.push('Damage taken -' + pct(s.ward));
    if (s.vigor) lines.push('Max health +' + s.vigor);
    if (s.steal) lines.push('Life steal ' + pct(s.steal));
    if (s.undead) lines.push('+' + pct(s.undead) + ' vs undead');
    if (s.xp) lines.push('+' + pct(s.xp) + ' xp & drops');
    if (s.focusRegen > 1) lines.push('Focus regen +' + pct(s.focusRegen - 1));
    if (s.trait) lines.push(`<span style="color:#ffd88a">◈ ${s.trait.t}</span> <span style="color:#b8b0a0">(${METALS[sel].name} in a ${(NOUN[w.cls] || 'blade').toLowerCase()}): ${s.trait.d}</span>`);
    document.getElementById('f-stats').innerHTML = lines.join('\n');
    const tb = document.getElementById('f-temper');
    const can = sel !== w.metal && (sel === 'iron' || (P.inv.ingots[sel] || 0) > 0);
    tb.disabled = !can;
    tb.textContent = sel === w.metal ? 'Blade is tempered' : can ? 'Reforge in ' + METALS[sel].name + (sel === 'iron' ? '' : ' (1 ingot)') : 'Need a ' + METALS[sel].name + ' ingot';
    view.set(sel, w.runes);
    // which carried weapon is on the anvil
    const fa = document.getElementById('f-arms'); if (fa) { fa.innerHTML = ''; const ar = GW.Arms.ensure(P);
      ar.set.forEach((k, i) => { if (!k) return; const C = GW.Arms.CLS[k], b = document.createElement('button'); b.className = 'chip' + (ar.act === i ? ' sel' : '');
        b.innerHTML = `<span style="color:${C.col}">${C.g}</span> ${C.name}`; b.onclick = () => { if (ar.act === i) return; ar.act = i; GW.Knight.dress(P); P.recalc(); sel = P.weapon.metal; GWAudio.sfx('ui'); G.ui.refreshArms && G.ui.refreshArms(); F.render(); }; fa.appendChild(b); }); }
    // upgrade
    const ub = document.getElementById('f-up'); if (ub) { const c = F.upCost(w), ok = F.canUpgrade(P, w), g = P.inv.ingots;
      ub.disabled = !ok;
      ub.innerHTML = !c ? 'Fully upgraded (+5)' : `Upgrade to +${(w.up || 0) + 1}<br><small>${g.iron || 0}/${c.iron} iron ingots · ${P.inv.shards || 0}/${c.shards} ◈${c.steel ? ` · ${g.steel || 0}/${c.steel} steel` : ''}${(w.up || 0) + 1 === 3 ? ' · opens a 4th socket' : ''}</small>`; }
    }
    // smelting
    const sm = document.getElementById('f-smelt'); if (sm) { sm.innerHTML = '';
      const ores = P.inv.ores || {}, hex = c => '#' + c.toString(16).padStart(6, '0');
      for (const r of SMELT) {
        const M = METALS[r.out], ok = F.canSmelt(P, r);
        const ingH = P.inv.ingots || {}, need = Object.entries(r.ore).map(([k, n]) => `<span style="color:${hex(ORES[k].color)}">${ORES[k].g}</span>${(ores[k] || 0)}/${n}`).concat(Object.entries(r.ing || {}).map(([k, n]) => `<span style="color:${hex(METALS[k].color)}">${METALS[k].glyph}</span>${(ingH[k] || 0)}/${n}`)).join(' ');
        const b = document.createElement('button'); b.className = 'chip smelt' + (ok ? '' : ' off');
        b.innerHTML = `${need} → <span style="color:${hex(M.color)}">${M.glyph}</span> ${M.name}`;
        b.onclick = () => { if (!F.smelt(P, r)) { G.ui.toast('Not enough: ' + F.needText(r), 1.8); return; }
          GWAudio.sfx('anvil'); G.ui.toast(`<span style="color:${hex(M.color)}">${M.glyph}</span> ${M.name} ingot smelted`, 1.6); G.save(); F.render(); };
        tip(b, M.name + ' ingot' + (F.CRAFT_ONLY[r.out] ? ' (alloy)' : '') + ' · tier ' + F.TIER[r.out] + '\n' + M.desc + '\nneeds ' + F.needText(r));
        sm.appendChild(b);
      } }
    // armour: crafted at the anvil from ingots, hides and shards
    const ar2 = document.getElementById('f-armor'); if (ar2) { ar2.innerHTML = '';
      const K = GW.Knight, hex = c => '#' + c.toString(16).padStart(6, '0'), have = k => k === 'shards' ? (P.inv.shards || 0) : k === 'hide' ? ((P.inv.ores || {}).hide || 0) : ((P.inv.ingots || {})[k] || 0);
      for (const k in K.RECIPES) { const sl = K.SLOTS.find(q => K.GEAR[q][k]); if (F.tab && F.tab !== 'weapon' && sl !== F.tab) continue; const it = K.GEAR[sl][k], rc = K.RECIPES[k], owned = !!P.inv.armor[k], ok = !owned && Object.entries(rc).every(([m, n]) => have(m) >= n);
        const need = Object.entries(rc).map(([m, n]) => { const g = m === 'shards' ? '◈' : m === 'hide' ? '≈' : METALS[m].glyph, c = m === 'shards' ? 0x9fd8ff : m === 'hide' ? 0x9a7a5a : METALS[m].color; return `<span style="color:${hex(c)}">${g}</span>${have(m)}/${n}`; }).join(' ');
        const b = document.createElement('button'); b.className = 'chip smelt' + (ok ? '' : ' off') + (owned ? ' sel' : '');
        b.innerHTML = owned ? `<span style="color:${hex(it.color)}">${K.pattern(it.set)}</span> ${it.name} ✓` : `${need} → <span style="color:${hex(it.color)}">${K.pattern(it.set)}</span> ${it.name}`;
        b.onclick = () => { if (owned) return; if (!ok) { G.ui.toast('Not enough for the ' + it.name, 1.6); return; }
          for (const [m, n] of Object.entries(rc)) { if (m === 'shards') P.inv.shards -= n; else if (m === 'hide') P.inv.ores.hide -= n; else P.inv.ingots[m] -= n; }
          P.inv.armor[k] = 1; GWAudio.sfx('anvil'); G.ui.toast(`<span style="color:${hex(it.color)}">${K.pattern(it.set)}</span> ${it.name} crafted · wear it from the Gear screen (C)`, 2.6); G.save(); F.render(); };
        tip(b, it.name + ' · ' + sl + ' · tier ' + it.tier + (it.crafted ? ' (crafted only)' : '') + '\narmour ' + it.armor + (it.hp ? ', +' + it.hp + ' health' : '') + '\n' + it.desc);
        ar2.appendChild(b); } }
  };
  function tip(el, text) {
    const t = document.getElementById('f-tip');
    el.onmouseenter = (e) => { t.textContent = text; t.classList.remove('hidden'); const r = el.getBoundingClientRect(); t.style.left = Math.min(window.innerWidth - 210, r.left) + 'px'; t.style.top = (r.bottom + 4) + 'px'; };
    el.onmouseleave = () => t.classList.add('hidden');
  }

  UIF.init = function () {
    document.getElementById('f-close').onclick = () => UIF.close();
    { const head = document.querySelector('#forge .f-head'), tabs = document.createElement('div'); tabs.id = 'f-tabs';
      tabs.innerHTML = ['weapon'].concat(GW.Knight.SLOTS).map(t => `<button class="bt" data-t="${t}">${t === 'weapon' ? 'Weapon' : GW.Knight.SLOT_NAME[t]}</button>`).join('');
      head.after(tabs); tabs.querySelectorAll('.bt').forEach(b => { b.onclick = () => { F.tab = b.dataset.t; GWAudio.sfx('ui'); F.render(); }; }); }
    document.getElementById('f-up').onclick = () => {
      const P = G.player; if (!F.upgrade(P, P.weapon)) return;
      GWAudio.sfx('anvil'); setTimeout(() => GWAudio.sfx('anvil'), 160); setTimeout(() => GWAudio.sfx('level'), 380);
      G.ui.toast(F.weaponName(P.weapon), 2.2); G.flashWhite = 0.4; G.save(); F.render();
    };
    document.getElementById('f-temper').onclick = () => {
      if (F.tab && F.tab !== 'weapon') { if (F.armorTemper()) { GWAudio.sfx('anvil'); setTimeout(() => GWAudio.sfx('anvil'), 180); setTimeout(() => GWAudio.sfx('socket'), 420); G.flashWhite = 0.5; G.ui.toast(GW.Knight.pieceName(G.player, G.player.gear[F.tab]), 2); F.render(); } return; }
      const P = G.player, w = P.weapon;
      if (sel === w.metal) return;
      if (sel !== 'iron') { if (!(P.inv.ingots[sel] > 0)) return; P.inv.ingots[sel]--; }
      w.metal = sel; P.recalc();
      GWAudio.sfx('anvil'); setTimeout(() => GWAudio.sfx('anvil'), 180); setTimeout(() => GWAudio.sfx('socket'), 420);
      G.flashWhite = 0.6; G.onTemper(); F.render();
    };
    // drag/zoom the preview on the canvas
    const cv = document.getElementById('gl');
    let last = null, pinch = null;
    cv.addEventListener('pointerdown', e => { if (!UIF.isOpen()) return; last = { x: e.clientX, y: e.clientY }; view.dragging = true; });
    window.addEventListener('pointermove', e => { if (!last || !UIF.isOpen()) return; view.rotY += (e.clientX - last.x) * 0.01; view.rotX = GW.clamp(view.rotX + (e.clientY - last.y) * 0.01, -1.2, 1.2); last = { x: e.clientX, y: e.clientY }; });
    window.addEventListener('pointerup', () => { last = null; if (view) view.dragging = false; });
    cv.addEventListener('wheel', e => { if (!UIF.isOpen()) return; view.zoom = GW.clamp(view.zoom + e.deltaY * 0.005, 4, 12); }, { passive: true });
    cv.addEventListener('touchmove', e => { if (!UIF.isOpen() || e.touches.length !== 2) return; const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pinch) view.zoom = GW.clamp(view.zoom - (d - pinch) * 0.02, 4, 12); pinch = d; }, { passive: true });
    cv.addEventListener('touchend', () => { pinch = null; });
  };
})();
