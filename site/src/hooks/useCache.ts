import { useCallback } from 'react';
import { storageManager } from '@utils/storageManager';
import type { ParsedExcelData } from '@utils/excel/types';

/** Save and clear the parsed data in localStorage. */
export function useCache() {
  const save = useCallback((data: ParsedExcelData) => storageManager.save(data), []);
  const clear = useCallback(() => storageManager.clear(), []);

  return { save, clear };
}
