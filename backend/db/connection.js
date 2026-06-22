// Deprecated — use supabase.js instead
// const { Pool } = require('pg');
// const supabase client is used via ../db/supabase.js

module.exports = {
    query: () => { throw new Error('Use supabase.js client instead of pg connection.js'); }
};
