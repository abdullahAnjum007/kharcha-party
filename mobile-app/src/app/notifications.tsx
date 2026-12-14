import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Eyebrow, Screen, Title } from '@/components/ui';
import { useAppState } from '@/state/AppContext';
import { formatRupees } from '@/data/mockData';
import { colors, radii, spacing } from '@/theme';
import { getDashboard, listExpenses, setExpenseStatus, type ApiExpense } from '@/services/api';
import { useGroupEvents } from '@/hooks/useGroupEvents';

const categoryEmoji: Record<string, string> = {
  Food: '🍕',
  Transport: '⛽',
  Hotel: '🏨',
  Shopping: '🛍️',
  Entertainment: '🎉',
  Extra: '🎒',
};

export default function NotificationsScreen() {
  const { session } = useAppState();
  const [isLeader, setIsLeader] = useState(false);
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState<ApiExpense[]>([]);
  const [selected, setSelected] = useState<ApiExpense | null>(null);
  const [deciding, setDeciding] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    if (!session) return;
    void getDashboard({ groupId: session.groupId, token: session.token })
      .then((response) => setIsLeader(response.data.group.leaderId === session.memberId))
      .catch(() => setIsLeader(false));
    void listExpenses({ groupId: session.groupId, token: session.token, status: 'PENDING' })
      .then((response) => setRequests(response.data.expenses))
      .catch(() => setRequests([]))
      .finally(() => setLoading(false));
  }, [session]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useGroupEvents(session?.groupId, session?.token, load);

  const decide = async (status: 'APPROVED' | 'REJECTED') => {
    if (!selected || !session) return;
    setDeciding(true);
    setError('');
    try {
      await setExpenseStatus({ groupId: session.groupId, token: session.token, expenseId: selected.id, status });
      setSelected(null);
      load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Status update nahi ho saka.');
    } finally {
      setDeciding(false);
    }
  };

  return (
    <Screen>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>← Wapas</Text></Pressable>
      <View style={styles.heading}>
        <Eyebrow>Naye updates</Eyebrow>
        <Title>Notifications 🔔</Title>
        <Text style={styles.subtitle}>Members ke expense requests yahan aate hain.</Text>
      </View>

      {!isLeader ? (
        <Card tone="raised" style={styles.emptyCard}>
          <Text style={styles.emptyEmoji}>🔒</Text>
          <Text style={styles.emptyText}>Yeh screen sirf leader ke liye hai.</Text>
        </Card>
      ) : loading ? (
        <Card tone="raised" style={styles.emptyCard}>
          <Text style={styles.emptyText}>Load ho raha hai…</Text>
        </Card>
      ) : requests.length === 0 ? (
        <Card tone="raised" style={styles.emptyCard}>
          <Text style={styles.emptyEmoji}>✨</Text>
          <Text style={styles.emptyText}>Koi naya notification nahi hai. Sab clear hai!</Text>
        </Card>
      ) : (
        <View style={styles.list}>
          {requests.map((expense) => (
            <Pressable key={expense.id} onPress={() => setSelected(expense)}>
              <Card tone="raised" style={styles.row}>
                <View style={styles.rowIcon}><Text style={styles.rowEmoji}>{categoryEmoji[expense.category] ?? '💸'}</Text></View>
                <View style={styles.rowCopy}>
                  <Text style={styles.rowTitle}>{expense.title}</Text>
                  <Text style={styles.rowMeta}>{expense.createdBy?.name ?? 'Kisi'} ne request ki · {expense.category}</Text>
                </View>
                <Text style={styles.rowAmount}>{formatRupees(expense.amount)}</Text>
              </Card>
            </Pressable>
          ))}
        </View>
      )}

      <Modal transparent animationType="fade" visible={Boolean(selected)} onRequestClose={() => (deciding ? undefined : setSelected(null))}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            {selected ? (
              <>
                <Text style={styles.modalEmoji}>{categoryEmoji[selected.category] ?? '💸'}</Text>
                <Text style={styles.modalTitle}>{selected.title}</Text>
                <Text style={styles.modalAmount}>{formatRupees(selected.amount)}</Text>

                <View style={styles.modalDetails}>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Request kiya</Text>
                    <Text style={styles.modalValue}>{selected.createdBy?.name ?? 'Kisi'}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Pay karega</Text>
                    <Text style={styles.modalValue}>{selected.paidBy?.name ?? 'Kisi'}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Category</Text>
                    <Text style={styles.modalValue}>{selected.category}</Text>
                  </View>
                  <View style={styles.modalRow}>
                    <Text style={styles.modalLabel}>Split</Text>
                    <Text style={styles.modalValue}>{selected.splits.length} {selected.splits.length === 1 ? 'member' : 'members'}</Text>
                  </View>
                </View>

                {error ? <Text style={styles.error}>{error}</Text> : null}

                <View style={styles.modalActions}>
                  <Pressable disabled={deciding} onPress={() => void decide('REJECTED')} style={[styles.modalButton, styles.rejectButton]}>
                    {deciding ? <ActivityIndicator color={colors.white} /> : <Text style={styles.rejectText}>✕ Reject</Text>}
                  </Pressable>
                  <Pressable disabled={deciding} onPress={() => void decide('APPROVED')} style={[styles.modalButton, styles.approveButton]}>
                    {deciding ? <ActivityIndicator color={colors.background} /> : <Text style={styles.approveText}>✓ Approve</Text>}
                  </Pressable>
                </View>
                <Pressable disabled={deciding} onPress={() => setSelected(null)} style={styles.modalClose}>
                  <Text style={styles.modalCloseText}>Band karo</Text>
                </Pressable>
              </>
            ) : null}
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

  emptyCard: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
  emptyEmoji: { fontSize: 32 },
  emptyText: { color: colors.muted, fontSize: 14, textAlign: 'center' },

  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cardElevated, alignItems: 'center', justifyContent: 'center' },
  rowEmoji: { fontSize: 20 },
  rowCopy: { flex: 1, gap: 2 },
  rowTitle: { color: colors.white, fontSize: 15, fontWeight: '900' },
  rowMeta: { color: colors.muted, fontSize: 12 },
  rowAmount: { color: colors.lime, fontSize: 15, fontWeight: '900' },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  modalCard: { width: '100%', maxWidth: 480, borderRadius: radii.large, backgroundColor: colors.cardElevated, padding: spacing.lg, gap: spacing.sm, borderWidth: 1, borderColor: colors.line, alignItems: 'center' },
  modalEmoji: { fontSize: 40, marginBottom: spacing.xs },
  modalTitle: { color: colors.white, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  modalAmount: { color: colors.lime, fontSize: 28, fontWeight: '900', marginBottom: spacing.sm },
  modalDetails: { width: '100%', gap: spacing.xs, marginBottom: spacing.sm },
  modalRow: { flexDirection: 'row', justifyContent: 'space-between' },
  modalLabel: { color: colors.muted, fontSize: 13 },
  modalValue: { color: colors.white, fontSize: 13, fontWeight: '800' },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19, marginBottom: spacing.xs },
  modalActions: { flexDirection: 'row', gap: spacing.sm, width: '100%' },
  modalButton: { flex: 1, minHeight: 48, borderRadius: radii.medium, alignItems: 'center', justifyContent: 'center' },
  rejectButton: { backgroundColor: colors.danger },
  rejectText: { color: colors.white, fontSize: 14, fontWeight: '900' },
  approveButton: { backgroundColor: colors.success },
  approveText: { color: colors.background, fontSize: 14, fontWeight: '900' },
  modalClose: { paddingVertical: spacing.md },
  modalCloseText: { color: colors.muted, fontSize: 13, fontWeight: '800' },
});
