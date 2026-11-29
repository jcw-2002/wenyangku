/* =====================================================
   纹藏·贵州 - 纹样数据 & SVG 生成器
   用纯 SVG 程序化绘制贵州苗/侗/布依/水/彝等民族纹样
   ===================================================== */

// ---------- 工具：根据关键词生成主色调 ----------
const PALETTES = {
  miao_red:    ['#c92a23', '#7a1410', '#1f1410', '#ffe7a8', '#d6a64b'],
  miao_blue:   ['#1c3a6e', '#274a86', '#f6efe3', '#e23a2e', '#d6a64b'],
  miao_indigo: ['#1c2c5a', '#3a5a8c', '#fbf6ec', '#e23a2e', '#7a1410'],
  wax_blue:    ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b'],
  wax_bw:      ['#1f1410', '#3a2620', '#fbf6ec', '#d6a64b'],
  silver:      ['#7a1410', '#c92a23', '#1f1410', '#d6a64b', '#ffe7a8'],
  brocade:     ['#7a1410', '#1c3a6e', '#d6a64b', '#fbf6ec', '#3a2620'],
  ethnic:      ['#7a1410', '#1c3a6e', '#d6a64b', '#fbf6ec', '#3a2620'],
};

// ---------- 装饰元素绘制工具 ----------
function flower(cx, cy, r, color) {
  // 五瓣花（苗族常见）
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const ang = (Math.PI * 2 * i) / 10 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.5;
    pts.push(`${cx + Math.cos(ang) * rr},${cy + Math.sin(ang) * rr}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${color}" stroke="#1f1410" stroke-width="0.6"/>` +
         `<circle cx="${cx}" cy="${cy}" r="${r * 0.18}" fill="#d6a64b"/>`;
}
function diamond(cx, cy, w, h, fill, stroke = '#1f1410') {
  return `<polygon points="${cx},${cy - h / 2} ${cx + w / 2},${cy} ${cx},${cy + h / 2} ${cx - w / 2},${cy}" fill="${fill}" stroke="${stroke}" stroke-width="0.8"/>`;
}
function swirl(cx, cy, r, color, rot = 0) {
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})">
    <path d="M0,0 m-${r * 0.7},0 a${r * 0.7},${r * 0.7} 0 1,1 ${r * 1.4},0 a${r * 0.5},${r * 0.5} 0 1,0 ${r},0"
      fill="none" stroke="${color}" stroke-width="${r * 0.18}" stroke-linecap="round"/>
  </g>`;
}
function dot(cx, cy, r, color) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
}
function cross(cx, cy, r, color) {
  return `<path d="M${cx - r},${cy} h${r * 2} M${cx},${cy - r} v${r * 2}" stroke="${color}" stroke-width="${r * 0.3}" stroke-linecap="round"/>`;
}
function star(cx, cy, r, color) {
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const ang = (Math.PI * 2 * i) / 8 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${cx + Math.cos(ang) * rr},${cy + Math.sin(ang) * rr}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${color}" stroke="#1f1410" stroke-width="0.5"/>`;
}

// =====================================================
// 1) 蝴蝶纹（苗族标志性 - 蝴蝶妈妈）
// =====================================================
function renderButterfly(size = 200) {
  const c = size / 2;
  const p = PALETTES.miao_red;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="bgr-${size}" cx="50%" cy="50%" r="60%">
        <stop offset="0%" stop-color="#fff7e8"/><stop offset="100%" stop-color="#f3d8b8"/>
      </radialGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="url(#bgr-${size})"/>
    <g transform="translate(${c} ${c})">
      <!-- 翅膀（上） -->
      <g>
        <path d="M0,0 C-20,-30 -75,-50 -85,-15 C-95,15 -55,30 0,5 Z" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.2"/>
        <path d="M0,0 C20,-30 75,-50 85,-15 C95,15 55,30 0,5 Z" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.2"/>
        <!-- 翅膀装饰 -->
        <circle cx="-55" cy="-25" r="10" fill="${p[1]}"/>
        <circle cx="55" cy="-25" r="10" fill="${p[1]}"/>
        <circle cx="-55" cy="-25" r="4" fill="${p[3]}"/>
        <circle cx="55" cy="-25" r="4" fill="${p[3]}"/>
        ${flower(-40, -8, 8, p[4])}
        ${flower(40, -8, 8, p[4])}
        <path d="M-60,-10 q-10,15 5,25" stroke="${p[3]}" stroke-width="1.4" fill="none"/>
        <path d="M60,-10 q10,15 -5,25" stroke="${p[3]}" stroke-width="1.4" fill="none"/>
      </g>
      <!-- 翅膀（下） -->
      <g>
        <path d="M0,5 C-30,20 -75,55 -55,75 C-35,90 -10,55 0,30 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
        <path d="M0,5 C30,20 75,55 55,75 C35,90 10,55 0,30 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
        ${diamond(-40, 50, 14, 18, p[4])}
        ${diamond(40, 50, 14, 18, p[4])}
        ${flower(-22, 75, 7, p[3])}
        ${flower(22, 75, 7, p[3])}
      </g>
      <!-- 身体 -->
      <ellipse cx="0" cy="5" rx="5" ry="35" fill="${p[2]}"/>
      <circle cx="0" cy="-30" r="6" fill="${p[2]}"/>
      <path d="M-3,-32 q-10,-8 -16,-2" stroke="${p[2]}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <path d="M3,-32 q10,-8 16,-2" stroke="${p[2]}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
    </g>
  </svg>`;
}

// =====================================================
// 2) 鸟纹（苗族/侗族 - 鸾鸟）
// =====================================================
function renderBird(size = 200) {
  const p = PALETTES.miao_indigo;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="#fbf6ec"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})">
      <!-- 翅膀对称 -->
      <g>
        <path d="M0,0 C-10,-40 -80,-30 -90,0 C-80,20 -30,15 0,5 Z" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.4"/>
        <path d="M0,0 C10,-40 80,-30 90,0 C80,20 30,15 0,5 Z" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.4"/>
        <!-- 羽毛纹 -->
        ${Array.from({length: 5}).map((_, i) => `<path d="M-${75 - i*3},${-15 + i*5} q${5 + i},8 ${15 + i*3},-5" stroke="${p[3]}" stroke-width="1.2" fill="none"/>`).join('')}
        ${Array.from({length: 5}).map((_, i) => `<path d="M${75 + i*3},${-15 + i*5} q-${5 - i},8 ${-15 - i*3},-5" stroke="${p[3]}" stroke-width="1.2" fill="none"/>`).join('')}
        ${flower(-50, -10, 8, p[3])}
        ${flower(50, -10, 8, p[3])}
      </g>
      <!-- 尾羽 -->
      <g>
        <path d="M0,5 C-15,40 -25,75 -5,80 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
        <path d="M0,5 C15,40 25,75 5,80 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
        <path d="M0,8 L0,82" stroke="${p[3]}" stroke-width="1.4"/>
        ${cross(-12, 50, 3, p[3])}
        ${cross(12, 50, 3, p[3])}
      </g>
      <!-- 身体 -->
      <ellipse cx="0" cy="0" rx="8" ry="22" fill="${p[2]}"/>
      <!-- 头与冠 -->
      <circle cx="0" cy="-25" r="9" fill="${p[2]}"/>
      <path d="M0,-32 L-4,-44 L0,-40 L4,-44 Z" fill="${p[1]}"/>
      <!-- 嘴 -->
      <path d="M0,-25 L0,-32" stroke="${p[3]}" stroke-width="2"/>
      <circle cx="-2" cy="-26" r="1" fill="${p[3]}"/>
    </g>
  </svg>`;
}

// =====================================================
// 3) 鱼纹（苗族古歌 - 鱼鸟合体）
// =====================================================
function renderFish(size = 200) {
  const p = PALETTES.miao_red;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="#fff7e8"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})">
      <ellipse cx="0" cy="0" rx="70" ry="35" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.4"/>
      <!-- 鳞片 -->
      ${Array.from({length: 5}).map((_, row) => Array.from({length: 6}).map((_, col) => {
        const x = -50 + col * 20 + (row % 2) * 10;
        const y = -20 + row * 10;
        return `<path d="M${x},${y} a10,6 0 0,1 20,0" fill="none" stroke="${p[3]}" stroke-width="0.8"/>`;
      }).join('')).join('')}
      <!-- 尾 -->
      <path d="M70,0 L95,-25 L88,0 L95,25 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.4"/>
      <path d="M70,0 L95,-25" stroke="${p[3]}" stroke-width="1.2"/>
      <path d="M70,0 L95,25" stroke="${p[3]}" stroke-width="1.2"/>
      <!-- 鳍 -->
      <path d="M0,-30 q-15,-25 -30,-15 q15,5 25,25 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
      <path d="M0,30 q-15,25 -30,15 q15,-5 25,-25 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
      <!-- 眼 -->
      <circle cx="-50" cy="-5" r="9" fill="${p[3]}" stroke="${p[2]}" stroke-width="1.2"/>
      <circle cx="-50" cy="-5" r="3" fill="${p[2]}"/>
      <!-- 嘴 -->
      <path d="M-70,-5 q-10,5 0,10" stroke="${p[2]}" stroke-width="1.2" fill="none"/>
    </g>
  </svg>`;
}

// =====================================================
// 4) 龙纹（苗族 - 蟠龙）
// =====================================================
function renderDragon(size = 200) {
  const p = PALETTES.miao_red;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="#fff7e8"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})">
      <path d="M-80,30 C-90,-10 -60,-50 -20,-40 C20,-30 40,0 70,-10 C90,-20 85,20 60,30 C30,40 -10,20 -40,40 C-70,55 -75,45 -80,30 Z"
        fill="${p[0]}" stroke="${p[2]}" stroke-width="1.6"/>
      <!-- 鳞 -->
      ${Array.from({length: 10}).map((_, i) => `<path d="M${-70 + i*14},${30 - Math.sin(i*0.5)*5} a7,5 0 0,1 14,0" fill="none" stroke="${p[3]}" stroke-width="0.9"/>`).join('')}
      <!-- 头 -->
      <circle cx="-75" cy="30" r="14" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
      <circle cx="-80" cy="25" r="2" fill="${p[3]}"/>
      <path d="M-86,32 l-10,5 l10,2" fill="${p[1]}" stroke="${p[2]}" stroke-width="1"/>
      <!-- 角 -->
      <path d="M-78,16 l-6,-12 l-2,8 l-8,-4 l4,10" fill="${p[3]}" stroke="${p[2]}" stroke-width="1"/>
      <!-- 须 -->
      <path d="M-90,28 q-15,5 -20,-5" stroke="${p[3]}" stroke-width="1.2" fill="none"/>
      <!-- 火珠 -->
      <circle cx="60" cy="-25" r="12" fill="${p[3]}" stroke="${p[2]}" stroke-width="1.4"/>
      <path d="M48,-30 q5,-15 24,-5" stroke="${p[0]}" stroke-width="1.2" fill="none"/>
    </g>
  </svg>`;
}

// =====================================================
// 5) 蓝白（蓝底白花 - 贵州安顺）
// =====================================================
function renderWax(size = 200) {
  const p = PALETTES.wax_blue;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="${p[0]}"/>
    <!-- 中心漩涡 -->
    <g transform="translate(${size/2} ${size/2})">
      <circle r="${size*0.32}" fill="none" stroke="${p[2]}" stroke-width="1.4"/>
      <circle r="${size*0.22}" fill="none" stroke="${p[2]}" stroke-width="1.4"/>
      <circle r="${size*0.10}" fill="${p[2]}"/>
      <g stroke="${p[2]}" stroke-width="1" fill="none">
        ${Array.from({length: 12}).map((_, i) => {
          const a = (Math.PI * 2 * i) / 12;
          return `<path d="M0,0 L${Math.cos(a)*size*0.4},${Math.sin(a)*size*0.4}"/>`;
        }).join('')}
      </g>
      ${Array.from({length: 8}).map((_, i) => {
        const a = (Math.PI * 2 * i) / 8;
        return `${flower(Math.cos(a)*size*0.28, Math.sin(a)*size*0.28, size*0.06, p[2])}`;
      }).join('')}
    </g>
    <!-- 四角蝴蝶 -->
    ${Array.from({length: 4}).map((_, i) => {
      const x = (i % 2) * size;
      const y = Math.floor(i / 2) * size;
      return `<g transform="translate(${x} ${y}) scale(0.5)">
        <path d="M50,50 q-30,-30 -10,-50 q20,20 10,50 z" fill="${p[2]}"/>
        <path d="M50,50 q30,-30 10,-50 q-20,20 -10,50 z" fill="${p[2]}"/>
        <circle cx="50" cy="50" r="3" fill="${p[0]}"/>
      </g>`;
    }).join('')}
  </svg>`;
}

// =====================================================
// 6) 卷草纹（侗族）
// =====================================================
function renderScroll(size = 200) {
  const p = PALETTES.brocade;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="${p[3]}"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})" fill="none" stroke="${p[0]}" stroke-width="2.4" stroke-linecap="round">
      ${Array.from({length: 8}).map((_, i) => {
        const a = (Math.PI * 2 * i) / 8;
        const x1 = Math.cos(a) * 60, y1 = Math.sin(a) * 60;
        return `<path d="M0,0 q${x1/2},${y1/2 - 20} ${x1},${y1} q${x1/4},${-y1/2} 0,${-y1}"/>`;
      }).join('')}
    </g>
    ${flower(size/2, size/2, 18, p[2])}
    ${Array.from({length: 8}).map((_, i) => {
      const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      return flower(size/2 + Math.cos(a)*65, size/2 + Math.sin(a)*65, 7, p[1]);
    }).join('')}
  </svg>`;
}

// =====================================================
// 7) 器饰（苗族 - 太阳花 / 蝴蝶妈妈）
// =====================================================
function renderSilver(size = 200) {
  const p = PALETTES.silver;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="sgr-${size}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffe7a8"/><stop offset="100%" stop-color="#1f1410"/>
      </radialGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="#1f1410"/>
    <g transform="translate(${size/2} ${size/2})">
      <!-- 八芒太阳 -->
      ${Array.from({length: 8}).map((_, i) => {
        const a = (Math.PI * 2 * i) / 8;
        return `<path d="M0,0 L${Math.cos(a)*size*0.4},${Math.sin(a)*size*0.4} L${Math.cos(a+0.18)*size*0.4},${Math.sin(a+0.18)*size*0.4} Z" fill="#d6a64b" stroke="#ffe7a8" stroke-width="0.4"/>`;
      }).join('')}
      <circle r="${size*0.22}" fill="url(#sgr-${size})" stroke="#d6a64b" stroke-width="1.4"/>
      <circle r="${size*0.16}" fill="none" stroke="#7a1410" stroke-width="1.2"/>
      ${flower(0, 0, size*0.1, '#e23a2e')}
      <!-- 圆周小球 -->
      ${Array.from({length: 12}).map((_, i) => {
        const a = (Math.PI * 2 * i) / 12;
        return dot(Math.cos(a)*size*0.42, Math.sin(a)*size*0.42, 4, '#d6a64b');
      }).join('')}
    </g>
  </svg>`;
}

// =====================================================
// 8) 回纹（几何 - 雷山苗族）
// =====================================================
function renderHuiwen(size = 200) {
  const p = PALETTES.miao_indigo;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="#fbf6ec"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})" fill="none" stroke="${p[0]}" stroke-width="3.5" stroke-linejoin="miter">
      ${Array.from({length: 2}).map((_, ring) => {
        const r = ring === 0 ? 60 : 30;
        return `<rect x="${-r}" y="${-r}" width="${r*2}" height="${r*2}"/>
          ${Array.from({length: 4}).map((_, i) => {
            const x = (i % 2 === 0 ? -1 : 1) * r;
            const y = (i < 2 ? -1 : 1) * r;
            return `<path d="M${x},${y} l${-20 * (i%2===0?1:-1)},0 l0,${20 * (i<2?1:-1)} l${20 * (i%2===0?1:-1)},0"/>`;
          }).join('')}`;
      }).join('')}
      ${diamond(0, 0, 30, 30, p[3], p[0])}
      ${flower(0, 0, 8, p[0])}
    </g>
  </svg>`;
}

// =====================================================
// 9) 鱼鸟合体（苗族古歌核心图）
// =====================================================
function renderFishBird(size = 200) {
  const p = PALETTES.miao_red;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="#fff7e8"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})">
      <!-- 鱼身 -->
      <ellipse cx="0" cy="20" rx="55" ry="25" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.4"/>
      <path d="M55,20 L80,5 L75,20 L80,35 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
      <circle cx="-30" cy="15" r="6" fill="${p[3]}"/>
      <!-- 鸟身 -->
      <ellipse cx="0" cy="-25" rx="40" ry="18" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.4"/>
      <path d="M-40,-25 L-70,-15 L-65,-25 L-70,-35 Z" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.2"/>
      <circle cx="20" cy="-30" r="4" fill="${p[3]}"/>
      <!-- 翅膀 -->
      <path d="M0,-25 q-15,-25 -25,-10 q10,5 25,15" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.2"/>
      <path d="M0,-25 q15,-25 25,-10 q-10,5 -25,15" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.2"/>
      <!-- 鳞与羽 -->
      ${Array.from({length: 4}).map((_, i) => `<path d="M${-30 + i*18},${20} a8,5 0 0,1 16,0" fill="none" stroke="${p[3]}" stroke-width="0.8"/>`).join('')}
      <!-- 中央连接 -->
      <circle cx="0" cy="0" r="10" fill="${p[3]}" stroke="${p[2]}" stroke-width="1.2"/>
      <circle cx="0" cy="0" r="4" fill="${p[2]}"/>
    </g>
  </svg>`;
}

// =====================================================
// 10) 几何八角星（布依族）
// =====================================================
function renderStar8(size = 200) {
  const p = PALETTES.wax_bw;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="${p[2]}"/>
    <g transform="translate(${size/2} ${size/2})">
      ${Array.from({length: 2}).map((_, i) => star(0, 0, size*0.36 - i*16, i === 0 ? p[0] : p[1])).join('')}
      ${Array.from({length: 8}).map((_, i) => {
        const a = (Math.PI * 2 * i) / 8;
        return diamond(Math.cos(a)*size*0.28, Math.sin(a)*size*0.28, 12, 18, p[3], p[0]);
      }).join('')}
      <circle r="8" fill="${p[0]}"/>
      <circle r="3" fill="${p[3]}"/>
    </g>
  </svg>`;
}

// =====================================================
// 11) 水族 - 水书文字纹
// =====================================================
function renderShui(size = 200) {
  const p = PALETTES.miao_blue;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="${p[2]}"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})" fill="none" stroke="${p[0]}" stroke-width="3" stroke-linecap="round">
      <path d="M-60,-50 q20,30 0,60 q-20,-30 0,-60 Z"/>
      <path d="M60,-50 q-20,30 0,60 q20,-30 0,-60 Z"/>
      <path d="M-40,-30 h80 M-40,30 h80"/>
      <path d="M0,-70 v140"/>
      ${cross(-30, 0, 12, p[0])}
      ${cross(30, 0, 12, p[0])}
    </g>
    ${Array.from({length: 4}).map((_, i) => {
      const x = (i % 2) ? -1 : 1, y = (i < 2) ? -1 : 1;
      return flower(x*size*0.36, y*size*0.36, 14, p[0]);
    }).join('')}
  </svg>`;
}

// =====================================================
// 12) 彝族 - 虎头纹
// =====================================================
function renderTiger(size = 200) {
  const p = PALETTES.miao_red;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="#fbf6ec"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})">
      <!-- 脸 -->
      <path d="M-60,-50 C-80,-20 -70,30 -30,55 L30,55 C70,30 80,-20 60,-50 L40,-30 L20,-40 L0,-30 L-20,-40 L-40,-30 Z"
        fill="${p[0]}" stroke="${p[2]}" stroke-width="1.6"/>
      <!-- 王字 -->
      <path d="M-8,-10 h16 M-12,0 h24 M-8,10 h16 M0,-10 v20" stroke="${p[3]}" stroke-width="2.4" fill="none"/>
      <!-- 眼 -->
      <ellipse cx="-30" cy="-15" rx="10" ry="6" fill="${p[3]}" stroke="${p[2]}" stroke-width="1.2"/>
      <ellipse cx="30" cy="-15" rx="10" ry="6" fill="${p[3]}" stroke="${p[2]}" stroke-width="1.2"/>
      <circle cx="-30" cy="-15" r="2.5" fill="${p[2]}"/>
      <circle cx="30" cy="-15" r="2.5" fill="${p[2]}"/>
      <!-- 鼻 -->
      <path d="M-8,15 q8,10 16,0" stroke="${p[2]}" stroke-width="1.4" fill="${p[3]}"/>
      <!-- 嘴 -->
      <path d="M-15,30 q15,15 30,0" stroke="${p[2]}" stroke-width="1.4" fill="none"/>
      <!-- 须 -->
      ${Array.from({length: 3}).map((_, i) => `<path d="M-30,${25 + i*3} l-20,${-3 + i}" stroke="${p[2]}" stroke-width="1"/>`).join('')}
      ${Array.from({length: 3}).map((_, i) => `<path d="M30,${25 + i*3} l20,${-3 + i}" stroke="${p[2]}" stroke-width="1"/>`).join('')}
    </g>
  </svg>`;
}

// =====================================================
// 13) 漩涡纹（贵州少数民族常见）
// =====================================================
function renderSwirl(size = 200) {
  const p = PALETTES.brocade;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="${p[3]}"/>
    <g transform="translate(${size/2} ${size/2})" fill="none" stroke="${p[0]}" stroke-width="3" stroke-linecap="round">
      <path d="M-70,0 q0,-70 70,-70 q70,0 70,70 q0,70 -70,70 q-70,0 -70,-70 M-50,0 q0,-50 50,-50 q50,0 50,50 q0,50 -50,50 q-50,0 -50,-50"/>
      <path d="M-30,0 q0,-30 30,-30 q30,0 30,30 q0,30 -30,30 q-30,0 -30,-30"/>
    </g>
    <circle cx="${size/2}" cy="${size/2}" r="10" fill="${p[0]}"/>
    <circle cx="${size/2}" cy="${size/2}" r="3" fill="${p[3]}"/>
    ${Array.from({length: 12}).map((_, i) => {
      const a = (Math.PI * 2 * i) / 12;
      return dot(size/2 + Math.cos(a)*size*0.42, size/2 + Math.sin(a)*size*0.42, 5, p[0]);
    }).join('')}
  </svg>`;
}

// =====================================================
// 14) 花山岩画风（贵州少数民族）
// =====================================================
function renderHuashan(size = 200) {
  const p = PALETTES.miao_red;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="#fff7e8"/>
    <g transform="translate(${size/2} ${size/2}) scale(${size/200})" fill="${p[0]}" stroke="${p[2]}" stroke-width="1">
      <!-- 大人形 -->
      ${Array.from({length: 3}).map((_, i) => {
        const x = (i - 1) * 50;
        return `<g transform="translate(${x} 0)">
          <circle cx="0" cy="-50" r="10"/>
          <path d="M-15,-40 v40 M15,-40 v40 M-15,-40 h30"/>
          <path d="M-12,0 l-10,40 M12,0 l10,40 M-15,10 l30,0"/>
        </g>`;
      }).join('')}
      <!-- 铜鼓 -->
      <g transform="translate(0 60)">
        <ellipse cx="0" cy="0" rx="50" ry="14" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.2"/>
        <ellipse cx="0" cy="-3" rx="35" ry="8" fill="${p[3]}" stroke="${p[2]}" stroke-width="0.8"/>
        ${Array.from({length: 8}).map((_, i) => {
          const a = (Math.PI * 2 * i) / 8;
          return dot(Math.cos(a)*45, Math.sin(a)*10, 2, p[2]);
        }).join('')}
      </g>
    </g>
  </svg>`;
}

// =====================================================
// 15) 牡丹富贵（苗族）
// =====================================================
function renderPeony(size = 200) {
  const p = PALETTES.miao_red;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${size}" height="${size}" fill="#fff7e8"/>
    <g transform="translate(${size/2} ${size/2})">
      <!-- 多层花瓣 -->
      ${Array.from({length: 3}).map((_, layer) => {
        const r = 30 + layer * 14;
        return Array.from({length: 8}).map((_, i) => {
          const a = (Math.PI * 2 * i) / 8 + layer * 0.3;
          const cx = Math.cos(a) * r * 0.5;
          const cy = Math.sin(a) * r * 0.5;
          return flower(cx, cy, r * 0.5, layer === 0 ? p[0] : layer === 1 ? p[1] : p[3]);
        }).join('');
      }).join('')}
      <circle r="12" fill="${p[3]}" stroke="${p[2]}" stroke-width="1.2"/>
      <circle r="5" fill="${p[2]}"/>
      <!-- 叶子 -->
      <path d="M-50,40 q-15,20 10,30 q10,-15 -10,-30 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1"/>
      <path d="M50,40 q15,20 -10,30 q-10,-15 10,-30 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1"/>
    </g>
  </svg>`;
}

// =====================================================
// 16) 蝴蝶妈妈（最经典 - 苗族祖神）
// =====================================================
function renderButterflyMom(size = 200) {
  const p = PALETTES.miao_red;
  return `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="bmg-${size}" cx="50%" cy="50%" r="60%">
        <stop offset="0%" stop-color="#fff7e8"/><stop offset="100%" stop-color="#f6d6b8"/>
      </radialGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="url(#bmg-${size})"/>
    <g transform="translate(${size/2} ${size/2})">
      <!-- 翅膀更大，更复杂 -->
      <path d="M0,-5 C-30,-65 -100,-55 -90,-10 C-80,40 -30,30 0,15 Z" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.6"/>
      <path d="M0,-5 C30,-65 100,-55 90,-10 C80,40 30,30 0,15 Z" fill="${p[0]}" stroke="${p[2]}" stroke-width="1.6"/>
      <path d="M0,15 C-25,40 -70,70 -45,85 C-20,95 -5,55 0,30 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.4"/>
      <path d="M0,15 C25,40 70,70 45,85 C20,95 5,55 0,30 Z" fill="${p[1]}" stroke="${p[2]}" stroke-width="1.4"/>
      <!-- 上翅装饰 -->
      <circle cx="-60" cy="-30" r="14" fill="${p[1]}" stroke="${p[3]}" stroke-width="1"/>
      <circle cx="60" cy="-30" r="14" fill="${p[1]}" stroke="${p[3]}" stroke-width="1"/>
      <circle cx="-60" cy="-30" r="6" fill="${p[3]}"/>
      <circle cx="60" cy="-30" r="6" fill="${p[3]}"/>
      ${flower(-40, 0, 10, p[3])}
      ${flower(40, 0, 10, p[3])}
      <path d="M-70,-15 q-15,20 10,35" stroke="${p[3]}" stroke-width="1.4" fill="none"/>
      <path d="M70,-15 q15,20 -10,35" stroke="${p[3]}" stroke-width="1.4" fill="none"/>
      <!-- 下翅装饰 -->
      ${diamond(-25, 60, 12, 18, p[3])}
      ${diamond(25, 60, 12, 18, p[3])}
      ${flower(-15, 80, 7, p[3])}
      ${flower(15, 80, 7, p[3])}
      <!-- 身体与头 -->
      <ellipse cx="0" cy="5" rx="6" ry="35" fill="${p[2]}"/>
      <circle cx="0" cy="-30" r="9" fill="${p[2]}"/>
      <circle cx="0" cy="-30" r="3" fill="${p[3]}"/>
      <!-- 触角 -->
      <path d="M-3,-38 q-10,-12 -18,-8" stroke="${p[2]}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <path d="M3,-38 q10,-12 18,-8" stroke="${p[2]}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
      <circle cx="-21" cy="-46" r="2" fill="${p[2]}"/>
      <circle cx="21" cy="-46" r="2" fill="${p[2]}"/>
      <!-- 尾珠 -->
      <circle cx="0" cy="42" r="5" fill="${p[3]}" stroke="${p[2]}" stroke-width="0.8"/>
    </g>
  </svg>`;
}

// =====================================================
// 线稿版本：用于详情页"线稿"视图
// =====================================================
function renderLineOnly(size, id) {
  // 从现有 renderer 取 SVG，替换颜色为纯线条
  const full = PATTERNS_RAW.find(p => p.id === id);
  if (!full) return '';
  const svg = full.render(size);
  return svg
    .replace(/fill="[^"]*"/g, 'fill="none"')
    .replace(/stroke="[^"]*"/g, 'stroke="#3a2620"')
    .replace(/fill='[^']*'/g, "fill='none'")
    .replace(/stroke='[^']*'/g, "stroke='#3a2620'");
}

// =====================================================
// 创意装饰纹样通用渲染器（实际展示以图片为主）
// =====================================================
function renderCreative(size = 200) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="#f6efe3"/>
    <circle cx="${size/2}" cy="${size/2}" r="${size*0.35}" fill="none" stroke="#1c3a6e" stroke-width="2"/>
    <circle cx="${size/2}" cy="${size/2}" r="${size*0.2}" fill="#cfe0ff" opacity=".6"/>
    <path d="M${size/2},${size*0.15} L${size/2},${size*0.85} M${size*0.15},${size/2} L${size*0.85},${size/2}" stroke="#1c3a6e" stroke-width="1.5"/>
  </svg>`;
}

// =====================================================
// 数据：纹样卡片（增强版）
// =====================================================
const PATTERNS_RAW = [
  /* ↓↓↓ 《贵州民族纹样图集》批量导入（40 件，苗族/布依族；图片 p58~p97） ↓↓↓ */
  { id: 'p58', name: '蝴蝶妈妈（人首蝶身）纹', alias: '人首蝶身', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·丹寨', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p58.webp?v=1',
    lineImage: 'assets/line/p58.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意生命起源与祖先崇拜',
    background: '丹寨苗族经典母题。相传“蝴蝶妈妈”（妹榜妹留）是苗族始祖，由枫木心生卵孵化出姜央与万物，故苗族人自视为蝴蝶子孙。纹样作人首蝶身、长尾卷羽之形，线条一笔连成，四周点缀花草，寓意生命起源与祖先崇拜。',
    tags: ['蝴蝶妈妈', '苗族', '蝴蝶'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p59', 'p60', 'p61', 'p62', 'p63', 'p64'] },
  { id: 'p59', name: '铜鼓太阳纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p59.webp?v=1',
    lineImage: 'assets/line/p59.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意光明、丰收与族群凝聚',
    background: '取法苗族铜鼓鼓面光体纹。中心为四分回纹，外圈锯齿状光芒向外放射，象征太阳与铜鼓崇拜。苗族视铜鼓为通神礼器与财富象征，太阳纹寓意光明、丰收与族群凝聚，常用于方巾与服饰中心。',
    tags: ['铜鼓太阳', '苗族', '铜鼓', '太阳', '方巾'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p60', 'p61', 'p62', 'p63', 'p64', 'p65'] },
  { id: 'p60', name: '双鸟护花·蝶蝠纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·黄平', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p60.webp?v=1',
    lineImage: 'assets/line/p60.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '方形适合纹样',
    background: '方形适合纹样。左右对称鸟纹昂首卷尾，中心八瓣花卉上下各有一只眼状蝶纹/蝙蝠纹，四角布满圆点花。以鸟喻锦鸡、以花喻祖先树，整体构图饱满对称，是安顺、黄平苗族常见的方巾题材。',
    tags: ['双鸟护花·蝶蝠', '苗族', '鸟', '锦鸡', '花卉'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p61', 'p62', 'p63', 'p64', 'p65', 'p66'] },
  { id: 'p61', name: '窝妥螺旋双鸟太阳纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·丹寨', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p61.webp?v=1',
    lineImage: 'assets/line/p61.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '“窝妥”（即旋涡纹）是丹寨最具识别度的纹样',
    background: '“窝妥”（即旋涡纹）是丹寨最具识别度的纹样。画面以双层同心圆为骨架，中心两只鸟眼相对，外圈羽芒与蕨叶纹向外旋转，状似水波纹。传说先民沿水而居，旋涡象征江河流转与生命轮回，故又称“水纹”。',
    tags: ['窝妥螺旋双鸟太阳', '苗族', '太阳', '鸟', '窝妥'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p62', 'p63', 'p64', 'p65', 'p66', 'p67'] },
  { id: 'p62', name: '龙凤锦鲤双喜团花纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p62.webp?v=1',
    lineImage: 'assets/line/p62.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意龙凤呈祥、年年有余、婚姻美满',
    background: '彩线团花。外廓如意云头，内圆绘龙、凤、锦鲤、寿桃、蝴蝶与“囍”字，配色群青、钴蓝、大红、翠绿。融合苗族传统纹样与中原吉祥题材，常用于嫁衣、背扇，寓意龙凤呈祥、年年有余、婚姻美满。',
    tags: ['龙凤锦鲤双喜团花', '苗族', '蝴蝶', '龙', '凤'], colors: ['#7a1410', '#c92a23', '#d6a64b', '#1c3a6e', '#fbf6ec'], similar: ['p63', 'p64', 'p65', 'p66', 'p67', 'p68'] },
  { id: 'p63', name: '锦鸡衔花果纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p63.webp?v=1',
    lineImage: 'assets/line/p63.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '深蓝底白描',
    background: '深蓝底白描。凤鸟昂首展翅，长尾以锯齿与网格纹刻画，旁缀花果与蝴蝶。锦鸡是苗族吉祥物，象征吉祥、美丽与祖先指引，苗族古歌中常有“锦鸡引路”的意象，广泛见于衣裙、背扇。',
    tags: ['锦鸡衔花果', '苗族', '蝴蝶', '鸟', '锦鸡'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p64', 'p65', 'p66', 'p67', 'p68', 'p69'] },
  { id: 'p64', name: '铜鼓鱼籽太阳纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p64.webp?v=1',
    lineImage: 'assets/line/p64.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '圆形适合纹样',
    background: '圆形适合纹样。中心八角星花，外圈回纹与圆点（鱼籽纹）相间，再外一圈柳叶/鱼形光芒呈放射状。鱼籽纹象征多子多福、族群繁盛，整体复刻铜鼓“光体+芒”结构，是苗族太阳崇拜与鱼崇拜结合的典型图案。',
    tags: ['铜鼓鱼籽太阳', '苗族', '铜鼓', '太阳', '鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p65', 'p66', 'p67', 'p68', 'p69', 'p70'] },
  { id: 'p65', name: '蝴蝶妈妈百鸟鱼涡纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p65.webp?v=1',
    lineImage: 'assets/line/p65.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '蜡落笔线描稿',
    background: '线描稿。中心双层旋涡，四周对称分布蝴蝶、飞鸟、游鱼与花草，疏密有致。线稿一笔连成、不事修改，本身即是可独立欣赏的作品，可见画师胸有成竹的功底。',
    tags: ['蝴蝶妈妈百鸟鱼涡', '苗族', '蝴蝶妈妈', '蝴蝶', '鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p66', 'p67', 'p68', 'p69', 'p70', 'p71'] },
  { id: 'p66', name: '漩涡鱼群纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p66.webp?v=1',
    lineImage: 'assets/line/p66.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意江水环绕、生生不息',
    background: '方形。画面以涡旋曲线分割成四瓣，中心双鱼相抱，四周满布小鱼与卷云纹，边框双层回纹加圆点。鱼纹在苗族纹样中既象征渔猎丰收，也暗喻男女繁衍，旋涡则寓意江水环绕、生生不息。',
    tags: ['漩涡鱼群', '苗族', '鱼', '漩涡', '双鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p67', 'p68', 'p69', 'p70', 'p71', 'p72'] },
  { id: 'p67', name: '双鱼化龙·蝴蝶纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p67.webp?v=1',
    lineImage: 'assets/line/p67.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '方形适合纹',
    background: '方形适合纹。两条卷鱼/龙形左右回旋，长尾化为羽翼，四角点缀蝴蝶与卷草。鱼龙互变是苗族“鱼化龙”观念的体现，寄望子孙聪慧跃龙门；蝴蝶妈妈在旁护佑，整体呈对称动感。',
    tags: ['双鱼化龙·蝴蝶', '苗族', '蝴蝶妈妈', '蝴蝶', '鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p68', 'p69', 'p70', 'p71', 'p72', 'p73'] },
  { id: 'p68', name: '锦鸡独立·四角蝶纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p68.webp?v=1',
    lineImage: 'assets/line/p68.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '方形深蓝',
    background: '方形深蓝。中央一只长尾锦鸡侧身回望，羽冠修长如蕨叶，四角对称蝴蝶，底部一朵小花。锦鸡站立姿态优雅，苗族视其为吉祥鸟与祖先化身，常用于头帕与被面中心。',
    tags: ['锦鸡独立·四角蝶', '苗族', '蝴蝶', '鸟', '锦鸡'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p69', 'p70', 'p71', 'p72', 'p73', 'p74'] },
  { id: 'p69', name: '几何十字带状纹', alias: '', cat: 'ethnic', sub: '布依族', ethnic: '布依族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p69.webp?v=1',
    lineImage: 'assets/line/p69.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的布依族传统纹样素材',
    meaning: '寓意吉祥连绵',
    background: '横向二方连续带状纹。以深蓝为底，米黄、白色绘出十字花、菱形格与垂穗纹，上下对称。以细密方格为单元，纹样多为几何化的花卉、太阳与铜鼓纹，寓意吉祥连绵，常用于背带芯与服饰花边。',
    tags: ['布依族', '铜鼓', '太阳', '花卉'], colors: ['#b78236', '#d6a64b', '#1c3a6e', '#fbf6ec', '#3a2620'], similar: ['p70', 'p71', 'p72', 'p73', 'p74', 'p75'] },
  { id: 'p70', name: '四鱼绕日团花纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p70.webp?v=1',
    lineImage: 'assets/line/p70.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '黑白线描团花',
    background: '黑白线描团花。中心四叶花，内层花瓣纹，外圈四鱼首尾相衔呈旋转状，最外一圈凤鸟卷羽。四鱼绕日源于铜鼓“四鱼托日”神话，象征四方崇拜与四季轮回，是设计常用的圆形骨架。',
    tags: ['四鱼绕日团花', '苗族', '铜鼓', '鱼', '鸟'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p71', 'p72', 'p73', 'p74', 'p75', 'p76'] },
  { id: 'p71', name: '月牙铜鼓法轮领饰', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p71.webp?v=1',
    lineImage: 'assets/line/p71.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意守护与通神',
    background: '器物纹样。上部月牙托太阳芒，主体为镂空铜鼓法轮纹，下垂花片、铃铛与锥形流苏，配蓝色丝穗。此类压领是苗族盛装重器，铜鼓法轮纹寓意守护与通神，冷白金属光泽与靛蓝布衣相映。',
    tags: ['月牙铜鼓法轮银压领', '苗族', '铜鼓', '太阳'], colors: ['#8a8f98', '#c9ced6', '#1f1410', '#d6a64b', '#fbf6ec'], similar: ['p72', 'p73', 'p74', 'p75', 'p76', 'p77'] },
  { id: 'p72', name: '漩涡鱼群纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p72.webp?v=1',
    lineImage: 'assets/line/p72.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '方形，与本辑漩涡鱼群纹为同一母题',
    background: '方形，与本辑漩涡鱼群纹为同一母题。涡旋曲线分瓣、中心双鱼、四周小鱼追逐，外层回纹与圆点边框。鱼群成群结队，象征族群繁衍与江河渔猎富足。',
    tags: ['漩涡鱼群', '苗族', '鱼', '漩涡', '双鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p73', 'p74', 'p75', 'p76', 'p77', 'p78'] },
  { id: 'p73', name: '菱形团花·卷草星芒纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p73.webp?v=1',
    lineImage: 'assets/line/p73.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '黑白线描四方连续',
    background: '黑白线描四方连续。菱形格中嵌圆形团花，四周卷草凤翼与星芒点缀，结构严谨对称。以细密方格为设计单元，纹样经几何化抽象后可无限拼接，常用于被面、背带与衣领袖口。',
    tags: ['苗族', '凤', '团花', '卷草'], colors: ['#b78236', '#d6a64b', '#1c3a6e', '#fbf6ec', '#3a2620'], similar: ['p74', 'p75', 'p76', 'p77', 'p78', 'p79'] },
  { id: 'p74', name: '双鸟护鱼·蝴蝶花卉纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p74.webp?v=1',
    lineImage: 'assets/line/p74.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意上天佑护渔猎与子嗣',
    background: '线描稿。两只长颈神鸟相对而立，共衔一鱼，上方蝴蝶展翅，下方菊花、芙蓉花铺地。鸟护鱼寓意上天佑护渔猎与子嗣，蝴蝶妈妈居中沟通天地，是苗族生命观的浓缩。',
    tags: ['双鸟护鱼·蝴蝶花卉', '苗族', '蝴蝶妈妈', '蝴蝶', '鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p75', 'p76', 'p77', 'p78', 'p79', 'p80'] },
  { id: 'p75', name: '四鱼放射铜鼓太阳纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p75.webp?v=1',
    lineImage: 'assets/line/p75.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '圆形',
    background: '圆形。中心花结，四分格内各藏一鱼首，外圈羽芒与刷形光芒向外放射。四鱼对应东南西北四方，太阳芒象征光明普照，整体高度还原铜鼓鼓面的“光体+芒”结构，常用于蜡绘铜鼓面图案。',
    tags: ['四鱼放射铜鼓太阳', '苗族', '铜鼓', '太阳', '鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p76', 'p77', 'p78', 'p79', 'p80', 'p81'] },
  { id: 'p76', name: '双鸟护鱼纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p76.webp?v=1',
    lineImage: 'assets/line/p76.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '与双鸟护鱼纹同稿',
    background: '与双鸟护鱼纹同稿。双长颈鸟相对共衔一鱼，蝴蝶在上、繁花在下。构图对称庄重，是起稿阶段的线描原作，可见鸟眼、鱼鳞、花瓣均以精细排线区分质感。',
    tags: ['双鸟护鱼', '苗族', '蝴蝶', '鱼', '鸟'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p77', 'p78', 'p79', 'p80', 'p81', 'p82'] },
  { id: 'p77', name: '旋涡锦鱼纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p77.webp?v=1',
    lineImage: 'assets/line/p77.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意年年有余、如鱼得水',
    background: '深蓝底单鱼独立纹。鱼身盘成螺旋，鱼鳞以圆弧线层层叠压，鱼尾化作流云卷草。锦鱼盘涡既是鱼纹又是水纹，寓意年年有余、如鱼得水，常单独绣绘于衣角、背带或钱包中央。',
    tags: ['旋涡锦鱼', '苗族', '鱼', '螺旋', '卷草'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p78', 'p79', 'p80', 'p81', 'p82', 'p83'] },
  { id: 'p78', name: '对称雷涡·窝妥纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p78.webp?v=1',
    lineImage: 'assets/line/p78.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意风调雨顺、雷护村寨',
    background: '黑白线描四方适合纹。中心十字如意骨，上下左右对称分布卷涡雷纹，四角螺旋“窝妥”排列整齐。雷纹在苗族信仰中主管风雨，与窝妥水纹结合，寓意风调雨顺、雷护村寨。',
    tags: ['对称雷涡·窝妥', '苗族', '窝妥', '螺旋'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p79', 'p80', 'p81', 'p82', 'p83', 'p84'] },
  { id: 'p79', name: '三色鸟纹铜鼓方巾', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔西北·织金', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p79.webp?v=1',
    lineImage: 'assets/line/p79.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '黑、棕黄、白三色套染方巾',
    background: '黑、棕黄、白三色方巾。方形边框内对称布置抽象鸟形、铜鼓圆纹与卷草。除常见蓝白之外，另以赭黄入色，三色相套，风格古朴厚重，是黔西北苗族典型样式。',
    tags: ['苗族', '铜鼓', '鸟', '卷草'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p80', 'p81', 'p82', 'p83', 'p84', 'p85'] },
  { id: 'p80', name: '日月棕榈·神牛蝴蝶纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p80.webp?v=1',
    lineImage: 'assets/line/p80.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意勤劳、富足与祭祀通神',
    background: '深蓝底构图。上方太阳放射光芒，两侧棕榈/羽叶弯成月弧形，下方一头满身几何纹的神牛，牛背上落一只蝴蝶。牛是苗族最重要的家畜与祭祀牺牲，寓意勤劳、富足与祭祀通神。',
    tags: ['日月棕榈·神牛蝴蝶', '苗族', '蝴蝶', '太阳', '神牛'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p81', 'p82', 'p83', 'p84', 'p85', 'p86'] },
  { id: 'p81', name: '十字分格四鱼太阳纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p81.webp?v=1',
    lineImage: 'assets/line/p81.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '圆形',
    background: '圆形。十字骨架将圆周四等分，每格藏一鱼首，外圈波浪羽芒放射。十字四格对应“四方四鱼”神话，与铜鼓面太阳芒结合，象征天地四方皆受阳光与渔泽之恩。',
    tags: ['十字分格四鱼太阳', '苗族', '铜鼓', '太阳', '鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p82', 'p83', 'p84', 'p85', 'p86', 'p87'] },
  { id: 'p82', name: '八涡捧日（窝妥）纹', alias: '窝妥', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·丹寨', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p82.webp?v=1',
    lineImage: 'assets/line/p82.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意先民对太阳与江河的双重崇拜',
    background: '深蓝底圆形构图。中心八角星太阳，八个螺旋“窝妥”围绕太阳对称展开，间以圆点小花。八涡象征八条江河或八方位，捧日寓意先民对太阳与江河的双重崇拜，是丹寨代表性图案。',
    tags: ['八涡捧日', '苗族', '太阳', '窝妥', '螺旋'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p83', 'p84', 'p85', 'p86', 'p87', 'p88'] },
  { id: 'p83', name: '四蝶护心纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p83.webp?v=1',
    lineImage: 'assets/line/p83.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意守护族群心灵与血脉',
    background: '黑白线描四面对称。四只蝴蝶分踞四角，双翅作心/眼形相对，中心留出空白。蝴蝶妈妈“护心”寓意守护族群心灵与血脉，构图简洁有力，常用于手帕与方巾中心。',
    tags: ['四蝶护心', '苗族', '蝴蝶妈妈', '蝴蝶', '方巾'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p84', 'p85', 'p86', 'p87', 'p88', 'p89'] },
  { id: 'p84', name: '四蝶放射对称纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p84.webp?v=1',
    lineImage: 'assets/line/p84.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '黑白线描四方连续',
    background: '黑白线描四方连续。四组蝶形/鱼形对称放射，翅脉以放射细线与网格刻画，上下两侧饰以卷须花苞。几何化的蝶纹既是昆虫也是花卉，体现苗族“万物有灵、形可互变”的造型观。',
    tags: ['四蝶放射对称', '苗族', '鱼', '花卉', '几何'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p85', 'p86', 'p87', 'p88', 'p89', 'p90'] },
  { id: 'p85', name: '铜鼓太阳纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p85.webp?v=1',
    lineImage: 'assets/line/p85.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '与铜鼓太阳纹同图',
    background: '与铜鼓太阳纹同图。中心四分回纹，外圈锯齿状光芒。作为最经典的铜鼓符号，广泛出现于建筑彩绘，是贵州苗、布依、水等民族共有的太阳崇拜图式。',
    tags: ['铜鼓太阳', '苗族', '铜鼓', '太阳'], colors: ['#8a8f98', '#c9ced6', '#1f1410', '#d6a64b', '#fbf6ec'], similar: ['p86', 'p87', 'p88', 'p89', 'p90', 'p91'] },
  { id: 'p86', name: '神牛头图腾纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p86.webp?v=1',
    lineImage: 'assets/line/p86.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '深蓝底正面牛头',
    background: '深蓝底正面牛头。双角弯如新月，额心饰太阳纹，脸部以棋盘格与回纹装饰，两侧蝴蝶相伴。苗族每十三年一次“吃牯脏”杀牛祭祖，牛头是祖先与财富的象征，此纹常用于鼓藏幡、祭堂装饰。',
    tags: ['神牛头图腾', '苗族', '蝴蝶', '太阳', '神牛'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p87', 'p88', 'p89', 'p90', 'p91', 'p92'] },
  { id: 'p87', name: '祭祖圣境（日月鱼蝶牛）纹', alias: '日月鱼蝶牛', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p87.webp?v=1',
    lineImage: 'assets/line/p87.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '深蓝底叙事构图',
    background: '深蓝底叙事构图。上方铜鼓太阳，两侧双鱼；中部三只蝴蝶；下方双牛对面而立，底部花卉。一幅画汇集了苗族全部核心图腾——日、鱼、蝶、牛，宛如一幅“祭祖神话图”，叙述祖先创世与族群繁衍。',
    tags: ['祭祖圣境', '苗族', '蝴蝶', '铜鼓', '太阳'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p88', 'p89', 'p90', 'p91', 'p92', 'p93'] },
  { id: 'p88', name: '彩色团花·佩斯利花边', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p88.webp?v=1',
    lineImage: 'assets/line/p88.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '横向二方连续带状纹',
    background: '横向二方连续带状纹。上下三段：上段为彩色宝相团花，中段为赭黄卷草／佩斯利纹，下段为浅灰莲苞纹。中西卷草在此交汇，色彩饱和，常用于礼服镶边与披肩。',
    tags: ['苗族', '团花', '卷草'], colors: ['#7a1410', '#c92a23', '#d6a64b', '#1c3a6e', '#fbf6ec'], similar: ['p89', 'p90', 'p91', 'p92', 'p93', 'p94'] },
  { id: 'p89', name: '羽冠祖神纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p89.webp?v=1',
    lineImage: 'assets/line/p89.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '深蓝底正面人物',
    background: '深蓝底正面人物。头戴扇形羽冠，耳佩大坠，身着百褶长裙与几何纹上衣，颈挂银牌。人物即苗族古歌中的“央”（姜央）或祖先神像，端庄正面，常见于祭幡，象征祖先护佑后人。',
    tags: ['羽冠祖神', '苗族', '祖神', '几何'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p90', 'p91', 'p92', 'p93', 'p94', 'p95'] },
  { id: 'p90', name: '双凤朝阳纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p90.webp?v=1',
    lineImage: 'assets/line/p90.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意吉祥光明、夫妻和美',
    background: '方形。双凤相对盘旋，长尾卷草般舒展，中心八瓣太阳花，四角点缀蝴蝶与圆点。双凤朝阳寓意吉祥光明、夫妻和美，是苗族方巾中最常见的对称构图之一。',
    tags: ['双凤朝阳', '苗族', '蝴蝶', '太阳', '凤'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p91', 'p92', 'p93', 'p94', 'p95', 'p96'] },
  { id: 'p91', name: '芦笙舞祭司人物纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p91.webp?v=1',
    lineImage: 'assets/line/p91.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '深蓝底侧面人物',
    background: '深蓝底侧面人物。头戴斗笠/伞盖式羽冠，身着几何纹衣裤，手持芦笙长管、作吹奏状。芦笙是苗族踩花山、跳月等祭祀歌舞的核心乐器，此纹记录了祭司（芦笙师）的形象，极具民俗史价值。',
    tags: ['芦笙舞祭司人物', '苗族', '祭祀', '芦笙', '几何'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p92', 'p93', 'p94', 'p95', 'p96', 'p97'] },
  { id: 'p92', name: '十字四鱼团花纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p92.webp?v=1',
    lineImage: 'assets/line/p92.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '深蓝底十字对称',
    background: '深蓝底十字对称。上下左右四条卷鱼相对，中心十字骨饰以花苞纹。鱼纹十字分布，象征“四方有余”，构图方正稳重，适合作为被面、方帕中心纹。',
    tags: ['十字四鱼团花', '苗族', '鱼', '团花'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p93', 'p94', 'p95', 'p96', 'p97', 'p58'] },
  { id: 'p93', name: '蝴蝶妈妈纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p93.webp?v=1',
    lineImage: 'assets/line/p93.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意始祖护佑孩童健康成长',
    background: '深蓝底单只大蝴蝶。长卷曲触角，翅膀以回纹、网格纹与圆点分块装饰。蝴蝶妈妈是苗族始祖图腾，单蝶独立纹常绣于童装背扇中央，寓意始祖护佑孩童健康成长。',
    tags: ['蝴蝶妈妈', '苗族', '蝴蝶', '背扇', '回纹'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p94', 'p95', 'p96', 'p97', 'p58', 'p59'] },
  { id: 'p94', name: '三色鸟眼涡纹方巾', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔西北·黔西', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p94.webp?v=1',
    lineImage: 'assets/line/p94.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '黑底、宝蓝、赭棕三色方巾',
    background: '黑底、宝蓝、赭棕三色方巾。中心四面对称兽眼／鸟眼纹，外圈卷涡雷纹，边框连续卷草太阳花。三色相套、对比强烈，风格狞厉古朴，是黔西北苗族典型样式。',
    tags: ['苗族', '太阳', '鸟', '卷草'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p95', 'p96', 'p97', 'p58', 'p59', 'p60'] },
  { id: 'p95', name: '撮泰吉神面·牛角铜鼓纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p95.webp?v=1',
    lineImage: 'assets/line/p95.webp?v=1',
    source: '西江千户苗寨背扇',
    meaning: '黑底金线',
    background: '黑底金线。面具形：双牛角冲天，大圆眼如铜鼓鼓钉，鼻嘴作回纹几何，下方垂流苏，四周饰回纹边。造型融合了彝族撮泰吉面具与苗族铜鼓符号，象征驱邪纳吉的祖灵面具。',
    tags: ['苗族', '铜鼓', '面具'], colors: ['#7a1410', '#c92a23', '#d6a64b', '#1c3a6e', '#fbf6ec'], similar: ['p96', 'p97', 'p58', 'p59', 'p60', 'p61'] },
  { id: 'p96', name: '双鱼戏蝶纹（方巾）', alias: '方巾', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '贵州', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p96.webp?v=1',
    lineImage: 'assets/line/p96.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意婚姻美满、族群繁衍',
    background: '方形。中心双鱼卷涡相抱，四角各一只展翅蝴蝶，边框双层线脚。双鱼象征阴阳相交、男女相合，蝴蝶妈妈居中作媒，寓意婚姻美满、族群繁衍。',
    tags: ['双鱼戏蝶', '苗族', '蝴蝶妈妈', '蝴蝶', '鱼'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p97', 'p58', 'p59', 'p60', 'p61', 'p62'] },
  { id: 'p97', name: '卷草铜钱纹', alias: '', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·台江', craft: '陶艺雕刻', era: '传统',
    image: 'assets/patterns/p97.webp?v=1',
    lineImage: 'assets/line/p97.webp?v=1',
    source: '《贵州民族纹样图集》用户提供的苗族传统纹样素材',
    meaning: '寓意财源绵延、吉祥不断',
    background: '黑底彩色辫线局部。蓝、紫、白、红丝线盘绕成卷草纹与方孔铜钱纹，纹路凸起如浮雕。台江、施洞一带常以铜钱、卷草入纹，寓意财源绵延、吉祥不断。',
    tags: ['缠绣卷草铜钱', '苗族', '铜钱', '卷草'], colors: ['#7a1410', '#c92a23', '#d6a64b', '#1c3a6e', '#fbf6ec'], similar: ['p58', 'p59', 'p60', 'p61', 'p62', 'p63'] },
  /* ↑↑↑ 图集导入结束 ↑↑↑ */
  { id: 'p17', name: '青莲曼陀罗', alias: 'Mandala、莲花轮', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p17.webp?v=7',
    lineImage: 'assets/line/p17.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '清净、圆满、内心平衡', background: '曼陀罗（Mandala）源自梵语，意为‘圆’，在印度教与佛教中象征宇宙秩序与冥想时的精神中心。此纹以青绿为主调，花瓣层叠向外放射，层层递进的圆形结构寓意万法归一、生生不息，常用于静心空间与文创装饰。',
    tags: ["曼陀罗", "莲花", "青绿", "冥想", "对称", "圆形"], colors: ["#7daeac", "#57858b", "#ffd9b5", "#cbddd9"],
    similar: ["p19", "p23", "p25", "p27", "p18"] },

  { id: 'p18', name: '朱红花卉纹', alias: '十字花、四叶纹', cat: 'creative', sub: '花卉纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p18.webp?v=7',
    lineImage: 'assets/line/p18.webp?v=2',
    carveImage: 'assets/carve/p18.webp?v=3',
    source: '用户提供创意装饰纹样素材', meaning: '繁荣、四方来福、生命力', background: '以十字对称布局的四瓣花卉为核心，叶片脉络清晰，边缘饰以连珠纹。此类纹样常见于东欧民俗与波西米亚织物，既有伊斯兰几何的秩序感，又饱含自然主义的生长张力，象征四季轮回与家族的绵延。',
    tags: ["花卉", "十字对称", "朱红", "民俗", "四叶"], colors: ["#82323d", "#b46c53", "#bcbfa4", "#ffffef"],
    similar: ["p44", "p17"] },

  { id: 'p19', name: '夜光环形曼陀罗', alias: '暗底花轮、星辰纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p19.webp?v=7',
    lineImage: 'assets/line/p19.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '神秘、宇宙、永恒轮回', background: '深色底上饰以暖金与暗红的同心圆花纹，中心如星芒向外扩散。曼陀罗的环形结构在心理学中被视为‘自性’的象征，能帮助观者聚焦中心、回归平静；此纹色彩浓郁，适合营造神秘而庄重的空间氛围。',
    tags: ["曼陀罗", "暗底", "星辰", "神秘", "暖金"], colors: ["#511f2c", "#784e46", "#917262", "#b09b80", "#d0daa3"],
    similar: ["p17", "p23", "p25", "p27", "p18"] },

  { id: 'p20', name: '碧泉宝相纹', alias: '八瓣宝相、青玉纹', cat: 'creative', sub: '宝相花', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p20.webp?v=7',
    lineImage: 'assets/line/p20.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '吉祥、富贵、圣洁圆满', background: '宝相花是中国传统吉祥纹样之一，由牡丹、莲花等花瓣层叠放射而成，寓意富贵吉祥。此纹吸收宝相花的对称骨架，以碧青与嫩绿为主色，如清泉涌动，既有东方雅韵，又具现代装饰的明快节奏。',
    tags: ["宝相花", "八瓣", "青绿", "吉祥", "东方"], colors: ["#41756f", "#6eba82", "#9bf0e3", "#fffdff"],
    similar: ["p31", "p38", "p17"] },

  { id: 'p21', name: '薄荷卷云', alias: '云气纹、水波纹', cat: 'creative', sub: '卷云纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p21.webp?v=7',
    lineImage: 'assets/line/p21.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '升腾、如意、流动不息', background: '卷云纹是中国传统纹样中最古老的母题之一，线条婉转流动，象征云气升腾、瑞意连绵。此纹以薄荷绿演绎传统卷云，漩涡相互缠绕，既像水波又像祥云，常用于家居软装与文创包装，传递清新灵动之感。',
    tags: ["卷云", "云气", "薄荷绿", "流动", "传统"], colors: ["#6db094", "#b8d9cb", "#f9fcfb"],
    similar: ["p17"] },

  { id: 'p22', name: '粉彩团花', alias: '圆形花卉、团纹', cat: 'creative', sub: '团花纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p22.webp?v=7',
    lineImage: 'assets/line/p22.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '团圆、美满、花好月圆', background: '团花纹以圆形为外框，内填花卉、枝叶，是中国传统织物与瓷器常见纹样，寓意团圆美满。此纹用粉彩色调重新演绎，花瓣层叠如玫瑰绽放，柔和而不失层次，适合女性化、温馨风格的装饰场景。',
    tags: ["团花", "粉彩", "玫瑰", "团圆", "柔美"], colors: ["#936a6e", "#c28b8e", "#d8d1c1", "#ffffda"],
    similar: ["p30", "p37", "p45", "p17"] },

  { id: 'p23', name: '暖秋曼陀罗', alias: '丰收轮、秋花纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p23.webp?v=7',
    lineImage: 'assets/line/p23.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '丰收、感恩、循环往复', background: '以暖黄、橄榄绿与赭石色构成秋日基调，中心花轮向外层叠，如同丰收的果实层层展开。曼陀罗的同心圆结构象征时间的循环与自然的节律，适合用于秋季主题、文创礼品与咖啡馆装饰。',
    tags: ["曼陀罗", "秋色", "丰收", "暖黄", "自然"], colors: ["#6f584e", "#919171", "#c2d0ac", "#ffdfa3", "#ffffe6"],
    similar: ["p17", "p19", "p25", "p27", "p18"] },

  { id: 'p24', name: '波斯星盘', alias: '几何星纹、阿拉伯花纹', cat: 'creative', sub: '波斯几何', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p24.webp?v=7',
    lineImage: 'assets/line/p24.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '秩序、无限、神圣几何', background: '波斯与伊斯兰装饰艺术擅长以几何图形构建无限延展的图案，星形、菱形与藤蔓交织，象征宇宙的秩序与和谐。此纹中心为八角星，外围环绕几何花瓣，色彩沉稳，带有浓厚的中亚与北非风情。',
    tags: ["波斯", "几何", "星纹", "伊斯兰", "秩序"], colors: ["#4e8c78", "#c19964", "#d1d399", "#6f575e"],
    similar: ["p36", "p17"] },

  { id: 'p25', name: '紫晶曼陀罗', alias: '紫轮花、水晶纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p25.webp?v=7',
    lineImage: 'assets/line/p25.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '灵性、直觉、高贵神秘', background: '紫色在东西方文化中都与灵性、高贵相关。此曼陀罗以紫红与玫粉为主调，层层花瓣如水晶切面般放射，中心聚焦而边缘舒展，既有波西米亚的自由气质，又带有一丝神秘的宗教仪式感。',
    tags: ["曼陀罗", "紫色", "灵性", "波西米亚", "神秘"], colors: ["#9b1c45", "#8c5d63", "#bcb79c", "#ffffbe"],
    similar: ["p17", "p19", "p23", "p27", "p18"] },

  { id: 'p26', name: '繁花似锦', alias: '印度花轮、 Rangoli', cat: 'creative', sub: '印度装饰', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p26.webp?v=7',
    lineImage: 'assets/line/p26.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '喜庆、繁荣、生命绽放', background: '印度传统地画（Rangoli）与曼陀罗常以鲜艳色彩迎接节庆，象征吉祥与欢迎。此纹中心饰以放射花瓣，外围环绕几何边饰，色彩饱和热烈，如节日庆典般充满活力，适合文创、服饰与节庆装饰。',
    tags: ["印度", "花轮", "Rangoli", "喜庆", "浓艳"], colors: ["#993575", "#687877", "#f1e7db", "#f8ffff"],
    similar: ["p17"] },

  { id: 'p27', name: '粉绿曼陀罗', alias: '春之轮、花环纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p27.webp?v=7',
    lineImage: 'assets/line/p27.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '春天、新生、温柔力量', background: '粉与绿的对比既有春日的娇嫩，又带有一丝波普的活泼。曼陀罗的同心圆结构在此被柔化成花瓣与叶片的交替层叠，象征生命从中心萌发、向外生长，适合用于美妆、文创与生活方式品牌。',
    tags: ["曼陀罗", "粉绿", "春日", "新生", "活泼"], colors: ["#ec2268", "#f77f53", "#bf7871", "#adc9a0", "#ffc253"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p28', name: '青花角花', alias: '如意角花、边角纹', cat: 'creative', sub: '角花纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p28.webp?v=7',
    lineImage: 'assets/line/p28.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '边角守护、如意吉祥', background: '角花是中国传统装饰中用于填补四角、平衡画面的纹样，常与中心团花呼应。此纹采用青花纹样经典的蓝白配色，四角饰以如意云头，中心为缠枝花卉，既有中式对称之美，又适合现代边框与角标设计。',
    tags: ["角花", "青花", "如意", "蓝白", "中式"], colors: ["#543326", "#917461", "#9ab7a2", "#fff3e0"],
    similar: ["p34", "p17"] },

  { id: 'p29', name: '幻彩星芒', alias: '星爆纹、放射纹', cat: 'creative', sub: '星芒纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p29.webp?v=7',
    lineImage: 'assets/line/p29.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '光芒、希望、能量爆发', background: '星芒纹以中心向外放射的尖锐线条为特征，常见于 Art Deco 与波西米亚装饰。此纹用紫、粉、橙三色交织成星爆形态，充满动感与能量，象征突破与希望，适合潮牌、海报与数字艺术场景。',
    tags: ["星芒", "放射", "幻彩", "ArtDeco", "能量"], colors: ["#4d4f5d", "#a1baad", "#e6e2d3", "#fcffff"],
    similar: ["p17"] },

  { id: 'p30', name: '花鸟团纹', alias: '团花花鸟、锦绣纹', cat: 'creative', sub: '团花纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p30.webp?v=7',
    lineImage: 'assets/line/p30.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '鸟语花香、富贵吉祥', background: '此纹将中国传统团花与花鸟元素结合，中心牡丹盛放，蝴蝶与小鸟环绕，边缘饰以卷草纹。团花象征圆满，花鸟寓意生机，整体色彩浓丽，既有纹样的质感，又适合作为文创、包装与装饰画。',
    tags: ["团花", "花鸟", "牡丹", "富贵", "传统"], colors: ["#98313d", "#0f7870", "#bf7637", "#caac92", "#ffb96c"],
    similar: ["p22", "p37", "p45", "p17"] },

  { id: 'p31', name: '蓝金宝相纹', alias: '蓝金轮、富贵花', cat: 'creative', sub: '宝相花', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p31.webp?v=7',
    lineImage: 'assets/line/p31.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '尊贵、祥瑞、金玉满堂', background: '宝相花常与金银线搭配，营造富丽堂皇的视觉效果。此纹以靛蓝为底，金橙勾边，层层花瓣如宝石镶嵌，既有敦煌壁画的华美，又适合现代高端包装与文创产品，传递尊贵与祥瑞之意。',
    tags: ["宝相花", "蓝金", "敦煌", "尊贵", "华丽"], colors: ["#8d2335", "#0f6c68", "#a96733", "#8c9c7a", "#ffad54"],
    similar: ["p20", "p38", "p17"] },

  { id: 'p32', name: '朱红牡丹剪纸', alias: '窗花牡丹、剪纸纹', cat: 'creative', sub: '剪纸纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p32.webp?v=7',
    lineImage: 'assets/line/p32.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '富贵、喜庆、民间祝福', background: '中国剪纸以单色镂空为特点，牡丹象征富贵，常用于节庆窗花与喜帖。此纹以深红为主调，花瓣与卷草相互缠绕，镂空感强烈，既保留了民间剪纸的质朴喜庆，又具有现代图形设计的装饰性。',
    tags: ["剪纸", "牡丹", "朱红", "窗花", "喜庆"], colors: ["#7c1019", "#7d010e", "#a96b69", "#ede9dd"],
    similar: ["p17"] },

  { id: 'p33', name: '缠枝花卉', alias: '唐草纹、卷草花', cat: 'creative', sub: '缠枝纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p33.webp?v=7',
    lineImage: 'assets/line/p33.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '生生不息、连绵不绝', background: '缠枝纹以S形藤蔓连绵不断为特征，起源于卷草纹，唐宋时期发展为唐草纹，广泛应用于瓷器、织物与建筑。此纹以粉色玫瑰为主花，枝叶婉转缠绕，象征生命的延续与繁荣，是经典的装饰母题。',
    tags: ["缠枝", "唐草", "玫瑰", "连绵", "经典"], colors: ["#b07d77", "#d0b3b0", "#f3edec"],
    similar: ["p49", "p17"] },

  { id: 'p34', name: '蓝草角花', alias: '青花边角、回纹角花', cat: 'creative', sub: '角花纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p34.webp?v=7',
    lineImage: 'assets/line/p34.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '边角生花、四平八稳', background: '角花用于装饰画面的四角，使整体构图更加稳定完整。此纹以青花蓝为主色，四角饰以卷草如意，中心为圆形花卉，蓝白相间、清雅宜人，适合作为边框、角标或茶包装等中式风格设计。',
    tags: ["角花", "青花", "卷草", "蓝白", "稳定"], colors: ["#8f4b49", "#bd6d5d", "#dcb0a0"],
    similar: ["p28", "p17"] },

  { id: 'p35', name: '绿金曼陀罗', alias: '森林轮、自然纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p35.webp?v=7',
    lineImage: 'assets/line/p35.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '自然、治愈、回归本真', background: '绿色系曼陀罗常与森林、疗愈主题相关，象征生命的循环与自然的庇护。此纹以黄绿为主调，叶片与花瓣交错成环，色彩明快温暖，适合民宿、瑜伽馆与自然生活方式品牌的视觉装饰。',
    tags: ["曼陀罗", "绿金", "自然", "治愈", "森林"], colors: ["#58724c", "#3e926d", "#a8bc48", "#ced741", "#f5f7e9"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p36', name: '波斯太阳轮', alias: '太阳花、伊朗纹', cat: 'creative', sub: '波斯几何', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p36.webp?v=7',
    lineImage: 'assets/line/p36.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '光明、能量、永恒运转', background: '太阳轮是跨文化常见的神圣符号，在波斯、印度与中亚艺术中常以几何花瓣呈现。此纹中心为八角星，外围环绕扇形花瓣，蓝橙对比鲜明，既有伊斯兰几何的精密，又充满太阳的炽烈能量。',
    tags: ["太阳轮", "波斯", "几何", "蓝橙", "能量"], colors: ["#8a3e4c", "#467a92", "#87c8d0", "#ffb560", "#ffffed"],
    similar: ["p24", "p17"] },

  { id: 'p37', name: '青绿团花', alias: '青玉团纹、冰裂纹', cat: 'creative', sub: '团花纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p37.webp?v=7',
    lineImage: 'assets/line/p37.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '清雅、高洁、冰清玉洁', background: '以青绿与白色为主调，团花中心如冰裂纹理向外舒展，带有宋代瓷器的清雅气质。团花的圆满外形与冰裂纹的细腻内质形成对比，象征外圆内方、温润如玉，适合茶器、文创与女性品牌。',
    tags: ["团花", "青绿", "冰裂", "清雅", "瓷器"], colors: ["#86afad", "#a1cdc6", "#cae4db", "#fffcf5"],
    similar: ["p22", "p30", "p45", "p17"] },

  { id: 'p38', name: '黄绿宝相纹', alias: '春日宝相、嫩叶纹', cat: 'creative', sub: '宝相花', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p38.webp?v=7',
    lineImage: 'assets/line/p38.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '希望、繁荣、春意盎然', background: '黄绿色调的宝相花如春日新叶，充满向上的生命力。宝相花本身由多种花瓣层叠而成，象征百花齐放、万象更新，此纹以明快的黄绿橙为主色，适合春季营销、文创与年轻化品牌。',
    tags: ["宝相花", "黄绿", "春日", "希望", "活力"], colors: ["#618d5c", "#61cc71", "#9ae6be", "#fffef4"],
    similar: ["p20", "p31", "p17"] },

  { id: 'p39', name: '烈焰云纹', alias: '火焰纹、火珠纹', cat: 'creative', sub: '火焰纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p39.webp?v=7',
    lineImage: 'assets/line/p39.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '热情、力量、驱邪纳福', background: '火焰纹是中国传统吉祥纹样，常见于佛教造像、建筑脊饰与青铜器，象征光明、热情与驱邪。此纹以红色线条勾勒火焰升腾之态，中心似宝珠，整体如烈火燃烧，适合用于节庆、餐饮与运动品牌。',
    tags: ["火焰纹", "火珠", "红色", "热情", "传统"], colors: ["#e77060", "#f6cbc5", "#fefbfb"],
    similar: ["p17"] },

  { id: 'p40', name: '薄荷曼陀罗', alias: '清凉轮、夏日纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p40.webp?v=7',
    lineImage: 'assets/line/p40.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '清凉、宁静、夏日治愈', background: '薄荷绿与白色的搭配带来清凉视觉感受，曼陀罗的同心圆结构在此被简化为花瓣与露珠的重复，如同夏日清晨的荷叶。此纹适合夏日主题、清凉饮品与SPA养生类视觉设计。',
    tags: ["曼陀罗", "薄荷", "清凉", "夏日", "治愈"], colors: ["#658e7b", "#7fccad", "#c5e7b6", "#fff8ee"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p41', name: '蓝调曼陀罗', alias: '海洋轮、水波纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p41.webp?v=7',
    lineImage: 'assets/line/p41.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '深邃、宁静、包容', background: '蓝色系曼陀罗常与水、天空、冥想相关，象征深邃与包容。此纹以不同深浅的蓝构成同心圆，如同海洋涟漪，中心聚焦而边缘扩散，适合海洋主题、冥想应用与科技品牌的视觉表达。',
    tags: ["曼陀罗", "蓝色", "海洋", "宁静", "包容"], colors: ["#6175af", "#b8c3e7", "#e1e6f5"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p42', name: '青花曼陀罗', alias: '蓝白轮、瓷花纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p42.webp?v=7',
    lineImage: 'assets/line/p42.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '典雅、高洁、东方韵味', background: '将曼陀罗的圆形结构与青花瓷的蓝白配色结合，既有异域的神秘感，又有东方的清雅气质。此纹中心如花蕊，外围花瓣如瓷片开裂，适合新中式、文创与茶酒包装设计。',
    tags: ["曼陀罗", "青花", "蓝白", "东方", "典雅"], colors: ["#5386b8", "#6e9bc4", "#e6eef5"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p43', name: '绿茵曼陀罗', alias: '森林花轮、叶纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p43.webp?v=7',
    lineImage: 'assets/line/p43.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '生机、平衡、自然和谐', background: '以深浅绿色叶片构成曼陀罗的同心圆，每片叶子都如独立的生命单元，共同组成完整的图案。绿色象征生机与平衡，此纹适合环保、有机产品与户外品牌的视觉传达。',
    tags: ["曼陀罗", "绿色", "自然", "生机", "环保"], colors: ["#618d5c", "#61cc71", "#9ae6be"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p44', name: '珊瑚花卉纹', alias: '海葵纹、海洋花', cat: 'creative', sub: '花卉纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p44.webp?v=7',
    lineImage: 'assets/line/p44.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '温柔、活力、海洋之美', background: '珊瑚色与橙红色的花瓣层层舒展，形似海底珊瑚或盛开的海葵。此类纹样将自然界的有机形态抽象为装饰图形，象征生命的柔韧与活力，适合美妆、饰品与海滨主题设计。',
    tags: ["花卉", "珊瑚", "橙红", "海洋", "活力"], colors: ["#8d2e52", "#d89670", "#d0e5dc"],
    similar: ["p18", "p17"] },

  { id: 'p45', name: '黄绿花轮', alias: '向日葵轮、丰收纹', cat: 'creative', sub: '团花纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p45.webp?v=7',
    lineImage: 'assets/line/p45.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '向阳、丰收、积极乐观', background: '黄绿色调让人联想到向日葵与麦田，中心花轮向外放射，如同阳光普照。团花的圆满外形寓意丰收与圆满，此纹色彩明亮，适合农业、食品与儿童类品牌的视觉设计。',
    tags: ["团花", "黄绿", "丰收", "向阳", "积极"], colors: ["#894e43", "#5d916e", "#ced685", "#ffffda"],
    similar: ["p22", "p30", "p37", "p17"] },

  { id: 'p46', name: '淡雅曼陀罗', alias: '裸粉轮、奶茶纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p46.webp?v=7',
    lineImage: 'assets/line/p46.webp?v=1',
    source: '用户提供创意装饰纹样素材', meaning: '温柔、治愈、生活美学', background: '低饱和度的粉、米、灰绿构成柔和的曼陀罗，没有强烈的色彩对比，却更显精致与温度。此类纹样深受北欧与日式生活美学影响，象征慢生活与内心平和，适合家居、文创与生活方式品牌。',
    tags: ["曼陀罗", "淡雅", "裸粉", "治愈", "生活美学"], colors: ["#677364", "#b1b392", "#d6dfc4", "#ffe6d0"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p47', name: '暖紫曼陀罗', alias: '落日轮、晚霞纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p47.webp?v=7',
    lineImage: 'assets/line/p47.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '浪漫、幻想、温暖归宿', background: '橙、紫、粉的渐变搭配如落日晚霞，曼陀罗的圆形结构象征一天的圆满落幕。暖紫色调既有浪漫幻想的气质，又带有一丝成熟韵味，适合香水、珠宝与女性化品牌设计。',
    tags: ["曼陀罗", "暖紫", "落日", "浪漫", "晚霞"], colors: ["#7e4059", "#8b7289", "#da6f42", "#d9beba"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p48', name: '橄榄曼陀罗', alias: '大地轮、游牧纹', cat: 'creative', sub: '曼陀罗', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p48.webp?v=7',
    lineImage: 'assets/line/p48.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '质朴、沉稳、游牧精神', background: '橄榄绿、土黄与棕色的组合带有浓厚的大地色系，让人联想到北非、中亚的地毯与织物。曼陀罗在此呈现为游牧民族常用的中心放射图案，象征对土地的敬畏与迁徙中的精神家园。',
    tags: ["曼陀罗", "大地色", "游牧", "质朴", "民族"], colors: ["#595245", "#83866a", "#bc9a4a", "#bdc6a4", "#ffffe9"],
    similar: ["p17", "p19", "p23", "p25", "p18"] },

  { id: 'p49', name: '翠叶缠枝', alias: '蔓草纹、卷叶纹', cat: 'creative', sub: '缠枝纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p49.webp?v=7',
    lineImage: 'assets/line/p49.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '繁茂、长久、生生不息', background: '缠枝纹以藤蔓、叶片连绵不断为特征，是中国传统‘三友’、‘四君子’等植物题材的重要表现形式。此纹以翠绿色叶片缠绕成S形波状，象征事业与生命的长久延续，适合文创、包装与室内装饰。',
    tags: ["缠枝", "蔓草", "翠绿", "繁茂", "长久"], colors: ["#6db194", "#bdddd0", "#f9fcfb"],
    similar: ["p33", "p17"] },

  { id: 'p50', name: '蓝卷草纹', alias: '茛苕纹、忍冬纹', cat: 'creative', sub: '卷草纹', ethnic: '创意装饰', region: '多元文化融合', craft: '数字矢量 / 装饰绘画', era: '当代', render: renderCreative,
    image: 'assets/patterns/p50.webp?v=7',
    lineImage: 'assets/line/p50.webp?v=2',
    source: '用户提供创意装饰纹样素材', meaning: '优雅、永恒、西方古典', background: '卷草纹（Acanthus/Arabesque）源自古希腊罗马的茛苕叶，后传入伊斯兰世界发展为阿拉伯藤蔓纹，象征永恒与优雅。此纹以蓝色线条勾勒出连续的涡卷与叶片，适合欧式古典、轻奢与现代简欧风格设计。',
    tags: ["卷草纹", "茛苕", "蓝调", "优雅", "古典"], colors: ["#528672", "#5fd1b0", "#d8f1a5"],
    similar: ["p17"] },

  { id: 'p01', name: '蝴蝶妈妈', alias: '蝶母纹、苗祖纹', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·雷山', craft: '陶艺雕刻', era: '清末民初', render: renderButterflyMom,
    image: 'assets/patterns/p01.webp?v=7',
    source: '黔东南雷山县施洞镇龙船节百鸟衣纹样，采集于龙通花家', meaning: '始祖神、孕育万物、族群繁衍', background: '苗族古歌《枫木歌》载：蝴蝶妈妈生于枫木树心，与水泡游方（恋爱），生下12个蛋，其中包括人类始祖姜央、雷公、龙、牛、虎等。蝴蝶因此成为苗族最高神祇，在百鸟衣、衣饰中无处不在。以中心对称八角放射为特征，四翅饰圆、方、漩涡，象征天地四方。',
    tags: ['蝴蝶', '祖先', '八角', '对称', '百鸟衣', '始祖'], colors: ['#c92a23','#7a1410','#ffe7a8','#d6a64b','#f6d6b8','#1f1410'],
    similar: ['p02','p16','p09','p07','p15'] },

  { id: 'p02', name: '百鸟衣·鸾凤', alias: '对鸟纹、鸾凤和鸣', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·施洞', craft: '陶艺雕刻', era: '清代', render: renderBird,
    image: 'assets/patterns/p02.webp?v=7',
    source: '施洞镇偏寨村百鸟衣衣袖纹样', meaning: '族群迁徙、自由、信使', background: '施洞苗族百鸟衣为十二年一届的鼓藏节祭服，每件寿衣缀上百种鸟纹。鸟在苗族古歌中是族群迁徙的引路人，引族人过江、越岭、寻得安身之所。此鸾凤纹鸟首高昂、双翅展开，翅羽内填点状装饰，呈祥瑞之象。',
    tags: ['鸟', '鸾凤', '鼓藏节', '迁徙', '百鸟衣', '对鸟'], colors: ['#1c3a6e','#274a86','#e23a2e','#fbf6ec','#d6a64b'],
    similar: ['p01','p09','p16','p03','p07'] },

  { id: 'p03', name: '鱼跃图', alias: '魚纹、年年有餘', cat: 'theme', sub: '鱼', ethnic: '苗族', region: '黔东南·西江', craft: '陶艺雕刻', era: '民国', render: renderFish,
    image: 'assets/patterns/p03.webp?v=7',
    source: '西江千户苗寨背扇', meaning: '富足、多子、年年有余', background: '鱼在苗族文化中经历多层含义：枫木→蝴蝶→鱼→人，鱼是蝴蝶的后代、人的前身。苗语“鱼”与“余”谐音。此纹样鱼身饱满，鱼尾呈分叉如意形，鱼鳞细密排布、层层错落，层次丰富。',
    tags: ['鱼', '年年有余', '鳞纹'], colors: ['#c92a23','#7a1410','#ffe7a8','#d6a64b','#1f1410'],
    similar: ['p09','p01','p02','p13','p16'] },

  { id: 'p04', name: '蟠龙出海', alias: '盘龙、苗龙', cat: 'theme', sub: '龙', ethnic: '苗族', region: '黔东南·台江', craft: '陶艺雕刻', era: '清代', render: renderDragon,
    image: 'assets/patterns/p04.webp?v=7',
    source: '台江县施洞镇苗族女盛装袖片', meaning: '守护、力量、风调雨顺', background: '苗族龙与汉族龙大异其趣：苗龙无角或少角，身形更短、更近牛蛇。此蟠龙为典型施洞风格——牛头、鱼鳞、蛇身相合，龙身盘曲衔火珠，鳞片逐格填色，层次分明。',
    tags: ['龙', '蟠龙', '施洞', '火珠'], colors: ['#c92a23','#7a1410','#ffe7a8','#1c3a6e','#1f1410'],
    similar: ['p01','p13','p09','p07','p15'] },

  { id: 'p05', name: '安顺漩涡纹', alias: '太阳纹、蓝靛花', cat: 'craft', sub: '蓝白', ethnic: '汉族、布依族', region: '黔中·安顺', craft: '陶艺雕刻', era: '明至今', render: renderWax,
    image: 'assets/patterns/p05.webp?v=7',
    source: '安顺市黄果树镇传统纹样', meaning: '太阳崇拜、生生不息', background: '以靛蓝为底、白线勾勒，漩涡中心象征太阳，四方蝴蝶为引魂使。蓝白相映，纹样疏朗。此纹在安顺一带传承六百余年，2022 年列入国家级非遗。',
    tags: ['安顺', '蓝靛', '漩涡', '太阳', '蝴蝶'], colors: ['#1c3a6e','#274a86','#fbf6ec','#d6a64b','#5a7a9a'],
    similar: ['p13','p10','p08','p05','p07'] },

  { id: 'p06', name: '八勾花纹', alias: '八芒花、勾藤纹', cat: 'ethnic', sub: '侗族', ethnic: '侗族', region: '黔东南·黎平', craft: '侗锦', era: '近代', render: renderScroll,
    image: 'assets/patterns/p06.webp?v=7',
    source: '黎平县肇兴侗寨传统侗锦被面', meaning: '绵延不绝、家族兴盛', background: '八勾花是侗乡最经典的母题——八条卷草藤蔓向八方生长，象征侗家“萨岁”（祖母神）对后代的护佑。纹样以蓝、棕为基调，卷草舒展，恬静从容，多见于被面与背扇中心。',
    tags: ['侗锦', '卷草', '八方', '藤蔓', '黎平'], colors: ['#7a1410','#1c3a6e','#d6a64b','#fbf6ec','#3a2620'],
    similar: ['p08','p05','p10','p13','p15'] },

  { id: 'p07', name: '太阳花饰', alias: '银花、八角太阳', cat: 'craft', sub: '器饰', ethnic: '苗族', region: '黔东南·雷山', craft: '陶艺雕刻', era: '近代', render: renderSilver,
    image: 'assets/patterns/p07.webp?v=7',
    source: '雷山县西江千户苗寨苗族银匠世家作品', meaning: '驱邪、光明、护身', background: '苗族盛装可重达十五公斤，帽饰正中必饰太阳花——八芒放射、四向小圆包裹，由匠人一锤一錾敲出。苗族认为银可辟邪，婴儿满月挂银锁，姑娘出嫁佩全套。太阳花代表“光明护体”，是最考究功夫的部件。',
    tags: ['太阳花', '八角', '錾刻', '西江'], colors: ['#1f1410','#7a1410','#d6a64b','#ffe7a8','#e23a2e'],
    similar: ['p01','p02','p13','p10','p05'] },

  { id: 'p08', name: '回纹雷山', alias: '雷纹、回字纹', cat: 'history', sub: '几何', ethnic: '苗族', region: '黔东南·雷山', craft: '陶艺雕刻', era: '明末', render: renderHuiwen,
    image: 'assets/patterns/p08.webp?v=7',
    source: '雷公山地区苗族围腰', meaning: '连绵不绝、吉祥长寿', background: '回纹起源于商周青铜器的云雷纹，传入苗疆后融入本地纹样体系。回纹以细密方格为单元，正面十字交叉、背面平行直线。在雷山苗族中多用于围腰底边、衣袖接缝，象征福运绵延不绝。',
    tags: ['回纹', '几何', '雷山', '云雷纹'], colors: ['#1c3a6e','#3a5a8c','#fbf6ec','#e23a2e','#d6a64b'],
    similar: ['p06','p10','p13','p05','p08'] },

  { id: 'p09', name: '鱼鸟合体', alias: '鱼鸟纹、创世图', cat: 'theme', sub: '古歌', ethnic: '苗族', region: '黔东南·施秉', craft: '陶艺雕刻', era: '清代', render: renderFishBird,
    image: 'assets/patterns/p09.webp?v=7',
    source: '施秉县双井镇苗族盛装前襟纹样', meaning: '创世、兄妹成婚、人类繁衍', background: '苗族古歌《枫木歌》载：洪水过后，仅存兄妹二人。为繁衍人类，妹妹绣鱼身上、哥哥绣鸟身下，合体为鱼鸟图。此纹是苗族创世叙事的核心图像符号，在施秉、剑河一带女盛装上世代相传。',
    tags: ['鱼鸟', '创世', '洪水神话', '施秉'], colors: ['#c92a23','#7a1410','#ffe7a8','#d6a64b','#1c3a6e'],
    similar: ['p01','p02','p03','p16','p13'] },

  { id: 'p10', name: '布依八角星', alias: '铜鼓星、八角平安', cat: 'region', sub: '布依族', ethnic: '布依族', region: '黔西南·望谟', craft: '陶艺雕刻', era: '近代', render: renderStar8,
    image: 'assets/patterns/p10.webp?v=7',
    source: '望谟县桑郎镇布依被面', meaning: '八方平安、天地和合', background: '八角星是布依族铜鼓鼓面最常见的纹样。布依族"三月三"祭祖必击铜鼓，八角星对应"四面八方"的空间概念，也对应一年八节。此纹样以带状平铺方式呈现在婚嫁被面上，寓意夫妻和睦、家族八方来福。',
    tags: ['八角星', '铜鼓', '八方', '布依族'], colors: ['#1f1410','#3a2620','#fbf6ec','#d6a64b','#c92a23'],
    similar: ['p08','p06','p13','p07','p05'] },

  { id: 'p11', name: '水书·双鱼', alias: '水文字鱼、反书纹', cat: 'ethnic', sub: '水族', ethnic: '水族', region: '黔南·三都', craft: '水书马甲绣', era: '清末', render: renderShui,
    image: 'assets/patterns/p11.webp?v=7',
    source: '三都水族自治县中和镇纹样', meaning: '祖灵沟通、文字护身', background: '水族拥有独立文字体系（水书），由水书先生世代口耳相传。水书文字形似甲骨文但独立发展，部分字与汉字呈"反书"形态。水族妇女将水书文字绣入马甲、背带，以文字的力量护身辟邪。',
    tags: ['水书', '水族', '文字', '三都', '马甲绣'], colors: ['#1c3a6e','#274a86','#f6efe3','#e23a2e','#d6a64b'],
    similar: ['p01','p10','p05','p08','p13'] },

  { id: 'p12', name: '彝族虎头', alias: '虎纹、虎额王字', cat: 'ethnic', sub: '彝族', ethnic: '彝族', region: '黔西北·威宁', craft: '彝族贴布绣', era: '近代', render: renderTiger,
    image: 'assets/patterns/p12.webp?v=7',
    source: '威宁彝族回族苗族自治县板底乡童帽贴布', meaning: '驱邪、护魂、勇气', background: '彝族自称"虎族"，彝语称虎为"罗"，认为祖先死后化为虎灵。孩童帽顶必绣虎头，额书"王"字，双眼圆瞪，口吐利齿。采用贴布绣工艺——将各色布片剪成虎面，逐层粘贴绣牢，立体浮雕感极强。',
    tags: ['虎', '彝族', '驱邪', '童帽'], colors: ['#c92a23','#7a1410','#ffe7a8','#d6a64b','#1f1410'],
    similar: ['p04','p01','p13','p14','p16'] },

  { id: 'p13', name: '铜鼓漩涡', alias: '鼓面纹、同心圆', cat: 'theme', sub: '铜鼓', ethnic: '苗族、布依族', region: '黔南·贵定', craft: '陶艺雕刻', era: '明', render: renderSwirl,
    image: 'assets/patterns/p13.webp?v=7',
    source: '贵定县出土汉代铜鼓鼓面纹标本', meaning: '祭祀、通灵、族群纽带', background: '贵州是中国铜鼓出土最集中的地区之一，从汉代起铜鼓即用于祭祀、节庆。鼓面纹以同心圆漩涡为主体，内外多圈，圈间填圆点、尖角等几何纹。此纹样被后世匠人移植到衣饰上，保留铜鼓的节奏感。',
    tags: ['铜鼓', '漩涡', '同心圆', '汉代', '祭祀'], colors: ['#7a1410','#1c3a6e','#d6a64b','#fbf6ec','#3a2620'],
    similar: ['p05','p08','p10','p04','p06'] },

  { id: 'p14', name: '花山岩画', alias: '人形图、铜鼓图', cat: 'region', sub: '岩画', ethnic: '仡佬族', region: '黔北·务川', craft: '贴绣（仿岩画）', era: '当代', render: renderHuashan,
    image: 'assets/patterns/p14.webp?v=7',
    source: '务川仡佬族苗族自治县仿岩画贴布作品', meaning: '祖先记忆、仪式场景', background: '贵州境内有大量史前岩画遗存，画面以人形、铜鼓、动物为主，反映远古祭祀与狩猎场景。仡佬族当代艺术家以贴绣工艺再现岩画风格，用茶染布片剪成人形、鼓形，贴附在黑底布上，古拙厚重。',
    tags: ['岩画', '人形', '仡佬族', '贴绣', '史前'], colors: ['#7a1410','#3a2620','#f6efe3','#d6a64b','#1f1410'],
    similar: ['p12','p13','p10','p08','p04'] },

  { id: 'p15', name: '富贵牡丹', alias: '牡丹花、富贵花', cat: 'theme', sub: '花卉', ethnic: '苗族', region: '黔东南·凯里', craft: '陶艺雕刻', era: '近代', render: renderPeony,
    image: 'assets/patterns/p15.webp?v=7',
    source: '凯里市舟溪镇苗族盛装后背纹样', meaning: '富贵、繁荣、圆满', background: '牡丹纹是汉族文化输入苗疆的重要纹样。凯里舟溪苗族将牡丹与苗家蝴蝶母题融合——花瓣层叠如蝴蝶双翅、花心饰八角星。花瓣以细线劈丝绣制，层层堆叠，呈现丝绸光泽的浮雕效果。',
    tags: ['牡丹', '富贵', '舟溪', '花卉'], colors: ['#c92a23','#7a1410','#ffe7a8','#d6a64b','#e23a2e'],
    similar: ['p01','p02','p16','p06','p13'] },

  { id: 'p16', name: '蝴蝶纹', alias: '锡绣蝶、金属蝶', cat: 'theme', sub: '蝴蝶', ethnic: '苗族', region: '黔东南·雷公山', craft: '陶艺雕刻', era: '清末', render: renderButterfly,
    image: 'assets/patterns/p16.webp?v=7',
    source: '雷公山剑河县南寨乡女装肩片', meaning: '蜕变、重生、族群记忆', background: '蝴蝶纹以极薄的银灰色细条在藏青色底上盘出蝴蝶、漩涡等纹样，冷峻的金属光泽与温润的底色形成对比。此纹需逐条盘绕定型，一件盛装的纹样部分往往要两三年方能完成，是黔东南苗族最费工的装饰之一。',
    tags: ['蝴蝶', '金属绣', '剑河', '冷峻'], colors: ['#1c3a6e','#5a7a9a','#f6efe3','#7a1410','#d6a64b'],
    similar: ['p01','p02','p09','p03','p15'] },

  { id: 'p51', name: '蝴蝶妈妈·线稿', alias: '妹榜妹留、蝶母纹', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·丹寨', craft: '陶艺雕刻', era: '当代/传统', render: renderButterfly,
    image: 'assets/patterns/p51.webp?v=7',
    source: '用户提供苗族传统纹样线稿素材', meaning: '始祖神、生命起源、祖先庇佑', background: '苗族古歌《妹榜妹留》载：枫树心孕育出蝴蝶妈妈，她与水泡游方恋爱，生下十二个蛋，由鹡宇鸟孵化出人类始祖姜央及万物。蝴蝶因此被视为苗族最高神祇与共同祖先，传统纹样中的蝴蝶纹即是对始祖的追忆与祈福，寓意村寨安宁、子孙繁衍、五谷丰登。',
    tags: ['蝴蝶妈妈', '妹榜妹留', '祖先', '生命起源'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p01', 'p02', 'p03', 'p05', 'p08', 'p13'] },

  { id: 'p52', name: '蝴蝶妈妈·团花线稿', alias: '蝶母团花、十二生灵', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·雷山', craft: '陶艺雕刻', era: '清末民初', render: renderButterfly,
    image: 'assets/patterns/p52.webp?v=7',
    source: '用户提供苗族传统纹样线稿素材', meaning: '万物化生、母性力量、族群繁衍', background: '此纹以中心团花与环绕蝴蝶、鱼鸟构成，呼应《苗族古歌》中蝴蝶妈妈生下十二蛋、孵出十二生灵的创世叙事。团花象征宇宙中心与生命源头，蝴蝶与鱼鸟则是三位一体始祖神（枫树—蝴蝶—鹡宇鸟）的视觉表达，体现苗族对自然共生与母性崇拜的集体记忆。',
    tags: ['蝴蝶妈妈', '团花', '十二蛋', '古歌', '母性'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p01', 'p02', 'p03', 'p05', 'p08', 'p13'] },

  { id: 'p53', name: '鹡宇鸟·百鸟衣神鸟', alias: '鹊宇鸟、创世神鸟', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·榕江', craft: '陶艺雕刻', era: '清代', render: renderBird,
    image: 'assets/patterns/p53.webp?v=7',
    source: '用户提供苗族传统纹样线稿素材', meaning: '生命守护、传宗接代、族群迁徙', background: '《苗族古歌》中，蝴蝶妈妈生下十二个蛋后不会孵化，由鹡宇鸟历时三年孵出人类祖先姜央及世间万物，因此鹡宇鸟是苗族创世神话中的核心神鸟。苗族自称“嘎闹”（鸟的部族），百鸟衣便是以鸟为图腾的盛装，鹡宇鸟纹样常见于百鸟衣衣袖与被面，象征祖先护佑与生命延续。',
    tags: ['鹡宇鸟', '百鸟衣', '神鸟', '创世', '迁徙'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p01', 'p02', 'p03', 'p05', 'p08', 'p13'] },

  { id: 'p54', name: '鹡宇鸟·线稿', alias: '鸟龙、锦鸡纹', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·丹寨', craft: '陶艺雕刻', era: '近代', render: renderBird,
    image: 'assets/patterns/p54.webp?v=7',
    source: '用户提供苗族传统纹样线稿素材', meaning: '光明、丰收、祖先信使', background: '丹寨苗族纹样中的鹡宇鸟常作展翅高飞状，翅羽劲健有力，头部饰太阳芒纹，体现鸟图腾与太阳崇拜的融合。相传鹡宇鸟不仅为蝴蝶妈妈孵蛋创世，还曾在大洪水后为苗民抢回粮种与树种，使族群得以生存。鸟纹因此承载感恩自然、祈愿丰收与族群团结的深意。',
    tags: ['鹡宇鸟', '太阳纹', '丰收', '信使'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p01', 'p02', 'p03', 'p05', 'p08', 'p13'] },

  { id: 'p55', name: '苗族鱼纹·线稿', alias: '双鱼纹、鱼鸟合体', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·施秉', craft: '陶艺雕刻', era: '清代', render: renderFish,
    image: 'assets/patterns/p55.webp?v=7',
    source: '用户提供苗族传统纹样线稿素材', meaning: '多子多福、生殖繁衍、富足有余', background: '鱼在苗族文化中具有多层含义：既是蝴蝶的后代、人的前身，又因腹内多子而成为生殖崇拜的象征。苗族俗语“子孙像鱼崽一样多”，婚礼与祭桥仪式中鱼不可或缺。鱼纹常体态肥硕、鳞片刻画细密，有的鱼腹内绘小鱼或鱼子纹，直接表达对子孙昌盛、家族兴旺的祈愿。',
    tags: ['鱼纹', '双鱼', '生殖崇拜', '多子'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p01', 'p02', 'p03', 'p05', 'p08', 'p13'] },

  { id: 'p56', name: '太阳纹·铜鼓核心', alias: '铜鼓纹、芒纹、十二芒', cat: 'ethnic', sub: '苗族', ethnic: '苗族、布依族', region: '黔南·贵定', craft: '陶艺雕刻', era: '汉至今', render: renderSilver,
    image: 'assets/patterns/p56.webp?v=7',
    source: '用户提供苗族传统纹样线稿素材', meaning: '太阳崇拜、光明生命、祈年愿丰', background: '铜鼓是苗族、布依族等南方民族最尊崇的重器，鼓面中心必饰太阳纹，光芒向四周辐射。太阳纹源于先民对太阳的崇拜，认为万物向着太阳才有生机；十二道光芒亦象征一年十二月，表达祈年愿景。铜鼓纹被移植到传统纹样中，成为缅怀祖先、沟通神灵的重要符号。',
    tags: ['太阳纹', '铜鼓', '芒纹', '祭祀', '光明'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p01', 'p02', 'p03', 'p05', 'p08', 'p13'] },

  { id: 'p57', name: '窝妥纹·丹寨漩涡', alias: '哥涡、螺旋纹、蕨草纹', cat: 'ethnic', sub: '苗族', ethnic: '苗族', region: '黔东南·丹寨', craft: '陶艺雕刻', era: '明至今', render: renderWax,
    image: 'assets/patterns/p57.webp?v=7',
    source: '用户提供苗族传统纹样线稿素材', meaning: '祖先记忆、宇宙起源、生生不息', background: '窝妥纹是丹寨苗族最具代表性的螺旋纹样，苗语“窝”意为衣，“妥”意为。其来历众说纷纭：一说为苗族祖先长途迁徙中历经险滩恶浪留下的漩涡印记；一说源自蝴蝶妈妈与水泡在漩水潭游方生下十二蛋的创世场景；亦有人认为形似蕨菜嫩苔，纪念救命草药。双线螺旋结构被认为与女始祖、阴阳和谐及宇宙混沌观念相关，是苗族宇宙观与女性书写的视觉表达。',
    tags: ['窝妥纹', '漩涡纹', '丹寨', '宇宙观'], colors: ['#1c3a6e', '#274a86', '#fbf6ec', '#d6a64b', '#1f1410'], similar: ['p01', 'p02', 'p03', 'p05', 'p08', 'p13'] },
];

// ========== 最终导出：兼容旧接口 ==========
// 展示顺序：传统纹样（民族/历史/地域/工艺/主题）在前，「创意装饰」整组排到最后。
// Array.prototype.sort 在现代浏览器为稳定排序，组内原有先后顺序保持不变。
// 展示权重：民族 0（图集新增排在其数组最前，稳定排序保持在前）/ 其它传统 1 / 创意装饰 2
function rank(p) {
  if (p.cat === 'creative') return 2;
  if (p.cat === 'ethnic') return 0;
  return 1;
}

const PATTERNS = PATTERNS_RAW
  .slice()
  // 展示顺序：民族纹样（含图集新增）→ 其它传统纹样 → 创意装饰垫底
  .sort((a, b) => rank(a) - rank(b))
  .map(p => ({
    ...p,
    desc: (p.alias ? '「' + p.alias + '」' : '') + p.background.slice(0, 60) + '…'
  }));

// 专题数据
const TOPICS = [
  { name: '创意装饰纹样库', desc: '曼陀罗·宝相花·缠枝纹', count: '34 组', bg: 'linear-gradient(135deg, #1c3a6e, #d6a64b)', go: { cat: 'creative' } },
  { name: '苗族纹样库', desc: '雷公山下十七个支系', count: '1,820 组', bg: 'linear-gradient(135deg, #7a1410, #c92a23)', go: { keyword: '苗族' } },
  { name: '蓝白纹样库', desc: '安顺·黔西蓝白世界', count: '720 组',  bg: 'linear-gradient(135deg, #1c3a6e, #274a86)', go: { keyword: '蓝' } },
  { name: '雷山纹样库', desc: '雷山·凯里匠人手稿', count: '360 组',  bg: 'linear-gradient(135deg, #3a2620, #7a1410)', go: { keyword: '雷山' } },
  { name: '布依纹样库', desc: '侗乡·布依·山间织纹', count: '480 组',  bg: 'linear-gradient(135deg, #b78236, #d6a64b)', go: { keyword: '布依' } },
];

// 纹样主色分组（由 scripts/classify_tone.py 生成）：color 彩色 / blue 蓝色 / white 白色
const PATTERN_TONES = {
  'p58': 'blue',
  'p59': 'blue',
  'p60': 'blue',
  'p61': 'blue',
  'p62': 'color',
  'p63': 'blue',
  'p64': 'blue',
  'p65': 'white',
  'p66': 'blue',
  'p67': 'blue',
  'p68': 'blue',
  'p69': 'blue',
  'p70': 'white',
  'p71': 'blue',
  'p72': 'blue',
  'p73': 'white',
  'p74': 'white',
  'p75': 'blue',
  'p76': 'white',
  'p77': 'blue',
  'p78': 'white',
  'p79': 'blue',
  'p80': 'blue',
  'p81': 'blue',
  'p82': 'blue',
  'p83': 'white',
  'p84': 'white',
  'p85': 'blue',
  'p86': 'blue',
  'p87': 'blue',
  'p88': 'blue',
  'p89': 'blue',
  'p90': 'blue',
  'p91': 'blue',
  'p92': 'blue',
  'p93': 'blue',
  'p94': 'blue',
  'p95': 'blue',
  'p96': 'blue',
  'p97': 'blue',
  'p17': 'blue',
  'p18': 'color',
  'p19': 'color',
  'p20': 'color',
  'p21': 'color',
  'p22': 'color',
  'p23': 'color',
  'p24': 'color',
  'p25': 'color',
  'p26': 'color',
  'p27': 'color',
  'p28': 'color',
  'p29': 'color',
  'p30': 'color',
  'p31': 'color',
  'p32': 'color',
  'p33': 'color',
  'p34': 'color',
  'p35': 'white',
  'p36': 'color',
  'p37': 'color',
  'p38': 'color',
  'p39': 'blue',
  'p40': 'color',
  'p41': 'blue',
  'p42': 'blue',
  'p43': 'color',
  'p44': 'color',
  'p45': 'color',
  'p46': 'color',
  'p47': 'color',
  'p48': 'color',
  'p49': 'color',
  'p50': 'color',
  'p01': 'color',
  'p02': 'color',
  'p03': 'color',
  'p04': 'color',
  'p05': 'blue',
  'p06': 'color',
  'p07': 'white',
  'p08': 'color',
  'p09': 'color',
  'p10': 'color',
  'p11': 'color',
  'p12': 'color',
  'p13': 'color',
  'p14': 'color',
  'p15': 'blue',
  'p16': 'blue',
  'p51': 'white',
  'p52': 'white',
  'p53': 'white',
  'p54': 'blue',
  'p55': 'blue',
  'p56': 'white',
  'p57': 'white'
};

// 首页滚动条展示顺序（同一份脚本生成）：彩色全部在前 → 蓝色 → 白色
const STRIP_ORDER = ['p43', 'p27', 'p31', 'p38', 'p30', 'p20', 'p33', 'p36', 'p32', 'p25', 'p24', 'p26', 'p12', 'p45', 'p46', 'p34', 'p18', 'p48', 'p01', 'p40', 'p28', 'p44', 'p08', 'p23', 'p09', 'p62', 'p02', 'p03', 'p22', 'p14', 'p29', 'p04', 'p49', 'p47', 'p37', 'p19', 'p11', 'p21', 'p50', 'p10', 'p06', 'p13', 'p39', 'p15', 'p17', 'p42', 'p71', 'p86', 'p87', 'p58', 'p64', 'p81', 'p75', 'p80', 'p88', 'p41', 'p82', 'p97', 'p61', 'p91', 'p89', 'p68', 'p85', 'p59', 'p77', 'p69', 'p93', 'p96', 'p16', 'p66', 'p79', 'p94', 'p72', 'p90', 'p54', 'p05', 'p92', 'p63', 'p67', 'p60', 'p95', 'p55', 'p35', 'p70', 'p78', 'p73', 'p76', 'p74', 'p65', 'p51', 'p84', 'p83', 'p52', 'p57', 'p53', 'p56', 'p07'];
