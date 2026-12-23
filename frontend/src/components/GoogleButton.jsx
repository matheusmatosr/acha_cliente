import { useEffect, useRef } from 'react';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

// Botão oficial do Google (Google Identity Services). Some se não houver Client ID.
export default function GoogleButton({ onCredential, text = 'continue_with' }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!CLIENT_ID) return;
    const render = () => {
      window.google.accounts.id.initialize({ client_id: CLIENT_ID, callback: (r) => onCredential(r.credential) });
      window.google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', shape: 'pill', text, width: 360, locale: 'pt-BR' });
    };
    if (window.google?.accounts) return render();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = render;
    document.head.appendChild(s);
  }, [onCredential, text]);
  if (!CLIENT_ID) return null;
  return <div ref={ref} style={{ display: 'flex', justifyContent: 'center', minHeight: 44 }} />;
}

export const googleEnabled = !!CLIENT_ID;
