import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const root=path.resolve(import.meta.dirname,"..");
for(const site of ["index.html","4eso/index.html"]){
  const html=fs.readFileSync(path.join(root,site),"utf8");
  const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
  const source=section("function validLectiveDate(","function parseLectiveCalendar(")+section("function publicationDay(","function updateHistoryControls(")+section("function parseFavorites(","function readFavorites(");
  const {day,bounds,matches,order,parse}=new Function(source+"return {day:publicationDay,bounds:historyBounds,matches:historyMatches,order:chronologicalOrder,parse:parseFavorites};")();
  test(site+": publication history handles Madrid dates, interval boundaries and undated records",()=>{
    assert.equal(day("2026-11-30T23:30:00Z"),"2026-12-01");
    assert.equal(day(null),"");
    assert.deepEqual(bounds("week","2026-12-02","",""),{start:"2026-11-26",end:"2026-12-02",valid:true});
    assert.equal(bounds("custom","2026-12-02","2026-12-02","2026-12-01").valid,false);
    const a={id:"a",term:"A",explained_at:"2026-11-30T23:30:00Z"},b={id:"b",term:"B",explained_at:null},c={id:"c",term:"C",explained_at:"2026-11-01T10:00:00Z"};
    assert.ok(matches(a,"custom",bounds("custom","2026-12-02","2026-12-01","2026-12-01")));
    assert.ok(matches(b,"undated",{}));
    assert.deepEqual([b,c,a].sort((a,b)=>order(a,b)).map(x=>x.id),["a","c","b"]);
    assert.deepEqual([b,a,c].sort((a,b)=>order(a,b,true)).map(x=>x.id),["c","a","b"]);
  });
  test(site+": favorites deduplicate identifiers without accepting malformed storage",()=>{
    assert.deepEqual([...parse('["a","a","b"]')],["a","b"]);
    assert.throws(()=>parse('{"a":true}'));
    assert.throws(()=>parse('[null]'));
  });
}
