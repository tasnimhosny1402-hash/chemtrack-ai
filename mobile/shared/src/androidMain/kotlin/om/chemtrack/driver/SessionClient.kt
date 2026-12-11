package om.chemtrack.driver

import io.ktor.client.HttpClient
import io.ktor.client.engine.okhttp.OkHttp
import io.ktor.client.plugins.cookies.HttpCookies

internal actual fun sessionClient() = HttpClient(OkHttp) {
    followRedirects = false
    install(HttpCookies)
}
