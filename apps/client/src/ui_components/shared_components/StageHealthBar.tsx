
interface StageHealthBarProps {
    clearsRequired: number;
    currentClears: number;
    height?: string;
}

export const StageHealthBar: React.FC<StageHealthBarProps> = ({
    clearsRequired,
    currentClears,
    height = '18px',
}) => {
    const totalClears = Math.max(1, clearsRequired);
    
    // Invert the math: starts at 100% (0 clears) and depletes to 0% (fully cleared)
    const remainingClears = Math.max(0, totalClears - currentClears);
    const progressPercent = (remainingClears / totalClears) * 100;

    return (
        <div
            style={{
                position: 'relative',
                width: '100%',
                height: height,
                border: '3px solid #444',
                borderRadius: '3px',
                overflow: 'hidden',
                boxSizing: 'border-box',
            }}
        >
            {/* Red Health Fill (Depleting) */}
            <div
                style={{
                    width: `${progressPercent}%`,
                    height: '100%',
                    backgroundColor: '#ff0000',
                    transition: 'width 0.3s ease',
                }}
            />

            {/* Tick Marks for Clears Required */}
            {Array.from({ length: totalClears - 1 }).map((_, index) => {
                const leftPercent = ((index + 1) / totalClears) * 100;
                return (
                    <div
                        key={index}
                        style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: `${leftPercent}%`,
                            width: '2px',
                            backgroundColor: '#000',
                            zIndex: 2,
                            pointerEvents: 'none',
                        }}
                    />
                );
            })}
        </div>
    );
};