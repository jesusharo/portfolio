export function withAlpha(color: string, alpha: number) {
  const value = color.trim();
  const hex = value.replace('#', '');

  if (/^[\da-f]{3}$/i.test(hex)) {
    const [r, g, b] = hex.split('').map((channel) => parseInt(channel + channel, 16));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  if (/^[\da-f]{6}$/i.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  return value;
}

/** Dark or white text, whichever contrasts more with a hex background (WCAG luminance). */
export function readableTextColor(background: string) {
  const hex = background.trim().replace('#', '');
  const full = /^[\da-f]{3}$/i.test(hex) ? [...hex].map(channel => channel + channel).join('') : hex;
  if (!/^[\da-f]{6}$/i.test(full)) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map(start => {
    const channel = parseInt(full.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (luminance + 0.05) >= (luminance + 0.05) / 0.0605 ? '#ffffff' : '#1c1c1c';
}
