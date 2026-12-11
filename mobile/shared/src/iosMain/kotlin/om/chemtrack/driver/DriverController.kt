package om.chemtrack.driver

import androidx.compose.ui.window.ComposeUIViewController
import io.ktor.client.HttpClient
import io.ktor.client.engine.darwin.Darwin
import io.ktor.client.plugins.cookies.HttpCookies
import platform.UIKit.UIViewController

internal actual fun sessionClient() = HttpClient(Darwin) {
    followRedirects = false
    engine {
        configureSession {
            HTTPShouldSetCookies = false
            HTTPCookieStorage = null
            URLCache = null
        }
    }
    install(HttpCookies)
}

fun driverController(localPilot: Boolean): UIViewController = ComposeUIViewController {
    DriverApp(if (localPilot) "https://127.0.0.1:18092" else serviceOrigin, localPilot)
}
