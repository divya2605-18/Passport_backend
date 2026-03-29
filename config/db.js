const mongoose = require('mongoose');
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
        });
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error('\n❌ DATABASE CONNECTION FAILED ❌');
        console.error(`Error: ${error.message}`);
        console.error('\nNOTE: Your IP address might have changed. Please go to MongoDB Atlas -> "Network Access" and click "Add IP Address" -> "Allow Access From Anywhere" (0.0.0.0/0).\n');
        setTimeout(connectDB, 10000);
    }
};
module.exports = connectDB;