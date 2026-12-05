package com.example.data.repository

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import androidx.annotation.DrawableRes
import com.example.R
import com.example.core.AppConfig
import com.example.data.local.SessionPreferencesStore
import com.example.data.model.AiCrossAnalysis
import com.example.data.model.ChatMessage
import com.example.data.model.CommentCategory
import com.example.data.model.CommentReply
import com.example.data.model.CreditPackage
import com.example.data.model.CreditTransactionRecord
import com.example.data.model.DecisionType
import com.example.data.model.ExternalFoodRecord
import com.example.data.model.FeedPostBundle
import com.example.data.model.FoodComment
import com.example.data.model.FoodItem
import com.example.data.model.LiveCameraRecognition
import com.example.data.model.PersonalListEntry
import com.example.data.model.PixPaymentState
import com.example.data.model.SimilarPhoto
import com.example.data.model.UserPreferenceQuestion
import com.example.data.model.UserSession
import com.example.data.remote.CheckPixStatusRequest
import com.example.data.remote.CheckPixStatusResponse
import com.example.data.remote.CloudflareAiClient
import com.example.data.remote.ConsumeCreditsRpcRequest
import com.example.data.remote.CreatePixPaymentRequest
import com.example.data.remote.NetworkModule
import com.example.data.remote.OpenFoodFactsApi
import com.example.data.remote.SupabaseAiAnalysisDto
import com.example.data.remote.SupabaseApi
import com.example.data.remote.SupabaseAuthRequest
import com.example.data.remote.SupabaseCommentDecisorDto
import com.example.data.remote.SupabaseCommentDto
import com.example.data.remote.SupabaseCommentLikeDto
import com.example.data.remote.SupabaseDecisionDto
import com.example.data.remote.SupabaseFoodScanDto
import com.example.data.remote.SupabasePostLikeDto
import com.example.data.remote.SupabasePreferenceDto
import com.example.data.remote.SupabaseProfileDto
import com.example.data.remote.SupabaseRealtimeClient
import com.example.data.remote.UsdaFoodDataApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

class InsufficientCreditsException(
    val currentCredits: Int,
    val requiredCredits: Int = FoodRepository.AI_ACTION_CREDIT_COST
) : IllegalStateException("Créditos insuficientes ($currentCredits/$requiredCredits). Recarregue via PIX para continuar.")

sealed interface ScanPipelineOutcome {
    data class Success(
        val detectedFood: FoodItem,
        val uploadedImageUrl: String?,
        val resnetLabels: List<String>,
        val matchedExternalRecords: List<ExternalFoodRecord>,
        val matchedSimilarBundle: FeedPostBundle?,
        val similarityPercent: Int,
        val usedCloudflareAi: Boolean
    ) : ScanPipelineOutcome

    data class ConfigMissing(
        val missingMessage: String,
        val localPreviewUri: String
    ) : ScanPipelineOutcome

    data class Failure(val message: String) : ScanPipelineOutcome
}

class FoodRepository(
    private val context: Context,
    private val sessionStore: SessionPreferencesStore = SessionPreferencesStore(context),
    private val supabaseApi: SupabaseApi = NetworkModule.supabaseApi,
    private val realtimeClient: SupabaseRealtimeClient = NetworkModule.supabaseRealtimeClient,
    private val cloudflareAi: CloudflareAiClient = NetworkModule.cloudflareAiClient,
    private val openFoodFactsApi: OpenFoodFactsApi = NetworkModule.openFoodFactsApi,
    private val usdaApi: UsdaFoodDataApi = NetworkModule.usdaFoodDataApi
) {
    companion object {
        const val INITIAL_FREE_CREDITS = 50
        const val AI_ACTION_CREDIT_COST = 5
    }

    val sessionFlow: Flow<UserSession> = sessionStore.sessionFlow
    val decisorIdsFlow: Flow<Set<String>> = sessionStore.decisorIdsFlow
    val likedCommentIdsFlow: Flow<Set<String>> = sessionStore.likedCommentIdsFlow
    val likedPostIdsFlow: Flow<Set<String>> = sessionStore.likedPostIdsFlow
    val personalListsFlow: Flow<List<PersonalListEntry>> = sessionStore.personalListsFlow
    val realtimeEventsFlow: Flow<String> = realtimeClient.realtimeEvents

    fun startRealtime() {
        realtimeClient.connect()
    }

    fun stopRealtime() {
        realtimeClient.disconnect()
    }

    fun preferenceAnswerFlow(key: String): Flow<String?> = sessionStore.preferenceAnswerFlow(key)

    fun defaultFeaturedFood(): FoodItem = FoodItem(
        id = "food_burger_artesanal_01",
        name = "Hambúrguer Artesanal com Bacon e Cheddar",
        description = "Sanduíche com pão brioche com gergelim, dois hambúrgueres bovinos, queijo cheddar, bacon crocante, alface, tomate e molho especial.",
        authorName = "Nutri Juliana",
        authorHandle = "@nutri.juliana",
        postedTimeAgo = "2 min",
        localDrawableRes = R.drawable.img_food_burger_1796474811734,
        nutritionTags = listOf("Alto em sódio", "Glúten", "Calorias elevadas", "Gordura saturada"),
        ingredients = listOf(
            "Farinha de trigo enriquecida (glúten)",
            "Carne bovina moída",
            "Bacon defumado (nitrito de sódio)",
            "Queijo cheddar processado",
            "Molho especial (maionese, mostarda, açúcar)",
            "Sal refinado",
            "Alface e tomate"
        ),
        caloriesKcal = 685,
        sodiumMg = 1140,
        likesCount = 142,
        totalCommentsCount = 27
    )

    fun defaultSimilarPhotos(): List<SimilarPhoto> = listOf(
        SimilarPhoto(
            id = "sim_1",
            label = "Bacon Cheddar",
            localDrawableRes = R.drawable.img_food_burger_1796474811734,
            isSelected = true
        ),
        SimilarPhoto(
            id = "sim_2",
            label = "Sub Grelhado",
            localDrawableRes = R.drawable.img_food_sub_1796474811238,
            isSelected = false
        ),
        SimilarPhoto(
            id = "sim_3",
            label = "Bowl Massa",
            localDrawableRes = R.drawable.img_food_bowl_1796474812106,
            isSelected = false
        )
    )

    fun defaultFeedBundles(): List<FeedPostBundle> {
        val burger = defaultFeaturedFood()
        val salmon = FoodItem(
            id = "food_salmao_grelhado_02",
            name = "Salmão Grelhado com Arroz e Legumes",
            description = "Filé de salmão grelhado servido com brócolis, tomate-cereja, pimentão amarelo e arroz temperado.",
            authorName = "Rafael Costa",
            authorHandle = "@rafael.costa",
            postedTimeAgo = "2h",
            localDrawableRes = R.drawable.img_food_salmon_1796476621747,
            nutritionTags = listOf("Ômega 3", "Proteína magra", "Sem glúten", "Sódio moderado"),
            ingredients = listOf("Salmão grelhado", "Arroz branco", "Brócolis", "Tomate-cereja", "Molho shoyu", "Azeite"),
            caloriesKcal = 480,
            sodiumMg = 620,
            likesCount = 96,
            totalCommentsCount = 18
        )
        val sub = FoodItem(
            id = "food_sub_grelhado_03",
            name = "Sanduíche Sub de Frango Grelhado",
            description = "Pão integral com grãos, filé de frango grelhado, queijo derretido, tomate e alface.",
            authorName = "Marina Alves",
            authorHandle = "@marina.fit",
            postedTimeAgo = "4h",
            localDrawableRes = R.drawable.img_food_sub_1796474811238,
            nutritionTags = listOf("Fonte de proteína", "Glúten", "Sódio moderado", "Fibras"),
            ingredients = listOf("Pão integral multigrãos (glúten)", "Peito de frango grelhado", "Queijo prato", "Tomate", "Alface"),
            caloriesKcal = 410,
            sodiumMg = 690,
            likesCount = 74,
            totalCommentsCount = 19
        )
        val bowl = FoodItem(
            id = "food_bowl_massa_04",
            name = "Bowl de Massa com Legumes e Queijo",
            description = "Sopa cremosa de massa com pimentões, cenoura, ervas frescas e cobertura de queijo.",
            authorName = "Coach Lucas",
            authorHandle = "@chef.lucas",
            postedTimeAgo = "6h",
            localDrawableRes = R.drawable.img_food_bowl_1796474812106,
            nutritionTags = listOf("Glúten", "Lactose", "Rico em vegetais", "Sódio moderado"),
            ingredients = listOf("Massa de sêmola de trigo (glúten)", "Pimentão", "Cenoura", "Queijo muçarela", "Manjericão"),
            caloriesKcal = 365,
            sodiumMg = 580,
            likesCount = 63,
            totalCommentsCount = 14
        )

        return listOf(
            FeedPostBundle(burger, defaultSimilarPhotos(), defaultCommunityComments(burger.id)),
            FeedPostBundle(
                salmon,
                listOf(
                    SimilarPhoto("sal_1", "Salmão", localDrawableRes = R.drawable.img_food_salmon_1796476621747, isSelected = true),
                    SimilarPhoto("sal_2", "Bowl", localDrawableRes = R.drawable.img_food_bowl_1796474812106),
                    SimilarPhoto("sal_3", "Sub", localDrawableRes = R.drawable.img_food_sub_1796474811238)
                ),
                salmonCommunityComments(salmon.id)
            ),
            FeedPostBundle(
                sub,
                listOf(
                    SimilarPhoto("sub_1", "Sub", localDrawableRes = R.drawable.img_food_sub_1796474811238, isSelected = true),
                    SimilarPhoto("sub_2", "Burger", localDrawableRes = R.drawable.img_food_burger_1796474811734),
                    SimilarPhoto("sub_3", "Salmão", localDrawableRes = R.drawable.img_food_salmon_1796476621747)
                ),
                defaultCommunityComments(sub.id)
            ),
            FeedPostBundle(
                bowl,
                listOf(
                    SimilarPhoto("bwl_1", "Bowl", localDrawableRes = R.drawable.img_food_bowl_1796474812106, isSelected = true),
                    SimilarPhoto("bwl_2", "Salmão", localDrawableRes = R.drawable.img_food_salmon_1796476621747),
                    SimilarPhoto("bwl_3", "Sub", localDrawableRes = R.drawable.img_food_sub_1796474811238)
                ),
                defaultCommunityComments(bowl.id)
            )
        )
    }

    fun salmonCommunityComments(foodId: String): List<FoodComment> = listOf(
        FoodComment(
            id = "c_sal_crit_1",
            foodId = foodId,
            category = CommentCategory.CRITICAL,
            authorName = "juliana.santos",
            authorHandle = "juliana.santos",
            authorInitials = "JS",
            avatarColorHex = 0xFF6D4C41,
            timeAgo = "2h",
            text = "O salmão veio seco e sem sabor. Pouca apresentação e o arroz estava passado.",
            likesCount = 12,
            decisorCount = 14,
            decisorAvatars = listOf("R" to 0xFF5C6BC0, "C" to 0xFFE53935, "P" to 0xFF00897B),
            replies = listOf(
                CommentReply("r_1", "c_sal_crit_1", "rafael.costa", "RC", "Concordo, faltou suculência no ponto.", "1h"),
                CommentReply("r_2", "c_sal_crit_1", "marina.fit", "MF", "Na unidade centro costuma ser melhor.", "45m"),
                CommentReply("r_3", "c_sal_crit_1", "pedro.lima", "PL", "Bem observado!", "20m")
            )
        ),
        FoodComment(
            id = "c_sal_crit_2",
            foodId = foodId,
            category = CommentCategory.CRITICAL,
            authorName = "pedro.lima",
            authorHandle = "pedro.lima",
            authorInitials = "PL",
            avatarColorHex = 0xFF37474F,
            timeAgo = "5h",
            text = "Faltou temperatura no peixe. O ponto não estava bom.",
            likesCount = 6,
            decisorCount = 5,
            decisorAvatars = listOf("J" to 0xFF1E88E5, "C" to 0xFF8E24AA),
            replies = listOf(
                CommentReply("r_4", "c_sal_crit_2", "juliana.santos", "JS", "Exato, chegou morno.", "3h")
            )
        ),
        FoodComment(
            id = "c_sal_alert_1",
            foodId = foodId,
            category = CommentCategory.ALERT,
            authorName = "rafael.costa",
            authorHandle = "rafael.costa",
            authorInitials = "RC",
            avatarColorHex = 0xFFF57C00,
            timeAgo = "3h",
            text = "Molho muito salgado, legumes sem tempero. Não voltaria.",
            likesCount = 8,
            decisorCount = 9,
            decisorAvatars = listOf("M" to 0xFFF57C00, "A" to 0xFF3949AB),
            aiScientificNote = "Molho shoyu concentra ~900mg de sódio por colher, elevando rapidamente a retenção hídrica.",
            aiAccuracyPercent = 92
        ),
        FoodComment(
            id = "c_sal_pos_1",
            foodId = foodId,
            category = CommentCategory.POSITIVE,
            authorName = "carla.mendes",
            authorHandle = "carla.mendes",
            authorInitials = "CM",
            avatarColorHex = 0xFF2E7D32,
            timeAgo = "4h",
            text = "Prato bem montado, sabores equilibrados e ingredientes frescos. Excelente experiência!",
            likesCount = 24,
            decisorCount = 19,
            isMarkedDecisor = true,
            decisorAvatars = listOf("L" to 0xFF2E7D32, "B" to 0xFF43A047, "T" to 0xFF00897B),
            replies = listOf(
                CommentReply("r_5", "c_sal_pos_1", "lucas.fit", "LF", "Excelente fonte de ômega-3!", "2h")
            )
        )
    )

    fun defaultCommunityComments(foodId: String): List<FoodComment> = listOf(
        FoodComment(
            id = "c_crit_1_$foodId",
            foodId = foodId,
            category = CommentCategory.CRITICAL,
            authorName = "Nutri Juliana",
            authorHandle = "nutri.juliana",
            authorInitials = "NJ",
            avatarColorHex = 0xFF6D4C41,
            timeAgo = "2 min atrás",
            text = "Atenção: alto em glúten, sódio e gorduras saturadas. Pode não ser ideal para o dia a dia.",
            likesCount = 18,
            decisorCount = 12,
            decisorAvatars = listOf("M" to 0xFF5C6BC0, "A" to 0xFFE53935),
            aiScientificNote = "O teor combinado de sódio (>1100mg) e gorduras saturadas do bacon + cheddar eleva a carga osmótica e lipídica pós-prandial.",
            aiAccuracyPercent = 91
        ),
        FoodComment(
            id = "c_crit_2_$foodId",
            foodId = foodId,
            category = CommentCategory.CRITICAL,
            authorName = "Dr. Food",
            authorHandle = "dr.food",
            authorInitials = "DF",
            avatarColorHex = 0xFF37474F,
            timeAgo = "5 min atrás",
            text = "Contêm farinha refinada e aditivos que podem irritar o intestino sensível.",
            likesCount = 11,
            decisorCount = 8,
            decisorAvatars = listOf("L" to 0xFF00897B, "R" to 0xFFD81B60),
            aiScientificNote = "Farinha de trigo refinada contém glúten (gliadina) e nitritos do bacon podem aumentar permeabilidade em sensíveis.",
            aiAccuracyPercent = 87
        ),
        FoodComment(
            id = "c_crit_3_$foodId",
            foodId = foodId,
            category = CommentCategory.CRITICAL,
            authorName = "Você",
            authorHandle = "voce",
            authorInitials = "VC",
            avatarColorHex = 0xFFE53935,
            timeAgo = "10 min atrás",
            text = "Caloria elevada e baixa fibra. Melhor como ocasião, não como hábito.",
            likesCount = 7,
            decisorCount = 5,
            isCurrentUser = true,
            decisorAvatars = listOf("J" to 0xFF1E88E5, "P" to 0xFF8E24AA),
            aiScientificNote = "Baixa proporção de fibras (<3g) em relação ao valor calórico (~685 kcal) reduz saciedade prolongada.",
            aiAccuracyPercent = 89
        ),
        FoodComment(
            id = "c_alert_1_$foodId",
            foodId = foodId,
            category = CommentCategory.ALERT,
            authorName = "Dra. Camila",
            authorHandle = "dra.camila",
            authorInitials = "DC",
            avatarColorHex = 0xFFF57C00,
            timeAgo = "14 min atrás",
            text = "Molho especial costuma concentrar açúcares ocultos e conservantes. Peça à parte.",
            likesCount = 9,
            decisorCount = 9,
            decisorAvatars = listOf("C" to 0xFFF57C00, "T" to 0xFF3949AB)
        ),
        FoodComment(
            id = "c_alert_2_$foodId",
            foodId = foodId,
            category = CommentCategory.ALERT,
            authorName = "Rafael Nutri",
            authorHandle = "rafael.nutri",
            authorInitials = "RN",
            avatarColorHex = 0xFF8D6E63,
            timeAgo = "21 min atrás",
            text = "Se você tem hipertensão, observe que o bacon + queijo já atingem metade do sódio diário.",
            likesCount = 14,
            decisorCount = 7,
            decisorAvatars = listOf("K" to 0xFF00ACC1)
        ),
        FoodComment(
            id = "c_pos_1_$foodId",
            foodId = foodId,
            category = CommentCategory.POSITIVE,
            authorName = "Coach Lucas",
            authorHandle = "coach.lucas",
            authorInitials = "CL",
            avatarColorHex = 0xFF2E7D32,
            timeAgo = "18 min atrás",
            text = "Boa fonte de proteína (~34g) e ferro biodisponível após treinos de força intensos.",
            likesCount = 21,
            decisorCount = 11,
            decisorAvatars = listOf("B" to 0xFF2E7D32, "F" to 0xFF43A047)
        ),
        FoodComment(
            id = "c_pos_2_$foodId",
            foodId = foodId,
            category = CommentCategory.POSITIVE,
            authorName = "Marina Alves",
            authorHandle = "marina.alves",
            authorInitials = "MA",
            avatarColorHex = 0xFF00897B,
            timeAgo = "32 min atrás",
            text = "Tomate e alface frescos ajudam a equilibrar minimamente com licopeno e fibras.",
            likesCount = 8,
            decisorCount = 6,
            decisorAvatars = listOf("E" to 0xFF26A69A)
        )
    )

    fun preferenceQuestions(): List<UserPreferenceQuestion> = listOf(
        UserPreferenceQuestion(
            key = "gluten_allergy",
            question = "Você tem alergia a glúten?",
            subtitle = "Responda para personalizar suas análises.",
            options = listOf("Sim, tenho", "Sensibilidade leve", "Não tenho")
        ),
        UserPreferenceQuestion(
            key = "lactose_intolerance",
            question = "Você tem intolerância à lactose?",
            subtitle = "Ajustamos alertas de queijos e molhos.",
            options = listOf("Sim, tenho", "Moderada", "Não tenho")
        ),
        UserPreferenceQuestion(
            key = "sodium_control",
            question = "Você controla ingestão de sódio?",
            subtitle = "Destacamos riscos cardiovasculares no topo.",
            options = listOf("Sim, rigoroso", "Moderado", "Não controlo")
        )
    )

    // --- Authentication (Supabase Auth + DataStore Persistence) ---
    suspend fun signIn(email: String, password: String): Result<UserSession> {
        if (!AppConfig.isSupabaseConfigured) {
            return Result.failure(IllegalStateException("Configure SUPABASE_ANON_KEY no painel Secrets para autenticar no Supabase."))
        }
        return runCatching {
            val response = supabaseApi.signInWithPassword(
                apiKey = AppConfig.supabaseAnonKey,
                body = SupabaseAuthRequest(email = email.trim(), password = password)
            )
            if (!response.isSuccessful) {
                val err = response.errorBody()?.string().orEmpty()
                error("Erro ao entrar (${response.code()}): ${err.take(160)}")
            }
            val body = response.body() ?: error("Resposta vazia do Supabase Auth.")
            val token = body.accessToken ?: error(body.errorDescription ?: body.msg ?: "Token ausente.")
            val userId = body.user?.id.orEmpty()
            val displayName = (body.user?.userMetadata?.get("display_name") as? String)
                ?.takeIf { it.isNotBlank() }
                ?: email.substringBefore("@").replaceFirstChar { it.uppercase() }

            val previousCredits = sessionStore.sessionFlow.first().credits
            val initialSession = UserSession(
                userId = userId,
                email = body.user?.email ?: email.trim(),
                displayName = displayName,
                accessToken = token,
                refreshToken = body.refreshToken.orEmpty(),
                points = sessionStore.sessionFlow.first().points,
                credits = previousCredits
            )
            sessionStore.saveSession(initialSession)
            val syncedCredits = fetchAndSyncProfileCredits(initialSession)
            syncDecisionsAndLikesFromSupabase(initialSession)
            initialSession.copy(credits = syncedCredits)
        }
    }

    suspend fun signUp(email: String, password: String, displayName: String): Result<UserSession> {
        if (!AppConfig.isSupabaseConfigured) {
            return Result.failure(IllegalStateException("Configure SUPABASE_ANON_KEY no painel Secrets para criar conta no Supabase."))
        }
        return runCatching {
            val cleanName = displayName.trim().ifBlank { email.substringBefore("@") }
            val response = supabaseApi.signUp(
                apiKey = AppConfig.supabaseAnonKey,
                body = SupabaseAuthRequest(
                    email = email.trim(),
                    password = password,
                    data = mapOf("display_name" to cleanName)
                )
            )
            if (!response.isSuccessful) {
                val err = response.errorBody()?.string().orEmpty()
                error("Erro ao criar conta (${response.code()}): ${err.take(160)}")
            }
            val body = response.body() ?: error("Resposta vazia do Supabase Auth.")
            val userId = body.user?.id.orEmpty()
            val token = body.accessToken.orEmpty()

            if (token.isBlank()) {
                error("Conta criada! Confirme seu e-mail para fazer login.")
            }

            val session = UserSession(
                userId = userId,
                email = body.user?.email ?: email.trim(),
                displayName = cleanName,
                accessToken = token,
                refreshToken = body.refreshToken.orEmpty(),
                points = 0,
                credits = INITIAL_FREE_CREDITS
            )
            sessionStore.saveSession(session)

            runCatching {
                supabaseApi.upsertProfile(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = "Bearer $token",
                    profile = SupabaseProfileDto(
                        id = userId,
                        displayName = cleanName,
                        points = 0,
                        credits = INITIAL_FREE_CREDITS
                    )
                )
            }
            session
        }
    }

    suspend fun fetchAndSyncProfileCredits(session: UserSession? = null): Int {
        val current = session ?: sessionStore.sessionFlow.first()
        if (!AppConfig.isSupabaseConfigured || !current.isAuthenticated) return current.credits
        return runCatching {
            val resp = supabaseApi.getProfile(
                apiKey = AppConfig.supabaseAnonKey,
                bearerToken = "Bearer ${current.accessToken}",
                idFilter = "eq.${current.userId}"
            )
            val remoteCredits = resp.body()?.firstOrNull()?.credits
            if (resp.isSuccessful && remoteCredits != null) {
                sessionStore.updateCredits(remoteCredits)
                remoteCredits
            } else {
                current.credits
            }
        }.getOrDefault(current.credits)
    }

    suspend fun consumeAiCredits(cost: Int = AI_ACTION_CREDIT_COST): Result<Int> = withContext(Dispatchers.IO) {
        val session = sessionStore.sessionFlow.first()
        if (session.credits < cost) {
            return@withContext Result.failure(InsufficientCreditsException(session.credits, cost))
        }
        if (AppConfig.isSupabaseConfigured && session.isAuthenticated) {
            val rpcResult = runCatching {
                val resp = supabaseApi.consumeAiCreditsRpc(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = "Bearer ${session.accessToken}",
                    payload = ConsumeCreditsRpcRequest(cost = cost)
                )
                if (resp.isSuccessful && resp.body() != null) {
                    val newBalance = resp.body()!!
                    sessionStore.updateCredits(newBalance)
                    Result.success(newBalance)
                } else {
                    val errText = resp.errorBody()?.string().orEmpty()
                    if (errText.contains("INSUFFICIENT_CREDITS", ignoreCase = true)) {
                        sessionStore.updateCredits(0)
                        Result.failure(InsufficientCreditsException(0, cost))
                    } else {
                        null
                    }
                }
            }.getOrNull()
            if (rpcResult != null) return@withContext rpcResult
        }

        val remaining = sessionStore.consumeCreditsLocally(cost)
        if (remaining != null) {
            Result.success(remaining)
        } else {
            Result.failure(InsufficientCreditsException(session.credits, cost))
        }
    }

    fun defaultCreditPackages(): List<CreditPackage> = listOf(
        CreditPackage(
            id = "pkg_5",
            name = "Pacote Inicial",
            description = "10 análises de alimentos com IA",
            priceReais = 5.00,
            creditsAmount = 50,
            bonusLabel = null
        ),
        CreditPackage(
            id = "pkg_20",
            name = "Pacote Popular",
            description = "50 análises de alimentos com IA",
            priceReais = 20.00,
            creditsAmount = 250,
            bonusLabel = "+25% créditos"
        ),
        CreditPackage(
            id = "pkg_50",
            name = "Pacote Pro",
            description = "150 análises de alimentos com IA",
            priceReais = 50.00,
            creditsAmount = 750,
            bonusLabel = "+50% créditos"
        )
    )

    suspend fun fetchCreditPackages(): List<CreditPackage> = withContext(Dispatchers.IO) {
        if (!AppConfig.isSupabaseConfigured) return@withContext defaultCreditPackages()
        val session = sessionStore.sessionFlow.first()
        val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
        runCatching {
            val resp = supabaseApi.getCreditPackages(AppConfig.supabaseAnonKey, bearer)
            val list = resp.body().orEmpty()
            if (resp.isSuccessful && list.isNotEmpty()) {
                list.map {
                    CreditPackage(
                        id = it.id,
                        name = it.name,
                        description = it.description,
                        priceReais = it.price,
                        creditsAmount = it.creditsAmount,
                        bonusLabel = it.bonusLabel
                    )
                }
            } else defaultCreditPackages()
        }.getOrDefault(defaultCreditPackages())
    }

    suspend fun fetchTransactions(): List<CreditTransactionRecord> = withContext(Dispatchers.IO) {
        val session = sessionStore.sessionFlow.first()
        if (!AppConfig.isSupabaseConfigured || !session.isAuthenticated) return@withContext emptyList()
        runCatching {
            val resp = supabaseApi.getTransactions(
                apiKey = AppConfig.supabaseAnonKey,
                bearerToken = "Bearer ${session.accessToken}",
                userIdFilter = "eq.${session.userId}"
            )
            if (!resp.isSuccessful) emptyList()
            else resp.body().orEmpty().map {
                CreditTransactionRecord(
                    id = it.id ?: UUID.randomUUID().toString(),
                    packageId = it.packageId,
                    mercadopagoPaymentId = it.mercadopagoPaymentId,
                    status = it.status,
                    amountReais = it.amount,
                    credits = it.credits,
                    createdAt = it.createdAt.orEmpty()
                )
            }
        }.getOrDefault(emptyList())
    }

    suspend fun createPixPayment(packageId: String): Result<PixPaymentState.PendingQr> = withContext(Dispatchers.IO) {
        val session = sessionStore.sessionFlow.first()
        if (!AppConfig.isSupabaseConfigured) {
            return@withContext Result.failure(IllegalStateException("Configure SUPABASE_ANON_KEY no painel Secrets."))
        }
        if (!session.isAuthenticated) {
            return@withContext Result.failure(IllegalStateException("Entre na sua conta (Perfil) para gerar o PIX e creditar seu saldo com segurança."))
        }
        runCatching {
            val resp = supabaseApi.createPixPayment(
                apiKey = AppConfig.supabaseAnonKey,
                bearerToken = "Bearer ${session.accessToken}",
                payload = CreatePixPaymentRequest(packageId = packageId)
            )
            if (!resp.isSuccessful) {
                val rawErr = resp.errorBody()?.string().orEmpty()
                val parsed = runCatching { JSONObject(rawErr).optString("error") }.getOrNull()
                error(parsed?.takeIf { it.isNotBlank() } ?: "Falha ao gerar PIX (${resp.code()}): ${rawErr.take(140)}")
            }
            val body = resp.body() ?: error("Resposta vazia ao gerar PIX.")
            val qr = body.qrCode ?: error(body.error ?: "QR Code PIX indisponível na resposta.")
            PixPaymentState.PendingQr(
                transactionId = body.transactionId ?: error("transaction_id ausente"),
                mercadopagoPaymentId = body.mercadopagoPaymentId.orEmpty(),
                packageId = packageId,
                amountReais = body.amount ?: 0.0,
                creditsToReceive = body.credits ?: 0,
                qrCode = qr,
                qrCodeBase64 = body.qrCodeBase64,
                ticketUrl = body.ticketUrl
            )
        }
    }

    suspend fun checkPixPaymentStatus(transactionId: String): Result<CheckPixStatusResponse> = withContext(Dispatchers.IO) {
        val session = sessionStore.sessionFlow.first()
        if (!AppConfig.isSupabaseConfigured || !session.isAuthenticated) {
            return@withContext Result.failure(IllegalStateException("Sessão expirada."))
        }
        runCatching {
            val resp = supabaseApi.checkPixStatus(
                apiKey = AppConfig.supabaseAnonKey,
                bearerToken = "Bearer ${session.accessToken}",
                payload = CheckPixStatusRequest(transactionId = transactionId)
            )
            if (!resp.isSuccessful) {
                error("Erro ao consultar status (${resp.code()})")
            }
            val body = resp.body() ?: error("Resposta vazia")
            if (body.status == "approved" && body.credits != null) {
                sessionStore.updateCredits(body.credits)
            }
            body
        }
    }

    suspend fun signOut() {
        val current = sessionStore.sessionFlow.first()
        if (AppConfig.isSupabaseConfigured && current.isAuthenticated) {
            runCatching {
                supabaseApi.signOut(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = "Bearer ${current.accessToken}"
                )
            }
        }
        sessionStore.clearSession()
    }

    // --- Supabase Sync Helpers ---
    suspend fun fetchRemoteFeedPosts(): List<FeedPostBundle> {
        if (!AppConfig.isSupabaseConfigured) return emptyList()
        val session = sessionStore.sessionFlow.first()
        val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
        return runCatching {
            val resp = supabaseApi.getFoodScans(
                apiKey = AppConfig.supabaseAnonKey,
                bearerToken = bearer,
                limit = 15
            )
            if (!resp.isSuccessful) return emptyList()
            resp.body().orEmpty().map { dto ->
                val fId = dto.foodId ?: dto.id ?: UUID.randomUUID().toString()
                val food = FoodItem(
                    id = fId,
                    name = dto.detectedName,
                    description = dto.aiDescription ?: "Escaneado pela comunidade",
                    authorName = dto.authorName ?: "Comunidade",
                    authorHandle = dto.authorHandle ?: "@comunidade",
                    postedTimeAgo = "recente",
                    imageUrl = dto.imageUrl,
                    localDrawableRes = if (dto.imageUrl == null) R.drawable.img_food_burger_1796474811734 else null,
                    nutritionTags = dto.nutritionTags.ifEmpty { listOf("Escaneado IA") },
                    ingredients = dto.detectedIngredients.ifEmpty { listOf("Consulte análise") },
                    caloriesKcal = dto.caloriesKcal,
                    sodiumMg = dto.sodiumMg,
                    likesCount = dto.likesCount ?: 0,
                    totalCommentsCount = dto.commentsCount ?: 0
                )
                val remoteComments = fetchRemoteComments(fId)
                FeedPostBundle(
                    food = food,
                    similarPhotos = listOf(
                        SimilarPhoto("sim_$fId", food.name.take(14), imageUrl = food.imageUrl, localDrawableRes = food.localDrawableRes, isSelected = true)
                    ) + defaultSimilarPhotos().map { it.copy(isSelected = false) },
                    comments = remoteComments.ifEmpty { defaultCommunityComments(fId) }
                )
            }
        }.getOrDefault(emptyList())
    }

    suspend fun fetchRemoteComments(foodId: String): List<FoodComment> {
        if (!AppConfig.isSupabaseConfigured) return emptyList()
        val session = sessionStore.sessionFlow.first()
        val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
        return runCatching {
            val resp = supabaseApi.getCommentsByFood(
                apiKey = AppConfig.supabaseAnonKey,
                bearerToken = bearer,
                foodIdFilter = "eq.$foodId"
            )
            if (!resp.isSuccessful) return emptyList()
            val dtos = resp.body().orEmpty()
            val repliesByParent = dtos.filter { it.parentCommentId != null }.groupBy { it.parentCommentId!! }
            dtos.filter { it.parentCommentId == null }.map { dto ->
                val cat = when (dto.category) {
                    CommentCategory.POSITIVE.dbValue -> CommentCategory.POSITIVE
                    CommentCategory.ALERT.dbValue -> CommentCategory.ALERT
                    else -> CommentCategory.CRITICAL
                }
                val initials = dto.authorName.split(" ")
                    .mapNotNull { it.firstOrNull()?.uppercaseChar() }
                    .take(2)
                    .joinToString("")
                    .ifBlank { "US" }
                val childReplies = repliesByParent[dto.id].orEmpty().map { r ->
                    CommentReply(
                        id = r.id ?: UUID.randomUUID().toString(),
                        commentId = dto.id ?: "",
                        authorName = r.authorName,
                        authorInitials = r.authorName.take(2).uppercase(),
                        text = r.content,
                        timeAgo = "agora"
                    )
                }
                FoodComment(
                    id = dto.id ?: UUID.randomUUID().toString(),
                    foodId = dto.foodId,
                    category = cat,
                    authorName = dto.authorName,
                    authorInitials = initials,
                    avatarColorHex = 0xFF455A64,
                    timeAgo = "recente",
                    text = dto.content,
                    likesCount = dto.likesCount,
                    decisorCount = dto.decisorCount,
                    isCurrentUser = dto.userId == session.userId && session.userId.isNotBlank(),
                    replies = childReplies
                )
            }
        }.getOrDefault(emptyList())
    }

    private suspend fun syncDecisionsAndLikesFromSupabase(session: UserSession) {
        if (!AppConfig.isSupabaseConfigured || !session.isAuthenticated) return
        val bearer = "Bearer ${session.accessToken}"
        runCatching {
            val resp = supabaseApi.getUserDecisions(
                apiKey = AppConfig.supabaseAnonKey,
                bearerToken = bearer,
                userIdFilter = "eq.${session.userId}"
            )
            if (resp.isSuccessful) {
                resp.body().orEmpty().forEach { dto ->
                    sessionStore.upsertPersonalListEntry(
                        PersonalListEntry(
                            id = dto.id ?: UUID.randomUUID().toString(),
                            foodId = dto.foodId,
                            foodName = dto.foodName,
                            decision = if (dto.decision == DecisionType.GOOD.dbValue) DecisionType.GOOD else DecisionType.BAD,
                            nutritionTags = dto.nutritionTags,
                            imageUrl = dto.imageUrl,
                            decidedAtLabel = "Sincronizado"
                        )
                    )
                }
            }
        }
        runCatching {
            val resp = supabaseApi.getUserPostLikes(AppConfig.supabaseAnonKey, bearer, "eq.${session.userId}")
            if (resp.isSuccessful) {
                sessionStore.setLikedPosts(resp.body().orEmpty().map { it.postId }.toSet())
            }
        }
        runCatching {
            val resp = supabaseApi.getUserCommentLikes(AppConfig.supabaseAnonKey, bearer, "eq.${session.userId}")
            if (resp.isSuccessful) {
                sessionStore.setLikedComments(resp.body().orEmpty().map { it.commentId }.toSet())
            }
        }
    }

    fun findMostSimilarBundle(
        queryHints: List<String>,
        catalog: List<FeedPostBundle>
    ): Pair<FeedPostBundle?, Int> {
        val withRealComments = catalog.filter { it.comments.isNotEmpty() }.ifEmpty { catalog }
        if (withRealComments.isEmpty()) return null to 90

        val normalizedHints = queryHints.joinToString(" ").lowercase()
        var bestBundle = withRealComments.first()
        var bestScore = -1

        withRealComments.forEach { bundle ->
            val searchable = (
                listOf(bundle.food.name, bundle.food.description) +
                    bundle.food.nutritionTags +
                    bundle.food.ingredients
                ).joinToString(" ").lowercase()
            var hits = 0
            normalizedHints.split(Regex("[\\s,._-]+"))
                .filter { it.length >= 3 }
                .forEach { token ->
                    if (searchable.contains(token)) hits += 2
                }
            if (hits > bestScore) {
                bestScore = hits
                bestBundle = bundle
            }
        }
        val similarity = when {
            bestScore >= 6 -> 96
            bestScore >= 3 -> 94
            bestScore >= 1 -> 91
            else -> 89
        }
        return bestBundle to similarity
    }

    // --- Photo Upload + Similarity Match (NO automatic AI consumption unless explicitly requested) ---
    suspend fun scanFoodPhoto(
        imageUri: Uri,
        existingCatalog: List<FeedPostBundle>,
        useAiVision: Boolean = false
    ): ScanPipelineOutcome = withContext(Dispatchers.IO) {
        val jpegBytes = compressUriToJpegBytes(imageUri)
            ?: return@withContext ScanPipelineOutcome.Failure("Não foi possível ler a imagem selecionada.")

        val session = sessionStore.sessionFlow.first()
        val authorName = if (session.isAuthenticated) session.displayName else "Você"
        val authorHandle = "@" + authorName.lowercase().replace(" ", ".")

        var uploadedUrl: String? = null
        if (AppConfig.isSupabaseConfigured) {
            val fileName = "scan_${System.currentTimeMillis()}_${UUID.randomUUID().toString().take(6)}.jpg"
            val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
            val uploadResp = runCatching {
                supabaseApi.uploadFoodImage(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = bearer,
                    fileName = fileName,
                    imageBody = jpegBytes.toRequestBody("image/jpeg".toMediaType())
                )
            }.getOrNull()
            if (uploadResp?.isSuccessful == true) {
                uploadedUrl = "${AppConfig.supabaseUrl}/storage/v1/object/public/food-scans/$fileName"
            }
        }

        if (!useAiVision || !AppConfig.isCloudflareConfigured) {
            val uriHint = imageUri.lastPathSegment.orEmpty()
            val (matchedBundle, similarity) = findMostSimilarBundle(listOf(uriHint), existingCatalog)
            val matchedFood = matchedBundle?.food
            val newFood = FoodItem(
                id = "scan_${System.currentTimeMillis()}",
                name = matchedFood?.name ?: "Prato capturado",
                description = matchedFood?.description ?: "Foto enviada pelo usuário · Toque em 'Analisar IA' para leitura nutricional detalhada.",
                authorName = authorName,
                authorHandle = authorHandle,
                postedTimeAgo = "agora",
                imageUrl = uploadedUrl,
                localUri = imageUri.toString(),
                nutritionTags = matchedFood?.nutritionTags ?: listOf("Foto do usuário", "Similaridade visual"),
                ingredients = matchedFood?.ingredients ?: listOf("Toque em 'Analisar IA' para listar ingredientes"),
                caloriesKcal = matchedFood?.caloriesKcal,
                sodiumMg = matchedFood?.sodiumMg,
                likesCount = 1,
                totalCommentsCount = matchedBundle?.comments?.size ?: 0,
                similarityPercent = similarity,
                matchedSimilarFoodId = matchedFood?.id,
                matchedSimilarFoodName = matchedFood?.name
            )

            if (AppConfig.isSupabaseConfigured) {
                val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
                runCatching {
                    supabaseApi.insertFoodScan(
                        apiKey = AppConfig.supabaseAnonKey,
                        bearerToken = bearer,
                        scan = SupabaseFoodScanDto(
                            userId = session.userId.ifBlank { null },
                            foodId = newFood.id,
                            detectedName = newFood.name,
                            imageUrl = uploadedUrl,
                            detectedIngredients = newFood.ingredients,
                            nutritionTags = newFood.nutritionTags,
                            aiDescription = newFood.description,
                            authorName = authorName,
                            authorHandle = authorHandle,
                            likesCount = 1,
                            commentsCount = newFood.totalCommentsCount
                        )
                    )
                }
            }

            return@withContext ScanPipelineOutcome.Success(
                detectedFood = newFood,
                uploadedImageUrl = uploadedUrl,
                resnetLabels = emptyList(),
                matchedExternalRecords = emptyList(),
                matchedSimilarBundle = matchedBundle,
                similarityPercent = similarity,
                usedCloudflareAi = false
            )
        }

        val base64 = Base64.encodeToString(jpegBytes, Base64.NO_WRAP)
        val resnetLabels = cloudflareAi.classifyWithResNet(jpegBytes).getOrDefault(emptyList())
        val visionResult = cloudflareAi.analyzeFoodImage(base64, resnetLabels)

        return@withContext visionResult.fold(
            onSuccess = { vision ->
                val externalMatches = searchUnifiedFoodDatabases(vision.foodName).getOrDefault(emptyList())
                val firstOff = externalMatches.firstOrNull { it.source == "Open Food Facts" }
                val firstUsda = externalMatches.firstOrNull { it.source == "USDA FoodData" }
                val (matchedBundle, similarity) = findMostSimilarBundle(
                    listOf(vision.foodName) + vision.nutritionTags + resnetLabels,
                    existingCatalog
                )

                val mergedTags = (vision.nutritionTags + externalMatches.flatMap { it.nutritionTags })
                    .distinct()
                    .take(6)
                    .ifEmpty { listOf("Analisado por IA") }

                val newFood = FoodItem(
                    id = "scan_${System.currentTimeMillis()}",
                    name = vision.foodName,
                    description = vision.description,
                    authorName = authorName,
                    authorHandle = authorHandle,
                    postedTimeAgo = "agora",
                    imageUrl = uploadedUrl,
                    localUri = imageUri.toString(),
                    nutritionTags = mergedTags,
                    ingredients = vision.ingredients.ifEmpty {
                        firstOff?.ingredients ?: firstUsda?.ingredients ?: listOf("Ingredientes em análise")
                    },
                    caloriesKcal = firstOff?.caloriesPer100g ?: firstUsda?.caloriesPer100g,
                    sodiumMg = firstOff?.sodiumMgPer100g ?: firstUsda?.sodiumMgPer100g,
                    likesCount = 1,
                    totalCommentsCount = matchedBundle?.comments?.size ?: 0,
                    openFoodFactsCode = firstOff?.externalId,
                    usdaFdcId = firstUsda?.externalId,
                    similarityPercent = similarity,
                    matchedSimilarFoodId = matchedBundle?.food?.id,
                    matchedSimilarFoodName = matchedBundle?.food?.name
                )

                if (AppConfig.isSupabaseConfigured) {
                    val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
                    runCatching {
                        supabaseApi.insertFoodScan(
                            apiKey = AppConfig.supabaseAnonKey,
                            bearerToken = bearer,
                            scan = SupabaseFoodScanDto(
                                userId = session.userId.ifBlank { null },
                                foodId = newFood.id,
                                detectedName = newFood.name,
                                imageUrl = uploadedUrl,
                                detectedIngredients = newFood.ingredients,
                                nutritionTags = newFood.nutritionTags,
                                aiDescription = newFood.description,
                                resnetLabels = resnetLabels,
                                authorName = authorName,
                                authorHandle = authorHandle,
                                likesCount = 1,
                                commentsCount = newFood.totalCommentsCount,
                                caloriesKcal = newFood.caloriesKcal,
                                sodiumMg = newFood.sodiumMg
                            )
                        )
                    }
                }

                ScanPipelineOutcome.Success(
                    detectedFood = newFood,
                    uploadedImageUrl = uploadedUrl,
                    resnetLabels = resnetLabels,
                    matchedExternalRecords = externalMatches,
                    matchedSimilarBundle = matchedBundle,
                    similarityPercent = similarity,
                    usedCloudflareAi = true
                )
            },
            onFailure = { err ->
                ScanPipelineOutcome.Failure(err.message ?: "Falha na chamada à Cloudflare Workers AI.")
            }
        )
    }

    // --- Comment Posting (Credit-free by default; AI cross-analysis only when explicitly requested) ---
    suspend fun postCommentAndAnalyze(
        food: FoodItem,
        commentText: String,
        category: CommentCategory,
        analyzeWithAi: Boolean = false
    ): Pair<FoodComment, Result<AiCrossAnalysis>?> = withContext(Dispatchers.IO) {
        val session = sessionStore.sessionFlow.first()
        var commentId = UUID.randomUUID().toString()
        val authorName = if (session.isAuthenticated) session.displayName else "Você"

        if (AppConfig.isSupabaseConfigured) {
            val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
            val insertResp = runCatching {
                supabaseApi.insertComment(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = bearer,
                    comment = SupabaseCommentDto(
                        foodId = food.id,
                        userId = session.userId.ifBlank { null },
                        authorName = authorName,
                        category = category.dbValue,
                        content = commentText.trim(),
                        decisorCount = 1,
                        likesCount = 1
                    )
                )
            }.getOrNull()
            insertResp?.body()?.firstOrNull()?.id?.let { remoteId -> commentId = remoteId }
        }

        val aiResult: Result<AiCrossAnalysis>? = if (analyzeWithAi) {
            cloudflareAi.crossAnalyzeComment(
                foodName = food.name,
                ingredients = food.ingredients,
                userComment = commentText.trim()
            ).map { res ->
                val analysis = AiCrossAnalysis(
                    id = UUID.randomUUID().toString(),
                    commentText = commentText.trim(),
                    scientificExplanation = res.scientificExplanation,
                    accuracyPercent = res.accuracyPercent,
                    matchedIngredients = res.matchedIngredients,
                    modelUsed = res.modelUsed
                )

                if (AppConfig.isSupabaseConfigured) {
                    val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
                    runCatching {
                        supabaseApi.insertAiAnalysis(
                            apiKey = AppConfig.supabaseAnonKey,
                            bearerToken = bearer,
                            analysis = SupabaseAiAnalysisDto(
                                userId = session.userId.ifBlank { null },
                                foodId = food.id,
                                commentText = analysis.commentText,
                                scientificExplanation = analysis.scientificExplanation,
                                accuracyPercent = analysis.accuracyPercent,
                                modelUsed = analysis.modelUsed
                            )
                        )
                    }
                }
                analysis
            }
        } else null

        val analysisSuccess = aiResult?.getOrNull()
        val comment = FoodComment(
            id = commentId,
            foodId = food.id,
            category = category,
            authorName = authorName,
            authorInitials = authorName.take(2).uppercase(),
            avatarColorHex = 0xFFE53935,
            timeAgo = "agora",
            text = commentText.trim(),
            likesCount = 1,
            decisorCount = 1,
            isCurrentUser = true,
            aiScientificNote = analysisSuccess?.scientificExplanation,
            aiAccuracyPercent = analysisSuccess?.accuracyPercent
        )

        comment to aiResult
    }

    suspend fun replyToComment(
        foodId: String,
        parentCommentId: String,
        replyText: String
    ): CommentReply = withContext(Dispatchers.IO) {
        val session = sessionStore.sessionFlow.first()
        val authorName = if (session.isAuthenticated) session.displayName else "Você"

        if (AppConfig.isSupabaseConfigured) {
            val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
            runCatching {
                supabaseApi.insertComment(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = bearer,
                    comment = SupabaseCommentDto(
                        foodId = foodId,
                        userId = session.userId.ifBlank { null },
                        authorName = authorName,
                        category = CommentCategory.ALERT.dbValue,
                        content = replyText.trim(),
                        decisorCount = 0,
                        parentCommentId = parentCommentId
                    )
                )
            }
        }

        CommentReply(
            id = UUID.randomUUID().toString(),
            commentId = parentCommentId,
            authorName = authorName,
            authorInitials = authorName.take(2).uppercase(),
            text = replyText.trim(),
            timeAgo = "agora"
        )
    }

    suspend fun toggleDecisor(comment: FoodComment): Pair<Boolean, Int> {
        val added = sessionStore.toggleDecisorComment(comment.id)
        val updatedCount = if (added) comment.decisorCount + 1 else maxOf(0, comment.decisorCount - 1)
        if (AppConfig.isSupabaseConfigured) {
            val session = sessionStore.sessionFlow.first()
            val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
            runCatching {
                supabaseApi.updateCommentCounts(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = bearer,
                    idFilter = "eq.${comment.id}",
                    payload = mapOf("decisor_count" to updatedCount)
                )
                if (session.isAuthenticated) {
                    if (added) {
                        supabaseApi.insertCommentDecisor(
                            apiKey = AppConfig.supabaseAnonKey,
                            bearerToken = bearer,
                            decisor = SupabaseCommentDecisorDto(
                                userId = session.userId,
                                commentId = comment.id,
                                authorName = session.displayName
                            )
                        )
                    } else {
                        supabaseApi.deleteCommentDecisor(
                            apiKey = AppConfig.supabaseAnonKey,
                            bearerToken = bearer,
                            userIdFilter = "eq.${session.userId}",
                            commentIdFilter = "eq.${comment.id}"
                        )
                    }
                }
            }
        }
        return added to updatedCount
    }

    suspend fun toggleCommentLike(comment: FoodComment): Pair<Boolean, Int> {
        val liked = sessionStore.toggleLikedComment(comment.id)
        val updatedCount = if (liked) comment.likesCount + 1 else maxOf(0, comment.likesCount - 1)
        if (AppConfig.isSupabaseConfigured) {
            val session = sessionStore.sessionFlow.first()
            val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
            runCatching {
                supabaseApi.updateCommentCounts(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = bearer,
                    idFilter = "eq.${comment.id}",
                    payload = mapOf("likes_count" to updatedCount)
                )
                if (session.isAuthenticated) {
                    if (liked) {
                        supabaseApi.insertCommentLike(
                            apiKey = AppConfig.supabaseAnonKey,
                            bearerToken = bearer,
                            like = SupabaseCommentLikeDto(userId = session.userId, commentId = comment.id)
                        )
                    } else {
                        supabaseApi.deleteCommentLike(
                            apiKey = AppConfig.supabaseAnonKey,
                            bearerToken = bearer,
                            userIdFilter = "eq.${session.userId}",
                            commentIdFilter = "eq.${comment.id}"
                        )
                    }
                }
            }
        }
        return liked to updatedCount
    }

    suspend fun togglePostLike(food: FoodItem): Pair<Boolean, Int> {
        val liked = sessionStore.toggleLikedPost(food.id)
        val updatedCount = if (liked) food.likesCount + 1 else maxOf(0, food.likesCount - 1)
        if (AppConfig.isSupabaseConfigured) {
            val session = sessionStore.sessionFlow.first()
            val bearer = if (session.isAuthenticated) "Bearer ${session.accessToken}" else "Bearer ${AppConfig.supabaseAnonKey}"
            runCatching {
                supabaseApi.updateFoodScanLikes(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = bearer,
                    foodIdFilter = "eq.${food.id}",
                    payload = mapOf("likes_count" to updatedCount)
                )
                if (session.isAuthenticated) {
                    if (liked) {
                        supabaseApi.insertPostLike(
                            apiKey = AppConfig.supabaseAnonKey,
                            bearerToken = bearer,
                            like = SupabasePostLikeDto(userId = session.userId, postId = food.id)
                        )
                    } else {
                        supabaseApi.deletePostLike(
                            apiKey = AppConfig.supabaseAnonKey,
                            bearerToken = bearer,
                            userIdFilter = "eq.${session.userId}",
                            postIdFilter = "eq.${food.id}"
                        )
                    }
                }
            }
        }
        return liked to updatedCount
    }

    suspend fun recordDecision(food: FoodItem, decision: DecisionType) {
        val entry = PersonalListEntry(
            id = UUID.randomUUID().toString(),
            foodId = food.id,
            foodName = food.name,
            decision = decision,
            nutritionTags = food.nutritionTags,
            imageUrl = food.imageUrl,
            localDrawableRes = food.localDrawableRes,
            localUri = food.localUri,
            decidedAtLabel = "Hoje"
        )
        sessionStore.upsertPersonalListEntry(entry)

        val session = sessionStore.sessionFlow.first()
        if (AppConfig.isSupabaseConfigured && session.isAuthenticated) {
            runCatching {
                supabaseApi.upsertDecision(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = "Bearer ${session.accessToken}",
                    decision = SupabaseDecisionDto(
                        userId = session.userId,
                        foodId = food.id,
                        foodName = food.name,
                        decision = decision.dbValue,
                        imageUrl = food.imageUrl,
                        nutritionTags = food.nutritionTags
                    )
                )
            }
        }
    }

    suspend fun savePreferenceAnswer(questionKey: String, answer: String) {
        sessionStore.savePreferenceAnswer(questionKey, answer)
        val session = sessionStore.sessionFlow.first()
        if (AppConfig.isSupabaseConfigured && session.isAuthenticated) {
            runCatching {
                supabaseApi.upsertPreference(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = "Bearer ${session.accessToken}",
                    preference = SupabasePreferenceDto(
                        userId = session.userId,
                        preferenceKey = questionKey,
                        preferenceValue = answer
                    )
                )
            }
        }
    }

    suspend fun claimReadingReward(points: Int = 15) {
        sessionStore.addPoints(points)
        val session = sessionStore.sessionFlow.first()
        if (AppConfig.isSupabaseConfigured && session.isAuthenticated) {
            runCatching {
                supabaseApi.upsertProfile(
                    apiKey = AppConfig.supabaseAnonKey,
                    bearerToken = "Bearer ${session.accessToken}",
                    profile = SupabaseProfileDto(
                        id = session.userId,
                        displayName = session.displayName,
                        points = session.points
                    )
                )
            }
        }
    }

    suspend fun searchUnifiedFoodDatabases(query: String): Result<List<ExternalFoodRecord>> = withContext(Dispatchers.IO) {
        if (query.isBlank()) return@withContext Result.success(emptyList())
        runCatching {
            coroutineScope {
                val offDeferred = async {
                    runCatching {
                        val resp = openFoodFactsApi.searchFoods(searchTerms = query.trim(), pageSize = 5)
                        if (!resp.isSuccessful) emptyList()
                        else resp.body()?.products.orEmpty().mapNotNull { p ->
                            val title = p.productNamePt?.takeIf { it.isNotBlank() }
                                ?: p.productName?.takeIf { it.isNotBlank() }
                                ?: return@mapNotNull null
                            val tags = buildList {
                                p.nutriments?.sodiumGrams100g?.let { if (it >= 0.6) add("Alto em sódio") }
                                p.nutriments?.saturatedFat100g?.let { if (it >= 5.0) add("Gordura saturada") }
                                p.nutriments?.sugars100g?.let { if (it >= 15.0) add("Alto em açúcar") }
                                p.nutriments?.energyKcal100g?.let { if (it >= 300.0) add("Calorias elevadas") }
                                p.allergensTags.orEmpty().forEach { tag ->
                                    if (tag.contains("gluten", ignoreCase = true)) add("Glúten")
                                    if (tag.contains("milk", ignoreCase = true)) add("Lactose")
                                }
                            }.distinct()
                            val ingredientsRaw = p.ingredientsTextPt?.takeIf { it.isNotBlank() }
                                ?: p.ingredientsText.orEmpty()
                            ExternalFoodRecord(
                                source = "Open Food Facts",
                                externalId = p.code.orEmpty(),
                                name = title,
                                brand = p.brands?.takeIf { it.isNotBlank() } ?: "Open Food Facts",
                                ingredients = ingredientsRaw.split(",").map { it.trim() }.filter { it.isNotBlank() }.take(8),
                                nutritionTags = tags,
                                caloriesPer100g = p.nutriments?.energyKcal100g?.toInt(),
                                sodiumMgPer100g = p.nutriments?.sodiumGrams100g?.times(1000)?.toInt(),
                                nutriScore = p.nutriScoreGrade?.uppercase(),
                                imageUrl = p.imageFrontSmallUrl
                            )
                        }
                    }.getOrDefault(emptyList())
                }

                val usdaDeferred = async {
                    runCatching {
                        val resp = usdaApi.searchFoods(query = query.trim(), apiKey = AppConfig.usdaApiKey, pageSize = 5)
                        if (!resp.isSuccessful) emptyList()
                        else resp.body()?.foods.orEmpty().map { u ->
                            val energy = u.foodNutrients.firstOrNull {
                                it.nutrientName.contains("Energy", ignoreCase = true)
                            }?.value?.toInt()
                            val sodium = u.foodNutrients.firstOrNull {
                                it.nutrientName.contains("Sodium", ignoreCase = true)
                            }?.value?.toInt()
                            val tags = buildList {
                                if ((sodium ?: 0) >= 600) add("Alto em sódio")
                                if ((energy ?: 0) >= 300) add("Calorias elevadas")
                            }
                            ExternalFoodRecord(
                                source = "USDA FoodData",
                                externalId = u.fdcId.toString(),
                                name = u.description,
                                brand = u.brandOwner ?: "USDA Padrão",
                                ingredients = u.ingredients.orEmpty().split(",").map { it.trim() }.filter { it.isNotBlank() }.take(8),
                                nutritionTags = tags,
                                caloriesPer100g = energy,
                                sodiumMgPer100g = sodium,
                                nutriScore = null,
                                imageUrl = null
                            )
                        }
                    }.getOrDefault(emptyList())
                }

                offDeferred.await() + usdaDeferred.await()
            }
        }
    }

    suspend fun chatWithAi(
        userMessage: String,
        food: FoodItem,
        attachedImageUri: Uri? = null,
        usePostPhoto: Boolean = false
    ): Result<ChatMessage> = withContext(Dispatchers.IO) {
        val imageBytes: ByteArray? = when {
            attachedImageUri != null -> compressUriToJpegBytes(attachedImageUri)
            usePostPhoto && !food.localUri.isNullOrBlank() -> compressUriToJpegBytes(Uri.parse(food.localUri))
            usePostPhoto && food.localDrawableRes != null -> compressDrawableToJpegBytes(food.localDrawableRes)
            usePostPhoto && !food.imageUrl.isNullOrBlank() -> compressRemoteImageToJpegBytes(food.imageUrl)
            else -> null
        }
        val base64 = imageBytes?.let { Base64.encodeToString(it, Base64.NO_WRAP) }
        val result = cloudflareAi.chatNutritionAssistant(
            userMessage = userMessage,
            foodName = food.name,
            ingredients = food.ingredients,
            base64Jpeg = base64
        )
        result.map { structured ->
            ChatMessage(
                id = "ai_${UUID.randomUUID()}",
                isFromUser = false,
                text = structured.introText,
                timestampLabel = currentTimeHHmm(),
                possibleCauses = structured.possibleCauses,
                accuracyPercent = structured.accuracyPercent,
                recommendations = structured.recommendations
            )
        }
    }

    suspend fun recognizeLiveCameraFrame(jpegBytes: ByteArray): Result<LiveCameraRecognition> = withContext(Dispatchers.IO) {
        if (!AppConfig.isCloudflareConfigured) {
            return@withContext Result.failure(
                IllegalStateException("CLOUDFLARE_ACCOUNT_ID ou CLOUDFLARE_API_TOKEN pendentes no painel Secrets.")
            )
        }
        val compressed = compressRawBytesToJpeg(jpegBytes) ?: jpegBytes
        val resnetHints = cloudflareAi.classifyWithResNet(compressed).getOrDefault(emptyList())
        val base64 = Base64.encodeToString(compressed, Base64.NO_WRAP)
        cloudflareAi.analyzeFoodImage(base64, resnetHints).map { vision ->
            val chips = vision.ingredients.take(4).map { ing ->
                ingredientEmoji(ing) to ing
            }
            LiveCameraRecognition(
                foodName = vision.foodName,
                confidencePercent = if (vision.resnetLabels.isNotEmpty()) 96 else 92,
                ingredientChips = chips
            )
        }
    }

    private fun ingredientEmoji(ingredient: String): String {
        val lower = ingredient.lowercase()
        return when {
            lower.contains("queijo") || lower.contains("cheddar") || lower.contains("parmes") -> "🧀"
            lower.contains("alface") || lower.contains("folha") || lower.contains("rúcula") || lower.contains("salada") -> "🥬"
            lower.contains("tomate") -> "🍅"
            lower.contains("cebola") -> "🧅"
            lower.contains("carne") || lower.contains("hambúrguer") || lower.contains("bacon") -> "🥩"
            lower.contains("salmão") || lower.contains("peixe") -> "🐟"
            lower.contains("pão") || lower.contains("massa") || lower.contains("farinha") -> "🍞"
            lower.contains("abacate") -> "🥑"
            else -> "🥗"
        }
    }

    private fun currentTimeHHmm(): String {
        return SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
    }

    private fun compressUriToJpegBytes(uri: Uri): ByteArray? {
        return runCatching {
            val rawBitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream)
            } ?: return null
            scaleAndEncodeJpeg(rawBitmap)
        }.getOrNull()
    }

    private fun compressDrawableToJpegBytes(@DrawableRes resId: Int): ByteArray? {
        return runCatching {
            val rawBitmap = BitmapFactory.decodeResource(context.resources, resId) ?: return null
            scaleAndEncodeJpeg(rawBitmap)
        }.getOrNull()
    }

    private fun compressRemoteImageToJpegBytes(url: String): ByteArray? {
        return runCatching {
            val req = Request.Builder().url(url).get().build()
            NetworkModule.okHttpClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return null
                val bytes = resp.body?.bytes() ?: return null
                compressRawBytesToJpeg(bytes)
            }
        }.getOrNull()
    }

    private fun compressRawBytesToJpeg(bytes: ByteArray): ByteArray? {
        return runCatching {
            val rawBitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size) ?: return null
            scaleAndEncodeJpeg(rawBitmap)
        }.getOrNull()
    }

    private fun scaleAndEncodeJpeg(rawBitmap: Bitmap): ByteArray {
        val maxDim = 960
        val scale = minOf(maxDim.toFloat() / rawBitmap.width, maxDim.toFloat() / rawBitmap.height, 1f)
        val targetW = (rawBitmap.width * scale).toInt().coerceAtLeast(1)
        val targetH = (rawBitmap.height * scale).toInt().coerceAtLeast(1)
        val scaled = if (scale < 1f) Bitmap.createScaledBitmap(rawBitmap, targetW, targetH, true) else rawBitmap

        return ByteArrayOutputStream().use { out ->
            scaled.compress(Bitmap.CompressFormat.JPEG, 82, out)
            out.toByteArray()
        }
    }
}
