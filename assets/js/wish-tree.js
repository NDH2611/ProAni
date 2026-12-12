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

// Geometry is measured on a 4:1 strip. The wings and the two crease flaps
// move independently, keeping the message strip in place until the last fold.
const foldRect=(x1,y1,x2,y2)=>[[x1,y1],[(x1+x2)/2,y1],[x2,y1],[x2,y2],[x1,y2],[x1,(y1+y2)/2]];
const foldMirror=points=>points.map(([x,y])=>[400-x,y]);
const foldShift=(points,delta)=>points.map(([x,y])=>[x+delta,y]);
const foldPath=points=>`polygon(${points.map(([x,y])=>`${x/4}% ${y}%`).join(',')})`;
const foldBlank=foldRect(200,50,200,50);
const foldLeftSquare=foldRect(0,0,100,100);
const foldRightSquare=foldMirror(foldLeftSquare);
const foldLeftPoint=[[12,21],[37,0],[66,0],[75,100],[14,57],[12,39]];
const foldLeftHeart=[[13,22],[29,6],[50,4],[66,17],[66,97],[15,55]];
const foldRightHeart=foldMirror(foldLeftHeart);
const foldLeftCorner=[[19,22],[33,7],[50,7],[57,21],[44,29],[33,22]];
const foldRightCorner=foldMirror(foldLeftCorner);
const foldState=(left,right,center=foldRect(100,0,300,100),flapLeft=foldBlank,flapRight=foldBlank)=>
 [center,left,right,flapLeft,flapRight];
const WISH_FLAT=foldState(foldLeftSquare,foldRightSquare);
const WISH_PLEATED=foldState(foldRect(19,0,117,100),foldMirror(foldRect(19,0,117,100)),
 foldRect(105,0,295,100),foldRect(111,2,140,98),foldRect(260,2,289,98));
const WISH_FLATTENED=foldState(foldLeftSquare,foldRightSquare,
 foldRect(94,24,306,77),foldRect(81,13,114,87),foldRect(286,13,319,87));
const WISH_STRIP=foldRect(62,22,338,74);
const WISH_FOLDS=[
 {label:'Chia dải giấy thành bốn ô',hint:'Tạo nếp giữa rồi gập hai đầu vào nếp đó. Mở ra để thấy bốn ô.',direction:'left',crease:'fourths',
  frames:[foldState(foldLeftSquare,foldRect(0,9,100,91),foldRect(100,0,200,100)),
   foldState(foldRect(99,4,197,96),foldRect(203,4,301,96)),WISH_FLAT]},
 {label:'Gấp nếp ở hai đầu',hint:'Tạo nếp phụ ở ô sát giữa rồi gấp phần ngoài vào trong. Làm lần lượt từ phải sang trái.',direction:'left',
  frames:[foldState(foldLeftSquare,foldMirror(foldRect(36,3,120,97)),foldRect(100,0,300,100),
   foldBlank,foldRect(260,2,286,98)),WISH_PLEATED]},
 {label:'Lật giấy và gập góc trong',hint:'Lật mặt giấy, gập các góc của hai lớp trên để tạo nếp tam giác.',direction:'up',flip:true,
  frames:[foldState(foldLeftSquare,foldRightSquare,foldRect(100,0,300,100),
   [[84,0],[100,0],[117,17],[107,36],[91,30],[82,18]],
   [[285,77],[302,61],[318,76],[317,100],[298,100],[290,90]])]},
 {label:'Mở nếp và ép phẳng phần giữa',hint:'Kéo hai góc đã gấp ra, miết dải giữa và lật lại.',direction:'down',flip:true,
  frames:[WISH_FLATTENED]},
 {label:'Gập hai ô đầu dải',hint:'Gập đôi ô phải theo chiều dọc, làm tương tự với ô trái rồi lật giấy.',direction:'left',flip:true,
  frames:[foldState(foldLeftSquare,foldMirror(foldRect(12,0,65,100)),foldRect(52,22,348,76)),
   foldState(foldRect(12,0,65,100),foldMirror(foldRect(12,0,65,100)),foldRect(56,22,344,76))]},
 {label:'Tạo góc cho nửa phải',hint:'Gập góc dưới theo đường chéo, rồi gập các góc trên của nửa phải.',direction:'up',
  frames:[foldState(foldRect(12,0,65,100),foldMirror(foldLeftPoint),WISH_STRIP),
   foldState(foldRect(12,0,65,100),foldRightHeart,WISH_STRIP,foldBlank,foldRightCorner)]},
 {label:'Tạo góc cho nửa trái',hint:'Lặp lại các nếp chéo và góc trên để hai nửa đối xứng.',direction:'right',
  frames:[foldState(foldLeftPoint,foldRightHeart,WISH_STRIP,foldBlank,foldRightCorner),
   foldState(foldLeftHeart,foldRightHeart,WISH_STRIP,foldLeftCorner,foldRightCorner)]},
 {label:'Khép tim quanh lời ước',hint:'Gập dải giữa từ phải rồi từ trái để hai mép tim gặp nhau.',direction:'left',
  frames:[foldState(foldLeftHeart,foldShift(foldRightHeart,-134),foldRect(62,22,204,74)),
   foldState(foldShift(foldLeftHeart,134),foldShift(foldRightHeart,-134),foldRect(200,22,200,74))]}
];

function wishFoldingDialog(onDone){
 const panel=element('section','','wish-folding');
 panel.hidden=true;
 const paper=element('div','','wish-fold-model');
 paper.setAttribute('aria-hidden','true');
 const faces=['middle','left','right','flap','flap'].map(kind=>element('span','',`wish-fold-face wish-fold-${kind}`));
 const creases=element('span','','wish-fold-creases');
 paper.append(...faces,creases);
 const hint=element('p','','wish-fold-hint');
 hint.setAttribute('role','status');
 const buttons=element('div','','wish-actions');
 const next=wishButton('',advance);
 const controls=element('div','','wish-actions');
 const back=wishButton('Quay lại tờ giấy',()=>stop());
 controls.append(back);
 buttons.append(next);
 panel.append(paper,hint,buttons,controls);
 let step=0,session=0,busy=false,auto=false,onBack;
 let current=WISH_FLAT,animations=[];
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
  for(const motion of animations)motion.cancel();
  animations=[];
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
   for(const [frameIndex,nextFrame] of fold.frames.entries()){
    if(motionAllowed()&&paper.animate){
     const timing={duration:auto?225:420,easing:'cubic-bezier(.24,.7,.28,1)'};
     animations=faces.map((face,index)=>face.animate(
      [{clipPath:foldPath(current[index])},{clipPath:foldPath(nextFrame[index])}],timing));
     if(fold.flip&&frameIndex===0)animations.push(paper.animate(
      [{transform:'none'},{transform:'perspective(600px) rotateX(76deg)'},{transform:'none'}],timing));
     await Promise.allSettled(animations.map(motion=>motion.finished));
    }
    if(run!==session)return;
    paint(nextFrame);
   }
   paper.dataset.creases=fold.crease||'none';
   paper.dataset.fold=++step;
   status();
  }while(auto&&step<WISH_FOLDS.length);
  busy=false;
  next.disabled=false;
  if(step===WISH_FOLDS.length){stop(false);onDone();}
  else next.focus({preventScroll:true});
 }
 function paint(frame){
  current=frame;
  for(const [index,face] of faces.entries())face.style.clipPath=foldPath(frame[index]);
 }
 function start(automatic,returnToPaper){
  auto=automatic;
  onBack=returnToPaper;
  step=0;
  paper.dataset.fold=0;
  paper.dataset.creases='none';
  paint(WISH_FLAT);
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
