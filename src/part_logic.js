/* ============================================================
   8. 气泡（DOM 投影）
============================================================ */
const bubbleBox = $('#bubbleBox');
let bubble = null, bubbleSeq = 0;
const ANCH = {
  ticket:   new THREE.Vector3(-7.2, 4.85, 18.6),
  ferris:   new THREE.Vector3(-13.4, 16.6, -8.2),
  carousel: new THREE.Vector3(-17.5, 8.5, 12.5),
  popcorn:  new THREE.Vector3(14.6, 4.6, 6.2),
  ghost:    new THREE.Vector3(15.5, 13.4, -6.5),
  wish:     new THREE.Vector3(0, 8.6, 2),
  park:     new THREE.Vector3(0, 8.4, 15.0)
};
function fixName(s, actor){
  const a = actor || currentActor || museActor;
  return String(s).replace(/纸鸟/g, actorDisplayName(a));
}
function showBubble(anchorVec, speaker, text, dur, delay, actor){
  const t = fixName(text, actor);
  const d = dur || clamp(3200 + t.length * 55, 3600, 7600);
  bubble = { anchor: anchorVec.clone(), speaker: speaker, text: t, born: performance.now() + (delay || 0), dur: d, key: ++bubbleSeq };
}
function updateBubbleDOM(){
  if(!bubble){ bubbleBox.style.display = 'none'; return; }
  const now = performance.now();
  const age = (now - bubble.born) / 1000, dur = bubble.dur / 1000;
  if(age < 0){ bubbleBox.style.display = 'none'; return; }
  if(age > dur){ bubble = null; bubbleBox.style.display = 'none'; return; }
  const v = bubble.anchor.clone().project(camera);
  const ax = (v.x * 0.5 + 0.5) * CW, ay = (-v.y * 0.5 + 0.5) * CH;
  if(v.z > 1 || ax < -120 || ax > CW + 120 || ay < -80 || ay > CH + 100){ bubbleBox.style.display = 'none'; return; }
  if(bubbleBox.dataset.key !== String(bubble.key)){
    bubbleBox.querySelector('.bb-name').textContent = bubble.speaker;
    bubbleBox.querySelector('.bb-text').textContent = bubble.text;
    bubbleBox.dataset.key = String(bubble.key);
  }
  bubbleBox.style.display = 'block';
  const bw = bubbleBox.offsetWidth, bh = bubbleBox.offsetHeight;
  const left = clamp(ax - bw / 2, 10, Math.max(10, CW - bw - 10));
  let top = ay - bh - 24, below = false;
  if(top < 10){ top = ay + 28; below = true; }
  bubbleBox.classList.toggle('below', below);
  bubbleBox.style.left = left + 'px';
  bubbleBox.style.top = top + 'px';
  bubbleBox.style.opacity = clamp(Math.min(1, age / 0.25) * Math.min(1, (dur - age) / 0.45), 0, 1);
}

/* ============================================================
   9. 站点定义（3D 锚点、拾取体、站立点）
============================================================ */
function makePickMesh(geoParams, pos, sid){
  const g = geoParams.cyl ? new THREE.CylinderGeometry(geoParams.cyl[0], geoParams.cyl[0], geoParams.cyl[1], 20) : new THREE.BoxGeometry(geoParams.box[0], geoParams.box[1], geoParams.box[2]);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(pos[0], pos[1], pos[2]);
  m.userData.sid = sid; scene.add(m);
  return m;
}
const STATIONS = {
  ticket: { id:'ticket', name:'售票亭', npc:'票根先生', node:'ticket',
    anchor: ANCH.ticket,
    pick: makePickMesh({ box:[4.8, 4.8, 4.0] }, [-7.2, 2.4, 17.9], 'ticket'),
    ring: [-7.2, 0.05, 20.2] },
  ferris: { id:'ferris', name:'摩天轮', npc:'阿轮', node:'ferris',
    anchor: ANCH.ferris,
    pick: makePickMesh({ box:[13.8, 15.4, 1.6] }, [-13.4, 8.2, -8.9], 'ferris'),
    ring: [-13.4, 0.05, -5.6] },
  carousel: { id:'carousel', name:'旋转木马', npc:'踏雪', node:'carousel',
    anchor: ANCH.carousel,
    pick: makePickMesh({ cyl:[5.1, 6.2] }, [-17.5, 3.4, 12.5], 'carousel'),
    ring: [-11.84, 0.05, 9.10] },
  popcorn: { id:'popcorn', name:'爆米花摊', npc:'砰先生', node:'popcorn',
    anchor: ANCH.popcorn,
    pick: makePickMesh({ box:[4.8, 3.6, 3.8] }, [14.6, 1.9, 6.2], 'popcorn'),
    ring: [16.9, 0.05, 4.0] },
  ghost: { id:'ghost', name:'鬼屋', npc:'小灯', node:'ghost',
    anchor: ANCH.ghost,
    pick: makePickMesh({ box:[6.6, 7.6, 5.0] }, [15.5, 4.8, -6.3], 'ghost'),
    ring: [15.2, 0.05, 1.8] },
  wish: { id:'wish', name:'许愿池', npc:'许愿池', node:'wish',
    anchor: ANCH.wish,
    pick: makePickMesh({ cyl:[4.8, 7.6] }, [0, 3.8, 2], 'wish'),
    ring: [0, 0.05, 8] }
};
STATIONS.ticket.mystery = '售票亭后面那扇门今天虚掩着';
STATIONS.ferris.mystery = '摩天轮最高点，能看见园外有一盏不属于这里的灯';
STATIONS.carousel.mystery = '踏雪说，等它变成真马，第一件事是去看海';
STATIONS.ghost.mystery = '小灯说它其实不怕黑，只是怕一个人';
STATIONS.popcorn.mystery = '砰先生说，每天闭园后会有一个他叫不出名字的客人来买一包爆米花';
STATIONS.wish.mystery = '许愿池底有一枚刻着明天的硬币，正发着光';

Object.keys(STATIONS).forEach(function(id){
  const st = STATIONS[id];
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.28, 40), new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(st.ring[0], st.ring[1], st.ring[2]); ring.visible = false;
  scene.add(ring); st.ringMesh = ring;
});

/* ============================================================
   10. 时间、天气与天空环境（白天 / 黄昏 / 入夜 平滑过渡）
============================================================ */
function timePeriod(m){
  if(m < 16 * 60 + 30) return '白天';
  if(m < 19 * 60) return '黄昏';
  if(m < 23 * 60) return '入夜';
  return '闭园后';
}
function K(m, top, mid, low, hor, sun, hemi, amb, moon, stars, lights, fog, fogC, cloud, hemiC){
  return { m: m, top: top, mid: mid, low: low, hor: hor, sun: sun, hemi: hemi, amb: amb, moon: moon, stars: stars, lights: lights, fog: fog, fogC: fogC, cloud: cloud, hemiC: hemiC };
}
const NIGHT_TOP = [0.016, 0.025, 0.10], NIGHT_MID = [0.115, 0.09, 0.30], NIGHT_LOW = [0.46, 0.22, 0.40], NIGHT_HOR = [0.86, 0.46, 0.44];
const NIGHT_FOG = [0.04, 0.047, 0.15], NIGHT_CLOUD = [0.26, 0.28, 0.50], NIGHT_HEMI = [0.54, 0.61, 1.0];
const SKY_KEYS = [
  K(0,           NIGHT_TOP, NIGHT_MID, NIGHT_LOW, NIGHT_HOR, 0,    0.62, 0.32, 0.95, 0.95, 1.0,  0.0052, NIGHT_FOG, NIGHT_CLOUD, NIGHT_HEMI),
  K(8 * 60,      NIGHT_TOP, NIGHT_MID, NIGHT_LOW, NIGHT_HOR, 0,    0.62, 0.32, 0.95, 0.95, 1.0,  0.0052, NIGHT_FOG, NIGHT_CLOUD, NIGHT_HEMI),
  K(9 * 60,      [0.20, 0.46, 0.88], [0.42, 0.66, 0.96], [0.74, 0.86, 0.95], [0.98, 0.93, 0.82], 1.15, 0.98, 0.55, 0.0, 0.0, 0.30, 0.0016, [0.74, 0.86, 0.96], [1, 1, 1], [0.88, 0.93, 1.0]),
  K(16 * 60 + 30, [0.20, 0.46, 0.88], [0.42, 0.66, 0.96], [0.74, 0.86, 0.95], [0.98, 0.93, 0.82], 1.15, 0.98, 0.55, 0.0, 0.0, 0.30, 0.0016, [0.74, 0.86, 0.96], [1, 1, 1], [0.88, 0.93, 1.0]),
  K(17 * 60 + 40, [0.16, 0.28, 0.66], [0.48, 0.42, 0.72], [0.96, 0.62, 0.44], [1.0, 0.66, 0.38], 0.85, 0.80, 0.44, 0.10, 0.08, 0.55, 0.0030, [0.72, 0.56, 0.46], [1.0, 0.84, 0.72], [0.80, 0.74, 0.92]),
  K(18 * 60 + 50, [0.05, 0.07, 0.24], [0.24, 0.17, 0.46], [0.72, 0.32, 0.45], [0.95, 0.50, 0.40], 0.15, 0.70, 0.36, 0.55, 0.50, 0.85, 0.0044, [0.28, 0.20, 0.34], [0.72, 0.52, 0.62], [0.62, 0.62, 1.0]),
  K(20 * 60,      NIGHT_TOP, NIGHT_MID, NIGHT_LOW, NIGHT_HOR, 0,    0.62, 0.32, 0.95, 0.95, 1.0,  0.0052, NIGHT_FOG, NIGHT_CLOUD, NIGHT_HEMI),
  K(24 * 60,      NIGHT_TOP, NIGHT_MID, NIGHT_LOW, NIGHT_HOR, 0,    0.62, 0.32, 0.95, 0.95, 1.0,  0.0052, NIGHT_FOG, NIGHT_CLOUD, NIGHT_HEMI)
];
let envCur = null;
function computeEnv(m){
  let i = 0;
  while(i < SKY_KEYS.length - 2 && m > SKY_KEYS[i + 1].m) i++;
  const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
  const span = b.m - a.m, k = span > 0 ? clamp((m - a.m) / span, 0, 1) : 0;
  const mix = function(x, y){ return x + (y - x) * k; };
  const mix3 = function(x, y){ return [mix(x[0], y[0]), mix(x[1], y[1]), mix(x[2], y[2])]; };
  return {
    top: mix3(a.top, b.top), mid: mix3(a.mid, b.mid), low: mix3(a.low, b.low), hor: mix3(a.hor, b.hor),
    sun: mix(a.sun, b.sun), hemi: mix(a.hemi, b.hemi), amb: mix(a.amb, b.amb), moon: mix(a.moon, b.moon), stars: mix(a.stars, b.stars),
    lights: mix(a.lights, b.lights), fog: mix(a.fog, b.fog), fogC: mix3(a.fogC, b.fogC), cloud: mix3(a.cloud, b.cloud), hemiC: mix3(a.hemiC, b.hemiC)
  };
}
function refreshEnv(force){
  const m = clamp(state.clock, 0, 24 * 60);
  const key = Math.floor(m * 2);
  if(!force && refreshEnv._key === key && envCur) return;
  refreshEnv._key = key;
  envCur = computeEnv(m);
  const S = structures;
  if(!S.skyMat) return;
  const e = envCur;
  const u = S.skyMat.uniforms;
  u.uTop.value.setRGB(e.top[0], e.top[1], e.top[2]);
  u.uMid.value.setRGB(e.mid[0], e.mid[1], e.mid[2]);
  u.uLow.value.setRGB(e.low[0], e.low[1], e.low[2]);
  u.uHor.value.setRGB(e.hor[0], e.hor[1], e.hor[2]);
  scene.fog.density = e.fog * (weather.id === 'mist' ? 4.0 : 1) * (weather.id === 'rain' ? 1.2 : 1);
  scene.fog.color.setRGB(e.fogC[0], e.fogC[1], e.fogC[2]);
  hemi.intensity = e.hemi; hemi.color.setRGB(e.hemiC[0], e.hemiC[1], e.hemiC[2]);
  amb.intensity = e.amb;
  moonLight.intensity = 0.55 * e.moon;
  sunLight.intensity = e.sun * 1.35;
  // 太阳沿白天弧线走
  const dt9 = clamp((m - 9 * 60) / (17 * 60 + 40 - 9 * 60), 0, 1);
  const sx = -34 + 68 * dt9, sy = 7 + Math.sin(dt9 * Math.PI) * 13;
  sunLight.position.set(sx * 0.5, sy + 6, -16);
  if(S.sun){
    S.sun.position.set(sx * 1.7, sy * 1.65, -118);
    S.sun.visible = e.sun > 0.04;
    S.sunMat.opacity = clamp(e.sun * 1.3, 0, 1);
    S.sunHaloMat.opacity = 0.55 * clamp(e.sun, 0, 1);
  }
  if(S.moon){
    const mo = clamp(e.moon * 1.1, 0, 1);
    S.moon.visible = mo > 0.04; S.moonMat.opacity = mo;
    S.moonHaloMat.opacity = 0.55 * mo; S.moonHalo2Mat.opacity = 0.18 * mo;
  }
  if(S.starsMat) S.starsMat.opacity = clamp(e.stars * 0.95, 0, 1);
  if(S.fireflies) S.fireflies.material.opacity = 0.1 + 0.62 * clamp(e.stars, 0, 1);
  if(S.cloudMat){
    const cl = (weather.id === 'rain') ? [e.cloud[0] * 0.72, e.cloud[1] * 0.76, e.cloud[2] * 0.86] : (weather.id === 'mist' ? [e.cloud[0] * 0.9, e.cloud[1] * 0.9, e.cloud[2] * 0.94] : e.cloud);
    S.cloudMat.color.setRGB(cl[0], cl[1], cl[2]);
    S.cloudMat.emissiveIntensity = 0.08 + 0.17 * (1 - e.stars);
  }
  if(S.rainMat) S.rainMat.color.setRGB(0.81 - 0.35 * e.stars, 0.9 - 0.3 * e.stars, 1.0 - 0.2 * e.stars);
  if(S.fauna && S.fauna.butterflies){
    const showB = e.stars < 0.45 && weather.id !== 'rain' && weather.id !== 'mist';
    S.fauna.butterflies.forEach(function(b){ b.grp.visible = showB; });
  }
  if(S.fauna && S.fauna.rabbits) S.fauna.rabbits.forEach(function(r){ r.grp.visible = weather.id !== 'rain'; });
  // 白天/夜晚：地面、广场、小路、远景建筑与窗灯的色调插值（dayF=1 白天，0 夜晚）
  const dayF = 1 - clamp(e.stars, 0, 1);
  const tint = function(mat, night, day){
    if(!mat) return;
    mat.color.setRGB(night[0] + (day[0] - night[0]) * dayF, night[1] + (day[1] - night[1]) * dayF, night[2] + (day[2] - night[2]) * dayF);
  };
  tint(S.groundMat,  [0.043, 0.094, 0.161], [0.30, 0.52, 0.38]);
  tint(S.plazaMat,   [0.078, 0.125, 0.235], [0.56, 0.54, 0.66]);
  tint(S.pathMat,    [0.180, 0.170, 0.300], [0.62, 0.55, 0.62]);
  tint(S.skylineMat, [0.082, 0.110, 0.260], [0.50, 0.58, 0.80]);
  if(S.pathMat) S.pathMat.emissiveIntensity = 0.55 * e.lights;
  if(S.winMat) S.winMat.opacity = 0.06 + 0.69 * (1 - dayF);
}
function syncWeatherScene(){
  if(rainPts) rainPts.visible = weather.id === 'rain';
  refreshEnv(true);
}
/* 云、兔子、猫、鸭子、蝴蝶的动画 */
function updateAmbient(t, dt){
  const S = structures;
  if(S.clouds){
    for(const c of S.clouds){
      c.grp.position.x += c.speed * dt;
      if(c.grp.position.x > 98) c.grp.position.x = -98;
    }
  }
  const fa = S.fauna; if(!fa) return;
  for(const r of fa.rabbits){
    const a = t * r.sp + r.ph;
    const x = r.cx + Math.cos(a) * r.rx, z = r.cz + Math.sin(a) * r.rz;
    const hop = Math.abs(Math.sin(t * 5.2 + r.ph));
    r.grp.position.set(x, hop * 0.26, z);
    const vx = -Math.sin(a) * r.rx, vz = Math.cos(a) * r.rz;
    r.grp.rotation.y = Math.atan2(-vz, vx);
  }
  for(const c of fa.cats){
    const a = t * c.sp + c.ph;
    const x = c.cx + Math.cos(a) * c.rx, z = c.cz + Math.sin(a) * c.rz;
    c.grp.position.set(x, 0, z);
    const vx = -Math.sin(a) * c.rx, vz = Math.cos(a) * c.rz;
    c.grp.rotation.y = Math.atan2(-vz, vx);
    const tails = c.grp.userData.tails;
    if(tails) for(let i = 0; i < tails.length; i++){ tails[i].position.y = 0.42 + i * 0.07 + Math.sin(t * 3 + i * 0.8) * 0.06; tails[i].rotation.z = 0.3 + Math.sin(t * 2.4 + i) * 0.2; }
  }
  for(const d of fa.ducks){
    const a = t * d.sp + d.ph;
    const x = d.cx + Math.cos(a) * d.rx, z = d.cz + Math.sin(a) * d.ry;
    d.grp.position.set(x, 0.675 + Math.sin(t * 2.2 + d.ph) * 0.025, z);
    const vx = -Math.sin(a) * d.rx, vz = Math.cos(a) * d.ry;
    d.grp.rotation.y = Math.atan2(-vz, vx) + Math.sin(t * 1.3 + d.ph) * 0.25;
  }
  for(const b of fa.butterflies){
    const a = t * b.sp + b.ph;
    b.grp.position.set(b.cx + Math.cos(a) * b.r, 0.95 + Math.sin(t * 3.1 + b.ph) * 0.35, b.cz + Math.sin(a * 1.3) * b.r);
    b.grp.rotation.y = -a * 1.3;
    const flap = Math.sin(t * 24 + b.ph) * 0.9;
    b.wl.rotation.z = 0.25 + flap; b.wr.rotation.z = -0.25 - flap;
  }
}

/* ============================================================
   11. 音效
============================================================ */
let actx = null, ambientGain = null;
function ensureAudio(){
  if(actx){
    if(actx.state === 'suspended'){ try{ actx.resume(); }catch(e){} }
    return actx;
  }
  try{
    actx = new (window.AudioContext || window.webkitAudioContext)();
    ambientGain = actx.createGain();
    ambientGain.gain.value = state.soundOn ? 0.55 : 0;
    ambientGain.connect(actx.destination);
  }catch(e){ actx = null; }
  return actx;
}
function beep(freq, dur, type, gain, when, bus){
  if(!state.soundOn) return;
  const ac = ensureAudio(); if(!ac) return;
  try{
    const t0 = (when || 0) + ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain || 0.04, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (dur || 0.15));
    o.connect(g); g.connect(bus || ac.destination);
    o.start(t0); o.stop(t0 + (dur || 0.15) + 0.03);
  }catch(e){}
}
/* 轻量环境音乐盒：首次点击/按键后才会出声；白天稀疏、黄昏入夜更密，带一点低音铺底 */
const MUSIC_BOX = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
function ambientNote(){
  if(!actx || !ambientGain || !state.soundOn || document.hidden || actx.state !== 'running') return;
  const night = (typeof envCur !== 'undefined' && envCur) ? clamp(envCur.stars, 0, 1) : 0.5;
  const now = actx.currentTime;
  const play = function(freq, delay, dur, vol, type){
    try{
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'triangle'; o.frequency.setValueAtTime(freq, now + delay);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.exponentialRampToValueAtTime(vol, now + delay + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      o.connect(g); g.connect(ambientGain);
      o.start(now + delay); o.stop(now + delay + dur + 0.05);
    }catch(e){}
  };
  const idx = Math.floor(Math.random() * MUSIC_BOX.length);
  play(MUSIC_BOX[idx], 0, 1.9 + night * 0.5, 0.020 + Math.random() * 0.010, 'triangle');
  if(Math.random() < 0.42){
    const idx2 = (idx + (Math.random() < 0.5 ? 1 : 2)) % MUSIC_BOX.length;
    play(MUSIC_BOX[idx2], 0.22 + Math.random() * 0.12, 1.5, 0.011 + Math.random() * 0.006, 'sine');
  }
  if(Math.random() < 0.15) play(idx % 2 ? 130.81 : 98.0, 0, 4.0, 0.026, 'sine');
}
function chime(){
  const notes = [523.25, 587.33, 659.25, 783.99, 880];
  const f = pick(notes);
  beep(f, 0.18, 'sine', 0.035);
  setTimeout(function(){ beep(f * 1.5, 0.22, 'sine', 0.022); }, 90);
}

/* ============================================================
   12. 手账记录与侧栏渲染
============================================================ */
function toast(msg, ms){
  const el = $('#toast');
  el.textContent = fixName(msg);
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(function(){ el.classList.remove('show'); }, ms || 2200);
}
function addSouvenir(name){ if(!state.day.souvenirs.includes(name)) state.day.souvenirs.push(name); }
function addMystery(text){ if(!state.day.mysteries.includes(text) && state.day.mysteries.length < 4) state.day.mysteries.push(text); }
function remember(key, obj){
  if(!state.memories[key]) state.memories[key] = [];
  state.memories[key].unshift(obj);
  if(state.memories[key].length > 4) state.memories[key].length = 4;
}
function actorDoneMap(actor){ return actor.slot === 'muse' ? state.day.done : state.day.visitorDone; }
function isDone(key){ return !!(currentActor && actorDoneMap(currentActor)[key]); }
function setDone(key){ actorDoneMap(currentActor)[key] = true; save(); }
function addActorMood(slot, delta){
  const d = state.day;
  if(slot === 'visitor'){ d.visitorMood = clamp(actorMood('visitor') + delta, 0, 100); }
  else d.mood = clamp(d.mood + delta, 0, 100);
}
function log(place, npc, text, opts){
  opts = opts || {};
  const d = state.day;
  const delta = opts.mood || 0;
  const actor = currentActor || museActor;
  if(delta) addActorMood(actor.slot, delta);
  if(opts.item) addSouvenir(opts.item);
  d.log.push({ time: fmtTime(state.clock), place: place, npc: npc, text: fixName(text, actor), mood: delta, item: opts.item || null, actor: actor.slot, actorName: actorDisplayName(actor) });
  save(); renderAside(); chime();
  if(actor.plugin && actor.plugin.setMood) actor.plugin.setMood(moodColor(actor.slot));
}
function getDiary(){
  const d = state.day;
  const vEntries = d.log.filter(function(e){ return e.actor === 'visitor'; }).length;
  return {
    park: '星屑游乐园', date: state.date, weather: weather.name, visitor: museActor ? museActor.name : 'Muse',
    enteredAt: d.enteredAt, exitedAt: d.exitedAt,
    ticketNo: d.ticketNo ? String(d.ticketNo).padStart(3, '0') : null,
    mood: { start: d.moodStart, end: d.mood, label: moodLabel(d.mood) },
    entries: d.log.map(function(e){ return Object.assign({}, e); }),
    souvenirs: d.souvenirs.slice(), mysteries: d.mysteries.slice(), wishes: d.wishes.slice(),
    parkEvents: (d.parkEvents || []).map(function(e){ return { time: e.time, place: e.place, who: e.who, text: e.text }; }),
    actors: {
      muse: { name: museActor ? museActor.name : 'Muse', avatar: getAvatarInfo('muse') ? getAvatarInfo('muse').id : null },
      visitor: { name: visitorActor ? visitorActor.name : '游客', avatar: getAvatarInfo('visitor') ? getAvatarInfo('visitor').id : null,
        mood: typeof d.visitorMood === 'number' ? d.visitorMood : 50, entries: vEntries }
    }
  };
}
function getMarkdown(){
  const d = state.day;
  const lines = [];
  lines.push('# 星屑游乐园 · 今日游园手账');
  lines.push('日期：' + state.date + ' ｜ 天气：' + weather.name + ' ｜ 入园：' + (d.enteredAt || '—') + ' ｜ 离园：' + (d.exitedAt || '—'));
  lines.push((museActor ? museActor.name : 'Muse') + ' 的心情：' + d.moodStart + ' → ' + d.mood + '（' + moodLabel(d.mood) + '）' + (d.ticketNo ? ' ｜ 票根：第 ' + String(d.ticketNo).padStart(3, '0') + ' 号' : ''));
  const vEntries = d.log.filter(function(e){ return e.actor === 'visitor'; });
  if(vEntries.length){
    const vm = typeof d.visitorMood === 'number' ? d.visitorMood : 50;
    lines.push('访客 ' + (visitorActor ? visitorActor.name : '游客') + ' 的心情：' + vm + '（' + moodLabel(vm) + '）｜ 记录了 ' + vEntries.length + ' 条');
  }
  lines.push('');
  lines.push('## 游园纪事');
  if(!d.log.length) lines.push('- （今天还没有故事）');
  for(const e of d.log){
    const npc = (e.npc && e.npc !== e.place) ? ' · ' + e.npc : '';
    const md = e.mood ? '（心情 ' + (e.mood > 0 ? '+' : '') + e.mood + '）' : '';
    const who = e.actor === 'visitor' ? '（' + (e.actorName || '游客') + '）' : '';
    lines.push('- ' + e.time + ' ［' + e.place + npc + '］' + who + e.text + md);
  }
  lines.push('');
  lines.push('## 园区见闻');
  const pev = d.parkEvents || [];
  if(!pev.length) lines.push('- （今天园子里很安静，住客们各忙各的）');
  for(const pe of pev) lines.push('- ' + pe.time + ' ［' + pe.where + '］' + pe.text);
  lines.push('');
  lines.push('## 今日纪念品');
  if(!d.souvenirs.length) lines.push('- 无');
  const cnt = {};
  d.souvenirs.forEach(function(s){ cnt[s] = (cnt[s] || 0) + 1; });
  for(const k in cnt) lines.push('- ' + k + (cnt[k] > 1 ? ' ×' + cnt[k] : ''));
  lines.push('');
  lines.push('## 未解之谜');
  if(!d.mysteries.length) lines.push('- （今天没有留下谜题）');
  d.mysteries.forEach(function(m){ lines.push('- ' + m); });
  return lines.join('\n');
}
function renderAside(){
  const d = state.day;
  const n = museActor ? museActor.name : 'Muse';
  const vn = visitorActor ? visitorActor.name : '游客';
  $('#asDate').textContent = state.date + ' · ' + weather.name + ' · ' + timePeriod(state.clock) + (d.enteredAt ? ' · 入园 ' + d.enteredAt : ' · 尚未入园') + ' · 游客：' + vn;
  $('#moodTitle').textContent = n + '心情';
  $('#moodLabel').textContent = moodLabel(d.mood) + ' · ' + Math.round(d.mood);
  $('#moodFill').style.width = clamp(d.mood, 0, 100) + '%';
  const list = $('#logList');
  list.innerHTML = d.log.map(function(e){
    const npc = (e.npc && e.npc !== e.place) ? ' · ' + escapeHtml(e.npc) : '';
    const who = e.actor === 'visitor' ? '<span class="who">' + escapeHtml(e.actorName || '访客') + '</span>' : '';
    return '<li class="log-item"><div class="log-meta"><span class="log-time">' + escapeHtml(e.time) + '</span>' + who + '<span class="log-place">' + escapeHtml(e.place) + npc + '</span></div><div>' + escapeHtml(e.text) + '</div></li>';
  }).join('');
  $('#logCount').textContent = d.log.length ? '· ' + d.log.length + ' 条' : '';
  $('#logEmpty').style.display = d.log.length ? 'none' : 'block';
  const sou = $('#souvenirs');
  if(!d.souvenirs.length){ sou.innerHTML = '<span class="foot-note">口袋空空</span>'; }
  else {
    const cnt = {}; d.souvenirs.forEach(function(s){ cnt[s] = (cnt[s] || 0) + 1; });
    sou.innerHTML = Object.keys(cnt).map(function(k){ return '<span class="tag">' + escapeHtml(k) + (cnt[k] > 1 ? ' ×' + cnt[k] : '') + '</span>'; }).join('');
  }
  const mys = $('#mysteries');
  mys.innerHTML = d.mysteries.map(function(m){ return '<li>' + escapeHtml(m) + '</li>'; }).join('');
  $('#mysteryEmpty').style.display = d.mysteries.length ? 'none' : 'block';
  if(typeof renderParkEvents === 'function') renderParkEvents();
}

/* ============================================================
   13. 顶栏、按钮、交互条
============================================================ */
function updateChips(){
  $('#chipDate').textContent = state.date;
  $('#chipClock').textContent = fmtTime(state.clock) + ' · ' + timePeriod(state.clock);
  $('#chipWeather').textContent = '天气 · ' + weather.name;
  const open = isOpen();
  $('#chipStatus').innerHTML = '<i class="dot ' + (open ? 'on' : '') + '"></i>' + (open ? '开园中' : '已闭园');
  $('#btnSound').style.opacity = state.soundOn ? '1' : '.45';
}
function updateDock(){
  const b = $('#btnAuto');
  if(!b) return;
  b.disabled = autoRunning || busy || state.day.closed;
  const n = (autoRunning && currentActor) ? currentActor.name : (museActor ? museActor.name : 'Muse');
  b.textContent = autoRunning ? '✦ ' + n + '正在游园…' : '✦ 让它自己逛';
  const vb = $('#btnVisitorAuto');
  if(vb){ vb.disabled = autoRunning || busy || state.day.closed; vb.textContent = (autoRunning && currentActor && currentActor.slot === 'visitor') ? '游客正在逛…' : '游客自己逛'; }
}
const interactBar = $('#interactBar');
function showBar(){ interactBar.style.display = 'flex'; }
function hideBar(){ interactBar.style.display = 'none'; interactBar.innerHTML = ''; }

async function copyText(txt){
  try{
    await navigator.clipboard.writeText(txt);
    toast('已复制到手账剪贴板');
  }catch(e){
    try{
      const ta = document.createElement('textarea');
      ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      toast('已复制');
    }catch(err){ toast('复制失败，请手动选择文本'); }
  }
}
function closePark(){
  if(state.day.closed) return;
  if(state.day.log.length) log('钟楼', '园长留的灯', '闭园钟响了，园里的灯一盏盏暗下去。园长留的那盏还亮着。');
  state.day.closed = true; state.clock = 23 * 60;
  if(!state.day.exitedAt) state.day.exitedAt = fmtTime(state.clock);
  showBubble(ANCH.park, '园长留的灯', '“闭园钟响了。手账已经写好了，晚安。”', 6200);
  toast('今日闭园 · 晚安');
  save(); renderAside(); updateChips(); updateDock(); refreshEnv(true);
}
function setClock(min){
  if(autoRunning || busy){ toast('等它玩完这一项'); return; }
  state.clock = clamp(min, 0, 23 * 60);
  if(state.clock < 23 * 60 && state.day.closed) state.day.closed = false;
  if(state.clock >= 23 * 60){ closePark(); return; }
  save(); updateChips(); updateDock(); renderAside(); refreshEnv(true);
  toast('园内时间：' + fmtTime(state.clock) + ' · ' + timePeriod(state.clock));
}
function cycleWeather(){
  const i = WEATHERS.findIndex(function(w){ return w.id === weather.id; });
  weather = WEATHERS[(i + 1) % WEATHERS.length];
  state.weatherId = weather.id;
  syncWeatherScene();
  save(); updateChips(); renderAside();
  toast('天气换成了：' + weather.name);
}
function resetActorToHome(actor){
  if(!actor) return;
  if(actor.riding) dismountActor(actor);
  actor.pos.set(actor.home.x, 0, actor.home.z);
  actor.path = []; actor.pathIdx = 0; actor.moving = false; actor.onArrive = null;
  actor.yaw = actor.slot === 'visitor' ? -1.78 : -1.32; actor.phase = 0; actor.state = 'idle'; actor.root.visible = true; actor.tag.visible = true;
}
function newDay(){
  if(autoRunning || busy){ toast('先等它玩完这一项'); return; }
  state.date = todayStr(); state.clock = 10 * 60; state.weatherId = null;
  weather = resolveWeather(); syncWeatherScene();
  state.day = newDayObj();
  state.day.parkEvents = [];
  bubble = null; hideBar();
  ghostMode = false; autoGhostOn = false;
  ghostPos.x = ghostBase.x; ghostPos.y = ghostBase.y; ghostPos.z = ghostBase.z;
  ghostGame.progress = 0; ghostGame.target.x = ghostBase.x - 4.2; ghostGame.target.z = ghostBase.z + 3.8;
  F.angle = 0.35; F.vel = F.base; C.angle = 0; C.vel = C.base;
  for(let i = 0; i < horseRiders.length; i++) horseRiders[i] = null;
  if(paradeStruct){
    paradeStruct.t = 0; paradeStruct.active = false; paradeStruct.group.visible = false;
    if(paradeStruct.performers) paradeStruct.performers.forEach(function(pf){ pf.grp.visible = false; });
  }
  if(typeof resetParkLife === 'function') resetParkLife();
  resetActorToHome(museActor); resetActorToHome(visitorActor);
  currentActor = museActor;
  save(); refreshEnv(true); renderAside(); updateChips(); updateDock();
  toast('新的一天，开园了');
  setTimeout(function(){
    if(!actors.muse) return;
    showBubble(ANCH.ticket, '票根先生', '“' + museActor.name + '，' + (state.clock < 16 * 60 ? '下午好' : '晚上好') + '。点一点园子里的设施带我去玩，或者让我自己逛一圈。”', 6200, 500);
  }, 10);
}

/* ============================================================
   14. 各设施的互动
============================================================ */
async function actTicket(){
  const d = state.day;
  const slot = currentActor.slot;
  const already = isDone('ticket');
  if(already){
    const no = String((slot === 'muse' ? d.ticketNo : d.visitorTicketNo) || state.ticketNo || 0).padStart(3, '0');
    showBubble(ANCH.ticket, '票根先生', '票根先生朝你晃了晃票夹：“第 ' + no + ' 号，玩得开心。”', 4200);
    await sleep(500);
    return;
  }
  state.ticketNo = (typeof state.ticketNo === 'number' ? state.ticketNo : 40) + 1;
  if(slot === 'muse') d.ticketNo = state.ticketNo; else d.visitorTicketNo = state.ticketNo;
  const no = String(state.ticketNo).padStart(3, '0');
  const firstEver = state.visits === 0 && !state.memories.ticket.length;
  const prev = state.memories.ticket[0];
  const who = currentActor.name;
  let line, logText;
  if(prev && prev.date !== state.date){
    line = '“你又来啦。”票根先生扶了扶眼镜，“上次是 ' + prev.date.slice(5) + '，第 ' + prev.no + ' 号票根我还压在玻璃板下面。今天是第 ' + no + ' 号，' + weather.name + '。”';
    logText = '凭第 ' + no + ' 号票根入园。票根先生认得' + who + '：“上次第 ' + prev.no + ' 号票根我还留着呢。”';
  } else if(firstEver){
    line = '“新面孔的客人？”老猫推了推眼镜，“第 ' + no + ' 号票根，拿好。今天' + weather.name + '，' + weather.line + '”';
    logText = '在售票亭领了第 ' + no + ' 号票根，第一次进星屑游乐园。票根先生说：' + weather.line;
  } else {
    line = '“你好。”票根先生撕下第 ' + no + ' 号票根，“今天' + weather.name + '，' + weather.line + '”';
    logText = '凭第 ' + no + ' 号票根入园。票根先生说：' + weather.line;
  }
  if(slot === 'muse' && !d.entered){ d.entered = true; d.enteredAt = fmtTime(state.clock); }
  showBubble(ANCH.ticket, '票根先生', line, 6000);
  log('售票亭', '票根先生', logText, { mood: 6, item: '票根 #' + no });
  if(d.mysteries.length === 0) addMystery(STATIONS.ticket.mystery);
  remember('ticket', { date: state.date, no: no, line: line.slice(0, 22) });
  setDone('ticket');
  await sleep(1300);
}

async function actFerris(){
  const first = !isDone('ferris');
  F.vel = 1.25;
  await sleep(850);
  const gossip = pick(GOSSIP);
  const prev = state.memories.alun[0];
  let line, logText;
  if(prev && prev.date !== state.date){
    line = '“你上回说‘' + prev.note + '’来着……”阿轮慢吞吞地转着轮子，“今天我从最高点看见：' + gossip + '。”';
    logText = '坐上摩天轮转到最高点。阿轮还记得上次的见闻，今天他说：“' + gossip + '。”';
  } else if(!prev){
    line = '“坐稳咯——”阿轮慢慢把轮子转起来，“最高点的风是甜的。今天我从上面看见：' + gossip + '。”';
    logText = '第一次坐摩天轮。阿轮在最高点指着远处说：“' + gossip + '。”';
  } else {
    line = '“又上来啦。”阿轮稳稳地转着轮子，“今天从最高点看见：' + gossip + '。”';
    logText = '坐上摩天轮转到最高点。阿轮说：“' + gossip + '。”';
  }
  showBubble(ANCH.ferris, '阿轮', line, 6200);
  log('摩天轮', '阿轮', logText, { mood: 7, item: first ? '一片最高点的风' : null });
  if(first) addMystery(STATIONS.ferris.mystery);
  if(first) remember('alun', { date: state.date, note: gossip.slice(0, 14) });
  setDone('ferris');
  await sleep(1100);
}

function askChoice(r){
  return new Promise(function(res){
    interactBar.innerHTML =
      '<div class="ib-title">踏雪的问题</div>' +
      '<div class="ib-q">' + escapeHtml(r.q) + '</div>' +
      '<div class="row">' + r.opts.map(function(o, i){ return '<button class="opt" data-i="' + i + '">' + escapeHtml(o) + '</button>'; }).join('') + '</div>';
    showBar();
    $$('.opt').forEach(function(b){
      if(b.dataset.i !== undefined){
        b.onclick = function(){ hideBar(); res(Number(b.dataset.i)); };
      }
    });
  });
}
async function actCarousel(opts){
  const first = !isDone('carousel');
  C.vel = 1.5;
  const mounted = mountActor(currentActor);
  if(mounted) await sleep(600);
  const r = pick(RIDDLES);
  let ans = null;
  if(opts && opts.auto){
    await sleep(900);
    ans = Math.random() < 0.72 ? r.a : pick([0, 1, 2].filter(function(i){ return i !== r.a; }));
  } else {
    ans = await askChoice(r);
  }
  if(ans === null){ if(mounted) dismountActor(currentActor); return; }
  const ok = ans === r.a;
  const prev = state.memories.taxue[0];
  const remembered = prev && prev.date !== state.date ? '踏雪记得你上次' + (prev.ok ? '答对了' : '没答上来') + '，今天它把问题攥得更紧。' : '';
  if(ok){
    showBubble(ANCH.carousel, '踏雪', (remembered ? remembered + ' ' : '') + '踏雪点点头：“' + r.ok + '”', 6000);
    log('旋转木马', '踏雪', remembered + '踏雪问：“' + r.q + '”' + currentActor.name + '答：“' + r.opts[r.a] + '”。' + r.ok, { mood: 8, item: '一片星屑味的木屑' });
    if(first) addMystery(STATIONS.carousel.mystery);
  } else {
    showBubble(ANCH.carousel, '踏雪', '踏雪摇了摇头：“' + r.no + '”它说，等你想明白了再来。', 5400);
    log('旋转木马', '踏雪', remembered + '踏雪问：“' + r.q + '”' + currentActor.name + '选了“' + r.opts[ans] + '”，踏雪摇摇头：“' + r.no + '”', { mood: 2 });
  }
  remember('taxue', { date: state.date, ok: ok });
  setDone('carousel');
  await sleep(1100);
  if(currentActor.riding) dismountActor(currentActor);
  await sleep(350);
}

function actPopcorn(){
  const d = state.day;
  d.popBatches++;
  const burnt = Math.random() < 0.34;
  if(burnt) d.popBurnt++;
  const n = burnt ? 14 : 30;
  for(let i = 0; i < n; i++){
    sparkFx.spawn(POS.popcorn.x + rnd(-0.7, 0.7), 2.6, POS.popcorn.z + rnd(-0.5, 0.5), rnd(-1.8, 1.8), rnd(2.6, 5.2), rnd(-1.6, 1.6), '#fff1c9', rnd(0.7, 1.2), 8.5);
  }
  const prev = state.memories.bang[0];
  const carry = (prev && prev.date !== state.date) ? '砰先生还记得上次' + (prev.burnt ? '炸糊了' : '爆得很响') + '，' : '';
  let line, logText;
  if(burnt){
    line = '“砰——”第 ' + d.popBatches + ' 锅有点糊。' + pick(POP_LINES_BURNT);
    logText = carry + '砰先生今天第 ' + d.popBatches + ' 锅炸糊了，还是把一颗没糊的幸运玉米塞给了' + currentActor.name + '。';
  } else {
    line = '“砰！！”第 ' + d.popBatches + ' 锅' + pick(POP_LINES_OK);
    logText = carry + '砰先生今天第 ' + d.popBatches + ' 锅爆得又白又响，送了一颗幸运玉米。';
  }
  showBubble(ANCH.popcorn, '砰先生', line, 5200);
  log('爆米花摊', '砰先生', logText, { mood: 5, item: '幸运玉米' });
  if(!isDone('popcorn')) addMystery(STATIONS.popcorn.mystery);
  remember('bang', { date: state.date, burnt: burnt });
  setDone('popcorn');
}

/* ----- 鬼屋：光束引小灯 ----- */
let ghostMode = false, autoGhostOn = false;
const ghostGame = { target: { x: ghostBase.x - 4.2, z: ghostBase.z + 3.8 }, progress: 0, resolve: null, autoResolve: null };
function startGhostGame(){
  return new Promise(function(res){
    ghostGame.progress = 0;
    ghostGame.target.x = ghostBase.x - 4.2; ghostGame.target.z = ghostBase.z + 3.8;
    ghostGame.resolve = res; ghostMode = true;
    interactBar.innerHTML =
      '<div class="ib-title">鬼屋 · 小灯</div>' +
      '<div class="ib-q">移动鼠标或手指，用光束给小灯引路，陪它走完这一段。</div>' +
      '<div class="ib-progress"><i id="ghostProg"></i></div>' +
      '<div class="row"><button class="opt" id="ghostCancel">先不玩了</button></div>';
    showBar();
    $('#ghostCancel').onclick = function(){
      ghostMode = false; hideBar();
      const r = ghostGame.resolve; ghostGame.resolve = null;
      if(r) r(false);
    };
  });
}
function autoGhost(){
  return new Promise(function(res){
    ghostGame.progress = 0;
    ghostGame.autoResolve = res; ghostMode = true; autoGhostOn = true;
    interactBar.innerHTML =
      '<div class="ib-title">鬼屋 · 小灯</div>' +
      '<div class="ib-q">' + currentActor.name + '举着光，领着小灯慢慢走……</div>' +
      '<div class="ib-progress"><i id="ghostProg"></i></div>';
    showBar();
  });
}
function finishGhost(){
  const prev = state.memories.xiaodeng[0];
  const first = !isDone('ghost');
  let line, logText;
  if(prev && prev.date !== state.date){
    line = '小灯提着小灯笼飘在前面，回头小声说：“今天我记得路了。不过，还是想让你陪着。”';
    logText = '又陪小灯走完鬼屋的一段。小灯说：“今天我记得路了。不过，还是想让你陪着。”';
  } else {
    line = '小灯提着小灯笼，声音细细的：“谢谢你陪小灯走完这一段。其实我不是怕黑，我只是怕一个人。”';
    logText = '举着光陪小灯走完鬼屋的一段。小灯说：“其实我不是怕黑，我只是怕一个人。”';
  }
  showBubble(ANCH.ghost, '小灯', line, 6000);
  log('鬼屋', '小灯', logText, { mood: 9, item: first ? '一小瓶磷光' : null });
  if(first) addMystery(STATIONS.ghost.mystery);
  remember('xiaodeng', { date: state.date });
  setDone('ghost');
  autoGhostOn = false;
}
async function actGhost(opts){
  if(opts && opts.auto){
    await autoGhost();
    finishGhost();
    await sleep(1400);
    return;
  }
  const ok = await startGhostGame();
  if(ok) finishGhost();
}

/* ----- 许愿池 ----- */
function askWish(){
  return new Promise(function(res){
    interactBar.innerHTML =
      '<div class="ib-title">许愿池</div>' +
      '<div class="ib-q">往池里丢一枚星币，许个愿（不写也行）。</div>' +
      '<div class="row"><input id="wishInput" maxlength="40" placeholder="写一句愿望…" autocomplete="off"><button class="opt default" id="wishGo">投币</button><button class="opt" id="wishSkip">只看不投</button></div>';
    showBar();
    const done = function(v){ hideBar(); res(v); };
    $('#wishGo').onclick = function(){ done(($('#wishInput').value || '').trim()); };
    $('#wishSkip').onclick = function(){ done(undefined); };
    $('#wishInput').addEventListener('keydown', function(e){ if(e.key === 'Enter') $('#wishGo').click(); });
    setTimeout(function(){ const el = $('#wishInput'); if(el) try{ el.focus(); }catch(e){} }, 60);
  });
}
async function actWish(opts){
  const pool = structures.pool;
  let wish;
  if(opts && opts.auto){
    await sleep(650);
    wish = pick(WISHES);
  } else {
    wish = await askWish();
  }
  if(wish === undefined){
    pool.addRipple(POS.pool.x + rnd(-1, 1), POS.pool.z + rnd(-0.6, 0.6));
    showBubble(ANCH.wish, '许愿池', '水面晃了晃，池底那些发光的愿望轻轻碰在一起，像在说悄悄话。', 4800);
    log('许愿池', '许愿池', '在许愿池边站了一会儿，没投币，只看着池底那些发光的愿望。', { mood: 3 });
  } else {
    pool.tossCoin(POS.pool.x + rnd(-0.8, 0.8), POS.pool.z + rnd(-0.5, 0.5));
    await sleep(320);
    if(wish){
      state.day.wishes.push(wish);
      showBubble(ANCH.wish, '许愿池', '“叮——”星币沉下去，池底多了一颗发光的愿望：「' + wish + '」', 5200);
      log('许愿池', '许愿池', '往许愿池里丢了一枚星币，许愿：“' + wish + '”。', { mood: 5 });
    } else {
      showBubble(ANCH.wish, '许愿池', '“叮——”星币沉下去了，谁也没说话，只听见水声。', 4600);
      log('许愿池', '许愿池', '往许愿池里丢了一枚星币，没许愿，只听见“叮”的一声。', { mood: 4 });
    }
  }
  if(!isDone('wish')) addMystery(STATIONS.wish.mystery);
  setDone('wish');
  await sleep(1000);
}

async function act(id, opts){
  switch(id){
    case 'ticket': return actTicket(opts);
    case 'ferris': return actFerris(opts);
    case 'carousel': return actCarousel(opts);
    case 'popcorn': return actPopcorn(opts);
    case 'ghost': return actGhost(opts);
    case 'wish': return actWish(opts);
    case 'coaster': return actCoaster(opts);
    case 'train': return actTrain(opts);
    case 'theater': return actTheater(opts);
    case 'lake': return actLake(opts);
    case 'sweet': return actSweet(opts);
  }
}
async function visitStation(id, opts){
  const st = STATIONS[id];
  if(!st) return;
  await walkActor(currentActor, WALK_NODES[st.node]);
  await act(id, opts || {});
}
async function manualVisit(id, actor){
  actor = actor || museActor;
  if(autoRunning || busy) return;
  if(!isOpen()){ toast('园子已经睡了，按“新的一天”明天再来'); return; }
  if(!STATIONS[id]) return;
  const prev = currentActor || museActor;
  busy = true; currentActor = actor; updateDock();
  try{ await visitStation(id, { auto: false }); }
  finally {
    if(currentActor.riding) dismountActor(currentActor);
    currentActor = prev; busy = false; updateDock(); save();
  }
}
function visitParade(){
  if(!paradeStruct || !paradeStruct.active){ toast('花车还没出来呢（22:00 以后才有）'); return; }
  if(isDone('parade')){ toast('花车已经绕到园区那头去了，明天再来吧'); return; }
  setDone('parade');
  const p = paradeStruct.group.position;
  showBubble(new THREE.Vector3(p.x, p.y + 2.6, p.z), '星屑号花车', '花车上的灯朝你眨了眨眼，撒下一张亮晶晶的彩纸。', 5200);
  log('花车巡游', '星屑号', '闭园前的花车巡游经过眼前，车上的灯朝' + currentActor.name + '眨了眨眼，撒下一张彩纸。', { mood: 8, item: '巡游彩纸' });
}

/* ============================================================
   15. 自动游园与游客接口
============================================================ */
async function autoPlayFor(actor){
  actor = actor || museActor;
  if(autoRunning) return getDiary();
  if(busy){ toast('有角色正在玩，稍等一下'); return getDiary(); }
  if(state.day.closed || state.clock >= 23 * 60){ toast('园子已经睡了，按“新的一天”再逛吧'); return getDiary(); }
  autoRunning = true; busy = true; const prevActor = currentActor || museActor; currentActor = actor;
  updateDock(); updateChips(); $('#tip3d').style.display = 'none';
  try{
    const all = ['ticket', 'ferris', 'carousel', 'popcorn', 'ghost', 'wish', 'coaster', 'train', 'theater', 'lake', 'sweet'];
    const order = [];
    if(!isDone('ticket')) order.push('ticket');
    const rest = shuffle(all.filter(function(id){ return id !== 'ticket' && !isDone(id); }));
    for(const id of rest){ if(order.length >= 6) break; order.push(id); }
    if(order.length < 2){
      const again = shuffle(all.slice());
      for(const id of again){ if(order.length >= 3) break; if(!order.includes(id)) order.push(id); }
    }
    for(const id of order){
      if(state.day.closed) break;
      await visitStation(id, { auto: true });
      await sleep(520);
    }
    if(!state.day.closed){
      await walkActor(actor, WALK_NODES.home);
      if(actor.slot === 'muse'){
        if(!state.day.entered){ state.day.entered = true; state.day.enteredAt = fmtTime(state.clock); }
        if(!state.day.exitedAt) state.day.exitedAt = fmtTime(state.clock);
        state.visits = (state.visits || 0) + 1;
        if(state.day.mysteries.length === 0) addMystery(pick(EXTRA_MYSTERIES));
        launchFireworks();
        toast('逛完啦，今日手账写好了');
        if(window.innerWidth <= 920) $('#aside').classList.add('open');
      } else {
        toast(actor.name + '逛完啦');
      }
      save(); renderAside();
    }
  } finally {
    autoRunning = false; busy = false; hideBar(); currentActor = prevActor;
    updateDock(); updateChips(); save(); renderAside();
  }
  return getDiary();
}
function autoPlay(){ return autoPlayFor(museActor); }
function launchFireworks(){
  const cols = ['#ffd98a', '#ff9ab5', '#9fe8ff', '#c3b0ff', '#b8ffcf'];
  for(let i = 0; i < 5; i++){
    setTimeout(function(){
      const cx = rnd(-14, 14), cy = rnd(14, 21), cz = rnd(-18, -6);
      const col = cols[i % cols.length];
      for(let k = 0; k < 46; k++){
        const th = Math.random() * Math.PI * 2, ph = Math.acos(rnd(-1, 1)), sp = rnd(3.2, 7.5);
        sparkFx.spawn(cx, cy, cz, Math.sin(ph) * Math.cos(th) * sp, Math.cos(ph) * sp, Math.sin(ph) * Math.sin(th) * sp, col, rnd(0.8, 1.4), 2.6);
      }
      beep(880 - i * 70, 0.25, 'triangle', 0.025);
    }, i * 380);
  }
}
function visitorSay(text, opts){
  opts = opts || {};
  const txt = String(text === undefined || text === null ? '' : text).trim();
  if(!txt || !visitorActor) return false;
  if(visitorActor.riding) dismountActor(visitorActor);
  const prev = currentActor || museActor;
  currentActor = visitorActor;
  try{
    const anchor = new THREE.Vector3(visitorActor.pos.x, visitorActor.height + 0.9, visitorActor.pos.z);
    showBubble(anchor, visitorActor.name, txt, opts.duration || clamp(3200 + txt.length * 60, 3600, 8200));
    log(opts.place || '游园小记', visitorActor.name, txt, { mood: (typeof opts.mood === 'number' ? opts.mood : 2) });
  } finally {
    currentActor = prev;
  }
  return true;
}

/* ============================================================
   15.5 园区导览小地图（SVG，可点地标聚焦；实时显示两位角色位置）
============================================================ */
const MM_W = 220, MM_H = 190, MM_PAD = 8;
const MM_SX = (MM_W - MM_PAD * 2) / 112, MM_SZ = (MM_H - MM_PAD * 2) / 96;
const mmX = function(x){ return +(MM_PAD + (x + 56) * MM_SX).toFixed(1); };
const mmY = function(z){ return +(MM_PAD + (z + 48) * MM_SZ).toFixed(1); };
const MM_PINS = [
  { sid: 'wish', x: 0, z: 2, icon: '⛲', name: '许愿池·星冠缪斯', rad: 33 },
  { sid: 'ticket', x: -7.2, z: 17.9, icon: '🎟', name: '售票亭', rad: 28 },
  { sid: 'ferris', x: -13.4, z: -9.2, icon: '🎡', name: '摩天轮', rad: 40 },
  { sid: 'carousel', x: -18, z: 13, icon: '🎠', name: '旋转木马', rad: 36 },
  { sid: 'popcorn', x: 14.6, z: 6.2, icon: '🍿', name: '爆米花摊', rad: 28 },
  { sid: 'ghost', x: 15.5, z: -8.5, icon: '👻', name: '迷雾庄园', rad: 40 },
  { sid: 'coaster', x: -33, z: -11, icon: '🎢', name: '星环过山车', rad: 44 },
  { sid: 'theater', x: -15, z: -20, icon: '🎭', name: '星光剧场', rad: 40 },
  { sid: 'lake', x: 28, z: 6, icon: '🦢', name: '许愿湖', rad: 40 },
  { sid: 'train', x: -30.5, z: 17.3, icon: '🚝', name: '星环列车站', rad: 42 },
  { sid: 'sweet', x: -16.4, z: 4.8, icon: '🍭', name: '云朵甜品车', rad: 30 }
];
function buildMinimap(){
  const svg = $('#mmSvg'); if(!svg) return;
  let s = '';
  const cx = mmX(0), cz2 = mmY(-2);
  s += '<ellipse cx="' + cx + '" cy="' + cz2 + '" rx="' + (56 * MM_SX).toFixed(1) + '" ry="' + (46 * MM_SZ).toFixed(1) + '" fill="rgba(14,30,40,.78)" stroke="rgba(255,217,138,.34)" stroke-width="1.2"/>';
  s += '<ellipse cx="' + mmX(28) + '" cy="' + mmY(6) + '" rx="' + (8.7 * MM_SX).toFixed(1) + '" ry="' + (8.2 * MM_SZ).toFixed(1) + '" fill="rgba(47,143,208,.78)" stroke="rgba(159,232,255,.55)" stroke-width="1"/>';
  s += '<ellipse cx="' + mmX(0) + '" cy="' + mmY(30.2) + '" rx="' + (26 * MM_SX).toFixed(1) + '" ry="' + (6 * MM_SZ).toFixed(1) + '" fill="none" stroke="rgba(255,154,181,.35)" stroke-width="1" stroke-dasharray="3 3"/>';
  // 中央广场 + 环路 + 9 条放射/外环大道（与 3D 路网同构的示意）
  s += '<circle cx="' + mmX(0) + '" cy="' + mmY(2) + '" r="' + (11.5 * MM_SX).toFixed(1) + '" fill="rgba(168,150,206,.22)" stroke="rgba(255,217,138,.22)" stroke-width="1"/>';
  s += '<circle cx="' + mmX(0) + '" cy="' + mmY(2) + '" r="' + (6 * MM_SX).toFixed(1) + '" fill="none" stroke="rgba(214,202,236,.5)" stroke-width="2.2"/>';
  const spokes = [
    [[0, 8], [0, 21.4]],
    [[0, -4.2], [0, -14]],
    [[6, 2], [15.2, 1.8], [18.3, 7.8]],
    [[-6, 2], [-16.4, 2.4]],
    [[-4.2, 6.2], [-11.8, 9.1]],
    [[-5.2, -1.0], [-13.4, -5.6], [-26.4, -4.2]],
    [[-3.4, -3.0], [-9.8, -12.3]],
    [[0, 21.4], [-8.5, 21.8], [-17.2, 21.4], [-24.8, 20.2], [-24.8, 11]]
  ];
  for(const pts of spokes){
    s += '<polyline points="' + pts.map(function(p){ return mmX(p[0]) + ',' + mmY(p[1]); }).join(' ') + '" fill="none" stroke="rgba(214,202,236,.48)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  // 中央许愿池
  s += '<circle cx="' + mmX(0) + '" cy="' + mmY(2) + '" r="' + (4.2 * MM_SX).toFixed(1) + '" fill="rgba(47,143,208,.85)" stroke="rgba(255,217,138,.85)" stroke-width="1"/>';
  s += '<text x="' + mmX(0) + '" y="' + mmY(2) + '" font-size="8" text-anchor="middle" dominant-baseline="central" fill="#ffe6a0" style="pointer-events:none">✦</text>';
  for(const p of MM_PINS){
    const px = mmX(p.x), py = mmY(p.z);
    s += '<g class="mm-pin" data-sid="' + p.sid + '"><title>' + escapeHtml(p.name) + '</title><circle cx="' + px + '" cy="' + py + '" r="7"/><text x="' + px + '" y="' + py + '">' + p.icon + '</text></g>';
  }
  s += '<circle id="mmDotVisitor" class="mm-dot" r="2.7" fill="#ffb347" cx="' + mmX(0.8) + '" cy="' + mmY(15.6) + '"/>';
  s += '<circle id="mmDotMuse" class="mm-dot" r="3" fill="#fff1c5" cx="' + mmX(-0.8) + '" cy="' + mmY(15.6) + '"/>';
  svg.innerHTML = s;
  svg.addEventListener('click', function(ev){
    const g = ev.target && ev.target.closest ? ev.target.closest('.mm-pin') : null;
    if(g) mmFocus(g.getAttribute('data-sid'));
  });
  updateMinimapDots();
}
function mmFocus(sid){
  if(typeof ghostRide !== 'undefined' && ghostRide.active) return;
  const p = MM_PINS.find(function(q){ return q.sid === sid; });
  if(!p) return;
  cam.tx = p.x; cam.tz = p.z; cam.ty = (sid === 'wish') ? 4.6 : 3.6; cam.rad = p.rad;
  hideTip();
  toast('镜头已转向「' + p.name + '」', 1600);
  beep(740, 0.12, 'sine', 0.03);
  beep(1110, 0.18, 'sine', 0.018, 0.06);
}
function updateMinimapDots(){
  const m = document.getElementById('mmDotMuse'), v = document.getElementById('mmDotVisitor');
  if(!m || !v) return;
  if(museActor){ m.setAttribute('cx', mmX(museActor.pos.x)); m.setAttribute('cy', mmY(museActor.pos.z)); }
  if(visitorActor){ v.setAttribute('cx', mmX(visitorActor.pos.x)); v.setAttribute('cy', mmY(visitorActor.pos.z)); }
}

/* ============================================================
   16. 指针交互（多指手势：单指/左键拖动旋转 · 滚轮/双指捏合缩放 · 双指拖动旋转 · 点选设施 · 拖动摩天轮）
============================================================ */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tip = $('#tip3d');
let hoverSid = null;
const ptrs = new Map();          // pointerId -> { x, y, lx, ly }
let gestureMode = 'none';        // none | orbitOrClick | ferris | pinch
let gestureMoved = 0, gestureDownAt = 0, gestureSid = null, gestureDownEv = null;
let pinchDist = 0, pinchRad = 0;

/* 点击地面的星屑反馈（涟漪星环 + 粒子 + 轻音） */
const tapRings = [];
for(let i = 0; i < 4; i++){
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.52, 36),
    new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; ring.visible = false;
  scene.add(ring);
  tapRings.push({ mesh: ring, active: false, t: 0, life: 0.65 });
}
let tapRingCursor = 0;
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _tapVec = new THREE.Vector3();
function groundSparkle(ev){
  if(!ev || ghostRide.active) return;
  try{
    setNdcFromEvent(ev); raycaster.setFromCamera(ndc, camera);
    if(!raycaster.ray.intersectPlane(groundPlane, _tapVec)) return;
    if(Math.abs(_tapVec.x) > 70 || Math.abs(_tapVec.z) > 55) return;
    const r = tapRings[tapRingCursor]; tapRingCursor = (tapRingCursor + 1) % tapRings.length;
    r.mesh.position.set(_tapVec.x, 0.08, _tapVec.z); r.mesh.visible = true; r.active = true; r.t = 0;
    r.mesh.scale.setScalar(0.35); r.mesh.material.opacity = 0.9;
    r.mesh.material.color.set(pick(BULB_COLORS));
    for(let i = 0; i < 12; i++){
      const a = i / 12 * Math.PI * 2 + rnd(-0.18, 0.18), sp = rnd(0.45, 1.25);
      sparkFx.spawn(_tapVec.x + Math.cos(a) * 0.18, 0.14, _tapVec.z + Math.sin(a) * 0.18,
        Math.cos(a) * sp, rnd(1.1, 2.5), Math.sin(a) * sp, pick(BULB_COLORS), rnd(0.55, 0.95), 2.4);
    }
    sparkFx.spawn(_tapVec.x, 0.35, _tapVec.z, 0, 2.8, 0, '#fff4d6', 0.9, 3.0);
    const base = 660 + Math.floor(Math.random() * 3) * 110;
    beep(base, 0.12, 'sine', 0.022);
    beep(base * 1.5, 0.2, 'sine', 0.014, 0.06);
  }catch(e){}
}
function updateTapRings(dt){
  for(const r of tapRings){
    if(!r.active) continue;
    r.t += dt;
    const k = r.t / r.life;
    if(k >= 1){ r.active = false; r.mesh.visible = false; continue; }
    const s = 0.35 + k * 4.8;
    r.mesh.scale.setScalar(s);
    r.mesh.material.opacity = (1 - k) * 0.85;
  }
}

function setNdcFromEvent(ev){
  const r = canvas.getBoundingClientRect();
  ndc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
  ndc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
}
function activePicks(){
  const arr = [];
  for(const id in STATIONS) arr.push(STATIONS[id].pick);
  if(paradeStruct && paradeStruct.active) arr.push(paradeStruct.pick);
  return arr;
}
function pickStation(ev){
  setNdcFromEvent(ev); raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(activePicks(), false);
  if(hits.length && hits[0].object.userData.sid) return hits[0].object.userData.sid;
  return null;
}
function hideTip(){ tip.style.display = 'none'; hoverSid = null; }
function ptrList(){ return Array.from(ptrs.values()); }

canvas.addEventListener('pointerdown', function(ev){
  if(ghostRide.active){ try{ ghostRidePointer(ev, 'down'); }catch(e){} ev.preventDefault(); return; }
  if(ptrs.size === 0){
    gestureMoved = 0; gestureDownAt = performance.now(); gestureSid = null;
    gestureDownEv = { clientX: ev.clientX, clientY: ev.clientY };
    try{ gestureSid = pickStation(ev); }catch(e){}
    gestureMode = (gestureSid === 'ferris') ? 'ferris' : 'orbitOrClick';
  }
  ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, lx: ev.clientX, ly: ev.clientY });
  try{ canvas.setPointerCapture(ev.pointerId); }catch(e){}
  if(ptrs.size === 2){
    const list = ptrList();
    pinchDist = Math.hypot(list[0].x - list[1].x, list[0].y - list[1].y);
    pinchRad = cam.rad;
    gestureMode = 'pinch'; gestureMoved = 99;
    hideTip(); canvas.style.cursor = 'grabbing';
  }
  ev.preventDefault();
});

canvas.addEventListener('pointermove', function(ev){
  const p = ptrs.get(ev.pointerId);
  if(!p){
    // 悬停提示（鼠标 / 触控笔）
    if(ghostRide.active || autoRunning || busy || !isOpen()){ hideTip(); canvas.style.cursor = ghostRide.active ? 'crosshair' : 'default'; return; }
    let sid = null; try{ sid = pickStation(ev); }catch(e){}
    hoverSid = sid;
    if(sid){
      canvas.style.cursor = sid === 'ferris' ? 'grab' : 'pointer';
      const st = STATIONS[sid];
      const extra = sid === 'ferris' ? ' · 拖动转轮盘' : (sid === 'carousel' ? ' · 可以坐上去' : (sid === 'ghost' ? ' · 走进去玩' : (sid === 'coaster' ? ' · 可以乘坐' : (sid === 'train' ? ' · 可以乘坐' : (sid === 'theater' ? ' · 看演出' : (sid === 'lake' ? ' · 放河灯' : ''))))));
      tip.textContent = sid === 'parade' ? '星屑号花车 · 看它一眼' : (st.name + (st.npc && st.npc !== st.name ? ' · ' + st.npc : '') + extra);
      tip.style.display = 'block';
      const r = canvas.getBoundingClientRect();
      tip.style.left = (ev.clientX - r.left + 16) + 'px';
      tip.style.top = (ev.clientY - r.top + 18) + 'px';
    } else {
      canvas.style.cursor = 'grab';
      tip.style.display = 'none';
    }
    return;
  }
  const dx = ev.clientX - p.lx, dy = ev.clientY - p.ly;
  p.lx = ev.clientX; p.ly = ev.clientY; p.x = ev.clientX; p.y = ev.clientY;
  const list = ptrList();
  if(list.length >= 2){
    // 双指：捏合缩放 + 两指中心移动旋转视角
    const a = list[0], c = list[1];
    const d = Math.hypot(a.x - c.x, a.y - c.y);
    if(pinchDist > 0 && d > 1){
      cam.rad = clamp(pinchRad * (pinchDist / d), 16, 92);
      pinchRad = cam.rad; pinchDist = d;
    }
    cam.az -= dx * 0.0045;
    cam.pol = clamp(cam.pol - dy * 0.004, 0.55, 1.45);
    gestureMoved += Math.abs(dx) + Math.abs(dy) + 1;
    hideTip(); canvas.style.cursor = 'grabbing';
    ev.preventDefault();
    return;
  }
  // 单指 / 鼠标左键
  gestureMoved += Math.hypot(dx, dy);
  if(gestureMode === 'ferris' && !ghostRide.active){
    if(gestureMoved > 5){
      F.angle += dx * 0.013;
      F.vel = clamp(dx * 0.7, -4.5, 4.5);
      hideTip(); canvas.style.cursor = 'grabbing';
    }
  } else if(gestureMoved > 5){
    cam.az -= dx * 0.006;
    cam.pol = clamp(cam.pol - dy * 0.005, 0.55, 1.45);
    hideTip(); canvas.style.cursor = 'grabbing';
  }
});

function endPointer(ev){
  if(ghostRide.active){ ptrs.delete(ev.pointerId); return; }
  if(!ptrs.has(ev.pointerId)) return;
  ptrs.delete(ev.pointerId);
  if(ptrs.size === 0){
    const dur = performance.now() - gestureDownAt;
    if(gestureMode !== 'pinch' && gestureMoved <= 6 && dur < 650){
      if(gestureSid) handleClick(gestureSid);
      else groundSparkle(gestureDownEv);
    }
    canvas.style.cursor = 'grab';
    gestureMode = 'none';
  } else if(ptrs.size === 1){
    gestureMode = 'orbitOrClick';
    gestureMoved = 99;   // 双指抬起一指后不触发点击
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', function(ev){ ptrs.delete(ev.pointerId); if(!ptrs.size) gestureMode = 'none'; });
canvas.addEventListener('pointerleave', function(){ hideTip(); });
canvas.addEventListener('wheel', function(ev){
  if(ghostRide.active) return;
  cam.rad = clamp(cam.rad + ev.deltaY * 0.030, 16, 92);
  ev.preventDefault();
}, { passive: false });
canvas.addEventListener('contextmenu', function(ev){ ev.preventDefault(); });

function handleClick(sid){
  if(autoRunning || busy || ghostRide.active) return;
  if(!isOpen()){ toast('园子已经睡了，按“新的一天”明天再来'); return; }
  if(sid === 'parade'){ currentActor = museActor; visitParade(); return; }
  if(sid) manualVisit(sid, museActor);
}

/* ============================================================
   17. 更新循环与渲染
============================================================ */
let lastTs = 0, lastClockMin = -1, trailAcc = 0, ambientT = 0, mmDotAcc = 0;
let perfAcc = 0, perfFrames = 0, perfCooldown = 0, softGL = null;
function isSoftwareGL(){
  try{
    if(!renderer) return false;
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rn = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    return /swiftshader|llvmpipe|software/i.test(String(rn));
  }catch(e){ return false; }
}

function update(dt, t){
  // 园内时钟：现实 2 秒 = 园内 1 分钟
  if(!state.day.closed){
    state.clock += dt * 0.5;
    if(state.clock >= 23 * 60){ state.clock = 23 * 60; closePark(); }
  }
  const envKey = Math.floor(state.clock * 2);
  if(envKey !== refreshEnv._key) refreshEnv(false);

  F.vel += (F.base - F.vel) * Math.min(1, dt * 0.9);
  F.angle += F.vel * dt;
  C.vel += (C.base - C.vel) * Math.min(1, dt * 0.7);
  C.angle += C.vel * dt;

  updateActor(museActor, dt, t);
  updateActor(visitorActor, dt, t);

  structures.ticket.update(t);
  structures.ferris.update(t);
  structures.carousel.update(t);
  structures.popcorn.update(t);
  structures.pool.update(t, dt);
  structures.fireflies.rotation.y = t * 0.03;
  structures.ticket.group.rotation.y = Math.sin(t * 0.3) * 0.012;
  updateAmbient(t, dt);

  // 悬停光环
  for(const id in STATIONS){
    const st = STATIONS[id];
    const on = hoverSid === id && !ghostMode && isOpen() && !autoRunning && !busy;
    st.ringMesh.visible = on;
    if(on){
      const sc = 1 + 0.08 * Math.sin(t * 5);
      st.ringMesh.scale.set(sc, sc, 1);
      st.ringMesh.material.opacity = 0.55 + 0.3 * Math.sin(t * 5);
    }
  }

  // 小灯 & 鬼屋手电
  if(ghostMode){
    if(autoGhostOn){
      const a = t * 3.6;
      ghostGame.target.x = ghostPos.x + Math.cos(a) * 1.5;
      ghostGame.target.z = ghostPos.z + Math.sin(a) * 1.5;
    }
    const k = Math.min(1, dt * 1.6);
    ghostPos.x += (ghostGame.target.x - ghostPos.x) * k;
    ghostPos.z += (ghostGame.target.z - ghostPos.z) * k;
    const dxg = ghostPos.x - ghostGame.target.x, dzg = ghostPos.z - ghostGame.target.z;
    if(Math.hypot(dxg, dzg) < 3.0) ghostGame.progress += dt / 1.7;
    ghostGame.progress = clamp(ghostGame.progress, 0, 1);
    const el = $('#ghostProg');
    if(el) el.style.width = Math.round(ghostGame.progress * 100) + '%';
    if(ghostGame.progress >= 1){
      ghostMode = false; hideBar();
      const r = ghostGame.resolve; ghostGame.resolve = null;
      const ar = ghostGame.autoResolve; ghostGame.autoResolve = null;
      if(ar) ar(true);
      if(r) r(true);
    }
  } else {
    const k = Math.min(1, dt * 1.2);
    ghostPos.x += (ghostBase.x - ghostPos.x) * k;
    ghostPos.z += (ghostBase.z - ghostPos.z) * k;
  }
  ghostPos.y = ghostBase.y + Math.sin(t * 2.4) * 0.12;
  // 全局灯光亮度（白天暗一点，入夜最亮；鬼屋模式只剩一束光）
  const lf = envCur.lights * (ghostMode ? 0.1 : 1);
  for(const l of dimLights) l.intensity = l.userData.base * lf;
  if(ghostMode){
    spot.visible = true; spot.intensity = 130;
    spot.position.set(ghostGame.target.x, 9.5, ghostGame.target.z + 3.5);
    spotTarget.position.set(ghostGame.target.x, 0.6, ghostGame.target.z);
    spotTarget.updateMatrixWorld();
  } else {
    spot.visible = false;
  }
  if(ghostStruct){
    ghostStruct.group.position.set(ghostPos.x, ghostPos.y, ghostPos.z);
    ghostStruct.update(t);
  }

  // 花车
  const paradeOn = state.clock >= 22 * 60 && state.clock < 23 * 60 && !state.day.closed;
  if(paradeStruct && paradeStruct.active !== paradeOn){
    paradeStruct.active = paradeOn;
    paradeStruct.group.visible = paradeOn;
    if(paradeStruct.performers) paradeStruct.performers.forEach(function(pf){ pf.grp.visible = paradeOn; });
    if(paradeOn) paradeStruct.t = 0;
  }
  if(paradeStruct && paradeStruct.active){
    paradeStruct.t = (paradeStruct.t + dt * 0.028) % 1;
    const p = paradeStruct.curve.getPointAt(paradeStruct.t);
    const tan = paradeStruct.curve.getTangentAt(paradeStruct.t);
    paradeStruct.group.position.set(p.x, 0.9 + Math.sin(t * 2) * 0.06, p.z);
    paradeStruct.group.rotation.y = Math.atan2(-tan.z, tan.x);
    if(paradeStruct.performers){
      for(let i = 0; i < paradeStruct.performers.length; i++){
        const pf = paradeStruct.performers[i];
        const u = (paradeStruct.t + (i === 0 ? 0.05 : -0.065) + 1) % 1;
        const pp = paradeStruct.curve.getPointAt(u), pt = paradeStruct.curve.getTangentAt(u);
        pf.grp.position.set(pp.x, 0.04 + Math.abs(Math.sin(t * 6 + i * 1.7)) * 0.1, pp.z);
        pf.grp.rotation.y = Math.atan2(-pt.z, pt.x);
        pf.arm.rotation.z = 0.1 + Math.sin(t * 4 + i) * 0.12;
        pf.arm.rotation.y = Math.sin(t * 3 + i) * 0.15;
        pf.flag.rotation.y = Math.sin(t * 6 + i * 1.3) * 0.5;
        pf.legs[0].position.x = Math.sin(t * 7 + i) * 0.1;
        pf.legs[1].position.x = -Math.sin(t * 7 + i) * 0.1;
      }
    }
    paradeStruct.noteAcc += dt;
    if(paradeStruct.noteAcc > 0.16){
      paradeStruct.noteAcc = 0;
      trailFx.spawn(p.x + rnd(-1.4, 1.4), 0.8 + rnd(0, 0.5), p.z + rnd(-0.6, 0.6), rnd(-0.5, 0.5), rnd(0.6, 1.4), rnd(-0.5, 0.5), pick(BULB_COLORS), rnd(0.8, 1.3), -0.2);
    }
  }

  trailFx.update(dt);
  sparkFx.update(dt);
  updateTapRings(dt);

  // 轻量环境音乐盒（首次交互后启用；关闭声音即静音）
  ambientT -= dt;
  if(ambientT <= 0){
    const night = envCur ? clamp(envCur.stars, 0, 1) : 0.4;
    ambientT = night > 0.45 ? rnd(0.85, 1.85) : rnd(1.6, 3.2);
    if(actx && state.soundOn && !document.hidden) ambientNote();
  }
  if(ambientGain) ambientGain.gain.value = state.soundOn ? 0.55 : 0;

  // 导览地图上的角色位置（低频刷新）
  mmDotAcc += dt;
  if(mmDotAcc > 0.12){ mmDotAcc = 0; updateMinimapDots(); }

  if(weather.id === 'rain' && rainPts && rainPts.visible){
    const arr = rainPts.geometry.attributes.position.array;
    for(let i = 0; i < arr.length; i += 3){
      arr[i + 1] -= dt * 20; arr[i] -= dt * 2.2;
      if(arr[i + 1] < 0){ arr[i + 1] = 24 + Math.random() * 4; arr[i] = -34 + Math.random() * 68; arr[i + 2] = -22 + Math.random() * 62; }
    }
    rainPts.geometry.attributes.position.needsUpdate = true;
  } else if(weather.id === 'meteor' && envCur.stars > 0.3){
    if(Math.random() < dt * 1.6){
      const sx = rnd(-40, 10), sy = rnd(22, 34), sz = rnd(-34, -16);
      const dx = rnd(6, 12), dy = rnd(-5, -3), dz = rnd(-2, 2);
      for(let i = 0; i < 6; i++){
        trailFx.spawn(sx + dx * i * 0.12, sy + dy * i * 0.12, sz + dz * i * 0.12, dx * 0.8, dy * 0.8, dz * 0.8, '#fff0c0', rnd(0.6, 1.0), 0);
      }
    }
  }

  const cm = Math.floor(state.clock);
  if(cm !== lastClockMin){ lastClockMin = cm; updateChips(); }
}

function frame(ts){
  if(!lastTs) lastTs = ts;
  const rawDt = (ts - lastTs) / 1000;
  const dt = Math.min(0.05, rawDt || 0.016);
  lastTs = ts;
  const t = ts / 1000;
  // 自适应分辨率：真实 GPU 上连续低帧时逐级降像素比；软件渲染（无头测试）不动
  if(softGL === null) softGL = isSoftwareGL();
  if(!softGL && typeof renderPixelRatio === 'number' && renderer){
    if(rawDt > 0 && rawDt < 0.5){ perfAcc += rawDt; perfFrames++; }
    perfCooldown -= rawDt || 0;
    if(perfFrames >= 45){
      const avg = perfAcc / perfFrames;
      perfAcc = 0; perfFrames = 0;
      if(perfCooldown <= 0){
        const basePR = Math.min(window.devicePixelRatio || 1, 1.5);
        if(avg > 1 / 25 && renderPixelRatio > 0.76){
          renderPixelRatio = Math.max(0.75, +(renderPixelRatio - 0.25).toFixed(2));
          renderer.setPixelRatio(renderPixelRatio); perfCooldown = 4;
        } else if(avg < 1 / 52 && renderPixelRatio < basePR - 0.01){
          renderPixelRatio = Math.min(basePR, +(renderPixelRatio + 0.25).toFixed(2));
          renderer.setPixelRatio(renderPixelRatio); perfCooldown = 6;
        }
      }
    }
  }
  update(dt, t);
  updateV2(dt, t);
  if(typeof updateParkLife === 'function') updateParkLife(dt, t);
  if(ghostRide.active) updateGhostCamera(dt, t); else updateCamera();
  renderer.render(scene, camera);
  if(ghostRide.active) updateGhostHud();
  updateBubbleDOM();
  requestAnimationFrame(frame);
}

/* ============================================================
   18. 顶栏 / 侧栏按钮事件
============================================================ */
$('#btnAuto').addEventListener('click', function(){ if(autoRunning || busy) return; autoPlay(); });
$('#btnVisitorAuto').addEventListener('click', function(){ if(autoRunning || busy) return; autoPlayFor(visitorActor); });
$('#btnAside').addEventListener('click', function(){ $('#aside').classList.toggle('open'); });
$('#asClose').addEventListener('click', function(){ $('#aside').classList.remove('open'); });
$('#btnCopyMd').addEventListener('click', function(){ if(!state.day.log.length){ toast('手账还是空的'); return; } copyText(getMarkdown()); });
$('#btnCopyJson').addEventListener('click', function(){ if(!state.day.log.length){ toast('手账还是空的'); return; } copyText(JSON.stringify(getDiary(), null, 2)); });
$('#btnDownload').addEventListener('click', function(){
  if(!state.day.log.length){ toast('手账还是空的'); return; }
  try{
    const blob = new Blob([getMarkdown()], { type: 'text/markdown;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '星屑游乐园-手账-' + state.date + '.md';
    document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 600);
    toast('已生成手账文件');
  }catch(e){ toast('下载失败，可以用“复制手账”'); }
});
$('#btnNewDay').addEventListener('click', newDay);
$('#chipWeather').addEventListener('click', cycleWeather);
$('#btnGuide').addEventListener('click', function(){ $('#guideMask').classList.add('open'); });
$('#guideClose').addEventListener('click', function(){ $('#guideMask').classList.remove('open'); });
$('#guideMask').addEventListener('click', function(ev){ if(ev.target === this) this.classList.remove('open'); });
$('#mmToggle').addEventListener('click', function(){
  const el = $('#minimap');
  const col = el.classList.toggle('collapsed');
  this.textContent = col ? '+' : '−';
});
window.addEventListener('pointerdown', function(){
  ensureAudio();
  if(typeof ambientT === 'number' && ambientT > 0.9) ambientT = 0.35;
}, { passive: true, capture: true });
window.addEventListener('keydown', function(){ ensureAudio(); }, { passive: true });
$('#btnSound').addEventListener('click', function(){
  state.soundOn = !state.soundOn; save(); updateChips();
  if(state.soundOn){
    ensureAudio();
    if(ambientGain) ambientGain.gain.value = 0.55;
    beep(660, 0.15, 'sine', 0.04);
  } else if(ambientGain){ ambientGain.gain.value = 0; }
  toast(state.soundOn ? '声音：开' : '声音：关');
});
$$('.time-btn').forEach(function(b){ b.addEventListener('click', function(){ setClock(Number(b.dataset.min)); }); });

/* ============================================================
   19. 启动、形象初始化与对外接口
============================================================ */
function resolveInitialAvatarCfg(slot){
  try{
    const q = new URLSearchParams(location.search);
    if(slot === 'visitor'){
      const qv = q.get('visitor');
      if(qv === 'img' && q.get('vimg')){
        return { type:'image', id:'query-visitor-image', label: q.get('vname') || '游客', name: q.get('vname') || '游客', image: q.get('vimg'), scale: Number(q.get('vscale')) || 1.9 };
      }
      if(qv) return qv;
      if(state.visitorAvatar) return state.visitorAvatar;
      if(window.VISITOR_AVATAR) return window.VISITOR_AVATAR;
      if(typeof VISITOR_AVATAR_CONFIG !== 'undefined' && VISITOR_AVATAR_CONFIG) return VISITOR_AVATAR_CONFIG;
      return 'traveler';
    }
    const qa = q.get('avatar');
    if(qa === 'img' && q.get('img')){
      return { type:'image', id:'query-image', label: q.get('aname') || '我的 Muse', name: q.get('aname') || 'Muse', image: q.get('img'), scale: Number(q.get('ascale')) || 1.9 };
    }
    if(qa) return qa;
    if(state.avatar) return state.avatar;
    if(window.MUSE_AVATAR) return window.MUSE_AVATAR;
    if(typeof AVATAR_CONFIG !== 'undefined' && AVATAR_CONFIG) return AVATAR_CONFIG;
    return 'jolly';
  }catch(e){
    return slot === 'visitor' ? 'traveler' : 'jolly';
  }
}

museActor = createActor('muse', { x: -0.8, z: 15.6 }, '#ffd98a');
visitorActor = createActor('visitor', { x: 0.8, z: 15.6 }, '#ffb347');
museActor.yaw = -1.32; visitorActor.yaw = -1.78;   // 开园时面向镜头，能看清脸
actors.muse = museActor; actors.visitor = visitorActor; currentActor = museActor;

syncWeatherScene();
updateChips();
try{ buildMinimap(); }catch(err){ console.warn('导览地图初始化失败：', err); }
try{ buildParkLife(); }catch(err){ console.warn('园区生活初始化失败：', err); }
try{ applyAvatar(resolveInitialAvatarCfg('muse'), 'muse'); }
catch(err){ console.warn('Muse 形象初始化失败，回退为 jolly：', err); try{ applyAvatar('jolly', 'muse'); }catch(e2){} }
try{ applyAvatar(resolveInitialAvatarCfg('visitor'), 'visitor'); }
catch(err){ console.warn('游客形象初始化失败，回退为 traveler：', err); try{ applyAvatar('traveler', 'visitor'); }catch(e2){} }
updateDock();
renderAside();
requestAnimationFrame(frame);

if(!state.day.entered && !state.day.log.length && !state.day.closed){
  showBubble(ANCH.ticket, '票根先生', '“' + museActor.name + '，' + (state.clock < 16 * 60 ? '下午好' : '晚上好') + '。点一点园子里的设施带我去玩，或者让我自己逛一圈。”', 6500, 500);
}

const api = {
  version: '3.0-3d',
  getState: function(){ return JSON.parse(JSON.stringify(state)); },
  getDiary: getDiary,
  getMarkdown: getMarkdown,
  autoPlay: autoPlay,
  enter: async function(){
    if(!state.day.done.ticket){ await manualVisit('ticket', museActor); }
    return getDiary();
  },
  goTo: async function(id){ await manualVisit(id, museActor); return getDiary(); },
  setClock: setClock,
  newDay: newDay,
  refreshWeather: cycleWeather,
  setView: function(v){
    if(!v) return;
    if(typeof v.az === 'number') cam.az = v.az;
    if(typeof v.pol === 'number') cam.pol = clamp(v.pol, 0.5, 1.45);
    if(typeof v.rad === 'number') cam.rad = clamp(v.rad, 6, 92);
    if(typeof v.tx === 'number') cam.tx = v.tx;
    if(typeof v.ty === 'number') cam.ty = v.ty;
    if(typeof v.tz === 'number') cam.tz = v.tz;
    return { az: cam.az, pol: cam.pol, rad: cam.rad, tx: cam.tx, ty: cam.ty, tz: cam.tz };
  },
  getScreenPos: function(id){
    const st = STATIONS[id];
    if(!st) return null;
    const v = st.pick.position.clone().project(camera);
    const r = canvas.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * r.width, y: (-v.y * 0.5 + 0.5) * r.height };
  },
  /* —— Muse 形象（可插拔，默认 jolly） —— */
  registerAvatar: registerAvatar,
  setAvatar: function(cfg){ return applyAvatar(cfg, 'muse'); },
  getAvatar: function(){ return getAvatarInfo('muse'); },
  listAvatars: function(){ return Object.keys(AvatarRegistry).map(function(id){ return { id: id, label: AvatarRegistry[id].label, name: AvatarRegistry[id].name }; }); },
  /* —— 游客：给本地模型的 agents 用的第二位角色 —— */
  visitor: {
    goTo: async function(id){ await manualVisit(id, visitorActor); return getDiary(); },
    autoPlay: function(){ return autoPlayFor(visitorActor); },
    say: function(text, opts){ return visitorSay(text, opts); },
    setAvatar: function(cfg){ return applyAvatar(cfg, 'visitor'); },
    getAvatar: function(){ return getAvatarInfo('visitor'); },
    setPosition: function(x, z){
      if(autoRunning || busy || visitorActor.moving || visitorActor.riding) return false;
      visitorActor.pos.set(Number(x) || 0, 0, Number(z) || 0); visitorActor.yaw = 0; return true;
    },
    getState: function(){
      return { name: visitorActor.name, pos: { x: Number(visitorActor.pos.x.toFixed(2)), z: Number(visitorActor.pos.z.toFixed(2)) },
        state: visitorActor.riding ? 'ride' : (visitorActor.moving ? 'walk' : 'idle'), mood: actorMood('visitor'), avatar: getAvatarInfo('visitor') };
    }
  },
  visitorGoTo: async function(id){ await manualVisit(id, visitorActor); return getDiary(); },
  visitorAutoPlay: function(){ return autoPlayFor(visitorActor); },
  visitorSay: function(text, opts){ return visitorSay(text, opts); },
  parkLife: parkLife,
  /* —— 角色状态 —— */
  getActors: function(){
    return {
      muse: { name: museActor.name, pos: { x: Number(museActor.pos.x.toFixed(2)), z: Number(museActor.pos.z.toFixed(2)) }, state: museActor.riding ? 'ride' : (museActor.moving ? 'walk' : 'idle'), riding: !!museActor.riding, avatar: getAvatarInfo('muse') },
      visitor: api.visitor.getState()
    };
  },
  ghost: { enter: function(auto){ return enterGhostRide({ auto: !!auto }); }, isActive: function(){ return ghostRide.active; }, status: function(){ const I = structures.ghostInterior; let alive = 0; if(I) for(const g of I.ghosts) if(g.alive) alive++; return { active: ghostRide.active, z: Number(ghostRide.z.toFixed(2)), room: ghostRide.room, wave: ghostRide.waveIdx, dispersed: ghostRide.dispersed, scared: ghostRide.scared, alive: alive, auto: ghostRide.auto, stage: ghostRide.stage }; } },
  clearAll: function(){ try{ localStorage.removeItem(KEY); }catch(e){} location.reload(); }
};
window.StardustPark = api;

window.dispatchEvent(new Event('stardustpark:ready'));
