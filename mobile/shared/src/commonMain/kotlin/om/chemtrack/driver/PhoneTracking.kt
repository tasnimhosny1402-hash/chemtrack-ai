package om.chemtrack.driver

import androidx.compose.runtime.*
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.conflate
import kotlinx.serialization.Serializable
import kotlin.time.Clock
import kotlin.time.Instant
import kotlin.uuid.Uuid

internal data class PhoneFix(val lat: Double, val lng: Double, val timeMs: Long)
@Serializable internal data class PhoneMessage(val lat: Double, val lng: Double, val captured_at: String,
    val message_id: String = Uuid.random().toString())

@Composable internal expect fun rememberPhoneFixes(onDenied: () -> Unit): Flow<PhoneFix>?

@Composable internal fun PhoneTracking(state: DriverState, tripId: String) {
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val fixes = rememberPhoneFixes { state.stopTracking(Notice.LocationUnavailable) } ?: return
    LaunchedEffect(tripId, fixes, lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            try {
                val resumedAt = Clock.System.now().toEpochMilliseconds()
                var lastSent = 0L
                fixes.conflate().collect { fix ->
                    if (state.trackingTrip != tripId || fix.timeMs < resumedAt || fix.timeMs < lastSent + 5000 ||
                        Clock.System.now().toEpochMilliseconds() - fix.timeMs !in 0..60_000) return@collect
                    val message = PhoneMessage(fix.lat, fix.lng, Instant.fromEpochMilliseconds(fix.timeMs).toString())
                    while (state.trackingTrip == tripId) {
                        try {
                            state.sendLocation(tripId, message)
                            lastSent = fix.timeMs
                            state.trackingNetworkError = false
                            break
                        } catch (e: CancellationException) { throw e }
                        catch (e: ApiFailure) {
                            if (e.status == 401) { state.endExpiredSession(); return@collect }
                            if (e.status in 400..499 && e.status != 429) {
                                state.stopTracking(Notice.Rejected)
                                return@collect
                            }
                        } catch (_: Exception) { /* Retry transient transport failures while visible. */ }
                        state.trackingNetworkError = true
                        delay(5000)
                        if (Clock.System.now().toEpochMilliseconds() - fix.timeMs > 60_000) break
                    }
                }
            } catch (e: CancellationException) { throw e }
            catch (_: Exception) { state.stopTracking(Notice.LocationUnavailable) }
        }
    }
}
