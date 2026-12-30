# DevWeb Supabase authentication setup

The shared account interface and Supabase client are configured for the DevWeb project.

## Project configuration

- Project URL: configured in `docs/app/auth-config.js`.
- Browser key: the public Supabase publishable key is configured in `docs/app/auth-config.js`. This key is intended for browser use; never add a service-role key there.
- Web redirect: `https://ggxplayer.github.io/DevWeb/app/`.
- Desktop redirect: `devweb://auth/callback`.
- Email/password, Google, GitHub and Discord providers have been set up in the Supabase dashboard.

In Supabase → Authentication → URL Configuration, verify that the Site URL is `https://ggxplayer.github.io/DevWeb/app/` and that both redirect URLs above are in the allow list. The desktop custom-scheme redirect must be accepted by the project's current Supabase Auth configuration before desktop OAuth can be considered tested.

## Before public launch

1. Configure a reliable SMTP sender and verify the email-confirmation and password-reset email templates.
2. Test email registration, email confirmation, login, logout and password recovery on the deployed web app.
3. Test Google, GitHub and Discord OAuth separately on the web app.
4. Build and test the packaged Electron app. Verify each OAuth provider returns to the app through the `devweb://auth/callback` protocol on each supported desktop platform.
5. Configure server-side authorization before enabling Owner-only features. Owner access must be assigned only by trusted server-side code using the Supabase Admin API and a private allowlist of immutable provider IDs. Never grant Owner based on a public display name such as GGXPlayer.
6. Enforce permissions on every privileged backend route and database operation. Enable and test Row Level Security (RLS) for every user-data table. Do not trust browser state, user-editable metadata or a role label in the UI as authorization.
7. Keep OAuth client secrets, the Supabase service-role key and any backend secrets in trusted provider/server settings. Never commit them or paste them into chat.

## Current scope

The PR implements the account UI, client-side Supabase sign-in flows, and Electron callback plumbing. It does not deploy a privileged role-management backend, cloud-project storage, or server-checked Owner permissions. The role label is informational until trusted server-side role assignment and enforcement are deployed. Live end-to-end authentication and packaged desktop testing are still required before release.
