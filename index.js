// Nixity Discord bot.
// Watches the configured guild for member leaves and bans, and revokes the
// corresponding Nixteam license(s) by calling the `discord-revoke` Edge
// Function (which uses the ADMIN_API_TOKEN to authenticate and the
// SUPABASE_SERVICE_ROLE_KEY to deactivate the license rows).
//
// Required environment variables (see .env.example):
//   DISCORD_BOT_TOKEN        -> the bot's token from the Discord Developer Portal
//   DISCORD_GUILD_ID         -> the Nixity server we monitor
//   SUPABASE_PROJECT_URL     -> e.g. https://nnauaaqjyfmwzurpupsl.supabase.co
//   ADMIN_API_TOKEN          -> shared secret between bot and Edge Function
//
// Start: npm install && npm start

import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
} from "discord.js";

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const GUILD_ID = process.env.DISCORD_GUILD_ID;
const SUPABASE_PROJECT_URL = process.env.SUPABASE_PROJECT_URL;
const ADMIN_API_TOKEN = process.env.ADMIN_API_TOKEN;

function required(name, value) {
  if (!value) {
    console.error(`Missing required env var: ${name}`);
    process.exit(1);
  }
  return value;
}

const REVOKE_URL = `${required("SUPABASE_PROJECT_URL", SUPABASE_PROJECT_URL)
  .replace(/\/$/, "")}/functions/v1/discord-revoke`;

required("DISCORD_BOT_TOKEN", BOT_TOKEN);
required("DISCORD_GUILD_ID", GUILD_ID);
required("ADMIN_API_TOKEN", ADMIN_API_TOKEN);

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.GuildMember],
});

async function revoke(discordId, reason) {
  try {
    const res = await fetch(REVOKE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${ADMIN_API_TOKEN}`,
        "apikey": ADMIN_API_TOKEN,
      },
      body: JSON.stringify({ discord_id: discordId, reason }),
    });
    let data = null;
    try { data = await res.json(); } catch (_) {}
    console.log(
      `[revoke] discord_id=${discordId} reason=${reason} http=${res.status} deactivated=${data?.revoked ?? "?"}`
    );
  } catch (e) {
    console.error(`[revoke] failed for discord_id=${discordId}:`, e?.message ?? e);
    // Retry once after 2s to smooth transient network hiccups.
    setTimeout(() => revoke(discordId, reason).catch(() => {}), 2000);
  }
}

client.once(Events.ClientReady, (c) => {
  console.log(`Logged in as ${c.user.tag} | monitoring guild ${GUILD_ID}`);
});

client.on(Events.GuildMemberAdd, (_member) => {
  // No-op on join: their license (if previously revoked) is only reactivated by
  // an admin or when the desktop app re-binds a key after re-authenticating.
});

client.on(Events.GuildMemberRemove, async (member) => {
  if (member.guild.id !== GUILD_ID) return;
  const id = member.id;
  const tag = member.partial ? "unknown" : member.user?.tag;
  console.log(`GuildMemberRemove: ${tag ?? id} (${id})`);
  await revoke(id, "left_discord_server");
});

client.on(Events.GuildBanAdd, async (ban) => {
  if (ban.guild.id !== GUILD_ID) return;
  const id = ban.user.id;
  console.log(`GuildBanAdd: ${ban.user.tag ?? id} (${id})`);
  await revoke(id, "banned_from_discord_server");
});

client.on(Events.Error, (e) => console.error("client error:", e?.message ?? e));

client.login(BOT_TOKEN).catch((err) => {
  console.error("Failed to login:", err?.message ?? err);
  process.exit(1);
});
