/* ============================================================
   5. 可插拔的形象系统（Muse 与 游客 共用同一套注册表）
   —— 形象定义：{ id, label, name, height?, floating?, seatY?, build(ctx) }
      build(ctx) 返回 { group, update(t, dt, info), setMood(hex), dispose?() }
      约定：group 原点在脚底（y=0），面朝 +X 为前进方向。
      update 的 info = { state:'idle'|'walk'|'ride', phase, speed, moodColor }
============================================================ */
const AvatarRegistry = {};
function registerAvatar(def){
  if(!def || !def.id || typeof def.build !== 'function') throw new Error('avatar 需要 { id, label, name, build(ctx) }');
  AvatarRegistry[def.id] = def;
  return def;
}
function makeImageAvatarDef(cfg, slot){
  const id = cfg.id || 'custom-image';
  const defName = cfg.name || (slot === 'visitor' ? '游客' : 'Muse');
  const label = cfg.label || '自定义图片形象';
  const scale = Number(cfg.scale) || 1.9;
  return {
    id: id, label: label, name: defName, serializable: true, height: scale,
    build: function(){
      const T = THREE;
      const group = new T.Group();
      const mat = new T.SpriteMaterial({ map: null, color: 0xffffff, transparent: true, depthWrite: false });
      const spr = new T.Sprite(mat);
      spr.scale.set(scale, scale, 1);
      spr.position.y = scale / 2 + 0.06;
      group.add(spr);
      const ringMat = new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.65, side: T.DoubleSide });
      const ring = new T.Mesh(new T.RingGeometry(0.5, 0.6, 32), ringMat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; group.add(ring);
      const glowMat = new T.SpriteMaterial({ map: glowTex, color: 0x9fe8ff, transparent: true, opacity: 0.4, depthWrite: false, blending: T.AdditiveBlending });
      const glow = new T.Sprite(glowMat); glow.scale.setScalar(Math.max(2.2, scale * 1.4)); glow.position.y = 0.35; group.add(glow);
      let loaded = false;
      if(cfg.image){
        const loader = new T.TextureLoader();
        loader.load(cfg.image, function(tx){
          tx.colorSpace = T.SRGBColorSpace;
          mat.map = tx; mat.needsUpdate = true; loaded = true;
        }, undefined, function(){ /* 加载失败保留占位光环 */ });
      }
      return {
        group: group, height: scale,
        update: function(t, dt, info){
          const st = info && info.state;
          spr.position.y = scale / 2 + 0.06 + (st === 'walk' ? Math.abs(Math.sin(info.phase)) * 0.06 : Math.sin(t * 2.2) * 0.05);
          if(!loaded){ ring.rotation.z = t * 1.6; mat.opacity = 0; } else { mat.opacity = 1; }
          glow.material.opacity = 0.32 + 0.12 * Math.sin(t * 2.6);
        },
        setMood: function(hex){ glowMat.color.set(hex); ringMat.color.set(hex); }
      };
    }
  };
}
function makeAvatarDefFromConfig(cfg, slot){
  if(typeof cfg === 'string'){
    if(AvatarRegistry[cfg]) return AvatarRegistry[cfg];
    throw new Error('未注册的形象: ' + cfg);
  }
  if(cfg && typeof cfg.build === 'function'){
    return { id: cfg.id || ('custom-' + Date.now()), label: cfg.label || cfg.id || '自定义 3D 形象',
      name: cfg.name || (slot === 'visitor' ? '游客' : 'Muse'), build: cfg.build,
      height: cfg.height || 2.0, floating: !!cfg.floating, seatY: cfg.seatY, ephemeral: true };
  }
  if(cfg && (cfg.type === 'image' || cfg.image)) return makeImageAvatarDef(cfg, slot);
  throw new Error('无法识别的形象配置');
}

/* ---------- 默认形象：Jolly（对照 Meta Muse 官方默认形象做的 3D 毛绒角色） ----------
   特征：奶油色毛绒兜帽身体、浅色圆脸、黑色小圆眼（带高光）、上扬小嘴、腮红、
   蓝色 M 肚皮涂鸦、短手短脚，会走路、眨眼、坐下骑木马。 */
registerAvatar({
  id: 'jolly', label: 'Jolly（官方默认形象）', name: 'Muse', height: 2.1, seatY: 1.42,
  build: function(){
    const T = THREE;
    const g = new T.Group();            // 根（原点在脚底，面朝 +X）
    const mdl = new T.Group();          // 模型组（内部按面朝 +Z 建模，再转 90° 到 +X）
    mdl.rotation.y = Math.PI / 2;
    g.add(mdl);
    const rig = new T.Group();          // 呼吸/起伏用
    mdl.add(rig);

    const cream = new T.MeshStandardMaterial({ color: 0xf1e3c8, roughness: 1.0, metalness: 0, emissive: 0xffdfb0, emissiveIntensity: 0.08 });
    const creamDark = new T.MeshStandardMaterial({ color: 0xe3d1b1, roughness: 1.0, metalness: 0, emissive: 0xffd6a4, emissiveIntensity: 0.05 });
    const faceMat = new T.MeshStandardMaterial({ color: 0xfcefda, roughness: 0.78, metalness: 0, emissive: 0xffe7c6, emissiveIntensity: 0.12 });
    const dark = new T.MeshBasicMaterial({ color: 0x1b1517 });
    const white = new T.MeshBasicMaterial({ color: 0xffffff });
    const pink = new T.MeshStandardMaterial({ color: 0xf2a99f, roughness: 0.8, transparent: true, opacity: 0.85, emissive: 0xee8b82, emissiveIntensity: 0.18 });

    // 腿（带脚掌），髋部为枢轴
    const legs = [];
    for(const sx of [1, -1]){
      const pv = new T.Group(); pv.position.set(sx * 0.25, 0.5, 0); rig.add(pv);
      const leg = new T.Mesh(new T.CylinderGeometry(0.19, 0.2, 0.4, 14), creamDark); leg.position.y = -0.26; pv.add(leg);
      const foot = new T.Mesh(new T.SphereGeometry(0.21, 14, 10), cream); foot.scale.set(1.1, 0.55, 1.25); foot.position.set(0, -0.46, 0.06); pv.add(foot);
      legs.push(pv);
    }
    // 身体（大胶囊）+ 兜帽头
    const body = new T.Mesh(new T.CapsuleGeometry(0.55, 0.5, 10, 24), cream); body.scale.set(1, 1, 0.86); body.position.y = 1.12; rig.add(body);
    const hood = new T.Mesh(new T.SphereGeometry(0.58, 24, 18), cream); hood.scale.set(1.0, 0.92, 0.86); hood.position.set(0, 1.58, 0); rig.add(hood);
    // 浅色脸盘 + 兜帽边
    const face = new T.Mesh(new T.SphereGeometry(0.44, 24, 18), faceMat); face.scale.set(1.0, 1.04, 0.35); face.position.set(0, 1.52, 0.40); rig.add(face);
    const rim = new T.Mesh(new T.TorusGeometry(0.425, 0.055, 10, 32), cream); rim.scale.set(1.02, 1.06, 1); rim.position.set(0, 1.52, 0.47); rig.add(rim);
    // 眼睛、高光、腮红、微笑
    const eyes = [];
    for(const sx of [1, -1]){
      const e = new T.Mesh(new T.SphereGeometry(0.078, 16, 12), dark); e.position.set(sx * 0.17, 1.56, 0.535); rig.add(e); eyes.push(e);
      const hl = new T.Mesh(new T.SphereGeometry(0.024, 8, 8), white); hl.position.set(sx * 0.17 + 0.028, 1.592, 0.6); rig.add(hl);
      const ch = new T.Mesh(new T.SphereGeometry(0.085, 12, 10), pink); ch.scale.set(1, 0.72, 0.22); ch.position.set(sx * 0.31, 1.42, 0.556); rig.add(ch);
    }
    const smile = new T.Mesh(new T.TorusGeometry(0.075, 0.018, 8, 20, Math.PI), dark); smile.position.set(0, 1.455, 0.552); smile.rotation.z = Math.PI; rig.add(smile);
    // 蓝色 M 肚皮涂鸦
    const bc = document.createElement('canvas'); bc.width = bc.height = 128;
    const bg = bc.getContext('2d');
    bg.strokeStyle = '#3f6cf0'; bg.lineWidth = 16; bg.lineCap = 'round'; bg.lineJoin = 'round';
    bg.beginPath(); bg.moveTo(34, 86); bg.lineTo(44, 50); bg.lineTo(64, 76); bg.lineTo(84, 50); bg.lineTo(94, 86); bg.stroke();
    const btex = new T.CanvasTexture(bc); btex.colorSpace = T.SRGBColorSpace;
    const mark = new T.Mesh(new T.PlaneGeometry(0.46, 0.46), new T.MeshBasicMaterial({ map: btex, transparent: true }));
    mark.position.set(0, 0.98, 0.485); rig.add(mark);
    // 短手
    const arms = [];
    for(const sx of [1, -1]){
      const pv = new T.Group(); pv.position.set(sx * 0.56, 1.36, 0); rig.add(pv);
      const arm = new T.Mesh(new T.CapsuleGeometry(0.15, 0.22, 6, 12), cream); arm.position.set(sx * 0.05, -0.22, 0); arm.rotation.z = sx * 0.28; pv.add(arm);
      arms.push(pv);
    }
    const glowMat = new T.SpriteMaterial({ map: glowTex, color: 0xffe2b0, transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending });
    const glow = new T.Sprite(glowMat); glow.scale.setScalar(2.7); glow.position.set(0, 1.2, -0.15); g.add(glow);

    let blink = 0, nextBlink = 1.6 + Math.random() * 2;
    return {
      group: g, height: 2.1,
      update: function(t, dt, info){
        const st = (info && info.state) || 'idle'; const ph = (info && info.phase) || 0;
        let swing = 0, armS = 0, bob = 0;
        if(st === 'walk'){ swing = Math.sin(ph) * 0.62; armS = Math.sin(ph) * 0.55; bob = Math.abs(Math.sin(ph)) * 0.075; }
        else if(st === 'ride'){ armS = -0.9; }
        else { armS = Math.sin(t * 1.6) * 0.07; bob = Math.sin(t * 1.8) * 0.012; }
        if(st === 'ride'){
          legs[0].rotation.x = -1.05; legs[1].rotation.x = -1.05;
          legs[0].rotation.z = 0.2; legs[1].rotation.z = -0.2;
          arms[0].rotation.x = -0.9; arms[1].rotation.x = -0.9;
        } else {
          legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
          legs[0].rotation.z = 0; legs[1].rotation.z = 0;
          arms[0].rotation.x = armS; arms[1].rotation.x = -armS;
        }
        rig.position.y = bob;
        const br = Math.sin(t * 1.9) * 0.012;
        body.scale.set(1, 1 + br, 0.86); hood.scale.set(1, 0.92 + br, 0.86);
        rig.rotation.y = (st === 'idle') ? Math.sin(t * 0.7) * 0.06 : rig.rotation.y * Math.max(0, 1 - dt * 6);
        nextBlink -= dt;
        if(nextBlink <= 0){ blink = 0.12; nextBlink = 2.2 + Math.random() * 3; }
        if(blink > 0){ blink -= dt; const k = 0.12; eyes.forEach(function(e){ e.scale.y = k; }); }
        else eyes.forEach(function(e){ e.scale.y = 1; });
      },
      setMood: function(hex){
        glowMat.color.set(hex);
        pink.emissive.set(hex); pink.emissiveIntensity = 0.14;
      }
    };
  }
});

/* ---------- 游客默认形象：小旅人（给本地模型 agents 用的第二位游客） ---------- */
registerAvatar({
  id: 'traveler', label: '小旅人（游客默认）', name: '游客', height: 2.05, seatY: 1.25,
  build: function(){
    const T = THREE;
    const g = new T.Group();
    const mdl = new T.Group(); mdl.rotation.y = Math.PI / 2; g.add(mdl);
    const rig = new T.Group(); mdl.add(rig);
    const skin = new T.MeshStandardMaterial({ color: 0xffdfc0, roughness: 0.75, emissive: 0xffd2a8, emissiveIntensity: 0.06 });
    const coat = new T.MeshStandardMaterial({ color: 0x3fa7b8, roughness: 0.85, emissive: 0x1b5560, emissiveIntensity: 0.22 });
    const coatDark = new T.MeshStandardMaterial({ color: 0x2c7d8c, roughness: 0.9 });
    const scarf = new T.MeshStandardMaterial({ color: 0xffb347, roughness: 0.8, emissive: 0x9a5a12, emissiveIntensity: 0.25 });
    const hair = new T.MeshStandardMaterial({ color: 0x4a3328, roughness: 0.95 });
    const brown = new T.MeshStandardMaterial({ color: 0xb5713f, roughness: 0.9 });
    const shoe = new T.MeshStandardMaterial({ color: 0x3a2c33, roughness: 0.8 });
    const dark = new T.MeshBasicMaterial({ color: 0x1b1517 });
    const pink = new T.MeshStandardMaterial({ color: 0xf2a99f, roughness: 0.8, transparent: true, opacity: 0.8 });
    // 腿 + 鞋
    const legs = [];
    for(const sx of [1, -1]){
      const pv = new T.Group(); pv.position.set(sx * 0.16, 0.88, 0); rig.add(pv);
      const leg = new T.Mesh(new T.CapsuleGeometry(0.095, 0.5, 4, 10), coatDark); leg.position.y = -0.34; pv.add(leg);
      const sh = new T.Mesh(new T.SphereGeometry(0.13, 12, 8), shoe); sh.scale.set(1.0, 0.7, 1.45); sh.position.set(0, -0.8, 0.06); pv.add(sh);
      legs.push(pv);
    }
    // 身体（大衣）
    const torso = new T.Mesh(new T.CapsuleGeometry(0.28, 0.34, 8, 16), coat); torso.position.y = 1.22; rig.add(torso);
    const hem = new T.Mesh(new T.CylinderGeometry(0.3, 0.34, 0.26, 16), coatDark); hem.position.y = 0.94; rig.add(hem);
    // 围巾
    const sc = new T.Mesh(new T.TorusGeometry(0.215, 0.075, 10, 24), scarf); sc.rotation.x = Math.PI / 2; sc.position.y = 1.535; rig.add(sc);
    const scTail = new T.Mesh(new T.BoxGeometry(0.13, 0.38, 0.06), scarf); scTail.position.set(0.2, 1.36, 0.2); scTail.rotation.z = 0.25; rig.add(scTail);
    // 头 + 头发
    const head = new T.Mesh(new T.SphereGeometry(0.27, 20, 16), skin); head.position.y = 1.8; rig.add(head);
    const hairCap = new T.Mesh(new T.SphereGeometry(0.288, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hair);
    hairCap.position.y = 1.815; hairCap.rotation.x = -0.22; rig.add(hairCap);
    const fringe = new T.Mesh(new T.SphereGeometry(0.29, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.3), hair);
    fringe.position.set(0, 1.83, 0.035); fringe.scale.set(1, 0.9, 1.06); fringe.rotation.x = 0.12; rig.add(fringe);
    // 五官
    const eyes = [];
    for(const sx of [1, -1]){
      const e = new T.Mesh(new T.SphereGeometry(0.038, 10, 8), dark); e.position.set(sx * 0.1, 1.8, 0.25); rig.add(e); eyes.push(e);
      const hl = new T.Mesh(new T.SphereGeometry(0.012, 6, 6), new T.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(sx * 0.1 + 0.014, 1.815, 0.283); rig.add(hl);
      const ch = new T.Mesh(new T.SphereGeometry(0.045, 8, 8), pink); ch.scale.set(1, 0.65, 0.25); ch.position.set(sx * 0.165, 1.72, 0.225); rig.add(ch);
    }
    const smile = new T.Mesh(new T.TorusGeometry(0.045, 0.012, 6, 14, Math.PI), dark); smile.position.set(0, 1.7, 0.262); smile.rotation.z = Math.PI; rig.add(smile);
    // 背包 + 小灯笼
    const pack = new T.Mesh(new T.BoxGeometry(0.4, 0.46, 0.2), brown); pack.position.set(0, 1.24, -0.32); rig.add(pack);
    const packTop = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 0.44, 10), browner(brown)); packTop.rotation.z = Math.PI / 2; packTop.position.set(0, 1.5, -0.32); rig.add(packTop);
    for(const sx of [1, -1]){
      const strap = new T.Mesh(new T.BoxGeometry(0.05, 0.44, 0.03), brown); strap.position.set(sx * 0.15, 1.38, 0.26); strap.rotation.x = -0.2; rig.add(strap);
    }
    const lantern = new T.Mesh(new T.SphereGeometry(0.085, 12, 10), new T.MeshStandardMaterial({ color: 0xffe6a8, emissive: 0xffc060, emissiveIntensity: 1.8, roughness: 0.4 })); lantern.position.set(-0.28, 1.48, -0.36); rig.add(lantern);
    const lGlow = makeGlowSprite(0xffd98a, 1.3, 0.7); lGlow.position.copy(lantern.position); rig.add(lGlow);
    function browner(m){ return m; }
    // 手臂
    const arms = [];
    for(const sx of [1, -1]){
      const pv = new T.Group(); pv.position.set(sx * 0.31, 1.42, 0); rig.add(pv);
      const arm = new T.Mesh(new T.CapsuleGeometry(0.085, 0.3, 4, 10), coat); arm.position.y = -0.24; pv.add(arm);
      const hand = new T.Mesh(new T.SphereGeometry(0.085, 10, 8), skin); hand.position.y = -0.44; pv.add(hand);
      pv.rotation.z = sx * 0.16;
      arms.push(pv);
    }
    const glowMat = new T.SpriteMaterial({ map: glowTex, color: 0xffd98a, transparent: true, opacity: 0.26, depthWrite: false, blending: T.AdditiveBlending });
    const glow = new T.Sprite(glowMat); glow.scale.setScalar(2.5); glow.position.set(0, 1.2, -0.1); g.add(glow);

    let blink = 0, nextBlink = 1.2 + Math.random() * 2;
    return {
      group: g, height: 2.08,
      update: function(t, dt, info){
        const st = (info && info.state) || 'idle'; const ph = (info && info.phase) || 0;
        let swing = 0, armS = 0, bob = 0;
        if(st === 'walk'){ swing = Math.sin(ph) * 0.68; armS = Math.sin(ph) * 0.6; bob = Math.abs(Math.sin(ph)) * 0.07; }
        else if(st === 'ride'){ armS = -1.0; }
        else { armS = Math.sin(t * 1.5) * 0.08; bob = Math.sin(t * 1.9) * 0.01; }
        if(st === 'ride'){
          legs[0].rotation.x = -1.1; legs[1].rotation.x = -1.1;
          legs[0].rotation.z = 0.2; legs[1].rotation.z = -0.2;
          arms[0].rotation.x = -1.0; arms[1].rotation.x = -1.0;
        } else {
          legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
          legs[0].rotation.z = 0; legs[1].rotation.z = 0;
          arms[0].rotation.x = armS; arms[1].rotation.x = -armS;
          arms[0].rotation.z = 0.16; arms[1].rotation.z = -0.16;
        }
        rig.position.y = bob;
        torso.scale.set(1, 1 + Math.sin(t * 1.9) * 0.012, 1);
        rig.rotation.y = (st === 'idle') ? Math.sin(t * 0.6 + 1.3) * 0.07 : rig.rotation.y * Math.max(0, 1 - dt * 6);
        nextBlink -= dt;
        if(nextBlink <= 0){ blink = 0.11; nextBlink = 2 + Math.random() * 3; }
        if(blink > 0){ blink -= dt; eyes.forEach(function(e){ e.scale.y = 0.12; }); }
        else eyes.forEach(function(e){ e.scale.y = 1; });
        lGlow.material.opacity = 0.55 + 0.2 * Math.sin(t * 3);
      },
      setMood: function(hex){ glowMat.color.set(hex); lantern.material.emissive.set(hex); }
    };
  }
});

/* ---------- 旧占位 1：折纸鸟（悬浮，保留兼容） ---------- */
registerAvatar({
  id: 'paper-bird', label: '折纸鸟（旧占位·悬浮）', name: '纸鸟', height: 1.3, floating: true,
  build: function(ctx){
    const T = ctx.THREE;
    const g = new T.Group();
    const paper = new T.MeshStandardMaterial({ color: 0xfff6e4, emissive: 0xffd98a, emissiveIntensity: 0.3, roughness: 0.62, flatShading: true, side: T.DoubleSide });
    const paper2 = new T.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd98a, emissiveIntensity: 0.2, roughness: 0.62, flatShading: true, side: T.DoubleSide });
    const body = new T.Mesh(new T.ConeGeometry(0.27, 1.25, 4), paper); body.rotation.z = -Math.PI / 2; body.position.x = 0.08; body.rotation.x = Math.PI / 4; g.add(body);
    const head = new T.Mesh(new T.ConeGeometry(0.13, 0.5, 4), paper); head.rotation.z = -Math.PI / 2; head.rotation.x = Math.PI / 4; head.position.set(0.8, 0.05, 0); g.add(head);
    const beak = new T.Mesh(new T.ConeGeometry(0.07, 0.3, 4), stdMat(0xffb35a, { emissive: 0xff9a3a, emissiveIntensity: 0.5 })); beak.rotation.z = -Math.PI / 2; beak.position.set(1.12, 0.04, 0); g.add(beak);
    const tail = new T.Mesh(new T.ConeGeometry(0.16, 0.6, 4), paper2); tail.rotation.z = Math.PI / 2; tail.position.set(-0.7, 0.03, 0); g.add(tail);
    const wings = [];
    for(const side of [1, -1]){
      const pivot = new T.Group(); pivot.position.set(-0.02, 0.1, side * 0.12);
      const geo = new T.BufferGeometry();
      const z = side;
      const verts = new Float32Array([ 0,0,0,  0.42,0, 0.06*z,  -0.55,0, 0.98*z,  -0.9,0, 0.14*z ]);
      geo.setAttribute('position', new T.BufferAttribute(verts, 3));
      geo.setIndex([0,1,2, 0,2,3]); geo.computeVertexNormals();
      pivot.add(new T.Mesh(geo, paper2)); g.add(pivot); wings.push({ pivot: pivot, side: side });
    }
    const eyeMat = new T.MeshBasicMaterial({ color: 0x3a2a3a });
    for(const s of [1, -1]){ const e = new T.Mesh(new T.SphereGeometry(0.035, 8, 8), eyeMat); e.position.set(0.62, 0.11, s * 0.12); g.add(e); }
    const glow = makeGlowSprite(0x9fe8ff, 1.7, 0.5); g.add(glow);
    const light = new T.PointLight(0x9fe8ff, 6, 8, 2); light.position.set(0, 0.2, 0); g.add(light);
    g.scale.setScalar(1.12);
    return {
      group: g, height: 1.05,
      update: function(t, dt, info){
        const flap = (info && info.state === 'walk') ? Math.sin(t * 16) : Math.sin(t * 2.4) * 0.3;
        for(const w of wings){ w.pivot.rotation.x = w.side * (0.28 + flap * 0.82); }
        g.rotation.z = Math.sin(t * 1.6) * 0.04;
      },
      setMood: function(hex){ glow.material.color.set(hex); light.color.set(hex); }
    };
  }
});

/* ---------- 旧占位 2：星灵（悬浮，保留兼容） ---------- */
registerAvatar({
  id: 'star-orb', label: '星灵（旧占位·悬浮）', name: '星灵', height: 1.1, floating: true,
  build: function(ctx){
    const T = ctx.THREE;
    const g = new T.Group();
    const coreMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x9fe8ff, emissiveIntensity: 1.5, roughness: 0.3 });
    const core = new T.Mesh(new T.IcosahedronGeometry(0.34, 1), coreMat); g.add(core);
    const glowMat = new T.SpriteMaterial({ map: glowTex, color: 0x9fe8ff, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending });
    const glow = new T.Sprite(glowMat); glow.scale.setScalar(2.4); g.add(glow);
    const light = new T.PointLight(0x9fe8ff, 6, 8, 2); g.add(light);
    const orbs = [];
    for(let i = 0; i < 3; i++){ const o = new T.Mesh(new T.SphereGeometry(0.09, 8, 6), emiMat(0xffd98a, 1.9)); g.add(o); orbs.push(o); }
    return {
      group: g, height: 0.9,
      update: function(t, dt, info){
        core.rotation.y = t * 1.2; core.rotation.x = t * 0.6;
        for(let i = 0; i < 3; i++){ const a = t * 2.2 + i * Math.PI * 2 / 3; orbs[i].position.set(Math.cos(a) * 0.66, 0.1 + Math.sin(t * 3 + i) * 0.22, Math.sin(a) * 0.66); }
      },
      setMood: function(hex){ glowMat.color.set(hex); light.color.set(hex); coreMat.emissive.set(hex); }
    };
  }
});

/* ============================================================
   6. 行走系统：两位角色（Muse / 游客）在同一座园子里散步、骑木马
============================================================ */
const WALK_NODES = {
  gate:     { x: 0,     z: 20.2 },
  home:     { x: 0,     z: 15.3 },
  ticket:   { x: -7.2,  z: 20.2 },
  R0:       { x: 6,     z: 2 },
  R45:      { x: 4.243, z: 6.243 },
  wish:     { x: 0,     z: 8 },
  R135:     { x: -4.243,z: 6.243 },
  R180:     { x: -6,    z: 2 },
  R225:     { x: -4.243,z: -2.243 },
  R270:     { x: 0,     z: -4 },
  R315:     { x: 4.243, z: -2.243 },
  hSW:      { x: -5.145,z: 5.087 },
  hF:       { x: -5.17, z: -1.05 },
  hT:       { x: -3.38, z: -2.96 },
  carousel: { x: -11.84,z: 9.10 },
  sweet:    { x: -16.4, z: 2.4 },
  ferris:   { x: -13.4, z: -5.6 },
  coaster:  { x: -26.4, z: -4.2 },
  theater:  { x: -9.76, z: -12.32 },
  ghost:    { x: 15.2,  z: 1.8 },
  popcorn:  { x: 16.9,  z: 4.0 },
  lake:     { x: 18.3,  z: 7.8 },
  sw1:      { x: -8.5,  z: 21.8 },
  sw2:      { x: -17.2, z: 21.4 },
  sw3:      { x: -24.8, z: 20.2 },
  mono:     { x: -24.8, z: 11.0 }
};
const WALK_EDGES = [
  // 中央广场环路（8 段短弦，围池而行）
  ['R0','R45'], ['R45','wish'], ['wish','R135'], ['R135','R180'],
  ['R180','R225'], ['R225','R270'], ['R270','R315'], ['R315','R0'],
  // 放射大道
  ['wish','home'], ['home','gate'], ['gate','ticket'],
  ['R0','ghost'], ['ghost','popcorn'], ['popcorn','lake'],
  ['R180','sweet'],
  ['R135','hSW'], ['hSW','R180'], ['hSW','carousel'],
  ['R180','hF'], ['R225','hF'], ['hF','ferris'], ['ferris','coaster'],
  ['R225','hT'], ['hT','R270'], ['hT','theater'],
  // 西南外环 → 高架列车站
  ['gate','sw1'], ['sw1','sw2'], ['sw2','sw3'], ['sw3','mono']
];
const WALK_ADJ = {};
(function(){
  for(const k in WALK_NODES) WALK_ADJ[k] = [];
  for(const e of WALK_EDGES){ WALK_ADJ[e[0]].push(e[1]); WALK_ADJ[e[1]].push(e[0]); }
})();
function nearestNode(x, z){
  let best = 'home', bd = 1e9;
  for(const k in WALK_NODES){ const n = WALK_NODES[k]; const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z); if(d < bd){ bd = d; best = k; } }
  return best;
}
function findNodePath(fromKey, toKey){
  if(fromKey === toKey) return [fromKey];
  const prev = {}; prev[fromKey] = null;
  const q = [fromKey];
  while(q.length){
    const cur = q.shift();
    if(cur === toKey) break;
    for(const nb of (WALK_ADJ[cur] || [])){
      if(!(nb in prev)){ prev[nb] = cur; q.push(nb); }
    }
  }
  if(!(toKey in prev)) return null;
  const out = []; let c = toKey;
  while(c !== null){ out.unshift(c); c = prev[c]; }
  return out;
}

const actors = {};
let museActor = null, visitorActor = null, currentActor = null;
const horseRiders = [null, null, null, null, null, null];
const _wp = new THREE.Vector3();

function refreshActorTag(actor){
  const c = actor.tagCanvas, g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const text = actor.name || (actor.slot === 'muse' ? 'Muse' : '游客');
  g.font = "700 38px 'Noto Sans SC','PingFang SC','Microsoft YaHei',sans-serif";
  const tw = Math.min(236, g.measureText(text).width);
  const w = tw + 76, h = 62, x = (c.width - w) / 2, y = (c.height - h) / 2, r = 26;
  g.fillStyle = 'rgba(10,10,32,0.82)'; g.strokeStyle = actor.tagColor; g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = actor.tagColor; g.beginPath(); g.arc(x + 30, y + h / 2, 9, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f6f2e8'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(text, x + 52, y + h / 2 + 2);
  actor.tagTex.needsUpdate = true;
}
function createActor(slot, home, tagColor){
  const root = new THREE.Group(); scene.add(root);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 22), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; root.add(shadow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.6, 32), new THREE.MeshBasicMaterial({ color: tagColor, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; root.add(ring);
  const c = document.createElement('canvas'); c.width = 320; c.height = 88;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  tag.scale.set(1.72, 0.47, 1); scene.add(tag);
  const actor = {
    slot: slot, root: root, shadow: shadow, ring: ring, tag: tag, tagCanvas: c, tagTex: tex, tagColor: tagColor,
    pos: new THREE.Vector3(home.x, 0, home.z), home: { x: home.x, z: home.z },
    path: [], pathIdx: 0, moving: false, onArrive: null, yaw: 0, phase: 0,
    state: 'idle', riding: null, plugin: null, def: null, name: '', height: 2.05, speed: 6.6, stepAcc: 0
  };
  refreshActorTag(actor);
  return actor;
}
function actorMood(slot){
  const d = state.day;
  if(slot === 'visitor'){
    if(typeof d.visitorMood !== 'number') d.visitorMood = 50;
    return d.visitorMood;
  }
  return d.mood;
}
function moodColor(slot){
  const m = actorMood(slot || (currentActor ? currentActor.slot : 'muse'));
  return m < 40 ? '#9db4ff' : (m < 70 ? '#9fe8ff' : '#ffd98a');
}
function actorDisplayName(actor){ return actor && actor.name ? actor.name : 'Muse'; }

function applyAvatar(cfg, slot){
  slot = slot || 'muse';
  const actor = actors[slot];
  if(!actor) throw new Error('未知角色位: ' + slot);
  const def = makeAvatarDefFromConfig(cfg, slot);
  if(actor.riding) dismountActor(actor);
  if(actor.plugin){
    try{ if(actor.plugin.dispose) actor.plugin.dispose(); }catch(e){}
    const oldG = actor.plugin.group;
    if(oldG && oldG.parent) oldG.parent.remove(oldG);
  }
  const plugin = def.build({ THREE: THREE });
  if(!plugin.group) plugin.group = new THREE.Group();
  plugin.group.position.set(0, 0, 0); plugin.group.rotation.set(0, 0, 0);
  actor.root.add(plugin.group);
  actor.plugin = plugin; actor.def = def;
  actor.name = def.name || (slot === 'muse' ? 'Muse' : '游客');
  actor.height = plugin.height || def.height || 2.05;
  if(plugin.setMood) plugin.setMood(moodColor(slot));
  refreshActorTag(actor);
  const key = slot === 'muse' ? 'avatar' : 'visitorAvatar';
  if(def.serializable && cfg && typeof cfg === 'object') state[key] = cfg;
  else if(typeof cfg === 'string') state[key] = cfg;
  else state[key] = null;
  save();
  bubble = null;
  if(slot === 'muse'){ refreshNameUI(); refreshAvatarSelect(); }
  else { renderAside(); }
  return { slot: slot, id: def.id, label: def.label, name: def.name };
}
function getAvatarInfo(slot){
  slot = slot || 'muse';
  const a = actors[slot];
  if(!a || !a.def) return null;
  return { id: a.def.id, label: a.def.label, name: a.def.name };
}
function refreshNameUI(){
  const n = actorDisplayName(museActor);
  const sub = $('#brandSub');
  if(sub) sub.textContent = 'Stardust Park 3D · ' + n + '的游乐园';
  const mt = $('#moodTitle'); if(mt) mt.textContent = n + '心情';
  updateDock();
  renderAside();
}
function refreshAvatarSelect(){
  const sel = $('#avatarSel'); if(!sel) return;
  const saved = state.avatar;
  let html = '';
  Object.keys(AvatarRegistry).forEach(function(id){ const d = AvatarRegistry[id]; html += '<option value="' + escapeHtml(id) + '">' + escapeHtml(d.label || id) + '</option>'; });
  if(saved && typeof saved === 'object' && saved.image && !AvatarRegistry[saved.id]) html += '<option value="__saved__">' + escapeHtml(saved.label || '我的 Muse') + '</option>';
  sel.innerHTML = html;
  const def = museActor && museActor.def;
  if(def){
    if(def.serializable && saved && saved.image && !AvatarRegistry[def.id]) sel.value = '__saved__';
    else if(AvatarRegistry[def.id]) sel.value = def.id;
  }
  sel.onchange = function(){
    const v = sel.value;
    try{
      if(v === '__saved__' && state.avatar && typeof state.avatar === 'object') applyAvatar(state.avatar, 'muse');
      else applyAvatar(v, 'muse');
      toast('形象已切换：' + actorDisplayName(museActor));
    }catch(err){ toast('切换失败：' + err.message); }
  };
}

function walkActor(actor, dest, onArrive){
  return new Promise(function(res){
    if(!actor){ res(); return; }
    const dx = dest.x - actor.pos.x, dz = dest.z - actor.pos.z;
    if(Math.hypot(dx, dz) < 0.08){ if(onArrive) onArrive(); res(); return; }
    const fromKey = nearestNode(actor.pos.x, actor.pos.z);
    const toKey = dest.node || nearestNode(dest.x, dest.z);
    const keys = findNodePath(fromKey, toKey) || [toKey];
    let pts = keys.map(function(k){ return new THREE.Vector3(WALK_NODES[k].x, 0, WALK_NODES[k].z); });
    const final = new THREE.Vector3(dest.x, 0, dest.z);
    if(pts.length && Math.hypot(pts[pts.length - 1].x - final.x, pts[pts.length - 1].z - final.z) < 0.2){
      pts[pts.length - 1].copy(final);
    } else {
      pts.push(final);
    }
    // 丢掉起点（角色已经在当前位置，不必先走回节点再折返太远——从最近节点开始即可）
    actor.path = pts; actor.pathIdx = 0; actor.moving = true; actor.state = 'walk';
    actor.onArrive = function(){ if(onArrive) onArrive(); res(); };
  });
}
function updateActor(actor, dt, t){
  if(!actor || !actor.plugin) return;
  const def = actor.def || {};
  if(actor.moving){
    let remaining = actor.speed * dt;
    let guard = 0;
    while(remaining > 0 && actor.pathIdx < actor.path.length && guard++ < 8){
      const wp = actor.path[actor.pathIdx];
      const dx = wp.x - actor.pos.x, dz = wp.z - actor.pos.z;
      const d = Math.hypot(dx, dz);
      if(d < 0.05){ actor.pathIdx++; continue; }
      const want = Math.atan2(-dz, dx);
      let dy = want - actor.yaw;
      while(dy > Math.PI) dy -= Math.PI * 2;
      while(dy < -Math.PI) dy += Math.PI * 2;
      actor.yaw += dy * Math.min(1, dt * 10);
      if(d <= remaining){ actor.pos.x = wp.x; actor.pos.z = wp.z; remaining -= d; actor.pathIdx++; }
      else { actor.pos.x += dx / d * remaining; actor.pos.z += dz / d * remaining; remaining = 0; }
    }
    actor.phase += dt * 7.4;
    if(actor.pathIdx >= actor.path.length){
      actor.moving = false; actor.state = 'idle';
      const f = actor.onArrive; actor.onArrive = null;
      if(f) f();
    }
  }
  const g = actor.plugin.group;
  if(actor.riding){
    // 骑在木马上：g 已挂在马组下，位置由 mountActor 设置
  } else {
    if(g.parent !== actor.root) actor.root.add(g);
    const floatY = def.floating ? 1.5 + Math.sin(t * 2.1 + (actor.slot === 'visitor' ? 1.5 : 0)) * 0.12 : 0;
    g.position.set(actor.pos.x, actor.pos.y + floatY, actor.pos.z);
    g.rotation.set(0, actor.yaw, 0);
  }
  actor.root.position.set(0, 0, 0);
  actor.root.visible = !actor.riding;
  actor.shadow.position.set(actor.pos.x, 0.03, actor.pos.z);
  actor.shadow.visible = !actor.riding && !def.floating;
  actor.ring.position.set(actor.pos.x, 0.045, actor.pos.z);
  const ringOn = !actor.riding && !autoRunning && isOpen() && (actor === currentActor);
  actor.ring.visible = ringOn;
  if(ringOn){ actor.ring.material.opacity = 0.32 + 0.18 * Math.sin(t * 3 + actor.phase * 0.2); }
  if(actor.plugin.update){
    actor.plugin.update(t, dt, { state: actor.riding ? 'ride' : (actor.moving ? 'walk' : 'idle'), phase: actor.phase, speed: actor.speed, moodColor: moodColor(actor.slot) });
  }
  g.getWorldPosition(_wp);
  actor.tag.position.set(_wp.x, _wp.y + actor.height + (def.floating ? -0.35 : 0.42), _wp.z);
  actor.tag.visible = !actor.riding;
  // 走路时脚下偶尔冒出一点星屑（只有 Muse 有，保持克制）
  if(actor.moving && !actor.riding && actor.slot === 'muse' && trailFx){
    actor.stepAcc += dt;
    if(actor.stepAcc > 0.3){
      actor.stepAcc = 0;
      trailFx.spawn(actor.pos.x + rnd(-0.2, 0.2), 0.1, actor.pos.z + rnd(-0.2, 0.2), rnd(-0.3, 0.3), rnd(0.5, 1.1), rnd(-0.3, 0.3), moodColor('muse'), rnd(0.5, 0.8), -0.2);
    }
  }
}
function mountActor(actor, horseIdx){
  if(!actor || !actor.plugin || actor.riding) return false;
  const horses = structures.carousel && structures.carousel.horses;
  if(!horses || !horses.length) return false;
  if(horseIdx === undefined || horseIdx === null){
    horseIdx = -1;
    for(let i = 0; i < horses.length; i++){ if(!horseRiders[i]){ horseIdx = i; break; } }
    if(horseIdx < 0) return false;
  }
  if(horseRiders[horseIdx] && horseRiders[horseIdx] !== actor) return false;
  const g = actor.plugin.group;
  if(g.parent) g.parent.remove(g);
  horses[horseIdx].add(g);
  const def = actor.def || {};
  const seatY = (typeof def.seatY === 'number') ? def.seatY : 1.08;
  g.position.set(0, seatY, 0);
  g.rotation.set(0, 0, 0);
  horseRiders[horseIdx] = actor;
  actor.riding = { horseIdx: horseIdx };
  actor.state = 'ride';
  actor.root.visible = false;
  actor.tag.visible = false;
  return true;
}
function dismountActor(actor){
  if(!actor || !actor.riding) return;
  const idx = actor.riding.horseIdx;
  const horses = structures.carousel && structures.carousel.horses;
  const g = actor.plugin && actor.plugin.group;
  if(g && g.parent && g.parent !== actor.root){
    g.parent.remove(g);
    actor.root.add(g);
    g.position.set(0, 0, 0); g.rotation.set(0, 0, 0);
  }
  if(horses && horseRiders[idx] === actor) horseRiders[idx] = null;
  actor.riding = null; actor.root.visible = true; actor.tag.visible = true; actor.state = 'idle';
  const n = WALK_NODES.carousel;
  actor.pos.set(n.x, 0, n.z); actor.yaw = Math.PI / 2; actor.path = []; actor.pathIdx = 0; actor.moving = false;
}
