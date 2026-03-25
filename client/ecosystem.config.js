module.exports = {
  apps: [
    {
      name: 'client-backend',
      script: './index.js',
      cwd: '/root/Envo/backup_diplom/client/express',
      instances: 1,
      exec_mode: 'fork',
      watch: ['index.js', 'db.js'],
      env: {
        NODE_ENV: 'development'
      },
      error_file: './logs/backend-error.log',
      out_file: './logs/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    },
    {
      name: 'client-frontend',
      script: 'npm',
      args: 'run dev',
      cwd: '/root/Envo/backup_diplom/client/client',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'development'
      },
      error_file: './logs/frontend-error.log',
      out_file: './logs/frontend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z'
    }
  ]
};