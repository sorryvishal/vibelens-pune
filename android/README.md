# VibeLens for Android

The Android app opens https://vibelens-pune.onrender.com/ inside Android System WebView. It needs internet access and a current WebView. Location is optional and limited to approximate access. Use Android Back to dismiss an open venue or planning sheet.

## Build on Windows

Use JDK 17, Android SDK Platform 35 and Build Tools 35.0.0. From the repository root, run this in PowerShell 7 with ANDROID_HOME and JAVA_HOME set.

    ./android/build.ps1

The build checks the signature and alignment and writes dist/VibeLens.apk. It creates a local signing identity on first use under the current user's local application data, outside the repository. The password is protected by Windows for this user on this computer. Keep the signing identity private and backed up securely. A different signing identity cannot update an existing installation.

## Release checks

Install over the previous build on an emulator. Check saved places, the system bars, Back, approximate location denial, planner, comparison, and reopening after a network interruption. Use a disposable local database for write tests.
