import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const [group, setGroup] = useState(null);
  const [items, setItems] = useState([]);
  const [editingItem, setEditingItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [removingItemId, setRemovingItemId] = useState(null);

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

  useEffect(() => {
    if (editingItem) {
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [editingItem]);

  const handleSaveGroup = async (form) => {
    try {
      setError('');
      await updateGroup(id, form);
      navigate('/organizer/groups');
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
      setNotice('Item added.');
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
      setNotice('Item saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRemoveItem = async (itemId) => {
    if (!window.confirm('Remove this item from the group buy?')) return;
    setRemovingItemId(itemId);
    try {
      setError('');
      await removeGroupItem(itemId);
      await loadItems();
      setNotice('Item removed.');
    } catch (err) {
      setError(err.message);
    } finally {
      setRemovingItemId(null);
    }
  };

  const beginItemEdit = (item) => {
    if (editingItem?.id === item.id) {
      setEditingItem(null);
      return;
    }
    setError('');
    setNotice('');
    setEditingItem(item);
  };

  const cancelItemEdit = () => setEditingItem(null);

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
    <section className="content organizer-page group-edit-page">
      <Link to="/organizer/groups" className="back">
        ← My groups
      </Link>
      <div className="section-title">
        <div className="group-edit-heading">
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
        formId="group-form"
        hideActions
        initial={{
          title: group.title,
          category: group.category,
          pickup_address: group.pickup_address ?? '',
          deadline: group.deadline ?? '',
        }}
        onSubmit={handleSaveGroup}
      />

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
          {items.length === 0 && <p className="item-list-empty">No items yet. Add the first item for this group buy.</p>}
          {items.map((item) => {
            const isEditing = editingItem?.id === item.id;
            return (
              <div key={item.id} className={`organizer-item-block${isEditing ? ' is-editing' : ''}`}>
                <div className="organizer-item">
                  <span className="item-image small">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.name} />
                    ) : (
                      item.name.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className="organizer-item-main">
                    <b>{item.name}</b>
                    <small>
                      {item.specification ? `${item.specification} · ` : ''}
                      {ITEM_RESULT_LABELS[item.result_status] ?? item.result_status} · Min {item.min_quantity} to
                      form
                    </small>
                  </span>
                  <span className="organizer-item-stats">
                    <span className="organizer-item-stat">
                      <small>Stock</small>
                      <b>{item.stock}</b>
                    </span>
                    <span className="organizer-item-stat">
                      <small>Price</small>
                      <b className="is-price">{formatPrice(item.price)}</b>
                    </span>
                  </span>
                  <span className="item-actions">
                    <button
                      type="button"
                      className={isEditing ? 'is-active' : ''}
                      onClick={() => beginItemEdit(item)}
                    >
                      {isEditing ? 'Close' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      className="remove"
                      disabled={removingItemId === item.id}
                      onClick={() => handleRemoveItem(item.id)}
                    >
                      {removingItemId === item.id ? 'Removing...' : 'Remove'}
                    </button>
                  </span>
                </div>
                {isEditing && (
                  <section ref={editorRef} className="item-editor organizer-item-editor">
                    <ItemForm
                      key={editingItem.id}
                      initial={{
                        name: editingItem.name,
                        image_url: editingItem.image_url ?? '',
                        specification: editingItem.specification ?? '',
                        description: editingItem.description ?? '',
                        price: editingItem.price,
                        stock: editingItem.stock,
                        min_quantity: editingItem.min_quantity,
                      }}
                      submitLabel="Save changes"
                      onSubmit={handleUpdateItem}
                      onCancel={cancelItemEdit}
                    />
                  </section>
                )}
              </div>
            );
          })}

          {editingItem === 'new' && (
            <section ref={editorRef} className="item-editor item-editor-new">
              <div className="item-editor-head">
                <h3>New item</h3>
                <p>Fill in the details to add it to this group buy.</p>
              </div>
              <ItemForm key="new-item" submitLabel="Add item" onSubmit={handleAddItem} onCancel={cancelItemEdit} />
            </section>
          )}
        </article>
      </div>

      <div className="page-actions">
        <button type="submit" form="group-form">
          Save changes
        </button>
      </div>
    </section>
  );
}
