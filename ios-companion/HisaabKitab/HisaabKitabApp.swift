import SwiftUI

@main
struct HisaabKitabApp: App {
    @StateObject private var store = AppConfigStore()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(store)
                .preferredColorScheme(.dark)
        }
    }
}

final class AppConfigStore: ObservableObject {
    @Published var serverURL: String {
        didSet { UserDefaults.standard.set(serverURL, forKey: "hk_server_url") }
    }
    @Published var faceIDEnabled: Bool {
        didSet { UserDefaults.standard.set(faceIDEnabled, forKey: "hk_faceid_enabled") }
    }
    @Published var pairingToken: String {
        didSet { KeychainHelper.save(pairingToken, account: "hk_pairing_token") }
    }

    init() {
        self.serverURL = UserDefaults.standard.string(forKey: "hk_server_url") ?? "http://192.168.0.104:3000"
        self.faceIDEnabled = UserDefaults.standard.bool(forKey: "hk_faceid_enabled")
        self.pairingToken = KeychainHelper.read(account: "hk_pairing_token") ?? ""
    }
}
