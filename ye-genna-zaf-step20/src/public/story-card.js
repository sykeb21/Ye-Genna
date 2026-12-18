import { BOX_COLORS, GLAZE_COLORS } from './three-scene.js';

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

export function downloadStoryCard(tree, treeUrl, lang = 'en') {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Porcelain studio gradient matching app UI
  const grad = ctx.createRadialGradient(540, 720, 80, 540, 960, 1200);
  grad.addColorStop(0, '#f7f6f1');
  grad.addColorStop(1, '#e3e2da');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  // Subtle top tibeb stripe
  ctx.fillStyle = '#159947';
  ctx.fillRect(0, 0, 360, 12);
  ctx.fillStyle = '#f4c55b';
  ctx.fillRect(360, 0, 360, 12);
  ctx.fillStyle = '#d64045';
  ctx.fillRect(720, 0, 360, 12);

  // Header wordmark
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1c3b2d';
  ctx.font = 'italic 600 54px Georgia, serif';
  ctx.fillText('Ye-Genna · የገና ዛፍ', 540, 160);

  // Owner tree title
  ctx.fillStyle = '#1d2420';
  ctx.font = 'italic 600 84px Georgia, serif';
  const heading = lang === 'am' ? `የ${tree.ownerName} ዛፍ` : `${tree.ownerName}'s tree`;
  ctx.fillText(heading.slice(0, 22), 540, 290);

  // Circular porcelain platform
  ctx.fillStyle = '#dcdad0';
  ctx.beginPath();
  ctx.ellipse(540, 1185, 390, 82, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f4f2ea';
  ctx.beginPath();
  ctx.ellipse(540, 1165, 390, 78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Trunk
  ctx.fillStyle = '#402719';
  ctx.fillRect(512, 1080, 56, 86);

  // Ceramic tree tiers
  const glazeColor = GLAZE_COLORS[tree.glaze] || GLAZE_COLORS.ivory;
  const tiers = [
    { topY: 900, botY: 1095, halfW: 295 },
    { topY: 790, botY: 980, halfW: 245 },
    { topY: 690, botY: 865, halfW: 195 },
    { topY: 600, botY: 760, halfW: 150 },
    { topY: 515, botY: 660, halfW: 105 },
    { topY: 440, botY: 565, halfW: 65 }
  ];

  for (const tier of tiers) {
    ctx.fillStyle = glazeColor;
    ctx.beginPath();
    ctx.moveTo(540, tier.topY);
    ctx.lineTo(540 + tier.halfW, tier.botY);
    ctx.quadraticCurveTo(540, tier.botY + 34, 540 - tier.halfW, tier.botY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Gold topper
  ctx.fillStyle = '#d7ad49';
  ctx.beginPath();
  ctx.arc(540, 412, 30, 0, Math.PI * 2);
  ctx.fill();

  // Gift boxes under tree
  const gifts = (tree.gifts || []).slice(0, 7);
  const boxOffsets = [-250, -165, -75, 85, 175, 255, 5];
  gifts.forEach((g, idx) => {
    const bx = 540 + boxOffsets[idx % boxOffsets.length];
    const by = 1110 + (idx % 2) * 26;
    ctx.fillStyle = BOX_COLORS[g.boxColor] || BOX_COLORS.crimson;
    roundRect(ctx, bx - 36, by - 44, 72, 56, 8);
    ctx.fill();
    ctx.fillStyle = '#f7f3ea';
    ctx.fillRect(bx - 7, by - 44, 14, 56);
  });

  // Gift count & CTA pill
  ctx.fillStyle = '#1c3b2d';
  roundRect(ctx, 180, 1360, 720, 124, 62);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
  const cta = lang === 'am' ? '🎁 በዛፌ ስር ስጦታ ይተዉልኝ' : '🎁 Leave a 3D gift under my tree';
  ctx.fillText(cta, 540, 1438);

  ctx.fillStyle = '#2d3530';
  ctx.font = '700 38px "Plus Jakarta Sans", sans-serif';
  const countLine =
    lang === 'am'
      ? `${tree.giftCount} ስጦታዎች ከዛፉ ስር አሉ`
      : `${tree.giftCount} gifts under the tree`;
  ctx.fillText(countLine, 540, 1565);

  ctx.fillStyle = '#5c665f';
  ctx.font = '500 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(treeUrl.replace(/^https?:\/\//, '').slice(0, 48), 540, 1640);

  ctx.fillStyle = '#6c746e';
  ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
  const unlockText =
    tree.unlockPreset === 'christmas'
      ? 'Opens December 25'
      : tree.unlockPreset === 'instant'
        ? 'Wishes open now'
        : 'Opens on Genna · Tahsas 29 (Jan 7)';
  ctx.fillText(unlockText, 540, 1710);

  const link = document.createElement('a');
  link.download = `${tree.slug}-genna-3d.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
