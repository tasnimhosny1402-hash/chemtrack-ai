package om.chemtrack.driver

import androidx.compose.runtime.*
import androidx.compose.material3.Text
import io.ktor.http.*
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.serialization.json.*

internal data class Pick(val point: Location, val label: String?)
@Composable internal expect fun HostedMap(url: String, fit: Boolean, onChoice: (String) -> Unit)

internal fun mapContentHeight(target: String): Int? =
    target.takeIf { it.startsWith("chemtrack-layout://height/") }
        ?.substringAfterLast('/')?.toIntOrNull()?.takeIf { it in 1..8192 }

internal fun choice(url: String): Pick? {
    val params = Url(url).parameters
    val lat = params["lat"]?.toDoubleOrNull()?.takeIf { it in -90.0..90.0 } ?: return null
    val lng = params["lng"]?.toDoubleOrNull()?.takeIf { it in -180.0..180.0 } ?: return null
    return Pick(Location(lat, lng), params["label"]?.take(120))
}

@Composable internal fun TripMapScreen(state: DriverState, trip: Trip, localPilot: Boolean, ar: Boolean,
                                      dark: Boolean, picker: Boolean, initial: Location?, onChoice: (Pick?) -> Unit) {
    val empty = remember { buildJsonObject { put("latest", JsonNull); put("position", JsonNull); put("track", JsonArray(emptyList())) } }
    var gps by remember(trip.id) { mutableStateOf(empty) }
    var failed by remember(trip.id) { mutableStateOf(false) }
    LaunchedEffect(trip.id, picker) {
        do {
            try { gps = state.gps(trip.id); failed = false }
            catch (e: CancellationException) { throw e }
            catch (e: ApiFailure) {
                if (e.status == 401) { state.endExpiredSession(); return@LaunchedEffect }
                gps = empty
                failed = true
            }
            catch (_: Exception) { gps = empty; failed = true }
            if (picker) break
            delay(5000)
        } while (true)
    }
    if (failed) Text(if (ar) "تعذّر تحديث موقع الشاحنة." else "Truck position unavailable.")
    val payload = buildJsonObject {
        put("ar", ar); put("dark", dark); put("picker", picker); put("gps", gps)
        if (initial != null) put("initial", Json.encodeToJsonElement(initial))
        putJsonObject("trip") {
            put("id", trip.id); put("origin", trip.origin); put("status", trip.status)
            put("destination_ar", trip.destination_ar); put("destination_en", trip.destination_en)
            put("maps_browser_key", trip.maps_browser_key); put("events", Json.encodeToJsonElement(trip.events))
        }
    }
    val host = if (localPilot) "http://127.0.0.1:8000" else serviceOrigin
    val path = if (picker) "/mobile-map" else "/mobile-map?fit=1"
    HostedMap("$host$path#" + payload.toString().encodeURLParameter(), fit = !picker) { onChoice(choice(it)) }
}
