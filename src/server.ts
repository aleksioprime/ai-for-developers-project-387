import { readFile } from "node:fs/promises";
import { createServer, type IncomingMessage } from "node:http";
import { extname } from "node:path";

import { CalendarError, calendar } from "./calendar.ts";

async function jsonBody(req: IncomingMessage): Promise<unknown> {
  let body = "";
  req.setEncoding("utf8");
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8192) throw new CalendarError("Слишком большой запрос");
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new CalendarError("Некорректный JSON");
  }
}

async function api(req: IncomingMessage, url: URL, data: ReturnType<typeof calendar>) {
  switch (`${req.method} ${url.pathname}`) {
    case "GET /api/meetings":
      return data.listMeetings();
    case "POST /api/meetings":
      return data.createMeeting(await jsonBody(req));
    case "GET /api/slots":
      return data.slots(url.searchParams.get("meetingId"));
    case "GET /api/bookings":
      return data.upcoming();
    case "POST /api/bookings":
      return data.book(await jsonBody(req));
    default:
      throw new CalendarError("Маршрут не найден", 404);
  }
}

const mime: Record<string, string> = {
  ".css": "text/css",
  ".js": "text/javascript",
  ".html": "text/html",
};
export function server() {
  const data = calendar();
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const path = url.pathname;
      if (path.startsWith("/api/")) {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        try {
          res.end(JSON.stringify(await api(req, url, data)));
        } catch (error) {
          const failure =
            error instanceof CalendarError ? error : new CalendarError("Ошибка сервера", 500);
          res.writeHead(failure.status).end(JSON.stringify({ message: failure.message }));
        }
        return;
      }
      if (path === "/health") {
        res.writeHead(200, { "content-type": "application/json" }).end('{"ok":true}');
        return;
      }
      const file = path === "/" ? "index.html" : path.slice(1);
      if (!/^(index\.html|assets\/[\w.-]+\.(js|css))$/.test(file)) {
        res.writeHead(404).end();
        return;
      }
      const fileData = await readFile(new URL(`../dist/${file}`, import.meta.url));
      res.writeHead(200, { "content-type": `${mime[extname(file)]}; charset=utf-8` }).end(fileData);
    } catch {
      res.writeHead(404).end();
    }
  });
}
if (import.meta.main)
  server().listen(Number(process.env.PORT ?? 3000), process.env.HOST ?? "127.0.0.1");
