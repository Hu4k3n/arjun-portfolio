import React, { forwardRef, useEffect, useState } from 'react';

const AskBarLoading = forwardRef(function AskBarLoading({ active, label = 'Thinking', progress = null, indexTiming, timed }, ref) {
    const [elapsed, setElapsed] = useState(0);
    useEffect(() => {
        if (!active || !timed) return undefined;
        setElapsed(0);
        const start = performance.now();
        const timer = setInterval(() => setElapsed((performance.now() - start) / 1000), 250);
        return () => clearInterval(timer);
    }, [active, timed, label]);
    const showProgress = active && typeof progress === 'number';
    const percent = showProgress ? Math.max(0, Math.min(100, Math.round(progress * 100))) : null;

    return (
        <div
            ref={ref}
            className={`ask-bar-loading ${active ? 'is-active' : ''}`}
            role="status"
            aria-live="polite"
            aria-busy={active}
            aria-hidden={!active}
        >
            <div className="ask-bar-loading-copy">
                <span className="ask-bar-thinking">
                    {label}
                    {!showProgress && (
                        <span className="ask-bar-thinking-dots" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                        </span>
                    )}
                    {showProgress && (
                        <span className="ask-bar-progress" aria-hidden="true">
                            {percent}%
                        </span>
                    )}
                </span>
                {active && timed && (
                    <span className="ask-bar-timing" title={indexTiming?.builtAt}>
                        {elapsed.toFixed(1)} s elapsed
                        {indexTiming && ` · Index built in ${(indexTiming.buildMs / 1000).toFixed(2)} s`}
                    </span>
                )}
                {showProgress && (
                    <div className="ask-bar-loading-track" aria-hidden="true">
                        <div className="ask-bar-loading-fill" style={{ width: `${percent}%` }} />
                    </div>
                )}
            </div>
        </div>
    );
});

export default AskBarLoading;
