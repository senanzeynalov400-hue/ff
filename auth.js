const jwt = require("jsonwebtoken");

function createToken(player) {
  return jwt.sign(
    { sub: String(player.id), username: player.username },
    process.env.JWT_SECRET,
    { expiresIn: "7d", issuer: "game-account-api", audience: "game-client" }
  );
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Giriş gerekli." });
  }

  try {
    req.auth = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "game-account-api",
      audience: "game-client"
    });
    next();
  } catch {
    return res.status(401).json({ error: "Oturum geçersiz veya süresi dolmuş." });
  }
}

module.exports = { createToken, requireAuth };
