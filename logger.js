const { EmbedBuilder } = require('discord.js');
const config = require('../config/config.js');

module.exports = {
    async logAction(client, actionType, user, details = {}) {
        if (!config.logChannelId) return;
        
        const logChannel = client.channels.cache.get(config.logChannelId);
        if (!logChannel) return;

        try {
            const embed = new EmbedBuilder()
                .setTimestamp()
                .setFooter({ text: 'Ticket System Logs' });

            switch (actionType) {
                case 'TICKET_CREATED':
                    embed
                        .setTitle('🎫 Ticket Created')
                        .setDescription(`A new ticket has been created`)
                        .addFields([
                            { name: 'User', value: `${user.tag} (${user.id})`, inline: true },
                            { name: 'Category', value: `${details.categoryEmoji} ${details.category}`, inline: true },
                            { name: 'Channel', value: `<#${details.channelId}>`, inline: true },
                            { name: 'Ticket ID', value: details.ticketId, inline: true },
                            { name: 'Description', value: details.description || 'No description provided', inline: false }
                        ])
                        .setColor(config.colors.success);
                    break;

                case 'TICKET_CLOSED':
                    embed
                        .setTitle('🔒 Ticket Closed')
                        .setDescription(`A ticket has been closed`)
                        .addFields([
                            { name: 'Closed By', value: `${user.tag} (${user.id})`, inline: true },
                            { name: 'Category', value: `${details.categoryEmoji} ${details.category}`, inline: true },
                            { name: 'Channel', value: `<#${details.channelId}>`, inline: true },
                            { name: 'Ticket ID', value: details.ticketId, inline: true },
                            { name: 'Creator', value: `<@${details.creatorId}>`, inline: true },
                            { name: 'Reason', value: details.reason || 'No reason provided', inline: false }
                        ])
                        .setColor(config.colors.error);
                    break;

                case 'TICKET_CLAIMED':
                    embed
                        .setTitle('👤 Ticket Claimed')
                        .setDescription(`A ticket has been claimed by staff`)
                        .addFields([
                            { name: 'Claimed By', value: `${user.tag} (${user.id})`, inline: true },
                            { name: 'Category', value: `${details.categoryEmoji} ${details.category}`, inline: true },
                            { name: 'Channel', value: `<#${details.channelId}>`, inline: true },
                            { name: 'Ticket ID', value: details.ticketId, inline: true },
                            { name: 'Creator', value: `<@${details.creatorId}>`, inline: true }
                        ])
                        .setColor(config.colors.info);
                    break;

                case 'TICKET_REOPENED':
                    embed
                        .setTitle('🔓 Ticket Reopened')
                        .setDescription(`A ticket has been reopened`)
                        .addFields([
                            { name: 'Reopened By', value: `${user.tag} (${user.id})`, inline: true },
                            { name: 'Category', value: `${details.categoryEmoji} ${details.category}`, inline: true },
                            { name: 'Channel', value: `<#${details.channelId}>`, inline: true },
                            { name: 'Ticket ID', value: details.ticketId, inline: true },
                            { name: 'Creator', value: `<@${details.creatorId}>`, inline: true }
                        ])
                        .setColor(config.colors.warning);
                    break;

                case 'TICKET_DELETED':
                    embed
                        .setTitle('🗑️ Ticket Deleted')
                        .setDescription(`A ticket has been permanently deleted`)
                        .addFields([
                            { name: 'Deleted By', value: `${user.tag} (${user.id})`, inline: true },
                            { name: 'Category', value: `${details.categoryEmoji} ${details.category}`, inline: true },
                            { name: 'Ticket ID', value: details.ticketId, inline: true },
                            { name: 'Creator', value: `<@${details.creatorId}>`, inline: true },
                            { name: 'Channel Name', value: details.channelName, inline: true }
                        ])
                        .setColor('#6d0605');
                    break;

                case 'TRANSCRIPT_GENERATED':
                    embed
                        .setTitle('📄 Transcript Generated')
                        .setDescription(`A ticket transcript has been generated`)
                        .addFields([
                            { name: 'Generated By', value: `${user.tag} (${user.id})`, inline: true },
                            { name: 'Category', value: `${details.categoryEmoji} ${details.category}`, inline: true },
                            { name: 'Channel', value: `<#${details.channelId}>`, inline: true },
                            { name: 'Ticket ID', value: details.ticketId, inline: true },
                            { name: 'Creator', value: `<@${details.creatorId}>`, inline: true }
                        ])
                        .setColor(config.colors.primary);
                    break;

                case 'USER_ADDED':
                    embed
                        .setTitle('➕ User Added to Ticket')
                        .setDescription(`A user has been added to a ticket`)
                        .addFields([
                            { name: 'Added By', value: `${user.tag} (${user.id})`, inline: true },
                            { name: 'User Added', value: `<@${details.addedUserId}>`, inline: true },
                            { name: 'Channel', value: `<#${details.channelId}>`, inline: true },
                            { name: 'Ticket ID', value: details.ticketId, inline: true }
                        ])
                        .setColor(config.colors.success);
                    break;

                case 'USER_REMOVED':
                    embed
                        .setTitle('➖ User Removed from Ticket')
                        .setDescription(`A user has been removed from a ticket`)
                        .addFields([
                            { name: 'Removed By', value: `${user.tag} (${user.id})`, inline: true },
                            { name: 'User Removed', value: `<@${details.removedUserId}>`, inline: true },
                            { name: 'Channel', value: `<#${details.channelId}>`, inline: true },
                            { name: 'Ticket ID', value: details.ticketId, inline: true }
                        ])
                        .setColor(config.colors.warning);
                    break;

                default:
                    return; // Unknown action type
            }

            await logChannel.send({ embeds: [embed] });
        } catch (error) {
            console.error('Failed to send log message:', error);
        }
    }
};