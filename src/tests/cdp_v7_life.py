# -*- coding: utf-8 -*-
"""v2.3 园区生态回归（v7）：住客 NPC / 设施联动事件 / 钟声 / 灯光秀 / 旗手 / 雨伞 + 截图。
用法：python src/tests/cdp_v7_life.py
截图输出到 %TEMP%/park3d_v2/v7_*.png。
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
                 " parkLife: parkLife, lifeState: lifeState, V2: V2, POS: POS, F: F, C: C,"
                 " paradeStruct: paradeStruct, WALK_NODES: WALK_NODES, findNodePath: findNodePath };")
if src.count(needle) != 1:
    raise SystemExit("hook anchor not found")
AUDIT_PAGE = os.path.join(OUT, "audit_page_v7.html")
open(AUDIT_PAGE, "w", encoding="utf-8").write(src.replace(needle, hook))

exec_path = shot._find_chromium_fallback()
port = shot._pick_free_port()
udd = tempfile.mkdtemp(prefix="park3d_cdp7_")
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
        ws.call("Page.navigate", {"url": url}); time.sleep(4.3)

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

        def wait_until(expr, timeout=25, step=0.3):
            t0 = time.time()
            while time.time() - t0 < timeout:
                if ev(expr):
                    return True
                time.sleep(step)
            return False

        ev("new Promise(r => { if (window.StardustPark && window.StardustPark.version) r(); else { window.addEventListener('stardustpark:ready', r, {once:true}); setTimeout(r, 8000); } })")
        results["version"] = ev("window.StardustPark && window.StardustPark.version")
        print("version:", results["version"], "| errors after load:", errors)

        # 1) 住客 NPC 与初始园区见闻（无头 SwiftShader 帧率低，按模拟时间轮询）
        npcs = ev("window.StardustPark.parkLife.getNpcs()")
        results["npcs"] = npcs
        print("npcs:", json.dumps(npcs, ensure_ascii=False))
        wait_until("window.StardustPark.parkLife.getEvents().length >= 3", 30)
        events = ev("window.StardustPark.parkLife.getEvents()")
        results["events_initial"] = events
        print("events initial:", json.dumps(events, ensure_ascii=False))

        pulse = ev("""(() => ({
          ferrisBase: Number(window.__ds.F.base.toFixed(3)),
          carouselBase: Number(window.__ds.C.base.toFixed(3)),
          theaterPreview: Number((window.__ds.structures.theater.preview || 0).toFixed(2)),
          p0: window.StardustPark.parkLife.getNpcs().map(n => n.pos)
        }))()""")
        results["pulse_initial"] = pulse
        print("pulse initial:", json.dumps(pulse, ensure_ascii=False))

        # 2) 走位变化：轮询直到有位移
        ev("window.__p0 = window.StardustPark.parkLife.getNpcs().map(n => n.pos); true")
        wait_until("""(() => { const p = window.StardustPark.parkLife.getNpcs().map(n => n.pos);
          return Math.max.apply(null, p.map((q, i) => Math.abs(q.x - window.__p0[i].x) + Math.abs(q.z - window.__p0[i].z))) > 0.4; })()""", 20)
        p1 = ev("window.StardustPark.parkLife.getNpcs().map(n => n.pos)")
        moved = max(abs(a["x"] - b["x"]) + abs(a["z"] - b["z"]) for a, b in zip(pulse["p0"], p1))
        results["npc_moved_sum"] = round(moved, 2)
        events2 = ev("window.StardustPark.parkLife.getEvents()")
        results["event_count_after_move"] = len(events2)
        print("npc moved sum:", results["npc_moved_sum"], "| events:", len(events2))

        # 3) 整点钟声：17:59 → 跨 18:00
        ev("window.StardustPark.setClock(1079)", ap=False)
        wait_until("window.StardustPark.parkLife.getLastBell() === 18", 25)
        results["last_bell"] = ev("window.StardustPark.parkLife.getLastBell()")
        results["bell_event"] = ev("window.StardustPark.parkLife.getEvents().filter(e => e.text.indexOf('钟楼敲响') >= 0).slice(-2)")
        print("bell:", results["last_bell"], "|", json.dumps(results["bell_event"], ensure_ascii=False))

        # 4) 半点灯光秀：20:29 → 跨 20:30（夜间）
        ev("window.StardustPark.setClock(1229)", ap=False)
        wait_until("window.StardustPark.parkLife.isShowActive()", 20)
        show = ev("({active: window.StardustPark.parkLife.isShowActive(), showT: Number(window.__ds.lifeState.showT.toFixed(2)), events: window.StardustPark.parkLife.getEvents().filter(e => e.text.indexOf('灯光秀') >= 0).length, sampleColor: (() => { const s = window.__ds.structures.pool.lights[0]; const c = s.material.color; return [Number(c.r.toFixed(2)), Number(c.g.toFixed(2)), Number(c.b.toFixed(2))]; })()})")
        results["show"] = show
        print("light show:", json.dumps(show, ensure_ascii=False))
        ev("window.StardustPark.setView({az: 0.35, pol: 1.05, rad: 27, tx: 0, ty: 4.2, tz: 2})", ap=False); time.sleep(0.2)
        shotp("v7_lightshow.png")

        # 5) 雨伞：切到细雨
        for _ in range(4):
            if ev("window.StardustPark.getState().weatherId") == "rain": break
            ev("window.StardustPark.refreshWeather()", ap=False); time.sleep(0.25)
        wait_until("window.StardustPark.parkLife.getNpcs().every(n => n.umbrella)", 8)
        results["umbrella"] = ev("window.StardustPark.parkLife.getNpcs().map(n => n.umbrella)")
        print("rain umbrellas:", results["umbrella"])
        ev("window.StardustPark.setClock(600)", ap=False); time.sleep(0.4)
        w0 = ev("window.StardustPark.parkLife.getNpcs()[1].pos")
        ev(f"window.StardustPark.setView({{az: 0.5, pol: 1.12, rad: 10, tx: {w0['x']}, ty: 1.5, tz: {w0['z']}}})", ap=False); time.sleep(0.4)
        shotp("v7_rain_vendor.png")

        # 6) 花车 + 旗手
        ev("window.StardustPark.setClock(1320)", ap=False)
        ev("window.StardustPark.setView({az: 0.2, pol: 1.18, rad: 24, tx: 24, ty: 1.6, tz: 31})", ap=False); time.sleep(0.5)
        wait_until("window.__ds.paradeStruct.active && window.__ds.paradeStruct.t > 0.008", 10)
        parade = ev("""(() => { const P = window.__ds.paradeStruct; return {
          active: !!P.active, t: Number(P.t.toFixed(4)),
          performers: P.performers.map(p => ({ visible: p.grp.visible, x: Number(p.grp.position.x.toFixed(2)), z: Number(p.grp.position.z.toFixed(2)) })),
          float: { x: Number(P.group.position.x.toFixed(2)), z: Number(P.group.position.z.toFixed(2)) }
        }; })()""")
        ev("window.__pp = window.__ds.paradeStruct.performers.map(p => ({ x: p.grp.position.x, z: p.grp.position.z })); true")
        wait_until("""(() => { const p = window.__ds.paradeStruct.performers; return Math.abs(p[0].grp.position.x - window.__pp[0].x) + Math.abs(p[0].grp.position.z - window.__pp[0].z) > 0.2; })()""", 10)
        parade2 = ev("window.__ds.paradeStruct.performers.map(p => ({ x: Number(p.grp.position.x.toFixed(2)), z: Number(p.grp.position.z.toFixed(2)) }))")
        results["parade"] = {"state": parade, "after": parade2}
        print("parade:", json.dumps(results["parade"], ensure_ascii=False))
        ev(f"window.StardustPark.setView({{az: 0.2, pol: 1.18, rad: 24, tx: {parade['float']['x']}, ty: 1.6, tz: {parade['float']['z']}}})", ap=False); time.sleep(0.3)
        shotp("v7_parade.png")

        # 7) 白天的广场喷泉 / 旋转木马 / 摩天轮 / 全景 / 黄昏鬼屋
        for _ in range(4):
            if ev("window.StardustPark.getState().weatherId") == "clear": break
            ev("window.StardustPark.refreshWeather()", ap=False); time.sleep(0.2)
        ev("window.StardustPark.setClock(600)", ap=False); time.sleep(0.6)
        ev("window.StardustPark.setView({az: 0.35, pol: 1.0, rad: 21, tx: 0, ty: 4.4, tz: 2})", ap=False); time.sleep(0.6)
        shotp("v7_plaza_fountain.png")
        ev("window.StardustPark.setView({az: 0.45, pol: 1.05, rad: 16, tx: -17.5, ty: 3.2, tz: 12.5})", ap=False); time.sleep(0.6)
        shotp("v7_carousel.png")
        ev("window.StardustPark.setView({az: 0.3, pol: 1.02, rad: 21, tx: -13.4, ty: 7.4, tz: -9.2})", ap=False); time.sleep(0.6)
        shotp("v7_ferris.png")
        ev("window.StardustPark.setClock(1170)", ap=False); time.sleep(0.5)
        ev("window.StardustPark.setView({az: 0.2, pol: 1.05, rad: 24, tx: 15.5, ty: 3.6, tz: -4})", ap=False); time.sleep(0.6)
        shotp("v7_ghost_dusk.png")
        ev("window.StardustPark.setClock(600)", ap=False); time.sleep(0.4)
        ev("window.StardustPark.setView({az: 0.35, pol: 1.05, rad: 104, tx: 0, ty: 4, tz: 2})", ap=False); time.sleep(0.6)
        shotp("v7_day_overview.png")

        # 8) 手账 Markdown / JSON 含园区见闻
        md = ev("window.StardustPark.getMarkdown()")
        diary = ev("window.StardustPark.getDiary()")
        results["markdown_has_life"] = ("## 园区见闻" in md)
        results["diary_events"] = len(diary.get("parkEvents") or [])
        print("markdown life section:", results["markdown_has_life"], "| diary events:", results["diary_events"])

        # 9) 侧栏见闻 DOM
        results["aside_life"] = ev("({items: document.querySelectorAll('#lifeList .life-item').length, count: document.querySelector('#lifeCount').textContent, empty: getComputedStyle(document.querySelector('#lifeEmpty')).display})")
        print("aside life:", json.dumps(results["aside_life"], ensure_ascii=False))
        results["errors_after_load"] = errors[:]
        print("errors end:", errors)

        # 断言
        ok = True
        reasons = []
        if results["version"] != "3.0-3d": ok = False; reasons.append("version")
        if len(npcs) != 3 or {n["id"] for n in npcs} != {"steward", "vendor", "postman"}: ok = False; reasons.append("npcs")
        if len(events) < 2: ok = False; reasons.append("initial_events")
        if results["npc_moved_sum"] <= 0.3: ok = False; reasons.append("npc_moved")
        if results["last_bell"] != 18: ok = False; reasons.append("bell")
        if not show["active"] or show["events"] < 1: ok = False; reasons.append("show")
        if not all(results["umbrella"]): ok = False; reasons.append("umbrella")
        if not parade["active"] or len(parade["performers"]) != 2 or not all(p["visible"] for p in parade["performers"]): ok = False; reasons.append("parade")
        if parade2 == [{"x": p["x"], "z": p["z"]} for p in parade["performers"]]: ok = False; reasons.append("parade_move")
        if not results["markdown_has_life"] or results["diary_events"] < 1: ok = False; reasons.append("diary")
        if results["aside_life"]["items"] < 1: ok = False; reasons.append("aside")
        if errors: ok = False; reasons.append("errors")
        results["reasons"] = reasons
        print("RESULTS:", json.dumps(results, ensure_ascii=False, indent=1))
        print("V7 OK" if ok else "V7 FAIL: " + ",".join(reasons))
        sys.exit(0 if ok else 2)
finally:
    try: proc.terminate()
    except Exception: pass
