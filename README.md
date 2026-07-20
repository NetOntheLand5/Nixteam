# Nixity Discord bot

Revoke Nixteam licenses automatically when a member leaves (or is banned/kicked from) the Nixity Discord server.

## Setup

1. Copy `.env.example` to `.env` and fill in the values.
2. Install dependencies:
   ```
   npm install
   ```
3. Start the bot:
   ```
   npm start
   ```

## Required environment variables

| Name | Description |
| ---- | ----------- |
| `DISCORD_BOT_TOKEN` | Bot token from the Discord Developer Portal. |
| `DISCORD_GUILD_ID` | The Nixity server id to monitor. |
| `SUPABASE_PROJECT_URL` | Your Supabase project base URL. |
| `ADMIN_API_TOKEN` | Same value as the `ADMIN_API_TOKEN` Supabase secret. Used to authenticate the call to `discord-revoke`. |

## Behavior

- On `guildMemberRemove` -> POST to `discord-revoke` with `reason = left_discord_server`.
- On `guildBanAdd` -> POST to `discord-revoke` with `reason = banned_from_discord_server`.
- The Edge Function deactivates every active license bound to that `discord_id` and revokes its sessions, so the desktop client is forced out on its next 5-minute recheck (or immediately on the next command).

## Running as a service

Use `pm2`, `systemd`, or any process manager to keep the bot alive. Example with `pm2`:

```
pm2 start index.js --name nixity-bot
pm2 save
```
