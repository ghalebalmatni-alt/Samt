package com.ghalebalmatni.samt

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.math.min
import java.util.concurrent.Executors

@CapacitorPlugin(name = "SamtAudio")
class SamtAudioPlugin : Plugin() {
    private val audioExecutor = Executors.newSingleThreadExecutor()
    @Volatile private var activeTrack: AudioTrack? = null

    @PluginMethod
    fun playPattern(call: PluginCall) {
        val source = call.getArray("intervals")
        if (source == null || source.length() == 0) {
            call.reject("لا توجد ضربات لتشغيلها.")
            return
        }

        val intervals = IntArray(source.length()) { index ->
            source.optDouble(index, 150.0).toInt().coerceIn(70, 500)
        }
        if (intervals.sum() > 18000) {
            call.reject("الإيقاع أطول من الحد المسموح.")
            return
        }

        audioExecutor.execute {
            var track: AudioTrack? = null
            try {
                stopActiveTrack()
                val sampleRate = 22050
                val hitSamples = (sampleRate * 0.058).toInt()
                val totalSamples = intervals.sum() * sampleRate / 1000 + hitSamples
                val pcm = ShortArray(totalSamples)
                var position = 0
                for (interval in intervals) {
                    synthesizeHammer(pcm, position, sampleRate)
                    position += interval * sampleRate / 1000
                }

                track = AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build()
                    )
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .setBufferSizeInBytes(pcm.size * 2)
                    .build()

                activeTrack = track
                val written = track.write(pcm, 0, pcm.size, AudioTrack.WRITE_BLOCKING)
                if (written < 0) throw IllegalStateException("تعذرت كتابة الموجة الصوتية.")
                track.setVolume(0.88f)
                track.play()
                Thread.sleep(totalSamples * 1000L / sampleRate + 90L)
                if (track.playState == AudioTrack.PLAYSTATE_PLAYING) track.stop()
                track.release()
                activeTrack = null
                call.resolve()
            } catch (error: Exception) {
                try { track?.release() } catch (_: Exception) {}
                activeTrack = null
                call.reject("تعذر تشغيل الصوت المولّد: " + (error.message ?: "خطأ غير معروف"), error)
            }
        }
    }

    private fun stopActiveTrack() {
        val previous = activeTrack ?: return
        try {
            if (previous.playState == AudioTrack.PLAYSTATE_PLAYING) previous.stop()
            previous.release()
        } catch (_: Exception) {}
        activeTrack = null
    }

    private fun synthesizeHammer(output: ShortArray, start: Int, sampleRate: Int) {
        val length = min((sampleRate * 0.058).toInt(), output.size - start)
        for (i in 0 until length) {
            val time = i.toDouble() / sampleRate
            val body = sin(2.0 * PI * 148.0 * time) * exp(-time * 58.0)
            val knock = sin(2.0 * PI * 615.0 * time) * exp(-time * 175.0)
            val low = sin(2.0 * PI * 92.0 * time) * exp(-time * 82.0)
            val sample = (body * 0.56 + knock * 0.25 + low * 0.19) * 0.82
            output[start + i] = (sample.coerceIn(-1.0, 1.0) * 24500.0).toInt().toShort()
        }
    }
}
