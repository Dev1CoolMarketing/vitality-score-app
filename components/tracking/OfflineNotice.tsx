import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CloudOff } from 'lucide-react-native';
import dayjs from 'dayjs';

import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';

const formatSavedAt = (savedAt: string) => {
  const saved = dayjs(savedAt);
  if (!saved.isValid()) return null;
  return saved.isSame(dayjs(), 'day')
    ? `saved ${saved.format('h:mm A')}`
    : `saved ${saved.format('MMM D, h:mm A')}`;
};

type OfflineNoticeProps = {
  /** When null we have nothing cached, so the copy must not promise data. */
  savedAt?: string | null;
};

/**
 * Shown whenever a request failed because the device is offline. Deliberately states the
 * age of the data — "you are offline" alone would leave the user unsure whether the numbers
 * on screen are current.
 */
export default function OfflineNotice({ savedAt }: OfflineNoticeProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const savedLabel = savedAt ? formatSavedAt(savedAt) : null;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel={
        savedLabel
          ? `You are offline. Showing your saved data, ${savedLabel}. New entries cannot be saved until you reconnect.`
          : 'You are offline. No saved data is available on this device yet.'
      }
      style={styles.container}
    >
      <CloudOff color={palette.warningText} size={16} />
      <Text style={styles.text}>
        {savedLabel ? (
          <>
            <Text style={styles.strong}>Offline</Text>
            {` · showing your saved data (${savedLabel}). Reconnect to refresh or add entries.`}
          </>
        ) : (
          <>
            <Text style={styles.strong}>Offline</Text>
            {' · nothing saved on this device yet. Reconnect to load your history.'}
          </>
        )}
      </Text>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: palette.warningText,
      backgroundColor: palette.surfaceInset,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    text: {
      flex: 1,
      color: palette.text,
      fontSize: 13,
      lineHeight: 18,
    },
    strong: {
      fontWeight: '800',
    },
  });
