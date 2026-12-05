package com.example.data.remote

import com.example.core.AppConfig
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject

/**
 * Connects to Supabase Realtime Phoenix WebSocket to stream live changes
 * on `public.comments` and `public.food_scans`.
 */
class SupabaseRealtimeClient(private val okHttpClient: OkHttpClient) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var webSocket: WebSocket? = null
    private var heartbeatJob: Job? = null
    private var refCounter = 1

    private val _realtimeEvents = MutableSharedFlow<String>(extraBufferCapacity = 16)
    val realtimeEvents: SharedFlow<String> = _realtimeEvents.asSharedFlow()

    fun connect() {
        if (!AppConfig.isSupabaseConfigured) return
        if (webSocket != null) return

        val wsBase = AppConfig.supabaseUrl
            .replace("https://", "wss://")
            .replace("http://", "ws://")
        val url = "$wsBase/realtime/v1/websocket?apikey=${AppConfig.supabaseAnonKey}&vsn=1.0.0"

        val request = Request.Builder().url(url).build()
        webSocket = okHttpClient.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                val joinPayload = JSONObject().apply {
                    put("topic", "realtime:public:comments")
                    put("event", "phx_join")
                    put("payload", JSONObject().apply {
                        put("config", JSONObject().apply {
                            put("postgres_changes", org.json.JSONArray().apply {
                                put(JSONObject().apply {
                                    put("event", "INSERT")
                                    put("schema", "public")
                                    put("table", "comments")
                                })
                            })
                        })
                    })
                    put("ref", (refCounter++).toString())
                }
                webSocket.send(joinPayload.toString())
                startHeartbeat()
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                if (text.contains("\"event\":\"postgres_changes\"") || text.contains("\"event\":\"INSERT\"")) {
                    _realtimeEvents.tryEmit(text)
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                cleanup()
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                cleanup()
            }
        })
    }

    private fun startHeartbeat() {
        heartbeatJob?.cancel()
        heartbeatJob = scope.launch {
            while (isActive) {
                delay(25_000L)
                val hb = JSONObject().apply {
                    put("topic", "phoenix")
                    put("event", "heartbeat")
                    put("payload", JSONObject())
                    put("ref", (refCounter++).toString())
                }
                webSocket?.send(hb.toString())
            }
        }
    }

    private fun cleanup() {
        heartbeatJob?.cancel()
        heartbeatJob = null
        webSocket = null
    }

    fun disconnect() {
        webSocket?.close(1000, "App closed")
        cleanup()
    }
}
