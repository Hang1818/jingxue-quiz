# 静学刷题 · 公开版 Android APK 本地构建脚本（Windows PowerShell 5.1+）
# 依赖：JDK 11+、Android SDK Platform 35、Build-Tools 35.0.0。
# 用法示例：
#   $env:ANDROID_HOME = 'C:\Android\sdk'
#   $env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
#   $env:JX_KEYSTORE_PATH = 'C:\keys\my-release.jks'
#   $env:JX_KEY_ALIAS = 'release'
#   $env:JX_KEYSTORE_PASSWORD = '********'
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build_apk.ps1
# 密钥库、别名和密码只从环境变量或参数读取，本脚本不包含任何真实凭据。
param(
    [string]$ProjectRoot = (Split-Path $PSScriptRoot -Parent),
    [string]$SdkDir = '',
    [string]$JdkDir = '',
    [string]$BuildToolsVersion = '35.0.0',
    [string]$KeystorePath = '',
    [string]$KeyAlias = '',
    [string]$VersionCode = '6',
    [string]$VersionName = '1.5.0',
    [string]$OutputApk = ''
)
$ErrorActionPreference = 'Stop'

if (-not $SdkDir) {
    if ($env:ANDROID_HOME) { $SdkDir = $env:ANDROID_HOME }
    elseif ($env:ANDROID_SDK_ROOT) { $SdkDir = $env:ANDROID_SDK_ROOT }
}
if (-not $JdkDir) { $JdkDir = $env:JAVA_HOME }
if (-not $KeystorePath) { $KeystorePath = $env:JX_KEYSTORE_PATH }
if (-not $KeyAlias) { $KeyAlias = if ($env:JX_KEY_ALIAS) { $env:JX_KEY_ALIAS } else { 'release' } }

if (-not $SdkDir) { throw '请设置 ANDROID_HOME / ANDROID_SDK_ROOT，或传入 -SdkDir。' }
if (-not $JdkDir) { throw '请设置 JAVA_HOME，或传入 -JdkDir。' }
if (-not $KeystorePath -or -not (Test-Path -LiteralPath $KeystorePath)) { throw '请设置 JX_KEYSTORE_PATH / -KeystorePath，指向你自己的签名密钥库。' }
if (-not $env:JX_KEYSTORE_PASSWORD) { throw '请设置环境变量 JX_KEYSTORE_PASSWORD（密钥库密码）。' }
if (-not $env:JX_KEY_PASSWORD) { $env:JX_KEY_PASSWORD = $env:JX_KEYSTORE_PASSWORD }

$AndroidDir = Join-Path $ProjectRoot 'android'
$WebSource = Join-Path $ProjectRoot 'web-src'
$BuildRoot = Join-Path $ProjectRoot 'build'
$BuildDir = Join-Path $BuildRoot 'android'
$AssetsDir = Join-Path $BuildDir 'assets'
$DistDir = Join-Path $ProjectRoot 'dist'
$JdkBin = Join-Path $JdkDir 'bin'
$BuildTools = Join-Path $SdkDir "build-tools\$BuildToolsVersion"
$AndroidJar = Join-Path $SdkDir 'platforms\android-35\android.jar'
$env:JAVA_HOME = $JdkDir
$env:PATH = "$JdkBin;$BuildTools;$env:PATH"

foreach ($required in @(
    (Join-Path $JdkBin 'javac.exe'), (Join-Path $JdkBin 'jar.exe'),
    $AndroidJar, (Join-Path $BuildTools 'aapt2.exe'), (Join-Path $BuildTools 'd8.bat'),
    (Join-Path $BuildTools 'zipalign.exe'), (Join-Path $BuildTools 'apksigner.bat')
)) {
    if (-not (Test-Path -LiteralPath $required)) { throw "缺少构建工具：$required" }
}
if (-not (Test-Path -LiteralPath (Join-Path $WebSource 'index.html'))) { throw '未找到 web-src\index.html。' }
if (-not $OutputApk) { $OutputApk = Join-Path $DistDir "jingxue-v$VersionName.apk" }

function Invoke-Tool {
    param([Parameter(Mandatory = $true)][string]$Exe, [string[]]$Arguments, [Parameter(Mandatory = $true)][string]$Description, [string]$LogPath = '')
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $output = & $Exe @Arguments 2>&1
    $exitCode = $LASTEXITCODE
    $ErrorActionPreference = $previous
    if ($LogPath) { $output | Out-File -FilePath $LogPath -Encoding utf8 }
    if ($exitCode -ne 0) {
        $output | Select-Object -Last 30 | ForEach-Object { Write-Host "$_" }
        throw "$Description 失败（退出码 $exitCode）"
    }
}

Write-Host '[1/8] 准备干净的构建目录…'
if (Test-Path -LiteralPath $BuildRoot) {
    $resolved = (Resolve-Path -LiteralPath $BuildRoot).Path
    if (-not $resolved.StartsWith((Resolve-Path -LiteralPath $ProjectRoot).Path + [IO.Path]::DirectorySeparatorChar)) { throw '拒绝清理项目目录之外的构建目录。' }
    Remove-Item -LiteralPath $resolved -Recurse -Force
}
foreach ($sub in 'gen', 'classes', 'dex', 'res', 'assets') { New-Item -ItemType Directory -Path (Join-Path $BuildDir $sub) -Force | Out-Null }
New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
Copy-Item -Path (Join-Path $WebSource '*') -Destination $AssetsDir -Recurse -Force

Write-Host '[2/8] aapt2 compile 编译资源…'
$ResZip = Join-Path $BuildDir 'res.zip'
Invoke-Tool -Exe (Join-Path $BuildTools 'aapt2.exe') -Arguments @('compile', '--dir', (Join-Path $AndroidDir 'res'), '-o', $ResZip) -Description 'aapt2 compile'

Write-Host '[3/8] aapt2 link 生成资源包…'
$BaseApk = Join-Path $BuildDir 'base.apk'
Invoke-Tool -Exe (Join-Path $BuildTools 'aapt2.exe') -Arguments @(
    'link', '-o', $BaseApk, '-I', $AndroidJar, '--manifest', (Join-Path $AndroidDir 'AndroidManifest.xml'),
    '-R', $ResZip, '--java', (Join-Path $BuildDir 'gen'), '-A', $AssetsDir, '--auto-add-overlay',
    '--min-sdk-version', '26', '--target-sdk-version', '34', '--version-code', $VersionCode, '--version-name', $VersionName
) -Description 'aapt2 link'

Write-Host '[4/8] javac 编译 Java 源码…'
$JavaFiles = @(Get-ChildItem -LiteralPath (Join-Path $BuildDir 'gen'), (Join-Path $AndroidDir 'src') -Recurse -Filter '*.java' | ForEach-Object { $_.FullName })
if ($JavaFiles.Count -eq 0) { throw '未找到任何 .java 源文件。' }
$JavacArgs = @('-encoding', 'UTF-8', '-source', '11', '-target', '11', '-Xlint:-options', '-classpath', $AndroidJar, '-d', (Join-Path $BuildDir 'classes')) + $JavaFiles
Invoke-Tool -Exe (Join-Path $JdkBin 'javac.exe') -Arguments $JavacArgs -Description 'javac 编译' -LogPath (Join-Path $BuildDir 'javac.log')

Write-Host '[5/8] 打包 class → DEX…'
$ClassesJar = Join-Path $BuildDir 'classes.jar'
$DexDir = Join-Path $BuildDir 'dex'
Invoke-Tool -Exe (Join-Path $JdkBin 'jar.exe') -Arguments @('cf', $ClassesJar, '-C', (Join-Path $BuildDir 'classes'), '.') -Description 'jar 打包 class'
Invoke-Tool -Exe (Join-Path $BuildTools 'd8.bat') -Arguments @('--lib', $AndroidJar, '--min-api', '26', '--output', $DexDir, $ClassesJar) -Description 'd8 转 DEX' -LogPath (Join-Path $BuildDir 'd8.log')
if (-not (Test-Path -LiteralPath (Join-Path $DexDir 'classes.dex'))) { throw 'd8 未生成 classes.dex。' }
$UnsignedApk = Join-Path $BuildDir 'unsigned.apk'
Copy-Item -LiteralPath $BaseApk -Destination $UnsignedApk -Force
$output = & (Join-Path $JdkBin 'jar.exe') uf $UnsignedApk -C $DexDir classes.dex 2>&1
if ($LASTEXITCODE -ne 0) { throw '把 classes.dex 加入 APK 失败。' }

Write-Host '[6/8] zipalign 对齐…'
$AlignedApk = Join-Path $BuildDir 'aligned.apk'
Invoke-Tool -Exe (Join-Path $BuildTools 'zipalign.exe') -Arguments @('-f', '4', $UnsignedApk, $AlignedApk) -Description 'zipalign'

Write-Host '[7/8] apksigner 签名…'
$OutputDir = Split-Path -Parent $OutputApk
if ($OutputDir -and -not (Test-Path -LiteralPath $OutputDir)) { New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null }
if (Test-Path -LiteralPath $OutputApk) { Remove-Item -LiteralPath $OutputApk -Force }
Invoke-Tool -Exe (Join-Path $BuildTools 'apksigner.bat') -Arguments @(
    'sign', '--ks', $KeystorePath, '--ks-key-alias', $KeyAlias,
    '--ks-pass', 'env:JX_KEYSTORE_PASSWORD', '--key-pass', 'env:JX_KEY_PASSWORD',
    '--out', $OutputApk, $AlignedApk
) -Description 'apksigner 签名' -LogPath (Join-Path $BuildDir 'apksigner-sign.log')

Write-Host '[8/8] 校验签名…'
Invoke-Tool -Exe (Join-Path $BuildTools 'apksigner.bat') -Arguments @('verify', '--verbose', '--print-certs', $OutputApk) -Description 'apksigner 校验' -LogPath (Join-Path $BuildDir 'apksigner-verify.log')
Get-Content -LiteralPath (Join-Path $BuildDir 'apksigner-verify.log') -Encoding UTF8 | ForEach-Object { Write-Host $_ }
$FileInfo = Get-Item -LiteralPath $OutputApk
$Hash = (Get-FileHash -LiteralPath $OutputApk -Algorithm SHA256).Hash
Write-Host ''
Write-Host '============================================'
Write-Host "APK 路径 : $($FileInfo.FullName)"
Write-Host "APK 大小 : $([math]::Round($FileInfo.Length / 1MB, 3)) MB"
Write-Host "SHA256   : $Hash"
Write-Host '============================================'
