import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/check.js';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const cfg = {GAS_URL:'https://script.google.com/macros/s/test/exec', API_SECRET:'test-secret', OPERATOR_PASSWORD:'test-pass'};
Object.assign(process.env,cfg);
const request = (data, password='test-pass', method='POST') => new Request('https://example.vercel.app/api/check', {method, headers:{'Content-Type':'application/json',Authorization:'Bearer '+password}, ...(method==='POST'?{body:JSON.stringify(data)}:{})});
const scan = {id:'00123',mode:'เข้า',zone:'FSA'};

test('API: rejects bad password and invalid input without calling GAS', async () => {
  assert.equal((await handler.fetch(request(scan,'bad'))).status,401);
  assert.equal((await handler.fetch(request({...scan,zone:'BAD'}))).status,400);
  assert.equal((await handler.fetch(request(scan,'test-pass','GET'))).status,405);
});
test('API: forwards ID, mode, zone and secret, handles GAS response', async () => {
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
  const context=vm.createContext({console,PropertiesService:{getScriptProperties:()=>({getProperty:k=>({API_SECRET:'test-secret',SPREADSHEET_ID:'sheet-test'}[k])})},SpreadsheetApp:{openById:id=>{assert.equal(id,'sheet-test');return {getSheetByName:n=>n==='Master'?master:n==='Log'?{appendRow:r=>logs.push(Array.from(r))}:null};},flush(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},Utilities:{formatDate:(_d,tz,f)=>{assert.equal(tz,'Asia/Bangkok');return f==='yyyy-MM-dd'?'2026-12-14':'16:50:00';}},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({text:s,setMimeType(){return this;}})}});
  vm.runInContext(readFileSync(new URL('../google-apps-script/Code.gs',import.meta.url),'utf8'),context);
  const call=data=>JSON.parse(context.doPost({postData:{contents:JSON.stringify(data)}}).text);
  assert.equal(call({...scan,secret:'bad'}).ok,false);
  assert.equal(updates,0);
  assert.equal(call({...scan,secret:'test-secret'}).message,'✅ Tester (CHN1A) : เข้า @ FSA');
  assert.equal(rows[1][3],'เข้า');
  assert.deepEqual(logs[0],['2026-12-14','16:50:00','00123','Tester','เข้า','CHN1A','FSA']);
  assert.equal(call({...scan,mode:'ออก',zone:'HUB',secret:'test-secret'}).ok,true);
  assert.equal(rows[1][3],'ออก');
  assert.equal(call({...scan,id:'missing',secret:'test-secret'}).message,'❌ ไม่พบข้อมูลในระบบ');
  assert.equal(logs.length,2);
});
test('Frontend inline script parses and no longer uses google.script.run', () => {
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
  new vm.Script(script);
  assert.ok(!script.includes('google.script.run'));
  assert.ok(script.includes('scanner.start('));
  assert.ok(script.includes('scanner.scanFile('));
  assert.ok(script.includes('fetch("/api/check"'));
});
