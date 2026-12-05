const express = require('express');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const TeamMember = require('../models/TeamMember');

const router = express.Router();

// GET all registered employee accounts + team members (for Admin live status & dropdowns)
router.get('/employees', async (req, res) => {
  try {
    const filterCompanyEmail = (req.query.companyEmail || '').trim().toLowerCase();
    const [users, members] = await Promise.all([
      User.find({ accountType: 'employee' })
        .select('email fullname name department role employeeId mobile status location companyEmail')
        .lean(),
      TeamMember.find()
        .select('email name department role id phone status location avatar avatarColor companyEmail')
        .lean()
    ]);

    const byEmail = new Map();

    members.forEach((m) => {
      if (!m.email) return;
      const email = m.email.trim().toLowerCase();
      byEmail.set(email, {
        email,
        employeeId: m.id || '',
        name: m.name || email.split('@')[0],
        department: m.department || 'General',
        role: m.role || 'Employee',
        phone: m.phone || '',
        location: m.location || '',
        companyEmail: (m.companyEmail || '').trim().toLowerCase(),
        status: (m.status || 'active').toLowerCase()
      });
    });

    users.forEach((u) => {
      if (!u.email) return;
      const email = u.email.trim().toLowerCase();
      const existing = byEmail.get(email) || {};
      byEmail.set(email, {
        email,
        employeeId: u.employeeId || existing.employeeId || '',
        name: u.fullname || u.name || existing.name || email.split('@')[0],
        department: u.department || existing.department || 'General',
        role: u.role || existing.role || 'Employee',
        phone: u.mobile || existing.phone || '',
        location: u.location || existing.location || '',
        companyEmail: (u.companyEmail || existing.companyEmail || '').trim().toLowerCase(),
        status: (u.status || existing.status || 'active').toLowerCase()
      });
    });

    let list = Array.from(byEmail.values());
    if (filterCompanyEmail) {
      list = list.filter((emp) => !emp.companyEmail || emp.companyEmail === filterCompanyEmail);
    }

    res.json(list);
  } catch (err) {
    console.error('GET /api/attendance/employees error:', err);
    res.status(500).json({ message: 'Error fetching employees' });
  }
});

// GET all employees' attendance records (for Admin Dashboard calendar)
router.get('/all', async (req, res) => {
  try {
    const filterCompanyEmail = (req.query.companyEmail || '').trim().toLowerCase();
    const [records, users, members] = await Promise.all([
      Attendance.find().sort({ date: -1, updatedAt: -1 }).lean(),
      User.find().select('email fullname name department role employeeId accountType companyEmail').lean(),
      TeamMember.find().select('email name department role id avatar avatarColor companyEmail').lean()
    ]);

    const profileByEmail = new Map();

    users.forEach((u) => {
      if (!u.email) return;
      const key = u.email.trim().toLowerCase();
      profileByEmail.set(key, {
        employeeName: u.fullname || u.name || key.split('@')[0],
        department: u.department || 'General',
        role: u.role || 'Employee',
        employeeId: u.employeeId || '',
        companyEmail: (u.companyEmail || '').trim().toLowerCase(),
        avatar: '',
        avatarColor: '#452d73'
      });
    });

    members.forEach((m) => {
      if (!m.email) return;
      const key = m.email.trim().toLowerCase();
      const existing = profileByEmail.get(key) || {};
      profileByEmail.set(key, {
        employeeName: m.name || existing.employeeName || key.split('@')[0],
        department: m.department || existing.department || 'General',
        role: m.role || existing.role || 'Employee',
        employeeId: m.id || existing.employeeId || '',
        companyEmail: (m.companyEmail || existing.companyEmail || '').trim().toLowerCase(),
        avatar: m.avatar || existing.avatar || '',
        avatarColor: m.avatarColor || existing.avatarColor || '#452d73'
      });
    });

    let enriched = records.map((rec) => {
      const key = (rec.userEmail || '').trim().toLowerCase();
      const info = profileByEmail.get(key) || {};
      return {
        ...rec,
        companyEmail: (rec.companyEmail || info.companyEmail || '').trim().toLowerCase(),
        employeeName: info.employeeName || (key ? key.split('@')[0] : 'Employee'),
        department: info.department || 'General',
        role: info.role || 'Employee',
        employeeId: info.employeeId || '',
        avatar: info.avatar || '',
        avatarColor: info.avatarColor || '#452d73'
      };
    });

    if (filterCompanyEmail) {
      enriched = enriched.filter((rec) => !rec.companyEmail || rec.companyEmail === filterCompanyEmail);
    }

    res.json(enriched);
  } catch (err) {
    console.error('GET /api/attendance/all error:', err);
    res.status(500).json({ message: 'Error fetching all attendance records' });
  }
});

// GET attendance history for a user
router.get('/', async (req, res) => {
  try {
    const userEmail = (req.query.userEmail || 'default@trackstaff.com').trim().toLowerCase();
    const records = await Attendance.find({ userEmail }).sort({ date: -1 });
    res.json(records);
  } catch (err) {
    console.error('GET /api/attendance error:', err);
    res.status(500).json({ message: 'Error fetching attendance records' });
  }
});

// PUT upsert today's timer/attendance state
router.put('/today', async (req, res) => {
  try {
    const { userEmail, companyEmail, date, mode, activeMs, breakMs, lastTs } = req.body;
    const email = (userEmail || 'default@trackstaff.com').trim().toLowerCase();
    if (!date) {
      return res.status(400).json({ message: 'Date is required' });
    }

    let resolvedCompanyEmail = (companyEmail || '').trim().toLowerCase();
    if (!resolvedCompanyEmail) {
      const userDoc = await User.findOne({ email }).select('companyEmail').lean();
      if (userDoc?.companyEmail) {
        resolvedCompanyEmail = userDoc.companyEmail.trim().toLowerCase();
      }
    }

    const updated = await Attendance.findOneAndUpdate(
      { userEmail: email, date },
      {
        $set: {
          userEmail: email,
          ...(resolvedCompanyEmail ? { companyEmail: resolvedCompanyEmail } : {}),
          date,
          mode: mode || 'idle',
          activeMs: Number(activeMs) || 0,
          breakMs: Number(breakMs) || 0,
          lastTs: Number(lastTs) || Date.now()
        }
      },
      { new: true, upsert: true }
    );

    res.json(updated);
  } catch (err) {
    console.error('PUT /api/attendance/today error:', err);
    res.status(500).json({ message: 'Error saving attendance state' });
  }
});

module.exports = router;
