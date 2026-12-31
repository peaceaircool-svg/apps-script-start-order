// Tests the three scan buttons with the real form and Code.gs and a pretend Drive. Run: node tests/scan.test.js
const fs=require('fs'),vm=require('vm'),path=require('path'),{chromium}=require('playwright');
const DIR=path.join(__dirname,'../service-report/');const SHOTS=__dirname+'/shots/';fs.mkdirSync(SHOTS,{recursive:true});
const FOLDER=/SCAN_FOLDER_ID = "(.+?)"/.exec(fs.readFileSync(DIR+'Code.gs','utf8'))[1];
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
const img=n=>({name:n,mimeType:'image/png',buffer:PNG}),pdf=(n,size=9)=>({name:n,mimeType:'application/pdf',buffer:Buffer.alloc(size,65)});
let bad=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(!c)bad++};
(async()=>{
 const b=await chromium.launch(),errs=[];
 async function open(w=390){
  const saved=[],cache={},st={mode:''};
  const g={console,Session:{getScriptTimeZone:()=>'Asia/Kuching'},LockService:{},CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v})},
   Utilities:{formatDate:()=>'20261231-083000',base64Decode:x=>Buffer.from(x,'base64'),newBlob:(d,type,name)=>({d,type,name})},DriveApp:{getFolderById:id=>({createFile:f=>saved.push({...f,id})})}};
  vm.createContext(g);vm.runInContext(fs.readFileSync(DIR+'Code.gs','utf8'),g);
  const p=await(await b.newContext({viewport:{width:w,height:844},timezoneId:'Asia/Kuching'})).newPage();p.setDefaultTimeout(4000);p.on('pageerror',e=>errs.push(e.message));p.saved=saved;p.st=st;
  await p.exposeFunction('srv',async d=>{if(st.mode==='offline'){st.mode='';return{err:'Connection lost'}}await new Promise(r=>setTimeout(r,120));let r;try{r={ok:g.uploadScans(d)}}catch(e){r={err:e.message}}if(st.mode==='lose'){st.mode='';return{err:'Connection lost'}}return r});
  await p.addInitScript(()=>{const mk=(s,f)=>({withSuccessHandler:x=>mk(x,f),withFailureHandler:x=>mk(s,x),uploadScans:d=>{window.srv(d).then(r=>r.err?f(new Error(r.err)):s(r.ok))}});window.google={script:{run:mk(),history:{replace(){}},url:{getLocation(){}}}}});
  await p.route('http://app/',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(DIR+'Index.html','utf8').replace(/<\?= companyName \?>/g,'Peace').replace(/<\?=.*?\?>/g,'x')}));
  await p.goto('http://app/');return p}
 const msg=p=>p.textContent('#scanMsg'),done=p=>p.waitForSelector('#scanMsg.ok, #scanMsg.bad');
 let p=await open();await p.screenshot({path:SHOTS+'scan1.png'});
 for(const[id,end,name]of[['#scanSr','-1','Service report'],['#scanDo','-1-DO','DO'],['#scanLg','-1-LG','LG delivery order']]){
  await p.setInputFiles(id,img('a.png'));
  if(id==='#scanLg'){await p.waitForSelector('#scanMsg.busy');ok('buttons hidden while uploading',!await p.isVisible('#scanPick'));}
  await done(p);const f=p.saved.at(-1);
  ok(name+': one press, saved to the scan folder',f.name==='Scanned_20261231-083000'+end+'.jpg'&&f.id===FOLDER&&f.type==='image/jpeg'&&(await msg(p)).includes(name+' uploaded (1 page)'),[f&&f.name,await msg(p)]);
  ok('   form hidden, can scan another',!await p.isVisible('#clientName')&&!await p.isVisible('#submitBtn')&&await p.isVisible('#scanPick'))}
 ok('three files only',p.saved.length===3);await p.screenshot({path:SHOTS+'scan2.png'});
 await p.click('#scanForm');ok('form can be opened again',await p.isVisible('#submitBtn')&&await msg(p)===''&&!await p.isVisible('#scanForm'));
 p=await open();await p.fill('#clientName','Half typed');await p.setInputFiles('#scanLg',[img('a.png'),pdf('b.pdf')]);await done(p);await p.click('#scanForm');
 ok('two pages, photo and PDF',p.saved.map(f=>f.name).join()==='Scanned_20261231-083000-1-LG.jpg,Scanned_20261231-083000-2-LG.pdf',p.saved.map(f=>f.name));ok('half-typed form kept',await p.inputValue('#clientName')==='Half typed');
 p=await open();p.st.mode='offline';await p.setInputFiles('#scanDo',img('a.png'));await done(p);ok('no signal: says so',/was not uploaded/.test(await msg(p))&&p.saved.length===0,await msg(p));await p.screenshot({path:SHOTS+'scan3.png'});
 await p.click('#scanRetry');await p.waitForSelector('#scanMsg.ok');ok('Try again works without rescanning',p.saved.length===1&&!await p.isVisible('#scanRetry'));
 p=await open();p.st.mode='lose';await p.setInputFiles('#scanDo',img('a.png'));await done(p);await p.click('#scanRetry');await p.waitForSelector('#scanMsg.ok');ok('reply lost, tried again: saved once',p.saved.length===1,p.saved.length);
 p=await open();await p.setInputFiles('#scanSr',{name:'x.heic',mimeType:'image/heic',buffer:Buffer.from('xx')});await done(p);ok('unreadable photo named',/x\.heic" could not be read/.test(await msg(p))&&!p.saved.length,await msg(p));
 await p.setInputFiles('#scanSr',pdf('big.pdf',8000001));await p.waitForFunction(()=>/too big/.test(document.querySelector('#scanMsg').textContent));ok('big PDF refused',!p.saved.length);
 await p.setInputFiles('#scanSr',Array.from({length:11},(_,i)=>img(i+'.png')));ok('11 pages: nothing dropped silently',/up to 10/.test(await msg(p))&&!p.saved.length);
 p=await open(320);ok('fits a small phone',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 ok('no page errors',!errs.length,errs);await b.close();console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
