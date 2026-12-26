import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Subscribes to Supabase Realtime postgres_changes for the given public tables
 * and invokes `onChange` (debounced) whenever an insert, update, or delete occurs.
 */
export function useRealtimeRefresh(
  channelName: string,
  tables: string[],
  onChange: () => void,
  debounceMs = 500
) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const tablesKey = tables.join(',');

  useEffect(() => {
    let timer: number | undefined;

    const triggerRefresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        onChangeRef.current();
      }, debounceMs);
    };

    let channel = supabase.channel(channelName);
    for (const table of tablesKey.split(',').filter(Boolean)) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        triggerRefresh
      );
    }

    channel.subscribe();

    return () => {
      window.clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [channelName, tablesKey, debounceMs]);
}
