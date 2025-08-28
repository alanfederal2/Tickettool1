const { Client, GatewayIntentBits, Collection, REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('./config/config.js');

// Create Discord client
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

// Initialize collections
client.commands = new Collection();
client.buttons = new Collection();

// Load commands
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
    }
}

// Load button handlers
const buttonHandler = require('./handlers/buttonHandler.js');
const ticketHandler = require('./handlers/ticketHandler.js');
const categoryHandler = require('./handlers/categoryHandler.js');

// Register slash commands
async function deployCommands() {
    const commands = [];
    for (const command of client.commands.values()) {
        commands.push(command.data.toJSON());
    }

    const rest = new REST().setToken(config.token);

    try {
        console.log('Started refreshing application (/) commands.');

        await rest.put(
            Routes.applicationCommands(config.clientId),
            { body: commands },
        );

        console.log('Successfully reloaded application (/) commands.');
    } catch (error) {
        console.error(error);
    }
}

// Event handlers
client.once('ready', async () => {
    console.log(`✅ ${client.user.tag} is online and ready!`);

    // Set bot status
    client.user.setPresence({
        activities: [{
            name: 'Alan Federal',
            type: 2 // LISTENING activity type
        }],
        status: 'online'
    });

    // Register slash commands
    deployCommands();
});

client.on('interactionCreate', async interaction => {
    if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        try {
            await command.execute(interaction);
        } catch (error) {
            console.error(error);
            const errorMessage = 'There was an error while executing this command!';

            try {
                if (interaction.replied || interaction.deferred) {
                    await interaction.followUp({ content: errorMessage, flags: 64 });
                } else {
                    await interaction.reply({ content: errorMessage, flags: 64 });
                }
            } catch (replyError) {
                console.error('Failed to send error message:', replyError);
            }
        }
    } else if (interaction.isButton()) {
        try {
            await buttonHandler.handleButton(interaction);
        } catch (error) {
            console.error(error);
            try {
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({ 
                        content: 'There was an error processing your request!', 
                        flags: 64 
                    });
                }
            } catch (replyError) {
                console.error('Failed to send error message:', replyError);
            }
        }
    } else if (interaction.isStringSelectMenu()) {
        try {
            if (interaction.customId === 'category_select') {
                await buttonHandler.showDescriptionModal(interaction);
            }
        } catch (error) {
            console.error(error);
            try {
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({ 
                        content: 'There was an error processing your selection!', 
                        flags: 64 
                    });
                }
            } catch (replyError) {
                console.error('Failed to send error message:', replyError);
            }
        }
    } else if (interaction.isModalSubmit()) {
        try {
            if (interaction.customId.startsWith('ticket_modal_')) {
                const categoryName = interaction.customId.replace('ticket_modal_', '');
                const description = interaction.fields.getTextInputValue('ticket_description');
                await ticketHandler.createTicketWithCategory(interaction, categoryName, description);
            } else if (interaction.customId === 'close_ticket_modal') {
                const reason = interaction.fields.getTextInputValue('close_reason');

                // Get ticket data to check if user is staff
                const ticketData = ticketHandler.getTicketData(interaction.channel.id);
                const category = categoryHandler.getCategoryByName(ticketData.category);
                const isStaff = categoryHandler.hasStaffRole(interaction, category);

                // Staff must provide a reason, users can leave it empty
                if (isStaff && (!reason || reason.trim().length === 0)) {
                    return interaction.reply({
                        content: '❌ Staff members must provide a reason when closing tickets!',
                        flags: 64
                    });
                }

                await ticketHandler.closeTicket(interaction, reason || 'No reason provided', interaction.user);
            }
        } catch (error) {
            console.error(error);
            try {
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({ 
                        content: 'There was an error creating your ticket!', 
                        flags: 64 
                    });
                }
            } catch (replyError) {
                console.error('Failed to send error message:', replyError);
            }
        }
    }
});

// Error handling
process.on('unhandledRejection', error => {
    console.error('Unhandled promise rejection:', error);
});

process.on('uncaughtException', error => {
    console.error('Uncaught exception:', error);
    process.exit(1);
});

// Login to Discord
client.login(config.token);