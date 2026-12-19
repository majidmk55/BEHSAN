/* BEHSAN V7.6. Progressive enhancement for verified private preview pages.
   No booking, clinical advice, collection of personal data, or draft publication. */
(() => {
  'use strict';
  const main = document.querySelector('main#main');
  if (!main) return;
  const create = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const link = (href, title, cls = '') => {
    const a = create('a', cls, title);
    a.setAttribute('href', href);
    return a;
  };
  const makeCard = (title, body, href, action) => {
    const article = create('article', 'behsan-guide-card');
    const h = create('h3', '', title);
    article.append(h, create('p', '', body), link(href, action, 'behsan-card-action'));
    return article;
  };

  // Home: a transparent, educational three-step journey, never a request form.
  const hero = main.querySelector('.hero');
  if (document.body.classList.contains('home') && hero && !main.querySelector('.behsan-care-journey')) {
    const section = create('section', 'behsan-care-journey wrap');
    section.setAttribute('aria-labelledby', 'behsan-care-journey-title');
    const intro = create('div', 'behsan-section-intro');
    intro.append(create('span', 'behsan-eyebrow', 'راهنمای آشنایی با مراقبت در منزل'));
    const h2 = create('h2', '', 'چگونه مسیر مناسب را بشناسیم؟');
    h2.id = 'behsan-care-journey-title';
    intro.append(h2, create('p', '', 'این مراحل برای شناخت بخش‌های پیشنهادی سایت هستند؛ ثبت سفارش، پذیرش بیمار و ارائه خدمات در نسخه خصوصی فعال نیست.'));
    const steps = create('div', 'behsan-journey-grid');
    [
      ['۱', 'نیاز را مشخص کنید', 'موضوع مراقبت، زمان موردنظر و پرسش‌های خود را یادداشت کنید.', '/learn/tools/'],
      ['۲', 'بخش مناسب را بشناسید', 'در میان دسته‌های خدمات پیشنهادی و توضیح هر بخش جستجو کنید.', '/services/'],
      ['۳', 'اطلاعات را بررسی کنید', 'پیش از هر تصمیم درباره صلاحیت ارائه‌دهنده، مجوز و محدوده خدمت اطمینان حاصل کنید.', '/about/experts/'],
    ].forEach(([number, title, body, href]) => {
      const card = create('article', 'behsan-journey-step');
      card.append(create('span', 'behsan-step-number', number), create('h3', '', title), create('p', '', body), link(href, 'آشنایی بیشتر'));
      steps.append(card);
    });
    section.append(intro, steps);
    const access = main.querySelector('.home-quick-access');
    (access || hero).after(section);
  }

  // Dedicated service pages: topic-specific educational decision aids only.
  const services = {
    'مراقبت و پرستاری در منزل': ['نوع کمک مورد نیاز، ساعت‌های مورد انتظار و شرایط محیط خانه را مشخص کنید.', 'چه مدارک و صلاحیت‌هایی باید درباره نیروی مراقبت بررسی شود؟', 'چگونه جزئیات وظایف، زمان و مسئولیت‌ها پیش از شروع روشن می‌شود؟'],
    'مراقبت سالمندان': ['نیازهای روزمره سالمند، ترجیحات شخصی و ایمنی محیط را با خانواده مرور کنید.', 'چگونه توانایی انجام فعالیت‌های روزمره و نیاز به حمایت ارزیابی می‌شود؟', 'چه مواردی درباره ارتباط با خانواده و حفظ استقلال سالمند باید پرسیده شود؟'],
    'مراقبت پس از ترخیص': ['برگه ترخیص، داروهای تجویزشده و زمان پیگیری با تیم درمان را آماده کنید.', 'چه دستورهایی از سوی تیم درمان مکتوب شده است؟', 'در صورت بروز علامت هشدار، مسیر ارتباط با مرکز درمانی چیست؟'],
    'ویزیت پزشک در منزل': ['علت درخواست، سوابق مهم و فهرست داروها را برای مطرح کردن با پزشک آماده کنید.', 'صلاحیت حرفه‌ای و محدوده خدمات پزشک چگونه بررسی می‌شود؟', 'چه شرایطی نیازمند مراجعه فوری به مرکز درمانی است؟'],
    'مراقبت کودک': ['نیازهای روزانه کودک، برنامه خانواده و ملاحظات ایمنی را مشخص کنید.', 'چگونه تجربه و صلاحیت مراقب کودک سنجیده می‌شود؟', 'چه اطلاعاتی درباره حساسیت‌ها و راه تماس اضطراری لازم است؟'],
    'مراقبت زخم': ['نوع زخم و دستورهای کتبی درمان را در اختیار متخصص مسئول قرار دهید.', 'چه کسی باید نوع پانسمان و برنامه مراقبت را تعیین کند؟', 'در صورت تغییر وضعیت زخم چه مرجعی باید مطلع شود؟'],
    'فیزیوتراپی در منزل': ['هدف توان‌بخشی و هرگونه محدودیت حرکت را با متخصص درمان مطرح کنید.', 'برنامه درمان باید توسط چه فرد دارای صلاحیتی تعیین شود؟', 'چگونه پیشرفت و محدودیت‌های فعالیت پیگیری می‌شود؟'],
    'تزریقات در منزل': ['وجود نسخه معتبر و مشخصات دارو را پیش از هر اقدام با فرد مجاز بررسی کنید.', 'چه مجوز و مهارت بالینی برای این خدمت لازم است؟', 'در صورت واکنش نامطلوب چه راهکار اورژانسی تعریف شده است؟'],
    'خدمات ایرانیان خارج از کشور': ['نحوه هماهنگی با خانواده و فرد دریافت‌کننده مراقبت را روشن کنید.', 'چه روش‌هایی برای اطلاع‌رسانی با رعایت محرمانگی به خانواده وجود دارد؟', 'چه کسی تصمیمات درمانی را با رعایت رضایت فرد پیگیری می‌کند؟'],
  };
  const heading = main.querySelector('h1');
  const route = document.body.dataset.behsanRoute;
  const serviceRoutes = new Map([
    ['/services/home-care/', 'مراقبت و پرستاری در منزل'], ['/services/elderly/', 'مراقبت سالمندان'],
    ['/services/post-discharge/', 'مراقبت پس از ترخیص'], ['/services/doctor/', 'ویزیت پزشک در منزل'],
    ['/services/child/', 'مراقبت کودک'], ['/services/wound/', 'مراقبت زخم'],
    ['/services/physiotherapy/', 'فیزیوتراپی در منزل'], ['/services/injections/', 'تزریقات در منزل'],
    ['/services/expat/', 'خدمات ایرانیان خارج از کشور'],
  ]);
  const title = route !== undefined ? (serviceRoutes.get(route) || '') : (heading?.textContent?.trim() || '');
  if (Object.hasOwn(services, title) && !main.querySelector('.behsan-service-guide')) {
    const [context, question1, question2] = services[title];
    const section = create('section', 'wrap behsan-service-guide');
    section.setAttribute('aria-labelledby', 'behsan-service-guide-title');
    const h = create('h2', '', 'راهنمای بررسی این خدمت');
    h.id = 'behsan-service-guide-title';
    section.append(h, create('p', 'behsan-guide-disclosure', 'راهنمای عمومی و غیرتشخیصی — این صفحه به معنای تأیید ارائه خدمت توسط بهسان نیست.'));
    const grid = create('div', 'behsan-guide-grid');
    grid.append(
      makeCard('پیش از هماهنگی', context, '/learn/tools/', 'چک‌لیست هماهنگی'),
      makeCard('سؤالات مهم', 'سؤال‌هایی که می‌توانید پیش از تصمیم از ارائه‌دهنده بپرسید.', '/learn/faqs/', 'پرسش‌های متداول')
    );
    const details = create('details', 'behsan-service-questions');
    details.append(create('summary', '', 'دو پرسش پیشنهادی برای بررسی صلاحیت و ایمنی'));
    const ul = create('ul');
    [question1, question2].forEach(q => ul.append(create('li', '', q)));
    details.append(ul);
    section.append(grid, details);
    const content = main.querySelector('.catalog') || main.lastElementChild;
    if (content) content.after(section); else main.append(section);
  }

  // Academy overview: topic-first navigation inspired by evidence-backed health libraries.
  if ((route !== undefined ? route === '/learn/' : title === 'یادگیری و راهنماها') && !main.querySelector('.behsan-academy-pathways')) {
    const section = create('section', 'wrap behsan-academy-pathways');
    section.setAttribute('aria-labelledby', 'behsan-academy-title');
    const h = create('h2', '', 'موضوع موردنظر خود را انتخاب کنید');
    h.id = 'behsan-academy-title';
    const grid = create('div', 'behsan-guide-grid');
    grid.append(
      makeCard('دانش و آموزش عمومی', 'راهنماهای آموزشی با هدف افزایش آگاهی خانواده‌ها.', '/learn/public-education/', 'مشاهده آموزش‌ها'),
      makeCard('مقالات علمی', 'دسترسی به محتوای علمی پس از تکمیل بازبینی و تأیید انتشار.', '/learn/science/', 'رفتن به مقالات'),
      makeCard('اخبار پزشکی و دارویی', 'دسته‌بندی اخبار با تأکید بر تاریخ، منبع و اعتبار اطلاعات.', '/learn/news-drugs/', 'مشاهده اخبار'),
      makeCard('آموزش تصویری', 'دسترسی به ساختار پوسترها و اینفوگرافیک‌های سلامت.', '/learn/visual-education/', 'مشاهده آموزش تصویری')
    );
    section.append(h, create('p', 'behsan-guide-disclosure', 'محتوای تخصصی فقط پس از بازبینی پزشکی و تأیید منابع قابل انتشار است.'), grid);
    const libraryCta = create('div', 'behsan-library-cta');
    libraryCta.append(create('p', '', 'جستجوی یکپارچه مطالب واجد شرایط در CMS (فقط پیش‌نمایش خصوصی)'));
    libraryCta.append(link('/library', 'جستجو در کتابخانه مطالب بررسی‌شده', 'behsan-card-action'));
    section.append(libraryCta);
    const catalog = main.querySelector('.catalog');
    if (catalog) catalog.after(section); else main.append(section);
  }
})();

/* V8.2 — service discovery and provider-question readiness. Local DOM only. */
(() => {
  'use strict';
  const main = document.querySelector('main#main');
  if (!main) return;
  const homeCards = main.querySelector('.home-services');
  const route = document.body.dataset.behsanRoute;
  const serviceDirectory = route !== undefined ? route === '/services/' : main.querySelector('h1')?.textContent?.trim() === 'خدمات و مراقبت';
  if (!homeCards && !serviceDirectory) return;
  // Replace only untouched structural placeholders, never editor-authored copy.
  const descriptions = new Map([
    ['مراقبت و پرستاری در منزل', 'آشنایی با محدوده کمک‌های روزمره و پرسش‌های مربوط به صلاحیت نیروی مراقبت.'],
    ['مراقبت سالمندان', 'مرور موضوع استقلال، ترجیحات سالمند و هماهنگی خانواده با مراقب.'],
    ['مراقبت پس از ترخیص', 'آشنایی با هماهنگی پیگیری، دستورهای کتبی ترخیص و ارتباط با تیم درمان.'],
    ['ویزیت پزشک در منزل', 'شناخت پرسش‌های مربوط به صلاحیت پزشک، محدوده ویزیت و مسیر پیگیری.'],
    ['مراقبت کودک', 'مرور پرسش‌های خانواده درباره تجربه مراقب، برنامه روزانه و ایمنی.'],
    ['مراقبت زخم', 'آشنایی با نقش فرد متخصص و اهمیت هماهنگی با برنامه درمانی.'],
    ['فیزیوتراپی در منزل', 'شناخت موضوع توان‌بخشی، اهداف فعالیت و ارزیابی توسط متخصص.'],
    ['تزریقات در منزل', 'مرور پرسش‌های مربوط به نسخه، صلاحیت فرد انجام‌دهنده و محدوده خدمت.'],
    ['خدمات ایرانیان خارج از کشور', 'آشنایی با هماهنگی خانواده، رضایت فرد و محرمانگی اطلاع‌رسانی.'],
  ]);
  for (const card of homeCards?.querySelectorAll('.cards article') || []) {
    const title = card.querySelector('h3')?.textContent?.trim();
    const paragraph = card.querySelector('p');
    if (paragraph?.textContent?.trim() === 'محتوای این بخش پس از تأیید اطلاعات کسب‌وکار تکمیل می‌شود.' && descriptions.has(title)) {
      paragraph.textContent = descriptions.get(title);
    }
  }
  if (document.getElementById('behsan-care-readiness')) return;
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const panel = el('section', undefined, 'wrap behsan-readiness');
  panel.id = 'behsan-care-readiness';
  panel.setAttribute('aria-labelledby', 'behsan-readiness-title');
  const title = el('h2', 'پیش از انتخاب ارائه‌دهنده چه بپرسیم؟');
  title.id = 'behsan-readiness-title';
  panel.append(el('span', 'راهنمای تصمیم‌گیری خانواده', 'behsan-eyebrow'), title,
    el('p', 'این چک‌لیست فقط برای مرور پرسش‌هاست؛ علامت زدن به معنای تأیید صلاحیت، ایمنی یا ارائه خدمات نیست. هیچ اطلاعاتی ثبت یا ارسال نمی‌شود.'));
  const group = el('fieldset');
  group.append(el('legend', 'پرسش‌های مرورشده را علامت بزنید'));
  const grid = el('div', undefined, 'behsan-readiness-grid');
  const prompts = [
    ['صلاحیت و تجربه', 'مدارک حرفه‌ای و تجربه مرتبط چگونه بررسی می‌شوند؟'],
    ['هزینه و قرارداد', 'هزینه‌ها، موارد اضافی و قرارداد کتبی چگونه توضیح داده می‌شوند؟'],
    ['انتخاب مراقب', 'تناسب تجربه مراقب با نیاز فرد چگونه بررسی می‌شود؟'],
    ['زمان‌بندی', 'زمان حضور و نحوه اطلاع‌رسانی در صورت تأخیر چیست؟'],
    ['ارتباط و پیگیری', 'راه تماس با مسئول هماهنگی در ساعات مختلف چیست؟'],
    ['حریم خصوصی', 'هویت مراقب و محرمانگی اطلاعات و دسترسی به خانه چگونه مدیریت می‌شود؟'],
  ];
  const checks = prompts.map(([heading, question]) => {
    const label = el('label', undefined, 'behsan-readiness-card');
    const input = el('input'); input.type = 'checkbox'; input.autocomplete = 'off';
    const copy = el('span', undefined, 'behsan-readiness-copy');
    copy.append(el('strong', heading), el('span', question));
    label.append(input, copy); grid.append(label);
    return input;
  });
  group.append(grid); panel.append(group);
  const status = el('p', undefined, 'behsan-readiness-status'); status.setAttribute('role','status');
  const progress = el('progress'); progress.max = checks.length; progress.value = 0;
  progress.setAttribute('aria-label','تعداد پرسش‌های مرورشده');
  const reset = el('button', 'پاک کردن علامت‌ها', 'behsan-readiness-reset'); reset.type = 'button';
  const update = () => {
    const checked = checks.filter(input => input.checked).length;
    progress.value = checked;
    status.textContent = `${checked.toLocaleString('fa-IR')} از ${checks.length.toLocaleString('fa-IR')} پرسش مرور شده است.`;
  };
  checks.forEach(input => input.addEventListener('change', update));
  reset.addEventListener('click', () => { checks.forEach(input => {input.checked = false;}); update(); reset.focus(); });
  const controls = el('div', undefined, 'behsan-readiness-controls');
  controls.append(status, progress, reset); panel.append(controls);
  const source = el('p', 'الگوی عمومی پرسش‌ها از راهنمای NHS بریتانیا اقتباس شده است؛ مقررات و شرایط محلی ایران باید جداگانه بررسی شوند. ', 'behsan-readiness-source');
  const a = el('a', 'مشاهده منبع NHS');
  a.href = 'https://www.nhs.uk/social-care-and-support/care-services-equipment-and-care-homes/homecare/';
  a.rel = 'noopener noreferrer'; source.append(a); panel.append(source);
  const anchor = homeCards || main.querySelector('.catalog');
  if (anchor) anchor.after(panel); else main.append(panel);
  update();
})();

/* V8.3 — Academy discovery. Only navigates to existing gated library; never exposes drafts. */
(() => {
  'use strict';
  const main = document.querySelector('main#main');
  const route = document.body.dataset.behsanRoute;
  const titles = new Map([
    ['/learn/', 'یادگیری و راهنماها'], ['/learn/science/', 'مقالات علمی'],
    ['/learn/news-drugs/', 'اخبار و اطلاعات دارویی'], ['/learn/medical-news/', 'اخبار پزشکی'],
    ['/learn/science-news/', 'اخبار علمی'], ['/learn/drug-news/', 'اخبار دارویی'],
  ]);
  const title = route !== undefined ? titles.get(route) : main?.querySelector('h1')?.textContent?.trim();
  if (!main || document.getElementById('behsan-academy-gateway')) return;
  const paths = new Map([
    ['یادگیری و راهنماها', ['article', 'news']],
    ['مقالات علمی', ['article']],
    ['اخبار و اطلاعات دارویی', ['news']],
    ['اخبار پزشکی', ['news']],
    ['اخبار علمی', ['news']],
    ['اخبار دارویی', ['news']],
  ]);
  if (!paths.has(title)) return;
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const overview = title === 'یادگیری و راهنماها';
  if (overview) {
    const descriptions = new Map([
      ['مقالات علمی', 'آشنایی با ساختار پژوهش، منابع اصلی و محدودیت‌های شواهد علمی.'],
      ['آموزش عمومی', 'راهنماهای آموزشی برای شناخت موضوعات سلامت و مراقبت خانواده.'],
      ['ویدیوها', 'ساختار محتوای تصویری همراه با متن، زیرنویس و بررسی حقوق انتشار.'],
      ['پوسترها و اینفوگرافیک‌ها', 'آموزش بصری با ذکر منابع، توضیح جایگزین و بازبینی تخصصی.'],
      ['اخبار و اطلاعات دارویی', 'پیگیری دسته‌های خبر پزشکی، علمی و دارویی با توجه به تاریخ و منبع.'],
      ['رویدادها', 'شناخت ساختار اطلاع‌رسانی رویدادها و اطلاعات برگزارکننده.'],
      ['پرسش‌های متداول', 'آشنایی با پرسش‌های مربوط به هماهنگی مراقبت و محدوده خدمات.'],
      ['ابزارهای تعاملی', 'دسترسی به چک‌لیست‌های سازمان‌دهی امور بدون ثبت اطلاعات بیمار.'],
      ['خبرنامه', 'آشنایی با ساختار اطلاع‌رسانی دوره‌ای؛ عضویت و ارسال خبرنامه فعال نیست.'],
    ]);
    for (const card of main.querySelectorAll('.cards > article')) {
      const heading = card.querySelector('h2')?.textContent?.trim();
      const paragraph = card.querySelector('p');
      if (paragraph?.textContent?.trim() === 'مشاهده بخش و اطلاعات تکمیلی' && descriptions.has(heading)) {
        paragraph.textContent = descriptions.get(heading);
      }
    }
  }
  const panel = el('section', undefined, 'wrap behsan-academy-gateway');
  panel.id = 'behsan-academy-gateway';
  panel.setAttribute('aria-labelledby', 'behsan-academy-gateway-title');
  const heading = el('h2', 'دسترسی به کتابخانه مطالب بررسی‌شده');
  heading.id = 'behsan-academy-gateway-title';
  panel.append(el('span', 'آکادمی سلامت · پیش‌نمایش خصوصی', 'behsan-eyebrow'), heading,
    el('p', 'کتابخانه فقط مطالب واجد شرایط نمایش در محیط خصوصی را ارائه می‌کند. پیش‌نویس‌ها و مطالب دارای منابع نامعتبر در آن نمایش داده نمی‌شوند. ممکن است هنوز مطلب واجد شرایطی وجود نداشته باشد.'));
  const row = el('div', undefined, 'behsan-academy-gateway-links');
  for (const kind of paths.get(title)) {
    const label = kind === 'article' ? 'جستجوی مقالات علمی بررسی‌شده' : 'جستجوی همه اخبار پزشکی و دارویی بررسی‌شده';
    const a = el('a', label); a.href = '/library?kind=' + kind;
    row.append(a);
  }
  panel.append(row);
  panel.append(el('p', 'انتخاب این مسیر به معنای تأیید پزشکی یا انتشار عمومی نیست. در کتابخانه فقط فیلتر کلی مقاله و خبر در دسترس است.', 'behsan-academy-gateway-note'));
  const anchor = main.querySelector('.directory-filter') || main.querySelector('.catalog') || main.querySelector('.cards')?.closest('section');
  if (anchor) anchor.after(panel); else main.append(panel);
})();
