"use strict";

var mesh;
function consoleaction(args, rights, sessionid, parent) {
    mesh = parent;
    if (process.platform !== 'win32') return;
    var action = args.pluginaction;
    if (['status', 'enable', 'disable', 'maintenanceEnable', 'maintenanceDisable', 'restart'].indexOf(action) < 0) return;
    var requestId = args.requestId;
    var script = '';
    if (action === 'status') {
        script = "$ErrorActionPreference='Stop'; $ns='root\\standardcimv2\\embedded'; try { $f=Get-CimInstance -Namespace $ns -ClassName UWF_Filter -ErrorAction Stop } catch { [pscustomobject]@{available=$false;error='UWF is not installed or unavailable'} | ConvertTo-Json -Compress; exit 0 }; $o=Get-CimInstance -Namespace $ns -ClassName UWF_Overlay -ErrorAction SilentlyContinue; $s=Get-CimInstance -Namespace $ns -ClassName UWF_Servicing -ErrorAction SilentlyContinue; $sc=$s | Where-Object { $_.CurrentSession }; $sn=$s | Where-Object { -not $_.CurrentSession }; [pscustomobject]@{available=$true;enabled=[bool]$f.CurrentEnabled;enabledNext=[bool]$f.NextEnabled;servicing=[bool]$sc.ServicingEnabled;servicingNext=[bool]$sn.ServicingEnabled;overlayMB=if($o){[uint32]$o.OverlayConsumption}else{$null};availableMB=if($o){[uint32]$o.AvailableSpace}else{$null};warningMB=if($o){[uint32]$o.WarningOverlayThreshold}else{$null};criticalMB=if($o){[uint32]$o.CriticalOverlayThreshold}else{$null}} | ConvertTo-Json -Compress";
    } else if (action === 'enable') script = "& \"$env:windir\\System32\\uwfmgr.exe\" filter enable; if ($LASTEXITCODE -ne 0) { throw 'uwfmgr filter enable failed' }; 'OK'";
    else if (action === 'disable') script = "& \"$env:windir\\System32\\uwfmgr.exe\" filter disable; if ($LASTEXITCODE -ne 0) { throw 'uwfmgr filter disable failed' }; 'OK'";
    else if (action === 'maintenanceEnable') script = "& \"$env:windir\\System32\\uwfmgr.exe\" servicing enable; if ($LASTEXITCODE -ne 0) { throw 'uwfmgr servicing enable failed' }; 'OK'";
    else if (action === 'maintenanceDisable') script = "& \"$env:windir\\System32\\uwfmgr.exe\" servicing disable; if ($LASTEXITCODE -ne 0) { throw 'uwfmgr servicing disable failed' }; 'OK'";
    else if (action === 'restart') script = "shutdown.exe /r /t 0; 'RESTARTING'";

    var exe = process.env.windir + '\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
    var child = require('child_process').execFile(exe, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { cwd: process.env.TEMP }, function (err, stdout, stderr) {
        var data;
        var error = null;
        if (err) error = String(stderr || err.message || 'PowerShell command failed').trim();
        else if (action === 'status') {
            try { data = JSON.parse(String(stdout).trim()); }
            catch (e) { error = 'Не удалось разобрать ответ UWF.'; }
        } else data = { message: action === 'restart' ? 'Устройство перезагружается.' : 'Команда принята. Для применения потребуется перезагрузка.' };
        mesh.SendCommand({ action: 'plugin', plugin: 'uwfmanager', pluginaction: 'result', sessionid: args.sessionid || sessionid, requestId: requestId, operation: action, success: !error, error: error, data: data });
    });
    child.waitExit();
}
module.exports = { consoleaction: consoleaction };
