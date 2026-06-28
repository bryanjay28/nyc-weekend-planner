'use client';

import { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';

interface SyncInfo {
  synced_at: string;
  events_added: number;
  events_updated: number;
  status: string;
  sync_type: string;
}

export default function SyncStatus() {
  const [syncInfo, setSyncInfo] = useState<SyncInfo | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);

  const fetchSyncStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/sync');
      const data = await res.json();
      if (data) setSyncInfo(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchSyncStatus();
  }, [fetchSyncStatus]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      const data = await res.json();
      if (data.added > 0) {
        setFlashMessage(`+${data.added} new events added`);
        setTimeout(() => setFlashMessage(null), 3000);
      }
      await fetchSyncStatus();
    } catch {
      // ignore
    }
    setIsSyncing(false);
  };

  const getStatusDot = () => {
    if (!syncInfo?.synced_at) return 'bg-gray-400';
    const hours = (Date.now() - new Date(syncInfo.synced_at).getTime()) / (1000 * 60 * 60);
    if (hours < 24) return 'bg-green-500';
    if (hours < 72) return 'bg-amber-500';
    return 'bg-gray-400';
  };

  const getStatusText = () => {
    if (!syncInfo?.synced_at) return 'Not synced yet';
    const hours = (Date.now() - new Date(syncInfo.synced_at).getTime()) / (1000 * 60 * 60);
    if (hours < 24) {
      const time = new Date(syncInfo.synced_at).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
      });
      return `Synced today at ${time}`;
    }
    const days = Math.floor(hours / 24);
    return `Last synced ${days}d ago`;
  };

  return (
    <div className="flex items-center gap-2">
      {flashMessage ? (
        <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-1 rounded-full animate-pulse">
          {flashMessage}
        </span>
      ) : (
        <span className="flex items-center gap-1.5 text-xs text-gray-500">
          <span className={`w-1.5 h-1.5 rounded-full ${getStatusDot()}`} />
          {getStatusText()}
        </span>
      )}
      <button
        onClick={handleSync}
        disabled={isSyncing}
        className="text-xs text-gray-400 hover:text-purple-600 transition-colors cursor-pointer disabled:opacity-50"
        title="Sync events now"
      >
        <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} />
      </button>
    </div>
  );
}
