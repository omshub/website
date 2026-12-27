export function isPlannerPath(path: string) {
  return /^\/planner(?:[/?#]|$)/.test(path);
}
