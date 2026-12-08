require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./config/db');
const cache = require('./utils/cache');
const groups = require('./repositories/groups');

const app = express();

const corsOrigin = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*';
app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected', message: err.message });
  }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/groups', require('./routes/groups'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/organizer', require('./routes/organizer'));
app.use('/api/uploads', require('./routes/uploads'));

// Close groups past their deadline, then drop cached responses so the settled state is visible
function closeExpiredGroups() {
  const closedIds = groups.closeExpired();
  if (closedIds.length === 0) {
    return;
  }
  for (const id of closedIds) {
    cache.del(`groups:${id}`);
    cache.del(`groups:${id}:items`);
  }
  cache.delByPrefix('groups:list:');
}

closeExpiredGroups();
setInterval(closeExpiredGroups, 30 * 1000).unref();

app.use((req, res) => {
  res.status(404).json({ message: 'Not Found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal Server Error' });
});

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});