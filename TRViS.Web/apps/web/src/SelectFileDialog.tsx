import { materialIcons } from './materialIcons';
import './select-file.css';

export function SelectFileDialog({ english, onClose, onPickFile }: { english: boolean; onClose: () => void; onPickFile: () => void }) {
  return <div className="select-file-backdrop" role="presentation" onClick={onClose}>
    <div className="select-file-dialog" role="dialog" aria-modal="true" aria-label={english ? 'Select File' : 'ファイルを選択'} onClick={event => event.stopPropagation()}>
      <div className="select-file-heading"><h2>{english ? 'Select File' : 'ファイルを選択'}</h2><button type="button" className="web-material-icon" aria-label={english ? 'Close' : '閉じる'} onClick={onClose}>{materialIcons.close}</button></div>
      <div className="select-file-empty"><span className="select-file-download">{materialIcons.emptyFolder}</span><strong>{english ? 'No files in this folder' : 'このフォルダにファイルがありません'}</strong><p>{english ? 'Use the button below to open a file from another location, or open the storage location to place files.' : '下のボタンから他の場所のファイルを開くか、保存場所を開いてファイルを配置してください。'}</p></div>
      <div className="select-file-actions"><button type="button" onClick={onPickFile}><span className="web-material-icon" aria-hidden="true">{materialIcons.openFolder}</span>{english ? 'Open a file from another location' : '他の場所からファイルを開く'}</button><button type="button" onClick={onPickFile}><span className="web-material-icon" aria-hidden="true">{materialIcons.openStorage}</span>{english ? 'Open storage location' : '保存場所を開く'}</button></div>
    </div>
  </div>;
}
