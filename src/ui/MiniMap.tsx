import React from 'react';
import { Radar } from '../components/hud/Radar';

interface MiniMapProps {
  mapDataUrl: string;
  jetX: number;
  jetZ: number;
  headingDeg: number;
  activeWaypoints: string[];
  activeGateIndex: number;
  routeColor: string;
  distanceKm?: number;
}

export const MiniMap: React.FC<MiniMapProps> = ({
  mapDataUrl,
  jetX,
  jetZ,
  headingDeg,
  activeWaypoints,
  activeGateIndex,
  routeColor,
  distanceKm = 0,
}) => (
  <Radar
    mapDataUrl={mapDataUrl}
    jetX={jetX}
    jetZ={jetZ}
    headingDeg={headingDeg}
    activeWaypoints={activeWaypoints}
    activeGateIndex={activeGateIndex}
    routeColor={routeColor}
    distanceKm={distanceKm}
  />
);
