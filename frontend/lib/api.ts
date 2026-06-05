import axios from 'axios';
import { supabase } from './supabase';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'
});

api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  const { data: { session: refreshedSession } } = await supabase.auth.refreshSession();
  const activeSession = refreshedSession || session;
  if (activeSession?.access_token) {
    config.headers.Authorization = `Bearer ${activeSession.access_token}`;
  }
  return config;
});

export default api;
