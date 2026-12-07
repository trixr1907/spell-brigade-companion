// Fixtures werden von esbuild mit --loader:.log=text als Text eingebunden.
declare module '*.log' {
  const text: string;
  export default text;
}