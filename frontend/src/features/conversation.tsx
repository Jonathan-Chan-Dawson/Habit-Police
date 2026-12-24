import { useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';
import { Icon } from '@/components/art/symbols';
import { Officer } from '@/components/art/officer';
import { Button, Label, center, row } from '@/components/ui';
import { colors, palette, typeface } from '@/constants/precinct';
import { trace } from '@/services/trace';
import { useSession } from './session';

export function Speech({
  text,
  flagged,
  happy = false,
}: {
  text: string;
  flagged: boolean;
  happy?: boolean;
}) {
  const { motion, modeLabel } = useSession();
  return (
    <View style={[row, { gap: 12, alignItems: 'flex-start' }]}>
      {!flagged && <Officer motion={motion} happy={happy} size={76} />}
      <View
        style={{
          flex: 1,
          gap: 5,
          backgroundColor: '#293c59',
          borderRadius: 18,
          borderTopLeftRadius: 4,
          padding: 14,
        }}
      >
        <Label weight="bold" color={colors.blue} size={12}>
          {modeLabel}
        </Label>
        <Label style={{ lineHeight: 24 }} size={17} weight="bold">
          {text}
        </Label>
      </View>
    </View>
  );
}

/** Bean can take a real report for a question. The user has the last word. */
export function Misread() {
  const { countReport, pending, failure } = useSession();
  return (
    <View style={{ gap: 8, backgroundColor: '#0003', borderRadius: 16, padding: 14 }}>
      <Label size={14} color={colors.muted}>
        Read as a question, so no case changed.
      </Label>
      {!!failure && (
        <Label accessibilityRole="alert" size={14} color={colors.gold}>
          {failure}
        </Label>
      )}
      {countReport && (
        <Button
          disabled={pending}
          onPress={() => void countReport()}
          style={[
            center,
            { borderRadius: 14, borderWidth: 1.5, borderColor: colors.blue, minHeight: 46 },
          ]}
        >
          {pending ? (
            <ActivityIndicator accessibilityLabel="Counting your report" color={colors.blue} />
          ) : (
            <Label weight="heavy" color={colors.blue}>
              Count this as my report
            </Label>
          )}
        </Button>
      )}
    </View>
  );
}

/** Bean's one optional question. Skipping it changes nothing. */
export function FollowUp() {
  const { followUp, skipFollowUp, answerFollowUp, pending, failure } = useSession();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  if (!followUp) return null;
  const disabled = pending || !text.trim();
  return (
    <View style={{ gap: 10, backgroundColor: '#0003', borderRadius: 16, padding: 14 }}>
      <Label size={12} weight="heavy" color={colors.gold}>
        ONE QUESTION, IF YOU LIKE
      </Label>
      <Label weight="heavy">{followUp.question}</Label>
      <TextInput
        value={text}
        onChangeText={setText}
        editable={!pending}
        multiline
        maxLength={1000}
        accessibilityLabel={'Answer: ' + followUp.question}
        placeholder="Your answer…"
        placeholderTextColor={colors.muted}
        style={{
          minHeight: 48,
          padding: 12,
          borderRadius: 14,
          backgroundColor: '#293b56',
          color: colors.paper,
          fontFamily: typeface.body,
          fontSize: 16,
        }}
      />
      {!!failure && (
        <Label accessibilityRole="alert" size={14} color={colors.gold}>
          {failure}
        </Label>
      )}
      <View style={row}>
        <Button
          disabled={disabled}
          onPress={() => {
            setSending(true);
            void answerFollowUp(text.trim()).finally(() => setSending(false));
          }}
          style={[
            center,
            {
              flex: 1,
              borderRadius: 14,
              backgroundColor: colors.blue,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
        >
          {sending ? (
            <ActivityIndicator accessibilityLabel="Asking Bean" color={colors.ink} />
          ) : (
            <Label weight="heavy" color={colors.ink}>
              Answer
            </Label>
          )}
        </Button>
        <Button disabled={pending} onPress={skipFollowUp} style={[center, { flex: 1 }]}>
          <Label weight="bold">Skip</Label>
        </Button>
      </View>
      <Label size={13} color={colors.muted}>
        Just a chat. Your answer is not saved or counted.
      </Label>
    </View>
  );
}

/** "How Bean got here": from the user's words to the next step for each habit. */
export function ThinkingTree() {
  const { reply, data } = useSession();
  const [open, setOpen] = useState(false);
  if (!reply?.habits.length) return null;
  return (
    <View style={{ gap: 10 }}>
      <Button
        onPress={() => setOpen((v) => !v)}
        accessibilityState={{ expanded: open }}
        style={[row, { gap: 8 }]}
      >
        <Icon name="search" color={colors.blue} size={18} />
        <Label style={{ flex: 1 }} weight="bold" color={colors.blue}>
          How Bean got here
        </Label>
        <Icon name={open ? 'up' : 'down'} color={colors.blue} size={16} />
      </Button>
      {open &&
        trace(reply, data?.members ?? []).map(({ id, kind, steps }) => {
          const accent = palette[kind === 'bad' ? 'jail' : 'academy'].accent;
          return (
            <View key={id} style={{ backgroundColor: '#0003', borderRadius: 16, padding: 14 }}>
              {steps.map(({ label, text }, i) => (
                <View key={label} style={[row, { gap: 12, alignItems: 'stretch' }]}>
                  <View style={{ alignItems: 'center', width: 10 }}>
                    <View
                      style={{
                        width: 10,
                        height: 10,
                        marginTop: 4,
                        borderRadius: 5,
                        backgroundColor: accent,
                      }}
                    />
                    {i < steps.length - 1 && (
                      <View style={{ flex: 1, width: 2, backgroundColor: accent, opacity: 0.4 }} />
                    )}
                  </View>
                  <View style={{ flex: 1, paddingBottom: i < steps.length - 1 ? 12 : 0 }}>
                    <Label size={12} weight="heavy" color={accent}>
                      {label}
                    </Label>
                    <Label size={15}>{text}</Label>
                  </View>
                </View>
              ))}
            </View>
          );
        })}
    </View>
  );
}

export function AnswerCard() {
  const {
    answer,
    accepted,
    acceptMission,
    setPanel,
    busy,
    caseFailure,
    active,
    asked,
    reportInstead,
    pending,
  } = useSession();
  if (!answer) return null;
  const { mission } = answer;
  const current = active.find((m) => m.memberId === mission?.memberId);
  return (
    <View style={{ gap: 15 }}>
      <Speech text={answer.reply} flagged={answer.flagged} />
      {mission && (
        <View style={{ gap: 8, backgroundColor: '#0003', borderRadius: 16, padding: 14 }}>
          <Label size={12} weight="heavy" color={colors.gold}>
            {'MISSION IDEA · ' + mission.memberName.toUpperCase()}
          </Label>
          <Label weight="heavy">{mission.title}</Label>
          <Label size={14} color={colors.muted}>
            About {mission.minutes} min
          </Label>
          {current && !accepted && (
            <Label size={14} color={colors.muted}>
              {current.startedAt
                ? 'Finish the mission you started before taking this one.'
                : 'This replaces “' + current.title.replace(/\.$/, '') + '”, which goes back in the queue.'}
            </Label>
          )}
          {caseFailure?.id === mission.memberId && (
            <Label accessibilityRole="alert" size={14} color={colors.gold}>
              {caseFailure.text}
            </Label>
          )}
          <Button
            disabled={!!busy}
            onPress={() => (accepted ? setPanel('Missions') : void acceptMission(mission))}
            style={[
              center,
              { borderRadius: 14, backgroundColor: colors.gold, opacity: busy ? 0.5 : 1 },
            ]}
          >
            <Label weight="heavy" color={colors.ink}>
              {accepted ? 'Accepted · View missions' : 'Accept mission'}
            </Label>
          </Button>
        </View>
      )}
      <FollowUp />
      <Label size={13} color={colors.muted}>
        Nothing was logged.
      </Label>
      {!!asked && !answer.flagged && (
        <Button disabled={pending} style={center} onPress={() => reportInstead(asked)}>
          <Label weight="bold" color={colors.blue}>
            Did it happen today? Report it too
          </Label>
        </Button>
      )}
    </View>
  );
}
