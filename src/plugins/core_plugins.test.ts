import { describe, it, expect } from 'vitest';
import { EditorStore } from '../store/EditorStore';
import { FormattingPlugin, BlockPlugin } from './CorePlugins';
import type { EditorDocument, ElementNode, TextNode, EditorSelection } from '../types/editor';

describe('Core Plugins', () => {
    it('FormattingPlugin command usage', () => {
        // Setup Doc: [Text("Hello World")]
        const textNode: TextNode = {
            id: 'text1',
            type: 'text',
            text: 'Hello World',
            marks: new Set()
        };
        const root: ElementNode = {
            id: 'root',
            type: 'doc',
            children: [{
                id: 'p1',
                type: 'paragraph',
                children: [textNode]
            }]
        };

        // Select "World" (Index 6 to 11)
        const selection: EditorSelection = {
            anchor: 'text1',
            focus: 'text1',
            anchorOffset: 6,
            focusOffset: 11
        };

        const doc: EditorDocument = { root, selection };
        const store = new EditorStore(doc);
        store.registerPlugin(FormattingPlugin);

        // Execute Command
        store.executeCommand('toggleBold');

        // Verify AST
        const state = store.getState();
        const p1 = state.root.children[0] as ElementNode;

        // Should have split: "Hello " (normal) + "World" (bold)
        // Note: Implementation might create 2 nodes (if split) or 3 if middle.
        // Slice 6-11 is end. So 2 nodes: 0-6, 6-11.
        expect(p1.children.length).toBe(2);

        const t1 = p1.children[0] as TextNode;
        const t2 = p1.children[1] as TextNode;

        expect(t1.text).toBe('Hello ');
        expect(t1.marks.has('bold')).toBe(false);

        expect(t2.text).toBe('World');
        expect(t2.marks.has('bold')).toBe(true);
    });

    it('BlockPlugin splits block on command', () => {
        const textNode: TextNode = { id: 't1', type: 'text', text: 'Hello', marks: new Set() };
        const root: ElementNode = { id: 'root', type: 'doc', children: [{ id: 'p1', type: 'paragraph', children: [textNode] }] };
        const selection: EditorSelection = { anchor: 't1', focus: 't1', anchorOffset: 2, focusOffset: 2 }; // He|llo

        const doc: EditorDocument = { root, selection };
        const store = new EditorStore(doc);
        store.registerPlugin(BlockPlugin);

        store.executeCommand('splitBlock');

        const state = store.getState();
        expect(state.root.children.length).toBe(2);
        const p1 = state.root.children[0] as ElementNode;
        const p2 = state.root.children[1] as ElementNode;
        expect((p1.children[0] as TextNode).text).toBe('He');
        expect((p2.children[0] as TextNode).text).toBe('llo');
    });
});
