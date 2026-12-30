import { useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';

import {
  initializeOfflineDatabase,
  synchronizePendingMutations,
} from '@/offline/offlineDatabase';
import { useSyncStore } from '@/store/syncStore';

export function useOfflineSync() {
  const setOnline = useSyncStore((state) => state.setOnline);

  useEffect(() => {
    void initializeOfflineDatabase();

    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setOnline(online);
      if (online) void synchronizePendingMutations();
    });

    void NetInfo.fetch().then((state) => {
      const online = Boolean(state.isConnected && state.isInternetReachable !== false);
      setOnline(online);
      if (online) void synchronizePendingMutations();
    });

    return unsubscribe;
  }, [setOnline]);
}
