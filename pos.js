function openShiftAndStartWork(){
  db.wltDrawer = Math.max(0, parseFloat(document.getElementById('openWltDrawer').value) || 0);
  db.wltBalance = Math.max(0, parseFloat(document.getElementById('openWltBal').value) || 0);
  db.fwDrawer = Math.max(0, parseFloat(document.getElementById('openFwDrawer').value) || 0);
  db.fwBalance = Math.max(0, parseFloat(document.getElementById('openFwBal').value) || 0);
  db.fwOpeningBal = db.fwBalance;
  db.dayOpen = true;
  db.dayNum = (db.dayNum || 0) + 1;
  db.openDate = todayISO();
  db.openTime = nowHHMM();
  db.openedBy = currentUser ? currentUser.name : 'المسؤول';
  db.wltProfit = 0;
  db.fwProfit = 0;
  db.wltLogs = [];
  db.fwLogs = [];
  saveDB();
  toast(`تم فتح اليومية #${db.dayNum} — ابدأ الشغل`);
  routeAfterLogin();
}

function addWalletPhone(){
  if(!hasUserPermission('canManagePhones')) return toast('ليس لديك صلاحية إدارة أرقام المحافظ.', true);
  const num = document.getElementById('newPhoneNum').value.trim();
  const prov = document.getElementById('newPhoneProv').value;
  const bal = parseFloat(document.getElementById('newPhoneBal').value);
  if(!num) return toast('اكتب رقم الهاتف.', true);
  if(isNaN(bal) || bal < 0) return toast('اكتب رصيداً صحيحاً.', true);
  db.phones.push({ id: Date.now() + Math.random(), number: num, provider: prov, balance: bal });
  db.wltBalance = db.phones.reduce((a, b) => a + Number(b.balance || 0), 0);
  document.getElementById('newPhoneNum').value = '';
  document.getElementById('newPhoneBal').value = '0';
  saveDB();
  renderWorkUI();
  toast('تمت إضافة رقم المحفظة.');
}

function delWalletPhone(idx){
  if(!hasUserPermission('canManagePhones')) return toast('ليس لديك صلاحية حذف أرقام المحافظ.', true);
  db.phones.splice(idx, 1);
  db.wltBalance = db.phones.reduce((a, b) => a + Number(b.balance || 0), 0);
  saveDB();
  renderWorkUI();
}

function runWalletTx(){
  const pid = document.getElementById('wltTxPhone').value;
  const type = document.getElementById('wltTxType').value;
  const amt = parseFloat(document.getElementById('wltTxAmt').value);
  const fee = parseFloat(document.getElementById('wltTxFee').value) || 0;
  const ph = db.phones.find(x => String(x.id) === String(pid));
  if(!ph) return toast('أضف أو اختر رقم محفظة أولاً.', true);
  if(isNaN(amt) || amt <= 0) return toast('أدخل مبلغاً صحيحاً.', true);

  if(type === 'deposit'){
    if(Number(ph.balance || 0) < amt) return toast('رصيد المحفظة غير كافٍ.', true);
    ph.balance = Number(ph.balance || 0) - amt;
    db.wltDrawer = Number(db.wltDrawer || 0) + amt;
  }else{
    if(Number(db.wltDrawer || 0) < amt) return toast('درج المحافظ غير كافٍ.', true);
    ph.balance = Number(ph.balance || 0) + amt;
    db.wltDrawer = Number(db.wltDrawer || 0) - amt;
  }

  db.wltBalance = db.phones.reduce((a, b) => a + Number(b.balance || 0), 0);
  db.wltProfit = Number(db.wltProfit || 0) + fee;
  db.wltLogs.unshift({ id: Date.now() + Math.random(), time: nowHHMM(), type: type === 'deposit' ? 'إيداع' : 'سحب', phoneId: ph.id, phone: ph.number, amount: amt, profit: fee });
  document.getElementById('wltTxAmt').value = '';
  document.getElementById('wltTxFee').value = '0';
  saveDB();
  renderWorkUI();
  toast('تم تسجيل عملية المحفظة.');
}

function runFawryTx(){
  const target = document.getElementById('fwTxTarget').value.trim() || 'فوري';
  const cost = parseFloat(document.getElementById('fwTxCost').value);
  const paid = parseFloat(document.getElementById('fwTxPaid').value);
  if(isNaN(cost) || cost <= 0 || isNaN(paid) || paid <= 0) return toast('أدخل المخصوم والمحصّل.', true);
  if(Number(db.fwBalance || 0) < cost) return toast('رصيد فوري غير كافٍ.', true);

  db.fwBalance = Number(db.fwBalance || 0) - cost;
  db.fwDrawer = Number(db.fwDrawer || 0) + paid;
  const prof = paid - cost;
  db.fwProfit = Number(db.fwProfit || 0) + prof;
  db.fwLogs.unshift({ id: Date.now() + Math.random(), time: nowHHMM(), target, cost, paid, profit: prof });
  document.getElementById('fwTxTarget').value = '';
  document.getElementById('fwTxCost').value = '';
  document.getElementById('fwTxPaid').value = '';
  saveDB();
  renderWorkUI();
  toast('تم تسجيل عملية فوري.');
}

function deleteWalletTx(txId){
  if(!hasUserPermission('canDeleteTx')) return toast('ليس لديك صلاحية حذف العمليات.', true);
  if(!confirm('تأكيد مسح معاملة المحفظة وعكس أثرها على الأرصدة والربح؟')) return;
  const idx = db.wltLogs.findIndex(x => String(x.id) === String(txId));
  if(idx === -1) return toast('تعذر العثور على المعاملة.', true);
  const tx = db.wltLogs[idx];
  const amt = Math.abs(Number(tx.amount || 0));
  const fee = Number(tx.profit || 0);
  const ph = db.phones.find(x => String(x.id) === String(tx.phoneId) || x.number === tx.phone);

  if(tx.type === 'إيداع'){
    if(ph) ph.balance = Number(ph.balance || 0) + amt;
    db.wltDrawer = Math.max(0, Number(db.wltDrawer || 0) - amt);
  }else if(tx.type === 'سحب محفظة'){
    const wFee = Number(tx.fee || 0);
    if(ph) ph.balance = Number(ph.balance || 0) + amt;
    db.wltDrawer = Math.max(0, Number(db.wltDrawer || 0) - amt);
    db.wltProfit = Number(db.wltProfit || 0) + wFee;
  }else if(tx.type === 'تحويل محافظ'){
    const tFee = Number(tx.fee || 0);
    const fromP = db.phones.find(x => String(x.id) === String(tx.fromPhoneId));
    const toP = db.phones.find(x => String(x.id) === String(tx.toPhoneId));
    if(fromP) fromP.balance = Number(fromP.balance || 0) + amt;
    if(toP) toP.balance = Math.max(0, Number(toP.balance || 0) - amt);
    db.wltProfit = Number(db.wltProfit || 0) + tFee;
  }else if(tx.type === 'سحب'){
    if(ph) ph.balance = Math.max(0, Number(ph.balance || 0) - amt);
    db.wltDrawer = Number(db.wltDrawer || 0) + amt;
  }

  db.wltProfit = Number(db.wltProfit || 0) - fee;
  db.wltBalance = db.phones.reduce((a, b) => a + (Number(b.balance) || 0), 0);
  db.wltLogs.splice(idx, 1);
  saveDB();
  renderWorkUI();
  toast('تم مسح معاملة المحفظة وتعديل الأرصدة والربح.');
}

function deleteFawryTx(txId){
  if(!hasUserPermission('canDeleteTx')) return toast('ليس لديك صلاحية حذف العمليات.', true);
  if(!confirm('تأكيد مسح معاملة فوري وعكس أثرها على الأرصدة والربح؟')) return;
  const idx = db.fwLogs.findIndex(x => String(x.id) === String(txId));
  if(idx === -1) return toast('تعذر العثور على معاملة فوري.', true);
  const tx = db.fwLogs[idx];
  const cost = Number(tx.cost || 0);
  const paid = Number(tx.paid || 0);
  const prof = Number(tx.profit || 0);

  db.fwBalance = Number(db.fwBalance || 0) + cost;
  db.fwDrawer = Math.max(0, Number(db.fwDrawer || 0) - paid);
  db.fwProfit = Number(db.fwProfit || 0) - prof;

  db.fwLogs.splice(idx, 1);
  saveDB();
  renderWorkUI();
  toast('تم مسح معاملة فوري وتعديل الأرصدة والربح.');
}


function runMgmtWalletWithdraw(){
  if(!hasUserPermission('canManageWallets')) return toast('ليس لديك صلاحية تنفيذ السحب والتحويل من المحافظ.', true);
  const pid = document.getElementById('mgmtWithdrawPhone').value;
  const amt = parseFloat(document.getElementById('mgmtWithdrawAmt').value);
  const fee = Math.max(0, parseFloat(document.getElementById('mgmtWithdrawFee').value) || 0);
  const ph = db.phones.find(x => String(x.id) === String(pid));
  if(!ph) return toast('اختر المحفظة أولاً.', true);
  if(isNaN(amt) || amt <= 0) return toast('أدخل مبلغ السحب بشكل صحيح.', true);
  if(Number(ph.balance || 0) < amt) return toast('رصيد المحفظة غير كافٍ لمبلغ السحب.', true);

  // خصم مبلغ السحب فقط من المحفظة، وخصم مصاريف السحب من الربح فقط
  ph.balance = Number(ph.balance || 0) - amt;
  db.wltDrawer = Number(db.wltDrawer || 0) + amt;
  db.wltProfit = Number(db.wltProfit || 0) - fee;
  db.wltBalance = db.phones.reduce((a, b) => a + Number(b.balance || 0), 0);

  db.wltLogs.unshift({
    id: Date.now() + Math.random(),
    time: nowHHMM(),
    type: 'سحب محفظة',
    phoneId: ph.id,
    phone: `${ph.number} (${ph.provider})`,
    amount: amt,
    fee,
    profit: 0
  });

  document.getElementById('mgmtWithdrawAmt').value = '';
  document.getElementById('mgmtWithdrawFee').value = '0';
  saveDB();
  renderWorkUI();
  toast(`تم سحب ${amt.toFixed(2)} من ${ph.number} بمصاريف سحب ${fee.toFixed(2)}`);
}

function runMgmtWalletTransfer(){
  if(!hasUserPermission('canManageWallets')) return toast('ليس لديك صلاحية تنفيذ السحب والتحويل من المحافظ.', true);
  const fromId = document.getElementById('mgmtFromPhone').value;
  const toId = document.getElementById('mgmtToPhone').value;
  const amt = parseFloat(document.getElementById('mgmtTransferAmt').value);
  const fee = Math.max(0, parseFloat(document.getElementById('mgmtTransferFee').value) || 0);

  const fromPh = db.phones.find(x => String(x.id) === String(fromId));
  const toPh = db.phones.find(x => String(x.id) === String(toId));
  if(!fromPh || !toPh) return toast('اختر المحفظة المحوّل منها والمحوّل إليها.', true);
  if(String(fromPh.id) === String(toPh.id)) return toast('يجب اختيار محفظتين مختلفتين للتحويل.', true);
  if(isNaN(amt) || amt <= 0) return toast('أدخل مبلغ التحويل بشكل صحيح.', true);

  if(Number(fromPh.balance || 0) < amt) return toast('رصيد المحفظة المحوّل منها غير كافٍ لمبلغ التحويل.', true);

  // خصم مبلغ التحويل فقط من المحفظة المحوّل منها، وخصم مصاريف التحويل من الربح فقط
  fromPh.balance = Number(fromPh.balance || 0) - amt;
  toPh.balance = Number(toPh.balance || 0) + amt;
  db.wltProfit = Number(db.wltProfit || 0) - fee;
  db.wltBalance = db.phones.reduce((a, b) => a + Number(b.balance || 0), 0);

  db.wltLogs.unshift({
    id: Date.now() + Math.random(),
    time: nowHHMM(),
    type: 'تحويل محافظ',
    fromPhoneId: fromPh.id,
    toPhoneId: toPh.id,
    phone: `${fromPh.number} ← ${toPh.number}`,
    amount: amt,
    fee,
    profit: 0
  });

  document.getElementById('mgmtTransferAmt').value = '';
  document.getElementById('mgmtTransferFee').value = '0';
  saveDB();
  renderWorkUI();
  toast(`تم تحويل ${amt.toFixed(2)} من ${fromPh.number} إلى ${toPh.number} بمصاريف تحويل ${fee.toFixed(2)}`);
}

function editWalletPhoneBalance(phoneId){
  openBalanceEditor('phone', phoneId);
}

function editWalletDrawerBalance(directValue){
  if(directValue !== undefined && directValue !== null){
    const n = parseFloat(directValue);
    if(isNaN(n) || n < 0) return toast('أدخل رصيد درج محافظ صحيحاً.', true);
    db.wltDrawer = n;
    saveDB();
    renderWorkUI();
    toast(`تم تحديث درج المحافظ إلى ${n.toFixed(2)}.`);
    return;
  }
  openBalanceEditor('wltDrawer');
}

function editFawryMachineBalance(directValue){
  if(directValue !== undefined && directValue !== null){
    const n = parseFloat(directValue);
    if(isNaN(n) || n < 0) return toast('أدخل رصيد ماكينة فوري صحيحاً.', true);
    db.fwBalance = n;
    if(!Array.isArray(db.fwLogs) || db.fwLogs.length === 0){
      db.fwOpeningBal = n;
    }
    saveDB();
    renderWorkUI();
    toast(`تم تحديث رصيد ماكينة فوري إلى ${n.toFixed(2)}.`);
    return;
  }
  openBalanceEditor('fwMachine');
}

function editFawryDrawerBalance(directValue){
  if(directValue !== undefined && directValue !== null){
    const n = parseFloat(directValue);
    if(isNaN(n) || n < 0) return toast('أدخل رصيد درج فوري صحيحاً.', true);
    db.fwDrawer = n;
    saveDB();
    renderWorkUI();
    toast(`تم تحديث درج فوري إلى ${n.toFixed(2)}.`);
    return;
  }
  openBalanceEditor('fwDrawer');
}

let _activeBalanceEditMode = null;

function openBalanceEditor(mode, phoneId=null){
  if(!hasUserPermission('canEditBalances')) return toast('ليس لديك صلاحية تعديل الأرصدة.', true);
  _activeBalanceEditMode = { mode, phoneId };
  const card = document.getElementById('balanceEditCard');
  const titleEl = document.getElementById('balanceEditTitle');
  const lblEl = document.getElementById('balanceEditLabel');
  const inpEl = document.getElementById('balanceEditInput');
  if(!card || !inpEl) return;

  let curVal = 0;
  if(mode === 'wltDrawer'){
    curVal = Number(db.wltDrawer || 0);
    if(titleEl) titleEl.textContent = 'تعديل رصيد درج المحافظ';
    if(lblEl) lblEl.textContent = `الرصيد الحالي لدرج المحافظ (${curVal.toFixed(2)}) — أدخل الرصيد الجديد:`;
  }else if(mode === 'fwDrawer'){
    curVal = Number(db.fwDrawer || 0);
    if(titleEl) titleEl.textContent = 'تعديل رصيد درج فوري';
    if(lblEl) lblEl.textContent = `الرصيد الحالي لدرج فوري (${curVal.toFixed(2)}) — أدخل الرصيد الجديد:`;
  }else if(mode === 'fwMachine'){
    curVal = Number(db.fwBalance || 0);
    if(titleEl) titleEl.textContent = 'تعديل رصيد ماكينة فوري';
    if(lblEl) lblEl.textContent = `الرصيد الحالي لماكينة فوري (${curVal.toFixed(2)}) — أدخل الرصيد الجديد:`;
  }else if(mode === 'phone'){
    const ph = (db.phones || []).find(x => String(x.id) === String(phoneId));
    if(!ph) return toast('تعذر العثور على رقم المحفظة.', true);
    curVal = Number(ph.balance || 0);
    if(titleEl) titleEl.textContent = `تعديل رصيد المحفظة (${ph.number} - ${ph.provider})`;
    if(lblEl) lblEl.textContent = `الرصيد الحالي للخط (${curVal.toFixed(2)}) — أدخل الرصيد الجديد:`;
  }

  inpEl.value = curVal.toFixed(2);
  card.style.display = 'block';
  setTimeout(() => { inpEl.focus(); inpEl.select(); }, 40);
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeBalanceEditor(){
  _activeBalanceEditMode = null;
  const card = document.getElementById('balanceEditCard');
  if(card) card.style.display = 'none';
}

function applyBalanceEditor(){
  if(!_activeBalanceEditMode) return;
  const inpEl = document.getElementById('balanceEditInput');
  const nextVal = parseFloat(inpEl ? inpEl.value : '');
  if(isNaN(nextVal) || nextVal < 0){
    return toast('أدخل رصيداً صحيحاً غير سالب.', true);
  }

  const { mode, phoneId } = _activeBalanceEditMode;
  if(mode === 'wltDrawer'){
    db.wltDrawer = nextVal;
    toast(`تم تحديث درج المحافظ إلى ${nextVal.toFixed(2)}.`);
  }else if(mode === 'fwDrawer'){
    db.fwDrawer = nextVal;
    toast(`تم تحديث درج فوري إلى ${nextVal.toFixed(2)}.`);
  }else if(mode === 'fwMachine'){
    db.fwBalance = nextVal;
    if(!Array.isArray(db.fwLogs) || db.fwLogs.length === 0){
      db.fwOpeningBal = nextVal;
    }
    toast(`تم تحديث رصيد ماكينة فوري إلى ${nextVal.toFixed(2)}.`);
  }else if(mode === 'phone'){
    const ph = (db.phones || []).find(x => String(x.id) === String(phoneId));
    if(!ph) return toast('تعذر العثور على رقم المحفظة.', true);
    ph.balance = nextVal;
    db.wltBalance = (db.phones || []).reduce((a, b) => a + Number(b.balance || 0), 0);
    toast(`تم تحديث رصيد ${ph.number} إلى ${nextVal.toFixed(2)}.`);
  }

  saveDB();
  renderWorkUI();
  closeBalanceEditor();
}
