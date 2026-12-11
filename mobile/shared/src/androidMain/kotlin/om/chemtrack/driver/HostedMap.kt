package om.chemtrack.driver

import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView

@Composable internal actual fun HostedMap(url: String, onChoice: (String) -> Unit) {
    val callback by rememberUpdatedState(onChoice)
    AndroidView(modifier = Modifier.fillMaxWidth().height(530.dp), factory = { context ->
        WebView(context).apply {
            settings.javaScriptEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    if (!request.isForMainFrame) return false
                    if (request.url.scheme == "chemtrack-choice" && request.url.host == "checkpoint") callback(request.url.toString())
                    return request.url.toString().substringBefore('#') != url.substringBefore('#')
                }
            }
        }
    }, update = { if (it.tag != url) { it.tag = url; it.loadUrl(url) } }, onRelease = { it.destroy() })
}

@Composable internal actual fun DriverBack(enabled: Boolean, back: () -> Unit) {
    androidx.activity.compose.BackHandler(enabled, back)
}
