package com.example.ui.viewmodel

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.core.ClassicalMusicPlayer
import com.example.data.model.AiCrossAnalysis
import com.example.data.model.ChatMessage
import com.example.data.model.CommentCategory
import com.example.data.model.DecisionType
import com.example.data.model.ExternalFoodRecord
import com.example.data.model.FeedPostBundle
import com.example.data.model.FoodComment
import com.example.data.model.FoodItem
import com.example.data.model.LiveCameraRecognition
import com.example.data.model.PersonalListEntry
import com.example.data.model.SimilarPhoto
import com.example.data.model.UserPreferenceQuestion
import com.example.data.model.UserSession
import com.example.data.repository.FoodRepository
import com.example.data.repository.ScanPipelineOutcome
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

data class ScanUiState(
    val feedPosts: List<FeedPostBundle>,
    val activePostIndex: Int = 0,
    val selectedCategory: CommentCategory = CommentCategory.CRITICAL,
    val decisorCommentIds: Set<String> = emptySet(),
    val likedCommentIds: Set<String> = emptySet(),
    val likedPostIds: Set<String> = emptySet(),
    val showCommentsModal: Boolean = false,
    val isCommentsExpanded: Boolean = false,
    val elapsedSeconds: Int = 0,
    val rewardEarnedThisFood: Boolean = false,
    val showRewardBanner: Boolean = false,
    val session: UserSession = UserSession(),
    val personalLists: List<PersonalListEntry> = emptyList(),
    val questions: List<UserPreferenceQuestion> = emptyList(),
    val activeQuestionIndex: Int = 0,
    val activeQuestionAnswer: String? = null,
    val aiCrossNotification: AiCrossAnalysis? = null,
    val isScanningPhoto: Boolean = false,
    val showShutterFlash: Boolean = false,
    val isSubmittingComment: Boolean = false,
    val isMusicPlaying: Boolean = false,
    val statusMessage: String? = null,
    val authBusy: Boolean = false,
    val authError: String? = null,
    val externalDbResults: List<ExternalFoodRecord> = emptyList(),
    val isSearchingExternalDb: Boolean = false,
    val externalSearchError: String? = null,
    val lastResnetLabels: List<String> = emptyList(),
    val chatMessages: List<ChatMessage> = emptyList(),
    val isChatThinking: Boolean = false,
    val chatError: String? = null,
    val liveRecognition: LiveCameraRecognition = LiveCameraRecognition(
        foodName = "Posicione o alimento",
        confidencePercent = 0,
        ingredientChips = emptyList()
    ),
    val isLiveScanning: Boolean = false
) {
    val activeBundle: FeedPostBundle
        get() = feedPosts.getOrElse(activePostIndex.coerceIn(0, maxOf(0, feedPosts.lastIndex))) {
            feedPosts.first()
        }

    val currentFood: FoodItem
        get() {
            val base = activeBundle.food
            val liked = likedPostIds.contains(base.id)
            return base.copy(
                isLikedByUser = liked,
                likesCount = base.likesCount + if (liked && !base.isLikedByUser) 1 else 0
            )
        }

    val similarPhotos: List<SimilarPhoto>
        get() = activeBundle.similarPhotos

    val allComments: List<FoodComment>
        get() = activeBundle.comments.map { comment ->
            val userMarkedDecisor = decisorCommentIds.contains(comment.id)
            val userLiked = likedCommentIds.contains(comment.id)
            comment.copy(
                isMarkedDecisor = userMarkedDecisor || comment.isMarkedDecisor,
                decisorCount = comment.decisorCount + if (userMarkedDecisor && !comment.isMarkedDecisor) 1 else 0,
                isLikedByUser = userLiked,
                likesCount = comment.likesCount + if (userLiked && !comment.isLikedByUser) 1 else 0
            )
        }

    val visibleComments: List<FoodComment>
        get() {
            val filtered = allComments
                .filter { it.category == selectedCategory }
                .sortedWith(
                    compareByDescending<FoodComment> { it.isMarkedDecisor }
                        .thenByDescending { it.decisorCount }
                )
            return if (isCommentsExpanded) filtered else filtered.take(3)
        }

    fun modalCommentsFor(category: CommentCategory): List<FoodComment> {
        return allComments
            .filter { it.category == category }
            .sortedWith(
                compareByDescending<FoodComment> { it.isMarkedDecisor }
                    .thenByDescending { it.decisorCount }
            )
    }

    val selectedDecision: DecisionType?
        get() = personalLists.firstOrNull { it.foodId == currentFood.id }?.decision

    val currentQuestion: UserPreferenceQuestion?
        get() = questions.getOrNull(activeQuestionIndex % maxOf(1, questions.size))
}

class ScanViewModel(application: Application) : AndroidViewModel(application) {
    private val repository = FoodRepository(application.applicationContext)
    private val musicPlayer = ClassicalMusicPlayer()

    private val initialFeed = repository.defaultFeedBundles()

    private val _uiState = MutableStateFlow(
        ScanUiState(
            feedPosts = initialFeed,
            questions = repository.preferenceQuestions(),
            chatMessages = listOf(
                ChatMessage(
                    id = "welcome_ai",
                    isFromUser = false,
                    text = "Olá! Posso analisar fotos de alimentos, cruzar sintomas com ingredientes e explicar comentários da comunidade com base científica.",
                    timestampLabel = formatTimeHHmm(),
                    possibleCauses = listOf(
                        "Envie uma foto pelo botão + ou faça uma pergunta sobre o prato atual.",
                        "Toque no ícone de IA ao lado de qualquer comentário ou na foto do post para análise imediata."
                    ),
                    accuracyPercent = 94,
                    recommendations = listOf(
                        "Consulte sempre os ingredientes e alergênicos antes de consumir.",
                        "Se os sintomas persistirem ou piorarem, consulte um médico ou nutricionista."
                    )
                )
            )
        )
    )
    val uiState: StateFlow<ScanUiState> = _uiState.asStateFlow()

    init {
        observePersistence()
        startReadingTimer()
        repository.startRealtime()
        observeRealtimeComments()
        syncFeedFromSupabase()
    }

    private fun observePersistence() {
        viewModelScope.launch {
            repository.sessionFlow.collect { session ->
                _uiState.update { it.copy(session = session) }
            }
        }
        viewModelScope.launch {
            repository.decisorIdsFlow.collect { ids ->
                _uiState.update { it.copy(decisorCommentIds = ids) }
            }
        }
        viewModelScope.launch {
            repository.likedCommentIdsFlow.collect { ids ->
                _uiState.update { it.copy(likedCommentIds = ids) }
            }
        }
        viewModelScope.launch {
            repository.likedPostIdsFlow.collect { ids ->
                _uiState.update { it.copy(likedPostIds = ids) }
            }
        }
        viewModelScope.launch {
            repository.personalListsFlow.collect { lists ->
                _uiState.update { it.copy(personalLists = lists) }
            }
        }
        viewModelScope.launch {
            val key = _uiState.value.currentQuestion?.key ?: "gluten_allergy"
            repository.preferenceAnswerFlow(key).collect { answer ->
                _uiState.update { it.copy(activeQuestionAnswer = answer) }
            }
        }
    }

    private fun startReadingTimer() {
        viewModelScope.launch {
            while (isActive) {
                delay(1000L)
                val current = _uiState.value
                val nextSeconds = current.elapsedSeconds + 1
                if (nextSeconds >= 30 && !current.rewardEarnedThisFood) {
                    repository.claimReadingReward(15)
                    _uiState.update {
                        it.copy(
                            elapsedSeconds = nextSeconds,
                            rewardEarnedThisFood = true,
                            showRewardBanner = true
                        )
                    }
                } else {
                    _uiState.update { it.copy(elapsedSeconds = nextSeconds) }
                }
            }
        }
    }

    private fun observeRealtimeComments() {
        viewModelScope.launch {
            repository.realtimeEventsFlow.collect {
                loadRemoteCommentsForActivePost()
            }
        }
    }

    private fun syncFeedFromSupabase() {
        viewModelScope.launch {
            val remoteFeed = repository.fetchRemoteFeedPosts()
            if (remoteFeed.isNotEmpty()) {
                _uiState.update { state ->
                    val existingIds = state.feedPosts.map { it.food.id }.toSet()
                    val newOnes = remoteFeed.filterNot { existingIds.contains(it.food.id) }
                    state.copy(feedPosts = newOnes + state.feedPosts)
                }
            }
            loadRemoteCommentsForActivePost()
        }
    }

    private fun loadRemoteCommentsForActivePost() {
        viewModelScope.launch {
            val foodId = _uiState.value.currentFood.id
            val remote = repository.fetchRemoteComments(foodId)
            if (remote.isNotEmpty()) {
                _uiState.update { state ->
                    val updatedPosts = state.feedPosts.map { bundle ->
                        if (bundle.food.id != foodId) bundle
                        else {
                            val existingIds = bundle.comments.map { it.id }.toSet()
                            val merged = remote.filterNot { existingIds.contains(it.id) } + bundle.comments
                            bundle.copy(
                                food = bundle.food.copy(
                                    totalCommentsCount = maxOf(bundle.food.totalCommentsCount, merged.size)
                                ),
                                comments = merged
                            )
                        }
                    }
                    state.copy(feedPosts = updatedPosts)
                }
            }
        }
    }

    fun onFeedPageChanged(index: Int) {
        if (index == _uiState.value.activePostIndex) return
        _uiState.update {
            it.copy(
                activePostIndex = index.coerceIn(0, maxOf(0, it.feedPosts.lastIndex)),
                elapsedSeconds = 0,
                rewardEarnedThisFood = false,
                showRewardBanner = false,
                isCommentsExpanded = false
            )
        }
        loadRemoteCommentsForActivePost()
    }

    fun openCommentsModal() {
        _uiState.update { it.copy(showCommentsModal = true) }
    }

    fun closeCommentsModal() {
        _uiState.update { it.copy(showCommentsModal = false) }
    }

    fun selectCategory(category: CommentCategory) {
        _uiState.update { it.copy(selectedCategory = category, isCommentsExpanded = false) }
    }

    fun toggleExpandComments() {
        _uiState.update { it.copy(isCommentsExpanded = !it.isCommentsExpanded) }
    }

    fun toggleDecisor(comment: FoodComment) {
        viewModelScope.launch {
            val (added, updatedCount) = repository.toggleDecisor(comment)
            _uiState.update { state ->
                val updatedPosts = state.feedPosts.map { bundle ->
                    bundle.copy(
                        comments = bundle.comments.map { c ->
                            if (c.id == comment.id) c.copy(decisorCount = updatedCount, isMarkedDecisor = added)
                            else c
                        }
                    )
                }
                state.copy(
                    feedPosts = updatedPosts,
                    statusMessage = if (added) "Marcado como decisivo! Ranking atualizado." else null
                )
            }
        }
    }

    fun toggleCommentLike(comment: FoodComment) {
        viewModelScope.launch {
            val (liked, updatedCount) = repository.toggleCommentLike(comment)
            _uiState.update { state ->
                val updatedPosts = state.feedPosts.map { bundle ->
                    bundle.copy(
                        comments = bundle.comments.map { c ->
                            if (c.id == comment.id) c.copy(likesCount = updatedCount, isLikedByUser = liked)
                            else c
                        }
                    )
                }
                state.copy(feedPosts = updatedPosts)
            }
        }
    }

    fun toggleCurrentPostLike() {
        viewModelScope.launch {
            val food = _uiState.value.currentFood
            val (liked, updatedCount) = repository.togglePostLike(food)
            _uiState.update { state ->
                val updatedPosts = state.feedPosts.map { bundle ->
                    if (bundle.food.id == food.id) {
                        bundle.copy(food = bundle.food.copy(likesCount = updatedCount, isLikedByUser = liked))
                    } else bundle
                }
                state.copy(feedPosts = updatedPosts)
            }
        }
    }

    fun submitComment(text: String, markAlreadyAte: Boolean = false) {
        if (text.isBlank()) return
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmittingComment = true, statusMessage = null) }
            val food = _uiState.value.currentFood
            val category = _uiState.value.selectedCategory
            val (newComment, aiResult) = repository.postCommentAndAnalyze(food, text, category)

            _uiState.update { state ->
                val updatedPosts = state.feedPosts.map { bundle ->
                    if (bundle.food.id != food.id) bundle
                    else bundle.copy(
                        food = bundle.food.copy(totalCommentsCount = bundle.food.totalCommentsCount + 1),
                        comments = listOf(newComment) + bundle.comments
                    )
                }
                state.copy(
                    feedPosts = updatedPosts,
                    isSubmittingComment = false,
                    aiCrossNotification = aiResult.getOrNull(),
                    statusMessage = when {
                        aiResult.isSuccess -> null
                        markAlreadyAte -> "Experiência 'Já Comi' salva! ${aiResult.exceptionOrNull()?.message.orEmpty()}"
                        else -> "Comentário salvo! ${aiResult.exceptionOrNull()?.message.orEmpty()}"
                    }
                )
            }
        }
    }

    fun submitReply(parentComment: FoodComment, replyText: String) {
        if (replyText.isBlank()) return
        viewModelScope.launch {
            val reply = repository.replyToComment(_uiState.value.currentFood.id, parentComment.id, replyText)
            _uiState.update { state ->
                val updatedPosts = state.feedPosts.map { bundle ->
                    bundle.copy(
                        comments = bundle.comments.map { c ->
                            if (c.id == parentComment.id) c.copy(replies = c.replies + reply) else c
                        }
                    )
                }
                state.copy(feedPosts = updatedPosts, statusMessage = "Resposta enviada!")
            }
        }
    }

    fun decideFood(decision: DecisionType) {
        viewModelScope.launch {
            val food = _uiState.value.currentFood
            repository.recordDecision(food, decision)
            _uiState.update {
                it.copy(
                    statusMessage = if (decision == DecisionType.GOOD) {
                        "Adicionado à sua Lista Verde pessoal!"
                    } else {
                        "Adicionado à sua Lista Vermelha pessoal!"
                    }
                )
            }
        }
    }

    fun selectSimilarPhoto(photo: SimilarPhoto) {
        _uiState.update { state ->
            val currentIdx = state.activePostIndex
            val currentBundle = state.activeBundle
            val updatedGallery = currentBundle.similarPhotos.map { it.copy(isSelected = it.id == photo.id) }
            val updatedBundle = currentBundle.copy(
                food = currentBundle.food.copy(
                    localUri = photo.localUri ?: currentBundle.food.localUri,
                    imageUrl = photo.imageUrl ?: currentBundle.food.imageUrl,
                    localDrawableRes = photo.localDrawableRes ?: currentBundle.food.localDrawableRes
                ),
                similarPhotos = updatedGallery
            )
            val updatedList = state.feedPosts.toMutableList().apply { set(currentIdx, updatedBundle) }
            state.copy(feedPosts = updatedList)
        }
    }

    fun processScannedPhoto(uri: Uri) {
        viewModelScope.launch {
            _uiState.update { it.copy(showShutterFlash = true, isScanningPhoto = true, statusMessage = null) }
            delay(260L)
            _uiState.update { it.copy(showShutterFlash = false) }

            when (val outcome = repository.scanFoodPhoto(uri)) {
                is ScanPipelineOutcome.Success -> {
                    val capturedPhoto = SimilarPhoto(
                        id = "captured_${System.currentTimeMillis()}",
                        label = outcome.detectedFood.name.take(18),
                        imageUrl = outcome.uploadedImageUrl,
                        localUri = uri.toString(),
                        isSelected = true
                    )
                    val newBundle = FeedPostBundle(
                        food = outcome.detectedFood,
                        similarPhotos = listOf(capturedPhoto) + _uiState.value.similarPhotos.map { it.copy(isSelected = false) },
                        comments = buildContextualComments(outcome.detectedFood)
                    )
                    _uiState.update { state ->
                        state.copy(
                            feedPosts = listOf(newBundle) + state.feedPosts,
                            activePostIndex = 0,
                            isScanningPhoto = false,
                            elapsedSeconds = 0,
                            rewardEarnedThisFood = false,
                            lastResnetLabels = outcome.resnetLabels,
                            externalDbResults = outcome.matchedExternalRecords,
                            statusMessage = "Alimento identificado por Cloudflare AI: ${outcome.detectedFood.name}"
                        )
                    }
                }
                is ScanPipelineOutcome.ConfigMissing -> {
                    val capturedPhoto = SimilarPhoto(
                        id = "captured_${System.currentTimeMillis()}",
                        label = "Foto capturada",
                        localUri = outcome.localPreviewUri,
                        isSelected = true
                    )
                    _uiState.update { state ->
                        val bundle = state.activeBundle
                        val updatedBundle = bundle.copy(
                            food = bundle.food.copy(localUri = outcome.localPreviewUri, localDrawableRes = null),
                            similarPhotos = listOf(capturedPhoto) + bundle.similarPhotos.map { it.copy(isSelected = false) }
                        )
                        val updatedPosts = state.feedPosts.toMutableList().apply { set(state.activePostIndex, updatedBundle) }
                        state.copy(
                            feedPosts = updatedPosts,
                            isScanningPhoto = false,
                            statusMessage = outcome.missingMessage
                        )
                    }
                }
                is ScanPipelineOutcome.Failure -> {
                    _uiState.update {
                        it.copy(isScanningPhoto = false, statusMessage = outcome.message)
                    }
                }
            }
        }
    }

    fun answerPreferenceQuestion(answer: String) {
        val question = _uiState.value.currentQuestion ?: return
        viewModelScope.launch {
            repository.savePreferenceAnswer(question.key, answer)
            _uiState.update { state ->
                state.copy(
                    activeQuestionAnswer = answer,
                    activeQuestionIndex = (state.activeQuestionIndex + 1) % maxOf(1, state.questions.size),
                    statusMessage = "Preferência salva: $answer"
                )
            }
        }
    }

    fun toggleClassicalMusic() {
        val next = !_uiState.value.isMusicPlaying
        if (next) musicPlayer.start() else musicPlayer.stop()
        _uiState.update {
            it.copy(
                isMusicPlaying = next,
                statusMessage = if (next) "Música clássica ambiente ativada" else "Música ambiente pausada"
            )
        }
    }

    fun searchFoodDatabases(query: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isSearchingExternalDb = true, externalSearchError = null) }
            repository.searchUnifiedFoodDatabases(query).fold(
                onSuccess = { results ->
                    _uiState.update {
                        it.copy(
                            externalDbResults = results,
                            isSearchingExternalDb = false,
                            externalSearchError = if (results.isEmpty()) "Nenhum produto encontrado para \"$query\"." else null
                        )
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(
                            isSearchingExternalDb = false,
                            externalSearchError = err.message ?: "Erro ao consultar Open Food Facts / USDA."
                        )
                    }
                }
            )
        }
    }

    fun loadExternalRecordAsCurrentFood(record: ExternalFoodRecord) {
        val newFood = FoodItem(
            id = "ext_${record.source.lowercase().replace(" ", "_")}_${record.externalId}",
            name = record.name,
            description = "${record.brand} · Dados oficiais via ${record.source}" +
                (record.nutriScore?.let { " · Nutri-Score $it" } ?: ""),
            authorName = record.source,
            authorHandle = "@${record.source.lowercase().replace(" ", "")}",
            postedTimeAgo = "agora",
            imageUrl = record.imageUrl,
            localDrawableRes = if (record.imageUrl == null) com.example.R.drawable.img_food_bowl_1796474812106 else null,
            nutritionTags = record.nutritionTags.ifEmpty { listOf("Base ${record.source}") },
            ingredients = record.ingredients.ifEmpty { listOf("Consulte rótulo do fabricante") },
            caloriesKcal = record.caloriesPer100g,
            sodiumMg = record.sodiumMgPer100g,
            likesCount = 12,
            totalCommentsCount = 8,
            openFoodFactsCode = if (record.source == "Open Food Facts") record.externalId else null,
            usdaFdcId = if (record.source == "USDA FoodData") record.externalId else null
        )
        val bundle = FeedPostBundle(
            food = newFood,
            similarPhotos = repository.defaultSimilarPhotos(),
            comments = buildContextualComments(newFood)
        )
        _uiState.update { state ->
            state.copy(
                feedPosts = listOf(bundle) + state.feedPosts,
                activePostIndex = 0,
                elapsedSeconds = 0,
                rewardEarnedThisFood = false,
                statusMessage = "Carregado de ${record.source}: ${record.name}"
            )
        }
    }

    fun signIn(email: String, password: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true, authError = null) }
            repository.signIn(email, password).fold(
                onSuccess = { session ->
                    _uiState.update {
                        it.copy(
                            authBusy = false,
                            session = session,
                            statusMessage = "Bem-vindo, ${session.displayName}!"
                        )
                    }
                    onSuccess()
                },
                onFailure = { err ->
                    _uiState.update { it.copy(authBusy = false, authError = err.message) }
                }
            )
        }
    }

    fun signUp(email: String, password: String, displayName: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _uiState.update { it.copy(authBusy = true, authError = null) }
            repository.signUp(email, password, displayName).fold(
                onSuccess = { session ->
                    _uiState.update {
                        it.copy(
                            authBusy = false,
                            session = session,
                            statusMessage = "Conta criada com sucesso!"
                        )
                    }
                    onSuccess()
                },
                onFailure = { err ->
                    _uiState.update { it.copy(authBusy = false, authError = err.message) }
                }
            )
        }
    }

    fun signOut() {
        viewModelScope.launch {
            repository.signOut()
            _uiState.update { it.copy(statusMessage = "Sessão encerrada.") }
        }
    }

    fun dismissAiNotification() {
        _uiState.update { it.copy(aiCrossNotification = null) }
    }

    fun dismissRewardBanner() {
        _uiState.update { it.copy(showRewardBanner = false) }
    }

    fun clearStatusMessage() {
        _uiState.update { it.copy(statusMessage = null) }
    }

    fun sendChatMessage(text: String, attachedImageUri: Uri? = null) {
        val trimmed = text.trim()
        if (trimmed.isBlank() && attachedImageUri == null) return
        val promptText = trimmed.ifBlank { "Analise esta foto de alimento, seus ingredientes e possíveis alertas nutricionais." }
        val userMsg = ChatMessage(
            id = "usr_${UUID.randomUUID()}",
            isFromUser = true,
            text = promptText,
            imageUri = attachedImageUri?.toString(),
            timestampLabel = formatTimeHHmm()
        )
        _uiState.update {
            it.copy(
                chatMessages = it.chatMessages + userMsg,
                isChatThinking = true,
                chatError = null
            )
        }
        viewModelScope.launch {
            val food = _uiState.value.currentFood
            repository.chatWithAi(
                userMessage = promptText,
                food = food,
                attachedImageUri = attachedImageUri,
                usePostPhoto = false
            ).fold(
                onSuccess = { aiMsg ->
                    _uiState.update {
                        it.copy(
                            chatMessages = it.chatMessages + aiMsg,
                            isChatThinking = false
                        )
                    }
                },
                onFailure = { err ->
                    val fallbackMsg = ChatMessage(
                        id = "ai_err_${UUID.randomUUID()}",
                        isFromUser = false,
                        text = err.message ?: "Não foi possível completar a análise na Cloudflare AI.",
                        timestampLabel = formatTimeHHmm(),
                        recommendations = listOf("Verifique CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN no painel Secrets.")
                    )
                    _uiState.update {
                        it.copy(
                            chatMessages = it.chatMessages + fallbackMsg,
                            isChatThinking = false,
                            chatError = err.message
                        )
                    }
                }
            )
        }
    }

    fun openChatForComment(comment: FoodComment) {
        val food = _uiState.value.currentFood
        val question = "Analise este comentário de ${comment.authorName} sobre ${food.name}: \"${comment.text}\""
        val userMsg = ChatMessage(
            id = "usr_${UUID.randomUUID()}",
            isFromUser = true,
            text = question,
            timestampLabel = formatTimeHHmm()
        )
        _uiState.update {
            it.copy(
                chatMessages = it.chatMessages + userMsg,
                isChatThinking = true,
                chatError = null
            )
        }
        viewModelScope.launch {
            repository.chatWithAi(
                userMessage = question,
                food = food,
                attachedImageUri = null,
                usePostPhoto = false
            ).fold(
                onSuccess = { aiMsg ->
                    _uiState.update {
                        it.copy(chatMessages = it.chatMessages + aiMsg, isChatThinking = false)
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(
                            chatMessages = it.chatMessages + ChatMessage(
                                id = "ai_err_${UUID.randomUUID()}",
                                isFromUser = false,
                                text = err.message ?: "Erro ao analisar comentário.",
                                timestampLabel = formatTimeHHmm()
                            ),
                            isChatThinking = false
                        )
                    }
                }
            )
        }
    }

    fun openChatForPostImage() {
        val food = _uiState.value.currentFood
        val prompt = "Analise a imagem principal de ${food.name} (${food.nutritionTags.joinToString(", ")}): identifique ingredientes críticos, possíveis reações e recomendações."
        val previewUri = food.localUri ?: food.imageUrl
        val userMsg = ChatMessage(
            id = "usr_${UUID.randomUUID()}",
            isFromUser = true,
            text = prompt,
            imageUri = previewUri,
            timestampLabel = formatTimeHHmm()
        )
        _uiState.update {
            it.copy(
                chatMessages = it.chatMessages + userMsg,
                isChatThinking = true,
                chatError = null
            )
        }
        viewModelScope.launch {
            repository.chatWithAi(
                userMessage = prompt,
                food = food,
                attachedImageUri = null,
                usePostPhoto = true
            ).fold(
                onSuccess = { aiMsg ->
                    _uiState.update {
                        it.copy(chatMessages = it.chatMessages + aiMsg, isChatThinking = false)
                    }
                },
                onFailure = { err ->
                    _uiState.update {
                        it.copy(
                            chatMessages = it.chatMessages + ChatMessage(
                                id = "ai_err_${UUID.randomUUID()}",
                                isFromUser = false,
                                text = err.message ?: "Erro ao analisar imagem do post.",
                                timestampLabel = formatTimeHHmm()
                            ),
                            isChatThinking = false
                        )
                    }
                }
            )
        }
    }

    fun analyzeCameraFrameBytes(jpegBytes: ByteArray) {
        if (_uiState.value.isLiveScanning) return
        viewModelScope.launch {
            _uiState.update { it.copy(isLiveScanning = true) }
            repository.recognizeLiveCameraFrame(jpegBytes).fold(
                onSuccess = { rec ->
                    _uiState.update { it.copy(liveRecognition = rec, isLiveScanning = false) }
                },
                onFailure = {
                    _uiState.update { it.copy(isLiveScanning = false) }
                }
            )
        }
    }

    private fun formatTimeHHmm(): String {
        return SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
    }

    private fun buildContextualComments(food: FoodItem): List<FoodComment> {
        val tagsJoined = food.nutritionTags.joinToString(", ").ifBlank { "composição mista" }
        return listOf(
            FoodComment(
                id = "ctx_crit_${food.id}",
                foodId = food.id,
                category = CommentCategory.CRITICAL,
                authorName = "Nutri Juliana",
                authorHandle = "nutri.juliana",
                authorInitials = "NJ",
                avatarColorHex = 0xFF6D4C41,
                timeAgo = "3 min atrás",
                text = "Atenção aos marcadores ($tagsJoined) em ${food.name}. Avalie a frequência semanal.",
                likesCount = 10,
                decisorCount = 9,
                decisorAvatars = listOf("M" to 0xFF5C6BC0, "A" to 0xFFE53935),
                aiScientificNote = "Análise baseada nos ingredientes: ${food.ingredients.take(4).joinToString(", ")}.",
                aiAccuracyPercent = 88
            ),
            FoodComment(
                id = "ctx_alert_${food.id}",
                foodId = food.id,
                category = CommentCategory.ALERT,
                authorName = "Dr. Food",
                authorHandle = "dr.food",
                authorInitials = "DF",
                avatarColorHex = 0xFFF57C00,
                timeAgo = "8 min atrás",
                text = "Verifique possíveis sensibilidades individuais nos ingredientes listados antes do consumo.",
                likesCount = 5,
                decisorCount = 6,
                decisorAvatars = listOf("R" to 0xFFD81B60)
            ),
            FoodComment(
                id = "ctx_pos_${food.id}",
                foodId = food.id,
                category = CommentCategory.POSITIVE,
                authorName = "Coach Lucas",
                authorHandle = "coach.lucas",
                authorInitials = "CL",
                avatarColorHex = 0xFF2E7D32,
                timeAgo = "12 min atrás",
                text = "Quando combinado com fibras e boa hidratação, pode compor uma refeição equilibrada.",
                likesCount = 14,
                decisorCount = 8,
                decisorAvatars = listOf("B" to 0xFF2E7D32)
            )
        )
    }

    override fun onCleared() {
        super.onCleared()
        musicPlayer.stop()
        repository.stopRealtime()
    }
}
