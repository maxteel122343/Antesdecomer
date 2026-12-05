package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val AppLightColorScheme = lightColorScheme(
    primary = PositiveGreen,
    onPrimary = SurfaceWhite,
    primaryContainer = PositiveGreenSoft,
    onPrimaryContainer = PositiveGreenDark,
    secondary = AlertAmber,
    onSecondary = InkPrimary,
    secondaryContainer = AlertAmberSoft,
    onSecondaryContainer = AlertAmberDark,
    error = CriticalRed,
    onError = SurfaceWhite,
    errorContainer = CriticalRedSoft,
    onErrorContainer = CriticalRedDark,
    background = SurfaceWhite,
    onBackground = InkPrimary,
    surface = SurfaceWhite,
    onSurface = InkPrimary,
    surfaceVariant = BackgroundOffWhite,
    onSurfaceVariant = InkSecondary,
    outline = HairlineGray
)

@Composable
fun EscanearAlimentoTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = AppLightColorScheme,
        typography = AppTypography,
        content = content
    )
}
