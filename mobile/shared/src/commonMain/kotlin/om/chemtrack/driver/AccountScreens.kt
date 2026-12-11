package om.chemtrack.driver

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.*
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
    var current by remember { mutableStateOf("") }
    var next by remember { mutableStateOf("") }
    Text(t("الملف الشخصي", "Profile"), style = MaterialTheme.typography.headlineSmall)
    state.profile?.let { p ->
        Panel {
            Fact(t("اسم المستخدم", "Username"), p.username)
            Fact(t("الجهة", "Organization"), p.organization)
            Fact(t("الأدوار", "Roles"), p.roles.joinToString(" · ") { if (it == "driver") t("سائق", "Driver") else it })
        }
    }
    Panel {
        Text(t("تغيير كلمة المرور", "Change password"), style = MaterialTheme.typography.titleMedium)
        SecretField(t("كلمة المرور الحالية", "Current password"), current, { current = it }, t)
        SecretField(t("كلمة المرور الجديدة (8 أحرف على الأقل)", "New password (at least 8 characters)"), next, { next = it }, t)
        Button({ scope.launch { state.password(current, next) } }, enabled = !state.busy && current.isNotEmpty() && next.length in 8..128) { Text(t("حفظ كلمة المرور", "Save password")) }
    }
    OutlinedButton({ scope.launch { state.logout() } }, enabled = !state.busy) { ActionText(Res.drawable.ic_sign_out, t("تسجيل الخروج", "Sign out")) }
}
