// Shared typography and rich-text rendering for the editor and public pages.
export const fontOptions = [
  ['', 'Səhifənin şrifti'], ['Manrope', 'Manrope'], ['Playfair Display', 'Playfair Display'],
  ['Arial', 'Arial'], ['Georgia', 'Georgia'], ['Verdana', 'Verdana'],
  ['Times New Roman', 'Times New Roman'], ['Courier New', 'Courier New']
];

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[character]);
const fonts = new Set(fontOptions.map(([font]) => font.toLowerCase()));
const tags = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SPAN', 'FONT', 'BR', 'P', 'DIV', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'SUB', 'SUP']);
const blockTags = new Set(['P', 'DIV', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE']);
const blockedTags = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'TEMPLATE']);
const colors = /^(#[0-9a-f]{3,8}|(?:rgba?|hsla?)\([\d\s.,%/+-]+\)|transparent)$/i;

function color(value) {return typeof value === 'string' && colors.test(value) ? value : '';}
function number(value, min, max) {
  if (value === '' || value == null) return '';
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, parsed)) : '';
}
function font(value) {
  const name = String(value || '').replace(/["']/g, '').trim();
  return fonts.has(name.toLowerCase()) && name ? `"${name}"` : '';
}
function add(properties, name, value) {if (value !== '') properties.push(`${name}:${value}`);}
function allowed(value, choices) {return choices.includes(value) ? value : '';}

export function typographyCss(style = {}) {
  style ??= {};
  const properties = [];
  add(properties, 'color', color(style.color));
  add(properties, 'background-color', color(style.background));
  add(properties, 'font-family', font(style.font));
  const size = number(style.size, 10, 100);
  if (size !== '') add(properties, 'font-size', size > 38 ? `min(${size}px, 13vw)` : `${size}px`);
  add(properties, 'font-weight', allowed(String(style.weight || ''), ['400','500','600','700','800','900']));
  add(properties, 'font-style', allowed(style.italic, ['normal','italic']));
  add(properties, 'text-align', allowed(style.align, ['left','center','right','justify']));
  const height = number(style.lineHeight, 1, 3);
  if (height !== '') add(properties, 'line-height', height);
  const spacing = number(style.spacing, -2, 10);
  if (spacing !== '') add(properties, 'letter-spacing', `${spacing}px`);
  return properties.join(';');
}

export function typographyAttribute(object, key) {
  const css = typographyCss(object?.typography?.[key]);
  return css ? ` style="${escapeHtml(css)}"` : '';
}

export function sectionCss(block) {
  const style = block.appearance || {};
  const properties = [];
  add(properties, 'background-color', color(style.background));
  add(properties, 'border-color', color(style.border));
  const radius = number(style.radius, 0, 40);
  const padding = number(style.padding, 0, 70);
  const width = number(style.width, 320, 1160);
  if (radius !== '') add(properties, 'border-radius', `${radius}px`);
  if (padding !== '') add(properties, 'padding', `min(${padding}px, 6vw)`);
  if (width !== '') add(properties, 'max-width', `${width}px`);
  if (style.border) add(properties, 'border', `1px solid ${color(style.border) || 'transparent'}`);
  if (style.shadow === 'soft') add(properties, 'box-shadow', '0 8px 30px rgba(37,55,46,.1)');
  if (style.shadow === 'none') add(properties, 'box-shadow', 'none');
  return properties.join(';');
}

export function sectionAttribute(block) {
  const css=sectionCss(block);
  return css ? ` style="${escapeHtml(css)}"` : '';
}

function inlineStyle(source) {
  const properties = [];
  const style = source.style;
  add(properties, 'color', color(style.color || source.getAttribute('color')));
  add(properties, 'background-color', color(style.backgroundColor));
  add(properties, 'font-family', font(style.fontFamily || source.getAttribute('face')));
  const fontSize = ['xx-small','x-small','small','medium','large','x-large','xx-large','xxx-large'];
  const legacySize = ['','10px','13px','16px','18px','24px','32px','48px'][Number(source.getAttribute('size'))];
  const size = style.fontSize || legacySize || '';
  if (fontSize.includes(size) || /^\d+(\.\d+)?(px|pt|em|rem|%)$/.test(size) && parseFloat(size) <= 100) add(properties, 'font-size', size);
  add(properties, 'font-weight', allowed(style.fontWeight, ['normal','bold','400','500','600','700','800','900']));
  add(properties, 'font-style', allowed(style.fontStyle, ['normal','italic']));
  add(properties, 'text-decoration', allowed(style.textDecorationLine || style.textDecoration, ['none','underline','line-through','underline line-through']));
  add(properties, 'text-align', allowed(style.textAlign || source.getAttribute('align'), ['left','center','right','justify']));
  return properties.join(';');
}

export function sanitizeRich(html, inline = false) {
  const template = document.createElement('template');
  template.innerHTML = String(html ?? '');
  const output = document.createElement('div');
  function copy(node, target) {
    if (node.nodeType === 3) {target.append(document.createTextNode(node.textContent)); return;}
    if (node.nodeType !== 1 || blockedTags.has(node.tagName)) return;
    if (!tags.has(node.tagName)) {for (const child of node.childNodes) copy(child, target); return;}
    const isBlock = blockTags.has(node.tagName);
    const tag = node.tagName === 'FONT' || inline && isBlock ? 'span' : node.tagName.toLowerCase();
    const safe = document.createElement(tag);
    const css = inlineStyle(node);
    if (css) safe.setAttribute('style', css);
    for (const child of node.childNodes) copy(child, safe);
    if (inline && isBlock && target.lastChild) target.append(document.createElement('br'));
    target.append(safe);
  }
  for (const node of template.content.childNodes) copy(node, output);
  return output.innerHTML;
}

export function richContent(object, key, inline = false) {
  const html = object?.rich?.[key];
  return typeof html === 'string' ? sanitizeRich(html, inline) : escapeHtml(object?.[key]).replace(/\n/g, '<br>');
}
