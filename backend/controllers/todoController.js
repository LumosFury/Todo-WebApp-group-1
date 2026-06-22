const supabase = require('../db/supabase');
const bcrypt = require('bcryptjs');
const { generateToken } = require('../middleware/auth');

module.exports = {
    async signUp(req, res) {
        const { name, email, password } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ error: "All fields are required." });
        }
        try {
            const { data: existing } = await supabase.from('users').select('id').eq('email', email).maybeSingle();
            if (existing) {
                return res.status(400).json({ error: "Email is already registered." });
            }

            const hashedPassword = await bcrypt.hash(password, 10);

            const { data: user, error } = await supabase
                .from('users')
                .insert({ name, email, password: hashedPassword })
                .select('id, name, email')
                .single();

            if (error) throw error;

            await supabase.from('workspaces').insert({
                id: `personal-${user.id}`,
                name: 'Personal',
                color: '#943700',
                icon: 'person',
                user_id: user.id
            });

            const token = generateToken(user.id);

            res.status(201).json({ message: "Registration successful!", user, token });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async login(req, res) {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required." });
        }
        try {
            const { data: user, error } = await supabase
                .from('users')
                .select('id, name, email, password')
                .eq('email', email)
                .maybeSingle();

            if (error) throw error;
            if (!user) {
                return res.status(401).json({ error: "Invalid email or password." });
            }

            const valid = await bcrypt.compare(password, user.password);
            if (!valid) {
                return res.status(401).json({ error: "Invalid email or password." });
            }

            const token = generateToken(user.id);
            delete user.password;

            res.json({ message: "Login successful!", user, token });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async getAllTodos(req, res) {
        const userId = req.userId;
        try {
            const { data, error } = await supabase
                .from('todos')
                .select('id, title, workspace, status, priority, due_date, archived')
                .eq('user_id', userId)
                .order('created_at', { ascending: true });

            if (error) throw error;
            const mapped = (data || []).map(t => ({ ...t, dueDate: t.due_date }));
            res.json(mapped);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async createTodo(req, res) {
        const userId = req.userId;
        const { title, workspace, priority, dueDate } = req.body;
        try {
            const { data, error } = await supabase
                .from('todos')
                .insert({ title, workspace, priority: priority || 'low', due_date: dueDate || null, user_id: userId })
                .select('id, title, workspace, status, priority, due_date, archived')
                .single();

            if (error) throw error;
            res.status(201).json({ ...data, dueDate: data.due_date });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async updateTodo(req, res) {
        const userId = req.userId;
        const { id } = req.params;
        const { title, workspace, priority, status, archived } = req.body;
        try {
            const updateFields = {};
            if (title !== undefined) updateFields.title = title;
            if (workspace !== undefined) updateFields.workspace = workspace;
            if (priority !== undefined) updateFields.priority = priority;
            if (status !== undefined) updateFields.status = status;
            if (archived !== undefined) updateFields.archived = archived;

            const { data, error } = await supabase
                .from('todos')
                .update(updateFields)
                .eq('id', id)
                .eq('user_id', userId)
                .select('id, title, workspace, status, priority, due_date, archived')
                .single();

            if (error) throw error;
            if (!data) return res.status(404).json({ error: "Todo not found." });
            res.json({ ...data, dueDate: data.due_date });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async deleteTodo(req, res) {
        const userId = req.userId;
        const { id } = req.params;
        try {
            const { error } = await supabase.from('todos').delete().eq('id', id).eq('user_id', userId);
            if (error) throw error;
            res.json({ message: "Todo deleted.", id: parseInt(id) });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async getAllWorkspaces(req, res) {
        const userId = req.userId;
        try {
            const { data, error } = await supabase
                .from('workspaces')
                .select('id, name, color, icon')
                .eq('user_id', userId)
                .order('created_at', { ascending: true });

            if (error) throw error;
            res.json(data || []);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async createWorkspace(req, res) {
        const userId = req.userId;
        const { id, name, color, icon } = req.body;
        try {
            const userSpecificId = `${id}-${userId}`;
            const { data, error } = await supabase
                .from('workspaces')
                .insert({ id: userSpecificId, name, color, icon, user_id: userId })
                .select('id, name, color, icon')
                .single();

            if (error) throw error;
            res.status(201).json(data);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async updateWorkspace(req, res) {
        const userId = req.userId;
        const { id } = req.params;
        const { name } = req.body;
        try {
            const { data, error } = await supabase
                .from('workspaces')
                .update({ name })
                .eq('id', id)
                .eq('user_id', userId)
                .select('id, name, color, icon')
                .single();

            if (error) throw error;
            if (!data) return res.status(404).json({ error: "Workspace not found." });
            res.json(data);
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    },

    async deleteWorkspace(req, res) {
        const userId = req.userId;
        const { id } = req.params;
        try {
            const fallbackWorkspaceId = `personal-${userId}`;
            await supabase.from('todos').update({ workspace: fallbackWorkspaceId }).eq('workspace', id).eq('user_id', userId);
            const { error } = await supabase.from('workspaces').delete().eq('id', id).eq('user_id', userId);
            if (error) throw error;
            res.json({ message: "Workspace deleted.", id });
        } catch (err) {
            res.status(500).json({ error: err.message });
        }
    }
};
