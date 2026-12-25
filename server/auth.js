import { createRemoteJWKSet, jwtVerify } from 'jose';

const GOOGLE_KEYS = new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
);

// Checks a Firebase sign-in token against Google's public keys. No secret key is needed.
export function tokenVerifier(projectId, keys = createRemoteJWKSet(GOOGLE_KEYS)) {
  return async (token) => {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ['RS256'],
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      requiredClaims: ['sub', 'exp', 'iat', 'auth_time'],
    });
    if (!payload.sub) throw new Error('Token has no user');
    return payload;
  };
}

const TOKEN_ERRORS = /^ERR_(JWT|JWS|JOSE|JWKS_NO_MATCHING_KEY)/;

export function requireUser(verify) {
  return async (req, res, next) => {
    const token = /^Bearer (.+)$/.exec(req.get('authorization') || '')?.[1];
    if (!token) return res.status(401).json({ error: 'Please sign in' });
    try {
      req.user = await verify(token);
    } catch (err) {
      // Only a bad token means "sign in again"; if Google's keys can't be fetched, it is our fault.
      if (TOKEN_ERRORS.test(err.code || '') && err.code !== 'ERR_JWKS_TIMEOUT') {
        return res.status(401).json({ error: 'Please sign in again' });
      }
      return next(Object.assign(err, { status: 503 }));
    }
    next();
  };
}

// Pages anyone can open, but which show more to someone signed in.
export function maybeUser(verify) {
  const strict = requireUser(verify);
  return (req, res, next) => (req.get('authorization') ? strict(req, res, next) : next());
}
