// Runs the stock page with a pretend database and made-up stock, mostly the Transfer tab. Run: node tests/stock-page.test.js
const {chromium}=require('playwright');const fs=require('fs');
const file=process.argv[2]||'../stock-page/index.html';require('fs').mkdirSync(__dirname+'/shots',{recursive:true});const url='http://stock.test/';
const T0=Date.now()-3600e3;let D,pages=[],failNext=null,auto=0;
const reset=()=>{D={
'catalog/ac':{title:'Wall-mounted aircon',order:1,groups:[{g:'Panasonic',unit:'sets',items:[['CS/CU-PN9WKH','PN 1.0 HP','',''],['CS/CU-PN12WKH','PN 1.5 HP','',''],['X<b>1','Odd <img src=x onerror=window.pwn=1>','','']]}]},
'catalog/ins':{title:'Insulation',order:2,groups:[{g:'Pipe',unit:'boxes',items:[['0916','5/8 × 3/8','',''],['0919','3/4 × 3/8','','']]}]},
'levels/pro':{items:{'CS-CU-PN9WKH':{par:20,min:null}}},'levels/all':{items:{'0916':{par:30,min:null}}},
'stock/peace':{items:{'CS-CU-PN9WKH':{q:98,at:T0,by:'u1',kind:'count'},'CS-CU-PN12WKH':{q:3,at:T0,by:'u1',kind:'count'},'0916':{q:10,at:T0,by:'u1'}}},
'stock/pro':{items:{'CS-CU-PN9WKH':{q:15,at:T0,by:'u1',kind:'count'},'0916':{q:20,at:T0,by:'u1',kind:'count'}}},
'log/old1':{loc:'peace',to:'pro',at:T0-9e7,by:'u1',type:'xfer',n:1,items:{'0916':2}},
'log/c1':{loc:'peace',at:T0,by:'u1',type:'count',n:1,items:{'0916':10}}}};
const merge=(a,b)=>{for(const k in b){if(b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])){a[k]=a[k]&&typeof a[k]==='object'?a[k]:{};merge(a[k],b[k])}else a[k]=b[k]}return a};
const push=async()=>{for(const p of pages)await p.evaluate(d=>window.__push(d),D)};
async function op(o,path,data){if(failNext&&failNext(o,path)){failNext=null;const e='unavailable';return{err:e}}
 if(o==='get')return{v:D[path]?JSON.parse(JSON.stringify(D[path])):null};
 if(o==='update'){if(!D[path])return{err:'invalid_argument'};merge(D[path],data)}else if(o==='set')D[path]=data;else if(o==='del')delete D[path];else if(o==='add'){const id='n'+(++auto);D[path+'/'+id]=data;await push();return{v:id}}
 await push();return{v:1}}
const shim=(d,ro)=>{let cur=d;const subs=[];window.__push=x=>{cur=x;subs.forEach(f=>f())};
 const call=async(o,p,v)=>{const r=await window.__op(o,p,v);if(r.err){const e=new Error(r.err);e.code=r.err;throw e}return r.v};
 const doc=p=>({id:p.split('/').pop(),get:async()=>{const v=await call('get',p);return{exists:!!v,data:()=>v||undefined}},update:v=>call('update',p,v),set:v=>call('set',p,v),delete:()=>call('del',p)});
 const q=(c,f)=>({where:(k,o,v)=>q(c,x=>f(x)&&x[k]===v),orderBy:()=>q(c,f),limit:()=>q(c,f),add:async v=>doc(c+'/'+await call('add',c,v)),onSnapshot:cb=>{const go=()=>cb({metadata:{},docs:Object.entries(cur).filter(([k,v])=>k.split('/')[0]===c&&f(v)).sort((a,b)=>(b[1].at||0)-(a[1].at||0)).map(([k,v])=>({id:k.split('/')[1],data:()=>JSON.parse(JSON.stringify(v))}))});subs.push(go);setTimeout(go,0)}});
 const db={doc,collection:c=>q(c,()=>true)};
 const user={canEdit:async()=>!ro,id:async()=>'u1',can:async()=>!ro,profiles:async l=>Object.fromEntries(l.map(i=>[i,{name:'Tester'}]))};
 window.claude={use:async n=>n==='db'?db:n==='user'?user:null}};
let bad=0;const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(!c)bad++};
(async()=>{const b=await chromium.launch();const errs=[];
 async function phone(loc,ro,w=390){const c=await b.newContext({viewport:{width:w,height:844},deviceScaleFactor:1});await c.route('**/*',r=>r.request().url()===url?r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync(__dirname+'/'+file)}):r.abort());const p=await c.newPage();p.setDefaultTimeout(4000);p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{errs.push('native dialog');d.dismiss()});
  await p.exposeFunction('__op',op);await p.addInitScript(l=>{if(!localStorage.getItem('pgstock:loc'))localStorage.setItem('pgstock:loc',JSON.stringify(l))},loc);await p.addInitScript(`(${shim})(${JSON.stringify(D)},${!!ro})`);await p.goto(url+'#transfer');await p.waitForSelector('.row');pages.push(p);return p}
 const stop=async()=>{for(const p of pages)await p.context().close();pages=[]};
 const q=(l,i)=>D['stock/'+l].items[i]?.q,holds=()=>Object.entries(D).filter(([k,v])=>v.st),toastT=p=>p.textContent('#toast span');
 const send=async(p,m,to='pro')=>{await p.selectOption('#x-dest',to);for(const[id,n]of Object.entries(m)){const el=p.locator('#q-'+id);if(!await el.count())await p.click(`[data-ccat="${id[0]==='0'?'ins':'ac'}"]`);await p.fill('#q-'+id,String(n))}await p.click('#c-submit');};
 // 1 send, hold
 reset();let A=await phone('peace'),B=await phone('pro');
 await send(A,{'CS-CU-PN9WKH':5,'CS-CU-PN12WKH':2});await A.screenshot({path:__dirname+'/shots/s1.png'});await A.click('#dlg-ok');await A.waitForTimeout(150);
 ok('send: off sender, not at receiver',q('peace','CS-CU-PN9WKH')===93&&q('peace','CS-CU-PN12WKH')===1&&q('pro','CS-CU-PN9WKH')===15&&!q('pro','CS-CU-PN12WKH'),D);
 ok('badge not clipped',await B.evaluate(()=>{const a=document.querySelector('a[href="#transfer"]').getBoundingClientRect(),t=document.querySelector('#t-xn').getBoundingClientRect(),n=document.querySelector('a[href="#reorder"]').getBoundingClientRect();return t.right<=a.right+.5&&a.right<=n.left+3}));ok('badge on receiver only',await B.isVisible('#t-xn')&&await B.textContent('#t-xn')==='1'&&!await A.isVisible('#t-xn'));
 ok('sender sees waiting',/Waiting for Pro Shop to tick/.test(await A.textContent('#x-hold')));await A.screenshot({path:__dirname+'/shots/s2.png'});
 ok('confirm disabled until ticked',await B.isDisabled('[data-hok]'));
 // 2 partial + short, one ticked
 await B.check('[id$="-CS-CU-PN9WKH"][type=checkbox]');await B.fill('.hr.on [data-rq]','9');ok('too many flagged',await B.locator('[data-rq].bad').count()===1);
 await B.click('[data-hok]');await B.waitForTimeout(100);ok('too many refused',q('pro','CS-CU-PN9WKH')===15&&/only 5/.test(await toastT(B)),await toastT(B));
 await B.fill('.hr.on [data-rq]','4');await B.screenshot({path:__dirname+'/shots/s3.png'});
 await B.reload();await B.waitForSelector('.row');await push();await B.waitForSelector('.hr.on',{timeout:1500}).catch(async e=>{console.log('DBG',await B.evaluate(()=>JSON.stringify({ls:{...localStorage},hash:location.hash,xh:document.querySelector('#x-hold').outerHTML.slice(0,900),err:document.querySelector('#err').textContent})),JSON.stringify(holds()));throw e});ok('ticks survive reload',await B.inputValue('.hr.on [data-rq]')==='4');await push();
 await B.click('[data-hok]');await B.waitForTimeout(150);
 let h=holds()[0][1];ok('partial receive',q('pro','CS-CU-PN9WKH')===19&&h.st==='hold'&&h.got['CS-CU-PN9WKH']===4,h);
 ok('rest still listed',/still to come/.test(await B.textContent('#x-hold'))&&/sent 1 set/.test(await B.textContent('#x-hold')),await B.textContent('#x-hold'));
 // undo
 await B.click('#toast button');await B.waitForTimeout(200);h=holds()[0][1];ok('undo receive',q('pro','CS-CU-PN9WKH')===15&&h.st==='hold'&&!h.got['CS-CU-PN9WKH'],[h,q('pro','CS-CU-PN9WKH')]);
 // all
 await B.click('[data-hall]');for(const e of await B.locator('[data-rq]').all())console.log('   qty',await e.inputValue());
 if(await B.inputValue('[id^=rq][id$="PN9WKH"]')!=='5')await B.fill('[id^=rq][id$="PN9WKH"]','5');
 await B.click('[data-hok]');await B.waitForTimeout(150);h=holds()[0][1];ok('receive all',h.st==='done'&&q('pro','CS-CU-PN9WKH')===20&&q('pro','CS-CU-PN12WKH')===2&&h.gotAt&&h.gotBy==='u1',[h,D['stock/pro']]);
 ok('gone from both lists, badge off',!await A.isVisible('#x-hold')&&!await B.isVisible('#t-xn'));
 await B.click('a[href="#history"]');await B.waitForTimeout(80);ok('history',/Received/.test(await B.textContent('#h-list'))&&/5 received/.test(await B.textContent('#h-list')),await B.textContent('#h-list'));await B.locator('#h-list summary').first().click();await B.screenshot({path:__dirname+'/shots/s4.png'});await stop();
 // 3 double confirm from two phones
 reset();A=await phone('peace');B=await phone('pro');let C=await phone('pro');await send(A,{'CS-CU-PN9WKH':5});await A.click('#dlg-ok');await A.waitForTimeout(150);
 await B.click('.hr label.t');await C.click('.hr label.t');await C.evaluate(()=>{window.__push=()=>{}});await B.click('[data-hok]');await B.waitForTimeout(150);await C.click('[data-hok]');await C.waitForTimeout(150);
 ok('second phone refused',q('pro','CS-CU-PN9WKH')===20&&/another device/.test(await toastT(C)),[q('pro','CS-CU-PN9WKH'),await toastT(C)]);await stop();
 // 4 cancel, short count, uncounted
 reset();A=await phone('peace');await send(A,{'CS-CU-PN12WKH':5,'0919':2,'0916':4},'alpha');await A.click('#dlg-ok');await A.waitForTimeout(150);
 ok('short+uncounted send',q('peace','CS-CU-PN12WKH')===0&&q('peace','0919')===undefined&&q('peace','0916')===6,D['stock/peace']);
 await A.click('[data-hback]');await A.click('#dlg-ok');await A.waitForTimeout(150);h=holds()[0][1];
 ok('cancel restores',q('peace','CS-CU-PN12WKH')===3&&q('peace','0919')===undefined&&q('peace','0916')===10&&h.st==='back',[h,D['stock/peace']]);
 await A.click('#toast button');await A.waitForTimeout(200);ok('undo cancel',holds()[0][1].st==='hold'&&q('peace','0916')===6,holds());await stop();
 // 5 undo send, failures
 reset();A=await phone('peace');await send(A,{'CS-CU-PN9WKH':5});await A.click('#dlg-ok');await A.waitForTimeout(150);await A.click('#toast button');await A.waitForTimeout(200);
 ok('undo send',!holds().length&&q('peace','CS-CU-PN9WKH')===98&&await A.inputValue('#q-CS-CU-PN9WKH')==='5');
 failNext=(o,p)=>o==='update'&&p==='stock/peace';await A.click('#c-submit');await A.click('#dlg-ok');await A.waitForTimeout(150);ok('send fails cleanly',!holds().length&&q('peace','CS-CU-PN9WKH')===98&&/Not saved/.test(await toastT(A)));
 await A.click('#c-submit');await A.click('#dlg-ok');await A.waitForTimeout(150);B=await phone('pro');await B.click('.hr label.t');failNext=(o,p)=>o==='update'&&p==='stock/pro';await B.click('[data-hok]');await B.waitForTimeout(200);
 ok('receive fails cleanly',holds()[0][1].st==='hold'&&q('pro','CS-CU-PN9WKH')===15&&/Not saved/.test(await toastT(B)),[holds(),await toastT(B)]);
 await B.click('[data-hok]');await B.waitForTimeout(150);ok('then retry works',q('pro','CS-CU-PN9WKH')===20&&holds()[0][1].st==='done',holds());await stop();
 // 6 counted since
 reset();A=await phone('peace');await send(A,{'CS-CU-PN9WKH':5});await A.click('#dlg-ok');await A.waitForTimeout(150);D['log/c9']={type:'count',loc:'pro',at:Date.now()+5,by:'u1',n:1,items:{'CS-CU-PN9WKH':20}};D['stock/pro'].items['CS-CU-PN9WKH']={q:20,at:Date.now()+5,kind:'count'};
 B=await phone('pro');await B.click('.hr label.t');await B.click('[data-hok]');ok('asks when counted since',/last count/.test(await B.textContent('#dlg h2')));await B.screenshot({path:__dirname+'/shots/s5.png'});await B.click('#hx-in');await B.waitForTimeout(150);ok('not doubled',q('pro','CS-CU-PN9WKH')===20&&holds()[0][1].st==='done');await stop();
 // 7 reorder: transit not reordered. pro keeps 20 has 15; send 5
 reset();A=await phone('pro');await A.evaluate(()=>location.hash='#reorder');await A.waitForTimeout(80);await A.click('[data-pm=loc]');const n0=await A.textContent('#p-title');D['log/h']={type:'xfer',st:'hold',loc:'peace',to:'pro',at:Date.now(),n:1,items:{'CS-CU-PN9WKH':5},took:{'CS-CU-PN9WKH':5}};await push();await A.waitForTimeout(80);const n1=await A.textContent('#p-title');ok('on the way not reordered',/1 item to reorder/.test(n0)&&/Nothing to reorder/.test(n1),[n0,n1]);await stop();
 // 8 read only
 reset();D['log/h']={type:'xfer',st:'hold',loc:'peace',to:'pro',at:Date.now(),n:2,items:{'CS-CU-PN9WKH':5,'X-b-1':1},took:{}};B=await phone('pro',true);const before=JSON.stringify(D);await B.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.clip=t}}})});await B.click('[data-hall]');await B.click('[data-hok]');await B.waitForTimeout(80);
 ok('viewer: WhatsApp text, nothing saved',before===JSON.stringify(D)&&/Transfer received/.test(await B.evaluate(()=>window.clip||'')));console.log(await B.evaluate(()=>window.clip));ok('escaped',!await B.evaluate(()=>window.pwn));
 ok('no sideways scroll',await B.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await B.screenshot({path:__dirname+'/shots/s6.png'});await stop();
 // 9 small phone, dark, desktop
 B=await phone('pro',false,320);ok('320px ok',await B.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await B.screenshot({path:__dirname+'/shots/s7.png'});await stop();
 // 10 count + delivery still work
 reset();A=await phone('peace');await A.click('a[href="#count"]');await A.waitForTimeout(80);await A.fill('#q-CS-CU-PN9WKH','90');await A.click('#c-submit');await A.click('#dlg-ok');await A.waitForTimeout(120);ok('count still works',q('peace','CS-CU-PN9WKH')===90);await A.click('[data-mode=recv]');await A.fill('#q-CS-CU-PN9WKH','3');await A.click('#c-submit');await A.click('#dlg-ok');await A.waitForTimeout(120);ok('delivery still works',q('peace','CS-CU-PN9WKH')===93);
 for(const t of['levels','history','reorder','transfer']){await A.click(`a[href="#${t}"]`);await A.waitForTimeout(40)}ok('no page error',!await A.isVisible('#err')&&!errs.length,errs);
 await b.close();console.log(bad?bad+' FAILED':'ALL PASS')})().catch(e=>{console.error(e);process.exit(1)});
