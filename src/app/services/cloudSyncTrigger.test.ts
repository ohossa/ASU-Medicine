import { afterEach, expect, it, vi } from 'vitest';
import { flushPendingCloudSync, triggerCloudSync } from './cloudSyncTrigger';

afterEach(() => {
  flushPendingCloudSync();
  vi.useRealTimers();
});

it('debounces preferences and flushes the last pending update exactly once', () => {
  vi.useFakeTimers();
  const sync = vi.fn();
  window.addEventListener('trigger-cloud-sync', sync);

  try {
    triggerCloudSync();
    vi.advanceTimersByTime(2_900);
    triggerCloudSync();
    vi.advanceTimersByTime(2_900);
    expect(sync).not.toHaveBeenCalled();

    flushPendingCloudSync();
    vi.advanceTimersByTime(3_000);
    expect(sync).toHaveBeenCalledTimes(1);

    triggerCloudSync();
    triggerCloudSync(true);
    vi.advanceTimersByTime(3_000);
    expect(sync).toHaveBeenCalledTimes(2);
  } finally {
    window.removeEventListener('trigger-cloud-sync', sync);
  }
});
