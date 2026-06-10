import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';

import type { MetricDescriptor } from '@/components/vitality/config';
import DescriptorCopyText, {
  getDescriptorToneColor,
} from '@/components/vitality/DescriptorCopyText';
import { useAppTheme } from '@/hooks/useAppTheme';
import InlineFormattedText from '@/components/vitality/InlineFormattedText';
import type { AppPalette } from '@/lib/theme/appTheme';

type DescriptionDialogProps = {
  metric: MetricDescriptor | null;
  onClose: () => void;
  restoreFocus?: (() => void) | null;
  visible: boolean;
  viewportWidth?: number;
};

export default function DescriptionDialog({
  metric,
  onClose,
  restoreFocus,
  visible,
  viewportWidth,
}: DescriptionDialogProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { width } = useWindowDimensions();
  const resolvedWidth = viewportWidth ?? width;
  const isMobile = resolvedWidth < 768;
  const gotItRef = useRef<any>(null);

  const handleClose = useCallback(() => {
    onClose();
    requestAnimationFrame(() => {
      restoreFocus?.();
    });
  }, [onClose, restoreFocus]);

  useEffect(() => {
    if (!visible) return;
    requestAnimationFrame(() => {
      gotItRef.current?.focus?.();
    });
  }, [visible]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, visible]);

  const swipeResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gestureState) =>
          isMobile &&
          Math.abs(gestureState.dy) > Math.abs(gestureState.dx) &&
          gestureState.dy > 10,
        onPanResponderRelease: (_, gestureState) => {
          if (gestureState.dy > 80) {
            handleClose();
          }
        },
      }),
    [handleClose, isMobile],
  );

  if (!metric) {
    return null;
  }

  const supplementalSections = Array.isArray(metric.supplementalSections)
    ? metric.supplementalSections
    : [];

  return (
    <Modal
      animationType={isMobile ? 'slide' : 'fade'}
      onRequestClose={handleClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.scrim} onPress={handleClose} />
        <View
          accessibilityViewIsModal
          style={[styles.panel, isMobile ? styles.sheetPanel : styles.dialogPanel]}
          {...(isMobile ? swipeResponder.panHandlers : {})}
        >
          {isMobile ? <View style={styles.handle} /> : null}
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            testID="description-dialog-scroll"
          >
            <Text style={styles.title}>{metric.label}</Text>
            <Text style={styles.definition}>{metric.definition}</Text>

            {supplementalSections.length ? (
              <View style={styles.noteSection}>
                {supplementalSections.map((section) => (
                  <View key={section.title} style={styles.noteCard}>
                    <Text style={styles.noteCardTitle}>{section.title}</Text>
                    {(section.paragraphs ?? []).map((paragraph, index) => (
                      <InlineFormattedText
                        key={`${section.title}-paragraph-${index}`}
                        boldStyle={styles.noteInlineBold}
                        style={styles.noteCardDescription}
                        text={paragraph}
                      />
                    ))}
                    {(section.bullets ?? []).length ? (
                      <View style={styles.noteBulletList}>
                        {(section.bullets ?? []).map((bullet, index) => (
                          <View
                            key={`${section.title}-bullet-${index}`}
                            style={styles.noteBulletRow}
                          >
                            <Text style={styles.noteBulletGlyph}>•</Text>
                            <InlineFormattedText
                              boldStyle={styles.noteInlineBold}
                              style={styles.noteBulletText}
                              text={bullet}
                            />
                          </View>
                        ))}
                      </View>
                    ) : null}
                    {(section.citations ?? []).length ? (
                      <View style={styles.noteBulletList}>
                        {(section.citations ?? []).map((citation, index) => (
                          <View
                            key={`${section.title}-citation-${index}`}
                            style={styles.noteBulletRow}
                          >
                            <Text style={styles.noteBulletGlyph}>•</Text>
                            <InlineFormattedText
                              boldStyle={styles.noteInlineBold}
                              style={styles.noteBulletText}
                              text={citation}
                            />
                          </View>
                        ))}
                      </View>
                    ) : null}
                    {section.keyTakeaway ? (
                      <View style={styles.takeawayCard}>
                        <Text style={styles.takeawayLabel}>Key takeaway</Text>
                        <InlineFormattedText
                          boldStyle={styles.noteInlineBold}
                          style={styles.takeawayText}
                          text={section.keyTakeaway}
                        />
                      </View>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            <View style={styles.scaleSection}>
              <View style={styles.scaleCard}>
                <View style={styles.badge}>
                  <Text style={styles.badgeLabel}>0</Text>
                </View>
                <View style={styles.scaleCopy}>
                  <DescriptorCopyText
                    bracketStyle={styles.scaleAnchorBracket}
                    lineStyle={styles.scaleAnchor}
                    text={metric.low.anchor}
                    toneColor={getDescriptorToneColor(0)}
                  />
                  {metric.low.detail ? (
                    <Text style={styles.scaleDetail}>{metric.low.detail}</Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.scaleCard}>
                <View style={styles.badge}>
                  <Text style={styles.badgeLabel}>10</Text>
                </View>
                <View style={styles.scaleCopy}>
                  <DescriptorCopyText
                    bracketStyle={styles.scaleAnchorBracket}
                    lineStyle={styles.scaleAnchor}
                    text={metric.high.anchor}
                    toneColor={getDescriptorToneColor(10)}
                  />
                  {metric.high.detail ? (
                    <Text style={styles.scaleDetail}>{metric.high.detail}</Text>
                  ) : null}
                </View>
              </View>
            </View>

            <Pressable
              ref={gotItRef}
              accessibilityRole="button"
              onPress={handleClose}
              style={styles.primaryButton}
              testID="description-dialog-dismiss"
            >
              <Text style={styles.primaryButtonLabel}>Got it</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: palette.overlay,
    },
    scrim: {
      ...StyleSheet.absoluteFillObject,
    },
    panel: {
      backgroundColor: palette.backgroundElevated,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      overflow: 'hidden',
    },
    sheetPanel: {
      paddingTop: 10,
      maxHeight: '88%',
    },
    dialogPanel: {
      alignSelf: 'center',
      width: '92%',
      maxWidth: 520,
      maxHeight: '82%',
      marginBottom: 48,
      borderRadius: 24,
      paddingTop: 4,
      borderWidth: 1,
      borderColor: palette.border,
    },
    handle: {
      alignSelf: 'center',
      width: 48,
      height: 5,
      borderRadius: 999,
      backgroundColor: palette.border,
      marginBottom: 4,
    },
    content: {
      paddingHorizontal: 20,
      paddingBottom: 20,
      paddingTop: 12,
      gap: 16,
    },
    title: {
      color: palette.text,
      fontSize: 22,
      fontWeight: '800',
    },
    definition: {
      color: palette.textMuted,
      fontSize: 15,
      lineHeight: 22,
    },
    scaleSection: {
      gap: 12,
    },
    noteSection: {
      gap: 12,
    },
    noteCard: {
      gap: 8,
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceMuted,
    },
    noteCardTitle: {
      color: palette.text,
      fontSize: 15,
      fontWeight: '800',
    },
    noteCardDescription: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    noteInlineBold: {
      fontWeight: '700',
    },
    notePrompt: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '700',
      lineHeight: 20,
    },
    noteBulletList: {
      gap: 6,
    },
    noteBulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    noteBulletGlyph: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    noteBulletText: {
      flex: 1,
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    takeawayCard: {
      gap: 4,
      padding: 14,
      borderRadius: 18,
      backgroundColor:
        palette.background === '#0F140E' ? 'rgba(68, 119, 68, 0.16)' : '#EEF3E6',
      borderWidth: 1,
      borderColor:
        palette.background === '#0F140E' ? 'rgba(124, 192, 124, 0.28)' : '#C7D8AF',
    },
    takeawayLabel: {
      color: palette.accent,
      fontSize: 13,
      fontWeight: '800',
      letterSpacing: 0.2,
      textTransform: 'uppercase',
    },
    takeawayText: {
      color: palette.text,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '600',
    },
    scaleCard: {
      flexDirection: 'row',
      gap: 12,
      padding: 14,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceMuted,
    },
    badge: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.primary,
    },
    badgeLabel: {
      color: palette.surface,
      fontSize: 14,
      fontWeight: '800',
    },
    scaleCopy: {
      flex: 1,
      gap: 4,
    },
    scaleAnchor: {
      color: palette.text,
      fontSize: 17,
      lineHeight: 22,
      fontWeight: '800',
    },
    scaleAnchorBracket: {
      fontSize: 14,
      lineHeight: 18,
      fontWeight: '800',
    },
    scaleDetail: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    primaryButton: {
      minHeight: 46,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.primary,
      paddingHorizontal: 18,
    },
    primaryButtonLabel: {
      color: palette.surface,
      fontSize: 16,
      fontWeight: '700',
    },
  });
