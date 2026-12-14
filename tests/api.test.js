import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/check.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const cfg = {GAS_URL:'https://script.google.com/macros/s/test/exec', API_SECRET:'test-secret'};
Object.assign(process.env,cfg);
const request = (data, method='POST') => new Request('https://example.vercel.app/api/check', {method, headers:{'Content-Type':'application/json'}, ...(method==='POST'?{body:JSON.stringify(data)}:{})});
const scan = {id:'00123',mode:'เข้า',zone:'FSA'};
const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const frontendScript = html.match(/<script>([\s\S]*?)<\/script>/)[1];

test('API: rejects invalid input and methods other than POST', async () => {
  assert.equal((await handler.fetch(request({...scan,zone:'BAD'}))).status,400);
  assert.equal((await handler.fetch(request(scan,'GET'))).status,405);
});
test('API: reports which Vercel variable is missing', async () => {
  delete process.env.API_SECRET;
  try {
    const response = await handler.fetch(request(scan));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).message, 'Environment Variables ของ Vercel ขาด API_SECRET');
  } finally {
    process.env.API_SECRET = cfg.API_SECRET;
  }
});
test('API: accepts a scan without credentials and sends the secret to GAS', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url,options) => {
      assert.equal(String(url),cfg.GAS_URL);
      assert.deepEqual(JSON.parse(options.body),{...scan,secret:cfg.API_SECRET});
      assert.equal(options.redirect,'follow');
      return Response.json({ok:true,message:'✅ ทดสอบ : เข้า @ FSA'});
    };
    let result = await handler.fetch(request(scan));
    assert.equal(result.status,200);
    assert.equal((await result.json()).ok,true);
    globalThis.fetch = async()=>Response.json({ok:true,message:'❌ ไม่พบข้อมูลในระบบ'});
    assert.equal((await (await handler.fetch(request(scan))).json()).message,'❌ ไม่พบข้อมูลในระบบ');
    globalThis.fetch = async()=>new Response('<html>login</html>');
    assert.equal((await handler.fetch(request(scan))).status,502);
  } finally {globalThis.fetch=original;}
});
test('Apps Script: original Master status and seven-column Log structure', () => {
  const rows=[['ID','Name','Company','Status'],['00123','Tester','CHN1A','ออก']];
  const logs=[]; let updates=0;
  const master={getDataRange:()=>({getValues:()=>rows}),getRange:(r,c)=>({setValue:v=>{rows[r-1][c-1]=v;updates++;}})};
  const properties = {API_SECRET:'test-secret', SPREADSHEET_ID:'sheet-test'};
  const context=vm.createContext({console,PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties[k]})},SpreadsheetApp:{openById:id=>{assert.equal(id,'sheet-test');return {getSheetByName:n=>n==='Master'?master:n==='Log'?{appendRow:r=>logs.push(Array.from(r))}:null};},flush(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Utilities:{formatDate:(_d,tz,f)=>{assert.equal(tz,'Asia/Bangkok');return f==='yyyy-MM-dd'?'2026-12-14':'16:50:00';}},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({text:s,setMimeType(){return this;}})}});
  vm.runInContext(readFileSync(new URL('../google-apps-script/Code.gs',import.meta.url),'utf8'),context);
  const call=data=>JSON.parse(context.doPost({postData:{contents:JSON.stringify(data)}}).text);
  assert.equal(call({...scan,secret:'bad'}).ok,false);
  assert.equal(updates,0);
  assert.equal(call({...scan,secret:'test-secret'}).message,'✅ Tester (CHN1A) : เข้า @ FSA');
  assert.equal(rows[1][3],'เข้า');
  assert.deepEqual(logs[0],['2026-12-14','16:50:00','00123','Tester','เข้า','CHN1A','FSA']);
  properties.SPREADSHEET_ID = ' https://docs.google.com/spreadsheets/d/sheet-test/edit?usp=sharing#gid=0 ';
  assert.equal(call({...scan,mode:'ออก',zone:'HUB',secret:'test-secret'}).ok,true);
  assert.equal(rows[1][3],'ออก');
  assert.equal(call({...scan,id:'missing',secret:'test-secret'}).message,'❌ ไม่พบข้อมูลในระบบ');
  properties.SPREADSHEET_ID = 'https://docs.google.com/document/d/sheet-test/edit';
  assert.match(call({...scan,secret:'test-secret'}).message,/SPREADSHEET_ID/);
  assert.equal(updates,2);
  assert.equal(logs.length,2);
});
test('Frontend inline script parses and no longer uses google.script.run', () => {
  new vm.Script(frontendScript);
  assert.ok(!frontendScript.includes('google.script.run'));
  assert.ok(frontendScript.includes('scanner.start('));
  assert.ok(frontendScript.includes('scanner.scanFile('));
});

test('Frontend sends a scan without sending credentials or asking for a password', async () => {
  const message = '✅ Tester (CHN1A) : เข้า @ FSA';
  const context = vm.createContext({
    document: {getElementById: () => ({})},
    fetch: async (url, options) => {
      assert.equal(url, '/api/check');
      assert.equal(options.method, 'POST');
      assert.equal(new Headers(options.headers).has('authorization'), false);
      assert.deepEqual(JSON.parse(options.body), scan);
      return Response.json({ok: true, message});
    }
  });
  vm.runInContext(frontendScript, context);
  assert.equal(await context.saveScan(scan.id, scan.mode, scan.zone), message);
});

test('Frontend opens and stops the camera using a supported facingMode', async () => {
  const elements = new Map();
  const getElementById = id => {
    if (!elements.has(id)) elements.set(id, {});
    return elements.get(id);
  };
  let startedWith;
  let stopCount = 0;
  const context = vm.createContext({
    document: {getElementById, querySelectorAll: () => []},
    navigator: {mediaDevices: {getUserMedia() {}}},
    Html5QrcodeSupportedFormats: {QR_CODE: 0},
    Html5Qrcode: class {
      async start(config) { startedWith = config.facingMode; }
      async stop() { stopCount++; }
      clear() {}
    }
  });
  vm.runInContext(frontendScript, context);
  context.setMode('เข้า');
  context.setZone({target: {classList: {add() {}}}}, 'FSA');

  await context.toggleCamera();
  assert.equal(startedWith, 'environment');
  assert.equal(getElementById('idleGuide').hidden, true);
  assert.equal(getElementById('cameraNotice').hidden, true);
  await context.toggleCamera();
  assert.equal(stopCount, 1);
  assert.equal(getElementById('idleGuide').hidden, false);
});

test('Frontend plays one scan tone before waiting for the save response', async () => {
  const events = [];
  const fileInput = {click: () => events.push('choose file')};
  const context = vm.createContext({
    document: {
      getElementById: id => id === 'qrFile' ? fileInput : {},
      querySelectorAll: () => []
    },
    Html5QrcodeSupportedFormats: {QR_CODE: 0},
    Html5Qrcode: class {
      clear() {}
      async scanFile() { return scan.id; }
    },
    AudioContext: class {
      state = 'suspended';
      currentTime = 1;
      async resume() {
        this.state = 'running';
        events.push('resume audio');
      }
      createOscillator() {
        return {frequency: {}, connect() {}, start: () => events.push('scan tone'), stop() {}};
      }
      createGain() {
        return {gain: {setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect() {}};
      }
    },
    fetch: () => {
      events.push('save');
      return new Promise(() => {});
    }
  });
  vm.runInContext(frontendScript, context);
  context.setMode(scan.mode);
  context.setZone({target: {classList: {add() {}}}}, scan.zone);

  context.chooseFile();
  await context.scanSelectedFile({target: {files: [{}]}});
  context.onScanSuccess(scan.id);
  assert.deepEqual(events, ['resume audio', 'choose file', 'scan tone', 'save']);
});
