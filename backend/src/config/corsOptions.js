const DEFAULT_ORIGIN = 'http://localhost:5173';

// CLIENT_ORIGIN holds the address of the website; several are separated by commas.
// Browsers let only these sites read the answers of the API.
function getAllowedOrigins(env = process.env) {
  const origins = (env.CLIENT_ORIGIN || '')
    .split(',')
    // A browser sends the origin without a slash at the end
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return origins.length > 0 ? origins : [DEFAULT_ORIGIN];
}

module.exports = { getAllowedOrigins };
