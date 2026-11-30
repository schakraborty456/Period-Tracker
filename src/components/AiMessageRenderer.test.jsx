import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AiMessageRenderer, { renderInlineMarkdown } from './AiMessageRenderer';

describe('AiMessageRenderer (Task 6.5b)', () => {
  it('renders plain text without crashing', () => {
    render(
      <MemoryRouter>
        <AiMessageRenderer content="Warm chamomile tea may help ease discomfort." />
      </MemoryRouter>
    );
    expect(
      screen.getByText(/Warm chamomile tea may help ease discomfort\./i)
    ).toBeTruthy();
  });

  it('renders internal Markdown links to /conditions/:id with React Router Link', () => {
    render(
      <MemoryRouter>
        <AiMessageRenderer content="You can explore our guide on [Period Cramps (Dysmenorrhea)](/conditions/dysmenorrhea) for verified care tips." />
      </MemoryRouter>
    );

    const link = screen.getByRole('link', {
      name: /Period Cramps \(Dysmenorrhea\)/i,
    });
    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('/conditions/dysmenorrhea');
  });

  it('renders external links with target="_blank" and rel="noopener noreferrer"', () => {
    render(
      <MemoryRouter>
        <AiMessageRenderer content="Visit [Official Resource](https://example.com/guide) for more information." />
      </MemoryRouter>
    );

    const link = screen.getByRole('link', { name: /Official Resource/i });
    expect(link).toBeTruthy();
    expect(link.getAttribute('href')).toBe('https://example.com/guide');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('renders bold markdown **text** with strong tag', () => {
    render(
      <MemoryRouter>
        <AiMessageRenderer content="Always remember: **stay hydrated** and rest well." />
      </MemoryRouter>
    );

    const boldText = screen.getByText('stay hydrated');
    expect(boldText).toBeTruthy();
    expect(boldText.tagName.toLowerCase()).toBe('strong');
  });

  it('renders bullet lists with bullet markers', () => {
    const listContent = `Here are comfort tips:
* Rest with a warm heating pad
* Sip warm ginger water
- Learn more in [PCOS Guide](/conditions/pcos)`;

    render(
      <MemoryRouter>
        <AiMessageRenderer content={listContent} />
      </MemoryRouter>
    );

    expect(screen.getByText(/Rest with a warm heating pad/i)).toBeTruthy();
    expect(screen.getByText(/Sip warm ginger water/i)).toBeTruthy();
    const pcosLink = screen.getByRole('link', { name: /PCOS Guide/i });
    expect(pcosLink.getAttribute('href')).toBe('/conditions/pcos');
  });

  it('handles empty or non-string content gracefully', () => {
    const { container: c1 } = render(<AiMessageRenderer content="" />);
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(<AiMessageRenderer content={null} />);
    expect(c2.firstChild).toBeNull();
  });
});
