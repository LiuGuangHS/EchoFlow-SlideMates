import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Modal } from '@/components/shared/Modal';

const closeParent = vi.fn();
const closeChild = vi.fn();

const nestedModals = (parentOpen: boolean, childOpen: boolean) => (
  <Modal title="Parent" isOpen={parentOpen} onClose={closeParent}>
    <Modal title="Child" isOpen={childOpen} onClose={closeChild}>Child content</Modal>
  </Modal>
);

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
  vi.clearAllMocks();
});

describe('Modal scroll locking', () => {
  it('keeps the parent locked while only the child is interactive, then restores the original overflow', () => {
    document.body.style.overflow = 'scroll';
    const { rerender } = render(nestedModals(true, false));
    expect(document.body).toHaveAttribute('data-scroll-locked', '1');
    expect(screen.getByRole('dialog', { name: 'Parent' })).toBeInTheDocument();

    rerender(nestedModals(true, true));
    expect(document.body).toHaveAttribute('data-scroll-locked', '2');
    expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(2);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(screen.getByRole('dialog', { name: 'Child' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(closeChild).toHaveBeenCalledOnce();
    expect(closeParent).not.toHaveBeenCalled();

    rerender(nestedModals(true, false));
    expect(document.body).toHaveAttribute('data-scroll-locked', '1');
    expect(screen.getByRole('dialog', { name: 'Parent' })).toBeInTheDocument();

    rerender(nestedModals(false, false));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
    expect(document.body.style.overflow).toBe('scroll');
  });

  it('retains the lock when reopening and releases it on unmount', () => {
    document.body.style.overflow = 'auto';
    const { rerender, unmount } = render(nestedModals(true, true));
    rerender(nestedModals(true, false));
    rerender(nestedModals(true, true));
    expect(screen.getAllByRole('dialog', { hidden: true })).toHaveLength(2);
    expect(document.body).toHaveAttribute('data-scroll-locked', '2');
    unmount();
    expect(document.body).not.toHaveAttribute('data-scroll-locked');
    expect(document.body.style.overflow).toBe('auto');
  });
});
