import AppIntents
import Foundation

/// Native iOS 16+ / 17+ / 18+ App Intent for Apple Shortcuts,
/// Apple Wallet / Pay Transaction Automations, Back Tap, and Action Button.
@available(iOS 16.0, *)
struct LogTransactionIntent: AppIntent {
    static var title: LocalizedStringResource = "Log Transaction to HisaabKitab"
    static var description = IntentDescription(
        "Parses a bank SMS, UPI alert, or Apple Pay text (ignoring OTPs) and sends it securely to HisaabKitab."
    )

    @Parameter(title: "Payment Message or SMS")
    var messageText: String

    @Parameter(title: "Source App", default: "Apple Pay / SMS")
    var sourceApp: String

    func perform() async throws -> some IntentResult & ProvidesDialog {
        guard let parsed = TransactionParser.parse(messageText, sourceApp: sourceApp) else {
            return .result(dialog: "No transaction amount detected (or ignored as an OTP/security message).")
        }

        let serverURL = UserDefaults.standard.string(forKey: "hk_server_url") ?? ""
        let token = KeychainHelper.read(account: "hk_pairing_token") ?? ""
        guard !serverURL.isEmpty else {
            return .result(dialog: "Open HisaabKitab iOS app first and set your server URL.")
        }

        let status = try await ApiClient.sendTransaction(serverURL: serverURL, token: token, payload: parsed)
        if (200...299).contains(status) {
            return .result(dialog: "Logged ₹\(Int(parsed.amount)) (\(parsed.type)) to HisaabKitab!")
        }
        return .result(dialog: "Could not sync transaction (HTTP \(status)). Check pairing token.")
    }
}

@available(iOS 16.0, *)
struct HisaabKitabShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: LogTransactionIntent(),
            phrases: [
                "Log expense in \(.applicationName)",
                "Track payment with \(.applicationName)"
            ],
            shortTitle: "Log Transaction",
            systemImageName: "indianrupeesign.circle.fill"
        )
    }
}
