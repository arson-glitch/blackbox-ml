/** Static server for dist/ (the audit and the screenshot script). Binds 127.0.0.1 on a free port; call close() when done. */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const dist = fileURLToPath(new URL("../dist", import.meta.url));

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".json": "application/json",
};

export const serve = () =>
  new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    const server = createServer((req, res) => {
      let p = join(dist, decodeURIComponent((req.url ?? "/").split("?")[0] ?? "/"));
      if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
      if (!existsSync(p)) {
        res.writeHead(404, { "content-type": "text/html" });
        return createReadStream(join(dist, "404.html")).pipe(res);
      }
      res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
      createReadStream(p).pipe(res);
    }).listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        url: `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`,
        close: () =>
          new Promise<void>((done) => {
            server.closeAllConnections();
            server.close(() => done());
          }),
      });
    });
  });
