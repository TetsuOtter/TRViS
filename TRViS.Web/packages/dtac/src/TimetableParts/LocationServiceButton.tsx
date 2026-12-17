import { Icon } from '../Icon';
import type { RendererProps } from '../types';

export function LocationServiceButton({ operationActive, locationActive, onStartLocation, onStopLocation }: Pick<RendererProps, 'operationActive' | 'locationActive' | 'onStartLocation' | 'onStopLocation'>) {
  const enabled = operationActive && Boolean(onStartLocation) && Boolean(onStopLocation);
  return <span className="native-operation-switch" data-enabled={enabled}>
    <button type="button" className={locationActive ? 'active' : ''} aria-pressed={locationActive} disabled={!enabled} onClick={onStartLocation}><span className="native-location-on-group"><span className="trvis-material-icon"><Icon name="locationOn" /></span><span className="native-location-on-label">ON</span></span></button>
    <button type="button" className={!locationActive ? 'active' : ''} aria-pressed={!locationActive} disabled={!enabled} onClick={onStopLocation}><span className="native-location-off-label">OFF</span></button>
  </span>;
}
