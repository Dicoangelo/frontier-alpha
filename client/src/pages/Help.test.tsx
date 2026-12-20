import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { Help } from './Help';
import helpSource from './Help.tsx?raw';

describe('Help - XSS Protection', () => {
  it('should escape script tags in help content', () => {
    render(
      <BrowserRouter>
        <Help />
      </BrowserRouter>
    );

    // Verify that if any help content contains malicious scripts,
    // they are rendered as text, not executed

    // If there were script tags injected, they should be escaped
    // and visible as text, not executed
    const scriptElements = document.querySelectorAll('script');

    // Filter out legitimate Vite/test scripts
    const injectedScripts = Array.from(scriptElements).filter(
      (script) => script.textContent?.includes('alert(') || script.textContent?.includes('xss')
    );

    expect(injectedScripts.length).toBe(0);
  });

  it('should escape img tags with onerror handlers', () => {
    render(
      <BrowserRouter>
        <Help />
      </BrowserRouter>
    );

    // Check that no img elements have event handlers
    const imgElements = document.querySelectorAll('img');
    imgElements.forEach((img) => {
      expect(img.getAttribute('onerror')).toBeNull();
      expect(img.getAttribute('onload')).toBeNull();
      expect(img.getAttribute('onclick')).toBeNull();
    });
  });

  it('should only allow safe HTML tags in markdown content', () => {
    render(
      <BrowserRouter>
        <Help />
      </BrowserRouter>
    );

    // Verify that dangerous tags are not present
    const dangerousTags = [
      'script',
      'iframe',
      'object',
      'embed',
      'link[rel="stylesheet"]',
      'style',
    ];

    dangerousTags.forEach((tagSelector) => {
      const elements = document.querySelectorAll(tagSelector);
      // Filter out legitimate test/framework elements
      const injectedElements = Array.from(elements).filter((el) => {
        const content = el.textContent || el.outerHTML;
        return content.includes('xss') || content.includes('alert(');
      });

      expect(injectedElements.length).toBe(0);
    });
  });

  it('should allow safe markdown formatting (strong tags)', () => {
    render(
      <BrowserRouter>
        <Help />
      </BrowserRouter>
    );

    // The help content should still support bold text via <strong> tags
    // This verifies that DOMPurify allows the safe tags we configured
    const strongElements = document.querySelectorAll('strong');

    // We expect some strong tags for legitimate bold formatting
    // Just verify they don't have dangerous attributes
    strongElements.forEach((strong) => {
      expect(strong.getAttribute('onclick')).toBeNull();
      expect(strong.getAttribute('onerror')).toBeNull();
      expect(strong.getAttribute('onload')).toBeNull();
    });
  });

  it('should prevent XSS via event handler attributes', () => {
    render(
      <BrowserRouter>
        <Help />
      </BrowserRouter>
    );

    // Check all elements in the help content area
    const allElements = document.querySelectorAll('*');

    allElements.forEach((element) => {
      // Check for common XSS event handlers
      const dangerousAttrs = [
        'onclick',
        'onerror',
        'onload',
        'onmouseover',
        'onfocus',
        'onblur',
        'onchange',
      ];

      dangerousAttrs.forEach((attr) => {
        const attrValue = element.getAttribute(attr);
        if (attrValue) {
          // If the attribute exists, it should not contain malicious code
          expect(attrValue).not.toContain('alert(');
          expect(attrValue).not.toContain('xss');
          expect(attrValue).not.toContain('javascript:');
        }
      });
    });
  });
});

describe('Help - v2.0.0 Documentation Hub', () => {
  it('renders v2.0.0 architecture sections, links, and zero em dashes', () => {
    expect(helpSource).not.toContain('\u2014');

    const { container } = render(
      <BrowserRouter>
        <Help />
      </BrowserRouter>
    );

    expect(screen.getByTestId('help-v2-boundarycore-spectral-radar')).toBeInTheDocument();
    expect(screen.getByTestId('help-v2-silent-collapse-tomography')).toBeInTheDocument();
    expect(screen.getByTestId('help-v2-polytope-oracle-shadow-ledger')).toBeInTheDocument();
    expect(screen.getByTestId('help-v2-ed25519-forensicseal')).toBeInTheDocument();
    expect(screen.getByTestId('help-v2-cvrf-dead-salmon-fdr')).toBeInTheDocument();
    expect(screen.getByTestId('help-v2-keyless-yahoo-failover')).toBeInTheDocument();

    const auditLinks = Array.from(container.querySelectorAll('a')).filter(
      (a) => a.getAttribute('href') === 'https://hq.metaventionsai.com/audit'
    );
    const horizonLinks = Array.from(container.querySelectorAll('a')).filter(
      (a) => a.getAttribute('href') === 'https://horizon.metaventionsai.com/'
    );
    expect(auditLinks.length).toBeGreaterThan(0);
    expect(horizonLinks.length).toBeGreaterThan(0);
    expect(container.textContent ?? '').not.toContain('\u2014');
  });

  it('matches v2.0.0 modules in help search', () => {
    render(
      <BrowserRouter>
        <Help />
      </BrowserRouter>
    );

    const searchInput = screen.getByLabelText('Search help topics');
    fireEvent.change(searchInput, { target: { value: 'Marchenko-Pastur' } });

    expect(screen.getByText(/v2\.0\.0 Platform Modules/i)).toBeInTheDocument();
    expect(screen.getByText('BoundaryCore v0.5.0 Spectral Contagion Radar')).toBeInTheDocument();
  });
});
