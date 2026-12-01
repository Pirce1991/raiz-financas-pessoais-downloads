$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$installRoot = $PSScriptRoot
$startMenu = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Raiz-Inicial'
$desktopShortcut = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Raiz - Inicial.lnk'
$appDataFiles = @()
if (Test-Path $installRoot) {
    $appDataFiles = @(Get-ChildItem -LiteralPath $installRoot -File -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.Name -in @('raiz-dados.json','raiz-dados.anterior.json','snapshot.json') })
}
$preserve = $appDataFiles.Count -gt 0
$message = if ($preserve) { 'Foram encontrados arquivos financeiros da sua cópia. Eles serão preservados em Documentos\Raiz-Backup antes da desinstalação.' } else { 'Deseja remover o Raiz deste computador? Os dados salvos numa pasta escolhida fora da instalação permanecem lá.' }
$answer = [Windows.Forms.MessageBox]::Show($message + "`n`nContinuar?", 'Desinstalar Raiz', 'YesNo', 'Warning')
if ($answer -ne [Windows.Forms.DialogResult]::Yes) { exit 0 }
if ($preserve) {
    $backupRoot = Join-Path ([Environment]::GetFolderPath('MyDocuments')) ('Raiz-Backup-Limpo-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
    New-Item -ItemType Directory -Force -Path $backupRoot | Out-Null
    foreach ($file in $appDataFiles) {
        $suffix = $file.FullName.Substring($installRoot.Length).TrimStart('\')
        $destination = Join-Path $backupRoot $suffix
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
        Copy-Item -LiteralPath $file.FullName -Destination $destination -Force
    }
}
Remove-Item -LiteralPath $desktopShortcut -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath $startMenu -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\RaizLocalClean' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath $installRoot -Recurse -Force -ErrorAction SilentlyContinue
if ($preserve) {
    [Windows.Forms.MessageBox]::Show('Raiz removido. Os dados foram copiados para ' + $backupRoot, 'Desinstalação concluída', 'OK', 'Information') | Out-Null
} else {
    [Windows.Forms.MessageBox]::Show('Raiz removido. A pasta de dados escolhida por você foi mantida.', 'Desinstalação concluída', 'OK', 'Information') | Out-Null
}

