package com.prayer.madni

import android.os.Bundle
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
  }

  // window.RhElan: native namaz voice alerts (see Elan.kt)
  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(ElanBridge(applicationContext), "RhElan")
  }
}
