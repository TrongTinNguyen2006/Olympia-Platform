import ExcelJS from 'exceljs';

const FONT_NAME = 'Calibri';

const COLOR_YELLOW = 'FFFFFF00';
const COLOR_RED = 'FFFF0000';
const COLOR_GREEN_ID = 'FF92D050';
const COLOR_PALE_BLUE = 'FFDAEAF1';
const COLOR_PALE_GREEN = 'FFEBF1DE';
const COLOR_PALE_PINK = 'FFF2DCDB';
const COLOR_WHITE = 'FFFFFFFF';
const COLOR_BLACK = 'FF000000';

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: COLOR_BLACK } },
  left: { style: 'thin', color: { argb: COLOR_BLACK } },
  bottom: { style: 'thin', color: { argb: COLOR_BLACK } },
  right: { style: 'thin', color: { argb: COLOR_BLACK } }
};

function solidFill(argb: string): ExcelJS.Fill {
  return {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb }
  };
}

function applyCellStyle(
  cell: ExcelJS.Cell,
  options: {
    fill?: string;
    bold?: boolean;
    italic?: boolean;
    color?: string;
    size?: number;
    hAlign?: ExcelJS.Alignment['horizontal'];
    vAlign?: ExcelJS.Alignment['vertical'];
    wrapText?: boolean;
    border?: boolean;
  }
) {
  if (options.fill) {
    cell.fill = solidFill(options.fill);
  }
  cell.font = {
    name: FONT_NAME,
    size: options.size ?? 11,
    bold: Boolean(options.bold),
    italic: Boolean(options.italic),
    color: { argb: options.color ?? COLOR_BLACK }
  };
  cell.alignment = {
    horizontal: options.hAlign ?? 'left',
    vertical: options.vAlign ?? 'middle',
    wrapText: options.wrapText ?? true
  };
  if (options.border !== false) {
    cell.border = THIN_BORDER;
  }
}

function applyMergedBorder(ws: ExcelJS.Worksheet, startRow: number, startCol: number, endRow: number, endCol: number) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = startCol; c <= endCol; c++) {
      ws.getCell(r, c).border = THIN_BORDER;
    }
  }
}

export const TEMPLATE_SHEET_NAMES = [
  'Cài đặt',
  'Media',
  'Khởi Động',
  'Vượt Chướng Ngại Vật',
  'Tăng Tốc',
  'Tăng tốc_Cải tiến',
  'Về Đích',
  'Câu Hỏi Phụ',
  'Jeopardy',
  'Ma Trận Kép',
  'Chinh Phục',
  'Đấu Trí',
  'Đấu trí_Câu thưởng'
] as const;

/**
 * Builds the blank, styled 13-sheet `.xlsx` exam template matching the exact layout,
 * sheet order, colors, headers, merges, and borders requested by the user — with zero
 * personal question/answer/media content inside.
 */
export function buildStyledTemplateWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Olympia Studio';
  wb.created = new Date();

  // ---------------------------------------------------------------------------
  // 1. Cài đặt
  // ---------------------------------------------------------------------------
  const wsSettings = wb.addWorksheet('Cài đặt');
  wsSettings.columns = [
    { width: 26 },
    { width: 16 },
    { width: 27 },
    { width: 72 }
  ];
  const settingsHeaders = ['Phần / Vòng Thi', 'Mã Vòng', 'Upload (1: Có, 0: Không)', 'Ghi Chú'];
  settingsHeaders.forEach((h, idx) => {
    const cell = wsSettings.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', wrapText: false });
  });
  wsSettings.getRow(1).height = 22;

  const settingsRows: [string, string, number, string][] = [
    ['Khởi Động', 'KHOI_DONG', 1, 'Nhập 1 để cập nhật Khởi Động khi nạp file, 0 để giữ nguyên'],
    ['Vượt Chướng Ngại Vật', 'VCNV', 1, 'Nhập 1 để cập nhật VCNV khi nạp file, 0 để giữ nguyên'],
    ['Tăng Tốc', 'TANG_TOC', 1, 'Nhập 1 để cập nhật Tăng Tốc khi nạp file, 0 để giữ nguyên'],
    ['Về Đích', 'VE_DICH', 1, 'Nhập 1 để cập nhật Về Đích khi nạp file, 0 để giữ nguyên'],
    ['Câu Hỏi Phụ', 'CH_PHU', 1, 'Nhập 1 để cập nhật Câu Hỏi Phụ khi nạp file, 0 để giữ nguyên'],
    ['Media Ngoài', 'MEDIA', 1, 'Nhập 1 để cập nhật danh sách Media ngoài khi nạp file, 0 để giữ nguyên'],
    ['Jeopardy!', 'JEOPARDY', 1, 'Nhập 1 để cập nhật Jeopardy! khi nạp file, 0 để giữ nguyên'],
    ['Ma Trận Kép', 'MA_TRAN_KEP', 1, 'Nhập 1 để cập nhật Ma Trận Kép khi nạp file, 0 để giữ nguyên'],
    ['Chinh Phục', 'CHINH_PHUC', 1, 'Nhập 1 để cập nhật Chinh Phục khi nạp file, 0 để giữ nguyên'],
    ['Đấu Trí (UC)', 'DAU_TRI', 1, 'Nhập 1 để cập nhật Đấu Trí & Đấu trí_Câu thưởng khi nạp file, 0 để giữ nguyên']
  ];
  settingsRows.forEach((rowVals, i) => {
    const r = i + 2;
    wsSettings.getRow(r).height = 21;
    const c1 = wsSettings.getCell(r, 1);
    c1.value = rowVals[0];
    applyCellStyle(c1, { bold: true, hAlign: 'left', wrapText: false });

    const c2 = wsSettings.getCell(r, 2);
    c2.value = rowVals[1];
    applyCellStyle(c2, { hAlign: 'left', wrapText: false });

    const c3 = wsSettings.getCell(r, 3);
    c3.value = rowVals[2];
    applyCellStyle(c3, { fill: COLOR_RED, bold: true, color: COLOR_WHITE, hAlign: 'center', wrapText: false });

    const c4 = wsSettings.getCell(r, 4);
    c4.value = rowVals[3];
    applyCellStyle(c4, { hAlign: 'left', wrapText: false });
  });

  // ---------------------------------------------------------------------------
  // 2. Media
  // ---------------------------------------------------------------------------
  const wsMedia = wb.addWorksheet('Media');
  wsMedia.columns = [
    { width: 14 },
    { width: 30 },
    { width: 62 },
    { width: 34 }
  ];
  ['ID', 'Tên Media', 'Đường Dẫn (URL)', 'Loại Media (AUDIO/IMAGE/VIDEO)'].forEach((h, idx) => {
    const cell = wsMedia.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'left', wrapText: false });
  });
  wsMedia.getRow(1).height = 22;

  for (let i = 1; i <= 3; i++) {
    const r = i + 1;
    wsMedia.getRow(r).height = 22;
    const c1 = wsMedia.getCell(r, 1);
    c1.value = `MEDIA_${i}`;
    applyCellStyle(c1, { hAlign: 'left', wrapText: false });
    for (let c = 2; c <= 4; c++) {
      applyCellStyle(wsMedia.getCell(r, c), { hAlign: 'left', wrapText: false });
    }
  }

  // ---------------------------------------------------------------------------
  // 3. Khởi Động
  // ---------------------------------------------------------------------------
  const wsKD = wb.addWorksheet('Khởi Động');
  wsKD.columns = [
    { width: 10 },
    { width: 12 },
    { width: 64 },
    { width: 28 },
    { width: 24 },
    { width: 30 },
    { width: 16 }
  ];
  [
    'ID',
    'Lĩnh Vực',
    'Nội Dung Câu Hỏi',
    'Đáp Án Đúng',
    'Chú Thích',
    'Đường Dẫn Media (URL)',
    'Loại Media (image/audio/video)'
  ].forEach((h, idx) => {
    const cell = wsKD.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
  });
  wsKD.getRow(1).height = 48;

  for (let i = 1; i <= 36; i++) {
    const r = i + 1;
    wsKD.getRow(r).height = 28;
    const cId = wsKD.getCell(r, 1);
    cId.value = `KD_${i}`;
    applyCellStyle(cId, { bold: true, hAlign: 'center', vAlign: 'middle' });

    applyCellStyle(wsKD.getCell(r, 2), { hAlign: 'center', vAlign: 'middle' });
    applyCellStyle(wsKD.getCell(r, 3), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsKD.getCell(r, 4), { bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsKD.getCell(r, 5), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsKD.getCell(r, 6), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsKD.getCell(r, 7), { hAlign: 'center', vAlign: 'middle' });
  }

  // ---------------------------------------------------------------------------
  // 4. Vượt Chướng Ngại Vật (2 blank copy-pasteable CNV blocks matching screenshot)
  // ---------------------------------------------------------------------------
  const wsVcnv = wb.addWorksheet('Vượt Chướng Ngại Vật');
  wsVcnv.columns = [
    { width: 16 },
    { width: 58 },
    { width: 22 },
    { width: 14 },
    { width: 28 },
    { width: 14 }
  ];

  const writeVcnvBlock = (startRow: number, blockNum: number) => {
    // Row 1: [A = ID (green)] | [B:F merged = Keyword (yellow, empty)]
    wsVcnv.getRow(startRow).height = 24;
    const idCell = wsVcnv.getCell(startRow, 1);
    idCell.value = blockNum;
    applyCellStyle(idCell, { fill: COLOR_GREEN_ID, bold: true, hAlign: 'right', vAlign: 'middle' });

    wsVcnv.mergeCells(startRow, 2, startRow, 6);
    const kwCell = wsVcnv.getCell(startRow, 2);
    kwCell.value = '';
    applyCellStyle(kwCell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle' });
    applyMergedBorder(wsVcnv, startRow, 2, startRow, 6);

    // Row 2: [A = Link Ảnh] | [B:F merged = empty URL]
    wsVcnv.getRow(startRow + 1).height = 22;
    const imgLbl = wsVcnv.getCell(startRow + 1, 1);
    imgLbl.value = 'Link Ảnh';
    applyCellStyle(imgLbl, { bold: true, hAlign: 'left', vAlign: 'middle' });

    wsVcnv.mergeCells(startRow + 1, 2, startRow + 1, 6);
    applyCellStyle(wsVcnv.getCell(startRow + 1, 2), { hAlign: 'center', vAlign: 'middle' });
    applyMergedBorder(wsVcnv, startRow + 1, 2, startRow + 1, 6);

    // Row 3: [A = Số HN] | [B:C merged = red empty] | [D..F empty]
    wsVcnv.getRow(startRow + 2).height = 24;
    const hnLbl = wsVcnv.getCell(startRow + 2, 1);
    hnLbl.value = 'Số HN';
    applyCellStyle(hnLbl, { bold: true, hAlign: 'left', vAlign: 'middle' });

    wsVcnv.mergeCells(startRow + 2, 2, startRow + 2, 3);
    const hnVal = wsVcnv.getCell(startRow + 2, 2);
    hnVal.value = '';
    applyCellStyle(hnVal, { fill: COLOR_RED, bold: true, color: COLOR_WHITE, hAlign: 'center', vAlign: 'middle' });
    applyMergedBorder(wsVcnv, startRow + 2, 2, startRow + 2, 3);
    for (let c = 4; c <= 6; c++) {
      applyCellStyle(wsVcnv.getCell(startRow + 2, c), { hAlign: 'center', vAlign: 'middle' });
    }

    // Row 4: [A = Ô Mạo Hiểm] | [B:F merged = single OMH cell per CNV]
    wsVcnv.getRow(startRow + 3).height = 30;
    const omhLbl = wsVcnv.getCell(startRow + 3, 1);
    omhLbl.value = 'Ô Mạo Hiểm';
    applyCellStyle(omhLbl, { fill: COLOR_PALE_PINK, bold: true, hAlign: 'left', vAlign: 'middle' });

    wsVcnv.mergeCells(startRow + 3, 2, startRow + 3, 6);
    const omhVal = wsVcnv.getCell(startRow + 3, 2);
    omhVal.value = '';
    applyCellStyle(omhVal, { fill: COLOR_WHITE, hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyMergedBorder(wsVcnv, startRow + 3, 2, startRow + 3, 6);

    // Row 5: Subheaders (white background, bold, centered, wrapped)
    const headerRowIdx = startRow + 4;
    wsVcnv.getRow(headerRowIdx).height = 54;
    [
      'ID Hàng Ngang',
      'Câu Hỏi Gợi Ý',
      'Đáp Án',
      'Số Ký Tự Ô Chữ',
      'Đường Dẫn Media (URL)',
      'Loại Media (image/audio/video)'
    ].forEach((h, idx) => {
      const cell = wsVcnv.getCell(headerRowIdx, idx + 1);
      cell.value = h;
      applyCellStyle(cell, { fill: COLOR_WHITE, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    });

    // Rows 6..13: Obstacle rows 1..8 (rows 6, 7, 8 shaded pale blue)
    for (let i = 1; i <= 8; i++) {
      const rr = headerRowIdx + i;
      wsVcnv.getRow(rr).height = i <= 5 ? 30 : 22;
      const fillBg = i >= 6 ? COLOR_PALE_BLUE : COLOR_WHITE;

      const cRowId = wsVcnv.getCell(rr, 1);
      cRowId.value = i;
      applyCellStyle(cRowId, { fill: fillBg, hAlign: 'right', vAlign: 'middle' });

      applyCellStyle(wsVcnv.getCell(rr, 2), { fill: fillBg, hAlign: 'center', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsVcnv.getCell(rr, 3), { fill: fillBg, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });

      const cLen = wsVcnv.getCell(rr, 4);
      cLen.value = { formula: `LEN(SUBSTITUTE(C${rr}," ",""))`, result: 0 };
      applyCellStyle(cLen, { fill: fillBg, hAlign: 'center', vAlign: 'middle' });

      applyCellStyle(wsVcnv.getCell(rr, 5), { fill: fillBg, hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsVcnv.getCell(rr, 6), { fill: fillBg, hAlign: 'center', vAlign: 'middle' });
    }
  };

  writeVcnvBlock(1, 1);
  wsVcnv.getRow(14).height = 16;
  writeVcnvBlock(15, 2);

  // ---------------------------------------------------------------------------
  // 5. Tăng Tốc
  // ---------------------------------------------------------------------------
  const wsTT = wb.addWorksheet('Tăng Tốc');
  wsTT.columns = [
    { width: 8 },
    { width: 42 },
    { width: 24 },
    { width: 12 },
    { width: 32 },
    { width: 34 },
    { width: 30 }
  ];
  [
    'ID',
    'Nội Dung Mô Tả',
    'Đáp Án Đúng',
    'Thời Gian (Giây)',
    'Giải Thích',
    'Đường Dẫn Media (URL)',
    'Loại Media (image/audio/video)'
  ].forEach((h, idx) => {
    const cell = wsTT.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
  });
  wsTT.getRow(1).height = 34;

  const ttDurations = [10, 20, 30, 40];
  ttDurations.forEach((sec, idx) => {
    const r = idx + 2;
    wsTT.getRow(r).height = 42;
    const cId = wsTT.getCell(r, 1);
    cId.value = idx + 1;
    applyCellStyle(cId, { hAlign: 'center', vAlign: 'middle' });

    applyCellStyle(wsTT.getCell(r, 2), { hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsTT.getCell(r, 3), { bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });

    const cTime = wsTT.getCell(r, 4);
    cTime.value = sec;
    applyCellStyle(cTime, { hAlign: 'center', vAlign: 'middle' });

    applyCellStyle(wsTT.getCell(r, 5), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsTT.getCell(r, 6), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsTT.getCell(r, 7), { hAlign: 'center', vAlign: 'middle' });
  });

  // ---------------------------------------------------------------------------
  // 6. Tăng tốc_Cải tiến (2 blank copy-pasteable blocks matching screenshot)
  // ---------------------------------------------------------------------------
  const wsTTCT = wb.addWorksheet('Tăng tốc_Cải tiến');
  wsTTCT.columns = [
    { width: 14 },
    { width: 64 },
    { width: 30 },
    { width: 18 }
  ];

  const writeTtctBlock = (startRow: number, blockNum: number) => {
    wsTTCT.getRow(startRow).height = 28;
    const cId = wsTTCT.getCell(startRow, 1);
    cId.value = blockNum;
    applyCellStyle(cId, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle' });

    applyCellStyle(wsTTCT.getCell(startRow, 2), { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsTTCT.getCell(startRow, 3), { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsTTCT.getCell(startRow, 4), { fill: COLOR_RED, bold: true, color: COLOR_WHITE, hAlign: 'center', vAlign: 'middle' });

    const subRow = startRow + 1;
    wsTTCT.getRow(subRow).height = 22;
    ['STT Gợi Ý', 'Nội Dung Gợi Ý', 'Media URL (nếu có)', ''].forEach((h, idx) => {
      const cell = wsTTCT.getCell(subRow, idx + 1);
      cell.value = h;
      applyCellStyle(cell, { fill: COLOR_WHITE, bold: true, italic: true, hAlign: 'center', vAlign: 'middle' });
    });

    for (let h = 1; h <= 4; h++) {
      const rr = subRow + h;
      wsTTCT.getRow(rr).height = 30;
      const cStt = wsTTCT.getCell(rr, 1);
      cStt.value = h;
      applyCellStyle(cStt, { fill: COLOR_PALE_GREEN, bold: true, hAlign: 'center', vAlign: 'middle' });

      applyCellStyle(wsTTCT.getCell(rr, 2), { fill: COLOR_WHITE, hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsTTCT.getCell(rr, 3), { fill: COLOR_PALE_GREEN, hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsTTCT.getCell(rr, 4), { fill: COLOR_PALE_GREEN, hAlign: 'center', vAlign: 'middle' });
    }
  };

  writeTtctBlock(1, 1);
  wsTTCT.getRow(7).height = 14;
  writeTtctBlock(8, 2);

  // ---------------------------------------------------------------------------
  // 7. Về Đích
  // ---------------------------------------------------------------------------
  const wsVD = wb.addWorksheet('Về Đích');
  wsVD.columns = [
    { width: 10 },
    { width: 10 },
    { width: 10 },
    { width: 64 },
    { width: 26 },
    { width: 24 },
    { width: 26 },
    { width: 24 }
  ];
  [
    'ID',
    'Mức Điểm',
    'Lĩnh Vực',
    'Nội Dung Câu Hỏi',
    'Đáp Án Đúng',
    'Giải Thích',
    'Đường Dẫn Media (URL)',
    'Loại Media (image/audio/video)'
  ].forEach((h, idx) => {
    const cell = wsVD.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
  });
  wsVD.getRow(1).height = 34;

  const vdTiers = [10, 20, 30, 40];
  let vdRow = 2;
  vdTiers.forEach((pts, tierIdx) => {
    const tierFill = tierIdx % 2 === 0 ? COLOR_PALE_GREEN : COLOR_WHITE;
    for (let i = 1; i <= 6; i++) {
      wsVD.getRow(vdRow).height = 28;
      const cId = wsVD.getCell(vdRow, 1);
      cId.value = `VD_${pts}_${i}`;
      applyCellStyle(cId, { fill: tierFill, hAlign: 'center', vAlign: 'middle' });

      const cPts = wsVD.getCell(vdRow, 2);
      cPts.value = pts;
      applyCellStyle(cPts, { fill: tierFill, bold: true, hAlign: 'center', vAlign: 'middle' });

      applyCellStyle(wsVD.getCell(vdRow, 3), { fill: tierFill, bold: true, hAlign: 'center', vAlign: 'middle' });
      applyCellStyle(wsVD.getCell(vdRow, 4), { fill: tierFill, hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsVD.getCell(vdRow, 5), { fill: tierFill, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsVD.getCell(vdRow, 6), { fill: tierFill, hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsVD.getCell(vdRow, 7), { fill: tierFill, hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsVD.getCell(vdRow, 8), { fill: tierFill, hAlign: 'center', vAlign: 'middle' });
      vdRow++;
    }
  });

  // ---------------------------------------------------------------------------
  // 8. Câu Hỏi Phụ
  // ---------------------------------------------------------------------------
  const wsCHP = wb.addWorksheet('Câu Hỏi Phụ');
  wsCHP.columns = [
    { width: 8 },
    { width: 62 },
    { width: 26 },
    { width: 28 },
    { width: 26 }
  ];
  [
    'ID',
    'Nội Dung Câu Hỏi Phụ',
    'Đáp Án Đúng',
    'Đường Dẫn Media (URL)',
    'Loại Media (image/audio/video)'
  ].forEach((h, idx) => {
    const cell = wsCHP.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
  });
  wsCHP.getRow(1).height = 36;

  for (let i = 1; i <= 25; i++) {
    const r = i + 1;
    wsCHP.getRow(r).height = 24;
    const cId = wsCHP.getCell(r, 1);
    cId.value = i;
    applyCellStyle(cId, { bold: true, hAlign: 'center', vAlign: 'middle' });

    applyCellStyle(wsCHP.getCell(r, 2), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsCHP.getCell(r, 3), { bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsCHP.getCell(r, 4), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsCHP.getCell(r, 5), { hAlign: 'center', vAlign: 'middle' });
  }

  // ---------------------------------------------------------------------------
  // 9. Jeopardy (6 alternating blocks x 5 point rows matching screenshot)
  // ---------------------------------------------------------------------------
  const wsJP = wb.addWorksheet('Jeopardy');
  wsJP.columns = [
    { width: 22 },
    { width: 10 },
    { width: 58 },
    { width: 24 },
    { width: 26 },
    { width: 16 }
  ];

  wsJP.getRow(1).height = 22;
  const cSizeLbl = wsJP.getCell(1, 1);
  cSizeLbl.value = 'Kích Thước Bảng';
  applyCellStyle(cSizeLbl, { bold: true, hAlign: 'left', vAlign: 'middle', border: false });

  const cSizeVal = wsJP.getCell(1, 2);
  cSizeVal.value = '5x4';
  applyCellStyle(cSizeVal, { fill: COLOR_RED, bold: true, color: COLOR_WHITE, hAlign: 'center', vAlign: 'middle' });

  wsJP.getRow(2).height = 24;
  ['CATEGORY', 'POINTS', 'QUESTION', 'ANSWER', 'MEDIA LINK', 'MEDIA TYPE'].forEach((h, idx) => {
    const cell = wsJP.getCell(2, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: false });
  });

  const jpPoints = [5, 10, 15, 20, 25];
  let jpRow = 3;
  for (let catIdx = 0; catIdx < 6; catIdx++) {
    const blockFill = catIdx % 2 === 0 ? COLOR_PALE_BLUE : COLOR_WHITE;
    const blockStart = jpRow;
    const blockEnd = jpRow + 4;
    wsJP.mergeCells(blockStart, 1, blockEnd, 1);
    const cCat = wsJP.getCell(blockStart, 1);
    cCat.value = '';
    applyCellStyle(cCat, { fill: blockFill, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyMergedBorder(wsJP, blockStart, 1, blockEnd, 1);

    jpPoints.forEach((pt, pIdx) => {
      const rr = blockStart + pIdx;
      wsJP.getRow(rr).height = 28;

      const cPt = wsJP.getCell(rr, 2);
      cPt.value = pt;
      applyCellStyle(cPt, { fill: blockFill, bold: true, hAlign: 'center', vAlign: 'middle' });

      applyCellStyle(wsJP.getCell(rr, 3), { fill: blockFill, hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsJP.getCell(rr, 4), { fill: blockFill, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsJP.getCell(rr, 5), { fill: blockFill, hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsJP.getCell(rr, 6), { fill: blockFill, hAlign: 'center', vAlign: 'middle' });
    });

    jpRow += 5;
  }

  // ---------------------------------------------------------------------------
  // 10. Ma Trận Kép
  // ---------------------------------------------------------------------------
  const wsMTK = wb.addWorksheet('Ma Trận Kép');
  wsMTK.columns = [
    { width: 6 },
    { width: 48 },
    { width: 22 },
    { width: 22 },
    { width: 22 },
    { width: 22 }
  ];
  ['STT', 'Nội Dung Câu Hỏi', 'Đáp Án 1', 'Đáp Án 2', 'Đáp Án Nhiễu 1', 'Đáp Án Nhiễu 2'].forEach((h, idx) => {
    const cell = wsMTK.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: false });
  });
  wsMTK.getRow(1).height = 24;

  for (let i = 1; i <= 12; i++) {
    const r = i + 1;
    wsMTK.getRow(r).height = 28;
    const cStt = wsMTK.getCell(r, 1);
    cStt.value = i;
    applyCellStyle(cStt, { bold: true, hAlign: 'center', vAlign: 'middle' });

    applyCellStyle(wsMTK.getCell(r, 2), { fill: COLOR_WHITE, hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsMTK.getCell(r, 3), { fill: COLOR_PALE_GREEN, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsMTK.getCell(r, 4), { fill: COLOR_PALE_GREEN, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsMTK.getCell(r, 5), { fill: COLOR_PALE_PINK, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsMTK.getCell(r, 6), { fill: COLOR_PALE_PINK, hAlign: 'center', vAlign: 'middle', wrapText: true });
  }

  // ---------------------------------------------------------------------------
  // 11. Chinh Phục (GMĐT banner on top + 90 question slots below)
  // ---------------------------------------------------------------------------
  const wsCP = wb.addWorksheet('Chinh Phục');
  wsCP.columns = [
    { width: 6 },
    { width: 10 },
    { width: 58 },
    { width: 24 },
    { width: 20 },
    { width: 26 },
    { width: 24 }
  ];

  wsCP.getRow(1).height = 22;
  const gmdtTitle = wsCP.getCell(1, 1);
  gmdtTitle.value = '=== MINIGAME GIẢI MÃ ĐIỆN THOẠI (GMĐT) ===';
  applyCellStyle(gmdtTitle, { bold: true, hAlign: 'left', vAlign: 'middle', wrapText: false, border: false });

  wsCP.getRow(2).height = 22;
  const gmdtHintHdr = wsCP.getCell(2, 3);
  gmdtHintHdr.value = 'Gợi Ý GMĐT';
  applyCellStyle(gmdtHintHdr, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle' });
  const gmdtAnsHdr = wsCP.getCell(2, 4);
  gmdtAnsHdr.value = 'Đáp Án Cuối GMĐT';
  applyCellStyle(gmdtAnsHdr, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle' });

  wsCP.getRow(3).height = 24;
  applyCellStyle(wsCP.getCell(3, 3), { fill: COLOR_WHITE, hAlign: 'center', vAlign: 'middle', wrapText: true });
  applyCellStyle(wsCP.getCell(3, 4), { fill: COLOR_RED, bold: true, color: COLOR_WHITE, hAlign: 'center', vAlign: 'middle' });

  wsCP.getRow(4).height = 12;

  wsCP.getRow(5).height = 22;
  const cpSectionTitle = wsCP.getCell(5, 1);
  cpSectionTitle.value = '=== CÂU HỎI CHINH PHỤC (90 CÂU: 30 DỄ, 30 TRUNG BÌNH, 30 KHÓ) ===';
  applyCellStyle(cpSectionTitle, { bold: true, hAlign: 'left', vAlign: 'middle', wrapText: false, border: false });

  wsCP.getRow(6).height = 34;
  [
    'STT',
    'Mức Điểm',
    'Nội Dung Câu Hỏi',
    'Đáp Án Đúng',
    'Chú Thích',
    'Đường Dẫn Media (URL)',
    'Loại Media (image/audio/video)'
  ].forEach((h, idx) => {
    const cell = wsCP.getCell(6, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
  });

  for (let i = 1; i <= 90; i++) {
    const r = 6 + i;
    const pts = i <= 30 ? 10 : i <= 60 ? 20 : 30;
    const rowFill = i <= 30 ? COLOR_PALE_GREEN : i <= 60 ? COLOR_PALE_BLUE : COLOR_PALE_PINK;
    wsCP.getRow(r).height = 26;

    const cStt = wsCP.getCell(r, 1);
    cStt.value = i;
    applyCellStyle(cStt, { fill: rowFill, hAlign: 'center', vAlign: 'middle' });

    const cPts = wsCP.getCell(r, 2);
    cPts.value = pts;
    applyCellStyle(cPts, { fill: rowFill, bold: true, hAlign: 'center', vAlign: 'middle' });

    applyCellStyle(wsCP.getCell(r, 3), { fill: rowFill, hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsCP.getCell(r, 4), { fill: rowFill, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsCP.getCell(r, 5), { fill: rowFill, hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsCP.getCell(r, 6), { fill: rowFill, hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsCP.getCell(r, 7), { fill: rowFill, hAlign: 'center', vAlign: 'middle' });
  }

  // ---------------------------------------------------------------------------
  // 12. Đấu Trí (25 main questions)
  // ---------------------------------------------------------------------------
  const wsDT = wb.addWorksheet('Đấu Trí');
  wsDT.columns = [
    { width: 8 },
    { width: 70 },
    { width: 26 },
    { width: 24 },
    { width: 26 },
    { width: 18 }
  ];
  [
    'STT',
    'Nội Dung Câu Hỏi Chính',
    'Đáp Án Câu Chính',
    'Giải Thích Câu Chính',
    'Media Câu Chính (URL)',
    'Loại Media Câu Chính'
  ].forEach((h, idx) => {
    const cell = wsDT.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
  });
  wsDT.getRow(1).height = 34;

  for (let i = 1; i <= 25; i++) {
    const r = i + 1;
    wsDT.getRow(r).height = 36;
    const cStt = wsDT.getCell(r, 1);
    cStt.value = i;
    applyCellStyle(cStt, { hAlign: 'center', vAlign: 'middle' });

    applyCellStyle(wsDT.getCell(r, 2), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsDT.getCell(r, 3), { bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsDT.getCell(r, 4), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsDT.getCell(r, 5), { hAlign: 'left', vAlign: 'middle', wrapText: true });
    applyCellStyle(wsDT.getCell(r, 6), { hAlign: 'center', vAlign: 'middle' });
  }

  // ---------------------------------------------------------------------------
  // 13. Đấu trí_Câu thưởng (25 packages x 3 bonus questions, merged Gói STT & Chủ Đề)
  // ---------------------------------------------------------------------------
  const wsDTBonus = wb.addWorksheet('Đấu trí_Câu thưởng');
  wsDTBonus.columns = [
    { width: 8 },
    { width: 26 },
    { width: 12 },
    { width: 56 },
    { width: 24 },
    { width: 24 },
    { width: 24 },
    { width: 14 }
  ];
  [
    'Gói STT',
    'Chủ Đề Gói Thưởng',
    'Câu Thưởng Số',
    'Nội Dung Câu Hỏi Thưởng',
    'Đáp Án Thưởng',
    'Giải Thích Thưởng',
    'Media Thưởng (URL)',
    'Loại Media Thưởng'
  ].forEach((h, idx) => {
    const cell = wsDTBonus.getCell(1, idx + 1);
    cell.value = h;
    applyCellStyle(cell, { fill: COLOR_YELLOW, bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
  });
  wsDTBonus.getRow(1).height = 38;

  for (let pkg = 1; pkg <= 25; pkg++) {
    const startRow = 2 + (pkg - 1) * 3;
    const endRow = startRow + 2;

    wsDTBonus.mergeCells(startRow, 1, endRow, 1);
    const cPkg = wsDTBonus.getCell(startRow, 1);
    cPkg.value = pkg;
    applyCellStyle(cPkg, { hAlign: 'center', vAlign: 'middle' });
    applyMergedBorder(wsDTBonus, startRow, 1, endRow, 1);

    wsDTBonus.mergeCells(startRow, 2, endRow, 2);
    const cTheme = wsDTBonus.getCell(startRow, 2);
    cTheme.value = '';
    applyCellStyle(cTheme, { hAlign: 'center', vAlign: 'middle', wrapText: true });
    applyMergedBorder(wsDTBonus, startRow, 2, endRow, 2);

    for (let b = 1; b <= 3; b++) {
      const rr = startRow + b - 1;
      wsDTBonus.getRow(rr).height = 28;

      const cNum = wsDTBonus.getCell(rr, 3);
      cNum.value = b;
      applyCellStyle(cNum, { hAlign: 'center', vAlign: 'middle' });

      applyCellStyle(wsDTBonus.getCell(rr, 4), { hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsDTBonus.getCell(rr, 5), { bold: true, hAlign: 'center', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsDTBonus.getCell(rr, 6), { hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsDTBonus.getCell(rr, 7), { hAlign: 'left', vAlign: 'middle', wrapText: true });
      applyCellStyle(wsDTBonus.getCell(rr, 8), { hAlign: 'center', vAlign: 'middle' });
    }
  }

  return wb;
}

/**
 * Generates and downloads the styled blank `.xlsx` exam template in the browser.
 */
export async function downloadStyledTemplateXlsx(filename: string = 'mau_de_thi_olympia.xlsx'): Promise<void> {
  const wb = buildStyledTemplateWorkbook();
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
