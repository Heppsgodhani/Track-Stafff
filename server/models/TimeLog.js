const mongoose = require('mongoose');

const TimeLogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    userEmail: { type: String, default: '' },
    companyEmail: { type: String, trim: true, lowercase: true, default: '' },
    date: { type: String, required: true },
    project: { type: String, required: true, trim: true },
    task: { type: String, required: true, trim: true },
    category: { type: String, default: 'Development' },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    durationMinutes: { type: Number, default: 0 },
    breakMinutes: { type: Number, default: 0 },
    billable: { type: Boolean, default: true },
    notes: { type: String, default: 'Work session logged manually.' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('TimeLog', TimeLogSchema);
