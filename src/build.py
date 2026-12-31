# -*- coding: utf-8 -*-
"""V2 构建：从 v1 模板抽 s0_4 / s7 / assembly，打补丁，拼 part_actors + part_scene_add + part_scene_v2 + logic(v1改) + part_logic_v2 + init -> 单文件 HTML。"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = HERE
ROOT = os.path.abspath(os.path.join(HERE, ".."))   # 仓库根目录（src 的上一级）
DST = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "stardust-park-3d.html")

def rd(name):
    with open(os.path.join(TMP, name), encoding="utf-8") as f:
        return f.read()

def must_replace(s, old, new, label, count=1):
    if old not in s:
        raise SystemExit("PATCH MISS: " + label)
    return s.replace(old, new, count)

def must_sub(s, pattern, new, label, flags=re.S):
    out, n = re.subn(pattern, lambda m: new, s, count=1, flags=flags)
    if n != 1:
        raise SystemExit("PATCH MISS(re): " + label)
    return out

tpl = rd("stardust-park-3d.tpl.html")
three = rd("three.min.js")
actors = rd("part_actors.js")
logic = rd("part_logic.js")
scene_add = rd("part_scene_add.js")
scene_v2 = rd("part_scene_v2.js")
logic_v2 = rd("part_logic_v2.js")

NEW_COMMENT = """<!--
  星屑游乐园 3D v3.0 (V2)  —  Muse 智能体的游乐园（白天 / 黄昏 / 入夜 · 3D 版 · 扩建园区）
  ────────────────────────────────────────────────────────────────
  【V2 相比 v1 的变化】
    · 园区扩大约 3 倍：椭圆铁艺围栏、外圈树林松树草丛石头、新增 14 盏路灯、更多云；
    · 新设施：钟楼（指针跟随园内时钟）/ 星环过山车（可乘坐）/ 高架星环列车（可乘坐）/
      许愿湖（放河灯、天鹅船、锦鲤跃水、喷泉、睡莲）/ 星光剧场（三选一演出动画）/ 云朵甜品车；
    · 鬼屋重做：外观为多塔尖的鬼屋庄园（石像鬼、蝙蝠、枯树、墓碑、破窗、墓地雾），
      进入后是真正可玩的第一人称走廊关卡：5 间房 × 5 波幽灵，点击/触摸驱散，被近身会被吓到；
    · 视角：桌面鼠标左键拖动旋转、滚轮缩放；手机单指拖动旋转、双指捏合缩放 / 双指拖动旋转；
    · 步速提高，新增设施全部接入自动游园与游客（visitor）接口。
  【Muse 形象 · 可插拔】（沿用 v1）
    默认 Jolly（官方默认形象 3D 复刻）；?avatar=img&img=... / StardustPark.setAvatar / registerAvatar；
    游客（给本地模型 agents）：?visitor=img&vimg=... / StardustPark.visitor.setAvatar
  【接口】
    StardustPark.goTo(id)  id ∈ ticket | ferris | carousel | popcorn | ghost | wish | coaster | train | theater | lake | sweet
    StardustPark.autoPlay() / visitor.goTo(id) / visitor.autoPlay() / visitor.say(text, opts)
    StardustPark.setClock(600|1060|1230) / setView({az,pol,rad,tx,ty,tz}) / getDiary() / getMarkdown()
    window 'stardustpark:ready' 事件
-->
"""

# ---------------------------------------------------------------- head / HTML
head, sep, rest = tpl.partition("<!--THREE_INLINE-->")
assert sep, "no THREE_INLINE marker"

head = re.sub(r"<!--\n  星屑游乐园 3D.*?-->\n", lambda m: NEW_COMMENT, head, count=1, flags=re.S)
if "星屑游乐园 3D v3.0" not in head:
    raise SystemExit("comment patch failed")

head = must_replace(head, '<span class="sub" id="brandSub">Stardust Park 3D · 夜间游乐场</span>',
                    '<span class="sub" id="brandSub">Stardust Park 3D · 星屑游乐园</span>', "brandSub")
head = must_replace(head, '<span class="mono" id="chipClock">18:30</span>',
                    '<span class="mono" id="chipClock">10:00</span>', "chipClock")
head = must_replace(head,
    '''        <button class="time-btn" data-min="1110">黄昏</button>
        <button class="time-btn" data-min="1260">入夜</button>
        <button class="time-btn" data-min="1325">花车</button>
        <button class="time-btn" data-min="1380">闭园</button>''',
    '''        <button class="time-btn" data-min="600">白天</button>
        <button class="time-btn" data-min="1060">黄昏</button>
        <button class="time-btn" data-min="1230">入夜</button>
        <button class="time-btn" data-min="1325">花车</button>
        <button class="time-btn" data-min="1380">闭园</button>''', "time buttons")
head = must_replace(head, '<canvas id="gl" aria-label="星屑游乐园 3D 夜景"></canvas>',
                    '<canvas id="gl" aria-label="星屑游乐园 3D" style="touch-action:none"></canvas>', "canvas label")
head = must_replace(head,
    '''        <button id="btnAuto" class="btn btn-primary">✦ 让它自己逛</button>
        <button id="btnAside" class="btn">游园手账</button>''',
    '''        <button id="btnAuto" class="btn btn-primary">✦ 让它自己逛</button>
        <button id="btnVisitorAuto" class="btn">游客自己逛</button>
        <button id="btnAside" class="btn">游园手账</button>''', "dock visitor button")
head = must_replace(head, '<div class="mood-row"><span id="moodTitle">纸鸟心情</span>',
                    '<div class="mood-row"><span id="moodTitle">Muse心情</span>', "moodTitle")
head = must_replace(head, '.stage-vignette{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 120px rgba(2,4,18,.55);z-index:2}',
                    '.stage-vignette{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 110px rgba(2,4,18,.30);z-index:2}', "vignette")
head = must_replace(head, '.log-place{letter-spacing:.5px}',
                    '.log-place{letter-spacing:.5px}\n  .log-item .who{color:#ffb347;font-weight:700;letter-spacing:.5px}', "who css")
head = must_replace(head, '<div class="foot-note">手账是给 Muse 写日记的素材卡：素材归园区，文笔归它自己。</div>',
                    '<div class="foot-note">手账是给 Muse 写日记的素材卡：素材归园区，文笔归它自己。拖拽地面旋转视角（手机上双指缩放），旋转木马的马可以骑，鬼屋可以走进去玩。</div>', "foot note")
# 移动端：禁止画布默认触摸滚动/缩放，交给手势逻辑
head = must_replace(head, '#stage{position:relative;flex:1;min-width:0;overflow:hidden;background:radial-gradient(ellipse at 50% 35%,#181d52 0%,#070a1e 72%)}',
                    '#stage{position:relative;flex:1;min-width:0;overflow:hidden;touch-action:none;background:radial-gradient(ellipse at 50% 35%,#181d52 0%,#070a1e 72%)}\n  #gl{touch-action:none;-webkit-user-select:none;user-select:none}', "stage touch css")

# ---------------------------------------------------------------- split script
script_start = tpl.index("(function(){\n'use strict';")
script_end = tpl.index("\n})();\n</script>", script_start)
body = tpl[script_start:script_end]

M5 = "/* ============================================================\n   5. 可插拔的 Muse 形象系统"
M7 = "/* ============================================================\n   7. 场景搭建（3D 游乐园）"
M8 = "/* ============================================================\n   8. 气泡（DOM 投影）"
i5, i7, i8 = body.index(M5), body.index(M7), body.index(M8)
s0_4 = body[:i5]
s7 = body[i7:i8]

# ---------------------------------------------------------------- patch s0_4
s0_4 = must_replace(s0_4, "const KEY = 'stardust_park_3d_v1';", "const KEY = 'stardust_park_3d_v3';", "KEY")
s0_4 = must_replace(s0_4,
    "const AVATAR_CONFIG = null; // 想固定默认形象可改成 { type:'image', image:'...', name:'Muse', scale:1.9 } 或 'star-orb'",
    "const AVATAR_CONFIG = null; // Muse 默认形象：留空 = 'jolly'（官方默认形象）；可改成 'traveler' | 'paper-bird' | 'star-orb' | { type:'image', image:'...', name:'Muse', scale:1.9 }\nconst VISITOR_AVATAR_CONFIG = null; // 游客默认形象：留空 = 'traveler'", "AVATAR_CONFIG")
s0_4 = must_replace(s0_4, "{id:'clear',  name:'晴',    line:'夜空很干净，星星像刚擦过的灯。'},",
                    "{id:'clear',  name:'晴',    line:'天很干净，云像刚晒过的棉花，夜里星星像刚擦过的灯。'},", "weather clear")
s0_4 = must_replace(s0_4,
    "  '夜色里有一盏灯笼一直跟着纸鸟，又假装不是',",
    "  '有一盏小灯笼一直跟着纸鸟，又假装不是',", "extra mystery")
s0_4 = must_replace(s0_4,
    "  return { entered:false, enteredAt:null, exitedAt:null, log:[], souvenirs:[], mysteries:[], wishes:[],\n    mood:50, moodStart:50, done:{}, popBatches:0, popBurnt:0, ticketNo:null, parade:false, closed:false };",
    "  return { entered:false, enteredAt:null, exitedAt:null, log:[], souvenirs:[], mysteries:[], wishes:[],\n    mood:50, moodStart:50, done:{}, popBatches:0, popBurnt:0, ticketNo:null, parade:false, closed:false,\n    visitorMood:50, visitorDone:{}, visitorTicketNo:null };", "newDayObj visitor")
s0_4 = must_replace(s0_4,
    "  return { v:1, date, clock:18*60+30, weatherId:null, soundOn:true, avatar:null,",
    "  return { v:3, date, clock:10*60, weatherId:null, soundOn:true, avatar:null, visitorAvatar:null,", "freshState")
s0_4 = must_replace(s0_4, "      if(s && s.v === 1){", "      if(s && s.v >= 1){", "loadState v")
s0_4 = must_replace(s0_4, "          st.date = todayStr(); st.clock = 18*60+30; st.weatherId = null;",
                    "          st.date = todayStr(); st.clock = 10*60; st.weatherId = null;", "loadState clock")
s0_4 = must_replace(s0_4, "        if(typeof st.ticketNo !== 'number') st.ticketNo = f.ticketNo;",
                    "        if(typeof st.ticketNo !== 'number') st.ticketNo = f.ticketNo;\n        if(st.visitorAvatar === undefined) st.visitorAvatar = null;", "loadState visitorAvatar")
s0_4 = must_replace(s0_4, "function isOpen(){ return !state.day.closed && state.clock >= 17*60 && state.clock < 23*60; }",
                    "function isOpen(){ return !state.day.closed && state.clock >= 9*60 && state.clock < 23*60; }", "isOpen")
s0_4 = must_replace(s0_4, "const cam = { az:0, pol:1.2, rad:39.5, tx:-1.2, ty:3.6, tz:1.5 };",
                    "const cam = { az:0, pol:1.28, rad:41, tx:-0.9, ty:3.6, tz:2.2 };", "cam")
s0_4 = must_replace(s0_4, "scene.fog = new THREE.FogExp2(0x0a0c26, 0.0078);\nconst camera = new THREE.PerspectiveCamera(44, 1, 0.1, 420);",
                    "scene.fog = new THREE.FogExp2(0x0a0c26, 0.0052);\nconst camera = new THREE.PerspectiveCamera(44, 1, 0.1, 900);", "camera far/fog")
s0_4 = must_replace(s0_4, "  cam.rad = clamp(cam.rad + ev.deltaY * 0.024, 16, 56);", "  cam.rad = clamp(cam.rad + ev.deltaY * 0.030, 16, 92);", "wheel zoom range") if "cam.rad + ev.deltaY" in s0_4 else s0_4
s0_4 = must_replace(s0_4,
    '''const hemi = new THREE.HemisphereLight(0x8a9cff, 0x1c1436, 0.62);
const amb = new THREE.AmbientLight(0x40406e, 0.32);
const moonLight = new THREE.DirectionalLight(0xbfd0ff, 0.55);
moonLight.position.set(-18, 28, -10);
scene.add(hemi, amb, moonLight);
const dimLights = [hemi, amb, moonLight];
[hemi, amb, moonLight].forEach(l => l.userData.base = l.intensity);''',
    '''const hemi = new THREE.HemisphereLight(0x8a9cff, 0x1c1436, 0.62);
const amb = new THREE.AmbientLight(0x40406e, 0.32);
const moonLight = new THREE.DirectionalLight(0xbfd0ff, 0.55);
moonLight.position.set(-18, 28, -10);
const sunLight = new THREE.DirectionalLight(0xfff1d6, 0.0);   // 白天太阳光，强度由 refreshEnv 按时间设置
sunLight.position.set(-10, 26, -14);
scene.add(hemi, amb, moonLight, sunLight);
// 只把点位灯放进 dimLights（半球/环境/月光由 refreshEnv 直接设强度）
const dimLights = [];
[hemi, amb, moonLight].forEach(l => l.userData.base = l.intensity);''', "lights block")
# 新增点位灯（钟楼/过山车/剧场/观景灯）
s0_4 = must_replace(s0_4, "addPoint(0x7fe0ff, 14, 12, 8.5, 2.2, 10.5);     // 许愿池",
                    "addPoint(0x7fe0ff, 14, 12, 8.5, 2.2, 10.5);     // 许愿池\naddPoint(0xffc47a, 22, 24, 2.5, 9.0, -10.0);    // 钟楼广场\naddPoint(0xff9ab5, 20, 22, -12.2, 3.0, 2.4);    // 甜品车\naddPoint(0x8fd8ff, 20, 26, 26.0, 4.0, 4.0);     // 许愿湖", "extra points")

# ---------------------------------------------------------------- patch s7
sky_new = r'''/* ----- 天空 / 太阳 / 月亮 / 星星（颜色随时间变化，见 SKY_KEYS / refreshEnv） ----- */
function buildSky(){
  const skyGeo = new THREE.SphereGeometry(320, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0.016, 0.025, 0.10) }, uMid: { value: new THREE.Color(0.115, 0.09, 0.30) },
      uLow: { value: new THREE.Color(0.46, 0.22, 0.40) }, uHor: { value: new THREE.Color(0.86, 0.46, 0.44) }
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'varying vec3 vP; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uLow; uniform vec3 uHor;',
      'void main(){',
      '  float h = normalize(vP).y;',
      '  vec3 c = mix(uHor, uLow, smoothstep(-0.04, 0.10, h));',
      '  c = mix(c, uMid, smoothstep(0.08, 0.30, h));',
      '  c = mix(c, uTop, smoothstep(0.26, 0.78, h));',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'
    ].join('\n')
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
  structures.skyMat = skyMat;

  // 星星
  const N = 760, pos = new Float32Array(N*3);
  const r = mulberry32(99);
  for(let i=0;i<N;i++){
    const th = r() * Math.PI * 2, ph = Math.acos(0.04 + r() * 0.96);
    const rad = 250;
    pos[i*3] = Math.sin(ph) * Math.cos(th) * rad;
    pos[i*3+1] = Math.cos(ph) * rad;
    pos[i*3+2] = Math.sin(ph) * Math.sin(th) * rad;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const starsMat = new THREE.PointsMaterial({ color: 0xfff2d0, size: 1.35, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
  const stars = new THREE.Points(geo, starsMat); scene.add(stars);
  structures.stars = stars; structures.starsMat = starsMat;

  // 太阳
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false, transparent: true, opacity: 1 });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(4.4, 24, 18), sunMat); sun.position.set(0, 44, -120); scene.add(sun);
  const sunHaloMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0c0, transparent: true, opacity: 0.6, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const sunHalo = new THREE.Sprite(sunHaloMat); sunHalo.scale.setScalar(34); sun.add(sunHalo);
  structures.sun = sun; structures.sunMat = sunMat; structures.sunHaloMat = sunHaloMat;

  // 月亮
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xfff1c8, fog: false, transparent: true, opacity: 1 });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(3.0, 28, 20), moonMat);
  moon.position.set(-52, 42, -108); scene.add(moon);
  const haloMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xfff0c0, transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(24); halo.position.copy(moon.position); scene.add(halo);
  const halo2Mat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffe6b0, transparent: true, opacity: 0.18, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const halo2 = new THREE.Sprite(halo2Mat); halo2.scale.setScalar(48); halo2.position.copy(moon.position); scene.add(halo2);
  structures.moon = moon; structures.moonMat = moonMat; structures.moonHaloMat = haloMat; structures.moonHalo2Mat = halo2Mat;
}

'''
i_sky = s7.index("/* ----- 天空 / 星星 / 月亮 ----- */")
i_sky_next = s7.index("/* ----- 远景城市剪影 ----- */")
s7 = s7[:i_sky] + sky_new + s7[i_sky_next:]

s7 = must_replace(s7,
    "  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 64), stdMat(0x0b1829, { roughness: 1 }));",
    "  const groundMat = stdMat(0x0b1829, { roughness: 1 }); structures.groundMat = groundMat;\n  const ground = new THREE.Mesh(new THREE.CircleGeometry(130, 64), groundMat);", "groundMat")
s7 = must_replace(s7,
    "  const plaza = new THREE.Mesh(new THREE.CircleGeometry(9.2, 48), stdMat(0x14203c, { roughness: 1 }));",
    "  const plazaMat = stdMat(0x14203c, { roughness: 1 }); structures.plazaMat = plazaMat;\n  const plaza = new THREE.Mesh(new THREE.CircleGeometry(11.5, 48), plazaMat);", "plazaMat")
s7 = must_replace(s7,
    "  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.95, 8, false), stdMat(0x2e2b4c, { emissive: 0x241a36, emissiveIntensity: 0.55, roughness: 0.95 }));",
    "  const pathMat = stdMat(0x2e2b4c, { emissive: 0x241a36, emissiveIntensity: 0.55, roughness: 0.95 }); structures.pathMat = pathMat;\n  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.95, 8, false), pathMat);", "pathMat")
s7 = must_replace(s7,
    "  const mat = stdMat(0x151c42, { roughness: 1 });",
    "  const mat = stdMat(0x151c42, { roughness: 1 }); structures.skylineMat = mat;", "skylineMat")
s7 = must_replace(s7,
    "  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd58a, size: 0.42, transparent: true, opacity: 0.75, depthWrite: false }));\n  scene.add(pts);",
    "  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd58a, size: 0.42, transparent: true, opacity: 0.75, depthWrite: false }));\n  scene.add(pts); structures.winMat = pts.material;", "winMat")
# 远景城市更大更远
s7 = must_replace(s7,
    "  for(let i=0;i<42;i++){\n    const x = -62 + r()*124, z = -62 + r()*30; // z -62..-32\n    const w = 2.0 + r()*3.6, h = 2.6 + r()*7.5;",
    "  for(let i=0;i<72;i++){\n    const x = -105 + r()*210, z = -98 + r()*46; // z -98..-52\n    const w = 3.0 + r()*5.2, h = 3.0 + r()*7.2;", "skyline loop")
s7 = must_replace(s7,
    "  const N = 220, p = new Float32Array(N*3);\n  for(let i=0;i<N;i++){ p[i*3] = -56 + r()*112; p[i*3+1] = 1 + r()*8; p[i*3+2] = -31 - r()*20; }",
    "  const N = 420, p = new Float32Array(N*3);\n  for(let i=0;i<N;i++){ p[i*3] = -98 + r()*196; p[i*3+1] = 1.2 + r()*11; p[i*3+2] = -50 - r()*30; }", "skyline windows")
# 萤火虫分布更广
s7 = must_replace(s7, "    const a = r()*Math.PI*2, d = 6 + r()*30;", "    const a = r()*Math.PI*2, d = 7 + r()*46;", "fireflies")
# 小灯初始位置（鬼屋新门廊前）
s7 = must_replace(s7, "const ghostBase = { x:14.4, y:1.35, z:0.2 };", "const ghostBase = { x:14.8, y:1.5, z:1.2 };", "ghostBase")
# 旧鬼屋模型不建，只保留函数定义
A10 = "/* ============================================================\n   10. 装配场景"
A11 = "/* ============================================================\n   11. 音效"
a_start = body.index(A10)
a_end = body.index(A11, a_start)
assembly = body[a_start:a_end]
assembly = must_replace(assembly, "buildGhostHouse();\n", "/* 旧鬼屋模型由 V2 的 buildGhostManor() 取代 */\n", "remove old ghost house")
assembly = must_replace(assembly,
    "buildArchAndLamps();\nbuildParade();\nbuildRain();",
    "buildArchAndLamps();\nbuildClouds();\nbuildNature();\nbuildFauna();\nbuildGhostManor();\nbuildV2World();\nbuildParade();\nbuildRain();", "assembly")
assembly = must_replace(assembly, "trailFx = makeParticles(150, 0.30, 0.8);\nsparkFx = makeParticles(320, 0.38, 3.2);",
                        "trailFx = makeParticles(150, 0.30, 0.8);\nsparkFx = makeParticles(420, 0.38, 3.2);", "particles")

# ---------------------------------------------------------------- patch part_actors (v2 副本内直接修改)
actors_s = actors
# ---------------------------------------------------------------- split logic_a / init
MARK = "/* ============================================================\n   19. 启动、形象初始化与对外接口"
li = logic.index(MARK)
logic_a, logic_init = logic[:li], logic[li:]

out_script = (s0_4 + actors_s + "\n\n" + s7 + "\n" + scene_add + "\n" + scene_v2 + "\n" + assembly + "\n" + logic_a + "\n" + logic_v2 + "\n" + logic_init + "\n})();\n")

out = head + '<script>\n' + three + '\n</script>\n' + '<script>\n' + out_script + '</script>\n</body>\n</html>\n'
with open(DST, "w", encoding="utf-8") as f:
    f.write(out)
with open(os.path.join(TMP, "_check.js"), "w", encoding="utf-8") as f:
    f.write(out_script)
print("written", DST, len(out), "chars; script", len(out_script))
