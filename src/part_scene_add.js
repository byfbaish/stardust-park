/* ----- 云（白天最显眼，夜里变暗云） ----- */
function buildClouds(){
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, transparent: true, opacity: 0.92, emissive: 0xffffff, emissiveIntensity: 0.12 });
  structures.cloudMat = cloudMat; structures.clouds = [];
  const r = mulberry32(555);
  for(let i = 0; i < 10; i++){
    const grp = new THREE.Group();
    const n = 4 + Math.floor(r() * 3);
    for(let k = 0; k < n; k++){
      const s = 1.5 + r() * 2.1;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 9), cloudMat);
      puff.position.set((k - (n - 1) / 2) * s * 1.02, (r() - 0.5) * 0.7, (r() - 0.5) * 1.4);
      puff.scale.y = 0.6; grp.add(puff);
    }
    grp.scale.setScalar(0.9 + r() * 0.9);
    grp.position.set(-58 + r() * 116, 14 + r() * 7, -34 + r() * 16);
    scene.add(grp);
    structures.clouds.push({ grp: grp, speed: 0.35 + r() * 0.55 });
  }
}

/* ----- 植被：树、灌木、花坛、长椅 ----- */
function makeTree(r, leafMat, withLights){
  const t = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 2.4, 8), stdMat(0x5a3d2a, { roughness: 1 }));
  trunk.position.y = 1.2; t.add(trunk);
  const blobs = [[0, 3.6, 0, 1.9], [1.05, 3.1, 0.3, 1.25], [-0.95, 3.15, -0.2, 1.3], [0.1, 4.5, -0.2, 1.2]];
  for(const b of blobs){
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(b[3], 1), leafMat);
    m.position.set(b[0], b[1], b[2]); m.scale.set(1, 0.92, 1); m.rotation.y = r() * 3; t.add(m);
  }
  if(withLights){
    for(let i = 0; i < 7; i++){
      const a = r() * Math.PI * 2, rad = 1.1 + r() * 1.1, y = 3.0 + r() * 1.6;
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), emiMat(BULB_COLORS[i % 4], 2.0));
      s.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad); t.add(s);
    }
  }
  return t;
}
function makeBenchAt(x, z, rotY){
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
  const wood = stdMat(0x8a5a3c, { roughness: 0.85, emissive: 0x3a2010, emissiveIntensity: 0.2 });
  const metal = stdMat(0x2a2c44, { metalness: 0.4, roughness: 0.5 });
  for(let i = 0; i < 3; i++) g.add(boxMesh(1.8, 0.07, 0.15, wood, 0, 0.52, -0.18 + i * 0.18));
  for(let i = 0; i < 2; i++) g.add(boxMesh(1.8, 0.14, 0.06, wood, 0, 0.86 + i * 0.2, -0.3));
  for(const sx of [-0.78, 0.78]){
    g.add(boxMesh(0.08, 0.52, 0.5, metal, sx, 0.26, 0));
    g.add(boxMesh(0.08, 0.62, 0.06, metal, sx, 0.84, -0.3));
  }
  scene.add(g);
}
function makeFlowerBed(cx, cz, rad, seed){
  const r = mulberry32(seed);
  const g = new THREE.Group(); g.position.set(cx, 0, cz);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(rad, 28), stdMat(0x2a2233, { roughness: 1 })); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.035; g.add(soil);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.08, 6, 36), stdMat(0x6a5875, { roughness: 0.9 })); edge.rotation.x = Math.PI / 2; edge.position.y = 0.07; g.add(edge);
  const stemMat = stdMat(0x2f7a4a, { emissive: 0x123a22, emissiveIntensity: 0.3 });
  for(let i = 0; i < 14; i++){
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad * 0.78;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.26 + r() * 0.24;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, h, 5), stemMat); stem.position.set(x, h / 2 + 0.04, z); g.add(stem);
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.1 + r() * 0.04, 8, 6), emiMat(BULB_COLORS[i % 4], 1.6)); petal.position.set(x, h + 0.08, z); petal.scale.y = 0.8; g.add(petal);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), emiMat(0xfff3c4, 2.2)); core.position.set(x, h + 0.12, z); g.add(core);
  }
  scene.add(g);
}
function buildNature(){
  const r = mulberry32(808);
  const leafMats = [
    stdMat(0x1f6b4a, { roughness: 0.95, emissive: 0x0d3524, emissiveIntensity: 0.3, flatShading: true }),
    stdMat(0x2a7a55, { roughness: 0.95, emissive: 0x0f3d2a, emissiveIntensity: 0.3, flatShading: true }),
    stdMat(0x1c5a63, { roughness: 0.95, emissive: 0x0b2f36, emissiveIntensity: 0.3, flatShading: true }),
    stdMat(0xd97a9c, { roughness: 0.9, emissive: 0x7a2f4a, emissiveIntensity: 0.32, flatShading: true }),
    stdMat(0xc98a3a, { roughness: 0.95, emissive: 0x6a4312, emissiveIntensity: 0.28, flatShading: true })
  ];
  const treeSpots = [
    [-25, 7.0, 1.15], [-24, -1.6, 1.25], [-21, -7, 1.1], [2, -23, 1.3], [-5.5, -21.5, 1.15],
    [8, -20, 1.25], [17, -16, 1.05], [25.5, -9.5, 1.2], [24, 17.2, 1.1], [18.8, 21.5, 1.0],
    [-27.5, 11.0, 1.0], [-10.2, 15.2, 0.95], [16.4, 18.6, 0.95], [-29, 2, 1.1], [15, -21, 1.0],
    [-33, 22, 1.15], [30, 22, 1.1]
  ];
  treeSpots.forEach(function(s, i){
    const tree = makeTree(r, leafMats[i % leafMats.length], i % 2 === 0);
    tree.position.set(s[0], 0, s[1]);
    tree.scale.setScalar(s[2]);
    tree.rotation.y = r() * Math.PI * 2;
    scene.add(tree);
  });
  // 灌木
  const bushMats = [stdMat(0x1d5a44, { roughness: 1, emissive: 0x0a2a1e, emissiveIntensity: 0.25 }), stdMat(0x2a6a50, { roughness: 1, emissive: 0x0c3022, emissiveIntensity: 0.25 })];
  const bushSpots = [
    [-15.8, 19.6], [-22.8, 8.4], [-12.6, 5.4], [-5.2, -10.2], [-3.0, -10.6], [25.0, -3.0],
    [16.4, 14.6], [-4.8, 15.0], [11.2, 15.8], [-22.4, 16.4], [24.6, 15.2],
    [-19.6, -2.6], [36.5, 14.5]
  ];
  bushSpots.forEach(function(s, i){
    const grp = new THREE.Group();
    const n = 2 + (i % 2);
    for(let k = 0; k < n; k++){
      const rad = 0.55 + r() * 0.45;
      const b = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), bushMats[(i + k) % 2]);
      b.position.set((k - (n - 1) / 2) * 0.8, rad * 0.72, (r() - 0.5) * 0.5);
      b.scale.y = 0.82; grp.add(b);
    }
    const sc = 0.85 + r() * 0.5;
    grp.scale.setScalar(sc);
    grp.position.set(s[0], 0, s[1]);
    scene.add(grp);
  });
  // 花坛
  makeFlowerBed(-4.8, -12.8, 1.1, 11);
  makeFlowerBed(4.8, -12.8, 1.1, 22);
  makeFlowerBed(-15.6, -0.8, 1.1, 33);
  makeFlowerBed(15.4, 10.8, 1.1, 44);
  makeFlowerBed(5.4, 15.5, 1.1, 55);
  makeFlowerBed(18.8, 19.4, 1.1, 66);
  // 长椅：广场环路四向对望 + 湖畔 + 西南外环
  makeBenchAt(-6.53, 10.35, 2.478);
  makeBenchAt(6.53, 10.35, -2.478);
  makeBenchAt(-6.53, -6.35, 0.663);
  makeBenchAt(6.53, -6.35, -0.663);
  makeBenchAt(16.4, 9.2, 1.84);
  makeBenchAt(-12.8, 18.6, 0.3);
}

/* ----- 动物：兔子、猫、池里的鸭子、白天的蝴蝶 ----- */
function buildFauna(){
  const fa = { rabbits: [], cats: [], ducks: [], butterflies: [] };
  structures.fauna = fa;
  const furWhite = stdMat(0xf4efe6, { roughness: 0.95 });
  const furBrown = stdMat(0xb98b62, { roughness: 0.95 });
  const furDark = stdMat(0x2a2024, { roughness: 0.8 });
  function makeRabbit(mat){
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mat); body.scale.set(1.25, 0.95, 0.95); body.position.y = 0.26; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), mat); head.position.set(0.27, 0.44, 0); g.add(head);
    for(const sz of [1, -1]){
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.24, 3, 8), mat); ear.position.set(0.24, 0.68, sz * 0.075); ear.rotation.z = 0.18; ear.rotation.x = sz * 0.12; g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), furDark); eye.position.set(0.40, 0.48, sz * 0.075); g.add(eye);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), stdMat(0xe89aa0)); nose.position.set(0.425, 0.42, 0); g.add(nose);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), furWhite); tail.position.set(-0.3, 0.3, 0); g.add(tail);
    return g;
  }
  const r1 = makeRabbit(furWhite); scene.add(r1); fa.rabbits.push({ grp: r1, cx: 18.2, cz: 12.0, rx: 1.4, rz: 0.9, sp: 0.32, ph: 0.4 });
  const r2 = makeRabbit(furBrown); scene.add(r2); fa.rabbits.push({ grp: r2, cx: 17.0, cz: 16.2, rx: 1.2, rz: 0.8, sp: 0.27, ph: 2.6 });

  function makeCat(){
    const g = new THREE.Group();
    const orange = stdMat(0xe39a55, { roughness: 0.9, emissive: 0x6a3a10, emissiveIntensity: 0.15 });
    const cream = stdMat(0xf5e2c8, { roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.36, 4, 10), orange); body.rotation.z = Math.PI / 2; body.position.y = 0.3; g.add(body);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), cream); chest.position.set(0.22, 0.3, 0); g.add(chest);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 10), orange); head.position.set(0.38, 0.46, 0); g.add(head);
    for(const sz of [1, -1]){
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.14, 4), orange); ear.position.set(0.36, 0.60, sz * 0.085); g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), furDark); eye.position.set(0.5, 0.48, sz * 0.07); g.add(eye);
    }
    for(const lx of [0.16, -0.16]) for(const lz of [0.075, -0.075]){
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.24, 6), orange); leg.position.set(lx, 0.12, lz); g.add(leg);
    }
    const tails = [];
    for(let i = 0; i < 3; i++){ const t = new THREE.Mesh(new THREE.SphereGeometry(0.06 - i * 0.008, 8, 6), orange); t.position.set(-0.3 - i * 0.08, 0.42 + i * 0.07, 0); g.add(t); tails.push(t); }
    g.userData.tails = tails;
    return g;
  }
  const cat = makeCat(); scene.add(cat); fa.cats.push({ grp: cat, cx: 20.5, cz: 15.0, rx: 2.4, rz: 1.5, sp: 0.26, ph: 1.2 });

  function makeDuck(){
    const g = new THREE.Group();
    const white = stdMat(0xfaf7ef, { roughness: 0.85, emissive: 0xfff2d8, emissiveIntensity: 0.14 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), white); body.scale.set(1.45, 0.8, 0.95); body.position.y = 0.08; g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.18, 8), white); neck.position.set(0.16, 0.2, 0); neck.rotation.z = -0.25; g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), white); head.position.set(0.21, 0.32, 0); g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 8), stdMat(0xffa53a, { emissive: 0xcc7a1a, emissiveIntensity: 0.3 })); beak.rotation.z = -Math.PI / 2; beak.position.set(0.32, 0.31, 0); g.add(beak);
    for(const sz of [1, -1]){ const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), furDark); eye.position.set(0.27, 0.35, sz * 0.06); g.add(eye); }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), white); tail.rotation.z = Math.PI / 2 + 0.6; tail.position.set(-0.26, 0.13, 0); g.add(tail);
    return g;
  }
  [{ r: 2.55, sp: 0.35, ph: 0 }, { r: 3.05, sp: -0.28, ph: 2.1 }, { r: 2.8, sp: 0.24, ph: 4.2 }].forEach(function(d){
    const g = makeDuck(); scene.add(g);
    fa.ducks.push({ grp: g, cx: POS.pool.x, cz: POS.pool.z, rx: d.r, ry: d.r * 0.88, sp: d.sp, ph: d.ph });
  });

  const bfCols = [0xffd98a, 0xff9ab5, 0x9fe8ff, 0xc3b0ff, 0xb8ffcf, 0xffb38a];
  const bfSpots = [[-4.8, -12.8], [4.8, -12.8], [-15.6, -0.8], [15.4, 10.8], [5.4, 15.5], [18.8, 19.4]];
  bfSpots.forEach(function(s, i){
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: bfCols[i % bfCols.length], side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const wl = new THREE.Group(), wr = new THREE.Group();
    const geo = new THREE.PlaneGeometry(0.16, 0.12);
    const ml = new THREE.Mesh(geo, mat); ml.rotation.x = -Math.PI / 2; ml.position.x = 0.085; wl.add(ml);
    const mr = new THREE.Mesh(geo, mat); mr.rotation.x = -Math.PI / 2; mr.position.x = -0.085; wr.add(mr);
    g.add(wl, wr);
    const bodyM = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 5), stdMat(0x2a2030)); bodyM.rotation.x = Math.PI / 2; g.add(bodyM);
    scene.add(g);
    fa.butterflies.push({ grp: g, wl: wl, wr: wr, cx: s[0], cz: s[1], r: 0.7 + (i % 3) * 0.25, sp: 0.9 + (i % 4) * 0.25, ph: i * 1.3 });
  });
}
