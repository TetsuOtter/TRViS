#if !targetEnvironment(macCatalyst)
import XCTest
import UIKit

/// A roundtrip alone misses this regression: stale colors can match again when
/// returning to the original theme. Compare each direction with a fresh view
/// created in the destination theme, including the initially hidden panels.
final class TimetableThemeTests: BaseUITestCase {
    func testChangingToDarkMatchesFreshTimetable() throws {
        try checkThemeChange(toDark: true)
    }

    func testChangingToLightMatchesFreshTimetable() throws {
        try checkThemeChange(toDark: false)
    }

    override func tearDownWithError() throws {
        try super.tearDownWithError()
        XCUIDevice.shared.orientation = .portrait
    }

    private func openTimetable(dark: Bool) -> DTACViewHostPageObject {
        let start = StartHomePageObject(app: app, base: self)
        XCTAssertTrue(start.isDisplayed())
        start.acceptPrivacyPolicyIfNeeded()
        start.freezeClockForTesting()
        start.forceThemeForTesting(dark: dark)
        start.loadSample()
        _ = start.waitForWorkGroupList(timeout: 30)
        let dtac = start.seedHorizontalTimetableAndOpenForTesting()
        tapSeam(id: AutomationIds.DTAC.tabHako)
        dtac.waitForHakoTrain(trainNumber: "試単9091")
        dtac.selectHakoTrain(trainNumber: "試単9091")
        dtac.switchToTimetableTab()
        if UIDevice.current.userInterfaceIdiom == .phone {
            XCUIDevice.shared.orientation = .landscapeLeft
        }
        Thread.sleep(forTimeInterval: 1)
        return dtac
    }

    private func capture(_ name: String) -> Data {
        // Allow PageHeader/Remarks animations and native layout to finish.
        Thread.sleep(forTimeInterval: 1)
        let shot = XCUIScreen.main.screenshot()
        let attachment = XCTAttachment(screenshot: shot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
        return shot.pngRepresentation
    }

    private func assertMatches(_ expected: Data, _ actual: Data, name: String) throws {
        let baseline = FileManager.default.temporaryDirectory
            .appendingPathComponent("\(name)-\(UUID().uuidString).png")
        defer { try? FileManager.default.removeItem(at: baseline) }
        try expected.write(to: baseline)
        let result = ScreenshotComparer.compare(actual: actual, baselinePath: baseline, name: name)
        if let diff = result.diffData {
            let attachment = XCTAttachment(data: diff, uniformTypeIdentifier: "public.png")
            attachment.name = "\(name)-diff"
            attachment.lifetime = .keepAlways
            add(attachment)
        }
        XCTAssertTrue(result.passed, result.message)
    }

    private func checkThemeChange(toDark: Bool) throws {
        let theme = toDark ? "dark" : "light"
        let fresh = openTimetable(dark: toDark)
        let freshClosed = capture("fresh-\(theme)-closed")
        fresh.tapOpenClose()
        fresh.tapRemarksOpenClose()
        let freshOpen = capture("fresh-\(theme)-open")

        app.terminate()
        app.launch()
        let dtac = openTimetable(dark: !toDark)
        // Real AppBar toggle: E51C = moon, E518 = sun (AppBar.cs).
        app.buttons[toDark ? "\u{E51C}" : "\u{E518}"].tap()
        try assertMatches(freshClosed, capture("switched-\(theme)-closed"), name: "\(theme)-closed")
        dtac.tapOpenClose()
        dtac.tapRemarksOpenClose()
        try assertMatches(freshOpen, capture("switched-\(theme)-open"), name: "\(theme)-open")
    }
}
#endif
