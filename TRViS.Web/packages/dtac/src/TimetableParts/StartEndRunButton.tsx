import { Icon } from '../Icon';
import type { RendererProps } from '../types';

export function StartEndRunButton({ operationActive, onStartOperation, onStopOperation }: Pick<RendererProps, 'operationActive' | 'onStartOperation' | 'onStopOperation'>) {
  return <button type="button" className="native-start" disabled={operationActive ? !onStopOperation : !onStartOperation} onClick={operationActive ? onStopOperation : onStartOperation}>
    <span className="trvis-material-icon"><Icon name={operationActive ? 'stop' : 'play'} /></span>
    {operationActive ? '運行終了' : '運行開始'}
  </button>;
}
