import React, { useSyncExternalStore } from 'react';
import { loadingState, subscribeLoading } from '../services/loading';
import './Loader.css';

export default function Loader() {
  const { busy, saving } = useSyncExternalStore(subscribeLoading, loadingState);
  if (!busy) return null;
  return (
    <div className={saving ? 'app-loader app-loader-blocking' : 'app-loader'} role="status" aria-label={saving ? 'Saving' : 'Loading'}>
      <i className="app-loader-bar" />
      <span className="app-loader-spinner" />
    </div>
  );
}
