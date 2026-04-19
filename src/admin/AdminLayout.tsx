import React, { type ComponentType } from 'react';
import { Layout as RaLayout } from 'react-admin';

/**
 * Кастомный Layout админки с улучшенными отступами и контейнером контента
 */
export const AdminLayout: ComponentType<React.ComponentProps<typeof RaLayout>> = (props) => {
  return (
    <RaLayout
      {...props}
      sx={{
        background: 'linear-gradient(135deg, #0A0A0C 0%, #0F0F12 50%, #0A0A0C 100%)',
        minHeight: '100vh',
        [`& .RaLayout-content`]: {
          padding: { xs: 2, sm: 3, md: 4 },
          maxWidth: '100%',
          background: 'transparent',
        },
        [`& .RaLayout-contentWithSidebar`]: {
          background: 'transparent',
        },
        [`& [class*="RaSidebar"]`]: {
          '& [class*="paper"]': {
            borderRight: '1px solid rgba(145, 70, 255, 0.15)',
            boxShadow: '8px 0 32px rgba(0,0,0,0.6), inset -1px 0 0 rgba(145, 70, 255, 0.1)',
            background: 'linear-gradient(180deg, rgba(20, 20, 24, 0.98) 0%, rgba(15, 15, 18, 0.98) 100%)',
            backdropFilter: 'blur(20px)',
          },
        },
        [`& a[class*="RaMenuItemLink"]`]: {
          borderRadius: 12,
          margin: '4px 12px',
          padding: '12px 16px',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          position: 'relative',
          overflow: 'hidden',
          '&::before': {
            content: '""',
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: '3px',
            background: 'linear-gradient(180deg, #9146FF, #8B5CF6)',
            opacity: 0,
            transition: 'opacity 0.3s ease',
          },
          '&:hover': {
            backgroundColor: 'rgba(145, 70, 255, 0.12)',
            transform: 'translateX(4px)',
            '&::before': {
              opacity: 0.5,
            },
          },
          '&[class*="active"]': {
            background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.2) 0%, rgba(139, 92, 246, 0.15) 100%)',
            color: '#FFFFFF',
            fontWeight: 600,
            boxShadow: '0 4px 12px rgba(145, 70, 255, 0.2)',
            '&::before': {
              opacity: 1,
            },
            '&:hover': {
              background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.25) 0%, rgba(139, 92, 246, 0.2) 100%)',
              transform: 'translateX(4px)',
            },
          },
        },
        [`& .RaAppBar-root`]: {
          background: 'linear-gradient(135deg, rgba(20, 20, 24, 0.95) 0%, rgba(26, 26, 31, 0.95) 100%)',
          backdropFilter: 'blur(20px)',
        },
      }}
    />
  );
};
