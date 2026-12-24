package io.github.alialsaffar.qriraq;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.IOException;
import java.util.Arrays;

/** يعرض ملفات التطبيق المحفوظة داخله، ويفتح كل رابط خارجي في التطبيق المناسب له. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int CAMERA = 1, FILE = 2;
    private WebView web;
    private PermissionRequest pending;
    private ValueCallback<Uri[]> chooser;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xff143f94);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportMultipleWindows(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "QRNative");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        setContentView(web);
        web.loadUrl(HOME);
    }

    private static boolean ours(Uri u) { return "https".equals(u.getScheme()) && HOST.equals(u.getHost()); }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/json";
    }

    private void open(Uri u) {
        String s = u.getScheme() == null ? "" : u.getScheme().toLowerCase(java.util.Locale.ROOT);
        String action;
        if (s.equals("http") || s.equals("https")) action = Intent.ACTION_VIEW;
        else if (s.equals("tel")) action = Intent.ACTION_DIAL;
        else if (s.equals("sms") || s.equals("mailto")) action = Intent.ACTION_SENDTO;
        else return;
        try { startActivity(new Intent(action, u)); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, "لا يوجد تطبيق يفتح هذا الرابط.", Toast.LENGTH_LONG).show(); }
    }

    private class Client extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!ours(u) || u.getPath() == null) return null;
            String p = u.getPath().substring(1);
            try {
                String m = mime(p);
                return new WebResourceResponse(m, m.startsWith("text") || m.contains("json") || m.contains("svg") ? "utf-8" : null, getAssets().open(p));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new java.io.ByteArrayInputStream(new byte[0]));
            }
        }
        @SuppressWarnings("deprecation")
        @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
            Uri u = Uri.parse(url);
            if (ours(u)) return false;
            open(u);
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override public void onPermissionRequest(PermissionRequest r) {
            if (!ours(r.getOrigin()) || !Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) { r.deny(); return; }
            if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) { grant(r); return; }
            pending = r;
            requestPermissions(new String[]{Manifest.permission.CAMERA}, CAMERA);
        }
        @Override public void onPermissionRequestCanceled(PermissionRequest r) { if (r == pending) pending = null; }
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (chooser != null) chooser.onReceiveValue(null);
            chooser = cb;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
            try { startActivityForResult(i, FILE); }
            catch (ActivityNotFoundException e) { chooser = null; return false; }
            return true;
        }
    }

    private static void grant(PermissionRequest r) { r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] res) {
        if (code != CAMERA || pending == null) return;
        PermissionRequest r = pending;
        pending = null;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) grant(r); else r.deny();
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (code != FILE || chooser == null) return;
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        chooser.onReceiveValue(u == null ? null : new Uri[]{u});
        chooser = null;
    }

    private class Bridge {
        @JavascriptInterface public void share(final String text) {
            runOnUiThread(new Runnable() { @Override public void run() {
                startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "مشاركة"));
            }});
        }
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.appBack&&appBack())", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); }
        });
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
