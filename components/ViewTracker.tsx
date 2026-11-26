'use client';
import { useEffect } from 'react';
import { track } from '@/lib/analytics';

/** Dispara view_item uma vez por página de título (sem dados pessoais). */
export function ViewTracker({ itemId, type, name }: { itemId: number; type: string; name: string }) {
  useEffect(() => {
    track('view_item', { item_id: `${type}:${itemId}`, item_name: name, content_type: type });
  }, [itemId, type, name]);
  return null;
}
