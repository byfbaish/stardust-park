# -*- coding: utf-8 -*-
"""V2 bugfix 回归（v5）：摆位冲突静态校验 + 鬼屋房间驱动流程 + 关键视角截图。
用法：python src/tests/cdp_v5_bugfix.py
会在 %TEMP%/park3d_v2 下生成 audit_page.html（注入 __ds 调试钩子）并输出 v5_*.png 截图。
"""
import sys, os, json, time, base64, subprocess, tempfile
SCRIPTS = r"C:\Users\伯云飞\AppData\Local\Doubao\User Data\Default\.doubao\agent_mode\workspace\.skills\html\scripts"
sys.path.insert(0, SCRIPTS)
import shot
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
PAGE = os.path.join(ROOT, "stardust-park-3d.html")
OUT = os.path.join(os.environ["TEMP"], "park3d_v2")
os.makedirs(OUT, exist_ok=True)
W, H = 1440, 900

# 注入只读调试钩子到临时副本
src = open(PAGE, encoding="utf-8").read()
needle = "window.StardustPark = api;"
hook = needle + (" window.__ds = { scene: scene, structures: structures, V2: V2, STATIONS: STATIONS,"
                 " WALK_NODES: WALK_NODES, WALK_EDGES: WALK_EDGES, ghostRide: ghostRide,"
                 " v2Blocked: v2Blocked, v2InTheaterFoot: v2InTheaterFoot, camera: camera };")
if src.count(needle) != 1:
    raise SystemExit("hook anchor not found")
AUDIT_PAGE = os.path.join(OUT, "audit_page.html")
open(AUDIT_PAGE, "w", encoding="utf-8").write(src.replace(needle, hook))

exec_path = shot._find_chromium_fallback()
port = shot._pick_free_port()
udd = tempfile.mkdtemp(prefix="park3d_cdp_")
flags = ["--headless=new", "--force-device-scale-factor=1", "--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars",
         "--allow-file-access-from-files", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
proc = subprocess.Popen([exec_path, *flags, f"--window-size={W},{H}", f"--remote-debugging-port={port}", f"--user-data-dir={udd}", "about:blank"],
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errors = []

CHECKS_JS = r"""
(() => {
  const ds = window.__ds, out = {};
  function why(x, z, pad){
    const V2 = ds.V2;
    if((x / 56) ** 2 + ((z + 2) / 46) ** 2 > 1.0) return 'fence';
    if(Math.hypot(x, z - 2) < 11.9 + pad) return 'plaza';
    if((x - 28) ** 2 / (8.7 + pad) ** 2 + (z - 6) ** 2 / (8.2 + pad) ** 2 <= 1) return 'lake';
    if(x > -45.8 - pad && x < -24.2 + pad && z > -19.6 - pad && z < -4.4 + pad) return 'coaster';
    if(x > 8.8 - pad && x < 23.5 + pad && z > -13.4 - pad && z < 0.2 + pad) return 'ghost';
    if(Math.abs(x - V2.tower.x) < 3.1 + pad && Math.abs(z - V2.tower.z) < 3.1 + pad) return 'tower';
    if(ds.v2InTheaterFoot(x, z, pad)) return 'theater';
    if(Math.abs(x + 13.4) < 3.7 + pad && Math.abs(z + 9.2) < 2.1 + pad) return 'ferris';
    if(Math.hypot(x + 17.5, z - 12.5) < 5.6 + pad) return 'carousel';
    if(Math.abs(x + 7.2) < 2.4 + pad && z > 15.7 - pad && z < 19.1 + pad) return 'ticket';
    { const dx = x - 14.6, dz = z - 6.2, c = Math.cos(2.356), s = Math.sin(2.356);
      if(Math.abs(dx * c - dz * s) < 2.2 + pad && Math.abs(dx * s + dz * c) < 1.6 + pad) return 'popcorn'; }
    { const S = V2.sweet, dx = x - S.x, dz = z - S.z, c = Math.cos(S.ry), s = Math.sin(S.ry);
      if(Math.abs(dx * c - dz * s) < 2.4 + pad && Math.abs(dx * s + dz * c) < 1.7 + pad) return 'sweet'; }
    if(Math.hypot(Math.abs(x) - 2.84, z - 17.6) < 0.7 + pad) return 'arch';
    if(Math.abs(Math.sqrt((x / 39) ** 2 + ((z + 2) / 31) ** 2) - 1) < 0.032 + pad / 31) return 'mono-track';
    for(let i = 0; i < 22; i++){
      const a = i / 22 * Math.PI * 2 + 0.07;
      if(Math.hypot(x - Math.cos(a) * 39, z - (-2 + Math.sin(a) * 31)) < 0.95 + pad) return 'mono-pillar' + i;
    }
    if(x > -34.4 - pad && x < -26.6 + pad && z > 14.6 - pad && z < 20.0 + pad) return 'mono-station';
    if(Math.hypot(x + 25.5, z - 13.3) < 1.9 + pad) return 'mono-stairs';
    for(let i = 0; i < ds.structures.pathSegs.length; i++){
      const s = ds.structures.pathSegs[i];
      const vx = s[2] - s[0], vz = s[3] - s[1], wx = x - s[0], wz = z - s[1], L2 = vx * vx + vz * vz;
      let t = L2 ? (wx * vx + wz * vz) / L2 : 0; t = Math.max(0, Math.min(1, t));
      if(Math.hypot(x - (s[0] + vx * t), z - (s[1] + vz * t)) < 1.35 + pad) return 'path';
    }
    { const P = V2.paradeOval, S = 24;
      for(let i = 0; i < S; i++){
        const a1 = i / S * Math.PI * 2, a2 = (i + 1) / S * Math.PI * 2;
        const ax = P.x + Math.cos(a1) * P.rx, az = P.z + Math.sin(a1) * P.rz, bx = P.x + Math.cos(a2) * P.rx, bz = P.z + Math.sin(a2) * P.rz;
        const vx = bx - ax, vz = bz - az, wx = x - ax, wz = z - az, L2 = vx * vx + vz * vz;
        let t = L2 ? (wx * vx + wz * vz) / L2 : 0; t = Math.max(0, Math.min(1, t));
        if(Math.hypot(x - (ax + vx * t), z - (az + vz * t)) < 1.7 + pad) return 'parade';
      }
    }
    return '';
  }
  const blocked = [];
  const flag = (tag, p, pad, state) => { if(ds.v2Blocked(p[0], p[1], pad)) blocked.push(tag + ' ' + p + ' @' + state + ' ' + why(p[0], p[1], pad)); };
  const TREE = [[-25,7.0],[-24,-1.6],[-21,-7],[2,-23],[-5.5,-21.5],[8,-20],[17,-16],[25.5,-9.5],[24,17.2],[18.8,21.5],[-27.5,11.0],[-10.2,15.2],[16.4,18.6],[-29,2],[15,-21],[-33,22],[30,22]];
  TREE.forEach(p => flag('tree', p, 0.3, 't'));
  const BUSH = [[-15.8,19.6],[-22.8,8.4],[-12.6,5.4],[-5.2,-10.2],[-3.0,-10.6],[25.0,-3.0],[16.4,14.6],[-4.8,15.0],[11.2,15.8],[-22.4,16.4],[24.6,15.2],[-19.6,-2.6],[36.5,14.5]];
  BUSH.forEach(p => { flag('bush', p, 0.55, 'b'); if(ds.v2InTheaterFoot(p[0], p[1], 0.3)) blocked.push('bush-in-theater ' + p); });
  const BED = [[-4.8,-12.8],[4.8,-12.8],[-15.6,-0.8],[15.4,10.8],[5.4,15.5],[18.8,19.4]];
  BED.forEach(p => flag('bed', p, 1.0, 'd'));
  const LAMP = [[-30,13.5],[-32.5,11.8],[-21,5.5],[7.6,-9.6],[26,-6.5],[20.0,10.4],[34,20],[-4,-24],[-29,-25.5],[20.8,-17.2],[-36,18],[6,21.4],[-10.0,11.0],[-19.2,19.2],[-17.6,-7.6]];
  LAMP.forEach(p => flag('lamp', p, 0.35, 'l'));
  TREE.forEach(p => { if(ds.v2InTheaterFoot(p[0], p[1], 0.2)) blocked.push('tree-in-theater ' + p); });
  const POLE = [[9.12,9.65],[5.03,12.78],[-5.03,12.78],[-9.12,9.65],[-11.72,-0.07],[-8.70,-6.11],[8.84,-5.96]];
  POLE.forEach(p => { const r = why(p[0], p[1], 0.15); if(r && r !== 'plaza') blocked.push('pole ' + p + ' @' + r); });
  out.blocked = blocked;

  // 站点节点不在设施实体 / 轨道立柱 / 道具里
  function inRot(x, z, cx, cz, ry, hx, hz){
    const dx = x - cx, dz = z - cz, c = Math.cos(ry), s = Math.sin(ry);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    return Math.abs(lx) < hx && Math.abs(lz) < hz;
  }
  const nodes = ds.WALK_NODES, badNodes = [];
  // 剧场（新中心/朝向/尺寸）
  const T = ds.V2.theater, ryT = Math.atan2(0 - T.x, 2 - T.z);
  for(const k in nodes){
    const n = nodes[k];
    if(inRot(n.x, n.z, T.x, T.z, ryT, 6.45, 6.36)) badNodes.push(k + ' in theater');
    // 鬼屋（含院子：local x±5，z -4..8）
    if(inRot(n.x, n.z, ds.V2.ghost.x, ds.V2.ghost.z, 0, 5.4, 6.3)) badNodes.push(k + ' in ghost manor');
    // 湖面椭圆
    const L = ds.V2.lake;
    if(((n.x - L.x) / (L.rx + 0.4)) ** 2 + ((n.z - L.z) / (L.rz + 0.4)) ** 2 < 1) badNodes.push(k + ' in lake');
    // 甜品车
    const S = ds.V2.sweet;
    if(inRot(n.x, n.z, S.x, S.z, S.ry, 2.5, 1.8)) badNodes.push(k + ' in sweet cart');
    // 钟楼 / 旋转木马 / 售票亭 / 爆米花 / 拱门 / 摩天轮（v2.1 布局）
    if(Math.abs(n.x - ds.V2.tower.x) < 3.0 && Math.abs(n.z - ds.V2.tower.z) < 3.0) badNodes.push(k + ' in clock tower');
    if(Math.hypot(n.x + 17.5, n.z - 12.5) < 5.4) badNodes.push(k + ' in carousel');
    if(n.x > -9.9 && n.x < -4.5 && n.z > 15.5 && n.z < 19.3) badNodes.push(k + ' in ticket booth');
    if(inRot(n.x, n.z, 14.6, 6.2, 2.356, 2.6, 2.0)) badNodes.push(k + ' in popcorn');
    if(Math.hypot(Math.abs(n.x) - 2.84, n.z - 17.6) < 1.3) badNodes.push(k + ' hits arch pillar');
    if(Math.abs(n.x + 13.4) < 3.9 && Math.abs(n.z + 9.2) < 2.3) badNodes.push(k + ' under ferris wheel');
    // 高架立柱
    for(let i = 0; i < 22; i++){
      const a = i / 22 * Math.PI * 2 + 0.07;
      if(Math.hypot(n.x - Math.cos(a) * 39, n.z - (-2 + Math.sin(a) * 31)) < 1.2) badNodes.push(k + ' hits monorail pillar #' + i);
    }
    // 单轨车站 / 楼梯落点
    if(n.x > -34.0 && n.x < -27.2 && n.z > 15.0 && n.z < 19.6) badNodes.push(k + ' in monorail station');
    if(Math.hypot(n.x + 25.5, n.z - 13.3) < 1.5) badNodes.push(k + ' on station stairs');
  }
  out.badNodes = badNodes;

  // 行走边采样：不得穿过许愿池水面/设施实体/湖面
  const edgeBad = [];
  ds.WALK_EDGES.forEach(function(e){
    const A = nodes[e[0]], B = nodes[e[1]];
    if(!A || !B){ edgeBad.push(e.join('->') + ' missing node'); return; }
    for(let k = 0; k <= 16; k++){
      const t = k / 16, x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
      let why = '';
      if(Math.hypot(x, z - 2) < 4.45) why = 'fountain basin';
      if(x > 9.0 && x < 21.2 && z > -13.2 && z < -0.4) why = 'ghost manor';
      const L = ds.V2.lake;
      if(((x - L.x) / (L.rx + 0.2)) ** 2 + ((z - L.z) / (L.rz + 0.2)) ** 2 < 1) why = 'lake';
      if(inRot(x, z, ds.V2.theater.x, ds.V2.theater.z, ryT, 6.5, 6.4)) why = 'theater';
      if(Math.abs(x - ds.V2.tower.x) < 2.9 && Math.abs(z - ds.V2.tower.z) < 2.9) why = 'tower';
      if(Math.hypot(x + 17.5, z - 12.5) < 5.4) why = 'carousel';
      if(inRot(x, z, ds.V2.sweet.x, ds.V2.sweet.z, ds.V2.sweet.ry, 2.5, 1.8)) why = 'sweet';
      if(inRot(x, z, 14.6, 6.2, 2.356, 2.6, 2.0)) why = 'popcorn';
      if(Math.abs(x + 13.4) < 3.8 && Math.abs(z + 9.2) < 2.2) why = 'ferris base';
      if(x > -45.8 && x < -24.2 && z > -19.6 && z < -4.4) why = 'coaster';
      if(why){ edgeBad.push(e.join('->') + ' @' + (k / 16).toFixed(2) + ' ' + why); break; }
    }
  });
  out.edgeBad = edgeBad;
  // 每个站点 node 必须存在且与 ring 坐标一致，且从 home 可达
  const stationBad = [];
  for(const k in ds.STATIONS){
    const st = ds.STATIONS[k]; const n = nodes[st.node];
    if(!n){ stationBad.push(k + ' missing node ' + st.node); continue; }
    if(Math.hypot(n.x - st.ring[0], n.z - st.ring[2]) > 0.05) stationBad.push(k + ' ring!=node');
  }
  out.stationBad = stationBad;
  out.connected = (function(){
    const adj = {};
    for(const k in nodes) adj[k] = [];
    ds.WALK_EDGES.forEach(e => { adj[e[0]].push(e[1]); adj[e[1]].push(e[0]); });
    const seen = { home: 1 }, q = ['home'];
    while(q.length){ const c = q.shift(); for(const nb of adj[c] || []) if(!seen[nb]){ seen[nb] = 1; q.push(nb); } }
    return Object.keys(nodes).filter(k => !seen[k]);
  })();

  // 单轨楼梯落点与换乘节点距离 & 轨道高度
  out.theater = ds.V2.theater;
  out.mono = { node: nodes.mono, groundX: ds.structures.mono.station.groundX, groundZ: ds.structures.mono.station.groundZ, seatY: ds.structures.mono.seatY };
  out.ghostInterior = (() => {
    const I = ds.structures.ghostInterior;
    return { rooms: I.rooms.map(r => r.name), mirrorPos: I.mirror ? I.mirror.position.toArray() : null };
  })();
  return out;
})()
"""

try:
    url = shot.to_url(AUDIT_PAGE)
    ws_url = shot._cdp_wait_target(port, timeout=10.0)
    with shot._WSClient(ws_url) as ws:
        ws.call("Page.enable"); ws.call("Runtime.enable"); ws.call("Log.enable")
        ws.call("Emulation.setDeviceMetricsOverride", {"width": W, "height": H, "deviceScaleFactor": 1, "mobile": False})
        ws.call("Page.navigate", {"url": url}); time.sleep(4.5)

        def drain():
            while True:
                e = ws.recv_event(timeout=0.02)
                if not e: break
                m = e.get("method")
                if m == "Runtime.exceptionThrown":
                    det = e.get("params", {}).get("exceptionDetails", {})
                    errors.append("PAGEERROR: " + str((det.get("exception") or {}).get("description") or det.get("text"))[:500])
                elif m == "Runtime.consoleAPICalled" and e.get("params", {}).get("type") in ("error", "assert"):
                    args = [str(a.get("value") if a.get("value") is not None else a.get("description") or "") for a in e.get("params", {}).get("args", [])]
                    errors.append("CONSOLE: " + " ".join(args)[:500])
                elif m == "Log.entryAdded":
                    en = e.get("params", {}).get("entry", {})
                    if en.get("level") == "error": errors.append("LOG: " + str(en.get("text"))[:300])

        def ev(expr, timeout=180, ap=True):
            r = ws.call("Runtime.evaluate", {"expression": expr, "awaitPromise": ap, "returnByValue": True}, timeout=timeout)
            res = r.get("result") or {}
            if "exceptionDetails" in res:
                det = res["exceptionDetails"]; drain()
                raise RuntimeError("EVAL ERR: " + str((det.get("exception") or {}).get("description") or det.get("text"))[:900])
            drain(); return (res.get("result") or {}).get("value")

        def shotp(name):
            r = ws.call("Page.captureScreenshot", {"format": "png"}, timeout=120)
            open(os.path.join(OUT, name), "wb").write(base64.b64decode(r["result"]["data"]))

        ev("new Promise(r => { if (window.StardustPark && window.StardustPark.version) r(); else { window.addEventListener('stardustpark:ready', r, {once:true}); setTimeout(r, 8000); } })")
        print("version:", ev("window.StardustPark && window.StardustPark.version"))
        print("errors after load:", errors)

        res = ev(CHECKS_JS)
        print("placement:", json.dumps(res, ensure_ascii=False))
        print("node mono:", ev("JSON.stringify(window.__ds.WALK_NODES.mono)"))
        print("station positions:", ev("JSON.stringify(Object.keys(window.__ds.STATIONS).map(k => [k, window.__ds.STATIONS[k].ring, window.__ds.STATIONS[k].pick ? window.__ds.STATIONS[k].pick.position.toArray().map(v => +v.toFixed(2)) : null]))"))
        print("theater pick rot:", ev("window.__ds.STATIONS.theater.pick.rotation.y.toFixed(3) + ' ' + window.__ds.STATIONS.ghost.pick.position.toArray().map(v=>v.toFixed(2))"))

        # ---- 截图：白天全景 / 中央许愿池雕塑 / 南门轴线 / 俯视布局 / 剧场 / 鬼屋 / 湖 / 甜品车 / 车站
        ev("window.StardustPark.setClock(600)", ap=False); time.sleep(0.8)
        ev("window.StardustPark.setView({az:0.35, pol:1.02, rad:112, tx:0, ty:4, tz:2})", ap=False); time.sleep(1.0); shotp("v5_overview_day.png")
        ev("window.StardustPark.setView({az:0.35, pol:1.30, rad:22, tx:0, ty:4.8, tz:2})", ap=False); time.sleep(1.2); shotp("v5_fountain.png")
        ev("window.StardustPark.setView({az:0.0, pol:1.28, rad:34, tx:0, ty:4, tz:12})", ap=False); time.sleep(1.0); shotp("v5_south_axis.png")
        ev("window.StardustPark.setView({az:0.0, pol:0.12, rad:118, tx:0, ty:0, tz:2})", ap=False); time.sleep(1.0); shotp("v5_layout_top.png")
        ev("window.StardustPark.setView({az:-0.35, pol:1.08, rad:38, tx:-15, ty:3.5, tz:-18.5})", ap=False); time.sleep(1.2); shotp("v5_theater_new.png")
        ev("window.StardustPark.setView({az:0.5, pol:1.12, rad:42, tx:15.5, ty:4.5, tz:-5})", ap=False); time.sleep(1.0); shotp("v5_ghost_manor.png")
        ev("window.StardustPark.setView({az:-0.9, pol:1.12, rad:36, tx:16, ty:4.5, tz:6})", ap=False); time.sleep(1.0); shotp("v5_east_lake.png")
        ev("window.StardustPark.setView({az:1.2, pol:1.12, rad:34, tx:-16.4, ty:3.5, tz:3})", ap=False); time.sleep(1.0); shotp("v5_sweet_west.png")
        ev("window.StardustPark.setView({az:0.2, pol:1.08, rad:44, tx:-28, ty:6, tz:15})", ap=False); time.sleep(1.0); shotp("v5_train_station.png")

        # ---- 鬼屋自动通关（房间驱动状态机）
        ev("window.__glog = []; window.__gt = setInterval(function(){ const s = window.StardustPark.ghost.status(); const l = window.__glog; const last = l[l.length-1]; if(!last || last.wave !== s.wave || last.stage !== s.stage) l.push({t: +s.z, wave: s.wave, room: s.room, stage: s.stage}); }, 60);", ap=False)
        t0 = time.time()
        ev("window.StardustPark.ghost.enter(true)", ap=False)
        time.sleep(4.0); shotp("v5_ghost_inside.png")
        ev("new Promise(r => { const iv = setInterval(function(){ if(!window.StardustPark.ghost.isActive()){ clearInterval(iv); r(true); } }, 200); setTimeout(function(){ clearInterval(iv); r(false); }, 150000); })", timeout=170)
        print("ghost auto done in %.1fs" % (time.time() - t0))
        ev("clearInterval(window.__gt)", ap=False)
        print("ghost transitions:", json.dumps(ev("window.__glog"), ensure_ascii=False))
        print("ghost diary tail:", json.dumps(ev("(function(){ const d = window.StardustPark.getState(); const l = d.day.log; return l.slice(-2); })()"), ensure_ascii=False))
        print("errors end:", errors)
finally:
    try: proc.terminate(); proc.wait(timeout=3)
    except Exception:
        try: proc.kill()
        except Exception: pass
