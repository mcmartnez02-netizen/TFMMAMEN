import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/site.css';
import './styles/data.css';
import './styles/motion.css';
import './styles/v6.css';
import './styles/v7.css';
import './styles/v8.css';
import './styles/v9.css';
import './styles/v10.css';
import './styles/v11.css';
import './styles/v12.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
