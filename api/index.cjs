module.exports = async function (req, res) {
  const requestUrl = req.url;
  const method = req.method;
  const host = req.headers.host;
  const fullUrl = requestUrl?.startsWith('http') ? requestUrl : `https://${host}${requestUrl}`;

  if (requestUrl === '/health' || requestUrl === '/health/') {
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end('OK');
    return;
  }

  const logContext = {
    event: 'vercel-api-bridge',
    method,
    url: fullUrl,
    path: new URL(fullUrl).pathname,
    host,
  };

  try {
    const mod = await import('@tanstack/react-start/server-entry');
    const serverEntry = (mod && (mod.default ?? mod));
    if (!serverEntry || typeof serverEntry.fetch !== 'function') {
      throw new Error('Server entry does not export a fetch handler');
    }

    const url = new URL(requestUrl, `https://${host}`);
    const init = {
      method,
      headers: req.headers,
      body: ['GET', 'HEAD'].includes(method) ? undefined : req,
    };
    const request = new Request(url, init);
    const response = await serverEntry.fetch(request);

    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    const arrayBuffer = await response.arrayBuffer();
    res.end(Buffer.from(arrayBuffer));
  } catch (error) {
    console.error('Vercel API Bridge Error:', JSON.stringify(logContext), error?.stack ?? error);
    res.statusCode = 500;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end('Internal Server Error');
  }
};
