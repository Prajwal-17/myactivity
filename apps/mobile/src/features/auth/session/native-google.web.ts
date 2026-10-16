export const nativeGoogleBusy = () => false;
export async function signInNativeGoogle() {
  throw new Error('Use browser Google sign-in on the web.');
}
export async function signOutNativeGoogle() {}
