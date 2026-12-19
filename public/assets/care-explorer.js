/* BEHSAN V7.7 — privacy-safe, non-clinical service directory explorer.
 * Does not record symptoms, collect data, recommend treatment or submit requests.
 */
(() => {
  'use strict';
  const main = document.querySelector('main#main');
  const title = main?.querySelector('h1')?.textContent?.trim();
  const route = document.body.dataset.behsanRoute;
  const eligible = route !== undefined ? ['/', '/services/'].includes(route) : (document.body.classList.contains('home') || title === 'خدمات و مراقبت');
  if (!main || document.querySelector('#behsan-service-explorer') || !eligible) return;

  const items = [
    ['مراقبت و پرستاری در منزل','دسته‌بندی نمونه برای شناخت موضوع مراقبت در منزل','home-care','elderly'],
    ['مراقبت سالمندان','آشنایی با نیازهای روزمره سالمندان و معیارهای انتخاب مراقب','elderly','elderly'],
    ['مراقبت پس از ترخیص','آشنایی با هماهنگی مراقبت پس از ترک مرکز درمانی','post-discharge','recovery'],
    ['ویزیت پزشک در منزل','پرسش‌های مهم درباره انتخاب پزشک و محدوده خدمت','doctor','clinical'],
    ['مراقبت کودک','راهنمای شناخت مراقبت کودک و بررسی صلاحیت مراقب','child','family'],
    ['مراقبت زخم','پرسش‌های ایمنی برای مراقبت زخم زیر نظر متخصص','wound','clinical'],
    ['فیزیوتراپی در منزل','آشنایی با توان‌بخشی و ارزیابی حرفه‌ای','physiotherapy','recovery'],
    ['تزریقات در منزل','پرسش‌های مهم درباره نسخه و صلاحیت فرد انجام‌دهنده','injections','clinical'],
    ['خدمات ایرانیان خارج از کشور','آشنایی با هماهنگی اطلاع‌رسانی با رعایت رضایت فرد','expat','family'],
  ];
  const el = (tag, className = '', text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const section = el('section', 'behsan-explorer wrap'); section.id = 'behsan-service-explorer';
  section.setAttribute('aria-labelledby', 'behsan-explorer-title');
  const intro = el('div', 'behsan-explorer-intro');
  const h = el('h2','', 'خدمات را براساس موضوع مرور کنید'); h.id = 'behsan-explorer-title';
  intro.append(el('span','behsan-eyebrow','راهنمای موضوعی خدمات'),h,
    el('p','', 'این بخش صرفاً مسیرهای پیشنهادی سایت را معرفی می‌کند؛ تأیید ارائه خدمات، مشاوره پزشکی و ثبت درخواست در آن انجام نمی‌شود.'));
  const controls = el('div','behsan-explorer-controls');
  const label = el('label','', 'جستجو در بخش‌های خدمات');
  const input = el('input'); input.type='search';input.id='behsan-explorer-query';input.maxLength=80;
  input.placeholder='نام خدمت یا موضوع';label.htmlFor=input.id;
  const field = el('div','behsan-explorer-search');field.append(label,input);
  const categories = el('div','behsan-explorer-categories');categories.setAttribute('role','group');categories.setAttribute('aria-label','دسته‌های خدمات');
  const groups = [['all','همه'],['elderly','مراقبت سالمندان'],['family','خانواده'],['recovery','توان‌بخشی و ترخیص'],['clinical','خدمات تخصصی']];
  const buttons = groups.map(([code,txt]) => {
    const button = el('button','behsan-filter-chip',txt);
    button.type = 'button';button.dataset.category=code;button.setAttribute('aria-pressed',String(code==='all'));
    categories.append(button);return button;
  });
  const reset = el('button','behsan-explorer-reset','پاک‌کردن فیلترها');reset.type='button';
  const status = el('p','behsan-explorer-status');status.id='behsan-service-count';status.setAttribute('role','status');
  controls.append(field,categories,reset,status);
  const results = el('div','behsan-explorer-grid');results.id='behsan-service-results';
  const cards = items.map(([name,desc,path,category]) => {
    const card = el('article','behsan-explorer-card');card.dataset.category=category;
    const header = el('h3');const a = el('a','',name);
    a.href=`/services/${path}/`;header.append(a);
    card.append(header,el('p','',desc),el('span','behsan-explorer-tag','معرفی ساختاری · تأییدنشده'));
    results.append(card);return {card,name,desc,category};
  });
  let current='all';
  const normal = (x) => x.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک')
    .replace(/[\u200c\u200d]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
  const update = () => {
    const terms=normal(input.value).split(' ').filter(Boolean);
    let visible=0;
    for (const {card,name,desc,category} of cards) {
      const searchable=normal(`${name} ${desc}`);
      const match=(current==='all'||category===current) && terms.every(term=>searchable.includes(term));
      card.hidden=!match;if(match)visible++;
    }
    status.textContent=visible?`${visible.toLocaleString('fa-IR')} بخش برای مرور`:'نتیجه‌ای یافت نشد؛ دسته یا عبارت دیگری انتخاب کنید.';
    buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.category===current)));
  };
  buttons.forEach(button=>button.addEventListener('click',()=>{current=button.dataset.category;update();}));
  input.addEventListener('input',update);
  reset.addEventListener('click',()=>{current='all';input.value='';update();input.focus();});
  section.append(intro,controls,results);
  const anchor = main.querySelector('.behsan-care-journey') || main.querySelector('.hero') || main.querySelector('.banner');
  if (anchor) anchor.after(section); else main.prepend(section);
  update();
})();
