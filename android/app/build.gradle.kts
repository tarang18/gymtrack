import java.io.File

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val ciVersionCode = (project.findProperty("versionCode") as? String)?.toIntOrNull() ?: 104
val ciVersionName = (project.findProperty("versionName") as? String)?.takeIf { it.isNotBlank() } ?: "1.6.0"

val releaseKeystorePath = System.getenv("TRIBE_KEYSTORE_PATH")
    ?.takeIf { it.isNotBlank() }
    ?: "${System.getProperty("user.home")}/.android/tribe-release.keystore"
val releaseKeystoreFile = File(releaseKeystorePath)
val releaseStorePassword = System.getenv("TRIBE_KEYSTORE_PASSWORD") ?: ""
val releaseKeyAlias = System.getenv("TRIBE_KEY_ALIAS") ?: "tribe-release"
val releaseKeyPassword = System.getenv("TRIBE_KEY_PASSWORD") ?: releaseStorePassword
val hasReleaseSigning = releaseKeystoreFile.exists() && releaseStorePassword.isNotBlank()

android {
    namespace = "com.tribe.gymtrack"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.tribe.gymtrack"
        minSdk = 26
        targetSdk = 35
        versionCode = ciVersionCode
        versionName = ciVersionName
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = releaseKeystoreFile
                storePassword = releaseStorePassword
                storeType = "PKCS12"
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
                enableV1Signing = true
                enableV2Signing = true
                enableV3Signing = true
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.2")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.6")
    implementation("androidx.webkit:webkit:1.11.0")
    implementation("androidx.browser:browser:1.8.0")
    implementation("androidx.health.connect:connect-client:1.1.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
}
