# 大きな物を PC に入れる「前」の空き確認（2026-12-25、incident 2026-12-25-wsl-install-filled-e）
# disk-guard.ps1 は満杯に近づいたことを「あとから」知らせるだけで、入れる作業そのものは止めなかった。
# 12/24 から DISK-ALERT（E: 19.5GB）が出ていたのに、12/25 に WSL へ conda と VOICEVOX（約5GB）を入れ始め、E: が 0GB になって WSL が起動しなくなった。
# 使い方: powershell -File space-preflight.ps1 -NeedGB <入れる量の見込み> [-Drive E] [-MinFreeGB 20]
#   WSL（ext4.vhdx が E:\wsl にある）に入れるときは Drive E。1GB を超えるものを入れる・書き出す・ダウンロードする前に回す。
#   1行目が OK なら始めてよい。NG（終了コード 1）なら始めない（空きを作るかどうかは satou さんの判断。消すのは本人の OK が要る）。
#   -SelfTest で自分の判定を確かめる（ディスクに触らない）。
param([double]$NeedGB = 1, [string]$Drive = 'E', [int]$MinFreeGB = 20, [string]$AlertFlag = 'E:\actions-runner\DISK-ALERT.txt', [switch]$SelfTest)

function Test-Space([double]$free, [double]$need, [int]$min, [bool]$alert) {
  $after = [math]::Round($free - $need, 1)
  if ($alert) { return @($false, "見張りの旗（DISK-ALERT）が立っている。空き ${free}GB") }
  if ($after -lt $min) { return @($false, "入れたあとの空き ${after}GB が基準 ${min}GB を下回る（今 ${free}GB − 見込み ${need}GB）") }
  return @($true, "入れたあとの空き ${after}GB（基準 ${min}GB 以上）")
}

if ($SelfTest) {
  $cases = @(
    @(7.2, 5, 20, $false, $false),   # 12/25 の状態：始めてはいけない
    @(19.5, 5, 20, $false, $false),  # 12/24 の状態：基準ぎりぎり → 入れると下回る
    @(80, 5, 20, $true, $false),     # 空きがあっても旗が立っていれば止める
    @(80, 5, 20, $false, $true)      # 十分な空き
  )
  $bad = 0
  foreach ($c in $cases) {
    $r = Test-Space $c[0] $c[1] $c[2] $c[3]
    if ($r[0] -ne $c[4]) { $bad++; "NG self-test free=$($c[0]) need=$($c[1]) alert=$($c[3]) → $($r[0])（期待 $($c[4])）" }
  }
  if ($bad) { exit 1 }; "OK self-test $($cases.Count) 件"; exit 0
}

$free = [math]::Round((Get-PSDrive $Drive).Free / 1GB, 1)
$alert = ($Drive -eq 'E') -and (Test-Path $AlertFlag)
$r = Test-Space $free $NeedGB $MinFreeGB $alert
if ($r[0]) { "OK ${Drive}: $($r[1])"; exit 0 }
"NG ${Drive}: $($r[1])。始めない。空きを作るのは satou さんの判断（incidents/2026-12-25-wsl-install-filled-e.md）"
exit 1
