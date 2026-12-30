import { useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';

import { useSyncStore } from '@/store/syncStore';

export function useNetworkStatus() {
  const isOnline = useSyncStore((state) => state.isOnline);
  const setOnline = useSyncStore((state) => state.setOnline);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setOnline(Boolean(state.isConnected && state.isInternetReachable !== false));
    });
    return unsubscribe;
  }, [setOnline]);

  return isOnline;
}
