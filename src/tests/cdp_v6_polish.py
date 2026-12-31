# -*- coding: utf-8 -*-
"""v2.2 体验升级回归（v6）：导览地图 / 指南 / 地标光柱 / 点击星屑 / 移动端布局 + 截图。
用法：python src/tests/cdp_v6_polish.py
截图输出到 %TEMP%/park3d_v2/v6_*.png。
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

src = open(PAGE, encoding="utf-8").read()
needle = "window.StardustPark = api;"
hook = needle + (" window.__ds = { scene: scene, structures: structures, camera: camera,"
                 " tapRings: tapRings, getPR: function(){ return renderPixelRatio; }, getSoft: function(){ return softGL; },"
                 " getAmbient: function(){ return !!(actx && ambientGain); } };")
if src.count(needle) != 1:
    raise SystemExit("hook anchor not found")
AUDIT_PAGE = os.path.join(OUT, "audit_page_v6.html")
open(AUDIT_PAGE, "w", encoding="utf-8").write(src.replace(needle, hook))

exec_path = shot._find_chromium_fallback()
port = shot._pick_free_port()
udd = tempfile.mkdtemp(prefix="park3d_cdp6_")
flags = ["--headless=new", "--force-device-scale-factor=1", "--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars",
         "--allow-file-access-from-files", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist",
         "--autoplay-policy=no-user-gesture-required"]
proc = subprocess.Popen([exec_path, *flags, f"--window-size={W},{H}", f"--remote-debugging-port={port}", f"--user-data-dir={udd}", "about:blank"],
                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
errors = []
results = {}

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

        def ev(expr, timeout=60, ap=True):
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
        results["version"] = ev("window.StardustPark && window.StardustPark.version")
        print("version:", results["version"], "| errors after load:", errors)

        # 1) 小地图地标 / 地标光柱 / 角色圆点
        basics = ev("""(() => {
          const pins = Array.from(document.querySelectorAll('#mmSvg .mm-pin')).map(g => g.getAttribute('data-sid'));
          const beacons = (window.__ds.structures.beacons || []).length;
          return { pins: pins.length, pinIds: pins, beacons: beacons,
                   dots: !!document.querySelector('#mmDotMuse') && !!document.querySelector('#mmDotVisitor'),
                   compact: document.querySelector('#minimap').getBoundingClientRect().width,
                   poles: window.__ds.structures.poleGlows.length,
                   soft: window.__ds.getSoft() };
        })()""")
        results["basics"] = basics
        print("basics:", json.dumps(basics, ensure_ascii=False))

        # 2) 指南开关
        results["guide_open"] = ev("document.querySelector('#btnGuide').click(); document.querySelector('#guideMask').classList.contains('open')")
        shotp("v6_guide.png")
        results["guide_close"] = ev("document.querySelector('#guideClose').click(); !document.querySelector('#guideMask').classList.contains('open')")
        print("guide open/close:", results["guide_open"], results["guide_close"])

        # 3) 地图点地标 → 镜头聚焦
        ev("""document.querySelector('.mm-pin[data-sid="ghost"]').dispatchEvent(new MouseEvent('click', {bubbles:true}))""", ap=False)
        v = ev("window.StardustPark.setView({})")
        results["map_focus"] = {"tx": round(v["tx"], 2), "tz": round(v["tz"], 2), "rad": round(v["rad"], 1)}
        print("map focus ghost:", results["map_focus"])

        # 4) 地图收起/展开
        results["mm_collapse"] = ev("const el=document.querySelector('#minimap'); document.querySelector('#mmToggle').click(); const a=el.classList.contains('collapsed'); document.querySelector('#mmToggle').click(); ({collapsed:a, restored:!el.classList.contains('collapsed')})")
        print("minimap collapse:", results["mm_collapse"])

        # 5) 地标光柱随昼夜变化
        def beacon_alpha(clock):
            ev(f"window.StardustPark.setClock({clock})", ap=False); time.sleep(0.6)
            return ev("Math.max.apply(null, (window.__ds.structures.beacons||[]).map(b => b.mat.opacity))")
        results["beacon_day"] = round(beacon_alpha(600), 3)
        results["beacon_dusk"] = round(beacon_alpha(1100), 3)
        results["beacon_night"] = round(beacon_alpha(1230), 3)
        print("beacon opacity day/dusk/night:", results["beacon_day"], results["beacon_dusk"], results["beacon_night"])

        # 6) 点击地面星屑反馈（CDP 真实鼠标事件）
        ev("window.StardustPark.setClock(600)", ap=False)
        ev("window.StardustPark.setView({az:0.35, pol:1.02, rad:112, tx:0, ty:4, tz:2})", ap=False); time.sleep(0.8)
        pos = ev("""(() => { const v = new THREE.Vector3(5, 0, 13).project(window.__ds.camera);
          const r = document.querySelector('#gl').getBoundingClientRect();
          return { x: r.left + (v.x*0.5+0.5)*r.width, y: r.top + (-v.y*0.5+0.5)*r.height }; })()""")
        ws.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": pos["x"], "y": pos["y"], "button": "left", "clickCount": 1})
        ws.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": pos["x"], "y": pos["y"], "button": "left", "clickCount": 1})
        time.sleep(0.25)
        results["tap_ring"] = ev("window.__ds.tapRings.some(r => r.active)")
        results["audio_started"] = ev("window.__ds.getAmbient()")
        print("ground sparkle:", results["tap_ring"], "| audio ctx:", results["audio_started"], "| click at", pos)

        # 7) 截图：白天全景 / 广场旗幡 / 黄昏光柱 / 入夜光柱
        ev("window.StardustPark.setClock(600)", ap=False); time.sleep(0.5)
        ev("window.StardustPark.setView({az:0.35, pol:1.02, rad:112, tx:0, ty:4, tz:2})", ap=False); time.sleep(1.0); shotp("v6_day_overview.png")
        ev("window.StardustPark.setView({az:0.06, pol:1.18, rad:24, tx:0, ty:4.2, tz:4})", ap=False); time.sleep(1.0); shotp("v6_plaza_banners.png")
        ev("window.StardustPark.setClock(1100)", ap=False); time.sleep(0.5)
        ev("window.StardustPark.setView({az:-0.55, pol:1.12, rad:82, tx:-9, ty:9, tz:-8})", ap=False); time.sleep(1.0); shotp("v6_dusk_beacons.png")
        ev("window.StardustPark.setClock(1230)", ap=False); time.sleep(0.5)
        ev("window.StardustPark.setView({az:0.35, pol:1.06, rad:104, tx:0, ty:5, tz:-1})", ap=False); time.sleep(1.0); shotp("v6_night_beacons.png")

        # 8) 移动端视口
        ws.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True})
        time.sleep(1.2)
        mob = ev("""(() => { const m = document.querySelector('#minimap').getBoundingClientRect();
          const d = document.querySelector('.dock').getBoundingClientRect();
          return { mmW: Math.round(m.width), mmH: Math.round(m.height), dockBottom: Math.round(d.bottom),
                   viewportH: window.innerHeight, overflowX: document.documentElement.scrollWidth > window.innerWidth }; })()""")
        results["mobile"] = mob
        print("mobile:", json.dumps(mob, ensure_ascii=False))
        shotp("v6_mobile.png")

        print("errors end:", errors)
        print("RESULTS:", json.dumps(results, ensure_ascii=False, indent=1))

        ok = (results["guide_open"] and results["guide_close"] and results["mm_collapse"]["collapsed"] and results["mm_collapse"]["restored"]
              and results["map_focus"]["tx"] == 15.5 and results["map_focus"]["tz"] == -8.5
              and basics["pins"] == 11 and basics["beacons"] == 5 and basics["dots"]
              and results["beacon_day"] == 0 and results["beacon_dusk"] > 0.01 and results["beacon_night"] > 0.08
              and results["tap_ring"] and results["audio_started"] and not errors)
        print("V6 OK" if ok else "V6 CHECK FAILED")
        sys.exit(0 if ok else 2)
finally:
    try: proc.terminate(); proc.wait(timeout=3)
    except Exception:
        try: proc.kill()
        except Exception: pass
