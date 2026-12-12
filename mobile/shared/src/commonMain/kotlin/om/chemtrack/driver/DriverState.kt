package om.chemtrack.driver

import androidx.compose.runtime.*
import kotlinx.coroutines.CancellationException
import kotlin.uuid.Uuid

internal enum class Notice { Credentials, DriverOnly, SessionEnded, Rejected, Conflict, Network, LocationUnavailable, StorageUnavailable, Saved, PasswordChanged }

internal class DriverState(private val origin: String) {
    private var api = DriverApi(origin)
    var authenticated by mutableStateOf(false)
        private set
    var busy by mutableStateOf(false)
        private set
    var trips by mutableStateOf(emptyList<Trip>())
        private set
    var notice by mutableStateOf<Notice?>(null)
    var selected by mutableStateOf<Trip?>(null)
        private set
    var profile by mutableStateOf<Profile?>(null)
        private set
    private var reportDraft: Pair<String, String>? = null

    var trackingTrip by mutableStateOf<String?>(null)
        private set
    var trackingNetworkError by mutableStateOf(false)
    fun toggleTracking(trip: Trip) {
        if (trackingTrip == trip.id) stopTracking()
        else if (trip.status == "started" && selected?.id == trip.id) {
            stopTracking()
            trackingTrip = trip.id
        }
    }
    fun stopTracking(reason: Notice? = null) {
        trackingTrip = null
        trackingNetworkError = false
        notice = reason
    }
    suspend fun sendLocation(id: String, message: PhoneMessage) = api.sendLocation(id, message)

    fun select(trip: Trip?) {
        if (trip != null && trip.id == trackingTrip && trip.status != "started") stopTracking()
        selected = trip
        reportDraft = null
        notice = null
    }

    suspend fun login(username: String, password: String) = perform {
        api.login(username, password)
        try {
            trips = api.trips()
            profile = api.profile()
            authenticated = true
        } catch (e: Exception) {
            try { api.logout() } finally { reset() }
            throw e
        }
    }

    suspend fun refresh() = perform {
        trips = api.trips()
        if (trackingTrip != null && trips.none { it.id == trackingTrip && it.status == "started" }) stopTracking()
    }

    suspend fun open(id: String) = perform { select(api.detail(id)) }

    private suspend fun reloadTrip(id: String) {
        val updated = api.detail(id)
        if (updated.id == trackingTrip && updated.status != "started") stopTracking()
        selected = updated
        trips = trips.map { if (it.id == id) updated else it }
    }

    suspend fun advance(kind: String, name: String? = null, location: Location? = null,
                        checklist: DepartureChecklist? = null, reason: String? = null) = perform {
        val trip = checkNotNull(selected)
        try {
            api.progress(trip, kind, name, location, checklist, reason)
        } catch (e: ApiFailure) {
            if (e.status == 409) reloadTrip(trip.id)
            throw e
        }
        reloadTrip(trip.id)
        notice = Notice.Saved
    }

    suspend fun report(description: String) = perform {
        val id = checkNotNull(selected).id
        val draft = reportDraft?.takeIf { it.first == description } ?: (description to Uuid.random().toString())
        reportDraft = draft
        api.report(id, draft.second, description)
        reloadTrip(id)
        reportDraft = null
        notice = Notice.Saved
    }

    suspend fun password(current: String, new: String) = perform {
        api.password(current, new)
        reset()
        notice = Notice.PasswordChanged
    }

    suspend fun gps(id: String) = api.gps(id)

    suspend fun logout() = perform {
        try { api.logout() } finally { reset() }
    }

    fun endExpiredSession() {
        reset()
        notice = Notice.SessionEnded
    }

    private fun reset() {
        api.close()
        api = DriverApi(origin)
        stopTracking()
        authenticated = false
        profile = null
        trips = emptyList()
        select(null)
    }

    private suspend fun perform(action: suspend () -> Unit) {
        if (busy) return
        busy = true
        notice = null
        try {
            action()
        } catch (e: CancellationException) {
            throw e
        } catch (e: ApiFailure) {
            notice = when {
                e.status == 401 && authenticated -> { reset(); Notice.SessionEnded }
                e.status == 401 -> Notice.Credentials
                e.status == 403 && !authenticated -> Notice.DriverOnly
                e.status == 409 -> Notice.Conflict
                else -> Notice.Rejected
            }
        } catch (_: Exception) {
            notice = Notice.Network
        } finally {
            busy = false
        }
    }

    fun close() = api.close()
}
