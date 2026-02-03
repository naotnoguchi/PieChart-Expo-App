import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AppProvider } from "../context/AppContext";
import { BlockTypesProvider } from "../context/BlockTypesContext";
import eventBus from "../utils/eventBus";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (
    <BlockTypesProvider>
      <AppProvider>
        {/* Fix status bar icons/text to black regardless of OS theme */}
        <StatusBar style="dark" translucent={false} />
        <Tabs
          screenOptions={{
            tabBarActiveTintColor: "#007AFF",
            tabBarInactiveTintColor: "#8E8E93",
            headerShown: false,
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "ホーム",
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="home" size={size} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="calendar"
            options={{
              title: "カレンダー",
              headerShown: true,
              headerTitle: '',
              headerTitleAlign: 'left',
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="calendar" size={size} color={color} />
              ),
            }}
            listeners={({ navigation }) => ({
              tabPress: () => {
                // Emit only when Calendar tab is already focused (re-tap behavior)
                const nav: any = navigation as any;
                if (nav && typeof nav.isFocused === 'function' && nav.isFocused()) {
                  eventBus.emit("calendar:goToday");
                }
              },
            })}
          />
          <Tabs.Screen
            name="templates"
            options={{
              title: "テンプレート",
              headerShown: true,
              headerTitle: 'テンプレート',
              headerTitleAlign: 'center',
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="albums" size={size} color={color} />
              ),
            }}
          />
          <Tabs.Screen
            name="settings"
            options={{
              title: "設定",
              headerShown: false,
              tabBarIcon: ({ color, size }) => (
                <Ionicons name="settings" size={size} color={color} />
              ),
            }}
          />
        </Tabs>
      </AppProvider>
    </BlockTypesProvider>
  );
}
