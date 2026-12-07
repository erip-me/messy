// Where the login (token, user, workspace) lives. A "Sign in as" tab, opened
// from the Pushleft console, keeps it in sessionStorage: it ends with the tab
// and never replaces the person's own login in their other tabs. Decided once
// at load (the sign-in-as page reloads the app after it starts the session);
// the storage itself is looked up on each call.
export const SIGN_IN_AS_KEY = 'messy_sign_in_as';

export const signInAsTab: boolean = (() => {
  try {
    return !!sessionStorage.getItem(SIGN_IN_AS_KEY);
  } catch {
    return false;
  }
})();

const store = (): Storage => (signInAsTab ? sessionStorage : localStorage);

export const authStorage = {
  getItem: (key: string) => store().getItem(key),
  setItem: (key: string, value: string) => store().setItem(key, value),
  removeItem: (key: string) => store().removeItem(key),
};

/** Who signed in as the current user ("Sign in as"), or null. */
export function signedInBy(): string | null {
  return signInAsTab ? sessionStorage.getItem(SIGN_IN_AS_KEY) : null;
}
