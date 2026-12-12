'use strict';

const WISH_CORDS=9;
const WISH_SLOTS=7;
const WISH_COLORS=[
 ['rose','Hồng phấn','#ed91a3'], ['lilac','Tím nhạt','#b49cd7'],
 ['mint','Xanh bạc hà','#8bc4ad'], ['gold','Vàng kem','#efcb79'],
 ['sky','Xanh da trời','#92b9dc'], ['peach','Cam đào','#efa68d']
];
const newWish=()=>({left:'',right:'',color:''});
const newWishTree=()=>Array.from({length:WISH_CORDS*WISH_SLOTS},newWish);
const wishColor=(name)=>WISH_COLORS.find(([color])=>color===name)?.[2]||WISH_COLORS[0][2];

function wishHeart(){
 const heart=element('span','','wish-heart');
 heart.setAttribute('aria-hidden','true');
 return heart;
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
  string.style.setProperty('--sway-delay',`${cord*.22}s`);
  for(let slot=0;slot<WISH_SLOTS;slot++){
   const index=cord*WISH_SLOTS+slot;
   const wish=rows[index],hung=Boolean(wish.color);
   const button=wishButton('',()=>showWishPaper(rows,index,button),`wish-slot${hung?' hung':''}`);
   button.dataset.slot=index;
   button.setAttribute('aria-label',`${hung?'Xem trái tim':'Lấy giấy'} · Dây ${cord+1}, ô ${slot+1}`);
   if(hung){
    button.append(wishHeart());
    button.style.setProperty('--wish-color',wishColor(wish.color));
   }else firstVacancy??=button;
   string.append(button);
  }
  strings.append(string);
 }

 $('addPage').disabled=!firstVacancy;
 $('addPage').onclick=()=>firstVacancy?.click();
 return board;
}

function showWishPaper(rows,index,trigger){
 if(saving||coverBusy||$('wishBoard').querySelector('dialog[open]'))return;
 const original=rows[index];
 let editing=!original.color;
 let phase=editing?'flat':'folded';
 const draft={...original,color:original.color||WISH_COLORS[0][0]};
 const dialog=element('dialog','','wish-dialog');
 dialog.setAttribute('aria-labelledby','wishPaperTitle');
 const title=element('h2','Trái tim ước nguyện');
 title.id='wishPaperTitle';
 const close=wishButton('×',()=>dialog.close(),'wish-close');
 close.setAttribute('aria-label','Đóng');
 const stage=element('div','','wish-paper-stage');
 const shape=element('div','','wish-paper-shape');
 shape.append(wishHeart());
 const sideButtons=[-1,1].map(side=>{
  const sideName=side<0?'trái':'phải';
  const handle=wishButton(side<0?'←':'→',()=>setPhase('open'),'wish-handle');
  handle.setAttribute('aria-label',`Kéo cánh ${sideName} để mở tim`);
  handle.dataset.side=side;
  let start;
  handle.addEventListener('pointerdown',event=>{
   start=event.clientX;
   if(handle.setPointerCapture) handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointerup',event=>{
   if(start!==undefined&&(event.clientX-start)*side>18)setPhase('open');
   start=undefined;
  });
  handle.addEventListener('pointercancel',()=>{start=undefined;});
  return handle;
 });
 stage.append(shape,...sideButtons);

 const palette=element('div','','wish-colors');
 palette.setAttribute('role','group');
 palette.setAttribute('aria-label','Màu giấy');
 for(const [color,label,value] of WISH_COLORS){
  const swatch=wishButton('',()=>{draft.color=color;updateColor();},'wish-swatch');
  swatch.dataset.color=color;
  swatch.style.setProperty('--swatch',value);
  swatch.setAttribute('aria-label',label);
  palette.append(swatch);
 }

 const inside=element('div','','wish-inside');
 const left=makeSide('trái',draft.left),right=makeSide('phải',draft.right);
 const attachment=element('div','','wish-attachment');
 const image=element('img');
 image.alt='Ảnh ước nguyện';
 const input=element('input');
 input.type='file';
 input.accept='image/png,image/jpeg,image/webp';
 input.hidden=true;
 const pick=wishButton('Thêm ảnh',()=>input.click());
 const clearImage=wishButton('Bỏ ảnh',()=>{delete draft.original;updateImage();});
 const notice=element('p','','wish-notice');
 notice.setAttribute('role','status');
 let imageUrl='';
 input.addEventListener('change',()=>{
  const file=input.files[0];
  if(!file)return;
  input.value='';
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024){
   notice.textContent='Chọn ảnh PNG, JPG hoặc WebP dưới 10 MB.';
   return;
  }
  draft.original=file;
  notice.textContent='';
  updateImage();
 });
 attachment.append(image,pick,clearImage,input);
 inside.append(left,attachment,right);

 const actions=element('div','','wish-actions');
 const fold=wishButton('Gấp thành tim',()=>{
  if(phase==='open'&&!validWish())return;
  setPhase('folded');
 });
 const hang=wishButton('Treo lên',()=>{
  if(!validWish())return;
  captureText();
  Object.assign(original,draft);
  if(!draft.original)delete original.original;
  commitWish('hang');
 });
 const detach=wishButton('Gỡ xuống',()=>{
  editing=true;
  hang.textContent='Treo lại';
  updatePhase();
  if(motionAllowed()&&shape.animate)shape.animate(
   [{transform:'translateY(-30px) rotate(-7deg)'},{transform:'translateY(0) rotate(0)'}],
   {duration:430,easing:'cubic-bezier(.2,.8,.25,1)'});
 });
 const remove=wishButton('Bỏ trái tim',()=>{
  Object.assign(original,newWish());
  delete original.original;
  commitWish('remove');
 });
 actions.append(fold,hang,detach,remove);
 dialog.append(close,title,palette,stage,inside,notice,actions);
 $('wishBoard').append(dialog);

 function makeSide(label,value){
  const field=element('textarea');
  field.setAttribute('aria-label',`Lời ước bên ${label}`);
  field.placeholder=`Viết bên ${label}…`;
  field.maxLength=1500;
  field.value=value;
  return field;
 }
 function captureText(){
  draft.left=left.value.trim();
  draft.right=right.value.trim();
 }
 function validWish(){
  captureText();
  if(draft.left||draft.right||draft.original)return true;
  notice.textContent='Viết lời ước hoặc thêm một ảnh trước khi treo.';
  setPhase('open');
  left.focus();
  return false;
 }
 function updateColor(){
  dialog.style.setProperty('--wish-color',wishColor(draft.color));
  for(const swatch of palette.children)swatch.setAttribute('aria-pressed',String(swatch.dataset.color===draft.color));
 }
 function updateImage(){
  if(imageUrl)URL.revokeObjectURL(imageUrl);
  imageUrl=draft.original instanceof Blob?URL.createObjectURL(draft.original):'';
  image.hidden=!draft.original;
  if(draft.original)image.src=imageUrl||draft.original;
  else image.removeAttribute('src');
  pick.textContent=draft.original?'Đổi ảnh':'Thêm ảnh';
  clearImage.hidden=!editing||!draft.original;
 }
 function updatePhase(){
  dialog.dataset.phase=phase;
  palette.hidden=!editing;
  inside.hidden=phase!=='open';
  sideButtons.forEach(handle=>{handle.hidden=phase!=='folded';});
  fold.hidden=phase==='folded';
  fold.textContent=phase==='flat'?'Gấp thành tim':'Gấp lại';
  left.readOnly=right.readOnly=!editing;
  pick.hidden=!editing;
  attachment.hidden=!editing&&!draft.original;
  detach.hidden=editing||!original.color;
  remove.hidden=!editing||!original.color;
  hang.hidden=!editing||phase!=='folded';
  updateImage();
 }
 function setPhase(next){
  phase=next;
  updatePhase();
  if(next==='open'&&motionAllowed()&&inside.animate){
   const timing={duration:460,easing:'cubic-bezier(.24,.72,.2,1)'};
   inside.animate([{opacity:0,transform:'scaleX(.58)'},{opacity:1,transform:'scaleX(1)'}],timing);
   left.animate([{transform:'perspective(400px) rotateY(80deg)'},{transform:'rotateY(0)'}],timing);
   right.animate([{transform:'perspective(400px) rotateY(-80deg)'},{transform:'rotateY(0)'}],timing);
  }
  if(next==='open')left.focus();
  if(next==='folded')sideButtons[0].focus();
 }
 function commitWish(effect){
  dialog.close();
  changed();
  renderBook();
  const target=$('wishBoard').querySelector(`[data-slot="${index}"]`);
  target?.focus();
  if(target&&motionAllowed()&&target.animate){
   const frames=effect==='hang'?
    [{transform:'translateY(48px) rotate(-16deg)',opacity:0},{transform:'translateY(0) rotate(0)',opacity:1}]:
    [{transform:'translateY(-8px)',opacity:.25},{transform:'translateY(0)',opacity:1}];
   target.animate(frames,{duration:460,easing:'cubic-bezier(.24,.72,.2,1)'});
  }
 }

 dialog.addEventListener('close',()=>{
  if(imageUrl)URL.revokeObjectURL(imageUrl);
  delete trigger.dataset.lifted;
  dialog.remove();
  if(trigger.isConnected)trigger.focus();
 });
 updateColor();
 updatePhase();
 dialog.showModal();
 if(original.color){
  trigger.dataset.lifted='true';
  if(motionAllowed()&&shape.animate){
   const from=trigger.getBoundingClientRect(),to=shape.getBoundingClientRect();
   const x=from.left+from.width/2-to.left-to.width/2;
   const y=from.top+from.height/2-to.top-to.height/2;
   shape.animate([{transform:`translate(${x}px,${y}px) scale(.34)`},{transform:'none'}],
    {duration:420,easing:'cubic-bezier(.2,.82,.25,1)'});
  }
 }
 (phase==='folded'?sideButtons[0]:fold).focus();
}
