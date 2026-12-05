package com.example.data.remote

import com.squareup.moshi.Json
import com.squareup.moshi.JsonClass
import okhttp3.RequestBody
import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Headers
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

@JsonClass(generateAdapter = true)
data class SupabaseAuthRequest(
    val email: String,
    val password: String,
    val data: Map<String, String>? = null
)

@JsonClass(generateAdapter = true)
data class SupabaseAuthUser(
    val id: String = "",
    val email: String? = null,
    @Json(name = "user_metadata") val userMetadata: Map<String, Any?>? = null
)

@JsonClass(generateAdapter = true)
data class SupabaseAuthResponse(
    @Json(name = "access_token") val accessToken: String? = null,
    @Json(name = "refresh_token") val refreshToken: String? = null,
    @Json(name = "token_type") val tokenType: String? = null,
    @Json(name = "expires_in") val expiresIn: Int? = null,
    val user: SupabaseAuthUser? = null,
    val msg: String? = null,
    @Json(name = "error_description") val errorDescription: String? = null
)

@JsonClass(generateAdapter = true)
data class SupabaseProfileDto(
    val id: String? = null,
    @Json(name = "display_name") val displayName: String? = null,
    val points: Int? = null,
    @Json(name = "avatar_url") val avatarUrl: String? = null
)

@JsonClass(generateAdapter = true)
data class SupabaseFoodDto(
    val id: String? = null,
    val name: String,
    val description: String? = null,
    @Json(name = "image_url") val imageUrl: String? = null,
    val ingredients: List<String> = emptyList(),
    @Json(name = "nutrition_tags") val nutritionTags: List<String> = emptyList(),
    @Json(name = "calories_kcal") val caloriesKcal: Int? = null,
    @Json(name = "sodium_mg") val sodiumMg: Int? = null,
    @Json(name = "open_food_facts_code") val openFoodFactsCode: String? = null,
    @Json(name = "usda_fdc_id") val usdaFdcId: String? = null
)

@JsonClass(generateAdapter = true)
data class SupabaseFoodScanDto(
    val id: String? = null,
    @Json(name = "user_id") val userId: String? = null,
    @Json(name = "food_id") val foodId: String? = null,
    @Json(name = "detected_name") val detectedName: String,
    @Json(name = "image_url") val imageUrl: String? = null,
    @Json(name = "detected_ingredients") val detectedIngredients: List<String> = emptyList(),
    @Json(name = "nutrition_tags") val nutritionTags: List<String> = emptyList(),
    @Json(name = "ai_description") val aiDescription: String? = null,
    @Json(name = "resnet_labels") val resnetLabels: List<String> = emptyList(),
    @Json(name = "author_name") val authorName: String? = null,
    @Json(name = "author_handle") val authorHandle: String? = null,
    @Json(name = "likes_count") val likesCount: Int? = null,
    @Json(name = "comments_count") val commentsCount: Int? = null,
    @Json(name = "calories_kcal") val caloriesKcal: Int? = null,
    @Json(name = "sodium_mg") val sodiumMg: Int? = null,
    @Json(name = "created_at") val createdAt: String? = null
)

@JsonClass(generateAdapter = true)
data class SupabaseCommentDto(
    val id: String? = null,
    @Json(name = "food_id") val foodId: String,
    @Json(name = "user_id") val userId: String? = null,
    @Json(name = "author_name") val authorName: String,
    val category: String,
    val content: String,
    @Json(name = "decisor_count") val decisorCount: Int = 0,
    @Json(name = "likes_count") val likesCount: Int = 0,
    @Json(name = "parent_comment_id") val parentCommentId: String? = null,
    @Json(name = "created_at") val createdAt: String? = null
)

@JsonClass(generateAdapter = true)
data class SupabasePostLikeDto(
    val id: String? = null,
    @Json(name = "user_id") val userId: String,
    @Json(name = "post_id") val postId: String
)

@JsonClass(generateAdapter = true)
data class SupabaseCommentLikeDto(
    val id: String? = null,
    @Json(name = "user_id") val userId: String,
    @Json(name = "comment_id") val commentId: String
)

@JsonClass(generateAdapter = true)
data class SupabaseCommentDecisorDto(
    val id: String? = null,
    @Json(name = "user_id") val userId: String,
    @Json(name = "comment_id") val commentId: String,
    @Json(name = "author_name") val authorName: String
)

@JsonClass(generateAdapter = true)
data class SupabaseDecisionDto(
    val id: String? = null,
    @Json(name = "user_id") val userId: String,
    @Json(name = "food_id") val foodId: String,
    @Json(name = "food_name") val foodName: String,
    val decision: String,
    @Json(name = "image_url") val imageUrl: String? = null,
    @Json(name = "nutrition_tags") val nutritionTags: List<String> = emptyList(),
    @Json(name = "created_at") val createdAt: String? = null
)

@JsonClass(generateAdapter = true)
data class SupabasePreferenceDto(
    val id: String? = null,
    @Json(name = "user_id") val userId: String,
    @Json(name = "preference_key") val preferenceKey: String,
    @Json(name = "preference_value") val preferenceValue: String
)

@JsonClass(generateAdapter = true)
data class SupabaseAiAnalysisDto(
    val id: String? = null,
    @Json(name = "user_id") val userId: String? = null,
    @Json(name = "food_id") val foodId: String,
    @Json(name = "comment_text") val commentText: String,
    @Json(name = "scientific_explanation") val scientificExplanation: String,
    @Json(name = "accuracy_percent") val accuracyPercent: Int,
    @Json(name = "model_used") val modelUsed: String
)

@JsonClass(generateAdapter = true)
data class StorageUploadResponse(
    @Json(name = "Key") val key: String? = null,
    @Json(name = "Id") val id: String? = null
)

interface SupabaseApi {

    // --- Auth (GoTrue) ---
    @POST("auth/v1/signup")
    suspend fun signUp(
        @Header("apikey") apiKey: String,
        @Body body: SupabaseAuthRequest
    ): Response<SupabaseAuthResponse>

    @POST("auth/v1/token?grant_type=password")
    suspend fun signInWithPassword(
        @Header("apikey") apiKey: String,
        @Body body: SupabaseAuthRequest
    ): Response<SupabaseAuthResponse>

    @POST("auth/v1/logout")
    suspend fun signOut(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String
    ): Response<ResponseBody>

    // --- Profiles ---
    @GET("rest/v1/profiles")
    suspend fun getProfile(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("id") idFilter: String,
        @Query("select") select: String = "*"
    ): Response<List<SupabaseProfileDto>>

    @Headers("Prefer: resolution=merge-duplicates,return=representation")
    @POST("rest/v1/profiles")
    suspend fun upsertProfile(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body profile: SupabaseProfileDto
    ): Response<List<SupabaseProfileDto>>

    // --- Foods ---
    @GET("rest/v1/foods")
    suspend fun getFoods(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("select") select: String = "*",
        @Query("limit") limit: Int = 20
    ): Response<List<SupabaseFoodDto>>

    @Headers("Prefer: return=representation")
    @POST("rest/v1/foods")
    suspend fun insertFood(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body food: SupabaseFoodDto
    ): Response<List<SupabaseFoodDto>>

    // --- Food Scans (TikTok-style feed posts) ---
    @GET("rest/v1/food_scans")
    suspend fun getFoodScans(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("select") select: String = "*",
        @Query("order") order: String = "created_at.desc",
        @Query("limit") limit: Int = 25
    ): Response<List<SupabaseFoodScanDto>>

    @Headers("Prefer: return=representation")
    @POST("rest/v1/food_scans")
    suspend fun insertFoodScan(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body scan: SupabaseFoodScanDto
    ): Response<List<SupabaseFoodScanDto>>

    @Headers("Prefer: return=representation")
    @PATCH("rest/v1/food_scans")
    suspend fun updateFoodScanLikes(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("food_id") foodIdFilter: String,
        @Body payload: Map<String, Int>
    ): Response<List<SupabaseFoodScanDto>>

    // --- Comments ---
    @GET("rest/v1/comments")
    suspend fun getCommentsByFood(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("food_id") foodIdFilter: String,
        @Query("select") select: String = "*",
        @Query("order") order: String = "decisor_count.desc,created_at.desc"
    ): Response<List<SupabaseCommentDto>>

    @Headers("Prefer: return=representation")
    @POST("rest/v1/comments")
    suspend fun insertComment(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body comment: SupabaseCommentDto
    ): Response<List<SupabaseCommentDto>>

    @Headers("Prefer: return=representation")
    @PATCH("rest/v1/comments")
    suspend fun updateCommentCounts(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("id") idFilter: String,
        @Body payload: Map<String, Int>
    ): Response<List<SupabaseCommentDto>>

    // --- Post Likes & Comment Likes & Decisors ---
    @GET("rest/v1/post_likes")
    suspend fun getUserPostLikes(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("user_id") userIdFilter: String,
        @Query("select") select: String = "post_id"
    ): Response<List<SupabasePostLikeDto>>

    @Headers("Prefer: resolution=merge-duplicates,return=representation")
    @POST("rest/v1/post_likes")
    suspend fun insertPostLike(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body like: SupabasePostLikeDto
    ): Response<List<SupabasePostLikeDto>>

    @DELETE("rest/v1/post_likes")
    suspend fun deletePostLike(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("user_id") userIdFilter: String,
        @Query("post_id") postIdFilter: String
    ): Response<ResponseBody>

    @GET("rest/v1/comment_likes")
    suspend fun getUserCommentLikes(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("user_id") userIdFilter: String,
        @Query("select") select: String = "comment_id"
    ): Response<List<SupabaseCommentLikeDto>>

    @Headers("Prefer: resolution=merge-duplicates,return=representation")
    @POST("rest/v1/comment_likes")
    suspend fun insertCommentLike(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body like: SupabaseCommentLikeDto
    ): Response<List<SupabaseCommentLikeDto>>

    @DELETE("rest/v1/comment_likes")
    suspend fun deleteCommentLike(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("user_id") userIdFilter: String,
        @Query("comment_id") commentIdFilter: String
    ): Response<ResponseBody>

    @Headers("Prefer: resolution=merge-duplicates,return=representation")
    @POST("rest/v1/comment_decisors")
    suspend fun insertCommentDecisor(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body decisor: SupabaseCommentDecisorDto
    ): Response<List<SupabaseCommentDecisorDto>>

    @DELETE("rest/v1/comment_decisors")
    suspend fun deleteCommentDecisor(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("user_id") userIdFilter: String,
        @Query("comment_id") commentIdFilter: String
    ): Response<ResponseBody>

    // --- Decisions (BOM PARA MIM / RUIM PARA MIM) ---
    @GET("rest/v1/decisions")
    suspend fun getUserDecisions(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Query("user_id") userIdFilter: String,
        @Query("select") select: String = "*",
        @Query("order") order: String = "created_at.desc"
    ): Response<List<SupabaseDecisionDto>>

    @Headers("Prefer: resolution=merge-duplicates,return=representation")
    @POST("rest/v1/decisions")
    suspend fun upsertDecision(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body decision: SupabaseDecisionDto
    ): Response<List<SupabaseDecisionDto>>

    // --- User Preferences ---
    @Headers("Prefer: resolution=merge-duplicates,return=representation")
    @POST("rest/v1/user_preferences")
    suspend fun upsertPreference(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body preference: SupabasePreferenceDto
    ): Response<List<SupabasePreferenceDto>>

    // --- AI Analyses ---
    @Headers("Prefer: return=representation")
    @POST("rest/v1/ai_analyses")
    suspend fun insertAiAnalysis(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Body analysis: SupabaseAiAnalysisDto
    ): Response<List<SupabaseAiAnalysisDto>>

    // --- Storage (food-scans bucket) ---
    @POST("storage/v1/object/food-scans/{fileName}")
    suspend fun uploadFoodImage(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearerToken: String,
        @Header("x-upsert") upsert: String = "true",
        @Path("fileName") fileName: String,
        @Body imageBody: RequestBody
    ): Response<StorageUploadResponse>
}
