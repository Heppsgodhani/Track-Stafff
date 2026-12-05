const mongoose = require('mongoose');

const CompanySchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true, trim: true },
    companyType: { type: String, required: true },
    industry: { type: String, required: true },
    phone: { type: String, required: true },
    address: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pincode: { type: String, required: true },
    country: { type: String, required: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    adminUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Company', CompanySchema);
