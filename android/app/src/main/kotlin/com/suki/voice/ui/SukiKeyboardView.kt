package com.suki.voice.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

sealed class KeyboardState {
    object Idle : KeyboardState()
    data class Recording(val amplitude: Float = 0f, val durationSeconds: Int = 0) : KeyboardState()
    object Processing : KeyboardState()
    data class Error(val message: String) : KeyboardState()
}

// Warm Obsidian Palette Tokens
val ColorObsidianBg = Color(0xFF171512)
val ColorCardBg = Color(0xFF231F1A)
val ColorTextPrimary = Color(0xFFF2E9DA)
val ColorTextSecondary = Color(0xFFA6998A)
val ColorAccentGold = Color(0xFFD6AB68)
val ColorAccentTerracotta = Color(0xFFA9492C)

@Composable
fun SukiKeyboardView(
    state: KeyboardState,
    onMicClick: () -> Unit,
    onSwitchKeyboard: () -> Unit,
    onBackspace: () -> Unit,
    modifier: Modifier = Modifier,
    isDark: Boolean = true
) {
    val bg = if (isDark) ColorObsidianBg else Color(0xFFF4F0E8)
    val cardBg = if (isDark) ColorCardBg else Color(0xFFFFFFFF)
    val textPrimary = if (isDark) ColorTextPrimary else Color(0xFF1F1B16)
    val textSecondary = if (isDark) ColorTextSecondary else Color(0xFF756A5C)
    val gold = if (isDark) ColorAccentGold else Color(0xFFB8860B)
    val terracotta = if (isDark) ColorAccentTerracotta else Color(0xFFB84A28)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .height(230.dp)
            .background(bg)
            .padding(horizontal = 16.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        // Status & Waveform Header
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            contentAlignment = Alignment.Center
        ) {
            when (state) {
                is KeyboardState.Idle -> {
                    Text(
                        text = "Tap mic to dictate",
                        color = textSecondary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
                is KeyboardState.Recording -> {
                    val infiniteTransition = rememberInfiniteTransition(label = "pulse")
                    val pipAlpha by infiniteTransition.animateFloat(
                        initialValue = 0.35f,
                        targetValue = 1.0f,
                        animationSpec = infiniteRepeatable(
                            animation = tween(600, easing = LinearEasing),
                            repeatMode = RepeatMode.Reverse
                        ),
                        label = "pipAlpha"
                    )

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        // Terracotta live recording pip
                        Box(
                            modifier = Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(terracotta.copy(alpha = pipAlpha))
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = String.format(java.util.Locale.US, "%02d:%02d", state.durationSeconds / 60, state.durationSeconds % 60),
                            color = textPrimary,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold
                        )
                        Spacer(modifier = Modifier.width(16.dp))
                        // Waveform bars
                        WaveformDisplay(amplitude = state.amplitude, barColor = gold)
                    }
                }
                is KeyboardState.Processing -> {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(16.dp),
                            color = gold,
                            strokeWidth = 2.dp
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "Polishing with Groq…",
                            color = gold,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
                is KeyboardState.Error -> {
                    Text(
                        text = state.message,
                        color = Color(0xFFE57373),
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
            }
        }

        // Bottom Controls Row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(bottom = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Switch Keyboard Button
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(cardBg)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = onSwitchKeyboard
                    ),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "🌐",
                    fontSize = 18.sp
                )
            }

            // Central Mic Button
            val scale = remember { Animatable(1f) }
            val isRecording = state is KeyboardState.Recording

            LaunchedEffect(isRecording) {
                if (isRecording) {
                    scale.animateTo(
                        targetValue = 1.08f,
                        animationSpec = infiniteRepeatable(
                            animation = tween(600, easing = FastOutSlowInEasing),
                            repeatMode = RepeatMode.Reverse
                        )
                    )
                } else {
                    scale.snapTo(1f)
                }
            }

            Box(
                modifier = Modifier
                    .size(68.dp)
                    .scale(scale.value)
                    .clip(CircleShape)
                    .background(if (isRecording) terracotta else gold)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = onMicClick
                    ),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = if (isRecording) "◼" else "🎙",
                    fontSize = if (isRecording) 20.sp else 26.sp,
                    color = if (isRecording) Color.White else if (isDark) ColorObsidianBg else Color.White
                )
            }

            // Backspace Button
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(cardBg)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = onBackspace
                    ),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "⌫",
                    fontSize = 18.sp,
                    color = textPrimary
                )
            }
        }
    }
}

@Composable
fun WaveformDisplay(amplitude: Float, barColor: Color = ColorAccentGold, modifier: Modifier = Modifier) {
    Row(
        modifier = modifier,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        val bars = 5
        for (i in 0 until bars) {
            val factor = when (i) {
                0, 4 -> 0.4f
                1, 3 -> 0.7f
                else -> 1.0f
            }
            val height = (8 + (amplitude * 24 * factor)).coerceIn(6f, 32f)

            Box(
                modifier = Modifier
                    .width(3.dp)
                    .height(height.dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(barColor)
            )
        }
    }
}
