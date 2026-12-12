import { nativeTrainNumber, plainText, toWide, trainLabel } from '@trvis/core';
import type { RendererProps } from '../types';

export function TrainInfo_BeforeDeparture({ train, work }: RendererProps) {
  return <>
    <div className="trvis-train-meta">
      <div><small>列　車</small><strong>{nativeTrainNumber(trainLabel(train))}</strong></div>
      <div><small>最高速度<br />（Ｋｍ／ｈ）</small><span><span className="train-value-text">{toWide(plainText(train.MaxSpeed))}</span></span></div>
      <div><small>速度種別</small><span><span className="train-value-text">{toWide(plainText(train.SpeedType))}</span></span></div>
      <div><small>けん引定数</small><span><span className="train-value-text">{toWide(plainText(train.NominalTractiveCapacity))}</span></span></div>
    </div>
    {(train.Destination || train.CarCount != null || work.AffectDate) && <div className="trvis-summary">
      {train.Destination && <span><b>行先</b> {plainText(train.Destination)}</span>}
      {train.CarCount != null && <span><b>両数</b> {train.CarCount}両</span>}
      {work.AffectDate && <span><b>施行日</b> {work.AffectDate}</span>}
    </div>}
  </>;
}
