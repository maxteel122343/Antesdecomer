package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.ChatBubble
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.IosShare
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Flag
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material.icons.outlined.ThumbUp
import androidx.compose.material3.CenterAlignedTopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.CommentCategory
import com.example.data.model.CommentReply
import com.example.data.model.FoodComment
import com.example.data.model.FoodItem
import com.example.ui.theme.AlertAmber
import com.example.ui.theme.ChipSurface
import com.example.ui.theme.CriticalRed
import com.example.ui.theme.HairlineGray
import com.example.ui.theme.InkMuted
import com.example.ui.theme.InkPrimary
import com.example.ui.theme.InkSecondary
import com.example.ui.theme.PositiveGreen
import com.example.ui.theme.PositiveGreenDark
import com.example.ui.theme.PositiveGreenSoft
import com.example.ui.theme.SurfaceWhite

/**
 * Full-screen modal matching image_fdc2a96a.png:
 * - Top bar: Back arrow, "Comentários", Flag icon
 * - 3 underline tabs: Críticos (red), Alertas (amber), Positivos (green)
 * - Cards with food thumbnail on left, author + handle + time, text, heart likes, reply count, colored status dot,
 *   "é um decisor?" pill + "Decisor" + overlapping avatars, green "Marcado como decisivo" highlight,
 *   "Responder..." + pencil + "Análise IA" + mini avatars + Share icon
 * - Bottom navigation bar: Feed | Comentários | Avaliações | Perfil
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CommentsModalSheet(
    food: FoodItem,
    selectedCategory: CommentCategory,
    comments: List<FoodComment>,
    onSelectCategory: (CommentCategory) -> Unit,
    onToggleLike: (FoodComment) -> Unit,
    onToggleDecisor: (FoodComment) -> Unit,
    onOpenReply: (FoodComment) -> Unit,
    onReplyToReply: (FoodComment, CommentReply) -> Unit,
    onShareComment: (FoodComment) -> Unit,
    onAnalyzeComment: (FoodComment) -> Unit,
    onNavigateToFeed: () -> Unit,
    onNavigateToLists: () -> Unit,
    onNavigateToProfile: () -> Unit,
    onReportPost: () -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = SurfaceWhite,
        dragHandle = null
    ) {
        Scaffold(
            containerColor = SurfaceWhite,
            topBar = {
                CenterAlignedTopAppBar(
                    colors = TopAppBarDefaults.centerAlignedTopAppBarColors(
                        containerColor = SurfaceWhite,
                        titleContentColor = InkPrimary
                    ),
                    navigationIcon = {
                        IconButton(
                            onClick = onDismiss,
                            modifier = Modifier.testTag("modal_comments_back")
                        ) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Voltar")
                        }
                    },
                    title = {
                        Text(
                            text = "Comentários",
                            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold)
                        )
                    },
                    actions = {
                        IconButton(onClick = onReportPost) {
                            Icon(Icons.Outlined.Flag, contentDescription = "Reportar", tint = InkPrimary)
                        }
                    }
                )
            },
            bottomBar = {
                NavigationBar(
                    containerColor = SurfaceWhite,
                    tonalElevation = 0.dp,
                    modifier = Modifier
                        .border(0.8.dp, HairlineGray)
                        .navigationBarsPadding()
                ) {
                    NavigationBarItem(
                        selected = false,
                        onClick = {
                            onDismiss()
                            onNavigateToFeed()
                        },
                        icon = { Icon(Icons.Outlined.Home, contentDescription = "Feed") },
                        label = { Text("Feed", style = MaterialTheme.typography.labelSmall) }
                    )
                    NavigationBarItem(
                        selected = true,
                        onClick = {},
                        icon = { Icon(Icons.Filled.ChatBubble, contentDescription = "Comentários", tint = CriticalRed) },
                        label = { Text("Comentários", style = MaterialTheme.typography.labelSmall, color = CriticalRed) },
                        colors = NavigationBarItemDefaults.colors(indicatorColor = Color.Transparent)
                    )
                    NavigationBarItem(
                        selected = false,
                        onClick = {
                            onDismiss()
                            onNavigateToLists()
                        },
                        icon = { Icon(Icons.Outlined.StarOutline, contentDescription = "Avaliações") },
                        label = { Text("Avaliações", style = MaterialTheme.typography.labelSmall) }
                    )
                    NavigationBarItem(
                        selected = false,
                        onClick = {
                            onDismiss()
                            onNavigateToProfile()
                        },
                        icon = { Icon(Icons.Outlined.Person, contentDescription = "Perfil") },
                        label = { Text("Perfil", style = MaterialTheme.typography.labelSmall) }
                    )
                }
            }
        ) { innerPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                // Underline Tabs: Críticos | Alertas | Positivos
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.SpaceEvenly
                ) {
                    CommentCategory.entries.forEach { cat ->
                        val isSelected = cat == selectedCategory
                        val tabColor = when (cat) {
                            CommentCategory.CRITICAL -> CriticalRed
                            CommentCategory.ALERT -> AlertAmber
                            CommentCategory.POSITIVE -> PositiveGreen
                        }
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clickable { onSelectCategory(cat) }
                                .padding(top = 8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = cat.label,
                                style = MaterialTheme.typography.titleMedium.copy(
                                    fontSize = 15.sp,
                                    fontWeight = if (isSelected) FontWeight.Bold else FontWeight.SemiBold
                                ),
                                color = tabColor
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(if (isSelected) 3.dp else 1.dp)
                                    .background(if (isSelected) tabColor else HairlineGray)
                            )
                        }
                    }
                }

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 12.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    if (comments.isEmpty()) {
                        item {
                            Text(
                                text = "Nenhum comentário nesta aba ainda.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = InkMuted,
                                modifier = Modifier.padding(24.dp)
                            )
                        }
                    } else {
                        items(comments, key = { it.id }) { comment ->
                            ModalCommentCard(
                                food = food,
                                comment = comment,
                                onToggleLike = { onToggleLike(comment) },
                                onToggleDecisor = { onToggleDecisor(comment) },
                                onOpenReply = { onOpenReply(comment) },
                                onReplyToReply = { reply -> onReplyToReply(comment, reply) },
                                onShare = { onShareComment(comment) },
                                onAnalyzeComment = { onAnalyzeComment(comment) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ModalCommentCard(
    food: FoodItem,
    comment: FoodComment,
    onToggleLike: () -> Unit,
    onToggleDecisor: () -> Unit,
    onOpenReply: () -> Unit,
    onReplyToReply: (CommentReply) -> Unit,
    onShare: () -> Unit,
    onAnalyzeComment: () -> Unit
) {
    val dotColor = when (comment.category) {
        CommentCategory.CRITICAL -> CriticalRed
        CommentCategory.ALERT -> AlertAmber
        CommentCategory.POSITIVE -> PositiveGreen
    }
    val isDecisive = comment.isMarkedDecisor

    Column(modifier = Modifier.fillMaxWidth()) {
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = if (isDecisive) PositiveGreenSoft.copy(alpha = 0.7f) else SurfaceWhite,
            border = if (isDecisive) BorderStroke(1.dp, PositiveGreen.copy(alpha = 0.65f)) else null,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(if (isDecisive) 10.dp else 2.dp)) {
                if (isDecisive) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.padding(bottom = 8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.CheckCircle,
                            contentDescription = null,
                            tint = PositiveGreen,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Marcado como decisivo",
                            style = MaterialTheme.typography.labelLarge,
                            color = PositiveGreenDark
                        )
                    }
                }

                // Thumbnail on left + Author & comment text & heart/reply row on right
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    FoodImageContent(
                        imageUrl = food.imageUrl,
                        localUri = food.localUri,
                        localDrawableRes = food.localDrawableRes,
                        contentDescription = food.name,
                        modifier = Modifier
                            .size(74.dp)
                            .clip(RoundedCornerShape(10.dp))
                    )

                    Column(modifier = Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(24.dp)
                                    .clip(CircleShape)
                                    .background(Color(comment.avatarColorHex)),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = comment.authorInitials,
                                    style = MaterialTheme.typography.labelSmall.copy(
                                        color = SurfaceWhite,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 9.sp
                                    )
                                )
                            }
                            Spacer(modifier = Modifier.width(7.dp))
                            Text(
                                text = comment.authorHandle,
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = InkPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Text(
                                text = " · ${comment.timeAgo}",
                                style = MaterialTheme.typography.bodySmall,
                                color = InkMuted,
                                modifier = Modifier.weight(1f)
                            )
                            IconButton(
                                onClick = onAnalyzeComment,
                                modifier = Modifier
                                    .size(30.dp)
                                    .testTag("modal_analyze_comment_${comment.id}")
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.AutoAwesome,
                                    contentDescription = "Analisar comentário com IA",
                                    tint = PositiveGreen,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }

                        Spacer(modifier = Modifier.height(4.dp))

                        Text(
                            text = comment.text,
                            style = MaterialTheme.typography.bodyMedium.copy(lineHeight = 18.sp),
                            color = InkPrimary
                        )

                        Spacer(modifier = Modifier.height(6.dp))

                        // Likes (heart) + Replies count + status dot
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable { onToggleLike() }
                                    .padding(horizontal = 4.dp, vertical = 2.dp)
                                    .testTag("modal_like_${comment.id}")
                            ) {
                                Icon(
                                    imageVector = if (comment.isLikedByUser) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                                    contentDescription = "Curtir",
                                    tint = if (comment.isLikedByUser) CriticalRed else InkSecondary,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = comment.likesCount.toString(),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = InkPrimary
                                )
                            }

                            Spacer(modifier = Modifier.width(16.dp))

                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .clickable { onOpenReply() }
                                    .padding(horizontal = 4.dp, vertical = 2.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.ChatBubbleOutline,
                                    contentDescription = "Respostas",
                                    tint = InkSecondary,
                                    modifier = Modifier.size(17.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = comment.replies.size.toString(),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = InkPrimary
                                )
                            }

                            Spacer(modifier = Modifier.weight(1f))

                            Box(
                                modifier = Modifier
                                    .size(10.dp)
                                    .clip(CircleShape)
                                    .background(dotColor)
                            )
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        // Row: "[ThumbUp] é um decisor? [ThumbUp]" + "Decisor" + overlapping avatars
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Surface(
                onClick = onToggleDecisor,
                shape = RoundedCornerShape(50),
                color = if (isDecisive) PositiveGreenSoft else SurfaceWhite,
                border = BorderStroke(1.dp, if (isDecisive) PositiveGreen else HairlineGray)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = if (isDecisive) Icons.Filled.ThumbUp else Icons.Outlined.ThumbUp,
                        contentDescription = null,
                        tint = if (isDecisive) PositiveGreen else InkPrimary,
                        modifier = Modifier.size(15.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "é um decisor?",
                        style = MaterialTheme.typography.labelMedium,
                        color = if (isDecisive) PositiveGreenDark else InkPrimary
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Icon(
                        imageVector = if (isDecisive) Icons.Filled.ThumbUp else Icons.Outlined.ThumbUp,
                        contentDescription = null,
                        tint = if (isDecisive) PositiveGreen else InkPrimary,
                        modifier = Modifier.size(15.dp)
                    )
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "Decisor",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = InkPrimary
                )
                Spacer(modifier = Modifier.width(6.dp))
                Box(modifier = Modifier.width(66.dp).height(24.dp)) {
                    val avatars = comment.decisorAvatars.ifEmpty {
                        listOf("A" to 0xFF5C6BC0, "B" to 0xFF00897B, "C" to 0xFFE53935)
                    }
                    avatars.take(5).forEachIndexed { idx, pair ->
                        Box(
                            modifier = Modifier
                                .offset(x = (idx * 12).dp)
                                .size(22.dp)
                                .clip(CircleShape)
                                .background(Color(pair.second))
                                .border(1.5.dp, SurfaceWhite, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = pair.first,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    color = SurfaceWhite,
                                    fontSize = 8.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            )
                        }
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(7.dp))

        // Row: "Responder..." pill + "Análise IA" + mini avatars + Share icon
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Surface(
                onClick = onOpenReply,
                shape = RoundedCornerShape(50),
                color = ChipSurface,
                border = BorderStroke(0.8.dp, HairlineGray),
                modifier = Modifier.weight(1f)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "Responder...",
                        style = MaterialTheme.typography.bodySmall,
                        color = InkMuted
                    )
                    Icon(
                        imageVector = Icons.Filled.Edit,
                        contentDescription = null,
                        tint = InkSecondary,
                        modifier = Modifier.size(14.dp)
                    )
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .clickable { onAnalyzeComment() }
                    .padding(horizontal = 4.dp, vertical = 4.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.AutoAwesome,
                    contentDescription = null,
                    tint = PositiveGreen,
                    modifier = Modifier.size(15.dp)
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text(
                    text = "Análise IA",
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = InkPrimary
                )
            }

            IconButton(
                onClick = onShare,
                modifier = Modifier.size(32.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.IosShare,
                    contentDescription = "Compartilhar",
                    tint = InkSecondary,
                    modifier = Modifier.size(18.dp)
                )
            }
        }

        if (comment.replies.isNotEmpty()) {
            Spacer(modifier = Modifier.height(6.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 12.dp)
                    .border(1.dp, HairlineGray, RoundedCornerShape(10.dp))
                    .background(ChipSurface.copy(alpha = 0.6f), RoundedCornerShape(10.dp))
                    .padding(8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                comment.replies.forEach { reply ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "${reply.authorName} · ${reply.timeAgo}",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = InkSecondary
                            )
                            Text(
                                text = reply.text,
                                style = MaterialTheme.typography.bodySmall,
                                color = InkPrimary
                            )
                        }
                        Surface(
                            onClick = { onReplyToReply(reply) },
                            shape = RoundedCornerShape(50),
                            color = SurfaceWhite,
                            border = BorderStroke(0.8.dp, HairlineGray),
                            modifier = Modifier
                                .padding(start = 8.dp)
                                .testTag("reply_to_reply_${reply.id}")
                        ) {
                            Text(
                                text = "Responder",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.SemiBold),
                                color = PositiveGreenDark,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                    }
                }
            }
        }

        HorizontalDivider(
            color = HairlineGray,
            thickness = 0.8.dp,
            modifier = Modifier.padding(top = 10.dp)
        )
    }
}
