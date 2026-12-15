import { config } from './config.js';
import { closeDb } from './db/connection.js';
import { runMigrations } from './db/migrate.js';
import { seedDatabase } from './db/seed.js';
import { createApp } from './app.js';
import { logInfo } from './utils/logger.js';

if (config.isProduction && (!config.sessionSecret || config.sessionSecret.includes('insecure') || config.sessionSecret.length < 32)) {
    console.error('FATAL: In production, SESSION_SECRET must be set to a random string of at least 32 characters.');
    process.exit(1);
}

runMigrations();
seedDatabase();

const app = createApp();
const server = app.listen(config.port, config.host, () => {
    logInfo(`Furniture Roomstore server running at http://${config.host}:${config.port}`, {
        env: config.nodeEnv
    });
    console.log(`Furniture Roomstore running at http://${config.host}:${config.port}`);
});

function shutdown(signal) {
    logInfo(`Received ${signal}, shutting down gracefully.`);
    server.close(() => {
        closeDb();
        process.exit(0);
    });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
