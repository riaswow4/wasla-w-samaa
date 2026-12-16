
function printOnlyCard(cardId){
  document.querySelectorAll('.card.print-target-active').forEach(el => el.classList.remove('print-target-active'));
  const target = document.getElementById(cardId);
  if(target){
    target.classList.add('print-target-active');
    document.body.classList.add('printing-targeted');
  }
  const cleanup = () => {
    document.body.classList.remove('printing-targeted');
    if(target) target.classList.remove('print-target-active');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1200);
}

function calcFwTxProfit(l){
  if(!l) return 0;
  const hasCost = l.cost !== undefined && l.cost !== null && l.cost !== '' && !isNaN(Number(l.cost));
  const hasPaid = l.paid !== undefined && l.paid !== null && l.paid !== '' && !isNaN(Number(l.paid));
  if(hasCost && hasPaid){
    return Number(l.paid) - Number(l.cost);
  }
  return Number(l.profit || 0);
}

function computeFawryTotalProfit(logs){
  return (logs || []).reduce((sum, item) => sum + calcFwTxProfit(item), 0);
}

function switchWorkTab(tabName){
  if(tabName === 'admin' && (!currentUser || currentUser.role !== 'admin')){
    return toast('لوحة الإدارة متاحة للمسؤول فقط.', true);
  }
  if(currentUser && currentUser.role !== 'admin'){
    const list = getActiveUsersList();
    const me = list.find(x => String(x.id) === String(currentUser.id));
    if(me && Array.isArray(me.hiddenTabs) && me.hiddenTabs.includes(tabName)){
      return toast('هذا التبويب مخفي لهذا الحساب.', true);
    }
  }
  ['ops','mgmt','phones','daily','fawryDaily','reports','weekly','shift','admin'].forEach(t => {
    const btn = document.getElementById('tabBtn-' + t);
    const sec = document.getElementById('workTab-' + t);
    if(btn) btn.classList.toggle('active', t === tabName);
    if(sec) sec.style.display = (t === tabName) ? 'block' : 'none';
  });
  renderWorkUI();
}

function closeShiftDay(){
  if(!hasUserPermission('canCloseDay')) return toast('ليس لديك صلاحية إغلاق اليومية.', true);
  if(!confirm('تأكيد إغلاق اليومية الحالية وحفظ تقرير المحفظة اليومي في اليوميات القديمة؟')) return;
  if(!Array.isArray(db.pastShifts)) db.pastShifts = [];
  const currentPhonesSum = (db.phones || []).reduce((a, b) => a + Number(b.balance || 0), 0);
  const drawerNow = Number(db.wltDrawer || 0);
  const wltCustodyNow = currentPhonesSum + drawerNow;
  const phonesSnapshot = JSON.parse(JSON.stringify(db.phones || []));
  const wltLogsSnapshot = JSON.parse(JSON.stringify(db.wltLogs || []));

  const closeDateNow = todayISO();
  const closeTimeNow = nowHHMM();
  db.pastShifts.unshift({
    dayNum: db.dayNum || 1,
    openDate: db.openDate || todayISO(),
    openTime: db.openTime || '-',
    closeDate: closeDateNow,
    closedAt: closeTimeNow,
    openedBy: db.openedBy || '-',
    closedBy: currentUser ? currentUser.name : '-',
    wltDrawer: drawerNow,
    wltBalance: Number(currentPhonesSum || 0),
    wltCustody: wltCustodyNow,
    wltProfit: Number(db.wltProfit || 0),
    phonesSnapshot,
    wltLogs: wltLogsSnapshot,
    dailyWalletReport: {
      dayNum: db.dayNum || 1,
      date: db.openDate || todayISO(),
      closedAt: nowHHMM(),
      openedBy: db.openedBy || '-',
      closedBy: currentUser ? currentUser.name : '-',
      transactions: wltLogsSnapshot,
      netProfit: Number(db.wltProfit || 0),
      phones: phonesSnapshot,
      phonesTotal: Number(currentPhonesSum || 0),
      drawerCash: drawerNow,
      totalCustody: wltCustodyNow
    },
    fwDrawer: Number(db.fwDrawer || 0),
    fwBalance: Number(db.fwBalance || 0),
    fwProfit: Number(db.fwProfit || 0),
    fwLogs: JSON.parse(JSON.stringify(db.fwLogs || []))
  });
  if(!Array.isArray(db.savedDailyWalletReports)) db.savedDailyWalletReports = [];
  const repObj = {
    id: Date.now() + Math.random(),
    dayNum: db.dayNum || 1,
    date: db.openDate || todayISO(),
    openTime: db.openTime || '-',
    closeDate: closeDateNow,
    savedAt: closeTimeNow,
    openedBy: db.openedBy || '-',
    closedBy: currentUser ? currentUser.name : '-',
    transactions: wltLogsSnapshot,
    netProfit: Number(db.wltProfit || 0),
    phones: phonesSnapshot,
    phonesTotal: Number(currentPhonesSum || 0),
    drawerCash: drawerNow,
    totalCustody: wltCustodyNow
  };
  const existingIdx = db.savedDailyWalletReports.findIndex(r => String(r.date) === String(repObj.date) && Number(r.dayNum) === Number(repObj.dayNum));
  if(existingIdx >= 0) db.savedDailyWalletReports[existingIdx] = repObj;
  else db.savedDailyWalletReports.unshift(repObj);

  if(!Array.isArray(db.savedDailyFawryReports)) db.savedDailyFawryReports = [];
  const fwLogsSnap = JSON.parse(JSON.stringify(db.fwLogs || []));
  const fwCostTotal = fwLogsSnap.reduce((a, b) => a + Number(b.cost || 0), 0);
  const fwPaidTotal = fwLogsSnap.reduce((a, b) => a + Number(b.paid || 0), 0);
  const fwOpenVal = Number(db.fwOpeningBal ?? db.fwBalance ?? 0);
  const fwCloseVal = Number(db.fwBalance || 0);
  const fwRepObj = {
    id: Date.now() + Math.random(),
    dayNum: db.dayNum || 1,
    date: db.openDate || todayISO(),
    closedAt: closeTimeNow,
    openingBalance: fwOpenVal,
    transactionsTotal: fwCostTotal,
    paidTotal: fwPaidTotal,
    closingBalance: fwCloseVal,
    transactions: fwLogsSnap,
    profit: computeFawryTotalProfit(fwLogsSnap)
  };
  db.savedDailyFawryReports.unshift(fwRepObj);

  // ترحيل الأرصدة الحالية لليومية التالية تلقائياً
  db.wltBalance = Number(currentPhonesSum || db.wltBalance || 0);
  db.dayOpen = false;
  saveDB();
  if(typeof downloadBackupJsonFile === 'function'){
    downloadBackupJsonFile(true);
  }
  toast('تم إغلاق اليومية وحفظها وتنزيل ملف قاعدة البيانات (.json) على الجهاز تلقائياً.');
  routeAfterLogin();
}


function deleteAllDatabaseData(){
  if(!hasUserPermission('canResetDb')) return toast('ليس لديك صلاحية حذف قاعدة البيانات.', true);
  if(!confirm('تحذير: سيتم حذف كل البيانات من قاعدة البيانات (اليوميات، العمليات، الأرقام، التقارير، والنسخ المحفوظة) بشكل نهائي. هل أنت متأكد؟')) return;
  try{ localStorage.removeItem(DB_KEY); }catch(e){}
  try{ if(typeof mem === 'object') Object.keys(mem).forEach(k => delete mem[k]); }catch(e){}
  db = {
    dayOpen: false,
    dayNum: 0,
    openDate: '',
    openTime: '',
    openedBy: '',
    wltDrawer: 0,
    wltBalance: 0,
    wltProfit: 0,
    fwOpeningBal: 0,
    fwDrawer: 0,
    fwBalance: 0,
    fwProfit: 0,
    phones: [],
    wltLogs: [],
    fwLogs: [],
    pastShifts: [],
    savedDailyWalletReports: [],
    savedDailyFawryReports: []
  };
  saveDB();
  toast('تم حذف كل البيانات من قاعدة البيانات بنجاح.');
  routeAfterLogin();
}


function downloadBackupJsonFile(silent=false){
  try{
    const jsonStr = JSON.stringify(db, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wasla_wa_samaa_db_${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if(!silent) toast('تم تحميل ملف قاعدة البيانات (.json) بنجاح.');
  }catch(e){
    if(!silent) toast('تعذر تحميل ملف النسخة الاحتياطية.', true);
  }
}

function triggerUploadBackupJsonFile(){
  const inp = document.getElementById('backupFileInput');
  if(inp){
    inp.value = '';
    inp.click();
  }
}

function handleBackupJsonFileUpload(event){
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const parsed = JSON.parse(e.target.result);
      if(!parsed || typeof parsed !== 'object') return toast('ملف النسخة الاحتياطية غير صالح.', true);
      db = { ...db, ...parsed };
      saveDB();
      renderWorkUI();
      routeAfterLogin();
      toast(`تمت استعادة قاعدة البيانات من الملف (${file.name}) بنجاح.`);
    }catch(err){
      toast('تعذر قراءة ملف JSON — تأكد أنه ملف نسخة احتياطية صحيح.', true);
    }
  };
  reader.readAsText(file, 'utf-8');
}

async function bindLiveDatabaseJsonFile(){
  if(!window.showSaveFilePicker){
    toast('متصفحك لا يدعم الربط المباشر التلقائي — استخدم زر تحميل ملف (.json).', true);
    return;
  }
  try{
    const handle = await window.showSaveFilePicker({
      suggestedName: 'wasla_wa_samaa_database.json',
      types: [{
        description: 'JSON Database File',
        accept: { 'application/json': ['.json'] }
      }]
    });
    linkedFileHandle = handle;
    await syncLinkedFile();
    const st = document.getElementById('linkedFileStatus');
    if(st) st.innerHTML = `✅ مرتبط الآن بملف: <b>${handle.name}</b> (أي عملية جديدة ستُحفظ فيه تلقائياً)`;
    toast(`تم ربط قاعدة البيانات بالملف (${handle.name}) للحفظ التلقائي المستمر.`);
  }catch(e){
    if(e && e.name !== 'AbortError') toast('لم يتم ربط الملف.', true);
  }
}

function exportBackupData(){
  const panel = document.getElementById('backupPanel');
  const ta = document.getElementById('backupExportArea');
  if(panel && ta){
    panel.style.display = 'block';
    ta.value = JSON.stringify(db);
    ta.select();
    try{ navigator.clipboard.writeText(ta.value); }catch(e){}
  }
  toast('تم تجهيز ونسخ النسخة الاحتياطية.');
}

function toggleBackupPanel(){
  const panel = document.getElementById('backupPanel');
  if(panel) panel.style.display = (panel.style.display === 'none') ? 'block' : 'none';
}

function importBackupData(){
  const raw = document.getElementById('backupImportArea').value.trim();
  if(!raw) return toast('الصق نص النسخة الاحتياطية أولاً.', true);
  try{
    const parsed = JSON.parse(raw);
    if(!parsed || typeof parsed !== 'object') return toast('نسخة غير صالحة.', true);
    db = { ...db, ...parsed };
    saveDB();
    renderWorkUI();
    toast('تمت استعادة النسخة الاحتياطية بنجاح.');
  }catch(e){
    toast('تعذر قراءة النسخة الاحتياطية.', true);
  }
}



function saveDailyFawryReportSnapshot(){
  if(!Array.isArray(db.savedDailyFawryReports)) db.savedDailyFawryReports = [];
  const fwLogsSnap = JSON.parse(JSON.stringify(db.fwLogs || []));
  const fwCostTotal = fwLogsSnap.reduce((a, b) => a + Number(b.cost || 0), 0);
  const fwPaidTotal = fwLogsSnap.reduce((a, b) => a + Number(b.paid || 0), 0);
  const fwOpenVal = Number(db.fwOpeningBal ?? db.fwBalance ?? 0);
  const fwCloseVal = Number(db.fwBalance || 0);
  db.savedDailyFawryReports.unshift({
    id: Date.now() + Math.random(),
    dayNum: db.dayNum || 1,
    date: db.openDate || todayISO(),
    closedAt: nowHHMM(),
    openingBalance: fwOpenVal,
    transactionsTotal: fwCostTotal,
    paidTotal: fwPaidTotal,
    closingBalance: fwCloseVal,
    profit: computeFawryTotalProfit(fwLogsSnap)
  });
  saveDB();
  renderWorkUI();
  toast('تم حفظ نسخة من تقرير فوري اليومي.');
}

function saveDailyWalletReportSnapshot(){
  if(!Array.isArray(db.savedDailyWalletReports)) db.savedDailyWalletReports = [];
  const phonesSnapshot = JSON.parse(JSON.stringify(db.phones || []));
  const wltLogsSnapshot = JSON.parse(JSON.stringify(db.wltLogs || []));
  const phonesTotal = phonesSnapshot.reduce((a, b) => a + Number(b.balance || 0), 0);
  const drawerCash = Number(db.wltDrawer || 0);
  const commSum = wltLogsSnapshot.reduce((a, b) => a + Number(b.profit || 0), 0);
  const feeExpSum = wltLogsSnapshot.filter(l => l.type === 'سحب محفظة' || l.type === 'تحويل محافظ').reduce((a, b) => a + Number(b.fee || 0), 0);
  const netProfit = commSum - feeExpSum;

  const repObj = {
    id: Date.now() + Math.random(),
    dayNum: db.dayNum || 1,
    date: db.openDate || todayISO(),
    openTime: db.openTime || '-',
    closeDate: todayISO(),
    savedAt: nowHHMM(),
    openedBy: db.openedBy || '-',
    closedBy: currentUser ? currentUser.name : '-',
    transactions: wltLogsSnapshot,
    netProfit,
    phones: phonesSnapshot,
    phonesTotal,
    drawerCash,
    totalCustody: phonesTotal + drawerCash
  };

  const existingIdx = db.savedDailyWalletReports.findIndex(r => String(r.date) === String(repObj.date) && Number(r.dayNum) === Number(repObj.dayNum));
  if(existingIdx >= 0){
    db.savedDailyWalletReports[existingIdx] = repObj;
  }else{
    db.savedDailyWalletReports.unshift(repObj);
  }
  saveDB();
  renderWorkUI();
  toast(`تم حفظ نسخة تقرير المحفظة اليومي ليوم ${repObj.date} في أسفل الصفحة.`);
}


function viewSavedFwReport(repId){
  const list = db.savedDailyFawryReports || [];
  const rep = list.find(r => String(r.id) === String(repId));
  if(!rep) return toast('تعذر العثور على نسخة تقرير فوري المحفوظة.', true);

  const card = document.getElementById('savedFwReportDetailCard');
  if(!card) return;
  card.style.display = 'block';

  const repProf = (rep.transactions && rep.transactions.length) ? computeFawryTotalProfit(rep.transactions) : Number(rep.profit || 0);
  const txCostSum = (rep.transactions && rep.transactions.length)
    ? rep.transactions.reduce((a, b) => a + Number(b.cost || 0), 0)
    : Number(rep.transactionsTotal || 0);
  const txPaidSum = (rep.transactions && rep.transactions.length)
    ? rep.transactions.reduce((a, b) => a + Number(b.paid || 0), 0)
    : Number(rep.paidTotal || 0);

  document.getElementById('savedFwDetailTitle').textContent = `نسخة تقرير فوري اليومي — يومية #${rep.dayNum} (${rep.date || '-'})`;
  document.getElementById('savedFwDetailAudit').innerHTML = `التاريخ: <b>${rep.date || '-'}</b> | وقت الحفظ / الإغلاق: <b>${rep.closedAt || '-'}</b>`;

  document.getElementById('savedFwDetailOpenBal').textContent = Number(rep.openingBalance || 0).toFixed(2);
  document.getElementById('savedFwDetailTxTotal').textContent = txCostSum.toFixed(2);
  document.getElementById('savedFwDetailCloseBal').textContent = Number(rep.closingBalance || 0).toFixed(2);
  document.getElementById('savedFwDetailPaidTotal').textContent = txPaidSum.toFixed(2);
  document.getElementById('savedFwDetailProfit').textContent = repProf.toFixed(2);

  const txBody = document.getElementById('savedFwDetailTxBody');
  const txs = rep.transactions || [];
  txBody.innerHTML = txs.length
    ? txs.map(l => `<tr>
        <td>${l.time || '-'}</td>
        <td><b>${l.target || '-'}</b></td>
        <td>${Number(l.cost || 0).toFixed(2)}</td>
        <td><b>${Number(l.paid || 0).toFixed(2)}</b></td>
        <td style="color:#059669"><b>${calcFwTxProfit(l).toFixed(2)}</b></td>
      </tr>`).join('')
    : '<tr><td colspan="5" style="color:#94a3b8">لا توجد معاملات فوري محفوظة في هذا التقرير</td></tr>';

  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeSavedFwReportDetail(){
  const card = document.getElementById('savedFwReportDetailCard');
  if(card) card.style.display = 'none';
}

function viewSavedDailyReport(repId){
  const list = db.savedDailyWalletReports || [];
  const rep = list.find(r => String(r.id) === String(repId));
  if(!rep) return toast('تعذر العثور على النسخة المحفوظة.', true);

  const card = document.getElementById('savedDailyReportDetailCard');
  if(!card) return;
  card.style.display = 'block';

  document.getElementById('savedDailyDetailTitle').textContent = `نسخة تقرير المحفظة اليومي — يومية #${rep.dayNum} (${rep.date})`;
  document.getElementById('savedDailyDetailAudit').innerHTML = `فتح اليومية: <b>${rep.date || '-'}</b> (${rep.openTime || '-'}) بواسطة <b>${rep.openedBy || '-'}</b><br>إغلاق / حفظ التقرير: <b>${rep.closeDate || rep.date || '-'}</b> (${rep.savedAt || '-'}) بواسطة <b>${rep.closedBy || '-'}</b>`;

  const txBody = document.getElementById('savedDailyDetailTxBody');
  const txs = rep.transactions || [];
  txBody.innerHTML = txs.length
    ? txs.map(l => {
        const isFee = (l.type === 'سحب محفظة' || l.type === 'تحويل محافظ') && Number(l.fee || 0) > 0;
        const pVal = isFee ? -Math.abs(Number(l.fee || 0)) : Number(l.profit || 0);
        const pColor = pVal < 0 ? '#dc2626' : '#059669';
        return `<tr>
          <td>${l.time || '-'}</td>
          <td><b>${l.type}</b></td>
          <td>${l.phone || '-'}</td>
          <td><b>${Number(l.amount || 0).toFixed(2)}</b></td>
          <td style="color:${pColor};font-weight:700">${pVal.toFixed(2)}</td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="5" style="color:#94a3b8">لا توجد معاملات محفوظة في هذا اليوم</td></tr>';

  const netP = Number(rep.netProfit || 0);
  const netPEl = document.getElementById('savedDailyDetailNetProfit');
  netPEl.textContent = netP.toFixed(2);
  netPEl.style.color = netP < 0 ? '#dc2626' : '#059669';

  const phs = rep.phones || [];
  const phBody = document.getElementById('savedDailyDetailPhonesBody');
  phBody.innerHTML = phs.length
    ? phs.map((p, idx) => `<tr>
        <td>${idx + 1}</td>
        <td><b>${p.number}</b></td>
        <td>${p.provider}</td>
        <td style="color:#059669"><b>${Number(p.balance || 0).toFixed(2)}</b></td>
      </tr>`).join('')
    : '<tr><td colspan="4" style="color:#94a3b8">لا توجد أرقام محفوظة</td></tr>';

  const linesTotal = Number(rep.phonesTotal || 0);
  const drwTotal = Number(rep.drawerCash || 0);
  const custTotal = Number(rep.totalCustody ?? (linesTotal + drwTotal));

  document.getElementById('savedDailyDetailSumLines').textContent = linesTotal.toFixed(2);
  document.getElementById('savedDailyDetailSumDrawer').textContent = drwTotal.toFixed(2);
  document.getElementById('savedDailyDetailGrandCustody').textContent = custTotal.toFixed(2);

  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeSavedDailyReportDetail(){
  const card = document.getElementById('savedDailyReportDetailCard');
  if(card) card.style.display = 'none';
}


function deleteSavedFwDailyReport(repId){
  if(!confirm('هل تريد حذف هذه النسخة المحفوظة من تقرير فوري اليومي؟')) return;
  db.savedDailyFawryReports = (db.savedDailyFawryReports || []).filter(r => String(r.id) !== String(repId));
  saveDB();
  renderWorkUI();
  toast('تم حذف النسخة المحفوظة من تقرير فوري اليومي.');
}

function deleteSavedDailyReport(repId){
  if(!confirm('هل تريد حذف هذه النسخة المحفوظة من السجل؟')) return;
  db.savedDailyWalletReports = (db.savedDailyWalletReports || []).filter(r => String(r.id) !== String(repId));
  saveDB();
  closeSavedDailyReportDetail();
  renderWorkUI();
  toast('تم حذف النسخة المحفوظة.');
}

function viewPastShiftDetails(dayNum){
  const sh = (db.pastShifts || []).find(s => Number(s.dayNum) === Number(dayNum));
  if(!sh) return toast('تعذر العثور على اليومية.', true);
  const rep = sh.dailyWalletReport || {};
  const phList = rep.phones || sh.phonesSnapshot || [];
  const phSum = phList.reduce((a, b) => a + Number(b.balance || 0), 0);
  const drwVal = Number(rep.drawerCash ?? sh.wltDrawer ?? 0);
  const custVal = Number(rep.totalCustody ?? sh.wltCustody ?? (phSum + drwVal));
  const netP = Number(rep.netProfit ?? sh.wltProfit ?? 0);

  const card = document.getElementById('pastShiftDetailCard');
  card.style.display = 'block';
  document.getElementById('pastShiftDetailTitle').textContent = `تفصيلة اليومية #${sh.dayNum} — فتح: ${sh.openDate || '-'} (${sh.openTime || '-'}) | إغلاق: ${sh.closeDate || sh.openDate || '-'} (${sh.closedAt || '-'})`;

  const auditEl = document.getElementById('detShiftAuditBox');
  if(auditEl){
    auditEl.innerHTML = `تاريخ الفتح: <b>${sh.openDate || '-'}</b> (${sh.openTime || '-'}) بواسطة <b>${sh.openedBy || '-'}</b><br>تاريخ الإغلاق: <b>${sh.closeDate || sh.openDate || '-'}</b> (${sh.closedAt || '-'}) بواسطة <b>${sh.closedBy || '-'}</b>`;
  }

  document.getElementById('detWltDrawer').textContent = drwVal.toFixed(2);
  document.getElementById('detWltBal').textContent = phSum.toFixed(2);
  const detPEl = document.getElementById('detWltProfit');
  detPEl.textContent = netP.toFixed(2);
  detPEl.style.color = netP < 0 ? '#dc2626' : '#059669';
  if(document.getElementById('detWltCustody')) document.getElementById('detWltCustody').textContent = custVal.toFixed(2);

  const detPhBody = document.getElementById('detWltPhonesBody');
  if(detPhBody){
    detPhBody.innerHTML = phList.length
      ? phList.map(p => `<tr><td><b>${p.number}</b></td><td>${p.provider}</td><td style="color:#059669"><b>${Number(p.balance || 0).toFixed(2)}</b></td></tr>`).join('')
      : '<tr><td colspan="3" style="color:#94a3b8">لا توجد أرقام مسجلة</td></tr>';
  }
  document.getElementById('detWltLogsBody').innerHTML = (sh.wltLogs && sh.wltLogs.length)
    ? sh.wltLogs.map(l => `<tr><td>${l.time}</td><td>${l.type}</td><td><b>${l.phone || '-'}</b></td><td>${Number(l.amount || 0).toFixed(2)}</td><td style="color:#059669"><b>${Number(l.profit || 0).toFixed(2)}</b></td></tr>`).join('')
    : '<tr><td colspan="5" style="color:#94a3b8">لا توجد عمليات محافظ</td></tr>';

  document.getElementById('detFwDrawer').textContent = Number(sh.fwDrawer || 0).toFixed(2);
  document.getElementById('detFwBal').textContent = Number(sh.fwBalance || 0).toFixed(2);
  const detFwProf = (sh.fwLogs && sh.fwLogs.length) ? computeFawryTotalProfit(sh.fwLogs) : Number(sh.fwProfit || 0);
  document.getElementById('detFwProfit').textContent = detFwProf.toFixed(2);
  document.getElementById('detFwLogsBody').innerHTML = (sh.fwLogs && sh.fwLogs.length)
    ? sh.fwLogs.map(l => `<tr><td>${l.time}</td><td><b>${l.target || '-'}</b></td><td>${Number(l.cost || 0).toFixed(2)}</td><td>${Number(l.paid || 0).toFixed(2)}</td><td style="color:#059669"><b>${calcFwTxProfit(l).toFixed(2)}</b></td></tr>`).join('')
    : '<tr><td colspan="5" style="color:#94a3b8">لا توجد عمليات فوري</td></tr>';
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closePastShiftDetail(){
  document.getElementById('pastShiftDetailCard').style.display = 'none';
}

function renderWorkUI(){
  document.getElementById('liveWltDrawer').textContent = Number(db.wltDrawer || 0).toFixed(2);
  document.getElementById('liveWltBal').textContent = Number(db.wltBalance || 0).toFixed(2);
  const wltP = Number(db.wltProfit || 0);
  const liveWltPEl = document.getElementById('liveWltProfit');
  liveWltPEl.textContent = wltP.toFixed(2);
  liveWltPEl.style.color = wltP < 0 ? '#dc2626' : '#059669';
  document.getElementById('liveFwDrawer').textContent = Number(db.fwDrawer || 0).toFixed(2);
  document.getElementById('liveFwBal').textContent = Number(db.fwBalance || 0).toFixed(2);
  document.getElementById('liveFwProfit').textContent = Number(db.fwProfit || 0).toFixed(2);

  const sel = document.getElementById('wltTxPhone');
  sel.innerHTML = db.phones.length
    ? db.phones.map(p => `<option value="${p.id}">${p.number} (${p.provider} - ${Number(p.balance).toFixed(2)})</option>`).join('')
    : '<option value="">-- أضف رقم محفظة أولاً --</option>';

  const optsHtml = db.phones.length
    ? db.phones.map(p => `<option value="${p.id}">${p.number} (${p.provider} - ${Number(p.balance).toFixed(2)})</option>`).join('')
    : '<option value="">-- أضف رقم محفظة أولاً --</option>';
  if(document.getElementById('mgmtWithdrawPhone')) document.getElementById('mgmtWithdrawPhone').innerHTML = optsHtml;
  if(document.getElementById('mgmtFromPhone')) document.getElementById('mgmtFromPhone').innerHTML = optsHtml;
  if(document.getElementById('mgmtToPhone')) document.getElementById('mgmtToPhone').innerHTML = optsHtml;

  const mgmtBody = document.getElementById('mgmtLogsBody');
  if(mgmtBody){
    const mLogs = db.wltLogs.filter(l => l.type === 'سحب محفظة' || l.type === 'تحويل محافظ');
    mgmtBody.innerHTML = mLogs.length
      ? mLogs.map(l => `<tr>
          <td>${l.time}</td>
          <td><span class="badge b-wlt">${l.type}</span></td>
          <td><b>${l.phone || '-'}</b></td>
          <td><b>${Number(l.amount || 0).toFixed(2)}</b></td>
          <td style="color:#dc2626"><b>${Number(l.fee || 0).toFixed(2)}</b></td>
          <td><button type="button" class="btn b-red b-sm" onclick="deleteWalletTx('${l.id}')">X</button></td>
        </tr>`).join('')
      : '<tr><td colspan="6" style="color:#94a3b8">لا توجد حركات سحب أو تحويل محافظ</td></tr>';
  }

  const shiftTimingHtml = `يومية <b>#${db.dayNum || 1}</b> | تاريخ الفتح: <b>${db.openDate || todayISO()}</b> (${db.openTime || '-'}) | الإغلاق: <b>مفتوحة الآن</b>`;
  if(document.getElementById('repWltShiftDateBox')) document.getElementById('repWltShiftDateBox').innerHTML = shiftTimingHtml;
  if(document.getElementById('repFwShiftDateBox')) document.getElementById('repFwShiftDateBox').innerHTML = shiftTimingHtml;

  const liveFwProfitSum = computeFawryTotalProfit(db.fwLogs || []);
  db.fwProfit = liveFwProfitSum;

  const liveFwPEl = document.getElementById('liveFwProfit');
  if(liveFwPEl){
    liveFwPEl.textContent = liveFwProfitSum.toFixed(2);
    liveFwPEl.style.color = liveFwProfitSum < 0 ? '#dc2626' : '#1e3a8a';
  }

  document.getElementById('repFwDrawer').textContent = Number(db.fwDrawer || 0).toFixed(2);
  document.getElementById('repFwBal').textContent = Number(db.fwBalance || 0).toFixed(2);
  const repFwPEl = document.getElementById('repFwProfit');
  if(repFwPEl){
    repFwPEl.textContent = liveFwProfitSum.toFixed(2);
    repFwPEl.style.color = liveFwProfitSum < 0 ? '#dc2626' : '#1e3a8a';
  }
  document.getElementById('repFwLogsBody').innerHTML = db.fwLogs.length
    ? db.fwLogs.map(l => {
      const rp = calcFwTxProfit(l);
      return `<tr><td>${l.time}</td><td><span class="badge b-fw">${l.target}</span></td><td>${Number(l.paid).toFixed(2)}</td><td><b>${rp.toFixed(2)}</b></td><td><button type="button" class="btn b-red b-sm" onclick="deleteFawryTx('${l.id}')">X</button></td></tr>`;
    }).join('')
    : '<tr><td colspan="5" style="color:#94a3b8">لا توجد عمليات</td></tr>';

  const wdFees = db.wltLogs.filter(l => l.type === 'سحب محفظة').reduce((a, b) => a + Number(b.fee || 0), 0);
  const trFees = db.wltLogs.filter(l => l.type === 'تحويل محافظ').reduce((a, b) => a + Number(b.fee || 0), 0);
  if(document.getElementById('mgmtSumWithdrawFee')) document.getElementById('mgmtSumWithdrawFee').textContent = wdFees.toFixed(2);
  if(document.getElementById('mgmtSumTransferFee')) document.getElementById('mgmtSumTransferFee').textContent = trFees.toFixed(2);
  if(document.getElementById('mgmtSumTotalFee')) document.getElementById('mgmtSumTotalFee').textContent = (wdFees + trFees).toFixed(2);

  const qPh = (document.getElementById('phoneSearchInput') ? document.getElementById('phoneSearchInput').value.trim().toLowerCase() : '');
  const filteredPhones = db.phones.filter(p => !qPh || String(p.number).toLowerCase().includes(qPh) || String(p.provider).toLowerCase().includes(qPh));
  const phBody = document.getElementById('phonesListBody');
  phBody.innerHTML = filteredPhones.length
    ? filteredPhones.map((p) => {
      const realIdx = db.phones.findIndex(x => String(x.id) === String(p.id));
      const dSum = db.wltLogs.filter(l => l.type === 'إيداع' && (String(l.phoneId) === String(p.id) || l.phone === p.number)).reduce((a, b) => a + Number(b.amount || 0), 0);
      const wSum = db.wltLogs.filter(l => l.type === 'سحب' && (String(l.phoneId) === String(p.id) || l.phone === p.number)).reduce((a, b) => a + Number(b.amount || 0), 0);
      const mWdSum = db.wltLogs.filter(l => l.type === 'سحب محفظة' && String(l.phoneId) === String(p.id)).reduce((a, b) => a + Number(b.amount || 0), 0);
      const mTrSum = db.wltLogs.filter(l => l.type === 'تحويل محافظ' && (String(l.fromPhoneId) === String(p.id) || String(l.toPhoneId) === String(p.id))).reduce((a, b) => a + Number(b.amount || 0), 0);
      return `<tr>
        <td><b>${p.number}</b></td>
        <td>${p.provider}</td>
        <td><b>${Number(p.balance).toFixed(2)}</b></td>
        <td><small>إيداع: ${dSum.toFixed(0)}<br>سحب: ${wSum.toFixed(0)}</small></td>
        <td><small>سحب م: ${mWdSum.toFixed(0)}<br>تحويل: ${mTrSum.toFixed(0)}</small></td>
        <td style="white-space:nowrap">
          ${hasUserPermission('canEditBalances') ? `<button type="button" class="btn b-blue b-sm" onclick="editWalletPhoneBalance('${p.id}')">تعديل</button>` : ''}
          ${hasUserPermission('canManagePhones') ? `<button type="button" class="btn b-red b-sm" onclick="delWalletPhone(${realIdx})">X</button>` : ''}
        </td>
      </tr>`;
    }).join('')
    : '<tr><td colspan="6" style="color:#94a3b8">لا توجد أرقام مطابقة</td></tr>';

  const commSum = db.wltLogs.reduce((a, b) => a + Number(b.profit || 0), 0);
  const feeExpSum = db.wltLogs.filter(l => l.type === 'سحب محفظة' || l.type === 'تحويل محافظ').reduce((a, b) => a + Number(b.fee || 0), 0);
  const liveNetProfit = commSum - feeExpSum;
  db.wltProfit = liveNetProfit;

  if(document.getElementById('repWltComm')) document.getElementById('repWltComm').textContent = commSum.toFixed(2);
  if(document.getElementById('repWltFees')) document.getElementById('repWltFees').textContent = (-Math.abs(feeExpSum)).toFixed(2);

  const liveWltPEl2 = document.getElementById('liveWltProfit');
  if(liveWltPEl2){
    liveWltPEl2.textContent = liveNetProfit.toFixed(2);
    liveWltPEl2.style.color = liveNetProfit < 0 ? '#dc2626' : '#059669';
  }

  const repWltPEl2 = document.getElementById('repWltProfit');
  if(repWltPEl2){
    repWltPEl2.textContent = liveNetProfit.toFixed(2);
    repWltPEl2.style.color = liveNetProfit < 0 ? '#dc2626' : '#059669';
  }

  const qRep = (document.getElementById('repSearchInput') ? document.getElementById('repSearchInput').value.trim().toLowerCase() : '');
  const fType = (document.getElementById('repTypeFilter') ? document.getElementById('repTypeFilter').value : 'all');
  const filteredWltLogs = db.wltLogs.filter(l => {
    const matchType = (fType === 'all' || l.type === fType);
    const matchQ = (!qRep || String(l.phone || '').toLowerCase().includes(qRep) || String(l.type || '').toLowerCase().includes(qRep));
    return matchType && matchQ;
  });

  document.getElementById('repWltLogsBody').innerHTML = filteredWltLogs.length
    ? filteredWltLogs.map(l => {
      const hasFeeExpense = (l.type === 'سحب محفظة' || l.type === 'تحويل محافظ') && Number(l.fee || 0) > 0;
      const profVal = hasFeeExpense ? (-Math.abs(Number(l.fee || 0))).toFixed(2) : Number(l.profit).toFixed(2);
      const profStyle = hasFeeExpense ? 'color:#dc2626;font-weight:700' : 'color:#059669;font-weight:700';
      return `<tr><td>${l.time}</td><td><span class="badge b-wlt">${l.type}</span></td><td>${Number(l.amount).toFixed(2)}</td><td style="${profStyle}">${profVal}</td><td><button type="button" class="btn b-red b-sm" onclick="deleteWalletTx('${l.id}')">X</button></td></tr>`;
    }).join('')
    : '<tr><td colspan="5" style="color:#94a3b8">لا توجد عمليات مطابقة</td></tr>';


  // تحديث صفحة تقرير المحفظة اليومي
  const dailyTitle = document.getElementById('dailyRepHeaderTitle');
  if(dailyTitle){
    dailyTitle.textContent = `تقرير المحفظة اليومي #${db.dayNum || 1} — بتاريخ ${db.openDate || todayISO()}`;
  }

  const allTxBody = document.getElementById('dailyAllTxBody');
  if(allTxBody){
    const wltItems = (db.wltLogs || []).map(l => {
      const isFee = (l.type === 'سحب محفظة' || l.type === 'تحويل محافظ') && Number(l.fee || 0) > 0;
      const netRowProfit = isFee ? -Math.abs(Number(l.fee || 0)) : Number(l.profit || 0);
      return {
        time: l.time || '',
        type: l.type,
        detail: l.phone || '-',
        amount: Number(l.amount || 0),
        profit: netRowProfit
      };
    });

    allTxBody.innerHTML = wltItems.length
      ? wltItems.map(item => {
          const pColor = item.profit < 0 ? '#dc2626' : '#059669';
          return `<tr>
            <td>${item.time}</td>
            <td><b>${item.type}</b></td>
            <td>${item.detail}</td>
            <td><b>${item.amount.toFixed(2)}</b></td>
            <td style="color:${pColor};font-weight:700">${item.profit.toFixed(2)}</td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="5" style="color:#94a3b8">لا توجد معاملات مسجلة في اليومية الحالية</td></tr>';
  }

  const dailyWltNet = Number(liveNetProfit || 0);
  const elDailyWltP = document.getElementById('dailyNetWltProfit');
  if(elDailyWltP){
    elDailyWltP.textContent = dailyWltNet.toFixed(2);
    elDailyWltP.style.color = dailyWltNet < 0 ? '#dc2626' : '#059669';
  }

  const dailyPhonesBody = document.getElementById('dailyPhonesBalBody');
  const phonesTotalBal = (db.phones || []).reduce((a, b) => a + Number(b.balance || 0), 0);
  if(dailyPhonesBody){
    dailyPhonesBody.innerHTML = (db.phones && db.phones.length)
      ? db.phones.map((p, idx) => `<tr>
          <td>${idx + 1}</td>
          <td><b>${p.number}</b></td>
          <td>${p.provider}</td>
          <td style="color:#059669"><b>${Number(p.balance || 0).toFixed(2)}</b></td>
        </tr>`).join('')
      : '<tr><td colspan="4" style="color:#94a3b8">لا توجد أرقام موبايلات مسجلة</td></tr>';
  }
  if(document.getElementById('dailyPhonesTotalCell')) document.getElementById('dailyPhonesTotalCell').textContent = phonesTotalBal.toFixed(2);

  const wltDrawerVal = Number(db.wltDrawer || 0);
  const grandCustody = phonesTotalBal + wltDrawerVal;

  if(document.getElementById('dailySumWltLines')) document.getElementById('dailySumWltLines').textContent = phonesTotalBal.toFixed(2);
  if(document.getElementById('dailySumWltDrawer')) document.getElementById('dailySumWltDrawer').textContent = wltDrawerVal.toFixed(2);
  if(document.getElementById('dailyGrandCustody')) document.getElementById('dailyGrandCustody').textContent = grandCustody.toFixed(2);


  const savedDailyBody = document.getElementById('savedDailyReportsBody');
  if(savedDailyBody){
    const sList = db.savedDailyWalletReports || [];
    savedDailyBody.innerHTML = sList.length
      ? sList.map(r => {
          const pCol = Number(r.netProfit || 0) < 0 ? '#dc2626' : '#059669';
          return `<tr>
            <td><b>#${r.dayNum}</b></td>
            <td><b>${r.date || '-'}</b><br><small style="color:#64748b">${r.openTime || '-'}</small></td>
            <td><b>${r.closeDate || r.date || '-'}</b><br><small style="color:#64748b">${r.savedAt || '-'}</small></td>
            <td style="color:${pCol}"><b>${Number(r.netProfit || 0).toFixed(2)}</b></td>
            <td style="color:#059669"><b>${Number(r.phonesTotal || 0).toFixed(2)}</b></td>
            <td style="color:#1e3a8a"><b>${Number(r.drawerCash || 0).toFixed(2)}</b></td>
            <td><b>${Number(r.totalCustody || 0).toFixed(2)}</b></td>
            <td>
              <button type="button" class="btn b-blue b-sm" onclick="viewSavedDailyReport('${r.id}')">عرض</button>
              <button type="button" class="btn b-red b-sm" onclick="deleteSavedDailyReport('${r.id}')">X</button>
            </td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="8" style="color:#94a3b8">لا توجد نسخ محفوظة بعد — اضغط "حفظ نسخة من تقرير المحفظة اليومي" أو أغلق اليومية</td></tr>';
  }


  // تحديث صفحة تقرير فوري اليومي
  const fwDailyTitle = document.getElementById('fwDailyRepHeaderTitle');
  if(fwDailyTitle){
    fwDailyTitle.textContent = `تقرير فوري اليومي #${db.dayNum || 1} — بتاريخ ${db.openDate || todayISO()}`;
  }
  const fwOpenBalVal = Number(db.fwOpeningBal ?? db.fwBalance ?? 0);
  const fwLogsArr = db.fwLogs || [];
  const fwTxCostSum = fwLogsArr.reduce((a, b) => a + Number(b.cost || 0), 0);
  const fwTxPaidSum = fwLogsArr.reduce((a, b) => a + Number(b.paid || 0), 0);
  const fwCloseBalVal = Number(db.fwBalance || 0);
  const fwProfitVal = Number(db.fwProfit || 0);

  if(document.getElementById('fwDailyOpenBal')) document.getElementById('fwDailyOpenBal').textContent = fwOpenBalVal.toFixed(2);
  if(document.getElementById('fwDailyTxTotal')) document.getElementById('fwDailyTxTotal').textContent = fwTxCostSum.toFixed(2);
  if(document.getElementById('fwDailyCloseBal')) document.getElementById('fwDailyCloseBal').textContent = fwCloseBalVal.toFixed(2);

  if(document.getElementById('fwSumOpenBal')) document.getElementById('fwSumOpenBal').textContent = fwOpenBalVal.toFixed(2);
  if(document.getElementById('fwSumTxCost')) document.getElementById('fwSumTxCost').textContent = fwTxCostSum.toFixed(2);
  if(document.getElementById('fwSumTxPaid')) document.getElementById('fwSumTxPaid').textContent = fwTxPaidSum.toFixed(2);
  if(document.getElementById('fwSumProfit')) document.getElementById('fwSumProfit').textContent = computeFawryTotalProfit(db.fwLogs || []).toFixed(2);
  if(document.getElementById('fwGrandCloseBal')) document.getElementById('fwGrandCloseBal').textContent = fwCloseBalVal.toFixed(2);

  const fwDailyBody = document.getElementById('fwDailyTxBody');
  if(fwDailyBody){
    fwDailyBody.innerHTML = fwLogsArr.length
      ? fwLogsArr.map(l => `<tr>
          <td>${l.time || '-'}</td>
          <td><b>${l.target || '-'}</b></td>
          <td>${Number(l.cost || 0).toFixed(2)}</td>
          <td><b>${Number(l.paid || 0).toFixed(2)}</b></td>
          <td style="color:#059669"><b>${Number(l.profit || 0).toFixed(2)}</b></td>
        </tr>`).join('')
      : '<tr><td colspan="5" style="color:#94a3b8">لا توجد معاملات فوري اليوم</td></tr>';
  }

  const savedFwBody = document.getElementById('savedFwDailyReportsBody');
  if(savedFwBody){
    const sFwList = db.savedDailyFawryReports || [];
    savedFwBody.innerHTML = sFwList.length
      ? sFwList.map(r => {
          const repProf = (r.transactions && r.transactions.length) ? computeFawryTotalProfit(r.transactions) : Number(r.profit || 0);
          return `<tr>
            <td><b>#${r.dayNum}</b></td>
            <td>${r.date || '-'}</td>
            <td>${Number(r.openingBalance || 0).toFixed(2)}</td>
            <td>${Number(r.transactionsTotal || 0).toFixed(2)}</td>
            <td><b>${Number(r.closingBalance || 0).toFixed(2)}</b></td>
            <td style="color:#059669"><b>${repProf.toFixed(2)}</b></td>
            <td>
              <button type="button" class="btn b-blue b-sm" onclick="viewSavedFwReport('${r.id}')">عرض</button>
              <button type="button" class="btn b-red b-sm" onclick="deleteSavedFwDailyReport('${r.id}')">X</button>
            </td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="7" style="color:#94a3b8">لا توجد نسخ محفوظة بعد</td></tr>';
  }

  document.getElementById('shiftInfoBox').innerHTML = `رقم اليومية: <b>#${db.dayNum}</b><br>تاريخ ووقت الفتح: <b>${db.openDate} (${db.openTime || '-'})</b><br>فتحت بواسطة: <b>${db.openedBy || '-'}</b><br>الحالة: <b>مفتوحة</b>`;

  const pastBody = document.getElementById('pastShiftsBody');
  if(pastBody){
    const list = db.pastShifts || [];
    pastBody.innerHTML = list.length
      ? list.map(s => `<tr>
          <td><b>#${s.dayNum}</b></td>
          <td><b>${s.openDate || '-'}</b><br><small style="color:#64748b">${s.openTime || '-'}</small></td>
          <td><b>${s.closeDate || s.openDate || '-'}</b><br><small style="color:#64748b">${s.closedAt || '-'}</small></td>
          <td style="color:#059669"><b>${Number(s.wltProfit || 0).toFixed(2)}</b></td>
          <td style="color:#1e3a8a"><b>${((s.fwLogs && s.fwLogs.length) ? computeFawryTotalProfit(s.fwLogs) : Number(s.fwProfit || 0)).toFixed(2)}</b></td>
          <td style="white-space:nowrap">
            <button type="button" class="btn b-blue b-sm" onclick="viewPastShiftDetails(${s.dayNum})">تفاصيل</button>
            ${(currentUser && currentUser.role === 'admin') ? `<button type="button" class="btn b-red b-sm" onclick="deletePastShift(${s.dayNum})">حذف</button>` : ''}
          </td>
        </tr>`).join('')
      : '<tr><td colspan="6" style="color:#94a3b8">لا توجد يوميات قديمة بعد</td></tr>';
  }

  if(document.getElementById('cloudDbUrlInput') && document.activeElement !== document.getElementById('cloudDbUrlInput')){
    document.getElementById('cloudDbUrlInput').value = CLOUD_SYNC_CONFIG.databaseUrl || '';
  }
  if(document.getElementById('cloudWorkspaceKeyInput') && document.activeElement !== document.getElementById('cloudWorkspaceKeyInput')){
    document.getElementById('cloudWorkspaceKeyInput').value = CLOUD_SYNC_CONFIG.workspaceKey || 'wasla_wa_samaa_shared_db';
  }
  if(document.getElementById('cloudSyncStatusBox') && !document.getElementById('cloudSyncStatusBox').innerHTML){
    setCloudStatusBadge(
      CLOUD_SYNC_CONFIG.databaseUrl
        ? `✅ متصل بالسحابة — معرف المزامنة: <b>${CLOUD_SYNC_CONFIG.workspaceKey}</b>`
        : 'وضع المزامنة الحالي: <b>محلي فقط</b> (أدخل رابط Firebase Realtime Database لحفظ ومزامنة البيانات بين أي جهاز).',
      false
    );
  }

  renderAdminUsersPanel();
  applyHiddenTabsAndFieldsForUser();
  renderWeeklyReport();
  renderHeader();
}

loadDB();
renderHeader();
renderLogin();

const PERMISSION_LABELS_AR = {
  canEditBalances: 'تعديل أرصدة الموبايلات والدرج وماكينة فوري',
  canDeleteTx: 'حذف / مسح العمليات المسجلة',
  canViewReports: 'الاطلاع على التقارير واليوميات السابقة',
  canManagePhones: 'إضافة وحذف أرقام المحافظ',
  canManageWallets: 'تنفيذ السحب والتحويل من إدارة المحافظ',
  canCloseDay: 'إغلاق اليومية وترحيل الأرصدة',
  canResetDb: 'حذف كل البيانات من قاعدة البيانات'
};

function renderAdminUsersPanel(){
  const adminBtn = document.getElementById('tabBtn-admin');
  const isAdmin = Boolean(currentUser && currentUser.role === 'admin');
  if(adminBtn){
    adminBtn.style.display = isAdmin ? '' : 'none';
  }
  if(!isAdmin){
    const adminSec = document.getElementById('workTab-admin');
    if(adminSec) adminSec.style.display = 'none';
    return;
  }

  const list = getActiveUsersList();
  db.users = list;

  const tbody = document.getElementById('adminUsersTableBody');
  if(tbody){
    tbody.innerHTML = list.map(u => `
      <tr>
        <td><input type="text" id="admUserName_${u.id}" value="${u.name.replace(/"/g, '&quot;')}" style="margin-bottom:0"></td>
        <td><input type="text" id="admUserPin_${u.id}" value="${u.pin.replace(/"/g, '&quot;')}" inputmode="numeric" style="margin-bottom:0;text-align:center;font-weight:700"></td>
        <td>
          <select id="admUserRole_${u.id}" style="margin-bottom:0">
            <option value="cashier" ${u.role === 'cashier' ? 'selected' : ''}>كاشير / موظف</option>
            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>مسؤول</option>
          </select>
        </td>
        <td style="white-space:nowrap">
          <button type="button" class="btn b-green b-sm" onclick="saveEmployeeUserRow('${u.id}')">حفظ</button>
        </td>
        <td style="white-space:nowrap">
          ${list.length > 1 ? `<button type="button" class="btn b-red b-sm" onclick="deleteEmployeeUser('${u.id}')">X</button>` : '-'}
        </td>
      </tr>
    `).join('');
  }

  const permSel = document.getElementById('permTargetUserSelect');
  if(permSel){
    const prevVal = permSel.value;
    permSel.innerHTML = list.map(u => `<option value="${u.id}">${u.name} (${u.role === 'admin' ? 'مسؤول' : 'موظف'})</option>`).join('');
    if(prevVal && list.some(x => String(x.id) === String(prevVal))){
      permSel.value = prevVal;
    }
  }
  renderAdminPermissionsForm();
}

function saveEmployeeUserRow(userId){
  if(!currentUser || currentUser.role !== 'admin') return toast('للمسؤول فقط.', true);
  const nameEl = document.getElementById('admUserName_' + userId);
  const pinEl = document.getElementById('admUserPin_' + userId);
  const roleEl = document.getElementById('admUserRole_' + userId);
  const nextName = nameEl ? nameEl.value.trim() : '';
  const nextPin = pinEl ? pinEl.value.trim() : '';
  const nextRole = roleEl ? roleEl.value : 'cashier';

  if(!nextName) return toast('اكتب اسم اليوزر.', true);
  if(!nextPin || nextPin.length < 3) return toast('اكتب رقماً سرياً (PIN) صالحاً.', true);

  const list = getActiveUsersList();
  const idx = list.findIndex(x => String(x.id) === String(userId));
  if(idx === -1) return toast('تعذر العثور على المستخدم.', true);

  list[idx].name = nextName;
  list[idx].pin = nextPin;
  list[idx].role = nextRole;
  if(nextRole === 'admin'){
    list[idx].permissions = { ...DEFAULT_PERMISSIONS_BY_ROLE.admin };
  }

  db.users = list;
  if(currentUser && String(currentUser.id) === String(userId)){
    currentUser = { ...list[idx] };
    const lbl = document.getElementById('activeUserLabel');
    if(lbl) lbl.textContent = currentUser.name;
  }
  saveDB();
  renderWorkUI();
  toast(`تم تحديث بيانات اليوزر (${nextName}) وحفظها.`);
}

function addEmployeeUser(){
  if(!currentUser || currentUser.role !== 'admin') return toast('للمسؤول فقط.', true);
  const nameEl = document.getElementById('newEmpName');
  const pinEl = document.getElementById('newEmpPin');
  const roleEl = document.getElementById('newEmpRole');
  const name = nameEl ? nameEl.value.trim() : '';
  const pin = pinEl ? pinEl.value.trim() : '';
  const role = roleEl ? roleEl.value : 'cashier';

  if(!name) return toast('اكتب اسم الموظف الجديد.', true);
  if(!pin || pin.length < 3) return toast('اكتب رقماً سرياً (PIN) للموظف.', true);

  const list = getActiveUsersList();
  const newUser = {
    id: Date.now(),
    name,
    pin,
    role,
    permissions: { ...(DEFAULT_PERMISSIONS_BY_ROLE[role] || DEFAULT_PERMISSIONS_BY_ROLE.cashier) }
  };
  list.push(newUser);
  db.users = list;
  if(nameEl) nameEl.value = '';
  if(pinEl) pinEl.value = '';
  saveDB();
  renderWorkUI();
  toast(`تم إضافة حساب الموظف (${name}) بنجاح.`);
}

function deleteEmployeeUser(userId){
  if(!currentUser || currentUser.role !== 'admin') return toast('للمسؤول فقط.', true);
  const list = getActiveUsersList();
  if(list.length <= 1) return toast('يجب بقاء حساب مستخدم واحد على الأقل.', true);
  const target = list.find(x => String(x.id) === String(userId));
  if(!target) return toast('تعذر العثور على الحساب.', true);
  if(!confirm(`تأكيد حذف حساب (${target.name})؟`)) return;

  db.users = list.filter(x => String(x.id) !== String(userId));
  saveDB();
  renderWorkUI();
  toast('تم حذف حساب الموظف.');
}

function renderAdminPermissionsForm(){
  const grid = document.getElementById('adminPermissionsGrid');
  const sel = document.getElementById('permTargetUserSelect');
  if(!grid || !sel) return;

  const list = getActiveUsersList();
  const u = list.find(x => String(x.id) === String(sel.value)) || list[0];
  if(!u) return;

  const perms = { ...(DEFAULT_PERMISSIONS_BY_ROLE[u.role] || DEFAULT_PERMISSIONS_BY_ROLE.cashier), ...(u.permissions || {}) };
  const isFullAdmin = (u.role === 'admin');

  grid.innerHTML = Object.keys(PERMISSION_LABELS_AR).map(key => {
    const checked = isFullAdmin ? true : Boolean(perms[key]);
    const disabled = isFullAdmin ? 'disabled' : '';
    return `
      <label style="display:flex;align-items:center;gap:8px;background:#f8fafc;border:1px solid #e2e8f0;padding:8px 10px;border-radius:8px;margin-bottom:0;cursor:${isFullAdmin ? 'not-allowed' : 'pointer'}">
        <input type="checkbox" id="permChk_${key}" ${checked ? 'checked' : ''} ${disabled} style="width:18px;height:18px;margin:0">
        <span style="font-size:13px;font-weight:700;color:#0f172a">${PERMISSION_LABELS_AR[key]}</span>
      </label>
    `;
  }).join('');
  renderAdminHiddenControls();
}

function saveAdminUserPermissions(){
  if(!currentUser || currentUser.role !== 'admin') return toast('للمسؤول فقط.', true);
  const sel = document.getElementById('permTargetUserSelect');
  if(!sel) return;
  const list = getActiveUsersList();
  const idx = list.findIndex(x => String(x.id) === String(sel.value));
  if(idx === -1) return toast('اختر موظفاً أولاً.', true);

  const u = list[idx];
  if(u.role === 'admin'){
    u.permissions = { ...DEFAULT_PERMISSIONS_BY_ROLE.admin };
  }else{
    const updatedPerms = { ...(DEFAULT_PERMISSIONS_BY_ROLE[u.role] || DEFAULT_PERMISSIONS_BY_ROLE.cashier) };
    Object.keys(PERMISSION_LABELS_AR).forEach(key => {
      const el = document.getElementById('permChk_' + key);
      updatedPerms[key] = el ? Boolean(el.checked) : false;
    });
    u.permissions = updatedPerms;
  }

  db.users = list;
  saveDB();
  renderWorkUI();
  toast(`تم حفظ صلاحيات (${u.name}) بنجاح.`);
}

const HIDEABLE_TABS_AR = {
  mgmt: 'تبويب إدارة المحافظ',
  phones: 'تبويب أرقام المحافظ',
  daily: 'تبويب تقرير المحفظة اليومي',
  fawryDaily: 'تبويب تقرير فوري اليومي',
  reports: 'تبويب التقارير',
  shift: 'تبويب اليومية'
};

const HIDEABLE_FIELDS_AR = {
  liveWltDrawer: 'حقل درج المحافظ',
  liveWltBal: 'حقل أرصدة المحافظ',
  liveWltProfit: 'حقل ربح المحافظ',
  liveFwDrawer: 'حقل درج فوري',
  liveFwBal: 'حقل رصيد فوري',
  liveFwProfit: 'حقل ربح فوري'
};

function applyHiddenTabsAndFieldsForUser(){
  const isAdmin = Boolean(currentUser && currentUser.role === 'admin');
  const list = getActiveUsersList();
  const me = currentUser ? list.find(x => String(x.id) === String(currentUser.id)) : null;
  const hiddenTabs = (!isAdmin && me && Array.isArray(me.hiddenTabs)) ? me.hiddenTabs : [];
  const hiddenFields = (!isAdmin && me && Array.isArray(me.hiddenFields)) ? me.hiddenFields : [];

  Object.keys(HIDEABLE_TABS_AR).forEach(tabKey => {
    const btn = document.getElementById('tabBtn-' + tabKey);
    const sec = document.getElementById('workTab-' + tabKey);
    const shouldHide = hiddenTabs.includes(tabKey);
    if(btn) btn.style.display = shouldHide ? 'none' : '';
    if(shouldHide && sec && sec.style.display !== 'none'){
      sec.style.display = 'none';
      if(btn) btn.classList.remove('active');
      const opsBtn = document.getElementById('tabBtn-ops');
      const opsSec = document.getElementById('workTab-ops');
      if(opsBtn) opsBtn.classList.add('active');
      if(opsSec) opsSec.style.display = 'block';
    }
  });

  document.querySelectorAll('[data-hide-key]').forEach(el => {
    const k = el.getAttribute('data-hide-key');
    el.style.display = hiddenFields.includes(k) ? 'none' : '';
  });

  const canEditBal = hasUserPermission('canEditBalances');
  document.querySelectorAll('[data-perm-edit-balance]').forEach(el => {
    el.style.display = canEditBal ? '' : 'none';
  });
}

function renderAdminHiddenControls(){
  const tabsGrid = document.getElementById('adminHiddenTabsGrid');
  const fieldsGrid = document.getElementById('adminHiddenFieldsGrid');
  const sel = document.getElementById('permTargetUserSelect');
  if(!tabsGrid || !fieldsGrid || !sel) return;

  const list = getActiveUsersList();
  const u = list.find(x => String(x.id) === String(sel.value)) || list[0];
  if(!u) return;

  const isFullAdmin = (u.role === 'admin');
  const hTabs = Array.isArray(u.hiddenTabs) ? u.hiddenTabs : [];
  const hFields = Array.isArray(u.hiddenFields) ? u.hiddenFields : [];

  tabsGrid.innerHTML = Object.keys(HIDEABLE_TABS_AR).map(k => `
    <label style="display:flex;align-items:center;gap:8px;background:#fffbeb;border:1px solid #fde68a;padding:8px 10px;border-radius:8px;margin-bottom:0;cursor:${isFullAdmin ? 'not-allowed' : 'pointer'}">
      <input type="checkbox" id="hideTabChk_${k}" ${(!isFullAdmin && hTabs.includes(k)) ? 'checked' : ''} ${isFullAdmin ? 'disabled' : ''} style="width:18px;height:18px;margin:0">
      <span style="font-size:13px;font-weight:700;color:#0f172a">${HIDEABLE_TABS_AR[k]}</span>
    </label>
  `).join('');

  fieldsGrid.innerHTML = Object.keys(HIDEABLE_FIELDS_AR).map(k => `
    <label style="display:flex;align-items:center;gap:8px;background:#fef2f2;border:1px solid #fecaca;padding:8px 10px;border-radius:8px;margin-bottom:0;cursor:${isFullAdmin ? 'not-allowed' : 'pointer'}">
      <input type="checkbox" id="hideFieldChk_${k}" ${(!isFullAdmin && hFields.includes(k)) ? 'checked' : ''} ${isFullAdmin ? 'disabled' : ''} style="width:18px;height:18px;margin:0">
      <span style="font-size:13px;font-weight:700;color:#0f172a">${HIDEABLE_FIELDS_AR[k]}</span>
    </label>
  `).join('');
}

function saveAdminHiddenElements(){
  if(!currentUser || currentUser.role !== 'admin') return toast('للمسؤول فقط.', true);
  const sel = document.getElementById('permTargetUserSelect');
  if(!sel) return;
  const list = getActiveUsersList();
  const idx = list.findIndex(x => String(x.id) === String(sel.value));
  if(idx === -1) return toast('اختر موظفاً أولاً.', true);

  const u = list[idx];
  if(u.role === 'admin'){
    u.hiddenTabs = [];
    u.hiddenFields = [];
  }else{
    u.hiddenTabs = Object.keys(HIDEABLE_TABS_AR).filter(k => {
      const el = document.getElementById('hideTabChk_' + k);
      return el && el.checked;
    });
    u.hiddenFields = Object.keys(HIDEABLE_FIELDS_AR).filter(k => {
      const el = document.getElementById('hideFieldChk_' + k);
      return el && el.checked;
    });
  }

  db.users = list;
  saveDB();
  renderWorkUI();
  toast(`تم حفظ إعدادات الإخفاء للموظف (${u.name}) بنجاح.`);
}

function parseLocalDateISO(isoStr){
  const parts = String(isoStr || '').split('-');
  if(parts.length === 3){
    const y = Number(parts[0]), m = Number(parts[1]) - 1, d = Number(parts[2]);
    if(!isNaN(y) && !isNaN(m) && !isNaN(d)) return new Date(y, m, d);
  }
  return new Date();
}

function formatDateISOFromObj(dt){
  return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
}

function getDailyProfitsForDate(targetIso){
  let wltProf = 0;
  let fwProf = 0;
  let found = false;

  if(db.dayOpen && (db.openDate || todayISO()) === targetIso){
    const commSum = (db.wltLogs || []).reduce((a, b) => a + Number(b.profit || 0), 0);
    const feeExpSum = (db.wltLogs || []).filter(l => l.type === 'سحب محفظة' || l.type === 'تحويل محافظ').reduce((a, b) => a + Number(b.fee || 0), 0);
    wltProf += (commSum - feeExpSum);
    fwProf += computeFawryTotalProfit(db.fwLogs || []);
    found = true;
  }

  const savedW = (db.savedDailyWalletReports || []).filter(r => r.date === targetIso);
  if(savedW.length){
    wltProf += savedW.reduce((a, r) => a + Number(r.netProfit || 0), 0);
    found = true;
  }else{
    const pastMatches = (db.pastShifts || []).filter(s => s.openDate === targetIso);
    if(pastMatches.length){
      wltProf += pastMatches.reduce((a, s) => a + Number((s.dailyWalletReport && s.dailyWalletReport.netProfit !== undefined) ? s.dailyWalletReport.netProfit : (s.wltProfit || 0)), 0);
      found = true;
    }
  }

  const savedF = (db.savedDailyFawryReports || []).filter(r => r.date === targetIso);
  if(savedF.length){
    fwProf += savedF.reduce((a, r) => a + Number((r.transactions && r.transactions.length) ? computeFawryTotalProfit(r.transactions) : (r.profit || 0)), 0);
    found = true;
  }else{
    const pastFwMatches = (db.pastShifts || []).filter(s => s.openDate === targetIso);
    if(pastFwMatches.length){
      fwProf += pastFwMatches.reduce((a, s) => a + Number((s.fwLogs && s.fwLogs.length) ? computeFawryTotalProfit(s.fwLogs) : (s.fwProfit || 0)), 0);
      found = true;
    }
  }

  return { wltProf, fwProf, found };
}

function renderWeeklyReport(){
  const body = document.getElementById('weeklyReportBody');
  if(!body) return;

  const anchorInp = document.getElementById('weeklyAnchorDate');
  const baseIso = (anchorInp && anchorInp.value) ? anchorInp.value : (db.openDate || todayISO());
  if(anchorInp && !anchorInp.value) anchorInp.value = baseIso;

  const anchorDt = parseLocalDateISO(baseIso);
  // getDay(): 0 = الأحد ... 6 = السبت
  const sundayDt = new Date(anchorDt.getFullYear(), anchorDt.getMonth(), anchorDt.getDate() - anchorDt.getDay());
  const saturdayDt = new Date(sundayDt.getFullYear(), sundayDt.getMonth(), sundayDt.getDate() + 6);

  const rangeEl = document.getElementById('weeklyRangeInfo');
  if(rangeEl){
    rangeEl.innerHTML = `بداية الأسبوع: <b>الأحد (${formatDateISOFromObj(sundayDt)})</b> — نهاية الأسبوع: <b>السبت (${formatDateISOFromObj(saturdayDt)})</b>`;
  }

  const dayNamesSunToSat = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  let totalWlt = 0;
  let totalFw = 0;

  const rowsHtml = dayNamesSunToSat.map((dName, idx) => {
    const curDt = new Date(sundayDt.getFullYear(), sundayDt.getMonth(), sundayDt.getDate() + idx);
    const iso = formatDateISOFromObj(curDt);
    const { wltProf, fwProf } = getDailyProfitsForDate(iso);
    const daySum = wltProf + fwProf;
    totalWlt += wltProf;
    totalFw += fwProf;

    const wCol = wltProf < 0 ? '#dc2626' : '#059669';
    const fCol = fwProf < 0 ? '#dc2626' : '#d97706';
    return `<tr>
      <td><b>${dName}</b></td>
      <td>${iso}</td>
      <td style="color:${wCol}"><b>${wltProf.toFixed(2)}</b></td>
      <td style="color:${fCol}"><b>${fwProf.toFixed(2)}</b></td>
      <td><b>${daySum.toFixed(2)}</b></td>
    </tr>`;
  }).join('');

  body.innerHTML = rowsHtml;

  const grandTotal = totalWlt + totalFw;
  if(document.getElementById('weeklyTotalWltProfit')) document.getElementById('weeklyTotalWltProfit').textContent = totalWlt.toFixed(2);
  if(document.getElementById('weeklyTotalFwProfit')) document.getElementById('weeklyTotalFwProfit').textContent = totalFw.toFixed(2);
  if(document.getElementById('weeklyGrandProfit')) document.getElementById('weeklyGrandProfit').textContent = grandTotal.toFixed(2);

  if(document.getElementById('weeklyFootWlt')) document.getElementById('weeklyFootWlt').textContent = totalWlt.toFixed(2);
  if(document.getElementById('weeklyFootFw')) document.getElementById('weeklyFootFw').textContent = totalFw.toFixed(2);
  if(document.getElementById('weeklyFootGrand')) document.getElementById('weeklyFootGrand').textContent = grandTotal.toFixed(2);
}

function deletePastShift(dayNum){
  if(!currentUser || currentUser.role !== 'admin'){
    return toast('حذف اليوميات القديمة متاح للمسؤول فقط.', true);
  }
  const list = Array.isArray(db.pastShifts) ? db.pastShifts : [];
  const target = list.find(s => Number(s.dayNum) === Number(dayNum));
  if(!target) return toast('تعذر العثور على اليومية المطلوبة.', true);
  if(!confirm(`تأكيد حذف اليومية القديمة #${dayNum} (${target.openDate || '-'}) نهائياً؟`)) return;

  db.pastShifts = list.filter(s => Number(s.dayNum) !== Number(dayNum));
  const detailCard = document.getElementById('pastShiftDetailCard');
  const titleEl = document.getElementById('pastShiftDetailTitle');
  if(detailCard && titleEl && titleEl.textContent.includes(`#${dayNum}`)){
    detailCard.style.display = 'none';
  }
  saveDB();
  renderWorkUI();
  toast(`تم حذف اليومية القديمة #${dayNum} بنجاح.`);
}
