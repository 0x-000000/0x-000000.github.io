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
      const shiftX = window.innerWidth / 2 - bounds.x - x;
      const shiftY = window.innerHeight / 2 - bounds.y - y;

      function pose(scale, amount) {
        return `translate(${bounds.x + shiftX * amount - x * (scale - 1)}px, ${bounds.y + shiftY * amount - y * (scale - 1)}px) scale(${scale})`;
      }

      const home = pose(1, 0);
      const deep = pose(220, 1);

      play(
        photo,
        kind === "leave" && reversing
          ? [
              {
                transform: current.transform,
                offset: 0,
                easing: "cubic-bezier(0.45, 0, 0.6, 1)",
              },
              { transform: deep, offset: 0.7 },
              { transform: deep, offset: 1 },
            ]
          : kind === "leave"
            ? [
                { transform: home, offset: 0 },
                { transform: pose(1.8, 0.3), offset: 0.2 },
                { transform: pose(7, 0.75), offset: 0.4 },
                { transform: deep, offset: 0.7 },
                { transform: deep, offset: 1 },
              ]
            : kind === "return"
              ? [
                  {
                    transform: current.transform || deep,
                    offset: 0,
                    easing: "cubic-bezier(0.22, 1, 0.36, 1)",
                  },
                  { transform: home, offset: 1 },
                ]
              : [
                  { transform: deep, offset: 0 },
                  { transform: deep, offset: 0.14 },
                  { transform: pose(18, 0.85), offset: 0.35 },
                  { transform: pose(3.4, 0.5), offset: 0.6 },
                  { transform: home, offset: 1 },
                ],
      );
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
