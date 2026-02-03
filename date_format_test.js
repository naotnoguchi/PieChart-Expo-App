function formatLocal(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoDatePart(date) {
  return date.toISOString().split('T')[0];
}

const samples = [
  new Date(2025, 7, 14, 0, 0, 0),  // Local 2025-08-14 00:00:00
  new Date(2025, 7, 14, 12, 0, 0), // Local 2025-08-14 12:00:00
  new Date(),                       // Now
];

console.log('Timezone offset (minutes):', new Date().getTimezoneOffset());
for (const d of samples) {
  console.log('---');
  console.log('Local time:         ', d.toString());
  console.log('Local YYYY-MM-DD:   ', formatLocal(d));
  console.log('ISO string:         ', d.toISOString());
  console.log('ISO date-part:      ', isoDatePart(d));
}

console.log('\nNote: If your timezone offset is non-zero, ISO date-part may differ from local YYYY-MM-DD at/near local midnight. This is why we use local getters in Calendar.');