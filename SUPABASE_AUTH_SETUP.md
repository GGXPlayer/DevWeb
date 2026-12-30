# DevWeb Supabase authentication setup

The account UI and client integration are included, but authentication remains disabled until a real Supabase project is configured.

1. Create a project at https://supabase.com/dashboard.
2. In Project Settings → API, copy the Project URL and public anon/publishable key. Never put the service_role key in either app.
3. Add those two public values to docs/app/auth-config.js. Desktop and web load the same config.
4. In Authentication → URL Configuration, set Site URL to https://ggxplayer.github.io/DevWeb/app/ and allow https://ggxplayer.github.io/DevWeb/app/ plus devweb://auth/callback.
5. In Authentication → Sign In / Providers, enable Email, Google, GitHub and Discord. Create an OAuth app for each provider, enter its client ID and client secret in Supabase, and set its provider callback to the Supabase callback URL shown in the dashboard (normally https://PROJECT_REF.supabase.co/auth/v1/callback).
6. Enable email confirmations and configure SMTP before public launch.
7. Owner access must be assigned only by trusted server-side code using the Supabase Admin API and a private allowlist of immutable provider IDs. The UI reads app_metadata.role, which users cannot set themselves. Never grant Owner based on the display name GGXPlayer.
8. Test email verification, sign-in, sign-out, password reset and every OAuth provider on both web and packaged desktop, including desktop deep links.

No secrets or credentials are committed. Until the project URL and public key are configured and providers enabled, the UI intentionally reports that authentication is not connected.
