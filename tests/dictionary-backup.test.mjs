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
