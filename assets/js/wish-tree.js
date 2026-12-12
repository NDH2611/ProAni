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
  string.style.setProperty('--sway-delay',`${(cord*.15).toFixed(2)}s`);
  string.style.setProperty('--sway-angle',`${1.2+(cord%4)*.36}deg`);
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
 let phase=editing?'flat':'open';
 const draft={...original,color:original.color||WISH_COLORS[0][0]};
 const dialog=element('dialog','','wish-dialog');
 dialog.setAttribute('aria-labelledby','wishPaperTitle');
 const title=element('h2','Trái tim ước nguyện');
 title.id='wishPaperTitle';
 const close=wishButton('×',()=>dialog.close(),'wish-close');
 close.setAttribute('aria-label','Đóng');
 const stage=element('div','','wish-paper-stage');
 const shape=wishButton('',()=>setPhase('open'),'wish-paper-shape');
 shape.setAttribute('aria-label','Mở trái tim');
 shape.append(wishHeart());
 stage.append(shape);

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
 const originalNote=[draft.left,draft.right].filter(Boolean).join('\n\n');
 const note=element('textarea');
 note.setAttribute('aria-label','Lời ước');
 note.placeholder='Viết lời ước…';
 note.maxLength=Math.max(3002,originalNote.length);
 note.value=originalNote;
 const attachment=element('div','','wish-attachment');
 const image=element('img');
 image.alt='Ảnh ước nguyện';
 const input=element('input');
 input.type='file';
 input.accept='image/png,image/jpeg,image/webp';
 input.hidden=true;
 const photoActions=element('div','','wish-actions');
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
  startEditing();
 });
 photoActions.append(pick,clearImage);
 attachment.append(image,photoActions,input);
 inside.append(attachment,note);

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
  startEditing();
  if(motionAllowed()&&inside.animate)inside.animate(
   [{transform:'translateY(-12px) rotate(-2deg)'},{transform:'none'}],
   {duration:430,easing:'cubic-bezier(.2,.8,.25,1)'});
  note.focus({preventScroll:true});
 });
 const remove=wishButton('Bỏ trái tim',()=>{
  Object.assign(original,newWish());
  delete original.original;
  commitWish('remove');
 });
 actions.append(fold,hang,detach,remove);
 dialog.append(close,title,palette,stage,inside,notice,actions);
 $('wishBoard').append(dialog);

 function startEditing(){
  editing=true;
  if(original.color)hang.textContent='Treo lại';
  updatePhase();
 }
 function captureText(){
  const unchanged=note.value===originalNote;
  draft.left=unchanged?original.left:note.value.trim();
  draft.right=unchanged?original.right:'';
 }
 function validWish(){
  captureText();
  if(new TextEncoder().encode(draft.left).length>12006){
   notice.textContent='Lời ước quá dài. Hãy rút gọn trước khi treo.';
  }else{
   if(draft.left||draft.right||draft.original)return true;
   notice.textContent='Viết lời ước hoặc thêm một ảnh trước khi treo.';
  }
  setPhase('open');
  note.focus();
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
  shape.disabled=phase!=='folded';
  fold.hidden=phase==='folded';
  fold.textContent=phase==='flat'?'Gấp thành tim':'Gấp lại';
  note.readOnly=!editing;
  detach.hidden=editing||!original.color;
  remove.hidden=!editing||!original.color;
  hang.hidden=!editing||phase!=='folded';
  updateImage();
 }
 function animateOpening(){
  if(!motionAllowed()||!inside.animate)return;
  inside.animate(
   [{opacity:0,transform:'scale(.78,.9)'},{opacity:1,transform:'none'}],
   {duration:460,easing:'cubic-bezier(.24,.72,.2,1)'});
 }
 function setPhase(next){
  phase=next;
  updatePhase();
  if(next==='open'){
   animateOpening();
   (editing?note:fold).focus({preventScroll:true});
  }else if(next==='folded')shape.focus({preventScroll:true});
 }
 function commitWish(effect){
  dialog.close();
  changed();
  renderBook();
  const target=$('wishBoard').querySelector(`[data-slot="${index}"]`);
  target?.focus({preventScroll:true});
  if(!target||!motionAllowed()||!target.animate)return;
  if(effect==='hang'){
   target.animate(
    [{transform:'translateY(48px) rotate(-16deg)',opacity:0},{transform:'none',opacity:1}],
    {duration:460,easing:'cubic-bezier(.24,.72,.2,1)'});
   return;
  }
  const departing=wishHeart();
  departing.style.setProperty('--wish-color',wishColor(draft.color));
  target.append(departing);
  const flight=departing.animate(
   [{transform:'none',opacity:1},{transform:'translateY(30px) rotate(14deg) scale(.72)',opacity:0}],
   {duration:380,easing:'ease-in',fill:'forwards'});
  flight.finished.then(()=>departing.remove(),()=>departing.remove());
 }

 dialog.addEventListener('close',()=>{
  if(imageUrl)URL.revokeObjectURL(imageUrl);
  dialog.remove();
  if(trigger.isConnected)trigger.focus();
 });
 updateColor();
 updatePhase();
 dialog.showModal();
 if(original.color)animateOpening();
 fold.focus({preventScroll:true});
}
