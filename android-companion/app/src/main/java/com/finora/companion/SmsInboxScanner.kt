package com.finora.companion

import android.content.Context
import android.provider.Telephony

/**
 * Scans the Android SMS inbox (only after explicit user opt-in READ_SMS grant)
 * for bank/UPI debit & credit alerts since the last scan timestamp.
 * Strictly ignores OTPs, PINs, CVVs, and promotional messages on-device.
 */
object SmsInboxScanner {
    private const val PREFS_NAME = "finora_prefs"
    private const val KEY_LAST_SCAN = "last_sms_scan_ms"

    fun scanNewTransactions(context: Context, maxLookbackDays: Int = 7): List<DetectedTransactionPayload> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val fallbackSince = System.currentTimeMillis() - (maxLookbackDays * 24L * 60L * 60L * 1000L)
        val sinceMs = maxOf(prefs.getLong(KEY_LAST_SCAN, fallbackSince), fallbackSince)
        val found = mutableListOf<DetectedTransactionPayload>()

        val projection = arrayOf(
            Telephony.Sms.ADDRESS,
            Telephony.Sms.BODY,
            Telephony.Sms.DATE
        )
        val selection = "${Telephony.Sms.DATE} > ?"
        val selectionArgs = arrayOf(sinceMs.toString())

        context.contentResolver.query(
            Telephony.Sms.Inbox.CONTENT_URI,
            projection,
            selection,
            selectionArgs,
            "${Telephony.Sms.DATE} ASC"
        )?.use { cursor ->
            val addrIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.ADDRESS)
            val bodyIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.BODY)
            val dateIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.DATE)
            var newest = sinceMs

            while (cursor.moveToNext()) {
                val sender = cursor.getString(addrIdx) ?: "Bank SMS"
                val body = cursor.getString(bodyIdx) ?: continue
                val dateMs = cursor.getLong(dateIdx)
                if (dateMs > newest) newest = dateMs

                if (TransactionParser.isOtpOrSecurityMessage(body)) continue
                val parsed = TransactionParser.parse(body, sender) ?: continue
                found.add(parsed)
            }

            prefs.edit().putLong(KEY_LAST_SCAN, newest).apply()
        }

        return found
    }
}
