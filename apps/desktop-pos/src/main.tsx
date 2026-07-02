import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { enqueueOperation } from './sync/sync-queue';

function App() {
  const [status, setStatus] = React.useState('Offline ready');

  const saveOfflineSale = async () => {
    await enqueueOperation({
      type: 'POS_SALE',
      payload: {
        invoiceNo: `POS-${Date.now()}`,
        total: 0,
        dateAd: new Date().toISOString(),
      },
    });
    setStatus('Sale queued for sync');
  };

  return (
    <main className="pos-shell">
      <section className="pos-header">
        <h1>Desktop POS</h1>
        <span>{status}</span>
      </section>
      <section className="pos-grid">
        <button onClick={saveOfflineSale}>Save Sale</button>
        <button>Inventory</button>
        <button>Sync</button>
        <button>Settings</button>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
