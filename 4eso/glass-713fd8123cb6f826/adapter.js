/* Course-local appearance only. No authenticated data, vote, QR,
   projection or private lexical content is captured by the renderer. */
import {createGlassSession} from './runtime.js';
import {mountGlassSurface,createTouchTap,TOUCH_PULSE} from './surface.js';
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
export const SWITCH_SPRING=Object.freeze({omega:15,zeta:.7});
export const SWITCH_MS=650;
export function switchCurve(step,count=33){
 const state={x:0,v:0},samples=[];
 for(let i=0;i<count;i++){
  samples.push(state.x.toFixed(5));step(state,1,SWITCH_SPRING,(SWITCH_MS/1000)/(count-1));
 }
 samples.push('1');return 'linear('+samples.join(',')+')';
}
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
const FIELD_GLEAM=['--pd-field-light-x','--pd-field-light-y'];
// Dictionary catalogue only; never the pending-vote list, review or admin.
const CARD_TARGETS='#cards button.entry-preview[data-open-entry]';
const CARD_GLEAM=['--pd-card-light-x','--pd-card-light-y'];
// The two public fixed tabs and the web update command only.
export const COMMAND_RIM_TARGETS='header nav>button:is(#tab-dictionary,#tab-ranking),#site-update';
const COMMAND_GLEAM=['--pd-command-light-x','--pd-command-light-y'];
export function isNativeCommandRim(node){
 return Boolean(node?.matches?.(COMMAND_RIM_TARGETS)&&!node.matches(':disabled,[aria-disabled="true"],[aria-busy="true"]')&&!node.closest('dialog,#teacher-admin,#academic-admin,.vote-area,#login-panel,#review-panel,[data-schola-optics-ready],[data-palabra-rim-moving],[hidden],[inert],.hidden')&&!node.querySelector('input,textarea,select,button,a[href],iframe,[contenteditable],canvas:not([data-schola-optics-canvas])'));
}
export function touchPulseMs(seconds){return Math.round(seconds*1000);}
export function touchRimFrames(){
 return [{offset:0,opacity:.72,transform:'scale(.985)'},{offset:.18,opacity:.85,transform:'scale(1.015)'},{offset:.50,opacity:.42,transform:'scale(1.005)'},{offset:1,opacity:0,transform:'none'}];
}
export function isPublicCardRim(node){
 return Boolean(node?.matches?.(CARD_TARGETS)&&!node.closest('dialog,#teacher-admin,#academic-admin,.vote-area,#login-panel,#unvoted-list,#review-panel,[data-schola-optics-ready],[hidden],[inert],.hidden')&&!node.matches(':disabled,[aria-disabled="true"]'));
}
export const CARD_CONTOUR_MS=520,CARD_CONTOUR_STAGGER=55,MAX_CARD_ARRIVALS=3;
// Shared spring profile from the validated Valentia catalogue.
export function cardContourFrames(step,spring,count=33){
 const state={x:0,v:0},frames=[];
 for(let i=0;i<count;i++){
  const t=i/(count-1),x=Math.max(0,Math.min(1.12,state.x));
  const opacity=Math.min(.85,.85*Math.sin(Math.PI*t)*Math.min(1,t*5));
  frames.push({transform:'scale('+(.955+.045*x).toFixed(5)+')',opacity:Math.max(0,opacity)});
  step(state,1,spring,(CARD_CONTOUR_MS/1000)/(count-1));
 }
 frames.push({transform:'none',opacity:0});return frames;
}
export function cardRimOffsets(rect,x,y){
 const light=fieldLightOffsets(rect,x,y);
 return light?{x:light.x/3*5,y:light.y*2}:null;
}
// Only fixed public filters and appearance; never admin, login, votes,
// date values, teacher data or QR. Reflect geometry, not field contents.
const FIELD_TARGETS='select:is(#theme-select,#palabra-glass-style,#course-select,#word-sort,#topic-filter,#history-filter,#rank-course-select):not([multiple]):not([size]),#dictionary input#search[type="search"]';
export function isNativeGlassField(node){return Boolean(node?.matches?.(FIELD_TARGETS)&&!node.closest('dialog,#teacher-admin,#academic-admin,.vote-area,#login-panel')&&!node.matches(':disabled,[aria-disabled="true"]'));}
export function fieldLightOffsets(rect,x,y){
  if(!rect||![rect.left,rect.top,rect.width,rect.height,x,y].every(Number.isFinite)||rect.width<2||rect.height<2||
    x<rect.left||x>rect.left+rect.width||y<rect.top||y>rect.top+rect.height)return null;
  return {x:3*(1-2*(x-rect.left)/rect.width),y:2*(1-2*(y-rect.top)/rect.height)};
}
// Original MORPH profile, copied from the tested AppNotas adaptation.
export function popoverRimFrames(step,morph,panel,anchor,count=40){
  const valid=[panel?.width,panel?.height,anchor?.width,anchor?.height].every(n=>Number.isFinite(n)&&n>0);
  if(!valid||!morph||![morph.openSpeed,morph.openDamping,morph.crossSpeed,morph.crossDamping,morph.calmSpeed,morph.openDelay].every(Number.isFinite)||count<2)return [];
  const tall=panel.height>=panel.width;
  const seedX=Math.min(1,anchor.width/panel.width),seedY=Math.min(1,anchor.height/panel.height);
  const lead={x:0,v:0},cross={x:0,v:0},calm={x:0,v:0},frames=[],seconds=.65,dt=seconds/(count-1);
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  for(let i=0;i<count;i++){
    const t=i*dt;
    const x=Math.min(1,Math.max(0,tall?cross.x:lead.x)),y=Math.min(1,Math.max(0,tall?lead.x:cross.x));
    const a=seedX+(1-seedX)*x,b=seedY+(1-seedY)*y;
    frames.push({transform:'scale('+a.toFixed(5)+','+b.toFixed(5)+')',opacity:Math.max(0,Math.min(1,.8*smooth(lead.x)*(1-smooth(calm.x))))});
    if(t>=morph.openDelay){
      step(lead,1,{omega:morph.openSpeed,zeta:morph.openDamping},dt);
      step(cross,1,{omega:morph.crossSpeed,zeta:morph.crossDamping},dt);
      step(calm,1,{omega:morph.calmSpeed,zeta:1},dt);
    }
  }
  frames.push({transform:'scale(1,1)',opacity:0});return frames;
}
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
// Geometry of the two inert, public selection contours only.
export const SELECTION_MS=440;
export function localRimBox(group,button,{clientLeft=0,clientTop=0,scrollLeft=0,scrollTop=0}={}){
 const b=[button.left-group.left-clientLeft+scrollLeft,button.top-group.top-clientTop+scrollTop,button.width,button.height];
 return b.every(Number.isFinite)&&b[2]>1&&b[3]>1?b:null;
}
export function rimTransition(from,to){
 if(![from,to].every(b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[2]>1&&b[3]>1))return null;
 const x=from[0]-to[0],y=from[1]-to[1],sx=from[2]/to[2],sy=from[3]/to[3];
 return [x,y,sx,sy].every(Number.isFinite)?'translate('+x+'px,'+y+'px) scale('+sx+','+sy+')':null;
}
export function recoverRimSample(sample,{id,target,key,now}){
 return sample&&sample.id===id&&sample.target===target&&sample.key===key&&
  Number.isFinite(now)&&Number.isFinite(sample.at)&&now>=sample.at&&now-sample.at<SELECTION_MS&&rimTransition(sample.box,sample.box)?sample.box:null;
}
// A section visit is keyed by its fixed native tab ID, not its DOM node.
// Suspension, writing and filters consume a pending arrival; none of
// them can arm another arrival on the same visit.
export function catalogueArrivalState(previous,tabId,{active,blocked=false}={}){
 const tab=tabId||previous.tab;
 return {tab,pending:Boolean(active&&!blocked&&tab==='tab-dictionary'&&(tab!==previous.tab||previous.pending))};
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
 const texture=accentTexture(theme,accent),records=new Map(),rims=new Map(),animations=new Map(),cardArrivals=new Map();
 const session=createGlassSession({onStatus:s=>root.dataset.palabraOptics=s,
  mount:(host,kind,gpu,api,_snapshot,options)=>mountGlassSurface(host,kind,gpu,api,texture,{...options,captureRoot:host})});
 let active=false,enabled=false,disposed=false,frame=0,engine=null,enginePromise=null,curves=null,themeKey='',viewport='',lastFace=null,wasRevealed=false,gleam=null,gleamFrame=0,point=null;
 let catalogueVisit={tab:null,pending:false};
 const touchTap=createTouchTap();let pendingTap=null,touchEcho=null;
 const moving=()=>active&&!motion.matches&&!doc.hidden;
 const rimAllowed=()=>moving()&&!doc.querySelector('dialog[open]')&&!doc.activeElement?.matches('input,textarea,[contenteditable]');
 const selectionKey=()=>theme()+'|'+accentKey()+'|'+accent();
 const appearance=doc.querySelector('#student-accent-settings'),summary=appearance?.querySelector(':scope > summary');
 let appearanceRim=null,appearanceIntent=false,visualKey='';
 const masthead=doc.querySelector('header .masthead h1');
 let sweepTimer=0;
 function stopSweep(){
  if(sweepTimer)clearTimeout(sweepTimer);sweepTimer=0;
  if(masthead)delete masthead.dataset.palabraLocalSweep;
 }
 function localSweep(){
  stopSweep();
  // Only the existing fixed title underline; never the lexical DOM,
  // account data, navigation labels or a screen capture.
  if(!moving()||!rect(masthead)||getComputedStyle(masthead,'::after').content==='none')return;
  masthead.dataset.palabraLocalSweep='';
  sweepTimer=setTimeout(stopSweep,760);
 }
 function motionCount(){return animations.size+cardArrivals.size+(appearanceRim?1:0)+(entryRim?1:0)+(touchEcho?1:0);}
 function clearAppearanceRim(){
  const item=appearanceRim;if(!item)return;
  appearanceRim=null;item.animation?.cancel();item.clip.remove();delete appearance.dataset.palabraPopupStatic;
 }
 function requestAppearance(event){
  if(moving()&&summary&&summary.contains(event.target)&&!appearance.open&&event.button===0&&!event.defaultPrevented){
   appearanceIntent=true;schedule();
  }
 }
 function refreshAppearanceRim(key){
  const pending=appearanceIntent;appearanceIntent=false;
  if(!moving()||!appearance?.open||doc.querySelector('dialog[open]')){clearAppearanceRim();return;}
  if(appearanceRim&&(appearanceRim.key!==key||appearanceRim.clip.parentNode!==appearance||!rect(appearance)))clearAppearanceRim();
  if(!pending||appearanceRim||!engine||!appearance.animate||motionCount()>=MAX_MOTIONS)return;
  const p=rect(appearance),a=rect(summary);
  if(!p||!a||p.width>1000||p.height>840||p.width*p.height>680000||appearance.scrollTop!==0)return;
  const frames=popoverRimFrames(engine.stepSpring,engine.MORPH,p,a);
  if(!frames.length)return;
  if(getComputedStyle(appearance).position==='static'){
   appearance.dataset.palabraPopupStatic='';
   const after=appearance.getBoundingClientRect();
   if(['left','top','width','height'].some(k=>Math.abs(p[k]-after[k])>.5)){delete appearance.dataset.palabraPopupStatic;return;}
  }
  const clip=doc.createElement('span'),ring=doc.createElement('span');
  clip.dataset.palabraPopupClip='';ring.dataset.palabraPopupRing='';
  clip.inert=true;clip.setAttribute('aria-hidden','true');
  ring.style.transformOrigin=Math.max(0,Math.min(p.width,a.left+a.width/2-p.left)).toFixed(1)+'px 0px';
  clip.append(ring);appearance.append(clip);
  const item={clip,animation:null,key};appearanceRim=item;
  try{
   const animation=ring.animate(frames,{duration:650,easing:'linear',fill:'none'});item.animation=animation;
   animation.finished.catch(()=>{}).finally(()=>{if(appearanceRim===item)clearAppearanceRim();});
  }catch{clearAppearanceRim();}
 }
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
 function stopRim(item){item.animation?.cancel();item.animation=null;item.pending=null;item.atRest=true;delete item.host.dataset.palabraRimMoving;}
 function stopRimMotion(){for(const item of rims.values())stopRim(item);}
 function removeRim(node){const item=rims.get(node);if(!item)return;stopRim(item);item.clip.remove();restore(node,item.vars);delete node.dataset.palabraRim;delete node.dataset.palabraRimStatic;rims.delete(node);}
 // The native accent handler replaces all buttons synchronously.
 // Sample at the initial native pointer gesture and again in click
 // capture, before the synchronous palette rebuild. The click also
 // covers keyboard activation. A previous edit's focus may not yet
 // have left at pointerdown; rendering still enforces rimAllowed().
 // Only an ordinal, palette key, geometry and time are retained.
 function captureRim(event){
  if(!moving()||doc.querySelector('dialog[open]')||event.defaultPrevented||event.button>0||event.type==='pointerdown'&&event.isPrimary===false)return;
  const button=event.target?.closest?.('#student-accent-options > button.accent-chip'),item=rims.get(accentOptions);
  if(!button||button.parentElement!==accentOptions||button.disabled||button.getAttribute('aria-pressed')==='true'||!item||!item.box||item.key!==selectionKey()||item.clip.parentNode!==accentOptions||item.ring.parentNode!==item.clip||!item.ring.isConnected)return;
  const g=rect(accentOptions);
  if(!g)return;
  const target=String([...accentOptions.querySelectorAll('button')].indexOf(button));
  const box=localRimBox(g,item.ring.getBoundingClientRect(),accentOptions);
  if(box)item.pending={id:item.id,target,key:item.key,at:performance.now(),box};
 }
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
   const box=localRimBox(g,r,node);
   if(!box)continue;
   const id=String([...node.querySelectorAll('button')].indexOf(button));
   if(!rims.has(node)){
    const clip=doc.createElement('span'),ring=doc.createElement('span');
    clip.dataset.palabraRimClip='';clip.setAttribute('aria-hidden','true');clip.setAttribute('data-glass-skip','');clip.inert=true;
    ring.dataset.palabraRimRing='';clip.append(ring);
    rims.set(node,{host:node,clip,ring,vars:vars(node,VARS),box:null,id:'',key:'',theme:theme(),animation:null,pending:null,atRest:true,groupWidth:g.width,groupHeight:g.height});
    if(style.position==='static')node.dataset.palabraRimStatic='';
    node.dataset.palabraRim='';node.append(clip);
   }
   keep.add(node);const item=rims.get(node);
   const detached=item.clip.parentElement!==node;
   const layoutChanged=resized||Math.abs(item.groupWidth-g.width)>1||Math.abs(item.groupHeight-g.height)>1;
   const compatible=!layoutChanged&&rimAllowed()&&engine&&item.box&&item.theme===theme();
   const move=compatible&&item.id!==id&&(item.key===key||node===accentOptions);
   if(detached||layoutChanged||item.id!==id||item.key!==key||!item.box||box.some((v,i)=>Math.abs(v-item.box[i])>.5)){
    let from=null;
    if(move){
     if(detached){
      // Never measure a disconnected ring. On a real palette choice its
      // previous painted geometry is available from the native click.
      from=recoverRimSample(item.pending,{id:item.id,target:id,key:item.key,now:performance.now()});
      // A settled previous contour has a known, exact rectangle even
      // if the browser did not deliver the early geometry sample.
      // Never use the previous destination as an in-flight origin.
      if(!from&&item.atRest&&!item.animation)from=item.box;
     }else{
      from=item.animation&&item.ring.isConnected&&item.ring.parentNode===item.clip?localRimBox(g,item.ring.getBoundingClientRect(),node):item.box;
     }
    }
    const start=rimTransition(from,box);
    stopRim(item);
    if(detached)node.append(item.clip);
    for(let i=0;i<4;i++)node.style.setProperty(VARS[i],box[i].toFixed(2)+'px');
    node.style.setProperty(VARS[4],getComputedStyle(button).borderTopLeftRadius);
    if(start&&box.some((v,i)=>Math.abs(v-from[i])>.25)){
     const curve=springCurve(engine.stepSpring,engine.SPRINGS.slide);
     const easing=CSS.supports('animation-timing-function',curve)?curve:'cubic-bezier(.2,.8,.2,1)';
     try{
      const animation=item.ring.animate([{transform:start},{transform:'none'}],{duration:SELECTION_MS,easing});
      item.animation=animation;item.atRest=false;node.dataset.palabraRimMoving='';
      animation.finished.then(()=>{
       if(item.animation===animation){item.animation=null;item.atRest=true;delete node.dataset.palabraRimMoving;}
      },()=>{
       // An engine may cancel a detached animation automatically.
       // Do not mistake its destination for a painted resting contour.
       if(item.animation===animation){item.animation=null;item.atRest=false;delete node.dataset.palabraRimMoving;}
      });
     }catch{}
    }
    item.box=box;item.id=id;item.key=key;item.theme=theme();
   }else if(item.pending&&performance.now()-item.pending.at>=SELECTION_MS)item.pending=null;
   item.groupWidth=g.width;item.groupHeight=g.height;
  }
  for(const node of [...rims.keys()])if(!keep.has(node))removeRim(node);
 }
 function clearCardArrival(host){
  const item=cardArrivals.get(host);if(!item)return;
  cardArrivals.delete(host);item.animation?.cancel();item.clip.remove();
  delete host.dataset.palabraCardArrivalStatic;
 }
 function clearCardArrivals(){for(const host of [...cardArrivals.keys()])clearCardArrival(host);}
 function animatePublicCard(host,order){
  if(!rimAllowed()||!engine||!isPublicCardRim(host)||cardArrivals.size>=MAX_CARD_ARRIVALS||motionCount()>=MAX_MOTIONS||
   host.contains(doc.activeElement)||animations.has(host)||cardArrivals.has(host)||host.querySelector('input,textarea,select,button,a[href],form,canvas,img,iframe,[contenteditable]'))return false;
  const r=rect(host),css=getComputedStyle(host);
  if(!r||r.width>1000||r.height>500||r.width*r.height>280000||css.display==='contents'||css.display==='inline')return false;
  if(css.position==='static'&&[...host.querySelectorAll('*')].some(n=>['absolute','fixed','sticky'].includes(getComputedStyle(n).position)))return false;
  if(gleam?.node===host)removeGleam();
  if(css.position==='static'){
   host.dataset.palabraCardArrivalStatic='';
   const after=host.getBoundingClientRect();
   if(['left','top','width','height'].some(k=>Math.abs(r[k]-after[k])>.5)){delete host.dataset.palabraCardArrivalStatic;return false;}
  }
  const clip=doc.createElement('span'),ring=doc.createElement('span');
  clip.dataset.palabraCardArrivalClip='';ring.dataset.palabraCardArrivalRing='';
  clip.inert=true;clip.setAttribute('aria-hidden','true');clip.setAttribute('data-glass-skip','');
  clip.append(ring);host.append(clip);
  const item={clip,animation:null,key:selectionKey()};cardArrivals.set(host,item);
  try{
   const a=ring.animate(cardContourFrames(engine.stepSpring,engine.SPRINGS.press),{duration:CARD_CONTOUR_MS,delay:Math.min(MAX_CARD_ARRIVALS-1,order)*CARD_CONTOUR_STAGGER,easing:'linear',fill:'none'});
   item.animation=a;a.finished.catch(()=>{}).finally(()=>{if(cardArrivals.get(host)===item)clearCardArrival(host);schedule();});
   return true;
  }catch{clearCardArrival(host);return false;}
 }
 function cancel(node){const a=animations.get(node);if(!a)return;animations.delete(node);a.cancel();delete node.dataset.palabraMotion;}
 function cancelAll(){clearTouchFeedback();clearCardArrivals();for(const node of [...animations.keys()])cancel(node);stopRimMotion();}
 function animate(node,kind,flip=false){
  if(!moving()||!engine||!node?.animate||!rect(node)||motionCount()>=MAX_MOTIONS||node.contains(doc.activeElement)||node.closest('dialog,#teacher-admin,#academic-admin,.vote-area')||node.querySelector('input,textarea,select,button,img,canvas')||[...animations.keys()].some(n=>n===node||n.contains(node)||node.contains(n)))return;
  try{
   const frames=flip?reviewFrames(engine.stepSpring,engine.SPRINGS.press):arriveFrames(engine.stepSpring,kind==='notice'?TOAST_ARRIVE:engine.SPRINGS.press,{translate:kind==='notice'});
   const a=node.animate(frames,{duration:440,easing:'linear',fill:'none'});
   animations.set(node,a);node.dataset.palabraMotion=kind;
   a.finished.catch(()=>{}).finally(()=>{if(animations.get(node)===a){animations.delete(node);delete node.dataset.palabraMotion;}});
  }catch{}
 }
 function removeGleam(){if(gleamFrame)cancelAnimationFrame(gleamFrame);gleamFrame=0;point=null;if(gleam){restore(gleam.node,gleam.vars);delete gleam.node.dataset.palabraGleam;delete gleam.node.dataset.palabraFieldGlint;delete gleam.node.dataset.palabraCardGlint;delete gleam.node.dataset.palabraCommandGlint;gleam=null;}}
 function cardRimEligible(node){
  return rimAllowed()&&isPublicCardRim(node)&&!node.closest('[data-palabra-motion]')&&!cardArrivals.has(node);
 }
 function commandRimEligible(node){
  if(!rimAllowed()||!isNativeCommandRim(node)||node.closest('[data-palabra-motion]')||appearanceRim||entryRim)return false;
  if(node.parentElement!==nav)return true;
  const item=rims.get(nav),button=selected(nav);
  // A click can change the native selection before the next render. Do
  // not illuminate the intervening frame or a travelling contour.
  return Boolean(item&&button&&item.atRest&&!item.animation&&item.clip.parentNode===nav&&item.id===String([...nav.querySelectorAll('button')].indexOf(button)));
 }
 function cancelPendingTap(){pendingTap=null;touchTap.cancel();}
 function clearTouchEcho(){
  const item=touchEcho;touchEcho=null;if(!item)return;
  item.animation?.cancel();item.clip.remove();delete item.node.dataset.palabraTouchStatic;
 }
 function clearTouchFeedback(){cancelPendingTap();clearTouchEcho();}
 function touchEligible(node){
  if(!node||!commandRimEligible(node)||choice==='classic'||root.dataset.palabraOptics!=='fallback'||
     node.closest('[data-schola-optics-host]')||[motion,transparency,contrast,forced].some(q=>q.matches||matchMedia(q.media).matches))return false;
  return !doc.activeElement?.matches('input,textarea,select,[contenteditable]')&&!(review&&!review.classList.contains('hidden'));
 }
 function animateTouchEcho(node){
  if(!touchEligible(node)||!node.animate)return false;
  clearTouchEcho();
  if(motionCount()>=MAX_MOTIONS)return false;
  const r=rect(node),style=getComputedStyle(node);
  if(!r||r.width>420||r.height>100||r.width*r.height>42000||style.display==='contents'||style.display==='inline')return false;
  if(style.position==='static'&&[...node.querySelectorAll('*')].some(n=>['absolute','fixed','sticky'].includes(getComputedStyle(n).position)))return false;
  if(style.position==='static'){
   node.dataset.palabraTouchStatic='';
   const after=node.getBoundingClientRect();
   if(['left','top','width','height'].some(k=>Math.abs(r[k]-after[k])>.5)){delete node.dataset.palabraTouchStatic;return false;}
  }
  const clip=doc.createElement('span'),ring=doc.createElement('span');
  clip.dataset.palabraTouchClip='';ring.dataset.palabraTouchRing='';
  clip.inert=true;clip.setAttribute('aria-hidden','true');clip.setAttribute('data-glass-skip','');
  clip.append(ring);node.append(clip);
  const item={node,clip,animation:null,key:selectionKey()};touchEcho=item;
  try{
   const animation=ring.animate(touchRimFrames(),{duration:touchPulseMs(TOUCH_PULSE),easing:'linear',fill:'none'});
   item.animation=animation;animation.finished.catch(()=>{}).finally(()=>{if(touchEcho===item)clearTouchEcho();});
   return true;
  }catch{clearTouchEcho();return false;}
 }
 function startTouchTap(event,node){
  if(event.pointerType!=='touch'||event.type!=='pointerdown'||event.button!==0||!touchEligible(node))return;
  const r=rect(node);if(!r)return;
  touchTap.begin(event.pointerId,event.clientX,event.clientY,r);
  pendingTap={node,id:event.pointerId,key:selectionKey()};
 }
 function finishTouchTap(event){
  const item=pendingTap;if(!item||item.id!==event.pointerId)return;
  pendingTap=null;
  const r=rect(item.node);
  if(event.type==='pointerup'&&event.pointerType==='touch'&&event.isPrimary&&r&&
     item.key===selectionKey()&&item.node.contains(event.target)&&touchEligible(item.node)&&
     touchTap.finish(item.id,event.clientX,event.clientY,r))animateTouchEcho(item.node);
  touchTap.cancel();
 }
 function checkTouchFeedback(){
  if(pendingTap&&(!rect(pendingTap.node)||!touchEligible(pendingTap.node)||pendingTap.key!==selectionKey())||
     touchEcho&&(!rect(touchEcho.node)||!touchEligible(touchEcho.node)||touchEcho.key!==selectionKey()||touchEcho.clip.parentNode!==touchEcho.node))clearTouchFeedback();
 }
 function paintGleam(){
  gleamFrame=0;if(!moving()||!gleam||!point){removeGleam();return;}
  const r=rect(gleam.node);if(!r||gleam.node.dataset.scholaOpticsReady){removeGleam();return;}
  if(gleam.field){
   if(!isNativeGlassField(gleam.node)||doc.querySelector('dialog[open]')){removeGleam();return;}
   const light=fieldLightOffsets(r,point.x,point.y);if(!light){removeGleam();return;}
   gleam.node.style.setProperty(FIELD_GLEAM[0],light.x.toFixed(2)+'px');
   gleam.node.style.setProperty(FIELD_GLEAM[1],light.y.toFixed(2)+'px');
   gleam.node.dataset.palabraFieldGlint='';return;
  }
  if(gleam.command){
   if(!commandRimEligible(gleam.node)){removeGleam();return;}
   const light=cardRimOffsets(r,point.x,point.y);if(!light){removeGleam();return;}
   gleam.node.style.setProperty(COMMAND_GLEAM[0],light.x.toFixed(2)+'px');
   gleam.node.style.setProperty(COMMAND_GLEAM[1],light.y.toFixed(2)+'px');
   gleam.node.dataset.palabraCommandGlint='';return;
  }
  if(gleam.card){
   if(!cardRimEligible(gleam.node)){removeGleam();return;}
   const light=cardRimOffsets(r,point.x,point.y);if(!light){removeGleam();return;}
   gleam.node.style.setProperty(CARD_GLEAM[0],light.x.toFixed(2)+'px');
   gleam.node.style.setProperty(CARD_GLEAM[1],light.y.toFixed(2)+'px');
   gleam.node.dataset.palabraCardGlint='';return;
  }
  const pct=v=>Math.min(100,Math.max(0,v)).toFixed(1)+'%';
  gleam.node.style.setProperty(GLEAM[0],pct((point.x-r.left)*100/r.width));gleam.node.style.setProperty(GLEAM[1],pct((point.y-r.top)*100/r.height));gleam.node.dataset.palabraGleam='';
 }
 function follow(event){
  if(event.type==='pointerdown')clearTouchFeedback();
  if(event.pointerType==='touch'&&event.type==='pointermove'){
   if(pendingTap?.id===event.pointerId)touchTap.move(event.pointerId,event.clientX,event.clientY);
   return;
  }
  if(!moving()||!event.isPrimary||event.type!=='pointerdown'&&event.pointerType==='touch')return;
  const field=event.target?.closest?.(FIELD_TARGETS),card=!field&&event.target?.closest?.(CARD_TARGETS),command=!field&&!card&&event.target?.closest?.(COMMAND_RIM_TARGETS),node=field||card||command||event.target?.closest?.(BUTTONS);
  if(!node||!rect(node)||node.dataset.scholaOpticsReady||node.matches(':disabled,[aria-disabled="true"]')||field&&(!isNativeGlassField(field)||doc.querySelector('dialog[open]'))||card&&!cardRimEligible(card)||command&&!commandRimEligible(command)){removeGleam();return;}
  if(event.type==='pointerdown'&&event.button!==0)return;
  if(gleam?.node!==node||gleam?.field!==Boolean(field)||gleam?.card!==Boolean(card)||gleam?.command!==Boolean(command)){
   removeGleam();if(!field&&!card&&!command&&getComputedStyle(node).backgroundImage!=='none')return;
   gleam={node,field:Boolean(field),card:Boolean(card),command:Boolean(command),vars:vars(node,field?FIELD_GLEAM:card?CARD_GLEAM:command?COMMAND_GLEAM:GLEAM)};
  }
  if(command)startTouchTap(event,node);
  point={x:event.clientX,y:event.clientY};if(!gleamFrame)gleamFrame=requestAnimationFrame(paintGleam);
 }
 function leave(event){
  if(event.type==='pointerout'&&event.relatedTarget instanceof Node&&(gleam?.node.contains(event.relatedTarget)||pendingTap?.node.contains(event.relatedTarget)))return;
  if(event.type==='pointerup'&&event.pointerType==='mouse')return;
  if(pendingTap&&pendingTap.id!==event.pointerId)return;
  removeGleam();
  if(event.type==='pointerup'||event.type==='pointercancel')finishTouchTap(event);
  else if(pendingTap?.id===event.pointerId)cancelPendingTap();
 }

 function loadEngine(){if(!enginePromise)enginePromise=import('./engine.js').then(api=>{engine=api;schedule();return api;},()=>null);}
 function springVariables(){
  if(!engine||curves)return;
  curves=vars(root,['--pd-press-spring','--pd-switch-spring']);
  const curve=springCurve(engine.stepSpring,engine.SPRINGS.press);
  if(CSS.supports('transition-timing-function',curve))root.style.setProperty('--pd-press-spring',curve);
  const knob=switchCurve(engine.stepSpring);
  if(CSS.supports('transition-timing-function',knob))root.style.setProperty('--pd-switch-spring',knob);
 }
 function render(){
  frame=0;if(disposed)return;
  active=requested();root.dataset.palabraStyleChoice=choice;root.dataset.palabraStyle=active?'glass':'classic';if(picker.value!==choice)picker.value=choice;
  const tab=selected(nav),shown=!!review&&!review.classList.contains('hidden');
  const nextVisit=catalogueArrivalState(catalogueVisit,tab?.id,{active,blocked:!rimAllowed()||shown});
  if(nextVisit.tab!==catalogueVisit.tab)clearCardArrivals();
  catalogueVisit=nextVisit;
  if(!active||doc.hidden){
   appearanceIntent=false;clearAppearanceRim();stopSweep();visualKey='';
   stopOptics();cancelAll();clearRims();removeGleam();if(curves){restore(root,curves);curves=null;}
   root.dataset.palabraOptics='classic';themeKey='';lastFace=null;wasRevealed=false;noticeVisible=false;
   // The rest of the app stays Classic and its GPU is detached. Only the
   // inert rim of an eligible public modal can move during suspension.
   refreshEntryRim();return;
  }
  entryIntent=false;clearEntryRim();
  if(motion.matches){appearanceIntent=false;clearAppearanceRim();stopSweep();cancelAll();removeGleam();}
  else{loadEngine();springVariables();}
  for(const node of animations.keys())if(!node.isConnected)cancel(node);
  // Only react to the presence of the native face/answer, not its text,
  // rating, word ID, review history or stored user identity.
  const face=review?.querySelector('.review-word'),answer=review?.querySelector('.review-answer');
  if(shown&&face&&face!==lastFace&&engine){
   if(answer&&!wasRevealed){
    for(const node of [...answer.children].filter(n=>n.matches('.entry-label,.entry-text')).slice(0,3))animate(node,'reveal',true);
   }else if(!answer)animate(face,'face',true);
  }
  lastFace=shown?face:null;wasRevealed=shown&&!!answer;
  const key=selectionKey();
  for(const [host,item] of cardArrivals)if(!rimAllowed()||shown||tab?.id!=='tab-dictionary'||!isPublicCardRim(host)||!rect(host)||item.key!==key||item.clip.parentNode!==host)clearCardArrival(host);
  if(catalogueVisit.pending&&engine&&!shown&&tab?.id==='tab-dictionary'){
   const cards=[...doc.querySelectorAll(CARD_TARGETS)].filter(n=>rect(n)&&isPublicCardRim(n));
   if(cards.length){
    catalogueVisit={...catalogueVisit,pending:false};let order=0;
    for(const card of cards)if(order<MAX_CARD_ARRIVALS&&animatePublicCard(card,order))order++;
   }
  }
  // Public update status only: react to native visibility, never its text.
  const shownNotice=Boolean(status&&!status.hidden&&rect(status));
  if(shownNotice&&!noticeVisible&&engine&&moving())animate(status,'notice');
  if(!shownNotice&&status)cancel(status);
  noticeVisible=shownNotice&&Boolean(engine);
  if(visualKey&&visualKey!==key){clearTouchFeedback();appearanceIntent=false;clearAppearanceRim();clearCardArrivals();if(gleam?.field||gleam?.card||gleam?.command)removeGleam();localSweep();}
  visualKey=key;
  checkTouchFeedback();
  if(gleam?.field&&(!rect(gleam.node)||!isNativeGlassField(gleam.node)))removeGleam();
  if(gleam?.card&&(!rect(gleam.node)||!cardRimEligible(gleam.node)))removeGleam();
  if(!rimAllowed()){stopRimMotion();clearCardArrivals();}
  refreshAppearanceRim(key);updateRims(key);updateOptics(key);
  checkTouchFeedback();
  if(gleam?.command&&(!rect(gleam.node)||!commandRimEligible(gleam.node)))removeGleam();
 }
 function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(render);}
 const observer=new MutationObserver(changes=>{
  if(pendingTap||touchEcho)checkTouchFeedback();
  if(changes.some(change=>change.type==='attributes'||[...change.addedNodes,...change.removedNodes].some(n=>n.nodeType!==1||!n.matches('[data-palabra-rim-clip],[data-palabra-card-arrival-clip],[data-schola-optics-canvas],[data-palabra-touch-clip]'))))schedule();
 });
 observer.observe(root,{attributes:true,attributeFilter:['data-theme','data-student-accent']});
 for(const node of doc.querySelectorAll('dialog,#student-accent-settings,#site-update'))observer.observe(node,{attributes:true,attributeFilter:['open','hidden','disabled','aria-busy']});
 const update=doc.querySelector('#site-update');if(update)observer.observe(update,{childList:true,attributes:true,attributeFilter:['disabled','aria-busy']});
 if(status)observer.observe(status,{attributes:true,attributeFilter:['hidden']});
 if(nav)observer.observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['class','aria-current','hidden']});
 if(accentOptions)observer.observe(accentOptions,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed']});
 if(review)observer.observe(review,{childList:true,attributes:true,attributeFilter:['class','hidden']});
 const cards=doc.querySelector('#cards');if(cards)observer.observe(cards,{childList:true});
 picker.addEventListener('change',()=>{clearTouchFeedback();clearCardArrivals();stopSweep();appearanceIntent=false;clearAppearanceRim();if(gleam?.field||gleam?.card||gleam?.command)removeGleam();if(STYLES.has(picker.value)){choice=picker.value;try{localStorage.setItem(STYLE_KEY,choice);}catch{}}if(frame)cancelAnimationFrame(frame);frame=0;render();},{signal});
 for(const q of [motion,transparency,contrast,forced])q.addEventListener('change',()=>{clearTouchFeedback();schedule();},{signal});
 const filterSelector='#search,#word-sort,#course-select,#topic-filter,#history-filter,#favorites-only,#history-start,#history-end';
 for(const type of ['change','input'])doc.addEventListener(type,event=>{if(gleam?.field&&gleam.node===event.target)removeGleam();if(event.target?.matches?.(filterSelector)){catalogueVisit={...catalogueVisit,pending:false};clearCardArrivals();schedule();}},{signal,capture:true});
 function interrupt(event){for(const host of [...cardArrivals.keys()])if(host.contains(event.target)||!rimAllowed())clearCardArrival(host);if(appearanceRim&&appearance.contains(event.target))clearAppearanceRim();if(entryRim&&entryDialog?.contains(event.target))clearEntryRim();for(const node of [...animations.keys()])if(node.contains(event.target))cancel(node);schedule();}
 doc.addEventListener('focusin',interrupt,{signal,capture:true});doc.addEventListener('focusout',schedule,{signal,capture:true});doc.addEventListener('pointerdown',interrupt,{signal,capture:true,passive:true});
 for(const type of ['focusin','focusout','click'])doc.addEventListener(type,event=>{
  if(gleam?.card||gleam?.command)removeGleam();
  const target=type==='focusout'?event.relatedTarget:event.target;
  if(pendingTap&&!pendingTap.node.contains(target)||touchEcho&&!touchEcho.node.contains(target))clearTouchFeedback();
  if(type==='click'&&event.target?.closest?.(CARD_TARGETS))clearCardArrivals();
 },{signal,capture:true});
 doc.addEventListener('toggle',()=>{clearTouchFeedback();schedule();},{signal,capture:true});
 window.addEventListener('pointerdown',captureRim,{signal,capture:true,passive:true});
 window.addEventListener('click',captureRim,{signal,capture:true,passive:true});
 window.addEventListener('pointercancel',()=>{for(const item of rims.values())item.pending=null;},{signal,capture:true,passive:true});
 doc.addEventListener('click',requestEntry,{signal,capture:true,passive:true});
 doc.addEventListener('click',requestAppearance,{signal,capture:true,passive:true});
 doc.addEventListener('close',event=>{if(event.target===entryDialog){entryIntent=false;clearEntryRim();schedule();}},{signal,capture:true});
 doc.addEventListener('scroll',event=>{clearTouchFeedback();clearCardArrivals();stopSweep();if(gleam?.field||gleam?.card||gleam?.command)removeGleam();appearanceIntent=false;clearAppearanceRim();if(entryRim&&(event.target===entryDialog||entryDialog.contains(event.target)))clearEntryRim();},{signal,capture:true,passive:true});
 for(const type of ['pointerover','pointermove','pointerdown'])doc.addEventListener(type,follow,{signal,capture:true,passive:true});
 for(const type of ['pointerout','pointerup','pointercancel'])doc.addEventListener(type,leave,{signal,capture:true,passive:true});
 for(const type of ['wheel','touchmove'])doc.addEventListener(type,()=>{clearTouchFeedback();clearCardArrivals();if(gleam?.command)removeGleam();},{signal,capture:true,passive:true});
 window.addEventListener('resize',()=>{clearTouchFeedback();clearCardArrivals();stopSweep();appearanceIntent=false;clearAppearanceRim();if(gleam?.field||gleam?.card||gleam?.command)removeGleam();entryIntent=false;clearEntryRim();stopRimMotion();schedule();},{signal,passive:true});
 window.addEventListener('scroll',()=>{clearTouchFeedback();clearCardArrivals();stopSweep();appearanceIntent=false;clearAppearanceRim();if(gleam?.field||gleam?.card||gleam?.command)removeGleam();schedule();},{signal,passive:true});window.addEventListener('blur',()=>{clearTouchFeedback();clearCardArrivals();stopRimMotion();stopSweep();appearanceIntent=false;clearAppearanceRim();entryIntent=false;clearEntryRim();removeGleam();},{signal});doc.addEventListener('visibilitychange',()=>{if(doc.hidden)clearTouchFeedback();schedule();},{signal});
 window.addEventListener('storage',event=>{if(event.key===STYLE_KEY){clearTouchFeedback();try{choice=readStyle(localStorage);}catch{}schedule();}},{signal});
 window.addEventListener('pagehide',()=>{stopSweep();appearanceIntent=false;clearAppearanceRim();entryIntent=false;clearEntryRim();stopOptics();cancelAll();clearRims();removeGleam();},{signal});
 window.addEventListener('pageshow',()=>{try{choice=readStyle(localStorage);}catch{}schedule();},{signal});
 render();
 return {dispose(){disposed=true;controller.abort();observer.disconnect();if(frame)cancelAnimationFrame(frame);stopSweep();appearanceIntent=false;clearAppearanceRim();entryIntent=false;clearEntryRim();stopOptics();cancelAll();clearRims();removeGleam();if(curves)restore(root,curves);session.dispose();delete root.dataset.palabraStyle;delete root.dataset.palabraStyleChoice;delete root.dataset.palabraOptics;}};
}
if(typeof document!=='undefined')mountPalabraGlass(document.querySelector('#palabra-glass-style'));
