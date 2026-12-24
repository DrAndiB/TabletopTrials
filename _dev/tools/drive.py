"""Drive one event of Tabletop Trials in Edge, with the script moving the clock.

usage:  python drive.py "test=1&event=<id>&quality=low" "<step>;;<step>..." [WIDTHxHEIGHT]
steps:  sim:<seconds>   move the clock on and draw one picture
        shot:<name>     save a picture to $TT_OUT/<name>.png (default ./out)
        js:<code>       run JavaScript in the page (window.__tt has game, stick, S, step(sec) and more)
        jsf:<file>      the same from a file, for example checks/bots.js
        wait:<ms>       wait in real time
example (win rates of three scripted players at four levels):
        python drive.py "test=1&event=sprint&quality=low" "jsf:checks/bots.js;;wait:300;;js:TABLE('sprint').join('\\n')"
env:    TT_BASE  address of the game (default http://localhost:8171/, see serve.py)
"""
import asyncio, sys, json, time, os
from playwright.async_api import async_playwright
BASE = os.environ.get('TT_BASE', 'http://localhost:8171/'); OUT = os.environ.get('TT_OUT', 'out')
async def main():
    q = sys.argv[1]; steps = sys.argv[2].split(';;')
    w, h = 412, 892
    if len(sys.argv) > 3: w, h = map(int, sys.argv[3].split('x'))
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(channel='msedge', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])
        c = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=float(os.environ.get('TT_DPR', '1')), has_touch=os.environ.get('TT_TOUCH', '1') == '1', is_mobile=os.environ.get('TT_TOUCH', '1') == '1')
        pg = await c.new_page(); pg.set_default_timeout(600000)
        logs = []
        pg.on('console', lambda m: logs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
        pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e} {getattr(e, "stack", "")}'))
        t0 = time.time()
        await pg.goto(f'{BASE}?{q}')
        if 'test=1' in q:
            try: await pg.wait_for_function('window.__tt && window.__tt.ready', timeout=45000)
            except Exception:
                for l in logs[:20]: print(l)
                sys.exit(1)
        else: await pg.wait_for_function('document.querySelector("#boot").classList.contains("done")', timeout=180000)
        print('ready', round(time.time() - t0, 1))
        for st in steps:
            kind, _, arg = st.partition(':')
            if kind == 'sim': await pg.evaluate(f'__tt.step({arg})')
            elif kind == 'shot': await pg.screenshot(path=os.path.join(OUT, f'{arg}.png')); print('shot', arg)
            elif kind == 'js': print('js', json.dumps(await pg.evaluate(arg), ensure_ascii=False)[:6000])
            elif kind == 'jsf':
                r = await pg.evaluate(open(arg, encoding='utf-8').read() + (chr(10) + ';0' if arg.endswith('bots.js') else ''))
                print('\n'.join(map(str, r)) if isinstance(r, list) else json.dumps(r, ensure_ascii=False)[:20000])
            elif kind == 'wait': await pg.wait_for_timeout(int(arg))
        for l in logs[:30]: print(l)
        await b.close()
sys.stdout.reconfigure(encoding='utf-8')
asyncio.run(main())
