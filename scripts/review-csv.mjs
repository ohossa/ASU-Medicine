export function csv(rows,fields=Object.keys(rows[0])) {
  const quote = value => '"'+String(value??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const lines=[fields,...rows.map(r=>fields.map(f=>r[f]))];
  return '\uFEFF'+lines.map(line=>line.map(quote).join(',')).join('\r\n')+'\r\n';
}
