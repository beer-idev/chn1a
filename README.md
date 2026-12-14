# CHN1A QR Scanner — Vercel + Google Sheets

ใช้ UI เดิมจาก index.html ล่าสุด: เข้า/ออก, FSA/DCH/HUB, เปิดกล้อง, เลือกไฟล์ QR, กรอบสีดำ, เสียง และผลการบันทึกในหน้าเดียว ไม่ต้องใช้ Next.js หรือฐานข้อมูลใหม่

## 1. Google Apps Script

1. เปิด Google Sheets เดิม คัดลอก Spreadsheet ID จาก URL `https://docs.google.com/spreadsheets/d/ID/edit` หรือคัดลอก URL เต็ม
2. แนะนำสร้าง Apps Script project ใหม่ที่ https://script.google.com/ เพื่อไม่ทับ deployment เดิม แล้วนำโค้ดจาก `google-apps-script/Code.gs` ไปใส่แทน Code.gs ของโปรเจกต์ใหม่นี้
3. Project Settings → Script Properties → Add script property
   - `SPREADSHEET_ID` = ID หรือ URL ของชีตเดิม
   - `API_SECRET` = รหัสลับสุ่ม ใช้ค่าเดียวกันใน Apps Script และ Vercel สร้างได้ด้วย `node -p "require('node:crypto').randomBytes(32).toString('hex')"` แล้วเก็บใน `.env` สำหรับเครื่องนี้
4. Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone (ต้องได้รับอนุญาตจากนโยบายองค์กร) → Deploy → Authorize access
5. คัดลอก URL ที่ลงท้าย `/exec` เปิด URL แล้วควรเห็น `CHN1A QR API` (ยืนยันเฉพาะว่า GET ทำงาน)

หากอัปเดตโค้ดของ Web app ที่มีอยู่แล้ว ให้ไปที่ Deploy → Manage deployments → Edit → New version → Deploy เพื่อใช้ URL `/exec` เดิมกับโค้ดใหม่

ไม่ต้องสร้างแท็บหรือแก้คอลัมน์: Master A=ID, B=Name, C=Company, D=Status; Log A=Date, B=Time, C=ID, D=Name, E=Mode, F=Company, G=Zone. รูปแบบวันที่และเวลาตามเดิม Asia/Bangkok. คงการค้นหา ID แบบเดิมและ cooldown 1.5 วินาที; อย่าค้าง QR เดิมหน้ากล้องหากไม่ต้องการบันทึกซ้ำ

## 2. Vercel

1. หากมีโปรเจกต์ Vercel อยู่แล้ว ให้ตรวจ repository ใน Settings → Git และตรวจ branch ใน Settings → Environments → Production → Branch Tracking
2. หากตั้งค่า Vercel ครั้งแรก ให้เปิด https://vercel.com/new แล้ว Import repository เลือก Framework Preset เป็น Other และ Root Directory เป็นโฟลเดอร์ที่มี `vercel.json` โปรเจกต์กำหนด Output Directory เป็น `public` ไว้แล้ว
3. ใน Settings → Environment Variables เพิ่มสองค่านี้สำหรับ Production ก่อน Deploy
   - `GAS_URL` = URL /exec จากข้อ 1
   - `API_SECRET` = ค่าเดียวกับ Script Properties ของ Apps Script
4. Push โค้ดขึ้น branch ที่ Vercel ใช้สำหรับ Production หรือกด Redeploy หลังเปลี่ยน Environment Variables
5. เปิด URL `https://ชื่อโปรเจกต์.vercel.app` โดยตรงใน Chrome/Safari (ไม่ฝังใน iframe หรือเปิดใน LINE browser)

ทางเลือก CLI: เปิด Terminal ในโฟลเดอร์โปรเจกต์ รัน `npx vercel` เพื่อสร้าง/เชื่อมโปรเจกต์ ตั้งค่า env ผ่าน Dashboard แล้วรัน `npx vercel --prod` เพื่อ Deploy ใหม่

ผู้ที่เข้าถึง URL สามารถสแกนและบันทึก QR ที่มีใน Master ได้ทันที `API_SECRET` ใช้เฉพาะตอนที่ Vercel ติดต่อ Apps Script เก็บไฟล์ `.env` ไว้ในเครื่องและใช้ `.env.example` เป็นตัวอย่างใน GitHub

## 3. ทดสอบใช้งาน

- เลือก เข้า และ FSA แล้วเปิดกล้อง → Allow camera → สแกน QR ที่มีใน Master → ตรวจสอบ Master D และ Log ใหม่ 1 แถว
- นำ QR ออกจากกรอบหลังสแกน เพื่อป้องกันบันทึกซ้ำตาม cooldown เดิม
- ทดลอง ออก, เปลี่ยน Zone, เลือกไฟล์ QR, QR ที่ไม่มีใน Master (ไม่ควรเกิด Log)
- หากกล้องไม่เปิด: ตรวจสอบ permission ของเบราว์เซอร์, กล้องจริง, HTTPS และแอปที่ใช้กล้องอยู่
- หากกล้องเปิดแต่บันทึกไม่ได้ ให้ตรวจ Environment Variables ทั้งสองค่าใน Vercel, Script Properties, สิทธิ์เข้าถึงชีต และ Apps Script Executions ถ้าเกิด timeout อาจบันทึกไปแล้ว ให้ตรวจ Log ก่อนสแกนซ้ำ

## 4. ทดสอบโค้ดจำลอง

ใช้ Node.js 22 ขึ้นไป รัน `npm test` เพื่อทดสอบ API, ข้อมูล Master/Log และการเปิดปิดกล้องด้วยตัวจำลอง โดยไม่ต้องติดตั้ง dependency เพิ่ม

อ้างอิง: https://developers.google.com/apps-script/guides/web ; https://vercel.com/docs/functions/runtimes/node-js ; https://vercel.com/docs/environment-variables
