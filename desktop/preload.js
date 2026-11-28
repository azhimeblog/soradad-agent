// ให้หน้าเว็บรู้ตำแหน่งจริงของไฟล์/โฟลเดอร์ที่ลากมาวาง (ใช้เพิ่มโฟลเดอร์เป็นแผนก) — เปิดให้แค่ฟังก์ชันเดียวนี้
const { contextBridge, webUtils } = require('electron');
contextBridge.exposeInMainWorld('OADesktop', {
  pathForFile: (file) => { try { return webUtils.getPathForFile(file) || ''; } catch (e) { return ''; } },
});
