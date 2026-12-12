package om.chemtrack.driver

import androidx.compose.foundation.layout.*
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import om.chemtrack.driver.resources.*

@Composable internal fun SecretField(label: String, value: String, change: (String) -> Unit, t: Words,
    modifier: Modifier = Modifier.fillMaxWidth(), ime: ImeAction = ImeAction.Default,
    actions: androidx.compose.foundation.text.KeyboardActions = androidx.compose.foundation.text.KeyboardActions.Default) {
    var visible by remember { mutableStateOf(false) }
    OutlinedTextField(value, change, modifier, shape = panelShape, singleLine = true, label = { Text(label) },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ime), keyboardActions = actions,
        visualTransformation = if (visible) VisualTransformation.None else PasswordVisualTransformation(),
        leadingIcon = { Glyph(Res.drawable.ic_lock) },
        trailingIcon = {
            val caption = if (visible) t("إخفاء", "Hide") else t("إظهار", "Show")
            IconButton({ visible = !visible }) {
                Glyph(if (visible) Res.drawable.ic_eye_off else Res.drawable.ic_eye, "$caption $label")
            }
        })
}

@Composable internal fun ProfileScreen(state: DriverState, t: Words) {
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    var editingPassword by remember { mutableStateOf(false) }
    Text(t("الملف الشخصي", "Profile"), style = MaterialTheme.typography.headlineSmall)
    state.profile?.let { profile ->
        Panel {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Surface(shape = panelShape, color = MaterialTheme.colorScheme.secondaryContainer) {
                    Box(Modifier.size(48.dp), contentAlignment = Alignment.Center) { Glyph(Res.drawable.ic_user) }
                }
                Column {
                    Text(t("اسم المستخدم", "Username"), style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant)
                    Text(profile.username, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.secondary)
                }
            }
            HorizontalDivider()
            FactRow(t("الجهة", "Organization"), profile.organization)
            FactRow(t("الدور", "Role"), profile.roles.joinToString(" · ") { if (it == "driver") t("سائق", "Driver") else it })
        }
    }

    if (editingPassword) {
        var current by remember { mutableStateOf("") }
        var next by remember { mutableStateOf("") }
        Panel {
            Text(t("تغيير كلمة المرور", "Change password"), style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            SecretField(t("كلمة المرور الحالية", "Current password"), current, { current = it }, t, ime = ImeAction.Next)
            SecretField(t("كلمة المرور الجديدة", "New password"), next, { next = it }, t, ime = ImeAction.Done)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                Button({ focus.clearFocus(); scope.launch { state.password(current, next) } },
                    enabled = !state.busy && current.isNotEmpty() && next.length in 8..128) {
                    Text(t("حفظ كلمة المرور", "Save password"))
                }
                TextButton({ editingPassword = false }, enabled = !state.busy) { Text(t("إلغاء", "Cancel")) }
            }
        }
    } else {
        OutlinedButton({ editingPassword = true }, Modifier.fillMaxWidth(), enabled = !state.busy) {
            ActionText(Res.drawable.ic_lock, t("تغيير كلمة المرور", "Change password"))
        }
    }
    TextButton({ scope.launch { state.logout() } }, Modifier.fillMaxWidth(), enabled = !state.busy,
        colors = ButtonDefaults.textButtonColors(contentColor = MaterialTheme.colorScheme.error)) {
        ActionText(Res.drawable.ic_sign_out, t("تسجيل الخروج", "Sign out"))
    }
}
