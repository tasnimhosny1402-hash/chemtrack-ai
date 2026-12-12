package om.chemtrack.driver

import android.graphics.Bitmap
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.core.view.children
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import java.io.File

class DriverPilotTest {
    @get:Rule val screen = createAndroidComposeRule<DriverActivity>()
    private val cache get() = InstrumentationRegistry.getInstrumentation().targetContext.cacheDir
    private fun fixture(): JSONObject {
        val fixture = File(cache, "gps-pilot-test.json")
        assumeTrue("Provision a local pilot test fixture", fixture.isFile)
        return try { JSONObject(fixture.readText()) } finally { fixture.delete() }
    }

    @Test fun driverWorkflow() {
        val data = fixture()
        val disposable = data.optBoolean("disposable")
        useArabic()
        capture("login")
        signIn(data.getString("user"), data.getString("password"))
        click(data.getString("trip"))
        if (disposable) {
            awaitText("فحص قبل الانطلاق")
            click("نقاط المرور (2) ▾")
            awaitText("Gate 1")
            awaitText("نقطة 2")
            capture("route")
            click("نقاط المرور (2) ▴")
            val start = screen.onNodeWithText("بدء الرحلة")
            start.assertIsNotEnabled()
            val checks = screen.onAllNodes(isToggleable())
            checks.assertCountEquals(4)
            for (i in 0 until 4) {
                start.assertIsNotEnabled()
                checks[i].performScrollTo().performClick().assertIsOn()
            }
            start.assertIsEnabled().performScrollTo()
            screen.onNodeWithText("Pilot route 12").assertExists()
            capture("departure")
            click("بدء الرحلة")
            awaitText("فحص قبل الانطلاق · 4/4 ▾")
            click("بدء توقف")
            awaitText("تأكيد التوقف")
            screen.onNodeWithText("تأكيد التوقف").assertIsNotEnabled()
            screen.onNode(hasSetTextAction()).performTextReplacement("Mobile rest")
            click("تأكيد التوقف")
            awaitText("استئناف الرحلة")
            screen.onNodeWithText("إنهاء الرحلة").assertDoesNotExist()
            screen.onNodeWithText("تسجيل نقطة مرور").assertDoesNotExist()
            screen.onNodeWithText("استئناف الرحلة").performScrollTo()
            screen.waitUntil(6000) {
                screen.onAllNodesWithText("المدة 00:00:00").fetchSemanticsNodes().isEmpty()
            }
            screen.onNodeWithText("Mobile rest").assertExists()
            capture("stop")
            click("استئناف الرحلة")
            awaitText("تسجيل نقطة مرور")
            screen.onNodeWithText("Mobile rest").assertExists()
            click("تسجيل نقطة مرور")
            field(0, "Mobile QA")
            click("حفظ نقطة المرور")
            awaitText("تم الحفظ.")
            click("إبلاغ عن حادث")
            field(0, "Isolated mobile incident")
            click("إرسال البلاغ")
            awaitText("Isolated mobile incident")
        }
        awaitText("مشاركة موقعي")
        if (disposable) {
            click("إنهاء الرحلة")
            click("تأكيد الإنهاء")
            awaitText("مكتملة")
        }
        click("الملف الشخصي")
        if (disposable) {
            click("تغيير كلمة المرور")
            val next = data.getString("password") + "2"
            field(0, data.getString("password"))
            field(1, next)
            click("حفظ كلمة المرور")
            awaitText("تسجيل الدخول")
            signIn(data.getString("user"), next)
            click("الملف الشخصي")
        }
        click("تسجيل الخروج")
        awaitText("تسجيل الدخول")
    }

    @Test fun mapAndCheckpointPicker() {
        val data = fixture()
        useArabic()
        capture("login")
        signIn(data.getString("user"), data.getString("password"))
        click(data.getString("trip"))
        screen.waitUntil(30000) { web("Boolean(document.querySelector('.gm-style'))") == "true" }
        screen.waitUntil(30000) {
            web("""Boolean(document.querySelector('ct-truck-position') &&
                Math.abs(document.querySelector('chemtrack-root').getBoundingClientRect().height - innerHeight) <= 2 &&
                document.documentElement.scrollHeight <= innerHeight + 1)""") == "true"
        }
        click("تسجيل نقطة مرور")
        click("اختيار الموقع")
        screen.waitUntil(30000) {
            web("Boolean(document.querySelector('gmp-place-autocomplete') && document.querySelector('.picker-map .gm-style'))") == "true"
        }
        // Tap the actual map, then confirm the coordinate through the page's normal control.
        val xy = web("(() => { const r = document.querySelector('.picker-map').getBoundingClientRect(); return [(r.x+r.width/2)*devicePixelRatio,(r.y+r.height/2)*devicePixelRatio]; })()")
        val point = org.json.JSONArray(xy)
        val root = screen.activity.window.decorView
        screen.runOnUiThread {
            val view = requireNotNull(findWeb(root))
            val now = SystemClock.uptimeMillis()
            for (action in listOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) {
                MotionEvent.obtain(now, now, action, point.getDouble(0).toFloat(), point.getDouble(1).toFloat(), 0).also {
                    view.dispatchTouchEvent(it); it.recycle()
                }
            }
        }
        screen.waitUntil(8000) { web("document.querySelector('.actions button')?.disabled === false") == "true" }
        web("document.querySelector('.actions button').click()")
        awaitText("إزالة الموقع")
        click("الملف الشخصي")
        click("تسجيل الخروج")
    }

    private fun findWeb(view: View): WebView? = when (view) {
        is WebView -> view
        is ViewGroup -> view.children.firstNotNullOfOrNull { findWeb(it) }
        else -> null
    }

    private fun web(script: String): String {
        val done = CountDownLatch(1)
        var value = ""
        val root = screen.activity.window.decorView
        InstrumentationRegistry.getInstrumentation().runOnMainSync {
            val view = findWeb(root)
            if (view == null) done.countDown() else view.evaluateJavascript(script) { value = it; done.countDown() }
        }
        done.await(2, TimeUnit.SECONDS)
        return value
    }

    private fun capture(name: String) {
        File(cache, "pilot-$name.png").outputStream().use {
            screen.onRoot().captureToImage().asAndroidBitmap().compress(Bitmap.CompressFormat.PNG, 100, it)
        }
    }

    private fun useArabic() {
        awaitText("Sign in")
        screen.onNodeWithContentDescription("العربية").performClick()
        awaitText("تسجيل الدخول")
    }

    private fun signIn(user: String, password: String) {
        field(0, user)
        field(1, password)
        click("تسجيل الدخول")
        awaitText("تحديث")
    }

    private fun field(index: Int, value: String) {
        screen.onAllNodes(hasSetTextAction())[index].performScrollTo().performTextReplacement(value)
    }

    private fun awaitText(text: String) {
        screen.waitUntil(15000) { screen.onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty() }
    }

    private fun click(text: String) {
        awaitText(text)
        val match = hasText(text) and hasClickAction()
        val node = screen.onAllNodes(match)[0]
        if (hasAnyAncestor(hasScrollAction()).matches(node.fetchSemanticsNode())) node.performScrollTo()
        node.performClick()
    }
}
