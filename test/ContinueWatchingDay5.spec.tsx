import 'react-native';
import React from 'react';
import {Image} from 'react-native';
import {fireEvent, render} from '@testing-library/react-native';
import {ContinueWatchingCard} from '../src/features/continueWatching/components/ContinueWatchingCard';
import {ContentRow} from '../src/components/molecules/ContentRow';
import {ContinueWatchingItem} from '../src/features/continueWatching/types/continueWatching.types';

const sampleItem: ContinueWatchingItem = {
  id: 'interstellar',
  contentId: 'interstellar',
  contentType: 'movie',
  title: 'Interstellar',
  image: {uri: 'https://broken.example.com/missing.jpg'},
  videoUrl: 'https://example.com/interstellar.mp4',
  progress: 0.4,
  progressPercent: 40,
  currentTime: 1440,
  duration: 3600,
  remainingSeconds: 2160,
  updatedAt: '2026-12-17T10:00:00.000Z',
  hasCatalogMatch: true,
  rawContent: {
    id: 'interstellar',
    title: 'Interstellar',
    image: {uri: 'https://broken.example.com/missing.jpg'},
    videoUrl: 'https://example.com/interstellar.mp4',
  },
};

describe('Day 5 — Continue Watching Image Fallback, Double-Tap Guard & Cleanup', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('falls back to local placeholder artwork when remote image fails to load', () => {
    const screen = render(
      <ContinueWatchingCard
        item={sampleItem}
        index={0}
        onSelect={jest.fn()}
      />,
    );

    const img = screen.UNSAFE_getByType(Image);
    expect(img.props.source).toEqual({
      uri: 'https://broken.example.com/missing.jpg',
    });

    fireEvent(img, 'error');

    const updatedImg = screen.UNSAFE_getByType(Image);
    expect(updatedImg.props.source).not.toEqual({
      uri: 'https://broken.example.com/missing.jpg',
    });
  });

  it('prevents accidental double activation within 300ms and cleans up timer on unmount', () => {
    const onSelect = jest.fn();
    const screen = render(
      <ContinueWatchingCard
        item={sampleItem}
        index={0}
        onSelect={onSelect}
      />,
    );

    const card = screen.getByTestId('cw-card-interstellar');
    fireEvent.press(card);
    fireEvent.press(card);

    expect(onSelect).toHaveBeenCalledTimes(1);

    // Unmount before 300ms timer expires should not throw or leak
    screen.unmount();
    jest.advanceTimersByTime(500);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('renders View All button on ContentRow when onViewAllPress is provided and triggers navigation', () => {
    const onViewAllPress = jest.fn();
    const screen = render(
      <ContentRow
        row={{
          id: 'continue-watching',
          title: 'Continue Watching',
          layout: 'horizontal',
          items: [sampleItem.rawContent],
        }}
        onContentFocus={jest.fn()}
        onViewAllPress={onViewAllPress}
        viewAllTestID="continue-watching-view-all"
      />,
    );

    const viewAllBtn = screen.getByTestId('continue-watching-view-all');
    expect(viewAllBtn).toBeTruthy();
    fireEvent.press(viewAllBtn);
    expect(onViewAllPress).toHaveBeenCalledTimes(1);
  });
});
