const express = require('express');
const cache = require('../utils/cache');
const groups = require('../repositories/groups');

const router = express.Router();

// Public group list, open groups by default
router.get('/', async (req, res) => {
  const category = req.query.category || 'ALL';
  const status = req.query.status || 'OPEN';
  const rows = await cache.getOrSet(`groups:list:${category}:${status}`, () =>
    groups.list({ category, status })
  );
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const group = await cache.getOrSet(`groups:${req.params.id}`, () => groups.findById(req.params.id));
  if (!group) {
    return res.status(404).json({ message: 'Group buy not found' });
  }
  res.json(group);
});

router.get('/:id/items', async (req, res) => {
  const items = await cache.getOrSet(`groups:${req.params.id}:items`, () =>
    groups.listItems(req.params.id)
  );
  res.json(items);
});

module.exports = router;