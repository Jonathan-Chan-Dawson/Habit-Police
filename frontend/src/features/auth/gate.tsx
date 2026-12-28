import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { palette } from '@/constants/precinct';
import type { Account } from '@/services/auth';
import { createDemo } from '@/services/demo';
import { linkError } from '@/services/sign-in';
import { supabase } from '@/services/supabase';
import { SessionProvider } from '../session';
import { SignIn } from './sign-in';

type Access = {
  email?: string;
  signOut?: () => Promise<void>;
  // Set while an unsigned visitor plays the demo.
  leaveDemo?: () => void;
};
const AccessContext = createContext<Access>({});
export const useAccess = () => useContext(AccessContext);

type User = { id: string; email?: string };

// Only shared mode has accounts. Demo and local development open HQ directly.
export function AuthGate({ children }: { children: ReactNode }) {
  if (process.env.EXPO_PUBLIC_REPORT_MODE !== 'shared')
    return <SessionProvider>{children}</SessionProvider>;
  return <SharedGate>{children}</SharedGate>;
}

function SharedGate({ children }: { children: ReactNode }) {
  // undefined: still checking. null: signed out.
  const [user, setUser] = useState<User | null>();
  const [demo, setDemo] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [configured, setConfigured] = useState(true);

  useEffect(() => {
    // Read this before the client starts, because it clears the address bar.
    const problem = Platform.OS === 'web' ? linkError(window.location.hash) : undefined;
    const auth = supabase()?.auth;
    let current = true;
    if (!auth) {
      queueMicrotask(() => {
        if (!current) return;
        setConfigured(false);
        setUser(null);
      });
      return () => {
        current = false;
      };
    }
    // Fires once with the saved session, then on every sign-in, sign-out and token refresh.
    const { data } = auth.onAuthStateChange((_, session) => {
      const next = session?.user;
      // Keep the same object for the same person, so a refresh never restarts their session.
      setUser((old) =>
        next ? (old?.id === next.id ? old : { id: next.id, email: next.email }) : null,
      );
      if (next) setDemo(false);
      else if (problem) setNotice(problem);
    });
    // Native apps are suspended in the background, so timers there cannot refresh the token.
    const state =
      Platform.OS === 'web'
        ? undefined
        : AppState.addEventListener('change', (value) => {
            if (value === 'active') void auth.startAutoRefresh();
            else void auth.stopAutoRefresh();
          });
    return () => {
      current = false;
      data.subscription.unsubscribe();
      state?.remove();
    };
  }, []);

  const account = useMemo<Account | undefined>(
    () =>
      user
        ? {
            userId: user.id,
            getSession: async () => {
              const auth = supabase()?.auth;
              if (!auth) return { data: { session: null } };
              return auth.getSession();
            },
          }
        : undefined,
    [user],
  );
  const access = useMemo<Access>(
    () =>
      user
        ? {
            email: user.email,
            signOut: async () => {
              // Only this device. Other signed-in devices stay signed in.
              const result = await supabase()?.auth.signOut({ scope: 'local' });
              if (result?.error) throw result.error;
            },
          }
        : { leaveDemo: () => setDemo(false) },
    [user],
  );

  if (user === undefined) return <View style={{ flex: 1, backgroundColor: palette.hq.bg }} />;
  if (!account && !demo)
    return <SignIn notice={notice} configured={configured} onDemo={() => setDemo(true)} />;
  return (
    <AccessContext.Provider value={access}>
      {account ? (
        <SessionProvider account={account}>{children}</SessionProvider>
      ) : (
        <DemoSession>{children}</DemoSession>
      )}
    </AccessContext.Provider>
  );
}

// The visitor chose the demo, so it is never a silent fallback for a failed connection.
function DemoSession({ children }: { children: ReactNode }) {
  const [service] = useState(createDemo);
  return <SessionProvider service={service}>{children}</SessionProvider>;
}
