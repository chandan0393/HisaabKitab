package com.hisaabkitab.companion

import java.time.Instant

data class DetectedTransactionPayload(
    val platform: String = "android",
    val sourceApp: String,
    val rawText: String,
    val amount: Double,
    val type: String,
    val externalRef: String?,
    val timestamp: String
)

object TransactionParser {
    private val otpRegex = Regex(
        "\\b(otp|one time password|verification code|login code|do not share|upi pin|mpin|cvv)\\b",
        RegexOption.IGNORE_CASE
    )
    private val amountRegex = Regex(
        "(?:₹|rs\\.?|inr)\\s*([\\d,]+(?:\\.\\d{1,2})?)",
        RegexOption.IGNORE_CASE
    )
    private val refRegex = Regex(
        "\\b(?:upi\\s*ref(?:\\s*no\\.?)?|utr|ref(?:\\s*no\\.?)?)[:.\\s#-]*([A-Za-z0-9]{8,22})",
        RegexOption.IGNORE_CASE
    )
    private val incomeRegex = Regex(
        "\\b(credited|received|deposited|salary|cashback|refund)\\b",
        RegexOption.IGNORE_CASE
    )
    private val expenseRegex = Regex(
        "\\b(debited|paid|sent|spent|purchase|withdrawn)\\b",
        RegexOption.IGNORE_CASE
    )

    fun isOtpOrSecurityMessage(text: String): Boolean {
        return otpRegex.containsMatchIn(text) && !expenseRegex.containsMatchIn(text)
    }

    fun scrub(text: String): String {
        return text
            .replace(Regex("\\b(otp|pin|mpin|cvv)\\s*[:=-]?\\s*\\d{3,8}\\b", RegexOption.IGNORE_CASE), "$1 [REDACTED]")
            .replace(Regex("\\b\\d{12,16}\\b")) { m -> "XXXX${m.value.takeLast(4)}" }
            .take(280)
    }

    fun parse(rawText: String, sourceApp: String): DetectedTransactionPayload? {
        val match = amountRegex.find(rawText) ?: return null
        val amount = match.groupValues[1].replace(",", "").toDoubleOrNull() ?: return null
        if (amount <= 0.0) return null

        val isIncome = incomeRegex.containsMatchIn(rawText) && !expenseRegex.containsMatchIn(rawText)
        val ref = refRegex.find(rawText)?.groupValues?.getOrNull(1)

        return DetectedTransactionPayload(
            sourceApp = sourceApp,
            rawText = scrub(rawText),
            amount = amount,
            type = if (isIncome) "income" else "expense",
            externalRef = ref,
            timestamp = Instant.now().toString()
        )
    }
}
