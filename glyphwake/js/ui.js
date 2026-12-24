// Glyphwake: input, HUD, floaters, dialogue, menus.
(function () {
  'use strict';
  const GW = window.GW;
  const $ = id => document.getElementById(id);
  const UI = GW.UI = {};

  // ---------------- input ----------------
  const I = GW.Input = {
    keys: {}, pressed: {}, mouse: { x: 0, y: 0, ndcX: 0, ndcY: 0, down: false, right: false, used: false },
    stick: { x: 0, y: 0, id: null, ox: 0, oy: 0 }, touch: false, holdAttack: false, lastAttackRepeat: 0,
  };
  const KEYMAP = { Space: 'roll', KeyH: 'horse', Digit1: 'a1', Digit2: 'a2', Digit3: 'a3', Digit4: 'a4', KeyB: 'book', KeyX: 'swap', KeyQ: 'potion', KeyE: 'interact', KeyF: 'fire', KeyR: 'potion', KeyJ: 'attack', KeyK: 'roll', KeyC: 'gear', KeyI: 'inv', KeyM: 'map', KeyT: 'lock', KeyZ: 'jump', AltLeft: 'roll2', AltRight: 'roll2' };
  I.press = function (a) { I.pressed[a] = true; };
  I.consume = function () { const p = I.pressed; I.pressed = {}; return p; };
  UI.mouseLook = () => false;
  UI.initInput = function (game) {
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      I.keys[e.code] = true;
      if (KEYMAP[e.code]) { I.press(KEYMAP[e.code]); e.preventDefault(); }
      if (e.code === 'Escape' || e.code === 'Tab' || e.code === 'KeyP') { I.press('menu'); e.preventDefault(); }
      if (e.code === 'AltLeft' || e.code === 'AltRight') e.preventDefault();   // Alt shows the HUD; don't let the browser grab it for its menu
      I.touch = false; UI.showTouch(false);
      GWAudio.init();
    });
    window.addEventListener('keyup', e => { I.keys[e.code] = false; if (e.code === 'AltLeft' || e.code === 'AltRight') e.preventDefault(); });
    window.addEventListener('blur', () => { I.keys = {}; });   // alt-tab away: don't leave keys stuck down
    const cv = $('gl');
    cv.addEventListener('mousemove', e => { I.mouse.x = e.clientX; I.mouse.y = e.clientY; I.mouse.used = true; });
    // third person, modern style: click to capture the mouse; moving it turns the camera (and where you strike), Esc lets go
    UI.mouseLook = () => document.pointerLockElement === cv;
    document.addEventListener('pointerlockchange', () => { const ch = $('xhair') || (() => { const d = document.createElement('div'); d.id = 'xhair'; d.textContent = '+'; document.body.appendChild(d); return d; })(); ch.style.display = UI.mouseLook() ? 'block' : 'none'; });
    document.addEventListener('mousemove', e => { if (!UI.mouseLook() || game.state !== 'play') return; const S = UI.settings, k = S.mouseSens || 1;
      S.camYaw = ((S.camYaw || 0) - e.movementX * 0.0026 * k) % (Math.PI * 2); S.tpPitch = GW.clamp((S.tpPitch !== undefined ? S.tpPitch : 0.22) + e.movementY * 0.0021 * k, -0.9, 1.2); });
    cv.addEventListener('mousedown', e => { if (e.button === 0 && UI.settings.control === 'third' && game.state === 'play' && !game.dungeon && !UI.mouseLook() && cv.requestPointerLock) { cv.requestPointerLock(); e.stopImmediatePropagation(); } }, true);
    // hold the middle button and drag: orbit (left/right) and tilt (up/down) the camera
    let orbit = null, lastMid = 0;
    cv.addEventListener('mousedown', e => {
      if (e.button === 1 && UI.mouseLook()) { e.preventDefault(); I.press('lock'); return; }
      if (e.button !== 1 || game.state !== 'play' || UI.settings.control !== 'third') return;   // the isometric camera is fixed: middle mouse only orbits in third person
      e.preventDefault();
      const now = performance.now();
      if (now - lastMid < 320) { UI.settings.camYaw = 0; UI.saveSettings(); UI.toast('Camera reset', 0.8); }
      lastMid = now;
      orbit = { x: e.clientX, y: e.clientY }; UI.orbiting = true; cv.style.cursor = 'grabbing';
    });
    window.addEventListener('mousemove', e => {
      if (!orbit) return;
      const S = UI.settings;
      S.camYaw = ((S.camYaw || 0) - (e.clientX - orbit.x) * 0.006) % (Math.PI * 2);
      S.camPitch = GW.clamp((S.camPitch || 0.98) + (e.clientY - orbit.y) * 0.004, 0.16, 1.45);
      orbit = { x: e.clientX, y: e.clientY };
    });
    window.addEventListener('mouseup', e => { if (e.button === 1 && orbit) { orbit = null; UI.orbiting = false; cv.style.cursor = ''; UI.saveSettings(); } });
    cv.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
    cv.addEventListener('mousedown', e => {
      GWAudio.init();
      if (e.button === 0) { I.mouse.down = true; I.press('click'); }
      if (e.button === 2) { I.mouse.right = true; }
    });
    window.addEventListener('mouseup', e => { if (e.button === 0) I.mouse.down = false; if (e.button === 2) I.mouse.right = false; });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('wheel', e => {
      if (game.state !== 'play') return;
      e.preventDefault();
      UI.setZoom((UI.settings.zoom || 1.3) * Math.exp(e.deltaY * 0.0012));
    }, { passive: false });
    // touch stick
    const stick = $('stick'), knob = $('stick-knob');
    const setKnob = () => { knob.style.transform = `translate(${I.stick.x * 40}px, ${I.stick.y * 40}px)`; };
    const onStart = (e) => {
      for (const t of e.changedTouches) {
        if (I.stick.id !== null) continue;
        if (t.clientX > window.innerWidth * 0.5) continue;
        const r = stick.getBoundingClientRect();
        I.stick.id = t.identifier; I.stick.ox = r.left + r.width / 2; I.stick.oy = r.top + r.height / 2;
        if (Math.hypot(t.clientX - I.stick.ox, t.clientY - I.stick.oy) > 80) { // float the stick to the thumb
          stick.style.left = (t.clientX - 60) + 'px'; stick.style.bottom = (window.innerHeight - t.clientY - 60) + 'px';
          I.stick.ox = t.clientX; I.stick.oy = t.clientY;
        }
        onMove(e);
      }
    };
    const onMove = (e) => {
      for (const t of e.changedTouches) if (t.identifier === I.stick.id) {
        let dx = (t.clientX - I.stick.ox) / 50, dy = (t.clientY - I.stick.oy) / 50; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
        I.stick.x = dx; I.stick.y = dy; setKnob();
      }
    };
    const onEnd = (e) => { for (const t of e.changedTouches) if (t.identifier === I.stick.id) { I.stick.id = null; I.stick.x = I.stick.y = 0; setKnob(); stick.style.left = ''; stick.style.bottom = ''; } };
    document.addEventListener('touchstart', e => {
      I.touch = true; UI.showTouch(game.state === 'play'); GWAudio.init();
      if (game.state !== 'play' || e.target.closest('button,#dialog,#forge,.panel')) return;
      onStart(e);
    }, { passive: true });
    document.addEventListener('touchmove', onMove, { passive: true });
    document.addEventListener('touchend', onEnd); document.addEventListener('touchcancel', onEnd);
    document.querySelectorAll('.tb').forEach(b => {
      const act = b.dataset.act;
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); I.press(act); b.classList.add('down'); if (act === 'attack') { I.holdAttack = true; I.lastAttackRepeat = performance.now(); } if (act === 'block') I.holdBlock = true; navigator.vibrate && navigator.vibrate(8); });
      const up = () => { b.classList.remove('down'); if (act === 'attack') I.holdAttack = false; if (act === 'block') I.holdBlock = false; };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    });
    if (matchMedia('(pointer: coarse)').matches) I.touch = true;
  };
  UI.showTouch = function (on) { $('touch').classList.toggle('hidden', !(on && I.touch)); document.body.classList.toggle('touch', !!I.touch); };
  // per-frame movement vector
  I.move = function () {
    let x = 0, z = 0;
    if (I.keys.KeyW || I.keys.ArrowUp) z -= 1; if (I.keys.KeyS || I.keys.ArrowDown) z += 1;
    if (I.keys.KeyA || I.keys.ArrowLeft) x -= 1; if (I.keys.KeyD || I.keys.ArrowRight) x += 1;
    const l = Math.hypot(x, z); if (l > 0) { x /= l; z /= l; }
    if (I.stick.id !== null) { x = I.stick.x; z = I.stick.y; }
    return { x, z };
  };

  // ---------------- HUD ----------------
  const bar = (v, max, n) => { const f = Math.round(GW.clamp(v / max, 0, 1) * n); return '[' + '|'.repeat(f) + '·'.repeat(n - f) + ']'; };
  UI.buildHotbar = function () {
    const hb = $('hotbar'); hb.innerHTML = '';
    const slots = [
      { k: 'LMB', g: '⚔', id: 'attack' }, { k: 'SPC', g: '⟲', id: 'roll' },
      { k: '1', g: '·', id: 'a1' }, { k: '2', g: '·', id: 'a2' }, { k: '3', g: '·', id: 'a3' }, { k: '4', g: '·', id: 'a4' },
      { k: 'Q', g: '♥', id: 'potion' },
    ];
    UI.hs = {};
    slots.forEach(s => {
      const d = document.createElement('div'); d.className = 'hs' + (s.id === 'roll' ? ' grp' : s.id === 'potion' ? ' flask' : '');
      d.innerHTML = `<span class="k">${s.k}</span><span class="g">${s.g}</span><span class="cd" style="height:0"></span><span class="c"></span>`;
      hb.appendChild(d); UI.hs[s.id] = d;
    });
    UI.hs.potion.querySelector('.g').style.color = '#e0484a';
    UI.refreshAbil(); UI.refreshArms();
  };
  UI.refreshArms = function () {
    const G = GW.G, P = G && G.player; if (!P || !P.inv || !UI.hs || !UI.hs.attack) return;
    const c = GW.Arms.cur(P), a = GW.Arms.ensure(P), o = a.set[1 - a.act] && GW.Arms.CLS[a.set[1 - a.act]];
    const g = UI.hs.attack.querySelector('.g'); g.textContent = c.g; g.style.color = c.col;
    UI.hs.attack.title = c.name + (o ? ' · X: ' + o.name : '');
  };
  // slot glyphs on the hotbar and touch buttons follow the loadout
  UI.refreshAbil = function () {
    const G = GW.G, P = G && G.player; if (!P || !P.inv || !UI.hs) return;
    const b = GW.Abil.ensure(P);
    for (let i = 0; i < 4; i++) {
      const a = b.slots[i] && GW.Abil.LIST[b.slots[i]], el = UI.hs['a' + (i + 1)]; if (!el) continue;
      const g = el.querySelector('.g'); g.textContent = a ? a.g : '·'; g.style.color = a ? a.col : '#555a66'; el.title = a ? a.name : 'empty: B';
      const tb = document.querySelector(`.tb[data-act=a${i + 1}] b`); if (tb) { tb.textContent = a ? a.g : '·'; tb.style.color = a ? a.col : ''; }
    }
  };
  let hudCache = {};
  const setText = (id, t) => { if (hudCache[id] !== t) { hudCache[id] = t; $(id).textContent = t; } };
  UI.updateHUD = function (P) {
    const n = window.innerWidth < 640 ? 18 : 26;
    setText('hp-bar', bar(P.hp, P.maxHp, n)); setText('hp-num', Math.ceil(P.hp) + '/' + P.maxHp);
    setText('st-bar', bar(P.st, P.maxSt || 100, Math.round(n * 0.75 * (P.maxSt || 100) / 100)));
    setText('fo-bar', bar(P.fo, 100, Math.round(n * 0.75)));
    const need = P.need();
    $('xp-fill').style.width = (P.xp / need * 100).toFixed(1) + '%';
    setText('xp-text', `LV ${P.level} · ${Math.floor(P.xp)} / ${need} XP`);
    const slots = GW.Abil.ensure(P).slots;
    for (let i = 0; i < 4; i++) {
      const k = 'a' + (i + 1), id = slots[i], sk = id && GW.Abil.LIST[id], el = UI.hs[k]; if (!el) continue;
      const cd = sk ? (P.cd[id] || 0) : 0, f = sk ? cd / sk.cd : 0;
      el.querySelector('.cd').style.height = (f * 100) + '%';
      el.querySelector('.c').textContent = cd > 0 ? Math.ceil(cd) : '';
      const fz = P.fuseT > (GW.G ? GW.G.t : 0);
      el.classList.toggle('lack', !sk || (!fz && P.fo < sk.fo));
      el.classList.toggle('fuse', !!(sk && fz)); if (fz) el.style.setProperty('--fz', (GW.G.FUSE[P.fuseEl] || {}).col || '#ffd860');
      const tb = document.querySelector(`.tb[data-act=${k}] i`); if (tb) tb.style.height = (f * 100) + '%';
    }
    UI.hs.potion.querySelector('.c').textContent = P.flasks + '/' + P.maxFlasks;
    setText('t-pots', String(P.flasks)); setText('t-kind', String((P.inv && P.inv.kindling) || 0));
  };

  // ---------------- floaters ----------------
  const pool = [];
  const active = [];
  UI.float = function (text, pos, o) {
    o = o || {};
    const el = pool.pop() || document.createElement('div');
    el.className = 'fl' + (o.cls ? ' ' + o.cls : '');
    el.textContent = text; el.style.color = o.color || '#fff'; el.style.fontSize = Math.round((o.size || 13) * (UI.settings.floatK || 1.45)) + 'px'; el.style.opacity = 1;
    $('floaters').appendChild(el);
    const lf = (o.life || 0.9) * 1.9; active.push({ el, p: pos.clone(), life: lf, max: lf, rise: (o.rise === undefined ? 1.6 : o.rise) * 0.7, dx: (Math.random() - 0.5) * 30, y0: o.y || 2.2 });
  };
  const labels = new Map();
  UI.label = function (key, text, pos, cls, color) {
    let L = labels.get(key);
    if (!L) { const el = document.createElement('div'); el.className = 'fl ' + (cls || 'name'); $('floaters').appendChild(el); L = { el, t: '' }; labels.set(key, L); }
    if (L.t !== text) { L.t = text; L.el.textContent = text; }
    if (color) L.el.style.color = color;
    L.pos = pos; L.seen = true;
  };
  const _v = new THREE.Vector3();
  UI.project = function (camera, p, out) {
    _v.copy(p).project(camera);
    out.x = (_v.x * 0.5 + 0.5) * window.innerWidth; out.y = (-_v.y * 0.5 + 0.5) * window.innerHeight; out.z = _v.z;
    return out;
  };
  UI.updateFloaters = function (dt, camera) {
    const o = {};
    for (let i = active.length - 1; i >= 0; i--) {
      const f = active[i]; f.life -= dt;
      if (f.life <= 0) { f.el.remove(); pool.push(f.el); active.splice(i, 1); continue; }
      const k = 1 - f.life / f.max;
      _v.copy(f.p); _v.y += f.y0 + f.rise * (1 - Math.pow(1 - k, 2));
      UI.project(camera, _v, o);
      f.el.style.transform = `translate(${o.x + f.dx * k - 10}px, ${o.y}px) scale(${k < 0.12 ? 1 + (0.12 - k) * 6 : 1})`;
      f.el.style.opacity = k > 0.65 ? (1 - k) / 0.35 : 1;
    }
    labels.forEach((L, key) => {
      if (!L.seen) { L.el.remove(); labels.delete(key); return; }
      L.seen = false;
      UI.project(camera, L.pos, o);
      const w = L.el.offsetWidth;
      L.el.style.transform = `translate(${o.x - w / 2}px, ${o.y}px)`;
      L.el.style.display = o.z > 1 ? 'none' : '';
    });
  };

  // ---------------- messages ----------------
  let hintT = 0;
  UI.hint = function (text, dur) { $('hint').innerHTML = text; $('hint').classList.add('on'); hintT = dur || 5; };
  UI.clearHint = function () { $('hint').classList.remove('on'); hintT = 0; };
  let bannerT = 0;
  // discoveries: a card at the top of the screen; size and on/off are settings
  let discT = null;
  UI.discovery = function (what, where, sub) {
    const k = UI.settings.discSize !== undefined ? +UI.settings.discSize : 1.3; if (!k) return;
    let el = $('disc'); if (!el) { el = document.createElement('div'); el.id = 'disc'; document.body.appendChild(el); }
    el.innerHTML = `<div class="d1">DISCOVERED</div><div class="d2">${what}</div>${where ? `<div class="d3">${where}</div>` : ''}${sub ? `<div class="d4">${sub}</div>` : ''}`;
    el.style.setProperty('--k', k); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(discT); discT = setTimeout(() => el.classList.remove('on'), 2600 + 900 * k);
  };
  UI.banner = function (small, big, dur, col) { $('zb-small').textContent = small; $('zb-big').textContent = big; $('zb-big').style.color = col || ''; $('zb-small').style.color = col || ''; $('zone-banner').classList.add('on'); bannerT = dur || 3.2; };
  // travel panel: list of discovered fires
  UI.showTravel = function (list, pick) {
    const el = $('travel-list'); el.innerHTML = '';
    list.forEach(f => { const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = `▲ ${f.name} <span style="opacity:.55">· ${f.dist} m</span>`; b.onclick = () => { $('travel').classList.add('hidden'); pick(f); }; el.appendChild(b); });
    $('travel-stay').onclick = () => { $('travel').classList.add('hidden'); pick(null); };
    $('travel').classList.remove('hidden');
  };
  UI.showShop = function (who, shards, items, buy, close) {
    $('shop-who').textContent = who.toUpperCase();
    const draw = sh => { $('shop-shards').textContent = sh; const el = $('shop-list'); el.innerHTML = '';
      items.forEach(it => { const b = document.createElement('button'); const can = sh >= it.cost && (!it.ok || it.ok());
        b.className = 'btn' + (can ? '' : ' off'); b.innerHTML = `<span>${it.label}</span><span style="color:#9fd8ff">${it.cost} ◈</span>`;
        b.onclick = () => { const r = buy(it); if (r !== false) draw(r); }; el.appendChild(b); }); };
    draw(shards);
    $('shop-close').onclick = () => { $('shop').classList.add('hidden'); close(); };
    $('shop').classList.remove('hidden');
  };
  UI.shopOpen = () => !$('shop').classList.contains('hidden');
  UI.invOpen = () => !$('inv').classList.contains('hidden');
  UI.toggleInv = function (G, on) {
    const open = on === undefined ? !UI.invOpen() : on; $('inv').classList.toggle('hidden', !open); if (!open) return;
    const P = G.player, F = GW.Forge, K = GW.Knight, inv = P.inv, hex = c => '#' + c.toString(16).padStart(6, '0');
    const row = (l, r) => `<div class="row"><span>${l}</span><span>${r}</span></div>`;
    let h = '<div class="sec">CARRIED</div>' + row('<span style="color:#9fd8ff">◈</span> Shards', inv.shards || 0) + row('♥ Flasks', P.flasks + ' / ' + P.maxFlasks) + row('<span style="color:#e09040">♨</span> Kindling', inv.kindling || 0) + row('⚔ Blade', F.weaponName(P.weapon));
    const runes = Object.entries(inv.runes).filter(([, n]) => n > 0);
    h += '<div class="sec">RUNES</div>' + (runes.length ? runes.map(([k, n]) => row(`<span style="color:${hex(F.RUNES[k].color)}">${F.RUNES[k].g}</span> ${F.RUNES[k].name}`, '×' + n)).join('') : '<div class="none">none yet</div>');
    const ing = Object.entries(inv.ingots).filter(([, n]) => n > 0);
    const ore = Object.entries(inv.ores || {}).filter(([, n]) => n > 0);
    h += '<div class="sec">ORE & FUEL (smelt at an anvil)</div>' + (ore.length ? ore.map(([k, n]) => row(`<span style="color:${hex(F.ORES[k].color)}">${F.ORES[k].g}</span> ${F.ORES[k].name}`, '×' + n)).join('') : '<div class="none">none yet</div>');
    h += '<div class="sec">INGOTS</div>' + (ing.length ? ing.map(([k, n]) => row(`<span style="color:${hex(F.METALS[k].color)}">${F.METALS[k].glyph}</span> ${F.METALS[k].name}`, '×' + n)).join('') : '<div class="none">none yet</div>');
    const arm = Object.keys(inv.armor || {}).map(k => { const sl = K.SLOTS.find(s => K.GEAR[s][k]); return sl ? K.GEAR[sl][k] : null; }).filter(Boolean);
    h += '<div class="sec">ARMOUR (wear it in Gear · C)</div>' + arm.map(it => row(`<span style="color:${hex(it.color)}">${K.pattern(it.set)}</span> ${it.name}`, '')).join('');
    // two columns: what you carry and wear on the left, crafting materials on the right
    const parts = h.split('<div class="sec">'), sec = t => parts.filter(x => x.startsWith(t)).map(x => '<div class="sec">' + x).join('');
    $('inv-body').innerHTML = `<div class="inv-cols"><div>${sec('CARRIED') + sec('ARMOUR')}</div><div>${sec('RUNES') + sec('ORE') + sec('INGOTS')}</div></div>`;
    $('inv-close').onclick = () => UI.toggleInv(G, false);
  };
  // ---------------- Book of Glyphs: the ability loadout (B) ----------------
  UI.bookOpen = () => !$('book').classList.contains('hidden');
  let bookSel = 0;
  UI.toggleBook = function (G, on) {
    const open = on === undefined ? !UI.bookOpen() : on; $('book').classList.toggle('hidden', !open);
    if (open) UI.renderBook(G); else UI.refreshAbil();
  };
  // ---- quests: browse the main road and the side stories, pick the one to follow ----
  UI.renderQuests = function (G, el) {
    const L = G.questList(), tr = G.trackedQuest(), P = G.player;
    const row = q => { const on = tr && tr.id === q.id, d = q.target ? Math.round(Math.hypot(q.target.x - P.pos.x, q.target.z - P.pos.z)) : null;
      return `<div class="qrow${on ? ' on' : ''}${q.done ? ' done' : ''}" data-q="${q.id}"><div class="qh"><b>${q.done ? '✓ ' : ''}${q.title}</b>${d !== null && !q.done ? `<span class="qd">${d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m'}</span>` : ''}</div><div class="qt">${q.text}</div>${q.done ? '' : `<button class="btn sm ${on ? '' : 'ghost'}" data-track="${q.id}">${on ? '◆ Tracking' : 'Track'}</button>`}</div>`; };
    el.innerHTML = '<div class="sec2">THE MAIN ROAD</div>' + L.filter(q => q.kind === 'main').map(row).join('') + '<div class="sec2">SIDE STORIES</div>' + L.filter(q => q.kind === 'side' && !q.done).map(row).join('') +
      (L.some(q => q.done) ? '<div class="sec2">DONE</div>' + L.filter(q => q.done).map(row).join('') : '') + '<div class="qnote">The tracked quest gets the gold ◆ marker, the arrow and the line under the minimap. Your own map mark (✚) gets a cyan arrow of its own.</div>';
    el.querySelectorAll('[data-track]').forEach(b => { b.onclick = () => { G.track(b.dataset.track); GWAudio.sfx('ui'); UI.renderQuests(G, el); }; });
  };
  // ---- the Journal: what you've found, region by region, and the stories left half-told ----
  UI.renderJournal = function (G, el) {
    const W = GW.World, tot = W.poiTotals(), fnd = G.foundByRegion(), me = G.player.level, I = G.items || {}, O = G.opened || {};
    let h = '<div class="sec2">THE LANDS · places found, region by region</div><table class="jr">';
    for (const k of ['vale'].concat(W.BIOMES)) { const R = W.REGIONS[k], lv = W.regionLevels(k), t = tot[k] || 0, f = fnd[k] || 0, pc = t ? Math.round(f / t * 100) : 0;
      h += `<tr><td style="color:${R.col}">${R.name}</td><td style="color:${W.dangerCol(lv[0], me)}">lv ${lv[0]}–${lv[1]}</td><td>${f} / ${t}</td><td><span class="jbar"><i style="width:${pc}%"></i></span></td></tr>`; }
    h += '</table><div class="sec2">LANDMARKS</div><div class="jl">';
    for (const p of W.uniques()) { const seen = G.poiSeen[p.id]; h += `<div class="${seen ? '' : 'dim'}">${p.type === 'moonwell' ? '☾' : '✪'} ${seen ? p.name.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()) + ' <span class="dim">· ' + W.REGIONS[p.region].name.toLowerCase() + '</span>' : '<span class="dim">unfound ' + (p.type === 'moonwell' ? 'moonwell (only at night)' : 'landmark') + ' · ' + W.REGIONS[p.region].name.toLowerCase() + '</span>'}</div>`; }
    h += '</div><div class="sec2">HALF-TOLD STORIES</div><div class="jl">';
    const candles = [0, 1, 2, 3].filter(k => G.candleLit(k)).length;
    const row = (done, title, hint) => `<div class="${done ? 'done' : ''}">${done ? '✓' : '·'} <b>${title}</b> <span class="dim">${done ? '' : '· ' + hint}</span></div>`;
    h += row(O.chapelRelic, 'The Pale Chapel', candles + ' of 4 altar candles lit; the reliquary waits');
    h += row(O.keepBox, "The Steward's Strongbox", I.keepKey ? 'you carry the iron key: the strongbox is in the keep\'s hall' : 'a Hollow Captain in Greymoss Keep carries the key');
    h += row(I.ledger, "The Steward's Ledger", 'upstairs in Greymoss Keep');
    h += row(O.abbeyRelic, 'The Frozen Prayer', 'kneel at Rimeglass Abbey\'s ice altar, under the moon');
    h += row(I.spyglass, 'The Ivy Watch', 'a spyglass waits on the roof');
    const solved = Object.keys(G.solved || {}).length; h += `<div>· <b>Puzzles solved</b> <span class="dim">· ${solved}</span></div>`;
    el.innerHTML = h + '</div>';
  };
  UI.bookPick = function (G, i) { bookSel = i; UI.renderBook(G); };
  UI.renderBook = function (G) {
    const tab = UI._bookTab || 'load', pts = GW.Skills.points(G.player);
    $('bt-pts').textContent = pts ? '(' + pts + ')' : '';
    document.querySelectorAll('#book-tabs .bt').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.onclick = () => { UI._bookTab = b.dataset.tab; GWAudio.sfx('ui'); UI.renderBook(G); }; });
    $('book-arms').style.display = tab === 'load' ? '' : 'none'; $('book-slots').style.display = tab === 'load' ? '' : 'none';
    $('book-close').onclick = () => UI.toggleBook(G, false);
    $('book-body').classList.toggle('skills', tab === 'skills');
    if (tab === 'skills') { GW.Skills.render(G, $('book-body')); return; }
    if (tab === 'journal') { UI.renderJournal(G, $('book-body')); return; }
    if (tab === 'quests') { UI.renderQuests(G, $('book-body')); return; }
    const P = G.player, A = GW.Abil, b = A.ensure(P), atStation = G.craftStation && G.craftStation();
    // weapons: two carried, X swaps between them
    const AR = GW.Arms, ar = AR.ensure(P);
    let wh = '<div class="sec2">WEAPONS · carry two, <b>X</b> swaps · click a carried slot, then a form</div><div class="wrow">';
    wh += ar.set.map((k, i) => { const c = k && AR.CLS[k]; return `<div class="bs w${UI._armSel === i ? ' sel' : ''}${ar.act === i ? ' act' : ''}" data-w="${i}"><span class="k">${i ? 'II' : 'I'}</span><span class="g" style="color:${c ? c.col : '#555a66'}">${c ? c.g : '·'}</span><span class="n">${c ? c.name : 'empty'}${ar.act === i ? ' · in hand' : ''}</span></div>`; }).join('') + '</div><div class="wlist">';
    for (const k in AR.CLS) { const c = AR.CLS[k], own = !!ar.owned[k];
      const ms = AR.masteryOf(G.player, k), RN = ['', 'I', 'II', 'III', 'IV', 'V'][ms.l], nextPerk = ms.l < 3 ? AR.PERKS[k][0] : ms.l < 5 ? AR.PERKS[k][1] : 'mastered';
      const mtxt = own ? ` <span class="dim">· mastery ${RN || '–'}${ms.l < 5 ? ' (' + ms.xp + '/' + ms.next + ')' : ''}</span>` : '';
      wh += `<div class="wf${own ? '' : ' unk'}" data-f="${k}" title="${c.desc}${own ? '\nmastery ' + (RN || '0') + ' · next: ' + nextPerk : ' · ' + AR.where(k)}"><span class="g" style="color:${own ? c.col : '#4a4e5a'}">${c.g}</span> ${c.name}${mtxt}${own ? '' : ' <span class="dim">· ' + AR.where(k) + '</span>'}</div>`; }
    $('book-arms').innerHTML = wh + '</div>';
    if (UI._armSel === undefined) UI._armSel = 1;
    $('book-arms').querySelectorAll('[data-w]').forEach(el => el.onclick = () => { UI._armSel = +el.dataset.w; UI.renderBook(G); });
    $('book-arms').querySelectorAll('[data-f]').forEach(el => el.onclick = () => {
      const k = el.dataset.f; if (!ar.owned[k]) return; const i = UI._armSel, j = ar.set.indexOf(k);
      if (j >= 0 && j !== i) ar.set[j] = ar.set[i]; ar.set[i] = k; if (!ar.set[ar.act]) ar.act = i;
      GW.Knight.dress(P); P.recalc(); GWAudio.sfx('socket'); UI.refreshArms(); G.save(); UI.renderBook(G);
    });
    $('book-slots').innerHTML = b.slots.map((k, i) => { const a = k && A.LIST[k];
      return `<div class="bs${i === bookSel ? ' sel' : ''}" data-i="${i}"><span class="k">${i + 1}</span><span class="g" style="color:${a ? a.col : '#555a66'}">${a ? a.g : '·'}</span><span class="n">${a ? a.name : 'empty'}</span></div>`; }).join('');
    const order = Object.keys(A.LIST).sort((x, y) => (b.known[y] ? 1 : 0) - (b.known[x] ? 1 : 0));
    let h = `<div class="s-note">Pick a slot above, then an ability below. Right-click a slot to empty it. ${atStation ? '<span style="color:#ffcf6a">You can craft here.</span>' : 'Craft at a fire or an anvil.'}</div>`;
    for (const k of order) {
      const a = A.LIST[k], known = !!b.known[k], inSlot = b.slots.indexOf(k);
      let right = '';
      if (known) right = inSlot >= 0 ? `<span class="tag">slot ${inSlot + 1}</span>` : '<span class="tag dim">click to slot</span>';
      else if (a.recipe) right = `<button class="btn sm${atStation && A.canCraft(P, k) ? '' : ' off'}" data-craft="${k}">Craft</button>`;
      else right = '<span class="tag dim">not found</span>';
      h += `<div class="ab${known ? '' : ' unk'}" data-k="${k}"><span class="g" style="color:${known ? a.col : '#4a4e5a'}">${a.g}</span>
        <div class="t"><b>${a.name}</b> <span class="dim">· ${a.fo} focus · ${a.cd}s</span><br><span class="d">${a.desc}</span>
        ${known ? '' : `<br><span class="w">${a.recipe ? A.recipeText(k) : A.where(k)}</span>`}</div>${right}</div>`;
    }
    $('book-body').innerHTML = h;
    $('book-slots').querySelectorAll('.bs').forEach(el => {
      el.onclick = () => UI.bookPick(G, +el.dataset.i);
      el.oncontextmenu = ev => { ev.preventDefault(); b.slots[+el.dataset.i] = null; GWAudio.sfx('ui'); UI.renderBook(G); };
    });
    $('book-body').querySelectorAll('.ab').forEach(el => el.onclick = ev => {
      const k = el.dataset.k;
      if (ev.target.dataset.craft) {
        if (!atStation) { UI.toast('Craft at a fire or an anvil', 1.6); return; }
        if (!A.canCraft(P, k)) { UI.toast('Missing: ' + A.recipeText(k), 2.2); GWAudio.sfx('ui'); return; }
        A.craft(P, k); GWAudio.sfx('anvil'); UI.toast(`<span style="color:${A.LIST[k].col}">${A.LIST[k].g}</span> Crafted <b>${A.LIST[k].name}</b>`, 3); G.save(); UI.renderBook(G); return;
      }
      if (!b.known[k]) return;
      const old = b.slots.indexOf(k); if (old >= 0) b.slots[old] = b.slots[bookSel];
      b.slots[bookSel] = k; GWAudio.sfx('socket'); bookSel = (bookSel + 1) % 4; G.save(); UI.renderBook(G);
    });
    $('book-close').onclick = () => UI.toggleBook(G, false);
  };
  UI.travelOpen = () => !$('travel').classList.contains('hidden');
  // compass strip: cardinal points and nearby places, relative to where the camera looks
  UI.drawCompass = function (G) {
    const c = $('compass'); if (!c) return; const g = c.getContext('2d'), w = c.width, h = c.height;
    g.clearRect(0, 0, w, h);
    const yaw = UI.settings.camYaw || 0, P = G.player, FOV = Math.PI * 0.55;
    const toX = b => { const rel = Math.atan2(Math.sin(b + yaw), Math.cos(b + yaw)); return Math.abs(rel) > FOV ? null : w / 2 + rel / FOV * (w / 2 - 14); };
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 10, w, 24);
    g.strokeStyle = 'rgba(200,205,220,.25)'; g.beginPath(); g.moveTo(0, 34); g.lineTo(w, 34); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 18px ui-monospace, Menlo, monospace';
    [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]].forEach(([s, b]) => { const x = toX(b); if (x !== null) { g.fillStyle = s === 'N' ? '#ffcf6a' : '#c8ccd8'; g.fillText(s, x, 22); } });
    for (let k = 0; k < 24; k++) { const x = toX(k / 24 * Math.PI * 2); if (x !== null && k % 6) { g.fillStyle = 'rgba(200,205,220,.4)'; g.fillRect(x, 28, 1.5, 5); } }
    const pois = G.compassPOIs ? G.compassPOIs() : [];
    g.font = '15px ui-monospace, Menlo, monospace';
    for (const p of pois) {
      const dx = p.x - P.pos.x, dz = p.z - P.pos.z, d = Math.hypot(dx, dz); if (d < 6 || d > p.range) continue;
      const x = toX(Math.atan2(dx, -dz)); if (x === null) continue;
      g.globalAlpha = GW.clamp(1.2 - d / p.range, 0.35, 1); g.fillStyle = p.col; g.fillText(p.g, x, 22);
    }
    g.globalAlpha = 1;
  };
  UI.toast = function (text, dur) {
    const d = document.createElement('div'); d.innerHTML = text; $('toast').appendChild(d);
    setTimeout(() => d.remove(), (dur || 2) * 1000);
    while ($('toast').children.length > 4) $('toast').firstChild.remove();
  };
  UI.tick = function (dt) {
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) $('hint').classList.remove('on'); }
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('zone-banner').classList.remove('on'); }
    if (dlg.active) dlgTick(dt);
  };
  UI.quest = function (title, text) { $('q-title').textContent = title; $('q-text').textContent = text; };
  UI.boss = function (on, name, hp, max) {
    $('boss-bar').classList.toggle('hidden', !on); if (!on) return;
    $('boss-name').textContent = name;
    const p = GW.clamp(hp / max, 0, 1) * 100 + '%';
    $('boss-hp').querySelector('i').style.width = p; $('boss-hp').querySelector('b').style.width = p;
  };
  UI.interact = function (text) {
    const el = $('interact');
    if (!text) { el.classList.add('hidden'); $('t-interact').style.visibility = 'hidden'; return; }
    el.innerHTML = (I.touch ? '' : '<span class="kbd">E</span> ') + text; el.classList.remove('hidden');
    $('t-interact').style.visibility = 'visible';
  };
  UI.wpArrow = function (on, x, y, ang, dist) {
    let el = $('wp-arrow'); if (!el) { el = document.createElement('div'); el.id = 'wp-arrow'; el.innerHTML = '▲<span id="wp-dist"></span>'; ($('obj-arrow').parentNode).appendChild(el); }
    el.classList.toggle('on', on); if (!on) return;
    el.style.transform = `translate(${x - 8}px, ${y - 10}px) rotate(${ang}rad)`; $('wp-dist').textContent = '✚ ' + Math.round(dist) + 'm';
  };
  UI.arrow = function (on, x, y, ang, dist) {
    const el = $('obj-arrow'); el.classList.toggle('on', on);
    if (!on) return;
    el.style.transform = `translate(${x - 8}px, ${y - 10}px) rotate(${ang}rad)`;
    $('obj-dist').textContent = Math.round(dist) + 'm';
  };

  // ---------------- dialogue ----------------
  const dlg = { active: false, lines: [], i: 0, shown: 0, done: null, typeT: 0 };
  UI.dialog = function (lines, done) {
    dlg.active = true; dlg.lines = lines; dlg.i = 0; dlg.shown = 0; dlg.done = done;
    $('dialog').classList.remove('hidden'); renderLine();
  };
  function renderLine() { const L = dlg.lines[dlg.i]; $('d-who').textContent = L.who || ''; $('d-text').textContent = ''; dlg.shown = 0; }
  function dlgTick(dt) {
    const L = dlg.lines[dlg.i]; if (!L) return;
    if (dlg.shown < L.text.length) {
      const before = Math.floor(dlg.shown);
      dlg.shown = Math.min(L.text.length, dlg.shown + dt * 55);
      if (Math.floor(dlg.shown) !== before && Math.floor(dlg.shown) % 2 === 0) GWAudio.sfx('type');
      $('d-text').textContent = L.text.slice(0, Math.floor(dlg.shown));
    }
  }
  UI.dialogAdvance = function () {
    if (!dlg.active) return false;
    const L = dlg.lines[dlg.i];
    if (dlg.shown < L.text.length) { dlg.shown = L.text.length; $('d-text').textContent = L.text; return true; }
    dlg.i++;
    if (dlg.i >= dlg.lines.length) { dlg.active = false; $('dialog').classList.add('hidden'); const d = dlg.done; dlg.done = null; if (d) d(); return true; }
    renderLine(); GWAudio.sfx('ui'); return true;
  };
  UI.inDialog = () => dlg.active;
  $('dialog').addEventListener('pointerdown', e => { e.stopPropagation(); UI.dialogAdvance(); });

  // ---------------- minimap ----------------
  // the hero on the minimap: an arrow that turns with the way you face (yaw 0 faces +z, which is down on the map)
  UI.heroArrow = function (g, x, y, yaw, k) {
    g.save(); g.translate(x, y); g.rotate(Math.PI - yaw); g.scale(k, k);
    g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.closePath();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#000'; g.lineWidth = 1.6; g.stroke(); g.fill(); g.restore();
  };
  // dungeons: the map fills in as you explore (minimap, and M for the whole floor)
  const dmap = { open: false, c: null };
  UI.toggleDMap = function (on) {
    if (!dmap.c) { const c = document.createElement('canvas'); c.id = 'dmap'; c.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);pointer-events:none;opacity:0.82;z-index:40;display:none'; document.body.appendChild(c); dmap.c = c; }
    dmap.open = on === undefined ? !dmap.open : on; dmap.c.style.display = dmap.open ? 'block' : 'none';
  };
  UI.dmapOpen = () => dmap.open;
  UI.drawDMap = function (g, G, cx, cz, span, size, full) {
    const lv = G.dungeon.lv, D = GW.Dungeon, S = lv.N / 2, P = G.player, k = size / span, to = (x, z) => [(x - cx) * k + size / 2, (z - cz) * k + size / 2];
    g.clearRect(0, 0, size, size); if (!full) { g.fillStyle = '#000'; g.fillRect(0, 0, size, size); }
    const i0 = Math.max(0, Math.floor((cx - span / 2 - lv.ox) / 2)), i1 = Math.min(S - 1, Math.ceil((cx + span / 2 - lv.ox) / 2)), j0 = Math.max(0, Math.floor((cz - span / 2 - lv.oz) / 2)), j1 = Math.min(S - 1, Math.ceil((cz + span / 2 - lv.oz) / 2));
    g.fillStyle = full ? 'rgba(150,160,180,0.55)' : '#4a5060';
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (lv.seen[j * S + i] && D.cellFloor(lv, i, j)) { const [x, y] = to(lv.ox + i * 2, lv.oz + j * 2); g.fillRect(x, y, Math.ceil(2 * k), Math.ceil(2 * k)); }
    const seenAt = (x, z) => { const i = Math.floor((x - lv.ox) / 2), j = Math.floor((z - lv.oz) / 2); return i >= 0 && j >= 0 && i < S && j < S && lv.seen[j * S + i]; };
    g.font = 'bold ' + (full ? 14 : 10) + 'px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const mark = (x, z, ch, colr) => { if (!seenAt(x, z)) return; const [px, py] = to(x, z); if (px < 0 || py < 0 || px > size || py > size) return; g.fillStyle = colr; g.fillText(ch, px, py); };
    mark(lv.start[0], lv.start[1], '⇧', '#6ab8ff');
    for (const gt of lv.gates) mark(gt.x, gt.z, gt.open ? '·' : '#', gt.open ? '#808890' : '#ff7050');
    for (const it of lv.inter) { if (it.type === 'dlever') mark(it.x, it.z, '/', '#ffd070'); else if (it.type === 'chest' && !G.opened[it.id]) mark(it.x, it.z, '■', '#ffcf6a'); else if (it.type === 'dstairs') mark(it.x, it.z, '⇡', '#ffd070'); else if (it.type === 'dshrine' && !it.used) mark(it.x, it.z, '✶', '#c890ff'); }
    for (const e of G.enemies) if (e.alive && e.dungeon && !e.sleep && Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z) < 24) mark(e.pos.x, e.pos.z, e.elite ? 'Ω' : '·', e.elite ? '#ff9040' : '#d04040');
    const [px, py] = to(P.pos.x, P.pos.z); UI.heroArrow(g, px, py, P.visYaw, full ? 1.5 : 1);
    if (full) { g.fillStyle = '#c8ccd8'; g.font = '12px monospace'; g.fillText((lv.title || '').toLowerCase() + '  ·  M to close', size / 2, size - 12); }
  };
  let mapImg = null;
  UI.initMinimap = function () { /* the world map is drawn the first time it is opened */ };
  UI.drawMinimap = function (G) {
    const c = $('minimap'), g = c.getContext('2d'), P = G.player;
    const span = UI.settings.mmSpan || 80; // world units shown (a setting)
    g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
    if (G.dungeon) { if (G.dungeon.lv && G.dungeon.lv.seen) { UI.drawDMap(g, G, P.pos.x, P.pos.z, 110, 128); if (dmap.open) { const C = dmap.c, S = Math.min(window.innerWidth, window.innerHeight) * 0.86; if (C.width !== Math.round(S)) { C.width = C.height = Math.round(S); } const lv = G.dungeon.lv, half = lv.N / 2; UI.drawDMap(C.getContext('2d'), G, lv.ox + half, lv.oz + half, lv.N, C.width, true); } }
      else { g.fillStyle = '#5a6070'; g.font = '10px monospace'; g.textAlign = 'center'; g.fillText('underground', 64, 64); } return; }
    const LM = GW.World.getLocalMap(); g.imageSmoothingEnabled = false;
    // heading-up: turn the whole map so the way you face points to the top (the corners need a wider patch)
    const rot = UI.settings.mmRotate ? P.visYaw - Math.PI : 0;   // north-up: the arrow turns · heading-up: the map turns under a fixed arrow
    g.save(); if (rot) { g.translate(64, 64); g.rotate(rot); g.translate(-64, -64); }
    const sp2 = rot ? span * 1.45 : span, px2 = rot ? 128 * 1.45 : 128, o2 = (px2 - 128) / 2;
    g.drawImage(LM.canvas, (P.pos.x - sp2 / 2 - LM.x0) / LM.mpp, (P.pos.z - sp2 / 2 - LM.z0) / LM.mpp, sp2 / LM.mpp, sp2 / LM.mpp, -o2, -o2, px2, px2);
    const to = (x, z) => [(x - P.pos.x) / span * 128 + 64, (z - P.pos.z) / span * 128 + 64];
    g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const it of GW.World.interact) { const [x, y] = to(it.x, it.z); if (x < 0 || y < 0 || x > 128 || y > 128) continue; g.fillStyle = it.type === 'rest' ? '#ff9a40' : '#ffcf6a'; g.fillText(it.type === 'rest' ? '▲' : it.type === 'forge' ? 'π' : '!', x, y); }
    for (const e of G.enemies) { if (!e.alive) continue; const [x, y] = to(e.pos.x, e.pos.z); if (x < 0 || y < 0 || x > 128 || y > 128) continue; g.fillStyle = e.T.boss ? '#ff4040' : '#d04040'; g.fillText(e.T.boss ? 'Ω' : '·', x, y); }
    if (G.waypoint) { let [x, y] = to(G.waypoint.x, G.waypoint.z); const dx = x - 64, dy = y - 64, d = Math.hypot(dx, dy); if (d > 56) { x = 64 + dx / d * 56; y = 64 + dy / d * 56; } g.fillStyle = '#6ae8ff'; g.fillText('✚', x, y); }
    const obj = G.objective();
    if (obj) { let [x, y] = to(obj.x, obj.z); const dx = x - 64, dy = y - 64, d = Math.hypot(dx, dy); if (d > 56) { x = 64 + dx / d * 56; y = 64 + dy / d * 56; } g.fillStyle = '#ffd860'; g.fillText('◆', x, y); }
    g.restore();
    UI.heroArrow(g, 64, 64, rot ? Math.PI : P.visYaw, 1);
    if (rot) { const nx = 64 + Math.sin(rot) * 54, ny = 64 - Math.cos(rot) * 54; g.fillStyle = '#ffcf6a'; g.font = 'bold 11px monospace'; g.fillText('N', nx, ny); }   // where north is now
  };

  // the world map (M) lives in worldmap.js

  // ---------------- title logo ----------------
  UI.makeLogo = function (word) {
    const c = document.createElement('canvas'), w = 120, h = 20; c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = 'bold 17px Georgia, "Times New Roman", serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(word, w / 2, h / 2 + 1);
    const d = g.getImageData(0, 0, w, h).data, ramp = ' .:-=+*#%@';
    let out = '';
    for (let y = 0; y < h; y++) {
      let row = '';
      for (let x = 0; x < w; x++) { const v = d[(y * w + x) * 4] / 255; row += ramp[Math.min(ramp.length - 1, Math.floor(v * ramp.length))]; }
      if (row.trim()) out += row.replace(/\s+$/, '') + '\n';
    }
    return out;
  };

  // ---------------- settings ----------------
  const DEF = { glyph: 9, quality: 2, vol: 0.8, mus: 0.5, shake: true, pure: false };
  UI.settings = Object.assign({}, DEF);
  // the isometric camera: a fixed tilt (radians above the ground), and the wheel's range of distances (zoom × 16 m: 18 to 34 m, 24 m by default)
  UI.CAM = { pitch: 0.925, zoomMin: 1.125, zoomMax: 2.125, zoomDef: 1.5 };
  try { Object.assign(UI.settings, JSON.parse(localStorage.getItem('glyphwake.settings') || '{}')); } catch (e) { /* storage blocked */ }
  if (matchMedia('(pointer: coarse)').matches && !localStorage.getItem('glyphwake.settings')) { UI.settings.quality = 1; UI.settings.glyph = 8; }
  if (!UI.settings.v2) { UI.settings.v2 = true; UI.settings.glyph = matchMedia('(pointer: coarse)').matches ? 7 : 8; }
  if (!UI.settings.zoom) UI.settings.zoom = 1.3;
  if (UI.settings.follow === undefined) { UI.settings.follow = true; UI.settings.camPitch = 0.74; }
  // v3: much denser glyphs, separate densities, free-aim controls by default
  if (!UI.settings.v3) {
    Object.assign(UI.settings, { v3: true, glyph: 5, glyphA: 6, glyphS: 5, control: 'free', follow: false, camYaw: 0, camPitch: 0.95, zoom: 1.1 });
  }
  if (!UI.settings.v4) Object.assign(UI.settings, { v4: true, glyph: 3.5, glyphA: 4, glyphS: 3.5 });
  if (!UI.settings.v5) Object.assign(UI.settings, { v5: true, lens: 'flat', hud: 'min' });
  if (!UI.settings.v6) Object.assign(UI.settings, { v6: true, pure: false });
  if (!UI.settings.v7) Object.assign(UI.settings, { v7: true, grassBlend: true });   // ASCII grass read as scanlines
  if (!UI.settings.v8) Object.assign(UI.settings, { v8: true, glyphT: 10, respawn: false });
  // v9: one fixed isometric camera (about 53 degrees, north up); the follow camera, free orbit and tilt are gone
  if (!UI.settings.v9) { Object.assign(UI.settings, { v9: true, camYaw: 0, camPitch: UI.CAM.pitch, zoom: UI.CAM.zoomDef, mmRotate: false }); if (UI.settings.control !== 'third') UI.settings.control = 'free'; }
  if (UI.settings.control === 'follow') UI.settings.control = 'free';
  UI.settings.follow = UI.settings.control === 'third';
  let zoomSaveT = null;
  UI.setZoom = function (z) {
    UI.settings.zoom = GW.clamp(z, UI.CAM.zoomMin, UI.CAM.zoomMax);
    const el = document.getElementById('o-zoom'); if (el) { el.value = UI.settings.zoom; document.getElementById('o-zoom-v').textContent = Math.round(UI.settings.zoom * 16) + ' m'; }
    clearTimeout(zoomSaveT); zoomSaveT = setTimeout(UI.saveSettings, 400);
  };
  UI.applyControl = function () { document.body.classList.toggle('aim', !I.touch); };
  UI.saveSettings = function () { try { localStorage.setItem('glyphwake.settings', JSON.stringify(UI.settings)); } catch (e) { /* ignore */ } };
  // "Source look": matches the reference clips on a 1080p+ PC screen
  UI.SOURCE_LOOK = { lens: 'flat', camYaw: 0, zoom: 1.5, glyphA: 4.5, glyph: 6.5, glyphS: 5, glyphT: 12, grassBlend: true, grassAscii: 0.3,
    grassSize: 0.8, flowers: 0.7, swirl: 0.85, heroPop: 0.85, dark: 0.4, groundO: 0.9, farBlend: 0.15, pure: false, control: 'free', follow: false, hud: 'min', res: 'auto' };
  // settings are laid out in four tabs; each row is moved by the id of its control (handlers are untouched)
  const S_TABS = {
    game: [['Controls', ['o-control', 'o-control-note', 'o-hud', 'o-zoom', 'o-see', 'o-shake']], ['World', ['o-respawn', 'o-hunts', 'o-time', 'o-daylen', 'o-weather']],
           ['Map & guidance', ['o-mmalways', 'o-mmspan', 'o-mapstyle', 'o-guide', 'o-disc']]],
    display: [['Graphics', ['o-preset', 'o-quality', 'o-shadows', 'o-res', 'o-res-note', 'o-viewdist', 'o-fps']]],
    audio: [['Sound', ['o-vol', 'o-mus']]],
    adv: [['Look (fine tuning)', ['o-source', 'o-source-note', 'o-dark', 'o-swirl', 'o-groundO', 'o-lens']],
          ['Glyph density (smaller = denser)', ['o-glyphA', 'o-glyph', 'o-glyphT', 'o-glyphS', 'o-grass', 'o-flowers', 'o-pure']],
          ['Testing', ['o-reveal', 'o-copysave']]],
  };
  UI.layoutSettings = function () {
    const panel = $('settings'); if (!panel || panel.dataset.laid) return; panel.dataset.laid = '1';
    const src = $('o-source'); if (src && src.nextElementSibling && src.nextElementSibling.classList.contains('s-note')) src.nextElementSibling.id = 'o-source-note';
    const row = el => { if (!el) return null; if (el.classList.contains('s-note') || el.id === 'o-source') return el; return el.closest('label') || el; };
    const back = $('s-back');
    for (const [tab, groups] of Object.entries(S_TABS)) {
      const box = document.createElement('div'); box.className = 's-tab'; box.dataset.st = tab; if (tab !== 'game') box.hidden = true;
      for (const [title, ids] of groups) { const h = document.createElement('div'); h.className = 's-sec'; h.textContent = title; box.appendChild(h);
        for (const id of ids) { const r = row($(id)); if (r) box.appendChild(r); } }
      panel.insertBefore(box, back);
    }
    panel.querySelectorAll(':scope > .s-sec').forEach(h => h.remove());   // the old one-list headings
    panel.querySelectorAll(':scope > label, :scope > .s-note').forEach(r => panel.querySelector('.s-tab[data-st="adv"]').appendChild(r));   // anything unmapped stays reachable
    panel.querySelectorAll('#s-tabs .bt').forEach(b => b.onclick = () => {
      panel.querySelectorAll('#s-tabs .bt').forEach(x => x.classList.toggle('on', x === b));
      panel.querySelectorAll('.s-tab').forEach(t => t.hidden = t.dataset.st !== b.dataset.st); });
  };
  // one-click graphics presets: set the existing controls and let their own handlers apply them
  const PRESETS = { low: { 'o-quality': '0', 'o-shadows': 'off', 'o-res': '1', 'o-viewdist': '0.6' }, med: { 'o-quality': '1', 'o-shadows': 'sharp', 'o-res': 'auto', 'o-viewdist': '1' },
    high: { 'o-quality': '2', 'o-shadows': 'soft', 'o-res': 'auto', 'o-viewdist': '1.5' } };
  UI.initSettings = function (apply) {
    UI.layoutSettings();
    const S = UI.settings;
    UI._apply = apply;
    const pct = (id, def) => { const el = $('o-' + id), txt = () => { $('o-' + id + '-v').textContent = Math.round((S[id] !== undefined ? S[id] : def) * 100) + '%'; };
      el.value = S[id] !== undefined ? S[id] : def; txt(); el.oninput = () => { S[id] = +el.value; txt(); UI.saveSettings(); }; };
    const see = $('o-see'); see.value = String(S.seeMode !== undefined ? S.seeMode : 2); see.onchange = () => { S.seeMode = +see.value; UI.saveSettings(); };
    const wx = $('o-weather'); wx.checked = S.weather !== false; wx.onchange = () => { S.weather = wx.checked; UI.saveSettings(); };
    S.mmRotate = false;   // north up always, like the camera
    { const e3 = $('o-guide'); if (e3) { e3.checked = S.guide !== false; e3.onchange = () => { S.guide = e3.checked; UI.saveSettings(); }; } }
    { const e2 = $('o-mmspan'); if (e2) { e2.value = String(S.mmSpan || 80); e2.onchange = () => { S.mmSpan = +e2.value; UI.saveSettings(); }; } }
    const ds = $('o-disc'); if (ds) { ds.value = String(S.discSize !== undefined ? S.discSize : 1.3); ds.onchange = () => { S.discSize = +ds.value; UI.saveSettings(); UI.discovery('a sample', 'how big it reads', ''); }; }
    const vd = $('o-viewdist'); vd.value = String(S.viewDist || 1); vd.onchange = () => { S.viewDist = +vd.value; UI.saveSettings(); };
    const pr = $('o-preset'); if (pr) { pr.value = S.preset || ''; pr.onchange = () => { const P = PRESETS[pr.value]; S.preset = pr.value; UI.saveSettings(); if (!P) return;
      for (const [id, v] of Object.entries(P)) { const el = $(id); if (el && el.value !== v) { el.value = v; el.dispatchEvent(new Event('change')); } } };
      ['o-quality', 'o-shadows', 'o-res', 'o-viewdist'].forEach(id => { const el = $(id); if (el) el.addEventListener('change', e => { if (e.isTrusted) { S.preset = ''; pr.value = ''; UI.saveSettings(); } }); }); }
    const fpsEl = $('o-fps'); fpsEl.checked = S.showFps !== false; fpsEl.onchange = () => { S.showFps = fpsEl.checked; UI.saveSettings(); };
    const ms = $('o-mapstyle'); if (ms) { ms.value = S.mapStyle || 'tour'; ms.onchange = () => { S.mapStyle = ms.value; UI.saveSettings(); }; }
    const cs = $('o-copysave'); if (cs) cs.onclick = () => {
      let txt = ''; try { txt = localStorage.getItem('glyphwake.save.v1') || ''; } catch (e) { /* storage blocked */ }
      if (!txt) { UI.toast('No save found', 2); return; }
      const done = () => UI.toast('Save copied: paste it into the chat', 3);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => { prompt('Copy your save:', txt); });
      else prompt('Copy your save:', txt);
    };
    const ma = $('o-mmalways'); if (ma) { ma.checked = !!S.mapAlways; ma.onchange = () => { S.mapAlways = ma.checked; UI.saveSettings(); }; }

    const rv = $('o-reveal'); if (rv) { rv.checked = S.revealMap !== false; rv.onchange = () => { S.revealMap = rv.checked; UI.saveSettings(); }; }
    const rsp = $('o-respawn'), hun = $('o-hunts');
    rsp.checked = !!S.respawn; rsp.onchange = () => { S.respawn = rsp.checked; UI.saveSettings(); };
    hun.checked = S.nightHunts !== false; hun.onchange = () => { S.nightHunts = hun.checked; UI.saveSettings(); };
    pct('dark', 0); pct('swirl', 0.25); pct('groundO', 0.4);
    $('o-source').onclick = () => {
      Object.assign(S, UI.SOURCE_LOOK); UI.saveSettings(); UI.applyControl(); apply(); UI.initSettings(apply);
      if (UI.toast) UI.toast('Source look applied');
    };
    const gl = $('o-glyph'), q = $('o-quality'), v = $('o-vol'), m = $('o-mus'), sh = $('o-shake'), pu = $('o-pure');
    const ctl = $('o-control');
    const ctlNote = () => { $('o-control-note').textContent = S.control === 'third'
      ? 'Experimental. A low camera behind the knight: click the game to take the mouse, moving it turns the camera, WASD runs where you look, Space jumps, Alt rolls, Esc gives the mouse back.'
      : 'A fixed isometric camera, north always up. Move with WASD or the stick; attacks and skills go toward the mouse cursor. The wheel zooms from 18 to 34 m; the camera pulls in for dungeons and widens for bosses.'; };
    ctl.value = S.control || 'free'; ctlNote();
    ctl.onchange = () => { S.control = ctl.value; S.follow = S.control === 'third'; S.camYaw = 0; if (S.control === 'third') { S.tpZoom = S.tpZoom || 0.55; } ctlNote(); UI.saveSettings(); UI.applyControl(); };
    const zm = $('o-zoom'); zm.value = S.zoom; $('o-zoom-v').textContent = Math.round(S.zoom * 16) + ' m';
    zm.oninput = () => UI.setZoom(+zm.value);
    const gr = $('o-grass'), grTxt = () => { $('o-grass-v').textContent = Math.round((S.grassSize || 1) * 100) + '%'; };
    gr.value = S.grassSize || 1; grTxt(); gr.oninput = () => { S.grassSize = +gr.value; grTxt(); UI.saveSettings(); };
    const fl = $('o-flowers'), flTxt = () => { $('o-flowers-v').textContent = Math.round((S.flowers !== undefined ? S.flowers : 0.5) * 100) + '%'; };
    fl.value = S.flowers !== undefined ? S.flowers : 0.5; flTxt(); fl.oninput = () => { S.flowers = +fl.value; flTxt(); UI.saveSettings(); };
    const tm = $('o-time'), dl = $('o-daylen'), dlTxt = () => { $('o-daylen-v').textContent = (S.dayLen || 16) + ' min'; };
    tm.value = S.time || 'cycle'; tm.onchange = () => { S.time = tm.value; UI.saveSettings(); };
    dl.value = S.dayLen || 16; dlTxt(); dl.oninput = () => { S.dayLen = +dl.value; dlTxt(); UI.saveSettings(); };
    const shd = $('o-shadows'); shd.value = S.shadows || 'soft'; shd.onchange = () => { S.shadows = shd.value; apply(); UI.saveSettings(); };
    const ln = $('o-lens'), hd = $('o-hud');
    ln.value = S.lens || 'flat'; ln.onchange = () => { S.lens = ln.value; UI.saveSettings(); };
    hd.value = S.hud || 'min'; hd.onchange = () => { S.hud = hd.value; UI.saveSettings(); };
    const ga = $('o-glyphA'), gs = $('o-glyphS');
    ga.value = S.glyphA; $('o-glyphA-v').textContent = S.glyphA + 'px'; gs.value = S.glyphS; $('o-glyphS-v').textContent = S.glyphS + 'px';
    const gt = $('o-glyphT'); gt.value = S.glyphT || 10; $('o-glyphT-v').textContent = (S.glyphT || 10) + 'px';
    gt.oninput = () => { S.glyphT = +gt.value; $('o-glyphT-v').textContent = S.glyphT + 'px'; apply(); UI.saveSettings(); };
    ga.oninput = () => { S.glyphA = +ga.value; $('o-glyphA-v').textContent = S.glyphA + 'px'; apply(); UI.saveSettings(); };
    gs.oninput = () => { S.glyphS = +gs.value; $('o-glyphS-v').textContent = S.glyphS + 'px'; apply(); UI.saveSettings(); };
    gl.value = S.glyph; $('o-glyph-v').textContent = S.glyph + 'px'; q.value = S.quality; v.value = S.vol; m.value = S.mus; sh.checked = S.shake; pu.checked = S.pure;
    gl.oninput = () => { S.glyph = +gl.value; $('o-glyph-v').textContent = S.glyph + 'px'; apply(); UI.saveSettings(); };
    const rs = $('o-res'), resNote = () => { const R = GW.G && GW.G.R; $('o-res-note').textContent = R ? 'Rendering at ' + R.dpr.toFixed(2) + '× (' + R.W + '×' + R.H + ' px), then scaled to your screen.' : ''; };
    rs.value = S.res || 'auto'; rs.onchange = () => { S.res = rs.value; apply(); UI.saveSettings(); resNote(); };
    UI.resNote = resNote;
    q.onchange = () => { S.quality = +q.value; apply(); UI.saveSettings(); resNote(); };
    v.oninput = () => { S.vol = +v.value; apply(); UI.saveSettings(); };
    m.oninput = () => { S.mus = +m.value; apply(); UI.saveSettings(); };
    sh.onchange = () => { S.shake = sh.checked; UI.saveSettings(); };
    pu.onchange = () => { S.pure = pu.checked; apply(); UI.saveSettings(); };
  };
})();
