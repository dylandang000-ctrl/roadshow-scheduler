import { Router } from 'express';
import { queryAll, queryOne, run, saveDb } from '../db/database.js';

const router = Router();

// Get investor status
router.get('/:token', (req, res) => {
  const investor = queryOne('SELECT * FROM investor WHERE token = ?', [req.params.token]);
  if (!investor) { res.status(404).json({ error: 'Invalid link' }); return; }

  const roadshow = queryOne('SELECT * FROM roadshow WHERE id = ?', [investor.roadshow_id]);
  const preferences = queryAll('SELECT * FROM preference WHERE investor_id = ? ORDER BY rank', [investor.id]);
  const assignment = queryOne(`
    SELECT a.*, s.date, s.start_time, s.slot_order, s.duration_minutes
    FROM assignment a JOIN slot s ON a.slot_id = s.id
    WHERE a.investor_id = ?
  `, [investor.id]);

  res.json({ investor, roadshow, preferences, assignment: assignment || null });
});

// Sign up
router.post('/:token/signup', (req, res) => {
  const investor = queryOne('SELECT * FROM investor WHERE token = ?', [req.params.token]);
  if (!investor) { res.status(404).json({ error: 'Invalid link' }); return; }
  if (investor.signed_up) { res.status(400).json({ error: 'Already signed up' }); return; }

  const { institution_name, email, num_attendees, attendees } = req.body;

  run(`UPDATE investor SET institution_name = ?, email = ?, num_attendees = ?, signed_up = 1, signed_up_at = datetime('now') WHERE id = ?`,
    [institution_name, email, num_attendees, investor.id]);

  if (attendees?.length) {
    for (const a of attendees) {
      run('INSERT INTO attendee (investor_id, name, email) VALUES (?, ?, ?)',
        [investor.id, a.name, a.email || null]);
    }
  }

  saveDb();
  res.json({ ok: true });
});

// Get slots with popularity
router.get('/:token/slots', (req, res) => {
  const investor = queryOne('SELECT * FROM investor WHERE token = ?', [req.params.token]);
  if (!investor) { res.status(404).json({ error: 'Invalid link' }); return; }

  const slots = queryAll('SELECT * FROM slot WHERE roadshow_id = ? ORDER BY date, slot_order', [investor.roadshow_id]);

  const enriched = slots.map((slot: any) => {
    const rc = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM preference WHERE slot_id = ?', [slot.id]);
    const ac = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM assignment WHERE slot_id = ?', [slot.id]);
    return { ...slot, requestCount: rc?.count || 0, assignedCount: ac?.count || 0 };
  });

  const myPreferences = queryAll('SELECT * FROM preference WHERE investor_id = ? ORDER BY rank', [investor.id]);
  const myAssignment = queryOne('SELECT * FROM assignment WHERE investor_id = ?', [investor.id]);

  res.json({ slots: enriched, myPreferences, myAssignment: myAssignment || null });
});

// Submit preferences
router.post('/:token/preferences', (req, res) => {
  const investor = queryOne('SELECT * FROM investor WHERE token = ?', [req.params.token]);
  if (!investor) { res.status(404).json({ error: 'Invalid link' }); return; }
  if (!investor.signed_up) { res.status(400).json({ error: 'Must sign up first' }); return; }

  const { preferences } = req.body;

  const existing = queryOne<{ count: number }>('SELECT COUNT(*) as count FROM preference WHERE investor_id = ?', [investor.id]);
  if (existing && existing.count > 0) { res.status(400).json({ error: 'Preferences already submitted' }); return; }

  for (const p of preferences) {
    run('INSERT INTO preference (investor_id, slot_id, rank) VALUES (?, ?, ?)',
      [investor.id, p.slotId, p.rank]);
  }

  saveDb();
  res.json({ ok: true });
});

export default router;
