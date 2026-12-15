import request from '@/utils/request';

// Passkeys (WebAuthn). The backend hands out options as JSON; the browser's own
// parse*FromJSON / toJSON do the base64url work, so no library is needed.
export const passkeysSupported = () =>
  typeof window !== 'undefined' &&
  !!window.PublicKeyCredential &&
  typeof PublicKeyCredential.parseRequestOptionsFromJSON === 'function';

export const passkeyCreationSupported = () =>
  passkeysSupported() && typeof PublicKeyCredential.parseCreationOptionsFromJSON === 'function';

export async function signInWithPasskey() {
  const { data: options } = await request.post('/passkeys/sign_in_options');
  const credential = (await navigator.credentials.get({
    publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(options),
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error('No passkey chosen');
  const { data } = await request.post('/passkeys/sign_in', {
    challenge: options.challenge,
    credential: credential.toJSON(),
  });
  return data as { token: string; user: any; account: any };
}

export async function registerPasskey(name: string) {
  const { data: options } = await request.post('/passkeys/options');
  const credential = (await navigator.credentials.create({
    publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(options),
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error('No passkey created');
  const { data } = await request.post('/passkeys', {
    challenge: options.challenge,
    name,
    credential: credential.toJSON(),
  });
  return data as Passkey;
}

export interface Passkey {
  id: number;
  name: string;
  created_at: string;
  last_used_at: string | null;
}
