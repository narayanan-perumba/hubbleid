// Defensive polyfills for any missing ES2023/ES2024 features (Native in Node 22+)
if (!Object.groupBy) {
  Object.groupBy = function(items, callbackFn) {
    const obj = Object.create(null);
    let i = 0;
    for (const item of items) {
      const key = callbackFn(item, i++);
      if (key in obj) {
        obj[key].push(item);
      } else {
        obj[key] = [item];
      }
    }
    return obj;
  };
}
if (!Promise.withResolvers) {
  Promise.withResolvers = function() {
    let resolve, reject;
    const promise = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  };
}

require('dotenv').config();

// Ensure working directory is set to app root on Phusion Passenger (cPanel)
process.chdir(__dirname);

const { createServer } = require('http');
const next = require('next');

const dev = false;
const app = next({ dev, dir: __dirname });
const handle = app.getRequestHandler();
const port = process.env.PORT || 3000;

app.prepare().then(() => {
  createServer((req, res) => {
    handle(req, res);
  }).listen(port, (err) => {
    if (err) throw err;
    console.log(`> HubbleID Gateway running on port ${port} (Node.js ${process.version})`);
  });
}).catch((err) => {
  console.error('> Error during application startup:', err);
  process.exit(1);
});

