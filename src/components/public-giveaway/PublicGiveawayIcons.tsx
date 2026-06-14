/* Иконки — inline SVG в стиле остального фронтенда (отдельной icon-библиотеки в проекте нет). */

export function BoltIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M13.5 2 4 13.2a.7.7 0 0 0 .54 1.15H10l-1.4 7.2a.55.55 0 0 0 .97.45L20 10.8a.7.7 0 0 0-.54-1.15H14l1.46-7.2a.55.55 0 0 0-.96-.45Z" />
    </svg>
  );
}

export function SparkIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2.5l1.9 5.2a3 3 0 0 0 1.8 1.8L21 11.4l-5.3 1.9a3 3 0 0 0-1.8 1.8L12 20.4l-1.9-5.3a3 3 0 0 0-1.8-1.8L3 11.4l5.3-1.9a3 3 0 0 0 1.8-1.8L12 2.5Z" />
      <path d="M19 3l.7 1.9L21.6 6l-1.9.7L19 8.6l-.7-1.9L16.4 6l1.9-.7L19 3Z" opacity=".7" />
    </svg>
  );
}

export function TrophyIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6 4h12v2h3v2a4 4 0 0 1-4 4h-.3A6 6 0 0 1 13 15.9V18h3v2H8v-2h3v-2.1A6 6 0 0 1 7.3 12H7a4 4 0 0 1-4-4V6h3V4Zm12 4V6h-1v4a2 2 0 0 0 1-2Zm-13 0a2 2 0 0 0 1 2V6H5v2Z" />
    </svg>
  );
}

export function ParticipantsIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

export function UsersEmptyIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path d="M15 14c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4zm-9-2V9h3V7H6V4H4v3H1v2h3v3h2zm9 0a4 4 0 100-8 4 4 0 000 8z" />
    </svg>
  );
}
