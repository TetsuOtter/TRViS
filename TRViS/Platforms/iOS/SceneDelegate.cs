using Foundation;

using UIKit;

namespace TRViS;

[Register("SceneDelegate")]
public class SceneDelegate : MauiUISceneDelegate
{
	public override void WillConnect(UIScene scene, UISceneSession session, UISceneConnectionOptions connectionOptions)
	{
		// Cold-start URLs arrive before MAUI creates its window. SetAppLinkUri
		// queues them until App.OnStart, which runs during base.WillConnect.
		HandleUrls(connectionOptions.UrlContexts);
		base.WillConnect(scene, session, connectionOptions);
	}

	public override bool OpenUrl(UIScene scene, NSSet<UIOpenUrlContext> urlContexts)
	{
		var handled = base.OpenUrl(scene, urlContexts);
		return HandleUrls(urlContexts) || handled;
	}

	private static bool HandleUrls(NSSet<UIOpenUrlContext>? urlContexts)
	{
		var handled = false;
		if (urlContexts is null)
			return handled;

		foreach (var context in urlContexts)
		{
			if (!string.IsNullOrEmpty(context.Url.AbsoluteString))
			{
				App.SetAppLinkUri(context.Url.AbsoluteString);
				handled = true;
			}
		}
		return handled;
	}
}
