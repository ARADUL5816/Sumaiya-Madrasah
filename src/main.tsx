import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  const cap = (window as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  }).Capacitor;
  if (cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android') {
    document.documentElement.classList.add('is-android-apk');
  }
}

createRoot(document.getElementById('root')!).render(<App />);
