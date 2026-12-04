// Build-time synchronization only; both deployed pages remain autonomous HTML.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const config=JSON.parse(fs.readFileSync(path.join(root,"scripts/course-shell-overrides.json"),"utf8"));
export function generateESO(html,worker){
  for(const [from,to] of config.html){
    if(html.split(from).length!==2)throw new Error("Course-specific override must match exactly once: "+from.slice(0,110));
    html=html.replace(from,to);
  }
  if((worker.match(/palabra-shell-bach-/g)||[]).length!==2)throw new Error("Unexpected Bachillerato cache namespace.");
  return {"4eso/index.html":html,"4eso/sw.js":worker.replaceAll("palabra-shell-bach-","palabra-shell-4eso-")};
}
export function checkOrSync({write=false}={}){
  const read=file=>fs.readFileSync(path.join(root,file),"utf8");
  const expected=generateESO(read("index.html"),read("sw.js"));
  const stale=Object.entries(expected).filter(([file,source])=>read(file)!==source);
  if(stale.length&&!write)throw new Error("Course shells are out of sync: "+stale.map(([file])=>file).join(", ")+". Run node scripts/sync-course-shells.mjs --write");
  for(const [file,source] of stale)fs.writeFileSync(path.join(root,file),source);
  return stale.map(([file])=>file);
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  if(process.argv.slice(2).some(arg=>!["--check","--write"].includes(arg)))throw new Error("Use --check or --write");
  if(process.argv.includes("--check")&&process.argv.includes("--write"))throw new Error("Choose one mode");
  const changed=checkOrSync({write:process.argv.includes("--write")});
  console.log(changed.length?"Synchronized: "+changed.join(", "):"Course shells in sync.");
}
