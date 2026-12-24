require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/User');

const seedAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB Connected');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: 'admin@vighnotech.com' });
    if (existingAdmin) {
      console.log('Admin user already exists');
      process.exit(0);
    }

    // Create admin user
    const admin = await User.create({
      fullName: 'System Admin',
      email: 'admin@vighnotech.com',
      password: 'Admin@123',
      role: 'admin'
    });

    console.log('Admin user created successfully');
    console.log('Email: admin@vighnotech.com');
    console.log('Password: Admin@123');
    console.log('Please change this password after first login');
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
};

seedAdmin();
