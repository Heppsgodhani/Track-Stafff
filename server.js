const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const connectDB = require('./server/config/db');
const { seedDatabaseIfEmpty } = require('./server/config/seedData');

const authRoutes = require('./server/routes/authRoutes');
const teamRoutes = require('./server/routes/teamRoutes');
const timeLogRoutes = require('./server/routes/timeLogRoutes');
const salaryRoutes = require('./server/routes/salaryRoutes');
const leaveRoutes = require('./server/routes/leaveRoutes');
const attendanceRoutes = require('./server/routes/attendanceRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/timelogs', timeLogRoutes);
app.use('/api/salaries', salaryRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/attendance', attendanceRoutes);

// Serve static images from /img if needed
app.use('/img', express.static(path.join(__dirname, 'img')));

// Serve built React frontend if client/dist exists
const clientDistPath = path.join(__dirname, 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(clientDistPath, 'index.html'));
    }
    next();
  });
}

app.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  const connected = await connectDB();
  if (connected) {
    await seedDatabaseIfEmpty();
  }
});
