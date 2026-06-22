const express = require('express');
const cors = require('cors');
const todoRoutes = require('./routes/todoRoutes');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// Main API routes hookup
app.use('/api', todoRoutes);

app.get('/health', (req, res) => {
    res.status(200).json({ status: "healthy", timestamp: new Date() });
});

app.listen(PORT, () => {
    console.log(`🚀 Todo Backend Server running on http://localhost:${PORT}`);
});