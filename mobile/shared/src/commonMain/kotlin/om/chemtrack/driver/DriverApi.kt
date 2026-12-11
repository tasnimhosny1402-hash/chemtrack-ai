package om.chemtrack.driver

import io.ktor.client.HttpClient
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlin.time.Clock
import kotlin.uuid.Uuid

const val serviceOrigin = "https://chemtrack.optimistgm.xyz"
internal expect fun sessionClient(): HttpClient

@Serializable
internal data class Trip(
    val id: String,
    @SerialName("registration_number") val number: String,
    val origin: String,
    @SerialName("warehouse_ar") val warehouseAr: String,
    @SerialName("warehouse_en") val warehouseEn: String,
    @SerialName("vehicle_ar") val vehicleAr: String,
    @SerialName("vehicle_en") val vehicleEn: String,
    val status: String,
    val version: Int,
    val permit_number: String,
    val driver_ar: String,
    val driver_en: String,
    val destination_ar: String,
    val destination_en: String,
    val maps_browser_key: String = "",
    val events: List<TripEvent> = emptyList(),
    val incidents: List<Incident> = emptyList(),
)

@Serializable internal data class TripEvent(val kind: String, val recorded_at: String, val checkpoint: String?,
    val latitude: Double?, val longitude: Double?)
@Serializable internal data class Incident(val description: String, val status: String, val reported_at: String)
@Serializable internal data class Profile(val username: String, val organization: String, val roles: List<String>, val permissions: List<String>)
@Serializable internal data class Location(val latitude: Double, val longitude: Double)
@Serializable internal data class Progress(val version: Int, val kind: String, val checkpoint: String? = null, val location: Location? = null)

@Serializable
internal data class Fix(val fix: Boolean, val lat: Double, val lng: Double)

@Serializable
internal data class GpsMessage(
    val device_id: String,
    val gps: Fix,
    val message_id: String = Uuid.random().toString(),
    val captured_at: String = Clock.System.now().toString(),
    val schema_version: Int = 1,
    val type: String = "gps.fix",
)

internal class ApiFailure(val status: Int) : Exception()

/** One client and an in-memory cookie jar per signed-in session. */
internal class DriverApi(private val origin: String) {
    private val client = sessionClient()
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

    private suspend fun checked(response: HttpResponse): String {
        val body = response.bodyAsText()
        if (!response.status.isSuccess()) throw ApiFailure(response.status.value)
        return body
    }

    suspend fun login(username: String, password: String) {
        checked(client.post("$origin/api/auth/login") {
            header("X-ChemTrack-Request", "1")
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(mapOf("username" to username, "password" to password)))
        })
    }

    suspend fun trips(): List<Trip> =
        json.decodeFromString(checked(client.get("$origin/api/transport/trips")))

    suspend fun profile(): Profile = json.decodeFromString(checked(client.get("$origin/api/me")))
    suspend fun detail(id: String): Trip = json.decodeFromString(checked(client.get("$origin/api/transport/trips/$id")))
    suspend fun gps(id: String): kotlinx.serialization.json.JsonObject =
        json.decodeFromString(checked(client.get("$origin/api/transport/trips/$id/gps")))

    private suspend fun post(path: String, body: String) {
        checked(client.post("$origin/api/$path") {
            header("X-ChemTrack-Request", "1")
            contentType(ContentType.Application.Json)
            setBody(body)
        })
    }

    suspend fun progress(trip: Trip, kind: String, checkpoint: String?, location: Location?) =
        post("transport/trips/${trip.id}/events", json.encodeToString(Progress(trip.version, kind, checkpoint, location)))

    suspend fun report(id: String, requestId: String, description: String) =
        post("transport/trips/$id/incidents", json.encodeToString(mapOf("request_id" to requestId, "description" to description)))

    suspend fun password(current: String, new: String) =
        post("auth/password", json.encodeToString(mapOf("current_password" to current, "new_password" to new)))

    suspend fun relaySample(trip: Trip, token: String, message: GpsMessage) {
        checked(client.post("$origin/api/telemetry/gps") {
            header("X-ChemTrack-Request", "1")
            header("X-ChemTrack-Device-Token", token)
            header("X-ChemTrack-Simulated-Trip", trip.id)
            contentType(ContentType.Application.Json)
            setBody(json.encodeToString(message))
        })
    }

    suspend fun logout() {
        checked(client.post("$origin/api/auth/logout") { header("X-ChemTrack-Request", "1") })
    }

    fun close() = client.close()
}
