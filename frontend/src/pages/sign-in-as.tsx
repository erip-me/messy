import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import request from '@/utils/request';
import { SIGN_IN_AS_KEY } from '@/lib/auth-storage';

// "Sign in as", opened from the Pushleft console: redeems the one-time link and
// starts the session in this tab only (sessionStorage, see auth-storage.ts).
export default function SignInAsPage() {
  const { token } = useParams<{ token: string }>();
  const [error, setError] = useState(false);
  // The link is single use, so StrictMode's double effect run would turn a
  // successful sign-in into "expired". Redeem once per token.
  const sentFor = useRef<string | null>(null);

  useEffect(() => {
    if (!token || sentFor.current === token) return;
    sentFor.current = token;
    request
      .post('/sign_in_as', { token })
      .then((res) => {
        // Drop what an earlier session in this tab left (persist:root included).
        sessionStorage.clear();
        sessionStorage.setItem('messy_token', res.data.token);
        sessionStorage.setItem('messy_user', JSON.stringify(res.data.user));
        if (res.data.account) sessionStorage.setItem('messy_account', JSON.stringify(res.data.account));
        sessionStorage.setItem(SIGN_IN_AS_KEY, res.data.signed_in_by);
        // Reload, so the app picks sessionStorage for this tab's login.
        window.location.replace('/');
      })
      .catch(() => setError(true));
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center max-w-sm mx-auto px-6">
        {error ? (
          <>
            <h1 className="text-xl font-semibold text-foreground mb-2 font-serif">Link expired</h1>
            <p className="text-muted-foreground text-sm">
              This link works once, within a minute. Start Sign in as again from the console.
            </p>
          </>
        ) : (
          <>
            <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground text-sm">Signing in...</p>
          </>
        )}
      </div>
    </div>
  );
}
