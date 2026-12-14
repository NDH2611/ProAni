'use strict';

const Music = (() => {
 const screen = document.getElementById('music');
 const find = selector => screen.querySelector(selector);
 const audio = find('audio');
 const dialog = find('dialog');
 const list = find('.music-list');
 const playerTitle = find('.music-title span');
 const image = find('.music-cover img');
 const seek = find('.music-seek');
 const heart = find('.music-heart');
 const sky = find('.music-sky');
 const heartPaint = heart.getContext('2d');
 const skyPaint = sky.getContext('2d');
 const playButton = find('[data-transport=play]');
 const transport = action => find('[data-transport='+action+']');
 let tracks = [], revision = 0, selected = null, session = 0;
 let active = false, busy = false, loaded = false, repeat = false, raf = 0, playbackVersion = 0;
 let audioContext, analyser, spectrum;
 let strength = 0;

 const stars = Array.from({length:156},()=>[Math.random(),Math.random(),Math.random()]);
 const heartColors = ['#ae425d','#e46579','#ff8792','#ffaaa2','#ffd9c9'];
 const baseColors = ['#79566c','#a78092','#d5a5b0','#f3d9cd'];
 const outline = Array.from({length:144},(_,index)=>{
  const t=index*2*Math.PI/144;
  return [Math.sin(t)**3/2,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/32];
 });
 function heartDepth(x,y){
  let inside=false, edge=Infinity;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
   const [ax,ay]=outline[i], [bx,by]=outline[j];
   if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
   edge=Math.min(edge,(x-ax)**2+(y-ay)**2);
  }
  return inside?Math.sqrt(edge):-1;
 }

 const particles = Array.from({length:5200},(_,index)=>{
  const rim=index%3===0;
  let x,y,depth;
  if(rim){
   [x,y]=outline[Math.floor(Math.random()*outline.length)];
   x+=(Math.random()-.5)*.052;
   y+=(Math.random()-.5)*.052;
   depth=0;
  }else{
   do{
    x=Math.random()-.5;
    y=Math.random()*.96-.42;
    depth=heartDepth(x,y);
   }while(depth<0);
  }
  const light=Math.random();
  const edgeLight=Math.max(0,1-depth*6);
  const color=heartColors[Math.min(4,Math.floor(light*3.3+edgeLight*1.3))];
  return [x,y*.94,color,(.33+light*.64)*(.54+edgeLight*.46),.55+light*.92,Math.random()*Math.PI*2];
 });
 const pedestal = Array.from({length:1700},(_,index)=>{
  const angle=Math.random()*2*Math.PI;
  const ring=index%3===0;
  const r=ring?.89+Math.random()*.09:Math.sqrt(Math.random())*.91;
  const light=Math.random();
  return [angle,r,baseColors[Math.floor(light*baseColors.length)],(.22+light*.57)*(ring?.98:.81),.45+light*.72];
 });
 let lastFrame=0, time=0;

 function note(message = '', inDialog = dialog.open) {
  const el = find(inDialog ? '.music-dialog-status' : '.music-status');
  el.textContent = message;
  el.hidden = !message;
 }

 function paintStars(){
  skyPaint.clearRect(0,0,sky.width,sky.height);
  for(const [x,y,light] of stars){
   const dot = .6+light*1.3;
   skyPaint.globalAlpha = .15+light*.68;
   skyPaint.fillStyle = light>.73?'#ffe7ba':'#c3d8ff';
   skyPaint.fillRect(x*sky.width,y*sky.height,dot,dot);
  }
  skyPaint.globalAlpha=1;
 }

 function paintHeart(){
  const w=heart.width, h=heart.height;
  heartPaint.clearRect(0,0,w,h);
  let energy=0;
  if(analyser && !audio.paused && screen.dataset.playing==='true' && motionAllowed()){
   analyser.getByteFrequencyData(spectrum);
   for(let i=1;i<=12;i++)energy+=spectrum[i];
   energy/=12*255;
  }
  strength+=(energy-strength)*(energy>strength?.36:.16);
  const density=heart.width/heart.clientWidth||1;
  const size=Math.min(w*.78,h*.74,410*density);
  const centerY=h*.46-size*.22;
  const baseY=centerY+size*.70;
  const mobile=heart.clientWidth<430;
  const currentSize=size*(1+.09*strength);
  const shift=time*.00029;

  for(let i=0;i<pedestal.length;i+=mobile?2:1){
   const [angle,r,color,alpha,point]=pedestal[i];
   const theta=angle+shift*(i%3===0?.45:1);
   const spread=1+strength*.10;
   const x=w/2+Math.cos(theta)*r*size*.53*spread;
   const y=baseY+Math.sin(theta)*r*size*.18*spread;
   heartPaint.fillStyle=color;
   heartPaint.globalAlpha=alpha*(.79+Math.sin(theta)*.21);
   heartPaint.fillRect(x,y,point*density,point*density);
  }

  for(let i=0;i<particles.length;i+=mobile?2:1){
   const [x,y,color,alpha,point,phase]=particles[i];
   const ripple=1+strength*Math.sin(phase+shift*17)*.042;
   const shimmer=.85+Math.sin(phase+shift*12)*.15;
   heartPaint.fillStyle=color;
   heartPaint.globalAlpha=alpha*shimmer;
   const dot=point*density*(1+strength*.24);
   heartPaint.fillRect(w/2+x*currentSize*ripple,centerY+y*currentSize*ripple,dot,dot);
  }
  heartPaint.globalAlpha=1;
 }

 function canAnimate(){
  return active&&screen.dataset.playing==='true'&&!document.hidden&&motionAllowed();
 }

 function syncMotion(){
  if(!active)return;
  if(canAnimate()){
   if(!raf)raf=requestAnimationFrame(animate);
  }else{
   cancelAnimationFrame(raf);
   raf=0;
   strength=0;
   paintHeart();
  }
 }

 function animate(now){
  raf=0;
  if(!active)return;
  if(now-lastFrame>=30){
   time+=lastFrame?Math.min(now-lastFrame,45):0;
   lastFrame=now;
   paintHeart();
  }
  if(canAnimate())raf=requestAnimationFrame(animate);
 }

 function resize(){
  if(!active)return;
  const density=Math.min(devicePixelRatio||1,1.6);
  for(const layer of [heart,sky]){
   layer.width=Math.max(1,Math.round(layer.clientWidth*density));
   layer.height=Math.max(1,Math.round(layer.clientHeight*density));
  }
  paintStars();
  if(!raf)paintHeart();
 }

 function connectAudio(){
  if(!audioContext){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)return;
   audioContext=new Context();
   analyser=audioContext.createAnalyser();
   analyser.fftSize=1024;
   analyser.smoothingTimeConstant=.72;
   spectrum=new Uint8Array(analyser.frequencyBinCount);
   audioContext.createMediaElementSource(audio).connect(analyser);
   analyser.connect(audioContext.destination);
  }
  if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
 }

 const current = () => tracks.find(track=>track.id===selected);
 function neighboringTrack(step){
  const index=tracks.findIndex(track=>track.id===selected);
  if(index<0)return step>0?tracks[0]:null;
  return tracks[index+step] || (repeat ? tracks[(index+step+tracks.length)%tracks.length] : null);
 }

 function updateTransport(){
  const playing = !audio.paused && !audio.ended;
  screen.dataset.playRequested=String(playing);
  playButton.setAttribute('aria-label',playing?'Tạm dừng':'Phát');
  playButton.title=playing?'Tạm dừng':'Phát';
  playButton.disabled=!tracks.length;
  transport('previous').disabled=!neighboringTrack(-1);
  transport('next').disabled=!neighboringTrack(1);
 }

 function updatePlayer(){
  const track=current();
  playerTitle.textContent=track?.title||'Danh sách phát';
  const cover=track?.cover;
  image.hidden=!cover;
  if(cover){if(image.getAttribute('src')!==cover)image.src=cover;}
  else image.removeAttribute('src');
  image.nextElementSibling.hidden=Boolean(cover);
  updateTransport();
 }

 function playbackState(playing){
  screen.dataset.playing=String(playing);
  updateTransport();
  syncMotion();
 }

 function resetTrack(){
  ++playbackVersion;
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
  selected=null;
  playbackState(false);
  updatePlayer();
 }

 async function playTrack(track){
  if(!track||!active)return;
  const version=++playbackVersion;
  if(track.id!==selected){
   selected=track.id;
   audio.src=track.audio;
   audio.playbackRate=Number(find('.music-speed').value);
   updatePlayer();
   renderList();
  }
  try{
   connectAudio();
   await audio.play();
  }catch(error){
   if(active&&version===playbackVersion&&error.name!=='AbortError')note('Không phát được bài hát. Hãy thử lại.',false);
  }
 }

 const timeText = seconds => Number.isFinite(seconds) ? Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0') : '0:00';
 function updateProgress(){
  seek.disabled=!Number.isFinite(audio.duration)||audio.duration<=0;
  seek.max=seek.disabled?1:audio.duration;
  seek.value=audio.currentTime||0;
  find('.music-elapsed').textContent=timeText(audio.currentTime);
  find('.music-duration').textContent=timeText(audio.duration);
 }

 audio.addEventListener('play',updateTransport);
 audio.addEventListener('playing',()=>playbackState(true));
 for(const event of ['pause','waiting','emptied','error'])audio.addEventListener(event,()=>playbackState(false));
 for(const event of ['timeupdate','loadedmetadata','emptied'])audio.addEventListener(event,updateProgress);
 audio.addEventListener('ended',()=>{
  playbackState(false);
  const next=neighboringTrack(1);
  if(next){if(next.id===selected)audio.currentTime=0;playTrack(next);}
 });
 seek.oninput=()=>{audio.currentTime=Number(seek.value);};
 find('.music-speed').onchange=event=>{audio.playbackRate=Number(event.target.value);};
 playButton.onclick=()=>{if(audio.paused)playTrack(current()||tracks[0]);else audio.pause();};
 transport('previous').onclick=()=>playTrack(neighboringTrack(-1));
 transport('next').onclick=()=>playTrack(neighboringTrack(1));
 transport('repeat').onclick=event=>{
  repeat=!repeat;
  event.currentTarget.setAttribute('aria-pressed',String(repeat));
  updateTransport();
 };

 function button(text,label,action){
  const control=document.createElement('button');
  control.type='button';
  control.textContent=text;
  control.setAttribute('aria-label',label);
  control.title=label;
  control.onclick=action;
  return control;
 }

 function chooseCover(track){
  const input=document.createElement('input');
  input.type='file';
  input.accept='image/png,image/jpeg,image/webp';
  input.onchange=()=>{
   if(!input.files[0])return;
   changeList(async()=>{
    const cover=await ProAniAuth.uploadMedia(input.files[0]);
    return tracks.map(item=>item.id===track.id?{...item,cover}:item);
   });
  };
  input.click();
 }

 function editTitle(row,title,tools,track){
  if(busy)return;
  const form=document.createElement('form');
  form.className='music-rename';
  const input=document.createElement('input');
  input.type='text';
  input.maxLength=120;
  input.required=true;
  input.value=track.title;
  input.setAttribute('aria-label','Tên bài hát');
  const save=document.createElement('button');
  save.type='submit';
  save.textContent='Lưu';
  const cancel=()=>{
   form.remove();
   title.hidden=false;
   tools.hidden=false;
   tools.querySelector('[aria-label="Đổi tên bài"]').focus();
  };
  form.append(input,save,button('Hủy','Hủy đổi tên',cancel));
  form.onkeydown=event=>{
   if(event.key!=='Escape')return;
   event.preventDefault();
   event.stopPropagation();
   cancel();
  };
  form.onsubmit=async event=>{
   event.preventDefault();
   const name=input.value.trim();
   if(!name){input.focus();return;}
   if(name===track.title){cancel();return;}
   save.disabled=true;
   await changeList(()=>tracks.map(item=>item.id===track.id?{...item,title:name}:item));
   if(form.isConnected){save.disabled=false;input.focus();}
  };
  title.hidden=true;
  tools.hidden=true;
  row.append(form);
  input.focus();
  input.select();
 }

 function renderList(){
  const rows=tracks.map((track,index)=>{
   const row=document.createElement('li');
   row.dataset.current=String(track.id===selected);
   const title=button(track.title,'Phát '+track.title,()=>{dialog.close();playTrack(track);});
   title.className='music-track-title';
   const tools=document.createElement('div');
   tools.className='music-track-tools';
   const move=step=>changeList(()=>{
    const next=[...tracks];
    [next[index],next[index+step]]=[next[index+step],next[index]];
    return next;
   });
   const up=button('↑','Đưa bài lên',()=>move(-1));
   const down=button('↓','Đưa bài xuống',()=>move(1));
   [up.disabled,down.disabled]=[index===0,index===tracks.length-1];
   tools.append(up,down,
    button('Đổi tên','Đổi tên bài',()=>{
     editTitle(row,title,tools,track);
    }),
    button('Ảnh','Đổi ảnh bìa',()=>chooseCover(track)),
    button('Bỏ','Bỏ bài khỏi danh sách',()=>{
     if(confirm('Bỏ “'+track.title+'” khỏi danh sách phát?'))changeList(()=>tracks.filter(item=>item.id!==track.id));
    }));
   row.append(title,tools);
   return row;
  });
  list.replaceChildren(...rows);
  find('.music-empty').hidden=Boolean(tracks.length);
 }

 function install(snapshot){
  revision=snapshot.revision;
  tracks=snapshot.tracks;
  loaded=true;
  if(selected&&!current())resetTrack();
  updatePlayer();
  renderList();
 }

 async function readList(){
  const turn=session;
  const expected=revision;
  try{
   const snapshot=await ProAniAuth.getMusic();
   if(turn===session&&revision===expected)install(snapshot);
  }
  catch(error){if(turn===session)note('Không tải được danh sách phát. Mở lại để thử.');}
 }

 async function changeList(build){
  if(busy||!loaded)return;
  const turn=session;
  const expected=revision;
  busy=true;
  find('.music-upload button').disabled=true;
  note('Đang lưu…');
  try{
   const next=await build();
   if(turn!==session)return;
   const saved=await ProAniAuth.saveMusic({revision:expected,tracks:next});
   if(turn===session){install(saved);note();}
  }catch(error){
   if(turn!==session)return;
   if(error.status===409)await readList();
   if(turn===session)note(error.message||'Không lưu được thay đổi.');
  }finally{
   if(turn===session){busy=false;find('.music-upload button').disabled=false;}
  }
 }

 find('.music-cover').onclick=()=>{
  note('',true);
  dialog.showModal();
  if(!busy)readList();
 };

 find('.music-upload').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const file=find('.music-upload-file').files[0];
  const coverFile=find('.music-upload-cover').files[0];
  const title=find('.music-upload-title').value.trim()||file?.name.replace(/\.[^.]+$/,'');
  if(!file||!title)return;
  await changeList(async()=>{
   const audioUrl=await ProAniAuth.uploadMusic(file);
   const cover=coverFile?await ProAniAuth.uploadMedia(coverFile):null;
   const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
   return [...tracks,{id,title:title.slice(0,120),audio:audioUrl,cover}];
  });
  if(!find('.music-dialog-status').textContent.trim())form.reset();
 };

 return {
  syncMotion,
  enter(){
   ++session;
   active=true;
   loaded=false;
   tracks=[];
   list.replaceChildren();
   revision=0;
   busy=false;
   find('.music-upload button').disabled=false;
   find('.music-upload').reset();
   note('',false);
   refreshTetConstellations(find('.tet-constellations'));
   window.addEventListener('resize',resize);
   resize();
   updatePlayer();
   readList();
  },
  leave(){
   ++session;
   active=false;
   if(dialog.open)dialog.close();
   resetTrack();
   window.removeEventListener('resize',resize);
  },
 };
})();
