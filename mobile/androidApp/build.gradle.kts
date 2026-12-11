plugins {
    id("com.android.application")
    kotlin("plugin.compose")
}
android {
    namespace = "om.chemtrack.driver"
    compileSdk { version = release(37) { minorApiLevel = 1 } }
    defaultConfig {
        applicationId = "om.chemtrack.driver"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
        versionName = "0.1"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    sourceSets["debug"].res.srcDir(rootProject.file("../.secrets/mobile-tls/android-res"))
    buildFeatures { compose = true; buildConfig = true }
    buildTypes { debug { applicationIdSuffix = ".debug" } }
}
dependencies {
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.compose.ui:ui-test-junit4:1.13.0")
    implementation(project(":shared"))
    implementation("androidx.activity:activity-compose:1.13.0")
}
