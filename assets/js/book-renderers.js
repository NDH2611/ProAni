'use strict';
// Renderers share the book navigation, storage and save-state contract.
const BOOK_RENDERERS=Object.freeze({
 art(a,left,right){left.append(edit(a,'date','date','Ngày vẽ'),photo(a,'original','Ảnh gốc'),artSticker());right.append(edit(a,'title','title','Tên tranh'),photo(a,'drawing','Tranh theo ảnh'),edit(a,'message','message','Lời nhắn',true));},
 diary(a,left,right){left.append(element('div','Hòa','date diary-person'),edit(a,'left','diary-text','Nội dung trang trái',true));right.append(element('div','Hương','date diary-person'),edit(a,'right','diary-text','Nội dung trang phải',true));},
 album(a,left,right){for(const [item,el] of [[a.left,left],[a.right,right]]){const meta=element('div','','album-meta-row');meta.append(edit(item,'title','title album-title','Tên ảnh'),albumDate(item));el.append(meta,photo(item,'image','Ảnh kỷ niệm'),edit(item,'description','message','Mô tả ngắn về bức ảnh',true));}},
 voice(a,left,right){renderVoice(a,left,right);}
});

function artSticker(){
 const wrap=element('div','','art-sticker-wrap');
 const img=document.createElement('img');
 img.src='assets/media/ui/owl-sticker-cut-opt.webp';
 img.alt='Sticker cú mèo cầm sách';
 img.className='art-sticker';
 img.loading='lazy';
 img.decoding='async';
 wrap.append(img);
 return wrap;
}

// A text mask keeps DD/MM/YYYY consistent across browsers and locales.
function formatAlbumDate(value){const d=String(value).replace(/[^0-9]/g,'').slice(0,8);return d.slice(0,2)+(d.length>=2?'/':'')+d.slice(2,4)+(d.length>=4?'/':'')+d.slice(4);}
function albumDate(item){
 const id=activeId(),el=document.createElement('input');el.type='text';el.className='editable date album-date';el.inputMode='numeric';el.placeholder='dd/mm/yyyy';el.autocomplete='off';el.setAttribute('aria-label','Ngày chụp (dd/mm/yyyy)');el.value=item.date||'';
 function update(){const pos=el.selectionStart??el.value.length;const n=el.value.slice(0,pos).replace(/[^0-9]/g,'').length;const formatted=formatAlbumDate(el.value);el.value=formatted;let caret=0,seen=0;while(caret<formatted.length&&seen<n){if(/\d/.test(formatted[caret]))seen++;caret++;}while(formatted[caret]==='/')caret++;el.setSelectionRange(caret,caret);item.date=formatted;changed(id);}
 el.addEventListener('input',update);
 el.addEventListener('beforeinput',e=>{if(e.inputType!=='deleteContentBackward'||el.selectionStart!==el.selectionEnd)return;const p=el.selectionStart;if(p>1&&el.value[p-1]==='/'){e.preventDefault();el.value=el.value.slice(0,p-2)+el.value.slice(p);el.setSelectionRange(p-2,p-2);update();}});
 return el;
}
let recording=null, audioUrls=[];
function releaseAudio(){for(const audio of document.querySelectorAll('#book audio')){audio.pause();audio.removeAttribute('src');audio.load();}for(const url of audioUrls)URL.revokeObjectURL(url);audioUrls=[];}
function voiceBusy(){return recording!==null;}
function renderVoice(item,left,right){
 const id=activeId();
 const composer=element('div','','voice-panel');
 const player=element('div','','voice-panel voice-player');
 const defaultAuthor='Lời nhắn gửi của cả 2';
 item.author=item.author||defaultAuthor;
 left.append(composer);right.append(player);
 composer.append(element('h2','Lời nhắn','voice-heading'),edit(item,'title','title','Tên lời nhắn'));
 const author=document.createElement('select');
 author.className='editable voice-target';
 author.setAttribute('aria-label','Người nhận lời nhắn');
 for(const label of [defaultAuthor,'Hòa','Hương']){const o=element('option',label);o.value=label;author.append(o);}
 author.value=item.author;
 author.onchange=()=>{item.author=author.value;changed(id);renderBook();};
 composer.append(author,edit(item,'note','message','Một lời nhắn nhỏ…',true));
 const controls=element('div','','voice-actions');const record=element('button','Ghi âm','quiet');const stop=element('button','Dừng ghi âm','quiet');stop.disabled=true;const upload=element('button','Tải âm thanh lên','quiet');const input=document.createElement('input');input.type='file';input.accept='audio/*';input.hidden=true;const info=element('p','Ghi âm tối đa 2 phút hoặc tải file tối đa 100 MiB.','voice-info');info.setAttribute('role','status');controls.append(record,stop,upload,input);composer.append(controls,info);
 const symbol=element('div','','voice-symbol');const headphones=document.createElement('img');headphones.src='assets/media/ui/voice-headphones-opt.webp';headphones.alt='Biểu tượng tai nghe';headphones.loading='lazy';headphones.decoding='async';symbol.append(headphones);
 player.append(symbol);
 player.append(element('p',item.title||'Lời nhắn của chúng ta','voice-title'),element('p',[item.author||defaultAuthor,item.date||''].filter(Boolean).join(' · '),'voice-info'));
 if(item.audio instanceof Blob||ProAniMedia.isRef(item.audio)||typeof item.audio==='string'&&item.audio.startsWith('data:audio/')){
  const url=item.audio instanceof Blob?URL.createObjectURL(item.audio):item.audio;if(item.audio instanceof Blob)audioUrls.push(url);
  const audio=document.createElement('audio');audio.className='voice-native';audio.hidden=true;audio.src=url;audio.preload='metadata';audio.setAttribute('aria-label','Nghe lời nhắn');
  const playerCard=element('div','','voice-custom-player');
  const shell=element('div','','voice-wave-shell');
  const makeWave=flip=>{const wave=element('div','','voice-wave-decor'+(flip?' flip':''));[8,12,18,26,36,46,36,26,18,12,8].forEach(h=>{const b=element('span','','voice-bar');b.style.height=`${h}px`;wave.append(b);});return wave;};
  const micButton=element('button','','voice-wave-mic');micButton.type='button';micButton.setAttribute('aria-label','Phát hoặc tạm dừng lời nhắn');
  const micImg=document.createElement('img');micImg.src='assets/media/ui/voice-mic-center-opt.webp';micImg.alt='Biểu tượng micro';micImg.loading='lazy';micImg.decoding='async';
  micButton.append(micImg);
  shell.append(makeWave(false),micButton,makeWave(true));
  const time=element('p','0:00 / 0:00','voice-time');
  const row=element('div','','voice-player-actions');
  const remove=element('button','Xóa âm thanh','quiet');
  remove.onclick=()=>{if(voiceBusy()||!confirm('Xóa âm thanh này?'))return;audio.pause();delete item.audio;changed(id);renderBook();};
  row.append(remove);
  function fmt(sec){if(!Number.isFinite(sec)||sec<0)sec=0;const m=Math.floor(sec/60);const s=Math.floor(sec%60);return `${m}:${String(s).padStart(2,'0')}`;}
  function syncPlayer(){const paused=audio.paused;micButton.classList.toggle('playing',!paused);const current=Math.max(0,audio.currentTime||0);const hasDuration=Number.isFinite(audio.duration)&&audio.duration>0;const total=hasDuration?Math.max(audio.duration,current):0;time.textContent=hasDuration?`${fmt(current)} / ${fmt(total)}`:fmt(current);}
  micButton.onclick=async()=>{try{if(audio.paused)await audio.play();else audio.pause();}catch(e){info.textContent='Không thể phát lời nhắn trên trình duyệt này.';}syncPlayer();};
  ['loadedmetadata','durationchange','timeupdate','play','pause','ended'].forEach(type=>audio.addEventListener(type,syncPlayer));
  playerCard.append(shell,time,audio);player.append(playerCard,row);syncPlayer();
 }else player.append(element('p','Chưa có âm thanh. Ghi âm hoặc tải lên để nghe thử.','voice-info'));
 async function attach(blob){pendingPhotos++;info.textContent='Đang tải âm thanh…';try{const url=await ProAniMedia.upload(blob);item.audio=url;item.date=new Date().toLocaleDateString('vi-VN');changed(id);if(info.isConnected)renderBook();}catch(e){const msg=ProAniMedia.warning(e);info.textContent=msg;alert(msg);}finally{pendingPhotos--;}}
 function mayReplace(){return !item.audio||confirm('Thay thế âm thanh hiện tại?');}
 upload.onclick=()=>{if(!voiceBusy()&&mayReplace())input.click();};input.onchange=()=>{const f=input.files[0];if(!f)return;if(!f.type.startsWith('audio/')){info.textContent='Vui lòng chọn file âm thanh.';return;}attach(f);};
 record.onclick=async()=>{if(voiceBusy()||!mayReplace())return;if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){info.textContent='Ghi âm cần localhost hoặc HTTPS và trình duyệt hỗ trợ. Hãy tải file âm thanh lên.';return;}recording={pending:true};record.disabled=upload.disabled=true;let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});const rec=new MediaRecorder(stream);const chunks=[];let timer,limit;const started=Date.now();recording={rec};rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onerror=()=>{if(rec.state!=='inactive')rec.stop();};rec.onstop=()=>{clearInterval(timer);clearTimeout(limit);stream.getTracks().forEach(t=>t.stop());recording=null;stop.disabled=true;record.disabled=upload.disabled=false;attach(new Blob(chunks,{type:rec.mimeType||'audio/webm'}));};stop.onclick=()=>{if(rec.state!=='inactive')rec.stop();};rec.start(1000);stop.disabled=false;info.textContent='Đang ghi âm… 0 giây';timer=setInterval(()=>info.textContent=`Đang ghi âm… ${Math.floor((Date.now()-started)/1000)} giây`,1000);limit=setTimeout(()=>{if(rec.state!=='inactive')rec.stop();},120000);}catch(e){stream?.getTracks().forEach(t=>t.stop());recording=null;record.disabled=upload.disabled=false;info.textContent='Không thể mở microphone. Kiểm tra quyền truy cập hoặc tải file lên.';}};
}
