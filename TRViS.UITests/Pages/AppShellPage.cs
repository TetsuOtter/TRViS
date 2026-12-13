using OpenQA.Selenium;
using OpenQA.Selenium.Appium;
using OpenQA.Selenium.Support.UI;
using TRViS.UITests.Infrastructure;

namespace TRViS.UITests.Pages;

/// <summary>Navigation through the Home settings gear and timetable selection panel.</summary>
public class AppShellPage : PageObject
{
	public AppShellPage(AppiumDriver driver) : base(driver) { }

	public AppiumElement VersionLabel => FindByAutomationId(AutomationIds.Shell.VersionLabel);

	private void DismissAndroidImmersiveOverlayIfPresent()
	{
		if (!IsAndroid)
			return;

		var prevWait = TimeSpan.FromSeconds(10);
		Driver.Manage().Timeouts().ImplicitWait = TimeSpan.Zero;
		try
		{
			var locators = new[]
			{
				By.Id("android:id/ok"),
				MobileBy.Name("Got it"),
				By.XPath("//*[@text='Got it']"),
				By.XPath("//*[@Name='Got it']"),
			};

			foreach (var locator in locators)
			{
				try
				{
					var elements = Driver.FindElements(locator);
					if (elements.Count == 0)
						continue;

					var button = elements[0];
					if (button.Displayed)
					{
						button.Click();
						Thread.Sleep(250);
						return;
					}
				}
				catch { }
			}
		}
		finally
		{
			Driver.Manage().Timeouts().ImplicitWait = prevWait;
		}
	}

	public void OpenFlyout()
	{
		DismissAndroidImmersiveOverlayIfPresent();
		FindByAutomationId(AutomationIds.DTAC.MenuButton).Click();
	}

	public DTACViewHostPageObject NavigateToDTAC()
	{
		if (PollDisplayed(AutomationIds.DTAC.MenuButton, timeoutSeconds: 1))
			return new DTACViewHostPageObject(Driver);

		var home = NavigateToHome();
		if (PollDisplayed(AutomationIds.StartHome.LoadDemoButton, timeoutSeconds: 1))
			home.LoadSample();
		return home.AutoOpenForTesting();
	}

	public StartHomePageObject NavigateToHome()
	{
		DismissAndroidImmersiveOverlayIfPresent();
		if (PollDisplayed(AutomationIds.DTAC.MenuButton, timeoutSeconds: 1)
			|| !PollDisplayed("StartHome.SettingsButton", timeoutSeconds: 1))
		{
			if (PollDisplayed(AutomationIds.DTAC.MenuButton, timeoutSeconds: 1))
			{
				OpenFlyout();
				WaitForElement("Shell.Timetable.Home", TimeSpan.FromSeconds(10)).Click();
			}
			else
			{
				if (IsWindows)
				{
					// WinAppDriver does not implement browser-history navigation.
					Driver.Manage().Timeouts().ImplicitWait = TimeSpan.Zero;
					try
					{
						new WebDriverWait(Driver, TimeSpan.FromSeconds(10)).Until(d =>
							d.FindElements(MobileBy.AccessibilityId("NavigationViewBackButton"))
							.Concat(d.FindElements(By.Name("Back")))
							.Concat(d.FindElements(By.Name("戻る")))
							.FirstOrDefault(button => button.Displayed))!.Click();
					}
					finally
					{
						Driver.Manage().Timeouts().ImplicitWait = TimeSpan.FromSeconds(10);
					}
				}
				else
				{
					Driver.Navigate().Back();
				}
			}
			WaitForElement("StartHome.SettingsButton", TimeSpan.FromSeconds(30));
		}
		return new StartHomePageObject(Driver);
	}

	public EasterEggPageObject NavigateToSettings()
	{
		NavigateToHome();
		FindByAutomationId("StartHome.SettingsButton").Click();
		return new EasterEggPageObject(Driver);
	}
}
