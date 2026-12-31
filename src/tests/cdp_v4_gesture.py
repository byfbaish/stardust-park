# -*- coding: utf-8 -*-
import sys, os, json, time, base64, subprocess, tempfile
SCRIPTS = r"C:\Users\伯云飞\AppData\Local\Doubao\User Data\Default\.doubao\agent_mode\workspace\.skills\html\scripts"
sys.path.insert(0, SCRIPTS)
import shot
PAGE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "stardust-park-3d.html"))
OUT = os.path.join(os.environ["TEMP"], "park3d_v2")
W, H = 390, 844
exec_path = shot._find_chromium_fallback(); port = shot._pick_free_port(); udd = tempfile.mkdtemp(prefix="park3d_cdp_")
flags = ["--headless=new","--force-device-scale-factor=1","--no-sandbox","--disable-dev-shm-usage","--hide-scrollbars","--allow-file-access-from-files","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]
proc = subprocess.Popen([exec_path,*flags,f"--window-size={W},{H}",f"--remote-debugging-port={port}",f"--user-data-dir={udd}","about:blank"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
errors=[]
try:
    url = shot.to_url(PAGE); ws_url = shot._cdp_wait_target(port, timeout=10.0)
    with shot._WSClient(ws_url) as ws:
        ws.call("Page.enable"); ws.call("Runtime.enable"); ws.call("Log.enable")
        ws.call("Emulation.setDeviceMetricsOverride", {"width":W,"height":H,"deviceScaleFactor":1,"mobile":True})
        ws.call("Emulation.setTouchEmulationEnabled", {"enabled":True, "maxTouchPoints":5})
        ws.call("Page.navigate", {"url":url}); time.sleep(4.5)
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
                    errors.append("CONSOLE: "+" ".join(args)[:500])
        def ev(expr, timeout=60, ap=True):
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
        print("canvas rect:", ev("JSON.stringify(document.getElementById('gl').getBoundingClientRect())"))
        ev("window.StardustPark.setView({az:0.2,pol:1.25,rad:44})", ap=False); time.sleep(1.2)
        shotp("v4_mobile_day.png")
        # 单指拖
        print("single drag:", ev("""(function(){
          const c=document.getElementById('gl'); const R=c.getBoundingClientRect();
          function pe(t,id,x,y){ c.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:R.left+x,clientY:R.top+y,bubbles:true,cancelable:true,isPrimary:id===1})); }
          const b=window.StardustPark.setView({});
          pe('pointerdown',1,120,400); pe('pointermove',1,150,380); pe('pointermove',1,190,360); pe('pointerup',1,190,360);
          const a=window.StardustPark.setView({});
          return JSON.stringify({b:{az:+b.az.toFixed(3),pol:+b.pol.toFixed(3),rad:+b.rad.toFixed(2)}, a:{az:+a.az.toFixed(3),pol:+a.pol.toFixed(3),rad:+a.rad.toFixed(2)}});
        })()"""))
        # 双指捏合 + 双指拖动
        print("pinch+drag:", ev("""(function(){
          const c=document.getElementById('gl'); const R=c.getBoundingClientRect();
          function pe(t,id,x,y){ c.dispatchEvent(new PointerEvent(t,{pointerId:id,pointerType:'touch',clientX:R.left+x,clientY:R.top+y,bubbles:true,cancelable:true,isPrimary:id===1})); }
          const b=window.StardustPark.setView({});
          pe('pointerdown',1,120,420); pe('pointerdown',2,220,420);
          pe('pointermove',1,95,410); pe('pointermove',2,245,410);
          pe('pointermove',1,70,400); pe('pointermove',2,270,400);
          pe('pointerup',1,70,400); pe('pointerup',2,270,400);
          const a=window.StardustPark.setView({});
          return JSON.stringify({b:{az:+b.az.toFixed(3),pol:+b.pol.toFixed(3),rad:+b.rad.toFixed(2)}, a:{az:+a.az.toFixed(3),pol:+a.pol.toFixed(3),rad:+a.rad.toFixed(2)}});
        })()"""))
        time.sleep(0.6); shotp("v4_mobile_pinch.png")
        # 桌面鼠标拖动（mobile:false 模拟）
        ws.call("Emulation.setDeviceMetricsOverride", {"width":1440,"height":900,"deviceScaleFactor":1,"mobile":False}); time.sleep(0.8)
        print("mouse drag:", ev("""(function(){
          const c=document.getElementById('gl'); const R=c.getBoundingClientRect();
          function pe(t,x,y){ c.dispatchEvent(new PointerEvent(t,{pointerId:7,pointerType:'mouse',button:0,clientX:R.left+x,clientY:R.top+y,bubbles:true,cancelable:true,isPrimary:true})); }
          const b=window.StardustPark.setView({});
          pe('pointerdown',600,500); pe('pointermove',650,480); pe('pointermove',720,460); pe('pointerup',720,460);
          const a=window.StardustPark.setView({});
          return JSON.stringify({b:{az:+b.az.toFixed(3),pol:+b.pol.toFixed(3),rad:+b.rad.toFixed(2)}, a:{az:+a.az.toFixed(3),pol:+a.pol.toFixed(3),rad:+a.rad.toFixed(2)}});
        })()"""))
        # 滚轮缩放
        print("wheel:", ev("""(function(){
          const c=document.getElementById('gl');
          const b=window.StardustPark.setView({});
          c.dispatchEvent(new WheelEvent('wheel',{deltaY:-240, bubbles:true, cancelable:true}));
          const a=window.StardustPark.setView({});
          return JSON.stringify({beforeRad:+b.rad.toFixed(2), afterRad:+a.rad.toFixed(2)});
        })()"""))
        # 点击设施仍然有效（鼠标点售票亭）：先摆放视角后通过 getScreenPos 找坐标
        print("errors end:", errors)
finally:
    try: proc.terminate(); proc.wait(timeout=3)
    except Exception:
        try: proc.kill()
        except Exception: pass
