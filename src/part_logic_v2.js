/* ============================================================
   V2 逻辑：行走图扩展 / 新设施 / 鬼屋第一人称关卡 / 新演出 / 渲染更新
============================================================ */

/* ---------- 1. 行走路径图扩展 ----------
   v2.1 布局：行走节点与边已统一在 part_actors.js（围绕中央许愿池的环路 + 放射道 + 西南外环）。
   过山车 / 剧场 / 甜品车 / 许愿湖 / 高架车站的节点都已写入基础图，无需再追加。 */

/* ---------- 2. 新站点与拾取体 ---------- */
const ANCH_V2 = {
  coaster: new THREE.Vector3(V2.coaster.x, 15.2, V2.coaster.z),
  theater: new THREE.Vector3(V2.theater.x, 9.4, V2.theater.z),
  lake:    new THREE.Vector3(V2.lake.x, 4.6, V2.lake.z),
  sweet:   new THREE.Vector3(V2.sweet.x, 4.7, V2.sweet.z),
  train:   new THREE.Vector3(V2.mono.cx + Math.cos(Math.PI / 2 + 0.9) * V2.mono.rx, 13.0, V2.mono.cz + Math.sin(Math.PI / 2 + 0.9) * V2.mono.rz)
};
function v2AddStation(id, def){
  def.id = id;
  STATIONS[id] = def;
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.28, 40), new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(def.ring[0], def.ring[1], def.ring[2]); ring.visible = false;
  scene.add(ring); def.ringMesh = ring;
}
v2AddStation('coaster', { name: '星环过山车', npc: '风铃', node: 'coaster',
  anchor: ANCH_V2.coaster,
  pick: makePickMesh({ box: [23, 17, 21] }, [V2.coaster.x, 8.5, V2.coaster.z], 'coaster'),
  ring: [-26.4, 0.05, -4.2],
  mystery: '过山车最高点的风里，夹着一声很远的钟响' });
const theaterPick = makePickMesh({ box: [12.8, 8.0, 13.2] }, [V2.theater.x + 1.46 * Math.sin(Math.atan2(0 - V2.theater.x, 2 - V2.theater.z)), 3.9, V2.theater.z + 1.46 * Math.cos(Math.atan2(0 - V2.theater.x, 2 - V2.theater.z))], 'theater');
theaterPick.rotation.y = Math.atan2(0 - V2.theater.x, 2 - V2.theater.z);
v2AddStation('theater', { name: '星光剧场', npc: '星导', node: 'theater',
  anchor: ANCH_V2.theater,
  pick: theaterPick,
  ring: [-9.76, 0.05, -12.32],
  mystery: '剧场后台的门上，用粉笔写着明天的节目单' });
v2AddStation('lake', { name: '许愿湖', npc: '阿锦', node: 'lake',
  anchor: ANCH_V2.lake,
  pick: makePickMesh({ cyl: [8.6, 3.2] }, [V2.lake.x, 1.4, V2.lake.z], 'lake'),
  ring: [18.3, 0.05, 7.8],
  mystery: '湖心喷泉底下，压着一枚刻着“明年”的硬币' });
v2AddStation('train', { name: '星环列车', npc: '铛铛', node: 'mono',
  anchor: ANCH_V2.train,
  pick: makePickMesh({ box: [8.5, 12.5, 8.5] }, [ANCH_V2.train.x, 7.0, ANCH_V2.train.z], 'train'),
  ring: [-24.8, 0.05, 11.0],
  mystery: '高架列车绕到第三圈时，能看见围墙外有一片不在地图上的湖' });
const sweetPick = makePickMesh({ box: [5.0, 4.4, 4.6] }, [V2.sweet.x, 2.0, V2.sweet.z], 'sweet');
sweetPick.rotation.y = (V2.sweet.ry !== undefined ? V2.sweet.ry : -0.4);
v2AddStation('sweet', { name: '云朵甜品车', npc: '糖霜', node: 'sweet',
  anchor: ANCH_V2.sweet,
  pick: sweetPick,
  ring: [-16.4, 0.05, 2.4],
  mystery: '甜品车的棉花糖机里，藏着一小团会打呼噜的云' });
// 鬼屋：放大拾取体 / 更新气泡锚点（覆盖前院与栅栏）
STATIONS.ghost.anchor.set(V2.ghost.x, 13.4, V2.ghost.z + 2.0);
STATIONS.ghost.pick.scale.set(1.7, 1.5, 2.2);
STATIONS.ghost.pick.position.set(V2.ghost.x, 4.8, V2.ghost.z + 2.2);
STATIONS.ghost.npc = '小灯';
STATIONS.ghost.mystery = '小灯说它其实不怕黑，只是怕一个人';
STATIONS.ferris.anchor.set(POS.ferris.x, 16.8, POS.ferris.z + 1.0);
STATIONS.popcorn.pick.rotation.y = POS.popcorn.ry || 0;

/* ---------- 3. 通用乘坐（过山车 / 小列车） ---------- */
function seatActor(actor, parentObj, seatY, faceYaw){
  if(!actor || !actor.plugin || actor.riding) return false;
  const g = actor.plugin.group;
  if(g.parent) g.parent.remove(g);
  parentObj.add(g);
  g.position.set(0, seatY, 0);
  g.rotation.set(0, faceYaw === undefined ? -Math.PI / 2 : faceYaw, 0);
  actor.riding = { custom: true, parent: parentObj };
  actor.state = 'ride'; actor.root.visible = false; actor.tag.visible = false;
  return true;
}
function dismountActor(actor){
  if(!actor || !actor.riding) return;
  const rd = actor.riding;
  const g = actor.plugin && actor.plugin.group;
  if(g && g.parent && g.parent !== actor.root){ g.parent.remove(g); actor.root.add(g); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); }
  if(rd && rd.horseIdx !== undefined && rd.horseIdx !== null){
    const horses = structures.carousel && structures.carousel.horses;
    if(horses && horseRiders[rd.horseIdx] === actor) horseRiders[rd.horseIdx] = null;
    const n = WALK_NODES.carousel; actor.pos.set(n.x, 0, n.z); actor.yaw = Math.PI / 2; actor.path = []; actor.pathIdx = 0; actor.moving = false;
  }
  if(rd && rd.custom && actor.pos){
    // 由调用方再设定落点；这里先保留原地
  }
  actor.riding = null; actor.root.visible = true; actor.tag.visible = true; actor.state = 'idle';
}

/* ---------- 4. 线路游乐设施：过山车 / 星环列车 ---------- */
const COASTER_GOSSIP = [
  '风从耳边灌过去的时候，我听见有人在后排喊“再来一次”',
  '冲到最高点那一下，整个园子的灯都像被甩到脚底下',
  '俯冲的时候胃还在坡顶，人已经到坡底了',
  '第三排有个小朋友全程没闭眼，我给他竖了大拇指',
  '过了环之后风变甜了，像刚出锅的棉花糖'
];
const TRAIN_LINES = [
  '铛铛敲了敲车铃：“一圈五十分钟，别坐过站。”',
  '列车绕到半空，能看见围墙外有一条没画在地图上的河。',
  '铛铛说，这条线每天只在园子醒着的时候转，闭园就停在湖边。'
];
async function actCoaster(opts){
  const co = structures.coaster, actor = currentActor;
  const first = !isDone('coaster');
  co.riding = true; co.lap = 0; co.onLap = null;
  const car = co.cars[1];
  seatActor(actor, car, co.seatY, -Math.PI / 2);
  showBubble(ANCH_V2.coaster, '风铃', '“坐稳，抓紧——星环过山车出发咯！”', 3600);
  await new Promise(function(res){ co.onLap = res; });
  co.riding = false; co.onLap = null;
  dismountActor(actor);
  const n = WALK_NODES.coaster; actor.pos.set(n.x, 0, n.z); actor.yaw = -Math.PI / 2;
  const g = pick(COASTER_GOSSIP);
  const prev = state.memories.fengling && state.memories.fengling[0];
  let line, logText;
  if(prev && prev.date !== state.date){
    line = '“又敢来坐啦？”风铃帮你扣好安全带，“上次你说‘' + prev.note + '’……今天这一圈：' + g + '”';
    logText = '又坐了一次星环过山车。风铃说：“上次你说‘' + prev.note + '’。”这一圈：' + g;
  } else {
    line = '一圈下来风铃吹了声口哨：“' + g + '”';
    logText = '坐上星环过山车，冲上最高坡又俯冲下来，风把' + actor.name + '吹得睁不开眼。风铃说：“' + g + '”';
  }
  showBubble(ANCH_V2.coaster, '风铃', line, 5600);
  log('过山车', '风铃', logText, { mood: 10, item: first ? '一圈过山车的风' : null });
  if(first) addMystery(STATIONS.coaster.mystery);
  remember('fengling', { date: state.date, note: g.slice(0, 14) });
  setDone('coaster');
  await sleep(800);
}
async function actTrain(opts){
  const mo = structures.mono, actor = currentActor;
  const first = !isDone('train');
  mo.riding = true; mo.lap = 0; mo.onLap = null;
  seatActor(actor, mo.cars[1], mo.seatY, -Math.PI / 2);
  showBubble(ANCH_V2.train, '铛铛', pick(['“车铃响三声就发车——叮叮叮！”', '“坐稳扶好，星环列车要绕园一圈咯。”']), 3400);
  await new Promise(function(res){ mo.onLap = res; });
  mo.riding = false; mo.onLap = null;
  dismountActor(actor);
  const n = WALK_NODES.mono; actor.pos.set(n.x, 0, n.z); actor.yaw = -Math.PI / 2;
  const line = pick(TRAIN_LINES);
  showBubble(ANCH_V2.train, '铛铛', '一趟下来，铛铛说：“' + line + '”', 5000);
  log('星环列车', '铛铛', '坐上高架星环列车绕园一圈，从半空看整个星屑游乐园。铛铛说：“' + line + '”', { mood: 7, item: first ? '星环列车车票' : null });
  if(first) addMystery(STATIONS.train.mystery);
  setDone('train');
  await sleep(800);
}

/* ---------- 5. 星光剧场 ---------- */
const SHOWS = [
  { name: '星屑魔术', line: '星导把帽檐一抬，一顶礼帽里飞出了一整片星屑。',
    log: '在星光剧场看了一场《星屑魔术》：礼帽里飞出一整片星屑，落到前排膝盖上。', item: '一片落在袖口上的星屑' },
  { name: '月光乐队', line: '三个影子在台上晃啊晃，月亮跟着节拍亮了三下。',
    log: '在星光剧场听了《月光乐队》：舞台上的灯一束一束亮起来，像有人把夜色翻了个面。', item: '一张月光乐队的票根' },
  { name: '霓虹杂技', line: '彩绸从台顶垂下来，一个小人影踩着光翻了个跟头。',
    log: '在星光剧场看了《霓虹杂技》：彩绸、光圈、翻跟头，掌声从最后一排一直响到台前。', item: '一条从台上飘下来的彩带' }
];
async function actTheater(opts){
  const th = structures.theater, actor = currentActor;
  const first = !isDone('theater');
  let idx;
  if(opts && opts.auto){
    await sleep(400); idx = Math.floor(Math.random() * SHOWS.length);
  } else {
    idx = await new Promise(function(res){
      interactBar.innerHTML = '<div class="ib-title">星光剧场 · 星导</div><div class="ib-q">星导递来一张节目单：“今晚想看哪一场？”</div><div class="row">' +
        SHOWS.map(function(s, i){ return '<button class="opt" data-i="' + i + '">' + escapeHtml(s.name) + '</button>'; }).join('') + '</div>';
      showBar();
      $$('.opt').forEach(function(b){ b.onclick = function(){ hideBar(); res(Number(b.dataset.i)); }; });
    });
  }
  if(idx === undefined || idx === null) return;
  th.show = true; th.showT = 0; th.showIdx = idx; th.onShowEnd = null;
  showBubble(ANCH_V2.theater, '星导', '“今晚的节目：《' + SHOWS[idx].name + '》——请入座。”', 3600);
  await new Promise(function(res){ th.onShowEnd = res; });
  th.show = false;
  showBubble(ANCH_V2.theater, '星导', SHOWS[idx].line, 5200);
  log('星光剧场', '星导', SHOWS[idx].log, { mood: 9, item: first ? SHOWS[idx].item : null });
  if(first) addMystery(STATIONS.theater.mystery);
  setDone('theater');
  await sleep(800);
}

/* ---------- 6. 许愿湖 / 云朵甜品车 ---------- */
async function actLake(opts){
  const L = structures.lake, actor = currentActor;
  const first = !isDone('lake');
  let wish;
  if(opts && opts.auto){ await sleep(500); wish = pick(WISHES); }
  else { wish = await askWish(); }
  if(wish === undefined){
    showBubble(ANCH_V2.lake, '阿锦', '湖面上漂着几盏别人放的河灯，晃晃悠悠，像一串没说完的话。', 4600);
    log('许愿湖', '阿锦', '在许愿湖边站了一会儿，看别人的河灯一盏盏漂远。', { mood: 3 });
  } else {
    const ang = Math.random() * Math.PI * 2;
    const wx = V2.lake.x + Math.cos(ang) * 2.8, wz = V2.lake.z + Math.sin(ang) * 2.2;
    L.addLantern(wx, wz, pick(['#ffd98a', '#ff9ab5', '#9fe8ff', '#b8ffcf']));
    for(let i = 0; i < 14; i++) sparkFx.spawn(wx + rnd(-0.3, 0.3), 0.66, wz + rnd(-0.3, 0.3), rnd(-0.5, 0.5), rnd(0.8, 1.7), rnd(-0.5, 0.5), '#9fe8ff', rnd(0.5, 0.9), 1.2);
    rmw();
    await sleep(520);
    if(wish){
      state.day.wishes.push(wish);
      showBubble(ANCH_V2.lake, '阿锦', '“噗通——”一盏河灯顺着水漂远了。锦鲤阿锦从水里探出头：“你许的愿我听见啦：' + wish + '”', 5800);
      log('许愿湖', '阿锦', '在许愿湖放了一盏河灯，许愿：“' + wish + '”。阿锦说它听见了。', { mood: 7, item: first ? '一盏漂远的河灯' : null });
    } else {
      showBubble(ANCH_V2.lake, '阿锦', '河灯刚离手，锦鲤就围着它转了一圈，像在替谁点头。', 4800);
      log('许愿湖', '阿锦', '在许愿湖放了一盏河灯，没写愿望，只看着它漂远。', { mood: 5, item: first ? '一盏漂远的河灯' : null });
    }
  }
  if(first) addMystery(STATIONS.lake.mystery);
  setDone('lake');
  await sleep(800);
}
function rmw(){ /* 占位：保持节奏 */ }
const SWEETS = [
  { name: '云朵棉花糖', line: '糖霜把一团粉色的云装进纸筒：“轻一点拿，它会飘。”', log: '在云朵甜品车买了一支云朵棉花糖，拿在手里轻得像没拿东西。', item: '一支云朵棉花糖' },
  { name: '星屑冰淇淋', line: '“这一球是银河味的，吃完记得抬头。”糖霜眨眨眼。', log: '在云朵甜品车要了一球星屑冰淇淋，凉得舌头都亮了。', item: '一球星屑冰淇淋' },
  { name: '彩虹星星糖', line: '糖霜往纸袋里多抓了一把：“路上慢慢吃，甜要平均分配。”', log: '在云朵甜品车买了一袋彩虹星星糖，每颗都是不同的颜色。', item: '一袋彩虹星星糖' }
];
async function actSweet(opts){
  const actor = currentActor;
  const first = !isDone('sweet');
  let idx;
  if(opts && opts.auto){ await sleep(400); idx = Math.floor(Math.random() * SWEETS.length); }
  else {
    idx = await new Promise(function(res){
      interactBar.innerHTML = '<div class="ib-title">云朵甜品车 · 糖霜</div><div class="ib-q">“今天想甜一点，还是更甜一点？”</div><div class="row">' +
        SWEETS.map(function(s, i){ return '<button class="opt" data-i="' + i + '">' + escapeHtml(s.name) + '</button>'; }).join('') + '</div>';
      showBar();
      $$('.opt').forEach(function(b){ b.onclick = function(){ hideBar(); res(Number(b.dataset.i)); }; });
    });
  }
  if(idx === undefined || idx === null) return;
  for(let i = 0; i < 16; i++) sparkFx.spawn(V2.sweet.x + rnd(-1.2, 1.2), 2.9, V2.sweet.z + rnd(-0.8, 0.8), rnd(-0.6, 0.6), rnd(0.8, 2.0), rnd(-0.6, 0.6), pick(['#ffb3c7', '#ffe6a0', '#b8ffcf', '#c3b0ff']), rnd(0.6, 1.1), 1.2);
  showBubble(ANCH_V2.sweet, '糖霜', SWEETS[idx].line, 5200);
  log('云朵甜品车', '糖霜', SWEETS[idx].log, { mood: 6, item: first ? SWEETS[idx].item : null });
  if(first) addMystery(STATIONS.sweet.mystery);
  setDone('sweet');
  await sleep(800);
}

/* ---------- 7. 鬼屋重做：第一人称走廊关卡 ---------- */
const ghostRide = {
  active: false, z: 2.0, speed: 2.5, camY: 1.68, room: 0, roomName: '',
  waves: [{ room: 0, count: 1, boss: false }, { room: 1, count: 2, boss: false }, { room: 2, count: 2, boss: false }, { room: 3, count: 3, boss: false }, { room: 4, count: 2, boss: true }],
  waveIdx: -1, waveTimer: 0, dispersed: 0, scared: 0, flash: 0, flashColor: '255,255,255', shake: 0,
  done: false, auto: false, actor: null, t: 0, resolve: null, autoTimer: 0, cool: 0, stage: 'walk', bailed: false, _fog: null,
  bounds: [2.5, -6.5, -15.5, -25, -34.5, -46]
};
const ghostRay = new THREE.Raycaster();
const ghostNdc = new THREE.Vector2();

(function(){
  const hud = document.createElement('div'); hud.id = 'ghostHud';
  hud.innerHTML = '<div class="gh-top"><span class="gh-room">鬼屋</span><span class="gh-stats">驱散 0 · 被吓 0</span></div><div class="gh-bar"><i></i></div><div class="gh-tip">点击 / 触摸幽灵，把它照散！</div><button id="ghostExit">退出鬼屋</button>';
  $('#stage').appendChild(hud);
  const fl = document.createElement('div'); fl.id = 'ghostFlash'; $('#stage').appendChild(fl);
  const css = document.createElement('style');
  css.textContent = '#ghostHud{position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:6;display:none;flex-direction:column;gap:6px;align-items:center;min-width:min(420px,86%);padding:10px 16px 12px;border-radius:16px;background:rgba(12,8,28,.82);border:1px solid rgba(159,123,255,.45);color:#f2eaff;font-size:13px;backdrop-filter:blur(8px)}#ghostHud.show{display:flex}#ghostHud .gh-top{display:flex;gap:14px;align-items:center;justify-content:space-between;width:100%}#ghostHud .gh-room{font-family:var(--serif);font-size:16px;color:#d8c8ff;letter-spacing:1px}#ghostHud .gh-stats{color:#ffd98a}#ghostHud .gh-bar{width:100%;height:6px;border-radius:99px;background:rgba(255,255,255,.12);overflow:hidden}#ghostHud .gh-bar i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#9f7bff,#ff9ab5);transition:width .3s}#ghostHud .gh-tip{font-size:12px;color:#b8aed8}#ghostHud #ghostExit{border:1px solid rgba(255,217,138,.4);background:rgba(255,255,255,.06);color:#f2eaff;border-radius:999px;padding:4px 14px;font-size:12px;cursor:pointer}#ghostFlash{position:absolute;inset:0;z-index:5;pointer-events:none;opacity:0;background:#fff;transition:opacity .05s linear}';
  document.head.appendChild(css);
  hud.querySelector('#ghostExit').addEventListener('click', function(){ if(ghostRide.active) finishGhostRide(true); });
})();

function updateGhostHud(){
  const hud = document.getElementById('ghostHud'); if(!hud) return;
  const total = ghostRide.waves.length;
  const I = structures.ghostInterior;
  // 房间名跟着相机实际所在的房间走（穿门/走廊时不会停在上一间）
  let cur = ghostRide.room;
  if(I){
    for(let i = 0; i < I.rooms.length; i++){
      const r = I.rooms[i];
      if(ghostRide.z <= r.z0 && ghostRide.z > r.z1){ cur = i; break; }
    }
  }
  cur = clamp(cur + 1, 1, total);
  const nm = I && I.rooms[cur - 1] ? I.rooms[cur - 1].name : '';
  hud.querySelector('.gh-room').textContent = '鬼屋 · 第 ' + cur + ' / ' + total + ' 间' + (nm ? ' · ' + nm : '');
  hud.querySelector('.gh-stats').textContent = '驱散 ' + ghostRide.dispersed + ' · 被吓 ' + ghostRide.scared;
  hud.querySelector('.gh-bar i').style.width = Math.round(clamp((ghostRide.waveIdx + 1) / total, 0, 1) * 100) + '%';
}
function enterGhostRide(opts){
  opts = opts || {};
  return new Promise(function(res){
    const I = structures.ghostInterior; if(!I){ res(false); return; }
    const actor = currentActor || museActor;
    ghostRide.active = true; ghostRide.auto = !!opts.auto; ghostRide.actor = actor; ghostRide.resolve = res;
    ghostRide.z = 1.8; ghostRide.room = 0; ghostRide.waveIdx = -1; ghostRide.waveTimer = 0;
    ghostRide.dispersed = 0; ghostRide.scared = 0; ghostRide.flash = 0; ghostRide.shake = 0; ghostRide.t = 0;
    ghostRide.stage = 'walk'; ghostRide.done = false; ghostRide.bailed = false; ghostRide.autoTimer = 0; ghostRide.cool = 0;
    for(const g of I.ghosts){ if(g.alive){ g.alive = false; I.group.remove(g.grp); } }
    I.ghosts.length = 0;
    I.group.visible = true;
    ghostRide._fov = camera.fov; camera.fov = 62; camera.updateProjectionMatrix();
    bubble = null; hideBar(); hideTip();
    document.getElementById('ghostHud').classList.add('show');
    updateGhostHud();
    if(actor && actor.riding) dismountActor(actor);
  });
}
function ghostSpawnWave(){
  const I = structures.ghostInterior;
  const w = ghostRide.waves[ghostRide.waveIdx];
  const camZ = ghostRide.z;
  for(let i = 0; i < w.count; i++){
    const boss = w.boss && i === 0;
    const x = rnd(-1.0, 1.0);
    const z = clamp(camZ - (5.2 + i * 1.7), I.zB + 1.5, camZ - 2.5);
    const gh = I.spawnGhost(x, 0.2, z, boss ? 3 : 1, boss);
    gh.speed = 0.8 + ghostRide.room * 0.12 + (boss ? -0.15 : 0) + rnd(0, 0.2);
  }
}
function ghostDisperse(g, silent){
  if(!g || !g.alive) return;
  g.alive = false;
  const I = structures.ghostInterior;
  if(g.grp.parent) g.grp.parent.remove(g.grp);
  if(!silent){
    ghostRide.dispersed++;
    ghostRide.flash = Math.max(ghostRide.flash, 0.75); ghostRide.flashColor = '235,225,255';
    beep(780 + Math.random() * 260, 0.12, 'triangle', 0.035);
  }
  updateGhostHud();
}
function ghostScare(g){
  if(!g || !g.alive) return;
  g.alive = false;
  const I = structures.ghostInterior;
  if(g.grp.parent) g.grp.parent.remove(g.grp);
  ghostRide.scared++;
  ghostRide.flash = 1; ghostRide.flashColor = '150,40,190';
  ghostRide.shake = 0.9; ghostRide.cool = 0.7;
  try{ beep(170, 0.28, 'sawtooth', 0.05); setTimeout(function(){ beep(70, 0.45, 'sawtooth', 0.045); }, 90); }catch(e){}
  updateGhostHud();
}
function ghostHit(g){
  if(!g || !g.alive) return;
  g.hp--;
  ghostRide.flash = Math.max(ghostRide.flash, 0.3); ghostRide.flashColor = '255,255,255';
  beep(700 + Math.random() * 300, 0.07, 'triangle', 0.03);
  if(g.hp <= 0){ ghostDisperse(g, false); }
  else { g.grp.scale.setScalar(0.82); setTimeout(function(){ if(g.alive) g.grp.scale.setScalar(1); }, 90); }
}
function ghostRidePointer(ev, type){
  if(type !== 'down' || !ghostRide.active) return;
  const I = structures.ghostInterior; if(!I) return;
  const r = canvas.getBoundingClientRect();
  ghostNdc.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
  ghostNdc.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
  ghostRay.setFromCamera(ghostNdc, camera);
  const hits = [];
  for(const g of I.ghosts){ if(g.alive) hits.push(g.hit); }
  const hit = ghostRay.intersectObjects(hits, false)[0];
  if(hit && hit.object.userData.ghost) ghostHit(hit.object.userData.ghost);
}
function finishGhostRide(bail){
  if(!ghostRide.active) return;
  const I = structures.ghostInterior;
  for(const g of I.ghosts){ if(g.alive){ g.alive = false; if(g.grp.parent) g.grp.parent.remove(g.grp); } }
  I.ghosts.length = 0;
  I.group.visible = false;
  camera.fov = ghostRide._fov || 44; camera.updateProjectionMatrix();
  document.getElementById('ghostHud').classList.remove('show');
  const fl = document.getElementById('ghostFlash'); if(fl) fl.style.opacity = 0;
  ghostRide.active = false;
  const actor = ghostRide.actor || currentActor || museActor;
  const prev = currentActor; currentActor = actor;
  try{
    if(bail){
      showBubble(STATIONS.ghost.anchor, '小灯', '小灯提着小灯笼把你送到门口：“没关系，下次再来陪我走完。”', 4800);
      log('鬼屋', '小灯', '进了鬼屋，走了几间就被吓得跑了出来。小灯说：“没关系，下次再来陪我走完。”', { mood: 2 });
    } else {
      const d = ghostRide.dispersed, sc = ghostRide.scared;
      const brave = d >= 4 && sc <= 1;
      const delta = clamp(8 + d * 2 - sc * 2, 2, 16);
      const first = !isDone('ghost');
      let line, logText;
      if(brave){
        line = '小灯提着小灯笼飘过来：“你一点都没怕……你照散了 ' + d + ' 只，只被吓到 ' + sc + ' 次。这个给你，是鬼屋的勇气勋章。”';
        logText = '拿着手电走完了整座鬼屋的五间房：' + I.rooms.map(function(r){ return r.name; }).join('、') + '。照散了 ' + d + ' 只幽灵，只被吓到 ' + sc + ' 次。小灯把勇气勋章别在了' + actor.name + '胸前。';
      } else {
        line = '小灯提着小灯笼跟到门口：“你照散了 ' + d + ' 只，被吓到 ' + sc + ' 次……腿软了吧？下次我走慢一点。”';
        logText = '拿着手电走完了整座鬼屋的五间房：' + I.rooms.map(function(r){ return r.name; }).join('、') + '。照散了 ' + d + ' 只幽灵，被吓到 ' + sc + ' 次，出来的时候腿有点软。';
      }
      showBubble(STATIONS.ghost.anchor, '小灯', line, 5600);
      log('鬼屋', '小灯', logText, { mood: delta, item: first ? (brave ? '鬼屋勇气勋章' : '一小瓶磷光') : null });
      if(first) addMystery(STATIONS.ghost.mystery);
      setDone('ghost');
    }
  } finally {
    currentActor = prev;
  }
  const res = ghostRide.resolve; ghostRide.resolve = null;
  if(res) res(!bail);
}
async function actGhost(opts){
  opts = opts || {};
  await enterGhostRide({ auto: !!opts.auto });
  return true;
}
function updateGhostRide(dt, t){
  if(!ghostRide.active) return;
  const I = structures.ghostInterior;
  ghostRide.t += dt;
  if(ghostRide.cool > 0) ghostRide.cool -= dt;
  const alive = [];
  for(const g of I.ghosts){ if(g.alive) alive.push(g); }
  // 波次推进（房间驱动）：清空一间 → 沿走廊走到下一间门口 → 在该房间内刷下一波；五间走完再走向出口
  if(!alive.length){
    if(ghostRide.stage === 'fight') ghostRide.stage = 'walk';
    if(ghostRide.stage === 'walk'){
      const nextIdx = ghostRide.waveIdx + 1;
      if(nextIdx < ghostRide.waves.length){
        const room = ghostRide.waves[nextIdx].room;
        const entryZ = I.rooms[room].z0 - 0.7;
        const walkSpeed = Math.max(ghostRide.speed, 3.4);
        if(ghostRide.z > entryZ + 0.001){
          ghostRide.z = Math.max(entryZ, ghostRide.z - walkSpeed * dt);
        }
        if(ghostRide.z <= entryZ + 0.001){
          ghostRide.z = entryZ;
          ghostRide.waveIdx = nextIdx;
          ghostRide.room = room;
          ghostSpawnWave();
          ghostRide.stage = 'fight';
        }
      } else {
        ghostRide.stage = 'exit';
      }
    } else if(ghostRide.stage === 'exit'){
      ghostRide.z -= ghostRide.speed * dt;
      if(ghostRide.z <= I.zB + 1.5){
        ghostRide.z = I.zB + 1.5;
        if(!ghostRide.done){ ghostRide.done = true; finishGhostRide(false); return; }
      }
    }
  }
  // 幽灵行为
  for(const g of alive){
    g.t += dt;
    const dz = ghostRide.z - g.grp.position.z;
    g.grp.position.z += (dz > 0 ? 1 : -1) * g.speed * dt;
    g.grp.position.x += Math.sin(g.t * 0.9 + g.ph) * 0.4 * dt;
    g.grp.position.y = g.baseY + Math.sin(g.t * 2.0 + g.ph) * 0.16;
    g.grp.rotation.y = Math.sin(g.t * 1.3 + g.ph) * 0.22;
    for(let i = 0; i < g.tail.length; i++) g.tail[i].position.y = (0.14 - i * 0.16) * g.h + Math.sin(g.t * 4 + i) * 0.05;
    g.bodyM.opacity = 0.78 + 0.1 * Math.sin(g.t * 5 + g.ph);
    if(dz <= 1.5 && ghostRide.cool <= 0){ ghostScare(g); }
    else if(dz <= 0.6){ ghostDisperse(g, true); }
  }
  // 自动模式
  if(ghostRide.auto){
    ghostRide.autoTimer -= dt;
    if(ghostRide.autoTimer <= 0){
      ghostRide.autoTimer = 0.42;
      const list = [];
      for(const g of I.ghosts){ if(g.alive) list.push(g); }
      if(list.length){
        const g = list[0];
        if(g.hp > 1){ g.hp--; ghostRide.flash = Math.max(ghostRide.flash, 0.3); ghostRide.flashColor = '255,255,255'; }
        else ghostDisperse(g, false);
      }
    }
  }
  updateGhostHud();
}
function updateGhostCamera(dt, t){
  const I = structures.ghostInterior;
  const z = ghostRide.z, baseY = I.group.position.y;
  let sx = Math.sin(t * 1.4) * 0.025, sy = Math.sin(t * 2.8) * 0.035;
  if(ghostRide.shake > 0){ const k = ghostRide.shake; sx += (Math.random() - 0.5) * 0.24 * k; sy += (Math.random() - 0.5) * 0.2 * k; ghostRide.shake = Math.max(0, ghostRide.shake - dt * 2.4); }
  camera.position.set(sx, baseY + ghostRide.camY + sy, z);
  camera.lookAt(sx * 0.3, baseY + 1.45, z - 5);
  if(I.lamp) I.lamp.position.set(sx * 0.5, baseY + 1.8, z - 0.8);
  I.roomLights.forEach(function(l, i){ l.intensity = 10 + Math.sin(t * 7 + i * 2.1) * 3 + (Math.sin(t * 23 + i) > 0.92 ? -7 : 0); });
  I.chan.rotation.z = Math.sin(t * 1.3) * 0.12; I.chan.rotation.x = Math.sin(t * 0.9) * 0.06;
  I.exitGlow.material.opacity = 0.42 + 0.25 * Math.sin(t * 3);
  if(I.coffin) I.coffin.position.x = Math.sin(t * 26) * 0.02 * (ghostRide.room === 4 ? 1.6 : 0.25);
  I.armorEyes.forEach(function(e){ e.visible = Math.random() < 0.4; });
  if(I.dust){ I.dust.rotation.y = Math.sin(t * 0.2) * 0.02; }
  if(ghostRide.flash > 0) ghostRide.flash = Math.max(0, ghostRide.flash - dt * 2.0);
  const fl = document.getElementById('ghostFlash');
  if(fl){ fl.style.opacity = (ghostRide.flash * 0.55).toFixed(3); fl.style.background = 'rgba(' + ghostRide.flashColor + ',1)'; }
}

/* ---------- 8. V2 每帧更新 ---------- */
const _v2Dummy = new THREE.Object3D();
const _v2P = new THREE.Vector3();
function placeOnCurve(curve, u, obj, offset){
  curve.getPointAt(u, _v2P); _v2P.add(offset);
  const tan = curve.getTangentAt(u);
  _v2Dummy.position.copy(_v2P);
  _v2Dummy.lookAt(_v2P.x + tan.x, _v2P.y + tan.y, _v2P.z + tan.z);
  obj.position.copy(_v2Dummy.position);
  obj.quaternion.copy(_v2Dummy.quaternion);
}
function updateV2(dt, t){
  const S = structures;
  // 地标光柱：黄昏渐显、入夜最亮；鬼屋关卡里退暗，不抢手电的光
  if(S.beacons){
    const nf = ((typeof envCur !== 'undefined' && envCur) ? clamp(envCur.stars, 0, 1) : 0) * ((typeof ghostMode !== 'undefined' && ghostMode) ? 0.18 : 1);
    for(const b of S.beacons){
      b.mat.opacity = b.base * nf;
      b.mesh.visible = nf > 0.015;
      b.mesh.rotation.z = b.tilt + Math.sin(t * 0.33 + b.ph) * 0.045;
      b.mesh.rotation.x = Math.cos(t * 0.27 + b.ph) * 0.035;
    }
  }
  // 钟楼指针
  if(S.clockTower){
    const hm = state.clock / 60;
    const ha = -(hm % 12) / 12 * Math.PI * 2, ma = -(state.clock % 60) / 60 * Math.PI * 2;
    for(const h of S.clockTower.hands){ h.h.rotation.z = ha; h.m.rotation.z = ma; }
  }
  // 过山车
  if(S.coaster){
    const co = S.coaster;
    const target = (co.riding ? co.rideSpeed : co.base) * ((co.boost || 0) > 0 ? 1.7 : 1);
    if(co.boost > 0) co.boost -= dt;
    co.speed += (target - co.speed) * Math.min(1, dt * 1.6);
    const prevU = co.u;
    co.u = (co.u + co.speed * dt) % 1;
    if(co.riding && co.u < prevU){ co.lap = (co.lap || 0) + 1; if(co.lap >= 1 && co.onLap){ const f = co.onLap; co.onLap = null; f(); } }
    for(let i = 0; i < co.cars.length; i++) placeOnCurve(co.curve, (co.u - i * 0.034 + 1) % 1, co.cars[i], co.group.position);
  }
  // 高架列车
  if(S.mono){
    const mo = S.mono;
    const target = mo.riding ? mo.rideSpeed : mo.base;
    mo.speed += (target - mo.speed) * Math.min(1, dt * 1.4);
    const prevU = mo.u;
    mo.u = (mo.u + mo.speed * dt) % 1;
    if(mo.riding && mo.u < prevU){ mo.lap = (mo.lap || 0) + 1; if(mo.lap >= 1 && mo.onLap){ const f = mo.onLap; mo.onLap = null; f(); } }
    for(let i = 0; i < mo.cars.length; i++) placeOnCurve(mo.curve, (mo.u - i * 0.026 + 1) % 1, mo.cars[i], mo.zero || (mo.zero = new THREE.Vector3()));
  }
  // 许愿湖
  if(S.lake){
    const L = S.lake, V = V2.lake;
    L.waterMat.emissiveIntensity = 0.42 + 0.1 * Math.sin(t * 1.3);
    const n = L.drops.length;
    for(let i = 0; i < n; i++){
      const ph = (t * 0.9 + i / n) % 1, a = i / n * Math.PI * 2, rad = ph * 1.7;
      L.drops[i].position.set(Math.cos(a) * rad, V.y + 0.55 + Math.sin(ph * Math.PI) * 2.6, Math.sin(a) * rad);
    }
    for(let i = 0; i < L.boats.length; i++){
      const a = t * 0.12 + i * Math.PI * 1.05, bx = Math.cos(a) * V.rx * 0.55, bz = Math.sin(a) * V.rz * 0.55;
      L.boats[i].position.set(bx, V.y + 0.04 + Math.sin(t * 1.8 + i) * 0.04, bz);
      L.boats[i].rotation.y = Math.atan2(-Math.cos(a) * V.rz, -Math.sin(a) * V.rx);
      L.boats[i].rotation.z = Math.sin(t * 2 + i) * 0.04;
    }
    for(let i = 0; i < L.koi.length; i++){
      const per = 4.2 + i * 0.8, ph = ((t + i * 1.3) % per) / per;
      const a = t * 0.25 + i * 1.7;
      const kx = Math.cos(a) * V.rx * 0.45, kz = Math.sin(a) * V.rz * 0.42;
      if(ph < 0.26){ const j = ph / 0.26; L.koi[i].visible = true; L.koi[i].position.set(kx, V.y + 0.05 + Math.sin(j * Math.PI) * 1.05, kz); L.koi[i].rotation.set(0, -a, -0.5 + j * 1.0); }
      else { L.koi[i].visible = false; }
    }
    for(const ln of L.lanterns){
      ln.ang += ln.sp * dt;
      ln.rad += (0.6 - ln.rad) * dt * 0.06;
      ln.grp.position.set(Math.cos(ln.ang) * ln.rad * V.rx, V.y + 0.05 + Math.sin(t * 1.6 + ln.ph) * 0.035, Math.sin(ln.ang) * ln.rad * V.rz);
      ln.grp.rotation.y = -ln.ang + Math.PI / 2;
    }
  }
  // 星光剧场（正式演出 / 住客彩排预览）
  if(S.theater){
    const th = S.theater;
    const previewOn = !th.show && (th.preview || 0) > 0;
    let targetOpen = th.show ? 1 : (previewOn ? 0.42 : 0);
    th.curOpen += (targetOpen - th.curOpen) * Math.min(1, dt * 3.2);
    const s = Math.max(0.12, 1 - th.curOpen * 0.86);
    th.curL.scale.x = s; th.curL.position.x = -th.curEdge + th.curHalf * s;
    th.curR.scale.x = s; th.curR.position.x = th.curEdge - th.curHalf * s;
    if(th.show || previewOn){
      if(previewOn) th.preview -= dt;
      if(th.show) th.showT += dt;
      const p = th.showT;
      const beamK = th.show ? 0.26 : 0.2;
      th.beams.forEach(function(b, i){
        b.material.opacity = beamK * th.curOpen * (0.65 + 0.35 * Math.sin(t * (th.show ? 5 : 3.2) + i * 1.3));
        b.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.22;
        b.material.color.setHSL((t * (th.show ? 0.08 : 0.05) + i * 0.25) % 1, 0.85, 0.68);
      });
      th.actors.forEach(function(a, i){
        a.visible = true;
        a.position.y = (th.floorTop - 0.58) + Math.abs(Math.sin(t * (th.show ? 4 : 2.6) + i * 1.5)) * 0.28;
        a.rotation.y = Math.sin(t * (th.show ? 3 : 2) + i) * 0.9;
        a.rotation.z = Math.sin(t * (th.show ? 4 : 2.6) + i * 2) * 0.18;
      });
      if(th.show && Math.random() < dt * 14){
        // 彩屑按舞台局部坐标生成，并随剧场朝向旋转到世界（不再直接加世界坐标）
        const gp = th.group.position, ry = th.group.rotation.y;
        const lx = rnd(-4.4, 4.4), lz = rnd(-2.8, 1.6);
        sparkFx.spawn(gp.x + lx * Math.cos(ry) + lz * Math.sin(ry), 5.2, gp.z - lx * Math.sin(ry) + lz * Math.cos(ry), rnd(-0.8, 0.8), rnd(0.4, 1.6), rnd(-0.8, 0.8), pick(['#ffd98a', '#ff9ab5', '#9fe8ff', '#c3b0ff']), rnd(0.7, 1.2), 1.1);
      }
      if(p > 5.4 && th.onShowEnd){ const f = th.onShowEnd; th.onShowEnd = null; f(); }
    } else {
      th.beams.forEach(function(b){ b.material.opacity *= Math.max(0, 1 - dt * 4); });
      th.actors.forEach(function(a){ a.visible = false; });
    }
    th.bulbs.forEach(function(b, i){ b.scale.setScalar(1 + 0.25 * Math.sin(t * 4 + i * 0.9)); });
    th.tl.intensity = (th.show ? 26 : (previewOn ? 19 : 12)) * environmentLightScale();
  }
  // 鬼屋外观动画
  if(S.ghostManor){
    const gm = S.ghostManor;
    const bfs = (gm.batBoost || 0) > 0 ? 2.4 : 1;
    if(gm.batBoost > 0) gm.batBoost -= dt;
    gm.batT = (gm.batT || 0) + dt * bfs;
    gm.bats.forEach(function(b){
      const a = b.ph + gm.batT * b.sp;
      b.grp.position.set(Math.cos(a) * b.r, b.h + Math.sin(t * 1.2 + b.ph) * 0.8, 2.5 + Math.sin(a) * b.r * 0.6);
      b.grp.rotation.y = -a + Math.PI / 2;
      const flap = Math.sin(t * 15 + b.ph) * 0.75;
      b.wl.rotation.z = 0.35 + flap; b.wr.rotation.z = -0.35 - flap;
    });
    gm.winMats.forEach(function(m, i){ m.emissiveIntensity = 1.0 + 0.5 * Math.sin(t * 6 + i * 2.3) + (Math.sin(t * 19 + i * 7) > 0.9 ? 0.9 : 0); });
    gm.doorGlow.material.opacity = 0.32 + 0.18 * Math.sin(t * 2.2) + ((gm.batBoost || 0) > 0 ? 0.22 : 0);
    gm.mists.forEach(function(m, i){ m.sp.position.x = m.x + Math.sin(t * 0.3 + m.ph) * 1.8; m.sp.material.opacity = 0.08 + 0.05 * Math.sin(t * 0.6 + i); });
    if(gm.wisps){
      const nf = (typeof envCur !== 'undefined' && envCur) ? clamp(envCur.stars, 0, 1) : 0;
      gm.wisps.forEach(function(w, i){
        const a = t * 0.5 + i * 2.1;
        w.core.position.set(w.bx + Math.cos(a) * 0.55, w.by + Math.sin(t * 1.4 + w.ph) * 0.28, w.bz + Math.sin(a) * 0.45);
        w.halo.position.copy(w.core.position);
        w.halo.material.opacity = 0.34 + 0.22 * nf + 0.14 * Math.sin(t * 2.6 + i * 1.7);
      });
    }
  }
  // 鬼屋关卡
  updateGhostRide(dt, t);
  // 小灯跟随（v1 主循环已处理位置，这里只做夜间微光）
}
function environmentLightScale(){ return (typeof envCur !== 'undefined' && envCur) ? envCur.lights : 1; }
