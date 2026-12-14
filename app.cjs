// CommonJS entrypoint for cPanel "Setup Node.js App" (Phusion Passenger / LiteSpeed lsnode).
// Set "Application startup file" in cPanel to: app.cjs
import('./index.js')
  .then(({ startServer }) => startServer())
  .catch((err) => {
    console.error('Failed to start contentus_app:', err);
    process.exit(1);
  });
