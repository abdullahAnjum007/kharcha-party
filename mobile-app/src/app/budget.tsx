import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Card, Eyebrow, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { formatRupees } from '@/data/mockData';
import { useAppState } from '@/state/AppContext';
import { usePolling } from '@/state/usePolling';
import { getGroup, setMyBudget, type ApiGroupDetails, type ApiMember } from '@/services/api';
import { colors, spacing } from '@/theme';

export default function BudgetScreen() {
  const { session } = useAppState();
  const [group, setGroup] = useState<ApiGroupDetails | null>(null);
  const [members, setMembers] = useState<ApiMember[]>([]);
  const [amountText, setAmountText] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!session) return;
    try {
      const response = await getGroup({ groupId: session.groupId, token: session.token });
      const { group: nextGroup, members: nextMembers } = response.data;
      if (!nextGroup.leaderId) {
        router.replace('/vote');
        return;
      }
      setGroup(nextGroup);
      setMembers(nextMembers);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Budget ka status nahi mil saka.');
    }
  }, [session]);

  usePolling(load, 3000);

  if (!group || !session) {
    return (
      <Screen>
        <View style={styles.loading}>
          <ActivityIndicator size="large" color={colors.lime} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
      </Screen>
    );
  }

  const isLeader = group.leaderId === session.memberId;
  const leaderName = members.find((member) => member.id === group.leaderId)?.name ?? 'Leader';
  const myBudget = members.find((member) => member.id === session.memberId)?.budget ?? null;
  const suggestion = group.budget.suggestedAmount;
  const prefill = myBudget ?? (isLeader ? null : suggestion);
  const shownAmount = touched ? amountText : prefill ? String(prefill) : '';
  const amount = Number(shownAmount.replace(/\D/g, '')) || 0;
  const waitingForLeader = !isLeader && suggestion === null;

  const save = async () => {
    if (amount <= 0) return;
    setSaving(true);
    setError('');
    try {
      await setMyBudget({ groupId: session.groupId, token: session.token, amount });
      router.replace('/home');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Budget save nahi ho saka.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <View style={styles.heading}>
        <Eyebrow>{isLeader ? 'Aap leader ho 👑' : `${leaderName} leader hai 👑`}</Eyebrow>
        <Title>Aap ka budget kitna hai?</Title>
        <Text style={styles.subtitle}>
          {isLeader
            ? 'Jo aap daaloge wahi baaki sab ko suggestion ki tarah dikhega. Har banda apna budget khud set karega.'
            : 'Leader ka budget suggestion hai. Wahi rakho ya apne hisaab se badlo.'}
        </Text>
      </View>

      {waitingForLeader ? (
        <Card tone="raised" style={styles.waitCard}>
          <ActivityIndicator color={colors.lime} />
          <Text style={styles.waitTitle}>{leaderName} apna budget daal raha hai…</Text>
          <Text style={styles.waitText}>Jaise hi aayega, yahan suggestion dikh jayegi. App khud update hogi.</Text>
        </Card>
      ) : (
        <View style={styles.budgetBlock}>
          {!isLeader && suggestion !== null ? (
            <Card tone="lime" style={styles.suggestionCard}>
              <Text style={styles.suggestionLabel}>{leaderName.toUpperCase()} KA SUGGESTION</Text>
              <Text style={styles.suggestionAmount}>{formatRupees(suggestion)}</Text>
            </Card>
          ) : null}
          <Field
            label="Mera budget (PKR)"
            value={shownAmount}
            onChangeText={(value) => {
              setTouched(true);
              setAmountText(value.replace(/\D/g, ''));
            }}
            keyboardType="number-pad"
            placeholder="e.g. 25000"
            hint={amount > 0 ? formatRupees(amount) : 'Sirf numbers — commas hum laga denge.'}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <PrimaryButton
            label={saving ? 'Save ho raha hai…' : isLeader ? 'Budget save karo, sab ko bhejo  ✈️' : 'Mera budget save karo  →'}
            disabled={amount <= 0 || saving}
            onPress={() => void save()}
          />
        </View>
      )}

      <Card style={styles.statusCard}>
        <Text style={styles.statusHeading}>{group.budget.membersWithBudget}/{group.budget.memberCount} ne budget daal diya</Text>
        {members.map((member) => (
          <View key={member.id} style={styles.statusRow}>
            <Text style={styles.statusName}>{member.name}{member.id === group.leaderId ? ' 👑' : ''}{member.id === session.memberId ? ' (aap)' : ''}</Text>
            <Text style={member.budget ? styles.statusDone : styles.statusPending}>{member.budget ? formatRupees(member.budget) : '⏳'}</Text>
          </View>
        ))}
        {group.budget.groupAmount > 0 ? (
          <View style={[styles.statusRow, styles.totalRow]}>
            <Text style={styles.statusName}>Group total</Text>
            <Text style={styles.statusDone}>{formatRupees(group.budget.groupAmount)}</Text>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingTop: spacing.xxl },
  heading: { marginTop: spacing.xl, gap: spacing.md },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  waitCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg, marginTop: spacing.sm },
  waitTitle: { color: colors.white, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  waitText: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  budgetBlock: { gap: spacing.md, marginTop: spacing.sm },
  suggestionCard: { alignItems: 'center', gap: spacing.xs },
  suggestionLabel: { color: colors.background, fontSize: 11, fontWeight: '900', letterSpacing: 1.2 },
  suggestionAmount: { color: colors.background, fontSize: 30, fontWeight: '900', letterSpacing: -0.8 },
  statusCard: { gap: spacing.sm, marginTop: spacing.sm },
  statusHeading: { color: colors.white, fontSize: 15, fontWeight: '900', marginBottom: spacing.xs },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalRow: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: spacing.sm, marginTop: spacing.xs },
  statusName: { color: colors.white, fontSize: 14, fontWeight: '700' },
  statusDone: { color: colors.lime, fontSize: 14, fontWeight: '900' },
  statusPending: { color: colors.muted, fontSize: 14 },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
});
