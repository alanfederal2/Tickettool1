const ticketHandler = require('./ticketHandler.js');
const categoryHandler = require('./categoryHandler.js');
const transcriptGenerator = require('../utils/transcriptGenerator.js');
const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ButtonBuilder, ButtonStyle } = require('discord.js');
const config = require('../config/config.js');
const logger = require('../utils/logger.js');

module.exports = {
    async handleButton(interaction) {
        const { customId } = interaction;

        switch (customId) {
            case 'create_ticket':
                await this.showCategorySelection(interaction);
                break;
            
            case 'close_ticket':
                await this.closeTicket(interaction);
                break;
            
            case 'confirm_close_ticket':
                await this.confirmCloseTicket(interaction);
                break;
            
            case 'cancel_close_ticket':
                await this.cancelCloseTicket(interaction);
                break;
            
            case 'claim_ticket':
                await this.claimTicket(interaction);
                break;
            
            case 'reopen_ticket':
                await this.reopenTicket(interaction);
                break;
            
            case 'delete_ticket':
                await this.deleteTicket(interaction);
                break;
            
            case 'transcript_ticket':
                await this.generateTranscript(interaction);
                break;
            
            default:
                // Handle category selection
                if (customId.startsWith('category_')) {
                    await this.showDescriptionModal(interaction);
                    return;
                }
                await interaction.reply({
                    content: '❌ Unknown button interaction!',
                    flags: 64
                });
        }
    },

    async showCategorySelection(interaction) {
        const categories = categoryHandler.getCategories();
        
        if (categories.length === 0) {
            return interaction.reply({
                content: '❌ No ticket categories have been set up yet! Please contact an administrator.',
                flags: 64
            });
        }

        const options = categories.map(category => ({
            label: category.name,
            description: category.description,
            value: category.name.toLowerCase(),
            emoji: category.emoji
        }));

        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('category_select')
            .setPlaceholder('Choose a ticket category...')
            .addOptions(options);

        const row = new ActionRowBuilder().addComponents(selectMenu);

        const embed = new EmbedBuilder()
            .setTitle('🎫 Select Ticket Category')
            .setDescription('Please select the category that best describes your issue:')
            .setColor(config.colors.primary)
            .setTimestamp();

        await interaction.reply({
            embeds: [embed],
            components: [row],
            flags: 64
        });
    },

    async showDescriptionModal(interaction) {
        const categoryName = interaction.values[0];
        const category = categoryHandler.getCategoryByName(categoryName);

        if (!category) {
            return interaction.reply({
                content: '❌ Selected category not found!',
                flags: 64
            });
        }

        const modal = new ModalBuilder()
            .setCustomId(`ticket_modal_${categoryName}`)
            .setTitle(`${category.emoji} ${category.name} - New Ticket`);

        const descriptionInput = new TextInputBuilder()
            .setCustomId('ticket_description')
            .setLabel('Describe your issue in detail')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Please provide as much detail as possible about your issue...')
            .setRequired(true)
            .setMinLength(10)
            .setMaxLength(1000);

        const row = new ActionRowBuilder().addComponents(descriptionInput);
        modal.addComponents(row);

        await interaction.showModal(modal);
    },

    async closeTicket(interaction) {
        const ticketData = ticketHandler.getTicketData(interaction.channel.id);
        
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

        // Check if user is staff - if so, show confirmation dialog
        const category = categoryHandler.getCategoryByName(ticketData.category);
        const isStaff = categoryHandler.hasStaffRole(interaction, category);
        const isCreator = ticketData.userId === interaction.user.id;

        if (isStaff && !isCreator) {
            // Staff closing ticket - show confirmation
            const confirmEmbed = new EmbedBuilder()
                .setTitle('🔒 Close Ticket Confirmation')
                .setDescription(`Are you sure you want to close this ticket?\n\n**Ticket ID:** ${ticketData.id}\n**Creator:** <@${ticketData.userId}>\n**Category:** ${ticketData.categoryEmoji} ${ticketData.category}`)
                .setColor(config.colors.warning)
                .setFooter({ text: 'This action can be undone by reopening the ticket' });

            const confirmRow = new ActionRowBuilder()
                .addComponents(
                    new ButtonBuilder()
                        .setCustomId('confirm_close_ticket')
                        .setLabel('Yes, Close Ticket')
                        .setStyle(ButtonStyle.Danger)
                        .setEmoji('🔒'),
                    new ButtonBuilder()
                        .setCustomId('cancel_close_ticket')
                        .setLabel('Cancel')
                        .setStyle(ButtonStyle.Secondary)
                        .setEmoji('❌')
                );

            return interaction.reply({
                embeds: [confirmEmbed],
                components: [confirmRow],
                flags: 64
            });
        }

        // Regular close flow for ticket creator
        const modal = new ModalBuilder()
            .setCustomId('close_ticket_modal')
            .setTitle('Close Ticket');

        const reasonInput = new TextInputBuilder()
            .setCustomId('close_reason')
            .setLabel('Reason for closing (optional)')
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(500)
            .setRequired(false)
            .setPlaceholder('Enter the reason for closing this ticket...');

        const reasonRow = new ActionRowBuilder().addComponents(reasonInput);
        modal.addComponents(reasonRow);

        await interaction.showModal(modal);
    },

    async confirmCloseTicket(interaction) {
        const ticketData = ticketHandler.getTicketData(interaction.channel.id);
        
        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        // Show reason modal for staff
        const modal = new ModalBuilder()
            .setCustomId('close_ticket_modal')
            .setTitle('Close Ticket');

        const reasonInput = new TextInputBuilder()
            .setCustomId('close_reason')
            .setLabel('Reason for closing (Required for staff)')
            .setStyle(TextInputStyle.Paragraph)
            .setMaxLength(500)
            .setRequired(true)
            .setPlaceholder('Staff must provide a reason for closing tickets...');

        const reasonRow = new ActionRowBuilder().addComponents(reasonInput);
        modal.addComponents(reasonRow);

        await interaction.showModal(modal);
    },

    async cancelCloseTicket(interaction) {
        const cancelEmbed = new EmbedBuilder()
            .setTitle('❌ Close Cancelled')
            .setDescription('Ticket close operation has been cancelled.')
            .setColor(config.colors.secondary);

        await interaction.update({
            embeds: [cancelEmbed],
            components: []
        });
    },

    async claimTicket(interaction) {
        const ticketData = ticketHandler.getTicketData(interaction.channel.id);
        
        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        // Check if user has permission to claim (must have any staff role for this category)
        const category = categoryHandler.getCategoryByName(ticketData.category);
        if (!categoryHandler.hasStaffRole(interaction, category)) {
            return interaction.reply({
                content: '❌ You do not have permission to claim this ticket!',
                flags: 64
            });
        }

        if (ticketData.claimedBy) {
            return interaction.reply({
                content: `❌ This ticket is already claimed by <@${ticketData.claimedBy}>!`,
                flags: 64
            });
        }

        // Update ticket data
        ticketData.claimedBy = interaction.user.id;
        ticketData.claimedAt = new Date().toISOString();
        ticketHandler.saveTicketData();

        // Log ticket claim
        await logger.logAction(interaction.client, 'TICKET_CLAIMED', interaction.user, {
            ticketId: ticketData.id,
            channelId: ticketData.channelId,
            category: ticketData.category,
            categoryEmoji: ticketData.categoryEmoji,
            creatorId: ticketData.userId
        });

        const embed = new EmbedBuilder()
            .setTitle('✅ Ticket Claimed')
            .setDescription(`This ticket has been claimed by ${interaction.user}`)
            .setColor(config.colors.success)
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });

        // Update channel name to show claimed status
        try {
            const newName = `${ticketData.channelName}-claimed`;
            await interaction.channel.setName(newName);
        } catch (error) {
            console.error('Failed to update channel name:', error);
        }
    },

    async reopenTicket(interaction) {
        const ticketData = ticketHandler.getTicketData(interaction.channel.id);
        
        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        if (ticketData.status !== 'closed') {
            return interaction.reply({
                content: '❌ This ticket is not closed!',
                flags: 64
            });
        }

        // Check if user has permission to reopen (staff role only)
        const category = categoryHandler.getCategoryByName(ticketData.category);
        if (!categoryHandler.hasStaffRole(interaction, category)) {
            return interaction.reply({
                content: '❌ Only staff members can reopen tickets!',
                flags: 64
            });
        }

        // Update ticket status
        ticketData.status = 'open';
        ticketData.reopenedBy = interaction.user.id;
        ticketData.reopenedAt = new Date().toISOString();
        ticketHandler.saveTicketData();

        const embed = new EmbedBuilder()
            .setTitle('🔄 Ticket Reopened')
            .setDescription(`This ticket has been reopened by ${interaction.user}`)
            .setColor(config.colors.info)
            .setTimestamp();

        // Log ticket reopen
        await logger.logAction(interaction.client, 'TICKET_REOPENED', interaction.user, {
            ticketId: ticketData.id,
            channelId: ticketData.channelId,
            category: ticketData.category,
            categoryEmoji: ticketData.categoryEmoji,
            creatorId: ticketData.userId
        });

        // Update channel permissions to allow the ticket creator to see it again
        try {
            await interaction.channel.permissionOverwrites.edit(ticketData.userId, {
                ViewChannel: true,
                SendMessages: true,
                ReadMessageHistory: true
            });
        } catch (error) {
            console.error('Failed to update channel permissions:', error);
        }

        await interaction.reply({ embeds: [embed] });
    },

    async deleteTicket(interaction) {
        const ticketData = ticketHandler.getTicketData(interaction.channel.id);
        
        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        // Check if user has permission to delete (must have any staff role for this category)
        const category = categoryHandler.getCategoryByName(ticketData.category);
        if (!categoryHandler.hasStaffRole(interaction, category)) {
            return interaction.reply({
                content: '❌ You do not have permission to delete this ticket!',
                flags: 64
            });
        }

        // Generate transcript before deletion
        const transcript = await transcriptGenerator.generateTranscript(interaction.channel, ticketData);
        
        const embed = new EmbedBuilder()
            .setTitle('🗑️ Ticket Deleted')
            .setDescription('This ticket channel will be deleted in 5 seconds...')
            .setColor(config.colors.error)
            .setTimestamp();

        // Log ticket deletion
        await logger.logAction(interaction.client, 'TICKET_DELETED', interaction.user, {
            ticketId: ticketData.id,
            channelId: ticketData.channelId,
            channelName: ticketData.channelName,
            category: ticketData.category,
            categoryEmoji: ticketData.categoryEmoji,
            creatorId: ticketData.userId
        });

        await interaction.reply({ embeds: [embed] });

        // Remove ticket from data
        ticketHandler.removeTicketData(interaction.channel.id);

        // Delete channel after 5 seconds
        setTimeout(async () => {
            try {
                await interaction.channel.delete('Ticket deleted by staff');
            } catch (error) {
                console.error('Failed to delete channel:', error);
            }
        }, 5000);
    },

    async generateTranscript(interaction) {
        const ticketData = ticketHandler.getTicketData(interaction.channel.id);
        
        if (!ticketData) {
            return interaction.reply({
                content: '❌ This is not a ticket channel!',
                flags: 64
            });
        }

        // Check if user has permission to generate transcript (staff role or ticket creator)
        const category = categoryHandler.getCategoryByName(ticketData.category);
        const isStaff = categoryHandler.hasStaffRole(interaction, category);
        const isCreator = ticketData.userId === interaction.user.id;
        
        if (!isStaff && !isCreator) {
            return interaction.reply({
                content: '❌ You do not have permission to generate a transcript for this ticket!',
                flags: 64
            });
        }

        await interaction.deferReply({ flags: 64 });

        try {
            const transcriptPath = await transcriptGenerator.generateTranscript(interaction.channel, ticketData);
            
            const embed = new EmbedBuilder()
                .setTitle('📄 Transcript Generated')
                .setDescription(`Transcript has been generated successfully!`)
                .addFields([
                    { name: 'Ticket ID', value: ticketData.id, inline: true },
                    { name: 'Category', value: `${ticketData.categoryEmoji} ${ticketData.category}`, inline: true },
                    { name: 'Creator', value: `<@${ticketData.userId}>`, inline: true }
                ])
                .setColor(config.colors.success)
                .setTimestamp();

            // Log transcript generation
            await logger.logAction(interaction.client, 'TRANSCRIPT_GENERATED', interaction.user, {
                ticketId: ticketData.id,
                channelId: ticketData.channelId,
                category: ticketData.category,
                categoryEmoji: ticketData.categoryEmoji,
                creatorId: ticketData.userId
            });

            await interaction.editReply({ embeds: [embed] });

            // Send transcript to configured channel
            if (config.transcriptChannelId) {
                const transcriptChannel = interaction.guild.channels.cache.get(config.transcriptChannelId);
                if (transcriptChannel) {
                    const transcriptEmbed = new EmbedBuilder()
                        .setTitle('📄 Ticket Transcript')
                        .setDescription(`Transcript for ticket **${ticketData.id}**`)
                        .addFields([
                            { name: 'Category', value: `${ticketData.categoryEmoji} ${ticketData.category}`, inline: true },
                            { name: 'Creator', value: `<@${ticketData.userId}>`, inline: true },
                            { name: 'Generated By', value: `<@${interaction.user.id}>`, inline: true }
                        ])
                        .setColor(config.colors.info)
                        .setTimestamp();

                    try {
                        await transcriptChannel.send({
                            embeds: [transcriptEmbed],
                            files: [transcriptPath]
                        });
                    } catch (error) {
                        console.error('Failed to send transcript to channel:', error);
                    }
                }
            }

            // Also try to send to user if they requested it
            try {
                await interaction.followUp({
                    content: '📄 Here is your ticket transcript:',
                    files: [transcriptPath],
                    flags: 64
                });
            } catch (error) {
                console.error('Failed to send transcript file:', error);
                await interaction.followUp({
                    content: '⚠️ Transcript generated but file is too large to send via Discord. It has been saved to the transcript channel.',
                    flags: 64
                });
            }
        } catch (error) {
            console.error('Failed to generate transcript:', error);
            
            const errorEmbed = new EmbedBuilder()
                .setTitle('❌ Transcript Generation Failed')
                .setDescription('An error occurred while generating the transcript.')
                .setColor(config.colors.error);

            await interaction.editReply({ embeds: [errorEmbed] });
        }
    }
};
