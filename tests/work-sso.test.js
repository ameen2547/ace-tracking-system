'use strict';
/* ACE CENTRAL: sign-in from ACE WORK (WorkSso.gs) on a small in-memory Apps Script mock.
   Run: node --test tests/*.test.js */
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const SECRET = 'test-secret-'.repeat(4);

function makeSheet(name, rows) {
  const sheet = {
    name, rows,
    getLastRow: () => sheet.rows.length,
    getDataRange: () => ({ getValues: () => sheet.rows.map(r => r.slice()) }),
    appendRow: r => { sheet.rows.push(r.slice()); },
    getRange: (row, col, nRows, nCols) => ({
      getValues: () => sheet.rows.slice(row - 1, row - 1 + (nRows || 1)).map(r => { const out = []; for (let c = 0; c < (nCols || 1); c++) out.push(r[col - 1 + c] === undefined ? '' : r[col - 1 + c]); return out; }),
      setValues: values => values.forEach((v, i) => { const r = sheet.rows[row - 1 + i] || (sheet.rows[row - 1 + i] = []); v.forEach((x, c) => { r[col - 1 + c] = x; }); }),
      setNumberFormat: () => {}, setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; }
    }),
    setFrozenRows: () => {}
  };
  return sheet;
}

function setup() {
  const sheets = { Admin_Users: makeSheet('Admin_Users', [['Username', 'Passcode', 'DisplayName', 'Role', 'CreatedAt'], ['boss', 'long-passcode-123', 'Boss', 'SUPER_ADMIN', ''], ['amy', 'another-pass-456', 'Amy', 'ADMIN', '']]) };
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = makeSheet(n, [])) };
  const props = { ACE_SSO_SECRET: SECRET }, cache = {};
  const files = { work_sso: '<script>/*work_sso*/</script>', auth_gate: '<script>/*gate*/</script>' };
  const ctx = {
    console,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock: () => {}, releaseLock: () => {} }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush: () => {} },
    Session: { getScriptTimeZone: () => 'Asia/Bangkok', getActiveUser: () => ({ getEmail: () => '' }) },
    HtmlService: {
      createHtmlOutputFromFile: f => ({ getContent: () => files[f] }),
      createTemplateFromFile: () => { const out = { setTitle: () => out, addMetaTag: () => out, setXFrameOptionsMode: () => out }; return { evaluate: () => out }; },
      XFrameOptionsMode: { ALLOWALL: 'ALLOWALL' }
    },
    Utilities: {
      Charset: { UTF_8: 'utf8' },
      getUuid: () => crypto.randomUUID(),
      formatDate: d => d.toISOString(),
      base64EncodeWebSafe: b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64DecodeWebSafe: s => Array.from(Buffer.from(s, 'base64url')),
      newBlob: bytes => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
      computeHmacSha256Signature: (v, k) => Array.from(crypto.createHmac('sha256', k).update(v).digest())
    }
  };
  vm.createContext(ctx);
  // Code.gs is CRLF and declares top-level consts; both files share one global scope as in Apps Script.
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'Code.gs'), 'utf8') + '\n' + fs.readFileSync(path.join(ROOT, 'WorkSso.gs'), 'utf8') + '\nthis.__result = () => ACE_WORK_SSO_RESULT_;', ctx);
  ctx.sheets = sheets; ctx.props = props;
  return ctx;
}

function ticket(over, secret) {
  const body = Buffer.from(JSON.stringify(Object.assign({ v: 1, iss: 'work', aud: 'tracking', sub: 'A:somchai', name: 'สมชาย', employeeId: '', stageName: '', exp: Date.now() + 120000, jti: crypto.randomBytes(16).toString('hex') }, over))).toString('base64url');
  return body + '.' + crypto.createHmac('sha256', secret || SECRET).update(body).digest('base64url');
}
const open = (s, t) => s.doGet({ parameter: { sso: t } }) && s.__result();

test('first visit asks to link; after linking the next ticket signs in', () => {
  const s = setup();
  let r = s.aceWorkSsoStart_(ticket());
  assert.equal(r.status, 'LINK');
  assert.match(r.linkToken, /^[a-f0-9]{64}$/);
  assert.equal(s.linkWorkAccount(r.linkToken, 'not-a-session').success, false, 'needs a real session');
  const login = s.verifyAdminAccess('another-pass-456', 'amy');
  assert.equal(login.success, true);
  const linked = s.linkWorkAccount(r.linkToken, login.token);
  assert.equal(linked.success, true, linked.message);
  assert.equal(s.linkWorkAccount(r.linkToken, login.token).success, false, 'link key works once');
  assert.deepEqual(Array.from(s.sheets.SSO_Links.rows[1]).slice(0, 3), ['A:somchai', 'amy', 'สมชาย']);
  r = s.aceWorkSsoStart_(ticket());
  assert.equal(r.status, 'SIGNED_IN');
  const session = s.validateAdminSession(r.token);
  assert.equal(session.success, true);
  assert.equal(session.role, 'ADMIN');
  assert.equal(s.aceWorkSsoStart_(ticket({ sub: 'E:E0009' })).status, 'LINK', 'other people are not linked');
});

test('a ticket works once and only when genuine, current and for ACE Tracking', () => {
  const s = setup(), good = ticket();
  assert.equal(s.aceWorkSsoStart_(good).status, 'LINK');
  assert.equal(s.aceWorkSsoStart_(good).status, 'ERROR', 'reuse');
  const [body, sig] = ticket().split('.');
  const forged = Buffer.from(JSON.stringify(Object.assign(JSON.parse(Buffer.from(body, 'base64url')), { sub: 'A:boss' }))).toString('base64url');
  const bad = { tampered: forged + '.' + sig, 'other secret': ticket({}, 'x'.repeat(40)), expired: ticket({ exp: Date.now() - 1 }), 'too long': ticket({ exp: Date.now() + 3600000 }),
    'other system': ticket({ aud: 'portal' }), 'other issuer': ticket({ iss: 'x' }), 'no id': ticket({ jti: '' }), 'bad subject': ticket({ sub: 'X:1' }), garbage: 'a.b', junk: '!!.??' };
  Object.keys(bad).forEach(k => assert.equal(s.aceWorkSsoStart_(bad[k]).status, 'ERROR', k));
  assert.equal(s.aceWorkSsoStart_(''), null, 'no ticket: nothing happens');
});

test('without the shared secret nothing is accepted', () => {
  const s = setup();
  delete s.props.ACE_SSO_SECRET;
  assert.equal(s.aceWorkSsoStart_(ticket()).status, 'ERROR');
});

test('a link to a deleted account asks to link again', () => {
  const s = setup();
  const r = s.aceWorkSsoStart_(ticket());
  s.linkWorkAccount(r.linkToken, s.verifyAdminAccess('another-pass-456', 'amy').token);
  s.sheets.Admin_Users.rows.pop();
  assert.equal(s.aceWorkSsoStart_(ticket()).status, 'LINK');
});

test('pages get the result in front of the login gate, safely encoded', () => {
  const s = setup();
  assert.equal(s.include('auth_gate'), '<script>/*gate*/</script>', 'no ticket: page unchanged');
  open(s, ticket({ name: '</script><b>x' }));
  const html = s.include('auth_gate');
  assert.match(html, /^<script>window\.ACE_WORK_SSO_ = \{"status":"LINK"/);
  assert.ok(html.indexOf('</script><b>') < 0, 'name cannot close the script');
  assert.ok(html.endsWith('<script>/*work_sso*/</script><script>/*gate*/</script>'));
  open(s, '');
  assert.equal(s.include('auth_gate'), '<script>/*gate*/</script>', 'next request starts clean');
});
