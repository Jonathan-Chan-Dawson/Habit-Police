import { useState } from 'react';
import { Icon } from '@/components/art/symbols';
import { Label, ListLink } from '@/components/ui';
import { colors } from '@/constants/precinct';
import { authMessage } from '@/services/sign-in';
import { useAccess } from './gate';

export function AccountMenu() {
  const { email, signOut, leaveDemo } = useAccess();
  const [failure, setFailure] = useState<string>();
  if (leaveDemo)
    return (
      <ListLink
        icon={<Icon name="hq" color={colors.gold} />}
        title="Sign in or create account"
        onPress={leaveDemo}
      />
    );
  if (!signOut) return null;
  return (
    <>
      <ListLink
        icon={<Icon name="close" color={colors.muted} />}
        title="Sign out"
        onPress={() => signOut().catch((error) => setFailure(authMessage(error)))}
      />
      {(failure || email) && (
        <Label
          size={13}
          accessibilityRole={failure ? 'alert' : undefined}
          color={failure ? '#ffaaa6' : colors.muted}
        >
          {failure ?? `Signed in as ${email}`}
        </Label>
      )}
    </>
  );
}
