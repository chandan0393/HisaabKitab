import Foundation
import Security

enum KeychainHelper {
    static func save(_ value: String, account: String) {
        let data = Data(value.utf8)
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
        var attrs = query
        attrs[kSecValueData as String] = data
        SecItemAdd(attrs as CFDictionary, nil)
    }

    static func read(account: String) -> String? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var ref: AnyObject?
        guard SecItemCopyMatching(query as CFDictionary, &ref) == errSecSuccess,
              let data = ref as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }
}

struct ParsedTransaction: Codable {
    let platform: String
    let sourceApp: String
    let rawText: String
    let amount: Double
    let type: String
    let externalRef: String?
    let timestamp: String
}

enum TransactionParser {
    private static let otpPattern = "\\b(otp|one time password|verification code|login code|do not share|upi pin|mpin|cvv)\\b"
    private static let amountPattern = "(?:₹|rs\\.?|inr)\\s*([\\d,]+(?:\\.\\d{1,2})?)"
    private static let refPattern = "\\b(?:upi\\s*ref(?:\\s*no\\.?)?|utr|ref(?:\\s*no\\.?)?)[:.\\s#-]*([A-Za-z0-9]{8,22})"
    private static let incomePattern = "\\b(credited|received|deposited|salary|cashback|refund)\\b"
    private static let expensePattern = "\\b(debited|paid|sent|spent|purchase|withdrawn)\\b"

    static func isOTPOrSecurity(_ text: String) -> Bool {
        return matches(otpPattern, in: text) != nil && matches(expensePattern, in: text) == nil
    }

    static func scrub(_ text: String) -> String {
        var safe = text.replacingOccurrences(
            of: "\\b(otp|pin|mpin|cvv)\\s*[:=-]?\\s*\\d{3,8}\\b",
            with: "$1 [REDACTED]",
            options: [.regularExpression, .caseInsensitive]
        )
        safe = safe.replacingOccurrences(
            of: "\\b\\d{12,16}\\b",
            with: "XXXXXXXX",
            options: .regularExpression
        )
        return String(safe.prefix(280))
    }

    static func parse(_ rawText: String, sourceApp: String = "iOS App") -> ParsedTransaction? {
        guard !isOTPOrSecurity(rawText),
              let amountStr = firstGroup(amountPattern, in: rawText)?.replacingOccurrences(of: ",", with: ""),
              let amount = Double(amountStr),
              amount > 0 else { return nil }

        let isIncome = matches(incomePattern, in: rawText) != nil && matches(expensePattern, in: rawText) == nil
        let ref = firstGroup(refPattern, in: rawText)
        let iso = ISO8601DateFormatter().string(from: Date())

        return ParsedTransaction(
            platform: "ios",
            sourceApp: sourceApp,
            rawText: scrub(rawText),
            amount: amount,
            type: isIncome ? "income" : "expense",
            externalRef: ref,
            timestamp: iso
        )
    }

    private static func matches(_ pattern: String, in text: String) -> NSTextCheckingResult? {
        guard let regex = try? NSRegularExpression(pattern: pattern, options: .caseInsensitive) else { return nil }
        return regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text))
    }

    private static func firstGroup(_ pattern: String, in text: String) -> String? {
        guard let match = matches(pattern, in: text), match.numberOfRanges > 1,
              let range = Range(match.range(at: 1), in: text) else { return nil }
        return String(text[range])
    }
}

enum ApiClient {
    static func sendTransaction(serverURL: String, token: String, payload: ParsedTransaction) async throws -> Int {
        let base = serverURL.trimmingCharacters(in: CharacterSet(charactersIn: "/ "))
        guard let url = URL(string: "\(base)/api/transactions/ingest") else {
            throw URLError(.badURL)
        }
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if !token.isEmpty {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        request.httpBody = try JSONEncoder().encode(payload)
        let (_, response) = try await URLSession.shared.data(for: request)
        return (response as? HTTPURLResponse)?.statusCode ?? 0
    }
}
