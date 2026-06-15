import React, { useEffect, useRef, useState } from "react";
import "./browser.css";

const HOME = "https://www.bing.com";
const isDesktop = typeof window !== "undefined" && window.desktop?.isDesktop;

// Turn whatever the user typed into a real URL: bare domains get https://,
// anything that isn't URL-ish becomes a web search.
const normalizeUrl = (raw) => {
  const text = raw.trim();
  if (!text) return HOME;
  if (/^https?:\/\//i.test(text)) return text;
  if (/^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(text)) return `https://${text}`;
  return `https://www.bing.com/search?q=${encodeURIComponent(text)}`;
};

const Browser = () => {
  const [url, setUrl] = useState(HOME);
  const [entry, setEntry] = useState(HOME);
  const [loading, setLoading] = useState(false);
  const [nav, setNav] = useState({ back: false, forward: false });
  const viewRef = useRef(null);

  const go = (raw) => {
    const next = normalizeUrl(raw);
    setUrl(next);
    setEntry(next);
  };

  // Wire up the Electron <webview> lifecycle so the address bar and the
  // back/forward buttons reflect real navigation inside the page.
  useEffect(() => {
    const view = viewRef.current;
    if (!isDesktop || !view) return;

    const syncNav = () =>
      setNav({ back: view.canGoBack(), forward: view.canGoForward() });
    const onNavigate = (e) => {
      if (e.url) {
        setUrl(e.url);
        setEntry(e.url);
      }
      syncNav();
    };
    const onStart = () => setLoading(true);
    const onStop = () => {
      setLoading(false);
      syncNav();
    };

    view.addEventListener("did-start-loading", onStart);
    view.addEventListener("did-stop-loading", onStop);
    view.addEventListener("did-navigate", onNavigate);
    view.addEventListener("did-navigate-in-page", onNavigate);

    return () => {
      view.removeEventListener("did-start-loading", onStart);
      view.removeEventListener("did-stop-loading", onStop);
      view.removeEventListener("did-navigate", onNavigate);
      view.removeEventListener("did-navigate-in-page", onNavigate);
    };
  }, []);

  const back = () => isDesktop && viewRef.current?.canGoBack() && viewRef.current.goBack();
  const forward = () =>
    isDesktop && viewRef.current?.canGoForward() && viewRef.current.goForward();
  const reload = () => {
    if (isDesktop) viewRef.current?.reload();
    else setUrl((u) => u); // iframe: re-trigger via key below
  };

  return (
    <div className="browser">
      <div className="browser-bar">
        <button className="browser-nav" onClick={back} disabled={!nav.back} title="Back">
          ‹
        </button>
        <button
          className="browser-nav"
          onClick={forward}
          disabled={!nav.forward}
          title="Forward"
        >
          ›
        </button>
        <button className="browser-nav" onClick={reload} title="Reload">
          {loading ? "✕" : "⟳"}
        </button>
        <input
          className="browser-url"
          value={entry}
          onChange={(e) => setEntry(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && go(entry)}
          spellCheck={false}
          placeholder="Search or enter address"
        />
        <button className="browser-go" onClick={() => go(entry)}>
          Go
        </button>
      </div>

      {isDesktop ? (
        <webview ref={viewRef} className="browser-view" src={url} allowpopups="true" />
      ) : (
        // Web fallback: browsers block embedding most sites (X-Frame-Options),
        // so real in-app browsing only works in the Electron desktop build.
        <div className="browser-fallback">
          <div className="browser-fallback-icon">🌐</div>
          <h3>Real browsing runs in the desktop app</h3>
          <p>
            Web browsers block embedding most sites for security, so pages can't
            load inside this tab. Launch the desktop app to browse for real:
          </p>
          <code>npm run desktop</code>
          <button
            className="browser-go"
            onClick={() => window.open(normalizeUrl(entry), "_blank", "noopener")}
          >
            Open in a new tab instead
          </button>
        </div>
      )}
    </div>
  );
};

export default Browser;
