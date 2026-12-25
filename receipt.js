// Recibo de pagamento de comissão em PDF (uma página A4, português com rótulos em inglês)
const PDFDocument = require('pdfkit');
const COMPANY = process.env.COMPANY_NAME || 'DNL Property Management Services Limited';
const NAVY = '#0E2651', GOLD = '#D3A764', GREY = '#667085', LINE = '#E4E7EC';

// As fontes padrão do PDF só cobrem o alfabeto latino ocidental: o que sobrar vira a letra sem acento ou "?"
const OK = /[\x20-\x7E\u00A0-\u00FF€•–—‘’“”…ŠšŽžŒœŸ]/;
const txt = (v) => [...String(v ?? '').replace(/\s+/g, ' ').trim().normalize('NFC')]
  .map((c) => OK.test(c) ? c : ({ ł: 'l', Ł: 'L', ı: 'i', đ: 'd', Đ: 'D' }[c] || (OK.test(c.normalize('NFD')[0]) ? c.normalize('NFD')[0] : '?'))).join('');
const br = (d) => String(d || '').slice(0, 10).split('-').reverse().join('/');

function logo(doc, x, y, size) {
  doc.save().translate(x, y).scale(size / 100);
  doc.lineWidth(2.4).strokeColor(GOLD).path('M18.6 86 V60.6 L27 55.4 V80').stroke().path('M31 77 V41.6 L43.4 34.4 V69').stroke();
  doc.lineWidth(2.6).strokeColor(NAVY).path('M67.4 76 V30.4 L81.6 38.6 V86').stroke();
  doc.path('M45.6 68 V24.2 L48.2 22.6 V20.2 L63 10.6 V72 L50 63 Z').fill(NAVY);
  doc.lineWidth(4.4).strokeColor(NAVY).path('M13 91 L50 65.5 L87 91').stroke();
  for (const [a, b] of [[45.4, 79], [50.4, 79], [45.4, 84], [50.4, 84]]) doc.rect(a, b, 4.2, 4.2).fill(GOLD);
  doc.restore();
}

function receiptPdf(r) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 56, info: { Title: `Recibo ${r.no}`, Author: COMPANY, Subject: 'Recibo de pagamento de comissão' } });
    const out = []; doc.on('data', (b) => out.push(b)); doc.on('end', () => resolve(Buffer.concat(out))); doc.on('error', reject);
    const L = 56, W = doc.page.width - 112, R = L + W;

    logo(doc, L - 6, 46, 56);
    doc.font('Helvetica-Bold').fontSize(16).fillColor(NAVY).text('DNL Management', L + 58, 58);
    doc.font('Helvetica').fontSize(9).fillColor(GREY).text(txt(COMPANY), L + 58, 79);
    doc.font('Helvetica-Bold').fontSize(12).fillColor(NAVY).text(r.no, L, 58, { width: W, align: 'right' });
    doc.font('Helvetica').fontSize(9).fillColor(GREY).text(`Pago em / Paid on ${br(r.paid_at)}`, L, 79, { width: W, align: 'right' });
    doc.moveTo(L, 116).lineTo(R, 116).lineWidth(1.5).strokeColor(GOLD).stroke();

    doc.font('Helvetica-Bold').fontSize(22).fillColor(NAVY).text('Recibo de pagamento de comissão', L, 142);
    doc.font('Helvetica').fontSize(11).fillColor(GREY).text('Referral commission payment receipt', L, 170);

    doc.roundedRect(L, 200, W, 74, 8).fill('#F5F7FA');
    doc.font('Helvetica').fontSize(10).fillColor(GREY).text('Valor pago / Amount paid', L + 20, 215);
    doc.font('Helvetica-Bold').fontSize(26).fillColor(NAVY).text(`€${Number(r.amount).toFixed(2)}`, L + 20, 232);

    let y = 300;
    const section = (pt, en) => {
      doc.font('Helvetica-Bold').fontSize(12).fillColor(NAVY).text(pt, L, y, { continued: true }).font('Helvetica').fontSize(10).fillColor(GREY).text(`   ${en}`);
      y += 20; doc.moveTo(L, y).lineTo(R, y).lineWidth(0.8).strokeColor(LINE).stroke(); y += 10;
    };
    const row = (pt, en, v) => {
      if (!v) return;
      const h = doc.font('Helvetica-Bold').fontSize(11).heightOfString(txt(v), { width: W - 170 });
      doc.font('Helvetica').fontSize(10).fillColor(GREY).text(`${pt} / ${en}`, L, y, { width: 160 });
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#1D2939').text(txt(v), L + 170, y, { width: W - 170 });
      y += Math.max(h, 13) + 10;
    };
    section('Quem recebeu', 'Paid to');
    row('Nome', 'Name', r.payee);
    if (txt(r.affiliate) !== txt(r.payee)) row('Afiliado', 'Affiliate', r.affiliate);
    row('Conta cadastrada', 'Account', r.iban);
    y += 14;
    section('Quarto indicado e alugado', 'Referred room, now let');
    row('Casa', 'House', r.house);
    row('Quarto', 'Room', r.room);
    row('Inquilino', 'Tenant', r.tenant);
    row('Fechado em', 'Let on', br(r.closed_at));

    y += 18;
    doc.font('Helvetica').fontSize(10.5).fillColor('#344054').text(txt(`A ${COMPANY} registra o pagamento de €${Number(r.amount).toFixed(2)} a ${r.payee}, em ${br(r.paid_at)}, referente à comissão pela indicação do quarto acima.`), L, y, { width: W, lineGap: 3 });
    doc.moveDown(0.6).fontSize(9.5).fillColor(GREY).text(txt(`${COMPANY} records the payment of €${Number(r.amount).toFixed(2)} to ${r.payee} on ${br(r.paid_at)}, as commission for referring the room above.`), { width: W, lineGap: 2 });
    doc.end();
  });
}
module.exports = { receiptPdf };
