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

Write-Output "=== Runtime.dll: $($types.Count) Typen ==="
Write-Output ''

Write-Output '--- Namespaces (Top 30) ---'
$types | ForEach-Object {
    $parts = $_ -split '\.'
    if ($parts.Count -gt 1) { ($parts[0..($parts.Count-2)] -join '.') } else { '(root)' }
} | Group-Object | Sort-Object Count -Descending | Select-Object Count, Name -First 30 | Format-Table -AutoSize

Write-Output ''
Write-Output '--- Spell / Magic / Wizard ---'
$types | Where-Object { $_ -imatch 'spell|wizard|magic|wand|cast|arcane|mage|sorcerer' } | Sort-Object

Write-Output ''
Write-Output '--- Infusion / Element / Rune / Enchant ---'
$types | Where-Object { $_ -imatch 'infus|element[^s]|rune|enchant|augment|buff|modifier' } | Sort-Object

Write-Output ''
Write-Output '--- Realm / Map / Floor / Wave / Boss / Tower ---'
$types | Where-Object { $_ -imatch 'realm|map[^p]|floor|wave|boss|tower|stage|level|zone|dungeon|arena' } | Sort-Object

Write-Output ''
Write-Output '--- Player / Character / Hero ---'
$types | Where-Object { $_ -imatch 'player|character|hero|avatar|unit' } | Sort-Object

Write-Output ''
Write-Output '--- Run / Game / Session ---'
$types | Where-Object { $_ -imatch '\brun\b|gameplay|session|match|round|attempt' } | Sort-Object

Write-Output ''
Write-Output '--- Shop / Loot / Reward / Rank / Score / Covenant ---'
$types | Where-Object { $_ -imatch 'shop|loot|reward|rank|score|covenant|scroll|relic|upgrade|currency|gold|gem|chest' } | Sort-Object

Write-Output ''
Write-Output '--- Manager / Controller / System / Service ---'
$types | Where-Object { $_ -imatch 'manager|controller|system|service|handler|singleton' } | Sort-Object

Write-Output ''
Write-Output '--- Data / State / Config / Save ---'
$types | Where-Object { $_ -imatch 'data$|state$|config$|save|progress|stats$|inventory|collection|registry|database|cache' } | Sort-Object