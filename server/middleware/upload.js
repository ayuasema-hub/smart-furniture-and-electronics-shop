import fs from 'node:fs';
import multer from 'multer';
import { config } from '../config.js';
import { detectImageMimeFromBuffer, generateToken } from '../utils/security.js';
import path from 'node:path';

fs.mkdirSync(config.uploadDir, { recursive: true });

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: config.maxUploadBytes,
        files: 6
    },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_MIMES.has(file.mimetype)) {
            return cb(new Error('Only JPEG, PNG, WebP, and GIF images are allowed.'));
        }
        cb(null, true);
    }
});

export const uploadMiddleware = upload;

export function persistValidatedImage(file) {
    const detected = detectImageMimeFromBuffer(file.buffer);
    if (!detected || !ALLOWED_MIMES.has(detected.mime)) {
        throw new Error(`Invalid or corrupted image file: ${file.originalname}`);
    }
    const filename = `${Date.now()}-${generateToken(8)}${detected.ext}`;
    const targetPath = path.join(config.uploadDir, filename);
    fs.writeFileSync(targetPath, file.buffer);
    return {
        filename,
        originalName: String(file.originalname || 'image').slice(0, 200),
        mimeType: detected.mime,
        sizeBytes: file.buffer.length,
        url: `/uploads/${filename}`
    };
}
