$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'launcher.cs'
$output = Join-Path $PSScriptRoot 'Raiz.exe'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $compiler)) { $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $compiler)) { throw 'C# compiler do Windows nao encontrado.' }
& $compiler '/nologo' '/target:winexe' ("/out:" + $output) '/reference:System.Windows.Forms.dll' '/reference:System.Drawing.dll' $source
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $output)) { throw 'Nao foi possivel compilar o inicializador Raiz.' }
Write-Output "Inicializador gerado: $output"
