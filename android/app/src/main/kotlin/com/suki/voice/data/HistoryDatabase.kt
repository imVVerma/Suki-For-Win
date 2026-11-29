package com.suki.voice.data

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class DictationHistoryItem(
    val id: Long,
    val timestamp: String,
    val rawText: String,
    val polishedText: String,
    val durationSec: Int,
    val wordCount: Int,
    val stylePreset: String,
    val appContext: String,
    val createdAt: Long
)

class HistoryDatabase(context: Context) : SQLiteOpenHelper(context, DATABASE_NAME, null, DATABASE_VERSION) {

    companion object {
        const val DATABASE_NAME = "suki_voice_history.db"
        const val DATABASE_VERSION = 1
        const val TABLE_HISTORY = "history"

        const val COL_ID = "id"
        const val COL_TIMESTAMP = "timestamp"
        const val COL_RAW_TEXT = "raw_text"
        const val COL_POLISHED_TEXT = "polished_text"
        const val COL_DURATION_SEC = "duration_sec"
        const val COL_WORD_COUNT = "word_count"
        const val COL_STYLE_PRESET = "style_preset"
        const val COL_APP_CONTEXT = "app_context"
        const val COL_CREATED_AT = "created_at"
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE $TABLE_HISTORY (
                $COL_ID INTEGER PRIMARY KEY AUTOINCREMENT,
                $COL_TIMESTAMP TEXT NOT NULL,
                $COL_RAW_TEXT TEXT NOT NULL,
                $COL_POLISHED_TEXT TEXT NOT NULL,
                $COL_DURATION_SEC INTEGER NOT NULL,
                $COL_WORD_COUNT INTEGER NOT NULL,
                $COL_STYLE_PRESET TEXT NOT NULL,
                $COL_APP_CONTEXT TEXT NOT NULL,
                $COL_CREATED_AT INTEGER NOT NULL
            )
            """.trimIndent()
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        db.execSQL("DROP TABLE IF EXISTS $TABLE_HISTORY")
        onCreate(db)
    }

    fun insertDictation(
        rawText: String,
        polishedText: String,
        durationSec: Int,
        stylePreset: String = "casual",
        appContext: String = "Mobile"
    ): Long {
        val db = writableDatabase
        val now = System.currentTimeMillis()
        val dateStr = SimpleDateFormat("MMM d, h:mm a", Locale.getDefault()).format(Date(now))
        val words = polishedText.trim().split("\\s+".toRegex()).filter { it.isNotBlank() }.size

        val values = ContentValues().apply {
            put(COL_TIMESTAMP, dateStr)
            put(COL_RAW_TEXT, rawText)
            put(COL_POLISHED_TEXT, polishedText)
            put(COL_DURATION_SEC, durationSec)
            put(COL_WORD_COUNT, words)
            put(COL_STYLE_PRESET, stylePreset)
            put(COL_APP_CONTEXT, appContext)
            put(COL_CREATED_AT, now)
        }

        return db.insert(TABLE_HISTORY, null, values)
    }

    fun getAllDictations(): List<DictationHistoryItem> {
        val list = mutableListOf<DictationHistoryItem>()
        val db = readableDatabase
        val cursor = db.rawQuery("SELECT * FROM $TABLE_HISTORY ORDER BY $COL_CREATED_AT DESC", null)
        cursor.use {
            while (it.moveToNext()) {
                list.add(
                    DictationHistoryItem(
                        id = it.getLong(it.getColumnIndexOrThrow(COL_ID)),
                        timestamp = it.getString(it.getColumnIndexOrThrow(COL_TIMESTAMP)),
                        rawText = it.getString(it.getColumnIndexOrThrow(COL_RAW_TEXT)),
                        polishedText = it.getString(it.getColumnIndexOrThrow(COL_POLISHED_TEXT)),
                        durationSec = it.getInt(it.getColumnIndexOrThrow(COL_DURATION_SEC)),
                        wordCount = it.getInt(it.getColumnIndexOrThrow(COL_WORD_COUNT)),
                        stylePreset = it.getString(it.getColumnIndexOrThrow(COL_STYLE_PRESET)),
                        appContext = it.getString(it.getColumnIndexOrThrow(COL_APP_CONTEXT)),
                        createdAt = it.getLong(it.getColumnIndexOrThrow(COL_CREATED_AT))
                    )
                )
            }
        }
        return list
    }

    fun deleteDictation(id: Long) {
        val db = writableDatabase
        db.delete(TABLE_HISTORY, "$COL_ID = ?", arrayOf(id.toString()))
    }

    fun clearAll() {
        val db = writableDatabase
        db.delete(TABLE_HISTORY, null, null)
    }

    fun pruneOlderThan(maxAgeMs: Long) {
        val cutoff = System.currentTimeMillis() - maxAgeMs
        val db = writableDatabase
        db.delete(TABLE_HISTORY, "$COL_CREATED_AT < ?", arrayOf(cutoff.toString()))
    }

    fun getTotalWordCount(): Int {
        val db = readableDatabase
        val cursor = db.rawQuery("SELECT SUM($COL_WORD_COUNT) FROM $TABLE_HISTORY", null)
        return cursor.use {
            if (it.moveToFirst()) it.getInt(0) else 0
        }
    }

    fun getTotalDurationSec(): Long {
        val db = readableDatabase
        val cursor = db.rawQuery("SELECT SUM($COL_DURATION_SEC) FROM $TABLE_HISTORY", null)
        return cursor.use {
            if (it.moveToFirst()) it.getLong(0) else 0L
        }
    }

    fun getWeeklyWordCount(): Int {
        val oneWeekAgo = System.currentTimeMillis() - (7 * 24 * 60 * 60 * 1000L)
        val db = readableDatabase
        val cursor = db.rawQuery(
            "SELECT SUM($COL_WORD_COUNT) FROM $TABLE_HISTORY WHERE $COL_CREATED_AT >= ?",
            arrayOf(oneWeekAgo.toString())
        )
        return cursor.use {
            if (it.moveToFirst()) it.getInt(0) else 0
        }
    }
}
