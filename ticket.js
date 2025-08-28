const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const ticketHandler = require('../handlers/ticketHandler.js');
const categoryHandler = require('../handlers/categoryHandler.js');
const config = require('../config/config.js');

// Helper to sanitize channel names
function sanitizeChannelName(name) {
    return (name || '')
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9\-]/g, '')
        .slice(0, 90) || 'ticket';
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Ticket management commands')
        .addSubcommand(subcommand =>
            subcommand
                .setName('setup')
                .setDescription('Setup the ticket system')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('Channel to send the ticket panel')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('create')
                .setDescription('Create a new ticket')
                .addStringOption(option =>
                    option
                        .setName('reason')
                        .setDescription('Reason for creating the ticket')
                        .setRequired(false)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('close')
                .setDescription('Close the current ticket')
                .addStringOption(option =>
                    option
                        .setName('reason')
                        .setDescription('Reason for closing the ticket')
                        .setRequired(false)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('add')
                .setDescription('Add a user to the ticket')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('User to add to the ticket')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('remove')
                .setDescription('Remove a user from the ticket')
                .addUserOption(option =>
                    option
                        .setName('user')
                        .setDescription('User to remove from the ticket')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('rename')
                .setDescription('Rename the current ticket (staff only)')
                .addStringOption(option =>
                    option
                        .setName('new-name')
                        .setDescription('The new name for the ticket')
                        .setRequired(true)
                        .setMinLength(2)
                        .setMaxLength(90)
                )
        )
        .addSubcommandGroup(group =>
            group
                .setName('category')
                .setDescription('Manage ticket categories')
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('add')
                        .setDescription('Add a new ticket category')
                        .addStringOption(option =>
                            option
                                .setName('name')
                                .setDescription('Category name')
                                .setRequired(true)
                        )
                        .addStringOption(option =>
                            option
                                .setName('description')
                                .setDescription('Category description')
                                .setRequired(true)
                        )
                        .addRoleOption(option =>
                            option
                                .setName('staff-role')
                                .setDescription('Staff role for this category')
                                .setRequired(true)
                        )
                        .addStringOption(option =>
                            option
                                .setName('emoji')
                                .setDescription('Category emoji')
                                .setRequired(false)
                        )
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('remove')
                        .setDescription('Remove a ticket category')
                        .addStringOption(option =>
                            option
                                .setName('name')
                                .setDescription('Category name to remove')
                                .setRequired(true)
                        )
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('list')
                        .setDescription('List all ticket categories')
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('add-staff')
                        .setDescription('Add a staff role to an existing category')
                        .addStringOption(option =>
                            option
                                .setName('category')
                                .setDescription('Category name')
                                .setRequired(true)
                        )
                        .addRoleOption(option =>
                            option
                                .setName('staff-role')
                                .setDescription('Staff role to add')
                                .setRequired(true)
                        )
                )
                .addSubcommand(subcommand =>
                    subcommand
                        .setName('remove-staff')
                        .setDescription('Remove a staff role from a category')
                        .addStringOption(option =>
                            option
                                .setName('category')
                                .setDescription('Category name')
                                .setRequired(true)
                        )
                        .addRoleOption(option =>
                            option
                                .setName('staff-role')
                                .setDescription('Staff role to remove')
                                .setRequired(true)
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('transcript-channel')
                .setDescription('Set the transcript channel')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('Channel where transcripts will be sent')
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName('setlogs')
                .setDescription('Set the channel where ticket actions will be logged')
                .addChannelOption(option =>
                    option
                        .setName('channel')
                        .setDescription('Channel where ticket actions will be logged')
                        .setRequired(true)
                )
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const subcommandGroup = interaction.options.getSubcommandGroup(false);

        if (subcommandGroup === 'category') {
            switch (subcommand) {
                case 'add':
                    await categoryHandler.addCategory(interaction);
                    break;
                case 'remove':
                    await categoryHandler.removeCategory(interaction);
                    break;
                case 'list':
                    await categoryHandler.listCategories(interaction);
                    break;
                case 'add-staff':
                    await categoryHandler.addStaffRole(interaction);
                    break;
                case 'remove-staff':
                    await categoryHandler.removeStaffRole(interaction);
                    break;
            }
            return;
        }

        switch (subcommand) {
            case 'setup':
                await this.handleSetup(interaction);
                break;
            case 'create':
                await this.handleCreate(interaction);
                break;
            case 'close':
                await this.handleClose(interaction);
                break;
            case 'add':
                await this.handleAdd(interaction);
                break;
            case 'remove':
                await this.handleRemove(interaction);
                break;
            case 'rename':
                await this.handleRename(interaction);
                break;
            case 'transcript-channel':
                await this.handleTranscriptChannel(interaction);
                break;
            case 'setlogs':
                await this.handleSetLogs(interaction);
                break;
        }
    },

    async handleSetup(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: '❌ You need Administrator permission to setup the ticket system!',
                flags: 64
            });
        }

        const channel = interaction.options.getChannel('channel');

        const embed = new EmbedBuilder()
            .setTitle(`<:rules:1365591095349874698> ${interaction.guild.name} Ticket Portal`)
            .setDescription(`<:redmoderator:1344009664609783840>Ticket Rules:\n<:circle:1358083179549950092>Use the correct Category.\n<:circle:1358083179549950092>Be respectful and don't spam.\n<:circle:1358083179549950092>Team will assist you as soon as possible`)
            .setColor('#6d0605')
            .setThumbnail(interaction.guild.iconURL())
            .setFooter({ text: 'Made By Alan Federal' })
            .setTimestamp();

        const row = new ActionRowBuilder()
            .addComponents(
                new ButtonBuilder()
                    .setCustomId('create_ticket')
                    .setLabel('Create Ticket')
                    .setStyle(ButtonStyle.Primary)
                    .setEmoji('🎫')
            );

        try {
            await channel.send({ embeds: [embed], components: [row] });
            const successEmbed = new EmbedBuilder()
                .setTitle('✅ Setup Complete')
                .setDescription(`Ticket system has been setup in ${channel}`)
                .setColor(config.colors.success);
            await interaction.reply({ embeds: [successEmbed], flags: 64 });
        } catch (error) {
            console.error(error);
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({
                    content: '❌ Failed to setup ticket system. Make sure I have permission to send messages in that channel!',
                    flags: 64
                });
            }
        }
    },

    async handleCreate(interaction) {
        const reason = interaction.options.getString('reason') || 'No reason provided';
        await ticketHandler.createTicket(interaction, reason);
    },

    async handleClose(interaction) {
        const reason = interaction.options.getString('reason') || 'No reason provided';
        await ticketHandler.closeTicket(interaction, reason, interaction.user);
    },

    async handleAdd(interaction) {
        const user = interaction.options.getUser('user');
        await ticketHandler.addUserToTicket(interaction, user);
    },

    async handleRemove(interaction) {
        const user = interaction.options.getUser('user');
        await ticketHandler.removeUserFromTicket(interaction, user);
    },

    async handleRename(interaction) {
        const rawName = interaction.options.getString('new-name');
        const newName = sanitizeChannelName(rawName);
        const channel = interaction.channel;

        const ticketData = ticketHandler.getTicketData(channel.id);
        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        const category = categoryHandler.getCategoryByName(ticketData.category);
        if (!category) {
            return interaction.reply({
                content: '❌ Could not find the ticket category. Rename denied.',
                flags: 64
            });
        }

        if (!categoryHandler.hasStaffRole(interaction, category)) {
            return interaction.reply({
                content: '❌ Only staff members can rename tickets!',
                flags: 64
            });
        }

        try {
            await channel.setName(newName);
            ticketData.channelName = newName;
            ticketHandler.saveTicketData();

            await interaction.reply({
                embeds: [
                    new EmbedBuilder()
                        .setTitle('✅ Ticket Renamed')
                        .setDescription(`This ticket has been renamed to **${newName}**`)
                        .setColor('Green')
                ]
            });
        } catch (error) {
            console.error(error);
            await interaction.reply({
                content: '❌ Failed to rename the ticket. Make sure I have permission to manage channels!',
                flags: 64
            });
        }
    },

    async handleTranscriptChannel(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: '❌ You need Administrator permission to set the transcript channel!',
                flags: 64
            });
        }
        const channel = interaction.options.getChannel('channel');
        config.transcriptChannelId = channel.id;
        const embed = new EmbedBuilder()
            .setTitle('✅ Transcript Channel Set')
            .setDescription(`Transcript channel has been set to ${channel}`)
            .setColor(config.colors.success);
        await interaction.reply({ embeds: [embed], flags: 64 });
    },

    async handleSetLogs(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: '❌ You need Administrator permission to set the log channel!',
                flags: 64
            });
        }
        const channel = interaction.options.getChannel('channel');
        if (channel.type !== 0) {
            return interaction.reply({
                content: '❌ Please select a text channel!',
                flags: 64
            });
        }
        config.logChannelId = channel.id;
        const embed = new EmbedBuilder()
            .setTitle('✅ Log Channel Set')
            .setDescription(`Log channel has been set to ${channel}\n\nAll ticket actions will now be logged here including:\n• Ticket creation\n• Ticket closing\n• Ticket claiming\n• Ticket deletion\n• User additions/removals`)
            .setColor(config.colors.success)
            .setTimestamp();
        await interaction.reply({ embeds: [embed] });
    }
};
