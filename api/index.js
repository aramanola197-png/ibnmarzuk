const fs = require('fs');
const path = require('path');

async function loadServerEntry() {
  const serverPath = path.join(__dirname, '..', 'dist', 'server', 'server.js');
  if (!fs.existsSync(serverPath)) {
    throw new Error('Built server entry not found. Ensure `npm run build` runs during Vercel build.');
  }
  const mod = require(serverPath);
  return (mod && mod.default) || mod;
}

module.exports = async function (req, res) {
  try {
    const serverEntry = await loadServerEntry();
    const url = new URL(req.url, `https://${req.headers.host}`);
    const init = {
      method: req.method,
      headers: req.headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : req,
    };
    const request = new Request(url, init);
    const response = await serverEntry.fetch(request);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    const arrayBuffer = await response.arrayBuffer();
    res.end(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error(err);
    res.statusCode = 500;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end('Internal Server Error');
  }
};
