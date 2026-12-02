import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Footer } from './Footer';

describe('Footer', () => {
  it('lleva el logo de PICA, no una «P» suelta', () => {
    const { container } = render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );

    expect(container.querySelector('svg.footer-logo')).not.toBeNull();
    expect(screen.queryByText('P', { exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'PICA' })).toBeInTheDocument();
  });
});
