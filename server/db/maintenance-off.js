import '../config.js';
import { getDb } from './connection.js';

const db = getDb();
const row = db.prepare("SELECT value_json FROM website_settings WHERE key = 'general'").get();
if (row) {
    const general = JSON.parse(row.value_json);
    general.maintenanceMode = false;
    db.prepare("UPDATE website_settings SET value_json = ?, updated_at = datetime('now') WHERE key = 'general'").run(JSON.stringify(general));
    console.log('Maintenance mode disabled.');
} else {
    console.log('No general settings row found.');
}
