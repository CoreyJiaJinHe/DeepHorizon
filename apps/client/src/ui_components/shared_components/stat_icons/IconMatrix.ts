import { SHIP_STAT_MATRIX } from '@deephorizon/shared';
import { HeartIcon, FirepowerIcon, TorpedoIcon, AntiAirIcon, ArmorIcon, EvasionIcon, ASWIcon, LoSIcon, LuckIcon, AircraftCountIcon, AccuracyIcon, SpeedIcon, RangeIcon} from './Icons';

export interface UIIconProps {
    className?: string;
    size?: number;
    strokeWidth?: number;
    fillColor?: string;
}
const SHIP_ICONS: Record<string, React.ComponentType<UIIconProps>>={

}

const STAT_ICONS: Record<string, React.ComponentType<UIIconProps>> = {
    hp: HeartIcon,
    firepower: FirepowerIcon,
    torpedo: TorpedoIcon,
    aa: AntiAirIcon,
    armor: ArmorIcon,
    evasion: EvasionIcon,
    asw: ASWIcon,
    los: LoSIcon,
    luck: LuckIcon,
    accuracy: AccuracyIcon,
    aircraftCount: AircraftCountIcon,
    speed: SpeedIcon,
    range: RangeIcon,
};

export const getStatIcon = (baseKey: string) => STAT_ICONS[baseKey];

// Export an enriched matrix specifically for frontend UI components
export const UI_SHIP_STAT_MATRIX = SHIP_STAT_MATRIX.map((stat) => ({
    ...stat,
    icon: STAT_ICONS[stat.baseKey], // Safely injects the icon or leaves it undefined
}));

export const getShipIcon = (baseKey: string) => SHIP_ICONS[baseKey];