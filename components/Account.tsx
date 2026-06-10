import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import type { AuthUser } from '@tshots/shared/auth';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { IconSymbol } from '@/components/ui/IconSymbol';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { usePushNotifications } from '@/hooks/usePushNotifications';

const CURRENT_YEAR = new Date().getFullYear();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeDisplayName(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeGeneratedName(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

type SaveAccountDetailsResult = {
  emailChangeRequested?: boolean;
  message?: string;
};

type AccountProps = {
  user: AuthUser;
  onLogout: () => Promise<void>;
  onSaveAccountDetails?: (payload: {
    name: string;
    birthYear: number;
    username?: string;
    email: string;
  }) => Promise<SaveAccountDetailsResult | void>;
  onRegenerateGeneratedName?: () => Promise<void>;
  onDeleteAccount?: () => Promise<void>;
  onExportData?: () => Promise<void>;
};

export default function Account({
  user,
  onLogout,
  onSaveAccountDetails,
  onRegenerateGeneratedName,
  onDeleteAccount,
  onExportData,
}: AccountProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;
  const {
    disablePush,
    enablePush,
    isBusy: pushBusy,
    isOptedOut,
    isReady: pushReady,
    isRegistered,
    isSupported: pushSupported,
    openDeviceSettings,
    permissionStatus,
  } = usePushNotifications();
  const { refreshing, onRefresh } = usePullToRefresh();
  const [signingOut, setSigningOut] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [exportingData, setExportingData] = useState(false);
  const [savingDetails, setSavingDetails] = useState(false);
  const [regeneratingName, setRegeneratingName] = useState(false);
  const [accountError, setAccountError] = useState('');
  const [accountNotice, setAccountNotice] = useState('');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [pushInfoVisible, setPushInfoVisible] = useState(false);
  const [preferredName, setPreferredName] = useState('');
  const [generatedName, setGeneratedName] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [emailAddress, setEmailAddress] = useState('');

  const hasProfile = Boolean(user.customerProfile);
  const originalName = user.customerProfile?.name?.trim() ?? '';
  const originalGeneratedName = user.customerProfile?.username ?? '';
  const originalBirthYear = user.customerProfile?.birthYear ? String(user.customerProfile.birthYear) : '';
  const originalEmail = normalizeEmail(user.email);
  const displayName = originalName || (originalGeneratedName ? `@${originalGeneratedName}` : user.email);
  const joinedLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(
        new Date(user.createdAt),
      ),
    [user.createdAt],
  );

  const normalizedPreferredName = normalizeDisplayName(preferredName);
  const normalizedGeneratedName = normalizeGeneratedName(generatedName);
  const normalizedEmail = normalizeEmail(emailAddress);
  const parsedBirthYear = Number(birthYear.trim());
  const birthYearValid =
    birthYear.trim().length === 4 &&
    Number.isInteger(parsedBirthYear) &&
    parsedBirthYear >= 1900 &&
    parsedBirthYear <= CURRENT_YEAR;
  const generatedNameValid = hasProfile
    ? normalizedGeneratedName.length >= 3
    : normalizedGeneratedName.length === 0 || normalizedGeneratedName.length >= 3;
  const emailValid = EMAIL_PATTERN.test(normalizedEmail);
  const detailsChanged =
    normalizedPreferredName !== originalName ||
    normalizedGeneratedName !== originalGeneratedName ||
    birthYear.trim() !== originalBirthYear ||
    normalizedEmail !== originalEmail;
  const canSaveDetails =
    Boolean(onSaveAccountDetails) &&
    normalizedPreferredName.length >= 2 &&
    birthYearValid &&
    generatedNameValid &&
    emailValid &&
    detailsChanged &&
    !savingDetails &&
    !regeneratingName;

  const pushEnabled = permissionStatus === 'granted' && !isOptedOut && isRegistered;
  const pushStatus = useMemo(() => {
    if (!pushSupported) {
      return {
        title: 'Unavailable here',
        description: 'Push notifications only work in the iPhone or Android app.',
      };
    }
    if (!pushReady || pushBusy) {
      return {
        title: 'Checking this device',
        description: 'Looking up permission and device registration.',
      };
    }
    if (permissionStatus === 'granted' && !isOptedOut && isRegistered) {
      return {
        title: 'Enabled',
        description: 'This device can receive reminders when it is time to check in.',
      };
    }
    if (permissionStatus === 'granted' && isOptedOut) {
      return {
        title: 'Paused',
        description: 'Your phone allows notifications, but this device is opted out inside the app.',
      };
    }
    if (permissionStatus === 'granted') {
      return {
        title: 'Finishing setup',
        description: 'Permission is on. If you just enabled notifications, give the app a moment to register.',
      };
    }
    if (permissionStatus === 'denied') {
      return {
        title: 'Blocked in device settings',
        description: 'Open device settings to allow push for this app.',
      };
    }
    return {
      title: 'Off',
      description: 'Allow push to get check-in reminders on this device.',
    };
  }, [isOptedOut, isRegistered, permissionStatus, pushBusy, pushReady, pushSupported]);

  const resetFormToCurrentUser = useCallback(() => {
    setPreferredName(originalName);
    setGeneratedName(originalGeneratedName);
    setBirthYear(originalBirthYear);
    setEmailAddress(user.email);
  }, [originalBirthYear, originalGeneratedName, originalName, user.email]);

  useEffect(() => {
    resetFormToCurrentUser();
  }, [resetFormToCurrentUser]);

  const openEditModal = () => {
    resetFormToCurrentUser();
    setAccountError('');
    setEditModalVisible(true);
  };

  const closeEditModal = () => {
    if (savingDetails || regeneratingName) return;
    setEditModalVisible(false);
    setAccountError('');
    resetFormToCurrentUser();
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await onLogout();
    } finally {
      setSigningOut(false);
    }
  };

  const handleDeleteAccount = () => {
    if (!onDeleteAccount || deletingAccount) return;
    Alert.alert(
      'Delete account',
      'This will permanently delete your profile and hormone logs. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingAccount(true);
            try {
              await onDeleteAccount();
            } finally {
              setDeletingAccount(false);
            }
          },
        },
      ],
    );
  };

  const handleExportData = async () => {
    if (!onExportData || exportingData) return;
    setExportingData(true);
    try {
      await onExportData();
    } finally {
      setExportingData(false);
    }
  };

  const handleEnablePush = async () => {
    try {
      const enabled = await enablePush();
      if (!enabled && permissionStatus === 'denied') {
        Alert.alert('Notifications blocked', 'Open device settings to allow push notifications.');
      }
    } catch {
      Alert.alert('Push setup failed', 'We could not enable push notifications right now. Please try again.');
    }
  };

  const handleDisablePush = async () => {
    try {
      await disablePush();
    } catch {
      Alert.alert('Unable to pause push', 'We could not update this device right now. Please try again.');
    }
  };

  const handleOpenPushSettings = async () => {
    try {
      await openDeviceSettings();
    } catch {
      Alert.alert('Unable to open settings', 'Please open your device settings manually.');
    }
  };

  const handlePushToggle = async (enabled: boolean) => {
    if (pushBusy) return;
    if (enabled) {
      await handleEnablePush();
      return;
    }
    await handleDisablePush();
  };

  const handleSaveDetails = async () => {
    if (!onSaveAccountDetails) return;
    if (normalizedPreferredName.length < 2) {
      setAccountError('Enter a preferred name with at least 2 characters.');
      return;
    }
    if (!generatedNameValid) {
      setAccountError(
        hasProfile
          ? 'Generated name must be at least 3 characters.'
          : 'Generated name must be at least 3 characters or left blank.',
      );
      return;
    }
    if (!birthYearValid) {
      setAccountError(`Enter a valid birth year between 1900 and ${CURRENT_YEAR}.`);
      return;
    }
    if (!emailValid) {
      setAccountError('Enter a valid email address.');
      return;
    }

    setSavingDetails(true);
    setAccountError('');
    setAccountNotice('');
    try {
      const result = await onSaveAccountDetails({
        name: normalizedPreferredName,
        birthYear: parsedBirthYear,
        username: normalizedGeneratedName || undefined,
        email: normalizedEmail,
      });
      setEditModalVisible(false);
      setAccountNotice(
        result?.message ??
          (result?.emailChangeRequested
            ? 'If confirmation is required, check your inbox for the email update.'
            : 'Account details updated.'),
      );
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : 'Unable to save your account details right now.');
    } finally {
      setSavingDetails(false);
    }
  };

  const handleRegenerateName = async () => {
    if (!onRegenerateGeneratedName || regeneratingName) return;
    setRegeneratingName(true);
    setAccountError('');
    setAccountNotice('');
    try {
      await onRegenerateGeneratedName();
      setAccountNotice('Generated name refreshed.');
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : 'Unable to regenerate your name right now.');
    } finally {
      setRegeneratingName(false);
    }
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={[styles.container, isWide && styles.containerWide]}>
        <View style={[styles.hero, styles.heroBox]}>
          <View style={styles.heroIntro}>
            <Text style={styles.heroEyebrow}>Profile</Text>
            <Text style={styles.heroTitle}>{displayName}</Text>
            <Text style={styles.heroSub}>{user.email}</Text>
            <Text style={styles.heroSub}>Joined {joinedLabel}</Text>
          </View>
          <View style={styles.utilityRow}>
            {onExportData ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleExportData}
                disabled={exportingData}
                style={[styles.utilityButton, styles.exportButton, exportingData && styles.disabled]}
              >
                {exportingData ? (
                  <ActivityIndicator color="#0F140E" />
                ) : (
                  <Text style={[styles.utilityButtonLabel, styles.exportButtonLabel]}>Export Data</Text>
                )}
              </Pressable>
            ) : null}
            {onDeleteAccount ? (
              <Pressable
                accessibilityRole="button"
                onPress={handleDeleteAccount}
                disabled={deletingAccount}
                style={[styles.utilityButton, styles.deleteButton, deletingAccount && styles.disabled]}
              >
                {deletingAccount ? (
                  <ActivityIndicator color="#8A3220" />
                ) : (
                  <Text style={[styles.utilityButtonLabel, styles.deleteButtonLabel]}>Delete Account</Text>
                )}
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={handleLogout}
              disabled={signingOut}
              style={[styles.utilityButton, styles.signOutButton, signingOut && styles.disabled]}
            >
              {signingOut ? (
                <ActivityIndicator color="#0F140E" />
              ) : (
                <Text style={[styles.utilityButtonLabel, styles.signOutButtonLabel]}>Sign Out</Text>
              )}
            </Pressable>
          </View>
        </View>

        <SectionCard>
          <View style={styles.accountHeaderRow}>
            <Text style={styles.cardTitle}>Account Details</Text>
            <Pressable
              accessibilityRole="button"
              onPress={openEditModal}
              style={styles.editButton}
            >
              <Text style={styles.editButtonLabel}>Edit</Text>
            </Pressable>
          </View>
          <Text style={styles.cardDescription}>View your profile details and update them from one place.</Text>
          <View style={styles.summaryStack}>
            <SummaryRow label="Email" value={user.email} />
            <SummaryRow
              label="Generated name"
              value={originalGeneratedName ? `@${originalGeneratedName}` : 'Auto-generate on save'}
            />
          </View>
          {accountNotice ? <Text style={styles.noticeSuccessText}>{accountNotice}</Text> : null}
        </SectionCard>

        <View style={styles.card}>
          <View style={styles.pushCompactRow}>
            <View style={styles.pushCompactCopy}>
              <Text style={styles.pushCompactLabel}>Push notifications</Text>
              <Pressable
                accessibilityLabel="Push notification info"
                accessibilityRole="button"
                onPress={() => setPushInfoVisible(true)}
                style={styles.pushInfoButton}
              >
                <IconSymbol name="info.circle" size={18} color="#5F695C" />
              </Pressable>
            </View>
            <View style={styles.pushCompactActions}>
              {pushBusy ? <ActivityIndicator color="#3C6B3C" /> : null}
              <Switch
                accessibilityLabel="Push notifications"
                accessibilityRole="switch"
                disabled={pushBusy || !pushSupported}
                ios_backgroundColor="#C9C2B1"
                onValueChange={(value) => {
                  void handlePushToggle(value);
                }}
                thumbColor={pushEnabled ? '#FFFFFF' : '#F2EEE3'}
                trackColor={{ false: '#C9C2B1', true: '#3C6B3C' }}
                value={pushEnabled}
              />
            </View>
          </View>
        </View>
      </View>

      <Modal
        animationType={isWide ? 'fade' : 'slide'}
        onRequestClose={closeEditModal}
        transparent
        visible={editModalVisible}
      >
        <View style={[styles.modalOverlay, isWide ? styles.modalOverlayWide : null]}>
          <Pressable style={styles.modalScrim} onPress={closeEditModal} />
          <View style={[styles.modalPanel, isWide ? styles.modalDialog : styles.modalSheet]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderLabel}>Account Details</Text>
              <Pressable
                accessibilityLabel="Close account editor"
                accessibilityRole="button"
                onPress={closeEditModal}
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseButtonLabel}>Close</Text>
              </Pressable>
            </View>

            <ScrollView
              bounces={false}
              contentContainerStyle={styles.modalContent}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.fieldStack}>
                <Text style={styles.fieldLabel}>Email</Text>
                <TextInput
                  value={emailAddress}
                  onChangeText={(value) => {
                    setEmailAddress(value);
                    if (accountError) setAccountError('');
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  placeholder="you@example.com"
                  placeholderTextColor="#5F695C"
                  style={styles.input}
                />
              </View>

              <View style={styles.fieldStack}>
                <Text style={styles.fieldLabel}>Name</Text>
                <TextInput
                  value={preferredName}
                  onChangeText={(value) => {
                    setPreferredName(value.slice(0, 80));
                    if (accountError) setAccountError('');
                  }}
                  autoCapitalize="words"
                  placeholder="John Doe"
                  placeholderTextColor="#5F695C"
                  style={[styles.input, !preferredName.trim() && styles.placeholderScript]}
                />
              </View>

              <View style={styles.fieldStack}>
                <View style={styles.fieldHeaderRow}>
                  <Text style={styles.fieldLabel}>Generated name</Text>
                  {hasProfile && onRegenerateGeneratedName ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        void handleRegenerateName();
                      }}
                      disabled={regeneratingName || savingDetails}
                      style={[styles.inlineActionButton, (regeneratingName || savingDetails) && styles.disabled]}
                    >
                      {regeneratingName ? (
                        <ActivityIndicator color="#3C6B3C" />
                      ) : (
                        <Text style={styles.inlineActionLabel}>Regenerate</Text>
                      )}
                    </Pressable>
                  ) : null}
                </View>
                <View style={styles.generatedNameRow}>
                  <Text style={styles.generatedNamePrefix}>@</Text>
                  <TextInput
                    value={generatedName}
                    onChangeText={(value) => {
                      setGeneratedName(normalizeGeneratedName(value));
                      if (accountError) setAccountError('');
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    placeholder="swift-otter-1234"
                    placeholderTextColor="#5F695C"
                    style={styles.generatedNameInput}
                  />
                </View>
                <Text style={styles.helperText}>
                  {hasProfile
                    ? 'Edit this directly or regenerate a new version.'
                    : 'Leave blank if you want us to auto-generate one for you.'}
                </Text>
              </View>

              <View style={styles.fieldStack}>
                <Text style={styles.fieldLabel}>Birth year</Text>
                <TextInput
                  value={birthYear}
                  onChangeText={(value) => {
                    setBirthYear(value.replace(/[^0-9]/g, '').slice(0, 4));
                    if (accountError) setAccountError('');
                  }}
                  keyboardType="number-pad"
                  maxLength={4}
                  placeholder="1990"
                  placeholderTextColor="#5F695C"
                  style={styles.input}
                />
              </View>

              {accountError ? <Text style={styles.errorText}>{accountError}</Text> : null}
              {accountNotice ? <Text style={styles.noticeSuccessText}>{accountNotice}</Text> : null}
            </ScrollView>

            <View style={styles.modalFooter}>
              <Pressable
                accessibilityRole="button"
                disabled={!canSaveDetails}
                onPress={() => {
                  void handleSaveDetails();
                }}
                style={[styles.modalPrimaryButton, !canSaveDetails && styles.disabled]}
              >
                {savingDetails ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalPrimaryButtonLabel}>Save Changes</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        animationType={isWide ? 'fade' : 'slide'}
        onRequestClose={() => setPushInfoVisible(false)}
        transparent
        visible={pushInfoVisible}
      >
        <View style={[styles.modalOverlay, isWide ? styles.modalOverlayWide : null]}>
          <Pressable style={styles.modalScrim} onPress={() => setPushInfoVisible(false)} />
          <View style={[styles.modalPanel, isWide ? styles.modalDialog : styles.modalSheet]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderLabel}>Push notifications</Text>
              <Pressable
                accessibilityLabel="Close push notification details"
                accessibilityRole="button"
                onPress={() => setPushInfoVisible(false)}
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseButtonLabel}>Close</Text>
              </Pressable>
            </View>

            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>{pushStatus.title}</Text>
              <Text style={styles.modalBody}>{pushStatus.description}</Text>
              <Text style={styles.modalMeta}>
                In-app notifications still appear in your notifications tab even if push is off on
                this device.
              </Text>
            </View>

            {pushSupported && permissionStatus === 'denied' ? (
              <View style={styles.modalFooter}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void handleOpenPushSettings();
                  }}
                  disabled={pushBusy}
                  style={[styles.modalPrimaryButton, pushBusy && styles.disabled]}
                >
                  <Text style={styles.modalPrimaryButtonLabel}>Open Device Settings</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

const SectionCard = ({ children }: { children: ReactNode }) => (
  <View style={styles.card}>{children}</View>
);

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: '#F2EEE3',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 96,
    gap: 14,
  },
  container: {
    width: '100%',
    gap: 12,
  },
  containerWide: {
    width: '50%',
    alignSelf: 'center',
  },
  hero: {
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  heroBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D7D1C2',
  },
  heroIntro: {
    gap: 6,
  },
  heroEyebrow: {
    color: '#2E5530',
    fontSize: 16,
    letterSpacing: 2,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  heroTitle: {
    color: '#3C6B3C',
    fontSize: 22,
    fontWeight: '700',
  },
  heroSub: {
    color: '#0F140E',
    fontSize: 16,
  },
  utilityRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  utilityButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderWidth: 1,
  },
  utilityButtonLabel: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  exportButton: {
    borderColor: '#3C6B3C',
    backgroundColor: '#EEF3E6',
  },
  exportButtonLabel: {
    color: '#0F140E',
  },
  deleteButton: {
    borderColor: '#D8B7AE',
    backgroundColor: '#F4E7E1',
  },
  deleteButtonLabel: {
    color: '#8A3220',
  },
  signOutButton: {
    borderColor: '#C9C2B1',
    backgroundColor: '#FFFFFF',
  },
  signOutButtonLabel: {
    color: '#0F140E',
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D7D1C2',
    backgroundColor: '#FFFFFF',
    padding: 12,
  },
  accountHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F140E',
  },
  editButton: {
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E4C0',
    backgroundColor: '#F2EEE3',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  editButtonLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: '#3C6B3C',
    textTransform: 'uppercase',
  },
  cardDescription: {
    fontSize: 16,
    color: '#5F695C',
    marginTop: 8,
  },
  summaryStack: {
    gap: 10,
    marginTop: 14,
  },
  summaryRow: {
    gap: 4,
    borderRadius: 12,
    backgroundColor: '#F2EEE3',
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  summaryLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  summaryValue: {
    fontSize: 16,
    lineHeight: 22,
    color: '#0F140E',
  },
  noticeSuccessText: {
    color: '#447744',
    fontSize: 15,
    marginTop: 12,
  },
  pushCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  pushCompactCopy: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pushCompactLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F140E',
  },
  pushInfoButton: {
    width: 28,
    height: 28,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pushCompactActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalOverlayWide: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 20, 14, 0.45)',
  },
  modalPanel: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 20,
    gap: 16,
  },
  modalDialog: {
    maxWidth: 440,
    borderRadius: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  modalSheet: {
    minHeight: 280,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalHeaderLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#2E5530',
  },
  modalCloseButton: {
    minHeight: 34,
    borderRadius: 999,
    backgroundColor: '#F2EEE3',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  modalCloseButtonLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F140E',
  },
  modalContent: {
    gap: 12,
  },
  modalTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    color: '#0F140E',
  },
  modalBody: {
    fontSize: 16,
    lineHeight: 24,
    color: '#5F695C',
  },
  modalMeta: {
    fontSize: 14,
    lineHeight: 20,
    color: '#5F695C',
  },
  modalFooter: {
    paddingTop: 4,
  },
  modalPrimaryButton: {
    borderRadius: 14,
    backgroundColor: '#3C6B3C',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  modalPrimaryButtonLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  fieldStack: {
    gap: 6,
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F140E',
  },
  inlineActionButton: {
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E4C0',
    backgroundColor: '#F2EEE3',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  inlineActionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#3C6B3C',
    textTransform: 'uppercase',
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D7D1C2',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0F140E',
  },
  generatedNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D7D1C2',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  generatedNamePrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: '#5F695C',
  },
  generatedNameInput: {
    flex: 1,
    fontSize: 16,
    color: '#0F140E',
    padding: 0,
  },
  helperText: {
    fontSize: 13,
    lineHeight: 18,
    color: '#5F695C',
  },
  placeholderScript: {
    fontStyle: 'italic',
    fontWeight: '300',
  },
  errorText: {
    color: '#8A3220',
    fontSize: 16,
  },
  disabled: {
    opacity: 0.5,
  },
});
