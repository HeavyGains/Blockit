// Quest machines: each chapter builds one, a part per won level.
// A machine is an SVG drawing whose parts are <g class="part" data-p="N">,
// N = the level number (1-10) that installs it. Parts not built yet show as
// a dashed blueprint; when every part is in, the machine runs (CSS: .on).
// Trim (class "trim") is gold, silver or the plain color by the level's stars.
// "ID" in the drawing is swapped for a unique id each time it's drawn.


// A reindeer facing right with its body centered at (x, y). nose: a glowing red nose.
function reindeer(x, y, nose = false) {
  const legs = [[-12, 'a'], [-6, 'b'], [8, 'a'], [14, 'b']]
    .map(([dx, k]) => `<line class="leg ${k}" x1="${x + dx}" y1="${y + 5}" x2="${x + dx + 2}" y2="${y + 22}" stroke="#5d3a24" stroke-width="4" stroke-linecap="round"/>`).join('');
  return `${legs}
<ellipse class="fur" cx="${x}" cy="${y}" rx="20" ry="10" fill="#8d5a3b" stroke="#5d3a24" stroke-width="2"/>
<ellipse cx="${x - 2}" cy="${y + 3}" rx="12" ry="5" fill="#c79a74"/>
<path d="M${x + 14} ${y - 4} L${x + 20} ${y - 18} L${x + 27} ${y - 16} L${x + 22} ${y}" fill="#8d5a3b" stroke="#5d3a24" stroke-width="2" stroke-linejoin="round"/>
<ellipse cx="${x + 29}" cy="${y - 20}" rx="10" ry="6" fill="#8d5a3b" stroke="#5d3a24" stroke-width="2"/>
<path d="M${x + 25} ${y - 25} l-4 -10 m2 4 l-6 -3 m8 -1 l2 -10 m-1 4 l5 -4" fill="none" stroke="#e7d3b0" stroke-width="2.5" stroke-linecap="round"/>
<circle cx="${x + 30}" cy="${y - 22}" r="1.6" fill="#1b1b1b"/>
<rect class="trim" x="${x + 10}" y="${y - 6}" width="5" height="12" rx="2"/>
<circle class="trim bell" cx="${x + 12}" cy="${y + 8}" r="3"/>
${nose ? `<circle class="nose" cx="${x + 39}" cy="${y - 19}" r="4" fill="#ef4444"/>` : `<circle cx="${x + 39}" cy="${y - 19}" r="2.5" fill="#3a2418"/>`}`;
}

const STARS = [[20, 22], [60, 40], [110, 18], [150, 50], [205, 26], [250, 44], [296, 20], [178, 12], [280, 70], [30, 80]]
  .map(([x, y], i) => `<circle class="twinkle t${i % 3}" cx="${x}" cy="${y}" r="${i % 2 ? 1.4 : 2}" fill="#fff8d6"/>`).join('');
const SNOW = [[40, 0], [90, 20], [140, 5], [190, 30], [240, 10], [290, 25], [65, 40], [215, 45]]
  .map(([x, y], i) => `<circle class="snow s${i % 4}" cx="${x}" cy="${y}" r="2" fill="#fff"/>`).join('');


// A five-point star centered at (x, y) with outer radius r, as polygon points.
function starPoints(x, y, r) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r * 0.42 : r;
    return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`;
  }).join(' ');
}

// Christmas tree bits: ornaments (color index, x, y) and light bulbs (x, y).
const BAUBLES = [[0, 136, 86], [3, 180, 92], [2, 120, 132], [5, 160, 122], [1, 200, 136], [4, 104, 176], [0, 148, 168], [3, 188, 176], [2, 224, 182]];
const BULBS = [[146, 70], [160, 74], [174, 70], [130, 108], [146, 112], [162, 114], [178, 112], [194, 108],
  [112, 150], [128, 156], [146, 160], [164, 161], [182, 159], [200, 154], [216, 148], [100, 186], [220, 186]];

export const MACHINES = {
  factory: {
    name: 'Block Factory',
    viewBox: '0 0 320 250',
    parts: ['Frame and body', 'Hopper', 'Big gear', 'Small gear', 'Press',
      'Pipe and gauge', 'Conveyor belt', 'Smokestack', 'Signal lamps', 'Power lever'],
    running: 'It makes blocks!',
    svg: `<!-- 8 smokestack -->
<g class="part" data-p="8">
<rect class="metal" x="34" y="38" width="20" height="64" rx="2"/>
<rect class="trim" x="31" y="34" width="26" height="8" rx="2"/>
<circle class="runonly puff" cx="44" cy="26" r="7" fill="#9aa5bd"/>
<circle class="runonly puff p2" cx="47" cy="26" r="6" fill="#b8c1d3"/>
<circle class="runonly puff p3" cx="41" cy="26" r="6" fill="#9aa5bd"/>
</g>
<!-- 1 base + body -->
<g class="part" data-p="1">
<rect class="metal-d" x="24" y="214" width="272" height="14" rx="3"/>
<rect class="metal" x="58" y="98" width="124" height="116" rx="8"/>
<rect class="trim" x="58" y="98" width="124" height="7" rx="3"/>
<rect class="metal-d" x="66" y="200" width="10" height="14"/><rect class="metal-d" x="164" y="200" width="10" height="14"/>
</g>
<!-- 2 hopper -->
<g class="part" data-p="2">
<polygon class="metal" points="78,40 162,40 140,78 100,78"/>
<rect class="trim" x="76" y="36" width="88" height="7" rx="2"/>
<rect class="metal-d" x="112" y="78" width="16" height="20"/>
<g class="runonly hopper-blocks"><rect x="114" y="80" width="12" height="7" rx="2" fill="var(--c1)"/></g>
<g class="runonly"><rect x="100" y="46" width="10" height="10" rx="2" fill="var(--c0)"/><rect x="112" y="48" width="10" height="10" rx="2" fill="var(--c3)"/><rect x="124" y="46" width="10" height="10" rx="2" fill="var(--c2)"/><rect x="136" y="49" width="10" height="10" rx="2" fill="var(--c5)"/></g>
</g>
<!-- 9 lamps -->
<g class="part" data-p="9">
<rect class="metal-d" x="68" y="110" width="104" height="18" rx="5"/>
<circle class="lamp" cx="82" cy="119" r="5" fill="var(--c0)"/>
<circle class="lamp" cx="101" cy="119" r="5" fill="var(--c1)"/>
<circle class="lamp" cx="120" cy="119" r="5" fill="var(--c2)"/>
<circle class="lamp" cx="139" cy="119" r="5" fill="var(--c3)"/>
<circle class="lamp" cx="158" cy="119" r="5" fill="var(--c4)"/>
</g>
<!-- 3 big gear -->
<g class="part" data-p="3">
<g class="gear big">
<circle class="metal" cx="100" cy="168" r="28"/>
<g class="trim">
<rect x="96" y="134" width="8" height="10" rx="1"/><rect x="96" y="192" width="8" height="10" rx="1"/>
<rect x="66" y="164" width="10" height="8" rx="1"/><rect x="124" y="164" width="10" height="8" rx="1"/>
<rect x="96" y="134" width="8" height="10" rx="1" transform="rotate(45 100 168)"/><rect x="96" y="192" width="8" height="10" rx="1" transform="rotate(45 100 168)"/>
<rect x="66" y="164" width="10" height="8" rx="1" transform="rotate(45 100 168)"/><rect x="124" y="164" width="10" height="8" rx="1" transform="rotate(45 100 168)"/>
</g>
<circle class="metal-d" cx="100" cy="168" r="9"/>
<rect class="metal-d" x="97" y="146" width="6" height="12"/>
</g>
</g>
<!-- 4 small gear -->
<g class="part" data-p="4">
<g class="gear small">
<circle class="metal" cx="150" cy="150" r="15"/>
<g class="trim">
<rect x="147" y="131" width="6" height="7" rx="1"/><rect x="147" y="162" width="6" height="7" rx="1"/>
<rect x="131" y="147" width="7" height="6" rx="1"/><rect x="162" y="147" width="7" height="6" rx="1"/>
<rect x="147" y="131" width="6" height="7" rx="1" transform="rotate(45 150 150)"/><rect x="147" y="162" width="6" height="7" rx="1" transform="rotate(45 150 150)"/>
</g>
<circle class="metal-d" cx="150" cy="150" r="5"/>
</g>
</g>
<!-- 6 pipe + gauge -->
<g class="part" data-p="6">
<path d="M162 50 H236 V86" fill="none" stroke="var(--steel-d)" stroke-width="10" stroke-linejoin="round"/>
<path d="M162 50 H236 V86" fill="none" stroke="var(--steel)" stroke-width="6" stroke-linejoin="round"/>
<circle class="metal-d" cx="236" cy="70" r="16"/>
<circle cx="236" cy="70" r="12" fill="#e8edf5"/>
<rect class="trim" x="226" y="52" width="20" height="4" rx="2"/>
<line class="needle" x1="236" y1="70" x2="236" y2="60" stroke="var(--c0)" stroke-width="2.5" stroke-linecap="round" transform="rotate(-50 236 70)"/>
</g>
<!-- 5 press -->
<g class="part" data-p="5">
<rect class="metal" x="200" y="96" width="34" height="40" rx="4"/>
<rect class="trim" x="200" y="96" width="34" height="6" rx="2"/>
<rect class="metal-d" x="182" y="110" width="18" height="10"/>
<g class="rod"><rect class="metal-d" x="213" y="136" width="8" height="26"/><rect class="metal" x="203" y="160" width="28" height="9" rx="2"/></g>
</g>
<!-- 7 conveyor -->
<g class="part" data-p="7">
<rect class="metal-d" x="182" y="186" width="114" height="12" rx="6"/>
<circle class="roller metal" cx="190" cy="192" r="5"/><circle class="roller metal" cx="214" cy="192" r="5"/><circle class="roller metal" cx="238" cy="192" r="5"/><circle class="roller metal" cx="262" cy="192" r="5"/><circle class="roller metal" cx="288" cy="192" r="5"/>
<rect class="trim" x="190" y="198" width="6" height="16"/><rect class="trim" x="282" y="198" width="6" height="16"/>
<clipPath id="beltclip-ID"><rect x="182" y="150" width="114" height="36"/></clipPath>
<g clip-path="url(#beltclip-ID)">
<g class="runonly belt-blocks">
<g transform="translate(130 0)"><rect x="0" y="174" width="11" height="11" rx="2" fill="var(--c3)"/><rect x="12" y="174" width="11" height="11" rx="2" fill="var(--c3)"/></g>
<g transform="translate(190 0)"><rect x="0" y="174" width="11" height="11" rx="2" fill="var(--c1)"/><rect x="0" y="162" width="11" height="11" rx="2" fill="var(--c1)"/><rect x="12" y="174" width="11" height="11" rx="2" fill="var(--c1)"/></g>
<g transform="translate(250 0)"><rect x="0" y="174" width="11" height="11" rx="2" fill="var(--c2)"/><rect x="12" y="174" width="11" height="11" rx="2" fill="var(--c2)"/><rect x="24" y="174" width="11" height="11" rx="2" fill="var(--c2)"/></g>
<g transform="translate(70 0)"><rect x="0" y="174" width="11" height="11" rx="2" fill="var(--c5)"/><rect x="12" y="174" width="11" height="11" rx="2" fill="var(--c5)"/><rect x="0" y="162" width="11" height="11" rx="2" fill="var(--c5)"/><rect x="12" y="162" width="11" height="11" rx="2" fill="var(--c5)"/></g>
</g>
</g>
</g>
<!-- 10 power lever (boss) -->
<g class="part" data-p="10">
<rect class="metal" x="26" y="180" width="30" height="34" rx="4"/>
<rect class="trim" x="26" y="180" width="30" height="5" rx="2"/>
<circle class="powerlamp" cx="41" cy="206" r="4" fill="#3b4660"/>
<g class="lever"><line x1="41" y1="196" x2="41" y2="166" stroke="var(--steel-d)" stroke-width="5" stroke-linecap="round"/><circle cx="41" cy="164" r="6" fill="var(--c0)"/></g>
</g>`,
  },

  sleigh: {
    name: "Santa's Sleigh",
    viewBox: '0 0 320 250',
    parts: ['Sleigh', 'Santa', 'Sack of gifts', 'Reindeer team', 'Lead reindeer'],
    running: 'Off to deliver presents!',
    svg: `<circle cx="266" cy="52" r="20" fill="#f4ecc8"/>
${STARS}
<path d="M0 220 Q60 200 120 214 T240 210 T320 206 V250 H0 Z" fill="#dfe7f2"/>
<path d="M0 232 Q80 218 160 230 T320 226 V250 H0 Z" fill="#c4d0e0"/>
<g class="runonly">${SNOW}</g>
<g class="fly">
<g class="part" data-p="4">
<path d="M94 124 Q140 132 178 150 M94 124 Q150 120 220 150" fill="none" stroke="#7a4a2a" stroke-width="2"/>
${reindeer(170, 150)}
${reindeer(214, 146)}
</g>
<g class="part" data-p="5">
<path d="M220 150 Q240 146 262 142" fill="none" stroke="#7a4a2a" stroke-width="2"/>
${reindeer(262, 140, true)}
</g>
<g class="part" data-p="3">
<path d="M96 120 Q92 92 112 86 Q132 82 132 104 Q134 120 122 124 Z" fill="#9a6b3f" stroke="#6b4426" stroke-width="2"/>
<rect x="104" y="78" width="14" height="12" rx="2" fill="var(--c3)" stroke="#1e3a8a" stroke-width="1.5"/>
<rect class="trim" x="109" y="78" width="4" height="12"/>
<rect x="118" y="82" width="11" height="10" rx="2" fill="var(--c2)" stroke="#14532d" stroke-width="1.5"/>
<rect class="trim" x="122" y="82" width="3" height="10"/>
<path d="M104 86 Q114 92 128 88" fill="none" stroke="#6b4426" stroke-width="2"/>
</g>
<g class="part" data-p="2">
<rect x="60" y="104" width="30" height="24" rx="9" fill="#c62828" stroke="#7f1d1d" stroke-width="2"/>
<rect class="trim" x="60" y="116" width="30" height="5"/>
<path d="M86 112 L98 120" stroke="#c62828" stroke-width="7" stroke-linecap="round"/>
<circle cx="99" cy="121" r="3.5" fill="#1f2937"/>
<circle cx="75" cy="92" r="11" fill="#f2c4a0" stroke="#c99b78" stroke-width="1.5"/>
<path d="M64 95 Q75 116 86 95 Q80 101 75 100 Q70 101 64 95 Z" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
<path d="M63 88 Q66 72 80 70 Q92 72 94 84 Z" fill="#c62828" stroke="#7f1d1d" stroke-width="2"/>
<rect x="62" y="85" width="27" height="6" rx="3" fill="#f8fafc"/>
<circle cx="95" cy="84" r="4" fill="#f8fafc"/>
<circle cx="79" cy="91" r="1.4" fill="#1f2937"/>
</g>
<g class="part" data-p="1">
<path d="M26 136 Q26 118 46 120 L108 124 Q130 124 136 140 L140 160 Q140 172 124 172 L46 172 Q26 172 26 152 Z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="2.5"/>
<path d="M26 136 Q26 118 46 120 L60 121 Q42 128 40 150 Q40 166 56 172 L46 172 Q26 172 26 152 Z" fill="#991b1b"/>
<rect class="trim" x="40" y="146" width="96" height="6" rx="3"/>
<rect class="metal-d" x="50" y="172" width="6" height="14"/><rect class="metal-d" x="112" y="172" width="6" height="14"/>
<path class="trim runner" d="M24 186 H140 Q160 186 156 170" fill="none" stroke-width="5" stroke-linecap="round"/>
</g>
<g class="runonly sparkle"><circle cx="18" cy="160" r="2.5" fill="#fde68a"/><circle cx="8" cy="150" r="1.8" fill="#fde68a"/><circle cx="12" cy="172" r="1.5" fill="#fde68a"/></g>
</g>`,
  },
  tree: {
    name: 'Christmas Tree',
    viewBox: '0 0 320 250',
    parts: ['Pot and presents', 'Tree', 'Garland', 'Ornaments', 'Lights', 'Star'],
    running: 'Merry Christmas!',
    svg: `<circle cx="40" cy="44" r="14" fill="#f4ecc8"/>
${STARS}
<path d="M0 214 Q70 200 140 212 T280 206 T320 204 V250 H0 Z" fill="#dfe7f2"/>
<path d="M0 230 Q90 220 170 230 T320 226 V250 H0 Z" fill="#c4d0e0"/>
<g class="runonly">${SNOW}</g>
<g class="part" data-p="1">
<rect x="153" y="188" width="14" height="14" fill="#7a4a2a" stroke="#4e2e18" stroke-width="2"/>
<path d="M138 200 H182 L176 228 H144 Z" fill="#b91c1c" stroke="#7f1d1d" stroke-width="2.5"/>
<rect class="trim" x="137" y="198" width="46" height="6" rx="2"/>
<rect x="82" y="204" width="28" height="22" rx="2" fill="var(--c3)" stroke="#1e3a8a" stroke-width="2"/>
<rect class="trim" x="93" y="204" width="6" height="22"/><path d="M96 204 q-10 -12 -2 -12 q4 0 2 12 q2 -12 6 -12 q8 0 -6 12" fill="none" stroke="#f5c542" stroke-width="2"/>
<rect x="210" y="210" width="24" height="16" rx="2" fill="var(--c4)" stroke="#581c87" stroke-width="2"/>
<rect class="trim" x="219" y="210" width="6" height="16"/>
<rect x="236" y="198" width="20" height="28" rx="2" fill="var(--c2)" stroke="#14532d" stroke-width="2"/>
<rect class="trim" x="236" y="208" width="20" height="5"/>
</g>
<g class="part" data-p="2">
<path d="M160 116 L88 192 Q160 202 232 192 Z" fill="#15803d" stroke="#14532d" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M160 76 L102 144 Q160 154 218 144 Z" fill="#16a34a" stroke="#14532d" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M160 40 L118 100 Q160 108 202 100 Z" fill="#22c55e" stroke="#14532d" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M160 44 L132 86 M160 80 L118 136 M160 120 L104 184" stroke="#86efac" stroke-width="2" opacity="0.5" fill="none"/>
</g>
<g class="part" data-p="3">
<path class="trim runner" d="M136 82 Q160 96 184 82" fill="none" stroke-width="4" stroke-linecap="round"/>
<path class="trim runner" d="M116 124 Q160 144 204 124" fill="none" stroke-width="4" stroke-linecap="round"/>
<path class="trim runner" d="M98 168 Q160 192 222 168" fill="none" stroke-width="4" stroke-linecap="round"/>
</g>
<g class="part" data-p="4">
${BAUBLES.map(([c, x, y]) => `<circle class="bauble" cx="${x}" cy="${y}" r="7" fill="var(--c${c})" stroke="rgba(0,0,0,0.35)" stroke-width="1.5"/><circle cx="${x - 2.5}" cy="${y - 2.5}" r="2" fill="#fff" opacity="0.7"/><rect class="trim" x="${x - 2.5}" y="${y - 10}" width="5" height="4" rx="1"/>`).join('\n')}
</g>
<g class="part" data-p="5">
<path d="M146 70 Q160 78 174 70 M130 108 Q162 120 194 108 M100 186 Q112 150 112 150 Q164 170 216 148 Q220 170 220 186" fill="none" stroke="#1f2937" stroke-width="1.5"/>
${BULBS.map(([x, y], i) => `<circle class="bulb k${i % 4}" cx="${x}" cy="${y}" r="3.6"/>`).join('')}
</g>
<g class="part" data-p="6">
<circle class="runonly halo" cx="160" cy="34" r="26" fill="url(#halo-ID)"/>
<polygon class="trim topper" points="${starPoints(160, 34, 17)}" stroke="#b45309" stroke-width="2" stroke-linejoin="round"/>
</g>
<defs><radialGradient id="halo-ID"><stop offset="0" stop-color="#fff6c2" stop-opacity="0.95"/><stop offset="1" stop-color="#f5c542" stop-opacity="0"/></radialGradient></defs>`,
  },
  snowman: {
    name: 'Snowman',
    viewBox: '0 0 320 250',
    parts: ['Snowballs', 'Head and scarf', 'Top hat'],
    running: 'Let it snow!',
    svg: `<circle cx="270" cy="46" r="16" fill="#f4ecc8"/>
${STARS}
<path d="M0 212 Q70 198 140 210 T280 204 T320 202 V250 H0 Z" fill="#dfe7f2"/>
<path d="M0 230 Q90 220 170 230 T320 226 V250 H0 Z" fill="#c4d0e0"/>
<g class="runonly">${SNOW}</g>
<g class="part" data-p="1">
<path d="M132 122 L96 98 M104 103 L94 90 M104 103 L90 104" fill="none" stroke="#6b4426" stroke-width="4" stroke-linecap="round"/>
<g class="arm"><path d="M188 122 L230 132 M220 129 L232 118 M220 129 L234 140" fill="none" stroke="#6b4426" stroke-width="4" stroke-linecap="round"/></g>
<circle cx="160" cy="186" r="42" fill="#f8fafc" stroke="#94a3b8" stroke-width="2.5"/>
<circle cx="160" cy="126" r="31" fill="#f8fafc" stroke="#94a3b8" stroke-width="2.5"/>
<path d="M126 200 Q160 214 194 200" fill="none" stroke="#cbd5e1" stroke-width="3"/>
<circle cx="160" cy="116" r="3.5" fill="#1f2937"/><circle cx="160" cy="132" r="3.5" fill="#1f2937"/><circle cx="160" cy="172" r="4" fill="#1f2937"/><circle cx="160" cy="190" r="4" fill="#1f2937"/>
</g>
<g class="part" data-p="2">
<circle cx="160" cy="76" r="24" fill="#f8fafc" stroke="#94a3b8" stroke-width="2.5"/>
<circle cx="151" cy="70" r="3" fill="#1f2937"/><circle cx="169" cy="70" r="3" fill="#1f2937"/>
<path d="M160 76 L184 81 L160 82 Z" fill="#f97316" stroke="#c2410c" stroke-width="1.5" stroke-linejoin="round"/>
<circle cx="149" cy="88" r="1.8" fill="#1f2937"/><circle cx="155" cy="91" r="1.8" fill="#1f2937"/><circle cx="161" cy="92" r="1.8" fill="#1f2937"/><circle cx="167" cy="90" r="1.8" fill="#1f2937"/>
<path d="M134 98 Q160 110 186 98 L186 106 Q160 118 134 106 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
<g class="scarf"><path d="M172 104 L180 136 L168 138 L164 108 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
<rect class="trim" x="169" y="124" width="12" height="4" transform="rotate(-12 175 126)"/></g>
<rect class="trim" x="146" y="101" width="5" height="10" transform="rotate(14 148 106)"/><rect class="trim" x="166" y="101" width="5" height="10" transform="rotate(-14 168 106)"/>
</g>
<g class="part" data-p="3">
<g class="hat">
<rect x="130" y="50" width="60" height="7" rx="3" fill="#1f2937" stroke="#0f172a" stroke-width="2"/>
<rect x="140" y="16" width="40" height="36" rx="3" fill="#1f2937" stroke="#0f172a" stroke-width="2"/>
<rect class="trim" x="140" y="40" width="40" height="7"/>
<circle cx="174" cy="40" r="3" fill="#dc2626"/><circle cx="178" cy="37" r="3" fill="#dc2626"/><path d="M168 36 q4 -6 8 -2 M180 42 q6 0 4 -6" fill="none" stroke="#16a34a" stroke-width="2.5"/>
</g>
</g>`,
  },
  gingerbread: {
    name: 'Gingerbread House',
    viewBox: '0 0 320 250',
    parts: ['Walls', 'Icing roof', 'Candy trim'],
    running: 'Sweet!',
    svg: `<circle cx="46" cy="44" r="15" fill="#f4ecc8"/>
${STARS}
<path d="M0 210 Q70 198 140 208 T280 204 T320 202 V250 H0 Z" fill="#dfe7f2"/>
<path d="M0 230 Q90 220 170 230 T320 226 V250 H0 Z" fill="#c4d0e0"/>
<g class="runonly">${SNOW}</g>
<g class="part" data-p="1">
<rect x="102" y="118" width="116" height="90" fill="#b8743a" stroke="#7c4a1e" stroke-width="2.5"/>
<path d="M146 208 V178 Q160 164 174 178 V208 Z" fill="#7c4a1e" stroke="#5b3413" stroke-width="2"/>
<circle cx="168" cy="190" r="2" fill="#f5c542"/>
<rect class="win" x="114" y="138" width="24" height="22" rx="2" fill="#3b2412" stroke="#5b3413" stroke-width="2"/>
<rect class="win" x="182" y="138" width="24" height="22" rx="2" fill="#3b2412" stroke="#5b3413" stroke-width="2"/>
<path d="M126 138 V160 M114 149 H138 M194 138 V160 M182 149 H206" stroke="#7c4a1e" stroke-width="2"/>
<rect class="trim" x="112" y="160" width="28" height="4" rx="2"/><rect class="trim" x="180" y="160" width="28" height="4" rx="2"/>
</g>
<g class="part" data-p="2">
<rect x="186" y="60" width="18" height="40" fill="#b8743a" stroke="#7c4a1e" stroke-width="2"/>
<path d="M184 60 H206" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
<g class="runonly"><circle class="puff" cx="195" cy="50" r="6" fill="#e2e8f0"/><circle class="puff p2" cx="198" cy="46" r="5" fill="#e2e8f0"/><circle class="puff p3" cx="193" cy="44" r="4" fill="#e2e8f0"/></g>
<path d="M88 126 L160 58 L232 126 Z" fill="#8b5a2b" stroke="#5b3413" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M88 126 L160 58 L232 126" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M100 115 q3 12 6 0 M118 98 q3 12 6 0 M136 81 q3 12 6 0 M178 81 q3 12 6 0 M196 98 q3 12 6 0 M214 115 q3 12 6 0" fill="#fff" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
<path d="M122 112 h76 M140 96 h40" stroke="#a16a3a" stroke-width="2" opacity="0.7"/>
</g>
<g class="part" data-p="3">
${[[124, 93, 0], [142, 76, 2], [160, 60, 3], [178, 76, 4], [196, 93, 1], [106, 110, 5], [214, 110, 0]].map(([x, y, c], i) => `<circle class="gumdrop g${i % 3}" cx="${x}" cy="${y}" r="5.5" fill="var(--c${c})" stroke="rgba(0,0,0,0.3)" stroke-width="1.2"/>`).join('')}
<path d="M90 210 V172 Q90 162 98 164" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
<path d="M90 210 V172 Q90 162 98 164" fill="none" stroke="#dc2626" stroke-width="6" stroke-dasharray="4 5"/>
<path d="M230 210 V172 Q230 162 222 164" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
<path d="M230 210 V172 Q230 162 222 164" fill="none" stroke="#dc2626" stroke-width="6" stroke-dasharray="4 5"/>
<circle class="trim" cx="160" cy="170" r="5"/>
${[118, 134, 186, 202].map(x => `<circle cx="${x}" cy="128" r="3" fill="#fff"/>`).join('')}
<rect class="trim" x="102" y="204" width="116" height="5" rx="2"/>
</g>`,
  },
};

// ---------- Advent calendar machines (doors 4 to 23) ----------
// A snowy night behind each one. moon: the moon's x.
const night = (moon = 270) => `<circle cx="${moon}" cy="40" r="14" fill="#f4ecc8"/>
${STARS}
<path d="M0 212 Q70 198 140 210 T280 204 T320 202 V250 H0 Z" fill="#dfe7f2"/>
<path d="M0 230 Q90 220 170 230 T320 226 V250 H0 Z" fill="#c4d0e0"/>
<g class="runonly">${SNOW}</g>`;
const wheel = (x, y, r = 9) => `<g class="spin"><circle cx="${x}" cy="${y}" r="${r}" fill="#374151" stroke="#111827" stroke-width="2"/><path d="M${x - r + 2} ${y} H${x + r - 2} M${x} ${y - r + 2} V${y + r - 2}" stroke="#9ca3af" stroke-width="2"/></g>`;
const cane = (x, y, h = 40) => `<path d="M${x} ${y + h} V${y + 8} Q${x} ${y} ${x + 8} ${y} Q${x + 14} ${y} ${x + 14} ${y + 7}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M${x} ${y + h} V${y + 8} Q${x} ${y} ${x + 8} ${y} Q${x + 14} ${y} ${x + 14} ${y + 7}" fill="none" stroke="#dc2626" stroke-width="5" stroke-dasharray="4 4"/>`;
const horse = (x, y, c) => `<g class="bob"><line x1="${x}" y1="40" x2="${x}" y2="188" stroke="#f5c542" stroke-width="3"/>
<path d="M${x - 16} ${y} Q${x - 18} ${y - 12} ${x - 4} ${y - 12} L${x + 8} ${y - 12} L${x + 14} ${y - 26} L${x + 22} ${y - 22} L${x + 16} ${y - 8} Q${x + 14} ${y + 4} ${x + 4} ${y + 4} L${x - 10} ${y + 4} Z" fill="${c}" stroke="#374151" stroke-width="2" stroke-linejoin="round"/>
<path d="M${x - 10} ${y + 4} l-4 12 M${x + 6} ${y + 4} l4 12" stroke="#374151" stroke-width="3" stroke-linecap="round"/>
<rect class="trim" x="${x - 6}" y="${y - 14}" width="10" height="5" rx="2"/></g>`;
const flame = `<g class="flicker"><path d="M140 196 Q132 170 148 150 Q150 168 160 172 Q156 146 172 132 Q174 160 186 170 Q192 182 182 196 Z" fill="#f97316"/><path d="M150 196 Q146 178 158 166 Q162 180 170 180 Q170 166 178 160 Q182 180 176 196 Z" fill="#fde047"/></g>`;

const ADVENT = {
  train: {
    name: 'Toy Train', viewBox: '0 0 320 250', parts: ['Track', 'Engine', 'Carriages'], running: 'All aboard!',
    finale: { tune: 'joy', shout: ['Choo choo!', 900], fly: { sel: '.part[data-p="2"]', path: 'cross', trail: ['#e2e8f0', '#ffffff', '#ffd34d'] }, rain: { kind: 'gift', n: 16, ms: 1500 } },
    svg: `${night(60)}
<g class="part" data-p="1">
${Array.from({ length: 18 }, (_, i) => `<rect x="${14 + i * 17}" y="192" width="8" height="10" fill="#7c4a1e"/>`).join('')}
<path d="M10 194 H310 M10 200 H310" stroke="#9ca3af" stroke-width="3"/>
</g>
<g class="part" data-p="2">
<g class="runonly"><circle class="puff" cx="236" cy="108" r="7" fill="#e2e8f0"/><circle class="puff p2" cx="240" cy="102" r="6" fill="#e2e8f0"/><circle class="puff p3" cx="232" cy="98" r="5" fill="#e2e8f0"/></g>
<rect x="176" y="126" width="34" height="50" rx="3" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5"/>
<rect x="182" y="134" width="22" height="16" rx="2" fill="#fde68a" stroke="#7f1d1d" stroke-width="2"/>
<rect x="208" y="146" width="56" height="30" rx="12" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2.5"/>
<rect x="228" y="116" width="14" height="32" fill="#1f2937" stroke="#111827" stroke-width="2"/>
<rect class="trim" x="208" y="156" width="56" height="5"/><circle class="trim" cx="264" cy="160" r="5"/>
<path d="M264 176 L282 186 L262 186 Z" fill="#9ca3af" stroke="#4b5563" stroke-width="2"/>
${wheel(190, 182)}${wheel(222, 184, 7)}${wheel(248, 184, 7)}
</g>
<g class="part" data-p="3">
<rect x="40" y="148" width="58" height="30" rx="3" fill="#16a34a" stroke="#14532d" stroke-width="2.5"/>
<rect x="106" y="148" width="58" height="30" rx="3" fill="#a855f7" stroke="#581c87" stroke-width="2.5"/>
<rect x="48" y="132" width="18" height="16" fill="var(--c3)" stroke="#1e3a8a" stroke-width="1.5"/><rect class="trim" x="55" y="132" width="4" height="16"/>
<rect x="72" y="136" width="16" height="12" fill="var(--c0)" stroke="#7f1d1d" stroke-width="1.5"/>
<rect x="116" y="130" width="20" height="18" fill="var(--c2)" stroke="#14532d" stroke-width="1.5"/><rect class="trim" x="116" y="137" width="20" height="4"/>
<rect x="142" y="136" width="14" height="12" fill="var(--c5)" stroke="#78350f" stroke-width="1.5"/>
<path d="M98 168 H106 M164 168 H176" stroke="#374151" stroke-width="3"/>
${wheel(54, 182, 7)}${wheel(84, 182, 7)}${wheel(120, 182, 7)}${wheel(150, 182, 7)}
</g>`,
  },
  globe: {
    name: 'Snow Globe', viewBox: '0 0 320 250', parts: ['Base', 'Glass dome', 'Tiny village'], running: 'Give it a shake!',
    finale: { tune: 'silent', shout: ['Shake it!', 700], shake: { ms: 300 }, blizzard: { ms: 500 }, orbit: { glyphs: ['❄️'], n: 10, at: [160, 110], ms: 1800 } },
    svg: `${night(50)}
<g class="part" data-p="1">
<path d="M98 178 H222 L234 214 H86 Z" fill="#7c4a1e" stroke="#4e2e18" stroke-width="2.5"/>
<rect class="trim" x="92" y="194" width="136" height="7" rx="3"/>
</g>
<g class="part" data-p="3">
<path d="M112 176 V150 L126 138 L140 150 V176 Z" fill="#fca5a5" stroke="#7f1d1d" stroke-width="2"/>
<path d="M150 176 V142 L166 126 L182 142 V176 Z" fill="#93c5fd" stroke="#1e3a8a" stroke-width="2"/>
<rect class="win" x="160" y="150" width="10" height="10" fill="#3b2412"/><rect class="win" x="122" y="156" width="8" height="8" fill="#3b2412"/>
<path d="M196 176 L206 140 L216 176 Z" fill="#16a34a" stroke="#14532d" stroke-width="2"/>
<polygon class="trim" points="206,132 209,139 203,139"/>
<path d="M104 176 Q160 168 216 176" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
<g class="runonly">${[[120, 100], [150, 80], [190, 96], [170, 120], [134, 128], [204, 120]].map(([x, y], i) => `<circle class="snow s${i % 4}" cx="${x}" cy="${y - 40}" r="2.4" fill="#fff"/>`).join('')}</g>
</g>
<g class="part" data-p="2">
<circle cx="160" cy="118" r="66" fill="rgba(186,230,253,0.14)" stroke="#bae6fd" stroke-width="3"/>
<path d="M118 80 Q130 64 150 58" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
</g>`,
  },
  musicbox: {
    name: 'Music Box', viewBox: '0 0 320 250', parts: ['Box', 'Crank', 'Ballerina'], running: 'Hear it play!',
    finale: { tune: 'silent', shout: ['La la la!', 1000], float: { glyphs: ['🎵', '🎶', '✨'], n: 34, at: [160, 120] } },
    svg: `${night(270)}
<g class="part" data-p="1">
<path d="M90 140 L106 96 H214 L230 140 Z" fill="#9f1239" stroke="#4c0519" stroke-width="2.5"/>
<rect x="88" y="140" width="144" height="62" rx="4" fill="#be123c" stroke="#4c0519" stroke-width="2.5"/>
<rect class="trim" x="88" y="152" width="144" height="6"/><rect class="trim" x="88" y="186" width="144" height="6"/>
<circle class="trim" cx="160" cy="172" r="6"/>
</g>
<g class="part" data-p="2">
<rect x="232" y="164" width="12" height="8" fill="#9ca3af" stroke="#4b5563" stroke-width="2"/>
<g class="spin"><path d="M244 168 L262 152 M262 152 L268 156" stroke="#d1d5db" stroke-width="5" stroke-linecap="round"/><circle cx="244" cy="168" r="5" fill="#6b7280"/></g>
</g>
<g class="part" data-p="3">
<rect x="157" y="112" width="6" height="28" fill="#d1d5db"/>
<g class="twirl">
<circle cx="160" cy="58" r="8" fill="#f2c4a0" stroke="#c99b78" stroke-width="1.5"/>
<path d="M154 52 Q160 44 166 52" fill="#7c4a1e"/>
<path d="M156 66 H164 L166 82 H154 Z" fill="#f9a8d4" stroke="#be185d" stroke-width="1.5"/>
<path d="M156 70 L138 58 M164 70 L182 58" stroke="#f2c4a0" stroke-width="3" stroke-linecap="round"/>
<path d="M140 92 Q160 74 180 92 Q160 98 140 92 Z" fill="#fbcfe8" stroke="#be185d" stroke-width="1.5"/>
<path d="M156 92 L154 112 M164 92 L168 110" stroke="#f2c4a0" stroke-width="3" stroke-linecap="round"/>
<rect class="trim" x="155" y="80" width="10" height="3"/>
</g>
</g>`,
  },
  workshop: {
    name: 'Elf Workshop', viewBox: '0 0 320 250', parts: ['Workbench', 'Conveyor', 'Elf'], running: 'Toys on the way!',
    finale: { tune: 'wish', shout: ['Toys for everyone!', 900], fountain: { glyphs: ['🧸', '🪀', '🚂', '🪁', '🎁', '🤖', '🎈'], n: 40, at: [160, 120] } },
    svg: `${night(40)}
<g class="part" data-p="1">
<rect x="54" y="150" width="212" height="12" fill="#a16207" stroke="#713f12" stroke-width="2.5"/>
<path d="M66 162 V206 M254 162 V206 M66 186 H254" stroke="#713f12" stroke-width="6"/>
<rect x="76" y="136" width="20" height="14" fill="#9ca3af" stroke="#4b5563" stroke-width="2"/>
<rect class="trim" x="54" y="150" width="212" height="3"/>
</g>
<g class="part" data-p="2">
<rect x="40" y="120" width="190" height="12" rx="6" fill="#374151" stroke="#111827" stroke-width="2"/>
${[52, 92, 132, 172, 212].map(x => `<g class="spin"><circle cx="${x}" cy="126" r="5" fill="#9ca3af"/><path d="M${x - 4} 126 H${x + 4}" stroke="#374151" stroke-width="2"/></g>`).join('')}
<g class="belt-blocks"><rect x="50" y="106" width="14" height="14" fill="var(--c0)"/><rect x="110" y="108" width="12" height="12" fill="var(--c3)"/><circle cx="170" cy="113" r="7" fill="var(--c2)"/></g>
<path d="M44 132 V150 M226 132 V150" stroke="#4b5563" stroke-width="4"/>
</g>
<g class="part" data-p="3">
<path d="M238 150 L242 112 H266 L270 150 Z" fill="#16a34a" stroke="#14532d" stroke-width="2"/>
<rect class="trim" x="239" y="128" width="30" height="4"/>
<circle cx="254" cy="98" r="12" fill="#f2c4a0" stroke="#c99b78" stroke-width="1.5"/>
<path d="M240 94 L254 66 L268 94 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/><circle class="trim" cx="254" cy="66" r="4"/>
<path d="M240 98 L232 92 M268 98 L276 92" stroke="#f2c4a0" stroke-width="4" stroke-linecap="round"/>
<circle cx="250" cy="98" r="1.5" fill="#1f2937"/><circle cx="258" cy="98" r="1.5" fill="#1f2937"/>
<g class="hammer"><path d="M244 120 L222 110" stroke="#f2c4a0" stroke-width="4" stroke-linecap="round"/><rect x="214" y="102" width="12" height="8" fill="#6b7280"/></g>
</g>`,
  },
  candycane: {
    name: 'Candy Cane Striper', viewBox: '0 0 320 250', parts: ['Hopper', 'Striper wheel', 'Cane rack'], running: 'Stripes, stripes, stripes!',
    finale: { tune: 'deck', shout: ['Sweet stripes!', 900], fountain: { glyphs: ['🍬', '🍭'], n: 36, at: [160, 120] }, orbit: { glyphs: ['🍭'], n: 6, ms: 2200 } },
    svg: `${night(270)}
<g class="part" data-p="1">
<path d="M116 28 H204 L178 76 H142 Z" fill="#9ca3af" stroke="#4b5563" stroke-width="2.5"/>
<rect x="150" y="76" width="20" height="14" fill="#6b7280"/>
${[128, 146, 164, 182].map(x => `<rect x="${x}" y="32" width="12" height="8" rx="3" fill="#fff"/>`).join('')}
<rect class="trim" x="116" y="28" width="88" height="5"/>
</g>
<g class="part" data-p="2">
<g class="spin fast"><circle cx="160" cy="122" r="32" fill="#fff" stroke="#9ca3af" stroke-width="3"/>
${[0, 60, 120, 180, 240, 300].map(a => `<path d="M160 122 L${(160 + 32 * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(122 + 32 * Math.sin(a * Math.PI / 180)).toFixed(1)} A32 32 0 0 1 ${(160 + 32 * Math.cos((a + 30) * Math.PI / 180)).toFixed(1)} ${(122 + 32 * Math.sin((a + 30) * Math.PI / 180)).toFixed(1)} Z" fill="#dc2626"/>`).join('')}
<circle class="trim" cx="160" cy="122" r="7"/></g>
<rect x="118" y="152" width="84" height="10" fill="#4b5563"/>
</g>
<g class="part" data-p="3">
<rect x="60" y="164" width="200" height="6" fill="#a16207" stroke="#713f12" stroke-width="2"/>
<path d="M66 170 V210 M254 170 V210" stroke="#713f12" stroke-width="5"/>
${[78, 112, 146, 180, 214].map(x => cane(x, 170, 34)).join('')}
<rect class="trim" x="60" y="161" width="200" height="3"/>
</g>`,
  },
  cocoa: {
    name: 'Hot Cocoa Machine', viewBox: '0 0 320 250', parts: ['Pot', 'Tap', 'Giant mug'], running: 'Cocoa for everyone!',
    finale: { tune: 'bells', shout: ['Cocoa time!', 900], fountain: { kind: 'block', n: 44, at: [160, 150], every: 70 }, float: { glyphs: ['☕', '💨'], n: 10, at: [160, 140], ms: 1500 } },
    svg: `${night(270)}
<g class="part" data-p="1">
<g class="runonly"><circle class="puff" cx="146" cy="30" r="8" fill="#e2e8f0"/><circle class="puff p2" cx="160" cy="26" r="7" fill="#e2e8f0"/><circle class="puff p3" cx="174" cy="30" r="6" fill="#e2e8f0"/></g>
<path d="M116 50 H204 L198 104 Q160 116 122 104 Z" fill="#b45309" stroke="#78350f" stroke-width="2.5"/>
<rect class="trim" x="114" y="44" width="92" height="8" rx="3"/>
<path d="M116 64 Q100 70 112 84 M204 64 Q220 70 208 84" fill="none" stroke="#78350f" stroke-width="4"/>
<path d="M126 104 L120 130 M194 104 L200 130" stroke="#4b5563" stroke-width="4"/>
</g>
<g class="part" data-p="2">
<rect x="154" y="108" width="12" height="24" fill="#9ca3af" stroke="#4b5563" stroke-width="2"/>
<rect x="148" y="112" width="24" height="6" rx="3" fill="#dc2626"/>
<rect class="runonly drip" x="157" y="134" width="6" height="10" rx="3" fill="#7c2d12"/>
</g>
<g class="part" data-p="3">
<path d="M120 146 H200 L194 206 Q160 214 126 206 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5"/>
<path d="M200 158 Q226 162 220 180 Q214 194 196 190" fill="none" stroke="#7f1d1d" stroke-width="7"/>
<ellipse cx="160" cy="148" rx="40" ry="7" fill="#7c2d12"/>
<rect x="140" y="140" width="10" height="9" rx="2" fill="#fff"/><rect x="158" y="138" width="10" height="9" rx="2" fill="#fde2e4"/><rect x="174" y="141" width="9" height="8" rx="2" fill="#fff"/>
<rect class="trim" x="124" y="176" width="72" height="6"/>
</g>`,
  },
  nutcracker: {
    name: 'Nutcracker', viewBox: '0 0 320 250', parts: ['Soldier', 'Jaw lever', 'Drum'], running: 'Left, right, left!',
    finale: { tune: 'march', shout: ['Crack!', 800], fountain: { glyphs: ['🌰', '✨'], n: 28, at: [150, 96] }, bells: { at: [236, 176] } },
    svg: `${night(270)}
<g class="part" data-p="1">
<rect x="134" y="160" width="12" height="44" fill="#1f2937"/><rect x="154" y="160" width="12" height="44" fill="#1f2937"/>
<rect x="128" y="200" width="20" height="8" rx="3" fill="#111827"/><rect x="152" y="200" width="20" height="8" rx="3" fill="#111827"/>
<rect x="128" y="104" width="44" height="60" rx="6" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5"/>
<rect class="trim" x="128" y="142" width="44" height="6"/>
<path d="M128 112 L114 150 M172 112 L186 150" stroke="#dc2626" stroke-width="10" stroke-linecap="round"/>
<rect x="136" y="70" width="28" height="30" rx="4" fill="#f2c4a0" stroke="#c99b78" stroke-width="1.5"/>
<rect x="132" y="30" width="36" height="42" rx="4" fill="#1f2937" stroke="#111827" stroke-width="2"/>
<rect class="trim" x="132" y="62" width="36" height="5"/><circle class="trim" cx="150" cy="44" r="5"/>
<circle cx="144" cy="80" r="2.2" fill="#1f2937"/><circle cx="156" cy="80" r="2.2" fill="#1f2937"/>
</g>
<g class="part" data-p="2">
<g class="chomp"><rect x="138" y="92" width="24" height="10" rx="2" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/></g>
<path d="M138 88 Q150 94 162 88" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
<path d="M172 120 L194 110" stroke="#9ca3af" stroke-width="4" stroke-linecap="round"/>
</g>
<g class="part" data-p="3">
<rect x="212" y="160" width="48" height="36" rx="6" fill="#2563eb" stroke="#1e3a8a" stroke-width="2.5"/>
<path d="M212 166 L236 190 L260 166" fill="none" stroke="#fde68a" stroke-width="2"/>
<rect class="trim" x="210" y="158" width="52" height="5"/><rect class="trim" x="210" y="192" width="52" height="5"/>
<g class="hammer"><path d="M204 140 L226 160 M268 140 L246 160" stroke="#a16207" stroke-width="4" stroke-linecap="round"/></g>
</g>`,
  },
  jack: {
    name: 'Jack-in-the-Box', viewBox: '0 0 320 250', parts: ['Box', 'Crank', 'Jack'], running: 'Pop!',
    finale: { tune: 'weasel', shout: ['Surprise!', 1700], fly: { sel: '.jack', path: 'rise', trail: ['#f472b6', '#60a5fa', '#ffd34d', '#4ade80'], ms: 1600, dur: 3400 }, rain: { kind: 'block', n: 50, ms: 1800, every: 60 } },
    svg: `${night(50)}
<g class="part" data-p="1">
<path d="M110 130 L130 116 H230 L210 130 Z" fill="#fbbf24" stroke="#92400e" stroke-width="2.5"/>
<rect x="110" y="130" width="100" height="78" fill="#2563eb" stroke="#1e3a8a" stroke-width="2.5"/>
<path d="M210 130 L230 116 V194 L210 208 Z" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="2.5"/>
<polygon class="trim" points="160,152 165,164 178,164 168,172 172,185 160,177 148,185 152,172 142,164 155,164"/>
</g>
<g class="part" data-p="2">
<rect x="228" y="158" width="10" height="8" fill="#9ca3af"/>
<g class="spin"><path d="M238 162 L256 148 M256 148 L262 152" stroke="#d1d5db" stroke-width="5" stroke-linecap="round"/><circle cx="238" cy="162" r="5" fill="#6b7280"/></g>
</g>
<g class="part" data-p="3">
<g class="jack">
<path d="M160 128 L148 120 L172 112 L148 104 L172 96 L160 88" fill="none" stroke="#9ca3af" stroke-width="4"/>
<circle cx="160" cy="70" r="18" fill="#fde7d6" stroke="#c99b78" stroke-width="2"/>
<circle cx="160" cy="74" r="5" fill="#ef4444"/><circle cx="153" cy="66" r="2" fill="#1f2937"/><circle cx="167" cy="66" r="2" fill="#1f2937"/>
<path d="M152 80 Q160 86 168 80" fill="none" stroke="#be123c" stroke-width="2"/>
<path d="M142 58 L132 32 L150 52 L160 26 L170 52 L188 32 L178 58 Z" fill="#a855f7" stroke="#581c87" stroke-width="2"/>
<circle class="trim" cx="132" cy="32" r="4"/><circle class="trim" cx="160" cy="26" r="4"/><circle class="trim" cx="188" cy="32" r="4"/>
</g>
</g>`,
  },
  lights: {
    name: 'Light-up House', viewBox: '0 0 320 250', parts: ['House', 'Roof lights', 'Light-up deer'], running: 'What a glow!',
    finale: { tune: 'deck', shout: ['Light show!', 900], rain: { glyphs: ['✨', '⭐', '💡'], n: 30, ms: 900 }, orbit: { glyphs: ['💡'], n: 8, at: [160, 100], ms: 2000 } },
    svg: `${night(50)}
<g class="part" data-p="1">
<rect x="96" y="110" width="128" height="96" fill="#fef3c7" stroke="#92400e" stroke-width="2.5"/>
<path d="M84 114 L160 60 L236 114 Z" fill="#7f1d1d" stroke="#450a0a" stroke-width="2.5" stroke-linejoin="round"/>
<rect x="148" y="160" width="24" height="46" fill="#166534" stroke="#14532d" stroke-width="2"/>
<rect class="win" x="108" y="128" width="26" height="22" fill="#3b2412" stroke="#92400e" stroke-width="2"/>
<rect class="win" x="186" y="128" width="26" height="22" fill="#3b2412" stroke="#92400e" stroke-width="2"/>
<circle class="trim" cx="160" cy="146" r="7"/>
</g>
<g class="part" data-p="2">
<path d="M84 114 L160 60 L236 114" fill="none" stroke="#1f2937" stroke-width="1.5"/>
${Array.from({ length: 11 }, (_, i) => { const t = i / 10; return [84 + 76 * t, 114 - 54 * t]; }).concat(Array.from({ length: 10 }, (_, i) => { const t = (i + 1) / 10; return [160 + 76 * t, 60 + 54 * t]; })).map(([x, y], i) => `<circle class="bulb k${i % 4}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6"/>`).join('')}
</g>
<g class="part" data-p="3">
${[[40, 188, 1], [262, 188, -1]].map(([x, y, d]) => `<g class="glowline" transform="translate(${x} ${y}) scale(${d} 1)"><path d="M-14 0 V-18 H12 V0 M-14 -18 Q-18 -26 -10 -26 M12 -18 L16 -34 M16 -34 l-6 -8 m6 8 l6 -8 M16 -34 L22 -30" fill="none" stroke="#fef9c3" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')}
</g>`,
  },
  stable: {
    name: 'Reindeer Stable', viewBox: '0 0 320 250', parts: ['Stable', 'Hay bales', 'Red-nosed reindeer'], running: 'Ready to fly!',
    finale: { tune: 'bells', shout: ['Up, up and away!', 900], fly: { sel: '.part[data-p="3"]', path: 'loop', trail: ['#ef4444', '#f87171', '#ffd34d'], dur: 4800 } },
    svg: `${night(270)}
<g class="part" data-p="1">
<path d="M40 208 V110 L110 70 L180 110 V208 Z" fill="#92400e" stroke="#451a03" stroke-width="2.5"/>
<path d="M30 114 L110 64 L190 114" fill="none" stroke="#f8fafc" stroke-width="8" stroke-linecap="round"/>
<rect x="76" y="140" width="68" height="68" fill="#451a03"/>
<path d="M76 140 L144 208 M144 140 L76 208" stroke="#78350f" stroke-width="4"/>
<circle class="trim" cx="110" cy="104" r="8"/>
</g>
<g class="part" data-p="2">
<rect x="190" y="184" width="44" height="24" rx="3" fill="#eab308" stroke="#a16207" stroke-width="2"/>
<rect x="238" y="184" width="44" height="24" rx="3" fill="#eab308" stroke="#a16207" stroke-width="2"/>
<rect x="214" y="160" width="44" height="24" rx="3" fill="#facc15" stroke="#a16207" stroke-width="2"/>
<path d="M190 196 H282 M214 172 H258" stroke="#a16207" stroke-width="2"/>
<rect class="trim" x="232" y="160" width="6" height="24"/>
</g>
<g class="part" data-p="3">
${reindeer(230, 140, true)}
</g>`,
  },
  rink: {
    name: 'Ice Rink', viewBox: '0 0 320 250', parts: ['Rink', 'Lamp posts', 'Skater'], running: 'Round she goes!',
    finale: { tune: 'skate', shout: ['Twirl!', 1000], fly: { sel: '.skater', path: 'loop', trail: ['#e0f2fe', '#bae6fd', '#ffffff'], dur: 4800 }, orbit: { glyphs: ['❄️'], n: 8, ms: 2600 } },
    svg: `${night(50)}
<g class="part" data-p="1">
<ellipse cx="160" cy="188" rx="136" ry="26" fill="#bfdbfe" stroke="#60a5fa" stroke-width="3"/>
<path d="M60 186 Q120 176 170 186 M150 196 Q200 186 250 194" fill="none" stroke="#fff" stroke-width="2" opacity="0.7"/>
<ellipse class="trim runner" cx="160" cy="188" rx="136" ry="26" stroke-width="3"/>
</g>
<g class="part" data-p="2">
${[36, 284].map(x => `<rect x="${x - 3}" y="96" width="6" height="96" fill="#1f2937"/><rect x="${x - 10}" y="84" width="20" height="16" rx="3" fill="#111827"/><rect class="win" x="${x - 6}" y="87" width="12" height="10" fill="#3b2412"/><rect class="trim" x="${x - 12}" y="82" width="24" height="4" rx="2"/>`).join('')}
</g>
<g class="part" data-p="3">
<g class="skater glide">
<circle cx="160" cy="112" r="9" fill="#f2c4a0" stroke="#c99b78" stroke-width="1.5"/>
<path d="M151 108 Q160 96 169 108" fill="#dc2626"/>
<path d="M152 122 H168 L172 150 H148 Z" fill="#7c3aed" stroke="#4c1d95" stroke-width="2"/>
<path d="M152 126 L136 118 M168 126 L186 112" stroke="#7c3aed" stroke-width="5" stroke-linecap="round"/>
<path d="M154 150 L150 172 M166 150 L176 168" stroke="#1f2937" stroke-width="5" stroke-linecap="round"/>
<path d="M142 174 H158 M170 172 L186 166" stroke="#d1d5db" stroke-width="3" stroke-linecap="round"/>
<rect class="trim" x="152" y="120" width="16" height="4"/>
</g>
</g>`,
  },
  oven: {
    name: 'Cookie Oven', viewBox: '0 0 320 250', parts: ['Oven', 'Cookie tray', 'Star cutter'], running: 'Something smells good!',
    finale: { tune: 'housetop', shout: ['Fresh cookies!', 900], fountain: { glyphs: ['🍪', '🍪', '🍪', '⭐'], n: 40, at: [150, 140] } },
    svg: `${night(270)}
<g class="part" data-p="1">
<rect x="70" y="76" width="160" height="132" rx="8" fill="#e5e7eb" stroke="#6b7280" stroke-width="2.5"/>
<rect x="84" y="104" width="132" height="76" rx="6" fill="#1f2937" stroke="#4b5563" stroke-width="2.5"/>
<rect class="win" x="94" y="114" width="112" height="56" rx="4" fill="#3b2412"/>
<rect class="trim" x="96" y="186" width="108" height="8" rx="4"/>
${[100, 130, 170, 200].map(x => `<circle cx="${x}" cy="90" r="5" fill="#374151"/>`).join('')}
</g>
<g class="part" data-p="2">
<rect x="98" y="150" width="104" height="8" rx="2" fill="#9ca3af"/>
${[112, 136, 160, 184].map((x, i) => `<circle cx="${x}" cy="144" r="9" fill="#c2803d" stroke="#7c4a1e" stroke-width="1.5"/><circle cx="${x - 3}" cy="142" r="1.5" fill="#3b2412"/><circle cx="${x + 3}" cy="146" r="1.5" fill="#3b2412"/>`).join('')}
</g>
<g class="part" data-p="3">
<rect x="236" y="196" width="70" height="10" fill="#a16207"/>
<polygon class="trim" points="270,160 276,174 291,174 279,183 284,197 270,189 256,197 261,183 249,174 264,174" stroke="#92400e" stroke-width="2"/>
</g>`,
  },
  wreath: {
    name: 'Wreath and Bells', viewBox: '0 0 320 250', parts: ['Wreath', 'Bow', 'Bells'], running: 'Ring-a-ling!',
    finale: { tune: 'bells', shout: ['Ring-a-ling!', 900], bells: { at: [160, 150] }, rain: { glyphs: ['🔔', '✨'], n: 22, ms: 1200 } },
    svg: `${night(270)}
<g class="part" data-p="1">
<circle cx="160" cy="110" r="54" fill="none" stroke="#166534" stroke-width="26"/>
${Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return `<circle cx="${(160 + Math.cos(a) * 54).toFixed(1)}" cy="${(110 + Math.sin(a) * 54).toFixed(1)}" r="9" fill="${i % 2 ? '#15803d' : '#22c55e'}"/>`; }).join('')}
${Array.from({ length: 6 }, (_, i) => { const a = i / 6 * Math.PI * 2 + 0.3; return `<circle class="trim" cx="${(160 + Math.cos(a) * 58).toFixed(1)}" cy="${(110 + Math.sin(a) * 58).toFixed(1)}" r="4"/>`; }).join('')}
</g>
<g class="part" data-p="2">
<path d="M160 164 L130 150 L132 178 Z M160 164 L190 150 L188 178 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>
<path d="M156 168 L140 200 M164 168 L180 200" stroke="#dc2626" stroke-width="7" stroke-linecap="round"/>
<circle class="trim" cx="160" cy="164" r="7"/>
</g>
<g class="part" data-p="3">
<g class="sway">
<path d="M160 72 V90" stroke="#dc2626" stroke-width="3"/>
<path class="trim" d="M142 120 Q142 92 152 90 L168 90 Q178 92 178 120 Z" stroke="#a16207" stroke-width="2"/>
<circle cx="160" cy="122" r="4" fill="#a16207"/>
</g>
</g>`,
  },
  fireplace: {
    name: 'Fireplace', viewBox: '0 0 320 250', parts: ['Hearth', 'Fire', 'Stockings'], running: 'Warm and cozy!',
    finale: { tune: 'silent', shout: ['Cozy!', 900], embers: { at: [160, 176] }, rain: { kind: 'gift', n: 14, ms: 2000 } },
    svg: `${night(50)}
<g class="part" data-p="1">
<rect x="66" y="80" width="188" height="128" fill="#b91c1c" stroke="#7f1d1d" stroke-width="2.5"/>
${Array.from({ length: 7 }, (_, r) => `<path d="M66 ${96 + r * 16} H254" stroke="#7f1d1d" stroke-width="1.5"/>`).join('')}
<rect x="56" y="72" width="208" height="12" rx="3" fill="#78350f" stroke="#451a03" stroke-width="2"/>
<path d="M106 208 V146 Q160 116 214 146 V208 Z" fill="#111827"/>
<rect class="trim" x="56" y="70" width="208" height="4"/>
</g>
<g class="part" data-p="2">
<rect x="132" y="194" width="56" height="8" rx="4" fill="#78350f" transform="rotate(-6 160 198)"/>
<rect x="132" y="194" width="56" height="8" rx="4" fill="#92400e" transform="rotate(8 160 198)"/>
${flame}
</g>
<g class="part" data-p="3">
${[[92, 'var(--c0)'], [142, 'var(--c2)'], [192, 'var(--c3)']].map(([x, c]) => `<g class="sway"><path d="M${x} 84 V112 L${x - 4} 124 Q${x} 132 ${x + 16} 124 L${x + 18} 112 V84 Z" fill="${c}" stroke="rgba(0,0,0,0.35)" stroke-width="2"/><rect class="trim" x="${x - 2}" y="84" width="22" height="8" rx="2"/></g>`).join('')}
</g>`,
  },
  mail: {
    name: 'Letters to Santa', viewBox: '0 0 320 250', parts: ['Mailbox', 'Sorter', 'Mail chute'], running: 'Off to the North Pole!',
    finale: { tune: 'wish', shout: ['Dear Santa...', 900], orbit: { glyphs: ['✉️'], n: 10, ms: 1200 }, rain: { glyphs: ['💌', '✉️'], n: 22, ms: 2200 } },
    svg: `${night(270)}
<g class="part" data-p="1">
<rect x="62" y="150" width="8" height="58" fill="#4b5563"/>
<path d="M40 150 V124 Q40 104 66 104 Q92 104 92 124 V150 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5"/>
<rect x="56" y="118" width="20" height="4" rx="2" fill="#111827"/>
<path class="trim" d="M92 120 H100 V102 H112 V112 H100" stroke="#a16207" stroke-width="1.5"/>
</g>
<g class="part" data-p="2">
<rect x="124" y="70" width="96" height="80" fill="#a16207" stroke="#713f12" stroke-width="2.5"/>
${[0, 1, 2].flatMap(r => [0, 1, 2].map(c => `<rect x="${130 + c * 30}" y="${76 + r * 24}" width="24" height="18" fill="#451a03"/><rect x="${133 + c * 30}" y="${84 + r * 24}" width="18" height="9" fill="#fff" stroke="#cbd5e1"/>`)).join('')}
<rect class="trim" x="124" y="66" width="96" height="5"/>
</g>
<g class="part" data-p="3">
<path d="M220 110 Q262 110 262 150 V170" fill="none" stroke="#9ca3af" stroke-width="14"/>
<path d="M236 206 Q228 172 262 170 Q296 172 288 206 Z" fill="#b45309" stroke="#78350f" stroke-width="2.5"/>
<rect class="trim" x="246" y="176" width="32" height="5" rx="2"/>
<g class="runonly belt-blocks"><rect x="236" y="104" width="12" height="8" fill="#fff" stroke="#cbd5e1"/></g>
</g>`,
  },
  carousel: {
    name: 'Christmas Carousel', viewBox: '0 0 320 250', parts: ['Platform', 'Canopy', 'Horses'], running: 'Round and round!',
    finale: { tune: 'skate', shout: ['Round and round!', 900], orbit: { glyphs: ['🎠'], n: 8, ms: 1000, dur: 5200 }, rain: { glyphs: ['✨', '⭐'], n: 24, ms: 1600 } },
    svg: `${night(270)}
<g class="part" data-p="1">
<ellipse cx="160" cy="196" rx="120" ry="14" fill="#7f1d1d" stroke="#450a0a" stroke-width="2.5"/>
<ellipse cx="160" cy="190" rx="120" ry="14" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5"/>
<rect x="156" y="60" width="8" height="130" fill="#f5c542"/>
<ellipse class="trim runner" cx="160" cy="190" rx="120" ry="14" stroke-width="3"/>
</g>
<g class="part" data-p="2">
<path d="M40 76 L160 24 L280 76 Z" fill="#fff" stroke="#9ca3af" stroke-width="2"/>
${[0, 1, 2, 3, 4].map(i => `<path d="M160 24 L${40 + i * 60} 76 L${70 + i * 60} 76 Z" fill="#dc2626"/>`).join('')}
<path d="M40 76 Q70 90 100 76 Q130 90 160 76 Q190 90 220 76 Q250 90 280 76" fill="#fff" stroke="#9ca3af" stroke-width="2"/>
<path d="M160 24 V8" stroke="#a16207" stroke-width="2"/><path d="M160 8 L176 12 L160 16 Z" fill="#16a34a"/>
${[50, 80, 110, 140, 180, 210, 240, 270].map((x, i) => `<circle class="bulb k${i % 4}" cx="${x}" cy="82" r="3.4"/>`).join('')}
<rect class="trim" x="40" y="74" width="240" height="4"/>
</g>
<g class="part" data-p="3">
${horse(96, 146, '#f8fafc')}${horse(160, 132, '#fde68a')}${horse(224, 146, '#fecaca')}
</g>`,
  },
  cannon: {
    name: 'Snow Cannon', viewBox: '0 0 320 250', parts: ['Tank', 'Cannon', 'Penguin'], running: 'Snow day!',
    finale: { tune: 'bells', shout: ['Snow day!', 900], blizzard: { ms: 300 }, fly: { sel: '.part[data-p="3"]', path: 'cross', trail: ['#e0f2fe', '#ffffff'], ms: 1200 }, fountain: { glyphs: ['❄️'], n: 30, at: [200, 80] } },
    svg: `${night(50)}
<g class="part" data-p="1">
<rect x="50" y="146" width="110" height="46" rx="20" fill="#2563eb" stroke="#1e3a8a" stroke-width="2.5"/>
<path d="M105 158 V182 M93 164 L117 176 M117 164 L93 176" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
<rect class="trim" x="50" y="164" width="18" height="10"/>
${wheel(76, 196, 10)}${wheel(134, 196, 10)}
</g>
<g class="part" data-p="2">
<path d="M140 150 L206 88" stroke="#6b7280" stroke-width="20" stroke-linecap="round"/>
<path d="M140 150 L206 88" stroke="#9ca3af" stroke-width="12" stroke-linecap="round"/>
<rect class="trim" x="196" y="78" width="18" height="18" rx="4" transform="rotate(-43 205 87)"/>
<g class="runonly">${[[222, 70], [236, 58], [216, 52], [244, 44], [230, 36]].map(([x, y], i) => `<circle class="puff p${(i % 3) + 1}" cx="${x}" cy="${y}" r="${4 + (i % 3)}" fill="#fff"/>`).join('')}</g>
</g>
<g class="part" data-p="3">
<g class="bob">
<ellipse cx="250" cy="176" rx="20" ry="28" fill="#1f2937"/>
<ellipse cx="250" cy="182" rx="13" ry="20" fill="#f8fafc"/>
<circle cx="250" cy="144" r="13" fill="#1f2937"/>
<circle cx="245" cy="142" r="2.5" fill="#fff"/><circle cx="255" cy="142" r="2.5" fill="#fff"/>
<path d="M246 149 L250 156 L254 149 Z" fill="#f97316"/>
<path d="M240 204 h8 M252 204 h8" stroke="#f97316" stroke-width="4" stroke-linecap="round"/>
<rect class="trim" x="238" y="154" width="24" height="5" rx="2"/>
</g>
</g>`,
  },
  wrapper: {
    name: 'Present Wrapper', viewBox: '0 0 320 250', parts: ['Box press', 'Wrapping roll', 'Bow maker'], running: 'Wrapping like crazy!',
    finale: { tune: 'wish', shout: ['All wrapped!', 900], fountain: { kind: 'gift', n: 44, at: [190, 160], every: 70 } },
    svg: `${night(50)}
<g class="part" data-p="1">
<rect x="30" y="96" width="90" height="110" rx="6" fill="#6b7280" stroke="#374151" stroke-width="2.5"/>
<rect x="66" y="76" width="18" height="20" fill="#4b5563"/>
<g class="rod"><rect x="70" y="96" width="10" height="44" fill="#9ca3af"/><rect x="56" y="140" width="38" height="8" fill="#d1d5db"/></g>
<rect x="56" y="166" width="38" height="24" fill="#a16207"/>
<rect class="trim" x="30" y="100" width="90" height="5"/>
</g>
<g class="part" data-p="2">
<rect x="120" y="178" width="170" height="10" rx="5" fill="#374151"/>
<rect x="150" y="64" width="80" height="40" rx="20" fill="#dc2626" stroke="#7f1d1d" stroke-width="2.5"/>
<path d="M164 64 V104 M182 64 V104 M200 64 V104 M218 64 V104" stroke="#fde68a" stroke-width="4"/>
<path d="M190 104 L176 178 H204 Z" fill="#dc2626" opacity="0.85"/>
<rect class="trim" x="186" y="78" width="8" height="12"/>
</g>
<g class="part" data-p="3">
<path d="M290 60 V120 L264 140" stroke="#6b7280" stroke-width="8" stroke-linecap="round" fill="none"/>
<path d="M264 140 L250 132 L252 150 Z M264 140 L278 132 L276 150 Z" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>
<rect x="240" y="152" width="28" height="26" fill="var(--c2)" stroke="#14532d" stroke-width="2"/><rect class="trim" x="251" y="152" width="6" height="26"/>
<rect x="210" y="160" width="22" height="18" fill="var(--c4)" stroke="#581c87" stroke-width="2"/><rect class="trim" x="210" y="166" width="22" height="5"/>
</g>`,
  },
  cuckoo: {
    name: 'Cuckoo Clock', viewBox: '0 0 320 250', parts: ['Clock case', 'Pendulum', 'Cuckoo'], running: 'Cuckoo! Cuckoo!',
    finale: { tune: 'cuckoo', shout: ['Cuckoo!', 700], fly: { sel: '.bird', path: 'loop', trail: ['#ffd34d', '#fde68a', '#ffffff'], ms: 500, dur: 4600 }, float: { glyphs: ['🪶', '✨'], n: 16, ms: 1400 } },
    svg: `${night(270)}
<g class="part" data-p="1">
<path d="M92 66 L160 18 L228 66 Z" fill="#14532d" stroke="#052e16" stroke-width="2.5"/>
<rect x="104" y="64" width="112" height="100" fill="#92400e" stroke="#451a03" stroke-width="2.5"/>
<circle cx="160" cy="124" r="28" fill="#fef3c7" stroke="#451a03" stroke-width="2.5"/>
${Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return `<circle cx="${(160 + Math.cos(a) * 22).toFixed(1)}" cy="${(124 + Math.sin(a) * 22).toFixed(1)}" r="1.6" fill="#451a03"/>`; }).join('')}
<g class="spin slow"><path d="M160 124 V106" stroke="#111827" stroke-width="3" stroke-linecap="round"/></g>
<path d="M160 124 H174" stroke="#111827" stroke-width="3" stroke-linecap="round"/>
<rect x="148" y="70" width="24" height="22" fill="#451a03"/>
<rect class="trim" x="104" y="64" width="112" height="5"/>
</g>
<g class="part" data-p="2">
<g class="sway"><path d="M160 164 V204" stroke="#a16207" stroke-width="3"/><circle class="trim" cx="160" cy="208" r="10" stroke="#a16207" stroke-width="2"/></g>
<path d="M128 164 V196 M192 164 V188" stroke="#a16207" stroke-width="2"/>
<ellipse cx="128" cy="204" rx="6" ry="10" fill="#78350f"/><ellipse cx="192" cy="196" rx="6" ry="10" fill="#78350f"/>
</g>
<g class="part" data-p="3">
<g class="bird peek">
<ellipse cx="160" cy="82" rx="12" ry="8" fill="#fbbf24" stroke="#92400e" stroke-width="1.5"/>
<circle cx="170" cy="76" r="6" fill="#fbbf24" stroke="#92400e" stroke-width="1.5"/>
<path d="M175 76 L183 78 L175 80 Z" fill="#f97316"/><circle cx="171" cy="75" r="1.4" fill="#111827"/>
<path d="M150 82 L142 76 L148 86 Z" fill="#92400e"/>
<path class="trim" d="M156 80 Q160 74 166 82 Q160 86 156 80 Z"/>
</g>
</g>`,
  },
  observatory: {
    name: 'Northern Lights Observatory', viewBox: '0 0 320 250', parts: ['Dome', 'Telescope', 'Northern lights'], running: 'Look up!',
    finale: { tune: 'tannenbaum', shout: ['Wow!', 1000], aurora: true, float: { glyphs: ['⭐', '🌟', '✨'], n: 26 } },
    svg: `<defs><linearGradient id="aur1-ID" x1="0" x2="1"><stop offset="0" stop-color="#22d3a0" stop-opacity="0"/><stop offset="0.5" stop-color="#4ade80"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/></linearGradient></defs>
${night(40)}
<g class="part" data-p="3">
<g class="wave"><path d="M0 70 Q60 30 120 64 T240 50 T320 60 V96 Q260 84 200 96 T80 92 T0 104 Z" fill="url(#aur1-ID)" opacity="0.6"/>
<path d="M0 40 Q80 10 160 40 T320 30 V54 Q240 44 160 62 T0 60 Z" fill="url(#aur1-ID)" opacity="0.35"/></g>
</g>
<g class="part" data-p="1">
<rect x="112" y="150" width="96" height="58" fill="#e5e7eb" stroke="#6b7280" stroke-width="2.5"/>
<path d="M108 152 Q108 100 160 100 Q212 100 212 152 Z" fill="#cbd5e1" stroke="#6b7280" stroke-width="2.5"/>
<rect x="148" y="176" width="24" height="32" fill="#374151"/>
<rect class="trim" x="108" y="148" width="104" height="5"/>
</g>
<g class="part" data-p="2">
<path d="M152 104 L160 100 L168 104 V140 H152 Z" fill="#1f2937"/>
<path d="M160 120 L206 70" stroke="#9ca3af" stroke-width="12" stroke-linecap="round"/>
<path d="M200 76 L212 62" stroke="#6b7280" stroke-width="16" stroke-linecap="round"/>
<rect class="trim" x="176" y="94" width="10" height="10" transform="rotate(-48 181 99)"/>
</g>`,
  },
};
Object.assign(MACHINES, ADVENT);
