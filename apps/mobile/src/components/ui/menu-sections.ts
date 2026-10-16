import type { MenuAction } from './native-menu.types';

/** Preserve inline groups and keep destructive actions in their own section. */
export function menuSections(actions: MenuAction[]): MenuAction[][] {
  const sections: MenuAction[][] = [];
  let rows: MenuAction[] = [];
  const flush = () => {
    if (rows.length) sections.push(rows);
    rows = [];
  };
  for (const action of actions) {
    if (action.attributes?.hidden) continue;
    if (action.subactions) {
      flush();
      sections.push(...menuSections(action.subactions));
    } else if (action.attributes?.destructive) {
      flush();
      sections.push([action]);
    } else rows.push(action);
  }
  flush();
  return sections;
}
