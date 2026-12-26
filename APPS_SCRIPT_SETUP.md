# เชื่อม repo นี้กับ Google Apps Script

Workflow `.github/workflows/deploy-apps-script.yml` จะส่ง `Code.gs` และไฟล์ HTML ทั้งหมดขึ้นโปรเจกต์ Apps Script ด้วย [clasp](https://github.com/google/clasp) โดยต้องกดรันเองจากแท็บ **Actions** ใน GitHub เท่านั้น ไม่มีการรันอัตโนมัติเมื่อ push

ไฟล์ที่ส่งขึ้นไป: `Code.gs` และ `*.html` (ไฟล์ `.md`, `.zip`, `.tsv` จะไม่ถูกส่ง) ส่วน `appsscript.json` ดึงมาจากโปรเจกต์ปลายทางก่อนส่งทุกครั้ง เพื่อให้ timezone และ OAuth scopes ยังเป็นค่าเดิมของโปรเจกต์

> **คำเตือน:** `clasp push` จะเขียนทับไฟล์ทั้งหมดในโปรเจกต์ปลายทาง ไฟล์ที่มีอยู่บน Apps Script แต่ไม่มีใน repo จะถูกลบ ให้สำรองโปรเจกต์ก่อน และทดสอบกับสำเนาก่อนเสมอ

## ตั้งค่าครั้งแรก (ทำบนเครื่องของคุณเอง)

1. **เปิด Apps Script API** ที่ https://script.google.com/home/usersettings (เลือก On)
2. **สร้างสำเนาทดสอบ:** คัดลอก Google Sheet ตัวจริง (File → Make a copy) โปรเจกต์ Apps Script ที่ผูกกับชีตจะถูกคัดลอกไปด้วย
3. **หา Script ID:** เปิดสำเนา → Extensions → Apps Script → Project Settings (รูปเฟือง) → คัดลอก **Script ID**
4. **ล็อกอิน clasp:** ติดตั้ง Node.js แล้วรัน
   ```bash
   npm install -g @google/clasp@2.4.2
   clasp login
   ```
   เบราว์เซอร์จะให้ล็อกอินด้วยบัญชี Google ที่เป็นเจ้าของสคริปต์ เมื่อเสร็จแล้วจะมีไฟล์ `~/.clasprc.json` (Windows: `C:\Users\<ชื่อ>\.clasprc.json`)
5. **ใส่ secrets ใน GitHub:** ไปที่ repo → Settings → Environments → New environment ชื่อ `apps-script-test` แล้วเพิ่ม Environment secrets
   - `APPS_SCRIPT_ID` = Script ID จากข้อ 3
   - `CLASPRC_JSON` = เนื้อหาทั้งหมดของไฟล์ `.clasprc.json` จากข้อ 4

   ไฟล์ `.clasprc.json` คือสิทธิ์เข้าถึงบัญชี Google ของคุณ ห้ามส่งให้ใครหรือ commit ลง repo
6. (ภายหลัง เมื่อทดสอบผ่านแล้ว) สร้าง environment `apps-script-production` ด้วย Script ID ของโปรเจกต์จริง แนะนำให้ตั้ง **Required reviewers** ใน environment นี้ เพื่อให้ต้องกดอนุมัติก่อนส่งขึ้นตัวจริงทุกครั้ง

## วิธีส่งโค้ดขึ้น Apps Script

1. GitHub → **Actions** → **Push to Google Apps Script** → **Run workflow**
2. เลือก branch ที่ต้องการ (เช่น branch ของ PR ที่อยากทดสอบ) และ environment `apps-script-test`
3. `create_version`: สร้าง version ใหม่หลังส่งโค้ด (ค่าเริ่มต้น เปิด)
4. `deployment_id`: ถ้าต้องการให้ Web App deployment เดิมชี้ไปที่ version ใหม่ ให้ใส่ Deployment ID (ดูได้ที่ Deploy → Manage deployments) ถ้าเว้นว่าง จะไม่แตะ deployment เดิม ทดสอบได้ผ่าน **Test deployments** (`/dev` URL) ในหน้า Apps Script

## ปัญหาที่พบบ่อย

- **`invalid_grant` / `invalid_rapt`:** token ของ clasp หมดอายุ หรือองค์กร Google Workspace บังคับให้ยืนยันตัวตนใหม่ ให้รัน `clasp login` ใหม่ แล้วอัปเดต secret `CLASPRC_JSON`
- **`User has not enabled the Apps Script API`:** ทำข้อ 1 แล้วรอสักครู่ก่อนรันใหม่
- **ไม่มีสิทธิ์ในสคริปต์:** บัญชีที่ใช้ `clasp login` ต้องเป็นเจ้าของหรือ editor ของโปรเจกต์ Apps Script นั้น
