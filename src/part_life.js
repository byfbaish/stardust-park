/* ============================================================
   20. 园区生活（v2.3）：住客 NPC 巡游、设施联动、整点钟声、
       半点灯光秀、花车旗手与「园区见闻」
============================================================ */
const LIFE_NODE_NAMES = {
  gate: '正门广场', home: '星屑大道', ticket: '售票亭', R0: '广场东路', R45: '广场东南角',
  wish: '许愿池畔', R135: '广场西南角', R180: '广场西路', R225: '广场西北角', R270: '钟楼前',
  R315: '广场东北角', hSW: '木马花园口', hF: '星轮路口', hT: '星环路口', carousel: '旋转木马',
  sweet: '甜品车', ferris: '星轮摩天轮', coaster: '星环过山车', theater: '星光剧场',
  ghost: '迷雾庄园', popcorn: '爆米花摊', lake: '许愿湖', sw1: '西南小径', sw2: '西南小径',
  sw3: '西南小径', mono: '星环列车站'
};

const lifeState = {
  time: 0, walkers: [], emotes: [], tickerT: 0,
  lastHour: -1, lastSlot: -1, lastBell: null,
  showOn: false, showT: 0, showFxAcc: 0,
  carouselBoostT: 0, ferrisBoostT: 0, cBase: null, fBase: null,
  prevParade: false, paradeWatchT: 0, paradeEventDone: false,
  started: false
};

/* ---------- 小图标 / 表情气泡 ---------- */
const LIFE_EMOTE_CACHE = {};
function lifeEmoteMat(sym, color){
  const key = sym + '|' + color;
  if(LIFE_EMOTE_CACHE[key]) return LIFE_EMOTE_CACHE[key];
  const c = document.createElement('canvas'); c.width = 96; c.height = 96;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 96, 96);
  g.beginPath(); g.arc(48, 48, 38, 0, Math.PI * 2);
  g.fillStyle = 'rgba(10,10,32,.82)'; g.fill();
  g.lineWidth = 4; g.strokeStyle = color; g.stroke();
  g.fillStyle = color; g.font = "700 46px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(sym, 48, 51);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false });
  LIFE_EMOTE_CACHE[key] = m;
  return m;
}
function spawnLifeEmote(x, y, z, sym, color){
  if(lifeState.emotes.length > 14){
    const old = lifeState.emotes.shift();
    scene.remove(old.sp);
  }
  const sp = new THREE.Sprite(lifeEmoteMat(sym, color || '#ffd98a'));
  sp.position.set(x, y, z); sp.scale.set(0.58, 0.58, 1);
  scene.add(sp);
  lifeState.emotes.push({ sp: sp, t: 0, life: 1.4, y0: y });
}
function lifeBurst(x, y, z, colors, n, spread, up){
  for(let i = 0; i < n; i++){
    const a = Math.random() * Math.PI * 2, r = Math.random() * spread;
    sparkFx.spawn(x + Math.cos(a) * r * 0.45, y + Math.random() * 0.5, z + Math.sin(a) * r * 0.45,
      Math.cos(a) * r * 0.9, (up || 1) * (0.5 + Math.random()), Math.sin(a) * r * 0.9,
      pick(colors), rnd(0.7, 1.25), 0.85);
  }
}
function makeLifeTag(name, colorHex){
  const c = document.createElement('canvas'); c.width = 256; c.height = 72;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 72);
  g.font = "700 32px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
  const tw = Math.min(185, g.measureText(name).width);
  const w = tw + 66, h = 46, x = (256 - w) / 2, y = 13, r = 20;
  g.fillStyle = 'rgba(10,10,32,.78)'; g.strokeStyle = colorHex; g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = colorHex; g.beginPath(); g.arc(x + 24, y + h / 2, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f6f2e8'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillText(name, x + 40, y + h / 2 + 1);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  sp.scale.set(1.18, 0.33, 1); sp.position.set(0, 2.44, 0);
  return sp;
}

/* ---------- 住客模型 ---------- */
function createLifeWalker(def){
  const root = new THREE.Group();
  const bodyMat = stdMat(def.bodyColor, { roughness: 0.78 });
  const trimMat = stdMat(def.trimColor, { roughness: 0.6 });
  const skin = stdMat(0xffe6c4, { roughness: 0.72 });
  const dark = stdMat(0x2a2140);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.46, 4, 10), bodyMat); torso.position.y = 1.18; root.add(torso);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.035, 6, 18), trimMat); belt.rotation.x = Math.PI / 2; belt.position.y = 1.08; root.add(belt);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), skin); head.position.y = 1.78; root.add(head);
  for(const ez of [-0.075, 0.075]){
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), dark); eye.position.set(0.185, 1.81, ez); root.add(eye);
  }
  for(const ez of [-0.14, 0.14]){
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), stdMat(0xffb3c1, { transparent: true, opacity: 0.8 }));
    ch.scale.set(0.4, 0.7, 1); ch.position.set(0.17, 1.72, ez); root.add(ch);
  }
  if(def.hat === 'cap'){
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.235, 0.16, 14), bodyMat); cap.position.y = 1.97; root.add(cap);
    root.add(boxMesh(0.2, 0.045, 0.24, bodyMat, 0.17, 1.92, 0));
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), emiMat(0xffd98a, 1.2)); badge.position.set(0.22, 1.99, 0); root.add(badge);
  } else if(def.hat === 'ribbon'){
    const bowM = stdMat(0xffd98a, { emissive: 0xffb84d, emissiveIntensity: 0.25 });
    for(const sz of [-0.11, 0.11]){
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 5), bowM);
      b.rotation.z = sz > 0 ? Math.PI / 2 : -Math.PI / 2; b.position.set(0.02, 2.0, sz); root.add(b);
    }
  }
  const arms = [];
  for(const sz of [-0.31, 0.31]){
    const pivot = new THREE.Group(); pivot.position.set(0.02, 1.42, sz); root.add(pivot);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.34, 3, 6), bodyMat); arm.position.y = -0.22; pivot.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), skin); hand.position.y = -0.44; pivot.add(hand);
    arms.push(pivot);
  }
  const legs = [];
  for(const sz of [-0.12, 0.12]){
    const pivot = new THREE.Group(); pivot.position.set(0, 0.76, sz); root.add(pivot);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.46, 3, 6), stdMat(def.legColor || 0x3a3152)); leg.position.y = -0.3; pivot.add(leg);
    pivot.add(boxMesh(0.2, 0.13, 0.15, trimMat, 0.06, -0.66, 0));
    legs.push(pivot);
  }
  // 职业道具
  let balloons = null;
  if(def.role === 'steward'){
    const broom = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.55, 6), stdMat(0xb98a5a)); handle.position.y = 0.78; broom.add(handle);
    const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), stdMat(0xe8c17a)); bristle.position.y = 0.06; broom.add(bristle);
    broom.position.set(0.16, 0, 0.36); broom.rotation.z = -0.12; root.add(broom);
    arms[1].rotation.z = 0.42;
  } else if(def.role === 'vendor'){
    balloons = new THREE.Group();
    const cols = [0xff9ab5, 0xffd98a, 0x9fe8ff, 0xc3b0ff];
    cols.forEach(function(col, i){
      const bx = (i - 1.5) * 0.18, by = 1.0 + (i % 2) * 0.28 + i * 0.08, bz = (i - 1.5) * 0.14;
      const bl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 9), stdMat(col, { emissive: col, emissiveIntensity: 0.32, roughness: 0.5 }));
      bl.scale.set(1, 1.18, 1); bl.position.set(bx, by, bz); balloons.add(bl);
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.7, 4), stdMat(0xffe6c4));
      str.position.set(bx * 0.35, by - 0.45, bz * 0.35); str.rotation.z = bx * 0.5; balloons.add(str);
    });
    balloons.position.set(0.1, 1.55, 0.38); root.add(balloons);
    arms[1].rotation.z = 0.3;
  } else if(def.role === 'postman'){
    const bag = boxMesh(0.36, 0.34, 0.16, stdMat(0x7a5a3a), -0.02, 1.05, 0.34); root.add(bag);
    const strap = boxMesh(0.06, 0.78, 0.04, stdMat(0xc9a44a), 0, 1.35, 0.31); strap.rotation.z = -0.45; root.add(strap);
    const letter = boxMesh(0.26, 0.02, 0.18, stdMat(0xfff3dc), -0.02, 1.24, 0.34); letter.rotation.z = 0.2; root.add(letter);
    arms[0].rotation.z = 0.5;
  }
  // 手提夜灯（黄昏入夜亮起）
  const lamp = new THREE.Group(); lamp.position.set(0.34, 1.02, -0.3); root.add(lamp);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.26, 5), stdMat(0xffd98a)); lampPole.position.y = 0.12; lamp.add(lampPole);
  const lampCore = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), emiMat(0xffe2a0, 2.2)); lampCore.position.y = -0.03; lamp.add(lampCore);
  const lampGlow = makeGlowSprite(0xffd98a, 1.4, 0.65); lampGlow.position.y = -0.03; lamp.add(lampGlow);
  lamp.visible = false;
  // 雨伞
  const umbrella = new THREE.Group();
  const ucanopy = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.34, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: def.umbrellaColor, side: THREE.DoubleSide, roughness: 0.6, emissive: def.umbrellaColor, emissiveIntensity: 0.18 }));
  ucanopy.position.y = 0.5; umbrella.add(ucanopy);
  const utip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), stdMat(0xffd98a)); utip.position.y = 0.7; umbrella.add(utip);
  const upole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.0, 5), stdMat(0xd9b36a)); umbrella.add(upole);
  umbrella.position.set(0.02, 1.95, 0); umbrella.visible = false; root.add(umbrella);
  root.add(makeLifeTag(def.name, def.tagColor));
  root.scale.setScalar(0.92);
  scene.add(root);
  const first = def.route[0];
  const startN = WALK_NODES[first.node];
  root.position.set(startN.x, 0, startN.z);
  return {
    id: def.id, name: def.name, role: def.role, color: def.tagColor,
    route: def.route, stopIdx: 0, curNode: first.node, initialDelay: def.initialDelay,
    mode: 'wait', waitT: def.initialDelay, dwellT: 0, path: [], pauseT: 0, partner: null,
    pos: new THREE.Vector3(startN.x, 0, startN.z), yaw: 0, targetYaw: 0, phase: 0,
    walkSpeed: def.speed || 1.55,
    root: root, legL: legs[0], legR: legs[1], armL: arms[0], armR: arms[1],
    umbrella: umbrella, lamp: lamp, balloons: balloons,
    greetCd: 0, encounterLine: def.encounterLine || ''
  };
}

/* ---------- 园区见闻：侧栏、广播条、事件写入 ---------- */
function showParkTicker(who, text, icon){
  const el = $('#parkTicker'); if(!el) return;
  const ic = el.querySelector('.pt-ico'), tx = el.querySelector('.pt-text');
  if(ic) ic.textContent = icon || '✦';
  if(tx) tx.innerHTML = '<span class="pt-who">' + escapeHtml(who) + '</span>' + escapeHtml(text);
  el.classList.add('show');
  lifeState.tickerT = 4.4;
}
function renderParkEvents(){
  if(!state.day) return;
  if(!state.day.parkEvents) state.day.parkEvents = [];
  const ul = $('#lifeList'); if(!ul) return;
  const evs = state.day.parkEvents.slice(-6).reverse();
  ul.innerHTML = evs.map(function(e){
    return '<li class="life-item"><span class="lt">' + escapeHtml(e.time) + '</span><b>' + escapeHtml(e.where || e.place || '') + '</b> · ' + escapeHtml(e.text) + '</li>';
  }).join('');
  const cnt = $('#lifeCount'); if(cnt) cnt.textContent = state.day.parkEvents.length ? '· ' + state.day.parkEvents.length + ' 条' : '';
  const emp = $('#lifeEmpty'); if(emp) emp.style.display = evs.length ? 'none' : 'block';
}
function addParkEvent(who, where, text, icon){
  if(!state.day) return;
  if(!state.day.parkEvents) state.day.parkEvents = [];
  const arr = state.day.parkEvents;
  for(let i = arr.length - 1; i >= 0; i--){
    if(arr[i].text === text && lifeState.time - (arr[i]._at || 0) < 14) return;
  }
  const ev = { time: fmtTime(state.clock), place: where, where: where, who: who, text: text, icon: icon || '✦', _at: lifeState.time };
  arr.push(ev);
  if(arr.length > 14) arr.shift();
  save();
  renderParkEvents();
  showParkTicker(who, text, icon);
}

/* ---------- 整点钟声 & 半点灯光秀 ---------- */
function lifeLightSprites(){
  const out = [];
  if(structures.pool && structures.pool.lights) for(const s of structures.pool.lights) out.push(s);
  if(structures.poleGlows) for(const s of structures.poleGlows) out.push(s);
  return out;
}
function restoreLifeLightSprites(){
  const list = lifeLightSprites();
  for(const sp of list){
    const b = sp.userData && sp.userData._lsBase;
    if(!b) continue;
    sp.material.color.copy(b.color);
    sp.scale.set(b.sx, b.sy, b.sz);
  }
  const bulbs = structures.bulbSet || [];
  for(const m of bulbs){
    const b = m.userData && m.userData._lsBase;
    if(!b) continue;
    m.color.copy(b.color);
    if(m.emissive && b.emissive) m.emissive.copy(b.emissive);
  }
}
function ringTowerBell(hr, fullEvent){
  lifeState.lastBell = hr;
  if(typeof beep === 'function'){
    try{
      beep(392, 1.8, 'triangle', 0.045);
      setTimeout(function(){ beep(523.25, 1.5, 'sine', 0.03); }, 90);
      setTimeout(function(){ beep(659.25, 1.3, 'sine', 0.022); }, 190);
    }catch(e){}
  }
  const tx = V2.tower.x, tz = V2.tower.z;
  for(let i = 0; i < 10; i++){
    sparkFx.spawn(tx + rnd(-1.2, 1.2), 22.4 + rnd(-0.4, 0.7), tz + rnd(-1.2, 1.2),
      rnd(-0.6, 0.6), rnd(0.2, 1.3), rnd(-0.6, 0.6), pick(['#ffe08a', '#fff1c0', '#ffd98a']), rnd(1.0, 1.8), 0.5);
  }
  if(fullEvent){
    const hh = String(hr).padStart(2, '0');
    addParkEvent('钟楼', '钟楼', '钟楼敲响 ' + hh + ':00，钟声一圈圈掠过广场，许愿池的水面跟着起了细纹。', '♪');
    if(structures.pool && structures.pool.addRipple){
      try{ structures.pool.addRipple(rnd(-1.6, 1.6), rnd(-1.6, 1.6)); }catch(e){}
    }
  }
}
function startLifeShow(){
  lifeState.showOn = true; lifeState.showT = 6.5; lifeState.showFxAcc = 0;
  if(typeof beep === 'function'){
    try{
      [523.25, 659.25, 783.99, 1046.5].forEach(function(f, i){
        setTimeout(function(){ beep(f, 0.5, 'sine', 0.03); }, i * 140);
      });
    }catch(e){}
  }
  lifeBurst(POS.pool.x, 8.4, POS.pool.z, ['#ffd98a', '#ff9ab5', '#9fe8ff', '#c3b0ff'], 18, 2.2, 1.1);
  addParkEvent('星冠灯光秀', '中央广场', '半点灯光秀亮起：广场灯环、池沿灯和星冠雕塑一起变色，光屑绕着喷泉水柱打转。', '✧');
}
function updateLifeLightShow(dt, t){
  const sprites = lifeLightSprites();
  for(const sp of sprites){
    if(!sp.userData._lsBase){
      sp.userData._lsBase = { color: sp.material.color.clone(), sx: sp.scale.x, sy: sp.scale.y, sz: sp.scale.z };
    }
  }
  const bulbs = structures.bulbSet || [];
  for(const m of bulbs){
    if(!m.userData._lsBase){
      m.userData._lsBase = { color: m.color.clone(), emissive: m.emissive ? m.emissive.clone() : null };
    }
  }
  if(lifeState.showOn){
    lifeState.showT -= dt;
    const k = clamp(1 - lifeState.showT / 6.5, 0, 1);
    sprites.forEach(function(sp, i){
      const b = sp.userData._lsBase;
      sp.material.color.setHSL((k * 0.6 + i * 0.045) % 1, 0.85, 0.68);
      const sc = 1 + 0.22 * Math.sin(t * 5.5 + i * 0.6);
      sp.scale.set(b.sx * sc, b.sy * sc, b.sz);
    });
    bulbs.forEach(function(m, i){
      const h = (k * 0.85 + i * 0.25) % 1;
      m.color.setHSL(h, 0.92, 0.62);
      if(m.emissive) m.emissive.setHSL(h, 0.95, 0.55);
    });
    lifeState.showFxAcc += dt;
    if(lifeState.showFxAcc > 0.085){
      lifeState.showFxAcc = 0;
      const a = (lifeState.time + lifeState.showT * 0.5) * 2.6, wx = POS.pool.x, wz = POS.pool.z;
      sparkFx.spawn(wx + Math.cos(a) * 3.3, 1.0 + Math.random() * 2.6, wz + Math.sin(a) * 3.3,
        Math.cos(a + 1.57) * 1.1, 1.1 + Math.random(), Math.sin(a + 1.57) * 1.1,
        pick(['#ffd98a', '#ff9ab5', '#9fe8ff', '#c3b0ff', '#b8ffcf']), rnd(0.7, 1.3), 0.9);
    }
    if(lifeState.showT <= 0){
      lifeState.showOn = false;
      restoreLifeLightSprites();
    }
  }
}

/* ---------- 设施联动动作 ---------- */
const LIFE_ACTS = {
  tower: function(w){
    ringTowerBell(Math.floor(state.clock / 60), false);
    lifeBurst(V2.tower.x, 21.8, V2.tower.z, ['#ffe08a', '#fff1c0', '#ffd98a'], 12, 1.4, 1.1);
    spawnLifeEmote(w.pos.x, 2.5, w.pos.z, '♪', '#ffd98a');
    addParkEvent(w.name, '钟楼', w.name + '在钟楼下抬头对了对表，顺手把塔顶星灯擦得更亮了。', '♪');
  },
  rehearsal: function(w){
    if(structures.theater) structures.theater.preview = Math.max(structures.theater.preview || 0, 4.4);
    lifeBurst(V2.theater.x, 2.2, V2.theater.z, ['#ff9ab5', '#9fe8ff', '#ffd98a', '#c3b0ff'], 16, 2.6, 1.0);
    spawnLifeEmote(V2.theater.x, 4.6, V2.theater.z, '♪', '#c3b0ff');
    addParkEvent(w.name, '星光剧场', '星光剧场的彩排灯忽然亮起，幕布拉开一条缝，小演员跳了一小段又笑着躲回幕后。', '✧');
  },
  carousel: function(w){
    if(lifeState.cBase === null) lifeState.cBase = C.base;
    C.base = lifeState.cBase * 1.75; lifeState.carouselBoostT = 3.6;
    lifeBurst(POS.carousel.x, 4.6, POS.carousel.z, ['#ffd98a', '#ff9ab5', '#ffe6c4'], 14, 3.2, 0.8);
    spawnLifeEmote(POS.carousel.x, 5.4, POS.carousel.z, '♪', '#ff9ab5');
    addParkEvent(w.name, '旋转木马', '木马转盘忽然轻快地加速，铜杆上的灯泡跟着亮了一拍，六匹木马跑得更起劲了。', '♪');
  },
  fountain: function(w){
    const px = POS.pool.x, pz = POS.pool.z;
    lifeBurst(px + 0.82, 8.1, pz + 0.35, ['#ffe08a', '#bfeaff', '#fff1c0'], 16, 1.5, 1.2);
    if(structures.pool && structures.pool.addRipple){
      try{ structures.pool.addRipple(rnd(-1.6, 1.6), rnd(-1.6, 1.6)); structures.pool.addRipple(rnd(-1.6, 1.6), rnd(-1.6, 1.6)); }catch(e){}
    }
    spawnLifeEmote(px, 8.6, pz, '✧', '#ffd98a');
    addParkEvent(w.name, '许愿池', '中央喷泉的星环忽然转快，水柱跟着星光跳了一下，涟漪一圈圈散到池沿。', '✧');
  },
  balloons: function(w){
    if(w.balloons) w.balloonKick = 2.4;
    lifeBurst(0, 2.4, 20.2, ['#ff9ab5', '#ffd98a', '#9fe8ff', '#c3b0ff'], 14, 1.4, 1.3);
    spawnLifeEmote(w.pos.x, 2.5, w.pos.z, '♥', '#ff9ab5');
    addParkEvent(w.name, '正门广场', w.name + '在门口给一束星气球的绳子打了个新结，气球一齐往上窜了窜。', '♥');
  },
  popcorn: function(w){
    const g = structures.popcorn && structures.popcorn.group;
    const px = g ? g.position.x : POS.popcorn.x, pz = g ? g.position.z : POS.popcorn.z;
    lifeBurst(px + 0.9, 2.5, pz, ['#fff3d0', '#ffd98a', '#ffb86a'], 15, 1.1, 1.4);
    spawnLifeEmote(px, 3.6, pz, '♪', '#ffd98a');
    addParkEvent(w.name, '爆米花摊', '爆米花机“砰”地喷出一小团奶油香，砰先生被熏得原地转了个圈。', '♪');
  },
  koi: function(w){
    const lx = V2.lake.x, lz = V2.lake.z;
    lifeBurst(lx - 4.8, 0.7, lz + 0.8, ['#bfeaff', '#9fe8ff', '#fff1c0', '#ffd98a'], 16, 1.5, 1.2);
    spawnLifeEmote(lx - 4.2, 1.9, lz + 0.6, '✧', '#9fe8ff');
    addParkEvent(w.name, '许愿湖', '许愿湖的锦鲤被脚步声惊起，甩了一串水花，又摆尾潜回灯影里。', '✧');
  },
  ghost: function(w){
    const gm = structures.ghostManor;
    if(gm) gm.batBoost = 2.6;
    lifeBurst(V2.ghost.x, 2.6, V2.ghost.z + 4.2, ['#c3b0ff', '#9fe8ff', '#b8ffcf'], 16, 1.6, 1.2);
    spawnLifeEmote(V2.ghost.x, 5.2, V2.ghost.z + 4.2, '!', '#c3b0ff');
    addParkEvent(w.name, '迷雾庄园', '迷雾庄园的蝙蝠忽然集体炸开，绕着尖顶飞了两圈，才落回屋檐和枯树枝上。', '!');
  },
  ferris: function(w){
    if(lifeState.fBase === null) lifeState.fBase = F.base;
    F.base = lifeState.fBase * 1.8; lifeState.ferrisBoostT = 3.6;
    lifeBurst(F.cx, 12.5, F.cz, ['#ff9ab5', '#ffd98a', '#9fe8ff'], 16, 3.6, 0.9);
    spawnLifeEmote(F.cx, 16.4, F.cz, '♪', '#ffd98a');
    addParkEvent(w.name, '星轮摩天轮', '星轮摩天轮缓缓提了速，吊舱里的灯一盏接一盏亮成星环，顶旗被风扯得笔直。', '♪');
  },
  coaster: function(w){
    if(structures.coaster) structures.coaster.boost = 3.6;
    const st = structures.coaster && structures.coaster.stationWorld || { x: V2.coaster.x + 9.6, z: V2.coaster.z + 3 };
    lifeBurst(st.x, 2.2, st.z, ['#e35d6e', '#9fe8ff', '#ffd98a'], 16, 2.0, 1.2);
    spawnLifeEmote(st.x, 4.4, st.z, '♪', '#9fe8ff');
    addParkEvent(w.name, '星环过山车', '星环过山车从站台呼啸滑出，红色轨道上拖着一串彩色星屑，车灯一路亮到最高点。', '♪');
  },
  sweet: function(w){
    lifeBurst(V2.sweet.x, 2.1, V2.sweet.z, ['#ff9ab5', '#c3b0ff', '#ffe6c4'], 14, 1.4, 1.2);
    spawnLifeEmote(V2.sweet.x, 3.5, V2.sweet.z, '♥', '#ff9ab5');
    addParkEvent(w.name, '甜品车', '甜品车飘出一股焦糖味，星云棉花糖机的灯忽闪了一下，飘出几缕粉紫色的糖丝。', '♥');
  }
};

/* ---------- 路线与住客实例 ---------- */
function buildParkLife(){
  if(lifeState.started) return;
  lifeState.started = true;
  if(!state.day.parkEvents) state.day.parkEvents = [];
  const lookTower = [V2.tower.x, V2.tower.z];
  const lookTheater = [V2.theater.x, V2.theater.z];
  const lookCarousel = [POS.carousel.x, POS.carousel.z];
  const lookPool = [POS.pool.x, POS.pool.z];
  const lookPopcorn = [POS.popcorn.x, POS.popcorn.z];
  const lookLake = [V2.lake.x, V2.lake.z];
  const lookGhost = [V2.ghost.x, V2.ghost.z + 4.3];
  const lookSweet = [V2.sweet.x, V2.sweet.z];
  const station = structures.coaster.stationWorld;
  const defs = [
    {
      id: 'steward', name: '阿钟', role: 'steward', bodyColor: 0x4f5fb0, trimColor: 0x3a3152, legColor: 0x2f2a55,
      tagColor: '#ffd98a', umbrellaColor: 0x5f74c8, hat: 'cap', speed: 1.6, initialDelay: 0.6,
      encounterLine: '互相点了点头，聊了几句今晚的巡场路线。',
      route: [
        { node: 'R270', act: 'tower', where: '钟楼', dwell: 2.2, look: lookTower },
        { node: 'theater', act: 'rehearsal', where: '星光剧场', dwell: 3.4, look: lookTheater },
        { node: 'carousel', act: 'carousel', where: '旋转木马', dwell: 2.8, look: lookCarousel },
        { node: 'wish', act: 'fountain', where: '许愿池', dwell: 2.6, look: lookPool }
      ]
    },
    {
      id: 'vendor', name: '浮浮', role: 'vendor', bodyColor: 0xe86a8a, trimColor: 0xffe6c4, legColor: 0xffe6c4,
      tagColor: '#ff9ab5', umbrellaColor: 0xff9ab5, hat: 'ribbon', speed: 1.5, initialDelay: 1.8,
      encounterLine: '碰面聊了几句，不知谁先笑出了声。',
      route: [
        { node: 'gate', act: 'balloons', where: '正门广场', dwell: 2.4, look: [0, 30] },
        { node: 'popcorn', act: 'popcorn', where: '爆米花摊', dwell: 2.8, look: lookPopcorn },
        { node: 'lake', act: 'koi', where: '许愿湖', dwell: 2.8, look: lookLake },
        { node: 'ghost', act: 'ghost', where: '迷雾庄园', dwell: 2.8, look: lookGhost },
        { node: 'carousel', act: 'carousel', where: '旋转木马', dwell: 2.2, look: lookCarousel }
      ]
    },
    {
      id: 'postman', name: '星邮', role: 'postman', bodyColor: 0x3f7fb0, trimColor: 0x2a2140, legColor: 0x2a2140,
      tagColor: '#9fe8ff', umbrellaColor: 0x5fc4e8, hat: 'cap', speed: 1.55, initialDelay: 3.0,
      encounterLine: '停步交换了一条园里的新鲜事。',
      route: [
        { node: 'ferris', act: 'ferris', where: '星轮摩天轮', dwell: 2.8, look: [F.cx, F.cz] },
        { node: 'coaster', act: 'coaster', where: '星环过山车', dwell: 2.4, look: [station.x, station.z] },
        { node: 'theater', act: 'rehearsal', where: '星光剧场', dwell: 2.8, look: lookTheater },
        { node: 'sweet', act: 'sweet', where: '甜品车', dwell: 2.6, look: lookSweet }
      ]
    }
  ];
  lifeState.walkers = defs.map(createLifeWalker);
  // 初始朝向
  for(const w of lifeState.walkers){
    const stop = w.route[0];
    if(stop.look) w.yaw = w.targetYaw = Math.atan2(-(stop.look[1] - w.pos.z), stop.look[0] - w.pos.x);
    w.root.rotation.y = w.yaw;
  }
  lifeState.lastHour = Math.floor(state.clock / 60);
  lifeState.lastSlot = Math.floor(state.clock / 30);
  renderParkEvents();
}

function resetLifeWalker(w){
  const stop = w.route[0];
  const n = WALK_NODES[stop.node];
  w.pos.set(n.x, 0, n.z); w.root.position.copy(w.pos);
  w.stopIdx = 0; w.curNode = stop.node; w.mode = 'wait'; w.waitT = w.initialDelay;
  w.dwellT = 0; w.path = []; w.pauseT = 0; w.partner = null; w.phase = 0;
  w.greetCd = 0; w.balloonKick = 0;
  if(stop.look) w.yaw = w.targetYaw = Math.atan2(-(stop.look[1] - w.pos.z), stop.look[0] - w.pos.x);
  w.root.rotation.y = w.yaw;
  w.root.visible = true;
  if(w.umbrella) w.umbrella.visible = false;
  if(w.lamp) w.lamp.visible = false;
}
function resetParkLife(){
  if(!lifeState.started) return;
  for(const w of lifeState.walkers) resetLifeWalker(w);
  for(const em of lifeState.emotes) scene.remove(em.sp);
  lifeState.emotes.length = 0;
  if(lifeState.showOn) restoreLifeLightSprites();
  lifeState.showOn = false; lifeState.showT = 0;
  if(lifeState.cBase !== null) C.base = lifeState.cBase;
  if(lifeState.fBase !== null) F.base = lifeState.fBase;
  lifeState.carouselBoostT = 0; lifeState.ferrisBoostT = 0;
  lifeState.prevParade = false; lifeState.paradeWatchT = 0; lifeState.paradeEventDone = false;
  lifeState.lastHour = Math.floor(state.clock / 60);
  lifeState.lastSlot = Math.floor(state.clock / 30);
  lifeState.lastBell = null;
  const el = $('#parkTicker'); if(el) el.classList.remove('show');
  lifeState.tickerT = 0;
  renderParkEvents();
}

/* ---------- 行走与动作 ---------- */
function lifeTurnTo(w, targetYaw, dt, rate){
  let d = targetYaw - w.yaw;
  while(d > Math.PI) d -= Math.PI * 2;
  while(d < -Math.PI) d += Math.PI * 2;
  w.yaw += d * Math.min(1, dt * (rate || 6));
  w.root.rotation.y = w.yaw;
}
function lifeSetWalkPose(w, amt){
  const s = Math.sin(w.phase) * amt;
  if(w.legL) w.legL.rotation.z = s * 0.52;
  if(w.legR) w.legR.rotation.z = -s * 0.52;
  if(w.armL) w.armL.rotation.z = -s * 0.34 + (w.role === 'postman' ? 0.5 : 0);
  if(w.armR) w.armR.rotation.z = s * 0.34 + (w.role === 'steward' ? 0.42 : (w.role === 'vendor' ? 0.3 : 0));
}
function updateLifeWalker(w, dt, t, ctx){
  // 天气 / 夜晚配件
  const rain = weather.id === 'rain';
  if(w.umbrella) w.umbrella.visible = rain;
  const night = envCur && envCur.stars > 0.26;
  if(w.lamp) w.lamp.visible = !!night;
  if(state.day.closed){
    w.root.position.copy(w.pos);
    lifeSetWalkPose(w, 0);
    return;
  }
  if(w.balloons){
    w.balloonKick = Math.max(0, (w.balloonKick || 0) - dt);
    const kick = w.balloonKick > 0 ? Math.sin(t * 8) * 0.06 + 0.12 : 0;
    w.balloons.position.y = 1.55 + Math.sin(t * 1.7 + w.pos.x) * 0.035 + kick;
    w.balloons.rotation.z = Math.sin(t * 1.3 + w.pos.z) * 0.05;
  }
  // 遇到 Muse / 游客打招呼
  if(w.greetCd <= lifeState.time){
    for(const actor of [museActor, visitorActor]){
      if(!actor) continue;
      const d = Math.hypot(actor.pos.x - w.pos.x, actor.pos.z - w.pos.z);
      if(d < 2.4){
        w.greetCd = lifeState.time + 22;
        let line = '';
        if(w.role === 'steward') line = w.name + '停下脚步，向 ' + actor.name + ' 点头问好：“灯都检查过啦，玩得开心。”';
        else if(w.role === 'vendor') line = w.name + '举起手里的一把星气球，朝 ' + actor.name + ' 挥了挥：“要不要挑一只？”';
        else line = w.name + '把邮包往上提了提，冲 ' + actor.name + ' 扬了扬手里的信：“今晚有一封星星寄来的信哦。”';
        spawnLifeEmote(w.pos.x, 2.5, w.pos.z, w.role === 'vendor' ? '♪' : '♥', w.color);
        lifeBurst(w.pos.x, 1.3, w.pos.z, [w.color, '#ffd98a'], 5, 0.7, 0.8);
        addParkEvent(w.name, LIFE_NODE_NAMES[w.curNode] || '星屑大道', line, w.role === 'vendor' ? '♪' : '♥');
        break;
      }
    }
  }
  // 花车开道：住客停步看一会儿
  if(ctx.watching){
    w.root.position.copy(w.pos);
    w.root.position.y = Math.sin(t * 2 + w.pos.x) * 0.015;
    if(ctx.paradePt) lifeTurnTo(w, Math.atan2(-(ctx.paradePt.z - w.pos.z), ctx.paradePt.x - w.pos.x), dt, 4);
    lifeSetWalkPose(w, 0);
    return;
  }
  // 两人碰面暂停
  if(w.pauseT > 0){
    w.pauseT -= dt;
    if(w.partner){
      const dx = w.partner.pos.x - w.pos.x, dz = w.partner.pos.z - w.pos.z;
      if(dx * dx + dz * dz > 0.001) lifeTurnTo(w, Math.atan2(-dz, dx), dt, 6);
    }
    w.root.position.copy(w.pos);
    w.root.position.y = Math.sin(t * 2.2 + w.pos.x) * 0.015;
    lifeSetWalkPose(w, 0);
    return;
  }
  const stop = w.route[w.stopIdx];
  if(w.mode === 'wait'){
    w.waitT -= dt;
    if(stop.look) w.targetYaw = Math.atan2(-(stop.look[1] - w.pos.z), stop.look[0] - w.pos.x);
    lifeTurnTo(w, w.targetYaw, dt, 5);
    w.root.position.copy(w.pos);
    w.root.position.y = Math.sin(t * 2 + w.pos.x) * 0.015;
    lifeSetWalkPose(w, 0);
    if(w.waitT <= 0){
      w.mode = 'act';
    }
    return;
  }
  if(w.mode === 'act'){
    w.mode = 'dwell'; w.dwellT = stop.dwell;
    if(LIFE_ACTS[stop.act]) LIFE_ACTS[stop.act](w, stop);
    if(stop.look) w.targetYaw = Math.atan2(-(stop.look[1] - w.pos.z), stop.look[0] - w.pos.x);
    return;
  }
  if(w.mode === 'dwell'){
    w.dwellT -= dt;
    lifeTurnTo(w, w.targetYaw, dt, 5);
    w.root.position.copy(w.pos);
    w.root.position.y = Math.sin(t * 2 + w.pos.x) * 0.015;
    lifeSetWalkPose(w, 0);
    if(w.dwellT <= 0){
      w.stopIdx = (w.stopIdx + 1) % w.route.length;
      const nextStop = w.route[w.stopIdx];
      const p = findNodePath(w.curNode, nextStop.node) || [w.curNode, nextStop.node];
      w.path = p.slice(1);
      if(w.path.length === 0){ w.mode = 'wait'; w.waitT = 0; }
      else w.mode = 'walk';
    }
    return;
  }
  if(w.mode === 'walk'){
    if(!w.path.length){ w.mode = 'wait'; w.waitT = 0; return; }
    const nx = WALK_NODES[w.path[0]];
    if(!nx){ w.path.shift(); return; }
    const dx = nx.x - w.pos.x, dz = nx.z - w.pos.z;
    const dist = Math.hypot(dx, dz);
    const spd = w.walkSpeed * (rain ? 0.82 : 1) * ((envCur && envCur.stars > 0.5) ? 0.9 : 1);
    const step = spd * dt;
    w.targetYaw = Math.atan2(-dz, dx);
    lifeTurnTo(w, w.targetYaw, dt, 7);
    if(dist <= step + 0.02){
      w.pos.x = nx.x; w.pos.z = nx.z; w.curNode = w.path.shift();
      if(w.path.length === 0){ w.mode = 'wait'; w.waitT = 0; }
    } else {
      w.pos.x += dx / dist * step; w.pos.z += dz / dist * step;
    }
    w.phase += dt * 8.2;
    const moveAmt = Math.min(1, step / Math.max(0.001, dt * 6));
    lifeSetWalkPose(w, moveAmt);
    w.root.position.copy(w.pos);
    w.root.position.y = Math.abs(Math.sin(w.phase)) * 0.035;
  }
}

function updateParkLife(dt, t){
  if(!lifeState.started) return;
  lifeState.time += dt;
  if(!state.day.parkEvents) state.day.parkEvents = [];

  // 整点钟声
  const hr = Math.floor(state.clock / 60);
  if(lifeState.lastHour < 0) lifeState.lastHour = hr;
  if(hr !== lifeState.lastHour){
    lifeState.lastHour = hr;
    if(!state.day.closed && hr >= 9 && hr <= 22){
      ringTowerBell(hr, hr % 2 === 0 || hr === 10 || hr === 18 || hr === 20);
    }
  }
  // 半点灯光秀
  const slot = Math.floor(state.clock / 30);
  if(lifeState.lastSlot < 0) lifeState.lastSlot = slot;
  if(slot !== lifeState.lastSlot){
    lifeState.lastSlot = slot;
    const hour = Math.floor(state.clock / 60);
    const minuteNow = state.clock - hour * 60;
    if(!state.day.closed && hour >= 17 && hour < 23 && (slot % 2 === 1) && minuteNow >= 30 && minuteNow < 35) startLifeShow();
  }
  updateLifeLightShow(dt, t);

  // 设施加速恢复
  if(lifeState.carouselBoostT > 0){
    lifeState.carouselBoostT -= dt;
    if(lifeState.carouselBoostT <= 0 && lifeState.cBase !== null) C.base = lifeState.cBase;
  }
  if(lifeState.ferrisBoostT > 0){
    lifeState.ferrisBoostT -= dt;
    if(lifeState.ferrisBoostT <= 0 && lifeState.fBase !== null) F.base = lifeState.fBase;
  }

  // 花车巡游：开头 12 秒住客停步观看
  const paradeOn = !!(paradeStruct && paradeStruct.active);
  if(paradeOn && !lifeState.prevParade){
    lifeState.paradeWatchT = 12;
    if(!lifeState.paradeEventDone){
      lifeState.paradeEventDone = true;
      addParkEvent('花车巡游', '南侧巡游大道', '花车巡游驶出南大道，两位旗手摇着星旗开道，三位住客停下手里的事，站在路边看了一会儿。', '♪');
      lifeBurst(0, 1.2, 27.5, ['#ff9ab5', '#ffd98a', '#9fe8ff', '#c3b0ff'], 16, 3.0, 1.2);
    }
  }
  if(!paradeOn) lifeState.paradeEventDone = false;
  lifeState.prevParade = paradeOn;
  if(lifeState.paradeWatchT > 0) lifeState.paradeWatchT -= dt;
  const watching = paradeOn && lifeState.paradeWatchT > 0;
  let paradePt = null;
  if(watching && paradeStruct){
    paradePt = paradeStruct.curve.getPointAt(paradeStruct.t);
  }

  // 住客互相碰面
  const pairs = [[0, 1], [1, 2], [2, 0]];
  for(const pr of pairs){
    const a = lifeState.walkers[pr[0]], b = lifeState.walkers[pr[1]];
    if(!a || !b) continue;
    if(a.pauseT > 0 || b.pauseT > 0 || watching) continue;
    if(!a._pairCd) a._pairCd = {};
    const cdk = 'p' + pr[1];
    if(lifeState.time < (a._pairCd[cdk] || 0)) continue;
    if(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 2.25){
      a.pauseT = 2.0; b.pauseT = 2.0; a.partner = b; b.partner = a;
      a._pairCd[cdk] = lifeState.time + 28;
      if(!b._pairCd) b._pairCd = {};
      b._pairCd['p' + pr[0]] = lifeState.time + 28;
      const mx = (a.pos.x + b.pos.x) / 2, mz = (a.pos.z + b.pos.z) / 2;
      spawnLifeEmote(mx, 2.5, mz, '♥', '#ffd98a');
      lifeBurst(mx, 1.4, mz, ['#ff9ab5', '#ffd98a'], 5, 0.6, 0.7);
      const where = LIFE_NODE_NAMES[nearestNode(mx, mz)] || '星屑大道';
      const line = a.name + '和' + b.name + '在' + where + '碰面，' + a.encounterLine;
      addParkEvent(a.name + ' & ' + b.name, where, line, '♥');
    }
  }

  const ctx = { watching: watching, paradePt: paradePt };
  for(const w of lifeState.walkers) updateLifeWalker(w, dt, t, ctx);

  // 表情气泡
  for(let i = lifeState.emotes.length - 1; i >= 0; i--){
    const em = lifeState.emotes[i];
    em.t += dt;
    em.sp.position.y = em.y0 + em.t * 0.55;
    const k = em.t / em.life;
    const sc = 0.58 * (0.65 + 0.55 * Math.sin(Math.min(1, Math.max(0, k)) * Math.PI));
    em.sp.scale.set(sc, sc, 1);
    if(k >= 1){ scene.remove(em.sp); lifeState.emotes.splice(i, 1); }
  }
  // 广播条淡出
  if(lifeState.tickerT > 0){
    lifeState.tickerT -= dt;
    if(lifeState.tickerT <= 0){
      const el = $('#parkTicker'); if(el) el.classList.remove('show');
    }
  }
}

/* ---------- 对外只读接口（供 Muse / agents 写日记取材） ---------- */
const parkLife = {
  getNpcs: function(){
    return lifeState.walkers.map(function(w){
      return {
        id: w.id, name: w.name, role: w.role,
        pos: { x: Number(w.pos.x.toFixed(2)), z: Number(w.pos.z.toFixed(2)) },
        state: w.pauseT > 0 ? 'chat' : w.mode,
        umbrella: !!(w.umbrella && w.umbrella.visible),
        lamp: !!(w.lamp && w.lamp.visible)
      };
    });
  },
  getEvents: function(){
    return ((state.day && state.day.parkEvents) || []).map(function(e){
      return { time: e.time, place: e.where || e.place, who: e.who, text: e.text };
    });
  },
  isShowActive: function(){ return !!lifeState.showOn; },
  getLastBell: function(){ return lifeState.lastBell; }
};
