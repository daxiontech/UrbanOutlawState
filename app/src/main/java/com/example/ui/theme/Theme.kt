package com.example.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val OutlawColorScheme = darkColorScheme(
    primary = OutlawCyan,
    onPrimary = MidnightVoid,
    primaryContainer = OutlawDeepCyan,
    onPrimaryContainer = TextPrimary,
    secondary = SunsetCoral,
    onSecondary = TextPrimary,
    secondaryContainer = AsphaltElevated,
    onSecondaryContainer = SunsetAmber,
    tertiary = SunsetAmber,
    onTertiary = MidnightVoid,
    background = MidnightVoid,
    onBackground = TextPrimary,
    surface = AsphaltDark,
    onSurface = TextPrimary,
    surfaceVariant = AsphaltSurface,
    onSurfaceVariant = TextSecondary,
    outline = AsphaltBorder,
    error = SirenRed,
    onError = TextPrimary
)

val OutlawShapes = Shapes(
    small = RoundedCornerShape(6.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp)
)

@Composable
fun UrbanOutlawTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = OutlawColorScheme,
        typography = Typography,
        shapes = OutlawShapes,
        content = content
    )
}
