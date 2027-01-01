import { VuotChuongNgaiVat, ObstacleRow, TangTocQuestion, TangTocCaiTienQuestion, TangTocCaiTienHint, MediaAttachment } from '../types';

export interface ParsedJeopardyClue {
  points: number;
  question: string;
  dap_an_dung: string;
  media?: MediaAttachment;
}

export interface ParsedJeopardyCategory {
  title: string;
  clues: ParsedJeopardyClue[];
}

export interface ParsedJeopardyResult {
  boardSize: '5x4' | '6x5';
  categories: ParsedJeopardyCategory[];
}

function normalizeHeaderText(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

function parseMediaType(raw: unknown): 'image' | 'video' | 'audio' {
  const s = normalizeHeaderText(raw);
  if (s.includes('audio') || s.includes('am thanh') || s === 'am' || s.includes('mp3') || s.includes('sound')) {
    return 'audio';
  }
  if (s.includes('video') || s.includes('clip') || s.includes('mp4') || s.includes('phim')) {
    return 'video';
  }
  return 'image';
}

function buildMediaAttachment(urlRaw: unknown, typeRaw?: unknown): MediaAttachment | undefined {
  const url = String(urlRaw ?? '').trim();
  if (!url) return undefined;
  return { url, type: parseMediaType(typeRaw) };
}

function isRowEmpty(row: any[] | undefined): boolean {
  if (!row || row.length === 0) return true;
  return row.every((cell) => String(cell ?? '').trim() === '');
}

function isJeopardyHeaderRow(row: any[]): boolean {
  if (!row || row.length < 3) return false;
  const c0 = normalizeHeaderText(row[0]);
  const c1 = normalizeHeaderText(row[1]);
  const c2 = normalizeHeaderText(row[2]);
  const c3 = normalizeHeaderText(row[3]);

  const col0IsHeader =
    c0 === 'category' ||
    c0 === 'chu de' ||
    c0 === 'ma chu de' ||
    c0 === 'ten chu de' ||
    c0.includes('category');
  const col2Or3IsQuestion =
    c2 === 'question' ||
    c2 === 'cau hoi' ||
    c2 === 'goi y' ||
    c2 === 'noi dung' ||
    c3 === 'question' ||
    c3 === 'cau hoi';
  const col1IsHeader =
    c1 === 'points' ||
    c1 === 'point' ||
    c1 === 'diem' ||
    c1 === 'muc diem' ||
    c1 === 'q#' ||
    c1 === 'ten chu de' ||
    c1 === 'chu de';

  return col0IsHeader && (col1IsHeader || col2Or3IsQuestion);
}

/**
 * Parses a Jeopardy! Excel sheet AOA (`sheet_to_json(sheet, { header: 1 })`).
 */
export function parseJeopardySheetRows(rawRows: any[][]): ParsedJeopardyResult {
  if (!rawRows || rawRows.length === 0) {
    return { boardSize: '5x4', categories: [] };
  }

  let boardSize: '5x4' | '6x5' = '5x4';
  let headerRowIdx = -1;

  const scanLimit = Math.min(5, rawRows.length);
  for (let r = 0; r < scanLimit; r++) {
    const row = rawRows[r] || [];
    const c0 = normalizeHeaderText(row[0]);
    const c1 = String(row[1] ?? '').trim();

    if (c0.includes('kich thuoc') || c0.includes('board size')) {
      if (c1.includes('6x5')) boardSize = '6x5';
      else if (c1.includes('5x4')) boardSize = '5x4';
      continue;
    }

    if (headerRowIdx === -1 && isJeopardyHeaderRow(row)) {
      headerRowIdx = r;
    }
  }

  if (rawRows[0]?.[1] && String(rawRows[0][1]).includes('6x5')) {
    boardSize = '6x5';
  }
  const dataStartRow = headerRowIdx >= 0 ? headerRowIdx + 1 : (
    rawRows[0] && normalizeHeaderText(rawRows[0][0]).includes('kich thuoc') ? 2 : 1
  );

  const headerRow = headerRowIdx >= 0 ? (rawRows[headerRowIdx] || []) : (rawRows[1] || []);
  const header0 = normalizeHeaderText(headerRow[0]);
  const header1 = normalizeHeaderText(headerRow[1]);
  const isOld7ColFormat =
    header0.includes('ma chu de') ||
    (headerRow.length >= 7 && header1.includes('ten chu de'));

  const catMap = new Map<string, ParsedJeopardyCategory>();
  const catClueCounts = new Map<string, number>();
  let currentCategoryTitle = '';

  for (let r = dataStartRow; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!row || row.length === 0) continue;

    let catTitle = '';
    let qNumOrPoints = '';
    let question = '';
    let dapAn = '';
    let mediaUrl = '';
    let mediaTypeRaw = '';

    if (isOld7ColFormat) {
      const rawTitle = String(row[1] ?? '').trim().toUpperCase();
      if (rawTitle) currentCategoryTitle = rawTitle;
      catTitle = currentCategoryTitle;
      qNumOrPoints = String(row[2] ?? '').trim();
      question = String(row[3] ?? '').trim();
      dapAn = String(row[4] ?? '').trim().toUpperCase();
      mediaUrl = String(row[5] ?? '').trim();
      mediaTypeRaw = String(row[6] ?? '').toLowerCase().trim();
    } else {
      const cellA = String(row[0] ?? '').trim().toUpperCase();
      const normA = normalizeHeaderText(cellA);
      const isSkipMeta =
        normA.includes('kich thuoc') ||
        normA === 'category' ||
        normA === 'chu de' ||
        normA === 'ten chu de';
      if (cellA && !isSkipMeta) {
        currentCategoryTitle = cellA;
      }
      catTitle = currentCategoryTitle;
      qNumOrPoints = String(row[1] ?? '').trim();
      question = String(row[2] ?? '').trim();
      dapAn = String(row[3] ?? '').trim().toUpperCase();
      mediaUrl = String(row[4] ?? '').trim();
      mediaTypeRaw = String(row[5] ?? '').toLowerCase().trim();
    }

    if (!catTitle || !question) continue;
    const normQ = normalizeHeaderText(question);
    if (normQ === 'question' || normQ === 'cau hoi' || normQ === 'goi y' || normQ === 'noi dung cau hoi') {
      continue;
    }

    let points = 0;
    const cleanStr = qNumOrPoints.trim();
    const directNum = Number(cleanStr.replace(/[^\d.-]/g, ''));
    if (!isNaN(directNum) && directNum > 0 && !cleanStr.toUpperCase().startsWith('Q')) {
      points = directNum;
    } else if (cleanStr.toUpperCase().startsWith('Q')) {
      const extraNum = cleanStr.match(/Q\d+.*?(\d+)/i);
      if (extraNum) {
        points = Number(extraNum[1]);
      } else {
        const matchQ = cleanStr.toUpperCase().match(/Q(\d+)/);
        if (matchQ) {
          points = Number(matchQ[1]) * 10;
        }
      }
    }

    if (!points || isNaN(points)) {
      const currentCount = catClueCounts.get(catTitle) || 0;
      points = (currentCount + 1) * 10;
    }

    const media = buildMediaAttachment(mediaUrl, mediaTypeRaw);

    if (!catMap.has(catTitle)) {
      catMap.set(catTitle, { title: catTitle, clues: [] });
    }
    catMap.get(catTitle)!.clues.push({
      points,
      question,
      dap_an_dung: dapAn,
      media
    });
    catClueCounts.set(catTitle, (catClueCounts.get(catTitle) || 0) + 1);
  }

  let categories = Array.from(catMap.values());
  if (boardSize === '5x4' && (categories.length >= 6 || categories.some(c => c.clues.length >= 5))) {
    boardSize = '6x5';
  }

  const maxCats = boardSize === '6x5' ? 6 : 5;
  const maxClues = boardSize === '6x5' ? 5 : 4;
  categories = categories.slice(0, maxCats).map(cat => ({
    ...cat,
    clues: cat.clues.slice(0, maxClues)
  }));

  return { boardSize, categories };
}

/**
 * Ensures a normalized list of CNVs for a match (backward-compatible with legacy single `vuot_chuong_ngai_vat`).
 * Guarantees every CNV has an `id`.
 */
export function getNormalizedVcnvList(matchQuestions?: {
  vuot_chuong_ngai_vat?: VuotChuongNgaiVat;
  vcnv_list?: VuotChuongNgaiVat[];
} | null): VuotChuongNgaiVat[] {
  const rawList = (matchQuestions?.vcnv_list && Array.isArray(matchQuestions.vcnv_list) && matchQuestions.vcnv_list.length > 0)
    ? matchQuestions.vcnv_list
    : (matchQuestions?.vuot_chuong_ngai_vat ? [matchQuestions.vuot_chuong_ngai_vat] : []);

  return rawList.map((item, idx) => ({
    ...item,
    id: (item.id && String(item.id).trim()) ? String(item.id).trim() : `CNV_${idx + 1}`
  }));
}

/**
 * Creates a blank CNV object with either 4 HN (5 rows including center) or 8 HN (8 rows).
 */
export function createEmptyVcnv(soHN: 4 | 8 = 4, id: string = 'CNV_1'): VuotChuongNgaiVat {
  const rowCount = soHN === 8 ? 8 : 5;
  const rows: ObstacleRow[] = Array.from({ length: rowCount }, (_, i) => ({
    id: i + 1,
    cau_hoi: '',
    dap_an: '',
    so_ky_tu: 0
  }));
  return {
    id,
    tu_khoa_chinh: '',
    anh_goc_url: 'https://images.unsplash.com/photo-1543731068-7e0f5beff43a?w=800',
    so_hang_ngang: soHN,
    o_mao_hiem: '',
    hang_ngang: rows
  };
}

export const VCNV_SHEET_HEADERS = [
  'Mã CNV',
  'Từ Khóa Chính',
  'Ảnh Nền Gốc URL',
  'Số HN (4/8)',
  'ID Hàng Ngang',
  'Câu Hỏi Gợi Ý',
  'Đáp Án',
  'Số Ký Tự',
  'Đường Dẫn Media (URL)',
  'Loại Media (image/audio/video)',
  'Ô Mạo Hiểm'
];

export const TANG_TOC_SHEET_HEADERS = [
  'ID',
  'Nội Dung Mô Tả',
  'Đáp Án Đúng',
  'Thời Gian (Giây)',
  'Giải Thích',
  'Đường Dẫn Media (URL)',
  'Loại Media (image/audio/video)',
  'Đường Dẫn Media Đáp Án (URL)',
  'Loại Media Đáp Án (image/audio/video)'
];

export const TANG_TOC_CAI_TIEN_SHEET_HEADERS = [
  'Mã Câu Hỏi (ID)',
  'Số Gợi Ý (3/4)',
  'Nội Dung Câu Hỏi',
  'Đáp Án Đúng',
  'STT Gợi Ý',
  'Nội Dung Gợi Ý',
  'Đường Dẫn Media Gợi Ý (URL)',
  'Loại Media Gợi Ý (image/audio/video)'
];

/**
 * Exports all CNVs into a single flat copy-pasteable Excel AOA sheet.
 * Every row carries `Mã CNV` so users can select and copy-paste unlimited CNV blocks.
 */
export function buildVcnvSheetAoa(cnvList: VuotChuongNgaiVat[]): any[][] {
  const aoa: any[][] = [VCNV_SHEET_HEADERS];
  cnvList.forEach((cnv, cIdx) => {
    const cnvId = (cnv.id && String(cnv.id).trim()) ? String(cnv.id).trim() : `CNV_${cIdx + 1}`;
    const soHN: 4 | 8 = cnv.so_hang_ngang === 8 || (cnv.hang_ngang?.length || 0) > 5 ? 8 : 4;
    const targetRowsCount = soHN === 8 ? 8 : 5;
    const rows = cnv.hang_ngang || [];
    for (let i = 0; i < targetRowsCount; i++) {
      const r = rows[i];
      const dapAn = String(r?.dap_an ?? '').trim().toUpperCase();
      aoa.push([
        cnvId,
        i === 0 ? (cnv.tu_khoa_chinh || '') : '',
        i === 0 ? (cnv.anh_goc_url || '') : '',
        i === 0 ? soHN : '',
        r?.id ?? (i + 1),
        r?.cau_hoi ?? '',
        dapAn,
        r?.so_ky_tu || dapAn.replace(/\s+/g, '').length || 0,
        r?.media?.url ?? '',
        r?.media?.type ?? 'image',
        i === 0 ? (cnv.o_mao_hiem || '') : ''
      ]);
    }
  });
  return aoa;
}

/**
 * Parses a VCNV Excel AOA sheet supporting unlimited CNVs in 3 formats:
 * 1. Flat ID-based table (new default): single header with "Mã CNV", unlimited copy-pasteable rows.
 * 2. Repeatable block format in a single sheet (multiple stacked CNV metadata blocks).
 * 3. Legacy single-CNV 4-row metadata sheet.
 */
export function parseVcnvSheetRows(rawRows: any[][], startIndex: number = 1): VuotChuongNgaiVat[] {
  if (!rawRows || rawRows.length === 0) return [];

  const defaultImg = 'https://images.unsplash.com/photo-1543731068-7e0f5beff43a?w=800';

  // Detect Format 1: New flat ID-based table (scan first 3 rows for header with "ma cnv" / "id cnv")
  let flatHeaderIdx = -1;
  for (let r = 0; r < Math.min(3, rawRows.length); r++) {
    const row = rawRows[r] || [];
    const joined = row.map((c) => normalizeHeaderText(c));
    const hasCnvId = joined.some((h) => h === 'ma cnv' || h === 'id cnv' || h === 'cnv id' || h === 'ma_cnv' || h === 'id_cnv');
    const hasRowId = joined.some((h) => h.includes('hang ngang') || h.includes('cau hoi goi y') || h === 'dap an');
    if (hasCnvId && hasRowId) {
      flatHeaderIdx = r;
      break;
    }
  }

  if (flatHeaderIdx >= 0) {
    const header = (rawRows[flatHeaderIdx] || []).map((c) => normalizeHeaderText(c));
    const findCol = (predicate: (h: string) => boolean, fallback: number) => {
      const idx = header.findIndex(predicate);
      return idx >= 0 ? idx : fallback;
    };

    const colId = findCol((h) => h === 'ma cnv' || h === 'id cnv' || h === 'cnv id' || h === 'ma_cnv' || h === 'id_cnv', 0);
    const colKeyword = findCol((h) => h.includes('tu khoa'), 1);
    const colImg = findCol((h) => h.includes('anh nen') || h.includes('anh goc') || (h.includes('anh') && h.includes('url')), 2);
    const colSoHN = findCol((h) => h.includes('so hn') || h.includes('so hang ngang'), 3);
    const colRowId = findCol((h) => h.includes('id hang ngang') || h === 'hang ngang' || h === 'stt', 4);
    const colQuestion = findCol((h) => h.includes('cau hoi'), 5);
    const colAnswer = findCol((h) => h.includes('dap an'), 6);
    const colChars = findCol((h) => h.includes('so ky tu') || h.includes('ky tu'), 7);
    const colMediaUrl = findCol((h) => h.includes('media') && !h.includes('loai'), 8);
    const colMediaType = findCol((h) => h.includes('loai media') || h.includes('loai'), 9);
    const colOmh = findCol((h) => h.includes('o mao hiem') || h === 'omh', 10);

    const groups: { id: string; keyword: string; imgUrl: string; explicitSoHN: 4 | 8 | null; oMaoHiem: string; rows: ObstacleRow[] }[] = [];
    const groupById = new Map<string, (typeof groups)[number]>();
    let currentGroup: (typeof groups)[number] | null = null;
    let autoCounter = startIndex;

    for (let r = flatHeaderIdx + 1; r < rawRows.length; r++) {
      const row = rawRows[r];
      if (isRowEmpty(row)) continue;

      const rawId = String(row[colId] ?? '').trim();
      const normId = normalizeHeaderText(rawId);
      // Skip accidentally repeated header row from copy-paste
      if (normId === 'ma cnv' || normId === 'id cnv' || normId === 'cnv id') continue;

      const rawKeyword = String(row[colKeyword] ?? '').trim().toUpperCase();
      const rawImg = String(row[colImg] ?? '').trim();
      const rawSoHNNum = Number(row[colSoHN]);
      const explicitSoHN: 4 | 8 | null = rawSoHNNum === 8 ? 8 : (rawSoHNNum === 4 ? 4 : null);
      const rawOmh = colOmh >= 0 && colOmh < row.length ? String(row[colOmh] ?? '').trim() : '';

      const rawRowIdNum = Number(row[colRowId]);
      const question = String(row[colQuestion] ?? '').trim();
      const dapAn = String(row[colAnswer] ?? '').trim().toUpperCase();
      const charsRaw = Number(row[colChars]);
      const media = buildMediaAttachment(row[colMediaUrl], row[colMediaType]);

      // Skip rows that have neither CNV identifier/keyword nor obstacle row content
      const hasAnyRowContent = Boolean(question || dapAn || media || (rawRowIdNum > 0));
      if (!rawId && !rawKeyword && !rawOmh && !hasAnyRowContent) continue;

      let targetGroup: (typeof groups)[number] | null = null;

      if (rawId) {
        const key = rawId.toUpperCase();
        // If user pasted another CNV with a new keyword but forgot to change the ID, start a new group!
        const existing = groupById.get(key);
        if (existing && rawKeyword && existing.keyword && rawKeyword !== existing.keyword && rawRowIdNum === 1) {
          const uniqueId = `${rawId}_${groups.length + 1}`;
          targetGroup = { id: uniqueId, keyword: rawKeyword, imgUrl: rawImg, explicitSoHN, oMaoHiem: rawOmh, rows: [] };
          groups.push(targetGroup);
          groupById.set(uniqueId.toUpperCase(), targetGroup);
        } else if (existing) {
          targetGroup = existing;
        } else {
          targetGroup = { id: rawId, keyword: rawKeyword, imgUrl: rawImg, explicitSoHN, oMaoHiem: rawOmh, rows: [] };
          groups.push(targetGroup);
          groupById.set(key, targetGroup);
        }
      } else if (rawKeyword && (!currentGroup || (currentGroup.keyword && rawKeyword !== currentGroup.keyword && (!rawRowIdNum || rawRowIdNum === 1)))) {
        const autoId = `CNV_${autoCounter++}`;
        targetGroup = { id: autoId, keyword: rawKeyword, imgUrl: rawImg, explicitSoHN, oMaoHiem: rawOmh, rows: [] };
        groups.push(targetGroup);
        groupById.set(autoId.toUpperCase(), targetGroup);
      } else {
        targetGroup = currentGroup;
        if (!targetGroup) {
          const autoId = `CNV_${autoCounter++}`;
          targetGroup = { id: autoId, keyword: rawKeyword, imgUrl: rawImg, explicitSoHN, oMaoHiem: rawOmh, rows: [] };
          groups.push(targetGroup);
          groupById.set(autoId.toUpperCase(), targetGroup);
        }
      }

      currentGroup = targetGroup;
      if (rawKeyword && !targetGroup.keyword) targetGroup.keyword = rawKeyword;
      if (rawImg && !targetGroup.imgUrl) targetGroup.imgUrl = rawImg;
      if (rawOmh && !targetGroup.oMaoHiem) targetGroup.oMaoHiem = rawOmh;
      if (explicitSoHN !== null && targetGroup.explicitSoHN === null) targetGroup.explicitSoHN = explicitSoHN;

      const rowId = (rawRowIdNum > 0 && Number.isFinite(rawRowIdNum)) ? rawRowIdNum : (targetGroup.rows.length + 1);
      targetGroup.rows.push({
        id: rowId,
        cau_hoi: question,
        dap_an: dapAn,
        so_ky_tu: (charsRaw > 0 && Number.isFinite(charsRaw)) ? charsRaw : dapAn.replace(/\s+/g, '').length,
        media
      });
    }

    return groups.map((g, idx) => {
      const soHN: 4 | 8 = g.explicitSoHN === 8 || g.rows.length > 5 || g.rows.some((rr) => rr.id > 5) ? 8 : 4;
      const targetRowsCount = soHN === 8 ? 8 : 5;
      const rows = [...g.rows];
      while (rows.length < targetRowsCount) {
        rows.push({
          id: rows.length + 1,
          cau_hoi: '',
          dap_an: '',
          so_ky_tu: 0
        });
      }
      return {
        id: g.id || `CNV_${startIndex + idx}`,
        tu_khoa_chinh: g.keyword,
        anh_goc_url: g.imgUrl || defaultImg,
        so_hang_ngang: soHN,
        o_mao_hiem: g.oMaoHiem || '',
        hang_ngang: rows.slice(0, targetRowsCount)
      };
    });
  }

  // Format 2 & 3: Repeatable visual/legacy metadata blocks (supports 1 or N CNVs stacked vertically in one sheet)
  // Visual template block (matching screenshot):
  //   Row r:   A = <ID> (e.g. 1, 2, CNV_1), B..F (merged) = <Từ khóa chính>
  //   Row r+1: A = "Link Ảnh", B..F = <URL>
  //   Row r+2: A = "Số HN", B..C = <4|5|8>
  //   Row r+3: A = "ID Hàng Ngang", ...
  //   Rows r+4..r+11: obstacle rows 1..8
  // Legacy metadata block:
  //   Optional "Mã CNV" row, then "Từ Khóa Chính" row, "Ảnh Nền Gốc URL", "Số HN", "ID Hàng Ngang", rows...
  const result: VuotChuongNgaiVat[] = [];
  let rIdx = 0;

  const isVisualBlockStartAt = (idx: number): boolean => {
    if (idx < 0 || idx >= rawRows.length) return false;
    const row = rawRows[idx];
    if (!row || isRowEmpty(row)) return false;
    const col0 = normalizeHeaderText(row[0]);
    if (!col0) return false;
    if (col0.includes('tu khoa') || col0.includes('ma cnv') || col0.includes('link anh') || col0.includes('anh nen') || col0.includes('so hn') || col0.includes('o mao hiem') || col0 === 'omh' || col0.includes('id hang ngang')) {
      return false;
    }
    const next1 = normalizeHeaderText(rawRows[idx + 1]?.[0]);
    const next2 = normalizeHeaderText(rawRows[idx + 2]?.[0]);
    const next3 = normalizeHeaderText(rawRows[idx + 3]?.[0]);
    const next4 = normalizeHeaderText(rawRows[idx + 4]?.[0]);
    return (
      next1.includes('anh') ||
      next2.includes('so hn') ||
      next3.includes('o mao hiem') ||
      next3.includes('id hang ngang') ||
      next4.includes('id hang ngang')
    );
  };

  while (rIdx < rawRows.length) {
    const row = rawRows[rIdx];
    const col0 = normalizeHeaderText(row?.[0]);
    const isLegacyBlockStart =
      col0.includes('tu khoa chinh') ||
      col0 === 'tu khoa' ||
      col0.includes('ma cnv');
    const isVisualStart = !isLegacyBlockStart && isVisualBlockStartAt(rIdx);

    if (!isLegacyBlockStart && !isVisualStart && !(rIdx === 0 && !isRowEmpty(row))) {
      rIdx++;
      continue;
    }

    let cnvId = `CNV_${startIndex + result.length}`;
    let keyword = '';
    let imgUrl = '';
    let parsedSoHN: 4 | 8 = 4;
    let cursor = rIdx;

    if (isVisualStart) {
      const rawBlockId = String(rawRows[cursor]?.[0] ?? '').trim();
      if (rawBlockId) {
        cnvId = /^\d+$/.test(rawBlockId) ? `CNV_${rawBlockId}` : rawBlockId;
      }
      keyword = String(rawRows[cursor]?.[1] ?? '').trim().toUpperCase();
      cursor++;
    } else {
      // Optional "Mã CNV" metadata row
      if (normalizeHeaderText(rawRows[cursor]?.[0]).includes('ma cnv')) {
        const val = String(rawRows[cursor]?.[1] ?? '').trim();
        if (val) cnvId = val;
        cursor++;
      }

      // Keyword row
      if (cursor < rawRows.length && normalizeHeaderText(rawRows[cursor]?.[0]).includes('tu khoa')) {
        keyword = String(rawRows[cursor]?.[1] ?? '').trim().toUpperCase();
        cursor++;
      } else if (cursor === 0) {
        keyword = String(rawRows[cursor]?.[1] ?? '').trim().toUpperCase();
        cursor++;
      }
    }

    // Image URL row ("Link Ảnh" or "Ảnh Nền Gốc URL")
    if (cursor < rawRows.length && normalizeHeaderText(rawRows[cursor]?.[0]).includes('anh')) {
      imgUrl = String(rawRows[cursor]?.[1] ?? '').trim();
      cursor++;
    }

    // Số HN row
    let explicitRowCount = 0;
    if (cursor < rawRows.length && normalizeHeaderText(rawRows[cursor]?.[0]).includes('so hn')) {
      const rawHn = Number(rawRows[cursor]?.[1]);
      if (Number.isFinite(rawHn) && rawHn > 0) {
        explicitRowCount = rawHn;
        parsedSoHN = rawHn > 5 ? 8 : 4;
      }
      cursor++;
    }

    // Optional Ô Mạo Hiểm (OMH) single-cell row
    let oMaoHiem = '';
    if (cursor < rawRows.length) {
      const maybeOmhLbl = normalizeHeaderText(rawRows[cursor]?.[0]);
      if (maybeOmhLbl.includes('o mao hiem') || maybeOmhLbl === 'omh') {
        oMaoHiem = String(rawRows[cursor]?.[1] ?? '').trim();
        cursor++;
      }
    }

    // Skip obstacle row header if present
    if (cursor < rawRows.length && normalizeHeaderText(rawRows[cursor]?.[0]).includes('id hang ngang')) {
      cursor++;
    }

    const parsedRows: ObstacleRow[] = [];
    while (cursor < rawRows.length) {
      const curRow = rawRows[cursor];
      if (isRowEmpty(curRow)) {
        cursor++;
        break;
      }
      const nextCol0 = normalizeHeaderText(curRow?.[0]);
      if (nextCol0.includes('tu khoa chinh') || nextCol0.includes('ma cnv') || isVisualBlockStartAt(cursor)) {
        break;
      }
      const cauHoi = String(curRow[1] ?? '').trim();
      const dapAn = String(curRow[2] ?? '').trim().toUpperCase();
      const charsRaw = Number(curRow[3]);
      const media = buildMediaAttachment(curRow[4], curRow[5]);
      parsedRows.push({
        id: Number(curRow[0]) || (parsedRows.length + 1),
        cau_hoi: cauHoi,
        dap_an: dapAn,
        so_ky_tu: (charsRaw > 0 && Number.isFinite(charsRaw)) ? charsRaw : (dapAn.replace(/\s+/g, '').length || 0),
        media
      });
      cursor++;
    }

    // Skip completely blank template blocks (e.g. blank block 2 copied from template)
    const hasRowContent = parsedRows.some((rr) => rr.cau_hoi !== '' || rr.dap_an !== '' || Boolean(rr.media));
    if (!keyword && !hasRowContent && !imgUrl && !oMaoHiem) {
      rIdx = cursor;
      continue;
    }

    const filledRowCount = parsedRows.reduce((acc, rr) => (rr.cau_hoi || rr.dap_an || rr.media ? Math.max(acc, rr.id) : acc), 0);
    const finalSoHN: 4 | 8 = (parsedSoHN === 8 || explicitRowCount > 5 || filledRowCount > 5) ? 8 : 4;
    const targetRowsCount = finalSoHN === 8 ? 8 : 5;
    while (parsedRows.length < targetRowsCount) {
      parsedRows.push({
        id: parsedRows.length + 1,
        cau_hoi: '',
        dap_an: '',
        so_ky_tu: 0
      });
    }

    result.push({
      id: cnvId,
      tu_khoa_chinh: keyword,
      anh_goc_url: imgUrl || defaultImg,
      so_hang_ngang: finalSoHN,
      o_mao_hiem: oMaoHiem,
      hang_ngang: parsedRows.slice(0, targetRowsCount)
    });

    rIdx = cursor;
  }

  return result;
}

/**
 * Exports unlimited Tăng Tốc (Traditional) questions into a flat copy-pasteable Excel AOA sheet.
 */
export function buildTangTocTraditionalSheetAoa(questions: TangTocQuestion[]): any[][] {
  const aoa: any[][] = [TANG_TOC_SHEET_HEADERS];
  questions.forEach((q, idx) => {
    const idVal = (q.id !== undefined && q.id !== null && String(q.id).trim() !== '') ? String(q.id).trim() : `TT_${idx + 1}`;
    aoa.push([
      idVal,
      q.noi_dung || '',
      q.dap_an_dung || '',
      q.thoi_gian || 30,
      q.chu_thich || '',
      q.media?.url || '',
      q.media?.type || 'image',
      q.media_dap_an?.url || '',
      q.media_dap_an?.type || 'image'
    ]);
  });
  return aoa;
}

/**
 * Parses unlimited Tăng Tốc (Traditional) questions from an Excel AOA sheet.
 * Preserves custom IDs (e.g. `TT_1`, `TT_2026_A`, or numeric IDs) and auto-assigns `TT_N` when empty.
 */
export function parseTangTocTraditionalSheetRows(rawRows: any[][]): TangTocQuestion[] {
  if (!rawRows || rawRows.length === 0) return [];

  let headerIdx = -1;
  for (let r = 0; r < Math.min(3, rawRows.length); r++) {
    const row = rawRows[r] || [];
    const norm = row.map((c) => normalizeHeaderText(c));
    if (norm.some((h) => h.includes('noi dung') || h.includes('dap an'))) {
      headerIdx = r;
      break;
    }
  }

  const startRow = headerIdx >= 0 ? headerIdx + 1 : 1;
  const header = (headerIdx >= 0 ? rawRows[headerIdx] : rawRows[0] || []).map((c) => normalizeHeaderText(c));
  const findCol = (predicate: (h: string) => boolean, fallback: number) => {
    const idx = header.findIndex(predicate);
    return idx >= 0 ? idx : fallback;
  };

  const colId = findCol((h) => h === 'id' || h.includes('ma cau hoi') || h.includes('ma tt'), 0);
  const colContent = findCol((h) => h.includes('noi dung'), 1);
  const colAns = findCol((h) => h.includes('dap an'), 2);
  const colTime = findCol((h) => h.includes('thoi gian'), 3);
  const colNote = findCol((h) => h.includes('giai thich') || h.includes('chu thich'), 4);
  const colMediaUrl = findCol((h) => h.includes('media') && !h.includes('dap an') && !h.includes('loai'), 5);
  const colMediaType = findCol((h) => h.includes('loai media') && !h.includes('dap an'), 6);
  const colAnsMediaUrl = findCol((h) => h.includes('media dap an') && !h.includes('loai'), 7);
  const colAnsMediaType = findCol((h) => h.includes('loai media dap an'), 8);

  const parsed: TangTocQuestion[] = [];
  for (let r = startRow; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (isRowEmpty(row)) continue;

    const rawId = String(row[colId] ?? '').trim();
    const normId = normalizeHeaderText(rawId);
    // Skip accidentally repeated header rows from copy-paste
    if (normId === 'id' || normId === 'ma cau hoi (id)' || normId === 'ma cau hoi') continue;

    const content = String(row[colContent] ?? '').trim();
    const ans = String(row[colAns] ?? '').trim().toUpperCase();
    const media = buildMediaAttachment(row[colMediaUrl], row[colMediaType]);
    const mediaDapAn = colAnsMediaUrl < row.length ? buildMediaAttachment(row[colAnsMediaUrl], row[colAnsMediaType]) : undefined;

    if (!content && !ans && !media && !mediaDapAn) continue;

    const tgRaw = Number(row[colTime]);
    const thoiGian = (tgRaw === 10 || tgRaw === 20 || tgRaw === 30 || tgRaw === 40)
      ? tgRaw
      : (parsed.length < 2 ? 20 : 30);

    parsed.push({
      id: rawId || `TT_${parsed.length + 1}`,
      noi_dung: content,
      dap_an_dung: ans,
      thoi_gian: thoiGian,
      chu_thich: String(row[colNote] ?? '').trim(),
      media,
      media_dap_an: mediaDapAn
    });
  }

  return parsed;
}

/**
 * Exports unlimited Tăng Tốc Cải Tiến questions into a single flat copy-pasteable Excel AOA sheet.
 * Every hint row carries `Mã Câu Hỏi (ID)` so users can copy-paste unlimited questions seamlessly.
 */
export function buildTangTocCaiTienSheetAoa(questions: TangTocCaiTienQuestion[]): any[][] {
  const aoa: any[][] = [TANG_TOC_CAI_TIEN_SHEET_HEADERS];
  questions.forEach((q, idx) => {
    const qId = (q.id !== undefined && q.id !== null && String(q.id).trim() !== '') ? String(q.id).trim() : `TTCT_${idx + 1}`;
    const hintCount: 3 | 4 = q.loai_cau_hoi === 4 ? 4 : 3;
    for (let h = 1; h <= hintCount; h++) {
      const g = (q.goi_y || []).find((item) => item.stt === h);
      aoa.push([
        qId,
        h === 1 ? hintCount : '',
        h === 1 ? (q.noi_dung || '') : '',
        h === 1 ? (q.dap_an_dung || '') : '',
        h,
        g?.noi_dung || '',
        g?.media?.url || '',
        g?.media?.type || 'image'
      ]);
    }
  });
  return aoa;
}

/**
 * Parses an unlimited number of Tăng Tốc Cải Tiến questions from an Excel AOA.
 * Supports:
 * 1. New flat ID-based table (copy-pasteable single header with "Mã Câu Hỏi (ID)" + "STT Gợi Ý").
 * 2. Legacy stacked block format (backward compatible).
 */
export function parseTangTocCaiTienSheetRows(rawRows: any[][]): TangTocCaiTienQuestion[] {
  if (!rawRows || rawRows.length === 0) return [];

  // Detect Format 1: New flat ID-based table
  let flatHeaderIdx = -1;
  for (let r = 0; r < Math.min(3, rawRows.length); r++) {
    const row = rawRows[r] || [];
    const norm = row.map((c) => normalizeHeaderText(c));
    const hasQId = norm.some((h) => h.includes('ma cau hoi') || h === 'id' || h === 'ma ttct');
    const hasStt = norm.some((h) => h.includes('stt goi y') || h === 'stt');
    if (hasQId && hasStt) {
      flatHeaderIdx = r;
      break;
    }
  }

  if (flatHeaderIdx >= 0) {
    const header = (rawRows[flatHeaderIdx] || []).map((c) => normalizeHeaderText(c));
    const findCol = (predicate: (h: string) => boolean, fallback: number) => {
      const idx = header.findIndex(predicate);
      return idx >= 0 ? idx : fallback;
    };

    const colId = findCol((h) => h.includes('ma cau hoi') || h === 'id' || h === 'ma ttct', 0);
    const colLoai = findCol((h) => h.includes('so goi y') || h.includes('loai'), 1);
    const colContent = findCol((h) => h.includes('noi dung cau hoi'), 2);
    const colAns = findCol((h) => h.includes('dap an'), 3);
    const colStt = findCol((h) => h.includes('stt goi y') || h === 'stt', 4);
    const colHintText = findCol((h) => h.includes('noi dung goi y'), 5);
    const colHintMedia = findCol((h) => h.includes('media') && !h.includes('loai'), 6);
    const colHintMediaType = findCol((h) => h.includes('loai media'), 7);

    const groups: {
      id: string;
      explicitLoai: 3 | 4 | null;
      noiDung: string;
      dapAn: string;
      hints: TangTocCaiTienHint[];
    }[] = [];
    const groupById = new Map<string, (typeof groups)[number]>();
    let currentGroup: (typeof groups)[number] | null = null;

    for (let r = flatHeaderIdx + 1; r < rawRows.length; r++) {
      const row = rawRows[r];
      if (isRowEmpty(row)) continue;

      const rawId = String(row[colId] ?? '').trim();
      const normId = normalizeHeaderText(rawId);
      if (normId.includes('ma cau hoi') || normId === 'id') continue;

      const loaiRaw = Number(row[colLoai]);
      const explicitLoai: 3 | 4 | null = loaiRaw === 4 ? 4 : (loaiRaw === 3 ? 3 : null);
      const noiDung = String(row[colContent] ?? '').trim();
      const dapAn = String(row[colAns] ?? '').trim().toUpperCase();
      const sttRaw = Number(row[colStt]);
      const hintText = String(row[colHintText] ?? '').trim();
      const hintMedia = buildMediaAttachment(row[colHintMedia], row[colHintMediaType]);

      if (!rawId && !noiDung && !dapAn && !hintText && !hintMedia) continue;

      let targetGroup: (typeof groups)[number] | null = null;
      if (rawId) {
        const key = rawId.toUpperCase();
        const existing = groupById.get(key);
        if (existing && noiDung && existing.noiDung && noiDung !== existing.noiDung && sttRaw === 1) {
          const uniqueId = `${rawId}_${groups.length + 1}`;
          targetGroup = { id: uniqueId, explicitLoai, noiDung, dapAn, hints: [] };
          groups.push(targetGroup);
          groupById.set(uniqueId.toUpperCase(), targetGroup);
        } else if (existing) {
          targetGroup = existing;
        } else {
          targetGroup = { id: rawId, explicitLoai, noiDung, dapAn, hints: [] };
          groups.push(targetGroup);
          groupById.set(key, targetGroup);
        }
      } else if (noiDung && (!currentGroup || (currentGroup.noiDung && noiDung !== currentGroup.noiDung && (!sttRaw || sttRaw === 1)))) {
        const autoId = `TTCT_${groups.length + 1}`;
        targetGroup = { id: autoId, explicitLoai, noiDung, dapAn, hints: [] };
        groups.push(targetGroup);
        groupById.set(autoId.toUpperCase(), targetGroup);
      } else {
        targetGroup = currentGroup;
        if (!targetGroup) {
          const autoId = `TTCT_${groups.length + 1}`;
          targetGroup = { id: autoId, explicitLoai, noiDung, dapAn, hints: [] };
          groups.push(targetGroup);
          groupById.set(autoId.toUpperCase(), targetGroup);
        }
      }

      currentGroup = targetGroup;
      if (explicitLoai !== null && targetGroup.explicitLoai === null) targetGroup.explicitLoai = explicitLoai;
      if (noiDung && !targetGroup.noiDung) targetGroup.noiDung = noiDung;
      if (dapAn && !targetGroup.dapAn) targetGroup.dapAn = dapAn;

      targetGroup.hints.push({
        stt: (sttRaw > 0 && Number.isFinite(sttRaw)) ? sttRaw : (targetGroup.hints.length + 1),
        noi_dung: hintText,
        media: hintMedia
      });
    }

    return groups.map((g, idx) => {
      const loai: 3 | 4 = g.explicitLoai === 4 || g.hints.length >= 4 ? 4 : 3;
      const hints = [...g.hints];
      while (hints.length < loai) {
        hints.push({ stt: hints.length + 1, noi_dung: '' });
      }
      return {
        id: g.id || `TTCT_${idx + 1}`,
        loai_cau_hoi: loai,
        noi_dung: g.noiDung,
        dap_an_dung: g.dapAn,
        goi_y: hints.slice(0, loai).map((h, hIdx) => ({ ...h, stt: hIdx + 1 }))
      };
    });
  }

  // Format 2: Legacy block format (backward compatible)
  const parsed: TangTocCaiTienQuestion[] = [];
  let rIdx = 0;

  while (rIdx < rawRows.length) {
    const row = rawRows[rIdx];
    const col0Str = row && row[0] !== undefined && row[0] !== null ? String(row[0]).trim() : '';
    const normCol0 = normalizeHeaderText(col0Str);

    if (!row || row.length < 2 || col0Str === '' || normCol0.includes('stt goi y') || normCol0 === 'stt') {
      rIdx++;
      continue;
    }

    const qId: string | number = col0Str || `TTCT_${parsed.length + 1}`;
    const noiDung = String(row[1] ?? '').trim();
    const dapAn = String(row[2] ?? '').trim().toUpperCase();
    const loai: 3 | 4 = Number(row[3]) === 3 ? 3 : 4;

    let hintStartIdx = rIdx + 1;
    const nextRowCol0 = normalizeHeaderText(rawRows[hintStartIdx]?.[0]);
    if (rawRows[hintStartIdx] && (nextRowCol0.includes('stt') || nextRowCol0.includes('goi y'))) {
      hintStartIdx++;
    }

    const hints: TangTocCaiTienHint[] = [];
    for (let h = 1; h <= loai; h++) {
      const hRow = rawRows[hintStartIdx + h - 1] || [];
      const hText = String(hRow[1] ?? '').trim();
      const hMedia = buildMediaAttachment(hRow[2], hRow[3]);
      hints.push({
        stt: h,
        noi_dung: hText,
        media: hMedia
      });
    }

    const hasAnyContent = Boolean(
      noiDung ||
      dapAn ||
      hints.some((h) => h.noi_dung !== '' || Boolean(h.media))
    );
    if (hasAnyContent) {
      parsed.push({
        id: qId,
        loai_cau_hoi: loai,
        noi_dung: noiDung,
        dap_an_dung: dapAn,
        goi_y: hints
      });
    }

    let nextIdx = hintStartIdx + loai;
    while (
      nextIdx < rawRows.length &&
      rawRows[nextIdx] &&
      String(rawRows[nextIdx][0] ?? '').trim() === String(loai + 1) &&
      String(rawRows[nextIdx][1] ?? '').trim() === ''
    ) {
      nextIdx++;
    }
    rIdx = nextIdx;
  }

  return parsed;
}
