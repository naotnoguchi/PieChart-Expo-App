// Expo config plugin to install minimal iOS WidgetKit Swift sources during prebuild.
// Note: This plugin currently copies the widget files into the ios project directory.
// Adding the Xcode target/embedding is non-trivial and may require manual Xcode steps
// after `expo prebuild`. This scaffold aims to minimize repo changes and unblock initial testing.

const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

function copyRecursive(srcDir, dstDir) {
  if (!fs.existsSync(srcDir)) return;
  if (!fs.existsSync(dstDir)) fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir)) {
    const s = path.join(srcDir, entry);
    const d = path.join(dstDir, entry);
    const stat = fs.statSync(s);
    if (stat.isDirectory()) {
      copyRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

const withPieChartWidget = (config, _props = {}) => {
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const iosRoot = cfg.modRequest.platformProjectRoot; // .../ios
      const projectRoot = cfg.modRequest.projectRoot; // repo root
      const srcRoot = path.join(projectRoot, 'plugins', 'ios-widget-src');
      const destRoot = path.join(iosRoot, 'PieChartAppWidget');

      try {
        if (!fs.existsSync(srcRoot)) {
          console.warn('[withPieChartWidget] Source directory not found:', srcRoot);
          return cfg;
        }
        copyRecursive(srcRoot, destRoot);
        console.log('[withPieChartWidget] Copied widget sources to', destRoot);
      } catch (e) {
        console.warn('[withPieChartWidget] Failed to copy widget sources:', e);
      }

      // Important: You still need to create and embed the Widget Extension target in Xcode.
      // Open ios/*.xcworkspace after `expo prebuild` and add a Widget Extension using the
      // files placed under ios/PieChartAppWidget. Set:
      // - NSExtensionPointIdentifier: com.apple.widgetkit-extension
      // - Principal class: $(PRODUCT_MODULE_NAME).PieChartAppWidget
      // - iOS Deployment Target: 17.0 or later

      return cfg;
    },
  ]);
};

module.exports = withPieChartWidget;
