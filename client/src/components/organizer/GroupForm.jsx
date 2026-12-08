import { useState } from 'react';

const EMPTY_GROUP = { title: '', category: '', pickup_address: '', deadline: '' };

export default function GroupForm({ initial, submitLabel = 'Save', onSubmit, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY_GROUP, ...initial });

  const setField = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form className="organizer-form" onSubmit={handleSubmit}>
      <label>
        Title
        <input value={form.title} onChange={setField('title')} required />
      </label>
      <label>
        Category
        <input
          value={form.category}
          onChange={setField('category')}
          placeholder="e.g. Fruit, Fresh food, Daily goods"
          required
        />
      </label>
      <label>
        Pickup address
        <input
          value={form.pickup_address ?? ''}
          onChange={setField('pickup_address')}
          placeholder="e.g. 12 Green Street, lobby of Building 3"
        />
      </label>
      <label>
        Closes at
        <input type="datetime-local" value={form.deadline ?? ''} onChange={setField('deadline')} />
      </label>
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