'use strict';
// Server authentication and versioned shared books; legacy IndexedDB stays untouched.
const $=id=>document.getElementById(id);
const entries=OCCASION_REGISTRY;
const art=[{date:'01/01/2026',title:'Tên tranh thứ nhất',message:'Lời nhắn dành cho bức tranh này.'},{date:'02/01/2026',title:'Tên tranh thứ hai',message:'Một kỷ niệm khác của chúng ta.'}];
const diary=[{left:'Đây là trang nhật kí mẫu.\n\nNhững câu chuyện nhỏ, những ngày bình thường và những điều muốn giữ lại.',right:'Mỗi trang sách là một phần kỷ niệm.\n\nNội dung thực tế sẽ được lấy từ dữ liệu đã giải mã.'},{left:'Trang nhật kí tiếp theo.\n\nMột ngày đáng nhớ...',right:'Những điều chưa kể.\n\nĐây chỉ là nội dung minh họa.'}];
const books={art,diary};for(const entry of entries){if(!books[entry.id])books[entry.id]=entry.initial?entry.initial():[entry.create()];}
function currentItems(){return books[entries[choice].id];}
const saveStates=new Map(entries.map(e=>[e.id,{dirty:false,revision:0,message:''}]));
const activeId=()=>entries[choice].id;
let saving=false,pendingPhotos=0;
function hasDirty(){return pendingPhotos>0||[...saveStates.values()].some(s=>s.dirty);}
function refreshStatus(){ $('saveStatus').textContent=screen==='book'?saveStates.get(activeId()).message:''; }
function status(message,id=activeId()){saveStates.get(id).message=message;refreshStatus();}
function changed(id=activeId()){const state=saveStates.get(id);state.dirty=true;state.revision++;status('Chưa lưu',id);}
window.addEventListener('beforeunload',e=>{if(hasDirty()){e.preventDefault();e.returnValue='';}});
let screen='login',choice=0,page=0;
let coverBusy=false,coverClosing=false,bookOpening=false;
function transitionBusy(){return coverClosing;}
function resumeMotion(){last=0;lastBackground=0;wakeRender();}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function motionAllowed(){return !paused&&!reducedMotion.matches;}
async function go(name){
 if(coverBusy||flipBusy||bookOpening&&name==='login'||(authBusy&&screen==='occasion'))return;
 if(screen==='book'&&name!=='book'){if(pendingPhotos){alert('Đang xử lý ảnh. Vui lòng thử lại sau.');return;}if(voiceBusy()){alert('Hãy dừng ghi âm trước khi rời trang.');return;}if(saving){alert('Đang lưu nội dung. Vui lòng thử lại sau khi lưu xong.');return;}const state=saveStates.get(activeId());if(state.dirty&&!confirm('Có thay đổi chưa lưu. Vẫn quay lại?'))return;if(!state.dirty)state.message='';releaseAudio();}if(name==='login'&&hasDirty()&&!confirm('Có thay đổi chưa lưu. Vẫn khóa lại?'))return;
 if(screen==='occasion'&&name==='login'){if(authBusy)return;authBusy=true;try{await ProAniAuth.logout();}catch(e){alert('Chưa thể khóa phiên trên máy chủ. Hãy thử lại.');return;}finally{authBusy=false;}clearSharedBooks();goImmediate('login');laptopWake.hidden=true;setLoginBootState('ready');shutDown(true);return;}
 const opening=screen==='occasion'&&name==='book',closing=screen==='book'&&name==='occasion';
 if((opening||closing)&&entries[choice].layout!=='wishes'&&motionAllowed()){
   coverBusy=true;coverClosing=closing;
   try{
     if(opening){goImmediate(name);await animateBookCover('open',entries[choice].name);}
     else{document.querySelectorAll('#book audio').forEach(a=>a.pause());await animateBookCover('close',entries[choice].name);goImmediate(name);}
   }finally{coverBusy=false;coverClosing=false;if(closing)resetBackground();else scheduleHeartLayout();resumeMotion();const target=opening?document.querySelector('.tool-back'):$('choice');target?.focus({preventScroll:true});}
 }else goImmediate(name);
}
function goImmediate(name){choiceEpoch++;choiceBusy=false;$('choice').disabled=false;$('choice').classList.remove('swap-out','swap-in');flipEpoch++;flipBusy=false;$('leftPage').inert=$('rightPage').inert=false;document.querySelectorAll('.flip-sheet').forEach(x=>x.remove());document.querySelector('.book-wrap').classList.remove('flipping');screen=name;document.body.dataset.screen=name;trail=[];conceal();document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id===name));if(name==='login'){resetLoginBoot();$('date').value='';renderSlots();}if(name==='occasion'){renderChoice();setTimeout(()=>{if(screen==='occasion'){getBooksReady().catch(()=>{});prepareBookMedia();warmSprites();}},100);}if(name==='book'){prepareBookMedia();renderBook();}refreshStatus();if(!coverClosing)resetBackground();last=0;clearLayer(tr);wakeRender();if(name==='book'&&!coverBusy)setTimeout(scheduleHeartLayout,400);requestAnimationFrame(()=>{if(coverBusy)return;const target=name==='login'?loginFocusTarget():name==='occasion'?$('choice'):name==='warning'?document.querySelector('#warning button'):document.querySelector('.tool-back');target?.focus({preventScroll:true});});}
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
let authStep='date';
function authNotice(message=''){const el=$('authStatus');el.textContent=message;el.hidden=!message;}
function pinWarning(show){$('authPinWarning').hidden=!show;password.setAttribute('aria-invalid',String(show));loginPanel.classList.toggle('pin-invalid',show);}
function setAuthStep(step){authStep=step;conceal();password.value='';pinWarning(false);authNotice();const pin=step==='pin';loginPanel.dataset.authStep=step;$('authAccount').hidden=!pin;$('authBack').hidden=!pin;password.maxLength=pin?6:8;password.pattern=pin?'[0-9]{6}':'[0-9]{8}';password.setAttribute('aria-label',pin?'Mã PIN riêng, 6 chữ số':'Ngày hai ta gặp nhau, 8 chữ số');$('authSubmit').textContent=pin?'Tiếp tục':'Log In';loginPanel.querySelector('h1').innerHTML=pin?'Xác nhận người dùng':'Mật khẩu chính là ngày 2 ta đã gặp nhau <span class="title-note">(gồm 8 số)</span>';}
$('authBack').onclick=()=>{if(!authBusy){setAuthStep('date');password.focus();}};
$('authUser').onchange=()=>{password.value='';conceal();pinWarning(false);authNotice();password.focus();};
$('unlock').addEventListener('submit',async e=>{e.preventDefault();if(loginBootState!=='ready'||authBusy)return;authBusy=true;$('authSubmit').disabled=true;$('authSubmit').setAttribute('aria-busy','true');$('authSubmit').textContent='Đang kiểm tra…';$('authUser').disabled=true;password.readOnly=true;const step=authStep,value=password.value;conceal();pinWarning(false);authNotice();try{if(step==='date'){await ProAniAuth.verifyDate(value);setAuthStep('pin');}else{
      await ProAniAuth.login($('authUser').value,value);
      password.value='';
      $('login').inert=true;
      const openOccasions=()=>{setAuthStep('date');go('occasion');};
      try{
        if(typeof playMemoryLink==='function')await playMemoryLink(openOccasions,motionAllowed);
        else openOccasions();
      }finally{$('login').inert=false;}
    }}catch(error){password.value='';if(error.status===401&&step==='date')triggerWrongPasswordFx();else if(error.status===401&&step==='pin')pinWarning(true);else if(error.status===409){setAuthStep('date');authNotice('Phiên xác nhận đã hết hạn. Nhập lại ngày gặp nhau.');}else authNotice(error.status===429?`Thử quá nhiều lần. Thử lại sau ${error.retryAfter||300} giây.`:'Không thể xác nhận. Kiểm tra kết nối và thử lại.');}finally{authBusy=false;$('authSubmit').removeAttribute('aria-busy');$('authSubmit').textContent=authStep==='pin'?'Tiếp tục':'Log In';$('authSubmit').disabled=false;$('authUser').disabled=false;password.readOnly=false;if(loginBootState==='ready'&&screen==='login')password.focus();}});

function renderChoice(){$('choiceIcon').textContent=entries[choice].icon;$('choiceName').textContent=entries[choice].name;$('dots').replaceChildren(...entries.map((_,i)=>{const s=document.createElement('span');if(i===choice)s.className='selected';return s;}));}
let choiceBusy=false,choiceEpoch=0;
function changeChoice(delta){if(coverBusy||choiceBusy||bookOpening||screen!=='occasion')return;const b=$('choice');const next=(choice+delta+entries.length)%entries.length;if(paused||reducedMotion.matches){choice=next;renderChoice();return;}choiceBusy=true;const token=++choiceEpoch;b.style.setProperty('--slide',delta>0?'38px':'-38px');b.classList.remove('switching','swap-in');b.classList.add('swap-out');b.disabled=true;setTimeout(()=>{if(token!==choiceEpoch)return;choice=next;renderChoice();b.classList.remove('swap-out');b.classList.add('swap-in');},135);setTimeout(()=>{if(token!==choiceEpoch)return;b.classList.remove('swap-out','swap-in');b.disabled=false;choiceBusy=false;resumeMotion();},380);}
$('prevChoice').onclick=()=>changeChoice(-1);$('nextChoice').onclick=()=>changeChoice(1);$('choice').onclick=async()=>{if(bookOpening||choiceBusy||screen!=='occasion')return;bookOpening=true;const id=activeId(),button=$('choice');button.disabled=true;const old=$('choiceName').textContent;$('choiceName').textContent='Đang mở…';try{await getBooksReady().catch(()=>{});await refreshSharedBook(id);if(screen!=='occasion'||id!==activeId())return;page=0;go('book');}catch(e){alert(e.status===401?'Phiên đăng nhập đã hết hạn. Hãy khóa lại và đăng nhập lại.':'Không tải được nội dung dùng chung. Thử lại.');}finally{bookOpening=false;button.disabled=false;if(screen==='occasion')renderChoice();else $('choiceName').textContent=old;}};
function element(tag,text,cls){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el;}
// Legacy IndexedDB is read only, used to initialize an empty shared book.
let db;
let booksReady;
const sharedRevisions=new Map();
const sharedBaselines=new Map();
const rowIds=new WeakMap();
function rowId(row){if(!rowIds.has(row)){const bytes=crypto.getRandomValues(new Uint8Array(16));rowIds.set(row,Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join(''));}return rowIds.get(row);}
function installSnapshot(id,result){
 sharedRevisions.set(id,result.revision);
 const baseline=new Map();sharedBaselines.set(id,baseline);
 if(result.rows===null){books[id]=structuredClone(localBooks?.[id]||originalBooks[id]);return;}
 if(!Array.isArray(result.pages)||result.pages.length!==result.rows.length)throw new Error('Invalid page metadata');
 result.pages.forEach((m,i)=>baseline.set(m.id,{version:m.version,row:JSON.stringify(result.rows[i])}));
 books[id]=decodeSharedRows(id,result.rows);result.pages.forEach((m,i)=>rowIds.set(books[id][i],m.id));
}
const originalBooks=structuredClone(books);
let localBooks=null;
async function encodeSharedRows(rows){
 const clone=structuredClone(rows);
 // Preserve existing stored bytes; only migrate legacy media when saving.
 async function convert(item,key){const v=item[key];if(v instanceof Blob)item[key]=await ProAniMedia.upload(v);else if(typeof v==='string'&&v.startsWith('data:'))item[key]=await ProAniMedia.upload(await (await fetch(v)).blob());}
 for(const row of clone){for(const key of ['original','drawing','audio'])await convert(row,key);for(const side of ['left','right'])if(row[side]&&typeof row[side]==='object')await convert(row[side],'image');}
 return clone;
}
function decodeSharedRows(id,rows){if(id==='wishes'&&(!Array.isArray(rows)||rows.length!==WISH_CORDS*WISH_SLOTS))throw new Error('Invalid wish slots');return rows;}
async function refreshSharedBook(id,force=false){
 const state=saveStates.get(id);if(state.dirty&&!force)return;
 const result=await ProAniAuth.getBook(id);installSnapshot(id,result);
 state.dirty=false;state.message=result.rows===null?(id==='wishes'?'':'Chưa có dữ liệu chung — Lưu để đưa lên server'):'Đã đồng bộ';
}
function clearSharedBooks(){sharedRevisions.clear();sharedBaselines.clear();for(const e of entries){books[e.id]=structuredClone(originalBooks[e.id]);const state=saveStates.get(e.id);state.dirty=false;state.message='';state.revision++;}}

function getBooksReady(){
 if(!booksReady)booksReady=new Promise((resolve,reject)=>{
  const r=indexedDB.open('proani-preview-v2',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('books');
  r.onsuccess=()=>{db=r.result;const q=db.transaction('books').objectStore('books').get('data');q.onsuccess=()=>{const v=q.result;if(v){localBooks={};for(const entry of entries){const rows=v[entry.id];if(!entry.initial&&Array.isArray(rows)&&rows.length)localBooks[entry.id]=rows;}}resolve();};q.onerror=()=>reject(q.error);};r.onerror=()=>reject(r.error);
 });
 return booksReady;
}
function prepareBookMedia(){for(const img of document.querySelectorAll('#book img[data-src]')){img.src=img.dataset.src;delete img.dataset.src;}}

async function save(){
 if(pendingPhotos){status('Đang xử lý ảnh…');return;}if(voiceBusy()){alert('Hãy dừng ghi âm trước khi lưu.');return;}if(coverBusy||flipBusy||saving)return;
 const id=activeId(),state=saveStates.get(id),revision=sharedRevisions.get(id),baseline=sharedBaselines.get(id);
 if(revision===undefined||!baseline){status('Chưa tải phiên bản server. Mở lại sách.',id);return;}
 if(id!=='wishes'&&revision===0&&!confirm('Đưa nội dung sách đang hiển thị lên dữ liệu dùng chung? Dữ liệu cũ trong trình duyệt vẫn được giữ.'))return;
 state.dirty=true;saving=true;document.querySelector('.book-wrap').inert=true;$('savePage').disabled=true;status('Đang đồng bộ…',id);
 try{
 const ids=books[id].map(rowId),currentId=ids[page],rows=books[id],ops=[];
 for(let i=0;i<rows.length;i++){const key=ids[i],before=baseline.get(key);if(!before||before.row!==JSON.stringify(rows[i])||rows[i].audio instanceof Blob){const [encoded]=await encodeSharedRows([rows[i]]);ops.push({id:key,version:before?.version||0,action:'put',row:encoded});}}
 for(const [key,before] of baseline)if(!ids.includes(key))ops.push({id:key,version:before.version,action:'delete'});
 const data={initialize:revision===0,ops};
 if(new Blob([JSON.stringify(data)]).size>6291456)throw Object.assign(new Error('Book too large'),{status:413});
 const result=await ProAniAuth.saveBook(id,data);
 const conflicts=result.conflicts||[];
 if(conflicts.length)alert('Có '+conflicts.length+' trang bị xung đột hoặc không thể xóa/thêm. Các trang hợp lệ đã được lưu. Bản mới nhất của những trang xung đột sẽ được tải lại.');
 installSnapshot(id,result);const next=books[id].findIndex(row=>rowId(row)===currentId);page=next<0?Math.min(page,books[id].length-1):next;
 state.dirty=false;status(conflicts.length?'Đã tải lại trang xung đột':'Đã lưu và đồng bộ',id);renderBook();
 }catch(e){if(e.status===409){alert('Cuốn sách vừa được khởi tạo hoặc phiên bản đã thay đổi. Phải tải bản chung mới nhất.');try{await refreshSharedBook(id,true);page=Math.min(page,books[id].length-1);renderBook();}catch{status('Không tải được bản mới. Nội dung chưa lưu vẫn còn.',id);}}else status(e.status===507?ProAniMedia.warning(e):e.status===413?'Dữ liệu hoặc file vượt giới hạn. Dữ liệu chưa bị xóa.':e.status===401?'Phiên hết hạn. Nội dung chưa lưu.':'Đồng bộ thất bại. Nội dung chưa lưu.',id);}
 finally{saving=false;document.querySelector('.book-wrap').inert=false;$('savePage').disabled=false;refreshStatus();}
}
function formatDateFieldValue(value){const d=String(value||'').replace(/[^0-9]/g,'').slice(0,8);return d.slice(0,2)+(d.length>=2?'/':'')+d.slice(2,4)+(d.length>=4?'/':'')+d.slice(4);}
function bindDateFieldMask(el,onChange){el.type='text';el.inputMode='numeric';el.autocomplete='off';function update(){const pos=el.selectionStart??el.value.length;const n=el.value.slice(0,pos).replace(/[^0-9]/g,'').length;const formatted=formatDateFieldValue(el.value);el.value=formatted;let caret=0,seen=0;while(caret<formatted.length&&seen<n){if(/\d/.test(formatted[caret]))seen++;caret++;}while(formatted[caret]==='/')caret++;el.setSelectionRange(caret,caret);onChange(formatted);}el.addEventListener('input',update);el.addEventListener('beforeinput',e=>{if(e.inputType!=='deleteContentBackward'||el.selectionStart!==el.selectionEnd)return;const p=el.selectionStart;if(p>1&&el.value[p-1]==='/'){e.preventDefault();el.value=el.value.slice(0,p-2)+el.value.slice(p);el.setSelectionRange(p-2,p-2);update();}});}
function edit(item,key,cls,label,multi=false){const id=activeId();const el=document.createElement(multi?'textarea':'input');el.className='editable '+cls;el.value=item[key]||'';const dateField=!multi&&cls.split(/\s+/).includes('date');if(dateField){el.setAttribute('aria-label',`${label} (dd/mm/yyyy)`);el.placeholder='dd/mm/yyyy';bindDateFieldMask(el,value=>{item[key]=value;changed(id);});}else{el.setAttribute('aria-label',label);el.placeholder=label;el.addEventListener('input',()=>{item[key]=el.value;changed(id);});}return el;}
const photoGenerations=new WeakMap();
function photoVersion(item,key){let m=photoGenerations.get(item);if(!m){m=new Map();photoGenerations.set(item,m);}const v=(m.get(key)||0)+1;m.set(key,v);return v;}
function photoCurrent(item,key,v){return photoGenerations.get(item)?.get(key)===v;}
function photo(item,key,label){
 const id=activeId(),wrapper=element('div','','photo-section'),box=element('div','','photo-box');wrapper.append(box);
 const input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg,image/webp';box.append(input);
 const pick=element('button',item[key]?'Đổi ảnh':label,'photo-trigger');pick.type='button';pick.onclick=e=>{e.stopPropagation();input.click();};
 if(item[key]){const img=document.createElement('img');img.decoding='async';img.src=item[key];img.alt=label;box.append(img);box.classList.add('has-image');box.tabIndex=0;box.setAttribute('role','button');box.setAttribute('aria-label','Xem ảnh chi tiết');box.onclick=e=>{if(!e.target.closest('button,input'))ProAniMedia.open(img);};box.onkeydown=e=>{if(e.target===box&&(e.key==='Enter'||e.key===' ')){e.preventDefault();ProAniMedia.open(img);}};
 const remove=element('button','×','remove-photo');remove.type='button';remove.title='Xóa ảnh';remove.setAttribute('aria-label','Xóa ảnh');remove.onclick=e=>{e.stopPropagation();if(!confirm('Xóa ảnh này?'))return;photoVersion(item,key);delete item[key];renderBook();changed(id);};box.append(remove);
 // Keep the original compact controls. Click opens viewer; Shift+click replaces image.
 box.title='Bấm để xem ảnh; Shift + bấm để đổi ảnh';box.onclick=e=>{if(e.target.closest('button,input'))return;if(e.shiftKey)input.click();else ProAniMedia.open(img);};box.onkeydown=e=>{if(e.target===box&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(e.shiftKey)input.click();else ProAniMedia.open(img);}};box.setAttribute('aria-label','Xem ảnh chi tiết; Shift + Enter để đổi ảnh');
 }else box.append(pick);
 input.onchange=async()=>{const f=input.files[0];if(!f)return;const version=photoVersion(item,key);pendingPhotos++;status('Đang tải ảnh gốc…',id);try{if(!['image/png','image/jpeg','image/webp'].includes(f.type))throw Object.assign(new Error('Invalid image'),{status:415});const url=await ProAniMedia.upload(f);if(!photoCurrent(item,key,version))return;item[key]=url;if(box.isConnected)renderBook();changed(id);}catch(e){if(photoCurrent(item,key,version)){const msg=ProAniMedia.warning(e);status(msg,id);alert(msg);}}finally{pendingPhotos--;input.value='';}};return wrapper;
}
function renderBook(){
 releaseAudio();
 const entry=entries[choice],items=currentItems(),left=$('leftPage'),right=$('rightPage');
 const wishes=entry.layout==='wishes';
 document.body.dataset.book=entry.layout;
 $('bookTitle').textContent=entry.name;
 $('pageCount').textContent=wishes?`${items.filter(wish=>wish.color).length} / ${items.length} trái tim`:`${page+1} / ${items.length}`;
 $('addPage').textContent=entry.addLabel;
 $('addPage').disabled=false;
 $('deletePage').disabled=items.length<=1;
 left.replaceChildren();right.replaceChildren();
 $('wishBoard').hidden=!wishes;
 if(wishes)renderWishTree(items,$('wishBoard'));
 else{
  $('wishBoard').replaceChildren();
  BOOK_RENDERERS[entry.layout](items[page],left,right);
  $('addPage').onclick=addBookPage;
 }
 $('prevPage').disabled=page===0;$('nextPage').disabled=page===items.length-1;
}
$('savePage').onclick=save;
$('deletePage').onclick=()=>{if(coverBusy||flipBusy||saving||pendingPhotos||voiceBusy()||screen!=='book'||activeId()==='wishes')return;const items=currentItems();if(items.length<=1){alert('Giữ lại ít nhất một trang. M có thể xóa nội dung trên trang này.');return;}if(!confirm('Xóa trang đang mở? Chỉ đồng bộ sau khi bấm Lưu.'))return;items.splice(page,1);page=Math.min(page,items.length-1);renderBook();changed();};
function addBookPage(){if(coverBusy||flipBusy||saving||pendingPhotos||voiceBusy()||screen!=='book')return;const items=currentItems();items.push(entries[choice].create());page=items.length-1;renderBook();changed();}
let flipBusy=false,flipEpoch=0;
function snapshotPage(el){const clone=el.cloneNode(true);clone.removeAttribute('id');
 const sources=el.querySelectorAll('input,textarea');clone.querySelectorAll('input,textarea').forEach((e,i)=>{const src=sources[i];if(src){if(e.type!=='file')e.value=src.value;e.scrollTop=src.scrollTop;}e.tabIndex=-1;});clone.querySelectorAll('audio').forEach(e=>e.remove());clone.querySelectorAll('button').forEach(e=>e.tabIndex=-1);clone.inert=true;
 // All occasions: rotate the wrapper, never the paper itself.
 // This keeps the normal page selectors (including :not(.flip-face)) active.
 {
  const layout=getComputedStyle(el),face=document.createElement('div');
  for(const name of ['width','height','box-sizing','grid-template-rows','grid-template-columns','grid-auto-rows','grid-auto-columns','grid-auto-flow','row-gap','column-gap','padding-top','padding-right','padding-bottom','padding-left','min-height','min-width','align-items','justify-items','align-content','justify-content'])clone.style.setProperty(name,layout.getPropertyValue(name),'important');
  clone.style.setProperty('margin','0','important');
  clone.style.setProperty('max-width','none','important');clone.style.setProperty('max-height','none','important');
  // Freeze the nested photo grid, not merely the paper's outer grid.
  for(const selector of ['.photo-section','.photo-box','.editable','.art-sticker-wrap','.album-meta-row','.voice-panel','.voice-symbol','.voice-wave-shell','.voice-wave-mic']){
   const originals=el.querySelectorAll(selector),copies=clone.querySelectorAll(selector);
   originals.forEach((node,i)=>{const cs=getComputedStyle(node),copy=copies[i];for(const name of ['width','height','box-sizing','grid-template-rows','grid-template-columns','min-width','min-height','max-width','max-height'])copy.style.setProperty(name,cs.getPropertyValue(name),'important');});
  }
  face.append(clone);face.inert=true;return face;
 }
}
function changePage(delta){
 if(coverBusy||flipBusy||saving||pendingPhotos||voiceBusy()||screen!=='book'||activeId()==='wishes')return;
 const count=currentItems().length,next=Math.max(0,Math.min(count-1,page+delta));
 if(next===page)return;
 if(!motionAllowed()){page=next;renderBook();return;}
 const wrap=document.querySelector('.book-wrap'),old=$(delta>0?'rightPage':'leftPage'),other=$(delta>0?'leftPage':'rightPage');
 const rect=old.getBoundingClientRect(),wr=wrap.getBoundingClientRect(),front=snapshotPage(old),back=snapshotPage(other);
 // Both faces show the current spread. Commit the next spread only after the turn.
 const sheet=element('div','','flip-sheet '+(delta>0?'next':'prev'));sheet.setAttribute('aria-hidden','true');sheet.inert=true;
 Object.assign(sheet.style,{left:(rect.left-wr.left)+'px',top:(rect.top-wr.top)+'px',width:rect.width+'px',height:rect.height+'px'});
 front.classList.add('flip-face');back.classList.add('flip-face','back');sheet.append(front,back);
 flipBusy=true;const token=++flipEpoch;wrap.append(sheet);wrap.classList.add('flipping');
 $('leftPage').inert=$('rightPage').inert=true;
 $('prevPage').disabled=$('nextPage').disabled=true;
 let timer;
 const finish=()=>{clearTimeout(timer);if(token!==flipEpoch||!flipBusy)return;sheet.remove();wrap.classList.remove('flipping');$('leftPage').inert=$('rightPage').inert=false;flipBusy=false;page=next;renderBook();resumeMotion();};
 sheet.addEventListener('animationend',e=>{if(e.target===sheet)finish();});
 timer=setTimeout(finish,1100);
}
$('prevPage').onclick=()=>changePage(-1);$('nextPage').onclick=()=>changePage(1);document.addEventListener('keydown',e=>{if(e.target.closest('dialog')||e.target.matches('input,textarea,[contenteditable]'))return;if(e.key==='ArrowLeft'){if(screen==='occasion')changeChoice(-1);else if(screen==='book')changePage(-1);}if(e.key==='ArrowRight'){if(screen==='occasion')changeChoice(1);else if(screen==='book')changePage(1);}if(e.key==='Escape'&&screen==='book')go('occasion');});
const bg=$('background').getContext('2d'),tr=$('trail').getContext('2d');let W,H,D,trail=[],rain=[],orbit=[],last=0,lastSpawn=0,raf=0;let paused=reducedMotion.matches;
let resizeFrame=0;
function resize(){const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio||1,1);if(w===W&&h===H&&d===D){scheduleHeartLayout();return;}W=w;H=h;D=d;for(const ctx of [bg,tr]){ctx.canvas.width=W*D;ctx.canvas.height=H*D;ctx.setTransform(D,0,0,D,0,0);}resetBackground();}
function scheduleResize(){if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize();});}
// Cached heart sprites: no per-particle Bezier construction or HSL parsing in the render loop.
const spriteCache=new Array(72);
function getHeartSprite(i){if(spriteCache[i])return spriteCache[i];const c=document.createElement('canvas');c.width=c.height=48;const g=c.getContext('2d');g.translate(24,24);g.scale(1.5,1.5);g.fillStyle=`hsl(${i*5} 83% 61%)`;g.beginPath();g.moveTo(0,8);g.bezierCurveTo(-18,-4,-8,-15,0,-6);g.bezierCurveTo(8,-15,18,-4,0,8);g.fill();return spriteCache[i]=c;}
// Occasion-only glossy sprites. Bake gradients and soft glow once, not per frame.
const rainSprites=new Array(72);
function getRainSprite(i){if(rainSprites[i])return rainSprites[i];const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d');const h=i*5;g.translate(48,48);g.beginPath();g.moveTo(0,24);g.bezierCurveTo(-57,-12,-24,-45,0,-19);g.bezierCurveTo(24,-45,57,-12,0,24);g.closePath();const fill=g.createLinearGradient(0,-30,0,28);fill.addColorStop(0,`hsl(${h} 89% 82%)`);fill.addColorStop(.48,`hsl(${h} 84% 67%)`);fill.addColorStop(1,`hsl(${h} 78% 59%)`);g.fillStyle=fill;g.shadowColor='rgba(255,255,255,.92)';g.shadowBlur=13;g.fill();g.shadowBlur=0;g.strokeStyle='rgba(255,255,255,.65)';g.lineWidth=1.6;g.stroke();return rainSprites[i]=c;}
let warmIndex=0,warming=false;
function warmSprites(){if(warming||warmIndex>=144||paused||document.hidden)return;warming=true;
 const schedule=()=>{if(typeof requestIdleCallback==='function')requestIdleCallback(batch,{timeout:300});else setTimeout(()=>batch(null),35);};
 function batch(deadline){if(paused||document.hidden||transitionBusy()||screen==='login'){warming=false;return;}let count=0;while(warmIndex<144&&count<4&&(count===0||!deadline||deadline.timeRemaining()>3)){if(warmIndex<72)getRainSprite(warmIndex);else getHeartSprite(warmIndex-72);warmIndex++;count++;}if(warmIndex<144)schedule();else warming=false;}
 schedule();
}
function drawRain(p){const x=p.x+Math.sin(p.y/100+p.phase)*12;const central=Math.abs(x-W/2)<Math.min(300,W*.24)&&Math.abs(p.y-H/2)<Math.min(260,H*.34);bg.globalAlpha=p.alpha*(central?.30:1);const n=p.size*1.45;bg.drawImage(getRainSprite(Math.floor(p.hue/5)%72),x-n/2,p.y-n/2,n,n);}
function heart(ctx,x,y,size,hue,alpha,angle=0){if(size<=0||alpha<=0)return;const n=size*1.6;/* A rotated square fits inside a circle of radius n; skip only fully offscreen sprites. */if(x+n<0||x-n>W||y+n<0||y-n>H)return;const c=Math.cos(angle),s=Math.sin(angle);ctx.setTransform(D*c,D*s,-D*s,D*c,D*x,D*y);ctx.globalAlpha=Math.min(1,alpha);ctx.drawImage(getHeartSprite(((Math.floor(hue/5)%72)+72)%72),-n/2,-n/2,n,n);}
function clearLayer(ctx){ctx.setTransform(D,0,0,D,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,W,H);}
const HEART_LAP=7, HEART_LIFE=12, HEART_FADE=3;
let pens=[],geometry=[],lastBackground=0,trailWasDrawn=false;
const curve=a=>[Math.sin(a)**3,13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)];
const curveTop=Math.max(...Array.from({length:1024},(_,i)=>curve(i*Math.PI*2/1024)[1]));
function layoutHearts(){if(screen!=='book'||coverClosing)return;const book=document.querySelector('.book-wrap').getBoundingClientRect();const badge=document.querySelector('.book-heading .zodiac-badge').getBoundingClientRect();const center=W/2;const sideSpace=Math.max(0,Math.min(book.left,W-book.right));const showSides=W>860&&sideSpace>=75;const sideWidth=Math.max(0,sideSpace*.70);const top=Math.max(20,badge.top+badge.height/2);const bottom=Math.max(top+180,Math.min(H-20,book.bottom+35));const centralWidth=Math.min(W-40,book.width+Math.min(100,sideSpace*.32));const sideHeight=Math.min(H*.35,sideWidth*.95);const sideY=Math.min(H-sideHeight/2-20,Math.max(sideHeight/2+20,book.top+book.height*.45));geometry=[{cx:center,width:centralWidth,top,bottom}];for(const [k,x] of [[1,sideSpace/2],[2,W-sideSpace/2]]){geometry[k]={cx:x,width:sideWidth,top:sideY-sideHeight*.42,bottom:sideY+sideHeight*.58};}geometry[1].visible=geometry[2].visible=showSides;for(const g of geometry){g.halfWidth=g.width/2;g.yScale=(g.bottom-g.top)/(curveTop+17);g.yOrigin=g.top+curveTop*g.yScale;}reconcileHeartPens();}
function resetBackground(){rain=[];orbit=[];pens=[];lastBackground=0;if(!W)return;if(paused||document.hidden){clearLayer(bg);return;}if(screen==='occasion'){const count=Math.round(Math.max(30,Math.min(70,56*W*H/(1440*850))));for(let i=0;i<count;i++){const depth=Math.random(),size=12+depth**2*44;rain.push({x:Math.random()*W,y:Math.random()*H,size,speed:13+depth*24,hue:Math.random()*360,alpha:.76+depth*.20,phase:Math.random()*6.28});}}if(screen==='book')layoutHearts();clearLayer(bg);}
function reconcileHeartPens(){if(screen!=='book'||paused||document.hidden)return;for(let k=0;k<3;k++){const visible=k===0||geometry[k]?.visible;const index=pens.findIndex(p=>p.k===k);if(!visible&&index!==-1){pens.splice(index,1);let live=0;for(const particle of orbit)if(particle.k!==k)orbit[live++]=particle;orbit.length=live;}if(visible&&index===-1){const p={k,phase:k*1.3,carry:0};pens.push(p);const rate=k===0?48:26;for(let i=0;i<rate*HEART_LAP;i++){const age=i/rate;emit(p,p.phase-age*2*Math.PI/HEART_LAP,age+.25);}}}}
function emit(p,a,age=0){const [hx,hy]=curve(a),theta=Math.random()*Math.PI*2,speed=.5+Math.random()*(p.k===0?2.6:1.8),vx=Math.cos(theta)*speed,vy=Math.sin(theta)*speed;orbit.push({hx,hy,x:vx*age,y:vy*age,vx,vy,age,size:(p.k===0?5:4.5)+Math.random()*(p.k===0?6:5),hue:Math.random()*85+a*180/Math.PI+720,k:p.k,angle:Math.random()*Math.PI*2,spin:(Math.random()-.5)*1.3});}
function wakeRender(){if(!raf&&!paused&&!document.hidden&&!transitionBusy()&&(screen==='occasion'||screen==='book'||trail.length))raf=requestAnimationFrame(loop);}
function loop(t){raf=0;if(paused||document.hidden||transitionBusy())return;const dt=last?Math.min((t-last)/1000,.1):0;last=t;const drawTrail=trail.length>0;if(drawTrail||trailWasDrawn)clearLayer(tr);trailWasDrawn=drawTrail;if((rain.length||pens.length)&&(!lastBackground||t-lastBackground>=(coverBusy||flipBusy?48:32))){const bdt=lastBackground?Math.min((t-lastBackground)/1000,.12):0;lastBackground=t;clearLayer(bg);for(const p of rain){p.y+=p.speed*bdt;p.hue=(p.hue+50*bdt)%360;if(p.y>H+45){p.y=-45;p.x=Math.random()*W;}drawRain(p);}
for(const p of pens){const old=p.phase;p.phase+=bdt*2*Math.PI/HEART_LAP;p.carry+=bdt*(p.k===0?48:26);const count=Math.floor(p.carry);p.carry-=count;for(let i=0;i<count;i++){const a=old+(p.phase-old)*(i+.5)/Math.max(1,count);emit(p,a);}}
let n=0;for(const p of orbit){p.age+=bdt;if(p.age>=HEART_LIFE)continue;orbit[n++]=p;p.x+=p.vx*bdt;p.y+=p.vy*bdt;p.angle+=p.spin*bdt;p.hue=(p.hue+45*bdt)%360;const g=geometry[p.k];if(!g||(p.k&& !g.visible))continue;const x=g.cx+p.hx*g.halfWidth+p.x,y=g.yOrigin-p.hy*g.yScale+p.y;const fade=Math.min(1,p.age/.2,(HEART_LIFE-p.age)/HEART_FADE);heart(bg,x,y,p.size*(.65+.35*fade),p.hue,.68*fade,p.angle);}orbit.length=n;bg.setTransform(D,0,0,D,0,0);bg.globalAlpha=1;}
let live=0;for(const p of trail)if(p.age<.78)trail[live++]=p;trail.length=live;for(const p of trail){p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt;p.hue=(p.hue+120*dt)%360;const f=Math.max(0,1-p.age/.78);heart(tr,p.x,p.y,p.size*(.5+.5*f),p.hue,.78*f,p.angle);}if(drawTrail){tr.setTransform(D,0,0,D,0,0);tr.globalAlpha=1;if(!trail.length){clearLayer(tr);trailWasDrawn=false;}}wakeRender();}
let layoutFrame=0;
function scheduleHeartLayout(){if(screen==='book'&&!coverClosing&&!layoutFrame)layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;layoutHearts();});}
window.addEventListener('scroll',scheduleHeartLayout,{passive:true});
const heartLayoutObserver=new ResizeObserver(scheduleHeartLayout);heartLayoutObserver.observe(document.querySelector('.book-wrap'));heartLayoutObserver.observe(document.querySelector('.book-heading'));
function sync(){document.body.classList.toggle('still',paused);if(raf)cancelAnimationFrame(raf);raf=0;last=0;lastBackground=0;clearLayer(bg);clearLayer(tr);trail=[];if(!paused&&!document.hidden){if((screen==='occasion'&&!rain.length)||(screen==='book'&&!pens.length))resetBackground();else if(screen==='book')layoutHearts();if(screen==='occasion'||screen==='book')warmSprites();}wakeRender();$('motion').textContent=paused?'Bật hiệu ứng':'Tắt hiệu ứng';$('motion').setAttribute('aria-pressed',String(paused));}
let lastX=-999,lastY=-999;
window.addEventListener('pointermove',e=>{if(screen==='login'||screen==='warning'||transitionBusy()||paused||document.hidden||e.pointerType==='touch')return;const t=performance.now();if(t-lastSpawn<56||Math.hypot(e.clientX-lastX,e.clientY-lastY)<10)return;lastSpawn=t;lastX=e.clientX;lastY=e.clientY;const batch=Math.random()<.5?3:4;for(let i=0;i<batch;i++){trail.push({x:e.clientX+(Math.random()-.5)*7,y:e.clientY+(Math.random()-.5)*7,vx:(Math.random()-.5)*32,vy:(Math.random()-.5)*32,age:0,size:6+Math.random()*4,hue:(t*.12+i*36)%360,angle:(Math.random()-.5)*1.2,spin:(Math.random()-.5)*2});}if(trail.length>56)trail.splice(0,trail.length-56);if(!raf)last=0;wakeRender();},{passive:true});$('motion').onclick=()=>{paused=!paused;sync();};document.addEventListener('visibilitychange',sync);window.addEventListener('resize',scheduleResize,{passive:true});resize();renderChoice();sync();

const password=$('date'),eyeToggle=$('peek'),laptopShell=$('laptopShell'),laptopWake=$('laptopWake'),powerButton=$('powerButton'),loginPanel=$('loginPanel'),bootScreen=$('bootScreen'),loginFailFx=$('loginFailFx');
let authBusy=false;
let loginBootState='closed',openTimer=0,powerTimer=0,eyeTimer=0,revealPassword=false,failTimer=0,powerQueued=false;
const burstAssets=Array.from({length:7},(_,i)=>{const img=new Image();img.src=`assets/media/ui/burst-${i}-opt.webp`;if(img.decode)img.decode().catch(()=>{});return img;});
function triggerWrongPasswordFx(){
 if(loginBootState!=='ready')return;
 if(!motionAllowed()){go('warning');return;}
 setLoginBootState('failed');conceal();
 const stage=laptopShell.parentElement, r=stage.getBoundingClientRect();
 const bounds=[...laptopShell.querySelectorAll('.pc-lid,.pc-deck')].map(part=>[part,part.getBoundingClientRect()]);
 const pieces=document.createElement('div');pieces.className='pc-fragments';
 for(const [part,b] of bounds){
 const rows=part.classList.contains('pc-lid')?5:3;
 for(let y=0;y<rows;y++)for(let x=0;x<9;x++){
 const f=document.createElement('i');const w=b.width/9,h=b.height/rows;
 f.style.cssText=`left:${b.left-r.left+x*w}px;top:${b.top-r.top+y*h}px;width:${w+1}px;height:${h+1}px;--dx:${(x-4)*65+(Math.random()-.5)*100}px;--dy:${-100-Math.random()*240+y*40}px;--rot:${(Math.random()-.5)*650}deg;--fall:${100+Math.random()*180}px;--piece:${['#755466','#bb91a8','#e9cbdc','#f9e6ed','#483440'][Math.floor(Math.random()*5)]}`;
 f.className=part.classList.contains('pc-lid')?(x===0||x===8||y===0||y===rows-1?'shard-bezel':'shard-glass'):(y===0||y===1?'shard-keyboard':'shard-metal');f.style.setProperty('--shape',`polygon(0 ${Math.random()*23}%,${75+Math.random()*25}% 0,100% ${60+Math.random()*35}%,${Math.random()*30}% 100%)`);pieces.append(f);}}
 // Distinct components share the existing fragment timeline.
 const deck=bounds.find(([part])=>part.classList.contains('pc-deck'))[1];
 for(let j=0;j<24;j++){const f=element('i','',`component shard-${['wire','chip','board','key','capacitor','ribbon'][j%6]}`);const x=deck.left-r.left+deck.width*(.2+Math.random()*.6),y=deck.top-r.top+deck.height*Math.random();f.style.cssText=`left:${x}px;top:${y}px;--dx:${(Math.random()-.5)*820}px;--dy:${-130-Math.random()*330}px;--rot:${(Math.random()-.5)*850}deg;--fall:${160+Math.random()*230}px`;pieces.append(f);}
 loginFailFx.append(pieces);const sprite=loginFailFx.querySelector('.burst-sprite');const start=performance.now();const sizes=[85,175,290,440,440,390,320];function animateBurst(now){if(loginBootState!=='failed')return;const i=Math.max(0,Math.min(6,Math.floor((now-start)/100)));if(sprite.dataset.frame!==String(i)){sprite.dataset.frame=String(i);sprite.src=burstAssets[i].src;sprite.style.width=`min(${sizes[i]}px,75vw)`;}if(now-start<700)requestAnimationFrame(animateBurst);else sprite.style.opacity='0';}sprite.dataset.frame='0';sprite.src=burstAssets[0].src;sprite.style.width=`min(${sizes[0]}px,75vw)`;sprite.style.opacity='1';loginFailFx.hidden=false;loginFailFx.classList.add('play');laptopShell.classList.add('explode');requestAnimationFrame(animateBurst);
 failTimer=setTimeout(()=>{loginFailFx.hidden=true;loginFailFx.classList.remove('play');pieces.remove();go('warning');},1000);
}
function setLoginBootState(state){if(state!=='opening')powerButton.classList.remove('power-queued');if(state!=='powering')powerButton.removeAttribute('aria-busy');loginBootState=state;laptopShell.dataset.state=state;}
function loginFocusTarget(){return loginBootState==='ready'?password:loginBootState==='open'?powerButton:laptopWake;}
function renderSlots(){} // Native input owns the actual caret and selection.
function conceal(){clearTimeout(eyeTimer);revealPassword=false;password.type='password';eyeToggle.dataset.eye='closed';eyeToggle.setAttribute('aria-pressed','false');eyeToggle.setAttribute('aria-label','Hiện mật khẩu');}
function resetLoginBoot(){setAuthStep('date');powerQueued=false;clearTimeout(openTimer);clearTimeout(powerTimer);clearTimeout(failTimer);conceal();setLoginBootState('closed');powerButton.setAttribute('aria-label','Bật nguồn laptop');loginPanel.hidden=true;bootScreen.hidden=true;loginFailFx.hidden=true;loginFailFx.classList.remove('play');loginFailFx.querySelectorAll('.pc-fragments').forEach(e=>e.remove());laptopWake.hidden=false;laptopWake.disabled=false;powerButton.disabled=true;password.value='';laptopShell.classList.remove('explode');}
laptopWake.onclick=()=>{if(loginBootState!=='closed')return;setLoginBootState('opening');const bootImage=bootScreen.querySelector('img');if(bootImage?.decode)bootImage.decode().catch(()=>{});laptopWake.hidden=true;powerButton.disabled=false;openTimer=setTimeout(()=>{if(loginBootState!=='opening')return;setLoginBootState('open');if(powerQueued){powerQueued=false;startPower();}else powerButton.focus({preventScroll:true});},motionAllowed()?1000:0);};
function shutDown(animated=false){setAuthStep('date');powerQueued=false;clearTimeout(powerTimer);conceal();password.value='';loginPanel.hidden=true;bootScreen.hidden=true;const finish=()=>{if(animated&&motionAllowed()&&loginBootState!=='shutting-down')return;bootScreen.hidden=true;bootScreen.classList.remove('shutdown');bootScreen.querySelector('.boot-text').textContent='Đang khởi động...';setLoginBootState('open');powerButton.disabled=false;powerButton.setAttribute('aria-label','Bật nguồn laptop');powerButton.focus({preventScroll:true});};if(animated&&motionAllowed()){setLoginBootState('shutting-down');powerButton.disabled=true;bootScreen.querySelector('.boot-text').textContent='Shutting down…';bootScreen.classList.add('shutdown');bootScreen.hidden=false;powerTimer=setTimeout(finish,1000);}else finish();}
function startPower(){
 if(loginBootState!=='open')return;
 clearTimeout(powerTimer);powerQueued=false;setLoginBootState('powering');powerButton.disabled=false;
 powerButton.setAttribute('aria-label','Đang khởi động laptop');powerButton.setAttribute('aria-busy','true');
 loginPanel.hidden=true;bootScreen.classList.remove('shutdown');bootScreen.hidden=false;
 const finish=()=>{if(loginBootState!=='powering')return;setLoginBootState('ready');loginPanel.hidden=false;bootScreen.hidden=true;powerButton.setAttribute('aria-label','Tắt nguồn laptop');password.focus({preventScroll:true});};
 // Give the power feedback a paint before starting the short boot interval.
 // CSRF preparation remains mandatory in auth.js for every authenticated POST.
 const motion=motionAllowed();
 const ready=()=>{if(loginBootState!=='powering')return;finish();requestAnimationFrame(()=>{setTimeout(()=>{if(screen==='login'&&loginBootState==='ready'){try{Promise.resolve(ProAniAuth.prepare()).catch(()=>{});}catch{}}},0);});};
 powerTimer=setTimeout(ready,motion?650:0);
}
powerButton.onclick=()=>{if(authBusy)return;switch(loginBootState){case 'opening':powerQueued=true;powerButton.classList.add('power-queued');break;case 'open':startPower();break;case 'ready':shutDown(true);break;default:break;}};
$('foldLaptop').onclick=()=>{if(authBusy)return;if(!['open','ready','powering'].includes(loginBootState))return;shutDown();setLoginBootState('closing');powerButton.disabled=true;openTimer=setTimeout(()=>{resetLoginBoot();laptopWake.focus();},motionAllowed()?1000:0);};
password.addEventListener('input',()=>{const pos=password.selectionStart;const before=password.value;password.value=before.replace(/[^0-9]/g,'').slice(0,password.maxLength);pinWarning(false);const n=before.slice(0,pos).replace(/[^0-9]/g,'').length;password.setSelectionRange(n,n);});
eyeToggle.onclick=()=>{const a=password.selectionStart,b=password.selectionEnd;if(revealPassword){conceal();}else{revealPassword=true;password.type='text';eyeToggle.dataset.eye='spin';eyeToggle.setAttribute('aria-pressed','true');eyeToggle.setAttribute('aria-label','Ẩn mật khẩu');eyeTimer=setTimeout(()=>{if(revealPassword)eyeToggle.dataset.eye='madara';},motionAllowed()?1000:0);}password.focus();password.setSelectionRange(a,b);};
const keyMap=new Map();const rows=[['Esc','F1','F2','F3','F4','F5','F6','F7','F8','F9','F10','F11','F12','Delete'],['`','1','2','3','4','5','6','7','8','9','0','-','=','Backspace'],['Tab','Q','W','E','R','T','Y','U','I','O','P','[',']','\\'],['CapsLock','A','S','D','F','G','H','J','K','L',';',"'",'Enter'],['Shift','Z','X','C','V','B','N','M',',','.','/','Shift'],['Control','Fn','Alt','Space','Alt','Control','←','↑','↓','→']];
for(const row of rows){const r=element('div','','pc-key-row');for(const k of row){const btn=element('button',k==='Space'?'':k,'pc-key');btn.type='button';btn.tabIndex=-1;btn.dataset.key=k;btn.setAttribute('aria-label',k);if(k==='Space')btn.classList.add('space');if(k.length>1)btn.classList.add('wide');const normalized=k.toLowerCase();if(!keyMap.has(normalized))keyMap.set(normalized,[]);keyMap.get(normalized).push(btn);btn.addEventListener('pointerdown',e=>e.preventDefault());btn.onclick=()=>{if(loginBootState!=='ready'||authBusy)return;btn.classList.add('lit');setTimeout(()=>btn.classList.remove('lit'),140);password.focus();if(k==='Enter'){$('unlock').requestSubmit();return;}const a=password.selectionStart,b=password.selectionEnd;if(k==='Backspace')password.setRangeText('',a===b?Math.max(0,a-1):a,b,'end');else if(/^[0-9]$/.test(k)&&password.value.length-(b-a)<password.maxLength)password.setRangeText(k,a,b,'end');else return;password.dispatchEvent(new Event('input'));};r.append(btn);}$('keyboardGrid').append(r);}
function keyLight(e,on){if(screen!=='login'||loginBootState==='closed')return;const k=({Escape:'esc',' ':'space',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓'})[e.key]||e.key.toLowerCase();for(const btn of keyMap.get(k)||[])btn.classList.toggle('lit',on);}
window.addEventListener('keydown',e=>keyLight(e,true));window.addEventListener('keyup',e=>keyLight(e,false));window.addEventListener('blur',()=>{for(const btn of document.querySelectorAll('.pc-key.lit'))btn.classList.remove('lit');conceal();});resetLoginBoot();
const arrow='<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#fff9"/><path d="M25 12 12 24 25 36V29H36V19H25Z" fill="currentColor" stroke="currentColor" stroke-linejoin="round" stroke-width="2"/></svg>';for(const id of ['prevChoice','nextChoice','prevPage','nextPage']){$(id).innerHTML=arrow;if(id.startsWith('next'))$(id).querySelector('svg').style.transform='rotate(180deg)';}document.querySelector('.back-icon').innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="#fff" stroke-width="4"/><path d="m23 15-9 9 9 9m11-18-9 9 9 9" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';document.body.dataset.screen='login';

// Explicit, read-only local profiling. No loop or data collection until sample() is called.
window.ProAniPerf=Object.freeze({sample(duration=5000){
 duration=Math.min(10000,Math.max(1000,Number(duration)||5000));
 if(document.hidden)return Promise.reject(new Error('Keep the tab visible while measuring'));
 return new Promise((resolve,reject)=>{
  let first=0,previous=0,frame=0;const times=[];const screenAtStart=screen;
  const stop=()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);};
  const visibility=()=>{if(document.hidden){stop();reject(new Error('Tab hidden; measure again'));}};
  const tick=t=>{if(!first)first=t;if(previous)times.push(t-previous);previous=t;
   if(t-first<duration){frame=requestAnimationFrame(tick);return;}stop();
   const sorted=times.slice().sort((a,b)=>a-b),mean=times.reduce((a,b)=>a+b,0)/Math.max(1,times.length);
   resolve({screen:screenAtStart,screenAtEnd:screen,samples:times.length,averageFrameMs:+mean.toFixed(2),p95FrameMs:+(sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)]||0).toFixed(2),framesOver50ms:times.filter(x=>x>50).length,callbackFPS:Math.round(1000/Math.max(.001,mean)),canvasDPR:D,heartParticles:orbit.length,rainParticles:rain.length});
  };document.addEventListener('visibilitychange',visibility);frame=requestAnimationFrame(tick);
 });
}});
