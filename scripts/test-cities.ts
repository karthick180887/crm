import { findCity } from '../lib/cities';
import { normalisePhone, formatPhone } from '../lib/utils';

console.log('--- City fuzzy lookup ---');
const tests = ['Chennai', 'Chennnai', 'salem', 'BANGALORE', 'mysore', 'kovai', 'tvm', 'pondy', 'Vizag', 'munnaar', 'xyz', 'ab'];
for (const t of tests) {
  const c = findCity(t);
  console.log(`  "${t}" → ${c ? `${c.name} (${c.state}) ${c.lat},${c.lng}` : 'NOT FOUND'}`);
}

console.log('\n--- Phone normalisation ---');
const phones = ['9876543210', '+91 98765 43210', '0091 9876543210', '09876543210', '+1 415 555 2671', '+44 20 7946 0958', '+971 50 123 4567', 'garbage', '', '1234'];
for (const p of phones) {
  const e164 = normalisePhone(p);
  console.log(`  "${p}" → ${e164 ?? 'INVALID'}${e164 ? ` (display: ${formatPhone(e164)})` : ''}`);
}
