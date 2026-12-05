package com.example.ui.components

import android.graphics.BitmapFactory
import android.util.Base64
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.QrCode2
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.model.CreditPackage
import com.example.data.model.CreditTransactionRecord
import com.example.data.model.PixPaymentState
import com.example.data.repository.FoodRepository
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
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CreditsDepositModal(
    currentCredits: Int,
    isAuthenticated: Boolean,
    packages: List<CreditPackage>,
    selectedPackageId: String,
    paymentState: PixPaymentState,
    transactions: List<CreditTransactionRecord>,
    onSelectPackage: (String) -> Unit,
    onGeneratePix: () -> Unit,
    onCheckStatusNow: () -> Unit,
    onResetPayment: () -> Unit,
    onNavigateToAuth: () -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val clipboard = LocalClipboardManager.current
    var copiedCode by remember { mutableStateOf(false) }

    val selectedPackage = packages.firstOrNull { it.id == selectedPackageId } ?: packages.firstOrNull()
    val estimatedAnalyses = currentCredits / FoodRepository.AI_ACTION_CREDIT_COST

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = SurfaceWhite,
        dragHandle = null
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = "Adicionar Créditos",
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                    color = InkPrimary
                )
                IconButton(
                    onClick = onDismiss,
                    modifier = Modifier.testTag("close_credits_modal_button")
                ) {
                    Icon(Icons.Filled.Close, contentDescription = "Fechar", tint = InkSecondary)
                }
            }

            // Wallet Summary Card
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = PositiveGreenSoft,
                border = BorderStroke(1.dp, PositiveGreen.copy(alpha = 0.28f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(PositiveGreen.copy(alpha = 0.14f)),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Filled.AccountBalanceWallet,
                            contentDescription = null,
                            tint = PositiveGreenDark,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Saldo atual",
                            style = MaterialTheme.typography.labelMedium,
                            color = InkSecondary
                        )
                        Text(
                            text = "$currentCredits créditos",
                            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.ExtraBold),
                            color = InkPrimary
                        )
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = Icons.Filled.AutoAwesome,
                            contentDescription = null,
                            tint = PositiveGreen,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Text(
                            text = "≈ $estimatedAnalyses análises IA",
                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                            color = PositiveGreenDark
                        )
                    }
                }
            }

            when (paymentState) {
                is PixPaymentState.PendingQr -> {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = SurfaceWhite,
                        border = BorderStroke(1.dp, PositiveGreen.copy(alpha = 0.5f)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(
                                text = "PIX gerado • +${paymentState.creditsToReceive} créditos",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = PositiveGreenDark
                            )
                            Text(
                                text = "Valor: R$ ${String.format(Locale("pt", "BR"), "%.2f", paymentState.amountReais)}",
                                style = MaterialTheme.typography.labelLarge,
                                color = InkPrimary
                            )

                            val qrBitmap = remember(paymentState.qrCodeBase64) {
                                paymentState.qrCodeBase64?.takeIf { it.isNotBlank() }?.let { raw ->
                                    runCatching {
                                        val clean = raw.substringAfter("base64,", raw)
                                        val bytes = Base64.decode(clean, Base64.DEFAULT)
                                        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
                                    }.getOrNull()
                                }
                            }

                            if (qrBitmap != null) {
                                Surface(
                                    shape = RoundedCornerShape(14.dp),
                                    color = SurfaceWhite,
                                    border = BorderStroke(1.dp, HairlineGray),
                                    modifier = Modifier.padding(4.dp)
                                ) {
                                    Image(
                                        bitmap = qrBitmap,
                                        contentDescription = "QR Code PIX Mercado Pago",
                                        modifier = Modifier
                                            .size(196.dp)
                                            .padding(10.dp)
                                    )
                                }
                            } else {
                                Box(
                                    modifier = Modifier
                                        .size(160.dp)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(ChipSurface),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.QrCode2,
                                        contentDescription = "PIX Copia e Cola",
                                        tint = PositiveGreenDark,
                                        modifier = Modifier.size(90.dp)
                                    )
                                }
                            }

                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = ChipSurface,
                                border = BorderStroke(1.dp, HairlineGray),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = paymentState.qrCode,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = InkSecondary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.padding(10.dp)
                                )
                            }

                            Button(
                                onClick = {
                                    clipboard.setText(AnnotatedString(paymentState.qrCode))
                                    copiedCode = true
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = PositiveGreen),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(48.dp)
                                    .testTag("copy_pix_code_button")
                            ) {
                                Icon(Icons.Filled.ContentCopy, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(if (copiedCode) "Código PIX copiado!" else "Copiar código PIX")
                            }

                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = AlertAmberSoft,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    CircularProgressIndicator(
                                        color = AlertAmberDark,
                                        strokeWidth = 2.dp,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = paymentState.statusMessage,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = AlertAmberDark,
                                        modifier = Modifier.weight(1f)
                                    )
                                }
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedButton(
                                    onClick = onCheckStatusNow,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    Icon(Icons.Filled.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Verificar status", maxLines = 1)
                                }
                                TextButton(onClick = onResetPayment) {
                                    Text("Trocar pacote")
                                }
                            }
                        }
                    }
                }

                is PixPaymentState.Approved -> {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = PositiveGreenSoft,
                        border = BorderStroke(1.5.dp, PositiveGreen),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(18.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.CheckCircle,
                                contentDescription = null,
                                tint = PositiveGreen,
                                modifier = Modifier.size(44.dp)
                            )
                            Text(
                                text = "Pagamento aprovado!",
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                color = PositiveGreenDark
                            )
                            Text(
                                text = "+${paymentState.creditsAdded} créditos liberados. Novo saldo: ${paymentState.newBalance} créditos.",
                                style = MaterialTheme.typography.bodyMedium,
                                color = InkPrimary
                            )
                            Button(
                                onClick = onDismiss,
                                colors = ButtonDefaults.buttonColors(containerColor = PositiveGreen),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Continuar analisando")
                            }
                        }
                    }
                }

                else -> {
                    if (!isAuthenticated) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = AlertAmberSoft,
                            border = BorderStroke(1.dp, AlertAmberDark.copy(alpha = 0.35f)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "Entre na sua conta para vincular o PIX ao seu perfil e receber os créditos.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = AlertAmberDark,
                                    modifier = Modifier.weight(1f)
                                )
                                TextButton(onClick = onNavigateToAuth) {
                                    Text("Entrar", fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }

                    if (paymentState is PixPaymentState.Error) {
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = CriticalRedSoft,
                            border = BorderStroke(1.dp, CriticalRed),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = paymentState.message,
                                style = MaterialTheme.typography.bodySmall,
                                color = CriticalRedDark,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }

                    Text(
                        text = "Escolha um pacote de créditos",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = InkPrimary
                    )

                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        packages.forEach { pkg ->
                            val selected = pkg.id == selectedPackage?.id
                            Surface(
                                shape = RoundedCornerShape(14.dp),
                                color = if (selected) PositiveGreenSoft.copy(alpha = 0.5f) else SurfaceWhite,
                                border = BorderStroke(if (selected) 1.6.dp else 1.dp, if (selected) PositiveGreen else HairlineGray),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .clickable { onSelectPackage(pkg.id) }
                                    .testTag("credit_package_${pkg.id}")
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(20.dp)
                                            .clip(CircleShape)
                                            .border(2.dp, if (selected) PositiveGreen else HairlineGray, CircleShape),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        if (selected) {
                                            Box(
                                                modifier = Modifier
                                                    .size(10.dp)
                                                    .clip(CircleShape)
                                                    .background(PositiveGreen)
                                            )
                                        }
                                    }
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Icon(
                                        imageVector = Icons.Filled.AutoAwesome,
                                        contentDescription = null,
                                        tint = PositiveGreen,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(10.dp))
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = pkg.name,
                                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                            color = InkPrimary
                                        )
                                        Text(
                                            text = "${pkg.creditsAmount} créditos · ${pkg.description}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = InkSecondary
                                        )
                                        pkg.bonusLabel?.let { bonus ->
                                            Spacer(modifier = Modifier.height(4.dp))
                                            Surface(
                                                shape = RoundedCornerShape(50),
                                                color = PositiveGreen
                                            ) {
                                                Text(
                                                    text = bonus,
                                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold, fontSize = 10.sp),
                                                    color = SurfaceWhite,
                                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp)
                                                )
                                            }
                                        }
                                    }
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = "R$ ${String.format(Locale("pt", "BR"), "%.2f", pkg.priceReais)}",
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.ExtraBold),
                                        color = if (selected) PositiveGreenDark else InkPrimary
                                    )
                                }
                            }
                        }
                    }

                    Text(
                        text = "Forma de pagamento",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = InkPrimary
                    )

                    Surface(
                        shape = RoundedCornerShape(14.dp),
                        color = PositiveGreenSoft.copy(alpha = 0.35f),
                        border = BorderStroke(1.2.dp, PositiveGreen),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(20.dp)
                                    .clip(CircleShape)
                                    .border(2.dp, PositiveGreen, CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(10.dp)
                                        .clip(CircleShape)
                                        .background(PositiveGreen)
                                )
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Icon(
                                imageVector = Icons.Filled.QrCode2,
                                contentDescription = "PIX",
                                tint = PositiveGreenDark,
                                modifier = Modifier.size(24.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "Pix · Mercado Pago",
                                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                    color = InkPrimary
                                )
                                Text(
                                    text = "QR Code instantâneo · Aprovação automática",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = InkSecondary
                                )
                            }
                        }
                    }

                    Button(
                        onClick = onGeneratePix,
                        enabled = paymentState !is PixPaymentState.Creating && selectedPackage != null,
                        colors = ButtonDefaults.buttonColors(containerColor = PositiveGreen),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp)
                            .testTag("generate_pix_button")
                    ) {
                        if (paymentState is PixPaymentState.Creating) {
                            CircularProgressIndicator(
                                color = SurfaceWhite,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(20.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Gerando PIX...")
                        } else {
                            Text(
                                text = "Gerar PIX  •  ${selectedPackage?.creditsAmount ?: 0} créditos",
                                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold)
                            )
                        }
                    }

                    Text(
                        text = "Compra segura via Mercado Pago • Cada análise de IA consome 5 créditos.",
                        style = MaterialTheme.typography.labelSmall,
                        color = InkMuted
                    )
                }
            }

            if (transactions.isNotEmpty()) {
                HorizontalDivider(color = HairlineGray)
                Text(
                    text = "Histórico de transações PIX",
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                    color = InkPrimary
                )
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    transactions.take(5).forEach { tx ->
                        val isApproved = tx.status == "approved"
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(ChipSurface)
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column {
                                Text(
                                    text = "+${tx.credits} créditos (${tx.packageId})",
                                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                    color = InkPrimary
                                )
                                Text(
                                    text = "R$ ${String.format(Locale("pt", "BR"), "%.2f", tx.amountReais)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = InkMuted
                                )
                            }
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = if (isApproved) PositiveGreenSoft else AlertAmberSoft
                            ) {
                                Text(
                                    text = if (isApproved) "Aprovado" else tx.status,
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = if (isApproved) PositiveGreenDark else AlertAmberDark,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
