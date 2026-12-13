import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright-core";

const root=path.resolve(import.meta.dirname,"..");
const sites=[
  {route:"/",course:"ec7e0b88-8304-4115-aa8d-fd703ac2b7ea",name:"Bachillerato"},
  {route:"/4eso/",course:"4e9c637b-96af-4385-b9fd-812d192c75ec",name:"4ESO"},
];

const mockSdk=String.raw`
(()=>{
  const role=window.__testRole;
  const site=location.pathname.startsWith("/4eso")?"4e9c637b-96af-4385-b9fd-812d192c75ec":"ec7e0b88-8304-4115-aa8d-fd703ac2b7ea";
  const hooks=[];
  window.__emitWordUpdate=()=>hooks.forEach(h=>h({new:{course_id:site}}));
  function from(table){
    const state={table,filters:[],orders:[],role,course:site};
    const query={
      select(value,options){state.select=value;state.wantCount=options?.count==="exact";return this},
      eq(key,value){state.filters.push({operator:"eq",key,value});return this},
      gt(key,value){state.filters.push({operator:"gt",key,value});return this},
      gte(key,value){state.filters.push({operator:"gte",key,value});return this},
      lt(key,value){state.filters.push({operator:"lt",key,value});return this},
      in(key,value){state.filters.push({operator:"in",key,value});return this},
      or(value){state.orFilter=value;return this},
      order(key,value){state.orders.push({key,value});return this},
      limit(value){state.limit=value;return this},
      range(start,end){state.rangeStart=start;state.rangeEnd=end;return this},
      update(value){state.update=value;return this},
      insert(value){state.insert=value;return this},
      delete(){state.delete=true;return this},
      upsert(value){state.upsert=value;return this},
      maybeSingle(){return window.__mockQuery({...state,single:true})},
      single(){return window.__mockQuery({...state,single:true})},
      then(resolve,reject){return window.__mockQuery(state).then(resolve,reject)},
    };
    return query;
  }
  const authUser={id:role==="teacher"?"mock-teacher":role==="student"?"mock-student":null};
  window.supabase={createClient:()=>({
    from,
    rpc:async(name,args)=>["prepare_academic_year","refresh_prepared_academic_year","activate_academic_year"].includes(name)?window.__mockQuery({table:"rpc/"+name,args,role,course:site}):name==="restore_teacher_dictionary_missing"?window.__mockQuery({table:"rpc/restore_teacher_dictionary_missing",args,role,course:site}):["manage_teacher_word","manage_teacher_word_photo"].includes(name)
      ?window.__mockQuery({table:"rpc/manage_teacher_word",args,role,course:site})
      :({data:1,error:null}),
    auth:{
      getSession:async()=>({data:{session:role==="visitor"?null:{user:authUser}},error:null}),
      getUser:async()=>({data:{user:authUser},error:null}),
      signInAnonymously:async()=>({data:{session:{user:authUser}},error:null}),
      signOut:async()=>({error:null}),
    },
    channel:()=>({
      on(_kind,_filter,fn){hooks.push(fn);return this},
      subscribe(){return this},
    }),
    functions:{invoke:async()=>({data:null,error:{message:"Not available in test"}})},
  })};
})();
`;

function mockDb(){
  const state={byCourse:new Map(),calendar:null,topics:[],relations:[]};
  for(const site of sites){
    state.byCourse.set(site.course,[
      {id:site.name+"-prior",course_id:site.course,explained:true,explained_at:"2026-11-01T10:00:00.000Z",words:{id:"w0",term:"Antigua",origin:"Latin",definition:"Definición antigua",story:""}},
      {id:site.name+"-latest",course_id:site.course,explained:true,explained_at:"2026-11-12T10:00:00.000Z",words:{id:"w1",term:"Última explicada",origin:"Greek",definition:"Explicación más reciente",story:""}},
      {id:site.name+"-pending1",course_id:site.course,explained:false,explained_at:null,words:{id:"w2",term:"Pendiente uno",origin:"Latin",definition:"Secreto uno",story:""}},
      {id:site.name+"-pending2",course_id:site.course,explained:false,explained_at:null,words:{id:"w3",term:"Pendiente dos",origin:"Greek",definition:"Secreto dos",story:""}},
    ]);
  }
  // The first projection design shows complete entries, with scrolling when necessary.
  const bachLatest=state.byCourse.get(sites[0].course).find(row=>row.id==="Bachillerato-latest");
  bachLatest.words={...bachLatest.words,term:"Damocles",origin:"Griego",definition:"Mítico adulador áulico griego cuya historia se utilizaba para transmitir la enseñanza moral de que una posición de aparente privilegio conlleva una serie de contrapartidas que la pueden hacer indeseable.",story:"Damocles era un cortesano en el palacio del tirano Dionisio de Siracusa. En cierto momento, se dedicó a propagar lo supuestamente afortunado que era el gobernante de ostentar gran poder y riquezas, y Dionisio decidió darle un escarmiento: le cedió durante un día su puesto. Al final de ese mismo día se celebró un banquete en el que Damocles fue servido y tratado como un rey, con suntuosos manjares, bailarinas y lujos y disfrutes de todo tipo.\n\nSin embargo, al final del banquete, Damocles miró arriba y vio sobre su cabeza una espada que colgaba del techo atada por un pelo de la crin de un caballo. En ese momento, Damocles rechazó todo tipo de lujo y privilegio, abandonó el puesto del tirano Dionisio y dijo que ya no quería ser tan afortunado."};
  const longExplanation=("Una explicación extensa con ejemplos etimológicos para probar el giro original de la tarjeta. ").repeat(42);
  for(const rows of state.byCourse.values()) for(const row of rows) if(!row.explained) row.words.story=longExplanation;
  const votes=new Map();
  let generatedWords=0;
  state.academicYears=[{academic_year:"2026-2027",status:"current"}];
  state.academicMappings=sites.map(site=>({academic_year:"2026-2027",subject:site.name==="Bachillerato"?"lat1":"lat4",course_id:site.course}));
  const fetchRows=async q=>{
    if(["rpc/prepare_academic_year","rpc/refresh_prepared_academic_year","rpc/activate_academic_year"].includes(q.table)){
      if(q.role!=="teacher")return {data:null,error:{message:"No autorizado"}};
      const current=state.academicYears.find(y=>y.status==="current").academic_year,year=q.args.p_year;
      const source=state.academicMappings.filter(m=>m.academic_year===current);
      const report=source.map(m=>({subject:m.subject,words:state.byCourse.get(m.course_id).length,topics:0,relations:0}));
      const fingerprint="mock-"+q.table+"-"+JSON.stringify(report);
      const kind=q.table.includes("prepare_academic_year")?"prepared":q.table.includes("refresh")?"refreshed":"activated";
      if(q.args.p_expected===null)return {data:{[kind]:false,academic_year:year,source_year:current,courses:report,fingerprint,content_matches:true,refresh_allowed:true},error:null};
      if(q.args.p_expected!==fingerprint)return {data:null,error:{message:"Vista previa obsoleta"}};
      if(kind==="prepared"){
        state.academicYears.push({academic_year:year,status:"prepared"});
        for(const m of source){const id=year+"-"+m.subject;state.academicMappings.push({academic_year:year,subject:m.subject,course_id:id});state.byCourse.set(id,state.byCourse.get(m.course_id).map((r,i)=>({...structuredClone(r),id:id+"-"+i,course_id:id,explained:false,explained_at:null,words:{...r.words,id:id+"-word-"+i}})));}
      }else if(kind==="activated"){state.academicYears.find(y=>y.academic_year===current).status="archived";state.academicYears.find(y=>y.academic_year===year).status="current";}
      return {data:{[kind]:true,academic_year:year,source_year:current,courses:report},error:null};
    }
    const requestedCourse=q.filters?.find(f=>f.key==="course_id"&&f.operator==="eq")?.value||q.args?.p_course_id;
    if(requestedCourse&&state.byCourse.has(requestedCourse)&&q.table!=="students")q={...q,course:requestedCourse};
    if(q.table==="rpc/restore_teacher_dictionary_missing"){
      if(q.role!=="teacher"||q.args.p_course_id!==q.course)return {error:{message:"No autorizado"}};
      const rows=q.args.p_rows,live=db.state.byCourse.get(q.course);
      if(rows.some(r=>live.some(x=>x.id===r.id||x.words.id===r.words.id||x.words.term===r.words.term)))return {error:{message:"Conflicto"}};
      if(q.args.p_commit)live.push(...structuredClone(rows));
      return {data:{committed:q.args.p_commit,count:rows.length,published:rows.filter(r=>r.explained).length,missing_created_at:0},error:null};
    }
    if(q.table==="rpc/manage_teacher_word"){
      if(q.role!=="teacher"||q.args?.p_course_id!==q.course)
        return {data:null,error:{message:"Solo el profesor puede gestionar palabras"}};
      const a=q.args, rows=state.byCourse.get(q.course);
      const term=String(a.p_term||"").trim();
      if(!["create","update"].includes(a.p_action) || !term || term.length>160
        || ["p_origin","p_definition"].some(k=>String(a[k]||"").trim().length>4000)
        || String(a.p_story||"").trim().length>12000)
        return {data:null,error:{message:"Revisa la longitud de los campos de la ficha"}};
      const current=a.p_action==="update"?rows.find(row=>row.id===a.p_course_word_id):null;
      if(a.p_action==="update"&&!current)
        return {data:null,error:{message:"La ficha no pertenece a este curso"}};
      if(rows.some(row=>row.id!==current?.id&&row.words.term.trim().toLocaleLowerCase()===term.toLocaleLowerCase()))
        return {data:null,error:{message:"Ya existe una palabra con ese título en este curso"}};
      const words={term,origin:String(a.p_origin||"").trim(),definition:String(a.p_definition||"").trim(),story:String(a.p_story||"").trim(),photo_data:a.p_photo_data??null};
      if(a.p_action==="create"){
        generatedWords++;
        const id=q.course+"-manual-"+generatedWords,wordId="word-manual-"+generatedWords;
        rows.push({id,course_id:q.course,word_id:wordId,words:{id:wordId,...words},explained:false,explained_at:null});
        return {data:{action:"create",word_id:wordId,course_word_id:id,explained:false},error:null};
      }
      Object.assign(current.words,words);
      return {data:{action:"update",word_id:current.words.id,course_word_id:current.id,explained:current.explained},error:null};
    }
    if(q.table==="teacher_lective_calendars"){
      assert.equal(q.role,"teacher","Calendar queries must be teacher-only");
      assert.ok(!q.filters.some(f=>f.key==="teacher_id"),"Calendar must be readable from another authorized teacher session");
      if(q.upsert){state.calendar={...q.upsert};return {data:null,error:null};}
      return {data:state.calendar,error:null};
    }
    let rows=[];
    if(["course_word_topics","course_word_relations"].includes(q.table)){
      const topics=q.table==="course_word_topics",key=topics?"topics":"relations",list=state[key];
      const ids=state.byCourse.get(q.course);
      const belongs=id=>ids.some(r=>r.id===id);
      const published=id=>ids.some(r=>r.id===id&&r.explained);
      if(q.insert){
        const r=q.insert;
        assert.equal(q.role,"teacher");
        assert.equal(r.course_id,q.course);
        assert.ok(topics?belongs(r.course_word_id):belongs(r.left_id)&&belongs(r.right_id)&&r.left_id<r.right_id);
        list.push({...r});
        return {data:r,error:null};
      }
      if(q.delete){
        assert.equal(q.role,"teacher");
        const match=list.filter(r=>q.filters.every(f=>r[f.key]===f.value));
        state[key]=list.filter(r=>!match.includes(r));
        return {data:match[0]||null,error:null};
      }
      rows=list.filter(r=>r.course_id===q.course&&(q.role==="teacher"||(topics?published(r.course_word_id):published(r.left_id)&&published(r.right_id))));
      if(q.select)rows=rows.map(r=>Object.fromEntries(q.select.split(",").map(k=>[k,r[k]]).concat([["course_id",r.course_id]])));
      // Course filtering precedes projection of the response fields.
      const count=rows.length;
      rows.sort((a,b)=>{for(const {key} of q.orders||[]){if(a[key]<b[key])return -1;if(a[key]>b[key])return 1;}return 0;});
      if(Number.isInteger(q.rangeStart))rows=rows.slice(q.rangeStart,q.rangeEnd+1);
      return {data:rows.map(r=>Object.fromEntries(q.select.split(",").map(k=>[k,r[k]]))),count:q.wantCount?count:null,error:null};
    }
    if(q.table==="academic_years")rows=state.academicYears.filter(y=>q.role==="teacher"||y.status!=="prepared");
    else if(q.table==="academic_year_courses")rows=state.academicMappings.filter(m=>q.role==="teacher"||state.academicYears.find(y=>y.academic_year===m.academic_year).status!=="prepared");
    else if(q.table==="courses") rows=[{id:q.course,name:"2026-2027",is_active:true}];
    else if(q.table==="teacher_admins") rows=q.role==="teacher"?[{auth_user_id:"mock-teacher"}]:[];
    else if(q.table==="students") rows=q.role==="student"?[{id:"mock-student-record",auth_user_id:"mock-student",course_id:q.course,student_group:"course",display_name:"Alumno de prueba",created_at:"2026-01-01"}]:[];
    else if(q.table==="course_words") rows=state.byCourse.get(q.course).map(row=>{const words={...row.words};if(!q.select?.includes("words(id,")) delete words.id;return {...row,words};});
    else if(q.table==="votes") rows=[...votes.entries()].map(([course_word_id,rating])=>({course_word_id,student_id:"mock-student-record",rating}));
    else if(q.table==="site_visit_counters") rows=[{course_id:q.course,total_visits:42}];
    else if(q.table==="word_proposals") rows=[];
    else if(q.table==="public_rankings"||q.table==="public_rankings_bach2")
      rows=state.byCourse.get(q.course).filter(row=>row.explained)
        .map(row=>({course_id:q.course,course_word_id:row.id,term:row.words.term,average_rating:votes.get(row.id)||null,vote_count:votes.has(row.id)?1:0}));
    if(q.table==="course_words"&&q.update){
      assert.equal(q.role,"teacher","Mock backend denies publication updates to students");
      const match=rows.filter(row=>q.filters.every(f=>f.operator!=="eq" || row[f.key]===f.value));
      for(const row of match){const ref=state.byCourse.get(q.course).find(item=>item.id===row.id);Object.assign(ref,q.update);}
      return {data:match.map(x=>({id:x.id})),error:null};
    }
    if(q.table==="votes"&&q.upsert){
      assert.equal(q.role,"student");
      const cw=state.byCourse.get(q.course).find(x=>x.id===q.upsert.course_word_id);
      if(!cw?.explained)return {data:null,error:{message:"Voting disabled"}};
      votes.set(q.upsert.course_word_id,q.upsert.rating);
      return {data:[q.upsert],error:null};
    }
    rows=rows.filter(row=>q.filters.every(f=>
      f.operator==="eq"?row[f.key]===f.value:
      f.operator==="gt"?row[f.key]>f.value:
      f.operator==="gte"?row[f.key]!=null&&row[f.key]>=f.value:
      f.operator==="lt"?row[f.key]!=null&&row[f.key]<f.value:
      f.operator==="in"?f.value.includes(row[f.key]):true));
    // Supabase applies order clauses lexicographically (first clause is primary).
    rows.sort((a,b)=>{
      for(const {key,value} of q.orders||[]){
        const av=a[key]??null,bv=b[key]??null;
        const cmp=av===null||bv===null
          ? av===bv?0:av===null?(value?.nullsFirst?-1:1):(value?.nullsFirst?1:-1)
          : (av<bv?-1:av>bv?1:0)*(value?.ascending===false?-1:1);
        if(cmp!==0)return cmp;
      }
      return 0;
    });
    const totalCount=rows.length;
    if(q.limit)rows=rows.slice(0,q.limit);
    if(Number.isInteger(q.rangeStart))rows=rows.slice(q.rangeStart,q.rangeEnd+1);
    return {data:q.single?(rows[0]||null):rows,error:null,count:q.wantCount?totalCount:null};
  };
  return {state,votes,query:fetchRows};
}
const db=mockDb();

// Static public shell only; the existing mock SDK remains the sole data source.
const opticalDir=fs.readFileSync(path.join(root,"index.html"),"utf8").match(/href="\.\/(glass-[a-f0-9]{16})\/palabra\.css"/)[1];
const opticalManifest=JSON.parse(fs.readFileSync(path.join(root,opticalDir,"manifest.json"),"utf8"));
const publicAssets=new Set(["index.html","sw.js","manifest.webmanifest","pwa-icon.svg",...opticalManifest.files.map(f=>opticalDir+"/"+f.path),opticalDir+"/manifest.json"]);
const denyOptics=new Set(),deniedOptics=[];
const types={".html":"text/html;charset=utf-8",".js":"application/javascript;charset=utf-8",".css":"text/css;charset=utf-8",".json":"application/json",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".txt":"text/plain;charset=utf-8"};
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,"http://localhost");
  const site=url.pathname.startsWith("/4eso/")?sites[1]:sites[0];
  const relative=url.pathname.slice(site.route.length)||"index.html";
  if(!publicAssets.has(relative)){res.writeHead(404);res.end();return;}
  if(denyOptics.has(site.route)&&relative.startsWith(opticalDir+"/")&&/\/(?:engine|dom-snapshot)\.js$/.test(relative)){
    deniedOptics.push(url.pathname);res.writeHead(503);res.end("Optics unavailable from origin");return;
  }
  const file=path.join(root,site.route==="/4eso/"?"4eso":"",relative);
  res.writeHead(200,{"content-type":types[path.extname(file)]||"application/octet-stream","cache-control":"no-store"});
  res.end(fs.readFileSync(file));
});

test("Real-browser teacher projection and student realtime regression",async()=>{
  const listen=await new Promise(resolve=>server.listen(0,"127.0.0.1",()=>resolve(server.address())));
  let browser;
  try {
    const engine=process.env.BROWSER_ENGINE==="webkit"?webkit:chromium;
    const options=engine===webkit?{headless:true}:{headless:true,executablePath:process.env.CHROME_BIN||"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]};
    browser=await engine.launch(options);
    for(const site of sites){
      const teacherContext=await browser.newContext({viewport:{width:1024,height:768}});
      const studentContext=await browser.newContext({viewport:{width:390,height:844}});
      const teacher=await teacherContext.newPage(),student=await studentContext.newPage();
      const errors=[];
      for(const [page,role] of [[teacher,"teacher"],[student,"student"]]){
        await page.addInitScript(role=>window.__testRole=role,role);
        await page.exposeFunction("__mockQuery",q=>db.query(q));
        await page.route("https://cdn.jsdelivr.net/**",async route=>{
          if(route.request().url().includes("supabase-js"))await route.fulfill({status:200,contentType:"application/javascript",body:mockSdk});
          else await route.fulfill({status:200,contentType:"application/javascript",body:"window.QRCode=function(){};"});
        });
        await page.route("https://fonts.googleapis.com/**",route=>route.fulfill({status:200,contentType:"text/css",body:""}));
        await page.route("https://fonts.gstatic.com/**",route=>route.fulfill({status:204,body:""}));
        page.on("pageerror",error=>errors.push(role+": "+error.message));
        page.on("console",msg=>{if(["warning","error"].includes(msg.type()) && !msg.text().includes("Failed to load resource")) errors.push(role+" console: "+msg.text());});
      }
      const url="http://127.0.0.1:"+listen.port+site.route;
      await Promise.all([teacher.goto(url,{waitUntil:"domcontentloaded"}),student.goto(url,{waitUntil:"domcontentloaded"})]);
      await teacher.locator("#teacher-projection-open:visible").waitFor({timeout:15000});
      await student.locator("#cards .entry-preview").first().waitFor({timeout:15000});
      assert.equal(await student.locator("#tab-pending:visible").count(),0,"Student must not see unpublished section");
      assert.equal(await student.locator("#teacher-projection-open:visible").count(),0,"Student must not see projection");
      assert.equal(await student.locator("#cards .entry-preview").count(),2,"Only two explained fixtures visible");

      // The install-help disclosure was only 14 CSS px high on a phone.
      // Measure and use the native control in both public course shells.
      for(const width of [320,390,820]){
        await student.setViewportSize({width,height:844});
        const summary=student.locator('.site-icon-help > summary');
        await summary.scrollIntoViewIfNeeded();
        const sample=await summary.evaluate(n=>{
          const r=n.getBoundingClientRect();
          const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return {height:r.height,left:r.left,right:r.right,viewport:innerWidth,hit:hit===n||n.contains(hit)};
        });
        if(width<=800)assert.ok(sample.height>=43,site.name+' install-help touch target '+JSON.stringify(sample));
        assert.ok(sample.hit&&sample.left>=-1&&sample.right<=sample.viewport+1,site.name+' install-help outside or obstructed '+JSON.stringify(sample));
        const before=await summary.evaluate(n=>n.parentElement.open);
        await summary.click();
        assert.equal(await summary.evaluate(n=>n.parentElement.open),!before,site.name+' native help toggle');
        await summary.click();
      }
      await student.setViewportSize({width:390,height:844});
      const beforeStyle=JSON.stringify(db.state.byCourse.get(site.course)),beforeStyleVotes=JSON.stringify([...db.votes]);
      // Loopback is secure for workers; production still registers only HTTPS.
      // First activate the optical renderer from the installed public shell.
      for(const page of [teacher,student]){
        await page.waitForFunction(()=>document.documentElement.dataset.palabraStyle==="classic");
        assert.equal(await page.locator("[data-schola-optics-canvas]").count(),0);
        assert.equal(await page.evaluate(()=>performance.getEntriesByType("resource").some(e=>e.name.endsWith("/engine.js"))),false);
        await page.evaluate(async()=>{await navigator.serviceWorker.register("./sw.js",{scope:"./"});await navigator.serviceWorker.ready;});
        await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
      }
      fs.mkdirSync(path.join(root,'glass-screenshots'),{recursive:true});
      const capture=async(page,label)=>page.screenshot({path:path.join(root,'glass-screenshots',(engine===chromium?'chromium':'webkit')+'-'+site.name+'-'+label+'.png'),animations:'disabled'});
      // Audit actual painted geometry, not only destination CSS variables.
      // The first native choice is paused at 110 ms. The second must start
      // from that exact rectangle even when the palette is rebuilt.
      const auditRim=async(page,selector,first,second,expected)=>{
        const group=page.locator(selector);
        await group.scrollIntoViewIfNeeded();
        const waitAligned=()=>page.waitForFunction(selector=>{
          const g=document.querySelector(selector),r=g?.querySelector('[data-palabra-rim-ring]'),selected=g?.querySelector('button.active,button[aria-current="page"],button[aria-pressed="true"]');
          if(!r||!selected||r.getAnimations().length)return false;
          const a=r.getBoundingClientRect(),b=selected.getBoundingClientRect();
          return Math.abs(a.x-b.x)<2&&Math.abs(a.y-b.y)<2&&Math.abs(a.width-b.width)<1;
        },selector);
        // WebKit can deliver a later visual-viewport resize after the
        // new tablet dimensions, focus or automatic scroll. Arm the
        // interruption only once both real commands and the group are
        // stable in the visible viewport.
        const layout=await group.evaluate((g,expected)=>new Promise(resolve=>{
          let last='',stable=0,frames=0;
          const tick=()=>{
            const nodes=expected.map(id=>[...g.querySelectorAll('button')].find(n=>(n.id||n.dataset.accent)===id));
            const rect=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
            const boxes=nodes.every(Boolean)?[rect(g),...nodes.map(rect)]:[];
            const v=window.visualViewport;
            const key=[innerWidth,innerHeight,scrollX,scrollY,v?.width,v?.height,v?.offsetLeft,v?.offsetTop,...boxes.flat()].map(n=>Number(n||0).toFixed(2)).join('/');
            stable=key===last?stable+1:0;last=key;
            const visible=boxes.length===3&&boxes.slice(1).every(([x,y,w,h])=>x>=-1&&y>=-1&&x+w<=innerWidth+1&&y+h<=innerHeight+1);
            if(stable>=6&&visible||++frames>=180)resolve({stable,visible,boxes});
            else requestAnimationFrame(tick);
          };requestAnimationFrame(tick);
        }),expected);
        assert.ok(layout.stable>=6&&layout.visible,selector+' unstable layout '+JSON.stringify(layout));
        await waitAligned();
        await page.evaluate(selector=>{
          const group=document.querySelector(selector),box=n=>{const r=n.getBoundingClientRect(),g=group.getBoundingClientRect();return [r.x-g.x,r.y-g.y,r.width,r.height];};
          const dimensions=()=>{const r=group.getBoundingClientRect();return [r.width,r.height];};
          const seen=new WeakSet();window.__rimAudit={initial:box(group.querySelector('[data-palabra-rim-ring]')),group:dimensions(),samples:[],events:[]};
          const gesture=e=>{
            const button=e.target?.closest?.('button');
            if(!button||!group.contains(button))return;
            const ring=group.querySelector('[data-palabra-rim-ring]');
            window.__rimAudit.events.push({type:e.type,id:button.id||button.dataset.accent,button:e.button,trusted:e.isTrusted,focus:document.activeElement?.tagName,actual:ring?box(ring):null,animation:ring?.getAnimations()[0]?.playState});
          };
          for(const type of ['pointerdown','click'])window.addEventListener(type,gesture,{capture:true,passive:true});
          const observer=new MutationObserver(()=>{
            const ring=group.querySelector('[data-palabra-rim-ring]'),a=ring?.getAnimations()[0];
            if(!a||seen.has(a)||window.__rimAudit.samples.length>=2)return;
            const selected=group.querySelector('button.active,button[aria-current="page"],button[aria-pressed="true"]');
            seen.add(a);a.pause();a.currentTime=window.__rimAudit.samples.length===0?110:0;
            window.__rimAudit.samples.push({actual:box(ring),target:box(selected),group:dimensions(),id:selected.id||selected.dataset.accent,duration:a.effect.getTiming().duration,inert:ring.parentNode.inert,pointer:getComputedStyle(ring).pointerEvents});
          });
          observer.observe(group,{childList:true,attributes:true,attributeFilter:['style']});
          window.__stopRimAudit=()=>{observer.disconnect();for(const type of ['pointerdown','click'])window.removeEventListener(type,gesture,true);};
        },selector);
        const waitSample=async count=>{
          try{await page.waitForFunction(count=>window.__rimAudit.samples.length===count,count,{timeout:10000});}
          catch(error){
            const state=await group.evaluate(g=>{
              const ring=g.querySelector('[data-palabra-rim-ring]'),selected=g.querySelector('button.active,button[aria-current="page"],button[aria-pressed="true"]');
              const box=n=>{if(!n)return null;const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
              return {style:document.documentElement.dataset.palabraStyle,theme:document.documentElement.dataset.theme,accent:document.documentElement.dataset.studentAccent,focus:document.activeElement?.tagName,hidden:document.hidden,motion:matchMedia('(prefers-reduced-motion: reduce)').matches,dialog:!!document.querySelector('dialog[open]'),group:box(g),ring:box(ring),target:box(selected),id:selected?.id||selected?.dataset.accent,animation:ring?.getAnimations().map(a=>({state:a.playState,time:a.currentTime})),audit:window.__rimAudit};
            });
            throw Error(selector+' native selection '+count+' did not animate: '+JSON.stringify(state),{cause:error});
          }
        };
        try{
          await first.click();await waitSample(1);
          await second.click();await waitSample(2);
          const audit=await page.evaluate(()=>window.__rimAudit),[a,b]=audit.samples,diff=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
          assert.deepEqual([a.id,b.id],expected);
          assert.equal(a.duration,440);assert.equal(b.duration,440);
          assert.ok(diff(a.group,audit.group)<=1&&diff(b.group,audit.group)<=1,'Selection changed the layout: '+JSON.stringify(audit));
          assert.ok(a.inert&&b.inert&&a.pointer==='none'&&b.pointer==='none');
          assert.ok(diff(a.actual,audit.initial)>1&&diff(a.actual,a.target)>1,JSON.stringify(audit));
          assert.ok(diff(a.actual,b.actual)<1.5,'Selection rim jumped: '+JSON.stringify(audit));
        }finally{
          await page.evaluate(selector=>{
            window.__stopRimAudit();delete window.__rimAudit;delete window.__stopRimAudit;
            document.querySelector(selector+' [data-palabra-rim-ring]')?.getAnimations()[0]?.play();
          },selector);
        }
        await waitAligned();
        assert.equal(await group.locator(':scope > [data-palabra-rim-clip]').count(),1);
      };
      const deniedBefore=deniedOptics.length;denyOptics.add(site.route);
      for(const page of [teacher,student]){
        await page.bringToFront();
        await page.locator("#student-accent-settings > summary").click();
        const picker=page.locator("#palabra-glass-style");assert.equal(await picker.inputValue(),"classic");
        await picker.selectOption("glass");
        await page.locator("header nav").scrollIntoViewIfNeeded();
        await page.waitForFunction(()=>["webgl","fallback"].includes(document.documentElement.dataset.palabraOptics),{},{timeout:20000});
        const optical=await page.locator("html").getAttribute("data-palabra-optics")==="webgl";
        if(engine===chromium)assert.equal(optical,true);
        if(optical){
          await page.waitForFunction(()=>document.querySelector("header nav").dataset.scholaOpticsReady==="tabs");
          assert.ok(await page.locator("header nav > canvas").evaluate(canvas=>canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>12)));
          const guards=await page.locator("header nav > canvas").evaluate(canvas=>{
            const root=document.documentElement,theme=root.getAttribute('data-theme'),accent=root.getAttribute('data-student-accent');
            const restore=(key,value)=>value===null?root.removeAttribute(key):root.setAttribute(key,value);
            try{
              root.dataset.theme=canvas.parentElement.dataset.palabraOpticalTheme==='dark'?'light':'dark';
              const oldTheme=getComputedStyle(canvas).visibility==='hidden';restore('data-theme',theme);
              root.dataset.studentAccent=canvas.parentElement.dataset.palabraOpticalAccent==='navy'?'purple':'navy';
              return {oldTheme,oldAccent:getComputedStyle(canvas).visibility==='hidden'};
            }finally{restore('data-theme',theme);restore('data-student-accent',accent);}
          });assert.deepEqual(guards,{oldTheme:true,oldAccent:true});
        }
        await page.waitForFunction(()=>document.querySelector("header nav > [data-palabra-rim-clip]"));
        assert.equal(await page.locator('header nav button.active').count(),1);
        assert.equal(await page.locator("header nav > [data-palabra-rim-clip]").evaluate(n=>n.inert&&n.getAttribute('aria-hidden')==='true'&&getComputedStyle(n).contain.includes('paint')&&getComputedStyle(n).pointerEvents==='none'),true);
        assert.equal(await page.locator("#theme-select").evaluate(n=>getComputedStyle(n).appearance),"none");
        if(page===student){
  // Test actual mounted descriptor without invoking any document command.
  const nativePressAudit=await page.evaluate(async path=>{
   const {mountGlassSurface}=await import(path),api=await import(path.replace('surface.js','engine.js'));
   const button=document.createElement('button');button.type='button';button.textContent='Óptica';
   Object.assign(button.style,{position:'fixed',left:'60px',top:'60px',width:'44px',height:'44px',zIndex:'9999'});
   document.body.append(button);let view,wakes=0,clicks=0;
   button.addEventListener('click',()=>clicks++);
   const engine={resolveColor:()=>[245,245,245,1],add:v=>{view=v;},remove(){},wake(){wakes++;},light(){}};
   const session=mountGlassSurface(button,'button',engine,api,{drawDom(){},drawAround(){}},{captureRoot:button,theme:()=> 'light',touchFeedback:true});
   if(!session)throw Error('native press surface not mounted');
   const event=(target,type,id,extra={})=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'mouse',pointerId:id,isPrimary:true,button:0,buttons:1,...extra}));
   const settle=()=>{for(let i=0;i<120;i++)view.step(1/60,false);};
   try{
    view.visible=true;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const initial=view.lens(true),rect=button.getBoundingClientRect(),before=wakes;
    for(let i=0;i<30;i++)event(window,'pointerup',i,{buttons:0});
    event(button,'pointerdown',1,{button:2});event(button,'pointerdown',2,{isPrimary:false});
    const idle=wakes===before;
    event(button,'pointerdown',1,{pointerType:'touch'});settle();const pressed=view.lens(true),started=wakes;
    event(window,'pointercancel',9);event(button,'pointerdown',1,{pointerType:'touch'});
    const unrelated=wakes===started;settle();const retained=view.lens(true);
    event(window,'pointercancel',1,{pointerType:'touch',buttons:0});settle();const rest=view.lens(true);
    const ended=wakes;event(window,'pointerup',1,{buttons:0});const repeat=wakes===ended;
    const cx=rect.left+22,cy=rect.top+22;
    const startTouch=id=>event(button,'pointerdown',id,{pointerType:'touch',clientX:cx,clientY:cy});
    const endTouch=id=>event(button,'pointerup',id,{pointerType:'touch',clientX:cx,clientY:cy,buttons:0});
    const sizeAfter=()=>{for(let i=0;i<5;i++)view.step(1/60,false);return view.lens(true);};
    startTouch(3);endTouch(3);const echoed=sizeAfter();
    const pulse=echoed.hx>rest.hx+.1&&Math.abs(echoed.cx-rest.cx)<.01;settle();
    const pulseSettled=Math.abs(view.lens(true).hx-rest.hx)<.01;
    startTouch(4);event(window,'pointercancel',4,{pointerType:'touch',clientX:cx,clientY:cy,buttons:0});
    const cancelled=Math.abs(sizeAfter().hx-rest.hx)<.01;settle();
    startTouch(5);event(button,'pointermove',5,{pointerType:'touch',clientX:cx+15,clientY:cy});endTouch(5);
    const dragged=Math.abs(sizeAfter().hx-rest.hx)<.01;settle();
    startTouch(6);window.dispatchEvent(new Event('scroll'));endTouch(6);
    const scrolled=Math.abs(sizeAfter().hx-rest.hx)<.01;settle();
    startTouch(7);endTouch(7);view.step(1/60,true);
    const still=Math.abs(view.lens(true).hx-rest.hx)<.01;settle();
    startTouch(8);button.disabled=true;endTouch(8);
    const disabled=Math.abs(sizeAfter().hx-rest.hx)<.01;button.disabled=false;settle();
    startTouch(9);event(window,'pointerup',9,{pointerType:'touch',clientX:cx,clientY:cy,buttons:0});
    const outside=Math.abs(sizeAfter().hx-rest.hx)<.01;settle();
    const noSyntheticClick=clicks===0;
    button.click();const after=button.getBoundingClientRect();
    return {idle,unrelated,repeat,pulse,pulseSettled,cancelled,dragged,scrolled,still,disabled,outside,noSyntheticClick,pressed:pressed.hx>initial.hx+.3,held:Math.abs(pressed.hx-retained.hx)<.01,settled:Math.abs(rest.hx-initial.hx)<.01,fixed:rect.x===after.x&&rect.y===after.y&&rect.width===after.width&&rect.height===after.height,native:clicks===1&&button.textContent==='Óptica'};
   }finally{session.dispose();button.remove();}
  },new URL(opticalDir+'/surface.js',url).href);
  assert.deepEqual(nativePressAudit,{idle:true,unrelated:true,repeat:true,pulse:true,pulseSettled:true,cancelled:true,dragged:true,scrolled:true,still:true,disabled:true,outside:true,noSyntheticClick:true,pressed:true,held:true,settled:true,fixed:true,native:true});
          // A real native theme change sweeps only the fixed title underline.
          const themePicker=page.locator('#theme-select'),originalThemeChoice=await themePicker.inputValue();
          const initialTheme=await page.locator('html').getAttribute('data-theme');
          await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
          await page.waitForFunction(()=>{const r=document.querySelector('header .masthead h1').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight});
          await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          await page.evaluate(()=>{
            const title=document.querySelector('header .masthead h1');
            window.__sweepAudit=null;
            const observer=new MutationObserver(()=>{
              if(!title.hasAttribute('data-palabra-local-sweep'))return;
              const s=getComputedStyle(title,'::after');window.__sweepAudit={name:s.animationName,duration:s.animationDuration,pointer:s.pointerEvents,width:s.width,transform:getComputedStyle(title).transform};
            });observer.observe(title,{attributes:true,attributeFilter:['data-palabra-local-sweep']});
            window.__stopSweepAudit=()=>observer.disconnect();
          });
          await themePicker.selectOption(initialTheme==='dark'?'light':'dark');
          await page.waitForFunction(()=>window.__sweepAudit!==null);
          assert.deepEqual(await page.evaluate(()=>window.__sweepAudit),{name:'palabra-local-sweep',duration:'0.72s',pointer:'none',width:'64px',transform:'none'});
          await page.waitForFunction(()=>!document.querySelector('[data-palabra-local-sweep]'));
          await page.evaluate(()=>{window.__stopSweepAudit();delete window.__stopSweepAudit;delete window.__sweepAudit;});
          await themePicker.selectOption(originalThemeChoice);await themePicker.blur();
          await page.waitForFunction(theme=>document.documentElement.getAttribute('data-theme')===theme,initialTheme);
          await page.waitForFunction(()=>!document.querySelector('[data-palabra-local-sweep]'));
          const initialAccent=await page.locator('html').getAttribute('data-student-accent');
          const previousViewport=page.viewportSize();
          await page.setViewportSize({width:1024,height:1194});
          await page.locator('#student-accent-options').scrollIntoViewIfNeeded();
          await auditRim(page,'#student-accent-options',page.locator('.accent-chip[data-accent="navy"]'),page.locator('.accent-chip[data-accent="original"]'),['navy','original']);
          await page.waitForFunction(value=>document.documentElement.getAttribute('data-student-accent')===value,initialAccent);
          await page.setViewportSize(previousViewport);
          await page.locator('.accent-chip[data-accent="navy"]').click();
          await page.waitForFunction(()=>document.documentElement.dataset.studentAccent==='navy');
          await page.waitForFunction(()=>document.querySelector('#student-accent-options > [data-palabra-rim-clip]')&&[...document.querySelectorAll('[data-palabra-optical-accent]')].every(n=>n.dataset.palabraOpticalAccent==='navy'));
          await capture(page,'accent-navy');
          await page.locator('.accent-chip[data-accent="original"]').click();
          await page.waitForFunction(value=>document.documentElement.getAttribute('data-student-accent')===value,initialAccent);
          await page.waitForFunction(()=>document.querySelector('#student-accent-options > [data-palabra-rim-clip]'));
          assert.equal(await page.locator('#student-accent-options > [data-palabra-rim-clip]').count(),1,'Native palette rebuild must retain exactly one inert contour');
          // Arm the observer before showing the native status. A 440 ms
          // animation can finish while WebKit waits for scroll stability.
          // Preserve the actual motion/duration assertions even if the
          // transient data attribute has already been removed.
          const status=page.locator('#site-update-status');
          await page.waitForFunction(()=>!document.querySelector('[data-palabra-motion]'));
          await page.evaluate(()=>{
            const n=document.querySelector('#site-update-status'),audit={started:false,duration:null};
            window.__toastAudit=audit;
            const observer=new MutationObserver(()=>{
              if(n.dataset.palabraMotion==='notice'){
                audit.started=true;
                const animation=n.getAnimations().find(a=>a.effect?.target===n);
                if(animation)audit.duration=animation.effect.getTiming().duration;
              }
            });
            observer.observe(n,{attributes:true,attributeFilter:['data-palabra-motion']});
            window.__stopToastAudit=()=>observer.disconnect();
            n.textContent='Comprobación de prueba';n.hidden=false;
          });
          try{
            await status.scrollIntoViewIfNeeded();
            try{await page.waitForFunction(()=>window.__toastAudit.started);}
            catch(error){
              const diagnostic=await status.evaluate(n=>{
                const r=n.getBoundingClientRect();
                return {audit:window.__toastAudit,hidden:n.hidden,documentHidden:document.hidden,motion:matchMedia('(prefers-reduced-motion: reduce)').matches,style:document.documentElement.dataset.palabraStyle,rect:[r.left,r.top,r.right,r.bottom],viewport:[innerWidth,innerHeight],animations:document.querySelectorAll('[data-palabra-motion]').length,focusInside:n.contains(document.activeElement)};
              });
              throw Error('Native toast did not start: '+JSON.stringify(diagnostic),{cause:error});
            }
            assert.deepEqual(await page.evaluate(()=>window.__toastAudit),{started:true,duration:440});
            assert.equal(await status.textContent(),'Comprobación de prueba');
            assert.equal(await status.getAttribute('role'),'status');
          }finally{
            await page.evaluate(()=>{window.__stopToastAudit();delete window.__toastAudit;delete window.__stopToastAudit;const n=document.querySelector('#site-update-status');n.hidden=true;n.textContent='';});
          }
          await page.waitForFunction(()=>!document.querySelector('#site-update-status').hasAttribute('data-palabra-motion'));
        }
        await page.locator("#student-accent-settings > summary").click();
        assert.equal(await page.locator("main [data-schola-optics-canvas],dialog [data-schola-optics-canvas]").count(),0);
      }
      assert.equal(deniedOptics.length,deniedBefore,"Optical modules must come from the correct installed shell");
      denyOptics.delete(site.route);
      assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeStyle);
      assert.equal(JSON.stringify([...db.votes]),beforeStyleVotes);
      assert.equal(await student.locator("#tab-pending:visible").count(),0);
      assert.equal(await student.locator("#teacher-projection-open:visible").count(),0);
      // Isolated browser without WebGL: preserve the original installed
      // shell and native data tests in the teacher and student contexts.
      const fallback=await browser.newContext({viewport:{width:834,height:1194},hasTouch:true,deviceScaleFactor:1});
      try{
        const plain=await fallback.newPage(),fallbackErrors=[];
        plain.on('pageerror',err=>fallbackErrors.push(err.message));
        await plain.addInitScript(()=>{
          window.__testRole='student';
          const native=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(type,...args){return /^(webgl|experimental-webgl)/.test(type)?null:native.call(this,type,...args);};
          localStorage.setItem('palabra-glass-style-bach-v1','glass');
          localStorage.setItem('palabra-glass-style-4eso-v1','glass');
        });
        await plain.exposeFunction("__mockQuery",q=>db.query(q));
        await plain.route("https://cdn.jsdelivr.net/**",route=>route.fulfill({status:200,contentType:"application/javascript",body:route.request().url().includes("supabase-js")?mockSdk:"window.QRCode=function(){};"}));
        await plain.route("https://fonts.googleapis.com/**",route=>route.fulfill({status:200,contentType:"text/css",body:""}));
        await plain.route("https://fonts.gstatic.com/**",route=>route.fulfill({status:204,body:""}));
        await plain.goto(url,{waitUntil:"domcontentloaded"});await plain.bringToFront();
        await plain.waitForFunction(()=>document.documentElement.dataset.palabraOptics==='fallback');
        await plain.locator('#cards .entry-preview').first().waitFor();
        const ranking=plain.locator('#tab-ranking'),dictionary=plain.locator('#tab-dictionary');
        await ranking.scrollIntoViewIfNeeded();await ranking.blur();await plain.mouse.move(1,1);
        // Wait for painted selection geometry, not only a synchronous
        // change to aria-current or absence of a pending marker.
        const waitAligned=()=>plain.waitForFunction(()=>{
          const group=document.querySelector('header nav'),ring=group?.querySelector('[data-palabra-rim-ring]'),selected=group?.querySelector('button.active');
          if(!ring||!selected||ring.getAnimations().length||group.hasAttribute('data-palabra-rim-moving'))return false;
          const a=selected.getBoundingClientRect(),b=ring.getBoundingClientRect();
          return Math.abs(a.x-b.x)<1.5&&Math.abs(a.y-b.y)<1.5&&Math.abs(a.width-b.width)<1&&Math.abs(a.height-b.height)<1;
        });
        await waitAligned();
        await plain.waitForFunction(()=>!document.querySelector('[data-palabra-card-arrival-clip],[data-palabra-motion],[data-palabra-command-glint]'));
        const stable=await ranking.evaluate(n=>new Promise(resolve=>{
          let last='',count=0,frames=0;
          const tick=()=>{const r=n.getBoundingClientRect(),v=visualViewport,key=[r.left,r.top,r.width,r.height,scrollX,scrollY,v?.offsetLeft,v?.offsetTop,v?.width,v?.height].map(x=>Number(x||0).toFixed(2)).join('/');
            count=last===key?count+1:0;last=key;
            if(count>=6||++frames>=180)resolve({stable:count>=6,w:r.width,h:r.height,visible:r.left<innerWidth&&r.right>0&&r.top<innerHeight&&r.bottom>0});else requestAnimationFrame(tick);
          };requestAnimationFrame(tick);
        }));
        assert.ok(stable.stable&&stable.visible&&stable.w>12&&stable.h>12,JSON.stringify(stable));
        const inspect=()=>ranking.evaluate(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(n);const q=range.getBoundingClientRect();return {geometry:[r.x,r.y,r.width,r.height],label:[q.x-r.x,q.y-r.y,q.width,q.height],fill:s.backgroundColor,image:s.backgroundImage,ink:s.color,selected:n.getAttribute('aria-current'),active:n.classList.contains('active'),text:n.textContent,shadow:s.boxShadow,ready:!!n.closest('[data-schola-optics-ready]')};});
        const pointer=(type,side,pointerType='mouse')=>ranking.evaluate((n,{type,side,pointerType})=>{
          const r=n.getBoundingClientRect(),ratio=side==='left'?.1:.9;
          n.dispatchEvent(new PointerEvent(type,{bubbles:true,isPrimary:true,pointerType,pointerId:73,button:0,clientX:r.left+r.width*ratio,clientY:r.top+r.height*ratio}));
        },{type,side,pointerType});
        const waitLight=async sign=>{
          try{await plain.waitForFunction(sign=>{
            const n=document.querySelector('#tab-ranking');if(!n?.hasAttribute('data-palabra-command-glint'))return false;
            const x=parseFloat(n.style.getPropertyValue('--pd-command-light-x')),y=parseFloat(n.style.getPropertyValue('--pd-command-light-y'));
            const m=getComputedStyle(n).boxShadow.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px/);
            return x*sign>3&&y*sign>2&&m&&Math.abs(Number(m[1])-x)<.35&&Math.abs(Number(m[2])-y)<.35;
          },sign,{timeout:10000});}
          catch(error){
            const state=await ranking.evaluate(n=>({style:document.documentElement.dataset.palabraStyle,optics:document.documentElement.dataset.palabraOptics,visible:!document.hidden,focus:document.activeElement?.tagName,dialog:!!document.querySelector('dialog[open]'),moving:!!n.closest('[data-palabra-rim-moving]'),popup:!!document.querySelector('[data-palabra-popup-clip]'),glint:n.hasAttribute('data-palabra-command-glint'),offset:[n.style.getPropertyValue('--pd-command-light-x'),n.style.getPropertyValue('--pd-command-light-y')]}));
            throw Error(site.name+' public command reflection '+sign+': '+JSON.stringify({button:await inspect(),state}),{cause:error});
          }
        };
        const initial=await inspect();assert.equal(initial.ready,false);assert.equal(initial.active,false);
        await pointer('pointermove','left');await waitLight(1);const left=await inspect();
        await pointer('pointermove','right');await waitLight(-1);const right=await inspect();
        assert.notEqual(left.shadow,initial.shadow);assert.notEqual(left.shadow,right.shadow);
        for(const sample of [left,right]){
          for(const key of ['geometry','label'])assert.ok(sample[key].every((v,i)=>Math.abs(v-initial[key][i])<.75),JSON.stringify({initial,sample}));
          for(const key of ['fill','image','ink','selected','active','text','ready'])assert.equal(sample[key],initial[key]);
        }
        await capture(plain,'public-command-fallback');
        await ranking.focus();await plain.waitForFunction(()=>!document.querySelector('[data-palabra-command-glint]'));await ranking.blur();
        await pointer('pointerdown','left','touch');await plain.waitForFunction(()=>document.querySelector('#tab-ranking').hasAttribute('data-palabra-command-glint'));
        await pointer('pointercancel','left','touch');await plain.waitForFunction(()=>!document.querySelector('[data-palabra-command-glint]'));
        await pointer('pointermove','right','touch');await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await ranking.getAttribute('data-palabra-command-glint'),null);
        // A short touch between rendering frames illuminates only the
        // inert border; the native selection and backend stay untouched.
        const touchAudit=await ranking.evaluate(n=>{
          const r=n.getBoundingClientRect(),box=()=>{const q=n.getBoundingClientRect(),s=getComputedStyle(n);return {geometry:[q.x,q.y,q.width,q.height],fill:s.backgroundColor,image:s.backgroundImage,ink:s.color,label:n.textContent,selected:n.getAttribute('aria-current'),transform:s.transform,opacity:s.opacity};};
          const before=box(),event=(type,id,x=r.left+r.width/2,y=r.top+r.height/2,primary=true,target=n)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,isPrimary:primary,button:0,clientX:x,clientY:y}));
          let clicks=0;const listener=()=>clicks++;n.addEventListener('click',listener);
          try{
            event('pointerdown',81);event('pointerup',81);
            const clip=n.querySelector(':scope>[data-palabra-touch-clip]'),ring=clip?.firstElementChild,a=ring?.getAnimations()[0];
            if(!a)return {missing:true,before,style:document.documentElement.dataset.palabraStyle,optics:document.documentElement.dataset.palabraOptics,focus:document.activeElement?.tagName,moving:!!n.closest('[data-palabra-rim-moving]')};
            a.pause();a.currentTime=55;
            return {before,after:box(),duration:a.effect.getTiming().duration,opacity:Number(getComputedStyle(ring).opacity),transform:getComputedStyle(ring).transform,inert:clip.inert,aria:clip.getAttribute('aria-hidden'),pointer:getComputedStyle(clip).pointerEvents,contained:getComputedStyle(clip).contain.includes('paint'),clicks,count:document.querySelectorAll('[data-palabra-touch-clip]').length};
          }finally{n.removeEventListener('click',listener);}
        });
        assert.ok(!touchAudit.missing,JSON.stringify(touchAudit));assert.deepEqual(touchAudit.after,touchAudit.before);
        assert.equal(touchAudit.duration,160);assert.ok(touchAudit.opacity>.2&&touchAudit.transform!=='none');
        assert.equal(touchAudit.inert,true);assert.equal(touchAudit.aria,'true');assert.equal(touchAudit.pointer,'none');assert.equal(touchAudit.contained,true);assert.equal(touchAudit.clicks,0);assert.equal(touchAudit.count,1);
        await plain.screenshot({path:path.join(root,'glass-screenshots',(engine===chromium?'chromium':'webkit')+'-'+site.name+'-public-touch-echo.png'),animations:'allow'});
        await ranking.evaluate(n=>n.querySelector('[data-palabra-touch-ring]')?.getAnimations()[0]?.play());
        await plain.waitForFunction(()=>!document.querySelector('[data-palabra-touch-clip],[data-palabra-touch-static]'));
        const rejected=await ranking.evaluate(n=>{
          const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,counts=[];
          const event=(type,id,dx=0,primary=true,target=n)=>target.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:id,isPrimary:primary,button:0,clientX:x+dx,clientY:y}));
          const check=()=>counts.push(document.querySelectorAll('[data-palabra-touch-clip]').length);
          event('pointerdown',82);event('pointermove',82,15);event('pointermove',82);event('pointerup',82);check();
          event('pointerdown',83);event('pointercancel',83);event('pointerup',83);check();
          event('pointerdown',84);event('pointerdown',85,0,false);event('pointerup',84);check();
          event('pointerdown',86);event('pointerup',86,r.width,true,document.body);check();
          event('pointerdown',87);window.dispatchEvent(new Event('scroll'));event('pointerup',87);check();
          return counts;
        });
        assert.deepEqual(rejected,[0,0,0,0,0]);
        await plain.emulateMedia({reducedMotion:'reduce'});
        await plain.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.querySelector('[data-palabra-touch-clip]'));
        const reduced=await ranking.evaluate(n=>{
          const r=n.getBoundingClientRect();
          for(const type of ['pointerdown','pointerup'])n.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:88,isPrimary:true,button:0,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
          return {motion:matchMedia('(prefers-reduced-motion: reduce)').matches,count:document.querySelectorAll('[data-palabra-touch-clip]').length};
        });
        assert.deepEqual(reduced,{motion:true,count:0});
        await plain.emulateMedia({reducedMotion:'no-preference'});
        await plain.waitForFunction(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.palabraOptics==='fallback');
        await waitAligned();
        await plain.evaluate(()=>{
          const nav=document.querySelector('header nav');window.__movingPublic=false;
          const observer=new MutationObserver(()=>{
            if(!nav.hasAttribute('data-palabra-rim-moving'))return;
            const a=nav.querySelector('[data-palabra-rim-ring]')?.getAnimations()[0];if(!a)return;
            a.pause();a.currentTime=110;window.__movingPublic=true;
          });observer.observe(nav,{attributes:true,attributeFilter:['data-palabra-rim-moving']});window.__stopMovingPublic=()=>observer.disconnect();
        });
        await ranking.click();await plain.waitForFunction(()=>document.querySelector('#tab-ranking').getAttribute('aria-current')==='page'&&window.__movingPublic);
        await pointer('pointermove','left');await plain.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await ranking.getAttribute('data-palabra-command-glint'),null);
        const movingEcho=await ranking.evaluate(n=>{
          const r=n.getBoundingClientRect();
          for(const type of ['pointerdown','pointerup'])n.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch',pointerId:89,isPrimary:true,button:0,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
          return document.querySelectorAll('[data-palabra-touch-clip]').length;
        });
        assert.equal(movingEcho,0);
        await plain.evaluate(()=>{window.__stopMovingPublic();delete window.__stopMovingPublic;delete window.__movingPublic;document.querySelector('header nav [data-palabra-rim-ring]').getAnimations()[0]?.play();});
        await waitAligned();
        await dictionary.click();await plain.waitForFunction(()=>document.querySelector('#tab-dictionary').getAttribute('aria-current')==='page');await waitAligned();
        assert.equal(await plain.locator('#cards .entry-preview').count(),2);
        assert.equal(await plain.locator('[data-schola-optics-canvas]').count(),0);
        assert.equal(await plain.locator('#tab-pending:visible,#teacher-projection-open:visible').count(),0);
        assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeStyle);
        assert.equal(JSON.stringify([...db.votes]),beforeStyleVotes);
        assert.deepEqual(fallbackErrors,[]);
      }finally{await fallback.close();}
      await student.bringToFront();
      await student.setViewportSize({width:834,height:1194});
      await auditRim(student,'header nav',student.locator('#tab-ranking'),student.locator('#tab-dictionary'),['tab-ranking','tab-dictionary']);
      await student.waitForFunction(()=>!document.querySelector('[data-palabra-card-arrival-clip],[data-palabra-motion]'));
      // Measure a settled native dictionary, then leave it before arming
      // the arrival observer. The initial visit is not a return visit.
      await student.locator('header nav').scrollIntoViewIfNeeded();
      await student.evaluate(()=>new Promise(resolve=>{
        let previous='',stable=0,frames=0;
        const tick=()=>{const v=visualViewport,key=[innerWidth,innerHeight,scrollX,scrollY,v?.width,v?.height,v?.offsetLeft,v?.offsetTop,...[...document.querySelectorAll('#cards button.entry-preview[data-open-entry]')].flatMap(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height];})].map(x=>Number(x||0).toFixed(2)).join('/');
          stable=key===previous?stable+1:0;previous=key;if(stable>=6||++frames>=180)resolve();else requestAnimationFrame(tick);
        };requestAnimationFrame(tick);
      }));
      await student.evaluate(()=>{
        const cards=document.querySelector('#cards'),seen=new WeakSet();
        const geometry=n=>{const r=n.getBoundingClientRect(),t=n.querySelector('.preview-term').getBoundingClientRect(),s=getComputedStyle(n);return {w:r.width,h:r.height,title:[t.x-r.x,t.y-r.y,t.width,t.height],ink:s.color,fill:s.backgroundColor,transform:s.transform,scale:s.scale,opacity:s.opacity};};
        const audit={baseline:[...cards.querySelectorAll('button.entry-preview[data-open-entry]')].map(geometry),samples:[]};
        window.__cardArrivalAudit=audit;
        const observer=new MutationObserver(()=>{
          if(!audit.armed||document.querySelector('#tab-dictionary')?.getAttribute('aria-current')!=='page')return;
          for(const host of cards.querySelectorAll('button.entry-preview[data-open-entry]')){
            const clip=host.querySelector(':scope>[data-palabra-card-arrival-clip]'),ring=clip?.firstElementChild,a=ring?.getAnimations()[0];
            if(!a||seen.has(a))continue;
            seen.add(a);const timing=a.effect.getTiming();a.pause();a.currentTime=timing.delay+180;
            audit.samples.push({index:[...cards.querySelectorAll('button.entry-preview[data-open-entry]')].indexOf(host),geometry:geometry(host),duration:timing.duration,delay:timing.delay,inert:clip.inert,aria:clip.getAttribute('aria-hidden'),pointer:getComputedStyle(clip).pointerEvents,contained:getComputedStyle(clip).contain.includes('paint'),ringOpacity:Number(getComputedStyle(ring).opacity),ringTransform:getComputedStyle(ring).transform,hostAnimations:host.getAnimations().filter(x=>x.effect?.getKeyframes().some(k=>['transform','translate','scale','opacity'].some(p=>p in k))).length,canvas:!!host.querySelector('[data-schola-optics-canvas]')});
          }
        });observer.observe(cards,{childList:true,subtree:true});window.__stopCardArrivalAudit=()=>observer.disconnect();
      });
      await student.locator('#tab-ranking').click();
      await student.waitForFunction(()=>document.querySelector('#tab-ranking')?.getAttribute('aria-current')==='page'&&document.querySelector('#dictionary').classList.contains('hidden')&&!document.querySelector('[data-palabra-card-arrival-clip]'));
      // A render must have observed the genuine departure, including in
      // WebKit where the native visibility changes before the next RAF.
      await student.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await student.evaluate(()=>{window.__cardArrivalAudit.armed=true;});
      await student.locator('#tab-dictionary').click();
      assert.equal(await student.locator("#cards .entry-preview").count(),2);
      {
        try{
          await student.waitForFunction(()=>window.__cardArrivalAudit.samples.length>=1);
          const audit=await student.evaluate(()=>window.__cardArrivalAudit);
          assert.ok(audit.samples.length<=2,JSON.stringify(audit.samples));
          assert.deepEqual(audit.samples.map(x=>x.delay).sort((a,b)=>a-b),audit.samples.map((_,i)=>55*i));
          for(const sample of audit.samples){
            assert.equal(sample.duration,520);assert.equal(sample.inert,true);assert.equal(sample.aria,'true');assert.equal(sample.pointer,'none');assert.equal(sample.contained,true);assert.ok(sample.ringOpacity>.1&&sample.ringTransform!=='none');assert.equal(sample.hostAnimations,0);assert.equal(sample.canvas,false);
            const before=audit.baseline[sample.index],after=sample.geometry;
            for(const key of ['w','h'])assert.ok(Math.abs(before[key]-after[key])<.75,JSON.stringify({before,after}));
            assert.ok(after.title.every((v,i)=>Math.abs(v-before.title[i])<.75),JSON.stringify({before,after}));
            for(const key of ['ink','fill','transform','scale','opacity'])assert.equal(after[key],before[key]);
          }
          await student.screenshot({path:path.join(root,'glass-screenshots',(engine===chromium?'chromium':'webkit')+'-'+site.name+'-catalogue-arrival.png'),animations:'allow'});
          await student.evaluate(()=>{for(const ring of document.querySelectorAll('[data-palabra-card-arrival-ring]'))ring.getAnimations()[0]?.play();});
          await student.waitForFunction(()=>!document.querySelector('[data-palabra-card-arrival-clip],[data-palabra-card-arrival-static]'));
          // Reselecting the same native section is not a new visit.
          await student.locator('#tab-dictionary').click();
          await student.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          assert.equal(await student.evaluate(()=>window.__cardArrivalAudit.samples.length),audit.samples.length,'A single catalogue visit must not replay its arrival');
        }finally{
          await student.evaluate(()=>{
            window.__stopCardArrivalAudit();delete window.__stopCardArrivalAudit;delete window.__cardArrivalAudit;
            for(const ring of document.querySelectorAll('[data-palabra-card-arrival-ring]'))ring.getAnimations()[0]?.play();
          });
        }
        await student.waitForFunction(()=>!document.querySelector('[data-palabra-card-arrival-clip],[data-palabra-card-arrival-static]'));
        assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeStyle);
        assert.equal(JSON.stringify([...db.votes]),beforeStyleVotes);
      }
      await student.setViewportSize({width:320,height:760});
      await student.locator("#tab-ranking").click();
      assert.equal(await student.locator("#tab-ranking").getAttribute("aria-current"),"page");
      await student.locator("#tab-dictionary").click();
      assert.equal(await student.locator("#cards .entry-preview").count(),2);
      assert.match(await student.locator("#cards .entry-preview").first().evaluate(n=>getComputedStyle(n).boxShadow),/inset/);
      assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
      const tabs=await student.locator('header nav > button:visible').evaluateAll(nodes=>nodes.map(node=>{
        const box=node.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(node);
        return {top:box.top,height:box.height,fit:[...range.getClientRects()].filter(r=>r.width>0&&r.height>0).every(r=>r.left>=box.left-1&&r.right<=box.right+1&&r.top>=box.top-1&&r.bottom<=box.bottom+1)};
      }));
      assert.ok(tabs.length>=2&&tabs.length<=3&&tabs.every(t=>t.height>=44&&t.fit),JSON.stringify(tabs));
      assert.ok(new Set(tabs.map(t=>Math.round(t.top))).size<=2,'The visible student tabs must fit in at most two rows at 320px');
      await capture(student,'catalogue-mobile');
      await student.setViewportSize({width:390,height:844});
      // Actual dictionary search: preserve the keyboard, native clear,
      // geometry and filter results while GPU is suspended during input.
      const search=student.locator("#search");await student.bringToFront();await search.scrollIntoViewIfNeeded();await search.focus();
      await student.waitForFunction(()=>document.activeElement?.id==='search'&&document.documentElement.dataset.palabraOptics==='suspended'&&!document.querySelector('[data-schola-optics-canvas]'));
      // Mobile WebKit may scroll the visual viewport after focus. Measure
      // the actual client rect at dispatch, not a Playwright box captured
      // before a later viewport update. Keep scroll cancellation enabled.
      const stableField=await search.evaluate(n=>new Promise(resolve=>{
        let previous='',stable=0,frames=0;
        const tick=()=>{const r=n.getBoundingClientRect(),v=window.visualViewport;
          const state=[r.left,r.top,r.width,r.height,scrollX,scrollY,v?.offsetLeft,v?.offsetTop,v?.width,v?.height].map(x=>Number(x||0).toFixed(2)).join('/');
          stable=state===previous?stable+1:0;previous=state;
          if(stable>=6||++frames>=120)resolve({stable:stable>=6,w:r.width,h:r.height,visible:r.left<innerWidth&&r.right>0&&r.top<innerHeight&&r.bottom>0});
          else requestAnimationFrame(tick);
        };requestAnimationFrame(tick);
      }));
      assert.ok(stableField.stable&&stableField.visible&&stableField.w>12&&stableField.h>8,JSON.stringify(stableField));
      const snapshotField=()=>search.evaluate(n=>({w:n.offsetWidth,h:n.offsetHeight,arrow:getComputedStyle(n).backgroundImage,shadow:getComputedStyle(n).boxShadow,value:n.value,focused:n===document.activeElement}));
      const beforeField=await snapshotField();
      assert.ok(await search.evaluate(n=>!getComputedStyle(n).transitionProperty.split(',').map(s=>s.trim()).some(s=>s==='all'||s==='box-shadow')));
      const pointer=async(type,side,pointerType='mouse')=>search.evaluate((n,{type,side,pointerType})=>{
        const r=n.getBoundingClientRect();
        n.dispatchEvent(new PointerEvent(type,{pointerType,isPrimary:true,pointerId:7,button:0,clientX:r.left+r.width*(side==='left'?.1:.9),clientY:r.top+r.height/2,bubbles:true}));
      },{type,side,pointerType});
      const fieldAudit=async(direction)=>{
        try{await student.waitForFunction(direction=>parseFloat(document.querySelector('#search').style.getPropertyValue('--pd-field-light-x'))*direction>2,direction,{timeout:10000});}
        catch(error){const state=await search.evaluate(n=>{const r=n.getBoundingClientRect(),v=window.visualViewport;return {style:document.documentElement.dataset.palabraStyle,optics:document.documentElement.dataset.palabraOptics,visible:!document.hidden,focused:n===document.activeElement,motion:matchMedia('(prefers-reduced-motion: reduce)').matches,dialog:!!document.querySelector('dialog[open]'),rect:[r.left,r.top,r.width,r.height],scroll:[scrollX,scrollY],visual:[v?.offsetLeft,v?.offsetTop,v?.width,v?.height],offset:n.style.getPropertyValue('--pd-field-light-x'),glint:n.hasAttribute('data-palabra-field-glint')};});throw Error('Native search reflection '+direction+': '+JSON.stringify(state),{cause:error});}
      };
      await pointer('pointermove','left');await fieldAudit(1);
      const lit=await snapshotField();assert.notEqual(lit.shadow,beforeField.shadow);assert.deepEqual({...lit,shadow:beforeField.shadow},beforeField);
      await pointer('pointermove','right');await fieldAudit(-1);
      assert.notEqual((await snapshotField()).shadow,lit.shadow);
      await pointer('pointerout','right');await student.waitForFunction(()=>!document.querySelector('[data-palabra-field-glint]'));assert.deepEqual(await snapshotField(),beforeField);
      await pointer('pointerdown','left','touch');await student.waitForFunction(()=>document.querySelector('#search').hasAttribute('data-palabra-field-glint'));
      await pointer('pointercancel','left','touch');await student.waitForFunction(()=>!document.querySelector('[data-palabra-field-glint]'));
      // Exercise the real filter without changing its final value.
      await search.fill('zzzz-test-no-entry');
      await student.waitForFunction(()=>!document.querySelector('#cards button.entry-preview[data-open-entry]'));
      await search.fill('');
      await student.waitForFunction(()=>document.querySelectorAll('#cards button.entry-preview[data-open-entry]').length===2);
      assert.equal(await student.locator('[data-palabra-card-arrival-clip]').count(),0);
      await search.blur();assert.equal(await student.locator("#cards .entry-preview").count(),2);
      {
        const card=student.locator('#cards button.entry-preview[data-open-entry]').first();
        await card.scrollIntoViewIfNeeded();
        await student.waitForFunction(()=>!document.querySelector('#cards [data-palabra-motion],#cards [data-palabra-card-arrival-clip]')&&document.documentElement.dataset.palabraStyle==='glass');
        const stable=await card.evaluate(n=>new Promise(resolve=>{
          let previous='',count=0,frames=0;
          const tick=()=>{const r=n.getBoundingClientRect(),v=window.visualViewport;
            const key=[r.left,r.top,r.width,r.height,scrollX,scrollY,v?.offsetLeft,v?.offsetTop,v?.width,v?.height].map(x=>Number(x||0).toFixed(2)).join('/');
            count=key===previous?count+1:0;previous=key;
            if(count>=6||++frames>=120)resolve({stable:count>=6,w:r.width,h:r.height,visible:r.left<innerWidth&&r.right>0&&r.top<innerHeight&&r.bottom>0});
            else requestAnimationFrame(tick);
          };requestAnimationFrame(tick);
        }));
        assert.ok(stable.stable&&stable.visible&&stable.w>12&&stable.h>12,JSON.stringify(stable));
        const inspect=()=>card.evaluate(n=>{const s=getComputedStyle(n),r=n.getBoundingClientRect();return {geometry:[r.x,r.y,r.width,r.height],fill:s.backgroundColor,image:s.backgroundImage,ink:s.color,shadow:s.boxShadow};});
        const cardPointer=(type,side,pointerType='mouse')=>card.evaluate((n,{type,side,pointerType})=>{
          const r=n.getBoundingClientRect(),ratio=side==='left'?.1:.9;
          n.dispatchEvent(new PointerEvent(type,{pointerType,isPrimary:true,pointerId:17,button:0,clientX:r.left+r.width*ratio,clientY:r.top+r.height*ratio,bubbles:true}));
        },{type,side,pointerType});
        await cardPointer('pointerout','left');
        const initial=await inspect();
        const waitCard=direction=>student.waitForFunction(direction=>{
          const n=document.querySelector('#cards button.entry-preview[data-open-entry]');
          if(!n?.hasAttribute('data-palabra-card-glint'))return false;
          const offset=getComputedStyle(n).boxShadow.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px/);
          return parseFloat(n.style.getPropertyValue('--pd-card-light-x'))*direction>3&&offset&&Number(offset[1])*direction>2;
        },direction);
        await cardPointer('pointermove','left');await waitCard(1);
        const first=await inspect();assert.notEqual(first.shadow,initial.shadow);assert.deepEqual({...first,shadow:initial.shadow},initial);
        await cardPointer('pointermove','right');await waitCard(-1);
        const second=await inspect();assert.notEqual(second.shadow,first.shadow);assert.deepEqual({...second,shadow:initial.shadow},initial);
        await capture(student,'catalogue-card-rim');
        await cardPointer('pointerout','right');
        await student.waitForFunction(()=>!document.querySelector('[data-palabra-card-glint]')&&!document.querySelector('#cards button.entry-preview[data-open-entry]').style.getPropertyValue('--pd-card-light-x'));
        await cardPointer('pointerdown','left','touch');
        await student.waitForFunction(()=>document.querySelector('#cards button.entry-preview[data-open-entry]').hasAttribute('data-palabra-card-glint'));
        await cardPointer('pointercancel','left','touch');
        await student.waitForFunction(()=>!document.querySelector('[data-palabra-card-glint]'));
        await cardPointer('pointermove','right','touch');
        await student.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        assert.equal(await student.locator('[data-palabra-card-glint]').count(),0);
        assert.equal(await student.locator('#unvoted-list [data-palabra-card-glint],#teacher-admin [data-palabra-card-glint],#review-panel [data-palabra-card-glint]').count(),0);
      }
      // The real appearance disclosure remains native. Audit the rim,
      // not the data, controls or text inside the panel.
      const appearance=student.locator('#student-accent-settings'),summary=appearance.locator(':scope > summary');
      await summary.scrollIntoViewIfNeeded();
      if(await appearance.evaluate(n=>n.open))await summary.click();
      await student.evaluate(()=>{
        const panel=document.querySelector('#student-accent-settings');window.__appearanceAudit=null;
        const observer=new MutationObserver(()=>{
          const clip=panel.querySelector(':scope > [data-palabra-popup-clip]'),ring=clip?.querySelector('[data-palabra-popup-ring]'),a=ring?.getAnimations()[0];
          if(!clip||!a)return;const s=getComputedStyle(panel),r=panel.getBoundingClientRect();
          window.__appearanceAudit={inert:clip.inert,aria:clip.getAttribute('aria-hidden'),pointer:getComputedStyle(clip).pointerEvents,contained:getComputedStyle(clip).contain.includes('paint'),duration:a.effect.getTiming().duration,opacity:s.opacity,transform:s.transform,w:r.width,h:r.height};
        });observer.observe(panel,{childList:true});
        window.__stopAppearanceAudit=()=>observer.disconnect();
      });
      await summary.click();await student.waitForFunction(()=>window.__appearanceAudit!==null&&document.querySelector('#student-accent-settings').open);
      const {w:appearanceW,h:appearanceH,...appearanceAudit}=await student.evaluate(()=>window.__appearanceAudit);
      assert.deepEqual(appearanceAudit,{inert:true,aria:'true',pointer:'none',contained:true,duration:650,opacity:'1',transform:'none'});
      await student.waitForFunction(()=>!document.querySelector('[data-palabra-popup-clip],[data-palabra-popup-static]'));
      assert.deepEqual(await appearance.evaluate(n=>{const r=n.getBoundingClientRect();return [r.width,r.height];}),[appearanceW,appearanceH]);
      await student.evaluate(()=>{window.__stopAppearanceAudit();delete window.__stopAppearanceAudit;delete window.__appearanceAudit;});
      await capture(student,'appearance-popover');await summary.click();assert.equal(await appearance.evaluate(n=>n.open),false);
      assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeStyle);
      assert.equal(JSON.stringify([...db.votes]),beforeStyleVotes);
      // The public native entry opens immediately; only its decorative
      // rim may move, while every GPU surface remains suspended.
      await student.locator("#cards .entry-preview").first().scrollIntoViewIfNeeded();
      await student.evaluate(()=>{
        const dialog=document.querySelector('#entry-dialog');
        window.__entryGlassAudit=null;
        const observer=new MutationObserver(()=>{
          const clip=dialog.querySelector(':scope > [data-palabra-dialog-clip]'),ring=clip?.querySelector('[data-palabra-dialog-ring]'),a=ring?.getAnimations()[0];
          if(!clip||!a)return;
          const style=getComputedStyle(dialog),r=dialog.getBoundingClientRect();
          window.__entryGlassAudit={inert:clip.inert,aria:clip.getAttribute('aria-hidden'),pointer:getComputedStyle(clip).pointerEvents,contained:getComputedStyle(clip).contain.includes('paint'),duration:a.effect.getTiming().duration,transform:style.transform,opacity:style.opacity,focused:dialog.contains(document.activeElement),w:r.width,h:r.height,scrollHeight:dialog.scrollHeight};
        });observer.observe(dialog,{childList:true});
        window.__stopEntryGlassAudit=()=>observer.disconnect();
      });
      const entryButton=student.locator("#cards .entry-preview").first();
      await entryButton.click();
      await student.waitForFunction(()=>window.__entryGlassAudit!==null&&document.querySelector('#entry-dialog').open&&!document.querySelector('[data-schola-optics-canvas]'));
      const {w,h,scrollHeight,...entryAudit}=await student.evaluate(()=>window.__entryGlassAudit);
      assert.deepEqual(entryAudit,{inert:true,aria:'true',pointer:'none',contained:true,duration:600,transform:'none',opacity:'1',focused:true});
      assert.equal(await student.locator('html').getAttribute('data-palabra-style'),'classic');
      await student.waitForFunction(()=>!document.querySelector('[data-palabra-dialog-clip]'));
      assert.deepEqual(await student.locator('#entry-dialog').evaluate(n=>{const r=n.getBoundingClientRect();return [r.width,r.height,n.scrollHeight];}),[w,h,scrollHeight]);
      await student.evaluate(()=>{window.__stopEntryGlassAudit();delete window.__stopEntryGlassAudit;delete window.__entryGlassAudit;});
      await capture(student,'entry-dialog');
      await student.locator("#close-entry-dialog").click();
      await student.waitForFunction(()=>!document.querySelector('#entry-dialog').open&&document.documentElement.dataset.palabraStyle==='glass');
      await student.emulateMedia({reducedMotion:'reduce'});
      await entryButton.click();
      await student.waitForFunction(()=>document.querySelector('#entry-dialog').open);
      assert.equal(await student.locator('[data-palabra-dialog-clip]').count(),0);
      await student.locator("#close-entry-dialog").click();
      await student.emulateMedia({reducedMotion:'no-preference'});
      await student.waitForFunction(()=>document.documentElement.dataset.palabraStyle==='glass'&&!matchMedia('(prefers-reduced-motion: reduce)').matches);
      assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeStyle);
      assert.equal(JSON.stringify([...db.votes]),beforeStyleVotes);
      // Existing teacher/student suite now exercises the same actions with
      // Cristal enabled. Projection and any modal suspend the two surfaces.
      // Seed real, browser-encoded JPEGs for both published and pending words.
      const seedPhoto=await teacher.evaluate(()=>{
        const c=document.createElement("canvas");c.width=80;c.height=60;
        const ctx=c.getContext("2d");ctx.fillStyle="#764833";ctx.fillRect(0,0,c.width,c.height);
        return c.toDataURL("image/jpeg",0.8);
      });
      for(const row of db.state.byCourse.get(site.course))
        if(!row.explained || row.id.endsWith("-latest")) row.words.photo_data=seedPhoto;
      // Backup must preserve all raw fichas, even pending ones.
       await teacher.locator("#teacher-admin details.teacher-fold").filter({hasText:"Administración del diccionario"}).locator(":scope > summary").click();
       const beforeBackup=JSON.stringify(db.state.byCourse.get(site.course));
       const downloadPromise=teacher.waitForEvent("download");
       await teacher.locator("#dictionary-backup-export").click();
       const download=await downloadPromise;
       const backup=JSON.parse(fs.readFileSync(await download.path(),"utf8"));
       assert.equal(backup.format,"palabra-del-dia-dictionary");
       assert.equal(backup.version,2);
       assert.deepEqual(backup.metadata,{topics:[],relations:[]});
       assert.equal(backup.course_id,site.course);
       assert.equal(backup.count,4);
       assert.equal(backup.rows.filter(row=>row.explained).length,2);
       for(const row of backup.rows) {
         const original=db.state.byCourse.get(site.course).find(x=>x.id===row.id);
         assert.deepEqual(row.words,{...original.words,photo_data:original.words.photo_data??null});
         assert.equal(row.explained_at,original.explained_at);
       }
       assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeBackup);
       assert.equal(await student.locator("#dictionary-backup-export:visible").count(),0);
       await teacher.locator("#dictionary-backup-inspect > summary").click();
       const fileInput=teacher.locator("#dictionary-backup-input");
       const upload=object=>fileInput.setInputFiles({name:"backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(object))});
       await upload(backup);
       await teacher.locator("#dictionary-compare-status").filter({hasText:"Comparación terminada"}).waitFor();
       assert.match(await teacher.locator("#dictionary-backup-comparison").innerText(),/4 idénticas · 0 ausentes · 0 modificadas/);
       const altered=structuredClone(backup);
       altered.rows[0].words.story="<img src=x onerror=alert(1)>";
       altered.rows[0].words.term="<img src=x onerror=alert(1)>";
       await upload(altered);
       await teacher.locator("#dictionary-compare-status").filter({hasText:"Comparación terminada"}).waitFor();
       assert.match(await teacher.locator("#dictionary-backup-comparison").innerText(),/3 idénticas · 0 ausentes · 1 modificadas/);
       assert.equal(await teacher.locator("#dictionary-backup-comparison img").count(),0);
       await upload({...backup,course_id:"other-course"});
       await teacher.locator("#dictionary-compare-status").filter({hasText:"No se pudo comparar"}).waitFor();
       assert.equal(await teacher.locator("#dictionary-backup-comparison").innerText(),"");
       assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeBackup);
       assert.equal(await student.locator("#dictionary-backup-input:visible").count(),0);
       // Recovery from a synthetic missing pending record, with explicit confirmation.
       const absent={id:"synthetic-recovery-"+site.name,course_id:site.course,explained:false,explained_at:null,
         words:{id:"synthetic-word-"+site.name,term:"Ficha de recuperación",origin:null,definition:"Recuperada",story:null,photo_data:null}};
       const recoveryCopy={...backup,count:backup.count+1,rows:[...backup.rows,absent]};
       await upload(recoveryCopy);
       await teacher.locator("#dictionary-recovery-panel").waitFor({state:"visible"});
       await teacher.locator("#dictionary-recovery-items input").check();
       teacher.once("dialog",dialog=>dialog.dismiss());
       await teacher.locator("#dictionary-recovery-apply").click();
       await teacher.locator("#dictionary-recovery-status").filter({hasText:"cancelada"}).waitFor();
       assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeBackup);
       teacher.once("dialog",dialog=>dialog.accept());
       await teacher.locator("#dictionary-recovery-apply").click();
       await teacher.locator("#dictionary-compare-status").filter({hasText:"Se han restaurado 1 fichas"}).waitFor();
       assert.deepEqual(db.state.byCourse.get(site.course).find(r=>r.id===absent.id),absent);
       // Remove only the synthetic test fixture from the mock; never from the application.
       db.state.byCourse.set(site.course,db.state.byCourse.get(site.course).filter(r=>r.id!==absent.id));
       await teacher.evaluate(()=>window.__emitWordUpdate());
       await teacher.waitForFunction(()=>!document.querySelector("#admin-list").textContent.includes("Ficha de recuperación"));
       assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeBackup);
       await teacher.locator("#teacher-admin details.teacher-fold").filter({hasText:"Administración del diccionario"}).locator(":scope > summary").click();
       // Study results must not mutate popularity votes or the other user's progress.
       // Teacher-managed metadata remains separate from dictionary and vote rows.
       const metaOriginal=JSON.stringify(db.state.byCourse.get(site.course));
       const sourceId=site.name+"-prior",otherId=site.name+"-latest",pendingId=site.name+"-pending1";
       await teacher.locator("#word-metadata-manager > summary").click();
       await teacher.locator("#metadata-source option").filter({hasText:"Antigua"}).waitFor({state:"attached"});
       await teacher.locator("#metadata-source").selectOption(sourceId);
       await teacher.locator("#metadata-topic").selectOption("Historia");
       await teacher.locator("#metadata-add-topic").click();
       await teacher.locator("#metadata-status").filter({hasText:"Metadatos guardados"}).waitFor();
       await teacher.locator("#metadata-target").selectOption(otherId);
       await teacher.locator("#metadata-add-relation").click();
       await teacher.locator("#metadata-current").getByText("Vínculo:",{exact:false}).waitFor();
       await teacher.locator("#metadata-target").selectOption(pendingId);
       await teacher.locator("#metadata-add-relation").click();
       await teacher.waitForFunction(()=>document.querySelector("#metadata-current")?.textContent.includes("Pendiente uno"));
       await student.evaluate(()=>window.__emitWordUpdate());
       await student.locator("#topic-filter-label").waitFor({state:"visible"});
       await student.locator("#topic-filter").selectOption("Historia");
       assert.equal(await student.locator("#cards .entry-preview").count(),1);
       await student.locator("#cards .entry-preview").click();
       assert.equal(await student.locator("[data-related-entry]").count(),1);
       await student.locator("[data-related-entry]").click();
       assert.equal(await student.locator("[data-related-entry]").count(),1);
       await student.locator("#close-entry-dialog").click();
       await student.locator("#topic-filter").selectOption("");
       assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),metaOriginal);
       await teacher.locator("#word-metadata-manager > summary").click();
       // Publication history uses dates stored by the original app, not review or vote dates.
       await student.locator("#dictionary-history-options > summary").click();
       await student.locator("#history-filter").selectOption("custom");
       await student.locator("#history-start").fill("2026-11-02");
       await student.locator("#history-end").fill("2026-11-30");
       assert.equal(await student.locator("#cards .entry-preview").count(),1);
       assert.equal(await student.locator("#cards [data-open-entry='"+otherId+"']").count(),1);
       await student.locator("#history-filter").selectOption("all");
       await student.locator("#word-sort").selectOption("oldest");
       assert.equal(await student.locator("#cards .entry-preview").first().getAttribute("data-open-entry"),sourceId);
       const favoriteVotes=JSON.stringify([...db.votes]);
       await student.locator("#cards [data-open-entry='"+sourceId+"']").click();
       await student.locator("#entry-favorite").click();
       assert.equal(await student.locator("#entry-favorite").getAttribute("aria-pressed"),"true");
       await student.locator("#close-entry-dialog").click();
       const favoriteSwitch=student.locator("#favorites-only");
       await student.bringToFront();
       const switchState=()=>favoriteSwitch.evaluate(n=>{
         const s=getComputedStyle(n);return {checked:n.checked,w:n.offsetWidth,h:n.offsetHeight,type:n.type,role:n.getAttribute('role'),position:s.backgroundPosition,appearance:s.appearance,transition:s.transitionProperty,duration:s.transitionDuration};
       });
       // Closing the native dialog schedules the glass adapter on the next
       // frame. WebKit can still be in Classic and Chromium can be in a
       // transition from the native face. Do not compare transient values.
       const settledSwitch=async checked=>{
         try{
           await student.waitForFunction(checked=>{
             const n=document.querySelector('#favorites-only');
             if(!n||n.checked!==checked||document.hidden||document.querySelector('dialog[open]')||document.documentElement.dataset.palabraStyle!=='glass')return false;
             const s=getComputedStyle(n);
             return s.appearance==='none'&&n.offsetWidth===40&&n.offsetHeight===24&&
               !n.getAnimations().some(a=>a.playState==='running'||a.pending);
           },checked,{timeout:10000});
           await student.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
           await student.waitForFunction(()=>!document.querySelector('#favorites-only').getAnimations().some(a=>a.playState==='running'||a.pending));
         }catch(error){
           const state=await favoriteSwitch.evaluate(n=>({checked:n.checked,disabled:n.disabled,style:document.documentElement.dataset.palabraStyle,hidden:document.hidden,dialog:!!document.querySelector('dialog[open]'),appearance:getComputedStyle(n).appearance,position:getComputedStyle(n).backgroundPosition,animations:n.getAnimations().map(a=>({state:a.playState,property:a.transitionProperty}))}));
           throw Error('Favorite switch did not settle: '+JSON.stringify(state),{cause:error});
         }
         return switchState();
       };
       const beforeSwitch=await settledSwitch(false);
       assert.equal(beforeSwitch.type,'checkbox');assert.equal(beforeSwitch.role,null);
       assert.equal(beforeSwitch.appearance,'none');assert.equal(beforeSwitch.w,40);assert.equal(beforeSwitch.h,24);
       assert.match(beforeSwitch.transition,/background-position/);assert.match(beforeSwitch.duration,/0\.65s/);
       await favoriteSwitch.evaluate(n=>{
         window.__favoriteSwitchMotion=[];
         const record=e=>{if(e.propertyName.startsWith('background-position'))window.__favoriteSwitchMotion.push(e.propertyName);};
         n.addEventListener('transitionrun',record);
         window.__stopFavoriteSwitchMotion=()=>n.removeEventListener('transitionrun',record);
       });
       await favoriteSwitch.focus();await favoriteSwitch.press('Space');assert.equal(await favoriteSwitch.isChecked(),true);
       await student.waitForFunction(()=>window.__favoriteSwitchMotion.length>0);
       const checkedSwitch=await settledSwitch(true);
       assert.notEqual(checkedSwitch.position,beforeSwitch.position);
       assert.deepEqual({...checkedSwitch,checked:false,position:beforeSwitch.position},beforeSwitch);
       assert.equal(await favoriteSwitch.evaluate(n=>document.activeElement===n),true);
       assert.equal(await student.locator("#cards .entry-preview").count(),1);
       assert.equal(await student.locator("#cards [data-open-entry='"+sourceId+"']").count(),1);
       await student.locator("#cards .entry-preview").click();
       await student.locator("#entry-favorite").click();
       await student.locator("#close-entry-dialog").click();
       assert.equal(await student.locator("#cards .entry-preview").count(),0);
       assert.deepEqual(await settledSwitch(true),checkedSwitch);
       await student.evaluate(()=>{window.__favoriteSwitchMotion.length=0;});
       await favoriteSwitch.uncheck();
       assert.equal(await favoriteSwitch.isChecked(),false);
       await student.waitForFunction(()=>window.__favoriteSwitchMotion.length>0);
       assert.deepEqual(await settledSwitch(false),beforeSwitch);
       await student.evaluate(()=>{window.__stopFavoriteSwitchMotion();delete window.__stopFavoriteSwitchMotion;delete window.__favoriteSwitchMotion;});
       await student.locator("#dictionary-history-options > summary").click();
       assert.equal(JSON.stringify([...db.votes]),favoriteVotes);
       const studyVotes=JSON.stringify([...db.votes]);
       const studyRows=JSON.stringify(db.state.byCourse.get(site.course));
       await student.bringToFront();
       await student.locator("#start-review").click();
       await student.locator("#review-reveal").click();
       await student.waitForFunction(()=>document.querySelector('.review-answer [data-palabra-motion="reveal"]')||document.querySelector('.review-answer')?.getAnimations({subtree:true}).length>0);
       assert.equal(await student.locator("#review-panel [data-schola-optics-canvas]").count(),0);
       await capture(student,'review-answer');
       await student.locator('[data-review-rating="2"]').click();
       await student.locator("#review-reveal").click();
       await student.locator('[data-review-rating="0"]').click();
       assert.match(await student.locator("#review-panel").innerText(),/Repaso completado/);
       const key="palabra-review-v1:"+encodeURIComponent("student:mock-student-record")+":"+site.course;
       const progress=await student.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
       assert.equal(progress.length,2);
       assert.deepEqual(progress.map(([,r])=>r.rating).sort(),[0,2]);
       await student.locator("#review-due").click();
       assert.match(await student.locator("#review-panel").innerText(),/No hay palabras pendientes/);
       await student.locator("#review-again").click();
       await student.locator("#review-exit").click();
       assert.equal(JSON.stringify([...db.votes]),studyVotes);
       assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),studyRows);
       assert.equal(await teacher.evaluate(key=>localStorage.getItem(key),key),null);
       // The local reservation never writes dictionary records or changes a vote.
       const beforePlan=JSON.stringify(db.state.byCourse.get(site.course));
       await teacher.locator("#draw-plan-manager > summary").click();
       await teacher.locator("#draw-plan-word option").filter({hasText:"Pendiente uno"}).waitFor({state:"attached"});
       await teacher.locator("#draw-plan-word").selectOption(pendingId);
       await teacher.locator("#draw-plan-date").fill("2099-12-31");
       await teacher.locator("#draw-plan-save").click();
       assert.match(await teacher.locator("#draw-plan-list").innerText(),/Pendiente uno.*2099-12-31/);
       assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforePlan);
       await teacher.locator("#draw-plan-manager > summary").click();
       assert.equal(await student.locator("#draw-plan-manager:visible").count(),0);
       await teacher.locator("#teacher-admin details.teacher-fold").filter({hasText:"Administración del diccionario"}).locator(":scope > summary").click();
       const plannedDownload=teacher.waitForEvent("download");
       await teacher.locator("#dictionary-backup-export").click();
       const plannedBackup=JSON.parse(fs.readFileSync(await (await plannedDownload).path(),"utf8"));
       assert.deepEqual(plannedBackup.planning,{version:1,rows:[{id:pendingId,mode:"normal",date:"2099-12-31"}]});
       assert.equal(plannedBackup.metadata.topics.length,1);
       assert.equal(plannedBackup.metadata.relations.length,2);
       await teacher.locator("#teacher-admin details.teacher-fold").filter({hasText:"Administración del diccionario"}).locator(":scope > summary").click();
       await teacher.locator("#teacher-projection-open").click();
      await teacher.locator("#presentation-dialog[open] #projection-word").waitFor();
      await teacher.waitForFunction(()=>document.documentElement.dataset.palabraStyleChoice==="glass"&&document.documentElement.dataset.palabraStyle==="classic"&&document.querySelectorAll("[data-schola-optics-canvas]").length===0);
      const expectedLatest=site.name==="Bachillerato"?"Damocles":"Última explicada";
      try {
        await teacher.waitForFunction(term=>document.querySelector("#projection-word")?.textContent.includes(term),expectedLatest,{timeout:10000});
      } catch(error) {
        const debug=await teacher.evaluate(()=>({
          dialogOpen:document.querySelector("#presentation-dialog")?.open,
          projectionWord:document.querySelector("#projection-word")?.innerText,
          status:document.querySelector("#projection-status")?.textContent,
          count:document.querySelector("#projection-history-count")?.textContent,
          previousDisabled:document.querySelector("#projection-history-prev")?.disabled
        }));
        throw new Error("Projection failed to render latest: "+JSON.stringify({debug,errors}));
      }
      // Progressive reveal leaves course records untouched.
      const beforeProgressive=JSON.stringify(db.state.byCourse.get(site.course));
      const toggle=teacher.locator("#projection-progressive-toggle");
      const nextStep=teacher.locator("#projection-step-next");
      const prevStep=teacher.locator("#projection-step-prev");
      await toggle.click();
      assert.equal(await toggle.getAttribute("aria-pressed"),"true");
      assert.equal(await teacher.locator("#projection-word .entry-text:visible").count(),0);
      assert.equal(await teacher.locator("#projection-word .projection-photo:visible").count(),0);
      assert.equal(await prevStep.isDisabled(),true);
      await nextStep.click();
      assert.equal(await teacher.locator("#projection-word .entry-text:visible").count(),1);
      await prevStep.click();
      assert.equal(await teacher.locator("#projection-word .entry-text:visible").count(),0);
      for(let step=0;step<3 && !await nextStep.isDisabled();step++) await nextStep.click();
      assert.equal(await nextStep.isDisabled(),true);
      assert.ok(await teacher.locator("#projection-word .entry-text:visible").count()>=2);
      assert.equal(await teacher.locator("#projection-word .projection-photo:visible").count(),1);
      assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeProgressive);
      await teacher.locator("#projection-history-prev").click();
      assert.equal(await teacher.locator("#projection-word .entry-text:visible").count(),0);
      await teacher.locator("#projection-history-next").click();
      await toggle.click();
      assert.equal(await toggle.getAttribute("aria-pressed"),"false");
      assert.ok(await teacher.locator("#projection-word .entry-text:visible").count()>=2);
      assert.equal(await student.locator("#projection-progressive-toggle:visible").count(),0);
      const photoDisclosure=teacher.locator("#projection-word .projection-photo");
      const projectedPhoto=photoDisclosure.locator(".word-photo");
      await photoDisclosure.waitFor();
      assert.equal(await projectedPhoto.isVisible(),false,"Historical photo initially hidden");
      const readPhotoLayout=()=>teacher.locator("#projection-word .word-card").evaluate(card=>{
        const r=card.getBoundingClientRect(),text=card.querySelector(".entry-text").getBoundingClientRect();
        return {width:r.width,left:r.left,textWidth:text.width,textTop:text.top-r.top};
      });
      const initialPhotoLayout=await readPhotoLayout();
      await photoDisclosure.locator("summary").click();
      await projectedPhoto.waitFor();
      assert.ok(await projectedPhoto.evaluate(img=>img.complete&&img.naturalWidth>0));
      assert.equal(await photoDisclosure.locator(".photo-hide-label").isVisible(),true);
      const openPhotoLayout=await readPhotoLayout();
      for(const key of Object.keys(initialPhotoLayout))
        assert.ok(Math.abs(initialPhotoLayout[key]-openPhotoLayout[key])<2,"Opening photo must not move text or change card width: "+key);
      assert.ok(await projectedPhoto.evaluate(img=>img.getBoundingClientRect().width<=img.closest(".word-card").getBoundingClientRect().width));
      await photoDisclosure.locator("summary").click();
      assert.equal(await projectedPhoto.isVisible(),false);
      assert.equal(await photoDisclosure.locator(".photo-show-label").isVisible(),true);
      assert.equal(await teacher.locator("#projection-pagination").count(),0,"Original projection has no pagination");
      assert.equal(await teacher.locator("#projection-prev").count(),0,"Original projection has no slide controls");
      const projectionStyle=await teacher.evaluate(()=>{
        const dialog=document.querySelector("#presentation-dialog");
        const card=document.querySelector("#projection-word .word-card");
        const word=document.querySelector("#projection-word");
        return {overflow:getComputedStyle(dialog).overflowY,minHeight:getComputedStyle(card).minHeight,
          wordHeight:word.style.height,wordMaxWidth:getComputedStyle(word).maxWidth};
      });
      assert.equal(projectionStyle.overflow,"auto","Original presentation must allow document scrolling");
      assert.equal(projectionStyle.wordHeight,"","No dynamic card height in original projection");
      assert.ok(parseFloat(projectionStyle.minHeight)>100,"Original word card has minimum display height");
      if(site.name==="Bachillerato"){
        const content=await teacher.locator("#projection-word .word-card").innerText();
        assert.ok(content.includes("Damocles")&&content.includes("ya no quería ser tan afortunado"),
          "Damocles must appear in full on a single card, without dividing the story into slides");
      }
      assert.equal(await teacher.locator("#projection-random").isDisabled(),false);
      assert.equal(await teacher.locator("#projection-count").textContent(),"2 palabras pendientes.");
      // Chronological history, boundaries and return to the latest entry.
      // The count can be rendered by fetchProjectionHistoryBatch while
      // projectionHistoryLoading still disables navigation. Wait for the
      // coherent, interactive final state; retain all boundary assertions.
      await teacher.waitForFunction(()=>{
        const prev=document.querySelector('#projection-history-prev');
        const next=document.querySelector('#projection-history-next');
        return document.querySelector('#presentation-dialog').open
          && document.querySelector('#projection-history-count').textContent.trim()==='2 / 2'
          && !prev.disabled && next.disabled;
      },null,{timeout:5000});
      assert.equal((await teacher.locator("#projection-history-count").textContent()).trim(),"2 / 2");
      assert.equal(await teacher.locator("#projection-history-prev").isDisabled(),false);
      assert.equal(await teacher.locator("#projection-history-next").isDisabled(),true);
      await teacher.locator("#projection-history-prev").click();
      assert.ok((await teacher.locator("#projection-word .word-card").innerText()).includes("Antigua"));
      assert.equal(await teacher.locator("#projection-word .word-photo").count(),0,"No empty image on unillustrated history card");
      assert.equal(await teacher.locator("#projection-word .projection-photo").count(),0,"No empty disclosure on unillustrated card");
      assert.equal((await teacher.locator("#projection-history-count").textContent()).trim(),"1 / 2");
      assert.equal(await teacher.locator("#projection-history-prev").isDisabled(),true);
      assert.equal(await teacher.locator("#projection-history-next").isDisabled(),false);
      await teacher.locator("#projection-history-next").click();
      assert.ok((await teacher.locator("#projection-word .word-card").innerText()).includes(expectedLatest));
      assert.equal((await teacher.locator("#projection-history-count").textContent()).trim(),"2 / 2");
      assert.equal(await teacher.locator("#projection-history-next").isDisabled(),true);
      assert.equal(await student.locator("#projection-history-prev:visible").count(),0);
      // Only the letter size changes: the original card, dimensions and content stay intact.
      const zoomRead=()=>teacher.evaluate(()=>{
        const word=document.querySelector("#projection-word");
        return {
          titleSize:parseFloat(getComputedStyle(word.querySelector(".word-card h3")).fontSize),
          textSize:parseFloat(getComputedStyle(word.querySelector(".word-card .entry-text")).fontSize),
          labelSize:parseFloat(getComputedStyle(word.querySelector(".word-card .entry-label")).fontSize),
          cardWidth:word.querySelector(".word-card").getBoundingClientRect().width,
          cardMinHeight:getComputedStyle(word.querySelector(".word-card")).minHeight,
          zoomVariable:word.style.getPropertyValue("--projection-font-zoom")
        };
      });
      assert.equal(await teacher.locator("#projection-zoom-value").textContent(),"100 %");
      const initialZoom=await zoomRead();
      await teacher.locator("#projection-zoom-in").click();
      const largerZoom=await zoomRead();
      assert.equal(await teacher.locator("#projection-zoom-value").textContent(),"110 %");
      for(const key of ["titleSize","textSize","labelSize"])
        assert.ok(largerZoom[key]>initialZoom[key]*1.09,
          site.name+" "+key+" should increase by about 10%: "+JSON.stringify({initialZoom,largerZoom}));
      assert.ok(Math.abs(largerZoom.cardWidth-initialZoom.cardWidth)<2,"Zoom must not change card width");
      assert.equal(largerZoom.cardMinHeight,initialZoom.cardMinHeight,"Original card layout must remain unchanged");
      await teacher.locator("#projection-zoom-out").click();
      const restoredZoom=await zoomRead();
      for(const key of ["titleSize","textSize","labelSize"])
        assert.ok(Math.abs(restoredZoom[key]-initialZoom[key])<1,"Minus should restore original "+key);
      // Bounds 80%–150%, with disabled buttons at either end.
      for(let i=0;i<2;i++) await teacher.locator("#projection-zoom-out").click();
      assert.equal(await teacher.locator("#projection-zoom-value").textContent(),"80 %");
      assert.equal(await teacher.locator("#projection-zoom-out").isDisabled(),true);
      for(let i=0;i<7;i++) await teacher.locator("#projection-zoom-in").click();
      assert.equal(await teacher.locator("#projection-zoom-value").textContent(),"150 %");
      assert.equal(await teacher.locator("#projection-zoom-in").isDisabled(),true);
      for(let i=0;i<4;i++) await teacher.locator("#projection-zoom-out").click();
      assert.equal(await teacher.locator("#projection-zoom-value").textContent(),"110 %");
      assert.equal(await teacher.locator("#projection-pagination").count(),0);
      await teacher.locator("#projection-random").click();
      assert.equal(await teacher.locator("#projection-random").isDisabled(),true,"The reveal button is disabled immediately after activation");
      await teacher.locator("#projection-word .pending-card.is-revealed").waitFor({timeout:15000});
      const revealed=await teacher.locator("#projection-word .pending-card").getAttribute("data-pending-id");
      assert.equal(revealed,site.name+"-pending2","A future reservation is not drawn");
      assert.equal(db.state.byCourse.get(site.course).find(x=>x.id===pendingId).explained,false);
      const revealedCard=teacher.locator("#projection-word .pending-face-back");
      assert.equal(await teacher.locator("#projection-word .pending-face-front .word-photo").count(),0,"Never expose the photo on the hidden front");
      await revealedCard.locator(".word-photo").waitFor({state:"attached"});
      const revealedDisclosure=revealedCard.locator(".projection-photo");
      assert.equal(await revealedDisclosure.locator(".word-photo").isVisible(),false,"Newly revealed photo starts hidden");
      assert.ok((await revealedCard.innerText()).includes("Una explicación extensa"),"Long explanation stays intact after revealing");
      assert.equal(await teacher.locator("#projection-zoom-value").textContent(),"110 %","Zoom persists after revealing");
      const backTextSize=await revealedCard.locator(".entry-text").first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
      await teacher.locator("#projection-zoom-out").click();
      const reducedBackTextSize=await revealedCard.locator(".entry-text").first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
      assert.ok(reducedBackTextSize<backTextSize/1.09,"Minus must also reduce revealed word lettering");
      assert.equal(await teacher.locator("#projection-zoom-value").textContent(),"100 %");
      const backLayout=await revealedCard.evaluate(el=>({
        overflow:getComputedStyle(el).overflowY,
        pageBreak:!!el.closest("#projection-pagination"),
        storyPresent:el.textContent.includes("Una explicación extensa"),
      }));
      assert.equal(backLayout.overflow,"auto","Original flip card scrolls within its back face if necessary");
      assert.equal(backLayout.pageBreak,false);
      assert.equal(backLayout.storyPresent,true);
      assert.ok(db.state.byCourse.get(site.course).find(x=>x.id===revealed).explained,"Published before revealing");
      // The newly revealed word becomes the latest; 'Anterior' returns to
      // the former latest one, without losing the zoom or changing publication.
      await teacher.locator("#projection-history-prev").waitFor({state:"visible"});
      await teacher.waitForFunction(()=>!document.querySelector("#projection-history-prev").disabled,{timeout:10000});
      await revealedDisclosure.locator("summary").click();
      await revealedDisclosure.locator(".word-photo").waitFor();
      assert.ok(await revealedDisclosure.locator(".word-photo").evaluate(img=>img.complete&&img.naturalWidth>0));
      assert.ok(await revealedDisclosure.locator(".word-photo").evaluate(img=>img.getBoundingClientRect().width<=img.closest(".pending-face-back").getBoundingClientRect().width));
      await revealedDisclosure.locator("summary").click();
      assert.equal(await revealedDisclosure.locator(".word-photo").isVisible(),false);
      await teacher.locator("#projection-history-prev").click();
      assert.ok((await teacher.locator("#projection-word .word-card").innerText()).includes(expectedLatest));
      assert.equal((await teacher.locator("#projection-history-count").textContent()).trim(),"2 / 3");
      await teacher.locator("#projection-history-next").click();
      assert.ok((await teacher.locator("#projection-word .word-card").innerText()).includes(db.state.byCourse.get(site.course).find(x=>x.id===revealed).words.term));
      assert.equal((await teacher.locator("#projection-history-count").textContent()).trim(),"3 / 3");
      await student.evaluate(()=>window.__emitWordUpdate());
      await student.waitForFunction(()=>document.querySelectorAll("#cards .entry-preview").length===3,{timeout:10000});
      await teacher.waitForFunction(()=>document.querySelector("#projection-draw-info").textContent.includes("0 candidatas"),{timeout:10000});
      assert.equal(await teacher.locator("#projection-random").isDisabled(),true,"Reserved word remains pending");
      await teacher.locator(".projection-draw-options > summary").click();
      await teacher.locator("#projection-draw-mode").selectOption("unrestricted");
      await teacher.waitForFunction(()=>!document.querySelector("#projection-random").disabled,{timeout:10000});
      assert.equal((await teacher.locator("#projection-count").textContent()).trim(),"1 palabra pendiente.");
      // Newly revealed word is available to the student in a separate browser context.
      const term=db.state.byCourse.get(site.course).find(x=>x.id===revealed).words.term;
      await student.locator("#cards .entry-preview").filter({hasText:term}).click();
      await student.locator("#entry-dialog .stars button").first().waitFor();
      assert.equal(await student.locator("#entry-dialog .word-photo").count(),1,"Published image visible to student");
      assert.equal(await student.locator("#entry-dialog .projection-photo").count(),0,"Public card remains unchanged");
      await student.locator("#entry-dialog .stars button[data-rating='5']").click();
      await student.locator("#notice").filter({hasText:"Tu valoración se ha guardado"}).waitFor({timeout:10000});
      assert.equal(db.votes.get(revealed),5);
      // Reverse publication as a teacher, verify votes persist and the card disappears.
      await teacher.locator("#presentation-close").click();
      await teacher.waitForFunction(()=>document.documentElement.dataset.palabraStyle==="glass");
      await teacher.locator("#tab-dictionary").click();
      await teacher.locator("#teacher-admin details.teacher-fold").filter({hasText:"Administración del diccionario"}).locator(":scope > summary").click();
      const management=teacher.locator('#admin-list button[data-course-word="'+revealed+'"]');
      await management.waitFor();
      await management.click();
      await teacher.waitForFunction(id=>document.querySelector('#admin-list button[data-course-word="'+id+'"]')?.dataset.next==="true",revealed);
      await student.evaluate(()=>window.__emitWordUpdate());
      await student.waitForFunction(()=>document.querySelectorAll("#cards .entry-preview").length===2,{timeout:10000});
      assert.equal(db.votes.get(revealed),5,"Historical rating is never deleted by undo");

      // Only the teacher can create words. The preview preserves the public
      // card's labels and escapes HTML rather than executing submitted markup.
      const forbidden=await student.evaluate(async course_id=>{
        const sdk=window.supabase.createClient();
        return sdk.rpc("manage_teacher_word",{
          p_action:"create",p_course_id:course_id,p_course_word_id:null,
          p_term:"Prohibida",p_origin:"",p_definition:"",p_story:""
        });
      },site.course);
      assert.match(forbidden.error?.message||"",/Solo el profesor/);
      assert.ok(!db.state.byCourse.get(site.course).some(row=>row.words.term==="Prohibida"));

      assert.equal(await teacher.locator("#teacher-word-manager").count(),1);
      assert.equal(await teacher.locator("#teacher-word-editor:visible").count(),0,"Editor initially closed");
      const adminSearch=teacher.locator("#admin-word-search"),adminState=teacher.locator("#admin-word-state"),adminPhoto=teacher.locator("#admin-word-photo");
      await adminSearch.fill("antigua");
      assert.equal(await teacher.locator("#admin-list .admin-row").count(),1);
      await adminState.selectOption("pending");
      assert.equal(await teacher.locator("#admin-list .admin-row").count(),0);
      await adminSearch.fill("");
      assert.equal(await teacher.locator("#admin-list .admin-row").count(),2);
      await adminPhoto.selectOption("with");
      assert.equal(await teacher.locator("#admin-list .admin-row").count(),2);
      await adminState.selectOption("explained");
      assert.equal(await teacher.locator("#admin-list .admin-row").count(),1);
      await adminPhoto.selectOption("without");
      assert.equal(await teacher.locator("#admin-list .admin-row").count(),1);
      await adminState.selectOption("all");
      await adminPhoto.selectOption("all");
      await teacher.locator("#teacher-word-add").click();
      assert.equal(await teacher.locator("#teacher-word-editor:visible").count(),1);
      assert.equal(await student.locator("#teacher-word-add:visible").count(),0);
      const newTerm="Palabra añadida "+site.name;
      await teacher.locator("#teacher-word-term").fill(newTerm);
      await teacher.locator("#teacher-word-origin").fill("Del latín <script>alert(1)</script>");
      await teacher.locator("#teacher-word-definition").fill("Primera definición de la palabra.");
      await teacher.locator("#teacher-word-story").fill("Curiosidad de la ficha nueva.");
      const photoInput=teacher.locator("#teacher-word-photo");
      const jpegBuffer=Buffer.from(seedPhoto.split(",")[1],"base64");
      await photoInput.setInputFiles({name:"ilustracion.jpg",mimeType:"image/jpeg",buffer:jpegBuffer});
      await teacher.locator("#teacher-word-preview-card .word-photo").waitFor();
      assert.equal(await teacher.locator("#teacher-word-photo-status").textContent(),"Fotografía preparada");
      assert.ok(await teacher.locator("#teacher-word-preview-card .word-photo").evaluate(img=>img.getBoundingClientRect().width<=img.closest("article").getBoundingClientRect().width));
      assert.ok((await teacher.locator("#teacher-word-preview-card").innerText()).includes("Primera definición"));
      assert.equal(await teacher.locator("#teacher-word-preview-card script").count(),0,"Preview escapes injected markup");
      assert.equal(await teacher.locator("#teacher-word-preview-card .entry-label").count(),3,"Preview follows existing card structure");
      // Declining a close or change of record preserves the whole unsaved draft.
      teacher.once("dialog",async dialog=>{assert.match(dialog.message(),/cambios sin guardar/);await dialog.dismiss();});
      await teacher.locator("#teacher-word-close").click();
      assert.equal(await teacher.locator("#teacher-word-term").inputValue(),newTerm);
      teacher.once("dialog",async dialog=>{assert.match(dialog.message(),/cambios sin guardar/);await dialog.dismiss();});
      await teacher.locator("#admin-list .admin-row").filter({hasText:"Antigua"}).locator("[data-edit-course-word]").click();
      assert.equal(await teacher.locator("#teacher-word-term").inputValue(),newTerm);
      assert.equal(await teacher.locator("#teacher-word-preview-card .word-photo").count(),1);
      teacher.once("dialog",async dialog=>{assert.match(dialog.message(),/cambios sin guardar/);await dialog.dismiss();});
      await teacher.locator("#teacher-word-manager > summary").click();
      assert.equal(await teacher.locator("#teacher-word-manager").getAttribute("open"),"");
      // Native selection + toolbar: desktop and phone viewport, both engines.
      const definition=teacher.locator("#teacher-word-definition");
      const formatButton=key=>teacher.locator(".teacher-word-field").filter({has:definition}).locator('[data-format="'+key+'"]');
      await definition.evaluate(input=>{input.focus();input.setSelectionRange(0,7);});
      await formatButton("b").click();
      assert.equal(await definition.inputValue(),"<b>Primera</b> definición de la palabra.");
      assert.equal(await teacher.locator("#teacher-word-preview-card strong").filter({hasText:"Primera"}).count(),1);
      await formatButton("i").click();
      assert.equal(await teacher.locator("#teacher-word-preview-card strong em").filter({hasText:"Primera"}).count(),1);
      await formatButton("clear").click();
      assert.equal(await definition.inputValue(),"Primera definición de la palabra.");
      await teacher.setViewportSize({width:390,height:844});
      await definition.evaluate(input=>{input.focus();input.setSelectionRange(0,7);});
      await formatButton("u").click();
      assert.equal(await teacher.locator("#teacher-word-preview-card u").filter({hasText:"Primera"}).count(),1);
      assert.ok(await formatButton("u").evaluate(button=>button.getBoundingClientRect().height>=44));
      const overflow=await teacher.evaluate(()=>{
        const width=window.innerWidth;
        return {width,scrollWidth:document.documentElement.scrollWidth,
          offenders:[...document.querySelectorAll("body *")].filter(el=>{
            const r=el.getBoundingClientRect();
            return r.width>0&&r.right>width+1;
          }).slice(0,15).map(el=>({tag:el.tagName,id:el.id,className:String(el.className),right:el.getBoundingClientRect().right}))};
      });
      assert.ok(overflow.scrollWidth<=overflow.width,JSON.stringify(overflow));
      await teacher.setViewportSize({width:1024,height:768});

      await teacher.locator("#teacher-word-save").click();
      await teacher.locator("#teacher-word-message").filter({hasText:"Palabra guardada como pendiente"}).waitFor({timeout:10000});
      const created=db.state.byCourse.get(site.course).find(row=>row.words.term===newTerm);
      assert.ok(created && !created.explained && created.explained_at===null,"New words are unpublished");
      const createdId=created.id;
      assert.match(created.words.photo_data,/^data:image\/jpeg;base64,/,"Photo persists in storage");
      assert.equal(created.words.definition,"<u>Primera</u> definición de la palabra.","Formatting persists in storage");
      await teacher.locator('#admin-list [data-edit-course-word="'+createdId+'"]').click();
      assert.equal(await definition.inputValue(),created.words.definition,"Reopening restores formatting");
      assert.equal(await teacher.locator("#teacher-word-preview-card .word-photo").count(),1,"Editing restores photo");
      assert.equal(await teacher.locator("#teacher-word-preview-card u").filter({hasText:"Primera"}).count(),1);

      await student.evaluate(()=>window.__emitWordUpdate());
      await student.waitForFunction(()=>document.querySelectorAll("#cards .entry-preview").length===2,{timeout:10000});
      assert.equal(await student.locator("#cards").filter({hasText:newTerm}).count(),0,"Students must not see pending words");

      // Remove the image when editing; verify it is not silently retained.
      await teacher.locator("#teacher-word-photo-remove").click();
      assert.equal(await teacher.locator("#teacher-word-preview-card .word-photo").count(),0);
      // Edits preserve the unique course-word identity and do not open voting.
      await teacher.locator("#teacher-word-definition").fill("Significado editado desde el profesor.");
      await teacher.locator("#teacher-word-save").click();
      await teacher.locator("#teacher-word-message").filter({hasText:"Cambios guardados"}).waitFor({timeout:10000});
      assert.equal(db.state.byCourse.get(site.course).find(row=>row.id===createdId).words.definition,"Significado editado desde el profesor.");
      assert.equal(db.state.byCourse.get(site.course).find(row=>row.id===createdId).words.photo_data,null,"Removal persists");
      assert.equal(db.state.byCourse.get(site.course).filter(row=>row.id===createdId).length,1,"Editing never duplicates an ID");

      // Duplicates are rejected in the database; the existing record survives.
      await teacher.locator("#teacher-word-term").fill("Antigua");
      await teacher.locator("#teacher-word-save").click();
      await teacher.locator("#teacher-word-message").filter({hasText:"Ya existe una palabra"}).waitFor({timeout:10000});
      assert.equal(db.state.byCourse.get(site.course).find(row=>row.id===createdId).words.term,newTerm);

      // Editing an already-explained card retains its publication timestamp.
      const prior=db.state.byCourse.get(site.course).find(row=>row.id===site.name+"-prior");
      const priorDate=prior.explained_at;
      teacher.once("dialog",async dialog=>{assert.match(dialog.message(),/cambios sin guardar/);await dialog.accept();});
      await teacher.locator("#admin-list .admin-row").filter({hasText:"Antigua"}).locator("[data-edit-course-word]").click();
      assert.equal(await teacher.locator("#teacher-word-term").inputValue(),"Antigua");
      await teacher.locator("#teacher-word-term").fill("Antigua revisada");
      await definition.fill("<b>Definición antigua</b> <img src=x onerror=alert(1)>");
      assert.equal(await teacher.locator("#teacher-word-preview-card img").count(),0);

      await teacher.locator("#teacher-word-save").click();
      await teacher.locator("#teacher-word-message").filter({hasText:"Cambios guardados"}).waitFor({timeout:10000});
      assert.equal(prior.id,site.name+"-prior");
      assert.equal(prior.explained_at,priorDate);
      await student.evaluate(()=>window.__emitWordUpdate());
      await student.locator("#cards .entry-preview").filter({hasText:"Antigua revisada"}).waitFor({timeout:10000});
      await student.locator("#cards .entry-preview").filter({hasText:"Antigua revisada"}).click();
      assert.equal(await student.locator("#entry-dialog strong").filter({hasText:"Definición antigua"}).count(),1);
      assert.equal(await student.locator("#entry-dialog img").count(),0,"Stored HTML remains escaped");

      await teacher.locator("#teacher-word-close").click();
      assert.equal(await teacher.locator("#teacher-word-editor:visible").count(),0,"Clean editor closes without warning");
      await teacher.locator("#teacher-word-add").click();
      assert.equal(await teacher.locator("#teacher-word-term").inputValue(),"");
      assert.equal(await teacher.locator("#teacher-word-preview-card .word-photo").count(),0);
      await teacher.locator("#teacher-word-term").fill("Borrador a descartar");
      teacher.once("dialog",async dialog=>{assert.match(dialog.message(),/cambios sin guardar/);await dialog.accept();});
      await teacher.locator("#teacher-word-close").click();
      assert.equal(await teacher.locator("#teacher-word-editor:visible").count(),0);
      assert.ok(!db.state.byCourse.get(site.course).some(row=>row.words.term==="Borrador a descartar"));
      assert.equal(db.votes.get(revealed),5,"Word editing never deletes past votes");

      // Interchange file generated by AppNotas v1; teacher imports once and the other course reuses it.
      assert.equal(await student.locator("#lective-calendar:visible").count(),0);
      await teacher.clock.setFixedTime(new Date("2026-11-29T12:00:00Z"));
      await teacher.locator("#lective-calendar summary").click();
      if(site.name==="Bachillerato"){
        await teacher.locator("#lective-status").filter({hasText:"Importa el calendario"}).waitFor();
        const fixture={format:"palabra-del-dia-calendar",version:1,academicYear:"2026-2027",start:"2026-09-01",end:"2027-06-30",generatedAt:"2026-11-29T11:00:00Z",dates:{lat1:["2026-11-30","2026-12-01","2026-12-02"],lat4:["2026-12-01","2026-12-03"]}};
        teacher.once("dialog",async dialog=>{assert.match(dialog.message(),/Latín I: 3 días; Latín 4.º: 2 días/);await dialog.accept();});
        await teacher.locator("#lective-file").setInputFiles({name:"calendario-palabra-del-dia-2026-2027.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture))});
        await teacher.locator("#lective-status").filter({hasText:"Importado:"}).waitFor();
        await teacher.locator("#lective-import-status").filter({hasText:"Calendario guardado correctamente"}).waitFor();
        assert.deepEqual(db.state.calendar.lat1_dates,fixture.dates.lat1);
        assert.deepEqual(db.state.calendar.lat4_dates,fixture.dates.lat4);
      }else await teacher.locator("#lective-status").filter({hasText:"Importado:"}).waitFor();
      const forecastMetric=(label)=>teacher.locator("#lective-metrics .teacher-word-metric").filter({has:teacher.locator("span",{hasText:label})}).locator("strong");
      const expectedDays=site.name==="Bachillerato"?3:2;
      assert.equal(await forecastMetric("Días con palabras por explicar").textContent(),String(expectedDays));
      await teacher.locator("#lective-rate").fill("2");
      await teacher.locator("#lective-exclude").fill("2026-12-01");
      await teacher.locator("#lective-settings button[type=submit]").click();
      await teacher.waitForFunction(n=>[...document.querySelectorAll("#lective-metrics .teacher-word-metric")].some(x=>x.querySelector("span").textContent==="Palabras necesarias"&&x.querySelector("strong").textContent===String(n)),(expectedDays-1)*2);
      await teacher.locator("#lective-file").setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from('{"format":"wrong"}')});
      await teacher.locator("#lective-import-status").filter({hasText:"Calendario incompatible"}).waitFor();
      assert.equal(db.state.calendar.lat1_dates.length,3,"Invalid import must not overwrite the stored calendar");
      // Restore native appearance, retaining the exact dictionary and vote state.
      const beforeClassic=JSON.stringify(db.state.byCourse.get(site.course)),votesBeforeClassic=JSON.stringify([...db.votes]);
      for(const page of [teacher,student]){
        await page.evaluate(()=>{for(const dialog of document.querySelectorAll("dialog[open]"))dialog.close();document.querySelector("#student-accent-settings").open=true;});
        const picker=page.locator("#palabra-glass-style");
        await page.emulateMedia({reducedMotion:"reduce"});
        await page.waitForFunction(()=>matchMedia("(prefers-reduced-motion: reduce)").matches&&document.querySelectorAll("[data-schola-optics-canvas]").length===0);
        await picker.selectOption("auto");
        await page.waitForFunction(()=>document.documentElement.dataset.palabraStyleChoice==="auto"&&document.documentElement.dataset.palabraStyle==="classic");
        await picker.selectOption("classic");
        assert.equal(await page.locator("[data-schola-glass-active],[data-palabra-rim-clip],[data-palabra-motion],[data-palabra-gleam],[data-palabra-dialog-clip],[data-palabra-popup-clip],[data-palabra-popup-static],[data-palabra-field-glint],[data-palabra-card-glint],[data-palabra-card-arrival-clip],[data-palabra-card-arrival-static],[data-palabra-local-sweep],[data-palabra-command-glint],[data-palabra-rim-moving],[data-palabra-touch-clip],[data-palabra-touch-static]").count(),0);
      }
      assert.equal(JSON.stringify(db.state.byCourse.get(site.course)),beforeClassic);
      assert.equal(JSON.stringify([...db.votes]),votesBeforeClassic);
      assert.ok(errors.length===0,errors.join("\n"));
      console.log(site.name+": local optical shell, cached lazy load, native navigation, modal suspension, teacher/student regression and reversible appearance.");
      await teacherContext.close();
      await studentContext.close();
    }
    // Real-browser annual transition across both subjects, using an isolated mock.
    // Seed a vote on a still-published word: earlier regression votes were intentionally unpublished.
    for(const s of sites)db.votes.set(s.name+"-prior",4);
    const before=JSON.stringify(sites.map(s=>db.state.byCourse.get(s.course))),beforeVotes=JSON.stringify([...db.votes]);
    const setup=async(role,site)=>{
      const ctx=await browser.newContext(),page=await ctx.newPage();
      await page.addInitScript(role=>window.__testRole=role,role);
      await page.exposeFunction("__mockQuery",q=>db.query(q));
      await page.route("https://cdn.jsdelivr.net/**",route=>route.fulfill({status:200,contentType:"application/javascript",body:route.request().url().includes("supabase-js")?mockSdk:"window.QRCode=function(){};"}));
      await page.route("https://fonts.googleapis.com/**",route=>route.fulfill({status:200,contentType:"text/css",body:""}));
      await page.route("https://fonts.gstatic.com/**",route=>route.fulfill({status:204,body:""}));
      await page.goto("http://127.0.0.1:"+listen.port+site.route,{waitUntil:"domcontentloaded"});
      return {ctx,page};
    };
    const t=await setup("teacher",sites[0]),p=t.page;
    await p.locator("#academic-admin:visible").waitFor();
    await p.locator("#academic-manager summary").click();
    await p.locator("#academic-prepare:visible").waitFor();
    await p.locator("#academic-prepare").click();
    await p.locator("#academic-confirm:visible").waitFor();
    assert.equal(db.state.academicYears.length,1,"Preview does not write");
    await p.locator("#academic-cancel").click();
    assert.equal(db.state.academicYears.length,1,"Cancel does not create");
    await p.locator("#academic-prepare").click();
    await p.locator("#academic-confirm:visible").waitFor();
    p.once("dialog",d=>d.accept());
    await p.locator("#academic-confirm").click();
    await p.locator("#academic-activate:visible").waitFor();
    assert.equal(db.state.academicYears.find(y=>y.status==="current").academic_year,"2026-2027");
    assert.equal(JSON.stringify(sites.map(s=>db.state.byCourse.get(s.course))),before);
    await p.locator("#academic-refresh-prepared").click();
    await p.locator("#academic-confirm:visible").waitFor();
    p.once("dialog",d=>d.accept());await p.locator("#academic-confirm").click();
    await p.locator("#academic-status").filter({hasText:"Preparación actualizada"}).waitFor();
    await p.locator("#academic-activate").click();
    await p.locator("#academic-confirm:visible").waitFor();
    p.once("dialog",d=>d.accept());await p.locator("#academic-confirm").click();
    await p.locator(".course-identification").filter({hasText:"2027-2028"}).waitFor();
    await p.locator("#teacher-projection-open:visible").waitFor();
    assert.equal(await p.locator("#course-select option").count(),2);
    assert.ok(db.state.byCourse.get("2027-2028-lat1").every(r=>!r.explained));
    await p.locator("#course-select").selectOption(sites[0].course);
    await p.locator("#academic-archive-note:visible").waitFor();
    await p.locator("#cards .entry-preview").first().waitFor();
    assert.equal(await p.locator("#teacher-admin:visible").count(),0);
    assert.equal(await p.locator("#teacher-projection-open:visible").count(),0);
    await p.locator("#tab-ranking").click();
    await p.locator("#rank-list .rank-row").first().waitFor();
    assert.equal(JSON.stringify([...db.votes]),beforeVotes);
    await t.ctx.close();
    const st=await setup("student",sites[1]),sp=st.page;
    await sp.locator(".course-identification").filter({hasText:"2027-2028"}).waitFor();
    await sp.locator("#student-panel:visible").waitFor();
    assert.equal(await sp.locator("#student-proposals:visible").count(),0);
    await sp.locator("#course-select").selectOption(sites[1].course);
    await sp.locator("#academic-archive-note:visible").waitFor();
    await sp.locator("#cards .entry-preview").first().click();
    assert.equal(await sp.locator("#entry-dialog .stars button").count(),0);
    assert.equal(await sp.locator("#entry-dialog").textContent().then(x=>x.includes("votaciones cerradas")),true);
    assert.equal(JSON.stringify(sites.map(s=>db.state.byCourse.get(s.course))),before);
    assert.equal(JSON.stringify([...db.votes]),beforeVotes);
    await st.ctx.close();
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
