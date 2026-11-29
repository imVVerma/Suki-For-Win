package com.suki.voice.audio

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs

/**
 * High-performance, zero-disk audio recorder capturing 16 kHz Mono PCM
 * and formatting directly into standard 16-bit RIFF/WAV byte arrays in memory.
 */
class AudioRecorder {

    companion object {
        const val SAMPLE_RATE = 16000
        const val CHANNEL_CONFIG = AudioFormat.CHANNEL_IN_MONO
        const val AUDIO_FORMAT = AudioFormat.ENCODING_PCM_16BIT
        const val MAX_RECORDING_MS = 5 * 60 * 1000L // 5-minute safety cutoff
    }

    private var audioRecord: AudioRecord? = null
    private var recordingJob: Job? = null
    private val scope = CoroutineScope(Dispatchers.IO)
    private val outputStream = ByteArrayOutputStream()
    private val streamLock = Any()

    @Volatile
    var isRecording = false
        private set

    @SuppressLint("MissingPermission")
    fun startRecording(
        onAmplitude: (Float) -> Unit,
        onAutoStop: () -> Unit,
        onError: (String) -> Unit
    ) {
        if (isRecording) return

        val minBufferSize = AudioRecord.getMinBufferSize(SAMPLE_RATE, CHANNEL_CONFIG, AUDIO_FORMAT)
        if (minBufferSize == AudioRecord.ERROR || minBufferSize == AudioRecord.ERROR_BAD_VALUE) {
            onError("Unsupported audio hardware configuration")
            return
        }

        val bufferSize = minBufferSize * 2

        try {
            audioRecord = AudioRecord(
                MediaRecorder.AudioSource.MIC,
                SAMPLE_RATE,
                CHANNEL_CONFIG,
                AUDIO_FORMAT,
                bufferSize
            )

            if (audioRecord?.state != AudioRecord.STATE_INITIALIZED) {
                onError("Failed to initialize microphone AudioRecord")
                return
            }

            synchronized(streamLock) {
                outputStream.reset()
            }

            audioRecord?.startRecording()
            isRecording = true
        } catch (e: Exception) {
            onError("Could not access microphone: ${e.message}")
            return
        }

        recordingJob = scope.launch {
            val audioBuffer = ByteArray(bufferSize)
            val startTime = System.currentTimeMillis()

            while (isActive && isRecording) {
                // Check 5-minute auto-cutoff
                if (System.currentTimeMillis() - startTime >= MAX_RECORDING_MS) {
                    isRecording = false
                    onAutoStop()
                    break
                }

                val readBytes = audioRecord?.read(audioBuffer, 0, audioBuffer.size) ?: 0
                if (readBytes > 0) {
                    synchronized(streamLock) {
                        outputStream.write(audioBuffer, 0, readBytes)
                    }

                    // Calculate peak normalized amplitude (0.0 to 1.0)
                    var maxAmplitude = 0
                    var i = 0
                    while (i < readBytes - 1) {
                        val sample = (audioBuffer[i + 1].toInt() shl 8) or (audioBuffer[i].toInt() and 0xFF)
                        val sampleAbs = abs(sample.toShort().toInt())
                        if (sampleAbs > maxAmplitude) {
                            maxAmplitude = sampleAbs
                        }
                        i += 2
                    }
                    val normalized = (maxAmplitude / 32767f).coerceIn(0f, 1f)
                    onAmplitude(normalized)
                }
            }
        }
    }

    /**
     * Stops audio recording and returns raw 16 kHz Mono 16-bit PCM byte array in memory.
     */
    fun stopRecording(): ByteArray {
        isRecording = false
        recordingJob?.cancel()
        recordingJob = null

        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (_: Exception) {}
        audioRecord = null

        return synchronized(streamLock) {
            outputStream.toByteArray()
        }
    }

    fun captureWav(pcmData: ByteArray): ByteArray {
        val totalAudioLen = pcmData.size.toLong()
        val totalDataLen = totalAudioLen + 36
        val channels = 1
        val byteRate = (16 * SAMPLE_RATE * channels / 8).toLong()

        val header = ByteArray(44)
        val buffer = ByteBuffer.wrap(header).order(ByteOrder.LITTLE_ENDIAN)

        // RIFF header
        buffer.put("RIFF".toByteArray())
        buffer.putInt(totalDataLen.toInt())
        buffer.put("WAVE".toByteArray())

        // fmt sub-chunk
        buffer.put("fmt ".toByteArray())
        buffer.putInt(16) // SubChunk1Size (16 for PCM)
        buffer.putShort(1.toShort()) // AudioFormat (1 for PCM)
        buffer.putShort(channels.toShort())
        buffer.putInt(SAMPLE_RATE)
        buffer.putInt(byteRate.toInt())
        buffer.putShort((channels * 2).toShort()) // BlockAlign (channels * bytes per sample)
        buffer.putShort(16.toShort()) // BitsPerSample

        // data sub-chunk
        buffer.put("data".toByteArray())
        buffer.putInt(totalAudioLen.toInt())

        val wavStream = ByteArrayOutputStream(44 + pcmData.size)
        wavStream.write(header)
        wavStream.write(pcmData)

        return wavStream.toByteArray()
    }
}
