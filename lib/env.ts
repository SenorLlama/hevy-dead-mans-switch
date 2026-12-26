const trim = (v?: string) => (v ?? '').trim().replace(/\/$/, '');

/** Read when called, not at build time, so a missing key never breaks the build. */
export const env = {
  get appUrl() { return trim(process.env.APP_URL) || 'http://localhost:3000'; },
  get secret() {
    const s = trim(process.env.APP_SECRET);
    if (s.length < 32) throw new Error('APP_SECRET is missing or too short');
    return s;
  },
  get dbUrl() { return trim(process.env.SUPABASE_URL); },
  get dbKey() { return trim(process.env.SUPABASE_SECRET_KEY); },
  get hevyId() { return trim(process.env.HEVY_CLIENT_ID); },
  get hevySecret() { return trim(process.env.HEVY_CLIENT_SECRET); },
  get googleId() { return trim(process.env.GOOGLE_CLIENT_ID); },
  get googleSecret() { return trim(process.env.GOOGLE_CLIENT_SECRET); },
  // Overridden only by the tests, which run stand-ins for Hevy and Google.
  get hevyWeb() { return trim(process.env.HEVY_WEB) || 'https://hevy.com'; },
  get hevyApi() { return trim(process.env.HEVY_API) || 'https://api.hevyapp.com'; },
  get googleAuth() { return trim(process.env.GOOGLE_AUTH) || 'https://accounts.google.com'; },
  get googleToken() { return trim(process.env.GOOGLE_TOKEN) || 'https://oauth2.googleapis.com'; },
  get gmailApi() { return trim(process.env.GMAIL_API) || 'https://gmail.googleapis.com'; },
  get ready() {
    return !!(this.dbUrl && this.dbKey && this.hevyId && this.hevySecret && process.env.APP_SECRET);
  },
};
