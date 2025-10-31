const express = require('express');
const router = express.Router();
const qaController = require('../controllers/qaController');

// Ask a question
router.post('/ask', qaController.askQuestion);

// Get query history
router.get('/history', qaController.getQueryHistory);

module.exports = router;