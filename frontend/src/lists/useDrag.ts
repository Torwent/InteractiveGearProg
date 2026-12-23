import React from "react";
import type { DragKind, DropTarget } from "./types";

export type Indicator = { left: number; top: number; width: number; height: number };

type Placement = { target: DropTarget; indicator: Indicator };

type Session = {
  kind: DragKind;
  id: string;
  source: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  ghost?: HTMLElement;
  placement?: Placement;
  timer?: number;
  frame?: number;
};

const MOVE_THRESHOLD = 6;
const LONG_PRESS_MS = 250;
const EDGE = 70;
const LINE = 4;

function isBefore(rect: DOMRect, x: number, y: number): boolean {
  if (y < rect.top) return true;
  return y <= rect.bottom && x < rect.left + rect.width / 2;
}

function lineBeside(rect: DOMRect, before: boolean): Indicator {
  return {
    left: (before ? rect.left - LINE : rect.right) - 1,
    top: rect.top,
    width: LINE,
    height: rect.height,
  };
}

function placeInRow(elements: HTMLElement[], x: number, y: number, fallback: DOMRect) {
  const rects = elements.map((element) => element.getBoundingClientRect());
  const found = rects.findIndex((rect) => isBefore(rect, x, y));
  const index = found < 0 ? rects.length : found;
  if (rects.length === 0) {
    return { index, indicator: { ...lineBeside(fallback, true), left: fallback.left + LINE } };
  }
  const indicator =
    found < 0 ? lineBeside(rects[rects.length - 1], false) : lineBeside(rects[found], true);
  return { index, indicator };
}

function children(root: HTMLElement, kind: DragKind): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(`[data-kind="${kind}"]`)];
}

function findPlacement(root: HTMLElement, session: Session): Placement | undefined {
  const { kind, x, y } = session;

  if (kind === "section") {
    const rects = children(root, "section").map((element) => element.getBoundingClientRect());
    if (rects.length === 0) return undefined;
    const found = rects.findIndex((rect) => y < rect.top + rect.height / 2);
    const index = found < 0 ? rects.length : found;
    const anchor = rects[Math.min(index, rects.length - 1)];
    return {
      target: { kind: "section", index },
      indicator: {
        left: anchor.left,
        top: found < 0 ? anchor.bottom + LINE : anchor.top - LINE * 2,
        width: anchor.width,
        height: LINE,
      },
    };
  }

  const hovered = document.elementFromPoint(x, y);
  if (!hovered || !root.contains(hovered)) return undefined;

  const group = hovered.closest<HTMLElement>('[data-kind="group"]');
  if (kind === "item" && group) {
    const { index, indicator } = placeInRow(
      children(group, "item"),
      x,
      y,
      group.getBoundingClientRect(),
    );
    return { target: { kind: "item", groupId: group.dataset.id!, index }, indicator };
  }

  const section = hovered.closest<HTMLElement>('[data-kind="section"]');
  if (!section) return undefined;
  const { index, indicator } = placeInRow(
    children(section, "group"),
    x,
    y,
    (section.querySelector("[data-groups]") ?? section).getBoundingClientRect(),
  );
  return {
    target: {
      kind: kind === "group" ? "group" : "new-group",
      sectionId: section.dataset.id!,
      index,
    },
    indicator,
  };
}

export function useDrag(
  rootRef: React.RefObject<HTMLElement | null>,
  onDrop: (id: string, target: DropTarget) => void,
) {
  const [indicator, setIndicator] = React.useState<Indicator | null>(null);
  const onDropRef = React.useRef(onDrop);
  React.useEffect(() => {
    onDropRef.current = onDrop;
  });

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let session: Session | null = null;

    function refresh() {
      if (!session?.active || !root) return;
      if (session.ghost) {
        session.ghost.style.transform = `translate(${session.x + 10}px, ${session.y + 10}px)`;
      }
      session.placement = findPlacement(root, session);
      setIndicator(session.placement?.indicator ?? null);
    }

    function autoScroll() {
      if (!session?.active) return;
      const fromBottom = window.innerHeight - session.y;
      const speed =
        session.y < EDGE ? session.y - EDGE : fromBottom < EDGE ? EDGE - fromBottom : 0;
      if (speed !== 0) {
        window.scrollBy(0, speed / 4);
        refresh();
      }
      session.frame = requestAnimationFrame(autoScroll);
    }

    function activate() {
      if (!session || session.active) return;
      session.active = true;
      const preview = session.source.querySelector<HTMLElement>("[data-preview]") ?? session.source;
      const ghost = preview.cloneNode(true) as HTMLElement;
      ghost.classList.add("drag-ghost");
      ghost.style.width = `${preview.offsetWidth}px`;
      document.body.append(ghost);
      session.ghost = ghost;
      session.source.classList.add("drag-source");
      document.body.classList.add("dragging");
      refresh();
      autoScroll();
    }

    function suppressClick(event: MouseEvent) {
      event.preventDefault();
      event.stopPropagation();
    }

    function finish(drop: boolean) {
      if (!session) return;
      const { active, id, placement, ghost, source, timer, frame } = session;
      session = null;
      window.clearTimeout(timer);
      if (frame) cancelAnimationFrame(frame);
      ghost?.remove();
      source.classList.remove("drag-source");
      document.body.classList.remove("dragging");
      setIndicator(null);
      if (!active) return;
      window.addEventListener("click", suppressClick, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", suppressClick, true), 50);
      if (drop && placement) onDropRef.current(id, placement.target);
    }

    function handlePointerDown(event: PointerEvent) {
      if (session || event.button !== 0 || !event.isPrimary) return;
      const handle = (event.target as Element).closest<HTMLElement>("[data-drag-handle]");
      const source = handle?.closest<HTMLElement>("[data-kind]");
      if (!handle || !source) return;
      session = {
        kind: source.dataset.kind as DragKind,
        id: source.dataset.id!,
        source,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        active: false,
      };
      if (event.pointerType === "touch") {
        session.timer = window.setTimeout(activate, LONG_PRESS_MS);
      }
    }

    function handlePointerMove(event: PointerEvent) {
      if (!session || event.pointerId !== session.pointerId) return;
      session.x = event.clientX;
      session.y = event.clientY;
      if (session.active) {
        refresh();
        return;
      }
      const distance = Math.hypot(session.x - session.startX, session.y - session.startY);
      if (distance < MOVE_THRESHOLD) return;
      if (event.pointerType === "touch") finish(false);
      else activate();
    }

    function handlePointerUp(event: PointerEvent) {
      if (event.pointerId === session?.pointerId) finish(true);
    }

    function handlePointerCancel(event: PointerEvent) {
      if (event.pointerId === session?.pointerId) finish(false);
    }

    function handleTouchMove(event: TouchEvent) {
      if (session?.active) event.preventDefault();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && session?.active) finish(false);
    }

    function preventNative(event: Event) {
      if (session) event.preventDefault();
    }

    root.addEventListener("pointerdown", handlePointerDown);
    root.addEventListener("dragstart", preventNative);
    root.addEventListener("contextmenu", preventNative);
    root.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      finish(false);
      root.removeEventListener("pointerdown", handlePointerDown);
      root.removeEventListener("dragstart", preventNative);
      root.removeEventListener("contextmenu", preventNative);
      root.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [rootRef]);

  return indicator;
}
