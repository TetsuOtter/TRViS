using TRViS.IO.Models;

namespace TRViS.Core.Tests;

public class TrainRouteSummaryTests
{
	private static TimetableRow Row(string name, TimeData? arrive = null, TimeData? depart = null, bool info = false)
		=> new(name, new(0), null, null, name, false, false, false, false, arrive, depart, null, null, null, null, info);

	[Fact]
	public void UsesDepartureAndArrivalAndSkipsInformationRows()
	{
		TimetableRow[] rows = [Row("案内", info: true),
			Row("[b]始発[/b]", new(8, 1, 5, null), new(8, 2, 30, null)),
			Row("<b>終着</b>", new(25, 7, 45, null), new(25, 8, 0, null)), Row("案内", info: true)];
		Assert.Equal("始発(08:02) ~ 終着(25:07)", TrainRouteSummary.Format(rows));
	}

	[Fact]
	public void FallsBackToOtherTimeAtEndpoint()
	{
		TimetableRow[] rows = [Row("A", arrive: new(9, 3, null, null)), Row("B", depart: new(10, 4, null, null))];
		Assert.Equal("A(09:03) ~ B(10:04)", TrainRouteSummary.Format(rows));
	}

	[Fact]
	public void MissingDataHasExplicitPlaceholders()
	{
		Assert.Equal("—(--:--) ~ —(--:--)", TrainRouteSummary.Format(null));
		Assert.Equal("A(--:--) ~ A(--:--)", TrainRouteSummary.Format([Row("A", depart: new(null, 5, null, "通過"))]));
	}
}
