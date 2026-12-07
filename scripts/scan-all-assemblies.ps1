Add-Type -AssemblyName 'System.Reflection.Metadata'

$interop = 'C:\Users\Ivo\Downloads\ABDM\Compressed\The.Spell.Brigade.v1.0.2.16727-OFME\The Spell Brigade\BepInEx\interop'
$results = [System.Collections.Generic.List[psobject]]::new()
$allGameTypes = [System.Collections.Generic.List[string]]::new()

foreach ($file in Get-ChildItem $interop -Filter '*.dll') {
    try {
        $fs = [System.IO.File]::OpenRead($file.FullName)
        $pe = [System.Reflection.PortableExecutable.PEReader]::new($fs)
        $mr = [System.Reflection.Metadata.PEReaderExtensions]::GetMetadataReader($pe)
        $count = 0
        $gameHits = [System.Collections.Generic.List[string]]::new()
        foreach ($tdh in $mr.TypeDefinitions) {
            $td   = $mr.GetTypeDefinition($tdh)
            $name = $mr.GetString($td.Name)
            $ns   = $mr.GetString($td.Namespace)
            if ($name -and $name -ne '<Module>') {
                $count++
                $full = if ($ns) { "$ns.$name" } else { $name }
                if ($full -imatch 'spell|wizard|infus|magic|realm|covenant|rune|enchant|shop|player|boss|wave|floor|tower|deck|card|hero|character|rank|score|loot|reward|inventory|potion|element|run[^t]|game(?!object)') {
                    $gameHits.Add($full)
                    $allGameTypes.Add("[$($file.Name)] $full")
                }
            }
        }
        $pe.Dispose(); $fs.Dispose()
        if ($count -gt 0) {
            $results.Add([pscustomobject]@{ DLL = $file.Name; Types = $count; GameHits = $gameHits.Count })
        }
    } catch { }
}

Write-Output '=== Top 30 DLLs nach Typenanzahl ==='
$results | Sort-Object Types -Descending | Select-Object DLL, Types, GameHits -First 30 | Format-Table -AutoSize

Write-Output ''
Write-Output '=== Alle Spiel-relevanten Treffer ==='
$allGameTypes | Sort-Object