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
