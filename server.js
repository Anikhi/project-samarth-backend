require('dotenv').config();
const express = require('express');
const cors = require('cors');

const qaRoutes = require('./src/routes/qaRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Logging
app.use((req, res, next) => {
    console.log(`${req.method} ${req.path}`);
    next();
});

// Health check
app.get('/health', (req, res) => {
    res.json({ 
        status: 'ok', 
        timestamp: new Date().toISOString() 
    });
});

// Routes
app.use('/api/qa', qaRoutes);

// Root
app.get('/', (req, res) => {
    res.json({
        message: 'Project Samarth - Intelligent Q&A System',
        version: '1.0.0',
        endpoints: {
            health: '/health',
            ask: 'POST /api/qa/ask',
            history: 'GET /api/qa/history'
        }
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});