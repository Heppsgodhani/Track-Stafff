const express = require('express');
const SalaryRecord = require('../models/SalaryRecord');
const { DEFAULT_SALARY_RECORDS } = require('../config/seedData');

const router = express.Router();

// GET all salary records (optionally scoped by companyEmail or specific employee)
router.get('/', async (req, res) => {
  try {
    const companyEmail = (req.query.companyEmail || '').trim().toLowerCase();
    const empEmail = (req.query.empEmail || '').trim().toLowerCase();
    const empId = (req.query.empId || '').trim();
    const empName = (req.query.empName || '').trim();

    const totalCount = await SalaryRecord.countDocuments();
    if (totalCount === 0) {
      await SalaryRecord.insertMany(DEFAULT_SALARY_RECORDS);
    }

    const andConditions = [];
    if (companyEmail) {
      andConditions.push({
        $or: [{ companyEmail }, { companyEmail: '' }, { companyEmail: { $exists: false } }]
      });
    }

    if (empEmail || empId || empName) {
      const empMatches = [];
      if (empEmail) empMatches.push({ empEmail });
      if (empId) empMatches.push({ empId });
      if (empName) {
        const escaped = empName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        empMatches.push({ name: new RegExp(`^${escaped}$`, 'i') });
      }
      andConditions.push({ $or: empMatches });
    }

    const filter =
      andConditions.length === 0
        ? {}
        : andConditions.length === 1
        ? andConditions[0]
        : { $and: andConditions };

    const records = await SalaryRecord.find(filter).sort({ createdAt: -1 });
    res.json(records);
  } catch (err) {
    console.error('GET /api/salaries error:', err);
    res.status(500).json({ message: 'Error fetching salary records' });
  }
});

// POST create salary record
router.post('/', async (req, res) => {
  try {
    const data = req.body;
    if (!data.empId || !data.department || !data.monthYear) {
      return res.status(400).json({ message: 'Employee, department, and cycle month are required.' });
    }

    const newRecord = new SalaryRecord({
      ...data,
      empEmail: (data.empEmail || '').trim().toLowerCase(),
      companyEmail: (data.companyEmail || '').trim().toLowerCase(),
      id:
        data.id ||
        `PAY-${data.monthYear.replace('-', '')}-${Math.floor(1000 + Math.random() * 9000)}`
    });

    await newRecord.save();
    res.status(201).json(newRecord);
  } catch (err) {
    console.error('POST /api/salaries error:', err);
    res.status(500).json({ message: 'Error creating salary record' });
  }
});

// PUT update salary record
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await SalaryRecord.findOneAndUpdate(
      { id },
      { $set: req.body },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ message: 'Salary record not found' });
    }
    res.json(updated);
  } catch (err) {
    console.error('PUT /api/salaries/:id error:', err);
    res.status(500).json({ message: 'Error updating salary record' });
  }
});

// PATCH toggle payment status
router.patch('/:id/toggle-status', async (req, res) => {
  try {
    const { id } = req.params;
    const record = await SalaryRecord.findOne({ id });
    if (!record) {
      return res.status(404).json({ message: 'Salary record not found' });
    }

    if (record.paymentStatus === 'Paid') {
      record.paymentStatus = 'Pending';
      record.paymentDate = '';
      record.transactionId = '';
    } else {
      record.paymentStatus = 'Paid';
      record.paymentDate = new Date().toISOString().slice(0, 10);
      if (!record.transactionId) {
        record.transactionId = 'TXN-' + Math.floor(1000000 + Math.random() * 9000000);
      }
    }

    await record.save();
    res.json(record);
  } catch (err) {
    console.error('PATCH /api/salaries/:id/toggle-status error:', err);
    res.status(500).json({ message: 'Error toggling payment status' });
  }
});

// POST batch disburse payroll
router.post('/disburse-batch', async (req, res) => {
  try {
    const { monthYear } = req.body || {};
    const query = { paymentStatus: { $ne: 'Paid' } };
    if (monthYear && monthYear !== 'all') {
      query.monthYear = monthYear;
    }

    const pendingRecords = await SalaryRecord.find(query);
    if (pendingRecords.length === 0) {
      return res.json({ count: 0, totalAmount: 0, records: await SalaryRecord.find().sort({ createdAt: -1 }) });
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    let totalAmount = 0;

    for (const r of pendingRecords) {
      r.paymentStatus = 'Paid';
      r.paymentDate = todayStr;
      if (!r.transactionId) {
        r.transactionId = 'TXN-' + Math.floor(1000000 + Math.random() * 9000000);
      }
      totalAmount += Number(r.netSalary) || 0;
      await r.save();
    }

    const allRecords = await SalaryRecord.find().sort({ createdAt: -1 });
    res.json({
      count: pendingRecords.length,
      totalAmount,
      records: allRecords
    });
  } catch (err) {
    console.error('POST /api/salaries/disburse-batch error:', err);
    res.status(500).json({ message: 'Error disbursing payroll batch' });
  }
});

// DELETE salary record
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await SalaryRecord.findOneAndDelete({ id });
    if (!deleted) {
      return res.status(404).json({ message: 'Salary record not found' });
    }
    res.json({ message: 'Salary record deleted', id });
  } catch (err) {
    console.error('DELETE /api/salaries/:id error:', err);
    res.status(500).json({ message: 'Error deleting salary record' });
  }
});

module.exports = router;
