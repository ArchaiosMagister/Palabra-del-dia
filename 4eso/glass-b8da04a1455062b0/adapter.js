/* Presentation only. No access to authenticated state, votes or dictionary data. */
import {createGlassSession} from './runtime.js';
export const STYLE_KEY=new URL('../',import.meta.url).pathname.endsWith('/4eso/')?'palabra-glass-style-4eso-v1':'palabra-glass-style-bach-v1';
export const STYLES=new Set(['classic','glass','auto']);
export function readStyle(storage){
 try{const value=storage?.getItem(STYLE_KEY);return STYLES.has(value)?value:'classic';}catch{return 'classic';}
}
export function wantsGlass(choice,{supported=true,motion=false,transparency=false,contrast=false,forced=false,suspended=false}={}){
 return STYLES.has(choice)&&choice!=='classic'&&supported&&!transparency&&!contrast&&!forced&&!suspended&&(choice==='glass'||!motion);
}
export function mountPalabraGlass(picker){
 if(!picker)return null;
 const root=document.documentElement;
 const controller=new AbortController(),signal=controller.signal;
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),transparency=matchMedia('(prefers-reduced-transparency: reduce)'),contrast=matchMedia('(prefers-contrast: more)'),forced=matchMedia('(forced-colors: active)');
 let choice='classic';try{choice=readStyle(localStorage);}catch{}
 const supported=Boolean(window.CSS?.supports?.('backdrop-filter','blur(1px)')||window.CSS?.supports?.('-webkit-backdrop-filter','blur(1px)'));
 const requested=()=>wantsGlass(choice,{supported,motion:motion.matches,transparency:transparency.matches,contrast:contrast.matches,forced:forced.matches,suspended:!!document.querySelector('dialog[open]')});
 const session=createGlassSession({onStatus:s=>root.dataset.palabraOptics=s});
 const records=new Map();
 const nav=document.querySelector('header nav[aria-label="Secciones"]'),update=document.querySelector('#site-update');
 const candidates=[{host:nav,kind:'filters',captureRoot:nav},{host:update,kind:'button',captureRoot:update?.parentElement}].filter(x=>x.host);
 function apply(){
  root.dataset.palabraStyleChoice=choice;picker.value=choice;
  const enabled=requested();root.dataset.palabraStyle=enabled?'glass':'classic';
  if(!enabled){
   session.setEnabled(false);for(const release of records.values())release();records.clear();return;
  }
  for(const {host,kind,captureRoot} of candidates)if(!records.has(host)&&host.isConnected)
   records.set(host,session.register(host,kind,{captureRoot,theme:()=>root.dataset.theme||'light',
    palette:{lightNeutral:'#fffafa',darkNeutral:'#302429',lightAccent:'#fffafa',darkAccent:'#302429',lightBorder:'#ad7b81',darkBorder:'#d4b8be'}}));
  session.setEnabled(true);
 }
 picker.addEventListener('change',()=>{
  if(STYLES.has(picker.value)){choice=picker.value;try{localStorage.setItem(STYLE_KEY,choice);}catch{}}
  apply();
 },{signal});
 for(const query of [motion,transparency,contrast,forced])query.addEventListener('change',apply,{signal});
 const dialogs=new MutationObserver(apply);
 for(const dialog of document.querySelectorAll('dialog'))dialogs.observe(dialog,{attributes:true,attributeFilter:['open']});
 const accent=new MutationObserver(()=>session.invalidate());
 accent.observe(root,{attributes:true,attributeFilter:['data-student-accent','data-theme']});
 apply();
 return {dispose(){controller.abort();dialogs.disconnect();accent.disconnect();for(const release of records.values())release();records.clear();session.dispose();delete root.dataset.palabraStyle;delete root.dataset.palabraStyleChoice;delete root.dataset.palabraOptics;}};
}
if(typeof document!=='undefined')mountPalabraGlass(document.querySelector('#palabra-glass-style'));
