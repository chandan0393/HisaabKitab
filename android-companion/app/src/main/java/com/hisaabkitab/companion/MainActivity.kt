package com.hisaabkitab.companion

import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = getSharedPreferences("hisaabkitab_prefs", MODE_PRIVATE)

        setContent {
            var serverUrl by remember { mutableStateOf(prefs.getString("server_url", "https://your-app.vercel.app") ?: "") }
            var token by remember { mutableStateOf(prefs.getString("pairing_token", "") ?: "") }
            var saved by remember { mutableStateOf(false) }

            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        verticalArrangement = Arrangement.spacedBy(16.dp)
                    ) {
                        Text("HisaabKitab Companion", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            "Automatically detects GPay, PhonePe, Paytm, BHIM & bank payment notifications on your Android device and sends sanitized transaction drafts to your HisaabKitab web app.",
                            style = MaterialTheme.typography.bodyMedium
                        )
                        OutlinedTextField(
                            value = serverUrl,
                            onValueChange = { serverUrl = it; saved = false },
                            label = { Text("HisaabKitab Web App URL") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = token,
                            onValueChange = { token = it; saved = false },
                            label = { Text("Device Pairing Token (from Settings)") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        Button(
                            onClick = {
                                prefs.edit()
                                    .putString("server_url", serverUrl.trim())
                                    .putString("pairing_token", token.trim())
                                    .apply()
                                saved = true
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(if (saved) "Saved!" else "Save Pairing Configuration")
                        }
                        OutlinedButton(
                            onClick = {
                                startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Grant Notification Access Permission")
                        }
                        Text(
                            "Privacy Guarantee: OTPs, PINs, CVVs, and banking passwords are ignored on-device and never transmitted or stored.",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        }
    }
}
