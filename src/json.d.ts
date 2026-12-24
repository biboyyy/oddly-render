// Episode JSON (70 MB+) is typed at the use site (EpisodeData); parsing it in tsc took ~100 s per check.
// resolveJsonModule is off in tsconfig.json, webpack still bundles the real files.
declare module '*.json' {
  const value: any;
  export default value;
}
declare module '*/layout.json' {
  type Box = { x: number; y: number; w: number; h: number };
  const layout: { header: Box; narrator: Box; subtitle: Box & { centerX: number }; overlayTitle: { y: number } };
  export default layout;
}
