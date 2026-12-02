import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const source=html.slice(html.indexOf("const REVIEW_DAY="),html.indexOf("function loadReviewMemory()"));
  const {next,choose,parse,key}=new Function("student","currentUser","isTeacher","selectedCourse",source+"return {next:nextReviewRecord,choose:chooseReviewDeck,parse:parseReviewMemory,key:reviewKey};")({id:"A"},null,false,"C");
  test(site+": review intervals and priority are independent of votes",()=>{
    const now=1000000000;
    const hard=next(null,0,now),partial=next(null,1,now),easy=next(null,2,now);
    assert.equal(hard.due,now+600000);
    assert.equal(partial.due,now+86400000);
    assert.equal(easy.due,now+2*86400000);
    assert.equal(next(easy,2,now).due,now+4*86400000);
    assert.equal(next(easy,0,now).level,0);
    const words=[{id:"a"},{id:"b"},{id:"c"}], memory=new Map([["a",hard],["b",easy]]);
    assert.deepEqual(choose(words,memory,"due",now).map(x=>x.id),["c"]);
    assert.deepEqual(choose(words,memory,"due",hard.due).map(x=>x.id),["a","c"]);
    assert.equal(choose(words,memory,"all",now).length,3);
  });
  test(site+": study storage isolates courses and accepts only valid records",()=>{
    assert.equal(key(),"palabra-review-v1:student%3AA:C");
    assert.equal(parse("invalid").size,0);
    const row=next(null,2,1000);
    assert.deepEqual([...parse(JSON.stringify([["a",row],["b",{level:-1}],["c",null]]))],[["a",row]]);
  });
}
