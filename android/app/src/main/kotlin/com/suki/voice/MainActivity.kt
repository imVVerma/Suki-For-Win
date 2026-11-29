package com.suki.voice

import android.Manifest
import android.app.Activity
import android.app.KeyguardManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationDrawerItemDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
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
import com.suki.voice.data.DictationHistoryItem
import com.suki.voice.data.HistoryDatabase
import com.suki.voice.data.PreferencesManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.util.concurrent.TimeUnit

enum class AppNavScreen(val title: String, val icon: String) {
    DASHBOARD("Dashboard", "🏠"),
    HISTORY("History", "📜"),
    DICTIONARY("Dictionary", "📖"),
    PERSONAS("Styles & Personas", "🎭"),
    INSIGHTS("Insights & Analytics", "📊"),
    SETTINGS("Settings & Security", "⚙️")
}

// Color Palette Theme
data class SukiPalette(
    val bg: Color,
    val card: Color,
    val surface: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val gold: Color,
    val terracotta: Color,
    val border: Color
)

val DarkPalette = SukiPalette(
    bg = Color(0xFF171512),
    card = Color(0xFF231F1A),
    surface = Color(0xFF2B2620),
    textPrimary = Color(0xFFF2E9DA),
    textSecondary = Color(0xFFA6998A),
    gold = Color(0xFFD6AB68),
    terracotta = Color(0xFFA9492C),
    border = Color(0xFF3B332A)
)

val LightPalette = SukiPalette(
    bg = Color(0xFFFAF7F2),
    card = Color(0xFFFFFFFF),
    surface = Color(0xFFF2EDE4),
    textPrimary = Color(0xFF1F1B16),
    textSecondary = Color(0xFF756A5C),
    gold = Color(0xFFB8860B),
    terracotta = Color(0xFFB84A28),
    border = Color(0xFFE2DACF)
)

class MainActivity : ComponentActivity() {

    private lateinit var prefs: PreferencesManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        try {
            prefs = PreferencesManager(applicationContext)
        } catch (t: Throwable) {
            prefs = PreferencesManager(this)
        }
        enableEdgeToEdge()

        setContent {
            SukiMainApp(prefs)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SukiMainApp(prefs: PreferencesManager) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val historyDb = remember { HistoryDatabase(context) }

    // Theme state
    val systemDark = isSystemInDarkTheme()
    var themeSetting by remember { mutableStateOf(prefs.getTheme()) }
    val isDark = when (themeSetting) {
        "light" -> false
        "dark" -> true
        else -> systemDark
    }
    val palette = if (isDark) DarkPalette else LightPalette

    // Navigation state
    val drawerState = rememberDrawerState(initialValue = DrawerValue.Closed)
    var currentScreen by remember { mutableStateOf(AppNavScreen.DASHBOARD) }

    // Security Unlock State for API Key & Sensitive Settings
    var isVaultUnlocked by remember { mutableStateOf(false) }

    val authLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            isVaultUnlocked = true
            Toast.makeText(context, "Settings Vault Unlocked", Toast.LENGTH_SHORT).show()
        }
    }

    fun requestUnlock() {
        val km = context.getSystemService(Context.KEYGUARD_SERVICE) as? KeyguardManager
        if (km != null && km.isDeviceSecure) {
            val intent = km.createConfirmDeviceCredentialIntent("Unlock Suki Settings", "Authenticate using device PIN, password or fingerprint")
            if (intent != null) {
                authLauncher.launch(intent)
            } else {
                isVaultUnlocked = true
            }
        } else {
            // No device security set up, allow direct unlock
            isVaultUnlocked = true
        }
    }

    // Material Theme Wrapper
    val colorScheme = if (isDark) {
        darkColorScheme(
            background = palette.bg,
            surface = palette.card,
            primary = palette.gold
        )
    } else {
        lightColorScheme(
            background = palette.bg,
            surface = palette.card,
            primary = palette.gold
        )
    }

    MaterialTheme(colorScheme = colorScheme) {
        ModalNavigationDrawer(
            drawerState = drawerState,
            drawerContent = {
                ModalDrawerSheet(
                    drawerContainerColor = palette.card,
                    modifier = Modifier.width(300.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(palette.surface)
                            .padding(24.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(palette.gold),
                                contentAlignment = Alignment.Center
                            ) {
                                Text("S", color = palette.bg, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column {
                                Text("Suki Voice", color = palette.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                                Text("Voice Intelligence", color = palette.textSecondary, fontSize = 12.sp)
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    AppNavScreen.values().forEach { screen ->
                        NavigationDrawerItem(
                            icon = { Text(screen.icon, fontSize = 18.sp) },
                            label = { Text(screen.title, color = palette.textPrimary, fontWeight = FontWeight.Medium) },
                            selected = currentScreen == screen,
                            onClick = {
                                currentScreen = screen
                                scope.launch { drawerState.close() }
                            },
                            colors = NavigationDrawerItemDefaults.colors(
                                selectedContainerColor = palette.gold.copy(alpha = 0.15f),
                                unselectedContainerColor = Color.Transparent
                            ),
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 2.dp)
                        )
                    }

                    Spacer(modifier = Modifier.weight(1f))

                    // Bottom Drawer actions
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(16.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        TextButton(onClick = {
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://github.com/imVVerma/Suki-For-Win/issues"))
                            context.startActivity(intent)
                        }) {
                            Text("🐛 Report an Issue", color = palette.terracotta, fontSize = 12.sp)
                        }

                        Text("v0.1.0", color = palette.textSecondary, fontSize = 11.sp)
                    }
                }
            }
        ) {
            Scaffold(
                containerColor = palette.bg,
                topBar = {
                    TopAppBar(
                        title = {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(currentScreen.title, color = palette.textPrimary, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                            }
                        },
                        navigationIcon = {
                            Box(
                                modifier = Modifier
                                    .padding(start = 12.dp)
                                    .size(40.dp)
                                    .clip(CircleShape)
                                    .clickable { scope.launch { drawerState.open() } },
                                contentAlignment = Alignment.Center
                            ) {
                                Text("☰", fontSize = 20.sp, color = palette.textPrimary)
                            }
                        },
                        actions = {
                            // Quick Theme Toggle Button
                            Box(
                                modifier = Modifier
                                    .padding(end = 12.dp)
                                    .size(36.dp)
                                    .clip(CircleShape)
                                    .background(palette.surface)
                                    .clickable {
                                        val next = if (isDark) "light" else "dark"
                                        themeSetting = next
                                        prefs.setTheme(next)
                                    },
                                contentAlignment = Alignment.Center
                            ) {
                                Text(if (isDark) "☀️" else "🌙", fontSize = 16.sp)
                            }
                        },
                        colors = TopAppBarDefaults.topAppBarColors(containerColor = palette.bg)
                    )
                }
            ) { innerPadding ->
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(innerPadding)
                ) {
                    when (currentScreen) {
                        AppNavScreen.DASHBOARD -> DashboardScreen(prefs, historyDb, palette)
                        AppNavScreen.HISTORY -> HistoryScreen(historyDb, palette)
                        AppNavScreen.DICTIONARY -> DictionaryScreen(prefs, palette)
                        AppNavScreen.PERSONAS -> PersonasScreen(prefs, palette)
                        AppNavScreen.INSIGHTS -> InsightsScreen(historyDb, prefs, palette)
                        AppNavScreen.SETTINGS -> SettingsScreen(
                            prefs = prefs,
                            palette = palette,
                            isVaultUnlocked = isVaultUnlocked,
                            onRequestUnlock = { requestUnlock() }
                        )
                    }
                }
            }
        }
    }
}

// -----------------------------------------------------------------------------
// 1. DASHBOARD SCREEN
// -----------------------------------------------------------------------------
@Composable
fun DashboardScreen(prefs: PreferencesManager, historyDb: HistoryDatabase, palette: SukiPalette) {
    val context = LocalContext.current
    var testInputText by remember { mutableStateOf("") }

    var isKeyboardEnabled by remember { mutableStateOf(false) }
    var hasMicPermission by remember {
        mutableStateOf(ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED)
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted -> hasMicPermission = granted }

    fun checkKeyboard(): Boolean {
        return try {
            val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
            val list = imm?.enabledInputMethodList ?: emptyList()
            list.any { it.packageName == context.packageName }
        } catch (_: Exception) { false }
    }

    LaunchedEffect(Unit) {
        isKeyboardEnabled = checkKeyboard()
    }

    val weeklyWords = remember { historyDb.getWeeklyWordCount() }
    val weeklyGoal = remember { prefs.getWeeklyGoalWords() }
    val progress = (weeklyWords.toFloat() / weeklyGoal.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Setup Checklist Card
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Setup Checklist", color = palette.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("1. Enable Suki Keyboard", color = palette.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        Text(if (isKeyboardEnabled) "✓ Active in system settings" else "Not enabled yet", color = if (isKeyboardEnabled) Color(0xFF81C784) else palette.textSecondary, fontSize = 11.sp)
                    }
                    Button(
                        onClick = { context.startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS)) },
                        colors = ButtonDefaults.buttonColors(containerColor = if (isKeyboardEnabled) palette.surface else palette.gold)
                    ) {
                        Text(if (isKeyboardEnabled) "Done" else "Enable", color = if (isKeyboardEnabled) Color(0xFF81C784) else palette.bg, fontSize = 12.sp)
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("2. Microphone Permission", color = palette.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                        Text(if (hasMicPermission) "✓ Permission granted" else "Required for voice dictation", color = if (hasMicPermission) Color(0xFF81C784) else palette.textSecondary, fontSize = 11.sp)
                    }
                    Button(
                        onClick = { permissionLauncher.launch(Manifest.permission.RECORD_AUDIO) },
                        colors = ButtonDefaults.buttonColors(containerColor = if (hasMicPermission) palette.surface else palette.gold)
                    ) {
                        Text(if (hasMicPermission) "Granted" else "Allow", color = if (hasMicPermission) Color(0xFF81C784) else palette.bg, fontSize = 12.sp)
                    }
                }
            }
        }

        // Weekly Activity Progress Bar
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Weekly Speaking Target", color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                    Text("$weeklyWords / $weeklyGoal words", color = palette.gold, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }

                LinearProgressIndicator(
                    progress = progress,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(4.dp)),
                    color = palette.gold,
                    trackColor = palette.surface
                )

                Text("${(progress * 100).toInt()}% completed this week", color = palette.textSecondary, fontSize = 11.sp)
            }
        }

        // Live Test Field
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Live Dictation Test Field", color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Text("Tap below to summon Suki Keyboard and test voice dictation:", color = palette.textSecondary, fontSize = 11.sp)

                OutlinedTextField(
                    value = testInputText,
                    onValueChange = { testInputText = it },
                    placeholder = { Text("Dictated words will appear here...", color = palette.textSecondary) },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(110.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = palette.textPrimary,
                        unfocusedTextColor = palette.textPrimary,
                        focusedBorderColor = palette.gold,
                        unfocusedBorderColor = palette.border
                    )
                )
            }
        }
    }
}

// -----------------------------------------------------------------------------
// 2. HISTORY SCREEN
// -----------------------------------------------------------------------------
@Composable
fun HistoryScreen(historyDb: HistoryDatabase, palette: SukiPalette) {
    val context = LocalContext.current
    var historyItems by remember { mutableStateOf(listOf<DictationHistoryItem>()) }

    fun refresh() {
        historyItems = historyDb.getAllDictations()
    }

    LaunchedEffect(Unit) { refresh() }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Transcription History (${historyItems.size})", color = palette.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            if (historyItems.isNotEmpty()) {
                TextButton(onClick = {
                    historyDb.clearAll()
                    refresh()
                    Toast.makeText(context, "History cleared", Toast.LENGTH_SHORT).show()
                }) {
                    Text("Clear All", color = palette.terracotta, fontSize = 12.sp)
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        if (historyItems.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("📜", fontSize = 42.sp)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("No dictations recorded yet", color = palette.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Medium)
                    Text("Use Suki Keyboard in any app to see history here.", color = palette.textSecondary, fontSize = 12.sp)
                }
            }
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(historyItems, key = { it.id }) { item ->
                    Card(
                        colors = CardDefaults.cardColors(containerColor = palette.card),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(item.timestamp, color = palette.gold, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text("${item.durationSec}s • ${item.wordCount} words", color = palette.textSecondary, fontSize = 11.sp)
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        "⌫",
                                        color = palette.terracotta,
                                        fontSize = 14.sp,
                                        modifier = Modifier.clickable {
                                            historyDb.deleteDictation(item.id)
                                            refresh()
                                        }
                                    )
                                }
                            }

                            Text(item.polishedText, color = palette.textPrimary, fontSize = 14.sp)

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("[${item.stylePreset}]", color = palette.textSecondary, fontSize = 10.sp)

                                Text(
                                    "Copy",
                                    color = palette.gold,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                    modifier = Modifier.clickable {
                                        val cb = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                                        cb.setPrimaryClip(ClipData.newPlainText("Suki Dictation", item.polishedText))
                                        Toast.makeText(context, "Copied to clipboard", Toast.LENGTH_SHORT).show()
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

// -----------------------------------------------------------------------------
// 3. DICTIONARY SCREEN
// -----------------------------------------------------------------------------
@Composable
fun DictionaryScreen(prefs: PreferencesManager, palette: SukiPalette) {
    var vocabText by remember { mutableStateOf(prefs.getCustomVocab()) }
    var newTermInput by remember { mutableStateOf("") }

    val terms = remember(vocabText) {
        vocabText.split(",")
            .map { it.trim() }
            .filter { it.isNotBlank() }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Custom Vocabulary & Dictionary", color = palette.textPrimary, fontSize = 15.sp, fontWeight = FontWeight.Bold)
                Text("Add uncommon acronyms, technical terms, or names that Whisper should recognize accurately.", color = palette.textSecondary, fontSize = 12.sp)

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    OutlinedTextField(
                        value = newTermInput,
                        onValueChange = { newTermInput = it },
                        placeholder = { Text("e.g. Kubernetes, Groq, Vaibhav", color = palette.textSecondary) },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = palette.textPrimary,
                            unfocusedTextColor = palette.textPrimary,
                            focusedBorderColor = palette.gold,
                            unfocusedBorderColor = palette.border
                        )
                    )

                    Button(
                        onClick = {
                            val term = newTermInput.trim()
                            if (term.isNotBlank() && !terms.contains(term)) {
                                val updated = (terms + term).joinToString(", ")
                                vocabText = updated
                                prefs.setCustomVocab(updated)
                                newTermInput = ""
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = palette.gold)
                    ) {
                        Text("Add", color = palette.bg, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Active terms list
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("Saved Dictionary Terms (${terms.size})", color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)

                if (terms.isEmpty()) {
                    Text("No custom words saved yet.", color = palette.textSecondary, fontSize = 12.sp)
                } else {
                    for (term in terms) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(palette.surface, RoundedCornerShape(8.dp))
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(term, color = palette.textPrimary, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                            Text(
                                "✕",
                                color = palette.terracotta,
                                fontSize = 14.sp,
                                modifier = Modifier.clickable {
                                    val updated = terms.filter { it != term }.joinToString(", ")
                                    vocabText = updated
                                    prefs.setCustomVocab(updated)
                                }
                            )
                        }
                    }
                }
            }
        }
    }
}

// -----------------------------------------------------------------------------
// 4. PERSONAS & STYLE SCREEN
// -----------------------------------------------------------------------------
@Composable
fun PersonasScreen(prefs: PreferencesManager, palette: SukiPalette) {
    var selectedPreset by remember { mutableStateOf(prefs.getStylePreset()) }

    val personas = listOf(
        Triple("casual", "Personal / Casual", "Conversational, natural phrasing with contractions. Perfect for WhatsApp, Telegram, or personal notes."),
        Triple("professional", "Work / Professional", "Structured, formal, and authoritative phrasing suitable for Slack, Teams, and work documents."),
        Triple("email", "Email & Correspondence", "Clear, polite paragraphs with salutations, professional flow, and clean bulleting."),
        Triple("markdown", "Technical & Markdown", "Strictly preserves code snippets, technical jargon, function names, and markdown structure.")
    )

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Tone & Style Personas", color = palette.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        Text("Select how Suki should refine and format your raw speech before typing:", color = palette.textSecondary, fontSize = 12.sp)

        personas.forEach { (key, title, desc) ->
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = if (selectedPreset == key) palette.gold.copy(alpha = 0.12f) else palette.card
                ),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                        selectedPreset = key
                        prefs.setStylePreset(key)
                    }
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.Top
                ) {
                    RadioButton(
                        selected = selectedPreset == key,
                        onClick = {
                            selectedPreset = key
                            prefs.setStylePreset(key)
                        },
                        colors = RadioButtonDefaults.colors(selectedColor = palette.gold)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Column {
                        Text(title, color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(desc, color = palette.textSecondary, fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

// -----------------------------------------------------------------------------
// 5. INSIGHTS & ANALYTICS SCREEN
// -----------------------------------------------------------------------------
@Composable
fun InsightsScreen(historyDb: HistoryDatabase, prefs: PreferencesManager, palette: SukiPalette) {
    val totalWords = remember { historyDb.getTotalWordCount() }
    val totalSeconds = remember { historyDb.getTotalDurationSec() }
    val weeklyWords = remember { historyDb.getWeeklyWordCount() }
    val weeklyGoal = remember { prefs.getWeeklyGoalWords() }
    val progress = (weeklyWords.toFloat() / weeklyGoal.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)

    val averageWpm = if (totalSeconds > 0) {
        ((totalWords.toFloat() / totalSeconds.toFloat()) * 60f).toInt()
    } else 0

    val installDays = remember {
        val days = (System.currentTimeMillis() - prefs.getFirstInstalledTime()) / (1000 * 60 * 60 * 24L)
        days.coerceAtLeast(1)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Productivity & Analytics", color = palette.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)

        // Stat Cards Grid
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Card(
                colors = CardDefaults.cardColors(containerColor = palette.card),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.weight(1f)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Total Words", color = palette.textSecondary, fontSize = 11.sp)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("$totalWords", color = palette.gold, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                    Text("spoken so far", color = palette.textSecondary, fontSize = 10.sp)
                }
            }

            Card(
                colors = CardDefaults.cardColors(containerColor = palette.card),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.weight(1f)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Average Speed", color = palette.textSecondary, fontSize = 11.sp)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("$averageWpm WPM", color = palette.gold, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                    Text("speaking pace", color = palette.textSecondary, fontSize = 10.sp)
                }
            }
        }

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Card(
                colors = CardDefaults.cardColors(containerColor = palette.card),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.weight(1f)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Speaking Time", color = palette.textSecondary, fontSize = 11.sp)
                    Spacer(modifier = Modifier.height(4.dp))
                    val mins = totalSeconds / 60
                    val secs = totalSeconds % 60
                    Text("${mins}m ${secs}s", color = palette.textPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text("total recorded", color = palette.textSecondary, fontSize = 10.sp)
                }
            }

            Card(
                colors = CardDefaults.cardColors(containerColor = palette.card),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.weight(1f)
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text("Days Active", color = palette.textSecondary, fontSize = 11.sp)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("$installDays days", color = palette.textPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text("using Suki Voice", color = palette.textSecondary, fontSize = 10.sp)
                }
            }
        }

        // Weekly Usage Card
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("This Week's Progress", color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                LinearProgressIndicator(
                    progress = progress,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(RoundedCornerShape(4.dp)),
                    color = palette.gold,
                    trackColor = palette.surface
                )
                Text("$weeklyWords of $weeklyGoal words target (${(progress * 100).toInt()}%)", color = palette.textSecondary, fontSize = 12.sp)
            }
        }
    }
}

// -----------------------------------------------------------------------------
// 6. SETTINGS & SECURITY SCREEN
// -----------------------------------------------------------------------------
@Composable
fun SettingsScreen(
    prefs: PreferencesManager,
    palette: SukiPalette,
    isVaultUnlocked: Boolean,
    onRequestUnlock: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var apiKey by remember { mutableStateOf(prefs.getApiKey()) }
    var showApiKey by remember { mutableStateOf(false) }
    var isTestingKey by remember { mutableStateOf(false) }
    var keyTestResult by remember { mutableStateOf<String?>(null) }
    var isKeyValid by remember { mutableStateOf(false) }

    var selectedLang by remember { mutableStateOf(prefs.getLanguage()) }
    var selectedRetention by remember { mutableStateOf(prefs.getRetentionPolicy()) }
    var flowBubbleEnabled by remember { mutableStateOf(prefs.isFlowBubbleEnabled()) }
    var themePref by remember { mutableStateOf(prefs.getTheme()) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Settings & Security", color = palette.textPrimary, fontSize = 16.sp, fontWeight = FontWeight.Bold)

        // 🔒 Biometric / Device PIN Vault for Groq API Key
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("🔒", fontSize = 16.sp)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Groq API Key Vault", color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                    }

                    if (isVaultUnlocked) {
                        Text("✓ Unlocked", color = Color(0xFF81C784), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                }

                if (!isVaultUnlocked) {
                    Text("Your API key is locked for privacy. Authenticate with your phone passcode or fingerprint to view or modify it.", color = palette.textSecondary, fontSize = 12.sp)

                    Button(
                        onClick = onRequestUnlock,
                        colors = ButtonDefaults.buttonColors(containerColor = palette.gold),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Unlock with Phone Passcode / Biometrics", color = palette.bg, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    }
                } else {
                    OutlinedTextField(
                        value = apiKey,
                        onValueChange = {
                            apiKey = it
                            prefs.setApiKey(it)
                            keyTestResult = null
                        },
                        placeholder = { Text("gsk_...", color = palette.textSecondary) },
                        visualTransformation = if (showApiKey) VisualTransformation.None else PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedTextColor = palette.textPrimary,
                            unfocusedTextColor = palette.textPrimary,
                            focusedBorderColor = palette.gold,
                            unfocusedBorderColor = palette.border
                        )
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Button(
                            onClick = { showApiKey = !showApiKey },
                            colors = ButtonDefaults.buttonColors(containerColor = palette.surface)
                        ) {
                            Text(if (showApiKey) "Hide" else "Show", color = palette.textPrimary, fontSize = 12.sp)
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
                            colors = ButtonDefaults.buttonColors(containerColor = palette.gold)
                        ) {
                            if (isTestingKey) {
                                CircularProgressIndicator(modifier = Modifier.size(14.dp), color = palette.bg, strokeWidth = 2.dp)
                            } else {
                                Text("Test Key", color = palette.bg, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }

                    if (keyTestResult != null) {
                        Text(
                            text = keyTestResult!!,
                            color = if (isKeyValid) Color(0xFF81C784) else palette.terracotta,
                            fontSize = 12.sp
                        )
                    }
                }
            }
        }

        // Language Preferences
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Spoken Language", color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)

                val langs = listOf(
                    "auto" to "🌐 Auto-Detect Language",
                    "en" to "🇺🇸 English (Pinned)",
                    "hi" to "🇮🇳 Hindi & Hinglish"
                )

                langs.forEach { (code, label) ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                selectedLang = code
                                prefs.setLanguage(code)
                            }
                    ) {
                        RadioButton(
                            selected = selectedLang == code,
                            onClick = {
                                selectedLang = code
                                prefs.setLanguage(code)
                            },
                            colors = RadioButtonDefaults.colors(selectedColor = palette.gold)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(label, color = palette.textPrimary, fontSize = 13.sp)
                    }
                }
            }
        }

        // Data Retention Settings
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Data Retention Policy", color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Text("Control whether transcription text is stored locally on this phone:", color = palette.textSecondary, fontSize = 12.sp)

                val policies = listOf(
                    "forever" to "Keep History Indefinitely",
                    "24h" to "Auto-Delete History After 24 Hours",
                    "never" to "Never Store (Zero-Disk / RAM Only)"
                )

                policies.forEach { (key, label) ->
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                selectedRetention = key
                                prefs.setRetentionPolicy(key)
                            }
                    ) {
                        RadioButton(
                            selected = selectedRetention == key,
                            onClick = {
                                selectedRetention = key
                                prefs.setRetentionPolicy(key)
                            },
                            colors = RadioButtonDefaults.colors(selectedColor = palette.gold)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(label, color = palette.textPrimary, fontSize = 13.sp)
                    }
                }
            }
        }

        // Flow Bubble & UI toggles
        Card(
            colors = CardDefaults.cardColors(containerColor = palette.card),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Flow Dictation Indicator", color = palette.textPrimary, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                        Text("Show active wave & status feedback while recording", color = palette.textSecondary, fontSize = 11.sp)
                    }

                    Switch(
                        checked = flowBubbleEnabled,
                        onCheckedChange = {
                            flowBubbleEnabled = it
                            prefs.setFlowBubbleEnabled(it)
                        },
                        colors = SwitchDefaults.colors(checkedThumbColor = palette.gold, checkedTrackColor = palette.gold.copy(alpha = 0.5f))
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
