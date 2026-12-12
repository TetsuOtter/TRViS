import type { CSSProperties, ReactNode } from 'react';

type Tag = { name: string; attributes: Record<string, string> };

function attribute(input: Tag['attributes'], name = ''): string | undefined {
  return input[name];
}

function color(value?: string): string | undefined {
  if (!value) return undefined;
  if (/^0x[\da-f]{3,8}$/i.test(value)) return `#${value.slice(2)}`;
  if (/^#[\da-f]{3,8}$/i.test(value) || /^[a-z]+$/i.test(value) || /^rgba?\([\d\s,.]+\)$/i.test(value)) return value;
  return undefined;
}

function normalizeHtml(input: string): string {
  const spans: string[] = [];
  return input.replace(/<\/?[a-z][^>]*>/gi, tag => {
    if (/^<br\s*\/?\s*>$/i.test(tag)) return '\n';
    if (/^<span\b/i.test(tag)) {
      const value = color(tag.match(/\bcolor\s*:\s*([^;"'\s>]+)/i)?.[1]);
      spans.push(value ? 'color' : 'span');
      return value ? `[color=${value}]` : '[span]';
    }
    if (/^<\/span\s*>$/i.test(tag)) return `[/${spans.pop() ?? 'span'}]`;
    const simple = /^<(\/)?(b|i|u|s)\s*>$/i.exec(tag);
    return simple ? `[${simple[1] ?? ''}${simple[2]}]` : '';
  }).replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
}

function styledText(value: string, tags: Tag[], key: number): ReactNode {
  let bold: boolean | undefined;
  let italic: boolean | undefined;
  let underline: boolean | undefined;
  let strike: boolean | undefined;
  let size: number | undefined;
  let family: string | undefined;
  let light: string | undefined;
  let dark: string | undefined;
  for (const { name, attributes } of tags) {
    const enabled = !/^false$/i.test(attribute(attributes) ?? '');
    switch (name) {
      case 'b': bold = enabled; break;
      case 'i': italic = enabled; break;
      case 'u': underline = enabled; break;
      case 's': strike = enabled; break;
      case 'size': {
        const requested = Number(attribute(attributes));
        if (Number.isFinite(requested) && requested > 0) size = requested;
        break;
      }
      case 'font': {
        const requested = attribute(attributes);
        if (requested) family = requested;
        break;
      }
      case 'color': {
        light = color(attribute(attributes, 'light') ?? attribute(attributes)) ?? light;
        dark = color(attribute(attributes, 'dark')) ?? dark;
        break;
      }
    }
  }
  const style: CSSProperties = {};
  if (bold === false) style.fontWeight = 400;
  if (italic === false) style.fontStyle = 'normal';
  if (underline !== undefined || strike !== undefined) style.textDecorationLine = [underline && 'underline', strike && 'line-through'].filter(Boolean).join(' ') || 'none';
  if (size) style.fontSize = `${size}px`;
  if (family) style.fontFamily = family;
  if (light) (style as Record<string, string>)['--rich-light'] = light;
  if (dark) (style as Record<string, string>)['--rich-dark'] = dark;
  let content: ReactNode = value;
  if (italic) content = <em>{content}</em>;
  if (bold) content = <strong>{content}</strong>;
  return <span key={key} className={`trvis-rich-segment${light || dark ? ' trvis-rich-color' : ''}`} style={style}>{content}</span>;
}

function parseTag(body: string): { closing: boolean; tag: Tag } | undefined {
  const closing = body.startsWith('/');
  const input = closing ? body.slice(1) : body;
  const parts: string[] = [];
  let part = '';
  let quote = '';
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (char === '\\' && i + 1 < input.length) { part += input[++i]; continue; }
    if ((char === '"' || char === "'") && (!quote || quote === char)) { quote = quote ? '' : char; continue; }
    if (/\s/.test(char) && !quote) {
      if (part) { parts.push(part); part = ''; }
    } else part += char;
  }
  if (part) parts.push(part);
  const first = parts.shift();
  if (!first) return undefined;
  const equals = first.indexOf('=');
  const name = (equals < 0 ? first : first.slice(0, equals)).toLowerCase();
  if (!name) return undefined;
  if (equals >= 0) parts.unshift(first.slice(equals));
  const attributes: Tag['attributes'] = {};
  for (const part of parts) {
    const index = part.indexOf('=');
    attributes[index < 0 ? part : part.slice(0, index)] = index < 0 ? '' : part.slice(index + 1);
  }
  return { closing, tag: { name, attributes } };
}

/** Safely renders the tags interpreted by MAUI's BBCodeLabel. */
export function RichText({ value }: { value?: string }) {
  const source = normalizeHtml(value ?? '');
  const nodes: ReactNode[] = [];
  const stack: Tag[] = [];
  let text = '';
  const flush = () => {
    if (text) { nodes.push(styledText(text, stack, nodes.length)); text = ''; }
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '\\' && i + 1 < source.length) { text += source[++i]; continue; }
    if (char !== '[') { text += char; continue; }
    flush();
    let end = i + 1;
    while (end < source.length) {
      if (source[end] === '\\' && end + 1 < source.length) { end += 2; continue; }
      if (source[end] === ']') break;
      end++;
    }
    if (end >= source.length) return <>{source}</>;
    const parsed = parseTag(source.slice(i + 1, end));
    if (!parsed) return <>{source}</>;
    if (parsed.closing) {
      let index = stack.length - 1;
      while (index >= 0 && stack[index].name !== parsed.tag.name) index--;
      if (index < 0) return <>{source}</>;
      stack.splice(index, 1);
    } else stack.push(parsed.tag);
    i = end;
  }
  flush();
  return <>{nodes}</>;
}
