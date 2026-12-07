import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import App from './App';
import { AmbientLayer } from './components/Ambient';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root-Element #root fehlt in index.html.');
}

createRoot(rootElement).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <AmbientLayer />
      <App />
    </MotionConfig>
  </StrictMode>,
);