import React, { type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getTraceErrorDetails, recordStartupTrace } from '@/lib/startupTrace';

type AppErrorBoundaryProps = {
  children: ReactNode;
};

type AppErrorBoundaryState = {
  error: Error | null;
  referenceId: string | null;
};

export class AppErrorBoundary extends React.Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = {
    error: null,
    referenceId: null,
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      error,
      referenceId: `startup-${Date.now()}`,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    recordStartupTrace('react_error_boundary_caught', {
      ...getTraceErrorDetails(error),
      componentStack: errorInfo.componentStack,
    });
  }

  private handleRetry = () => {
    recordStartupTrace('react_error_boundary_retry');
    this.setState({ error: null, referenceId: null });
  };

  render() {
    const { error, referenceId } = this.state;

    if (!error) {
      return this.props.children;
    }

    return (
      <View style={styles.page}>
        <View style={styles.card}>
          <Text style={styles.title}>The app hit a startup problem.</Text>
          <Text style={styles.body}>
            A diagnostic trace was saved so the failure is easier to inspect in the next build.
          </Text>
          {referenceId ? <Text style={styles.reference}>Reference: {referenceId}</Text> : null}
          {__DEV__ ? <Text style={styles.debug}>{error.message}</Text> : null}
          <Pressable onPress={this.handleRetry} style={styles.button}>
            <Text style={styles.buttonLabel}>Try again</Text>
          </Pressable>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: '#F2EEE3',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    gap: 12,
    padding: 24,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(15, 20, 14, 0.08)',
    shadowColor: '#0F140E',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F140E',
  },
  body: {
    fontSize: 16,
    lineHeight: 22,
    color: '#5F695C',
  },
  reference: {
    fontSize: 14,
    color: '#5F695C',
  },
  debug: {
    fontSize: 14,
    color: '#8A3220',
  },
  button: {
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#3C6B3C',
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
