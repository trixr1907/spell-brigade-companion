#Requires -Version 5.1
<#
.SYNOPSIS
  Baut das SpellSightBridge-Plugin (Release) und installiert es im lokalen Spielverzeichnis.
  Ersetzt die alte 19789-DLL, falls vorhanden. Niemals zwei Plugins gleichzeitig.

.USAGE
  .\scripts\install-plugin.ps1
  .\scripts\install-plugin.ps1 -GamePath "D:\SteamLibrary\...\The Spell Brigade"
#>
param(
    [string]$GamePath = "C:\Users\Ivo\Downloads\ABDM\Compressed\The.Spell.Brigade.v1.0.2.16727-OFME\The Spell Brigade"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$PluginSrc   = Join-Path $PSScriptRoot "..\plugin\SpellSightBridge"
$PluginsDir  = Join-Path $GamePath "BepInEx\plugins"
$OutDir      = Join-Path $PluginsDir "SpellSightBridge"
$OutDll      = Join-Path $OutDir "SpellSightBridge.dll"
$FlatDll     = Join-Path $PluginsDir "SpellSightBridge.dll"  # Speicherort ohne Unterordner (frühere Installation)
$OldDll      = Join-Path $PluginsDir "SpellSightBridge_19789.dll"  # alter Name, falls vorhanden

# --- 1. Prüfen ob Spielpfad existiert ---
if (-not (Test-Path $GamePath)) {
    Write-Error "Spielpfad nicht gefunden: $GamePath`nBitte -GamePath anpassen."
    exit 1
}

if (-not (Test-Path $PluginsDir)) {
    Write-Error "BepInEx\plugins nicht gefunden unter: $PluginsDir`nIst BepInEx installiert?"
    exit 1
}

# --- 2. Build ---
Write-Host "=> dotnet build (Release)..." -ForegroundColor Cyan
Push-Location $PluginSrc
try {
    dotnet build -c Release --nologo
    if ($LASTEXITCODE -ne 0) {
        Write-Error "dotnet build fehlgeschlagen (Exit $LASTEXITCODE)."
        exit 1
    }
} finally {
    Pop-Location
}

# Gebaute DLL finden
$BuiltDll = Get-ChildItem (Join-Path $PluginSrc "bin\Release") -Recurse -Filter "SpellSightBridge.dll" |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

if (-not $BuiltDll) {
    Write-Error "Gebaute DLL nicht gefunden unter $PluginSrc\bin\Release. Build-Ausgabe prüfen."
    exit 1
}

Write-Host "   Gebaut: $($BuiltDll.FullName)" -ForegroundColor Gray

# --- 3. Alte 19789-DLL entfernen (niemals zwei Plugins parallel) ---
$OldPatterns = @(
    (Join-Path $PluginsDir "SpellSightBridge_19789.dll"),
    (Join-Path $PluginsDir "*19789*.dll"),
    $FlatDll
)
foreach ($pat in $OldPatterns) {
    Get-ChildItem $pat -ErrorAction SilentlyContinue | ForEach-Object {
        Write-Host "   Entferne alte DLL: $($_.Name)" -ForegroundColor Yellow
        Remove-Item $_.FullName -Force
    }
}

# --- 4. Neue DLL kopieren ---
Write-Host "=> Kopiere nach: $OutDll" -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Copy-Item $BuiltDll.FullName $OutDll -Force

# --- 5. Fertig ---
Write-Host ""
Write-Host "=== SpellSightBridge erfolgreich installiert ===" -ForegroundColor Green
Write-Host "   Plugin : $OutDll"
Write-Host "   Starte The Spell Brigade. Das Plugin verbindet sich auf ws://127.0.0.1:19420/ws."
Write-Host "   Runtime-Dump wird nach dem ersten Spielstart geschrieben:"
Write-Host "   $GamePath\BepInEx\config\spellsight-runtime-dump.json"