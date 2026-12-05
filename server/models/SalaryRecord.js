const mongoose = require('mongoose');

const SalaryRecordSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    empId: { type: String, required: true },
    empEmail: { type: String, trim: true, lowercase: true, default: '' },
    companyEmail: { type: String, trim: true, lowercase: true, default: '' },
    name: { type: String, required: true },
    role: { type: String, required: true },
    department: { type: String, required: true },
    avatar: { type: String, default: '' },
    avatarColor: { type: String, default: '#452d73' },
    monthYear: { type: String, required: true },
    baseSalary: { type: Number, default: 0 },
    hra: { type: Number, default: 0 },
    specialAllowance: { type: Number, default: 0 },
    bonus: { type: Number, default: 0 },
    pfDeduction: { type: Number, default: 0 },
    taxDeduction: { type: Number, default: 0 },
    professionalTax: { type: Number, default: 0 },
    unpaidLeaveDays: { type: Number, default: 0 },
    lopDeduction: { type: Number, default: 0 },
    grossSalary: { type: Number, default: 0 },
    totalDeductions: { type: Number, default: 0 },
    netSalary: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['Paid', 'Pending', 'Processing', 'On Hold'],
      default: 'Pending'
    },
    paymentDate: { type: String, default: '' },
    paymentMethod: { type: String, default: 'Bank Transfer (NEFT)' },
    bankName: { type: String, default: 'HDFC Bank Ltd.' },
    accountNumber: { type: String, default: '••••••••4892' },
    pan: { type: String, default: 'ABCDE1234F' },
    pfNumber: { type: String, default: 'PF/MH/44921/001' },
    transactionId: { type: String, default: '' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('SalaryRecord', SalaryRecordSchema);
