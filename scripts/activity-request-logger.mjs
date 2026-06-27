import http from "node:http";
import net from "node:net";
import { pipeline } from "node:stream";

const listenPort = Number(process.env.LOG_PROXY_PORT ?? 4180);
const targetPort = Number(process.env.ACTIVITY_PREVIEW_PORT ?? 4173);
const targetHost = process.env.ACTIVITY_PREVIEW_HOST ?? "127.0.0.1";
const apiPort = Number(process.env.API_PORT ?? 3000);
const apiHost = process.env.API_HOST ?? "127.0.0.1";

const server = http.createServer((clientRequest, clientResponse) => {
  const startedAt = Date.now();
  const requestUrl = new URL(clientRequest.url ?? "/", `http://${clientRequest.headers.host ?? "localhost"}`);
  if (requestUrl.pathname === "/__client-log") {
    clientResponse.writeHead(204);
    clientResponse.end();
    const userAgent = clientRequest.headers["user-agent"] ?? "unknown";
    console.log(
      [
        new Date().toISOString(),
        "CLIENT",
        requestUrl.searchParams.get("event") ?? "unknown",
        requestUrl.searchParams.get("detail") ?? "",
        `ua=${JSON.stringify(userAgent)}`
      ].join(" ")
    );
    return;
  }

  const target = requestUrl.pathname.startsWith("/api/") || requestUrl.pathname.startsWith("/socket.io/")
    ? { host: apiHost, port: apiPort }
    : { host: targetHost, port: targetPort };

  const targetRequest = http.request(
    {
      hostname: target.host,
      port: target.port,
      method: clientRequest.method,
      path: clientRequest.url,
      headers: {
        ...clientRequest.headers,
        host: `${target.host}:${target.port}`
      }
    },
    (targetResponse) => {
      clientResponse.writeHead(targetResponse.statusCode ?? 502, targetResponse.headers);
      pipeline(targetResponse, clientResponse, (error) => {
        if (error) {
          console.error(`[activity-proxy] response pipeline failed: ${error.message}`);
        }
      });
    }
  );

  targetRequest.on("error", (error) => {
    clientResponse.writeHead(502, { "content-type": "text/plain; charset=utf-8" });
    clientResponse.end(`Activity preview proxy failed: ${error.message}`);
  });

  clientResponse.on("finish", () => {
    const durationMs = Date.now() - startedAt;
    const userAgent = clientRequest.headers["user-agent"] ?? "unknown";
    console.log(
      [
        new Date().toISOString(),
        clientRequest.method,
        clientRequest.url,
        clientResponse.statusCode,
        `${durationMs}ms`,
        `ua=${JSON.stringify(userAgent)}`
      ].join(" ")
    );
  });

  pipeline(clientRequest, targetRequest, (error) => {
    if (error) {
      console.error(`[activity-proxy] request pipeline failed: ${error.message}`);
    }
  });
});

server.listen(listenPort, () => {
  console.log(`[activity-proxy] listening on http://localhost:${listenPort}`);
  console.log(`[activity-proxy] forwarding to http://${targetHost}:${targetPort}`);
  console.log(`[activity-proxy] forwarding /api and /socket.io to http://${apiHost}:${apiPort}`);
});

server.on("upgrade", (clientRequest, clientSocket, head) => {
  const requestUrl = new URL(clientRequest.url ?? "/", `http://${clientRequest.headers.host ?? "localhost"}`);
  if (!requestUrl.pathname.startsWith("/socket.io/")) {
    clientSocket.destroy();
    return;
  }

  const targetSocket = net.connect(apiPort, apiHost, () => {
    targetSocket.write(`${clientRequest.method} ${clientRequest.url} HTTP/${clientRequest.httpVersion}\r\n`);
    for (const [name, value] of Object.entries(clientRequest.headers)) {
      if (name.toLowerCase() === "host") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          targetSocket.write(`${name}: ${item}\r\n`);
        }
      } else if (value !== undefined) {
        targetSocket.write(`${name}: ${value}\r\n`);
      }
    }
    targetSocket.write(`host: ${apiHost}:${apiPort}\r\n`);
    targetSocket.write("\r\n");
    targetSocket.write(head);
    targetSocket.pipe(clientSocket);
    clientSocket.pipe(targetSocket);
  });

  targetSocket.on("error", (error) => {
    console.error(`[activity-proxy] websocket proxy failed: ${error.message}`);
    clientSocket.destroy();
  });
});
