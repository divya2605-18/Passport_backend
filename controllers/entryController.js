const Entry = require('../models/Entry');
const Tesseract = require('tesseract.js');
const path = require('path');
const fs = require('fs');
const regexExtract = (text, regexPattern, fallbackRegex = null) => {
    let match = text.match(regexPattern);
    if (!match && fallbackRegex) {
        match = text.match(fallbackRegex);
    }
    return match ? match[1] || match[0] : '';
};
const uploadAndExtract = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'No image uploaded' });
        }
        const imagePath = req.file.path;
        const imageUrl = `/uploads/${req.file.filename}`;
        console.log('Starting OCR on:', imagePath);
        let extractedText = '';
        try {
            const { data: { text } } = await Tesseract.recognize(
                imagePath,
                'eng',
                { logger: m => console.log('Tesseract:', m.status, Math.round(m.progress * 100) + '%') }
            );
            extractedText = text;
        } catch (ocrError) {
            console.error('OCR Error:', ocrError);
            return res.status(500).json({ message: 'Error processing image OCR', error: ocrError.message });
        }
        console.log('OCR Output Text:\n', extractedText);
        let name = '';
        let dob = '';
        let idNumber = '';
        let address = '';
        const dateRegex = /\b(\d{2})[\/\-\s]*(\d{1,2})[\/\-\s]*(\d{4})\b/g;
        let dateMatches = [];
        let dateMatch;
        while ((dateMatch = dateRegex.exec(extractedText)) !== null) {
            const day = dateMatch[1];
            const month = dateMatch[2].length === 1 ? `0${dateMatch[2]}` : dateMatch[2];
            const year = dateMatch[3];
            dateMatches.push({ year: parseInt(year), raw: `${day}/${month}/${year}` });
        }
        if (dateMatches.length > 0) {
            dateMatches.sort((a, b) => a.year - b.year);
            dob = dateMatches[0].raw;
        }
        const passportMatch = extractedText.match(/\b([A-Z][0-9]{7})\b/i);
        const panMatch = extractedText.match(/\b([A-Z]{5}[0-9]{4}[A-Z]{1})\b/i);
        const aadharMatch = extractedText.match(/\b(\d{4}\s?\d{4}\s?\d{4})\b/);
        if (passportMatch) idNumber = passportMatch[1].toUpperCase();
        else if (panMatch) idNumber = panMatch[1].toUpperCase();
        else if (aadharMatch) idNumber = aadharMatch[1].replace(/\s/g, '');
        const lines = extractedText.split('\n').map(l => l.trim()).filter(l => l.length > 2);
        let foundIdLineIndex = lines.findIndex(line => idNumber && line.includes(idNumber.substring(0, 4)));
        const mrzLineMatch = extractedText.match(/P<IND([A-Z<]+)/);
        if (mrzLineMatch) {
            const mrzParts = mrzLineMatch[1].split('<<').filter(p => p.length > 0);
            if (mrzParts.length >= 2) {
                const surname = mrzParts[0].replace(/</g, ' ').trim();
                const givenName = mrzParts[1].replace(/</g, ' ').trim();
                name = `${givenName} ${surname}`;
            } else if (mrzLineMatch[1]) {
                name = mrzLineMatch[1].replace(/</g, ' ').trim();
            }
        }
        if (!name && foundIdLineIndex !== -1 && foundIdLineIndex + 2 < lines.length) {
            const surname = lines[foundIdLineIndex + 1].replace(/[^a-zA-Z\s]/g, '').trim();
            const givenName = lines[foundIdLineIndex + 2].replace(/[^a-zA-Z\s]/g, '').trim();
            if (surname && givenName) {
                name = `${givenName} ${surname}`;
            } else {
                name = surname || givenName;
            }
        }
        if (!name) {
            const nameLabelMatch = extractedText.match(/(?:Name|NAME)[\s:]*([A-Za-z\s]+)/);
            if (nameLabelMatch) name = nameLabelMatch[1].trim().split('\n')[0].replace(/[^a-zA-Z\s]/g, '');
        }
        if (name) {
            name = name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
        }
        const addressLines = lines.filter(l =>
            /TAMIL\s*NADU|KERALA|MAHARASHTRA|DELHI|STATE|PIN|DISTRICT/i.test(l) ||
            /CHERANGODE|COIMBATORE/i.test(l)
        );
        if (addressLines.length > 0) {
            let rawAddress = addressLines.join(' ');
            let words = rawAddress.split(/\s+/);
            let cleanWords = words.filter(w => w.toUpperCase() === w && w.replace(/[^A-Za-z0-9]/g, '').length > 1);
            address = cleanWords.join(' ');
            address = address.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
        } else {
            const addressMatch = extractedText.match(/(?:Address)[\s:]*([\s\S]*?)(?=(?:\n\n|\Z))/is);
            if (addressMatch) address = addressMatch[1].trim().replace(/\n/g, ', ');
        }
        res.status(200).json({
            imageUrl,
            extractedData: { name, dob, idNumber, address, rawText: extractedText }
        });
    } catch (error) {
        console.error('API Error:', error);
        res.status(500).json({ message: 'Server error during extraction', error: error.message });
    }
};
const createEntry = async (req, res) => {
    try {
        const { name, dob, idNumber, address, imageUrl } = req.body;
        const entry = await Entry.create({ name, dob, idNumber, address, imageUrl });
        res.status(201).json(entry);
    } catch (error) {
        res.status(500).json({ message: 'Error creating entry', error: error.message });
    }
};
const getEntries = async (req, res) => {
    try {
        const entries = await Entry.find().sort({ createdAt: -1 });
        res.status(200).json(entries);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching entries' });
    }
};
const updateEntry = async (req, res) => {
    try {
        const updatedEntry = await Entry.findByIdAndUpdate(
            req.params.id, req.body, { new: true }
        );
        if (!updatedEntry) return res.status(404).json({ message: 'Entry not found' });
        res.status(200).json(updatedEntry);
    } catch (error) {
        res.status(500).json({ message: 'Error updating entry' });
    }
};
const deleteEntry = async (req, res) => {
    try {
        const entry = await Entry.findById(req.params.id);
        if (!entry) return res.status(404).json({ message: 'Entry not found' });
        if (entry.imageUrl) {
            const imagePath = path.join(__dirname, '..', entry.imageUrl);
            fs.unlink(imagePath, (err) => {
                if (err) console.error('Async delete warning (can be ignored):', err.message);
            });
        }
        await entry.deleteOne();
        res.status(200).json({ id: req.params.id, message: 'Deleted' });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting entry' });
    }
};
module.exports = { uploadAndExtract, createEntry, getEntries, updateEntry, deleteEntry };