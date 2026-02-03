import React, { createContext, useContext, useReducer, useEffect, ReactNode } from 'react';
import { AppState, AppAction, Template, Block, ScheduleAssignment } from '../types';
import { 
  sampleTemplates, 
  sampleLogEntries, 
  sampleScheduleAssignments,
  getCurrentTemplate,
  getCurrentBlock
} from '../data/sampleData';
import { loadTemplates, saveTemplates } from '../utils/storage/templatesStorage';
import { loadScheduleAssignments, saveScheduleAssignments } from '../utils/storage/scheduleAssignmentsStorage';
import { getOrCreateMeta } from '../utils/storage/metaStorage';
import { applySeedIfNeeded } from '../utils/seeding';

// Local date formatter (YYYY-MM-DD) to avoid UTC shifts
const formatDateLocal = (date: Date): string => {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// 初期状態
const initialState: AppState = {
  templates: [],
  currentTemplate: undefined,
  logEntries: [],
  scheduleAssignments: [],
  isLoading: true,
};

// Reducer関数
const appReducer = (state: AppState, action: AppAction): AppState => {
  switch (action.type) {
    case 'LOAD_DATA':
      return {
        ...state,
        ...action.payload,
        isLoading: false,
      };
    
    case 'ADD_TEMPLATE':
      return {
        ...state,
        templates: [...state.templates, action.payload],
      };
    
    case 'UPDATE_TEMPLATE':
      return {
        ...state,
        templates: state.templates.map(template =>
          template.id === action.payload.id ? action.payload : template
        ),
        currentTemplate: state.currentTemplate?.id === action.payload.id 
          ? action.payload 
          : state.currentTemplate,
      };
    
    case 'DELETE_TEMPLATE':
      return {
        ...state,
        templates: state.templates.filter(template => template.id !== action.payload),
        currentTemplate: state.currentTemplate?.id === action.payload 
          ? undefined 
          : state.currentTemplate,
      };

    case 'MOVE_TEMPLATE': {
      const { fromIndex, toIndex } = action.payload;
      if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= state.templates.length || toIndex >= state.templates.length) {
        return state;
      }
      const next = [...state.templates];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return { ...state, templates: next };
    }
    
    case 'SET_CURRENT_TEMPLATE':
      return {
        ...state,
        currentTemplate: action.payload,
      };
    
    case 'ADD_LOG_ENTRY':
      return {
        ...state,
        logEntries: [...state.logEntries, action.payload],
      };
    
    case 'UPDATE_LOG_ENTRY':
      return {
        ...state,
        logEntries: state.logEntries.map(entry =>
          entry.id === action.payload.id ? action.payload : entry
        ),
      };
    
    case 'ADD_SCHEDULE_ASSIGNMENT':
      return {
        ...state,
        scheduleAssignments: [...state.scheduleAssignments, action.payload],
      };
    case 'UPSERT_SCHEDULE_ASSIGNMENT': {
      const idx = state.scheduleAssignments.findIndex(a => a.date === action.payload.date);
      const next = [...state.scheduleAssignments];
      if (idx >= 0) {
        next[idx] = action.payload;
      } else {
        next.push(action.payload);
      }
      return { ...state, scheduleAssignments: next };
    }
    case 'REMOVE_SCHEDULE_ASSIGNMENT': {
      const next = state.scheduleAssignments.filter(a => a.date !== action.payload.date);
      return { ...state, scheduleAssignments: next };
    }
    
    case 'SET_LOADING':
      return {
        ...state,
        isLoading: action.payload,
      };
    
    default:
      return state;
  }
};

// Context型定義
interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  // ヘルパー関数
  addTemplate: (template: Template) => void;
  updateTemplate: (template: Template) => void;
  deleteTemplate: (templateId: string) => void;
  setCurrentTemplate: (template: Template | undefined) => void;
  getCurrentBlock: () => Block | undefined;
  refreshCurrentTemplate: () => void;
  upsertScheduleAssignment: (date: string, templateId: string) => void;
  removeScheduleAssignment: (date: string) => void;
  moveTemplate: (fromIndex: number, toIndex: number) => void;
  moveTemplateUp: (templateId: string) => void;
  moveTemplateDown: (templateId: string) => void;
}

// Context作成
const AppContext = createContext<AppContextType | undefined>(undefined);

// Provider Props型
interface AppProviderProps {
  children: ReactNode;
}

// Provider コンポーネント
export const AppProvider: React.FC<AppProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const hasLoadedRef = React.useRef(false);

  // 初期データの読み込み（Metaに基づく一度きりのシード + ロード）
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        const savedTemplates = await loadTemplates();
        const savedAssignments = await loadScheduleAssignments();

        // Meta に基づいて必要ならシードを適用
        const meta = await getOrCreateMeta();
        const { templates, assignments } = await applySeedIfNeeded(
          meta,
          Array.isArray(savedTemplates) ? savedTemplates : null,
          Array.isArray(savedAssignments) ? savedAssignments : null,
        );

        // 今日のテンプレートを assignments + templates から計算
        const today = formatDateLocal(new Date());
        const todayAssignment = assignments.find(a => a.date === today);
        const currentTemplate = todayAssignment ? templates.find(t => t.id === todayAssignment.templateId) : undefined;

        dispatch({
          type: 'LOAD_DATA',
          payload: {
            templates,
            currentTemplate,
            logEntries: sampleLogEntries,
            scheduleAssignments: assignments,
            isLoading: false,
          },
        });
        hasLoadedRef.current = true;
      } catch (error) {
        console.error('Failed to load initial data:', error);
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    };

    loadInitialData();
  }, []);

  // テンプレート変更時にストレージへ保存（初期ロード完了後のみ）
  useEffect(() => {
    if (state.isLoading || !hasLoadedRef.current) return;
    // fire-and-forget
    saveTemplates(state.templates).catch((e) => {
      console.warn('Failed to persist templates:', e);
    });
  }, [state.templates, state.isLoading]);

  // スケジュール割当の変更時にストレージへ保存（初期ロード完了後のみ）
  useEffect(() => {
    if (state.isLoading || !hasLoadedRef.current) return;
    saveScheduleAssignments(state.scheduleAssignments).catch((e) => {
      console.warn('Failed to persist schedule assignments:', e);
    });
  }, [state.scheduleAssignments, state.isLoading]);

  // ヘルパー関数
  const addTemplate = (template: Template) => {
    dispatch({ type: 'ADD_TEMPLATE', payload: template });
  };

  const updateTemplate = (template: Template) => {
    dispatch({ type: 'UPDATE_TEMPLATE', payload: template });
  };

  const deleteTemplate = (templateId: string) => {
    dispatch({ type: 'DELETE_TEMPLATE', payload: templateId });
  };

  const setCurrentTemplate = (template: Template | undefined) => {
    dispatch({ type: 'SET_CURRENT_TEMPLATE', payload: template });
  };

  const getCurrentBlockHelper = (): Block | undefined => {
    return getCurrentBlock(state.currentTemplate);
  };

  const refreshCurrentTemplate = () => {
    const today = formatDateLocal(new Date());
    const assignment = state.scheduleAssignments.find(a => a.date === today);
    const tpl = assignment ? state.templates.find(t => t.id === assignment.templateId) : undefined;
    setCurrentTemplate(tpl);
  };

  const upsertScheduleAssignment = (date: string, templateId: string) => {
    const preLen = state.scheduleAssignments.length;
    const existing = state.scheduleAssignments.find(a => a.date === date);
    if (__DEV__) {
      console.debug('[AppContext] upsertScheduleAssignment input:', { date, templateId, preLen, existed: !!existing, prevTemplateId: existing?.templateId });
    }
    const assignment: ScheduleAssignment = {
      id: `assign-${date}-${Date.now()}`,
      templateId,
      date,
      assignedAt: new Date().toISOString(),
    };
    dispatch({ type: 'UPSERT_SCHEDULE_ASSIGNMENT', payload: assignment });

    // if applying for today, update currentTemplate
    const today = formatDateLocal(new Date());
    if (date === today) {
      const tpl = state.templates.find(t => t.id === templateId);
      if (__DEV__) {
        console.debug('[AppContext] upsertScheduleAssignment affects today. setCurrentTemplate ->', tpl ? { id: tpl.id, name: tpl.name } : null);
      }
      if (tpl) setCurrentTemplate(tpl);
    }
  };

  const removeScheduleAssignment = (date: string) => {
    const preLen = state.scheduleAssignments.length;
    const existing = state.scheduleAssignments.find(a => a.date === date);
    if (__DEV__) {
      console.debug('[AppContext] removeScheduleAssignment input:', { date, preLen, existed: !!existing });
    }
    dispatch({ type: 'REMOVE_SCHEDULE_ASSIGNMENT', payload: { date } });
    const today = formatDateLocal(new Date());
    if (date === today) {
      if (__DEV__) {
        console.debug('[AppContext] removeScheduleAssignment affects today. setCurrentTemplate -> undefined');
      }
      setCurrentTemplate(undefined);
    }
  };

  // Template reorder helpers
  const moveTemplate = (fromIndex: number, toIndex: number) => {
    dispatch({ type: 'MOVE_TEMPLATE', payload: { fromIndex, toIndex } });
  };

  const moveTemplateUp = (templateId: string) => {
    const idx = state.templates.findIndex(t => t.id === templateId);
    if (idx > 0) moveTemplate(idx, idx - 1);
  };

  const moveTemplateDown = (templateId: string) => {
    const idx = state.templates.findIndex(t => t.id === templateId);
    if (idx >= 0 && idx < state.templates.length - 1) moveTemplate(idx, idx + 1);
  };

  const contextValue: AppContextType = {
    state,
    dispatch,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    setCurrentTemplate,
    getCurrentBlock: getCurrentBlockHelper,
    refreshCurrentTemplate,
    upsertScheduleAssignment,
    removeScheduleAssignment,
    moveTemplate,
    moveTemplateUp,
    moveTemplateDown,
  };

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

// Custom Hook
export const useApp = (): AppContextType => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

// 個別のカスタムフック
export const useTemplates = () => {
  const { state } = useApp();
  return state.templates;
};

export const useCurrentTemplate = () => {
  const { state } = useApp();
  return state.currentTemplate;
};

export const useCurrentBlock = () => {
  const { getCurrentBlock } = useApp();
  return getCurrentBlock();
};

export const useLogEntries = () => {
  const { state } = useApp();
  return state.logEntries;
};

export const useIsLoading = () => {
  const { state } = useApp();
  return state.isLoading;
};

export const useScheduleAssignments = () => {
  const { state } = useApp();
  return state.scheduleAssignments;
};