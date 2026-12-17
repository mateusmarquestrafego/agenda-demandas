# Remove o avisador do Fluxo
Unregister-ScheduledTask -TaskName 'Fluxo Avisador' -Confirm:$false -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*avisador.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Remove-Item 'HKCU:\Software\Classes\AppUserModelId\Fluxo.Avisador' -Recurse -ErrorAction SilentlyContinue
Write-Host 'Avisador do Fluxo removido.'
