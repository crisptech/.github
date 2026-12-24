// Derives the small-screen picture from nothing-extra.svg: the same squares, cutter and timing, with NOTHING on one
// line and EXTRA on the next, and without the labels, which are too small to read on a phone.

const SPLIT = 512; // the first column of the second line; the two columns before the E are the space between the words
const LEFT = 62, TOP = 84, DROP = 120; // the graph's corner, and how far down the second line sits
const PAD = 22, W = 490, H = 266;

const pick = (text, re, what) => {
  const m = text.match(re);
  if (!m) throw new Error(`nothing-extra.svg: ${what} not found`);
  return m[0];
};

export function narrow(svg) {
  const body = svg.slice(svg.indexOf('</defs>'));
  const defs = pick(svg, /<defs>[\s\S]*?<\/defs>/, 'defs').replace(/<clipPath id="frame">[\s\S]*?<\/clipPath>/, '');
  const style = pick(svg, /<style>[\s\S]*?<\/style>/, 'style');
  const squares = [
    ...(body.match(/<rect [^>]*class="(?:l\d gk|k) d\d+"[^>]*\/>/g) ?? []),
    ...(body.match(/<g class="f f\d"[^>]*><rect [^>]*\/><\/g>/g) ?? []),
  ];
  const x = (s) => +s.match(/ x="(\d+)"/)[1];
  const paths = body.match(/<path class="w"[^>]*\/>/g) ?? [];
  const px = (s) => +s.match(/ d="M([\d.]+)/)[1];
  const lines = pick(body, /<g [^>]*>(?=<path class="w")/, 'the group around the thin line');
  const thick = (s) => s.replace(/stroke-width="(\d+)"/, (m, n) => `stroke-width="${n * 1.5}"`); // it is shown at about half size
  const cut = pick(body, /<rect class="cut"[^>]*\/>/, 'cutter');
  const extra = body.match(/<rect x="842" y="\d+"[^>]*class="e0"\/>/g) ?? [];

  const line = (second) => {
    const mine = (at) => (at >= SPLIT) === second;
    const from = second ? SPLIT : LEFT, cols = second ? 330 : SPLIT - LEFT;
    return `<g class="e"><rect x="${from}" y="${TOP}" width="${cols}" height="105" fill="url(#grid)"/>${second ? extra.join('') : ''}</g>`
      + squares.filter((s) => mine(x(s))).join('')
      + `${thick(lines)}${paths.filter((s) => mine(px(s))).map(thick).join('')}</g>`
      + `<g clip-path="url(#${second ? 'c2' : 'c1'})">${cut}</g>`;
  };

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" role="img" aria-labelledby="t d">
${pick(svg, /<title[\s\S]*?<\/title>/, 'title')}
${pick(svg, /<desc[\s\S]*?<\/desc>/, 'description')}
${defs.replace('</defs>', `<clipPath id="frame"><path d="M1 1H${W - 1}V${H - 24}L${W - 24} ${H - 1}H1Z"/></clipPath><clipPath id="c1"><rect x="${LEFT - 4}" y="70" width="${SPLIT - LEFT}" height="130"/></clipPath><clipPath id="c2"><rect x="${SPLIT - 4}" y="70" width="352" height="130"/></clipPath></defs>`)}
${style}
<path d="M1 1H${W - 1}V${H - 24}L${W - 24} ${H - 1}H1Z" fill="#050607" stroke="#1e2428" stroke-width="2"/>
<g clip-path="url(#frame)">
<g transform="translate(${PAD - LEFT} ${PAD - TOP})">${line(false)}</g>
<g transform="translate(${PAD - SPLIT} ${PAD - TOP + DROP})">${line(true)}</g>
</g>
</svg>
`;
}
