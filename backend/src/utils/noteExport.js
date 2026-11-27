const escapePdfText = (str = '') =>
  String(str)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');

const wrapLines = (text = '', maxChars = 82) => {
  const result = [];
  for (const raw of String(text).split(/\r?\n/)) {
    if (!raw.trim()) {
      result.push('');
      continue;
    }
    const words = raw.split(/\s+/);
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > maxChars) {
        if (line) result.push(line);
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    }
    if (line) result.push(line);
  }
  return result;
};

/**
 * Generates a valid single/multi-line PDF 1.4 buffer with zero external dependencies.
 */
export const buildPdfBuffer = (note) => {
  const lines = [
    { text: 'CAMPUSFLOW - STUDY NOTES', size: 10, bold: true },
    { text: note.title || 'Study Note', size: 16, bold: true },
    {
      text: [
        note.course ? `Course: ${note.course.code} - ${note.course.name}` : null,
        note.topic ? `Topic: ${note.topic}` : null,
        note.uploadedBy?.name ? `Faculty: ${note.uploadedBy.name}` : null,
      ]
        .filter(Boolean)
        .join(' | '),
      size: 10,
      bold: false,
    },
    { text: '--------------------------------------------------------------------------', size: 10, bold: false },
  ];

  if (note.description) {
    for (const l of wrapLines(note.description, 84)) {
      lines.push({ text: l, size: 11, bold: false });
    }
    lines.push({ text: '', size: 10, bold: false });
  }

  for (const l of wrapLines(note.content || 'See attached file.', 84)) {
    lines.push({ text: l, size: 11, bold: false });
  }

  const streamOps = ['BT'];
  let y = 780;
  for (const item of lines.slice(0, 44)) {
    const font = item.bold ? '/F2' : '/F1';
    streamOps.push(`${font} ${item.size} Tf`);
    streamOps.push(`1 0 0 1 50 ${y} Tm`);
    streamOps.push(`(${escapePdfText(item.text)}) Tj`);
    y -= item.size + 6;
    if (y < 50) break;
  }
  streamOps.push('ET');
  const stream = streamOps.join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(stream, 'utf8')} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

/**
 * Generates a Microsoft Word (.doc) buffer compatible with Word & LibreOffice.
 */
export const buildWordBuffer = (note) => {
  const courseLine = note.course ? `${note.course.code} — ${note.course.name}` : '';
  const bodyHtml = escapeHtml(note.content || 'See attached document.')
    .split(/\r?\n/)
    .map((line) => `<p style="margin:6pt 0;font-size:11pt;line-height:1.5;">${line || '&nbsp;'}</p>`)
    .join('');

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(note.title)}</title>
</head>
<body style="font-family:Calibri,Arial,sans-serif;color:#1e293b;margin:36pt;">
  <p style="color:#1E6BFF;font-size:10pt;font-weight:bold;margin:0 0 6pt 0;">CAMPUSFLOW — STUDY NOTES</p>
  <h1 style="font-size:18pt;color:#0f172a;margin:0 0 8pt 0;">${escapeHtml(note.title)}</h1>
  <p style="font-size:10pt;color:#475569;margin:0 0 12pt 0;">
    ${courseLine ? `<strong>Course:</strong> ${escapeHtml(courseLine)} &nbsp;|&nbsp; ` : ''}
    <strong>Topic:</strong> ${escapeHtml(note.topic || 'Lecture Notes')}
    ${note.uploadedBy?.name ? ` &nbsp;|&nbsp; <strong>Faculty:</strong> ${escapeHtml(note.uploadedBy.name)}` : ''}
  </p>
  ${note.description ? `<p style="font-size:11pt;color:#334155;font-style:italic;border-bottom:1px solid #cbd5e1;padding-bottom:10pt;">${escapeHtml(note.description)}</p>` : ''}
  <div style="margin-top:12pt;">${bodyHtml}</div>
</body>
</html>`;

  return Buffer.from(html, 'utf8');
};
