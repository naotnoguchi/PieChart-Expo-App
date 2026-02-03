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

  // 初期データの読み込み
  useEffect(() => {
    const loadInitialData = async () => {
      try {
        // ストレージからテンプレートとスケジュール割当を読み込み（なければサンプルを初期値として使用）
        const savedTemplates = await loadTemplates();
        const templates = savedTemplates && Array.isArray(savedTemplates) ? savedTemplates : sampleTemplates;

        const savedAssignments = await loadScheduleAssignments();
        const scheduleAssignments = savedAssignments && Array.isArray(savedAssignments) ? savedAssignments : sampleScheduleAssignments;

        // 今日のテンプレートを assignments + templates から計算
        const today = new Date().toISOString().split('T')[0];
        const todayAssignment = scheduleAssignments.find(a => a.date === today);
        const currentTemplate = todayAssignment ? templates.find(t => t.id === todayAssignment.templateId) : undefined;

        dispatch({
          type: 'LOAD_DATA',
          payload: {
            templates,
            currentTemplate,
            logEntries: sampleLogEntries,
            scheduleAssignments,
            isLoading: false,
          },
        });

        // 初回起動時にサンプルを保存して以後はストレージから読み込めるようにする
        if (!savedTemplates) {
          await saveTemplates(templates);
        }
        if (!savedAssignments) {
          await saveScheduleAssignments(scheduleAssignments);
        }
      } catch (error) {
        console.error('Failed to load initial data:', error);
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    };

    loadInitialData();
  }, []);

  // テンプレート変更時にストレージへ保存
  useEffect(() => {
    // fire-and-forget
    saveTemplates(state.templates).catch((e) => {
      console.warn('Failed to persist templates:', e);
    });
  }, [state.templates]);

  // スケジュール割当の変更時にストレージへ保存
  useEffect(() => {
    saveScheduleAssignments(state.scheduleAssignments).catch((e) => {
      console.warn('Failed to persist schedule assignments:', e);
    });
  }, [state.scheduleAssignments]);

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
    const today = new Date().toISOString().split('T')[0];
    const assignment = state.scheduleAssignments.find(a => a.date === today);
    const tpl = assignment ? state.templates.find(t => t.id === assignment.templateId) : undefined;
    setCurrentTemplate(tpl);
  };

  const upsertScheduleAssignment = (date: string, templateId: string) => {
    const assignment: ScheduleAssignment = {
      id: `assign-${date}-${Date.now()}`,
      templateId,
      date,
      assignedAt: new Date().toISOString(),
    };
    dispatch({ type: 'UPSERT_SCHEDULE_ASSIGNMENT', payload: assignment });

    // if applying for today, update currentTemplate
    const today = new Date().toISOString().split('T')[0];
    if (date === today) {
      const tpl = state.templates.find(t => t.id === templateId);
      if (tpl) setCurrentTemplate(tpl);
    }
  };

  const removeScheduleAssignment = (date: string) => {
    dispatch({ type: 'REMOVE_SCHEDULE_ASSIGNMENT', payload: { date } });
    const today = new Date().toISOString().split('T')[0];
    if (date === today) {
      setCurrentTemplate(undefined);
    }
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