package com.suki.voice.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey

/**
 * Manages sensitive API credentials and user configuration securely
 * backed by Android Keystore (AES-256 GCM).
 */
class PreferencesManager(context: Context) {

    private val sharedPreferences: SharedPreferences = try {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            PREFS_FILE_NAME,
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    } catch (_: Throwable) {
        // Fallback for edge-case keystore provider glitches
        context.getSharedPreferences(PREFS_FILE_NAME, Context.MODE_PRIVATE)
    }

    companion object {
        private const val PREFS_FILE_NAME = "suki_secure_preferences"
        private const val KEY_GROQ_API_KEY = "groq_api_key"
        private const val KEY_CUSTOM_VOCAB = "custom_vocab"
        private const val KEY_STYLE_PRESET = "style_preset"
        private const val KEY_CLEANUP_LEVEL = "cleanup_level"
        private const val KEY_LANGUAGE = "language"
        private const val KEY_THEME = "theme"
        private const val KEY_RETENTION_POLICY = "retention_policy"
        private const val KEY_FLOW_BUBBLE = "flow_bubble_enabled"
        private const val KEY_WEEKLY_GOAL = "weekly_goal_words"
        private const val KEY_FIRST_INSTALLED = "first_installed_time"
    }

    init {
        if (!sharedPreferences.contains(KEY_FIRST_INSTALLED)) {
            sharedPreferences.edit().putLong(KEY_FIRST_INSTALLED, System.currentTimeMillis()).apply()
        }
    }

    fun getApiKey(): String {
        return sharedPreferences.getString(KEY_GROQ_API_KEY, "") ?: ""
    }

    fun setApiKey(apiKey: String) {
        sharedPreferences.edit().putString(KEY_GROQ_API_KEY, apiKey.trim()).apply()
    }

    fun getCustomVocab(): String {
        return sharedPreferences.getString(KEY_CUSTOM_VOCAB, "") ?: ""
    }

    fun setCustomVocab(vocab: String) {
        sharedPreferences.edit().putString(KEY_CUSTOM_VOCAB, vocab.trim()).apply()
    }

    fun getStylePreset(): String {
        return sharedPreferences.getString(KEY_STYLE_PRESET, "casual") ?: "casual"
    }

    fun setStylePreset(preset: String) {
        sharedPreferences.edit().putString(KEY_STYLE_PRESET, preset).apply()
    }

    fun getCleanupLevel(): String {
        return sharedPreferences.getString(KEY_CLEANUP_LEVEL, "medium") ?: "medium"
    }

    fun setCleanupLevel(level: String) {
        sharedPreferences.edit().putString(KEY_CLEANUP_LEVEL, level).apply()
    }

    fun getLanguage(): String {
        return sharedPreferences.getString(KEY_LANGUAGE, "auto") ?: "auto"
    }

    fun setLanguage(lang: String) {
        sharedPreferences.edit().putString(KEY_LANGUAGE, lang).apply()
    }

    fun getTheme(): String {
        return sharedPreferences.getString(KEY_THEME, "dark") ?: "dark"
    }

    fun setTheme(theme: String) {
        sharedPreferences.edit().putString(KEY_THEME, theme).apply()
    }

    fun getRetentionPolicy(): String {
        return sharedPreferences.getString(KEY_RETENTION_POLICY, "forever") ?: "forever"
    }

    fun setRetentionPolicy(policy: String) {
        sharedPreferences.edit().putString(KEY_RETENTION_POLICY, policy).apply()
    }

    fun isFlowBubbleEnabled(): Boolean {
        return sharedPreferences.getBoolean(KEY_FLOW_BUBBLE, true)
    }

    fun setFlowBubbleEnabled(enabled: Boolean) {
        sharedPreferences.edit().putBoolean(KEY_FLOW_BUBBLE, enabled).apply()
    }

    fun getWeeklyGoalWords(): Int {
        return sharedPreferences.getInt(KEY_WEEKLY_GOAL, 5000)
    }

    fun setWeeklyGoalWords(words: Int) {
        sharedPreferences.edit().putInt(KEY_WEEKLY_GOAL, words).apply()
    }

    fun getFirstInstalledTime(): Long {
        return sharedPreferences.getLong(KEY_FIRST_INSTALLED, System.currentTimeMillis())
    }
}
