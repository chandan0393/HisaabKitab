package com.hisaabkitab.companion

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * Listens strictly to user-approved payment app notifications (GPay, PhonePe, Paytm, BHIM, Banks).
 * - Immediately ignores OTP, login, PIN, and promotional messages.
 * - Never reads or transmits passwords, OTPs, CVVs, or UPI PINs.
 * - Posts sanitized payment drafts to your HisaabKitab web server over HTTPS.
 */
class TransactionNotificationListenerService : NotificationListenerService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    companion object {
        val SUPPORTED_PACKAGES = mapOf(
            "com.google.android.apps.nbu.paisa.user" to "Google Pay",
            "com.phonepe.app" to "PhonePe",
            "net.one97.paytm" to "Paytm",
            "in.org.npci.upiapp" to "BHIM UPI",
            "in.amazon.mShop.android.shopping" to "Amazon Pay",
            "com.csam.icici.bank.imobile" to "ICICI iMobile",
            "com.snapwork.hdfc" to "HDFC Bank",
            "com.sbi.lotusintouch" to "SBI YONO"
        )
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val pkg = sbn?.packageName ?: return
        val sourceApp = SUPPORTED_PACKAGES[pkg] ?: return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getString(Notification.EXTRA_TITLE) ?: ""
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString() ?: ""
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString() ?: text
        val combined = "$title. $bigText".trim()
        if (combined.isBlank()) return

        // Strict privacy filter: skip OTPs & non-monetary alerts immediately on-device
        if (TransactionParser.isOtpOrSecurityMessage(combined)) return
        val draft = TransactionParser.parse(combined, sourceApp) ?: return

        val prefs = getSharedPreferences("hisaabkitab_prefs", MODE_PRIVATE)
        val serverUrl = prefs.getString("server_url", null)?.trimEnd('/') ?: return
        val pairingToken = prefs.getString("pairing_token", null) ?: return

        scope.launch {
            SecureApiClient.sendTransaction(
                endpoint = "$serverUrl/api/transactions/ingest",
                bearerToken = pairingToken,
                payload = draft
            )
        }
    }
}
