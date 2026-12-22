// Narrow interface for the team's Supabase auth client. No direct database access.
export type Account = {
  userId: string;
  getSession: () => Promise<{
    data: { session: { user: { id: string }; access_token: string } | null };
  }>;
};

export function userToken(account: Account) {
  return async () => {
    const {
      data: { session },
    } = await account.getSession();
    if (!session || session.user.id !== account.userId || !session.access_token.trim())
      throw new Error('Missing access token');
    return session.access_token;
  };
}
