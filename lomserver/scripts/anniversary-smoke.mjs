const base = process.argv[2] || 'http://127.0.0.1:3000';
const paths = ['activities', 'announcements', 'leaderboard', 'milestones'];
for (const path of paths) {
  const response = await fetch(base + '/api/anniversary/' + path, { signal: AbortSignal.timeout(5000) });
  if (!response.ok || !Array.isArray(await response.json())) throw new Error('Anniversary health failed: ' + path);
}
const locked = await fetch(base + '/api/anniversary/users', { signal: AbortSignal.timeout(5000) });
if (locked.status !== 401) throw new Error('Anniversary admin API allowed an unauthenticated request');
process.stdout.write('Anniversary routes and admin authentication passed\n');
