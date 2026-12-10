# Health Score

เว็บแอป (PWA) ส่วนตัวสำหรับ iPhone คำนวณ Recovery, Strain, Sleep และอายุร่างกาย จากไฟล์ที่ export ด้วย Health Auto Export

- ข้อมูลสุขภาพเก็บในเครื่อง (localStorage) เท่านั้น ไม่ส่งออกไปที่ไหน และไม่มีใน repo นี้
- คะแนนเป็นค่าประมาณเพื่อดูแนวโน้ม ไม่ใช่ค่าทางการแพทย์

```bash
npm install
npm run dev
```

Deploy: GitHub Pages (workflow ใน `.github/workflows/deploy.yml`) หรือ import repo ใน Vercel (Framework: Vite)
