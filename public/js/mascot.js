// Mascot: the pink axolotl, in the site's soft style (rounded shapes, purple-pink gradients).
// Artwork by ChatGPT (inline SVG). Every part carries a `part-*` class so CSS can animate it:
// float + shadow, breathing, head tilt, gills, blinking, eyes that follow the cursor, tail wag,
// a waving arm, twinkling amethyst, rising bubbles, and a happy jump with hearts on click.
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let uid = 0;
const instances = new Set();

const SVG_SOURCE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 225">
  <defs>
    <linearGradient id="gBody" x2=".25" y2="1">
      <stop stop-color="#FFD3E8"/><stop offset="1" stop-color="#FF8FC6"/>
    </linearGradient>
    <linearGradient id="gGill" x2=".2" y2="1">
      <stop stop-color="#FF7AB8"/><stop offset="1" stop-color="#FF3D97"/>
    </linearGradient>
    <linearGradient id="gTail" x2="1" y2=".15">
      <stop stop-color="#FFB6DC" stop-opacity=".93"/>
      <stop offset="1" stop-color="#C58BFF" stop-opacity=".66"/>
    </linearGradient>
    <linearGradient id="gBelly" x2=".15" y2="1">
      <stop stop-color="#FFF4FA"/><stop offset="1" stop-color="#FFC9E1"/>
    </linearGradient>
    <linearGradient id="gGem" x2=".72" y2="1">
      <stop stop-color="#ECD0FF"/><stop offset="1" stop-color="#9A4FE8"/>
    </linearGradient>
    <radialGradient id="gBlush">
      <stop stop-color="#FF5AA8" stop-opacity=".82"/>
      <stop offset="1" stop-color="#FF5AA8" stop-opacity=".08"/>
    </radialGradient>
    <linearGradient id="gCrown" x2="0" y2="1">
      <stop stop-color="#FFE9A6"/><stop offset="1" stop-color="#F0B429"/>
    </linearGradient>
  </defs>

  <!-- Ground shadow -->
  <g class="part-shadow">
    <ellipse cx="120" cy="202" rx="65" ry="8" fill="#673C83" opacity=".13"/>
    <ellipse cx="120" cy="202" rx="44" ry="4" fill="#673C83" opacity=".07"/>
  </g>

  <g class="part-axolotl">
    <!-- Translucent fin -->
    <g class="part-tail">
      <path fill="url(#gTail)" d="M151 170C166 168 174 162 179 149C185 132 203 134 218 120C222 116 227 118 227 125C227 147 214 173 193 184C178 192 161 191 149 185Z"/>
      <path fill="none" stroke="#FFF0FB" stroke-opacity=".68" stroke-width="2.4"
            stroke-linecap="round" d="M174 177C196 172 210 154 218 135"/>
    </g>

    <!-- Gills behind the head -->
    <g fill="url(#gGill)" stroke="#FFD3E8" stroke-opacity=".79" stroke-width="2.6" stroke-linecap="round">
      <g class="part-gill-left-1">
        <path stroke="none" d="M66 85C53 84 38 76 32 64C25 52 27 43 31 44C45 46 61 58 69 74C72 80 70 84 66 85Z"/>
        <path fill="none" d="M59 74Q47 65 37 54"/>
      </g>
      <g class="part-gill-left-2">
        <path stroke="none" d="M60 100C45 104 26 100 16 91C10 86 10 81 17 79C31 74 50 79 62 89C67 93 66 98 60 100Z"/>
        <path fill="none" d="M54 93Q37 87 22 86"/>
      </g>
      <g class="part-gill-left-3">
        <path stroke="none" d="M65 112C56 125 41 133 25 131C19 130 17 127 21 122C30 111 46 105 61 105C66 105 68 108 65 112Z"/>
        <path fill="none" d="M55 112Q40 117 30 124"/>
      </g>
      <g class="part-gill-right-1">
        <path stroke="none" d="M174 85C187 84 202 76 208 64C215 52 213 43 209 44C195 46 179 58 171 74C168 80 170 84 174 85Z"/>
        <path fill="none" d="M181 74Q193 65 203 54"/>
      </g>
      <g class="part-gill-right-2">
        <path stroke="none" d="M180 100C195 104 214 100 224 91C230 86 230 81 223 79C209 74 190 79 178 89C173 93 174 98 180 100Z"/>
        <path fill="none" d="M186 93Q203 87 218 86"/>
      </g>
      <g class="part-gill-right-3">
        <path stroke="none" d="M175 112C184 125 199 133 215 131C221 130 223 127 219 122C210 111 194 105 179 105C174 105 172 108 175 112Z"/>
        <path fill="none" d="M185 112Q200 117 210 124"/>
      </g>
    </g>

    <!-- Torso, belly and feet -->
    <g class="part-body">
      <path fill="url(#gBody)" d="M75 156C75 129 93 118 120 118C147 118 165 129 165 156C165 166 161 176 156 182C166 183 169 191 164 196C159 201 143 200 137 193C126 197 114 197 103 193C97 200 81 201 76 196C71 191 74 183 84 182C79 176 75 166 75 156Z"/>
      <path fill="url(#gBelly)" d="M88 160C88 145 103 139 120 139C137 139 152 145 152 160C152 178 139 190 120 190C101 190 88 178 88 160Z"/>
      <path fill="none" stroke="#DD589C" stroke-width="1.6" stroke-opacity=".37"
            stroke-linecap="round" d="M82 192L83 195M89 193L90 196M151 193L150 196M158 192L157 195"/>
    </g>

    <!-- Amethyst and arms -->
    <g class="part-amethyst" fill="url(#gGem)" stroke="#8C3FE0"
       stroke-width="1.45" stroke-linejoin="round">
      <path d="M104 176L91 153L92 144L103 146L116 168L116 179Z"/>
      <path d="M126 171L137 148L148 143L151 154L139 177L128 181Z"/>
      <path d="M109 176L107 145L119 134L131 144L130 176L120 184Z"/>
      <path fill="#FFF" fill-opacity=".46" stroke="none" d="M93 146L102 148L106 154L96 152ZM138 149L147 145L143 154L134 159ZM109 145L119 136L129 144L119 150Z"/>
      <path fill="#ECD0FF" stroke="none" d="M109 147L118 152V181L111 175Z"/>
      <path fill="#8C3FE0" fill-opacity=".35" stroke="none" d="M120 152L130 146L129 176L120 182ZM145 155L149 154L138 176L134 177Z"/>
      <path fill="#FFF" fill-opacity=".8" stroke="none" d="M112 149L114 150L115 164L113 162Z"/>
    </g>
    <g class="part-arm-left">
      <path fill="url(#gBody)" stroke="#F385BB" stroke-width="1"
            d="M80 143C86 140 89 146 92 152C95 157 99 159 103 161C108 164 106 171 100 172C92 173 83 168 79 161C75 155 75 146 80 143Z"/>
      <path fill="none" stroke="#DD589C" stroke-opacity=".46" stroke-width="1.4"
            stroke-linecap="round" d="M98 164L101 167"/>
    </g>
    <g class="part-arm-right">
      <path fill="url(#gBody)" stroke="#F385BB" stroke-width="1"
            d="M160 143C154 140 151 146 148 152C145 157 141 159 137 161C132 164 134 171 140 172C148 173 157 168 161 161C165 155 165 146 160 143Z"/>
      <path fill="none" stroke="#DD589C" stroke-opacity=".46" stroke-width="1.4"
            stroke-linecap="round" d="M142 164L139 167"/>
    </g>

    <!-- Sparkles (outer <g> positions, inner <g> animates) -->
    <g fill="#FFF">
      <g transform="translate(96 138)">
        <g class="part-sparkle-1">
          <path d="M0 -4.5Q.7 -.7 4.5 0Q.7 .7 0 4.5Q-.7 .7 -4.5 0Q-.7 -.7 0 -4.5Z"/>
        </g>
      </g>
      <g transform="translate(139 139)">
        <g class="part-sparkle-2">
          <path d="M0 -3.5Q.55 -.55 3.5 0Q.55 .55 0 3.5Q-.55 .55 -3.5 0Q-.55 -.55 0 -3.5Z"/>
        </g>
      </g>
      <g transform="translate(128 173)">
        <g class="part-sparkle-3">
          <path d="M0 -4Q.65 -.65 4 0Q.65 .65 0 4Q-.65 .65 -4 0Q-.65 -.65 0 -4Z"/>
        </g>
      </g>
    </g>

    <!-- Head and face -->
    <g class="part-head">
      <path fill="url(#gBody)" d="M54 101C54 73 78 54 120 54C162 54 186 73 186 101C186 126 161 136 120 136C79 136 54 126 54 101Z"/>
      <path fill="none" stroke="#FFF" stroke-opacity=".55" stroke-width="3"
            stroke-linecap="round" d="M77 75C84 69 93 66 101 65"/>
      <g class="part-cheeks">
        <ellipse cx="79" cy="111" rx="11" ry="6.7" fill="url(#gBlush)"/>
        <ellipse cx="161" cy="111" rx="11" ry="6.7" fill="url(#gBlush)"/>
      </g>
      <g class="part-eyes" fill="#2A1033">
        <g class="part-eye">
          <ellipse cx="94" cy="97" rx="10.6" ry="12.2"/>
          <g class="part-pupil" fill="#FFF">
            <circle cx="90.8" cy="93" r="3.5"/>
            <circle cx="97.5" cy="101.3" r="1.65"/>
          </g>
        </g>
        <g class="part-eye">
          <ellipse cx="146" cy="97" rx="10.6" ry="12.2"/>
          <g class="part-pupil" fill="#FFF">
            <circle cx="142.8" cy="93" r="3.5"/>
            <circle cx="149.5" cy="101.3" r="1.65"/>
          </g>
        </g>
      </g>
      <g class="part-mouth">
        <path fill="none" stroke="#2A1033" stroke-width="2.6" stroke-linecap="round"
              stroke-linejoin="round" d="M110 109C111 115 117 116 120 111C123 116 129 115 130 109"/>
      </g>
      <!--CROWN-->
    </g>
    <!--HEARTS-->
  </g>

  <!-- Bubbles -->
  <g fill="none" stroke="#FFF" stroke-width="1.6">
    <g class="part-bubble-1"><circle cx="54" cy="34" r="5.2"/></g>
    <g class="part-bubble-2"><circle cx="181" cy="36" r="6.2"/></g>
    <g class="part-bubble-3"><circle cx="194" cy="25" r="3.3"/></g>
  </g>
</svg>`;

// Gold crown for the "crown" pose (rankings, podium, final call-to-action), same soft style.
const CROWN = `<g class="part-crown">
  <path fill="url(#gCrown)" stroke="#D99A1B" stroke-width="1.5" stroke-linejoin="round"
        d="M92 63L96 38Q97 35 100 37L108 48L117 31Q120 27 123 31L132 48L140 37Q143 35 144 38L148 63Q120 70 92 63Z"/>
  <path fill="none" stroke="#FFF" stroke-opacity=".6" stroke-width="2" stroke-linecap="round" d="M99 46L102 58"/>
  <circle cx="120" cy="35" r="3.6" fill="#FF4FA3"/><circle cx="100" cy="43" r="2.8" fill="#A855F7"/><circle cx="140" cy="43" r="2.8" fill="#A855F7"/>
</g>`;

// Hearts shown on click. Wrapped in a positioning <g> so CSS can animate the inner shape.
const heart = (x, y, n) => `<g transform="translate(${x} ${y})"><path class="part-heart part-heart-${n}" d="M0 -3 C-5.4 -9 -12.6 -1.8 0 7.2 C12.6 -1.8 5.4 -9 0 -3Z" fill="#FF4FA3"/></g>`;
const HEARTS = `<g class="part-hearts">${heart(96, 52, 1)}${heart(120, 36, 2)}${heart(146, 50, 3)}</g>`;

let template = {};
function buildTemplate(pose) {
  if (template[pose]) return template[pose];
  let markup = SVG_SOURCE
    .replace('<!--CROWN-->', pose === 'crown' ? CROWN : '')
    .replace('<!--HEARTS-->', HEARTS);
  const tmp = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
  if (pose === 'plain') {
    tmp.querySelector('.part-amethyst')?.remove();
    tmp.querySelectorAll("[class*='part-sparkle-']").forEach((n) => n.parentElement.remove());
  }
  template[pose] = tmp;
  return tmp;
}

/**
 * @param {object}  options
 * @param {number}  options.size      rendered width in px (height keeps the 240:225 ratio)
 * @param {string}  options.pose      'idle' (holds the amethyst), 'plain' (no gem) or 'crown'
 * @param {string}  options.className extra CSS classes
 * @param {string}  options.title     accessible label
 */
export function mascot({ size = 220, className = '', pose = 'idle', title = 'Axolote rosa, mascote do FR32SURVIVAL' } = {}) {
  const svg = document.importNode(buildTemplate(pose), true);
  // Gradient ids must be unique per instance, otherwise one hidden mascot can break the others.
  const suffix = `-${++uid}`;
  svg.querySelectorAll('[id]').forEach((n) => n.setAttribute('id', n.id + suffix));
  svg.querySelectorAll('*').forEach((n) => {
    for (const attr of ['fill', 'stroke']) {
      const value = n.getAttribute(attr);
      if (value && value.startsWith('url(#')) n.setAttribute(attr, value.replace(/\)$/, `${suffix})`));
    }
  });
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(Math.round(size * 0.9375)));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', title);
  svg.setAttribute('class', `mascot mascot-${pose} ${className}`.trim());

  if (!reduceMotion) {
    instances.add(svg);
    svg.addEventListener('click', () => celebrate(svg));
  }
  return svg;
}

// Happy jump with hearts. Re-triggerable.
function celebrate(svg) {
  svg.classList.remove('is-happy');
  void svg.getBoundingClientRect(); // restart animations
  svg.classList.add('is-happy');
  clearTimeout(svg._happyTimer);
  svg._happyTimer = setTimeout(() => svg.classList.remove('is-happy'), 1300);
}

// Eyes follow the pointer: one shared listener updates every visible mascot.
if (!reduceMotion && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let latest = null;
  let scheduled = false;
  const update = () => {
    scheduled = false;
    const e = latest;
    if (!e) return;
    for (const svg of instances) {
      if (!svg.isConnected) { instances.delete(svg); continue; }
      const r = svg.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || r.width === 0) continue;
      const dx = (e.clientX - (r.left + r.width / 2)) / Math.max(r.width, 160);
      const dy = (e.clientY - (r.top + r.height * 0.4)) / Math.max(r.height, 160);
      const clamp = (v) => Math.max(-1, Math.min(1, v));
      svg.style.setProperty('--lx', `${(clamp(dx) * 3.2).toFixed(2)}px`);
      svg.style.setProperty('--ly', `${(clamp(dy) * 2.6).toFixed(2)}px`);
    }
  };
  addEventListener('pointermove', (event) => {
    latest = event;
    if (!scheduled) { scheduled = true; requestAnimationFrame(update); }
  }, { passive: true });
}
