package com.example.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.view.ViewGroup
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FlashOff
import androidx.compose.material.icons.filled.FlashOn
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lightbulb
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.QrCodeScanner
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ui.theme.PositiveGreen
import com.example.ui.theme.ScannerDarkScrim
import com.example.ui.theme.ScannerFrameGreen
import com.example.ui.theme.ScannerLaserGreen
import com.example.ui.theme.SurfaceWhite
import com.example.ui.viewmodel.ScanViewModel
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.concurrent.Executors

@Composable
fun CameraScannerScreen(
    viewModel: ScanViewModel,
    onPhotoCaptured: (Uri) -> Unit,
    onNavigateToHistory: () -> Unit,
    onNavigateToProfile: () -> Unit,
    onNavigateToFoodDb: () -> Unit,
    onNavigateToChatAi: () -> Unit,
    onBack: () -> Unit
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }
    var flashEnabled by remember { mutableStateOf(false) }
    var boundCamera by remember { mutableStateOf<Camera?>(null) }
    var captureError by remember { mutableStateOf<String?>(null) }
    var showTipsDialog by remember { mutableStateOf(false) }
    var showInfoDialog by remember { mutableStateOf(false) }
    var lastAnalyzedMs by remember { mutableLongStateOf(0L) }

    val analysisExecutor = remember { Executors.newSingleThreadExecutor() }
    DisposableEffect(Unit) {
        onDispose { analysisExecutor.shutdown() }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
        onResult = { granted -> hasCameraPermission = granted }
    )

    val photoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
        onResult = { uri ->
            if (uri != null) {
                onPhotoCaptured(uri)
                onBack()
            }
        }
    )

    LaunchedEffect(Unit) {
        if (!hasCameraPermission) {
            permissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    val imageCapture = remember { ImageCapture.Builder().build() }
    val imageAnalysis = remember {
        ImageAnalysis.Builder()
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .build()
            .apply {
                setAnalyzer(analysisExecutor) { proxy ->
                    val now = System.currentTimeMillis()
                    if (now - lastAnalyzedMs >= 4500L) {
                        lastAnalyzedMs = now
                        runCatching {
                            val bitmap = proxy.toBitmap()
                            val stream = ByteArrayOutputStream()
                            bitmap.compress(Bitmap.CompressFormat.JPEG, 70, stream)
                            viewModel.analyzeCameraFrameBytes(stream.toByteArray())
                        }
                    }
                    proxy.close()
                }
            }
    }

    val infiniteTransition = rememberInfiniteTransition(label = "laserSweep")
    val laserFraction by infiniteTransition.animateFloat(
        initialValue = 0.08f,
        targetValue = 0.92f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2200, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "laserY"
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(ScannerDarkScrim)
    ) {
        // Always-open CameraX live viewfinder
        if (hasCameraPermission) {
            AndroidView(
                factory = { ctx ->
                    val previewView = PreviewView(ctx).apply {
                        layoutParams = ViewGroup.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        )
                    }
                    val cameraProviderFuture = ProcessCameraProvider.getInstance(ctx)
                    cameraProviderFuture.addListener({
                        runCatching {
                            val cameraProvider = cameraProviderFuture.get()
                            val preview = Preview.Builder().build().also {
                                it.surfaceProvider = previewView.surfaceProvider
                            }
                            cameraProvider.unbindAll()
                            boundCamera = cameraProvider.bindToLifecycle(
                                lifecycleOwner,
                                CameraSelector.DEFAULT_BACK_CAMERA,
                                preview,
                                imageCapture,
                                imageAnalysis
                            )
                        }.onFailure {
                            captureError = "Câmera indisponível neste dispositivo. Use a Galeria abaixo."
                        }
                    }, ContextCompat.getMainExecutor(ctx))
                    previewView
                },
                modifier = Modifier.fillMaxSize()
            )
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 28.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Icon(
                    imageVector = Icons.Filled.CameraAlt,
                    contentDescription = null,
                    tint = ScannerLaserGreen,
                    modifier = Modifier.size(56.dp)
                )
                Spacer(modifier = Modifier.height(14.dp))
                Text(
                    text = "Ative a câmera para reconhecimento ao vivo dos ingredientes",
                    style = MaterialTheme.typography.titleMedium,
                    color = SurfaceWhite
                )
                Spacer(modifier = Modifier.height(14.dp))
                Button(
                    onClick = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                    colors = ButtonDefaults.buttonColors(containerColor = PositiveGreen)
                ) {
                    Text("Permitir Câmera")
                }
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedButton(
                    onClick = {
                        photoPickerLauncher.launch(
                            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                        )
                    },
                    border = BorderStroke(1.dp, SurfaceWhite.copy(alpha = 0.5f))
                ) {
                    Text("Escolher da Galeria", color = SurfaceWhite)
                }
            }
        }

        // Subtle dark gradient top/bottom scrim for readability matching image_a3e3d447.png
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color.Black.copy(alpha = 0.65f),
                            Color.Transparent,
                            Color.Black.copy(alpha = 0.78f)
                        )
                    )
                )
        )

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // 1. Top Bar: Flash toggle | Title + Subtitle | Close (X)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                IconButton(
                    onClick = {
                        val next = !flashEnabled
                        flashEnabled = next
                        boundCamera?.cameraControl?.enableTorch(next)
                    },
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(SurfaceWhite.copy(alpha = 0.16f))
                        .testTag("camera_flash_button")
                ) {
                    Icon(
                        imageVector = if (flashEnabled) Icons.Filled.FlashOn else Icons.Filled.FlashOff,
                        contentDescription = "Flash",
                        tint = if (flashEnabled) ScannerLaserGreen else SurfaceWhite
                    )
                }

                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = "Escanear Alimento",
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = SurfaceWhite
                    )
                    Text(
                        text = "Posicione o alimento no centro",
                        style = MaterialTheme.typography.bodySmall,
                        color = SurfaceWhite.copy(alpha = 0.78f)
                    )
                }

                IconButton(
                    onClick = onBack,
                    modifier = Modifier
                        .size(44.dp)
                        .clip(CircleShape)
                        .background(SurfaceWhite.copy(alpha = 0.16f))
                        .testTag("camera_close_button")
                ) {
                    Icon(
                        imageVector = Icons.Filled.Close,
                        contentDescription = "Fechar câmera",
                        tint = SurfaceWhite
                    )
                }
            }

            // 2. Center Glowing Green Recognition Frame + Animated Laser + Live Ingredient Pills
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(horizontal = 24.dp, vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                val frameHeight = minOf(maxHeight * 0.86f, 290.dp)
                val recognition = state.liveRecognition

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(frameHeight)
                        .clip(RoundedCornerShape(18.dp))
                        .border(1.8.dp, ScannerFrameGreen.copy(alpha = 0.88f), RoundedCornerShape(18.dp))
                        .background(Color.Black.copy(alpha = 0.14f))
                ) {
                    // Header inside scan frame: "• Alimento reconhecido: ..." + "Confiança: XX%"
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(ScannerLaserGreen)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Alimento reconhecido: ${recognition.foodName}",
                                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = SurfaceWhite,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }

                        if (recognition.confidencePercent > 0) {
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = PositiveGreen
                            ) {
                                Text(
                                    text = "Confiança: ${recognition.confidencePercent}%",
                                    style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                    color = SurfaceWhite,
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                                )
                            }
                        } else if (state.isLiveScanning) {
                            Surface(
                                shape = RoundedCornerShape(50),
                                color = Color.Black.copy(alpha = 0.55f)
                            ) {
                                Text(
                                    text = "IA analisando...",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = ScannerLaserGreen,
                                    modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }

                    // Animated horizontal laser line
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .offset(y = frameHeight * laserFraction)
                            .height(2.5.dp)
                            .background(
                                Brush.horizontalGradient(
                                    listOf(
                                        Color.Transparent,
                                        ScannerLaserGreen,
                                        SurfaceWhite,
                                        ScannerLaserGreen,
                                        Color.Transparent
                                    )
                                )
                            )
                    )

                    // Floating live ingredient pills (or status hint until detected)
                    val chipsToShow = recognition.ingredientChips
                    if (chipsToShow.isNotEmpty()) {
                        chipsToShow.getOrNull(0)?.let { (emoji, label) ->
                            LiveIngredientPill(
                                emoji = emoji,
                                label = label,
                                modifier = Modifier
                                    .align(Alignment.TopStart)
                                    .padding(start = 14.dp, top = 56.dp)
                            )
                        }
                        chipsToShow.getOrNull(1)?.let { (emoji, label) ->
                            LiveIngredientPill(
                                emoji = emoji,
                                label = label,
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(end = 14.dp, top = 74.dp)
                            )
                        }
                        chipsToShow.getOrNull(2)?.let { (emoji, label) ->
                            LiveIngredientPill(
                                emoji = emoji,
                                label = label,
                                modifier = Modifier
                                    .align(Alignment.BottomStart)
                                    .padding(start = 14.dp, bottom = 36.dp)
                            )
                        }
                        chipsToShow.getOrNull(3)?.let { (emoji, label) ->
                            LiveIngredientPill(
                                emoji = emoji,
                                label = label,
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .padding(end = 14.dp, bottom = 22.dp)
                            )
                        }
                    } else {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = Color.Black.copy(alpha = 0.55f),
                            border = BorderStroke(1.dp, SurfaceWhite.copy(alpha = 0.25f)),
                            modifier = Modifier
                                .align(Alignment.BottomCenter)
                                .padding(bottom = 14.dp)
                        ) {
                            Text(
                                text = "Detecção automática via Cloudflare Vision + ResNet-50",
                                style = MaterialTheme.typography.labelSmall,
                                color = SurfaceWhite.copy(alpha = 0.85f),
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }

            // 3. Bottom Controls: 4 Quick Actions + Shutter Row + Bottom Nav Bar
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                captureError?.let { err ->
                    Surface(
                        color = Color.Black.copy(alpha = 0.78f),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.padding(horizontal = 20.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = err,
                            color = SurfaceWhite,
                            style = MaterialTheme.typography.bodySmall,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                        )
                    }
                }

                // 4 Circular Buttons: Galeria | Dicas | Informações | Histórico
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 24.dp),
                    horizontalArrangement = Arrangement.SpaceEvenly
                ) {
                    ScannerQuickCircleAction(
                        icon = Icons.Filled.PhotoLibrary,
                        label = "Galeria",
                        onClick = {
                            photoPickerLauncher.launch(
                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                            )
                        },
                        modifier = Modifier.testTag("camera_gallery_button")
                    )
                    ScannerQuickCircleAction(
                        icon = Icons.Filled.Lightbulb,
                        label = "Dicas",
                        onClick = { showTipsDialog = true },
                        modifier = Modifier.testTag("camera_tips_button")
                    )
                    ScannerQuickCircleAction(
                        icon = Icons.Filled.Info,
                        label = "Informações",
                        onClick = { showInfoDialog = true },
                        modifier = Modifier.testTag("camera_info_button")
                    )
                    ScannerQuickCircleAction(
                        icon = Icons.Filled.History,
                        label = "Histórico",
                        onClick = onNavigateToHistory,
                        modifier = Modifier.testTag("camera_history_quick_button")
                    )
                }

                Spacer(modifier = Modifier.height(14.dp))

                // Shutter Row: Nutrição • | Big Camera Shutter | Análise •
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 20.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceEvenly
                ) {
                    Surface(
                        onClick = onNavigateToFoodDb,
                        shape = RoundedCornerShape(14.dp),
                        color = SurfaceWhite.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, SurfaceWhite.copy(alpha = 0.25f)),
                        modifier = Modifier.testTag("camera_nutrition_pill")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Restaurant,
                                contentDescription = null,
                                tint = ScannerLaserGreen,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Nutrição",
                                style = MaterialTheme.typography.labelMedium,
                                color = SurfaceWhite
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .clip(CircleShape)
                                    .background(ScannerLaserGreen)
                            )
                        }
                    }

                    // Prominent White + Green Shutter Button
                    Surface(
                        onClick = {
                            if (hasCameraPermission) {
                                val file = File(context.cacheDir, "food_scan_${System.currentTimeMillis()}.jpg")
                                val outputOptions = ImageCapture.OutputFileOptions.Builder(file).build()
                                imageCapture.takePicture(
                                    outputOptions,
                                    ContextCompat.getMainExecutor(context),
                                    object : ImageCapture.OnImageSavedCallback {
                                        override fun onImageSaved(outputFileResults: ImageCapture.OutputFileResults) {
                                            onPhotoCaptured(Uri.fromFile(file))
                                            onBack()
                                        }

                                        override fun onError(exception: ImageCaptureException) {
                                            captureError = "Erro ao capturar foto: ${exception.message}"
                                        }
                                    }
                                )
                            } else {
                                photoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                            }
                        },
                        shape = CircleShape,
                        color = SurfaceWhite,
                        modifier = Modifier
                            .size(72.dp)
                            .border(4.dp, ScannerFrameGreen, CircleShape)
                            .testTag("shutter_capture_button")
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Icon(
                                imageVector = Icons.Filled.CameraAlt,
                                contentDescription = "Tirar foto do alimento",
                                tint = PositiveGreen,
                                modifier = Modifier.size(30.dp)
                            )
                        }
                    }

                    Surface(
                        onClick = onNavigateToChatAi,
                        shape = RoundedCornerShape(14.dp),
                        color = SurfaceWhite.copy(alpha = 0.14f),
                        border = BorderStroke(1.dp, SurfaceWhite.copy(alpha = 0.25f)),
                        modifier = Modifier.testTag("camera_analysis_pill")
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Filled.BarChart,
                                contentDescription = null,
                                tint = SurfaceWhite,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Análise",
                                style = MaterialTheme.typography.labelMedium,
                                color = SurfaceWhite
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .clip(CircleShape)
                                    .background(ScannerLaserGreen)
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                // Bottom Bar matching image_a3e3d447.png: Escanear | Histórico | Perfil
                Surface(
                    color = Color.Black.copy(alpha = 0.72f),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceEvenly,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .clickable {}
                                .padding(horizontal = 18.dp, vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.QrCodeScanner,
                                contentDescription = "Escanear",
                                tint = ScannerLaserGreen,
                                modifier = Modifier.size(22.dp)
                            )
                            Text(
                                text = "Escanear",
                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                color = ScannerLaserGreen
                            )
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onNavigateToHistory() }
                                .padding(horizontal = 18.dp, vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.History,
                                contentDescription = "Histórico",
                                tint = SurfaceWhite.copy(alpha = 0.8f),
                                modifier = Modifier.size(22.dp)
                            )
                            Text(
                                text = "Histórico",
                                style = MaterialTheme.typography.labelSmall,
                                color = SurfaceWhite.copy(alpha = 0.8f)
                            )
                        }

                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            modifier = Modifier
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { onNavigateToProfile() }
                                .padding(horizontal = 18.dp, vertical = 4.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Filled.Person,
                                contentDescription = "Perfil",
                                tint = SurfaceWhite.copy(alpha = 0.8f),
                                modifier = Modifier.size(22.dp)
                            )
                            Text(
                                text = "Perfil",
                                style = MaterialTheme.typography.labelSmall,
                                color = SurfaceWhite.copy(alpha = 0.8f)
                            )
                        }
                    }
                }
            }
        }
    }

    if (showTipsDialog) {
        AlertDialog(
            onDismissRequest = { showTipsDialog = false },
            title = { Text("Dicas de escaneamento") },
            text = {
                Text(
                    "Centralize o prato ou a tabela nutricional dentro da moldura verde, mantenha boa iluminação e evite sombras fortes. A IA identifica os ingredientes automaticamente e busca avaliações reais da comunidade."
                )
            },
            confirmButton = {
                TextButton(onClick = { showTipsDialog = false }) { Text("Entendi") }
            }
        )
    }

    if (showInfoDialog) {
        AlertDialog(
            onDismissRequest = { showInfoDialog = false },
            title = { Text("Motores de Reconhecimento e Dados") },
            text = {
                Text(
                    "O scanner usa Cloudflare Workers AI (@cf/microsoft/resnet-50 e @cf/meta/llama-3.2-11b-vision-instruct) integrado às bases abertas Open Food Facts e USDA FoodData Central."
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        showInfoDialog = false
                        onNavigateToFoodDb()
                    }
                ) {
                    Text("Consultar Bases")
                }
            },
            dismissButton = {
                TextButton(onClick = { showInfoDialog = false }) { Text("Fechar") }
            }
        )
    }
}

@Composable
private fun LiveIngredientPill(
    emoji: String,
    label: String,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(50),
        color = Color.Black.copy(alpha = 0.62f),
        border = BorderStroke(1.dp, SurfaceWhite.copy(alpha = 0.35f)),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(text = emoji, fontSize = 14.sp)
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                color = SurfaceWhite,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun ScannerQuickCircleAction(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .clickable { onClick() }
            .padding(horizontal = 6.dp, vertical = 4.dp)
    ) {
        Box(
            modifier = Modifier
                .size(46.dp)
                .clip(CircleShape)
                .background(SurfaceWhite.copy(alpha = 0.16f)),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = SurfaceWhite,
                modifier = Modifier.size(22.dp)
            )
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = SurfaceWhite
        )
    }
}
