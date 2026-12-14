const { query } = require('../config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

function normalizeEmail(email) {
  return String(email || '').trim().normalize('NFC').toLowerCase();
}

exports.register = async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const normalizedEmail = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!normalizedEmail) return res.status(400).json({ message: 'Email is required' });
    if (!name || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Name and a password of at least 6 characters are required' });
    }

    const existing = await query(
      'SELECT 1 FROM users WHERE lower(btrim(email)) = $1 LIMIT 1',
      [normalizedEmail]
    );
    if (existing.rowCount) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const { rows } = await query(
      `INSERT INTO users ("_id", name, email, password, role)
       VALUES (gen_random_uuid()::text, $1, $2, $3, 'user')
       RETURNING "_id", name, role`,
      [name, normalizedEmail, hashedPassword]
    );
    const user = rows[0];
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.status(201).json({ token, user: { id: user._id, name: user.name, role: user.role } });
  } catch (err) {
    if (err?.code === '23505') {
      return res.status(400).json({ message: 'Email already registered' });
    }
    res.status(500).json({ message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const normalizedEmail = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!normalizedEmail || password == null || password === '') {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const { rows } = await query(
      `SELECT "_id", name, role, password
       FROM users WHERE lower(btrim(email)) = $1 LIMIT 1`,
      [normalizedEmail]
    );
    const user = rows[0];
    if (!user || !user.password || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const role = user.role || 'user';
    const token = jwt.sign({ id: user._id, role }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(200).json({ token, user: { id: user._id, name: user.name, role } });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
