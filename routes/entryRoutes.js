const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const {
    uploadAndExtract,
    createEntry,
    getEntries,
    updateEntry,
    deleteEntry
} = require('../controllers/entryController');
router.post('/upload', upload.single('idImage'), uploadAndExtract);
router.route('/')
    .get(getEntries)
    .post(createEntry);
router.route('/:id')
    .put(updateEntry)
    .delete(deleteEntry);
module.exports = router;