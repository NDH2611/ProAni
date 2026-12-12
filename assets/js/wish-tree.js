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
  string.style.setProperty('--sway-delay',`${(cord*.11).toFixed(2)}s`);
  string.style.setProperty('--sway-angle',`${2.6+(cord%4)*.25}deg`);
  for(let slot=0;slot<WISH_SLOTS;slot++){
   const index=cord*WISH_SLOTS+slot;
   const wish=rows[index];
   if(wish.color){
    const button=wishButton('',()=>showWishPaper(rows,index,button),'wish-slot hung');
    button.dataset.slot=index;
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
 const dust=element('span','','wish-dust');
 dust.setAttribute('aria-hidden','true');
 const heart=wishHeart();
 heart.style.setProperty('--wish-color',color);
 dust.append(heart);
 target.append(dust);

 const animations=[heart.animate(
  [{opacity:1,transform:'scale(1)'},{opacity:.55,offset:.35},{opacity:0,transform:'scale(.74)'}],
  {duration:600,easing:'ease-out',fill:'forwards'})];
 const shades=[color,'#ffe6f0','#fff7d8','#fff'];
 for(let i=0;i<24;i++){
  const star=element('i','','media-trail-particle wish-spark');
  const angle=i*2.39996;
  const radius=18+Math.random()*48;
  const x=Math.cos(angle),y=Math.sin(angle);
  star.style.left=`${50+x*(10+Math.random()*23)}%`;
  star.style.top=`${48+y*(10+Math.random()*22)}%`;
  star.style.color=shades[i%shades.length];
  dust.append(star);
  animations.push(star.animate([
   {opacity:0,transform:'translate(-50%,-50%) scale(.25)'},
   {opacity:1,offset:.24},
   {opacity:0,transform:`translate(${x*radius}px,${y*radius-19}px) rotate(${i*23}deg) scale(.15)`}
  ],{duration:560+Math.random()*330,delay:Math.random()*120,easing:'ease-out',fill:'both'}));
 }
 Promise.allSettled(animations.map(animation=>animation.finished)).then(()=>dust.remove());
}

function showWishPaper(rows,index,trigger){
 if(saving||coverBusy||$('wishBoard').querySelector('dialog[open]'))return;
 const original=rows[index];
 const isHung=Boolean(original.color);
 let folded=false;
 const draft={...original,color:wishColor(original.color)};
 const dialog=element('dialog','','wish-dialog');
 dialog.setAttribute('aria-labelledby','wishPaperTitle');
 const title=element('h2','Điều ước');
 title.id='wishPaperTitle';
 const close=wishButton('×',()=>dialog.close(),'wish-close');
 close.setAttribute('aria-label','Đóng');
 const stage=element('div','','wish-paper-stage');
 const shape=wishButton('',()=>setFolded(false),'wish-paper-shape');
 shape.setAttribute('aria-label','Mở trái tim để chỉnh sửa');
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
 const originalNote=[draft.left,draft.right].filter(Boolean).join('\n\n');
 const note=element(isHung?'p':'textarea',isHung?originalNote:'',isHung?'wish-note':'');
 if(!isHung){
  note.setAttribute('aria-label','Lời ước');
  note.placeholder='Viết lời ước…';
  note.maxLength=3002;
  note.value=originalNote;
 }
 const attachment=element('div','','wish-attachment');
 const notice=element('p','','wish-notice');
 notice.setAttribute('role','status');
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
 const fold=wishButton('Gấp trái tim',()=>{
  draft.left=note.value.trim();
  setFolded(true);
 });
 const hang=wishButton('Treo điều ước',()=>{
  if(!folded)return;
  Object.assign(original,draft);
  finish(true);
 });
 const complete=wishButton('Tâm nguyện đã được thực hiện!',()=>{
  Object.assign(original,newWish());
  delete original.original;
  finish(false);
 });
 actions.append(...(isHung?[complete]:[fold,hang]));
 if(!isHung)dialog.append(close,title,palette,stage);
 else dialog.append(close,title);
 dialog.append(inside,notice,actions);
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
   changed();
  }
  notice.textContent='';
  updateImage();
  attachment.querySelector('.photo-box.has-image, .photo-trigger')?.focus({preventScroll:true});
 }
 function setFolded(value){
  folded=value;
  dialog.dataset.phase=value?'folded':'open';
  inside.hidden=value;
  notice.hidden=value;
  stage.hidden=!value;
  fold.hidden=value;
  hang.hidden=!value;
  (value?shape:note).focus({preventScroll:true});
 }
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
  if(motionAllowed()&&inside.animate)inside.animate(
   [{opacity:0,transform:'scale(.78,.9)'},{opacity:1,transform:'none'}],
   {duration:460,easing:'cubic-bezier(.24,.72,.2,1)'});
 }else setFolded(false);
}
