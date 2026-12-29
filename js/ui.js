export function el(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k !== null && k !== undefined));
  return n;
}
export function select(label, options, value, onChange) {
  const s = el('select', {}, ...Object.entries(options).map(([v, t]) => el('option', { value: v }, t)));
  s.value = value; s.onchange = () => onChange(s.value);
  return el('label', {}, label, s);
}
