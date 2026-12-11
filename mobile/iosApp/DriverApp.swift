import SwiftUI
import DriverKit

private struct DriverScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UIViewController {
        #if DEBUG && targetEnvironment(simulator)
        return DriverControllerKt.driverController(localPilot: true)
        #else
        return DriverControllerKt.driverController(localPilot: false)
        #endif
    }
    func updateUIViewController(_ controller: UIViewController, context: Context) {}
}

@main
struct ChemTrackDriverApp: App {
    var body: some Scene {
        WindowGroup { DriverScreen().ignoresSafeArea() }
    }
}
