import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Eyebrow, PrimaryButton, Screen, Title } from '@/components/ui';
import { useAppState } from '@/state/AppContext';
import { assignRandomLeader, castVote, getDashboard, getGroup, listBudgetSuggestions, type ApiMember, type CastVoteResult } from '@/services/api';
import { colors, radii, spacing } from '@/theme';

const avatarColors = [colors.orange, colors.purple, colors.lime, '#65C8D0', '#F39BC8', '#F4C85A'];

export default function VoteScreen() {
  const { apiMembers, session } = useAppState();
  const [members, setMembers] = useState<ApiMember[]>(apiMembers);
  const [candidateId, setCandidateId] = useState<string | null>(session?.memberId ?? null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [randomizing, setRandomizing] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<CastVoteResult | null>(null);
  const [afterResultTarget, setAfterResultTarget] = useState<'/home' | '/budget' | '/budget-suggestion'>('/budget-suggestion');

  const candidateName = members.find((member) => member.id === candidateId)?.name ?? '';

  useFocusEffect(useCallback(() => {
    if (!session) return;
    let cancelled = false;
    setLoading(true);
    void Promise.all([
      getGroup({ groupId: session.groupId, token: session.token }),
      getDashboard({ groupId: session.groupId, token: session.token }),
    ])
      .then(async ([groupResponse, dashboardResponse]) => {
        if (cancelled) return;
        setMembers(groupResponse.data.members);
        const { leaderId, budget } = dashboardResponse.data.group;
        if (leaderId) {
          const leader = groupResponse.data.members.find((member) => member.id === leaderId) ?? null;
          setResult({ outcome: 'ELECTED', round: 0, nextRound: 0, votesReceived: 0, eligibleVoters: 0, results: [], leader });

          const isLeader = leaderId === session.memberId;
          if (budget.status === 'LOCKED') {
            setAfterResultTarget('/home');
          } else {
            const suggestions = await listBudgetSuggestions({ groupId: session.groupId, token: session.token }).catch(() => null);
            const alreadySuggested = suggestions?.data.suggestions.some((item) => item.memberId === session.memberId) ?? false;
            if (alreadySuggested) {
              setAfterResultTarget(isLeader ? '/budget' : '/home');
            } else {
              setAfterResultTarget('/budget-suggestion');
            }
          }
        }
      })
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [session]));

  const votingInFlight = useRef(false);

  const submitVote = async () => {
    if (!session || !candidateId || votingInFlight.current) return;
    votingInFlight.current = true;
    setSaving(true);
    setError('');
    try {
      const response = await castVote({ groupId: session.groupId, token: session.token, candidateId });
      setResult(response.data);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Vote submit nahi ho saka.');
    } finally {
      votingInFlight.current = false;
      setSaving(false);
    }
  };

  const pickRandomLeader = async () => {
    if (!session) return;
    setRandomizing(true);
    setError('');
    try {
      const response = await assignRandomLeader({ groupId: session.groupId, token: session.token });
      setResult({ outcome: 'ELECTED', round: 0, nextRound: 0, votesReceived: 0, eligibleVoters: 0, results: [], leader: response.data.leader });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Random leader assign nahi ho saka.');
    } finally {
      setRandomizing(false);
    }
  };

  const revote = () => {
    setResult(null);
    setCandidateId(session?.memberId ?? null);
  };

  const continueAfterResult = () => {
    setResult(null);
    if (afterResultTarget === '/home') router.dismissAll();
    router.replace(afterResultTarget);
  };

  return (
    <Screen>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>← Wapas</Text></Pressable>
      <View style={styles.heading}>
        <Eyebrow>Democracy, kinda</Eyebrow>
        <Title>Leader kaun banega?</Title>
        <Text style={styles.subtitle}>Aap ka ek vote hai. Samajhdaari se use karo, warna budget gaya. 😅</Text>
      </View>

      <View style={styles.list}>
        {loading ? <Text style={styles.subtitle}>Members load ho rahe hain…</Text> : null}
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
                  <Text style={styles.memberName}>{isSelf ? 'You' : member.name}</Text>
                  <Text style={styles.memberHint}>{isSelf ? 'Aap — khud pe bharosa?' : selected ? 'Solid choice 👀' : 'Leader candidate'}</Text>
                </View>
                <View style={[styles.radio, selected && styles.radioSelected]}>{selected ? <View style={styles.radioDot} /> : null}</View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <Card tone="orange" style={styles.tieCard}>
        <Text style={styles.tieText}>🤝 Tie hua to revote. Dosti bachani hai boss.</Text>
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton
        label={saving ? 'Vote ja raha hai…' : `${candidateName || 'Candidate'} ko vote do  →`}
        disabled={saving || !candidateId || loading}
        onPress={() => void submitVote()}
      />
      <Pressable disabled={randomizing || loading} onPress={() => void pickRandomLeader()} style={styles.randomLink}>
        <Text style={styles.randomLinkText}>{randomizing ? 'Chun raha hoon…' : '🎲 Ya phir, kisi ko bhi randomly leader bana do'}</Text>
      </Pressable>

      <Modal transparent animationType="fade" visible={Boolean(result)} onRequestClose={() => undefined}>
        <View style={styles.overlay}>
          <View style={styles.resultCard}>
            {result?.outcome === 'ELECTED' ? (
              <>
                <Text style={styles.resultEmoji}>👑🎉</Text>
                <Text style={styles.resultTitle}>Taali bajao jaldi!</Text>
                <Text style={styles.resultBody}>
                  <Text style={styles.resultName}>{result.leader?.name}</Text> jeet gaye — ab yehi hain is trip ke paisay wale sarkar. 💸
                </Text>
                <Text style={styles.resultSub}>Jo bhi kharcha ho, inhi se approval lena. Dosti nibhao, lambi lines mat lagao. 😌</Text>
                <PrimaryButton label="Aage badho →" onPress={continueAfterResult} />
              </>
            ) : result?.outcome === 'TIE' ? (
              <>
                <Text style={styles.resultEmoji}>🤝😅</Text>
                <Text style={styles.resultTitle}>Barabar ka scene!</Text>
                <Text style={styles.resultBody}>Tie ho gaya hai bhai log — dobara vote karna padega.</Text>
                <Text style={styles.resultSub}>Ya phir jhanjhat chhodo, system hi kisi ko bhi randomly leader bana de. 🎲</Text>
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <PrimaryButton label="Dobara vote karo →" onPress={revote} />
                <Pressable disabled={randomizing} onPress={() => void pickRandomLeader()} style={styles.randomLink}>
                  {randomizing ? <ActivityIndicator color={colors.lime} /> : <Text style={styles.randomLinkText}>🎲 Randomly kisi ko bana do</Text>}
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.resultEmoji}>⏳🤐</Text>
                <Text style={styles.resultTitle}>Suspense abhi baaki hai…</Text>
                <Text style={styles.resultBody}>
                  {result?.votesReceived ?? 0}/{result?.eligibleVoters ?? 0} logon ne vote daal diya hai.
                </Text>
                <Text style={styles.resultSub}>Baaki dosto ka vote aane do, result aate hi pata chal jayega. 👀</Text>
                <PrimaryButton label="Aage badho →" onPress={continueAfterResult} />
              </>
            )}
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { color: colors.muted, fontSize: 14, fontWeight: '800', paddingVertical: spacing.sm },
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
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
  randomLink: { paddingVertical: spacing.md, alignItems: 'center' },
  randomLinkText: { color: colors.lime, fontSize: 13, fontWeight: '800' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  resultCard: { width: '100%', maxWidth: 480, borderRadius: radii.large, backgroundColor: colors.cardElevated, padding: spacing.lg, gap: spacing.sm, borderWidth: 1, borderColor: colors.line, alignItems: 'center' },
  resultEmoji: { fontSize: 44, marginBottom: spacing.xs },
  resultTitle: { color: colors.white, fontSize: 24, fontWeight: '900', textAlign: 'center' },
  resultBody: { color: colors.white, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  resultName: { color: colors.lime, fontWeight: '900' },
  resultSub: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: 'center', marginBottom: spacing.sm },
});
