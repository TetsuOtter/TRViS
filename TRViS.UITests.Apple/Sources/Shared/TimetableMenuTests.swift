import XCTest
#if os(iOS)
import UIKit
#endif

final class TimetableMenuTests: BaseUITestCase {
    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testSettingsGearAndVersionOnStartAndHome() throws {
        let start = StartHomePageObject(app: app, base: self)
        XCTAssertTrue(start.isDisplayed())
        start.acceptPrivacyPolicyIfNeeded()
        start.setLanguageJapaneseForTesting()
        #if os(iOS)
        if UIDevice.current.userInterfaceIdiom == .phone {
            XCUIDevice.shared.orientation = .portrait
            expectation(for: NSPredicate { _, _ in self.app.frame.height > self.app.frame.width }, evaluatedWith: app)
            waitForExpectations(timeout: 10)
        }
        #endif
        XCTAssertTrue(app.staticTexts["StartHome.VersionLabel"].exists)
        capture("MAUI-start-settings-version")
        let shell = AppShellPageObject(app: app, base: self)
        XCTAssertTrue(shell.navigateToSettings().isDisplayed())
        _ = shell.navigateToHome()
        start.loadSample()
        _ = start.waitForWorkGroupList()
        XCTAssertTrue(app.staticTexts["StartHome.VersionLabel"].exists)
        capture("MAUI-home-settings-version")
        XCTAssertTrue(shell.navigateToSettings().isDisplayed())
        _ = shell.navigateToHome()
    }

    // Device rotation and picker wheels are iOS-specific. Settings/version above
    // also runs in the native macOS XCUITest bundle that drives Catalyst.
    #if os(iOS)
    func testPhonePortraitMenuAndReturnHome() throws {
        guard UIDevice.current.userInterfaceIdiom == .phone else { throw XCTSkip("Phone layout") }
        let start = StartHomePageObject(app: app, base: self)
        XCTAssertTrue(start.isDisplayed())
        start.acceptPrivacyPolicyIfNeeded()
        start.setLanguageJapaneseForTesting()
        start.loadSample()
        _ = start.waitForWorkGroupList()
        XCTAssertTrue(start.autoOpenForTesting().isDisplayed())
        XCUIDevice.shared.orientation = .portrait
        expectation(for: NSPredicate { _, _ in self.app.frame.height > self.app.frame.width }, evaluatedWith: app)
        waitForExpectations(timeout: 10)
        app.descendants(matching: .any)[AutomationIds.DTAC.menuButton].firstMatch.tap()
        XCTAssertTrue(app.buttons["Shell.Timetable.WorkGroup"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["Shell.Timetable.Work"].exists)
        XCTAssertTrue(app.staticTexts["試単9093"].firstMatch.exists)
        XCTAssertTrue(app.staticTexts["津(10:01) ~ 上野(10:18)"].firstMatch.exists)
        capture("MAUI-timetable-menu-portrait")
        app.buttons["Shell.Timetable.Home"].tap()
        XCTAssertTrue(app.buttons["StartHome.SettingsButton"].waitForExistence(timeout: 10))
    }

    func testMenuChangesWorkGroupWorkAndFiltersTrains() throws {
        let start = StartHomePageObject(app: app, base: self)
        XCTAssertTrue(start.isDisplayed())
        start.acceptPrivacyPolicyIfNeeded()
        start.setLanguageJapaneseForTesting()
        start.loadSample()
        _ = start.waitForWorkGroupList()
        let dtac = start.seedHorizontalTimetableAndOpenForTesting()
        XCTAssertTrue(dtac.isDisplayed())
        if UIDevice.current.userInterfaceIdiom == .phone {
            _ = dtac.switchToTimetableTab()
        }
        XCUIDevice.shared.orientation = .landscapeLeft
        let landscape = NSPredicate { _, _ in self.app.frame.width > self.app.frame.height }
        expectation(for: landscape, evaluatedWith: app)
        waitForExpectations(timeout: 10)
        app.descendants(matching: .any)[AutomationIds.DTAC.menuButton].firstMatch.tap()
        let group = app.descendants(matching: .any)["Shell.Timetable.WorkGroup"].firstMatch
        XCTAssertTrue(group.waitForExistence(timeout: 10))
        let work = app.descendants(matching: .any)["Shell.Timetable.Work"].firstMatch
        XCTAssertTrue(work.exists)
        XCTAssertEqual(work.value as? String, "Work1-1", "The picker must match the committed Work by ID, including enriched Work records.")
        let search = app.textFields["Shell.Timetable.Search"]
        XCTAssertTrue(search.exists)
        XCTAssertFalse(app.buttons["Shell.Flyout.StartHome"].exists)
        XCTAssertFalse(app.buttons["Shell.Flyout.DTAC"].exists)
        XCTAssertFalse(app.buttons["Shell.Flyout.Settings"].exists)
        XCTAssertTrue(app.staticTexts["津(10:01) ~ 上野(10:18)"].firstMatch.exists)
        capture("MAUI-timetable-menu")
        search.tap()
        search.typeText("zzzzzz")
        XCTAssertTrue(app.staticTexts["該当する列車はありません。"].waitForExistence(timeout: 5))
        search.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 6))
        search.typeText("9093")
        let train = app.staticTexts["試単9093"].firstMatch
        XCTAssertTrue(train.waitForExistence(timeout: 5))
        train.tap()
        group.tap()
        let wheel = app.pickerWheels.firstMatch
        XCTAssertTrue(wheel.waitForExistence(timeout: 5))
        wheel.adjust(toPickerWheelValue: "ハコタブ順序確認")
        app.toolbars.buttons.firstMatch.tap()
        XCTAssertEqual(group.value as? String, "ハコタブ順序確認")
        XCTAssertEqual(work.value as? String, "線形連結リスト")
        work.tap()
        XCTAssertTrue(wheel.waitForExistence(timeout: 5))
        wheel.adjust(toPickerWheelValue: "逆順連結リスト")
        app.toolbars.buttons.firstMatch.tap()
        XCTAssertEqual(work.value as? String, "逆順連結リスト")
    }

    /// Regression: on iPhone the 時刻表 tab requests landscape via
    /// requestGeometryUpdate while the device is still held in portrait. The
    /// app used to rewrite Shell.FlyoutWidth synchronously from the window-frame
    /// KVO inside the rotation animation, which wedged the main thread (layout
    /// never followed the rotation, then a 0x8BADF00D watchdog kill).
    func testPhoneTimetableTabForcedLandscapeKeepsAppResponsive() throws {
        guard UIDevice.current.userInterfaceIdiom == .phone else { throw XCTSkip("Phone-only forced orientation") }
        let start = StartHomePageObject(app: app, base: self)
        XCTAssertTrue(start.isDisplayed())
        start.acceptPrivacyPolicyIfNeeded()
        XCUIDevice.shared.orientation = .portrait
        expectation(for: NSPredicate { _, _ in self.app.frame.height > self.app.frame.width }, evaluatedWith: app)
        waitForExpectations(timeout: 10)
        start.loadSample()
        _ = start.waitForWorkGroupList()
        let dtac = start.autoOpenForTesting()
        XCTAssertTrue(dtac.isDisplayed())

        _ = dtac.switchToTimetableTab()
        let landscape = NSPredicate { _, _ in self.app.frame.width > self.app.frame.height }
        expectation(for: landscape, evaluatedWith: app)
        waitForExpectations(timeout: 15)

        // The main thread must still service input after the forced rotation:
        // open the timetable menu and dismiss it again.
        app.descendants(matching: .any)[AutomationIds.DTAC.menuButton].firstMatch.tap()
        let close = app.buttons["Shell.Timetable.Close"]
        XCTAssertTrue(close.waitForExistence(timeout: 10), "Timetable menu should open after forced landscape rotation.")
        capture("MAUI-timetable-forced-landscape-menu")
        close.tap()
        XCTAssertTrue(dtac.timetableScrollView() != nil, "Timetable should still be displayed after closing the menu.")
        XCTAssertEqual(app.state, .runningForeground, "App must not be killed by the watchdog.")
    }
    #endif
}
