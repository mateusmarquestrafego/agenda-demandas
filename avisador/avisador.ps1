# =====================================================================
#  Fluxo - Avisador do Windows
#  Roda escondido, consulta o servidor a cada 20 s e mostra os alertas
#  como notificacoes nativas do Windows (funciona com o navegador fechado).
# =====================================================================
$ErrorActionPreference = 'Stop'
$pasta  = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfg    = Get-Content (Join-Path $pasta 'config.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$estado = Join-Path $pasta 'estado.json'
$log    = Join-Path $pasta 'avisador.log'
$icone  = (Resolve-Path (Join-Path $pasta '..\public\icons\icon-192.png')).Path
$AUMID  = 'Fluxo.Avisador'

# Uma instancia so
$mutex = New-Object System.Threading.Mutex($false, 'Global\FluxoAvisador')
if (-not $mutex.WaitOne(0)) { exit }

function Registrar([string]$msg) {
  try {
    if ((Test-Path $log) -and (Get-Item $log).Length -gt 200KB) { Move-Item $log "$log.old" -Force }
    Add-Content -Path $log -Value ("{0:yyyy-MM-dd HH:mm:ss}  {1}" -f (Get-Date), $msg) -Encoding UTF8
  } catch {}
}

[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom.XmlDocument, ContentType = WindowsRuntime] | Out-Null

# Usa o nome "Fluxo" se o instalador registrou; senao aparece como PowerShell
$appId = if (Test-Path "HKCU:\Software\Classes\AppUserModelId\$AUMID") { $AUMID } else { '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe' }
$notificador = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($appId)

function X([string]$s) { [System.Security.SecurityElement]::Escape($s) }

function Mostrar($a) {
  $site = $cfg.site
  $abrir = if ($a.demanda_id) { "$site#d=$($a.demanda_id)" } else { $site }
  $acoes = ''
  if ($a.lembrete_id) {
    $base = "$site#l=$($a.lembrete_id)&d=$($a.demanda_id)"
    $acoes = '<actions>' +
      '<action content="Concluir" activationType="protocol" arguments="' + (X "$base&acao=concluir") + '"/>' +
      '<action content="Adiar 10 min" activationType="protocol" arguments="' + (X "$base&acao=adiar") + '"/>' +
      '</actions>'
  }
  $cenario = if ($a.insistente -and $a.lembrete_id) { ' scenario="reminder"' } else { '' }
  $som = if ($a.insistente) { '<audio src="ms-winsoundevent:Notification.Looping.Alarm2" loop="true"/>' } else { '<audio src="ms-winsoundevent:Notification.Reminder"/>' }
  $linhas = ($a.corpo -split "`n" | Where-Object { $_ } | ForEach-Object { '<text>' + (X $_) + '</text>' }) -join ''
  $xml = '<toast launch="' + (X $abrir) + '" activationType="protocol"' + $cenario + '>' +
    '<visual><binding template="ToastGeneric">' +
    '<text>' + (X $a.titulo) + '</text>' + $linhas +
    '<image placement="appLogoOverride" hint-crop="circle" src="' + (X ("file:///" + ($icone -replace '\\', '/'))) + '"/>' +
    '</binding></visual>' + $acoes + $som + '</toast>'
  $doc = New-Object Windows.Data.Xml.Dom.XmlDocument
  $doc.LoadXml($xml)
  $t = [Windows.UI.Notifications.ToastNotification]::new($doc)
  if ($a.lembrete_id) { $t.Tag = ([string]$a.lembrete_id).Substring(0, 16); $t.Group = 'fluxo' }
  $notificador.Show($t)
}

function Buscar([long]$apos) {
  $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 25 -Uri ("{0}?apos={1}" -f $cfg.url, $apos) -Headers @{ 'x-pc-token' = $cfg.token }
  # decodifica como UTF-8 (o PowerShell 5 erra acentos e emojis sozinho)
  $ms = New-Object System.IO.MemoryStream
  $r.RawContentStream.CopyTo($ms)
  [System.Text.Encoding]::UTF8.GetString($ms.ToArray()) | ConvertFrom-Json
}

$ultimo = 0
if (Test-Path $estado) { try { $ultimo = [long](Get-Content $estado -Raw | ConvertFrom-Json).ultimo } catch {} }
Registrar "Avisador iniciado (ultimo=$ultimo, appId=$appId)"
$falhas = 0

while ($true) {
  try {
    $res = Buscar $ultimo
    foreach ($a in $res.avisos) {
      try { Mostrar $a; Registrar "Mostrado: $($a.titulo)" } catch { Registrar "Erro ao mostrar: $($_.Exception.Message)" }
    }
    if ([long]$res.ultimo -ne $ultimo) {
      $ultimo = [long]$res.ultimo
      Set-Content -Path $estado -Value (@{ ultimo = $ultimo } | ConvertTo-Json) -Encoding UTF8
    }
    if ($falhas -gt 0) { Registrar 'Conexao restabelecida' }
    $falhas = 0
  } catch {
    $falhas++
    if ($falhas -le 3 -or $falhas % 30 -eq 0) { Registrar "Sem conexao ($falhas): $($_.Exception.Message)" }
  }
  Start-Sleep -Seconds 20
}
