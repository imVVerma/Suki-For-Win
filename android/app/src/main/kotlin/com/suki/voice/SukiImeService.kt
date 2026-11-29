package com.suki.voice

import android.content.Context
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.View
import android.view.inputmethod.InputMethodManager
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.platform.ComposeView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.setViewTreeLifecycleOwner
import androidx.lifecycle.setViewTreeViewModelStoreOwner
import androidx.savedstate.SavedStateRegistry
import androidx.savedstate.SavedStateRegistryController
import androidx.savedstate.SavedStateRegistryOwner
import androidx.savedstate.setViewTreeSavedStateRegistryOwner
import com.suki.voice.api.GroqClient
import com.suki.voice.audio.AudioRecorder
import com.suki.voice.data.PreferencesManager
import com.suki.voice.ui.KeyboardState
import com.suki.voice.ui.SukiKeyboardView
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class SukiImeService : InputMethodService(), LifecycleOwner, ViewModelStoreOwner, SavedStateRegistryOwner {

    private val lifecycleRegistry = LifecycleRegistry(this)
    private val savedStateRegistryController = SavedStateRegistryController.create(this)
    private val store = ViewModelStore()

    override val lifecycle: Lifecycle get() = lifecycleRegistry
    override val savedStateRegistry: SavedStateRegistry get() = savedStateRegistryController.savedStateRegistry
    override val viewModelStore: ViewModelStore get() = store

    private val recorder = AudioRecorder()
    private val groqClient = GroqClient()
    private lateinit var prefs: PreferencesManager

    private val keyboardState = mutableStateOf<KeyboardState>(KeyboardState.Idle)
    private val serviceScope = CoroutineScope(Dispatchers.Main)
    private var timerJob: Job? = null
    private var recordingStartTime = 0L
    @Volatile
    private var latestAmplitude = 0f

    override fun onCreate() {
        super.onCreate()
        savedStateRegistryController.performRestore(null)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_CREATE)
        prefs = PreferencesManager(this)
    }

    override fun onCreateInputView(): View {
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_START)
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_RESUME)

        return ComposeView(this).apply {
            setViewTreeLifecycleOwner(this@SukiImeService)
            setViewTreeViewModelStoreOwner(this@SukiImeService)
            setViewTreeSavedStateRegistryOwner(this@SukiImeService)
            setContent {
                SukiKeyboardView(
                    state = keyboardState.value,
                    onMicClick = { handleMicToggle() },
                    onSwitchKeyboard = { switchToOtherKeyboard() },
                    onBackspace = { handleBackspace() }
                )
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        store.clear()
        lifecycleRegistry.handleLifecycleEvent(Lifecycle.Event.ON_DESTROY)
    }

    private fun handleMicToggle() {
        vibrateFeedback()
        if (recorder.isRecording) {
            stopRecordingAndTranscribe()
        } else {
            startRecording()
        }
    }

    private fun startRecording() {
        val apiKey = prefs.getApiKey()
        if (apiKey.isBlank()) {
            keyboardState.value = KeyboardState.Error("Set your Groq API key in Suki Settings first")
            return
        }

        recordingStartTime = System.currentTimeMillis()
        latestAmplitude = 0f
        keyboardState.value = KeyboardState.Recording(amplitude = 0f, durationSeconds = 0)

        // Ticker on Main dispatcher running every 100ms
        timerJob = serviceScope.launch {
            while (isActive) {
                delay(100)
                val elapsedSec = ((System.currentTimeMillis() - recordingStartTime) / 1000).toInt()
                val current = keyboardState.value
                if (current is KeyboardState.Recording) {
                    keyboardState.value = current.copy(
                        amplitude = latestAmplitude,
                        durationSeconds = elapsedSec
                    )
                }
            }
        }

        recorder.startRecording(
            onAmplitude = { amp ->
                latestAmplitude = amp
            },
            onAutoStop = {
                serviceScope.launch {
                    stopRecordingAndTranscribe()
                }
            },
            onError = { err ->
                serviceScope.launch {
                    timerJob?.cancel()
                    keyboardState.value = KeyboardState.Error(err)
                }
            }
        )
    }

    private fun stopRecordingAndTranscribe() {
        timerJob?.cancel()
        timerJob = null

        val pcmData = recorder.stopRecording()
        if (pcmData.isEmpty()) {
            keyboardState.value = KeyboardState.Error("No audio captured")
            serviceScope.launch {
                delay(1500)
                keyboardState.value = KeyboardState.Idle
            }
            return
        }

        val wavBytes = recorder.captureWav(pcmData)
        keyboardState.value = KeyboardState.Processing

        serviceScope.launch {
            val apiKey = prefs.getApiKey()
            val customVocab = prefs.getCustomVocab()
            val stylePreset = prefs.getStylePreset()

            // 1. Whisper Transcription
            val transcribeResult = groqClient.transcribe(apiKey, wavBytes)
            transcribeResult.fold(
                onSuccess = { rawTranscript ->
                    if (rawTranscript.isBlank()) {
                        keyboardState.value = KeyboardState.Error("No speech detected")
                        delay(1500)
                        keyboardState.value = KeyboardState.Idle
                        return@launch
                    }

                    // 2. Llama 3 Polish
                    val polishResult = groqClient.polish(apiKey, rawTranscript, customVocab, stylePreset)
                    val finalOutput = polishResult.getOrDefault(rawTranscript)

                    // 3. Inject text directly at cursor position
                    withContext(Dispatchers.Main) {
                        currentInputConnection?.commitText(finalOutput, 1)
                        vibrateFeedback()
                        keyboardState.value = KeyboardState.Idle
                    }
                },
                onFailure = { error ->
                    keyboardState.value = KeyboardState.Error(error.message ?: "Transcription failed")
                    delay(3000)
                    keyboardState.value = KeyboardState.Idle
                }
            )
        }
    }

    private fun handleBackspace() {
        currentInputConnection?.deleteSurroundingText(1, 0)
    }

    private fun switchToOtherKeyboard() {
        val imm = getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
        try {
            imm.showInputMethodPicker()
        } catch (_: Exception) {}
    }

    private fun vibrateFeedback() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vibratorManager = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                vibratorManager.defaultVibrator.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK))
            } else {
                @Suppress("DEPRECATION")
                val vibrator = getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createOneShot(35, VibrationEffect.DEFAULT_AMPLITUDE))
                } else {
                    @Suppress("DEPRECATION")
                    vibrator.vibrate(35)
                }
            }
        } catch (_: Exception) {}
    }
}
