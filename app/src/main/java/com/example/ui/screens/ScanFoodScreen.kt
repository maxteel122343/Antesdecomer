package com.example.ui.screens

import android.content.Intent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.PagerDefaults
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AddAPhoto
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.ChatBubble
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Help
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.MoreHoriz
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.SwipeVertical
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.AccessTime
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.R
import com.example.data.model.DecisionType
import com.example.data.model.FoodComment
import com.example.ui.components.CommentsModalSheet
import com.example.ui.components.FoodImageContent
import com.example.ui.components.NutritionTagsRow
import com.example.ui.components.OverlaidCommentColumn
import com.example.ui.components.SeverityTabsRow
import com.example.ui.theme.AlertAmber
import com.example.ui.theme.AlertAmberSoft
import com.example.ui.theme.ChipSurface
import com.example.ui.theme.CriticalRed
import com.example.ui.theme.CriticalRedDark
import com.example.ui.theme.CriticalRedSoft
import com.example.ui.theme.HairlineGray
import com.example.ui.theme.InkMuted
import com.example.ui.theme.InkPrimary
import com.example.ui.theme.InkSecondary
import com.example.ui.theme.PositiveGreen
import com.example.ui.theme.PositiveGreenDark
import com.example.ui.theme.PositiveGreenSoft
import com.example.ui.theme.RewardAmberIcon
import com.example.ui.theme.RewardAmberText
import com.example.ui.theme.SurfaceWhite
import com.example.ui.viewmodel.ScanViewModel
import kotlinx.coroutines.launch

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ScanFoodScreen(
    viewModel: ScanViewModel,
    onNavigateToCamera: () -> Unit,
    onNavigateToChatAi: () -> Unit,
    onNavigateToAuth: () -> Unit,
    onNavigateToLists: () -> Unit,
    onNavigateToFoodDb: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val snackbarHostState = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()

    var menuExpanded by remember { mutableStateOf(false) }
    var showCommentDialog by remember { mutableStateOf(false) }
    var commentDialogIsAlreadyAte by remember { mutableStateOf(false) }
    var commentDraft by remember { mutableStateOf("") }
    var replyTarget by remember { mutableStateOf<FoodComment?>(null) }
    var replyDraft by remember { mutableStateOf("") }
    var showAiDetailDialog by remember { mutableStateOf(false) }
    var showSimilarInfoDialog by remember { mutableStateOf(false) }
    var showQuestionDialog by remember { mutableStateOf(false) }

    val pagerState = rememberPagerState(
        initialPage = state.activePostIndex,
        pageCount = { state.feedPosts.size }
    )

    LaunchedEffect(pagerState) {
        snapshotFlow { pagerState.currentPage }.collect { page ->
            viewModel.onFeedPageChanged(page)
        }
    }

    LaunchedEffect(state.activePostIndex) {
        if (pagerState.currentPage != state.activePostIndex && state.activePostIndex < state.feedPosts.size) {
            pagerState.animateScrollToPage(state.activePostIndex)
        }
    }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
        onResult = { uri ->
            uri?.let { viewModel.processScannedPhoto(it) }
        }
    )

    LaunchedEffect(state.statusMessage) {
        val msg = state.statusMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.clearStatusMessage()
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        Scaffold(
            containerColor = SurfaceWhite,
            contentWindowInsets = WindowInsets(0, 0, 0, 0),
            snackbarHost = { SnackbarHost(snackbarHostState) },
            topBar = {
                CenterAlignedTopAppBar(
                    colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                        containerColor = SurfaceWhite,
                        titleContentColor = InkPrimary
                    ),
                    navigationIcon = {
                        IconButton(
                            onClick = onNavigateToCamera,
                            modifier = Modifier.testTag("back_button")
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = stringResource(R.string.cd_back),
                                tint = InkPrimary
                            )
                        }
                    },
                    title = {
                        Text(
                            text = stringResource(R.string.app_name),
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontWeight = FontWeight.Bold,
                                fontSize = 18.sp
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    },
                    actions = {
                        Surface(
                            onClick = { viewModel.openCreditsModal() },
                            shape = RoundedCornerShape(50),
                            color = PositiveGreenSoft,
                            border = BorderStroke(1.dp, PositiveGreen.copy(alpha = 0.5f)),
                            modifier = Modifier
                                .padding(end = 2.dp)
                                .testTag("credits_deposit_chip")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.AccountBalanceWallet,
                                    contentDescription = "Créditos de IA",
                                    tint = PositiveGreenDark,
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "${state.session.credits}",
                                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.ExtraBold),
                                    color = PositiveGreenDark
                                )
                                Spacer(modifier = Modifier.width(3.dp))
                                Icon(
                                    imageVector = Icons.Filled.Add,
                                    contentDescription = "Depositar créditos via PIX",
                                    tint = PositiveGreenDark,
                                    modifier = Modifier.size(14.dp)
                                )
                            }
                        }
                        IconButton(
                            onClick = onNavigateToCamera,
                            modifier = Modifier.testTag("camera_scan_button")
                        ) {
                            Icon(
                                imageVector = Icons.Filled.CameraAlt,
                                contentDescription = stringResource(R.string.cd_camera),
                                tint = InkPrimary
                            )
                        }
                        Box {
                            IconButton(
                                onClick = { menuExpanded = true },
                                modifier = Modifier.testTag("overflow_menu_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.MoreHoriz,
                                    contentDescription = stringResource(R.string.cd_menu),
                                    tint = InkPrimary
                                )
                            }
                            DropdownMenu(
                                expanded = menuExpanded,
                                onDismissRequest = { menuExpanded = false }
                            ) {
                                DropdownMenuItem(
                                    text = { Text("Depositar Créditos (PIX · Saldo: ${state.session.credits})") },
                                    leadingIcon = { Icon(Icons.Filled.AccountBalanceWallet, null, tint = PositiveGreen) },
                                    onClick = {
                                        menuExpanded = false
                                        viewModel.openCreditsModal()
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Tirar foto (Câmera)") },
                                    leadingIcon = { Icon(Icons.Filled.CameraAlt, null) },
                                    onClick = {
                                        menuExpanded = false
                                        onNavigateToCamera()
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Escolher da galeria") },
                                    leadingIcon = { Icon(Icons.Filled.PhotoLibrary, null) },
                                    onClick = {
                                        menuExpanded = false
                                        photoPickerLauncher.launch(
                                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                        )
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Chat com IA (Perguntas e Fotos)") },
                                    leadingIcon = { Icon(Icons.Filled.AutoAwesome, null, tint = PositiveGreen) },
                                    onClick = {
                                        menuExpanded = false
                                        onNavigateToChatAi()
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Consultar Open Food Facts / USDA") },
                                    leadingIcon = { Icon(Icons.Filled.Search, null) },
                                    onClick = {
                                        menuExpanded = false
                                        onNavigateToFoodDb()
                                    }
                                )
                                DropdownMenuItem(
                                    text = { Text("Minhas Listas (Verde / Vermelha)") },
                                    leadingIcon = { Icon(Icons.Filled.Bookmark, null) },
                                    onClick = {
                                        menuExpanded = false
                                        onNavigateToLists()
                                    }
                                )
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            if (state.isMusicPlaying) "Pausar música clássica"
                                            else "Música clássica leve"
                                        )
                                    },
                                    leadingIcon = { Icon(Icons.Filled.MusicNote, null) },
                                    onClick = {
                                        menuExpanded = false
                                        viewModel.toggleClassicalMusic()
                                    }
                                )
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            if (state.session.isAuthenticated) "Conta (${state.session.displayName})"
                                            else "Entrar / Criar Conta"
                                        )
                                    },
                                    leadingIcon = { Icon(Icons.Filled.Person, null) },
                                    onClick = {
                                        menuExpanded = false
                                        onNavigateToAuth()
                                    }
                                )
                            }
                        }
                    }
                )
            },
            bottomBar = {
                Surface(
                    color = SurfaceWhite,
                    shadowElevation = 10.dp,
                    border = BorderStroke(0.8.dp, HairlineGray),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .navigationBarsPadding()
                            .padding(horizontal = 10.dp, vertical = 8.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onNavigateToFoodDb() }
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                                .testTag("bottom_nav_databases")
                        ) {
                            Icon(Icons.Filled.Search, contentDescription = "Explorar Bases", tint = InkSecondary, modifier = Modifier.size(21.dp))
                            Text("Explorar", style = MaterialTheme.typography.labelSmall, color = InkSecondary)
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onNavigateToLists() }
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                                .testTag("bottom_nav_lists")
                        ) {
                            Icon(Icons.Filled.Bookmark, contentDescription = "Listas", tint = InkSecondary, modifier = Modifier.size(21.dp))
                            Text("Listas", style = MaterialTheme.typography.labelSmall, color = InkSecondary)
                        }

                        // Prominent Camera Pill in the exact bottom spot highlighted by the user
                        Surface(
                            onClick = onNavigateToCamera,
                            shape = RoundedCornerShape(50),
                            color = PositiveGreen,
                            shadowElevation = 4.dp,
                            modifier = Modifier.testTag("bottom_camera_cta")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 18.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.CameraAlt,
                                    contentDescription = "Abrir câmera ao vivo",
                                    tint = SurfaceWhite,
                                    modifier = Modifier.size(22.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = "Câmera",
                                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                    color = SurfaceWhite
                                )
                            }
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onNavigateToChatAi() }
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                                .testTag("bottom_nav_chat_ai")
                        ) {
                            Icon(Icons.Filled.ChatBubble, contentDescription = "Chat com IA", tint = PositiveGreen, modifier = Modifier.size(21.dp))
                            Text("Chat IA", style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold), color = PositiveGreenDark)
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onNavigateToAuth() }
                                .padding(horizontal = 10.dp, vertical = 4.dp)
                                .testTag("bottom_nav_profile")
                        ) {
                            Icon(Icons.Filled.Person, contentDescription = "Perfil", tint = InkSecondary, modifier = Modifier.size(21.dp))
                            Text("Perfil", style = MaterialTheme.typography.labelSmall, color = InkSecondary)
                        }
                    }
                }
            }
        ) { innerPadding ->
            // TikTok-style VerticalPager: fluid single-gesture post switching (no competing verticalScroll)
            VerticalPager(
                state = pagerState,
                beyondViewportPageCount = 1,
                flingBehavior = PagerDefaults.flingBehavior(
                    state = pagerState,
                    snapPositionalThreshold = 0.15f
                ),
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .testTag("tiktok_feed_pager")
            ) { pageIndex ->
                val bundle = state.feedPosts[pageIndex]
                val isActivePage = pageIndex == state.activePostIndex
                val pageFood = if (isActivePage) state.currentFood else bundle.food
                val pageSimilar = if (isActivePage) state.similarPhotos else bundle.similarPhotos
                val pageComments = if (isActivePage) state.visibleComments else bundle.comments.take(3)

                BoxWithConstraints(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    val pageHeight = maxHeight
                    val alignedCardHeight = (pageHeight * 0.36f).coerceIn(208.dp, 286.dp)
                    val similarThumbSize = if (pageHeight < 650.dp) 62.dp else 72.dp
                    val decisionBtnHeight = if (pageHeight < 650.dp) 48.dp else 52.dp

                    Column(
                        modifier = Modifier
                            .widthIn(max = 640.dp)
                            .fillMaxSize()
                            .padding(horizontal = 14.dp, vertical = 2.dp),
                        verticalArrangement = Arrangement.SpaceBetween
                    ) {
                        // In-app Cloudflare AI Scientific Cross-Analysis Notification Banner
                        AnimatedVisibility(visible = isActivePage && state.aiCrossNotification != null) {
                            state.aiCrossNotification?.let { analysis ->
                                Surface(
                                    shape = RoundedCornerShape(14.dp),
                                    color = PositiveGreenSoft,
                                    border = BorderStroke(1.dp, PositiveGreen),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(bottom = 8.dp)
                                        .testTag("ai_notification_banner")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(12.dp),
                                        verticalAlignment = Alignment.Top
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.AutoAwesome,
                                            contentDescription = null,
                                            tint = PositiveGreen,
                                            modifier = Modifier.size(20.dp)
                                        )
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Text(
                                                text = "Análise Científica IA · ${analysis.accuracyPercent}% de precisão",
                                                style = MaterialTheme.typography.labelLarge,
                                                color = PositiveGreenDark
                                            )
                                            Spacer(modifier = Modifier.height(2.dp))
                                            Text(
                                                text = analysis.scientificExplanation,
                                                style = MaterialTheme.typography.bodySmall,
                                                color = InkPrimary
                                            )
                                        }
                                        IconButton(
                                            onClick = { viewModel.dismissAiNotification() },
                                            modifier = Modifier.size(28.dp)
                                        ) {
                                            Icon(Icons.Filled.Close, contentDescription = "Fechar", modifier = Modifier.size(16.dp))
                                        }
                                    }
                                }
                            }
                        }

                        // 30+ Seconds Reading Reward Banner
                        AnimatedVisibility(visible = isActivePage && state.showRewardBanner) {
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = AlertAmberSoft,
                                border = BorderStroke(1.dp, AlertAmber),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 8.dp)
                                    .testTag("reward_30s_banner")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Filled.EmojiEvents, contentDescription = null, tint = RewardAmberIcon)
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = "Hábito Consciente! Você leu por 30s+ e ganhou +15 pts (Total: ${state.session.points} pts).",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = RewardAmberText,
                                        modifier = Modifier.weight(1f)
                                    )
                                    IconButton(
                                        onClick = { viewModel.dismissRewardBanner() },
                                        modifier = Modifier.size(28.dp)
                                    ) {
                                        Icon(Icons.Filled.Close, contentDescription = "Fechar", modifier = Modifier.size(16.dp))
                                    }
                                }
                            }
                        }

                        // TikTok Post Author + Like + Swipe Indicator Strip
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(50),
                                    color = ChipSurface
                                ) {
                                    Text(
                                        text = "${pageFood.authorHandle} · ${pageFood.postedTimeAgo}",
                                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                        color = InkPrimary,
                                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                                    )
                                }
                                Surface(
                                    onClick = { viewModel.toggleCurrentPostLike() },
                                    shape = RoundedCornerShape(50),
                                    color = if (pageFood.isLikedByUser) CriticalRedSoft else ChipSurface,
                                    modifier = Modifier.testTag("post_like_button")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(
                                            imageVector = if (pageFood.isLikedByUser) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                                            contentDescription = "Curtir post",
                                            tint = if (pageFood.isLikedByUser) CriticalRed else InkSecondary,
                                            modifier = Modifier.size(14.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = pageFood.likesCount.toString(),
                                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                            color = if (pageFood.isLikedByUser) CriticalRedDark else InkPrimary
                                        )
                                    }
                                }
                            }

                            Surface(
                                onClick = {
                                    val next = (pageIndex + 1) % state.feedPosts.size
                                    scope.launch { pagerState.animateScrollToPage(next) }
                                },
                                shape = RoundedCornerShape(50),
                                color = ChipSurface
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.SwipeVertical,
                                        contentDescription = "Próximo post",
                                        tint = InkSecondary,
                                        modifier = Modifier.size(13.dp)
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(
                                        text = "${pageIndex + 1}/${state.feedPosts.size}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = InkSecondary
                                    )
                                }
                            }
                        }

                        // 1. Three Horizontal Tabs: Críticos | Alertas | Positivos
                        SeverityTabsRow(
                            selectedCategory = state.selectedCategory,
                            onSelectCategory = viewModel::selectCategory
                        )

                        Spacer(modifier = Modifier.height(8.dp))

                        // 2. Nutritional Tags above the photo
                        NutritionTagsRow(tags = pageFood.nutritionTags)

                        Spacer(modifier = Modifier.height(6.dp))

                        // 3. Integrated Side-by-Side Row: Food Photo (left) + Aligned Comment Card (right)
                        // Exact same top Y and exact same height!
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(alignedCardHeight),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            // Left: Food Photo + "JÁ COMI" & "Deixe seu comentário..."
                            Box(
                                modifier = Modifier
                                    .weight(0.47f)
                                    .fillMaxHeight()
                                    .clip(RoundedCornerShape(16.dp))
                                    .clickable { showAiDetailDialog = true }
                            ) {
                                FoodImageContent(
                                    imageUrl = pageFood.imageUrl,
                                    localUri = pageFood.localUri,
                                    localDrawableRes = pageFood.localDrawableRes,
                                    contentDescription = stringResource(R.string.cd_food_photo),
                                    modifier = Modifier.fillMaxSize()
                                )

                                // Analyze Image icon pill on main photo (5 credits)
                                Surface(
                                    onClick = {
                                        viewModel.openChatForPostImage(onAuthorized = onNavigateToChatAi)
                                    },
                                    shape = RoundedCornerShape(50),
                                    color = Color.Black.copy(alpha = 0.65f),
                                    border = BorderStroke(1.dp, SurfaceWhite.copy(alpha = 0.45f)),
                                    modifier = Modifier
                                        .align(Alignment.TopStart)
                                        .padding(7.dp)
                                        .testTag("analyze_post_image_button")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.AutoAwesome,
                                            contentDescription = "Analisar imagem com IA",
                                            tint = SurfaceWhite,
                                            modifier = Modifier.size(13.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(
                                            text = "Analisar IA",
                                            style = MaterialTheme.typography.labelSmall.copy(
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 10.sp
                                            ),
                                            color = SurfaceWhite
                                        )
                                    }
                                }

                                if (state.isScanningPhoto && isActivePage) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxSize()
                                            .background(Color.Black.copy(alpha = 0.45f)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                            CircularProgressIndicator(color = SurfaceWhite, modifier = Modifier.size(28.dp))
                                            Spacer(modifier = Modifier.height(6.dp))
                                            Text(
                                                text = "Publicando...",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = SurfaceWhite
                                            )
                                        }
                                    }
                                }

                                // Bottom overlaid row inside photo: "JÁ COMI" + "Deixe seu comentário..."
                                Row(
                                    modifier = Modifier
                                        .align(Alignment.BottomStart)
                                        .fillMaxWidth()
                                        .background(Color.Black.copy(alpha = 0.30f))
                                        .padding(horizontal = 6.dp, vertical = 6.dp),
                                    horizontalArrangement = Arrangement.spacedBy(5.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Surface(
                                        onClick = {
                                            commentDialogIsAlreadyAte = true
                                            showCommentDialog = true
                                        },
                                        shape = RoundedCornerShape(10.dp),
                                        color = SurfaceWhite.copy(alpha = 0.94f),
                                        modifier = Modifier.testTag("already_ate_button")
                                    ) {
                                        Text(
                                            text = stringResource(R.string.already_ate),
                                            style = MaterialTheme.typography.labelSmall.copy(
                                                fontWeight = FontWeight.ExtraBold,
                                                fontSize = 9.5.sp
                                            ),
                                            color = InkPrimary,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 6.dp)
                                        )
                                    }

                                    Surface(
                                        onClick = {
                                            commentDialogIsAlreadyAte = false
                                            showCommentDialog = true
                                        },
                                        shape = RoundedCornerShape(10.dp),
                                        color = SurfaceWhite.copy(alpha = 0.94f),
                                        modifier = Modifier
                                            .weight(1f)
                                            .testTag("leave_comment_button")
                                    ) {
                                        Text(
                                            text = stringResource(R.string.leave_comment_hint),
                                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.5.sp),
                                            color = InkMuted,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 6.dp)
                                        )
                                    }
                                }
                            }

                            // Right: Integrated Comment Card aligned flush at top & bottom with the photo
                            OverlaidCommentColumn(
                                category = state.selectedCategory,
                                comments = pageComments,
                                isExpanded = false,
                                onToggleExpand = { viewModel.openCommentsModal() },
                                onToggleDecisor = viewModel::toggleDecisor,
                                onOpenReply = { target ->
                                    replyTarget = target
                                    replyDraft = ""
                                },
                                onShareComment = { comment ->
                                    val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                        type = "text/plain"
                                        putExtra(
                                            Intent.EXTRA_TEXT,
                                            "${pageFood.name} — ${comment.authorName}: \"${comment.text}\" (via Escanear Alimento)"
                                        )
                                    }
                                    context.startActivity(Intent.createChooser(shareIntent, "Compartilhar comentário"))
                                },
                                onAnalyzeComment = { comment ->
                                    viewModel.openChatForComment(comment, onAuthorized = onNavigateToChatAi)
                                },
                                onOpenAiAnalysis = {
                                    viewModel.openChatForPostImage(onAuthorized = onNavigateToChatAi)
                                },
                                modifier = Modifier
                                    .weight(0.53f)
                                    .fillMaxHeight()
                            )
                        }

                        // Similarity source pill when photo was matched by similarity
                        if (pageFood.similarityPercent != null && !pageFood.matchedSimilarFoodName.isNullOrBlank()) {
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = PositiveGreenSoft,
                                border = BorderStroke(0.8.dp, PositiveGreen.copy(alpha = 0.4f)),
                                modifier = Modifier.padding(top = 4.dp)
                            ) {
                                Text(
                                    text = "${pageFood.similarityPercent}% similar · Comentários reais de ${pageFood.matchedSimilarFoodName}",
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold, fontSize = 10.5.sp),
                                    color = PositiveGreenDark,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp)
                                )
                            }
                        }

                        // 4. Horizontal Gallery: "Fotos similares" (i)
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth().padding(top = 4.dp)
                        ) {
                            Text(
                                text = stringResource(R.string.similar_photos),
                                style = MaterialTheme.typography.titleMedium.copy(fontSize = 14.5.sp),
                                color = InkPrimary
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            IconButton(
                                onClick = { showSimilarInfoDialog = true },
                                modifier = Modifier.size(26.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Info,
                                    contentDescription = stringResource(R.string.cd_similar_info),
                                    tint = InkSecondary,
                                    modifier = Modifier.size(16.dp)
                                )
                            }
                            Spacer(modifier = Modifier.weight(1f))
                            Text(
                                text = pageFood.name,
                                style = MaterialTheme.typography.labelSmall,
                                color = InkMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.widthIn(max = 170.dp)
                            )
                        }

                        LazyRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            contentPadding = PaddingValues(end = 6.dp)
                        ) {
                            items(pageSimilar, key = { it.id }) { photo ->
                                Box(
                                    modifier = Modifier
                                        .size(similarThumbSize)
                                        .clip(RoundedCornerShape(12.dp))
                                        .border(
                                            width = if (photo.isSelected) 2.dp else 1.dp,
                                            color = if (photo.isSelected) CriticalRed else HairlineGray,
                                            shape = RoundedCornerShape(12.dp)
                                        )
                                        .clickable { viewModel.selectSimilarPhoto(photo) }
                                        .testTag("similar_photo_${photo.id}")
                                ) {
                                    FoodImageContent(
                                        imageUrl = photo.imageUrl,
                                        localUri = photo.localUri,
                                        localDrawableRes = photo.localDrawableRes,
                                        contentDescription = photo.label,
                                        modifier = Modifier.fillMaxSize()
                                    )
                                    if (photo.isSelected) {
                                        Box(
                                            modifier = Modifier
                                                .align(Alignment.BottomEnd)
                                                .padding(4.dp)
                                                .size(20.dp)
                                                .clip(CircleShape)
                                                .background(CriticalRed)
                                                .border(1.5.dp, SurfaceWhite, CircleShape),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            Icon(
                                                imageVector = Icons.Filled.Check,
                                                contentDescription = null,
                                                tint = SurfaceWhite,
                                                modifier = Modifier.size(12.dp)
                                            )
                                        }
                                    }
                                }
                            }

                            item {
                                Surface(
                                    onClick = onNavigateToCamera,
                                    shape = RoundedCornerShape(12.dp),
                                    color = ChipSurface,
                                    border = BorderStroke(1.dp, HairlineGray),
                                    modifier = Modifier
                                        .size(similarThumbSize)
                                        .testTag("add_similar_photo_tile")
                                ) {
                                    Column(
                                        modifier = Modifier.fillMaxSize(),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.AddAPhoto,
                                            contentDescription = stringResource(R.string.cd_camera),
                                            tint = InkSecondary,
                                            modifier = Modifier.size(20.dp)
                                        )
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = "Nova foto",
                                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.5.sp),
                                            color = InkSecondary
                                        )
                                    }
                                }
                            }
                        }

                        // 5. Timer "00:18 · 27 comentários" (tapping comments opens Comments Modal!)
                        val minutes = if (isActivePage) state.elapsedSeconds / 60 else 0
                        val seconds = if (isActivePage) state.elapsedSeconds % 60 else 0
                        val formattedTimer = String.format("%02d:%02d", minutes, seconds)

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.AccessTime,
                                contentDescription = null,
                                tint = InkSecondary,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(5.dp))
                            Text(
                                text = formattedTimer,
                                style = MaterialTheme.typography.labelLarge,
                                color = InkPrimary,
                                modifier = Modifier.testTag("reading_timer_text")
                            )
                            Text(
                                text = "  ·  ",
                                style = MaterialTheme.typography.bodyMedium,
                                color = InkMuted
                            )
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable { viewModel.openCommentsModal() }
                                    .padding(horizontal = 4.dp, vertical = 2.dp)
                                    .testTag("open_comments_modal_trigger")
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.ChatBubbleOutline,
                                    contentDescription = null,
                                    tint = InkSecondary,
                                    modifier = Modifier.size(15.dp)
                                )
                                Spacer(modifier = Modifier.width(5.dp))
                                Text(
                                    text = "Ver ${pageFood.totalCommentsCount} comentários",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = InkPrimary
                                )
                            }
                            Spacer(modifier = Modifier.weight(1f))
                            if (isActivePage && state.rewardEarnedThisFood) {
                                Surface(
                                    shape = RoundedCornerShape(50),
                                    color = PositiveGreenSoft
                                ) {
                                    Text(
                                        text = "+15 pts 30s+",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = PositiveGreenDark,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                    )
                                }
                            }
                        }

                        // 6. Big question: "Você consumiria este alimento? Decida agora!"
                        Text(
                            text = stringResource(R.string.decision_prompt),
                            style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.ExtraBold),
                            color = InkPrimary,
                            maxLines = 2
                        )

                        // 7. Big Decision Buttons: BOM PARA MIM (green) & RUIM PARA MIM (red)
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            val currentDecision = if (isActivePage) state.selectedDecision else null
                            val isGoodSelected = currentDecision == DecisionType.GOOD
                            val isBadSelected = currentDecision == DecisionType.BAD

                            Surface(
                                onClick = { viewModel.decideFood(DecisionType.GOOD) },
                                shape = RoundedCornerShape(14.dp),
                                color = if (isGoodSelected) PositiveGreen else PositiveGreenSoft,
                                border = BorderStroke(1.5.dp, PositiveGreen),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(decisionBtnHeight)
                                    .testTag("btn_good_for_me")
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxSize().padding(horizontal = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.VerifiedUser,
                                        contentDescription = null,
                                        tint = if (isGoodSelected) SurfaceWhite else PositiveGreen,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = stringResource(R.string.good_for_me),
                                        style = MaterialTheme.typography.labelLarge.copy(fontSize = 12.5.sp),
                                        color = if (isGoodSelected) SurfaceWhite else PositiveGreenDark,
                                        maxLines = 1
                                    )
                                }
                            }

                            Surface(
                                onClick = { viewModel.decideFood(DecisionType.BAD) },
                                shape = RoundedCornerShape(14.dp),
                                color = if (isBadSelected) CriticalRed else CriticalRedSoft,
                                border = BorderStroke(1.5.dp, CriticalRed),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(decisionBtnHeight)
                                    .testTag("btn_bad_for_me")
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxSize().padding(horizontal = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.Shield,
                                        contentDescription = null,
                                        tint = if (isBadSelected) SurfaceWhite else CriticalRed,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = stringResource(R.string.bad_for_me),
                                        style = MaterialTheme.typography.labelLarge.copy(fontSize = 12.5.sp),
                                        color = if (isBadSelected) SurfaceWhite else CriticalRedDark,
                                        maxLines = 1
                                    )
                                }
                            }
                        }

                        // 8. Footer quick allergy/preference question
                        state.currentQuestion?.let { question ->
                            Surface(
                                onClick = { showQuestionDialog = true },
                                shape = RoundedCornerShape(14.dp),
                                color = SurfaceWhite,
                                border = BorderStroke(1.dp, HairlineGray),
                                shadowElevation = 1.dp,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 4.dp)
                                    .testTag("footer_question_card")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(38.dp)
                                            .clip(CircleShape)
                                            .background(PositiveGreen),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.Help,
                                            contentDescription = null,
                                            tint = SurfaceWhite,
                                            modifier = Modifier.size(22.dp)
                                        )
                                    }
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = question.question,
                                            style = MaterialTheme.typography.titleMedium.copy(fontSize = 15.sp),
                                            color = InkPrimary
                                        )
                                        Text(
                                            text = state.activeQuestionAnswer?.let { "Sua resposta: $it · Toque para alterar" }
                                                ?: question.subtitle,
                                            style = MaterialTheme.typography.bodySmall,
                                            color = InkMuted
                                        )
                                    }
                                    Icon(
                                        imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                        contentDescription = null,
                                        tint = InkSecondary
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Camera Shutter Flash Animation Overlay ("foto tirada")
        AnimatedVisibility(
            visible = state.showShutterFlash,
            enter = fadeIn(),
            exit = fadeOut()
        ) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(SurfaceWhite.copy(alpha = 0.88f))
            )
        }
    }

    // --- Full Comments Modal matching image_fdc2a96a.png ---
    if (state.showCommentsModal) {
        CommentsModalSheet(
            food = state.currentFood,
            selectedCategory = state.selectedCategory,
            comments = state.modalCommentsFor(state.selectedCategory),
            onSelectCategory = viewModel::selectCategory,
            onToggleLike = viewModel::toggleCommentLike,
            onToggleDecisor = viewModel::toggleDecisor,
            onOpenReply = { target ->
                replyTarget = target
                replyDraft = ""
            },
            onReplyToReply = { parentComment, reply ->
                replyTarget = parentComment
                replyDraft = "@${reply.authorName} "
            },
            onShareComment = { comment ->
                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(
                        Intent.EXTRA_TEXT,
                        "${state.currentFood.name} — ${comment.authorName}: \"${comment.text}\" (via Escanear Alimento)"
                    )
                }
                context.startActivity(Intent.createChooser(shareIntent, "Compartilhar comentário"))
            },
            onAnalyzeComment = { comment ->
                viewModel.closeCommentsModal()
                viewModel.openChatForComment(comment, onAuthorized = onNavigateToChatAi)
            },
            onNavigateToFeed = { viewModel.closeCommentsModal() },
            onNavigateToLists = onNavigateToLists,
            onNavigateToProfile = onNavigateToAuth,
            onReportPost = {
                viewModel.closeCommentsModal()
                scope.launch {
                    snackbarHostState.showSnackbar("Denúncia registrada para moderação da comunidade.")
                }
            },
            onDismiss = { viewModel.closeCommentsModal() }
        )
    }

    // --- Dialog: Leave Comment / Já Comi (Credit-free!) ---
    if (showCommentDialog) {
        AlertDialog(
            onDismissRequest = { showCommentDialog = false },
            title = {
                Text(
                    if (commentDialogIsAlreadyAte) "Já comi este alimento"
                    else "Deixe seu comentário"
                )
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Seu relato sobre ${state.currentFood.name} será publicado gratuitamente na comunidade. Use o ícone de IA ao lado do comentário se quiser análise científica.",
                        style = MaterialTheme.typography.bodySmall,
                        color = InkMuted
                    )
                    OutlinedTextField(
                        value = commentDraft,
                        onValueChange = { commentDraft = it },
                        placeholder = { Text("Ex: Me deixou com azia / náusea, ou achei muito salgado") },
                        minLines = 3,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("comment_input_field")
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val textToSend = commentDraft.trim()
                        if (textToSend.isNotBlank()) {
                            viewModel.submitComment(textToSend, commentDialogIsAlreadyAte)
                            commentDraft = ""
                            showCommentDialog = false
                        }
                    },
                    enabled = commentDraft.isNotBlank() && !state.isSubmittingComment,
                    modifier = Modifier.testTag("submit_comment_button")
                ) {
                    Text("Publicar")
                }
            },
            dismissButton = {
                TextButton(onClick = { showCommentDialog = false }) {
                    Text("Cancelar")
                }
            }
        )
    }

    // --- Dialog: Reply to Comment ---
    replyTarget?.let { target ->
        AlertDialog(
            onDismissRequest = { replyTarget = null },
            title = { Text("Responder a ${target.authorName}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "\"${target.text}\"",
                        style = MaterialTheme.typography.bodySmall,
                        color = InkMuted
                    )
                    OutlinedTextField(
                        value = replyDraft,
                        onValueChange = { replyDraft = it },
                        placeholder = { Text("Escreva sua resposta...") },
                        minLines = 2,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        if (replyDraft.isNotBlank()) {
                            viewModel.submitReply(target, replyDraft)
                            replyTarget = null
                        }
                    },
                    enabled = replyDraft.isNotBlank()
                ) {
                    Text("Responder")
                }
            },
            dismissButton = {
                TextButton(onClick = { replyTarget = null }) {
                    Text("Cancelar")
                }
            }
        )
    }

    // --- Dialog: Full AI & Ingredients Analysis ---
    if (showAiDetailDialog) {
        AlertDialog(
            onDismissRequest = { showAiDetailDialog = false },
            title = { Text(state.currentFood.name) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(state.currentFood.description, style = MaterialTheme.typography.bodyMedium)
                    Text(
                        text = "Ingredientes detectados:",
                        style = MaterialTheme.typography.labelLarge
                    )
                    Text(
                        text = state.currentFood.ingredients.joinToString(", "),
                        style = MaterialTheme.typography.bodySmall,
                        color = InkSecondary
                    )
                    if (state.currentFood.caloriesKcal != null || state.currentFood.sodiumMg != null) {
                        Text(
                            text = "Energia: ${state.currentFood.caloriesKcal ?: "-"} kcal · Sódio: ${state.currentFood.sodiumMg ?: "-"} mg",
                            style = MaterialTheme.typography.labelMedium,
                            color = PositiveGreenDark
                        )
                    }
                    if (state.lastResnetLabels.isNotEmpty()) {
                        Text(
                            text = "ResNet-50: ${state.lastResnetLabels.joinToString(", ")}",
                            style = MaterialTheme.typography.labelSmall,
                            color = InkMuted
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showAiDetailDialog = false }) {
                    Text("Fechar")
                }
            }
        )
    }

    // --- Dialog: Similar Photos Info ---
    if (showSimilarInfoDialog) {
        AlertDialog(
            onDismissRequest = { showSimilarInfoDialog = false },
            title = { Text("Fotos similares") },
            text = {
                Text(
                    "Ao tirar uma foto, o app combina Cloudflare Workers AI (@cf/meta/llama-3.2-11b-vision-instruct e @cf/microsoft/resnet-50) com Open Food Facts e USDA FoodData Central para encontrar pratos equivalentes e comentários reais da comunidade."
                )
            },
            confirmButton = {
                TextButton(onClick = { showSimilarInfoDialog = false }) { Text("Entendi") }
            }
        )
    }

    // --- Dialog: Quick Allergy / Preference Answer ---
    if (showQuestionDialog) {
        state.currentQuestion?.let { q ->
            AlertDialog(
                onDismissRequest = { showQuestionDialog = false },
                title = { Text(q.question) },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(q.subtitle, style = MaterialTheme.typography.bodySmall, color = InkMuted)
                        q.options.forEach { opt ->
                            OutlinedButton(
                                onClick = {
                                    viewModel.answerPreferenceQuestion(opt)
                                    showQuestionDialog = false
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(opt)
                            }
                        }
                    }
                },
                confirmButton = {
                    TextButton(onClick = { showQuestionDialog = false }) {
                        Text("Fechar")
                    }
                }
            )
        }
    }
}
