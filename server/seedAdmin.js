require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/User');

const seedHR = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');

    // Check if primary HR account already exists
    const existingAccount = await User.findOne({ email: 'admin@vighnotech.com' });
    if (existingAccount) {
      console.log(`Primary HR account already exists (current role: ${existingAccount.role})`);
      process.exit(0);
    }

    // Create default HR account (two-role system: 'hr' and 'employee')
    await User.create({
      fullName: 'System HR',
      email: 'admin@vighnotech.com',
      password: process.env.SEED_HR_PASSWORD || 'Admin@123',
      role: 'hr',
      accountStatus: 'active'
    });

    console.log('Primary HR user created successfully');
    console.log('Email: admin@vighnotech.com');
    console.log('Role: hr');
    console.log('Please change the password after first login');

    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
};

seedHR();
