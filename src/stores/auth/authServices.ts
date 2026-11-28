import {
  signIn,
  signOut,
  getCurrentUser,
  fetchAuthSession,
} from "aws-amplify/auth";
import type { AuthUser } from "./authSlice";

export async function login(email: string, password: string) {
  const result = await signIn({ username: email, password });
  if (result.isSignedIn) {
    return await getSession();
  }
  throw new Error("Login incomplete: " + result.nextStep.signInStep);
}

export async function logout(): Promise<void> {
  await signOut();
}

export async function getSession(): Promise<AuthUser | null> {
  try {
    const cognitoUser = await getCurrentUser();
    const session = await fetchAuthSession();
    const payload = session.tokens?.idToken?.payload;
    const groups =
      (payload?.["cognito:groups"] as string[] | undefined) ?? [];

    return {
      userId: cognitoUser.userId,
      username: cognitoUser.username,
      email: (payload?.email as string) ?? cognitoUser.username,
      groups,
    };
  } catch {
    return null;
  }
}
