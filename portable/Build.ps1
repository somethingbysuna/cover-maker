param(
    [string]$OutputPath = (Join-Path $PSScriptRoot 'out/CoverMaker-0.1.3.exe')
)

$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $compiler)) {
    throw 'Compilador do .NET Framework 4 não encontrado.'
}

$editor = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../dist')).Path
$output = [IO.Path]::GetFullPath($OutputPath)
$null = New-Item -ItemType Directory -Force -Path ([IO.Path]::GetDirectoryName($output))
$resources = Get-ChildItem -LiteralPath $editor -File -Recurse | Sort-Object FullName | ForEach-Object {
    $relative = $_.FullName.Substring($editor.Length + 1).Replace('\', '/')
    "/resource:$($_.FullName),Editor/$relative"
}
$options = @('/nologo', '/target:winexe', '/optimize+', '/utf8output', '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', "/out:$output")
& $compiler @options @resources (Join-Path $PSScriptRoot 'Launcher.cs') (Join-Path $PSScriptRoot 'LocalWebServer.cs')
if ($LASTEXITCODE -ne 0) {
    throw "A compilação falhou com o código $LASTEXITCODE."
}
Get-Item -LiteralPath $output
