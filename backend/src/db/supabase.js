const { createClient } = require('@supabase/supabase-js');
const config = require('../config/env');

let supabaseAdmin = null;
let supabaseAnon = null;

if (config.supabase.configured) {
    supabaseAdmin = createClient(config.supabase.url, config.supabase.serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
    });
    supabaseAnon = createClient(config.supabase.url, config.supabase.anonKey, {
        auth: { autoRefreshToken: false, persistSession: false }
    });
}

module.exports = {
    supabaseAdmin,
    supabaseAnon,
    isConfigured: config.supabase.configured
};
