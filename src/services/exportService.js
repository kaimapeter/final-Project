/**
 * exportService.js
 * Generates timetable exports in multiple formats.
 *
 * PDF  – plain HTML rendered to a downloadable HTML page styled for print
 *        (true PDF generation requires a headless browser; this ships a
 *         print-ready HTML page that browsers can Save-as-PDF natively).
 * CSV  – Excel-compatible CSV with all entries.
 * Text – human-readable plain text weekly schedule.
 */

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

// ── Helpers ───────────────────────────────────────────────────────────────────

function esc(str) {
  return String(str || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function csvField(val) {
  const s = String(val || '');
  return s.includes(',') || s.includes('"') || s.includes('\n')
    ? `"${s.replace(/"/g, '""')}"` : s;
}

function groupEntriesByDay(entries) {
  const byDay = {};
  DAYS.forEach(d => (byDay[d] = []));
  entries.forEach(e => {
    const day = e.timeSlot?.day;
    if (day && byDay[day]) byDay[day].push(e);
  });
  DAYS.forEach(d => byDay[d].sort((a, b) => (a.timeSlot?.order || 0) - (b.timeSlot?.order || 0)));
  return byDay;
}

// ── CSV Export ────────────────────────────────────────────────────────────────

function toCSV(timetable) {
  const header = [
    'Day', 'Start Time', 'End Time',
    'Course Code', 'Course Title', 'Type',
    'Lecturer', 'Venue', 'Venue Type', 'Capacity',
    'Student Group', 'Students',
  ].map(csvField).join(',');

  const rows = timetable.entries.map(e => [
    e.timeSlot?.day        || '',
    e.timeSlot?.startTime  || '',
    e.timeSlot?.endTime    || '',
    e.course?.code         || '',
    e.course?.title        || '',
    e.course?.type         || '',
    e.lecturer?.name       || '',
    e.venue?.name          || '',
    e.venue?.type          || '',
    e.venue?.capacity      || '',
    e.studentGroup?.name   || '',
    e.studentGroup?.size   || '',
  ].map(csvField).join(','));

  return [header, ...rows].join('\r\n');
}

// ── Plain Text Export ─────────────────────────────────────────────────────────

function toText(timetable) {
  const { session, department, version, fitnessScore, entries } = timetable;
  const lines = [
    '═'.repeat(70),
    `  TIMETABLE – ${session?.name || 'Session'}`,
    `  Department: ${department?.name || 'Institution-wide'}   Version: ${version}   Score: ${fitnessScore}`,
    '═'.repeat(70),
    '',
  ];

  const byDay = groupEntriesByDay(entries);

  DAYS.forEach(day => {
    if (!byDay[day].length) return;
    lines.push(`  ▌ ${day.toUpperCase()}`);
    lines.push('  ' + '─'.repeat(66));
    byDay[day].forEach(e => {
      const time  = `${e.timeSlot?.startTime || '?'}–${e.timeSlot?.endTime || '?'}`;
      const code  = (e.course?.code  || '').padEnd(8);
      const title = (e.course?.title || '').padEnd(32);
      const lec   = (e.lecturer?.name || '').padEnd(20);
      const venue = e.venue?.name || '';
      lines.push(`  ${time.padEnd(12)} ${code} ${title} ${lec} ${venue}`);
    });
    lines.push('');
  });

  if (timetable.unscheduled?.length) {
    lines.push('  ⚠  UNSCHEDULED COURSES');
    lines.push('  ' + '─'.repeat(66));
    timetable.unscheduled.forEach(c => {
      lines.push(`  • ${c.code || c} – ${c.title || ''}`);
    });
    lines.push('');
  }

  lines.push('═'.repeat(70));
  return lines.join('\n');
}

// ── Print-ready HTML Export ───────────────────────────────────────────────────

function toHTML(timetable) {
  const { session, department, version, fitnessScore, entries } = timetable;
  const byDay = groupEntriesByDay(entries);

  // Build weekly grid
  const allTimes = [...new Set(
    entries.map(e => e.timeSlot?.startTime).filter(Boolean)
  )].sort();

  let gridHTML = `
  <table>
    <thead>
      <tr>
        <th>Time</th>
        ${DAYS.map(d => `<th>${d}</th>`).join('')}
      </tr>
    </thead>
    <tbody>`;

  allTimes.forEach(time => {
    gridHTML += '<tr>';
    const end = entries.find(e => e.timeSlot?.startTime === time)?.timeSlot?.endTime || '';
    gridHTML += `<td class="time-col">${esc(time)}<br><span class="end-time">${esc(end)}</span></td>`;
    DAYS.forEach(day => {
      const cell = entries.filter(e => e.timeSlot?.day === day && e.timeSlot?.startTime === time);
      gridHTML += '<td>';
      cell.forEach(e => {
        const isPrac = e.course?.type === 'practical';
        gridHTML += `<div class="entry ${isPrac ? 'practical' : 'theory'}">
          <div class="entry-code">${esc(e.course?.code || '')}</div>
          <div class="entry-title">${esc(e.course?.title || '')}</div>
          <div class="entry-meta">${esc(e.lecturer?.name?.split(' ').pop() || '')}</div>
          <div class="entry-meta">${esc(e.venue?.name || '')}</div>
          <div class="entry-meta">${esc(e.studentGroup?.name || '')}</div>
        </div>`;
      });
      gridHTML += '</td>';
    });
    gridHTML += '</tr>';
  });
  gridHTML += '</tbody></table>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Timetable – ${esc(session?.name || '')}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #111; background: #fff; padding: 20px; }
  .header { border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 16px; }
  .header h1 { font-size: 18px; font-weight: 700; }
  .header .meta { color: #555; font-size: 11px; margin-top: 4px; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 10px; font-weight: 600; }
  .score-badge { background: #fff3cd; color: #856404; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th { background: #f0f0f0; border: 1px solid #ccc; padding: 6px 4px; text-align: center; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: .04em; }
  td { border: 1px solid #ddd; padding: 3px; vertical-align: top; min-height: 40px; }
  .time-col { background: #f8f8f8; font-weight: 600; text-align: center; font-size: 10px; color: #555; white-space: nowrap; width: 70px; }
  .end-time { color: #999; font-weight: 400; }
  .entry { border-radius: 3px; padding: 3px 4px; margin: 1px; font-size: 9.5px; }
  .theory   { background: #dbeafe; border-left: 3px solid #3b82f6; }
  .practical { background: #dcfce7; border-left: 3px solid #22c55e; }
  .entry-code  { font-weight: 700; font-size: 10px; color: #1d4ed8; }
  .practical .entry-code { color: #16a34a; }
  .entry-title { font-weight: 500; color: #333; margin-top: 1px; }
  .entry-meta  { color: #666; font-size: 9px; }
  .unscheduled { margin-top: 16px; padding: 10px; background: #fef2f2; border: 1px solid #fca5a5; border-radius: 4px; }
  .unscheduled h3 { color: #dc2626; font-size: 12px; margin-bottom: 6px; }
  .footer { margin-top: 16px; font-size: 9px; color: #999; border-top: 1px solid #eee; padding-top: 8px; }
  @media print {
    body { padding: 10px; }
    .no-print { display: none; }
    @page { margin: 1cm; size: A4 landscape; }
  }
</style>
</head>
<body>
<div class="header">
  <h1>Academic Timetable – ${esc(session?.name || 'Session')}</h1>
  <div class="meta">
    Department: <strong>${esc(department?.name || 'Institution-wide')}</strong> &nbsp;|&nbsp;
    Version: <strong>${version}</strong> &nbsp;|&nbsp;
    <span class="badge score-badge">Fitness Score: ${fitnessScore}</span> &nbsp;|&nbsp;
    Total Classes: <strong>${entries.length}</strong>
  </div>
</div>

<button class="no-print" onclick="window.print()" style="margin-bottom:12px;padding:6px 14px;background:#1d4ed8;color:#fff;border:none;border-radius:4px;cursor:pointer;font-size:12px">
  🖨 Print / Save as PDF
</button>

${gridHTML}

${timetable.unscheduled?.length ? `
<div class="unscheduled">
  <h3>⚠ Unscheduled Courses (${timetable.unscheduled.length})</h3>
  ${timetable.unscheduled.map(c => `<div>• ${esc(c.code || '')} – ${esc(c.title || '')}</div>`).join('')}
</div>` : ''}

<div class="footer">
  Generated by TimetableIQ &nbsp;|&nbsp; ${new Date().toLocaleString()}
  &nbsp;|&nbsp;
  <span style="color:#22c55e">■</span> Practical &nbsp;
  <span style="color:#3b82f6">■</span> Theory
</div>
</body>
</html>`;
}

// ── Express Route Handler ─────────────────────────────────────────────────────

const { Timetable } = require('../models/Timetable');

async function exportTimetable(req, res, next) {
  try {
    const { format = 'html' } = req.query;
    const tt = await Timetable.findById(req.params.id)
      .populate('session', 'name')
      .populate('department', 'name')
      .populate('entries.course', 'code title type credits')
      .populate('entries.lecturer', 'name')
      .populate('entries.venue', 'name type capacity')
      .populate('entries.timeSlot', 'day startTime endTime order')
      .populate('entries.studentGroup', 'name size')
      .populate('unscheduled', 'code title');

    if (!tt) return res.status(404).json({ error: 'Timetable not found' });

    const sessionSlug = (tt.session?.name || 'timetable').replace(/[^a-zA-Z0-9]/g, '_');
    const filename = `timetable_${sessionSlug}_v${tt.version}`;

    switch (format) {
      case 'csv': {
        const csv = toCSV(tt);
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
        return res.send(csv);
      }
      case 'txt': {
        const text = toText(tt);
        res.setHeader('Content-Type', 'text/plain');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}.txt"`);
        return res.send(text);
      }
      case 'html':
      default: {
        const html = toHTML(tt);
        res.setHeader('Content-Type', 'text/html');
        res.setHeader('Content-Disposition', `inline; filename="${filename}.html"`);
        return res.send(html);
      }
    }
  } catch (err) { next(err); }
}

module.exports = { toCSV, toText, toHTML, exportTimetable };
