'use client';

import { useEffect, useState } from 'react';
import { EMAIL_USER, EMAIL_DOMAIN } from '../lib/data';

// Assembles the email client-side only (simple scraper protection,
// same behavior as the original setProtectedEmail()).
export function useEmail() {
  const [email, setEmail] = useState('');
  useEffect(() => {
    setEmail(`${EMAIL_USER}@${EMAIL_DOMAIN}`);
  }, []);
  return email;
}
