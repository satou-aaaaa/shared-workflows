# PC ランナーの「ディスク満杯・WSL が読み取り専用」の見張り（2026-12-16、incident 2026-12-16-pc-runner-disk-full）
# watchdog.ps1 はプロセスの有無しか見ないので、E: が満杯で WSL の ext4 が読み取り専用になっても「生きている」と見えた。
# ここで E: の空き（20GB 未満）と WSL への書き込みを確かめ、だめなら E:\actions-runner\DISK-ALERT.txt と watchdog.log に残し、
# gh があれば shared-workflows に Issue「PC ランナーが止まりそう」を1件だけ出す（Actions に頼らない道）。
# 使い方: powershell -File disk-guard.ps1 [-DryRun]    （watchdog.ps1 の最後から呼ぶ。起動・削除・上書きはしない）
param([switch]$DryRun, [int]$MinFreeGB = 20)
$Log = 'E:\actions-runner\watchdog.log'; $Flag = 'E:\actions-runner\DISK-ALERT.txt'; $Distro = 'Ubuntu-24.04'
$problems = @()
$free = [math]::Round((Get-PSDrive E).Free / 1GB, 1)
if ($free -lt $MinFreeGB) { $problems += "E: free ${free}GB (< ${MinFreeGB}GB)" }
& wsl.exe -d $Distro -e bash -c 'touch /tmp/.wd-write && rm -f /tmp/.wd-write' *> $null
if ($LASTEXITCODE -ne 0) { $problems += 'WSL cannot write (read-only or stopped)' }
if ($DryRun) { "E: free: ${free}GB; problems: $($problems.Count) $($problems -join '; ')"; exit 0 }
if ($problems.Count -eq 0) { Remove-Item $Flag -ErrorAction SilentlyContinue; exit 0 }
$msg = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' DISK-GUARD ' + ($problems -join '; ')
if (-not (Test-Path $Flag)) {
  Add-Content -Path $Log -Value $msg -Encoding UTF8
  Set-Content -Path $Flag -Value $msg -Encoding UTF8
  if (Get-Command gh -ErrorAction SilentlyContinue) {
    $open = & gh issue list -R satou-aaaaa/shared-workflows --state open --search 'PC ランナーが止まりそう in:title' --json number --jq 'length' 2>$null
    if ($open -eq '0') { & gh issue create -R satou-aaaaa/shared-workflows --title 'PC ランナーが止まりそう（ディスク）' --body "$msg`nE: に空きを作り、WSL を再起動して start-repo-runners.sh を回す。手順は incidents/2026-12-16-pc-runner-disk-full.md" 2>$null | Out-Null }
  }
}
