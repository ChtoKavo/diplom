module.exports = {
  apps: [
    {
      name: 'front-roma',
      script: 'npm',
      args: 'run dev',
      cwd: '/root/ChillOut_Knot/diplom/client/client',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'development',
        VITE_PORT: 3002,
        VITE_HOST: '0.0.0.0'
      },
      restart_delay: 4000,
      time: true,
    },
    {
      name: 'back-roma',
      script: 'npm',
      args: 'start',
      cwd: '/root/ChillOut_Knot/diplom/client/express',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 5001
      },
      restart_delay: 4000,
      time: true,
    }
  ]
};
