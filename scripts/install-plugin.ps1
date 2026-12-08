#Requires -Version 5.1
<#
.SYNOPSIS
  Baut das SpellSightBridge-Plugin (Release) und installiert es im lokalen Spielverzeichnis.
  Entfernt alte Plugin-DLLs (19789, flache Installation). Niemals zwei Plugins gleichzeitig.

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
$FlatDll     = Join-Path $PluginsDir "SpellSightBridge.dll"          # frühere Installation ohne Unterordner
$OldDll      = Join-Path $PluginsDir "SpellSightBridge_19789.dll"    # alter Name, falls vorhanden

# --- 1. Prüfen, ob Spielpfad und BepInEx existieren ---
if (-not (Test-Path $GamePath)) {
    Write-Error "Spielpfad nicht gefunden: $GamePath`nBitte -GamePath anpassen."
    exit 1
}

if (-not (Test-Path $PluginsDir)) {
    Write-Error "BepInEx\plugins nicht gefunden unter: $PluginsDir`nIst BepInEx installiert?"
    exit 1
}

# --- 2. Build ---
# Die .csproj setzt OutputPath auf BepInEx\plugins\SpellSightBridge, die DLL landet also direkt im Spielordner.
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

# --- 3. Build-Ergebnis prüfen ---
if (-not (Test-Path $OutDll)) {
    Write-Error "Gebaute DLL nicht gefunden unter $OutDll. Build-Ausgabe und OutputPath in der .csproj prüfen."
    exit 1
}
Write-Host "   Gebaut: $OutDll" -ForegroundColor Gray

# --- 4. Alte DLLs entfernen (niemals zwei Plugins parallel) ---
$OldPatterns = @(
    $OldDll,
    (Join-Path $PluginsDir "*19789*.dll"),
    $FlatDll
)
foreach ($pat in $OldPatterns) {
    Get-ChildItem $pat -ErrorAction SilentlyContinue | ForEach-Object {
        Write-Host "   Entferne alte DLL: $($_.FullName)" -ForegroundColor Yellow
        Remove-Item $_.FullName -Force
    }
}

# --- 5. Fertig ---
Write-Host ""
Write-Host "=== SpellSightBridge erfolgreich installiert ===" -ForegroundColor Green
Write-Host "   Plugin : $OutDll"
Write-Host "   Starte The Spell Brigade. Das Plugin verbindet sich auf ws://127.0.0.1:19420/ws."
Write-Host "   Runtime-Dump wird nach dem ersten Spielstart geschrieben:"
Write-Host "   $GamePath\BepInEx\config\spellsight-runtime-dump.json"