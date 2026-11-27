const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3005;

const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    fs.readFile(path.join(__dirname, 'index.html'), (err, content) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Error loading index.html');
      } else {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(content);
      }
    });
  } else {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('404 Not Found');
  }
});

server.listen(PORT, () => {
  console.log('\n==================================================');
  console.log(`🚀 B2B Integration Demo running at: http://localhost:${PORT}`);
  console.log('==================================================\n');
  console.log('Follow these instructions to test integration:');
  console.log('1. Go to http://localhost:3000/dashboard (hubbleID dashboard).');
  console.log('2. Click "New Tenant" to register a company (e.g. Apex Hotels) and set its');
  console.log('   Redirect URI Origin Whitelist to: http://localhost:3005');
  console.log('3. Copy the "Public API Key" (hk_live_...) generated for your tenant.');
  console.log('4. Go to http://localhost:3005, paste your API Key in the config panel,');
  console.log('   and click "Fast Check-in with DigiLocker".');
  console.log('5. Execute mock Aadhaar login, authenticate, and see the details get');
  console.log('   normalized and pushed back to the client page in real-time!\n');
});
