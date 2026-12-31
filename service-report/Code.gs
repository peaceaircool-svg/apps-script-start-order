/**
 * PEACE AIR-CONDITIONING - Service Report Web App (no login needed)
 * --------------------------------------------------------------
 * doGet()        -> shows the form (Index.html)
 * submitReport() -> builds one PDF with the photos and signature inside,
 *                   files it in Drive under that week's folder,
 *                   shares only that PDF by link (for WhatsApp),
 *                   adds a row to the "Service Reports" sheet and
 *                   emails the PDF to the client (if email given).
 *                   With editSr + editKey it updates that report instead:
 *                   same SR No., same PDF link, same sheet row.
 *
 * organizeOldReports() -> run once from the editor: moves reports saved the
 *                   old way (one folder each) into the week folders.
 *
 * Deploy: Deploy > New deployment > Web app
 *         Execute as: Me   |   Who has access: Anyone
 */

// ---------- CONFIG ----------
const COMPANY_NAME = "Peace Air-Conditioning Sales & Service";
const COMPANY_ADDRESS = "No.366, Taman Casa Marbella, Lorong Setia Raja 4E, Tabuan Laru, 93350 Kuching";
const COMPANY_PHONE = "Tel: 082-365 485  H/P: 019-816 3768, 011-5984 5235";
const BCC_EMAIL = "";                 // your email to always get a copy, or leave blank
const DRIVE_FOLDER_NAME = "Service Reports";
const SPREADSHEET_ID = "1zTbFe24wyM_E81Y6yQTLG6Og_YhuzAtK5x3rTNWw5Ak";
const SHEET_NAME = "";                // leave blank to use the first tab

// The six work items, the same as on the paper form
const TYPES=['Wall Mounted','Ceiling Cassette','Ceiling Exposed','Others'],GAS=['R22','R410','R32'],CAPS=[['1HP','8,000 - 10,500 BTU'],['1.5HP','11,000 - 13,500 BTU'],['2HP','15,000 - 19,000 BTU'],['2.5HP','20,500 - 26,000 BTU'],['3HP','28,000 - 31,000 BTU']].map(([h,b])=>[h+' ('+b+')',h,b]);
const ITEMS=['','Checking & servicing','Dismantling & overhaul','Checking & charging gas','Installation or dismantle','Supply & replace faulty part','Others'];
const PARTS=[['pcb','PCB / electronic controller'],['sensor','Sensor'],['coil','Coil (ID/OD)'],['fan','Fan motor'],['capacitor','Capacitor'],['pump','Drain pump'],['compressor','Compressor']];
const MATS=[['copper','Copper'],['casing','PVC casing'],['wire','Wire'],['socket','Socket'],['blow','Blow pipe'],['pvc','PVC pipe']];
const CHARGE={check:'checked',part:'partial top-up',full:'full charge'};
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const str=v=>typeof v==='string'?v:v==null||typeof v==='object'?'':String(v),num=v=>Math.max(0,Math.min(999,Math.round(+v)||0));
const unitLine=()=>({type:'',typeOther:'',cap:'',indoor:1,outdoor:0});
const LINE={1:unitLine,2:unitLine,3:()=>({type:'',typeOther:'',cap:'',gas:'',charge:'check',pressure:'',unit:'PSI',qty:1}),4:()=>({job:'',type:'',typeOther:'',cap:'',qty:1}),6:()=>({loc:'',type:'',typeOther:'',cap:'',qty:1,mats:{}})};
function normWork(w){
 const i=+(w&&w.i);
 if(i>=1&&i<=4){const d=LINE[i]();return{i,lines:(Array.isArray(w.lines)?w.lines:[]).slice(0,30).map(l=>{const o={};for(const k in d)o[k]=typeof d[k]==='number'?num(l&&l[k]):str(l&&l[k]).trim();return o})}}
 if(i===5){const parts={};for(const[k]of PARTS)if(num(w.parts&&w.parts[k]))parts[k]=num(w.parts[k]);return{i,parts,type:str(w.type).trim(),typeOther:str(w.typeOther).trim(),cap:str(w.cap).trim()}}
 if(i===6){const mt=m=>{const o={};for(const[k]of MATS){const v=str(m&&m[k]).trim();if(v)o[k]=v}return o};const src=Array.isArray(w.lines)?w.lines:[{type:w.type,typeOther:w.typeOther,cap:w.cap,qty:+w.qty||1,mats:w.mats}];return{i,text:str(w.text).trim(),lines:src.slice(0,30).map(l=>({loc:str(l&&l.loc).trim(),type:str(l&&l.type).trim(),typeOther:str(l&&l.typeOther).trim(),cap:str(l&&l.cap).trim(),qty:Math.max(1,num(l&&l.qty)),mats:mt(l&&l.mats)})).filter(l=>l.loc||l.type||l.cap||Object.keys(l.mats).length)}}
 return null}
const unit=l=>[l.type==='Others'?(l.typeOther||'Others'):l.type,l.cap].filter(Boolean).join(' '),n1=l=>Math.max(l.indoor,l.outdoor),sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
function say(w){
 const j=(l,t)=>[unit(l),t].filter(Boolean).join(': ');
 if(w.i<3)return w.lines.map(l=>j(l,[l.indoor&&l.indoor+' indoor',l.outdoor&&l.outdoor+' outdoor'].filter(Boolean).join(', '))).join('\n');
 if(w.i===3)return w.lines.map(l=>j(l,[[l.gas,CHARGE[l.charge]].filter(Boolean).join(' '),l.pressure&&l.pressure+' '+l.unit,plural(l.qty,'unit')].filter(Boolean).join(', '))).join('\n');
 if(w.i===4)return w.lines.map(l=>[l.job==='out'?'Dismantle':'Install',unit(l),'× '+l.qty].filter(Boolean).join(' ')).join('\n');
 if(w.i===5)return PARTS.filter(([k])=>w.parts[k]).map(([k,t])=>t+' × '+w.parts[k]).join(', ')+(unit(w)?' ('+unit(w)+')':'');
 const many=w.lines.length>1;return[w.text,...w.lines.map((l,n)=>{const head=[many&&'Unit '+(n+1),l.loc].filter(Boolean).join(' - '),u=[unit(l),(l.type||l.cap)&&'× '+l.qty].filter(Boolean).join(' '),m=MATS.filter(([k])=>l.mats[k]).map(([k,t])=>t+': '+l.mats[k]).join(', ');return[head&&head+':',u,m&&(u?'- ':'')+m].filter(Boolean).join(' ')})].filter(Boolean).join('\n')}
// one printed line per item: what was done, the sizes and how many
function workRows_(list) {
  return (Array.isArray(list) ? list : []).slice(0, 6).map(normWork).filter(Boolean).sort(function (a, b) { return a.i - b.i; }).map(function (w) {
    let cap = unit(w), qty = w.qty || "";
    if (w.lines) {
      if (!w.lines.length) { cap = ""; qty = ""; return { i: w.i, label: ITEMS[w.i], text: say(w), cap: cap, qty: qty }; }
      cap = w.lines.map(unit).filter(function (x, i, all) { return x && all.indexOf(x) === i; }).join(", ");
      const n = w.lines.reduce(function (t, l) {
        if (w.i === 6 && !l.type && !l.cap) return t;   // only materials written down, no aircond
        return t + ("qty" in l ? l.qty : Math.max(l.indoor, l.outdoor));
      }, 0);
      qty = n ? plural(n, "unit") : "";
    } else if (w.parts) {
      qty = plural(Object.keys(w.parts).reduce(function (t, k) { return t + w.parts[k]; }, 0), "part");
    }
    return { i: w.i, label: ITEMS[w.i], text: say(w), cap: cap, qty: qty };
  });
}
// The same work as separate columns, so the sheet can add up units, parts and materials
function workCounts_(list) {
  const c = { "Servicing": 0, "Overhaul": 0, "Gas": 0, "Install": 0, "Dismantle": 0, "Parts": 0, "Parts replaced": "", "Materials": "" };
  const mats = [];
  (Array.isArray(list) ? list : []).slice(0, 6).map(normWork).filter(Boolean).forEach(function (w) {
    if (w.i === 1) c["Servicing"] += sum(w.lines, n1);
    if (w.i === 2) c["Overhaul"] += sum(w.lines, n1);
    if (w.i === 3) c["Gas"] += sum(w.lines, function (l) { return l.qty; });
    if (w.i === 4) w.lines.forEach(function (l) { c[l.job === "out" ? "Dismantle" : "Install"] += l.qty; });
    if (w.i === 5) {
      c["Parts"] += sum(Object.keys(w.parts), function (k) { return w.parts[k]; });
      c["Parts replaced"] = PARTS.filter(function (p) { return w.parts[p[0]]; }).map(function (p) { return p[1] + " x " + w.parts[p[0]]; }).join(", ");
    }
    if (w.i === 6) w.lines.forEach(function (l) {
      MATS.forEach(function (m) { if (l.mats[m[0]]) mats.push(m[1] + ": " + l.mats[m[0]]); });
    });
  });
  c["Materials"] = mats.join(", ");
  Object.keys(c).forEach(function (k) { if (!c[k]) c[k] = ""; });
  return c;
}
// ---------- Rates: the "Rates" tab of the sheet, so prices change without touching the script ----------
// Columns: Group | Item | Per | Price (RM). A line without a price is not shown on the form.
const RATES_TAB = "Rates";
function getRates() {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(RATES_TAB);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues().map(function (r) {
    return { group: str(r[0]).trim() || "Others", item: str(r[1]).trim(), per: str(r[2]).trim(), price: money_(r[3]) };
  }).filter(function (r) { return r.item && r.price > 0; }).slice(0, 200);
}
function money_(v) {
  const n = typeof v === "number" ? v : /^\s*(RM)?\s*[\d,]+(\.\d+)?\s*$/i.test(str(v)) ? +str(v).replace(/[^\d.]/g, "") : 0;
  return n > 0 && n < 1e6 ? Math.round(n * 100) / 100 : 0;
}
const rm = function (n) { return "RM " + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ","); };
const PAYMENT = ["Paid now", "Pay later", "Did not agree"];
// What the technician ticked, at the price the customer saw when signing
function charges_(d) {
  const lines = (Array.isArray(d.charges) ? d.charges : []).slice(0, 200).map(function (c) {
    const qty = Math.min(999, Math.max(0, Math.round(+(c && c.qty)) || 0)), price = money_(c && c.price);
    return { item: str(c && c.item).slice(0, 120), per: str(c && c.per).slice(0, 20), price: price, qty: qty, amount: Math.round(price * 100) * qty / 100 };
  }).filter(function (c) { return c.item && c.amount > 0; });
  const total = lines.reduce(function (t, c) { return t + Math.round(c.amount * 100); }, 0) / 100;
  return { lines: lines, total: total, payment: lines.length && PAYMENT.indexOf(d.payment) > -1 ? d.payment : "" };
}
// ----------------------------

function doGet() {
  const t = HtmlService.createTemplateFromFile("Index");
  t.companyName = COMPANY_NAME;
  t.companyAddress = COMPANY_ADDRESS;
  t.companyPhone = COMPANY_PHONE;
  return t.evaluate()
    .setTitle("Service Report - Peace Air-Cond")
    .addMetaTag("viewport", "width=device-width, initial-scale=1")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function submitReport(d) {
  // one report at a time, so two crews never get the same SR No.
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return submitReport_(d); } finally { lock.releaseLock(); }
}

function submitReport_(d) {
  const tz = Session.getScriptTimeZone() || "Asia/Kuala_Lumpur";
  // Sent before but the phone never got the answer: update that report, do not make a second one
  if (!d.editSr && d.reqId) {
    const prev = findByReq_(d.reqId);
    if (prev) { d.editSr = prev.srNo; d.editKey = prev.key; }
  }
  const ed = d.editSr ? getEdit_(d.editSr, d.editKey) : null;   // editing a report sent earlier
  if (d.editSr && !ed) throw new Error("This report can no longer be edited from here. Please tell the office.");
  const srNo = ed ? String(d.editSr) : nextSrNo_(tz);
  const pdfName = pdfName_(srNo, d.clientName, d.servicedBy);

  // 1. One PDF with the photos and signature inside, filed under the week of the job
  const folder = weekFolder_(reportsRoot_(), d.date, tz);
  const pdf = Utilities.newBlob(buildReportHtml_(d, srNo), "text/html", "report.html")
    .getAs("application/pdf")
    .setName(pdfName);
  let pdfFile = null;
  if (ed) {
    // put the new PDF into the same file, so the link the client already has still works
    try {
      Drive.Files.update({ name: pdfName }, ed.pdfId, pdf);
      pdfFile = DriveApp.getFileById(ed.pdfId);
    } catch (e) { console.warn("Could not update PDF in place: " + e); }
    if (pdfFile) try { fileInto_(pdfFile, folder); } catch (e) { console.warn("Could not move the PDF: " + e); }
  }
  if (!pdfFile) {
    pdfFile = folder.createFile(pdf);
    if (ed) try { DriveApp.getFileById(ed.pdfId).setTrashed(true); } catch (e) {}
  }

  if (ed && ed.folderId) try { dropOldFolder_(DriveApp.getFolderById(ed.folderId), pdfFile, folder); } catch (e) { console.warn("Old folder not removed: " + e); }

  // 2. Let the client open the PDF from a WhatsApp link (only this PDF, not the folder)
  let shared = false;
  try {
    pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    shared = true;
  } catch (e) { console.warn("Could not share PDF: " + e); }

  // 3. Log to sheet
  const work = workRows_(d.work);

  const rec = {
    "SR No.": srNo,
    "Date": d.date || "",
    "Client": d.clientName || "",
    "Contact": d.contact || "",
    "Address": d.address || "",
    "Person In Charge": d.personInCharge || "",
    "Service Performed": work.map(function (w) { return w.label + " (" + w.text.replace(/\n/g, "; ") + ")"; }).join("\n"),
    "Capacity": work.map(function (w) { return w.cap; }).filter(String).join(", "),
    "Qty": work.map(function (w) { return w.qty; }).filter(String).join(", "),
    "Serviced By": d.servicedBy || "",
    "Remarks": d.remarks || "",
    "Photo Link": (d.photos || []).length ? pdfFile.getUrl() : "",   // the photos are inside the PDF
    "Client Email": d.email || "",
    "Time In": d.timeIn || "",
    "Time Out": d.timeOut || "",
    "PDF Link": pdfFile.getUrl()
  };
  const ch = charges_(d);
  rec["Charges"] = asText_(ch.lines.map(function (c) { return c.item + " x " + c.qty + " = " + rm(c.amount); }).join("\n"));
  rec["Total (RM)"] = ch.total || "";
  rec["Payment"] = ch.payment;
  const counts = workCounts_(d.work);
  Object.keys(counts).forEach(function (k) { rec[k] = counts[k]; });
  // Typed text stays text: keeps the 0 in phone numbers, and "3/4" does not turn into a date
  ["Client", "Contact", "Address", "Person In Charge", "Serviced By", "Remarks", "Client Email", "Parts replaced", "Materials"].forEach(function (k) {
    rec[k] = asText_(rec[k]);
  });
  const now = Utilities.formatDate(new Date(), tz, "dd/MM/yyyy HH:mm");
  if (ed) { rec["Edited At"] = now; logRow_(rec, srNo); }
  else { rec["Submitted At"] = now; logRow_(rec); }

  // 4. Remember how to edit this report (7 days). Done before the email, so a retry finds it
  const editKey = ed ? ed.key : Utilities.getUuid();
  const mem = { key: editKey, pdfId: pdfFile.getId(), email: ed ? ed.email : "", req: ed ? ed.req : (d.reqId || ""), t: ed ? ed.t : Date.now() };
  saveEdit_(srNo, mem);

  // 5. Email client (after an edit, only if the email address is new or changed).
  //    The report is already saved, so a failed email must not look like a failed report
  let mailed = false, mailError = false;
  if (d.email && (!ed || d.email !== ed.email)) try {
    MailApp.sendEmail({
      to: d.email,
      bcc: BCC_EMAIL || undefined,
      subject: (ed ? "Updated " : "") + "Service Report " + srNo + " - " + COMPANY_NAME,
      body: "Dear " + (d.clientName || "valued client") + ",\n\n" +
        "Please find attached the " + (ed ? "updated " : "") + "service report (SR No. " + srNo + ") for our visit on " + (d.date || "") + ".\n\n" +
        "Thank you for choosing " + COMPANY_NAME + ".\n\n" + COMPANY_PHONE,
      attachments: [pdf]
    });
    mailed = true;
    mem.email = d.email;
    saveEdit_(srNo, mem);
  } catch (e) {
    mailError = true;
    console.warn("Could not email the report: " + e);
  }

  return { srNo: srNo, pdfUrl: "https://drive.google.com/file/d/" + pdfFile.getId() + "/view", shared: shared, mailed: mailed, mailError: mailError, editKey: editKey, edited: !!ed, sameLink: !!ed && pdfFile.getId() === ed.pdfId };
}

// Edit keys live in Script Properties as edit_<SR No.>, and expire after 7 days
const EDIT_DAYS = 7;
function getEdit_(srNo, key) {
  const raw = PropertiesService.getScriptProperties().getProperty("edit_" + srNo);
  if (!raw || !key) return null;
  try {
    const e = JSON.parse(raw);
    if (e.key !== key || Date.now() - e.t > EDIT_DAYS * 864e5) return null;
    return e;
  } catch (err) { return null; }
}
// The report this same form already saved, if any
function findByReq_(reqId) {
  const all = PropertiesService.getScriptProperties().getProperties();
  for (const k in all) {
    if (k.indexOf("edit_") !== 0) continue;
    try {
      const e = JSON.parse(all[k]);
      if (e.req === reqId && Date.now() - e.t <= EDIT_DAYS * 864e5) return { srNo: k.slice(5), key: e.key };
    } catch (err) {}
  }
  return null;
}
function saveEdit_(srNo, e) {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf("edit_") !== 0) return;
    try { if (Date.now() - JSON.parse(all[k]).t > EDIT_DAYS * 864e5) props.deleteProperty(k); } catch (err) { props.deleteProperty(k); }
  });
  props.setProperty("edit_" + srNo, JSON.stringify(e));
}

// Next running number for this month: SRYYMM-001, SRYYMM-002 ... (restarts each month)
function nextSrNo_(tz) {
  const prefix = "SR" + Utilities.formatDate(new Date(), tz, "yyMM") + "-";
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sh = SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
  let max = 0;
  if (sh.getLastRow() > 1) {
    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    const col = headers.indexOf("SR No.") + 1;
    if (col > 0) {
      sh.getRange(2, col, sh.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) {
        const v = String(r[0]).trim();
        if (v.indexOf(prefix) === 0) { const n = parseInt(v.slice(prefix.length), 10); if (n > max) max = n; }
      });
    }
  }
  return prefix + String(max + 1).padStart(3, "0");
}

// A leading ' tells Sheets to keep the value exactly as typed
function asText_(v) {
  v = String(v == null ? "" : v);
  return /^[\s'=+\-@\d]/.test(v) ? "'" + v : v;
}

// Adds a row, or with srNo updates that report's row (only the columns given)
function logRow_(rec, srNo) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sh = SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
  const keys = Object.keys(rec);
  let headers = sh.getLastColumn() > 0
    ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String)
    : [];
  if (headers.join("") === "") headers = [];

  // add any missing columns at the end, never move existing ones
  const missing = keys.filter(function (k) { return headers.indexOf(k) === -1; });
  if (missing.length) {
    const room = sh.getMaxColumns() - headers.length;            // the sheet can be exactly as wide as its headings
    if (room < missing.length) sh.insertColumnsAfter(sh.getMaxColumns(), missing.length - room);
    sh.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]).setFontWeight("bold");
    headers = headers.concat(missing);
  }
  if (srNo && sh.getLastRow() > 1) {
    const col = headers.indexOf("SR No.") + 1;
    const vals = sh.getRange(2, col, sh.getLastRow() - 1, 1).getDisplayValues();
    for (let r = vals.length - 1; r >= 0; r--) {
      if (String(vals[r][0]).trim() === srNo) {
        const rowNo = r + 2;
        keys.forEach(function (k) { sh.getRange(rowNo, headers.indexOf(k) + 1).setValue(rec[k]); });
        SpreadsheetApp.flush();
        return;
      }
    }
  }
  const row = headers.map(function (h) { return rec.hasOwnProperty(h) ? rec[h] : ""; });
  sh.appendRow(row);
  SpreadsheetApp.flush();
}

function buildReportHtml_(d, srNo) {
  const esc = function (s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  };
  const done = {};
  workRows_(d.work).forEach(function (w) { done[w.i] = w; });
  const rows = ITEMS.map(function (label, i) {
    if (!i) return "";
    const w = done[i];
    return "<tr><td style='text-align:center'>" + i + "</td><td>" + (w ? "<b>" + esc(label) + "</b><br>" + esc(w.text).replace(/\n/g, "<br>") : esc(label)) +
      "</td><td style='text-align:center'>" + (w ? "&#10004;" : "") + "</td><td>" + esc(w ? w.cap : "") +
      "</td><td style='text-align:center'>" + esc(w ? w.qty : "") + "</td></tr>";
  }).join("");

  const photos = (d.photos || []).map(function (p) {
    return "<img src='data:" + (p.mimeType || "image/jpeg") + ";base64," + p.base64 +
      "' style='width:310px;margin:4px;border:1px solid #ccc'>";
  }).join("");

  const ch = charges_(d);
  const charges = !ch.lines.length ? "" :
    "<table border='1' style='width:100%;border-collapse:collapse;margin-top:10px' cellpadding='5'>" +
    "<tr style='background:#e8eef5'><th style='text-align:left'>Charges</th><th>Price</th><th>Qty</th><th>Amount</th></tr>" +
    ch.lines.map(function (c) {
      return "<tr><td>" + esc(c.item) + "</td><td style='text-align:right'>" + rm(c.price) + (c.per ? " / " + esc(c.per) : "") +
        "</td><td style='text-align:center'>" + c.qty + "</td><td style='text-align:right'>" + rm(c.amount) + "</td></tr>";
    }).join("") +
    "<tr><td colspan='3'><b>Total</b>" + (ch.payment ? " (customer: " + esc(ch.payment.toLowerCase()) + ")" : "") + "</td><td style='text-align:right'><b>" + rm(ch.total) + "</b></td></tr></table>";

  const sig = d.signatureBase64
    ? "<img src='data:image/png;base64," + d.signatureBase64 + "' style='height:80px'>" : "";

  return "<html><body style='font-family:Arial,sans-serif;font-size:11px;color:#111'>" +
    "<div style='text-align:center'><div style='font-size:16px;font-weight:bold;color:#0b4f8a'>" + esc(COMPANY_NAME) + "</div>" +
    "<div>" + esc(COMPANY_ADDRESS) + "</div><div>" + esc(COMPANY_PHONE) + "</div>" +
    "<div style='font-size:14px;font-weight:bold;margin-top:8px'>MAINTENANCE AND SERVICE REPORT</div></div>" +
    "<table style='width:100%;margin-top:10px;border-collapse:collapse' cellpadding='4'>" +
    "<tr><td><b>Client:</b> " + esc(d.clientName) + "</td><td><b>SR No.:</b> " + esc(srNo) + "</td></tr>" +
    "<tr><td><b>Address:</b> " + esc(d.address) + "</td><td><b>Date:</b> " + esc(d.date) + "</td></tr>" +
    "<tr><td><b>Contact:</b> " + esc(d.contact) + "</td><td><b>Time In / Out:</b> " + esc([d.timeIn, d.timeOut].filter(Boolean).join(" - ")) + "</td></tr>" +
    "<tr><td><b>Person In Charge:</b> " + esc(d.personInCharge) + "</td><td><b>Email:</b> " + esc(d.email) + "</td></tr>" +
    "</table>" +
    "<table border='1' style='width:100%;border-collapse:collapse;margin-top:10px' cellpadding='5'>" +
    "<tr style='background:#e8eef5'><th>No.</th><th>Description</th><th>Done</th><th>Capacity</th><th>Qty</th></tr>" +
    rows + "</table>" +
    "<table style='width:100%;margin-top:10px' cellpadding='4'><tr><td><b>Remarks:</b> " + esc(d.remarks).replace(/\n/g, "<br>") + "</td></tr></table>" + charges +
    "<table style='width:100%;margin-top:20px'><tr>" +
    "<td style='width:50%;vertical-align:bottom'>" + esc(d.servicedBy) + "<br>____________________<br>Serviced By</td>" +
    "<td style='width:50%;vertical-align:bottom'>" + sig + "<br>____________________<br>Client Signature &amp; Chop</td>" +
    "</tr></table>" +
    // after the signature, so the signed part stays together on the first page
    (photos ? "<table style='width:100%;margin-top:20px' cellpadding='4'><tr><td><b>Photos:</b></td></tr></table><div>" + photos + "</div>" : "") +
    "</body></html>";
}

// ---------- Filing: Service Reports > week > "SR2612-004 - Client - Technician.pdf" ----------
function getOrCreateFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
function reportsRoot_() { return getOrCreateFolder_(DriveApp.getRootFolder(), DRIVE_FOLDER_NAME); }

function pdfName_(srNo, client, technician) {
  const clean = function (s) { return String(s == null ? "" : s).replace(/[\\\/:*?"<>|\s]+/g, " ").trim().slice(0, 40).trim(); };
  return [srNo, clean(client) || "Client", clean(technician)].filter(Boolean).join(" - ") + ".pdf";
}

// Monday to Sunday, from the date on the report (dd/MM/yyyy). The date in front keeps the weeks in order:
// "2026-12-28 (28 Dec - 3 Jan)"
function weekFolder_(root, date, tz) {
  let m = /^(\d{1,2})\/(\d{1,2})\/(20\d\d)$/.exec(String(date || "").trim());
  if (!m) m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(Utilities.formatDate(new Date(), tz, "dd/MM/yyyy"));
  const day = new Date(Date.UTC(+m[3], m[2] - 1, +m[1]));
  const mon = new Date(day.getTime() - (day.getUTCDay() + 6) % 7 * 864e5), sun = new Date(mon.getTime() + 6 * 864e5);
  const short = function (x) { return x.getUTCDate() + " " + "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")[x.getUTCMonth()]; };
  return getOrCreateFolder_(root, mon.toISOString().slice(0, 10) + " (" + short(mon) + " - " + short(sun) + ")");
}

function isIn_(file, folder) {
  const it = file.getParents();
  while (it.hasNext()) if (it.next().getId() === folder.getId()) return true;
  return false;
}
function fileInto_(file, folder) { if (!isIn_(file, folder)) file.moveTo(folder); }

// A report saved the old way, edited now: its PDF has moved, so its own folder with the loose pictures goes
function dropOldFolder_(old, pdf, week) {
  if (!/^(SR\d{4}-\d{3,}|\d{5}) - /.test(old.getName()) || !isIn_(pdf, week)) return;
  const it = old.getFiles(), loose = [];
  while (it.hasNext()) {
    const f = it.next();
    if (/^(signature\.png|photo_\d+\.jpg)$/.test(f.getName())) loose.push(f);
    else if (f.getId() !== pdf.getId()) return;                  // something else is in there: leave it
  }
  loose.forEach(function (f) { f.setTrashed(true); });
  old.setTrashed(true);
}

/**
 * Run once from the editor. Reports saved the old way have a folder each, with the PDF, signature.png and photos.
 * This moves each PDF into its week folder with the new name (its link stays the same), then puts the loose
 * signature and photos in the bin, because the PDF already has them. The bin keeps them for 30 days.
 * A folder with anything unexpected in it is left as it is. Running it again does no harm.
 */
function organizeOldReports() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const tz = Session.getScriptTimeZone() || "Asia/Kuching", root = reportsRoot_();
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
    const rows = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
    const col = function (h) { return rows[0].indexOf(h); };
    const list = function (it) { const a = []; while (it.hasNext()) a.push(it.next()); return a; };
    let moved = 0, left = 0;

    list(root.getFolders()).forEach(function (old) {
      const m = /^(SR\d{4}-\d{3,}|\d{5}) - /.exec(old.getName());
      if (!m) return;                                            // week folders, scan folder and so on
      const skip = function (why) { left++; console.warn("Left as it is: " + old.getName() + " (" + why + ")"); };
      try {
        const files = list(old.getFiles()), r = rows.map(function (x) { return String(x[col("SR No.")]).trim(); }).lastIndexOf(m[1]);
        const pdfs = files.filter(function (f) { return f.getName().indexOf("ServiceReport_" + m[1]) === 0 && /\.pdf$/i.test(f.getName()); });
        const loose = files.filter(function (f) { return /^(signature\.png|photo_\d+\.jpg)$/.test(f.getName()); });
        if (r < 1) return skip("not in the sheet");
        if (pdfs.length !== 1) return skip(pdfs.length + " PDFs");
        if (pdfs.length + loose.length !== files.length || old.getFolders().hasNext()) return skip("has other files");
        const pdf = pdfs[0], week = weekFolder_(root, rows[r][col("Date")], tz);
        fileInto_(pdf, week);
        if (!isIn_(pdf, week)) return skip("the PDF did not move");
        pdf.setName(pdfName_(m[1], rows[r][col("Client")], rows[r][col("Serviced By")]));
        // the folder link in the sheet would stop working, so point it at the PDF that has the photos
        if (col("Photo Link") > -1) sh.getRange(r + 1, col("Photo Link") + 1).setValue(loose.length > 1 || (loose[0] && loose[0].getName() !== "signature.png") ? pdf.getUrl() : "");
        loose.forEach(function (f) { f.setTrashed(true); });
        old.setTrashed(true);
        moved++;
        console.log(week.getName() + " / " + pdf.getName());
      } catch (e) { skip(e); }
    });
    // PDFs from the first version of the form, named with a long number
    list(root.getFiles()).forEach(function (f) {
      if (/^ServiceReport_\d{13}\.pdf$/.test(f.getName())) { f.moveTo(getOrCreateFolder_(root, "Old files")); console.log("Old files / " + f.getName()); }
    });
    console.log("Done. " + moved + " reports moved, " + left + " left as they are.");
  } finally { lock.releaseLock(); }
}

// Paper service reports, DOs and LG delivery orders scanned on a phone go into the scan folder.
// The nightly slip reader picks them up there: it knows an LG note by its wording and fills in LG JOBS
// The real ID is only in the live script: this repository is public and the ID opens the folder
const SCAN_FOLDER_ID = "PUT_SCAN_FOLDER_ID_HERE";
function uploadScans(d) {
  const kind = { do: "DO", lg: "LG" }[d && d.kind] || "SR";
  const files = ((d && d.files) || []).slice(0, 10);
  if (!files.length) throw new Error("No pictures to upload.");
  // Sent before but the phone never got the answer: do not save the same scan twice
  const cache = CacheService.getScriptCache(), key = d.id ? "scan_" + String(d.id).slice(0, 60) : "";
  if (key && cache.get(key)) return { count: files.length, kind: kind };
  const folder = DriveApp.getFolderById(SCAN_FOLDER_ID);
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "Asia/Kuching", "yyyyMMdd-HHmmss");
  files.forEach(function (f, i) {
    const pdf = f.mimeType === "application/pdf";
    const name = "Scanned_" + stamp + "-" + (i + 1) + (kind === "SR" ? "" : "-" + kind) + (pdf ? ".pdf" : ".jpg");
    folder.createFile(Utilities.newBlob(Utilities.base64Decode(f.base64), pdf ? "application/pdf" : "image/jpeg", name));
  });
  if (key) cache.put(key, "1", 21600);
  return { count: files.length, kind: kind };
}

// Run this once from the editor to approve permissions before deploying
function authorize() {
  DriveApp.getRootFolder();
  SpreadsheetApp.openById(SPREADSHEET_ID).getName();
  MailApp.getRemainingDailyQuota();
}
