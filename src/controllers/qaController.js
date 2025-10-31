const simpleQueryOrchestrator = require('../services/simpleQueryOrchestrator');

class QAController {
    async askQuestion(req, res) {
        try {
            const { question } = req.body;
            
            if (!question || question.trim().length === 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Question is required'
                });
            }
            
            const result = await simpleQueryOrchestrator.processQuestion(question);
            
            res.json({
                success: true,
                ...result
            });
            
        } catch (error) {
            console.error('Error:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to process question',
                message: error.message
            });
        }
    }
    
    async getQueryHistory(req, res) {
        try {
            const db = require('../config/database');
            const result = await db.query(
                'SELECT * FROM query_history ORDER BY created_at DESC LIMIT 10'
            );
            
            res.json({
                success: true,
                history: result.rows
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                error: 'Failed to fetch history'
            });
        }
    }
}

module.exports = new QAController();
