/* T-086: an arrow's direction said in words («Worker يبعت لـ Object Storage»), not with an arrow glyph that RTL can flip. */
import { describe, expect, it } from 'vitest';
import { EDGE_SENDS, connectedToast, edgeSentence } from '@/core/edges.ts';

const FSI = '⁨', PDI = '⁩';

describe('edgeSentence', () => {
  it('says who sends to whom, source first, with no arrow glyph', () => {
    const s = edgeSentence('Worker', 'Object Storage');
    expect(s).toBe(`${FSI}Worker${PDI} ${EDGE_SENDS} ${FSI}Object Storage${PDI}`);
    expect(s).not.toMatch(/[←→]/);
    expect(s.replace(/[⁨⁩]/g, '')).toBe('Worker يبعت لـ Object Storage');
  });
  it('keeps Arabic and custom card names as they are, each isolated so bidi cannot reorder them', () => {
    const s = edgeSentence('المستخدم', 'Payments (v2)');
    expect(s.replace(/[⁨⁩]/g, '')).toBe('المستخدم يبعت لـ Payments (v2)');
    expect(s.startsWith(FSI + 'المستخدم' + PDI)).toBe(true);
  });
});

describe('connectedToast', () => {
  it('is the sentence plus the protocol, with no arrow glyph', () => {
    const t = connectedToast('App Server', 'Read Replica', 'SQL');
    expect(t.replace(/[⁨⁩]/g, '')).toBe('اتوصّل: App Server يبعت لـ Read Replica (SQL)');
    expect(t).not.toMatch(/[←→]/);
  });
});
