'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

interface Notification {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
  duration?: number;
}

interface NotificationContextType {
  addNotification: (message: string, type: 'success' | 'error' | 'warning' | 'info', duration?: number) => void;
  removeNotification: (id: string) => void;
  notifications: Notification[];
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const addNotification = (
    message: string,
    type: 'success' | 'error' | 'warning' | 'info',
    /** DS: success/info ~5s; errors stay until closed when duration omitted as sticky */
    duration?: number
  ) => {
    const id = Math.random().toString(36).substr(2, 9);
    const resolvedDuration =
      duration !== undefined
        ? duration
        : type === 'error'
          ? 0 // sticky until dismissed
          : 5000;
    const newNotification: Notification = {
      id,
      message,
      type,
      duration: resolvedDuration,
    };

    setNotifications(prev => [...prev, newNotification]);

    if (resolvedDuration > 0) {
      setTimeout(() => {
        removeNotification(id);
      }, resolvedDuration);
    }
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
  };

  /** DS Toast: solid positive/negative fill, ui-on-accent text, ui-shadow-3 */
  const getNotificationStyles = (type: string) => {
    switch (type) {
      case 'success':
        return 'bg-[var(--ui-positive,#2E844A)] border-[var(--ui-positive,#2E844A)] text-[var(--ui-on-accent,#fff)]';
      case 'error':
        return 'bg-[var(--ui-negative,#BA0517)] border-[var(--ui-negative,#BA0517)] text-[var(--ui-on-accent,#fff)]';
      case 'warning':
        return 'bg-[var(--ui-warning,#8C4B02)] border-[var(--ui-warning,#8C4B02)] text-[var(--ui-on-accent,#fff)]';
      case 'info':
        return 'bg-[var(--ui-info,#0B5FD3)] border-[var(--ui-info,#0B5FD3)] text-[var(--ui-on-accent,#fff)]';
      default:
        return 'bg-[var(--ui-neutral-soft,#ECEBEA)] border-[var(--ui-border,#E5E5E5)] text-[var(--ui-text,#181818)]';
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'success':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
        );
      case 'error':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
          </svg>
        );
      case 'warning':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        );
      case 'info':
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
        );
      default:
        return null;
    }
  };

  return (
    <NotificationContext.Provider value={{ addNotification, removeNotification, notifications }}>
      {children}
      {/* DS: toasts bottom-left of content area */}
      <div className="fixed bottom-4 left-4 z-[100001] space-y-2 max-w-sm pointer-events-none">
        {notifications.map((notification) => (
          <div
            key={notification.id}
            role="status"
            className={`pointer-events-auto flex items-center p-3 border rounded-[var(--radius-md,4px)] shadow-[var(--ui-shadow-3)] ${getNotificationStyles(notification.type)} transition-opacity duration-[var(--motion-duration-medium,200ms)]`}
          >
            <div className="shrink-0 mr-3">
              {getIcon(notification.type)}
            </div>
            <div className="flex-1">
              <p className="text-[13px] font-medium leading-5">{notification.message}</p>
            </div>
            <button
              type="button"
              onClick={() => removeNotification(notification.id)}
              className="shrink-0 ml-3 opacity-80 hover:opacity-100 transition-opacity"
              aria-label="Dismiss"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
} 