import { Amplify } from 'aws-amplify';
import {
  signUp as amplifySignUp,
  confirmSignUp,
  resendSignUpCode,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  resetPassword,
  confirmResetPassword,
  getCurrentUser,
  fetchAuthSession,
  fetchUserAttributes,
  signInWithRedirect,
} from 'aws-amplify/auth';
import 'aws-amplify/auth/enable-oauth-listener';
import { getConfig, isDemo } from './config';

export interface AuthUser {
  id: string;
  email: string;
}

const DEMO_KEY = 'ah.demo.user';

export function initAuth() {
  const c = getConfig();
  if (c.mode !== 'aws') return;
  const origin = `${window.location.origin}/`;
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId: c.userPoolId!,
        userPoolClientId: c.userPoolClientId!,
        loginWith: c.oauthDomain
          ? {
              email: true,
              oauth: {
                domain: c.oauthDomain,
                scopes: ['openid', 'email', 'profile'],
                redirectSignIn: [origin],
                redirectSignOut: [origin],
                responseType: 'code',
              },
            }
          : { email: true },
      },
    },
  });
}

/** Cognito errors are terse; turn the common ones into something kind and actionable. */
export function friendlyAuthError(err: unknown): string {
  const e = err as { name?: string; message?: string };
  switch (e?.name) {
    case 'UsernameExistsException':
      return 'There is already an account with that email. Try signing in instead.';
    case 'NotAuthorizedException':
      return 'That email and password don’t match. Want to reset your password?';
    case 'UserNotFoundException':
      return 'We couldn’t find that account.';
    case 'CodeMismatchException':
      return 'That code doesn’t look right. Check the latest email and try again.';
    case 'ExpiredCodeException':
      return 'That code has expired. We can send you a new one.';
    case 'InvalidPasswordException':
      return 'Passwords need at least 8 characters, including a lowercase letter and a number.';
    case 'LimitExceededException':
    case 'TooManyRequestsException':
      return 'Too many attempts. Take a breath and try again in a few minutes.';
    case 'UserAlreadyAuthenticatedException':
      return 'You’re already signed in.';
    default:
      return e?.message || 'Something went wrong. Please try again.';
  }
}

export async function currentUser(): Promise<AuthUser | null> {
  if (isDemo()) {
    const raw = localStorage.getItem(DEMO_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  }
  try {
    const u = await getCurrentUser();
    let email = u.signInDetails?.loginId ?? '';
    if (!email) {
      try {
        email = (await fetchUserAttributes()).email ?? '';
      } catch {
        /* optional */
      }
    }
    return { id: u.userId, email };
  } catch {
    return null;
  }
}

export async function signUp(email: string, password: string): Promise<{ needsConfirm: boolean }> {
  if (isDemo()) {
    localStorage.setItem(DEMO_KEY, JSON.stringify({ id: 'demo-user', email }));
    return { needsConfirm: false };
  }
  const res = await amplifySignUp({ username: email, password, options: { userAttributes: { email } } });
  return { needsConfirm: res.nextStep.signUpStep === 'CONFIRM_SIGN_UP' };
}

export async function confirm(email: string, code: string) {
  if (isDemo()) return;
  await confirmSignUp({ username: email, confirmationCode: code.trim() });
}

export async function resendCode(email: string) {
  if (isDemo()) return;
  await resendSignUpCode({ username: email });
}

export async function signIn(email: string, password: string): Promise<{ needsConfirm: boolean }> {
  if (isDemo()) {
    localStorage.setItem(DEMO_KEY, JSON.stringify({ id: 'demo-user', email }));
    return { needsConfirm: false };
  }
  const res = await amplifySignIn({ username: email, password });
  if (res.nextStep.signInStep === 'CONFIRM_SIGN_UP') return { needsConfirm: true };
  if (!res.isSignedIn) throw new Error('Additional sign-in steps are required for this account.');
  return { needsConfirm: false };
}

export async function signInWithGoogle() {
  await signInWithRedirect({ provider: 'Google' });
}

export async function forgotPassword(email: string) {
  if (isDemo()) return;
  await resetPassword({ username: email });
}

export async function resetWithCode(email: string, code: string, newPassword: string) {
  if (isDemo()) return;
  await confirmResetPassword({ username: email, confirmationCode: code.trim(), newPassword });
}

export async function signOut() {
  if (isDemo()) {
    localStorage.removeItem(DEMO_KEY);
    return;
  }
  await amplifySignOut();
}

export async function idToken(): Promise<string> {
  if (isDemo()) return 'demo';
  const session = await fetchAuthSession();
  const t = session.tokens?.idToken?.toString();
  if (!t) throw Object.assign(new Error('Your session has ended. Please sign in again.'), { status: 401 });
  return t;
}
