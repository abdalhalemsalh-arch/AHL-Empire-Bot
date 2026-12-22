
const {
  Client,
  GatewayIntentBits,
  ChannelType,
  PermissionsBitField,
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

const TOKEN = process.env.DISCORD_TOKEN;
const GUILD_ID = process.env.GUILD_ID;

if (!TOKEN || !GUILD_ID) {
  console.error("Missing DISCORD_TOKEN or GUILD_ID");
  process.exit(1);
}

async function createRole(guild, name) {
  let role = guild.roles.cache.find(r => r.name === name);

  if (!role) {
    role = await guild.roles.create({
      name,
      permissions: [],
      reason: "AHL Empire setup",
    });
    console.log("Created role:", name);
  }

  return role;
}

async function createCategory(guild, name, overwrites = []) {
  let category = guild.channels.cache.find(
    c => c.name === name && c.type === ChannelType.GuildCategory
  );

  if (!category) {
    category = await guild.channels.create({
      name,
      type: ChannelType.GuildCategory,
      permissionOverwrites: overwrites,
    });
    console.log("Created category:", name);
  }

  return category;
}

async function createChannel(guild, name, parent, type = ChannelType.GuildText) {
  let channel = guild.channels.cache.find(
    c => c.name === name && c.parentId === parent.id
  );

  if (!channel) {
    channel = await guild.channels.create({
      name,
      type,
      parent: parent.id,
    });
    console.log("Created channel:", name);
  }

  return channel;
}

async function setup() {
  const guild = await client.guilds.fetch(GUILD_ID);
  await guild.roles.fetch();
  await guild.channels.fetch();

  // Roles: lowest to highest
  const recruits = await createRole(guild, "🆕 Recruits");
  const members = await createRole(guild, "❄️ Members");
  const elite = await createRole(guild, "🛡️ Elite");
  const officers = await createRole(guild, "⚔️ Officers");
  const emperor = await createRole(guild, "👑 Emperor");

  const leaders = [officers, emperor];

  const privateAccess = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionsBitField.Flags.ViewChannel],
    },
    ...leaders.map(role => ({
      id: role.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.Connect,
        PermissionsBitField.Flags.Speak,
      ],
    })),
  ];

  // INFORMATION
  const info = await createCategory(guild, "📌 INFORMATION");

  const announcements = await createChannel(guild, "announcements", info);
  await announcements.permissionOverwrites.edit(guild.roles.everyone, {
    ViewChannel: true,
    SendMessages: false,
    ReadMessageHistory: true,
  });

  for (const name of ["rules", "welcome", "alliance-info"]) {
    await createChannel(guild, name, info);
  }

  // GENERAL CHAT
  const general = await createCategory(guild, "💬 GENERAL CHAT");

  for (const name of ["general-chat", "game-chat", "media", "off-topic"]) {
    await createChannel(guild, name, general);
  }

  // WAR ROOM
  const war = await createCategory(guild, "⚔️ WAR ROOM");

  for (const name of [
    "war-plans",
    "bear-trap",
    "crazy-joe",
    "events",
    "battle-reports",
  ]) {
    await createChannel(guild, name, war);
  }

  // ALLIANCE MANAGEMENT
  const management = await createCategory(
    guild,
    "🎖️ ALLIANCE MANAGEMENT",
    privateAccess
  );

  for (const name of ["officer-chat", "member-activity", "recruitment"]) {
    await createChannel(guild, name, management);
  }

  // VOICE CHANNELS
  const voice = await createCategory(guild, "🔊 VOICE CHANNELS");

  await createChannel(guild, "general-voice", voice, ChannelType.GuildVoice);
  await createChannel(guild, "events-room", voice, ChannelType.GuildVoice);
  await createChannel(guild, "leaders-room", voice, ChannelType.GuildVoice);

  // Protect leaders room
  const leadersRoom = guild.channels.cache.find(
    c => c.name === "leaders-room" && c.parentId === voice.id
  );

  await leadersRoom.permissionOverwrites.set(privateAccess);

  console.log("AHL EMPIRE SETUP COMPLETED!");
}

client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);

  try {
    await setup();
    console.log("Bot finished. Shutting down.");
    client.destroy();
    process.exit(0);
  } catch (error) {
    console.error("Setup failed:", error);
    client.destroy();
    process.exit(1);
  }
});

client.login(TOKEN).catch(error => {
  console.error("Login failed:", error);
  process.exit(1);
});
