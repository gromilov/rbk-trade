module.exports = {
  apps: [
    {
      name: 'rbk-trade',
      script: './dist/server/entry.mjs',
      watch: false,           // НИКОГДА не включать — dist/ меняется при каждом билде!
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0',
        PORT: 4322,
      },
      // Рестарт только при реальном краше, не при изменении файлов
      autorestart: true,
      max_restarts: 10,
      min_uptime: '5s',
    },
  ],
};
