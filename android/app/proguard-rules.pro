# Regras do app Dois ou Dez para o R8 (encolhimento e ofuscação da versão de loja).
# As regras dos plugins do Capacitor e do Firebase já vêm dentro de cada biblioteca.

# Mantém número de linha nos relatórios de erro (o mapa de desofuscação vai junto do pacote).
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Métodos chamados pelo JavaScript da WebView.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Atividade principal declarada no manifesto.
-keep class app.doisoudez.MainActivity { *; }

# O plugin de login do Firebase cita o login do Facebook, que o app não usa (a biblioteca não vem junto).
-dontwarn com.facebook.**
