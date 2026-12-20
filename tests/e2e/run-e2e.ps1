# Сквозные проверки браузера одной командой:
#   powershell -ExecutionPolicy Bypass -File tests\e2e\run-e2e.ps1 [-Release]
# Собирает браузер, запускает отдельную тестовую копию (своя папка данных, окно за
# пределами экрана, чтобы не мешать), прогоняет e2e.mjs и всё за собой убирает.
param([switch]$Release, [int]$Port = 0)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Resolve-Path "$here\..\.."
$env:Path = "$env:USERPROFILE\.cargo\bin;$env:Path"

Push-Location $root
$profileName = if ($Release) { 'release' } else { 'debug' }
cargo build $(if ($Release) { '--release' }) --quiet
if ($LASTEXITCODE) { Pop-Location; throw 'сборка не удалась' }
Pop-Location
$exe = "$root\target\$profileName\rust-browser.exe"

$data = Join-Path $env:TEMP ("rust-browser-e2e-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory $data | Out-Null
'{"restore_session":false}' | Set-Content "$data\settings.json" -Encoding Ascii
$env:RUST_BROWSER_DATA = $data
if ($Port -eq 0) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
    $listener.Start()
    $Port = $listener.LocalEndpoint.Port
    $listener.Stop()
}
$artifactDir = Join-Path $root 'target\e2e-artifacts'
Remove-Item $artifactDir -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $artifactDir | Out-Null
$env:E2E_ARTIFACTS = $artifactDir
# сервер синхронизации — только на этом компьютере (без запроса брандмауэра)
$env:RB_LAN_BIND = '127.0.0.1'
$env:RUST_BROWSER_E2E_PORT = "$Port"
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--disable-features=CalculateNativeWinOcclusion'

if (-not ('E2EWin' -as [type])) {
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class E2EWin {
  public delegate bool Cb(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(Cb cb, IntPtr l);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  public static IntPtr Find(uint pid) { IntPtr found = IntPtr.Zero; EnumWindows((h, l) => { uint p; GetWindowThreadProcessId(h, out p); var c = new StringBuilder(64); GetClassName(h, c, 64); if (p == pid && c.ToString() == "Window Class") { found = h; return false; } return true; }, IntPtr.Zero); return found; }
}
'@
}

$code = 1
$browser = $null
try {
    $browser = Start-Process $exe -PassThru -WindowStyle Minimized
    # окно — за пределы экрана и без активации: проверки не мешают работать
    $hwnd = [IntPtr]::Zero
    for ($i = 0; $i -lt 50 -and $hwnd -eq [IntPtr]::Zero; $i++) { Start-Sleep -Milliseconds 100; $hwnd = [E2EWin]::Find([uint32]$browser.Id) }
    [void][E2EWin]::ShowWindow($hwnd, 4)
    [void][E2EWin]::SetWindowPos($hwnd, [IntPtr]1, -6000, 100, 1400, 900, 0x0010)

    $fixture = ([Uri](Resolve-Path "$here\fixture\index.html").Path).AbsoluteUri
    node "$here\e2e.mjs" $Port $fixture $exe
    $code = $LASTEXITCODE
}
finally {
    # Убиваем только тот экземпляр, который запустил этот раннер, и его дерево.
    # Не останавливаем пользовательский браузер, запущенный тем же exe.
    if ($browser -and -not $browser.HasExited) {
        try { $browser.Kill($true); $browser.WaitForExit(5000) } catch { }
        # Kill(entireProcessTree) недоступен в Windows PowerShell 5; PID точно принадлежит нам.
        Stop-Process -Id $browser.Id -Force -ErrorAction SilentlyContinue
    }
    # WebView2 иногда переживает завершение родителя. Каждый процесс изолирован
    # случайной папкой профиля, поэтому чистим только процессы с этим точным токеном.
    Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like "*$data*" } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue
    Remove-Item Env:\RUST_BROWSER_DATA -ErrorAction SilentlyContinue
    Remove-Item Env:\WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue
    Remove-Item Env:\RUST_BROWSER_E2E_PORT -ErrorAction SilentlyContinue
    Remove-Item Env:\RB_LAN_BIND -ErrorAction SilentlyContinue
    Remove-Item Env:\E2E_ARTIFACTS -ErrorAction SilentlyContinue
}
exit $code
