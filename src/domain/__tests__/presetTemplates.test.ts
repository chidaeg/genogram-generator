import { describe, expect, it } from 'vitest';
import { importDocument } from '../validate';
import { presetTemplates } from '../../fixtures/presetTemplates';

describe('presetTemplates', () => {
  it('すべての組み込みテンプレートが検証を通る', () => {
    for (const preset of presetTemplates) {
      const result = importDocument(JSON.parse(JSON.stringify(preset.doc)));
      expect(result.ok, `${preset.name}: ${result.ok ? '' : result.errors.join(', ')}`).toBe(true);
    }
  });

  it('IDと名前が重複していない', () => {
    const ids = presetTemplates.map((p) => p.id);
    const names = presetTemplates.map((p) => p.name);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });
});
