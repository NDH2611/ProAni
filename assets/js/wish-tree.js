'use strict';

const WISH_CORDS=9;
const WISH_SLOTS=7;
const WISH_COLORS={
 rose:'#ed91a3',lilac:'#b49cd7',mint:'#8bc4ad',
 gold:'#efcb79',sky:'#92b9dc',peach:'#efa68d'
};
const newWish=()=>({left:'',right:'',color:''});
const newWishTree=()=>Array.from({length:WISH_CORDS*WISH_SLOTS},newWish);
const wishColor=color=>/^#[0-9a-f]{6}$/i.test(color)?color:(WISH_COLORS[color]||WISH_COLORS.rose);

const WISH_HEART_OUTLINE='M50 17 L36 5 L19 3 L8 12 L2 29 L8 51 L50 97 L92 51 L98 29 L92 12 L81 3 L64 5 Z';
const WISH_HEART_MASK=`url("data:image/svg+xml,${encodeURIComponent(
 `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${WISH_HEART_OUTLINE}"/></svg>`
)}")`;

function wishHeart(){
 const heart=element('span','','wish-heart');
 heart.style.setProperty('--wish-heart-mask',WISH_HEART_MASK);
 heart.setAttribute('aria-hidden','true');
 return heart;
}

function wishWing(side){
 const wing=element('span','',`wish-wing wish-wing-${side}`);
 wing.setAttribute('aria-hidden','true');
 wing.append(wishHeart());
 return wing;
}

function wishButton(label,action,cls='wish-button'){
 const button=element('button',label,cls);
 button.type='button';
 button.addEventListener('click',action);
 return button;
}

function renderWishTree(rows,mount){
 const board=element('div','','wish-board');
 const bar=element('div','','wish-rail');
 bar.setAttribute('aria-hidden','true');
 const strings=element('div','','wish-strings');
 board.append(bar,strings);
 mount.replaceChildren(board);

 let firstVacancy;
 for(let cord=0;cord<WISH_CORDS;cord++){
  const string=element('div','','wish-string');
  string.style.setProperty('--sway-delay',`${(cord*.11).toFixed(2)}s`);
  string.style.setProperty('--sway-angle',`${2.6+(cord%4)*.25}deg`);
  for(let slot=0;slot<WISH_SLOTS;slot++){
   const index=cord*WISH_SLOTS+slot;
   const wish=rows[index];
   if(wish.color){
    const button=wishButton('',()=>openHungWish(rows,index,button),'wish-slot hung');
    button.dataset.slot=index;
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-label',`Xem điều ước · Dây ${cord+1}, ô ${slot+1}`);
    button.append(wishHeart());
    button.style.setProperty('--wish-color',wishColor(wish.color));
    string.append(button);
   }else{
    firstVacancy??=index;
    const empty=element('span','','wish-slot');
    empty.dataset.slot=index;
    empty.setAttribute('aria-hidden','true');
    string.append(empty);
   }
  }
  strings.append(string);
 }

 $('addPage').disabled=firstVacancy===undefined;
 $('addPage').onclick=()=>{if(firstVacancy!==undefined)showWishPaper(rows,firstVacancy,$('addPage'));};
 return board;
}

function dissolveWish(target,color){
 const dust=element('canvas','','wish-dust');
 const paper=element('canvas');
 const ctx=dust.getContext('2d');
 const ink=paper.getContext('2d',{willReadFrequently:true});
 if(!ctx||!ink)return;

 const width=Math.round(target.clientWidth*.8);
 const height=Math.round(Math.min(width/1.09,target.clientHeight*.92));
 if(width<1||height<1)return;
 const margin=88;
 const scale=Math.min(devicePixelRatio||1,2);
 const fieldWidth=width+2*margin,fieldHeight=height+2*margin;
 dust.width=Math.ceil(fieldWidth*scale);
 dust.height=Math.ceil(fieldHeight*scale);
 dust.style.width=`${fieldWidth}px`;
 dust.style.height=`${fieldHeight}px`;
 dust.setAttribute('aria-hidden','true');
 ctx.scale(scale,scale);

 // Sample the origami silhouette into tiles. Every piece keeps its original
 // position until the wind separates it from the rest of the heart.
 paper.width=width;
 paper.height=height;
 ink.scale(width/100,height/100);
 ink.clip(new Path2D(WISH_HEART_OUTLINE));
 ink.setTransform(1,0,0,1,0,0);
 ink.fillStyle=color;
 ink.fillRect(0,0,width,height);
 const light=ink.createLinearGradient(0,0,width,height);
 light.addColorStop(0,'#ffffff55');
 light.addColorStop(.46,'#ffffff00');
 light.addColorStop(1,'#6b2c4950');
 ink.fillStyle=light;
 ink.fillRect(0,0,width,height);
 ink.fillStyle='#542b4737';
 ink.fillRect(width/2,0,1,height);

 const pixels=ink.getImageData(0,0,width,height).data;
 const pieces=[];
 const step=Math.max(2,Math.round(width/19));
 const shades=['#fff7d8','#fff','#ffe5f4'];
 let end=0;
 for(let y=0;y<height;y+=step){
  for(let x=0;x<width;x+=step){
   const w=Math.min(step,width-x),h=Math.min(step,height-y);
   const visible=Array.from({length:h},(_,row)=>row).some(row=>{
    for(let col=0;col<w;col++)if(pixels[((y+row)*width+x+col)*4+3])return true;
    return false;
   });
   if(!visible)continue;
   const delay=(1-x/width)*270+Math.random()*145;
   const lifetime=1150+Math.random()*330;
   pieces.push({x,y,w,h,delay,lifetime,dx:28+Math.random()*36,
    dy:(y/height-.7)*48-12-Math.random()*24,star:Math.random()<.29,
    shade:shades[pieces.length%shades.length]});
   end=Math.max(end,delay+lifetime);
  }
 }

 target.append(dust);
 const start=performance.now();
 function draw(now){
  const elapsed=now-start;
  if(!dust.isConnected||!motionAllowed()||elapsed>=end){dust.remove();return;}
  ctx.clearRect(0,0,fieldWidth,fieldHeight);
  for(const p of pieces){
   const progress=Math.max(0,(elapsed-p.delay)/p.lifetime);
   if(progress>=1)continue;
   const drift=progress*(2-progress);
   const x=margin+p.x+p.dx*drift,y=margin+p.y+p.dy*drift;
   ctx.globalAlpha=1-Math.min(1,Math.max(0,elapsed-p.delay)/190);
   if(ctx.globalAlpha>0)ctx.drawImage(paper,p.x,p.y,p.w,p.h,x,y,p.w,p.h);
   if(progress===0)continue;
   const glow=Math.min(1,progress*7)*(1-progress)**1.12;
   const size=p.star?2.2+p.w*.38:1+p.w*.15;
   ctx.globalAlpha=glow*.7;
   ctx.fillStyle=color;
   ctx.fillRect(x-size/2-.4,y-.8,size+.8,1.6);
   if(p.star)ctx.fillRect(x-.8,y-size/2-.4,1.6,size+.8);
   ctx.globalAlpha=glow;
   ctx.fillStyle=p.shade;
   ctx.fillRect(x-size/2,y-.45,size,.9);
   if(p.star)ctx.fillRect(x-.45,y-size/2,.9,size);
  }
  ctx.globalAlpha=1;
  requestAnimationFrame(draw);
 }
 draw(start);
}

const WISH_FOLDS=[
 {label:'Tạo nếp giữa',hint:'Vuốt giấy lên để lấy nếp giữa.',direction:'up',axis:'X',shape:'50% 28%,25% 28%,2% 28%,2% 41%,2% 61%,2% 75%,50% 75%,98% 75%,98% 61%,98% 41%,98% 28%,75% 28%'},
 {label:'Gập mép trên xuống',hint:'Vuốt xuống để đưa mép trên về nếp giữa.',direction:'down',axis:'X',shape:'50% 35%,25% 35%,2% 35%,2% 42%,2% 63%,2% 75%,50% 75%,98% 75%,98% 63%,98% 42%,98% 35%,75% 35%'},
 {label:'Gập mép dưới lên',hint:'Vuốt lên để tạo dải giấy giữ lời ước.',direction:'up',axis:'X',shape:'50% 35%,25% 35%,2% 35%,2% 42%,2% 56%,2% 64%,50% 64%,98% 64%,98% 56%,98% 42%,98% 35%,75% 35%'},
 {label:'Gấp cánh trái',hint:'Vuốt sang phải để ép cánh trái vào giữa.',direction:'right',axis:'Y',shape:'50% 31%,35% 14%,17% 15%,8% 28%,9% 53%,21% 67%,50% 88%,98% 62%,98% 56%,98% 42%,98% 35%,75% 35%'},
 {label:'Gấp cánh phải',hint:'Vuốt sang trái để gập cánh còn lại.',direction:'left',axis:'Y',shape:'50% 29%,35% 14%,17% 15%,8% 28%,9% 53%,21% 67%,50% 91%,79% 67%,91% 53%,92% 28%,83% 15%,65% 14%'},
 {label:'Miết góc thành trái tim',hint:'Vuốt xuống để miết phẳng hai góc giấy.',direction:'down',axis:'X',shape:'50% 27%,35% 13%,20% 13%,9% 22%,5% 40%,13% 58%,50% 95%,87% 58%,95% 40%,91% 22%,80% 13%,65% 13%'}
];
const WISH_FLAT='50% 5%,25% 5%,2% 5%,2% 28%,2% 62%,2% 96%,50% 96%,98% 96%,98% 62%,98% 28%,98% 5%,75% 5%';

function wishFoldingDialog(onDone){
 const panel=element('section','','wish-folding');
 panel.hidden=true;
 const paper=element('div','','wish-fold-model');
 paper.setAttribute('aria-hidden','true');
 const hint=element('p','','wish-fold-hint');
 hint.setAttribute('role','status');
 const buttons=element('div','','wish-actions');
 const next=wishButton('',advance);
 const controls=element('div','','wish-actions');
 const back=wishButton('Quay lại tờ giấy',()=>stop());
 controls.append(back);
 buttons.append(next);
 panel.append(paper,hint,buttons,controls);
 let step=0,session=0,busy=false,auto=false,animation,onBack;
 let startGesture;
 paper.addEventListener('pointerdown',event=>{
  if(auto||busy||!event.isPrimary)return;
  startGesture=[event.clientX,event.clientY];
  paper.setPointerCapture(event.pointerId);
 });
 paper.addEventListener('pointerup',event=>{
  if(!startGesture)return;
  const dx=event.clientX-startGesture[0],dy=event.clientY-startGesture[1];
  startGesture=undefined;
  if(Math.max(Math.abs(dx),Math.abs(dy))<22)return;
  const direction=Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up');
  if(direction===WISH_FOLDS[step]?.direction)advance();
  else hint.textContent=WISH_FOLDS[step]?.hint||'';
 });
 paper.addEventListener('pointercancel',()=>{startGesture=undefined;});
 function status(){
  const fold=WISH_FOLDS[step];
  if(!fold)return;
  hint.textContent=`${step+1} / ${WISH_FOLDS.length} · ${fold.hint}`;
  next.textContent=fold.label;
 }
 function stop(notify=true){
  session++;
  animation?.cancel();
  busy=false;
  panel.hidden=true;
  startGesture=undefined;
  if(notify)onBack?.();
 }
 async function advance(){
  if(busy||panel.hidden)return;
  busy=true;
  next.disabled=true;
  const run=session;
  do {
   const fold=WISH_FOLDS[step];
   const prior=step?WISH_FOLDS[step-1].shape:WISH_FLAT;
   const from=`polygon(${prior})`,to=`polygon(${fold.shape})`;
   if(motionAllowed()&&paper.animate){
    const angle=['up','left'].includes(fold.direction)?-44:44;
    animation=paper.animate([
     {clipPath:from,transform:'none'},
     {clipPath:to,transform:`rotate${fold.axis}(${angle}deg)`,offset:.62},
     {clipPath:to,transform:'none'}
    ],{duration:auto?360:540,easing:'cubic-bezier(.2,.58,.26,1)'});
    try{await animation.finished;}catch{return;}
   }
   if(run!==session)return;
   paper.style.clipPath=to;
   paper.dataset.fold=++step;
   status();
  }while(auto&&step<WISH_FOLDS.length);
  busy=false;
  next.disabled=false;
  if(step===WISH_FOLDS.length){stop(false);onDone();}
  else next.focus({preventScroll:true});
 }
 function start(automatic,returnToPaper){
  auto=automatic;
  onBack=returnToPaper;
  step=0;
  paper.dataset.fold=0;
  paper.style.clipPath=`polygon(${WISH_FLAT})`;
  panel.hidden=false;
  next.hidden=auto;
  next.disabled=false;
  status();
  if(auto){back.focus({preventScroll:true});advance();}
  else next.focus({preventScroll:true});
 }
 return {panel,start,stop};
}

function animateWishHinges(ribbon,left,right,closing=false){
 const timing={
  duration:closing?390:560,
  direction:closing?'reverse':'normal',
  easing:'cubic-bezier(.24,.74,.24,1)',
  fill:closing?'forwards':'none'
 };
 const wings=[left,right].map((half,i)=>{
  const direction=i===0?-1:1;
  return half.animate([
   {transform:'none'},
   {transform:`translateX(${direction*28}%) rotateY(${direction*38}deg)`,offset:.58},
   {transform:`translateX(${direction*46}%)`}
  ],timing);
 });
 const middle=ribbon.animate([{transform:'scaleX(0)',opacity:0},{transform:'none',opacity:1}],timing);
 return Promise.allSettled([...wings,middle].map(animation=>animation.finished));
}

async function openHungWish(rows,index,button){
 if(saving||coverBusy||$('wishBoard').querySelector('.wish-hinges,dialog[open]'))return;
 const hinge=element('span','','wish-hinges');
 hinge.setAttribute('aria-hidden','true');
 const ribbon=element('span','','wish-hinge-ribbon');
 const previewPhoto=element('img');
 previewPhoto.alt='';
 const previewNote=element('span','','wish-hinge-note');
 ribbon.append(previewPhoto,previewNote);
 const wish=rows[index];
 let currentPhoto,photoUrl;
 function updateMiniature(){
  if(currentPhoto!==wish.original){
   if(photoUrl)URL.revokeObjectURL(photoUrl);
   currentPhoto=wish.original;
   photoUrl=currentPhoto instanceof Blob?URL.createObjectURL(currentPhoto):'';
   if(currentPhoto)previewPhoto.src=photoUrl||currentPhoto;
   else previewPhoto.removeAttribute('src');
  }
  previewPhoto.hidden=!currentPhoto;
  previewNote.textContent=[wish.left,wish.right].filter(Boolean).join(' ');
  previewNote.hidden=!previewNote.textContent;
 }
 updateMiniature();
 const left=wishWing('left'),right=wishWing('right');
 hinge.append(ribbon,left,right);
 button.append(hinge);
 button.setAttribute('aria-expanded','true');
 const restore=()=>{
  if(photoUrl)URL.revokeObjectURL(photoUrl);
  hinge.remove();
  button.removeAttribute('aria-busy');
  button.setAttribute('aria-expanded','false');
 };

 if(motionAllowed()&&button.animate){
  button.setAttribute('aria-busy','true');
  await animateWishHinges(ribbon,left,right);
  button.removeAttribute('aria-busy');
 }
 if(button.isConnected&&$('book').classList.contains('active')){
  const dialog=showWishPaper(rows,index,button,updateMiniature);
  if(dialog){
   dialog.addEventListener('close',async()=>{
    if(dialog.returnValue==='dismiss'&&button.isConnected&&motionAllowed()&&button.animate){
     button.setAttribute('aria-busy','true');
     await animateWishHinges(ribbon,left,right,true);
    }
    restore();
   },{once:true});
   return;
  }
 }
 restore();
}

function showWishPaper(rows,index,trigger,updateMiniature){
 if(saving||coverBusy||$('wishBoard').querySelector('dialog[open]'))return;
 const original=rows[index];
 const isHung=Boolean(original.color);
 let folded=false;
 let reviewingDraft=false;
 const draft={...original,color:wishColor(original.color)};
 const dialog=element('dialog','','wish-dialog');
 dialog.setAttribute('aria-labelledby','wishPaperTitle');
 const title=element('h2','Điều ước');
 title.id='wishPaperTitle';
 const close=wishButton('×',dismiss,'wish-close');
 close.setAttribute('aria-label','Đóng');
 const stage=element('div','','wish-paper-stage');
 const shape=wishButton('',reviewDraft,'wish-paper-shape');
 shape.setAttribute('aria-label','Mở trái tim để xem điều ước');
 shape.append(wishHeart());
 stage.append(shape);

 const color=element('input','','wish-color-input');
 color.type='color';
 color.value=draft.color;
 color.setAttribute('aria-label','Chọn màu giấy RGB');
 color.title='Chọn màu giấy';
 const palette=element('label','','wish-color-picker');
 palette.append(color);
 color.addEventListener('input',()=>{
  draft.color=color.value;
  updateColor();
 });

 const inside=element('div','','wish-inside');
 const originalNote=[draft.left,draft.right].filter(Boolean).join('\n\n').replace(/\r\n?/g,'\n');
 const originalText={left:draft.left,right:draft.right};
 const note=element('textarea');
 note.setAttribute('aria-label','Lời ước');
 note.placeholder='Viết lời ước…';
 note.maxLength=Math.max(3002,originalNote.length);
 note.value=originalNote;
 const attachment=element('div','','wish-attachment');
 const notice=element('p','','wish-notice');
 notice.setAttribute('role','status');
 let lastValidNote=originalNote;
 const noteEncoder=new TextEncoder();
 note.addEventListener('input',()=>{
  const text=note.value.trim();
  if(noteEncoder.encode(text).length>12006){
   note.value=lastValidNote;
   notice.textContent='Lời ước đã đạt độ dài tối đa.';
   return;
  }
  lastValidNote=note.value;
  notice.textContent='';
  if(!isHung)return;
  const next=note.value===originalNote?originalText:{left:text,right:''};
  if(next.left!==original.left||next.right!==original.right){
   Object.assign(original,next);
   updateMiniature?.();
   changed();
  }
 });
 let imageUrl='';
 const photo=ProAniMedia.photoField('Thêm ảnh',file=>{
  if(!ProAniMedia.isImage(file)||!file.size||file.size>10*1024*1024){
   notice.textContent='Chọn ảnh PNG, JPG hoặc WebP có dung lượng tối đa 10 MB.';
   return;
  }
  setImage(file);
 },()=>setImage(null));
 attachment.append(photo.wrapper);
 inside.append(attachment,note);

 const actions=element('div','','wish-actions');
 const folding=wishFoldingDialog(()=>setFolded(true));
 function startFold(automatic){
  draft.left=note.value.trim();
  inside.hidden=notice.hidden=palette.hidden=true;
  quick.hidden=game.hidden=true;
  folding.start(automatic,()=>setFolded(false));
 }
 const quick=wishButton('Gấp nhanh',()=>startFold(true));
 const game=wishButton('Minigame gấp tim',()=>startFold(false));
 const hang=wishButton('Treo điều ước',()=>{
  if(!folded)return;
  draft.left=note.value.trim();
  Object.assign(original,draft);
  finish(true);
 });
 const complete=wishButton('Tâm nguyện đã được thực hiện!',()=>{
  Object.assign(original,newWish());
  delete original.original;
  finish(false);
 });
 const refold=wishButton('Gấp lại',refoldDraft);
 actions.append(...(isHung?[complete]:[quick,game,refold,hang]));
 if(!isHung)dialog.append(close,title,palette,stage);
 else dialog.append(close,title);
 const wings=[wishWing('left'),wishWing('right')];
 const shell=element('div','',isHung?'wish-open-sheet':'wish-edit-sheet');
 shell.append(wings[0],inside,wings[1]);
 dialog.append(shell,notice,actions);
 if(!isHung)dialog.append(folding.panel);
 $('wishBoard').append(dialog);

 function updateColor(){
  dialog.style.setProperty('--wish-color',draft.color);
 }
 function updateImage(){
  if(imageUrl)URL.revokeObjectURL(imageUrl);
  imageUrl=draft.original instanceof Blob?URL.createObjectURL(draft.original):'';
  photo.setSource(imageUrl||draft.original);
 }
 function setImage(file){
  if(file)draft.original=file;
  else delete draft.original;
  if(isHung){
   if(file)original.original=file;
   else delete original.original;
   updateMiniature?.();
   changed();
  }
  notice.textContent='';
  updateImage();
  attachment.querySelector('.photo-box.has-image, .photo-trigger')?.focus({preventScroll:true});
 }
 function setFolded(value){
  folded=value;
  reviewingDraft=false;
  shell.className='wish-edit-sheet';
  for(const wing of wings)wing.hidden=true;
  refold.hidden=true;
  dialog.dataset.phase=value?'folded':'open';
  inside.hidden=value;
  notice.hidden=value;
  stage.hidden=!value;
  quick.hidden=game.hidden=value;
  palette.hidden=value;
  hang.hidden=!value;
  (value?shape:note).focus({preventScroll:true});
 }
 function animatePaperSpread(closing){
  if(!motionAllowed()||!shell.animate)return;
  const timing={
   duration:closing?260:440,
   direction:closing?'reverse':'normal',
   easing:'cubic-bezier(.23,.7,.28,1)',
   fill:closing?'forwards':'none'
  };
  const offset=inside.offsetWidth/2;
  const folds=wings.map((wing,i)=>wing.animate([
   {transform:`translateX(${i===0?offset:-offset}px) rotateY(${i===0?34:-34}deg) scale(.62)`},
   {transform:'none'}
  ],timing));
  const center=inside.animate([
   {transform:'scaleX(0)',opacity:0},{transform:'none',opacity:1}
  ],timing);
  return [...folds,center];
 }
 function reviewDraft(){
  if(!folded||reviewingDraft)return;
  reviewingDraft=true;
  stage.hidden=true;
  inside.hidden=notice.hidden=refold.hidden=false;
  shell.className='wish-open-sheet';
  for(const wing of wings)wing.hidden=false;
  animatePaperSpread(false);
  refold.focus({preventScroll:true});
 }
 async function refoldDraft(){
  if(dialog.inert||!reviewingDraft)return;
  const animations=animatePaperSpread(true);
  if(animations){
   dialog.inert=true;
   await Promise.allSettled(animations.map(animation=>animation.finished));
   for(const animation of animations)animation.cancel();
   dialog.inert=false;
  }
  if(dialog.open)setFolded(true);
 }
 async function dismiss(){
  if(dialog.inert)return;
  if(isHung||reviewingDraft){
   const animations=animatePaperSpread(true);
   if(animations){
    dialog.inert=true;
    await Promise.allSettled(animations.map(animation=>animation.finished));
   }
  }
  if(dialog.open)dialog.close('dismiss');
 }
 dialog.addEventListener('cancel',event=>{
  event.preventDefault();
  dismiss();
 });

 function finish(hanging){
  dialog.close('commit');
  changed();
  renderBook();
  const target=$('wishBoard').querySelector(`[data-slot="${index}"]`);
  (hanging?target:$('addPage'))?.focus({preventScroll:true});
  if(!target||!motionAllowed()||!target.animate)return;
  if(hanging){
   target.animate(
    [{transform:'translateY(48px) rotate(-16deg)',opacity:0},{transform:'none',opacity:1}],
    {duration:460,easing:'cubic-bezier(.24,.72,.2,1)'});
  }else dissolveWish(target,draft.color);
 }

 dialog.addEventListener('close',()=>{
  folding.stop(false);
  if(imageUrl)URL.revokeObjectURL(imageUrl);
  dialog.remove();
  if(dialog.returnValue!=='commit'&&trigger.isConnected)trigger.focus({preventScroll:true});
 });
 updateColor();
 updateImage();
 if(!isHung){stage.hidden=true;hang.hidden=true;}
 dialog.showModal();
 if(isHung){
  close.focus({preventScroll:true});
  if(motionAllowed()&&shell.animate)shell.animate(
   [{opacity:0,transform:'scale(.94)'},{opacity:1,transform:'none'}],
   {duration:230,easing:'ease-out'});
 }else setFolded(false);
 return dialog;
}
