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

// A front-on model of a 20 × 5 strip: 400 drawing units by 100.
// Each crease action owns a single pose; the two ends share mirrored geometry.
const foldRect=(x1,y1,x2,y2)=>[[x1,y1],[(x1+x2)/2,y1],[x2,y1],[x2,y2],[x1,y2],[x1,(y1+y2)/2]];
const foldMirror=points=>points.map(([x,y])=>[400-x,y]);
const foldShift=(points,delta)=>points.map(([x,y])=>[x+delta,y]);
const foldPath=points=>`polygon(${points.map(([x,y])=>`${x/4}% ${y}%`).join(',')})`;
const foldPoint=points=>points.map(()=>points[0]);
const foldTriangle=(x,y,dx,dy,flat=false)=>{
 const edge=[x+dx,y],tip=flat?[x,y]:[x+dx,y+dy],crease=[x,y+dy];
 return [edge,tip,tip,crease,crease,edge];
};

const foldCornerTriangle=(start,end,tip)=>[start,tip,tip,end,end,start];
const reflectFoldTip=(tip,[ax,ay],[bx,by])=>{
 const dx=bx-ax,dy=by-ay;
 const projection=((tip[0]-ax)*dx+(tip[1]-ay)*dy)/(dx*dx+dy*dy);
 return [2*(ax+dx*projection)-tip[0],2*(ay+dy*projection)-tip[1]];
};

const FOLD_FACE_KINDS=[
 'middle','left','right','flap','flap','flap','flap','upper','pleat','pleat',
 'corner','corner','corner','corner','corner','corner','corner','corner',
 'tab','tab','tab','tab'
];
const WISH_FLAT=[
 foldRect(100,0,300,100),foldRect(0,0,100,100),foldRect(300,0,400,100),
 ...FOLD_FACE_KINDS.slice(3).fill(null)
];

function buildWishFolds(){
 const [band,left,right]=[0,1,2];
 const folds=[];
 const pose=[...WISH_FLAT];
 let guides=[],side='strip';
 const add=(label,direction,hint,changes={},options={})=>{
  Object.assign(pose,changes);
  guides=options.guides??guides;
  side=options.side??side;
  folds.push({label,direction,hint,pose:[...pose],guides,side,turn:options.turn,corner:options.corner});
 };
 const full=()=>({[band]:WISH_FLAT[band],[left]:WISH_FLAT[left],[right]:WISH_FLAT[right]});

 add('Gập đôi dải giấy','left','Đưa đầu phải trùng đầu trái để lấy nếp chính giữa.',
  {[band]:foldRect(100,0,200,100),[right]:foldRect(0,0,100,100)});
 add('Mở nếp giữa','right','Trải dải giấy ra, giữ nếp ở chính giữa.',full(),{guides:[50]});
 add('Gập đầu phải vào giữa','left','Đưa mép ngoài phải đến nếp giữa.',{[right]:foldRect(200,0,300,100)});
 add('Gập đầu trái vào giữa','right','Đưa mép ngoài trái đến nếp giữa.',{[left]:foldRect(100,0,200,100)});
 add('Mở đầu trái','left','Mở lại đầu trái để lộ nếp thứ nhất.',{[left]:WISH_FLAT[left]});
 add('Mở đầu phải','right','Mở lại đầu phải. Dải giấy có bốn ô vuông.',full(),{guides:[25,50,75]});

 add('Tạo nếp phụ bên phải','left','Gập đôi ô thứ hai từ phải vào nếp giữa.',
  {[band]:foldRect(100,0,250,100),[right]:foldRect(200,0,300,100)});
 add('Mở nếp phụ bên phải','right','Mở ô vừa gập để lại nếp phụ riêng.',full(),{guides:[25,50,62.5,75]});
 add('Gập phần ngoài bên phải','left','Gập phần chữ nhật ngoài phải theo nếp phụ.',
  {[band]:foldRect(100,0,283,100),[right]:foldRect(267,0,367,100)},{guides:[]});
 add('Tạo nếp phụ bên trái','right','Gập đôi ô thứ hai từ trái về nếp giữa.',
  {[band]:foldRect(150,0,283,100),[left]:foldRect(100,0,200,100)});
 add('Mở nếp phụ bên trái','left','Mở lớp trái để lộ nếp vừa tạo.',
  {[band]:foldRect(100,0,283,100),[left]:WISH_FLAT[left]},{guides:[25,37.5,50,62.5]});
 add('Gập phần ngoài bên trái','right','Đưa phần chữ nhật ngoài trái vào theo nếp phụ.',
  {[band]:foldRect(117,0,283,100),[left]:foldRect(33,0,133,100)},{guides:[]});

 // The pleats reveal a top layer over the continuous backing strip.
 // Trimming that outline exposes the paper underneath each folded corner.
 const upper=7;
 const layerLeft=94,layerRight=306;
 let corners=[0,0,0,0];
 function upperLayer(){
  const [topLeft,bottomLeft,topRight,bottomRight]=corners;
  return [[layerLeft+topLeft,0],[layerRight-topRight,0],
   [layerRight,topRight],[layerRight,100-bottomRight],
   [layerRight-bottomRight,100],[layerLeft+bottomLeft,100],
   [layerLeft,100-bottomLeft],[layerLeft,topLeft]];
 }
 function corner(label,direction,hint,index,depth){
  const length=depth||corners[index];
  corners[index]=depth;
  const top=index%2===0;
  const mirror=index>1?foldMirror:points=>points;
  const triangle=flat=>mirror(foldTriangle(layerLeft,top?0:100,length,top?length:-length,flat));
  add(label,direction,hint,{
   [upper]:upperLayer(),
   [3+index]:depth?triangle(false):null
  },{corner:{face:3+index,flat:triangle(true)}});
 }
 add('Lật sang mặt sau','up','Lật dải giấy. Hai nếp ở hai đầu tạo lớp giấy nổi ở giữa.',
  {...full(),[left]:foldRect(33,0,100,100),[right]:foldRect(300,0,367,100),[upper]:upperLayer()},
  {side:'corners',turn:'Y'});
 corner('Gập góc trong trên trái','down','Chỉ gập góc trên trái của lớp giấy nổi.',0,19);
 corner('Gập góc trong dưới trái','up','Gập góc dưới trái của lớp giấy nổi theo đường chéo.',1,19);
 corner('Gập góc trong trên phải','down','Gập góc trên phải của lớp giấy nổi theo đường chéo.',2,19);
 corner('Gập góc trong dưới phải','up','Gập góc dưới phải của lớp giấy nổi theo đường chéo.',3,19);
 corner('Mở góc ngoài bên trái','left','Nhấc riêng vạt ngoài vừa lấy nếp ở bên trái.',0,0);
 corner('Gập lại vạt ngoài trái','right','Gập riêng vạt trái theo nếp nhỏ sát mép.',0,13);
 corner('Mở góc ngoài bên phải','right','Nhấc riêng vạt ngoài vừa lấy nếp ở bên phải.',2,0);
 corner('Gập lại vạt ngoài phải','left','Gập riêng vạt phải theo nếp nhỏ sát mép.',2,13);

 const topPleat=8,bottomPleat=9;
 // The flattened middle still contains two layers of paper folded over the band.
 const pleats=(start,end,depth=8)=>({
  [topPleat]:[[start,22],[(start+end)/2,22],[end,22],[end-7,22+depth],[start+7,22+depth],[start,22]],
  [bottomPleat]:[[start+7,75-depth],[(start+end)/2,75-depth],[end-7,75-depth],[end,75],[start,75],[start,75]]
 });
 add('Kéo và miết phần giữa bên trái','left','Kéo vạt của lớp trên ra rồi ép phẳng lên lớp giấy bên dưới.',
  {[band]:[[94,22],[200,0],[306,0],[306,100],[94,75],[94,50]],[left]:WISH_FLAT[left],3:null,4:null,
   [upper]:[[94,22],[293,0],[306,13],[306,81],[287,100],[94,75],[94,75],[94,22]]});
 add('Kéo và miết phần giữa bên phải','right','Ép phẳng tương tự ở bên phải để tạo dải giữ lời ước.',
  {[band]:foldRect(94,22,306,75),[right]:WISH_FLAT[right],5:null,6:null,[upper]:null,...pleats(100,300)});
 add('Lật mặt có dải lời ước','up','Lật sang mặt phẳng. Hai ô vuông nằm trên dải ngang.',
  {[topPleat]:null,[bottomPleat]:null},{side:'squares',turn:'X'});

 const endSquare=[[16,0],[16,0],[68,0],[68,0],[68,100],[16,100]];
 const strip=foldRect(66,22,334,75);
 add('Gập đôi ô vuông phải','left','Gập ô phải theo nếp dọc.',
  {[band]:foldRect(94,22,334,75),[right]:foldMirror(endSquare)});
 add('Gập đôi ô vuông trái','right','Gập ô trái theo nếp dọc tương tự.',
  {[band]:strip,[left]:endSquare});

 // From the back, the two pleats sit above the band and terminate in
 // the small tucked corners where the band meets each folded wing.
 const topTab=foldCornerTriangle([57,22],[76,32],[70,22]);
 const bottomTab=foldCornerTriangle([57,75],[76,65],[70,75]);
 add('Lật giấy trước khi tạo góc','down','Đặt mặt có các vạt lên trên.',
  {...pleats(66,334,10),18:topTab,19:bottomTab,20:foldMirror(topTab),21:foldMirror(bottomTab)},
  {side:'tabs',turn:'X'});

 const bottom=[[16,0],[16,0],[68,0],[68,0],[68,100],[16,56]];
 const innerTop=[[16,0],[16,0],[46,0],[68,18],[68,100],[16,56]];
 const outerTop=[[16,19],[30,0],[46,0],[68,18],[68,100],[16,56]];
 const heart=[[16,19],[27,4],[51,4],[68,18],[68,100],[16,56]];
 const cornerFolds=[
  ['Gập chéo góc dưới','up','Gập góc dưới lên sát cạnh bên để làm mũi tim.',bottom,[16,56],[68,100],[16,100]],
  ['Gập góc trên sát dải','down','Gập góc nằm gần dải lời ước vào trong.',innerTop,[46,0],[68,18],[68,0]],
  ['Gập góc ngoài',null,'Gập góc ngoài vào theo đường chéo.',outerTop,[16,19],[30,0],[16,0]]
 ];
 for(const [side,key,mirror,outerDirection,firstFlap] of [
  ['phải',right,foldMirror,'left',10],['trái',left,points=>points,'right',14]
 ]){
  cornerFolds.forEach(([label,direction,hint,outline,start,end,tip],index)=>{
   const face=firstFlap+index;
   const foldedTip=reflectFoldTip(tip,start,end);
   add(`${label} bên ${side}`,direction??outerDirection,hint,{
    [key]:mirror(outline),[face]:mirror(foldCornerTriangle(start,end,foldedTip))
   },{corner:{face,flat:mirror(foldCornerTriangle(start,end,tip))}});
  });
  const lip=mirror([[27,4],[30,0],[30,0],[46,0],[46,0],[51,4]]);
  const turnLip=points=>points.map(([x,y])=>[x,y<4?8-y:y]);
  const face=firstFlap+3;
  add(`Miết đỉnh nửa tim bên ${side}`,'down','Gập mép trên xuống một chút để tạo cạnh vát.',{
   [key]:mirror(heart),[face]:turnLip(lip),
   [firstFlap+1]:turnLip(pose[firstFlap+1]),[firstFlap+2]:turnLip(pose[firstFlap+2])
  },{corner:{face,flat:lip}});
 }

 const rightHeart=foldMirror(heart);
 const backLayers=Object.fromEntries(FOLD_FACE_KINDS.slice(topPleat).map((_,index)=>[index+topPleat,null]));
 add('Lật ra mặt trước','up','Kiểm tra hai nửa tim và phần lời ước ở giữa.',backLayers,{side:'heart',turn:'Y'});
 add('Khép nửa phải','left','Gấp dải bên phải về nếp giữa.',{[right]:foldShift(rightHeart,-134),[band]:foldRect(66,22,202,75)});
 add('Khép nửa trái','right','Gấp phần bên trái để hai mép tim gặp nhau.',
  {[left]:foldShift(heart,134),[band]:foldRect(200,22,200,75)});
 return folds;
}
const WISH_FOLDS=buildWishFolds();

function foldExtent(points){
 const xs=points.map(([x])=>x);
 return [Math.min(...xs),Math.max(...xs)];
}

function foldShadow(frame,index){
 if(!frame[index]||index===0)return false;
 if(index>=3)return true;
 // The wing casts a shadow only when it actually overlaps the strip.
 const [left,right]=foldExtent(frame[index]);
 const [innerLeft,innerRight]=foldExtent(frame[0]);
 return Math.min(right,innerRight)-Math.max(left,innerLeft)>6;
}

function foldContact(frame,index,side){
 const panel=frame[index];
 if(!panel||index>2)return 'none';

 if(index===0&&side==='squares'){
  const [,leftEdge]=foldExtent(frame[1]);
  const [rightEdge]=foldExtent(frame[2]);
  return `linear-gradient(90deg,#62304c3a ${leftEdge/4}%,transparent ${leftEdge/4+2}% ${rightEdge/4-2}%,#62304c29 ${rightEdge/4}%)`;
 }
 if(index===0&&side==='tabs'){
  return 'linear-gradient(180deg,transparent 31%,#63304838 32%,transparent 38% 59%,#fff3 64%,transparent 66%)';
 }
 if(index===0||side==='squares'||side==='heart'||panel===WISH_FLAT[index])return 'none';
 const [start,end]=foldExtent(panel);
 const [bandStart,bandEnd]=foldExtent(frame[0]);
 const edge=index===1?end:start;
 if(Math.min(Math.abs(edge-bandStart),Math.abs(edge-bandEnd))>18&&
    Math.min(end,bandEnd)-Math.max(start,bandStart)<1)return 'none';
 const x=edge/4;
 if(side==='tabs'){
  // The interior margin is now a rounded paper hinge lit from above.
  return index===1
   ? `linear-gradient(90deg,transparent ${x-2}%,#fff4 ${x-.55}%,#63304822 ${x}%)`
   : `linear-gradient(90deg,#63304824 ${x}%,#fff3 ${x+.55}%,transparent ${x+2}%)`;
 }
 return index===1
  ? `linear-gradient(90deg,transparent ${x-1.5}%,#63304831 ${x-.3}%,#fff3 ${x-.1}%,transparent ${x}%)`
  : `linear-gradient(90deg,transparent ${x}%,#fff3 ${x+.1}%,#63304831 ${x+.3}%,transparent ${x+1.5}%)`;
}

function foldLift(from,to,direction,isCorner){
 const horizontal=direction==='left'||direction==='right';
 const [beforeLeft,beforeRight]=foldExtent(from||to);
 const [afterLeft,afterRight]=foldExtent(to||from);
 const hingeX=(beforeLeft+beforeRight+afterLeft+afterRight)/16;
 const sign=direction==='left'||direction==='up'?-1:1;
 return {
  origin:horizontal?`${hingeX}% 50%`:`50% ${sign<0?65:35}%`,
  rotation:`rotate${horizontal?'Y':'X'}(${sign*(isCorner?18:36)}deg)`
 };
}

const FOLD_FLAT_SHADOW='drop-shadow(0 0 0 transparent) drop-shadow(0 0 0 transparent)';
const FOLD_EDGE_SHADOW='drop-shadow(.5px .7px .45px #52243b62) drop-shadow(1px 2px 1.5px #5c29443d)';
const FOLD_LIFTED_SHADOW='drop-shadow(1px 1.5px 1px #52243b52) drop-shadow(2.5px 5px 3px #5c29446b)';

function foldCreaseSpan(frame,position){
 const x=position*4;
 const intersections=frame.slice(0,3).flatMap(points=>points.flatMap(([x1,y1],i)=>{
  const [x2,y2]=points[(i+1)%points.length];
  if(x<Math.min(x1,x2)||x>Math.max(x1,x2))return [];
  if(x1===x2)return [y1,y2];
  return [y1+(y2-y1)*(x-x1)/(x2-x1)];
 }));
 if(intersections.length<2)return null;
 return [Math.min(...intersections),Math.max(...intersections)];
}

function wishFoldingDialog(onDone){
 const panel=element('section','','wish-folding');
 panel.hidden=true;
 const paper=element('div','','wish-fold-model');
 paper.setAttribute('aria-hidden','true');
 const faces=FOLD_FACE_KINDS.map(kind=>{
  const layer=element('span','',`wish-fold-face wish-fold-${kind}`);
  const surface=element('span','','wish-fold-surface');
  layer.append(surface);
  return {layer,surface};
 });
 const creases=[25,37.5,50,62.5,75].map(position=>{
  const line=element('span','','wish-fold-crease');
  line.style.left=`${position}%`;
  return {line,position};
 });
 paper.append(...faces.map(({layer})=>layer),...creases.map(({line})=>line));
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
  else status();
 });
 paper.addEventListener('pointercancel',()=>{startGesture=undefined;});
 function status(){
  const fold=WISH_FOLDS[step];
  if(!fold)return;
  const swipe={left:'←',right:'→',up:'↑',down:'↓'}[fold.direction];
  hint.textContent=`${step+1} / ${WISH_FOLDS.length} · ${fold.hint}${auto?'':` Vuốt ${swipe}`}`;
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
   if(motionAllowed()&&paper.animate&&fold.turn){
    if(!await turnPaper(fold,run))return;
   }else if(motionAllowed()&&paper.animate){
    const timing={duration:auto?290:460,easing:'cubic-bezier(.24,.7,.28,1)'};
    paper.dataset.folding='true';
    animations=faces.flatMap(({layer,surface},index)=>{
     const flat=fold.corner?.face===index?fold.corner.flat:null;
     const from=current[index]||flat,to=fold.pose[index]||flat;
     if(from===to)return [];
     layer.hidden=false;
     const initialShadow=foldShadow(current,index)?FOLD_EDGE_SHADOW:FOLD_FLAT_SHADOW;
     const settledShadow=foldShadow(fold.pose,index)?FOLD_EDGE_SHADOW:FOLD_FLAT_SHADOW;
     const startPath=foldPath(from||foldPoint(to));
     const endPath=foldPath(to||foldPoint(from));
     const lifts=fold.corner?Boolean(flat):index===1||index===2;
     const frames=[
      {clipPath:startPath,opacity:from?1:0,transform:'none',filter:'brightness(1)'},
      {clipPath:endPath,opacity:to?1:0,transform:'none',filter:'brightness(1)'}
     ];
     const motions=[];
     if(lifts){
      const {origin,rotation}=foldLift(from,to,fold.direction,Boolean(flat));
      surface.style.transformOrigin=origin;
      // A corner turns edge-on against its own hinge before landing on the paper.
      const middle=flat?foldPath(from.map(([x,y],i)=>[(x+to[i][0])/2,(y+to[i][1])/2])):undefined;
      frames.splice(1,0,{
       offset:.48,
       ...(middle?{clipPath:middle}:{}),
       transform:flat?'none':`perspective(460px) translateZ(9px) ${rotation}`,
       filter:flat?'brightness(1.13)':'brightness(1.19)'
      });
      motions.push(layer.animate([
       {filter:initialShadow},{filter:flat?FOLD_EDGE_SHADOW:FOLD_LIFTED_SHADOW,offset:.48},{filter:settledShadow}
      ],timing));
     }
     motions.push(surface.animate(frames,timing));
     return motions;
    });
    await Promise.allSettled(animations.map(motion=>motion.finished));
   }
   if(run!==session)return;
   paint(fold.pose,fold.guides,fold.side);
   paper.dataset.fold=++step;
   status();
  }while(auto&&step<WISH_FOLDS.length);
  busy=false;
  next.disabled=false;
  if(step===WISH_FOLDS.length){stop(false);onDone();}
  else next.focus({preventScroll:true});
 }
 async function turnPaper(fold,run){
  const duration=auto?145:230;
  const sign=fold.direction==='up'?-1:1;
  const edge=angle=>`perspective(650px) rotate${fold.turn}(${angle}deg)`;
  function half(from,to,easing){
   const motion=paper.animate([{transform:from},{transform:to}],{duration,easing,fill:'both'});
   animations=[motion];
   return motion;
  }
  paper.dataset.folding='true';
  const away=half(edge(0),edge(90*sign),'ease-in');
  await away.finished.catch(()=>{});
  if(run!==session)return false;

  // Exchange the visible layer stack while the paper is edge-on.
  paint(fold.pose,fold.guides,fold.side);
  const toward=half(edge(-90*sign),edge(0),'ease-out');
  away.cancel();
  await toward.finished.catch(()=>{});
  if(run!==session)return false;
  toward.cancel();
  return true;
 }
 function paint(frame,guides=[],side='strip'){
  current=frame;
  paper.dataset.side=side;
  delete paper.dataset.folding;
  for(const [index,{layer,surface}] of faces.entries()){
   layer.hidden=!frame[index];
   layer.dataset.raised=String(foldShadow(frame,index));
   if(frame[index]){
    surface.style.clipPath=foldPath(frame[index]);
    surface.style.setProperty('--wish-fold-contact',foldContact(frame,index,side));
   }
  }
  for(const {line,position} of creases){
   const span=guides.includes(position)?foldCreaseSpan(frame,position):null;
   line.hidden=!span;
   if(span){
    line.style.top=`${span[0]}%`;
    line.style.height=`${span[1]-span[0]}%`;
   }
  }
 }
 function start(automatic,returnToPaper){
  auto=automatic;
  onBack=returnToPaper;
  step=0;
  paper.dataset.fold=0;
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
