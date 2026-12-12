package om.chemtrack.driver

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.launch
import om.chemtrack.driver.resources.*

internal enum class Page { Trips, Profile, Detail, Checkpoint, Incident }

@Composable
fun DriverApp(origin: String, localPilot: Boolean) {
    val state = remember(origin) { DriverState(origin) }
    DisposableEffect(state) { onDispose { state.close() } }
    var ar by rememberSaveable { mutableStateOf(false) }
    val systemDark = isSystemInDarkTheme()
    var dark by rememberSaveable { mutableStateOf(systemDark) }
    var page by remember(state.authenticated) { mutableStateOf(Page.Trips) }
    val scope = rememberCoroutineScope()
    val t: Words = { arabic, english -> if (ar) arabic else english }
    val go: (Page) -> Unit = { next ->
        state.notice = null
        if (next == Page.Trips || next == Page.Profile) state.select(null)
        page = next
    }
    val back = {
        go(if (page == Page.Detail || page == Page.Profile) Page.Trips else Page.Detail)
    }
    DriverBack(state.authenticated && page != Page.Trips && !state.busy, back)
    CompositionLocalProvider(LocalLayoutDirection provides if (ar) LayoutDirection.Rtl else LayoutDirection.Ltr) {
        BrandTheme(dark) {
            if (!state.authenticated) {
                LoginScreen(state, t, dark, { ar = !ar }, { dark = !dark })
                return@BrandTheme
            }
            val directory = locationStorageDirectory()
            val account = checkNotNull(state.profile).id
            val queue = remember(origin, account) { LocationOutbox(directory, origin, account) }
            val wake = remember(queue) { Channel<Unit>(Channel.CONFLATED) }
            SyncPhoneLocations(state, queue, wake)
            state.trackingTrip?.let { id -> key(id) { PhoneTracking(state, id, queue, wake) } }
            Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background, contentColor = MaterialTheme.colorScheme.onSurface) {
                Column(Modifier.fillMaxSize().imePadding()) {
                    BrandHeader(t, { ar = !ar }, dark) { dark = !dark }
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    if (state.trackingTrip != null && (page != Page.Detail || state.selected?.id != state.trackingTrip)) {
                        val palette = MaterialTheme.colorScheme
                        TextButton({ state.stopTracking() }, Modifier.fillMaxWidth(),
                            colors = ButtonDefaults.textButtonColors(containerColor = palette.secondary, contentColor = palette.onSecondary)) {
                            ActionText(Res.drawable.ic_signal, t("إيقاف مشاركة الموقع", "Stop sharing location"))
                        }
                    }
                    key(page, state.authenticated) {
                        Column(Modifier.weight(1f).fillMaxWidth()
                            .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal))
                            .verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 16.dp),
                            verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            if (page == Page.Checkpoint || page == Page.Incident) {
                                TextButton(back, enabled = !state.busy) { Text(t("تفاصيل الرحلة", "Trip details")) }
                            }
                            when (page) {
                                Page.Trips -> TripList(state, ar, t) { id ->
                                    scope.launch { state.open(id); if (state.selected != null) go(Page.Detail) }
                                }
                                Page.Profile -> ProfileScreen(state, t)
                                else -> state.selected?.let { trip ->
                                    when (page) {
                                        Page.Detail -> TripDetail(state, trip, ar, dark, localPilot, t, go, back)
                                        Page.Checkpoint -> CheckpointScreen(state, trip, ar, dark, localPilot, t) { page = Page.Detail }
                                        Page.Incident -> IncidentScreen(state, t) { page = Page.Detail }
                                        else -> Unit
                                    }
                                }
                            }
                            if (state.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
                            state.notice?.let { Feedback(it, t) }
                        }
                    }
                    HorizontalDivider()
                    NavigationBar(containerColor = MaterialTheme.colorScheme.surface,
                        windowInsets = WindowInsets.safeDrawing.only(WindowInsetsSides.Horizontal + WindowInsetsSides.Bottom)) {
                        NavigationBarItem(selected = page != Page.Profile, onClick = { go(Page.Trips) }, enabled = !state.busy,
                            icon = { Glyph(Res.drawable.ic_route) }, label = { Text(t("رحلاتي", "My trips")) })
                        NavigationBarItem(selected = page == Page.Profile, onClick = { go(Page.Profile) }, enabled = !state.busy,
                            icon = { Glyph(Res.drawable.ic_user) }, label = { Text(t("الملف الشخصي", "Profile")) })
                    }
                }
            }
        }
    }
}

@Composable internal fun Feedback(notice: Notice, t: Words) {
    val message = when (notice) {
        Notice.Saved -> t("تم الحفظ.", "Saved.")
        Notice.PasswordChanged -> t("تم تغيير كلمة المرور. سجّل دخولك مجددًا.", "Password updated. Sign in again.")
        Notice.StorageUnavailable -> t("تعذّر حفظ الموقع على الهاتف.", "Cannot save the location on this phone.")
        Notice.LocationUnavailable -> t("الموقع غير متاح. تحقق من إذن الموقع وإعدادات الهاتف.", "Location unavailable. Check phone settings and permission.")
        Notice.Network -> t("تعذّر الاتصال بالخادم. أعد المحاولة.", "Server unavailable. Please retry.")
        Notice.Credentials -> t("تحقق من بيانات الدخول.", "Check your sign-in details.")
        Notice.DriverOnly -> t("يتطلب التطبيق حساب سائق.", "A driver account is required.")
        Notice.SessionEnded -> t("انتهت الجلسة. سجّل دخولك مجددًا.", "Session expired. Sign in again.")
        Notice.Conflict -> t("حدّث الرحلة وتحقق من حالتها.", "Refresh and check the trip status.")
        Notice.Rejected -> t("تعذّر تنفيذ الطلب. تحقق من بياناتك.", "Request rejected. Check the supplied details.")
    }
    Text(message, color = if (notice in setOf(Notice.Saved, Notice.PasswordChanged))
        MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.error)
}

@Composable internal expect fun DriverBack(enabled: Boolean, back: () -> Unit)
