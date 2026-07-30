import { Linking, Pressable, StyleSheet, Text, View, Platform, useWindowDimensions } from 'react-native';
import { Menu } from 'lucide-react-native';
import { usePathname, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';

import { IconSymbol } from '@/components/ui/IconSymbol';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useLoginRedirect } from '@/hooks/useLoginRedirect';
import { useNotifications } from '@/hooks/useNotifications';
import { TRADEMARK_NAME } from '@/lib/branding';
import { LEGAL_LINKS } from '@/lib/legal';
import type { AppPalette } from '@/lib/theme/appTheme';

type NavLink = { label: string; route?: string; external?: string };

export function NavBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user, logout } = useAuth();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { pushLogin, replaceLogin } = useLoginRedirect();
  const { unreadCount } = useNotifications();
  const [accountOpen, setAccountOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const { width } = useWindowDimensions();
  const showNavMenu = Platform.OS === 'web' && width >= 768;
  const useCompactHeaderLayout = !showNavMenu;
  const unreadBadgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);
  const accountLabel =
    (user?.customerProfile?.username ? `@${user.customerProfile.username}` : null) ||
    user?.email ||
    'Guest';

  useEffect(() => {
    setAccountOpen(false);
    setNavOpen(false);
  }, [pathname]);

  const accountLinks: NavLink[] = useMemo(
    () =>
      status === 'authenticated'
        ? [
            { label: 'Account & Settings', route: '/account' },
            { label: 'Notifications', route: '/notifications' },
            { label: 'More', route: '/more' },
            { label: 'Sign out', route: 'logout' },
          ]
        : [
            { label: 'Sign in', route: '/(auth)/login' },
            { label: 'Create account', route: '/(auth)/register' },
            { label: 'More', route: '/more' },
          ],
    [status],
  );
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
                <Menu size={22} color={palette.text} />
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

        <View
          style={[styles.brandWrap, useCompactHeaderLayout ? styles.brandWrapCompact : null]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to Home"
            onPress={() => router.push('/')}
            style={styles.brandButton}
          >
            <Text
              style={[
                styles.brandWordmark,
                useCompactHeaderLayout ? styles.brandWordmarkCompact : null,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
            >
              {`${TRADEMARK_NAME}™`}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.headerSide, styles.headerSideRight]}>
          <View style={styles.actionsRow}>
            {/* No separate bell — the unread count rides on the account icon and
                Notifications is one tap into the menu below. */}
            <View style={styles.accountWrap}>
              <Pressable
                style={styles.accountButton}
                accessibilityLabel={
                  status === 'authenticated' && unreadCount > 0
                    ? `Open account menu, ${unreadBadgeLabel} unread notifications`
                    : 'Open account menu'
                }
                accessibilityRole="button"
                onPress={() => setAccountOpen((prev) => !prev)}
                testID="navbar-account-button"
              >
                <IconSymbol name="person.crop.circle.fill" size={24} color={palette.text} />
                {status === 'authenticated' && unreadCount > 0 ? (
                  <View style={styles.iconBadge}>
                    <Text style={styles.iconBadgeLabel}>{unreadBadgeLabel}</Text>
                  </View>
                ) : null}
              </Pressable>
              {accountOpen ? (
                <View style={styles.accountDropdown}>
                  <View style={styles.accountDropdownHeader}>
                    <Text style={styles.accountDropdownEyebrow}>
                      {status === 'authenticated' ? 'Account' : 'Welcome'}
                    </Text>
                    <Text style={styles.accountDropdownTitle} numberOfLines={1}>
                      {accountLabel}
                    </Text>
                  </View>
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
                          return;
                        }
                        if (link.route === '/(auth)/login') {
                          pushLogin();
                          return;
                        }
                        if (link.route) {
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
        </View>
      </View>
    </View>
  );
}

const createStyles = (palette: AppPalette) => StyleSheet.create({
  safeArea: {
    paddingTop: Platform.OS === 'web' ? 0 : 4,
    backgroundColor: palette.backgroundElevated,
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
    borderBottomColor: palette.border,
  },
  // Content-sized gutters, not flex:1 each. With flex on both sides the wordmark
  // was left ~37% of the bar and truncated on a phone; the left gutter is empty
  // on native (the hamburger is web-only), so it only needs to balance the
  // account button to keep the title optically centred.
  headerSide: {
    minWidth: 48,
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
    backgroundColor: palette.surfaceRaised,
    borderWidth: 1,
    borderColor: palette.border,
    shadowColor: palette.shadow,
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
    color: palette.text,
  },
  dropdownItemActive: {
    backgroundColor: palette.pill,
  },
  dropdownItemTextActive: {
    color: palette.accent,
  },
  brandWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 0,
  },
  brandWrapCompact: {
    paddingHorizontal: 2,
  },
  brandButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    maxWidth: '100%',
  },
  brandWordmark: {
    fontSize: 29,
    fontWeight: '900',
    letterSpacing: 0.6,
    color: palette.accentText,
  },
  brandWordmarkCompact: {
    fontSize: 24,
    letterSpacing: 0.2,
  },
  accountWrap: {
    position: 'relative',
  },
  accountButton: {
    padding: 10,
    borderRadius: 999,
    backgroundColor: palette.pillMuted,
  },
  accountDropdown: {
    position: 'absolute',
    top: 48,
    right: 0,
    backgroundColor: palette.surfaceRaised,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 8,
    gap: 6,
    width: 210,
    shadowColor: palette.shadow,
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    zIndex: 1000,
    elevation: 8,
  },
  accountDropdownHeader: {
    gap: 2,
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: palette.border,
    marginBottom: 2,
  },
  accountDropdownEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: palette.textMuted,
  },
  accountDropdownTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: palette.text,
  },
  accountDropdownItem: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  accountDropdownText: {
    fontSize: 16,
    color: palette.text,
    fontWeight: '600',
  },
  iconBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 999,
    paddingHorizontal: 4,
    backgroundColor: '#447744',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: palette.badgeBorder,
  },
  iconBadgeLabel: {
    fontSize: 10,
    lineHeight: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
