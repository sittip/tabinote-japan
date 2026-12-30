# TabiNote Japan (ทาบิโน้ต เจแปน)

**แอพวางแผนและเดินทางเที่ยวญี่ปุ่นภาษาไทย** — A Thai-language Japan travel planner & companion web app built with zero-framework vanilla JavaScript, pre-compiled Tailwind CSS, and Cloudflare Workers Static Assets.

---

## ฟีเจอร์หลัก / Core Features

1. **แผนทริปแต่ละวัน (Daily Itinerary)**
   - จัดการแผนเที่ยวรายวัน เพิ่ม/ลบวัน เพิ่มสถานที่ท่องเที่ยวจากฐานข้อมูล 39 สถานที่ยอดนิยมทั่วญี่ปุ่น (โตเกียว เกียวโต โอซาก้า นารา คาวากุจิโกะ คามาคุระ ฯลฯ) หรือเพิ่มสถานที่เอง
   - เรียงลำดับสถานที่ ติ๊กเช็คอิน (`ไปแล้ว`) บันทึกโน้ต เวลา และลิงก์ข้ามแท็บไปนำทางหรือค้นหารถไฟได้ทันที
2. **นำทาง & แผนที่ (Interactive Map & Navigation)**
   - แผนที่ SVG แบบอินเทอร์แอกทีฟแยกตามเมือง ซูม/เลือกหมุดสถานที่ คำนวณระยะทางจริง (Haversine) และประมาณเวลาเดิน รถไฟ และค่าแท็กซี่
   - **Taxi Card ภาษาญี่ปุ่น** (แสดงชื่อและที่อยู่ภาษาญี่ปุ่นตัวใหญ่พร้อมให้คนขับแท็กซี่ดู) พร้อมปุ่มสลับต้นทาง–ปลายทางและเปิดนำทางใน Google Maps
3. **เส้นทางรถไฟญี่ปุ่น (Japan Train Route Finder)**
   - ค้นหาเส้นทางรถไฟครอบคลุม 52 สถานี 33 สายรถไฟ (Shinkansen, JR, Tokyo Metro, Toei, Osaka Metro, Kintetsu, Keisei, Nankai ฯลฯ)
   - เปรียบเทียบโหมด **เร็วที่สุด / ประหยัดที่สุด / เปลี่ยนขบวนน้อยที่สุด** และตัวกรอง **JR Pass Only** พร้อมปุ่มเพิ่มลงแผนทริปหรือบันทึกค่าเดินทางเข้าแท็บค่าใช้จ่าย
4. **บันทึกค่าใช้จ่าย (Trip Expense Tracker)**
   - คำนวณเงินเยน (JPY) ↔ บาท (THB) อัตโนมัติ ปรับอัตราแลกเปลี่ยนได้ ติดตามงบประมาณทริป แยกตามหมวดหมู่/รายวัน/วิธีชำระเงิน
   - รองรับหารบิลเพื่อนร่วมทริป (`ส่วนของฉัน`), สรุปยอด **Tax-Free**, ส่งออกไฟล์ **CSV** และสำรอง/กู้คืนข้อมูลทั้งทริปเป็น **JSON**

---

## การใช้งานในเครื่อง / Local Development

ต้องการ Node.js `>= 22.19.0` (และ Python 3 + Playwright สำหรับรัน E2E ในเบราว์เซอร์)

```bash
# ติดตั้ง dependencies (tailwindcss v3.4.17, esbuild, cf)
npm install

# ตรวจสอบ syntax ทุกไฟล์
npm run check

# สร้างไฟล์ build ทั้งหมด:
# - dist/cf/            (Production static assets + pre-compiled Tailwind CSS สำหรับ Cloudflare Workers)
# - dist/index.html     (Standalone single-file HTML)
# - dist/artifact.html  (Embeddable artifact HTML)
npm run build

# รันชุดทดสอบอัตโนมัติทั้งหมด (17 test groups + Headless Chromium Playwright E2E)
node tests/verify.mjs
```

---

## การ Deploy ขึ้น Cloudflare Workers / Cloudflare Workers Deployment

โปรเจกต์นี้ตั้งค่าด้วย [`cloudflare.config.ts`](./cloudflare.config.ts) (`compatibilityDate: "2026-12-30"`, เปิดใช้งาน Workers Logs และ Traces observability) และ Worker entrypoint [`src/worker.js`](./src/worker.js) สำหรับเสิร์ฟ Static Assets จาก `dist/cf/` พร้อม security headers, immutable asset caching, SPA fallback และ `/health` endpoint

### วิธีที่ 1: Deploy ผ่าน `cf` CLI

```bash
npm ci
npx cf auth login   # หรือตั้งค่า CLOUDFLARE_API_TOKEN
npx cf build
npx cf deploy --prebuilt
```

### วิธีที่ 2: Deploy ผ่าน Cloudflare Dashboard (Workers Builds)

1. ไปที่ **Cloudflare Dashboard → Workers & Pages → Create → Import a repository**
2. เลือก GitHub repository **`sittip/tabinote-japan`** (branch `main`)
3. ตั้งค่า Build & Deploy (ค่ามาตรฐานที่ Cloudflare ตรวจจับให้อัตโนมัติ):
   - **Build command**: `npx cf build` (หรือ `npm run build`)
   - **Deploy command**: `npx cf deploy --prebuilt` (หรือ `npx cf deploy`)
4. กด **Save and Deploy** — แอพจะออนไลน์บน `https://tabinote-japan.<your-subdomain>.workers.dev`

---

## โครงสร้างโปรเจกต์ / Project Structure

```text
├── cloudflare.config.ts     # Typed Cloudflare Workers configuration (cf CLI)
├── vite.config.mjs          # Vite + @cloudflare/vite-plugin build integration
├── build.mjs                # Asset build script (dist/cf/, dist/index.html, dist/artifact.html)
├── tailwind.config.cjs      # Tailwind CSS v3.4.17 config
├── src/
│   ├── worker.js            # Cloudflare Worker (Static Assets, headers, /health, JSON logs)
│   ├── app.js               # App shell, navigation & backup menu
│   ├── store.js             # LocalStorage state store & JSON backup
│   ├── styles.css           # Semantic theme & custom styles
│   ├── tailwind-input.css   # Tailwind CSS entrypoint
│   ├── data/japan-data.js   # 39 places, 52 stations, 33 rail lines, 101 rail edges
│   └── modules/
│       ├── itinerary.js     # Daily itinerary planner
│       ├── navigation.js    # Interactive SVG map, distance & Japanese taxi card
│       ├── trains.js        # Dijkstra/multi-criteria Japan train route finder
│       └── expenses.js      # JPY/THB expense tracker, bill split & CSV export
└── tests/
    ├── verify.mjs           # 17 automated test groups
    └── e2e_browser.py       # Headless Chromium Playwright E2E tests
```
