const mongoose = require('mongoose');

const TeamMemberSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true, trim: true },
    department: { type: String, required: true },
    status: {
      type: String,
      enum: ['active', 'away', 'leave', 'inactive'],
      default: 'active'
    },
    email: { type: String, required: true, trim: true },
    phone: { type: String, default: '' },
    avatar: { type: String, default: '' },
    avatarColor: { type: String, default: '#452d73' },
    location: { type: String, default: 'Headquarters' },
    joinedDate: { type: String, default: '' },
    companyEmail: { type: String, trim: true, lowercase: true, default: '' },
    skills: { type: [String], default: [] },
    bio: { type: String, default: 'No biography provided yet.' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('TeamMember', TeamMemberSchema);
