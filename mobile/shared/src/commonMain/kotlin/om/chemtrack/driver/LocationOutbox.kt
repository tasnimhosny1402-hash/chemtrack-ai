package om.chemtrack.driver

import androidx.compose.runtime.Composable
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okio.FileSystem
import okio.Path
import okio.Path.Companion.toPath
import okio.ByteString.Companion.encodeUtf8

@Composable internal expect fun locationStorageDirectory(): String

@Serializable internal data class QueuedLocation(val tripId: String, val message: PhoneMessage)

internal class LocationOutbox(root: String, origin: String, account: String) {
    private val directory = root.toPath() / origin.encodeUtf8().sha256().hex() / account
    private val fs = FileSystem.SYSTEM

    suspend fun save(tripId: String, message: PhoneMessage, capturedMillis: Long) = withContext(Dispatchers.Default) {
        fs.createDirectories(directory)
        val name = "$capturedMillis-${message.message_id}"
        val temporary = directory / "$name.tmp"
        fs.write(temporary) { writeUtf8(Json.encodeToString(QueuedLocation(tripId, message))) }
        fs.atomicMove(temporary, directory / "$name.json")
    }

    suspend fun pending(): List<Path> = withContext(Dispatchers.Default) {
        if (!fs.exists(directory)) emptyList() else fs.list(directory).filter { it.name.endsWith(".json") }
    }

    suspend fun read(file: Path): QueuedLocation = withContext(Dispatchers.Default) {
        fs.read(file) { Json.decodeFromString(readUtf8()) }
    }

    suspend fun acknowledge(file: Path) = withContext(Dispatchers.Default) { fs.delete(file) }

    suspend fun reject(file: Path) = withContext(Dispatchers.Default) {
        fs.atomicMove(file, directory / (file.name + ".rejected"))
    }
}
