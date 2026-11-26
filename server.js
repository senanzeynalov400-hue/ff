require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const { pool, initDb } = require("./db");
const { createToken, requireAuth } = require("./auth");

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be set to a random string of at least 32 characters.");
}

const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN === "*" ? true : process.env.CORS_ORIGIN.split(","),
  allowedHeaders: ["Content-Type", "Authorization"],
  methods: ["GET", "POST", "OPTIONS"]
}));
app.use(express.json({ limit: "20kb" }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Çok fazla deneme. Biraz sonra tekrar dene." }
});

function cleanPlayer(row) {
  return {
    id: String(row.id),
    username: row.username,
    email: row.email,
    gold: Number(row.gold),
    diamonds: Number(row.diamonds),
    level: row.level,
    createdAt: row.created_at
  };
}

app.get("/health", (_req, res) => res.json({ ok: true, service: "game-account-api" }));

app.post("/api/auth/register", authLimiter, async (req, res, next) => {
  try {
    const username = String(req.body.username || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
      return res.status(400).json({ error: "Kullanıcı adı 3-20 karakter olmalı; harf, rakam ve _ kullanılabilir." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ error: "Geçerli bir e-posta adresi gir." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: "Şifre 8-72 karakter arasında olmalı." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO players (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, username, email, gold, diamonds, level, created_at`,
      [username, email, passwordHash]
    );

    const player = cleanPlayer(result.rows[0]);
    return res.status(201).json({ token: createToken(result.rows[0]), player });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ error: "Bu kullanıcı adı veya e-posta zaten kullanılıyor." });
    }
    next(err);
  }
});

app.post("/api/auth/login", authLimiter, async (req, res, next) => {
  try {
    const login = String(req.body.login || "").trim();
    const password = String(req.body.password || "");

    if (!login || !password) {
      return res.status(400).json({ error: "E-posta/kullanıcı adı ve şifre gerekli." });
    }

    const result = await pool.query(
      `SELECT id, username, email, password_hash, gold, diamonds, level, created_at
       FROM players WHERE LOWER(email) = LOWER($1) OR LOWER(username) = LOWER($1) LIMIT 1`,
      [login]
    );

    const row = result.rows[0];
    if (!row || !(await bcrypt.compare(password, row.password_hash))) {
      return res.status(401).json({ error: "Giriş bilgileri hatalı." });
    }

    return res.json({ token: createToken(row), player: cleanPlayer(row) });
  } catch (err) {
    next(err);
  }
});

app.get("/api/me", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, username, email, gold, diamonds, level, created_at
       FROM players WHERE id = $1`,
      [req.auth.sub]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Oyuncu bulunamadı." });
    return res.json({ player: cleanPlayer(result.rows[0]) });
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Sunucu hatası." });
});

const port = Number(process.env.PORT || 10000);
initDb()
  .then(() => app.listen(port, "0.0.0.0", () => {
    console.log(`Game account API listening on port ${port}`);
  }))
  .catch(err => {
    console.error("Database initialization failed:", err);
    process.exit(1);
  });
