const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    fullname: { type: String, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    mobile: { type: String, trim: true, default: '' },
    password: { type: String, required: true },
    accountType: {
      type: String,
      enum: ['employee', 'admin'],
      default: 'employee'
    },
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', default: null },
    companyName: { type: String, default: '' },
    companyEmail: { type: String, trim: true, lowercase: true, default: '' },
    employeeId: { type: String, default: 'EMP-USR-101' },
    role: { type: String, default: 'Senior Full Stack Engineer' },
    department: { type: String, default: 'Engineering' },
    location: { type: String, default: 'Bengaluru, India' },
    joinedDate: { type: String, default: 'January 15, 2023' },
    employmentType: { type: String, default: 'Full-Time (Permanent)' },
    status: { type: String, default: 'Active' },
    photo: {
      type: String,
      default: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80'
    },
    dob: { type: String, default: '1994-08-22' },
    gender: { type: String, default: 'Male' },
    bloodGroup: { type: String, default: 'O+' },
    address: {
      street: { type: String, default: 'Flat 402, Green Glen Layout, Outer Ring Road' },
      city: { type: String, default: 'Bengaluru' },
      state: { type: String, default: 'Karnataka' },
      postalCode: { type: String, default: '560103' },
      country: { type: String, default: 'India' }
    },
    emergencyContact: {
      name: { type: String, default: 'Sunita Sharma' },
      relation: { type: String, default: 'Spouse' },
      phone: { type: String, default: '+91 98111 22334' }
    },
    bio: {
      type: String,
      default:
        'Senior Full Stack Engineer building high-performance web systems, distributed architectures, and modern corporate portals. Passionate about JavaScript, React, and scalable Node.js microservices.'
    },
    skills: {
      type: [String],
      default: ['JavaScript', 'React', 'Node.js', 'MongoDB', 'Express', 'REST APIs']
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', UserSchema);
