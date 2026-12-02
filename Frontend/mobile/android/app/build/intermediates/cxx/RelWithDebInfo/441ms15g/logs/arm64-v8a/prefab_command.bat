@echo off
"C:\\Program Files\\Eclipse Adoptium\\jdk-21.0.12.8-hotspot\\bin\\java" ^
  --enable-native-access ^
  ALL-UNNAMED ^
  --class-path ^
  "C:\\Users\\maite\\.gradle\\caches\\modules-2\\files-2.1\\com.google.prefab\\cli\\2.1.0\\aa32fec809c44fa531f01dcfb739b5b3304d3050\\cli-2.1.0-all.jar" ^
  com.google.prefab.cli.AppKt ^
  --build-system ^
  cmake ^
  --platform ^
  android ^
  --abi ^
  arm64-v8a ^
  --os-version ^
  24 ^
  --stl ^
  c++_shared ^
  --ndk-version ^
  27 ^
  --output ^
  "C:\\Users\\maite\\AppData\\Local\\Temp\\agp-prefab-staging1849427768409556138\\staged-cli-output" ^
  "C:\\Users\\maite\\.gradle\\caches\\9.4.1\\transforms\\c6ae5b0c2fc0919c70d824e952264611\\transformed\\react-android-0.88.1-release\\prefab" ^
  "C:\\Users\\maite\\.gradle\\caches\\9.4.1\\transforms\\c55d5111c767af67d25a42cf7eb7300b\\transformed\\kolibri-android-0.2.4\\prefab" ^
  "C:\\Users\\maite\\.gradle\\caches\\9.4.1\\transforms\\893b29d2f7f3129fe14a2eaa07172b29\\transformed\\hermes-android-260318099.0.5-release\\prefab" ^
  "C:\\Users\\maite\\.gradle\\caches\\9.4.1\\transforms\\9a7aaffc445f73bf411ce35589ac8a41\\transformed\\fbjni-0.7.0\\prefab"
