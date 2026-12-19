import XCTest

/// Exercises UIKit delivery, rather than the in-app URL test seam.
final class SceneLifecycleTests: BaseUITestCase {
    func testColdLaunchWithUrlDeliversLinkAfterWindowCreation() throws {
        let startHome = StartHomePageObject(app: app, base: self)
        XCTAssertTrue(startHome.isDisplayed())
        startHome.acceptPrivacyPolicyIfNeeded()
        app.terminate()

        // Invalid input produces a local error dialog without network access.
        // A missing SceneWillConnect handler silently loses this URL.
        app.open(URL(string: "trvis://scene-lifecycle-invalid-link")!)
        XCTAssertTrue(app.alerts.firstMatch.waitForExistence(timeout: 30),
                      "The cold-start URL should reach the app's link handler.")
    }

    func testRunningAppReceivesUrl() throws {
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: launchTimeout))
        app.open(URL(string: "trvis://scene-lifecycle-warm-invalid-link")!)
        XCTAssertTrue(app.alerts.firstMatch.waitForExistence(timeout: 30),
                      "An existing scene should deliver URLs to the app's link handler.")
    }

    func testWindowSurvivesBackgroundAndForeground() throws {
        let startHome = StartHomePageObject(app: app, base: self)
        XCTAssertTrue(startHome.isDisplayed())
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(app.wait(for: .runningBackground, timeout: 10))
        app.activate()
        XCTAssertTrue(startHome.isDisplayed(),
                      "The scene should restore its window on foregrounding.")
    }
}
