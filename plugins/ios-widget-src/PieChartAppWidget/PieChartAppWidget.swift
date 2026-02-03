import WidgetKit
import SwiftUI

struct PieChartAppWidgetEntry: TimelineEntry {
    let date: Date
}

struct PieChartAppWidgetProvider: TimelineProvider {
    func placeholder(in context: Context) -> PieChartAppWidgetEntry {
        PieChartAppWidgetEntry(date: Date())
    }

    func getSnapshot(in context: Context, completion: @escaping (PieChartAppWidgetEntry) -> Void) {
        completion(PieChartAppWidgetEntry(date: Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PieChartAppWidgetEntry>) -> Void) {
        let entry = PieChartAppWidgetEntry(date: Date())
        // Refresh in 15 minutes (WidgetKit manages actual cadence)
        let next = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date().addingTimeInterval(900)
        let timeline = Timeline(entries: [entry], policy: .after(next))
        completion(timeline)
    }
}

struct PieChartAppWidgetView: View {
    var entry: PieChartAppWidgetEntry

    @Environment(\.widgetFamily) var family

    var body: some View {
        ZStack {
            // Simple adaptive background
            Color.clear
            VStack(spacing: 6) {
                Text("PieChartApp")
                    .font(.headline)
                    .foregroundStyle(.primary)
                // Minimal content: just show the current time in system format
                Text(entry.date, style: .time)
                    .font(.title2.weight(.semibold))
                    .foregroundStyle(.blue)
                // Placeholder for current block name (to be wired via App Group later)
                Text("現在のブロック: 未連携")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .padding()
        }
        .containerBackground(.background, for: .widget)
    }
}

struct PieChartAppWidget: Widget {
    let kind: String = "PieChartAppWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: PieChartAppWidgetProvider()) { entry in
            PieChartAppWidgetView(entry: entry)
        }
        .configurationDisplayName("今日のスケジュール")
        .description("最小構成のウィジェット（時刻とラベルのみ）")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
