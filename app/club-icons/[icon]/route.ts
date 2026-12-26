import sharp from 'sharp';
import { crest, generatedIcons } from '../../../lib/branding';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return crest ? Object.keys(generatedIcons).map(icon => ({ icon })) : [];
}

export async function GET(_request: Request, { params }: { params: Promise<{ icon: string }> }) {
  const { icon } = await params;
  if (!crest || !Object.hasOwn(generatedIcons, icon)) return new Response(null, { status: 404 });

  const { size, contentSize } = generatedIcons[icon as keyof typeof generatedIcons];
  const white = '#ffffff';
  const padding = (size - contentSize) / 2;
  const png = await sharp(crest.file, { density: 288 })
    .resize(contentSize, contentSize, { fit: 'contain', background: white })
    .flatten({ background: white })
    .extend({ top: padding, bottom: padding, left: padding, right: padding, background: white })
    .png()
    .toBuffer();

  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
