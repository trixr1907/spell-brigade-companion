Add-Type -AssemblyName 'System.Reflection.Metadata'

$dll = 'C:\Users\Ivo\Downloads\ABDM\Compressed\The.Spell.Brigade.v1.0.2.16727-OFME\The Spell Brigade\BepInEx\interop\Runtime.dll'
$fs  = [System.IO.File]::OpenRead($dll)
$pe  = [System.Reflection.PortableExecutable.PEReader]::new($fs)
$mr  = [System.Reflection.Metadata.PEReaderExtensions]::GetMetadataReader($pe)

$types = [System.Collections.Generic.List[string]]::new()
foreach ($tdh in $mr.TypeDefinitions) {
    $td   = $mr.GetTypeDefinition($tdh)
    $ns   = $mr.GetString($td.Namespace)
    $name = $mr.GetString($td.Name)
    if ($name -and $name -ne '<Module>') {
        $full = if ($ns) { "$ns.$name" } else { $name }
        $types.Add($full)
    }
}
$pe.Dispose(); $fs.Dispose()

Write-Output '--- Manager / Controller / Singleton ---'
$types | Where-Object { $_ -imatch 'manager|controller|singleton|gamemode|lobby' } | Sort-Object

Write-Output ''
Write-Output '--- Run / Game / Session / World / Mission ---'
$types | Where-Object { $_ -imatch '\brun\b|gameplay|session|match|world|mission|objective|quest|challenge(?!tracker)' } | Sort-Object

Write-Output ''
Write-Output '--- Shop / Store / Loot / Reward / Rank / Score ---'
$types | Where-Object { $_ -imatch 'shop|store|loot|reward|rank|score|leaderboard|currency|gold|gem|chest|pickup|upgrade' } | Sort-Object

Write-Output ''
Write-Output '--- Artifact ---'
$types | Where-Object { $_ -imatch 'artifact' -and $_ -notmatch 'StatModifier|ChallengeTracker' } | Sort-Object

Write-Output ''
Write-Output '--- Network / Multiplayer ---'
$types | Where-Object { $_ -imatch 'network|netcode|server|client|host|lobby|connect|sync|replicate|rpc' } | Sort-Object

Write-Output ''
Write-Output '--- Save / Progress / Stats / Config ---'
$types | Where-Object { $_ -imatch 'save|progress|stats|config|setting|preference|profile|unlock|achievement' } | Sort-Object

Write-Output ''
Write-Output '--- Wizard / Mage / Character (Klassen-IDs) ---'
$types | Where-Object { $_ -imatch 'wizard|mage|character|hero|avatar|class|outfit|skin|cosmetic' } | Sort-Object