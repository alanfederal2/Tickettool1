const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('../config/config.js');
const categoryHandler = require('./categoryHandler.js');
const logger = require('../utils/logger.js');

// Load ticket data
let ticketsData = {};
const ticketsFilePath = path.join(__dirname, '../data/tickets.json');

function loadTicketData() {
    try {
        if (fs.existsSync(ticketsFilePath)) {
            const data = fs.readFileSync(ticketsFilePath, 'utf8');
            ticketsData = JSON.parse(data);
        }
    } catch (error) {
        console.error('Failed to load ticket data:', error);
        ticketsData = {};
    }
}

function saveTicketData() {
    try {
        const dir = path.dirname(ticketsFilePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(ticketsFilePath, JSON.stringify(ticketsData, null, 2));
    } catch (error) {
        console.error('Failed to save ticket data:', error);
    }
}

// Load data on startup
loadTicketData();

module.exports = {
    async createTicketWithCategory(interaction, categoryName, description) {
        const userId = interaction.user.id;
        const guild = interaction.guild;

        // Get category data
        const category = categoryHandler.getCategoryByName(categoryName);
        if (!category) {
            return interaction.reply({
                content: '❌ Invalid category selected!',
                flags: 64
            });
        }

        // Check if user already has tickets open
        const userTickets = Object.values(ticketsData).filter(
            ticket => ticket.userId === userId && ticket.status === 'open'
        );

        if (userTickets.length >= config.maxTicketsPerUser) {
            return interaction.reply({
                content: `❌ You already have ${config.maxTicketsPerUser} open tickets! Please close existing tickets before creating new ones.`,
                flags: 64
            });
        }

        try {
            await interaction.deferReply({ flags: 64 });

            // Generate ticket ID
            const ticketId = Date.now().toString();
            const channelName = `${config.ticketPrefix}-${category.name.toLowerCase()}-${ticketId}`;

            // Create channel permissions
            const permissions = [
                {
                    id: guild.id,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: userId,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.AttachFiles,
                        PermissionFlagsBits.EmbedLinks
                    ]
                },
                {
                    id: interaction.client.user.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.ManageChannels,
                        PermissionFlagsBits.ManageMessages
                    ]
                }
            ];

            // Add category staff roles
            const staffRoleIds = categoryHandler.getStaffRoleIds(category);
            staffRoleIds.forEach(roleId => {
                const staffRole = guild.roles.cache.get(roleId);
                if (staffRole) {
                    permissions.push({
                        id: roleId,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.ReadMessageHistory,
                            PermissionFlagsBits.AttachFiles,
                            PermissionFlagsBits.EmbedLinks
                        ]
                    });
                }
            });

            // Create ticket channel
            const ticketChannel = await guild.channels.create({
                name: channelName,
                type: 0, // Text channel
                parent: config.ticketCategoryId,
                permissionOverwrites: permissions,
                topic: `${category.emoji} ${category.name} ticket by ${interaction.user.tag} | ${description.substring(0, 50)}...`
            });

            // Store ticket data
            const ticketData = {
                id: ticketId,
                channelId: ticketChannel.id,
                channelName: channelName,
                userId: userId,
                username: interaction.user.tag,
                category: category.name,
                categoryEmoji: category.emoji,
                staffRoleIds: categoryHandler.getStaffRoleIds(category),
                description: description,
                status: 'open',
                createdAt: new Date().toISOString(),
                claimedBy: null,
                claimedAt: null
            };

            ticketsData[ticketChannel.id] = ticketData;
            saveTicketData();

            // Create ticket embed
            const ticketEmbed = new EmbedBuilder()
                .setTitle(`${category.emoji} ${category.name} - Support Ticket`)
                .setDescription(`Hello ${interaction.user}! Thank you for creating a support ticket.\n\n**Category:** ${category.emoji} ${category.name}\n**Description:** ${description}\n\nSupport staff will be with you shortly.`)
                .setColor('#6d0605')
                .addFields([
                    { name: 'Ticket ID', value: ticketId, inline: true },
                    { name: 'Status', value: '🟢 Open', inline: true },
                    { name: 'Created', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
                ])
                .setFooter({ text: 'Made By Alan Federal' })
                .setTimestamp();

            // Create action buttons - only close for users initially
            const actionRow = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('close_ticket')
                        .setLabel('Close Ticket')
                        .setStyle(ButtonStyle.Danger)
                        .setEmoji('🔒'),
                    new ButtonBuilder()
                        .setCustomId('claim_ticket')
                        .setLabel('Claim Ticket')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji('👤'),
                    new ButtonBuilder()
                        .setCustomId('transcript_ticket')
                        .setLabel('Generate Transcript')
                        .setStyle(ButtonStyle.Primary)
                        .setEmoji('📄')
                );

            // Send initial message in ticket channel
            const staffMentions = staffRoleIds.map(id => `<@&${id}>`).join(' ');
            await ticketChannel.send({
                content: `${interaction.user} ${staffMentions}`,
                embeds: [ticketEmbed],
                components: [actionRow]
            });

            // Reply to user
            const successEmbed = new EmbedBuilder()
                .setTitle('✅ Ticket Created')
                .setDescription(`Your ${category.name} ticket has been created! Check ${ticketChannel}`)
                .setColor(config.colors.success);

            await interaction.editReply({ embeds: [successEmbed] });

            // Log ticket creation
            await logger.logAction(interaction.client, 'TICKET_CREATED', interaction.user, {
                ticketId: ticketId,
                channelId: ticketChannel.id,
                category: category.name,
                categoryEmoji: category.emoji,
                description: description
            });

        } catch (error) {
            console.error('Failed to create ticket:', error);

            const errorEmbed = new EmbedBuilder()
                .setTitle('❌ Ticket Creation Failed')
                .setDescription('An error occurred while creating your ticket. Please try again or contact an administrator.')
                .setColor(config.colors.error);

            if (interaction.deferred) {
                await interaction.editReply({ embeds: [errorEmbed] });
            } else {
                await interaction.reply({ embeds: [errorEmbed], flags: 64 });
            }
        }
    },

    async createTicket(interaction, reason = 'No reason provided') {
        const userId = interaction.user.id;
        const guild = interaction.guild;

        // Check if user already has tickets open
        const userTickets = Object.values(ticketsData).filter(
            ticket => ticket.userId === userId && ticket.status === 'open'
        );

        if (userTickets.length >= config.maxTicketsPerUser) {
            return interaction.reply({
                content: `❌ You already have ${config.maxTicketsPerUser} open tickets! Please close existing tickets before creating new ones.`,
                flags: 64
            });
        }

        try {
            await interaction.deferReply({ flags: 64 });

            // Generate ticket ID
            const ticketId = Date.now().toString();
            const channelName = `${config.ticketPrefix}-${ticketId}`;

            // Create channel permissions
            const permissions = [
                {
                    id: guild.id,
                    deny: [PermissionFlagsBits.ViewChannel]
                },
                {
                    id: userId,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.AttachFiles,
                        PermissionFlagsBits.EmbedLinks
                    ]
                },
                {
                    id: interaction.client.user.id,
                    allow: [
                        PermissionFlagsBits.ViewChannel,
                        PermissionFlagsBits.SendMessages,
                        PermissionFlagsBits.ReadMessageHistory,
                        PermissionFlagsBits.ManageChannels,
                        PermissionFlagsBits.ManageMessages
                    ]
                }
            ];

            // Add support role if configured
            if (config.supportRoleId) {
                const supportRole = guild.roles.cache.get(config.supportRoleId);
                if (supportRole) {
                    permissions.push({
                        id: config.supportRoleId,
                        allow: [
                            PermissionFlagsBits.ViewChannel,
                            PermissionFlagsBits.SendMessages,
                            PermissionFlagsBits.ReadMessageHistory,
                            PermissionFlagsBits.AttachFiles,
                            PermissionFlagsBits.EmbedLinks
                        ]
                    });
                }
            }

            // Create ticket channel
            const ticketChannel = await guild.channels.create({
                name: channelName,
                type: 0, // Text channel
                parent: config.ticketCategoryId,
                permissionOverwrites: permissions,
                topic: `Ticket created by ${interaction.user.tag} | Reason: ${reason}`
            });

            // Store ticket data
            const ticketData = {
                id: ticketId,
                channelId: ticketChannel.id,
                channelName: channelName,
                userId: userId,
                username: interaction.user.tag,
                reason: reason,
                status: 'open',
                createdAt: new Date().toISOString(),
                claimedBy: null,
                claimedAt: null
            };

            ticketsData[channelId] = ticketData;
            saveTicketData();

            // Create ticket embed
            const ticketEmbed = new EmbedBuilder()
                .setTitle('🎫 Support Ticket')
                .setDescription(`Hello ${interaction.user}! Thank you for creating a support ticket.\n\n**Reason:** ${reason}\n\nSupport staff will be with you shortly. Please describe your issue in detail.`)
                .setColor(config.colors.primary)
                .addFields([
                    { name: 'Ticket ID', value: ticketId, inline: true },
                    { name: 'Status', value: '🟢 Open', inline: true },
                    { name: 'Created', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
                ])
                .setFooter({ text: 'Professional Ticket System' })
                .setTimestamp();

            // Create action buttons
            const actionRow = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('close_ticket')
                        .setLabel('Close Ticket')
                        .setStyle(ButtonStyle.Danger)
                        .setEmoji('🔒'),
                    new ButtonBuilder()
                        .setCustomId('claim_ticket')
                        .setLabel('Claim Ticket')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji('👤'),
                    new ButtonBuilder()
                        .setCustomId('transcript_ticket')
                        .setLabel('Generate Transcript')
                        .setStyle(ButtonStyle.Primary)
                        .setEmoji('📄')
                );

            // Send initial message in ticket channel
            await ticketChannel.send({
                content: `${interaction.user} ${config.supportRoleId ? `<@&${config.supportRoleId}>` : ''}`,
                embeds: [ticketEmbed],
                components: [actionRow]
            });

            // Reply to user
            const successEmbed = new EmbedBuilder()
                .setTitle('✅ Ticket Created')
                .setDescription(`Your ticket has been created! Check ${ticketChannel}`)
                .setColor(config.colors.success);

            await interaction.editReply({ embeds: [successEmbed] });

            // Log ticket creation
            if (config.logChannelId) {
                const logChannel = guild.channels.cache.get(config.logChannelId);
                if (logChannel) {
                    const logEmbed = new EmbedBuilder()
                        .setTitle('📝 Ticket Created')
                        .setDescription(`**User:** ${interaction.user.tag} (${interaction.user.id})\n**Channel:** ${ticketChannel}\n**Reason:** ${reason}`)
                        .setColor(config.colors.info)
                        .setTimestamp();

                    await logChannel.send({ embeds: [logEmbed] });
                }
            }

        } catch (error) {
            console.error('Failed to create ticket:', error);

            const errorEmbed = new EmbedBuilder()
                .setTitle('❌ Ticket Creation Failed')
                .setDescription('An error occurred while creating your ticket. Please try again or contact an administrator.')
                .setColor(config.colors.error);

            if (interaction.deferred) {
                await interaction.editReply({ embeds: [errorEmbed] });
            } else {
                await interaction.reply({ embeds: [errorEmbed], flags: 64 });
            }
        }
    },

    async closeTicket(interaction, reason = 'No reason provided', closedBy) {
        const ticketData = ticketsData[interaction.channel.id];

        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        if (ticketData.status === 'closed') {
            return interaction.reply({
                content: '❌ This ticket is already closed!',
                flags: 64
            });
        }

        // Check if user has permission to close (ticket creator or staff role)
        const isCreator = ticketData.userId === interaction.user.id;
        const category = categoryHandler.getCategoryByName(ticketData.category);
        const isStaff = categoryHandler.hasStaffRole(interaction, category);

        if (!isCreator && !isStaff) {
            return interaction.reply({
                content: '❌ You can only close your own tickets!',
                flags: 64
            });
        }

        try {
            // Update ticket status
            ticketData.status = 'closed';
            ticketData.closedBy = closedBy.id;
            ticketData.closedAt = new Date().toISOString();
            ticketData.closeReason = reason;
            saveTicketData();

            // Create closed embed
            const closedEmbed = new EmbedBuilder()
                .setTitle('🔒 Ticket Closed')
                .setDescription(`This ticket has been closed by ${closedBy}\n\n**Reason:** ${reason}`)
                .setColor(config.colors.warning)
                .addFields([
                    { name: 'Closed By', value: closedBy.tag, inline: true },
                    { name: 'Closed At', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
                ])
                .setTimestamp();

            // Create action buttons for closed ticket
            const actionRow = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('reopen_ticket')
                        .setLabel('Reopen Ticket')
                        .setStyle(ButtonStyle.Success)
                        .setEmoji('🔄'),
                    new ButtonBuilder()
                        .setCustomId('delete_ticket')
                        .setLabel('Delete Ticket')
                        .setStyle(ButtonStyle.Danger)
                        .setEmoji('🗑️'),
                    new ButtonBuilder()
                        .setCustomId('transcript_ticket')
                        .setLabel('Generate Transcript')
                        .setStyle(ButtonStyle.Primary)
                        .setEmoji('📄')
                );

            // Hide channel from ticket creator
            await interaction.channel.permissionOverwrites.edit(ticketData.userId, {
                ViewChannel: false
            });

            await interaction.reply({ embeds: [closedEmbed], components: [actionRow] });

            // Update channel name
            const newName = `closed-${ticketData.channelName}`;
            await interaction.channel.setName(newName);

            // Log ticket closure
            await logger.logAction(interaction.client, 'TICKET_CLOSED', closedBy, {
                ticketId: ticketData.id,
                channelId: ticketData.channelId,
                category: ticketData.category,
                categoryEmoji: ticketData.categoryEmoji,
                creatorId: ticketData.userId,
                reason: reason
            });

        } catch (error) {
            console.error('Failed to close ticket:', error);
            await interaction.reply({
                content: '❌ An error occurred while closing the ticket!',
                flags: 64
            });
        }
    },

    async addUserToTicket(interaction, user) {
        const ticketData = ticketsData[interaction.channel.id];

        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        try {
            await interaction.channel.permissionOverwrites.edit(user.id, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true,
                AttachFiles: true,
                EmbedLinks: true
            });

            const embed = new EmbedBuilder()
                .setTitle('➕ User Added')
                .setDescription(`${user} has been added to this ticket by ${interaction.user}`)
                .setColor(config.colors.success)
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Failed to add user to ticket:', error);
            await interaction.reply({
                content: '❌ Failed to add user to ticket!',
                flags: 64
            });
        }
    },

    async removeUserFromTicket(interaction, user) {
        const ticketData = ticketsData[interaction.channel.id];

        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        if (user.id === ticketData.userId) {
            return interaction.reply({
                content: '❌ You cannot remove the ticket creator!',
                flags: 64
            });
        }

        try {
            await interaction.channel.permissionOverwrites.delete(user.id);

            const embed = new EmbedBuilder()
                .setTitle('➖ User Removed')
                .setDescription(`${user} has been removed from this ticket by ${interaction.user}`)
                .setColor(config.colors.warning)
                .setTimestamp();

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('Failed to remove user from ticket:', error);
            await interaction.reply({
                content: '❌ Failed to remove user from ticket!',
                flags: 64
            });
        }
    },

    getTicketData(channelId) {
        return ticketsData[channelId] || null;
    },

    removeTicketData(channelId) {
        delete ticketsData[channelId];
        saveTicketData();
    },

    saveTicketData() {
        saveTicketData();
    }
};