import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const scopes=['https://example.test/Palabra-del-dia/','https://example.test/Palabra-del-dia/4eso/'];
test('Optical modules use only the correct course cache and never cache API responses',async()=>{
 for(const [i,prefix] of ['', '4eso/'].entries()){
  const source=read(prefix+'sw.js'),name=source.match(/const CACHE = "([^"]+)";/)[1];
  const files=JSON.parse(source.match(/const OPTICS = (\[[^\n]*\]);/)[1]);
  const scope=scopes[i],key=new URL(files.find(p=>p.endsWith('/engine.js')),scope).href,handlers={};
  let reads=0,net=0;
  runInNewContext(source,{URL,Response,caches:{open:async n=>{assert.equal(n,name);return {match:async url=>{reads++;assert.equal(url,key);return new Response('local renderer');}}}},fetch:async()=>{net++;throw Error('offline');},self:{registration:{scope},addEventListener:(type,fn)=>handlers[type]=fn}});
  const request=(url,method='GET',mode='cors')=>{let response;handlers.fetch({request:{url,method,mode},respondWith:p=>response=p});return response;};
  assert.equal(await (await request(key)).text(),'local renderer');
  assert.equal(request(new URL(files[0],scopes[1-i]).href),undefined);
  assert.equal(request(key+'?token=example'),undefined);
  assert.equal(request(key,'POST'),undefined);
  assert.equal(request(key,'GET','navigate'),undefined);
  assert.equal(request('https://api.example.test/private'),undefined);
  assert.equal(request(scope+'rest/v1/private'),undefined);
  assert.equal(reads,1);assert.equal(net,0);
 }
});
test('Preferences are independent across course shells and respect modal suspension',()=>{
 const html=read('index.html'),dir=html.match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1];
 const s=read(dir+'/adapter.js');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const api=url=>new Function('moduleURL',pref+'\nreturn {STYLE_KEY,readStyle,wantsGlass};')(url);
 const a=api(scopes[0]+dir+'/adapter.js'),b=api(scopes[1]+dir+'/adapter.js');
 assert.notEqual(a.STYLE_KEY,b.STYLE_KEY);
 assert.equal(a.readStyle(),'classic');
 assert.equal(a.readStyle({getItem(){throw Error('disabled')}}),'classic');
 assert.equal(a.readStyle({getItem(key){assert.equal(key,a.STYLE_KEY);return 'glass';}}),'glass');
 assert.equal(a.wantsGlass('auto',{motion:true}),false);
 assert.equal(a.wantsGlass('glass',{motion:true}),true);
 for(const key of ['transparency','contrast','forced','suspended'])assert.equal(a.wantsGlass('glass',{[key]:true}),false);
 assert.equal(a.wantsGlass('glass',{supported:false}),false);
});

test('material procedural y muelles de repaso sin lectura del DOM privado',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {accentTexture,opticalAlpha,contrastRatio,reviewFrames,MAX_OPTICS,MAX_RIMS,MAX_MOTIONS}=new Function('moduleURL',pref+'\nreturn {accentTexture,opticalAlpha,contrastRatio,reviewFrames,MAX_OPTICS,MAX_RIMS,MAX_MOTIONS};')(scopes[0]+dir+'/adapter.js');
 const denied=new Proxy({}, {get(){throw Error('Private DOM read');}});
 const ops=[],ctx={createLinearGradient(...args){ops.push(args);return {addColorStop(...stop){ops.push(stop)}}},save(){},restore(){},fillRect(...args){ops.push(args)}};
 const texture=accentTexture(()=> 'dark',()=> '#d6a0ff');texture.drawDom(ctx,denied,{origin:{width:120,height:44}});texture.drawAround(ctx,denied,{width:120,height:44},10);
 assert.ok(ops.some(x=>x.join(',')==='0,0,120,44'));
 assert.ok(ops.some(x=>x.join(',')==='-10,-10,140,64'));
 assert.deepEqual([MAX_OPTICS,MAX_RIMS,MAX_MOTIONS],[2,2,5]);
 for(const [ink,bg] of [[[56,39,41,1],[255,250,250,1]],[[245,232,235,1],[48,36,41,1]],[[23,60,120,1],[255,250,250,1]]]){
  const a=opticalAlpha(ink,bg);assert.ok(a>0&&a<=.65);
  for(const extreme of [0,255])assert.ok(contrastRatio(ink,bg.slice(0,3).map(v=>v*(1-a)+extreme*a))>=4.5);
 }
 const frames=reviewFrames((state,target)=>{state.x+=(target-state.x)*.3},{});
 assert.match(frames[0].transform,/rotateY\(-8\.000deg\)/);assert.equal(frames.at(-1).transform,'none');
 assert.match(s,/clip\.inert=true/);assert.doesNotMatch(s,/fetch\(|\.innerHTML\s*=|startViewTransition\(|preventDefault\(/);
 const css=read(dir+'/palabra.css');assert.doesNotMatch(css,/background:transparent!important/);
 assert.match(css,/contain:paint;pointer-events:none/);
 assert.match(css,/opacity:var\(--pd-optical-alpha,0\)/);
});

test('la lente reconoce la pestaña inicial active igual que la superficie original',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],adapter=read(dir+'/adapter.js'),surface=read(dir+'/surface.js');
 const marker='button:not([hidden]):not(.hidden):is([aria-pressed="true"],[aria-current="page"],.active)';
 assert.ok(adapter.includes(marker));assert.ok(surface.includes(marker));
});

test('CSSOM serializations of sRGB and color-mix retain the contrast safety gate',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {rgb,opticalAlpha,contrastRatio}=new Function('moduleURL',pref+'\nreturn {rgb,opticalAlpha,contrastRatio};')(scopes[0]+dir+'/adapter.js');
 assert.deepEqual(rgb('color(srgb 0.8 0.4 1 / 50%)'),[204,102,255,.5]);
 assert.deepEqual(rgb('rgb(100%, 0%, 50%)'),[255,0,127.5,1]);
 assert.deepEqual(rgb('rgba(10, 20, 30, 0.4)'),[10,20,30,.4]);
 for(const invalid of ['color(display-p3 1 1 1)','color(srgb 1.1 0 0)','color(srgb 0 0 0 / 2)','rgb(0 0)','rgb(0 0 0 garbage)'])assert.equal(rgb(invalid),null);
 const ink=rgb('rgb(56,39,41)'),wash=rgb('color(srgb 0.97 0.94 0.94)');
 const opacity=opticalAlpha(ink,wash);assert.ok(opacity>=.04);
 assert.ok(contrastRatio(ink,wash.slice(0,3).map(v=>v*(1-opacity)))>=4.5);
 assert.equal(opticalAlpha(ink,rgb('color(srgb 0.97 0.94 0.94 / .5)')),0);
});


test('GlassToast original y paletas ópticas etiquetadas',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {TOAST_ARRIVE,arriveFrames}=new Function('moduleURL',pref+'\nreturn {TOAST_ARRIVE,arriveFrames};')(scopes[0]+dir+'/adapter.js');
 assert.deepEqual(TOAST_ARRIVE,{omega:16,zeta:.6});
 const frames=arriveFrames(state=>{state.x+=(1-state.x)*.3},TOAST_ARRIVE,{translate:true});
 assert.equal(frames[0].opacity,.84);assert.deepEqual(frames.at(-1),{opacity:1,transform:'none'});
 assert.match(s,/observer\.observe\(status,\{attributes:true,attributeFilter:\['hidden'\]\}\)/);
 const css=read(dir+'/palabra.css');assert.match(css,/data-palabra-optical-theme/);assert.match(css,/data-palabra-optical-accent/);assert.match(css,/visibility:hidden!important/);
});

test('native pointer ownership wakes only a changed optical button',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],src=read(dir+'/surface.js');
 const bindNativePress=new Function(src.slice(src.indexOf('export function bindNativePress'),src.indexOf('export function mountGlassSurface')).replace('export function','function')+'\nreturn bindNativePress;')();
 const host=new EventTarget(),owner=new EventTarget(),controller=new AbortController(),states=[];
 let wakes=0,disabled=false;
 bindNativePress(host,owner,{signal:controller.signal,disabled:()=>disabled,update:(h,p)=>states.push([h,p]),wake:()=>wakes++});
 const event=(target,type,id=1,extra={})=>target.dispatchEvent(Object.assign(new Event(type),{pointerId:id,pointerType:'mouse',isPrimary:true,button:0,...extra}));
 for(let i=0;i<30;i++)event(owner,'pointerup',i);
 event(host,'pointerdown',1,{button:2});event(host,'pointerdown',2,{isPrimary:false});
 assert.equal(wakes,0);
 event(host,'pointerenter');event(host,'pointerenter');assert.equal(wakes,1);
 event(host,'pointerdown');event(host,'pointerdown');assert.deepEqual(states.at(-1),[true,true]);assert.equal(wakes,2);
 event(owner,'pointercancel',8);assert.equal(wakes,2);
 event(owner,'pointerup',1);event(owner,'pointerup',1);assert.deepEqual(states.at(-1),[true,false]);assert.equal(wakes,3);
 event(owner,'blur');event(owner,'blur');assert.deepEqual(states.at(-1),[false,false]);assert.equal(wakes,4);
 disabled=true;event(host,'pointerdown');event(host,'pointerenter');assert.equal(wakes,4);
 disabled=false;event(host,'pointerdown',3,{pointerType:'touch'});assert.deepEqual(states.at(-1),[false,true]);
 event(owner,'pointercancel',3);assert.deepEqual(states.at(-1),[false,false]);assert.equal(wakes,6);
 controller.abort();event(host,'pointerdown');assert.equal(wakes,6);
});

test('short touch candidates retain identity and cancel on drag or boundary',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],src=read(dir+'/surface.js');
 const {TOUCH_PULSE,createTouchTap}=new Function(src.slice(src.indexOf('export const TOUCH_PULSE'),src.indexOf('// Native press/hover')).replaceAll('export ','')+'\nreturn {TOUCH_PULSE,createTouchTap};')();
 assert.equal(TOUCH_PULSE,.16);
 const tap=createTouchTap(),rect={left:0,top:0,right:44,bottom:44};
 tap.begin(1,20,20,rect);tap.move(2,100,100);assert.equal(tap.finish(2,20,20,rect),false);assert.equal(tap.finish(1,21,21,rect),true);
 assert.equal(tap.finish(1,21,21,rect),false);
 tap.begin(1,20,20,rect);tap.move(1,20,40);assert.equal(tap.finish(1,20,20,rect),false);
 tap.begin(1,20,20,rect);tap.cancel(1);assert.equal(tap.finish(1,20,20,rect),false);
 tap.begin(1,43,20,rect);assert.equal(tap.finish(1,45,20,rect),false);
 tap.begin(1,20,20,rect);tap.cancel();assert.equal(tap.finish(1,20,20,rect),false);
 tap.begin(1,NaN,20,rect);assert.equal(tap.finish(1,20,20,rect),false);
});


test('GlassDialog original is restricted to public entry geometry, not teacher statistics',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {DIALOG_ARRIVE,dialogRimFrames,publicEntryDialog}=new Function('moduleURL',pref+'\nreturn {DIALOG_ARRIVE,dialogRimFrames,publicEntryDialog};')('https://example.test/adapter.js');
 assert.deepEqual(DIALOG_ARRIVE,[0,.094,.303,.54,.752,.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,.993,.991,.991,.993,.995,1]);
 const frames=dialogRimFrames();assert.equal(frames.length,21);
 assert.deepEqual(frames[0],{transform:'scale(0.92000)',opacity:0});assert.deepEqual(frames.at(-1),{transform:'scale(1.00000)',opacity:0});
 assert.ok(frames.some(f=>f.transform==='scale(1.00752)'));assert.ok(frames.every(f=>f.opacity>=0&&f.opacity<=1));
 const publicNode={matches:selector=>selector==='#entry-dialog[open]',querySelector:()=>null};
 assert.equal(publicEntryDialog(publicNode),true);
 assert.equal(publicEntryDialog({...publicNode,querySelector:()=>({})}),false);
 assert.equal(publicEntryDialog({...publicNode,matches:()=>false}),false);assert.equal(publicEntryDialog(null),false);
});


test('GlassInput geometry and GlassPopover MORPH are restricted to the native public shell',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {fieldLightOffsets,isNativeGlassField,popoverRimFrames}=new Function('moduleURL',pref+'\nreturn {fieldLightOffsets,isNativeGlassField,popoverRimFrames};')(scopes[0]+dir+'/adapter.js');
 const accepted='select:is(#theme-select,#palabra-glass-style,#course-select,#word-sort,#topic-filter,#history-filter,#rank-course-select):not([multiple]):not([size]),#dictionary input#search[type="search"]';
 const native={matches:s=>s===accepted,closest:()=>null};
 assert.equal(isNativeGlassField(native),true);assert.equal(isNativeGlassField({...native,closest:()=>({})}),false);assert.equal(isNativeGlassField({matches:()=>false}),false);assert.equal(isNativeGlassField(null),false);
 const r={left:10,top:20,width:200,height:40};assert.deepEqual(fieldLightOffsets(r,10,20),{x:3,y:2});assert.deepEqual(fieldLightOffsets(r,210,60),{x:-3,y:-2});assert.deepEqual(fieldLightOffsets(r,110,40),{x:0,y:0});
 for(const [x,y] of [[9,40],[211,40],[110,19],[110,61],[NaN,40],[110,Infinity]])assert.equal(fieldLightOffsets(r,x,y),null);
 const morph={openSpeed:30,openDamping:1,crossSpeed:16,crossDamping:.58,calmSpeed:12,openDelay:.1};
 const frames=popoverRimFrames(state=>{state.x+=(1-state.x)*.16;},morph,{width:320,height:500},{width:80,height:44});
 assert.equal(frames.length,41);assert.deepEqual(frames[0],{transform:'scale(0.25000,0.08800)',opacity:0});assert.deepEqual(frames.at(-1),{transform:'scale(1,1)',opacity:0});assert.ok(frames.every(f=>f.opacity>=0&&f.opacity<=1));assert.ok(frames.some(f=>f.opacity>.1));
 assert.deepEqual(popoverRimFrames(()=>{},morph,{width:0,height:500},{width:80,height:44}),[]);
 const css=read(dir+'/palabra.css');assert.match(css,/\[data-palabra-field-glint\]\{/);assert.match(css,/#student-accent-settings\[open\]>\[data-palabra-popup-clip\]/);
});

test('GlassSwitch del filtro de favoritos y barrido de luz exclusivamente decorativo',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js'),css=read(dir+'/palabra.css');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {SWITCH_SPRING,SWITCH_MS,switchCurve}=new Function('moduleURL',pref+'\nreturn {SWITCH_SPRING,SWITCH_MS,switchCurve};')(scopes[0]+dir+'/adapter.js');
 assert.deepEqual(SWITCH_SPRING,{omega:15,zeta:.7});assert.equal(SWITCH_MS,650);
 const step=(s,target,{omega,zeta},dt)=>{const d=s.x-target,wd=omega*Math.sqrt(1-zeta*zeta),b=(s.v+zeta*omega*d)/wd,e=Math.exp(-zeta*omega*dt),c=Math.cos(wd*dt),sin=Math.sin(wd*dt),x=(d*c+b*sin)*e;s.x=target+x;s.v=e*wd*(b*c-d*sin)-zeta*omega*x;};
 const values=switchCurve(step).slice(7,-1).split(',').map(Number);
 assert.equal(values.length,34);assert.equal(values[0],0);assert.equal(values.at(-1),1);assert.ok(Math.max(...values)>1.04&&Math.max(...values)<1.05);
 assert.match(css,/#dictionary #favorites-only\[type="checkbox"\]:not\(:indeterminate\)/);
 assert.match(css,/background-position 650ms var\(--pd-switch-spring/);
 assert.match(css,/header \.masthead h1\[data-palabra-local-sweep\]::after/);
 assert.match(css,/animation:palabra-local-sweep 720ms/);
 assert.doesNotMatch(s,/startViewTransition\(|sweepPage\(|preventDefault\(/);
});

test('GlassTabs: retargeting de la barra y la paleta reconstruida',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {SELECTION_MS,localRimBox,rimTransition,recoverRimSample}=new Function('moduleURL',pref+'\nreturn {SELECTION_MS,localRimBox,rimTransition,recoverRimSample};')(scopes[0]+dir+'/adapter.js');
 const from=[20,10,80,44],to=[110,10,100,44];
 assert.equal(SELECTION_MS,440);
 assert.deepEqual(localRimBox({left:10,top:20},{left:60,top:28,width:80,height:44},{clientLeft:1,clientTop:2}),[49,6,80,44]);
 assert.equal(localRimBox({left:10,top:20},{left:60,top:28,width:0,height:44}),null);
 assert.equal(rimTransition(from,to),'translate(-90px,0px) scale(0.8,1)');
 for(const invalid of [null,[],[1,2,3],[NaN,0,80,44],[0,0,0,44],[0,0,80,Infinity]])assert.equal(rimTransition(invalid,to),null);
 const sample={id:'2',target:'0',key:'light|navy|#123456',at:100,box:from},context={id:'2',target:'0',key:sample.key,now:210};
 assert.deepEqual(recoverRimSample(sample,context),from);
 for(const wrong of [{id:'1'},{target:'3'},{key:'dark'},{now:540},{now:99}])assert.equal(recoverRimSample(sample,{...context,...wrong}),null);
 assert.equal(recoverRimSample(null,context),null);
 assert.equal(recoverRimSample({...sample,box:[1,2,0,44]},context),null);
});

test('GlassCard directional inner rim is restricted to public catalogue buttons',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js'),css=read(dir+'/palabra.css');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {cardRimOffsets,isPublicCardRim}=new Function('moduleURL',pref+'\nreturn {cardRimOffsets,isPublicCardRim};')(scopes[0]+dir+'/adapter.js');
 const card={matches:s=>s==='#cards button.entry-preview[data-open-entry]',closest:()=>null};
 assert.equal(isPublicCardRim(card),true);assert.equal(isPublicCardRim(null),false);
 assert.equal(isPublicCardRim({...card,closest:()=>({})}),false);
 assert.equal(isPublicCardRim({...card,matches:()=>false}),false);
 assert.equal(isPublicCardRim({...card,matches:()=>true}),false);
 const r={left:10,top:20,width:200,height:40};
 assert.deepEqual(cardRimOffsets(r,10,20),{x:5,y:4});
 assert.deepEqual(cardRimOffsets(r,210,60),{x:-5,y:-4});
 assert.deepEqual(cardRimOffsets(r,110,40),{x:0,y:0});
 for(const [x,y] of [[9,40],[211,40],[110,19],[110,61],[NaN,40],[110,Infinity]])assert.equal(cardRimOffsets(r,x,y),null);
 assert.equal(cardRimOffsets({...r,width:0},10,40),null);
 assert.match(css,/#cards button\.entry-preview\[data-open-entry\]\[data-palabra-card-glint\]/);
 assert.match(css,/var\(--pd-card-shadow\)/);
});

test('GlassCard arrival: bounded decorative contour and stagger',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js'),css=read(dir+'/palabra.css');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {CARD_CONTOUR_MS,CARD_CONTOUR_STAGGER,MAX_CARD_ARRIVALS,cardContourFrames}=new Function('moduleURL',pref+'\nreturn {CARD_CONTOUR_MS,CARD_CONTOUR_STAGGER,MAX_CARD_ARRIVALS,cardContourFrames};')(scopes[0]+dir+'/adapter.js');
 assert.deepEqual([CARD_CONTOUR_MS,CARD_CONTOUR_STAGGER,MAX_CARD_ARRIVALS],[520,55,3]);
 const spring={omega:16,zeta:.6},calls=[];
 const step=(state,target,profile,dt)=>{assert.equal(target,1);assert.equal(profile,spring);calls.push(dt);state.x+=(1-state.x)*.22;};
 const frames=cardContourFrames(step,spring);
 assert.equal(frames.length,34);assert.equal(calls.length,33);assert.ok(calls.every(dt=>Math.abs(dt-.52/32)<1e-8));
 assert.deepEqual(frames[0],{transform:'scale(0.95500)',opacity:0});assert.deepEqual(frames.at(-1),{transform:'none',opacity:0});
 assert.ok(frames.some(f=>f.opacity>.7));assert.ok(frames.every(f=>f.opacity>=0&&f.opacity<=.85));
 assert.ok(frames.slice(0,-1).every(f=>{const scale=Number(f.transform.match(/^scale\(([\d.]+)\)$/)[1]);return scale>=.955&&scale<=1.006;}));
 assert.match(css,/\[data-palabra-card-arrival-clip\]\{[^}]*contain:paint;pointer-events:none/);
 assert.match(css,/\[data-palabra-card-arrival-ring\]\{[^}]*opacity:0;pointer-events:none/);
});

test('Catalogue arrival is consumed once per actual native section visit',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {catalogueArrivalState:update}=new Function('moduleURL',pref+'\nreturn {catalogueArrivalState};')(scopes[0]+dir+'/adapter.js');
 const dictionary='tab-dictionary',ranking='tab-ranking';
 const initial={tab:null,pending:false},armed={tab:dictionary,pending:true},consumed={tab:dictionary,pending:false};
 assert.deepEqual(update(initial,dictionary,{active:true}),armed);
 assert.deepEqual(update(armed,null,{active:true}),armed);
 assert.deepEqual(update(consumed,null,{active:true}),consumed);
 assert.deepEqual(update(consumed,dictionary,{active:true}),consumed);
 for(const options of [{active:false},{active:true,blocked:true}]){
  assert.deepEqual(update(armed,dictionary,options),consumed);
  assert.deepEqual(update(consumed,dictionary,options),consumed);
  assert.deepEqual(update(update(armed,dictionary,options),dictionary,{active:true}),consumed);
 }
 assert.deepEqual(update(consumed,ranking,{active:true}),{tab:ranking,pending:false});
 assert.deepEqual(update({tab:ranking,pending:false},dictionary,{active:true}),armed);
 assert.deepEqual(update({tab:ranking,pending:false},dictionary,{active:true,blocked:true}),consumed);
});

test('GlassButton: fixed public navigation and update commands have a separate fallback rim',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js'),css=read(dir+'/palabra.css');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {COMMAND_RIM_TARGETS,isNativeCommandRim}=new Function('moduleURL',pref+'\nreturn {COMMAND_RIM_TARGETS,isNativeCommandRim};')(scopes[0]+dir+'/adapter.js');
 assert.equal(COMMAND_RIM_TARGETS,'header nav>button:is(#tab-dictionary,#tab-ranking),#site-update');
 const native={matches:s=>s===COMMAND_RIM_TARGETS,closest:()=>null,querySelector:()=>null};
 assert.equal(isNativeCommandRim(native),true);assert.equal(isNativeCommandRim(null),false);
 assert.equal(isNativeCommandRim({...native,matches:()=>false}),false);
 assert.equal(isNativeCommandRim({...native,matches:s=>s===COMMAND_RIM_TARGETS||s.includes('[aria-busy="true"]')}),false);
 for(const ancestor of ['dialog','#teacher-admin','#academic-admin','.vote-area','#login-panel','#review-panel','[data-schola-optics-ready]','[data-palabra-rim-moving]','[hidden]','[inert]','.hidden']){
   assert.equal(isNativeCommandRim({...native,closest:s=>s.includes(ancestor)?{}:null}),false);
 }
 assert.equal(isNativeCommandRim({...native,querySelector:()=>({})}),false);
 assert.match(css,/box-shadow:var\(--pd-command-light\),inset 0 1px 0 var\(--pd-shine\),inset 0 0 0 1px var\(--pd-rim\)/);
 assert.match(css,/box-shadow:var\(--pd-command-light\),inset 0 1px 0 var\(--pd-shine\),0 3px 9px var\(--pd-depth\)/);
 assert.ok(css.includes(':is(header nav>button:is(#tab-dictionary,#tab-ranking),#site-update)[data-palabra-command-glint]'),'Active rule must match base specificity');
});

test('CSS public command touch echo reuses the native pulse and a bounded inert ring',()=>{
 const dir=read('index.html').match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1],s=read(dir+'/adapter.js'),css=read(dir+'/palabra.css');
 const pref=s.slice(s.indexOf('export const STYLE_KEY'),s.indexOf('export function mountPalabraGlass')).replaceAll('export ','').replaceAll('import.meta.url','moduleURL');
 const {touchPulseMs,touchRimFrames}=new Function('moduleURL',pref+'\nreturn {touchPulseMs,touchRimFrames};')(scopes[0]+dir+'/adapter.js');
 const pulse=Number(read(dir+'/surface.js').match(/export const TOUCH_PULSE=([.\d]+);/)[1]);
 assert.equal(pulse,.16);assert.equal(touchPulseMs(pulse),160);
 const frames=touchRimFrames();
 assert.deepEqual(frames.map(f=>f.offset),[0,.18,.50,1]);assert.ok(frames.every(f=>f.opacity>=0&&f.opacity<=.85));
 assert.deepEqual(frames.at(-1),{offset:1,opacity:0,transform:'none'});
 assert.match(s,/duration:touchPulseMs\(TOUCH_PULSE\)/);
 assert.match(css,/\[data-palabra-touch-clip\]\{[^}]*contain:paint;pointer-events:none/);
 assert.match(css,/\[data-palabra-touch-ring\]\{[^}]*opacity:0;transform-origin:center;pointer-events:none/);
});
