import { describe, it, expect, beforeEach } from 'vitest';
import { applyHeadTags, campaignMeta, canonicalUrl, plainText, safeImageUrl } from './seo';

const O = 'https://crowdpay.example';

describe('canonicalUrl (#571)', () => {
  it('drops tracking and UI params and trailing slashes on campaign pages', () => {
    expect(canonicalUrl('/campaigns/abc/', '?utm_source=x&ref=tw&tab=updates', O)).toBe(
      `${O}/campaigns/abc`
    );
    expect(canonicalUrl('//campaigns//abc', '', O)).toBe(`${O}/campaigns/abc`);
  });

  it('keeps only content-selecting params, in sorted order', () => {
    expect(canonicalUrl('/', '?sort=newest&utm_medium=email&category=arts', O)).toBe(
      `${O}/?category=arts&sort=newest`
    );
    expect(canonicalUrl('/', '?category=', O)).toBe(`${O}/`);
  });
});

describe('campaign share metadata (#570)', () => {
  it('reduces markdown/HTML to plain text and truncates', () => {
    expect(plainText('**Solar** <b>hub</b> [site](https://x.io) ![img](a.png)')).toBe(
      'Solar hub site'
    );
    const long = plainText('word '.repeat(100));
    expect(long.length).toBeLessThanOrEqual(200);
    expect(long.endsWith('…')).toBe(true);
  });

  it('accepts only absolute http(s) image URLs', () => {
    expect(safeImageUrl('https://cdn.example/c.png')).toBe('https://cdn.example/c.png');
    expect(safeImageUrl('javascript:alert(1)')).toBeNull();
    expect(safeImageUrl('/relative.png')).toBeNull();
    expect(safeImageUrl(null)).toBeNull();
  });

  it('builds OG/Twitter tags and falls back without an image', () => {
    const url = `${O}/campaigns/1`;
    const withImage = campaignMeta(
      { title: 'Hub', description: 'Light', cover_image_url: 'https://c/x.png' },
      url
    );
    const get = (meta, key) => meta.tags.find((t) => t[1] === key)[2];
    expect(withImage.title).toBe('Hub | CrowdPay');
    expect(get(withImage, 'og:url')).toBe(url);
    expect(get(withImage, 'og:image')).toBe('https://c/x.png');
    expect(get(withImage, 'twitter:card')).toBe('summary_large_image');

    const noImage = campaignMeta(
      { title: 'Hub', cover_image_url: 'data:image/png;base64,AA' },
      url
    );
    expect(get(noImage, 'og:image')).toBeNull();
    expect(get(noImage, 'twitter:card')).toBe('summary');
  });
});

describe('applyHeadTags', () => {
  beforeEach(() => {
    document.head.innerHTML = '<meta property="og:image" content="https://old/x.png">';
  });

  it('writes tags and canonical link, and removes stale tags', () => {
    applyHeadTags({
      title: 'Hub | CrowdPay',
      tags: [
        ['property', 'og:title', 'Hub'],
        ['property', 'og:image', null],
      ],
      canonical: `${O}/campaigns/1`,
    });
    expect(document.title).toBe('Hub | CrowdPay');
    expect(document.head.querySelector('meta[property="og:title"]').getAttribute('content')).toBe(
      'Hub'
    );
    expect(document.head.querySelector('meta[property="og:image"]')).toBeNull();
    expect(document.head.querySelector('link[rel="canonical"]').getAttribute('href')).toBe(
      `${O}/campaigns/1`
    );

    applyHeadTags({ canonical: `${O}/` });
    expect(document.head.querySelectorAll('link[rel="canonical"]').length).toBe(1);
  });
});
