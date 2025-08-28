const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('../config/config.js');

// Load category data
let categoriesData = {};
const categoriesFilePath = path.join(__dirname, '../data/categories.json');

function loadCategoryData() {
    try {
        if (fs.existsSync(categoriesFilePath)) {
            const data = fs.readFileSync(categoriesFilePath, 'utf8');
            categoriesData = JSON.parse(data);
        }
    } catch (error) {
        console.error('Failed to load category data:', error);
        categoriesData = {};
    }
}

function saveCategoryData() {
    try {
        const dir = path.dirname(categoriesFilePath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(categoriesFilePath, JSON.stringify(categoriesData, null, 2));
    } catch (error) {
        console.error('Failed to save category data:', error);
    }
}

// Load data on startup
loadCategoryData();

module.exports = {
    async addCategory(interaction) {
        // Check permissions
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: '❌ You need Administrator permission to manage categories!',
                flags: 64
            });
        }

        const name = interaction.options.getString('name');
        const description = interaction.options.getString('description');
        const staffRole = interaction.options.getRole('staff-role');
        const emoji = interaction.options.getString('emoji') || '🎫';

        // Check if category already exists
        if (categoriesData[name.toLowerCase()]) {
            return interaction.reply({
                content: '❌ A category with this name already exists!',
                flags: 64
            });
        }

        // Add category
        categoriesData[name.toLowerCase()] = {
            name: name,
            description: description,
            staffRoleIds: [staffRole.id], // Now an array to support multiple roles
            staffRoleNames: [staffRole.name], // Keep track of names for display
            emoji: emoji,
            createdAt: new Date().toISOString(),
            createdBy: interaction.user.id
        };

        saveCategoryData();

        const embed = new EmbedBuilder()
            .setTitle('✅ Category Added')
            .setDescription(`Category **${name}** has been added successfully!`)
            .addFields([
                { name: 'Description', value: description, inline: false },
                { name: 'Staff Roles', value: `<@&${staffRole.id}>`, inline: true },
                { name: 'Emoji', value: emoji, inline: true }
            ])
            .setColor(config.colors.success)
            .setTimestamp();

        await interaction.reply({ embeds: [embed], flags: 64 });
    },

    async addStaffRole(interaction) {
        // Check permissions
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: '❌ You need Administrator permission to manage categories!',
                flags: 64
            });
        }

        const categoryName = interaction.options.getString('category');
        const staffRole = interaction.options.getRole('staff-role');

        // Check if category exists
        const category = categoriesData[categoryName.toLowerCase()];
        if (!category) {
            return interaction.reply({
                content: '❌ Category not found!',
                flags: 64
            });
        }

        // Check if role is already added
        if (category.staffRoleIds.includes(staffRole.id)) {
            return interaction.reply({
                content: '❌ This role is already assigned to this category!',
                flags: 64
            });
        }

        // Add staff role
        category.staffRoleIds.push(staffRole.id);
        category.staffRoleNames.push(staffRole.name);
        
        saveCategoryData();

        const embed = new EmbedBuilder()
            .setTitle('✅ Staff Role Added')
            .setDescription(`Staff role **${staffRole.name}** has been added to category **${category.name}**!`)
            .addFields([
                { name: 'Category', value: `${category.emoji} ${category.name}`, inline: true },
                { name: 'All Staff Roles', value: category.staffRoleIds.map(id => `<@&${id}>`).join('\n'), inline: true }
            ])
            .setColor(config.colors.success)
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },

    async removeStaffRole(interaction) {
        // Check permissions
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: '❌ You need Administrator permission to manage categories!',
                flags: 64
            });
        }

        const categoryName = interaction.options.getString('category');
        const staffRole = interaction.options.getRole('staff-role');

        // Check if category exists
        const category = categoriesData[categoryName.toLowerCase()];
        if (!category) {
            return interaction.reply({
                content: '❌ Category not found!',
                flags: 64
            });
        }

        // Check if role exists in category
        const roleIndex = category.staffRoleIds.indexOf(staffRole.id);
        if (roleIndex === -1) {
            return interaction.reply({
                content: '❌ This role is not assigned to this category!',
                flags: 64
            });
        }

        // Don't allow removing the last staff role
        if (category.staffRoleIds.length === 1) {
            return interaction.reply({
                content: '❌ Cannot remove the last staff role! Categories must have at least one staff role.',
                flags: 64
            });
        }

        // Remove staff role
        category.staffRoleIds.splice(roleIndex, 1);
        category.staffRoleNames.splice(roleIndex, 1);
        
        saveCategoryData();

        const embed = new EmbedBuilder()
            .setTitle('✅ Staff Role Removed')
            .setDescription(`Staff role **${staffRole.name}** has been removed from category **${category.name}**!`)
            .addFields([
                { name: 'Category', value: `${category.emoji} ${category.name}`, inline: true },
                { name: 'Remaining Staff Roles', value: category.staffRoleIds.map(id => `<@&${id}>`).join('\n') || 'None', inline: true }
            ])
            .setColor(config.colors.success)
            .setTimestamp();

        await interaction.reply({ embeds: [embed] });
    },

    async removeCategory(interaction) {
        // Check permissions
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({
                content: '❌ You need Administrator permission to manage categories!',
                flags: 64
            });
        }

        const name = interaction.options.getString('name');

        // Check if category exists
        if (!categoriesData[name.toLowerCase()]) {
            return interaction.reply({
                content: '❌ Category not found!',
                flags: 64
            });
        }

        // Remove category
        delete categoriesData[name.toLowerCase()];
        saveCategoryData();

        const embed = new EmbedBuilder()
            .setTitle('✅ Category Removed')
            .setDescription(`Category **${name}** has been removed successfully!`)
            .setColor(config.colors.success)
            .setTimestamp();

        await interaction.reply({ embeds: [embed], flags: 64 });
    },

    async listCategories(interaction) {
        const categories = Object.values(categoriesData);

        if (categories.length === 0) {
            return interaction.reply({
                content: '❌ No categories have been created yet! Use `/ticket category add` to create one.',
                flags: 64
            });
        }

        const embed = new EmbedBuilder()
            .setTitle('🎫 Ticket Categories')
            .setDescription('Here are all available ticket categories:')
            .setColor(config.colors.primary)
            .setTimestamp();

        categories.forEach(category => {
            // Handle both old format (staffRoleId) and new format (staffRoleIds)
            const staffRoles = category.staffRoleIds ? 
                category.staffRoleIds.map(id => `<@&${id}>`).join(', ') : 
                `<@&${category.staffRoleId}>`;
                
            embed.addFields([{
                name: `${category.emoji} ${category.name}`,
                value: `**Description:** ${category.description}\n**Staff Roles:** ${staffRoles}`,
                inline: false
            }]);
        });

        await interaction.reply({ embeds: [embed], flags: 64 });
    },

    getCategories() {
        return Object.values(categoriesData);
    },

    getCategoryByName(name) {
        return categoriesData[name.toLowerCase()] || null;
    },

    // Helper function to check if user has any staff role for a category
    hasStaffRole(interaction, category) {
        if (!category) return false;
        
        // Handle both old format (staffRoleId) and new format (staffRoleIds)
        const staffRoleIds = category.staffRoleIds || [category.staffRoleId];
        
        return staffRoleIds.some(roleId => interaction.member.roles.cache.has(roleId));
    },

    // Helper function to get all staff role IDs for a category
    getStaffRoleIds(category) {
        if (!category) return [];
        
        // Handle both old format (staffRoleId) and new format (staffRoleIds)
        return category.staffRoleIds || [category.staffRoleId];
    }
};