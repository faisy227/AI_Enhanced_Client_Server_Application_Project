const path = require('path');
const cors = require('cors');
const express = require('express');

const itemsRepository = require('./itemsRepository');
const { smartSearch } = require('./backendGPT');

const app = express();
const PORT = process.env.PORT || 8000;

const STATUSES = ['Lost', 'Found'];
const CATEGORIES = [
  'Electronics',
  'Personal Belongings',
  'Accessories',
  'Bags',
  'Clothing',
  'Academic Supplies',
];
const TEXT_FIELDS = { name: 100, color: 30, description: 500, location: 100 };
const ALL_FIELDS = [...Object.keys(TEXT_FIELDS), 'category', 'date', 'status'];
const SORTABLE = ['id', 'name', 'date'];

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

let items = [];

async function loadItems() {
  items = await itemsRepository.loadItems();
}

function saveItems() {
  return itemsRepository.saveItems(items);
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function isRealDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const d = new Date(str + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === str;
}

function validateItemBody(body, { partial = false } = {}) {
  const errors = [];
  if (!isPlainObject(body)) {
    return [{ field: 'body', message: 'Request body must be a JSON object' }];
  }

  for (const key of Object.keys(body)) {
    if (!ALL_FIELDS.includes(key)) {
      errors.push({ field: key, message: 'Unknown field' });
    }
  }

  for (const field of ALL_FIELDS) {
    const value = body[field];
    if (value === undefined) {
      if (!partial) errors.push({ field, message: 'Required' });
      continue;
    }

    if (field in TEXT_FIELDS) {
      if (typeof value !== 'string' || value.trim() === '') {
        errors.push({ field, message: 'Must be a non-empty string' });
      } else if (value.trim().length > TEXT_FIELDS[field]) {
        errors.push({ field, message: `Must be at most ${TEXT_FIELDS[field]} characters` });
      }
    } else if (field === 'category') {
      if (!CATEGORIES.includes(value)) {
        errors.push({ field, message: `Must be one of: ${CATEGORIES.join(', ')}` });
      }
    } else if (field === 'status') {
      if (!STATUSES.includes(value)) {
        errors.push({ field, message: `Must be one of: ${STATUSES.join(', ')}` });
      }
    } else if (field === 'date') {
      if (typeof value !== 'string' || !isRealDate(value)) {
        errors.push({ field, message: 'Must be a valid date in YYYY-MM-DD format' });
      } else if (value > new Date().toISOString().slice(0, 10)) {
        errors.push({ field, message: 'Date cannot be in the future' });
      }
    }
  }

  if (partial && Object.keys(body).length === 0) {
    errors.push({ field: 'body', message: 'Provide at least one field to update' });
  }
  return errors;
}

function cleanBody(body) {
  const out = {};
  for (const field of ALL_FIELDS) {
    if (body[field] !== undefined) {
      out[field] = typeof body[field] === 'string' ? body[field].trim() : body[field];
    }
  }
  return out;
}

function parseId(raw) {
  if (!/^\d+$/.test(raw)) {
    throw new HttpError(400, 'Invalid id', [{ field: 'id', message: 'Must be a positive integer' }]);
  }
  return Number(raw);
}

function findItem(id) {
  const item = items.find((i) => i.id === id);
  if (!item) throw new HttpError(404, `Item ${id} not found`);
  return item;
}

function parsePositiveInt(value, name, fallback, max = Infinity) {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > max) {
    throw new HttpError(400, 'Invalid query parameter', [
      { field: name, message: `Must be an integer between 1 and ${max === Infinity ? 'infinity' : max}` },
    ]);
  }
  return Number(value);
}

app.use(
  cors({
    origin: ['http://127.0.0.1:5500', 'http://localhost:5500', 'http://localhost:8000'],
  })
);
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public')));

function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return next(new HttpError(415, 'Content-Type must be application/json'));
  }
  next();
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// GET /api/items
app.get('/api/items', (req, res) => {
  const { status, category, color, location, q, from, to, sort = 'id', order = 'asc' } = req.query;
  const errors = [];

  if (status && !STATUSES.some((s) => s.toLowerCase() === String(status).toLowerCase())) {
    errors.push({ field: 'status', message: `Must be one of: ${STATUSES.join(', ')}` });
  }
  if (from && !isRealDate(String(from))) errors.push({ field: 'from', message: 'Must be YYYY-MM-DD' });
  if (to && !isRealDate(String(to))) errors.push({ field: 'to', message: 'Must be YYYY-MM-DD' });
  if (!SORTABLE.includes(sort)) errors.push({ field: 'sort', message: `Must be one of: ${SORTABLE.join(', ')}` });
  if (!['asc', 'desc'].includes(order)) errors.push({ field: 'order', message: 'Must be asc or desc' });
  if (errors.length) throw new HttpError(400, 'Invalid query parameters', errors);

  const page = parsePositiveInt(req.query.page, 'page', 1);
  const limit = parsePositiveInt(req.query.limit, 'limit', 20, 100);

  const eq = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
  let results = items.filter(
    (i) =>
      (!status || eq(i.status, status)) &&
      (!category || eq(i.category, category)) &&
      (!color || eq(i.color, color)) &&
      (!location || eq(i.location, location)) &&
      (!from || i.date >= from) &&
      (!to || i.date <= to) &&
      (!q ||
        [i.name, i.description, i.category, i.color, i.location]
          .join(' ')
          .toLowerCase()
          .includes(String(q).toLowerCase()))
  );

  const dir = order === 'desc' ? -1 : 1;
  results.sort((a, b) => (a[sort] > b[sort] ? 1 : a[sort] < b[sort] ? -1 : 0) * dir);

  const total = results.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  results = results.slice((page - 1) * limit, page * limit);

  res.status(200).json({ data: results, meta: { total, page, limit, totalPages } });
});

// GET /api/items/:id
app.get('/api/items/:id', (req, res) => {
  res.status(200).json(findItem(parseId(req.params.id)));
});

// POST /api/items
app.post('/api/items', requireJson, async (req, res) => {
  const errors = validateItemBody(req.body);
  if (errors.length) throw new HttpError(422, 'Validation failed', errors);

  const newItem = {
    id: items.reduce((max, i) => Math.max(max, i.id), 100) + 1,
    ...cleanBody(req.body),
  };
  items.push(newItem);
  await saveItems();

  res.status(201).location(`/api/items/${newItem.id}`).json(newItem);
});

// PUT /api/items/:id
app.put('/api/items/:id', requireJson, async (req, res) => {
  const existing = findItem(parseId(req.params.id));
  const errors = validateItemBody(req.body);
  if (errors.length) throw new HttpError(422, 'Validation failed', errors);

  const updated = { id: existing.id, ...cleanBody(req.body) };
  items[items.indexOf(existing)] = updated;
  await saveItems();

  res.status(200).json(updated);
});

// PATCH /api/items/:id
app.patch('/api/items/:id', requireJson, async (req, res) => {
  const existing = findItem(parseId(req.params.id));
  const errors = validateItemBody(req.body, { partial: true });
  if (errors.length) throw new HttpError(422, 'Validation failed', errors);

  Object.assign(existing, cleanBody(req.body));
  await saveItems();

  res.status(200).json(existing);
});

// DELETE /api/items/:id
app.delete('/api/items/:id', async (req, res) => {
  const existing = findItem(parseId(req.params.id));
  items.splice(items.indexOf(existing), 1);
  await saveItems();
  res.status(204).end();
});

// GET /api/search
app.get('/api/search', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  if (!q) {
    throw new HttpError(400, 'Missing search query', [{ field: 'q', message: 'Required, non-empty' }]);
  }
  const { status } = req.query;
  if (status && !STATUSES.some((s) => s.toLowerCase() === String(status).toLowerCase())) {
    throw new HttpError(400, 'Invalid query parameters', [
      { field: 'status', message: `Must be one of: ${STATUSES.join(', ')}` },
    ]);
  }
  const limit = parsePositiveInt(req.query.limit, 'limit', 20, 100);

  const WEIGHTS = { name: 5, category: 3, color: 3, location: 2, description: 1 };
  const words = q.split(/\s+/);

  const ranked = items
    .filter((i) => !status || i.status.toLowerCase() === String(status).toLowerCase())
    .map((item) => {
      let score = 0;
      for (const word of words) {
        for (const [field, weight] of Object.entries(WEIGHTS)) {
          if (item[field].toLowerCase().includes(word)) score += weight;
        }
      }
      return { item, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || b.item.date.localeCompare(a.item.date))
    .slice(0, limit)
    .map((r) => ({ ...r.item, score: r.score }));

  res.status(200).json({ query: q, count: ranked.length, data: ranked });
});

// GET /api/meta
app.get('/api/meta', (req, res) => {
  const unique = (key) => [...new Set(items.map((i) => i[key]))].sort();
  res.status(200).json({
    statuses: STATUSES,
    categories: CATEGORIES,
    colors: unique('color'),
    locations: unique('location'),
  });
});

// GET /api/evaluation
app.get('/api/evaluation', (req, res) => {
  const countBy = (key) =>
    items.reduce((acc, i) => ({ ...acc, [i[key]]: (acc[i[key]] || 0) + 1 }), {});
  res.status(200).json({
    status: 'ok',
    totalRecords: items.length,
    byStatus: countBy('status'),
    byCategory: countBy('category'),
    byLocation: countBy('location'),
  });
});

// smart-search route
app.get('/api/smart-search', async(req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  if(!query || query.length > 200) {
    throw new HttpError(400, 'Search query must be 1-200 characters');
  }

  const { status } = req.query;
  const candidates = status ? items.filter(item => item.status === status) : items;

  try {
    const data = await smartSearch(query, candidates);
    res.json({ query, count: data.length, data });
  } catch (error) {
    console.error('Smart search failed: ', error.message);
    throw new HttpError(502, 'Smart search is temporarily unavailable');
  }
});

app.use('/api', (req, res, next) => {
  next(new HttpError(404, `Route ${req.method} ${req.originalUrl} not found`));
});

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') err = new HttpError(400, 'Malformed JSON in request body');
  if (err.type === 'entity.too.large') err = new HttpError(413, 'Request body too large');

  const status = err.status || 500;
  if (status >= 500) console.error(err);

  res.status(status).json({
    error: {
      status,
      message: status >= 500 ? 'Internal server error' : err.message,
      ...(err.details && { details: err.details }),
    },
  });
});

loadItems()
  .then(() => {
    console.log(`Loaded ${items.length} records`);
    app.listen(PORT, () => console.log(`Server is running on port http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Could not load items.json:', err.message);
    process.exit(1);
  });
