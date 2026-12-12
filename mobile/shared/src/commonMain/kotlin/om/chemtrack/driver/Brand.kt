package om.chemtrack.driver

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import om.chemtrack.driver.resources.*
import org.jetbrains.compose.resources.Font
import org.jetbrains.compose.resources.painterResource

internal const val driverAppName = "ChemTrack AI"
internal typealias Words = (String, String) -> String
internal val panelShape = RoundedCornerShape(16.dp)

@Composable internal fun BrandTheme(dark: Boolean, content: @Composable () -> Unit) {
    val colors = if (dark) darkColorScheme(
        primary = Color(0xffa3c3f5), onPrimary = Color(0xff0a2752), secondary = Color(0xff6ad8c9), onSecondary = Color(0xff0f2e2c),
        primaryContainer = Color(0xff15294a), onPrimaryContainer = Color(0xffc4dbff),
        tertiaryContainer = Color(0xff33260f), onTertiaryContainer = Color(0xfff2c36f),
        background = Color(0xff0a1220), surface = Color(0xff101a2d), onSurface = Color(0xffe5ecf7),
        onSurfaceVariant = Color(0xffa8b6ce), outlineVariant = Color(0xff2b3c5b), secondaryContainer = Color(0xff0f2e2c),
        onSecondaryContainer = Color(0xff6ad8c9)
    ) else lightColorScheme(
        primary = Color(0xff1f5fbf), onPrimary = Color.White, secondary = Color(0xff087366), onSecondary = Color.White,
        primaryContainer = Color(0xffe8effa), onPrimaryContainer = Color(0xff183b71),
        tertiaryContainer = Color(0xfffbefd9), onTertiaryContainer = Color(0xff81500b),
        background = Color(0xfff2f5f9), surface = Color.White, onSurface = Color(0xff0d1b33),
        onSurfaceVariant = Color(0xff45546e), outlineVariant = Color(0xffcdd5e1), secondaryContainer = Color(0xffdff3ef),
        onSecondaryContainer = Color(0xff08665c)
    )
    val family = FontFamily(Font(Res.font.noto_arabic))
    val base = Typography()
    fun TextStyle.brand() = copy(fontFamily = family)
    MaterialTheme(colorScheme = colors, typography = base.copy(headlineSmall = base.headlineSmall.brand(),
        titleLarge = base.titleLarge.brand(), titleMedium = base.titleMedium.brand(), bodyLarge = base.bodyLarge.brand(),
        bodyMedium = base.bodyMedium.brand(), labelLarge = base.labelLarge.brand(), labelMedium = base.labelMedium.brand()), content = content)
}

@Composable internal fun BrandHeader(t: Words, toggleLanguage: () -> Unit, dark: Boolean, toggleDark: () -> Unit) {
    Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surface)
        .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal))
        .padding(horizontal = 16.dp), verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(Modifier.size(43.dp).clip(RoundedCornerShape(12.dp)).background(Color.White), contentAlignment = Alignment.Center) {
            Image(painterResource(Res.drawable.chemtrack_mark), null, Modifier.size(27.dp, 35.dp))
        }
        Text(driverAppName, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        AppearanceControls(t, dark, toggleLanguage, toggleDark)
    }
}

@Composable internal fun Panel(content: @Composable ColumnScope.() -> Unit) {
    Surface(shape = panelShape, color = MaterialTheme.colorScheme.surface, modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp), content = content)
    }
}

@Composable internal fun FactRow(label: String, value: String) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.Top) {
        Text(label, Modifier.weight(.34f), style = MaterialTheme.typography.labelLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, Modifier.weight(.66f), style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold)
    }
}

@Composable internal fun Status(value: String, t: Words) {
    val title = when (value) {
        "assigned" -> t("مسندة", "Assigned")
        "stopped" -> t("متوقفة", "Stopped")
        "started" -> t("قيد النقل", "In transit")
        "completed" -> t("مكتملة", "Completed")
        "open" -> t("بانتظار المراجعة", "Awaiting review")
        "closed" -> t("مغلق", "Closed")
        "escalated" -> t("تم اعتماد التصعيد", "Escalated")
        else -> value
    }
    val palette = MaterialTheme.colorScheme
    val (background, foreground) = when (value) {
        "assigned" -> palette.primaryContainer to palette.onPrimaryContainer
        "started" -> palette.secondaryContainer to palette.onSecondaryContainer
        "open", "stopped" -> palette.tertiaryContainer to palette.onTertiaryContainer
        "escalated" -> palette.errorContainer to palette.onErrorContainer
        else -> palette.outlineVariant to palette.onSurface
    }
    Surface(shape = RoundedCornerShape(8.dp), color = background, contentColor = foreground) {
        Text(title, Modifier.padding(horizontal = 10.dp, vertical = 3.dp), style = MaterialTheme.typography.labelLarge,
            fontWeight = FontWeight.SemiBold)
    }
}

@Composable internal fun Glyph(asset: org.jetbrains.compose.resources.DrawableResource, description: String? = null) {
    Icon(painterResource(asset), description, Modifier.size(22.dp))
}

@Composable internal fun AppearanceControls(t: Words, dark: Boolean, language: () -> Unit, theme: () -> Unit) {
    IconButton(onClick = theme) {
        Glyph(if (dark) Res.drawable.ic_sun else Res.drawable.ic_moon,
            if (dark) t("المظهر الفاتح", "Light mode") else t("المظهر الداكن", "Dark mode"))
    }
    IconButton(onClick = language) { Glyph(Res.drawable.ic_globe, t("English", "العربية")) }
}

@Composable internal fun ActionText(asset: org.jetbrains.compose.resources.DrawableResource, label: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        Glyph(asset)
        Text(label)
    }
}
