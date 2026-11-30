// Where the login (token, user, workspace) lives. A "Sign in as" tab, opened
// from the Pushleft console, keeps it in sessionStorage: it ends with the tab
// and never replaces the person's own login in their other tabs. Chosen once
// at load: the sign-in-as page reloads the app after it starts the session.
export const SIGN_IN_AS_KEY = 'messy_sign_in_as';

function pick(): Storage {
  try {
    return sessionStorage.getItem(SIGN_IN_AS_KEY) ? sessionStorage : localStorage;
  } catch {
    return localStorage;
  }
}

export const authStorage: Storage = pick();

/** Who signed in as the current user ("Sign in as"), or null. */
export function signedInBy(): string | null {
  return authStorage === sessionStorage ? sessionStorage.getItem(SIGN_IN_AS_KEY) : null;
}
