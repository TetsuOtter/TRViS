using System.Text.RegularExpressions;
using TRViS.IO.Models;

namespace TRViS.Core;

public static partial class TrainRouteSummary
{
	public static string Format(IReadOnlyList<TimetableRow>? rows)
	{
		var first = rows?.FirstOrDefault(row => !row.IsInfoRow);
		var last = rows?.LastOrDefault(row => !row.IsInfoRow);
		return $"{Station(first?.StationName)}({Time(first?.DepartureTime ?? first?.ArriveTime)}) ~ {Station(last?.StationName)}({Time(last?.ArriveTime ?? last?.DepartureTime)})";
	}

	private static string Time(TimeData? time)
		=> time is { Hour: not null, Minute: not null } ? $"{time.Hour:D2}:{time.Minute:D2}" : "--:--";

	private static string Station(string? name)
	{
		var text = Markup().Replace(name ?? "", "").Trim();
		return text.Length > 0 ? text : "—";
	}

	[GeneratedRegex(@"<[^>]*>|\[(?:/?(?:b|i|u|size|color))[^\]]*\]", RegexOptions.IgnoreCase)]
	private static partial Regex Markup();
}
