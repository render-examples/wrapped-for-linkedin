import { afterEach, describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { processExcelFile } from '@utils/excel/excelProcessor';

const NOT_AN_EXPORT = 'This file is not a LinkedIn analytics export.';

function workbookFile(sheetName: string, rows: unknown[][] = [['a', 'b']]): File {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), sheetName);
  return new File([XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })], 'book.xlsx');
}

async function topPostURLs(url: string): Promise<string[]> {
  const file = workbookFile('TOP POSTS', [
    ['Post URL', 'Post Publish Date', 'Engagements'],
    [url, '1/15/2026', '42'],
  ]);
  const data = await processExcelFile(file);
  return (data.top_posts ?? []).map((post) => post.url);
}

describe('processExcelFile', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rejects an empty file', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(processExcelFile(new File([], 'empty.xlsx'))).rejects.toThrow(NOT_AN_EXPORT);
  });

  it('rejects a text file renamed to .xlsx', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const file = new File(['hello, this is not a spreadsheet'], 'notes.xlsx');
    await expect(processExcelFile(file)).rejects.toThrow(NOT_AN_EXPORT);
  });

  it('rejects a workbook with no LinkedIn sheets', async () => {
    await expect(processExcelFile(workbookFile('Budget'))).rejects.toThrow(NOT_AN_EXPORT);
  });

  it('reads a workbook with a LinkedIn sheet', async () => {
    await expect(processExcelFile(workbookFile('DISCOVERY'))).resolves.toBeDefined();
  });

  describe('top post URLs', () => {
    it('keeps a LinkedIn post URL', async () => {
      const url = 'https://www.linkedin.com/feed/update/urn:li:activity:7000000000000000000/';
      expect(await topPostURLs(url)).toEqual([url]);
    });

    it.each([
      ['a data: URL', 'data:text/html,<script>alert(1)</script>'],
      ['a javascript: URL', 'javascript:alert(1)'],
      ['a URL on another host', 'https://example.com/feed/update/urn:li:activity:1/'],
      ['an HTTP URL', 'http://www.linkedin.com/feed/update/urn:li:activity:1/'],
    ])('skips %s', async (_, url) => {
      expect(await topPostURLs(url)).toEqual([]);
    });
  });
});
