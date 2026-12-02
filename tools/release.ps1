# ปล่อย Office Agent เวอร์ชันใหม่แบบคำสั่งเดียว ใช้ token ที่เก็บไว้ด้วย tools\save-gh-token.ps1
# ขั้นตอน: เช็คความพร้อม → push main → สร้างตัวติดตั้ง + Release (electron-builder) → เช็คไฟล์ใน Release และเติมที่ขาด
# ใช้: npm run release:auto   (ก่อนหน้านั้น: แก้ version ใน package.json และ commit ให้เรียบร้อย)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$REPO = 'seohft-create/hft-agent'
$file = Join-Path $env:LOCALAPPDATA 'OfficeAgent\gh-token.dat'
if (-not (Test-Path $file)) { Write-Host "ยังไม่มี token — รัน: powershell -ExecutionPolicy Bypass -File tools\save-gh-token.ps1" -ForegroundColor Red; exit 1 }
$sec = Get-Content $file | ConvertTo-SecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
try { $tok = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
$H = @{ Authorization = "Bearer $tok"; Accept = 'application/vnd.github+json'; 'User-Agent' = 'office-agent-release' }
$ver = (Get-Content package.json -Raw | ConvertFrom-Json).version
$tag = "v$ver"
Write-Host "`n=== ปล่อย Office Agent $tag ===" -ForegroundColor Cyan
try {
  # 1) ความพร้อม
  if (git status --porcelain) { throw 'มีไฟล์ที่ยังไม่ได้ commit — commit ก่อนปล่อย' }
  if ((git branch --show-current) -ne 'main') { throw 'ต้องอยู่บน branch main' }
  $exists = $null; try { $exists = Invoke-RestMethod -Headers $H -Uri "https://api.github.com/repos/$REPO/releases/tags/$tag" } catch {}
  if ($exists) { throw "Release $tag มีอยู่แล้ว — แก้ version ใน package.json ก่อน" }
  # 2) push (token ส่งผ่าน header ชั่วคราว ไม่อยู่ใน URL / git config)
  Write-Host '[1/3] push main...' -ForegroundColor Cyan
  $b64 = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("x-access-token:$tok"))
  git -c credential.helper= -c "http.https://github.com/.extraheader=AUTHORIZATION: basic $b64" push "https://github.com/$REPO.git" main
  if ($LASTEXITCODE -ne 0) { throw 'push ไม่สำเร็จ' }
  # 3) สร้างตัวติดตั้ง + Release
  Write-Host '[2/3] สร้างตัวติดตั้งและอัปโหลด (3-5 นาที)...' -ForegroundColor Cyan
  $env:GH_TOKEN = $tok
  npm run release
  $buildOK = $LASTEXITCODE -eq 0
  Remove-Item Env:GH_TOKEN -ErrorAction SilentlyContinue
  # 4) เช็คไฟล์ใน Release แล้วเติมที่ขาด (electron-builder บางครั้งพังกลางทางด้วย 422)
  Write-Host '[3/3] ตรวจไฟล์ใน Release...' -ForegroundColor Cyan
  $rel = Invoke-RestMethod -Headers $H -Uri "https://api.github.com/repos/$REPO/releases/tags/$tag"
  $exe = "Office-Agent-Setup-$ver.exe"
  $dist = Join-Path $root 'dist'
  $exePath = Join-Path $dist $exe
  if (-not (Test-Path $exePath)) { throw "ไม่พบ $exe ใน dist — build ไม่สำเร็จ" }
  # latest.yml ต้องตรงกับ .exe ที่อยู่ในเครื่องจริง (ขนาด + sha512)
  $bytes = [IO.File]::ReadAllBytes($exePath)
  $sha = [Convert]::ToBase64String([Security.Cryptography.SHA512]::Create().ComputeHash($bytes))
  $yml = "version: $ver`nfiles:`n  - url: $exe`n    sha512: $sha`n    size: $($bytes.Length)`npath: $exe`nsha512: $sha`nreleaseDate: '$((Get-Item $exePath).LastWriteTimeUtc.ToString('yyyy-MM-ddTHH:mm:ss.fffZ'))'`n"
  [IO.File]::WriteAllText((Join-Path $dist 'latest.yml'), $yml)
  foreach ($name in @($exe, 'latest.yml', "$exe.blockmap")) {
    $a = $rel.assets | Where-Object { $_.name -eq $name }
    $local = Join-Path $dist $name
    $same = $a -and ($a.size -eq (Get-Item $local).Length) -and ($name -ne 'latest.yml' -or $buildOK)
    if ($same) { Write-Host "  ✓ $name" -ForegroundColor Green; continue }
    if ($a) { Invoke-RestMethod -Method Delete -Headers $H -Uri "https://api.github.com/repos/$REPO/releases/assets/$($a.id)" | Out-Null }
    $type = if ($name -like '*.yml') { 'text/yaml' } else { 'application/octet-stream' }
    Invoke-RestMethod -Method Post -Headers $H -Uri "https://uploads.github.com/repos/$REPO/releases/$($rel.id)/assets?name=$([uri]::EscapeDataString($name))" -InFile $local -ContentType $type -TimeoutSec 1800 | Out-Null
    Write-Host "  ✓ $name (อัปโหลดเพิ่ม)" -ForegroundColor Green
  }
  Write-Host "`nเสร็จแล้ว! https://github.com/$REPO/releases/tag/$tag" -ForegroundColor Green
  # 5) สำรองโค้ดไป remote "backup" (ถ้าตั้งไว้ในเครื่องนี้) — พังก็ไม่ถือว่า release พัง
  if ((git remote) -contains 'backup') {
    Write-Host 'สำรองโค้ดไป backup...' -ForegroundColor Cyan
    $ErrorActionPreference = 'Continue' # git พิมพ์ข้อความปกติลง stderr — PowerShell 5.1 + Stop จะนึกว่าพัง
    git fetch -q "https://github.com/$REPO.git" "+refs/tags/*:refs/tags/*"
    git push backup main --tags
    if ($LASTEXITCODE -eq 0) { Write-Host "  ✓ backup: $(git remote get-url backup)" -ForegroundColor Green }
    else { Write-Host '  ⚠ สำรองไม่สำเร็จ — release ยังใช้ได้ปกติ ลองใหม่: git push backup main --tags' -ForegroundColor Yellow }
  }
} catch {
  Write-Host "`nไม่สำเร็จ: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
} finally { $tok = $null; $H = $null; $b64 = $null; Remove-Item Env:GH_TOKEN -ErrorAction SilentlyContinue }
