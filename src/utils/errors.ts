/** Сообщение из unknown (catch), в т.ч. axios-подобный { response: { data: { message } } } */
export function getErrorMessage(error: unknown, fallback = 'Unknown error'): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && error !== null) {
    const o = error as Record<string, unknown>;
    if (typeof o.message === 'string') return o.message;
    const resp = o.response;
    if (typeof resp === 'object' && resp !== null) {
      const data = (resp as Record<string, unknown>).data;
      if (typeof data === 'object' && data !== null) {
        const msg = (data as Record<string, unknown>).message;
        if (typeof msg === 'string') return msg;
      }
    }
  }
  return fallback;
}
