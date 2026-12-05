package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.ChatBubble
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.DoneAll
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import coil.compose.AsyncImage
import com.example.data.model.ChatMessage
import com.example.ui.theme.BackgroundOffWhite
import com.example.ui.theme.ChatBubbleGreen
import com.example.ui.theme.ChipSurface
import com.example.ui.theme.HairlineGray
import com.example.ui.theme.InkMuted
import com.example.ui.theme.InkPrimary
import com.example.ui.theme.InkSecondary
import com.example.ui.theme.PositiveGreen
import com.example.ui.theme.PositiveGreenDark
import com.example.ui.theme.SurfaceWhite
import com.example.ui.viewmodel.ScanViewModel

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatAiScreen(
    viewModel: ScanViewModel,
    onBack: () -> Unit,
    onNavigateToFeed: () -> Unit,
    onNavigateToExplore: () -> Unit,
    onNavigateToMeals: () -> Unit,
    onNavigateToProfile: () -> Unit
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    var inputDraft by remember { mutableStateOf("") }
    var pendingImageUri by remember { mutableStateOf<Uri?>(null) }
    val listState = rememberLazyListState()

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
        onResult = { uri ->
            if (uri != null) {
                pendingImageUri = uri
            }
        }
    )

    LaunchedEffect(state.chatMessages.size, state.isChatThinking) {
        if (state.chatMessages.isNotEmpty()) {
            listState.animateScrollToItem(state.chatMessages.lastIndex)
        }
    }

    Scaffold(
        containerColor = BackgroundOffWhite,
        topBar = {
            Column(modifier = Modifier.background(SurfaceWhite)) {
                CenterAlignedTopAppBar(
                    colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                        containerColor = SurfaceWhite,
                        titleContentColor = InkPrimary
                    ),
                    navigationIcon = {
                        IconButton(
                            onClick = onBack,
                            modifier = Modifier.testTag("chat_ai_back_button")
                        ) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Voltar")
                        }
                    },
                    title = {
                        Text(
                            text = "Chat com IA",
                            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
                        )
                    },
                    actions = {
                        Surface(
                            onClick = { viewModel.openCreditsModal() },
                            shape = RoundedCornerShape(50),
                            color = com.example.ui.theme.PositiveGreenSoft,
                            border = BorderStroke(1.dp, PositiveGreen.copy(alpha = 0.45f)),
                            modifier = Modifier.padding(end = 10.dp)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.AccountBalanceWallet,
                                    contentDescription = "Créditos",
                                    tint = PositiveGreenDark,
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "${state.session.credits} cr +",
                                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                    color = PositiveGreenDark
                                )
                            }
                        }
                    }
                )
                HorizontalDivider(color = HairlineGray, thickness = 0.8.dp)
            }
        },
        bottomBar = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(BackgroundOffWhite)
                    .imePadding()
            ) {
                // Status indicator: "IA está pensando..."
                AnimatedVisibility(visible = state.isChatThinking) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 18.dp, vertical = 4.dp),
                        horizontalArrangement = Arrangement.End,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            imageVector = Icons.Filled.AutoAwesome,
                            contentDescription = null,
                            tint = ChatBubbleGreen,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "IA está pensando...",
                            style = MaterialTheme.typography.labelMedium,
                            color = InkSecondary
                        )
                    }
                }

                // Pending image preview chip if user picked a photo to attach
                pendingImageUri?.let { uri ->
                    Row(
                        modifier = Modifier
                            .padding(horizontal = 16.dp, vertical = 4.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(SurfaceWhite)
                            .border(1.dp, HairlineGray, RoundedCornerShape(12.dp))
                            .padding(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        AsyncImage(
                            model = uri,
                            contentDescription = "Foto selecionada",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(44.dp)
                                .clip(RoundedCornerShape(8.dp))
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = "Imagem pronta para enviar à IA",
                            style = MaterialTheme.typography.labelMedium,
                            color = InkPrimary,
                            modifier = Modifier.weight(1f)
                        )
                        IconButton(
                            onClick = { pendingImageUri = null },
                            modifier = Modifier.size(28.dp)
                        ) {
                            Icon(Icons.Filled.Close, contentDescription = "Remover foto", modifier = Modifier.size(16.dp))
                        }
                    }
                }

                // Floating rounded input pill (+ | Digite sua pergunta... | Send button)
                Surface(
                    shape = RoundedCornerShape(50),
                    color = SurfaceWhite,
                    border = BorderStroke(1.dp, HairlineGray),
                    shadowElevation = 4.dp,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        IconButton(
                            onClick = {
                                photoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                            },
                            modifier = Modifier
                                .size(42.dp)
                                .testTag("chat_attach_image_button")
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Add,
                                contentDescription = "Anexar foto do alimento",
                                tint = ChatBubbleGreen,
                                modifier = Modifier.size(26.dp)
                            )
                        }

                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .padding(horizontal = 6.dp),
                            contentAlignment = Alignment.CenterStart
                        ) {
                            if (inputDraft.isEmpty()) {
                                Text(
                                    text = "Digite sua pergunta...",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = InkMuted
                                )
                            }
                            BasicTextField(
                                value = inputDraft,
                                onValueChange = { inputDraft = it },
                                textStyle = MaterialTheme.typography.bodyMedium.copy(color = InkPrimary),
                                maxLines = 3,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("chat_question_input")
                            )
                        }

                        Surface(
                            onClick = {
                                val text = inputDraft.trim()
                                val img = pendingImageUri
                                if (text.isNotBlank() || img != null) {
                                    viewModel.sendChatMessage(text, img)
                                    inputDraft = ""
                                    pendingImageUri = null
                                }
                            },
                            shape = CircleShape,
                            color = ChatBubbleGreen,
                            modifier = Modifier
                                .size(42.dp)
                                .testTag("chat_send_button")
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Filled.Send,
                                    contentDescription = "Enviar pergunta",
                                    tint = SurfaceWhite,
                                    modifier = Modifier.size(19.dp)
                                )
                            }
                        }
                    }
                }

                // Bottom Navigation matching image_62cdbd39.png: Início | Explorar | Refeições | Chat com IA | Perfil
                NavigationBar(
                    containerColor = SurfaceWhite,
                    tonalElevation = 0.dp,
                    modifier = Modifier
                        .border(0.8.dp, HairlineGray)
                        .navigationBarsPadding()
                ) {
                    NavigationBarItem(
                        selected = false,
                        onClick = onNavigateToFeed,
                        icon = { Icon(Icons.Outlined.Home, contentDescription = "Início") },
                        label = { Text("Início", style = MaterialTheme.typography.labelSmall, maxLines = 1) }
                    )
                    NavigationBarItem(
                        selected = false,
                        onClick = onNavigateToExplore,
                        icon = { Icon(Icons.Outlined.Search, contentDescription = "Explorar") },
                        label = { Text("Explorar", style = MaterialTheme.typography.labelSmall, maxLines = 1) }
                    )
                    NavigationBarItem(
                        selected = false,
                        onClick = onNavigateToMeals,
                        icon = { Icon(Icons.Outlined.Restaurant, contentDescription = "Refeições") },
                        label = { Text("Refeições", style = MaterialTheme.typography.labelSmall, maxLines = 1) }
                    )
                    NavigationBarItem(
                        selected = true,
                        onClick = {},
                        icon = {
                            Icon(
                                imageVector = Icons.Filled.ChatBubble,
                                contentDescription = "Chat com IA",
                                tint = ChatBubbleGreen
                            )
                        },
                        label = {
                            Text(
                                text = "Chat com IA",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = ChatBubbleGreen,
                                maxLines = 1
                            )
                        },
                        colors = NavigationBarItemDefaults.colors(indicatorColor = Color.Transparent)
                    )
                    NavigationBarItem(
                        selected = false,
                        onClick = onNavigateToProfile,
                        icon = { Icon(Icons.Outlined.Person, contentDescription = "Perfil") },
                        label = { Text("Perfil", style = MaterialTheme.typography.labelSmall, maxLines = 1) }
                    )
                }
            }
        }
    ) { innerPadding ->
        LazyColumn(
            state = listState,
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = ChipSurface
                    ) {
                        Text(
                            text = "Hoje",
                            style = MaterialTheme.typography.labelMedium,
                            color = InkSecondary,
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp)
                        )
                    }
                }
            }

            items(state.chatMessages, key = { it.id }) { msg ->
                if (msg.isFromUser) {
                    UserChatBubble(message = msg)
                } else {
                    AiStructuredResponseCard(message = msg)
                }
            }
        }
    }
}

@Composable
private fun UserChatBubble(message: ChatMessage) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.End
    ) {
        Surface(
            shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp, bottomStart = 18.dp, bottomEnd = 6.dp),
            color = ChatBubbleGreen,
            modifier = Modifier.widthIn(max = 300.dp)
        ) {
            Column(modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp)) {
                message.imageUri?.let { img ->
                    AsyncImage(
                        model = img,
                        contentDescription = "Foto enviada na conversa",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(140.dp)
                            .clip(RoundedCornerShape(10.dp))
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                }
                Text(
                    text = message.text,
                    style = MaterialTheme.typography.bodyMedium.copy(color = SurfaceWhite)
                )
                Spacer(modifier = Modifier.height(4.dp))
                Row(
                    modifier = Modifier.align(Alignment.End),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = message.timestampLabel,
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 11.sp),
                        color = SurfaceWhite.copy(alpha = 0.85f)
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Icon(
                        imageVector = Icons.Filled.DoneAll,
                        contentDescription = null,
                        tint = SurfaceWhite.copy(alpha = 0.9f),
                        modifier = Modifier.size(14.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun AiStructuredResponseCard(message: ChatMessage) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 10.dp, end = 12.dp)
    ) {
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = SurfaceWhite,
            border = BorderStroke(1.dp, HairlineGray),
            shadowElevation = 2.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 10.dp, top = 12.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 18.dp, end = 16.dp, top = 16.dp, bottom = 14.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(start = 26.dp)
                ) {
                    Text(
                        text = "Resposta da IA",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = InkPrimary
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Icon(
                        imageVector = Icons.Filled.VerifiedUser,
                        contentDescription = null,
                        tint = ChatBubbleGreen,
                        modifier = Modifier.size(18.dp)
                    )
                }

                Spacer(modifier = Modifier.height(10.dp))

                Text(
                    text = message.text,
                    style = MaterialTheme.typography.bodyMedium.copy(lineHeight = 20.sp),
                    color = InkPrimary
                )

                if (message.possibleCauses.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(14.dp))
                    Text(
                        text = "Possíveis causas",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = InkPrimary
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    message.possibleCauses.forEach { cause ->
                        Row(
                            modifier = Modifier.padding(vertical = 3.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Text(
                                text = "•",
                                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Bold),
                                color = InkPrimary,
                                modifier = Modifier.padding(end = 8.dp)
                            )
                            Text(
                                text = cause,
                                style = MaterialTheme.typography.bodySmall.copy(fontSize = 13.5.sp, lineHeight = 19.sp),
                                color = InkPrimary
                            )
                        }
                    }
                }

                message.accuracyPercent?.let { pct ->
                    Spacer(modifier = Modifier.height(12.dp))
                    HorizontalDivider(color = HairlineGray, thickness = 0.8.dp)
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text(
                            text = "Nível de precisão da análise: ",
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                            color = InkPrimary
                        )
                        Text(
                            text = "$pct%",
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.ExtraBold),
                            color = ChatBubbleGreen
                        )
                    }
                    Spacer(modifier = Modifier.height(3.dp))
                    Text(
                        text = "Essa é uma estimativa baseada em dados científicos e no perfil do alimento.",
                        style = MaterialTheme.typography.bodySmall,
                        color = InkSecondary
                    )
                }

                if (message.recommendations.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    HorizontalDivider(color = HairlineGray, thickness = 0.8.dp)
                    Spacer(modifier = Modifier.height(10.dp))
                    Text(
                        text = "Recomendações",
                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                        color = InkPrimary
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    message.recommendations.forEach { rec ->
                        Row(
                            modifier = Modifier.padding(vertical = 3.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Box(
                                modifier = Modifier
                                    .padding(top = 2.dp, end = 8.dp)
                                    .size(16.dp)
                                    .clip(CircleShape)
                                    .background(ChatBubbleGreen),
                                contentAlignment = Alignment.Center
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Check,
                                    contentDescription = null,
                                    tint = SurfaceWhite,
                                    modifier = Modifier.size(11.dp)
                                )
                            }
                            Text(
                                text = rec,
                                style = MaterialTheme.typography.bodySmall.copy(fontSize = 13.5.sp, lineHeight = 19.sp),
                                color = InkPrimary
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = message.timestampLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = InkMuted,
                    modifier = Modifier.align(Alignment.End)
                )

                Spacer(modifier = Modifier.height(8.dp))
                HorizontalDivider(color = HairlineGray, thickness = 0.8.dp)
                Spacer(modifier = Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        imageVector = Icons.Filled.Info,
                        contentDescription = null,
                        tint = InkMuted,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Essa resposta não substitui orientação médica ou nutricional profissional.",
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 11.sp),
                        color = InkMuted
                    )
                }
            }
        }

        // Overlapping circular green Sparkle badge at top-left matching image_62cdbd39.png
        Box(
            modifier = Modifier
                .offset(x = 0.dp, y = 0.dp)
                .size(44.dp)
                .clip(CircleShape)
                .background(ChatBubbleGreen)
                .border(2.5.dp, SurfaceWhite, CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Filled.AutoAwesome,
                contentDescription = "IA",
                tint = SurfaceWhite,
                modifier = Modifier.size(22.dp)
            )
        }
    }
}
