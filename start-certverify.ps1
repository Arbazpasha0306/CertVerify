# CertVerify One-Command Windows Startup Script
# Launches MySQL (if port 3306 is not already listening), Backend API (5000), and Frontend (5173).

$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$MysqlBin = 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysqld.exe'
$MysqlData = Join-Path (Split-Path -Parent $RepoRoot) 'certverify-mysql-data'
$NodeExe = Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe'
$NpmCmd = Join-Path $env:LOCALAPPDATA 'Programs\nodejs\npm.cmd'

if (-not (Test-Path $NodeExe)) { $NodeExe = 'node' }
if (-not (Test-Path $NpmCmd)) { $NpmCmd = 'npm.cmd' }

function Test-LocalPort {
  param([int]$Port)
  foreach ($targetHost in @('127.0.0.1', '::1')) {
    try {
      $family = if ($targetHost -eq '::1') {
        [System.Net.Sockets.AddressFamily]::InterNetworkV6
      } else {
        [System.Net.Sockets.AddressFamily]::InterNetwork
      }
      $client = New-Object System.Net.Sockets.TcpClient($family)
      $async = $client.BeginConnect($targetHost, $Port, $null, $null)
      $connected = $async.AsyncWaitHandle.WaitOne(350, $false)
      if ($connected -and $client.Connected) {
        $client.EndConnect($async)
        $client.Close()
        return $true
      }
      $client.Close()
    } catch {
      # Port not listening on this address family yet
    }
  }
  return $false
}

Write-Host '[CertVerify] Checking local services...' -ForegroundColor Cyan

if (-not (Test-LocalPort -Port 3306)) {
  if ((Test-Path $MysqlBin) -and (Test-Path $MysqlData)) {
    Write-Host '[CertVerify] Starting standalone MySQL Server on 127.0.0.1:3306...' -ForegroundColor Yellow
    Start-Process -FilePath $MysqlBin -ArgumentList @(
      "--datadir=$MysqlData",
      '--bind-address=127.0.0.1',
      '--port=3306',
      '--console'
    )
    for ($i = 0; $i -lt 30; $i++) {
      if (Test-LocalPort -Port 3306) { break }
      Start-Sleep -Milliseconds 500
    }
  } else {
    Write-Warning 'MySQL is not listening on 127.0.0.1:3306. Start your MySQL service first.'
  }
}

if (-not (Test-LocalPort -Port 5000)) {
  Write-Host '[CertVerify] Starting Backend API on http://localhost:5000...' -ForegroundColor Yellow
  Start-Process -FilePath 'cmd.exe' -WorkingDirectory (Join-Path $RepoRoot 'server') -ArgumentList @(
    '/k',
    "`"$NodeExe`" src\server.js"
  )
  for ($i = 0; $i -lt 20; $i++) {
    if (Test-LocalPort -Port 5000) { break }
    Start-Sleep -Milliseconds 500
  }
}

if (-not (Test-LocalPort -Port 5173)) {
  Write-Host '[CertVerify] Starting Frontend Dev Server on http://localhost:5173...' -ForegroundColor Yellow
  $nodeDir = Split-Path -Parent $NodeExe
  Start-Process -FilePath 'cmd.exe' -WorkingDirectory (Join-Path $RepoRoot 'client') -ArgumentList @(
    '/k',
    "set `"PATH=$nodeDir;%PATH%`" && `"$NpmCmd`" run dev -- --port 5173"
  )
}

Write-Host '[CertVerify] Ready! Open http://localhost:5173 in your browser.' -ForegroundColor Green
