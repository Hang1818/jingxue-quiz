package com.jingxue.quiz;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final int REQ_PICK = 1001;
    private static final int REQ_SAVE = 1002;
    private static final int MAX_FILE_BYTES = 30 * 1024 * 1024;
    private static final String VERSION = "1.5.0";
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String APP_ORIGIN = "https://" + APP_HOST;

    private WebView webView;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final ExecutorService aiExecutor = Executors.newCachedThreadPool();
    private volatile byte[] pendingSaveBytes;
    private volatile String pendingSaveName = "导出文件";

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.rgb(245, 247, 251));
        window.setNavigationBarColor(Color.WHITE);
        int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        window.getDecorView().setSystemUiVisibility(flags);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.setNavigationBarContrastEnforced(false);
            window.setStatusBarContrastEnforced(false);
        }
        setContentView(R.layout.activity_main);

        webView = findViewById(R.id.webview);
        webView.setBackgroundColor(Color.rgb(245, 247, 251));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        }
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && "https".equalsIgnoreCase(uri.getScheme()) && APP_HOST.equalsIgnoreCase(uri.getHost())) {
                    return serveAsset(uri.getPath());
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                return uri == null || !"https".equalsIgnoreCase(uri.getScheme()) || !APP_HOST.equalsIgnoreCase(uri.getHost());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return url == null || !url.startsWith(APP_ORIGIN + "/");
            }
        });
        webView.addJavascriptInterface(new Bridge(), "Android");
        webView.loadUrl(APP_ORIGIN + "/index.html");
    }

    private WebResourceResponse serveAsset(String path) {
        if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
        if (path.endsWith("/")) path = path + "index.html";
        String assetPath = path.startsWith("/") ? path.substring(1) : path;
        Map<String, String> headers = new HashMap<>();
        headers.put("Cache-Control", "no-cache");
        if (assetPath.contains("..")) return notFound(headers);
        String mime = mimeFor(assetPath);
        try {
            InputStream input = getAssets().open(assetPath);
            String encoding = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") ? "UTF-8" : null;
            return new WebResourceResponse(mime, encoding, 200, "OK", headers, input);
        } catch (Exception e) {
            return notFound(headers);
        }
    }

    private WebResourceResponse notFound(Map<String, String> headers) {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", headers, new ByteArrayInputStream(new byte[0]));
    }

    private String mimeFor(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    private final class Bridge {
        @JavascriptInterface
        public void pickFiles() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(intent, REQ_PICK);
                } catch (Exception e) {
                    callJs("window.onAndroidBridgeNotice && window.onAndroidBridgeNotice(" + JSONObject.quote("无法打开文件选择器：" + e.getMessage()) + ")");
                }
            });
        }

        @JavascriptInterface
        public void saveFile(String filename, String mime, String base64) {
            io.execute(() -> {
                try {
                    byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                    pendingSaveBytes = bytes;
                    pendingSaveName = filename == null ? "导出文件" : filename;
                    runOnUiThread(() -> {
                        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                        intent.addCategory(Intent.CATEGORY_OPENABLE);
                        intent.setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                        intent.putExtra(Intent.EXTRA_TITLE, pendingSaveName);
                        try {
                            startActivityForResult(intent, REQ_SAVE);
                        } catch (Exception e) {
                            pendingSaveBytes = null;
                            callJs("window.onAndroidSaveResult && window.onAndroidSaveResult(false, " + JSONObject.quote("无法打开保存位置：" + e.getMessage()) + ")");
                        }
                    });
                } catch (Exception e) {
                    callJs("window.onAndroidSaveResult && window.onAndroidSaveResult(false, " + JSONObject.quote("导出数据编码失败：" + e.getMessage()) + ")");
                }
            });
        }

        @JavascriptInterface
        public void aiRequest(final String requestId, final String url, final String headersJson, final String body) {
            aiExecutor.execute(() -> {
                HttpURLConnection connection = null;
                String resultBody = "";
                try {
                    if (url == null || url.trim().isEmpty()) throw new Exception("接口地址为空");
                    URL target = new URL(url);
                    String scheme = target.getProtocol() == null ? "" : target.getProtocol().toLowerCase(Locale.ROOT);
                    if (!"http".equals(scheme) && !"https".equals(scheme)) throw new Exception("仅支持 http/https 接口");
                    connection = (HttpURLConnection) target.openConnection();
                    connection.setRequestMethod("POST");
                    connection.setConnectTimeout(15000);
                    connection.setReadTimeout(180000);
                    connection.setDoOutput(true);
                    connection.setDoInput(true);
                    connection.setUseCaches(false);
                    connection.setInstanceFollowRedirects(false);
                    JSONObject headers = new JSONObject(headersJson == null ? "{}" : headersJson);
                    Iterator<String> keys = headers.keys();
                    while (keys.hasNext()) {
                        String key = keys.next();
                        String lower = key.toLowerCase(Locale.ROOT);
                        if ("host".equals(lower) || "content-length".equals(lower) || "connection".equals(lower)) continue;
                        connection.setRequestProperty(key, headers.optString(key, ""));
                    }
                    connection.setRequestProperty("Accept", "application/json");
                    byte[] payload = body == null ? new byte[0] : body.getBytes(StandardCharsets.UTF_8);
                    connection.setFixedLengthStreamingMode(payload.length);
                    try (OutputStream output = connection.getOutputStream()) {
                        output.write(payload);
                        output.flush();
                    }
                    int code = connection.getResponseCode();
                    boolean ok = code >= 200 && code < 300;
                    InputStream stream = ok ? connection.getInputStream() : connection.getErrorStream();
                    if (stream != null) {
                        try (InputStream input = stream) {
                            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                            byte[] chunk = new byte[8192];
                            int read, total = 0;
                            while ((read = input.read(chunk)) != -1) {
                                total += read;
                                if (total > 4 * 1024 * 1024) throw new Exception("AI 接口响应过大");
                                buffer.write(chunk, 0, read);
                            }
                            resultBody = new String(buffer.toByteArray(), StandardCharsets.UTF_8);
                        }
                    }
                    callJs("window.onAndroidAiResult && window.onAndroidAiResult(" + JSONObject.quote(requestId == null ? "" : requestId) + "," + (ok ? "true" : "false") + "," + code + "," + JSONObject.quote(resultBody) + "," + JSONObject.quote("") + ")");
                } catch (Exception e) {
                    String message = e.getMessage() == null || e.getMessage().isEmpty() ? "网络请求失败" : e.getMessage();
                    callJs("window.onAndroidAiResult && window.onAndroidAiResult(" + JSONObject.quote(requestId == null ? "" : requestId) + ",false,0," + JSONObject.quote("") + "," + JSONObject.quote(message) + ")");
                } finally {
                    if (connection != null) connection.disconnect();
                }
            });
        }

        @JavascriptInterface
        public void openExternal(String url) {
            if (url == null || !url.startsWith("https://github.com/Hang1818")) {
                toast("只允许打开作者的 GitHub 链接");
                return;
            }
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                    startActivity(intent);
                } catch (Exception e) {
                    toast("无法打开浏览器，请手动访问：" + url);
                }
            });
        }

        @JavascriptInterface
        public void toast(String message) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, message == null ? "" : message, Toast.LENGTH_SHORT).show());
        }

        @JavascriptInterface
        public String getVersion() {
            return VERSION;
        }
    }

    private String displayName(Uri uri) {
        String fallback = uri.getLastPathSegment();
        if (fallback == null) fallback = "导入文件";
        try (android.database.Cursor cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (index >= 0) {
                    String name = cursor.getString(index);
                    if (name != null && !name.isEmpty()) return name;
                }
            }
        } catch (Exception ignored) {
        }
        return fallback;
    }

    private byte[] readLimited(Uri uri) throws Exception {
        try (InputStream input = getContentResolver().openInputStream(uri)) {
            if (input == null) throw new Exception("无法读取文件");
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int total = 0;
            int read;
            while ((read = input.read(buffer)) != -1) {
                total += read;
                if (total > MAX_FILE_BYTES) throw new Exception("文件超过 30MB 限制");
                output.write(buffer, 0, read);
            }
            return output.toByteArray();
        }
    }

    private void deliverPickedFiles(List<Uri> uris) {
        io.execute(() -> {
            JSONArray files = new JSONArray();
            for (Uri uri : uris) {
                JSONObject item = new JSONObject();
                try {
                    item.put("name", displayName(uri));
                    String type = getContentResolver().getType(uri);
                    item.put("mime", type == null ? "" : type);
                    item.put("base64", Base64.encodeToString(readLimited(uri), Base64.NO_WRAP));
                } catch (Exception e) {
                    try {
                        item = new JSONObject();
                        item.put("name", displayName(uri));
                        item.put("error", e.getMessage() == null ? "读取失败" : e.getMessage());
                    } catch (Exception ignored) {
                    }
                }
                files.put(item);
            }
            callJs("window.onAndroidFiles && window.onAndroidFiles(" + JSONObject.quote(files.toString()) + ")");
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_PICK) {
            if (resultCode != RESULT_OK || data == null) {
                callJs("window.onAndroidPickCancelled && window.onAndroidPickCancelled()");
                return;
            }
            List<Uri> uris = new ArrayList<>();
            if (data.getData() != null) uris.add(data.getData());
            if (data.getClipData() != null) {
                for (int i = 0; i < data.getClipData().getItemCount(); i++) {
                    Uri uri = data.getClipData().getItemAt(i).getUri();
                    if (uri != null && !uris.contains(uri)) uris.add(uri);
                }
            }
            deliverPickedFiles(uris);
        } else if (requestCode == REQ_SAVE) {
            final byte[] bytes = pendingSaveBytes;
            final String name = pendingSaveName;
            pendingSaveBytes = null;
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                callJs("window.onAndroidSaveResult && window.onAndroidSaveResult(false, '已取消保存')");
                return;
            }
            final Uri uri = data.getData();
            io.execute(() -> {
                try {
                    if (bytes == null) throw new Exception("没有待保存的数据");
                    try (OutputStream output = getContentResolver().openOutputStream(uri, "w")) {
                        if (output == null) throw new Exception("无法写入所选位置");
                        output.write(bytes);
                        output.flush();
                    }
                    callJs("window.onAndroidSaveResult && window.onAndroidSaveResult(true, " + JSONObject.quote("已保存：" + name) + ")");
                } catch (Exception e) {
                    callJs("window.onAndroidSaveResult && window.onAndroidSaveResult(false, " + JSONObject.quote("保存失败：" + (e.getMessage() == null ? "未知错误" : e.getMessage())) + ")");
                }
            });
        }
    }

    private void callJs(final String javascript) {
        runOnUiThread(() -> {
            if (webView != null) webView.evaluateJavascript(javascript, null);
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript("(window.handleAndroidBack && window.handleAndroidBack()) === true", value -> {
            if (!"true".equals(value)) MainActivity.super.onBackPressed();
        });
    }

    @Override
    protected void onDestroy() {
        io.shutdownNow();
        aiExecutor.shutdownNow();
        if (webView != null) {
            webView.removeJavascriptInterface("Android");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
