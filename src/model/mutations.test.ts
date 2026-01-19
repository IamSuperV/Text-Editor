import { describe, it, expect } from 'vitest';
import { insertText, deleteBackward, splitBlock } from './mutations';
import type { EditorDocument, ElementNode, TextNode } from '../types/editor';

const createDoc = (text: string, selection?: { anchor: string, focus: string, offset: number }): EditorDocument => {
    const textNode: TextNode = {
        id: 't1',
        type: 'text',
        text,
        marks: new Set(),
    };

    const root: ElementNode = {
        id: 'root',
        type: 'doc',
        children: [
            {
                id: 'p1',
                type: 'paragraph',
                children: [textNode],
            }
        ]
    };

    return {
        root,
        selection: selection ? {
            anchor: selection.anchor,
            focus: selection.focus,
            anchorOffset: selection.offset,
            focusOffset: selection.offset,
        } : null,
    };
};

describe('Mutations', () => {
    describe('insertText', () => {
        it('inserts text at cursor', () => {
            const doc = createDoc('Hello', { anchor: 't1', focus: 't1', offset: 5 });
            const newDoc = insertText(doc, ' World');

            const p1 = newDoc.root.children[0] as ElementNode;
            const newTextNode = p1.children[0] as TextNode;
            expect(newTextNode.text).toBe('Hello World');
            expect(newDoc.selection?.focusOffset).toBe(11);
        });

        it('inserts text in middle', () => {
            const doc = createDoc('Hello World', { anchor: 't1', focus: 't1', offset: 6 });
            const newDoc = insertText(doc, 'Cruel ');

            const p1 = newDoc.root.children[0] as ElementNode;
            const newTextNode = p1.children[0] as TextNode;
            expect(newTextNode.text).toBe('Hello Cruel World');
            expect(newDoc.selection?.focusOffset).toBe(12);
        });
    });

    describe('deleteBackward', () => {
        it('deletes character before cursor', () => {
            const doc = createDoc('Hello', { anchor: 't1', focus: 't1', offset: 5 });
            const newDoc = deleteBackward(doc);

            const p1 = newDoc.root.children[0] as ElementNode;
            const newTextNode = p1.children[0] as TextNode;
            expect(newTextNode.text).toBe('Hell');
            expect(newDoc.selection?.focusOffset).toBe(4);
        });

        it('does nothing at start of node (for now)', () => {
            const doc = createDoc('Hello', { anchor: 't1', focus: 't1', offset: 0 });
            const newDoc = deleteBackward(doc);

            const p1 = newDoc.root.children[0] as ElementNode;
            const newTextNode = p1.children[0] as TextNode;
            expect(newTextNode.text).toBe('Hello');
        });
    });
    describe('splitBlock', () => {
        it('splits text node and parent block', () => {
            // Setup: doc with one paragraph "Hello World", cursor at 6 (between Hello and World)
            const doc = createDoc('Hello World', { anchor: 't1', focus: 't1', offset: 6 });
            const newDoc = splitBlock(doc);

            // Expect root to have 2 children
            expect(newDoc.root.children.length).toBe(2);

            const p1 = newDoc.root.children[0] as ElementNode;
            const p2 = newDoc.root.children[1] as ElementNode;

            const t1 = p1.children[0] as TextNode;
            expect(t1.text).toBe('Hello ');

            const t2 = p2.children[0] as TextNode;
            expect(t2.text).toBe('World');

            // Selection should be at start of new block
            expect(newDoc.selection?.focus).toBe(t2.id);
            expect(newDoc.selection?.focusOffset).toBe(0);
        });
    });
    describe('mergeBlock', () => {
        it('merges current block into previous block', () => {
            // Setup: doc with 2 paragraphs: P1("Hello "), P2("World")
            // Cursor at start of P2 ("|World")
            const doc = splitBlock(createDoc('Hello World', { anchor: 't1', focus: 't1', offset: 6 }));

            // Sanity check setup
            expect(doc.root.children.length).toBe(2);
            const p2 = doc.root.children[1] as ElementNode;
            const t2 = p2.children[0] as TextNode;
            expect(t2.text).toBe('World');

            // Move selection to start of P2 explicitly if splitBlock didn't (it does)
            const docWithSelection = {
                ...doc,
                selection: {
                    anchor: t2.id,
                    focus: t2.id,
                    anchorOffset: 0,
                    focusOffset: 0
                }
            };

            const newDoc = deleteBackward(docWithSelection);

            // Expect root to have 1 child (merged)
            expect(newDoc.root.children.length).toBe(1);

            const mergedP = newDoc.root.children[0] as ElementNode;
            // Should have 2 text children: "Hello " and "World" (since we don't normalize yet)
            expect(mergedP.children.length).toBe(2);

            const child1 = mergedP.children[0] as TextNode;
            const child2 = mergedP.children[1] as TextNode;

            expect(child1.text).toBe('Hello ');
            expect(child2.text).toBe('World');
            expect(child2.id).toBe(t2.id); // ID preserved
        });
    });
});
