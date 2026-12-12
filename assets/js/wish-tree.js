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
 const outline=[[.5,.15],[.35,.03],[.19,.02],[.07,.12],[.02,.29],[.08,.5],
  [.5,.97],[.92,.5],[.98,.29],[.93,.12],[.81,.02],[.65,.03]];
 ink.beginPath();
 for(const [x,y] of outline)ink.lineTo(x*width,y*height);
 ink.closePath();
 ink.clip();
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
