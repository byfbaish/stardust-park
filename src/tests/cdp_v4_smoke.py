# -*- coding: utf-8 -*-
import sys, os, json, time, base64, subprocess, tempfile
SCRIPTS = r"C:\Users\伯云飞\AppData\Local\Doubao\User Data\Default\.doubao\agent_mode\workspace\.skills\html\scripts"
sys.path.insert(0, SCRIPTS)
import shot
PAGE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "stardust-park-3d.html"))
OUT = os.path.join(os.environ["TEMP"], "park3d_v2")
os.makedirs(OUT, exist_ok=True)
W, H = 1440, 900
exec_path = shot._find_chromium_fallback()
port = shot._pick_free_port()
udd = tempfile.mkdtemp(prefix="park3d_cdp_")
flags = ["--headless=new","--force-device-scale-factor=1","--no-sandbox","--disable-dev-shm-usage","--hide-scrollbars",
 "--allow-file-access-from-files","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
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
        def ev(expr, timeout=120, ap=True):
            r = ws.call("Runtime.evaluate", {"expression":expr,"awaitPromise":ap,"returnByValue":True}, timeout=timeout)
            res = r.get("result") or {}
            if "exceptionDetails" in res:
                det=res["exceptionDetails"]; drain()
                raise RuntimeError("EVAL ERR: "+str((det.get("exception") or {}).get("description") or det.get("text"))[:900])
            drain(); return (res.get("result") or {}).get("value")
        def shotp(name):
            r = ws.call("Page.captureScreenshot", {"format":"png"}, timeout=90)
            open(os.path.join(OUT,name),"wb").write(base64.b64decode(r["result"]["data"]))
        ev("new Promise(r => { if (window.StardustPark && window.StardustPark.version) r(); else { window.addEventListener('stardustpark:ready', r, {once:true}); setTimeout(r, 8000); } })")
        print("version:", ev("window.StardustPark && window.StardustPark.version"))
        print("errors after load:", errors)
        time.sleep(1.5)
        shotp("v4_day_wide.png")
        print("stations:", ev("Object.keys(window.StardustPark ? {} : {})"));
        # 拉远全景
        ev("window.StardustPark.setView({az:0.55, pol:1.05, rad:88, tx:0, ty:4, tz:0})", ap=False)
        time.sleep(1.0); shotp("v4_overview.png")
        ev("window.StardustPark.setView({az:-0.9, pol:1.1, rad:60, tx:-26, ty:6, tz:-6})", ap=False)
        time.sleep(1.0); shotp("v4_coaster_day.png")
        ev("window.StardustPark.setView({az:0.6, pol:1.15, rad:55, tx:14, ty:4, tz:-3})", ap=False)
        time.sleep(1.0); shotp("v4_ghost_manor.png")
        ev("window.StardustPark.setView({az:1.0, pol:1.0, rad:50, tx:24, ty:3, tz:6})", ap=False)
        time.sleep(1.0); shotp("v4_lake.png")
        ev("window.StardustPark.setView({az:0.35, pol:1.08, rad:40, tx:-15, ty:3.5, tz:-18.5})", ap=False)
        time.sleep(1.0); shotp("v4_theater.png")
        ev("window.StardustPark.setView({az:0.2, pol:1.1, rad:50, tx:-24, ty:7, tz:16})", ap=False)
        time.sleep(1.0); shotp("v4_train_station.png")
        print("errors end smoke:", errors)
finally:
    try: proc.terminate(); proc.wait(timeout=3)
    except Exception:
        try: proc.kill()
        except Exception: pass
