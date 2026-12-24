// The Firebase web settings the browser needs to sign people in.
// Kept in environment variables, so no key sits in the repository.
export function firebaseFromEnv(env = process.env) {
  const { FIREBASE_PROJECT_ID: projectId, FIREBASE_API_KEY: apiKey } = env;
  if (!projectId || !apiKey) return null;
  return {
    projectId,
    apiKey,
    authDomain: env.FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
  };
}
