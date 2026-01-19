import { describe, it, expect, vi } from 'vitest';
import { EditorStore } from '../store/EditorStore';
import { HistoryPlugin } from './HistoryPlugin';
import type { EditorDocument } from '../types/editor';

describe('HistoryPlugin', () => {
    it('records history and undo/redo works', () => {
        const doc: EditorDocument = {
            root: { id: 'root', type: 'doc', children: [] },
            selection: null
        };
        const store = new EditorStore(doc);
        store.registerPlugin(HistoryPlugin);

        // Initial State
        // Add content manually via dispatch or plugin?
        // Let's use dispatch INSERT_TEXT for simplicity if we had a selection.
        // Or just SET_DOCUMENT which is what we added.
        // Wait, HistoryPlugin listens to ANY change.

        // 1. Change State (Snapshot 1)
        const doc1 = { ...doc, root: { ...doc.root, id: 'v1' } };
        store.dispatch({ type: 'SET_DOCUMENT', payload: { document: doc1 } });

        // 2. Change State (Snapshot 2)
        const doc2 = { ...doc, root: { ...doc.root, id: 'v2' } };
        store.dispatch({ type: 'SET_DOCUMENT', payload: { document: doc2 } });

        expect(store.getState().root.id).toBe('v2');

        // 3. Undo (Expect v1)
        // Simulate Mod-z
        const undoEvent = {
            key: 'z',
            metaKey: true, // or ctrl
            preventDefault: vi.fn(),
            shiftKey: false
        } as unknown as KeyboardEvent;

        const handledUndo = store.handleKeyDown(undoEvent);
        expect(handledUndo).toBe(true);
        expect(store.getState().root.id).toBe('v1');

        // 4. Undo Again (Expect Initial)
        store.handleKeyDown(undoEvent);
        expect(store.getState().root.id).toBe('root');

        // 5. Redo (Expect v1)
        const redoEvent = {
            key: 'z',
            metaKey: true,
            shiftKey: true,
            preventDefault: vi.fn()
        } as unknown as KeyboardEvent;

        store.handleKeyDown(redoEvent);
        expect(store.getState().root.id).toBe('v1');
    });
});
