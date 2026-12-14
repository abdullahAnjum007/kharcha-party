import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Card, Eyebrow, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { useAppState } from '@/state/AppContext';
import { getDashboard, submitBudgetSuggestion } from '@/services/api';
import { formatRupees } from '@/data/mockData';
import { colors, spacing } from '@/theme';

export default function BudgetSuggestionScreen() {
  const { session } = useAppState();
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const amountNumber = Number(amount) || 0;

  const submit = async () => {
    if (!session || amountNumber <= 0) return;
    setSaving(true);
    setError('');
    try {
      await submitBudgetSuggestion({ groupId: session.groupId, token: session.token, amount: amountNumber });
      const dashboard = await getDashboard({ groupId: session.groupId, token: session.token }).catch(() => null);
      const isLeader = Boolean(dashboard && dashboard.data.group.leaderId === session.memberId);
      if (isLeader) {
        router.replace('/budget');
      } else {
        router.dismissAll();
        router.replace('/home');
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Budget suggestion save nahi ho saki.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <View style={styles.heading}>
        <Eyebrow>Sabka vote, sabka budget</Eyebrow>
        <Title>Aapka budget kitna hai?</Title>
        <Text style={styles.subtitle}>Jo bhi aapke dil/jeb ne socha hai, bata do. Leader sabka sun kar final number decide karega. 💰</Text>
      </View>

      <Field
        label="Aapka suggested budget (PKR)"
        value={amount}
        onChangeText={(value) => setAmount(value.replace(/\D/g, ''))}
        keyboardType="number-pad"
        placeholder="e.g. 20000"
        hint="Yeh sirf aapka suggestion hai, final decision leader karega."
      />

      {amountNumber > 0 ? (
        <Card tone="raised" style={styles.previewCard}>
          <Text style={styles.previewLabel}>Aap suggest kar rahe ho</Text>
          <Text style={styles.previewAmount}>{formatRupees(amountNumber)}</Text>
        </Card>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton
        label={saving ? 'Bhej raha hoon…' : 'Leader ko batao  →'}
        disabled={amountNumber <= 0 || saving}
        onPress={() => void submit()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { marginTop: spacing.xl, gap: spacing.md },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  previewCard: { gap: spacing.xs, alignItems: 'center' },
  previewLabel: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  previewAmount: { color: colors.lime, fontSize: 30, fontWeight: '900', letterSpacing: -0.8 },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
});
