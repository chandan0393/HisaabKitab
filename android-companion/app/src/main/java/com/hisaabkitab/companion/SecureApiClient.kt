package com.hisaabkitab.companion

import org.json.JSONObject
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object SecureApiClient {
    fun sendTransaction(
        endpoint: String,
        bearerToken: String,
        payload: DetectedTransactionPayload
    ): Result<Int> {
        return runCatching {
            val url = URL(endpoint)
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 8000
                readTimeout = 8000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Authorization", "Bearer $bearerToken")
            }

            val body = JSONObject().apply {
                put("platform", payload.platform)
                put("sourceApp", payload.sourceApp)
                put("rawText", payload.rawText)
                put("amount", payload.amount)
                put("type", payload.type)
                put("externalRef", payload.externalRef)
                put("timestamp", payload.timestamp)
            }

            OutputStreamWriter(conn.outputStream).use { writer ->
                writer.write(body.toString())
                writer.flush()
            }

            val code = conn.responseCode
            conn.disconnect()
            code
        }
    }
}
