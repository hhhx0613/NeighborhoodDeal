import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchGroup, fetchGroupItems } from '../../api/groups';
import { addCartItem } from '../../api/cart';
import { useAuth } from '../../context/AuthContext';
import { GROUP_RESULT_LABELS, GROUP_STATUS_LABELS, ITEM_RESULT_LABELS, formatDate, formatPrice, groupTone } from '../../utils/format';

export default function GroupDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [group, setGroup] = useState(null);
  const [items, setItems] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchGroup(id), fetchGroupItems(id)])
      .then(([detail, list]) => {
        setGroup(detail);
        setItems(list);
        setQuantities(Object.fromEntries(list.map((item) => [item.id, 1])));
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const setQuantity = (itemId, quantity) => {
    setQuantities((current) => ({ ...current, [itemId]: quantity }));
  };

  const handleAdd = async (item) => {
    if (!user) {
      navigate('/login', { state: { from: `/groups/${id}` } });
      return;
    }
    try {
      await addCartItem({ group_item_id: item.id, quantity: quantities[item.id] ?? 1 });
      setNotice(`Added "${item.name}" to cart`);
    } catch (err) {
      setNotice(err.message);
    }
  };

  if (loading) {
    return (
      <section className="content">
        <div className="empty">
          <div className="empty-mark loading-mark" aria-hidden="true" />
          <h2>Loading group buy</h2>
          <p>Fetching items for this group.</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="content">
        <Link to="/" className="back">
          ← Back to group buys
        </Link>
        <div className="empty">
          <div className="empty-mark error-mark" aria-hidden="true" />
          <h2>Could not load this group buy</h2>
          <p>{error}</p>
        </div>
      </section>
    );
  }

  if (!group) return null;

  const isOpen = group.status === 'OPEN';
  const canBuy = user?.role !== 'organizer';

  return (
    <section className="content group-page">
      <Link to="/" className="back">
        ← Back to group buys
      </Link>
      {notice && (
        <p className="notice">
          {notice}
          <button type="button" onClick={() => setNotice('')}>
            ×
          </button>
        </p>
      )}
      <article className={`group-card ${groupTone(group.id)}`}>
        <div className="group-intro">
          <span className="pill">{group.category}</span>
          <span className="pill">{GROUP_STATUS_LABELS[group.status] ?? group.status}</span>
          <h3>{group.title}</h3>
          <p>{group.organizer_name ? `Organizer: ${group.organizer_name}` : `Group #${group.id}`}</p>
          <div className="abstract-shapes" />
        </div>
        {(group.pickup_address || group.deadline || group.status === 'CLOSED') && (
          <div className="group-facts">
            {group.pickup_address && (
              <span>
                <small>Pickup</small>
                <b>{group.pickup_address}</b>
              </span>
            )}
            {group.deadline && (
              <span>
                <small>Closes</small>
                <b>{formatDate(group.deadline)}</b>
              </span>
            )}
            {group.status === 'CLOSED' && (
              <span>
                <small>Result</small>
                <b>{GROUP_RESULT_LABELS[group.result_status] ?? group.result_status}</b>
              </span>
            )}
          </div>
        )}
        <div className="items">
          {items.length === 0 && <p className="muted">No items in this group yet.</p>}
          {items.map((item) => {
            const quantity = quantities[item.id] ?? 1;
            const soldOut = item.stock <= 0;
            const disabled = !isOpen || soldOut;
            return (
              <div
                className="item is-clickable"
                key={item.id}
                onClick={() => navigate(`/items/${item.id}`)}
              >
                <span className="item-image">
                  {item.image_url ? (
                    <img src={item.image_url} alt={item.name} />
                  ) : (
                    <span>{item.name.slice(0, 1).toUpperCase()}</span>
                  )}
                </span>
                <div className="item-info">
                  <h4>{item.name}</h4>
                  {item.description && <p className="item-desc">{item.description}</p>}
                  <strong>
                    {formatPrice(item.price)}
                    {item.specification && <span className="price-spec"> / {item.specification}</span>}
                  </strong>
                </div>
                <div className="item-stats">
                  <span>
                    Stock <b>{item.stock}</b>
                  </span>
                  <span>
                    Min <b>{item.min_quantity}</b> to form
                  </span>
                  {group.status === 'CLOSED' && (
                    <span>{ITEM_RESULT_LABELS[item.result_status] ?? item.result_status}</span>
                  )}
                </div>
                {canBuy && (
                  <div className="stepper" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      disabled={disabled || quantity <= 1}
                      onClick={() => setQuantity(item.id, quantity - 1)}
                    >
                      −
                    </button>
                    <span>{quantity}</span>
                    <button
                      type="button"
                      disabled={disabled || quantity >= item.stock}
                      onClick={() => setQuantity(item.id, quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                )}
                {canBuy && (
                  <button
                    type="button"
                    className="add-cart"
                    disabled={disabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAdd(item);
                    }}
                  >
                    {soldOut ? 'Sold out' : 'Add to cart'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </article>
      {!isOpen && <p className="form-error">This group buy is closed. Orders are no longer accepted.</p>}
      {canBuy ? (
        <p className="group-tip">Checkout places one order per group buy.</p>
      ) : (
        <p className="group-tip">Organizers manage group buys and cannot place orders.</p>
      )}
    </section>
  );
}
