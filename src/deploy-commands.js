require('dotenv').config();
const { REST, Routes } = require('discord.js');
const commands = require('./commands');

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log('🚀 Started refreshing application (/) commands.');
    
    const commandData = commands.map(cmd => cmd.toJSON());
    
    // Deploy to specific guild (faster for testing)
    if (process.env.DISCORD_GUILD_ID) {
      await rest.put(
        Routes.applicationGuildCommands(
          process.env.DISCORD_CLIENT_ID,
          process.env.DISCORD_GUILD_ID
        ),
        { body: commandData }
      );
      console.log(`✅ Successfully deployed commands to guild ${process.env.DISCORD_GUILD_ID}`);
    }
    
    // Deploy globally (takes up to 1 hour to propagate)
    await rest.put(
      Routes.applicationCommands(process.env.DISCORD_CLIENT_ID),
      { body: commandData }
    );
    console.log('✅ Successfully deployed commands globally');
    
  } catch (error) {
    console.error('❌ Error deploying commands:', error);
  }
})();
