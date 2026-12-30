const PATHS = {
  down: "M10 3v13m-5.5-5.5L10 16l5.5-5.5",
  out: "M5.5 14.5l9-9m-7.5 0h7.5V13",
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg viewBox="0 0 20 20" className="icon" aria-hidden focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}
