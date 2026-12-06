const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'../assets/js/media.js'),'utf8').replace('return {isRef,upload,warning,open};','return {isRef,upload,warning,open,startSparkleTrail};');
let id=0;const queue=new Map();const border={clientWidth:800,clientHeight:600,children:[],append(el){this.children.push(el)},replaceChildren(){this.children=[]}};
const mq={matches:false,addEventListener(){},removeEventListener(){}};const ctx={document:{hidden:false,body:{classList:{contains:()=>false}},createElement:()=>({style:{}}),addEventListener(){},removeEventListener(){}},matchMedia:()=>mq,ResizeObserver:class{observe(){}disconnect(){}},MutationObserver:class{observe(){}disconnect(){}},requestAnimationFrame:f=>{queue.set(++id,f);return id},cancelAnimationFrame:n=>queue.delete(n),Math,console};
vm.createContext(ctx);vm.runInContext(code+'\nthis.start=ProAniMedia.startSparkleTrail;',ctx);const stop=ctx.start(border);
function frame(t){const pending=[...queue.values()];queue.clear();for(const f of pending)f(t)}
let visible=0;for(let t=16;t<26000;t+=16){frame(t);for(const p of border.children){if(Number(p.style.opacity)>0){visible++;assert(!/NaN|undefined/.test(p.style.transform));}}}
assert.equal(border.children.length,64);assert(visible>100);console.log('PASS sparkle runtime, finite transforms and visible particles');
stop();assert.equal(queue.size,0);assert.equal(border.children.length,0);console.log('PASS sparkle cleanup');
