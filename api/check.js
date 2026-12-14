import { timingSafeEqual, createHash } from 'node:crypto';

function equal(a, b) {
  const hash = x => createHash('sha256').update(x).digest();
  return timingSafeEqual(hash(a), hash(b));
}
function reply(status, message, ok = false) {
  return Response.json({ ok, message }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return reply(405, 'รองรับ POST เท่านั้น');
    const { GAS_URL, API_SECRET, OPERATOR_PASSWORD } = process.env;
    if (!GAS_URL || !API_SECRET || !OPERATOR_PASSWORD) {
      return reply(503, 'ยังไม่ได้ตั้งค่า Environment Variables ของ Vercel ให้ครบ');
    }
    if (!equal(request.headers.get('authorization') || '', 'Bearer ' + OPERATOR_PASSWORD)) {
      return reply(401, 'กรุณากรอกรหัสผ่านเจ้าหน้าที่');
    }
    let url;
    try {
      url = new URL(GAS_URL);
      if (url.origin !== 'https://script.google.com' || !/^\/macros\/s\/[^/]+\/exec$/.test(url.pathname) || url.search || url.hash) throw new Error();
    } catch (_) { return reply(503, 'GAS_URL ต้องเป็นลิงก์ Web App ที่ลงท้าย /exec'); }
    let data;
    try { data = await request.json(); } catch (_) { return reply(400, 'ข้อมูล JSON ไม่ถูกต้อง'); }
    if (!data || typeof data.id !== 'string' || !data.id.trim() || data.id.length > 2048 ||
        !['เข้า','ออก'].includes(data.mode) || !['FSA','DCH','HUB'].includes(data.zone)) {
      return reply(400, 'ข้อมูล QR, โหมด หรือ Zone ไม่ถูกต้อง');
    }
    try {
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: data.id, mode: data.mode, zone: data.zone, secret: API_SECRET }),
        redirect: 'follow',
        signal: AbortSignal.timeout(25000)
      });
      if (!upstream.ok) return reply(502, 'Google Apps Script ไม่ตอบกลับตามปกติ กรุณาตรวจสอบ Deployment');
      const result = await upstream.json().catch(() => null);
      if (!result || typeof result.ok !== 'boolean' || typeof result.message !== 'string') {
        return reply(502, 'Google Apps Script ไม่ได้ส่ง JSON กรุณาตรวจสอบ /exec และสิทธิ์ Anyone');
      }
      return reply(result.ok ? 200 : 502, result.message, result.ok);
    } catch (_) {
      return reply(502, 'เชื่อมต่อ Google Apps Script ไม่สำเร็จ กรุณาตรวจสอบ Log ก่อนสแกนซ้ำ');
    }
  }
};
