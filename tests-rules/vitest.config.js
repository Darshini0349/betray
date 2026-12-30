// Only for the attacks on the database: `npm test` doesn't look in this folder.
export default { test: { environment: 'node', include: ['**/*.test.js'], fileParallelism: false } };
