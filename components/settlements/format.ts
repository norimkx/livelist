export function companionDisplayName(name: string): string {
  return name.trim() === "" ? "(名前未設定)" : name;
}
