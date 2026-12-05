package com.example.data.model

import androidx.annotation.DrawableRes

enum class CommentCategory(val label: String, val dbValue: String) {
    CRITICAL("Críticos", "critical"),
    ALERT("Alertas", "alert"),
    POSITIVE("Positivos", "positive")
}

enum class DecisionType(val label: String, val dbValue: String) {
    GOOD("BOM PARA MIM", "good"),
    BAD("RUIM PARA MIM", "bad")
}

data class SimilarPhoto(
    val id: String,
    val label: String,
    val imageUrl: String? = null,
    @DrawableRes val localDrawableRes: Int? = null,
    val localUri: String? = null,
    val isSelected: Boolean = false
)

data class CommentReply(
    val id: String,
    val commentId: String,
    val authorName: String,
    val authorInitials: String,
    val text: String,
    val timeAgo: String
)

data class FoodComment(
    val id: String,
    val foodId: String,
    val category: CommentCategory,
    val authorName: String,
    val authorHandle: String = authorName.lowercase().replace(" ", "."),
    val authorInitials: String,
    val avatarColorHex: Long,
    val timeAgo: String,
    val text: String,
    val likesCount: Int = 0,
    val isLikedByUser: Boolean = false,
    val decisorCount: Int,
    val isMarkedDecisor: Boolean = false,
    val isCurrentUser: Boolean = false,
    val decisorAvatars: List<Pair<String, Long>> = emptyList(),
    val replies: List<CommentReply> = emptyList(),
    val aiScientificNote: String? = null,
    val aiAccuracyPercent: Int? = null
)

data class FoodItem(
    val id: String,
    val name: String,
    val description: String,
    val authorName: String = "Nutri Juliana",
    val authorHandle: String = "@nutri.juliana",
    val postedTimeAgo: String = "2h",
    val imageUrl: String? = null,
    @DrawableRes val localDrawableRes: Int? = null,
    val localUri: String? = null,
    val nutritionTags: List<String>,
    val ingredients: List<String>,
    val caloriesKcal: Int? = null,
    val sodiumMg: Int? = null,
    val likesCount: Int = 48,
    val isLikedByUser: Boolean = false,
    val totalCommentsCount: Int = 27,
    val openFoodFactsCode: String? = null,
    val usdaFdcId: String? = null,
    val similarityPercent: Int? = null,
    val matchedSimilarFoodId: String? = null,
    val matchedSimilarFoodName: String? = null
)

data class FeedPostBundle(
    val food: FoodItem,
    val similarPhotos: List<SimilarPhoto>,
    val comments: List<FoodComment>
)

data class AiCrossAnalysis(
    val id: String,
    val commentText: String,
    val scientificExplanation: String,
    val accuracyPercent: Int,
    val matchedIngredients: List<String>,
    val modelUsed: String
)

data class UserSession(
    val userId: String = "",
    val email: String = "",
    val displayName: String = "Visitante",
    val accessToken: String = "",
    val refreshToken: String = "",
    val points: Int = 0,
    val credits: Int = 50
) {
    val isAuthenticated: Boolean
        get() = accessToken.isNotBlank() && userId.isNotBlank()
}

data class CreditPackage(
    val id: String,
    val name: String,
    val description: String,
    val priceReais: Double,
    val creditsAmount: Int,
    val bonusLabel: String? = null
)

data class CreditTransactionRecord(
    val id: String,
    val packageId: String,
    val mercadopagoPaymentId: String? = null,
    val status: String,
    val amountReais: Double,
    val credits: Int,
    val createdAt: String = ""
)

sealed interface PixPaymentState {
    data object Idle : PixPaymentState
    data class Creating(val packageId: String) : PixPaymentState
    data class PendingQr(
        val transactionId: String,
        val mercadopagoPaymentId: String,
        val packageId: String,
        val amountReais: Double,
        val creditsToReceive: Int,
        val qrCode: String,
        val qrCodeBase64: String? = null,
        val ticketUrl: String? = null,
        val statusMessage: String = "Aguardando pagamento PIX..."
    ) : PixPaymentState

    data class Approved(
        val creditsAdded: Int,
        val newBalance: Int
    ) : PixPaymentState

    data class Error(val message: String) : PixPaymentState
}

data class PersonalListEntry(
    val id: String,
    val foodId: String,
    val foodName: String,
    val decision: DecisionType,
    val nutritionTags: List<String>,
    val imageUrl: String? = null,
    @DrawableRes val localDrawableRes: Int? = null,
    val localUri: String? = null,
    val decidedAtLabel: String
)

data class UserPreferenceQuestion(
    val key: String,
    val question: String,
    val subtitle: String,
    val options: List<String>,
    val selectedOption: String? = null
)

data class ExternalFoodRecord(
    val source: String,
    val externalId: String,
    val name: String,
    val brand: String,
    val ingredients: List<String>,
    val nutritionTags: List<String>,
    val caloriesPer100g: Int?,
    val sodiumMgPer100g: Int?,
    val nutriScore: String?,
    val imageUrl: String?
)

data class ChatMessage(
    val id: String,
    val isFromUser: Boolean,
    val text: String,
    val imageUri: String? = null,
    val timestampLabel: String,
    val possibleCauses: List<String> = emptyList(),
    val accuracyPercent: Int? = null,
    val recommendations: List<String> = emptyList()
)

data class LiveCameraRecognition(
    val foodName: String,
    val confidencePercent: Int,
    val ingredientChips: List<Pair<String, String>>
)
