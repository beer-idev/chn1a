# CHN1A QR Scanner — Vercel + Google Sheets

ใช้ UI เดิมจาก index.html ล่าสุด: เข้า/ออก, FSA/DCH/HUB, เปิดกล้อง, เลือกไฟล์ QR, กรอบสีดำ, เสียง และผลการบันทึกในหน้าเดียว ไม่ต้องใช้ Next.js หรือฐานข้อมูลใหม่

## 1. Google Apps Script

1. เปิด Google Sheets เดิม คัดลอก Spreadsheet ID จาก URL `https://docs.google.com/spreadsheets/d/ID/edit` (เฉพาะ ID)
2. แนะนำสร้าง Apps Script project ใหม่ที่ https://script.google.com/ เพื่อไม่ทับ deployment เดิม แล้วนำโค้ดจาก `google-apps-script/Code.gs` ไปใส่แทน Code.gs ของโปรเจกต์ใหม่นี้
3. Project Settings → Script Properties → Add script property
   - `SPREADSHEET_ID` = ID ของชีตเดิม
   - `API_SECRET` = รหัสลับสุ่มยาว (อย่างน้อย 32 ตัวอักษร)
4. Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone (ต้องได้รับอนุญาตจากนโยบายองค์กร) → Deploy → Authorize access
5. คัดลอก URL ที่ลงท้าย `/exec` เปิด URL แล้วควรเห็น `CHN1A QR API` (ยืนยันเฉพาะว่า GET ทำงาน)

ไม่ต้องสร้างแท็บหรือแก้คอลัมน์: Master A=ID, B=Name, C=Company, D=Status; Log A=Date, B=Time, C=ID, D=Name, E=Mode, F=Company, G=Zone. รูปแบบวันที่และเวลาตามเดิม Asia/Bangkok. คงการค้นหา ID แบบเดิมและ cooldown 1.5 วินาที; อย่าค้าง QR เดิมหน้ากล้องหากไม่ต้องการบันทึกซ้ำ

ถ้าโปรเจกต์เดิมเปิดให้บุคคลทั่วไปเขียนข้อมูลได้ ให้จำกัดหรือปิด deployment เดิมหลังยืนยันว่าระบบใหม่ใช้งานได้ เพื่อไม่ให้ข้ามรหัสผ่านของระบบใหม่ได้

## 2. Vercel

1. แตก ZIP แล้วนำโฟลเดอร์ chn1a-vercel ทั้งโฟลเดอร์ขึ้น GitHub (private repo แนะนำ) หรือ Deploy ผ่าน Vercel CLI
2. เปิด https://vercel.com/new → Import repository → Framework Preset: Other; Root Directory คือโฟลเดอร์ที่มี vercel.json; Output Directory = public (กำหนดไว้แล้ว)
3. เพิ่ม Environment Variables ให้ครบก่อน Deploy:
   - `GAS_URL` = URL /exec จากข้อ 1
   - `API_SECRET` = ค่าเดียวกับ Script Properties ของ Apps Script
   - `OPERATOR_PASSWORD` = รหัสผ่านเจ้าหน้าที่แบบสุ่มยาว ใช้ตัว ASCII ไม่มีช่องว่าง และต้องไม่ใช่ API_SECRET
4. Deploy. ถ้าเพิ่ม/แก้ Env หลัง Deploy ให้ Redeploy
5. เปิด URL `https://ชื่อโปรเจกต์.vercel.app` โดยตรงใน Chrome/Safari (ไม่ฝังใน iframe หรือเปิดใน LINE browser)

ทางเลือก CLI: เปิด Terminal ในโฟลเดอร์โปรเจกต์ รัน `npx vercel` เพื่อสร้าง/เชื่อมโปรเจกต์ ตั้งค่า env ผ่าน Dashboard แล้วรัน `npx vercel --prod` เพื่อ Deploy ใหม่

รหัสผ่านเจ้าหน้าที่ถูกถามครั้งแรกที่บันทึก QR หลังเปิดหรือรีเฟรชหน้าเว็บ ไม่มีหน้า login ใหม่ และไม่ได้เก็บลง localStorage. API_SECRET อยู่ฝั่ง server เท่านั้น ไม่อยู่ใน HTML. สำหรับใช้งานจริงภายในบริษัทควรใช้การยืนยันตัวตนรายบุคคล/Deployment Protection ตามนโยบายองค์กร และเลือกแผน Vercel ที่อนุญาตการใช้งานธุรกิจ

## 3. ทดสอบใช้งาน

- เลือก เข้า และ FSA แล้วเปิดกล้อง → Allow camera → สแกน QR ที่มีใน Master → กรอกรหัสผ่านเจ้าหน้าที่เมื่อถูกถาม → ตรวจสอบ Master D และ Log ใหม่ 1 แถว
- นำ QR ออกจากกรอบหลังสแกน เพื่อป้องกันบันทึกซ้ำตาม cooldown เดิม
- ทดลอง ออก, เปลี่ยน Zone, เลือกไฟล์ QR, QR ที่ไม่มีใน Master (ไม่ควรเกิด Log)
- หากกล้องไม่เปิด: ตรวจสอบ permission ของเบราว์เซอร์, กล้องจริง, HTTPS และแอปที่ใช้กล้องอยู่
- หากกล้องเปิดแต่บันทึกไม่ได้: ตรวจสอบ env ทั้ง 3 ค่า, Apps Script URL /exec, Script Properties, สิทธิ์เข้าถึงชีตและ Apps Script Executions. ถ้าเกิด timeout อาจบันทึกไปแล้ว ให้ตรวจ Log ก่อนสแกนซ้ำ

## 4. ทดสอบโค้ดจำลอง

ใช้ Node.js 22 ขึ้นไป รัน `npm test` ไม่ต้องติดตั้ง dependency สำหรับชุดทดสอบ. ทดสอบ API, ข้อมูล Master/Log จำลอง และ syntax ของ frontend. ไม่ใช่การทดสอบกล้องจริงหรือ deployment จริง

อ้างอิง: https://developers.google.com/apps-script/guides/web ; https://vercel.com/docs/functions/runtimes/node-js ; https://vercel.com/docs/environment-variables
