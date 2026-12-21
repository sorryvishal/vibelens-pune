param(
 [string]$Sdk = $env:ANDROID_HOME,
 [string]$Jdk = $env:JAVA_HOME
)
$ErrorActionPreference='Stop'
if(!$Sdk -or !$Jdk){throw 'Provide -Sdk and -Jdk paths.'}
$platform=Join-Path $Sdk 'platforms\android-35\android.jar'
$tools=Join-Path $Sdk 'build-tools\35.0.0'
$bin=Join-Path $Jdk 'bin'
foreach($required in @($platform,"$tools\aapt2.exe","$tools\zipalign.exe","$tools\lib\d8.jar","$tools\lib\apksigner.jar","$bin\javac.exe","$bin\keytool.exe")){
 if(!(Test-Path -LiteralPath $required)){throw "Missing $required"}
}
function Invoke-AndroidBuildStep([string]$program){
 & $program @args
 if($LASTEXITCODE -ne 0){throw "Build failed at $program"}
}
$homeDir=Join-Path $env:LOCALAPPDATA 'VibeLens\android-private'
$work=Join-Path $homeDir ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$work\classes" -Force | Out-Null
$apk=Join-Path $work 'VibeLens.apk'
$keystore=Join-Path $homeDir 'release.p12'
$passwordFile=Join-Path $homeDir 'signing.xml'
Push-Location $work
try{
 Invoke-AndroidBuildStep "$tools\aapt2.exe" compile --dir "$PSScriptRoot\res" -o res.zip
 Invoke-AndroidBuildStep "$tools\aapt2.exe" link -I $platform --manifest "$PSScriptRoot\AndroidManifest.xml" -o base.apk res.zip
 Invoke-AndroidBuildStep "$bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$platform;$tools\core-lambda-stubs.jar" -d classes "$PSScriptRoot\src\MainActivity.java"
 Invoke-AndroidBuildStep "$bin\jar.exe" cf classes.jar -C classes .
 Invoke-AndroidBuildStep "$bin\java.exe" -cp "$tools\lib\d8.jar" com.android.tools.r8.D8 --min-api 26 --lib $platform --output $work classes.jar
 Invoke-AndroidBuildStep "$bin\jar.exe" uf base.apk classes.dex
 Invoke-AndroidBuildStep "$tools\zipalign.exe" -f 4 base.apk aligned.apk
 if(!(Test-Path $passwordFile)){
  if(Test-Path $keystore){throw 'Existing signing key requires its original password.'}
  $random=New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($random)
  ConvertTo-SecureString ([Convert]::ToBase64String($random)) -AsPlainText -Force | Export-Clixml -Path $passwordFile
 }
 $secure=Import-Clixml -Path $passwordFile
 $env:VL_ANDROID_PASS=[Net.NetworkCredential]::new('sign',$secure).Password
 if(!(Test-Path $keystore)){
  Invoke-AndroidBuildStep "$bin\keytool.exe" -genkeypair -keystore $keystore -storetype PKCS12 -alias vibelens -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=VibeLens Pune" '-storepass:env' VL_ANDROID_PASS
 }
 Invoke-AndroidBuildStep "$bin\java.exe" -jar "$tools\lib\apksigner.jar" sign --ks $keystore --ks-pass env:VL_ANDROID_PASS --out $apk aligned.apk
 Invoke-AndroidBuildStep "$bin\java.exe" -jar "$tools\lib\apksigner.jar" verify --verbose $apk
 Invoke-AndroidBuildStep "$tools\zipalign.exe" -c 4 $apk
 Invoke-AndroidBuildStep "$tools\aapt2.exe" dump badging $apk
 $output=Join-Path $PSScriptRoot '..\dist'
 New-Item -ItemType Directory -Force -Path $output | Out-Null
 Copy-Item -LiteralPath $apk -Destination "$output\VibeLens.apk"
 Get-FileHash "$output\VibeLens.apk"
}finally{
 Remove-Item Env:VL_ANDROID_PASS -ErrorAction SilentlyContinue
 Pop-Location
}
