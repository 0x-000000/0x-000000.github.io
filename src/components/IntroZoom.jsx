import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export default function IntroZoom({ transition, animate, onFinish }) {
  const root = useRef();
  const picture = useRef();
  const wash = useRef();
  const finish = useEffectEvent(onFinish);
  const previous = useRef(null);
  const { id, kind, snapshot, color, started } = transition;

  useLayoutEffect(() => {
    const elapsed = Math.min(750, performance.now() - started);

    if (!animate || elapsed >= 750) {
      finish(id);

      return;
    }

    const reversing = previous.current !== null && previous.current !== id;
    previous.current = id;
    const layer = root.current;
    const photo = picture.current;
    const fill = wash.current;
    const current = {
      transform: photo.style.transform,
      opacity: layer.style.opacity || "1",
      fill: fill.style.opacity || "0",
    };
    const animations = [];
    fill.style.background = color;

    function play(element, frames) {
      const animation = element.animate(frames, {
        duration: 750,
        fill: "both",
        easing: "linear",
      });
      animation.currentTime = elapsed;
      animations.push(animation);

      return animation;
    }

    if (snapshot) {
      const { bounds, x, y, canvas } = snapshot;
      photo.replaceChildren(canvas);
      photo.style.width = `${bounds.width}px`;
      photo.style.height = `${bounds.height}px`;
      const home = `translate(${bounds.x}px, ${bounds.y}px) scale(1)`;
      const deep = `translate(${bounds.x - x * 219}px, ${bounds.y - y * 219}px) scale(220)`;

      play(photo, [
        {
          transform: reversing
            ? current.transform
            : kind === "leave"
              ? home
              : deep,
          easing:
            kind === "leave"
              ? "cubic-bezier(0.7, 0, 0.9, 0.25)"
              : "cubic-bezier(0.1, 0.75, 0.3, 1)",
        },
        { transform: kind === "leave" ? deep : home },
      ]);
    }

    const covered = kind === "leave" ? 560 : 100;

    if (kind === "leave") {
      play(fill, [
        { opacity: reversing ? current.fill : 0, offset: 0 },
        { opacity: 0, offset: 0.64 },
        { opacity: 1, offset: covered / 750 },
        { opacity: 1, offset: 1 },
      ]);
    } else if (kind === "return") {
      play(fill, [
        { opacity: current.fill, offset: 0 },
        { opacity: 0, offset: 0.2 },
        { opacity: 0, offset: 1 },
      ]);
    } else {
      const uncover = Math.min(650, Math.max(100, elapsed));
      play(fill, [
        { opacity: 0, offset: 0 },
        { opacity: 1, offset: 100 / 750 },
        { opacity: 1, offset: uncover / 750 },
        { opacity: snapshot ? 0 : 1, offset: (uncover + 70) / 750 },
        { opacity: snapshot ? 0 : 1, offset: 1 },
      ]);
    }

    const ending = play(layer, [
      { opacity: reversing ? current.opacity : 1, offset: 0 },
      { opacity: 1, offset: kind === "leave" ? covered / 750 : 0.9 },
      { opacity: 0, offset: 1 },
    ]);
    const timer = window.setTimeout(
      () => finish(id, true),
      Math.max(0, covered - elapsed),
    );
    ending.onfinish = () => finish(id);
    const stop = () => finish(id);
    window.addEventListener("resize", stop);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", stop);
      const styles = animations.map((animation) => {
        const element = animation.effect.target;
        const style = getComputedStyle(element);

        return { element, transform: style.transform, opacity: style.opacity };
      });

      styles.forEach(({ element, transform, opacity }) => {
        element.style.transform = transform;
        element.style.opacity = opacity;
      });
      animations.forEach((animation) => {
        animation.onfinish = null;
        animation.cancel();
      });
    };
  }, [id, kind, snapshot, color, started, animate]);

  return createPortal(
    <div className="intro-zoom" ref={root} aria-hidden="true">
      <div className="intro-zoom-picture" ref={picture} />
      <div className="intro-zoom-color" ref={wash} />
    </div>,
    document.body,
  );
}
