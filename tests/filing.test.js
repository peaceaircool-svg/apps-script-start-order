// Tests where reports are filed, with the real Code.gs and a pretend Drive and sheet. Run: node tests/filing.test.js
const fs=require('fs'),vm=require('vm'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'../service-report/Code.gs'),'utf8');
let bad=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(!c)bad++};
const HEAD=['Timestamp','DATE','SR No.','Date','Client','Contact','Serviced By','Photo Link','PDF Link'];
function world(){
  let id=0;const all={},props={},rows=[HEAD.slice()],log=[];
  const it=a=>{a=a.slice();return{hasNext:()=>a.length>0,next:()=>a.shift()}};
  const node=(name,dir,parent)=>{const n={id:'id'+(++id),name,dir,parent,trashed:false,getId:()=>n.id,getName:()=>n.name,getUrl:()=>'u/'+n.id,setName(x){n.name=x;return n},setTrashed(v){n.trashed=v},setSharing(){n.shared=true},
    moveTo(f){if(all.failMove)throw new Error('no');n.parent=f},getParents:()=>it(n.parent?[n.parent]:[]),
    kids:d=>Object.values(all).filter(k=>k&&k.parent===n&&!k.trashed&&k.dir===d),getFiles:()=>it(n.kids(false)),getFolders:()=>it(n.kids(true)),getFoldersByName:x=>it(n.kids(true).filter(k=>k.name===x)),
    createFolder:x=>node(x,true,n),createFile:b=>node(b.name,false,n)};all[n.id]=n;return n};
  const root=node('My Drive',true,null);
  let wide=rows[0].length;const sh={getMaxColumns:()=>wide,insertColumnsAfter:(c,n)=>{wide+=n},getLastRow:()=>rows.length,getLastColumn:()=>rows[0].length,appendRow:r=>rows.push(r),getRange:(r,c,h=1,w=1)=>{if(c+w-1>wide)throw new Error('outside the dimensions of the sheet');return{getValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>(rows[r-1+i]||[])[c-1+j]??'')),getDisplayValues(){return this.getValues().map(x=>x.map(String))},
    setValues(v){v.forEach((x,i)=>x.forEach((y,j)=>rows[r-1+i][c-1+j]=y));return this},setValue(v){rows[r-1][c-1]=v},setFontWeight(){return this}}}};
  const g={console:{log:x=>log.push(x),warn:x=>log.push(x)},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Session:{getScriptTimeZone:()=>'Asia/Kuching'},
    Utilities:{formatDate:(d,t,f)=>({yyMM:'2612','dd/MM/yyyy':'31/12/2026'}[f]||'31/12/2026 09:00'),newBlob:(b,t,name)=>({name,getAs(){return this},setName(x){this.name=x;return this}}),base64Decode:x=>x,getUuid:()=>'k'+(++id)},
    DriveApp:{getRootFolder:()=>root,getFolderById:i=>all[i],getFileById:i=>all[i],Access:{},Permission:{}},Drive:{Files:{update:(m,i)=>{if(all.failUpdate)throw new Error('x');all[i].name=m.name}}},
    SpreadsheetApp:{openById:()=>({getSheets:()=>[sh],getSheetByName:()=>null}),flush(){}},MailApp:{sendEmail(){}},
    PropertiesService:{getScriptProperties:()=>({getProperties:()=>({...props}),getProperty:k=>props[k]??null,setProperty:(k,v)=>props[k]=v,deleteProperty:k=>delete props[k]})}};
  vm.createContext(g);vm.runInContext(src,g);
  const tree=(n=root,p='')=>[...n.kids(true).flatMap(k=>[p+k.name+'/',...tree(k,p+k.name+'/')]),...n.kids(false).map(k=>p+k.name)];
  const base=()=>g.reportsRoot_();
  const old=(sr,client,tech,date,files)=>{const f=base().createFolder(sr+' - '+client);const made=files.map(n=>f.createFile({name:n}));const r=HEAD.map(()=>'');Object.entries({'SR No.':sr,Date:date,Client:client,'Serviced By':tech,'Photo Link':f.getUrl()}).forEach(([k,v])=>r[HEAD.indexOf(k)]=v);rows.push(r);return{f,made,r}};
  return{g,all,rows,log,tree,base,old,props,send:d=>g.submitReport({clientName:'A Client',servicedBy:'Tech',date:'31/12/2026',signatureBase64:'x',photos:[],work:[],...d})}}
const R='Service Reports/';
let w=world(),a=w.send({photos:[{base64:'p'}]});
ok('one PDF in the week folder, no loose pictures',w.tree().join('|')===[R,R+'2026-12-28 (28 Dec - 3 Jan)/',R+'2026-12-28 (28 Dec - 3 Jan)/SR2612-001 - A Client - Tech.pdf'].join('|'),w.tree());
w.send({date:'28/12/2026',servicedBy:'Other/Man'});w.send({date:'03/01/2027'});w.send({date:'04/01/2027'});w.send({date:'27/12/2026'});
ok('Monday to Sunday, across New Year',w.tree().filter(x=>/pdf$/.test(x)).map(x=>x.split('/')[1]).sort().join('|')==='2026-12-21 (21 Dec - 27 Dec)|2026-12-28 (28 Dec - 3 Jan)|2026-12-28 (28 Dec - 3 Jan)|2026-12-28 (28 Dec - 3 Jan)|2027-01-04 (4 Jan - 10 Jan)',w.tree());
ok('odd characters taken out of names',w.tree().some(x=>/SR2612-002 - A Client - Other Man\.pdf$/.test(x)),w.tree());
ok('photo link opens the PDF, blank without photos',w.rows[1][7]===w.rows[1][8]&&!!w.rows[1][7]&&w.rows[2][7]==='',w.rows[1]);
let e=w.send({editSr:a.srNo,editKey:a.editKey,clientName:'New Name',date:'04/01/2027'});
ok('edit: same file and link, new name and week, others untouched',e.sameLink&&w.tree().includes(R+'2027-01-04 (4 Jan - 10 Jan)/SR2612-001 - New Name - Tech.pdf')&&w.tree().filter(x=>/pdf$/.test(x)).length===5&&w.rows.length===6,w.tree());
w.all.failUpdate=1;e=w.send({editSr:a.srNo,editKey:a.editKey,clientName:'Third'});ok('edit when the file cannot be replaced: one new PDF, old one binned',!e.sameLink&&w.tree().filter(x=>/SR2612-001/.test(x)).join()===R+'2026-12-28 (28 Dec - 3 Jan)/SR2612-001 - Third - Tech.pdf',w.tree());
// tidy up the old way of filing
w=world();const o1=w.old('SR2612-003','Shop Sdn Bhd','Crew A','18/12/2026',['signature.png','photo_1.jpg','ServiceReport_SR2612-003_Shop Sdn Bhd.pdf']),o2=w.old('21220','Client Two','Crew B','14/12/2026',['signature.png','ServiceReport_21220_Client Two.pdf']),
 o3=w.old('SR2612-004','Extra','Crew A','31/12/2026',['signature.png','notes.docx','ServiceReport_SR2612-004_Extra.pdf']),o4=w.old('SR2612-006','NoPdf','Crew A','31/12/2026',['signature.png','photo_1.jpg']);
w.base().createFolder('Report Photos — send here').createFile({name:'Scanned_1.jpg'});w.base().createFile({name:'ServiceReport_1786973362309.pdf'});w.base().createFile({name:'Service Reports'});w.base().createFolder('SR2612-009 - Not in sheet').createFile({name:'ServiceReport_SR2612-009_x.pdf'});
w.g.organizeOldReports();let t=w.tree();
ok('old reports moved and renamed',t.includes(R+'2026-12-14 (14 Dec - 20 Dec)/SR2612-003 - Shop Sdn Bhd - Crew A.pdf')&&t.includes(R+'2026-12-14 (14 Dec - 20 Dec)/21220 - Client Two - Crew B.pdf'),t);
ok('their old folders and loose pictures binned, PDF kept',o1.f.trashed&&o1.made[0].trashed&&o1.made[1].trashed&&!o1.made[2].trashed&&!t.some(x=>/SR2612-003 - Shop Sdn Bhd\//.test(x)));
ok('sheet: photo link now opens the PDF, blank if no photo',o1.r[7]===o1.made[2].getUrl()&&o2.r[7]==='',[o1.r,o2.r]);
ok('folder with another file, without a PDF, or not in the sheet: untouched',[o3,o4].every(o=>!o.f.trashed&&o.made.every(f=>!f.trashed)&&o.r[7]===o.f.getUrl())&&t.includes(R+'SR2612-009 - Not in sheet/ServiceReport_SR2612-009_x.pdf')&&w.log.at(-1)==='Done. 2 reports moved, 3 left as they are.',w.log);
ok('scan folder and sheets untouched, first PDFs in Old files',t.includes(R+'Report Photos — send here/Scanned_1.jpg')&&t.includes(R+'Service Reports')&&t.includes(R+'Old files/ServiceReport_1786973362309.pdf'),t);
w.g.organizeOldReports();ok('running it twice changes nothing',w.tree().join()===t.join());
w=world();const o5=w.old('SR2612-001','Stuck','Crew A','18/12/2026',['signature.png','ServiceReport_SR2612-001_Stuck.pdf']);w.all.failMove=1;w.g.organizeOldReports();ok('PDF will not move: nothing binned',!o5.f.trashed&&o5.made.every(f=>!f.trashed));
// a report sent the old way before the update, edited after it
w=world();const o6=w.old('SR2612-005','Client Five','Crew A','31/12/2026',['signature.png','photo_1.jpg','ServiceReport_SR2612-005_Client Five.pdf']);w.props['edit_SR2612-005']=JSON.stringify({key:'K',folderId:o6.f.id,pdfId:o6.made[2].id,email:'',t:Date.now()});
e=w.send({editSr:'SR2612-005',editKey:'K',clientName:'Client Five',servicedBy:'Crew A'});ok('old report edited after the update: filed the new way',e.sameLink&&w.tree().join()===[R,R+'2026-12-28 (28 Dec - 3 Jan)/',R+'2026-12-28 (28 Dec - 3 Jan)/SR2612-005 - Client Five - Crew A.pdf'].join(),w.tree());
console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
