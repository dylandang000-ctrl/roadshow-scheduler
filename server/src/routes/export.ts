import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { buildExportWorkbook } from '../services/export.js';

const router = Router();

router.get('/roadshows/:id/export', authMiddleware, async (req, res) => {
  try {
    const workbook = buildExportWorkbook(Number(req.params.id));
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="roadshow-schedule.xlsx"');
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Export failed' });
  }
});

export default router;
