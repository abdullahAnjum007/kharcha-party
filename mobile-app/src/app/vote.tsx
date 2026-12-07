import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Eyebrow, PrimaryButton, Screen, Title } from '@/components/ui';
import { useAppState } from '@/state/AppContext';
import { castVote, getDashboard } from '@/services/api';
import { colors, radii, spacing } from '@/theme';

const avatarColors = [colors.orange, colors.purple, colors.lime, '#65C8D0', '#F39BC8', '#F4C85A'];

export default function VoteScreen() {
  const { apiMembers, session } = useAppState();
  const [candidateId, setCandidateId] = useState<string | null>(session?.memberId ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [voted, setVoted] = useState(false);
  const [outcomeMessage, setOutcomeMessage] = useState('');
  const [checking, setChecking] = useState(false);

  const candidateName = apiMembers.find((member) => member.id === candidateId)?.name ?? '';

  const submitVote = async () => {
    if (!session || !candidateId) return;
    setSaving(true);
    setError('');
    try {
      const response = await castVote({ groupId: session.groupId, token: session.token, candidateId });
      const { outcome, votesReceived, eligibleVoters } = response.data;
      if (outcome === 'ELECTED') {
        router.push('/budget');
        return;
      }
      if (outcome === 'TIE') {
        setCandidateId(null);
        setVoted(false);
        setOutcomeMessage(`🤝 Tie laga (${votesReceived}/${eligibleVoters} votes). Dobara vote karo.`);
      } else {
        setVoted(true);
        setOutcomeMessage(`Vote ho gaya ✅ — ${votesReceived}/${eligibleVoters} members ne vote diya. Baaki ka wait karo.`);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Vote submit nahi ho saka.');
    } finally {
      setSaving(false);
    }
  };

  const checkStatus = async () => {
    if (!session) return;
    setChecking(true);
    try {
      const response = await getDashboard({ groupId: session.groupId, token: session.token });
      if (response.data.group.leaderId) {
        router.push('/budget');
      } else {
        setOutcomeMessage('Abhi bhi wait ho raha hai — sab members ne vote nahi diya.');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Status check nahi ho saka.');
    } finally {
      setChecking(false);
    }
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
        {apiMembers.map((member, index) => {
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
      {outcomeMessage ? <Text style={styles.outcomeText}>{outcomeMessage}</Text> : null}
      {voted ? (
        <PrimaryButton
          label={checking ? 'Check ho raha hai…' : 'Status check karo  🔄'}
          variant="secondary"
          disabled={checking}
          onPress={() => void checkStatus()}
        />
      ) : (
        <PrimaryButton
          label={saving ? 'Vote ja raha hai…' : `${candidateName || 'Candidate'} ko vote do  →`}
          disabled={saving || !candidateId}
          onPress={() => void submitVote()}
        />
      )}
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
  outcomeText: { color: colors.lime, fontSize: 13, lineHeight: 19, fontWeight: '800' },
});
