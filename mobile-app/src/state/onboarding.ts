import { getDashboard } from '@/services/api';
import type { BackendSession } from '@/state/AppContext';

export type OnboardingRoute = '/vote' | '/budget' | '/home';

export async function nextOnboardingRoute(session: BackendSession): Promise<OnboardingRoute> {
  const { data } = await getDashboard({ groupId: session.groupId, token: session.token });
  if (!data.group.leaderId) return '/vote';
  if (data.currentMember.budget === null) return '/budget';
  return '/home';
}
