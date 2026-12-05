const mongoose = require('mongoose');

const AttendanceSchema = new mongoose.Schema(
  {
    userEmail: { type: String, required: true, lowercase: true, trim: true },
    companyEmail: { type: String, trim: true, lowercase: true, default: '' },
    date: { type: String, required: true }, // YYYY-MM-DD
    mode: {
      type: String,
      enum: ['idle', 'working', 'break'],
      default: 'idle'
    },
    activeMs: { type: Number, default: 0 },
    breakMs: { type: Number, default: 0 },
    lastTs: { type: Number, default: Date.now }
  },
  { timestamps: true }
);

AttendanceSchema.index({ userEmail: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', AttendanceSchema);
