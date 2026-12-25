import SwiftUI
import WebKit
import LocalAuthentication

struct ContentView: View {
    @EnvironmentObject var store: AppConfigStore
    @State private var unlocked = false
    @State private var selectedTab = 0

    var body: some View {
        Group {
            if store.faceIDEnabled && !unlocked {
                LockView(onUnlock: authenticateWithBiometrics)
                    .onAppear(perform: authenticateWithBiometrics)
            } else {
                TabView(selection: $selectedTab) {
                    WebAppView(urlString: store.serverURL)
                        .ignoresSafeArea(edges: .bottom)
                        .tabItem { Label("HisaabKitab", systemImage: "house.fill") }
                        .tag(0)

                    QuickDetectView()
                        .tabItem { Label("Detect SMS", systemImage: "doc.on.clipboard.fill") }
                        .tag(1)

                    NativeSettingsView()
                        .tabItem { Label("iOS Setup", systemImage: "gearshape.fill") }
                        .tag(2)
                }
                .tint(Color(red: 0.39, green: 0.4, blue: 0.95))
            }
        }
    }

    private func authenticateWithBiometrics() {
        let context = LAContext()
        var error: NSError?
        if context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) {
            context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Unlock HisaabKitab") { success, _ in
                DispatchQueue.main.async {
                    if success { unlocked = true }
                }
            }
        } else {
            unlocked = true
        }
    }
}

struct LockView: View {
    let onUnlock: () -> Void
    var body: some View {
        VStack(spacing: 20) {
            Image(systemName: "faceid")
                .font(.system(size: 56))
                .foregroundStyle(.indigo)
            Text("HisaabKitab Locked")
                .font(.title2.bold())
            Button("Unlock with Face ID", action: onUnlock)
                .buttonStyle(.borderedProminent)
                .tint(.indigo)
        }
        .padding()
    }
}

struct WebAppView: UIViewRepresentable {
    let urlString: String
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        let web = WKWebView(frame: .zero, configuration: config)
        web.scrollView.bounces = true
        web.allowsBackForwardNavigationGestures = true
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.03, green: 0.04, blue: 0.08, alpha: 1)
        if let url = URL(string: urlString) { web.load(URLRequest(url: url)) }
        return web
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

struct QuickDetectView: View {
    @EnvironmentObject var store: AppConfigStore
    @State private var smsText = ""
    @State private var statusMessage = ""
    @State private var isSending = false

    var body: some View {
        NavigationStack {
            Form {
                Section("Paste Payment SMS / UPI Alert") {
                    TextEditor(text: $smsText)
                        .frame(minHeight: 110)
                    Button("Paste from Clipboard") {
                        smsText = UIPasteboard.general.string ?? ""
                    }
                }
                Section {
                    Button {
                        Task { await send() }
                    } label: {
                        HStack {
                            Spacer()
                            Text(isSending ? "Detecting..." : "Detect & Sync to HisaabKitab")
                                .bold()
                            Spacer()
                        }
                    }
                    .disabled(smsText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || isSending)
                }
                if !statusMessage.isEmpty {
                    Section("Result") { Text(statusMessage) }
                }
                Section("Privacy") {
                    Text("OTPs, PINs, CVVs, and banking passwords are ignored on-device and never transmitted.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("Smart Detect")
        }
    }

    private func send() async {
        isSending = true
        defer { isSending = false }
        guard let parsed = TransactionParser.parse(smsText, sourceApp: "iPhone Clipboard") else {
            statusMessage = "No valid amount found (or message skipped as OTP/security alert)."
            return
        }
        do {
            let code = try await ApiClient.sendTransaction(serverURL: store.serverURL, token: store.pairingToken, payload: parsed)
            statusMessage = (200...299).contains(code)
                ? "Synced ₹\(Int(parsed.amount)) (\(parsed.type))!"
                : "Server responded HTTP \(code). Check URL & token."
            if (200...299).contains(code) { smsText = "" }
        } catch {
            statusMessage = "Sync failed: \(error.localizedDescription)"
        }
    }
}

struct NativeSettingsView: View {
    @EnvironmentObject var store: AppConfigStore
    var body: some View {
        NavigationStack {
            Form {
                Section("Web App Connection") {
                    TextField("Server URL (HTTPS recommended)", text: $store.serverURL)
                        .keyboardType(.URL)
                        .autocorrectionDisabled()
                        .textInputAutocapitalization(.never)
                    SecureField("Device Pairing Token", text: $store.pairingToken)
                }
                Section("Security") {
                    Toggle("Lock with Face ID / Passcode", isOn: $store.faceIDEnabled)
                }
                Section("Automatic Detection on iOS") {
                    Text("Use Apple Shortcuts → Automation → Transaction (Apple Pay) or Message (Bank SMS) and select \"Log Transaction to HisaabKitab\" for hands-free logging.")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .navigationTitle("iOS Setup")
        }
    }
}
