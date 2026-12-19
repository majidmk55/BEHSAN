(() => {
 const items=[...document.querySelectorAll('#checklist input[type="checkbox"]')];
 const progress=document.querySelector('#progress'),reset=document.querySelector('#reset-list');
 if(!items.length||!progress||!reset)return;
 const meter=document.createElement('progress');meter.max=items.length;meter.setAttribute('aria-label','پیشرفت چک‌لیست');progress.after(meter);
 progress.setAttribute('role','status');
 const update=()=>{const n=items.filter(x=>x.checked).length;progress.textContent=n+' از '+items.length;meter.value=n;};
 items.forEach(x=>x.addEventListener('change',update));reset.addEventListener('click',()=>{items.forEach(x=>x.checked=false);update()});update();
})();
