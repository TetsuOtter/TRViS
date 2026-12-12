import { formatDestination, plainText } from '@trvis/core';
import type { RendererProps } from '../types';
import { RichText } from '../PageParts/RichText';

export function BeforeDeparture_AfterArrive({ train }: RendererProps) {
  return <div className="trvis-native-preface">
    <div><RichText value={train.TrainInfo} /></div>
    <div><b><span>発前</span></b><span className="before-departure-text"><RichText value={train.BeforeDeparture} /></span></div>
    <div>
      {train.CarCount != null && train.CarCount >= 1 && <strong><span className="car-count-value">{train.CarCount}</span><small>両</small></strong>}
      <span><RichText value={train.BeginRemarks} /></span>
      <span className="destination-label">{formatDestination(plainText(train.Destination))}</span>
    </div>
  </div>;
}
