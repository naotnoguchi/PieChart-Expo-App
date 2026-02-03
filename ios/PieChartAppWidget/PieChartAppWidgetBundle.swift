//
//  PieChartAppWidgetBundle.swift
//  PieChartAppWidget
//
//  Created by Naoto Noguchi on 2025/09/15.
//

import WidgetKit
import SwiftUI

@main
struct PieChartAppWidgetBundle: WidgetBundle {
    var body: some Widget {
        PieChartAppWidget()
        PieChartAppWidgetControl()
        PieChartAppWidgetLiveActivity()
    }
}
