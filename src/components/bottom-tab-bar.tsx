import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { APP_TABS, isTabActive } from '@/modules/navigation/tabs';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

export function BottomTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const activeRouteName = state.routes[state.index]?.name;
  const routesByName = new Map(state.routes.map((route) => [route.name, route]));

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {APP_TABS.map((tab) => {
        const route = routesByName.get(tab.name);
        if (!route) {
          return null;
        }
        const selected = activeRouteName ? isTabActive(tab.name, activeRouteName) : false;
        const onPress = () => {
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!selected && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };
        const onLongPress = () => {
          emitter.emit({ type: 'tabLongPress', target: route.key });
        };

        return (
          <Pressable
            key={tab.name}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            testID={`tab-${tab.name}`}
            onPress={onPress}
            onLongPress={onLongPress}
            style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.7 : 1 }]}
          >
            <View
              style={[
                styles.iconWrap,
                { backgroundColor: selected ? colors.primarySoft : 'transparent' },
              ]}
            >
              <Text
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={styles.icon}
              >
                {tab.icon}
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: selected ? colors.primary : colors.textMuted,
                  fontWeight: selected ? '800' : '600',
                },
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingHorizontal: spacing.sm,
    minHeight: 64,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    minHeight: 52,
  },
  iconWrap: {
    minWidth: 44,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 17,
    lineHeight: 22,
  },
  label: {
    fontSize: typography.tiny,
  },
});
