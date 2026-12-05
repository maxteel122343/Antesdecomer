package com.example.core

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/**
 * Lightweight offline ambient classical music synthesizer (soft Satie/Bach-inspired arpeggios)
 * using Android AudioTrack so background music works reliably without external media URLs.
 */
class ClassicalMusicPlayer {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var playJob: Job? = null
    private var audioTrack: AudioTrack? = null

    private val sampleRate = 22050
    // Gentle C major / A minor classical progression frequencies (Hz)
    private val arpeggioFreqs = doubleArrayOf(
        261.63, 329.63, 392.00, 523.25, 392.00, 329.63, // Cmaj
        220.00, 261.63, 329.63, 440.00, 329.63, 261.63, // Amin
        174.61, 220.00, 261.63, 349.23, 261.63, 220.00, // Fmaj
        196.00, 246.94, 293.66, 392.00, 293.66, 246.94  // Gmaj
    )

    fun start() {
        if (playJob?.isActive == true) return
        playJob = scope.launch {
            val minBufSize = AudioTrack.getMinBufferSize(
                sampleRate,
                AudioFormat.CHANNEL_OUT_MONO,
                AudioFormat.ENCODING_PCM_16BIT
            )
            val track = runCatching {
                AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build()
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build()
                    )
                    .setBufferSizeInBytes(maxOf(minBufSize, sampleRate))
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build()
            }.getOrNull() ?: return@launch

            audioTrack = track
            runCatching { track.play() }

            val noteDurationSec = 0.65
            val samplesPerNote = (sampleRate * noteDurationSec).toInt()
            val buffer = ShortArray(samplesPerNote)
            var index = 0

            while (isActive) {
                val freq = arpeggioFreqs[index % arpeggioFreqs.size]
                for (i in 0 until samplesPerNote) {
                    val t = i.toDouble() / sampleRate
                    val envelope = if (t < 0.03) t / 0.03 else exp(-3.2 * (t - 0.03))
                    val fundamental = sin(2.0 * PI * freq * t)
                    val warmHarmonic = 0.25 * sin(2.0 * PI * (freq * 2.0) * t)
                    val sample = (fundamental + warmHarmonic) * envelope * 0.14
                    buffer[i] = (sample * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
                }
                val written = runCatching { track.write(buffer, 0, buffer.size) }.getOrDefault(-1)
                if (written < 0) break
                index++
            }
            runCatching {
                track.stop()
                track.release()
            }
        }
    }

    fun stop() {
        playJob?.cancel()
        playJob = null
        runCatching {
            audioTrack?.pause()
            audioTrack?.flush()
            audioTrack?.release()
        }
        audioTrack = null
    }
}
