import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApp } from './src/app.js';
import { config } from './src/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startLocal() {
  const app = createApp();

  // Serve frontend static files
  const frontendPath = path.join(__dirname, '../frontend/dist');
  app.use(express.static(frontendPath));

  // Handle SPA routing (redirect all non-API requests to index.html)
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendPath, 'index.html'));
  });

  const port = config.port || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`===========================================`);
    console.log(`🚀 LOCAL SERVER RUNNING!`);
    console.log(`Access the app from any computer on the network:`);
    console.log(`http://<YOUR-SERVER-IP>:${port}`);
    console.log(`===========================================`);
  });
}

startLocal().catch(console.error);
