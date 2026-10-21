import { act, renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { MODAL_HANDOFF_FALLBACK_MS, useModalHandoff } from '@/hooks/useModalHandoff';

const originalOS = Platform.OS;

const setPlatform = (os: typeof Platform.OS) => {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
};

describe('useModalHandoff', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    setPlatform(originalOS);
  });

  // Opening in the same render as the previous modal closes is what stranded an
  // invisible modal over the screen on iOS.
  it('holds the next modal on iOS until the closing one is dismissed', () => {
    setPlatform('ios');
    const open = jest.fn();
    const { result } = renderHook(() => useModalHandoff(open));

    act(() => result.current.queue('walkthrough'));
    expect(open).not.toHaveBeenCalled();

    act(() => result.current.onDismiss());
    expect(open).toHaveBeenCalledWith('walkthrough');

    // The fallback must not open it a second time.
    act(() => jest.advanceTimersByTime(MODAL_HANDOFF_FALLBACK_MS));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('opens on the fallback timer if no dismiss event arrives', () => {
    setPlatform('ios');
    const open = jest.fn();
    const { result } = renderHook(() => useModalHandoff(open));

    act(() => result.current.queue('preferences'));
    act(() => jest.advanceTimersByTime(MODAL_HANDOFF_FALLBACK_MS - 1));
    expect(open).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(1));
    expect(open).toHaveBeenCalledWith('preferences');
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('waits for the dismiss on web too', () => {
    setPlatform('web');
    const open = jest.fn();
    const { result } = renderHook(() => useModalHandoff(open));

    act(() => result.current.queue('walkthrough'));
    expect(open).not.toHaveBeenCalled();
    act(() => result.current.onDismiss());
    expect(open).toHaveBeenCalledWith('walkthrough');
  });

  // Android never fires onDismiss and stacks dialogs safely.
  it('opens straight away on Android', () => {
    setPlatform('android');
    const open = jest.fn();
    const { result } = renderHook(() => useModalHandoff(open));

    act(() => result.current.queue('walkthrough'));
    expect(open).toHaveBeenCalledWith('walkthrough');
  });

  it('ignores dismissals with nothing queued', () => {
    setPlatform('ios');
    const open = jest.fn();
    const { result } = renderHook(() => useModalHandoff(open));

    act(() => result.current.onDismiss());
    expect(open).not.toHaveBeenCalled();
  });
});
