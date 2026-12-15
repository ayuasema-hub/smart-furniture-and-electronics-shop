module.exports = {
    apps: [
        {
            name: 'furniture-roomstore',
            script: './server/server.js',
            instances: 1,
            exec_mode: 'fork',
            env: {
                NODE_ENV: 'production',
                HOST: '127.0.0.1',
                PORT: 3000
            },
            error_file: './logs/pm2-error.log',
            out_file: './logs/pm2-out.log',
            merge_logs: true,
            max_memory_restart: '512M'
        }
    ]
};
