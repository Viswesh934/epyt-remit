import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RemitGame } from './components/RemitGame';

export const App = () => {
  return <RemitGame />;
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
