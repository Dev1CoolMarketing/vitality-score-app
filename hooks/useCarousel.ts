import { useCallback, useMemo, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

type UseCarouselOptions = {
  itemsPerPage?: number;
  itemGap?: number;
  peek?: number;
  minItemWidth?: number;
  initialItemWidth?: number;
  totalItems?: number;
};

export const useCarousel = (options: UseCarouselOptions = {}) => {
  const {
    itemsPerPage = 1,
    itemGap = 0,
    peek = 0,
    minItemWidth = 0,
    initialItemWidth = 0,
    totalItems,
  } = options;

  const [containerWidth, setContainerWidth] = useState(initialItemWidth);
  const [activeIndex, setActiveIndex] = useState(0);

  const clampIndex = useCallback(
    (value: number) => {
      if (typeof totalItems === 'number') {
        return Math.max(0, Math.min(totalItems - 1, value));
      }
      return Math.max(0, value);
    },
    [totalItems],
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const width = event.nativeEvent.layout.width;
      if (width > 0 && Math.abs(width - containerWidth) > 1) {
        setContainerWidth(width);
      }
    },
    [containerWidth],
  );

  const effectiveWidth = containerWidth || initialItemWidth || 0;
  const totalGap = itemGap * Math.max(0, itemsPerPage - 1);

  const itemWidth = useMemo(() => {
    if (itemsPerPage <= 0) {
      return 0;
    }
    if (!effectiveWidth) {
      return Math.max(minItemWidth, initialItemWidth);
    }
    const raw =
      itemsPerPage === 1
        ? effectiveWidth - peek
        : (effectiveWidth - peek - totalGap) / itemsPerPage;
    return Math.max(minItemWidth, raw);
  }, [effectiveWidth, itemsPerPage, peek, totalGap, minItemWidth, initialItemWidth]);

  const snapInterval =
    itemsPerPage === 1 ? itemWidth || effectiveWidth : itemWidth + itemGap;

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!snapInterval || !Number.isFinite(snapInterval)) return;
      const offsetX = event.nativeEvent.contentOffset.x;
      const nextIndex = clampIndex(Math.round(offsetX / snapInterval));
      setActiveIndex(nextIndex);
    },
    [snapInterval, clampIndex],
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!snapInterval || !Number.isFinite(snapInterval)) return;
      const offsetX = event.nativeEvent.contentOffset.x;
      const nextIndex = clampIndex(Math.round(offsetX / snapInterval));
      setActiveIndex((prev) => (prev === nextIndex ? prev : nextIndex));
    },
    [snapInterval, clampIndex],
  );

  return {
    itemWidth,
    snapInterval,
    handleLayout,
    handleMomentumEnd,
    handleScroll,
    activeIndex,
    setActiveIndex,
  };
};

export type UseCarouselReturn = ReturnType<typeof useCarousel>;
