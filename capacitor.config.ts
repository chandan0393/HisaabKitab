// Pre-configured Capacitor file for wrapping HisaabKitab into an App Store / TestFlight iOS binary.
// Run on macOS (or CI macOS runner):
//   npm install @capacitor/core @capacitor/cli @capacitor/ios
//   npx cap add ios && npx cap sync ios && npx cap open ios

const config = {
  appId: "com.hisaabkitab.app",
  appName: "HisaabKitab",
  webDir: "out",
  server: {
    // Point this to your deployed HTTPS Vercel URL for live cloud updates
    url: process.env.HISAABKITAB_LIVE_URL || undefined,
    cleartext: false,
  },
  ios: {
    contentInset: "automatic",
    preferredContentMode: "mobile",
    scheme: "HisaabKitab",
    backgroundColor: "#070B14",
  },
};

export default config;
