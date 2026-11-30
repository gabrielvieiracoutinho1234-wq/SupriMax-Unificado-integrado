import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './estilos.css';
import { TemaProvider } from './contexto/Tema';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <TemaProvider><App /></TemaProvider>
  </React.StrictMode>,
);
