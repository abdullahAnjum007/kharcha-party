import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState } from 'react';
import { Card, Eyebrow, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { useAppState, namePlaceholders } from '@/state/AppContext';
import { colors, radii, spacing } from '@/theme';
import { createGroup, type ApiMember } from '@/services/api';

export default function MembersScreen() {
  const { groupName, members, session, setMemberCount, updateMember, connectBackend } = useAppState();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<{ groupCode: string; members: ApiMember[] } | null>(null);
  const [revealSelf, setRevealSelf] = useState(false);
  const allNamed = members.every((name) => name.trim().length > 0);

  const saveGroup = async () => {
    setLoading(true);
    setError('');
    try {
      const creatorIndex = members.length > 1 ? 1 : 0;
      const creatorName = members[creatorIndex]!.trim();
      const memberNames = members.filter((_, index) => index !== creatorIndex).map((name) => name.trim());
      const response = await createGroup({ name: groupName.trim(), creatorName, memberNames });
      connectBackend(response.data);
      setCreated({ groupCode: response.data.group.code, members: response.data.members });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Group create nahi ho saka.');
    } finally {
      setLoading(false);
    }
  };

  if (created) {
    return (
      <View style={styles.root}>
        <Screen>
          <View style={styles.heading}>
            <Eyebrow>Gang ban gayi 🎉</Eyebrow>
            <Title>Yeh codes sabko bhejo</Title>
            <Text style={styles.subtitle}>Har dost ko uska apna 4-digit login code do, aur group code sabke paas hona chahiye.</Text>
          </View>

          <Card tone="lime" style={styles.groupCodeCard}>
            <Text style={styles.groupCodeLabel}>GROUP CODE</Text>
            <Text style={styles.groupCodeValue}>{created.groupCode}</Text>
          </Card>

          <View style={styles.inputs}>
            {created.members.map((member) => {
              const isSelf = member.id === session?.memberId;
              return (
                <Card key={member.id} style={styles.revealRow}>
                  <Text style={styles.revealName}>{isSelf ? `${member.name} (aap)` : member.name}</Text>
                  {isSelf && !revealSelf ? (
                    <Pressable onPress={() => setRevealSelf(true)} style={styles.revealButton}>
                      <Text style={styles.revealButtonText}>👁️ Dikhao</Text>
                    </Pressable>
                  ) : (
                    <View style={styles.codePill}><Text style={styles.codeText}>{member.inviteCode ?? '••••'}</Text></View>
                  )}
                </Card>
              );
            })}
          </View>
        </Screen>
        <SafeAreaView edges={['bottom']} style={styles.footerSafe}>
          <View style={styles.footer}>
            <PrimaryButton label="Trip shuru karo  →" onPress={() => router.push('/vote')} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Screen>
        <Pressable onPress={() => router.back()}><Text style={styles.back}>← Wapas</Text></Pressable>
        <View style={styles.heading}>
          <Eyebrow>Apni gang bulao</Eyebrow>
          <Title>Kitne log hain?</Title>
          <Text style={styles.subtitle}>Leader har dost ka naam add karega. Group create hote hi har naam ke saath asal login code milega.</Text>
        </View>

        <Card tone="raised" style={styles.counterCard}>
          <View>
            <Text style={styles.counterLabel}>Total travellers</Text>
            <Text style={styles.counterHint}>2 se 8 log</Text>
          </View>
          <View style={styles.counter}>
            <Pressable onPress={() => setMemberCount(members.length - 1)} style={styles.counterButton}><Text style={styles.counterButtonText}>−</Text></Pressable>
            <Text style={styles.count}>{members.length}</Text>
            <Pressable onPress={() => setMemberCount(members.length + 1)} style={styles.counterButton}><Text style={styles.counterButtonText}>+</Text></Pressable>
          </View>
        </Card>

        <Text style={styles.inputHeading}>Naam likho ✍️</Text>
        <View style={styles.inputs}>
          {members.map((member, index) => (
            <Field
              key={index}
              label={`Member ${index + 1}${index === 1 ? ' (aap)' : ''}`}
              value={member}
              onChangeText={(value) => updateMember(index, value)}
              placeholder={namePlaceholders[index] ?? `Dost ${index + 1}`}
              autoCapitalize="words"
            />
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </Screen>
      <SafeAreaView edges={['bottom']} style={styles.footerSafe}>
        <View style={styles.footer}>
          <PrimaryButton label={loading ? 'Group ban raha hai…' : 'Voting shuru karo  🗳️'} disabled={!allNamed || loading} onPress={() => void saveGroup()} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  back: { color: colors.muted, fontSize: 14, fontWeight: '800', paddingVertical: spacing.sm },
  heading: { marginTop: spacing.xl, gap: spacing.md },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  counterCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm },
  counterLabel: { color: colors.white, fontSize: 17, fontWeight: '900' },
  counterHint: { color: colors.muted, fontSize: 12, marginTop: 4 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  counterButton: { width: 40, height: 40, borderRadius: radii.small, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  counterButtonText: { color: colors.lime, fontSize: 24, fontWeight: '800', marginTop: -2 },
  count: { color: colors.white, fontSize: 24, fontWeight: '900', minWidth: 24, textAlign: 'center' },
  inputHeading: { color: colors.white, fontSize: 19, fontWeight: '900', marginTop: spacing.sm },
  inputs: { gap: spacing.md },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19 },
  groupCodeCard: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm },
  groupCodeLabel: { color: colors.background, fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  groupCodeValue: { color: colors.background, fontSize: 44, fontWeight: '900', letterSpacing: 4 },
  revealRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  revealName: { color: colors.white, fontSize: 16, fontWeight: '800' },
  revealButton: { minHeight: 40, paddingHorizontal: spacing.md, borderRadius: radii.medium, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  revealButtonText: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  codePill: { minHeight: 48, minWidth: 90, borderRadius: radii.medium, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  codeText: { color: colors.background, fontSize: 18, fontWeight: '900', letterSpacing: 2 },
  footerSafe: { backgroundColor: colors.background },
  footer: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm },
});
