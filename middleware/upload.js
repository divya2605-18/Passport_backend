const multer = require('multer');
const path = require('path');
const fs = require('fs');
const uploadDir = './uploads/';
if (!fs.existsSync(uploadDir)){
    fs.mkdirSync(uploadDir);
}
const storage = multer.diskStorage({
    destination: uploadDir,
    filename: function(req, file, cb) {
        cb(null, file.fieldname + '-' + Date.now() + path.extname(file.originalname));
    }
});
function checkFileType(file, cb) {
    const filetypes = /jpeg|jpg|png|gif|pdf|webp|avif|heic|heif/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    console.log('Uploading file:', file.originalname, 'mimetype:', file.mimetype, 'ext:', path.extname(file.originalname));
    return cb(null, true);
}
const upload = multer({
    storage: storage,
    limits: { fileSize: 10000000 },
    fileFilter: function(req, file, cb) {
        checkFileType(file, cb);
    }
});
module.exports = upload;