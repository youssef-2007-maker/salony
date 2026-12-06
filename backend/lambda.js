// Serverless entry point (Netlify Functions / AWS Lambda).
// Lives in backend/ so its dependencies resolve from backend/node_modules.
const serverless = require('serverless-http');
const app = require('./app');

// Pictures must go out as binary, not text, or they arrive corrupted.
module.exports.handler = serverless(app, { binary: ['image/*'] });
