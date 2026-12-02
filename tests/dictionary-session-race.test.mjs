import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const source=html.slice(html.indexOf("let dictionaryLoadGeneration="),html.indexOf("async function checkStudentLink("));
  test(site+": late dictionary response cannot replace a different session's data",async()=>{
    const reads=[],nodes=new Map();
    const $=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:"",dataset:{},open:false,close(){this.open=false;}});return nodes.get(id)};
    const client={from(table){
      const query={select(){return this},eq(){return this},then(resolve){reads.push({table,resolve});}};
      return query;
    }};
    const harness=new Function("$","client","console",
      'let selectedCourse="A",currentUser={id:"first"},student={id:"s1"},isTeacher=false,entries=[],myVotes=new Map(),reviewDeck=[]; const selectedCourseName=()=>"Curso"; const renderEntries=()=>{}; const renderPersonalRanking=()=>{}; const loadWordMetadata=async()=>true; const stopReview=()=>{reviewDeck=[]};'+source+
      'return {load:loadEntries,change(){currentUser={id:"second"};student={id:"s2"}},snapshot:()=>({entries,myVotes:[...myVotes],state:dictionaryReadState})};')($,client,{warn(){}});
    const old=harness.load();await Promise.resolve();harness.change();
    const fresh=harness.load();await Promise.resolve();
    reads[1].resolve({data:[{id:"new",words:{term:"Nueva"}}],error:null});
    await Promise.resolve();await Promise.resolve();
    assert.equal(reads[2].table,"votes");
    reads[2].resolve({data:[{course_word_id:"new",rating:5}],error:null});
    assert.equal(await fresh,true);
    reads[0].resolve({data:[{id:"old",words:{term:"Antigua"}}],error:null});
    assert.equal(await old,false);
    assert.equal(harness.snapshot().entries[0].id,"new");
    assert.deepEqual(harness.snapshot().myVotes,[["new",5]]);
  });
}

for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const source=html.slice(html.indexOf("let dictionaryLoadGeneration="),html.indexOf("async function checkStudentLink("));
  test(site+": routine refresh keeps the current dictionary available, and failure removes stale data",async()=>{
    const reads=[],nodes=new Map();
    const $=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:"",dataset:{},open:false,close(){this.open=false;}});return nodes.get(id)};
    const client={from(table){return {select(){return this},eq(){return this},then(resolve){reads.push({table,resolve});}}}};
    const harness=new Function("$","client","console",
      'let selectedCourse="A",currentUser={id:"first"},student=null,isTeacher=false,entries=[],myVotes=new Map(),reviewDeck=[]; const selectedCourseName=()=>"Curso"; const renderEntries=()=>{}; const renderPersonalRanking=()=>{}; const loadWordMetadata=async()=>true; const stopReview=()=>{reviewDeck=[]};'+source+
      'return {load:loadEntries,snapshot:()=>({entries,state:dictionaryReadState})};')($,client,{warn(){}});
    const first=harness.load();await Promise.resolve();
    reads[0].resolve({data:[{id:"a",words:{term:"A"}}],error:null});
    assert.equal(await first,true);
    const refresh=harness.load();await Promise.resolve();
    assert.equal(harness.snapshot().state,"ready");
    assert.equal(harness.snapshot().entries[0].id,"a");
    reads[1].resolve({data:null,error:{message:"offline"}});
    assert.equal(await refresh,false);
    assert.deepEqual(harness.snapshot(),{entries:[],state:"error"});
  });
}
