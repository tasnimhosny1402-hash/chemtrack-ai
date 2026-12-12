package om.chemtrack.driver

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import om.chemtrack.driver.resources.*

@Serializable
internal data class DepartureChecklist(
    val rested: Boolean,
    @SerialName("vehicle_checked") val vehicleChecked: Boolean,
    @SerialName("load_secured") val loadSecured: Boolean,
    @SerialName("documents_match") val documentsMatch: Boolean,
) {
    val count get() = listOf(rested, vehicleChecked, loadSecured, documentsMatch).count { it }
}

private fun labels(t: Words) = listOf(
    t("أخذت قسطًا كافيًا من الراحة", "I am rested and ready to drive"),
    t("فحصت المركبة", "I checked the vehicle"),
    t("تأكدت من تثبيت الحمولة", "I checked that the load is secure"),
    t("طابقت المستندات مع الشحنة", "I matched the documents to the shipment"),
)

@Composable
internal fun DeparturePanel(trip: Trip, t: Words, busy: Boolean, start: (DepartureChecklist) -> Unit) {
    var answers by remember(trip.id, trip.version) {
        mutableStateOf(DepartureChecklist(false, false, false, false))
    }
    val items = labels(t)
    val values = listOf(answers.rested, answers.vehicleChecked, answers.loadSecured, answers.documentsMatch)
    Panel {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text(t("فحص قبل الانطلاق", "Pre-trip check"), Modifier.weight(1f),
                style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            Text("${answers.count} / ${items.size}", color = MaterialTheme.colorScheme.secondary,
                fontWeight = FontWeight.Bold)
        }
        Column {
            items.forEachIndexed { i, label ->
                Row(Modifier.fillMaxWidth().toggleable(values[i], enabled = !busy, role = Role.Checkbox) { checked ->
                    answers = when (i) {
                        0 -> answers.copy(rested = checked)
                        1 -> answers.copy(vehicleChecked = checked)
                        2 -> answers.copy(loadSecured = checked)
                        else -> answers.copy(documentsMatch = checked)
                    }
                }.heightIn(min = 48.dp), verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Checkbox(checked = values[i], enabled = !busy, onCheckedChange = null)
                    Text(label, style = MaterialTheme.typography.bodyMedium)
                }
            }
        }
        Button({ start(answers) }, Modifier.fillMaxWidth(), enabled = !busy && answers.count == items.size) {
            ActionText(Res.drawable.ic_play, t("بدء الرحلة", "Start trip"))
        }
    }
}

@Composable
internal fun DepartureSummary(record: DepartureChecklist, t: Words) {
    var expanded by remember { mutableStateOf(false) }
    val items = labels(t)
    TextButton({ expanded = !expanded }, contentPadding = PaddingValues(horizontal = 0.dp)) {
        Text(t("فحص قبل الانطلاق", "Pre-trip check") + " · ${record.count}/${items.size} " + if (expanded) "▴" else "▾")
    }
    if (expanded) items.forEach { Text("✓  $it", style = MaterialTheme.typography.bodyMedium) }
}
