/**
 * Brand theming for the Give Lively donation widget.
 *
 * The widget renders inside an (open) shadow root, so page styles and
 * Tailwind classes can't reach it. Instead we inject one <style> into the
 * shadow root that restyles it with our brand tokens.
 *
 * Cascade details that make this work:
 * - Give Lively's utilities live in `@layer utilities` and many are
 *   `!important`. A layered !important beats an unlayered one, and among
 *   !important rules the *earliest-declared* layer wins. So our rules are
 *   !important, inside our own layer, in a <style> placed first in the shadow
 *   root (making ours the first layer declared).
 * - Because ours then wins in every state, hover/selected/focus states have to
 *   be restated here too, or their hover effects would disappear.
 * - Token values are resolved from the page and inlined as literals: Give
 *   Lively's CSS defines some of the same custom property names (e.g.
 *   --font-body) inside the shadow root. Document-level @font-face rules do
 *   reach shadow trees, so the font itself loads fine.
 *
 * Why the font override exists at all: the widget asks for Nunito from Google
 * Fonts, which our CSP blocks (and loading it would hand visitor IPs to
 * Google), so it was falling back to Times.
 *
 * Hooks are Give Lively's semantic `gl-widget__*` / `gl-widget--*` classes,
 * not their generated `tw:` utilities. If they rename those, the widget just
 * falls back to its default look. The checkout that opens after "Donate" is a
 * cross-origin iframe and can't be styled from here; its accent color comes
 * from the brand color set in the Give Lively dashboard.
 */

const STYLE_MARKER = 'data-brand-theme';

function token(name: string) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function themeCss() {
    const font = getComputedStyle(document.body).getPropertyValue('--font-body').trim();
    const bg = token('--background');           // cream
    const fg = token('--foreground');           // forest
    const accent = token('--accent');           // forest
    const muted = token('--muted');             // forest-hover, secondary text
    const border = token('--accent-muted');     // fern
    const cta = token('--cta-bg');              // lime
    const ctaHover = token('--cta-bg-hover');
    const onCta = token('--on-cta');            // forest on lime
    const tint = `color-mix(in srgb, ${border} 12%, transparent)`;
    const selectedTint = `color-mix(in srgb, ${border} 22%, transparent)`;
    // No red in the palette. Give Lively's #FF0000 is only ~3.8:1 on cream;
    // this dark red is ~6.9:1, readable at the widget's small size.
    const error = '#A12A24';

    return `@layer dm-brand {
  * { font-family: ${font ? `${font}, ` : ''}system-ui, sans-serif !important; }

  .gl-widget { background-color: ${bg} !important; color: ${fg} !important; }

  .gl-widget__frequency-buttons,
  .gl-widget__suggested-amount-button {
    background-color: transparent !important;
    color: ${fg} !important;
    border-color: ${border} !important;
  }
  .gl-widget__frequency-buttons:hover,
  .gl-widget__suggested-amount-button:hover {
    background-color: ${tint} !important;
    border-color: ${accent} !important;
  }
  .gl-widget--selected-btn,
  .gl-widget--selected-btn:hover {
    background-color: ${selectedTint} !important;
    border-color: ${accent} !important;
    color: ${accent} !important;
  }

  .gl-widget__donation-input-box { border-color: ${border} !important; color: ${fg} !important; background-color: transparent !important; }
  .gl-widget__donation-input-box * { color: ${fg} !important; }
  .gl-widget__currency { color: ${muted} !important; }
  .gl-widget__donation-input-field {
    background-color: ${bg} !important;
    color: ${fg} !important;
    border-color: ${border} !important;
  }
  .gl-widget__donation-input-field:focus {
    border-color: ${accent} !important;
    box-shadow: 0 0 0 1px ${accent} !important;
    outline: none !important;
  }

  .gl-widget__error-message { color: ${error} !important; }

  .gl-widget__donation-submit-button {
    background-color: ${cta} !important;
    color: ${onCta} !important;
    border-color: ${cta} !important;
  }
  .gl-widget__donation-submit-button:hover { background-color: ${ctaHover} !important; border-color: ${ctaHover} !important; }

  button:focus-visible { outline: 2px solid ${accent} !important; outline-offset: 2px !important; }
}`;
}

/** Inject the theme into the widget's shadow root (once). Returns the root, if rendered yet. */
function applyTheme(): ShadowRoot | null {
    const root = document.querySelector('#give-lively-widget gl-donation-widget-container')?.shadowRoot ?? null;
    if (root && !root.querySelector(`style[${STYLE_MARKER}]`)) {
        const style = document.createElement('style');
        style.setAttribute(STYLE_MARKER, '');
        style.textContent = themeCss();
        root.prepend(style);
    }
    return root;
}

/**
 * The widget script builds its DOM asynchronously (and may re-render), so
 * watch the mount point, and the shadow root once it exists. Returns a cleanup
 * function for useEffect.
 */
export function watchGiveLivelyWidget(mount: HTMLElement): () => void {
    let watchedRoot: ShadowRoot | null = null;
    const observer = new MutationObserver(() => {
        const root = applyTheme();
        if (root && root !== watchedRoot) {
            watchedRoot = root;
            observer.observe(root, { childList: true, subtree: true });
        }
    });
    observer.observe(mount, { childList: true, subtree: true });
    applyTheme();
    return () => observer.disconnect();
}
