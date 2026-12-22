# Codex 额度采集：读本机 ~/.codex/auth.json，拉取 ChatGPT 的 Codex 用量，写成 codex-quota.json
# 用法：pwsh -File tools\codex-quota.ps1   （在 phone-dev 目录下执行）
# 说明：只读额度，不上传、不打印 token / 邮箱 / 账号 ID。

$ErrorActionPreference = 'Stop'

$authPath = Join-Path $env:USERPROFILE '.codex\auth.json'
$outPath  = Join-Path (Split-Path -Parent $PSScriptRoot) 'data\codex-quota.json'

if (-not (Test-Path $authPath)) {
  Write-Host "[X] 找不到 $authPath，先在终端跑一次 codex login" -ForegroundColor Red
  exit 1
}

$auth = Get-Content $authPath -Raw | ConvertFrom-Json
if (-not $auth.tokens -or -not $auth.tokens.access_token) {
  Write-Host "[X] auth.json 里没有 ChatGPT 登录态（可能是 API key 模式），这个脚本只支持登录态" -ForegroundColor Red
  exit 1
}

$token = $auth.tokens.access_token
$accountId = $auth.tokens.account_id

# access_token 过期就提示重新登录
try {
  $seg = $token.Split('.')[1].Replace('-', '+').Replace('_', '/')
  switch ($seg.Length % 4) { 2 { $seg += '==' } 3 { $seg += '=' } }
  $payload = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($seg)) | ConvertFrom-Json
  if ($payload.exp -and ([DateTimeOffset]::FromUnixTimeSeconds([int64]$payload.exp) -lt [DateTimeOffset]::UtcNow)) {
    Write-Host "[X] 登录态已过期，先在终端跑一次 codex login" -ForegroundColor Red
    exit 1
  }
} catch { }

$headers = @{
  'Authorization'     = "Bearer $token"
  'ChatGPT-Account-Id' = $accountId
  'User-Agent'        = 'Mozilla/5.0'
  'Accept'            = 'application/json'
}

try {
  $resp = Invoke-RestMethod -Uri 'https://chatgpt.com/backend-api/codex/usage' -Headers $headers -TimeoutSec 30
} catch {
  Write-Host ("[X] 拉取失败：" + $_.Exception.Message) -ForegroundColor Red
  exit 1
}

function Convert-Window($w) {
  if (-not $w) { return $null }
  $used = [double]$w.used_percent
  $resetAt = $null
  if ($w.reset_at) { $resetAt = [DateTimeOffset]::FromUnixTimeSeconds([int64]$w.reset_at).ToLocalTime().ToString('yyyy-MM-ddTHH:mm:sszzz') }
  [pscustomobject]@{
    usedPercent = [Math]::Round($used, 1)
    remainPercent = [Math]::Round([Math]::Max(0, 100 - $used), 1)
    windowSeconds = $w.limit_window_seconds
    windowLabel = switch ([int]$w.limit_window_seconds) {
      18000 { '5 小时额度' }
      604800 { '7 天额度' }
      2592000 { '30 天额度' }
      default { [string]$w.limit_window_seconds + ' 秒窗口' }
    }
    resetAt = $resetAt
    resetAfterSeconds = $w.reset_after_seconds
  }
}

$rl = $resp.rate_limit
$out = [pscustomobject]@{
  checkedAt = (Get-Date).ToString('yyyy-MM-ddTHH:mm:sszzz')
  source = 'codex-usage'
  planType = $resp.plan_type
  allowed = $rl.allowed
  limitReached = $rl.limit_reached
  primary = Convert-Window $rl.primary_window
  secondary = Convert-Window $rl.secondary_window
  credits = if ($resp.credits) { [pscustomobject]@{ hasCredits = $resp.credits.has_credits; unlimited = $resp.credits.unlimited } } else { $null }
}

$json = $out | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText($outPath, $json, (New-Object System.Text.UTF8Encoding($false)))

Write-Host ("[OK] 已写入 " + $outPath) -ForegroundColor Green
if ($out.planType) { Write-Host ("套餐：" + $out.planType) }
foreach ($k in @('primary', 'secondary')) {
  $w = $out.$k
  if ($w) { Write-Host ("{0}：剩余 {1}%  （重置 {2}）" -f $w.windowLabel, $w.remainPercent, $w.resetAt) }
}
