plugins {
    id("com.android.application")
}

android {
    namespace = "com.tbnusantara.sidretailpro"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.tbnusantara.sidretailpro"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
