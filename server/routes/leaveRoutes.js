const express = require('express');
const LeaveRequest = require('../models/LeaveRequest');
const User = require('../models/User');

const router = express.Router();

// GET all leave requests (optionally filtered by userEmail or companyEmail)
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.userEmail) {
      filter.userEmail = req.query.userEmail.trim().toLowerCase();
    } else if (req.query.companyEmail) {
      const companyEmail = req.query.companyEmail.trim().toLowerCase();
      filter.$or = [{ companyEmail }, { companyEmail: '' }, { companyEmail: { $exists: false } }];
    }
    const leaves = await LeaveRequest.find(filter).sort({ createdAt: -1 });
    res.json(leaves);
  } catch (err) {
    console.error('GET /api/leaves error:', err);
    res.status(500).json({ message: 'Error fetching leave requests' });
  }
});

// POST create leave request
router.post('/', async (req, res) => {
  try {
    const { userEmail, userName, companyEmail, type, from, to, reason } = req.body;
    if (!type || !from || !to || !reason) {
      return res.status(400).json({ message: 'All leave fields are required.' });
    }

    const normalizedUserEmail = (userEmail || '').trim().toLowerCase();
    let resolvedCompanyEmail = (companyEmail || '').trim().toLowerCase();
    if (!resolvedCompanyEmail && normalizedUserEmail) {
      const userDoc = await User.findOne({ email: normalizedUserEmail }).select('companyEmail').lean();
      if (userDoc?.companyEmail) {
        resolvedCompanyEmail = userDoc.companyEmail.trim().toLowerCase();
      }
    }

    const leave = new LeaveRequest({
      userEmail: normalizedUserEmail,
      userName: userName || '',
      companyEmail: resolvedCompanyEmail,
      type,
      from,
      to,
      reason,
      status: 'Pending'
    });

    await leave.save();
    res.status(201).json(leave);
  } catch (err) {
    console.error('POST /api/leaves error:', err);
    res.status(500).json({ message: 'Error applying for leave' });
  }
});

// PATCH update leave status
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid leave status' });
    }
    const updated = await LeaveRequest.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Leave request not found' });
    }
    res.json(updated);
  } catch (err) {
    console.error('PATCH /api/leaves/:id/status error:', err);
    res.status(500).json({ message: 'Error updating leave status' });
  }
});

// DELETE leave request
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await LeaveRequest.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Leave request not found' });
    }
    res.json({ message: 'Leave request deleted' });
  } catch (err) {
    console.error('DELETE /api/leaves/:id error:', err);
    res.status(500).json({ message: 'Error deleting leave request' });
  }
});

module.exports = router;
