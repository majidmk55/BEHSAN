"""Independent browser tests of route-stable UI. No live database/HTTP claims."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys, os
root=Path(__file__).resolve().parents[2]
assets=root/'public/assets'; legacy=root/'private-templates/legacy-pages'
fixtures=Path(sys.argv[1]) if len(sys.argv)>1 else None
cases=[('/', 'home'),('/services/','directory'),('/learn/','academy'),('/learn/science/','article'),('/learn/news-drugs/','news'),('/learn/medical-news/','news'),('/learn/science-news/','news'),('/learn/drug-news/','news')]+[('/services/'+s+'/', 'service') for s in ('home-care','elderly','post-discharge','doctor','child','wound','physiotherapy','injections','expat')]+[('/about/','excluded')]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BEHSAN_CHROME_PATH', '/usr/bin/chromium'),args=['--no-sandbox'])
 n=0
 for width in (360,768,1440):
  page=b.new_page(viewport={'width':width,'height':920})
  page.route('**/*',lambda r:r.abort())
  for route,kind in cases:
   if fixtures: html=(fixtures/(route.replace('/','_')+'.html')).read_text()
   else: html=(legacy/route.lstrip('/')/'index.html').read_text()
   page.set_content(html,wait_until='domcontentloaded')
   if not fixtures: page.locator('body').evaluate('(e,r)=>e.dataset.behsanRoute=r',route)
   # Simulate edited headings including an unrelated page with a colliding title.
   page.locator('main h1').first.evaluate('(e,t)=>e.textContent=t','خدمات و مراقبت' if kind=='excluded' else 'عنوان جدید سردبیر')
   page.add_style_tag(path=str(assets/'style.css'))
   for name in ('nav.js','experience.js','care-explorer.js'): page.add_script_tag(path=str(assets/name))
   assert page.locator('main h1').first.inner_text()==('خدمات و مراقبت' if kind=='excluded' else 'عنوان جدید سردبیر')
   assert page.locator('.directory-filter').count()==int(kind in ('directory','academy')),(route,width,'directory')
   assert page.locator('#behsan-care-readiness').count()==int(kind in ('home','directory')),(route,width,'readiness')
   assert page.locator('#behsan-service-explorer').count()==int(kind in ('home','directory')),(route,width,'explorer')
   assert page.locator('.behsan-service-guide').count()==int(kind=='service'),(route,width,'guide')
   assert page.locator('.behsan-academy-pathways').count()==int(kind=='academy'),(route,width,'academy')
   gateway=page.locator('#behsan-academy-gateway')
   assert gateway.count()==int(kind in ('academy','article','news')),(route,width,'gateway')
   if gateway.count():
    expected={'/library?kind=article','/library?kind=news'} if kind=='academy' else {'/library?kind='+kind}
    assert set(gateway.locator('a').evaluate_all('(a)=>a.map(x=>x.getAttribute("href"))'))==expected
    gateway.locator('a').first.focus();assert gateway.locator('a').first.evaluate('(e)=>document.activeElement===e')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(route,width,'overflow')
   if fixtures and kind=='academy' and os.environ.get('BEHSAN_CAPTURE_DIR'):
    gateway.scroll_into_view_if_needed();gateway.screenshot(path=str(Path(os.environ['BEHSAN_CAPTURE_DIR'])/f'academy-{width}.png'))
   n+=1
  page.close()
 b.close()
 print(f'PASS: {n} route-stable browser scenarios across 3 viewports')
