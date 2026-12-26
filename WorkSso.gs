/* =====================================================================
 * ACE CENTRAL: เข้าระบบต่อจาก ACE WORK ATTENDANCE (docs/WORK_SSO.md)
 * ACE WORK ส่งตั๋ว ?sso= ที่เซ็นด้วย Script Property ACE_SSO_SECRET (ค่าเดียวกันทุกโปรเจกต์)
 * ตั๋วใช้ได้ครั้งเดียว อายุ 2 นาที และไม่มีรหัสผ่านอยู่ในตั๋ว
 * ครั้งแรกต้องเข้าสู่ระบบ ACE Tracking เองหนึ่งครั้งแล้วกดยืนยันเชื่อมบัญชี (เก็บในชีต SSO_Links)
 * ===================================================================== */
const ACE_SSO_SELF_ = 'tracking';
const ACE_SSO_SHEET_ = 'SSO_Links';
// Result of the ticket in this request's URL; read by include('auth_gate') while the page is built.
let ACE_WORK_SSO_RESULT_ = null;

function aceSsoBase64_(bytes) { return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, ''); }

/** Returns the ticket's payload, or null. A valid ticket is used up by this call. */
function aceSsoReadTicket_(ticket) {
  const secret = String(PropertiesService.getScriptProperties().getProperty('ACE_SSO_SECRET') || '').trim();
  const parts = String(ticket || '').split('.');
  if (secret.length < 32 || parts.length !== 2 || String(ticket).length > 2000 || !/^[\w-]+$/.test(parts[0]) || !/^[\w-]+$/.test(parts[1])) return null;
  const expected = aceSsoBase64_(Utilities.computeHmacSha256Signature(parts[0], secret, Utilities.Charset.UTF_8));
  if (expected.length !== parts[1].length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ parts[1].charCodeAt(i);
  if (diff) return null;
  let data;
  try {
    const padded = parts[0] + '==='.slice((parts[0].length + 3) % 4);
    data = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(padded)).getDataAsString('UTF-8'));
  } catch (error) { return null; }
  if (!data || data.v !== 1 || data.iss !== 'work' || data.aud !== ACE_SSO_SELF_ || !/^[AE]:.{1,200}$/.test(data.sub || '') || !/^[a-f0-9]{32}$/i.test(data.jti || '')) return null;
  const left = Number(data.exp) - Date.now();
  if (!(left > 0 && left <= 5 * 60 * 1000)) return null;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return null;
  try {
    const cache = CacheService.getScriptCache(), usedKey = 'ACE_SSO_USED_' + data.jti;
    if (cache.get(usedKey)) return null;
    cache.put(usedKey, '1', 900);
  } finally { lock.releaseLock(); }
  return data;
}

/** A short-lived step kept on the server; the page only gets a random key. */
function aceSsoHold_(data) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  CacheService.getScriptCache().put('ACE_SSO_LINK_' + token, JSON.stringify(data), 600);
  return token;
}
function aceSsoHeld_(token) {
  if (!/^[a-f0-9]{64}$/i.test(String(token || ''))) return null;
  return JSON.parse(CacheService.getScriptCache().get('ACE_SSO_LINK_' + token) || 'null');
}

/** SSO_Links: WorkAccount | Account (Admin_Users username) | WorkName | LinkedAt. Delete a row to unlink. */
function aceSsoFindLink_(ss, subject) {
  const sheet = ss.getSheetByName(ACE_SSO_SHEET_);
  if (!sheet || sheet.getLastRow() < 2) return null;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) if (String(rows[i][0]) === subject) return { row: i + 2, account: String(rows[i][1]).trim().toLowerCase() };
  return null;
}
function aceSsoSaveLink_(ss, subject, account, workName) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('ระบบกำลังทำงานอยู่ กรุณาลองใหม่');
  try {
    let sheet = ss.getSheetByName(ACE_SSO_SHEET_);
    if (!sheet) {
      sheet = ss.insertSheet(ACE_SSO_SHEET_);
      sheet.getRange(1, 1, 1, 4).setValues([['WorkAccount', 'Account', 'WorkName', 'LinkedAt']]);
    }
    const old = aceSsoFindLink_(ss, subject);
    const range = sheet.getRange(old ? old.row : sheet.getLastRow() + 1, 1, 1, 4);
    range.setNumberFormat('@');
    range.setValues([[subject, account, String(workName || '').replace(/^[=+@-]+/, ''), new Date().toISOString()]]);
  } finally { lock.releaseLock(); }
}

/** The Admin_Users row for a username, or null. */
function aceSsoAdminRow_(username) {
  const key = String(username || '').trim().toLowerCase();
  if (!key) return null;
  const data = initAdminUsersSheet_().getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0] || '').trim().toLowerCase() === key) return { username: key, displayName: String(data[i][2] || 'Admin'), role: String(data[i][3] || 'ADMIN') };
  }
  return null;
}

/** Reads ?sso= once while doGet runs. Never throws: a bad ticket only means the normal sign-in page. */
function aceWorkSsoStart_(ticket) {
  ACE_WORK_SSO_RESULT_ = null;
  if (!ticket) return null;
  try {
    const who = aceSsoReadTicket_(ticket);
    if (!who) return (ACE_WORK_SSO_RESULT_ = { status: 'ERROR', message: 'ลิงก์จาก ACE WORK หมดอายุหรือถูกใช้ไปแล้ว กรุณากดเปิดใหม่ หรือเข้าสู่ระบบตามปกติ' });
    const ss = SpreadsheetApp.getActiveSpreadsheet(), link = aceSsoFindLink_(ss, who.sub);
    const admin = link ? aceSsoAdminRow_(link.account) : null;
    if (admin) {
      const session = createAdminSession_(admin.username, admin.displayName, admin.role);
      if (getAdminSession_(session.token)) {
        saveLog_('ADMIN_LOGIN', 'แอดมิน ' + admin.displayName + ' (' + admin.username + ') เข้าสู่ระบบจาก ACE WORK (' + who.sub + ')', admin.displayName, 'SUCCESS');
        return (ACE_WORK_SSO_RESULT_ = { status: 'SIGNED_IN', token: session.token, displayName: admin.displayName });
      }
    }
    return (ACE_WORK_SSO_RESULT_ = { status: 'LINK', workName: String(who.name || ''), linkToken: aceSsoHold_({ sub: who.sub, name: String(who.name || '') }) });
  } catch (error) {
    console.error('Work SSO failed: ' + error);
    return (ACE_WORK_SSO_RESULT_ = { status: 'ERROR', message: 'เข้าระบบจาก ACE WORK ไม่สำเร็จ กรุณาเข้าสู่ระบบตามปกติ' });
  }
}

/** The script that hands the result to the page. Placed before auth_gate so the session is ready when the page starts. */
function aceWorkSsoScript_() {
  if (!ACE_WORK_SSO_RESULT_) return '';
  const json = JSON.stringify(ACE_WORK_SSO_RESULT_).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
  return '<script>window.ACE_WORK_SSO_ = ' + json + ';</script>' + HtmlService.createHtmlOutputFromFile('work_sso').getContent();
}

/** Public: remembers the signed-in ACE Tracking account for the ACE WORK person, after they confirm on screen. */
function linkWorkAccount(linkToken, sessionToken) {
  try {
    const held = aceSsoHeld_(linkToken);
    if (!held) return { success: false, message: 'หมดเวลาเชื่อมบัญชี กรุณาเปิดจาก ACE WORK ใหม่' };
    const session = requireAdminSession_(sessionToken);
    aceSsoSaveLink_(SpreadsheetApp.getActiveSpreadsheet(), held.sub, session.username, held.name);
    CacheService.getScriptCache().remove('ACE_SSO_LINK_' + linkToken);
    saveLog_('SSO_LINKED', 'เชื่อมบัญชี ' + session.username + ' กับ ACE WORK: ' + held.name + ' (' + held.sub + ')', session.displayName, 'SUCCESS');
    return { success: true, message: 'เชื่อมบัญชีแล้ว ครั้งต่อไปเปิดจาก ACE WORK ได้เลย' };
  } catch (error) {
    return { success: false, message: error && error.message ? error.message : 'เชื่อมบัญชีไม่สำเร็จ กรุณาลองใหม่' };
  }
}
