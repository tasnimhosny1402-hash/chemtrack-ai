package om.chemtrack.driver

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.unit.dp
import kotlin.time.Duration.Companion.hours
import kotlin.time.Instant
import kotlinx.coroutines.launch
import om.chemtrack.driver.resources.*

private fun originName(key: String, t: Words) = when (key) {
    "sohar_port" -> t("ميناء صحار", "Sohar Port")
    "sohar_free_zone" -> t("المنطقة الحرة بصحار", "Sohar Free Zone")
    else -> key
}
private fun omanTime(time: String) = (Instant.parse(time) + 4.hours).toString().take(16).replace('T', ' ')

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
                    Text(item.number, style = MaterialTheme.typography.titleMedium)
                    Status(item.status, t)
                }
                Text(originName(item.origin, t) + t(" إلى ", " to ") + if (ar) item.warehouseAr else item.warehouseEn)
            }
        }
    }
}

@Composable internal fun TripDetail(state: DriverState, trip: Trip, ar: Boolean, dark: Boolean, localPilot: Boolean, t: Words, go: (Page) -> Unit) {
    val scope = rememberCoroutineScope()
    var finish by remember { mutableStateOf(false) }
    Panel {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text(trip.number, style = MaterialTheme.typography.titleLarge)
            Status(trip.status, t)
        }
        Fact(t("من", "Origin"), originName(trip.origin, t))
        Fact(t("إلى", "Destination"), if (ar) trip.warehouseAr else trip.warehouseEn)
        HorizontalDivider()
        Fact(t("السائق", "Driver"), if (ar) trip.driver_ar else trip.driver_en)
        Fact(t("المركبة", "Vehicle"), if (ar) trip.vehicleAr else trip.vehicleEn)
        Fact(t("تصريح النقل", "Transport permit"), trip.permit_number)
        TextButton({ scope.launch { state.open(trip.id) } }, enabled = !state.busy) { Text(t("تحديث تفاصيل الرحلة", "Refresh trip details")) }
    }
    if (trip.status == "assigned") Button({ scope.launch { state.advance("started") } }, enabled = !state.busy) { ActionText(Res.drawable.ic_play, t("بدء الرحلة", "Start trip")) }
    if (trip.status == "started") {
        Panel {
            Button({ go(Page.Checkpoint) }, enabled = !state.busy, modifier = Modifier.fillMaxWidth()) { ActionText(Res.drawable.ic_pin, t("تسجيل نقطة مرور", "Record checkpoint")) }
            if (state.profile?.permissions?.contains("incident.report") == true)
                OutlinedButton({ go(Page.Incident) }, enabled = !state.busy, modifier = Modifier.fillMaxWidth()) { ActionText(Res.drawable.ic_alert, t("إبلاغ عن حادث", "Report an incident")) }
            if (localPilot) TextButton({ go(Page.Sample) }, enabled = !state.busy) { ActionText(Res.drawable.ic_signal, t("تجربة جهاز GPS", "GPS relay test")) }
            TextButton({ finish = true }, enabled = !state.busy) { ActionText(Res.drawable.ic_flag, t("إنهاء الرحلة", "End trip")) }
        }
    }
    if (trip.maps_browser_key.isNotBlank()) TripMapScreen(state, trip, localPilot, ar, dark, false, null) {}
    if (trip.events.isNotEmpty()) Panel {
        Text(t("سجل الرحلة", "Trip history"), style = MaterialTheme.typography.titleMedium)
        for (event in trip.events.asReversed()) {
            val label = when (event.kind) {
                "assigned" -> t("إسناد الرحلة", "Trip assigned")
                "started" -> t("بدء الرحلة", "Trip started")
                "completed" -> t("إنهاء الرحلة", "Trip completed")
                else -> t("نقطة مرور", "Checkpoint")
            }
            Fact(label + (event.checkpoint?.let { " · $it" } ?: ""), omanTime(event.recorded_at) + t(" بتوقيت عُمان", " Oman time"))
            if (event.latitude != null) Text("${event.latitude}, ${event.longitude}")
        }
    }
    if (trip.incidents.isNotEmpty()) Panel {
        Text(t("بلاغاتي عن الرحلة", "My trip incidents"), style = MaterialTheme.typography.titleMedium)
        for (incident in trip.incidents) {
            Status(incident.status, t)
            Text(incident.description)
            Text(omanTime(incident.reported_at) + t(" بتوقيت عُمان", " Oman time"), style = MaterialTheme.typography.labelMedium)
        }
    }
    if (finish) AlertDialog(onDismissRequest = { finish = false }, title = { Text(t("إنهاء الرحلة؟", "End this trip?")) },
        text = { Text(trip.number) }, confirmButton = { TextButton({ finish = false; scope.launch { state.advance("completed") } }) { Text(t("تأكيد الإنهاء", "Confirm completion")) } },
        dismissButton = { TextButton({ finish = false }) { Text(t("إلغاء", "Cancel")) } })
}

@Composable internal fun CheckpointScreen(state: DriverState, trip: Trip, ar: Boolean, dark: Boolean, localPilot: Boolean, t: Words, done: () -> Unit) {
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }
    var pick by remember { mutableStateOf<Pick?>(null) }
    var picking by remember { mutableStateOf(false) }
    Panel {
        Text(t("تسجيل نقطة مرور", "Record checkpoint"), style = MaterialTheme.typography.titleLarge)
        OutlinedTextField(name, { if (it.length <= 120) name = it }, Modifier.fillMaxWidth(), label = { Text(t("اسم نقطة المرور", "Checkpoint name")) })
        pick?.point?.let { Text("${it.latitude}, ${it.longitude}") }
        if (trip.maps_browser_key.isNotBlank()) {
            TextButton({ picking = !picking }) { Text(if (picking) t("إغلاق الخريطة", "Close map") else t("اختيار الموقع", "Choose location")) }
            if (pick != null) TextButton({ pick = null }) { Text(t("إزالة الموقع", "Remove location")) }
        }
        if (picking) TripMapScreen(state, trip, localPilot, ar, dark, true, pick?.point) { result ->
            picking = false
            if (result != null) {
                if (name.isBlank() || name == pick?.label) name = result.label.orEmpty()
                pick = result
            }
        }
        Button({ scope.launch { state.advance("checkpoint", name.trim(), pick?.point); if (state.notice == Notice.Saved) done() } },
            enabled = !state.busy && !picking && name.isNotBlank()) { Text(t("حفظ نقطة المرور", "Save checkpoint")) }
    }
}

@Composable internal fun IncidentScreen(state: DriverState, t: Words, done: () -> Unit) {
    val scope = rememberCoroutineScope()
    var text by remember { mutableStateOf("") }
    Panel {
        Text(t("إبلاغ عن حادث", "Report an incident"), style = MaterialTheme.typography.titleLarge)
        OutlinedTextField(text, { if (it.length <= 1000) text = it }, Modifier.fillMaxWidth(), minLines = 3, label = { Text(t("وصف الحادث", "Incident description")) })
        Button({ scope.launch { state.report(text.trim()); if (state.notice == Notice.Saved) done() } }, enabled = !state.busy && text.isNotBlank()) { Text(t("إرسال البلاغ", "Send report")) }
    }
}

@Composable internal fun SampleScreen(state: DriverState, t: Words) {
    val scope = rememberCoroutineScope()
    var token by remember { mutableStateOf("") }
    Panel {
        Text(t("تجربة جهاز GPS", "GPS relay test"), style = MaterialTheme.typography.titleLarge)
        Text(t("إرسال موقع تجريبي في صحار من جهاز CT-IOT-DEMO.", "Send a simulated fix in Sohar from CT-IOT-DEMO."))
        SecretField(t("رمز الجهاز", "Device token"), token, { token = it }, t)
        Button({ scope.launch { state.relay(token.trim()) } }, enabled = !state.busy && token.isNotBlank()) { Text(t("إرسال قراءة تجريبية", "Send simulated fix")) }
    }
}
