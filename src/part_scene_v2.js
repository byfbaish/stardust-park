/* ============================================================
   V2 场景扩建：园区扩大、地面贴图、围栏、钟楼、过山车、高架列车、
   许愿湖、星光剧场、甜品车、鬼屋宅邸 + 鬼屋室内走廊
============================================================ */
const V2 = {
  lake:    { x: 28, z: 6, rx: 8, rz: 7.5, y: 0.45 },
  coaster: { x: -36, z: -11 },
  theater: { x: -15, z: -20 },
  mono:    { cx: 0, cz: -2, rx: 39, rz: 31, y: 9.2 },
  tower:   { x: 0, z: -16 },
  sweet:   { x: -16.4, z: 5.4, ry: Math.PI },
  ghost:   { x: 15.5, z: -8.5, lx: 0, lz: 4.2 },
  paradeOval: { x: 0, z: 30.2, rx: 26, rz: 6 }
};

function v2CanvasTex(w, h, draw, rx, ry){
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  if(rx) tx.repeat.set(rx, ry || rx);
  tx.anisotropy = 4;
  return tx;
}
const ghostNoFog = { fog: false };

/* ----- 地面贴图（草地 / 广场砖） ----- */
function applyV2GroundTextures(){
  const grass = v2CanvasTex(256, 256, function(g, w, h){
    g.fillStyle = '#4c9a66'; g.fillRect(0, 0, w, h);
    const r = mulberry32(2024);
    for(let i = 0; i < 1500; i++){
      const x = r() * w, y = r() * h, l = 2 + r() * 4;
      g.strokeStyle = r() < 0.5 ? 'rgba(88,176,112,0.55)' : 'rgba(46,116,78,0.5)';
      g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - l); g.stroke();
    }
    for(let i = 0; i < 60; i++){
      const x = r() * w, y = r() * h, rad = 8 + r() * 18;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(130,200,130,0.14)'); gr.addColorStop(1, 'rgba(130,200,130,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }, 32, 32);
  if(structures.groundMat){ structures.groundMat.map = grass; structures.groundMat.needsUpdate = true; }
  const paving = v2CanvasTex(256, 256, function(g, w, h){
    g.fillStyle = '#b9aec6'; g.fillRect(0, 0, w, h);
    const rows = 4, cols = 4, bh = h / rows, bw = w / cols;
    const tones = ['#d2c7de', '#c5b8d3', '#dcd2e4', '#beb1cd'];
    for(let r = 0; r < rows; r++) for(let c = 0; c < cols; c++){
      const off = (r % 2) ? bw / 2 : 0;
      const x = (c * bw + off) % w, y = r * bh;
      g.fillStyle = tones[(r * 3 + c * 7) % 4];
      g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      if(x + bw > w) g.fillRect(0, y + 1.5, bw - 3, bh - 3);
    }
    g.strokeStyle = 'rgba(76,64,100,0.5)'; g.lineWidth = 2;
    for(let r = 0; r <= rows; r++){ g.beginPath(); g.moveTo(0, r * bh); g.lineTo(w, r * bh); g.stroke(); }
  }, 10, 10);
  if(structures.plazaMat){ structures.plazaMat.map = paving; structures.plazaMat.needsUpdate = true; }
}

/* ----- 铁艺围栏（园区边界） ----- */
function buildV2Fence(){
  const grp = new THREE.Group();
  const iron = stdMat(0x262b4e, { metalness: 0.5, roughness: 0.55, emissive: 0x11163a, emissiveIntensity: 0.35 });
  const postGeo = new THREE.CylinderGeometry(0.09, 0.11, 1.7, 6);
  const tipGeo = new THREE.ConeGeometry(0.14, 0.34, 6);
  const N = 92, rx = 56, rz = 46, cz = -2;
  for(let i = 0; i < N; i++){
    const a = i / N * Math.PI * 2, x = Math.cos(a) * rx, z = cz + Math.sin(a) * rz;
    const p = new THREE.Mesh(postGeo, iron); p.position.set(x, 0.85, z); grp.add(p);
    const t = new THREE.Mesh(tipGeo, iron); t.position.set(x, 1.85, z); grp.add(t);
  }
  const pts = [];
  for(let i = 0; i <= 96; i++){ const a = i / 96 * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * rx, 0, cz + Math.sin(a) * rz)); }
  const ring = new THREE.CatmullRomCurve3(pts, true);
  [0.45, 1.15].forEach(function(y){
    const m = new THREE.Mesh(new THREE.TubeGeometry(ring, 180, 0.05, 5, true), iron); m.position.y = y; grp.add(m);
  });
  scene.add(grp); structures.fence = grp;
}

/* ----- 外圈树林 / 松树 / 石头 / 草丛 / 路灯 ----- */
// 布景避让：给随机植被与补种树木用（设施 / 道路 / 巡游路线 / 高架轨道与立柱 / 围栏外）
function v2InTheaterFoot(x, z, pad){
  const T = V2.theater, ry = Math.atan2(0 - T.x, 2 - T.z);
  const dx = x - T.x, dz = z - T.z;
  const lx = dx * Math.cos(ry) - dz * Math.sin(ry), lz = dx * Math.sin(ry) + dz * Math.cos(ry);
  return Math.abs(lx) <= 6.45 + pad && lz >= -4.9 - pad && lz <= 7.85 + pad;
}
function v2SegDist(px, pz, ax, az, bx, bz){
  const vx = bx - ax, vz = bz - az, wx = px - ax, wz = pz - az, L2 = vx * vx + vz * vz;
  let t = L2 ? (wx * vx + wz * vz) / L2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}
function v2Blocked(x, z, pad){
  pad = pad || 0;
  // 围栏外 / 中央广场 / 许愿湖（含石岸）
  if((x / 56) ** 2 + ((z + 2) / 46) ** 2 > 1.0) return true;
  if(Math.hypot(x, z - 2) < 11.9 + pad) return true;
  if((x - 28) ** 2 / (8.7 + pad) ** 2 + (z - 6) ** 2 / (8.2 + pad) ** 2 <= 1) return true;
  // 过山车（含车站）/ 鬼屋宅邸（含院子与枯树）
  if(x > -45.8 - pad && x < -24.2 + pad && z > -19.6 - pad && z < -4.4 + pad) return true;
  if(x > 8.8 - pad && x < 23.5 + pad && z > -13.4 - pad && z < 0.2 + pad) return true;
  // 钟楼 / 剧场 / 摩天轮底座 / 旋转木马
  if(Math.abs(x - V2.tower.x) < 3.1 + pad && Math.abs(z - V2.tower.z) < 3.1 + pad) return true;
  if(v2InTheaterFoot(x, z, pad)) return true;
  if(Math.abs(x + 13.4) < 3.7 + pad && Math.abs(z + 9.2) < 2.1 + pad) return true;
  if(Math.hypot(x + 17.5, z - 12.5) < 5.6 + pad) return true;
  // 售票亭 / 爆米花摊 / 甜品车 / 拱门立柱
  if(Math.abs(x + 7.2) < 2.4 + pad && z > 15.7 - pad && z < 19.1 + pad) return true;
  { const dx = x - 14.6, dz = z - 6.2, c = Math.cos(2.356), s = Math.sin(2.356);
    if(Math.abs(dx * c - dz * s) < 2.2 + pad && Math.abs(dx * s + dz * c) < 1.6 + pad) return true; }
  { const S = V2.sweet, dx = x - S.x, dz = z - S.z, c = Math.cos(S.ry), s = Math.sin(S.ry);
    if(Math.abs(dx * c - dz * s) < 2.4 + pad && Math.abs(dx * s + dz * c) < 1.7 + pad) return true; }
  if(Math.hypot(Math.abs(x) - 2.84, z - 17.6) < 0.7 + pad) return true;
  // 高架单轨：轨道带 + 立柱 + 车站 + 楼梯落点
  if(Math.abs(Math.sqrt((x / 39) ** 2 + ((z + 2) / 31) ** 2) - 1) < 0.032 + pad / 31) return true;
  for(let i = 0; i < 22; i++){
    const a = i / 22 * Math.PI * 2 + 0.07;
    if(Math.hypot(x - Math.cos(a) * 39, z - (-2 + Math.sin(a) * 31)) < 0.95 + pad) return true;
  }
  if(x > -34.4 - pad && x < -26.6 + pad && z > 14.6 - pad && z < 20.0 + pad) return true;
  if(Math.hypot(x + 25.5, z - 13.3) < 1.9 + pad) return true;
  // 道路：使用 buildGround 实际采样出的折线段
  if(structures.pathSegs){
    const segs = structures.pathSegs;
    for(let i = 0; i < segs.length; i++){
      const s = segs[i];
      if(v2SegDist(x, z, s[0], s[1], s[2], s[3]) < 1.35 + pad) return true;
    }
  }
  // 南侧花车巡游椭圆大道
  { const P = V2.paradeOval, S = 24;
    for(let i = 0; i < S; i++){
      const a1 = i / S * Math.PI * 2, a2 = (i + 1) / S * Math.PI * 2;
      if(v2SegDist(x, z, P.x + Math.cos(a1) * P.rx, P.z + Math.sin(a1) * P.rz, P.x + Math.cos(a2) * P.rx, P.z + Math.sin(a2) * P.rz) < 1.7 + pad) return true;
    }
  }
  return false;
}
function v2Lamp(x, z, h){
  const grp = new THREE.Group(); grp.position.set(x, 0, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.6, 8), stdMat(0x2c2a5c, { metalness: 0.3, roughness: 0.5 })); pole.position.y = 2.3; grp.add(pole);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), emiMat(0xffd98a, 2.0)); lamp.position.y = 4.72; grp.add(lamp);
  const glow = makeGlowSprite(0xffd98a, 2.6, 0.6); glow.position.y = 4.72; grp.add(glow);
  scene.add(grp);
  if(structures.poleGlows) structures.poleGlows.push(glow);
}
function buildV2Forest(){
  const r = mulberry32(1357);
  const leafCols = [0x1f6b4a, 0x2a7a55, 0x1c5a63, 0xd97a9c, 0xc98a3a];
  const leafMats = leafCols.map(c => stdMat(c, { roughness: 0.95, emissive: c, emissiveIntensity: 0.14, flatShading: true }));
  const trunkMat = stdMat(0x5a3d2a, { roughness: 1 });
  // 外圈阔叶树（避开设施区）
  const outer = [[-50, 8], [-47, -16], [-44, -28], [-38, -36], [-28, -41], [-14, -43], [2, -44], [16, -42], [30, -38], [42, -30], [50, -16], [52, 2], [48, 18], [40, 32], [26, 39], [10, 41], [-8, 41], [-24, 39], [-38, 32], [-47, 20],
    [-30, 6], [-26, 22], [34, -14], [36, 16], [20, -28], [-16, -30], [8, -30], [-30, -14]];
  outer.forEach(function(p, i){
    if(v2Blocked(p[0], p[1], 1.6)) return;   // 避让设施 / 高架轨道与立柱 / 道路 / 围栏外
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.6, 8), trunkMat); trunk.position.y = 1.3; t.add(trunk);
    const blobs = [[0, 3.9, 0, 2.0], [1.1, 3.3, 0.4, 1.35], [-1.0, 3.4, -0.3, 1.4], [0.1, 5.0, -0.2, 1.3]];
    const mat = leafMats[i % leafMats.length];
    blobs.forEach(function(b){ const m = new THREE.Mesh(new THREE.IcosahedronGeometry(b[3], 1), mat); m.position.set(b[0], b[1], b[2]); m.scale.y = 0.92; m.rotation.y = r() * 3; t.add(m); });
    t.position.set(p[0], 0, p[1]); t.scale.setScalar(0.9 + r() * 0.6); t.rotation.y = r() * 6; scene.add(t);
  });
  // 松树（锥形）
  const pineMat = stdMat(0x1d5a48, { roughness: 0.95, emissive: 0x0c2f25, emissiveIntensity: 0.15, flatShading: true });
  const pines = [[-42, 0], [-40, 26], [-12, 32], [20, 30], [44, 24], [46, -6], [38, -34], [18, -40], [-6, -40], [-34, -34], [-24, 34], [32, 34]];
  pines.forEach(function(p, i){
    if(v2Blocked(p[0], p[1], 1.7)) return;
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7), trunkMat); trunk.position.y = 0.9; t.add(trunk);
    for(let k = 0; k < 3; k++){ const c = new THREE.Mesh(new THREE.ConeGeometry(1.9 - k * 0.45, 2.2, 8), pineMat); c.position.y = 2.2 + k * 1.35; t.add(c); }
    t.position.set(p[0], 0, p[1]); t.scale.setScalar(0.9 + r() * 0.5); scene.add(t);
  });
  // 石头
  const rockMat = stdMat(0x6a6688, { roughness: 1, flatShading: true });
  for(let i = 0; i < 26; i++){
    let x = null, z = 0;
    for(let tries = 0; tries < 30; tries++){
      const a = r() * Math.PI * 2, d = 14 + r() * 38;
      const rad = 0.35 + r() * 0.55, rx = r() * 3, ry = r() * 3;
      x = Math.cos(a) * d; z = Math.sin(a) * d - 2;
      if(!v2Blocked(x, z, rad + 0.25)){ var _rock = { rad: rad, rx: rx, ry: ry }; break; }
      x = null;
    }
    if(x === null) continue;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(_rock.rad, 0), rockMat);
    m.position.set(x, 0.2, z); m.rotation.set(_rock.rx, _rock.ry, 0); m.scale.y = 0.7; scene.add(m);
  }
  // 草丛（合并低面草叶到 Points 太丑；用二十面体小丛）
  const tuftMat = stdMat(0x2f7a4f, { roughness: 1, flatShading: true });
  for(let i = 0; i < 60; i++){
    let x = null, z = 0, rh = 0.6;
    for(let tries = 0; tries < 30; tries++){
      const a = r() * Math.PI * 2, d = 12 + r() * 40;
      x = Math.cos(a) * d; z = Math.sin(a) * d - 2; rh = 0.5 + r() * 0.3;
      if(!v2Blocked(x, z, 0.35)) break;
      x = null;
    }
    if(x === null) continue;
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.16, rh, 5), tuftMat);
    m.position.set(x, 0.2, z); scene.add(m);
  }
  // 新增路灯（v2.1 布局重排，避开设施 / 道路 / 花坛 / 湖岸灯 / 枯树 / 高架立柱）
  [[-30, 13.5], [-32.5, 11.8], [-21, 5.5], [7.6, -9.6], [26, -6.5], [20.0, 10.4], [34, 20], [-4, -24], [-29, -25.5], [20.8, -17.2], [-36, 18], [6, 21.4], [-10.0, 11.0], [-19.2, 19.2], [-17.6, -7.6]].forEach(function(p){ v2Lamp(p[0], p[1]); });
  // 额外云
  if(structures.clouds && structures.cloudMat){
    for(let i = 0; i < 10; i++){
      const grp = new THREE.Group();
      const n = 4 + Math.floor(r() * 3);
      for(let k = 0; k < n; k++){
        const s = 2.2 + r() * 2.8;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 9), structures.cloudMat);
        puff.position.set((k - (n - 1) / 2) * s * 1.02, (r() - 0.5) * 0.8, (r() - 0.5) * 1.6); puff.scale.y = 0.6; grp.add(puff);
      }
      grp.scale.setScalar(0.9 + r() * 0.8);
      grp.position.set(-80 + r() * 160, 15 + r() * 10, -62 + r() * 26);
      scene.add(grp);
      structures.clouds.push({ grp: grp, speed: 0.25 + r() * 0.45 });
    }
  }
}

/* ----- 钟楼 ----- */
function buildClockTower(){
  const C = V2.tower; const g = new THREE.Group(); g.position.set(C.x, 0, C.z);
  const stone = stdMat(0x6b6488, { roughness: 0.95 }), stoneDark = stdMat(0x4d4770, { roughness: 0.95 });
  g.add(boxMesh(5.4, 0.6, 5.4, stoneDark, 0, 0.3, 0));
  g.add(boxMesh(4.6, 11, 4.6, stone, 0, 6.1, 0));
  g.add(boxMesh(5.2, 0.5, 5.2, stoneDark, 0, 11.8, 0));
  g.add(boxMesh(4.0, 4.6, 4.0, stone, 0, 14.3, 0));
  g.add(boxMesh(4.6, 0.45, 4.6, stoneDark, 0, 16.8, 0));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 5.2, 4), stdMat(0x3a3a78, { roughness: 0.7 })); roof.rotation.y = Math.PI / 4; roof.position.y = 19.6; g.add(roof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), emiMat(0xffe08a, 2.2)); finial.position.y = 22.4; g.add(finial);
  const fg = makeGlowSprite(0xffe08a, 3.2, 0.55); fg.position.y = 22.4; g.add(fg);
  const faceTex = v2CanvasTex(256, 256, function(c, w, h){
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#fff6dc'; c.beginPath(); c.arc(128, 128, 122, 0, Math.PI * 2); c.fill();
    c.lineWidth = 10; c.strokeStyle = '#c9a44a'; c.stroke();
    c.fillStyle = '#3a2d4a';
    for(let i = 0; i < 12; i++){ const a = i / 12 * Math.PI * 2; c.save(); c.translate(128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); c.font = 'bold ' + (i % 3 === 0 ? 36 : 22) + 'px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i === 0 ? '12' : String(i), 0, 0); c.restore(); }
  });
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true });
  const rimMat = stdMat(0xc9a44a, { metalness: 0.6, roughness: 0.35, emissive: 0x6a4a10, emissiveIntensity: 0.5 });
  const handMat = stdMat(0x2a1e3a);
  const hands = [];
  const sides = [[0, 0, 1, 0], [0, 0, -1, Math.PI], [1, 0, 0, Math.PI / 2], [-1, 0, 0, -Math.PI / 2]];
  sides.forEach(function(s){
    const face = new THREE.Group(); face.position.set(s[0] * 2.03, 14.4, s[2] * 2.03); face.rotation.y = s[3]; g.add(face);
    face.add(new THREE.Mesh(new THREE.CircleGeometry(1.55, 36), faceMat));
    face.add(new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.11, 8, 40), rimMat));
    const hh = new THREE.Group(), mm = new THREE.Group();
    const hHand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.05), handMat); hHand.position.y = 0.32; hh.add(hHand);
    const mHand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.22, 0.05), handMat); mHand.position.y = 0.5; mm.add(mHand);
    hh.position.z = 0.06; mm.position.z = 0.09; face.add(hh, mm);
    hands.push({ h: hh, m: mm });
  });
  const cl = new THREE.PointLight(0xffd98a, 10, 16, 2); cl.position.set(0, 14.4, 0); g.add(cl); cl.userData.base = 10; dimLights.push(cl);
  g.add(boxMesh(1.8, 3.0, 0.2, stdMat(0x3a2a4e), 0, 1.9, 2.32));
  const winMat = emiMat(0xffd98a, 1.3);
  [[0, 7.2], [0, 9.8]].forEach(function(w){ const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, 0.12), winMat); win.position.set(w[0], w[1], 2.33); g.add(win); });
  const sign = makeSign('钟楼', 1.9, 0.62, { bg: '#2a1c3d', fg: '#ffe1a3' }); sign.position.set(0, 4.6, 2.45); g.add(sign);
  scene.add(g);
  structures.clockTower = { group: g, hands: hands };
}

/* ----- 星环过山车 ----- */
function buildCoaster(){
  const C = V2.coaster; const g = new THREE.Group(); g.position.set(C.x, 0, C.z);
  const pts = [[7.5, 1.6, 2], [7, 8, 4], [2, 13.5, 6], [-4, 12, 5], [-8, 6, 1], [-8.5, 10.5, -4], [-4, 14.5, -7.5], [2, 11, -8], [7, 6, -6], [10.5, 4.5, -1.5], [9, 10, 2.5], [4, 13.5, 3.5]].map(function(p){ return new THREE.Vector3(p[0], p[1], p[2]); });
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  const railMat = stdMat(0xe35d6e, { metalness: 0.4, roughness: 0.4, emissive: 0x7a1f2e, emissiveIntensity: 0.4 });
  const steel = stdMat(0x4a5a9c, { metalness: 0.4, roughness: 0.5 });
  const up = new THREE.Vector3(0, 1, 0), N = 200, L = [], R = [];
  for(let i = 0; i < N; i++){
    const u = i / N, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const side = new THREE.Vector3().crossVectors(t, up); if(side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
    L.push(p.clone().addScaledVector(side, 0.42)); R.push(p.clone().addScaledVector(side, -0.42));
  }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L, true), 240, 0.09, 6, true), railMat));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(R, true), 240, 0.09, 6, true), railMat));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 220, 0.13, 6, true), steel));
  const tieGeo = new THREE.BoxGeometry(1.15, 0.07, 0.16), tieMat = stdMat(0x2f2a55);
  for(let i = 0; i < 120; i++){
    const u = i / 120, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const tie = new THREE.Mesh(tieGeo, tieMat); tie.position.copy(p);
    tie.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), t.clone().setY(0).normalize()); g.add(tie);
  }
  for(let i = 0; i < 26; i++){
    const p = curve.getPointAt(i / 26); if(p.y < 1.8) continue;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 1, 6), steel); col.scale.y = p.y; col.position.set(p.x, p.y / 2, p.z); g.add(col);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.6), stdMat(0x3a365e)); foot.position.set(p.x, 0.08, p.z); g.add(foot);
  }
  // 车站（位于轨道东侧地面，朝外）
  const st = new THREE.Group(); st.position.set(9.6, 0, 3.0); g.add(st);
  st.add(boxMesh(4.2, 0.7, 3.0, stdMat(0x4a3b70), 0, 0.35, 0));
  st.add(boxMesh(4.4, 0.12, 3.2, stdMat(0xffe6c4), 0, 0.76, 0));
  for(const sx of [-1.9, 1.9]){ st.add(boxMesh(0.16, 3.0, 0.16, steel, sx, 2.2, 1.3)); st.add(boxMesh(0.16, 3.0, 0.16, steel, sx, 2.2, -1.3)); }
  st.add(boxMesh(4.6, 0.16, 3.3, stdMat(0xff9ab5, { emissive: 0x9a3558, emissiveIntensity: 0.3 }), 0, 3.75, 0));
  const stSign = makeSign('星环过山车', 3.2, 0.8, { bg: '#3a1c44', fg: '#ffe1a3' }); stSign.position.set(0, 3.0, 1.62); st.add(stSign);
  const lampS = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), emiMat(0xffd98a, 2.2)); lampS.position.set(-1.9, 3.6, 1.3); st.add(lampS);
  const lg = makeGlowSprite(0xffd98a, 2.2, 0.6); lg.position.copy(lampS.position); st.add(lg);
  const stLight = new THREE.PointLight(0xffb066, 16, 18, 2); stLight.position.set(9.6, 3.8, 4.4); g.add(stLight); stLight.userData.base = 16; dimLights.push(stLight);
  scene.add(g);
  // 车厢 ×3
  const cars = []; const cols = [0xff6b7d, 0xffd166, 0x66d9ff];
  for(let i = 0; i < 3; i++){
    const car = new THREE.Group();
    const bodyMat = stdMat(cols[i], { emissive: cols[i], emissiveIntensity: 0.28, roughness: 0.5 });
    const body = boxMesh(0.9, 0.62, 1.5, bodyMat, 0, 0.42, 0); car.add(body);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), bodyMat); nose.scale.set(1, 0.68, 1); nose.position.set(0, 0.42, 0.72); car.add(nose);
    car.add(boxMesh(0.74, 0.14, 0.62, stdMat(0x2a1e3a), 0, 0.8, -0.05));
    car.add(boxMesh(0.74, 0.5, 0.1, stdMat(0x2a1e3a), 0, 1.06, -0.32));
    for(const sx of [-0.38, 0.38]) for(const sz of [-0.36, 0.36]){ const w = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10), stdMat(0x22223a)); w.rotation.z = Math.PI / 2; w.position.set(sx, 0.16, sz); car.add(w); }
    car.add(boxMesh(0.92, 0.05, 0.12, emiMat(0xfff0c0, 1.5), 0, 0.44, 1.24));
    scene.add(car); cars.push(car);
  }
  structures.coaster = { group: g, curve: curve, cars: cars, u: 0.05, speed: 0.045, base: 0.045, rideSpeed: 0.115, riding: false, seatY: 0.9, stationWorld: { x: C.x + 9.6, z: C.z + 3.0 } };
}

/* ----- 星环列车（高架单轨） ----- */
function buildMonorail(){
  const M = V2.mono; const g = new THREE.Group();
  const pts = []; const N = 64;
  for(let i = 0; i < N; i++){ const a = i / N * Math.PI * 2; pts.push(new THREE.Vector3(M.cx + Math.cos(a) * M.rx, M.y + Math.sin(a * 3) * 0.45, M.cz + Math.sin(a) * M.rz)); }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const beamMat = stdMat(0x39457e, { metalness: 0.35, roughness: 0.5, emissive: 0x1a2148, emissiveIntensity: 0.4 });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.3, 8, true), beamMat));
  const stripPts = pts.map(function(p){ return new THREE.Vector3(p.x, p.y + 0.33, p.z); });
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripPts, true), 200, 0.06, 5, true), emiMat(0xffd98a, 1.6)));
  const pillarMat = stdMat(0x4a4f86, { roughness: 0.7, metalness: 0.2 });
  for(let i = 0; i < 22; i++){
    const a = i / 22 * Math.PI * 2 + 0.07, x = M.cx + Math.cos(a) * M.rx, z = M.cz + Math.sin(a) * M.rz, topY = M.y - 0.3;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, topY, 8), pillarMat); col.position.set(x, topY / 2, z); g.add(col);
    const cap = boxMesh(1.0, 0.28, 0.8, pillarMat, x, M.y - 0.28, z); g.add(cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.5, 10), stdMat(0x3a3d6e)); base.position.set(x, 0.25, z); g.add(base);
  }
  // 车站：θ = π/2 + 0.9 ≈ 西南
  const th = Math.PI / 2 + 0.9, sx = M.cx + Math.cos(th) * M.rx, sz = M.cz + Math.sin(th) * M.rz;
  const st = new THREE.Group(); st.position.set(sx, 0, sz); g.add(st);
  st.add(boxMesh(6.4, 0.4, 4.2, stdMat(0x5a4a86), 0, M.y - 0.65, 0));
  st.add(boxMesh(6.6, 0.1, 4.4, stdMat(0xffe6c4), 0, M.y - 0.42, 0));
  for(const cx of [-2.8, 2.8]) for(const cz of [-1.6, 1.6]){ const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, M.y - 0.85, 8), pillarMat); col.position.set(cx, (M.y - 0.85) / 2, cz); st.add(col); }
  for(const cx of [-2.8, 2.8]) st.add(boxMesh(0.18, 3.2, 0.18, pillarMat, cx, M.y + 1.9, 1.6));
  st.add(boxMesh(6.6, 0.18, 4.2, stdMat(0x5fc4e8, { emissive: 0x236a8a, emissiveIntensity: 0.35 }), 0, M.y + 3.7, 0));
  const sign = makeSign('星环列车', 3.0, 0.78, { bg: '#1c3a55', fg: '#ffe1a3' }); sign.position.set(0, M.y + 2.75, 2.05); st.add(sign);
  // 楼梯（朝径向内侧下到地面）：14 级，顶阶贴着站台面，底阶落在地面
  const inX = -Math.cos(th), inZ = -Math.sin(th);
  const NSTEP = 14;
  for(let i = 0; i < NSTEP; i++){
    const t = i / (NSTEP - 1), d = 3.5 + t * 2.9;
    const topY = (M.y - 0.59) - t * (M.y - 0.81);
    st.add(boxMesh(2.4, 0.22, 0.56, stdMat(0x6a5a96), inX * d, topY - 0.11, inZ * d));
  }
  const stLamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), emiMat(0xffd98a, 2.2)); stLamp.position.set(0, M.y + 1.5, 1.8); st.add(stLamp);
  const stLg = makeGlowSprite(0xffd98a, 2.6, 0.6); stLg.position.copy(stLamp.position); st.add(stLg);
  const stLight = new THREE.PointLight(0xffc47a, 20, 20, 2); stLight.position.set(sx, M.y + 1.2, sz + 1.5); g.add(stLight); stLight.userData.base = 20; dimLights.push(stLight);
  // 地面指示牌
  const gsign = makeSign('星环列车 · 入口', 2.6, 0.7, { bg: '#1c3a55', fg: '#ffe1a3' }); gsign.position.set(sx + inX * 6.2, 1.9, sz + inZ * 6.2); gsign.lookAt(sx, 1.9, sz); g.add(gsign);
  scene.add(g);
  // 列车 ×4
  const cars = []; const cols = [0xff9ab5, 0xffd98a, 0x9fe8ff, 0xb8ffcf];
  for(let i = 0; i < 4; i++){
    const car = new THREE.Group();
    const cm = stdMat(cols[i], { emissive: cols[i], emissiveIntensity: 0.22, roughness: 0.55 });
    car.add(boxMesh(1.5, 0.95, 2.3, cm, 0, 0.45, 0));
    // 敞篷观景车厢：四周矮栏，乘客站在车厢甲板上
    for(const railX of [-0.7, 0.7]) car.add(boxMesh(0.1, 0.26, 2.3, stdMat(0xfff3dc), railX, 1.02, 0));
    car.add(boxMesh(1.5, 0.26, 0.1, stdMat(0xfff3dc), 0, 1.02, 1.1));
    car.add(boxMesh(1.5, 0.26, 0.1, stdMat(0xfff3dc), 0, 1.02, -1.1));
    car.add(boxMesh(1.54, 0.42, 0.06, emiMat(0xfff0c0, 1.4), 0, 0.56, 1.17));
    car.add(boxMesh(1.54, 0.42, 0.06, emiMat(0xfff0c0, 1.4), 0, 0.56, -1.17));
    const glow = makeGlowSprite(cols[i], 2.2, 0.26); glow.position.y = 0.5; car.add(glow);
    scene.add(car); cars.push(car);
  }
  structures.mono = { group: g, curve: curve, cars: cars, u: 0.012, speed: 0.02, base: 0.02, rideSpeed: 0.085, riding: false, seatY: 0.92, station: { x: sx, z: sz, th: th, groundX: sx + inX * 6.4, groundZ: sz + inZ * 6.4 } };
}

/* ----- 许愿湖 ----- */
function buildLake(){
  const L = V2.lake; const g = new THREE.Group(); g.position.set(L.x, 0, L.z); scene.add(g);
  const bank = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 8, 64), stdMat(0x8a84a8, { roughness: 0.95 }));
  bank.rotation.x = Math.PI / 2; bank.scale.set(L.rx + 0.6, L.rz + 0.6, 2.4); bank.position.y = 0.2; g.add(bank);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2f8fd0, roughness: 0.25, metalness: 0.25, transparent: true, opacity: 0.9, emissive: 0x1b5f9a, emissiveIntensity: 0.45 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(1, 64), waterMat); water.rotation.x = -Math.PI / 2; water.scale.set(L.rx, L.rz, 1); water.position.y = L.y; g.add(water);
  // 荷叶与荷花
  const padMat = stdMat(0x2f8a5a, { roughness: 0.8, emissive: 0x124a2c, emissiveIntensity: 0.3 });
  const pr = mulberry32(606);
  for(let i = 0; i < 20; i++){
    const a = pr() * Math.PI * 2, d = 0.42 + pr() * 0.5, x = Math.cos(a) * d * L.rx, z = Math.sin(a) * d * L.rz;
    if(Math.hypot(x, z) < 2.6) continue;
    const rad = 0.45 + pr() * 0.35;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.03, 12), padMat); pad.position.set(x, L.y + 0.04, z); g.add(pad);
    if(i % 4 === 0){
      const lot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), emiMat(0xffb8d0, 1.4)); lot.scale.y = 0.75; lot.position.set(x, L.y + 0.22, z); g.add(lot);
      for(let k = 0; k < 5; k++){ const pet = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), emiMat(0xffd0e0, 1.2)); pet.scale.set(1, 0.5, 0.5); const pa = k / 5 * Math.PI * 2; pet.position.set(x + Math.cos(pa) * 0.13, L.y + 0.15, z + Math.sin(pa) * 0.13); pet.rotation.y = -pa; g.add(pet); }
    }
  }
  // 湖心喷泉
  const fount = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.25, 0.55, 16), stdMat(0xbfb6d6)); fount.position.set(0, L.y + 0.15, 0); g.add(fount);
  const drops = [];
  for(let i = 0; i < 20; i++){ const d = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), emiMat(0xbfeaff, 1.8)); g.add(d); drops.push(d); }
  // 天鹅船 ×2
  const boats = [];
  for(let b = 0; b < 2; b++){
    const bg = new THREE.Group();
    const white = stdMat(0xfaf6ff, { roughness: 0.6, emissive: 0xcfd6ff, emissiveIntensity: 0.18 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 10), white); body.scale.set(1.5, 0.55, 0.9); body.position.y = 0.25; bg.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.9, 8), white); neck.position.set(0.85, 0.72, 0); neck.rotation.z = -0.35; bg.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), white); head.position.set(1.08, 1.12, 0); bg.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 8), stdMat(0xffb347, { emissive: 0xaa6a10, emissiveIntensity: 0.4 })); beak.rotation.z = -Math.PI / 2; beak.position.set(1.3, 1.08, 0); bg.add(beak);
    bg.add(boxMesh(0.9, 0.16, 0.6, stdMat(0xff9ab5), -0.15, 0.62, 0));
    const lg = makeGlowSprite(0xffd0e0, 1.8, 0.35); lg.position.set(0, 0.4, 0); bg.add(lg);
    g.add(bg); boats.push(bg);
  }
  // 锦鲤 ×4
  const koi = [];
  for(let i = 0; i < 4; i++){
    const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 4, 8), stdMat(i % 2 ? 0xff8c42 : 0xfff0e6, { emissive: 0xff7030, emissiveIntensity: 0.3 }));
    m.rotation.z = Math.PI / 2; g.add(m); koi.push(m);
  }
  // 河灯
  const lanterns = [];
  function addLantern(wx, wz, color){
    const lg = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), stdMat(0xfff0d0)); base.position.y = 0.03; lg.add(base);
    const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.26, 8), emiMat(color || 0xffd98a, 2.4)); lm.position.y = 0.2; lg.add(lm);
    const spr = makeGlowSprite(color || 0xffd98a, 1.6, 0.75); spr.position.y = 0.24; lg.add(spr);
    const lx = wx - L.x, lz = wz - L.z, dx = lx / L.rx, dz = lz / L.rz;
    lg.position.set(lx, L.y + 0.06, lz); g.add(lg);
    lanterns.push({ grp: lg, ang: Math.atan2(dz, dx), rad: clamp(Math.hypot(dx, dz), 0.25, 0.82), sp: (Math.random() < 0.5 ? -1 : 1) * 0.05, ph: Math.random() * 6 });
    while(lanterns.length > 30){ const old = lanterns.shift(); g.remove(old.grp); }
  }
  // 湖岸灯（错开 22.5°，避开鬼屋栅栏东端与东大道）
  for(let i = 0; i < 8; i++){ const a = (i + 0.5) / 8 * Math.PI * 2; v2Lamp(L.x + Math.cos(a) * (L.rx + 2.2), L.z + Math.sin(a) * (L.rz + 2.2)); }
  // 西南木栈桥码头：承接东大道终点（世界 18.3, 7.8）→ 伸入湖面
  { const dock = new THREE.Group();
    const dockWood = stdMat(0x6a4a3a, { roughness: 0.9 }), dockWoodD = stdMat(0x4a3428, { roughness: 0.95 });
    const deck = boxMesh(4.1, 0.16, 1.5, dockWood, -9.05, 0.56, 1.55); deck.rotation.y = 0.338; dock.add(deck);
    for(let i = 0; i < 5; i++){
      const t = i / 4, px = -10.6 + t * 3.3, pz = 2.1 - t * 1.0;
      const plank = boxMesh(0.08, 0.18, 1.62, dockWoodD, px, 0.57, pz); plank.rotation.y = 0.338; dock.add(plank);
    }
    [[-10.5, 2.06, 0.66], [-7.45, 1.10, 0.66], [-10.5, 0.92, -0.7], [-7.45, -0.04, -0.7]].forEach(function(p){
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.5, 8), dockWoodD); post.position.set(p[0], 0.12, p[1]); dock.add(post);
    });
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 8), dockWoodD); lampPost.position.set(-7.35, 1.25, 1.25); dock.add(lampPost);
    const lampOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), emiMat(0xffd98a, 2.2)); lampOrb.position.set(-7.35, 2.05, 1.25); dock.add(lampOrb);
    const lampGlow = makeGlowSprite(0xffd98a, 2.2, 0.6); lampGlow.position.set(-7.35, 2.05, 1.25); dock.add(lampGlow);
    if(structures.poleGlows) structures.poleGlows.push(lampGlow);
    g.add(dock);
  }
  structures.lake = { group: g, waterMat: waterMat, drops: drops, boats: boats, koi: koi, lanterns: lanterns, addLantern: addLantern };
}

/* ----- 星光剧场 ----- */
function buildTheater(){
  const T = V2.theater; const g = new THREE.Group(); g.position.set(T.x, 0, T.z);
  g.rotation.y = Math.atan2(0 - T.x, 2 - T.z);
  const wood = stdMat(0x6a4a8c, { roughness: 0.85, emissive: 0x2a1a44, emissiveIntensity: 0.3 });
  // 舞台：木地台 12.6×8.6 + 米色台面（顶 0.92）+ 红毯（顶 0.98）
  g.add(boxMesh(12.6, 0.8, 8.6, wood, 0, 0.4, 0));
  g.add(boxMesh(12.9, 0.16, 9.0, stdMat(0xffe6c4), 0, 0.84, 0));
  g.add(boxMesh(10.6, 0.06, 6.4, stdMat(0xc2385e, { roughness: 0.9, emissive: 0x6a1630, emissiveIntensity: 0.35 }), 0, 0.95, -0.9));
  const floorTop = 0.98;
  const backTex = v2CanvasTex(512, 256, function(c, w, h){
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#141033'); gr.addColorStop(1, '#3a2260'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const r = mulberry32(9); for(let i = 0; i < 170; i++){ c.fillStyle = 'rgba(255,240,200,' + (0.3 + r() * 0.7) + ')'; c.beginPath(); c.arc(r() * w, r() * h * 0.8, 0.6 + r() * 1.8, 0, 7); c.fill(); }
    c.fillStyle = '#ffd98a'; c.globalAlpha = 0.85; c.beginPath(); c.arc(w * 0.5, h * 0.42, 44, 0, 7); c.fill(); c.globalAlpha = 1;
  });
  // 背幕 + 两侧立柱 + 顶梁（带屋檐），招牌挂在顶梁正面
  const back = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 5.6), new THREE.MeshBasicMaterial({ map: backTex })); back.position.set(0, 3.7, -4.05); g.add(back);
  g.add(boxMesh(0.4, 6.4, 0.6, wood, -6.1, 3.4, -4.2)); g.add(boxMesh(0.4, 6.4, 0.6, wood, 6.1, 3.4, -4.2));
  g.add(boxMesh(12.7, 0.5, 2.4, stdMat(0x4a2a66), 0, 6.55, -3.4));
  g.add(boxMesh(12.9, 0.16, 3.0, stdMat(0x2f1a4a), 0, 6.88, -3.4));
  const sign = makeSign('星光剧场', 4.2, 1.0, { bg: '#2a1250', fg: '#ffe1a3', border: '#ffd98a' }); sign.position.set(0, 6.15, -2.16); g.add(sign);
  // 幕布（两片，各 5.2 宽）：关时在 x=∓2.6 合拢，开时收到两侧 x=∓5.2
  const curMat = stdMat(0xc2385e, { roughness: 0.85, emissive: 0x6a1630, emissiveIntensity: 0.4, side: THREE.DoubleSide });
  const curHalf = 2.6, curEdge = 5.2;
  const curL = new THREE.Mesh(new THREE.PlaneGeometry(curHalf * 2, 5.4), curMat); curL.position.set(-curHalf, 3.6, -3.35); g.add(curL);
  const curR = curL.clone(); curR.position.x = curHalf; g.add(curR);
  // 追光
  const beamCols = [0xffd98a, 0xff9ab5, 0x9fe8ff, 0xc3b0ff], beams = [];
  for(let i = 0; i < 4; i++){
    const mat = new THREE.MeshBasicMaterial({ color: beamCols[i], transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 6.4, 14, 1, true), mat); cone.position.set(-3.6 + i * 2.4, 4.9, -1.0); cone.rotation.x = 0.25; g.add(cone); beams.push(cone);
  }
  // 观众席：三级实体台阶（每级 8 座，椅子落在台阶上）
  const seatMat = stdMat(0x8a3a5a, { roughness: 0.8 });
  const tierMat = stdMat(0x3a2a55, { roughness: 0.9 });
  const tierH = [0.26, 0.54, 0.82];
  for(let r = 0; r < 3; r++){
    const rz = 4.92 + r * 1.16;
    g.add(boxMesh(10.6, tierH[r], 1.16, tierMat, 0, tierH[r] / 2, rz));
    for(let c = 0; c < 8; c++) g.add(boxMesh(0.84, 0.46, 0.56, seatMat, -4.34 + c * 1.24, tierH[r] + 0.23, rz));
  }
  // 台上演员（组原点在脚底，body 底在组内 y=0.58，脚底落在红毯 0.98 上）
  const actors = []; const cols2 = [0xffd98a, 0xff9ab5, 0x9fe8ff];
  for(let i = 0; i < 3; i++){
    const a = new THREE.Group();
    const bm = stdMat(cols2[i], { emissive: cols2[i], emissiveIntensity: 0.6 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 10), bm); body.position.y = 1.1; a.add(body);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), bm); hd.position.y = 1.86; a.add(hd);
    a.position.set(-1.8 + i * 1.8, floorTop - 0.58, -1.0 + i * 0.5); a.visible = false; g.add(a); actors.push(a);
  }
  // 脚灯（沿台口）
  const bulbs = [];
  for(let i = 0; i < 10; i++){ const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), emiMat(BULB_COLORS[i % 4], 2)); b.position.set(-4.5 + i * 1.0, floorTop + 0.06, 4.14); g.add(b); bulbs.push(b); }
  const tl = new THREE.PointLight(0xff9ab5, 14, 22, 2); tl.position.set(0, 6.0, 0.5); g.add(tl); tl.userData.base = 14; dimLights.push(tl);
  scene.add(g);
  structures.theater = { group: g, curL: curL, curR: curR, curHalf: curHalf, curEdge: curEdge, curOpen: 0, beams: beams, actors: actors, bulbs: bulbs, floorTop: floorTop, show: false, showT: 0, tl: tl };
}

/* ----- 云朵甜品车 ----- */
function buildSweetCart(){
  const S = V2.sweet; const g = new THREE.Group(); g.position.set(S.x, 0, S.z); g.rotation.y = (S.ry !== undefined ? S.ry : -0.4);
  const cream = stdMat(0xfff0dc, { roughness: 0.8 }), pink = stdMat(0xffb3c7, { emissive: 0x8a3550, emissiveIntensity: 0.28 }), mint = stdMat(0x9fe8d0, { emissive: 0x2a7a66, emissiveIntensity: 0.28 });
  g.add(boxMesh(3.4, 1.3, 1.9, cream, 0, 1.35, 0));
  for(let i = 0; i < 4; i++) g.add(boxMesh(0.5, 1.34, 1.94, i % 2 ? pink : mint, -1.28 + i * 0.85, 1.36, 0));
  g.add(boxMesh(3.9, 0.18, 2.3, pink, 0, 2.08, 0));
  for(let i = 0; i < 7; i++) g.add(boxMesh(0.52, 0.38, 0.1, i % 2 ? pink : cream, -1.56 + i * 0.52, 2.85, 1.15));
  g.add(boxMesh(4.0, 0.16, 2.6, stdMat(0xff9ab5), 0, 3.2, 0.15));
  for(const sx of [-1.1, 1.1]){
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 16), stdMat(0x6a4a7a)); w.rotation.x = Math.PI / 2; w.position.set(sx, 0.5, 0.95); g.add(w);
    const wr = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 22), emiMat(0xffd98a, 1.3)); wr.position.set(sx, 0.5, 0.95); g.add(wr);
  }
  const ic = new THREE.Group(); ic.position.set(-1.0, 2.45, 0.4);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 10), stdMat(0xe0a060)); cone.rotation.x = Math.PI; ic.add(cone);
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), pink); s1.position.y = 0.22; ic.add(s1);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), cream); s2.position.y = 0.42; ic.add(s2); g.add(ic);
  for(let i = 0; i < 5; i++){ const p = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), pink); p.position.set(0.9 + (i - 2) * 0.13, 2.62 - Math.abs(i - 2) * 0.04, 0.45); g.add(p); }
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), cream); stick.position.set(0.9, 2.35, 0.45); g.add(stick);
  const sign = makeSign('云朵甜品', 2.4, 0.66, { bg: '#4a2a4e', fg: '#ffe1a3' }); sign.position.set(0, 3.78, 0.9); g.add(sign);
  const glow = makeGlowSprite(0xffc0d8, 3.2, 0.35); glow.position.set(0, 2.4, 0.3); g.add(glow);
  const light = new THREE.PointLight(0xffb8d0, 14, 12, 2); light.position.set(0, 2.6, 1.2); g.add(light); light.userData.base = 14; dimLights.push(light);
  scene.add(g);
  structures.sweet = { group: g };
}

/* ----- 鬼屋宅邸（外观重做） ----- */
function buildGhostManor(){
  const g = new THREE.Group(); g.position.set(V2.ghost.x, 0, V2.ghost.z); scene.add(g);
  const wall = stdMat(0x3a3166, { roughness: 0.95, emissive: 0x140f30, emissiveIntensity: 0.35 });
  const wall2 = stdMat(0x2c264e, { roughness: 0.95, emissive: 0x0e0a24, emissiveIntensity: 0.35 });
  const roofM = stdMat(0x241e48, { roughness: 0.85 });
  const wood = stdMat(0x4a3550, { roughness: 0.9 });
  const stone = stdMat(0x5a5480, { roughness: 0.95 });
  const stoneD = stdMat(0x454068, { roughness: 0.95 });
  // 地基 + 主体
  g.add(boxMesh(9.4, 0.6, 8.4, stoneD, 0, 0.3, 0));
  g.add(boxMesh(9, 6.2, 8, wall, 0, 3.6, 0));
  g.add(boxMesh(9.2, 0.35, 8.2, stone, 0, 6.78, 0));
  // 二层
  g.add(boxMesh(6.4, 3.4, 5.6, wall2, -0.6, 8.55, -0.8));
  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.8, 4), roofM); roof2.rotation.y = Math.PI / 4; roof2.scale.set(1.25, 1, 1.05); roof2.position.set(-0.6, 11.6, -0.8); g.add(roof2);
  // 左塔楼
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, 11, 12), wall2); tower.position.set(-4.4, 5.6, 2.6); g.add(tower);
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(1.95, 3.6, 10), roofM); towerRoof.position.set(-4.4, 12.9, 2.6); g.add(towerRoof);
  // 歪烟囱
  const chim = boxMesh(0.8, 2.4, 0.8, roofM, 2.2, 11.3, -1.4); chim.rotation.z = 0.12; g.add(chim);
  // 门廊 + 台阶 + 柱 + 石像鬼
  g.add(boxMesh(4.4, 0.5, 2.4, stone, 0, 0.45, 5.2));
  g.add(boxMesh(3.2, 0.3, 0.8, stoneD, 0, 0.25, 6.7));
  for(const sx of [-2.0, 2.0]){
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.4, 10), stone); col.position.set(sx, 2.9, 5.6); g.add(col);
    const gx = sx * 1.15;
    const gbody = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), stoneD); gbody.scale.set(1, 1.1, 0.9); gbody.position.set(gx, 4.9, 5.75); g.add(gbody);
    const gh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), stoneD); gh.position.set(gx, 5.36, 5.85); g.add(gh);
    for(const hx of [-0.14, 0.14]){ const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 5), stoneD); horn.position.set(gx + hx, 5.64, 5.85); horn.rotation.z = -hx * 3; g.add(horn); }
    for(const hx of [-0.1, 0.1]){ const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), emiMat(0xff5a5a, 2.2)); eye.position.set(gx + hx, 5.38, 6.09); g.add(eye); }
    for(const wx of [-1, 1]){ const wing = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.62, 5), stoneD); wing.rotation.z = wx * 1.1; wing.position.set(gx + wx * 0.42, 5.0, 5.7); g.add(wing); }
  }
  const portRoof = boxMesh(4.8, 0.3, 2.8, roofM, 0, 5.3, 5.2); portRoof.rotation.x = 0.06; g.add(portRoof);
  // 大门
  g.add(boxMesh(1.9, 3.1, 0.25, stdMat(0x2a1a3a, { roughness: 0.8 }), 0, 2.05, 4.06));
  const doorArch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 20, Math.PI), wood); doorArch.position.set(0, 3.6, 4.12); g.add(doorArch);
  const doorGlow = makeGlowSprite(0x9fe8ff, 2.4, 0.4); doorGlow.position.set(0, 2.0, 4.3); g.add(doorGlow);
  const doorLight = new THREE.PointLight(0x9fe8ff, 8, 9, 2); doorLight.position.set(0, 2.2, 4.8); g.add(doorLight); doorLight.userData.base = 8; dimLights.push(doorLight);
  // 窗户
  const winMats = []; const wr = mulberry32(1313);
  function addWindow(x, y, z, ry, on, hex){
    const wm = new THREE.MeshStandardMaterial({ color: 0x0a0a14, emissive: new THREE.Color(hex || 0x9fe8c8), emissiveIntensity: 1.3, roughness: 0.4 });
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.7, 0.12), wm); win.position.set(x, y, z); win.rotation.y = ry || 0; g.add(win);
    if(on) winMats.push(wm);
  }
  addWindow(-2.6, 4.1, 4.06, 0, true, 0x9fe8c8); addWindow(2.6, 4.1, 4.06, 0, false);
  addWindow(-2.6, 2.0, 4.06, 0, false); addWindow(2.6, 2.0, 4.06, 0, true, 0xffb86a);
  addWindow(-0.6, 8.5, 2.04, 0, true, 0x9fe8c8); addWindow(1.6, 8.5, 2.04, 0, false);
  addWindow(4.56, 4.0, 1.5, Math.PI / 2, true, 0x9fe8c8); addWindow(4.56, 4.0, -1.5, Math.PI / 2, false);
  addWindow(-4.56, 4.1, 0.5, -Math.PI / 2, true, 0xb09fff); addWindow(-4.56, 2.0, -1.2, -Math.PI / 2, true, 0x9fe8c8);
  addWindow(2.66, 8.4, 4.26, Math.PI / 2, true, 0xffb86a);
  const plankM = stdMat(0x6a4a3a);
  [[2.6, 4.1, 4.12], [-2.6, 2.0, 4.12], [1.6, 8.5, 2.10]].forEach(function(p){
    const b = boxMesh(1.25, 0.16, 0.08, plankM, p[0], p[1], p[2]); b.rotation.z = (wr() - 0.5) * 0.5; g.add(b);
    const b2 = b.clone(); b2.position.y += 0.3; b2.rotation.z = (wr() - 0.5) * 0.5; g.add(b2);
  });
  const sign = makeSign('鬼 屋', 2.4, 0.8, { bg: '#1c1236', fg: '#d8c8ff', border: '#9f7bff' }); sign.position.set(0, 4.55, 4.5); sign.rotation.z = -0.12; g.add(sign);
  // 栅栏 / 墓碑 / 枯树
  for(let i = 0; i < 12; i++){
    const px = -5.5 + i * 1.0;
    if(Math.abs(px) < 1.6) continue;   // 院子大门缺口（对着台阶与入口），不再封死
    const p = boxMesh(0.08, 0.9, 0.08, stdMat(0x2a2445), px, 0.45, 7.6 + Math.sin(i * 1.7) * 0.2); p.rotation.z = (wr() - 0.5) * 0.25; g.add(p);
  }
  for(let i = 0; i < 6; i++){
    const t = new THREE.Group(); const tm = stdMat(0x3a3550);
    t.add(boxMesh(0.6, 0.8, 0.14, tm, 0, 0.4, 0));
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 10, 1, false, 0, Math.PI), tm); top.rotation.x = Math.PI / 2; top.position.y = 0.8; t.add(top);
    t.position.set(-5.4 + wr() * 10.8, 0, 6.4 + wr() * 2.2); t.rotation.z = (wr() - 0.5) * 0.35; t.rotation.y = (wr() - 0.5) * 0.6; g.add(t);
  }
  function deadTree(x, z, s){
    const t = new THREE.Group(); const tm = stdMat(0x2a2338, { roughness: 1 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 4.2, 7), tm); trunk.position.y = 2.1; trunk.rotation.z = 0.08; t.add(trunk);
    [[-1.3, 3.9, 0.7], [1.2, 4.3, -0.5], [-0.6, 5.2, -0.4], [0.9, 5.6, 0.5]].forEach(function(b){ const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 1.7, 6), tm); br.position.set(b[0] * 0.5, b[1], b[2]); br.rotation.z = b[0] > 0 ? -0.75 : 0.75; br.rotation.x = b[2] * 0.3; t.add(br); });
    t.position.set(x, 0, z); t.scale.setScalar(s || 1); g.add(t);
  }
  deadTree(-7.2, 3.2, 1.15); deadTree(7.4, 1.2, 1.0); deadTree(6.2, 6.6, 0.8);
  // 蝙蝠群
  const bats = []; const batMat = new THREE.MeshBasicMaterial({ color: 0x1a1428, side: THREE.DoubleSide });
  for(let i = 0; i < 8; i++){
    const b = new THREE.Group(); const wgeo = new THREE.PlaneGeometry(0.6, 0.24);
    const wl = new THREE.Mesh(wgeo, batMat); wl.position.x = -0.32; const wr2 = new THREE.Mesh(wgeo, batMat); wr2.position.x = 0.32; b.add(wl, wr2);
    b.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), batMat)); g.add(b);
    bats.push({ grp: b, wl: wl, wr: wr2, r: 5.4 + i * 0.5, h: 9.6 + (i % 3) * 1.4, sp: 0.45 + i * 0.05, ph: i * 0.9 });
  }
  // 低雾
  const mists = [];
  for(let i = 0; i < 7; i++){ const sp = makeGlowSprite(0xbfb6ff, 6 + i * 0.8, 0.1); sp.position.set(-6 + i * 2, 0.8, 5.8 + (i % 3) * 0.6); g.add(sp); mists.push({ sp: sp, ph: i * 0.8, x: sp.position.x }); }
  // 小灯（ghostStruct，供 v1 主循环驱动）
  const gg = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: 0.5, emissive: 0xbfe6ff, emissiveIntensity: 0.6, transparent: true, opacity: 0.92 });
  const gb = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), bodyMat); gb.scale.set(1, 1.15, 1); gg.add(gb);
  const tails = [];
  for(let i = 0; i < 3; i++){ const tl = new THREE.Mesh(new THREE.ConeGeometry(0.3 - i * 0.07, 0.5, 10, 1, true), bodyMat); tl.position.set(0, -0.42 - i * 0.1, 0); gg.add(tl); tails.push(tl); }
  const eyes = [];
  for(const sx of [-0.16, 0.16]){ const e = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0x1a1630 })); e.position.set(sx, 0.06, 0.41); gg.add(e); eyes.push(e); }
  const lant = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), emiMat(0xffd98a, 2.2)); lant.position.set(0.42, -0.15, 0.22); gg.add(lant);
  const lantGlow = makeGlowSprite(0xffd98a, 1.6, 0.7); lantGlow.position.copy(lant.position); gg.add(lantGlow);
  const gLight = new THREE.PointLight(0x9fe8ff, 10, 10, 2); gLight.position.set(0, 0.2, 0.4); gg.add(gLight); gLight.userData.base = 10; dimLights.push(gLight);
  scene.add(gg);
  ghostStruct = { group: gg, bodyMat: bodyMat, update: function(t){
    for(let i = 0; i < tails.length; i++) tails[i].position.y = -0.42 - i * 0.1 + Math.sin(t * 3 + i * 1.4) * 0.06;
    for(let i = 0; i < eyes.length; i++) eyes[i].position.y = 0.06 + Math.sin(t * 2.2 + i) * 0.02;
    lantGlow.material.opacity = 0.6 + 0.3 * Math.sin(t * 3.2); gb.position.y = Math.sin(t * 1.7) * 0.06;
  } };
  // 鬼火（前院三团，随夜色明灭漂浮）
  const wisps = [];
  [[-3.2, 2.35, 6.8, 0x9fe8ff], [3.2, 2.85, 6.6, 0xc3b0ff], [0.2, 2.15, 7.25, 0xb8ffcf]].forEach(function(wd, i){
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), emiMat(wd[3], 2.5));
    core.position.set(wd[0], wd[1], wd[2]);
    const halo = makeGlowSprite(wd[3], 3.6, 0.68); halo.position.copy(core.position);
    g.add(core, halo);
    wisps.push({ core: core, halo: halo, bx: wd[0], by: wd[1], bz: wd[2], ph: i * 2.1 });
  });
  // 门廊两盏幽绿吊灯
  for(const sx of [-2.0, 2.0]){
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 5), stdMat(0x2a2445));
    chain.position.set(sx, 4.85, 5.92); g.add(chain);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), emiMat(0xb8ffcf, 1.5));
    lamp.position.set(sx, 4.34, 5.92); g.add(lamp);
    const lg = makeGlowSprite(0xb8ffcf, 1.8, 0.4); lg.position.copy(lamp.position); g.add(lg);
  }
  structures.ghostManor = { group: g, winMats: winMats, doorGlow: doorGlow, bats: bats, mists: mists, wisps: wisps };
}

/* ----- 鬼屋室内走廊（第一人称鬼屋关卡场景，放在地下 y=-150） ----- */
function buildGhostInterior(){
  const G = new THREE.Group(); G.position.set(0, -150, 0); G.visible = false; scene.add(G);
  const halfW = 1.9, wallH = 3.6, zA = 3.5, zB = -49.5, len = zA - zB, cz = (zA + zB) / 2;
  const floorTex = v2CanvasTex(256, 256, function(c, w, h){
    c.fillStyle = '#2a2033'; c.fillRect(0, 0, w, h);
    for(let i = 0; i < 8; i++){ c.fillStyle = i % 2 ? '#3a2c46' : '#33263f'; c.fillRect(0, i * h / 8, w, h / 8 - 2); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect((i * 53) % w, i * h / 8, 2, h / 8); }
  }, 3, 26);
  const wallTex = v2CanvasTex(256, 256, function(c, w, h){
    c.fillStyle = '#241d3d'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(130,108,185,0.32)'; c.lineWidth = 2;
    for(let i = 0; i < 8; i++){ const x = (i % 4) * 64 + 32, y = Math.floor(i / 4) * 128 + 64; c.beginPath(); c.arc(x, y, 20, 0, 7); c.stroke(); c.beginPath(); c.moveTo(x, y - 18); c.lineTo(x, y + 18); c.moveTo(x - 18, y); c.lineTo(x + 18, y); c.stroke(); }
    c.fillStyle = '#1a142c'; c.fillRect(0, h - 70, w, 70); c.fillStyle = 'rgba(255,220,160,0.10)'; c.fillRect(0, h - 72, w, 4);
  }, 12, 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, len), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9, fog: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, cz); G.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, len), new THREE.MeshStandardMaterial({ color: 0x151022, roughness: 1, fog: false }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, wallH, cz); G.add(ceil);
  const wallM = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95, fog: false });
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(len, wallH), wallM); wl.rotation.y = Math.PI / 2; wl.position.set(-halfW, wallH / 2, cz); G.add(wl);
  const wr = new THREE.Mesh(new THREE.PlaneGeometry(len, wallH), wallM); wr.rotation.y = -Math.PI / 2; wr.position.set(halfW, wallH / 2, cz); G.add(wr);
  const beamM = new THREE.MeshStandardMaterial({ color: 0x2a1c3a, roughness: 0.9, fog: false });
  for(let z = zA; z >= zB; z -= 3.5){ const b = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.24, 0.24), beamM); b.position.set(0, wallH - 0.12, z); G.add(b); }
  const endM = new THREE.MeshStandardMaterial({ color: 0x1a1430, roughness: 1, fog: false });
  const endWall = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, wallH), endM); endWall.position.set(0, wallH / 2, zB - 0.05); G.add(endWall);
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2, wallH), endM); backWall.rotation.y = Math.PI; backWall.position.set(0, wallH / 2, zA + 0.05); G.add(backWall);
  // 出口门（走廊尽头）
  const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.0, 0.15), new THREE.MeshStandardMaterial({ color: 0x2a2040, emissive: 0x9fe8ff, emissiveIntensity: 0.25, fog: false })); exitDoor.position.set(0, 1.5, zB + 0.05); G.add(exitDoor);
  const exitGlow = makeGlowSprite(0x9fe8ff, 3.2, 0.55); exitGlow.position.set(0, 1.8, zB + 0.25); G.add(exitGlow);
  // 房间定义（z 从前往后）
  const rooms = [
    { z0: 2.5, z1: -6.5, name: '门厅' },
    { z0: -6.5, z1: -15.5, name: '骑士长廊' },
    { z0: -15.5, z1: -25, name: '幽灵餐厅' },
    { z0: -25, z1: -34.5, name: '旧卧室' },
    { z0: -34.5, z1: -46, name: '棺木厅' }
  ];
  // 门框
  const frameM = new THREE.MeshStandardMaterial({ color: 0x3a2a52, roughness: 0.85, fog: false });
  [-6.5, -15.5, -25, -34.5, -46].forEach(function(z){
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, wallH, 0.35), frameM); l.position.set(-1.35, wallH / 2, z); G.add(l);
    const r = l.clone(); r.position.x = 1.35; G.add(r);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.15, 8, 20, Math.PI), frameM); arch.position.set(0, wallH - 0.5, z); G.add(arch);
  });
  // 蜘蛛网
  const webTex = v2CanvasTex(128, 128, function(c, w, h){
    c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(230,230,255,0.55)'; c.lineWidth = 1.6;
    for(let i = 0; i <= 6; i++){ const a = i / 6 * Math.PI / 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * w, Math.sin(a) * h); c.stroke(); }
    for(let k = 1; k <= 4; k++){ c.beginPath(); c.arc(0, 0, k * 30, 0, Math.PI / 2); c.stroke(); }
  });
  const webMat = new THREE.MeshBasicMaterial({ map: webTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false });
  [-4, -10, -18, -28, -37, -43].forEach(function(z, i){
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), webMat);
    if(i % 2 === 0){ w.position.set(-halfW + 0.8, wallH - 0.85, z); } else { w.position.set(halfW - 0.8, wallH - 0.85, z); w.scale.x = -1; }
    w.rotation.y = Math.PI / 2; G.add(w);
  });
  // 挂画（眼睛发光）
  const portraitTex = v2CanvasTex(128, 160, function(c, w, h){
    c.fillStyle = '#1a1428'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a2140'; c.fillRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#d8c8e0'; c.beginPath(); c.ellipse(64, 66, 26, 34, 0, 0, 7); c.fill();
    c.fillStyle = '#4a3a6a'; c.fillRect(30, 100, 68, 52);
    c.fillStyle = '#ffe066'; c.beginPath(); c.arc(55, 62, 5, 0, 7); c.arc(73, 62, 5, 0, 7); c.fill();
    c.strokeStyle = '#3a2a4a'; c.lineWidth = 3; c.beginPath(); c.arc(64, 80, 8, 0.2, Math.PI - 0.2); c.stroke();
  });
  const frameGM = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.4, roughness: 0.5, fog: false });
  [[-4.5, 2.2, -2, 1], [3.5, 2.3, -9.5, -1], [-4, 2.2, -12, 1], [4.2, 2.3, -20, -1], [-4.6, 2.2, -30, 1], [3.8, 2.2, -40, -1]].forEach(function(p){
    const pg = new THREE.Group(); pg.position.set(p[3] < 0 ? halfW - 0.08 : -halfW + 0.08, p[1], p[2]); pg.rotation.y = p[3] < 0 ? -Math.PI / 2 : Math.PI / 2;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, 0.08), frameGM); pg.add(fr);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 1.18), new THREE.MeshBasicMaterial({ map: portraitTex, fog: false })); pic.position.z = 0.05; pg.add(pic);
    G.add(pg); pg.userData.pic = pic;
  });
  // 房间 1 门厅：晃动的吊灯 + 椅子
  const chan = new THREE.Group(); chan.position.set(0, wallH - 0.2, -2.5); G.add(chan);
  const chainM = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5), frameGM); chainM.position.y = -0.5; chan.add(chainM);
  const chBody = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 14), frameGM); chBody.rotation.x = Math.PI / 2; chBody.position.y = -1.05; chan.add(chBody);
  const chanCandles = [];
  for(let i = 0; i < 5; i++){ const a = i / 5 * Math.PI * 2; const cd = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 6), new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffd98a, emissiveIntensity: 1.4, fog: false })); cd.position.set(Math.cos(a) * 0.5, -0.88, Math.sin(a) * 0.5); chan.add(cd); chanCandles.push(cd); }
  // 房间 2 骑士盔甲 ×2 + 镜子
  const armorM = new THREE.MeshStandardMaterial({ color: 0x8a90b8, metalness: 0.7, roughness: 0.35, emissive: 0x232a55, emissiveIntensity: 0.4, fog: false });
  [[-1.35, -8.6], [1.35, -12.6]].forEach(function(p, i){
    const a = new THREE.Group(); a.position.set(p[0], 0, p[1]); a.rotation.y = i ? -0.4 : 0.4;
    const legs = boxMesh(0.3, 0.8, 0.3, armorM, -0.14, 0.4, 0), legs2 = boxMesh(0.3, 0.8, 0.3, armorM, 0.14, 0.4, 0); a.add(legs, legs2);
    a.add(boxMesh(0.62, 0.7, 0.4, armorM, 0, 1.2, 0));
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), armorM); sh.position.set(0, 1.72, 0); a.add(sh);
    a.add(boxMesh(0.18, 0.7, 0.18, armorM, -0.42, 1.2, 0)); a.add(boxMesh(0.18, 0.7, 0.18, armorM, 0.42, 1.2, 0));
    const visor = boxMesh(0.34, 0.07, 0.1, new THREE.MeshBasicMaterial({ color: 0x0a0a14, fog: false }), 0, 1.74, 0.25); a.add(visor);
    const eye = boxMesh(0.24, 0.035, 0.04, new THREE.MeshBasicMaterial({ color: 0xff4a4a, fog: false }), 0, 1.74, 0.3); eye.visible = false; a.add(eye); a.userData.eye = eye;
    const halberd = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), armorM); halberd.position.set(0.52, 1.25, 0); a.add(halberd);
    G.add(a);
  });
  // 镜子原本立在走廊正中，改成贴骑士长廊右侧墙面
  const mirror = new THREE.Group(); mirror.position.set(halfW - 0.12, 1.7, -12.4); mirror.rotation.y = -Math.PI / 2;
  mirror.add(boxMesh(1.3, 2.1, 0.1, frameGM, 0, 0, 0));
  mirror.add(boxMesh(1.05, 1.85, 0.04, new THREE.MeshStandardMaterial({ color: 0x8fa8c8, metalness: 0.9, roughness: 0.1, emissive: 0x223355, emissiveIntensity: 0.5, fog: false }), 0, 0, 0.06));
  G.add(mirror);
  // 房间 3 幽灵餐厅：长桌 + 椅子 + 骷髅 + 烛台
  const tableM = new THREE.MeshStandardMaterial({ color: 0x4a3040, roughness: 0.85, fog: false });
  const table = boxMesh(1.6, 0.12, 4.6, tableM, 0, 0.95, -20.2); G.add(table);
  for(const lx of [-0.65, 0.65]) for(const lz of [-22, -18.4]) G.add(boxMesh(0.14, 0.9, 0.14, tableM, lx, 0.45, lz));
  const boneM = new THREE.MeshStandardMaterial({ color: 0xeae4d0, roughness: 0.7, fog: false });
  for(let i = 0; i < 4; i++){
    const s = new THREE.Group(); const side = i % 2 ? 1 : -1; s.position.set(side * 1.35, 0, -18.4 - i * 1.15); s.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), boneM); skull.position.y = 1.28; s.add(skull);
    s.add(boxMesh(0.12, 0.5, 0.12, boneM, 0, 0.9, 0));
    G.add(s);
  }
  for(let i = 0; i < 5; i++){
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.24, 6), new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffd98a, emissiveIntensity: 1.6, fog: false }));
    c.position.set(-0.3 + (i % 3) * 0.3, 1.16, -18.4 - i * 0.9); G.add(c);
  }
  // 房间 4 旧卧室：床 + 衣柜
  // 床靠左墙，给走廊留出通行空间（镜头穿房时不再撞床）
  const bed = new THREE.Group(); bed.position.set(-1.02, 0, -29.4);
  bed.add(boxMesh(1.7, 0.45, 3.4, stdMat(0x4a3555, { fog: false }), 0, 0.35, 0));
  bed.add(boxMesh(1.6, 0.22, 3.2, new THREE.MeshStandardMaterial({ color: 0xd8d0e8, roughness: 0.9, fog: false }), 0, 0.66, 0));
  bed.add(boxMesh(1.6, 0.12, 1.4, new THREE.MeshStandardMaterial({ color: 0x7a3a55, roughness: 0.9, fog: false }), 0, 0.8, 0.9));
  bed.add(boxMesh(1.8, 1.3, 0.16, stdMat(0x3a2a4a, { fog: false }), 0, 1.0, -1.75));
  G.add(bed);
  const ward = new THREE.Group(); ward.position.set(1.35, 0, -31.8);
  ward.add(boxMesh(0.7, 2.4, 1.4, stdMat(0x3d2c4c, { fog: false }), 0, 1.2, 0));
  const wardDoor = boxMesh(0.06, 2.1, 0.62, stdMat(0x5a4266, { fog: false }), -0.36, 1.22, 0.34); ward.add(wardDoor);
  G.add(ward);
  // 房间 5 棺木厅：棺材 + 蜡烛圈
  const coffin = new THREE.Group(); coffin.position.set(0, 0.1, -40.6); G.add(coffin);
  const coffM = new THREE.MeshStandardMaterial({ color: 0x2c1c3a, roughness: 0.6, fog: false });
  const cbox = boxMesh(1.3, 0.7, 2.6, coffM, 0, 0.42, 0); coffin.add(cbox);
  const lid = boxMesh(1.36, 0.14, 2.7, new THREE.MeshStandardMaterial({ color: 0x3f2a55, roughness: 0.6, fog: false }), 0, 0.86, 0); coffin.add(lid);
  const cross = boxMesh(0.14, 0.04, 0.7, frameGM, 0, 0.95, 0); lid.add(cross); const cross2 = boxMesh(0.5, 0.04, 0.14, frameGM, 0, 0.95, -0.12); lid.add(cross2);
  const candles = [];
  for(let i = 0; i < 10; i++){ const a = i / 10 * Math.PI * 2; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.36 + (i % 3) * 0.1, 6), new THREE.MeshStandardMaterial({ color: 0xfff5e0, emissive: 0xffd98a, emissiveIntensity: 1.8, fog: false })); c.position.set(Math.cos(a) * 1.9, 0.3, -40.6 + Math.sin(a) * 2.6); G.add(c); candles.push(c); }
  // 灯（每间一盏，颜色不同）
  const roomLights = [];
  rooms.forEach(function(r, i){
    const cols = [0x9f8bff, 0x7fd8ff, 0xffb060, 0xff8ab0, 0x8fffd0];
    const l = new THREE.PointLight(cols[i], 16, 16, 2); l.position.set(0, 2.9, (r.z0 + r.z1) / 2); G.add(l); roomLights.push(l);
  });
  // 手电筒灯（跟随相机）
  const lamp = new THREE.PointLight(0xfff0c8, 26, 16, 2); G.add(lamp);
  // 灰尘粒子
  const dustGeo = new THREE.BufferGeometry(); const dn = 120; const dpos = new Float32Array(dn * 3);
  const dr = mulberry32(44); for(let i = 0; i < dn; i++){ dpos[i * 3] = (dr() - 0.5) * 3.2; dpos[i * 3 + 1] = 0.3 + dr() * 3; dpos[i * 3 + 2] = zA - dr() * len; }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xc8c0ff, size: 0.05, transparent: true, opacity: 0.6, depthWrite: false, fog: false })); G.add(dust);

  // 幽灵模板
  const ghosts = [];
  function spawnGhost(x, y, z, hp, boss){
    const grp = new THREE.Group();
    const h = boss ? 1.6 : 1.0;
    const bodyM = new THREE.MeshStandardMaterial({ color: boss ? 0xd8c8ff : 0xeaf4ff, emissive: boss ? 0x8f6bff : 0x9fd8ff, emissiveIntensity: 0.85, transparent: true, opacity: 0.86, roughness: 0.4, fog: false });
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.46 * h, 18, 14), bodyM); b.scale.set(1, 1.15, 1); b.position.y = 0.75 * h; grp.add(b);
    const tail = [];
    for(let i = 0; i < 3; i++){ const tl = new THREE.Mesh(new THREE.ConeGeometry((0.32 - i * 0.08) * h, 0.55 * h, 10, 1, true), bodyM); tl.position.y = (0.14 - i * 0.16) * h; grp.add(tl); tail.push(tl); }
    for(const sx of [-0.16, 0.16]){
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075 * h, 10, 8), new THREE.MeshBasicMaterial({ color: 0x140f24, fog: false })); eye.position.set(sx * h, 0.84 * h, 0.4 * h); grp.add(eye);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.035 * h, 6, 5), new THREE.MeshBasicMaterial({ color: boss ? 0xff5a5a : 0xffe066, fog: false })); glow.position.set(sx * h, 0.85 * h, 0.47 * h); grp.add(glow);
    }
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.09 * h, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1030, fog: false })); mouth.scale.set(1, 1.3, 0.5); mouth.position.set(0, 0.62 * h, 0.42 * h); grp.add(mouth);
    if(boss){ for(const sx of [-0.34, 0.34]){ const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 6), new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffb020, emissiveIntensity: 0.8, fog: false })); horn.position.set(sx, 1.35, 0); grp.add(horn); } }
    const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: boss ? 0xb08cff : 0x9fe0ff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); glowS.scale.setScalar(boss ? 4.2 : 2.6); glowS.position.y = 0.8 * h; grp.add(glowS);
    grp.position.set(x, y, z); G.add(grp);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.85 * h, 8, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false })); hit.position.y = 0.8 * h; grp.add(hit);
    const gh = { grp: grp, hit: hit, bodyM: bodyM, tail: tail, hp: hp, maxHp: hp, boss: !!boss, alive: true, t: 0, ph: Math.random() * 6, baseY: y, h: h, x: x };
    hit.userData.ghost = gh; ghosts.push(gh);
    return gh;
  }
  structures.ghostInterior = {
    group: G, rooms: rooms, zA: zA, zB: zB, ghosts: ghosts, spawnGhost: spawnGhost,
    roomLights: roomLights, lamp: lamp, dust: dust, chan: chan, exitGlow: exitGlow,
    armorEyes: [], coffin: coffin, lids: [lid], candles: candles, mirror: mirror
  };
  // 收集盔甲眼睛
  G.traverse(function(o){ if(o.userData && o.userData.eye) structures.ghostInterior.armorEyes.push(o.userData.eye); });
}

/* ----- 地标夜间光柱（weenie 视觉磁铁：钟楼 / 摩天轮 / 过山车 / 湖 / 鬼屋） ----- */
function buildStarBeacons(){
  const cvs = document.createElement('canvas'); cvs.width = 8; cvs.height = 128;
  const cx = cvs.getContext('2d');
  const gr = cx.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0.92)');
  gr.addColorStop(0.22, 'rgba(255,255,255,0.46)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 8, 128);
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const defs = [
    { x: 0, z: -16, y: 22.4, h: 38, color: 0xffd98a, r0: 0.55, r1: 2.8, base: 0.28, tilt: 0.06, ph: 0.0 },
    { x: -13.4, z: -9.2, y: 16.2, h: 30, color: 0xff9ab5, r0: 0.45, r1: 2.3, base: 0.24, tilt: -0.07, ph: 1.3 },
    { x: -36.0, z: -11.0, y: 0.8, h: 36, color: 0x9fe8ff, r0: 0.7, r1: 2.9, base: 0.24, tilt: 0.10, ph: 2.1 },
    { x: 28.0, z: 6.0, y: 0.5, h: 26, color: 0xb8ffcf, r0: 0.55, r1: 2.4, base: 0.16, tilt: -0.04, ph: 3.4 },
    { x: 15.5, z: -8.5, y: 0.8, h: 25, color: 0xc3b0ff, r0: 0.45, r1: 2.0, base: 0.18, tilt: 0.05, ph: 4.2 }
  ];
  const beacons = [];
  for(const d of defs){
    const geo = new THREE.CylinderGeometry(d.r1, d.r0, d.h, 20, 1, true);
    const mat = new THREE.MeshBasicMaterial({ map: tex, color: d.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(d.x, d.y + d.h / 2, d.z);
    m.rotation.z = d.tilt;
    m.renderOrder = 1;
    scene.add(m);
    beacons.push({ mesh: m, mat: mat, base: d.base, tilt: d.tilt, ph: d.ph });
  }
  structures.beacons = beacons;
}

/* ----- V2 总装 ----- */
function buildV2World(){
  applyV2GroundTextures();
  buildV2Fence();
  buildV2Forest();
  buildClockTower();
  buildCoaster();
  buildMonorail();
  buildLake();
  buildTheater();
  buildSweetCart();
  buildGhostInterior();
  buildStarBeacons();
}
