param(
  [string]$Version = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$pkg = Get-Content -Raw -Encoding UTF8 "package.json" | ConvertFrom-Json
if (-not $Version) { $Version = [string]$pkg.version }
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null
$stage = Join-Path $dist ".installer-stage-$Version"
$zip = Join-Path $dist "dsh-mall-$Version-installer.zip"
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
if (Test-Path $zip) { Remove-Item -Force $zip }
$app = Join-Path $stage "dsh-mall"
New-Item -ItemType Directory -Force $app | Out-Null

$items = @(
  "bin", "data", "docs", "lib", "public", "scripts",
  "server.mjs", "start.cmd", "start.ps1", "package.json",
  "README.md", "README.en.md", "LICENSE"
)
foreach ($item in $items) {
  $src = Join-Path $root $item
  if (-not (Test-Path $src)) { throw "Missing file for installer: $src" }
  Copy-Item -Path $src -Destination $app -Recurse -Force
}
$builtDist = Join-Path $app "dist"
New-Item -ItemType Directory -Force $builtDist | Out-Null
foreach ($name in @("index.json", "build-report.json")) {
  $src = Join-Path $dist $name
  if (-not (Test-Path $src)) { throw "Run scripts/build-index.mjs first: missing $src" }
  Copy-Item -Path $src -Destination $builtDist -Force
}

$readme = @"
  DSH插件市场 v$Version 便携包
================================

环境要求：Node.js 22 或更高版本；如果本机已安装 DSH，启动脚本会自动寻找 DSH 自带的 Node。

启动：
1. 解压本压缩包到任意目录（建议路径不要包含空格）。
2. 双击 start.cmd。脚本会自动启动服务并打开浏览器。
3. 如果浏览器没有自动打开，请访问：
   http://127.0.0.1:8787

可选：换端口：
   start.cmd -Port 9000

停止：
  关闭任务栏中最小化的 DSH插件市场 控制台窗口。

说明：
- 本包已经包含目录快照与官方格式索引，无需联网构建。
- 浏览、搜索、预检都在本机完成，不调用模型、不花 Token。
- 网页安装接口默认关闭；能力扫描和红线提示只是参考，不是安全认证。
- 这是社区开源项目，不是 DeepSeek 官方产品。
- 源码与更新：https://github.com/retbca-cyber/dsh-mall
"@
Set-Content -Path (Join-Path $app "使用说明.txt") -Value $readme -Encoding UTF8

Compress-Archive -Path (Join-Path $app "*") -DestinationPath $zip -CompressionLevel Optimal -Force
Remove-Item -Recurse -Force $stage
$tgz = Join-Path $dist "dsh-mall-$Version.tgz"
$result = [ordered]@{
  version = $Version
  installer = $zip
  installerBytes = (Get-Item $zip).Length
  installerSha256 = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
  npmPackage = if (Test-Path $tgz) { $tgz } else { $null }
  npmPackageBytes = if (Test-Path $tgz) { (Get-Item $tgz).Length } else { $null }
  npmPackageSha256 = if (Test-Path $tgz) { (Get-FileHash $tgz -Algorithm SHA256).Hash.ToLowerInvariant() } else { $null }
}
$result | ConvertTo-Json -Depth 4
