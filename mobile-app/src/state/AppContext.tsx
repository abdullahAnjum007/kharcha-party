import { PropsWithChildren, createContext, useContext, useMemo, useState } from 'react';
import type { ApiMember } from '@/services/api';

export type SetupMode = 'create' | 'join';
export type DemoRole = 'leader' | 'traveller';
export type BackendSession = { token: string; groupId: string; memberId: string; memberName: string };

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
  leader: string;
  setLeader: (name: string) => void;
  individualBudget: string;
  setIndividualBudget: (value: string) => void;
  budgetDecided: boolean | null;
  setBudgetDecided: (value: boolean) => void;
  demoRole: DemoRole;
  setDemoRole: (role: DemoRole) => void;
  session: BackendSession | null;
  connectBackend: (input: {
    token: string;
    group: { id: string; name: string; code: string };
    member: { id: string; name: string };
    members?: ApiMember[];
  }) => void;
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
  const [leader, setLeader] = useState('Ali');
  const [individualBudget, setIndividualBudget] = useState('25000');
  const [budgetDecided, setBudgetDecided] = useState<boolean | null>(true);
  const [demoRole, setDemoRole] = useState<DemoRole>('leader');
  const [session, setSession] = useState<BackendSession | null>(null);

  const setMemberCount = (count: number) => {
    const safeCount = Math.min(8, Math.max(2, count || 2));
    setMembers((current) => Array.from({ length: safeCount }, (_, index) => current[index] ?? ''));
  };

  const updateMember = (index: number, name: string) => {
    setMembers((current) => current.map((member, memberIndex) => (memberIndex === index ? name : member)));
  };

  const connectBackend: AppState['connectBackend'] = ({ token, group, member, members: serverMembers }) => {
    setSession({ token, groupId: group.id, memberId: member.id, memberName: member.name });
    setGroupName(group.name);
    setGroupCode(group.code);
    if (serverMembers?.length) {
      setMembers(serverMembers.map((item) => item.name));
      setApiMembers(serverMembers);
    }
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
      leader,
      setLeader,
      individualBudget,
      setIndividualBudget,
      budgetDecided,
      setBudgetDecided,
      demoRole,
      setDemoRole,
      session,
      connectBackend,
    }),
    [setupMode, groupName, groupCode, inviteCode, members, apiMembers, leader, individualBudget, budgetDecided, demoRole, session],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppState() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppState must be used inside AppProvider');
  return context;
}

// Later: replace this local provider with backend persistence and real-time group sync.
