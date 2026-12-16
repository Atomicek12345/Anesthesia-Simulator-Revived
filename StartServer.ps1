param(
    [string]$RootDir = $PSScriptRoot
)

if ([string]::IsNullOrWhiteSpace($RootDir)) {
    $RootDir = [System.IO.Path]::GetDirectoryName($MyInvocation.MyCommand.Path)
}

$Host.UI.RawUI.WindowTitle = "Anesthesia Simulator Revived - Server"
$rootFull = [System.IO.Path]::GetFullPath($RootDir)
$rootPrefix = $rootFull.TrimEnd('\') + '\'

# ---------- Listener: try deterministic ports first (keeps browser localStorage stable), else random ----------
$listener = $null
$port = 0
foreach ($try in @(8642, 8643, 8644, 18642, 0)) {
    $port = $try
    if ($port -eq 0) {
        $tcp = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
        $tcp.Start(); $port = $tcp.LocalEndpoint.Port; $tcp.Stop()
    }
    try {
        $l = New-Object System.Net.HttpListener
        $l.Prefixes.Add("http://127.0.0.1:$port/")
        $l.Start()
        $listener = $l
        break
    } catch { }
}
if (-not $listener) {
    Write-Host "Could not start the local server." -ForegroundColor Red
    Read-Host "Press Enter"
    exit 1
}
$prefix = "http://127.0.0.1:$port/"

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".mjs"  = "application/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".wasm" = "application/wasm"
    ".wav"  = "audio/wav"
    ".mp3"  = "audio/mpeg"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".png"  = "image/png"
    ".gif"  = "image/gif"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
}

$pages = @{ game = "index.html"; lookup = "lookup.html" }
$hasLookup = Test-Path -LiteralPath (Join-Path $rootFull "lookup.html")
$script:running = $true

# Per-window state
$st = @{}
foreach ($n in @("game", "lookup")) {
    $st[$n] = @{ Open = $false; Loaded = $false; Started = [datetime]::MinValue; Bye = $null; LastSeen = [datetime]::MinValue; Proc = $null }
}

# Appended script: notifies server immediately on open/close and auto-closes browser window if server shuts down
$injectTemplate = "<script>(function(){var p='@@',byeSent=false;function s(u){try{navigator.sendBeacon('/__'+u+'?p='+p)}catch(e){}}function sendBye(){if(byeSent)return;byeSent=true;s('bye');}s('hello');window.addEventListener('beforeunload',sendBye);window.addEventListener('pagehide',sendBye);setInterval(function(){fetch('/__status?p='+p,{cache:'no-store'}).then(function(r){if(!r.ok)window.close();return r.text();}).then(function(t){if(t==='close')window.close();}).catch(function(){window.close();});},400);})();</script>"

# ---------- Browser helpers (uses install-local profile dir instead of %TEMP% to avoid AV heuristics) ----------
function Find-Browser {
    $c = @(
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
        "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
        "$env:LocalAppData\Google\Chrome\Application\chrome.exe",
        "$env:ProgramFiles\BraveSoftware\Brave-Browser\Application\brave.exe",
        "$env:LocalAppData\BraveSoftware\Brave-Browser\Application\brave.exe"
    )
    foreach ($p in $c) { if (Test-Path -LiteralPath $p) { return $p } }
    return $null
}

function Open-Page([string]$name) {
    $s = $st[$name]
    $url = $prefix + $pages[$name]
    $s.Open = $true
    $s.Loaded = $false
    $s.Started = Get-Date
    $s.LastSeen = Get-Date
    $s.Bye = $null
    $exe = Find-Browser
    if ($exe) {
        $prof = Join-Path (Join-Path $rootFull "profiles") $name
        if (-not (Test-Path -LiteralPath $prof)) {
            New-Item -ItemType Directory -Path $prof -Force | Out-Null
        }
        $s.Proc = Start-Process -FilePath $exe -ArgumentList @(
            "--user-data-dir=`"$prof`"",
            "--app=$url",
            "--no-first-run",
            "--no-default-browser-check"
        ) -PassThru
    } else {
        Start-Process $url
        $s.Proc = $null
    }
}

function On-Closed([string]$name) {
    $st[$name].Open = $false
    $st[$name].Loaded = $false
    $st[$name].Bye = $null
    if ($name -eq "game") {
        Write-Host "`nGame window closed - shutting down..." -ForegroundColor Yellow
        $script:running = $false
    } else {
        Write-Host "`nLookup closed. Press L to open it again." -ForegroundColor Yellow
    }
}

# ---------- Request handling ----------
function Handle-Request($ctx) {
    $res = $ctx.Response
    try {
        $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
        if ([string]::IsNullOrWhiteSpace($rel)) { $rel = "index.html" }

        if ($rel -eq "__hello" -or $rel -eq "__bye" -or $rel -eq "__status") {
            $n = $ctx.Request.QueryString["p"]
            if ($n -and $st.ContainsKey($n)) {
                if ($rel -eq "__hello") {
                    $st[$n].Open = $true
                    $st[$n].Loaded = $true
                    $st[$n].Bye = $null
                    $st[$n].LastSeen = Get-Date
                } elseif ($rel -eq "__bye") {
                    $st[$n].Bye = Get-Date
                } elseif ($rel -eq "__status") {
                    $st[$n].Loaded = $true
                    $st[$n].LastSeen = Get-Date
                }
            }
            if ($rel -eq "__status") {
                $msg = if ($script:running) { "ok" } else { "close" }
                $buf = [System.Text.Encoding]::ASCII.GetBytes($msg)
                $res.ContentType = "text/plain; charset=utf-8"
                $res.ContentLength64 = $buf.Length
                $res.OutputStream.Write($buf, 0, $buf.Length)
                $res.StatusCode = 200
            } else {
                $res.StatusCode = 204
            }
            return
        }

        $relNorm = ($rel -replace '/', '\').TrimStart('\')
        if ($relNorm.StartsWith("profiles\", [System.StringComparison]::OrdinalIgnoreCase) -or
            $relNorm.Equals("profiles", [System.StringComparison]::OrdinalIgnoreCase) -or
            $relNorm.StartsWith(".")) {
            $res.StatusCode = 404
            return
        }

        $candidate = [System.IO.Path]::GetFullPath((Join-Path $rootFull $relNorm))
        if ($candidate.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $candidate -PathType Leaf)) {
            $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()
            $res.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
            $res.Headers.Add("Cache-Control", "no-cache")
            $bytes = [System.IO.File]::ReadAllBytes($candidate)

            $pageName = $null
            switch ($rel.ToLowerInvariant()) {
                "index.html"  { $pageName = "game" }
                "lookup.html" { $pageName = "lookup" }
            }
            if ($pageName) {
                $inj = [System.Text.Encoding]::ASCII.GetBytes($injectTemplate.Replace("@@", $pageName))
                $bytes = [byte[]]($bytes + $inj)
            }

            $res.ContentLength64 = $bytes.Length
            $res.OutputStream.Write($bytes, 0, $bytes.Length)
            $res.StatusCode = 200
        } else {
            $res.StatusCode = 404
        }
    } catch {
        try { $res.StatusCode = 500 } catch { }
    } finally {
        try { $res.OutputStream.Close() } catch { }
    }
}

# ---------- UI ----------
Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  Anesthesia Simulator Revived Local Server" -ForegroundColor Cyan
Write-Host "  Running at: $prefix" -ForegroundColor Green
Write-Host "--------------------------------------------------" -ForegroundColor Cyan
if ($hasLookup) { Write-Host "  [L] Reopen Lookup" }
Write-Host "  [Q] Quit (closes everything)"
Write-Host "  Closing the game window also closes this window." -ForegroundColor Yellow
Write-Host "==================================================" -ForegroundColor Cyan

Open-Page "game"
if ($hasLookup) { Open-Page "lookup" }

$ctxTask = $listener.GetContextAsync()

try {
    while ($script:running) {
        if ($ctxTask.Wait(100)) {
            $ctx = $ctxTask.Result
            $ctxTask = $listener.GetContextAsync()
            Handle-Request $ctx
        }

        try {
            while ([Console]::KeyAvailable) {
                $k = [Console]::ReadKey($true)
                switch ($k.Key) {
                    "L" {
                        if (-not $hasLookup) { Write-Host "Lookup is not installed." -ForegroundColor Yellow }
                        elseif ($st["lookup"].Open) { Write-Host "Lookup is already open." -ForegroundColor Yellow }
                        else { Write-Host "Opening Lookup..." -ForegroundColor Green; Open-Page "lookup" }
                    }
                    "Q" { $script:running = $false }
                }
            }
        } catch { }

        $now = Get-Date
        foreach ($n in @("game", "lookup")) {
            $s = $st[$n]
            if (-not $s.Open) { continue }
            $closed = $false
            # Page reported beforeunload/pagehide and did not reload within 0.6s
            if ($s.Bye -and (($now - $s.Bye).TotalSeconds -gt 0.6)) {
                $closed = $true
            }
            # Backup: page had loaded, and 400ms heartbeat went silent for > 1.3s
            elseif ($s.Loaded -and (($now - $s.LastSeen).TotalSeconds -gt 1.3)) {
                $closed = $true
            }
            # Fallback if browser closed before initial load finished
            elseif ((-not $s.Loaded) -and $s.Proc -and $s.Proc.HasExited -and (($now - $s.Started).TotalSeconds -gt 5)) {
                $closed = $true
            }
            if ($closed) { On-Closed $n }
            if (-not $script:running) { break }
        }
    }
} finally {
    $script:running = $false
    # Give /__status poll a moment to tell open browser windows to close cleanly
    $drainUntil = (Get-Date).AddMilliseconds(550)
    while ((Get-Date) -lt $drainUntil) {
        try {
            if ($ctxTask -and $ctxTask.Wait(50)) {
                $ctx = $ctxTask.Result
                $ctxTask = $listener.GetContextAsync()
                Handle-Request $ctx
            }
        } catch { break }
    }
    try { $listener.Stop(); $listener.Close() } catch { }
}
