package om.chemtrack.driver

import androidx.compose.runtime.*
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.useContents
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import platform.CoreLocation.*
import platform.Foundation.*
import platform.darwin.NSObject

@OptIn(ExperimentalForeignApi::class)
@Composable internal actual fun rememberPhoneFixes(onDenied: () -> Unit): Flow<PhoneFix>? = remember {
    callbackFlow {
        val manager = CLLocationManager()
        val delegate = object : NSObject(), CLLocationManagerDelegateProtocol {
            fun authorize() {
                when (manager.authorizationStatus) {
                    kCLAuthorizationStatusNotDetermined -> manager.requestWhenInUseAuthorization()
                    kCLAuthorizationStatusAuthorizedWhenInUse, kCLAuthorizationStatusAuthorizedAlways ->
                        manager.startUpdatingLocation()
                    else -> close(IllegalStateException("Location unavailable"))
                }
            }
            override fun locationManagerDidChangeAuthorization(manager: CLLocationManager) = authorize()
            override fun locationManager(manager: CLLocationManager, didUpdateLocations: List<*>) {
                val fix = didUpdateLocations.lastOrNull() as? CLLocation ?: return
                if (fix.horizontalAccuracy < 0) return
                fix.coordinate.useContents {
                    trySend(PhoneFix(latitude, longitude, (fix.timestamp.timeIntervalSince1970 * 1000).toLong()))
                }
            }
            override fun locationManager(manager: CLLocationManager, didFailWithError: NSError) {
                if (didFailWithError.code != kCLErrorLocationUnknown.toLong()) close(IllegalStateException("Location unavailable"))
            }
        }
        manager.desiredAccuracy = kCLLocationAccuracyBest
        manager.delegate = delegate
        delegate.authorize()
        awaitClose {
            manager.stopUpdatingLocation()
            if (manager.delegate === delegate) manager.delegate = null
        }
    }
}

@OptIn(ExperimentalForeignApi::class)
@Composable internal actual fun locationStorageDirectory(): String = remember {
    val manager = NSFileManager.defaultManager
    val support = manager.URLForDirectory(NSApplicationSupportDirectory, NSUserDomainMask, null, true, null)!!
    val folder = support.URLByAppendingPathComponent("phone-locations", true)!!
    check(manager.createDirectoryAtURL(folder, true, null, null))
    check(folder.setResourceValue(true, NSURLIsExcludedFromBackupKey, null))
    folder.path!!
}
