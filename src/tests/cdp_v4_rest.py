# -*- coding: utf-8 -*-
import sys, os, json, time, base64, subprocess, tempfile
SCRIPTS = r"C:\Users\伯云飞\AppData\Local\Doubao\User Data\Default\.doubao\agent_mode\workspace\.skills\html\scripts"
sys.path.insert(0, SCRIPTS)
import shot
PAGE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "stardust-park-3d.html"))
OUT = os.path.join(os.environ["TEMP"], "park3d_v2")
W, H = 1000, 640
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
        ev("new Promise(r => { if (window.StardustPark && window.StardustPark.version) r(); else { window.addEventListener('stardustpark:ready', r, {once:true}); setTimeout(r, 8000); } })")
        print("version:", ev("window.StardustPark.version"), "errors:", errors)

        # ---------- 鬼屋自动通关 ----------
        ev("window.StardustPark.newDay()", ap=False); time.sleep(0.4)
        ev("window.StardustPark.setClock(1230)", ap=False); time.sleep(0.4)
        ev("window.__g = window.StardustPark.ghost.enter(true)", ap=False)
        got1 = got2 = False; last = None; t0 = time.time()
        while time.time() - t0 < 420:
            time.sleep(0.6)
            st = ev("JSON.stringify(window.StardustPark.ghost.status())")
            st = json.loads(st)
            if st != last: pass
            if st["alive"] > 0 and not got1:
                got1 = True; shotp("v4_ghost_ghost1.png"); print("ghost1 at", st)
            if st["wave"] >= 2 and st["alive"] > 0 and not got2:
                got2 = True; shotp("v4_ghost_ghost2.png"); print("ghost2 at", st)
            done = ev("window.__done === 1")
            if not ev("window.StardustPark.ghost.isActive()"):
                break
        print("ghost finished in %.0fs real; final status:" % (time.time()-t0), ev("JSON.stringify(window.StardustPark.ghost.status())"))
        print("ghost result:", ev("window.__g", timeout=30))
        d = ev("window.StardustPark.getDiary()")
        print("last entry:", json.dumps(d["entries"][-1], ensure_ascii=False)[:500])
        print("souvenirs:", d["souvenirs"], "| mysteries:", d["mysteries"], "| mood:", d["mood"], "| entries:", len(d["entries"]))
        time.sleep(0.8); shotp("v4_ghost_done.png")

        # ---------- 游客去甜品车 ----------
        ev("window.StardustPark.setClock(600)", ap=False); time.sleep(0.3)
        ev("window.StardustPark.visitor.setPosition(-11, 6)", ap=False)
        ev("window.StardustPark.visitor.say('我是本地模型来的游客，来看看新开的甜品车。', {mood:3})", ap=False)
        ev("window.__v = window.StardustPark.visitor.goTo('sweet')", ap=False)
        clicked = False
        for _ in range(300):
            time.sleep(0.4)
            if ev("document.querySelector('#interactBar .opt') !== null"):
                ev("document.querySelector('#interactBar .opt').click()", ap=False); clicked = True; break
        print("visitor sweet bar clicked:", clicked)
        ev("window.__v", timeout=120)
        dd = ev("window.StardustPark.getDiary()")
        ve = [e for e in dd["entries"] if e.get("actor") == "visitor"]
        print("visitor entries:", len(ve), "| last:", (ve[-1]["place"], ve[-1]["text"][:60]) if ve else None)

        # ---------- 手机尺寸 + 手势 ----------
        M = 390, 844
        ws.call("Emulation.setDeviceMetricsOverride", {"width":M[0],"height":M[1],"deviceScaleFactor":2,"mobile":True})
        time.sleep(1.0)
        print("mobile view:", ev("JSON.stringify(window.StardustPark.setView({az:0.2,pol:1.25,rad:44}))"))
        shotp("v4_mobile_day.png")
        # 单指拖
        res1 = ev("""(function(){
          const c=document.getElementById('gl');
          function pe(t,id,x,y){ c.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true,isPrimary:id===1})); }
          const b=window.StardustPark.setView();
          pe('pointerdown',1,120,500); pe('pointermove',1,150,480); pe('pointermove',1,190,460); pe('pointerup',1,190,460);
          const a=window.StardustPark.setView();
          return JSON.stringify({before:b, after:a});
        })()""")
        print("single drag:", res1)
        # 双指捏合 + 双指拖动
        res2 = ev("""(function(){
          const c=document.getElementById('gl');
          function pe(t,id,x,y){ c.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true,isPrimary:id===1})); }
          const b=window.StardustPark.setView();
          pe('pointerdown',1,120,480); pe('pointerdown',2,220,480);
          pe('pointermove',1,90,470); pe('pointermove',2,250,470);
          pe('pointermove',1,70,460); pe('pointermove',2,290,460);
          pe('pointerup',1,70,460); pe('pointerup',2,290,460);
          const a=window.StardustPark.setView();
          return JSON.stringify({before:b, after:a});
        })()""")
        print("pinch+drag:", res2)
        time.sleep(0.5); shotp("v4_mobile_pinch.png")
        print("errors end:", errors)
finally:
    try: proc.terminate(); proc.wait(timeout=3)
    except Exception:
        try: proc.kill()
        except Exception: pass
