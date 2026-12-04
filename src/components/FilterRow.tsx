/**
 * 条件の行（docs/CONCEPT.md「条件の組み合わせ」「ツールバーと表示の切り替え」）。今の場所の中を絞る。
 * 条件ごとの丸いボタンを押すと、値と件数（ほかの条件と絞り込みの文字をかけた数）のメニューが開く。
 * 使っている条件は色が付き、値を出し、▾ の代わりに ✕ で外せる（stockroom の FilterRow.tsx と同じ形）。
 * 条件が無いときも同じ高さで出す（一覧の位置を変えない）。
 */
import { useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, FolderTree, ListFilter, Tag as TagIcon, X } from "lucide-react";
import type { FileRow } from "../lib/api";
import { iconKindName, iconKindOf, ICON_KINDS } from "../lib/kinds";
import { facetCounts, hasFilters, NO_FILTERS, withinSince, type FilterKey, type Within } from "../lib/view";
import { useStore } from "../store";
import { KindIcon } from "./KindIcon";
import { MenuHeading, MenuOption, Popover } from "./ui";

const WITHIN: { value: Within; label: string }[] = [
  { value: "today", label: "今日" },
  { value: 7, label: "7 日以内" },
  { value: 30, label: "30 日以内" },
  { value: 365, label: "1 年以内" },
];

/** 条件の丸いボタンとメニュー。`value` は選んでいる値の文（空なら使っていない）。 */
function Pill({
  label,
  value,
  disabled,
  title,
  onClear,
  width,
  children,
}: {
  label: string;
  value: string;
  disabled?: boolean;
  title?: string;
  onClear: () => void;
  width?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const on = value !== "";
  return (
    <>
      <button
        ref={ref}
        disabled={disabled}
        title={title ?? (on ? `${label}：${value}` : label)}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-7 shrink-0 items-center gap-1 rounded-md border border-transparent pr-1.5 pl-2.5 whitespace-nowrap disabled:off disabled:bg-transparent ${
          on ? "bg-tonal text-on-tonal enabled:hover:brightness-110" : open ? "bg-press" : "bg-ink/8 enabled:hover:bg-ink/12"
        }`}
      >
        <span>{label}</span>
        {/* 長い値は切る（右のボタンを動かさない） */}
        {on && <span className="max-w-40 truncate font-medium">{value}</span>}
        {on ? (
          <span
            role="button"
            aria-label={`${label}の条件を外す`}
            title={`${label}の条件を外す`}
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
              onClear();
            }}
            className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-ink/20"
          >
            <X size={12} />
          </span>
        ) : (
          <span className="flex h-5 w-5 items-center justify-center">
            <ChevronDown size={12} className="text-dim" />
          </span>
        )}
      </button>
      {open && (
        <Popover anchor={ref.current} onClose={() => setOpen(false)} width={width}>
          {children}
        </Popover>
      )}
    </>
  );
}

/** 条件のメニューの件数（`key` の条件だけを外して数える）。メニューを開いているときだけ数える。 */
function useCounts<V>(key: FilterKey, valuesOf: (f: FileRow) => V[]): Map<V, number> {
  const allFiles = useStore((s) => s.allFiles);
  const query = useStore((s) => s.query);
  const filters = useStore((s) => s.filters);
  const tags = useStore((s) => s.tags);
  // valuesOf は呼ぶたびに作られるので、依存に入れない（中身は key で決まる）
  return useMemo(() => facetCounts(allFiles, query, filters, tags, key, valuesOf), [allFiles, query, filters, tags, key]);
}

/** `display`：帯の右端に置く、一覧の見せ方の操作（Toolbar.tsx）。 */
export function FilterRow({ display }: { display?: ReactNode }) {
  const filters = useStore((s) => s.filters);
  const tags = useStore((s) => s.tags);
  const setFilters = useStore((s) => s.setFilters);
  const chosenTags = tags.filter((t) => filters.tags.includes(t.id));
  return (
    // ツールバーの中で 1 段沈めた帯（stockroom と同じ）。条件と、右端に一覧の見せ方
    <div className="-mx-4 flex min-h-10 items-center gap-x-3 bg-band px-4 py-1.5 text-[12px]">
      <span className="flex shrink-0 items-center gap-1.5 text-dim @max-4xl:hidden">
        <ListFilter size={13} /> 絞り込み
      </span>
      {/* 条件がいくつか入る幅は、いつも取っておく */}
      <div className="flex min-w-[8rem] flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Pill label="種類" value={filters.kinds.map(iconKindName).join("、")} onClear={() => setFilters({ ...filters, kinds: [] })} width="w-60">
          <KindMenu />
        </Pill>
        <Pill
          label="タグ"
          value={chosenTags.map((t) => t.name).join(filters.tagMode === "all" ? " かつ " : " または ")}
          disabled={tags.length === 0}
          title={tags.length === 0 ? "タグがありません（詳細パネルやサイドバーで作れます）" : undefined}
          onClear={() => setFilters({ ...filters, tags: [] })}
          width="w-64"
        >
          <TagMenu />
        </Pill>
        <Pill label="更新日" value={WITHIN.find((w) => w.value === filters.within)?.label ?? ""} onClear={() => setFilters({ ...filters, within: null })}>
          <WithinMenu />
        </Pill>
        <Pill label="メモ" value={filters.note === null ? "" : filters.note ? "あり" : "なし"} onClear={() => setFilters({ ...filters, note: null })} width="w-44">
          <NoteMenu />
        </Pill>
      </div>
      <SubfolderToggle />
      {/* 外すものが無くても場所は取っておく（押せないだけ。右のものを動かさない） */}
      <button
        className="ghost h-7 shrink-0 rounded-md px-2 text-dim disabled:off"
        disabled={!hasFilters(filters)}
        title="条件をすべて外す"
        onClick={() => setFilters(NO_FILTERS)}
      >
        <span className="@max-3xl:hidden">条件を外す</span>
        <X size={13} className="hidden @max-3xl:block" />
      </button>
      {display && <div className="flex shrink-0 items-center gap-2">{display}</div>}
    </div>
  );
}

/**
 * 「サブフォルダの内容も表示」（登録フォルダ・中のフォルダを開いているときだけ。stockroom の同名の操作と同じ位置）。
 * 入れると、下のフォルダのファイルも一覧に並べる（フォルダの行は出さない）。「このフォルダだけ」で登録したフォルダは、
 * 下を読んでいないので押せない。選んだ状態は端末に覚える。
 */
function SubfolderToggle() {
  const place = useStore((s) => s.place);
  const roots = useStore((s) => s.roots);
  const on = useStore((s) => s.prefs.subfolders);
  const toggle = useStore((s) => s.toggleSubfolders);
  if (place.kind !== "root") return null;
  const root = roots.find((r) => r.id === place.id);
  const off = !root?.recursive;
  return (
    <button
      aria-pressed={on && !off}
      disabled={off}
      title={off ? "このフォルダはサブフォルダを読まずに登録しているので、下のファイルはありません（登録し直すと読み込みます）" : "下のフォルダのファイルも、一覧に並べます"}
      onClick={toggle}
      className={`flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2 whitespace-nowrap disabled:off ${
        on && !off ? "border-tonal-edge bg-tonal text-on-tonal" : "ghost text-fg/85"
      }`}
    >
      <FolderTree size={13} />
      <span className="@max-5xl:hidden">サブフォルダの内容も表示</span>
    </button>
  );
}

/** 選んだ値に足す・外す。 */
const toggled = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function KindMenu() {
  const filters = useStore((s) => s.filters);
  const setFilters = useStore((s) => s.setFilters);
  const counts = useCounts("kinds", (f) => [iconKindOf(f.ext)]);
  return (
    <>
      <MenuHeading>どれかの種類</MenuHeading>
      {ICON_KINDS.map((k) => (
        <MenuOption key={k} on={filters.kinds.includes(k)} count={counts.get(k) ?? 0} onClick={() => setFilters({ ...filters, kinds: toggled(filters.kinds, k) })}>
          <KindIcon kind={k} />
          {iconKindName(k)}
        </MenuOption>
      ))}
    </>
  );
}

function TagMenu() {
  const filters = useStore((s) => s.filters);
  const tags = useStore((s) => s.tags);
  const setFilters = useStore((s) => s.setFilters);
  const counts = useCounts("tags", (f) => f.tags);
  return (
    <>
      {/* 複数選んだときの組み合わせ方 */}
      <div role="group" aria-label="タグの組み合わせ方" className="mx-1 mt-1 mb-1.5 flex gap-0.5 rounded-md track">
        {(["all", "any"] as const).map((mode) => (
          <button
            key={mode}
            aria-pressed={filters.tagMode === mode}
            onClick={() => setFilters({ ...filters, tagMode: mode })}
            className={`flex-1 rounded py-0.5 ${filters.tagMode === mode ? "thumb" : "text-fg/85 hover:bg-hover"}`}
          >
            {mode === "all" ? "すべて付いている" : "どれかが付いている"}
          </button>
        ))}
      </div>
      {tags.map((t) => (
        <MenuOption key={t.id} on={filters.tags.includes(t.id)} count={counts.get(t.id) ?? 0} onClick={() => setFilters({ ...filters, tags: toggled(filters.tags, t.id) })}>
          <TagIcon size={12} className="shrink-0 text-dim" />
          <span className="truncate">{t.name}</span>
        </MenuOption>
      ))}
    </>
  );
}

function WithinMenu() {
  const filters = useStore((s) => s.filters);
  const setFilters = useStore((s) => s.setFilters);
  const since = WITHIN.map((w) => [w.value, withinSince(w.value)] as const);
  const counts = useCounts("within", (f) => since.filter(([, t]) => f.mtime >= t).map(([w]) => w));
  return (
    <>
      <MenuHeading>ファイルの更新日</MenuHeading>
      {WITHIN.map((w) => (
        <MenuOption
          key={w.value}
          single
          on={filters.within === w.value}
          count={counts.get(w.value) ?? 0}
          onClick={() => setFilters({ ...filters, within: filters.within === w.value ? null : w.value })}
        >
          {w.label}
        </MenuOption>
      ))}
    </>
  );
}

function NoteMenu() {
  const filters = useStore((s) => s.filters);
  const setFilters = useStore((s) => s.setFilters);
  const counts = useCounts("note", (f) => [f.note !== ""]);
  return (
    <>
      {[true, false].map((v) => (
        <MenuOption key={String(v)} single on={filters.note === v} count={counts.get(v) ?? 0} onClick={() => setFilters({ ...filters, note: filters.note === v ? null : v })}>
          {v ? "メモあり" : "メモなし"}
        </MenuOption>
      ))}
    </>
  );
}
