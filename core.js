const DB_KEY = 'wlt_fw_clean_v1';
const DB_MIRROR_KEY = 'wlt_fw_clean_v1_mirror';
const IDB_NAME = 'wasla_wa_samaa_db_store';
const IDB_STORE = 'kv';
const mem = {};
let linkedFileHandle = null;

function gS(k){ try{ return localStorage.getItem(k); }catch(e){ return mem[k]||null; } }
function sS(k,v){ try{ localStorage.setItem(k,v); }catch(e){ mem[k]=v; } }

function idbSet(key, val){
  try{
    if(!window.indexedDB) return;
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = e => { e.target.result.createObjectStore(IDB_STORE); };
    req.onsuccess = e => {
      const tx = e.target.result.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, key);
    };
  }catch(e){}
}

function idbGet(key, cb){
  try{
    if(!window.indexedDB) return cb(null);
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = e => { e.target.result.createObjectStore(IDB_STORE); };
    req.onsuccess = e => {
      const tx = e.target.result.transaction(IDB_STORE, 'readonly');
      const g = tx.objectStore(IDB_STORE).get(key);
      g.onsuccess = () => cb(g.result || null);
      g.onerror = () => cb(null);
    };
    req.onerror = () => cb(null);
  }catch(e){ cb(null); }
}

const USERS = [
  { id: 1, name: 'المسؤول', pin: '1234', role: 'admin' },
  { id: 2, name: 'كاشير', pin: '4444', role: 'cashier' }
];

const DEFAULT_PERMISSIONS_BY_ROLE = {
  admin: {
    canEditBalances: true,
    canDeleteTx: true,
    canViewReports: true,
    canManagePhones: true,
    canManageWallets: true,
    canCloseDay: true,
    canResetDb: true
  },
  cashier: {
    canEditBalances: false,
    canDeleteTx: false,
    canViewReports: true,
    canManagePhones: true,
    canManageWallets: true,
    canCloseDay: false,
    canResetDb: false
  }
};

function getActiveUsersList(){
  const baseList = (db && Array.isArray(db.users) && db.users.length) ? db.users : USERS;
  return baseList.map(u => {
    const role = u.role || 'cashier';
    const defaults = DEFAULT_PERMISSIONS_BY_ROLE[role] || DEFAULT_PERMISSIONS_BY_ROLE.cashier;
    return {
      id: u.id,
      name: String(u.name || 'مستخدم').trim(),
      pin: String(u.pin || '').trim(),
      role,
      permissions: { ...defaults, ...(u.permissions || {}) }
    };
  });
}

function hasUserPermission(permKey){
  if(!currentUser) return false;
  if(currentUser.role === 'admin') return true;
  const freshList = getActiveUsersList();
  const me = freshList.find(x => String(x.id) === String(currentUser.id));
  const perms = (me && me.permissions) ? me.permissions : (currentUser.permissions || {});
  return Boolean(perms[permKey]);
}


let db = {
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

let currentUser = null;

function todayISO(){
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}
function nowHHMM(){
  const d = new Date();
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2,'0');
  const period = h >= 12 ? 'م' : 'ص';
  h = h % 12;
  if(h === 0) h = 12;
  return `${String(h).padStart(2,'0')}:${m} ${period}`;
}
function dayArName(){
  const names = ['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
  return names[new Date().getDay()] || '';
}
function toast(msg, isErr=false){
  const el = document.getElementById('msg');
  el.textContent = msg;
  el.className = 'toast ' + (isErr ? 'err' : 'ok');
  el.style.display = 'block';
  clearTimeout(window._tt);
  window._tt = setTimeout(()=>{ el.style.display = 'none'; }, 3500);
}

const CLOUD_SYNC_KEY = 'wasla_cloud_sync_cfg_v1';
const CLOUD_SYNC_CONFIG = {
  enabled: true,
  databaseUrl: 'https://script.google.com/macros/s/AKfycbxwEJXRdrpaBK49L_fq1Nh2nm_7-7PfdLLZ9J129dms0VDLXnmg7yW-QIzgAVg2BWic/exec',
  workspaceKey: 'wasla_wa_samaa_shared_db'
};

function loadCloudSyncConfig(){
  try{
    const raw = localStorage.getItem(CLOUD_SYNC_KEY);
    if(raw){
      const parsed = JSON.parse(raw);
      if(parsed && typeof parsed === 'object'){
        CLOUD_SYNC_CONFIG.enabled = (parsed.enabled !== undefined) ? Boolean(parsed.enabled) : true;
        const savedUrl = String(parsed.databaseUrl || '').trim().replace(/\/+$/, '');
        CLOUD_SYNC_CONFIG.databaseUrl = savedUrl || 'https://script.google.com/macros/s/AKfycbxwEJXRdrpaBK49L_fq1Nh2nm_7-7PfdLLZ9J129dms0VDLXnmg7yW-QIzgAVg2BWic/exec';
        CLOUD_SYNC_CONFIG.workspaceKey = String(parsed.workspaceKey || 'wasla_wa_samaa_shared_db').trim() || 'wasla_wa_samaa_shared_db';
      }
    }
  }catch(e){}
}

function saveCloudSyncConfigToStorage(){
  try{
    localStorage.setItem(CLOUD_SYNC_KEY, JSON.stringify({
      enabled: CLOUD_SYNC_CONFIG.enabled,
      databaseUrl: CLOUD_SYNC_CONFIG.databaseUrl,
      workspaceKey: CLOUD_SYNC_CONFIG.workspaceKey
    }));
  }catch(e){}
}

function getCloudEndpointUrl(){
  const base = String(CLOUD_SYNC_CONFIG.databaseUrl || '').trim().replace(/\/+$/, '');
  const rawWs = String(CLOUD_SYNC_CONFIG.workspaceKey || 'wasla_wa_samaa_shared_db').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const ws = encodeURIComponent(rawWs || 'wasla_wa_samaa_shared_db');
  if(!base) return '';
  return `${base}/${ws}.json`;
}

function setCloudStatusBadge(text, isErr=false){
  const el = document.getElementById('cloudSyncStatusBox');
  if(!el) return;
  el.style.color = isErr ? '#b91c1c' : '#059669';
  el.innerHTML = text;
}

function isCustomHttpCloudUrl(baseUrl){
  const u = String(baseUrl || '').trim();
  return /^https?:\/\//i.test(u) && !/firebaseio\.com/i.test(u) && !/firebasedatabase\.app/i.test(u);
}

function getCustomCloudUrlWithKey(){
  const base = String(CLOUD_SYNC_CONFIG.databaseUrl || '').trim();
  const ws = encodeURIComponent(String(CLOUD_SYNC_CONFIG.workspaceKey || 'wasla_wa_samaa_shared_db').trim() || 'wasla_wa_samaa_shared_db');
  if(!base) return '';
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}workspace=${ws}`;
}

async function pushDBToCloud(silent=true){
  if(!CLOUD_SYNC_CONFIG.enabled) return;
  const base = String(CLOUD_SYNC_CONFIG.databaseUrl || '').trim().replace(/\/+$/, '');
  const url = getCloudEndpointUrl();
  if(!base && !url){
    setCloudStatusBadge('وضع المزامنة الحالي: <b>محلي فقط</b> (أدخل رابط المزامنة السحابية لحفظ ومزامنة البيانات بين أي جهاز).', false);
    return;
  }
  try{
    const cleanDb = JSON.parse(JSON.stringify(db));
    const payload = {
      workspace: String(CLOUD_SYNC_CONFIG.workspaceKey || 'wasla_wa_samaa_shared_db').trim() || 'wasla_wa_samaa_shared_db',
      updatedAt: Date.now(),
      updatedISO: `${todayISO()} ${nowHHMM()}`,
      data: cleanDb
    };

    if(isCustomHttpCloudUrl(base)){
      const targetUrl = getCustomCloudUrlWithKey();
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      if(!res.ok) throw new Error('HTTP ' + res.status);
      setCloudStatusBadge(`✅ متزامن سحابياً (${payload.updatedISO}) — الغرفة: <b>${payload.workspace}</b>`, false);
      if(!silent) toast('تم رفع وحفظ البيانات على السحابة بنجاح.');
      return;
    }

    let res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if(res.status === 404){
      const rawWs = String(CLOUD_SYNC_CONFIG.workspaceKey || 'wasla_wa_samaa_shared_db').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      const rootUrl = `${base}/.json`;
      const rootRes = await fetch(rootUrl, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [rawWs || 'wasla_wa_samaa_shared_db']: payload })
      });
      if(rootRes.ok) res = rootRes;
    }
    if(!res.ok){
      let errTxt = '';
      try{ errTxt = await res.text(); }catch(_e){}
      throw new Error(`HTTP ${res.status}${errTxt ? ' - ' + errTxt.slice(0, 90) : ''}`);
    }
    setCloudStatusBadge(`✅ متزامن مع السحابة (${payload.updatedISO}) — كود الغرفة: <b>${CLOUD_SYNC_CONFIG.workspaceKey}</b>`, false);
    if(!silent) toast('تم رفع وحفظ البيانات على السحابة بنجاح.');
  }catch(e){
    const reason = (e && e.message) ? e.message : 'خطأ اتصال أو حظر من المتصفح';
    setCloudStatusBadge(`⚠️ تعذر الرفع للسحابة (${reason}) — البيانات محفوظة محلياً.`, true);
    if(!silent) toast(`تعذر الرفع إلى السحابة: ${reason}`, true);
  }
}

function pullViaJsonp(baseUrl, wsKey){
  return new Promise((resolve, reject) => {
    const cbName = 'waslaCloudCb_' + Date.now() + '_' + Math.floor(Math.random()*10000);
    const sep = baseUrl.includes('?') ? '&' : '?';
    const script = document.createElement('script');
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('JSONP timeout'));
    }, 8000);
    function cleanup(){
      clearTimeout(timer);
      try{ delete window[cbName]; }catch(_e){ window[cbName] = undefined; }
      if(script && script.parentNode) script.parentNode.removeChild(script);
    }
    window[cbName] = function(resp){
      cleanup();
      resolve(resp);
    };
    script.onerror = function(){
      cleanup();
      reject(new Error('JSONP script error'));
    };
    script.src = `${baseUrl}${sep}workspace=${encodeURIComponent(wsKey)}&callback=${cbName}&_t=${Date.now()}`;
    document.body.appendChild(script);
  });
}

async function pullDBFromCloud(silent=true, applyToScreen=true){
  if(!CLOUD_SYNC_CONFIG.enabled) return;
  const base = String(CLOUD_SYNC_CONFIG.databaseUrl || '').trim().replace(/\/+$/, '');
  const url = getCloudEndpointUrl();
  if(!base && !url){
    setCloudStatusBadge('وضع المزامنة الحالي: <b>محلي فقط</b> (أدخل رابط المزامنة السحابية لحفظ ومزامنة البيانات بين أي جهاز).', false);
    return;
  }
  try{
    const fetchUrl = isCustomHttpCloudUrl(base) ? getCustomCloudUrlWithKey() : url;
    const res = await fetch(fetchUrl, { cache: 'no-store' });
    if(res.status === 404){
      setCloudStatusBadge('ℹ️ السحابة جاهزة ولا توجد بيانات مرفوعة بعد — سيتم رفع بياناتك تلقائياً عند أي حفظ أو ضغط "حفظ وربط السحابة".', false);
      return;
    }
    if(!res.ok) throw new Error('HTTP ' + res.status);
    const cloudObj = await res.json();
    if(cloudObj && cloudObj.data && typeof cloudObj.data === 'object'){
      db = { ...db, ...cloudObj.data };
      const serialized = JSON.stringify(db);
      sS(DB_KEY, serialized);
      sS(DB_MIRROR_KEY, serialized);
      idbSet(DB_KEY, serialized);
      setCloudStatusBadge(`✅ تم سحب أحدث بيانات من السحابة (${cloudObj.updatedISO || 'الآن'})`, false);
      if(applyToScreen && currentUser){
        routeAfterLogin();
        if(typeof renderWorkUI === 'function') renderWorkUI();
      }
      if(!silent) toast('تم سحب أحدث البيانات من السحابة بنجاح.');
    }else{
      setCloudStatusBadge('ℹ️ السحابة متصلة ولا توجد بيانات مرفوعة بعد — سيتم رفع بياناتك عند أول حفظ.', false);
    }
  }catch(e){
    // Fallback for Google Apps Script via JSONP if fetch is blocked by network/redirect
    if(isCustomHttpCloudUrl(base)){
      try{
        const jsonpData = await pullViaJsonp(base, String(CLOUD_SYNC_CONFIG.workspaceKey || 'wasla_wa_samaa_shared_db').trim() || 'wasla_wa_samaa_shared_db');
        if(jsonpData && jsonpData.data && typeof jsonpData.data === 'object'){
          db = { ...db, ...jsonpData.data };
          const serialized = JSON.stringify(db);
          sS(DB_KEY, serialized);
          sS(DB_MIRROR_KEY, serialized);
          idbSet(DB_KEY, serialized);
          setCloudStatusBadge(`✅ متزامن سحابياً عبر JSONP (${jsonpData.updatedISO || 'الآن'})`, false);
          if(applyToScreen && currentUser){
            routeAfterLogin();
            if(typeof renderWorkUI === 'function') renderWorkUI();
          }
          if(!silent) toast('تم سحب أحدث البيانات من السحابة بنجاح.');
          return;
        }
      }catch(_jpErr){}
    }
    const reason = (e && e.message) ? e.message : 'خطأ اتصال أو حظر من المتصفح';
    setCloudStatusBadge(`⚠️ تعذر السحب من السحابة (${reason}) — يتم عرض النسخة المحلية.`, true);
    if(!silent) toast(`تعذر السحب من السحابة: ${reason}`, true);
  }
}

function saveCloudSettingsFromUI(){
  const urlInp = document.getElementById('cloudDbUrlInput');
  const wsInp = document.getElementById('cloudWorkspaceKeyInput');
  const dbUrl = urlInp ? urlInp.value.trim().replace(/\/+$/, '') : '';
  const wsKey = wsInp ? wsInp.value.trim() : 'wasla_wa_samaa_shared_db';

  CLOUD_SYNC_CONFIG.enabled = true;
  CLOUD_SYNC_CONFIG.databaseUrl = dbUrl;
  CLOUD_SYNC_CONFIG.workspaceKey = wsKey || 'wasla_wa_samaa_shared_db';
  saveCloudSyncConfigToStorage();

  if(!dbUrl){
    setCloudStatusBadge('تم حفظ الإعدادات (الوضع المحلي مفعّل — أضف رابط Firebase للمزامنة بين الأجهزة).', false);
    toast('تم حفظ إعدادات المزامنة.');
    return;
  }
  pushDBToCloud(false).then(() => {
    pullDBFromCloud(true, true);
  });
}

function loadDB(){
  loadCloudSyncConfig();
  const raw = gS(DB_KEY) || gS(DB_MIRROR_KEY);
  if(raw){
    try{ db = { ...db, ...JSON.parse(raw) }; }catch(e){}
  }else if(window.EMBEDDED_WASLA_DB && typeof window.EMBEDDED_WASLA_DB === 'object'){
    db = { ...db, ...window.EMBEDDED_WASLA_DB };
    saveDB();
  }
  idbGet(DB_KEY, (idbRaw) => {
    if(!raw && idbRaw){
      try{
        db = { ...db, ...JSON.parse(idbRaw) };
        sS(DB_KEY, idbRaw);
        sS(DB_MIRROR_KEY, idbRaw);
        if(typeof renderWorkUI === 'function' && currentUser) renderWorkUI();
        renderHeader();
      }catch(e){}
    }
  });
  pullDBFromCloud(true, false);
}

async function syncLinkedFile(){
  if(!linkedFileHandle) return;
  try{
    const writable = await linkedFileHandle.createWritable();
    await writable.write(JSON.stringify(db, null, 2));
    await writable.close();
  }catch(e){
    const st = document.getElementById('linkedFileStatus');
    if(st) st.innerHTML = '⚠️ تعذر الكتابة التلقائية للملف المربوط — أعد ربط الملف أو حمّل نسخة يدوية.';
  }
}

let _autoCloudTimer = null;

function triggerAutoCloudSync(){
  clearTimeout(_autoCloudTimer);
  _autoCloudTimer = setTimeout(() => {
    pushDBToCloud(true);
  }, 250);
}

function saveDB(){
  const serialized = JSON.stringify(db);
  sS(DB_KEY, serialized);
  sS(DB_MIRROR_KEY, serialized);
  idbSet(DB_KEY, serialized);
  syncLinkedFile();
  triggerAutoCloudSync();
}
function renderHeader(){
  const el = document.getElementById('headerDateInfo');
  if(!el) return;
  const daySt = db.dayOpen ? `مفتوحة (${db.openDate || todayISO()})` : 'مقفولة';
  el.innerHTML = `${dayArName()} ${todayISO()} — اليومية: <b>${daySt}</b>`;
}

const OTP_CONFIG = {
  enabled: true,
  digits: 6,
  expireSeconds: 180
};

const OTP_REQ_KEY = 'wasla_otp_active_request_v1';
const otpChannel = ('BroadcastChannel' in window) ? new BroadcastChannel('wasla_otp_channel_v1') : null;

let pendingLoginUser = null;
let currentOtpCode = '';
let otpExpiresAt = 0;

function generateOtpCode(len=6){
  let code = '';
  for(let i = 0; i < len; i++){
    code += Math.floor(Math.random() * 10);
  }
  return code;
}

function writeActiveOtpRequest(payload){
  try{
    localStorage.setItem(OTP_REQ_KEY, JSON.stringify(payload));
    if(otpChannel) otpChannel.postMessage(payload);
  }catch(e){}
}

function readActiveOtpRequest(){
  try{
    const raw = localStorage.getItem(OTP_REQ_KEY);
    return raw ? JSON.parse(raw) : null;
  }catch(e){ return null; }
}

function openOtpPageInNewTab(){
  window.open('otp.html', '_blank', 'width=480,height=600');
}

function issueOtpForUser(u){
  pendingLoginUser = u;
  currentOtpCode = generateOtpCode(OTP_CONFIG.digits || 6);
  otpExpiresAt = Date.now() + ((OTP_CONFIG.expireSeconds || 180) * 1000);

  writeActiveOtpRequest({
    userId: u.id,
    userName: u.name,
    role: u.role,
    code: currentOtpCode,
    issuedAt: nowHHMM(),
    expiresAt: otpExpiresAt,
    verified: false
  });

  const step1 = document.getElementById('loginPinStep');
  const step2 = document.getElementById('loginOtpStep');
  const targetLbl = document.getElementById('otpTargetUserLabel');
  const otpInp = document.getElementById('loginOtpInput');

  if(step1) step1.style.display = 'none';
  if(step2) step2.style.display = 'block';
  if(targetLbl) targetLbl.textContent = `${u.name} (${u.role === 'admin' ? 'مسؤول' : 'كاشير'})`;
  if(otpInp){
    otpInp.value = '';
    setTimeout(() => otpInp.focus(), 50);
  }
  // لا نفتح صفحة OTP تلقائياً؛ تفتح فقط عندما تذهب أنت إلى مسارها المباشر: ./otp.html
  toast(`تم إصدار رمز OTP لـ ${u.name} في مسار صفحة OTP: ./otp.html`);
}

function resendOtpCode(){
  if(!pendingLoginUser) return toast('اختر المستخدم وأدخل الرقم السري أولاً.', true);
  issueOtpForUser(pendingLoginUser);
}

function cancelOtpStep(){
  pendingLoginUser = null;
  currentOtpCode = '';
  otpExpiresAt = 0;
  const step1 = document.getElementById('loginPinStep');
  const step2 = document.getElementById('loginOtpStep');
  if(step2) step2.style.display = 'none';
  if(step1) step1.style.display = 'block';
}

function verifyOtpAndEnter(){
  if(!pendingLoginUser) return toast('انتهت جلسة التحقق — أعد إدخال الرقم السري.', true);
  const otpInp = document.getElementById('loginOtpInput');
  const entered = otpInp ? otpInp.value.trim() : '';
  if(!entered) return toast('أدخل رمز OTP أولاً.', true);

  // Check latest active OTP (in case user regenerated it on `otp.html` or `index.html`)
  const latestReq = readActiveOtpRequest();
  const activeCode = (latestReq && latestReq.code) ? String(latestReq.code) : currentOtpCode;
  const activeExpiry = (latestReq && latestReq.expiresAt) ? Number(latestReq.expiresAt) : otpExpiresAt;

  if(Date.now() > activeExpiry){
    return toast('انتهت صلاحية رمز OTP — اضغط إعادة إرسال رمز جديد.', true);
  }
  if(entered !== activeCode){
    return toast('رمز OTP غير صحيح — لن يتم فتح النظام بدونه.', true);
  }

  if(latestReq){
    writeActiveOtpRequest({ ...latestReq, verified: true });
  }

  const loggedUser = pendingLoginUser;
  pendingLoginUser = null;
  currentOtpCode = '';
  otpExpiresAt = 0;

  currentUser = loggedUser;
  document.getElementById('activeUserLabel').textContent = loggedUser.name;
  document.getElementById('loginScreen').style.display = 'none';
  routeAfterLogin();
  pullDBFromCloud(true, true);
  toast(`تم التحقق بنجاح — أهلاً ${loggedUser.name}`);
}

function renderLogin(){
  pendingLoginUser = null;
  currentOtpCode = '';
  const activeUsers = getActiveUsersList();
  const sel = document.getElementById('loginUserSelect');
  sel.innerHTML = activeUsers.map(u => `<option value="${u.id}">${u.name}</option>`).join('');
  document.getElementById('loginPinInput').value = '';
  const step1 = document.getElementById('loginPinStep');
  const step2 = document.getElementById('loginOtpStep');
  if(step1) step1.style.display = 'block';
  if(step2) step2.style.display = 'none';
  document.getElementById('loginScreen').style.display = 'flex';
}
function submitLogin(){
  const uid = document.getElementById('loginUserSelect').value;
  const pin = document.getElementById('loginPinInput').value.trim();
  const activeUsers = getActiveUsersList();
  const u = activeUsers.find(x => String(x.id) === String(uid));
  if(!u || pin !== u.pin) return toast('بيانات الدخول غير صحيحة.', true);

  if(OTP_CONFIG.enabled){
    issueOtpForUser(u);
    return;
  }

  currentUser = u;
  document.getElementById('activeUserLabel').textContent = u.name;
  document.getElementById('loginScreen').style.display = 'none';
  routeAfterLogin();
  toast(`أهلاً ${u.name}`);
}
function logoutUser(){
  currentUser = null;
  renderLogin();
}
function routeAfterLogin(){
  document.querySelectorAll('.view-sec').forEach(v => v.classList.remove('active'));
  if(db.dayOpen){
    document.getElementById('view-work').classList.add('active');
    switchWorkTab('ops');
  }else{
    document.getElementById('view-openDay').classList.add('active');
    document.getElementById('openWltDrawer').value = Number(db.wltDrawer || 0).toFixed(2);
    document.getElementById('openWltBal').value = Number(db.wltBalance || 0).toFixed(2);
    document.getElementById('openFwDrawer').value = Number(db.fwDrawer || 0).toFixed(2);
    document.getElementById('openFwBal').value = Number(db.fwBalance || 0).toFixed(2);
  }
  renderHeader();
}
