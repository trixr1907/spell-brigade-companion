# Liest alle Typnamen aus Assembly-CSharp.dll via System.Reflection.Metadata (.NET 6+)
Add-Type -AssemblyName 'System.Reflection.Metadata'

$dll = 'C:\Users\Ivo\Downloads\ABDM\Compressed\The.Spell.Brigade.v1.0.2.16727-OFME\The Spell Brigade\BepInEx\interop\Assembly-CSharp.dll'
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
$pe.Dispose()
$fs.Dispose()

Write-Output "=== Typen gesamt: $($types.Count) ==="
Write-Output ''

Write-Output '--- Top 25 Namespaces ---'
$types | ForEach-Object {
    $parts = $_ -split '\.'
    if ($parts.Count -gt 1) { ($parts[0..($parts.Count-2)] -join '.') } else { '(root)' }
} | Group-Object | Sort-Object Count -Descending | Select-Object Count, Name -First 25 | Format-Table -AutoSize

Write-Output ''
Write-Output '--- Spell / Magic / Wizard / Infusion ---'
$types | Where-Object { $_ -imatch 'spell|wizard|infus|magic|wand|cast|enchant|rune|charm|arcane' } | Sort-Object

Write-Output ''
Write-Output '--- Player / Run / Game / Manager ---'
$types | Where-Object { $_ -imatch 'player|run[^t]|gamemanager|realm|shop|covenant|rank|score|reward|loot|tower|floor|wave|deck|card|boss|hero|character|inventory' } | Sort-Object

Write-Output ''
Write-Output '--- Manager / Controller / System / Handler ---'
$types | Where-Object { $_ -imatch 'manager|controller|system|handler|service' } | Sort-Object

Write-Output ''
Write-Output '--- Data / State / Config / Save ---'
$types | Where-Object { $_ -imatch 'data|state|config|save|progress|stats|collection' } | Sort-Object