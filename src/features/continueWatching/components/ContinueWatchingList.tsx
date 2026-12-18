import React, {useCallback, useEffect, useMemo, useRef} from 'react';
import {FlatList, useWindowDimensions} from 'react-native';
import {
  CARD_ROW_GAP,
  getResponsiveCardDimensions,
  styles,
} from '../styles/continueWatching.styles';
import {ContinueWatchingItem} from '../types/continueWatching.types';
import {ContinueWatchingCard} from './ContinueWatchingCard';

export const CONTINUE_WATCHING_NUM_COLUMNS = 2;

export interface ContinueWatchingListProps {
  items: ContinueWatchingItem[];
  focusedIndex: number;
  shouldRestoreFocus: boolean;
  restoreFocusVersion?: number;
  onSelectItem: (item: ContinueWatchingItem, index: number) => void;
  onFocusItem: (index: number) => void;
  onMenuEscapeLeft: (index: number) => void;
}

export const ContinueWatchingList = React.memo(
  ({
    items,
    focusedIndex,
    shouldRestoreFocus,
    restoreFocusVersion = 0,
    onSelectItem,
    onFocusItem,
    onMenuEscapeLeft,
  }: ContinueWatchingListProps) => {
    const listRef = useRef<FlatList<ContinueWatchingItem>>(null);
    const {width: windowWidth} = useWindowDimensions();
    const {width: cardWidth, height: cardHeight, imageHeight: cardImageHeight} =
      useMemo(() => getResponsiveCardDimensions(windowWidth), [windowWidth]);

    const safeFocusedIndex = Math.min(
      Math.max(0, focusedIndex),
      Math.max(0, items.length - 1),
    );

    const rowHeight = cardHeight + CARD_ROW_GAP;

    useEffect(() => {
      if (
        shouldRestoreFocus &&
        restoreFocusVersion > 0 &&
        items.length > 0 &&
        safeFocusedIndex >= CONTINUE_WATCHING_NUM_COLUMNS
      ) {
        const rowIndex = Math.floor(
          safeFocusedIndex / CONTINUE_WATCHING_NUM_COLUMNS,
        );
        listRef.current?.scrollToOffset({
          offset: Math.max(0, rowIndex * rowHeight),
          animated: true,
        });
      }
    }, [items.length, restoreFocusVersion, rowHeight, safeFocusedIndex, shouldRestoreFocus]);

    const getItemLayout = useCallback(
      (_data: ArrayLike<ContinueWatchingItem> | null | undefined, index: number) => {
        const rowIndex = Math.floor(index / CONTINUE_WATCHING_NUM_COLUMNS);
        return {
          length: rowHeight,
          offset: rowHeight * rowIndex,
          index,
        };
      },
      [rowHeight],
    );

    const renderItem = useCallback(
      ({item, index}: {item: ContinueWatchingItem; index: number}) => (
        <ContinueWatchingCard
          item={item}
          index={index}
          hasTVPreferredFocus={shouldRestoreFocus && index === safeFocusedIndex}
          restoreFocusVersion={restoreFocusVersion}
          cardWidth={cardWidth}
          cardHeight={cardHeight}
          cardImageHeight={cardImageHeight}
          onSelect={onSelectItem}
          onFocus={onFocusItem}
          onMenuEscapeLeft={
            index % CONTINUE_WATCHING_NUM_COLUMNS === 0
              ? () => onMenuEscapeLeft(index)
              : undefined
          }
          testID={`cw-card-${item.contentId}`}
        />
      ),
      [
        cardHeight,
        cardImageHeight,
        cardWidth,
        onFocusItem,
        onMenuEscapeLeft,
        onSelectItem,
        restoreFocusVersion,
        safeFocusedIndex,
        shouldRestoreFocus,
      ],
    );

    return (
      <FlatList
        ref={listRef}
        data={items}
        numColumns={CONTINUE_WATCHING_NUM_COLUMNS}
        keyExtractor={(item) => item.contentId}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        columnWrapperStyle={styles.columnWrapper}
        contentContainerStyle={styles.gridContent}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={false}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        testID="continue-watching-list"
      />
    );
  },
);
