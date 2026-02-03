import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { BlockType } from '../types';
import { ensureSeeded, loadBlockTypes, saveBlockTypes } from '../utils/storage/blockTypesStorage';

interface BlockTypesContextValue {
  blockTypes: BlockType[];
  refresh: () => Promise<void>;
  addType: (type: Omit<BlockType, 'id' | 'isDefault'> & { id?: string; isDefault?: boolean }) => Promise<void>;
  updateType: (id: string, patch: Partial<Omit<BlockType, 'id'>>) => Promise<void>;
  deleteType: (id: string) => Promise<BlockType | null>;
}

const BlockTypesContext = createContext<BlockTypesContextValue | undefined>(undefined);

export const BlockTypesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [blockTypes, setBlockTypes] = useState<BlockType[]>([]);

  useEffect(() => {
    (async () => {
      const seeded = await ensureSeeded();
      setBlockTypes(seeded);
    })();
  }, []);

  const refresh = async () => {
    const list = await loadBlockTypes();
    if (list) setBlockTypes(list);
  };

  const ensureUniqueColor = (color: string, excludeId?: string) => {
    const exists = blockTypes.some(t => t.color.toLowerCase() === color.toLowerCase() && t.id !== excludeId);
    if (exists) throw new Error('Color must be unique');
  };

  const addType: BlockTypesContextValue['addType'] = async (type) => {
    const id = type.id ?? `custom-${Date.now()}`;
    const newType: BlockType = {
      id,
      name: type.name,
      color: type.color,
      icon: type.icon ?? 'pricetag-outline',
      isDefault: !!type.isDefault,
    };
    ensureUniqueColor(newType.color);
    const next = [...blockTypes, newType];
    setBlockTypes(next);
    await saveBlockTypes(next);
  };

  const updateType: BlockTypesContextValue['updateType'] = async (id, patch) => {
    const current = blockTypes.find(t => t.id === id);
    if (!current) return;
    const nextColor = patch.color ?? current.color;
    ensureUniqueColor(nextColor, id);
    const updated = { ...current, ...patch } as BlockType;
    const next = blockTypes.map(t => (t.id === id ? updated : t));
    setBlockTypes(next);
    await saveBlockTypes(next);
  };

  const deleteType: BlockTypesContextValue['deleteType'] = async (id) => {
    const target = blockTypes.find(t => t.id === id) ?? null;
    if (!target) return null;
    const next = blockTypes.filter(t => t.id !== id);
    setBlockTypes(next);
    await saveBlockTypes(next);
    return target;
  };

  const value = useMemo(() => ({ blockTypes, refresh, addType, updateType, deleteType }), [blockTypes]);

  return (
    <BlockTypesContext.Provider value={value}>
      {children}
    </BlockTypesContext.Provider>
  );
};

export const useBlockTypes = (): BlockTypesContextValue => {
  const ctx = useContext(BlockTypesContext);
  if (!ctx) throw new Error('useBlockTypes must be used within BlockTypesProvider');
  return ctx;
};
