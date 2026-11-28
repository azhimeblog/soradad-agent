# เก็บ GitHub token (seohft-create, สิทธิ์ repo) แบบเข้ารหัส สำหรับปล่อยเวอร์ชันอัตโนมัติ
# - เข้ารหัสด้วย Windows DPAPI: ถอดได้เฉพาะผู้ใช้ Windows คนนี้บนเครื่องนี้
# - เก็บที่ %LOCALAPPDATA%\OfficeAgent\gh-token.dat (นอก repo และนอก OneDrive — ไม่ขึ้น git ไม่ซิงก์ขึ้นคลาวด์)
# ใช้: powershell -ExecutionPolicy Bypass -File tools\save-gh-token.ps1   (วาง token ตอนถาม ตัวอักษรจะไม่แสดง)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$dir = Join-Path $env:LOCALAPPDATA 'OfficeAgent'
$file = Join-Path $dir 'gh-token.dat'
New-Item -ItemType Directory -Force $dir | Out-Null
Write-Host "`n=== เก็บ GitHub token สำหรับปล่อย Office Agent ===" -ForegroundColor Cyan
Write-Host "วาง token ของ seohft-create (classic, สิทธิ์ repo) แล้วกด Enter (ตัวอักษรจะไม่แสดง)" -ForegroundColor Yellow
$sec = Read-Host -AsSecureString 'Token'
if ($sec.Length -lt 20) { Write-Host 'token สั้นผิดปกติ — ยกเลิก' -ForegroundColor Red; return }
# ทดสอบ token กับ GitHub ก่อนบันทึก
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try { $tok = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
try {
  $h = @{ Authorization = "Bearer $tok"; 'User-Agent' = 'office-agent-release' }
  $me = Invoke-RestMethod -Headers $h -Uri 'https://api.github.com/user'
  $repo = Invoke-RestMethod -Headers $h -Uri 'https://api.github.com/repos/seohft-create/hft-agent'
  if (-not $repo.permissions.push) { Write-Host "token ของ $($me.login) ไม่มีสิทธิ์เขียน seohft-create/hft-agent — ไม่บันทึก" -ForegroundColor Red; return }
} catch { Write-Host "ใช้ token นี้กับ GitHub ไม่ได้: $($_.Exception.Message) — ไม่บันทึก" -ForegroundColor Red; return } finally { $tok = $null; $h = $null }
ConvertFrom-SecureString $sec | Set-Content -Path $file -Encoding ASCII
Write-Host "`nบันทึกแล้ว ✓ (บัญชี $($me.login)) → $file" -ForegroundColor Green
Write-Host "ครั้งหน้าปล่อยเวอร์ชันได้ด้วย: npm run release:auto" -ForegroundColor Green
