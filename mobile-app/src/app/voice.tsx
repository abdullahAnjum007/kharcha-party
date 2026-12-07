import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { BottomNav, Card, Eyebrow, Field, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { voiceLogs as demoVoiceLogs } from '@/data/mockData';
import { createExpense, getDashboard, getGroup, listVoiceDrafts, reviewVoiceDraft, uploadVoiceDraft, type ApiMember, type VoiceDraft } from '@/services/api';
import { useAppState } from '@/state/AppContext';
import { colors, radii, spacing } from '@/theme';

type DisplayLog = { id: string; transcript: string; status: 'Accepted' | 'Pending' | 'Denied'; time: string };
type EntryMode = 'voice' | 'manual';

const manualCategories = ['Food', 'Transport', 'Hotel', 'Shopping', 'Entertainment', 'Extra'] as const;

export default function VoiceScreen() {
  const { session } = useAppState();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);
  const [draft, setDraft] = useState<VoiceDraft | null>(null);
  const [processing, setProcessing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState('');
  const [newLogs, setNewLogs] = useState<DisplayLog[]>([]);
  const logs: DisplayLog[] = [...newLogs, ...demoVoiceLogs];

  const [mode, setMode] = useState<EntryMode>('voice');
  const [members, setMembers] = useState<ApiMember[]>([]);
  const [isLeader, setIsLeader] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualAmount, setManualAmount] = useState('');
  const [manualCategory, setManualCategory] = useState<string | null>(null);
  const [manualPaidBy, setManualPaidBy] = useState<string | null>(null);
  const [manualSaving, setManualSaving] = useState(false);
  const [manualError, setManualError] = useState('');
  const [manualSuccess, setManualSuccess] = useState('');

  useEffect(() => {
    if (!session) return;
    void listVoiceDrafts({ groupId: session.groupId, token: session.token })
      .then((response) => setNewLogs(response.data.voiceDrafts.map((item) => ({
        id: item.id,
        transcript: item.transcript,
        status: item.status === 'ACCEPTED' ? 'Accepted' : item.status === 'DENIED' ? 'Denied' : 'Pending',
        time: new Date(item.updatedAt).toLocaleString(),
      }))))
      .catch(() => undefined);
    void getGroup({ groupId: session.groupId, token: session.token })
      .then((response) => setMembers(response.data.members))
      .catch(() => undefined);
    void getDashboard({ groupId: session.groupId, token: session.token })
      .then((response) => setIsLeader(response.data.currentMember.role === 'LEADER'))
      .catch(() => undefined);
  }, [session]);

  const selectedPaidBy = isLeader ? (manualPaidBy ?? session?.memberId ?? null) : (session?.memberId ?? null);

  const submitManual = async () => {
    if (!session) return;
    setManualError('');
    setManualSuccess('');
    const amountNumber = Number(manualAmount);
    if (manualTitle.trim().length < 2) {
      setManualError('Title thoda lamba likho.');
      return;
    }
    if (!amountNumber || amountNumber <= 0) {
      setManualError('Sahi amount likho.');
      return;
    }
    if (!manualCategory) {
      setManualError('Category chuno.');
      return;
    }
    setManualSaving(true);
    try {
      await createExpense({
        groupId: session.groupId,
        token: session.token,
        title: manualTitle.trim(),
        category: manualCategory,
        amount: amountNumber,
        paidByMemberId: selectedPaidBy ?? undefined,
      });
      setManualTitle('');
      setManualAmount('');
      setManualCategory(null);
      setManualSuccess(isLeader ? 'Entry add ho gayi ✅ Home par dekho.' : 'Request bhej di ✈️ Leader approve karega.');
    } catch (reason) {
      setManualError(reason instanceof Error ? reason.message : 'Entry save nahi ho saki.');
    } finally {
      setManualSaving(false);
    }
  };

  const uploadRecording = async (uri: string) => {
    if (!session) return;
    setProcessing(true);
    setError('');
    try {
      const response = await uploadVoiceDraft({ uri, groupId: session.groupId, token: session.token });
      setDraft(response.data.voiceDraft);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Voice samajh nahi aayi. Dobara try karein.');
    } finally {
      setProcessing(false);
    }
  };

  const toggleRecording = async () => {
    if (!session || processing || reviewing) return;
    setError('');
    try {
      if (recorderState.isRecording) {
        await recorder.stop();
        await setAudioModeAsync({ allowsRecording: false });
        if (!recorder.uri) throw new Error('Recording file nahi mili. Dobara try karein.');
        await uploadRecording(recorder.uri);
        return;
      }
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Voice entry ke liye microphone permission zaroori hai.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Recording start nahi ho saki.');
    }
  };

  const review = async (decision: 'accept' | 'deny') => {
    if (!session || !draft) return;
    setReviewing(true);
    setError('');
    try {
      const response = await reviewVoiceDraft({ groupId: session.groupId, draftId: draft.id, token: session.token, decision });
      const reviewed = response.data.voiceDraft;
      setNewLogs((current) => [{ id: reviewed.id, transcript: reviewed.transcript, status: decision === 'accept' ? 'Accepted' : 'Denied', time: 'Abhi' }, ...current]);
      setDraft(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Entry review nahi ho saki.');
    } finally {
      setReviewing(false);
    }
  };

  const seconds = Math.floor(recorderState.durationMillis / 1000);
  const saveForLater = () => {
    if (!draft) return;
    setNewLogs((current) => [{ id: draft.id, transcript: draft.transcript, status: 'Pending', time: 'Abhi' }, ...current.filter((item) => item.id !== draft.id)]);
    setDraft(null);
  };

  return (
    <View style={styles.root}>
      <Screen>
        <View style={styles.heading}>
          <Eyebrow>Bol ke kharcha likho</Eyebrow>
          <Text style={styles.title}>Voice log 🎙️</Text>
          <Text style={styles.subtitle}>Roman Urdu ya Hinglish mein bolo. AI pehle entry dikhayega; aap ke Accept ke baad hi kharcha save hoga.</Text>
        </View>

        <View style={styles.modeSwitch}>
          <Pressable onPress={() => setMode('voice')} style={[styles.modeButton, mode === 'voice' && styles.modeActive]}>
            <Text style={[styles.modeText, mode === 'voice' && styles.modeTextActive]}>🎙️ Voice</Text>
          </Pressable>
          <Pressable onPress={() => setMode('manual')} style={[styles.modeButton, mode === 'manual' && styles.modeActive]}>
            <Text style={[styles.modeText, mode === 'manual' && styles.modeTextActive]}>⌨️ Manual</Text>
          </Pressable>
        </View>

        {!session ? (
          <Card tone="raised" style={styles.notice}>
            <Text style={styles.noticeTitle}>🔐 Pehle group create ya join karein</Text>
            <Text style={styles.noticeText}>Expense ko sahi member aur group mein save karne ke liye backend session chahiye.</Text>
          </Card>
        ) : null}

        {mode === 'voice' ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={recorderState.isRecording ? 'Recording band karein' : 'Voice expense record karein'}
              disabled={!session || processing || reviewing}
              onPress={() => void toggleRecording()}
              style={({ pressed }) => [pressed && styles.pressed, !session && styles.disabled]}
            >
              <Card tone={recorderState.isRecording ? 'orange' : 'lime'} style={styles.recorder}>
                <View style={styles.mic}><Text style={styles.micEmoji}>{recorderState.isRecording ? '⏹️' : '🎙️'}</Text></View>
                <View style={styles.recorderCopy}>
                  <Text style={styles.recorderTitle}>{recorderState.isRecording ? `Sun raha hoon… ${seconds}s` : 'Tap karke bolo'}</Text>
                  <Text style={styles.recorderText}>{recorderState.isRecording ? 'Tap dobara karo aur AI ko bhejo.' : '“Hotel 12000, sab ke liye.”'}</Text>
                </View>
                <View style={styles.wave}><Text style={styles.waveText}>{recorderState.isRecording ? '▇▃▆▂▅' : '▂▅▇▃▆'}</Text></View>
              </Card>
            </Pressable>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </>
        ) : (
          <Card tone="raised" style={styles.manualCard}>
            <Text style={styles.manualTitle}>AI na ho toh yahan se likho ⌨️</Text>
            <Text style={styles.manualSubtitle}>Mic na chale ya AI quota khatam ho, seedha entry add karo.</Text>
            <Field label="Kahan kharcha hua?" value={manualTitle} onChangeText={setManualTitle} placeholder="e.g. Dinner scene" editable={!manualSaving} />
            <Field
              label="Amount (PKR)"
              value={manualAmount}
              onChangeText={(value) => setManualAmount(value.replace(/\D/g, ''))}
              keyboardType="number-pad"
              placeholder="e.g. 8200"
              editable={!manualSaving}
            />
            <Text style={styles.inputLabel}>Category</Text>
            <View style={styles.chips}>
              {manualCategories.map((item) => (
                <Pressable key={item} disabled={manualSaving} onPress={() => setManualCategory(item)} style={[styles.chip, manualCategory === item && styles.chipActive]}>
                  <Text style={[styles.chipText, manualCategory === item && styles.chipTextActive]}>{item}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.inputLabel}>Paid by</Text>
            {isLeader ? (
              <View style={styles.chips}>
                {members.map((member) => (
                  <Pressable key={member.id} disabled={manualSaving} onPress={() => setManualPaidBy(member.id)} style={[styles.chip, selectedPaidBy === member.id && styles.chipActive]}>
                    <Text style={[styles.chipText, selectedPaidBy === member.id && styles.chipTextActive]}>{member.name}</Text>
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text style={styles.manualSubtitle}>Aap sirf apna paid kharcha request kar sakte ho — leader approve karega.</Text>
            )}
            {manualError ? <Text style={styles.error}>{manualError}</Text> : null}
            {manualSuccess ? <Text style={styles.success}>{manualSuccess}</Text> : null}
            <PrimaryButton
              label={manualSaving ? 'Save ho raha hai…' : isLeader ? 'Expense add karo' : 'Request bhejo  ✈️'}
              disabled={manualSaving || !session}
              onPress={() => void submitManual()}
            />
          </Card>
        )}

        <SectionTitle>Recent transcripts</SectionTitle>
        <View style={styles.logs}>
          {logs.map((log) => (
            <Card key={log.id} style={styles.logCard}>
              <View style={styles.logTop}>
                <View style={[styles.status, log.status === 'Accepted' ? styles.accepted : log.status === 'Denied' ? styles.denied : styles.pending]}>
                  <Text style={[styles.statusText, log.status === 'Accepted' ? styles.acceptedText : log.status === 'Denied' ? styles.deniedText : styles.pendingText]}>
                    {log.status === 'Accepted' ? '✓ ' : log.status === 'Denied' ? '✕ ' : '⏳ '}{log.status}
                  </Text>
                </View>
                <Text style={styles.time}>{log.time}</Text>
              </View>
              <Text style={styles.transcript}>“{log.transcript}”</Text>
              <View style={styles.audioLine}>
                <View style={styles.play}><Text style={styles.playText}>▶</Text></View>
                <Text style={styles.fakeWave}>▁▃▆▂▇▅▂▆▃▁▅▇▂▃</Text>
                <Text style={styles.duration}>voice</Text>
              </View>
            </Card>
          ))}
        </View>

        <Card tone="raised" style={styles.futureCard}>
          <Text style={styles.futureTitle}>🧠 AI review guard on hai</Text>
          <Text style={styles.futureText}>Transcript aur parsed amount pehle modal mein aate hain. Deny se kuch save nahi hota; Accept se expense row banti hai.</Text>
        </Card>
      </Screen>
      <BottomNav />

      <Modal transparent animationType="fade" visible={processing || Boolean(draft)} onRequestClose={() => undefined}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            {processing ? (
              <View style={styles.processing}>
                <ActivityIndicator size="large" color={colors.lime} />
                <Text style={styles.modalTitle}>AI kharcha samajh raha hai…</Text>
                <Text style={styles.modalSubtitle}>Voice ko text aur clean entry mein convert kar raha hoon. 🪄</Text>
              </View>
            ) : draft ? (
              <>
                <Text style={styles.modalEyebrow}>ENTRY CHECK KAR LO</Text>
                <Text style={styles.modalTitle}>Yahi bola tha na? 👀</Text>
                <Text style={styles.modalSubtitle}>“{draft.transcript}”</Text>
                <View style={styles.entryHeader}>
                  <Text style={[styles.columnLabel, styles.entryMain]}>ENTRY</Text>
                  <Text style={styles.columnLabel}>AMOUNT</Text>
                </View>
                <View style={styles.entryRow}>
                  <View style={styles.entryMain}>
                    <Text style={styles.entryTitle}>{draft.title ?? 'Kahan kharcha hua? ⚠️'}</Text>
                    <Text style={styles.entryMeta}>{draft.category ?? 'Category missing'} · Paid by {draft.paidBy?.name ?? 'person missing'}</Text>
                  </View>
                  <Text style={styles.entryAmount}>{draft.amount ? `Rs. ${draft.amount.toLocaleString('en-PK')}` : 'Amount? ⚠️'}</Text>
                </View>
                {draft.missingFields.length ? (
                  <View style={styles.incompleteBox}>
                    <Text style={styles.incompleteTitle}>Kuch scene missing hai 🕵️</Text>
                    <Text style={styles.incompleteText}>Isay abhi pending chhor dein. Owner/leader Sheet mein baad mein details edit kar sakta hai.</Text>
                    <Pressable onPress={saveForLater} style={styles.laterButton}><Text style={styles.laterLabel}>Baad mein edit karunga →</Text></Pressable>
                  </View>
                ) : null}
                {error ? <Text style={styles.error}>{error}</Text> : null}
                <View style={styles.modalActions}>
                  <Pressable disabled={reviewing} onPress={() => void review('deny')} style={({ pressed }) => [styles.reviewButton, styles.denyButton, pressed && styles.pressed]}>
                    <Text style={styles.denyLabel}>Deny ✕</Text>
                  </Pressable>
                  <Pressable disabled={reviewing || draft.missingFields.length > 0} onPress={() => void review('accept')} style={({ pressed }) => [styles.reviewButton, styles.acceptButton, draft.missingFields.length > 0 && styles.disabled, pressed && styles.pressed]}>
                    {reviewing ? <ActivityIndicator color={colors.background} /> : <Text style={styles.acceptLabel}>Accept ✓</Text>}
                  </Pressable>
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  heading: { gap: spacing.sm, marginTop: spacing.sm },
  title: { color: colors.white, fontSize: 36, fontWeight: '900', letterSpacing: -1 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  modeSwitch: { flexDirection: 'row', backgroundColor: colors.card, borderRadius: radii.pill, padding: 3, gap: 3, marginTop: spacing.sm },
  modeButton: { flex: 1, minHeight: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  modeActive: { backgroundColor: colors.cardElevated },
  modeText: { color: colors.muted, fontSize: 13, fontWeight: '800' },
  modeTextActive: { color: colors.white },
  manualCard: { gap: spacing.sm, borderWidth: 1, borderColor: colors.line },
  manualTitle: { color: colors.white, fontSize: 18, fontWeight: '900' },
  manualSubtitle: { color: colors.muted, fontSize: 12, lineHeight: 18, marginBottom: spacing.xs },
  inputLabel: { color: colors.white, fontSize: 12, fontWeight: '800', marginTop: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  chipActive: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { color: colors.muted, fontSize: 11, fontWeight: '800' },
  chipTextActive: { color: colors.background },
  success: { color: colors.success, fontSize: 13, lineHeight: 19, fontWeight: '700' },
  recorder: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.sm },
  mic: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  micEmoji: { fontSize: 23 },
  recorderCopy: { flex: 1 },
  recorderTitle: { color: colors.background, fontSize: 17, fontWeight: '900' },
  recorderText: { color: '#4C542C', fontSize: 11, marginTop: 4 },
  wave: { backgroundColor: '#BFD95E', paddingHorizontal: 8, paddingVertical: 5, borderRadius: radii.pill },
  waveText: { color: colors.background, fontSize: 12, fontWeight: '900' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.5 },
  notice: { borderWidth: 1, borderColor: colors.purple },
  noticeTitle: { color: colors.white, fontSize: 14, fontWeight: '900' },
  noticeText: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
  logs: { gap: spacing.sm },
  logCard: { gap: spacing.md },
  logTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  status: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: radii.pill },
  accepted: { backgroundColor: '#293A25' },
  pending: { backgroundColor: '#433429' },
  denied: { backgroundColor: '#442626' },
  statusText: { fontSize: 10, fontWeight: '900' },
  acceptedText: { color: colors.success },
  pendingText: { color: colors.orange },
  deniedText: { color: colors.danger },
  time: { color: colors.muted, fontSize: 10 },
  transcript: { color: colors.white, fontSize: 18, lineHeight: 25, fontWeight: '800' },
  audioLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  play: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.cardElevated, alignItems: 'center', justifyContent: 'center' },
  playText: { color: colors.lime, fontSize: 10, marginLeft: 2 },
  fakeWave: { flex: 1, color: colors.muted, letterSpacing: 2 },
  duration: { color: colors.muted, fontSize: 10 },
  futureCard: { borderWidth: 1, borderColor: colors.line },
  futureTitle: { color: colors.white, fontSize: 14, fontWeight: '900' },
  futureText: { color: colors.muted, fontSize: 11, lineHeight: 18, marginTop: 5 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  modalCard: { width: '100%', maxWidth: 520, borderRadius: radii.large, backgroundColor: colors.cardElevated, padding: spacing.lg, gap: spacing.md, borderWidth: 1, borderColor: colors.line },
  processing: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  modalEyebrow: { color: colors.lime, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  modalTitle: { color: colors.white, fontSize: 24, lineHeight: 30, fontWeight: '900', textAlign: 'center' },
  modalSubtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  entryHeader: { flexDirection: 'row', paddingHorizontal: spacing.sm },
  columnLabel: { color: colors.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  entryMain: { flex: 1 },
  entryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.medium, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  entryTitle: { color: colors.white, fontSize: 17, fontWeight: '900' },
  entryMeta: { color: colors.muted, fontSize: 11, marginTop: 4 },
  entryAmount: { color: colors.lime, fontSize: 17, fontWeight: '900' },
  incompleteBox: { padding: spacing.md, borderRadius: radii.medium, backgroundColor: '#433429', gap: spacing.xs },
  incompleteTitle: { color: colors.orange, fontSize: 14, fontWeight: '900' },
  incompleteText: { color: colors.white, fontSize: 11, lineHeight: 17 },
  laterButton: { paddingVertical: spacing.sm },
  laterLabel: { color: colors.lime, fontSize: 12, fontWeight: '900' },
  modalActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  reviewButton: { flex: 1, minHeight: 52, borderRadius: radii.medium, alignItems: 'center', justifyContent: 'center' },
  denyButton: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.danger },
  acceptButton: { backgroundColor: colors.lime },
  denyLabel: { color: colors.danger, fontSize: 15, fontWeight: '900' },
  acceptLabel: { color: colors.background, fontSize: 15, fontWeight: '900' },
});
