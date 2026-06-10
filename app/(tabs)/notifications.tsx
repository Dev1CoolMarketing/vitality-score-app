import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { useLoginRedirect } from '@/hooks/useLoginRedirect';
import { useNotifications } from '@/hooks/useNotifications';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useAuth } from '@/hooks/useAuth';
import type { NotificationItem } from '@/lib/api/notifications';
import { getNotificationTarget } from '@/lib/notificationTargets';

function formatNotificationTimestamp(value: string) {
  return new Date(value).toLocaleString();
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { status } = useAuth();
  const { width } = useWindowDimensions();
  const { pushLogin } = useLoginRedirect();
  const { items, isLoading, isFetching, isError, refresh, markRead } = useNotifications();
  const [selectedNotificationId, setSelectedNotificationId] = useState<string | null>(null);
  const isWide = width >= 768;

  useFocusEffect(
    useCallback(() => {
      if (status === 'authenticated') {
        void refresh();
      }
    }, [refresh, status]),
  );

  const { refreshing, onRefresh } = usePullToRefresh({ extraRefresh: refresh });
  const selectedNotification = useMemo(
    () => items.find((item) => item.id === selectedNotificationId) ?? null,
    [items, selectedNotificationId],
  );
  const selectedTarget = useMemo(
    () => getNotificationTarget(selectedNotification?.metadata),
    [selectedNotification],
  );
  const selectedCtaLabel = selectedTarget?.label ?? 'Close';

  const closeModal = useCallback(() => {
    setSelectedNotificationId(null);
  }, []);

  const openNotification = useCallback(
    async (item: NotificationItem) => {
      setSelectedNotificationId(item.id);

      if (!item.readAt) {
        try {
          await markRead(item.id);
        } catch {
          // Ignore read failures; user can retry.
        }
      }
    },
    [markRead],
  );

  const handleModalAction = useCallback(() => {
    if (selectedTarget?.kind === 'internal') {
      closeModal();
      router.push(selectedTarget.href as never);
      return;
    }

    if (selectedTarget?.kind === 'external') {
      closeModal();
      void Linking.openURL(selectedTarget.href).catch(() => {
        Alert.alert('Unable to open link', 'This notification link could not be opened.');
      });
      return;
    }

    closeModal();
  }, [closeModal, router, selectedTarget]);

  if (status !== 'authenticated') {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Sign in to view notifications</Text>
        <Pressable style={styles.button} onPress={pushLogin} accessibilityRole="button">
          <Text style={styles.buttonText}>Go to login</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <Text style={styles.title}>Notifications</Text>
      {isLoading || (isFetching && items.length === 0) ? <Text style={styles.subtitle}>Loading…</Text> : null}
      {isError ? <Text style={styles.error}>Unable to load notifications.</Text> : null}
      {!isLoading && !isError && items.length === 0 ? (
        <Text style={styles.subtitle}>No notifications yet.</Text>
      ) : (
        items.map((item) => {
          const isUnread = !item.readAt;
          return (
            <Pressable
              key={item.id}
              style={[styles.card, isUnread && styles.cardUnread]}
              onPress={() => {
                void openNotification(item);
              }}
              accessibilityRole="button"
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>{item.title}</Text>
                {isUnread ? <Text style={styles.badge}>NEW</Text> : null}
              </View>
              <Text style={styles.cardBody}>{item.body}</Text>
              <Text style={styles.cardMeta}>{formatNotificationTimestamp(item.createdAt)}</Text>
            </Pressable>
          );
        })
      )}

      <Modal
        animationType={isWide ? 'fade' : 'slide'}
        onRequestClose={closeModal}
        transparent
        visible={Boolean(selectedNotification)}
      >
        <View style={[styles.modalOverlay, isWide ? styles.modalOverlayWide : null]}>
          <Pressable style={styles.modalScrim} onPress={closeModal} />
          <View style={[styles.modalPanel, isWide ? styles.modalDialog : styles.modalSheet]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalHeaderLabel}>Notification</Text>
              <Pressable
                accessibilityLabel="Close notification"
                accessibilityRole="button"
                onPress={closeModal}
                style={styles.modalCloseButton}
              >
                <Text style={styles.modalCloseButtonLabel}>Close</Text>
              </Pressable>
            </View>

            {selectedNotification ? (
              <ScrollView
                bounces={false}
                contentContainerStyle={styles.modalContent}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.modalTitle}>{selectedNotification.title}</Text>
                <Text style={styles.modalBody}>{selectedNotification.body}</Text>
                <Text style={styles.modalMeta}>{formatNotificationTimestamp(selectedNotification.createdAt)}</Text>
              </ScrollView>
            ) : null}

            <View style={styles.modalFooter}>
              <Pressable
                accessibilityRole="button"
                onPress={handleModalAction}
                style={styles.modalPrimaryButton}
              >
                <Text style={styles.modalPrimaryButtonLabel}>{selectedCtaLabel}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2EEE3',
  },
  content: {
    padding: 16,
    gap: 12,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#F2EEE3',
    gap: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F140E',
  },
  subtitle: {
    fontSize: 16,
    color: '#5F695C',
  },
  error: {
    fontSize: 16,
    color: '#8A3220',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#D7D1C2',
    gap: 8,
  },
  cardUnread: {
    borderColor: '#3C6B3C',
    shadowColor: '#3C6B3C',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F140E',
    flex: 1,
  },
  badge: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3C6B3C',
  },
  cardBody: {
    fontSize: 15,
    color: '#5F695C',
  },
  cardMeta: {
    fontSize: 12,
    color: '#5F695C',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  button: {
    backgroundColor: '#3C6B3C',
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 20, 14, 0.42)',
  },
  modalOverlayWide: {
    justifyContent: 'center',
  },
  modalScrim: {
    ...StyleSheet.absoluteFillObject,
  },
  modalPanel: {
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  modalSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingTop: 10,
  },
  modalDialog: {
    alignSelf: 'center',
    width: '92%',
    maxWidth: 520,
    maxHeight: '82%',
    borderRadius: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 16 : 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#D7D1C2',
  },
  modalHeaderLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5F695C',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  modalCloseButton: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  modalCloseButtonLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3C6B3C',
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 24,
    gap: 14,
  },
  modalTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
    color: '#0F140E',
  },
  modalBody: {
    fontSize: 16,
    lineHeight: 24,
    color: '#5F695C',
  },
  modalMeta: {
    fontSize: 12,
    color: '#5F695C',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  modalFooter: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: Platform.OS === 'ios' ? 22 : 18,
    borderTopWidth: 1,
    borderTopColor: '#D7D1C2',
  },
  modalPrimaryButton: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#3C6B3C',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  modalPrimaryButtonLabel: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
