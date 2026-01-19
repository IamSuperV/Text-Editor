import type { EditorDocument } from '../types/editor';
import { generateId } from '../utils/id';

export const createInitialDoc = (): EditorDocument => ({
    root: {
        id: 'root',
        type: 'doc',
        children: [
            {
                id: generateId(),
                type: 'heading',
                attributes: { level: 1 },
                children: [
                    {
                        id: generateId(),
                        type: 'text',
                        text: 'Welcome to the Custom Editor',
                        marks: new Set(),
                    },
                ],
            },
            {
                id: generateId(),
                type: 'paragraph',
                children: [
                    {
                        id: generateId(),
                        type: 'text',
                        text: 'This is a paragraph with ',
                        marks: new Set(),
                    },
                    {
                        id: generateId(),
                        type: 'text',
                        text: 'bold text',
                        marks: new Set(['bold']),
                    },
                    {
                        id: generateId(),
                        type: 'text',
                        text: ' and mixed content.',
                        marks: new Set(),
                    },
                ],
            },
        ],
    },
    selection: null,
});
