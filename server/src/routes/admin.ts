import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, run, saveDb } from '../db/database.js';
import { authMiddleware, JWT_SECRET } from '../middleware/auth.js';

const router = Router();

// Login
router.post('/login', (req, res) => {
  const { password } = req.body;
  const admin = queryOne<{ password_hash: string }>('SELECT password_hash FROM admin WHERE id = 1');

  if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
    res.status(401).json({ error: 'Invalid password' });
    return;
  }

  const token = jwt.sign({ admin: true }, JWT_SECRET, { expiresIn: '24h' });
  res.json({ token });
});

// All routes below require auth
router.use(authMiddleware);

// Roadshows
router.get('/roadshows', (_req, res) => {
  const roadshows = queryAll(`
    SELECT r.*,
      (SELECT COUNT(*) FROM investor WHERE roadshow_id = r.id AND signed_up = 1) as investor_count,
      (SELECT COUNT(*) FROM investor WHERE roadshow_id = r.id AND signed_up = 1 AND seen_by_admin = 0) as new_count,
      (SELECT MIN(date) FROM slot WHERE roadshow_id = r.id) as start_date,
      (SELECT MAX(date) FROM slot WHERE roadshow_id = r.id) as end_date
    FROM roadshow r ORDER BY r.created_at DESC
  `);
  res.json(roadshows);
});

router.post('/roadshows', (req, res) => {
  const { name, description } = req.body;
  const { lastId } = run('INSERT INTO roadshow (name, description) VALUES (?, ?)', [name, description || null]);
  saveDb();
  res.json({ id: lastId });
});

router.get('/roadshows/:id', (req, res) => {
  const roadshow = queryOne('SELECT * FROM roadshow WHERE id = ?', [Number(req.params.id)]);
  if (!roadshow) { res.status(404).json({ error: 'Not found' }); return; }

  const slots = queryAll('SELECT * FROM slot WHERE roadshow_id = ? ORDER BY date, slot_order', [Number(req.params.id)]);
  res.json({ ...roadshow, slots });
});

router.put('/roadshows/:id', (req, res) => {
  const { name, description } = req.body;
  run('UPDATE roadshow SET name = ?, description = ? WHERE id = ?', [name, description || null, Number(req.params.id)]);
  saveDb();
  res.json({ ok: true });
});

router.delete('/roadshows/:id', (req, res) => {
  run('DELETE FROM roadshow WHERE id = ?', [Number(req.params.id)]);
  saveDb();
  res.json({ ok: true });
});

// Slots
router.post('/roadshows/:id/slots', (req, res) => {
  const { slots } = req.body;
  const roadshowId = Number(req.params.id);

  for (const s of slots) {
    // Try update first, then insert
    run(`DELETE FROM slot WHERE roadshow_id = ? AND date = ? AND slot_order = ?`,
      [roadshowId, s.date, s.slot_order]);
    run(`INSERT INTO slot (roadshow_id, date, start_time, duration_minutes, slot_order) VALUES (?, ?, ?, ?, ?)`,
      [roadshowId, s.date, s.start_time, s.duration_minutes, s.slot_order]);
  }

  saveDb();
  const allSlots = queryAll('SELECT * FROM slot WHERE roadshow_id = ? ORDER BY date, slot_order', [roadshowId]);
  res.json(allSlots);
});

router.delete('/slots/:id', (req, res) => {
  run('DELETE FROM slot WHERE id = ?', [Number(req.params.id)]);
  saveDb();
  res.json({ ok: true });
});

// Investors
router.get('/roadshows/:id/investors', (req, res) => {
  const investors = queryAll(
    'SELECT * FROM investor WHERE roadshow_id = ? AND signed_up = 1 ORDER BY signed_up_at DESC',
    [Number(req.params.id)]
  );

  const enriched = investors.map((inv: any) => {
    const attendees = queryAll('SELECT * FROM attendee WHERE investor_id = ?', [inv.id]);
    const preferences = queryAll(`
      SELECT p.*, s.date, s.start_time, s.slot_order, s.duration_minutes
      FROM preference p JOIN slot s ON p.slot_id = s.id
      WHERE p.investor_id = ? ORDER BY p.rank
    `, [inv.id]);
    const assignment = queryOne(`
      SELECT a.*, s.date, s.start_time, s.slot_order, s.duration_minutes
      FROM assignment a JOIN slot s ON a.slot_id = s.id
      WHERE a.investor_id = ?
    `, [inv.id]);

    return { ...inv, attendees, preferences, assignment: assignment || null };
  });

  res.json(enriched);
});

router.post('/roadshows/:id/investors', (req, res) => {
  const token = uuidv4();
  const roadshowId = Number(req.params.id);
  run('INSERT INTO investor (roadshow_id, token) VALUES (?, ?)', [roadshowId, token]);
  saveDb();
  res.json({ token, url: `/investor/${token}` });
});

router.post('/roadshows/:id/investors/bulk', (req, res) => {
  const { count } = req.body;
  const roadshowId = Number(req.params.id);

  const links: { token: string; url: string }[] = [];
  for (let i = 0; i < count; i++) {
    const token = uuidv4();
    run('INSERT INTO investor (roadshow_id, token) VALUES (?, ?)', [roadshowId, token]);
    links.push({ token, url: `/investor/${token}` });
  }

  saveDb();
  res.json(links);
});

// Assignments
router.put('/assignments', (req, res) => {
  const { investorId, slotId } = req.body;

  // Delete existing assignment if any
  run('DELETE FROM assignment WHERE investor_id = ?', [investorId]);
  run('INSERT INTO assignment (investor_id, slot_id) VALUES (?, ?)', [investorId, slotId]);
  saveDb();
  res.json({ ok: true });
});

router.delete('/assignments/:investorId', (req, res) => {
  run('DELETE FROM assignment WHERE investor_id = ?', [Number(req.params.investorId)]);
  saveDb();
  res.json({ ok: true });
});

// Mark seen
router.post('/investors/mark-seen', (req, res) => {
  const { investorIds } = req.body;
  for (const id of investorIds) {
    run('UPDATE investor SET seen_by_admin = 1 WHERE id = ?', [id]);
  }
  saveDb();
  res.json({ ok: true });
});

// New signups count
router.get('/roadshows/:id/new-signups-count', (req, res) => {
  const result = queryOne<{ count: number }>(
    'SELECT COUNT(*) as count FROM investor WHERE roadshow_id = ? AND signed_up = 1 AND seen_by_admin = 0',
    [Number(req.params.id)]
  );
  res.json({ count: result?.count || 0 });
});

export default router;
