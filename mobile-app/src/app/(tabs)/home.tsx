import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, Eyebrow, PrimaryButton, ProgressBar, Screen, SectionTitle } from '@/components/ui';
import { formatRupees } from '@/data/mockData';
import { useAppState } from '@/state/AppContext';
import { colors, radii, spacing } from '@/theme';
import { getDashboard, listBudgetSuggestions, listExpenses, listVoiceDrafts, type ApiExpense, type DashboardResponse } from '@/services/api';
import { useGroupEvents } from '@/hooks/useGroupEvents';

const categoryEmoji: Record<string, string> = {
  Food: '🍕',
  Transport: '⛽',
  Hotel: '🏨',
  Shopping: '🛍️',
  Entertainment: '🎉',
  Extra: '🎒',
};

export default function HomeScreen() {
  const { groupName, groupCode, session, leaveGroup } = useAppState();
  const [notice, setNotice] = useState('');
  const [pendingVoiceCount, setPendingVoiceCount] = useState(0);
  const [suggestionCount, setSuggestionCount] = useState(0);
  const [pendingExpenses, setPendingExpenses] = useState<ApiExpense[]>([]);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const isLeader = Boolean(dashboard && session && dashboard.group.leaderId === session.memberId);
  const budgetLocked = dashboard?.group.budget.status === 'LOCKED';

  const load = useCallback(() => {
    if (!session) return;
    void listVoiceDrafts({ groupId: session.groupId, token: session.token })
      .then((response) => setPendingVoiceCount(response.data.voiceDrafts.filter((draft) => ['NEEDS_DETAILS', 'PENDING_REVIEW'].includes(draft.status)).length))
      .catch(() => setPendingVoiceCount(0));
    void getDashboard({ groupId: session.groupId, token: session.token })
      .then((response) => setDashboard(response.data))
      .catch(() => setDashboard(null))
      .finally(() => setLoading(false));
    void listBudgetSuggestions({ groupId: session.groupId, token: session.token })
      .then((response) => setSuggestionCount(response.data.suggestions.length))
      .catch(() => setSuggestionCount(0));
    void listExpenses({ groupId: session.groupId, token: session.token, status: 'PENDING' })
      .then((response) => setPendingExpenses(response.data.expenses))
      .catch(() => setPendingExpenses([]));
  }, [session]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useGroupEvents(session?.groupId, session?.token, load);

  const pendingExpenseCount = pendingExpenses.length;
  const myPendingCount = pendingExpenses.filter((expense) => expense.createdBy?.id === session?.memberId).length;

  const spending = dashboard?.spending;
  const spent = spending?.approved ?? 0;
  const totalBudget = spending?.groupBudget ?? 0;
  const progress = spending?.progressPercent ?? 0;
  const recentExpenses = dashboard?.recentExpenses.slice(0, 3) ?? [];
  const payments = dashboard?.settlement.payments.slice(0, 2) ?? [];
  const settlementSummary = dashboard?.settlement.summary ?? 'Abhi koi expense nahi hai.';

  const confirmLeaveGroup = () => {
    Alert.alert('Group chhodna hai?', 'Aap wapas onboarding screen par chale jaoge. Dobara join karne ke liye code chahiye hoga.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Chhodo', style: 'destructive', onPress: () => { leaveGroup(); router.replace('/'); } },
    ]);
  };

  return (
    <View style={styles.root}>
      <Screen>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Eyebrow>{groupCode}</Eyebrow>
            <Text style={styles.groupName}>{groupName}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable onPress={confirmLeaveGroup}><Text style={styles.leaveLink}>Chhodo ↩</Text></Pressable>
            <View style={styles.logoCircle}><Text style={styles.logoEmoji}>🪩</Text></View>
          </View>
        </View>

        <View style={styles.greetingRow}>
          <View>
            <Text style={styles.greeting}>{isLeader ? 'Sarkar hazir hain 👑' : 'Aap sirf public ho 🎭'}</Text>
            <Text style={styles.greetingSub}>{isLeader ? 'Sabka paisa aapke rehem pe hai. Zimmedari se chalao, warna agli trip solo jaana padega 😅' : 'Paisa leader ke paas hai — dua karo woh honest nikle, warna dosti ka hisaab gaya.'}</Text>
          </View>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{isLeader ? '👑' : '🎒'}</Text>
          </View>
        </View>

        {pendingVoiceCount > 0 ? (
          <Pressable onPress={() => router.push('/sheet')}>
            <Card tone="orange" style={styles.haramiAlert}>
              <Text style={styles.haramiEmoji}>🚨</Text>
              <View style={styles.haramiCopy}>
                <Text style={styles.haramiTitle}>Bhai harami pan ho raha hai, Sheet par dekho.</Text>
                <Text style={styles.haramiText}>{pendingVoiceCount} voice {pendingVoiceCount === 1 ? 'entry incomplete/pending hai' : 'entries incomplete/pending hain'}. Details fix karni hain.</Text>
              </View>
              <Text style={styles.haramiArrow}>→</Text>
            </Card>
          </Pressable>
        ) : null}

        {isLeader && !budgetLocked && suggestionCount > 0 ? (
          <Pressable onPress={() => router.push('/budget')}>
            <Card tone="lime" style={styles.haramiAlert}>
              <Text style={styles.haramiEmoji}>💰</Text>
              <View style={styles.haramiCopy}>
                <Text style={styles.suggestionAlertTitle}>Sarkar, budget ke suggestions aa gaye hain!</Text>
                <Text style={styles.suggestionAlertText}>{suggestionCount} {suggestionCount === 1 ? 'banda' : 'log'} apna budget bata chuke hain. Dekh kar final karo.</Text>
              </View>
              <Text style={styles.haramiArrow}>→</Text>
            </Card>
          </Pressable>
        ) : null}

        {isLeader && pendingExpenseCount > 0 ? (
          <Pressable onPress={() => router.push('/notifications')}>
            <Card tone="orange" style={styles.haramiAlert}>
              <Text style={styles.haramiEmoji}>🔔</Text>
              <View style={styles.haramiCopy}>
                <Text style={styles.suggestionAlertTitle}>{pendingExpenseCount} naya {pendingExpenseCount === 1 ? 'expense request aaya' : 'expense requests aaye'} hai!</Text>
                <Text style={styles.suggestionAlertText}>Approve ya reject karne ke liye tap karo.</Text>
              </View>
              <Text style={styles.haramiArrow}>→</Text>
            </Card>
          </Pressable>
        ) : null}

        {!isLeader && myPendingCount > 0 ? (
          <Pressable onPress={() => router.push('/sheet')}>
            <Card tone="purple" style={styles.haramiAlert}>
              <Text style={styles.haramiEmoji}>⏳</Text>
              <View style={styles.haramiCopy}>
                <Text style={styles.suggestionAlertTitle}>{myPendingCount} {myPendingCount === 1 ? 'request' : 'requests'} abhi pending {myPendingCount === 1 ? 'hai' : 'hain'}!</Text>
                <Text style={styles.suggestionAlertText}>Leader ke approve karne ka wait karo. Sabar karo, paisa aa jayega 🤞</Text>
              </View>
              <Text style={styles.haramiArrow}>→</Text>
            </Card>
          </Pressable>
        ) : null}

        {loading ? (
          <Card tone="raised" style={styles.totalCard}>
            <Text style={styles.cardLabel}>Dashboard load ho raha hai…</Text>
          </Card>
        ) : (
          <>
            <Card tone="raised" style={styles.totalCard}>
              <Text style={styles.cardLabel}>GROUP SPENDING</Text>
              <Text style={styles.totalAmount}>{formatRupees(spent)}</Text>
              <View style={styles.budgetLine}>
                <Text style={styles.budgetText}>{formatRupees(totalBudget)} budget</Text>
                <Text style={styles.budgetPercent}>{progress}% used</Text>
              </View>
              <ProgressBar value={progress} />
              <Text style={styles.safeText}>{formatRupees(Math.max(0, totalBudget - spent))} abhi safe hain. Filhal. 😅</Text>
            </Card>

            <View style={styles.miniGrid}>
              <Card style={styles.miniCard}>
                <Text style={styles.miniEmoji}>🎯</Text>
                <Text style={styles.miniLabel}>Mera budget</Text>
                <Text style={styles.miniAmount}>{formatRupees(dashboard?.group.budget.individualAmount ?? 0)}</Text>
              </Card>
              <Card style={styles.miniCard}>
                <Text style={styles.miniEmoji}>🔥</Text>
                <Text style={styles.miniLabel}>Mera kharcha</Text>
                <Text style={styles.miniAmount}>{formatRupees(spending?.currentMemberPaid ?? 0)}</Text>
              </Card>
            </View>

            <SectionTitle>{isLeader ? 'Leader controls' : 'Aap ka scene'}</SectionTitle>
            <Card tone={isLeader ? 'lime' : 'purple'} style={styles.actionCard}>
              <Text style={styles.actionEmoji}>{isLeader ? '🎙️' : '🧾'}</Text>
              <View style={styles.actionCopy}>
                <Text style={styles.actionTitle}>{isLeader ? 'Kharcha add karo' : 'Expense request bhejo'}</Text>
                <Text style={styles.actionText}>{isLeader ? 'Type karo ya voice se bolo. “Dinner 8200, Ali ne diye.”' : 'Receipt ya amount bhejo. Leader approve karega.'}</Text>
              </View>
              <Pressable onPress={() => router.push('/voice')} style={styles.roundAction}>
                <Text style={styles.roundActionText}>→</Text>
              </Pressable>
            </Card>
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}

            <SectionTitle>Recent hungama</SectionTitle>
            <Card>
              {recentExpenses.length ? (
                recentExpenses.map((expense, index) => (
                  <View key={expense.id} style={[styles.activityRow, index < recentExpenses.length - 1 && styles.activityBorder]}>
                    <View style={styles.activityIcon}><Text>{categoryEmoji[expense.category] ?? '💸'}</Text></View>
                    <View style={styles.activityCopy}>
                      <Text style={styles.activityTitle}>{expense.title}</Text>
                      <Text style={styles.activityMeta}>{expense.paidBy?.name ?? 'Koi'} ne pay kiya</Text>
                    </View>
                    <Text style={styles.activityAmount}>{formatRupees(expense.amount)}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>Abhi koi kharcha nahi hua. Pehli entry add karo!</Text>
              )}
            </Card>

            <Card tone="raised" style={styles.sheetAccess}>
              <View style={styles.sheetIcon}><Text style={styles.sheetEmoji}>📊</Text></View>
              <View style={styles.sheetCopy}>
                <Text style={styles.sheetTitle}>{isLeader ? 'Full spreadsheet access' : 'Read-only spreadsheet'}</Text>
                <Text style={styles.sheetText}>{isLeader ? 'Rows edit karo, categories fix karo.' : 'Sab dekh sakte ho, edit leader karega.'}</Text>
              </View>
            </Card>

            <SectionTitle>Settlement preview</SectionTitle>
            <Card tone="orange" style={styles.settlement}>
              <Text style={styles.settlementTitle}>{settlementSummary}</Text>
              {payments.map((payment, index) => (
                <View key={index} style={styles.settlementLine}>
                  <Text style={styles.settlementText}>{payment.fromName} owes {payment.toName}</Text>
                  <Text style={styles.settlementAmount}>{formatRupees(payment.amount)}</Text>
                </View>
              ))}
              <PrimaryButton label="Poora settlement dekho" variant="secondary" onPress={() => setNotice('Settlement abhi demo preview hai ✌️')} />
            </Card>
          </>
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerCopy: { flex: 1, gap: 3 },
  groupName: { color: colors.white, fontSize: 18, fontWeight: '900' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  leaveLink: { color: colors.muted, fontSize: 11, fontWeight: '800' },
  logoCircle: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cardElevated, alignItems: 'center', justifyContent: 'center' },
  logoEmoji: { fontSize: 22 },
  greetingRow: { marginTop: spacing.lg, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { color: colors.white, fontSize: 28, fontWeight: '900', letterSpacing: -0.7 },
  greetingSub: { color: colors.muted, fontSize: 13, marginTop: 4 },
  roleBadge: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  roleBadgeText: { fontSize: 18 },
  haramiAlert: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  haramiEmoji: { fontSize: 24 },
  haramiCopy: { flex: 1 },
  haramiTitle: { color: colors.background, fontSize: 14, lineHeight: 19, fontWeight: '900' },
  haramiText: { color: '#603824', fontSize: 10, lineHeight: 15, marginTop: 3 },
  haramiArrow: { color: colors.background, fontSize: 20, fontWeight: '900' },
  suggestionAlertTitle: { color: colors.background, fontSize: 14, lineHeight: 19, fontWeight: '900' },
  suggestionAlertText: { color: '#1F3D14', fontSize: 10, lineHeight: 15, marginTop: 3 },
  totalCard: { marginTop: spacing.sm },
  cardLabel: { color: colors.muted, fontSize: 11, letterSpacing: 1.2, fontWeight: '900' },
  totalAmount: { color: colors.white, fontSize: 36, fontWeight: '900', letterSpacing: -1.2, marginVertical: spacing.sm },
  budgetLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.sm },
  budgetText: { color: colors.muted, fontSize: 12 },
  budgetPercent: { color: colors.lime, fontSize: 12, fontWeight: '900' },
  safeText: { color: colors.muted, fontSize: 11, marginTop: spacing.sm },
  miniGrid: { flexDirection: 'row', gap: spacing.sm },
  miniCard: { flex: 1, padding: spacing.md, borderRadius: radii.medium },
  miniEmoji: { fontSize: 20, marginBottom: spacing.sm },
  miniLabel: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  miniAmount: { color: colors.white, fontSize: 18, fontWeight: '900', marginTop: 4 },
  actionCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  actionEmoji: { fontSize: 30 },
  actionCopy: { flex: 1 },
  actionTitle: { color: colors.background, fontSize: 17, fontWeight: '900' },
  actionText: { color: '#4C483D', fontSize: 11, lineHeight: 16, marginTop: 4 },
  roundAction: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  roundActionText: { color: colors.white, fontSize: 20, fontWeight: '900' },
  notice: { color: colors.lime, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  emptyText: { color: colors.muted, fontSize: 13, lineHeight: 19, paddingVertical: spacing.sm },
  activityRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  activityBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  activityIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.cardElevated, alignItems: 'center', justifyContent: 'center' },
  activityCopy: { flex: 1, marginLeft: spacing.sm },
  activityTitle: { color: colors.white, fontSize: 14, fontWeight: '800' },
  activityMeta: { color: colors.muted, fontSize: 11, marginTop: 3 },
  activityAmount: { color: colors.white, fontSize: 13, fontWeight: '900' },
  sheetAccess: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sheetIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  sheetEmoji: { fontSize: 22 },
  sheetCopy: { flex: 1 },
  sheetTitle: { color: colors.white, fontSize: 15, fontWeight: '900' },
  sheetText: { color: colors.muted, fontSize: 11, lineHeight: 17, marginTop: 3 },
  settlement: { gap: spacing.md },
  settlementTitle: { color: colors.background, fontSize: 20, fontWeight: '900' },
  settlementLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#D9774D', paddingTop: spacing.sm },
  settlementText: { color: colors.background, fontSize: 13, fontWeight: '700' },
  settlementAmount: { color: colors.background, fontSize: 14, fontWeight: '900' },
});
