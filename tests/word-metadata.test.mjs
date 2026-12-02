import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const source=html.slice(html.indexOf("function canonicalRelation("),html.indexOf("async function readMetadataRows("));
  const {pair,related}=new Function(source+"return {pair:canonicalRelation,related:relatedPublished};")();
  test(site+": relations are reciprocal and cannot reveal unpublished words",()=>{
    assert.deepEqual(pair("b","a"),["a","b"]);assert.equal(pair("a","a"),null);
    const rows=[{left_id:"a",right_id:"b"},{left_id:"a",right_id:"secret"}];
    const words=[{id:"a",term:"A"},{id:"b",term:"B"}];
    assert.deepEqual(related("a",rows,words).map(w=>w.id),["b"]);
    assert.deepEqual(related("b",rows,words).map(w=>w.id),["a"]);
  });
}
test("Metadata schema is additive, restrictive and grants no original table writes",()=>{
  const sql=fs.readFileSync(path.join(root,"database/word_metadata_candidate.sql"),"utf8");
  assert.doesNotMatch(sql,/\b(UPDATE|DELETE FROM|TRUNCATE|DROP TABLE)\s+public\.(words|course_words|votes|students)\b/i);
  assert.match(sql,/ALTER TABLE public.course_word_topics ENABLE ROW LEVEL SECURITY/);
  assert.match(sql,/ALTER TABLE public.course_word_relations ENABLE ROW LEVEL SECURITY/);
  assert.match(sql,/CHECK\(left_id < right_id\)/);
  assert.doesNotMatch(sql,/SECURITY DEFINER/);
});
