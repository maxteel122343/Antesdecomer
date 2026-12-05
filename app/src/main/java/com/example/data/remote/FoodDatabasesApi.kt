package com.example.data.remote

import com.squareup.moshi.Json
import com.squareup.moshi.JsonClass
import retrofit2.Response
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.Path
import retrofit2.http.Query

// --- Open Food Facts API v2 ---
@JsonClass(generateAdapter = true)
data class OffSearchResponse(
    val count: Int = 0,
    val products: List<OffProductDto> = emptyList()
)

@JsonClass(generateAdapter = true)
data class OffSingleProductResponse(
    val status: Int = 0,
    val product: OffProductDto? = null
)

@JsonClass(generateAdapter = true)
data class OffProductDto(
    val code: String? = null,
    @Json(name = "product_name") val productName: String? = null,
    @Json(name = "product_name_pt") val productNamePt: String? = null,
    val brands: String? = null,
    @Json(name = "ingredients_text") val ingredientsText: String? = null,
    @Json(name = "ingredients_text_pt") val ingredientsTextPt: String? = null,
    @Json(name = "allergens_tags") val allergensTags: List<String>? = null,
    @Json(name = "nutriscore_grade") val nutriScoreGrade: String? = null,
    @Json(name = "image_front_small_url") val imageFrontSmallUrl: String? = null,
    val nutriments: OffNutrimentsDto? = null
)

@JsonClass(generateAdapter = true)
data class OffNutrimentsDto(
    @Json(name = "energy-kcal_100g") val energyKcal100g: Double? = null,
    @Json(name = "sodium_100g") val sodiumGrams100g: Double? = null,
    @Json(name = "saturated-fat_100g") val saturatedFat100g: Double? = null,
    @Json(name = "sugars_100g") val sugars100g: Double? = null
)

interface OpenFoodFactsApi {
    @GET("api/v2/search")
    suspend fun searchFoods(
        @Header("User-Agent") userAgent: String = "EscanearAlimento/1.0 (Android)",
        @Query("categories_tags_en") category: String? = null,
        @Query("search_terms") searchTerms: String? = null,
        @Query("page_size") pageSize: Int = 6,
        @Query("fields") fields: String = "code,product_name,product_name_pt,brands,ingredients_text,ingredients_text_pt,allergens_tags,nutriscore_grade,image_front_small_url,nutriments"
    ): Response<OffSearchResponse>

    @GET("api/v2/product/{barcode}.json")
    suspend fun getByBarcode(
        @Header("User-Agent") userAgent: String = "EscanearAlimento/1.0 (Android)",
        @Path("barcode") barcode: String
    ): Response<OffSingleProductResponse>
}

// --- USDA FoodData Central API ---
@JsonClass(generateAdapter = true)
data class UsdaSearchResponse(
    val totalHits: Int = 0,
    val foods: List<UsdaFoodDto> = emptyList()
)

@JsonClass(generateAdapter = true)
data class UsdaFoodDto(
    val fdcId: Long = 0,
    val description: String = "",
    val brandOwner: String? = null,
    val ingredients: String? = null,
    val foodNutrients: List<UsdaNutrientDto> = emptyList()
)

@JsonClass(generateAdapter = true)
data class UsdaNutrientDto(
    val nutrientName: String = "",
    val value: Double? = null,
    val unitName: String? = null
)

interface UsdaFoodDataApi {
    @GET("fdc/v1/foods/search")
    suspend fun searchFoods(
        @Query("query") query: String,
        @Query("api_key") apiKey: String,
        @Query("pageSize") pageSize: Int = 6
    ): Response<UsdaSearchResponse>
}
