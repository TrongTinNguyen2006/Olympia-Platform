import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseJeopardySheetRows,
  getNormalizedVcnvList,
  parseVcnvSheetRows,
  buildVcnvSheetAoa,
  parseTangTocTraditionalSheetRows,
  buildTangTocTraditionalSheetAoa,
  parseTangTocCaiTienSheetRows,
  buildTangTocCaiTienSheetAoa
} from './questionImport.js';
import * as XLSX from 'xlsx';
import { buildStyledTemplateWorkbook, TEMPLATE_SHEET_NAMES } from './excelTemplate.js';

test('parseJeopardySheetRows preserves Category 1 15pt clue even without Kích Thước Bảng row', () => {
  const rawRows = [
    ['CATEGORY', 'POINTS', 'QUESTION', 'ANSWER', 'MEDIA LINK', 'MEDIA TYPE'],
    ['CHỦ ĐỀ 1', 15, 'Câu hỏi mở đầu về lịch sử?', 'HÀ NỘI', '', 'image'],
    ['', 30, 'Câu thứ hai?', 'HUẾ', '', 'image'],
    ['', 45, 'Câu thứ ba?', 'ĐÀ NẴNG', '', 'image'],
    ['', 60, 'Câu thứ tư?', 'SÀI GÒN', '', 'image']
  ];

  const result = parseJeopardySheetRows(rawRows);
  assert.equal(result.boardSize, '5x4');
  assert.equal(result.categories.length, 1);
  assert.equal(result.categories[0].title, 'CHỦ ĐỀ 1');
  assert.equal(result.categories[0].clues.length, 4);
  assert.equal(result.categories[0].clues[0].points, 15);
  assert.equal(result.categories[0].clues[0].question, 'Câu hỏi mở đầu về lịch sử?');
});

test('parseJeopardySheetRows handles standard template with Kích Thước Bảng row', () => {
  const rawRows = [
    ['Kích Thước Bảng', '5x4'],
    ['Chủ Đề', 'Mức Điểm', 'Nội Dung Câu Hỏi', 'Đáp Án Đúng', 'Media URL', 'Loại Media'],
    ['KHOA HỌC', 10, 'Nước sôi ở bao nhiêu độ C?', '100', '', 'image'],
    ['', 20, 'Ký hiệu hóa học của Vàng?', 'AU', '', 'image']
  ];

  const result = parseJeopardySheetRows(rawRows);
  assert.equal(result.boardSize, '5x4');
  assert.equal(result.categories.length, 1);
  assert.equal(result.categories[0].clues.length, 2);
  assert.equal(result.categories[0].clues[0].points, 10);
});

test('getNormalizedVcnvList supports both single legacy CNV and multiple CNVs with default IDs', () => {
  const single = getNormalizedVcnvList({
    vuot_chuong_ngai_vat: {
      tu_khoa_chinh: 'OLYMPIA',
      anh_goc_url: 'https://example.com/a.jpg',
      so_hang_ngang: 4,
      hang_ngang: []
    }
  });
  assert.equal(single.length, 1);
  assert.equal(single[0].id, 'CNV_1');
  assert.equal(single[0].tu_khoa_chinh, 'OLYMPIA');

  const multi = getNormalizedVcnvList({
    vcnv_list: [
      { id: 'CNV_A', tu_khoa_chinh: 'A', anh_goc_url: '', so_hang_ngang: 4, hang_ngang: [] },
      { id: 'CNV_B', tu_khoa_chinh: 'B', anh_goc_url: '', so_hang_ngang: 8, hang_ngang: [] }
    ]
  });
  assert.equal(multi.length, 2);
  assert.equal(multi[0].id, 'CNV_A');
  assert.equal(multi[1].id, 'CNV_B');
  assert.equal(multi[1].so_hang_ngang, 8);
});

test('VCNV flat ID-based sheet parses unlimited CNVs (mixed 4 HN and 8 HN) and round-trips cleanly', () => {
  const rawRows = [
    ['Mã CNV', 'Từ Khóa Chính', 'Ảnh Nền Gốc URL', 'Số HN (4/8)', 'ID Hàng Ngang', 'Câu Hỏi Gợi Ý', 'Đáp Án', 'Số Ký Tự', 'Đường Dẫn Media (URL)', 'Loại Media (image/audio/video)'],
    ['CNV_2026_1', 'HỒ CHÍ MINH', 'https://example.com/1.jpg', 4, 1, 'H1', 'SEN', 3, '', 'image'],
    ['CNV_2026_1', '', '', '', 2, 'H2', 'HUE', 3, '', 'image'],
    ['CNV_2026_1', '', '', '', 3, 'H3', 'SAIGON', 6, '', 'image'],
    ['CNV_2026_1', '', '', '', 4, 'H4', 'HANOI', 5, '', 'image'],
    ['CNV_2026_1', '', '', '', 5, 'H5', 'BACHO', 5, '', 'image'],
    [],
    ['CNV_2026_2', 'ĐỘC LẬP', 'https://example.com/2.jpg', 8, 1, 'Q1', 'A', 1, 'https://example.com/a.mp3', 'audio'],
    ['CNV_2026_2', 'ĐỘC LẬP', 'https://example.com/2.jpg', 8, 2, 'Q2', 'B', 1, '', 'image'],
    ['CNV_2026_2', '', '', '', 3, 'Q3', 'C', 1, '', 'image'],
    ['CNV_2026_2', '', '', '', 4, 'Q4', 'D', 1, '', 'image'],
    ['CNV_2026_2', '', '', '', 5, 'Q5', 'E', 1, '', 'image'],
    ['CNV_2026_2', '', '', '', 6, 'Q6', 'F', 1, '', 'image'],
    ['CNV_2026_2', '', '', '', 7, 'Q7', 'G', 1, '', 'image'],
    ['CNV_2026_2', '', '', '', 8, 'Q8', 'H', 1, '', 'image'],
    // Copy-pasted 3rd CNV
    ['CNV_2026_3', 'TỰ DO', 'https://example.com/3.jpg', 4, 1, 'T1', 'OK', 2, '', 'image']
  ];

  const parsed = parseVcnvSheetRows(rawRows);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].id, 'CNV_2026_1');
  assert.equal(parsed[0].so_hang_ngang, 4);
  assert.equal(parsed[0].hang_ngang.length, 5);
  assert.equal(parsed[1].id, 'CNV_2026_2');
  assert.equal(parsed[1].so_hang_ngang, 8);
  assert.equal(parsed[1].hang_ngang.length, 8);
  assert.equal(parsed[1].hang_ngang[0].media?.type, 'audio');
  assert.equal(parsed[2].id, 'CNV_2026_3');
  assert.equal(parsed[2].tu_khoa_chinh, 'TỰ DO');

  const exported = buildVcnvSheetAoa(parsed);
  const reimported = parseVcnvSheetRows(exported);
  assert.equal(reimported.length, 3);
  assert.equal(reimported[1].id, 'CNV_2026_2');
  assert.equal(reimported[1].tu_khoa_chinh, 'ĐỘC LẬP');
  assert.equal(reimported[1].hang_ngang.length, 8);
});

test('parseVcnvSheetRows supports repeatable legacy blocks inside a single sheet', () => {
  const rawRows = [
    ['Từ Khóa Chính Chướng Ngại Vật', 'ONE'],
    ['Ảnh Nền Gốc URL', 'https://example.com/1.jpg'],
    ['Số HN', 4],
    ['ID Hàng Ngang', 'Câu Hỏi Gợi Ý', 'Đáp Án', 'Số Ký Tự Ô Chữ'],
    [1, 'Q1', 'A', 1],
    [2, 'Q2', 'B', 1],
    [],
    ['Mã CNV', 'CNV_CUSTOM'],
    ['Từ Khóa Chính Chướng Ngại Vật', 'TWO'],
    ['Ảnh Nền Gốc URL', 'https://example.com/2.jpg'],
    ['Số HN', 4],
    ['ID Hàng Ngang', 'Câu Hỏi Gợi Ý', 'Đáp Án', 'Số Ký Tự Ô Chữ'],
    [1, 'Q2_1', 'C', 1]
  ];

  const parsed = parseVcnvSheetRows(rawRows);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].id, 'CNV_1');
  assert.equal(parsed[0].tu_khoa_chinh, 'ONE');
  assert.equal(parsed[1].id, 'CNV_CUSTOM');
  assert.equal(parsed[1].tu_khoa_chinh, 'TWO');
});

test('Tăng Tốc Traditional flat ID-based sheet parses unlimited questions and round-trips', () => {
  const rawRows = [
    ['ID', 'Nội Dung Mô Tả', 'Đáp Án Đúng', 'Thời Gian (Giây)', 'Giải Thích', 'Đường Dẫn Media (URL)', 'Loại Media (image/audio/video)', 'Đường Dẫn Media Đáp Án (URL)', 'Loại Media Đáp Án (image/audio/video)'],
    ...Array.from({ length: 7 }, (_, i) => [
      `TT_${i + 1}`,
      `Câu mô tả ${i + 1}`,
      `DAP_AN_${i + 1}`,
      i % 2 === 0 ? 20 : 40,
      `Giải thích ${i + 1}`,
      `https://example.com/q${i + 1}.jpg`,
      'image',
      `https://example.com/a${i + 1}.jpg`,
      'image'
    ])
  ];

  const parsed = parseTangTocTraditionalSheetRows(rawRows);
  assert.equal(parsed.length, 7);
  assert.equal(parsed[0].id, 'TT_1');
  assert.equal(parsed[6].id, 'TT_7');
  assert.equal(parsed[6].media_dap_an?.url, 'https://example.com/a7.jpg');

  const reimported = parseTangTocTraditionalSheetRows(buildTangTocTraditionalSheetAoa(parsed));
  assert.equal(reimported.length, 7);
  assert.equal(reimported[5].id, 'TT_6');
});

test('parseTangTocCaiTienSheetRows parses unlimited flat ID-based format and round-trips', () => {
  const rawRows = [
    ['Mã Câu Hỏi (ID)', 'Số Gợi Ý (3/4)', 'Nội Dung Câu Hỏi', 'Đáp Án Đúng', 'STT Gợi Ý', 'Nội Dung Gợi Ý', 'Đường Dẫn Media Gợi Ý (URL)', 'Loại Media Gợi Ý (image/audio/video)'],
    ['TTCT_1', 3, 'Đây là thủ đô nào?', 'HÀ NỘI', 1, 'Gợi ý 1', '', 'image'],
    ['TTCT_1', '', '', '', 2, 'Gợi ý 2', 'https://example.com/h2.jpg', 'image'],
    ['TTCT_1', '', '', '', 3, 'Gợi ý 3', '', 'image'],
    [],
    ['TTCT_2', 4, 'Nhân vật nào?', 'QUANG TRUNG', 1, 'Gợi ý 1', '', 'image'],
    ['TTCT_2', 4, 'Nhân vật nào?', 'QUANG TRUNG', 2, 'Gợi ý 2', '', 'image'],
    ['TTCT_2', 4, '', '', 3, 'Gợi ý 3', 'https://example.com/h3.mp3', 'audio'],
    ['TTCT_2', '', '', '', 4, 'Gợi ý 4', '', 'image'],
    ['TTCT_3', 3, 'Câu 3', 'A', 1, 'G1', '', 'image'],
    ['TTCT_4', 3, 'Câu 4', 'B', 1, 'G1', '', 'image'],
    ['TTCT_5', 3, 'Câu 5', 'C', 1, 'G1', '', 'image']
  ];

  const parsed = parseTangTocCaiTienSheetRows(rawRows);
  assert.equal(parsed.length, 5);
  assert.equal(parsed[0].id, 'TTCT_1');
  assert.equal(parsed[0].loai_cau_hoi, 3);
  assert.equal(parsed[0].goi_y[1].media?.url, 'https://example.com/h2.jpg');
  assert.equal(parsed[1].id, 'TTCT_2');
  assert.equal(parsed[1].loai_cau_hoi, 4);
  assert.equal(parsed[1].goi_y[2].media?.type, 'audio');
  assert.equal(parsed[4].id, 'TTCT_5');

  const reimported = parseTangTocCaiTienSheetRows(buildTangTocCaiTienSheetAoa(parsed));
  assert.equal(reimported.length, 5);
  assert.equal(reimported[1].id, 'TTCT_2');
  assert.equal(reimported[1].goi_y.length, 4);
});

test('parseTangTocCaiTienSheetRows remains backward compatible with legacy block format', () => {
  const rawRows: any[][] = [];
  for (let i = 1; i <= 5; i++) {
    const loai = i % 2 === 1 ? 3 : 4;
    rawRows.push([i, `Câu hỏi ${i}`, `DAP AN ${i}`, loai]);
    rawRows.push(['STT Gợi Ý', 'Nội Dung Gợi Ý', 'Media URL (nếu có)']);
    for (let h = 1; h <= loai; h++) {
      rawRows.push([h, `Gợi ý ${i}.${h}`, h === 1 ? `https://example.com/${i}.jpg` : '']);
    }
    rawRows.push([]);
  }

  const parsed = parseTangTocCaiTienSheetRows(rawRows);
  assert.equal(parsed.length, 5);
  assert.equal(parsed[0].loai_cau_hoi, 3);
  assert.equal(parsed[1].loai_cau_hoi, 4);
  assert.equal(parsed[4].dap_an_dung, 'DAP AN 5');
});

test('parseVcnvSheetRows parses visual screenshot stacked ID blocks and skips blank blocks', () => {
  const rawRows: any[][] = [
    [1, 'BIEN DAO'],
    ['Link Ảnh', 'https://example.com/cnv1.jpg'],
    ['Số HN', 5],
    ['ID Hàng Ngang', 'Câu Hỏi Gợi Ý', 'Đáp Án', 'Số Ký Tự Ô Chữ', 'Đường Dẫn Media (URL)', 'Loại Media (image/audio/video)'],
    [1, 'H1', 'MAN', 3, '', ''],
    [2, 'H2', 'SAO', 3, '', ''],
    [3, 'H3', 'GIO', 3, '', ''],
    [4, 'H4', 'TAU', 3, 'https://example.com/h4.mp3', 'audio'],
    [5, 'H5', 'BIEN', 4, '', ''],
    [6, '', '', 0, '', ''],
    [7, '', '', 0, '', ''],
    [8, '', '', 0, '', ''],
    [],
    [2, 'NUI CAO'],
    ['Link Ảnh', 'https://example.com/cnv2.jpg'],
    ['Số HN', 8],
    ['ID Hàng Ngang', 'Câu Hỏi Gợi Ý', 'Đáp Án', 'Số Ký Tự Ô Chữ', 'Đường Dẫn Media (URL)', 'Loại Media (image/audio/video)'],
    [1, 'Q1', 'A', 1, '', ''],
    [2, 'Q2', 'B', 1, '', ''],
    [3, 'Q3', 'C', 1, '', ''],
    [4, 'Q4', 'D', 1, '', ''],
    [5, 'Q5', 'E', 1, '', ''],
    [6, 'Q6', 'F', 1, '', ''],
    [7, 'Q7', 'G', 1, '', ''],
    [8, 'Q8', 'H', 1, '', ''],
    [],
    [3, ''],
    ['Link Ảnh', ''],
    ['Số HN', ''],
    ['ID Hàng Ngang', 'Câu Hỏi Gợi Ý', 'Đáp Án', 'Số Ký Tự Ô Chữ', 'Đường Dẫn Media (URL)', 'Loại Media (image/audio/video)'],
    [1, '', '', 0, '', ''],
    [2, '', '', 0, '', '']
  ];

  const parsed = parseVcnvSheetRows(rawRows);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].id, 'CNV_1');
  assert.equal(parsed[0].tu_khoa_chinh, 'BIEN DAO');
  assert.equal(parsed[0].so_hang_ngang, 4);
  assert.equal(parsed[0].hang_ngang.length, 5);
  assert.equal(parsed[0].hang_ngang[3].media?.type, 'audio');
  assert.equal(parsed[1].id, 'CNV_2');
  assert.equal(parsed[1].tu_khoa_chinh, 'NUI CAO');
  assert.equal(parsed[1].so_hang_ngang, 8);
  assert.equal(parsed[1].hang_ngang.length, 8);
});

test('buildStyledTemplateWorkbook produces exact 13 blank styled sheets readable by SheetJS', async () => {
  const wb = buildStyledTemplateWorkbook();
  const buf = await wb.xlsx.writeBuffer();
  const parsedWb = XLSX.read(buf, { type: 'buffer' });

  assert.deepEqual(parsedWb.SheetNames, Array.from(TEMPLATE_SHEET_NAMES));

  // Verify Cài đặt has 10 rows and yellow header
  const settingsSheet = wb.getWorksheet('Cài đặt');
  assert.equal(settingsSheet?.rowCount, 11);
  assert.equal(settingsSheet?.getCell('A1').fill && (settingsSheet.getCell('A1').fill as any).fgColor?.argb, 'FFFFFF00');
  assert.equal(settingsSheet?.getCell('C2').fill && (settingsSheet.getCell('C2').fill as any).fgColor?.argb, 'FFFF0000');

  // Verify blank VCNV template yields 0 ghost CNVs and blank TTCT yields 0 ghost questions
  const vcnvRows: any[][] = XLSX.utils.sheet_to_json(parsedWb.Sheets['Vượt Chướng Ngại Vật'], { header: 1 });
  assert.equal(parseVcnvSheetRows(vcnvRows).length, 0);

  const ttctRows: any[][] = XLSX.utils.sheet_to_json(parsedWb.Sheets['Tăng tốc_Cải tiến'], { header: 1 });
  assert.equal(parseTangTocCaiTienSheetRows(ttctRows).length, 0);

  // Verify Jeopardy has B1=5x4 and 6x5 = 30 rows with no user question text
  const jpRows: any[][] = XLSX.utils.sheet_to_json(parsedWb.Sheets['Jeopardy'], { header: 1 });
  assert.equal(jpRows[0][1], '5x4');
  assert.equal(jpRows.length, 32);
  assert.equal(jpRows.slice(2).every(r => !r[2] && !r[3]), true);

  // Verify Đấu trí_Câu thưởng has 75 blank bonus rows across 25 merged packages
  const dtbSheet = wb.getWorksheet('Đấu trí_Câu thưởng');
  assert.equal(dtbSheet?.rowCount, 76);
  assert.equal(dtbSheet?.getCell('A2').isMerged, true);
  assert.equal(dtbSheet?.getCell('B2').value, '');
  assert.equal(dtbSheet?.getCell('D2').value, null);
});

test('VCNV Ô Mạo Hiểm (OMH) round-trips in flat sheet, visual stacked block, and styled .xlsx template', async () => {
  // 1. Flat sheet
  const flatRows = [
    ['Mã CNV', 'Từ Khóa Chính', 'Ảnh Nền Gốc URL', 'Số HN (4/8)', 'ID Hàng Ngang', 'Câu Hỏi Gợi Ý', 'Đáp Án', 'Số Ký Tự', 'Đường Dẫn Media (URL)', 'Loại Media (image/audio/video)', 'Ô Mạo Hiểm'],
    ['CNV_A', 'SÃO PAULO', 'https://example.com/a.jpg', 4, 1, 'H1', 'A', 1, '', 'image', 'Câu hỏi OMH bí mật A'],
    ['CNV_A', '', '', '', 2, 'H2', 'B', 1, '', 'image', ''],
    ['CNV_B', 'HÀ NỘI', 'https://example.com/b.jpg', 4, 1, 'Q1', 'C', 1, '', 'image', 'Thông tin đấu giá bí mật B']
  ];
  const parsedFlat = parseVcnvSheetRows(flatRows);
  assert.equal(parsedFlat.length, 2);
  assert.equal(parsedFlat[0].o_mao_hiem, 'Câu hỏi OMH bí mật A');
  assert.equal(parsedFlat[1].o_mao_hiem, 'Thông tin đấu giá bí mật B');

  const reimportedFlat = parseVcnvSheetRows(buildVcnvSheetAoa(parsedFlat));
  assert.equal(reimportedFlat[0].o_mao_hiem, 'Câu hỏi OMH bí mật A');
  assert.equal(reimportedFlat[1].o_mao_hiem, 'Thông tin đấu giá bí mật B');

  // 2. Visual template block filled in
  const wb = buildStyledTemplateWorkbook();
  const ws = wb.getWorksheet('Vượt Chướng Ngại Vật')!;
  assert.equal(ws.getCell('A4').value, 'Ô Mạo Hiểm');
  ws.getCell('B1').value = 'TRƯỜNG SA';
  ws.getCell('B3').value = 4;
  ws.getCell('B4').value = 'Gợi ý bí mật về quần đảo phía Đông';
  ws.getCell('B6').value = 'Hàng 1?';
  ws.getCell('C6').value = 'BIEN';

  const buf = await wb.xlsx.writeBuffer();
  const parsedWb = XLSX.read(buf, { type: 'buffer' });
  const aoa: any[][] = XLSX.utils.sheet_to_json(parsedWb.Sheets['Vượt Chướng Ngại Vật'], { header: 1 });
  const parsedVisual = parseVcnvSheetRows(aoa);
  assert.equal(parsedVisual.length, 1);
  assert.equal(parsedVisual[0].tu_khoa_chinh, 'TRƯỜNG SA');
  assert.equal(parsedVisual[0].o_mao_hiem, 'Gợi ý bí mật về quần đảo phía Đông');
  assert.equal(parsedVisual[0].hang_ngang[0].dap_an, 'BIEN');
});
