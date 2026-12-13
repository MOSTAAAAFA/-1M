const jwt = require("jsonwebtoken");

/**
 * Soft authentication: populate req.user when a valid token is present and
 * keep going when it is not. Checkout is guest-capable, so a missing or stale
 * token must never block the request — it only decides whether the resulting
 * order is attached to an account.
 */
module.exports = function softAuth(req, res, next) {
  let token = req.cookies?.auth_token;

  if (!token && req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded) req.user = decoded;
    } catch (err) {
      /* ignore invalid token */
    }
  }

  next();
};
