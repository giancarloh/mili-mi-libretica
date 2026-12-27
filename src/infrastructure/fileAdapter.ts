export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readFileAsText(file: File, maxBytes: number): Promise<string> {
  if (file.size > maxBytes) {
    throw new Error('El archivo excede el tamaño máximo permitido de 25 MB.');
  }
  return await file.text();
}
