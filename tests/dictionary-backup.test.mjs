import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const source=html.slice(html.indexOf("async function readDictionaryBackup("),html.indexOf("async function exportDictionaryBackup("));
  const rows=Array.from({length:123},(_,i)=>({id:"row-"+i,course_id:"A",explained:i%2===0,explained_at:i%2===0?"2026-11-01T10:00:00Z":null,words:{id:"word-"+i,term:"Término "+i,origin:"[i]origen[/i]",definition:"def",story:"ἵππος",photo_data:i===0?"data:image/jpeg;base64,/9j/AAAA":null}}));
  function setup({teacher=true,modify=(data)=>data}={}){
    const ranges=[];
    const client={from(table){
      assert.equal(table,"course_words");
      let start,end;
      return {select(_,options){assert.equal(options.count,"exact");return this},eq(k,v){assert.equal(k,"course_id");assert.equal(v,"A");return this},
        order(k,o){assert.equal(k,"id");assert.equal(o.ascending,true);return this},
        range(a,b){start=a;end=b;ranges.push([a,b]);return this},
        then(resolve,reject){return Promise.resolve(modify({data:rows.slice(start,end+1),count:rows.length,error:null},start)).then(resolve,reject)}};
    }};
    const read=new Function("isTeacher","currentUser","selectedCourse","client",source+"return readDictionaryBackup;")(teacher,{id:"teacher"},"A",client);
    return {read,ranges};
  }
  test(site+": backup paginates without truncating or transforming dictionary records",async()=>{
    const {read,ranges}=setup();
    assert.deepEqual(await read("A","teacher"),rows);
    assert.deepEqual(ranges,[[0,49],[50,99],[100,149]]);
  });
  test(site+": backup rejects incomplete, duplicated or unauthorized data",async()=>{
    await assert.rejects(setup({teacher:false}).read("A","teacher"));
    await assert.rejects(setup({modify:(r,start)=>start===50?{...r,count:124}:r}).read("A","teacher"));
    await assert.rejects(setup({modify:(r,start)=>start===50?{...r,data:r.data.slice(1)}:r}).read("A","teacher"));
    await assert.rejects(setup({modify:(r,start)=>start===50?{...r,data:[rows[0],...r.data.slice(1)]}:r}).read("A","teacher"));
  });
}

for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const source=html.slice(html.indexOf("function validateDictionaryBackup("),html.indexOf("function renderDictionaryComparison("));
  const {validate,compare}=new Function(source+"return {validate:validateDictionaryBackup,compare:compareDictionaryBackup};")();
  const row=(id,term)=>({id,course_id:"A",explained:true,explained_at:"2026-11-01T10:00:00Z",words:{id:"w-"+id,term,origin:null,definition:"def",story:"info",photo_data:null}});
  const backup=rows=>({format:"palabra-del-dia-dictionary",version:1,course_id:"A",count:rows.length,rows});
  test(site+": comparison separates identical, changed, missing, conflicting and new records",()=>{
    const saved=[row("1","Una"),row("2","Dos"),row("3","Tres"),row("4","Cuatro")];
    const live=[row("1","Una"),row("2","Dos"),row("5","CUATRO"),row("6","Seis")];
    live[1].words.story="new info";
    const snapshot=JSON.stringify(live);
    const result=compare(validate(backup(saved),"A"),live);
    assert.equal(result.equal,1);
    assert.deepEqual(result.changed[0].fields,["más información"]);
    assert.equal(result.missing[0].id,"3");
    assert.equal(result.conflicts[0].id,"4");
    assert.deepEqual(result.newer.map(x=>x.id),["5","6"]);
    assert.equal(JSON.stringify(live),snapshot);
  });
  test(site+": malformed, cross-course and duplicate backups are rejected",()=>{
    const r=row("1","Una");
    assert.throws(()=>validate(backup([r]),"B"));
    assert.throws(()=>validate(backup([r,r]),"A"));
    assert.throws(()=>validate({...backup([r]),count:2},"A"));
    assert.throws(()=>validate(backup([{...r,words:{id:"w",term:"T"}}]),"A"));
    assert.throws(()=>validate(backup([{...r,explained_at:"not a date"}]),"A"));
  });
}

for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const source=html.slice(html.indexOf("function compareDictionaryBackup("),html.indexOf("function renderDictionaryComparison("));
  const compare=new Function(source+"return compareDictionaryBackup;")();
  const row=(id,wordId,term)=>({id,course_id:"A",explained:false,explained_at:null,words:{id:wordId,term,origin:null,definition:null,story:null,photo_data:null}});
  test(site+": ambiguities inside a backup are never offered for automatic recovery",()=>{
    const saved=[row("1","w1","Ética"),row("2","w2","ÉTICA"),row("3","w3","Una"),row("4","w3","Otra"),row("5","w5","Segura")];
    const result=compare(saved,[]);
    assert.deepEqual(result.conflicts.map(r=>r.id),["1","2","3","4"]);
    assert.deepEqual(result.missing.map(r=>r.id),["5"]);
  });
}
