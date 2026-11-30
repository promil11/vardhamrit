import React, { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { View, Text, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../../theme';
import { useCartStore } from '../../store/useCartStore';
import { useScratchCardStore } from '../../store/useScratchCardStore';
import { useStockAlertStore } from '../../store/useStockAlertStore';
import { useAuth } from '../../store/authContext';
import { registerTargetRef } from '../../store/useTourStore';
import { Icon } from '../../components/common/Icon';
import { useResponsive } from '../../utils/responsive';

export default function TabLayout() {
  const totalCount = useCartStore((s) => s.getTotalItemsCount());
  const { user } = useAuth();
  const unclaimedScratchCount = useScratchCardStore((s) => s.cards.filter((c) => !c.isClaimed).length);
  const hasUnreadRestock = useStockAlertStore((s) => s.hasUnreadRestock);
  const hasProfileNotification = unclaimedScratchCount > 0 || hasUnreadRestock;

  useEffect(() => {
    const contactVal = user?.email || user?.phone || null;
    const cleanup = useStockAlertStore.getState().initSocketListeners(user?.id, contactVal);
    return () => cleanup();
  }, [user?.id, user?.email, user?.phone]);

  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();

  const isWeb = Platform.OS === 'web';
  const isStandalone =
    typeof window !== 'undefined' &&
    ((window.navigator as any)?.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));

  // In mobile browsers (e.g. Safari on iOS), the browser chrome/bottom address bar already sits
  // above the physical home indicator. Adding extra bottom inset forces the tab bar to float too high.
  // Standard mobile web browser tab bars should have a compact 58px height and 4px padding.
  let bottomInset = 0;
  let tabHeight = 58;
  let tabPaddingBottom = 4;
  let tabPaddingTop = 4;

  if (isTablet) {
    bottomInset = 6;
    tabHeight = 66;
    tabPaddingBottom = 6;
    tabPaddingTop = 6;
  } else if (isWeb) {
    if (isStandalone) {
      bottomInset = insets.bottom > 0 ? insets.bottom : 20;
      tabHeight = 54 + bottomInset;
      tabPaddingBottom = bottomInset;
    } else {
      // Standard mobile Safari / Chrome browser view
      bottomInset = 4;
      tabHeight = 58;
      tabPaddingBottom = 4;
      tabPaddingTop = 4;
    }
  } else {
    // Native iOS / Android apps
    bottomInset = insets.bottom > 0 ? insets.bottom : (Platform.OS === 'ios' ? 20 : 6);
    tabHeight = 52 + bottomInset;
    tabPaddingBottom = bottomInset;
    tabPaddingTop = 4;
  }

  const iconSize = isTablet ? 24 : 20;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textHint,
        tabBarItemStyle: {
          justifyContent: 'center',
          alignItems: 'center',
          paddingVertical: 1,
        },
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          height: tabHeight,
          paddingBottom: tabPaddingBottom,
          paddingTop: tabPaddingTop,
          ...theme.shadows.card,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarLabel: ({ color }) => (
            <Text style={[styles.tabLabel, isTablet && styles.tabLabelTablet, { color }]}>
              Home
            </Text>
          ),
          tabBarIcon: ({ focused, color }) => (
            <View
              style={[
                styles.iconWrapper,
                isTablet && styles.iconWrapperTablet,
                focused && styles.iconActive,
              ]}
            >
              <Icon
                name="store"
                size={iconSize}
                color={focused ? theme.colors.primary : color}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'Categories',
          tabBarLabel: ({ color }) => (
            <Text style={[styles.tabLabel, isTablet && styles.tabLabelTablet, { color }]}>
              Categories
            </Text>
          ),
          tabBarIcon: ({ focused, color }) => (
            <View
              style={[
                styles.iconWrapper,
                isTablet && styles.iconWrapperTablet,
                focused && styles.iconActive,
              ]}
            >
              <Icon
                name="grid"
                size={iconSize}
                color={focused ? theme.colors.primary : color}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarLabel: ({ color }) => (
            <Text style={[styles.tabLabel, isTablet && styles.tabLabelTablet, { color }]}>
              Orders
            </Text>
          ),
          tabBarIcon: ({ focused, color }) => (
            <View
              nativeID="tour-target-orders_tab"
              ref={(node) => registerTargetRef('orders_tab', node)}
              style={[
                styles.iconWrapper,
                isTablet && styles.iconWrapperTablet,
                focused && styles.iconActive,
              ]}
            >
              <Icon
                name="package"
                size={iconSize}
                color={focused ? theme.colors.primary : color}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarLabel: ({ color }) => (
            <Text style={[styles.tabLabel, isTablet && styles.tabLabelTablet, { color }]}>
              Profile
            </Text>
          ),
          tabBarIcon: ({ focused, color }) => (
            <View
              style={[
                styles.iconWrapper,
                isTablet && styles.iconWrapperTablet,
                focused && styles.iconActive,
              ]}
            >
              <Icon
                name="user"
                size={iconSize}
                color={focused ? theme.colors.primary : color}
              />
              {hasProfileNotification && (
                <View style={styles.profileBadgeDot} />
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="cart"
        options={{
          href: null,
          tabBarStyle: { display: 'none' },
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    fontSize: 10.5,
    fontWeight: theme.typography.weights.extraBold,
    letterSpacing: 0.15,
    textAlign: 'center',
    lineHeight: 14,
    includeFontPadding: false,
    paddingBottom: 0,
    marginTop: 2,
  },
  tabLabelTablet: {
    fontSize: 13.5,
    lineHeight: 20,
    marginTop: 3,
    paddingBottom: 2,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  iconWrapperTablet: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  iconActive: {
    backgroundColor: theme.colors.primaryMuted,
    transform: [{ scale: 1.05 }],
  },
  profileBadgeDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    zIndex: 10,
  },
});
