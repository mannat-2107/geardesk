import { useEffect, useState } from 'react';
import { Archive, CalendarPlus, Pencil, Search, Save, X } from 'lucide-react';
import Button from './components/Button.jsx';
import Badge from './components/Badge.jsx';
import Modal from './components/Modal.jsx';
import Card from './components/Card.jsx';
import CategoryIcon from './components/CategoryIcon.jsx';
import GearImagePicker from './components/GearImagePicker.jsx';
import GearImage from './components/GearImage.jsx';

export default function ItemList({ items, isAdmin, onEdit, onArchive, onSelectForBooking }) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sortBy, setSortBy] = useState('name-asc');
  const [editingId, setEditingId] = useState('');
  const [draft, setDraft] = useState({
    name: '',
    category: '',
    description: '',
    imageUrl: '',
    condition: 'good',
    status: 'available',
    quantity: 1,
  });
  const [deletingItem, setDeletingItem] = useState(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const categories = [...new Set(items.map((item) => item.category))].sort();
  const query = debouncedSearch.trim().toLowerCase();
  const filteredItems = items
    .filter((item) =>
      item.name.toLowerCase().includes(query)
      && (!category || item.category === category))
    .sort((a, b) => {
      if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (sortBy === 'category-asc') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
  const label = (value) => value[0].toUpperCase() + value.slice(1);
  const totalOrQtyBadge = (item) => (item.quantity ?? 1) > 1
    ? <Badge variant="student">Qty: {item.quantity}</Badge>
    : null;

  function edit(item) {
    setEditingId(item._id);
    setDraft({
      name: item.name,
      category: item.category,
      description: item.description ?? '',
      imageUrl: item.imageUrl ?? '',
      condition: item.condition ?? 'good',
      status: item.status ?? 'available',
      quantity: item.quantity ?? 1,
    });
  }

  async function save(event, id) {
    event.preventDefault();
    const ok = await onEdit(id, draft);
    if (ok) setEditingId('');
  }

  function remove(item) {
    setDeletingItem(item);
  }

  return (
    <>
      <section className="equipment-locker">
        <h2 className="section-heading"><Search size={20} /> Equipment</h2>
        <div className="row sort-controls">
          <label>Search items
            <span className="input-with-icon">
              <Search size={16} aria-hidden="true" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} />
            </span>
          </label>
          <label>Category
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {categories.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label>Sort by
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
              <option value="name-asc">Name A-Z</option>
              <option value="name-desc">Name Z-A</option>
              <option value="category-asc">Category A-Z</option>
            </select>
          </label>
        </div>
        {filteredItems.length === 0 ? <p>No matching equipment</p> : (
          <ul className="item-grid">
            {filteredItems.map((item) => (
              <li key={item._id}>
                <Card className={`equipment-card${item.archived ? ' archived' : ''}`}>
                  {editingId === item._id ? (
                    <form className="item-edit-form" onSubmit={(event) => save(event, item._id)}>
                      <label>Name
                        <input
                          value={draft.name}
                          minLength="2"
                          required
                          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                        />
                      </label>
                      <label>Category
                        <input
                          value={draft.category}
                          minLength="2"
                          required
                          onChange={(event) => setDraft({ ...draft, category: event.target.value })}
                        />
                      </label>
                      <label>Description
                        <textarea
                          value={draft.description}
                          maxLength="500"
                          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
                        />
                      </label>
                      <GearImagePicker
                        name="imageUrl"
                        value={draft.imageUrl}
                        onChange={(imageUrl) => setDraft({ ...draft, imageUrl })}
                      />
                      <label>Condition
                        <select
                          value={draft.condition}
                          onChange={(event) => setDraft({ ...draft, condition: event.target.value })}
                        >
                          <option value="good">Good</option>
                          <option value="fair">Fair</option>
                          <option value="damaged">Damaged</option>
                        </select>
                      </label>
                      <label>Status
                        <select
                          value={draft.status}
                          onChange={(event) => setDraft({ ...draft, status: event.target.value })}
                        >
                          <option value="available">Available</option>
                          <option value="maintenance">Maintenance</option>
                        </select>
                      </label>
                      <label>Quantity
                        <input
                          type="number"
                          min="1"
                          max="50"
                          required
                          value={draft.quantity}
                          onChange={(event) => setDraft({ ...draft, quantity: Number(event.target.value) })}
                        />
                      </label>
                      <div className="item-card-actions">
                        <Button type="submit" icon={Save}>Save</Button>
                        <Button variant="secondary" icon={X} onClick={() => setEditingId('')}>Cancel</Button>
                      </div>
                    </form>
                  ) : (
                    <div className="equipment-card-content">
                      <div className="tag-header">
                        <span className="tag-hole" aria-hidden="true" />
                        <span className="item-category"><CategoryIcon category={item.category} />{item.category}</span>
                        <Badge
                          className="badge--stamp"
                          variant={item.archived ? 'archived' : item.status ?? 'available'}
                        >
                          {item.archived ? 'Archived' : label(item.status ?? 'available')}
                        </Badge>
                      </div>
                      <GearImage
                        key={item.imageUrl || item.category}
                        imageUrl={item.imageUrl}
                        category={item.category}
                      />
                      <div className="item-details">
                        <h3>{item.name}</h3>
                        {(() => {
                          const total = item.quantity ?? 1;
                          const free = item.archived || item.status !== 'available'
                            ? 0
                            : (item.freeToday ?? total);
                          const shown = Math.min(total, 12);
                          const filledShown = Math.round((free / total) * shown);
                          return (
                            <div className="unit-meter" aria-label={`${free} of ${total} units available today`}>
                              <div className="unit-blocks" aria-hidden="true">
                                {Array.from({ length: shown }, (_, idx) => (
                                  <span
                                    key={idx}
                                    className={`unit-block ${idx < filledShown ? 'unit-block--filled' : 'unit-block--empty'}`}
                                  />
                                ))}
                                {total > shown && <span className="unit-overflow">+{total - shown}</span>}
                              </div>
                              <span className="item-availability">{free} of {total} available today</span>
                            </div>
                          );
                        })()}
                        {item.description && <p>{item.description}</p>}
                      </div>
                      <div className="item-badges">
                        <Badge variant={`condition-${item.condition ?? 'good'}`}>
                          Condition: {label(item.condition ?? 'good')}
                        </Badge>
                        {totalOrQtyBadge(item)}
                      </div>
                      {isAdmin && (
                        <div className="item-card-actions">
                          <Button variant="secondary" icon={Pencil} onClick={() => edit(item)}>Edit</Button>
                          {!item.archived && (
                            <Button variant="danger" icon={Archive} onClick={() => remove(item)}>Archive</Button>
                          )}
                        </div>
                      )}
                      {!isAdmin && onSelectForBooking && !item.archived && item.status === 'available' && (
                        <div className="item-card-actions">
                          <Button icon={CalendarPlus} onClick={() => onSelectForBooking(item._id)}>
                            Request
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Modal
        open={Boolean(deletingItem)}
        title="Archive equipment?"
        onClose={() => setDeletingItem(null)}
      >
        <p>Archive {deletingItem?.name}? Items with active bookings cannot be archived.</p>
        <div className="modal-actions">
          <Button variant="secondary" icon={X} onClick={() => setDeletingItem(null)}>Cancel</Button>
          <Button
            variant="danger"
            icon={Archive}
            onClick={() => {
              onArchive(deletingItem._id);
              setDeletingItem(null);
            }}
          >
            Archive
          </Button>
        </div>
      </Modal>
    </>
  );
}
