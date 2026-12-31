// Runs the real form and Code.gs in a browser with pretend Google services and prints what gets recorded. Run: node tests/service-report.test.js
const fs=require('fs'),vm=require('vm'),{chromium}=require('playwright');
const DIR=require('path').join(__dirname,'../service-report/');
const HEAD=['SR No.','Date','Client','Contact','Address','Person In Charge','Service Performed','Capacity','Qty','Serviced By','Remarks','Photo Link','Client Email','Time In','Time Out','PDF Link','Submitted At'];
function cell(v){ if(typeof v!=='string')return v; if(v[0]==="'")return v.slice(1); if(/^\+?\d+$/.test(v))return Number(v); if(/^\d{1,2}\/\d{1,2}$/.test(v))return 'DATE('+v+')'; if(v[0]==='=')return 'FORMULA('+v+')'; return v; }
function server(file,opt){
  const rows=[HEAD.slice()],props={},mails=[]; let id=0; const files={};
  const mkFile=n=>{const f={id:'f'+(++id),n,getId:()=>f.id,getUrl:()=>'u/'+f.id,getName:()=>f.n,setTrashed(){},setSharing(){},setName(x){f.n=x},createFile:b=>mkFile(b.n),createFolder:mkFile,getFiles:()=>({hasNext:()=>false}),getParents:()=>({hasNext:()=>false}),moveTo(){},getFoldersByName:()=>({hasNext:()=>false})};files[f.id]=f;return f};
  const blob=n=>({n,getAs(){return this},setName(x){this.n=x;return this}});
  let wide=rows[0].length;const sh={getMaxColumns:()=>wide,insertColumnsAfter:(c,n)=>{wide+=n},getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,appendRow:r=>rows.push(r.map(cell)),
    getRange:(r,c,h=1,w=1)=>{if(c+w-1>wide)throw new Error('outside the dimensions of the sheet');return{getValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>(rows[r-1+i]||[])[c-1+j]??'')),getDisplayValues(){return this.getValues().map(x=>x.map(String))},
      setValues(v){v.forEach((x,i)=>x.forEach((y,j)=>rows[r-1+i][c-1+j]=cell(y)));return this},setValue(v){rows[r-1][c-1]=cell(v)},setFontWeight(){return this}}}};
  const P={getProperties:()=>({...props}),getProperty:k=>props[k]??null,setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]};
  const g={console:{warn(){},log(){}},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Session:{getScriptTimeZone:()=>'Asia/Kuching'},
    Utilities:{formatDate:(d,t,f)=>f==='yyMM'?'2612':'30/12/2026 07:31',newBlob:(a,b,n)=>blob(n),base64Decode:x=>x,getUuid:()=>'k'+(++id)},
    DriveApp:{getRootFolder:()=>mkFile('root'),getFolderById:i=>files[i],getFileById:i=>files[i],Access:{},Permission:{}},Drive:{Files:{update(){}}},
    SpreadsheetApp:{openById:()=>({getSheets:()=>[sh]}),flush(){}},PropertiesService:{getScriptProperties:()=>P},
    MailApp:{sendEmail(m){if(opt.mailFail)throw new Error('Service invoked too many times for one day: email');mails.push(m)}}};
  vm.createContext(g);vm.runInContext(fs.readFileSync(file,'utf8'),g);
  return{rows,mails,call:d=>g.submitReport(JSON.parse(JSON.stringify(d))),row:i=>Object.fromEntries(rows[0].map((h,j)=>[h,rows[i][j]]))};
}
(async()=>{
 const b=await chromium.launch();
 for(const [name,gs,html] of [['service report form',DIR+'Code.gs',DIR+'Index.html']]){
  console.log('\n== '+name);
  const open=async(opt)=>{
    const S=server(gs,opt),ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,timezoneId:'Asia/Kuching'}),p=await ctx.newPage();
    p.S=S;p.dialogs=[];p.on('dialog',d=>{p.dialogs.push(d.message());opt.dismiss?d.dismiss():d.accept()});p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
    await p.clock.setFixedTime(new Date('2026-12-29T23:30:00Z')); // 07:30 on 30 Dec in Kuching
    let lose=opt.loseReply;
    await p.exposeFunction('srv',d=>{const r=(()=>{try{return{ok:S.call(d)}}catch(e){return{err:e.message}}})();if(lose){lose=false;return{err:'Connection lost'}}return r});
    await p.addInitScript(()=>{const mk=(s,f)=>({withSuccessHandler:x=>mk(x,f),withFailureHandler:x=>mk(s,x),submitReport:d=>window.srv(d).then(r=>r.err?f(new Error(r.err)):s(r.ok))});window.google={script:{run:mk(),history:{replace(){}},url:{getLocation(){}}}}});
    await p.route('http://app/',r=>r.fulfill({contentType:'text/html',body:fs.readFileSync(html,'utf8').replace(/<\?= companyName \?>/g,'Peace').replace(/<\?=.*?\?>/g,'x')}));
    await p.goto('http://app/');return p};
  const fill=async(p,x={})=>{
    await p.fill('#clientName','Test');await p.fill('#contact',x.contact||'0123456789');await p.fill('#address',x.address||'3/4');await p.fill('#servicedBy','Crew');
    if(x.email)await p.fill('#email',x.email);
    if(x.times){await p.fill('#timeIn',x.times[0]);await p.fill('#timeOut',x.times[1])}
    await p.check('#it1');await p.check('#it5');
    await p.click('[data-k="parts.pcb"][data-d="1"]');await p.click('[data-k="parts.fan"][data-d="1"]');await p.click('[data-k="parts.fan"][data-d="1"]');
    await p.check('#it6');await p.fill('#t-lines-0-mats-copper-6','17 ft');
    const box=await p.locator('#sigPad').boundingBox();await p.locator('#sigPad').scrollIntoViewIfNeeded();const bb=await p.locator('#sigPad').boundingBox();
    await p.mouse.move(bb.x+20,bb.y+20);await p.mouse.down();await p.mouse.move(bb.x+120,bb.y+90,{steps:5});await p.mouse.up()};
  const send=async p=>{await p.click('#submitBtn');await p.waitForTimeout(400)};
  let p=await open({});
  console.log('date shown at 7:30am 30 Dec:',await p.inputValue('#date'));
  await fill(p);await send(p);
  const r=p.S.row(1);console.log('contact:',JSON.stringify(r.Contact),'| address:',JSON.stringify(r.Address),'| qty:',r.Qty);
  console.log('new columns:',JSON.stringify(Object.fromEntries(Object.entries(r).slice(17))),'| first 17 headings kept:',p.S.rows[0].slice(0,17).join()===HEAD.join());
  // edit keeps one row
  await p.click('#editBtn');await p.fill('#remarks','changed');await send(p);
  console.log('after edit: rows',p.S.rows.length-1,'| remarks',p.S.row(1).Remarks,'| title',await p.textContent('#doneTitle'),'| page errors',p.errs.length);
  p=await open({mailFail:true});await fill(p,{email:'a@b.com'});await send(p);
  console.log('email fails, first press ->',(await p.isVisible('#doneWrap'))?await p.textContent('#doneText'):await p.textContent('#status'));
  if(await p.isVisible('#submitBtn'))await send(p);
  console.log('   reports recorded:',p.S.rows.length-1);
  p=await open({loseReply:true});await fill(p,{email:'a@b.com'});await send(p);await send(p);
  console.log('reply lost, pressed twice -> reports recorded:',p.S.rows.length-1,'| emails:',p.S.mails.length);
  p=await open({dismiss:true});await fill(p,{times:['14:15','03:15']});await send(p);
  console.log('14:15 to 03:15 -> recorded:',p.S.rows.length-1,'| asked:',JSON.stringify(p.dialogs));
  p=await open({});await fill(p);await p.setInputFiles('#photos',{name:'bad.heic',mimeType:'image/heic',buffer:Buffer.from('xx')});await p.waitForTimeout(200);await send(p);
  console.log('unreadable photo -> warned:',JSON.stringify(p.dialogs),'| recorded:',p.S.rows.length-1);
  p=await open({});await fill(p,{email:'abc'});await send(p);console.log('email "abc" -> recorded:',p.S.rows.length-1,'|',await p.textContent('#status'));
 }
 await b.close();
})();
