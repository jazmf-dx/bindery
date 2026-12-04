/**
 * 一覧の下のステータスバー（renamer・disk-analyzer の StatusBar.tsx と同じ 1 行）。
 * 左：いまの場所の物理的なパス（登録フォルダ・中のフォルダ）。ファイルを 1 つ選んでいれば、そのファイルのパス。
 *     タグ・仮想フォルダ・すべてなど、物理的な場所が決まらない所では空。パスは選んで写せる（`select-text`）。
 * 右（左から）：選んでいるファイルの要点（1 つなら 種類・大きさ・更新日、複数なら 合計の大きさ）／
 *     行方不明の件数（押すと「行方不明」へ）／読み込み状態（読み込み中…・最終確認の時刻）／件数。
 * 元のファイルには触らない。
 */
import { AlertTriangle } from "lucide-react";
import { formatDate, formatSize, kindLabel } from "../lib/kinds";
import { useStore } from "../store";

const TIME = new Intl.DateTimeFormat("ja-JP", { hour: "2-digit", minute: "2-digit" });

/** 登録フォルダのパスと中のフォルダ（`/` 区切りの相対）をつなぐ。区切りは登録フォルダのパスに合わせる（Windows は `\`）。 */
export function joinPath(root: string, dir: string): string {
  if (!dir) return root;
  const sep = root.includes("\\") && !root.includes("/") ? "\\" : "/";
  return `${root.replace(/[\\/]+$/, "")}${sep}${dir.split("/").join(sep)}`;
}

function usePathShown(): string {
  const place = useStore((s) => s.place);
  const roots = useStore((s) => s.roots);
  const files = useStore((s) => s.files);
  const selected = useStore((s) => s.selected);
  const dirFocus = useStore((s) => s.dirFocus);
  const root = place.kind === "root" ? roots.find((r) => r.id === place.id) : undefined;
  if (selected.length === 1) {
    const f = files.find((x) => x.id === selected[0]);
    if (f) return f.path;
  }
  if (!root || place.kind !== "root") return "";
  // 一覧のフォルダの行を選んでいるときは、そのフォルダ
  return joinPath(root.path, dirFocus ?? place.dir);
}

/** 選んでいるファイルの要点。1 つなら 種類・大きさ・更新日、複数なら 合計の大きさ（行方不明は大きさが分からないので数えない）。 */
function useSelectionSummary(): string {
  const files = useStore((s) => s.files);
  const selected = useStore((s) => s.selected);
  if (selected.length === 0) return "";
  const chosen = files.filter((f) => selected.includes(f.id));
  if (chosen.length === 1) {
    const f = chosen[0];
    return f.missing ? `${kindLabel(f.ext)} · 行方不明` : `${kindLabel(f.ext)} · ${formatSize(f.size)} · ${formatDate(f.mtime)}`;
  }
  const lost = chosen.filter((f) => f.missing).length;
  const total = chosen.reduce((sum, f) => (f.missing ? sum : sum + f.size), 0);
  return `${chosen.length} 件を選択 · 計 ${formatSize(total)}${lost > 0 ? `（行方不明 ${lost} 件を除く）` : ""}`;
}

export function StatusBar() {
  const path = usePathShown();
  const summary = useSelectionSummary();
  const count = useStore((s) => s.files.length);
  const total = useStore((s) => s.allFiles.length);
  const missing = useStore((s) => s.missingCount);
  const scanning = useStore((s) => s.scanning);
  const scannedAt = useStore((s) => s.scannedAt);
  const go = useStore((s) => s.go);
  const narrowed = count !== total;
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t border-line bg-panel px-3 text-xs text-dim">
      <span className="min-w-0 flex-1 truncate select-text" title={path || undefined}>
        {path}
      </span>
      {summary && <span className="shrink-0 tabular-nums">{summary}</span>}
      {missing > 0 && (
        <button
          className="ghost flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-danger"
          title="行方不明のファイルを見る"
          onClick={() => go({ kind: "missing" })}
        >
          <AlertTriangle size={12} />
          行方不明 {missing} 件
        </button>
      )}
      {(scanning || scannedAt !== null) && (
        <span className="shrink-0 tabular-nums" title={scanning ? undefined : "登録フォルダを最後に読み直した時刻"}>
          {scanning ? "読み込み中…" : `最終確認 ${TIME.format(new Date(scannedAt!))}`}
        </span>
      )}
      <span className="shrink-0 tabular-nums">{narrowed ? `${count} / ${total} 件` : `${count} 件`}</span>
    </footer>
  );
}
