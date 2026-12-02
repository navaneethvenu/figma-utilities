import setProperties from './set-properties/set-properties';
import getSuggestions, { getDefaultSuggestions } from './set-properties/suggestions';
import { handleInvertImageResponse } from './set-properties/utils/color/invert-image-fills';
import { getHistory, historyEntryToCommand } from './set-properties/history';

figma.ui.onmessage = async (message) => {
  if (!message || typeof message !== 'object') return;
  if (message.type === 'hotkey-invert-image-result') {
    handleInvertImageResponse(message);
    return;
  }
  if (message.type === 'hotkey-query') {
    const query = String(message.query ?? '');
    const items = query.trim()
      ? getSuggestions({ query }) ?? []
      : await getDefaultSuggestions();
    figma.ui.postMessage({ type: 'hotkey-suggestions', req: message.req ?? 0, items });
    return;
  }
  if (message.type === 'hotkey-cursor-description') {
    const query = String(message.query ?? '').trim();
    const suggestions = query ? getSuggestions({ query }) ?? [] : [];
    const exact = suggestions.find((item) => item.data === query) ?? suggestions[0];
    const separator = exact?.name.indexOf(' - ') ?? -1;
    figma.ui.postMessage({
      type: 'hotkey-cursor-description',
      key: String(message.key ?? ''),
      description: exact && separator >= 0 ? exact.name.slice(separator + 3) : '',
    });
    return;
  }
  if (message.type === 'hotkey-history') {
    const history = await getHistory();
    figma.ui.postMessage({ type: 'hotkey-history', history: history.map(historyEntryToCommand) });
    return;
  }
  if (message.type === 'hotkey-execute') {
    const command = String(message.command ?? '').trim();
    if (!command) return;
    try {
      await setProperties({ property: command } as Parameters<typeof setProperties>[0]);
      figma.ui.postMessage({ type: 'hotkey-executed', ok: true, command });
    } catch (error) {
      figma.ui.postMessage({
        type: 'hotkey-executed',
        ok: false,
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }
  if (message.type === 'hotkey-close') {
    figma.closePlugin();
  }
};

/*
 * DORMANT: preserve this headless quick-actions path. It must never be removed.
 * The owner decision keeps it dormant by manifest; re-enable it only by restoring
 * the Set Property parameterOnly manifest entry.
 */
figma.parameters.on('input', async ({ key, query, result }) => {
  let suggestions: { name: string; data: any }[] = [];

  switch (key) {
    case 'property':
      suggestions = [];

      if (query !== '' && query !== undefined) {
        const querySuggestions = getSuggestions({ query }) ?? [];
        suggestions.unshift(...querySuggestions);
      } else {
        suggestions.push(...(await getDefaultSuggestions()));
      }

      suggestions = suggestions.filter(
        (item1, index, array) => array.findIndex((item2) => item1.data === item2.data) === index
      );

      if (suggestions === null || suggestions === undefined) suggestions = [];
      result.setSuggestions(suggestions);
      break;
    default:
      return;
  }
});

/* DORMANT: preserve the typed quick-actions branch below. It is dormant by
 * manifest and must never be removed. Re-enable only with the owner-approved
 * Set Property parameterOnly manifest entry. */
figma.on('run', async ({ parameters }: RunEvent) => {
  const typed = typeof parameters?.property === 'string' ? parameters.property.trim() : '';
  if (typed) {
    await setProperties(parameters);
    figma.closePlugin();
    return;
  }
  figma.showUI(__html__, { width: 600, height: 360, themeColors: true });
  // Pre-paint the list before the first keystroke.
  const defaults = await getDefaultSuggestions();
  figma.ui.postMessage({ type: 'hotkey-suggestions', req: 0, items: defaults });
  const history = await getHistory();
  figma.ui.postMessage({ type: 'hotkey-history', history: history.map(historyEntryToCommand) });
});
