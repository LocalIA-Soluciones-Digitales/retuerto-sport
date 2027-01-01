import { clubContact } from '../../lib/club-info';
import { absoluteUrl } from '../../lib/site';

export const dynamic = 'force-static';

/** Tarjeta de contacto del club (vCard 3.0, la que entienden iPhone y Android). */
export function GET() {
  const lines = [
    'BEGIN:VCARD', 'VERSION:3.0', 'N:;SD Retuerto Sport;;;', 'FN:SD Retuerto Sport', 'ORG:SD Retuerto Sport',
    ...clubContact.areas.flatMap((area, index) => [
      `item${index + 1}.TEL:${area.href.replace('tel:', '')}`, `item${index + 1}.X-ABLabel:${area.name}`,
    ]),
    `EMAIL:${clubContact.email}`,
    'ADR;TYPE=WORK:;;Jose Vara Kalea\\, 2;Barakaldo;Bizkaia;48903;España',
    `URL:${absoluteUrl('/contacto')}`, `NOTE:${clubContact.hours.replace(',', '\\,')}`, 'END:VCARD',
  ];
  return new Response(lines.join('\r\n') + '\r\n', {
    headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'Content-Disposition': 'attachment; filename="retuerto-sport.vcf"' },
  });
}
