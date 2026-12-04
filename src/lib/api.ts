/**
 * Rust のコマンド（src-tauri/src/commands.rs）を呼ぶラッパ。画面からは必ずここを通す。
 * コマンドを足したら、ブラウザ用のモック（src/dev/mockBackend.ts）も同じ PR で直す。
 */
import { invoke } from "@tauri-apps/api/core";

/** 登録フォルダ（src-tauri/src/db.rs `Root`）。 */
export type Root = {
  id: number;
  path: string;
  /** 表示用の名前（パスの最後）。 */
  name: string;
  /** 中のファイルの数（行方不明を含まない）。 */
  count: number;
  missing: number;
  /** 「最近の変更」に出るファイルの数。 */
  recent: number;
  /** サブフォルダの中まで読むか（登録するときに選ぶ）。 */
  recursive: boolean;
  /** 中のフォルダ（サイドバーの木）。親が子より先、名前の順。 */
  dirs: Dir[];
};

/** 登録フォルダの中のフォルダ。`path` は登録フォルダからの相対（区切りは `/`）。`count` は直下のファイルの数。 */
export type Dir = { path: string; count: number };

/** 落とされた・選ばれたパスの種類（src-tauri/src/commands.rs `PathInfo`）。 */
export type PathInfo = { path: string; isDir: boolean; hasSubdirs: boolean };

/** ファイルの記録（src-tauri/src/db.rs `FileRow`）。 */
export type FileRow = {
  id: number;
  rootId: number;
  path: string;
  name: string;
  /** 小文字の拡張子。 */
  ext: string;
  size: number;
  /** 更新日時（ミリ秒）。 */
  mtime: number;
  missing: boolean;
  /** 付いているタグの id。 */
  tags: number[];
  /** 入っている仮想フォルダの id。 */
  folders: number[];
  /** メモ（無ければ空）。 */
  note: string;
  /** アプリが変化に気付いた日時（ミリ秒）。気付いたことが無ければ null。 */
  changedAt: number | null;
  /** 気付いた変化：新しく増えた（new）／中身が変わった（updated）。 */
  change: "new" | "updated" | null;
};

/** プレビューの中身（src-tauri/src/preview.rs `Preview`）。 */
export type FilePreview =
  | { kind: "pdf"; path: string }
  | { kind: "html"; dir: string; file: string }
  /** Quick Look がプレビューを作れなかった文書の、1 ページ目の画像（`data:` の URL）。 */
  | { kind: "image"; src: string }
  | { kind: "text"; text: string; truncated: boolean; format: "plain" | "markdown" | "csv" | "tsv" };

/** 一覧に出すもの。サイドバーの項目（src-tauri/src/db.rs `Place`）。 */
export type Place =
  | { kind: "all" }
  | { kind: "unsorted" }
  | { kind: "missing" }
  /** 最近、中身が変わったものと新しく増えたもの（src-tauri/src/db.rs `RECENT_DAYS` 日のうちに気付いたもの）。 */
  | { kind: "recent" }
  /** 登録フォルダ（`dir` が空）か、その中のフォルダ。直接入っているものだけ。 */
  | { kind: "root"; id: number; dir: string; /** 下のフォルダの中身も含める（「サブフォルダの内容も表示」）。 */ deep?: boolean }
  | { kind: "tag"; id: number }
  | { kind: "folder"; id: number };

export type Tag = { id: number; name: string; count: number };

/** 仮想フォルダ。`count` は直接入っているファイルの数。 */
export type VFolder = { id: number; name: string; parentId: number | null; count: number };

/** アプリの設定（src-tauri/src/settings.rs。settings.json）。 */
export type AppSettings = { autoUpdate: boolean };

/** Rust から届く知らせ（src-tauri/src/library.rs）。 */
export const FILES_CHANGED = "files-changed";
export const SCAN_STATE = "scan-state";

export const api = {
  listRoots: () => invoke<Root[]>("list_roots"),
  /** フォルダを登録して、裏で読み込みを始める。`recursive` が false ならサブフォルダは読まない。登録できないフォルダはエラーの文で断る。 */
  addRoot: (path: string, recursive: boolean) => invoke<Root>("add_root", { path, recursive }),
  /** フォルダか・中にサブフォルダがあるか。 */
  inspectPaths: (paths: string[]) => invoke<PathInfo[]>("inspect_paths", { paths }),
  /** 登録を外す。アプリのデータの行だけを消し、元のファイルには触らない。 */
  removeRoot: (id: number) => invoke<void>("remove_root", { id }),
  /** 登録フォルダ（`dir` はその中のフォルダ。空なら登録フォルダそのもの）を Finder / エクスプローラーで表示する。 */
  revealRoot: (id: number, dir: string) => invoke<void>("reveal_root", { id, dir }),
  /** タグか仮想フォルダが付いたファイルの数（登録を外す前の確認用）。 */
  rootOrganizedCount: (id: number) => invoke<number>("root_organized_count", { id }),
  listFiles: (place: Place) => invoke<FileRow[]>("list_files", { place }),
  /** すべての登録フォルダを読み直す（照合）。 */
  rescan: () => invoke<void>("rescan"),
  scanStatus: () => invoke<boolean>("scan_status"),

  /** 既定のアプリで開く。 */
  openFiles: (ids: number[]) => invoke<void>("open_files", { ids }),
  /** Finder / エクスプローラーで表示する。 */
  revealFile: (id: number) => invoke<void>("reveal_file", { id }),
  /** スペースで見るプレビュー（src-tauri/src/preview.rs）。初めての文書は作るので少しかかる。作れないときは null。 */
  filePreview: (id: number) => invoke<FilePreview | null>("file_preview", { id }),

  listTags: () => invoke<Tag[]>("list_tags"),
  /** その名前のタグを付ける（無ければ作る）。付けたタグの id を返す。 */
  addTag: (ids: number[], name: string) => invoke<number>("add_tag", { ids, name }),
  setTag: (ids: number[], tagId: number, on: boolean) => invoke<void>("set_tag", { ids, tagId, on }),
  createTag: (name: string) => invoke<number>("create_tag", { name }),
  /** 同じ名前のタグがあれば、そちらにまとまる。 */
  renameTag: (id: number, name: string) => invoke<void>("rename_tag", { id, name }),
  deleteTag: (id: number) => invoke<void>("delete_tag", { id }),

  listVFolders: () => invoke<VFolder[]>("list_vfolders"),
  createVFolder: (name: string, parentId: number | null) => invoke<number>("create_vfolder", { name, parentId }),
  renameVFolder: (id: number, name: string) => invoke<void>("rename_vfolder", { id, name }),
  /** 下の仮想フォルダも消える。中のファイルはそのまま。 */
  deleteVFolder: (id: number) => invoke<void>("delete_vfolder", { id }),
  moveVFolder: (id: number, parentId: number | null) => invoke<void>("move_vfolder", { id, parentId }),
  setVFolder: (ids: number[], vfolderId: number, on: boolean) => invoke<void>("set_vfolder", { ids, vfolderId, on }),

  /** メモを書く（空白だけなら消す）。 */
  setNote: (id: number, note: string) => invoke<void>("set_note", { id, note }),
  /** 行方不明のファイルを、選んだファイル（登録フォルダの中）へつなぎ直す。扱えないファイルはエラーの文で断る。 */
  relinkFile: (id: number, path: string) => invoke<void>("relink_file", { id, path }),
  /** 行方不明のファイルの記録を外す（付けたタグ・仮想フォルダ・メモも消える）。外した数を返す。 */
  forgetFiles: (ids: number[]) => invoke<number>("forget_files", { ids }),

  getAppSettings: () => invoke<AppSettings>("get_app_settings"),
  setAppSettings: (settings: AppSettings) => invoke<AppSettings>("set_app_settings", { settings }),

  /** ログのファイルを Finder / エクスプローラーで表示する。 */
  revealLog: () => invoke<void>("reveal_log"),
  /** 更新の配信先に OS が使うプロキシ（PAC を含む）。null は直接つなぐ。 */
  systemProxy: () => invoke<string | null>("system_proxy"),
  /** その版のリリースのページをブラウザで開く。 */
  openReleasePage: (version: string) => invoke<void>("open_release_page", { version }),
};
