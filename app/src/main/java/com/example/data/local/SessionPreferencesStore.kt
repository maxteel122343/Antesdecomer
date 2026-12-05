package com.example.data.local

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.core.stringSetPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.example.data.model.DecisionType
import com.example.data.model.PersonalListEntry
import com.example.data.model.UserSession
import com.squareup.moshi.JsonClass
import com.squareup.moshi.Moshi
import com.squareup.moshi.Types
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore: DataStore<Preferences> by preferencesDataStore(name = "escanear_alimento_prefs")

@JsonClass(generateAdapter = true)
data class StoredPersonalEntry(
    val id: String,
    val foodId: String,
    val foodName: String,
    val decision: String,
    val nutritionTags: List<String>,
    val imageUrl: String? = null,
    val localDrawableRes: Int? = null,
    val localUri: String? = null,
    val decidedAtLabel: String
)

class SessionPreferencesStore(private val context: Context) {

    private val moshi = Moshi.Builder().addLast(KotlinJsonAdapterFactory()).build()
    private val entryListType = Types.newParameterizedType(List::class.java, StoredPersonalEntry::class.java)
    private val entryListAdapter = moshi.adapter<List<StoredPersonalEntry>>(entryListType)

    private object Keys {
        val USER_ID = stringPreferencesKey("user_id")
        val USER_EMAIL = stringPreferencesKey("user_email")
        val DISPLAY_NAME = stringPreferencesKey("display_name")
        val ACCESS_TOKEN = stringPreferencesKey("access_token")
        val REFRESH_TOKEN = stringPreferencesKey("refresh_token")
        val USER_POINTS = intPreferencesKey("user_points")
        val USER_CREDITS = intPreferencesKey("user_credits")
        val DECISOR_IDS = stringSetPreferencesKey("decisor_comment_ids")
        val LIKED_COMMENT_IDS = stringSetPreferencesKey("liked_comment_ids")
        val LIKED_POST_IDS = stringSetPreferencesKey("liked_post_ids")
        val PERSONAL_LISTS_JSON = stringPreferencesKey("personal_lists_json")
        val PREFS_MAP_PREFIX = "pref_q_"
    }

    val sessionFlow: Flow<UserSession> = context.dataStore.data.map { prefs ->
        UserSession(
            userId = prefs[Keys.USER_ID] ?: "",
            email = prefs[Keys.USER_EMAIL] ?: "",
            displayName = prefs[Keys.DISPLAY_NAME] ?: "Você",
            accessToken = prefs[Keys.ACCESS_TOKEN] ?: "",
            refreshToken = prefs[Keys.REFRESH_TOKEN] ?: "",
            points = prefs[Keys.USER_POINTS] ?: 0,
            credits = prefs[Keys.USER_CREDITS] ?: 50
        )
    }

    val decisorIdsFlow: Flow<Set<String>> = context.dataStore.data.map { prefs ->
        prefs[Keys.DECISOR_IDS] ?: emptySet()
    }

    val likedCommentIdsFlow: Flow<Set<String>> = context.dataStore.data.map { prefs ->
        prefs[Keys.LIKED_COMMENT_IDS] ?: emptySet()
    }

    val likedPostIdsFlow: Flow<Set<String>> = context.dataStore.data.map { prefs ->
        prefs[Keys.LIKED_POST_IDS] ?: emptySet()
    }

    val personalListsFlow: Flow<List<PersonalListEntry>> = context.dataStore.data.map { prefs ->
        val json = prefs[Keys.PERSONAL_LISTS_JSON] ?: return@map emptyList()
        runCatching {
            entryListAdapter.fromJson(json)?.map {
                PersonalListEntry(
                    id = it.id,
                    foodId = it.foodId,
                    foodName = it.foodName,
                    decision = if (it.decision == DecisionType.GOOD.dbValue) DecisionType.GOOD else DecisionType.BAD,
                    nutritionTags = it.nutritionTags,
                    imageUrl = it.imageUrl,
                    localDrawableRes = it.localDrawableRes,
                    localUri = it.localUri,
                    decidedAtLabel = it.decidedAtLabel
                )
            } ?: emptyList()
        }.getOrDefault(emptyList())
    }

    fun preferenceAnswerFlow(questionKey: String): Flow<String?> =
        context.dataStore.data.map { prefs ->
            prefs[stringPreferencesKey(Keys.PREFS_MAP_PREFIX + questionKey)]
        }

    suspend fun saveSession(session: UserSession) {
        context.dataStore.edit { prefs ->
            prefs[Keys.USER_ID] = session.userId
            prefs[Keys.USER_EMAIL] = session.email
            prefs[Keys.DISPLAY_NAME] = session.displayName
            prefs[Keys.ACCESS_TOKEN] = session.accessToken
            prefs[Keys.REFRESH_TOKEN] = session.refreshToken
            prefs[Keys.USER_POINTS] = session.points
            prefs[Keys.USER_CREDITS] = session.credits
        }
    }

    suspend fun clearSession() {
        context.dataStore.edit { prefs ->
            prefs.remove(Keys.USER_ID)
            prefs.remove(Keys.USER_EMAIL)
            prefs.remove(Keys.ACCESS_TOKEN)
            prefs.remove(Keys.REFRESH_TOKEN)
            prefs[Keys.DISPLAY_NAME] = "Você"
            prefs[Keys.USER_CREDITS] = 50
        }
    }

    suspend fun updateCredits(newCredits: Int) {
        context.dataStore.edit { prefs ->
            prefs[Keys.USER_CREDITS] = maxOf(0, newCredits)
        }
    }

    suspend fun consumeCreditsLocally(cost: Int): Int? {
        var remaining: Int? = null
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.USER_CREDITS] ?: 50
            if (current >= cost) {
                val updated = current - cost
                prefs[Keys.USER_CREDITS] = updated
                remaining = updated
            }
        }
        return remaining
    }

    suspend fun addPoints(delta: Int) {
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.USER_POINTS] ?: 0
            prefs[Keys.USER_POINTS] = current + delta
        }
    }

    suspend fun toggleDecisorComment(commentId: String): Boolean {
        var added = false
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.DECISOR_IDS]?.toMutableSet() ?: mutableSetOf()
            added = if (current.contains(commentId)) {
                current.remove(commentId)
                false
            } else {
                current.add(commentId)
                true
            }
            prefs[Keys.DECISOR_IDS] = current
        }
        return added
    }

    suspend fun toggleLikedComment(commentId: String): Boolean {
        var added = false
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.LIKED_COMMENT_IDS]?.toMutableSet() ?: mutableSetOf()
            added = if (current.contains(commentId)) {
                current.remove(commentId)
                false
            } else {
                current.add(commentId)
                true
            }
            prefs[Keys.LIKED_COMMENT_IDS] = current
        }
        return added
    }

    suspend fun toggleLikedPost(postId: String): Boolean {
        var added = false
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.LIKED_POST_IDS]?.toMutableSet() ?: mutableSetOf()
            added = if (current.contains(postId)) {
                current.remove(postId)
                false
            } else {
                current.add(postId)
                true
            }
            prefs[Keys.LIKED_POST_IDS] = current
        }
        return added
    }

    suspend fun setLikedPosts(postIds: Set<String>) {
        context.dataStore.edit { prefs ->
            val merged = (prefs[Keys.LIKED_POST_IDS] ?: emptySet()) + postIds
            prefs[Keys.LIKED_POST_IDS] = merged
        }
    }

    suspend fun setLikedComments(commentIds: Set<String>) {
        context.dataStore.edit { prefs ->
            val merged = (prefs[Keys.LIKED_COMMENT_IDS] ?: emptySet()) + commentIds
            prefs[Keys.LIKED_COMMENT_IDS] = merged
        }
    }

    suspend fun savePreferenceAnswer(questionKey: String, answer: String) {
        context.dataStore.edit { prefs ->
            prefs[stringPreferencesKey(Keys.PREFS_MAP_PREFIX + questionKey)] = answer
        }
    }

    suspend fun upsertPersonalListEntry(entry: PersonalListEntry) {
        context.dataStore.edit { prefs ->
            val current = prefs[Keys.PERSONAL_LISTS_JSON]?.let {
                runCatching { entryListAdapter.fromJson(it) }.getOrNull()
            }?.toMutableList() ?: mutableListOf()

            current.removeAll { it.foodId == entry.foodId }
            current.add(
                0,
                StoredPersonalEntry(
                    id = entry.id,
                    foodId = entry.foodId,
                    foodName = entry.foodName,
                    decision = entry.decision.dbValue,
                    nutritionTags = entry.nutritionTags,
                    imageUrl = entry.imageUrl,
                    localDrawableRes = entry.localDrawableRes,
                    localUri = entry.localUri,
                    decidedAtLabel = entry.decidedAtLabel
                )
            )
            prefs[Keys.PERSONAL_LISTS_JSON] = entryListAdapter.toJson(current)
        }
    }
}
