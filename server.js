require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS for external client applications
app.use(cors());

// Parse JSON payload
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files (test dashboard)
app.use(express.static(path.join(__dirname, 'public')));

// Mount API endpoints
app.use('/api', apiRoutes);

// Root route redirects to test UI dashboard
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Express HTTP Server
app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🚀 Gemma AI REST API Server running on port ${PORT}`);
  console.log(`🔗 API Base URL:  http://localhost:${PORT}/api`);
  console.log(`💬 Ask Endpoint:  POST http://localhost:${PORT}/api/ask`);
  console.log(`💬 Chat Endpoint: POST http://localhost:${PORT}/api/chat`);
  console.log(`🩺 Health Status: GET  http://localhost:${PORT}/api/health`);
  console.log(`💻 Web Dashboard: http://localhost:${PORT}`);
  console.log(`==================================================`);
});
