package com.example.data.remote

import com.example.core.AppConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject

data class VisionFoodResult(
    val foodName: String,
    val description: String,
    val ingredients: List<String>,
    val nutritionTags: List<String>,
    val resnetLabels: List<String>,
    val modelUsed: String
)

data class ScientificCrossResult(
    val scientificExplanation: String,
    val accuracyPercent: Int,
    val matchedIngredients: List<String>,
    val modelUsed: String
)

data class StructuredChatAiResult(
    val introText: String,
    val possibleCauses: List<String>,
    val accuracyPercent: Int,
    val recommendations: List<String>,
    val modelUsed: String
)

/**
 * Client for Cloudflare Workers AI REST API:
 * Base endpoint: https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run/{model}
 */
class CloudflareAiClient(private val okHttpClient: OkHttpClient) {

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
    private val octetMediaType = "application/octet-stream".toMediaType()

    suspend fun classifyWithResNet(imageBytes: ByteArray): Result<List<String>> = withContext(Dispatchers.IO) {
        if (!AppConfig.isCloudflareConfigured) {
            return@withContext Result.failure(IllegalStateException("CLOUDFLARE_ACCOUNT_ID ou CLOUDFLARE_API_TOKEN não configurados no painel Secrets."))
        }
        runCatching {
            val url = endpoint(AppConfig.MODEL_CLASSIFICATION)
            val request = Request.Builder()
                .url(url)
                .header("Authorization", "Bearer ${AppConfig.cloudflareApiToken}")
                .post(imageBytes.toRequestBody(octetMediaType))
                .build()

            okHttpClient.newCall(request).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    error("Cloudflare ResNet-50 HTTP ${resp.code}: $body")
                }
                val root = JSONObject(body)
                val resultArray = root.optJSONArray("result") ?: JSONArray()
                buildList {
                    for (i in 0 until minOf(resultArray.length(), 4)) {
                        val item = resultArray.optJSONObject(i)
                        val label = item?.optString("label").orEmpty()
                        if (label.isNotBlank()) add(label)
                    }
                }
            }
        }
    }

    suspend fun analyzeFoodImage(
        base64Jpeg: String,
        resnetHints: List<String> = emptyList()
    ): Result<VisionFoodResult> = withContext(Dispatchers.IO) {
        if (!AppConfig.isCloudflareConfigured) {
            return@withContext Result.failure(IllegalStateException("CLOUDFLARE_ACCOUNT_ID ou CLOUDFLARE_API_TOKEN não configurados no painel Secrets."))
        }
        runCatching {
            val url = endpoint(AppConfig.MODEL_VISION_PRIMARY)
            val hintsText = if (resnetHints.isNotEmpty()) {
                "Rótulos preliminares ResNet-50: ${resnetHints.joinToString(", ")}."
            } else ""

            val prompt = """
                Analise esta foto de alimento e responda EXCLUSIVAMENTE em JSON válido (sem markdown) neste formato:
                {
                  "food_name": "nome curto do alimento em português",
                  "description": "descrição nutricional objetiva em 1 frase",
                  "ingredients": ["ingrediente 1", "ingrediente 2", "ingrediente 3"],
                  "nutrition_tags": ["tag 1", "tag 2", "tag 3"]
                }
                Use tags curtas em português como: Alto em sódio, Glúten, Calorias elevadas, Gordura saturada, Rico em fibras, Fonte de proteína, Açúcar adicionado, Lactose.
                $hintsText
            """.trimIndent()

            val payload = JSONObject().apply {
                put("messages", JSONArray().apply {
                    put(JSONObject().apply {
                        put("role", "user")
                        put("content", JSONArray().apply {
                            put(JSONObject().apply {
                                put("type", "text")
                                put("text", prompt)
                            })
                            put(JSONObject().apply {
                                put("type", "image_url")
                                put("image_url", JSONObject().apply {
                                    put("url", "data:image/jpeg;base64,$base64Jpeg")
                                })
                            })
                        })
                    })
                })
                put("max_tokens", 350)
            }

            val request = Request.Builder()
                .url(url)
                .header("Authorization", "Bearer ${AppConfig.cloudflareApiToken}")
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()

            okHttpClient.newCall(request).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    error("Cloudflare Vision HTTP ${resp.code}: $body")
                }
                val root = JSONObject(body)
                val resultObj = root.optJSONObject("result")
                val rawResponse = resultObj?.optString("response").orEmpty()
                val parsed = extractJsonObject(rawResponse)

                val foodName = parsed?.optString("food_name")?.takeIf { it.isNotBlank() }
                    ?: resnetHints.firstOrNull()?.replaceFirstChar { it.uppercase() }
                    ?: "Alimento Escaneado"
                val description = parsed?.optString("description")?.takeIf { it.isNotBlank() }
                    ?: "Análise gerada via Cloudflare Workers AI."
                val ingredients = jsonArrayToList(parsed?.optJSONArray("ingredients"))
                val tags = jsonArrayToList(parsed?.optJSONArray("nutrition_tags"))

                VisionFoodResult(
                    foodName = foodName,
                    description = description,
                    ingredients = ingredients,
                    nutritionTags = tags,
                    resnetLabels = resnetHints,
                    modelUsed = AppConfig.MODEL_VISION_PRIMARY
                )
            }
        }
    }

    suspend fun crossAnalyzeComment(
        foodName: String,
        ingredients: List<String>,
        userComment: String
    ): Result<ScientificCrossResult> = withContext(Dispatchers.IO) {
        if (!AppConfig.isCloudflareConfigured) {
            return@withContext Result.failure(IllegalStateException("CLOUDFLARE_ACCOUNT_ID ou CLOUDFLARE_API_TOKEN não configurados no painel Secrets."))
        }
        runCatching {
            val url = endpoint(AppConfig.MODEL_SCIENTIFIC_TEXT)
            val prompt = """
                Você é um nutricionista bioquímico.
                Alimento: $foodName
                Ingredientes: ${ingredients.joinToString(", ")}
                Relato do usuário: "$userComment"

                Cruze os ingredientes com o relato do usuário e responda EXCLUSIVAMENTE em JSON válido (sem markdown):
                {
                  "scientific_explanation": "explicação científica objetiva em português (máximo 2 frases)",
                  "accuracy_percent": 85,
                  "matched_ingredients": ["ingrediente relacionado 1"]
                }
            """.trimIndent()

            val payload = JSONObject().apply {
                put("messages", JSONArray().apply {
                    put(JSONObject().apply {
                        put("role", "system")
                        put("content", "Responda apenas em JSON válido em português brasileiro.")
                    })
                    put(JSONObject().apply {
                        put("role", "user")
                        put("content", prompt)
                    })
                })
                put("max_tokens", 280)
            }

            val request = Request.Builder()
                .url(url)
                .header("Authorization", "Bearer ${AppConfig.cloudflareApiToken}")
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()

            okHttpClient.newCall(request).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    error("Cloudflare Text AI HTTP ${resp.code}: $body")
                }
                val root = JSONObject(body)
                val resultObj = root.optJSONObject("result")
                val rawText = resultObj?.optString("response").orEmpty()
                val parsed = extractJsonObject(rawText)

                val explanation = parsed?.optString("scientific_explanation")?.takeIf { it.isNotBlank() }
                    ?: rawText.take(220).ifBlank { "Correlação analisada entre os ingredientes e o relato." }
                val accuracy = parsed?.optInt("accuracy_percent", 84)?.coerceIn(10, 99) ?: 84
                val matched = jsonArrayToList(parsed?.optJSONArray("matched_ingredients"))

                ScientificCrossResult(
                    scientificExplanation = explanation,
                    accuracyPercent = accuracy,
                    matchedIngredients = matched,
                    modelUsed = AppConfig.MODEL_SCIENTIFIC_TEXT
                )
            }
        }
    }

    /**
     * Structured Chat with AI (text-only via Llama 3.1 8B or multimodal image + text via Llama 3.2 11B Vision).
     */
    suspend fun chatNutritionAssistant(
        userMessage: String,
        foodName: String,
        ingredients: List<String>,
        base64Jpeg: String? = null
    ): Result<StructuredChatAiResult> = withContext(Dispatchers.IO) {
        if (!AppConfig.isCloudflareConfigured) {
            return@withContext Result.failure(
                IllegalStateException("Configure CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN no painel Secrets para conversar com a IA.")
            )
        }
        runCatching {
            val useVision = !base64Jpeg.isNullOrBlank()
            val model = if (useVision) AppConfig.MODEL_VISION_PRIMARY else AppConfig.MODEL_SCIENTIFIC_TEXT
            val url = endpoint(model)

            val prompt = """
                Você é um assistente nutricionista científico do app Escanear Alimento.
                Alimento em foco: $foodName
                Ingredientes conhecidos: ${ingredients.joinToString(", ")}
                Pergunta ou relato do usuário: "$userMessage"

                Responda EXCLUSIVAMENTE em JSON válido (sem markdown) seguindo exatamente esta estrutura:
                {
                  "intro_text": "parágrafo explicativo curto em português",
                  "possible_causes": ["causa 1 detalhada", "causa 2 detalhada", "causa 3 detalhada"],
                  "accuracy_percent": 85,
                  "recommendations": ["recomendação prática 1", "recomendação prática 2", "recomendação prática 3"]
                }
            """.trimIndent()

            val payload = JSONObject().apply {
                put("messages", JSONArray().apply {
                    if (useVision) {
                        put(JSONObject().apply {
                            put("role", "user")
                            put("content", JSONArray().apply {
                                put(JSONObject().apply {
                                    put("type", "text")
                                    put("text", prompt)
                                })
                                put(JSONObject().apply {
                                    put("type", "image_url")
                                    put("image_url", JSONObject().apply {
                                        put("url", "data:image/jpeg;base64,$base64Jpeg")
                                    })
                                })
                            })
                        })
                    } else {
                        put(JSONObject().apply {
                            put("role", "system")
                            put("content", "Responda apenas JSON válido em português brasileiro.")
                        })
                        put(JSONObject().apply {
                            put("role", "user")
                            put("content", prompt)
                        })
                    }
                })
                put("max_tokens", 500)
            }

            val request = Request.Builder()
                .url(url)
                .header("Authorization", "Bearer ${AppConfig.cloudflareApiToken}")
                .post(payload.toString().toRequestBody(jsonMediaType))
                .build()

            okHttpClient.newCall(request).execute().use { resp ->
                val body = resp.body?.string().orEmpty()
                if (!resp.isSuccessful) {
                    error("Cloudflare Chat AI HTTP ${resp.code}: $body")
                }
                val root = JSONObject(body)
                val rawText = root.optJSONObject("result")?.optString("response").orEmpty()
                val parsed = extractJsonObject(rawText)

                val intro = parsed?.optString("intro_text")?.takeIf { it.isNotBlank() }
                    ?: rawText.take(260).ifBlank { "Análise nutricional gerada para $foodName." }
                val causes = jsonArrayToList(parsed?.optJSONArray("possible_causes"))
                val accuracy = parsed?.optInt("accuracy_percent", 84)?.coerceIn(20, 99) ?: 84
                val recs = jsonArrayToList(parsed?.optJSONArray("recommendations"))

                StructuredChatAiResult(
                    introText = intro,
                    possibleCauses = causes,
                    accuracyPercent = accuracy,
                    recommendations = recs,
                    modelUsed = model
                )
            }
        }
    }

    private fun endpoint(model: String): String {
        return "https://api.cloudflare.com/client/v4/accounts/${AppConfig.cloudflareAccountId}/ai/run/$model"
    }

    private fun extractJsonObject(raw: String): JSONObject? {
        val start = raw.indexOf('{')
        val end = raw.lastIndexOf('}')
        if (start == -1 || end <= start) return null
        return runCatching { JSONObject(raw.substring(start, end + 1)) }.getOrNull()
    }

    private fun jsonArrayToList(array: JSONArray?): List<String> {
        if (array == null) return emptyList()
        return buildList {
            for (i in 0 until array.length()) {
                val value = array.optString(i).trim()
                if (value.isNotBlank()) add(value)
            }
        }
    }
}
