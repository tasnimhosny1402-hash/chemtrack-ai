package om.chemtrack.driver

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import kotlin.time.TimeSource

@Composable
internal fun StopDialog(t: Words, busy: Boolean, cancel: () -> Unit, confirm: (String) -> Unit) {
    var reason by remember { mutableStateOf("") }
    val focus = LocalFocusManager.current
    AlertDialog(
        onDismissRequest = { if (!busy) cancel() },
        title = { Text(t("بدء توقف", "Record stop")) },
        text = {
            OutlinedTextField(reason, { if (it.length <= 160) reason = it },
                label = { Text(t("سبب التوقف", "Stop reason")) },
                enabled = !busy, singleLine = true, modifier = Modifier.fillMaxWidth())
        },
        confirmButton = {
            Button({
                focus.clearFocus()
                confirm(reason.trim())
            }, enabled = !busy && reason.isNotBlank()) { Text(t("تأكيد التوقف", "Confirm stop")) }
        },
        dismissButton = { TextButton(cancel, enabled = !busy) { Text(t("إلغاء", "Cancel")) } },
    )
}

@Composable
internal fun StopRecord(event: TripEvent, t: Words) {
    val active = event.resumed_at == null
    var seconds by remember(event) { mutableLongStateOf(event.duration_seconds ?: 0L) }
    LaunchedEffect(event) {
        if (!active) return@LaunchedEffect
        val baseline = TimeSource.Monotonic.markNow()
        while (true) {
            delay(1000)
            seconds = (event.duration_seconds ?: 0L) + baseline.elapsedNow().inWholeSeconds
        }
    }
    val duration = listOf(seconds / 3600, seconds / 60 % 60, seconds % 60)
        .joinToString(":") { it.toString().padStart(2, '0') }
    val colors = MaterialTheme.colorScheme
    Surface(modifier = Modifier.fillMaxWidth(), shape = panelShape,
        color = if (active) colors.tertiaryContainer else colors.surfaceVariant,
        contentColor = if (active) colors.onTertiaryContainer else colors.onSurfaceVariant) {
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Text(if (active) t("توقف جارٍ", "Stopped") else t("توقف", "Stop"), fontWeight = FontWeight.Bold)
                Text(t("المدة", "Duration") + " " + duration, fontWeight = FontWeight.SemiBold)
            }
            Text(event.stop_reason.orEmpty())
            Text(t("من ", "From ") + omanTime(event.recorded_at), style = MaterialTheme.typography.bodySmall)
            event.resumed_at?.let { Text(t("إلى ", "To ") + omanTime(it), style = MaterialTheme.typography.bodySmall) }
        }
    }
}
