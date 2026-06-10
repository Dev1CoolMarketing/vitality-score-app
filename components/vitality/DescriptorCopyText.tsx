import { useMemo } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';

type DescriptorCopyTextProps = {
  align?: 'left' | 'center';
  emphasisTarget?: 'bracket' | 'primary';
  containerStyle?: StyleProp<ViewStyle>;
  lineStyle?: StyleProp<TextStyle>;
  bracketStyle?: StyleProp<TextStyle>;
  primaryStyle?: StyleProp<TextStyle>;
  text: string;
  toneColor: string;
};

const BRACKET_PATTERN = /(\[[^\]]+\])/g;
const stripBracketDelimiters = (value: string) =>
  value.replace(/^\[/, '').replace(/\]$/, '');

const splitBracketSegments = (line: string, lineIndex: number) => {
  if (!/\[[^\]]+\]/.test(line)) {
    return [{ bracketed: lineIndex > 0, value: line }];
  }

  return line
    .split(BRACKET_PATTERN)
    .filter(Boolean)
    .map((segment) => ({
      bracketed: /^\[[^\]]+\]$/.test(segment),
      value: /^\[[^\]]+\]$/.test(segment)
        ? stripBracketDelimiters(segment)
        : segment,
    }));
};

export const getDescriptorToneColor = (score: number) => {
  if (score <= 3) return '#8A3220';
  if (score <= 6) return '#B7791F';
  return '#2E5530';
};

export default function DescriptorCopyText({
  align = 'left',
  bracketStyle,
  containerStyle,
  emphasisTarget = 'bracket',
  lineStyle,
  primaryStyle,
  text,
  toneColor,
}: DescriptorCopyTextProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const lines = text.split('\n');

  return (
    <View style={[styles.container, containerStyle]}>
      {lines.map((line, lineIndex) => (
        <Text
          key={`${line}-${lineIndex}`}
          style={[styles.line, { textAlign: align }, lineStyle]}
        >
          {splitBracketSegments(line, lineIndex).map((segment, segmentIndex) => (
            <Text
              key={`${segment.value}-${segmentIndex}`}
              style={
                segment.bracketed
                  ? [
                      styles.bracketText,
                      emphasisTarget === 'bracket' ? { color: toneColor } : null,
                      bracketStyle,
                    ]
                  : [
                      styles.primaryText,
                      emphasisTarget === 'primary' ? { color: toneColor } : null,
                      primaryStyle,
                    ]
              }
            >
              {segment.value}
            </Text>
          ))}
        </Text>
      ))}
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    container: {
      gap: 2,
    },
    line: {
      color: palette.text,
    },
    primaryText: {
      color: palette.text,
      fontWeight: '800',
    },
    bracketText: {
      fontStyle: 'italic',
      fontWeight: '400',
    },
  });
