# ฝัง/ถอดหน้าต่าง Electron ไว้หลังไอคอน Desktop (วิธีเดียวกับโปรแกรมวอลเปเปอร์เคลื่อนไหว)
# ใช้: wallpaper.ps1 attach <hwnd> <x> <y> <w> <h>   (พิกัดจอจริงเป็นพิกเซล)
#      wallpaper.ps1 refresh                          (วาดวอลเปเปอร์เดิมกลับหลังปิดโหมดวอลเปเปอร์)
param([string]$Action, [string]$Hwnd = '0', [int]$X = 0, [int]$Y = 0, [int]$W = 0, [int]$H = 0)

Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class OfficeWP {
  delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string w);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr after, string c, string w);
  [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint msg, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr res);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr c, IntPtr p);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr h, int i);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")] static extern IntPtr SetWindowLongPtr(IntPtr h, int i, IntPtr v);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SystemParametersInfo(uint a, uint p, StringBuilder s, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SystemParametersInfo(uint a, uint p, string s, uint f);

  const uint SWP_NOACTIVATE = 0x10, SWP_SHOWWINDOW = 0x40, SWP_NOMOVE = 0x2, SWP_NOSIZE = 0x1;

  public static string Attach(long hwndL, int x, int y, int w, int h) {
    IntPtr hwnd = new IntPtr(hwndL), r;
    IntPtr progman = FindWindow("Progman", null);
    if (progman == IntPtr.Zero) return "ERR no Progman";
    // ขอให้ Explorer สร้างชั้น WorkerW ไว้หลังไอคอน
    SendMessageTimeout(progman, 0x052C, new IntPtr(0xD), new IntPtr(1), 0, 1000, out r);
    SendMessageTimeout(progman, 0x052C, IntPtr.Zero, IntPtr.Zero, 0, 1000, out r);

    // พิกัดของหน้าต่างลูกอ้างอิงมุมซ้ายบนของจอเสมือน (รวมทุกจอ)
    int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77);
    int rx = x - vx, ry = y - vy;

    // ให้เป็นหน้าต่างลูก (WS_CHILD) ไม่มีกรอบ
    long style = GetWindowLongPtr(hwnd, -16).ToInt64();
    style = (style | 0x40000000L) & ~0x80000000L & ~0x00C00000L & ~0x00040000L;
    SetWindowLongPtr(hwnd, -16, new IntPtr(style));

    IntPtr defView = FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
    if (defView != IntPtr.Zero) {
      // Windows 11 24H2 ขึ้นไป: ไอคอนอยู่ใน Progman เอง — วางหน้าต่างไว้ใต้ชั้นไอคอน เหนือ WorkerW
      IntPtr worker = FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
      long ex = GetWindowLongPtr(hwnd, -20).ToInt64();
      SetWindowLongPtr(hwnd, -20, new IntPtr(ex | 0x80000L)); // WS_EX_LAYERED
      SetLayered(hwnd);
      SetParent(hwnd, progman);
      SetWindowPos(hwnd, defView, rx, ry, w, h, SWP_NOACTIVATE | SWP_SHOWWINDOW);
      if (worker != IntPtr.Zero) SetWindowPos(worker, hwnd, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
      return "OK raised";
    }
    // Windows 10 / 11 รุ่นก่อน: WorkerW ตัวถัดจากหน้าต่างที่มี SHELLDLL_DefView
    IntPtr wk = IntPtr.Zero;
    EnumWindows((top, l) => {
      if (FindWindowEx(top, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) wk = FindWindowEx(IntPtr.Zero, top, "WorkerW", null);
      return true;
    }, IntPtr.Zero);
    if (wk == IntPtr.Zero) return "ERR no WorkerW";
    SetParent(hwnd, wk);
    SetWindowPos(hwnd, IntPtr.Zero, rx, ry, w, h, SWP_NOACTIVATE | SWP_SHOWWINDOW);
    return "OK legacy";
  }

  [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
  static void SetLayered(IntPtr h) { SetLayeredWindowAttributes(h, 0, 255, 2); }

  public static string Refresh() {
    var sb = new StringBuilder(520);
    SystemParametersInfo(0x73, 520, sb, 0); // SPI_GETDESKWALLPAPER
    SystemParametersInfo(0x14, 0, sb.ToString(), 0); // SPI_SETDESKWALLPAPER (ตั้งรูปเดิมซ้ำเพื่อวาดใหม่)
    return "OK refresh";
  }
}
'@

if ($Action -eq 'attach') { [OfficeWP]::Attach([long]$Hwnd, $X, $Y, $W, $H) }
elseif ($Action -eq 'refresh') { [OfficeWP]::Refresh() }
else { 'ERR unknown action' }
