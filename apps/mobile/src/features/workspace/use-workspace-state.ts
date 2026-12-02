import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as Crypto from 'expo-crypto';
import { focusManager, onlineManager } from '@tanstack/react-query';
import {
  LocalWorkspace,
  emptyWeek,
} from '@myactivity/shared/api/local-workspace';
import { connectWorkspace } from '@myactivity/shared/api/realtime-workspace';
import { backend } from '@/lib/config';
import { useAuth } from '@/features/auth/auth-context';
import type { WorkspaceValue } from './workspace-context';

export function useWorkspaceState(): WorkspaceValue {
  const { api, user } = useAuth();
  const [state, setState] = useState<LocalWorkspace['state']>({
    tasks: [],
    projects: [],
    ready: false,
    weeks: {},
    writing: [],
    writingReady: false,
    remoteTaskIds: [],
    hasAttachments: {},
    pending: 0,
    failures: [],
    error: null,
    loading: true,
  });
  const cache = useRef<LocalWorkspace | null>(null);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    if (!user || !api.channel) return;
    const key = `myactivity.workspace:${backend.origin}:${user.id}`;
    const local = new LocalWorkspace(
      user,
      {
        get: () => AsyncStorage.getItem(key),
        set: (value) => AsyncStorage.setItem(key, value),
      },
      api,
      Crypto.randomUUID,
    );
    cache.current = local;
    const unsubscribe = local.subscribe(() => setState(local.state));
    let active =
      Platform.OS === 'web'
        ? document.visibilityState !== 'hidden'
        : AppState.currentState === 'active';
    let connected = Platform.OS === 'web' ? navigator.onLine : true;
    let restored = false;
    const realtime = connectWorkspace(local, api.channel, () => api.session());
    const update = () => {
      focusManager.setFocused(active);
      onlineManager.setOnline(connected);
      setOnline(connected);
      if (restored) realtime.setState(active, connected);
    };
    void local
      .restore()
      .then(() => {
        if (cache.current !== local) return;
        restored = true;
        update();
      })
      .catch((error) => {
        if (cache.current !== local) return;
        setState((previous) => ({
          ...previous,
          loading: false,
          error:
            error instanceof Error
              ? error.message
              : 'Could not read your saved workspace.',
        }));
      });
    const app = AppState.addEventListener('change', (value) => {
      active = value === 'active';
      update();
    });
    const network = NetInfo.addEventListener((value) => {
      connected =
        value.isConnected !== false && value.isInternetReachable !== false;
      update();
    });
    const visibility = () => {
      active = document.visibilityState !== 'hidden';
      connected = navigator.onLine;
      update();
    };
    if (Platform.OS === 'web') {
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('online', visibility);
      window.addEventListener('offline', visibility);
    }
    return () => {
      cache.current = null;
      realtime.stop();
      local.dispose();
      unsubscribe();
      app.remove();
      network();
      if (Platform.OS === 'web') {
        document.removeEventListener('visibilitychange', visibility);
        window.removeEventListener('online', visibility);
        window.removeEventListener('offline', visibility);
      }
    };
  }, [api, user?.id]);
  return {
    ...state,
    online,
    saveWriting: async (content, id, date, time) => {
      if (!cache.current) throw new Error('Workspace is not ready.');
      return cache.current.saveWriting(content, id, date, time);
    },
    deleteWriting: async (id) => {
      if (!cache.current) throw new Error('Workspace is not ready.');
      return cache.current.deleteWriting(id);
    },
    watchWriting: () => cache.current?.watchWriting() ?? (() => {}),
    commit: async (transform, movedId) => {
      if (!cache.current) return false;
      return cache.current.commit(transform, movedId);
    },
    retry: async (failure) =>
      cache.current ? cache.current.retry(failure) : false,
    refresh: async () => {
      if (online) await cache.current?.sync();
    },
    setAttachmentFlag: (id, value) => {
      void cache.current?.setAttachmentFlag(id, value);
    },
    saveWeek: async (week, patch) => {
      if (!cache.current) throw new Error('Workspace is not ready.');
      return cache.current.saveWeek(week, patch);
    },
    refreshWeek: async (week) => {
      if (!cache.current) throw new Error('Workspace is not ready.');
      if (!online) return state.weeks[week] ?? emptyWeek(week);
      return cache.current.refreshWeek(week);
    },
    watchWeek: (week) => cache.current?.watchWeek(week) ?? (() => {}),
  };
}
