const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "enquiries.csv");
const PORT = Number(process.env.PORT) || 3000;
const ENQUIRY_TO_EMAIL = "kkjournals2014@gmail.com";
const ENQUIRY_FROM_EMAIL = process.env.ENQUIRY_FROM_EMAIL || "";
const CSV_HEADER = "Submitted At,Form Type,Name,Email,Phone,Alternate Phone,City,State,Qualification,Service,Requirements\r\n";
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(body));
}

function csvCell(value) {
  let text = String(value ?? "").replace(/[\r\n]+/g, " ").trim();
  if (/^[=+@-]/.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}

async function emailEnquiry(fields) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !ENQUIRY_FROM_EMAIL) {
    return { sent: false, reason: "Email delivery is not configured on the server." };
  }

  const lines = [
    `Form: ${fields.formType}`,
    `Name: ${fields.name}`,
    `Email: ${fields.email}`,
    `Phone: ${fields.phone || "Not provided"}`,
    fields.alternatePhone ? `Alternate phone: ${fields.alternatePhone}` : "",
    fields.city ? `City: ${fields.city}` : "",
    fields.state ? `State: ${fields.state}` : "",
    fields.qualification ? `Qualification: ${fields.qualification}` : "",
    `Service: ${fields.service}`,
    "",
    "Requirements:",
    fields.requirements,
  ].filter(Boolean);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: ENQUIRY_FROM_EMAIL,
      to: [ENQUIRY_TO_EMAIL],
      reply_to: fields.email,
      subject: `New ${fields.formType} enquiry from ${fields.name}`,
      text: lines.join("\n"),
    }),
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Email service returned ${response.status}: ${details.slice(0, 300)}`);
  }
  return { sent: true };
}

async function saveEnquiry(request, response) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 16_000) {
      sendJson(response, 413, { error: "Enquiry is too large." });
      return;
    }
  }

  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    sendJson(response, 400, { error: "Please send a valid enquiry." });
    return;
  }

  const formType = input.formType === "admission" ? "Admission" : "Contact";
  const value = (key, limit) => String(input[key] ?? "").trim().slice(0, limit);
  const name = value("name", 180);
  const email = value("email", 180);
  const phone = value("phone", 40);
  const alternatePhone = value("alternatePhone", 40);
  const city = value("city", 120);
  const state = value("state", 120);
  const qualification = value("qualification", 180);
  const service = value("service", 180);
  const requirements = value("requirements", 5000);

  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !service || requirements.length < 15) {
    sendJson(response, 400, { error: "Please check the required fields and try again." });
    return;
  }
  if (input.agree !== true || (formType === "Admission" && (!phone || !city || !state || !qualification))) {
    sendJson(response, 400, { error: "Please complete the required admission enquiry fields." });
    return;
  }

  const row = [new Date().toISOString(), formType, name, email, phone, alternatePhone, city, state, qualification, service, requirements]
    .map(csvCell)
    .join(",") + "\r\n";

  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    let needsHeader = false;
    try {
      const stat = await fs.stat(DATA_FILE);
      needsHeader = stat.size === 0;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      needsHeader = true;
    }
    await fs.appendFile(DATA_FILE, (needsHeader ? CSV_HEADER : "") + row, "utf8");
    try {
      const delivery = await emailEnquiry({
        formType, name, email, phone, alternatePhone, city, state, qualification, service, requirements,
      });
      sendJson(response, 201, {
        saved: true,
        emailed: delivery.sent,
        message: delivery.sent
          ? "Your enquiry has been sent to KK Journals."
          : "Your enquiry was saved, but automatic email delivery is not ready yet.",
      });
    } catch (error) {
      console.error("Could not email enquiry:", error.message);
      sendJson(response, 201, {
        saved: true,
        emailed: false,
        message: "Your enquiry was saved, but the email could not be sent. Please contact us by email or phone.",
      });
    }
  } catch (error) {
    console.error("Could not save enquiry:", error.message);
    sendJson(response, 500, { error: "The enquiry could not be saved. Please contact us by email or phone." });
  }
}

async function serveFile(request, response, pathname) {
  let relativePath;
  try {
    relativePath = decodeURIComponent(pathname).replace(/^[/\\]+/, "");
  } catch {
    response.writeHead(400).end("Bad request");
    return;
  }
  if (!relativePath) relativePath = "index.html";
  if (relativePath.split(/[\\/]/).some((part) => part.startsWith(".")) || relativePath.toLowerCase().startsWith("data/")) {
    response.writeHead(404).end("Not found");
    return;
  }

  const filePath = path.resolve(ROOT, relativePath);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) throw new Error("Not a file");
    const contentType = MIME_TYPES[path.extname(filePath).toLowerCase()];
    if (!contentType || path.basename(filePath).toLowerCase() === "server.js") throw new Error("Not served");
    response.writeHead(200, { "Content-Type": contentType, "X-Content-Type-Options": "nosniff" });
    if (request.method === "HEAD") response.end();
    else response.end(await fs.readFile(filePath));
  } catch {
    response.writeHead(404).end("Not found");
  }
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  if (url.pathname === "/api/enquiries") {
    if (request.method !== "POST") {
      response.writeHead(405, { Allow: "POST" }).end("Method not allowed");
      return;
    }
    await saveEnquiry(request, response);
    return;
  }
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD, POST" }).end("Method not allowed");
    return;
  }
  await serveFile(request, response, url.pathname);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`KK Journals local server: http://127.0.0.1:${PORT}`);
  console.log("Stop the server with Ctrl+C. Enquiries are saved in data/enquiries.csv.");
});
