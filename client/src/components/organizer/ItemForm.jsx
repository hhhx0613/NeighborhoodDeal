import { useState } from 'react';

const EMPTY_ITEM = { name: '', image_url: '', price: '', stock: '', min_quantity: '1' };

export default function ItemForm({ initial, submitLabel = 'Save', onSubmit, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY_ITEM, ...initial });

  const setField = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      ...form,
      price: Number(form.price),
      stock: Number(form.stock),
      min_quantity: Number(form.min_quantity),
    });
  };

  return (
    <form className="organizer-form" onSubmit={handleSubmit}>
      <label>
        Item name
        <input value={form.name} onChange={setField('name')} required />
      </label>
      <label>
        Image URL
        <input value={form.image_url ?? ''} onChange={setField('image_url')} placeholder="https://..." />
      </label>
      <div className="form-row">
        <label>
          Price
          <input type="number" min="0" step="0.01" value={form.price} onChange={setField('price')} required />
        </label>
        <label>
          Stock
          <input type="number" min="0" step="1" value={form.stock} onChange={setField('stock')} required />
        </label>
        <label>
          Min quantity to form
          <input type="number" min="1" step="1" value={form.min_quantity} onChange={setField('min_quantity')} required />
        </label>
      </div>
      <div className="form-actions">
        <button type="submit">{submitLabel}</button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}