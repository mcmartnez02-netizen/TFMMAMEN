/* Embed para el widget de código de Readymag: solo la gráfica y los trackers, con su lógica real. */
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/site.css';
import './styles/data.css';
import './styles/motion.css';
import './styles/v6.css';
import './styles/v7.css';
import './styles/v8.css';
import './styles/v9.css';
import { HeartRateSection } from './components/HeartRate';
import { Trackers } from './components/Trackers';
import { loadBundledDataset, type HRDataset } from './lib/heartrate';

const bundled = loadBundledDataset();
const params = new URLSearchParams(location.search);
const part = params.get('parte'); // 'grafica' | 'trackers' | null (ambas)
// marco=no: sin fondo, sin cabecera ni resplandor; el marco se monta en Readymag
if (params.get('marco') === 'no') document.body.classList.add('sin-marco');

function Embed() {
  const [ds, setDs] = useState<HRDataset | null>(bundled);
  return (
    <>
      {part !== 'trackers' && <HeartRateSection ds={ds} setDs={(d) => setDs(d ?? bundled)} />}
      {part !== 'grafica' && <Trackers />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Embed />
  </StrictMode>,
);
