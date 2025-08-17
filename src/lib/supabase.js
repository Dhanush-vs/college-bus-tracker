import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://iethypjkmfyyrurdicwn.supabase.co';
const supabaseAnon = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlldGh5cGprbWZ5eXJ1cmRpY3duIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTUzNjIyMjUsImV4cCI6MjA3MDkzODIyNX0.LaRCnlsHI_Mg2tu0fwcWaysYzrijVIa-YXb2R-tS38Q';

export const supabase = createClient(supabaseUrl, supabaseAnon, {
  auth: { persistSession: true, autoRefreshToken: true },
  realtime: { params: { eventsPerSecond: 5 } },
});
