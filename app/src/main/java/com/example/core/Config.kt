package com.example.core

import com.example.BuildConfig

object AppConfig {
    val supabaseUrl: String
        get() = BuildConfig.SUPABASE_URL.trimEnd('/')

    val supabaseAnonKey: String
        get() = safeSecret(BuildConfig.SUPABASE_ANON_KEY, "YOUR_SUPABASE_ANON_KEY")

    val cloudflareAccountId: String
        get() = safeSecret(BuildConfig.CLOUDFLARE_ACCOUNT_ID, "YOUR_CLOUDFLARE_ACCOUNT_ID")

    val cloudflareApiToken: String
        get() = safeSecret(BuildConfig.CLOUDFLARE_API_TOKEN, "YOUR_CLOUDFLARE_API_TOKEN")

    val usdaApiKey: String
        get() = BuildConfig.USDA_API_KEY.ifBlank { "DEMO_KEY" }

    val isSupabaseConfigured: Boolean
        get() = supabaseUrl.isNotBlank() && supabaseAnonKey.isNotBlank()

    val isCloudflareConfigured: Boolean
        get() = cloudflareAccountId.isNotBlank() && cloudflareApiToken.isNotBlank()

    const val MODEL_VISION_PRIMARY = "@cf/meta/llama-3.2-11b-vision-instruct"
    const val MODEL_CLASSIFICATION = "@cf/microsoft/resnet-50"
    const val MODEL_SCIENTIFIC_TEXT = "@cf/meta/llama-3.1-8b-instruct"

    private fun safeSecret(value: String, placeholder: String): String {
        val trimmed = value.trim()
        return if (trimmed.isBlank() || trimmed == placeholder || trimmed.startsWith("YOUR_")) {
            ""
        } else {
            trimmed
        }
    }
}
