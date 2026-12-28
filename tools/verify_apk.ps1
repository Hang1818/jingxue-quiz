# 静学刷题 · 公开版 APK 发布前静态校验（Windows PowerShell 5.1+）
# 用法：设置 ANDROID_HOME / JAVA_HOME 后运行
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\verify_apk.ps1
# 校验官方发布包时可再传入：-ExpectedCertSha256 <官方证书 SHA256>
param(
    [string]$ApkPath = '',
    [string]$ExpectedCertSha256 = '',
    [string]$ProjectRoot = (Split-Path $PSScriptRoot -Parent),
    [string]$SdkDir = '',
    [string]$JdkDir = '',
    [string]$BuildToolsVersion = '35.0.0',
    [string]$ExpectedVersionCode = '6',
    [string]$ExpectedVersionName = '1.5.0'
)
$ErrorActionPreference = 'Continue'
if (-not $SdkDir) {
    if ($env:ANDROID_HOME) { $SdkDir = $env:ANDROID_HOME } elseif ($env:ANDROID_SDK_ROOT) { $SdkDir = $env:ANDROID_SDK_ROOT }
}
if (-not $JdkDir) { $JdkDir = $env:JAVA_HOME }
if (-not $SdkDir -or -not $JdkDir) { Write-Host '[FAIL] 请设置 ANDROID_HOME / JAVA_HOME（或传入 -SdkDir / -JdkDir）'; exit 1 }
$BuildTools = Join-Path $SdkDir "build-tools\$BuildToolsVersion"
$Aapt2 = Join-Path $BuildTools 'aapt2.exe'
$ZipAlign = Join-Path $BuildTools 'zipalign.exe'
$ApkSigner = Join-Path $BuildTools 'apksigner.bat'
$env:JAVA_HOME = $JdkDir
$env:PATH = "$(Join-Path $JdkDir 'bin');$BuildTools;$env:PATH"
if (-not $ApkPath) { $ApkPath = Join-Path $ProjectRoot "release\jingxue-v$ExpectedVersionName.apk" }
$script:FailCount = 0
function Report([string]$Name, [bool]$Ok, [string]$Detail = '') {
    if ($Ok) { Write-Host "[PASS] $Name" } else { Write-Host "[FAIL] $Name $Detail"; $script:FailCount++ }
}
function Invoke-Capture([string]$Exe, [string[]]$Arguments) {
    $previous = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    $lines = & $Exe @Arguments 2>&1 | ForEach-Object { "$_" }
    $code = $LASTEXITCODE
    $ErrorActionPreference = $previous
    return @{ Output = ($lines -join "`n"); Code = $code }
}

Write-Host '=== 1. APK 存在性与 SHA256 ==='
if (-not (Test-Path -LiteralPath $ApkPath)) { Write-Host "[FAIL] 找不到 APK：$ApkPath"; exit 1 }
$info = Get-Item -LiteralPath $ApkPath
$hash = (Get-FileHash -LiteralPath $ApkPath -Algorithm SHA256).Hash.ToLowerInvariant()
Report 'APK 大小超过 100 KB' ($info.Length -gt 102400) ("$($info.Length) bytes")
Write-Host "APK_SHA256=$hash"

Write-Host '=== 2. 包名 / 版本 / 权限 ==='
$badgingRaw = Invoke-Capture $Aapt2 @('dump', 'badging', $ApkPath)
$permRaw = Invoke-Capture $Aapt2 @('dump', 'permissions', $ApkPath)
$badging = $badgingRaw.Output
$perms = @($permRaw.Output -split "`n" | Where-Object { $_ -match "uses-permission: name='" } | ForEach-Object { if ($_ -match "uses-permission: name='([^']+)'") { $matches[1] } } | Sort-Object -Unique)
Report "包名为 com.jingxue.quiz" ($badging -match "package: name='com\.jingxue\.quiz'")
Report "versionCode=$ExpectedVersionCode" ($badging -match "versionCode='$([regex]::Escape($ExpectedVersionCode))'")
Report "versionName=$ExpectedVersionName" ($badging -match "versionName='$([regex]::Escape($ExpectedVersionName))'")
Report 'minSdkVersion=26' ($badging -match "sdkVersion:'26'")
Report 'targetSdkVersion=34' ($badging -match "targetSdkVersion:'34'")
Report '仅申请 INTERNET 权限' ($perms.Count -eq 1 -and $perms[0] -eq 'android.permission.INTERNET') ("实际: $($perms -join ', ')")

Write-Host '=== 3. 签名与证书 ==='
$sign = Invoke-Capture $ApkSigner @('verify', '--verbose', '--print-certs', $ApkPath)
Report 'apksigner verify 通过' ($sign.Code -eq 0)
Report 'v2 签名有效' ($sign.Output -match 'Verified using v2 scheme \(APK Signature Scheme v2\): true')
Report 'v3 签名有效' ($sign.Output -match 'Verified using v3 scheme \(APK Signature Scheme v3\): true')
$m = [regex]::Match($sign.Output, 'certificate SHA-256 digest:\s*([0-9a-fA-F]{64})')
$actualCert = if ($m.Success) { $m.Groups[1].Value.ToLowerInvariant() } else { '' }
Write-Host "APK_CERT_SHA256=$actualCert"
if ($ExpectedCertSha256) {
    Report '签名证书指纹与预期一致' ($actualCert -and $actualCert -eq $ExpectedCertSha256.ToLowerInvariant()) ("实际: $actualCert")
} else {
    Write-Host '[INFO] 未提供 -ExpectedCertSha256，跳过官方证书指纹比对。'
}

Write-Host '=== 4. zipalign 对齐 ==='
$align = Invoke-Capture $ZipAlign @('-c', '4', $ApkPath)
Report 'zipalign -c 4 通过' ($align.Code -eq 0)

Write-Host '=== 5. APK 内资源与公开网页源一致性 ==='
if (-not ('System.IO.Compression.ZipFile' -as [type])) { Add-Type -AssemblyName System.IO.Compression.FileSystem }
$zip = [System.IO.Compression.ZipFile]::OpenRead($ApkPath)
try {
    $entryNames = @($zip.Entries | ForEach-Object { $_.FullName })
    foreach ($required in @('AndroidManifest.xml', 'classes.dex', 'resources.arsc', 'assets/index.html', 'assets/app.js', 'assets/core.js', 'assets/styles.css', 'assets/banks.js', 'assets/xlsx.full.min.js')) {
        Report "包含 $required" ($entryNames -contains $required)
    }
    $sourceDir = Join-Path $ProjectRoot 'web-src'
    $sourceFiles = @(Get-ChildItem -LiteralPath $sourceDir -File | Sort-Object Name)
    $apkAssets = @($zip.Entries | Where-Object { $_.FullName -like 'assets/*' -and $_.FullName -notlike 'assets/*/*' } | Sort-Object FullName)
    Report 'assets 文件数量与 web-src 一致' ($sourceFiles.Count -eq $apkAssets.Count) ("web-src $($sourceFiles.Count) / APK $($apkAssets.Count)")
    $allMatch = $true
    foreach ($file in $sourceFiles) {
        $entry = $zip.GetEntry('assets/' + $file.Name)
        if (-not $entry) { $allMatch = $false; Write-Host "缺少 assets/$($file.Name)"; continue }
        $stream = $entry.Open()
        $ms = New-Object System.IO.MemoryStream
        $stream.CopyTo($ms)
        $stream.Dispose()
        $apkBytes = $ms.ToArray()
        $ms.Dispose()
        $srcBytes = [System.IO.File]::ReadAllBytes($file.FullName)
        if ($apkBytes.Length -ne $srcBytes.Length) { $allMatch = $false; Write-Host "大小不同：$($file.Name)"; continue }
        $sha = [System.Security.Cryptography.SHA256]::Create()
        $a = [Convert]::ToBase64String($sha.ComputeHash($apkBytes))
        $b = [Convert]::ToBase64String($sha.ComputeHash($srcBytes))
        $sha.Dispose()
        if ($a -ne $b) { $allMatch = $false; Write-Host "内容不同：$($file.Name)" }
    }
    Report 'APK 内全部 assets 与 web-src 逐字节一致' $allMatch
    $dexEntry = $zip.GetEntry('classes.dex')
    $dexText = ''
    if ($dexEntry) {
        $s = $dexEntry.Open()
        $ms = New-Object System.IO.MemoryStream
        $s.CopyTo($ms); $s.Dispose()
        $dexText = [Text.Encoding]::GetEncoding(28591).GetString($ms.ToArray())
        $ms.Dispose()
    }
    foreach ($marker in @('aiRequest', 'onAndroidAiResult', 'appassets.androidplatform.net', 'pickFiles', 'saveFile', 'openExternal')) {
        Report "classes.dex 包含 $marker" ($dexText -and $dexText.Contains($marker))
    }
} finally { $zip.Dispose() }

Write-Host ''
if ($script:FailCount -eq 0) { Write-Host 'APK RELEASE CHECK PASSED'; exit 0 }
Write-Host "APK RELEASE CHECK FAILED：$($script:FailCount) 项未通过"; exit 1
