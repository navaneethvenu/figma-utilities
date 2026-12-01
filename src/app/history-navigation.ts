export interface HistoryNavigationState {
  index: number | null;
  draft: string;
}

export function moveHistory(
  state: HistoryNavigationState,
  history: readonly string[],
  direction: 'up' | 'down',
  query: string
): { state: HistoryNavigationState; query: string } {
  if (history.length === 0) return { state, query };

  if (direction === 'up') {
    const nextIndex = state.index === null ? 0 : Math.min(state.index + 1, history.length - 1);
    return {
      state: { index: nextIndex, draft: state.index === null ? query : state.draft },
      query: history[nextIndex],
    };
  }

  if (state.index === null) return { state, query };
  if (state.index === 0) {
    const draft = query === history[0] ? state.draft : query;
    return { state: { index: null, draft }, query: draft };
  }

  const nextIndex = state.index - 1;
  return { state: { index: nextIndex, draft: state.draft }, query: history[nextIndex] };
}
