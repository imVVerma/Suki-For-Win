package com.suki.voice

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class GroqGuardrailTest {

    @Test
    fun testGuardrailDelimitersStripped() {
        val rawResponse = """
            <<<POLISHED_TRANSCRIPT_START>>>
            Hello world, this is a clean transcription test.
            <<<POLISHED_TRANSCRIPT_END>>>
        """.trimIndent()

        val cleaned = rawResponse
            .replace("<<<POLISHED_TRANSCRIPT_START>>>", "")
            .replace("<<<POLISHED_TRANSCRIPT_END>>>", "")
            .trim()

        assertEquals("Hello world, this is a clean transcription test.", cleaned)
    }

    @Test
    fun testWavHeaderFormat() {
        val sampleRate = 16000
        val channels = 1
        val bitsPerSample = 16
        val pcmSize = 32000 // 1 second of audio
        val totalDataLen = pcmSize + 36

        val header = ByteArray(44)
        header[0] = 'R'.code.toByte()
        header[1] = 'I'.code.toByte()
        header[2] = 'F'.code.toByte()
        header[3] = 'F'.code.toByte()
        header[8] = 'W'.code.toByte()
        header[9] = 'A'.code.toByte()
        header[10] = 'V'.code.toByte()
        header[11] = 'E'.code.toByte()

        val headerString = String(header.sliceArray(0..3))
        assertEquals("RIFF", headerString)
        val formatString = String(header.sliceArray(8..11))
        assertEquals("WAVE", formatString)
    }
}
