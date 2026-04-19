import { useContext } from 'react';
import { SocketContext, type SocketContextValue } from './SocketContext';

export function useSocketContext(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocketContext must be used within SocketProvider');
  }
  return ctx;
}
