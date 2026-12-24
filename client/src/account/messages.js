const TEXT = {
  'auth/invalid-credential': 'That email and password do not match.',
  'auth/wrong-password': 'That password is not right.',
  'auth/user-not-found': 'That email and password do not match.',
  'auth/user-disabled': 'This account has been closed.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/email-already-in-use': 'This email already has an account. Sign in instead.',
  'auth/weak-password': 'Use at least 8 characters for the password.',
  'auth/password-does-not-meet-requirements': 'Please choose a stronger password.',
  'auth/too-many-requests': 'Too many tries. Please wait a few minutes.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/user-mismatch': 'That is a different Google account. Choose the one you are deleting.',
};
const CANCELLED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

// Empty when the person simply closed the Google window.
export function messageFor(err) {
  if (CANCELLED.includes(err.code)) return '';
  if (!TEXT[err.code]) console.error(err);
  return TEXT[err.code] || 'That did not work. Please try again.';
}
