# Android release artifacts

Place Expo EAS APK/AAB outputs in this folder for delivery.

## Current release artifacts

- Preview APK: [transitpulse-preview-0.1.0.apk](./transitpulse-preview-0.1.0.apk)
- Preview build: https://expo.dev/accounts/chandrup/projects/transitpulse/builds/90ab0ae3-8096-45c9-ac6d-7ed29b200cbf
- Preview download: https://expo.dev/artifacts/eas/QMjD0dwzS6okKseqj44n1DD1QuPgIJ_mBJRJxGaNkTk.apk
- Production build: https://expo.dev/accounts/chandrup/projects/transitpulse/builds/a4201482-76e9-4d9d-aab6-2f2a8b290720
- Production AAB: [transitpulse-production-0.1.0.aab](./transitpulse-production-0.1.0.aab)
- Production download: https://expo.dev/artifacts/eas/_3fpbV8B1REOSlY0L7duD3lIe3QEu1II-fGAlKoJnYc.aab

Preview APK:
```powershell
cd Source-Code/mobile
npx eas build --platform android --profile preview
```

Production app bundle:
```powershell
npx eas build --platform android --profile production
```

Configure real production values before building:
- `EXPO_PUBLIC_API_URL`
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- Backend `CORS_ORIGINS`, Supabase JWT secret, and service role key
