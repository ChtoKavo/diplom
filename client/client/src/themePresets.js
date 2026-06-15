export const THEME_STORAGE_KEY = 'chillout-theme';
export const DEFAULT_THEME = 'orange';

export const THEME_PRESETS = [
  {
    id: 'orange',
    label: 'Янтарная',
    primary: '#FFA705',
    dark: '#FF8C00'
  },
  {
    id: 'sky',
    label: 'Небесная',
    primary: '#38BDF8',
    dark: '#0EA5E9'
  },
  {
    id: 'emerald',
    label: 'Изумрудная',
    primary: '#34D399',
    dark: '#10B981'
  },
  {
    id: 'violet',
    label: 'Фиолетовая',
    primary: '#A78BFA',
    dark: '#8B5CF6'
  },
  {
    id: 'rose',
    label: 'Розовая',
    primary: '#FB7185',
    dark: '#F43F5E'
  }
];

export const getThemePreset = (themeId) => (
  THEME_PRESETS.find((preset) => preset.id === themeId) || THEME_PRESETS[0]
);
