/**
 * Local preview of a store (a directory or `s3://bucket/prefix`), standing in for b2k: a stored
 * page when there is one, otherwise the request is passed through to the origin
 * (untranslated pages, assets). A store that cannot be read is a 502, not English.
 *
 *   pnpm preview --out ./out            # then open http://localhost:4100/es/docs/api/doc/<doc>
 *   pnpm preview --out s3://bucket/prefix
 */
import { createServer } from 'node:http';
import { parseArgs } from 'node:util';
import { openObjects } from './s3.js';
import { objectName } from './store.js';

const { values } = parseArgs({
  options: {
    out: { type: 'string' },
    origin: { type: 'string', default: 'https://www.mongodb.com' },
    port: { type: 'string', default: '4100' },
  },
});
if (!values.out) {
  console.error('usage: pnpm preview --out <store dir | s3://bucket/prefix> [--origin <url>] [--port 4100]');
  process.exit(1);
}
const objects = openObjects(values.out);

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const prefixed = /^\/([a-z]{2}(?:-[a-z]{2})?)(\/docs\/.*)$/.exec(url.pathname);
  const partial = url.searchParams.get('partial') === 'true';
  if (prefixed) {
    const name = objectName({ locale: prefixed[1]!, pathname: prefixed[2]!, partial });
    const started = Date.now();
    let stored: string | undefined;
    try {
      stored = await objects.get(name);
    } catch (error) {
      // Serving English here would look the same as "not translated yet" and hide a permissions problem.
      console.error(`store error ${name}: ${String(error)}`);
      res.writeHead(502, { 'content-type': 'text/plain', 'x-translation-store': 'error' });
      res.end(`Could not read ${name} from the store: ${String(error)}`);
      return;
    }
    if (stored !== undefined) {
      console.log(`stored      ${req.url} (${Date.now() - started} ms)`);
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'x-translation-store': 'hit' });
      res.end(stored);
      return;
    }
  }
  const english = (prefixed ? prefixed[2]! : url.pathname) + url.search;
  fetch(new URL(english, values.origin), {
    headers: { accept: req.headers.accept ?? '*/*', 'user-agent': req.headers['user-agent'] ?? 'Mozilla/5.0' },
  }).then(
    async (upstream) => {
      const type = upstream.headers.get('content-type') ?? '';
      if (prefixed && type.includes('text/html')) console.log(`passthrough ${req.url}`);
      res.writeHead(upstream.status, { 'content-type': type, 'x-translation-store': 'miss' });
      res.end(Buffer.from(await upstream.arrayBuffer()));
    },
    (error: unknown) => {
      res.writeHead(502, { 'content-type': 'text/plain' });
      res.end(`Could not reach ${values.origin}: ${String(error)}`);
    },
  );
}).listen(Number(values.port), () => {
  console.log(
    `Previewing ${objects.describe()} on http://localhost:${values.port} (everything else comes from ${values.origin})`,
  );
});
