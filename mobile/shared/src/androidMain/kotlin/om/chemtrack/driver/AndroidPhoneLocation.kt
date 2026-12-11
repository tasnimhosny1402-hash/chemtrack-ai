package om.chemtrack.driver

import android.Manifest.permission.ACCESS_COARSE_LOCATION
import android.Manifest.permission.ACCESS_FINE_LOCATION
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Looper
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow

@Composable internal actual fun rememberPhoneFixes(onDenied: () -> Unit): Flow<PhoneFix>? {
    val context = LocalContext.current
    fun granted(permission: String) = context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED
    var allowed by remember { mutableStateOf(granted(ACCESS_COARSE_LOCATION) || granted(ACCESS_FINE_LOCATION)) }
    val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        allowed = granted(ACCESS_COARSE_LOCATION) || granted(ACCESS_FINE_LOCATION)
        if (!allowed) onDenied()
    }
    LaunchedEffect(Unit) {
        if (!allowed) launcher.launch(arrayOf(ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION))
    }
    if (!allowed) return null
    return remember(context) {
        callbackFlow {
            val manager = context.getSystemService(LocationManager::class.java)
            val providers = listOf(LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER).filter {
                manager.isProviderEnabled(it) && (it != LocationManager.GPS_PROVIDER || granted(ACCESS_FINE_LOCATION))
            }
            check(providers.isNotEmpty())
            val listener = object : LocationListener {
                override fun onLocationChanged(location: Location) {
                    trySend(PhoneFix(location.latitude, location.longitude, location.time))
                }
                override fun onProviderDisabled(provider: String) {
                    if (providers.none(manager::isProviderEnabled)) close(IllegalStateException("Location disabled"))
                }
                override fun onProviderEnabled(provider: String) = Unit
                @Deprecated("Legacy callback")
                override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit
            }
            try {
                providers.forEach { manager.requestLocationUpdates(it, 5000L, 0f, listener, Looper.getMainLooper()) }
                awaitClose()
            } finally { manager.removeUpdates(listener) }
        }
    }
}

@Composable internal actual fun locationStorageDirectory(): String =
    LocalContext.current.noBackupFilesDir.resolve("phone-locations").absolutePath
