const express = require("express");
const bodyParser = require("body-parser");
const fs = require("fs");
const path = require("path");
const { createCanvas, loadImage } = require("canvas");
const QRCode = require("qrcode");

const app = express();
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public")); // serve HTML

// Paths
const TEMPLATE_PATH = path.join(__dirname, "ticket_template.png");
const OUTPUT_DIR = path.join(__dirname, "tickets");
if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR);

// Coordinates for drawing
const coords = {
  price: { x: 6240, y: 1520 },
  ticketID: { x: 10268, y: 1270 },
  qr: { x: 9600, y: 2100, size: 1750 }
};

// Generate ticket ID format T7S1YY001
function generateTicketID(sessionCode, index) {
  const year = new Date().getFullYear().toString().slice(-2);
  const number = String(index + 1).padStart(3, "0");
  return `T7${sessionCode}${year}${number}`;
}

// Generate a single ticket
async function generateTicket(session, price, index) {
  const sessionCode = session === "session1" ? "S1" : "S2";
  const ticketID = generateTicketID(sessionCode, index);

  // Load template
  const template = await loadImage(TEMPLATE_PATH);
  const canvas = createCanvas(template.width, template.height);
  const ctx = canvas.getContext("2d");

  // Draw background
  ctx.drawImage(template, 0, 0);

  // Draw price
  ctx.font = "bold 224px Arial";
  ctx.fillStyle = "#ffffffff";
  ctx.textBaseline = "top";
  ctx.fillText(`₹${price}`, coords.price.x, coords.price.y);

  // Draw ticket ID
  ctx.font = "bold 224px Arial";
  ctx.fillStyle = "#000000ff";
  ctx.fillText(ticketID, coords.ticketID.x, coords.ticketID.y);

  // Generate QR code
  const qrDataURL = await QRCode.toDataURL(ticketID, { margin: 0, scale: 6 });
  const qrImage = await loadImage(qrDataURL);
  ctx.drawImage(qrImage, coords.qr.x, coords.qr.y, coords.qr.size, coords.qr.size);

  // Save PNG
  const outPath = path.join(OUTPUT_DIR, `${ticketID}.png`);
  fs.writeFileSync(outPath, canvas.toBuffer("image/png"));
  console.log(`✅ Ticket generated: ${outPath}`);
}

// Serve form
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "form.html"));
});

// Handle form submission
app.post("/generate", async (req, res) => {
  const { session, quantity } = req.body;
  const qty = parseInt(quantity);
  const price = session === "1" ? 500 : 800;

  for (let i = 0; i < qty; i++) {
    await generateTicket(`session${session}`, price, i);
  }

  res.send(`${qty} tickets for Session ${session} generated successfully!`);
});

// Start server
app.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});
