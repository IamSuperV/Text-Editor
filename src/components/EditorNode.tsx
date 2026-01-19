import React from 'react';
import type { EditorNode as EditorNodeType } from '../types/editor';
import { isTextNode } from '../types/editor';

interface EditorNodeProps {
    node: EditorNodeType;
}

export const EditorNode: React.FC<EditorNodeProps> = ({ node }) => {
    if (isTextNode(node)) {
        // Render text node with marks
        let content: React.ReactNode = node.text;

        // Apply marks (e.g., bold, italic)
        if (node.marks.has('bold')) {
            content = <strong>{content}</strong>;
        }
        if (node.marks.has('italic')) {
            content = <em>{content}</em>;
        }

        // Data attributes for debugging and testing
        return (
            <span data-node-id={node.id} data-type="text">
                {content}
            </span>
        );
    }

    // Render element node
    const children = node.children.map((child) => (
        <EditorNode key={child.id} node={child} />
    ));

    switch (node.type) {
        case 'doc':
            return <div data-node-id={node.id} className="editor-root">{children}</div>;
        case 'paragraph':
            return <p data-node-id={node.id} className="mb-4">{children}</p>; // Tailwind spacing
        case 'heading':
            const Level = `h${node.attributes?.level || 1}` as keyof JSX.IntrinsicElements;
            return <Level data-node-id={node.id} className="font-bold text-2xl mb-2">{children}</Level>;
        case 'blockquote':
            return <blockquote data-node-id={node.id} className="border-l-4 border-gray-300 pl-4">{children}</blockquote>;
        default:
            console.warn(`Unknown node type: ${node.type}`);
            return <div data-node-id={node.id}>{children}</div>;
    }
};
