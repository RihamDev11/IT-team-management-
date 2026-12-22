import React, { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { usePathname } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

import Sidebar from './Sidebar';
import Topbar from './Topbar';

type Props = {
  children: ReactNode;
};

export default function AppShell({ children }: Props) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const pathname = usePathname();
  const { width } = useWindowDimensions();

  const [menuOpen, setMenuOpen] = useState(false);
  const drawerProgress = useRef(new Animated.Value(0)).current;

  const isMobile = width < 768;

  const isPublicRoute =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/admin';

  useEffect(() => {
    if (!isMobile) {
      setMenuOpen(false);
    }
  }, [isMobile]);

  useEffect(() => {
    Animated.timing(drawerProgress, {
      toValue: menuOpen ? 1 : 0,
      duration: menuOpen ? 240 : 180,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();
  }, [menuOpen, drawerProgress]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  if (!user || isPublicRoute) {
    return <>{children}</>;
  }

  const drawerTranslate = drawerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-252, 0],
  });

  const overlayOpacity = drawerProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background },
      ]}
    >
      {!isMobile && <Sidebar collapsed={false} />}

      <View style={styles.main}>
        <Topbar
          onMenuPress={
            isMobile ? () => setMenuOpen(true) : undefined
          }
        />

        <View
          style={[
            styles.content,
            { backgroundColor: colors.background },
          ]}
        >
          {children}
        </View>
      </View>

      {isMobile && menuOpen && (
        <View style={styles.mobileDrawer}>
          <Animated.View
            style={[
              styles.drawerOverlay,
              { opacity: overlayOpacity },
            ]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setMenuOpen(false)}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.drawerContent,
              { transform: [{ translateX: drawerTranslate }] },
            ]}
          >
            <Sidebar
              collapsed={false}
              onNavigate={() => setMenuOpen(false)}
            />
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    minHeight: '100%',
    position: 'relative',
  },
  main: {
    flex: 1,
    minWidth: 0,
    minHeight: '100%',
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
  mobileDrawer: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    zIndex: 100,
    elevation: 10,
  },
  drawerOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(20,18,35,0.45)',
  },
  drawerContent: {
    width: 252,
    height: '100%',
    zIndex: 2,
    elevation: 12,
  },
});