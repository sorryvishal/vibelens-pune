package in.vibelens.pune;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.webkit.*;
import android.widget.Toast;

public final class MainActivity extends Activity {
    private static final String SITE = "https://vibelens-pune.onrender.com";
    private static final String LOCATION = android.Manifest.permission.ACCESS_COARSE_LOCATION;
    private WebView web;
    private GeolocationPermissions.Callback pending;
    private String origin;
    private boolean retried;
    private AlertDialog errorDialog;

    private void loadFailed(String url, boolean transientFailure) {
        if (isFinishing() || isDestroyed() || errorDialog != null) return;
        String retryUrl = trusted(Uri.parse(url)) ? url : SITE + "/";
        if (transientFailure && !retried) {
            retried = true;
            web.postDelayed(() -> {
                if (!isFinishing() && !isDestroyed()) web.loadUrl(retryUrl);
            }, 1800);
            return;
        }
        errorDialog = new AlertDialog.Builder(this).setTitle("Could not reach VibeLens")
            .setMessage("Check your internet connection and try again.")
            .setCancelable(false)
            .setPositiveButton("Retry", (d, i) -> {
                errorDialog = null;
                web.loadUrl(retryUrl);
            })
            .setNegativeButton("Close", (d, i) -> finish()).show();
    }

    private boolean trusted(Uri uri) {
        return "https".equals(uri.getScheme()) && "vibelens-pune.onrender.com".equals(uri.getEncodedAuthority());
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xff082e28);
        frame.addView(web);
        ProgressBar loading = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        frame.addView(loading, new FrameLayout.LayoutParams(-1, -2, Gravity.TOP));
        frame.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(frame);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (!request.isForMainFrame() || trusted(uri)) return false;
                if (request.hasGesture() && "https".equals(uri.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
                    } catch (android.content.ActivityNotFoundException e) {
                        Toast.makeText(MainActivity.this, "No browser available", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) loadFailed(request.getUrl().toString(),
                    error.getErrorCode() != ERROR_FAILED_SSL_HANDSHAKE);
            }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 500)
                    loadFailed(request.getUrl().toString(), true);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView view, int progress) {
                loading.setProgress(progress);
                loading.setVisibility(progress < 100 ? View.VISIBLE : View.GONE);
            }
            @Override public void onGeolocationPermissionsShowPrompt(String site, GeolocationPermissions.Callback cb) {
                if (!trusted(Uri.parse(site)) || pending != null) {
                    cb.invoke(site, false, false);
                } else if (checkSelfPermission(LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    cb.invoke(site, true, false);
                } else {
                    origin = site;
                    pending = cb;
                    requestPermissions(new String[]{LOCATION}, 1);
                }
            }
            @Override public void onGeolocationPermissionsHidePrompt() { pending = null; }
        });
        web.loadUrl(SITE + "/");
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == 1 && pending != null) {
            pending.invoke(origin, results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED, false);
            pending = null;
        }
    }

    @Override public void onBackPressed() {
        String url = web.getUrl();
        if (url != null && trusted(Uri.parse(url))) {
            web.evaluateJavascript(
                "(()=>{const b=document.querySelector('dialog[open] .close');" +
                "if(!b)return false;b.click();return true;})()",
                result -> {
                    if (!isDestroyed() && !isFinishing() && !"true".equals(result)) navigateBack();
                });
        } else {
            navigateBack();
        }
    }

    private void navigateBack() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override public void onDestroy() {
        pending = null;
        if (errorDialog != null) errorDialog.dismiss();
        web.destroy();
        super.onDestroy();
    }
}
