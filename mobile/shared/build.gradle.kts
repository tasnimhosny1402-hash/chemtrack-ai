plugins {
    kotlin("multiplatform")
    kotlin("plugin.serialization")
    kotlin("plugin.compose")
    id("org.jetbrains.compose")
    id("com.android.kotlin.multiplatform.library")
}
kotlin {
    android {
        namespace = "om.chemtrack.driver.shared"
        compileSdk { version = release(37) { minorApiLevel = 1 } }
        minSdk = 26
        androidResources { enable = true }
    }
    listOf(iosArm64(), iosSimulatorArm64()).forEach {
        it.binaries.framework { baseName = "DriverKit"; isStatic = true }
    }
    sourceSets {
        commonMain.dependencies {
            implementation("com.squareup.okio:okio:3.18.2")
            implementation("org.jetbrains.androidx.lifecycle:lifecycle-runtime-compose:2.9.6")
            implementation("org.jetbrains.compose.components:components-resources:1.13.0")
            implementation("org.jetbrains.compose.material3:material3:1.13.0")
            implementation("io.ktor:ktor-client-core:3.6.2")
            implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.13.0")
        }
        androidMain.dependencies {
            implementation("io.ktor:ktor-client-okhttp:3.6.2")
            implementation("androidx.activity:activity-compose:1.13.0")
        }
        iosMain.dependencies { implementation("io.ktor:ktor-client-darwin:3.6.2") }
    }
}

compose.resources { packageOfResClass = "om.chemtrack.driver.resources" }
