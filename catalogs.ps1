$ErrorActionPreference='Stop'
$dir = Join-Path $PSScriptRoot 'gui/locales'
$null = New-Item -ItemType Directory -Force -Path $dir
$keys = @{
    used='usage.title'; remaining='model.details.left'; weekly='usage.go.weekly'
    monthly='usage.go.monthly'; rolling='usage.go.rolling'; five='usage.go.window.rolling'
    reset='model.details.resets'; countdown='usage.go.resetsIn'; minutes='usage.duration.minutes'
    hours='usage.duration.hours'; days='usage.duration.days'; error='usage.error'
    connect='common.connect'; loading='common.loading'; now='sidebar.inbox.time.now'
    update='settings.plugins.update'; alerts='settings.tab.notifications'
    show='settings.timeline.visibility.show'; retry='plugin.details.retry'
}
$ids = @('en') + @(Get-ChildItem "$env:LOCALAPPDATA/Programs/@opencode-aidesktop/i18n/*.txt" -Name | ForEach-Object { $_ -replace '\.txt$','' })
$base = 'https://raw.githubusercontent.com/anomalyco/opencode-rune/dev/crates/opencode-i18n/locales'
$ids | ForEach-Object -Parallel {
    $id=$_
    $map=$using:keys
    $catalog=[ordered]@{}
    $all=@{}
    foreach($source in 'official','fill'){
        $url="$using:base/$source/$id.json"
        $raw=(Invoke-WebRequest $url -MaximumRetryCount 2).Content
        if ($raw -is [byte[]]) { $raw=[Text.Encoding]::UTF8.GetString($raw) }
        $messages=$raw | ConvertFrom-Json -AsHashtable
        foreach($k in $map.Keys){ if($messages[$map[$k]]){$all[$k]=$messages[$map[$k]]} }
        if ($all.Count -eq $map.Count) { break }
    }
    foreach($k in ($map.Keys | Sort-Object)){if($all[$k]){$catalog[$k]=$all[$k]}else{Write-Warning "$id $k"}}
    $catalog['bars']="$($all.show)  ▰▰▱"
    $catalog['threshold']="$($all.alerts) · %"
    if ($id -eq 'es') {
        $catalog.bars='Barras de progreso'
        $catalog.threshold='Umbral de aviso'
        $catalog.reset='Mostrar tiempo de reinicio'
        $catalog.update='Actualizar'
        $catalog.rolling='Periodo actual'
        $catalog.remaining='Restante'
        $catalog.used='Consumo'
        $catalog.preferences='Ajustes de Usage Tools'
        $catalog.refreshEvery='Actualizar cuotas cada'
        $catalog.afterReply='Actualizar al terminar una respuesta'
        $catalog.lastUpdated='Última consulta'
        $catalog.detached='HEAD separado'
        $catalog.gitDirty='Cambios sin confirmar'
        $catalog.gitClean='Sin cambios pendientes'
        $catalog.gitUnknown='Estado del repositorio no disponible'
        $catalog.gitRepositories='{{count}} repos'
        $catalog.gitBack='Volver a los repositorios'
    }
    if ($id -eq 'en') {
        $catalog.bars='Progress bars'
        $catalog.threshold='Alert threshold'
        $catalog.update='Refresh'
        $catalog.remaining='Remaining'
        $catalog.preferences='Usage Tools settings'
        $catalog.reset='Reset countdown'
        $catalog.refreshEvery='Refresh quotas every'
        $catalog.afterReply='Refresh after a response'
        $catalog.lastUpdated='Last updated'
        $catalog.detached='Detached HEAD'
        $catalog.gitDirty='Uncommitted changes'
        $catalog.gitClean='No uncommitted changes'
        $catalog.gitUnknown='Working tree status unavailable'
        $catalog.gitRepositories='{{count}} repos'
        $catalog.gitBack='Back to repositories'
    }
    $file = Join-Path $using:dir "$id.json"
    if ($id -in 'en','es' -and (Test-Path $file)) {
        $existing = Get-Content -Raw $file | ConvertFrom-Json -AsHashtable
        foreach ($key in $existing.Keys) {
            if (!$catalog.Contains($key)) { $catalog[$key] = $existing[$key] }
        }
    }
    $catalog | ConvertTo-Json | Set-Content $file -Encoding utf8
} -ThrottleLimit 8
