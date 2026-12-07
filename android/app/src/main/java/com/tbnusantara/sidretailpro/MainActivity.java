package com.tbnusantara.sidretailpro;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Message;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.UUID;

import android.net.http.SslError;

public class MainActivity extends Activity {
    private static final String APP_HOST = "admin.tbnusantara.com";
    private static final String HOME_URL = "https://admin.tbnusantara.com/";
    private static final int MAX_PDF_BYTES = 50 * 1024 * 1024;

    private FrameLayout root;
    private WebView mainWebView;
    private WebView popupWebView;
    private FrameLayout popupLayer;
    private final PdfBridge pdfBridge = new PdfBridge();
    private volatile String activePdfToken;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        root = new FrameLayout(this);
        mainWebView = createWebView();
        root.addView(mainWebView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        setContentView(root);

        if (savedInstanceState == null) {
            mainWebView.loadUrl(HOME_URL);
        } else {
            mainWebView.restoreState(savedInstanceState);
        }
    }

    private WebView createWebView() {
        WebView view = new WebView(this);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            settings.setSafeBrowsingEnabled(true);
        }

        view.addJavascriptInterface(pdfBridge, "SidRetailAndroid");
        view.setBackgroundColor(Color.WHITE);
        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView webView, WebResourceRequest request) {
                return routeUrl(webView, request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView webView, String url) {
                return routeUrl(webView, Uri.parse(url));
            }

            @Override
            public void onPageFinished(WebView webView, String url) {
                super.onPageFinished(webView, url);
                Uri page = Uri.parse(url);
                if ("https".equalsIgnoreCase(page.getScheme()) && APP_HOST.equalsIgnoreCase(page.getHost())) {
                    String bridge = readPdfBridgeAsset();
                    if (bridge != null) {
                        String token = activePdfToken;
                        if (token == null) {
                            token = UUID.randomUUID().toString();
                            activePdfToken = token;
                        }
                        webView.evaluateJavascript("window.__sidRetailPdfToken='" + token + "';" + bridge, null);
                    }
                }
            }

            @Override
            public void onReceivedSslError(WebView webView, SslErrorHandler handler, SslError error) {
                handler.cancel();
            }

            @Override
            public void onReceivedError(WebView webView, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    Toast.makeText(MainActivity.this, "Halaman tidak dapat dimuat. Periksa koneksi internet.", Toast.LENGTH_LONG).show();
                }
            }
        });

        view.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onCreateWindow(WebView source, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                showPopupWebView(resultMsg);
                return true;
            }

            @Override
            public void onCloseWindow(WebView window) {
                closePopup();
            }
        });

        view.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            Uri uri = Uri.parse(url);
            if ("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme())) {
                openExternal(uri);
            } else {
                Toast.makeText(this, "Unduhan ini belum dapat dibuka oleh Android.", Toast.LENGTH_LONG).show();
            }
        });
        return view;
    }

    private String readPdfBridgeAsset() {
        try (java.io.InputStream input = getAssets().open("android-pdf-bridge.js");
             java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return output.toString("UTF-8");
        } catch (IOException error) {
            return null;
        }
    }

    private boolean routeUrl(WebView source, Uri uri) {
        String scheme = uri.getScheme();
        if ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme)) {
            if ("https".equalsIgnoreCase(scheme) && APP_HOST.equalsIgnoreCase(uri.getHost())) {
                return false;
            }
            openExternal(uri);
            return true;
        }

        if ("blob".equalsIgnoreCase(scheme) || "data".equalsIgnoreCase(scheme) || "about".equalsIgnoreCase(scheme)) {
            return false;
        }

        openExternal(uri);
        return true;
    }

    private void showPopupWebView(Message resultMsg) {
        closePopup();

        popupLayer = new FrameLayout(this);
        popupLayer.setBackgroundColor(Color.WHITE);
        popupWebView = createWebView();
        popupLayer.addView(popupWebView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        Button closeButton = new Button(this);
        closeButton.setText("Tutup");
        closeButton.setTextColor(Color.WHITE);
        closeButton.setBackgroundTintList(android.content.res.ColorStateList.valueOf(Color.rgb(31, 78, 154)));
        FrameLayout.LayoutParams buttonParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP | Gravity.END
        );
        buttonParams.setMargins(0, 12, 12, 0);
        popupLayer.addView(closeButton, buttonParams);
        closeButton.setOnClickListener(v -> closePopup());

        root.addView(popupLayer, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
        transport.setWebView(popupWebView);
        resultMsg.sendToTarget();
    }

    private void closePopup() {
        if (popupWebView != null) {
            popupWebView.stopLoading();
            popupWebView.destroy();
            popupWebView = null;
        }
        if (popupLayer != null) {
            root.removeView(popupLayer);
            popupLayer = null;
        }
    }

    private void openExternal(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            startActivity(intent);
        } catch (ActivityNotFoundException error) {
            Toast.makeText(this, "Tidak ada aplikasi yang dapat membuka tautan ini.", Toast.LENGTH_LONG).show();
        }
    }

    private void openPdf(Uri uri) {
        Intent viewIntent = new Intent(Intent.ACTION_VIEW);
        viewIntent.setDataAndType(uri, "application/pdf");
        viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        viewIntent.setClipData(ClipData.newUri(getContentResolver(), "Laporan PDF", uri));
        if (!getPackageManager().queryIntentActivities(viewIntent, 0).isEmpty()) {
            startActivity(Intent.createChooser(viewIntent, "Buka PDF dengan"));
            return;
        }

        Intent shareIntent = new Intent(Intent.ACTION_SEND);
        shareIntent.setType("application/pdf");
        shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        shareIntent.setClipData(ClipData.newUri(getContentResolver(), "Laporan PDF", uri));
        if (!getPackageManager().queryIntentActivities(shareIntent, 0).isEmpty()) {
            startActivity(Intent.createChooser(shareIntent, "Bagikan PDF"));
        } else {
            Toast.makeText(this, "Tidak ada aplikasi untuk membuka atau membagikan PDF.", Toast.LENGTH_LONG).show();
        }
    }

    private static String safePdfName(String requested) {
        String name = requested == null ? "" : requested.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
        if (name.isEmpty()) name = "Laporan-SID-Retail.pdf";
        if (!name.toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")) name += ".pdf";
        return name;
    }

    private File uniquePdfFile(File directory, String requestedName) {
        String safeName = safePdfName(requestedName);
        int dot = safeName.toLowerCase(java.util.Locale.ROOT).lastIndexOf(".pdf");
        String base = safeName.substring(0, dot);
        File candidate = new File(directory, safeName);
        int suffix = 1;
        while (candidate.exists()) candidate = new File(directory, base + " (" + suffix++ + ").pdf");
        return candidate;
    }

    private final class PdfBridge {
        private File pendingFile;
        private FileOutputStream output;
        private String pendingName;
        private int expectedBytes;
        private int writtenBytes;

        @JavascriptInterface
        public synchronized boolean beginPdfDownload(String requestedName, int byteLength, String token) {
            if (!isValidToken(token)) return false;
            cleanup();
            if (byteLength < 100 || byteLength > MAX_PDF_BYTES) return false;
            File directory = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (directory == null) directory = new File(getFilesDir(), "downloads");
            if (!directory.exists() && !directory.mkdirs()) return false;

            try {
                pendingFile = File.createTempFile("sidretail-pdf-", ".part", directory);
                output = new FileOutputStream(pendingFile);
                pendingName = safePdfName(requestedName);
                expectedBytes = byteLength;
                writtenBytes = 0;
                return true;
            } catch (IOException error) {
                cleanup();
                return false;
            }
        }

        @JavascriptInterface
        public synchronized boolean appendPdfChunk(String encodedChunk, String token) {
            if (!isValidToken(token) || output == null || encodedChunk == null) return false;
            try {
                byte[] bytes = Base64.decode(encodedChunk, Base64.DEFAULT);
                if (writtenBytes + bytes.length > expectedBytes) return false;
                output.write(bytes);
                writtenBytes += bytes.length;
                return true;
            } catch (IOException | IllegalArgumentException error) {
                return false;
            }
        }

        @JavascriptInterface
        public synchronized boolean finishPdfDownload(String token) {
            if (!isValidToken(token) || output == null || pendingFile == null || writtenBytes != expectedBytes) {
                cleanup();
                return false;
            }

            File completed;
            try {
                output.flush();
                output.close();
                output = null;

                byte[] header = new byte[5];
                try (FileInputStream input = new FileInputStream(pendingFile)) {
                    if (input.read(header) != 5 || header[0] != '%' || header[1] != 'P' ||
                            header[2] != 'D' || header[3] != 'F' || header[4] != '-') {
                        cleanup();
                        return false;
                    }
                }

                completed = uniquePdfFile(pendingFile.getParentFile(), pendingName);
                if (!pendingFile.renameTo(completed)) throw new IOException("Could not finalize PDF file.");
                pendingFile = null;
                pendingName = null;
                final Uri contentUri = PdfFileProvider.uriForFile(MainActivity.this, completed);
                runOnUiThread(() -> openPdf(contentUri));
                return true;
            } catch (IOException error) {
                cleanup();
                return false;
            }
        }

        @JavascriptInterface
        public synchronized void cancelPdfDownload(String reason, String token) {
            if (!isValidToken(token)) return;
            cleanup();
            final String message = reason == null || reason.trim().isEmpty()
                    ? "PDF gagal disiapkan di Android."
                    : reason;
            runOnUiThread(() -> Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show());
        }

        private boolean isValidToken(String token) {
            return token != null && token.equals(activePdfToken);
        }

        private void cleanup() {
            if (output != null) {
                try { output.close(); } catch (IOException ignored) {}
                output = null;
            }
            if (pendingFile != null) {
                //noinspection ResultOfMethodCallIgnored
                pendingFile.delete();
                pendingFile = null;
            }
            pendingName = null;
            expectedBytes = 0;
            writtenBytes = 0;
        }
    }

    @Override
    public void onBackPressed() {
        if (popupWebView != null) {
            if (popupWebView.canGoBack()) popupWebView.goBack();
            else closePopup();
            return;
        }
        if (mainWebView != null && mainWebView.canGoBack()) {
            mainWebView.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (mainWebView != null) mainWebView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onDestroy() {
        closePopup();
        if (mainWebView != null) {
            mainWebView.stopLoading();
            mainWebView.destroy();
            mainWebView = null;
        }
        super.onDestroy();
    }
}
