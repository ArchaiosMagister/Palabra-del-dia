import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

for(const file of ["index.html","4eso/index.html"]){
  const source=fs.readFileSync(new URL("../"+file,import.meta.url),"utf8");
  const code=source.match(/  const wordFormatTags=[\s\S]*?(?=  function setupTeacherWordFormatting)/)[0];
  const {changeTeacherWordFormat,plainWordText,renderWordMarkup}=new Function(code+";return {changeTeacherWordFormat,plainWordText,renderWordMarkup};")();
  const escape=s=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  test(file+" formats selections, combines and removes marks",()=>{
    const first=changeTeacherWordFormat("ἀρχή latina",0,4,"b");
    assert.equal(first.value,"<b>ἀρχή</b> latina");
    const second=changeTeacherWordFormat(first.value,first.start,first.end,"i");
    assert.equal(second.value,"<b><i>ἀρχή</i></b> latina");
    const partial=changeTeacherWordFormat(second.value,second.start+1,second.end-1,"clear");
    assert.equal(plainWordText(partial.value),"ἀρχή latina");
    assert.equal(renderWordMarkup(partial.value,escape),"<strong><em>ἀ</em></strong>ρχ<strong><em>ή</em></strong> latina");
    assert.equal(changeTeacherWordFormat(first.value,first.start,first.end,"b").value,"ἀρχή latina");
    assert.equal(changeTeacherWordFormat("alfa",0,0,"b"),null);
    const strike=changeTeacherWordFormat("a\nb",0,3,"s");
    assert.equal(renderWordMarkup(strike.value,escape),"<s>a\nb</s>");
  });
  test(file+" escapes unknown and malformed HTML",()=>{
    assert.equal(renderWordMarkup("<b>sí</b><img src=x onerror=alert(1)>",escape),"<strong>sí</strong>&lt;img src=x onerror=alert(1)&gt;");
    assert.equal(renderWordMarkup("<i onclick=x>no</i>",escape),"&lt;i onclick=x&gt;no&lt;/i&gt;");
    assert.equal(renderWordMarkup("<u>sin cerrar",escape),"&lt;u&gt;sin cerrar");
    assert.equal(plainWordText("<b>alfa</b> <u>beta</u>"),"alfa beta");
  });
}
