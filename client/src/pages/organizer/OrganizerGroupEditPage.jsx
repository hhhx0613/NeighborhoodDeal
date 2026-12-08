import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchGroup, fetchGroupItems } from '../../api/groups';
import {
  createGroupItem,
  removeGroupItem,
  updateGroup,
  updateGroupItem,
} from '../../api/organizer';
import GroupForm from '../../components/organizer/GroupForm';
import ItemForm from '../../components/organizer/ItemForm';
import { ITEM_RESULT_LABELS, formatPrice } from '../../utils/format';

export default function OrganizerGroupEditPage() {
  const { id } = useParams();
  const [group, setGroup] = useState(null);
  const [items, setItems] = useState([]);
  const [editingItem, setEditingItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadItems = useCallback(
    () =>
      fetchGroupItems(id)
        .then(setItems)
        .catch((err) => setError(err.message)),
    [id]
  );

  useEffect(() => {
    Promise.all([fetchGroup(id), fetchGroupItems(id)])
      .then(([detail, list]) => {
        setGroup(detail);
        setItems(list);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSaveGroup = async (form) => {
    try {
      setError('');
      const updated = await updateGroup(id, form);
      setGroup((prev) => ({ ...prev, ...form, ...(updated ?? {}) }));
      setNotice('Group buy saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddItem = async (form) => {
    try {
      setError('');
      await createGroupItem(id, form);
      setEditingItem(null);
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpdateItem = async (form) => {
    try {
      setError('');
      await updateGroupItem(editingItem.id, form);
      setEditingItem(null);
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveItem = async (itemId) => {
    try {
      setError('');
      await removeGroupItem(itemId);
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <section className="content">
        <div className="empty">
          <div className="empty-mark loading-mark" aria-hidden="true" />
          <h2>Loading group buy</h2>
          <p>Fetching group details and items.</p>
        </div>
      </section>
    );
  }

  if (!group) {
    return (
      <section className="content">
        <Link to="/organizer/groups" className="back">
          ← My group buys
        </Link>
        <p className="form-error">{error || 'Group buy not found.'}</p>
      </section>
    );
  }

  return (
    <section className="content organizer-page">
      <Link to="/organizer/groups" className="back">
        ← My group buys
      </Link>
      <div className="section-title">
        <div>
          <p>Group #{group.id}</p>
          <h1>{group.title}</h1>
        </div>
      </div>
      {error && <p className="form-error">{error}</p>}
      {notice && (
        <p className="notice">
          {notice}
          <button type="button" onClick={() => setNotice('')}>
            ×
          </button>
        </p>
      )}

      <GroupForm
        initial={{ title: group.title, category: group.category, status: group.status }}
        allowStatus
        submitLabel="Save changes"
        onSubmit={handleSaveGroup}
      />

      {editingItem === 'new' && (
        <ItemForm submitLabel="Add item" onSubmit={handleAddItem} onCancel={() => setEditingItem(null)} />
      )}
      {editingItem && editingItem !== 'new' && (
        <ItemForm
          initial={{
            name: editingItem.name,
            image_url: editingItem.image_url ?? '',
            price: editingItem.price,
            stock: editingItem.stock,
            min_quantity: editingItem.min_quantity,
          }}
          submitLabel="Save"
          onSubmit={handleUpdateItem}
          onCancel={() => setEditingItem(null)}
        />
      )}

      <div className="organizer-groups">
        <article className="organizer-group">
          <header>
            <div>
              <h2>Items</h2>
              <p>{items.length} items</p>
            </div>
            <div>
              <button type="button" className="publish" onClick={() => setEditingItem('new')}>
                Add item
              </button>
            </div>
          </header>
          {items.map((item) => (
            <div className="organizer-item" key={item.id}>
              <span className="item-image small">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.name} />
                ) : (
                  item.name.slice(0, 1).toUpperCase()
                )}
              </span>
              <span>
                <b>{item.name}</b>
                <small>
                  {ITEM_RESULT_LABELS[item.result_status] ?? item.result_status} · Min {item.min_quantity} to
                  form
                </small>
              </span>
              <span>Stock {item.stock}</span>
              <span>{formatPrice(item.price)}</span>
              <span>
                <i onClick={() => setEditingItem(item)}>Edit</i>
                <i className="remove" onClick={() => handleRemoveItem(item.id)}>
                  Remove
                </i>
              </span>
            </div>
          ))}
        </article>
      </div>
    </section>
  );
}
