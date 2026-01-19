import type { Meta, StoryObj } from '@storybook/react';
import { Editor } from '../components/Editor';
import { createInitialDoc } from '../fixtures/initialDoc';

const meta = {
    title: 'Editor/Core',
    component: Editor,
    parameters: {
        layout: 'centered',
    },
    tags: ['autodocs'],
} satisfies Meta<typeof Editor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
    args: {
        initialContent: createInitialDoc(),
    },
};
