# ACE Tracking System — Google Apps Script source bundle

**Canonical source:** this `ACE_Tracking_System` folder is the sole source of truth. `ACE_Tracking_GAS_Project` is an older assembled copy and must not be used for deployment. No source files were synced to the live deployment in this pass.

This bundle maps the supplied source exports into Google Apps Script filenames and includes the source fixes described below. The live `KPI_Targets` tab was read-only verified on 2026-11-02; no spreadsheet data was changed. KPI/bonus formulas were not altered.

## Files

- `Code.gs` — backend, routing, Sheet access and server functions
- `ace_tailwind.html` — CSS กลางที่คอมไพล์จาก Tailwind (สร้างด้วย `tools/tailwind/build.sh` ห้ามแก้มือ)
- `auth_gate.html` — shared required login gate and sidebar navigation for standalone dashboard routes.
- `WorkSso.gs`, `work_sso.html` — ACE CENTRAL: sign in from ACE WORK ATTENDANCE without typing the passcode again (`?sso=` ticket). See `docs/WORK_SSO.md`.
- `KPI_Targets_import.tsv` — supplied September and October 2026 VJ diamond targets, arranged for the `KPI_Targets` sheet.
- `moshi.html` — default main dashboard
- `view_data.html` — TV dashboard (`?page=tv`, `view_data`, or `viewdata`)
- `weekly_tab.html` — weekly dashboard (`?page=weekly`)
- `daily_summary.html` — daily summary (`?page=daily_summary`)
- `VJ_Bonus.html` — VJ bonus (`?page=vj_bonus` or `vjbonus`)
- `MC_W.html` — MC schedule and bonus (`?page=mc_w`)
- `kpi_vj_data.html` — VJ/team KPI (`?page=kpi_vj` or `M`)
- `KPI_data.html` — KPI target dashboard (`?page=kpi_data` or `kpi`)
- `HOW_TO_INSTALL_MOBILE.md` — วิธีเพิ่มทางลัด ACE Tracking ลงหน้าจอ Android/iPhone
- `APPS_SCRIPT_SETUP.md` — วิธีเชื่อม repo กับ Apps Script และส่งโค้ดขึ้นด้วย GitHub Actions + clasp

## KPI target data source

The Apps Script reads targets directly from the bound spreadsheet's `KPI_Targets` tab. It locates the VJ name, target and month columns from the header row, including the live sheet's `month` header. It matches month labels without case or repeated-space differences and uses an unscoped row as a default target. Successful reads are cached for up to 60 seconds; saves made through the application invalidate that cache immediately.

`KPI_Targets_import.tsv` is an offline snapshot supplied for reference. Do not paste it into a spreadsheet that already contains those records without checking for duplicates. The app does not import or write this file automatically.

## Install in Apps Script

1. Back up the Google Spreadsheet and existing Apps Script project.
2. Open the spreadsheet and use **Extensions → Apps Script** so the script is bound to the intended spreadsheet. The backend uses `SpreadsheetApp.getActiveSpreadsheet()` in multiple places.
3. Create or replace the `.gs` and HTML files above. Apps Script HTML filenames omit the `.html` suffix in `createTemplateFromFile()` and `createHtmlOutputFromFile()` calls; preserve the base names and capitalization shown here.
4. Before first Admin login, set Script Properties `ACE_INITIAL_ADMIN_USERNAME` and `ACE_INITIAL_ADMIN_PASSCODE`. Use a unique passcode with at least 12 characters. On first login, the setup routine updates an account with the same username, replaces an old `1234` account, or appends a new Super Admin; the passcode is written as plain text to `Admin_Users` and both bootstrap properties are deleted only after the sheet write succeeds.
5. Admin_Users passcodes are stored and compared as plain text. Existing `sha256$...` values cannot be recovered and will not authenticate; reset each affected account through the bootstrap flow before using this version. The known weak passcode `1234` is rejected. Back up the sheet first.
6. Check project timezone, spreadsheet tab names/headers, existing triggers and deployment settings against the original project. This bundle does not include a manifest because the source does not establish the intended timezone or OAuth scopes.
7. Use a test copy first. Review and authorize requested OAuth scopes using an account with the required access.
8. Deploy a test Web App version and verify each route, reads, writes, exports, and role behavior with non-production data.
9. After the test copy passes, update the intended deployment. Retain the previous deployment and source backup for rollback.

Admin sessions use a token stored in Apps Script `CacheService` for up to six hours. The browser keeps only that opaque token in `sessionStorage` for the current tab; each page validates it with the server before loading data. This keeps the login active while navigating between system pages in the same tab. Signing out from the main dashboard or shared sidebar revokes the cached session. New Admin passcodes must be at least 12 characters. The `Admin_Users` sheet stores passcodes as readable plain text; anyone with access to that sheet can read them. Do not share the spreadsheet broadly, and do not reuse these passcodes for other services.

The main Dashboard and standalone report pages have sidebars that collapse on desktop and open as a drawer on mobile. Navigation between routes validates the existing cached session and does not ask for credentials again while it remains valid.

## Month-end forecast (KPI page)

`getKPIDashboardData` now returns `pace` (`daysInMonth`, `elapsedDays`, `remainingDays`, `isComplete`) and, for each VJ and for the team summary, `forecast`, `forecastPct`, `requiredPerDay` and `forecastStatus` (`achieved`, `on_track`, `close` (90-99%), `at_risk`, `no_target`, `no_data`). The forecast is linear: current total ÷ elapsed days × days in month. Elapsed days is the last day that has any score, capped at today for the current month; past months count as complete. Because today's column may still be filling in, the forecast for the current month can read slightly low until the day's data is complete.

## Excel exports

Report previews that use the shared exporter (KPI, VJ bonus, MC and others built on `openACEReportTablePreview_`) now write numeric cells such as `12,345 💎`, `฿1,500` or `45.5%` as real numbers, and add a total row for columns whose values are all numbers (rank, tier and percentage columns are not totalled). Codes that start with `0` stay as text.

## Routes

- Main dashboard: deployment URL without a `page` parameter
- TV: `?page=tv`
- Weekly: `?page=weekly`
- Daily: `?page=daily_summary`
- VJ bonus: `?page=vj_bonus`
- MC: `?page=mc_w`
- VJ/team KPI: `?page=kpi_vj`
- KPI targets: `?page=kpi_data`
- TV JSON API: `?action=api_dashboard` (optional `sheet` and `day` parameters)

## Remaining checks before production

- Admin passcodes are stored as plaintext by this configuration. Limit `Admin_Users` and spreadsheet access to trusted administrators; consider reverting to one-way password hashing before production use.
- Login throttling is per username only (5 failed attempts in 15 minutes locks that username for 15 minutes). Apps Script cannot see client IP addresses, so deployment access settings must still limit who can reach the Web App.
- Complete sheet schemas, write behavior, deployment settings and KPI/bonus business rules still require validation against a copied workbook and the live Apps Script project. The read-only `KPI_Targets` tab header and data shape were verified on 2026-11-02.
- Static JavaScript parsing and route checks pass. No live Google Sheets, browser functional, or deployment test has been performed.

## UI and login update (2026-11-02)

- Moved main Dashboard navigation into a persistent sidebar and added a mobile drawer.
- Added the same route sidebar to standalone report pages.
- Kept the session token in tab-scoped `sessionStorage` and validate it against the six-hour Apps Script cache on each route load.
- Added a logout control to standalone page navigation; it revokes the server-side session and clears the tab token.
- Reduced the Dashboard toolbar to score entry and a single “More” menu for exports, screenshot, team summary and KPI entry tools.
- Limited Dashboard editing controls to `ADMIN` and `SUPER_ADMIN`; audit history and Super Admin controls are shown only to `SUPER_ADMIN`. Backend session checks remain the authority for protected operations.
- Added desktop sidebar collapse/expand controls and fixed horizontal overflow in the navigation.
- Added shared responsive table wrappers across all routed pages; dense tables keep readable column widths and scroll horizontally on small screens.
- After a fresh successful login, show mobile home-screen installation instructions once. Dismissal is saved in local storage, and the main dashboard uses the same notice.
- Mobile install means adding the Apps Script Web App URL to the phone home screen; this source bundle does not produce APK or App Store packages. See `HOW_TO_INSTALL_MOBILE.md`.
- Added a shared operation status modal for Apps Script requests. It identifies loading, saving, exporting and access checks; the TV board suppresses the modal during background refresh after its first load.
- Added Simplified Chinese controls and interface translations to the VJ Bonus, TV Leaderboard and KPI Dashboard pages; existing language controls now also update the shared operation modal and sidebar.
- This source update has not been tested against a live Apps Script deployment. Deploy to a test copy first and verify every route and authenticated action.

## KPI target and TikTok profile integration (2026-11-02)

- Monthly KPI targets are read from the `KPI_Targets` tab using VJ name, target diamond and the optional month value in column E. Month-specific values override the default target for the same VJ, matching the existing source behavior.
- VJ profile lookup reads the `vj mc all` source tab using B (VJ name) and H (TikTok ID); profile images are resolved from the TikTok ID.
- Reports now resolve target and profile data against normalized VJ names, and profile pages receive a TikTok ID plus a profile image URL derived from that ID when no direct image URL is stored.
- The profile image URL uses the source project's existing `unavatar.io/tiktok/{id}` provider. Availability depends on that external service and TikTok profile visibility.
- This update has not been tested against a live Google Sheet or deployment.

## TikTok profile source across app pages (2026-11-02)

- The `VJ MC ALL` tab's column H is the canonical TikTok ID source. Profile resolution uses that ID to form the TikTok profile link and the existing `unavatar.io/tiktok/{id}` avatar URL.
- The authenticated shared page gate labels matching VJ names with their `@TikTokID` link and applies the ID-derived avatar to matching profile images across the Dashboard, leaderboard, daily/weekly, KPI and VJ Bonus pages.
- Daily, weekly, TV, KPI, monthly report, comparison and VJ Bonus responses now include TikTok ID/profile fields where they return individual VJ rows. The matching data cache keys were versioned to prevent serving records without these fields.
- Public TikTok fields beyond username and avatar are not fetched; the current implementation does not use a TikTok API or scrape account biography/statistics.
- These source changes have not been tested against a live workbook or deployment.

## Monthly sheet selector (2026-11-02)

- Main and report sheet selectors now list only monthly tabs recognized by the system's month-name parser (English/Thai month names and supported month-year naming), plus ISO `YYYY-MM` names.
- System tabs such as `App_Config`, logs, settings and bonus tables are omitted from month selectors.

## Shared navigation and back action (2026-11-02)

- The shared sidebar on standalone pages includes links to Dashboard, TV, daily and weekly summaries, KPI pages, VJ Bonus, and MC schedule/bonus.
- Added a “ย้อนกลับ” action to the shared sidebar and Dashboard sidebar. It returns to the previous same-origin app page and falls back to the Main Dashboard when there is no safe in-app history entry.
- Enabled the same Apps Script iframe display mode on the Daily and Weekly routes that the other report routes already use, so those pages can render inside the Apps Script panel.

## Data loading optimization (2026-11-02)

- Cached successful `getDataFromSheet()` results for 60 seconds, when the serialized response fits Apps Script CacheService limits. Cached reads skip the repeated monthly range read, profile/status/team/KPI lookups and row transformation.
- System edits to daily diamonds, status overrides, MC schedule entries and KPI targets invalidate affected cached month data immediately. Direct spreadsheet edits outside the app may take up to 60 seconds to appear.
- The TV endpoint now reuses the profile map already returned by `getDataFromSheet()` instead of reading the profile sheet again on every refresh.
- This improves repeated reads and TV refreshes that hit cache. A 50% improvement on every first load cannot be confirmed without timing the live deployment and workbook; large responses above CacheService's item limit bypass response caching.

## Navigation and signed-in user panel (2026-11-02)

- Standalone-page navigation now resolves links from the Apps Script Web App deployment URL, instead of opening relative `?page=...` links inside the embedded `userCodeAppPanel` frame.
- The Back action uses safe same-origin browser history when available and falls back to the Web App's main Dashboard URL.
- Both Dashboard and standalone sidebars show the authenticated account's display name and role.
- The user panel looks for a matching VJ name or TikTok username in the existing profile sheet and uses its TikTok profile image URL. If no profile image exists or the image request fails, it shows a generated initials avatar.
- Profile lookup is limited to the authenticated user's own session and returns only that user's display name, username, role and public profile fields.
- This source update has not been tested or deployed against the live Apps Script project.

## Dashboard identity, clock and rendering (2026-11-02)

- The Dashboard now renders the signed-in name and role as soon as the session is validated, then loads the account's TikTok profile image. Profile matching checks the display name, username and TikTok ID against the existing VJ profile sheet; unmatched/failed images use an initials avatar.
- Added a live Bangkok date/time clock to Dashboard and report sidebars, formatted using the selected Thai, English or Chinese locale.
- Cached the VJ profile lookup for five minutes and extended the monthly data response cache from 20 to 60 seconds. App writes continue to invalidate monthly data cache entries; direct spreadsheet edits may take up to one minute to appear.
- Added lazy image loading and one-shot avatar fallback handlers on profile-heavy tables to reduce initial image requests and prevent repeated image error loops.
- No live performance benchmark is available, so a 100% loading-speed improvement is not claimed. Gains depend on sheet size, cache hits and external TikTok avatar service response time.

## KPI read, performance and security follow-up (2026-11-02)

- Confirmed the live `KPI_Targets` tab is readable and contains 100 data rows: 48 for September 2026, 52 for October 2026 and one blank target value. The read was read-only; the spreadsheet was not modified.
- The KPI Dashboard now reads the target tab by header, caches the target rows and dashboard response for up to 60 seconds, and invalidates those entries after an in-app KPI save. Month/name matching is normalized when checking existing rows before save.
- KPI Dashboard data and the direct admin target-map read now validate the server session. An empty monthly sheet returns the dashboard's normal empty response shape; invalid/system sheet names are rejected. KPI load errors are surfaced by the page.
- The live deployment remains version 53. These local changes have not been deployed or measured in production.
- High security finding remains: the Web App is configured to execute as its owner and be accessible to everyone. Several other server read functions and the JSON TV route still do not validate a session token, so client-side login is not sufficient to protect all spreadsheet data. Restricting these routes requires a complete client/server contract pass.
- High security finding remains: some report pages build HTML from spreadsheet-derived names/teams without HTML escaping. Review those sinks before using untrusted sheet values.
- Existing backend functions also contain duplicate public declarations and some catch blocks return detailed exception text. These require a broader compatibility-focused cleanup.

See `ACE_SYSTEM_AUDIT.md` for the audit, issue evidence and handoff plan.


## Security hardening review (2026-11-02)

- Backend session validation now accepts only `ADMIN` and `SUPER_ADMIN`; existing Super Admin-only operations retain their explicit role check. Protected Apps Script RPC calls receive the current tab session token from the shared client bridge. TV remains an explicit public, read-only exception, and its JSON dashboard accepts only recognized monthly sheet names.
- Direct `getDataFromSheet` RPC access now requires a valid session and only reads recognized monthly sheets. Sheet selector and profile/status helper RPCs are protected; their internal implementations use Apps Script private names ending in `_`. MC schedule and bonus reads require a session and restrict the requested data tab to monthly sheets.
- Anonymous checks on 2026-11-02 returned HTTP 200 for both the public `KPI_Targets` CSV export and monthly tab CSV export. Sheet sharing therefore still exposes these tabs independently of app login. Access cannot be closed from source code; change the Sheet/Drive sharing audience and verify deployment access in Google UI/API.
- XSS escaping was added to Daily, MC, TV, VJ Bonus tables and backend error strings. This is not a complete sink-by-sink audit of the large Dashboard page; do not treat XSS review as complete until every dynamic HTML sink is reviewed with hostile sheet values.
- Live anonymous response samples (3 each): deployment page 1.278–1.860 s (median 1.791 s, 588,981 bytes); selected month CSV 0.856–1.035 s (median 0.922 s, 5,262 bytes). These measure HTTP response paths, not server execution time for each `google.script.run` endpoint. No “50%/100% faster” claim is supported.
- `clasp deployments` could not read the project because the saved Google OAuth grant returned `invalid_grant` / `invalid_rapt`. No deployment version can be confirmed or updated until Google authorization is restored.
- Business calculation formulas were not intentionally changed. Source duplicate declarations remain in the legacy backend; no duplicate formula implementation was merged without comparison against live workbook results.

## รายงานและโปรไฟล์บนมือถือ (2026-11-25)

- หน้ารายงานหลักมีตัวเลือกส่งออก Excel, PDF และ Word-compatible `.doc` โดยใช้ข้อมูล/ช่วงวันที่ที่เลือกในหน้ารายงาน
- หน้า `?page=daily_summary` เป็นหน้าสรุปและจัดอันดับรายวันเดิมที่ต่อยอดเพิ่มการส่งออก Excel, PDF และ Word-compatible `.doc` พร้อมข้อมูลอันดับทีมและ VJ
- แตะรูปหรือชื่อ TikTok ID ในหน้ารายวันเพื่อดูรายละเอียดโปรไฟล์ ยอด Diamond เป้าหมายรายวัน และ Achievement; แตะแผงบัญชีใน sidebar เพื่อดูชื่อผู้ใช้ Role และ TikTok ID ของผู้ที่ล็อกอิน
- ปรับปุ่มเปิดเมนูและ drawer มือถือให้มีพื้นที่แตะใหญ่ขึ้น รองรับ safe area ของมือถือ และเพิ่มปุ่มกดโปรไฟล์ใน sidebar
- Word export ใช้ไฟล์ HTML `.doc` ที่ Microsoft Word เปิดอ่านได้ ไม่ใช่ไฟล์ OOXML `.docx`; Excel ใช้ `.xlsx`
- เพิ่มพรีวิวก่อนดาวน์โหลดในรายงานหลัก, รายงานรายวัน, KPI รายเดือน, ตาราง/โบนัส MC โดยใช้หัวรายงาน, ตาราง, ช่องลงนาม และ footer ชุดรูปแบบเดียวกัน; รายงานที่มี KPI ใช้กล่องสรุปและ Top 10 ด้วย
- Excel exports ใช้ชื่อแผ่นงานร่วมกันตามข้อมูลที่มี: `Summary`, `Team Performance`, `Top 10 VJ`, `Detailed VJ` หรือ `Detailed MC`; KPI ยังคง `Daily Breakdown`
- ตั้งการแบ่งหน้า PDF ให้คงหัวตารางและหลีกเลี่ยงการตัดแถว/การ์ดสำคัญกลางหน้า
- PDF ส่วนกลางกำหนดขนาดกระดาษ A4 พร้อมระยะขอบคงที่ ปรับขนาด viewport ให้ตรงกับพื้นที่พิมพ์ และบังคับตาราง/ข้อความยาวให้ตัดบรรทัดภายในหน้ากระดาษ
- PDF จากสรุปรายเดือน/รายสัปดาห์และตารางสรุปยอด ใช้ตัวส่งออก A4 ส่วนกลางด้วย เพื่อให้การตัดบรรทัดและระยะขอบสม่ำเสมอ
- การเปลี่ยนแปลงนี้ยังไม่ได้ตรวจบนอุปกรณ์จริงหรือ deploy ไป Apps Script; แหล่งข้อมูล รูป TikTok และสิทธิ์ Sheet ยังคงตามระบบเดิม

## ล็อกอินผิดหลายครั้งและการซ่อน error ภายใน (2026-12-10)

- ล็อกอินผิด 5 ครั้งภายใน 15 นาทีสำหรับชื่อผู้ใช้เดียวกัน ระบบจะพักการเข้าสู่ระบบของชื่อนั้น 15 นาที (แม้กรอกรหัสถูกก็เข้าไม่ได้จนกว่าจะหมดเวลา) และเตือนเมื่อเหลือ 2 ครั้ง เข้าสู่ระบบสำเร็จจะล้างตัวนับ
- ตัวนับเก็บใน `CacheService` โดยใช้ SHA-256 ของชื่อผู้ใช้เป็น key และบันทึกเหตุการณ์ใน `System_Logs` ด้วยสถานะ `FAILED` / `BLOCKED`
- ข้อจำกัด: Apps Script ไม่เห็น IP ของผู้ใช้ จึงจำกัดได้เฉพาะรายชื่อผู้ใช้ ผู้ที่รู้ชื่อผู้ใช้สามารถทำให้บัญชีนั้นถูกพักชั่วคราวได้ ถ้าต้องปลดล็อกทันทีให้รอครบ 15 นาที (ค่าอยู่ในค่าคงที่ `ACE_LOGIN_*` ใน `Code.gs`)
- endpoint ฝั่ง server ไม่ส่งข้อความ exception ภายใน (เช่น ชื่อชีต/ช่วงเซลล์/stack) กลับไปที่หน้าเว็บแล้ว ข้อความที่ตั้งใจให้ผู้ใช้เห็นยังแสดงเหมือนเดิม (`aceUserError_`) ส่วน error อื่นจะแสดงข้อความทั่วไปและบันทึกรายละเอียดไว้ใน Executions log ของ Apps Script (`console.error`)
- ทดสอบด้วย mock runtime ใน Node แล้ว ยังไม่ได้ deploy หรือทดสอบกับ Apps Script จริง

## ความเร็ว เฟส 1 (2026-12-10)

- **CSS คอมไพล์ล่วงหน้า**: ทุกหน้าเลิกใช้ `cdn.tailwindcss.com` (ที่คอมไพล์ CSS ในเบราว์เซอร์ทุกครั้ง) แล้วใช้ `<?!= include('ace_tailwind'); ?>` แทน ไฟล์ `ace_tailwind.html` สร้างจาก `tools/tailwind/build.sh` (Tailwind 3.4) ถ้าแก้หรือเพิ่ม class ในหน้าใดต้องรันใหม่: `cd tools/tailwind && npm install && npm run build` แล้ววาง `ace_tailwind.html` ขึ้น Apps Script ด้วย
- **ไลบรารี export โหลดเมื่อกด**: xlsx / html2pdf / html2canvas ไม่โหลดตอนเปิดหน้าแล้ว `auth_gate.html` มี `aceLoadLib_(name)` และ `aceWithLibs_(names, fn)` สำหรับโหลดตอนกดดาวน์โหลด
- **Cache ฝั่งเซิร์ฟเวอร์**: `aceCachePut_/aceCacheGet_` บีบอัด gzip และแบ่งก้อน จึง cache ข้อมูลเดือนที่ใหญ่กว่า 100 KB ได้ (ก่อนหน้านี้ข้ามไป) และ `aceCachedResponse_` cache ผลของ endpoint อ่านข้อมูล (Daily, Weekly, MC Bonus, VJ Bonus, KPI VJ, Monthly, TV) 20–45 วินาที ทุกการบันทึกผ่านเว็บและทุกการแก้ไขใน Sheet (simple trigger `onEdit`) จะเปลี่ยน data version ทำให้ cache เก่าใช้ไม่ได้ทันที ฟังก์ชันเดิมย้ายไปอยู่ที่ `<ชื่อเดิม>__compute_`
- ลบฟังก์ชันซ้ำ 20 ชุดใน `Code.gs` ที่ไม่เคยถูกเรียก (Apps Script ใช้ตัวที่ประกาศหลังสุดเสมอ จึงเก็บตัวหลังสุดไว้ พฤติกรรมไม่เปลี่ยน)
- หน้า KPI ใช้ Vue แบบ production build

## ดีไซน์ใหม่ เฟส 2–3 (2026-12-10)

- **ธีมโทนมืดชุดเดียวทั้งระบบ**: `ace_theme.html` (include ต่อจาก `ace_tailwind` ทุกหน้า) เก็บสี ฟอนต์ ระยะโค้ง เป็นตัวแปร CSS (`--ace-*`) แก้ที่เดียวเปลี่ยนทั้งระบบ ฟอนต์ Prompt และ Font Awesome โหลดที่นี่ที่เดียว
- `aceToast_(ข้อความ, 'success'|'error'|'warning'|'info')` แจ้งเตือนมุมจอ และ `alert()` ทุกที่กลายเป็น toast อัตโนมัติ (ไม่ค้างหน้า)
- `aceEsc_(value)` ใช้ escape ข้อมูลจากชีตก่อนใส่ใน innerHTML (ใส่ให้แล้วราว 60 จุดใน moshi, MC_W, kpi_vj_data)
- เมนูข้างใหม่ (auth_gate): โลโก้, ไอคอน, จัดกลุ่ม, ไฮไลต์หน้าปัจจุบัน, จำสถานะย่อ/ขยาย, หน้า TV เริ่มแบบย่อ
- หน้าหลักและหน้า Weekly เปลี่ยนจากการ์ดสีขาวเป็นโทนมืด, หน้าล็อกอินและ Tier badge ของ VJ Bonus เป็นโทนมืด

## โหลดไวขึ้นและเสถียรขึ้น (2026-12-10)

- ฝั่งหน้าเว็บ (auth_gate.html): จำผลการอ่านข้อมูลไว้ใน sessionStorage 30 วินาที, รวมคำขอซ้ำที่กำลังโหลดอยู่ให้เหลือครั้งเดียว, ตั้งเวลา 90 วินาทีและลองใหม่ 1 ครั้งเมื่อเน็ตสะดุด, แสดงข้อความ error เป็นภาษาไทย
- การอ่านข้อมูลใช้แถบโหลดบางๆ ด้านบนแทนหน้าต่างบังจอ (หน้าต่างบังจอเหลือแค่ตอนบันทึก, ส่งออก, ล็อกอิน)
- เปิดหน้าได้ทันทีด้วย session ที่จำไว้ แล้วค่อยตรวจสอบกับเซิร์ฟเวอร์ตามหลัง
- ทุกการบันทึกจะล้างแคชฝั่งเซิร์ฟเวอร์และฝั่งหน้าเว็บ; getSheetList (10 นาที) และ getMCSchedules ถูกแคชเพิ่ม, แคชผลสรุปเป็น 180 วินาที (TV 30 วินาที)

## ความปลอดภัยของข้อมูล (2026-12-10)

อยู่ในหน้า Dashboard หลัก > ประวัติการใช้งาน (เฉพาะ SUPER_ADMIN)

- สำรองข้อมูล: กด "สำรองตอนนี้" เพื่อคัดลอกทั้งไฟล์ Sheet ไปที่โฟลเดอร์ "ACE Backups" ใน Google Drive หรือเปิดสำรองอัตโนมัติทุกวันจันทร์ 03:00 เก็บ 8 ชุดล่าสุด (ชุดเก่าย้ายไปถังขยะของ Drive กู้คืนได้ 30 วัน) ใช้สิทธิ์ Drive เพิ่ม จึงต้องกดอนุญาตใหม่ครั้งแรกหลังอัปเดต
- ล็อกเดือน: เดือนที่ล็อกแล้วบันทึกคะแนน, เพิ่มสมาชิก, ตาราง MC และเป้า KPI ผ่านเว็บไม่ได้ และชีตนั้นจะถูกป้องกัน (Protect sheet) ให้แก้ได้เฉพาะเจ้าของไฟล์
- ประวัติการแก้ไข: การแก้ไขในชีตด้วยมือจะถูกบันทึกลงชีต ACE_Edit_History (เวลา, ชีต, เซลล์, ค่าเดิม, ค่าใหม่, ผู้แก้ถ้า Google ให้ข้อมูล) เก็บประมาณ 5,000 รายการล่าสุด
