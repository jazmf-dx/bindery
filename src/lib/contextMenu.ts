/**
 * 右クリックのメニュー（stockroom の ContextMenu.tsx と同じ、ページに描くメニュー。ライト・ダークに従い、ブラウザのモックでも出る）。
 * 中身は呼ぶ側が操作の表（commands.ts）や store の操作から組み立てる。
 */
import { type MenuItem, useMenu } from "../components/ContextMenu";
import { command, runCommand } from "./commands";

export type Entry =
  | { label: string; run: () => void; enabled?: boolean }
  | { label: string; items: Entry[]; enabled?: boolean }
  | "-";

/** 操作の表の項目（名前は表のもの）。 */
export const cmd = (id: string, enabled = true): Entry => ({ label: command(id).label, run: () => runCommand(id), enabled });

function build(entries: Entry[]): MenuItem[] {
  // 区切りが続く・端にあるものは落とす（条件で項目が消えたとき）
  const tidy = entries.filter((e, i, a) => e !== "-" || (i > 0 && i < a.length - 1 && a[i - 1] !== "-"));
  return tidy.map((e): MenuItem => {
    if (e === "-") return { separator: true };
    if ("items" in e) {
      const submenu = build(e.items);
      return { label: e.label, submenu, disabled: !(e.enabled ?? true) || submenu.length === 0 };
    }
    return { label: e.label, onClick: e.run, disabled: !(e.enabled ?? true) };
  });
}

/** `contextmenu` の受け手。 */
export function openMenu(e: React.MouseEvent, entries: () => Entry[]) {
  useMenu.getState().show(e, build(entries()));
}
