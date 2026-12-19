using Foundation;

using TRViS.Platforms.iOS;

using UIKit;

namespace TRViS;

[Register("AppDelegate")]
public class AppDelegate : MauiUIApplicationDelegate
{
	protected override MauiApp CreateMauiApp() => MauiProgram.CreateMauiApp();

	[Export("application:supportedInterfaceOrientationsForWindow:")]
	public UIInterfaceOrientationMask GetSupportedInterfaceOrientations(UIApplication application, UIWindow? forWindow)
	{
		return OrientationService.CurrentOrientationMask;
	}
}
