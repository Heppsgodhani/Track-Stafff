const express = require('express');
const mongoose = require('mongoose');
const TeamMember = require('../models/TeamMember');

const router = express.Router();

// GET all team members (optionally scoped by companyEmail)
router.get('/', async (req, res) => {
  try {
    const companyEmail = (req.query.companyEmail || '').trim().toLowerCase();
    const filter = companyEmail
      ? { $or: [{ companyEmail }, { companyEmail: '' }, { companyEmail: null }, { companyEmail: { $exists: false } }] }
      : {};
    const members = await TeamMember.find(filter).sort({ createdAt: -1 });
    res.json(members);
  } catch (err) {
    console.error('GET /api/team error:', err);
    res.status(500).json({ message: 'Error fetching team members' });
  }
});

// POST create a team member
router.post('/', async (req, res) => {
  try {
    const data = req.body;
    if (!data.name || !data.email || !data.role) {
      return res.status(400).json({ message: 'Name, email, and role are required.' });
    }

    const newMember = new TeamMember({
      id: data.id || `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
      name: data.name,
      email: data.email,
      role: data.role,
      department: data.department || 'Engineering',
      status: data.status || 'active',
      phone: data.phone || '',
      location: data.location || 'Headquarters',
      avatar: data.avatar || '',
      avatarColor: data.avatarColor || '#452d73',
      joinedDate:
        data.joinedDate ||
        new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      companyEmail: (data.companyEmail || '').trim().toLowerCase(),
      skills: Array.isArray(data.skills) ? data.skills : [],
      bio: data.bio || 'No biography provided yet.'
    });

    await newMember.save();
    res.status(201).json(newMember);
  } catch (err) {
    console.error('POST /api/team error:', err);
    res.status(500).json({ message: 'Error creating team member' });
  }
});

// PUT update a team member
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await TeamMember.findOneAndUpdate(
      { id },
      { $set: req.body },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Team member not found' });
    }
    res.json(updated);
  } catch (err) {
    console.error('PUT /api/team/:id error:', err);
    res.status(500).json({ message: 'Error updating team member' });
  }
});

// DELETE all team members (optionally scoped by companyEmail)
router.delete('/', async (req, res) => {
  try {
    const companyEmail = (req.query.companyEmail || '').trim().toLowerCase();
    const filter = companyEmail
      ? { $or: [{ companyEmail }, { companyEmail: '' }, { companyEmail: null }, { companyEmail: { $exists: false } }] }
      : {};
    await TeamMember.deleteMany(filter);
    res.json({ message: 'All team members permanently deleted' });
  } catch (err) {
    console.error('DELETE /api/team error:', err);
    res.status(500).json({ message: 'Error deleting team members' });
  }
});

// DELETE a team member permanently
router.delete('/:id', async (req, res) => {
  try {
    const rawId = decodeURIComponent(req.params.id || '').trim();
    const orConditions = [{ id: rawId }];
    if (mongoose.isValidObjectId(rawId)) {
      orConditions.push({ _id: rawId });
    }

    const deleted = await TeamMember.findOneAndDelete({ $or: orConditions });
    if (!deleted) {
      return res.status(404).json({ message: 'Team member not found' });
    }

    if (deleted.email) {
      await TeamMember.deleteMany({ email: deleted.email });
    }

    res.json({ message: 'Team member permanently removed', id: deleted.id, _id: deleted._id });
  } catch (err) {
    console.error('DELETE /api/team/:id error:', err);
    res.status(500).json({ message: 'Error deleting team member' });
  }
});

// POST reset team members (clears team collection without seeding sample employees)
router.post('/reset', async (req, res) => {
  try {
    await TeamMember.deleteMany({});
    res.json([]);
  } catch (err) {
    console.error('POST /api/team/reset error:', err);
    res.status(500).json({ message: 'Error resetting team members' });
  }
});

module.exports = router;
