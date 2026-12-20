import sys, time, json, os
# v0.24: the facilitator page (playtest.html) in Firefox / WebKitGTK: start a new player, the game loads at 907x510, the session file exports.
# Usage: python tests/pf24-playtest-compat.py firefox|webkit   (FIREFOX_BIN, GECKODRIVER for firefox; webkit under xvfb-run)
from selenium import webdriver
eng=sys.argv[1]; base='http://127.0.0.1:8080/site/playtest.html'
if eng=='firefox':
    o=webdriver.FirefoxOptions(); o.binary_location=os.environ['FIREFOX_BIN']; o.add_argument('-headless'); o.set_preference('services.settings.server','http://127.0.0.1:9/')
    d=webdriver.Firefox(options=o, service=webdriver.FirefoxService(os.environ['GECKODRIVER']))
else:
    o=webdriver.WebKitGTKOptions(); o.binary_location='/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'; o.add_argument('--automation')
    d=webdriver.WebKitGTK(options=o)
try:
    d.set_window_size(1200,800); d.get(base); time.sleep(1)
    d.find_element('id','who').send_keys('T02'); d.find_element('id','start').click()
    d.switch_to.alert.accept(); time.sleep(5)
    ok=d.execute_script("const w=document.getElementById('game').contentWindow; return {cells:w.document.querySelectorAll('.cell').length, json:!!(w.PFPlaytest&&w.PFPlaytest.export()), w:document.getElementById('game').offsetWidth, h:document.getElementById('game').offsetHeight}")
    j=json.loads(d.execute_script("return document.getElementById('game').contentWindow.PFPlaytest.export()"))
    print(eng, ok, 'summary' in j, j.get('funnel',[{}])[-1].get('lay'))
finally: d.quit()
