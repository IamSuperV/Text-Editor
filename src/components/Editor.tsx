import React, { useEffect, useReducer, useRef } from 'react';
import { EditorStore } from '../store/EditorStore';
import { CorePlugins } from '../plugins/CorePlugins';
import type { EditorDocument } from '../types/editor';
import { EditorNode } from './EditorNode';
import { domRangeToSelection } from '../utils/dom';

interface EditorProps {
    initialContent: EditorDocument;
}

export const Editor: React.FC<EditorProps> = ({ initialContent }) => {
    // We use useReducer to force re-renders when store changes
    const [, forceUpdate] = useReducer((x) => x + 1, 0);
    const storeRef = useRef<EditorStore | null>(null);

    // ...

    if (!storeRef.current) {
        storeRef.current = new EditorStore(initialContent);
        CorePlugins.forEach(plugin => storeRef.current?.registerPlugin(plugin));
    }

    const store = storeRef.current;

    useEffect(() => {
        return store.subscribe(() => {
            forceUpdate();
        });
    }, [store]);

    const state = store.getState();

    // Sync DOM selection to Store
    useEffect(() => {
        const handleSelectionChange = () => {
            const domSelection = window.getSelection();
            if (!domSelection || domSelection.rangeCount === 0) return;

            const range = domSelection.getRangeAt(0);

            // Pass root node if needed by util in future, but distinct from DOM root
            // Our util needs to find node IDs. It effectively traverses DOM.
            const editorSelection = domRangeToSelection(state.root, range);

            if (editorSelection) {
                store.dispatch({
                    type: 'SET_SELECTION',
                    payload: { selection: editorSelection }
                });
            }
        };

        document.addEventListener('selectionchange', handleSelectionChange);
        return () => document.removeEventListener('selectionchange', handleSelectionChange);
    }, [store, state.root]);

    return (
        <div
            className="prose max-w-none p-4 border rounded-md min-h-[300px] outline-none"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            onBeforeInput={(e) => {
                e.preventDefault(); // Take control of the input
                // React.FormEvent<HTMLDivElement> doesn't have inputType on base SyntheticEvent, 
                // but CompositionEvent or InputEvent does. 
                // We need to cast or use nativeEvent.
                const nativeEvent = e.nativeEvent as InputEvent;

                if (nativeEvent.inputType === 'insertText' && nativeEvent.data) {
                    store.dispatch({
                        type: 'INSERT_TEXT',
                        payload: { text: nativeEvent.data }
                    });
                } else if (nativeEvent.inputType === 'deleteContentBackward') {
                    store.dispatch({
                        type: 'DELETE_BACKWARD'
                    });
                } else if (nativeEvent.inputType === 'insertParagraph') {
                    store.dispatch({
                        type: 'SPLIT_BLOCK'
                    });
                }
            }}
            onKeyDown={(e) => {
                // Delegate to store/plugins first
                if (store.handleKeyDown(e.nativeEvent)) {
                    return;
                }

                // Native overrides if not handled
                // ... (keep existing simple logic if needed, or move ALL to plugins?)
                // For now, let's keep specific hardcoded ones if they aren't in plugins yet.
            }}
        >
            <EditorNode node={state.root} />
        </div>
    );
};
