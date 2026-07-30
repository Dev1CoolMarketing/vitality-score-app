import React from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

import { IconSymbol } from '@/components/ui/IconSymbol';
import { useAppTheme } from '@/hooks/useAppTheme';
import { LEGAL_COPYRIGHT, LEGAL_LINKS } from '@/lib/legal';
import { useAuth } from '@/hooks/useAuth';
import { useLoginRedirect } from '@/hooks/useLoginRedirect';
import { useNotifications } from '@/hooks/useNotifications';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { DARK_MODE_ENABLED, type AppPalette } from '@/lib/theme/appTheme';
import { usersApi } from '@/lib/api/users';
import { VITALITY_WORD_LC } from '@/lib/branding';

export default function MoreScreen() {
  const router = useRouter();
  const { status, user, logout, accessToken } = useAuth();
  const { palette, resolvedTheme, toggleTheme } = useAppTheme();
  const styles = React.useMemo(() => createStyles(palette), [palette]);
  const { pushLogin, replaceLogin } = useLoginRedirect();
  const { unreadCount, refresh: refreshNotifications } = useNotifications();
  const { refreshing, onRefresh } = usePullToRefresh({ extraRefresh: refreshNotifications });
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const accountName =
    user?.customerProfile?.name?.trim() ||
    (user?.customerProfile?.username ? `@${user.customerProfile.username}` : null) ||
    user?.email ||
    'Your account';
  const unreadLabel =
    unreadCount > 0
      ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
      : 'Security and account updates';
  const unreadBadgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);

  useFocusEffect(
    React.useCallback(() => {
      if (status === 'authenticated') {
        void refreshNotifications();
      }
    }, [refreshNotifications, status]),
  );

  const handleDeleteAccount = React.useCallback(() => {
    if (!accessToken || deletingAccount) return;
    Alert.alert(
      'Delete account',
      `This will permanently delete your profile, ${VITALITY_WORD_LC} logs, and all associated data. This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingAccount(true);
            try {
              await usersApi.deleteMe(accessToken);
              await logout();
              replaceLogin();
            } catch (error) {
              Alert.alert(
                'Unable to delete account',
                error instanceof Error
                  ? error.message
                  : 'Something went wrong. Please try again.',
              );
            } finally {
              setDeletingAccount(false);
            }
          },
        },
      ],
    );
  }, [accessToken, deletingAccount, logout, replaceLogin]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          colors={[palette.accent]}
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={palette.accent}
        />
      }
    >
      <LinearGradient
        colors={[palette.headerGradientStart, palette.headerGradientEnd]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.authCard}
      >
        <Text style={styles.authEyebrow}>{status === 'authenticated' ? 'Account' : 'Get started'}</Text>
        <Text style={styles.authTitle}>
          {status === 'authenticated' ? accountName : 'Sign in or create your account'}
        </Text>
        <Text style={styles.authBody}>
          {status === 'authenticated'
            ? `Review your profile settings, notifications, and keep your ${VITALITY_WORD_LC} tracking close.`
            : `Sign in to keep your ${VITALITY_WORD_LC} score history, account settings, and privacy controls in one place.`}
        </Text>
        <View style={styles.authActions}>
          {status === 'authenticated' ? (
            <>
              <Pressable
                style={styles.authPrimaryButton}
                accessibilityRole="button"
                onPress={() => router.push('/account')}
              >
                <Text style={styles.authPrimaryButtonLabel}>View Account Details</Text>
              </Pressable>
              <Pressable
                style={styles.authSecondaryButton}
                accessibilityRole="button"
                onPress={async () => {
                  try {
                    await logout();
                  } catch (error) {
                    console.warn('Logout failed', error);
                  }
                }}
              >
                <Text style={styles.authSecondaryButtonLabel}>Sign out</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Pressable
                style={styles.authPrimaryButton}
                accessibilityRole="button"
                onPress={pushLogin}
              >
                <Text style={styles.authPrimaryButtonLabel}>Sign In</Text>
              </Pressable>
              <Pressable
                style={styles.authSecondaryButton}
                accessibilityRole="button"
                onPress={() => router.push('/(auth)/register')}
              >
                <Text style={styles.authSecondaryButtonLabel}>Sign Up</Text>
              </Pressable>
            </>
          )}
        </View>
      </LinearGradient>

      <View style={styles.list}>
        {status === 'authenticated' ? (
          <Pressable
            style={styles.item}
            accessibilityRole="button"
            onPress={() => router.push('/notifications')}
          >
            <View style={styles.itemRow}>
              <View style={styles.itemIconShell}>
                <IconSymbol name="bell.fill" size={20} color="#3C6B3C" />
              </View>
              <View style={styles.itemCopy}>
                <View style={styles.itemTitleRow}>
                  <Text style={styles.itemTitle}>Notifications</Text>
                  {unreadCount > 0 ? (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadBadgeLabel}>{unreadBadgeLabel}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.itemSubtitle}>{unreadLabel}</Text>
              </View>
            </View>
          </Pressable>
        ) : null}

        <Pressable
          style={styles.item}
          accessibilityRole="button"
          onPress={() => router.push('/t-log')}
        >
          <Text style={styles.itemTitle}>Tracking history</Text>
          <Text style={styles.itemSubtitle}>Review logs, trends, and your latest {VITALITY_WORD_LC} score.</Text>
        </Pressable>

        {status === 'authenticated' ? (
          <Pressable
            style={[styles.item, styles.dangerItem, deletingAccount && styles.dangerItemDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Delete account"
            disabled={deletingAccount}
            onPress={handleDeleteAccount}
          >
            <Text style={[styles.itemTitle, styles.dangerItemTitle]}>
              {deletingAccount ? 'Deleting account…' : 'Delete account'}
            </Text>
            <Text style={[styles.itemSubtitle, styles.dangerItemSubtitle]}>
              Permanently remove your profile, {VITALITY_WORD_LC} logs, and all associated data
            </Text>
          </Pressable>
        ) : null}
      </View>
      {DARK_MODE_ENABLED ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={styles.list}>
            <View style={[styles.item, styles.appearanceRow]}>
              <View style={styles.appearanceCopy}>
                <Text style={styles.itemTitle}>Dark mode</Text>
                <Text style={styles.itemSubtitle}>
                  {resolvedTheme === 'dark' ? 'Enabled across the app' : 'Use the lighter app theme'}
                </Text>
              </View>
              <Switch
                accessibilityLabel="Dark mode"
                accessibilityRole="switch"
                ios_backgroundColor={palette.switchTrack}
                onValueChange={() => {
                  void toggleTheme();
                }}
                thumbColor={palette.switchThumb}
                trackColor={{ false: palette.switchTrack, true: palette.accent }}
                value={resolvedTheme === 'dark'}
              />
            </View>
          </View>
        </View>
      ) : null}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Legal</Text>
        <View style={styles.list}>
          {LEGAL_LINKS.map((link) => (
            <Pressable
              key={link.label}
              style={styles.item}
              accessibilityRole="button"
              onPress={() => {
                if (link.externalUrl) {
                  void Linking.openURL(link.externalUrl);
                  return;
                }
                if (link.route) {
                  router.push(link.route as any);
                }
              }}
            >
              <Text style={styles.itemTitle}>{link.label}</Text>
              {link.description ? <Text style={styles.itemSubtitle}>{link.description}</Text> : null}
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.copyright}>
        <Text style={styles.copyrightText}>{LEGAL_COPYRIGHT}</Text>
      </View>
    </ScrollView>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.background,
    },
    content: {
      flexGrow: 1,
      padding: 16,
      gap: 12,
    },
    authCard: {
      borderRadius: 24,
      paddingHorizontal: 20,
      paddingVertical: 22,
      gap: 12,
    },
    authEyebrow: {
      fontSize: 12,
      fontWeight: '700',
      color: '#D5E4C0',
      textTransform: 'uppercase',
      letterSpacing: 1.1,
    },
    authTitle: {
      fontSize: 28,
      lineHeight: 34,
      fontWeight: '800',
      color: '#FFFFFF',
    },
    authBody: {
      fontSize: 15,
      lineHeight: 22,
      color: '#F2EEE3',
    },
    authActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      paddingTop: 4,
    },
    authPrimaryButton: {
      minHeight: 46,
      borderRadius: 14,
      paddingHorizontal: 18,
      paddingVertical: 12,
      backgroundColor: palette.backgroundElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    authPrimaryButtonLabel: {
      fontSize: 15,
      fontWeight: '800',
      color: palette.text,
    },
    authSecondaryButton: {
      minHeight: 46,
      borderRadius: 14,
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
      backgroundColor: 'rgba(255,255,255,0.10)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    authSecondaryButtonLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    list: {
      gap: 10,
      width: '100%',
    },
    section: {
      gap: 10,
      alignItems: 'center',
      width: '100%',
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: palette.text,
      textTransform: 'uppercase',
      letterSpacing: 1.2,
      textAlign: 'center',
      width: '100%',
    },
    item: {
      backgroundColor: palette.backgroundElevated,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: palette.border,
    },
    appearanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    appearanceCopy: {
      flex: 1,
    },
    dangerItem: {
      backgroundColor: palette.background === '#0F140E' ? 'rgba(138, 50, 32, 0.28)' : '#F4E7E1',
      borderColor: palette.background === '#0F140E' ? 'rgba(216, 183, 174, 0.52)' : '#D8B7AE',
    },
    dangerItemDisabled: {
      opacity: 0.5,
    },
    dangerItemTitle: {
      color: palette.background === '#0F140E' ? '#D8B7AE' : '#8A3220',
    },
    dangerItemSubtitle: {
      color: palette.background === '#0F140E' ? '#D8B7AE' : '#8A3220',
    },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    itemIconShell: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: palette.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    itemCopy: {
      flex: 1,
    },
    itemTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    itemTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: palette.text,
    },
    itemSubtitle: {
      fontSize: 16,
      color: palette.textMuted,
      marginTop: 4,
    },
    unreadBadge: {
      minWidth: 24,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: palette.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    unreadBadgeLabel: {
      fontSize: 12,
      fontWeight: '800',
      color: palette.backgroundElevated,
    },
    copyright: {
      marginTop: 'auto',
      paddingTop: 16,
    },
    copyrightText: {
      fontSize: 16,
      color: palette.textMuted,
      textAlign: 'center',
    },
  });
