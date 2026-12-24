"""Go through a whole Games or a Together session in real time, with touch, and save a picture of every screen.

usage:  python flow.py 412x892 out games|party      (run it from _dev/tools, with serve.py running)
"""
import asyncio, sys, os, json, time
from playwright.async_api import async_playwright
W,H = map(int, sys.argv[1].split('x')); OUT=sys.argv[2]; os.makedirs(OUT, exist_ok=True)
MODE = sys.argv[3] if len(sys.argv)>3 else 'games'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu'])
        c = await b.new_context(viewport={'width':W,'height':H}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = await c.new_page(); logs=[]
        pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error','warning') and 'X4122' not in m.text and 'GL_INVALID' not in m.text else None)
        pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        n=[0]
        async def shot(name): await pg.screenshot(path=f'{OUT}/{n[0]:02d}_{name}.png'); n[0]+=1
        t0=time.time(); await pg.goto('http://localhost:8171/?quality=medium')
        await pg.wait_for_function('window.__tt && __tt.screen()==="home"', timeout=60000); print('home after', round(time.time()-t0,1))
        await pg.wait_for_timeout(1200); await shot('home')
        await pg.evaluate(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'checks', 'bots.js'),encoding='utf-8').read()+';0'); await pg.evaluate('AUTO(0.04)')
        async def until(js, t=120): await pg.wait_for_function(js, timeout=t*1000)
        if MODE=='games' or MODE=='party':
            if MODE=='games': await pg.tap('#btn-games')
            else: await pg.tap('#btn-party'); await pg.wait_for_timeout(300); await shot('party'); await pg.tap('#party-n button[data-n="3"]'); await pg.tap('#btn-party-go')
            k=0
            while True:
                await until('__tt.screen()==="card" && document.querySelector("#card-go") || __tt.screen()==="result" || document.querySelector("#cine-cap.show")')
                scr = await pg.evaluate('__tt.screen()')
                if await pg.evaluate('!!document.querySelector("#cine-cap.show")'):
                    await pg.wait_for_timeout(2500); await shot('podium'); await pg.touchscreen.tap(W/2,H*0.8); await until('__tt.screen()==="result"'); await pg.wait_for_timeout(800); await shot('end'); break
                if scr=='card':
                    await pg.wait_for_timeout(400); await shot('card_'+await pg.evaluate('__tt.game.def.id')); t1=time.time(); await pg.tap('#card-go')
                    await until('__tt.screen()==="result"'); print(await pg.evaluate('__tt.game.def.id'), 'go to result', round(time.time()-t1,1), await pg.evaluate('document.querySelector("#res-title").textContent+" | "+document.querySelector("#res-line").textContent'))
                    await pg.wait_for_timeout(900); await shot('result')
                    await pg.tap('#res-main'); await pg.wait_for_timeout(300)
        for l in logs[:20]: print(l)
        await b.close()
sys.stdout.reconfigure(encoding='utf-8'); asyncio.run(main())
