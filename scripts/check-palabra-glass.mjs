import assert from 'node:assert/strict';
import {readFile,readdir,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {compilePalabraGlass} from './compile-palabra-glass.mjs';
const root=resolve(import.meta.dirname,'..');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const temp=await mkdtemp(join(tmpdir(),'palabra-glass-'));
try{
 assert.equal(process.version,'v22.23.5','Use the pinned compiler');
 const html=await readFile(join(root,'index.html'),'utf8');
 const dir=html.match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)?.[1];
 assert.ok(dir);
 const bytes=await readFile(join(root,dir,'manifest.json'));
 assert.equal(dir,'glass-'+blob(bytes).slice(0,16));
 const manifest=JSON.parse(bytes);
 const names=[...manifest.files.map(f=>f.path),'manifest.json'].sort();
 await compilePalabraGlass(temp,root);
 for(const prefix of ['', '4eso']){
  const local=join(root,prefix,dir);
  assert.deepEqual((await readdir(local)).sort(),names);
  assert.deepEqual(await readFile(join(local,'manifest.json')),bytes);
  for(const {path,gitBlob} of manifest.files){
   const data=await readFile(join(local,path));assert.equal(blob(data),gitBlob,path);
   if(['engine.js','dom-snapshot.js','LICENSE.txt','upstream.json'].includes(path))
    assert.deepEqual(data,await readFile(join(temp,'glass',path)),prefix+'/'+path);
  }
  const worker=await readFile(join(root,prefix,'sw.js'),'utf8');
  assert.deepEqual(JSON.parse(worker.match(/const OPTICS = (\[[^\n]*\]);/)[1]).sort(),names.map(name=>'./'+dir+'/'+name).sort());
 }
 console.log('Both course shells contain the exact verified local renderer and scoped immutable asset list.');
}finally{await rm(temp,{recursive:true,force:true});}
