export function PublicGiveawayBackground() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="pubg-aurora absolute -inset-[25%] opacity-70"
        style={{
          background:
            'radial-gradient(38% 38% at 22% 18%, rgba(124,58,237,0.22), transparent 60%), radial-gradient(34% 44% at 82% 28%, rgba(217,38,255,0.14), transparent 60%), radial-gradient(46% 40% at 60% 92%, rgba(45,212,191,0.07), transparent 60%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
          backgroundSize: '46px 46px',
        }}
      />
    </div>
  );
}
