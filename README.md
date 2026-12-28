# 静学刷题

**把注意力留给题目本身。**  
一款无广告、离线优先的刷题应用：网页单文件即开即用，提供 Android 与 HarmonyOS NEXT 纯血鸿蒙版，原生桥接文件选择、保存与 AI 网络代理。

![Version](https://img.shields.io/badge/version-1.5.0-0B8F83)
![Platform](https://img.shields.io/badge/Android-8.0%2B-3DDC84)
![HarmonyOS NEXT](https://img.shields.io/badge/HarmonyOS%20NEXT-API%2012%2B-0A59F7)
![Web](https://img.shields.io/badge/Web-offline%20single%20file-2F6FED)
![Ads](https://img.shields.io/badge/ads-none-6B7280)
![License](https://img.shields.io/badge/license-MIT-111827)

> **公开纯净版说明**：本仓库只内置 **2 个自写示例题库、共 12 题**，用于演示全部功能；不包含任何第三方或用户私有题库。你可以导入自己的题库，题目数据始终保存在本机。

<p align="center">
  <img src="screenshots/01-home.png" width="300" alt="静学刷题首页">
</p>

## 为什么值得试一试

- **零广告干扰**：没有开屏广告、横幅和弹窗，打开就是题库和题目。
- **数据留在本机**：题库、作答、错题、重点标记和设置都保存在设备本地；没有账号、没有云同步、没有统计 SDK。
- **干净公开版**：开箱带 2 个可自由修改的自写示例题库，方便先体验；自己的题可以随时导入、导出和备份。
- **不挑题库格式**：支持 `xlsx / xls / csv / json / txt` 批量导入；格式不固定时，可交给 AI 整理成结构化题目，**先预览再确认入库**。
- **完整练习闭环**：顺序或乱序练习、自选题型与数量的模拟组卷、答题卡三色状态与跳题、手动“重点记忆 / 斩掉”。
- **按题库整理记忆**：错题本、易错题、重点记忆、考点四个页签统一按题库折叠；一次只展开一个题库，重练和考点练习都不跨库。
- **原生端不止套壳**：Android 与 HarmonyOS NEXT 都通过原生桥接完成文件选择、保存和 AI 请求转发；普通刷题离线，只有主动使用 AI 智能导入时才联网。
- **作者与更新入口**：在“我的 → 关于作者”可以找到作者 GitHub `@Hang1818`；“检查更新”直接打开 GitHub 上的最新 Release，安卓 APK 与鸿蒙 HAP 都内置这两个入口。
- **为进阶用户留了实验室**：选项乱序默认关闭，需要手动开启；只打乱单选、多选选项的展示顺序，题目顺序和判分逻辑不变。

## 功能一览

| 模块 | 能做什么 |
| --- | --- |
| 题库 | 内置示例题库；一次导入多个文件；下载带填写说明的 Excel 模板；导入后可在题库详情页查看题型与考点分布 |
| 普通导入 | `.xlsx / .xls / .csv / .json / .txt`；至少提供“题干”和“正确答案”，其余列可选 |
| AI 智能导入 | 支持 DeepSeek、OpenAI、通义千问、智谱、Kimi 预设或任意 OpenAI 兼容接口；可读取表格文件或粘贴任意排版文本；分批解析后先预览，确认后入库 |
| 练习 | 顺序练习、乱序练习、继续上次进度；模拟卷按题型和数量随机组卷 |
| 答题卡 | 绿色已答对、红色做错、灰色未做、蓝绿色外框为当前题；可跳到未做题，也可只读回看已做题与解析 |
| 手动标记 | 刷题时随时标“重点记忆”或“斩掉”；答对不会自动取消重点记忆；标记刷新后保留 |
| 记忆 | 错题本、易错题、重点记忆、考点；四个页签统一按题库折叠分组；按题库重练；考点按“题库 + 考点”分别统计 |
| 模拟练习 | 自选全部题库或单个题库，分别指定单选、多选、判断题数量；随机抽题不重复；答错同样进入错题与考点统计 |
| 数据导出 | Excel 工作簿（做题记录、练习汇总、错题与易错题、重点记忆、考点统计、题库概览共 6 张表）、CSV、JSON |
| 开发者实验室 | “我的 → 开发者实验室”；选项乱序默认关闭，手动开启后仅打乱选择题选项展示顺序 |
| 关于作者与更新 | “我的 → 关于作者”显示 GitHub `@Hang1818`；“检查更新”用系统浏览器打开 GitHub 上的最新 Release |
| 安卓端 | WebView 承载同一套网页；原生代理 AI 请求以规避浏览器 CORS；支持系统文件选择和保存；仅申请 INTERNET 权限 |
| 鸿蒙端 | ArkTS/ArkUI + ArkWeb 纯血鸿蒙版；`DocumentViewPicker` 文件选择/保存、`NetworkKit` AI 代理；仅申请 INTERNET 权限；公开仓库提供未签名 HAP 与源码，需自行签名 |

## 界面截图

以下截图全部来自公开纯净版，使用自写示例题库运行。

| 题库列表 | 刷题与手动标记 | 按题库查看错题 |
| --- | --- | --- |
| <img src="screenshots/02-banks.png" width="230" alt="题库列表"> | <img src="screenshots/04-practice-marked.png" width="230" alt="刷题与重点标记"> | <img src="screenshots/08-memory-expanded.png" width="230" alt="错题本按题库展开"> |
| **模拟组卷** | **开发者实验室** | **导出做题记录** |
| <img src="screenshots/11-mock-setup.png" width="230" alt="模拟组卷"> | <img src="screenshots/12-lab-default.png" width="230" alt="开发者实验室"> | <img src="screenshots/15-export.png" width="230" alt="导出做题记录"> |

更多截图在 [`screenshots/`](screenshots/)：包括答题反馈、答题卡、考点折叠、AI 接口设置、选项乱序开启后的效果等。

“我的 → 关于作者 / 检查更新”入口：

<p align="center">
  <img src="screenshots/16-author-update.png" width="270" alt="关于作者与检查更新入口">
</p>

## v1.5.0 更新亮点

- **新增“开发者实验室”**：入口在“我的”页面。第一个实验功能是 **选项乱序**，默认关闭，手动开启并保存后生效。
- **选择题选项可打乱**：开启后只打乱单选题、多选题的选项展示顺序，例如显示为 B、C、D、A；判断题保持“正确 / 错误”顺序，题目顺序不变。
- **判分与记录不受影响**：选项字母跟着原内容走，正确答案、解析和作答记录不改；同一场练习中每道题的展示顺序保持稳定，关闭开关后恢复题库原始顺序。
- **手动标记“重点记忆 / 斩掉”**：遇到需要反复记的题标重点，已经掌握的题可以斩掉；重点题不会因为答对而自动移出，斩掉后也可恢复。
- **记忆页统一折叠**：错题本、易错题、重点记忆、考点全部按题库叠放，默认收起；点开一个题库才展开其子项，同一页只展开一个，切换页签后恢复全部收起。
- **按题库重练与统计**：错题、易错、重点重练都只抽取该题库的题；考点按“题库 + 考点”独立统计，导出“考点统计”带题库列，Excel 新增“重点记忆”工作表。
- **安卓 v1.5.0 同步**：公开版 APK 为 `versionCode 6`；AI 请求走安卓原生代理，回答文件选择与保存由原生桥接完成。功能与网页版一致。
- **HarmonyOS NEXT 纯血版**：单独维护 ArkTS/ArkWeb 工程，文件选择、保存、AI 请求和打开链接均由原生桥接完成；Release 提供未签名 release/debug HAP 与完整源码，需自行用 DevEco Studio 或自动签名工具签名。作者已在自己的鸿蒙真机上签名试用并确认可以发布。
- **作者署名与更新入口**：APK 与 HAP 的“我的”页面都新增“关于作者”（`GitHub · @Hang1818`）和“检查更新”（最新 GitHub Release）；点击用系统浏览器打开，方便后续获取更新。

## 下载与安装

### Android APK

**[下载静学刷题 v1.5.0（公开纯净版）](release/jingxue-v1.5.0.apk)**

- 版本：`1.5.0`（`versionCode 6`），包名 `com.jingxue.quiz`
- 大小：418,903 字节（约 0.40 MB）
- 系统要求：Android 8.0 及以上
- SHA256：`36812238BCFA76E0803670FFBF47995E7C19629C517138317D55F00F16E06162`
- 公开版与旧版本包名、签名证书一致；如果你之前装过同签名的旧版本，可以直接覆盖安装。首次使用则直接安装即可，不需要先装旧版。

安装步骤：

1. 下载APK或将 APK 传输到手机（数据线、网盘或聊天工具的文件传输均可）。
2. 在手机上点开 APK；若系统提示“不允许安装未知应用”，到系统设置里允许当前文件管理器或浏览器安装未知应用后再试。
3. 也可以使用电脑：`adb install -r release/jingxue-v1.5.0.apk`。

详细说明见 [`docs/安卓安装说明.md`](docs/安卓安装说明.md)。建议安装后先跑一遍自写示例题库，确认顺序练习、答题卡、错题本和导出都正常。

> **未在真机上安装测试**：当前发布包完成了构建、v2/v3 签名、zipalign、权限/版本检查、APK 内资源与源码逐字节一致性等静态校验，但没有安卓真机或模拟器运行记录。如安装或运行异常，请在 Issues 里反馈机型、Android 版本和提示内容。

### HarmonyOS NEXT（纯血鸿蒙）

鸿蒙 NEXT 版位于 [`harmony/`](harmony/)，使用 ArkTS / ArkUI + ArkWeb，不依赖安卓兼容层。Release 附带两个 **未签名** HAP：

| 文件 | 大小 | SHA256 |
| --- | --- | --- |
| [jingxue-harmony-v1.5.0-unsigned-release.hap](https://github.com/Hang1818/jingxue-quiz/releases/download/v1.5.0/jingxue-harmony-v1.5.0-unsigned-release.hap) | 1,228,799 字节 | `C70E80EF311DF74B68E7DAE818CEB2A3C28D73BC24B452893F6F19D23EEBD23B` |
| [jingxue-harmony-v1.5.0-unsigned-debug.hap](https://github.com/Hang1818/jingxue-quiz/releases/download/v1.5.0/jingxue-harmony-v1.5.0-unsigned-debug.hap) | 1,243,069 字节 | `32AF0A16261CF7F4F13D69577FAB2BC01051B9D07E24A85F5DCE85C2532FAB9A` |

这两个 HAP 需要先用鸿蒙自动签名工具或 DevEco Studio 签名后才能安装，仓库不包含任何签名证书、Profile 或华为账号。作者已使用自己的签名工具在鸿蒙真机上安装试用并确认可以发布；本仓库提供的仍是未签名包。若自动签名默认按 debug 类型处理，可用 debug 包；否则优先用 release 包。

详细说明、桥接说明和验证边界见 [`harmony/README.md`](harmony/README.md)。

### 网页版

- 离线单文件：[`docs/index.html`](docs/index.html)，下载后用 Edge 或 Chrome 打开，不需要安装或联网。
- 多文件源码：[`web-src/`](web-src/)，适合二开发或本地服务器打开。
- 使用说明：[`docs/使用说明-网页版.md`](docs/使用说明-网页版.md)
- 网页端普通刷题与导入完全离线；只有主动使用 AI 智能导入时才访问你配置的接口。部分 AI 服务商可能不允许浏览器跨域，遇到这种情况可换支持浏览器调用的服务商，或使用安卓版的原生代理。

## AI 智能导入

这个功能用于“题目格式不固定，手工整理太麻烦”的场景，例如从表格、旧文档中复制出来的混合文本。

1. 在“题库 → AI 智能导入”中打开“AI 接口设置”。
2. 选择预设服务商（DeepSeek、OpenAI、通义千问、智谱、Kimi），或填写任意 OpenAI 兼容接口的 Base URL、模型名和 API Key，保存并测试连接。
3. 上传表格或粘贴文本，AI 分批整理题干、题型、选项、答案、解析和考点。
4. **先预览、再确认导入**；发现识别错误可以取消或换模型重试。

注意事项：

- 调用你自己的 AI 服务会产生相应费用；规范表格优先用普通导入，速度更快、成本更低。
- API Key 默认只存在当前标签页的 sessionStorage，关闭页面即清除；勾选“在本机记住 API Key”才会明文保存在本机，公共设备请勿勾选。Key 不会随做题记录一起导出。
- 只有你主动使用 AI 导入时，所选题库文本才会发送给你配置的接口；普通刷题、导入、组卷和导出都不联网。
- 网页单次最多处理 30 批、每批约 4500 字；AI 可能出错，导入前请预览核对。

## 题库导入格式

普通导入读取表格或符合条件的文本文件，至少需要“题干”和“正确答案”两列。推荐使用带填写说明的模板：

**下载模板：[`docs/题库导入模板.xlsx`](docs/题库导入模板.xlsx)**

| 列 | 是否必填 | 说明 |
| --- | --- | --- |
| 原题号 | 可选 | 题目原始编号，便于对照来源 |
| 题型 | 可选 | `单选` / `多选` / `判断`；不填时按答案自动判断 |
| 题干 | 必填 | 题目正文 |
| 正确答案 | 必填 | 单选填 `A/B/C/D`；多选填 `A,C` 或 `ACD`；判断填 `对/错` 或 `正确/错误` |
| 解析 | 可选 | 答案解析 |
| 考点 | 可选 | 留空时按关键词自动归类 |
| 选项A—选项H | 选择题需要 | 单选至少 2 个选项、多选至少 2 个选项；没有选项的判断题留空 |

`docs/` 里还有使用自写示例题库生成的两份干净模板：

- [`导出做题记录-样例.xlsx`](docs/导出做题记录-样例.xlsx)
- [`导出做题记录-样例.json`](docs/导出做题记录-样例.json)

## 技术栈与项目结构

- **网页端**：原生 HTML / CSS / JavaScript，无框架、无构建依赖；`xlsx.full.min.js` 使用 SheetJS CE 处理 Excel。
- **安卓端**：单个 Activity 的 WebView 壳，Java 原生桥接；本地虚拟 HTTPS 源承载网页资源。
- **鸿蒙端**：HarmonyOS NEXT Stage 模型，ArkTS / ArkUI + ArkWeb，`@kit.CoreFileKit` 文件选择与保存，`@kit.NetworkKit` 网络代理；不依赖安卓兼容层。
- **数据**：浏览器 `localStorage` / IndexedDB（网页端）或 WebView / ArkWeb 本地存储（安卓端与鸿蒙端），均在设备本地。

```text
.
├─ web-src/                 # 多文件网页源码（index.html、app.js、core.js、styles.css、banks.js）
├─ docs/
│  ├─ index.html            # 内联构建的离线单文件网页版
│  ├─ 使用说明-网页版.md
│  ├─ 安卓安装说明.md
│  ├─ 题库导入模板.xlsx
│  └─ 导出做题记录-样例.xlsx / .json
├─ android/
│  ├─ AndroidManifest.xml
│  ├─ src/                  # MainActivity 与原生桥接
│  └─ res/                  # 图标、主题、布局
├─ harmony/                 # HarmonyOS NEXT 纯血鸿蒙工程（ArkTS/ArkUI + ArkWeb）
│  ├─ AppScope/
│  ├─ entry/src/main/       # ets 原生桥接、module.json5、rawfile/www 网页源
│  ├─ build-profile.json5
│  └─ README.md             # 鸿蒙版构建、签名与测试说明
├─ screenshots/             # 公开版干净截图
├─ release/                 # 已签名的公开版 APK 与 SHA256
├─ tools/
│  ├─ build_web_single.py   # web-src → 单文件 docs/index.html
│  ├─ build_apk.ps1         # 本地构建并签名 APK
│  └─ verify_apk.ps1        # 发布前静态校验
├─ CHANGELOG.md
├─ LICENSE
└─ THIRD-PARTY-NOTICES.md
```

## 本地运行与构建

### 网页版

网页多文件源码可以直接在浏览器中打开 [`web-src/index.html`](web-src/index.html)。重新生成离线单文件需要 Python 3，不依赖第三方包：

```bash
python tools/build_web_single.py
```

脚本会把 `web-src/` 的 HTML、CSS、JavaScript 和示例题库内联到 `docs/index.html`。

### Android APK

需要 Windows PowerShell 5.1+、JDK 11 及以上、Android SDK Platform 35 和 Build-Tools 35.0.0。脚本不保存任何密码，请通过环境变量传入自己的签名信息：

```powershell
$env:ANDROID_HOME = 'C:\Android\sdk'
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
$env:JX_KEYSTORE_PATH = 'C:\keys\my-release.jks'
$env:JX_KEY_ALIAS = 'release'
$env:JX_KEYSTORE_PASSWORD = '你的密钥库密码'
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\build_apk.ps1
```

产物默认输出到 `dist/jingxue-v1.5.0.apk`。`build/`、`dist/` 和本地密钥库已在 `.gitignore` 中忽略，请不要把签名密钥、密码或自己的题库提交到仓库。

发布前校验（设置好 `ANDROID_HOME`、`JAVA_HOME` 后执行）：

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\verify_apk.ps1
```

校验脚本会检查包名、版本、权限、v2/v3 签名、zipalign 对齐，以及 APK 内网页资源是否与 `web-src/` 逐字节一致。校验官方发布包时，可用 `-ExpectedCertSha256` 指定证书指纹。

### HarmonyOS NEXT

鸿蒙工程位于 [`harmony/`](harmony/) ，需要 JDK 17 与 HarmonyOS Command Line Tools（使用 5.0.5.200、`hvigorw 5.10.3`、API 12/13 SDK 编译通过）。配置好 `JAVA_HOME`、`DEVECO_SDK_HOME` 和 `PATH` 后，在 `harmony/` 目录执行：

```powershell
hvigorw assembleHap --mode module -p product=default -p module=entry@default -p buildMode=release --no-daemon
```

未配置签名时输出未签名 HAP；DevEco Studio 自动签名与更详细的签名步骤见 [`harmony/README.md`](harmony/README.md)。

## 隐私与数据安全

- **无广告、无统计 SDK、无账号体系**，不收集、不上传做题记录。
- 题目和记录只保存在本机；换设备、清理浏览器数据、卸载应用或清除应用数据前，请先导出做题记录。
- 普通导入、刷题、组卷、记忆和导出全部离线。
- AI 智能导入是唯一主动联网的功能：只有你点击并使用它时，所选题库文本才会发送给你配置的 AI 服务。
- 不要把真实题库、API Key、个人身份信息、签名密钥或含隐私的截图提交到公开 Issue 或 Pull Request。

## 参与贡献

欢迎提 Issue 和 Pull Request。适合入手的贡献包括：补充自写示例题、改进导入格式兼容性、完善无障碍与移动端适配、补充更多自动化测试。提交前请先确认没有带入自己的私有题库、API Key 或本地路径。

如果这个项目对你有帮助，欢迎点一个 Star；也欢迎把使用体验和改进建议写进 Issues。

## 更新日志

见 [`CHANGELOG.md`](CHANGELOG.md)。

## License

本项目代码以 [MIT License](LICENSE) 开源。第三方依赖声明见 [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md)；公开版内置的两个示例题库为本项目自写，供演示和修改使用。
