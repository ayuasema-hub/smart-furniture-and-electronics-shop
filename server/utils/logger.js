import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

fs.mkdirSync(config.logDir, { recursive: true });

const errorLogPath = path.join(config.logDir, 'error.log');
const accessLogPath = path.join(config.logDir, 'access.log');

function formatEntry(level, message, meta = {}) {
    return JSON.stringify({
        timestamp: new Date().toISOString(),
        level,
        message,
        ...meta
    });
}

export function logError(message, error = null, meta = {}) {
    const line = formatEntry('error', message, {
        ...meta,
        error: error ? { name: error.name, message: error.message, stack: config.isProduction ? undefined : error.stack } : undefined
    });
    console.error(line);
    try {
        fs.appendFileSync(errorLogPath, line + '\n', 'utf8');
    } catch {
        // Avoid crashing on log write failure
    }
}

export function logInfo(message, meta = {}) {
    const line = formatEntry('info', message, meta);
    if (!config.isProduction) {
        console.log(line);
    }
    try {
        fs.appendFileSync(accessLogPath, line + '\n', 'utf8');
    } catch {
        // Ignore disk log failure
    }
}
