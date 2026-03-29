import ExcelJS from 'exceljs';
import { queryAll } from '../db/database.js';

interface SlotRow {
  id: number; date: string; start_time: string; duration_minutes: number; slot_order: number;
}

interface AssignedInvestor {
  institution_name: string;
  attendees: { name: string }[];
}

export function buildExportWorkbook(roadshowId: number): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Schedule');

  const slots = queryAll<SlotRow>(
    'SELECT * FROM slot WHERE roadshow_id = ? ORDER BY date, slot_order', [roadshowId]
  );

  // Gather all slot data and find max investors / max attendees
  let maxInvestors = 0;
  let maxAttendees = 0;
  const slotData: { slot: SlotRow; investors: AssignedInvestor[] }[] = [];

  for (const slot of slots) {
    const assignments = queryAll<{ institution_name: string; investor_id: number }>(`
      SELECT i.institution_name, i.id as investor_id
      FROM assignment a JOIN investor i ON a.investor_id = i.id
      WHERE a.slot_id = ? ORDER BY i.institution_name
    `, [slot.id]);

    const investors: AssignedInvestor[] = assignments.map(a => ({
      institution_name: a.institution_name,
      attendees: queryAll<{ name: string }>('SELECT name FROM attendee WHERE investor_id = ?', [a.investor_id])
    }));

    slotData.push({ slot, investors });
    if (investors.length > maxInvestors) maxInvestors = investors.length;
    for (const inv of investors) {
      if (inv.attendees.length > maxAttendees) maxAttendees = inv.attendees.length;
    }
  }

  // Ensure at least 1 row for "Investor" label even if no attendees
  const rowsPerSlot = 1 + maxAttendees; // "Investor" row + attendee rows

  // Column widths
  sheet.getColumn(1).width = 8;   // Slot
  sheet.getColumn(2).width = 18;  // Start time UKT
  sheet.getColumn(3).width = 14;  // Label column
  for (let i = 0; i < Math.max(maxInvestors, 1); i++) {
    sheet.getColumn(i + 4).width = 22;
  }

  // Header row
  const headerCells = ['Slot', 'Start time UKT', ''];
  for (let i = 0; i < Math.max(maxInvestors, 1); i++) {
    headerCells.push(`Investor ${i + 1}`);
  }
  const headerRow = sheet.addRow(headerCells);
  headerRow.font = { bold: true, size: 11 };
  headerRow.alignment = { vertical: 'middle' };
  headerRow.eachCell(cell => {
    cell.border = { bottom: { style: 'thin', color: { argb: 'FF333333' } } };
  });

  // Data rows
  for (const { slot, investors } of slotData) {
    const startTime = slot.start_time; // e.g. "09:00"

    for (let rowIdx = 0; rowIdx < rowsPerSlot; rowIdx++) {
      const rowData: (string | number)[] = [];

      // Column A: Slot number (only on first row of group)
      rowData.push(rowIdx === 0 ? slot.slot_order : '');

      // Column B: Start time (only on first row of group)
      rowData.push(rowIdx === 0 ? startTime : '');

      // Column C: Label
      if (rowIdx === 0) {
        rowData.push('Investor');
      } else {
        rowData.push(`Attendee ${rowIdx}`);
      }

      // Columns D+: Investor data
      for (let invIdx = 0; invIdx < Math.max(maxInvestors, 1); invIdx++) {
        const inv = investors[invIdx];
        if (!inv) {
          rowData.push('');
        } else if (rowIdx === 0) {
          rowData.push(inv.institution_name || '');
        } else {
          const att = inv.attendees[rowIdx - 1];
          rowData.push(att ? att.name : '');
        }
      }

      const row = sheet.addRow(rowData);

      // Bold the slot number and investor names
      if (rowIdx === 0) {
        row.getCell(1).font = { bold: true };
        row.getCell(3).font = { bold: true };
        for (let invIdx = 0; invIdx < investors.length; invIdx++) {
          row.getCell(invIdx + 4).font = { bold: true };
        }
      }

      // Grey label column
      row.getCell(3).font = { ...row.getCell(3).font, color: { argb: 'FF666666' } };
    }

    // Add a separator border on the last row of each slot group
    const lastDataRow = sheet.lastRow!;
    lastDataRow.eachCell(cell => {
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } } };
    });

    // Add empty spacer row between slots
    sheet.addRow([]);
  }

  return workbook;
}
