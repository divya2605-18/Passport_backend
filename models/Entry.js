const mongoose = require('mongoose');
const entrySchema = new mongoose.Schema({
    name: {
        type: String,
        default: ''
    },
    dob: {
        type: String,
        default: ''
    },
    idNumber: {
        type: String,
        default: ''
    },
    address: {
        type: String,
        default: ''
    },
    imageUrl: {
        type: String,
        required: true
    }
}, { timestamps: true });
module.exports = mongoose.model('Entry', entrySchema);