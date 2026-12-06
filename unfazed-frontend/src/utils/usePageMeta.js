import { useEffect } from 'react';

function setMetaTag(attrName, attrValue, content) {
  if (!content) return;
  let tag = document.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

/**
 * Updates document title, description, and Open Graph metadata per route.
 */
export function usePageMeta({ title, description, url, type = 'website' }) {
  useEffect(() => {
    if (title) {
      document.title = title;
      setMetaTag('property', 'og:title', title);
    }
    if (description) {
      setMetaTag('name', 'description', description);
      setMetaTag('property', 'og:description', description);
    }
    setMetaTag('property', 'og:type', type);
    if (url || typeof window !== 'undefined') {
      setMetaTag('property', 'og:url', url || window.location.href);
    }
  }, [title, description, url, type]);
}
