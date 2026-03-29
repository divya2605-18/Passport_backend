const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');
const entryRoutes = require('./routes/entryRoutes');
dotenv.config();
connectDB();
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/entries', entryRoutes);
const PORT = process.env.PORT || 5000;
app.use((err, req, res, next) => {
    console.error('Express Error Handler Caught:', err);
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File is too large. Max size is 10MB.' });
    }
    if (typeof err === 'string') {
        return res.status(400).json({ message: err });
    }
    res.status(500).json({ message: err.message || 'Server Error' });
});
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});