import express from "express";
import http from "http";
import { Server } from "socket.io";
import dotenv from "dotenv";
import multer from "multer";
import mongoose from "mongoose";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import fetch from "node-fetch";
import FormData from "form-data";
import { Blob } from "buffer";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";

import Message from "./models/Message.js";
import CallLog from "./models/CallLog.js";

dotenv.config();

/* =========================
   App & Server Setup
========================= */
const app = express();
app.set("trust proxy", true);

app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

app.use(express.json({ limit: "100kb" }));

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error("Origin not allowed"));
    }
  }
};

app.use(cors(corsOptions));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-7",
  legacyHeaders: false
});
app.use(apiLimiter);

const server = http.createServer(app);

const io = new Server(server, {
  cors: corsOptions
});

const ADMIN_TOKEN = process.env.ADMIN_TOKEN;

/**
 * Require a bearer token for administrator-only HTTP routes.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
function requireAdmin(req, res, next) {
  if (!ADMIN_TOKEN) {
    return res.status(503).json({ error: "Admin access is not configured" });
  }

  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (token !== ADMIN_TOKEN) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* =========================
   Ensure uploads folder exists
========================= */
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

/* ✅ serve uploaded files */
app.use("/uploads", express.static(uploadsDir));

/* =========================
   MongoDB Connect
========================= */
/**
 * Connect to MongoDB using the MONGO_URI environment variable.
 * @returns {Promise<void>}
 */
async function connectMongo() {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not configured");
    }
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ MongoDB connected");
  } catch (err) {
    console.log("❌ MongoDB connection error:", err.message);
  }
}
connectMongo();

/* =========================
   File Upload Setup
========================= */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter(req, file, callback) {
    const blockedExtensions = /\.(exe|dll|bat|cmd|com|msi|scr|vbs|ps1)$/i;
    if (blockedExtensions.test(file.originalname)) {
      return callback(new Error("This file type is not allowed"));
    }
    callback(null, true);
  }
});

/* =========================
   Stores
========================= */
const visitorStore = new Map(); // visitorId => visitor data
const activeCalls = new Map();  // visitorId => call data

/* =========================
   Geo from IP
========================= */
/**
 * Resolve approximate city and country values for an IP address.
 * @param {string} ip
 * @returns {Promise<{city: string, country: string}>}
 */
async function getGeo(ip) {
  try {
    if (!ip || ip.includes("::")) return { city: "Unknown", country: "Unknown" };
    const res = await fetch(`https://ipapi.co/${ip}/json/`);
    const data = await res.json();
    return {
      city: data.city || "Unknown",
      country: data.country_name || "Unknown"
    };
  } catch {
    return { city: "Unknown", country: "Unknown" };
  }
}

/* =========================
   ✅ GLOBAL ADMIN UPLOADS MANAGER (NEW)
   View + Delete ALL files in /uploads
========================= */
app.get("/admin/uploads", requireAdmin, (req, res) => {
  try {
    const files = fs.readdirSync(uploadsDir).map((name) => {
      const fullPath = path.join(uploadsDir, name);
      const stat = fs.statSync(fullPath);

      return {
        name,
        url: `/uploads/${name}`,
        size: stat.size,
        createdAt: stat.ctime
      };
    });

    files.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(files);
  } catch (err) {
    console.log("❌ /admin/uploads error:", err.message);
    res.status(500).json({ error: "Failed to load uploads" });
  }
});

app.delete("/admin/uploads/:filename", requireAdmin, (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(uploadsDir, filename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: "File not found" });
    }

    fs.unlinkSync(filePath);

    res.json({ success: true });
  } catch (err) {
    console.log("❌ delete /admin/uploads error:", err.message);
    res.status(500).json({ success: false, error: "Delete failed" });
  }
});

/* =========================
   API: Load Chat History
========================= */
app.get("/history/:visitorId", async (req, res) => {
  try {
    const { visitorId } = req.params;
    const msgs = await Message.find({ visitorId }).sort({ createdAt: 1 }).limit(300);
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ error: "History load failed" });
  }
});

/* ✅ Delete chat history (Visitor Clear) */
app.delete("/history/:visitorId", async (req, res) => {
  try {
    const { visitorId } = req.params;
    await Message.deleteMany({ visitorId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

/* =========================
   API: Load Call History
========================= */
app.get("/call-history/:visitorId", async (req, res) => {
  try {
    const { visitorId } = req.params;
    const calls = await CallLog.find({ visitorId }).sort({ createdAt: -1 }).limit(100);
    res.json(calls);
  } catch (err) {
    res.status(500).json({ error: "Call history load failed" });
  }
});

/* ✅ Delete call history */
app.delete("/call-history/:visitorId", async (req, res) => {
  try {
    const { visitorId } = req.params;
    await CallLog.deleteMany({ visitorId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: "Failed to delete call history" });
  }
});

/* =========================
   ✅ API: Admin Sent Files (per visitor)
========================= */
app.get("/files/:visitorId", requireAdmin, async (req, res) => {
  try {
    const { visitorId } = req.params;

    const files = await Message.find({
      visitorId,
      from: "admin",
      text: { $regex: "📎 File:", $options: "i" }
    })
      .sort({ createdAt: -1 })
      .limit(300);

    res.json(files);
  } catch (err) {
    console.log("❌ Files load error:", err.message);
    res.status(500).json({ error: "Files load failed" });
  }
});

/* ✅ Delete Admin file */
app.delete("/files/:messageId", requireAdmin, async (req, res) => {
  try {
    const { messageId } = req.params;

    const msg = await Message.findById(messageId);
    if (!msg) return res.status(404).json({ success: false, error: "Message not found" });

    const lines = (msg.text || "").split("\n").map(x => x.trim()).filter(Boolean);
    const fileLine = lines.find(l => l.includes("/uploads/"));

    if (fileLine) {
      const fileName = fileLine.split("/uploads/")[1];
      const fullPath = path.join(__dirname, "uploads", fileName);

      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }

    await Message.findByIdAndDelete(messageId);
    res.json({ success: true });
  } catch (err) {
    console.log("❌ File delete error:", err.message);
    res.status(500).json({ success: false, error: "Delete failed" });
  }
});

/* =========================
   ✅ API: Visitor Uploaded Files (per visitor)
   FIXES: "Files load failed!"
========================= */
app.get("/visitor-files/:visitorId", requireAdmin, async (req, res) => {
  try {
    const { visitorId } = req.params;

    const files = await Message.find({
      visitorId,
      from: "visitor",
      text: { $regex: "📎 File:", $options: "i" }
    }).sort({ createdAt: -1 });

    res.json(files);
  } catch (err) {
    console.log("❌ /visitor-files error:", err.message);
    res.status(500).json({ error: "Visitor files load failed" });
  }
});

/* ✅ Delete Visitor file (Admin Only) */
app.delete("/visitor-files/:messageId", requireAdmin, async (req, res) => {
  try {
    const { messageId } = req.params;

    const msg = await Message.findById(messageId);
    if (!msg) return res.status(404).json({ success: false, error: "Message not found" });

    if (msg.from !== "visitor") {
      return res.status(403).json({ success: false, error: "Not a visitor file message" });
    }

    const lines = (msg.text || "").split("\n").map(x => x.trim()).filter(Boolean);
    const fileLine = lines.find(l => l.includes("/uploads/"));

    if (fileLine) {
      const fileName = fileLine.split("/uploads/")[1];
      const fullPath = path.join(__dirname, "uploads", fileName);

      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }

    await Message.findByIdAndDelete(messageId);
    res.json({ success: true });
  } catch (err) {
    console.log("❌ Visitor file delete error:", err.message);
    res.status(500).json({ success: false, error: "Delete failed" });
  }
});

/* =========================
   ✅ Admin Upload file -> visitor
========================= */
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    const visitorId = req.body?.visitorId;
    const name = req.body?.name || "Unknown";

    if (!visitorId) return res.status(400).json({ error: "visitorId missing" });
    if (!file) return res.status(400).json({ error: "No file uploaded" });

    // ✅ get visitor ip from nginx proxy headers
    const ip =
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.headers["x-real-ip"] ||
      req.socket?.remoteAddress ||
      "Unknown";

    // ✅ Get geo
    let city = "Unknown";
    let country = "Unknown";
    try {
      const geoRes = await fetch(`https://ipapi.co/${ip}/json/`);
      const geoData = await geoRes.json();
      city = geoData.city || "Unknown";
      country = geoData.country_name || "Unknown";
    } catch {}

    // ✅ save file in uploads folder
    const safeName =
      Date.now() + "_" + file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");

    const savePath = path.join(__dirname, "uploads", safeName);
    fs.writeFileSync(savePath, file.buffer);

    const fileUrl = `/uploads/${safeName}`;

    // ✅ save in MongoDB (visitor file msg)
    await Message.create({
      visitorId,
      visitorName: name,
      from: "visitor",
      text: `📎 File: ${file.originalname}\n${fileUrl}`
    });

    // ✅ realtime to admin panel (shows in chat)
    io.emit("visitor-msg", {
      visitorId,
      name,
      msg: `📎 File: ${file.originalname}\n${fileUrl}`
    });

    // ✅ SEND FILE TO TELEGRAM ✅
    if (process.env.BOT_TOKEN && process.env.ADMIN_CHAT_ID) {
      const caption =
        `📎 Visitor File Upload\n\n` +
        `🌐 Site: rosan.engineer\n` +
        `👤 Name: ${name}\n` +
        `🆔 Visitor ID: ${visitorId}\n` +
        `📍 Location: ${city}, ${country}\n` +
        `🌍 IP: ${ip}\n\n` +
        `📁 File: ${file.originalname}`;

      const form = new FormData();
      form.append("chat_id", process.env.ADMIN_CHAT_ID);
      form.append("caption", caption);

      // ✅ IMPORTANT: use file.buffer directly with form-data
      form.append("document", file.buffer, {
        filename: file.originalname,
        contentType: file.mimetype
      });

      const tgRes = await fetch(
        `https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendDocument`,
        {
          method: "POST",
          body: form,
          headers: form.getHeaders()
        }
      );

      const tgData = await tgRes.json();
      if (!tgData.ok) {
        console.log("❌ Telegram file upload failed:", tgData);
      }
    }

    return res.json({ success: true, fileUrl });
  } catch (err) {
    console.error("❌ Visitor upload error:", err.message);
    res.status(500).json({ error: "Upload failed" });
  }
});

/* ✅ Administrator upload -> visitor */
app.post("/admin-upload", requireAdmin, upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    const visitorId = req.body?.visitorId;

    if (!visitorId) return res.status(400).json({ error: "visitorId missing" });
    if (!file) return res.status(400).json({ error: "No file uploaded" });

    const safeName =
      Date.now() + "_" + file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    const savePath = path.join(__dirname, "uploads", safeName);
    fs.writeFileSync(savePath, file.buffer);

    const fileUrl = `/uploads/${safeName}`;
    const saved = await Message.create({
      visitorId,
      visitorName: "Admin",
      from: "admin",
      text: `📎 File: ${file.originalname}\n${fileUrl}`
    });

    io.emit("admin-msg", {
      visitorId,
      msg: `📎 File: ${file.originalname}\n${fileUrl}`,
      messageId: saved._id.toString()
    });

    return res.json({ success: true, fileUrl });
  } catch (err) {
    console.error("❌ Admin upload error:", err.message);
    return res.status(500).json({ error: "Upload failed" });
  }
});


/* =========================
   Telegram Webhook Reply (optional)
========================= */
app.post("/telegram", async (req, res) => {
  try {
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (
      webhookSecret &&
      req.headers["x-telegram-bot-api-secret-token"] !== webhookSecret
    ) {
      return res.sendStatus(401);
    }

    const msg = req.body?.message?.text || "";

    if (msg.startsWith("/reply")) {
      const parts = msg.split(" ");
      const visitorId = parts[1];
      const reply = parts.slice(2).join(" ");

      await Message.create({
        visitorId,
        visitorName: "Admin",
        from: "admin",
        text: reply
      });

      io.emit("admin-msg", { visitorId, msg: reply });
    }

    if (msg === "/typing") {
      io.emit("admin-typing");
    }

    res.sendStatus(200);
  } catch (e) {
    res.sendStatus(200);
  }
});

/* =========================
   Socket.IO Logic
========================= */
io.on("connection", (socket) => {
  socket.isAdmin =
    Boolean(ADMIN_TOKEN) &&
    socket.handshake.auth?.token === ADMIN_TOKEN;

  const ip =
    socket.handshake.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    socket.handshake.headers["x-real-ip"] ||
    socket.handshake.address ||
    "Unknown";

  console.log("🟢 Connected:", socket.id, "IP:", ip);

  /* Visitor Register */
  socket.on("visitor-register", async ({ visitorId, name }) => {
    if (!visitorId) return;

    const cleanedName = (name || "Unknown").trim();
    const geo = await getGeo(ip);

    const data = {
      visitorId,
      name: cleanedName,
      ip,
      city: geo.city,
      country: geo.country,
      lastSeen: Date.now(),
      online: true,
      socketId: socket.id
    };

    visitorStore.set(visitorId, data);
    io.emit("visitor-online", data);

    console.log("✅ Visitor registered:", visitorId, cleanedName, ip, geo.city, geo.country);
  });

  /* Visitor Message */
 socket.on("visitor-message", async ({ visitorId, name, msg }) => {
  try {
    const cleanedName = (name || "Unknown").trim();
    const textMsg = (msg || "").trim();
    if (!visitorId || !textMsg) return;

    // ✅ Save in MongoDB
    await Message.create({
      visitorId,
      visitorName: cleanedName,
      from: "visitor",
      text: textMsg
    });

    // ✅ Live to Admin Panel
    io.emit("visitor-msg", { visitorId, name: cleanedName, msg: textMsg });

    // ✅ Telegram notify
    if (process.env.BOT_TOKEN && process.env.ADMIN_CHAT_ID) {
      const geo = await getGeo(ip);

      const mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        geo.city + " " + geo.country
      )}`;

      const telegramText = `
📩 Message from rosan.engineer

👤 Name: ${cleanedName}
💬 ${textMsg}

🌐 IP: ${ip}
📍 Location: ${geo.city}, ${geo.country}
🗺 Map: ${mapLink}

🆔 Visitor ID: ${visitorId}

✅ Reply using:
 /reply ${visitorId} your message
      `;

      await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: process.env.ADMIN_CHAT_ID,
          text: telegramText
        })
      });
    }
  } catch (err) {
    console.error("❌ visitor-message error:", err.message);
  }
});


  /* Typing */
  socket.on("typing", () => {
    socket.broadcast.emit("typing");
  });

  /* Admin Send */
  socket.on("admin-send", async ({ visitorId, msg }) => {
    if (!socket.isAdmin) return;

    try {
      const textMsg = (msg || "").trim();
      if (!visitorId || !textMsg) return;

      const saved = await Message.create({
        visitorId,
        visitorName: "Admin",
        from: "admin",
        text: textMsg
      });

      io.emit("admin-msg", {
        visitorId,
        msg: textMsg,
        messageId: saved._id.toString()
      });

    } catch (err) {
      console.error("❌ admin-send error:", err.message);
    }
  });

  /* Delivered / Seen */
  socket.on("message-delivered", async ({ messageId }) => {
    try {
      if (!messageId) return;

      const msg = await Message.findByIdAndUpdate(
        messageId,
        { deliveredAt: new Date() },
        { new: true }
      );

      if (!msg) return;

      io.emit("message-status", {
        messageId,
        deliveredAt: msg.deliveredAt,
        seenAt: msg.seenAt
      });
    } catch (e) {}
  });

  socket.on("message-seen", async ({ messageId }) => {
    try {
      if (!messageId) return;

      const msg = await Message.findByIdAndUpdate(
        messageId,
        { seenAt: new Date() },
        { new: true }
      );

      if (!msg) return;

      io.emit("message-status", {
        messageId,
        deliveredAt: msg.deliveredAt,
        seenAt: msg.seenAt
      });
    } catch (e) {}
  });

  /* =========================
     ✅ CALL SYSTEM (PRIVATE)
  ========================= */
  socket.on("call-request", async ({ visitorId, name, type }) => {
    if (!visitorId || !name) return;

    const roomId = `call_${visitorId}`;
    const callType = type || "audio";

    const callDoc = await CallLog.create({
      visitorId,
      visitorName: name,
      type: callType,
      status: "missed",
      startedAt: new Date()
    });

    activeCalls.set(visitorId, {
      visitorId,
      name,
      socketId: socket.id,
      roomId,
      type: callType,
      callLogId: callDoc._id.toString(),
      startedAt: Date.now()
    });

    socket.join(roomId);

    io.emit("incoming-call", {
      visitorId,
      name,
      roomId,
      type: callType,
      time: Date.now()
    });

    socket.emit("call-status", { status: "ringing" });
  });

  socket.on("call-accept", async ({ visitorId }) => {
    if (!socket.isAdmin) return;

    const call = activeCalls.get(visitorId);
    if (!call) return;

    socket.join(call.roomId);

    await CallLog.findByIdAndUpdate(call.callLogId, {
      status: "accepted"
    });

    io.to(call.roomId).emit("call-status", { status: "accepted" });
  });

  socket.on("call-reject", async ({ visitorId }) => {
    if (!socket.isAdmin) return;

    const call = activeCalls.get(visitorId);
    if (!call) return;

    await CallLog.findByIdAndUpdate(call.callLogId, {
      status: "rejected",
      endedAt: new Date(),
      durationSeconds: 0
    });

    io.to(call.roomId).emit("call-status", { status: "rejected" });
    io.to(call.roomId).emit("call-ended");

    activeCalls.delete(visitorId);
  });

  socket.on("webrtc-offer", ({ visitorId, offer }) => {
    const call = activeCalls.get(visitorId);
    if (!call) return;
    socket.to(call.roomId).emit("webrtc-offer", { visitorId, offer });
  });

  socket.on("webrtc-answer", ({ visitorId, answer }) => {
    const call = activeCalls.get(visitorId);
    if (!call) return;
    socket.to(call.roomId).emit("webrtc-answer", { visitorId, answer });
  });

  socket.on("webrtc-ice-candidate", ({ visitorId, candidate }) => {
    const call = activeCalls.get(visitorId);
    if (!call) return;
    socket.to(call.roomId).emit("webrtc-ice-candidate", { visitorId, candidate });
  });

  socket.on("end-call", async ({ visitorId }) => {
    const call = activeCalls.get(visitorId);
    if (!call) return;

    const durationSeconds = Math.floor((Date.now() - call.startedAt) / 1000);

    await CallLog.findByIdAndUpdate(call.callLogId, {
      status: "ended",
      endedAt: new Date(),
      durationSeconds
    });

    io.to(call.roomId).emit("call-ended");
    activeCalls.delete(visitorId);
  });

  /* Disconnect */
  socket.on("disconnect", () => {
    console.log("🔴 Disconnected:", socket.id, "IP:", ip);

    for (const [vid, info] of visitorStore.entries()) {
      if (info.socketId === socket.id) {
        const offlineData = {
          visitorId: info.visitorId,
          name: info.name,
          ip: info.ip,
          city: info.city,
          country: info.country,
          lastSeen: Date.now(),
          online: false
        };

        visitorStore.set(vid, { ...info, ...offlineData });
        io.emit("visitor-offline", offlineData);
        break;
      }
    }
  });
});

/* =========================
   Start Server
========================= */
const PORT = Number(process.env.PORT || 3000);
server.listen(PORT, () => {
  console.log(`🚀 Chat server running on port ${PORT}`);
});
