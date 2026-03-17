// Configuração Supabase
const SUPABASE_URL = 'https://ggnmiwrvkcagpmwkocla.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdnbm1pd3J2a2NhZ3Btd2tvY2xhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEyNDIwOTYsImV4cCI6MjA4NjgxODA5Nn0.fGbdkhQng8M6Se9VmVE-fMbAGI9aDLHn6H7opjpojGI';

// Importar cliente Supabase
const { createClient } = window.supabase;

// Inicializar cliente Supabase
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Exportar para uso em outros scripts
window.sb = supabaseClient;
