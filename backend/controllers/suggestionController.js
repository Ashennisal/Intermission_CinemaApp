const { query } = require('../config/database');

async function populateUsers(suggestions, includeEmail = true) {
  const ids = [...new Set(suggestions.map((suggestion) => suggestion.user).filter(Boolean))];
  if (!ids.length) return suggestions;
  const fields = includeEmail ? '"_id", name, email' : '"_id", name';
  const { rows } = await query(
    `SELECT ${fields} FROM users WHERE "_id" = ANY($1::text[])`,
    [ids]
  );
  const users = new Map(rows.map((user) => [user._id, user]));
  return suggestions.map((suggestion) => ({
    ...suggestion,
    user: users.get(suggestion.user) || suggestion.user,
  }));
}

exports.getSuggestions = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM suggestions ORDER BY votes DESC`);
    res.json(await populateUsers(rows));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getSuggestionsAdmin = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM suggestions ORDER BY votes DESC, "createdAt" DESC`
    );
    res.json(await populateUsers(rows));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getSuggestion = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM suggestions WHERE "_id" = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Suggestion not found' });
    res.json((await populateUsers(rows))[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMySuggestions = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM suggestions WHERE "user" = $1 ORDER BY "createdAt" DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getSuggestionsByStatus = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM suggestions WHERE status = $1 ORDER BY votes DESC, "createdAt" DESC`,
      [req.params.status]
    );
    res.json(await populateUsers(rows, false));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createSuggestion = async (req, res) => {
  try {
    const { movieTitle, description } = req.body;
    const existing = await query(
      `SELECT 1 FROM suggestions WHERE lower("movieTitle") = lower($1) LIMIT 1`,
      [movieTitle]
    );
    if (existing.rowCount) {
      return res.status(400).json({
        message: 'This movie has already been suggested. Vote for it instead!',
      });
    }

    const { rows } = await query(
      `INSERT INTO suggestions ("_id", "user", "movieTitle", description)
       VALUES (gen_random_uuid()::text, $1, $2, $3) RETURNING *`,
      [req.user.id, movieTitle, description]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.voteSuggestion = async (req, res) => {
  try {
    const voterId = String(req.user?.id || '');
    if (!voterId) return res.status(401).json({ message: 'Not authenticated' });

    const { rows: currentRows } = await query(
      `SELECT "_id", "user", status, "votedBy" FROM suggestions WHERE "_id" = $1`,
      [req.params.id]
    );
    const current = currentRows[0];
    if (!current) return res.status(404).json({ message: 'Suggestion not found' });
    if (current.status === 'rejected') {
      return res.status(400).json({ message: 'This request was rejected and no longer accepts votes.' });
    }
    if (String(current.user) === voterId) {
      return res.status(400).json({ message: 'You cannot vote on your own suggestion' });
    }
    if ((current.votedBy || []).includes(voterId)) {
      return res.status(400).json({ message: 'You have already voted for this suggestion' });
    }

    const { rows } = await query(
      `UPDATE suggestions SET votes = votes + 1,
       "votedBy" = array_append("votedBy", $1), "updatedAt" = now()
       WHERE "_id" = $2 AND status <> 'rejected' AND NOT ($1 = ANY("votedBy"))
       RETURNING *`,
      [voterId, req.params.id]
    );
    if (!rows[0]) {
      return res.status(400).json({ message: 'You have already voted for this suggestion' });
    }
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateSuggestion = async (req, res) => {
  try {
    const current = (await query(`SELECT * FROM suggestions WHERE "_id" = $1`, [req.params.id])).rows[0];
    if (!current) return res.status(404).json({ message: 'Suggestion not found' });
    if (String(current.user) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (current.status !== 'pending') {
      const message = current.status === 'approved'
        ? 'Approved requests cannot be edited.'
        : 'This request can no longer be edited.';
      return res.status(400).json({ message });
    }

    const movieTitle = String(req.body.movieTitle ?? '').trim();
    if (movieTitle.length < 2) {
      return res.status(400).json({ message: 'Movie title must be at least 2 characters.' });
    }
    const duplicate = await query(
      `SELECT 1 FROM suggestions
       WHERE "_id" <> $1 AND lower("movieTitle") = lower($2) LIMIT 1`,
      [req.params.id, movieTitle]
    );
    if (duplicate.rowCount) {
      return res.status(400).json({
        message: 'This movie has already been suggested. Vote for it instead!',
      });
    }

    const description = String(req.body.description ?? '').trim() || null;
    const { rows } = await query(
      `UPDATE suggestions SET "movieTitle" = $1, description = $2, "updatedAt" = now()
       WHERE "_id" = $3 RETURNING *`,
      [movieTitle, description, req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.updateSuggestionStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }
    const { rows } = await query(
      `UPDATE suggestions SET status = $1, "updatedAt" = now()
       WHERE "_id" = $2 RETURNING *`,
      [status, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Suggestion not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.deleteSuggestion = async (req, res) => {
  try {
    const { rows } = await query(`SELECT "user" FROM suggestions WHERE "_id" = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Suggestion not found' });
    if (String(rows[0].user) !== String(req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }
    await query(`DELETE FROM suggestions WHERE "_id" = $1`, [req.params.id]);
    res.json({ message: 'Suggestion deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
