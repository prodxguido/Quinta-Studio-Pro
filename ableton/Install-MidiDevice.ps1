# Shared by NSIS and the app's repair/location controls. No Live preferences are modified.
param(
    [Parameter(Mandatory)][string]$DocumentsPath,
    [string]$LibraryPath,
    [string]$Version = '0.7.0'
)
$ErrorActionPreference = 'Stop'
function Get-QuintaHash([string]$FilePath) {
    $stream = [IO.File]::OpenRead($FilePath)
    $sha = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose(); $stream.Dispose() }
}
$source = Join-Path $PSScriptRoot 'QUINTA MIDI'
$metadata = Join-Path $DocumentsPath 'Ableton'
$manifestPath = Join-Path $metadata 'QUINTA-midi-install.json'
$files = @('QUINTA MIDI.amxd', 'quinta-engine.js', 'quinta-device.js', 'quinta-ui.js', 'LEEME.html', 'README.md')
$written = @()
$existed = @{}
$backup = $null
try {
    foreach ($name in $files) {
        if (-not (Test-Path -LiteralPath (Join-Path $source $name) -PathType Leaf)) { throw "Falta $name en el paquete de QUINTA MIDI." }
    }
    if (-not $LibraryPath -and (Test-Path -LiteralPath $manifestPath)) {
        $previous = Get-Content -LiteralPath $manifestPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($previous.schema -ne 1 -or -not [IO.Path]::IsPathRooted($previous.libraryPath)) { throw 'El registro de instalación es inválido. Elegí tu User Library desde QUINTA.' }
        $LibraryPath = $previous.libraryPath
    }
    if (-not $LibraryPath) { $LibraryPath = Join-Path $metadata 'User Library' }
    if (-not [IO.Path]::IsPathRooted($LibraryPath)) { throw 'La User Library debe ser una ruta absoluta.' }
    $library = [IO.Path]::GetFullPath($LibraryPath)
    $target = Join-Path $library 'Presets\MIDI Effects\Max MIDI Effect\QUINTA MIDI'
    $backup = Join-Path $metadata ('QUINTA-MIDI-backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8))
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    New-Item -ItemType Directory -Force -Path $metadata | Out-Null
    foreach ($name in $files) {
        $destination = Join-Path $target $name
        $existed[$name] = Test-Path -LiteralPath $destination -PathType Leaf
        if ($existed[$name]) {
            New-Item -ItemType Directory -Force -Path $backup | Out-Null
            Copy-Item -LiteralPath $destination -Destination (Join-Path $backup $name)
        }
    }
    foreach ($name in $files) {
        $destination = Join-Path $target $name
        $written += $name
        Copy-Item -LiteralPath (Join-Path $source $name) -Destination $destination -Force
        if ((Get-QuintaHash (Join-Path $source $name)) -ne (Get-QuintaHash $destination)) { throw "No se pudo verificar $name." }
    }
    $hashes = @{}
    foreach ($name in $files) { $hashes[$name] = Get-QuintaHash (Join-Path $target $name) }
    $record = [ordered]@{schema=1;version=$Version;libraryPath=$library;devicePath=(Join-Path $target 'QUINTA MIDI.amxd');files=$hashes;installedAt=[DateTime]::UtcNow.ToString('o');backupPath=$(if (Test-Path -LiteralPath $backup) { $backup } else { $null })}
    $tempManifest = $manifestPath + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
    [IO.File]::WriteAllText($tempManifest, ($record | ConvertTo-Json -Depth 5), [Text.UTF8Encoding]::new($false))
    # Replace the record only after every companion file has been verified.
    if (Test-Path -LiteralPath $manifestPath) {
        New-Item -ItemType Directory -Force -Path $backup | Out-Null
        [IO.File]::Replace($tempManifest, $manifestPath, (Join-Path $backup 'QUINTA-midi-install.json'))
    }
    else { [IO.File]::Move($tempManifest, $manifestPath) }
    Write-Output "QUINTA MIDI $Version instalado en $target"
} catch {
    $failure = $_.Exception.Message
    foreach ($name in $written) {
        try {
            $destination = Join-Path $target $name
            if ($existed[$name]) { Copy-Item -LiteralPath (Join-Path $backup $name) -Destination $destination -Force }
            elseif (Test-Path -LiteralPath $destination -PathType Leaf) { Remove-Item -LiteralPath $destination -Force }
        } catch { $failure += " Reversión incompleta ($name): $($_.Exception.Message)" }
    }
    Write-Error $failure
    exit 1
}
