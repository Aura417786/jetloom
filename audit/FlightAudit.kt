package jetloom

import java.nio.ByteBuffer
import java.security.MessageDigest
import java.util.Base64
import java.util.HexFormat

/** Independent reader for an exported flight. No URL is opened and no score is accepted on trust. */
object FlightAudit {
    private const val frames = Flight.TICKS
    private const val packedBytes = frames / 8
    private const val maxDeltaPayload = 1 + packedBytes
    private val base64 = Base64.getUrlDecoder()
    private val canonical = Base64.getUrlEncoder().withoutPadding()
    private val clean = Regex("[a-zA-Z0-9_-]{4,364}")

    private fun crc(bytes: ByteArray): Int {
        var checksum = 0xffff
        for (v in bytes) {
            checksum = checksum xor ((v.toInt() and 255) shl 8)
            repeat(8) {
                val bits = if (checksum and 0x8000 == 0) 0 else 0x1021
                checksum = ((checksum shl 1) xor bits) and 0xffff
            }
        }
        return checksum
    }

    internal fun decode(text: String): List<Int> {
        require(text.length <= 2048)
        val code = text.substringAfter("#r=")
        require(clean.matches(code))
        val wire = base64.decode(code)
        require(canonical.encodeToString(wire) == code)
        require(wire.size in 3..(maxDeltaPayload + 2))
        val payload = wire.copyOf(wire.size - 2)
        val check = ByteBuffer.wrap(wire, payload.size, 2).short.toInt() and 0xffff
        require(crc(payload) == check)
        val edges = mutableListOf<Int>()
        when (payload[0].toInt()) {
            2 -> {
                var i = 1
                var tick = -1
                while (i < payload.size) {
                    val low = payload[i++].toInt() and 255
                    require(low != 0)
                    val delta = if (low <= 127) low else {
                        require(i < payload.size)
                        val high = payload[i++].toInt() and 255
                        require(high in 1..16)
                        high * 128 + (low and 127)
                    }
                    tick += delta
                    require(tick in 0 until frames)
                    edges.add(tick)
                }
            }
            3 -> {
                require(payload.size == maxDeltaPayload)
                var previous = -1
                var deltaSize = 1
                for (i in 0 until frames) {
                    if (payload[1 + i / 8].toInt() and (1 shl (i % 8)) == 0) continue
                    edges.add(i)
                    deltaSize += if (i - previous > 127) 2 else 1
                    previous = i
                }
                require(deltaSize > maxDeltaPayload)
            }
            else -> throw IllegalArgumentException("format")
        }
        return edges
    }

    private val gates = Course.write()

    private fun replay(edges: List<Int>): String {
        val record = ByteBuffer.allocate(frames * 5)
        var state = Flight.State(0, 0)
        var button = false
        var next = 0
        var cursor = 0
        val points = Flight.Result()
        for (i in 0 until frames) {
            if (edges.getOrNull(cursor) == i) {
                button = !button
                cursor++
            }
            state = state.advance(button)
            if (gates.getOrNull(next)?.at() == i + 1) {
                points.cross(gates[next++], state.y())
            }
            record.putShort(state.y().toShort())
            record.put(state.speed().toByte())
            record.putShort(points.points.toShort())
        }
        check(next == gates.size && cursor == edges.size)
        val digest = MessageDigest.getInstance("SHA-256").digest(record.array())
        return listOf(points.points, points.hits, points.chips, points.centers, cursor, HexFormat.of().formatHex(digest))
            .joinToString(" ")
    }

    @JvmStatic
    fun main(args: Array<String>) {
        val batch = args.size == 1 && args[0] == "--batch"
        if (!batch) {
            println("Paste a Jetloom 9 link or flight code. No network is used.")
            println("Points | Gates | Gold | Centers | Control changes | SHA-256 of all 2160 frames")
        }
        do {
            val text = readlnOrNull() ?: break
            val output = try {
                replay(decode(text.trim()))
            } catch (badInput: IllegalArgumentException) {
                "REJECT"
            }
            println(output)
        } while (batch)
    }
}
