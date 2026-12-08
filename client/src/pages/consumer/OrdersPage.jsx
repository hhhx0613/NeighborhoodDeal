import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchOrders, payOrder } from '../../api/orders';
import { ORDER_STATUS_LABELS, ORDER_STATUS_TONES, formatDate, formatPrice } from '../../utils/format';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [payingId, setPayingId] = useState(null);

  useEffect(() => {
    fetchOrders()
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handlePay = async (id) => {
    setError('');
    setPayingId(id);
    try {
      const updated = await payOrder(id);
      setOrders((prev) =>
        prev.map((order) => (order.id === id ? { ...order, ...(updated ?? {}), status: 'PAID' } : order))
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setPayingId(null);
    }
  };

  return (
    <section className="content orders-page">
      <div className="section-title">
        <div>
          <p>Purchase history</p>
          <h1>My orders</h1>
        </div>
      </div>

      {loading ? (
        <div className="empty">
          <div className="empty-mark loading-mark" aria-hidden="true" />
          <h2>Loading your orders</h2>
          <p>Fetching your purchase history.</p>
        </div>
      ) : error ? (
        <div className="empty">
          <div className="empty-mark error-mark" aria-hidden="true" />
          <h2>Could not load your orders</h2>
          <p>{error}</p>
        </div>
      ) : orders.length === 0 ? (
        <div className="empty">
          <div className="empty-mark order-mark" aria-hidden="true" />
          <h2>No orders yet</h2>
          <p>Pick some items and place an order to see it here.</p>
          <Link to="/">Browse group buys</Link>
        </div>
      ) : (
        orders.map((order) => {
          const orderItems = order.items ?? [];
          const count = orderItems.reduce((sum, item) => sum + item.quantity, 0);
          const summary = orderItems
            .map((item) => `${item.quantity}× ${item.name}${item.specification ? ` (${item.specification})` : ''}`)
            .join(' · ');
          return (
            <article className="cart-group order-card" key={order.id}>
              <div className="cart-group-head">
                <div>
                  <span className={`order-badge ${ORDER_STATUS_TONES[order.status] ?? 'muted'}`}>
                    {ORDER_STATUS_LABELS[order.status] ?? order.status}
                  </span>
                  <p>
                    {order.group_title} · Order #{order.id}
                  </p>
                </div>
                <strong>{formatPrice(order.total_amount)}</strong>
              </div>
              <div className="orders-body">
                <p className="orders-meta">
                  Placed {formatDate(order.created_at)} · {count} items
                  {summary ? ` · ${summary}` : ''}
                </p>
                {order.status === 'PENDING_PAYMENT' && (
                  <div className="orders-actions">
                    <button
                      type="button"
                      className="pay-now"
                      disabled={payingId === order.id}
                      onClick={() => handlePay(order.id)}
                    >
                      {payingId === order.id ? 'Paying…' : 'Pay now'}
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}
