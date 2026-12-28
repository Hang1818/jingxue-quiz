import { webview } from '@kit.ArkWeb';
import { picker, fileIo } from '@kit.CoreFileKit';
import { http } from '@kit.NetworkKit';
import { util } from '@kit.ArkTS';
import { common, Want } from '@kit.AbilityKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const DOMAIN = 0x0000;
const TAG = 'JingxueBridge';
const MAX_FILE_BYTES = 30 * 1024 * 1024;
const AUTHOR_PREFIX = 'https://github.com/Hang1818';

let gController: webview.WebviewController | undefined = undefined;
let gContext: common.UIAbilityContext | undefined = undefined;

export function bindHarmonyBridge(controller: webview.WebviewController, context: common.UIAbilityContext): void {
  gController = controller;
  gContext = context;
}

class SelectedFile {
  name: string;
  mime: string;
  base64: string;
  error: string;

  constructor(name: string, mime: string, base64: string, error: string = '') {
    this.name = name;
    this.mime = mime;
    this.base64 = base64;
    this.error = error;
  }
}

function logInfo(message: string): void {
  hilog.info(DOMAIN, TAG, '%{public}s', message);
}

function logError(message: string): void {
  hilog.error(DOMAIN, TAG, '%{public}s', message);
}

function runJavaScript(script: string): void {
  const controller = gController;
  if (!controller) {
    logError('WebView controller is not ready');
    return;
  }
  controller.runJavaScript(script).catch((err: BusinessError) => {
    logError(`runJavaScript failed: ${err.code} ${err.message}`);
  });
}

function notify(message: string): void {
  runJavaScript(`window.onAndroidBridgeNotice(${JSON.stringify(message)});`);
}

function fileNameFromUri(uri: string): string {
  const clean = uri.split('?')[0];
  const raw = clean.substring(clean.lastIndexOf('/') + 1);
  try {
    return decodeURIComponent(raw);
  } catch (e) {
    return raw;
  }
}

function mimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }
  if (lower.endsWith('.xls')) {
    return 'application/vnd.ms-excel';
  }
  if (lower.endsWith('.csv')) {
    return 'text/csv';
  }
  if (lower.endsWith('.json')) {
    return 'application/json';
  }
  if (lower.endsWith('.txt')) {
    return 'text/plain';
  }
  return 'application/octet-stream';
}

function sendAiResult(id: string, ok: boolean, status: number, body: string, error: string): void {
  const okLiteral = ok ? 'true' : 'false';
  runJavaScript(`window.onAndroidAiResult(${JSON.stringify(id)}, ${okLiteral}, ${status}, ${JSON.stringify(body)}, ${JSON.stringify(error)});`);
}

async function pickFilesInternal(): Promise<void> {
  const context = gContext;
  if (!context) {
    notify('页面尚未准备好，请稍后重试');
    return;
  }
  try {
    const options = new picker.DocumentSelectOptions();
    options.maxSelectNumber = 10;
    options.fileSuffixFilters = ['.xlsx', '.xls', '.csv', '.tsv', '.json', '.txt'];
    const documentPicker = new picker.DocumentViewPicker(context);
    const uris = await documentPicker.select(options);
    if (!uris || uris.length === 0) {
      runJavaScript('window.onAndroidPickCancelled();');
      return;
    }
    const files: Array<SelectedFile> = [];
    for (const uri of uris) {
      const name = fileNameFromUri(uri);
      try {
        const file = fileIo.openSync(uri, fileIo.OpenMode.READ_ONLY);
        try {
          const stat = fileIo.statSync(file.fd);
          if (stat.size > MAX_FILE_BYTES) {
            files.push(new SelectedFile(name, mimeFromName(name), '', '文件超过 30MB 限制'));
            continue;
          }
          const buffer = new ArrayBuffer(stat.size);
          const bytesRead = fileIo.readSync(file.fd, buffer);
          const bytes = new Uint8Array(buffer, 0, bytesRead);
          const base64 = new util.Base64Helper().encodeToStringSync(bytes);
          files.push(new SelectedFile(name, mimeFromName(name), base64));
        } finally {
          fileIo.closeSync(file);
        }
      } catch (e) {
        const err = e as BusinessError;
        logError(`read file failed: ${err.code} ${err.message}`);
        files.push(new SelectedFile(name, mimeFromName(name), '', '读取失败'));
      }
    }
    runJavaScript(`window.onAndroidFiles(${JSON.stringify(JSON.stringify(files))});`);
  } catch (e) {
    const err = e as BusinessError;
    logInfo(`document picker closed: ${err.code} ${err.message}`);
    runJavaScript('window.onAndroidPickCancelled();');
  }
}

async function saveFileInternal(filename: string, mime: string, base64: string): Promise<void> {
  const context = gContext;
  if (!context) {
    notify('页面尚未准备好，请稍后重试');
    return;
  }
  try {
    const options = new picker.DocumentSaveOptions();
    options.newFileNames = [filename];
    const documentPicker = new picker.DocumentViewPicker(context);
    const uris = await documentPicker.save(options);
    if (!uris || uris.length === 0) {
      runJavaScript(`window.onAndroidSaveResult(false, ${JSON.stringify('已取消保存')});`);
      return;
    }
    const bytes = new util.Base64Helper().decodeSync(base64);
    const file = fileIo.openSync(uris[0], fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.CREATE | fileIo.OpenMode.TRUNC);
    try {
      fileIo.writeSync(file.fd, bytes.buffer);
    } finally {
      fileIo.closeSync(file);
    }
    logInfo(`saved ${filename} (${mime}), ${bytes.length} bytes`);
    runJavaScript(`window.onAndroidSaveResult(true, ${JSON.stringify('已保存：' + filename)});`);
  } catch (e) {
    const err = e as BusinessError;
    logError(`save file failed: ${err.code} ${err.message}`);
    const message = err.message ? `保存失败：${err.message}` : '保存失败，请重试';
    runJavaScript(`window.onAndroidSaveResult(false, ${JSON.stringify(message)});`);
  }
}

function aiRequestInternal(id: string, url: string, headersJson: string, bodyStr: string): void {
  if (!url.startsWith('https://') && !url.startsWith('http://')) {
    sendAiResult(id, false, 0, '', 'AI 接口地址必须以 http:// 或 https:// 开头');
    return;
  }
  let header: Object;
  try {
    header = JSON.parse(headersJson);
  } catch (e) {
    sendAiResult(id, false, 0, '', '请求头不是有效的 JSON');
    return;
  }
  const httpRequest = http.createHttp();
  const options: http.HttpRequestOptions = {
    method: http.RequestMethod.POST,
    header: header,
    extraData: bodyStr,
    expectDataType: http.HttpDataType.STRING,
    connectTimeout: 15000,
    readTimeout: 120000
  };
  httpRequest.request(url, options)
    .then((data: http.HttpResponse) => {
      let body = '';
      if (typeof data.result === 'string') {
        body = data.result;
      } else if (data.result) {
        body = JSON.stringify(data.result);
      }
      const ok = data.responseCode >= 200 && data.responseCode < 300;
      sendAiResult(id, ok, data.responseCode, body, '');
      httpRequest.destroy();
    })
    .catch((err: BusinessError) => {
      logError(`http request failed: ${err.code} ${err.message}`);
      const message = err.message ? `网络请求失败：${err.message}` : '网络请求失败，请检查网络后重试';
      sendAiResult(id, false, 0, '', message);
      httpRequest.destroy();
    });
}

function openExternalInternal(url: string): void {
  const context = gContext;
  if (!context) {
    notify('页面尚未准备好，请稍后重试');
    return;
  }
  if (!url.startsWith(AUTHOR_PREFIX)) {
    notify('只允许打开作者的 GitHub 链接');
    return;
  }
  const want: Want = {
    action: 'ohos.want.action.viewData',
    uri: url
  };
  context.startAbility(want).catch((err: BusinessError) => {
    logError(`open external link failed: ${err.code} ${err.message}`);
    notify('无法打开浏览器，请手动访问：' + url);
  });
}

/**
 * 注入到网页 window.Harmony 的原生对象。
 * 按 ArkWeb JavaScriptProxy 要求，只暴露方法；实际工作交给异步函数并通过 runJavaScript 回调网页。
 */
export class HarmonyBridge {
  pickFiles(): string {
    pickFilesInternal();
    return '';
  }

  saveFile(filename: string, mime: string, base64: string): string {
    saveFileInternal(filename, mime, base64);
    return '';
  }

  aiRequest(id: string, url: string, headersJson: string, bodyStr: string): string {
    aiRequestInternal(id, url, headersJson, bodyStr);
    return '';
  }

  openExternal(url: string): string {
    openExternalInternal(url);
    return '';
  }
}
