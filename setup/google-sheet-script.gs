// CORSET FASHION Plus — يستقبل الأوردرات من الموقع ويضيفها في شيت "الأوردرات".
// الإعداد: Extensions > Apps Script، الصق الكود ده، وبعدين Project Settings > Script properties
// ضيف خاصية اسمها KEY وقيمتها كلمة سر طويلة (نفس القيمة اللي هتحطها في Cloudflare باسم SHEET_KEY).
// بعدها Deploy > New deployment > Web app (Execute as: Me، Who has access: Anyone) وانسخ الرابط.

const SHEET_NAME = 'الأوردرات';

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const d = JSON.parse(e.postData.contents);
    const key = PropertiesService.getScriptProperties().getProperty('KEY');
    if (!key || d.key !== key) return out({ ok: false, error: 'forbidden' });
    if (!d.rows || !d.rows.length || d.rows.length > 10) return out({ ok: false, error: 'bad_request' });

    lock.waitLock(20000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    ensureHeaders(sh);
    const when = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');

    d.rows.forEach(function (r) {
      const row = nextRow(sh);
      sh.getRange(row, 11).setNumberFormat('@');
      sh.getRange(row, 2, 1, 5).setValues([[r.product, r.size, r.price, r.qty, '']]);   // B..F (F بيتحسب تحت)
      sh.getRange(row, 7, 1, 7).setValues([[r.shipping, r.name, r.governorate, r.address, String(r.phone), r.notes, r.fb]]); // G..M
      sh.getRange(row, 14, 1, 2).setValues([[d.by, when]]);                              // N..O
      if (!sh.getRange(row, 1).getValue()) sh.getRange(row, 1).setFormula('=ROW()-1');
      sh.getRange(row, 6).setFormula('=IF(OR(D' + row + '="",E' + row + '=""),"",D' + row + '*E' + row + ')');
    });
    SpreadsheetApp.flush();
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function doGet() { return out({ ok: true, hello: 'orders endpoint' }); }

// أول صف فاضي في عمود المنتج. لو وصل لصف "الإجمالي" بيضيف صف قبله.
function nextRow(sh) {
  const last = sh.getLastRow();
  if (last < 2) return 2;
  const vals = sh.getRange(2, 1, last - 1, 2).getValues();
  for (let i = 0; i < vals.length; i++) {
    const r = i + 2;
    if (String(vals[i][0]).trim() === 'الإجمالي') { sh.insertRowBefore(r); return r; }
    if (String(vals[i][1]).trim() === '') return r;
  }
  return last + 1;
}

function ensureHeaders(sh) {
  if (sh.getRange(1, 14).getValue() === '') {
    sh.getRange(1, 14, 1, 2).setValues([['سجّلته', 'وقت التسجيل']]).setFontWeight('bold').setHorizontalAlignment('center');
  }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
