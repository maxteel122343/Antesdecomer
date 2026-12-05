package com.example.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Reply
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Error
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material.icons.filled.KeyboardArrowUp
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material.icons.outlined.ThumbUp
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.R
import com.example.data.model.CommentCategory
import com.example.data.model.FoodComment
import com.example.ui.theme.AlertAmber
import com.example.ui.theme.AlertAmberDark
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
import com.example.ui.theme.SurfaceWhite

@Composable
fun FoodImageContent(
    imageUrl: String?,
    localUri: String?,
    localDrawableRes: Int?,
    contentDescription: String,
    modifier: Modifier = Modifier
) {
    val model: Any? = localUri ?: imageUrl ?: localDrawableRes
    if (localUri != null || imageUrl != null) {
        AsyncImage(
            model = model,
            contentDescription = contentDescription,
            contentScale = ContentScale.Crop,
            modifier = modifier
        )
    } else if (localDrawableRes != null) {
        Image(
            painter = painterResource(id = localDrawableRes),
            contentDescription = contentDescription,
            contentScale = ContentScale.Crop,
            modifier = modifier
        )
    } else {
        Box(
            modifier = modifier.background(ChipSurface),
            contentAlignment = Alignment.Center
        ) {
            Text("Sem foto", style = MaterialTheme.typography.bodySmall, color = InkMuted)
        }
    }
}

@Composable
fun SeverityTabsRow(
    selectedCategory: CommentCategory,
    onSelectCategory: (CommentCategory) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        CommentCategory.entries.forEach { category ->
            val isSelected = category == selectedCategory
            val (activeBg, inactiveBg, accentColor, inactiveText) = when (category) {
                CommentCategory.CRITICAL -> QuadColor(CriticalRed, CriticalRedSoft, CriticalRed, CriticalRedDark)
                CommentCategory.ALERT -> QuadColor(AlertAmber, AlertAmberSoft, AlertAmber, AlertAmberDark)
                CommentCategory.POSITIVE -> QuadColor(PositiveGreen, PositiveGreenSoft, PositiveGreen, PositiveGreenDark)
            }
            val bgColor by animateColorAsState(if (isSelected) activeBg else inactiveBg, label = "tabBg")
            val contentColor by animateColorAsState(if (isSelected) SurfaceWhite else inactiveText, label = "tabFg")
            val icon = when (category) {
                CommentCategory.CRITICAL -> Icons.Filled.Warning
                CommentCategory.ALERT -> Icons.Filled.Error
                CommentCategory.POSITIVE -> Icons.Filled.CheckCircle
            }
            val tag = when (category) {
                CommentCategory.CRITICAL -> "tab_critical"
                CommentCategory.ALERT -> "tab_alerts"
                CommentCategory.POSITIVE -> "tab_positives"
            }

            Surface(
                onClick = { onSelectCategory(category) },
                color = bgColor,
                shape = RoundedCornerShape(topStart = 12.dp, topEnd = 12.dp, bottomStart = 4.dp, bottomEnd = 4.dp),
                border = BorderStroke(1.dp, if (isSelected) activeBg else accentColor.copy(alpha = 0.35f)),
                modifier = Modifier
                    .weight(1f)
                    .height(48.dp)
                    .testTag(tag)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = icon,
                        contentDescription = null,
                        tint = if (isSelected) SurfaceWhite else accentColor,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(5.dp))
                    Text(
                        text = category.label,
                        style = MaterialTheme.typography.labelLarge.copy(fontSize = 13.sp),
                        color = contentColor,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

private data class QuadColor(
    val activeBg: Color,
    val inactiveBg: Color,
    val accent: Color,
    val inactiveText: Color
)

@Composable
fun NutritionTagsRow(
    tags: List<String>,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        tags.forEach { tag ->
            Surface(
                shape = RoundedCornerShape(50),
                color = SurfaceWhite,
                border = BorderStroke(1.dp, Color(0xFFD1D5DB))
            ) {
                Text(
                    text = tag,
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Medium),
                    color = InkPrimary,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    maxLines = 1
                )
            }
        }
    }
}

@Composable
fun OverlaidCommentColumn(
    category: CommentCategory,
    comments: List<FoodComment>,
    isExpanded: Boolean,
    onToggleExpand: () -> Unit,
    onToggleDecisor: (FoodComment) -> Unit,
    onOpenReply: (FoodComment) -> Unit,
    onShareComment: (FoodComment) -> Unit,
    onAnalyzeComment: (FoodComment) -> Unit,
    onOpenAiAnalysis: () -> Unit,
    modifier: Modifier = Modifier
) {
    val accentColor = when (category) {
        CommentCategory.CRITICAL -> CriticalRed
        CommentCategory.ALERT -> AlertAmber
        CommentCategory.POSITIVE -> PositiveGreen
    }

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.Start
    ) {
        // Connector dot & stem pointing up toward the active tab/tags (matching visual mockup)
        Box(
            modifier = Modifier
                .padding(start = 18.dp)
                .size(7.dp)
                .clip(CircleShape)
                .background(accentColor)
        )
        Box(
            modifier = Modifier
                .padding(start = 20.5.dp)
                .width(2.dp)
                .height(8.dp)
                .background(accentColor)
        )

        Surface(
            shape = RoundedCornerShape(16.dp),
            color = SurfaceWhite.copy(alpha = 0.98f),
            border = BorderStroke(1.5.dp, accentColor),
            shadowElevation = 6.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                // Header: Sparkle + "Análise IA"
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenAiAnalysis() }
                        .padding(horizontal = 12.dp, vertical = 9.dp)
                        .testTag("ai_analysis_header"),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        imageVector = Icons.Filled.AutoAwesome,
                        contentDescription = stringResource(R.string.cd_ai_analysis),
                        tint = accentColor,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = stringResource(R.string.ai_analysis_label),
                        style = MaterialTheme.typography.labelLarge,
                        color = accentColor
                    )
                }

                HorizontalDivider(color = HairlineGray, thickness = 1.dp)

                // Scrollable comment list bounded so it stops cleanly before the gallery
                LazyColumn(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 190.dp, max = if (isExpanded) 330.dp else 248.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (comments.isEmpty()) {
                        item {
                            Text(
                                text = "Nenhum comentário nesta categoria ainda. Seja o primeiro a opinar!",
                                style = MaterialTheme.typography.bodySmall,
                                color = InkMuted,
                                modifier = Modifier.padding(vertical = 16.dp, horizontal = 4.dp)
                            )
                        }
                    } else {
                        items(comments, key = { it.id }) { comment ->
                            CommentCardItem(
                                comment = comment,
                                accentColor = accentColor,
                                onToggleDecisor = { onToggleDecisor(comment) },
                                onOpenReply = { onOpenReply(comment) },
                                onShare = { onShareComment(comment) },
                                onAnalyze = { onAnalyzeComment(comment) }
                            )
                            HorizontalDivider(
                                color = HairlineGray.copy(alpha = 0.7f),
                                thickness = 0.8.dp,
                                modifier = Modifier.padding(top = 8.dp)
                            )
                        }
                    }
                }

                // Footer "ver mais v"
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onToggleExpand() }
                        .padding(vertical = 8.dp)
                        .testTag("see_more_comments"),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = stringResource(if (isExpanded) R.string.see_less else R.string.see_more),
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                        color = accentColor
                    )
                    Spacer(modifier = Modifier.width(3.dp))
                    Icon(
                        imageVector = if (isExpanded) Icons.Filled.KeyboardArrowUp else Icons.Filled.KeyboardArrowDown,
                        contentDescription = null,
                        tint = accentColor,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }
        }
    }
}

@Composable
private fun CommentCardItem(
    comment: FoodComment,
    accentColor: Color,
    onToggleDecisor: () -> Unit,
    onOpenReply: () -> Unit,
    onShare: () -> Unit,
    onAnalyze: () -> Unit
) {
    Column(modifier = Modifier.fillMaxWidth()) {
        // Author row: Avatar + Name + Time
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.fillMaxWidth()
        ) {
            Box(modifier = Modifier.size(28.dp)) {
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(CircleShape)
                        .background(Color(comment.avatarColorHex)),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = comment.authorInitials,
                        style = MaterialTheme.typography.labelSmall.copy(
                            color = SurfaceWhite,
                            fontWeight = FontWeight.Bold,
                            fontSize = 10.sp
                        )
                    )
                }
                if (comment.isCurrentUser || comment.isMarkedDecisor) {
                    Box(
                        modifier = Modifier
                            .size(11.dp)
                            .align(Alignment.BottomEnd)
                            .clip(CircleShape)
                            .background(SurfaceWhite)
                            .padding(1.dp)
                            .clip(CircleShape)
                            .background(CriticalRed),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Favorite,
                            contentDescription = null,
                            tint = SurfaceWhite,
                            modifier = Modifier.size(7.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.width(7.dp))
            Text(
                text = comment.authorName,
                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                color = InkPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f, fill = false)
            )
            Text(
                text = " · ${comment.timeAgo}",
                style = MaterialTheme.typography.bodySmall.copy(fontSize = 10.5.sp),
                color = InkMuted,
                maxLines = 1,
                modifier = Modifier.weight(1f, fill = false)
            )
            IconButton(
                onClick = onAnalyze,
                modifier = Modifier
                    .size(26.dp)
                    .testTag("analyze_comment_${comment.id}")
            ) {
                Icon(
                    imageVector = Icons.Filled.AutoAwesome,
                    contentDescription = "Analisar comentário com IA",
                    tint = accentColor,
                    modifier = Modifier.size(15.dp)
                )
            }
        }

        Spacer(modifier = Modifier.height(4.dp))

        // Comment text
        Text(
            text = comment.text,
            style = MaterialTheme.typography.bodySmall.copy(
                fontSize = 12.sp,
                lineHeight = 16.sp
            ),
            color = InkPrimary
        )

        if (!comment.aiScientificNote.isNullOrBlank() && comment.aiAccuracyPercent != null) {
            Spacer(modifier = Modifier.height(4.dp))
            Surface(
                color = accentColor.copy(alpha = 0.08f),
                shape = RoundedCornerShape(8.dp)
            ) {
                Text(
                    text = "IA ${comment.aiAccuracyPercent}% precisão: ${comment.aiScientificNote}",
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                    color = accentColor,
                    modifier = Modifier.padding(horizontal = 6.dp, vertical = 4.dp),
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }

        Spacer(modifier = Modifier.height(6.dp))

        // Highlighted pill button: "é um decisor?" with thumb-up icon
        Surface(
            onClick = onToggleDecisor,
            shape = RoundedCornerShape(10.dp),
            color = if (comment.isMarkedDecisor) accentColor.copy(alpha = 0.14f) else ChipSurface,
            border = BorderStroke(
                1.dp,
                if (comment.isMarkedDecisor) accentColor else Color(0xFFD1D5DB)
            ),
            modifier = Modifier.testTag("decisor_button_${comment.id}")
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(
                    imageVector = if (comment.isMarkedDecisor) Icons.Filled.ThumbUp else Icons.Outlined.ThumbUp,
                    contentDescription = stringResource(R.string.cd_thumb_up),
                    tint = if (comment.isMarkedDecisor) accentColor else InkPrimary,
                    modifier = Modifier.size(13.dp)
                )
                Spacer(modifier = Modifier.width(5.dp))
                Text(
                    text = if (comment.isMarkedDecisor) "Decisor marcado ✓" else stringResource(R.string.is_decisor_question),
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontWeight = FontWeight.SemiBold,
                        fontSize = 11.sp
                    ),
                    color = if (comment.isMarkedDecisor) accentColor else InkPrimary
                )
            }
        }

        Spacer(modifier = Modifier.height(6.dp))

        // Action row: "Responder..." + pencil, thumb-up count + mini avatars + "Decisor", Share icon
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Surface(
                onClick = onOpenReply,
                shape = RoundedCornerShape(8.dp),
                color = ChipSurface,
                modifier = Modifier.testTag("reply_button_${comment.id}")
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = stringResource(R.string.reply_hint),
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.5.sp),
                        color = InkMuted
                    )
                    Spacer(modifier = Modifier.width(4.dp))
                    Icon(
                        imageVector = Icons.Filled.Edit,
                        contentDescription = null,
                        tint = InkMuted,
                        modifier = Modifier.size(11.dp)
                    )
                }
            }

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.ThumbUp,
                    contentDescription = null,
                    tint = if (comment.isMarkedDecisor) accentColor else InkSecondary,
                    modifier = Modifier.size(12.dp)
                )
                Text(
                    text = comment.decisorCount.toString(),
                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                    color = InkPrimary
                )
                // Overlapping mini avatars of users who marked Decisor
                Box(modifier = Modifier.width(26.dp).height(16.dp)) {
                    comment.decisorAvatars.take(2).forEachIndexed { idx, pair ->
                        Box(
                            modifier = Modifier
                                .offset(x = (idx * 10).dp)
                                .size(15.dp)
                                .clip(CircleShape)
                                .background(Color(pair.second))
                                .border(1.dp, SurfaceWhite, CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = pair.first,
                                style = MaterialTheme.typography.labelSmall.copy(
                                    fontSize = 7.sp,
                                    color = SurfaceWhite,
                                    fontWeight = FontWeight.Bold
                                )
                            )
                        }
                    }
                }
                if (comment.isMarkedDecisor) {
                    Text(
                        text = stringResource(R.string.decisor_label),
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 9.sp, fontWeight = FontWeight.Bold),
                        color = accentColor
                    )
                }
                IconButton(
                    onClick = onShare,
                    modifier = Modifier.size(26.dp)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.Reply,
                        contentDescription = stringResource(R.string.cd_share),
                        tint = InkSecondary,
                        modifier = Modifier.size(15.dp)
                    )
                }
            }
        }

        // Nested replies
        if (comment.replies.isNotEmpty()) {
            Spacer(modifier = Modifier.height(6.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 10.dp)
                    .border(1.dp, HairlineGray, RoundedCornerShape(8.dp))
                    .background(ChipSurface.copy(alpha = 0.6f), RoundedCornerShape(8.dp))
                    .padding(6.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                comment.replies.forEach { reply ->
                    Text(
                        text = "${reply.authorName}: ${reply.text}",
                        style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.5.sp),
                        color = InkPrimary
                    )
                }
            }
        }
    }
}
