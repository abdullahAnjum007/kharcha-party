import { Platform } from 'react-native';
import { fetch, type FetchRequestInit } from 'expo/fetch';
import { File } from 'expo-file-system';

const defaultApiUrl = Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? defaultApiUrl).replace(/\/$/, '');
const logApi = process.env.EXPO_PUBLIC_LOG_API === 'true';

export type ApiMember = { id: string; name: string; inviteCode?: string };
export type ApiGroup = { id: string; name: string; code: string };
export type AuthResult = { group: ApiGroup; member: ApiMember; members?: ApiMember[]; token: string };
export type VoiceDraft = {
  id: string;
  groupId: string;
  memberId: string;
  memberName: string;
  transcript: string;
  title: string | null;
  category: string | null;
  amount: number | null;
  paidBy: { id: string; name: string } | null;
  missingFields: string[];
  status: 'PENDING_REVIEW' | 'NEEDS_DETAILS' | 'ACCEPTED' | 'DENIED';
  expenseId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApiExpense = {
  id: string;
  groupId: string;
  title: string;
  category: string;
  amount: number;
  paidBy: { id: string; name: string } | null;
  createdBy: { id: string; name: string } | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  source: 'MANUAL' | 'VOICE';
  createdAt: string;
  updatedAt: string;
  splits: { memberId: string; memberName: string; amount: number }[];
};

export type DashboardResponse = {
  group: ApiGroup & {
    leaderId: string | null;
    status: string;
    votingRound: number;
    budget: { mode: string; status: string; individualAmount: number; groupAmount: number };
  };
  currentMember: { id: string; name: string; joined: boolean; joinedAt: string | null; role: string };
  spending: {
    approved: number;
    pending: number;
    groupBudget: number;
    remaining: number;
    progressPercent: number;
    currentMemberPaid: number;
  };
  recentExpenses: ApiExpense[];
  settlement: {
    summary: string;
    balances: { memberId: string; name: string; paid: number; share: number; balance: number }[];
    payments: { fromMemberId: string; fromName: string; toMemberId: string; toName: string; amount: number }[];
  };
};

type ErrorEnvelope = { error?: { message?: string } };
type FetchResponse = Awaited<ReturnType<typeof fetch>>;

const sensitiveKey = /^(authorization|token|inviteCode|password|secret|apiKey)$/i;

function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[max-depth]';
  if (typeof value === 'string') return value.length > 1_500 ? `${value.slice(0, 1_500)}…[truncated]` : value;
  if (typeof value !== 'object' || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 30).map((item) => sanitize(item, depth + 1));
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    result[key] = sensitiveKey.test(key) ? '[REDACTED]' : sanitize(item, depth + 1);
  }
  return result;
}

function requestPayload(body: FetchRequestInit['body']) {
  if (body instanceof FormData) return '[FormData: audio file attached]';
  if (typeof body !== 'string') return body ? '[binary/request body]' : null;
  try {
    return sanitize(JSON.parse(body) as unknown);
  } catch {
    return sanitize(body);
  }
}

async function apiFetch(label: string, url: string, init: FetchRequestInit = {}) {
  const startedAt = Date.now();
  if (logApi) console.log(`[API:${label}] REQUEST`, {
    method: init.method ?? 'GET',
    url,
    headers: '[authorization and sensitive headers redacted]',
    payload: requestPayload(init.body),
  });
  try {
    const response = await fetch(url, init);
    if (logApi) console.log(`[API:${label}] HTTP`, { status: response.status, ok: response.ok, durationMs: Date.now() - startedAt });
    return response;
  } catch (error) {
    if (logApi) console.error(`[API:${label}] NETWORK ERROR`, { durationMs: Date.now() - startedAt, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

async function decode<T>(response: FetchResponse, label: string): Promise<T> {
  const body = await response.json() as T & ErrorEnvelope;
  if (logApi) console.log(`[API:${label}] RESPONSE`, sanitize(body));
  if (!response.ok) throw new Error(body.error?.message ?? 'Server se connection nahi ho saka.');
  return body;
}

export async function createGroup(input: { name: string; creatorName: string; memberNames: string[] }) {
  const response = await apiFetch('create-group', `${API_URL}/api/v1/groups`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  return decode<{ data: AuthResult & { members: ApiMember[] } }>(response, 'create-group');
}

export async function joinGroup(input: { groupCode: string; inviteCode: string }) {
  const response = await apiFetch('invite-login', `${API_URL}/api/v1/auth/invite`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  return decode<{ data: AuthResult }>(response, 'invite-login');
}

export async function uploadVoiceDraft(input: { uri: string; groupId: string; token: string }) {
  const form = new FormData();
  const audioFile = new File(input.uri);
  form.append('audio', audioFile);
  const response = await apiFetch('voice-upload', `${API_URL}/api/v1/groups/${input.groupId}/voice-drafts`, {
    method: 'POST',
    headers: { authorization: `Bearer ${input.token}` },
    body: form,
  });
  return decode<{ data: { voiceDraft: VoiceDraft } }>(response, 'voice-upload');
}

export async function listVoiceDrafts(input: { groupId: string; token: string }) {
  const response = await apiFetch('voice-list', `${API_URL}/api/v1/groups/${input.groupId}/voice-drafts`, {
    headers: { authorization: `Bearer ${input.token}` },
  });
  return decode<{ data: { voiceDrafts: VoiceDraft[] } }>(response, 'voice-list');
}

export async function updateVoiceDraft(input: {
  groupId: string;
  draftId: string;
  token: string;
  details: { title: string | null; category: string | null; amount: number | null; paidByMemberId: string | null };
}) {
  const response = await apiFetch('voice-update', `${API_URL}/api/v1/groups/${input.groupId}/voice-drafts/${input.draftId}`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${input.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(input.details),
  });
  return decode<{ data: { voiceDraft: VoiceDraft } }>(response, 'voice-update');
}

export async function getGroup(input: { groupId: string; token: string }) {
  const response = await apiFetch('group-details', `${API_URL}/api/v1/groups/${input.groupId}`, {
    headers: { authorization: `Bearer ${input.token}` },
  });
  return decode<{ data: { group: ApiGroup & { leaderId: string | null }; members: ApiMember[] } }>(response, 'group-details');
}

export async function reviewVoiceDraft(input: { groupId: string; draftId: string; token: string; decision: 'accept' | 'deny' }) {
  const response = await apiFetch(`voice-${input.decision}`, `${API_URL}/api/v1/groups/${input.groupId}/voice-drafts/${input.draftId}/${input.decision}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${input.token}` },
  });
  return decode<{ data: { voiceDraft: VoiceDraft } }>(response, `voice-${input.decision}`);
}

export type CastVoteResult = {
  outcome: 'PENDING' | 'ELECTED' | 'TIE';
  round: number;
  nextRound: number;
  votesReceived: number;
  eligibleVoters: number;
  results: { candidateId: string; candidateName: string; votes: number }[];
  leader: ApiMember | null;
};

export async function castVote(input: { groupId: string; token: string; candidateId: string }) {
  const response = await apiFetch('cast-vote', `${API_URL}/api/v1/groups/${input.groupId}/votes`, {
    method: 'POST',
    headers: { authorization: `Bearer ${input.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ candidateId: input.candidateId }),
  });
  return decode<{ data: CastVoteResult }>(response, 'cast-vote');
}

export async function assignRandomLeader(input: { groupId: string; token: string }) {
  const response = await apiFetch('random-leader', `${API_URL}/api/v1/groups/${input.groupId}/leader/random`, {
    method: 'POST',
    headers: { authorization: `Bearer ${input.token}` },
  });
  return decode<{ data: { leader: ApiMember } }>(response, 'random-leader');
}

export type ApiBudget = { mode: string; status: string; individualAmount: number; groupAmount: number };

export async function proposeBudget(input: { groupId: string; token: string; mode: 'DECIDED' | 'FLEXIBLE'; individualBudget: number }) {
  const response = await apiFetch('propose-budget', `${API_URL}/api/v1/groups/${input.groupId}/budget`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${input.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ mode: input.mode, individualBudget: input.individualBudget }),
  });
  return decode<{ data: { budget: ApiBudget } }>(response, 'propose-budget');
}

export async function lockBudget(input: { groupId: string; token: string }) {
  const response = await apiFetch('lock-budget', `${API_URL}/api/v1/groups/${input.groupId}/budget/lock`, {
    method: 'POST',
    headers: { authorization: `Bearer ${input.token}` },
  });
  return decode<{ data: { budget: ApiBudget } }>(response, 'lock-budget');
}

export type BudgetSuggestion = { memberId: string; memberName: string; amount: number; updatedAt: string };

export async function submitBudgetSuggestion(input: { groupId: string; token: string; amount: number }) {
  const response = await apiFetch('submit-budget-suggestion', `${API_URL}/api/v1/groups/${input.groupId}/budget/suggestion`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${input.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ amount: input.amount }),
  });
  return decode<{ data: { suggestions: BudgetSuggestion[] } }>(response, 'submit-budget-suggestion');
}

export async function listBudgetSuggestions(input: { groupId: string; token: string }) {
  const response = await apiFetch('list-budget-suggestions', `${API_URL}/api/v1/groups/${input.groupId}/budget/suggestions`, {
    headers: { authorization: `Bearer ${input.token}` },
  });
  return decode<{ data: { suggestions: BudgetSuggestion[] } }>(response, 'list-budget-suggestions');
}

export async function listExpenses(input: { groupId: string; token: string; status?: 'PENDING' | 'APPROVED' | 'REJECTED' }) {
  const query = input.status ? `?status=${input.status}` : '';
  const response = await apiFetch('list-expenses', `${API_URL}/api/v1/groups/${input.groupId}/expenses${query}`, {
    headers: { authorization: `Bearer ${input.token}` },
  });
  return decode<{ data: { expenses: ApiExpense[] } }>(response, 'list-expenses');
}

export async function setExpenseStatus(input: { groupId: string; token: string; expenseId: string; status: 'APPROVED' | 'REJECTED' }) {
  const response = await apiFetch('set-expense-status', `${API_URL}/api/v1/groups/${input.groupId}/expenses/${input.expenseId}/status`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${input.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ status: input.status }),
  });
  return decode<{ data: { expense: ApiExpense } }>(response, 'set-expense-status');
}

export async function getDashboard(input: { groupId: string; token: string }) {
  const response = await apiFetch('dashboard', `${API_URL}/api/v1/groups/${input.groupId}/dashboard`, {
    headers: { authorization: `Bearer ${input.token}` },
  });
  return decode<{ data: DashboardResponse }>(response, 'dashboard');
}

export async function createExpense(input: {
  groupId: string;
  token: string;
  title: string;
  category: string;
  amount: number;
  paidByMemberId?: string;
}) {
  const response = await apiFetch('create-expense', `${API_URL}/api/v1/groups/${input.groupId}/expenses`, {
    method: 'POST',
    headers: { authorization: `Bearer ${input.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      title: input.title,
      category: input.category,
      amount: input.amount,
      ...(input.paidByMemberId ? { paidByMemberId: input.paidByMemberId } : {}),
    }),
  });
  return decode<{ data: { expense: ApiExpense } }>(response, 'create-expense');
}

export async function updateExpense(input: {
  groupId: string;
  token: string;
  expenseId: string;
  title: string;
  category: string;
  amount: number;
  paidByMemberId?: string;
}) {
  const response = await apiFetch('update-expense', `${API_URL}/api/v1/groups/${input.groupId}/expenses/${input.expenseId}`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${input.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      title: input.title,
      category: input.category,
      amount: input.amount,
      ...(input.paidByMemberId ? { paidByMemberId: input.paidByMemberId } : {}),
    }),
  });
  return decode<{ data: { expense: ApiExpense } }>(response, 'update-expense');
}

export async function deleteExpense(input: { groupId: string; token: string; expenseId: string }) {
  const response = await apiFetch('delete-expense', `${API_URL}/api/v1/groups/${input.groupId}/expenses/${input.expenseId}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${input.token}` },
  });
  if (logApi) console.log('[API:delete-expense] RESPONSE', { status: response.status, ok: response.ok });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as ErrorEnvelope | null;
    throw new Error(body?.error?.message ?? 'Expense delete nahi ho saka.');
  }
}
