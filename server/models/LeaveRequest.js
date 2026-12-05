const mongoose = require('mongoose');

const LeaveRequestSchema = new mongoose.Schema(
  {
    userEmail: { type: String, default: '' },
    userName: { type: String, default: '' },
    companyEmail: { type: String, trim: true, lowercase: true, default: '' },
    type: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    reason: { type: String, required: true },
    status: {
      type: String,
      enum: ['Pending', 'Approved', 'Rejected'],
      default: 'Pending'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('LeaveRequest', LeaveRequestSchema);
