import { useMemo } from 'react';
import {type PlayerRosterEntry, 
  calculateEffectiveShipStats,
  type CalculatedShipStats,
 } from '@deephorizon/shared';

export const useEffectiveShipStats = (
  shipData: PlayerRosterEntry | null | undefined
): CalculatedShipStats => {
  return useMemo(() => calculateEffectiveShipStats(shipData), [shipData]);
};