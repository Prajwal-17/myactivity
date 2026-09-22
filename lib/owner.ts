export function isOwner(
  user: { email: string; emailVerified: boolean } | null | undefined,
  ownerEmail: string,
) {
  return (
    !!user?.emailVerified &&
    user.email.toLowerCase() === ownerEmail.toLowerCase()
  );
}
