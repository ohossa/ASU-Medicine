import { useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, CloudOff, RefreshCw } from 'lucide-react';
import { useCloudSyncStatus } from '../hooks/useCloudSync';
import { useOptionalLearning } from '../learning/LearningProvider';

export function UserSyncPill({ children }: { children?: ReactNode }) {
  const { status, lastSyncedAt, syncNow } = useCloudSyncStatus();
  const learning = useOptionalLearning();
  const [manual, setManual] = useState(false);
  const pending = learning?.pending ?? 0;
  const syncing = manual || status === 'syncing' || learning?.syncing;
  const offline = status === 'offline';
  const failed = status === 'error' || Boolean(learning?.error);
  const label = syncing ? 'Syncing progress…'
    : offline ? 'Offline. Progress is saved on this device.'
    : pending ? `${pending} learning ${pending === 1 ? 'update' : 'updates'} waiting to sync`
    : failed ? 'Progress sync needs attention'
    : lastSyncedAt ? 'Progress synced' : 'Sync progress';
  const Icon = syncing || pending ? RefreshCw : offline ? CloudOff : failed ? AlertCircle : CheckCircle2;

  return (
    <div className="flex items-center gap-0.5">
      <button
        type="button"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-[var(--study-muted)] hover:bg-[var(--study-wash)]"
        disabled={syncing || offline}
        title={label}
        aria-label={label}
        onClick={async () => {
          setManual(true);
          try {
            await Promise.all([syncNow(), learning?.retry()]);
          } finally {
            setManual(false);
          }
        }}
      >
        <Icon size={18} aria-hidden="true" className={syncing ? 'motion-safe:animate-spin' : undefined} />
      </button>
      {children}
    </div>
  );
}
