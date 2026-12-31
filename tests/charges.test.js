// Tests the charges, the unfinished report kept on the phone and the remembered technician. Made-up prices only.
// Run: node tests/charges.test.js
const fs=require('fs'),vm=require('vm'),path=require('path'),{chromium}=require('playwright');
const DIR=path.join(__dirname,'../service-report/'),SHOTS=__dirname+'/shots/';fs.mkdirSync(SHOTS,{recursive:true});
let bad=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(!c)bad++};
const RATES=[['Group','Item','Per','Price (RM)'],['Servicing','Test unit A','unit',80.5],['Servicing','Test unit B','unit','RM 1,200.00'],['Servicing','No price yet','unit',''],['Installation','Test pipe','foot',0.1],['','Test <b>other</b>','',50],['','Case by case','','ask'],['','Negative','',-5]];
(async()=>{
 const b=await chromium.launch(),errs=[];
 function server(rates){
  const rows=[['SR No.','Client']],props={},st={sent:[],html:''};let id=0;const node=n=>({n,getId:()=>'f'+n,getUrl:()=>'u/'+n,getName:()=>n,setSharing(){},createFile:x=>node(x.n),createFolder:node,getFoldersByName:()=>({hasNext:()=>false}),getParents:()=>({hasNext:()=>false}),moveTo(){}});
  const sheet=(rs,wide=rs[0].length)=>({getMaxColumns:()=>wide,insertColumnsAfter:(c,n)=>{wide+=n},getLastRow:()=>rs.length,getLastColumn:()=>rs[0].length,appendRow:r=>rs.push(r),getRange:(r,c,h=1,w=1)=>{if(c+w-1>wide)throw new Error('outside the dimensions of the sheet');return{getValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>(rs[r-1+i]||[])[c-1+j]??'')),getDisplayValues(){return this.getValues().map(x=>x.map(String))},setValues(v){v.forEach((x,i)=>x.forEach((y,j)=>rs[r-1+i][c-1+j]=y));return this},setValue(v){rs[r-1][c-1]=v},setFontWeight(){return this}}}});
  const main=sheet(rows),g={console,LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Session:{getScriptTimeZone:()=>'Asia/Kuching'},Utilities:{formatDate:(d,t,f)=>f==='yyMM'?'2612':'31/12/2026 09:00',newBlob:(h)=>{st.html=h;return{getAs(){return this},setName(x){this.n=x;return this}}},getUuid:()=>'k'+(++id)},
   DriveApp:{getRootFolder:()=>node('root'),getFileById:i=>node(i.slice(1)),Access:{},Permission:{}},Drive:{Files:{update(){}}},SpreadsheetApp:{openById:()=>({getSheets:()=>[main],getSheetByName:n=>n==='Rates'&&rates?sheet(rates):null}),flush(){}},MailApp:{sendEmail(){}},
   PropertiesService:{getScriptProperties:()=>({getProperties:()=>({...props}),getProperty:k=>props[k]??null,setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]})}};
  vm.createContext(g);vm.runInContext(fs.readFileSync(DIR+'Code.gs','utf8'),g);
  return{g,rows,st,row:i=>Object.fromEntries(rows[0].map((h,j)=>[h,rows[i][j]]))}}
 async function open(S,w=390){
  const ctx=await b.newContext({viewport:{width:w,height:844},hasTouch:true,timezoneId:'Asia/Kuching'}),p=await ctx.newPage();p.setDefaultTimeout(4000);p.on('pageerror',e=>errs.push(e.message));
  await p.exposeFunction('srv',(f,d)=>{try{if(d&&S.lose){S.g.submitReport(d);S.lose=false;return{err:'Connection lost'}}return{ok:JSON.parse(JSON.stringify(d?S.g[f](d):S.g[f]()))}}catch(e){return{err:e.message}}});
  await p.addInitScript(()=>{const call=(s,f,n)=>d=>{window.srv(n,d).then(r=>r.err?f(new Error(r.err)):s(r.ok))};const mk=(s,f)=>({withSuccessHandler:x=>mk(x,f),withFailureHandler:x=>mk(s,x),submitReport:call(s,f,'submitReport'),getRates:call(s,f,'getRates')});window.google={script:{run:mk(),history:{replace(){}},url:{getLocation(cb){cb({hash:location.hash})}}}}});
  await p.route('http://app/**',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(DIR+'Index.html','utf8').replace(/<\?= companyName \?>/g,'Peace').replace(/<\?=.*?\?>/g,'x')}));
  await p.goto('http://app/');await p.waitForTimeout(150);return p}
 const sign=async p=>{await p.locator('#sigPad').scrollIntoViewIfNeeded();const q=await p.locator('#sigPad').boundingBox();await p.mouse.move(q.x+20,q.y+20);await p.mouse.down();await p.mouse.move(q.x+120,q.y+70,{steps:4});await p.mouse.up()};
 const tick=(p,t)=>p.locator('#rates label',{hasText:t}).locator('input').check();
 let S=server(RATES),p=await open(S);
 ok('only lines with a real price are shown',(await p.locator('#rates .rt').allTextContents()).join('|')==='Test unit ARM 80.50 / unit|Test unit BRM 1,200.00 / unit|Test pipeRM 0.10 / foot|Test <b>other</b>RM 50.00',await p.locator('#rates .rt').allTextContents());
 ok('no total before anything is ticked',!await p.isVisible('#rateEnd'));
 await p.fill('#clientName','Test Client');await p.fill('#servicedBy','Crew One');await p.check('#it1');
 await tick(p,'Test unit A');await p.click('[aria-label="One more, Test unit A"]');await tick(p,'Test pipe');await p.fill('[aria-label="How many, Test pipe"]','23');
 ok('total adds up to the sen',await p.textContent('#rateTotal b')==='RM 163.30',await p.textContent('#rateTotal b'));
 await sign(p);await p.click('#submitBtn');ok('asks what the customer said',/customer said/.test(await p.textContent('#status'))&&S.rows.length===1);
 await p.click('#payment [data-v="Pay later"]');await p.locator('#rateCard').screenshot({path:SHOTS+'charges.png'});
 // page closes before sending
 await p.waitForTimeout(400);await p.reload();await p.waitForTimeout(200);
 ok('unfinished report offered after a reload',await p.isVisible('#draftCard')&&/Test Client/.test(await p.textContent('#draftText')));await p.screenshot({path:SHOTS+'draft.png'});
 await p.click('#draftGo');
 ok('everything typed is back',await p.inputValue('#clientName')==='Test Client'&&await p.inputValue('#servicedBy')==='Crew One'&&await p.isChecked('#it1')&&await p.textContent('#rateTotal b')==='RM 163.30'&&await p.getAttribute('#payment [data-v="Pay later"]','aria-pressed')==='true');
 await p.click('#submitBtn');ok('signature is asked for again',/sign/.test(await p.textContent('#status')));
 await sign(p);S.lose=true;await p.click('#submitBtn');await p.waitForFunction(()=>/Connection lost/.test(document.querySelector('#status').textContent));
 await p.reload();await p.waitForTimeout(200);await p.click('#draftGo');await sign(p);await p.click('#submitBtn');await p.waitForSelector('#doneWrap',{state:'visible'});
 ok('reply lost, page closed, sent again: one report',S.rows.length===2,S.rows.length);
 const r=S.row(1);ok('sheet has the charges, total and answer',r.Charges==='Servicing: Test unit A x 2 = RM 161.00\nInstallation: Test pipe x 23 = RM 2.30'&&r['Total (RM)']===163.3&&r.Payment==='Pay later',r);
 ok('PDF shows them',/RM 163\.30/.test(S.st.html)&&/customer: pay later/.test(S.st.html));fs.writeFileSync(SHOTS+'report.html',S.st.html);
 // change the answer afterwards
 await p.click('#editBtn');for(const t of['Test unit A','Test pipe'])await p.locator('#rates label',{hasText:t}).locator('input').uncheck();await p.click('#submitBtn');await p.waitForSelector('#doneWrap',{state:'visible'});
 ok('charges taken off in an edit: cleared everywhere',S.row(1).Charges===''&&S.row(1)['Total (RM)']===''&&S.row(1).Payment===''&&!/Charges/.test(S.st.html)&&S.rows.length===2,S.row(1));
 await p.reload();await p.waitForTimeout(200);
 ok('next report: empty, nothing unfinished, same technician',!await p.isVisible('#draftCard')&&await p.inputValue('#clientName')===''&&await p.inputValue('#servicedBy')==='Crew One');
 await p.waitForTimeout(400);await p.evaluate(()=>document.querySelector('#remarks').click());await p.waitForTimeout(400);await p.reload();ok('an untouched form is not kept',!await p.isVisible('#draftCard'));
 const job=Buffer.from(JSON.stringify({clientName:'Job Client',servicedBy:'Crew Two'})).toString('base64');await p.goto('about:blank');await p.goto('http://app/#job='+job);await p.waitForTimeout(200);
 ok('crew job sheet still wins over the remembered name',await p.inputValue('#servicedBy')==='Crew Two'&&await p.inputValue('#clientName')==='Job Client',await p.inputValue('#servicedBy'));
 await p.fill('#clientName','Dropped');await p.waitForTimeout(400);await p.goto('about:blank');await p.goto('http://app/');await p.waitForTimeout(200);await p.click('#draftDrop');await p.reload();ok('Start new throws the unfinished one away',!await p.isVisible('#draftCard')&&await p.inputValue('#clientName')==='');
 await p.fill('#clientName','Old');await p.waitForTimeout(400);await p.evaluate(()=>{const d=JSON.parse(localStorage.sr_draft);d.t-=9e7;localStorage.sr_draft=JSON.stringify(d)});await p.evaluate(()=>document.querySelector('#formWrap').style.display='none');await p.reload();ok('after a day it is gone',!await p.isVisible('#draftCard')&&await p.evaluate(()=>!localStorage.sr_draft));
 for(const[n,x]of[['no Rates tab',null],['Rates tab without prices',[RATES[0],RATES[3]]]]){const q=server(x);p=await open(q);await p.fill('#clientName','A');await p.fill('#servicedBy','B');await p.check('#it1');await sign(p);await p.click('#submitBtn');await p.waitForSelector('#doneWrap',{state:'visible'});ok(n+': no charges part, form works as before',!await p.evaluate(()=>document.querySelector('#rateCard').style.display!=='none')&&q.rows.length===2)}
 const c=server(RATES).g.charges_({charges:[{item:'x',price:'abc',qty:2},{item:'y',price:10,qty:-3},{item:'z',price:10,qty:1e9},null],payment:'free'});ok('odd values sent to the server are dropped or limited',c.lines.length===1&&c.total===9990&&c.payment==='',c);
 p=await open(server(RATES),320);await tick(p,'Test unit B');ok('fits a small phone',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 p=await open(server(null));const im=n=>`<img src='data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="960" height="1280"><rect width="960" height="1280" fill="#9ab"/></svg>')}' style='width:310px;margin:4px;border:1px solid #ccc'>`;
 await p.setContent(fs.readFileSync(SHOTS+'report.html','utf8').replace('</body>','<div>'+im()+im()+im()+'</div></body>'));await p.pdf({path:SHOTS+'report.pdf',format:'A4',margin:{top:'15mm',bottom:'15mm',left:'15mm',right:'15mm'}});
 ok('no page errors',!errs.length,errs);await b.close();console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
