import XCTest

/// Navigation follows the visible product entry points: Home settings gear,
/// timetable selection panel's home icon, and Home's Open action.
class AppShellPageObject {
    private let app: XCUIApplication
    private let base: BaseUITestCase

    init(app: XCUIApplication, base: BaseUITestCase) {
        self.app = app
        self.base = base
    }

    func navigateToDTAC() -> DTACViewHostPageObject {
        let dtac = DTACViewHostPageObject(app: app, base: base)
        if app.descendants(matching: .any)[AutomationIds.DTAC.menuButton].firstMatch.exists {
            return dtac
        }
        let home = navigateToHome()
        if app.buttons[AutomationIds.StartHome.loadDemoButton].exists {
            home.loadSample()
            _ = home.waitForWorkGroupList()
        }
        return home.autoOpenForTesting()
    }

    func navigateToSettings() -> EasterEggPageObject {
        _ = navigateToHome()
        guard let gear = base.waitForElement(id: "StartHome.SettingsButton") else {
            XCTFail("Start/Home settings gear not found")
            return EasterEggPageObject(app: app, base: base)
        }
        gear.tap()
        return EasterEggPageObject(app: app, base: base)
    }

    func navigateToHome() -> StartHomePageObject {
        let home = StartHomePageObject(app: app, base: base)
        let gear = app.buttons["StartHome.SettingsButton"]
        let menu = app.descendants(matching: .any)[AutomationIds.DTAC.menuButton].firstMatch
        // Shell can briefly expose the previous Home toolbar during a DTAC
        // transition. Prefer the active page and require hittability, not existence.
        if menu.exists && menu.isHittable {
            menu.tap()
            guard let house = base.waitForElement(id: "Shell.Timetable.Home") else {
                XCTFail("Timetable home icon not found")
                return home
            }
            house.tap()
        } else if gear.exists && gear.isHittable {
            return home
        } else {
            app.navigationBars.buttons.element(boundBy: 0).tap()
        }
        let ready = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            gear.exists && gear.isHittable && !(menu.exists && menu.isHittable)
        }, object: app)
        XCTAssertEqual(XCTWaiter.wait(for: [ready], timeout: 15), .completed,
                       "Home should be interactive after navigation")
        return home
    }
}
