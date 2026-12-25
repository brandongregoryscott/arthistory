import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

/** jsdom has no layout, so charts are told they're this wide. */
const WIDTH = 800;

class FakeResizeObserver implements ResizeObserver {
    readonly #onResize: ResizeObserverCallback;

    constructor(onResize: ResizeObserverCallback) {
        this.#onResize = onResize;
    }

    disconnect() {}

    observe(target: Element) {
        const contentRect = { height: 0, width: WIDTH } as DOMRectReadOnly;

        this.#onResize([{ contentRect, target } as ResizeObserverEntry], this);
    }

    unobserve() {}
}

window.ResizeObserver = FakeResizeObserver;

window.scrollTo = vi.fn();

Element.prototype.scrollTo = vi.fn();

// eslint-disable-next-line vitest/require-top-level-describe -- Applies to every web test.
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});
