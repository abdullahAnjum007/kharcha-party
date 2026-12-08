import { useCallback, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Eyebrow, PrimaryButton, Screen, Title } from '@/components/ui';
import { useAppState } from '@/state/AppContext';
import { usePolling } from '@/state/usePolling';
import { castVote, getDashboard, getGroup, type ApiMember, type DashboardResponse } from '@/services/api';
import { colors, radii, spacing } from '@/theme';

const avatarColors = [colors.orange, colors.purple, colors.lime, '#65C8D0', '#F39BC8', '#F4C85A'];

export default function VoteScreen() {
  const { session } = useAppState();
  const [members, setMembers] = useState<ApiMember[]>([]);
  const [state, setState] = useState<Pick<DashboardResponse, 'group' | 'currentMember' | 'voting'> | null>(null);
  const [candidateId, setCandidateId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const leaving = useRef(false);

  const goToBudget = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    router.replace('/budget');
  }, []);

  const load = useCallback(async () => {
    if (!session || leaving.current) return;
    try {
      const [groupResponse, dashboardResponse] = await Promise.all([
        getGroup({ groupId: session.groupId, token: session.token }),
        getDashboard({ groupId: session.groupId, token: session.token }),
      ]);
      setMembers(groupResponse.data.members);
      setState(dashboardResponse.data);
      if (dashboardResponse.data.group.leaderId) goToBudget();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Voting ka status nahi mil saka.');
    }
  }, [session, goToBudget]);

  usePolling(load, 3000);

  const submitVote = async () => {
    if (!session || !candidateId) return;
    setSaving(true);
    setError('');
    try {
      const response = await castVote({ groupId: session.groupId, token: session.token, candidateId });
      if (response.data.outcome === 'ELECTED') {
        goToBudget();
        return;
      }
      setCandidateId(null);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Vote submit nahi ho saka.');
    } finally {
      setSaving(false);
    }
  };

  if (!state) {
    return (
      <Screen>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.lime} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </Screen>
    );
  }

  const { voting, currentMember } = state;
  const notJoined = members.filter((member) => !member.joined);
  const candidateName = members.find((member) => member.id === candidateId)?.name ?? '';

  if (currentMember.votedThisRound) {
    return (
      <Screen>
        <View style={styles.heading}>
          <Eyebrow>Vote ho gaya ✅</Eyebrow>
          <Title>Baaki gang ka wait…</Title>
          <Text style={styles.subtitle}>Sab ka vote aate hi leader decide ho jayega aur app khud aage le jayegi.</Text>
        </View>

        <Card tone="raised" style={styles.progressCard}>
          <Text style={styles.progressCount}>{voting.votesReceived}/{voting.eligibleVoters}</Text>
          <Text style={styles.progressLabel}>votes aa gaye{voting.round > 1 ? ` · round ${voting.round}` : ''}</Text>
        </Card>

        {notJoined.length ? (
          <Card tone="orange" style={styles.tieCard}>
            <Text style={styles.tieText}>⏳ Abhi join nahi kiya: {notJoined.map((member) => member.name).join(', ')}. In ko code bhejo — in ke vote ke bina leader decide nahi hoga.</Text>
          </Card>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.heading}>
        <Eyebrow>Democracy, kinda</Eyebrow>
        <Title>Leader kaun banega?</Title>
        <Text style={styles.subtitle}>Aap ka ek vote hai. Samajhdaari se use karo, warna budget gaya. 😅</Text>
      </View>

      {voting.round > 1 ? (
        <Card tone="orange" style={styles.tieCard}>
          <Text style={styles.tieText}>🤝 Pichla vote tie ho gaya. Round {voting.round} — sab dobara vote karo.</Text>
        </Card>
      ) : null}

      <View style={styles.list}>
        {members.map((member, index) => {
          const selected = candidateId === member.id;
          const isSelf = member.id === session?.memberId;
          return (
            <Pressable key={member.id} onPress={() => setCandidateId(member.id)}>
              <Card style={[styles.memberRow, selected && styles.memberSelected]} tone={selected ? 'raised' : 'default'}>
                <View style={[styles.avatar, { backgroundColor: avatarColors[index % avatarColors.length] }]}>
                  <Text style={styles.avatarText}>{member.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.memberCopy}>
                  <Text style={styles.memberName}>{isSelf ? `${member.name} (aap)` : member.name}</Text>
                  <Text style={styles.memberHint}>{member.joined ? (selected ? 'Solid choice 👀' : 'Leader candidate') : 'Abhi join nahi kiya'}</Text>
                </View>
                <View style={[styles.radio, selected && styles.radioSelected]}>{selected ? <View style={styles.radioDot} /> : null}</View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.progressLabel}>{voting.votesReceived}/{voting.eligibleVoters} votes aa chuke hain</Text>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton
        label={saving ? 'Vote ja raha hai…' : candidateId ? `${candidateName} ko vote do  →` : 'Kisi ek ko chuno'}
        disabled={saving || !candidateId}
        onPress={() => void submitVote()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingTop: spacing.xxl },
  heading: { marginTop: spacing.xl, gap: spacing.md },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  list: { gap: spacing.sm, marginTop: spacing.sm },
  memberRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderWidth: 1, borderColor: 'transparent' },
  memberSelected: { borderColor: colors.lime },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.background, fontSize: 19, fontWeight: '900' },
  memberCopy: { flex: 1, marginLeft: spacing.md, gap: 3 },
  memberName: { color: colors.white, fontSize: 17, fontWeight: '900' },
  memberHint: { color: colors.muted, fontSize: 12 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: colors.lime },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.lime },
  tieCard: { padding: spacing.md, borderRadius: radii.medium },
  tieText: { color: colors.background, fontSize: 13, lineHeight: 19, fontWeight: '800' },
  progressCard: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  progressCount: { color: colors.lime, fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  progressLabel: { color: colors.muted, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
});
