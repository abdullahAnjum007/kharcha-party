import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';
import { Card, Eyebrow, Field, PrimaryButton, Screen, Title } from '@/components/ui';
import { useAppState } from '@/state/AppContext';
import { colors, radii, spacing } from '@/theme';
import { createGroup, type ApiMember } from '@/services/api';

const friendPlaceholders = ['Ali', 'Sara', 'Hamza', 'Zoya', 'Daniyal', 'Areeba', 'Bilal'];
const MIN_FRIENDS = 1;
const MAX_FRIENDS = 7;

export default function MembersScreen() {
  const { groupName, connectBackend } = useAppState();
  const [creatorName, setCreatorName] = useState('');
  const [friends, setFriends] = useState(['', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<{ groupCode: string; creatorId: string; members: ApiMember[] } | null>(null);
  const allNamed = creatorName.trim().length > 0 && friends.every((name) => name.trim().length > 0);

  const setFriendCount = (count: number) => {
    const safeCount = Math.min(MAX_FRIENDS, Math.max(MIN_FRIENDS, count));
    setFriends((current) => Array.from({ length: safeCount }, (_, index) => current[index] ?? ''));
  };

  const saveGroup = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await createGroup({
        name: groupName.trim(),
        creatorName: creatorName.trim(),
        memberNames: friends.map((name) => name.trim()),
      });
      const { token, group, member, members } = response.data;
      connectBackend({ token, group, member, inviteCode: member.inviteCode ?? '' });
      setCreated({ groupCode: group.code, creatorId: member.id, members });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Group create nahi ho saka.');
    } finally {
      setLoading(false);
    }
  };

  if (created) {
    return (
      <Screen>
        <View style={styles.heading}>
          <Eyebrow>Gang ban gayi 🎉</Eyebrow>
          <Title>Yeh codes sabko bhejo</Title>
          <Text style={styles.subtitle}>Har dost ko uska apna 4-digit login code do, aur group code sabke paas hona chahiye. Ye codes sirf abhi dikh rahe hain — screenshot le lo.</Text>
        </View>

        <Card tone="lime" style={styles.groupCodeCard}>
          <Text style={styles.groupCodeLabel}>GROUP CODE</Text>
          <Text style={styles.groupCodeValue}>{created.groupCode}</Text>
        </Card>

        <View style={styles.inputs}>
          {created.members.map((member) => (
            <Card key={member.id} style={styles.revealRow}>
              <Text style={styles.revealName}>{member.name}{member.id === created.creatorId ? ' (aap)' : ''}</Text>
              <View style={styles.codePill}><Text style={styles.codeText}>{member.inviteCode ?? '••••'}</Text></View>
            </Card>
          ))}
        </View>

        <PrimaryButton label="Codes bhej diye, voting pe chalo  🗳️" onPress={() => router.replace('/vote')} />
      </Screen>
    );
  }

  return (
    <Screen>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>← Wapas</Text></Pressable>
      <View style={styles.heading}>
        <Eyebrow>Apni gang bulao</Eyebrow>
        <Title>Kaun kaun aa raha hai?</Title>
        <Text style={styles.subtitle}>Pehle apna naam, phir dosto ke. Group create hote hi har naam ke saath asal login code milega.</Text>
      </View>

      <Field label="Aapka naam" value={creatorName} onChangeText={setCreatorName} placeholder="e.g. Abdullah" autoCapitalize="words" />

      <Card tone="raised" style={styles.counterCard}>
        <View>
          <Text style={styles.counterLabel}>Kitne dost?</Text>
          <Text style={styles.counterHint}>Aap ke ilawa {MIN_FRIENDS} se {MAX_FRIENDS}</Text>
        </View>
        <View style={styles.counter}>
          <Pressable onPress={() => setFriendCount(friends.length - 1)} style={styles.counterButton}><Text style={styles.counterButtonText}>−</Text></Pressable>
          <Text style={styles.count}>{friends.length}</Text>
          <Pressable onPress={() => setFriendCount(friends.length + 1)} style={styles.counterButton}><Text style={styles.counterButtonText}>+</Text></Pressable>
        </View>
      </Card>

      <Text style={styles.inputHeading}>Dosto ke naam ✍️</Text>
      <View style={styles.inputs}>
        {friends.map((friend, index) => (
          <Field
            key={index}
            label={`Dost ${index + 1}`}
            value={friend}
            onChangeText={(value) => setFriends((current) => current.map((name, i) => (i === index ? value : name)))}
            placeholder={friendPlaceholders[index] ?? `Dost ${index + 1}`}
            autoCapitalize="words"
          />
        ))}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <PrimaryButton label={loading ? 'Group ban raha hai…' : 'Group banao  →'} disabled={!allNamed || loading} onPress={() => void saveGroup()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  codePill: { minHeight: 48, minWidth: 90, borderRadius: radii.medium, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  codeText: { color: colors.background, fontSize: 18, fontWeight: '900', letterSpacing: 2 },
});
