const supabase = require('../db/supabase');
const bcrypt = require('bcryptjs');

module.exports = {
    async updateUser(req, res) {
        const userId = req.userId;
        const { name, email, password } = req.body;
        try {
            const updates = {};
            if (name !== undefined) updates.name = name;
            if (email !== undefined) updates.email = email;
            if (password) updates.password = await bcrypt.hash(password, 10);

            const { data, error } = await supabase
                .from('users')
                .update(updates)
                .eq('id', userId)
                .select('id, name, email')
                .maybeSingle();

            if (error) throw error;
            if (!data) return res.status(404).json({ error: "User not found." });
            res.json({ message: "Profile updated.", user: data });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async deleteUser(req, res) {
        const userId = req.userId;
        try {
            await supabase.from('todos').delete().eq('user_id', userId);
            await supabase.from('workspaces').delete().eq('user_id', userId);
            await supabase.from('users').delete().eq('id', userId);
            res.json({ message: "Account and all data deleted." });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    }
};
