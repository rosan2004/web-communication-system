import express from "express";
import multer from "multer";
import admin from "firebase-admin";
import fs from "fs";
import path from "path";
import cors from "cors";
import pdfPoppler from "pdf-poppler";

const app = express();
app.use(cors());
app.use(express.json());

// Configure multer for temporary file storage
const upload = multer({ dest: "uploads/" });

// Initialize Firebase Admin
const serviceAccount = JSON.parse(fs.readFileSync("serviceAccountKey.json", "utf8"));

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  storageBucket: "YOUR_PROJECT_ID.appspot.com", // 🔹 Replace this with your Firebase project ID
});

const bucket = admin.storage().bucket();

// --- ROUTE: Upload PDF and convert to images ---
/**
 * Convert an uploaded PDF to PNG images and return Firebase download links.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {Promise<void>}
 */
app.post("/convert/pdf-to-image", upload.single("file"), async (req, res) => {
  const pdfPath = req.file.path;
  const outputDir = "converted";
  const fileName = path.basename(pdfPath, path.extname(pdfPath));

  try {
    // Ensure output directory exists
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

    console.log("🟡 Converting PDF to images...");
    const options = {
      format: "png",
      out_dir: outputDir,
      out_prefix: fileName,
      page: null, // convert all pages
    };

    // Convert PDF to PNG images
    await pdfPoppler.convert(pdfPath, options);

    console.log("🟢 Conversion completed. Uploading to Firebase...");

    // Find all converted PNG files
    const convertedFiles = fs
      .readdirSync(outputDir)
      .filter((f) => f.startsWith(fileName) && f.endsWith(".png"));

    const urls = [];

    for (const img of convertedFiles) {
      const localPath = path.join(outputDir, img);
      const destination = `converted/${img}`;

      await bucket.upload(localPath, {
        destination,
        metadata: { contentType: "image/png" },
      });

      // Get downloadable URL (valid for 1 hour)
      const [url] = await bucket.file(destination).getSignedUrl({
        action: "read",
        expires: Date.now() + 60 * 60 * 1000,
      });

      urls.push(url);
    }

    // Cleanup temporary files
    fs.unlinkSync(pdfPath);
    convertedFiles.forEach((f) => fs.unlinkSync(path.join(outputDir, f)));

    console.log("✅ Upload completed.");

    res.json({
      success: true,
      message: "PDF converted and uploaded successfully",
      imageLinks: urls,
    });
  } catch (error) {
    console.error("❌ Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// --- DEFAULT ROUTE ---
/**
 * Report that the file utility service is running.
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @returns {void}
 */
app.get("/", (req, res) => {
  res.send("🚀 File Utility Backend Running Successfully!");
});

app.listen(5000, () => console.log("✅ Server running on http://localhost:5000"));
