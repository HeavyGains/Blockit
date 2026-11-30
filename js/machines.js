// Quest machines: each chapter builds one, a part per won level.
// A machine is an SVG drawing whose parts are <g class="part" data-p="N">,
// N = the level number (1-10) that installs it. Parts not built yet show as
// a dashed blueprint; when every part is in, the machine runs (CSS: .on).
// Trim (class "trim") is gold, silver or the plain color by the level's stars.
// "ID" in the drawing is swapped for a unique id each time it's drawn.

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
};
