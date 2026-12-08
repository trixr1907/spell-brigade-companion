#Requires -Version 5.1
<#
.SYNOPSIS
  Startet das SpellSight-Cockpit im Entwicklungsbetrieb, optional mit Mock-Daten.

.DESCRIPTION
  Modus "tauri" (Standard): bridge.rs ist WebSocket-Server auf ws://127.0.0.1:19420/ws.
    - Ohne -Scenario: "npm run tauri dev" im Vordergrund.
    - Mit -Scenario:  "npm run tauri dev" in eigenem Fenster, Warten bis Port 19420 lauscht,
                      dann tools/mock-server/feeder.mjs (WebSocket-Client) im Vordergrund.
  Modus "browser": reiner Vite-Betrieb. Der Browser-Fallback (src/platform/bridgeSource.ts)
    verbindet sich als Client auf Port 19420.
    - Ohne -Scenario: nur "npm run dev" (Status bleibt WAITING FOR GAME).
    - Mit -Scenario:  tools/mock-server/server.mjs (WebSocket-Server) in eigenem Fenster,
                      dann "npm run dev" im Vordergrund.

.USAGE
  .\scripts\dev.ps1
  .\scripts\dev.ps1 -Scenario combat
  .\scripts\dev.ps1 -Scenario all -Speed 2 -Loop
  .\scripts\dev.ps1 -Mode browser -Scenario draft
  .\scripts\dev.ps1 -ListScenarios
  .\scripts\dev.ps1 -InstallPlugin
#>
param(
    [ValidateSet('tauri', 'browser')]
    [string]$Mode = 'tauri',
    [string]$Scenario = '',
    [double]$Speed = 1,
    [switch]$Loop,
    [switch]$ListScenarios,
    [switch]$InstallPlugin,
    [int]$PortTimeoutSec = 600
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Port     = 19420
$Root     = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$Feeder   = Join-Path $Root 'tools\mock-server\feeder.mjs'
$MockSrv  = Join-Path $Root 'tools\mock-server\server.mjs'
$Installer = Join-Path $PSScriptRoot 'install-plugin.ps1'
$Invariant = [System.Globalization.CultureInfo]::InvariantCulture

function Assert-Command([string]$Name) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "'$Name' wurde nicht gefunden. Bitte installieren bzw. in PATH aufnehmen."
    }
}

function Test-PortListening([int]$P) {
    $hit = Get-NetTCPConnection -State Listen -LocalPort $P -ErrorAction SilentlyContinue
    return [bool]$hit
}

function Wait-PortListening([int]$P, [int]$TimeoutSec) {
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
        if (Test-PortListening $P) { return $true }
        Start-Sleep -Milliseconds 500
    }
    return $false
}

function Get-ScenarioNames {
    $names = & node $Feeder --list
    if ($LASTEXITCODE -ne 0) { throw "Szenarienliste konnte nicht gelesen werden (Exit $LASTEXITCODE)." }
    return @($names | ForEach-Object { $_.Trim() } | Where-Object { $_ })
}

Assert-Command 'node'
Assert-Command 'npm'

if ($ListScenarios) {
    Get-ScenarioNames
    exit 0
}

if (-not ($Speed -gt 0)) { throw '-Speed muss groesser als 0 sein.' }
$SpeedArg = $Speed.ToString($Invariant)

if ($Scenario) {
    $known = Get-ScenarioNames
    if ($Scenario -ne 'all' -and ($known -notcontains $Scenario)) {
        throw "Unbekanntes Szenario '$Scenario'. Verfuegbar: all, $($known -join ', ')"
    }
}

if ($InstallPlugin) {
    Write-Host '[dev] Plugin bauen und installieren ...'
    & $Installer
    if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw "install-plugin.ps1 fehlgeschlagen (Exit $LASTEXITCODE)." }
}

Push-Location $Root
try {
    if ($Mode -eq 'tauri') {
        Assert-Command 'cargo'
        if (-not $Scenario) {
            Write-Host "[dev] Tauri-Cockpit startet, Bridge-Server auf ws://127.0.0.1:$Port/ws"
            & npm run tauri dev
            exit $LASTEXITCODE
        }

        if (Test-PortListening $Port) {
            Write-Host "[dev] Port $Port lauscht bereits (Cockpit laeuft vermutlich). Starte nur den Feeder."
        } else {
            Write-Host '[dev] Tauri-Cockpit startet in eigenem Fenster ...'
            Start-Process -FilePath 'npm.cmd' -ArgumentList @('run', 'tauri', 'dev') -WorkingDirectory $Root | Out-Null
            Write-Host "[dev] Warte bis zu $PortTimeoutSec s auf Port $Port (erster Rust-Build dauert laenger) ..."
            if (-not (Wait-PortListening $Port $PortTimeoutSec)) {
                throw "Port $Port lauscht nach $PortTimeoutSec s nicht. Bitte das Tauri-Fenster auf Fehler pruefen."
            }
        }

        $feederArgs = @($Feeder, '--scenario', $Scenario, '--speed', $SpeedArg, '--url', "ws://127.0.0.1:$Port/ws")
        if ($Loop) { $feederArgs += '--loop' }
        Write-Host "[dev] Feeder: Szenario $Scenario, Tempo ${SpeedArg}x$(if ($Loop) { ', Schleife' })"
        & node @feederArgs
        exit $LASTEXITCODE
    }

    # Modus browser
    if ($Scenario) {
        if (Test-PortListening $Port) {
            throw "Port $Port ist belegt (laeuft das Tauri-Cockpit?). Im Browser-Modus braucht der Mock-Server diesen Port."
        }
        $serverArgs = @($MockSrv, '--scenario', $Scenario, '--speed', $SpeedArg, '--port', "$Port")
        if ($Loop) { $serverArgs += '--loop' }
        Write-Host "[dev] Mock-Server startet in eigenem Fenster auf ws://127.0.0.1:$Port/ws"
        Start-Process -FilePath 'node' -ArgumentList $serverArgs -WorkingDirectory $Root | Out-Null
        if (-not (Wait-PortListening $Port 15)) {
            throw "Mock-Server lauscht nach 15 s nicht auf Port $Port."
        }
    } else {
        Write-Host '[dev] Ohne -Scenario bleibt der Browser-Status WAITING FOR GAME.'
    }
    Write-Host '[dev] Vite startet auf http://localhost:5173'
    & npm run dev
    exit $LASTEXITCODE
}
finally {
    Pop-Location
}