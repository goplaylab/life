// My login on Firebase. Without a password I only exist in this browser
const mail = (u) => `${u.replaceAll('.', '-')}@life-283db.web.app`; // Firebase wants an address. Nobody ever writes to it
const WRONG = 'Wrong username or password.';
const SAY = {
  'auth/wrong-password': WRONG,
  'auth/user-not-found': WRONG,
  'auth/invalid-credential': WRONG,
  'auth/invalid-login-credentials': WRONG,
  'auth/weak-password': 'Too easy to guess. Make it longer.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes.',
  'auth/email-already-in-use': 'There is a password for this username already.',
  'auth/operation-not-allowed': "Passwords don't work right now.",
};
const said = (e) => {
  throw { message: SAY[e?.code] || 'No connection. Try again.' };
};
export const account = (F, auth, known) => {
  const card = (u, pw) => F.EmailAuthProvider.credential(mail(u), pw),
    hasPass = () => auth.currentUser?.providerData.some((p) => p.providerId === 'password') || false;
  return {
    hasPass,
    async setPass(u, pw, old) {
      if (!hasPass()) return F.linkWithCredential(auth.currentUser, card(u, pw)).catch(said);
      await F.reauthenticateWithCredential(auth.currentUser, card(u, old)).catch(said);
      await F.updatePassword(auth.currentUser, pw).catch(said);
    },
    async login(u, pw) {
      const was = auth.currentUser;
      await F.signInWithEmailAndPassword(auth, mail(u), pw).catch(said);
      if (was?.isAnonymous && !known()) await F.deleteUser(was).catch(() => {}); // it was only there to look around
    },
  };
};
