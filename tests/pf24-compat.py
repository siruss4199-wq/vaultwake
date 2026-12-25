"""v0.24: the built game in real Firefox and in WebKit (WebKitGTK MiniBrowser, the engine family of
Safari; NOT Safari itself), through WebDriver (Selenium), with real mouse input.

  python tests/pf24-compat.py firefox|webkit [base=http://127.0.0.1:8080] [outdir]
  firefox: FIREFOX_BIN + GECKODRIVER (conda-forge firefox/geckodriver);  webkit: WebKitWebDriver + MiniBrowser
  (Ubuntu webkit2gtk-driver), under xvfb-run.  Needs site/ and dist/crazygames built.

Per frame (907x510, 1280x720, 390x844 portrait; 500x900 in Firefox): boots without errors, the layout it should have
(desktop job rack or portrait), board fully on screen, cells big enough, the objective card visible,
a real drag-merge with the mouse and a real tap on a producer change the game state. Then the
CrazyGames build: the real SDK (local mode) starts gameplay once.
"""
import json, os, sys, time
from selenium import webdriver
from selenium.webdriver.common.action_chains import ActionChains

ENGINE = sys.argv[1]
BASE = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:8080'
# v0.26: run against a deployed preview (game at the root, no CrazyGames build there): PF_WEB_PATH=/index.html PF_CG_PATH=skip
# PF_Q: extra query (e.g. cx=d); PF_EXPECT: the version the page must report
WEB_PATH = os.environ.get('PF_WEB_PATH', '/site/index.html'); CG_PATH = os.environ.get('PF_CG_PATH', '/dist/crazygames/index.html')
XQ = ('&' + os.environ['PF_Q']) if os.environ.get('PF_Q') else ''; EXPECT = os.environ.get('PF_EXPECT')
OUT = sys.argv[3] if len(sys.argv) > 3 else 'compat-' + ENGINE
os.makedirs(OUT, exist_ok=True)


def driver():
    if ENGINE == 'firefox':
        o = webdriver.FirefoxOptions(); o.add_argument('-headless'); o.binary_location = os.environ['FIREFOX_BIN']; o.set_preference('services.settings.server', 'http://127.0.0.1:9/')
        return webdriver.Firefox(options=o, service=webdriver.FirefoxService(executable_path=os.environ['GECKODRIVER']))
    o = webdriver.WebKitGTKOptions(); o.binary_location = os.environ.get('MINIBROWSER', '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser')
    o.add_argument('--automation')
    return webdriver.WebKitGTK(options=o, service=webdriver.WebKitGTKService(executable_path='/usr/bin/WebKitWebDriver'))


def viewport(d, w, h):
    d.set_window_size(w, h)
    for _ in range(4):
        iw, ih = d.execute_script('return [innerWidth, innerHeight]')
        if (iw, ih) == (w, h): break
        W, H = d.get_window_size().values()
        d.set_window_size(W + w - iw, H + h - ih)
    return d.execute_script('return [innerWidth, innerHeight]')


def wait(d, js, secs=25):
    t = time.time()
    while time.time() - t < secs:
        try:
            v = d.execute_script('return ' + js)
            if v: return v
        except Exception: pass
        time.sleep(0.25)
    raise AssertionError('timed out: ' + js)


def info(d):
    return d.execute_script('''
      const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
      const app = document.getElementById('app');
      return { wide: app.classList.contains('wide'), uiz: app.style.getPropertyValue('--uiz'), zoom: getComputedStyle(document.getElementById('guide')).zoom,
        cell: r('#grid .cell'), grid: r('#grid'), goal: r('#goal'), rail: r('#rail'), world: r('#world'), vw: innerWidth, vh: innerHeight,
        sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
        errors: (window.__pfBootErrors || []).concat((window.__pf5 && __pf5.funnel && __pf5.funnel.record.err || []).map(e => e.msg)),
        ua: navigator.userAgent };''')


def pair(d):
    # two equal parts on the board (the opening has two Planks), by cell index
    return d.execute_script('''const s = __pf5.state, seen = {};
      for (let i = 0; i < s.cells.length; i++) { const x = s.cells[i]; if (!x || x.k !== 'item' || x.t >= 7) continue; const k = x.c + x.t + (x.g ? 'g' : '');
        if (seen[k] != null) return [seen[k], i]; seen[k] = i; } return null;''')


def cell_center(d, i):
    return d.execute_script('const b = document.querySelector(`.cell[data-i="${arguments[0]}"]`).getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2];', i)


results, failed = [], 0
d = driver()
try:
    # Firefox will not make a window narrower than 500px: its portrait check is 500x900 (Gecko on phones is Firefox for Android, not this)
    for (w, h) in [(907, 510), (1280, 720), (500, 900) if ENGINE == 'firefox' else (390, 844)]:
        name = f'{w}x{h}'
        got = viewport(d, w, h)
        d.get(f'{BASE}{WEB_PATH}?debug&reset&seed=7{XQ}&t={time.time()}')
        wait(d, "window.__pf5 && document.querySelectorAll('#grid .cell').length === 63 && !document.getElementById('boot')")
        time.sleep(1.5)
        m = info(d); checks = []
        def ok(cond, what):
            checks.append(('ok ' if cond else 'FAIL ') + what)
            return cond
        # a desktop browser window has a minimum width (Firefox 500, WebKitGTK ~447): portrait then runs at the narrowest it allows
        ok(list(got) == [w, h] or (h > w and got[1] == h and got[0] < got[1]), f'viewport {got}')
        if EXPECT: v = d.execute_script('return [window.__pf5.C.VERSION, document.documentElement.dataset.cx || ""]'); ok(v[0] == EXPECT, f'version {v[0]} variant "{v[1]}"')
        ok(m['wide'] == (w > h), 'desktop job rack' if w > h else 'portrait layout')
        g = m['grid']; ok(g[0] >= 0 and g[1] >= 0 and g[0] + g[2] <= m['vw'] + 1 and g[1] + g[3] <= m['vh'] + 1, f'board on screen {g}')
        if m["cell"][2] < 36: first = m["cell"][2]; time.sleep(1.5); m = info(d); print("  note: cell was", first, "px, then", m["cell"][2])
        ok(m['cell'][2] >= (40 if w > h else 36), f"cell {m['cell'][2]}px")
        ok(m['goal'] is not None and m['goal'][3] > 20, 'objective card visible')
        ok(m['sw'] <= m['vw'] + 1 and m['sh'] <= m['vh'] + 1, 'no scrollbars')
        if w > h: ok(abs(float(m['zoom'] or 1) - float(m['uiz'] or 1)) < 0.01, f"UI scale applied (zoom {m['zoom']}, --uiz {m['uiz']})")
        # a real drag-merge with the mouse
        p = pair(d); merges0 = d.execute_script('return __pf5.state.stats.merges || 0')
        if ok(p is not None, 'a pair to merge'):
            a, b = cell_center(d, p[0]), cell_center(d, p[1])
            ActionChains(d).move_by_offset(0, 0).perform() if False else None
            ac = ActionChains(d, duration=120)
            ac.move_to_element_with_offset(d.find_element('css selector', 'body'), 0, 0)  # reset origin
            ac.reset_actions()
            body = d.find_element('css selector', 'body')
            bw, bh = d.execute_script('const b = document.body.getBoundingClientRect(); return [b.width, b.height]')
            ac = ActionChains(d, duration=150)
            ac.move_to_element_with_offset(body, int(a[0] - bw / 2), int(a[1] - bh / 2)).click_and_hold()
            ac.move_to_element_with_offset(body, int((a[0] + b[0]) / 2 - bw / 2), int((a[1] + b[1]) / 2 - bh / 2))
            ac.move_to_element_with_offset(body, int(b[0] - bw / 2), int(b[1] - bh / 2)).release().perform()
            time.sleep(1.2)
            ok(d.execute_script('return __pf5.state.stats.merges || 0') > merges0, 'mouse drag merged two parts')
        # a real click on a producer makes parts
        taps0 = d.execute_script('return __pf5.state.stats.taps || 0')
        gen = d.execute_script("const e = document.querySelector('#grid .cell.gen'); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]")
        body = d.find_element('css selector', 'body'); bw, bh = d.execute_script('const b = document.body.getBoundingClientRect(); return [b.width, b.height]')
        ActionChains(d).move_to_element_with_offset(body, int(gen[0] - bw / 2), int(gen[1] - bh / 2)).click().perform(); time.sleep(1.0)
        ok(d.execute_script('return __pf5.state.stats.taps || 0') > taps0, 'click on a producer made parts')
        m2 = info(d); ok(not m2['errors'], f"no errors {m2['errors']}")
        d.save_screenshot(os.path.join(OUT, f'{ENGINE}_{name}.png'))
        failed += sum(c.startswith('FAIL') for c in checks)
        results.append({'frame': name, 'checks': checks, 'cell': m['cell'][2], 'ua': m['ua']})
        print(name, *checks, sep='\n  ')
    # the CrazyGames build with the real SDK (local mode on 127.0.0.1)
    viewport(d, 907, 510)
    try:
        if CG_PATH == 'skip': raise LookupError
        d.get(f'{BASE}{CG_PATH}?debug&reset&seed=7{XQ}&t={time.time()}')
        wait(d, 'window.PFPlatform && PFPlatform.ready && PFPlatform.starts >= 1', 30); time.sleep(2)
        pi = d.execute_script('return JSON.parse(JSON.stringify(PFPlatform))')
        cg = [('ok ' if pi['starts'] == 1 else 'FAIL ') + f"CrazyGames SDK {pi['environment']}: gameplayStart x{pi['starts']}, data {pi['data']}"]
    except AssertionError as e:
        cg = ['FAIL CrazyGames build: ' + str(e)]
    except LookupError:
        cg = ['skipped: no CrazyGames build at this address']
    failed += sum(c.startswith('FAIL') for c in cg); print('crazygames', *cg, sep='\n  ')
    results.append({'frame': 'crazygames 907x510', 'checks': cg})
finally:
    d.quit()
json.dump(results, open(os.path.join(OUT, f'{ENGINE}.json'), 'w'), indent=1)
print(f'{ENGINE}: {"all checks passed" if not failed else str(failed) + " FAILED"}')
sys.exit(1 if failed else 0)
