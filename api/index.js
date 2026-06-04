module.exports = async function (req, res) {
  try {
    const mod = await import('@tanstack/react-start/server-entry');
    const serverEntry = (mod && (mod.default ?? mod));
    if (!serverEntry || typeof serverEntry.fetch !== 'function') {
      throw new Error('Server entry does not export a fetch handler');
    }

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
