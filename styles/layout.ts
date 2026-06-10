import { StyleSheet } from 'react-native';

export const CONTENT_MAX_WIDTH = '87.5%';

export const layoutStyles = StyleSheet.create({
  constrained: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
});
