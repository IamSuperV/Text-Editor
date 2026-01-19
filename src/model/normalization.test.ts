import { describe, it, expect } from 'vitest';
import { normalizeDocument } from './normalization';
import type { EditorDocument, ElementNode, TextNode } from '../types/editor';

const createDocWithChildren = (children: Array<TextNode | ElementNode>): EditorDocument => {
    const root: ElementNode = {
        id: 'root',
        type: 'doc',
        children: children
    };
    return { root, selection: null };
};

const createText = (text: string, marks: string[] = []): TextNode => ({
    id: Math.random().toString(), // Random ID for test convenience
    type: 'text',
    text,
    marks: new Set(marks)
});

describe('Normalization', () => {
    it('merges adjacent text nodes with same marks', () => {
        const t1 = createText('Hello ');
        const t2 = createText('World');
        const doc = createDocWithChildren([
            {
                id: 'p1',
                type: 'paragraph',
                children: [t1, t2]
            }
        ]);

        const normalized = normalizeDocument(doc);
        const p1 = normalized.root.children[0] as ElementNode;

        expect(p1.children.length).toBe(1);
        const merged = p1.children[0] as TextNode;
        expect(merged.text).toBe('Hello World');
        // ID should be t1's ID usually, or stable.
        expect(merged.id).toBe(t1.id);
    });

    it('does not merge text nodes with different marks', () => {
        const t1 = createText('Hello ', ['bold']);
        const t2 = createText('World', ['italic']);
        const doc = createDocWithChildren([
            {
                id: 'p1',
                type: 'paragraph',
                children: [t1, t2]
            }
        ]);

        const normalized = normalizeDocument(doc);
        const p1 = normalized.root.children[0] as ElementNode;

        expect(p1.children.length).toBe(2);
    });

    it('merges recursively', () => {
        // Nested structure
        const t1 = createText('A');
        const t2 = createText('B');
        const doc = createDocWithChildren([
            {
                id: 'div1',
                type: 'div',
                children: [
                    {
                        id: 'p1',
                        type: 'paragraph',
                        children: [t1, t2]
                    }
                ]
            }
        ]);

        const normalized = normalizeDocument(doc);
        const div1 = normalized.root.children[0] as ElementNode;
        const p1 = div1.children[0] as ElementNode;

        expect(p1.children.length).toBe(1);
        expect((p1.children[0] as TextNode).text).toBe('AB');
    });
});
