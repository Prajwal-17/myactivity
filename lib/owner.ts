export type AuthenticatedUser = {
  email: string;
  emailVerified: boolean;
};

export function ownerEmails(value: string | undefined): ReadonlySet<string> {
  return new Set(
    (value ?? '')
      .split(/[,\n]/)
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAllowedUser(
  user: AuthenticatedUser | null | undefined,
  configuredEmails: string | undefined,
) {
  if (!user?.emailVerified) return false;
  return ownerEmails(configuredEmails).has(user.email.trim().toLowerCase());
}
