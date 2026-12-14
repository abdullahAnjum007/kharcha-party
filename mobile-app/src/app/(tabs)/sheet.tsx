import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Card, Eyebrow, Screen } from '@/components/ui';
import { formatRupees } from '@/data/mockData';
import { useAppState } from '@/state/AppContext';
import { colors, radii, spacing } from '@/theme';
import {
  deleteExpense,
  getDashboard,
  getGroup,
  listExpenses,
  listVoiceDrafts,
  reviewVoiceDraft,
  setExpenseStatus,
  updateExpense,
  updateVoiceDraft,
  type ApiExpense,
  type ApiMember,
  type DashboardResponse,
  type VoiceDraft,
} from '@/services/api';
import { useGroupEvents } from '@/hooks/useGroupEvents';

const categories = ['Food', 'Transport', 'Hotel', 'Shopping', 'Entertainment', 'Extra'] as const;
const categoryEmoji: Record<string, string> = {
  Food: '🍕',
  Transport: '⛽',
  Hotel: '🏨',
  Shopping: '🛍️',
  Entertainment: '🎉',
  Extra: '🎒',
};

export default function SheetScreen() {
  const { session } = useAppState();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [expenses, setExpenses] = useState<ApiExpense[]>([]);
  const [voiceDrafts, setVoiceDrafts] = useState<VoiceDraft[]>([]);
  const [members, setMembers] = useState<ApiMember[]>([]);
  const [editing, setEditing] = useState<VoiceDraft | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [paidByMemberId, setPaidByMemberId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const [actionsFor, setActionsFor] = useState<ApiExpense | null>(null);
  const [editingExpense, setEditingExpense] = useState<ApiExpense | null>(null);
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState<string | null>(null);
  const [expensePaidBy, setExpensePaidBy] = useState<string | null>(null);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseError, setExpenseError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isLeader = Boolean(dashboard && session && dashboard.group.leaderId === session.memberId);

  const loadAll = useCallback(async () => {
    if (!session) return;
    try {
      const [draftResponse, dashboardResponse, expenseResponse, groupResponse] = await Promise.all([
        listVoiceDrafts({ groupId: session.groupId, token: session.token }),
        getDashboard({ groupId: session.groupId, token: session.token }),
        listExpenses({ groupId: session.groupId, token: session.token }),
        getGroup({ groupId: session.groupId, token: session.token }),
      ]);
      setVoiceDrafts(draftResponse.data.voiceDrafts.filter((draft) => ['NEEDS_DETAILS', 'PENDING_REVIEW'].includes(draft.status)));
      setDashboard(dashboardResponse.data);
      setExpenses(expenseResponse.data.expenses);
      setMembers(groupResponse.data.members);
    } catch {
      setVoiceDrafts([]);
    }
  }, [session]);

  useFocusEffect(useCallback(() => { void loadAll(); }, [loadAll]));
  useGroupEvents(session?.groupId, session?.token, () => void loadAll());

  const openEditor = (draft: VoiceDraft) => {
    setEditing(draft);
    setTitle(draft.title ?? '');
    setAmount(draft.amount?.toString() ?? '');
    setCategory(draft.category);
    setPaidByMemberId(draft.paidBy?.id ?? null);
    setError('');
  };

  const save = async (acceptAfterSave: boolean) => {
    if (!session || !editing) return;
    setSaving(true);
    setError('');
    try {
      const response = await updateVoiceDraft({
        groupId: session.groupId,
        draftId: editing.id,
        token: session.token,
        details: { title: title.trim() || null, category, amount: Number(amount) > 0 ? Number(amount) : null, paidByMemberId },
      });
      const updated = response.data.voiceDraft;
      if (acceptAfterSave) {
        if (updated.missingFields.length) throw new Error('Accept se pehle sari missing details complete karein.');
        await reviewVoiceDraft({ groupId: session.groupId, draftId: updated.id, token: session.token, decision: 'accept' });
      }
      setEditing(null);
      await loadAll();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Entry save nahi ho saki.');
    } finally {
      setSaving(false);
    }
  };

  const decideExpense = async (expenseId: string, status: 'APPROVED' | 'REJECTED') => {
    if (!session) return;
    setApprovingId(expenseId);
    try {
      await setExpenseStatus({ groupId: session.groupId, token: session.token, expenseId, status });
      await loadAll();
    } catch {
      // surfaced via the row staying in PENDING; nothing else to do here
    } finally {
      setApprovingId(null);
    }
  };

  const openExpenseEditor = (expense: ApiExpense) => {
    setActionsFor(null);
    setEditingExpense(expense);
    setExpenseTitle(expense.title);
    setExpenseAmount(expense.amount.toString());
    setExpenseCategory(expense.category);
    setExpensePaidBy(expense.paidBy?.id ?? null);
    setExpenseError('');
  };

  const saveExpense = async () => {
    if (!session || !editingExpense) return;
    const amountNumber = Number(expenseAmount);
    if (expenseTitle.trim().length < 2) { setExpenseError('Title thoda lamba likho.'); return; }
    if (!amountNumber || amountNumber <= 0) { setExpenseError('Sahi amount likho.'); return; }
    if (!expenseCategory) { setExpenseError('Category chuno.'); return; }
    setExpenseSaving(true);
    setExpenseError('');
    try {
      await updateExpense({
        groupId: session.groupId,
        token: session.token,
        expenseId: editingExpense.id,
        title: expenseTitle.trim(),
        category: expenseCategory,
        amount: amountNumber,
        paidByMemberId: expensePaidBy ?? undefined,
      });
      setEditingExpense(null);
      await loadAll();
    } catch (reason) {
      setExpenseError(reason instanceof Error ? reason.message : 'Expense update nahi ho saka.');
    } finally {
      setExpenseSaving(false);
    }
  };

  const confirmDeleteExpense = (expense: ApiExpense) => {
    setActionsFor(null);
    Alert.alert('Expense delete karein?', `"${expense.title}" (${formatRupees(expense.amount)}) hamesha ke liye hat jayega.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          if (!session) return;
          setDeletingId(expense.id);
          void deleteExpense({ groupId: session.groupId, token: session.token, expenseId: expense.id })
            .then(() => loadAll())
            .catch(() => undefined)
            .finally(() => setDeletingId(null));
        },
      },
    ]);
  };

  const pendingExpenses = expenses.filter((expense) => expense.status === 'PENDING');
  const spending = dashboard?.spending;
  const totalDamage = (spending?.approved ?? 0) + (spending?.pending ?? 0);
  const settlement = dashboard?.settlement;

  return (
    <View style={styles.root}>
      <Screen>
        <View style={styles.heading}>
          <Eyebrow>Sab kuch, ek jagah</Eyebrow>
          <Text style={styles.title}>Kharcha sheet 📊</Text>
          <Text style={styles.subtitle}>Math boring hai. Clear math sukoon hai.</Text>
        </View>

        <Card tone={isLeader ? 'lime' : 'purple'} style={styles.modeCard}>
          <Text style={styles.modeEmoji}>{isLeader ? '✏️' : '👀'}</Text>
          <View style={styles.modeCopy}>
            <Text style={styles.modeTitle}>{isLeader ? 'Edit mode on hai' : 'Read-only mode'}</Text>
            <Text style={styles.modeText}>{isLeader ? 'Aap pending requests approve/reject kar sakte ho.' : 'Aap sab dekh sakte ho. Leader approve karega.'}</Text>
          </View>
        </Card>

        {voiceDrafts.length ? (
          <View style={styles.voiceSection}>
            <Text style={styles.voiceHeading}>🚨 Voice entries ko seedha karo</Text>
            {voiceDrafts.map((draft) => (
              <Pressable key={draft.id} onPress={() => openEditor(draft)}>
                <Card tone="raised" style={styles.voiceDraftCard}>
                  <View style={styles.voiceDraftCopy}>
                    <Text style={styles.voiceDraftTitle}>{draft.title ?? 'Expense detail missing'}</Text>
                    <Text style={styles.voiceDraftTranscript}>“{draft.transcript}”</Text>
                    <Text style={styles.voiceMissing}>{draft.missingFields.length ? `Missing: ${draft.missingFields.join(', ')}` : 'Review pending'}</Text>
                  </View>
                  <Text style={styles.voiceEdit}>Edit →</Text>
                </Card>
              </Pressable>
            ))}
          </View>
        ) : null}

        {isLeader && pendingExpenses.length ? (
          <View style={styles.voiceSection}>
            <Text style={styles.voiceHeading}>⏳ Approval ka wait kar rahe hain</Text>
            {pendingExpenses.map((expense) => (
              <Card key={expense.id} tone="raised" style={styles.pendingCard}>
                <View style={styles.pendingCopy}>
                  <Text style={styles.pendingTitle}>{expense.title}</Text>
                  <Text style={styles.pendingMeta}>{expense.createdBy?.name ?? 'Kisi'} ne bheja · {expense.category} · {formatRupees(expense.amount)}</Text>
                </View>
                <View style={styles.pendingActions}>
                  <Pressable
                    disabled={approvingId === expense.id}
                    onPress={() => void decideExpense(expense.id, 'REJECTED')}
                    style={[styles.pendingButton, styles.rejectButton]}
                  >
                    <Text style={styles.rejectText}>✕</Text>
                  </Pressable>
                  <Pressable
                    disabled={approvingId === expense.id}
                    onPress={() => void decideExpense(expense.id, 'APPROVED')}
                    style={[styles.pendingButton, styles.approveButton]}
                  >
                    {approvingId === expense.id ? <ActivityIndicator size="small" color={colors.background} /> : <Text style={styles.approveText}>✓</Text>}
                  </Pressable>
                </View>
              </Card>
            ))}
          </View>
        ) : null}

        <View style={styles.tableHeader}>
          <Text style={[styles.headerText, styles.personColumn]}>PERSON</Text>
          <Text style={[styles.headerText, styles.categoryColumn]}>CATEGORY</Text>
          <Text style={[styles.headerText, styles.amountColumn]}>AMOUNT</Text>
        </View>

        <Card style={styles.tableCard}>
          {expenses.length ? (
            expenses.map((expense, index) => (
              <Pressable
                key={expense.id}
                onLongPress={isLeader ? () => setActionsFor(expense) : undefined}
                disabled={deletingId === expense.id}
                style={[styles.row, index < expenses.length - 1 && styles.rowBorder]}
              >
                <View style={styles.personColumn}>
                  <View style={styles.personLine}>
                    <View style={styles.emojiBox}><Text>{categoryEmoji[expense.category] ?? '💸'}</Text></View>
                    <View style={styles.personCopy}>
                      <Text style={styles.person}>{expense.title}</Text>
                      <Text style={styles.paidBy}>
                        Paid by {expense.paidBy?.name ?? 'Koi'}{expense.status !== 'APPROVED' ? ` · ${expense.status === 'PENDING' ? 'Pending' : 'Rejected'}` : ''}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.categoryColumn}><Text style={styles.category}>{expense.category}</Text></View>
                <View style={styles.amountColumn}>
                  {deletingId === expense.id ? <ActivityIndicator size="small" color={colors.muted} /> : <Text style={styles.amount}>{formatRupees(expense.amount)}</Text>}
                </View>
              </Pressable>
            ))
          ) : (
            <Text style={styles.emptyText}>Abhi tak koi entry nahi hui.</Text>
          )}
        </Card>

        <Card tone="raised" style={styles.totalCard}>
          <View><Text style={styles.totalLabel}>TOTAL DAMAGE</Text><Text style={styles.totalMeta}>{expenses.length} entries</Text></View>
          <Text style={styles.totalAmount}>{formatRupees(totalDamage)}</Text>
        </Card>

        <Card tone="orange" style={styles.settlementCard}>
          <Text style={styles.settlementTitle}>{settlement?.summary ?? 'Abhi koi expense nahi hai.'}</Text>
          <Text style={styles.settlementHint}>Minimum transfers, maximum dosti.</Text>
          {settlement?.payments.length ? (
            settlement.payments.map((payment, index) => (
              <View key={index} style={styles.payment}>
                <Text style={styles.paymentText}>{payment.fromName} owes {payment.toName}</Text>
                <Text style={styles.paymentAmount}>{formatRupees(payment.amount)}</Text>
              </View>
            ))
          ) : null}
        </Card>
      </Screen>

      <Modal transparent animationType="slide" visible={Boolean(editing)} onRequestClose={() => { if (!saving) setEditing(null); }}>
        <View style={styles.overlay}>
          <ScrollView style={styles.editorCard} contentContainerStyle={styles.editorContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.editorEyebrow}>VOICE ENTRY EDITOR</Text>
            <Text style={styles.editorTitle}>Harami pan fix karo 😅</Text>
            <Text style={styles.editorTranscript}>“{editing?.transcript}”</Text>

            <Text style={styles.inputLabel}>Kahan kharcha hua?</Text>
            <TextInput value={title} onChangeText={setTitle} placeholder="e.g. Dinner scene" placeholderTextColor={colors.muted} style={styles.input} />
            <Text style={styles.inputLabel}>Amount (PKR)</Text>
            <TextInput value={amount} onChangeText={(value) => setAmount(value.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="e.g. 8200" placeholderTextColor={colors.muted} style={styles.input} />

            <Text style={styles.inputLabel}>Category</Text>
            <View style={styles.chips}>{categories.map((item) => (
              <Pressable key={item} onPress={() => setCategory(item)} style={[styles.chip, category === item && styles.chipActive]}>
                <Text style={[styles.chipText, category === item && styles.chipTextActive]}>{item}</Text>
              </Pressable>
            ))}</View>

            <Text style={styles.inputLabel}>Paid by</Text>
            <View style={styles.chips}>{members.map((member) => (
              <Pressable key={member.id} onPress={() => setPaidByMemberId(member.id)} style={[styles.chip, paidByMemberId === member.id && styles.chipActive]}>
                <Text style={[styles.chipText, paidByMemberId === member.id && styles.chipTextActive]}>{member.name}</Text>
              </Pressable>
            ))}</View>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.editorActions}>
              <Pressable disabled={saving} onPress={() => setEditing(null)} style={[styles.editorButton, styles.cancelButton]}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              <Pressable disabled={saving} onPress={() => void save(false)} style={[styles.editorButton, styles.saveButton]}><Text style={styles.saveText}>Save</Text></Pressable>
            </View>
            <Pressable disabled={saving} onPress={() => void save(true)} style={styles.acceptButton}>
              {saving ? <ActivityIndicator color={colors.background} /> : <Text style={styles.acceptText}>Save & accept entry ✓</Text>}
            </Pressable>
          </ScrollView>
        </View>
      </Modal>

      <Modal transparent animationType="fade" visible={Boolean(actionsFor)} onRequestClose={() => setActionsFor(null)}>
        <Pressable style={styles.actionsOverlay} onPress={() => setActionsFor(null)}>
          <View style={styles.actionsCard}>
            <Text style={styles.actionsTitle}>{actionsFor?.title}</Text>
            <Text style={styles.actionsMeta}>{actionsFor ? formatRupees(actionsFor.amount) : ''} · {actionsFor?.category}</Text>
            <Pressable onPress={() => actionsFor && openExpenseEditor(actionsFor)} style={styles.actionsButton}>
              <Text style={styles.actionsButtonText}>✏️ Edit</Text>
            </Pressable>
            <Pressable onPress={() => actionsFor && confirmDeleteExpense(actionsFor)} style={styles.actionsButton}>
              <Text style={[styles.actionsButtonText, styles.actionsDeleteText]}>🗑️ Delete</Text>
            </Pressable>
            <Pressable onPress={() => setActionsFor(null)} style={styles.actionsCancel}>
              <Text style={styles.actionsCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <Modal transparent animationType="slide" visible={Boolean(editingExpense)} onRequestClose={() => { if (!expenseSaving) setEditingExpense(null); }}>
        <View style={styles.overlay}>
          <ScrollView style={styles.editorCard} contentContainerStyle={styles.editorContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.editorEyebrow}>EXPENSE EDITOR</Text>
            <Text style={styles.editorTitle}>Entry theek karo</Text>

            <Text style={styles.inputLabel}>Kahan kharcha hua?</Text>
            <TextInput value={expenseTitle} onChangeText={setExpenseTitle} placeholder="e.g. Dinner scene" placeholderTextColor={colors.muted} style={styles.input} />
            <Text style={styles.inputLabel}>Amount (PKR)</Text>
            <TextInput value={expenseAmount} onChangeText={(value) => setExpenseAmount(value.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="e.g. 8200" placeholderTextColor={colors.muted} style={styles.input} />

            <Text style={styles.inputLabel}>Category</Text>
            <View style={styles.chips}>{categories.map((item) => (
              <Pressable key={item} onPress={() => setExpenseCategory(item)} style={[styles.chip, expenseCategory === item && styles.chipActive]}>
                <Text style={[styles.chipText, expenseCategory === item && styles.chipTextActive]}>{item}</Text>
              </Pressable>
            ))}</View>

            <Text style={styles.inputLabel}>Paid by</Text>
            <View style={styles.chips}>{members.map((member) => (
              <Pressable key={member.id} onPress={() => setExpensePaidBy(member.id)} style={[styles.chip, expensePaidBy === member.id && styles.chipActive]}>
                <Text style={[styles.chipText, expensePaidBy === member.id && styles.chipTextActive]}>{member.name}</Text>
              </Pressable>
            ))}</View>

            {expenseError ? <Text style={styles.error}>{expenseError}</Text> : null}
            <View style={styles.editorActions}>
              <Pressable disabled={expenseSaving} onPress={() => setEditingExpense(null)} style={[styles.editorButton, styles.cancelButton]}><Text style={styles.cancelText}>Cancel</Text></Pressable>
              <Pressable disabled={expenseSaving} onPress={() => void saveExpense()} style={[styles.editorButton, styles.saveButton]}>
                {expenseSaving ? <ActivityIndicator color={colors.background} /> : <Text style={styles.saveText}>Save</Text>}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  heading: { gap: spacing.sm, marginTop: spacing.sm },
  title: { color: colors.white, fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  subtitle: { color: colors.muted, fontSize: 14 },
  modeCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.medium, marginTop: spacing.sm },
  modeEmoji: { fontSize: 27 },
  modeCopy: { flex: 1 },
  modeTitle: { color: colors.background, fontSize: 15, fontWeight: '900' },
  modeText: { color: '#4B463F', fontSize: 11, lineHeight: 17, marginTop: 3 },
  voiceSection: { gap: spacing.sm },
  voiceHeading: { color: colors.orange, fontSize: 17, fontWeight: '900' },
  voiceDraftCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderColor: colors.orange },
  voiceDraftCopy: { flex: 1 },
  voiceDraftTitle: { color: colors.white, fontSize: 15, fontWeight: '900' },
  voiceDraftTranscript: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  voiceMissing: { color: colors.orange, fontSize: 10, fontWeight: '800', marginTop: 6 },
  voiceEdit: { color: colors.lime, fontSize: 12, fontWeight: '900' },
  pendingCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderColor: colors.orange },
  pendingCopy: { flex: 1 },
  pendingTitle: { color: colors.white, fontSize: 15, fontWeight: '900' },
  pendingMeta: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  pendingActions: { flexDirection: 'row', gap: spacing.xs },
  pendingButton: { width: 40, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  rejectButton: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.danger },
  approveButton: { backgroundColor: colors.lime },
  rejectText: { color: colors.danger, fontSize: 16, fontWeight: '900' },
  approveText: { color: colors.background, fontSize: 16, fontWeight: '900' },
  tableHeader: { flexDirection: 'row', paddingHorizontal: spacing.sm, marginTop: spacing.sm },
  headerText: { color: colors.muted, fontSize: 9, letterSpacing: 0.7, fontWeight: '900' },
  personColumn: { flex: 1.35 },
  categoryColumn: { flex: 0.85, justifyContent: 'center' },
  amountColumn: { flex: 0.85, justifyContent: 'center', alignItems: 'flex-end' },
  tableCard: { paddingVertical: 4, paddingHorizontal: spacing.md },
  emptyText: { color: colors.muted, fontSize: 13, lineHeight: 19, paddingVertical: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 76 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  personLine: { flexDirection: 'row', alignItems: 'center' },
  emojiBox: { width: 36, height: 36, borderRadius: 11, backgroundColor: colors.cardElevated, alignItems: 'center', justifyContent: 'center' },
  personCopy: { marginLeft: spacing.sm, flexShrink: 1 },
  person: { color: colors.white, fontSize: 13, fontWeight: '900' },
  paidBy: { color: colors.muted, fontSize: 9, marginTop: 3 },
  category: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  amount: { color: colors.white, fontSize: 11, fontWeight: '900' },
  totalCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { color: colors.muted, fontSize: 10, letterSpacing: 1, fontWeight: '900' },
  totalMeta: { color: colors.muted, fontSize: 10, marginTop: 4 },
  totalAmount: { color: colors.lime, fontSize: 22, fontWeight: '900' },
  settlementCard: { gap: spacing.sm },
  settlementTitle: { color: colors.background, fontSize: 19, fontWeight: '900' },
  settlementHint: { color: '#6E3E2B', fontSize: 11 },
  payment: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#D9784E', paddingTop: spacing.sm },
  paymentText: { color: colors.background, fontSize: 12, fontWeight: '700' },
  paymentAmount: { color: colors.background, fontSize: 12, fontWeight: '900' },
  actionsOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  actionsCard: { width: '100%', maxWidth: 420, borderRadius: radii.large, backgroundColor: colors.cardElevated, padding: spacing.lg, gap: spacing.xs, borderWidth: 1, borderColor: colors.line },
  actionsTitle: { color: colors.white, fontSize: 17, fontWeight: '900' },
  actionsMeta: { color: colors.muted, fontSize: 12, marginBottom: spacing.sm },
  actionsButton: { minHeight: 48, borderRadius: radii.medium, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  actionsButtonText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  actionsDeleteText: { color: colors.danger },
  actionsCancel: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  actionsCancelText: { color: colors.muted, fontSize: 13, fontWeight: '800' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'flex-end' },
  editorCard: { maxHeight: '92%', backgroundColor: colors.cardElevated, borderTopLeftRadius: radii.large, borderTopRightRadius: radii.large },
  editorContent: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  editorEyebrow: { color: colors.lime, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  editorTitle: { color: colors.white, fontSize: 25, fontWeight: '900' },
  editorTranscript: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  inputLabel: { color: colors.white, fontSize: 12, fontWeight: '800', marginTop: spacing.xs },
  input: { minHeight: 48, borderRadius: radii.small, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, color: colors.white, paddingHorizontal: spacing.md, fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  chipActive: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { color: colors.muted, fontSize: 11, fontWeight: '800' },
  chipTextActive: { color: colors.background },
  error: { color: colors.danger, fontSize: 12, lineHeight: 18 },
  editorActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  editorButton: { flex: 1, minHeight: 48, borderRadius: radii.medium, alignItems: 'center', justifyContent: 'center' },
  cancelButton: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  saveButton: { backgroundColor: colors.purple },
  cancelText: { color: colors.white, fontWeight: '900' },
  saveText: { color: colors.background, fontWeight: '900' },
  acceptButton: { minHeight: 52, borderRadius: radii.medium, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' },
  acceptText: { color: colors.background, fontSize: 14, fontWeight: '900' },
});
