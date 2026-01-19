import { describe, it, expect } from 'vitest';
import type { ElementNode, TextNode } from '../types/editor';
import { findNodeById, getNodeAt, traverse } from './tree';

const createText = (id: string, text: string): TextNode => ({
    id,
    type: 'text',
    text,
    marks: new Set(),
});

const createEl = (id: string, type: string, children: (ElementNode | TextNode)[]): ElementNode => ({
    id,
    type,
    children,
});

describe('Tree Traversal', () => {
    const root = createEl('root', 'doc', [
        createEl('p1', 'paragraph', [
            createText('t1', 'Hello '),
            createText('t2', 'World'),
        ]),
        createEl('p2', 'paragraph', [
            createText('t3', 'Foo'),
        ]),
    ]);

    it('finds node by ID', () => {
        const node = findNodeById(root, 't2');
        expect(node?.id).toBe('t2');
        expect((node as TextNode).text).toBe('World');
    });

    it('returns null for missing ID', () => {
        expect(findNodeById(root, 'missing')).toBeNull();
    });

    it('gets node at path', () => {
        // p1 is at [0], t2 is at [0, 1]
        const node = getNodeAt(root, [0, 1]);
        expect(node?.id).toBe('t2');
    });

    it('traverses all nodes', () => {
        const ids = [...traverse(root)].map(n => n.id);
        expect(ids).toEqual(['root', 'p1', 't1', 't2', 'p2', 't3']);
    });
});
