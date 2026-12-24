const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Verify MONGODB_URI is loaded
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not defined in environment variables');
    }

    console.log('Attempting to connect to MongoDB Atlas...');

    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 30000,
      connectTimeoutMS: 30000,
      socketTimeoutMS: 45000,
      bufferCommands: false,
      maxPoolSize: 10,
      minPoolSize: 5
    });

    console.log(`MongoDB Connected: ${conn.connection.host}`);
    console.log(`Database: ${conn.connection.name}`);
  } catch (error) {
    console.error('MongoDB Connection Error Details:');
    console.error(`- Error Name: ${error.name}`);
    console.error(`- Error Message: ${error.message}`);
    
    if (error.name === 'MongooseServerSelectionError') {
      console.error('- Reason: Server selection failed');
      console.error('- This is typically a network/IP whitelist issue');
    } else if (error.name === 'MongoParseError') {
      console.error('- Reason: Invalid connection string format');
    } else if (error.message.includes('ETIMEDOUT') || error.message.includes('timeout')) {
      console.error('- Reason: Network timeout - may be DNS or firewall issue');
    }
    
    console.warn('Server will continue running without MongoDB connection.');
  }
};

module.exports = connectDB;
