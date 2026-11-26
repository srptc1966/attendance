import { escapeHtml } from './escapeHtml';

export function printDepartmentReport(title, date, summary, departments) {
  const printWindow = window.open('', '_blank', 'noopener,noreferrer');
  if (!printWindow) return;
  
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Department Attendance Report</title>
      <style>
        body { font-family: 'Inter', sans-serif; padding: 20px; color: #0f172a; }
        .header { text-align: center; margin-bottom: 30px; }
        .header h1 { margin: 0 0 10px 0; font-size: 24px; }
        .header h2 { margin: 0 0 5px 0; font-size: 18px; color: #475569; }
        .header p { margin: 0; color: #64748b; }
        .summary { margin-bottom: 20px; padding: 15px; border: 1px solid #e2e8f0; border-radius: 8px; }
        .summary p { margin: 5px 0; font-weight: 500; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 40px; }
        th, td { padding: 10px; text-align: left; border-bottom: 1px solid #e2e8f0; }
        th { background-color: #f8fafc; font-weight: 600; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        .signatures { display: flex; justify-content: space-between; margin-top: 60px; padding-top: 20px; }
        .sig-block { text-align: center; width: 200px; border-top: 1px solid #cbd5e1; padding-top: 10px; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>Sri Ramakrishna Polytechnic College</h1>
        <h2>${escapeHtml(title)}</h2>
        <p>Report Generated on — ${escapeHtml(date)}</p>
      </div>
      
      <div class="summary">
        <p>Overall Summary:</p>
        <p>Total Students: ${escapeHtml(summary.total)} | Total Present: ${escapeHtml(summary.present)}</p>
        <p>Total Absent: ${escapeHtml(summary.absent)} | Overall Percentage: ${escapeHtml(summary.percentage)}%</p>
      </div>
      
      <table>
        <thead>
          <tr>
            <th>Department</th>
            <th class="text-right">Total</th>
            <th class="text-right">Present</th>
            <th class="text-right">Absent</th>
            <th class="text-center">Attendance %</th>
          </tr>
        </thead>
        <tbody>
          ${departments.map(d => {
            const percent = d.total > 0 ? Math.round((d.present / d.total) * 100) : 100;
            return `
              <tr>
                <td><strong>${escapeHtml(d.name)}</strong></td>
                <td class="text-right">${escapeHtml(d.total)}</td>
                <td class="text-right">${escapeHtml(d.present)}</td>
                <td class="text-right">${escapeHtml(d.absent)}</td>
                <td class="text-center">${escapeHtml(percent)}%</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      
      <div class="signatures">
        <div class="sig-block">Prepared By</div>
        <div class="sig-block">Principal Signature</div>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  
  // Wait for resources to load before printing
  setTimeout(() => {
    printWindow.print();
    printWindow.close();
  }, 250);
}
