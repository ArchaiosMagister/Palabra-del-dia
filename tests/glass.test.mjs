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
