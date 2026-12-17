from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME_PATH'],args=['--no-sandbox','--no-proxy-server'])
 p=b.new_page()
 p.set_default_timeout(6000)
 p.on('pageerror',lambda e:print(e))
 p.goto('http://127.0.0.1:5173/')
 p.wait_for_selector('.explore')
 assert p.locator('.brand').inner_text()=='اختبار'
 assert p.locator('html').get_attribute('data-theme')=='light'
 p.locator('.explore').click()
 p.wait_for_selector('.gridbox button')
 assert p.locator('.gridbox button').count()==4
 p.get_by_label('الصفحة التالية').click()
 p.wait_for_selector('.gridbox button')
 p.locator('.gridbox button').first.click()
 p.wait_for_selector('.counter')
 print(p.locator('.counter').inner_text())
 assert p.locator('.counter').inner_text()=='5 / 16'
 assert p.locator('.sharing a').count()==0
 p.reload();p.wait_for_selector('.counter')
 p.get_by_label('التالية',exact=True).click()
 p.wait_for_timeout(500)
 assert p.locator('.counter').inner_text()=='6 / 16'
 print('env config, pagination, refresh and deep navigation passed')
 b.close()
