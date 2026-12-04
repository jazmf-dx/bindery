// 設定画面（⌘,）。枠と行は SettingsFrame のもので、どのツールも同じ（desktop-platform UI Standard §9）。
// 変更はその場で保存する。外観は端末に覚える（lib/appearance.ts）、アップデートの自動確認は settings.json（src-tauri/src/settings.rs）。
import { useCallback, useEffect, useState } from "react";
import { api, type AppSettings } from "../lib/api";
import { useStore } from "../store";
import { RadioRows, SettingsFrame, Section, type SettingsGroup } from "./SettingsFrame";
import { UpdateSection } from "./UpdateSection";

const GROUPS: SettingsGroup<"general">[] = [{ pages: [{ id: "general", label: "一般" }] }];

export function SettingsDialog() {
  // 選び取る側で関数を作ると、読むたびに新しくなって zustand が描き直し続ける
  const openDialog = useStore((s) => s.openDialog);
  const close = useCallback(() => openDialog(null), [openDialog]);
  const toast = useStore((s) => s.toast);
  const appearance = useStore((s) => s.appearance);
  const setAppearance = useStore((s) => s.setAppearance);
  const [settings, setSettings] = useState<AppSettings | null>(null);

  useEffect(() => {
    api.getAppSettings().then(setSettings, (e) => toast(`設定を読み込めませんでした: ${e}`, true));
  }, [toast]);

  const change = (next: AppSettings) => {
    setSettings(next);
    api.setAppSettings(next).catch((e) => toast(String(e), true));
  };

  return (
    <SettingsFrame groups={GROUPS} page="general" onPage={() => {}} onClose={close}>
      <Section title="外観">
        <RadioRows
          name="appearance"
          value={appearance}
          onChange={setAppearance}
          options={[
            { value: "system", label: "システムに合わせる", hint: "macOS・Windows の外観の設定に従います" },
            { value: "light", label: "ライト" },
            { value: "dark", label: "ダーク" },
          ]}
        />
      </Section>
      <UpdateSection autoUpdate={settings?.autoUpdate} onAutoUpdate={(autoUpdate) => settings && change({ ...settings, autoUpdate })} />
    </SettingsFrame>
  );
}
