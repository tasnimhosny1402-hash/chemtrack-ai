package om.chemtrack.driver

import androidx.compose.foundation.layout.*
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import kotlin.time.Duration.Companion.hours
import kotlin.time.Instant
import kotlinx.coroutines.launch
import om.chemtrack.driver.resources.*

private data class TripAction(
    val label: String,
    val icon: org.jetbrains.compose.resources.DrawableResource,
    val colors: ButtonColors,
    val onClick: () -> Unit
)

private fun originName(key: String, t: Words) = when (key) {
    "sohar_port" -> t("ميناء صحار", "Sohar Port")
    "sohar_free_zone" -> t("المنطقة الحرة بصحار", "Sohar Free Zone")
    else -> key
}
internal fun omanTime(time: String) = (Instant.parse(time) + 4.hours).toString().take(16).replace('T', ' ')

@Composable internal fun TripList(state: DriverState, ar: Boolean, t: Words, open: (String) -> Unit) {
    val scope = rememberCoroutineScope()
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
        Text(t("رحلاتي", "My trips"), style = MaterialTheme.typography.headlineSmall)
        TextButton({ scope.launch { state.refresh() } }, enabled = !state.busy) { ActionText(Res.drawable.ic_refresh, t("تحديث", "Refresh")) }
    }
    if (state.trips.isEmpty()) Text(t("ما عندك رحلات مسندة حاليًا.", "No assigned trips."))
    for (item in state.trips) {
        OutlinedCard(onClick = { open(item.id) }, enabled = !state.busy, modifier = Modifier.fillMaxWidth(), shape = panelShape,
            colors = CardDefaults.outlinedCardColors(containerColor = MaterialTheme.colorScheme.surface)) {
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(item.number, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                    Status(if (item.stopped) "stopped" else item.status, t)
                }
                Text(originName(item.origin, t) + t(" إلى ", " to ") + if (ar) item.warehouseAr else item.warehouseEn)
            }
        }
    }
}

@Composable internal fun TripDetail(state: DriverState, trip: Trip, ar: Boolean, dark: Boolean, localPilot: Boolean,
                                    t: Words, go: (Page) -> Unit, back: () -> Unit) {
    val scope = rememberCoroutineScope()
    var finish by remember { mutableStateOf(false) }
    var stopping by remember(trip.id, trip.version) { mutableStateOf(false) }
    val openStop = trip.events.lastOrNull()?.takeIf { it.kind == "stopped" && it.resumed_at == null }
    Surface(shape = panelShape, modifier = Modifier.fillMaxWidth(), color = MaterialTheme.colorScheme.primaryContainer,
        contentColor = MaterialTheme.colorScheme.onPrimaryContainer) {
        Column(Modifier.padding(horizontal = 14.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                TextButton(back, enabled = !state.busy, contentPadding = PaddingValues(horizontal = 4.dp)) {
                    Text(t("الرجوع إلى رحلاتي", "Back to my trips"))
                }
                IconButton({ scope.launch { state.open(trip.id) } }, enabled = !state.busy) {
                    Glyph(Res.drawable.ic_refresh, t("تحديث تفاصيل الرحلة", "Refresh trip details"))
                }
            }
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(trip.number, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Status(if (openStop != null) "stopped" else trip.status, t)
            }
            Text(originName(trip.origin, t) + t(" إلى ", " to ") + if (ar) trip.warehouseAr else trip.warehouseEn,
                style = MaterialTheme.typography.bodyMedium)
            HorizontalDivider(Modifier.padding(vertical = 4.dp))
            FactRow(t("السائق", "Driver"), if (ar) trip.driver_ar else trip.driver_en)
            FactRow(t("المركبة", "Vehicle"), if (ar) trip.vehicleAr else trip.vehicleEn)
            FactRow(t("تصريح النقل", "Transport permit"), trip.permit_number)
            if (trip.approved_route == null) {
                FactRow(t("المسار المعتمد", "Approved route"), t("غير مسجّل في التصريح", "Not recorded on permit"))
            }
            (if (ar) trip.material_ar else trip.material_en)?.let { FactRow(t("المادة", "Material"), it) }
        }
    }
    trip.approved_route?.let { route ->
        Panel {
            Text(t("المسار المعتمد بالتصريح", "Approved permit route"),
                style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.secondary)
            Text(route.description)
            if (route.checkpoints.isNotEmpty()) {
                var expanded by remember(trip.id) { mutableStateOf(false) }
                TextButton(onClick = { expanded = !expanded }) {
                    Text(t("نقاط المرور", "Checkpoints") + " (" + route.checkpoints.size + ")" + if (expanded) " ▴" else " ▾")
                }
                if (expanded) route.checkpoints.forEachIndexed { index, point -> FactRow((index + 1).toString(), point) }
            }
        }
    }
    if (trip.status == "assigned") {
        val issues = trip.checks.filterValues { it != "current" }
        if (issues.isNotEmpty()) {
            Text(t("راجع الناقل قبل الانطلاق", "Contact the carrier before departure"),
                fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.error)
            issues.forEach { (key, value) ->
                val label = when (key) {
                    "license" -> t("رخصة القيادة", "Driving license")
                    "certificate" -> t("شهادة السائق", "Driver certificate")
                    "eligibility" -> t("أهلية نقل المادة", "Material eligibility")
                    "vehicle" -> t("تسجيل المركبة", "Vehicle registration")
                    "capacity" -> t("سعة المركبة", "Vehicle capacity")
                    "carrier" -> t("ترخيص الناقل", "Carrier license")
                    "permit" -> t("تصريح النقل", "Transport permit")
                    else -> t("ربط السائق", "Driver link")
                }
                Text(label + " · " + when (value) {
                    "expired" -> t("منتهية", "Expired")
                    "insufficient" -> t("غير كافية", "Insufficient")
                    else -> t("غير متوفرة", "Missing")
                }, style = MaterialTheme.typography.bodyMedium)
            }
        }
        if (issues.isEmpty()) DeparturePanel(trip, t, state.busy) { checklist ->
            scope.launch { state.advance("started", checklist = checklist) }
        }
    }
    if (trip.status == "started") {
        val mayReport = state.profile?.permissions?.contains("incident.report") == true
        val palette = MaterialTheme.colorScheme
        if (openStop != null) StopRecord(openStop, t)
        if (stopping && openStop == null) StopDialog(t, state.busy, { stopping = false }) { reason ->
            scope.launch {
                state.advance("stopped", reason = reason)
                stopping = false
            }
        }
        val actions = buildList {
            if (openStop == null) add(TripAction(t("تسجيل نقطة مرور", "Record checkpoint"), Res.drawable.ic_pin,
                ButtonDefaults.buttonColors()) { go(Page.Checkpoint) })
            if (mayReport) add(TripAction(t("إبلاغ عن حادث", "Report an incident"), Res.drawable.ic_alert,
                ButtonDefaults.buttonColors(palette.errorContainer, palette.onErrorContainer)) { go(Page.Incident) })
            val sharing = state.trackingTrip == trip.id
            add(TripAction(if (sharing) t("إيقاف مشاركة الموقع", "Stop sharing location") else t("مشاركة موقعي", "Share my location"),
                Res.drawable.ic_signal,
                if (sharing) ButtonDefaults.buttonColors(palette.secondary, palette.onSecondary)
                else ButtonDefaults.buttonColors(palette.outlineVariant, palette.onSurface)) { state.toggleTracking(trip) })
            if (openStop == null) add(TripAction(t("بدء توقف", "Record stop"), Res.drawable.ic_pause,
                ButtonDefaults.buttonColors(palette.tertiaryContainer, palette.onTertiaryContainer)) { stopping = true })
            else add(TripAction(t("استئناف الرحلة", "Resume trip"), Res.drawable.ic_play,
                ButtonDefaults.buttonColors(palette.secondary, palette.onSecondary)) { scope.launch { state.advance("resumed") } })
            if (openStop == null) add(TripAction(t("إنهاء الرحلة", "End trip"), Res.drawable.ic_flag,
                ButtonDefaults.buttonColors(palette.secondaryContainer, palette.onSecondaryContainer)) { finish = true })
        }
        BoxWithConstraints(Modifier.fillMaxWidth()) {
            val columns = if (maxWidth / LocalDensity.current.fontScale >= 300.dp) 2 else 1
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                for (row in actions.chunked(columns)) {
                    Row(Modifier.fillMaxWidth().height(IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        for (action in row) {
                            Button(action.onClick, Modifier.weight(1f).fillMaxHeight().heightIn(min = 50.dp),
                                enabled = !state.busy, shape = panelShape, colors = action.colors,
                                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)) {
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically) {
                                    Glyph(action.icon)
                                    Text(action.label)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    if (state.trackingTrip == trip.id && state.trackingNetworkError) Text(t("النقاط محفوظة على الهاتف بانتظار الاتصال.", "Locations saved on phone, waiting for connection."))
    if (trip.maps_browser_key.isNotBlank()) TripMapScreen(state, trip, localPilot, ar, dark, false, null) {}
    if (trip.events.isNotEmpty()) Panel {
        Text(t("سجل الرحلة", "Trip history"), style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.secondary)
        val history = if (openStop == null) trip.events else trip.events.dropLast(1)
        for ((index, event) in history.asReversed().withIndex()) {
            if (index > 0) HorizontalDivider()
            if (event.kind == "stopped") {
                StopRecord(event, t)
                continue
            }
            val label = when (event.kind) {
                "assigned" -> t("إسناد الرحلة", "Trip assigned")
                "started" -> t("بدء الرحلة", "Trip started")
                "completed" -> t("إنهاء الرحلة", "Trip completed")
                else -> t("نقطة مرور", "Checkpoint")
            }
            Column {
                Text(label + (event.checkpoint?.let { " · $it" } ?: ""), style = MaterialTheme.typography.bodyLarge,
                    fontWeight = FontWeight.SemiBold)
                Text(omanTime(event.recorded_at) + t(" بتوقيت عُمان", " Oman time"), style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
                event.checklist?.let { DepartureSummary(it, t) }
                if (event.latitude != null) Text("${event.latitude}, ${event.longitude}", style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
    if (trip.incidents.isNotEmpty()) Panel {
        Text(t("بلاغاتي عن الرحلة", "My trip incidents"), style = MaterialTheme.typography.titleMedium,
            color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.Bold)
        for ((index, incident) in trip.incidents.withIndex()) {
            if (index > 0) HorizontalDivider()
            Status(incident.status, t)
            Text(incident.description, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.Medium)
            Text(omanTime(incident.reported_at) + t(" بتوقيت عُمان", " Oman time"), style = MaterialTheme.typography.labelMedium)
        }
    }
    if (finish) AlertDialog(onDismissRequest = { finish = false }, title = { Text(t("إنهاء الرحلة؟", "End this trip?")) },
        text = { Text(trip.number) }, confirmButton = { TextButton({ finish = false; scope.launch { state.advance("completed") } }) { Text(t("تأكيد الإنهاء", "Confirm completion")) } },
        dismissButton = { TextButton({ finish = false }) { Text(t("إلغاء", "Cancel")) } })
}

@Composable internal fun CheckpointScreen(state: DriverState, trip: Trip, ar: Boolean, dark: Boolean, localPilot: Boolean, t: Words, done: () -> Unit) {
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    var name by remember { mutableStateOf("") }
    var pick by remember { mutableStateOf<Pick?>(null) }
    var picking by remember { mutableStateOf(false) }
    if (picking) {
        DriverBack(enabled = true) { picking = false }
        TextButton(onClick = { picking = false }) { Text(t("إغلاق الخريطة", "Close map")) }
        TripMapScreen(state, trip, localPilot, ar, dark, true, pick?.point) { result ->
            picking = false
            if (result != null) {
                if (name.isBlank() || name == pick?.label) name = result.label.orEmpty()
                pick = result
            }
        }
        return
    }
    Panel {
        Text(t("تسجيل نقطة مرور", "Record checkpoint"), style = MaterialTheme.typography.titleLarge)
        OutlinedTextField(name, { if (it.length <= 120) name = it }, Modifier.fillMaxWidth(), label = { Text(t("اسم نقطة المرور", "Checkpoint name")) })
        pick?.point?.let { Text("${it.latitude}, ${it.longitude}") }
        if (trip.maps_browser_key.isNotBlank()) {
            TextButton({ picking = true }) { Text(t("اختيار الموقع", "Choose location")) }
            if (pick != null) TextButton({ pick = null }) { Text(t("إزالة الموقع", "Remove location")) }
        }
        Button({ focus.clearFocus(); scope.launch { state.advance("checkpoint", name.trim(), pick?.point); if (state.notice == Notice.Saved) done() } },
            enabled = !state.busy && name.isNotBlank()) { Text(t("حفظ نقطة المرور", "Save checkpoint")) }
    }
}

@Composable internal fun IncidentScreen(state: DriverState, t: Words, done: () -> Unit) {
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    var text by remember { mutableStateOf("") }
    Panel {
        Text(t("إبلاغ عن حادث", "Report an incident"), style = MaterialTheme.typography.titleLarge)
        OutlinedTextField(text, { if (it.length <= 1000) text = it }, Modifier.fillMaxWidth(), minLines = 3, label = { Text(t("وصف الحادث", "Incident description")) })
        Button({ focus.clearFocus(); scope.launch { state.report(text.trim()); if (state.notice == Notice.Saved) done() } }, enabled = !state.busy && text.isNotBlank()) { Text(t("إرسال البلاغ", "Send report")) }
    }
}
