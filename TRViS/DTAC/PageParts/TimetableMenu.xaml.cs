using System.ComponentModel;
using System.Text;
using TRViS.Core;
using TRViS.IO.Models;
using TRViS.Localization;
using TRViS.Utils;
using TRViS.ViewModels;

namespace TRViS.DTAC.PageParts;

public partial class TimetableMenu : ContentView
{
	private AppViewModel ViewModel => InstanceManager.AppViewModel;
	private bool refreshing;
	private sealed record MenuTrain(TrainData Train, string RouteSummary)
	{
		public string TrainNumber => Train.TrainNumber ?? Train.Id;
	}
	private IReadOnlyList<TrainData>? sourceTrains;
	private TRViS.IO.ILoader? sourceLoader;
	private List<MenuTrain> menuItems = [];

	public TimetableMenu()
	{
		InitializeComponent();
		ConfigureInput(SearchEntry);
		SizeChanged += (_, _) => UpdateLayout();
		Loaded += (_, _) =>
		{
			ViewModel.PropertyChanged += ModelChanged;
			LocalizationResourceManager.Current.CultureChanged += CultureChanged;
			Refresh();
		};
		Unloaded += (_, _) =>
		{
			ViewModel.PropertyChanged -= ModelChanged;
			LocalizationResourceManager.Current.CultureChanged -= CultureChanged;
		};
	}

	private void UpdateLayout()
	{
		bool horizontal = Width >= 480;
		SourceCard.IsVisible = Height >= 440;
		BodyGrid.RowDefinitions = horizontal ? [new(GridLength.Star)] : [new(GridLength.Auto), new(GridLength.Star)];
		BodyGrid.ColumnDefinitions = horizontal ? [new(new GridLength(220)), new(GridLength.Star)] : [new(GridLength.Star)];
		Grid.SetRow(TrainPane, horizontal ? 0 : 1);
		Grid.SetColumn(TrainPane, horizontal ? 1 : 0);
	}

	private static void ConfigureInput(View input)
	{
#if IOS || MACCATALYST
		// The surrounding Border owns the outline; avoid a second native text-field border.
		input.HandlerChanged += (_, _) =>
		{
			if (input.Handler?.PlatformView is UIKit.UITextField field)
			{
				field.BorderStyle = UIKit.UITextBorderStyle.None;
				field.BackgroundColor = UIKit.UIColor.Clear;
			}
		};
#endif
	}

	private void SearchCompleted(object? sender, EventArgs e) => SearchEntry.Unfocus();

	private void CultureChanged(object? sender, EventArgs e) => MainThread.BeginInvokeOnMainThread(Refresh);

	private void ModelChanged(object? sender, PropertyChangedEventArgs e)
	{
		if (e.PropertyName is nameof(AppViewModel.WorkGroupList) or nameof(AppViewModel.WorkList)
			or nameof(AppViewModel.OrderedTrainDataList) or nameof(AppViewModel.SelectedWorkGroup)
			or nameof(AppViewModel.SelectedWork) or nameof(AppViewModel.SelectedTrainData)
			or nameof(AppViewModel.LoaderSourceLabel))
			MainThread.BeginInvokeOnMainThread(Refresh);
	}

	private void Refresh()
	{
		refreshing = true;
		try
		{
			IsVisible = ViewModel.WorkGroupList?.Count > 0;
			SourceLabel.Text = ViewModel.LoaderSourceLabel ?? (ViewModel.Loader is SampleDataLoader ? AppResources.Home_LoaderType_Demo : AppResources.Home_LoadedData);
			SummaryLabel.Text = string.Format(LocalizationResourceManager.Current["TimetableMenu_GroupCount"], ViewModel.WorkGroupList?.Count ?? 0);
			if (GroupPicker.ItemsSource is not List<WorkGroup> groups || !groups.SequenceEqual(ViewModel.WorkGroupList ?? []))
				GroupPicker.ItemsSource = ViewModel.WorkGroupList?.ToList();
			GroupPicker.SelectedItem = GroupPicker.ItemsSource?.OfType<WorkGroup>()
				.FirstOrDefault(group => group.Id == ViewModel.SelectedWorkGroup?.Id);
			if (WorkPicker.ItemsSource is not List<Work> works || !works.SequenceEqual(ViewModel.WorkList ?? []))
				WorkPicker.ItemsSource = ViewModel.WorkList?.ToList();
			WorkPicker.SelectedItem = WorkPicker.ItemsSource?.OfType<Work>()
				.FirstOrDefault(work => work.Id == ViewModel.SelectedWork?.Id);
			TrainCountLabel.Text = string.Format(LocalizationResourceManager.Current["TimetableMenu_TrainCount"], ViewModel.OrderedTrainDataList?.Count ?? 0);
			UpdateMenuItems();
			FilterTrains();
		}
		finally { refreshing = false; }
	}

	private static string Normalize(string? text) => (text ?? "").Normalize(NormalizationForm.FormKC);

	private void UpdateMenuItems()
	{
		var trains = ViewModel.OrderedTrainDataList ?? [];
		if (!ReferenceEquals(sourceLoader, ViewModel.Loader) || sourceTrains is null || !sourceTrains.SequenceEqual(trains))
		{
			sourceLoader = ViewModel.Loader;
			sourceTrains = trains.ToArray();
			// SQLite's list records omit rows. Resolve them once per list, rather than on every search keystroke.
			menuItems = trains.Select(train => new MenuTrain(train,
				TrainRouteSummary.Format(train.Rows ?? sourceLoader?.GetTrainData(train.Id)?.Rows))).ToList();
		}
		if (ViewModel.SelectedTrainData is { Rows: not null } selected)
		{
			int index = menuItems.FindIndex(item => item.Train.Id == selected.Id);
			if (index >= 0)
				menuItems[index] = menuItems[index] with { RouteSummary = TrainRouteSummary.Format(selected.Rows) };
		}
	}

	private void FilterTrains()
	{
		var query = Normalize(SearchEntry.Text).Trim();
		var filtered = menuItems.Where(item =>
			Normalize(item.TrainNumber).Contains(query, StringComparison.OrdinalIgnoreCase)
			|| Normalize(item.Train.Destination).Contains(query, StringComparison.OrdinalIgnoreCase)
			|| Normalize(item.RouteSummary).Contains(query, StringComparison.OrdinalIgnoreCase)).ToList();
		if (Trains.ItemsSource is not List<MenuTrain> trains || !trains.SequenceEqual(filtered))
			Trains.ItemsSource = filtered;
		Trains.SelectedItem = filtered.FirstOrDefault(item => item.Train.Id == ViewModel.SelectedTrainData?.Id);
	}

	private void GroupChanged(object? sender, EventArgs e)
	{
		if (!refreshing && GroupPicker.SelectedItem is WorkGroup group && group.Id != ViewModel.SelectedWorkGroup?.Id)
		{
			SearchEntry.Text = "";
			ViewModel.SelectedWorkGroup = group;
			Refresh();
		}
	}

	private void WorkChanged(object? sender, EventArgs e)
	{
		if (!refreshing && WorkPicker.SelectedItem is Work work && work.Id != ViewModel.SelectedWork?.Id)
		{
			SearchEntry.Text = "";
			ViewModel.SelectedWork = work;
			Refresh();
		}
	}

	private void SearchChanged(object? sender, TextChangedEventArgs e) => FilterTrains();

	private void TrainChanged(object? sender, SelectionChangedEventArgs e)
	{
		if (!refreshing && e.CurrentSelection.FirstOrDefault() is MenuTrain { Train: var train }
			&& train.Id != ViewModel.SelectedTrainData?.Id)
		{
			SearchEntry.Unfocus();
			ViewModel.SelectedTrainData = train;
		}
	}
}
