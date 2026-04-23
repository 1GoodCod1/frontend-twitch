import {
  Admin,
  Resource,
  List,
  Datagrid,
  TextField,
  DateField,
  BooleanField,
  EmailField,
  EditGuesser,
  ShowGuesser,
  fetchUtils,
} from 'react-admin';
import simpleRestProvider from 'ra-data-simple-rest';
import russianMessages from 'ra-language-russian';
import polyglotI18nProvider from 'ra-i18n-polyglot';
import { createTheme } from '@mui/material/styles';
import { API_BASE_URL } from '../api/axios';
import { adminAuthProvider } from '../auth/adminAuthProvider';
import { AdminLayout } from '../admin/AdminLayout';
import { StreamerInvitesPage } from '../admin/StreamerInvitesPage';
import { StrogoLiveLogo } from '../components/StrogoLiveLogo';

// Кастомные List компоненты с улучшенным дизайном
const UserList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="twitchUserId" label="Twitch ID" />
      <TextField source="twitchUsername" label="Username" />
      <EmailField source="email" />
      <DateField source="createdAt" label="Создан" showTime />
    </Datagrid>
  </List>
);

const StreamerList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="twitchChannelId" label="Channel ID" />
      <TextField source="twitchChannelName" label="Канал" />
      <TextField source="twitchUsername" label="Username" />
      <TextField source="role" label="Роль" />
      <BooleanField source="isActive" label="Активен" />
      <DateField source="createdAt" label="Создан" showTime />
    </Datagrid>
  </List>
);

const GiveawayList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="title" label="Название" />
      <TextField source="status" label="Статус" />
      <TextField source="keyword" label="Ключевое слово" />
      <DateField source="startedAt" label="Начат" showTime />
      <DateField source="endedAt" label="Завершён" showTime />
      <DateField source="createdAt" label="Создан" showTime />
    </Datagrid>
  </List>
);

const ParticipantList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="twitchUsername" label="Username" />
      <TextField source="status" label="Статус" />
      <DateField source="joinedAt" label="Присоединился" showTime />
    </Datagrid>
  </List>
);

const WinnerList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="status" label="Статус" />
      <TextField source="responseMessage" label="Ответ" />
      <DateField source="selectedAt" label="Выбран" showTime />
      <DateField source="respondedAt" label="Ответил" showTime />
    </Datagrid>
  </List>
);

const GiveawayRuleList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="type" label="Тип" />
      <TextField source="value" label="Значение" />
      <BooleanField source="isActive" label="Активно" />
    </Datagrid>
  </List>
);

const StreamerNoteList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="noteType" label="Тип" />
      <TextField source="content" label="Содержание" />
      <DateField source="createdAt" label="Создан" showTime />
    </Datagrid>
  </List>
);

const ChatMessageList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="username" label="Пользователь" />
      <TextField source="message" label="Сообщение" />
      <DateField source="timestamp" label="Время" showTime />
    </Datagrid>
  </List>
);

const AIAnalysisList = () => (
  <List sx={{ '& .RaList-main': { borderRadius: 2, overflow: 'hidden' } }}>
    <Datagrid rowClick="show" sx={{ '& .RaDatagrid-tableWrapper': { borderRadius: 2 } }}>
      <TextField source="id" />
      <TextField source="analysisType" label="Тип" />
      <TextField source="result" label="Результат" />
      <DateField source="createdAt" label="Создан" showTime />
    </Datagrid>
  </List>
);

// HTTP клиент с credentials для передачи cookies
const httpClient = (url: string, options: fetchUtils.Options = {}) => {
  return fetchUtils.fetchJson(url, {
    ...options,
    credentials: 'include',
  });
};

// Data provider для react-admin с credentials
const dataProvider = simpleRestProvider(`${API_BASE_URL}/admin`, httpClient);

// i18n provider для русского языка
const i18nProvider = polyglotI18nProvider(() => russianMessages, 'ru');

// Профессиональная тёмная тема для админки с градиентами и продвинутыми эффектами
const darkTheme = createTheme({
  shape: {
    borderRadius: 16,
  },
  palette: {
    mode: 'dark',
    primary: {
      main: '#9146FF',
      light: '#B794F6',
      dark: '#7C3AED',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#8B5CF6',
      light: '#A78BFA',
      dark: '#6D28D9',
    },
    background: {
      default: '#0A0A0C',
      paper: '#141418',
    },
    text: {
      primary: '#F5F5F5',
      secondary: '#B4B4B8',
      disabled: '#71717A',
    },
    divider: 'rgba(255,255,255,0.06)',
    success: { main: '#10B981', light: '#34D399', dark: '#059669' },
    error: { main: '#EF4444', light: '#F87171', dark: '#DC2626' },
    warning: { main: '#F59E0B', light: '#FBBF24', dark: '#D97706' },
    info: { main: '#3B82F6', light: '#60A5FA', dark: '#2563EB' },
  },
  typography: {
    fontFamily: '"Nunito", "Poppins", "Montserrat", "Comic Relief", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h4: {
      fontWeight: 700,
      letterSpacing: '-0.02em',
      lineHeight: 1.2,
    },
    h5: {
      fontWeight: 600,
      letterSpacing: '-0.01em',
      lineHeight: 1.3,
    },
    h6: {
      fontWeight: 600,
      letterSpacing: '-0.01em',
      fontSize: '1.125rem',
    },
    subtitle1: {
      fontWeight: 500,
      fontSize: '0.9375rem',
      letterSpacing: '0.01em',
    },
    subtitle2: {
      fontWeight: 500,
      fontSize: '0.8125rem',
    },
    body1: {
      fontSize: '0.9375rem',
      lineHeight: 1.6,
    },
    body2: {
      fontSize: '0.875rem',
      color: '#B4B4B8',
      lineHeight: 1.5,
    },
    button: {
      fontWeight: 500,
      letterSpacing: '0.02em',
    },
  },
  transitions: {
    duration: {
      shortest: 150,
      shorter: 200,
      short: 250,
      standard: 300,
      complex: 375,
      enteringScreen: 225,
      leavingScreen: 195,
    },
    easing: {
      easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
      easeOut: 'cubic-bezier(0.0, 0, 0.2, 1)',
      easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
      sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          scrollbarColor: '#3F3F46 #141418',
          scrollbarWidth: 'thin',
          '&::-webkit-scrollbar': {
            width: '8px',
            height: '8px',
          },
          '&::-webkit-scrollbar-track': {
            background: '#141418',
          },
          '&::-webkit-scrollbar-thumb': {
            background: '#3F3F46',
            borderRadius: '4px',
            '&:hover': {
              background: '#52525B',
            },
          },
        },
        '*': {
          '&::-webkit-scrollbar': {
            width: '8px',
            height: '8px',
          },
          '&::-webkit-scrollbar-track': {
            background: 'transparent',
          },
          '&::-webkit-scrollbar-thumb': {
            background: '#3F3F46',
            borderRadius: '4px',
            '&:hover': {
              background: '#52525B',
            },
          },
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: 'linear-gradient(135deg, #141418 0%, #1A1A1F 100%)',
          backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(145, 70, 255, 0.12)',
          boxShadow: '0 4px 24px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)',
          position: 'sticky',
          zIndex: 1100,
          '&::before': {
            content: '""',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '1px',
            background: 'linear-gradient(90deg, transparent, rgba(145, 70, 255, 0.5), transparent)',
          },
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: 'linear-gradient(180deg, #141418 0%, #0F0F12 100%)',
          borderRight: '1px solid rgba(145, 70, 255, 0.1)',
          borderRadius: 0,
          boxShadow: '4px 0 32px rgba(0,0,0,0.5)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          background: 'linear-gradient(135deg, rgba(20, 20, 24, 0.9) 0%, rgba(15, 15, 18, 0.95) 100%)',
          backdropFilter: 'blur(10px)',
          borderRadius: 16,
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            boxShadow: '0 12px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(145, 70, 255, 0.1)',
            transform: 'translateY(-2px)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          background: 'linear-gradient(135deg, rgba(20, 20, 24, 0.95) 0%, rgba(15, 15, 18, 0.98) 100%)',
          backdropFilter: 'blur(10px)',
          borderRadius: 16,
          border: '1px solid rgba(255,255,255,0.08)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.05)',
          overflow: 'hidden',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          position: 'relative',
          '&::before': {
            content: '""',
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '2px',
            background: 'linear-gradient(90deg, transparent, rgba(145, 70, 255, 0.3), transparent)',
            opacity: 0,
            transition: 'opacity 0.3s ease',
          },
          '&:hover': {
            boxShadow: '0 12px 48px rgba(0,0,0,0.5), 0 0 0 1px rgba(145, 70, 255, 0.15)',
            transform: 'translateY(-4px)',
            '&::before': {
              opacity: 1,
            },
          },
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.12) 0%, rgba(139, 92, 246, 0.08) 100%)',
          '& .MuiTableCell-head': {
            fontWeight: 600,
            color: '#F5F5F5',
            borderBottom: '2px solid rgba(145, 70, 255, 0.2)',
            fontSize: '0.8125rem',
            letterSpacing: '0.02em',
            textTransform: 'uppercase',
            padding: '16px 20px',
            background: 'transparent',
            position: 'relative',
            '&::after': {
              content: '""',
              position: 'absolute',
              bottom: 0,
              left: '20%',
              right: '20%',
              height: '2px',
              background: 'linear-gradient(90deg, transparent, rgba(145, 70, 255, 0.5), transparent)',
            },
          },
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            backgroundColor: 'rgba(145, 70, 255, 0.08)',
            transform: 'scale(1.01)',
            boxShadow: '0 4px 12px rgba(145, 70, 255, 0.15)',
          },
          '&:last-child .MuiTableCell-body': {
            borderBottom: 'none',
          },
          '&:nth-of-type(even)': {
            backgroundColor: 'rgba(255,255,255,0.02)',
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: '1px solid rgba(255,255,255,0.06)',
          padding: '16px 20px',
          fontSize: '0.9375rem',
          transition: 'color 0.2s ease',
        },
        head: {
          fontWeight: 600,
        },
        body: {
          color: '#E4E4E7',
          '&:hover': {
            color: '#F5F5F5',
          },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 500,
          borderRadius: 12,
          padding: '10px 24px',
          fontSize: '0.9375rem',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          position: 'relative',
          overflow: 'hidden',
          '&::before': {
            content: '""',
            position: 'absolute',
            top: 0,
            left: '-100%',
            width: '100%',
            height: '100%',
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)',
            transition: 'left 0.5s ease',
          },
          '&:hover::before': {
            left: '100%',
          },
        },
        containedPrimary: {
          background: 'linear-gradient(135deg, #9146FF 0%, #7C3AED 100%)',
          boxShadow: '0 4px 16px rgba(145, 70, 255, 0.4), 0 0 0 1px rgba(145, 70, 255, 0.2)',
          color: '#FFFFFF',
          '&:hover': {
            background: 'linear-gradient(135deg, #A855F7 0%, #8B5CF6 100%)',
            boxShadow: '0 8px 24px rgba(145, 70, 255, 0.5), 0 0 0 1px rgba(145, 70, 255, 0.3)',
            transform: 'translateY(-2px)',
          },
          '&:active': {
            transform: 'translateY(0)',
            boxShadow: '0 2px 8px rgba(145, 70, 255, 0.4)',
          },
        },
        outlined: {
          borderColor: 'rgba(255,255,255,0.2)',
          borderWidth: '1.5px',
          color: '#E4E4E7',
          '&:hover': {
            borderColor: '#9146FF',
            backgroundColor: 'rgba(145, 70, 255, 0.1)',
            boxShadow: '0 4px 12px rgba(145, 70, 255, 0.2)',
            transform: 'translateY(-1px)',
          },
        },
        text: {
          color: '#B4B4B8',
          '&:hover': {
            backgroundColor: 'rgba(145, 70, 255, 0.08)',
            color: '#F5F5F5',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          fontWeight: 500,
          fontSize: '0.8125rem',
          height: '28px',
          padding: '0 12px',
          transition: 'all 0.2s ease',
        },
        colorPrimary: {
          background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.25) 0%, rgba(139, 92, 246, 0.2) 100%)',
          color: '#C4B5FD',
          border: '1px solid rgba(145, 70, 255, 0.3)',
          '&:hover': {
            background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.35) 0%, rgba(139, 92, 246, 0.3) 100%)',
            transform: 'scale(1.05)',
          },
        },
        colorSuccess: {
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.25) 0%, rgba(5, 150, 105, 0.2) 100%)',
          color: '#6EE7B7',
          border: '1px solid rgba(16, 185, 129, 0.3)',
        },
        colorError: {
          background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.25) 0%, rgba(220, 38, 38, 0.2) 100%)',
          color: '#FCA5A5',
          border: '1px solid rgba(239, 68, 68, 0.3)',
        },
        colorDefault: {
          backgroundColor: 'rgba(255,255,255,0.08)',
          color: '#B4B4B8',
          border: '1px solid rgba(255,255,255,0.1)',
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            backgroundColor: 'rgba(145, 70, 255, 0.15)',
            transform: 'scale(1.1)',
            boxShadow: '0 4px 12px rgba(145, 70, 255, 0.2)',
          },
        },
      },
    },
    MuiInputBase: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: 'rgba(255,255,255,0.04)',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          '& .MuiOutlinedInput-notchedOutline': {
            borderColor: 'rgba(255,255,255,0.12)',
            borderWidth: '1.5px',
            transition: 'all 0.3s ease',
          },
          '&:hover': {
            backgroundColor: 'rgba(255,255,255,0.06)',
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: 'rgba(145, 70, 255, 0.4)',
            },
          },
          '&.Mui-focused': {
            backgroundColor: 'rgba(145, 70, 255, 0.08)',
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: '#9146FF',
              borderWidth: '2px',
              boxShadow: '0 0 0 4px rgba(145, 70, 255, 0.1)',
            },
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiInputLabel-root': {
            color: '#B4B4B8',
            '&.Mui-focused': {
              color: '#9146FF',
            },
          },
        },
      },
    },
    MuiPagination: {
      styleOverrides: {
        root: {
          '& .MuiPaginationItem-root': {
            color: '#B4B4B8',
            borderRadius: 10,
            transition: 'all 0.2s ease',
            '&:hover': {
              backgroundColor: 'rgba(145, 70, 255, 0.15)',
              color: '#F5F5F5',
            },
            '&.Mui-selected': {
              background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.3) 0%, rgba(139, 92, 246, 0.25) 100%)',
              color: '#FFFFFF',
              border: '1px solid rgba(145, 70, 255, 0.4)',
              boxShadow: '0 2px 8px rgba(145, 70, 255, 0.3)',
              '&:hover': {
                background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.4) 0%, rgba(139, 92, 246, 0.35) 100%)',
                transform: 'scale(1.05)',
              },
            },
          },
        },
      },
    },
    MuiToolbar: {
      styleOverrides: {
        root: {
          minHeight: '64px !important',
          padding: '0 24px !important',
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          margin: '4px 8px',
          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          '&:hover': {
            backgroundColor: 'rgba(145, 70, 255, 0.1)',
            transform: 'translateX(4px)',
          },
          '&.Mui-selected': {
            background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.2) 0%, rgba(139, 92, 246, 0.15) 100%)',
            borderLeft: '3px solid #9146FF',
            '&:hover': {
              background: 'linear-gradient(135deg, rgba(145, 70, 255, 0.25) 0%, rgba(139, 92, 246, 0.2) 100%)',
            },
          },
        },
      },
    },
  },
});

/**
 * React-Admin интерфейс для администрирования
 */
export default function AdminPage() {
  return (
    <Admin
      dataProvider={dataProvider}
      authProvider={adminAuthProvider}
      i18nProvider={i18nProvider}
      theme={darkTheme}
      layout={AdminLayout}
      title={<StrogoLiveLogo showText size="sm" />}
      basename="/admin"
      requireAuth
    >
      {/* Кастомные списки для каждого ресурса */}
      <Resource
        name="users"
        list={UserList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'Пользователи' }}
      />
      <Resource
        name="streamers"
        list={StreamerList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'Стримеры' }}
      />
      <Resource
        name="streamerInvites"
        list={StreamerInvitesPage}
        options={{ label: 'Приглашения стримеров' }}
      />
      <Resource
        name="giveaways"
        list={GiveawayList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'Розыгрыши' }}
      />
      <Resource
        name="giveawayRules"
        list={GiveawayRuleList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'Правила розыгрышей' }}
      />
      <Resource
        name="participants"
        list={ParticipantList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'Участники' }}
      />
      <Resource
        name="winners"
        list={WinnerList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'Победители' }}
      />
      <Resource
        name="streamerNotes"
        list={StreamerNoteList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'Заметки стримера' }}
      />
      <Resource
        name="chatMessages"
        list={ChatMessageList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'Сообщения чата' }}
      />
      <Resource
        name="aiAnalysis"
        list={AIAnalysisList}
        edit={EditGuesser}
        show={ShowGuesser}
        options={{ label: 'AI Анализ' }}
      />
    </Admin>
  );
}
