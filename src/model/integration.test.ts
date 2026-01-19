import { describe, it, expect } from 'vitest';
import { EditorStore } from '../store/EditorStore';
import { generateId } from '../utils/id';
import type { EditorDocument, ElementNode, TextNode, EditorSelection } from '../types/editor';

// Helper to create initial empty doc
const createEmptyDoc = (): EditorDocument => {
    const textNode: TextNode = {
        id: generateId(),
        type: 'text',
        text: '',
        marks: new Set(),
    };
    const p1: ElementNode = {
        id: generateId(),
        type: 'paragraph',
        children: [textNode],
    };
    return {
        root: {
            id: 'root',
            type: 'doc',
            children: [p1],
        },
        selection: {
            anchor: textNode.id,
            focus: textNode.id,
            anchorOffset: 0,
            focusOffset: 0,
        },
    };
};

describe('Editor Integration', () => {
    it('handles typing, enter, and backspace correctly', () => {
        const store = new EditorStore(createEmptyDoc());

        // 1. Type "Hello"
        store.dispatch({ type: 'INSERT_TEXT', payload: { text: 'Hello' } });

        let state = store.getState();
        let p1 = state.root.children[0] as ElementNode;
        let t1 = p1.children[0] as TextNode;
        expect(t1.text).toBe('Hello');

        // 2. Hit Enter (Split Block)
        store.dispatch({ type: 'SPLIT_BLOCK' });

        state = store.getState();
        expect(state.root.children.length).toBe(2);
        const p2 = state.root.children[1] as ElementNode;
        const t2 = p2.children[0] as TextNode;
        expect(t2.text).toBe(''); // New block starts empty

        // 3. Type "World"
        store.dispatch({ type: 'INSERT_TEXT', payload: { text: 'World' } });

        state = store.getState();
        const t2_updated = (state.root.children[1] as ElementNode).children[0] as TextNode;
        expect(t2_updated.text).toBe('World');

        // 4. Move selection to start of "World" and Backspace (Merge)
        // Ensure selection is at start (0)
        store.dispatch({
            type: 'SET_SELECTION',
            payload: {
                selection: {
                    anchor: t2_updated.id,
                    focus: t2_updated.id, // Using correct ID
                    anchorOffset: 0,
                    focusOffset: 0
                } as EditorSelection
            }
        });

        store.dispatch({ type: 'DELETE_BACKWARD' });

        state = store.getState();
        // Should be back to 1 paragraph
        expect(state.root.children.length).toBe(1);

        const mergedP = state.root.children[0] as ElementNode;
        // Normalization should have merged the text nodes!
        // "Hello" + "World" => "HelloWorld"
        expect(mergedP.children.length).toBe(1);
        const mergedText = mergedP.children[0] as TextNode;
        expect(mergedText.text).toBe('HelloWorld');
    });
});
