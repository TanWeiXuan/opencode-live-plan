# Usage: .\install.ps1 [-Action install|update|uninstall]
param([ValidateSet('install','update','uninstall')][string]$Action = 'install')

& {
    $ErrorActionPreference = 'Stop'
    $version = '1.0.0'
    $file = "opencode-live-plan-v$version.zip"
    $base = "https://github.com/TanWeiXuan/opencode-live-plan/releases/download/v$version"
    $paths = & opencode debug paths
    $configs = @($paths | Where-Object { $_ -match '^config\s+' })
    if ($LASTEXITCODE -ne 0 -or $configs.Count -ne 1) { throw 'Cannot locate the OpenCode config directory.' }
    $config = ($configs[0] -replace '^config\s+', '').Trim()
    if (![IO.Path]::IsPathRooted($config) -or $config -eq [IO.Path]::GetPathRoot($config)) { throw 'Invalid config path.' }
    $plugins = Join-Path $config 'plugins'
    $target = Join-Path $plugins 'live-plan'
    $existing = Get-Item -LiteralPath $target -Force -ErrorAction SilentlyContinue
    if ($existing) {
        if ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Move the link at $target first." }
        foreach ($item in 'index.ts','plan.ts','tui.tsx') {
            if (![IO.File]::Exists((Join-Path $target $item))) { throw "Unrecognized installation at $target" }
        }
        if (!(Select-String -LiteralPath (Join-Path $target 'index.ts') -SimpleMatch 'id: "live-plan"' -Quiet)) {
            throw "Unrecognized installation at $target"
        }
    } elseif ($Action -eq 'uninstall') {
        Write-Output 'No folder installation found. For native installations use opencode plugin remove.'
        return
    }
    $stage = $null
    $backup = $null
    try {
        if ($Action -ne 'uninstall') {
            foreach ($name in 'opencode.json','opencode.jsonc','config.json') {
                $path = Join-Path $config $name
                if ([IO.File]::Exists($path) -and (Select-String -LiteralPath $path -Pattern 'opencode-live-plan|plugins[/\\]+live-plan' -Quiet)) {
                    throw "Check for an existing Live Plan plugin entry in $path. Use one installation method."
                }
            }
            [void][IO.Directory]::CreateDirectory($plugins)
            $stage = Join-Path $config ('.live-plan.' + [guid]::NewGuid())
            $ready = Join-Path $stage 'live-plan'
            [void][IO.Directory]::CreateDirectory($ready)
            foreach ($name in $file,'SHA256SUMS') {
                Invoke-WebRequest -UseBasicParsing -Uri "$base/$name" -OutFile (Join-Path $stage $name)
            }
            $archive = Join-Path $stage $file
            $sha = [Security.Cryptography.SHA256]::Create()
            try {
                $digest = $sha.ComputeHash([IO.File]::ReadAllBytes($archive))
                $hash = [BitConverter]::ToString($digest).Replace('-', '')
            } finally { $sha.Dispose() }
            $sums = Get-Content -LiteralPath (Join-Path $stage 'SHA256SUMS')
            if ($sums -notcontains "$hash  $file") { throw 'Invalid archive checksum.' }
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $zip = [IO.Compression.ZipFile]::OpenRead($archive)
            try {
                foreach ($item in 'index.ts','plan.ts','tui.tsx','LICENSE') {
                    $entry = $zip.GetEntry("live-plan/$item")
                    if (!$entry -or !$entry.Length) { throw "Missing $item" }
                    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $ready $item))
                }
            } finally { $zip.Dispose() }
        }
        if ($existing) {
            $backups = Join-Path $config 'backups'
            [void][IO.Directory]::CreateDirectory($backups)
            $backup = Join-Path $backups ('live-plan.' + [guid]::NewGuid())
            [IO.Directory]::Move($target, $backup)
            Write-Output "Previous installation saved at $backup"
        }
        if ($Action -eq 'uninstall') {
            Write-Output 'Live Plan removed. Reopen OpenCode.'
        } else {
            try { [IO.Directory]::Move($ready, $target) }
            catch {
                if ($backup -and ![IO.Directory]::Exists($target)) { [IO.Directory]::Move($backup, $target) }
                throw
            }
            Write-Output "Installed Live Plan v$version in $target. Reopen OpenCode."
        }
    } finally {
        if ($stage -and [IO.Directory]::Exists($stage)) { [IO.Directory]::Delete($stage, $true) }
    }
}
