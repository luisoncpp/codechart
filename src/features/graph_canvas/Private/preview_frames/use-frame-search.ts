// @Architecture(descriptionShort="Per-frame find state: query, matches, active index, Ctrl+F targeting, centering")
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { stepIndex } from "../highlight/match-stepper";
import { centerElementInBody } from "./center-in-body";
import type { FrameMatchProps } from "./FrameBody";
import {
  activeCodeMatch,
  codeMatchesByLine,
  descriptionRanges,
  findFrameMatches,
  type FrameMatch,
  type FrameSearchInput,
} from "./frame-search";
import { targetFrame } from "./frame-target";

interface UseFrameSearchArgs {
  frameRef: React.RefObject<HTMLDivElement | null>;
  description?: string;
  sourceText: string;
  /** The frame's diff and view mode: find covers exactly the rows on screen. */
  fileDiff?: FrameSearchInput["fileDiff"];
  viewMode?: FrameSearchInput["viewMode"];
  /** Opens the bar pre-filled on mount (e.g. carried over from project search). */
  initialQuery?: string;
  /** False while the frame shows rendered markdown, which cannot host match spans. */
  enabled?: boolean;
}


function useOpenShortcut(
  frameRef: React.RefObject<HTMLDivElement | null>,
  open: () => void,
  enabled: boolean,
) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      if (e.key.toLowerCase() !== "f") return;
      if (!frameRef.current || targetFrame() !== frameRef.current) return;
      e.preventDefault();
      open();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [frameRef, open, enabled]);
}

export function useFrameSearch({ frameRef, description, sourceText, fileDiff, viewMode, initialQuery, enabled = true }: UseFrameSearchArgs) {
  const [barOpen, setBarOpen] = useState(!!initialQuery);
  const [query, setQueryState] = useState(initialQuery ?? "");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const activeMatchRef = useRef<HTMLElement>(null);

  // The input echoes `query` at once; highlighting a long file follows at low
  // priority and is abandoned when the next keystroke arrives.
  const deferredQuery = useDeferredValue(query);
  const matches: readonly FrameMatch[] = useMemo(
    /*searchFrameText*/ () => findFrameMatches({ description, sourceText, fileDiff, viewMode, query: deferredQuery }),
    [description, sourceText, fileDiff, viewMode, deferredQuery],
  );
  const matchProps = useFrameMatchProps(matches, activeIndex, activeMatchRef);

  const openBar = () => {
    setBarOpen(true);
    requestAnimationFrame(/*focusFindInput*/ () => {
      inputRef.current?.select();
      inputRef.current?.focus({ preventScroll: true });
    });
  };

  const closeBar = () => {
    setBarOpen(false);
    setQueryState("");
    setActiveIndex(0);
  };

  const setQuery = (q: string) => {
    setQueryState(q);
    setActiveIndex(0);
  };

  const navigate = (delta: 1 | -1) => {
    setActiveIndex((current) => stepIndex(current, delta, matches.length));
  };

  useOpenShortcut(frameRef, openBar, enabled);
  useCenterActiveMatch(activeMatchRef, matches, activeIndex);

  return { barOpen, openBar, closeBar, query, setQuery, matches, activeIndex, navigate, inputRef, matchProps };
}

/**
 * Stable highlight props for the frame body. Code ranges depend on `matches`
 * only, so stepping the active match re-renders just the two rows involved.
 */
function useFrameMatchProps(
  matches: readonly FrameMatch[],
  activeIndex: number,
  activeMatchRef: React.RefObject<HTMLElement | null>,
): FrameMatchProps {
  const matchesByLine = useMemo(/*groupCodeMatchesByLine*/ () => codeMatchesByLine(matches), [matches]);
  return useMemo(
    /*buildFrameMatchProps*/ () => ({
      matchesByLine,
      activeMatch: activeCodeMatch(matches, activeIndex),
      descriptionRanges: descriptionRanges(matches, activeIndex),
      activeMatchRef,
    }),
    [matchesByLine, matches, activeIndex, activeMatchRef],
  );
}

function useCenterActiveMatch(
  activeMatchRef: React.RefObject<HTMLElement | null>,
  matches: readonly FrameMatch[],
  activeIndex: number,
) {
  useEffect(() => {
    if (matches.length === 0) return;
    const frame = requestAnimationFrame(/*centerActiveMatch*/ () => {
      centerElementInBody(activeMatchRef.current);
    });
    return () => cancelAnimationFrame(frame);
  }, [activeMatchRef, matches, activeIndex]);
}
