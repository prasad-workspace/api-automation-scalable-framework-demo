import { createApp } from './app.js';

const port = Number(process.env.API_PORT ?? 3000);

const server = createApp().listen(port, () => {
  console.log(`API server listening on http://127.0.0.1:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
