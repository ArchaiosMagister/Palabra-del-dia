import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {generateESO,checkOrSync} from "../scripts/sync-course-shells.mjs";
const root=path.resolve(import.meta.dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
test("Both deployed course shells are reproducible from the canonical source",()=>{
  assert.deepEqual(checkOrSync(),[]);
  const generated=generateESO(read("index.html"),read("sw.js"));
  assert.equal(generated["4eso/index.html"],read("4eso/index.html"));
  assert.equal(generated["4eso/sw.js"],read("4eso/sw.js"));
});
test("Build-time generator propagates ordinary changes but refuses ambiguous course overrides",()=>{
  const html=read("index.html"),worker=read("sw.js");
  const modified=html.replace("</footer>","<!-- parity-test --></footer>");
  assert.ok(generateESO(modified,worker)["4eso/index.html"].includes("<!-- parity-test -->"));
  assert.throws(()=>generateESO(html.replace('const LEGACY_COURSE_ID = COURSE_ID_2026;','const LEGACY_COURSE_ID = null;'),worker),/override/);
  assert.throws(()=>generateESO(html,worker.replaceAll("palabra-shell-bach-","foreign-")),/namespace/);
});
