import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const source=html.slice(html.indexOf("function validateDrawPlan("),html.indexOf("function renderDrawEditor("));
  const dateSource=html.slice(html.indexOf("function validLectiveDate("),html.indexOf("function parseLectiveCalendar("));
  const {validate,pool}=new Function(dateSource+source+"return {validate:validateDrawPlan,pool:chooseDrawPool};")();
  const words=["a","b","c","d","e"].map(id=>({id}));
  const plan=validate({version:1,rows:[{id:"a",mode:"excluded",date:""},{id:"b",mode:"priority",date:""},{id:"c",mode:"normal",date:"2026-12-03"},{id:"d",mode:"normal",date:"2026-12-02"}]});
  test(site+": scheduled and priority words are selected without mutating data",()=>{
    const original=JSON.stringify(plan);
    assert.deepEqual(pool(words,plan,"planned","",[],"2026-12-02").map(x=>x.id),["d"]);
    assert.deepEqual(pool(words.filter(x=>x.id!=="d"),plan,"planned","",[],"2026-12-02").map(x=>x.id),["b"]);
    assert.deepEqual(pool(words,plan,"planned","Historia",[{course_word_id:"e",topic:"Historia"}],"2026-12-02").map(x=>x.id),["e"]);
    assert.deepEqual(pool(words,plan,"planned","Historia",[],"2026-12-02"),[]);
    assert.deepEqual(pool(words,plan,"unrestricted","Historia",[],"2026-12-02"),words);
    assert.equal(JSON.stringify(plan),original);
  });
  test(site+": invalid plans cannot silently replace a saved plan",()=>{
    assert.throws(()=>validate({version:1,rows:[{id:"a",mode:"normal",date:"2026-02-30"}]}));
    assert.throws(()=>validate({version:1,rows:[{id:"a",mode:"excluded",date:"2026-12-02"}]}));
    assert.throws(()=>validate({version:1,rows:[...plan.rows,plan.rows[0]]}));
  });
}
