/* Course-local appearance only. No authenticated data, vote, QR,
   projection or private lexical content is captured by the renderer. */
import {createGlassSession} from './runtime.js';
import {mountGlassSurface} from './surface.js';
export const STYLE_KEY=new URL('../',import.meta.url).pathname.endsWith('/4eso/')?'palabra-glass-style-4eso-v1':'palabra-glass-style-bach-v1';
export const STYLES=new Set(['classic','glass','auto']);
export function readStyle(storage){
 try{const value=storage?.getItem(STYLE_KEY);return STYLES.has(value)?value:'classic';}catch{return 'classic';}
}
export function wantsGlass(choice,{supported=true,motion=false,transparency=false,contrast=false,forced=false,suspended=false}={}){
 return STYLES.has(choice)&&choice!=='classic'&&supported&&!transparency&&!contrast&&!forced&&!suspended&&(choice==='glass'||!motion);
}
export const MAX_OPTICS=2,MAX_MOTIONS=5,MAX_RIMS=2;
export const TOAST_ARRIVE=Object.freeze({omega:16,zeta:.6});
// GlassDialog IN, upstream bd3f621. A public entry only; no private
// teacher statistics, QR or projection contents are inspected or captured.
export const DIALOG_ARRIVE=Object.freeze([0,.094,.303,.54,.752,.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,.993,.991,.991,.993,.995,1]);
export function dialogRimFrames(){
 return DIALOG_ARRIVE.map((x,i)=>{
  const t=i/(DIALOG_ARRIVE.length-1);
  return {transform:'scale('+(.92+.08*x).toFixed(5)+')',opacity:Math.min(1,t*3)*Math.min(1,(1-t)*3)};
 });
}
export function publicEntryDialog(node){
 return Boolean(node?.matches?.('#entry-dialog[open]')&&!node.querySelector('.teacher-word-stats,[data-teacher-word]'));
}
const BUTTONS='header nav>button,#site-update,.accent-chip,#cards .entry-preview,#unvoted-list .entry-preview,#start-review,#review-reveal,#review-skip,#review-exit,#review-again,#review-due,#review-switch-mode';
const VARS=['--pd-rim-x','--pd-rim-y','--pd-rim-w','--pd-rim-h','--pd-rim-radius'];
const GLEAM=['--pd-gleam-x','--pd-gleam-y'];
export function accentTexture(theme,accent){
 function paint(ctx,box,reach=0){
  const w=box?.width,h=box?.height;
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return;
  const dark=theme()==='dark',color=String(accent());
  const bytes=/^#[0-9a-f]{6}$/i.test(color)?color.slice(1).match(/../g).map(v=>parseInt(v,16)):rgb(color)?.slice(0,3)||[169,79,89];
  const g=ctx.createLinearGradient(-reach,-reach,w+reach,h+reach);
  g.addColorStop(0,dark?'rgba(246,236,255,.16)':'rgba(255,255,255,.72)');
  g.addColorStop(.38,'rgba('+bytes.join(',')+',.16)');
  g.addColorStop(.78,dark?'rgba(20,12,16,.06)':'rgba(115,93,97,.08)');
  g.addColorStop(1,dark?'rgba(255,240,246,.13)':'rgba(255,250,250,.45)');
  ctx.save();ctx.fillStyle=g;ctx.fillRect(-reach,-reach,w+2*reach,h+2*reach);ctx.restore();
 }
 return Object.freeze({drawDom(ctx,_root,{origin}){paint(ctx,origin);},drawAround(ctx,_root,box,reach){paint(ctx,box,Math.max(0,Number.isFinite(reach)?reach:0));}});
}
// getComputedStyle may serialize color-mix(in srgb, ...) as color(srgb ...).
// Accept only finite sRGB values; unsupported spaces remain on the safe CSS path.
const rgb=value=>{
 const match=/^(rgba?|color)\(([^)]+)\)$/i.exec(String(value).trim());if(!match)return null;
 let body=match[2].trim(),scale=1;
 if(match[1].toLowerCase()==='color'){
  if(!/^srgb\s+/i.test(body))return null;
  body=body.replace(/^srgb\s+/i,'');scale=255;
 }
 const parts=body.split(/[\s,\/]+/).filter(Boolean);
 if(parts.length!==3&&parts.length!==4)return null;
 const component=(v,limit)=>v.endsWith('%')?Number(v.slice(0,-1))*limit/100:Number(v);
 const channels=parts.slice(0,3).map(v=>component(v,scale===255?1:255)*scale);
 const alpha=parts.length===4?component(parts[3],1):1;
 return channels.every(v=>Number.isFinite(v)&&v>=0&&v<=255)&&Number.isFinite(alpha)&&alpha>=0&&alpha<=1?[...channels,alpha]:null;
};
const luminance=color=>color.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
export function contrastRatio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function opticalAlpha(ink,background){
 if(!ink||!background||ink[3]!==1||background[3]!==1||contrastRatio(ink,background)<4.5)return 0;
 const lighter=luminance(ink)>luminance(background),extreme=lighter?255:0;
 const safe=t=>{
  const mix=background.slice(0,3).map(v=>v*(1-t)+extreme*t);
  return (lighter?luminance(mix)<luminance(ink):luminance(mix)>luminance(ink))&&contrastRatio(ink,mix)>=4.5;
 };
 let lo=0,hi=.65;for(let i=0;i<16;i++){const mid=(lo+hi)/2;if(safe(mid))lo=mid;else hi=mid;}
 return Math.floor(lo*100)/100;
}
export function springCurve(step,spring,count=26){
 const state={x:0,v:0},samples=[];
 for(let i=0;i<count;i++){samples.push(state.x.toFixed(5));step(state,1,spring,.44/(count-1));}
 samples.push('1');return 'linear('+samples.join(',')+')';
}
export function arriveFrames(step,spring,{translate=false}={}){
 const state={x:0,v:0},frames=[];
 for(let i=0;i<28;i++){
  const opacity=Math.min(1,.84+Math.max(0,state.x)*.16);
  frames.push(translate?{opacity,transform:'translateY('+((1-state.x)*5).toFixed(3)+'px) scale('+(.985+.015*state.x).toFixed(5)+')'}:{opacity});
  step(state,1,spring,.42/27);
 }
 frames.push(translate?{opacity:1,transform:'none'}:{opacity:1});return frames;
}


export function reviewFrames(step,spring){
 const state={x:0,v:0},frames=[];
 for(let i=0;i<26;i++){
  frames.push({opacity:Math.min(1,.86+Math.max(0,state.x)*.14),transform:'perspective(900px) rotateY('+((state.x-1)*8).toFixed(3)+'deg) translateY('+((1-state.x)*3).toFixed(3)+'px)'});
  step(state,1,spring,.44/25);
 }
 frames.push({opacity:1,transform:'none'});return frames;
}
export function mountPalabraGlass(picker){
 if(!picker)return null;
 const doc=document,root=doc.documentElement,nav=doc.querySelector('header nav[aria-label="Secciones"]'),review=doc.querySelector('#review-panel'),accentOptions=doc.querySelector('#student-accent-options');
 const controller=new AbortController(),signal=controller.signal;
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),transparency=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)'),forced=matchMedia('(forced-colors: active)');
 let choice='classic';try{choice=readStyle(localStorage);}catch{}
 const supported=Boolean(window.CSS?.supports?.('backdrop-filter','blur(1px)')||window.CSS?.supports?.('-webkit-backdrop-filter','blur(1px)'));
 const requested=()=>wantsGlass(choice,{supported,motion:motion.matches,transparency:transparency.matches,contrast:contrast.matches,forced:forced.matches,suspended:!!doc.querySelector('dialog[open]')});
 const theme=()=>root.dataset.theme||'light',accent=()=>getComputedStyle(root).getPropertyValue('--red').trim();
 const accentKey=()=>root.dataset.studentAccent||'original';
 const status=doc.querySelector('#site-update-status');let noticeVisible=false;
 const texture=accentTexture(theme,accent),records=new Map(),rims=new Map(),animations=new Map();
 const session=createGlassSession({onStatus:s=>root.dataset.palabraOptics=s,
  mount:(host,kind,gpu,api,_snapshot,options)=>mountGlassSurface(host,kind,gpu,api,texture,{...options,captureRoot:host})});
 let active=false,enabled=false,disposed=false,frame=0,engine=null,enginePromise=null,curves=null,themeKey='',viewport='',lastFace=null,wasRevealed=false,cardPending=true,lastTab=null,gleam=null,gleamFrame=0,point=null;
 const moving=()=>active&&!motion.matches&&!doc.hidden;
 const entryDialog=doc.querySelector('#entry-dialog');
 let entryRim=null,entryIntent=false;
 const entryAllowed=()=>!doc.hidden&&!motion.matches&&wantsGlass(choice,{supported,motion:motion.matches,transparency:transparency.matches,contrast:contrast.matches,forced:forced.matches})&&publicEntryDialog(entryDialog)&&doc.querySelectorAll('dialog[open]').length===1;
 function clearEntryRim(){
  const item=entryRim;if(!item)return;
  entryRim=null;item.animation?.cancel();item.clip.remove();
 }
 function requestEntry(event){
  if(!active||!moving()||entryDialog?.open||event.button!==0||event.defaultPrevented)return;
  const trigger=event.target?.closest?.('#cards .entry-preview[data-open-entry]');
  if(trigger&&!trigger.disabled&&rect(trigger)){entryIntent=true;schedule();}
 }
 function refreshEntryRim(){
  const pending=entryIntent;entryIntent=false;
  if(!entryAllowed()){clearEntryRim();return;}
  const key=theme()+'|'+accentKey();
  if(entryRim&&(entryRim.key!==key||entryRim.clip.parentNode!==entryDialog))clearEntryRim();
  if(!pending||entryRim||!entryDialog.animate||entryDialog.scrollTop!==0)return;
  const p=rect(entryDialog);
  if(!p||p.height>960||p.width>780||p.width*p.height>680000||getComputedStyle(entryDialog).position==='static')return;
  const clip=doc.createElement('span'),ring=doc.createElement('span');
  clip.dataset.palabraDialogClip='';ring.dataset.palabraDialogRing='';
  clip.inert=true;clip.setAttribute('aria-hidden','true');clip.append(ring);entryDialog.append(clip);
  const item={clip,animation:null,key};entryRim=item;
  try{
   const a=ring.animate(dialogRimFrames(),{duration:600,easing:'linear',fill:'none'});item.animation=a;
   a.finished.catch(()=>{}).finally(()=>{if(entryRim===item)clearEntryRim();});
  }catch{clearEntryRim();}
 }
 function vars(node,names){return names.map(n=>[n,node.style.getPropertyValue(n),node.style.getPropertyPriority(n)]);}
 function restore(node,items){for(const [n,v,p] of items){if(v)node.style.setProperty(n,v,p);else node.style.removeProperty(n);}}
 function rect(node){
  if(!node?.isConnected||node.closest('[hidden],[inert],.hidden,dialog:not([open])'))return null;
  const r=node.getBoundingClientRect(),s=getComputedStyle(node);
  return r.width>2&&r.height>2&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&s.display!=='none'&&s.visibility!=='hidden'?r:null;
 }
 function solidBackground(node){
  let base=theme()==='dark'?[33,25,28,1]:[248,238,238,1],layers=[];
  for(let n=node;n instanceof HTMLElement;n=n.parentElement){
   const style=getComputedStyle(n),c=rgb(style.backgroundColor);
   if(!c||style.backgroundImage!=='none'&&!n.hasAttribute('data-palabra-gleam'))return null;
   if(c[3]>0)layers.push(c);
   if(c[3]===1)break;
  }
  for(const c of layers.reverse())base=[...base.slice(0,3).map((v,i)=>v*(1-c[3])+c[i]*c[3]),1];
  return base;
 }
 function selected(node){
  // The initial dictionary tab has only .active until the first switchTab.
  // Match exactly the native selection contract of the pinned surface.
  const buttons=node?.querySelectorAll('button:not([hidden]):not(.hidden):is([aria-pressed="true"],[aria-current="page"],.active)');
  return buttons?.length===1?buttons[0]:null;
 }
 function alpha(host,kind){
  const nodes=kind==='filters'?[...host.querySelectorAll('button')].filter(n=>!n.hidden&&!n.classList.contains('hidden')&&getComputedStyle(n).display!=='none'):[host];
  return Math.min(...nodes.map(n=>opticalAlpha(rgb(getComputedStyle(n).color),solidBackground(n))));
 }
 function release(host){const item=records.get(host);if(!item)return;item.stop();delete host.dataset.palabraOpticalTheme;delete host.dataset.palabraOpticalAccent;restore(host,item.vars);records.delete(host);}
 function stopOptics(){if(enabled||records.size)session.setEnabled(false);enabled=false;for(const host of [...records.keys()])release(host);}
 function updateOptics(key){
  if(!moving()||doc.activeElement?.matches('input,textarea')){
   stopOptics();root.dataset.palabraOptics=motion.matches?'fallback':'suspended';return;
  }
  if(themeKey!==key){stopOptics();themeKey=key;}
  const options=[{host:nav,kind:'filters'},{host:doc.querySelector('#site-update'),kind:'button'}],next=[];
  for(const item of options){
   if(next.length>=MAX_OPTICS)break;
   if(!rect(item.host)||item.host.matches(':disabled,[aria-disabled="true"],[aria-busy="true"]')||item.kind==='filters'&&!selected(item.host))continue;
   const opacity=alpha(item.host,item.kind);
   if(!Number.isFinite(opacity)||opacity<.04)continue;
   next.push({...item,opacity});
  }
  const keep=new Set(next.map(x=>x.host));
  for(const host of [...records.keys()])if(!keep.has(host))release(host);
  let changed=false;
  for(const {host,kind,opacity} of next){
   if(records.has(host)&&host.hasAttribute('data-schola-optics-host')&&!host.querySelector(':scope > [data-schola-optics-canvas]'))release(host);
   const item=records.get(host);
   if(item){if(item.opacity!==opacity){item.opacity=opacity;host.style.setProperty('--pd-optical-alpha',String(opacity));}continue;}
   const saved=vars(host,['--pd-optical-alpha','--glass-selected']);
   host.style.setProperty('--pd-optical-alpha',String(opacity));host.style.setProperty('--glass-selected','var(--accent-wash)');
   try{const stop=session.register(host,kind,{theme,palette:{lightNeutral:'#fffafa',darkNeutral:'#302429',lightAccent:'#fffafa',darkAccent:'#302429',lightBorder:accent(),darkBorder:accent()},captureRoot:host,touchFeedback:kind==='button'});host.dataset.palabraOpticalTheme=theme();host.dataset.palabraOpticalAccent=accentKey();records.set(host,{stop,vars:saved,opacity});changed=true;}catch{restore(host,saved);}
  }
  if(records.size){if(changed||!enabled){enabled=true;session.setEnabled(true);}}
  else{stopOptics();root.dataset.palabraOptics='fallback';}
 }
 function removeRim(node){const item=rims.get(node);if(!item)return;item.animation?.cancel();item.clip.remove();restore(node,item.vars);delete node.dataset.palabraRim;delete node.dataset.palabraRimStatic;rims.delete(node);}
 function clearRims(){for(const node of [...rims.keys()])removeRim(node);viewport='';}
 function updateRims(key){
  const size=innerWidth+'x'+innerHeight,resized=size!==viewport;viewport=size;
  const keep=new Set();
  for(const node of [nav,accentOptions]){
   if(keep.size>=MAX_RIMS)break;
   const button=selected(node),g=rect(node),r=rect(button);
   if(!g||!r)continue;
   const style=getComputedStyle(node);
   if(/auto|scroll/.test(style.overflowX)&&node.scrollWidth>node.clientWidth+2)continue;
   const box=[r.left-g.left-node.clientLeft+node.scrollLeft,r.top-g.top-node.clientTop+node.scrollTop,r.width,r.height];
   if(!box.every(Number.isFinite)||box[2]<=1||box[3]<=1)continue;
   const id=String([...node.querySelectorAll('button')].indexOf(button));
   if(!rims.has(node)){
    const clip=doc.createElement('span'),ring=doc.createElement('span');
    clip.dataset.palabraRimClip='';clip.setAttribute('aria-hidden','true');clip.setAttribute('data-glass-skip','');clip.inert=true;
    ring.dataset.palabraRimRing='';clip.append(ring);
    rims.set(node,{clip,ring,vars:vars(node,VARS),box:null,id:'',key:'',animation:null});
    if(style.position==='static')node.dataset.palabraRimStatic='';
    node.dataset.palabraRim='';node.append(clip);
   }
   keep.add(node);const item=rims.get(node);
   // The native accent palette rebuilds its buttons using innerHTML. Reattach
   // the same inert clip after a rebuild so the previous geometry survives.
   if(item.clip.parentElement!==node)node.append(item.clip);
   if(resized||item.id!==id||item.key!==key||!item.box||box.some((v,i)=>Math.abs(v-item.box[i])>.5)){
    item.animation?.cancel();item.animation=null;
    for(let i=0;i<4;i++)node.style.setProperty(VARS[i],box[i].toFixed(2)+'px');
    node.style.setProperty(VARS[4],getComputedStyle(button).borderTopLeftRadius);
    if(!resized&&moving()&&engine&&item.box&&item.id!==id&&(item.key===key||node===accentOptions)){
     const x=item.box[0]-box[0],y=item.box[1]-box[1],sx=item.box[2]/box[2],sy=item.box[3]/box[3];
     if([x,y,sx,sy].every(Number.isFinite))try{item.animation=item.ring.animate([{transform:'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')'},{transform:'none'}],{duration:440,easing:springCurve(engine.stepSpring,engine.SPRINGS.slide)});}catch{}
    }
    item.box=box;item.id=id;item.key=key;
   }
  }
  for(const node of [...rims.keys()])if(!keep.has(node))removeRim(node);
 }
 function cancel(node){const a=animations.get(node);if(!a)return;animations.delete(node);a.cancel();delete node.dataset.palabraMotion;}
 function cancelAll(){for(const node of [...animations.keys()])cancel(node);for(const item of rims.values())item.animation?.cancel();}
 function animate(node,kind,flip=false){
  if(!moving()||!engine||!node?.animate||!rect(node)||animations.size>=MAX_MOTIONS||node.contains(doc.activeElement)||node.closest('dialog,#teacher-admin,#academic-admin,.vote-area')||node.querySelector('input,textarea,select,button,img,canvas')||[...animations.keys()].some(n=>n===node||n.contains(node)||node.contains(n)))return;
  try{
   const frames=flip?reviewFrames(engine.stepSpring,engine.SPRINGS.press):arriveFrames(engine.stepSpring,kind==='notice'?TOAST_ARRIVE:engine.SPRINGS.press,{translate:kind==='notice'});
   const a=node.animate(frames,{duration:440,easing:'linear',fill:'none'});
   animations.set(node,a);node.dataset.palabraMotion=kind;
   a.finished.catch(()=>{}).finally(()=>{if(animations.get(node)===a){animations.delete(node);delete node.dataset.palabraMotion;}});
  }catch{}
 }
 function removeGleam(){if(gleamFrame)cancelAnimationFrame(gleamFrame);gleamFrame=0;point=null;if(gleam){restore(gleam.node,gleam.vars);delete gleam.node.dataset.palabraGleam;gleam=null;}}
 function paintGleam(){
  gleamFrame=0;if(!moving()||!gleam||!point){removeGleam();return;}
  const r=rect(gleam.node);if(!r||gleam.node.dataset.scholaOpticsReady){removeGleam();return;}
  const pct=v=>Math.min(100,Math.max(0,v)).toFixed(1)+'%';
  gleam.node.style.setProperty(GLEAM[0],pct((point.x-r.left)*100/r.width));gleam.node.style.setProperty(GLEAM[1],pct((point.y-r.top)*100/r.height));gleam.node.dataset.palabraGleam='';
 }
 function follow(event){
  if(!moving()||!event.isPrimary||event.type!=='pointerdown'&&event.pointerType==='touch')return;
  const node=event.target?.closest?.(BUTTONS);
  if(!node||!rect(node)||node.dataset.scholaOpticsReady||node.matches(':disabled,[aria-disabled="true"]')){removeGleam();return;}
  if(event.type==='pointerdown'&&event.button!==0)return;
  if(gleam?.node!==node){removeGleam();if(getComputedStyle(node).backgroundImage!=='none')return;gleam={node,vars:vars(node,GLEAM)};}
  point={x:event.clientX,y:event.clientY};if(!gleamFrame)gleamFrame=requestAnimationFrame(paintGleam);
 }
 function leave(event){if(!gleam)return;if(event.type==='pointerout'&&event.relatedTarget instanceof Node&&gleam.node.contains(event.relatedTarget))return;if(event.type==='pointerup'&&event.pointerType==='mouse')return;removeGleam();}
 function loadEngine(){if(!enginePromise)enginePromise=import('./engine.js').then(api=>{engine=api;schedule();return api;},()=>null);}
 function springVariables(){
  if(!engine||curves)return;
  curves=vars(root,['--pd-press-spring']);
  const curve=springCurve(engine.stepSpring,engine.SPRINGS.press);
  if(CSS.supports('transition-timing-function',curve))root.style.setProperty('--pd-press-spring',curve);
 }
 function render(){
  frame=0;if(disposed)return;
  active=requested();root.dataset.palabraStyleChoice=choice;root.dataset.palabraStyle=active?'glass':'classic';if(picker.value!==choice)picker.value=choice;
  if(!active||doc.hidden){
   stopOptics();cancelAll();clearRims();removeGleam();if(curves){restore(root,curves);curves=null;}
   root.dataset.palabraOptics='classic';themeKey='';lastFace=null;wasRevealed=false;cardPending=true;lastTab=null;noticeVisible=false;
   // The rest of the app stays Classic and its GPU is detached. Only the
   // inert rim of an eligible public modal can move during suspension.
   refreshEntryRim();return;
  }
  entryIntent=false;clearEntryRim();
  if(motion.matches){cancelAll();removeGleam();}
  else{loadEngine();springVariables();}
  for(const node of animations.keys())if(!node.isConnected)cancel(node);
  // Only react to the presence of the native face/answer, not its text,
  // rating, word ID, review history or stored user identity.
  const face=review?.querySelector('.review-word'),answer=review?.querySelector('.review-answer'),shown=!!review&&!review.classList.contains('hidden');
  if(shown&&face&&face!==lastFace&&engine){
   if(answer&&!wasRevealed){
    for(const node of [...answer.children].filter(n=>n.matches('.entry-label,.entry-text')).slice(0,3))animate(node,'reveal',true);
   }else if(!answer)animate(face,'face',true);
  }
  lastFace=shown?face:null;wasRevealed=shown&&!!answer;
  const tab=selected(nav);
  if(tab!==lastTab){lastTab=tab;cardPending=true;}
  if(cardPending&&engine&&!shown&&tab?.id==='tab-dictionary'){
   const cards=[...doc.querySelectorAll('#cards .entry-preview')].filter(n=>rect(n)).slice(0,4);
   if(cards.length){cardPending=false;for(const card of cards)animate(card,'card');}
  }
  // Public update status only: react to native visibility, never its text.
  const shownNotice=Boolean(status&&!status.hidden&&rect(status));
  if(shownNotice&&!noticeVisible&&engine&&moving())animate(status,'notice');
  if(!shownNotice&&status)cancel(status);
  noticeVisible=shownNotice&&Boolean(engine);
  const key=theme()+'|'+accentKey()+'|'+accent();
  updateRims(key);updateOptics(key);
 }
 function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(render);}
 const observer=new MutationObserver(changes=>{
  if(changes.some(change=>change.type==='attributes'||[...change.addedNodes,...change.removedNodes].some(n=>n.nodeType!==1||!n.matches('[data-palabra-rim-clip],[data-schola-optics-canvas]'))))schedule();
 });
 observer.observe(root,{attributes:true,attributeFilter:['data-theme','data-student-accent']});
 for(const node of doc.querySelectorAll('dialog,#student-accent-settings,#site-update'))observer.observe(node,{attributes:true,attributeFilter:['open','hidden','disabled','aria-busy']});
 const update=doc.querySelector('#site-update');if(update)observer.observe(update,{childList:true,attributes:true,attributeFilter:['disabled','aria-busy']});
 if(status)observer.observe(status,{attributes:true,attributeFilter:['hidden']});
 if(nav)observer.observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-current','hidden']});
 if(accentOptions)observer.observe(accentOptions,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});
 if(review)observer.observe(review,{childList:true,attributes:true,attributeFilter:['class','hidden']});
 const cards=doc.querySelector('#cards');if(cards)observer.observe(cards,{childList:true});
 picker.addEventListener('change',()=>{if(STYLES.has(picker.value)){choice=picker.value;try{localStorage.setItem(STYLE_KEY,choice);}catch{}}if(frame)cancelAnimationFrame(frame);frame=0;render();},{signal});
 for(const q of [motion,transparency,contrast,forced])q.addEventListener('change',schedule,{signal});
 const filterSelector='#search,#word-sort,#course-select,#topic-filter,#history-filter,#favorites-only,#history-start,#history-end';
 for(const type of ['change','input'])doc.addEventListener(type,event=>{if(event.target?.matches?.(filterSelector)){cardPending=true;schedule();}},{signal,capture:true});
 function interrupt(event){if(entryRim&&entryDialog?.contains(event.target))clearEntryRim();for(const node of [...animations.keys()])if(node.contains(event.target))cancel(node);schedule();}
 doc.addEventListener('focusin',interrupt,{signal,capture:true});doc.addEventListener('focusout',schedule,{signal,capture:true});doc.addEventListener('pointerdown',interrupt,{signal,capture:true,passive:true});
 doc.addEventListener('toggle',schedule,{signal,capture:true});
 doc.addEventListener('click',requestEntry,{signal,capture:true,passive:true});
 doc.addEventListener('close',event=>{if(event.target===entryDialog){entryIntent=false;clearEntryRim();schedule();}},{signal,capture:true});
 doc.addEventListener('scroll',event=>{if(entryRim&&(event.target===entryDialog||entryDialog.contains(event.target)))clearEntryRim();},{signal,capture:true,passive:true});
 for(const type of ['pointerover','pointermove','pointerdown'])doc.addEventListener(type,follow,{signal,capture:true,passive:true});
 for(const type of ['pointerout','pointerup','pointercancel'])doc.addEventListener(type,leave,{signal,capture:true,passive:true});
 window.addEventListener('resize',()=>{entryIntent=false;clearEntryRim();for(const item of rims.values())item.animation?.cancel();schedule();},{signal,passive:true});
 window.addEventListener('scroll',schedule,{signal,passive:true});window.addEventListener('blur',()=>{entryIntent=false;clearEntryRim();removeGleam();},{signal});doc.addEventListener('visibilitychange',schedule,{signal});
 window.addEventListener('storage',event=>{if(event.key===STYLE_KEY){try{choice=readStyle(localStorage);}catch{}schedule();}},{signal});
 window.addEventListener('pagehide',()=>{entryIntent=false;clearEntryRim();stopOptics();cancelAll();clearRims();removeGleam();},{signal});
 window.addEventListener('pageshow',()=>{try{choice=readStyle(localStorage);}catch{}schedule();},{signal});
 render();
 return {dispose(){disposed=true;controller.abort();observer.disconnect();if(frame)cancelAnimationFrame(frame);entryIntent=false;clearEntryRim();stopOptics();cancelAll();clearRims();removeGleam();if(curves)restore(root,curves);session.dispose();delete root.dataset.palabraStyle;delete root.dataset.palabraStyleChoice;delete root.dataset.palabraOptics;}};
}
if(typeof document!=='undefined')mountPalabraGlass(document.querySelector('#palabra-glass-style'));
