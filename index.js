require("dotenv").config();
const express = require("express");
const multer = require("multer");
const {
    GoogleGenerativeAI,
    HarmCategory,
    HarmBlockThreshold,
} = require("@google/generative-ai");

const app = express();
app.use("/v1", (req, res, next) => app(req, res, next));
app.use(require("pino-http")({ logger: require("pino")() }));
app.set("trust proxy", 1);
app.use(require("express-rate-limit")({ windowMs: 60000, limit: 300 }));
app.use(require("helmet").contentSecurityPolicy({ useDefaults: false, directives: { "default-src": ["'self'", "https:", "data:", "blob:"], "script-src": ["'self'", "https:", "'unsafe-inline'"], "script-src-attr": ["'unsafe-inline'"], "style-src": ["'self'", "https:", "'unsafe-inline'"], "connect-src": ["'self'", "https:", "wss:"], "object-src": ["'none'"], "base-uri": ["'self'"], "frame-ancestors": ["'self'"] } }));
app.use(require("helmet").hsts({ maxAge: 31536000 }));
app.use((req, res, next) => {
  if (req.headers["x-forwarded-proto"] === "http") {
    return res.redirect(301, "https://" + req.headers.host + req.originalUrl);
  }
  next();
});
app.use(require("helmet")({ contentSecurityPolicy: { useDefaults: false, directives: { "default-src": ["'self'", "https:", "data:", "blob:"], "script-src": ["'self'", "https:", "'unsafe-inline'"], "script-src-attr": ["'unsafe-inline'"], "style-src": ["'self'", "https:", "'unsafe-inline'"], "connect-src": ["'self'", "https:", "wss:"], "object-src": ["'none'"], "base-uri": ["'self'"], "frame-ancestors": ["'self'"] } }, crossOriginResourcePolicy: { policy: "cross-origin" } }));
if (!require("prom-client").register.getSingleMetric("process_cpu_seconds_total")) {
  require("prom-client").collectDefaultMetrics();
}
app.get("/metrics", async (req, res) => {
  res.set("Content-Type", require("prom-client").register.contentType);
  res.end(await require("prom-client").register.metrics());
});
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));
app.use(require("cors")({ origin: process.env.CORS_ORIGIN }));
const upload = multer({ storage: multer.memoryStorage() });
const MODEL_NAME = "gemini-1.5-pro";
const API_KEY = process.env.GOOGLE_API_KEY;

app.set("view engine", "ejs");
app.set("views", `${__dirname}/views`);
app.use(express.static(`${__dirname}/public`));

app.get("/", (req, res) => {
    res.render("index", { carInfo: null });
});

app.post("/upload", upload.single("image"), async (req, res) => {
    const imageBuffer = req.file ? req.file.buffer : null;
    if (!imageBuffer) {
        return res.status(400).json({ error: "No image file provided" });
    }

    try {
        const carInfoJson = await getCarInfo(imageBuffer);
        console.log("Server response:", carInfoJson);
        const carInfo = JSON.parse(carInfoJson);
        if (carInfo.error) {
            res.status(400).json({ error: carInfo.error });
        } else {
            carInfo.imageBase64 = imageBuffer.toString("base64");
            res.json({ carInfo });
        }
    } catch (error) {
        console.error("Error:", error);
        if (error.name === "GoogleGenerativeAIFetchError") {
            console.error("Google API Error:", error);
            res.status(500).json({
                error: "A server error occurred at Google's API. Please retry later.",
            });
        } else {
            res.status(500).json({
                error: "An unexpected error occurred on the server.",
            });
        }
    }
});
app.use((err, req, res, next) => {
  const status = err.status || 500;
  res.status(status).json({ error: { message: "Request failed", status } });
});

const getCarInfo = async (imageBuffer) => {
    const genAI = new GoogleGenerativeAI(API_KEY);
    const model = genAI.getGenerativeModel({ model: MODEL_NAME });

    const generationConfig = {
        temperature: 0.9,
        topK: 32,
        topP: 0.95,
        maxOutputTokens: 1024,
    };

    const safetySettings = [
        {
            category: HarmCategory.HARM_CATEGORY_HARASSMENT,
            threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
        },
        {
            category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
            threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
        },
        {
            category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
            threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
        },
        {
            category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
            threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
        },
    ];

    const parts = [
        {
            text: `Accurately identify the vehicle model, manufacturer, color, and year with your analysis. Please respond in the following JSON format:

      {
        "vehicle": {
          "manufacturer": "string",
          "model": "string",
          "color": "string",
          "year": "string"
        }
      }

      If the image does not contain a vehicle, respond in this format:
      {
        "error": "The image does not contain a vehicle."
      }

      Example responses:

      For a successful identification:
      {
        "vehicle": {
          "manufacturer": "Toyota",
          "model": "Camry",
          "color": "White",
          "year": "2020"
        }
      }

      If the vehicle's year cannot be exactly determined, provide the range in the format "YYYY-YYYY" (e.g., "2002-2006"). Example:
      {
        "vehicle": {
          "manufacturer": "Honda",
          "model": "Civic",
          "color": "Black",
          "year": "2002-2006"
        }
      }`,
        },
        {
            inlineData: {
                mimeType: "image/jpeg",
                data: imageBuffer.toString("base64"),
            },
        },
    ];

    const result = await model.generateContent({
        contents: [{ role: "user", parts }],
        generationConfig,
        safetySettings,
    });

    const response = result.response;
    return response
        .text()
        .replace(/```json/g, "")
        .replace(/```/g, "");
};

const port = process.env.PORT || 3000;
const server = app.listen(port, () => {
    console.log(`App is running on port ${port}`);
});
process.on("SIGTERM", () => {
  server.close(() => {
    process.exit(0);
  });
});
