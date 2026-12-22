const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;

const roles = [
  { name: "👑 Emperor", color: 0xF1C40F },
  { name: "⚔️ Officers", color: 0xE74C3C },
  { name: "🛡️ Elite", color: 0x3498DB },
  { name: "❄️ Members", color: 0x1ABC9C },
  { name: "🆕 Recruits", color: 0x95A5A6 }
];

const sections = [
  {
    name: "📌 INFORMATION",
    channels: [
      ["📢・announcements", "text", true],
      ["📜・rules", "text", true],
      ["👋・welcome", "text"],
      ["ℹ️・alliance-info", "text"]
    ]
  },
  {
    name: "💬 GENERAL CHAT",
    channels: [
      ["💬・general-chat", "text"],
      ["🎮・game-chat", "text"],
      ["🖼️・media", "text"],
      ["🌐・off-topic", "text"]
    ]
  },
  {
    name: "⚔️ WAR ROOM",
    channels: [
      ["🗺️・war-plans", "text"],
      ["🐻・bear-trap", "text"],
      ["🔥・crazy-joe", "text"],
      ["📅・events", "text"],
      ["🏆・battle-reports", "text"]
    ]
  },
  {
    name: "🎖️ ALLIANCE MANAGEMENT",
    private: true,
    channels: [
      ["🔒・officer-chat", "text"],
      ["📊・member-activity", "text"],
      ["📨・recruitment", "text"]
    ]
  },
  {
    name: "🔊 VOICE CHANNELS",
    channels: [
      ["🔊・general-voice", "voice"],
      ["⚔️・events-room", "voice"]
    ]
  }
];

const commands = [
  new SlashCommandBuilder()
    .setName("setup")
    .setDescription("Create the AHL Empire server structure")
    .setDefaultMemberPermissions(
      PermissionFlagsBits.ManageGuild
    ),
  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Show AHL Empire bot commands")
].map(command => command.toJSON());

client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);

  const rest = new REST({ version: "10" }).setToken(TOKEN);

  try {
    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: commands }
    );
    console.log("Commands registered successfully!");
  } catch (error) {
    console.error("Command registration error:", error);
  }
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "help") {
    return interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x3498DB)
          .setTitle("👑 AHL Empire Bot")
          .setDescription(
            "**/setup** - Create server categories, channels and roles.\n" +
            "**/help** - Show bot commands."
          )
      ],
      ephemeral: true
    });
  }

  if (interaction.commandName === "setup") {
    await interaction.deferReply({ ephemeral: true });

    try {
      const guild = interaction.guild;

      if (!guild.members.me.permissions.has([
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ManageRoles
      ])) {
        return interaction.editReply(
          "❌ The bot needs Manage Channels and Manage Roles permissions."
        );
      }

      const everyone = guild.roles.everyone;

      const createdRoles = {};

      for (const roleData of roles) {
        let role = guild.roles.cache.find(
          r => r.name === roleData.name
        );

        if (!role) {
          role = await guild.roles.create({
            name: roleData.name,
            color: roleData.color,
            reason: "AHL Empire setup"
          });
        }

        createdRoles[roleData.name] = role;
      }

      const emperor = createdRoles["👑 Emperor"];
      const officers = createdRoles["⚔️ Officers"];

      for (const section of sections) {
        let category = guild.channels.cache.find(
          c => c.type === ChannelType.GuildCategory &&
               c.name === section.name
        );

        const overwrites = [
          {
            id: everyone.id,
            deny: section.private
              ? [PermissionFlagsBits.ViewChannel]
              : []
          }
        ];

        if (section.private) {
          overwrites.push(
            {
              id: emperor.id,
              allow: [PermissionFlagsBits.ViewChannel,
                      PermissionFlagsBits.SendMessages]
            },
            {
              id: officers.id,
              allow: [PermissionFlagsBits.ViewChannel,
                      PermissionFlagsBits.SendMessages]
            }
          );
        }

        if (!category) {
          category = await guild.channels.create({
            name: section.name,
            type: ChannelType.GuildCategory,
            permissionOverwrites: overwrites
          });
        }

        for (const [name, type, readOnly] of section.channels) {
          const exists = guild.channels.cache.find(
            c => c.name === name &&
                 c.parentId === category.id
          );

          if (exists) continue;

          const channelOverwrites = [...overwrites];

          if (readOnly) {
            channelOverwrites.push({
              id: everyone.id,
              allow: [
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.ReadMessageHistory
              ],
              deny: [PermissionFlagsBits.SendMessages]
            });

            channelOverwrites.push({
              id: officers.id,
              allow: [PermissionFlagsBits.SendMessages]
            });
            channelOverwrites.push({
              id: emperor.id,
              allow: [PermissionFlagsBits.SendMessages]
            });
          }

          await guild.channels.create({
            name,
            type: type === "voice"
              ? ChannelType.GuildVoice
              : ChannelType.GuildText,
            parent: category.id,
            permissionOverwrites: channelOverwrites
          });
        }
      }

      await interaction.editReply(
        "👑 AHL Empire setup completed successfully!"
      );

    } catch (error) {
      console.error(error);
      await interaction.editReply(
        "❌ Setup failed. Check bot permissions and try again."
      );
    }
  }
});

if (!TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error("Missing environment variables!");
  process.exit(1);
}

client.login(TOKEN);
