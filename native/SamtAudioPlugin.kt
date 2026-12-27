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
import java.util.concurrent.Executors

@CapacitorPlugin(name = "SamtAudio")
class SamtAudioPlugin : Plugin() {
    private val audioExecutor = Executors.newSingleThreadExecutor()
    @Volatile private var activeTrack: AudioTrack? = null

    @PluginMethod
    fun playPattern(call: PluginCall) {
        val source = call.getArray("intervals")
        if (source == null || source.length() == 0 || source.length() > 12000) {
            call.reject("لا توجد ضربات صالحة لتشغيلها.")
            return
        }

        val intervals = IntArray(source.length()) { index ->
            source.optDouble(index, 170.0).toInt().coerceIn(70, 1000)
        }
        if (intervals.sum() > 900000) {
            call.reject("الإيقاع أطول من ربع ساعة.")
            return
        }

        audioExecutor.execute {
            var track: AudioTrack? = null
            try {
                stopActiveTrack()
                val sampleRate = 22050
                val hit = synthesizeHammer(sampleRate)
                val minBuffer = AudioTrack.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                )
                if (minBuffer <= 0) throw IllegalStateException("تعذر تهيئة مخرج الصوت.")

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
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .setBufferSizeInBytes(maxOf(minBuffer, sampleRate))
                    .build()

                activeTrack = track
                track.setVolume(0.88f)
                track.play()

                val totalFrames = intervals.sumOf { it.toLong() * sampleRate / 1000 }
                val silenceChunk = ShortArray(4096)
                for (interval in intervals) {
                    writeFully(track, hit)
                    var silenceSamples = (interval * sampleRate / 1000) - hit.size
                    while (silenceSamples > 0) {
                        val count = minOf(silenceSamples, silenceChunk.size)
                        writeFully(track, if (count == silenceChunk.size) silenceChunk else silenceChunk.copyOf(count))
                        silenceSamples -= count
                    }
                }

                val drainDeadline = System.currentTimeMillis() + 3000L
                while (track.playbackHeadPosition.toLong() < totalFrames &&
                    System.currentTimeMillis() < drainDeadline) {
                    Thread.sleep(10L)
                }
                if (track.playState == AudioTrack.PLAYSTATE_PLAYING) track.stop()
                track.release()
                activeTrack = null
                call.resolve()
            } catch (error: Exception) {
                try {
                    if (track?.playState == AudioTrack.PLAYSTATE_PLAYING) track.stop()
                    track?.release()
                } catch (_: Exception) {}
                activeTrack = null
                call.reject("تعذر تشغيل الصوت المولّد: " + (error.message ?: "خطأ غير معروف"), error)
            }
        }
    }

    private fun writeFully(track: AudioTrack, data: ShortArray) {
        var offset = 0
        while (offset < data.size) {
            val written = track.write(data, offset, data.size - offset, AudioTrack.WRITE_BLOCKING)
            if (written <= 0) throw IllegalStateException("انقطع تدفق الصوت.")
            offset += written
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

    private fun synthesizeHammer(sampleRate: Int): ShortArray {
        val length = (sampleRate * 0.058).toInt()
        val output = ShortArray(length)
        for (i in 0 until length) {
            val time = i.toDouble() / sampleRate
            val body = sin(2.0 * PI * 148.0 * time) * exp(-time * 58.0)
            val knock = sin(2.0 * PI * 615.0 * time) * exp(-time * 175.0)
            val low = sin(2.0 * PI * 92.0 * time) * exp(-time * 82.0)
            val sample = (body * 0.56 + knock * 0.25 + low * 0.19) * 0.82
            output[i] = (sample.coerceIn(-1.0, 1.0) * 24500.0).toInt().toShort()
        }
        return output
    }
}
