package om.chemtrack.driver

import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.UIKitView
import kotlinx.cinterop.ExperimentalForeignApi
import platform.Foundation.*
import platform.WebKit.*
import platform.darwin.NSObject

@OptIn(ExperimentalForeignApi::class)
@Composable internal actual fun HostedMap(url: String, fit: Boolean, onChoice: (String) -> Unit) {
    val callback by rememberUpdatedState(onChoice)
    var height by remember { mutableIntStateOf(530) }
    val base = url.substringBefore('#')
    val delegate = remember(base) { object : NSObject(), WKNavigationDelegateProtocol {
        override fun webView(webView: WKWebView, decidePolicyForNavigationAction: WKNavigationAction,
                             decisionHandler: (WKNavigationActionPolicy) -> Unit) {
            val action = decidePolicyForNavigationAction
            val target = action.request.URL?.absoluteString.orEmpty()
            val main = action.targetFrame?.mainFrame != false
            if (main && fit) mapContentHeight(target)?.let { height = it }
            if (main && target.substringBefore('?') == "chemtrack-choice://checkpoint") callback(target)
            val allowed = !main || target.substringBefore('#') == base
            decisionHandler(if (allowed) WKNavigationActionPolicy.WKNavigationActionPolicyAllow else WKNavigationActionPolicy.WKNavigationActionPolicyCancel)
        }
    } }
    val view = remember { WKWebView().apply { navigationDelegate = delegate; if (fit) scrollView.scrollEnabled = false } }
    LaunchedEffect(url) { NSURL.URLWithString(url)?.let { view.loadRequest(NSURLRequest.requestWithURL(it)) } }
    UIKitView(factory = { view }, modifier = Modifier.fillMaxWidth().height(height.dp))
    DisposableEffect(view) { onDispose { view.stopLoading(); view.navigationDelegate = null } }
}

@Composable internal actual fun DriverBack(enabled: Boolean, back: () -> Unit) = Unit
