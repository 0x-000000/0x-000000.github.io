import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Grid2X2, Maximize, Minimize, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Cover, Setup, NetworkTopology, Methodology, Conclusion } from "@/components/CoreChapters";
import { MotionRunning } from "@/components/shared";
import { chapters } from "@/lib/chapters";

const Results = lazy(() =>
    import("@/components/Experiments").then((module) => ({
        default: function ResultPage({ name, ...props }) {
            const Component = module[name];

            return <Component {...props} />;
        },
    })),
);

const Playback = lazy(() =>
    import("@/components/Playback").then((module) => ({
        default: function PlaybackPage({ name, running }) {
            const Component = module[name];

            return <Component running={running} />;
        },
    })),
);

const PacketAnatomy = lazy(() => import("@/components/PacketAnatomy"));

function IconButton({ label, children, ...props }) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="icon-button"
                    aria-label={label}
                    {...props}
                >
                    {children}
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

export default function App() {
    const [chapter, setChapter] = useState(() => {
        let id = window.location.hash.slice(1);

        if (id === "voice") id = "udp-delay";

        if (id === "voice-math") id = "udp-delay-math";

        return Math.max(
            0,
            chapters.findIndex((item) => item.id === id),
        );
    });
    const [direction, setDirection] = useState(1);
    const [overview, setOverview] = useState(false);
    const [help, setHelp] = useState(false);
    const [paused, setPaused] = useState(false);
    const [hidden, setHidden] = useState(document.hidden);
    const [fullscreen, setFullscreen] = useState(false);
    const stage = useRef();
    const returnFocus = useRef();
    const [reduced, setReduced] = useState(
        () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    const running = !paused && !reduced && !hidden && !overview && !help;

    const restoreFocus = (event) => {
        event.preventDefault();
        const target = returnFocus.current;

        if (target && target !== document.body && document.contains(target)) {
            target.focus();
        } else {
            stage.current?.focus();
        }
    };

    const goTo = useCallback(
        (index) => {
            if (index < 0 || index >= chapters.length) return;

            setOverview(false);

            if (index === chapter) return;

            setDirection(index >= chapter ? 1 : -1);
            window.history.replaceState(null, "", `#${chapters[index].id}`);

            setChapter(index);
        },
        [chapter],
    );

    const toggleFullscreen = useCallback(() => {
        if (document.fullscreenElement) {
            document.exitFullscreen();
        } else {
            document.documentElement.requestFullscreen().catch(() => setFullscreen(false));
        }
    }, []);

    useEffect(() => {
        const onKey = (event) => {
            if (
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.defaultPrevented ||
                document.querySelector('[data-slot="dialog-content"]')
            )
                return;

            const control = event.target.closest(
                "input, textarea, select, [role=slider], [role=tablist]",
            );

            if (control) return;

            if (
                event.key === "ArrowRight" ||
                event.key === "PageDown" ||
                (event.code === "Space" && !event.target.closest("button,a"))
            ) {
                event.preventDefault();
                goTo(chapter + 1);
            } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
                event.preventDefault();
                goTo(chapter - 1);
            } else if (event.key.toLowerCase() === "f") {
                toggleFullscreen();
            } else if (event.key.toLowerCase() === "o") {
                returnFocus.current = document.activeElement;
                setOverview(true);
            } else if (event.key === "?") {
                returnFocus.current = document.activeElement;
                setHelp(true);
            }
        };

        window.addEventListener("keydown", onKey);

        return () => window.removeEventListener("keydown", onKey);
    }, [chapter, goTo, toggleFullscreen]);

    useEffect(() => {
        const onHash = () => {
            const index = chapters.findIndex((item) => item.id === window.location.hash.slice(1));

            if (index >= 0) goTo(index);
        };
        window.addEventListener("hashchange", onHash);

        return () => window.removeEventListener("hashchange", onHash);
    }, [goTo]);

    useEffect(() => {
        const onVisibility = () => setHidden(document.hidden);
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const onMotion = () => setReduced(motion.matches);
        const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener("visibilitychange", onVisibility);
        motion.addEventListener("change", onMotion);
        document.addEventListener("fullscreenchange", onFullscreen);

        return () => {
            document.removeEventListener("visibilitychange", onVisibility);
            motion.removeEventListener("change", onMotion);
            document.removeEventListener("fullscreenchange", onFullscreen);
        };
    }, []);

    useEffect(() => {
        document.title = `${chapters[chapter].name} · TCP congestion control`;
        stage.current.scrollTop = 0;
        window.scrollTo({ top: 0, behavior: "instant" });
    }, [chapter]);

    const page = chapters[chapter];
    let content;

    if (page.id === "intro") content = <Cover running={running} next={() => goTo(1)} />;
    else if (page.id === "setup") content = <Setup running={running} />;
    else if (page.id === "topology") content = <NetworkTopology running={running} />;
    else if (page.id === "methodology") content = <Methodology running={running} />;
    else if (page.id === "packet-size") content = <PacketAnatomy running={running} />;
    else if (page.result)
        content = (
            <Results name={page.result} math={page.math} mode={page.mode} running={running} />
        );
    else if (page.playback) content = <Playback name={page.playback} running={running} />;
    else content = <Conclusion restart={() => goTo(1)} />;

    return (
        <MotionRunning.Provider value={running}>
            <MotionConfig reducedMotion="user">
                <TooltipProvider delayDuration={350}>
                    <div className="presentation" data-motion={running ? "on" : "off"}>
                        <a
                            className="skip-link"
                            href="#presentation-content"
                            onClick={(event) => {
                                event.preventDefault();
                                stage.current?.focus();
                            }}
                        >
                            Skip to presentation
                        </a>
                        <header className="topbar">
                            <a
                                href="#intro"
                                className="brand"
                                onClick={(event) => {
                                    if (
                                        event.metaKey ||
                                        event.ctrlKey ||
                                        event.shiftKey ||
                                        event.altKey
                                    )
                                        return;
                                    event.preventDefault();
                                    goTo(0);
                                }}
                            >
                                <strong>CMPE 206</strong>
                                <span className="brand-divider" />
                                <span>TCP lab</span>
                            </a>
                            <div className="topbar-actions">
                                <IconButton
                                    label="Slides"
                                    onClick={(event) => {
                                        returnFocus.current = event.currentTarget;
                                        setOverview(true);
                                    }}
                                >
                                    <Grid2X2 size={17} aria-hidden="true" />
                                </IconButton>
                                <span className="action-divider" />
                                <IconButton
                                    label={
                                        reduced
                                            ? "Reduced motion enabled"
                                            : paused
                                              ? "Resume animations"
                                              : "Pause animations"
                                    }
                                    disabled={Boolean(reduced)}
                                    onClick={() => setPaused((value) => !value)}
                                >
                                    {paused || reduced ? (
                                        <Play size={17} aria-hidden="true" />
                                    ) : (
                                        <Pause size={17} aria-hidden="true" />
                                    )}
                                </IconButton>
                                <IconButton
                                    label={fullscreen ? "Exit full screen" : "Enter full screen"}
                                    onClick={toggleFullscreen}
                                >
                                    {fullscreen ? (
                                        <Minimize size={17} aria-hidden="true" />
                                    ) : (
                                        <Maximize size={17} aria-hidden="true" />
                                    )}
                                </IconButton>
                            </div>
                        </header>

                        <main ref={stage} id="presentation-content" className="stage" tabIndex={-1}>
                            <AnimatePresence mode="wait" custom={direction}>
                                <motion.div
                                    className="chapter-frame"
                                    key={chapter}
                                    custom={direction}
                                    variants={{
                                        enter: (direction) => ({
                                            opacity: 0,
                                            x: reduced ? 0 : direction * 22,
                                        }),
                                        active: { opacity: 1, x: 0 },
                                        exit: (direction) => ({
                                            opacity: 0,
                                            x: reduced ? 0 : -direction * 16,
                                        }),
                                    }}
                                    initial="enter"
                                    animate="active"
                                    exit="exit"
                                    transition={{
                                        duration: 0.22,
                                        ease: [0.22, 1, 0.36, 1],
                                    }}
                                >
                                    <Suspense
                                        fallback={
                                            <output className="chapter-loading">
                                                Loading visualization…
                                            </output>
                                        }
                                    >
                                        {content}
                                    </Suspense>
                                </motion.div>
                            </AnimatePresence>
                        </main>

                        <footer className="deck-footer">
                            <div className="footer-row">
                                <div className="chapter-position">
                                    <span>
                                        {String(chapter + 1).padStart(2, "0")}
                                        <small> / {chapters.length}</small>
                                    </span>
                                    <strong>{chapters[chapter].name}</strong>
                                </div>
                                <div className="direction-actions">
                                    <Button
                                        variant="ghost"
                                        className="previous-button"
                                        aria-label="Previous slide"
                                        disabled={chapter === 0}
                                        onClick={() => goTo(chapter - 1)}
                                    >
                                        <ArrowLeft size={18} aria-hidden="true" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        className="next-button"
                                        aria-label={
                                            chapter < chapters.length - 1
                                                ? `Next slide: ${chapters[chapter + 1].name}`
                                                : "End of presentation"
                                        }
                                        disabled={chapter === chapters.length - 1}
                                        onClick={() => goTo(chapter + 1)}
                                    >
                                        <span>
                                            {chapter < chapters.length - 1
                                                ? chapters[chapter + 1].name
                                                : "End of presentation"}
                                        </span>
                                        <ArrowRight size={18} aria-hidden="true" />
                                    </Button>
                                </div>
                            </div>
                            <nav className="chapter-rail" aria-label="Presentation slides">
                                {chapters.map((item, i) => (
                                    <Tooltip key={item.id}>
                                        <TooltipTrigger asChild>
                                            <a
                                                href={`#${item.id}`}
                                                aria-label={`Slide ${i + 1}: ${item.name}`}
                                                aria-current={chapter === i ? "step" : undefined}
                                                className={i < chapter ? "complete" : ""}
                                                onClick={(event) => {
                                                    if (
                                                        event.metaKey ||
                                                        event.ctrlKey ||
                                                        event.shiftKey ||
                                                        event.altKey
                                                    )
                                                        return;
                                                    event.preventDefault();
                                                    goTo(i);
                                                }}
                                            >
                                                <span />
                                            </a>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            {String(i + 1).padStart(2, "0")} {item.name}
                                        </TooltipContent>
                                    </Tooltip>
                                ))}
                            </nav>
                            <div className="mobile-rail" aria-hidden="true">
                                {chapters.map((item, i) => (
                                    <span
                                        key={item.id}
                                        data-state={
                                            i === chapter
                                                ? "current"
                                                : i < chapter
                                                  ? "complete"
                                                  : "upcoming"
                                        }
                                    />
                                ))}
                            </div>
                        </footer>
                        <div className="sr-only" aria-live="polite">
                            Slide {chapter + 1}: {chapters[chapter].name}
                        </div>

                        <Dialog open={overview} onOpenChange={setOverview}>
                            <DialogContent
                                className="overview-dialog"
                                onCloseAutoFocus={restoreFocus}
                            >
                                <DialogHeader>
                                    <DialogTitle>Slides</DialogTitle>
                                    <DialogDescription>
                                        Jump to an experiment or continue where you left off.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="overview-list">
                                    {chapters.map((item, i) => (
                                        <button
                                            key={item.id}
                                            onClick={() => goTo(i)}
                                            aria-current={chapter === i ? "step" : undefined}
                                        >
                                            <span className="overview-index">
                                                {String(i + 1).padStart(2, "0")}
                                            </span>
                                            <div>
                                                <strong>{item.name}</strong>
                                                <p>{item.description}</p>
                                            </div>
                                            <ArrowRight size={17} aria-hidden="true" />
                                        </button>
                                    ))}
                                </div>
                            </DialogContent>
                        </Dialog>
                        <Dialog open={help} onOpenChange={setHelp}>
                            <DialogContent className="help-dialog" onCloseAutoFocus={restoreFocus}>
                                <DialogHeader>
                                    <DialogTitle>Presentation controls</DialogTitle>
                                    <DialogDescription>
                                        Use the arrow keys to move through the presentation.
                                    </DialogDescription>
                                </DialogHeader>
                                <dl className="shortcuts">
                                    <div>
                                        <dt>Next / previous</dt>
                                        <dd>
                                            <kbd>→</kbd>
                                            <kbd>←</kbd>
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Next slide</dt>
                                        <dd>
                                            <kbd>Space</kbd>
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Slide overview</dt>
                                        <dd>
                                            <kbd>O</kbd>
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Full screen</dt>
                                        <dd>
                                            <kbd>F</kbd>
                                        </dd>
                                    </div>
                                    <div>
                                        <dt>Close a dialog</dt>
                                        <dd>
                                            <kbd>Esc</kbd>
                                        </dd>
                                    </div>
                                </dl>
                            </DialogContent>
                        </Dialog>
                    </div>
                </TooltipProvider>
            </MotionConfig>
        </MotionRunning.Provider>
    );
}
