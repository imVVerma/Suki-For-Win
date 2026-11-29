package com.suki.voice

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.suki.voice.data.PreferencesManager
import com.suki.voice.ui.ColorAccentGold
import com.suki.voice.ui.ColorCardBg
import com.suki.voice.ui.ColorObsidianBg
import com.suki.voice.ui.ColorTextPrimary
import com.suki.voice.ui.ColorTextSecondary
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit

class MainActivity : ComponentActivity() {

    private lateinit var prefs: PreferencesManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = PreferencesManager(applicationContext)
        enableEdgeToEdge()

        setContent {
            SukiCompanionScreen(prefs)
        }
    }
}

@Composable
fun SukiCompanionScreen(prefs: PreferencesManager) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var apiKey by remember { mutableStateOf(prefs.getApiKey()) }
    var customVocab by remember { mutableStateOf(prefs.getCustomVocab()) }
    var selectedPreset by remember { mutableStateOf(prefs.getStylePreset()) }
    var showApiKey by remember { mutableStateOf(false) }

    var isTestingKey by remember { mutableStateOf(false) }
    var keyTestResult by remember { mutableStateOf<String?>(null) }
    var isKeyValid by remember { mutableStateOf(false) }

    var testInputText by remember { mutableStateOf("") }

    // Check system keyboard state
    var isKeyboardEnabled by remember { mutableStateOf(false) }
    var hasMicPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasMicPermission = granted
    }

    fun checkKeyboardEnabled(): Boolean {
        return try {
            val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            val enabledMethods = imm?.enabledInputMethodList ?: emptyList()
            val myPackage = context.packageName
            enabledMethods.any { it.packageName == myPackage }
        } catch (_: Exception) {
            false
        }
    }

    LaunchedEffect(Unit) {
        isKeyboardEnabled = checkKeyboardEnabled()
    }

    Scaffold(
        containerColor = ColorObsidianBg
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(20.dp)
        ) {
            // Header
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(top = 10.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(ColorAccentGold),
                    contentAlignment = Alignment.Center
                ) {
                    Text("S", color = ColorObsidianBg, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text("Suki Voice Keyboard", color = ColorTextPrimary, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text("Fast, private voice dictation for Android", color = ColorTextSecondary, fontSize = 12.sp)
                }
            }

            // Onboarding Steps Card
            Card(
                colors = CardDefaults.cardColors(containerColor = ColorCardBg),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    Text("Setup Checklist", color = ColorTextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)

                    // Step 1: Enable Keyboard
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("1. Enable Suki Keyboard", color = ColorTextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                            Text(if (isKeyboardEnabled) "Enabled in settings" else "Not enabled yet", color = if (isKeyboardEnabled) Color(0xFF81C784) else ColorTextSecondary, fontSize = 11.sp)
                        }
                        Button(
                            onClick = {
                                context.startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = if (isKeyboardEnabled) Color(0xFF2E382E) else ColorAccentGold)
                        ) {
                            Text(if (isKeyboardEnabled) "Done" else "Enable", color = if (isKeyboardEnabled) Color(0xFF81C784) else ColorObsidianBg, fontSize = 12.sp)
                        }
                    }

                    // Step 2: Microphone Permission
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("2. Microphone Access", color = ColorTextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                            Text(if (hasMicPermission) "Permission granted" else "Required for dictation", color = if (hasMicPermission) Color(0xFF81C784) else ColorTextSecondary, fontSize = 11.sp)
                        }
                        Button(
                            onClick = {
                                permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = if (hasMicPermission) Color(0xFF2E382E) else ColorAccentGold)
                        ) {
                            Text(if (hasMicPermission) "Granted" else "Allow", color = if (hasMicPermission) Color(0xFF81C784) else ColorObsidianBg, fontSize = 12.sp)
                        }
                    }
                }
            }

            // BYOK Credentials Card
            Card(
                colors = CardDefaults.cardColors(containerColor = ColorCardBg),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Groq API Key (BYOK)", color = ColorTextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    Text("Your key is stored strictly on-device in Android Keystore (AES-256).", color = ColorTextSecondary, fontSize = 11.sp)

                    OutlinedTextField(
                        value = apiKey,
                        onValueChange = {
                            apiKey = it
                            prefs.setApiKey(it)
                            keyTestResult = null
                        },
                        placeholder = { Text("gsk_...", color = ColorTextSecondary) },
                        visualTransformation = if (showApiKey) VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = ColorTextPrimary,
                            unfocusedTextColor = ColorTextPrimary,
                            focusedBorderColor = ColorAccentGold,
                            unfocusedBorderColor = Color(0xFF40382F)
                        )
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Button(
                            onClick = { showApiKey = !showApiKey },
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF332D26))
                        ) {
                            Text(if (showApiKey) "Hide" else "Show", color = ColorTextPrimary, fontSize = 12.sp)
                        }

                        Button(
                            onClick = {
                                isTestingKey = true
                                keyTestResult = null
                                scope.launch {
                                    val result = testGroqApiKey(apiKey)
                                    isTestingKey = false
                                    isKeyValid = result.first
                                    keyTestResult = result.second
                                }
                            },
                            enabled = apiKey.isNotBlank() && !isTestingKey,
                            colors = ButtonDefaults.buttonColors(containerColor = ColorAccentGold)
                        ) {
                            if (isTestingKey) {
                                CircularProgressIndicator(modifier = Modifier.size(14.dp), color = ColorObsidianBg, strokeWidth = 2.dp)
                            } else {
                                Text("Test Key", color = ColorObsidianBg, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }

                    if (keyTestResult != null) {
                        Text(
                            text = keyTestResult!!,
                            color = if (isKeyValid) Color(0xFF81C784) else Color(0xFFE57373),
                            fontSize = 12.sp
                        )
                    }
                }
            }

            // Style & Tone Card
            Card(
                colors = CardDefaults.cardColors(containerColor = ColorCardBg),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text("Tone & Style Preset", color = ColorTextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)

                    val presets = listOf("casual" to "Casual (Chat & Messaging)", "professional" to "Professional (Work & Email)", "markdown" to "Technical (Markdown & Code)")
                    presets.forEach { (key, label) ->
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            RadioButton(
                                selected = selectedPreset == key,
                                onClick = {
                                    selectedPreset = key
                                    prefs.setStylePreset(key)
                                },
                                colors = RadioButtonDefaults.colors(selectedColor = ColorAccentGold, unselectedColor = Color(0xFF554A3E))
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(label, color = ColorTextPrimary, fontSize = 13.sp)
                        }
                    }

                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Custom Vocabulary", color = ColorTextPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                    OutlinedTextField(
                        value = customVocab,
                        onValueChange = {
                            customVocab = it
                            prefs.setCustomVocab(it)
                        },
                        placeholder = { Text("Comma-separated names, tech jargon, terms", color = ColorTextSecondary) },
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = ColorTextPrimary,
                            unfocusedTextColor = ColorTextPrimary,
                            focusedBorderColor = ColorAccentGold,
                            unfocusedBorderColor = Color(0xFF40382F)
                        )
                    )
                }
            }

            // Interactive Live Test Field
            Card(
                colors = CardDefaults.cardColors(containerColor = ColorCardBg),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Live Test Field", color = ColorTextPrimary, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    Text("Tap below to open your keyboard, switch to Suki Voice, and dictate test text:", color = ColorTextSecondary, fontSize = 11.sp)

                    OutlinedTextField(
                        value = testInputText,
                        onValueChange = { testInputText = it },
                        placeholder = { Text("Dictated words will appear here...", color = ColorTextSecondary) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(100.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = ColorTextPrimary,
                            unfocusedTextColor = ColorTextPrimary,
                            focusedBorderColor = ColorAccentGold,
                            unfocusedBorderColor = Color(0xFF40382F)
                        )
                    )
                }
            }
        }
    }
}

suspend fun testGroqApiKey(apiKey: String): Pair<Boolean, String> = withContext(Dispatchers.IO) {
    val client = OkHttpClient.Builder().connectTimeout(10, TimeUnit.SECONDS).build()
    val request = Request.Builder()
        .url("https://api.groq.com/openai/v1/models")
        .header("Authorization", "Bearer $apiKey")
        .get()
        .build()

    try {
        client.newCall(request).execute().use { response ->
            if (response.isSuccessful) {
                Pair(true, "✓ Connected to Groq successfully")
            } else {
                Pair(false, "API test failed (${response.code})")
            }
        }
    } catch (e: Exception) {
        Pair(false, "Connection error: ${e.message}")
    }
}
