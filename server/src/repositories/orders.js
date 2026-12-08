const db = require('../config/db');

function withItems(order) {
  const items = db
    .prepare(
      `SELECT id, group_item_id, quantity, price, name, specification, image_url
       FROM order_items
       WHERE order_id = ?`
    )
    .all(order.id);
  return {
    ...order,
    items: items.map((item) => ({
      ...item,
      name: item.name ?? 'Removed item',
      specification: item.specification ?? '',
      image_url: item.image_url ?? null,
    })),
  };
}

function findOwned(userId, orderId) {
  return db
    .prepare(
      `SELECT o.*, g.title AS group_title
       FROM orders o JOIN \`groups\` g ON g.id = o.group_id
       WHERE o.id = ? AND o.user_id = ?`
    )
    .get(orderId, userId);
}

function listByUser(userId) {
  return db
    .prepare(
      `SELECT o.*, g.title AS group_title
       FROM orders o JOIN \`groups\` g ON g.id = o.group_id
       WHERE o.user_id = ?
       ORDER BY o.id DESC`
    )
    .all(userId)
    .map(withItems);
}

// Creates the order, copies items, reduces stock and clears the cart in one transaction
function createWithCart(userId, groupId, cartRows, total) {
  const orderId = db.transaction(() => {
    const info = db
      .prepare('INSERT INTO orders (user_id, group_id, total_amount, status) VALUES (?, ?, ?, ?)')
      .run(userId, groupId, total, 'PENDING_PAYMENT');
    for (const row of cartRows) {
      db.prepare(
        `INSERT INTO order_items (order_id, group_item_id, quantity, price, name, specification, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(
        info.lastInsertRowid,
        row.item_id,
        row.quantity,
        row.price,
        row.name,
        row.specification ?? '',
        row.image_url ?? null
      );
      db.prepare('UPDATE group_items SET stock = stock - ? WHERE id = ?').run(row.quantity, row.item_id);
      db.prepare('DELETE FROM cart_items WHERE id = ?').run(row.cart_id);
    }
    return info.lastInsertRowid;
  })();
  return orderId;
}

function markPaid(orderId) {
  db.prepare("UPDATE orders SET status = 'PAID' WHERE id = ?").run(orderId);
}

function listByOrganizer(organizerId) {
  return db
    .prepare(
      `SELECT o.id, o.user_id, o.group_id, o.total_amount, o.status, o.created_at,
              g.title AS group_title, u.name AS buyer_name
       FROM orders o
       JOIN \`groups\` g ON g.id = o.group_id
       JOIN users u ON u.id = o.user_id
       WHERE g.organizer_id = ?
       ORDER BY o.id DESC`
    )
    .all(organizerId);
}

function findForOrganizer(organizerId, orderId) {
  return db
    .prepare(
      `SELECT o.id, o.user_id, o.group_id, o.total_amount, o.status, o.created_at,
              g.title AS group_title, u.name AS buyer_name
       FROM orders o
       JOIN \`groups\` g ON g.id = o.group_id
       JOIN users u ON u.id = o.user_id
       WHERE o.id = ? AND g.organizer_id = ?`
    )
    .get(orderId, organizerId);
}

// Cancelling an order returns the reserved quantity to stock
const cancelAndRestock = db.transaction((orderId) => {
  const rows = db.prepare('SELECT group_item_id, quantity FROM order_items WHERE order_id = ?').all(orderId);
  for (const row of rows) {
    db.prepare('UPDATE group_items SET stock = stock + ? WHERE id = ?').run(row.quantity, row.group_item_id);
  }
  db.prepare("UPDATE orders SET status = 'CANCELLED' WHERE id = ?").run(orderId);
});

function updateStatus(orderId, status) {
  if (status === 'CANCELLED') {
    cancelAndRestock(orderId);
    return;
  }
  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, orderId);
}

module.exports = {
  withItems,
  findOwned,
  listByUser,
  createWithCart,
  markPaid,
  listByOrganizer,
  findForOrganizer,
  updateStatus,
};