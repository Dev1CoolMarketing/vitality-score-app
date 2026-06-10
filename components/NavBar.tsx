import { Linking, Pressable, StyleSheet, Text, View, Platform, useWindowDimensions } from 'react-native';
import { Menu } from 'lucide-react-native';
import { usePathname, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';

import { IconSymbol } from '@/components/ui/IconSymbol';
import { useAuth } from '@/hooks/useAuth';
import { useLoginRedirect } from '@/hooks/useLoginRedirect';
import { useNotifications } from '@/hooks/useNotifications';
import { LEGAL_LINKS } from '@/lib/legal';

type NavLink = { label: string; route?: string; external?: string };

export function NavBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { status, logout } = useAuth();
  const { pushLogin, replaceLogin } = useLoginRedirect();
  const { unreadCount } = useNotifications();
  const [accountOpen, setAccountOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const { width } = useWindowDimensions();
  const showNavMenu = Platform.OS === 'web' && width >= 768;
  const shouldRenderHeader = showNavMenu || status === 'authenticated';
  const unreadBadgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  useEffect(() => {
    setAccountOpen(false);
    setNavOpen(false);
  }, [pathname]);

  const accountLinks: NavLink[] = [
    { label: 'Profile', route: '/account' },
    { label: 'Tracking', route: '/t-log' },
    { label: 'Sign out', route: 'logout' },
  ];
  const navLinks: NavLink[] = useMemo(
    () => [
      { label: 'Home', route: '/' },
      { label: 'Track', route: '/t-log' },
      { label: 'Settings', route: '/more' },
      { label: status === 'authenticated' ? 'Account' : 'Sign In', route: status === 'authenticated' ? '/account' : '/(auth)/login' },
    ],
    [status],
  );
  const legalLinks: NavLink[] = useMemo(
    () =>
      LEGAL_LINKS.map((link) => ({
        label: link.label,
        route: link.route,
        external: link.externalUrl,
      })),
    [],
  );
  const navMenuLinks = useMemo(() => [...navLinks, ...legalLinks], [navLinks, legalLinks]);

  if (!shouldRenderHeader) {
    return null;
  }

  return (
    <View style={styles.safeArea}>
      <View style={[styles.header, styles.constrained]}>
        <View style={[styles.headerSide, styles.headerSideLeft]}>
          {showNavMenu ? (
            <View style={styles.dropdownWrapper}>
              <Pressable
                style={styles.menuButton}
                onPress={() => setNavOpen((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel="Open navigation menu"
              >
                <Menu size={22} color="#0F140E" />
              </Pressable>
              {navOpen ? (
                <View style={styles.dropdown}>
                  {navMenuLinks.map((link) => (
                    <Pressable
                      key={link.label}
                      style={[
                        styles.dropdownItem,
                        pathname === link.route ? styles.dropdownItemActive : undefined,
                      ]}
                      onPress={() => {
                        setNavOpen(false);
                        if (link.external) {
                          void Linking.openURL(link.external);
                          return;
                        }
                        if (link.route === '/(auth)/login') {
                          pushLogin();
                        } else if (link.route) {
                          router.push(link.route as any);
                        }
                      }}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          styles.dropdownItemText,
                          pathname === link.route ? styles.dropdownItemTextActive : undefined,
                        ]}
                      >
                        {link.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            <View />
          )}
        </View>

        <View style={styles.centerSpacer} />

        <View style={[styles.headerSide, styles.headerSideRight]}>
          {status === 'authenticated' ? (
            <View style={styles.actionsRow}>
              <Pressable
                style={styles.iconButton}
                accessibilityLabel="Open notifications"
                accessibilityRole="button"
                onPress={() => router.push('/notifications')}
              >
                <IconSymbol name="bell.fill" size={22} color="#0F140E" />
                {unreadCount > 0 ? (
                  <View style={styles.iconBadge}>
                    <Text style={styles.iconBadgeLabel}>{unreadBadgeLabel}</Text>
                  </View>
                ) : null}
              </Pressable>

              <View style={{ position: 'relative' }}>
                <Pressable
                  style={styles.accountButton}
                  accessibilityLabel="Open account menu"
                  accessibilityRole="button"
                  onPress={() => setAccountOpen((prev) => !prev)}
                >
                  <IconSymbol name="person.crop.circle.fill" size={24} color="#0F140E" />
                </Pressable>
                {accountOpen ? (
                  <View style={styles.accountDropdown}>
                    {accountLinks.map((link) => (
                      <Pressable
                        key={link.label}
                        style={styles.accountDropdownItem}
                        onPress={async () => {
                          setAccountOpen(false);
                          if (link.route === 'logout') {
                            try {
                              await logout();
                              replaceLogin();
                            } catch (error) {
                              console.warn('Logout failed', error);
                            }
                          } else {
                            router.push(link.route as any);
                          }
                        }}
                      >
                        <Text style={styles.accountDropdownText}>{link.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    paddingTop: Platform.OS === 'web' ? 0 : 4,
    backgroundColor: '#fff',
  },
  constrained: {
    width: '100%',
    maxWidth: '100%',
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D7D1C2',
  },
  headerSide: {
    flex: 1,
  },
  headerSideLeft: {
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerSideRight: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dropdownWrapper: {
    position: 'relative',
  },
  dropdown: {
    position: 'absolute',
    top: 52,
    left: 0,
    width: 190,
    borderRadius: 12,
    backgroundColor: '#fff',
    shadowColor: '#000000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    paddingVertical: 8,
    elevation: 8,
    zIndex: 1000,
  },
  dropdownItem: {
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  menuButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#1A201A',
  },
  dropdownItemActive: {
    backgroundColor: '#1A201A',
  },
  dropdownItemTextActive: {
    color: '#fff',
  },
  centerSpacer: {
    flex: 1.2,
  },
  headerSpacer: {
    width: 24,
    height: 24,
  },
  accountButton: {
    padding: 10,
    borderRadius: 999,
    backgroundColor: '#E9E3D3',
  },
  accountDropdown: {
    position: 'absolute',
    top: 48,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D7D1C2',
    padding: 8,
    gap: 6,
    width: 160,
    shadowColor: '#0F140E',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  accountDropdownItem: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  accountDropdownText: {
    fontSize: 16,
    color: '#0F140E',
    fontWeight: '600',
  },
  iconButton: {
    padding: 8,
    borderRadius: 999,
    backgroundColor: '#E9E3D3',
    position: 'relative',
  },
  iconBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 999,
    paddingHorizontal: 4,
    backgroundColor: '#3C6B3C',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  iconBadgeLabel: {
    fontSize: 10,
    lineHeight: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
