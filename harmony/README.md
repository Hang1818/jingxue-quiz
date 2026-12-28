# 静学刷题 · HarmonyOS NEXT 纯血鸿蒙版

这是“静学刷题”的 **HarmonyOS NEXT** 版本，不是安卓 APK 改后缀，也不依赖安卓兼容层。界面使用 ArkWeb 承载离线网页，文件选择/保存、AI 网络请求和打开作者链接由 ArkTS 原生桥接完成。

## 版本信息

- 版本：**1.5.0**
- 包名：`com.jingxue.quiz`
- 目标平台：HarmonyOS NEXT（Stage 模型，`runtimeOS: HarmonyOS`）
- 最低 API：`50000012`（API 12 / HarmonyOS 5.0.0）
- 技术栈：ArkTS / ArkUI + ArkWeb + `@kit.CoreFileKit` + `@kit.NetworkKit`
- 权限：仅 `ohos.permission.INTERNET`
- **公开纯净版**：只内置 2 个自写示例题库，共 12 题（单选、多选、判断各 4 题），不含任何第三方或用户私有题库

## 下载与签名说明

Release 页面附带两个 **未签名 HAP**（与 Android APK 在同一个 `v1.5.0` Release 中）：

| 文件 | 大小 | SHA256 | 说明 |
| --- | --- | --- | --- |
| `jingxue-harmony-v1.5.0-unsigned-release.hap` | 1,228,799 字节 | `C70E80EF311DF74B68E7DAE818CEB2A3C28D73BC24B452893F6F19D23EEBD23B` | 首选测试包，release 模式 |
| `jingxue-harmony-v1.5.0-unsigned-debug.hap` | 1,243,069 字节 | `32AF0A16261CF7F4F13D69577FAB2BC01051B9D07E24A85F5DCE85C2532FAB9A` | 备用调试包 |

> **重要**：这两个 HAP 没有签名，不能直接安装，需要先用自己的鸿蒙签名工具/DevEco Studio 自动签名。仓库不包含任何签名证书、Profile 或华为账号信息。
>
> 公开仓库提供的是未签名 HAP 与完整源码；作者已使用自己的自动签名工具在鸿蒙真机上完成签名安装和试用，并确认可以发布。普通用户需要自行完成签名。

### 用 DevEco Studio 自动签名并安装

1. 在鸿蒙手机上开启“开发者选项”和 USB 调试，连接电脑并信任电脑。
2. 用 DevEco Studio（支持 HarmonyOS 5.0 / API 12 及以上）打开本目录（`harmony/`），等待 Sync 完成。
3. 打开 **File → Project Structure → Signing Configs**，选择 **Automatically generate signature**，按提示登录你的华为账号。
4. 选择 `entry` 模块，点击 Run 安装到真机；或使用 Build → Build Hap(s)/APP(s) 构建已签名 HAP。
5. 也可以先用你自己的自动签名流程给 Release 里的未签名 HAP 签名，再安装到手机。若你的工具默认按 debug 类型处理，可用 debug 包；否则优先用 release 包。

## 功能

与网页版 v1.5 保持一致：

- 顺序 / 乱序练习、按题型和数量模拟组卷、答题卡
- 手动“重点记忆 / 斩掉”
- 错题本、易错题、重点记忆、考点按题库折叠分组，一次只展开一个题库；按题库重练
- Excel（6 张工作表）/ CSV / JSON 导出
- AI 智能导入：先预览再入库；通过 ArkTS 原生 HTTP 请求代理，不受浏览器 CORS 限制
- “我的 → 开发者实验室”：选项乱序默认关闭，手动开启后只打乱单选题、多选题选项展示顺序；判断题和题目顺序不变
- “我的 → 关于作者”：显示作者 GitHub **@Hang1818**；“检查更新”打开 GitHub 最新 Release

## 原生桥接

网页通过 `window.Harmony` 调用 ArkTS；同一份网页也兼容 `window.Android` 和纯浏览器环境。

| 方法 | 作用 | 原生实现 |
| --- | --- | --- |
| `pickFiles()` | 选择题库文件，回传文件名与 Base64 | `DocumentViewPicker.select` + `fileIo` + `util.Base64Helper` |
| `saveFile(filename, mime, base64)` | 选择位置并保存导出文件 | `DocumentViewPicker.save` + `fileIo.writeSync` |
| `aiRequest(id, url, headersJson, bodyStr)` | 代理 OpenAI 兼容接口 POST 请求 | `@kit.NetworkKit` 的 `http.createHttp()`，完成后用 `runJavaScript` 回调 `window.onAndroidAiResult` |
| `openExternal(url)` | 打开作者主页 / 最新 Release | `UIAbilityContext.startAbility` + `ohos.want.action.viewData`，仅允许 `https://github.com/Hang1818` 前缀 |

## 从源码构建

需要 JDK 17，以及 HarmonyOS Command Line Tools（本工程使用 **5.0.5.200** 验证通过，`hvigorw 5.10.3`，API 12/13 SDK）。将 `command-line-tools/bin` 和 JDK 的 `bin` 加入 `PATH`，设置 `JAVA_HOME`、`DEVECO_SDK_HOME` 指向对应的 SDK 目录，然后在 `harmony/` 根目录运行：

```powershell
hvigorw assembleHap --mode module -p product=default -p module=entry@default -p buildMode=release --no-daemon
```

本工程没有第三方 ohpm 依赖，也不需要 `ohpm install` 下载额外包。没有配置签名时输出未签名 HAP（`entry/build/default/outputs/default/entry-default-unsigned.hap`）；不提交 `entry/build/`、`.hvigor/` 等构建缓存。

## 已验证内容

- 工程使用 HarmonyOS Command Line Tools 5.0.5.200 / hvigor 5.10.3 实际编译成功（release 与 debug 两种模式）。
- 校验 HAP 内 `module.json`：`bundleName=com.jingxue.quiz`、`versionName=1.5.0`、`versionCode=1000000`、`minAPIVersion=50000012`、仅 `ohos.permission.INTERNET`。
- 校验 HAP 内 `resources/rawfile/www/` 的 6 个网页文件与源码逐字节一致。
- 校验 `ets/modules.abc` 中存在 `Harmony`、`pickFiles`、`saveFile`、`aiRequest`、`openExternal` 等桥接符号。
- 公开源码通过隐私审计：HAP 与源码中只有 2 个自写示例题库、共 12 题，不包含私有题库、签名密钥或构建缓存。
- 作者已在自己的鸿蒙真机上完成自动签名安装和试用，并确认可以发布。本仓库的自动化环境没有连接真机，因此不把真机测试描述为自动化验收。

## 已知边界

- HAP 未签名，必须先签名再安装。
- 不同版本的 DevEco Studio / SDK 可能对构建参数有细微差异；若 Sync 提示 API 差异，按 IDE 提示处理即可。
- 鸿蒙 2–4 仍可安装安卓 APK；纯血鸿蒙 HarmonyOS NEXT 使用本目录的 HAP。
- AI 智能导入需要网络并消耗你自己的 API 额度；普通刷题、组卷、导出可离线使用。

## 目录结构

```text
harmony/
├─ AppScope/                     # 应用级 bundleName、版本、图标、名称
├─ entry/
│  ├─ src/main/
│  │  ├─ ets/common/HarmonyBridge.ets   # ArkTS 原生桥接
│  │  ├─ ets/entryability/EntryAbility.ets
│  │  ├─ ets/pages/Index.ets            # ArkWeb 容器
│  │  ├─ module.json5
│  │  └─ resources/rawfile/www/         # 离线网页与自写示例题库
│  ├─ build-profile.json5
│  └─ oh-package.json5
├─ hvigor/hvigor-config.json5
├─ build-profile.json5
├─ hvigorfile.ts
└─ oh-package.json5
```

## 作者

GitHub：[@Hang1818](https://github.com/Hang1818)  
项目主页：<https://github.com/Hang1818/jingxue-quiz>
