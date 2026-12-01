/* AeroAI prototype: local PDF text extraction and keyword retrieval only. */
const DB='aeroai-mi171e', STORE='documents';
let db;
const $=id=>document.getElementById(id);
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function allDocs(){return new Promise((resolve,reject)=>{const r=db.transaction(STORE).objectStore(STORE).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function saveDoc(doc){return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).put(doc);r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
function clearDocs(){return new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readwrite').objectStore(STORE).clear();r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function langOf(s){if(/[А-Яа-яЁё]/.test(s))return 'ru';if(/[پچژگکی]/.test(s)||/[اآبپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی]/.test(s))return 'fa';return 'en'}
async function extract(file){
 if(!window.pdfjsLib) throw new Error('کتابخانه PDF.js بارگذاری نشده است. یک‌بار با اینترنت صفحه را باز کن و دوباره تلاش کن.');
 pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
 const data=new Uint8Array(await file.arrayBuffer()); const pdf=await pdfjsLib.getDocument({data}).promise;
 const pages=[];
 for(let n=1;n<=pdf.numPages;n++){
   const page=await pdf.getPage(n);const content=await page.getTextContent();
   const text=content.items.map(x=>x.str).join(' ').replace(/\s+/g,' ').trim();
   pages.push({page:n,text});
   $('net').textContent=`پردازش ${n}/${pdf.numPages}`;
 }
 return pages;
}
async function renderLibrary(){
 const docs=await allDocs();$('count').textContent=`${docs.length} سند`;
 $('library').innerHTML=docs.length?docs.map(d=>`<div class="doc"><div class="docname">${esc(d.name)}</div><div class="docmeta">${d.pages.length} صفحه · ${new Date(d.added).toLocaleDateString('fa-IR')}</div></div>`).join(''):'<div class="empty">هنوز دفترچه‌ای اضافه نشده است.</div>';
}
$('pdf').addEventListener('change',async e=>{
 const files=[...e.target.files]; if(!files.length)return;
 for(const f of files){try{$('net').textContent='در حال استخراج…';const pages=await extract(f);await saveDoc({id:f.name+'_'+f.size,name:f.name,size:f.size,pages,added:Date.now()});}
 catch(err){alert(`${f.name}\n${err.message}`)}}
 $('net').textContent=navigator.onLine?'آماده':'آفلاین';await renderLibrary();e.target.value='';
});
function normalize(s){return s.toLocaleLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک')}
$('searchBtn').onclick=async()=>{
 const q=normalize($('query').value.trim());if(!q){$('results').innerHTML='<div class="empty">عبارت جست‌وجو را وارد کن.</div>';return}
 const terms=q.split(/\s+/).filter(x=>x.length>1),docs=await allDocs(),hits=[];
 for(const d of docs)for(const p of d.pages){const t=normalize(p.text);const score=terms.reduce((n,w)=>n+(t.split(w).length-1),0);if(score)hits.push({d,p,score})}
 hits.sort((a,b)=>b.score-a.score);
 $('results').innerHTML=hits.length?hits.slice(0,30).map(h=>{let i=normalize(h.p.text).indexOf(terms[0]);let start=Math.max(0,i-180),snip=h.p.text.slice(start,start+480);return `<div class="hit"><div class="hithead"><span>${esc(h.d.name)}</span><b>صفحه ${h.p.page} · تطابق ${h.score}</b></div><div class="snippet">${esc(snip)}${h.p.text.length>start+480?'…':''}</div></div>`}).join(''):'<div class="empty">موردی پیدا نشد. ممکن است PDF اسکن‌شده و فاقد متن قابل استخراج باشد.</div>';
};
$('query').addEventListener('keydown',e=>{if(e.key==='Enter')$('searchBtn').click()});
$('clear').onclick=async()=>{if(confirm('تمام دفترچه‌ها و متن‌های ذخیره‌شده از این مرورگر پاک شوند؟')){await clearDocs();await renderLibrary();$('results').innerHTML='<div class="empty">داده‌ها پاک شدند.</div>'}};
function status(){$('net').textContent=navigator.onLine?'آنلاین':'آفلاین'}window.addEventListener('online',status);window.addEventListener('offline',status);
(async()=>{db=await openDB();await renderLibrary();status();if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});})();
