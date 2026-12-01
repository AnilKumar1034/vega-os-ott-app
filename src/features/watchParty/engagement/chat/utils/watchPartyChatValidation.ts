export const normalizeChatText = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  const hasUnsupportedControl = Array.from(normalized).some(character => { const code = character.charCodeAt(0); return code < 32 && code !== 9 && code !== 10 && code !== 13; });
  if (!normalized || hasUnsupportedControl) return null;
  return normalized;
};
export const validateChatText = (value: unknown, maxLength: number): string | null => {
  const text = normalizeChatText(value);
  if (!text) return 'Enter a message.';
  if (text.length > maxLength) return `Messages can contain up to ${maxLength} characters.`;
  return null;
};
