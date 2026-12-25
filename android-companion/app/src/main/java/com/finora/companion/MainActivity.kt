package com.finora.companion

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {
    private val smsPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { /* User chooses whether to opt in; UI triggers scan when granted */ }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = getSharedPreferences("finora_prefs", MODE_PRIVATE)

        setContent {
            var serverUrl by remember { mutableStateOf(prefs.getString("server_url", "https://your-app.vercel.app") ?: "") }
            var token by remember { mutableStateOf(prefs.getString("pairing_token", "") ?: "") }
            var status by remember { mutableStateOf("") }
            val scope = rememberCoroutineScope()

            fun scanAndSync() {
                val granted = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.READ_SMS
                ) == PackageManager.PERMISSION_GRANTED
                if (!granted) {
                    smsPermissionLauncher.launch(Manifest.permission.READ_SMS)
                    status = "Grant SMS Read permission to scan bank debit/credit messages."
                    return
                }
                status = "Scanning inbox for new transactions..."
                scope.launch {
                    val found = withContext(Dispatchers.IO) {
                        SmsInboxScanner.scanNewTransactions(this@MainActivity)
                    }
                    var sent = 0
                    val endpoint = "${serverUrl.trim().trimEnd('/')}/api/transactions/ingest"
                    for (tx in found) {
                        val res = withContext(Dispatchers.IO) {
                            SecureApiClient.sendTransaction(endpoint, token.trim(), tx)
                        }
                        if (res.isSuccess) sent++
                    }
                    status = if (found.isEmpty()) {
                        "No new bank debit/credit messages found."
                    } else {
                        "Detected ${found.size} transaction(s); synced $sent to Finora!"
                    }
                }
            }

            // Auto-scan SMS inbox on app open when already configured & permitted
            LaunchedEffect(Unit) {
                val granted = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.READ_SMS
                ) == PackageManager.PERMISSION_GRANTED
                if (granted && token.isNotBlank() && serverUrl.isNotBlank()) {
                    scanAndSync()
                }
            }

            MaterialTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Text("Finora Companion", style = MaterialTheme.typography.headlineSmall)
                        Text(
                            "Automatically reads bank debit/credit SMS & GPay/PhonePe/Paytm/BHIM notifications, ignores OTPs, and notifies you to categorize every expense in Finora.",
                            style = MaterialTheme.typography.bodyMedium
                        )
                        OutlinedTextField(
                            value = serverUrl,
                            onValueChange = { serverUrl = it },
                            label = { Text("Finora Server URL") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = token,
                            onValueChange = { token = it },
                            label = { Text("Device Pairing Token") },
                            modifier = Modifier.fillMaxWidth()
                        )
                        Button(
                            onClick = {
                                prefs.edit()
                                    .putString("server_url", serverUrl.trim())
                                    .putString("pairing_token", token.trim())
                                    .apply()
                                status = "Pairing settings saved!"
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) { Text("Save Pairing Configuration") }

                        Button(
                            onClick = { scanAndSync() },
                            modifier = Modifier.fillMaxWidth()
                        ) { Text("Scan SMS Inbox Now") }

                        OutlinedButton(
                            onClick = {
                                startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) { Text("Grant Notification Access") }

                        if (status.isNotBlank()) {
                            Text(status, style = MaterialTheme.typography.bodySmall)
                        }
                        Text(
                            "Privacy Guarantee: OTPs, PINs, CVVs, and banking passwords are ignored on-device and never transmitted.",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            }
        }
    }
}
