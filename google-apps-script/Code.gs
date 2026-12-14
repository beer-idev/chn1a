function doGet() {
  return ContentService.createTextOutput('CHN1A QR API');
}

function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('API_SECRET');
  try {
    const data = JSON.parse(e.postData.contents);
    if (!secret || data.secret !== secret) {
      return json_({ok:false,message:'ไม่ได้รับอนุญาต หรือยังไม่ได้ตั้งค่า API'});
    }
    const spreadsheet = (props.getProperty('SPREADSHEET_ID') || '').trim();
    const sheetId = spreadsheet.match(/^https:\/\/docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]+)(?:[/?#]|$)/)?.[1] || spreadsheet;
    if (!/^[\w-]+$/.test(sheetId)) {
      return json_({ok:false,message:'กรุณาตั้งค่า SPREADSHEET_ID เป็น ID หรือลิงก์ของ Google Sheets'});
    }
    if (typeof data.id !== 'string' || !data.id.trim() || data.id.length > 2048 ||
        !['เข้า','ออก'].includes(data.mode) || !['FSA','DCH','HUB'].includes(data.zone)) {
      return json_({ok:false,message:'ข้อมูลไม่ถูกต้อง'});
    }
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return json_({ok:false,message:'ระบบกำลังบันทึกข้อมูล กรุณาลองใหม่'});
    try {
      return json_({ok:true,message:checkManual_(data.id,data.mode,data.zone,sheetId)});
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    console.error(err.message);
    return json_({ok:false,message:'บันทึกข้อมูลไม่สำเร็จ กรุณาตรวจสอบ Log'});
  }
}

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function checkManual_(id, mode, zone, sheetId) {
  const ss = SpreadsheetApp.openById(sheetId);
  const master = ss.getSheetByName('Master');
  const log = ss.getSheetByName('Log');
  if (!master || !log) throw new Error('Master or Log not found');
  const data = master.getDataRange().getValues();
  const row = data.findIndex(r => r[0] == id);
  if (row === -1) return '❌ ไม่พบข้อมูลในระบบ';
  const name = data[row][1];
  const company = data[row][2];
  master.getRange(row + 1, 4).setValue(mode);
  const now = new Date();
  log.appendRow([
    Utilities.formatDate(now, 'Asia/Bangkok', 'yyyy-MM-dd'),
    Utilities.formatDate(now, 'Asia/Bangkok', 'HH:mm:ss'),
    id, name, mode, company, zone
  ]);
  SpreadsheetApp.flush();
  return `✅ ${name} (${company}) : ${mode} @ ${zone}`;
}
