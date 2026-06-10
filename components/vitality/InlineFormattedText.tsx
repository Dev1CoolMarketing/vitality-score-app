import { Text, type StyleProp, type TextStyle } from 'react-native';

type InlineFormattedTextProps = {
  boldStyle?: StyleProp<TextStyle>;
  style?: StyleProp<TextStyle>;
  text: string;
};

const MARKDOWN_BOLD_PATTERN = /(\*\*[^*]+\*\*|__[^_]+__)/;

const getMarkdownBoldSegments = (
  text: string,
): { bold: boolean; text: string }[] =>
  text
    .split(MARKDOWN_BOLD_PATTERN)
    .map((segment) => {
      if (/^\*\*[^*]+\*\*$/.test(segment)) {
        return { bold: true, text: segment.slice(2, -2) };
      }
      if (/^__[^_]+__$/.test(segment)) {
        return { bold: true, text: segment.slice(2, -2) };
      }
      return { bold: false, text: segment };
    })
    .filter((segment) => segment.text.length > 0);

export default function InlineFormattedText({
  boldStyle,
  style,
  text,
}: InlineFormattedTextProps) {
  const segments = getMarkdownBoldSegments(text);

  return (
    <Text style={style}>
      {segments.map((segment, index) => (
        <Text
          key={`${segment.text}-${index}`}
          style={segment.bold ? boldStyle : undefined}
        >
          {segment.text}
        </Text>
      ))}
    </Text>
  );
}
