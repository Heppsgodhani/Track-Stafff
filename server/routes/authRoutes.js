const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Company = require('../models/Company');
const TeamMember = require('../models/TeamMember');
const Attendance = require('../models/Attendance');
const LeaveRequest = require('../models/LeaveRequest');
const TimeLog = require('../models/TimeLog');
const { signToken, verifyToken } = require('../utils/token');

const router = express.Router();

function sanitizeUser(userDoc) {
  const u = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  delete u.password;
  u.fullName = u.fullname || u.name || 'Employee';
  if (u.accountType === 'admin' && !u.companyEmail && u.email) {
    u.companyEmail = u.email;
  }
  return u;
}

// POST /api/auth/register (and legacy /register)
router.post('/register', async (req, res) => {
  try {
    const { fullname, name, email, companyEmail, mobile, password, accountType } = req.body;
    const displayName = (fullname || name || '').trim();
    const normalizedEmail = (email || '').trim().toLowerCase();
    const normalizedCompanyEmail = (companyEmail || '').trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists!' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const empCode = `EMP-USR-${Math.floor(100 + Math.random() * 900)}`;
    const resolvedAccountType = accountType === 'admin' ? 'admin' : 'employee';

    let linkedCompanyId = null;
    let linkedCompanyName = '';
    if (normalizedCompanyEmail) {
      const [companyDoc, adminDoc] = await Promise.all([
        Company.findOne({ email: normalizedCompanyEmail }),
        User.findOne({ email: normalizedCompanyEmail, accountType: 'admin' })
      ]);
      if (companyDoc) {
        linkedCompanyId = companyDoc._id;
        linkedCompanyName = companyDoc.companyName || '';
      } else if (adminDoc) {
        linkedCompanyId = adminDoc.companyId || null;
        linkedCompanyName = adminDoc.companyName || '';
      }
    }

    const joinedDate = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: '2-digit',
      year: 'numeric'
    });

    const newUser = new User({
      name: displayName || normalizedEmail.split('@')[0],
      fullname: displayName || normalizedEmail.split('@')[0],
      email: normalizedEmail,
      companyEmail: resolvedAccountType === 'admin' ? normalizedEmail : normalizedCompanyEmail,
      companyId: linkedCompanyId,
      companyName: linkedCompanyName,
      mobile: mobile || '',
      password: hashedPassword,
      accountType: resolvedAccountType,
      employeeId: empCode,
      joinedDate
    });

    await newUser.save();

    // Immediately register employee in TeamMember when linked to a Company Email
    if (resolvedAccountType !== 'admin' && normalizedCompanyEmail) {
      await TeamMember.findOneAndUpdate(
        { $or: [{ email: normalizedEmail }, { id: empCode }] },
        {
          $set: {
            id: empCode,
            name: newUser.fullname || newUser.name,
            email: normalizedEmail,
            phone: mobile || '',
            role: newUser.role || 'Employee',
            department: newUser.department || 'General',
            location: newUser.location || 'Headquarters',
            avatar: newUser.photo || '',
            joinedDate,
            companyEmail: normalizedCompanyEmail,
            skills: Array.isArray(newUser.skills) ? newUser.skills : [],
            bio: newUser.bio || 'No biography provided yet.'
          }
        },
        { upsert: true, new: true }
      );
    }

    res.status(201).json({
      message: 'Account created successfully!',
      user: sanitizeUser(newUser)
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Error creating account' });
  }
});

// POST /api/auth/register-company
router.post('/register-company', async (req, res) => {
  try {
    const {
      companyName,
      companyType,
      industry,
      phone,
      address,
      city,
      state,
      pincode,
      country,
      email,
      password
    } = req.body;

    const normalizedEmail = (email || '').trim().toLowerCase();
    if (!companyName || !normalizedEmail || !password) {
      return res.status(400).json({ message: 'Company name, email, and password are required.' });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: 'An account with this company email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const adminUser = new User({
      name: `${companyName} Admin`,
      fullname: `${companyName} Admin`,
      email: normalizedEmail,
      mobile: phone || '',
      password: hashedPassword,
      accountType: 'admin',
      companyName,
      companyEmail: normalizedEmail,
      role: 'Company Administrator',
      department: 'Management',
      location: `${city || ''}${country ? ', ' + country : ''}`.replace(/^,\s*/, '') || 'India',
      employeeId: `ADM-${Math.floor(100 + Math.random() * 900)}`,
      address: {
        street: address || '',
        city: city || '',
        state: state || '',
        postalCode: pincode || '',
        country: country || 'India'
      }
    });

    await adminUser.save();

    const company = new Company({
      companyName,
      companyType: companyType || 'Private Limited',
      industry: industry || 'Technology',
      phone: phone || '',
      address: address || '',
      city: city || '',
      state: state || '',
      pincode: pincode || '',
      country: country || 'India',
      email: normalizedEmail,
      adminUserId: adminUser._id
    });

    await company.save();

    adminUser.companyId = company._id;
    await adminUser.save();

    res.status(201).json({
      message: 'Company registered successfully!',
      company,
      user: sanitizeUser(adminUser)
    });
  } catch (error) {
    console.error('Company registration error:', error);
    res.status(500).json({ message: 'Error registering company' });
  }
});

// POST /api/auth/login (and legacy /login)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const identifier = (email || '').trim();

    if (!identifier || !password) {
      return res.status(400).json({ message: 'Email/ID and password are required!' });
    }

    // Match by email, employeeId, or mobile
    const user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { employeeId: identifier },
        { mobile: identifier }
      ]
    });

    if (!user) {
      return res.status(404).json({ message: 'No account found for this email or ID!' });
    }

    let isMatch = false;
    if (user.password && user.password.startsWith('$2')) {
      isMatch = await bcrypt.compare(password, user.password);
    } else {
      // Support legacy plain-text records already in MongoDB
      isMatch = user.password === password;
    }

    if (!isMatch) {
      return res.status(400).json({ message: 'Incorrect password!' });
    }

    const token = signToken({
      id: user._id.toString(),
      email: user.email,
      accountType: user.accountType
    });

    const displayName = user.fullname || user.name || user.email;

    res.status(200).json({
      message: 'Login successful!',
      name: displayName,
      token,
      user: sanitizeUser(user)
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const { newPassword } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Please enter your email address.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email address.' });
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        return res.status(400).json({ message: 'New password must be at least 8 characters.' });
      }
      user.password = await bcrypt.hash(newPassword, 10);
      await user.save();
      return res.status(200).json({ message: 'Password updated successfully! You can now sign in.' });
    }

    res.status(200).json({
      message: `Password reset verified for ${email}. You may now set a new password below.`,
      verified: true
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Error processing password reset.' });
  }
});

// GET /api/auth/profile
router.get('/profile', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const decoded = verifyToken(token);
    const emailQuery = (req.query.email || '').trim().toLowerCase();

    let user = null;
    if (decoded && decoded.id) {
      user = await User.findById(decoded.id);
    } else if (emailQuery) {
      user = await User.findOne({ email: emailQuery });
    }

    if (!user) {
      return res.status(404).json({ message: 'Profile not found' });
    }

    res.json({ profile: sanitizeUser(user) });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Error loading profile' });
  }
});

// PUT /api/auth/profile
router.put('/profile', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const decoded = verifyToken(token);

    const payload = req.body || {};
    const targetEmail = (payload.currentEmail || payload.email || '').trim().toLowerCase();

    let user = null;
    if (decoded && decoded.id) {
      user = await User.findById(decoded.id);
    } else if (targetEmail) {
      user = await User.findOne({ email: targetEmail });
    }

    if (!user) {
      return res.status(404).json({ message: 'User account not found in database' });
    }

    const previousEmail = (user.email || '').trim().toLowerCase();

    if (payload.fullName) {
      user.fullname = payload.fullName;
      user.name = payload.fullName;
    }
    if (payload.email) user.email = payload.email.trim().toLowerCase();
    if (payload.companyEmail !== undefined) {
      const nextCompanyEmail = (payload.companyEmail || '').trim().toLowerCase();
      user.companyEmail = nextCompanyEmail;
      if (nextCompanyEmail) {
        const [companyDoc, adminDoc] = await Promise.all([
          Company.findOne({ email: nextCompanyEmail }),
          User.findOne({ email: nextCompanyEmail, accountType: 'admin' })
        ]);
        if (companyDoc) {
          user.companyId = companyDoc._id;
          user.companyName = companyDoc.companyName || user.companyName;
        } else if (adminDoc) {
          user.companyId = adminDoc.companyId || user.companyId;
          user.companyName = adminDoc.companyName || user.companyName;
        }
      }
    }
    if (payload.phone !== undefined) user.mobile = payload.phone;
    if (payload.photo !== undefined) user.photo = payload.photo;
    if (payload.dob !== undefined) user.dob = payload.dob;
    if (payload.gender !== undefined) user.gender = payload.gender;
    if (payload.bloodGroup !== undefined) user.bloodGroup = payload.bloodGroup;
    if (payload.bio !== undefined) user.bio = payload.bio;
    if (Array.isArray(payload.skills)) user.skills = payload.skills;
    if (payload.address) {
      user.address = {
        street: payload.address.street || '',
        city: payload.address.city || '',
        state: payload.address.state || '',
        postalCode: payload.address.postalCode || '',
        country: payload.address.country || 'India'
      };
      if (payload.address.city) {
        user.location = `${payload.address.city}${payload.address.country ? ', ' + payload.address.country : ''}`;
      }
    }
    if (payload.emergencyContact) {
      user.emergencyContact = {
        name: payload.emergencyContact.name || '',
        relation: payload.emergencyContact.relation || '',
        phone: payload.emergencyContact.phone || ''
      };
    }

    await user.save();

    // Sync employee profile details & data to TeamMember and company-linked records
    if (user.accountType !== 'admin') {
      const emailFilter = previousEmail && previousEmail !== user.email
        ? { $in: [previousEmail, user.email] }
        : user.email;

      if (user.companyEmail) {
        await TeamMember.findOneAndUpdate(
          { $or: [{ email: emailFilter }, { id: user.employeeId }] },
          {
            $set: {
              id: user.employeeId || `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
              name: user.fullname || user.name || user.email.split('@')[0],
              email: user.email,
              phone: user.mobile || '',
              role: user.role || 'Employee',
              department: user.department || 'General',
              location: user.location || 'Headquarters',
              avatar: user.photo || '',
              joinedDate: user.joinedDate || '',
              companyEmail: user.companyEmail,
              skills: Array.isArray(user.skills) ? user.skills : [],
              bio: user.bio || 'No biography provided yet.'
            }
          },
          { upsert: true, new: true }
        );

        await Promise.all([
          Attendance.updateMany({ userEmail: emailFilter }, { $set: { userEmail: user.email, companyEmail: user.companyEmail } }),
          LeaveRequest.updateMany({ userEmail: emailFilter }, { $set: { userEmail: user.email, companyEmail: user.companyEmail } }),
          TimeLog.updateMany({ userEmail: emailFilter }, { $set: { userEmail: user.email, companyEmail: user.companyEmail } })
        ]);
      } else {
        await TeamMember.updateMany(
          { email: emailFilter },
          {
            $set: {
              name: user.fullname || user.name || user.email.split('@')[0],
              email: user.email,
              phone: user.mobile || '',
              location: user.location || 'Headquarters',
              avatar: user.photo || '',
              skills: Array.isArray(user.skills) ? user.skills : [],
              bio: user.bio || 'No biography provided yet.'
            }
          }
        );
      }
    }

    res.json({ message: 'Profile updated successfully!', profile: sanitizeUser(user) });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Error updating profile' });
  }
});

module.exports = router;
