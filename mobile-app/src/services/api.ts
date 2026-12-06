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
