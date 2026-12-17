# Instala o avisador do Fluxo para iniciar junto com o Windows (só para o seu usuário, sem admin).
$pasta = Split-Path -Parent $MyInvocation.MyCommand.Path
$icone = (Resolve-Path (Join-Path $pasta '..\public\icons\icon-192.png')).Path

# 1) Nome e ícone "Fluxo" nas notificações do Windows
$k = 'HKCU:\Software\Classes\AppUserModelId\Fluxo.Avisador'
New-Item -Path $k -Force | Out-Null
Set-ItemProperty -Path $k -Name DisplayName -Value 'Fluxo'
Set-ItemProperty -Path $k -Name IconUri -Value $icone
Set-ItemProperty -Path $k -Name IconBackgroundColor -Value 'FF7C3AED'

# 2) Tarefa agendada: inicia ao entrar no Windows e reinicia se cair
$acao = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('"' + (Join-Path $pasta 'iniciar.vbs') + '"')
$gatilho = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$conf = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName 'Fluxo Avisador' -Action $acao -Trigger $gatilho -Settings $conf -Description 'Mostra os alertas do Fluxo como notificações do Windows' -Force | Out-Null

# 3) Inicia agora
Start-ScheduledTask -TaskName 'Fluxo Avisador'
Start-Sleep -Seconds 4
$rodando = Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*avisador.ps1*' }
if ($rodando) { Write-Host 'Avisador do Fluxo instalado e rodando.' -ForegroundColor Green } else { Write-Host 'Instalado, mas não está rodando. Veja avisador.log.' -ForegroundColor Yellow }
