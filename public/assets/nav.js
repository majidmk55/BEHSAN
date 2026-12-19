(() => {
  const button = document.querySelector('.toggle');
  const nav = button && document.getElementById(button.getAttribute('aria-controls'));
  if (!button || !nav) return;
  const close = () => {
    nav.querySelectorAll('details[open]').forEach(detail => { detail.open = false; });
    nav.classList.remove('open');
    button.setAttribute('aria-expanded', 'false');
  };
  button.addEventListener('click', () => {
    if (nav.classList.contains('open')) close();
    else { nav.classList.add('open'); button.setAttribute('aria-expanded', 'true'); }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (!nav.contains(document.activeElement) && document.activeElement !== button) return;
    const detail = document.activeElement.closest('details[open]');
    if (detail && nav.contains(detail)) {
      detail.open = false;
      detail.querySelector('summary')?.focus();
    } else { close(); button.focus(); }
  });
  nav.querySelectorAll('details').forEach(detail => detail.addEventListener('toggle', () => {
    if (!detail.open) return;
    nav.querySelectorAll('details[open]').forEach(other => {
      if (other !== detail && !other.contains(detail) && !detail.contains(other)) other.open = false;
    });
  }));
  document.addEventListener('click', event => {
    if (event.target instanceof Element && !event.target.closest('header')) close();
  });
})();

// Progressive enhancement: a local section navigator, without altering verified templates.
(() => {
 const main=document.querySelector('main#main');
 if(!main || main.querySelector('.section-guide')) return;
 const headings=[...main.querySelectorAll('h2')].filter(h=>h.textContent.trim());
 if(headings.length<2)return;
 const guide=document.createElement('nav'); guide.className='section-guide'; guide.setAttribute('aria-label','راهنمای بخش‌های این صفحه');
 const title=document.createElement('strong');title.textContent='در این صفحه';guide.append(title);
 const links=document.createElement('ul');guide.append(links);
 headings.forEach((h,i)=>{if(!h.id){let id='behsan-section-'+(i+1);while(document.getElementById(id))id+='-x';h.id=id;}const li=document.createElement('li'),a=document.createElement('a');a.href='#'+encodeURIComponent(h.id);a.textContent=h.textContent.trim();li.append(a);links.append(li);});
 const first=main.firstElementChild; if(first)first.after(guide);else main.prepend(guide);
})();

// V7.4: filter the existing service and academy directories without changing source templates.
(() => {
 const main=document.querySelector('main#main'); if(!main||main.querySelector('.directory-filter'))return;
 const heading=main.querySelector('h1'); const route=document.body.dataset.behsanRoute;
 if(!heading || !(route !== undefined ? ['/services/','/learn/'].includes(route) : ['خدمات و مراقبت','یادگیری و راهنماها'].includes(heading.textContent.trim())))return;
 const cards=[...main.querySelectorAll('.cards > article, .cards > a.service-link')]; if(cards.length<3)return;
 const panel=document.createElement('div');panel.className='directory-filter';
 const label=document.createElement('label');label.textContent='یافتن بخش موردنظر';const input=document.createElement('input');input.type='search';input.placeholder='نام خدمت یا موضوع';label.append(input);
 const status=document.createElement('p');status.setAttribute('role','status');const reset=document.createElement('button');reset.type='button';reset.textContent='نمایش همه';panel.append(label,reset,status);
 cards[0].closest('.cards').before(panel);
 const norm=s=>s.normalize('NFKC').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200d]/g,' ').replace(/\s+/g,' ').trim();
 const update=()=>{const terms=norm(input.value).split(' ').filter(Boolean);let n=0;for(const card of cards){const match=terms.every(t=>norm(card.textContent).includes(t));card.hidden=!match;if(match)n++;}status.textContent=n?'تعداد بخش‌ها: '+n:'بخشی یافت نشد؛ عبارت دیگری وارد کنید.';};
 input.addEventListener('input',update);reset.addEventListener('click',()=>{input.value='';update();input.focus()});update();
})();

// V7.5: homepage quick access, using existing verified navigation destinations.
(() => {
 const hero=document.querySelector('body.home main#main .hero');
 if(!hero||document.querySelector('.home-quick-access'))return;
 const nav=document.createElement('nav');nav.className='wrap home-quick-access';nav.setAttribute('aria-label','دسترسی سریع به بخش‌های بهسان');
 const h=document.createElement('strong');h.className='quick-access-title';h.textContent='از کجا شروع کنیم؟';nav.append(h);
 const links=document.createElement('div');links.className='quick-access-grid';
 for(const [path,title,desc] of [['services/index.html','خدمات مراقبتی','آشنایی با بخش‌های پیشنهادی خدمات'],['learn/science/index.html','کتابخانه علمی','دسترسی به بخش مقالات علمی'],['learn/tools/index.html','ابزارهای سلامت','چک‌لیست و راهنماهای تعاملی'],['learn/news-drugs/index.html','اخبار سلامت','بخش اخبار پزشکی و دارویی']]){
 const a=document.createElement('a'),strong=document.createElement('strong'),span=document.createElement('span');a.href=path;strong.textContent=title;span.textContent=desc;a.append(strong,span);links.append(a);
 }nav.append(links);hero.after(nav);
})();

// V7.6: load self-hosted, read-only progressive enhancements on legacy pages.
(() => {
  if (!document.querySelector('main#main') || document.querySelector('script[data-behsan-experience]')) return;
  const script = document.createElement('script');
  script.src = '/assets/experience.js';
  script.defer = true;
  script.dataset.behsanExperience = 'v76';
  document.body.append(script);
})();

// V7.7: private no-submission service explorer, never modifies verified templates.
(() => {
  if (!document.querySelector('main#main') || document.querySelector('script[data-behsan-service-explorer]')) return;
  const script = document.createElement('script');
  script.src = '/assets/care-explorer.js';
  script.defer = true;
  script.dataset.behsanServiceExplorer = 'v77';
  document.body.append(script);
})();
