param(
    [Parameter(Mandatory = $true)][string]$Package,
    [Parameter(Mandatory = $true)][string]$Uninstaller
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$programs = Join-Path $env:LOCALAPPDATA 'Programs'
$installRoot = Join-Path $programs 'Raiz-Inicial'
$legacy = Get-ChildItem -LiteralPath $programs -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -like 'Raiz - Come*do Zero' -and (Test-Path (Join-Path $_.FullName 'Raiz.exe')) } | Select-Object -First 1
if ($legacy) { $installRoot = $legacy.FullName }
$startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Raiz-Inicial'
$desktopDirectory = [Environment]::GetFolderPath('Desktop')
$desktopShortcut = Join-Path $desktopDirectory 'Raiz - Inicial.lnk'
$documents = [Environment]::GetFolderPath('MyDocuments')
$dataDirectory = Join-Path $documents 'Raiz-Backup-Inicial'
$configDirectory = Join-Path $env:LOCALAPPDATA 'RaizLocal\ComecarDoZero'
$configPath = Join-Path $configDirectory 'storage-directory.txt'
New-Item -ItemType Directory -Force -Path $dataDirectory | Out-Null
New-Item -ItemType Directory -Force -Path $configDirectory | Out-Null
if (-not (Test-Path $configPath)) { [IO.File]::WriteAllText($configPath, $dataDirectory, [Text.UTF8Encoding]::new($false)) }
try {
    if (Test-Path $installRoot) {
        $answer = [Windows.Forms.MessageBox]::Show('O Raiz ja esta instalado. Deseja atualizar a instalacao existente?', 'Instalar Raiz Inicial', 'YesNo', 'Question')
        if ($answer -ne [Windows.Forms.DialogResult]::Yes) { exit 0 }
    }
    New-Item -ItemType Directory -Force -Path $installRoot | Out-Null
    Expand-Archive -LiteralPath $Package -DestinationPath $installRoot -Force
    Copy-Item -LiteralPath $Uninstaller -Destination (Join-Path $installRoot 'Desinstalar-Raiz-Inicial.ps1') -Force
    New-Item -ItemType Directory -Force -Path $startMenu | Out-Null
    $shell = New-Object -ComObject WScript.Shell
    $app = Join-Path $installRoot 'Raiz.exe'
    foreach ($oldLink in (Get-ChildItem -LiteralPath $desktopDirectory -Filter 'Raiz - Come*do Zero.lnk' -ErrorAction SilentlyContinue)) {
        $oldShortcut = $shell.CreateShortcut($oldLink.FullName)
        if ([IO.Path]::GetFullPath($oldShortcut.TargetPath) -eq [IO.Path]::GetFullPath($app)) { Remove-Item -LiteralPath $oldLink.FullName -Force }
    }
    $shortcut = $shell.CreateShortcut((Join-Path $startMenu 'Raiz - Inicial.lnk'))
    $shortcut.TargetPath = $app
    $shortcut.WorkingDirectory = $installRoot
    $shortcut.IconLocation = (Join-Path $installRoot 'raiz-icon.ico') + ',0'
    $shortcut.Description = 'Raiz - comecar do zero'
    $shortcut.Save()
    $uninstallShortcut = $shell.CreateShortcut((Join-Path $startMenu 'Desinstalar Raiz-Inicial.lnk'))
    $uninstallShortcut.TargetPath = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
    $uninstallShortcut.Arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $installRoot 'Desinstalar-Raiz-Inicial.ps1') + '"'
    $uninstallShortcut.WorkingDirectory = $installRoot
    $uninstallShortcut.Description = 'Desinstalar Raiz Inicial e manter os dados'
    $uninstallShortcut.Save()
    $desktop = $shell.CreateShortcut($desktopShortcut)
    $desktop.TargetPath = $app
    $desktop.WorkingDirectory = $installRoot
    $desktop.IconLocation = (Join-Path $installRoot 'raiz-icon.ico') + ',0'
    $desktop.Description = 'Raiz - comecar do zero'
    $desktop.Save()
    $uninstallKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\RaizLocalClean'
    New-Item -Path $uninstallKey -Force | Out-Null
    Set-ItemProperty -Path $uninstallKey -Name DisplayName -Value 'Raiz - inicial'
    Set-ItemProperty -Path $uninstallKey -Name DisplayVersion -Value '1.0.0'
    Set-ItemProperty -Path $uninstallKey -Name InstallLocation -Value $installRoot
    Set-ItemProperty -Path $uninstallKey -Name UninstallString -Value ('"' + (Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe') + '" -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $installRoot 'Desinstalar-Raiz-Inicial.ps1') + '"')
    [Windows.Forms.MessageBox]::Show('Raiz instalado. O atalho Raiz - Inicial foi criado na Area de Trabalho. Os dados e copias ficam em Documentos\Raiz-Backup-Inicial.', 'Instalacao concluida', 'OK', 'Information') | Out-Null
    Start-Process -FilePath $app -WorkingDirectory $installRoot
}
catch {
    [Windows.Forms.MessageBox]::Show('Nao foi possivel instalar o Raiz: ' + $_.Exception.Message, 'Instalador Raiz', 'OK', 'Error') | Out-Null
    exit 1
}
