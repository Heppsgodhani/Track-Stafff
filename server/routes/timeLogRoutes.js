const express = require('express');
const TimeLog = require('../models/TimeLog');
const User = require('../models/User');
const { DEFAULT_TIME_LOGS } = require('../config/seedData');

const router = express.Router();

// GET all time logs (optionally scoped by companyEmail)
router.get('/', async (req, res) => {
  try {
    const companyEmail = (req.query.companyEmail || '').trim().toLowerCase();
    const totalCount = await TimeLog.countDocuments();
    if (totalCount === 0) {
      await TimeLog.insertMany(DEFAULT_TIME_LOGS);
    }

    const filter = companyEmail
      ? { $or: [{ companyEmail }, { companyEmail: '' }, { companyEmail: { $exists: false } }] }
      : {};
    const logs = await TimeLog.find(filter).sort({ date: -1, createdAt: -1 });
    res.json(logs);
  } catch (err) {
    console.error('GET /api/timelogs error:', err);
    res.status(500).json({ message: 'Error fetching time logs' });
  }
});

// POST create a time log
router.post('/', async (req, res) => {
  try {
    const data = req.body;
    if (!data.date || !data.project || !data.task) {
      return res.status(400).json({ message: 'Date, project, and task are required.' });
    }

    const normalizedUserEmail = (data.userEmail || '').trim().toLowerCase();
    let resolvedCompanyEmail = (data.companyEmail || '').trim().toLowerCase();
    if (!resolvedCompanyEmail && normalizedUserEmail) {
      const userDoc = await User.findOne({ email: normalizedUserEmail }).select('companyEmail').lean();
      if (userDoc?.companyEmail) {
        resolvedCompanyEmail = userDoc.companyEmail.trim().toLowerCase();
      }
    }

    const newLog = new TimeLog({
      id: data.id || `TL-${Date.now().toString().slice(-4)}`,
      userEmail: normalizedUserEmail,
      companyEmail: resolvedCompanyEmail,
      date: data.date,
      project: data.project,
      task: data.task,
      category: data.category || 'Development',
      startTime: data.startTime || '',
      endTime: data.endTime || '',
      durationMinutes: Number(data.durationMinutes) || 0,
      breakMinutes: Number(data.breakMinutes) || 0,
      billable: data.billable !== undefined ? Boolean(data.billable) : true,
      notes: data.notes || 'Work session logged manually.'
    });

    await newLog.save();
    res.status(201).json(newLog);
  } catch (err) {
    console.error('POST /api/timelogs error:', err);
    res.status(500).json({ message: 'Error creating time log' });
  }
});

// DELETE a time log
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await TimeLog.findOneAndDelete({ id });
    if (!deleted) {
      return res.status(404).json({ message: 'Time log not found' });
    }
    res.json({ message: 'Time log removed', id });
  } catch (err) {
    console.error('DELETE /api/timelogs/:id error:', err);
    res.status(500).json({ message: 'Error deleting time log' });
  }
});

module.exports = router;
