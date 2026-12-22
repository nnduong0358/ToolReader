export const sampleText = 'Chương 1\nDiệp Phàm đọc truyện tiếng Việt.\n第2章\n你好，世界。';
export function largeText(sizeMiB = 50) { const line = 'Diệp Phàm bước vào thư viện. Một câu chuyện bằng tiếng Việt.\n'; const bytes = new TextEncoder().encode(line).length; return line.repeat(Math.ceil(sizeMiB * 1024 * 1024 / bytes)); }
