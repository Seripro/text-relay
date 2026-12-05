export async function copy(text: string): Promise<void> {
  if (!navigator.clipboard)
    throw new Error('コピーできませんでした。テキストを選択してコピーしてください。');
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    throw new Error('コピーできませんでした。テキストを選択してコピーしてください。');
  }
}
