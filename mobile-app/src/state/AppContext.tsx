import { PropsWithChildren, createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getGroup, type ApiMember } from '@/services/api';

export type SetupMode = 'create' | 'join';
export type BackendSession = { token: string; groupId: string; memberId: string; memberName: string };

const SESSION_STORAGE_KEY = 'kharcha-party:session';

type AppState = {
  setupMode: SetupMode;
  setSetupMode: (mode: SetupMode) => void;
  groupName: string;
  setGroupName: (value: string) => void;
  groupCode: string;
  setGroupCode: (value: string) => void;
  inviteCode: string;
  setInviteCode: (value: string) => void;
  members: string[];
  apiMembers: ApiMember[];
  setMemberCount: (count: number) => void;
  updateMember: (index: number, name: string) => void;
  individualBudget: string;
  setIndividualBudget: (value: string) => void;
  budgetDecided: boolean | null;
  setBudgetDecided: (value: boolean) => void;
  session: BackendSession | null;
  hydrated: boolean;
  connectBackend: (input: {
    token: string;
    group: { id: string; name: string; code: string };
    member: { id: string; name: string };
    members?: ApiMember[];
  }) => void;
  leaveGroup: () => void;
};

const AppContext = createContext<AppState | undefined>(undefined);
export const namePlaceholders = ['Ali', 'Aapka naam', 'Sara', 'Hamza', 'Zoya', 'Daniyal', 'Areeba', 'Bilal'];

export function AppProvider({ children }: PropsWithChildren) {
  const [setupMode, setSetupMode] = useState<SetupMode>('create');
  const [groupName, setGroupName] = useState('');
  const [groupCode, setGroupCode] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [members, setMembers] = useState(['', '', '', '']);
  const [apiMembers, setApiMembers] = useState<ApiMember[]>([]);
  const [individualBudget, setIndividualBudget] = useState('25000');
  const [budgetDecided, setBudgetDecided] = useState<boolean | null>(true);
  const [session, setSession] = useState<BackendSession | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
        if (!raw) return;
        const stored = JSON.parse(raw) as BackendSession;
        const response = await getGroup({ groupId: stored.groupId, token: stored.token });
        setSession(stored);
        setGroupName(response.data.group.name);
        setGroupCode(response.data.group.code);
        if (response.data.members?.length) {
          setMembers(response.data.members.map((item) => item.name));
          setApiMembers(response.data.members);
        }
      } catch {
        await AsyncStorage.removeItem(SESSION_STORAGE_KEY).catch(() => undefined);
      } finally {
        setHydrated(true);
      }
    })();
  }, []);

  const setMemberCount = (count: number) => {
    const safeCount = Math.min(8, Math.max(2, count || 2));
    setMembers((current) => Array.from({ length: safeCount }, (_, index) => current[index] ?? ''));
  };

  const updateMember = (index: number, name: string) => {
    setMembers((current) => current.map((member, memberIndex) => (memberIndex === index ? name : member)));
  };

  const connectBackend: AppState['connectBackend'] = ({ token, group, member, members: serverMembers }) => {
    const newSession: BackendSession = { token, groupId: group.id, memberId: member.id, memberName: member.name };
    setSession(newSession);
    setGroupName(group.name);
    setGroupCode(group.code);
    if (serverMembers?.length) {
      setMembers(serverMembers.map((item) => item.name));
      setApiMembers(serverMembers);
    }
    void AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
  };

  const leaveGroup = () => {
    setSession(null);
    setGroupName('');
    setGroupCode('');
    setApiMembers([]);
    void AsyncStorage.removeItem(SESSION_STORAGE_KEY);
  };

  const value = useMemo(
    () => ({
      setupMode,
      setSetupMode,
      groupName,
      setGroupName,
      groupCode,
      setGroupCode,
      inviteCode,
      setInviteCode,
      members,
      apiMembers,
      setMemberCount,
      updateMember,
      individualBudget,
      setIndividualBudget,
      budgetDecided,
      setBudgetDecided,
      session,
      hydrated,
      connectBackend,
      leaveGroup,
    }),
    [setupMode, groupName, groupCode, inviteCode, members, apiMembers, individualBudget, budgetDecided, session, hydrated],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppState must be used inside AppProvider');
  return context;
}
