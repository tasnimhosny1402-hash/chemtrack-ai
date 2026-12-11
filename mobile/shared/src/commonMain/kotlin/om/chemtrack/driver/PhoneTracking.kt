package om.chemtrack.driver

import androidx.compose.runtime.*
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.channels.Channel
import okio.IOException
import kotlinx.serialization.Serializable
import kotlin.time.Clock
import kotlin.time.Instant
import kotlin.uuid.Uuid

internal data class PhoneFix(val lat: Double, val lng: Double, val timeMs: Long)
@Serializable internal data class PhoneMessage(val lat: Double, val lng: Double, val captured_at: String,
    val message_id: String = Uuid.random().toString())

@Composable internal expect fun rememberPhoneFixes(onDenied: () -> Unit): Flow<PhoneFix>?

@Composable internal fun PhoneTracking(state: DriverState, tripId: String, queue: LocationOutbox, wake: Channel<Unit>) {
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    val fixes = rememberPhoneFixes { state.stopTracking(Notice.LocationUnavailable) } ?: return
    LaunchedEffect(tripId, fixes, lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            try {
                val resumedAt = Clock.System.now().toEpochMilliseconds()
                var lastSaved = 0L
                fixes.collect { fix ->
                    if (state.trackingTrip != tripId || fix.timeMs < resumedAt || fix.timeMs < lastSaved + 5000 ||
                        Clock.System.now().toEpochMilliseconds() - fix.timeMs !in 0..60_000) return@collect
                    val message = PhoneMessage(fix.lat, fix.lng, Instant.fromEpochMilliseconds(fix.timeMs).toString())
                    queue.save(tripId, message, fix.timeMs)
                    lastSaved = fix.timeMs
                    wake.trySend(Unit)
                }
            } catch (e: CancellationException) { throw e }
            catch (_: IOException) { state.stopTracking(Notice.StorageUnavailable) }
            catch (_: Exception) { state.stopTracking(Notice.LocationUnavailable) }
        }
    }
}


@Composable internal fun SyncPhoneLocations(state: DriverState, queue: LocationOutbox, wake: Channel<Unit>) {
    val lifecycle = LocalLifecycleOwner.current.lifecycle
    LaunchedEffect(queue, lifecycle) {
        lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            while (state.authenticated) {
                try {
                    for (file in queue.pending()) {
                        val entry = queue.read(file)
                        try {
                            state.sendLocation(entry.tripId, entry.message)
                        } catch (e: CancellationException) { throw e }
                        catch (e: ApiFailure) {
                            if (e.status == 401) { state.endExpiredSession(); return@repeatOnLifecycle }
                            if (e.status !in 400..499 || e.status in listOf(408, 429)) throw e
                            queue.reject(file)
                            if (state.trackingTrip == entry.tripId) state.stopTracking(Notice.Rejected)
                            else state.notice = Notice.Rejected
                            continue
                        }
                        queue.acknowledge(file)
                    }
                    state.trackingNetworkError = false
                    wake.receive()
                } catch (e: CancellationException) { throw e }
                catch (_: Exception) {
                    state.trackingNetworkError = true
                    delay(3000)
                }
            }
        }
    }
}
