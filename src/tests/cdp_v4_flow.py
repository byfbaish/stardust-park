# -*- coding: utf-8 -*-
import sys, os, json, time, base64, subprocess, tempfile
SCRIPTS = r"C:\Users\伯云飞\AppData\Local\Doubao\User Data\Default\.doubao\agent_mode\workspace\.skills\html\scripts"
sys.path.insert(0, SCRIPTS)
import shot
PAGE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "stardust-park-3d.html"))
OUT = os.path.join(os.environ["TEMP"], "park3d_v2")
W, H = 1440, 900
exec_path = shot._find_chromium_fallback()
port = shot._pick_free_port()
udd = tempfile.mkdtemp(prefix="park3d_cdp_")
flags = ["--headless=new","--force-device-scale-factor=1","--no-sandbox","--disable-dev-shm-usage","--hide-scrollbars",
 "--allow-file-access-from-files","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist",
 "--autoplay-policy=no-user-gesture-required"]
proc = subprocess.Popen([exec_path,*flags,f"--window-size={W},{H}",f"--remote-debugging-port={port}",f"--user-data-dir={udd}","about:blank"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
errors=[]
try:
    url = shot.to_url(PAGE)
    ws_url = shot._cdp_wait_target(port, timeout=10.0)
    with shot._WSClient(ws_url) as ws:
        ws.call("Page.enable"); ws.call("Runtime.enable"); ws.call("Log.enable")
        ws.call("Emulation.setDeviceMetricsOverride", {"width":W,"height":H,"deviceScaleFactor":1,"mobile":False})
        ws.call("Page.navigate", {"url":url}); time.sleep(4.0)
        def drain():
            while True:
                e = ws.recv_event(timeout=0.02)
                if not e: break
                m = e.get("method")
                if m=="Runtime.exceptionThrown":
                    det=e.get("params",{}).get("exceptionDetails",{})
                    errors.append("PAGEERROR: "+str((det.get("exception") or {}).get("description") or det.get("text"))[:700])
                elif m=="Runtime.consoleAPICalled" and e.get("params",{}).get("type") in ("error","assert"):
                    args=[str(a.get("value") if a.get("value") is not None else a.get("description") or "") for a in e.get("params",{}).get("args",[])]
                    errors.append("CONSOLE: "+" ".join(args)[:700])
                elif m=="Log.entryAdded":
                    en=e.get("params",{}).get("entry",{})
                    if en.get("level")=="error": errors.append("LOG: "+str(en.get("text"))[:300])
        def ev(expr, timeout=180, ap=True):
            r = ws.call("Runtime.evaluate", {"expression":expr,"awaitPromise":ap,"returnByValue":True}, timeout=timeout)
            res = r.get("result") or {}
            if "exceptionDetails" in res:
                det=res["exceptionDetails"]; drain()
                raise RuntimeError("EVAL ERR: "+str((det.get("exception") or {}).get("description") or det.get("text"))[:900])
            drain(); return (res.get("result") or {}).get("value")
        def shotp(name):
            r = ws.call("Page.captureScreenshot", {"format":"png"}, timeout=90)
            open(os.path.join(OUT,name),"wb").write(base64.b64decode(r["result"]["data"]))
        def wait_sel(sel, secs=90):
            for _ in range(int(secs/0.25)):
                if ev("document.querySelector(%s) !== null" % json.dumps(sel)): return True
                time.sleep(0.25)
            return False
        def last_entry():
            d = ev("window.StardustPark.getDiary()")
            return (d["entries"][-1]["place"], d["entries"][-1]["text"][:90]) if d["entries"] else None
        ev("new Promise(r => { if (window.StardustPark && window.StardustPark.version) r(); else { window.addEventListener('stardustpark:ready', r, {once:true}); setTimeout(r, 8000); } })")
        print("version:", ev("window.StardustPark.version"), "errors:", errors)
        ev("window.StardustPark.newDay()", ap=False); time.sleep(0.5)
        shotp("v4_default_day.png")

        # 1) 过山车
        t0=time.time()
        ev("window.__p = window.StardustPark.goTo('coaster')", ap=False)
        ev("window.__p", timeout=200); print("coaster %.1fs" % (time.time()-t0), last_entry())
        # 2) 许愿湖（交互：输入愿望）
        ev("window.__p = window.StardustPark.goTo('lake')", ap=False)
        ok = wait_sel("#wishInput", 120)
        print("lake bar:", ok)
        if ok:
            ev("document.getElementById('wishInput').value='希望明年还能来星屑游乐园'; document.getElementById('wishGo').click()", ap=False)
        ev("window.__p", timeout=120); print("lake", last_entry()); print("wishes:", ev("JSON.stringify(window.StardustPark.getDiary().wishes)"))
        # 3) 甜品车（交互按钮）
        ev("window.__p = window.StardustPark.goTo('sweet')", ap=False)
        ok = wait_sel("#interactBar .opt", 120)
        print("sweet bar:", ok); ev("document.querySelector('#interactBar .opt').click()", ap=False)
        ev("window.__p", timeout=120); print("sweet", last_entry())
        # 4) 剧场
        ev("window.__p = window.StardustPark.goTo('theater')", ap=False)
        ok = wait_sel("#interactBar .opt", 120)
        print("theater bar:", ok)
        if ok: ev("document.querySelector('#interactBar .opt').click()", ap=False)
        time.sleep(2.2); shotp("v4_theater_show.png")
        ev("window.__p", timeout=120); print("theater", last_entry())
        # 5) 列车
        t0=time.time()
        ev("window.__p = window.StardustPark.goTo('train')", ap=False)
        ev("window.__p", timeout=240); print("train %.1fs" % (time.time()-t0), last_entry())
        # 6) 鬼屋关卡（自动模式，直接进入）
        ev("window.StardustPark.setClock(1230)", ap=False); time.sleep(0.6)
        ev("window.__g = window.StardustPark.ghost.enter(true)", ap=False)
        time.sleep(1.6)
        print("ghost hud shown:", ev("document.getElementById('ghostHud').classList.contains('show')"), "| hud:", ev("document.querySelector('#ghostHud .gh-room') && document.querySelector('#ghostHud .gh-room').textContent"))
        shotp("v4_ghost_ride1.png")
        time.sleep(4.5); shotp("v4_ghost_ride2.png")
        print("ghost hud mid:", ev("document.querySelector('#ghostHud .gh-room').textContent"), "|", ev("document.querySelector('#ghostHud .gh-stats').textContent"))
        ev("window.__g", timeout=180)
        print("ghost done; hud shown:", ev("document.getElementById('ghostHud').classList.contains('show')"))
        print("ghost entry:", last_entry())
        d = ev("window.StardustPark.getDiary()")
        print("souvenirs:", d["souvenirs"]); print("mysteries:", len(d["mysteries"]), "| mood:", d["mood"])
        time.sleep(0.8); shotp("v4_ghost_done.png")
        # 7) 游客去甜品车
        ev("window.StardustPark.setClock(600)", ap=False); time.sleep(0.4)
        ev("window.StardustPark.visitor.setPosition(-11, 6)", ap=False)
        ev("window.StardustPark.visitor.say('我是本地模型来的游客，来看看新开的甜品车。', {mood:3})", ap=False)
        time.sleep(0.5); shotp("v4_visitor.png")
        ev("window.__v = window.StardustPark.visitor.goTo('sweet')", ap=False)
        time.sleep(2.5)
        ev("var b=document.querySelector('#interactBar .opt'); if(b) b.click();", ap=False)
        ev("window.__v", timeout=120); print("visitor sweet:", last_entry())
        print("errors end:", errors)
finally:
    try: proc.terminate(); proc.wait(timeout=3)
    except Exception:
        try: proc.kill()
        except Exception: pass
