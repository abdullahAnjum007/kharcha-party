import { PropsWithChildren, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

export type SetupMode = 'create' | 'join';
export type BackendSession = {
  token: string;
  groupId: string;
  groupName: string;
  groupCode: string;
  memberId: string;
  memberName: string;
  inviteCode: string;
};

type AppState = {
  setupMode: SetupMode;
  setSetupMode: (mode: SetupMode) => void;
  groupName: string;
  setGroupName: (value: string) => void;
  session: BackendSession | null;
  sessionLoaded: boolean;
  restoredSession: BackendSession | null;
  connectBackend: (input: {
    token: string;
    group: { id: string; name: string; code: string };
    member: { id: string; name: string };
    inviteCode: string;
  }) => void;
  signOut: () => void;
};

const SESSION_KEY = 'kharcha-party.session';
const AppContext = createContext<AppState | undefined>(undefined);

async function readStoredSession(): Promise<BackendSession | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    return raw ? (JSON.parse(raw) as BackendSession) : null;
  } catch {
    return null;
  }
}

function storeSession(session: BackendSession | null) {
  const write = session ? SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session)) : SecureStore.deleteItemAsync(SESSION_KEY);
  write.catch(() => undefined);
}

export function AppProvider({ children }: PropsWithChildren) {
  const [setupMode, setSetupMode] = useState<SetupMode>('create');
  const [groupName, setGroupName] = useState('');
  const [session, setSession] = useState<BackendSession | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [restoredSession, setRestoredSession] = useState<BackendSession | null>(null);

  useEffect(() => {
    void readStoredSession().then((stored) => {
      setSession(stored);
      setRestoredSession(stored);
      setSessionLoaded(true);
    });
  }, []);

  const connectBackend = useCallback<AppState['connectBackend']>(({ token, group, member, inviteCode }) => {
    const next: BackendSession = {
      token,
      groupId: group.id,
      groupName: group.name,
      groupCode: group.code,
      memberId: member.id,
      memberName: member.name,
      inviteCode,
    };
    setSession(next);
    storeSession(next);
  }, []);

  const signOut = useCallback(() => {
    setSession(null);
    setRestoredSession(null);
    setGroupName('');
    storeSession(null);
  }, []);

  const value = useMemo(
    () => ({ setupMode, setSetupMode, groupName, setGroupName, session, sessionLoaded, restoredSession, connectBackend, signOut }),
    [setupMode, groupName, session, sessionLoaded, restoredSession, connectBackend, signOut],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppState must be used inside AppProvider');
  return context;
}
