import { afterEach, describe, expect, test, vi } from 'vitest';

import { saveBlob } from '../../src/utils/saveBlob';

afterEach(() => {
  vi.restoreAllMocks();
  delete URL.createObjectURL;
  delete URL.revokeObjectURL;
});

describe('saveBlob', () => {
  test('clicks a temporary download link with the file name and frees the url', () => {
    URL.createObjectURL = vi.fn(() => 'blob:fake');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordLink() {
      expect(this.download).toBe('INV-O1.pdf');
      expect(this.getAttribute('href')).toBe('blob:fake');
    });
    const blob = new Blob(['pdf'], { type: 'application/pdf' });

    saveBlob(blob, 'INV-O1.pdf');

    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake');
    expect(document.querySelector('a[download]')).toBeNull();
  });
});