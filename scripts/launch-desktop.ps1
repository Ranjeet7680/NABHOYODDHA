$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot
$LogFile = Join-Path $env:TEMP 'nabhoyoddha-launch.log'
"Starting at $(Get-Date)" | Out-File -FilePath $LogFile -Encoding utf8

$Port = 4188
$AppUrl = "http://127.0.0.1:$Port"

function Test-PortOpen([int]$p) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $iar = $client.BeginConnect('127.0.0.1', $p, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne(250, $false)
    if ($ok) { $client.EndConnect($iar); return $true }
    return $false
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

$NodeExe = 'C:\Program Files\nodejs\node.exe'
if (-not (Test-Path $NodeExe)) {
  $NodeExe = (Get-Command node).Source
}

$ViteBin = Join-Path $ProjectRoot 'node_modules\vite\bin\vite.js'
if (-not (Test-Path (Join-Path $ProjectRoot 'dist\index.html'))) {
  & $NodeExe $ViteBin build | Out-Null
}

$ServerProc = $null
if (-not (Test-PortOpen $Port)) {
  $ServerProc = Start-Process -FilePath $NodeExe `
    -ArgumentList @("`"$ViteBin`"", 'preview', '--host', '127.0.0.1', '--port', "$Port", '--strictPort') `
    -WorkingDirectory $ProjectRoot `
    -WindowStyle Hidden `
    -PassThru

  for ($i = 0; $i -lt 50; $i++) {
    if (Test-PortOpen $Port) { break }
    Start-Sleep -Milliseconds 200
  }
}
"Port $Port open: $(Test-PortOpen $Port)" | Add-Content -Path $LogFile

$ChromePath = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$EdgePath = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$RuntimeExe = if (Test-Path $ChromePath) { $ChromePath } elseif (Test-Path $EdgePath) { $EdgePath } else { $null }
"RuntimeExe: $RuntimeExe" | Add-Content -Path $LogFile

if (-not $RuntimeExe) {
  throw 'Standalone WebView runtime (Chrome or Edge) not found.'
}

$ProfileTag = 'NabhoyoddhaDesktopApp'
$ProfileDir = Join-Path $env:LOCALAPPDATA $ProfileTag
if (-not (Test-Path $ProfileDir)) {
  New-Item -ItemType Directory -Path $ProfileDir -Force | Out-Null
}

$AppArgs = @(
  "--app=$AppUrl",
  "--user-data-dir=$ProfileDir",
  '--start-fullscreen',
  '--start-maximized',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-features=TranslateUI'
)

$AppProc = Start-Process -FilePath $RuntimeExe -ArgumentList $AppArgs -PassThru
"AppProc PID: $($AppProc.Id)" | Add-Content -Path $LogFile

Start-Sleep -Seconds 3
while ($true) {
  $aliveByPid = $AppProc -and -not $AppProc.HasExited
  $aliveByTag = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -and $_.CommandLine -like "*$ProfileTag*"
  }
  if (-not $aliveByPid -and -not $aliveByTag) { break }
  Start-Sleep -Seconds 2
}

"App closed, cleaning up server..." | Add-Content -Path $LogFile
if ($ServerProc -and -not $ServerProc.HasExited) {
  try {
    & taskkill /PID $ServerProc.Id /T /F | Out-Null
  } catch {}
}
