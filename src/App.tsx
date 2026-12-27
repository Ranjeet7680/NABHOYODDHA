import React, { useEffect } from 'react';
import { AppRouter } from './routes/AppRouter';
import { useGameStore } from './store/useGameStore';

export const App: React.FC = () => {
  const initApp = useGameStore((s) => s.initApp);

  useEffect(() => {
    const cleanup = initApp();
    return cleanup;
  }, [initApp]);

  return <AppRouter />;
};
