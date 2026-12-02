import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import {
  getIsBackendUnreachable,
  pingBackendHealth,
  subscribeNetworkReachability,
} from '@/services/api';

/**
 * Tracks browser offline events and backend transport failures, automatically
 * re-checking connectivity when returning to the foreground.
 */
export function useNetworkStatus(): {
  isOffline: boolean;
  retrying: boolean;
  checkConnection: () => Promise<boolean>;
} {
  const initialBrowserOffline =
    Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false;

  const [browserOffline, setBrowserOffline] = useState(initialBrowserOffline);
  const [backendOffline, setBackendOffline] = useState(getIsBackendUnreachable);
  const [retrying, setRetrying] = useState(false);

  const checkConnection = useCallback(async (): Promise<boolean> => {
    setRetrying(true);
    try {
      return await pingBackendHealth();
    } finally {
      setRetrying(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeNetworkReachability(setBackendOffline);

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && getIsBackendUnreachable()) {
        void checkConnection();
      }
    });

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const handleOnline = () => {
        setBrowserOffline(false);
        void checkConnection();
      };
      const handleOffline = () => setBrowserOffline(true);

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);

      return () => {
        unsubscribe();
        appStateSub.remove();
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      };
    }

    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [checkConnection]);

  return {
    isOffline: browserOffline || backendOffline,
    retrying,
    checkConnection,
  };
}
