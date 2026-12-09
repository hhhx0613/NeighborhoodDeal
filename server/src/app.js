require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./config/db');
const cache = require('./utils/cache');
const groups = require('./repositories/groups');
const orders = require('./repositories/orders');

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

// End groups past their deadline, then drop cached responses so the settled state is visible
function endExpiredGroups() {
  const endedIds = groups.endExpired();
  if (endedIds.length === 0) {
    return;
  }
  for (const id of endedIds) {
    cache.del(`groups:${id}`);
    cache.del(`groups:${id}:items`);
  }
  cache.delByPrefix('groups:list:');
}

endExpiredGroups();
setInterval(endExpiredGroups, 30 * 1000).unref();

// Cancel unpaid orders after 15 minutes, then drop cached items so restocked quantities are visible
function cancelExpiredOrders() {
  const cancelled = orders.cancelExpired(15);
  if (cancelled.length === 0) {
    return;
  }
  for (const { group_id: groupId } of cancelled) {
    cache.del(`groups:${groupId}:items`);
  }
  cache.delByPrefix('groups:list:');
}

cancelExpiredOrders();
setInterval(cancelExpiredOrders, 30 * 1000).unref();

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