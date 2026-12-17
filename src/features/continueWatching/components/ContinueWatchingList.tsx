import React from 'react';
import {FlatList} from 'react-native';
import {styles} from '../styles/continueWatching.styles';
import {ContinueWatchingItem} from '../types/continueWatching.types';
import {ContinueWatchingCard} from './ContinueWatchingCard';

export const CONTINUE_WATCHING_NUM_COLUMNS = 2;

export interface ContinueWatchingListProps {
  items: ContinueWatchingItem[];
  focusedIndex: number;
  shouldRestoreFocus: boolean;
  onSelectItem: (item: ContinueWatchingItem, index: number) => void;
  onFocusItem: (index: number) => void;
  onMenuEscapeLeft: (index: number) => void;
}

export const ContinueWatchingList = ({
  items,
  focusedIndex,
  shouldRestoreFocus,
  onSelectItem,
  onFocusItem,
  onMenuEscapeLeft,
}: ContinueWatchingListProps) => {
  const safeFocusedIndex = Math.min(
    Math.max(0, focusedIndex),
    Math.max(0, items.length - 1),
  );

  return (
    <FlatList
      data={items}
      numColumns={CONTINUE_WATCHING_NUM_COLUMNS}
      keyExtractor={(item) => item.contentId}
      renderItem={({item, index}) => (
        <ContinueWatchingCard
          item={item}
          index={index}
          hasTVPreferredFocus={shouldRestoreFocus && index === safeFocusedIndex}
          onSelect={onSelectItem}
          onFocus={onFocusItem}
          onMenuEscapeLeft={
            index % CONTINUE_WATCHING_NUM_COLUMNS === 0
              ? () => onMenuEscapeLeft(index)
              : undefined
          }
          testID={`cw-card-${item.contentId}`}
        />
      )}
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
};
