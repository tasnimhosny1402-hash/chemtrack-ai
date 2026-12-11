package om.chemtrack.driver

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import om.chemtrack.driver.resources.*
import org.jetbrains.compose.resources.painterResource

@Composable internal fun LoginScreen(state: DriverState, t: Words, dark: Boolean, language: () -> Unit, theme: () -> Unit) {
    val scope = rememberCoroutineScope()
    val focus = LocalFocusManager.current
    val userField = remember { FocusRequester() }
    val passwordField = remember { FocusRequester() }
    var user by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var validate by remember { mutableStateOf(false) }
    val submit = {
        validate = true
        when {
            user.isBlank() -> userField.requestFocus()
            password.isEmpty() -> passwordField.requestFocus()
            !state.busy -> {
                focus.clearFocus()
                scope.launch { state.login(user.trim(), password) }
            }
        }
        Unit
    }
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.surface) {
        BoxWithConstraints(Modifier.safeDrawingPadding().imePadding().padding(horizontal = 24.dp), contentAlignment = Alignment.TopCenter) {
            val topSpace = (maxHeight * .09f).coerceIn(8.dp, 72.dp)
            Column(Modifier.widthIn(max = 420.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(vertical = 8.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End, verticalAlignment = Alignment.CenterVertically) {
                    AppearanceControls(t, dark, language, theme)
                }
                Spacer(Modifier.height(topSpace))
                Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Image(painterResource(Res.drawable.chemtrack_mark), null, Modifier.size(60.dp, 78.dp))
                    Text("ChemTrack AI", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                }
                Spacer(Modifier.height(topSpace.coerceAtMost(46.dp)))
                OutlinedTextField(user, { user = it }, Modifier.fillMaxWidth().focusRequester(userField),
                    label = { Text(t("اسم المستخدم", "Username")) }, shape = panelShape, singleLine = true,
                    leadingIcon = { Glyph(Res.drawable.ic_user) },
                    isError = validate && user.isBlank(), keyboardOptions = KeyboardOptions(imeAction = ImeAction.Next),
                    keyboardActions = KeyboardActions(onNext = { passwordField.requestFocus() }))
                Spacer(Modifier.height(10.dp))
                SecretField(t("كلمة المرور", "Password"), password, { password = it }, t,
                    Modifier.fillMaxWidth().focusRequester(passwordField), ImeAction.Done, KeyboardActions(onDone = { submit() }))
                if (validate && (user.isBlank() || password.isEmpty())) {
                    Text(t("أدخل اسم المستخدم وكلمة المرور.", "Enter your username and password."),
                        color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodyMedium)
                }
                Spacer(Modifier.height(22.dp))
                Button(submit, Modifier.fillMaxWidth().heightIn(min = 54.dp), shape = panelShape, enabled = !state.busy) {
                    if (state.busy) CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp)
                    else Text(t("تسجيل الدخول", "Sign in"), fontWeight = FontWeight.Bold)
                }
                state.notice?.let { Spacer(Modifier.height(10.dp)); Feedback(it, t) }
            }
        }
    }
}
