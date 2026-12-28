// Vite substitutes this transport only in the catalog. The site still owns the
// session lifecycle, form validation and sign-in dialogs.
export const SUPABASE_RESTRICTED_EVENT = 'catalog:restricted';
export const hasSupabaseBrowserConfig = () => true;

export const student = {
  id: 'student',
  email: 'student@example.com',
  user_metadata: { full_name: 'Sample Student', avatar_url: '' },
};

type Session = { user: typeof student } | null;
type Subscriber = (event: 'SIGNED_IN' | 'SIGNED_OUT', session: Session) => void;
type Pending = 'google' | 'github' | 'magic' | 'otp' | 'review';

const subscribers = new Set<Subscriber>();
let session: Session = null;
let pending: Pending | undefined;

function signIn() {
  session = { user: student };
  subscribers.forEach((notify) => notify('SIGNED_IN', session));
  return { error: null };
}

export function getClient() {
  return {
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      onAuthStateChange(notify: Subscriber) {
        subscribers.add(notify);
        return {
          data: {
            subscription: { unsubscribe: () => subscribers.delete(notify) },
          },
        };
      },
      async signInWithOAuth({ provider }: { provider: 'google' | 'github' }) {
        if (pending === provider) return new Promise<never>(() => {});
        return signIn();
      },
      async signInWithOtp() {
        if (pending === 'magic') return new Promise<never>(() => {});
        return { error: null };
      },
      async verifyOtp() {
        if (pending === 'otp') return new Promise<never>(() => {});
        return signIn();
      },
      async signOut() {
        session = null;
        subscribers.forEach((notify) => notify('SIGNED_OUT', null));
      },
    },
  };
}

export function startSession(user?: typeof student, loading?: Pending) {
  session = user ? { user } : null;
  pending = loading;
  const fetch = window.fetch;
  window.fetch = async (input, init) => {
    const url = new URL(
      input instanceof Request ? input.url : input,
      location.href,
    );
    if (url.origin !== location.origin)
      throw new Error('External request in component preview');
    if (url.pathname === '/api/user/reviews')
      return Response.json({ reviewKeys: [] });
    if (url.pathname === '/auth/logout')
      return new Response(null, { status: 204 });
    if (/^\/api\/reviews(?:\/|$)/.test(url.pathname)) {
      if (pending === 'review') return new Promise<Response>(() => {});
      return new Response(null, { status: 204 });
    }
    return fetch(input, init);
  };
  return () => {
    window.fetch = fetch;
    session = null;
    pending = undefined;
  };
}
