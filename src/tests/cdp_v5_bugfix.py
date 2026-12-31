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
  const blocked = [];
  const TREE = [[-25,7],[-24,-3],[-21,-7],[2,-23],[-3,-20],[8,-20],[17,-16],[24,-8],[24,17.2],[17.6,20.2],[-21,13],[-12,17],[19,15],[-29,2],[15,-21]];
  TREE.forEach(p => { if(ds.v2Blocked(p[0], p[1], 0.3)) blocked.push('tree ' + p); });
  const BUSH = [[-18.5,10.5],[-19.2,3.4],[-14.8,2.0],[-13.0,12.6],[-15.5,-3.2],[-5.8,-10.2],[-5.2,-12.6],[-2.4,-12.4],[11.2,-11.6],[17.4,-11.8],[23.4,-6.2],[16.8,7.0],[16.9,14.8],[-4.8,15.0],[11.2,15.8],[-17.2,14.2],[24.6,15.2],[-23.5,17.2]];
  BUSH.forEach(p => { if(ds.v2Blocked(p[0], p[1], 0.55)) blocked.push('bush ' + p); if(ds.v2InTheaterFoot(p[0], p[1], 0.3)) blocked.push('bush-in-theater ' + p); });
  const BED = [[7.4,17.8],[-8.8,15.4],[15.9,12.2],[-11.4,15.2]];
  BED.forEach(p => { if(ds.v2Blocked(p[0], p[1], 1.0)) blocked.push('bed ' + p); });
  const LAMP = [[-15,25],[-31,10],[-21,5.5],[7.6,-9.6],[21.6,-1.6],[17.5,9.5],[34,20],[-4,-24],[-25,-22],[19,-16],[-36,18],[6,24]];
  LAMP.forEach(p => { if(ds.v2Blocked(p[0], p[1], 0.35)) blocked.push('lamp ' + p); });
  TREE.forEach(p => { if(ds.v2InTheaterFoot(p[0], p[1], 0.2)) blocked.push('tree-in-theater ' + p); });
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
    if(inRot(n.x, n.z, S.x, S.z, -0.4, 2.1, 1.3)) badNodes.push(k + ' in sweet cart');
    // 时钟塔 / 旋转木马 / 售票亭 / 爆米花 / 拱门 / 摩天轮
    if(Math.abs(n.x - 2.5) < 2.4 && Math.abs(n.z + 14) < 2.4) badNodes.push(k + ' in clock tower');
    if(Math.hypot(n.x - 0.5, n.z - 0.5) < 4.0) badNodes.push(k + ' in carousel');
    if(n.x > -17.3 && n.x < -12.7 && n.z > 5.3 && n.z < 8.7) badNodes.push(k + ' in ticket booth');
    if(n.x > 7.6 && n.x < 11.4 && n.z > 2.3 && n.z < 4.6) badNodes.push(k + ' in popcorn');
    if(inRot(n.x, n.z, 10.2, 13.8, -0.32, 3.0, 0.8)) badNodes.push(k + ' in arch');
    if(n.x > -12.4 && n.x < -4.6 && n.z > -10.5 && n.z < -3.5) badNodes.push(k + ' under ferris wheel');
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

        # ---- 截图：白天 / 剧场新址 / 鬼屋外观 / 单轨车站
        ev("window.StardustPark.setClock(600)", ap=False); time.sleep(0.8)
        ev("window.StardustPark.setView({az:0.55, pol:1.05, rad:88, tx:0, ty:4, tz:0})", ap=False); time.sleep(1.0); shotp("v5_overview_day.png")
        ev("window.StardustPark.setView({az:-0.35, pol:1.08, rad:38, tx:-15, ty:3.5, tz:-18.5})", ap=False); time.sleep(1.2); shotp("v5_theater_new.png")
        ev("window.StardustPark.setView({az:-1.2, pol:1.15, rad:34, tx:-16, ty:3.5, tz:-18})", ap=False); time.sleep(1.0); shotp("v5_theater_front.png")
        ev("window.StardustPark.setView({az:0.5, pol:1.12, rad:42, tx:14, ty:4.5, tz:-3})", ap=False); time.sleep(1.0); shotp("v5_ghost_manor.png")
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
