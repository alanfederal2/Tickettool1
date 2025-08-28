const fs = require('fs');
const path = require('path');

module.exports = {
    async generateTranscript(channel, ticketData) {
        try {
            // Fetch all messages from the channel
            const messages = [];
            let lastId;

            while (true) {
                const options = { limit: 100 };
                if (lastId) {
                    options.before = lastId;
                }

                const batch = await channel.messages.fetch(options);
                if (batch.size === 0) break;

                messages.push(...batch.values());
                lastId = batch.last().id;
            }

            // Sort messages by creation time (oldest first)
            messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

            // Generate HTML content
            const html = this.generateHTML(messages, ticketData, channel);

            // Ensure transcripts directory exists
            const transcriptsDir = path.join(__dirname, '../transcripts');
            if (!fs.existsSync(transcriptsDir)) {
                fs.mkdirSync(transcriptsDir, { recursive: true });
            }

            // Save transcript file
            const filename = `ticket-${ticketData.id}-${Date.now()}.html`;
            const filepath = path.join(transcriptsDir, filename);
            
            fs.writeFileSync(filepath, html, 'utf8');
            
            return filepath;

        } catch (error) {
            console.error('Error generating transcript:', error);
            throw error;
        }
    },

    generateHTML(messages, ticketData, channel) {
        const formatDate = (timestamp) => {
            return new Date(timestamp).toLocaleString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                timeZoneName: 'short'
            });
        };

        const escapeHtml = (text) => {
            if (!text || typeof text !== 'string') return '';
            return text
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        };

        const formatContent = (content) => {
            if (!content) return '<em>No content</em>';
            
            // Basic Discord formatting
            content = escapeHtml(content);
            
            // Bold
            content = content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            
            // Italic
            content = content.replace(/\*(.*?)\*/g, '<em>$1</em>');
            
            // Code blocks
            content = content.replace(/```([\s\S]*?)```/g, '<pre><code>$1</code></pre>');
            
            // Inline code
            content = content.replace(/`(.*?)`/g, '<code>$1</code>');
            
            // Line breaks
            content = content.replace(/\n/g, '<br>');
            
            return content;
        };

        const messagesHtml = messages.map(message => {
            const attachments = message.attachments.size > 0 
                ? message.attachments.map(att => 
                    `<div class="attachment">
                        <span class="attachment-icon">📎</span>
                        <a href="${att.url}" target="_blank">${escapeHtml(att.name)}</a>
                        <span class="attachment-size">(${(att.size / 1024).toFixed(1)} KB)</span>
                    </div>`
                ).join('')
                : '';

            const embeds = message.embeds.length > 0
                ? message.embeds.map(embed => 
                    `<div class="embed" style="border-left: 4px solid ${embed.color ? `#${embed.color.toString(16).padStart(6, '0')}` : '#7289da'};">
                        ${embed.title ? `<div class="embed-title">${escapeHtml(embed.title)}</div>` : ''}
                        ${embed.description ? `<div class="embed-description">${formatContent(embed.description)}</div>` : ''}
                        ${embed.fields && embed.fields.length > 0 ? 
                            embed.fields.map(field => 
                                `<div class="embed-field">
                                    <div class="embed-field-name">${escapeHtml(field.name)}</div>
                                    <div class="embed-field-value">${formatContent(field.value)}</div>
                                </div>`
                            ).join('') : ''}
                    </div>`
                ).join('')
                : '';

            return `
                <div class="message">
                    <div class="message-header">
                        <img src="${message.author.displayAvatarURL()}" alt="${escapeHtml(message.author.tag)}" class="avatar">
                        <span class="username" style="color: ${message.member?.displayHexColor || '#ffffff'}">
                            ${escapeHtml(message.author.tag)}
                        </span>
                        <span class="timestamp">${formatDate(message.createdTimestamp)}</span>
                    </div>
                    <div class="message-content">
                        ${formatContent(message.content)}
                        ${attachments}
                        ${embeds}
                    </div>
                </div>
            `;
        }).join('');

        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Ticket Transcript - ${escapeHtml(ticketData.id)}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background-color: #36393f;
            color: #dcddde;
            line-height: 1.6;
        }

        .container {
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
        }

        .header {
            background-color: #2f3136;
            padding: 20px;
            border-radius: 8px;
            margin-bottom: 20px;
            border-left: 4px solid #7289da;
        }

        .header h1 {
            color: #ffffff;
            font-size: 24px;
            margin-bottom: 10px;
        }

        .header-info {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
            gap: 15px;
            margin-top: 15px;
        }

        .info-item {
            background-color: #40444b;
            padding: 10px;
            border-radius: 4px;
        }

        .info-label {
            font-weight: bold;
            color: #7289da;
            font-size: 12px;
            text-transform: uppercase;
            margin-bottom: 5px;
        }

        .messages {
            background-color: #2f3136;
            border-radius: 8px;
            padding: 20px;
        }

        .message {
            margin-bottom: 20px;
            padding: 10px;
            border-radius: 4px;
            transition: background-color 0.2s;
        }

        .message:hover {
            background-color: #32353b;
        }

        .message-header {
            display: flex;
            align-items: center;
            margin-bottom: 8px;
        }

        .avatar {
            width: 40px;
            height: 40px;
            border-radius: 50%;
            margin-right: 12px;
        }

        .username {
            font-weight: bold;
            margin-right: 8px;
        }

        .timestamp {
            color: #72767d;
            font-size: 12px;
        }

        .message-content {
            margin-left: 52px;
            word-wrap: break-word;
        }

        .attachment {
            background-color: #40444b;
            padding: 10px;
            border-radius: 4px;
            margin: 8px 0;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .attachment-icon {
            font-size: 16px;
        }

        .attachment a {
            color: #00b0f4;
            text-decoration: none;
        }

        .attachment a:hover {
            text-decoration: underline;
        }

        .attachment-size {
            color: #72767d;
            font-size: 12px;
        }

        .embed {
            background-color: #2f3136;
            margin: 8px 0;
            padding: 16px;
            border-radius: 4px;
            max-width: 520px;
        }

        .embed-title {
            font-weight: bold;
            margin-bottom: 8px;
            color: #ffffff;
        }

        .embed-description {
            margin-bottom: 8px;
        }

        .embed-field {
            margin-bottom: 8px;
        }

        .embed-field-name {
            font-weight: bold;
            font-size: 14px;
            margin-bottom: 4px;
        }

        .embed-field-value {
            font-size: 14px;
        }

        code {
            background-color: #2f3136;
            padding: 2px 4px;
            border-radius: 3px;
            font-family: 'Courier New', monospace;
            font-size: 85%;
        }

        pre {
            background-color: #2f3136;
            padding: 8px;
            border-radius: 4px;
            overflow-x: auto;
            margin: 8px 0;
        }

        pre code {
            background: none;
            padding: 0;
        }

        strong {
            font-weight: bold;
        }

        em {
            font-style: italic;
        }

        .footer {
            text-align: center;
            margin-top: 30px;
            padding: 20px;
            color: #72767d;
            font-size: 14px;
        }

        @media (max-width: 768px) {
            .container {
                padding: 10px;
            }
            
            .header-info {
                grid-template-columns: 1fr;
            }
            
            .message-content {
                margin-left: 0;
                margin-top: 8px;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🎫 Ticket Transcript</h1>
            <p>Professional Discord Ticket System</p>
            
            <div class="header-info">
                <div class="info-item">
                    <div class="info-label">Ticket ID</div>
                    <div>${escapeHtml(ticketData.id)}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Channel</div>
                    <div>#${escapeHtml(channel.name)}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Creator</div>
                    <div>${escapeHtml(ticketData.username)}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Created</div>
                    <div>${formatDate(new Date(ticketData.createdAt))}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Status</div>
                    <div>${escapeHtml(ticketData.status)}</div>
                </div>
                <div class="info-item">
                    <div class="info-label">Description</div>
                    <div>${escapeHtml(ticketData.description || ticketData.reason || 'No description provided')}</div>
                </div>
            </div>
        </div>

        <div class="messages">
            ${messagesHtml}
        </div>

        <div class="footer">
            <p>Transcript generated on ${formatDate(Date.now())}</p>
            <p>Total messages: ${messages.length}</p>
        </div>
    </div>
</body>
</html>
        `;
    }
};
