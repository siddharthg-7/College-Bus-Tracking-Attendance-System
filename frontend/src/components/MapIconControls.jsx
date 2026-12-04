import { useState, useRef, useEffect } from 'react';

/**
 * Vertical icon-only map control rail with right-to-left slide-out labels
 * on hover or gentle touch.
 */
function MapIconControls({ items }) {
    const [revealedId, setRevealedId] = useState(null);
    const timerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    const handleTouchReveal = (id) => {
        setRevealedId(id);
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
            setRevealedId((curr) => (curr === id ? null : curr));
        }, 1600);
    };

    return (
        <div className="map-controls" role="toolbar" aria-label="Map controls">
            {items.map((item) => (
                <div
                    key={item.id}
                    className={`map-icon-item ${revealedId === item.id ? 'revealed' : ''}`}
                    onMouseEnter={() => setRevealedId(item.id)}
                    onMouseLeave={() => setRevealedId((curr) => (curr === item.id ? null : curr))}
                >
                    <span className="map-icon-label" aria-hidden="true">
                        {item.label}
                    </span>
                    <button
                        type="button"
                        className={`map-icon-btn ${item.active ? 'active' : ''}`}
                        onPointerDown={(e) => {
                            if (e.pointerType !== 'mouse') {
                                handleTouchReveal(item.id);
                            }
                        }}
                        onClick={item.onClick}
                        aria-label={item.label}
                        title={item.label}
                    >
                        {item.icon}
                    </button>
                </div>
            ))}
        </div>
    );
}

export default MapIconControls;
