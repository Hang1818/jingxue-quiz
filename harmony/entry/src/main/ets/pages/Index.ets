import { webview } from '@kit.ArkWeb';
import { common } from '@kit.AbilityKit';
import { bindHarmonyBridge, HarmonyBridge } from '../common/HarmonyBridge';

@Entry
@Component
struct Index {
  controller: webview.WebviewController = new webview.WebviewController();
  @State bridge: HarmonyBridge = new HarmonyBridge();

  aboutToAppear(): void {
    const context = getContext(this) as common.UIAbilityContext;
    bindHarmonyBridge(this.controller, context);
  }

  build() {
    Column() {
      Web({ src: $rawfile('www/index.html'), controller: this.controller })
        .width('100%')
        .height('100%')
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(true)
        .javaScriptProxy({
          object: this.bridge,
          name: 'Harmony',
          methodList: ['pickFiles', 'saveFile', 'aiRequest', 'openExternal'],
          controller: this.controller
        })
    }
    .width('100%')
    .height('100%')
  }
}
